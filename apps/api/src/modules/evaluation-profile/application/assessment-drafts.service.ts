import { randomUUID } from 'node:crypto';
import { HttpException, Inject, Injectable, Logger } from '@nestjs/common';
import { assessmentCriterionLabels, assessmentSkillLabels } from '@lumikids/shared';
import type { AssessmentDraftMode, AssessmentSkillCode, DraftSnapshot, TeacherAssessment } from '@lumikids/shared';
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
import { localDay } from '../domain/assessment-profile.js';
import { checkAiDraftFields } from '../domain/assessment-draft-validator.js';
import { DRAFT_WRITER, type DraftWriter } from '../domain/assessment-draft-writer.js';
import { assessmentProfileRules, type AssessmentAgeGroup } from '../domain/assessment-profile-rules.js';
import { PrismaAssessmentProfileReader } from '../infrastructure/prisma-assessment-profile-reader.js';

export interface DraftSkip {
  failed?: boolean;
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

type DraftWindows = NonNullable<Awaited<ReturnType<PrismaAssessmentProfileReader['readDraftWindows']>>>;

function snapshotFor(windows: DraftWindows, scope: DraftSnapshot['scope'], code: string | null): DraftSnapshot {
  const { current, previous, contexts } = windows;
  const { ageGroup } = current;
  const rules = assessmentProfileRules;
  const bySkill: Readonly<Record<string, readonly string[]>> = rules.criteriaByAgeGroup[ageGroup];
  const codes = scope === 'SKILL' && code ? bySkill[code] : [];
  const period = (window: DraftWindows['current']) => {
    const criterion = window.criteria.find((row) => row.criterionCode === code);
    const skill = window.skills.find((row) => row.skillCode === code);
    const state = scope === 'OVERALL' ? window : scope === 'SKILL' ? skill : criterion;
    const level = state?.level ?? 'LEVEL_0';
    const score = scope === 'OVERALL' ? window.scoreCDP : scope === 'SKILL' ? skill?.scoreSS : criterion?.scoreCS;
    return {
      periodStart: window.periodStart,
      periodEnd: window.periodEnd,
      level,
      score: level === 'LEVEL_0' ? null : (score ?? null),
      sessions: window.sessions.filter(
        (row) =>
          scope === 'OVERALL' ||
          (scope === 'SKILL' ? codes.includes(row.criterionCode) : row.criterionCode === code),
      ),
    };
  };
  return {
    scope,
    code,
    ageGroup,
    contexts,
    scopeVersion: rules.scopeVersion,
    ruleVersion:
      scope === 'OVERALL'
        ? rules.ruleVersions.childDevelopmentProfile
        : scope === 'SKILL'
          ? rules.ruleVersions.skillState
          : rules.ruleVersions.criterionState,
    current: period(current),
    previous: period(previous),
  };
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
    context: { userId: string; ageGroup: string; signal: AbortSignal },
  ): Promise<DraftFields | null> {
    for (let attempt = 1; attempt <= MAX_WRITER_ATTEMPTS; attempt += 1) {
      if (context.signal.aborted) return null;
      let raw: unknown;
      let stop!: () => void;
      const expired = new Promise<null>((resolve) => {
        stop = () => resolve(null);
      });
      context.signal.addEventListener('abort', stop, { once: true });
      try {
        raw = await Promise.race([
          expired,
          this.writer.write({ ...evidence, ...context, requestId: randomUUID(), attempt }),
        ]);
        if (context.signal.aborted) return null;
      } catch {
        this.logger.warn(`assessment-drafts writer failed attempt=${attempt}`);
        continue;
      } finally {
        context.signal.removeEventListener('abort', stop);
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
    context: { userId: string; ageGroup: string; signal: AbortSignal },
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
    // One shared budget across both attempts and every worker. Reserve time for persistence.
    const signal = AbortSignal.timeout(8500);
    const viewer = { kind: 'teacher' as const, userId: teacher.userId, classId };
    const windows = await this.profiles.readDraftWindows(viewer, childId, ageGroup);
    if (!windows || !windows.current.criteria.some((row) => row.evidenceSessionCount > 0)) {
      return {
        created: [],
        skipped: [
          {
            scope: 'OVERALL',
            criterionCode: '',
            label: 'Tổng quan',
            reason: 'Chưa có phiên chơi hợp lệ trong kỳ cho nhóm tuổi này.',
          },
        ],
      };
    }
    const { current: profile, previous } = windows;
    const { periodStart, periodEnd } = profile;
    const existing = (await this.notes.list(teacher, classId, childId)).filter(
      (note) => note.classId === classId && (!note.draftAgeGroup || note.draftAgeGroup === profile.ageGroup),
    );

    if (mode === 'SUMMARY') {
      return this.createSummaryDrafts({
        signal,
        teacher,
        classId,
        childId,
        windows,
        existing,
        periodStart,
        periodEnd,
      });
    }

    const skipped: DraftSkip[] = [];
    const pending: {
      code: string;
      periodStart: string;
      periodEnd: string;
      ageGroup: string;
      evidence: DraftEvidence;
    }[] = [];

    for (const criterion of profile.criteria) {
      const code = criterion.criterionCode;
      if (!criterion.windowEnd) {
        skipped.push({
          scope: 'CRITERION',
          criterionCode: code,
          label: `CS ${code}`,
          reason: 'Chưa có kỳ bằng chứng.',
        });
        continue;
      }
      if (criterion.level === 'LEVEL_0' || criterion.evidenceSessionCount === 0) {
        skipped.push({
          scope: 'CRITERION',
          criterionCode: code,
          label: `CS ${code}`,
          reason: 'Chưa đủ bằng chứng.',
        });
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
            previous.criteria.find(
              (item) =>
                item.criterionCode === code &&
                item.level !== 'LEVEL_0' &&
                item.ruleVersion === criterion.ruleVersion &&
                item.scopeVersion === criterion.scopeVersion,
            )?.scoreCS ?? null,
            criterion.scoreCS,
          ),
        },
      });
    }

