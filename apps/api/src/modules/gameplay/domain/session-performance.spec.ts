import { randomUUID } from 'node:crypto';
import {
  applyGameAction,
  countingRound,
  practiceV1,
  buildPatternContent,
  createInitialState,
  gameContentSchema,
} from '@lumikids/shared';
import type {
  CriterionPerformance,
  GameAction,
  GameContent,
  GameInteraction,
  PatternSequence,
} from '@lumikids/shared';
import {
  CRITERION_SCORE_RULE_VERSION,
  CriterionPerformanceInvalidError,
  criterionScore,
  evaluateCriterion,
} from './criterion-evaluation.js';
import { replaySession } from './session-replay.js';
import { computeSessionPerformance } from './session-performance.js';

const asset = () => randomUUID();
const animals = ['cat', 'dog', 'cow', 'pig', 'duck', 'hen'];
const matching6 = gameContentSchema.parse({
  schemaVersion: 1,
  gameType: 'MATCHING',
  instruction: 'Ghép con vật với bóng',
  sourceItems: animals.map((id) => ({ id, assetId: asset() })),
  targetItems: animals.map((id) => ({ id: `${id}-shadow`, assetId: asset() })),
  pairs: animals.map((id) => ({ sourceId: id, targetId: `${id}-shadow` })),
  completionRule: 'ALL_PAIRS_CORRECT',
});
const counting = gameContentSchema.parse({
  schemaVersion: 1,
  gameType: 'COUNTING',
  instruction: 'Đếm hình',
  items: [{ id: 'a', assetId: asset() }],
  choices: [
    { id: 'one', value: 1 },
    { id: 'two', value: 2 },
  ],
  correctChoiceId: 'one',
  completionRule: 'CORRECT_CHOICE',
});
const classification = gameContentSchema.parse({
  schemaVersion: 2,
  gameType: 'CLASSIFICATION',
  instruction: 'Xếp con vật vào nơi sống',
  items: [
    { id: 'monkey', assetId: asset(), correctGroupIds: ['forest'] },
    { id: 'fish', assetId: asset(), correctGroupIds: ['sea'] },
  ],
  groups: [
    { id: 'forest', label: 'Rừng' },
    { id: 'sea', label: 'Biển' },
  ],
  completionRule: 'ALL_ITEMS_CLASSIFIED_CORRECTLY',
});

/** Runs actions through the shared engine so events carry server-equivalent results. */
function play(content: GameContent, actions: GameAction[]): GameInteraction[] {
  let state = createInitialState(content);
  return actions.map((action) => {
    const transition = applyGameAction(content, state, action, {
      eventId: randomUUID(),
      timestamp: '2026-11-17T08:00:00.000+07:00',
    });
    if (!transition.interaction) throw new Error('fixture action ignored');
    state = transition.state;
    return transition.interaction;
  });
}
const drop = (sourceId: string, target: string): GameAction => ({
  actionType: 'MATCH_DROP',
  sourceId,
  targetId: `${target}-shadow`,
});
const startedAt = new Date('2026-11-17T01:00:00.000Z');
const endedAt = new Date('2026-11-17T01:02:00.000Z');
const perf = (
  overrides: Partial<CriterionPerformance>,
): CriterionPerformance => ({
  totalScoredItems: 6,
  finalizedScoredItems: 6,
  firstAttemptCorrectCount: 0,
  retryCorrectCount: 0,
  hintCorrectCount: 0,
  hintCount: 0,
  attemptCount: 6,
  ...overrides,
});

