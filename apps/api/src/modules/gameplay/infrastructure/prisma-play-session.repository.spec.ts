import { PrismaPlaySessionRepository } from './prisma-play-session.repository.js';

describe('Interaction event persistence', () => {
  it.each([0, 3])('computes durations and sequence across %i previous events', async (previous) => {
    const start = Date.parse('2026-01-01T00:00:00Z');
    const base = start + (previous ? 10000 : 0);
    const tx = {
      playSession: {
        updateMany: async () => ({ count: 1 }),
        findUniqueOrThrow: async () => ({
          startedAt: new Date(start),
          presence: 'ACTIVE',
          activeMs: 0,
          syncGapCount: 0,
        }),
        update: vi.fn(),
      },
      interactionEvent: {
        findFirst: vi.fn().mockResolvedValue({ clientTimestamp: new Date(base) }),
        createMany: vi.fn(),
      },
    };
    const repo = new PrismaPlaySessionRepository(
      { $transaction: (fn: (txArg: typeof tx) => unknown) => fn(tx) } as never,
      {} as never,
    );
    const accepted = [500, 500, 499, 499 + 2147483647, 499 + 2147483647 + 2147483648].map((ms, i) => ({
      eventId: 'e' + i,
      sourceId: 'q' + i,
      actionType: 'SET_CLOCK',
      hands: { hour: 3, minute: 0 },
      adjustmentCount: i,
      schemaVersion: 1,
      timestamp: new Date(base + ms).toISOString(),
      attemptIndex: previous + i + 1,
    }));
    await expect(
      repo.commitAppend({ sessionId: 's', expectedEventCount: previous, accepted } as never),
    ).resolves.toBe(true);
    expect(tx.interactionEvent.findFirst).toHaveBeenCalledTimes(previous ? 1 : 0);
    expect(tx.interactionEvent.createMany).toHaveBeenCalledWith({
      data: accepted.map((e, i) => ({
        eventId: e.eventId,
        sessionId: 's',
        eventType: 'SET_CLOCK',
        actionData: { sourceId: e.sourceId, hands: e.hands, adjustmentCount: i },
        result: null,
        schemaVersion: 1,
        clientTimestamp: new Date(e.timestamp),
        sequenceNo: previous + i + 1,
        attemptIndex: previous + i + 1,
        durationMs: [500, 0, null, 2147483647, null][i],
      })),
    });
  });
});
