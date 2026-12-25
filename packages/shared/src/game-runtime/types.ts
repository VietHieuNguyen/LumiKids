import type { GameType } from "../game-content/common.js";
import type { MatchingPair } from "../game-content/matching.schema.js";
import type {
  CountingInteraction,
  MatchingInteraction,
  ClassificationInteraction,
  PatternInteraction,
  QuantityInteraction,
  ConfirmQuantityBasketInteraction,
  CompareQuantitiesInteraction, ConfirmQuantityChangeInteraction,
  ConfirmMeasurementInteraction,
  SelectShapeInteraction,
  SetClockInteraction,
  ConfirmTimeSequenceInteraction,
  ConfirmSpatialPositionInteraction,
  GameInteraction,
  HintInteraction,
} from "../game-content/interaction.schema.js";

export type GameAction =
  | Pick<ConfirmSpatialPositionInteraction, "actionType" | "sourceId" | "zoneId">
  | Pick<ConfirmMeasurementInteraction, "actionType" | "sourceId" | "selectedAnswer" | "blocks" | "pours" | "adjustmentCount">
  | Pick<SelectShapeInteraction, "actionType" | "sourceId" | "targetId">
  | Pick<SetClockInteraction, "actionType" | "sourceId" | "hands" | "adjustmentCount">
  | Pick<ConfirmTimeSequenceInteraction, "actionType" | "sourceId" | "placements">
  | Pick<CompareQuantitiesInteraction,"actionType"|"sourceId"|"targetId">
  | Pick<ConfirmQuantityChangeInteraction,"actionType"|"sourceId"|"count">
  | Pick<CountingInteraction, "actionType" | "sourceId">
  | Pick<MatchingInteraction, "actionType" | "sourceId" | "targetId" | "path">
  | Pick<ClassificationInteraction, "actionType" | "sourceId" | "targetId">
  | Pick<QuantityInteraction, "actionType" | "sourceId" | "targetId">
  | Pick<ConfirmQuantityBasketInteraction, "actionType" | "sourceId" | "itemIds">
  | Pick<PatternInteraction, "actionType" | "sourceId" | "targetId">
  | Pick<HintInteraction, "actionType" | "sourceId">;

interface BaseState {
  /** Number of events applied (answers and hint requests). */
  attemptCount: number;
  /** Tasks the child already got a hint for (one hint per task). */
  hintedItemIds: readonly string[];
  completed: boolean;
  lastInteraction: GameInteraction | null;
}
export interface CountingState extends BaseState {
  gameType: "COUNTING";
  roundIndex: number;
  selectedChoiceId: string | null;
}
export interface MatchingState extends BaseState {
  gameType: "MATCHING";
  /** `path` is set on the colour board only. */
  matches: readonly (MatchingPair & { path?: readonly number[] })[];
}
export interface ClassificationState extends BaseState {
  gameType: "CLASSIFICATION";
  placements: readonly { itemId: string; groupId: string }[];
}
export interface PatternState extends BaseState {
  gameType: "PATTERN";
  solvedSequenceIds: readonly string[];
}
export interface QuantityState extends BaseState {
  gameType: "QUANTITY";
  placements: readonly { itemId: string; basketId: string }[];
  solvedBasketIds: readonly string[];
}
export interface ComparisonChangeState extends BaseState { gameType:"QUANTITY_COMPARISON_CHANGE"; solvedQuestionIds:readonly string[] }
/** Stages solved so far; the board itself (blocks, water) is local UI state until confirmed. */
export interface MeasurementState extends BaseState { gameType: "NON_STANDARD_MEASUREMENT"; solvedStageIds: readonly string[] }
/** Questions answered correctly so far, in the fixed question order. */
export interface ShapeRecognitionState extends BaseState { gameType: "SHAPE_RECOGNITION"; solvedQuestionIds: readonly string[] }
/** Questions answered correctly so far; the hands themselves are local UI state until confirmed. */
export interface ClockTimeState extends BaseState { gameType: "CLOCK_TIME"; solvedQuestionIds: readonly string[] }
export interface TimeSequenceState extends BaseState { gameType: "TIME_SEQUENCE"; solvedStageIds: readonly string[] }
export interface SpatialPositionState extends BaseState { gameType: "SPATIAL_POSITION"; solvedQuestionIds: readonly string[] }
export type GameState = SpatialPositionState | TimeSequenceState | ClockTimeState | ShapeRecognitionState | MeasurementState | ComparisonChangeState | QuantityState | CountingState | MatchingState | ClassificationState | PatternState;
export interface GameProgress {
  correct: number;
  total: number;
}
export interface GameCompletion {
  gameType: GameType;
  attemptCount: number;
  completed: true;
}
export interface ActionEvaluation {
  state: GameState;
  result: "CORRECT" | "INCORRECT";
}
export interface GameTransition {
  state: GameState;
  interaction: GameInteraction | null;
  completedNow: boolean;
}
export interface InteractionIdentity {
  eventId: string;
  timestamp: string;
}
