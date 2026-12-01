import { randomUUID } from 'node:crypto';
import { applyGameAction, createInitialState } from '@lumikids/shared';
import type { GameInteraction } from '@lumikids/shared';
import { composeSpatialPosition } from '../../game-generation/spatial-position-composition.js';
import {
  spatialRows,
  spatialOptions,
} from '../../../../test/spatial.fixtures.js';
import { evaluateCriterion } from './criterion-evaluation.js';
import { computeSessionPerformance } from './session-performance.js';
import { appendInteractions, replaySession } from './session-replay.js';
import {
  toEventData,
  toInteraction,
} from '../infrastructure/prisma-play-session.repository.js';

describe('spatial position replay and CS 47 scoring', () => {
  const content = composeSpatialPosition(spatialOptions, spatialRows);
  let state = createInitialState(content);
  const events = (['BEHIND', 'FRONT', 'INSIDE'] as const).map(
    (zoneId, index) => {
      const step = applyGameAction(
        content,
        state,
        {
          actionType: 'CONFIRM_SPATIAL_POSITION',
          sourceId: index < 2 ? 'q1' : 'q2',
          zoneId,
        },
        { eventId: randomUUID(), timestamp: '2026-12-01T09:00:00.000Z' },
      );
      if (!step.interaction) throw new Error('Invalid fixture action');
      state = step.state;
      return step.interaction;
    },
  );
  it('scores N by questions, counts retry separately and keeps the CE formula', () => {
    const performance = computeSessionPerformance({
      content,
      events,
      criterionCode: '47',
      startedAt: new Date('2026-12-01T09:00:00Z'),
      endedAt: new Date('2026-12-01T09:01:00Z'),
    });
    expect(performance.criterionCode).toBe('47');
    expect(performance.criterionPerformance).toMatchObject({
      totalScoredItems: 2,
      firstAttemptCorrectCount: 1,
      retryCorrectCount: 1,
      hintCount: 0,
    });
    expect(evaluateCriterion(performance)?.score).toBe(75);
  });
  it('replays and rejects forged results or a changed zoneId on a reused eventId', () => {
    expect(replaySession(content, events).completed).toBe(true);
    expect(() =>
      replaySession(content, [
        { ...events[0], result: 'CORRECT' } as GameInteraction,
      ]),
    ).toThrow();
    expect(
      appendInteractions({
        content,
        status: 'IN_PROGRESS',
        existing: [events[0]],
        incoming: [events[0]],
      }).duplicates,
    ).toBe(1);
    expect(() =>
      appendInteractions({
        content,
        status: 'IN_PROGRESS',
        existing: [events[0]],
        incoming: [{ ...events[0], zoneId: 'LEFT' } as GameInteraction],
      }),
    ).toThrow();
  });
  it('round-trips the selected zone through the stored actionData', () => {
    const row = toEventData(randomUUID(), events[0]);
    expect(row.actionData).toEqual({ sourceId: 'q1', zoneId: 'BEHIND' });
    expect(
      toInteraction({
        ...row,
        id: randomUUID(),
        createdAt: new Date(),
      } as never),
    ).toEqual(events[0]);
  });
});
