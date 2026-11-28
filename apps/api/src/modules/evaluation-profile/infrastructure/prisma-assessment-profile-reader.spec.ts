import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../../../prisma/prisma.service.js';
import { PrismaAssessmentProfileReader } from './prisma-assessment-profile-reader.js';

const current = new Date('2026-11-29T16:59:59.999Z');
const computedAt = new Date('2026-11-27T12:00:00Z');
const scope = {
  childId: 'child',
  ageGroup: '5-6',
  context: 'SCHOOL',
  difficulty: 'MEDIUM',
};
const state = {
  ...scope,
  scopeVersion: 'cognitive-games-v1',
  level: 'LEVEL_3',
  computedAt,
  windowEnd: new Date('2026-11-29T00:00:00Z'),
  insufficientEvidenceReasons: [],
};
const criterion = {
  ...state,
  criterionCode: '42',
  scoreCS: 75,
  ruleVersion: 'cs-score-v1',
  evidenceSessionCount: 3,
  evidenceDayCount: 2,
  evidenceContentSetCount: 2,
  evidenceTaskCount: 15,
  evidenceExclusionReasons: [],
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
          ruleVersion: 'ss-score-v1',
        },
      ]),
    },
    childDevelopmentProfile: {
      findMany: vi
        .fn()
        .mockResolvedValue([
          { ...state, scoreCDP: 75, ruleVersion: 'cdp-score-v1' },
        ]),
    },
  };
  const prisma = {
    $transaction: (run: (db: typeof tx) => Promise<unknown>) => run(tx),
  };
  return {
    tx,
    service: new PrismaAssessmentProfileReader(
      prisma as unknown as PrismaService,
    ),
  };
}

describe('Assessment profile read', () => {
  const teacher = {
    kind: 'teacher',
    userId: 'teacher',
    classId: 'class',
  } as const;

  it('returns school-only data scoped to the teacher’s active class and assessment consent', async () => {
    const { tx, service } = fixture();
    tx.criterionState.findMany.mockResolvedValue([
      criterion,
      { ...criterion, criterionCode: '52' },
    ]);
    const result = await service.read(teacher, scope.childId, '5-6', current);
    expect(result).toMatchObject({
      childId: scope.childId,
      contexts: ['SCHOOL'],
      profiles: [
        {
          ageGroup: '5-6',
          context: 'SCHOOL',
          criteria: [
            {
              criterionCode: '42',
              ruleVersion: 'cs-score-v1',
              level: 'LEVEL_3',
              scoreCS: 75,
              evidenceSessionCount: 3,
              evidenceDayCount: 2,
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
        where: expect.objectContaining({
          context: { in: ['SCHOOL'] },
          ruleVersion: 'cs-score-v1',
          ageGroup: '5-6',
        }),
      }),
    );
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

  it('masks expired scores at every layer as soon as the Vietnam calendar day ends', async () => {
    const { service } = fixture();
    const result = await service.read(
      { kind: 'admin' },
      scope.childId,
      undefined,
      new Date(+current + 1),
    );
    expect(result.contexts).toEqual(['SCHOOL']);
    expect(result.profiles[0]).toMatchObject({
      scoreCDP: null,
      level: 'LEVEL_0',
      insufficientEvidenceReasons: ['hết cửa sổ bằng chứng'],
      criteria: [
        {
          scoreCS: null,
          level: 'LEVEL_0',
          evidenceSessionCount: 3,
          insufficientEvidenceReasons: ['hết cửa sổ bằng chứng'],
        },
      ],
      skills: [
        {
          scoreSS: null,
          level: 'LEVEL_0',
          criterionCount: 0,
          insufficientEvidenceReasons: ['hết cửa sổ bằng chứng'],
        },
      ],
    });
  });

  it('allows a child to read their own profile and includes allowed contexts for an empty result', async () => {
    const { tx, service } = fixture();
    tx.childDevelopmentProfile.findMany.mockResolvedValue([]);
    await expect(
      service.read({ kind: 'child', childId: 'child' }, 'child'),
    ).resolves.toMatchObject({
      childId: 'child',
      contexts: ['SCHOOL', 'HOME'],
      profiles: [],
    });
  });
});
