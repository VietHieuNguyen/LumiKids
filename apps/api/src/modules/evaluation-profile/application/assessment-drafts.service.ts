import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { assessmentCriterionLabels, assessmentSkillLabels } from '@lumikids/shared';
import type { AssessmentDraftMode, AssessmentSkillCode, TeacherAssessment } from '@lumikids/shared';
import type { Principal } from '../../../common/security/principal.js';
import { TeacherAssessmentsService } from '../../classrooms/teacher-assessments.service.js';
import {
  buildDraftContent,
  buildDraftFromFields,
  buildOverallDraftContent,
  buildSkillDraftContent,
  trendFrom,
  type DraftEvidence,
  type DraftFields,
  type OverallDraftInput,
  type OverallSkillBrief,
  type SkillDraftInput,
} from '../domain/assessment-draft-text.js';
import { checkAiDraftFields } from '../domain/assessment-draft-validator.js';
import { DRAFT_WRITER, type DraftWriter } from '../domain/assessment-draft-writer.js';
import {
  assessmentProfileRules,
  levelForScore,
  type AssessmentAgeGroup,
} from '../domain/assessment-profile-rules.js';
import { PrismaAssessmentProfileReader } from '../infrastructure/prisma-assessment-profile-reader.js';

export interface DraftSkip {
  scope?: 'CRITERION' | 'SKILL' | 'OVERALL';
  skillCode?: string | null;
  criterionCode: string;
  label?: string;
  reason: string;
}

export interface AssessmentDraftsResult {
  created: TeacherAssessment[];
  skipped: DraftSkip[];
}

const DAY_MS = 24 * 60 * 60 * 1000;
/** A note for the same target whose period overlaps by this many days or more is treated as already written. */
const NEAR_DUPLICATE_DAYS = 20;
const EVIDENCE_WINDOW_DAYS = 30;
/** At most two writer calls per request (CLAUDE.md); then the teacher writes by hand or the template is used. */
const MAX_WRITER_ATTEMPTS = 2;
/** Targets composed in parallel; keeps a multi-draft request near two rounds of model calls. */
const DRAFT_CONCURRENCY = 3;

const CLASSROOM_ONLY_BY_SKILL: Readonly<Record<string, readonly string[]>> = {
  '17': ['50', '52'],
};

