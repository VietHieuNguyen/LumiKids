import { randomUUID } from 'node:crypto';
import { applyGameAction, createInitialState, gameContentSchema } from '@lumikids/shared';
import type { GameAction, GameContent, GameInteraction } from '@lumikids/shared';
import { evaluateCriterion } from './criterion-evaluation.js';
import { computeSessionPerformance } from './session-performance.js';
import { GameplayRuleError, appendInteractions, replaySession } from './session-replay.js';
import { toEventData, toInteraction } from '../infrastructure/prisma-play-session.repository.js';

const [water, read, soccer] = [randomUUID(), randomUUID(), randomUUID()];
const content = gameContentSchema.parse({
  schemaVersion: 1,
  gameType: 'TIME_SEQUENCE',
  instruction: 'Bé hãy lắng nghe rồi đặt các thẻ vào đúng chỗ nhé!',
  stages: [
    {
      id: 's1',
      mode: 'WEEK_TRAIN',
      missingDays: ['WEDNESDAY', 'FRIDAY'],
      cards: ['MONDAY', 'FRIDAY', 'SUNDAY', 'WEDNESDAY', 'TUESDAY'],
      instruction: 'Bé hãy tìm Thứ Tư và Thứ Sáu để hoàn thành chuyến tàu nhé!',
    },
    {
      id: 's2',
      mode: 'DAILY_TIMELINE',
      cards: [
        { id: 's2-a', assetId: read },
        { id: 's2-b', assetId: soccer },
        { id: 's2-c', assetId: water },
      ],
      answer: { YESTERDAY: 's2-c', TODAY: 's2-a', TOMORROW: 's2-b' },
      instruction: 'Hôm qua bé tưới cây, hôm nay bé đọc sách, ngày mai bé sẽ đá bóng. Bé hãy xếp tranh vào đúng ngày nhé!',
    },
  ],
  completionRule: 'ALL_QUESTIONS_COMPLETED',
}) as GameContent;

const confirm = (sourceId: string, pairs: [string, string][]): GameAction => ({
  actionType: 'CONFIRM_TIME_SEQUENCE',
  sourceId,
  placements: pairs.map(([slotId, cardId]) => ({ slotId, cardId })),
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

describe('TIME_SEQUENCE session', () => {
  // s1: days swapped first (wrong), then right; s2 right first.
  const events = play([
    confirm('s1', [['WEDNESDAY', 'FRIDAY'], ['FRIDAY', 'WEDNESDAY']]),
    confirm('s1', [['WEDNESDAY', 'WEDNESDAY'], ['FRIDAY', 'FRIDAY']]),
    confirm('s2', [['YESTERDAY', 's2-c'], ['TODAY', 's2-a'], ['TOMORROW', 's2-b']]),
  ]);

  it('scores one item per stage with the unchanged formula and splits results by stage kind', () => {
    const performance = computeSessionPerformance({
      content,
      events,
      criterionCode: '48',
      startedAt: new Date('2026-12-01T09:00:00Z'),
      endedAt: new Date('2026-12-01T09:04:00Z'),
    });
    expect(performance.criterionPerformance).toMatchObject({
      totalScoredItems: 2,
      firstAttemptCorrectCount: 1,
      retryCorrectCount: 1,
      hintCount: 0,
      attemptCount: 3,
    });
    expect(performance.timeSequenceModes).toEqual([
      { mode: 'WEEK_TRAIN', total: 1, firstTry: 0, retried: 1, unfinished: 0 },
      { mode: 'DAILY_TIMELINE', total: 1, firstTry: 1, retried: 0, unfinished: 0 },
    ]);
    // (1 + 0.5) / 2 × 100
    expect(evaluateCriterion(performance)?.score).toBe(75);
  });

  it('replays confirmations on the server and rejects a client-claimed result', () => {
    expect(replaySession(content, events).completed).toBe(true);
    const forged = { ...events[0], result: 'CORRECT' } as GameInteraction;
    expect(() => replaySession(content, [forged])).toThrow(GameplayRuleError);
  });

  it('stores the board and reads it back unchanged', () => {
    const row = toEventData(randomUUID(), events[2]);
    expect(row.actionData).toEqual({
      sourceId: 's2',
      placements: [
        { slotId: 'YESTERDAY', cardId: 's2-c' },
        { slotId: 'TODAY', cardId: 's2-a' },
        { slotId: 'TOMORROW', cardId: 's2-b' },
      ],
    });
    const restored = toInteraction({
      ...row,
      id: randomUUID(),
      createdAt: new Date(),
      clientTimestamp: new Date(events[2].timestamp),
    } as never);
    expect(restored).toEqual(events[2]);
  });

  it('treats a resent confirmation as a duplicate only when the board is identical', () => {
    const appended = appendInteractions({ content, status: 'IN_PROGRESS', existing: events.slice(0, 1), incoming: events.slice(0, 2) });
    expect(appended).toMatchObject({ duplicates: 1 });
    const moved = {
      ...events[0],
      placements: [
        { slotId: 'WEDNESDAY', cardId: 'WEDNESDAY' },
        { slotId: 'FRIDAY', cardId: 'FRIDAY' },
      ],
    } as GameInteraction;
    expect(() =>
      appendInteractions({ content, status: 'IN_PROGRESS', existing: events.slice(0, 1), incoming: [moved] }),
    ).toThrow(GameplayRuleError);
  });
});
