import type { AssignmentPage } from './assignment-page.js';
import { createHash } from 'node:crypto';
import { Injectable, NotFoundException } from '@nestjs/common';
import {
  versionLabel,
  ageGroupAccepts,
  ageInMonths,
  assignmentState,
  recipientWindow,
  canStart,
  vietnamDate,
  gameContentSchema,
  withLegacyInstruction,
  getGameContentAssetIds,
  playableUntil,
} from '@lumikids/shared';
import type {
  AllocationRow,
  AssignmentDetail,
  AssignmentGame,
  AssignmentTarget,
  AssignmentSummary,
  ChildAssignment,
  CreateAssignmentData,
  DecideReplayInput,
  ExtendAssignmentInput,
  FamilyActivity,
  UpdateAssignmentInput,
} from '@lumikids/shared';
import { ApiProblem } from '../../common/http/api-problem.js';
import type { ChildPrincipal, Principal } from '../../common/security/principal.js';
import { ClassroomsService } from '../classrooms/classrooms.service.js';
import { recipientProgress, sessionsByChild } from './assignment-progress.js';
import { AssignmentsRepository } from './assignments.repository.js';
import type {
  AllocationToStore,
  AssignmentRow,
  AssignmentViewer,
  AssignmentVersion,
  RecipientGame,
  SessionFact,
} from './assignments.repository.js';

const NOT_FOUND = 'Không tìm thấy bài giao.';

function ageOnOpeningDay(dob: string, opensAt: Date): number {
  return ageInMonths(dob, vietnamDate(opensAt));
}

function isPlayableForAge(version: AssignmentVersion, months: number): boolean {
  const { ageGroup, status } = version;
  return status === 'ACTIVE' && !!ageGroup && ageGroupAccepts(ageGroup, months);
}

function playBalance(
  assignment: { assignmentId: string; opensAt: Date; maxPlays?: number | null },
  versionId: string,
  sessions: SessionFact[],
  requests: readonly { status?: string; versionId?: string | null; grantedPlays?: number | null }[],
) {
  const completedPlays = sessions.filter(
    (s) => s.assignmentId === assignment.assignmentId && s.startedAt >= assignment.opensAt &&
      s.versionId === versionId && s.status === 'COMPLETED',
  ).length;
  const granted = requests.reduce(
    (n, r) => (r.versionId === versionId && r.status === 'APPROVED' ? n + (r.grantedPlays ?? 0) : n),
    0,
  );
  return {
    completedPlays,
    remainingPlays:
      assignment.maxPlays == null ? null : Math.max(0, assignment.maxPlays + granted - completedPlays),
  };
}

function game(version: AssignmentVersion): AssignmentGame {
  return {
    versionId: version.versionId,
    name: versionLabel(version.activity.name, version.versionNumber),
    gameType: version.gameType,
    difficulty: version.difficulty,
    available: version.status === 'ACTIVE',
  };
}
/**
 * The versions one recipient plays: every item of a FIXED assignment, or only the versions given to
 * this child in an ADAPTIVE one (none when no version fitted).
 */
function recipientVersionIds(
  assignment: { allocation: 'FIXED' | 'ADAPTIVE'; items: { version: { versionId: string } }[] },
  games: readonly { versionId: string | null }[],
): string[] {
  if (assignment.allocation === 'FIXED') return assignment.items.map((item) => item.version.versionId);
  return games.flatMap((entry) => (entry.versionId ? [entry.versionId] : []));
}
function withGames(row: AssignmentRow): AssignmentRow {
  return { ...row, recipients: row.recipients.filter((r) => recipientVersionIds(row, r.games).length > 0) };
}

function allocationRow(childId: string, fullName: string, entry: RecipientGame): AllocationRow {
  return {
    childId,
    fullName,
    activityId: entry.activityId,
    activityName: entry.activity.name,
    targetDifficulty: entry.targetDifficulty,
    versionId: entry.version?.versionId ?? null,
    versionName: entry.version ? versionLabel(entry.version.activity.name, entry.version.versionNumber) : null,
    difficulty: entry.version?.difficulty ?? null,
    chosenBy: entry.chosenBy,
    reason: entry.reason,
  };
}
function coverAssetIds(version: AssignmentVersion): string[] {
  const parsed = gameContentSchema.safeParse(withLegacyInstruction(version.content));
  return parsed.success ? getGameContentAssetIds(parsed.data).slice(0, 3) : [];
}

