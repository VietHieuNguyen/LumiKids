import { Injectable } from '@nestjs/common';
import {
  ageGroupAccepts,
  ageInMonths,
  versionLabel,
  vietnamDate,
} from '@lumikids/shared';
import type {
  AdaptiveAssignmentPreviewInput,
  AllocationChoice,
  AllocationOverride,
  AllocationPreview,
  AllocationRow,
  AssignmentDetail,
  CreateAdaptiveAssignmentData,
  CreateAdaptiveFamilyActivityData,
  FamilyActivity,
} from '@lumikids/shared';
import { ApiProblem } from '../../../common/http/api-problem.js';
import type { Principal } from '../../../common/security/principal.js';
import { PrismaService } from '../../../prisma/prisma.service.js';
import { ClassroomsService } from '../../classrooms/classrooms.service.js';
import { isAssessmentAgeGroup } from '../../evaluation-profile/domain/assessment-profile-rules.js';
import {
  PrismaAssessmentProfileReader,
  type AssessmentProfileViewer,
} from '../../evaluation-profile/infrastructure/prisma-assessment-profile-reader.js';
import { AssignmentsService } from '../../learning-content/assignments.service.js';
import type { AllocationToStore } from '../../learning-content/assignments.repository.js';
import { adaptiveRules } from '../domain/adaptive-rules.js';
import {
  allocateVersion,
  type AllocationCandidate,
} from '../domain/version-allocation.js';
import { PrismaAdaptiveStates } from '../infrastructure/prisma-adaptive-states.js';

type Context = 'SCHOOL' | 'HOME';

interface Allocation {
  rows: (AllocationRow & { versionId: string | null })[];
  choices: Record<string, AllocationChoice[]>;
}

const key = (childId: string, activityId: string) => `${childId}:${activityId}`;

/**
 * ADAPTIVE assignments (BR-19, FR-5.3 AC-01): the adult chooses built-in activities; for each
 * recipient the system gives one version per activity at the child's ADAPT-1 target difficulty for
 * that activity's criterion only, checked against the child's age on the opening day; without one
 * the child gets nothing unless the adult picks another version. The adult reviews the table and may switch a child to another version of the same activity
 * before confirming. The allocation is fixed when the assignment is created.
 */
@Injectable()
export class AdaptiveAssignmentsService {
  /** Overridable clock for tests. */
  now: () => Date = () => new Date();

  constructor(
    private readonly prisma: PrismaService,
    private readonly profiles: PrismaAssessmentProfileReader,
    private readonly adaptive: PrismaAdaptiveStates,
    private readonly assignments: AssignmentsService,
    private readonly classrooms: ClassroomsService,
  ) {}

  // ---------- Teacher ----------

  async previewForClass(
    teacher: Principal,
    classId: string,
    input: AdaptiveAssignmentPreviewInput,
  ): Promise<AllocationPreview> {
    const { childIds } = await this.assignments.adaptiveRecipients(teacher, classId, input.target);
    const opensAt = input.opensAt ? new Date(input.opensAt) : this.now();
    return this.present(
      await this.allocate({ kind: 'teacher', userId: teacher.userId, classId }, childIds, input.activityIds, opensAt),
    );
  }

  async createForClass(
    teacher: Principal,
    classId: string,
    input: CreateAdaptiveAssignmentData,
  ): Promise<AssignmentDetail> {
    const { previous, ...request } = input.requestKey ? await this.assignments.reviewRequest(teacher, classId, input) : {};
    if (previous) return this.assignments.detail(teacher, classId, previous);
    const { childIds, targetLabel } = await this.assignments.adaptiveRecipients(teacher, classId, input.target);
    if (input.expectedChildIds) this.assignments.checkRecipients(childIds, input.expectedChildIds);
    const now = this.now();
    const opensAt = input.opensAt ? new Date(input.opensAt) : now;
    const allocation = await this.allocate(
      { kind: 'teacher', userId: teacher.userId, classId },
      childIds,
      input.activityIds,
      opensAt,
    );
    if (input.expectedRows) this.verifyPreview(allocation, input.expectedRows);
    const assignmentId = await this.assignments.createAdaptive({
      maxPlays:input.maxPlays,
      ...request, lesson: input.lesson,
      groupId: input.target.type === 'GROUP' ? input.target.groupId : undefined,
      source: 'TEACHER',
      classId,
      createdBy: teacher.userId,
      title: input.title,
      note: input.note,
      opensAt,
      dueAt: input.dueAt ? new Date(input.dueAt) : null,
      targetType: input.target.type,
      targetLabel,
      childIds,
      activityIds: input.activityIds,
      allocations: this.withOverrides(allocation, input.overrides),
    });
    return this.assignments.detail(teacher, classId, assignmentId);
  }

