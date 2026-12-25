import { exhausted } from '../../learning-content/play-limit.js';
import { ApiProblem } from '../../../common/http/api-problem.js';
import { Injectable, Logger } from '@nestjs/common';
import { gameInteractionSchema } from '@lumikids/shared';
import type { GameInteraction, PlayPresence } from '@lumikids/shared';
import type { Prisma } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../prisma/prisma.service.js';
import { assessmentProfileRules } from '../../evaluation-profile/domain/assessment-profile-rules.js';
import {
  ASSESSMENT_PROFILE_PENDING,
  PrismaAssessmentSnapshots,
} from '../../evaluation-profile/infrastructure/prisma-assessment-snapshots.js';
import { PlaySessionRepository } from '../application/play-session.repository.js';
import {
  activeSeconds,
  advanceClock,
  dataCompleteness,
  type ActivityClock,
} from '../domain/active-time.js';
import type {
  AppendCommit,
  PlaySessionRecord,
  StartSessionData,
} from '../application/play-session.repository.js';

const sessionSelect = {
  practiceVersion: true,
  difficulty: true,
  sessionId: true,
  assignmentId: true,
  versionId: true,
  status: true,
  eventCount: true,
  startedAt: true,
  endedAt: true,
  childId: true,
} as const satisfies Prisma.PlaySessionSelect;
type SessionRow = Prisma.PlaySessionGetPayload<{
  select: typeof sessionSelect;
}>;
type EventRow = Prisma.InteractionEventGetPayload<object>;

const clockSelect = {
  status: true,
  startedAt: true,
  activeMs: true,
  syncGapCount: true,
  lastSyncAt: true,
  presence: true,
} as const satisfies Prisma.PlaySessionSelect;
type ClockRow = Prisma.PlaySessionGetPayload<{ select: typeof clockSelect }>;
// A heartbeat and an event batch may cross; a few reloads settle it.
const CLOCK_ATTEMPTS = 3;

function toClock(row: ClockRow): ActivityClock {
  return {
    activeMs: row.activeMs,
    syncGapCount: row.syncGapCount,
    lastSyncAt: row.lastSyncAt ?? row.startedAt,
    presence: row.presence,
  };
}
function clockData(clock: ActivityClock) {
  return {
    activeMs: clock.activeMs,
    syncGapCount: clock.syncGapCount,
    lastSyncAt: clock.lastSyncAt,
    presence: clock.presence,
  };
}
/** Optimistic guard: the running session's clock is unchanged since it was read. */
function sameClock(sessionId: string, row: ClockRow) {
  return {
    sessionId,
    status: 'IN_PROGRESS' as const,
    activeMs: row.activeMs,
    syncGapCount: row.syncGapCount,
    lastSyncAt: row.lastSyncAt,
    presence: row.presence,
  };
}

function toRecord(row: SessionRow): PlaySessionRecord {
  return row;
}

export function toInteraction(row: EventRow): GameInteraction {
  const action = row.actionData as {
    sourceId: string;
    targetId?: string;
    count?: number;
    selectedAnswer?: number;
    blocks?: unknown;
    pours?: unknown;
    adjustmentCount?: number;
    hands?: unknown;
    placements?: unknown;
    itemIds?: unknown;
    zoneId?: unknown;
    path?: unknown;
  };
  const measurement =
    row.eventType === 'CONFIRM_MEASUREMENT'
      ? {
          selectedAnswer: action.selectedAnswer,
          adjustmentCount: action.adjustmentCount,
          ...(action.blocks === undefined ? {} : { blocks: action.blocks }),
          ...(action.pours === undefined ? {} : { pours: action.pours }),
        }
      : row.eventType === 'SET_CLOCK'
        ? { hands: action.hands, adjustmentCount: action.adjustmentCount }
        : row.eventType === 'CONFIRM_TIME_SEQUENCE'
          ? { placements: action.placements }
          : row.eventType === 'CONFIRM_QUANTITY_BASKET'
            ? { itemIds: action.itemIds }
            : {};
  return gameInteractionSchema.parse({
    schemaVersion: row.schemaVersion,
    eventId: row.eventId,
    actionType: row.eventType,
    sourceId: action.sourceId,
    ...(action.targetId === undefined ? {} : { targetId: action.targetId }),
    ...(action.count === undefined ? {} : { count: action.count }),
    ...(row.eventType === 'CONFIRM_SPATIAL_POSITION'
      ? { zoneId: action.zoneId }
      : {}),
    ...(action.path === undefined ? {} : { path: action.path }),
    ...measurement,
    ...(row.result === null ? {} : { result: row.result }),
    timestamp: row.clientTimestamp.toISOString(),
    attemptIndex: row.attemptIndex,
  });
}

