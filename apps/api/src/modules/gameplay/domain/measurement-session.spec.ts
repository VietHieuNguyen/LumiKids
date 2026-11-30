import { randomUUID } from 'node:crypto';
import {
  applyGameAction,
  createInitialState,
  gameContentSchema,
} from '@lumikids/shared';
import type {
  GameAction,
  GameContent,
  GameInteraction,
} from '@lumikids/shared';
import { evaluateCriterion } from './criterion-evaluation.js';
import { computeSessionPerformance } from './session-performance.js';
import {
  GameplayRuleError,
  appendInteractions,
  replaySession,
} from './session-replay.js';

const content = gameContentSchema.parse({
  schemaVersion: 1,
  gameType: 'NON_STANDARD_MEASUREMENT',
  instruction: 'Bé hãy đo rồi chọn kết quả nhé!',
  difficulty: 'MEDIUM',
  unitAssetId: randomUUID(),
  stages: [
    {
      id: 'length',
      kind: 'HORIZONTAL_LENGTH',
      instruction: 'Bé hãy đo chiều dài xe tải nhé!',
      objectAssetId: randomUUID(),
      units: 6,
      options: [5, 6, 7],
    },
    {
      id: 'capacity',
      kind: 'CAPACITY',
      instruction: 'Bé hãy rót nước vào bình nhé!',
      containerAssetId: randomUUID(),
      cupAssetId: randomUUID(),
      capacityCups: 5,
      options: [4, 5, 6],
    },
  ],
  completionRule: 'ALL_QUESTIONS_COMPLETED',
}) as GameContent;

const blocks = (count: number, step = 1) =>
  Array.from({ length: count }, (_, i) => ({ along: i * step, across: 0 }));
const pours = (pouredCups: number, overflowCount = 0) => ({
  pouredCups,
  overflowCount,
  resetCount: 0,
});

function play(actions: GameAction[]): GameInteraction[] {
  let state = createInitialState(content);
  const events: GameInteraction[] = [];
  for (const action of actions) {
    const transition = applyGameAction(content, state, action, {
      eventId: randomUUID(),
      timestamp: '2026-11-30T09:00:00.000Z',
    });
    if (!transition.interaction) throw new Error('ignored action');
    events.push(transition.interaction);
    state = transition.state;
  }
  return events;
}
const confirm = (
  sourceId: string,
  selectedAnswer: number,
  extra: Partial<GameAction>,
  adjustmentCount = 3,
) =>
  ({
    actionType: 'CONFIRM_MEASUREMENT',
    sourceId,
    selectedAnswer,
    adjustmentCount,
    ...extra,
  }) as GameAction;

describe('NON_STANDARD_MEASUREMENT session', () => {
  const events = play([
    confirm('length', 6, { blocks: blocks(6, 1.6) }, 7), // gap: wrong measurement
    confirm('length', 6, { blocks: blocks(6) }, 2),
    confirm('capacity', 5, { pours: pours(5, 2) }, 9),
  ]);

  it('scores one item per stage and keeps each stage apart', () => {
    const performance = computeSessionPerformance({
      content,
      events,
      criterionCode: '44',
      startedAt: new Date('2026-11-30T09:00:00Z'),
      endedAt: new Date('2026-11-30T09:04:00Z'),
    });
    expect(performance.criterionPerformance).toMatchObject({
      totalScoredItems: 2,
      firstAttemptCorrectCount: 1,
      retryCorrectCount: 1,
      hintCount: 0,
      attemptCount: 3,
    });
    expect(performance.measuredAspects).toEqual(['LENGTH', 'CAPACITY']);
    expect(performance.measurementStages).toEqual([
      {
        stageId: 'length',
        kind: 'HORIZONTAL_LENGTH',
        attempts: 2,
        adjustmentCount: 9,
        overflowCount: 0,
        outcome: 'R',
        finalAnswer: 6,
      },
      {
        stageId: 'capacity',
        kind: 'CAPACITY',
        attempts: 1,
        adjustmentCount: 9,
        overflowCount: 2,
        outcome: 'F',
        finalAnswer: 5,
      },
    ]);
    // (1 + 0.5) / 2: the existing ScoreCE formula, now valid evidence with N = 2.
    expect(evaluateCriterion(performance)).toMatchObject({
      score: 75,
      minimumItemsMet: true,
      level: 'LEVEL_3',
    });
  });

  it('replays confirmations on the server and rejects a client-claimed result', () => {
    expect(replaySession(content, events).completed).toBe(true);
    const forged = { ...events[0], result: 'CORRECT' } as GameInteraction;
    expect(() => replaySession(content, [forged])).toThrow(GameplayRuleError);
  });

  it('treats a resent confirmation as a duplicate only when its measurement is identical', () => {
    const appended = appendInteractions({
      content,
      status: 'IN_PROGRESS',
      existing: events.slice(0, 1),
      incoming: events.slice(0, 2),
    });
    expect(appended).toMatchObject({ duplicates: 1 });
    expect(appended.accepted).toHaveLength(1);
    const changed = {
      ...events[0],
      blocks: blocks(6),
    } as GameInteraction;
    expect(() =>
      appendInteractions({
        content,
        status: 'IN_PROGRESS',
        existing: events.slice(0, 1),
        incoming: [changed],
      }),
    ).toThrow(GameplayRuleError);
  });
});
