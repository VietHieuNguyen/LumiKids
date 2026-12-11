"use client";
import type { CSSProperties } from "react";
import { useEffect, useRef, useState } from "react";
import { isQuantityBasketMatch } from "@lumikids/shared";
import type { QuantityContent, QuantityState } from "@lumikids/shared";
import type { RendererCommonProps } from "./types";
import { usePointerPairing } from "./use-pointer-pairing";
import { PairingSource, DragGhost } from "./pairing-parts";
import { BasketArtwork } from "./basket-artwork";
import { GamePicture } from "./game-picture";

interface DraftPlacement {
  itemId: string;
  basketId: string;
}

export function QuantityGame({
  content,
  state,
  onAction,
  ...props
}: RendererCommonProps & { content: QuantityContent; state: QuantityState }) {
  const scope = useRef<HTMLDivElement>(null);
  const [drafts, setDrafts] = useState<readonly DraftPlacement[]>([]);
  const [wrongBasketIds, setWrongBasketIds] = useState<readonly string[]>([]);
  const [returningWrong, setReturningWrong] = useState(false);
  const [checkSeq, setCheckSeq] = useState(0);

  const solvedSet = new Set(state.solvedBasketIds);
  const lockedItemIds = new Set(state.placements.map((p) => p.itemId));
  const activeDrafts = drafts.filter(
    (p) => !solvedSet.has(p.basketId) && !lockedItemIds.has(p.itemId),
  );
  const allPlacements = [...state.placements, ...activeDrafts];
  const remaining = content.items.filter(
    (i) => !allPlacements.some((p) => p.itemId === i.id),
  );
  const unsolvedBaskets = content.baskets.filter((b) => !solvedSet.has(b.id));

  useEffect(() => {
    if (!returningWrong) return;
    const delay = window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 80
      : 480;
    const timer = window.setTimeout(() => {
      setDrafts((previous) =>
        previous.filter((p) => !wrongBasketIds.includes(p.basketId)),
      );
      setReturningWrong(false);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [returningWrong, wrongBasketIds]);

  function placeDraft(itemId: string, basketId: string) {
    if (state.completed || returningWrong) return;
    if (solvedSet.has(basketId) || lockedItemIds.has(itemId)) return;
    setWrongBasketIds((previous) => previous.filter((id) => id !== basketId));
    setDrafts((previous) => [
      ...previous.filter((p) => p.itemId !== itemId),
      { itemId, basketId },
    ]);
  }

  function removeDraft(itemId: string) {
    if (state.completed || returningWrong || lockedItemIds.has(itemId)) return;
    setDrafts((previous) => previous.filter((p) => p.itemId !== itemId));
  }

  const pairing = usePointerPairing(scope, placeDraft);

  const canConfirm =
    !state.completed &&
    !returningWrong &&
    unsolvedBaskets.length > 0 &&
    (content.mode === "SPLIT"
      ? remaining.length === 0
      : activeDrafts.length > 0);

  function handleConfirm() {
    if (!canConfirm) return;
    const batch = unsolvedBaskets.map((basket) => {
      const itemIds = activeDrafts
        .filter((p) => p.basketId === basket.id)
        .map((p) => p.itemId);
      const correct = isQuantityBasketMatch(content, basket.id, itemIds);
      return { basketId: basket.id, itemIds, correct };
    });
    // Dispatch correct baskets first so audio/mascot feedback reflects INCORRECT if any basket is wrong.
    const ordered = [
      ...batch.filter((entry) => entry.correct),
      ...batch.filter((entry) => !entry.correct),
    ];
    for (const entry of ordered) {
      onAction({
        actionType: "CONFIRM_QUANTITY_BASKET",
        sourceId: entry.basketId,
        itemIds: entry.itemIds,
      });
    }
    const wrongIds = batch
      .filter((entry) => !entry.correct)
      .map((entry) => entry.basketId);
    if (wrongIds.length > 0) {
      setWrongBasketIds(wrongIds);
      setCheckSeq((seq) => seq + 1);
      setReturningWrong(true);
      setDrafts((previous) =>
        previous.filter((p) => wrongIds.includes(p.basketId)),
      );
    } else {
      setDrafts([]);
      setWrongBasketIds([]);
    }
  }

  const last = state.lastInteraction;
  const hasWrongFeedback =
    wrongBasketIds.length > 0 ||
    (last?.actionType === "CONFIRM_QUANTITY_BASKET" &&
      last.result === "INCORRECT");

  const picture = (id: string, className = "quantity-fruit") => {
    const item = content.items.find((i) => i.id === id);
    return (
      <GamePicture
        assetId={item?.assetId}
        label={item?.label ?? "Quả"}
        assetUrls={props.assetUrls}
        assetRevisions={props.assetRevisions}
        onAssetError={props.onAssetError}
        className={className}
      />
    );
  };

  return (
    <div ref={scope} className="quantity-board" onKeyDown={pairing.onKeyDown}>
      <h3 className="quantity-heading">
        {content.mode === "SPLIT" ? "Cùng bé tách quả" : "Cùng bé gộp quả"}
      </h3>
      <p className="quantity-instruction">{content.instruction}</p>
      {remaining.length > 0 && (
        <section className="quantity-source" aria-label="Quả để kéo vào giỏ">
          {remaining.map((item) => (
            <div key={item.id}>
              <PairingSource
                id={item.id}
                label={item.label ?? "quả"}
                pairing={pairing}
                className="quantity-source-fruit"
              >
                {picture(item.id)}
              </PairingSource>
            </div>
          ))}
        </section>
      )}
      <div className="quantity-baskets">
        {content.baskets.map((basket) => {
          const solved = solvedSet.has(basket.id);
          const isWrong = wrongBasketIds.includes(basket.id);
          const placed = allPlacements.filter((p) => p.basketId === basket.id);
          const basketArt = (
            <BasketArtwork
              assetId={content.basketAssetId}
              assetUrls={props.assetUrls}
              assetRevisions={props.assetRevisions}
              onAssetError={props.onAssetError}
            />
          );
          const totalTarget = basket.requirements.reduce(
            (n, r) => n + r.count,
            0,
          );
          return (
            <div
              key={`${basket.id}:${isWrong ? checkSeq : "ready"}`}
              role="button"
              tabIndex={solved || state.completed ? -1 : 0}
              className="quantity-basket"
              data-game-target-id={basket.id}
              data-hovered={
                (!solved && pairing.hoverId === basket.id) || undefined
              }
              data-solved={solved || undefined}
              data-wrong={isWrong || undefined}
              aria-disabled={solved || state.completed || undefined}
              aria-label={`${basket.label}: ${basket.requirements.map((r) => `${r.count} ${content.items.find((i) => i.assetId === r.assetId)?.label ?? "quả"}`).join(", ")}`}
              onClick={() => {
                if (!solved && !state.completed && !returningWrong)
                  pairing.drop(basket.id);
              }}
              onKeyDown={(event) => {
                if (
                  (event.key === "Enter" || event.key === " ") &&
                  !solved &&
                  !state.completed &&
                  !returningWrong
                ) {
                  event.preventDefault();
                  pairing.drop(basket.id);
                }
              }}
            >
              {solved && (
                <span className="quantity-basket-badge" aria-hidden="true">
                  ✓
                </span>
              )}
              <span className="quantity-basket-title">{basket.label}</span>
              <span className="quantity-order">
                {basket.requirements.map((r) => (
                  <span key={r.assetId}>
                    {picture(
                      content.items.find((i) => i.assetId === r.assetId)!.id,
                      "quantity-order-picture",
                    )}
                    <strong>× {r.count}</strong>
                  </span>
                ))}
              </span>
              <span className="quantity-basket-body">
                <span className="quantity-basket-back">{basketArt}</span>
                <span className="quantity-placed">
                  {placed.map((p, index) => {
                    const posStyle = {
                      "--fruit-x": `${[38, 61, 50, 28, 72, 38, 61, 50, 28, 72][index % 10]}%`,
                      "--fruit-bottom": `${[32, 32, 43, 38, 38, 53, 53, 62, 59, 59][index % 10]}%`,
                      "--fruit-turn": `${[-14, 12, -4, -20, 19, -10, 14, 0, -16, 18][index % 10]}deg`,
                      zIndex: 10 - (index % 10),
                    } as CSSProperties;
                    return solved || state.completed ? (
                      <span
                        key={p.itemId}
                        className="quantity-nest-fruit"
                        style={posStyle}
                      >
                        {picture(p.itemId)}
                      </span>
                    ) : (
                      <button
                        key={p.itemId}
                        type="button"
                        className="quantity-nest-fruit quantity-nest-removable"
                        style={posStyle}
                        aria-label={`Lấy lại ${content.items.find((i) => i.id === p.itemId)?.label ?? "quả"}`}
                        disabled={returningWrong}
                        onClick={(event) => {
                          event.stopPropagation();
                          if (pairing.selectedId) {
                            pairing.drop(basket.id);
                          } else {
                            removeDraft(p.itemId);
                          }
                        }}
                      >
                        {picture(p.itemId)}
                      </button>
                    );
                  })}
                </span>
                <span className="quantity-basket-front" aria-hidden="true">
                  {basketArt}
                </span>
              </span>
              <span className="quantity-basket-count">
                {placed.length} / {totalTarget}
              </span>
            </div>
          );
        })}
      </div>
      {!state.completed && (
        <div className="quantity-actions">
          <button
            type="button"
            className="quantity-reset-btn"
            aria-label="Xếp lại"
            title="Xếp lại"
            disabled={activeDrafts.length === 0 || returningWrong}
            onClick={() => {
              setDrafts([]);
              setWrongBasketIds([]);
            }}
          >
            <svg
              width="26"
              height="26"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.3"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M3 10a9 9 0 1 1 1 7M3 4v6h6" />
            </svg>
          </button>
          <button
            type="button"
            className="quantity-confirm-btn"
            aria-label="Xác nhận"
            title="Kiểm tra đáp án"
            disabled={!canConfirm}
            onClick={handleConfirm}
          >
            <svg
              width="32"
              height="32"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m4 12 5 5L20 6" />
            </svg>
          </button>
        </div>
      )}
      <p role="status" className="quantity-status" key={checkSeq}>
        {hasWrongFeedback
          ? "Chưa đúng số lượng ở giỏ báo đỏ. Bé đếm lại rồi kéo vào giỏ nhé!"
          : content.mode === "SPLIT" && remaining.length === 0 && !state.completed
            ? "Bé bấm nút tích xanh để kiểm tra nhé!"
            : "Kéo quả vào từng giỏ (bấm quả trong giỏ để lấy ra), rồi bấm tích xanh để kiểm tra."}
      </p>
      <DragGhost pairing={pairing} label="Quả đang kéo">
        {pairing.drag && picture(pairing.drag.sourceId)}
      </DragGhost>
    </div>
  );
}
