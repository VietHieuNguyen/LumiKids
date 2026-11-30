import { clockShowsTime } from "../game-content/clock-time.schema.js";
import type { ClockQuestion, ClockTimeContent } from "../game-content/clock-time.schema.js";
import type { ActionEvaluation, ClockTimeState, GameAction } from "./types.js";

/** The question on screen: the first one not answered correctly yet, in the stored order. */
export function currentClockQuestion(content: ClockTimeContent, state: ClockTimeState): ClockQuestion | null {
  return content.questions.find((question) => !state.solvedQuestionIds.includes(question.id)) ?? null;
}

/**
 * Scores one confirmation of the current question: CORRECT when the hands show the asked time
 * (clockShowsTime). Confirmations for another question are ignored. A wrong answer stays
 * on the question so the child can turn the hands again.
 */
export function evaluateClockTime(
  content: ClockTimeContent,
  state: ClockTimeState,
  action: GameAction,
): ActionEvaluation | null {
  const question = currentClockQuestion(content, state);
  if (!question || action.actionType !== "SET_CLOCK" || action.sourceId !== question.id) return null;
  const correct = clockShowsTime(action.hands, question.hour, question.minute);
  return {
    state: correct ? { ...state, solvedQuestionIds: [...state.solvedQuestionIds, question.id] } : state,
    result: correct ? "CORRECT" : "INCORRECT",
  };
}
