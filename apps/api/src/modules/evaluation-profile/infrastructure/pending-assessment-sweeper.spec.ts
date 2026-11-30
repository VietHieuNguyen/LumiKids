import type { PrismaService } from '../../../prisma/prisma.service.js';
import { PendingAssessmentSweeper } from './pending-assessment-sweeper.js';
import type { PrismaAssessmentSnapshots } from './prisma-assessment-snapshots.js';

const config = { pendingSweepMs: 0, pendingGraceMs: 60_000, pendingBatchSize: 2 };
const now = new Date('2026-11-30T10:00:00Z');

function fixture() {
  const findMany = vi
    .fn()
    .mockResolvedValue([{ sessionId: 'a' }, { sessionId: 'b' }]);
  const refresh = vi.fn().mockResolvedValue(undefined);
  const refreshExpired = vi.fn().mockResolvedValue(0);
  const sweeper = new PendingAssessmentSweeper(
    { playSession: { findMany } } as unknown as PrismaService,
    {
      refreshCompletedSession: refresh,
      refreshExpired,
    } as unknown as PrismaAssessmentSnapshots,
    config,
  );
  return { findMany, refresh, refreshExpired, sweeper };
}

describe('Pending assessment sweeper', () => {
  it('retries completed sessions still marked pending after the grace period', async () => {
    const { findMany, refresh, sweeper } = fixture();
    await expect(sweeper.sweep(now)).resolves.toBe(2);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: 'COMPLETED',
          endedAt: { lt: new Date('2026-11-30T09:59:00Z') },
          performance: { path: ['assessmentProfilePending'], equals: true },
        },
        take: 2,
      }),
    );
    expect(refresh.mock.calls).toEqual([['a'], ['b']]);
  });

  it('keeps going after one refresh fails and never throws', async () => {
    const { refresh, sweeper } = fixture();
    refresh.mockRejectedValueOnce(new Error('lock timeout'));
    await expect(sweeper.sweep(now)).resolves.toBe(1);
    expect(refresh).toHaveBeenCalledTimes(2);
  });

  it('then refreshes snapshots whose evidence window has moved on, even if pending work failed', async () => {
    const { findMany, refreshExpired, sweeper } = fixture();
    findMany.mockRejectedValueOnce(new Error('db down'));
    refreshExpired.mockResolvedValueOnce(3);
    await expect(sweeper.sweep(now)).resolves.toBe(3);
    expect(refreshExpired).toHaveBeenCalledWith(now, 2);
  });

  it('does not start a timer when the interval is 0', () => {
    const { sweeper } = fixture();
    const spy = vi.spyOn(globalThis, 'setInterval');
    sweeper.onModuleInit();
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });
});
