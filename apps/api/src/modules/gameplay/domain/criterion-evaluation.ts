import type {
  CriterionLevel,
  CriterionPerformance,
  SessionPerformance,
} from '@lumikids/shared';
import { levelForScore } from '../../evaluation-profile/domain/assessment-profile-rules.js';

/** Stored with every evaluation so results stay traceable when the rule changes. */
// v2 (2026-11-20): items solved after a hint (H) weigh 0.25, per system.md. v1 evaluations keep their score.
// v3 (2026-12-02): a retried item weighs by the answer that was right — second 0.5, third 0.25, later 0 —
// so guessing through every option no longer earns half the item. v2 evaluations keep their score.
export const CRITERION_SCORE_RULE_VERSION = 'ce-score-v3';
/**
 * A session is valid evidence once it has a scored item. The earlier trial minimum of 5 items per
 * session was dropped on 30/11/2026 (short games such as 1–3 measuring stages count too); a
 * CriterionState still needs 3 sessions on 2 days, 2 content sets and 15 scored tasks in 30 days.
 */
export const MIN_SCORED_ITEMS = 1;
/** Weight of an item right on the second answer (R₂); first-attempt correct (F) weighs 1. */
export const RETRY_WEIGHT = 0.5;
/** Weight of an item right on the third answer (R₃). Items right on a later answer (R₄₊) weigh 0. */
export const THIRD_ATTEMPT_WEIGHT = 0.25;
/** Weight of an item solved after the child asked for a hint (H). */
export const HINT_WEIGHT = 0.25;

export class CriterionPerformanceInvalidError extends Error {
  constructor(reason: string) {
    super(`Invalid criterion performance: ${reason}`);
  }
}

function assertConsistent(p: CriterionPerformance): void {
  const values = [
    p.totalScoredItems,
    p.finalizedScoredItems,
    p.firstAttemptCorrectCount,
    p.retryCorrectCount,
    p.hintCorrectCount,
    p.hintCount,
    p.attemptCount,
  ];
  if (values.some((value) => !Number.isInteger(value) || value < 0))
    throw new CriterionPerformanceInvalidError('counts must be non-negative integers');
  if (p.finalizedScoredItems > p.totalScoredItems)
    throw new CriterionPerformanceInvalidError('finalized > N');
  if (
    p.firstAttemptCorrectCount + p.retryCorrectCount + p.hintCorrectCount >
    p.finalizedScoredItems
  )
    throw new CriterionPerformanceInvalidError('F + R + H > finalized');
  const split = [p.secondAttemptCorrectCount ?? 0, p.thirdAttemptCorrectCount ?? 0];
  if (split.some((value) => !Number.isInteger(value) || value < 0))
    throw new CriterionPerformanceInvalidError('counts must be non-negative integers');
  if (split[0] + split[1] > p.retryCorrectCount)
    throw new CriterionPerformanceInvalidError('R2 + R3 > R');
}

/**
 * ScoreCE (ce-score-v3) = (F + 0.5 × R₂ + 0.25 × R₃ + 0 × R₄₊ + 0.25 × H) / N × 100, unrounded.
 * Null when N = 0 (nothing to score).
 */
export function criterionScore(p: CriterionPerformance): number | null {
  assertConsistent(p);
  if (p.totalScoredItems === 0) return null;
  return (
    ((p.firstAttemptCorrectCount +
      // Without the split (performance built before v3) every retry counts as R₂, as in v2.
      RETRY_WEIGHT * (p.secondAttemptCorrectCount ?? p.retryCorrectCount) +
      THIRD_ATTEMPT_WEIGHT * (p.thirdAttemptCorrectCount ?? 0) +
      HINT_WEIGHT * p.hintCorrectCount) /
      p.totalScoredItems) *
    100
  );
}

export interface CriterionEvaluationDraft {
  criterionCode: string;
  score: number | null;
  /** LEVEL of this session alone (system.md 6.3.1); LEVEL_0 when the session is not valid evidence. */
  level: CriterionLevel;
  minimumItemsMet: boolean;
  ruleVersion: string;
}

/**
 * Score and LEVEL of one completed session for its single criterion. A session with fewer than
 * five scored items is LEVEL_0 (insufficient evidence), whatever its score. The summary is left
 * for the AI phase. Returns null when the version has no criterion.
 */
export function evaluateCriterion(
  performance: SessionPerformance,
): CriterionEvaluationDraft | null {
  if (!performance.criterionCode) return null;
  const score = criterionScore(performance.criterionPerformance);
  const minimumItemsMet =
    performance.criterionPerformance.totalScoredItems >= MIN_SCORED_ITEMS;
  return {
    criterionCode: performance.criterionCode,
    score,
    level: minimumItemsMet ? levelForScore(score) : 'LEVEL_0',
    minimumItemsMet,
    ruleVersion: CRITERION_SCORE_RULE_VERSION,
  };
}