/** Teacher assignments and the child's view of them (3-layer, learning-content). */
@Injectable()
export class AssignmentsService {
  /** Overridable clock for tests. */
  now: () => Date = () => new Date();

  constructor(
    private readonly repository: AssignmentsRepository,
    private readonly classrooms: ClassroomsService,
  ) {}

  /**
   * Every active game must match each recipient's age group on the opening day in Vietnam.
   */
  async requireAgeFit(
    versionIds: readonly string[],
    childIds: readonly string[],
    opensAt: Date,
    guardianUserId?: string,
  ): Promise<void> {
    await this.checkedAges(versionIds, childIds, opensAt, guardianUserId);
  }
  private async checkedAges(
    versionIds: readonly string[],
    childIds: readonly string[],
    opensAt: Date,
    guardianUserId?: string,
  ) {
    const versions = await this.repository.playableVersions(versionIds);
    if (versions.length !== versionIds.length) throw new ApiProblem('ASSIGNMENT_GAMES_INVALID');
    // FAMILY games are strictly private to the creating guardian; teachers can only assign LIBRARY games.
    if (
      versions.some((version) =>
        version.scope === 'FAMILY' ? !guardianUserId || version.createdBy !== guardianUserId : false,
      )
    )
      throw new ApiProblem('ASSIGNMENT_GAMES_INVALID');
    const groups = versions.map((version) => version.ageGroup);
    if (groups.some((group) => group === null)) throw new ApiProblem('GAME_AGE_GROUP_MISSING');
    const children = await this.repository.childDobs(childIds);
    for (const child of children) {
      if (child.status === 'DISABLED') throw new ApiProblem('CHILD_DISABLED');
      const months = ageOnOpeningDay(child.dob, opensAt);
      if (versions.some((version) => !isPlayableForAge(version, months)))
        throw new ApiProblem('ASSIGNMENT_AGE_MISMATCH');
    }
    return versions.map((v) => ({ versionId: v.versionId, ageGroupId: v.ageGroupId! }));
  }

  // ---------- Guardian: family picks (home practice, with or without a class) ----------

  /** The caller (family service) has checked that the guardian manages this child. */
  async familyRequest(guardian: Principal, childId: string, input: { requestKey: string }) {
    const requestHash = createHash('sha256')
      .update(JSON.stringify(['GUARDIAN', childId, input]))
      .digest('hex');
    const previous = await this.repository.previousRequest(guardian.userId, input.requestKey, requestHash);
    return { previous, requestKey: input.requestKey, requestHash };
  }

  async createFamilyPick(
    guardian: Principal,
    childId: string,
    input: { requestKey: string; title: string; versionIds: string[]; dueAt: string | null },
  ): Promise<FamilyActivity> {
    const { previous, ...request } = await this.familyRequest(guardian, childId, input);
    if (previous) return this.familyPick(childId, previous);
    const now = this.now();
    const dueAt = input.dueAt ? new Date(input.dueAt) : null;
    if (dueAt && dueAt <= now) throw new ApiProblem('ASSIGNMENT_PERIOD_INVALID');
    const expectedAges = await this.checkedAges(input.versionIds, [childId], now, guardian.userId);
    const assignmentId = await this.repository.create({
      ...request,
      source: 'GUARDIAN',
      classId: null,
      title: input.title,
      note: '',
      createdBy: guardian.userId,
      opensAt: now,
      dueAt,
      targetType: 'CHILDREN',
      targetLabel: 'Phụ huynh chọn',
      versionIds: input.versionIds,
      expectedAges,
      childIds: [childId],
    });
    return this.familyPick(childId, assignmentId);
  }

