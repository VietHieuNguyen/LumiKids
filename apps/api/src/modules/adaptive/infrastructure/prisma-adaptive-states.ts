import { Injectable } from '@nestjs/common';
import type { Prisma } from '../../../generated/prisma/client.js';
import { assessmentProfileRules } from '../../evaluation-profile/domain/assessment-profile-rules.js';
import { adaptiveRules as rules } from '../domain/adaptive-rules.js';
import { replayAdaptiveState } from '../domain/adaptive-replay.js';
import type {
  AdaptiveEvidence,
  AdaptiveStateDraft,
} from '../domain/adaptive-state.js';

type Context = 'SCHOOL' | 'HOME';
export const ALL_PLAY_CONTEXTS: readonly Context[] = ['SCHOOL', 'HOME'];
/** Evaluations produced by these scoring rules are the only ADAPT-1 input (same as the profile). */
const SOURCE_RULE_VERSIONS = [...assessmentProfileRules.sourceCriterionRuleVersions];

export interface AdaptiveScope {
  childId: string;
  ageGroup: string;
}

export interface StoredAdaptiveState extends AdaptiveStateDraft {
  criterionCode: string;
}

function sameSessions(a: readonly string[], b: readonly string[]) {
  return a.length === b.length && a.every((id, index) => id === b[index]);
}

/**
 * ADAPT-1 states. Stateless: every method runs inside the caller's transaction, so the update after
 * a completed session shares the assessment profile's lock and commit.
 */
@Injectable()
export class PrismaAdaptiveStates {
  /** Valid server-scored sessions of the criteria, grouped by criterion. */
  async evidence(
    tx: Prisma.TransactionClient,
    scope: AdaptiveScope,
    criterionCodes: readonly string[],
    contexts: readonly Context[],
    asOf: Date,
  ): Promise<Map<string, AdaptiveEvidence[]>> {
    const rows = await tx.playSession.findMany({
      where: {
        childId: scope.childId,
        ageGroup: scope.ageGroup,
        status: 'COMPLETED',
        endedAt: { lte: asOf },
        context: { in: [...contexts] },
        difficulty: { not: null },
        evaluation: {
          criterionCode: { in: [...criterionCodes] },
          ruleVersion: { in: SOURCE_RULE_VERSIONS },
          minimumItemsMet: true,
          score: { not: null },
          NOT: { level: 'LEVEL_0' },
        },
      },
      select: {
        sessionId: true,
        difficulty: true,
        endedAt: true,
        evaluation: { select: { criterionCode: true, score: true } },
      },
    });
    const byCriterion = new Map<string, AdaptiveEvidence[]>();
    for (const row of rows) {
      const { evaluation, difficulty, endedAt } = row;
      if (!evaluation || evaluation.score === null || !difficulty || !endedAt)
        continue;
      const list = byCriterion.get(evaluation.criterionCode) ?? [];
      list.push({
        sessionId: row.sessionId,
        difficulty,
        score: evaluation.score,
        completedAt: endedAt,
      });
      byCriterion.set(evaluation.criterionCode, list);
    }
    return byCriterion;
  }

  /** Latest stored state per criterion. */
  async current(
    tx: Prisma.TransactionClient,
    scope: AdaptiveScope,
    criterionCodes: readonly string[],
  ) {
    const rows = await tx.adaptiveState.findMany({
      where: {
        ...scope,
        criterionCode: { in: [...criterionCodes] },
        ruleVersion: rules.ruleVersion,
      },
      orderBy: { computedAt: 'desc' },
      distinct: ['criterionCode'],
    });
    return new Map(rows.map((row) => [row.criterionCode, row]));
  }

  /**
   * States computed from the evidence (all contexts for the stored state; SCHOOL only for a viewer
   * who may not see home practice). Criteria without evidence start at the initial difficulty.
   */
  async compute(
    tx: Prisma.TransactionClient,
    scope: AdaptiveScope,
    criterionCodes: readonly string[],
    contexts: readonly Context[],
    at: Date,
  ): Promise<StoredAdaptiveState[]> {
    const evidence = await this.evidence(
      tx,
      scope,
      criterionCodes,
      contexts,
      at,
    );
    return criterionCodes.map((criterionCode) => ({
      criterionCode,
      ...replayAdaptiveState(evidence.get(criterionCode) ?? [], at),
    }));
  }

  /** Drafts that differ from the stored state; nothing is written. */
  async plan(
    tx: Prisma.TransactionClient,
    scope: AdaptiveScope,
    criterionCodes: readonly string[],
    at: Date,
  ): Promise<StoredAdaptiveState[]> {
    const [drafts, current] = await Promise.all([
      this.compute(tx, scope, criterionCodes, ALL_PLAY_CONTEXTS, at),
      this.current(tx, scope, criterionCodes),
    ]);
    return drafts.flatMap((draft) => {
      const stored = current.get(draft.criterionCode);
      const unchanged =
        stored &&
        stored.targetDifficulty === draft.targetDifficulty &&
        stored.decision === draft.decision &&
        stored.changedAt?.getTime() === draft.changedAt?.getTime() &&
        sameSessions(stored.sessionIds, draft.sessionIds);
      if (unchanged) return [];
      // Keep snapshots strictly ordered even if the clock stalls.
      const computedAt =
        stored && stored.computedAt >= draft.computedAt
          ? new Date(stored.computedAt.getTime() + 1)
          : draft.computedAt;
      return [{ ...draft, computedAt }];
    });
  }

  async write(
    tx: Prisma.TransactionClient,
    scope: AdaptiveScope,
    drafts: readonly StoredAdaptiveState[],
  ) {
    for (const draft of drafts)
      await tx.adaptiveState.create({ data: { ...scope, ...draft } });
  }

  /** Recomputes and stores the criteria's states; returns how many snapshots were written. */
  async refresh(
    tx: Prisma.TransactionClient,
    scope: AdaptiveScope,
    criterionCodes: readonly string[],
    at: Date,
  ): Promise<number> {
    const drafts = await this.plan(tx, scope, criterionCodes, at);
    await this.write(tx, scope, drafts);
    return drafts.length;
  }
}