  // ---------- Guardian (home practice for one managed child) ----------

  async previewForChild(
    guardian: Principal,
    childId: string,
    activityIds: readonly string[],
  ): Promise<AllocationPreview> {
    await this.requireGuardianOf(guardian, childId);
    return this.present(
      await this.allocate({ kind: 'guardian', userId: guardian.userId }, [childId], activityIds, this.now()),
    );
  }

  async createForChild(
    guardian: Principal,
    childId: string,
    input: CreateAdaptiveFamilyActivityData,
  ): Promise<FamilyActivity> {
    await this.requireGuardianOf(guardian, childId);
    const { previous, ...request } = await this.assignments.familyRequest(guardian, childId, input);
    if (previous) return this.assignments.familyPick(childId, previous);
    const now = this.now();
    const allocation = await this.allocate(
      { kind: 'guardian', userId: guardian.userId },
      [childId],
      input.activityIds,
      now,
    );
    this.verifyPreview(allocation, input.expectedRows);
    const assignmentId = await this.assignments.createAdaptive({
      ...request,
      source: 'GUARDIAN',
      classId: null,
      createdBy: guardian.userId,
      title: input.title,
      note: '',
      opensAt: now,
      dueAt: input.dueAt ? new Date(input.dueAt) : null,
      targetType: 'CHILDREN',
      targetLabel: 'Phụ huynh chọn',
      childIds: [childId],
      activityIds: input.activityIds,
      allocations: this.withOverrides(allocation, input.overrides),
    });
    return this.assignments.familyPick(childId, assignmentId);
  }

  private async requireGuardianOf(guardian: Principal, childId: string) {
    const link = await this.prisma.guardianChild.findUnique({
      where: { guardianId_childId: { guardianId: guardian.userId, childId } },
      select: { childId: true },
    });
    if (!link) throw new ApiProblem('FAMILY_CHILD_NOT_FOUND');
  }

  // ---------- Allocation ----------

  private verifyPreview(allocation: Allocation, expected: CreateAdaptiveFamilyActivityData['expectedRows']) {
    const fingerprint = (rows: typeof expected) => rows.map(row =>
      [row.childId, row.activityId, row.versionId, row.targetDifficulty].join(':')).sort().join(',');
    if (fingerprint(allocation.rows) !== fingerprint(expected)) throw new ApiProblem('ASSIGNMENT_REVIEW_CHANGED');
  }

  private present(allocation: Allocation): AllocationPreview {
    return { rows: allocation.rows, choices: allocation.choices };
  }

  /** The adult's switches, each to another version of the same activity that fits the child. */
  private withOverrides(
    allocation: Allocation,
    overrides: readonly AllocationOverride[],
  ): AllocationToStore[] {
    const byKey = new Map(overrides.map((entry) => [key(entry.childId, entry.activityId), entry.versionId]));
    for (const entry of overrides) {
      const allowed = allocation.choices[key(entry.childId, entry.activityId)] ?? [];
      if (!allowed.some((choice) => choice.versionId === entry.versionId))
        throw new ApiProblem('ADAPTIVE_OVERRIDE_INVALID');
    }
    return allocation.rows.map((row) => {
      const switched = byKey.get(key(row.childId, row.activityId));
      const changed = switched !== undefined && switched !== row.versionId;
      return {
        childId: row.childId,
        activityId: row.activityId,
        versionId: changed ? switched : row.versionId,
        targetDifficulty: row.targetDifficulty,
        chosenBy: changed ? 'ADULT' : 'SYSTEM',
        reason: (changed ? 'Người lớn chọn phiên bản này.' : row.reason).slice(0, 300),
      };
    });
  }