describe('computeSessionPerformance', () => {
  it('classifies each matching pair once as F or R and counts every attempt', () => {
    const events = play(matching6, [
      drop('cat', 'cat'),
      drop('dog', 'cow'), // dog wrong
      drop('dog', 'dog'), // dog corrected → R
      drop('cow', 'cow'),
      drop('pig', 'duck'), // pig wrong
      drop('pig', 'hen'), // pig wrong again
      drop('pig', 'pig'), // pig corrected on the third answer → R₃ (counted once)
      drop('duck', 'duck'),
      drop('hen', 'hen'),
    ]);
    const result = computeSessionPerformance({
      content: matching6,
      events,
      criterionCode: '46',
      startedAt,
      endedAt,
    });
    expect(result).toEqual({
      totalItemCount: 6,
      finalizedItemCount: 6,
      attemptCount: 9,
      completionDurationSeconds: 120,
      criterionCode: '46',
      criterionPerformance: {
        totalScoredItems: 6,
        finalizedScoredItems: 6,
        firstAttemptCorrectCount: 4,
        retryCorrectCount: 2,
        secondAttemptCorrectCount: 1,
        thirdAttemptCorrectCount: 1,
        hintCorrectCount: 0,
        hintCount: 0,
        attemptCount: 9,
      },
    });
    // ce-score-v3: (4 + 0.5 × 1 + 0.25 × 1) / 6 × 100
    expect(criterionScore(result.criterionPerformance)).toBeCloseTo(79.1667, 4);
  });

  it('uses N from the content, not from items that received events', () => {
    const events = play(matching6, [drop('cat', 'cat'), drop('dog', 'cow')]);
    const result = computeSessionPerformance({
      content: matching6,
      events,
      criterionCode: '46',
      startedAt,
      endedAt: null,
    });
    expect(result.criterionPerformance).toEqual({
      totalScoredItems: 6,
      finalizedScoredItems: 1,
      firstAttemptCorrectCount: 1,
      retryCorrectCount: 0,
      secondAttemptCorrectCount: 0,
      thirdAttemptCorrectCount: 0,
      hintCorrectCount: 0,
      hintCount: 0,
      attemptCount: 2,
    });
    expect(result.completionDurationSeconds).toBeNull();
  });

  it.each([
    ['EASY', 3],
    ['MEDIUM', 4],
    ['HARD', 5],
  ] as const)('scores one %s counting session across %i different questions', (difficulty, size) => {
    const content = practiceV1(counting, difficulty);
    if (content.gameType !== 'COUNTING') throw Error('expected counting');
    const rounds = Array.from({ length: size }, (_, i) => countingRound(content, i));
    expect(new Set(rounds.map((r) => r.items.length)).size).toBe(size);
    const wrong = rounds[0].choices.find((c) => c.id !== rounds[0].correctChoiceId)!;
    const actions: GameAction[] = [{ actionType: 'SELECT_CHOICE', sourceId: wrong.id }];
    for (const [index, round] of rounds.entries()) {
      if (index === 1) actions.push({ actionType: 'REQUEST_HINT', sourceId: 'q1' });
      actions.push({ actionType: 'SELECT_CHOICE', sourceId: round.correctChoiceId });
    }
    const events = play(content, actions);
    expect(replaySession(content, events.slice(0, -1)).completed).toBe(false);
    expect(replaySession(content, events).completed).toBe(true);
    const performance = computeSessionPerformance({
      content,
      events,
      criterionCode: '50',
      startedAt,
      endedAt,
    });
    expect(performance.criterionPerformance).toMatchObject({
      totalScoredItems: size,
      firstAttemptCorrectCount: size - 2,
      retryCorrectCount: 1,
      hintCorrectCount: 1,
      attemptCount: size + 1,
    });
  });
  it('treats a counting game as one item', () => {
    const events = play(counting, [
      { actionType: 'SELECT_CHOICE', sourceId: 'two' },
      { actionType: 'SELECT_CHOICE', sourceId: 'one' },
    ]);
    const result = computeSessionPerformance({
      content: counting,
      events,
      criterionCode: '50',
      startedAt,
      endedAt,
    });
    expect(result.criterionPerformance).toMatchObject({
      totalScoredItems: 1,
      firstAttemptCorrectCount: 0,
      retryCorrectCount: 1,
      attemptCount: 2,
    });
    expect(criterionScore(result.criterionPerformance)).toBe(50);
  });

  it('attributes classification attempts to the dragged item', () => {
    const events = play(classification, [
      { actionType: 'CLASSIFY_DROP', sourceId: 'monkey', targetId: 'forest' },
      { actionType: 'CLASSIFY_DROP', sourceId: 'fish', targetId: 'forest' },
      { actionType: 'CLASSIFY_DROP', sourceId: 'fish', targetId: 'sea' },
    ]);
    const result = computeSessionPerformance({
      content: classification,
      events,
      criterionCode: '51',
      startedAt,
      endedAt,
    });
    expect(result.criterionPerformance).toMatchObject({
      totalScoredItems: 2,
      firstAttemptCorrectCount: 1,
      retryCorrectCount: 1,
    });
    expect(criterionScore(result.criterionPerformance)).toBe(75);
  });
});

