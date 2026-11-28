import { isDeepStrictEqual } from 'node:util';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Prisma, PrismaClient } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../prisma/prisma.service.js';
import {
  calculateChildDevelopmentProfile,
  calculateCriterionState,
  calculateSkillState,
} from '../domain/assessment-profile.js';
import type {
  AssessmentProfileTarget,
  CriterionEvaluationEvidence,
  CriterionState,
  SkillState,
  ChildDevelopmentProfile,
} from '../domain/assessment-profile.js';
import {
  assessmentProfileRules as rules,
  isAssessmentAgeGroup,
} from '../domain/assessment-profile-rules.js';

type Scope = Omit<AssessmentProfileTarget, 'computedAt'>;
export const ASSESSMENT_PROFILE_PENDING = 'assessmentProfilePending';

type BackfillMode = 'dry-run' | 'apply';
type BackfillGroup = {
  scope: Scope;
  criteria: Set<string>;
  sessions: number;
};
type SnapshotBatch = {
  criteria: CriterionState[];
  skills: SkillState[];
  profile: ChildDevelopmentProfile | null;
};

function skillFor(scope: Scope, criterionCode: string) {
  const bySkill: Readonly<Record<string, readonly string[]>> =
    rules.criteriaByAgeGroup[scope.ageGroup];
  return rules.skillCodes.find((code) => bySkill[code].includes(criterionCode));
}

const sessionSelect = {
  childId: true,
  ageGroup: true,
  context: true,
  difficulty: true,
  status: true,
  endedAt: true,
  performance: true,
  evaluation: { select: { criterionCode: true, ruleVersion: true } },
} as const satisfies Prisma.PlaySessionSelect;

const evidenceSelect = {
  ...sessionSelect,
  sessionId: true,
  versionId: true,
  evaluation: {
    select: {
      ...sessionSelect.evaluation.select,
      score: true,
      level: true,
      minimumItemsMet: true,
    },
  },
} as const satisfies Prisma.PlaySessionSelect;

function toEvidence(
  row: Prisma.PlaySessionGetPayload<{ select: typeof evidenceSelect }>,
): CriterionEvaluationEvidence[] {
  if (!row.evaluation) return [];
  const { performance, evaluation, endedAt, ...session } = row;
  const criterion = jsonField(performance, 'criterionPerformance');
  const total = jsonField(criterion, 'totalScoredItems');
  return [
    {
      ...session,
      ...evaluation,
      completedAt: endedAt,
      scoredTaskCount: typeof total === 'number' ? total : null,
    },
  ];
}

function jsonField(value: Prisma.JsonValue | undefined, key: string) {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value[key]
    : undefined;
}

function dateString(windowEnd: Date | null) {
  return windowEnd?.toISOString().slice(0, 10) ?? null;
}

function snapshotData<T extends { windowEnd: string | null }>(snapshot: T) {
  return {
    ...snapshot,
    windowEnd: snapshot.windowEnd ? new Date(snapshot.windowEnd) : null,
  };
}

function snapshotUnchanged<
  T extends { computedAt: Date; windowEnd: string | null },
>(draft: T, current: Record<string, unknown> | null | undefined) {
  return (
    current != null &&
    Object.entries(snapshotData(draft)).every(
      ([key, value]) =>
        key === 'computedAt' || isDeepStrictEqual(current[key], value),
    )
  );
}

@Injectable()
export class PrismaAssessmentSnapshots {
  private readonly logger = new Logger(PrismaAssessmentSnapshots.name);

  constructor(@Inject(PrismaService) private readonly prisma: PrismaClient) {}

  async refreshCompletedSession(sessionId: string): Promise<void> {
    const where = { sessionId };
    const source = await this.prisma.playSession.findUnique({
      where,
      select: sessionSelect,
    });
    if (
      source?.status !== 'COMPLETED' ||
      source.evaluation?.ruleVersion !== rules.sourceCriterionRuleVersion ||
      jsonField(source.performance, ASSESSMENT_PROFILE_PENDING) !== true
    )
      return;

    const { childId, ageGroup, context, difficulty } = source;
    if (!isAssessmentAgeGroup(ageGroup) || !context || !difficulty) {
      this.logger.warn(
        isAssessmentAgeGroup(ageGroup)
          ? 'ASSESSMENT_PROFILE_MISSING_CONTEXT_OR_DIFFICULTY'
          : 'ASSESSMENT_PROFILE_MISSING_AGE_GROUP',
      );
      await this.clearPending(this.prisma, sessionId);
      return;
    }
    const scope = { childId, ageGroup, context, difficulty };
    const criterionCode = source.evaluation.criterionCode;

    await this.prisma.$transaction(
      async (tx) => {
        await this.lockScope(tx, scope);
        // Another retry can have processed this session while this transaction waited.
        const current = await tx.playSession.findUnique({
          where,
          select: { performance: true },
        });
        if (
          jsonField(current?.performance, ASSESSMENT_PROFILE_PENDING) !== true
        )
          return;
        if (skillFor(scope, criterionCode)) {
          const plan = await this.planScope(
            tx,
            scope,
            [criterionCode],
            new Date(Math.max(Date.now(), source.endedAt?.getTime() ?? 0)),
          );
          await this.writeSnapshots(tx, plan.batch);
        }
        await this.clearPending(tx, sessionId);
      },
      { isolationLevel: 'ReadCommitted' },
    );
  }

