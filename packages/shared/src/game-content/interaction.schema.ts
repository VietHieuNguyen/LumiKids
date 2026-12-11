import { spatialZoneSchema } from "./spatial-position.schema.js";
import { z } from "zod";
import { gameElementIdSchema } from "./common.js";
import { matchingPathSchema } from "./matching.schema.js";

export const GAME_INTERACTION_SCHEMA_VERSION = 1 as const;
export const interactionResultSchema = z.enum(["CORRECT", "INCORRECT"]);
export type InteractionResult = z.infer<typeof interactionResultSchema>;

const identityShape = {
  schemaVersion: z.literal(GAME_INTERACTION_SCHEMA_VERSION),
  eventId: z.uuid(),
  sourceId: gameElementIdSchema,
  timestamp: z.iso.datetime({ offset: true }),
  // 1-based sequence of the session's events (answers and hint requests); the server checks the order.
  attemptIndex: z.number().int().positive(),
};
const eventShape = { ...identityShape, result: interactionResultSchema };

export const countingInteractionSchema = z.strictObject({
  ...eventShape,
  actionType: z.literal("SELECT_CHOICE"),
  // sourceId identifies the selected choice. No targetId is accepted.
});
export const matchingInteractionSchema = z.strictObject({
  ...eventShape,
  actionType: z.literal("MATCH_DROP"),
  targetId: gameElementIdSchema,
  /**
   * Colour board only: the cells of the line, ball to ball. The child may start on either ball of a
   * colour: sourceId always names the colour the line left, targetId the colour it reached.
   */
  path: matchingPathSchema.optional(),
});
export const classificationInteractionSchema = z.strictObject({
  ...eventShape,
  actionType: z.literal("CLASSIFY_DROP"),
  targetId: gameElementIdSchema,
});
/** PATTERN: sourceId names the sequence (the task), targetId the picture put in the blank. */
export const patternInteractionSchema = z.strictObject({
  ...eventShape,
  actionType: z.literal("FILL_PATTERN"),
  targetId: gameElementIdSchema,
});
/**
 * The child asked for a hint on one task. sourceId names the task: the correct choice of a COUNTING
 * question, the source of a MATCHING pair, the item of a CLASSIFICATION game. It is not an answer, so it
 * has no result; a task solved after its hint counts as H in ScoreCE.
 */
export const hintInteractionSchema = z.strictObject({
  ...identityShape,
  actionType: z.literal("REQUEST_HINT"),
});
export const quantityInteractionSchema = z.strictObject({...eventShape,actionType:z.literal("QUANTITY_DROP"),targetId:gameElementIdSchema});
export type QuantityInteraction = z.infer<typeof quantityInteractionSchema>;
/** QUANTITY (CS 42): sent when the child confirms a basket (sourceId = basket id) with the item IDs placed in it. */
export const confirmQuantityBasketInteractionSchema = z.strictObject({
  ...eventShape,
  actionType: z.literal("CONFIRM_QUANTITY_BASKET"),
  itemIds: z.array(gameElementIdSchema).max(10),
});
export type ConfirmQuantityBasketInteraction = z.infer<typeof confirmQuantityBasketInteractionSchema>;
/**
 * CLOCK_TIME: sent only when the child confirms a question (sourceId = question id), with where the
 * hands were left. Turning the hands before confirming is local UI state and never an event.
 */
export const setClockInteractionSchema = z.strictObject({
  ...eventShape,
  actionType: z.literal("SET_CLOCK"),
  hands: z.strictObject({
    hour: z.number().finite().min(0).lt(12),
    minute: z.number().finite().min(0).lt(60),
  }),
  /** Hand moves before confirming (recorded, never scored). */
  adjustmentCount: z.number().int().min(0).max(1000),
});
export type SetClockInteraction = z.infer<typeof setClockInteractionSchema>;
/**
 * TIME_SEQUENCE: sent only when the child confirms a stage (sourceId = stage id), with the board as
 * left: each slot (a hidden day, or YESTERDAY/TODAY/TOMORROW) and the card placed on it (a day, or a
 * card id). Dragging and swapping cards before confirming is local UI state and never an event.
 */
