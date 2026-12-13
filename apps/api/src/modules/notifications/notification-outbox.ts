import { Injectable, Logger, type OnModuleDestroy, type OnModuleInit } from '@nestjs/common';
import { z } from 'zod';
import { PrismaService } from '../../prisma/prisma.service.js';
import { NotificationsService } from './notifications.service.js';

const transfer = z.object({
  childId: z.uuid(),
  fromEnrollmentId: z.uuid(),
  fromClassId: z.uuid(),
  toClassId: z.uuid(),
});

@Injectable()
export class NotificationOutbox implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(NotificationOutbox.name);
  private timer?: NodeJS.Timeout;
  private running = false;
  private nextReport = 0;
  constructor(
    private readonly db: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => void this.flush(), 3000);
    this.timer.unref();
  }
  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async flush() {
    if (this.running) return;
    this.running = true;
    try {
      const events = await this.db.notificationOutbox.findMany({
        where: { attempts: { lt: 10 }, availableAt: { lte: new Date() } },
        orderBy: [{ availableAt: 'asc' }, { eventId: 'asc' }],
        take: 50,
      });
      for (const event of events) {
        const { eventId, attempts } = event;
        // Lease with compare-and-swap. A crashed worker leaves a reclaimable event.
        const claim = await this.db.notificationOutbox.updateMany({
          where: { eventId, attempts, availableAt: event.availableAt },
          data: { attempts: { increment: 1 }, availableAt: new Date(Date.now() + 60000) },
        });
        if (!claim.count) continue;
        const where = { eventId, attempts: attempts + 1 };
        try {
          await this.deliver(event.kind, event.payload);
          await this.db.$transaction(async (tx) => {
            const deleted = await tx.notificationOutbox.deleteMany({ where });
            if (deleted.count)
              await tx.notificationDelivery.create({
                data: {
                  eventId,
                  attempts: attempts + 1,
                  latencyMs: BigInt(Math.max(0, Date.now() - event.createdAt.getTime())),
                },
              });
          });
        } catch (error) {
          const code =
            error instanceof Error &&
            'code' in error &&
            typeof error.code === 'string' &&
            /^P[0-9]{4}$/.test(error.code)
              ? error.code
              : error instanceof z.ZodError
                ? 'INVALID_EVENT'
                : 'DELIVERY_FAILED';
          await this.db.notificationOutbox.updateMany({
            where,
            data: {
              lastError: code,
              availableAt: new Date(Date.now() + 5000 * 2 ** Math.min(attempts, 9)),
            },
          });
          this.logger.warn((attempts >= 9 ? 'NOTIFICATION_MANUAL_REVIEW_' : 'NOTIFICATION_RETRY_') + event.kind);
        }
      }
      if (Date.now() >= this.nextReport) {
        this.nextReport = Date.now() + 60000;
        await this.report();
      }
    } catch {
      this.logger.error('NOTIFICATION_OUTBOX_UNAVAILABLE');
    } finally {
      this.running = false;
    }
  }

  private async report() {
    try {
      const [metrics] = await this.db.$queryRaw<object[]>`
        SELECT count(*) FILTER(WHERE attempts<10)::int AS pending,
          count(*) FILTER(WHERE attempts BETWEEN 1 AND 9)::int AS retrying,
          count(*) FILTER(WHERE attempts>=10)::int AS manual,
          EXTRACT(epoch FROM now()-min("createdAt") FILTER(WHERE attempts<10))::int AS "oldestSeconds",
          (SELECT percentile_disc(0.95) WITHIN GROUP(ORDER BY "latencyMs")::float8 FROM "NotificationDelivery"
            WHERE "finishedAt">now()-interval '1 hour') AS "p95Ms"
        FROM "NotificationOutbox"`;
      this.logger.log({ event: 'NOTIFICATION_QUEUE', ...metrics });
      await this.db.notificationDelivery.deleteMany({
        where: { finishedAt: { lt: new Date(Date.now() - 30 * 86400000) } },
      });
    } catch {
      this.logger.warn('NOTIFICATION_METRICS_UNAVAILABLE');
    }
  }

  private async deliver(kind: string, payload: unknown) {
    if (kind === 'transfer') return this.notifications.notifyClassTransferred(transfer.parse(payload), true);
    if (kind === 'assessment') {
      const { publishedVersion, ...where } = z
        .object({ assessmentId: z.uuid(), publishedVersion: z.string().optional() })
        .parse(payload);
      const row = await this.db.teacherAssessment.findUnique({
        where,
        include: { author: { select: { fullName: true } } },
      });
      if (!row || row.status !== 'PUBLISHED') return;
      return this.notifications.notifyTeacherAssessmentPublished(
        {
          ...row,
          changed: !!row.editedAt || !publishedVersion || row.updatedAt.toISOString() !== publishedVersion,
          authorName: row.author.fullName,
          periodStart: row.periodStart.toISOString().slice(0, 10),
          periodEnd: row.periodEnd.toISOString().slice(0, 10),
        },
        true,
      );
    }
    if (kind !== 'assignment') throw new Error('UNKNOWN_NOTIFICATION');
    const where = z.object({ assignmentId: z.uuid() }).parse(payload);
    const row = await this.db.activityAssignment.findUnique({
      where,
      include: {
        _count: { select: { items: true } },
        recipients: {
          select: { childId: true, _count: { select: { games: { where: { versionId: { not: null } } } } } },
        },
      },
    });
    if (!row || row.status === 'CANCELLED') return;
    return this.notifications.notifyActivityAssigned(
      {
        ...row,
        childGameCounts: new Map(
          row.recipients.map((r) => [r.childId, row.allocation === 'FIXED' ? row._count.items : r._count.games]),
        ),
      },
      true,
    );
  }
}
