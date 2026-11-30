import {
  timeSequenceCardIds,
  timeSequenceExpectedCard,
  timeSequenceSlots,
} from "../game-content/time-sequence.schema.js";
import type { TimeSequenceContent, TimeSequenceStage } from "../game-content/time-sequence.schema.js";
import type { ActionEvaluation, GameAction, TimeSequenceState } from "./types.js";

/** The stage on screen: the first one not solved yet, in the stored order. */
export function currentTimeSequenceStage(
  content: TimeSequenceContent,
  state: TimeSequenceState,
): TimeSequenceStage | null {
  return content.stages.find((stage) => !state.solvedStageIds.includes(stage.id)) ?? null;
}

/**
 * Scores one confirmation of the current stage. It is ignored (no event, no attempt) unless it fills
 * every slot of the stage exactly once with distinct cards of that stage — the UI only lets the child
 * confirm a full board. CORRECT when every slot holds its card; a wrong board stays on the stage.
 * Dragging and re-placing cards before confirming is local UI state and never an event.
 */
export function evaluateTimeSequence(
  content: TimeSequenceContent,
  state: TimeSequenceState,
  action: GameAction,
): ActionEvaluation | null {
  const stage = currentTimeSequenceStage(content, state);
  if (!stage || action.actionType !== "CONFIRM_TIME_SEQUENCE" || action.sourceId !== stage.id) return null;
  const slots = timeSequenceSlots(stage);
  const cards = timeSequenceCardIds(stage);
  const { placements } = action;
  const slotIds = new Set(placements.map((placement) => placement.slotId));
  const cardIds = new Set(placements.map((placement) => placement.cardId));
  if (
    placements.length !== slots.length ||
    slotIds.size !== slots.length ||
    cardIds.size !== slots.length ||
    !slots.every((slot) => slotIds.has(slot)) ||
    ![...cardIds].every((card) => cards.includes(card))
  )
    return null;
  const correct = placements.every((placement) => timeSequenceExpectedCard(stage, placement.slotId) === placement.cardId);
  return {
    state: correct ? { ...state, solvedStageIds: [...state.solvedStageIds, stage.id] } : state,
    result: correct ? "CORRECT" : "INCORRECT",
  };
}
