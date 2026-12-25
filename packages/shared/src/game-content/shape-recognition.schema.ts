import { z } from "zod";
import { baseContentShape, gameAssetIdSchema, gameElementIdSchema } from "./common.js";
import { PLANE_SHAPES, SOLID_SHAPES } from "./asset-metadata.js";

/**
 * SHAPE_RECOGNITION (Chuẩn 16, Chỉ số 45): each question shows one everyday object and the child
 * picks the plane shape (FLAT_SHAPE) or the solid (SOLID_SHAPE) it looks like. A MIXED game is one
 * ordered list mixing both kinds, never two parts. The order is fixed when the game is created.
 */
export const SHAPE_RECOGNITION_TYPE = "SHAPE_RECOGNITION" as const;
export const SHAPE_QUESTION_MODES = ["FLAT_SHAPE", "SOLID_SHAPE"] as const;
export const SHAPE_GAME_MODES = ["FLAT_SHAPE", "SOLID_SHAPE", "MIXED"] as const;
export const shapeQuestionModeSchema = z.enum(SHAPE_QUESTION_MODES);
export const shapeGameModeSchema = z.enum(SHAPE_GAME_MODES);
export type ShapeQuestionMode = z.infer<typeof shapeQuestionModeSchema>;
export type ShapeGameMode = z.infer<typeof shapeGameModeSchema>;

export const shapeValueSchema = z.enum([...PLANE_SHAPES, ...SOLID_SHAPES]);
export type ShapeValue = z.infer<typeof shapeValueSchema>;

/** Shapes a question of each mode may offer. */
export const SHAPES_BY_MODE: Record<ShapeQuestionMode, readonly ShapeValue[]> = {
  FLAT_SHAPE: PLANE_SHAPES,
  SOLID_SHAPE: SOLID_SHAPES,
};

/** Vietnamese names, for labels under the option pictures and for screen readers. */
export const SHAPE_LABELS: Record<ShapeValue, string> = {
  CIRCLE: "Hình tròn",
  SQUARE: "Hình vuông",
  TRIANGLE: "Hình tam giác",
  RECTANGLE: "Hình chữ nhật",
  SPHERE: "Khối cầu",
  CUBE: "Khối lập phương",
  CYLINDER: "Khối trụ",
  RECTANGULAR_PRISM: "Khối hộp chữ nhật",
  CONE: "Khối nón",
};

/**
 * Options per question, the same for every game. The content never depends on a difficulty: the
 * adult plays the preview first and then labels the saved version EASY/MEDIUM/HARD.
 */
export const SHAPE_OPTION_COUNT = 3;

/** Shapes children often mix up (kept for analysis and future rules). */
export const CONFUSABLE_SHAPES: readonly (readonly [ShapeValue, ShapeValue])[] = [
  ["SQUARE", "RECTANGLE"],
  ["CUBE", "RECTANGULAR_PRISM"],
  ["CYLINDER", "CONE"],
  ["SPHERE", "CYLINDER"],
];
export function confusableWith(shape: ShapeValue): ShapeValue[] {
  return CONFUSABLE_SHAPES.flatMap(([a, b]) => (a === shape ? [b] : b === shape ? [a] : []));
}

export const shapeOptionSchema = z.strictObject({
  id: gameElementIdSchema,
  shape: shapeValueSchema,
  /** Picture of the standard shape or solid. */
  assetId: gameAssetIdSchema,
});
export const shapeQuestionSchema = z.strictObject({
  id: gameElementIdSchema,
  questionMode: shapeQuestionModeSchema,
  practiceExample: z.union([z.literal(0), z.literal(1)]).optional(),
  /** The everyday object to look at. */
  objectAssetId: gameAssetIdSchema,
  /** Part to look at when only part of the object has the shape, e.g. "mặt biển báo". */
  focus: z.string().trim().min(1).max(80).optional(),
  options: z.array(shapeOptionSchema).length(SHAPE_OPTION_COUNT),
  correctOptionId: gameElementIdSchema,
  instruction: z.string().trim().min(1).max(500),
});

export const shapeRecognitionStructureSchema = z.strictObject({
  ...baseContentShape,
  gameType: z.literal(SHAPE_RECOGNITION_TYPE),
  mode: shapeGameModeSchema,
  questions: z.array(shapeQuestionSchema).min(1).max(20),
  completionRule: z.literal("ALL_QUESTIONS_COMPLETED"),
});

