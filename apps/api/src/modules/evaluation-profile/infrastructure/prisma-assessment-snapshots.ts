import { isDeepStrictEqual } from 'node:util';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Prisma, PrismaClient } from '../../../generated/prisma/client.js';
import { PrismaService } from '../../../prisma/prisma.service.js';
import { PrismaAdaptiveStates } from '../../adaptive/infrastructure/prisma-adaptive-states.js';
import {
  calculateChildDevelopmentProfile,
  calculateCriterionState,
  calculateSkillState,
} from '../domain/assessment-profile.js';
import { ALL_CONTEXTS, EXPIRED_EVIDENCE, localDay } from '../domain/assessment-profile.js';
import type {
  AssessmentContext,
  AssessmentProfileTarget,
  CriterionEvaluationEvidence,
  CriterionState,
  EvidenceBreakdown,
  SkillState,
  ChildDevelopmentProfile,
} from '../domain/assessment-profile.js';
import { assessmentProfileRules as rules, isAssessmentAgeGroup } from '../domain/assessment-profile-rules.js';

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
  const bySkill: Readonly<Record<string, readonly string[]>> = rules.criteriaByAgeGroup[scope.ageGroup];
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
  if (!row.evaluation || !row.context || !row.difficulty) return [];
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
  return value && typeof value === 'object' && !Array.isArray(value) ? value[key] : undefined;
}

function emptyBreakdown(): EvidenceBreakdown {
  return {
    context: { SCHOOL: 0, HOME: 0 },
    difficulty: { EASY: 0, MEDIUM: 0, HARD: 0 },
  };
}

