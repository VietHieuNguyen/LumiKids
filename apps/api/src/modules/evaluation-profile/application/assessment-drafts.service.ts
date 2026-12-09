import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { assessmentCriterionLabels } from '@lumikids/shared';
import type { TeacherAssessment } from '@lumikids/shared';
import type { Principal } from '../../../common/security/principal.js';
import { TeacherAssessmentsService } from '../../classrooms/teacher-assessments.service.js';
import { buildDraftContent, buildDraftFromFields, trendFrom, type DraftEvidence, type DraftFields } from '../domain/assessment-draft-text.js';
import { checkAiDraftFields } from '../domain/assessment-draft-validator.js';
import { DRAFT_WRITER, type DraftWriter } from '../domain/assessment-draft-writer.js';
import type { AssessmentAgeGroup } from '../domain/assessment-profile-rules.js';
import { PrismaAssessmentProfileReader } from '../infrastructure/prisma-assessment-profile-reader.js';

export interface DraftSkip {
  criterionCode: string;
  reason: string;
}

export interface AssessmentDraftsResult {
  created: TeacherAssessment[];
  skipped: DraftSkip[];
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** A note for the same criterion whose period overlaps by this many days or more is treated as already written. */
const NEAR_DUPLICATE_DAYS = 20;
const EVIDENCE_WINDOW_DAYS = 30;
/** At most two writer calls per request (CLAUDE.md); then the teacher writes by hand or the template is used. */
const MAX_WRITER_ATTEMPTS = 2;
/** Criteria composed in parallel; keeps a 5-criterion request near two rounds of model calls. */
const DRAFT_CONCURRENCY = 3;

async function mapWithConcurrency<T, R>(items: T[], limit: number, task: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      results[index] = await task(items[index]);
    }
  });
  await Promise.all(workers);
  return results;
}

function overlapDays(aStart: string, aEnd: string, bStart: string, bEnd: string): number {
  const start = Math.max(Date.parse(aStart), Date.parse(bStart));
  const end = Math.min(Date.parse(aEnd), Date.parse(bEnd));
  return end < start ? 0 : Math.round((end - start) / DAY_MS) + 1;
}

function localToday(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
}

function shiftDate(day: string, days: number): string {
  return new Date(Date.parse(`${day}T00:00:00.000Z`) + days * DAY_MS)
    .toISOString()
    .slice(0, 10);
}

/**
 * FR-3.2 (mock provider): one DRAFT note per criterion with evidence in the child's 30-day window.
 * Only the class teacher may request it (BR-03, via TeacherAssessmentsService). Existing notes for the
 * same criterion and period are skipped, so a repeated request creates nothing twice (BR-20).
 */
@Injectable()
export class AssessmentDraftsService {
  private readonly logger = new Logger(AssessmentDraftsService.name);

  constructor(
    private readonly profiles: PrismaAssessmentProfileReader,
    private readonly notes: TeacherAssessmentsService,
    @Inject(DRAFT_WRITER) private readonly writer: DraftWriter,
  ) {}

  /** Asks the writer up to twice; output that fails the checks is never used. Falls back to the template. */
  private async composeContent(
    evidence: DraftEvidence,
    context: { userId: string; ageGroup: string },
  ): Promise<{ content: string; source: 'writer' | 'template' }> {
    for (let attempt = 1; attempt <= MAX_WRITER_ATTEMPTS; attempt += 1) {
      let raw: unknown;
      try {
        raw = await this.writer.write({ ...evidence, ...context, requestId: randomUUID(), attempt });
      } catch {
        this.logger.warn(`assessment-drafts writer failed attempt=${attempt}`);
        continue;
      }
      const check = checkAiDraftFields(raw, evidence);
      if (check.ok) {
        return { content: buildDraftFromFields(evidence, raw as DraftFields), source: 'writer' };
      }
      this.logger.warn(`assessment-drafts writer rejected attempt=${attempt} reasons=${check.reasons.length}`);
    }
    return { content: buildDraftContent(evidence), source: 'template' };
  }

