import { randomUUID } from 'node:crypto';
import { applyGameAction, createInitialState, gameContentSchema } from '@lumikids/shared';
import type { GameAction, GameContent, GameInteraction } from '@lumikids/shared';
import { evaluateCriterion } from './criterion-evaluation.js';
import { computeSessionPerformance } from './session-performance.js';
import { GameplayRuleError, appendInteractions, replaySession } from './session-replay.js';
import { toEventData, toInteraction } from '../infrastructure/prisma-play-session.repository.js';

const content = gameContentSchema.parse({
  schemaVersion: 1,
  gameType: 'CLOCK_TIME',
  instruction: 'Bé hãy quay kim giờ và kim phút cho đúng giờ rồi bấm xác nhận nhé!',
  questions: [
    { id: 'q1', hour: 3, minute: 0, start: { hour: 7, minute: 20 }, instruction: 'Bé hãy quay kim để đồng hồ chỉ ba giờ đúng nhé!' },
    { id: 'q2', hour: 8, minute: 30, start: { hour: 1, minute: 40 }, instruction: 'Bé hãy quay kim để đồng hồ chỉ tám giờ ba mươi phút nhé!' },
  ],
  completionRule: 'ALL_QUESTIONS_COMPLETED',
}) as GameContent;

const set = (sourceId: string, hour: number, minute: number, adjustmentCount = 3): GameAction => ({
  actionType: 'SET_CLOCK',
  sourceId,
  hands: { hour, minute },
  adjustmentCount,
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

describe('CLOCK_TIME session', () => {
  // q1: hands swapped first (wrong), then right; q2 right first.
  const events = play([set('q1', 0, 15), set('q1', 3, 0, 6), set('q2', 8, 30)]);

  it('scores one item per question with the unchanged formula', () => {
    const performance = computeSessionPerformance({
      content,
      events,
      criterionCode: '49',
      startedAt: new Date('2026-12-01T09:00:00Z'),
      endedAt: new Date('2026-12-01T09:03:00Z'),
    });
    expect(performance.criterionPerformance).toMatchObject({
      totalScoredItems: 2,
      firstAttemptCorrectCount: 1,
      retryCorrectCount: 1,
      hintCount: 0,
      attemptCount: 3,
    });
    // (1 + 0.5) / 2 × 100
    expect(evaluateCriterion(performance)?.score).toBe(75);
  });

  it('replays confirmations on the server and rejects a client-claimed result', () => {
    expect(replaySession(content, events).completed).toBe(true);
    const forged = { ...events[0], result: 'CORRECT' } as GameInteraction;
    expect(() => replaySession(content, [forged])).toThrow(GameplayRuleError);
  });

  it('stores the hands and reads them back unchanged', () => {
    const row = toEventData(randomUUID(), events[1]);
    expect(row.actionData).toEqual({ sourceId: 'q1', hands: { hour: 3, minute: 0 }, adjustmentCount: 6 });
    const restored = toInteraction({
      ...row,
      id: randomUUID(),
      createdAt: new Date(),
      clientTimestamp: new Date(events[1].timestamp),
    } as never);
    expect(restored).toEqual(events[1]);
  });

  it('treats a resent confirmation as a duplicate only when the hands are identical', () => {
    const appended = appendInteractions({ content, status: 'IN_PROGRESS', existing: events.slice(0, 1), incoming: events.slice(0, 2) });
    expect(appended).toMatchObject({ duplicates: 1 });
    const moved = { ...events[0], hands: { hour: 0, minute: 20 } } as GameInteraction;
    expect(() =>
      appendInteractions({ content, status: 'IN_PROGRESS', existing: events.slice(0, 1), incoming: [moved] }),
    ).toThrow(GameplayRuleError);
  });
});
