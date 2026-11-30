import type { ShapeQuestion, ShapeRecognitionContent } from "../game-content/shape-recognition.schema.js";
import type { ActionEvaluation, GameAction, ShapeRecognitionState } from "./types.js";

/** The question on screen: the first one not answered correctly yet, in the stored order. */
export function currentShapeQuestion(
  content: ShapeRecognitionContent,
  state: ShapeRecognitionState,
): ShapeQuestion | null {
  return content.questions.find((question) => !state.solvedQuestionIds.includes(question.id)) ?? null;
}

/**
 * Scores one pick. Only the current question counts and only one of its options; anything else is
 * ignored (no event, no attempt). A wrong pick stays on the question so the child can try again.
 */
export function evaluateShapeRecognition(
  content: ShapeRecognitionContent,
  state: ShapeRecognitionState,
  action: GameAction,
): ActionEvaluation | null {
  const question = currentShapeQuestion(content, state);
  if (!question || action.actionType !== "SELECT_SHAPE" || action.sourceId !== question.id) return null;
  if (!question.options.some((option) => option.id === action.targetId)) return null;
  const correct = action.targetId === question.correctOptionId;
  return {
    state: correct ? { ...state, solvedQuestionIds: [...state.solvedQuestionIds, question.id] } : state,
    result: correct ? "CORRECT" : "INCORRECT",
  };
}
