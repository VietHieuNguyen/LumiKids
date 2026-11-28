const criteriaForThreeToFour = {
  '15': ['42', '43', '44'],
  '16': ['45', '46', '47', '48'],
  '17': ['50', '51'], // CS 51 covers classification only.
} as const;

const criteriaForFourToSix = {
  ...criteriaForThreeToFour,
  '16': [...criteriaForThreeToFour['16'], '49'],
} as const;

/** Version the trial rules and the automated curriculum scope independently. */
export const assessmentProfileRules = {
  sourceCriterionRuleVersion: 'ce-score-v2',
  ruleVersions: {
    criterionState: 'cs-score-v1',
    skillState: 'ss-score-v1',
    childDevelopmentProfile: 'cdp-score-v1',
  },
  scopeVersion: 'cognitive-games-v1',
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
