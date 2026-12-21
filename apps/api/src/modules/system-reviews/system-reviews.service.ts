import { Injectable } from '@nestjs/common';
import { REVIEW_PAGE_SIZE, type ReviewInput } from '@lumikids/shared';
import type { Principal } from '../../common/security/principal.js';
import { PrismaService } from '../../prisma/prisma.service.js';

const ownFields = { rating: true, comment: true, isPublic: true } as const;

@Injectable()
export class SystemReviewsService {
  constructor(private readonly db: PrismaService) {}

  async mine(userId: string) {
    const [mine, stats] = await this.db.$transaction([
      this.db.systemReview.findUnique({ where: { userId }, select: ownFields }),
      this.db.systemReview.aggregate({ _avg: { rating: true }, _count: true }),
    ]);
    return { mine, average: stats._avg.rating, total: stats._count };
  }

  save(user: Principal, input: ReviewInput) {
    const { userId } = user;
    const role = user.roles.includes('ROLE_TEACHER')
      ? 'ROLE_TEACHER'
      : 'ROLE_GUARDIAN';
    return this.db.systemReview.upsert({
      where: { userId },
      create: { userId, role, ...input },
      update: { role, ...input },
      select: ownFields,
    });
  }

  async list(page: number) {
    const [groups, items] = await this.db.$transaction(
      [
        this.db.systemReview.groupBy({ by: ['rating'], _count: true }),
        this.db.systemReview.findMany({
          select: {
            ...ownFields,
            userId: true,
            user: { select: { fullName: true } },
            role: true,
            updatedAt: true,
          },
          orderBy: [{ updatedAt: 'desc' }, { userId: 'desc' }],
          skip: (page - 1) * REVIEW_PAGE_SIZE,
          take: REVIEW_PAGE_SIZE,
        }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );
    const counts = [0, 0, 0, 0, 0];
    let total = 0;
    let sum = 0;
    for (const { rating, _count } of groups) {
      counts[rating - 1] = _count;
      total += _count;
      sum += rating * _count;
    }
    return { items, counts, total, average: total ? sum / total : null };
  }

  async community(page: number) {
    // Reviews submitted under the original private-only notice stay private.
    const where = { isPublic: true };
    const [total, rows] = await this.db.$transaction([
      this.db.systemReview.count({ where }),
      this.db.systemReview.findMany({
        where,
        select: {
          rating: true, comment: true, role: true, updatedAt: true,
          user: { select: { fullName: true } },
        },
        orderBy: [{ updatedAt: 'desc' }, { userId: 'desc' }],
        skip: (page - 1) * REVIEW_PAGE_SIZE,
        take: REVIEW_PAGE_SIZE,
      }),
    ], { isolationLevel: 'RepeatableRead' });
    return {
      total,
      items: rows.map(({ user, ...review }) => ({
        ...review,
        authorName: user.fullName.trim().split(/\s+/).pop() || 'Thành viên',
      })),
    };
  }
}
