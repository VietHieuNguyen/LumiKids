/**
 * ADAPT-1 (system.md BR-18, FR-4.2), a trial configuration. A child's target difficulty for one
 * criterion moves at most one step per update, from evidence gathered at the current target since
 * the last change, so it cannot oscillate on the same sessions.
 */
export const adaptiveRules = {
  ruleVersion: 'adapt-v1',
  /** Difficulty ladder, easiest first. */
  ladder: ['EASY', 'MEDIUM', 'HARD'],
  /** Target with no evidence yet. */
  initial: 'EASY',
  windowDays: 30,
  /** Raise when the latest sessions at the target average at least this (LEVEL_4). */
  raise: { sessions: 3, minimumMean: 85 },
  /** Lower when the latest sessions at the target average below this (LEVEL_1). */
  lower: { sessions: 2, maximumMean: 40 },
  /** At most this many activities are suggested (FR-4.2 AC-01). */
  maxRecommendations: 3,
  /** Prefer activities the child has not played within this many days. */
  freshDays: 30,
} as const;

export type AdaptiveDifficulty = (typeof adaptiveRules.ladder)[number];
export type AdaptiveDecision = 'INITIAL' | 'KEEP' | 'RAISE' | 'LOWER';