  private async allocate(
    viewer: AssessmentProfileViewer,
    childIds: readonly string[],
    activityIds: readonly string[],
    opensAt: Date,
  ): Promise<Allocation> {
    const now = this.now();
    const [activities, versions, children, groups, names] = await Promise.all([
      this.prisma.activity.findMany({
        where: { activityId: { in: [...activityIds] } },
        select: { activityId: true, name: true, criterionCode: true },
      }),
      this.prisma.activityVersion.findMany({
        where: { activityId: { in: [...activityIds] }, status: 'ACTIVE', scope: 'LIBRARY' },
        select: {
          versionId: true,
          activityId: true,
          versionNumber: true,
          difficulty: true,
          ageGroup: { select: { minAge: true, maxAge: true } },
          creator: { select: { fullName: true } },
          activity: { select: { name: true } },
        },
      }),
      this.prisma.child.findMany({
        where: { childId: { in: [...childIds] } },
        select: { childId: true, dob: true },
      }),
      this.prisma.ageGroup.findMany({ select: { minAge: true, maxAge: true } }),
      this.classrooms.childNames(childIds),
    ]);
    if (activities.length !== new Set(activityIds).size) throw new ApiProblem('ACTIVITY_UNKNOWN');
    const ordered = activityIds.map((id) => activities.find((activity) => activity.activityId === id)!);
    const criterionCodes = [...new Set(ordered.map((activity) => activity.criterionCode))];

    const played = await this.prisma.playSession.groupBy({
      by: ['childId', 'versionId', 'context'],
      where: {
        childId: { in: [...childIds] },
        versionId: { in: versions.map((version) => version.versionId) },
      },
      _max: { startedAt: true },
    });

    const rows: Allocation['rows'] = [];
    const choices: Allocation['choices'] = {};
    for (const childId of childIds) {
      const child = children.find((entry) => entry.childId === childId);
      if (!child) throw new ApiProblem('ASSIGNMENT_RECIPIENTS_INVALID');
      const months = ageInMonths(child.dob, vietnamDate(opensAt));
      const group = groups.find((entry) => ageGroupAccepts(entry, months));
      const label = group ? `${group.minAge}-${group.maxAge}` : null;
      const contexts: Context[] = await this.profiles.contexts(viewer, childId);
      // ADAPT-1 targets from the evidence the viewer may see (EASY without evidence or age group).
      const targets = isAssessmentAgeGroup(label)
        ? await this.prisma.$transaction((tx) =>
            this.adaptive.compute(tx, { childId, ageGroup: label }, criterionCodes, contexts, now),
          )
        : [];
      const lastPlayed = (versionId: string) => {
        const times = played
          .filter((row) => row.childId === childId && row.versionId === versionId && row.context && contexts.includes(row.context))
          .flatMap((row) => (row._max.startedAt ? [row._max.startedAt.getTime()] : []));
        return times.length ? new Date(Math.max(...times)) : null;
      };
      for (const activity of ordered) {
        const target = targets.find((entry) => entry.criterionCode === activity.criterionCode);
        const targetDifficulty = target?.targetDifficulty ?? adaptiveRules.initial;
        const fitting: AllocationCandidate[] = versions
          .filter((version) => version.activityId === activity.activityId && ageGroupAccepts(version.ageGroup, months))
          .map((version) => ({
            versionId: version.versionId,
            name: versionLabel(version.activity.name, version.versionNumber),
            difficulty: version.difficulty,
            versionNumber: version.versionNumber,
            creatorName: version.creator.fullName,
            lastPlayedAt: lastPlayed(version.versionId),
          }));
        const pick = allocateVersion(
          targetDifficulty,
          fitting,
          now,
          !target || (target.decision === 'INITIAL' && target.sessionIds.length === 0),
        );
        choices[key(childId, activity.activityId)] = fitting
          .sort((a, b) => adaptiveRules.ladder.indexOf(a.difficulty) - adaptiveRules.ladder.indexOf(b.difficulty) || b.versionNumber - a.versionNumber)
          .map(({ versionId, name, difficulty, creatorName }) => ({ versionId, name, difficulty, creatorName }));
        rows.push({
          childId,
          fullName: names.get(childId) ?? '',
          activityId: activity.activityId,
          activityName: activity.name,
          targetDifficulty,
          versionId: pick.version?.versionId ?? null,
          versionName: pick.version?.name ?? null,
          difficulty: pick.version?.difficulty ?? null,
          chosenBy: 'SYSTEM',
          reason: pick.reason,
        });
      }
    }
    return { rows, choices };
  }
}