/** Reads a stored breakdown; anything unexpected becomes zero counts (it is display-only). */
export function readBreakdown(value: Prisma.JsonValue | null): EvidenceBreakdown {
  const result = emptyBreakdown();
  for (const group of ['context', 'difficulty'] as const) {
    const stored = jsonField(value ?? undefined, group);
    const counts: Record<string, number> = result[group];
    for (const key of Object.keys(counts)) {
      const count = jsonField(stored, key);
      if (typeof count === 'number') counts[key] = count;
    }
  }
  return result;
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

function snapshotUnchanged<T extends { computedAt: Date; windowEnd: string | null }>(
  draft: T,
  current: Record<string, unknown> | null | undefined,
) {
  return (
    current != null &&
    Object.entries(snapshotData(draft)).every(
      ([key, value]) => key === 'computedAt' || isDeepStrictEqual(current[key], value),
    )
  );
}

@Injectable()
export class PrismaAssessmentSnapshots {
  private readonly logger = new Logger(PrismaAssessmentSnapshots.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaClient,
    private readonly adaptive: PrismaAdaptiveStates,
  ) {}

  async refreshCompletedSession(sessionId: string): Promise<void> {
    const where = { sessionId };
    const source = await this.prisma.playSession.findUnique({
      where,
      select: sessionSelect,
    });
    if (source?.status !== 'COMPLETED' || jsonField(source.performance, ASSESSMENT_PROFILE_PENDING) !== true)
      return;

    if (!source.evaluation || !rules.sourceCriterionRuleVersions.includes(source.evaluation.ruleVersion))
      throw new Error('ASSESSMENT_SOURCE_UNSUPPORTED');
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
    const scope = { childId, ageGroup };
    const criterionCode = source.evaluation.criterionCode;

    await this.prisma.$transaction(
      async (tx) => {
        await this.lockScope(tx, scope);
        // Another retry can have processed this session while this transaction waited.
        const current = await tx.playSession.findUnique({
          where,
          select: { performance: true },
        });
        if (jsonField(current?.performance, ASSESSMENT_PROFILE_PENDING) !== true) return;
        if (skillFor(scope, criterionCode)) {
          const at = new Date(Math.max(Date.now(), source.endedAt?.getTime() ?? 0));
          const plan = await this.planScope(tx, scope, [criterionCode], at);
          await this.writeSnapshots(tx, plan.batch);
          // ADAPT-1 reads the same evidence; it commits or rolls back with the profile.
          await this.adaptive.refresh(tx, scope, [criterionCode], at);
        }
        await this.clearPending(tx, sessionId);
      },
      { isolationLevel: 'ReadCommitted' },
    );
  }

  /**
   * Recomputes and stores current snapshots whose oldest session has left the 30-day window
   * (windowEnd before today), so stored results never rest on expired evidence (system.md 6.3.2).
   * Snapshots whose evidence has all expired are final and skipped. Returns the scopes refreshed.
   */
  async refreshExpired(now = new Date(), limit = 50): Promise<number> {
    const rows = await this.prisma.$queryRaw<
      { criterionStateId: string; childId: string; ageGroup: string; criterionCode: string }[]
    >`
      SELECT "criterionStateId","childId", "ageGroup", "criterionCode" FROM (
        SELECT DISTINCT ON ("childId", "ageGroup", "criterionCode")
               "criterionStateId","expiryRetryAt","expiryAttempts","childId", "ageGroup", "criterionCode", "windowEnd", "insufficientEvidenceReasons"
        FROM "CriterionState"
        WHERE "ruleVersion" = ${rules.ruleVersions.criterionState}
          AND "scopeVersion" = ${rules.scopeVersion}
        ORDER BY "childId", "ageGroup", "criterionCode", "computedAt" DESC
      ) latest
      WHERE "windowEnd" < ${localDay(now)}::date
        AND NOT (${EXPIRED_EVIDENCE} = ANY ("insufficientEvidenceReasons"))
      AND "expiryAttempts"<6 AND ("expiryRetryAt" IS NULL OR "expiryRetryAt"<=${now})
      ORDER BY "windowEnd","criterionStateId"
      LIMIT ${limit}
    `;
    const scopes = new Map<string, { scope: Scope; codes: string[]; ids: string[] }>();
    for (const { criterionStateId, childId, ageGroup, criterionCode } of rows) {
      if (!isAssessmentAgeGroup(ageGroup)) continue;
      const key = `${childId}/${ageGroup}`;
      const entry = scopes.get(key) ?? {
        scope: { childId, ageGroup },
        codes: [],
        ids: [],
      };
      entry.ids.push(criterionStateId);
      entry.codes.push(criterionCode);
      scopes.set(key, entry);
    }
    let refreshed = 0;
    for (const { scope, codes, ids } of scopes.values()) {
      try {
        await this.prisma.$transaction(
          async (tx) => {
            await this.lockScope(tx, scope);
            const plan = await this.planScope(tx, scope, codes.sort((a, b) => a.localeCompare(b, 'en')), now);
            await this.writeSnapshots(tx, plan.batch);
            await this.adaptive.refresh(tx, scope, codes, now);
          },
          { isolationLevel: 'ReadCommitted' },
        );
        refreshed++;
      } catch {
        this.logger.warn('ASSESSMENT_EXPIRY_RETRY');
        try {
          await this.prisma.$executeRaw`UPDATE "CriterionState"
            SET "expiryAttempts"="expiryAttempts"+1,
            "expiryError"=CASE WHEN "expiryAttempts">=5 THEN 'MANUAL_REVIEW' ELSE 'REFRESH_FAILED' END,
            "expiryRetryAt"=${now}::timestamptz + interval '1 minute' * power(2,"expiryAttempts")
            WHERE "criterionStateId"=ANY(${ids}::uuid[]) AND "expiryAttempts"<6
            AND ("expiryRetryAt" IS NULL OR "expiryRetryAt"<=${now})`;
        } catch {
          this.logger.error('ASSESSMENT_EXPIRY_RETRY_WRITE_FAILED');
        }
      }
    }
    return refreshed;
  }

  private async lockScope(tx: Prisma.TransactionClient, scope: Scope) {
    const key = ['assessment-profile-v2', scope.childId, scope.ageGroup].join('/');
    // Acquire before reads so a waiting writer sees the previous transaction's committed snapshots.
    await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${key}, 0))`;
  }

  private async clearPending(tx: Prisma.TransactionClient, sessionId: string) {
    await tx.$executeRaw`
      UPDATE "PlaySession"
      SET "assessmentAttempts" = 0, "assessmentRetryAt" = NULL, "assessmentError" = NULL, "performance" = "performance" - ${ASSESSMENT_PROFILE_PENDING}::text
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
      children: new Set([...groups.values()].map(({ scope }) => scope.childId)).size,
      sessions: 0,
      criterionStateSnapshots: 0,
      skillStateSnapshots: 0,
      childDevelopmentProfileSnapshots: 0,
      adaptiveStateSnapshots: 0,
    };
    for (const { scope, criteria, sessions } of groups.values()) {
      const planned = await this.prisma.$transaction(
        async (tx) => {
          if (mode === 'dry-run') {
            await tx.$executeRaw`SET TRANSACTION READ ONLY`;
          } else {
            await this.lockScope(tx, scope);
          }
          const sortedCriteria = [...criteria].sort((a, b) => a.localeCompare(b, 'en'));
          const { batch, current, pendingSessionIds } = await this.planScope(
            tx,
            scope,
            sortedCriteria,
            asOf,
          );
          const adaptive = await this.adaptive.plan(tx, scope, sortedCriteria, asOf);
          const changes = {
            criteria: batch.criteria.filter(
              (draft) =>
                !snapshotUnchanged(
                  draft,
                  current.criteria.find((row) => row.criterionCode === draft.criterionCode),
                ),
            ),
            skills: batch.skills.filter(
              (draft) =>
                !snapshotUnchanged(
                  draft,
                  current.skills.find((row) => row.skillCode === draft.skillCode),
                ),
            ),
            profile: batch.profile && !snapshotUnchanged(batch.profile, current.profile) ? batch.profile : null,
          };
          if (mode === 'apply') {
            await this.writeSnapshots(tx, changes);
            await this.adaptive.write(tx, scope, adaptive);
            // Clear only requests observed during this calculation. A completion committed after
            // the evidence query still has its own pending marker and will refresh separately.
            for (const sessionId of pendingSessionIds) await this.clearPending(tx, sessionId);
          }
          return { ...changes, adaptive };
        },
        {
          isolationLevel: mode === 'dry-run' ? 'RepeatableRead' : 'ReadCommitted',
        },
      );
      totals.sessions += sessions;
      totals.criterionStateSnapshots += planned.criteria.length;
      totals.skillStateSnapshots += planned.skills.length;
      totals.childDevelopmentProfileSnapshots += Number(planned.profile !== null);
      totals.adaptiveStateSnapshots += planned.adaptive.length;
    }
    return totals;
  }

  private async backfillGroups(tx: Prisma.TransactionClient, asOf: Date) {
    const rows = await tx.$queryRaw<
      {
        childId: string;
        ageGroup: string | null;
        criterionCode: string;
        sessions: number;
      }[]
    >`
      SELECT p."childId", p."ageGroup", e."criterionCode", count(*)::integer AS sessions
      FROM "PlaySession" p
      JOIN "CriterionEvaluation" e USING ("sessionId")
      WHERE p."status" = 'COMPLETED' AND p."endedAt" <= ${asOf}
        AND e."ruleVersion" = ANY(${[...rules.sourceCriterionRuleVersions]})
        AND p."ageGroup" IS NOT NULL AND p."context" IS NOT NULL AND p."difficulty" IS NOT NULL
      GROUP BY p."childId", p."ageGroup", e."criterionCode"
      ORDER BY p."childId", p."ageGroup", e."criterionCode"
    `;
    const groups = new Map<string, BackfillGroup>();
    for (const { childId, ageGroup, criterionCode, sessions } of rows) {
      if (!isAssessmentAgeGroup(ageGroup)) continue;
      const scope = { childId, ageGroup };
      if (!skillFor(scope, criterionCode)) continue;
      const key = [childId, ageGroup].join('/');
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
    requestedCodes: readonly string[],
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
    const previous = [...current.criteria, ...current.skills, ...(current.profile ? [current.profile] : [])];
    const computedAt = new Date(Math.max(asOf.getTime(), ...previous.map((row) => row.computedAt.getTime() + 1)));
    // Stored criteria whose oldest session has since left the window are recomputed as well, so a
    // standard or the profile is never built on expired evidence.
    const today = localDay(computedAt);
    const criterionCodes = [
      ...new Set([
        ...requestedCodes,
        ...current.criteria
          .filter(
            (row) =>
              row.windowEnd !== null &&
              (dateString(row.windowEnd) ?? '') < today &&
              !row.insufficientEvidenceReasons.includes(EXPIRED_EVIDENCE),
          )
          .map((row) => row.criterionCode),
      ]),
    ].sort((a, b) => a.localeCompare(b, 'en'));
    const evidenceRows = await this.evidenceRows(tx, scope, criterionCodes, computedAt);
    const target = { ...scope, computedAt };
    const evidence = evidenceRows.flatMap(toEvidence);
    const criteria = criterionCodes.flatMap(
      (criterionCode) => calculateCriterionState({ ...target, criterionCode }, evidence) ?? [],
    );
    const allCriteria = [
      ...current.criteria
        .filter((row) => !criterionCodes.includes(row.criterionCode))
        .map((row) => ({
          ...row,
          ageGroup: scope.ageGroup,
          windowEnd: dateString(row.windowEnd),
          evidenceBreakdown: readBreakdown(row.evidenceBreakdown),
        })),
      ...criteria,
    ];
    const affectedSkills = new Set(criterionCodes.map((code) => skillFor(scope, code)));
    const skills = rules.skillCodes
      .filter((skillCode) => affectedSkills.has(skillCode))
      .flatMap((skillCode) => calculateSkillState({ ...target, skillCode }, allCriteria) ?? []);
    const profile = calculateChildDevelopmentProfile(target, [
      ...current.skills
        .filter((row) => !skills.some(({ skillCode }) => skillCode === row.skillCode))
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
          rules.sourceCriterionRuleVersions.includes(row.evaluation?.ruleVersion ?? '') &&
          jsonField(row.performance, ASSESSMENT_PROFILE_PENDING) === true,
      )
      .map((row) => row.sessionId);
    return { current, batch: { criteria, skills, profile }, pendingSessionIds };
  }

  private evidenceRows(
    tx: Prisma.TransactionClient,
    scope: Scope,
    criterionCodes: readonly string[],
    asOf: Date,
    since?: Date,
  ) {
    return tx.playSession.findMany({
      where: {
        childId: scope.childId,
        status: 'COMPLETED',
        endedAt: { lte: asOf, gte: since },
        evaluation: { criterionCode: { in: [...criterionCodes] } },
      },
      select: evidenceSelect,
    });
  }

  /** Server-scored evaluations of one child and age group's criteria up to `asOf` (read only). */
  async evidence(
    tx: Prisma.TransactionClient,
    scope: Scope,
    asOf = new Date(),
    since?: Date,
  ): Promise<CriterionEvaluationEvidence[]> {
    const bySkill: Readonly<Record<string, readonly string[]>> = rules.criteriaByAgeGroup[scope.ageGroup];
    const codes = rules.skillCodes.flatMap((code) => bySkill[code]);
    return (await this.evidenceRows(tx, scope, codes, asOf, since)).flatMap(toEvidence);
  }

  /**
   * Computes every layer for one child and age group from stored evaluations without writing.
   * Used to show a viewer a profile built only from the contexts they may see.
   */
  async computeProfile(
    tx: Prisma.TransactionClient,
    scope: Scope,
    contexts: readonly AssessmentContext[] = ALL_CONTEXTS,
    asOf = new Date(),
  ): Promise<SnapshotBatch> {
    return this.calculateProfile(scope, contexts, asOf, await this.evidence(tx, scope, asOf));
  }

  calculateProfile(
    scope: Scope,
    contexts: readonly AssessmentContext[],
    asOf: Date,
    evidence: CriterionEvaluationEvidence[],
  ): SnapshotBatch {
    const bySkill: Readonly<Record<string, readonly string[]>> = rules.criteriaByAgeGroup[scope.ageGroup];
    const codes = rules.skillCodes.flatMap((code) => bySkill[code]);
    const target = { ...scope, computedAt: asOf };
    const criteria = codes.flatMap(
      (criterionCode) => calculateCriterionState({ ...target, criterionCode }, evidence, contexts) ?? [],
    );
    const skills = rules.skillCodes.flatMap(
      (skillCode) => calculateSkillState({ ...target, skillCode }, criteria) ?? [],
    );
    return {
      criteria,
      skills,
      profile: calculateChildDevelopmentProfile(target, skills),
    };
  }

  private async writeSnapshots(tx: Prisma.TransactionClient, batch: SnapshotBatch) {
    for (const criterion of batch.criteria) await tx.criterionState.create({ data: snapshotData(criterion) });
    for (const skill of batch.skills) await tx.skillState.create({ data: snapshotData(skill) });
    if (batch.profile)
      await tx.childDevelopmentProfile.create({
        data: snapshotData(batch.profile),
      });
  }
}
