export { SPATIAL_ZONES, SPATIAL_LABELS, SPATIAL_MAX_QUESTIONS, SPATIAL_OBJECT_CATEGORIES, SPATIAL_OBJECT_GROUPS, isSpatialObjectCategory, spatialZoneSchema, spatialPointSchema, spatialBoundsSchema, spatialQuestionSpecSchema, spatialOptionsSchema, spatialPositionSchema, spatialPositionStructureSchema } from "./game-content/spatial-position.schema.js";
export type { SpatialZoneId, SpatialQuestionSpec, SpatialPositionContent, SpatialObjectCategory } from "./game-content/spatial-position.schema.js";
export { practiceV2, quantityBoard } from "./game-runtime/practice-v2.js";
export { practiceV1, countingRound, shapeExample } from "./game-runtime/practice.js";
export { currentSpatialQuestion } from "./game-runtime/spatial-position.js";
export type { SpatialPositionState } from "./game-runtime/types.js";
export {
  GAME_CONTENT_SCHEMA_VERSION,
  gameTypeSchema,
  gameElementIdSchema,
  gameAssetIdSchema,
  completionRuleSchema,
  assetItemSchema,
} from "./game-content/common.js";
export type {
  GameType,
  CompletionRule,
  AssetItem,
} from "./game-content/common.js";
export {
  countingChoiceSchema,
  countingContentSchema,
  countingContentStructureSchema,
  countingColorSchema,
  countingRuleSchema,
  countingContentV2Schema,
  countingContentV2StructureSchema,
  getCountedItemIds,
} from "./game-content/counting.schema.js";
export type {
  CountingChoice,
  CountingContent,
  CountingContentV1,
  CountingContentV2,
  CountingColor,
} from "./game-content/counting.schema.js";
export {
  MATCHING_MIN_PAIRS,
  MATCHING_MAX_PAIRS,
  matchingPickOptionsSchema,
  matchingPairSchema,
  matchingContentSchema,
  matchingContentStructureSchema,
  MATCHING_COLORS,
  MATCHING_COLOR_COUNT_BY_AGE,
  matchingColorSchema,
  MATCHING_COLOR_GRID_BY_AGE,
  areNeighbourCells,
  isMatchingPath,
  matchingColorOptionsSchema,
  matchingOptionsSchema,
  matchingColorContentSchema,
  matchingColorContentStructureSchema,
  matchingColorAgeGroupId,
  matchingColorCover,
  matchingColorCoverSchema,
} from "./game-content/matching.schema.js";
export type {
  MatchingPickOptions,
  MatchingPair,
  MatchingContent,
  MatchingPictureContent,
  MatchingColorContent,
  MatchingColorCover,
  MatchingColor,
  MatchingColorAgeGroupId,
  MatchingColorOptions,
  MatchingOptions,
} from "./game-content/matching.schema.js";
export {
  classificationItemSchema,
  classificationGroupSchema,
  classificationContentSchema,
  classificationContentStructureSchema,
  classificationItemV2Schema,
  classificationContentV2Schema,
  classificationContentV2StructureSchema,
  getClassificationCorrectGroupIds,
  CLASSIFICATION_PICK_MAX_ITEMS,
  classificationPickOptionsSchema,
} from "./game-content/classification.schema.js";
export type {
  ClassificationItem,
  ClassificationGroup,
  ClassificationContent,
  ClassificationContentV1,
  ClassificationContentV2,
  ClassificationPickOptions,
} from "./game-content/classification.schema.js";
export {
  gameContentV1Schema,
  gameContentV2Schema,
  gameContentSchema,
  gameContentStructureSchema,
  fixedDifficulty,
} from "./game-content/game-content.schema.js";
export type {
  GameContent,
  GameContentV1,
} from "./game-content/game-content.schema.js";
export {
  PATTERN_RULE_UNITS,
  patternContentSchema,
  patternContentStructureSchema,
  patternLetterCount,
  patternRuleSchema,
  patternSequenceSchema,
} from "./game-content/pattern.schema.js";
export type {
  PatternContent,
  PatternRule,
  PatternSequence,
} from "./game-content/pattern.schema.js";
export { buildPatternContent } from "./game-content/pattern-builder.js";
export type { BuildPatternInput } from "./game-content/pattern-builder.js";
export {
  getGameContentAssetIds,
  getGameContentAssetIssues,
} from "./game-content/asset-references.js";
export type {
  GameAssetAvailability,
  GameContentAssetIssue,
} from "./game-content/asset-references.js";
export {
  GAME_INTERACTION_SCHEMA_VERSION,
  interactionResultSchema,
  countingInteractionSchema,
  matchingInteractionSchema,
  classificationInteractionSchema,
  patternInteractionSchema,
  quantityInteractionSchema,
  confirmQuantityBasketInteractionSchema,
  hintInteractionSchema,
  gameInteractionSchema,
  isAnswerInteraction,
} from "./game-content/interaction.schema.js";
export {
  habitatAliases,
  habitatConcepts,
  expandHabitats,
  mostSpecificHabitats,
  declaredHabitats,
} from "./game-content/habitats.js";
export { gameDifficultySchema } from "./game-content/authoring.js";
export * from "./game-library.js";
export * from "./activity-catalog.js";
export { cognitiveCurriculum } from "./cognitive-curriculum.js";
export type { GameDifficulty } from "./game-content/authoring.js";
export {
  AI_ASSET_ATTRIBUTE_KEYS,
  AI_ASSET_ARRAY_ATTRIBUTE_KEYS,
  ASSET_VARIANTS,
  ASSET_LIFE_STAGES,
  ASSET_VISUAL_STYLES,
  MEASUREMENT_ASSET_ROLES,
  PLANE_SHAPES,
  SOLID_SHAPES,
  SHAPE_DIMENSIONS,
  SHAPE_FIDELITIES,
  parseVisualBounds,
} from "./game-content/asset-metadata.js";
export type { MeasurementAssetRole, ShapeFidelity, VisualBounds } from "./game-content/asset-metadata.js";
export type {
  InteractionResult,
  CountingInteraction,
  MatchingInteraction,
  ClassificationInteraction,
  PatternInteraction,
  QuantityInteraction,
  ConfirmQuantityBasketInteraction,
  HintInteraction,
  AnswerInteraction,
  GameInteraction,
} from "./game-content/interaction.schema.js";
export {
  applyGameAction,
  checkCompletion,
  createInitialState,
  getGameProgress,
} from "./game-runtime/engine.js";
export { canRequestHint, getHintTargets, nextHintTarget } from "./game-runtime/hint.js";
export { currentPatternSequence, patternHintCellIds } from "./game-runtime/pattern.js";
export { isQuantityBasketMatch } from "./game-runtime/quantity.js";
export type { HintTarget } from "./game-runtime/hint.js";
export type {
  GameAction,
  CountingState,
  MatchingState,
  ClassificationState,
  PatternState,
  GameState,
  GameProgress,
  GameCompletion,
  ActionEvaluation,
  GameTransition,
  InteractionIdentity,
} from "./game-runtime/types.js";
export * from "./gameplay.js";
export * from "./classroom.js";
export * from "./assignment.js";
export * from "./assignment-window.js";
export * from "./staff.js";
export * from "./site-settings.js";
export * from "./admin-overview.js";
export * from "./assessment.js";
export * from "./teacher-assessment.js";
export * from "./support-access.js";
export * from "./child-login-lock.js";
export * from './token-usage.js';
export * from './age.js';
export * from './family.js';
export * from './game-content/voice-instruction.js';
export * from './lesson-plan.js';
export * from './lesson-plan-import.js';
export * from './lesson-plan-ai.js';

