const criteriaForThreeToFour = {
  '15': ['42', '43', '44'],
  '16': ['45', '46', '47', '48'],
  // CS 51 covers classification only. CS 50 has no game, so it is assessed by the teacher (FR-3.1)
  // and left out of the automated scope since cognitive-games-v3.
  '17': ['51'],
} as const;

const criteriaForFourToSix = {
  ...criteriaForThreeToFour,
  '16': [...criteriaForThreeToFour['16'], '49'],
} as const;

/**
 * Version the trial rules and the automated curriculum scope independently.
 * v2 (30/11/2026): one profile per child and age group, combining SCHOOL and HOME sessions and
 * every difficulty with equal weight (BR-18, FR-4.1). v1 snapshots split by context and difficulty
 * stay in the database as history and are no longer written.
 * Scope v3 (03/12/2026): Chỉ số 50 leaves standard 17 (no game assesses it), so k(17) = 1.
 * Snapshots of scope v2 stay as history; profiles are recomputed under v3.
 */
export const assessmentProfileRules = {
  /**
   * Session scores the profile and ADAPT-1 read. ce-score-v3 (02/12/2026) is written from now on; a
   * session keeps the one score it got (one evaluation per session), so v2 sessions still count.
   */
  sourceCriterionRuleVersions: ['ce-score-v2', 'ce-score-v3'] as readonly string[],
  ruleVersions: {
    criterionState: 'cs-score-v2',
    skillState: 'ss-score-v2',
    childDevelopmentProfile: 'cdp-score-v2',
  },
  scopeVersion: 'cognitive-games-v3',
  criteriaByAgeGroup: {
    '3-4': criteriaForThreeToFour,
    '4-5': criteriaForFourToSix,
    '5-6': criteriaForFourToSix,
  },
  skillCodes: ['15', '16', '17'],
  evidence: {
    timeZone: 'Asia/Ho_Chi_Minh',
    windowDays: 30,
    minimumSessions: 3,
    minimumDays: 2,
    minimumContentSets: 2,
    minimumTasks: 15,
  },
  levelThresholds: [
    { minimumScore: 85, level: 'LEVEL_4' },
    { minimumScore: 60, level: 'LEVEL_3' },
    { minimumScore: 40, level: 'LEVEL_2' },
  ],
} as const;

type ThresholdLevel = 'LEVEL_1' | 'LEVEL_2' | 'LEVEL_3' | 'LEVEL_4';

/**
 * LEVEL for a score under the trial thresholds (system.md 6.3.1). Null means insufficient
 * evidence (LEVEL_0), never 0%. Shared by every layer, from one session up to the profile.
 */
export function levelForScore(
  score: number | null,
): 'LEVEL_0' | ThresholdLevel {
  if (score === null) return 'LEVEL_0';
  return (
    assessmentProfileRules.levelThresholds.find(
      ({ minimumScore }) => score >= minimumScore,
    )?.level ?? 'LEVEL_1'
  );
}

export type AssessmentAgeGroup =
  keyof typeof assessmentProfileRules.criteriaByAgeGroup;

export function isAssessmentAgeGroup(
  value: unknown,
): value is AssessmentAgeGroup {
  return (
    typeof value === 'string' &&
    Object.hasOwn(assessmentProfileRules.criteriaByAgeGroup, value)
  );
}