export const shapeRecognitionSchema = shapeRecognitionStructureSchema.superRefine((content, ctx) => {
  const ids = new Set<string>();
  const issue = (path: (string | number)[], message: string) =>
    ctx.addIssue({ code: "custom", path: ["questions", ...path], message });
  const unique = (id: string, path: (string | number)[]) => {
    if (ids.has(id)) issue(path, `Duplicate element ID: ${id}.`);
    ids.add(id);
  };
  content.questions.forEach((question, index) => {
    unique(question.id, [index, "id"]);
    question.options.forEach((option, optionIndex) => unique(option.id, [index, "options", optionIndex, "id"]));
    if (content.mode !== "MIXED" && question.questionMode !== content.mode)
      issue([index, "questionMode"], `Every question of a ${content.mode} game has that mode.`);
    if (question.options.length !== SHAPE_OPTION_COUNT)
      issue([index, "options"], `Each question offers ${SHAPE_OPTION_COUNT} options.`);
    const allowed = SHAPES_BY_MODE[question.questionMode];
    if (question.options.some((option) => !allowed.includes(option.shape)))
      issue([index, "options"], "Options stay inside the question's group (2D or 3D).");
    if (new Set(question.options.map((option) => option.shape)).size !== question.options.length)
      issue([index, "options"], "Options show different shapes.");
    if (new Set(question.options.map((option) => option.assetId)).size !== question.options.length)
      issue([index, "options"], "Options use different pictures.");
    if (!question.options.some((option) => option.id === question.correctOptionId))
      issue([index, "correctOptionId"], "The answer must be one of the options.");
    if (question.options.some((option) => option.assetId === question.objectAssetId))
      issue([index, "objectAssetId"], "The object is never one of its own options.");
  });
  if (content.mode === "MIXED" && content.questions.length >= 2) {
    const modes = new Set(content.questions.map((question) => question.questionMode));
    if (modes.size < 2) ctx.addIssue({ code: "custom", path: ["questions"], message: "MIXED has both kinds." });
  }
});

export type ShapeOption = z.infer<typeof shapeOptionSchema>;
export type ShapeQuestion = z.infer<typeof shapeQuestionSchema>;
export type ShapeRecognitionContent = z.infer<typeof shapeRecognitionSchema>;

export function shapeAnswer(question: ShapeQuestion): ShapeValue {
  const answer = question.options.find((option) => option.id === question.correctOptionId);
  if (!answer) throw new Error("Invalid shape question.");
  return answer.shape;
}

/**
 * What the model returns for SHAPE_RECOGNITION: only how to read the teacher's request. Options,
 * answers and wording are built and checked by the server from asset metadata, never by the model.
 */
export const shapeRecognitionDraftSchema = z.strictObject({
  mode: shapeGameModeSchema,
  /** A number of questions written in the request, when it names one. */
  requestedQuestionCount: z.number().int().min(1).max(20).optional(),
  /** Objects to ask about, in order; one question each. */
  objectAssetIds: z.array(gameAssetIdSchema).max(20),
  /** Objects the teacher asked for that are not among the supplied pictures. */
  unavailableRequests: z.array(z.string().trim().min(1).max(60)).max(20),
  /**
   * For a chosen picture whose shapeFidelity is PART: the part to look at, in Vietnamese, without
   * naming a shape (e.g. "mặt biển báo", "phần quả cầu của quả địa cầu").
   */
  objectFocus: z
    .array(z.strictObject({ objectAssetId: gameAssetIdSchema, text: z.string().trim().min(1).max(80) }))
    .max(20)
    .optional(),
});
export type ShapeRecognitionDraft = z.infer<typeof shapeRecognitionDraftSchema>;

/**
 * SHAPE_RECOGNITION built without a model: the adult picks the game mode (FLAT_SHAPE, SOLID_SHAPE,
 * or MIXED) and 1–20 distinct everyday objects from the library. Options and answers come from
 * metadata; difficulty is chosen after the preview.
 */
export const shapePickOptionsSchema = z
  .strictObject({
    mode: shapeGameModeSchema,
    objectAssetIds: z.array(gameAssetIdSchema).min(1).max(20),
  })
  .superRefine((options, ctx) => {
    if (new Set(options.objectAssetIds).size !== options.objectAssetIds.length) {
      ctx.addIssue({
        code: "custom",
        path: ["objectAssetIds"],
        message: "Each object can be picked once.",
      });
    }
  });
export type ShapePickOptions = z.infer<typeof shapePickOptionsSchema>;
