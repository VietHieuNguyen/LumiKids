import { Logger } from '@nestjs/common';
import type { SessionPerformance } from '@lumikids/shared';
import type { PrismaService } from '../../../prisma/prisma.service.js';
import { PrismaPlaySessionRepository } from '../../gameplay/infrastructure/prisma-play-session.repository.js';
import type { PrismaAdaptiveStates } from '../../adaptive/infrastructure/prisma-adaptive-states.js';
import { PrismaAssessmentSnapshots } from './prisma-assessment-snapshots.js';

const time = new Date('2026-11-29T10:00:00.000Z');
const source = {
  childId: 'child',
  ageGroup: '5-6',
  context: 'SCHOOL',
  difficulty: 'EASY',
  endedAt: time,
  status: 'COMPLETED',
  evaluation: { criterionCode: '42', ruleVersion: 'ce-score-v2' },
  performance: { assessmentProfilePending: true },
};
const evidence = (sessionId: string, endedAt: Date, versionId: string) => ({
  sessionId,
  endedAt,
  versionId,
  childId: source.childId,
  ageGroup: source.ageGroup,
  context: source.context,
  difficulty: source.difficulty,
  status: source.status,
  performance: { criterionPerformance: { totalScoredItems: 5 } },
  evaluation: {
    ...source.evaluation,
    score: 80,
    level: null,
    minimumItemsMet: true,
  },
});