  async createDrafts(
    teacher: Principal,
    classId: string,
    childId: string,
    ageGroup?: AssessmentAgeGroup,
  ): Promise<AssessmentDraftsResult> {
    const response = await this.profiles.read(
      { kind: 'teacher', userId: teacher.userId, classId },
      childId,
      ageGroup,
    );
    const existing = await this.notes.list(teacher, classId, childId);
    const viewer = { kind: 'teacher' as const, userId: teacher.userId, classId };
    // One shared period for the whole batch: the 30 days up to today (Vietnam time, system.md 6.3.2).
    const today = localToday();
    const periodEnd = today;
    const periodStart = shiftDate(today, -(EVIDENCE_WINDOW_DAYS - 1));
    // The window that ends a month earlier: the comparison point for the trend bullet.
    const prior = await this.profiles.read(viewer, childId, ageGroup, new Date(Date.parse(`${today}T00:00:00.000Z`) - 30 * DAY_MS));
    const skipped: DraftSkip[] = [];
    const pending: { code: string; periodStart: string; periodEnd: string; ageGroup: string; evidence: DraftEvidence }[] = [];

    for (const profile of response.profiles) {
      for (const criterion of profile.criteria) {
        const code = criterion.criterionCode;
        if (!criterion.windowEnd) {
          skipped.push({ criterionCode: code, reason: 'Chưa có kỳ bằng chứng.' });
          continue;
        }
        if (criterion.level === 'LEVEL_0' || criterion.evidenceSessionCount === 0) {
          skipped.push({ criterionCode: code, reason: 'Chưa đủ bằng chứng.' });
          continue;
        }
        const duplicate = existing.some(
          (note) =>
            note.criterionCode === code &&
            overlapDays(note.periodStart, note.periodEnd, periodStart, periodEnd) >= NEAR_DUPLICATE_DAYS,
        );
        if (duplicate) {
          skipped.push({ criterionCode: code, reason: 'Đã có nhận xét gần đúng cho kỳ này.' });
          continue;
        }
        pending.push({
          code,
          periodStart,
          periodEnd,
          ageGroup: profile.ageGroup,
          evidence: {
            criterionLabel: assessmentCriterionLabels[code] ?? `Chỉ số ${code}`,
            level: criterion.level,
            scoreCS: criterion.scoreCS,
            evidenceSessionCount: criterion.evidenceSessionCount,
            evidenceDayCount: criterion.evidenceDayCount,
            evidenceTaskCount: criterion.evidenceTaskCount,
            periodStart,
            periodEnd,
            ruleVersion: criterion.ruleVersion,
            trend: trendFrom(
              prior?.profiles.find((item) => item.ageGroup === profile.ageGroup)?.criteria.find((item) => item.criterionCode === code)?.scoreCS ?? null,
              criterion.scoreCS,
            ),
          },
        });
      }
    }

    // Compose with bounded concurrency so the whole request stays inside the browser's wait.
    const contents = await mapWithConcurrency(pending, DRAFT_CONCURRENCY, (item) =>
      this.composeContent(item.evidence, { userId: teacher.userId, ageGroup: item.ageGroup }),
    );
    const created: TeacherAssessment[] = [];
    for (const [index, item] of pending.entries()) {
      created.push(
        await this.notes.create(teacher, classId, childId, {
          criterionCode: item.code,
          periodStart: item.periodStart,
          periodEnd: item.periodEnd,
          content: contents[index].content,
        }),
      );
    }

    // Counts only: no child name, no content (BR-07/BR-08).
    this.logger.log(
      `assessment-drafts class=${classId} ageGroup=${ageGroup ?? 'all'} created=${created.length} skipped=${skipped.length}`,
    );
    return { created, skipped };
  }
}