export function toEventData(
  sessionId: string,
  event: GameInteraction,
): Prisma.InteractionEventCreateManyInput {
  return {
    eventId: event.eventId,
    sessionId,
    eventType: event.actionType,
    actionData:
      event.actionType === 'CONFIRM_MEASUREMENT'
        ? {
            sourceId: event.sourceId,
            selectedAnswer: event.selectedAnswer,
            adjustmentCount: event.adjustmentCount,
            ...(event.blocks ? { blocks: event.blocks } : {}),
            ...(event.pours ? { pours: event.pours } : {}),
          }
        : event.actionType === 'SET_CLOCK'
          ? {
              sourceId: event.sourceId,
              hands: event.hands,
              adjustmentCount: event.adjustmentCount,
            }
          : event.actionType === 'CONFIRM_TIME_SEQUENCE'
            ? { sourceId: event.sourceId, placements: event.placements }
            : event.actionType === 'CONFIRM_QUANTITY_BASKET'
              ? { sourceId: event.sourceId, itemIds: event.itemIds }
              : event.actionType === 'CONFIRM_SPATIAL_POSITION'
              ? { sourceId: event.sourceId, zoneId: event.zoneId }
              : 'count' in event
                ? { sourceId: event.sourceId, count: event.count }
                : 'targetId' in event
                  ? {
                      sourceId: event.sourceId,
                      targetId: event.targetId,
                      ...('path' in event && event.path
                        ? { path: event.path }
                        : {}),
                    }
                  : { sourceId: event.sourceId },
    result: 'result' in event ? event.result : null,
    sequenceNo: event.attemptIndex,
    attemptIndex: event.attemptIndex,
    schemaVersion: event.schemaVersion,
    clientTimestamp: new Date(event.timestamp),
  };
}