  async familyPick(childId: string, assignmentId: string) {
    const created = (await this.familyPicks(childId, assignmentId)).find(
      (item) => item.assignmentId === assignmentId,
    );
    if (!created) throw new NotFoundException(NOT_FOUND);
    return created;
  }

  async familyPicks(childId: string, assignmentId?: string, page?: AssignmentPage): Promise<FamilyActivity[]> {
    const rows = await this.repository.listFamilyPicks(childId, assignmentId, page);
    if (!rows.length) return [];
    const versionsForRow = (row: AssignmentRow): AssignmentVersion[] => {
      if (row.allocation === 'FIXED') return row.items.map((item) => item.version);
      const recipient = row.recipients.find((entry) => entry.childId === childId);
      if (!recipient) return [];
      const unique = new Map<string, AssignmentVersion>();
      for (const entry of recipient.games) {
        if (entry.version && !unique.has(entry.version.versionId))
          unique.set(entry.version.versionId, entry.version);
      }
      return [...unique.values()];
    };
    const rowGames = rows
      .map((row) => ({ row, versions: versionsForRow(row) }))
      .filter(({ versions }) => versions.length > 0);
    if (!rowGames.length) return [];
    const versionIds = [...new Set(rowGames.flatMap(({ versions }) => versions.map((v) => v.versionId)))];
    const since = new Date(Math.min(...rowGames.map(({ row }) => row.opensAt.getTime())));
    const sessions = await this.repository.sessions([childId], versionIds, since);
    const now = this.now();
    return rowGames.map(({ row, versions }) => {
      const ids = versions.map((version) => version.versionId);
      const done = new Set(recipientProgress(ids, row.opensAt, sessions, row.assignmentId).completedVersionIds);
      const own = row.recipients.find((r) => r.childId === childId);
      const { state, dueAt } = recipientWindow(row, own?.extendedUntil ?? null, now);
      return {
        assignmentId: row.assignmentId,
        source: row.source,
        title: row.title,
        note: row.note,
        className: row.classroom?.className ?? null,
        teacherName: row.source === 'TEACHER' ? row.creator.fullName : null,
        opensAt: row.opensAt.toISOString(),
        dueAt: dueAt?.toISOString() ?? null,
        state,
        games: versions.map((version) => {
          const counts = playBalance(row, version.versionId, sessions, own?.replayRequests ?? []);
          return {
            ...counts,
            versionId: version.versionId,
            name: versionLabel(version.activity.name, version.versionNumber),
            completed: done.has(version.versionId),
            available: version.status === 'ACTIVE' && counts.remainingPlays !== 0,
          };
        }),
      };
    });
  }

  async cancelFamilyPick(childId: string, assignmentId: string): Promise<void> {
    const row = await this.repository.findFamilyPick(childId, assignmentId);
    if (!row) throw new NotFoundException(NOT_FOUND);
    if (row.status === 'CANCELLED') return;
    await this.repository.update(assignmentId, { status: 'CANCELLED' });
  }

  async reviewRequest(teacher: Principal, classId: string, input: { requestKey?: string }) {
    await this.classrooms.requireTeacherOfActive(teacher, classId);
    if (!input.requestKey) return {};
    const requestHash = createHash('sha256')
      .update(JSON.stringify([classId, input]))
      .digest('hex');
    const previous = await this.repository.previousRequest(teacher.userId, input.requestKey, requestHash);
    return { requestHash, requestKey: input.requestKey, previous };
  }

  checkRecipients(childIds: string[], expected?: string[]) {
    const signature = (ids: string[]) => [...ids].sort((a, b) => a.localeCompare(b, 'en')).join(',');
    if (expected && signature(childIds) !== signature(expected)) {
      throw new ApiProblem('ASSIGNMENT_REVIEW_CHANGED');
    }
  }

  // ---------- Teacher ----------

