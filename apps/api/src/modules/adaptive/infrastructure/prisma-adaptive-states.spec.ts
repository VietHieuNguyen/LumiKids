import type { Prisma } from '../../../generated/prisma/client.js';
import { PrismaAdaptiveStates } from './prisma-adaptive-states.js';

const at = new Date('2026-11-30T10:00:00Z');
const scope = { childId: 'child', ageGroup: '5-6' };
const row = (sessionId: string, hoursAgo: number, score: number) => ({
  sessionId,
  difficulty: 'EASY',
  endedAt: new Date(+at - hoursAgo * 3_600_000),
  evaluation: { criterionCode: '46', score },
});

function fixture(stored: unknown[] = []) {
  const tx = {
    playSession: {
      findMany: vi
        .fn()
        .mockResolvedValue([row('a', 30, 90), row('b', 20, 90), row('c', 10, 90)]),
    },
    adaptiveState: {
      findMany: vi.fn().mockResolvedValue(stored),
      create: vi.fn().mockResolvedValue({}),
    },
  };
  return { tx, states: new PrismaAdaptiveStates() };
}

describe('PrismaAdaptiveStates', () => {
  it('reads only valid server-scored evidence of the scope and contexts', async () => {
    const { tx, states } = fixture();
    await states.evidence(
      tx as unknown as Prisma.TransactionClient,
      scope,
      ['46'],
      ['SCHOOL'],
      at,
    );
    expect(tx.playSession.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          childId: 'child',
          ageGroup: '5-6',
          status: 'COMPLETED',
          context: { in: ['SCHOOL'] },
          evaluation: expect.objectContaining({
            ruleVersion: { in: ['ce-score-v2', 'ce-score-v3'] },
            minimumItemsMet: true,
            NOT: { level: 'LEVEL_0' },
          }),
        }),
      }),
    );
  });

  it('writes a snapshot for a new state and nothing when the stored one is equal', async () => {
    const first = fixture();
    await expect(
      first.states.refresh(
        first.tx as unknown as Prisma.TransactionClient,
        scope,
        ['46', '47'],
        at,
      ),
    ).resolves.toBe(2);
    const created = first.tx.adaptiveState.create.mock.calls.map(
      (call) => (call[0] as { data: Record<string, unknown> }).data,
    );
    expect(created).toMatchObject([
      { ...scope, criterionCode: '46', targetDifficulty: 'MEDIUM', decision: 'RAISE' },
      { ...scope, criterionCode: '47', targetDifficulty: 'EASY', decision: 'INITIAL' },
    ]);

    const again = fixture(
      created.map((data) => ({ ...data, computedAt: at })),
    );
    await expect(
      again.states.refresh(
        again.tx as unknown as Prisma.TransactionClient,
        scope,
        ['46', '47'],
        at,
      ),
    ).resolves.toBe(0);
    expect(again.tx.adaptiveState.create).not.toHaveBeenCalled();
  });
});
