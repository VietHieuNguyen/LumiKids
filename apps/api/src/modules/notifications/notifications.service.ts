import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { assessmentCriterionLabels, assessmentSkillLabels } from '@lumikids/shared';
import type {
  GuardianNotificationList,
  MarkAllNotificationsReadResponse,
  MarkNotificationReadResponse,
  TeacherAssessmentScope,
} from '@lumikids/shared';
import type { Principal } from '../../common/security/principal.js';
import {
  NotificationsRepository,
  type NotificationCreateRow,
} from './notifications.repository.js';

export interface NotifyActivityAssignedInput {
  assignmentId: string;
  opensAt?:Date;
  title: string;
  dueAt: Date | null;
  /** Number of playable game versions assigned per childId; children with 0 are skipped. */
  childGameCounts: ReadonlyMap<string, number>;
}

export interface NotifyTeacherAssessmentPublishedInput {
  changed?:boolean;
  assessmentId: string;
  childId: string;
  classId: string;
  authorName: string | null;
  scope?: TeacherAssessmentScope;
  skillCode?: string | null;
  criterionCode?: string | null;
  periodStart: string;
  periodEnd: string;
  content: string;
}

export interface NotifyClassTransferredInput {
  childId: string;
  /** The period the transfer closed; it closes once, so it identifies this transfer. */
  fromEnrollmentId: string;
  fromClassId: string;
  toClassId: string;
}

function formatAssessmentTitle(input: {
  scope?: TeacherAssessmentScope;
  skillCode?: string | null;
  criterionCode?: string | null;
}): string {
  const scope =
    input.scope ??
    (input.criterionCode ? 'CRITERION' : input.skillCode ? 'SKILL' : 'OVERALL');
  if (scope === 'OVERALL') return 'Nhận xét tổng quan mới';
  if (scope === 'SKILL') {
    const code = input.skillCode ?? '';
    const label = assessmentSkillLabels[code];
    return `Nhận xét mới: Chuẩn ${code}${label ? ` · ${label}` : ''}`.slice(0, 200);
  }
  const code = input.criterionCode ?? '';
  const label = assessmentCriterionLabels[code];
  return `Nhận xét mới: Chỉ số ${code}${label ? ` · ${label}` : ''}`.slice(0, 200);
}