    // Compose with bounded concurrency so the whole request stays inside the browser's wait.
    const contents = await mapWithConcurrency(pending, DRAFT_CONCURRENCY, (item) =>
      this.composeContent(item.evidence, { userId: teacher.userId, ageGroup: item.ageGroup, signal }),
    );
    const created: TeacherAssessment[] = [];
    for (const [index, item] of pending.entries()) {
      try {
        created.push(
          await this.notes.create(teacher, classId, childId, {
            scope: 'CRITERION',
            criterionCode: item.code,
            periodStart: item.periodStart,
            periodEnd: item.periodEnd,
            content: contents[index].content,
            evidence: {
              ...snapshotFor(windows, 'CRITERION', item.code),
              source: contents[index].source === 'template' ? 'TEMPLATE' : this.writer.source,
            },
          }),
        );
      } catch (error) {
        if (error instanceof HttpException) throw error;
        this.logger.error('DRAFT_SAVE_FAILED');
        skipped.push({
          scope: 'CRITERION',
          criterionCode: item.code,
          label: 'CS ' + item.code,
          failed: true,
          reason: 'Chưa lưu được bản nháp. Hãy thử lại.',
        });
      }
    }

    // Counts only: no child name, no content (BR-07/BR-08).
    this.logger.log(
      `assessment-drafts mode=CRITERIA class=${classId} ageGroup=${profile.ageGroup} created=${created.length} skipped=${skipped.length}`,
    );
    return { created, skipped };
  }

  private async createSummaryDrafts(params: {
    signal: AbortSignal;
    teacher: Principal;
    classId: string;
    childId: string;
    windows: DraftWindows;
    existing: TeacherAssessment[];
    periodStart: string;
    periodEnd: string;
  }): Promise<AssessmentDraftsResult> {
    const { teacher, classId, childId, windows, existing, periodStart, periodEnd } = params;
    const skipped: DraftSkip[] = [];
    const { current: primary, previous: priorProfile } = windows;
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
    const grandDays = new Set<string>();
    const daysByCriterion = new Map<string, Set<string>>();
    for (const session of primary.sessions) {
      const days = daysByCriterion.get(session.criterionCode) ?? new Set<string>();
      days.add(localDay(Date.parse(session.completedAt)));
      daysByCriterion.set(session.criterionCode, days);
    }
    let grandTasks = 0;

    for (const skillCode of assessmentProfileRules.skillCodes) {
      const inScopeCodes: readonly string[] = scopeMap[skillCode] ?? [];
      const skillState = skillsByCode.get(skillCode);
      const sufficient = [];
      const missingCodes: string[] = [];
      let skillSessions = 0;
      const skillDays = new Set<string>();
      let skillTasks = 0;

      for (const code of inScopeCodes) {
        const row = criteriaByCode.get(code);
        if (row && row.evidenceSessionCount > 0) {
          skillSessions += row.evidenceSessionCount;
          for (const day of daysByCriterion.get(code) ?? []) {
            skillDays.add(day);
            grandDays.add(day);
          }
          skillTasks += row.evidenceTaskCount;
        }
        if (row && row.level !== 'LEVEL_0' && row.evidenceSessionCount > 0) {
          sufficient.push({ criterionCode: code, level: row.level, scoreCS: row.scoreCS });
        } else {
          missingCodes.push(code);
        }
      }

      grandSessions += skillSessions;
      grandTasks += skillTasks;

      const skillLevel = skillState?.level ?? 'LEVEL_0';
      const computedScore = skillLevel === 'LEVEL_0' ? null : (skillState?.scoreSS ?? null);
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

      const priorSkill = priorSkillsByCode.get(skillCode);
      const priorScore =
        priorSkill &&
        priorSkill.level !== 'LEVEL_0' &&
        priorSkill.ruleVersion === skillState?.ruleVersion &&
        priorSkill.scopeVersion === skillState?.scopeVersion
          ? priorSkill.scoreSS
          : null;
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
        maxDays: skillDays.size,
        totalTasks: skillTasks,
        trend,
      };
      const aiEvidence: DraftEvidence | null =
        skillLevel !== 'LEVEL_0' && computedScore !== null && missingCodes.length === 0
          ? {
              criterionLabel: `Chuẩn ${skillCode} · ${skillLabel}`,
              level: skillLevel,
              scoreCS: computedScore,
              evidenceSessionCount: skillSessions,
              evidenceDayCount: skillDays.size,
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
      const scoreCDP = primary.level === 'LEVEL_0' ? null : (primary.scoreCDP ?? null);
      const levelCDP = primary.level ?? 'LEVEL_0';
      const priorScoreCDP =
        priorProfile.level !== 'LEVEL_0' &&
        priorProfile.ruleVersion === primary.ruleVersion &&
        priorProfile.scopeVersion === primary.scopeVersion
          ? (priorProfile.scoreCDP ?? null)
          : null;
      const trend = trendFrom(priorScoreCDP, scoreCDP);
      const overallInput: OverallDraftInput = {
        ageGroup: primary.ageGroup,
        level: levelCDP,
        scoreCDP,
        periodStart,
        periodEnd,
        skills: overallSkillBriefs,
        totalSessions: grandSessions,
        maxDays: grandDays.size,
        totalTasks: grandTasks,
        trend,
      };
      const aiEvidence: DraftEvidence | null =
        levelCDP !== 'LEVEL_0' &&
        scoreCDP !== null &&
        overallSkillBriefs.every((skill) => skill.level !== 'LEVEL_0')
          ? {
              criterionLabel: `Tổng quan Nhận thức (${primary.ageGroup} tuổi)`,
              level: levelCDP,
              scoreCS: scoreCDP,
              evidenceSessionCount: grandSessions,
              evidenceDayCount: grandDays.size,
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
        ? await this.requestWriterFields(item.aiEvidence, {
            userId: teacher.userId,
            ageGroup: primary.ageGroup,
            signal: params.signal,
          })
        : null;
      const content =
        item.kind === 'OVERALL'
          ? buildOverallDraftContent(item.input, fields ?? undefined)
          : buildSkillDraftContent(item.input, fields ?? undefined);
      return { item, content, source: fields ? this.writer.source : ('TEMPLATE' as const) };
    });

    const created: TeacherAssessment[] = [];
    for (const { item, content, source } of rendered) {
      try {
        created.push(
          await this.notes.create(teacher, classId, childId, {
            scope: item.kind,
            ...(item.kind === 'SKILL' ? { skillCode: item.skillCode } : {}),
            periodStart,
            periodEnd,
            content,
            evidence: {
              ...snapshotFor(windows, item.kind, item.kind === 'SKILL' ? item.skillCode : null),
              source,
            },
          }),
        );
      } catch (error) {
        if (error instanceof HttpException) throw error;
        this.logger.error('DRAFT_SAVE_FAILED');
        skipped.push({
          scope: item.kind,
          criterionCode: '',
          skillCode: item.kind === 'SKILL' ? item.skillCode : null,
          label: item.kind === 'SKILL' ? 'Chuẩn ' + item.skillCode : 'Tổng quan',
          failed: true,
          reason: 'Chưa lưu được bản nháp. Hãy thử lại.',
        });
      }
    }

    this.logger.log(
      `assessment-drafts mode=SUMMARY class=${classId} ageGroup=${primary.ageGroup} created=${created.length} skipped=${skipped.length}`,
    );
    return { created, skipped };
  }
}
