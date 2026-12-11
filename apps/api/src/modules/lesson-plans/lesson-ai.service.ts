import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import {
  fitBlockMinutes,
  lessonAiDraftContentSchema,
  lessonAiRewriteContentSchema,
  lessonGameTypesForSkill,
} from '@lumikids/shared';
import type { LessonAiDraft, LessonAiDraftRequest, LessonAiRewrite, LessonAiRewriteRequest } from '@lumikids/shared';
import aiConfig from '../../common/config/ai.config.js';
import { ApiProblem } from '../../common/http/api-problem.js';
import type { Principal } from '../../common/security/principal.js';
import { LESSON_AI_WRITER, LessonAiCallError } from './lesson-ai.writer.js';
import type { LessonAiCall, LessonAiWriter } from './lesson-ai.writer.js';
import { LessonPlansRepository } from './lesson-plans.repository.js';

/** At most two model calls per request (CLAUDE.md). */
const MAX_ATTEMPTS = 2;
/** Less time than this is not enough for another answer. */
const MIN_CALL_MS = 3000;

const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/g;
const PHONE = /(?<!\d)(?:\+?84|0)(?:[\s.-]?\d){8,10}(?!\d)/g;
const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Removes what names a child directly before text leaves the system (BR-08). Only full names are
 * matched: a one-word name such as "An" is also an ordinary word, so the form asks not to type names.
 */
export function redactIdentifiers(text: string, names: readonly string[]): string {
  let result = text.normalize('NFC').replace(EMAIL, '[đã ẩn]').replace(PHONE, '[đã ẩn]');
  const full = [...new Set(names.map((name) => name.normalize('NFC').trim().replace(/\s+/g, ' ')))]
    .filter((name) => name.includes(' '))
    .sort((a, b) => b.length - a.length);
  for (const name of full)
    result = result.replace(
      new RegExp(`(?<![\\p{L}\\p{M}])${name.split(' ').map(escape).join('\\s+')}(?![\\p{L}\\p{M}])`, 'giu'),
      'bé',
    );
  return result;
}

/** AI help for lesson plans. Nothing is saved here: the teacher reviews the text and saves it (UC-AI-01, 02). */
@Injectable()
export class LessonAiService {
  private readonly inFlight = new Set<string>();
  constructor(
    private readonly repository: LessonPlansRepository,
    @Inject(LESSON_AI_WRITER) private readonly writer: LessonAiWriter,
    @Inject(aiConfig.KEY) private readonly config: ConfigType<typeof aiConfig>,
  ) {}

  async draft(teacher: Principal, input: LessonAiDraftRequest): Promise<LessonAiDraft> {
    return this.once(teacher, async () => {
      const { ageGroup, skill } = await this.labels(input.ageGroupId, input.skillCode);
      if (!ageGroup || !skill) throw new ApiProblem('AGE_GROUP_INVALID');
      const clean = await this.cleaner(teacher);
      const games = lessonGameTypesForSkill(input.skillCode).map(({ gameType, name }) => ({ gameType, name }));
      const payload = {
        topic: clean(input.topic),
        ageGroup,
        skill,
        durationMinutes: input.durationMinutes,
        notes: clean(input.notes),
        games,
      };
      const { requestId, value } = await this.ask(
        teacher,
        (call) => this.writer.draft(payload, call),
        (raw) => {
          const parsed = lessonAiDraftContentSchema.safeParse(raw);
          if (!parsed.success) return null;
          const known = parsed.data.blocks.every(
            (block) => block.gameType === null || games.some((game) => game.gameType === block.gameType),
          );
          return known ? parsed.data : null;
        },
      );
      const minutes = fitBlockMinutes(value.blocks.map((block) => block.durationMinutes), input.durationMinutes);
      return {
        ...value,
        blocks: value.blocks.map((block, index) => ({ ...block, durationMinutes: minutes[index] })),
        requestId,
      };
    });
  }

  async rewrite(teacher: Principal, lessonPlanId: string, input: LessonAiRewriteRequest): Promise<LessonAiRewrite> {
    if (!(await this.repository.find(teacher.userId, lessonPlanId))) throw new ApiProblem('LESSON_PLAN_NOT_FOUND');
    return this.once(teacher, async () => {
      const labels = await this.labels(input.ageGroupId, input.skillCode);
      const clean = await this.cleaner(teacher);
      const payload = {
        section: input.section,
        text: clean(input.text).slice(0, 4000),
        instruction: clean(input.instruction).slice(0, 500),
        title: clean(input.title).slice(0, 200),
        topic: clean(input.topic).slice(0, 200),
        ...labels,
        activityTitle: clean(input.activityTitle).slice(0, 200),
      };
      const { requestId, value } = await this.ask(
        teacher,
        (call) => this.writer.rewrite(payload, call),
        (raw) => lessonAiRewriteContentSchema.safeParse(raw).data ?? null,
      );
      return { requestId, text: value.text };
    });
  }

  private async labels(ageGroupId: string | null, skillCode: string | null) {
    const names = await this.repository.promptLabels(ageGroupId, skillCode);
    return { ageGroup: names.ageGroup, skill: skillCode && names.skill ? { code: skillCode, name: names.skill } : null };
  }

  private async cleaner(teacher: Principal) {
    const names = await this.repository.childNamesOfTeacher(teacher.userId);
    return (text: string) => redactIdentifiers(text, names);
  }

  private async once<T>(teacher: Principal, run: () => Promise<T>): Promise<T> {
    if (this.inFlight.has(teacher.userId)) throw new ApiProblem('LESSON_AI_BUSY');
    this.inFlight.add(teacher.userId);
    try {
      return await run();
    } finally {
      this.inFlight.delete(teacher.userId);
    }
  }

  /** Retries once for an unusable answer or a passing failure, never past the request deadline. */
  private async ask<T>(
    teacher: Principal,
    send: (call: LessonAiCall) => Promise<unknown>,
    check: (raw: unknown) => T | null,
  ): Promise<{ requestId: string; value: T }> {
    const requestId = randomUUID();
    const deadline = Date.now() + this.config.requestDeadlineMs;
    let problem = new ApiProblem('LESSON_AI_OUTPUT_INVALID');
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
      const timeoutMs = deadline - Date.now();
      if (timeoutMs < MIN_CALL_MS) break;
      try {
        const value = check(await send({ userId: teacher.userId, requestId, attempt, timeoutMs }));
        if (value !== null) return { requestId, value };
        problem = new ApiProblem('LESSON_AI_OUTPUT_INVALID');
      } catch (error) {
        if (!(error instanceof LessonAiCallError)) throw error;
        problem = new ApiProblem(error.code === 'AI_OUTPUT_INVALID' ? 'LESSON_AI_OUTPUT_INVALID' : error.code);
        if (!error.retryable) break;
      }
    }
    throw problem;
  }
}