  private async lockScope(tx: Prisma.TransactionClient, scope: Scope) {
    const key = [
      'assessment-profile',
      scope.childId,
      scope.ageGroup,
      scope.context,
      scope.difficulty,
    ].join('/');
    // Acquire before reads so a waiting writer sees the previous transaction's committed snapshots.
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
  }

  private async clearPending(tx: Prisma.TransactionClient, sessionId: string) {
    await tx.$executeRaw`
      UPDATE "PlaySession"
      SET "performance" = "performance" - ${ASSESSMENT_PROFILE_PENDING}::text
      WHERE "sessionId" = ${sessionId}::uuid
        AND "performance" @> '{"assessmentProfilePending": true}'::jsonb
    `;
  }

  /**
   * Preview or apply current results from stored evaluations. Each scope is atomic and shares
   * the gameplay writer's lock. A dry-run delegates every read to a read-only transaction.
   */
  async backfill(mode: BackfillMode, asOf = new Date()) {
    const groups = await this.prisma.$transaction(async (tx) => {
      if (mode === 'dry-run') await tx.$executeRaw`SET TRANSACTION READ ONLY`;
      return this.backfillGroups(tx, asOf);
    });
    const totals = {
      children: new Set([...groups.values()].map(({ scope }) => scope.childId))
        .size,
      sessions: 0,
      criterionStateSnapshots: 0,
      skillStateSnapshots: 0,
      childDevelopmentProfileSnapshots: 0,
    };
    for (const { scope, criteria, sessions } of groups.values()) {
      const planned = await this.prisma.$transaction(
        async (tx) => {
          if (mode === 'dry-run') {
            await tx.$executeRaw`SET TRANSACTION READ ONLY`;
          } else {
            await this.lockScope(tx, scope);
          }
          const { batch, current, pendingSessionIds } = await this.planScope(
            tx,
            scope,
            [...criteria].sort(),
            asOf,
          );
          const changes = {
            criteria: batch.criteria.filter(
              (draft) =>
                !snapshotUnchanged(
                  draft,
                  current.criteria.find(
                    (row) => row.criterionCode === draft.criterionCode,
                  ),
                ),
            ),
            skills: batch.skills.filter(
              (draft) =>
                !snapshotUnchanged(
                  draft,
                  current.skills.find(
                    (row) => row.skillCode === draft.skillCode,
                  ),
                ),
            ),
            profile:
              batch.profile &&
              !snapshotUnchanged(batch.profile, current.profile)
                ? batch.profile
                : null,
          };
          if (mode === 'apply') {
            await this.writeSnapshots(tx, changes);
            // Clear only requests observed during this calculation. A completion committed after
            // the evidence query still has its own pending marker and will refresh separately.
            for (const sessionId of pendingSessionIds)
              await this.clearPending(tx, sessionId);
          }
          return changes;
        },
        {
          isolationLevel:
            mode === 'dry-run' ? 'RepeatableRead' : 'ReadCommitted',
        },
      );
      totals.sessions += sessions;
      totals.criterionStateSnapshots += planned.criteria.length;
      totals.skillStateSnapshots += planned.skills.length;
      totals.childDevelopmentProfileSnapshots += Number(
        planned.profile !== null,
      );
    }
    return totals;
  }