describe('criterionScore', () => {
  it('CE-01: N=6, F=4, R=1, one unsolved item → 75', () => {
    expect(
      criterionScore(
        perf({ firstAttemptCorrectCount: 4, retryCorrectCount: 1, attemptCount: 8 }),
      ),
    ).toBe(75);
  });
  it('CE-02: a valid session with no correct item scores 0, not null', () => {
    expect(criterionScore(perf({ totalScoredItems: 5, finalizedScoredItems: 5 }))).toBe(0);
  });
  it('keeps full precision (rounding is a display concern)', () => {
    expect(
      criterionScore(perf({ firstAttemptCorrectCount: 5, retryCorrectCount: 1 })),
    ).toBe((5.5 / 6) * 100);
  });
  it('returns null when there is nothing to score', () => {
    expect(
      criterionScore(perf({ totalScoredItems: 0, finalizedScoredItems: 0 })),
    ).toBeNull();
  });
  it('rejects inconsistent counts', () => {
    expect(() =>
      criterionScore(perf({ firstAttemptCorrectCount: 5, retryCorrectCount: 2 })),
    ).toThrow(CriterionPerformanceInvalidError);
    expect(() =>
      criterionScore(perf({ finalizedScoredItems: 7 })),
    ).toThrow(CriterionPerformanceInvalidError);
    expect(() => criterionScore(perf({ retryCorrectCount: -1 }))).toThrow(
      CriterionPerformanceInvalidError,
    );
  });
});

describe('evaluateCriterion', () => {
  const session = (n: number, criterionCode: string | null = '46') => ({
    totalItemCount: n,
    finalizedItemCount: n,
    attemptCount: n,
    completionDurationSeconds: 30,
    criterionCode,
    criterionPerformance: perf({
      totalScoredItems: n,
      finalizedScoredItems: n,
      firstAttemptCorrectCount: n,
    }),
  });
  it('CE-03: a short session (N < 5) is valid evidence since 30/11/2026', () => {
    expect(evaluateCriterion(session(4))).toEqual({
      criterionCode: '46',
      score: 100,
      level: 'LEVEL_4',
      minimumItemsMet: true,
      ruleVersion: CRITERION_SCORE_RULE_VERSION,
    });
    expect(evaluateCriterion(session(1))).toMatchObject({
      minimumItemsMet: true,
      level: 'LEVEL_4',
    });
  });
  it('a version without scored items has no score and stays LEVEL_0', () => {
    expect(evaluateCriterion(session(0))).toMatchObject({
      score: null,
      minimumItemsMet: false,
      level: 'LEVEL_0',
    });
  });
  it('produces nothing when the version has no criterion', () => {
    expect(evaluateCriterion(session(5, null))).toBeNull();
  });
});

