import {
  Inject,
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import assessmentProfileConfig from '../../../common/config/assessment-profile.config.js';
import { PrismaService } from '../../../prisma/prisma.service.js';
import {
  ASSESSMENT_PROFILE_PENDING,
  PrismaAssessmentSnapshots,
} from './prisma-assessment-snapshots.js';

/**
 * Retries profile refreshes that failed right after a session completed. The completed session
 * keeps its pending marker until a refresh succeeds, so results reach the profile within minutes
 * even after a transient error (FR-3.6 AC-02).
 */
@Injectable()
export class PendingAssessmentSweeper implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(PendingAssessmentSweeper.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly snapshots: PrismaAssessmentSnapshots,
    @Inject(assessmentProfileConfig.KEY)
    private readonly config: ConfigType<typeof assessmentProfileConfig>,
  ) {}

  onModuleInit() {
    if (this.config.pendingSweepMs <= 0) return;
    this.timer = setInterval(() => void this.sweep(), this.config.pendingSweepMs);
    this.timer.unref();
  }

  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  /**
   * Processes one batch of pending sessions, then one batch of snapshots whose evidence window has
   * moved on. Returns how many sessions and scopes were refreshed. Never throws.
   */
  async sweep(now = new Date()): Promise<number> {
    if (this.running) return 0;
    this.running = true;
    let refreshed = 0;
    try {
      const pending = await this.prisma.playSession.findMany({
        where: {
          status: 'COMPLETED',
          assessmentAttempts: { lt: 6 },
          OR: [{ assessmentRetryAt: null }, { assessmentRetryAt: { lte: now } }],
          endedAt: { lt: new Date(+now - this.config.pendingGraceMs) },
          performance: { path: [ASSESSMENT_PROFILE_PENDING], equals: true },
        },
        orderBy: [{ endedAt: 'asc' }, { sessionId: 'asc' }],
        take: this.config.pendingBatchSize,
        select: { sessionId: true, endedAt: true, assessmentAttempts: true },
      });
      if (pending[0]?.endedAt) this.logger.log(`ASSESSMENT_OLDEST_READY_MS=${+now - +pending[0].endedAt}`);
      for (const { sessionId, assessmentAttempts } of pending) {
        try {
          await this.snapshots.refreshCompletedSession(sessionId);
          refreshed += 1;
        } catch (error) {
          const attempts = assessmentAttempts + 1;
          const reason = error instanceof Error && error.message === 'ASSESSMENT_SOURCE_UNSUPPORTED' ? error.message : 'REFRESH_FAILED';
          await this.prisma.playSession.updateMany({
            where: { sessionId, assessmentAttempts, performance: { path: [ASSESSMENT_PROFILE_PENDING], equals: true } },
            data: { assessmentAttempts: attempts, assessmentError: attempts >= 6 ? 'MANUAL_REVIEW:' + reason : reason,
              assessmentRetryAt: new Date(+now + 60000 * 2 ** attempts) },
          }).catch(() => this.logger.error('ASSESSMENT_RETRY_SAVE_FAILED'));
          this.logger.error('ASSESSMENT_PROFILE_SWEEP_FAILED');
        }
      }
    } catch {
      this.logger.error('ASSESSMENT_PROFILE_SWEEP_QUERY_FAILED');
    }
    try {
      // Evidence leaves the 30-day window as days pass, without any new session.
      refreshed += await this.snapshots.refreshExpired(
        now,
        this.config.pendingBatchSize,
      );
    } catch {
      this.logger.error('ASSESSMENT_PROFILE_EXPIRY_SWEEP_FAILED');
    } finally {
      this.running = false;
    }
    return refreshed;
  }
}
