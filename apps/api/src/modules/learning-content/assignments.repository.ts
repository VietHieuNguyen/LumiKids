import { exhausted } from './play-limit.js';
import { type AssignmentPage, pageArgs, pageFilter } from './assignment-page.js';
import { ApiProblem } from '../../common/http/api-problem.js';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';
import { teacherPlayEnrollment } from '../classrooms/teacher-play-access.js';
import type { Prisma } from '../../generated/prisma/client.js';
import type { AssignmentTargetType } from '../../generated/prisma/enums.js';

const versionSelect = {
  versionId: true,
  ageGroupId: true,
  gameType: true,
  difficulty: true,
  content: true,
  versionNumber: true,
  status: true,
  scope: true,
  createdBy: true,
  ageGroup: { select: { name: true, minAge: true, maxAge: true } },
  activity: { select: { name: true } },
} as const satisfies Prisma.ActivityVersionSelect;

/** ADAPTIVE: what one child was given for one activity (null version = nothing fitted). */
const recipientGameSelect = {
  activityId: true,
  versionId: true,
  targetDifficulty: true,
  chosenBy: true,
  reason: true,
  activity: { select: { name: true } },
  version: { select: versionSelect },
} as const satisfies Prisma.ActivityRecipientGameSelect;

const assignmentInclude = {
  creator: { select: { fullName: true } },
  classroom: { select: { className: true } },
  items: {
    orderBy: { position: 'asc' },
    select: { version: { select: versionSelect } },
  },
  activities: {
    orderBy: { position: 'asc' },
    select: { activityId: true },
  },
  recipients: {
    select: {
      recipientId: true,
      childId: true,
      extendedUntil: true,
      replayRequests: {
        where: { OR: [{ status: 'PENDING' }, { status: 'APPROVED', grantedPlays: { not: null } }] },
        select: { requestId: true, requestedAt: true, versionId: true, status: true, grantedPlays: true },
      },
      games: { select: recipientGameSelect },
    },
  },
} as const satisfies Prisma.ActivityAssignmentInclude;

export type AssignmentViewer = 'teacher' | 'admin';

// Recipient snapshots outlive enrollment. Check today's access before loading
// a teacher's progress, adaptive allocations or replay requests (BR-15/16).
function visibleRecipient(classId: string): Prisma.ActivityRecipientWhereInput {
  return { child: { enrollments: { some: teacherPlayEnrollment(classId) } } };
}

function classAssignmentInclude(classId: string, viewer: AssignmentViewer) {
  if (viewer === 'admin') return assignmentInclude;
  return {
    ...assignmentInclude,
    recipients: { ...assignmentInclude.recipients, where: visibleRecipient(classId) },
  };
}

export type AssignmentVersion = Prisma.ActivityVersionGetPayload<{
  select: typeof versionSelect;
}>;
export type AssignmentRow = Prisma.ActivityAssignmentGetPayload<{
  include: typeof assignmentInclude;
}>;
export type RecipientGame = Prisma.ActivityRecipientGameGetPayload<{
  select: typeof recipientGameSelect;
}>;
/** ADAPTIVE: one child × one activity to store when the assignment is created. */
export interface AllocationToStore {
  childId: string;
  activityId: string;
  versionId: string | null;
  targetDifficulty: 'EASY' | 'MEDIUM' | 'HARD';
  chosenBy: 'SYSTEM' | 'ADULT';
  reason: string;
}
export interface SessionFact {
  childId: string;
  assignmentId: string | null;
  versionId: string;
  status: 'IN_PROGRESS' | 'COMPLETED' | 'ABANDONED';
  startedAt: Date;
}