@Injectable()
export class PrismaPlaySessionRepository extends PlaySessionRepository {
  private readonly logger = new Logger(PrismaPlaySessionRepository.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly snapshots: PrismaAssessmentSnapshots,
  ) {
    super();
  }
  async findById(sessionId: string) {
    const row = await this.prisma.playSession.findUnique({
      where: { sessionId },
      select: sessionSelect,
    });
    return row && toRecord(row);
  }
  async findByStartRequest(childId: string, startRequestId: string) {
    const row = await this.prisma.playSession.findUnique({
      where: { childId_startRequestId: { childId, startRequestId } },
      select: sessionSelect,
    });
    return row && toRecord(row);
  }
  async start(data: StartSessionData) {
    const row = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "childId" FROM "Child" WHERE "childId"=${data.childId}::uuid FOR UPDATE`;
      // A session left running is an abnormal end: its record is incomplete (FR-3.6 AC-05).
      await tx.playSession.updateMany({
        where: { childId: data.childId, status: 'IN_PROGRESS' },
        data: {
          status: 'ABANDONED',
          endedAt: new Date(),
          dataCompleteness: 'INTERRUPTED',
        },
      });
      const { maxPlays } = await tx.activityAssignment.findUniqueOrThrow({
        where: { assignmentId: data.assignmentId }, select: { maxPlays: true },
      });
      if (maxPlays && await exhausted(tx, data.childId, data.assignmentId, data.versionId, maxPlays))
        throw new ApiProblem('PLAY_LIMIT_REACHED');
      return tx.playSession.create({ data, select: sessionSelect });
    });
    return toRecord(row);
  }
  async listInteractions(sessionId: string) {
    const rows = await this.prisma.interactionEvent.findMany({
      where: { sessionId },
      orderBy: { attemptIndex: 'asc' },
    });
    return rows.map(toInteraction);
  }
  async findForeignEventIds(sessionId: string, eventIds: readonly string[]) {
    const rows = await this.prisma.interactionEvent.findMany({
      where: { eventId: { in: [...eventIds] }, sessionId: { not: sessionId } },
      select: { eventId: true },
    });
    return rows.map((row) => row.eventId);
  }
  async commitAppend(commit: AppendCommit) {
    const completion = commit.completion;
    const now = completion?.completedAt ?? new Date();
    const pending = assessmentProfileRules.sourceCriterionRuleVersions.includes(
      completion?.evaluation?.ruleVersion ?? '',
    );
    let committed: boolean;
    try {
      committed = await this.prisma.$transaction(async (tx) => {
        // The IN_PROGRESS + eventCount guard lets exactly one request complete the session.
        const updated = await tx.playSession.updateMany({
          where: {
            sessionId: commit.sessionId,
            status: 'IN_PROGRESS',
            eventCount: commit.expectedEventCount,
          },
          data: {
            eventCount: commit.expectedEventCount + commit.accepted.length,
            lastEventAt: now,
            ...(completion ? { status: 'COMPLETED', endedAt: now } : {}),
          },
        });
        if (updated.count === 0) return false;
        // The update above holds the row lock. An event batch is a sync of an ACTIVE game.
        const clockRow = await tx.playSession.findUniqueOrThrow({
          where: { sessionId: commit.sessionId }, select: clockSelect,
        });
        const clock = advanceClock(
          toClock(clockRow),
          now,
          'ACTIVE',
        );
        const completeness = completion ? dataCompleteness(clock, true) : null;
        const performance = completion && {
          ...completion.performance,
          activeDurationSeconds: activeSeconds(clock),
          ...(completeness ? { dataCompleteness: completeness } : {}),
        };
        await tx.playSession.update({
          where: { sessionId: commit.sessionId },
          data: {
            ...clockData(clock),
            ...(performance
              ? {
                  dataCompleteness: completeness,
                  performance: pending
                    ? { ...performance, [ASSESSMENT_PROFILE_PENDING]: true }
                    : performance,
                }
              : {}),
          },
        });
        // Duration is elapsed time since the previous action, or session start for the first event.
        const previous = commit.expectedEventCount ? await tx.interactionEvent.findFirst({
          where: { sessionId: commit.sessionId }, orderBy: { attemptIndex: 'desc' }, select: { clientTimestamp: true },
        }) : null;
        let last = (previous?.clientTimestamp ?? clockRow.startedAt).getTime();
        await tx.interactionEvent.createMany({
          data: commit.accepted.map((event) => {
            const row = toEventData(commit.sessionId, event);
            const time = new Date(row.clientTimestamp).getTime();
            const elapsed = time - last;
            last = time;
            return { ...row, durationMs: elapsed >= 0 && elapsed <= 2147483647 ? elapsed : null };
          }),
        });
        if (completion?.evaluation)
          // sessionId is unique: a second evaluation for the session fails the whole commit.
          await tx.criterionEvaluation.create({
            data: { sessionId: commit.sessionId, ...completion.evaluation },
          });
        return true;
      });
    } catch (error) {
      // A concurrent request inserted the same eventId/attemptIndex; caller reloads.
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      )
        return false;
      throw error;
    }
    if (committed && pending) {
      try {
        await this.snapshots.refreshCompletedSession(commit.sessionId);
      } catch {
        this.logger.error('ASSESSMENT_PROFILE_REFRESH_FAILED');
      }
    }
    return committed;
  }
  async primaryCriterionCode(versionId: string) {
    // FAMILY scope games are practice-only and never receive a CriterionEvaluation or feed CDP/ADAPT-1.
    const row = await this.prisma.activityVersionCriterion.findFirst({
      where: { versionId, version: { scope: 'LIBRARY' } },
      orderBy: { criterionCode: 'asc' },
      select: { criterionCode: true },
    });
    return row?.criterionCode ?? null;
  }
  async finishedPlays(childId: string, limit: number) {
    const rows = await this.prisma.playSession.findMany({
      where: { childId, status: 'COMPLETED', endedAt: { not: null } },
      orderBy: { endedAt: 'desc' },
      take: limit,
      select: {
        versionId: true,
        endedAt: true,
        version: {
          select: { gameType: true, activity: { select: { name: true } } },
        },
      },
    });
    return rows.map((row) => ({
      versionId: row.versionId,
      title: row.version.activity.name,
      gameType: row.version.gameType,
      endedAt: row.endedAt as Date,
    }));
  }
  async currentClassroom(childId: string) {
    const enrollment = await this.prisma.classroomEnrollment.findFirst({
      where: { childId, endedAt: null },
      select: {
        classroom: {
          select: {
            className: true,
            teachers: {
              orderBy: { teacher: { fullName: 'asc' } },
              select: { teacher: { select: { fullName: true } } },
            },
          },
        },
      },
    });
    if (!enrollment) return null;
    return {
      className: enrollment.classroom.className,
      teacherNames: enrollment.classroom.teachers.map(
        ({ teacher }) => teacher.fullName,
      ),
    };
  }
  async abandon(sessionId: string) {
    await this.updateClock(sessionId, new Date(), (clock, now) => {
      const next = advanceClock(clock, now, 'PAUSED');
      return {
        ...clockData(next),
        status: 'ABANDONED',
        endedAt: now,
        dataCompleteness: dataCompleteness(next, true),
      };
    });
  }
  async recordPresence(sessionId: string, state: PlayPresence, at: Date) {
    await this.updateClock(sessionId, at, (clock) =>
      clockData(advanceClock(clock, at, state)),
    );
  }
  /** Read-modify-write of a running session's clock, retried when another sync got there first. */
  private async updateClock(
    sessionId: string,
    at: Date,
    change: (
      clock: ActivityClock,
      now: Date,
    ) => Prisma.PlaySessionUpdateManyMutationInput,
  ) {
    for (let attempt = 1; attempt <= CLOCK_ATTEMPTS; attempt++) {
      const row = await this.prisma.playSession.findUnique({
        where: { sessionId },
        select: clockSelect,
      });
      if (!row || row.status !== 'IN_PROGRESS') return;
      const updated = await this.prisma.playSession.updateMany({
        where: sameClock(sessionId, row),
        data: change(toClock(row), at),
      });
      if (updated.count) return;
    }
    this.logger.warn('PLAY_SESSION_CLOCK_BUSY');
  }
}