describe('retries by answer (ce-score-v3)', () => {
  it('weighs an item by the answer that was right: 1, 0.5, 0.25, then 0', () => {
    const events = play(matching6, [
      drop('cat', 'cat'), // F → 1
      drop('dog', 'cow'),
      drop('dog', 'dog'), // second answer → 0.5
      drop('cow', 'pig'),
      drop('cow', 'duck'),
      drop('cow', 'cow'), // third answer → 0.25
      drop('pig', 'duck'),
      drop('pig', 'hen'),
      drop('pig', 'hen'),
      drop('pig', 'pig'), // fourth answer → 0
      drop('duck', 'duck'),
      drop('hen', 'hen'),
    ]);
    const result = computeSessionPerformance({
      content: matching6,
      events,
      criterionCode: '51',
      startedAt,
      endedAt,
    });
    expect(result.criterionPerformance).toMatchObject({
      firstAttemptCorrectCount: 3,
      retryCorrectCount: 3,
      secondAttemptCorrectCount: 1,
      thirdAttemptCorrectCount: 1,
    });
    // (3 + 0.5 + 0.25 + 0) / 6 × 100
    expect(criterionScore(result.criterionPerformance)).toBeCloseTo(62.5, 10);
  });

  it('guessing through every one of seven options scores below the lowering threshold', () => {
    // One item, right only on the seventh answer: 0 instead of v2's 50.
    expect(
      criterionScore({
        totalScoredItems: 1,
        finalizedScoredItems: 1,
        firstAttemptCorrectCount: 0,
        retryCorrectCount: 1,
        secondAttemptCorrectCount: 0,
        thirdAttemptCorrectCount: 0,
        hintCorrectCount: 0,
        hintCount: 0,
        attemptCount: 7,
      }),
    ).toBe(0);
  });

  it('scores a performance without the split (before v3) as v2 did', () => {
    expect(
      criterionScore({
        totalScoredItems: 2,
        finalizedScoredItems: 2,
        firstAttemptCorrectCount: 1,
        retryCorrectCount: 1,
        hintCorrectCount: 0,
        hintCount: 0,
        attemptCount: 4,
      }),
    ).toBe(75);
  });

  it('rejects a split larger than R', () => {
    expect(() =>
      criterionScore({
        totalScoredItems: 2,
        finalizedScoredItems: 2,
        firstAttemptCorrectCount: 1,
        retryCorrectCount: 1,
        secondAttemptCorrectCount: 1,
        thirdAttemptCorrectCount: 1,
        hintCorrectCount: 0,
        hintCount: 0,
        attemptCount: 5,
      }),
    ).toThrow();
  });
});

describe('hints (ce-score-v2, unchanged in v3)', () => {
  const hint = (sourceId: string): GameAction => ({
    actionType: 'REQUEST_HINT',
    sourceId,
  });

  it('counts a pair solved after its hint as H, even if the first answer after it is right', () => {
    const events = play(matching6, [
      drop('cat', 'cat'), // F
      hint('dog'),
      drop('dog', 'dog'), // H
      drop('cow', 'pig'),
      hint('cow'),
      drop('cow', 'cow'), // wrong, then hint, then right → H
      drop('pig', 'duck'),
      drop('pig', 'pig'), // R
      drop('duck', 'duck'),
      drop('hen', 'hen'),
    ]);
    const result = computeSessionPerformance({
      content: matching6,
      events,
      criterionCode: '46',
      startedAt,
      endedAt,
    });
    expect(result.criterionPerformance).toEqual({
      totalScoredItems: 6,
      finalizedScoredItems: 6,
      firstAttemptCorrectCount: 3,
      retryCorrectCount: 1,
      secondAttemptCorrectCount: 1,
      thirdAttemptCorrectCount: 0,
      hintCorrectCount: 2,
      hintCount: 2,
      attemptCount: 8,
    });
    expect(result.attemptCount).toBe(8);
    // (3 + 0.5 × 1 + 0.25 × 2) / 6 × 100
    expect(criterionScore(result.criterionPerformance)).toBeCloseTo(66.6667, 4);
  });

  it('maps a counting hint (named by the correct choice) to the question', () => {
    const events = play(counting, [
      hint('one'),
      { actionType: 'SELECT_CHOICE', sourceId: 'one' },
    ]);
    const result = computeSessionPerformance({
      content: counting,
      events,
      criterionCode: '50',
      startedAt,
      endedAt,
    });
    expect(result.criterionPerformance).toMatchObject({
      hintCorrectCount: 1,
      firstAttemptCorrectCount: 0,
      hintCount: 1,
      attemptCount: 1,
    });
    expect(criterionScore(result.criterionPerformance)).toBe(25);
  });

  it('allows one hint per unsolved task only', () => {
    let state = createInitialState(classification);
    const id = { eventId: randomUUID(), timestamp: '2026-11-17T08:00:00.000+07:00' };
    state = applyGameAction(classification, state, hint('fish'), id).state;
    expect(
      applyGameAction(classification, state, hint('fish'), { ...id, eventId: randomUUID() }).interaction,
    ).toBeNull();
    state = applyGameAction(
      classification,
      state,
      { actionType: 'CLASSIFY_DROP', sourceId: 'monkey', targetId: 'forest' },
      { ...id, eventId: randomUUID() },
    ).state;
    // monkey is solved: no hint for it any more.
    expect(
      applyGameAction(classification, state, hint('monkey'), { ...id, eventId: randomUUID() }).interaction,
    ).toBeNull();
    expect(state.attemptCount).toBe(2);
  });

  it('rejects inconsistent hint counts', () => {
    expect(() =>
      criterionScore(perf({ firstAttemptCorrectCount: 5, hintCorrectCount: 2 })),
    ).toThrow(CriterionPerformanceInvalidError);
  });
});

