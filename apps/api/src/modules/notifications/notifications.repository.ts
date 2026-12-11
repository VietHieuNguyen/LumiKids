import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service.js';

export interface NotificationCreateRow {
  userId: string;
  childId: string;
  assignmentId: string | null;
  type: 'ACTIVITY_ASSIGNED' | 'TEACHER_ASSESSMENT_PUBLISHED';
  title: string;
  body: string;
  targetUrl: string;
  dedupeKey: string;
  deliveryStatus: 'DELIVERED' | 'FAILED';
  attempts: number;
  deliveredAt: Date | null;
}

@Injectable()
export class NotificationsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findActiveGuardianLinks(childIds: readonly string[]) {
    if (!childIds.length) return Promise.resolve([]);
    return this.prisma.guardianChild.findMany({
      where: {
        childId: { in: [...childIds] },
        guardian: { user: { status: 'ACTIVE' } },
      },
      select: { guardianId: true, childId: true },
    });
  }

  findAssignmentMeta(assignmentId: string) {
    return this.prisma.activityAssignment.findUnique({
      where: { assignmentId },
      select: {
        assignmentId: true,
        title: true,
        dueAt: true,
        classroom: { select: { className: true } },
        creator: { select: { fullName: true } },
      },
    });
  }

  findClassroomName(classId: string) {
    return this.prisma.classroom
      .findUnique({ where: { classId }, select: { className: true } })
      .then((row) => row?.className ?? null);
  }

  async createManyIgnoreDuplicates(rows: readonly NotificationCreateRow[]): Promise<number> {
    if (!rows.length) return 0;
    const result = await this.prisma.notification.createMany({
      data: [...rows],
      skipDuplicates: true,
    });
    return result.count;
  }

  async listForUser(userId: string, limit: number) {
    const [items, unreadCount] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where: { userId },
        include: { child: { select: { childId: true, fullName: true } } },
        orderBy: [{ createdAt: 'desc' }, { notificationId: 'desc' }],
        take: limit,
      }),
      this.prisma.notification.count({
        where: { userId, readAt: null },
      }),
    ]);
    return { items, unreadCount };
  }

  async markRead(userId: string, notificationId: string, now: Date) {
    const existing = await this.prisma.notification.findFirst({
      where: { notificationId, userId },
      select: { notificationId: true, readAt: true },
    });
    if (!existing) return null;
    if (existing.readAt) return existing;
    return this.prisma.notification.update({
      where: { notificationId },
      data: { readAt: now },
      select: { notificationId: true, readAt: true },
    });
  }

  async markAllRead(userId: string, now: Date): Promise<number> {
    const result = await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: now },
    });
    return result.count;
  }
}