  async create(teacher: Principal, classId: string, input: CreateAssignmentData): Promise<AssignmentDetail> {
    const { previous, ...request } = await this.reviewRequest(teacher, classId, input);
    if (previous) return this.detail(teacher, classId, previous);
    const now = this.now();
    const opensAt = input.opensAt ? new Date(input.opensAt) : now;
    const dueAt = input.dueAt ? new Date(input.dueAt) : null;
    if (dueAt && (dueAt <= opensAt || dueAt <= now)) throw new ApiProblem('ASSIGNMENT_PERIOD_INVALID');

    const { childIds, targetLabel } = await this.recipients(classId, input.target);
    this.checkRecipients(childIds, input.expectedChildIds);
    const expectedAges = await this.checkedAges(input.versionIds, childIds, opensAt);

    const assignmentId = await this.repository.create({
      source: 'TEACHER',
      maxPlays: input.maxPlays,
      ...request,
      lesson: input.lesson,
      groupId: input.target.type === 'GROUP' ? input.target.groupId : undefined,
      classId,
      title: input.title,
      note: input.note,
      createdBy: teacher.userId,
      opensAt,
      dueAt,
      targetType: input.target.type,
      targetLabel,
      versionIds: input.versionIds,
      expectedAges,
      childIds,
    });
    return this.detail(teacher, classId, assignmentId);
  }

  /** Children currently in the class who receive the work (whole class, a group, or chosen children). */
  private async recipients(classId: string, target: AssignmentTarget) {
    const current = (await this.classrooms.currentChildren(classId)).filter((child) => child.status === 'ACTIVE');
    const inClass = new Set(current.map((child) => child.childId));
    let childIds: string[];
    let targetLabel: string;
    if (target.type === 'CLASS') {
      childIds = current.map((child) => child.childId);
      targetLabel = 'Cả lớp';
    } else if (target.type === 'GROUP') {
      const group = await this.classrooms.group(classId, target.groupId);
      childIds = group.childIds.filter((id) => inClass.has(id));
      targetLabel = `Nhóm ${group.name}`.slice(0, 120);
    } else {
      if (target.childIds.some((id) => !inClass.has(id))) throw new ApiProblem('ASSIGNMENT_RECIPIENTS_INVALID');
      childIds = target.childIds;
      targetLabel = `${childIds.length} trẻ`;
    }
    if (!childIds.length) throw new ApiProblem('ASSIGNMENT_NO_RECIPIENTS');
    return { childIds, targetLabel };
  }

  /** ADAPTIVE: the teacher of an active class and the children who would receive the work. */
  async adaptiveRecipients(teacher: Principal, classId: string, target: AssignmentTarget) {
    await this.classrooms.requireTeacherOfActive(teacher, classId);
    return this.recipients(classId, target);
  }

  /**
   * Stores an ADAPTIVE assignment whose allocation the adaptive module computed. Every given version
   * must be active and fit its own child's age on the opening day; a child may be given nothing.
   */
  async createAdaptive(input: {
    maxPlays?: number;
    requestKey?: string;
    requestHash?: string;
    lesson?: { lessonPlanId: string; revision: number };
    groupId?: string;
    source: 'TEACHER' | 'GUARDIAN';
    classId: string | null;
    createdBy: string;
    title: string;
    note: string;
    opensAt: Date;
    dueAt: Date | null;
    targetType: 'CLASS' | 'GROUP' | 'CHILDREN';
    targetLabel: string;
    childIds: readonly string[];
    activityIds: readonly string[];
    allocations: readonly AllocationToStore[];
  }): Promise<string> {
    if (input.dueAt && (input.dueAt <= input.opensAt || input.dueAt <= this.now()))
      throw new ApiProblem('ASSIGNMENT_PERIOD_INVALID');
    const versionIds = [
      ...new Set(input.allocations.flatMap((entry) => (entry.versionId ? [entry.versionId] : []))),
    ];
    if (!versionIds.length) throw new ApiProblem('ADAPTIVE_NO_VERSION');
    const expectedAges: { versionId: string; ageGroupId: string }[] = [];
    for (const childId of input.childIds) {
      const own = input.allocations.flatMap((entry) =>
        entry.childId === childId && entry.versionId ? [entry.versionId] : [],
      );
      if (own.length) expectedAges.push(...(await this.checkedAges(own, [childId], input.opensAt)));
    }
    const { allocations, activityIds, ...fields } = input;
    const assignmentId = await this.repository.create({
      ...fields,
      expectedAges,
      versionIds,
      childIds: [...input.childIds],
      adaptive: { activityIds, allocations },
    });
    return assignmentId;
  }