async function mapWithConcurrency<T, R>(items: T[], limit: number, task: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = Array.from({ length: items.length });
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
 * FR-3.2: AI-assisted DRAFT notes over the child's 30-day evidence window.
 * Supports:
 * - mode = 'SUMMARY': 1 OVERALL child summary + 3 SKILL summaries (Chuẩn 15, 16, 17), explicitly listing missing criteria.
 * - mode = 'CRITERIA': 1 CRITERION note per criterion with sufficient evidence (original behavior).
 */
@Injectable()
export class AssessmentDraftsService {
  private readonly logger = new Logger(AssessmentDraftsService.name);

  constructor(
    private readonly profiles: PrismaAssessmentProfileReader,
    private readonly notes: TeacherAssessmentsService,
    @Inject(DRAFT_WRITER) private readonly writer: DraftWriter,
  ) {}

  /** Asks the writer up to twice; returns validated DraftFields or null so caller falls back to template. */
  private async requestWriterFields(
    evidence: DraftEvidence,
    context: { userId: string; ageGroup: string },
  ): Promise<DraftFields | null> {
    for (let attempt = 1; attempt <= MAX_WRITER_ATTEMPTS; attempt += 1) {
      let raw: unknown;
      try {
        raw = await this.writer.write({ ...evidence, ...context, requestId: randomUUID(), attempt });
      } catch {
        this.logger.warn(`assessment-drafts writer failed attempt=${attempt}`);
        continue;
      }
      const check = checkAiDraftFields(raw, evidence);
      if (check.ok) return raw as DraftFields;
      this.logger.warn(`assessment-drafts writer rejected attempt=${attempt} reasons=${check.reasons.length}`);
    }
    return null;
  }

  /** Asks the writer up to twice; output that fails the checks is never used. Falls back to the template. */
  private async composeContent(
    evidence: DraftEvidence,
    context: { userId: string; ageGroup: string },
  ): Promise<{ content: string; source: 'writer' | 'template' }> {
    const fields = await this.requestWriterFields(evidence, context);
    if (fields) {
      return { content: buildDraftFromFields(evidence, fields), source: 'writer' };
    }
    return { content: buildDraftContent(evidence), source: 'template' };
  }

  async createDrafts(
    teacher: Principal,
    classId: string,
    childId: string,
    ageGroup?: AssessmentAgeGroup,
    mode: AssessmentDraftMode = 'CRITERIA',
  ): Promise<AssessmentDraftsResult> {
    const viewer = { kind: 'teacher' as const, userId: teacher.userId, classId };
    const response = await this.profiles.read(viewer, childId, ageGroup);
    const existing = await this.notes.list(teacher, classId, childId);
    // One shared period for the whole batch: the 30 days up to today (Vietnam time, system.md 6.3.2).
    const today = localToday();
    const periodEnd = today;
    const periodStart = shiftDate(today, -(EVIDENCE_WINDOW_DAYS - 1));
    // The window that ends a month earlier: the comparison point for the trend bullet.
    const prior = await this.profiles.read(
      viewer,
      childId,
      ageGroup,
      new Date(Date.parse(`${today}T00:00:00.000Z`) - 30 * DAY_MS),
    );

    if (mode === 'SUMMARY') {
      return this.createSummaryDrafts({
        teacher,
        classId,
        childId,
        ageGroup,
        profiles: response.profiles,
        priorProfiles: prior?.profiles ?? [],
        existing,
        periodStart,
        periodEnd,
      });
    }

    const skipped: DraftSkip[] = [];
    const pending: { code: string; periodStart: string; periodEnd: string; ageGroup: string; evidence: DraftEvidence }[] = [];

    for (const profile of response.profiles) {
      for (const criterion of profile.criteria) {
        const code = criterion.criterionCode;
        if (!criterion.windowEnd) {
          skipped.push({ scope: 'CRITERION', criterionCode: code, label: `CS ${code}`, reason: 'Chưa có kỳ bằng chứng.' });
          continue;
        }
        if (criterion.level === 'LEVEL_0' || criterion.evidenceSessionCount === 0) {
          skipped.push({ scope: 'CRITERION', criterionCode: code, label: `CS ${code}`, reason: 'Chưa đủ bằng chứng.' });
          continue;
        }
        const duplicate = existing.some(
          (note) =>
            (note.scope ?? 'CRITERION') === 'CRITERION' &&
            note.criterionCode === code &&
            overlapDays(note.periodStart, note.periodEnd, periodStart, periodEnd) >= NEAR_DUPLICATE_DAYS,
        );
        if (duplicate) {
          skipped.push({
            scope: 'CRITERION',
            criterionCode: code,
            label: `CS ${code}`,
            reason: 'Đã có nhận xét gần đúng cho kỳ này.',
          });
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
          scope: 'CRITERION',
          criterionCode: item.code,
          periodStart: item.periodStart,
          periodEnd: item.periodEnd,
          content: contents[index].content,
        }),
      );
    }

    // Counts only: no child name, no content (BR-07/BR-08).
    this.logger.log(
      `assessment-drafts mode=CRITERIA class=${classId} ageGroup=${ageGroup ?? 'all'} created=${created.length} skipped=${skipped.length}`,
    );
    return { created, skipped };
  }

  private async createSummaryDrafts(params: {
    teacher: Principal;
    classId: string;
    childId: string;
    ageGroup?: AssessmentAgeGroup;
    profiles: Awaited<ReturnType<PrismaAssessmentProfileReader['read']>>['profiles'];
    priorProfiles: Awaited<ReturnType<PrismaAssessmentProfileReader['read']>>['profiles'];
    existing: TeacherAssessment[];
    periodStart: string;
    periodEnd: string;
  }): Promise<AssessmentDraftsResult> {
    const { teacher, classId, childId, profiles, priorProfiles, existing, periodStart, periodEnd } = params;
    const skipped: DraftSkip[] = [];
    const primary = profiles[0];
    if (!primary) {
      return { created: [], skipped: [{ scope: 'OVERALL', criterionCode: '', label: 'Tổng quan', reason: 'Chưa có hồ sơ đánh giá.' }] };
    }

    const priorProfile = priorProfiles.find((item) => item.ageGroup === primary.ageGroup);
    const criteriaByCode = new Map(primary.criteria.map((c) => [c.criterionCode, c]));
    const skillsByCode = new Map((primary.skills ?? []).map((s) => [s.skillCode, s]));
    const priorSkillsByCode = new Map((priorProfile?.skills ?? []).map((s) => [s.skillCode, s]));
    const scopeMap = assessmentProfileRules.criteriaByAgeGroup[primary.ageGroup];

    type PendingSummary =
      | { kind: 'SKILL'; skillCode: AssessmentSkillCode; input: SkillDraftInput; aiEvidence: DraftEvidence | null }
      | { kind: 'OVERALL'; input: OverallDraftInput; aiEvidence: DraftEvidence | null };

    const pending: PendingSummary[] = [];
    const overallSkillBriefs: OverallSkillBrief[] = [];
    let grandSessions = 0;
    let grandMaxDays = 0;
    let grandTasks = 0;

    for (const skillCode of assessmentProfileRules.skillCodes) {
      const inScopeCodes: readonly string[] = scopeMap[skillCode] ?? [];
      const skillState = skillsByCode.get(skillCode);
      const sufficient = [];
      const missingCodes: string[] = [];
      let skillSessions = 0;
      let skillMaxDays = 0;
      let skillTasks = 0;

      for (const code of inScopeCodes) {
        const row = criteriaByCode.get(code);
        if (row && row.level !== 'LEVEL_0' && row.evidenceSessionCount > 0) {
          sufficient.push({ criterionCode: code, level: row.level, scoreCS: row.scoreCS });
          skillSessions += row.evidenceSessionCount;
          skillMaxDays = Math.max(skillMaxDays, row.evidenceDayCount);
          skillTasks += row.evidenceTaskCount;
        } else {
          missingCodes.push(code);
        }
      }

      grandSessions += skillSessions;
      grandMaxDays = Math.max(grandMaxDays, skillMaxDays);
      grandTasks += skillTasks;

      const computedScore =
        skillState?.scoreSS ??
        (missingCodes.length === 0 && sufficient.length > 0 && sufficient.every((c) => c.scoreCS !== null)
          ? sufficient.reduce((sum, c) => sum + (c.scoreCS ?? 0), 0) / sufficient.length
          : null);
      const skillLevel =
        skillState?.level ?? (missingCodes.length === 0 ? levelForScore(computedScore) : 'LEVEL_0');
      const skillLabel = assessmentSkillLabels[skillCode] ?? `Chuẩn ${skillCode}`;

      overallSkillBriefs.push({
        skillCode,
        skillLabel,
        level: skillLevel,
        scoreSS: computedScore,
        sufficientCount: sufficient.length,
        totalInScope: inScopeCodes.length,
        missingCodes,
      });

      const duplicate = existing.some(
        (note) =>
          note.scope === 'SKILL' &&
          note.skillCode === skillCode &&
          overlapDays(note.periodStart, note.periodEnd, periodStart, periodEnd) >= NEAR_DUPLICATE_DAYS,
      );
      if (duplicate) {
        skipped.push({
          scope: 'SKILL',
          skillCode,
          criterionCode: '',
          label: `Chuẩn ${skillCode}`,
          reason: 'Đã có nhận xét gần đúng cho kỳ này.',
        });
        continue;
      }

      const priorScore = priorSkillsByCode.get(skillCode)?.scoreSS ?? null;
      const trend = trendFrom(priorScore, computedScore);
      const input: SkillDraftInput = {
        skillCode,
        skillLabel,
        level: skillLevel,
        scoreSS: computedScore,
        periodStart,
        periodEnd,
        sufficient,
        missingCodes,
        classroomOnlyCodes: [...(CLASSROOM_ONLY_BY_SKILL[skillCode] ?? [])],
        totalSessions: skillSessions,
        maxDays: skillMaxDays,
        totalTasks: skillTasks,
        trend,
      };
      const avgSufficientScore =
        sufficient.length > 0 && sufficient.every((c) => c.scoreCS !== null)
          ? sufficient.reduce((sum, c) => sum + (c.scoreCS ?? 0), 0) / sufficient.length
          : null;
      const aiEvidence: DraftEvidence | null =
        sufficient.length > 0
          ? {
              criterionLabel: `Chuẩn ${skillCode} · ${skillLabel}`,
              level: skillLevel !== 'LEVEL_0' ? skillLevel : levelForScore(avgSufficientScore),
              scoreCS: computedScore ?? avgSufficientScore,
              evidenceSessionCount: skillSessions,
              evidenceDayCount: skillMaxDays,
              evidenceTaskCount: skillTasks,
              periodStart,
              periodEnd,
              ruleVersion: assessmentProfileRules.ruleVersions.skillState,
              trend,
            }
          : null;

      pending.push({ kind: 'SKILL', skillCode: skillCode as AssessmentSkillCode, input, aiEvidence });
    }

    const overallDuplicate = existing.some(
      (note) =>
        note.scope === 'OVERALL' &&
        overlapDays(note.periodStart, note.periodEnd, periodStart, periodEnd) >= NEAR_DUPLICATE_DAYS,
    );
    if (overallDuplicate) {
      skipped.push({
        scope: 'OVERALL',
        criterionCode: '',
        label: 'Tổng quan',
        reason: 'Đã có nhận xét gần đúng cho kỳ này.',
      });
    } else {
      const scoreCDP = primary.scoreCDP ?? null;
      const levelCDP = primary.level ?? 'LEVEL_0';
      const priorScoreCDP = priorProfile?.scoreCDP ?? null;
      const trend = trendFrom(priorScoreCDP, scoreCDP);
      const overallInput: OverallDraftInput = {
        ageGroup: primary.ageGroup,
        level: levelCDP,
        scoreCDP,
        periodStart,
        periodEnd,
        skills: overallSkillBriefs,
        totalSessions: grandSessions,
        maxDays: grandMaxDays,
        totalTasks: grandTasks,
        trend,
      };
      const sufficientSkillScores = overallSkillBriefs
        .map((s) => s.scoreSS)
        .filter((s): s is number => s !== null);
      const fallbackScore =
        sufficientSkillScores.length > 0
          ? sufficientSkillScores.reduce((a, b) => a + b, 0) / sufficientSkillScores.length
          : null;
      const aiEvidence: DraftEvidence | null =
        grandSessions > 0
          ? {
              criterionLabel: `Tổng quan Nhận thức (${primary.ageGroup} tuổi)`,
              level: levelCDP !== 'LEVEL_0' ? levelCDP : levelForScore(fallbackScore),
              scoreCS: scoreCDP ?? fallbackScore,
              evidenceSessionCount: grandSessions,
              evidenceDayCount: grandMaxDays,
              evidenceTaskCount: grandTasks,
              periodStart,
              periodEnd,
              ruleVersion: assessmentProfileRules.ruleVersions.childDevelopmentProfile,
              trend,
            }
          : null;
      pending.unshift({ kind: 'OVERALL', input: overallInput, aiEvidence });
    }

    const rendered = await mapWithConcurrency(pending, DRAFT_CONCURRENCY, async (item) => {
      const fields = item.aiEvidence
        ? await this.requestWriterFields(item.aiEvidence, { userId: teacher.userId, ageGroup: primary.ageGroup })
        : null;
      const content =
        item.kind === 'OVERALL'
          ? buildOverallDraftContent(item.input, fields ?? undefined)
          : buildSkillDraftContent(item.input, fields ?? undefined);
      return { item, content };
    });

    const created: TeacherAssessment[] = [];
    for (const { item, content } of rendered) {
      created.push(
        await this.notes.create(teacher, classId, childId, {
          scope: item.kind,
          ...(item.kind === 'SKILL' ? { skillCode: item.skillCode } : {}),
          periodStart,
          periodEnd,
          content,
        }),
      );
    }

    this.logger.log(
      `assessment-drafts mode=SUMMARY class=${classId} ageGroup=${params.ageGroup ?? 'all'} created=${created.length} skipped=${skipped.length}`,
    );
    return { created, skipped };
  }
}
