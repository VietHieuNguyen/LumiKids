import { z } from "zod";
import { ACTIVITY_CATALOG } from "./activity-catalog.js";
import type { CatalogActivity } from "./activity-catalog.js";
import { gameTypeSchema } from "./game-content/common.js";
import type { CreateLessonPlanInput } from "./lesson-plan.js";

/** Shown on every text written by the model (UC-AI-01 AC-04). */
export const LESSON_AI_LABEL = "Gợi ý AI - cần giáo viên xem xét";
export const LESSON_AI_MAX_BLOCKS = 8;
export const LESSON_AI_MIN_MINUTES = 10;
export const LESSON_AI_MAX_MINUTES = 120;

const required = (max: number) => z.string().trim().min(1).max(max);
const optional = (max: number) => z.string().trim().max(max).default("");
/** Curriculum scope of the product: Chuẩn 15–17. */
const skillCode = z.enum(["15", "16", "17"]);

export const lessonAiDraftRequestSchema = z
  .object({
    topic: required(200),
    ageGroupId: required(20),
    skillCode,
    durationMinutes: z.number().int().min(LESSON_AI_MIN_MINUTES).max(LESSON_AI_MAX_MINUTES),
    notes: optional(1000),
  })
  .strict();

/** What the model must return; a missing or empty section makes the whole draft invalid (AC-05). */
export const lessonAiDraftContentSchema = z
  .object({
    title: required(200),
    objectives: required(4000),
    preparation: required(4000),
    evaluation: required(4000),
    blocks: z
      .array(
        z
          .object({
            title: required(200),
            instruction: required(3000),
            durationMinutes: z.number().int().min(1).max(LESSON_AI_MAX_MINUTES),
            /** A kind of game the product can make. Never a link: the game itself still has to exist. */
            gameType: gameTypeSchema.nullable(),
          })
          .strict(),
      )
      .min(1)
      .max(LESSON_AI_MAX_BLOCKS),
  })
  .strict();
export const lessonAiDraftSchema = lessonAiDraftContentSchema.extend({ requestId: z.uuid() });

export const lessonAiSectionSchema = z.enum(["objectives", "preparation", "evaluation", "activity"]);
/** The text comes from the editor, so unsaved edits are rewritten too. Nothing is saved by this call. */
export const lessonAiRewriteRequestSchema = z
  .object({
    section: lessonAiSectionSchema,
    text: optional(4000),
    instruction: optional(500),
    title: optional(200),
    topic: optional(200),
    ageGroupId: z.string().max(20).nullable().default(null),
    skillCode: skillCode.nullable().default(null),
    activityTitle: optional(200),
  })
  .strict();
export const lessonAiRewriteContentSchema = z.object({ text: required(4000) }).strict();
export const lessonAiRewriteSchema = lessonAiRewriteContentSchema.extend({ requestId: z.uuid() });

export type LessonAiDraftRequest = z.infer<typeof lessonAiDraftRequestSchema>;
export type LessonAiDraftRequestInput = z.input<typeof lessonAiDraftRequestSchema>;
export type LessonAiDraftContent = z.infer<typeof lessonAiDraftContentSchema>;
export type LessonAiDraft = z.infer<typeof lessonAiDraftSchema>;
export type LessonAiSection = z.infer<typeof lessonAiSectionSchema>;
export type LessonAiRewriteRequest = z.infer<typeof lessonAiRewriteRequestSchema>;
export type LessonAiRewriteRequestInput = z.input<typeof lessonAiRewriteRequestSchema>;
export type LessonAiRewrite = z.infer<typeof lessonAiRewriteSchema>;

const SKILL_CRITERIA: Readonly<Record<string, readonly string[]>> = {
  "15": ["42", "43", "44"],
  "16": ["45", "46", "47", "48", "49"],
  "17": ["50", "51", "52"],
};
/** The kinds of game that assess a criterion of this skill. */
export function lessonGameTypesForSkill(code: string): CatalogActivity[] {
  return ACTIVITY_CATALOG.filter((activity) => SKILL_CRITERIA[code]?.includes(activity.criterionCode));
}

/** Scales the steps so they add up to the lesson length exactly; every step keeps at least one minute. */
export function fitBlockMinutes(minutes: readonly number[], total: number): number[] {
  const sum = minutes.reduce((acc, value) => acc + value, 0);
  if (sum === total) return [...minutes];
  const spare = total - minutes.length;
  const exact = minutes.map((value) => (value / sum) * spare);
  const fitted = exact.map((value) => 1 + Math.floor(value));
  const byRemainder = exact
    .map((value, index) => ({ index, rest: value - Math.floor(value) }))
    .sort((a, b) => b.rest - a.rest || a.index - b.index);
  let left = total - fitted.reduce((acc, value) => acc + value, 0);
  for (const { index } of byRemainder) {
    if (left <= 0) break;
    fitted[index] += 1;
    left -= 1;
  }
  return fitted;
}

/**
 * The plan created once the teacher accepts a draft. `picked` holds the library game the teacher chose
 * for a step (by index); a suggested game without a choice is written down as work to do.
 */
export function lessonDraftToPlan(
  draft: LessonAiDraftContent,
  request: LessonAiDraftRequest,
  picked: Readonly<Record<number, string>> = {},
): CreateLessonPlanInput {
  return {
    title: draft.title,
    topic: request.topic,
    ageGroupId: request.ageGroupId,
    skillCode: request.skillCode,
    durationMinutes: request.durationMinutes,
    objectives: draft.objectives,
    preparation: draft.preparation,
    evaluation: draft.evaluation,
    blocks: draft.blocks.map((block, index) => {
      const versionId = picked[index] ?? null;
      const game = ACTIVITY_CATALOG.find((activity) => activity.gameType === block.gameType);
      return {
        title: block.title,
        instruction: game && !versionId
          ? `${block.instruction}\n\nTrò chơi gợi ý: ${game.name} (cần tạo hoặc chọn từ kho).`
          : block.instruction,
        durationMinutes: block.durationMinutes,
        versionId,
      };
    }),
  };
}
