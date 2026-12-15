import type { CriterionLevel, GameDifficulty } from '@lumikids/shared';
import {
  ALL_CONTEXTS,
  calculateChildDevelopmentProfile,
  calculateCriterionState,
  calculateSkillState,
  localDay,
  type AssessmentContext,
  type CriterionEvaluationEvidence,
} from './assessment-profile.js';
import {
  assessmentProfileRules as rules,
  type AssessmentAgeGroup,
} from './assessment-profile-rules.js';

/** How far back the trend reaches, and how many days it keeps at most. */
export const trendRules = { horizonDays: 90, maxPoints: 60 } as const;

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

export interface TrendVersionInfo {
  gameName: string;
  gameType: string | null;
}

export interface TrendSessionItem {
  sessionId: string;
  criterionCode: string;
  versionId: string;
  gameName: string;
  gameType: string | null;
  difficulty: GameDifficulty | null;
  context: AssessmentContext | null;
  score: number | null;
  scoredTaskCount: number | null;
  completedAt: string;
}

export interface TrendPoint {
  /** Vietnam calendar day (YYYY-MM-DD): the profile as it stood at the end of that day. */
  day: string;
  /** Scored sessions completed that day (in the contexts the viewer may see). */
  sessionCount: number;
  criteria: { criterionCode: string; scoreCS: number | null; level: CriterionLevel }[];
  skills: { skillCode: string; scoreSS: number | null; level: CriterionLevel }[];
  profile: { scoreCDP: number | null; level: CriterionLevel };
  /** Completed sessions on that day, ordered chronologically, for interactive inspection. */
  sessions: TrendSessionItem[];
}

/** End of a Vietnam calendar day (the evidence time zone is fixed at UTC+7). */
function endOfDay(day: string): Date {
  return new Date(`${day}T23:59:59.999+07:00`);
}

/**
 * FR-4.1 AC-03: the profile over time. For every day on which the child completed a scored
 * session (within the horizon), the three layers are recomputed as of the end of that day with the
 * same v2 rules as the stored profile, so each point matches what the profile showed then. Only
 * the contexts the viewer may see are used, so a school-only viewer never sees home practice.
 */
export function assessmentTrend(
  scope: { childId: string; ageGroup: AssessmentAgeGroup },
  evidence: readonly CriterionEvaluationEvidence[],
  now: Date,
  contexts: readonly AssessmentContext[] = ALL_CONTEXTS,
  versions?: ReadonlyMap<string, TrendVersionInfo>,
): TrendPoint[] {
  const since = now.getTime() - trendRules.horizonDays * MILLISECONDS_PER_DAY;
  const perDay = new Map<string, CriterionEvaluationEvidence[]>();
  for (const row of evidence) {
    const completed = row.completedAt?.getTime();
    if (
      row.childId !== scope.childId ||
      row.ageGroup !== scope.ageGroup ||
      row.status !== 'COMPLETED' ||
      completed === undefined ||
      completed < since ||
      completed > now.getTime() ||
      (row.context !== null && !contexts.includes(row.context))
    )
      continue;
    const day = localDay(completed);
    const list = perDay.get(day) ?? [];
    list.push(row);
    perDay.set(day, list);
  }
  const bySkill: Readonly<Record<string, readonly string[]>> =
    rules.criteriaByAgeGroup[scope.ageGroup];
  const codes = rules.skillCodes.flatMap((code) => bySkill[code]);
  return [...perDay.keys()]
    .sort((a, b) => a.localeCompare(b, 'en'))
    .slice(-trendRules.maxPoints)
    .map((day) => {
      const end = endOfDay(day);
      const target = { ...scope, computedAt: end < now ? end : now };
      const criteria = codes.flatMap(
        (criterionCode) =>
          calculateCriterionState({ ...target, criterionCode }, evidence, contexts) ?? [],
      );
      const skills = rules.skillCodes.flatMap(
        (skillCode) => calculateSkillState({ ...target, skillCode }, criteria) ?? [],
      );
      const profile = calculateChildDevelopmentProfile(target, skills);
      const dayRows = [...(perDay.get(day) ?? [])].sort(
        (a, b) =>
          (a.completedAt?.getTime() ?? 0) - (b.completedAt?.getTime() ?? 0) ||
          a.sessionId.localeCompare(b.sessionId),
      );
      const sessions: TrendSessionItem[] = dayRows.map((row) => {
        const meta = versions?.get(row.versionId);
        return {
          sessionId: row.sessionId,
          criterionCode: row.criterionCode,
          versionId: row.versionId,
          gameName: meta?.gameName ?? `Trò chơi (CS ${row.criterionCode})`,
          gameType: meta?.gameType ?? null,
          difficulty: row.difficulty,
          context: row.context,
          score: row.score,
          scoredTaskCount: row.scoredTaskCount,
          completedAt: row.completedAt!.toISOString(),
        };
      });
      return {
        day,
        sessionCount: dayRows.length,
        criteria: criteria.map((row) => ({
          criterionCode: row.criterionCode,
          scoreCS: row.scoreCS,
          level: row.level,
        })),
        skills: skills.map((row) => ({
          skillCode: row.skillCode,
          scoreSS: row.scoreSS,
          level: row.level,
        })),
        profile: { scoreCDP: profile.scoreCDP, level: profile.level },
        sessions,
      };
    });
}
