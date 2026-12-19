import { describe, expect, it } from 'vitest';
import {
  calculateChildDevelopmentProfile,
  calculateCriterionState,
  calculateSkillState,
  type AssessmentProfileTarget,
  type CriterionEvaluationEvidence,
  type CriterionState,
  type SkillState,
} from './assessment-profile.js';
import { levelForScore } from './assessment-profile-rules.js';
import { criterionScore } from '../../gameplay/domain/criterion-evaluation.js';

const target: AssessmentProfileTarget = {
  childId: 'child-1',
  ageGroup: '3-4',
  computedAt: new Date('2026-11-29T08:00:00Z'),
};
const criterionTarget = { ...target, criterionCode: '42' };

function evaluation(
  id: string,
  overrides: Partial<CriterionEvaluationEvidence> = {},
): CriterionEvaluationEvidence {
  return {
    sessionId: id,
    childId: target.childId,
    criterionCode: '42',
    versionId: 'version-1',
    ageGroup: target.ageGroup,
    context: 'SCHOOL',
    difficulty: 'MEDIUM',
    status: 'COMPLETED',
    completedAt: new Date('2026-11-27T17:01:00Z'),
    level: null,
    ruleVersion: 'ce-score-v2',
    minimumItemsMet: true,
    scoredTaskCount: 5,
    score: 75,
    ...overrides,
  };
}

const evidence = [
  evaluation('session-1', {
    completedAt: new Date('2026-11-27T16:59:00Z'),
    score: 0,
  }),
  evaluation('session-2', {
    versionId: 'version-2',
    score: 80,
    scoredTaskCount: 8,
  }),
  evaluation('session-3', { score: 100 }),
];

// Independent expected values. Each of the three sessions has 20 items.
// The 3–4 scope has eight scored criteria across the three standards.
describe('KPI-01 golden CE CS SS CDP', () => {
  it.each([
    [0,0,0,0,0,'LEVEL_1'],
    [7,1,1,1,40,'LEVEL_2'],
    [11,1,1,1,60,'LEVEL_3'],
    [16,1,1,1,85,'LEVEL_4'],
    [20,0,0,0,100,'LEVEL_4'],
  ] as const)('F=%i R2=%i R3=%i H=%i gives %i and %s', (first,second,third,hint,expected,level)=>{
    const score=criterionScore({
      totalScoredItems:20,finalizedScoredItems:20,firstAttemptCorrectCount:first,
      secondAttemptCorrectCount:second,thirdAttemptCorrectCount:third,retryCorrectCount:second+third,
      hintCorrectCount:hint,hintCount:hint,attemptCount:20+second+2*third,
    } as Parameters<typeof criterionScore>[0]);
    expect(score).toBe(expected);
    expect(levelForScore(score)).toBe(level);
    const criteria=['42','43','44','45','46','47','48','51'].map(criterionCode=>{
      const rows=evidence.map(row=>({...row,criterionCode,score,scoredTaskCount:20,ruleVersion:'ce-score-v3'}));
      const state=calculateCriterionState({...target,criterionCode},rows);
      expect(state).toMatchObject({scoreCS:expected,level});
      return state!;
    });
    const skills=['15','16','17'].map(skillCode=>{
      const state=calculateSkillState({...target,skillCode},criteria);
      expect(state).toMatchObject({scoreSS:expected,level});
      return state!;
    });
    expect(calculateChildDevelopmentProfile(target,skills)).toMatchObject({scoreCDP:expected,level});
  });
});

function criterionState(
  criterionCode: string,
  overrides: Partial<CriterionState> = {},
): CriterionState {
  return {
    ...criterionTarget,
    criterionCode,
    ruleVersion: 'cs-score-v2',
    scopeVersion: 'cognitive-games-v3',
    level: 'LEVEL_3',
    scoreCS: 75,
    windowEnd: '2026-12-28',
    insufficientEvidenceReasons: [],
    evidenceExclusionReasons: [],
    evidenceSessionCount: 3,
    evidenceDayCount: 2,
    evidenceContentSetCount: 2,
    evidenceTaskCount: 15,
    sessionIds: ['a', 'b', 'c'],
    evidenceBreakdown: {
      context: { SCHOOL: 3, HOME: 0 },
      difficulty: { EASY: 0, MEDIUM: 3, HARD: 0 },
    },
    ...overrides,
  };
}

