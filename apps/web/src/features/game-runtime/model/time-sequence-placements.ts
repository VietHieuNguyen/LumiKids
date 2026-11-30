import { timeSequenceSlots } from "@lumikids/shared";
import type { GameAction, TimeSequenceStage } from "@lumikids/shared";

export type TimePlacements = Readonly<Record<string, string>>;

/** Moving a card never copies it. An occupied destination swaps with its old slot. */
export function placeTimeCard(placements: TimePlacements, cardId: string, slotId: string | null): TimePlacements {
  const next = { ...placements };
  const origin = Object.keys(next).find((slot) => next[slot] === cardId);
  const displaced = slotId ? next[slotId] : undefined;
  if (origin) delete next[origin];
  if (slotId) {
    next[slotId] = cardId;
    if (origin && displaced && displaced !== cardId) next[origin] = displaced;
  }
  return next;
}

export function timeSequenceConfirmation(stage: TimeSequenceStage, placements: TimePlacements): GameAction | null {
  const slots = timeSequenceSlots(stage);
  const cards = stage.mode === "WEEK_TRAIN" ? stage.cards : stage.cards.map((card) => card.id);
  const chosen = slots.map((slotId) => ({ slotId, cardId: placements[slotId] }));
  if (chosen.some(({ cardId }) => !cardId || !(cards as readonly string[]).includes(cardId)) || new Set(chosen.map(({ cardId }) => cardId)).size !== slots.length) return null;
  return { actionType: "CONFIRM_TIME_SEQUENCE", sourceId: stage.id, placements: chosen };
}
