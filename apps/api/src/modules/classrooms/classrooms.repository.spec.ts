import { ClassroomsRepository } from './classrooms.repository.js';
import type { PrismaService } from '../../prisma/prisma.service.js';

describe('ClassroomsRepository', () => {
  it('counts saved game versions (not removed AgeGroup.activities) in ageGroupUsage', async () => {
    const prisma = {
      ageGroup: {
        findMany: vi.fn().mockResolvedValue([
          {
            ageGroupId: 'AGE_5_6',
            name: '5–6 tuổi',
            minAge: 5,
            maxAge: 6,
            displayOrder: 3,
            _count: { classrooms: 2, versions: 7, lessonPlans: 4 },
          },
        ]),
      },
      classroom: {
        groupBy: vi
          .fn()
          .mockResolvedValue([{ ageGroupId: 'AGE_5_6', _count: { _all: 1 } }]),
      },
    };
    const repository = new ClassroomsRepository(
      prisma as unknown as PrismaService,
    );

    const rows = await repository.ageGroupUsage();

    expect(prisma.ageGroup.findMany).toHaveBeenCalledWith({
      orderBy: { displayOrder: 'asc' },
      include: {
        _count: {
          select: { classrooms: true, versions: true, lessonPlans: true },
        },
      },
    });
    expect(rows).toEqual([
      {
        ageGroupId: 'AGE_5_6',
        name: '5–6 tuổi',
        minAge: 5,
        maxAge: 6,
        displayOrder: 3,
        _count: { classrooms: 2, versions: 7, lessonPlans: 4 },
        activeClassroomCount: 1,
      },
    ]);
  });
});
