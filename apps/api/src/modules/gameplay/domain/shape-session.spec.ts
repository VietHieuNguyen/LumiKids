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
import { GameplayRuleError, replaySession } from './session-replay.js';
import { toEventData, toInteraction } from '../infrastructure/prisma-play-session.repository.js';

const [clock, ball, can, circle, square, sphere, cube, triangle, cylinder] = Array.from({ length: 9 }, () => randomUUID());
const question = (
  id: string,
  questionMode: 'FLAT_SHAPE' | 'SOLID_SHAPE',
  objectAssetId: string,
  right: [string, string],
  wrong: [string, string],
  other: [string, string],
) => ({
  id,
  questionMode,
  objectAssetId,
  options: [
    { id: `${id}-a`, shape: right[0], assetId: right[1] },
    { id: `${id}-b`, shape: wrong[0], assetId: wrong[1] },
    { id: `${id}-c`, shape: other[0], assetId: other[1] },
  ],
  correctOptionId: `${id}-a`,
  instruction: 'Bé hãy chọn hình giống với đồ vật nhé!',
});
const content = gameContentSchema.parse({
  schemaVersion: 1,
  gameType: 'SHAPE_RECOGNITION',
  instruction: 'Bé hãy quan sát đồ vật rồi chạm vào hình giống với đồ vật đó nhé!',
  mode: 'MIXED',
  questions: [
    question('clock', 'FLAT_SHAPE', clock, ['CIRCLE', circle], ['SQUARE', square], ['TRIANGLE', triangle]),
    question('ball', 'SOLID_SHAPE', ball, ['SPHERE', sphere], ['CUBE', cube], ['CYLINDER', cylinder]),
    question('can', 'SOLID_SHAPE', can, ['CYLINDER', cylinder], ['SPHERE', sphere], ['CUBE', cube]),
  ],
  completionRule: 'ALL_QUESTIONS_COMPLETED',
}) as GameContent;

const pick = (sourceId: string, targetId: string): GameAction => ({
  actionType: 'SELECT_SHAPE',
  sourceId,
  targetId,
});
function play(actions: GameAction[]): GameInteraction[] {
  let state = createInitialState(content);
  return actions.map((action) => {
    const transition = applyGameAction(content, state, action, {
      eventId: randomUUID(),
      timestamp: '2026-12-01T09:00:00.000Z',
    });
    if (!transition.interaction) throw new Error('ignored action');
    state = transition.state;
    return transition.interaction;
  });
}

describe('SHAPE_RECOGNITION session', () => {
  // clock right first; ball wrong then right; can never answered.
  const events = play([
    pick('clock', 'clock-a'),
    pick('ball', 'ball-b'),
    pick('ball', 'ball-a'),
  ]);

  it('scores one item per question and reports each kind of question apart', () => {
    const performance = computeSessionPerformance({
      content,
      events,
      criterionCode: '45',
      startedAt: new Date('2026-12-01T09:00:00Z'),
      endedAt: new Date('2026-12-01T09:02:00Z'),
    });
    expect(performance.criterionPerformance).toMatchObject({
      totalScoredItems: 3,
      firstAttemptCorrectCount: 1,
      retryCorrectCount: 1,
      hintCount: 0,
      attemptCount: 3,
    });
    expect(performance.shapeAspects).toEqual(['PLANE', 'SOLID']);
    expect(performance.shapeModes).toEqual([
      { questionMode: 'FLAT_SHAPE', total: 1, firstTry: 1, retried: 0, unfinished: 0 },
      { questionMode: 'SOLID_SHAPE', total: 2, firstTry: 0, retried: 1, unfinished: 1 },
    ]);
    // (1 + 0.5) / 3 × 100 with the unchanged ScoreCE formula.
    expect(evaluateCriterion(performance)?.score).toBeCloseTo(50);
  });

  it('replays picks on the server and rejects a client-claimed result', () => {
    expect(replaySession(content, events).completed).toBe(false);
    const forged = { ...events[1], result: 'CORRECT' } as GameInteraction;
    expect(() => replaySession(content, [events[0], forged])).toThrow(GameplayRuleError);
  });

  it('stores and reads back the picked option', () => {
    const row = toEventData(randomUUID(), events[1]);
    expect(row.actionData).toEqual({ sourceId: 'ball', targetId: 'ball-b' });
    const restored = toInteraction({
      ...row,
      id: randomUUID(),
      createdAt: new Date(),
      clientTimestamp: new Date(events[1].timestamp),
    } as never);
    expect(restored).toEqual(events[1]);
  });
});
