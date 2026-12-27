import type { QuantityContent } from "../game-content/quantity.schema.js";
import type { GameAction, QuantityState, ActionEvaluation } from "./types.js";

/** Returns true when `itemIds` match every required asset count of `basketId` with no extras. */
export function isQuantityBasketMatch(
  content: QuantityContent,
  basketId: string,
  itemIds: readonly string[],
): boolean {
  const basket = content.baskets.find((b) => b.id === basketId);
  if (!basket) return false;
  const totalRequired = basket.requirements.reduce((sum, r) => sum + r.count, 0);
  if (itemIds.length !== totalRequired) return false;
  const counts = new Map<string, number>();
  for (const id of itemIds) {
    const item = content.items.find((i) => i.id === id);
    if (!item) return false;
    counts.set(item.assetId, (counts.get(item.assetId) ?? 0) + 1);
  }
  return basket.requirements.every((r) => (counts.get(r.assetId) ?? 0) === r.count);
}

export function evaluateQuantity(
  content: QuantityContent,
  state: QuantityState,
  action: GameAction,
): ActionEvaluation | null {
  const sequential = content.mode === "MERGE" && content.baskets.length > 1;
  if (sequential && (action.actionType !== "CONFIRM_QUANTITY_BASKET" ||
    action.sourceId !== content.baskets[state.solvedBasketIds.length]?.id)) return null;
  if (action.actionType === "CONFIRM_QUANTITY_BASKET") {
    const basket = content.baskets.find((b) => b.id === action.sourceId);
    if (!basket || state.solvedBasketIds.includes(basket.id)) return null;
    const uniqueIds = new Set(action.itemIds);
    if (uniqueIds.size !== action.itemIds.length) return null;
    const lockedItemIds = new Set(state.placements.map((p) => p.itemId));
    for (const id of action.itemIds) {
      if (lockedItemIds.has(id) || !content.items.some((i) => i.id === id)) return null;
    }
    const correct = isQuantityBasketMatch(content, basket.id, action.itemIds);
    return {
      state: correct
        ? {
            ...state,
            solvedBasketIds: [...state.solvedBasketIds, basket.id],
            placements: sequential && state.solvedBasketIds.length + 1 < content.baskets.length ? [] : [
              ...state.placements,
              ...action.itemIds.map((itemId) => ({ itemId, basketId: basket.id })),
            ],
          }
        : state,
      result: correct ? "CORRECT" : "INCORRECT",
    };
  }

  // Legacy per-item QUANTITY_DROP kept for replaying historical recorded sessions.
  if (action.actionType !== "QUANTITY_DROP") return null;
  const item = content.items.find((i) => i.id === action.sourceId);
  const basket = content.baskets.find((b) => b.id === action.targetId);
  if (!item || !basket || state.placements.some((p) => p.itemId === item.id))
    return null;
  const limit =
    basket.requirements.find((r) => r.assetId === item.assetId)?.count ?? 0;
  const placed = state.placements.filter(
    (p) =>
      p.basketId === basket.id &&
      content.items.find((i) => i.id === p.itemId)?.assetId === item.assetId,
  ).length;
  const correct = placed < limit;
  if (!correct) return { state, result: "INCORRECT" };
  const nextPlacements = [
    ...state.placements,
    { itemId: item.id, basketId: basket.id },
  ];
  const basketItemIds = nextPlacements
    .filter((p) => p.basketId === basket.id)
    .map((p) => p.itemId);
  const solvedNow =
    !state.solvedBasketIds.includes(basket.id) &&
    isQuantityBasketMatch(content, basket.id, basketItemIds);
  return {
    state: {
      ...state,
      placements: nextPlacements,
      solvedBasketIds: solvedNow
        ? [...state.solvedBasketIds, basket.id]
        : state.solvedBasketIds,
    },
    result: "CORRECT",
  };
}
