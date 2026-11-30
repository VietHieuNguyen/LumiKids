import { gameInteractionSchema } from '@lumikids/shared';
import type { Prisma } from '../../../generated/prisma/client.js';
import {
  toEventData,
  toInteraction,
} from './prisma-play-session.repository.js';

const base = {
  schemaVersion: 1,
  eventId: '00000000-0000-4000-8000-000000000001',
  timestamp: '2026-11-30T09:00:00.000Z',
  attemptIndex: 1,
  actionType: 'CONFIRM_MEASUREMENT',
  sourceId: 'length',
  selectedAnswer: 6,
  adjustmentCount: 4,
  result: 'INCORRECT',
} as const;

function roundTrip(event: unknown) {
  const parsed = gameInteractionSchema.parse(event);
  const data = toEventData('session', parsed);
  return toInteraction({
    ...data,
    sessionId: 'session',
    result: data.result ?? null,
    receivedAt: new Date(),
    actionData: data.actionData as Prisma.JsonValue,
  } as Parameters<typeof toInteraction>[0]);
}

describe('CONFIRM_MEASUREMENT persistence', () => {
  it('stores and restores the blocks, choice and adjustments of a length stage', () => {
    const event = {
      ...base,
      blocks: [
        { along: 0.1, across: -0.2 },
        { along: 1.05, across: 0 },
      ],
    };
    expect(roundTrip(event)).toEqual(gameInteractionSchema.parse(event));
  });

  it('stores and restores the pours of a capacity stage', () => {
    const event = {
      ...base,
      sourceId: 'capacity',
      pours: { pouredCups: 5, overflowCount: 2, resetCount: 1 },
    };
    expect(roundTrip(event)).toEqual(gameInteractionSchema.parse(event));
  });
});
