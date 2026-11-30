import {
  adaptiveRules as rules,
  type AdaptiveDecision,
  type AdaptiveDifficulty,
} from './adaptive-rules.js';

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export const difficultyLabels: Record<AdaptiveDifficulty, string> = {
  EASY: 'Dễ',
  MEDIUM: 'Trung bình',
  HARD: 'Khó',
};

/** One valid scored session of the criterion (server-scored, at least five tasks, same age group). */
export interface AdaptiveEvidence {
  sessionId: string;
  difficulty: AdaptiveDifficulty;
  score: number;
  completedAt: Date;
}

export interface PreviousAdaptiveState {
  targetDifficulty: AdaptiveDifficulty;
  changedAt: Date | null;
}

export interface AdaptiveStateDraft {
  targetDifficulty: AdaptiveDifficulty;
  previousDifficulty: AdaptiveDifficulty | null;
  changedAt: Date | null;
  decision: AdaptiveDecision;
  reason: string;
  /** Sessions the decision rests on, newest first. */
  sessionIds: string[];
  ruleVersion: string;
  computedAt: Date;
}

const percent = (value: number) =>
  `${value.toLocaleString('vi-VN', { maximumFractionDigits: 1 })}%`;

function mean(sessions: readonly AdaptiveEvidence[]): number {
  return (
    sessions.reduce((sum, session) => sum + session.score, 0) / sessions.length
  );
}

function step(
  difficulty: AdaptiveDifficulty,
  by: 1 | -1,
): AdaptiveDifficulty | null {
  return rules.ladder[rules.ladder.indexOf(difficulty) + by] ?? null;
}

/**
 * ADAPT-1. Only sessions at the current target, completed after the last change and within the
 * window, are considered; lowering is checked before raising. Teacher notes are never an input.
 */
export function nextAdaptiveState(
  previous: PreviousAdaptiveState | null,
  evidence: readonly AdaptiveEvidence[],
  at: Date,
): AdaptiveStateDraft {
  const current = previous?.targetDifficulty ?? rules.initial;
  const since = previous?.changedAt?.getTime() ?? Number.NEGATIVE_INFINITY;
  const cutoff = at.getTime() - rules.windowDays * MILLISECONDS_PER_DAY;
  const seen = new Set<string>();
  const eligible = evidence
    .filter((session) => {
      const time = session.completedAt.getTime();
      if (
        session.difficulty !== current ||
        time > at.getTime() ||
        time <= since ||
        time < cutoff ||
        !Number.isFinite(session.score) ||
        seen.has(session.sessionId)
      )
        return false;
      seen.add(session.sessionId);
      return true;
    })
    .sort(
      (a, b) =>
        b.completedAt.getTime() - a.completedAt.getTime() ||
        a.sessionId.localeCompare(b.sessionId),
    );
  const base = { ruleVersion: rules.ruleVersion, computedAt: at };

  const recentLow = eligible.slice(0, rules.lower.sessions);
  const lower = step(current, -1);
  if (
    lower &&
    recentLow.length === rules.lower.sessions &&
    mean(recentLow) < rules.lower.maximumMean
  ) {
    return {
      ...base,
      targetDifficulty: lower,
      previousDifficulty: current,
      changedAt: at,
      decision: 'LOWER',
      reason: `Giảm từ ${difficultyLabels[current]} xuống ${difficultyLabels[lower]}: ${recentLow.length} phiên gần nhất trung bình ${percent(mean(recentLow))}.`,
      sessionIds: recentLow.map((session) => session.sessionId),
    };
  }

  const recentHigh = eligible.slice(0, rules.raise.sessions);
  const higher = step(current, 1);
  if (
    higher &&
    recentHigh.length === rules.raise.sessions &&
    mean(recentHigh) >= rules.raise.minimumMean
  ) {
    return {
      ...base,
      targetDifficulty: higher,
      previousDifficulty: current,
      changedAt: at,
      decision: 'RAISE',
      reason: `Tăng từ ${difficultyLabels[current]} lên ${difficultyLabels[higher]}: ${recentHigh.length} phiên gần nhất trung bình ${percent(mean(recentHigh))}.`,
      sessionIds: recentHigh.map((session) => session.sessionId),
    };
  }

  const kept = eligible.slice(0, rules.raise.sessions);
  return {
    ...base,
    targetDifficulty: current,
    previousDifficulty: null,
    changedAt: previous?.changedAt ?? null,
    decision: previous ? 'KEEP' : 'INITIAL',
    reason:
      kept.length === 0
        ? `Giữ độ khó ${difficultyLabels[current]}: chưa có phiên hợp lệ ở mức này.`
        : `Giữ độ khó ${difficultyLabels[current]}: ${kept.length} phiên gần nhất trung bình ${percent(mean(kept))}.`,
    sessionIds: kept.map((session) => session.sessionId),
  };
}