function skillState(
  skillCode: string,
  overrides: Partial<SkillState> = {},
): SkillState {
  return {
    ...target,
    skillCode,
    ruleVersion: 'ss-score-v2',
    scopeVersion: 'cognitive-games-v3',
    level: 'LEVEL_3',
    scoreSS: 75,
    windowEnd: '2026-12-28',
    insufficientEvidenceReasons: [],
    criterionCount: 3,
    ...overrides,
  };
}

describe('calculateCriterionState', () => {
  it('uses equal session weights, includes zero, and preserves evidence and version provenance', () => {
    expect(calculateCriterionState(criterionTarget, evidence)).toMatchObject({
      ...criterionTarget,
      scoreCS: (0 + 80 + 100) / 3,
      level: 'LEVEL_3',
      ruleVersion: 'cs-score-v2',
      scopeVersion: 'cognitive-games-v3',
      evidenceSessionCount: 3,
      evidenceDayCount: 2,
      evidenceContentSetCount: 2,
      evidenceTaskCount: 18,
      sessionIds: ['session-1', 'session-2', 'session-3'],
      // The oldest session ends 23:59 on 27/11 (Vietnam), so the snapshot holds through 26/12.
      windowEnd: '2026-12-26',
      insufficientEvidenceReasons: [],
    });
  });

  it('expires when its oldest session leaves the window, not its newest (days 1, 2, 25 → day 33)', () => {
    const at = (day: number) => new Date(Date.UTC(2026, 9, day, 3));
    const sessions = [
      evaluation('day-1', { completedAt: at(1), versionId: 'v1' }),
      evaluation('day-2', { completedAt: at(2), versionId: 'v2' }),
      evaluation('day-25', { completedAt: at(25), versionId: 'v1' }),
    ];
    const onDay25 = calculateCriterionState(
      { ...criterionTarget, computedAt: at(25) },
      sessions,
    );
    expect(onDay25).toMatchObject({ level: 'LEVEL_3', windowEnd: '2026-10-30' });
    // Day 33: only the day-25 session is left, so the result is LEVEL_0 again.
    expect(
      calculateCriterionState(
        { ...criterionTarget, computedAt: new Date(Date.UTC(2026, 10, 2, 3)) },
        sessions,
      ),
    ).toMatchObject({
      level: 'LEVEL_0',
      evidenceSessionCount: 1,
      windowEnd: '2026-11-23',
    });
  });

  it('returns specific reasons when one session and two tasks are missing', () => {
    expect(
      calculateCriterionState(criterionTarget, evidence.slice(0, 2)),
    ).toMatchObject({
      scoreCS: null,
      level: 'LEVEL_0',
      evidenceSessionCount: 2,
      evidenceTaskCount: 13,
      insufficientEvidenceReasons: ['chỉ có 2 phiên', '13/15 nhiệm vụ'],
    });
  });

  it('requires two local days even when the session and content counts qualify', () => {
    const sameDay = evidence.map((row) => ({
      ...row,
      completedAt: evidence[1].completedAt,
    }));
    expect(calculateCriterionState(criterionTarget, sameDay)).toMatchObject({
      scoreCS: null,
      level: 'LEVEL_0',
      evidenceDayCount: 1,
      insufficientEvidenceReasons: ['chỉ 1 ngày'],
    });
  });

  it('requires two distinct ActivityVersions', () => {
    const oneVersion = evidence.map((row) => ({
      ...row,
      versionId: 'version-1',
    }));
    expect(calculateCriterionState(criterionTarget, oneVersion)).toMatchObject({
      scoreCS: null,
      level: 'LEVEL_0',
      evidenceContentSetCount: 1,
      insufficientEvidenceReasons: ['chỉ 1 bộ nội dung'],
    });
  });

  it('includes the exact 30-day cutoff and excludes older and future completions', () => {
    const result = calculateCriterionState(criterionTarget, [
      ...evidence,
      evaluation('boundary', {
        completedAt: new Date('2026-10-30T17:00:00.000Z'),
      }),
      evaluation('old', { completedAt: new Date('2026-10-30T16:59:59.999Z') }),
      evaluation('future', {
        completedAt: new Date('2026-11-29T08:00:00.001Z'),
      }),
    ]);
    expect(result?.sessionIds).toEqual([
      'boundary',
      'session-1',
      'session-2',
      'session-3',
    ]);
  });

  it('excludes other ages and reports missing or unrecognized age groups', () => {
    expect(
      calculateCriterionState(criterionTarget, [
        ...evidence,
        evaluation('different-age', { ageGroup: '5-6' }),
        evaluation('legacy', {
          ageGroup: null,
          context: null,
          difficulty: null,
        }),
        evaluation('unrecognized-age', { ageGroup: '6-7' }),
      ]),
    ).toMatchObject({
      evidenceSessionCount: 3,
      evidenceExclusionReasons: ['thiếu nhóm tuổi'],
      insufficientEvidenceReasons: [],
    });
  });

  it('reports missing age on a legacy evaluation without counting its score', () => {
    expect(
      calculateCriterionState(criterionTarget, [
        evaluation('legacy', {
          ageGroup: null,
          context: null,
          difficulty: null,
          ruleVersion: 'ce-score-v1',
        }),
      ]),
    ).toMatchObject({
      evidenceSessionCount: 0,
      evidenceExclusionReasons: ['thiếu nhóm tuổi'],
      level: 'LEVEL_0',
    });
  });

  it('does not mix children, criteria, or evaluation versions', () => {
    const rejected = [
      evaluation('child', { childId: 'child-2' }),
      evaluation('criterion', { criterionCode: '43' }),
      evaluation('old-rule', { ruleVersion: 'ce-score-v1' }),
    ];
    expect(
      calculateCriterionState(criterionTarget, [...evidence, ...rejected])
        ?.sessionIds,
    ).toEqual(['session-1', 'session-2', 'session-3']);
  });

  it('combines school and home sessions at every difficulty with equal weight', () => {
    // Two sessions at school and two at home: neither half alone has three sessions.
    const mixed = [
      evaluation('school-1', {
        completedAt: new Date('2026-11-25T03:00:00Z'),
        score: 91.67,
        difficulty: 'EASY',
      }),
      evaluation('school-2', {
        completedAt: new Date('2026-11-26T03:00:00Z'),
        versionId: 'version-2',
        score: 79.17,
      }),
      evaluation('home-1', {
        completedAt: new Date('2026-11-27T12:00:00Z'),
        context: 'HOME',
        score: 45.83,
      }),
      evaluation('home-2', {
        completedAt: new Date('2026-11-28T12:00:00Z'),
        context: 'HOME',
        difficulty: 'HARD',
        score: 80,
      }),
    ];
    expect(calculateCriterionState(criterionTarget, mixed)).toMatchObject({
      scoreCS: (91.67 + 79.17 + 45.83 + 80) / 4,
      level: 'LEVEL_3',
      evidenceSessionCount: 4,
      evidenceTaskCount: 20,
      insufficientEvidenceReasons: [],
      evidenceBreakdown: {
        context: { SCHOOL: 2, HOME: 2 },
        difficulty: { EASY: 1, MEDIUM: 2, HARD: 1 },
      },
    });
    expect(
      calculateCriterionState(criterionTarget, mixed, ['SCHOOL']),
    ).toMatchObject({
      scoreCS: null,
      level: 'LEVEL_0',
      sessionIds: ['school-1', 'school-2'],
      evidenceBreakdown: { context: { SCHOOL: 2, HOME: 0 } },
    });
  });

  it('reports sessions without a recorded context or difficulty and leaves them out', () => {
    expect(
      calculateCriterionState(criterionTarget, [
        ...evidence,
        evaluation('unknown-context', { context: null }),
        evaluation('unknown-difficulty', { difficulty: null }),
      ]),
    ).toMatchObject({
      sessionIds: ['session-1', 'session-2', 'session-3'],
      evidenceExclusionReasons: ['thiếu bối cảnh hoặc độ khó'],
    });
  });

  it('excludes invalid, abandoned, and duplicate evidence without counting it as zero', () => {
    const invalid = [
      evaluation('abandoned', { status: 'ABANDONED' }),
      evaluation('in-progress', { status: 'IN_PROGRESS' }),
      evaluation('no-completion-time', { completedAt: null }),
      evaluation('level-0', { level: 'LEVEL_0' }),
      evaluation('missing-score', { score: null }),
      evaluation('invalid-score', { score: Number.NaN }),
      evaluation('below-minimum', { minimumItemsMet: false }),
      evaluation('no-scored-task', { scoredTaskCount: 0 }),
      evaluation('unverified-task-count', { scoredTaskCount: null }),
      evidence[0],
    ];
    expect(
      calculateCriterionState(criterionTarget, [...evidence, ...invalid]),
    ).toMatchObject({
      scoreCS: 60,
      evidenceSessionCount: 3,
      evidenceTaskCount: 18,
    });
  });

  it('returns LEVEL_0 for expired evidence and retains its last local expiry date', () => {
    const computedAt = new Date('2026-12-27T17:00:00Z');
    expect(
      calculateCriterionState({ ...criterionTarget, computedAt }, evidence),
    ).toMatchObject({
      scoreCS: null,
      level: 'LEVEL_0',
      windowEnd: '2026-12-27',
      evidenceSessionCount: 0,
      insufficientEvidenceReasons: ['hết cửa sổ bằng chứng'],
    });
  });

  it.each([
    [0, 'LEVEL_1'],
    [39.999, 'LEVEL_1'],
    [40, 'LEVEL_2'],
    [59.999, 'LEVEL_2'],
    [60, 'LEVEL_3'],
    [84.999, 'LEVEL_3'],
    [85, 'LEVEL_4'],
    [100, 'LEVEL_4'],
  ])('converts %s to %s using the unrounded score', (score, level) => {
    const scored = evidence.map((row) => ({ ...row, score }));
    expect(calculateCriterionState(criterionTarget, scored)).toMatchObject({
      level,
    });
  });

  it('keeps an exact threshold stable regardless of evidence input order', () => {
    const scores = [2, 11, 59].map(
      (quarterPoints) => (quarterPoints / 4 / 15) * 100,
    );
    const rows = evidence.map((row, index) => ({
      ...row,
      score: scores[index],
      scoredTaskCount: 15,
    }));
    const first = calculateCriterionState(criterionTarget, rows);
    expect(first).toMatchObject({ scoreCS: 40, level: 'LEVEL_2' });
    expect(
      calculateCriterionState(criterionTarget, [rows[0], rows[2], rows[1]]),
    ).toEqual(first);
  });

  it.each(['49', '52'])(
    'does not create an automated state for CS %s at age 3–4',
    (criterionCode) => {
      expect(
        calculateCriterionState(
          { ...criterionTarget, criterionCode },
          evidence,
        ),
      ).toBeNull();
    },
  );
});

