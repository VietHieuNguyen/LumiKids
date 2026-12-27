import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../../../prisma/prisma.service.js';
import { PrismaAssessmentProfileReader } from './prisma-assessment-profile-reader.js';
import type { PrismaAssessmentSnapshots } from './prisma-assessment-snapshots.js';

const current = new Date('2026-11-29T16:59:59.999Z');
const computedAt = new Date('2026-11-27T12:00:00Z');
const scope = {
  childId: 'child',
  ageGroup: '5-6',
  context: null,
  difficulty: null,
};
const state = {
  ...scope,
  scopeVersion: 'cognitive-games-v3',
  level: 'LEVEL_3',
  computedAt,
  windowEnd: new Date('2026-12-27T00:00:00Z'),
  insufficientEvidenceReasons: [],
};
const criterion = {
  ...state,
  criterionCode: '42',
  scoreCS: 75,
  ruleVersion: 'cs-score-v2',
  evidenceSessionCount: 3,
  evidenceDayCount: 2,
  evidenceContentSetCount: 2,
  evidenceTaskCount: 15,
  evidenceExclusionReasons: [],
  evidenceBreakdown: {
    context: { SCHOOL: 2, HOME: 1 },
    difficulty: { EASY: 1, MEDIUM: 2, HARD: 0 },
  },
  sessionIds: ['private-session-id'],
};

function fixture() {
  const tx = {
    child: { findFirst: vi.fn().mockResolvedValue({ childId: scope.childId }) },
    criterionState: { findMany: vi.fn().mockResolvedValue([criterion]) },
    skillState: {
      findMany: vi.fn().mockResolvedValue([
        {
          ...state,
          skillCode: '15',
          scoreSS: 75,
          criterionCount: 3,
          ruleVersion: 'ss-score-v2',
        },
      ]),
    },
    childDevelopmentProfile: {
      findMany: vi
        .fn()
        .mockResolvedValue([
          { ...state, scoreCDP: 75, ruleVersion: 'cdp-score-v2' },
        ]),
    },
    playSession: {
      count: vi.fn().mockResolvedValue(0),
      findMany: vi.fn().mockResolvedValue([{ ageGroup: '5-6' }]),
    },
  };
  const prisma = {
    $transaction: (run: (db: typeof tx) => Promise<unknown>) => run(tx),
  };
  const snapshots = { computeProfile: vi.fn() };
  return {
    tx,
    snapshots,
    service: new PrismaAssessmentProfileReader(
      prisma as unknown as PrismaService,
      snapshots as unknown as PrismaAssessmentSnapshots,
    ),
  };
}

