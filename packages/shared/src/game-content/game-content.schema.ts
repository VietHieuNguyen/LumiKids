import type { GameDifficulty } from "./authoring.js";
import { spatialPositionSchema, spatialPositionStructureSchema } from "./spatial-position.schema.js";
import {comparisonChangeSchema,comparisonChangeStructureSchema} from "./comparison-change.schema.js";
import { quantityContentSchema, quantityContentStructureSchema } from "./quantity.schema.js";
import { measurementContentSchema, measurementContentStructureSchema } from "./measurement.schema.js";
import { shapeRecognitionSchema, shapeRecognitionStructureSchema } from "./shape-recognition.schema.js";
import { clockTimeSchema, clockTimeStructureSchema } from "./clock-time.schema.js";
import { timeSequenceSchema, timeSequenceStructureSchema } from "./time-sequence.schema.js";
import { z } from "zod";
import {
  countingContentSchema,
  countingContentStructureSchema,
  countingContentV2Schema,
  countingContentV2StructureSchema,
} from "./counting.schema.js";
import {
  matchingContentSchema,
  matchingContentStructureSchema,
  matchingColorContentSchema,
  matchingColorContentStructureSchema,
} from "./matching.schema.js";
import {
  classificationContentSchema,
  classificationContentStructureSchema,
  classificationContentV2Schema,
  classificationContentV2StructureSchema,
} from "./classification.schema.js";
import {
  patternContentSchema,
  patternContentStructureSchema,
} from "./pattern.schema.js";

/** Structure only: useful for distinguishing malformed JSON from inconsistent answers. */
const gameContentV1StructureSchema = z.discriminatedUnion("gameType", [
  countingContentStructureSchema,
  matchingContentStructureSchema,
  classificationContentStructureSchema,
  patternContentStructureSchema,
  quantityContentStructureSchema,
  comparisonChangeStructureSchema,
  measurementContentStructureSchema,
  shapeRecognitionStructureSchema,
  clockTimeStructureSchema,
  timeSequenceStructureSchema,
  spatialPositionStructureSchema,
]);

/** Use this at trust boundaries: validates structure AND task/answer consistency. */
export const gameContentV1Schema = z.discriminatedUnion("gameType", [
  countingContentSchema,
  matchingContentSchema,
  classificationContentSchema,
  patternContentSchema,
  quantityContentSchema,
  comparisonChangeSchema,
  measurementContentSchema,
  shapeRecognitionSchema,
  clockTimeSchema,
  timeSequenceSchema,
  spatialPositionSchema,
]);

export const gameContentStructureSchema = z.union([
  gameContentV1StructureSchema,
  classificationContentV2StructureSchema,
  countingContentV2StructureSchema,
  matchingColorContentStructureSchema,
]);
export const gameContentV2Schema = z.discriminatedUnion("gameType", [
  countingContentV2Schema,
  classificationContentV2Schema,
  matchingColorContentSchema,
]);
export const gameContentSchema = z.union([
  gameContentV1Schema,
  gameContentV2Schema,
]);
export type GameContentV1 = z.infer<typeof gameContentV1Schema>;
export type GameContent = z.infer<typeof gameContentSchema>;

/** The level a game was built for before it was made (saving requires the same); null when the adult picks it after the preview. */
export function fixedDifficulty(content: GameContent): GameDifficulty | null {
  if (content.gameType === "NON_STANDARD_MEASUREMENT") return content.difficulty;
  if (content.gameType === "MATCHING" && content.schemaVersion === 2) return content.difficulty ?? null;
  return null;
}