describe('calculateSkillState', () => {
  it('returns LEVEL_0 when one in-scope criterion is LEVEL_0', () => {
    expect(
      calculateSkillState({ ...target, skillCode: '15' }, [
        criterionState('42'),
        criterionState('43'),
        criterionState('44', { level: 'LEVEL_0', scoreCS: null }),
      ]),
    ).toMatchObject({
      ruleVersion: 'ss-score-v2',
      scopeVersion: 'cognitive-games-v3',
      scoreSS: null,
      level: 'LEVEL_0',
      criterionCount: 2,
      insufficientEvidenceReasons: ['thiếu bằng chứng cho chỉ số 44'],
    });
  });

  it.each(['4-5', '5-6'] as const)(
    'requires CS 49 for age %s but excludes it at age 3–4',
    (ageGroup) => {
      const four = ['45', '46', '47', '48'].map((code) => criterionState(code));
      const unscored49 = criterionState('49', {
        scoreCS: null,
        level: 'LEVEL_0',
      });
      expect(
        calculateSkillState({ ...target, skillCode: '16' }, [
          ...four,
          unscored49,
        ]),
      ).toMatchObject({
        scoreSS: 75,
        criterionCount: 4,
      });
      const older = four.map((state) => ({ ...state, ageGroup }));
      expect(
        calculateSkillState({ ...target, ageGroup, skillCode: '16' }, older),
      ).toMatchObject({
        scoreSS: null,
        insufficientEvidenceReasons: ['thiếu bằng chứng cho chỉ số 49'],
      });
      const scored49 = criterionState('49', {
        ageGroup,
        scoreCS: 100,
        level: 'LEVEL_4',
      });
      expect(
        calculateSkillState({ ...target, ageGroup, skillCode: '16' }, [
          ...older,
          scored49,
        ]),
      ).toMatchObject({
        scoreSS: 80,
        criterionCount: 5,
      });
    },
  );

  it('uses only the classification part of CS 51 for standard 17 (CS 50 is out of scope)', () => {
    expect(
      calculateSkillState({ ...target, skillCode: '17' }, [
        criterionState('50', { scoreCS: 10 }),
        criterionState('51', { scoreCS: 60, windowEnd: '2026-12-25' }),
        criterionState('52', { level: 'LEVEL_0', scoreCS: null }),
      ]),
    ).toMatchObject({
      scoreSS: 60,
      criterionCount: 1,
      windowEnd: '2026-12-25',
    });
  });

  it('takes the latest matching snapshot even when it has lost sufficient evidence', () => {
    const older = criterionState('44', {
      computedAt: new Date('2026-11-28T10:00:00Z'),
    });
    const current = criterionState('44', { scoreCS: null, level: 'LEVEL_0' });
    const incompatible = [
      criterionState('44', { ruleVersion: 'cs-score-v0' }),
      criterionState('44', { scopeVersion: 'different-scope' }),
      criterionState('44', { ageGroup: '5-6' }),
      criterionState('44', { computedAt: new Date('2026-11-30T00:00:00Z') }),
    ];
    const remaining = [
      criterionState('42'),
      criterionState('43'),
      ...incompatible,
    ];
    expect(
      calculateSkillState({ ...target, skillCode: '15' }, [
        current,
        older,
        ...remaining,
      ])?.level,
    ).toBe('LEVEL_0');
    expect(
      calculateSkillState({ ...target, skillCode: '15' }, remaining)?.level,
    ).toBe('LEVEL_0');
  });

  it('accepts evidence through its local expiry day and rejects it on the next day', () => {
    const states = [
      criterionState('42'),
      criterionState('43'),
      criterionState('44', { windowEnd: '2026-11-29' }),
    ];
    const boundary = {
      ...target,
      skillCode: '15',
      computedAt: new Date('2026-11-29T16:59:59.999Z'),
    };
    expect(calculateSkillState(boundary, states)).toMatchObject({
      scoreSS: 75,
      windowEnd: '2026-11-29',
    });
    const nextDay = {
      ...boundary,
      computedAt: new Date('2026-11-29T17:00:00Z'),
    };
    expect(calculateSkillState(nextDay, states)).toMatchObject({
      scoreSS: null,
      level: 'LEVEL_0',
      insufficientEvidenceReasons: ['hết cửa sổ bằng chứng cho chỉ số 44'],
    });
  });

  it('does not create an automated state for standard 18', () => {
    expect(calculateSkillState({ ...target, skillCode: '18' }, [])).toBeNull();
  });
});

