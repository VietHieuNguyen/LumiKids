import type { GameAction } from "@lumikids/shared";

export type ClockHand = "hour" | "minute";
export interface ClockHands { hour: number; minute: number }
export interface ClockDraft { hands: ClockHands; adjustmentCount: number }
const wrap = (value: number, period: number) => ((value % period) + period) % period;

/** Degrees clockwise from twelve; geometry only, independent of the requested hour. */
export function pointerClockAngle(x: number, y: number, centerX: number, centerY: number): number {
  return wrap(Math.atan2(x - centerX, centerY - y) * 180 / Math.PI, 360);
}
export function angleToClockPosition(degrees: number, hand: ClockHand): number {
  return wrap(degrees, 360) / 360 * (hand === "hour" ? 12 : 60);
}
export function snapClockPosition(value: number, hand: ClockHand): number {
  const step = hand === "hour" ? 1 : 5;
  return wrap(Math.round(value / step) * step, hand === "hour" ? 12 : 60);
}
export function createClockDraft(hands: ClockHands): ClockDraft {
  return { hands: { hour: snapClockPosition(hands.hour, "hour"), minute: snapClockPosition(hands.minute, "minute") }, adjustmentCount: 0 };
}
export function adjustClockHand(draft: ClockDraft, hand: ClockHand, value: number): ClockDraft {
  const snapped = snapClockPosition(value, hand);
  return snapped === draft.hands[hand] ? draft : { hands: { ...draft.hands, [hand]: snapped }, adjustmentCount: Math.min(1000, draft.adjustmentCount + 1) };
}
export function clockConfirmation(sourceId: string, draft: ClockDraft): GameAction {
  return { actionType: "SET_CLOCK", sourceId, hands: { ...draft.hands }, adjustmentCount: draft.adjustmentCount };
}