export const timeSequencePlacementSchema = z.strictObject({ slotId: gameElementIdSchema, cardId: gameElementIdSchema });
export const confirmTimeSequenceInteractionSchema = z.strictObject({
  ...eventShape,
  actionType: z.literal("CONFIRM_TIME_SEQUENCE"),
  placements: z.array(timeSequencePlacementSchema).min(1).max(7),
});
export type TimeSequencePlacement = z.infer<typeof timeSequencePlacementSchema>;
export type ConfirmTimeSequenceInteraction = z.infer<typeof confirmTimeSequenceInteractionSchema>;
/** SHAPE_RECOGNITION: the child picks an option (targetId) for a question (sourceId). */
export const selectShapeInteractionSchema = z.strictObject({
  ...eventShape,
  actionType: z.literal("SELECT_SHAPE"),
  targetId: gameElementIdSchema,
});
export type SelectShapeInteraction = z.infer<typeof selectShapeInteractionSchema>;
export const compareQuantitiesInteractionSchema=z.strictObject({...eventShape,actionType:z.literal("COMPARE_QUANTITIES"),targetId:z.enum(["GT","LT","EQ"])});
export const confirmQuantityChangeInteractionSchema=z.strictObject({...eventShape,actionType:z.literal("CONFIRM_QUANTITY_CHANGE"),count:z.number().int().min(0).max(10)});
/**
 * NON_STANDARD_MEASUREMENT: sent only when the child confirms a stage (sourceId = stage id).
 * Moving, removing or re-placing blocks and pouring before that is local, unscored UI state.
 * Positions use a normalized unit space (1 = one block), never pixels.
 */
export const measurementBlockSchema = z.strictObject({
  /** Start edge of the block from the object's start edge (left for length, bottom for height). */
  along: z.number().finite().min(-20).max(20),
  /** Offset of the block centre from the measuring line, across the axis. */
  across: z.number().finite().min(-20).max(20),
});
export const measurementPoursSchema = z.strictObject({
  /** Cups that went into the container; capped at its capacity (an overflowing pour is not counted). */
  pouredCups: z.number().int().min(0).max(10),
  overflowCount: z.number().int().min(0).max(100),
  resetCount: z.number().int().min(0).max(100),
});
export const confirmMeasurementInteractionSchema = z.strictObject({
  ...eventShape,
  actionType: z.literal("CONFIRM_MEASUREMENT"),
  selectedAnswer: z.number().int().min(1).max(10),
  /** Length/height stages: the blocks as placed when confirming. */
  blocks: z.array(measurementBlockSchema).max(15).optional(),
  /** Capacity stages: the pouring done before confirming. */
  pours: measurementPoursSchema.optional(),
  /** Adjustments (place, move, remove, pour, undo) before confirming; recorded, never scored. */
  adjustmentCount: z.number().int().min(0).max(1000),
});
export type MeasurementBlock = z.infer<typeof measurementBlockSchema>;
export type MeasurementPours = z.infer<typeof measurementPoursSchema>;
export type ConfirmMeasurementInteraction = z.infer<typeof confirmMeasurementInteractionSchema>;
export type CompareQuantitiesInteraction=z.infer<typeof compareQuantitiesInteractionSchema>;
export type ConfirmQuantityChangeInteraction=z.infer<typeof confirmQuantityChangeInteractionSchema>;
export const confirmSpatialPositionInteractionSchema = z.strictObject({ ...eventShape, actionType: z.literal("CONFIRM_SPATIAL_POSITION"), zoneId: spatialZoneSchema });
export type ConfirmSpatialPositionInteraction = z.infer<typeof confirmSpatialPositionInteractionSchema>;
export const gameInteractionSchema = z.discriminatedUnion("actionType", [
  countingInteractionSchema,
  matchingInteractionSchema,
  classificationInteractionSchema,
  patternInteractionSchema,
  quantityInteractionSchema,
  confirmQuantityBasketInteractionSchema,
  compareQuantitiesInteractionSchema,
  confirmQuantityChangeInteractionSchema,
  confirmMeasurementInteractionSchema,
  selectShapeInteractionSchema,
  setClockInteractionSchema,
  confirmTimeSequenceInteractionSchema,
  hintInteractionSchema,
  confirmSpatialPositionInteractionSchema,
]);
export type CountingInteraction = z.infer<typeof countingInteractionSchema>;
export type MatchingInteraction = z.infer<typeof matchingInteractionSchema>;
export type ClassificationInteraction = z.infer<
  typeof classificationInteractionSchema
>;
export type PatternInteraction = z.infer<typeof patternInteractionSchema>;
export type HintInteraction = z.infer<typeof hintInteractionSchema>;
export type GameInteraction = z.infer<typeof gameInteractionSchema>;
/** An event that is an answer (has a result), as opposed to a hint request. */
export type AnswerInteraction = Exclude<GameInteraction, HintInteraction>;
export function isAnswerInteraction(event: GameInteraction): event is AnswerInteraction {
  return event.actionType !== "REQUEST_HINT";
}
