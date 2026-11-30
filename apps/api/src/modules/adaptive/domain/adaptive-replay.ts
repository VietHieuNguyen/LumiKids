import {
  nextAdaptiveState,
  type AdaptiveEvidence,
  type AdaptiveStateDraft,
} from './adaptive-state.js';

/**
 * Current ADAPT-1 state rebuilt from all evidence: the rule is applied at each session's completion
 * in time order, then once more at `at`. The result depends only on the evidence, so an inline
 * update, a retry and a backfill agree. When the latest step changed the target and no session has
 * been played since, the change itself (RAISE/LOWER with its reason) is reported.
 */
export function replayAdaptiveState(
  evidence: readonly AdaptiveEvidence[],
  at: Date,
): AdaptiveStateDraft {
  const times = [
    ...new Set(
      evidence
        .map((session) => session.completedAt.getTime())
        .filter((time) => time <= at.getTime()),
    ),
  ].sort((a, b) => a - b);

  let state: AdaptiveStateDraft | null = null;
  let lastChange: AdaptiveStateDraft | null = null;
  for (const time of times) {
    state = nextAdaptiveState(state, evidence, new Date(time));
    if (state.decision === 'RAISE' || state.decision === 'LOWER')
      lastChange = state;
  }
  const final = nextAdaptiveState(state, evidence, at);
  if (
    lastChange &&
    final.decision === 'KEEP' &&
    final.sessionIds.length === 0 &&
    final.changedAt?.getTime() === lastChange.changedAt?.getTime()
  ) {
    return {
      ...final,
      decision: lastChange.decision,
      previousDifficulty: lastChange.previousDifficulty,
      reason: lastChange.reason,
      sessionIds: lastChange.sessionIds,
    };
  }
  return final;
}
