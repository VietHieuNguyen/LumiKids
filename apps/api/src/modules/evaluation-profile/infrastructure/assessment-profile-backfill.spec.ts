import type { PrismaService } from '../../../prisma/prisma.service.js';
import { PrismaAssessmentSnapshots } from './prisma-assessment-snapshots.js';

const asOf = new Date('2026-11-29T10:00:00.000Z');
const scope = {
  childId: 'child',
  ageGroup: '5-6',
  context: 'SCHOOL',
  difficulty: 'EASY',
};
const base = {
  ...scope,
  computedAt: asOf,
  scopeVersion: 'cognitive-games-v1',
};
const windowEnd = new Date('2026-12-29');
const dates = [new Date(+asOf - 86_400_000), asOf, asOf];
const evaluations = [100, 75, 50];
const evidence = dates.map((endedAt, index) => ({
  ...scope,
  endedAt,
  sessionId: String(index),
  versionId: index ? 'second' : 'first',
  status: 'COMPLETED',
  performance: { criterionPerformance: { totalScoredItems: 5 } },
  evaluation: {
    criterionCode: '42',
    ruleVersion: 'ce-score-v2',
    score: evaluations[index],
    level: null,
    minimumItemsMet: true,
  },
}));
const current = {
  criterion: {
    ...base,
    criterionCode: '42',
    ruleVersion: 'cs-score-v1',
    windowEnd,
    level: 'LEVEL_3',
    scoreCS: 75,
    evidenceSessionCount: 3,
    evidenceDayCount: 2,
    evidenceContentSetCount: 2,
    evidenceTaskCount: 15,
    sessionIds: ['0', '1', '2'],
    insufficientEvidenceReasons: [],
    evidenceExclusionReasons: [],
  },
  skill: {
    ...base,
    skillCode: '15',
    ruleVersion: 'ss-score-v1',
    windowEnd: null,
    level: 'LEVEL_0',
    scoreSS: null,
    criterionCount: 1,
    insufficientEvidenceReasons: [
      'thiếu bằng chứng cho chỉ số 43',
      'thiếu bằng chứng cho chỉ số 44',
    ],
  },
  profile: {
    ...base,
    ruleVersion: 'cdp-score-v1',
    windowEnd: null,
    level: 'LEVEL_0',
    scoreCDP: null,
    insufficientEvidenceReasons: [
      'thiếu bằng chứng cho chuẩn 15',
      'thiếu bằng chứng cho chuẩn 16',
      'thiếu bằng chứng cho chuẩn 17',
    ],
  },
};

function fixture() {
  const create = vi.fn(() => {
    throw new Error('dry-run attempted to write');
  });
  const tx = {
    $queryRaw: vi.fn().mockResolvedValue([
      { ...scope, criterionCode: '42', sessions: 3 },
      { ...scope, ageGroup: null, criterionCode: '42', sessions: 4 },
      { ...scope, context: null, criterionCode: '42', sessions: 2 },
      { ...scope, criterionCode: '52', sessions: 1 },
    ]),
    $executeRaw: vi.fn().mockResolvedValue(0),
    criterionState: { findMany: vi.fn().mockResolvedValue([]), create },
    skillState: { findMany: vi.fn().mockResolvedValue([]), create },
    childDevelopmentProfile: {
      findFirst: vi.fn().mockResolvedValue(null),
      create,
    },
    playSession: { findMany: vi.fn().mockResolvedValue(evidence) },
  };
  const prisma = {
    $transaction: (run: (db: typeof tx) => Promise<unknown>) => run(tx),
  };
  return {
    tx,
    create,
    writer: new PrismaAssessmentSnapshots(prisma as unknown as PrismaService),
  };
}

describe('Assessment profile backfill preview', () => {
  it('reports only eligible groups, runs all reads in read-only transactions and writes nothing', async () => {
    const { tx, create, writer } = fixture();
    await expect(writer.backfill('dry-run', asOf)).resolves.toEqual({
      children: 1,
      sessions: 3,
      criterionStateSnapshots: 1,
      skillStateSnapshots: 1,
      childDevelopmentProfileSnapshots: 1,
    });
    expect(create).not.toHaveBeenCalled();
    expect(tx.$executeRaw).toHaveBeenCalledTimes(2);
    for (const call of tx.$executeRaw.mock.calls)
      expect(call[0][0]).toContain('SET TRANSACTION READ ONLY');
  });

  it('plans zero writes for equal evidence and the manually calculated score (100 + 75 + 50) / 3', async () => {
    const { tx, create, writer } = fixture();
    tx.criterionState.findMany.mockResolvedValue([current.criterion]);
    tx.skillState.findMany.mockResolvedValue([current.skill]);
    tx.childDevelopmentProfile.findFirst.mockResolvedValue(current.profile);
    await expect(writer.backfill('dry-run', asOf)).resolves.toEqual({
      children: 1,
      sessions: 3,
      criterionStateSnapshots: 0,
      skillStateSnapshots: 0,
      childDevelopmentProfileSnapshots: 0,
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('plans only the criterion snapshot when its score changes without changing higher layers', async () => {
    const { tx, writer } = fixture();
    tx.criterionState.findMany.mockResolvedValue([
      { ...current.criterion, scoreCS: 70 },
    ]);
    tx.skillState.findMany.mockResolvedValue([current.skill]);
    tx.childDevelopmentProfile.findFirst.mockResolvedValue(current.profile);
    await expect(writer.backfill('dry-run', asOf)).resolves.toMatchObject({
      criterionStateSnapshots: 1,
      skillStateSnapshots: 0,
      childDevelopmentProfileSnapshots: 0,
    });
  });
});
