import type { PrismaService } from '../../../prisma/prisma.service.js';
import type { PrismaAdaptiveStates } from '../../adaptive/infrastructure/prisma-adaptive-states.js';
import { PrismaAssessmentSnapshots } from './prisma-assessment-snapshots.js';

const asOf = new Date('2026-11-29T10:00:00.000Z');
const scope = { childId: 'child', ageGroup: '5-6' };
const base = {
  ...scope,
  context: null,
  difficulty: null,
  computedAt: asOf,
  scopeVersion: 'cognitive-games-v3',
};
// Oldest evidence ends 28/11 (Vietnam), so the stored snapshot holds through 28/12.
const windowEnd = new Date('2026-12-28');
const dates = [new Date(+asOf - 86_400_000), asOf, asOf];
const evaluations = [100, 75, 50];
const evidence = dates.map((endedAt, index) => ({
  ...scope,
  context: 'SCHOOL',
  difficulty: index === 2 ? 'MEDIUM' : 'EASY',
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
    ruleVersion: 'cs-score-v2',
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
    evidenceBreakdown: {
      context: { SCHOOL: 3, HOME: 0 },
      difficulty: { EASY: 2, MEDIUM: 1, HARD: 0 },
    },
  },
  skill: {
    ...base,
    skillCode: '15',
    ruleVersion: 'ss-score-v2',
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
    ruleVersion: 'cdp-score-v2',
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
  const adaptive = {
    plan: vi.fn().mockResolvedValue([]),
    write: vi.fn(),
  };
  return {
    tx,
    create,
    adaptive,
    writer: new PrismaAssessmentSnapshots(
      prisma as unknown as PrismaService,
      adaptive as unknown as PrismaAdaptiveStates,
    ),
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
      adaptiveStateSnapshots: 0,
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
      adaptiveStateSnapshots: 0,
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('counts ADAPT-1 changes for the eligible criteria without writing them in a dry run', async () => {
    const { adaptive, writer } = fixture();
    adaptive.plan.mockResolvedValue([{ criterionCode: '42' }]);
    await expect(writer.backfill('dry-run', asOf)).resolves.toMatchObject({
      adaptiveStateSnapshots: 1,
    });
    expect(adaptive.plan).toHaveBeenCalledWith(
      expect.anything(),
      scope,
      ['42'],
      asOf,
    );
    expect(adaptive.write).not.toHaveBeenCalled();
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
