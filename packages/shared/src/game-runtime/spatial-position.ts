import type { SpatialPositionContent } from "../game-content/spatial-position.schema.js";
import type { ActionEvaluation, GameAction, SpatialPositionState } from "./types.js";

export function currentSpatialQuestion(content: SpatialPositionContent, state: SpatialPositionState) {
  return content.questions.find((question) => !state.solvedQuestionIds.includes(question.id)) ?? null;
}

export function evaluateSpatialPosition(content: SpatialPositionContent, state: SpatialPositionState, action: GameAction): ActionEvaluation | null {
  const question = currentSpatialQuestion(content, state);
  if (!question || action.actionType !== "CONFIRM_SPATIAL_POSITION" || action.sourceId !== question.id) return null;
  const correct = action.zoneId === question.zoneId;
  return {
    state: correct ? { ...state, solvedQuestionIds: [...state.solvedQuestionIds, question.id] } : state,
    result: correct ? "CORRECT" : "INCORRECT",
  };
}