  async list(teacher: Principal, classId: string, page?: AssignmentPage): Promise<AssignmentSummary[]> {
    await this.classrooms.requireTeacherOf(teacher, classId);
    return this.listForClass(classId, 'teacher', page);
  }
  /** Admin, read-only: any class (404 when it does not exist). */
  async adminList(classId: string, page?: AssignmentPage): Promise<AssignmentSummary[]> {
    await this.classrooms.classroom(classId);
    return this.listForClass(classId, 'admin', page);
  }
  private async listForClass(
    classId: string,
    viewer: AssignmentViewer,
    page?: AssignmentPage,
  ): Promise<AssignmentSummary[]> {
    const rows = (await this.repository.listForClass(classId, viewer, page)).map(withGames);
    if (!rows.length) return [];
    const childIds = [...new Set(rows.flatMap((row) => row.recipients.map((r) => r.childId)))];
    const versionIds = [...new Set(rows.flatMap((row) => row.items.map((item) => item.version.versionId)))];
    const since = new Date(Math.min(...rows.map((row) => row.opensAt.getTime())));
    const byChild = sessionsByChild(await this.repository.sessions(childIds, versionIds, since));
    const now = this.now();
    return rows.map((row) => this.summary(row, byChild, now));
  }

  private summary(row: AssignmentRow, byChild: Map<string, SessionFact[]>, now: Date): AssignmentSummary {
    const completedCount = row.recipients.filter(
      (recipient) =>
        recipientProgress(
          recipientVersionIds(row, recipient.games),
          row.opensAt,
          byChild.get(recipient.childId) ?? [],
          row.assignmentId,
        ).completionStatus === 'COMPLETED',
    ).length;
    return {
      maxPlays: row.maxPlays,
      assignmentId: row.assignmentId,
      title: row.title,
      note: row.note,
      opensAt: row.opensAt.toISOString(),
      dueAt: row.dueAt?.toISOString() ?? null,
      state: assignmentState(row, now),
      allocation: row.allocation,
      targetType: row.targetType,
      targetLabel: row.targetType === 'CHILDREN' ? `${row.recipients.length} trẻ` : row.targetLabel,
      createdByName: row.creator.fullName,
      gameCount: row.items.length,
      recipientCount: row.recipients.length,
      completedCount,
      pendingReplayCount: row.recipients.reduce((count, recipient) =>
        count + recipient.replayRequests.filter(r => r.status === 'PENDING').length, 0),
    };
  }

