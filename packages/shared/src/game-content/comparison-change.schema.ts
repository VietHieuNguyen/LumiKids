import { z } from "zod";
import {
  assetItemSchema,
  baseContentShape,
  gameAssetIdSchema,
  gameElementIdSchema,
  checkUniqueElementIds,
} from "./common.js";

export const COMPARISON_CHANGE_TYPE = "QUANTITY_COMPARISON_CHANGE" as const;
/**
 * Rounds per game. The adult's description sets how many rounds there are and in which order
 * (any mix of COMPARE, ADD and REMOVE); three rounds COMPARE → ADD → REMOVE is only the default.
 */
export const COMPARISON_MAX_QUESTIONS = 5;
export const comparisonQuestionSchema = z.strictObject({
  id: gameElementIdSchema,
  mode: z.enum(["COMPARE", "ADD", "REMOVE"]),
  assetId: gameAssetIdSchema,
  label: z.string().trim().min(1).max(120).optional(),
  initialCount: z.number().int().min(0).max(10),
  targetCount: z.number().int().min(0).max(10),
  instruction: z.string().trim().min(1).max(500),
});
export const comparisonChangeStructureSchema = z.strictObject({
  ...baseContentShape,
  gameType: z.literal(COMPARISON_CHANGE_TYPE),
  items: z.array(assetItemSchema).min(1).max(COMPARISON_MAX_QUESTIONS),
  basketAssetId: gameAssetIdSchema,
  questions: z.array(comparisonQuestionSchema).min(1).max(COMPARISON_MAX_QUESTIONS),
  completionRule: z.literal("ALL_QUESTIONS_COMPLETED"),
});
export const comparisonChangeSchema =
  comparisonChangeStructureSchema.superRefine((content, ctx) => {
    checkUniqueElementIds(
      [
        { key: "items", items: content.items },
        { key: "questions", items: content.questions },
      ],
      ctx,
    );
    content.questions.forEach((q, index) => {
      const issue = (message: string) =>
        ctx.addIssue({ code: "custom", path: ["questions", index], message });
      if (!content.items.some((item) => item.assetId === q.assetId))
        issue("Question must reference a supplied picture.");
      if (q.mode === "ADD" && q.targetCount <= q.initialCount)
        issue("ADD must increase quantity.");
      if (q.mode === "REMOVE" && q.targetCount >= q.initialCount)
        issue("REMOVE must decrease quantity.");
    });
  });
export type ComparisonChangeContent = z.infer<typeof comparisonChangeSchema>;
export type ComparisonQuestion = z.infer<typeof comparisonQuestionSchema>;
export function comparisonRelation(
  left: number,
  right: number,
): "GT" | "LT" | "EQ" {
  return left > right ? "GT" : left < right ? "LT" : "EQ";
}

export const comparisonModeSchema = z.enum(["COMPARE", "ADD", "REMOVE"]);
export type ComparisonMode = z.infer<typeof comparisonModeSchema>;

/**
 * QUANTITY_COMPARISON_CHANGE built without a model: 1 to 5 rounds, each with a chosen mode
 * (COMPARE / ADD / REMOVE), a countable asset from the library, and counts in 0..10.
 */
export const comparisonPickQuestionSchema = z
  .strictObject({
    mode: comparisonModeSchema,
    assetId: gameAssetIdSchema,
    initialCount: z.number().int().min(0).max(10),
    targetCount: z.number().int().min(0).max(10),
  })
  .superRefine((q, ctx) => {
    if (q.mode === "ADD" && q.targetCount <= q.initialCount) {
      ctx.addIssue({
        code: "custom",
        path: ["targetCount"],
        message: "ADD must increase quantity.",
      });
    }
    if (q.mode === "REMOVE" && q.targetCount >= q.initialCount) {
      ctx.addIssue({
        code: "custom",
        path: ["targetCount"],
        message: "REMOVE must decrease quantity.",
      });
    }
  });

export const comparisonPickOptionsSchema = z.strictObject({
  questions: z
    .array(comparisonPickQuestionSchema)
    .min(1)
    .max(COMPARISON_MAX_QUESTIONS),
});
export type ComparisonPickQuestion = z.infer<typeof comparisonPickQuestionSchema>;
export type ComparisonPickOptions = z.infer<typeof comparisonPickOptionsSchema>;