describe('PATTERN scoring', () => {
  const pattern = buildPatternContent({
    items: ['a', 'b', 'c'].map((id) => ({ id, assetId: asset() })),
    rules: ['AB', 'ABC'],
    sequenceCount: 5,
    seed: 'scoring',
  });
  const [s1, s2, s3, s4, s5] = pattern.sequences;
  const fill = (sequence: PatternSequence, correct = true): GameAction => ({
    actionType: 'FILL_PATTERN',
    sourceId: sequence.id,
    targetId: correct
      ? sequence.correctItemId
      : sequence.choiceIds.find((id) => id !== sequence.correctItemId)!,
  });

  it('scores each sequence once as F, R or H', () => {
    const events = play(pattern, [
      fill(s1),
      fill(s2, false),
      fill(s2),
      { actionType: 'REQUEST_HINT', sourceId: s3.id },
      fill(s3),
      fill(s4),
      fill(s5),
    ]);
    const result = computeSessionPerformance({
      content: pattern,
      events,
      criterionCode: '46',
      startedAt,
      endedAt,
    });
    expect(result.totalItemCount).toBe(5);
    expect(result.criterionPerformance).toMatchObject({
      totalScoredItems: 5,
      finalizedScoredItems: 5,
      firstAttemptCorrectCount: 3,
      retryCorrectCount: 1,
      hintCorrectCount: 1,
    });
    // (3 + 0.5 + 0.25) / 5 × 100
    expect(criterionScore(result.criterionPerformance!)).toBeCloseTo(75, 6);
  });
});

describe('sequential quantity practice', () => {
  it('scores three baskets as one session and rejects out-of-order confirmations', async () => {
    const { practiceV2, practiceV1 } = await import('@lumikids/shared');
    const assetId = asset();
    const original = gameContentSchema.parse({
      schemaVersion: 1, gameType: 'QUANTITY', mode: 'MERGE', instruction: 'Con gom hai quả.',
      items: [{id:'a',assetId},{id:'b',assetId}],
      baskets: [{id:'one',label:'Giỏ',requirements:[{assetId,count:2}]}],
      completionRule: 'ALL_BASKETS_FILLED',
    });
    const content = practiceV2(original, 'EASY');
    if (content.gameType !== 'QUANTITY') throw Error('expected quantity');
    const actions = content.baskets.map(b=>({
      actionType: 'CONFIRM_QUANTITY_BASKET' as const,sourceId:b.id,
      itemIds:content.items.slice(0,b.requirements[0].count).map(i=>i.id),
    }));
    const events = play(content, actions);
    expect(replaySession(content, events.slice(0,2)).completed).toBe(false);
    expect(replaySession(content, events).completed).toBe(true);
    expect(replaySession(practiceV1(original,'EASY'),events.slice(0,1)).completed).toBe(true);
    expect(()=>replaySession(content,[{...events[1],attemptIndex:1}])).toThrow();
    expect(computeSessionPerformance({content,events,criterionCode:null,startedAt,endedAt}).criterionPerformance)
      .toMatchObject({totalScoredItems:3,firstAttemptCorrectCount:3});
  });
});