@Injectable()
export class AssignmentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Versions whose game is still ACTIVE in the library (only these may be assigned). */
  playableVersions(versionIds: readonly string[]) {
    return this.prisma.activityVersion.findMany({
      where: {
        versionId: { in: [...versionIds] },
        status: 'ACTIVE',
      },
      select: versionSelect,
    });
  }

  /** Birthdays for the age check (R-01). */
  childDobs(childIds: readonly string[]) {
    return this.prisma.child.findMany({
      where: { childId: { in: [...childIds] } },
      select: { childId: true, fullName: true, dob: true, status: true },
    });
  }

  async previousRequest(createdBy: string, requestKey: string, requestHash: string) {
    const row = await this.prisma.activityAssignment.findUnique({
      where: { createdBy_requestKey: { createdBy, requestKey } },
      select: { assignmentId: true, requestHash: true },
    });
    if (row && row.requestHash !== requestHash) throw new ApiProblem('ASSIGNMENT_REVIEW_CHANGED');
    return row?.assignmentId;
  }

  async create(data: {
    expectedAges?: { versionId: string; ageGroupId: string }[];
    maxPlays?: number;
    requestKey?: string;
    requestHash?: string;
    lesson?: { lessonPlanId: string; revision: number };
    groupId?: string;
    source?: 'TEACHER' | 'GUARDIAN';
    classId: string | null;
    title: string;
    note: string;
    createdBy: string;
    opensAt: Date;
    dueAt: Date | null;
    targetType: AssignmentTargetType;
    targetLabel: string;
    versionIds: readonly string[];
    childIds: readonly string[];
    /** ADAPTIVE: the chosen activities and the version given to each child. */
    adaptive?: { activityIds: readonly string[]; allocations: readonly AllocationToStore[] };
  }): Promise<string> {
    const { versionIds, childIds, adaptive, lesson, groupId, expectedAges, ...fields } = data;
    return this.prisma.$transaction(async (tx) => {
      if (fields.requestKey) {
        // Serialize retries even when the first transaction has not committed yet.
        await tx.$queryRaw`SELECT 1 AS "locked" FROM pg_advisory_xact_lock(hashtextextended(${fields.createdBy + fields.requestKey}, 0))`;
        const prior = await tx.activityAssignment.findUnique({
          where: { createdBy_requestKey: { createdBy: fields.createdBy, requestKey: fields.requestKey } },
        });
        if (prior) {
          if (prior.requestHash !== fields.requestHash) throw new ApiProblem('ASSIGNMENT_REVIEW_CHANGED');
          return prior.assignmentId;
        }
      }
      if (fields.classId) {
        const count = await tx.child.count({
          where: {
            status: 'ACTIVE',
            enrollments: { some: { classId: fields.classId, endedAt: null } },
            ...(fields.targetType === 'CHILDREN' ? { childId: { in: [...childIds] } } : {}),
            ...(groupId ? { groupMemberships: { some: { groupId } } } : {}),
          },
        });
        if (count !== childIds.length) throw new ApiProblem('ASSIGNMENT_REVIEW_CHANGED');
      }
      const eligible = await tx.child.count({
        where: {
          childId: { in: [...childIds] },
          status: 'ACTIVE',
          ...(fields.classId ? { enrollments: { some: { classId: fields.classId, endedAt: null } } } : {}),
          ...(groupId ? { groupMemberships: { some: { groupId } } } : {}),
        },
      });
      if (eligible !== childIds.length) throw new ApiProblem('ASSIGNMENT_REVIEW_CHANGED');
      const plan = lesson
        ? await tx.lessonPlan.findFirst({
            where: { ...lesson, createdBy: fields.createdBy, status: 'COMPLETE' },
            select: {
              lessonPlanId: true,
              revision: true,
              title: true,
              objectives: true,
              durationMinutes: true,
              blocks: {
                orderBy: { position: 'asc' },
                select: {
                  position: true,
                  title: true,
                  instruction: true,
                  durationMinutes: true,
                  versionId: true,
                },
              },
            },
          })
        : null;
      if (lesson && !plan) throw new ApiProblem('ASSIGNMENT_REVIEW_CHANGED');
      // Serialize the final age check with library edits. Lock versions in stable order.
      const locked = await tx.$queryRaw<{ versionId: string; ageGroupId: string }[]>`
        SELECT "versionId", "ageGroupId" FROM "ActivityVersion"
        WHERE "versionId" = ANY(${[...versionIds]}::uuid[]) AND status='ACTIVE'
        ORDER BY "versionId" FOR SHARE`;
      const ages = new Map(locked.map((v) => [v.versionId, v.ageGroupId]));
      if (ages.size !== versionIds.length || expectedAges?.some((v) => ages.get(v.versionId) !== v.ageGroupId))
        throw new ApiProblem('ASSIGNMENT_REVIEW_CHANGED');
      if (plan) {
        const blockVersions = [...new Set(plan.blocks.flatMap((b) => (b.versionId ? [b.versionId] : [])))];
        const planned = adaptive
          ? (
              await tx.activityVersion.findMany({
                where: { versionId: { in: blockVersions } },
                select: { activityId: true },
              })
            ).map((v) => v.activityId)
          : blockVersions;
        const actual = adaptive ? adaptive.activityIds : versionIds;
        const expected = new Set(planned);
        if (expected.size !== actual.length || actual.some((id) => !expected.has(id)))
          throw new ApiProblem('LESSON_GAMES_MISMATCH');
      }
      const assigned = adaptive
        ? new Set(adaptive.allocations.filter((a) => a.versionId).map((a) => a.childId))
        : new Set(childIds);
      const recipients = childIds.filter((id) => assigned.has(id));
      if (!recipients.length) throw new ApiProblem('ADAPTIVE_NO_VERSION');
      const skipped = childIds
        .filter((id) => !assigned.has(id))
        .map((childId) => ({ childId, reason: 'NO_MATCHING_VERSION' }));
      const row = await tx.activityAssignment.create({
        data: {
          ...fields,
          skippedAllocations: skipped.length ? skipped : undefined,
          lessonSnapshot: plan ?? undefined,
          allocation: adaptive ? 'ADAPTIVE' : 'FIXED',
          items: {
            create: versionIds.map((versionId, position) => ({
              versionId,
              position,
              assignedAgeGroupId: ages.get(versionId),
            })),
          },
          recipients: { create: recipients.map((childId) => ({ childId })) },
          ...(adaptive
            ? {
                activities: {
                  create: adaptive.activityIds.map((activityId, position) => ({
                    activityId,
                    position,
                  })),
                },
              }
            : {}),
        },
        select: { assignmentId: true, source: true },
      });
      if (adaptive)
        await tx.activityRecipientGame.createMany({
          data: adaptive.allocations
            .filter((a) => assigned.has(a.childId))
            .map((allocation) => ({
              assignmentId: row.assignmentId,
              ...allocation,
            })),
        });
      if (row.source === 'TEACHER')
        await tx.notificationOutbox.create({
          data: {
            kind: 'assignment',
            eventId: 'assignment:' + row.assignmentId,
            payload: { assignmentId: row.assignmentId },
          },
        });
      return row.assignmentId;
    });
  }

  listForClass(classId: string, viewer: AssignmentViewer = 'teacher', page?: AssignmentPage) {
    return this.prisma.activityAssignment.findMany({
      where: {
        classId,
        AND: [pageFilter(page)],
        ...(page?.replay
          ? {
              recipients: {
                some: {
                  ...(viewer === 'teacher' ? visibleRecipient(classId) : {}),
                  replayRequests: { some: { status: 'PENDING' } },
                },
              },
            }
          : {}),
      },
      include: classAssignmentInclude(classId, viewer),
      orderBy: [{ opensAt: 'desc' }, { assignmentId: 'asc' }],
      ...pageArgs(page),
    });
  }
  /** Guardian-visible activities for one child: family picks plus active teacher assignments in their current class. */
  listFamilyPicks(childId: string, assignmentId?: string, page?: AssignmentPage) {
    return this.prisma.activityAssignment.findMany({
      where: {
        assignmentId,
        AND: [
          pageFilter(page, childId),
          {
            OR: [
              { allocation: 'FIXED', items: { some: {} } },
              {
                allocation: 'ADAPTIVE',
                recipients: { some: { childId, games: { some: { versionId: { not: null } } } } },
              },
            ],
          },
        ],
        recipients: { some: { childId } },
        OR: [
          { source: 'GUARDIAN' },
          {
            source: 'TEACHER',
            classroom: { enrollments: { some: { childId, endedAt: null } } },
          },
        ],
      },
      include: { ...assignmentInclude, recipients: { ...assignmentInclude.recipients, where: { childId } } },
      orderBy: [{ opensAt: 'desc' }, { assignmentId: 'asc' }],
      ...pageArgs(page),
    });
  }
  findFamilyPick(childId: string, assignmentId: string) {
    return this.prisma.activityAssignment.findFirst({
      where: {
        assignmentId,
        source: 'GUARDIAN',
        recipients: { some: { childId } },
      },
      select: { assignmentId: true, status: true },
    });
  }
  find(classId: string, assignmentId: string, viewer: AssignmentViewer = 'teacher') {
    return this.prisma.activityAssignment.findFirst({
      where: { classId, assignmentId },
      include: classAssignmentInclude(classId, viewer),
    });
  }
  async update(
    assignmentId: string,
    data: {
      title?: string;
      note?: string;
      dueAt?: Date | null;
      status?: 'CANCELLED';
    },
    actor?: string,
    now = new Date(),
  ): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const row = await tx.activityAssignment.update({
        where: { assignmentId },
        data,
        select: { status: true, opensAt: true, dueAt: true },
      });
      if (data.dueAt === undefined || row.status !== 'ACTIVE' || row.opensAt > now ||
          (row.dueAt && row.dueAt < now)) return;
      await tx.replayRequest.updateMany({
        where: { recipient: { assignmentId }, versionId: null, status: 'PENDING' },
        data: { status: 'APPROVED', decidedBy: actor, decidedAt: now,
          decisionSource: 'COMMON_DEADLINE', grantedUntil: row.dueAt },
      });
    });
  }
  async extend(assignmentId: string, childIds: readonly string[], until: Date, actor?: string): Promise<number> {
    return this.prisma.$transaction(async (tx) => {
      const recipients = await tx.activityRecipient.findMany({
        where: { assignmentId, childId: { in: [...childIds] } },
        select: { recipientId: true },
        orderBy: { recipientId: 'asc' },
      });
      let changed = 0;
      for (const { recipientId } of recipients) {
        await tx.$queryRaw`SELECT "recipientId" FROM "ActivityRecipient" WHERE "recipientId"=${recipientId}::uuid FOR UPDATE`;
        const result = await tx.activityRecipient.updateMany({
          where: { recipientId, OR: [{ extendedUntil: null }, { extendedUntil: { lt: until } }] },
          data: { extendedUntil: until },
        });
        changed += result.count;
        if (result.count)
          await tx.replayRequest.updateMany({
            where: { recipientId, status: 'PENDING', versionId: null },
            data: {
              status: 'APPROVED',
              decidedAt: new Date(),
              decidedBy: actor,
              decisionSource: 'EXTENSION',
              grantedUntil: until,
            },
          });
      }
      return changed;
    });
  }

  /**
   * Play facts for progress. PlaySession belongs to gameplay; this read-only query stays here because
   * gameplay already depends on learning-content (a module back-reference would be circular).
   */
  sessions(childIds: readonly string[], versionIds: readonly string[], since: Date): Promise<SessionFact[]> {
    if (!childIds.length || !versionIds.length) return Promise.resolve([]);
    return this.prisma.playSession.findMany({
      where: {
        childId: { in: [...childIds] },
        versionId: { in: [...versionIds] },
        assignmentId: { not: null },
        startedAt: { gte: since },
      },
      select: {
        childId: true,
        assignmentId: true,
        versionId: true,
        status: true,
        startedAt: true,
      },
    });
  }

  // ---------- Child ----------

  /**
   * Opened assignments of a child: the guardian's family picks always, plus the current class's teacher
   * assignments when the child is in a class. Work from a previous class is never returned.
   */
  forChild(childId: string, classId: string | null, now: Date) {
    return this.prisma.activityRecipient.findMany({
      where: {
        childId,
        assignment: {
          // Home practice is always included; class work only from the current class.
          OR: [
            { classId: null, source: 'GUARDIAN' },
            ...(classId ? [{ classId, source: 'TEACHER' as const }] : []),
          ],
          status: 'ACTIVE',
          opensAt: { lte: now },
        },
      },
      select: {
        recipientId: true,
        child: { select: { dob: true } },
        extendedUntil: true,
        games: { where: { versionId: { not: null } }, select: { versionId: true } },
        replayRequests: {
          orderBy: { requestedAt: 'desc' },
          select: { requestId: true, status: true, requestedAt: true, grantedUntil: true, versionId: true, grantedPlays: true },
        },
        assignment: {
          select: {
            assignmentId: true,
            source: true,
            maxPlays: true,
            allocation: true,
            title: true,
            note: true,
            status: true,
            opensAt: true,
            dueAt: true,
            items: {
              orderBy: { position: 'asc' },
              select: { version: { select: versionSelect } },
            },
          },
        },
      },
      orderBy: { assignment: { opensAt: 'desc' } },
    });
  }
  pendingReplays(childId: string, classId: string, now: Date) {
    return this.prisma.replayRequest.findMany({
      where: {
        status: 'PENDING',
        recipient: {
          childId,
          assignment: { classId, source: 'TEACHER', status: 'ACTIVE', opensAt: { lte: now } },
        },
      },
      select: { requestId: true, versionId: true, requestedAt: true, recipient: { select: { assignmentId: true } } },
    });
  }

  findRecipient(childId: string, assignmentId: string) {
    return this.prisma.activityRecipient.findUnique({
      where: { assignmentId_childId: { assignmentId, childId } },
      select: {
        recipientId: true,
        extendedUntil: true,
        assignment: {
          select: { classId: true, status: true, opensAt: true, dueAt: true },
        },
      },
    });
  }

  findRecipientGame(childId: string, assignmentId: string, versionId: string) {
    return this.prisma.activityRecipient.findUnique({
      where: { assignmentId_childId: { assignmentId, childId } },
      select: {
        child: { select: { dob: true } },
        extendedUntil: true,
        games: { where: { versionId }, select: { versionId: true } },
        assignment: {
          select: {
            classId: true,
            source: true,
            maxPlays: true,
            allocation: true,
            status: true,
            opensAt: true,
            dueAt: true,
            items: {
              where: { versionId, version: { status: 'ACTIVE' } },
              select: { version: { select: versionSelect } },
            },
          },
        },
      },
    });
  }
  /** Idempotent: a second request while one is pending returns the pending one (partial unique index). */
  async requestReplay(recipientId: string, versionId?: string, now?: Date, requestKey?: string) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "recipientId" FROM "ActivityRecipient" WHERE "recipientId"=${recipientId}::uuid FOR UPDATE`;
      if (requestKey) {
        const prior = await tx.replayRequest.findUnique({
          where: { recipientId_requestKey: { recipientId, requestKey } },
        });
        if (prior && prior.versionId !== (versionId ?? null)) throw new ApiProblem('REPLAY_NOT_NEEDED');
        if (prior) return prior;
      }
      // Serialize with common deadline edits before reading availability.
      await tx.$queryRaw`SELECT a."assignmentId" FROM "ActivityAssignment" a
        JOIN "ActivityRecipient" c USING ("assignmentId")
        WHERE c."recipientId"=${recipientId}::uuid FOR SHARE OF a`;
      const pending = await tx.replayRequest.findFirst({
        where: { recipientId, versionId: versionId ?? null, status: 'PENDING' },
      });
      if (pending) return pending;
      const recipient = await tx.activityRecipient.findUniqueOrThrow({
        where: { recipientId },
        include: { assignment: true },
      });
      const { assignment, assignmentId, childId, extendedUntil } = recipient;
      if (assignment.status !== 'ACTIVE' || (now && assignment.opensAt > now))
        throw new ApiProblem('REPLAY_NOT_NEEDED');
      if (versionId) {
        const max = assignment.maxPlays;
        const own =
          assignment.allocation === 'FIXED'
            ? await tx.activityAssignmentItem.count({ where: { assignmentId, versionId } })
            : await tx.activityRecipientGame.count({ where: { assignmentId, childId, versionId } });
        if (!max || !own || !(await exhausted(tx, childId, assignmentId, versionId, max)))
          throw new ApiProblem('REPLAY_NOT_NEEDED');
      } else if (now && (!assignment.dueAt || assignment.dueAt >= now || (extendedUntil && extendedUntil >= now)))
        throw new ApiProblem('REPLAY_NOT_NEEDED');
      return tx.replayRequest.create({ data: { recipientId, versionId, requestKey } });
    });
  }
  findRequest(classId: string, assignmentId: string, requestId: string) {
    return this.prisma.replayRequest.findFirst({
      where: { requestId, recipient: { assignmentId, ...visibleRecipient(classId) } },
      select: {
        requestId: true,
        status: true,
        recipientId: true,
        versionId: true,
        recipient: { select: { extendedUntil: true, assignment: { select: { dueAt: true } } } },
      },
    });
  }
  /** Decides a pending request; false when someone decided it first. Approval extends the child's deadline. */
  decide(
    request: { requestId: string; recipientId: string },
    decision: {
      extraPlays?: number;
      approve: boolean;
      until: Date | null;
      decidedBy: string;
      now: Date;
    },
  ): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "recipientId" FROM "ActivityRecipient" WHERE "recipientId"=${request.recipientId}::uuid FOR UPDATE`;
      const updated = await tx.replayRequest.updateMany({
        where: { requestId: request.requestId, status: 'PENDING' },
        data: {
          status: decision.approve ? 'APPROVED' : 'REJECTED',
          decidedAt: decision.now,
          decidedBy: decision.decidedBy,
          decisionSource: 'TEACHER',
          grantedPlays: decision.approve ? decision.extraPlays : null,
          grantedUntil: decision.approve ? decision.until : null,
        },
      });
      if (updated.count !== 1) return false;
      if (decision.approve && decision.until) {
        await tx.activityRecipient.updateMany({
          where: {
            recipientId: request.recipientId,
            OR: [{ extendedUntil: null }, { extendedUntil: { lt: decision.until } }],
          },
          data: { extendedUntil: decision.until },
        });
        await tx.replayRequest.updateMany({
          where: { recipientId: request.recipientId, status: 'PENDING', versionId: null },
          data: { status: 'APPROVED', decidedAt: decision.now, decidedBy: decision.decidedBy,
            decisionSource: 'EXTENSION', grantedUntil: decision.until },
        });
      }
      return true;
    });
  }
}