  async detail(teacher: Principal, classId: string, assignmentId: string): Promise<AssignmentDetail> {
    await this.classrooms.requireTeacherOf(teacher, classId);
    return this.detailForClass(classId, assignmentId, 'teacher');
  }
  /** Admin, read-only. find() is scoped to the class, so another class's assignment is a 404. */
  adminDetail(classId: string, assignmentId: string): Promise<AssignmentDetail> {
    return this.detailForClass(classId, assignmentId, 'admin');
  }
  private async detailForClass(
    classId: string,
    assignmentId: string,
    viewer: AssignmentViewer,
  ): Promise<AssignmentDetail> {
    const found = await this.repository.find(classId, assignmentId, viewer);
    if (!found) throw new NotFoundException(NOT_FOUND);
    const row = withGames(found);
    const versionIds = row.items.map((item) => item.version.versionId);
    const childIds = row.recipients.map((recipient) => recipient.childId);
    const [byChild, names, current] = await Promise.all([
      this.repository.sessions(childIds, versionIds, row.opensAt).then(sessionsByChild),
      this.classrooms.childNames(childIds),
      this.classrooms.currentChildren(classId),
    ]);
    const inClass = new Set(current.map((child) => child.childId));
    return {
      ...this.summary(row, byChild, this.now()),
      lessonSnapshot: row.lessonSnapshot as AssignmentDetail['lessonSnapshot'],
      games: row.items.map((item) => game(item.version)),
      allocations: row.recipients
        .flatMap((recipient) =>
          recipient.games.map((entry) =>
            allocationRow(recipient.childId, names.get(recipient.childId) ?? '', entry),
          ),
        )
        .sort(
          (a, b) =>
            a.fullName.localeCompare(b.fullName, 'vi') || a.activityName.localeCompare(b.activityName, 'vi'),
        ),
      recipients: row.recipients
        .map((recipient) => {
          const own = recipientVersionIds(row, recipient.games);
          const progress = recipientProgress(
            own,
            row.opensAt,
            byChild.get(recipient.childId) ?? [],
            row.assignmentId,
          );
          const playCounts = own.map((versionId) => ({
            versionId,
            ...playBalance(row, versionId, byChild.get(recipient.childId) ?? [], recipient.replayRequests),
          }));
          const pendingReplays = recipient.replayRequests
            .filter(r => r.status === 'PENDING')
            .map(r => ({
              requestId: r.requestId,
              versionId: r.versionId,
              completedPlays: playCounts.find(game => game.versionId === r.versionId)?.completedPlays ?? 0,
              requestedAt: r.requestedAt.toISOString(),
            }));
          return {
            childId: recipient.childId,
            fullName: names.get(recipient.childId) ?? '',
            inClass: inClass.has(recipient.childId),
            state: recipientWindow(row, recipient.extendedUntil, this.now()).state,
            playableUntil: playableUntil(row, recipient.extendedUntil)?.toISOString() ?? null,
            extendedUntil: recipient.extendedUntil?.toISOString() ?? null,
            versionIds: own,
            playCounts,
            ...progress,
            pendingReplays,
            pendingReplay: pendingReplays[0] ?? null,
          };
        })
        .sort((a, b) => a.fullName.localeCompare(b.fullName, 'vi')),
    };
  }

  private async requireOpenForChanges(teacher: Principal, classId: string, assignmentId: string) {
    await this.classrooms.requireTeacherOfActive(teacher, classId);
    const row = await this.repository.find(classId, assignmentId);
    if (!row) throw new NotFoundException(NOT_FOUND);
    if (row.status === 'CANCELLED') throw new ApiProblem('ASSIGNMENT_CANCELLED');
    return withGames(row);
  }

  async update(
    teacher: Principal,
    classId: string,
    assignmentId: string,
    input: UpdateAssignmentInput,
  ): Promise<AssignmentDetail> {
    const row = await this.requireOpenForChanges(teacher, classId, assignmentId);
    let dueAt: Date | null | undefined;
    if (input.dueAt !== undefined) {
      dueAt = input.dueAt === null ? null : new Date(input.dueAt);
      if (dueAt && (dueAt <= row.opensAt || dueAt <= this.now()))
        throw new ApiProblem('ASSIGNMENT_PERIOD_INVALID');
    }
    await this.repository.update(assignmentId, {
      title: input.title,
      note: input.note,
      dueAt,
      status: input.status,
    }, teacher.userId, this.now());
    return this.detail(teacher, classId, assignmentId);
  }

  /** "Giao lại": these children may start the games again until `until`. */
  async extend(
    teacher: Principal,
    classId: string,
    assignmentId: string,
    input: ExtendAssignmentInput,
  ): Promise<AssignmentDetail> {
    const row = await this.requireOpenForChanges(teacher, classId, assignmentId);
    const until = new Date(input.until);
    if (until <= this.now()) throw new ApiProblem('ASSIGNMENT_PERIOD_INVALID');
    const recipients = new Set(row.recipients.map((recipient) => recipient.childId));
    if (input.childIds.some((id) => !recipients.has(id))) throw new ApiProblem('ASSIGNMENT_RECIPIENTS_INVALID');
    await this.repository.extend(assignmentId, input.childIds, until, teacher.userId);
    return this.detail(teacher, classId, assignmentId);
  }

