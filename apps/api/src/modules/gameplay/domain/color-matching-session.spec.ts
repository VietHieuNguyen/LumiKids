import { randomUUID } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { applyGameAction, createInitialState } from '@lumikids/shared';
import type { GameAction, GameInteraction } from '@lumikids/shared';
import { composeMatchingColorGame } from '../../game-generation/matching-color-composition.js';
import { seededRandom } from '../../game-generation/measurement-composition.js';
import {
  toEventData,
  toInteraction,
} from '../infrastructure/prisma-play-session.repository.js';
import { appendInteractions } from './session-replay.js';
import { computeSessionPerformance } from './session-performance.js';

const content = composeMatchingColorGame(
  { colorAgeGroupId: 'AGE_3_4', difficulty: 'EASY' },
  seededRandom('session'),
);

/** Plays the actions the way the browser does and returns the recorded events. */
function play(actions: GameAction[]): GameInteraction[] {
  let state = createInitialState(content);
  return actions.map((action) => {
    const step = applyGameAction(content, state, action, {
      eventId: randomUUID(),
      timestamp: '2026-12-11T08:00:00.000Z',
    });
    state = step.state;
    if (!step.interaction) throw new Error('ignored action');
    return step.interaction;
  });
}
const solve = content.pairs.map((pair) => ({
  actionType: 'MATCH_DROP' as const,
  ...pair,
}));

describe('colour board session', () => {
  it('replays the lines after they were stored and read back', () => {
    const events = play([solve[0], ...solve]);
    const stored = events.map((event) =>
      toInteraction({
        ...toEventData(randomUUID(), event),
        clientTimestamp: new Date(event.timestamp),
      } as never),
    );
    expect(stored).toEqual(events);
    const result = appendInteractions({
      content,
      status: 'IN_PROGRESS',
      existing: stored.slice(0, 3),
      incoming: events,
    });
    expect(result).toMatchObject({ completed: true, duplicates: 3 });
  });

  it('refuses a line that was changed after it was drawn', () => {
    const [event] = play([solve[0]]);
    const forged = { ...event, path: [solve[0].path[0], solve[0].path.at(-1)] };
    expect(() =>
      appendInteractions({
        content,
        status: 'IN_PROGRESS',
        existing: [],
        incoming: [forged as GameInteraction],
      }),
    ).toThrow('INTERACTION_INVALID');
  });

  it('drawing a joined colour again never lowers its first-try score', () => {
    const performance = computeSessionPerformance({
      content,
      events: play([solve[0], ...solve]),
      criterionCode: '51',
      startedAt: new Date('2026-12-11T08:00:00Z'),
      endedAt: new Date('2026-12-11T08:01:00Z'),
    });
    expect(performance.criterionPerformance).toMatchObject({
      totalScoredItems: 5,
      firstAttemptCorrectCount: 5,
      retryCorrectCount: 0,
    });
  });
});