  private async backfillGroups(tx: Prisma.TransactionClient, asOf: Date) {
    const rows = await tx.$queryRaw<
      (Omit<Scope, 'ageGroup' | 'context' | 'difficulty'> & {
        ageGroup: string | null;
        context: Scope['context'] | null;
        difficulty: Scope['difficulty'] | null;
        criterionCode: string;
        sessions: number;
      })[]
    >`
      SELECT p."childId", p."ageGroup", p."context", p."difficulty", e."criterionCode",
             count(*)::integer AS sessions
      FROM "PlaySession" p
      JOIN "CriterionEvaluation" e USING ("sessionId")
      WHERE p."status" = 'COMPLETED' AND p."endedAt" <= ${asOf}
        AND e."ruleVersion" = ${rules.sourceCriterionRuleVersion}
        AND p."ageGroup" IS NOT NULL AND p."context" IS NOT NULL AND p."difficulty" IS NOT NULL
      GROUP BY p."childId", p."ageGroup", p."context", p."difficulty", e."criterionCode"
      ORDER BY p."childId", p."ageGroup", p."context", p."difficulty", e."criterionCode"
    `;
    const groups = new Map<string, BackfillGroup>();
    for (const {
      childId,
      ageGroup,
      context,
      difficulty,
      criterionCode,
      sessions,
    } of rows) {
      if (!isAssessmentAgeGroup(ageGroup) || !context || !difficulty) continue;
      const scope = { childId, ageGroup, context, difficulty };
      if (!skillFor(scope, criterionCode)) continue;
      const key = [childId, ageGroup, context, difficulty].join('/');
      const group = groups.get(key) ?? {
        scope,
        criteria: new Set<string>(),
        sessions: 0,
      };
      group.criteria.add(criterionCode);
      group.sessions += sessions;
      groups.set(key, group);
    }
    return groups;
  }

  private async planScope(
    tx: Prisma.TransactionClient,
    scope: Scope,
    criterionCodes: readonly string[],
    asOf: Date,
  ) {
    const base = { ...scope, scopeVersion: rules.scopeVersion };
    const orderBy = { computedAt: 'desc' } as const;
    const current = {
      criteria: await tx.criterionState.findMany({
        where: { ...base, ruleVersion: rules.ruleVersions.criterionState },
        orderBy,
        distinct: ['criterionCode'],
      }),
      skills: await tx.skillState.findMany({
        where: { ...base, ruleVersion: rules.ruleVersions.skillState },
        orderBy,
        distinct: ['skillCode'],
      }),
      profile: await tx.childDevelopmentProfile.findFirst({
        where: {
          ...base,
          ruleVersion: rules.ruleVersions.childDevelopmentProfile,
        },
        orderBy,
      }),
    };
    // All three layers share one timestamp. Once locked, advance at least 1 ms past
    // the newest snapshot even if the wall clock stalls or moves backward.
    const previous = [
      ...current.criteria,
      ...current.skills,
      ...(current.profile ? [current.profile] : []),
    ];
    const computedAt = new Date(
      Math.max(
        asOf.getTime(),
        ...previous.map((row) => row.computedAt.getTime() + 1),
      ),
    );
    const evidenceRows = await tx.playSession.findMany({
      where: {
        childId: scope.childId,
        context: scope.context,
        difficulty: scope.difficulty,
        status: 'COMPLETED',
        endedAt: { lte: computedAt },
        evaluation: { criterionCode: { in: [...criterionCodes] } },
      },
      select: evidenceSelect,
    });
    const target = { ...scope, computedAt };
    const evidence = evidenceRows.flatMap(toEvidence);
    const criteria = criterionCodes.flatMap(
      (criterionCode) =>
        calculateCriterionState({ ...target, criterionCode }, evidence) ?? [],
    );
    const allCriteria = [
      ...current.criteria
        .filter((row) => !criterionCodes.includes(row.criterionCode))
        .map((row) => ({
          ...row,
          ageGroup: scope.ageGroup,
          windowEnd: dateString(row.windowEnd),
        })),
      ...criteria,
    ];
    const affectedSkills = new Set(
      criterionCodes.map((code) => skillFor(scope, code)),
    );
    const skills = rules.skillCodes
      .filter((skillCode) => affectedSkills.has(skillCode))
      .flatMap(
        (skillCode) =>
          calculateSkillState({ ...target, skillCode }, allCriteria) ?? [],
      );
    const profile = calculateChildDevelopmentProfile(target, [
      ...current.skills
        .filter(
          (row) => !skills.some(({ skillCode }) => skillCode === row.skillCode),
        )
        .map((row) => ({
          ...row,
          ageGroup: scope.ageGroup,
          windowEnd: dateString(row.windowEnd),
        })),
      ...skills,
    ]);
    const pendingSessionIds = evidenceRows
      .filter(
        (row) =>
          row.ageGroup === scope.ageGroup &&
          row.evaluation?.ruleVersion === rules.sourceCriterionRuleVersion &&
          jsonField(row.performance, ASSESSMENT_PROFILE_PENDING) === true,
      )
      .map((row) => row.sessionId);
    return { current, batch: { criteria, skills, profile }, pendingSessionIds };
  }

  private async writeSnapshots(
    tx: Prisma.TransactionClient,
    batch: SnapshotBatch,
  ) {
    for (const criterion of batch.criteria)
      await tx.criterionState.create({ data: snapshotData(criterion) });
    for (const skill of batch.skills)
      await tx.skillState.create({ data: snapshotData(skill) });
    if (batch.profile)
      await tx.childDevelopmentProfile.create({
        data: snapshotData(batch.profile),
      });
  }
}