  async decideReplay(
    teacher: Principal,
    classId: string,
    assignmentId: string,
    requestId: string,
    input: DecideReplayInput,
  ): Promise<AssignmentDetail> {
    await this.requireOpenForChanges(teacher, classId, assignmentId);
    const request = await this.repository.findRequest(classId, assignmentId, requestId);
    if (!request) throw new NotFoundException('Không tìm thấy yêu cầu chơi lại.');
    if (request.status !== 'PENDING') throw new ApiProblem('REPLAY_ALREADY_DECIDED');
    const now = this.now();
    const until = input.approve && input.until ? new Date(input.until) : null;
    const needsTime =
      !request.versionId ||
      (request.recipient.assignment.dueAt &&
        request.recipient.assignment.dueAt < now &&
        (!request.recipient.extendedUntil || request.recipient.extendedUntil < now));
    if (
      input.approve &&
      ((needsTime && !until) || (until && until <= now) || (request.versionId && !input.extraPlays))
    )
      throw new ApiProblem('ASSIGNMENT_PERIOD_INVALID');
    const decided = await this.repository.decide(request, {
      approve: input.approve,
      extraPlays: input.approve && request.versionId ? input.extraPlays : undefined,
      until,
      decidedBy: teacher.userId,
      now,
    });
    if (!decided) throw new ApiProblem('REPLAY_ALREADY_DECIDED');
    return this.detail(teacher, classId, assignmentId);
  }

  // ---------- Child ----------

  /** Opened work of the child (current class + home practice), open ones first. */
  async forChild(child: ChildPrincipal): Promise<ChildAssignment[]> {
    const classId = await this.classrooms.currentClassId(child.childId);
    const now = this.now();
    const rows = (await this.repository.forChild(child.childId, classId, now)).filter(
      (r) => recipientVersionIds(r.assignment, r.games).length > 0,
    );
    if (!rows.length) return [];
    const versionIds = [
      ...new Set(rows.flatMap((row) => row.assignment.items.map((item) => item.version.versionId))),
    ];
    const since = new Date(Math.min(...rows.map((row) => row.assignment.opensAt.getTime())));
    const sessions = await this.repository.sessions([child.childId], versionIds, since);
    const items = rows.map((row): ChildAssignment => {
      const assignment = row.assignment;
      const months = ageOnOpeningDay(row.child.dob, assignment.opensAt);
      const ids = recipientVersionIds(assignment, row.games);
      const progress = recipientProgress(ids, assignment.opensAt, sessions, assignment.assignmentId);
      const done = new Set(progress.completedVersionIds);
      const until = playableUntil(assignment, row.extendedUntil);
      // The query orders newest first. Keep the latest decision for each game and for time.
      const seen = new Set<string | null>();
      const replayRequests = row.replayRequests.filter(request => {
        if (seen.has(request.versionId)) return false;
        seen.add(request.versionId);
        return true;
      }).map(request => ({
        requestId: request.requestId,
        versionId: request.versionId,
        status: request.status,
        requestedAt: request.requestedAt.toISOString(),
        grantedUntil: request.grantedUntil?.toISOString() ?? null,
      }));
      return {
        assignmentId: assignment.assignmentId,
        source: assignment.source,
        title: assignment.title,
        note: assignment.note,
        dueAt: assignment.dueAt?.toISOString() ?? null,
        playableUntil: until?.toISOString() ?? null,
        state: canStart(assignment, row.extendedUntil, now) ? 'OPEN' : 'CLOSED',
        completionStatus: progress.completionStatus,
        games: assignment.items
          .filter(({ version }) => ids.includes(version.versionId))
          .map(({ version }) => {
            const { completedPlays, remainingPlays } = playBalance(
              assignment,
              version.versionId,
              sessions,
              row.replayRequests,
            );
            return {
              completedPlays,
              remainingPlays,
              versionId: version.versionId,
              name: versionLabel(version.activity.name, version.versionNumber),
              gameType: version.gameType,
              difficulty: version.difficulty,
              coverAssetIds: coverAssetIds(version),
              completed: done.has(version.versionId),
              available: remainingPlays !== 0 && isPlayableForAge(version, months),
            };
          }),
        replayRequests,
        replayRequest: replayRequests.find(r => r.status === 'PENDING') ?? replayRequests[0] ?? null,
      };
    });
    // Open first (nearest deadline first, no deadline last), then closed (most recent first).
    const deadline = (item: ChildAssignment) => (item.playableUntil ? Date.parse(item.playableUntil) : Infinity);
    return [
      ...items.filter((item) => item.state === 'OPEN').sort((a, b) => deadline(a) - deadline(b)),
      ...items.filter((item) => item.state === 'CLOSED'),
    ];
  }