function formatIsoDayShort(isoDate: string): string {
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

function formatAssessmentBody(params: {
  authorName: string | null;
  className: string | null;
  periodStart: string;
  periodEnd: string;
  content: string;
}): string {
  const actor = params.authorName ? `Giáo viên ${params.authorName}` : 'Giáo viên';
  const room = params.className ? ` (${params.className})` : '';
  const period = `${formatIsoDayShort(params.periodStart)}–${formatIsoDayShort(params.periodEnd)}`;
  const snippet = params.content.replace(/\s+/g, ' ').trim();
  const suffix = snippet ? `: ${snippet}` : '.';
  return `${actor}${room} vừa phát hành nhận xét kỳ ${period}${suffix}`.slice(0, 500);
}

const vietnamDateFormatter = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

function formatAssignmentBody(params: {
  teacherName: string | null;
  className: string | null;
  gameCount: number;
  dueAt: Date | null;
}): string {
  const actor = params.teacherName ? `Giáo viên ${params.teacherName}` : 'Giáo viên';
  const room = params.className ? ` (${params.className})` : '';
  const due = params.dueAt ? ` · Hạn: ${vietnamDateFormatter.format(params.dueAt)}` : '';
  return `${actor}${room} vừa giao ${params.gameCount} trò chơi${due}.`.slice(0, 500);
}

/**
 * In-app web notifications for guardians when teachers assign activities to their children
 * (FR-4.3 / FR-5.3 AC-04). Uses unique dedupeKey so resending never creates duplicates.
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);
  /** Overridable clock for tests. */
  now: () => Date = () => new Date();

  constructor(private readonly repository: NotificationsRepository) {}

  async notifyActivityAssigned(input: NotifyActivityAssignedInput, retry = false): Promise<number> {
    const eligibleChildIds = [...input.childGameCounts.entries()]
      .filter(([, count]) => count > 0)
      .map(([childId]) => childId);
    if (!eligibleChildIds.length) return 0;

    try {
      const [links, meta] = await Promise.all([
        this.repository.findActiveGuardianLinks(eligibleChildIds),
        this.repository.findAssignmentMeta(input.assignmentId),
      ]);
      if (!links.length) return 0;

      const deliveredAt = this.now();
      const titleText = `Bài giao mới: ${meta?.title ?? input.title}`.slice(0, 200);
      const teacherName = meta?.creator.fullName ?? null;
      const className = meta?.classroom?.className ?? null;
      const dueAt = meta?.dueAt ?? input.dueAt;

      const rows: NotificationCreateRow[] = links.map(({ guardianId, childId }) => ({
        userId: guardianId,
        childId,
        assignmentId: input.assignmentId,
        type: 'ACTIVITY_ASSIGNED',
        title: titleText,
        body: (input.opensAt && input.opensAt>deliveredAt?'Mở ngày '+vietnamDateFormatter.format(input.opensAt)+' · ':'')+formatAssignmentBody({
          teacherName,
          className,
          gameCount: input.childGameCounts.get(childId) ?? 1,
          dueAt,
        }),
        targetUrl: `/family/children/${childId}?assignment=${input.assignmentId}`,
        dedupeKey: `assignment:${input.assignmentId}:guardian:${guardianId}:child:${childId}`,
        deliveryStatus: 'DELIVERED',
        attempts: 1,
        deliveredAt,
      }));

      return await this.repository.createManyIgnoreDuplicates(rows);
    } catch (error) {
      this.logger.warn(
        `Failed to record activity notifications for assignment ${input.assignmentId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      if (retry) throw error;
      return 0;
    }
  }

  async notifyTeacherAssessmentPublished(
    input: NotifyTeacherAssessmentPublishedInput, retry = false,
  ): Promise<number> {
    try {
      const [links, className] = await Promise.all([
        this.repository.findActiveGuardianLinks([input.childId]),
        this.repository.findClassroomName(input.classId),
      ]);
      if (!links.length) return 0;

      const deliveredAt = this.now();
      const titleText = input.changed?'Nhận xét mới từ giáo viên':formatAssessmentTitle(input);
      const bodyText = input.changed?'Giáo viên đã phát hành nhận xét. Mở hồ sơ để xem nội dung hiện tại.':formatAssessmentBody({
        authorName: input.authorName,
        className,
        periodStart: input.periodStart,
        periodEnd: input.periodEnd,
        content: input.content,
      });

      const rows: NotificationCreateRow[] = links.map(({ guardianId, childId }) => ({
        userId: guardianId,
        childId,
        assignmentId: null,
        type: 'TEACHER_ASSESSMENT_PUBLISHED',
        title: titleText,
        body: bodyText,
        targetUrl: `/family/children/${childId}?note=${input.assessmentId}`,
        dedupeKey: `assessment:${input.assessmentId}:guardian:${guardianId}`,
        deliveryStatus: 'DELIVERED',
        attempts: 1,
        deliveredAt,
      }));

      return await this.repository.createManyIgnoreDuplicates(rows);
    } catch (error) {
      this.logger.warn(
        `Failed to record assessment notifications for assessment ${input.assessmentId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      if (retry) throw error;
      return 0;
    }
  }

  /** Tells every linked guardian that the school moved the child. Never fails the transfer itself. */
  async notifyClassTransferred(input: NotifyClassTransferredInput, retry = false): Promise<number> {
    try {
      const [links, fromName, toName, consented] = await Promise.all([
        this.repository.findActiveGuardianLinks([input.childId]),
        this.repository.findClassroomName(input.fromClassId),
        this.repository.findClassroomName(input.toClassId),
        this.repository.hasLiveConsent(input.childId),
      ]);
      if (!links.length) return 0;

      const deliveredAt = this.now();
      const moved = `Nhà trường chuyển con từ ${fromName ?? 'lớp cũ'} sang ${toName ?? 'lớp mới'}.`;
      const sharing = consented
        ? ' Lớp mới xem được dữ liệu gia đình đã đồng ý chia sẻ.'
        : '';

      const rows: NotificationCreateRow[] = links.map(({ guardianId, childId }) => ({
        userId: guardianId,
        childId,
        assignmentId: null,
        type: 'CLASS_TRANSFERRED',
        title: `Lớp mới: ${toName ?? 'đã cập nhật'}`.slice(0, 200),
        body: `${moved}${sharing}`.slice(0, 500),
        targetUrl: `/family/children/${childId}?tab=info`,
        dedupeKey: `class-transfer:${input.fromEnrollmentId}:guardian:${guardianId}`,
        deliveryStatus: 'DELIVERED',
        attempts: 1,
        deliveredAt,
      }));

      return await this.repository.createManyIgnoreDuplicates(rows);
    } catch (error) {
      this.logger.warn(
        `Failed to record class transfer notifications for enrollment ${input.fromEnrollmentId}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
      if (retry) throw error;
      return 0;
    }
  }

  async listForGuardian(guardian: Principal, limit: number): Promise<GuardianNotificationList> {
    const { items, unreadCount } = await this.repository.listForUser(guardian.userId, limit);
    return {
      items: items.map((row) => ({
        notificationId: row.notificationId,
        type: row.type,
        childId: row.childId,
        childName: row.child.fullName,
        assignmentId: row.assignmentId,
        title: row.title,
        body: row.body,
        targetUrl: row.targetUrl,
        deliveryStatus: row.deliveryStatus,
        attempts: row.attempts,
        deliveredAt: row.deliveredAt?.toISOString() ?? null,
        readAt: row.readAt?.toISOString() ?? null,
        createdAt: row.createdAt.toISOString(),
      })),
      unreadCount,
    };
  }

  async markRead(
    guardian: Principal,
    notificationId: string,
  ): Promise<MarkNotificationReadResponse> {
    const updated = await this.repository.markRead(guardian.userId, notificationId, this.now());
    if (!updated || !updated.readAt)
      throw new NotFoundException('Không tìm thấy thông báo.');
    return {
      notificationId: updated.notificationId,
      readAt: updated.readAt.toISOString(),
    };
  }

  async markAllRead(guardian: Principal): Promise<MarkAllNotificationsReadResponse> {
    const updatedCount = await this.repository.markAllRead(guardian.userId, this.now());
    return { updatedCount };
  }
}