describe('Assessment profile read', () => {
  const teacher = {
    kind: 'teacher',
    userId: 'teacher',
    classId: 'class',
  } as const;

  it('returns the combined profile to the teacher of an active class with assessment consent', async () => {
    const { tx, service } = fixture();
    tx.criterionState.findMany.mockResolvedValue([
      criterion,
      { ...criterion, criterionCode: '52' },
    ]);
    const result = await service.read(teacher, scope.childId, '5-6', current);
    expect(result).toMatchObject({
      childId: scope.childId,
      contexts: ['SCHOOL', 'HOME'],
      profiles: [
        {
          ageGroup: '5-6',
          criteria: [
            {
              criterionCode: '42',
              ruleVersion: 'cs-score-v2',
              level: 'LEVEL_3',
              scoreCS: 75,
              evidenceSessionCount: 3,
              evidenceDayCount: 2,
              evidenceBreakdown: criterion.evidenceBreakdown,
              computedAt: computedAt.toISOString(),
            },
          ],
        },
      ],
    });
    expect(result.profiles[0].criteria).toHaveLength(1);
    expect(result.profiles[0].criteria[0]).not.toHaveProperty('sessionIds');
    expect(tx.child.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          enrollments: {
            some: expect.objectContaining({
              classId: 'class',
              endedAt: null,
              classroom: { teachers: { some: { userId: 'teacher' } } },
            }),
          },
        }),
      }),
    );
    expect(tx.criterionState.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          childId: scope.childId,
          ageGroup: '5-6',
          scopeVersion: 'cognitive-games-v3',
          ruleVersion: 'cs-score-v2',
        },
      }),
    );
    expect(tx.playSession.count).not.toHaveBeenCalled();
  });

  it('rebuilds the profile from school sessions only when staff may not see home practice', async () => {
    const { tx, snapshots, service } = fixture();
    tx.child.findFirst
      .mockResolvedValueOnce({ childId: scope.childId })
      .mockResolvedValueOnce(null);
    tx.playSession.count.mockResolvedValue(2);
    snapshots.computeProfile.mockResolvedValue({
      criteria: [{ ...criterion, windowEnd: '2026-11-29' }],
      skills: [],
      profile: {
        ...state,
        windowEnd: '2026-11-29',
        scoreCDP: null,
        level: 'LEVEL_0',
        ruleVersion: 'cdp-score-v2',
        insufficientEvidenceReasons: ['thiếu bằng chứng cho chuẩn 16'],
      },
    });
    const result = await service.read(teacher, scope.childId, '5-6', current);
    expect(result.contexts).toEqual(['SCHOOL']);
    expect(snapshots.computeProfile).toHaveBeenCalledWith(
      tx,
      { childId: scope.childId, ageGroup: '5-6' },
      ['SCHOOL'],
      current,
    );
    expect(tx.criterionState.findMany).not.toHaveBeenCalled();
    expect(result.profiles[0]).toMatchObject({
      ageGroup: '5-6',
      level: 'LEVEL_0',
      criteria: [{ criterionCode: '42', scoreCS: 75 }],
    });
  });

  it('shows staff the stored profile when a child without consent has no home practice', async () => {
    const { tx, snapshots, service } = fixture();
    tx.child.findFirst
      .mockResolvedValueOnce({ childId: scope.childId })
      .mockResolvedValueOnce(null);
    const result = await service.read({ kind: 'admin' }, scope.childId, undefined, current);
    expect(result.contexts).toEqual(['SCHOOL', 'HOME']);
    expect(snapshots.computeProfile).not.toHaveBeenCalled();
  });

  it('rejects the wrong class, unrelated guardian, and access to a different child before reading snapshots', async () => {
    const { tx, service } = fixture();
    tx.child.findFirst.mockResolvedValue(null);
    await expect(service.read(teacher, scope.childId)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      service.read({ kind: 'guardian', userId: 'stranger' }, scope.childId),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.read({ kind: 'child', childId: 'other' }, scope.childId),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.child.findFirst).toHaveBeenCalledTimes(2);
    expect(tx.criterionState.findMany).not.toHaveBeenCalled();
  });

  it('scopes the guardian to a confirmed link and active enrollment consent, and permits school and home', async () => {
    const { tx, service } = fixture();
    const result = await service.read(
      { kind: 'guardian', userId: 'guardian' },
      scope.childId,
      undefined,
      current,
    );
    expect(result.contexts).toEqual(['SCHOOL', 'HOME']);
    expect(tx.child.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          guardians: { some: { guardianId: 'guardian' } },
          OR: [
            { enrollments: { none: { endedAt: null } } },
            {
              enrollments: {
                some: {
                  endedAt: null,
                  consent: expect.objectContaining({
                    revokedAt: null,
                    scope: { has: 'ASSESSMENT' },
                  }),
                },
              },
            },
          ],
        }),
      }),
    );
  });

  it('recomputes an age group on read once a snapshot passes its windowEnd, and keeps the last sufficient result', async () => {
    const { tx, snapshots, service } = fixture();
    const expiredDay = new Date('2026-11-29T00:00:00Z');
    tx.criterionState.findMany
      .mockResolvedValueOnce([{ ...criterion, windowEnd: expiredDay }])
      .mockResolvedValueOnce([criterion]);
    snapshots.computeProfile.mockResolvedValue({
      criteria: [
        {
          ...criterion,
          // One session is still inside the window, so it keeps a windowEnd.
          windowEnd: '2026-12-20',
          scoreCS: null,
          level: 'LEVEL_0',
          evidenceSessionCount: 1,
          insufficientEvidenceReasons: ['chỉ có 1 phiên'],
        },
      ],
      skills: [],
      profile: {
        ...state,
        windowEnd: null,
        scoreCDP: null,
        level: 'LEVEL_0',
        ruleVersion: 'cdp-score-v2',
        insufficientEvidenceReasons: ['thiếu bằng chứng cho chuẩn 15'],
      },
    });
    const day = new Date(+current + 1);
    const result = await service.read({ kind: 'admin' }, scope.childId, undefined, day);
    expect(snapshots.computeProfile).toHaveBeenCalledWith(
      tx,
      { childId: scope.childId, ageGroup: '5-6' },
      ['SCHOOL', 'HOME'],
      day,
    );
    expect(result.profiles[0].criteria).toHaveLength(1);
    expect(result.profiles[0]).toMatchObject({
      level: 'LEVEL_0',
      criteria: [
        {
          criterionCode: '42',
          level: 'LEVEL_0',
          scoreCS: null,
          evidenceSessionCount: 1,
          insufficientEvidenceReasons: ['chỉ có 1 phiên'],
          lastSufficient: {
            level: 'LEVEL_3',
            score: 75,
            computedAt: computedAt.toISOString(),
          },
        },
      ],
    });
  });

  it('does not recompute a current snapshot and hides earlier results from a school-only view', async () => {
    const { tx, snapshots, service } = fixture();
    await service.read({ kind: 'admin' }, scope.childId, undefined, current);
    expect(snapshots.computeProfile).not.toHaveBeenCalled();

    tx.child.findFirst
      .mockResolvedValueOnce({ childId: scope.childId })
      .mockResolvedValueOnce(null);
    tx.playSession.count.mockResolvedValue(1);
    snapshots.computeProfile.mockResolvedValue({
      criteria: [{ ...criterion, windowEnd: '2026-12-27' }],
      skills: [],
      profile: null,
    });
    const schoolOnly = await service.read(teacher, scope.childId, '5-6', current);
    expect(schoolOnly.contexts).toEqual(['SCHOOL']);
    expect(tx.criterionState.findMany).toHaveBeenCalledTimes(2);
  });

  it('allows a child to read their own profile and includes allowed contexts for an empty result', async () => {
    const { tx, service } = fixture();
    tx.childDevelopmentProfile.findMany.mockResolvedValue([]);
    await expect(
      service.read({ kind: 'child', childId: 'child' }, 'child', undefined, current),
    ).resolves.toMatchObject({
      childId: 'child',
      contexts: ['SCHOOL', 'HOME'],
      profiles: [],
    });
  });

  it('aggregates played evidence games by version and difficulty without exposing sessionIds', async () => {
    const { tx, service } = fixture();
    const assetId = '11111111-1111-4111-8111-111111111111';
    const vEasy = '22222222-2222-4222-8222-222222222222';
    const vMed = '33333333-3333-4333-8333-333333333333';
    tx.criterionState.findMany.mockResolvedValue([
      { ...criterion, sessionIds: ['s1', 's2', 's3'] },
    ]);
    const countingContent = {
      schemaVersion: 1,
      gameType: 'COUNTING',
      instruction: 'Đếm số táo',
      completionRule: 'CORRECT_CHOICE',
      items: [{ id: 'i1', assetId }],
      choices: [
        { id: 'c1', value: 1 },
        { id: 'c2', value: 2 },
      ],
      correctChoiceId: 'c1',
    };
    tx.playSession.findMany.mockResolvedValue([
      {
        sessionId: 's1',
        difficulty: 'MEDIUM',
        versionId: vMed,
        version: {
          versionNumber: 2,
          gameType: 'COUNTING',
          difficulty: 'MEDIUM',
          content: countingContent,
          activity: { name: 'Đếm số lượng' },
        },
      },
      {
        sessionId: 's2',
        difficulty: 'EASY',
        versionId: vEasy,
        version: {
          versionNumber: 1,
          gameType: 'COUNTING',
          difficulty: 'EASY',
          content: countingContent,
          activity: { name: 'Đếm số lượng' },
        },
      },
      {
        sessionId: 's3',
        difficulty: 'EASY',
        versionId: vEasy,
        version: {
          versionNumber: 1,
          gameType: 'COUNTING',
          difficulty: 'EASY',
          content: countingContent,
          activity: { name: 'Đếm số lượng' },
        },
      },
    ]);

    const result = await service.read(
      { kind: 'guardian', userId: 'guardian' },
      scope.childId,
      '5-6',
      current,
    );
    const crit = result.profiles[0].criteria[0];
    expect(crit).not.toHaveProperty('sessionIds');
    expect(crit.evidenceGames).toEqual([
      {
        versionId: vEasy,
        name: 'Đếm số lượng (v1)',
        gameType: 'COUNTING',
        difficulty: 'EASY',
        sessionCount: 2,
        coverAssetId: assetId,
      },
      {
        versionId: vMed,
        name: 'Đếm số lượng (v2)',
        gameType: 'COUNTING',
        difficulty: 'MEDIUM',
        sessionCount: 1,
        coverAssetId: assetId,
      },
    ]);
  });
});
