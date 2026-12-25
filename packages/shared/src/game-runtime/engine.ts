import { evaluateSpatialPosition } from "./spatial-position.js";
import {evaluateComparisonChange} from "./comparison-change.js";
import { evaluateQuantity } from "./quantity.js";
import { evaluateMeasurement } from "./measurement.js";
import { evaluateShapeRecognition } from "./shape-recognition.js";
import { evaluateClockTime } from "./clock-time.js";
import { evaluateTimeSequence } from "./time-sequence.js";
import {
  GAME_INTERACTION_SCHEMA_VERSION,
  gameInteractionSchema,
} from "../game-content/interaction.schema.js";
import { getClassificationCorrectGroupIds } from "../game-content/classification.schema.js";
import type { GameContent } from "../game-content/game-content.schema.js";
import { evaluateCounting } from "./counting.js";
import { evaluateMatching } from "./matching.js";
import { evaluateClassification } from "./classification.js";
import { evaluatePattern } from "./pattern.js";
import { canRequestHint } from "./hint.js";
import type {
  ActionEvaluation,
  GameAction,
  GameProgress,
  GameState,
  GameTransition,
  InteractionIdentity,
} from "./types.js";

export function createInitialState(content: GameContent): GameState {
  const base = { attemptCount: 0, hintedItemIds: [], completed: false, lastInteraction: null };
  switch (content.gameType) {
    case "COUNTING":
      return { ...base, gameType: "COUNTING", roundIndex: 0, selectedChoiceId: null };
    case "MATCHING":
      return { ...base, gameType: "MATCHING", matches: [] };
    case "CLASSIFICATION":
      return { ...base, gameType: "CLASSIFICATION", placements: [] };
    case "QUANTITY_COMPARISON_CHANGE": return {...base,gameType:"QUANTITY_COMPARISON_CHANGE",solvedQuestionIds:[]};
    case "NON_STANDARD_MEASUREMENT":
      return { ...base, gameType: "NON_STANDARD_MEASUREMENT", solvedStageIds: [] };
    case "SHAPE_RECOGNITION":
      return { ...base, gameType: "SHAPE_RECOGNITION", solvedQuestionIds: [] };
    case "SPATIAL_POSITION":
      return { ...base, gameType: "SPATIAL_POSITION", solvedQuestionIds: [] };
    case "CLOCK_TIME":
      return { ...base, gameType: "CLOCK_TIME", solvedQuestionIds: [] };
    case "TIME_SEQUENCE":
      return { ...base, gameType: "TIME_SEQUENCE", solvedStageIds: [] };
    case "QUANTITY":
      return { ...base, gameType: "QUANTITY", placements: [], solvedBasketIds: [] };
    case "PATTERN":
      return { ...base, gameType: "PATTERN", solvedSequenceIds: [] };
  }
}

export function getGameProgress(
  content: GameContent,
  state: GameState,
): GameProgress {
  switch (content.gameType) {
    case "COUNTING":
      if (content.roundCount)
        return { total: content.roundCount, correct: state.gameType === "COUNTING" ? state.roundIndex : 0 };
      return {
        total: 1,
        correct:
          state.gameType === "COUNTING" &&
          state.selectedChoiceId === content.correctChoiceId
            ? 1
            : 0,
      };
    case "MATCHING":
      return {
        total: content.pairs.length,
        correct:
          state.gameType === "MATCHING"
            ? content.pairs.filter((pair) =>
                state.matches.some(
                  (placed) =>
                    pair.sourceId === placed.sourceId &&
                    pair.targetId === placed.targetId,
                ),
              ).length
            : 0,
      };
    case "CLASSIFICATION":
      return {
        total: content.items.length,
        correct:
          state.gameType === "CLASSIFICATION"
            ? content.items.filter((item) =>
                state.placements.some(
                  (placed) =>
                    item.id === placed.itemId &&
                    getClassificationCorrectGroupIds(item).includes(
                      placed.groupId,
                    ),
                ),
              ).length
            : 0,
      };
    case "QUANTITY_COMPARISON_CHANGE": return {total:content.questions.length,correct:state.gameType==="QUANTITY_COMPARISON_CHANGE"?state.solvedQuestionIds.length:0};
    case "NON_STANDARD_MEASUREMENT":
      return {
        total: content.stages.length,
        correct: state.gameType === "NON_STANDARD_MEASUREMENT" ? state.solvedStageIds.length : 0,
      };
    case "SHAPE_RECOGNITION":
      return {
        total: content.questions.length,
        correct: state.gameType === "SHAPE_RECOGNITION" ? state.solvedQuestionIds.length : 0,
      };
    case "SPATIAL_POSITION":
      return { total: content.questions.length, correct: state.gameType === "SPATIAL_POSITION" ? state.solvedQuestionIds.length : 0 };
    case "CLOCK_TIME":
      return {
        total: content.questions.length,
        correct: state.gameType === "CLOCK_TIME" ? state.solvedQuestionIds.length : 0,
      };
    case "TIME_SEQUENCE":
      return {
        total: content.stages.length,
        correct: state.gameType === "TIME_SEQUENCE" ? state.solvedStageIds.length : 0,
      };
    case "QUANTITY":
      return {
        total: content.baskets.length,
        correct: state.gameType === "QUANTITY" ? state.solvedBasketIds.length : 0,
      };
    case "PATTERN":
      return {
        total: content.sequences.length,
        correct: state.gameType === "PATTERN" ? state.solvedSequenceIds.length : 0,
      };
  }
}

