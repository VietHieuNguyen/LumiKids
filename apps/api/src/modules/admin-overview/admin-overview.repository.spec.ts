import { AdminOverviewRepository } from './admin-overview.repository.js';
import type { PrismaService } from '../../prisma/prisma.service.js';

describe('AdminOverviewRepository', () => {
  it('checks ActivityVersion.status (not Activity.status) for archived games in open assignments', async () => {
    const now = new Date('2026-12-01T10:00:00.000Z');
    const prisma = {
      activityAssignmentItem: {
        count: vi.fn().mockResolvedValue(2),
      },
      activityRecipientGame: {
        findMany: vi
          .fn()
          .mockResolvedValue([{ assignmentId: 'a1', versionId: 'v1' }]),
      },
    };
    const repository = new AdminOverviewRepository(
      prisma as unknown as PrismaService,
    );

    const total = await repository.archivedGamesInOpenAssignments(now);

    expect(total).toBe(3);
    expect(prisma.activityAssignmentItem.count).toHaveBeenCalledWith({
      where: {
        version: { status: { not: 'ACTIVE' } },
        assignment: {
          status: 'ACTIVE',
          opensAt: { lte: now },
          OR: [{ dueAt: null }, { dueAt: { gt: now } }],
        },
      },
    });
    expect(prisma.activityRecipientGame.findMany).toHaveBeenCalledWith({
      where: {
        versionId: { not: null },
        version: { is: { status: { not: 'ACTIVE' } } },
        recipient: {
          assignment: {
            status: 'ACTIVE',
            opensAt: { lte: now },
            OR: [{ dueAt: null }, { dueAt: { gt: now } }],
          },
        },
      },
      distinct: ['assignmentId', 'versionId'],
      select: { assignmentId: true, versionId: true },
    });
  });
});
