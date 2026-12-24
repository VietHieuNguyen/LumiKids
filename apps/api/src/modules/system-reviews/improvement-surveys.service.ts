import { ConflictException, Injectable } from '@nestjs/common';
import {
  SURVEY_PAGE_SIZE,
  type SurveyAnswer,
  type SurveyRole,
  type SurveyAudience,
} from '@lumikids/shared';
import { PrismaService } from '../../prisma/prisma.service.js';

const DAY = 86_400_000;
// Temporary demo cadence for both skipped and completed surveys.
const SKIPPED_INTERVAL = 2 * 60_000;
const ANSWERED_INTERVAL = 2 * 60_000;
const ANSWER_VALIDITY = 30 * DAY;
const forms = {
  guardian: { role: 'ROLE_GUARDIAN', questionnaire: 'GENERAL' },
  teacher: { role: 'ROLE_TEACHER', questionnaire: 'TEACHER' },
  legacy: { role: 'ROLE_TEACHER', questionnaire: 'GENERAL' },
} as const;

@Injectable()
export class ImprovementSurveysService {
  constructor(private readonly db: PrismaService) {}

  invite(userId: string, role: SurveyRole) {
    return this.db.$transaction(async (tx) => {
      // Serialize invitations for this account across tabs and devices.
      await tx.$queryRaw`SELECT 1 FROM "User" WHERE "userId" = ${userId}::uuid FOR NO KEY UPDATE`;
      const last = await tx.improvementSurvey.findFirst({
        where: { userId },
        orderBy: { invitedAt: 'desc' },
        select: { invitedAt: true, answeredAt: true },
      });
      if (last) {
        const next = last.answeredAt
          ? last.answeredAt.getTime() + ANSWERED_INTERVAL
          : last.invitedAt.getTime() + SKIPPED_INTERVAL;
        if (Date.now() < next) return { invitationId: null };
      }
      // Reserving at display time also covers closing the tab without responding.
      const invitation = await tx.improvementSurvey.create({
        data: {
          userId,
          ...(role === 'ROLE_TEACHER' ? forms.teacher : forms.guardian),
        },
        select: { id: true },
      });
      return { invitationId: invitation.id, role };
    });
  }

  async answer(userId: string, role: SurveyRole, input: SurveyAnswer) {
    const { invitationId, ...answers } = input;
    const now = new Date();
    const { count } = await this.db.improvementSurvey.updateMany({
      where: {
        id: invitationId,
        ...(role === 'ROLE_TEACHER' ? forms.teacher : forms.guardian),
        userId,
        answeredAt: null,
        invitedAt: { gt: new Date(now.getTime() - ANSWER_VALIDITY) },
      },
      data: { ...answers, answeredAt: now },
    });
    if (!count)
      throw new ConflictException(
        'Phiếu khảo sát đã được gửi hoặc đã hết hạn.',
      );
    return { saved: true };
  }

  async report(page: number, audience: SurveyAudience) {
    const answered = { answeredAt: { not: null } };
    const where = { ...answered, ...forms[audience] };
    const [groups, items, byForm] = await this.db.$transaction(
      [
        this.db.improvementSurvey.groupBy({
          where,
          by: ['ease', 'usefulness', 'priorities'],
          _count: true,
        }),
        this.db.improvementSurvey.findMany({
          where,
          select: {
            id: true,
            role: true,
            answeredAt: true,
            ease: true,
            usefulness: true,
            priorities: true,
            suggestion: true,
          },
          orderBy: [{ answeredAt: 'desc' }, { id: 'desc' }],
          skip: (page - 1) * SURVEY_PAGE_SIZE,
          take: SURVEY_PAGE_SIZE,
        }),
        this.db.improvementSurvey.groupBy({
          where: answered,
          by: ['role', 'questionnaire'],
          _count: true,
        }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );
    const counts: Record<
      'ease' | 'usefulness' | 'priorities',
      Record<string, number>
    > = {
      ease: {},
      usefulness: {},
      priorities: {},
    };
    let total = 0;
    for (const { ease, usefulness, priorities, _count } of groups) {
      if (!ease || !usefulness) continue;
      total += _count;
      counts.ease[ease] = (counts.ease[ease] ?? 0) + _count;
      counts.usefulness[usefulness] =
        (counts.usefulness[usefulness] ?? 0) + _count;
      for (const code of priorities) {
        counts.priorities[code] = (counts.priorities[code] ?? 0) + _count;
      }
    }
    const totals = { guardian: 0, teacher: 0, legacy: 0 };
    for (const key of Object.keys(forms) as SurveyAudience[]) {
      const form = forms[key];
      totals[key] =
        byForm.find(
          (row) =>
            row.role === form.role && row.questionnaire === form.questionnaire,
        )?._count ?? 0;
    }
    return { total, totals, counts, items };
  }
}
