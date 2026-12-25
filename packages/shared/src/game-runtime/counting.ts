import { countingRound } from "./practice.js";
import type { CountingContent } from "../game-content/counting.schema.js";
import type { CountingState, GameAction, ActionEvaluation } from "./types.js";

export function evaluateCounting(
  content: CountingContent,
  state: CountingState,
  action: GameAction,
): ActionEvaluation | null {
  content = countingRound(content, state.roundIndex);
  if (
    action.actionType !== "SELECT_CHOICE" ||
    !content.choices.some((choice) => choice.id === action.sourceId)
  )
    return null;
  if (content.roundCount && action.sourceId === content.correctChoiceId)
    return {
      state: { ...state, roundIndex: state.roundIndex + 1, selectedChoiceId: null },
      result: "CORRECT",
    };
  return {
    state: { ...state, selectedChoiceId: action.sourceId },
    result: action.sourceId === content.correctChoiceId ? "CORRECT" : "INCORRECT",
  };
}
