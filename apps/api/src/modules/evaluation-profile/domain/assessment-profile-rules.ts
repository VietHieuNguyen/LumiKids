const criteriaForThreeToFour = {
  '15': ['42', '43', '44'],
  '16': ['45', '46', '47', '48'],
  '17': ['50', '51'], // CS 51 covers classification only.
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
 */
export const assessmentProfileRules = {
  sourceCriterionRuleVersion: 'ce-score-v2',
  ruleVersions: {
    criterionState: 'cs-score-v2',
    skillState: 'ss-score-v2',
    childDevelopmentProfile: 'cdp-score-v2',
  },
  scopeVersion: 'cognitive-games-v2',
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