  async pendingReplays(child: ChildPrincipal) {
    const classId = await this.classrooms.currentClassId(child.childId);
    if (!classId) return [];
    const pending = await this.repository.pendingReplays(child.childId, classId, this.now());
    return pending.map(({ recipient, requestedAt, requestId, versionId }) => ({
      requestId, versionId,
      assignmentId: recipient.assignmentId,
      requestedAt: requestedAt.toISOString(),
    }));
  }

  async requestReplay(child: ChildPrincipal, assignmentId: string, versionId?: string, requestKey?: string) {
    const recipient = await this.repository.findRecipient(child.childId, assignmentId);
    const classId = await this.classrooms.currentClassId(child.childId);
    const now = this.now();
    // Family picks have no teacher to ask: the guardian simply picks again.
    if (
      !recipient ||
      !classId ||
      recipient.assignment.classId !== classId ||
      recipient.assignment.status !== 'ACTIVE' ||
      recipient.assignment.opensAt > now
    )
      throw new NotFoundException(NOT_FOUND);
    if (!requestKey && !versionId && canStart(recipient.assignment, recipient.extendedUntil, now))
      throw new ApiProblem('REPLAY_NOT_NEEDED');
    const request = await this.repository.requestReplay(recipient.recipientId, versionId, now, requestKey);
    return {
      requestId: request.requestId,
      versionId: request.versionId,
      status: request.status,
      requestedAt: request.requestedAt.toISOString(),
      grantedUntil: request.grantedUntil?.toISOString() ?? null,
    };
  }

  async requirePlayableAssignment(childId: string, assignmentId: string, versionId: string) {
    const [recipient, classId] = await Promise.all([
      this.repository.findRecipientGame(childId, assignmentId, versionId),
      this.classrooms.currentClassId(childId),
    ]);
    if (!recipient) throw new NotFoundException(NOT_FOUND);
    const { assignment, extendedUntil } = recipient;
    const version = assignment.items[0]?.version;
    // Family picks (no class) stay playable while the child is in a class; teacher work only for the current class.
    const reachable =
      assignment.source === 'GUARDIAN'
        ? assignment.classId === null
        : classId !== null && assignment.classId === classId;
    // ADAPTIVE: only the version given to this child.
    const own = assignment.allocation === 'FIXED' || recipient.games.length > 0;
    if (!version || !own || !reachable || !canStart(assignment, extendedUntil, this.now()))
      throw new NotFoundException(NOT_FOUND);
    const { ageGroup } = version;
    if (!ageGroup) throw new ApiProblem('GAME_AGE_GROUP_MISSING');
    if (!ageGroupAccepts(ageGroup, ageOnOpeningDay(recipient.child.dob, assignment.opensAt)))
      throw new ApiProblem('ASSIGNMENT_AGE_MISMATCH');
    return { assignment, version, ageGroup: `${ageGroup.minAge}-${ageGroup.maxAge}` };
  }

  /** Versions visible to the child through any currently open assignment. */
  async playableVersionIds(childId: string): Promise<Set<string>> {
    const classId = await this.classrooms.currentClassId(childId);
    const now = this.now();
    const rows = await this.repository.forChild(childId, classId, now);
    return new Set(
      rows
        .filter((row) => canStart(row.assignment, row.extendedUntil, now))
        .flatMap(({ assignment, child, games }) => {
          const months = ageOnOpeningDay(child.dob, assignment.opensAt);
          const own = new Set(recipientVersionIds(assignment, games));
          return assignment.items
            .filter(({ version }) => own.has(version.versionId) && isPlayableForAge(version, months))
            .map(({ version }) => version.versionId);
        }),
    );
  }
}
