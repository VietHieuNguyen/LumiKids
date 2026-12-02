import { LessonPlansRepository } from './lesson-plans.repository.js';
import type { PrismaService } from '../../prisma/prisma.service.js';

describe('LessonPlansRepository', () => {
  it('filters active versions by ActivityVersion.status instead of removed Activity.status', async () => {
    const prisma = {
      activityVersion: {
        findMany: vi.fn().mockResolvedValue([{ versionId: 'v-1' }]),
      },
    };
    const repository = new LessonPlansRepository(
      prisma as unknown as PrismaService,
    );

    const rows = await repository.activeVersionIds(['v-1', 'v-2']);

    expect(rows).toEqual([{ versionId: 'v-1' }]);
    expect(prisma.activityVersion.findMany).toHaveBeenCalledWith({
      where: { versionId: { in: ['v-1', 'v-2'] }, status: 'ACTIVE', scope: 'LIBRARY' },
      select: { versionId: true },
    });
  });
});
