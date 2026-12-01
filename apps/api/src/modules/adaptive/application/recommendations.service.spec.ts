import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../../../prisma/prisma.service.js';
import type { AssignmentsService } from '../../learning-content/assignments.service.js';
import type { PrismaAssessmentProfileReader } from '../../evaluation-profile/infrastructure/prisma-assessment-profile-reader.js';
import type { PrismaAdaptiveStates } from '../infrastructure/prisma-adaptive-states.js';
import type { PrismaRecommendationSources } from '../infrastructure/prisma-recommendation-sources.js';
import { RecommendationsService } from './recommendations.service.js';

const now = new Date('2026-11-30T10:00:00Z');
const childId = '00000000-0000-4000-8000-000000000001';
const versionId = '00000000-0000-4000-8000-0000000000aa';
const teacher = { kind: 'teacher', userId: 't', classId: 'c' } as const;

function fixture(contexts: ('SCHOOL' | 'HOME')[] = ['SCHOOL', 'HOME']) {
  const tx = {};
  const profiles = {
    read: vi.fn().mockResolvedValue({
      childId,
      contexts,
      profiles: [
        {
          ageGroup: '5-6',
          criteria: [{ criterionCode: '46', level: 'LEVEL_2', scoreCS: 50 }],
        },
      ],
    }),
  };
  const adaptive = {
    compute: vi.fn().mockResolvedValue([
      {
        criterionCode: '46',
        targetDifficulty: 'MEDIUM',
        decision: 'RAISE',
        previousDifficulty: 'EASY',
        changedAt: now,
        reason: 'Tăng từ Dễ lên Trung bình.',
        sessionIds: ['s'],
      },
    ]),
  };
  const sources = {
    currentAgeGroup: vi.fn().mockResolvedValue('5-6'),
    lastPracticed: vi.fn().mockResolvedValue(new Map()),
    candidates: vi.fn().mockResolvedValue([
      {
        versionId,
        activityId: versionId,
        activityName: 'Quy luật',
        gameType: 'PATTERN',
        difficulty: 'MEDIUM',
        criterionCode: '46',
        lastPlayedAt: null,
        alreadyAssigned: false,
      },
    ]),
  };
  const assignments = {
    playableVersionIds: vi.fn().mockResolvedValue(new Set([versionId])),
  };
  const prisma = {
    $transaction: (run: (db: typeof tx) => Promise<unknown>) => run(tx),
  };
  const service = new RecommendationsService(
    prisma as unknown as PrismaService,
    profiles as unknown as PrismaAssessmentProfileReader,
    adaptive as unknown as PrismaAdaptiveStates,
    sources as unknown as PrismaRecommendationSources,
    assignments as unknown as AssignmentsService,
  );
  return { tx, profiles, adaptive, sources, assignments, service };
}

describe('RecommendationsService', () => {
  it('suggests games at the target difficulty for the child’s current age group', async () => {
    const { tx, profiles, adaptive, service } = fixture();
    const result = await service.read(teacher, childId, now);
    expect(profiles.read).toHaveBeenCalledWith(teacher, childId, '5-6', now);
    expect(adaptive.compute).toHaveBeenCalledWith(
      tx,
      { childId, ageGroup: '5-6' },
      ['42', '43', '44', '45', '46', '47', '48', '49', '50', '51'],
      ['SCHOOL', 'HOME'],
      now,
    );
    expect(result).toMatchObject({
      ageGroup: '5-6',
      ruleVersion: 'adapt-v1',
      recommendations: [
        {
          activityId: versionId,
          targetDifficulty: 'MEDIUM',
          versionCount: 1,
          criterionCode: '46',
          level: 'LEVEL_2',
        },
      ],
    });
    expect(result.targets).toContainEqual({
      criterionCode: '46',
      targetDifficulty: 'MEDIUM',
      decision: 'RAISE',
      previousDifficulty: 'EASY',
      changedAt: now.toISOString(),
      reason: 'Tăng từ Dễ lên Trung bình.',
      evidenceSessionIds: ['s'],
    });
  });

  it('passes the games the child can already play so they are flagged', async () => {
    const { assignments, sources, service } = fixture();
    await service.read(teacher, childId, now);
    expect(assignments.playableVersionIds).toHaveBeenCalledWith(childId);
    expect(sources.candidates.mock.calls[0][5]).toEqual(new Set([versionId]));
  });

  it('draws only on school sessions when the viewer may not see home practice', async () => {
    const { adaptive, sources, service } = fixture(['SCHOOL']);
    await service.read(teacher, childId, now);
    expect(adaptive.compute.mock.calls[0][3]).toEqual(['SCHOOL']);
    expect(sources.candidates.mock.calls[0][4]).toEqual(['SCHOOL']);
    expect(sources.lastPracticed.mock.calls[0][4]).toEqual(['SCHOOL']);
  });

  it('checks access before anything else is read and rejects a child outside the scope', async () => {
    const { profiles, adaptive, service } = fixture();
    profiles.read.mockRejectedValue(new NotFoundException());
    await expect(service.read(teacher, childId, now)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(adaptive.compute).not.toHaveBeenCalled();
  });

  it('returns no suggestion when no age group accepts the child', async () => {
    const { sources, adaptive, service } = fixture();
    sources.currentAgeGroup.mockResolvedValue(null);
    await expect(service.read(teacher, childId, now)).resolves.toMatchObject({
      ageGroup: null,
      recommendations: [],
      targets: [],
    });
    expect(adaptive.compute).not.toHaveBeenCalled();
  });
});
