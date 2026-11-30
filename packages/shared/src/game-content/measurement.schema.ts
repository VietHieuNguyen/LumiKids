import { z } from "zod";
import { gameDifficultySchema, type GameDifficulty } from "./authoring.js";
import { baseContentShape, gameAssetIdSchema, gameElementIdSchema } from "./common.js";

/**
 * NON_STANDARD_MEASUREMENT (Chỉ số 44): measure a length, a height or a capacity with a
 * non-standard unit. One game has 1–3 stages, each a single question, in this fixed order.
 */
export const MEASUREMENT_TYPE = "NON_STANDARD_MEASUREMENT" as const;
export const MEASUREMENT_STAGE_KINDS = ["HORIZONTAL_LENGTH", "VERTICAL_HEIGHT", "CAPACITY"] as const;
export const measurementStageKindSchema = z.enum(MEASUREMENT_STAGE_KINDS);
export type MeasurementStageKind = z.infer<typeof measurementStageKindSchema>;

/** Measured amount (blocks or cups) for each adult-chosen difficulty; every answer stays in 1–10. */
export const MEASUREMENT_RANGE: Record<GameDifficulty, { min: number; max: number }> = {
  EASY: { min: 2, max: 4 },
  MEDIUM: { min: 5, max: 7 },
  HARD: { min: 8, max: 10 },
};
export const MEASUREMENT_MIN = 1;
export const MEASUREMENT_MAX = 10;
export const MEASUREMENT_OPTION_COUNT = 3;

/** Which part of Chỉ số 44 a stage assesses. */
export const MEASUREMENT_ASPECT: Record<MeasurementStageKind, "LENGTH" | "HEIGHT" | "CAPACITY"> = {
  HORIZONTAL_LENGTH: "LENGTH",
  VERTICAL_HEIGHT: "HEIGHT",
  CAPACITY: "CAPACITY",
};

const amountSchema = z.number().int().min(MEASUREMENT_MIN).max(MEASUREMENT_MAX);
const optionsSchema = z.array(amountSchema).length(MEASUREMENT_OPTION_COUNT);
const stageShape = {
  id: gameElementIdSchema,
  instruction: z.string().trim().min(1).max(500),
  label: z.string().trim().min(1).max(120).optional(),
  /** Answer choices shown after measuring; exactly one equals the measured amount. */
  options: optionsSchema,
};

/** The object is drawn exactly `units` unit blocks long (or tall); its picture never decides the answer. */
export const lengthStageSchema = z.strictObject({
  ...stageShape,
  kind: z.enum(["HORIZONTAL_LENGTH", "VERTICAL_HEIGHT"]),
  objectAssetId: gameAssetIdSchema,
  units: amountSchema,
});
/** The container holds exactly `capacityCups` cups; the answer belongs to the question, not the picture. */
export const capacityStageSchema = z.strictObject({
  ...stageShape,
  kind: z.literal("CAPACITY"),
  containerAssetId: gameAssetIdSchema,
  cupAssetId: gameAssetIdSchema,
  capacityCups: amountSchema,
});
export const measurementStageSchema = z.discriminatedUnion("kind", [lengthStageSchema, capacityStageSchema]);

export const measurementContentStructureSchema = z.strictObject({
  ...baseContentShape,
  gameType: z.literal(MEASUREMENT_TYPE),
  difficulty: gameDifficultySchema,
  /** The square block used for length and height. */
  unitAssetId: gameAssetIdSchema,
  stages: z.array(measurementStageSchema).min(1).max(MEASUREMENT_STAGE_KINDS.length),
  completionRule: z.literal("ALL_QUESTIONS_COMPLETED"),
});

export type LengthStage = z.infer<typeof lengthStageSchema>;
export type CapacityStage = z.infer<typeof capacityStageSchema>;
export type MeasurementStage = z.infer<typeof measurementStageSchema>;

/** The measured amount of a stage: blocks for length/height, cups for capacity. */
export function measurementAnswer(stage: MeasurementStage): number {
  return stage.kind === "CAPACITY" ? stage.capacityCups : stage.units;
}

export const measurementContentSchema = measurementContentStructureSchema.superRefine((content, ctx) => {
  const ids = new Set<string>();
  const range = MEASUREMENT_RANGE[content.difficulty];
  let previous = -1;
  content.stages.forEach((stage, index) => {
    const issue = (message: string, path: (string | number)[] = []) =>
      ctx.addIssue({ code: "custom", path: ["stages", index, ...path], message });
    if (ids.has(stage.id)) issue(`Duplicate element ID: ${stage.id}.`, ["id"]);
    ids.add(stage.id);
    const order = MEASUREMENT_STAGE_KINDS.indexOf(stage.kind);
    if (order <= previous)
      issue("Stages follow HORIZONTAL_LENGTH, VERTICAL_HEIGHT, CAPACITY without repeats.", ["kind"]);
    previous = order;
    const answer = measurementAnswer(stage);
    if (answer < range.min || answer > range.max)
      issue(`Measured amount must be ${range.min}–${range.max} for ${content.difficulty}.`);
    if (new Set(stage.options).size !== stage.options.length) issue("Options must be distinct.", ["options"]);
    if (!stage.options.includes(answer)) issue("Options must include the measured amount.", ["options"]);
  });
});
export type MeasurementContent = z.infer<typeof measurementContentSchema>;