describe('Assessment snapshot persistence', () => {
  afterEach(() => vi.restoreAllMocks());

  it('keeps both same-millisecond snapshots, with one current row and all committed evidence', async () => {
    vi.spyOn(Date, 'now').mockReturnValue(time.getTime());
    const criteria: {
      computedAt: Date;
      evidenceSessionCount: number;
      scoreCS: number | null;
    }[] = [];
    const skills: { computedAt: Date }[] = [];
    const profiles: { computedAt: Date }[] = [];
    const sources = new Map([
      ['a', { ...source }],
      ['b', { ...source }],
    ]);
    const committed = [
      evidence('prior', new Date(time.getTime() - 86_400_000), 'one'),
    ];
    const delegates = (rows: { computedAt: Date }[]) => ({
      findFirst: () => Promise.resolve(rows.at(-1) ?? null),
      findMany: () => Promise.resolve(rows.slice(-1)),
      create: ({ data }: { data: { computedAt: Date } }) => {
        if (rows.some((row) => +row.computedAt === +data.computedAt))
          throw new Error('duplicate millisecond');
        rows.push(data);
        return Promise.resolve(data);
      },
    });
    // Simulates the transaction-scoped lock while preserving concurrent transactions.
    let next = Promise.resolve();
    const db = {
      playSession: {
        findUnique: ({ where }: { where: { sessionId: string } }) =>
          Promise.resolve(sources.get(where.sessionId)),
      },
      $transaction: async (run: (tx: unknown) => Promise<unknown>) => {
        const previous = next;
        let release!: () => void;
        next = new Promise<void>((resolve) => {
          release = resolve;
        });
        const tx = {
          $queryRaw: () => previous,
          $executeRaw: vi.fn().mockResolvedValue(1),
          childDevelopmentProfile: delegates(profiles),
          criterionState: delegates(criteria),
          skillState: delegates(skills),
          playSession: {
            ...db.playSession,
            findMany: () => {
              const sessionId = committed.length === 1 ? 'a' : 'b';
              committed.push(evidence(sessionId, time, 'two'));
              return Promise.resolve([...committed]);
            },
          },
        };
        try {
          return await run(tx);
        } finally {
          release();
        }
      },
    };
    const adaptive = { refresh: vi.fn().mockResolvedValue(1) };
    const store = new PrismaAssessmentSnapshots(
      db as unknown as PrismaService,
      adaptive as unknown as PrismaAdaptiveStates,
    );
    await Promise.all([
      store.refreshCompletedSession('a'),
      store.refreshCompletedSession('b'),
    ]);
    expect(criteria).toMatchObject([
      { computedAt: time, evidenceSessionCount: 2, scoreCS: null },
      { computedAt: new Date(+time + 1), evidenceSessionCount: 3, scoreCS: 80 },
    ]);
    expect(skills.map((row) => row.computedAt)).toEqual(
      criteria.map((row) => row.computedAt),
    );
    expect(profiles.map((row) => row.computedAt)).toEqual(
      criteria.map((row) => row.computedAt),
    );
    expect(
      criteria.filter(
        (row) => +row.computedAt === +criteria.at(-1)!.computedAt,
      ),
    ).toHaveLength(1);
    // ADAPT-1 runs inside each profile transaction, for the session's criterion and scope.
    expect(adaptive.refresh).toHaveBeenCalledTimes(2);
    expect(adaptive.refresh).toHaveBeenCalledWith(
      expect.anything(),
      { childId: 'child', ageGroup: '5-6' },
      ['42'],
      time,
    );
  });

  it('commits the evaluation and pending marker before aggregate work and logs only a stable error code', async () => {
    const errorLog = vi
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => {});
    let committed = false;
    const tx = {
      playSession: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        // Started 20 s before completion, no heartbeat since: one in-sync interval.
        findUniqueOrThrow: vi.fn().mockResolvedValue({
          status: 'COMPLETED',
          startedAt: new Date(time.getTime() - 20_000),
          activeMs: 0,
          syncGapCount: 0,
          lastSyncAt: null,
          presence: 'ACTIVE',
        }),
        update: vi.fn().mockResolvedValue({}),
        // abandon() reads the running session's clock first.
        findUnique: vi.fn().mockResolvedValue({
          status: 'IN_PROGRESS',
          startedAt: time,
          activeMs: 0,
          syncGapCount: 0,
          lastSyncAt: null,
          presence: 'ACTIVE',
        }),
      },
      interactionEvent: { createMany: vi.fn().mockResolvedValue({ count: 1 }) },
      criterionEvaluation: { create: vi.fn().mockResolvedValue({}) },
    };
    const db = {
      playSession: tx.playSession,
      $transaction: async (
        run: (transaction: typeof tx) => Promise<boolean>,
      ) => {
        const result = await run(tx);
        committed = true;
        return result;
      },
    };
    const commitStates: boolean[] = [];
    const refresh = vi.fn(() => {
      commitStates.push(committed);
      throw new Error('sensitive child name, score, and login code');
    });
    const repo = new PrismaPlaySessionRepository(
      db as unknown as PrismaService,
      {
        refreshCompletedSession: refresh,
      } as unknown as PrismaAssessmentSnapshots,
    );
    const completion = {
      completedAt: time,
      performance: {
        criterionPerformance: { totalScoredItems: 5 },
      } as SessionPerformance,
      evaluation: {
        ...source.evaluation,
        score: 80,
        level: 'LEVEL_3' as const,
        minimumItemsMet: true,
      },
    };
    await expect(
      repo.commitAppend({
        sessionId: 'a',
        expectedEventCount: 0,
        accepted: [],
        completion,
      }),
    ).resolves.toBe(true);
    expect(tx.criterionEvaluation.create).toHaveBeenCalledOnce();
    expect(tx.playSession.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'COMPLETED' }),
      }),
    );
    expect(tx.playSession.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          activeMs: 20_000,
          dataCompleteness: 'COMPLETE',
          performance: expect.objectContaining({
            assessmentProfilePending: true,
            activeDurationSeconds: 20,
            dataCompleteness: 'COMPLETE',
          }),
        }),
      }),
    );
    expect(refresh).toHaveBeenCalledWith('a');
    expect(commitStates).toEqual([true]);
    expect(errorLog.mock.calls).toEqual([
      ['ASSESSMENT_PROFILE_REFRESH_FAILED'],
    ]);
    refresh.mockClear();
    await repo.commitAppend({
      sessionId: 'b',
      expectedEventCount: 0,
      accepted: [],
      completion: {
        ...completion,
        evaluation: { ...completion.evaluation, ruleVersion: 'ce-score-v1' },
      },
    });
    await repo.abandon('c');
    expect(refresh).not.toHaveBeenCalled();
  });
});