export function checkCompletion(
  content: GameContent,
  state: GameState,
): boolean {
  if (content.gameType !== state.gameType) return false;
  const progress = getGameProgress(content, state);
  switch (content.completionRule) {
    case "CORRECT_CHOICE":
    case "ALL_PAIRS_CORRECT":
    case "ALL_ITEMS_CLASSIFIED_CORRECTLY":
    case "ALL_QUESTIONS_COMPLETED":
    case "ALL_BASKETS_FILLED":
    case "ALL_SEQUENCES_COMPLETED":
      return progress.correct === progress.total;
  }
}

/** Deterministic transition. Invalid/locked actions do not produce events or increase attempts. */
export function applyGameAction(
  content: GameContent,
  state: GameState,
  action: GameAction,
  identity: InteractionIdentity,
): GameTransition {
  const ignored = { state, interaction: null, completedNow: false };
  if (state.completed || state.gameType !== content.gameType) return ignored;
  if (action.actionType === "REQUEST_HINT") {
    // A hint is recorded like an answer (ordered, replayed by the server) but has no result.
    if (!canRequestHint(content, state, action.sourceId)) return ignored;
    const interaction = gameInteractionSchema.parse({
      schemaVersion: GAME_INTERACTION_SCHEMA_VERSION,
      ...identity,
      actionType: "REQUEST_HINT",
      sourceId: action.sourceId,
      attemptIndex: state.attemptCount + 1,
    });
    return {
      state: {
        ...state,
        hintedItemIds: [...state.hintedItemIds, action.sourceId],
        attemptCount: interaction.attemptIndex,
        lastInteraction: interaction,
      },
      interaction,
      completedNow: false,
    };
  }
  let evaluation: ActionEvaluation | null = null;
  switch (content.gameType) {
    case "COUNTING":
      if (state.gameType === "COUNTING")
        evaluation = evaluateCounting(content, state, action);
      break;
    case "MATCHING":
      if (state.gameType === "MATCHING")
        evaluation = evaluateMatching(content, state, action);
      break;
    case "CLASSIFICATION":
      if (state.gameType === "CLASSIFICATION")
        evaluation = evaluateClassification(content, state, action);
      break;
    case "QUANTITY_COMPARISON_CHANGE":
      if(state.gameType==="QUANTITY_COMPARISON_CHANGE") evaluation=evaluateComparisonChange(content,state,action);
      break;
    case "NON_STANDARD_MEASUREMENT":
      if (state.gameType === "NON_STANDARD_MEASUREMENT")
        evaluation = evaluateMeasurement(content, state, action);
      break;
    case "SHAPE_RECOGNITION":
      if (state.gameType === "SHAPE_RECOGNITION")
        evaluation = evaluateShapeRecognition(content, state, action);
      break;
    case "SPATIAL_POSITION":
      if (state.gameType === "SPATIAL_POSITION") evaluation = evaluateSpatialPosition(content, state, action);
      break;
    case "CLOCK_TIME":
      if (state.gameType === "CLOCK_TIME") evaluation = evaluateClockTime(content, state, action);
      break;
    case "TIME_SEQUENCE":
      if (state.gameType === "TIME_SEQUENCE") evaluation = evaluateTimeSequence(content, state, action);
      break;
    case "QUANTITY":
      if(state.gameType==="QUANTITY") evaluation=evaluateQuantity(content,state,action);
      break;
    case "PATTERN":
      if (state.gameType === "PATTERN")
        evaluation = evaluatePattern(content, state, action);
      break;
  }
  if (!evaluation) return ignored;
  const interaction = gameInteractionSchema.parse({
    schemaVersion: GAME_INTERACTION_SCHEMA_VERSION,
    ...identity,
    ...action,
    result: evaluation.result,
    attemptIndex: state.attemptCount + 1,
  });
  const completed = checkCompletion(content, evaluation.state);
  return {
    state: {
      ...evaluation.state,
      attemptCount: interaction.attemptIndex,
      lastInteraction: interaction,
      completed,
    },
    interaction,
    completedNow: completed,
  };
}