describe('calculateChildDevelopmentProfile', () => {
  const skills = [
    skillState('15', { scoreSS: 82.66667 }),
    skillState('16', { scoreSS: 77.44444, windowEnd: '2026-12-27' }),
    skillState('17', { scoreSS: 82.5 }),
  ];

  it('weights standards 15–17 equally and ignores standard 18', () => {
    const profile = calculateChildDevelopmentProfile(target, skills);
    expect(profile).toMatchObject({
      ...target,
      scoreCDP: (82.66667 + 77.44444 + 82.5) / 3,
      level: 'LEVEL_3',
      ruleVersion: 'cdp-score-v2',
      scopeVersion: 'cognitive-games-v3',
      windowEnd: '2026-12-27',
    });
    expect(
      calculateChildDevelopmentProfile(target, [
        ...skills,
        skillState('18', { scoreSS: 0 }),
      ]),
    ).toEqual(profile);
  });

  it.each([
    ['missing', undefined, 'thiếu bằng chứng cho chuẩn 17'],
    [
      'another age group',
      skillState('17', { ageGroup: '5-6' }),
      'thiếu bằng chứng cho chuẩn 17',
    ],
    [
      'another rule version',
      skillState('17', { ruleVersion: 'ss-score-v0' }),
      'thiếu bằng chứng cho chuẩn 17',
    ],
    [
      'LEVEL_0',
      skillState('17', { level: 'LEVEL_0', scoreSS: null }),
      'thiếu bằng chứng cho chuẩn 17',
    ],
    [
      'expired',
      skillState('17', { windowEnd: '2026-11-28' }),
      'hết cửa sổ bằng chứng cho chuẩn 17',
    ],
  ] as const)(
    'returns LEVEL_0 when a required standard is %s',
    (_label, state, reason) => {
      expect(
        calculateChildDevelopmentProfile(target, [
          ...skills.slice(0, 2),
          ...(state ? [state] : []),
        ]),
      ).toMatchObject({
        scoreCDP: null,
        level: 'LEVEL_0',
        insufficientEvidenceReasons: [reason],
      });
    },
  );
});

describe('levelForScore', () => {
  it.each([
    [null, 'LEVEL_0'],
    [0, 'LEVEL_1'],
    [39.999, 'LEVEL_1'],
    [40, 'LEVEL_2'],
    [59.999, 'LEVEL_2'],
    [60, 'LEVEL_3'],
    [84.999, 'LEVEL_3'],
    [85, 'LEVEL_4'],
    [100, 'LEVEL_4'],
  ] as const)('maps %s to %s (40/60/85 thresholds)', (score, level) => {
    expect(levelForScore(score)).toBe(level);
  });
});