export * from "./game-content/quantity.schema.js";
export type { QuantityState } from "./game-runtime/types.js";

export * from "./game-content/comparison-change.schema.js";
export * from "./game-runtime/comparison-change.js";
export * from "./game-content/measurement.schema.js";
export * from "./game-runtime/measurement.js";
export type { ComparisonChangeState, MeasurementState } from "./game-runtime/types.js";
export {
  confirmMeasurementInteractionSchema,
  measurementBlockSchema,
  measurementPoursSchema,
} from "./game-content/interaction.schema.js";
export type {
  ConfirmMeasurementInteraction,
  MeasurementBlock,
  MeasurementPours,
} from "./game-content/interaction.schema.js";

export * from "./game-content/shape-recognition.schema.js";
export * from "./game-runtime/shape-recognition.js";
export type { ShapeRecognitionState } from "./game-runtime/types.js";
export { selectShapeInteractionSchema } from "./game-content/interaction.schema.js";
export type { SelectShapeInteraction } from "./game-content/interaction.schema.js";

export * from "./game-content/clock-time.schema.js";
export * from "./game-runtime/clock-time.js";
export type { ClockTimeState } from "./game-runtime/types.js";
export { setClockInteractionSchema } from "./game-content/interaction.schema.js";
export type { SetClockInteraction } from "./game-content/interaction.schema.js";

export * from "./game-content/time-sequence.schema.js";
export * from "./game-runtime/time-sequence.js";
export type { TimeSequenceState } from "./game-runtime/types.js";
export { confirmTimeSequenceInteractionSchema, timeSequencePlacementSchema } from "./game-content/interaction.schema.js";
export type { ConfirmTimeSequenceInteraction, TimeSequencePlacement } from "./game-content/interaction.schema.js";

export * from "./classroom-batch.js";

export * from "./assessment-profile.js";

export * from "./recommendations.js";
export * from "./curriculum-catalog.js";
export * from "./notifications.js";
export * from "./system-reviews.js";
export * from "./improvement-surveys.js";
export { forgotPasswordSchema, resetPasswordSchema } from './password-recovery.js';
export type { ResetPasswordInput } from './password-recovery.js';
