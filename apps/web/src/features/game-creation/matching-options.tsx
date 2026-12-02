"use client";
import { useState } from "react";
import { MATCHING_MAX_PAIRS, MATCHING_MIN_PAIRS } from "@lumikids/shared";
import type { MatchingPickOptions } from "@lumikids/shared";
import { filterMatchingAssets } from "./matching-assets";
import type { MatchingAssetChoice } from "./matching-assets";

export { MATCHING_MIN_PAIRS, MATCHING_MAX_PAIRS };

export function toggleMatchingAsset(
  current: readonly string[],
  assetId: string,
): string[] {
  if (current.includes(assetId)) return current.filter((id) => id !== assetId);
  if (current.length >= MATCHING_MAX_PAIRS) return [...current];
  return [...current, assetId];
}

export function quickPickMatchingAssets(
  assets: readonly MatchingAssetChoice[],
  count = 4,
): string[] {
  const limit = Math.min(MATCHING_MAX_PAIRS, Math.max(MATCHING_MIN_PAIRS, count));
  return assets.slice(0, limit).map((asset) => asset.id);
}

/** First validation issue blocking generation, or "" when picks are ready. */
export function matchingPickIssue(
  value: MatchingPickOptions,
  assets: readonly MatchingAssetChoice[],
): string {
  const { sourceAssetIds } = value;
  if (
    sourceAssetIds.length < MATCHING_MIN_PAIRS ||
    sourceAssetIds.length > MATCHING_MAX_PAIRS
  )
    return `Chọn từ ${MATCHING_MIN_PAIRS} đến ${MATCHING_MAX_PAIRS} học liệu có bóng để ghép cặp.`;
  const available = new Set(assets.map((asset) => asset.id));
  if (sourceAssetIds.some((id) => !available.has(id)))
    return "Có học liệu không còn khả dụng hoặc thiếu ảnh bóng. Hãy tải lại danh sách.";
  return "";
}

export function MatchingPickOptionsForm({
  assets,
  value,
  onChange,
  showErrors,
}: {
  assets: readonly MatchingAssetChoice[];
  value: MatchingPickOptions;
  onChange: (next: MatchingPickOptions) => void;
  showErrors: boolean;
}) {
  const [query, setQuery] = useState("");
  const visible = filterMatchingAssets(assets, query);
  const selectedIndex = new Map(
    value.sourceAssetIds.map((id, idx) => [id, idx + 1]),
  );
  const byId = new Map(assets.map((asset) => [asset.id, asset]));
  const issue = matchingPickIssue(value, assets);
  const atLimit = value.sourceAssetIds.length >= MATCHING_MAX_PAIRS;

  return (
    <div className="mt-6 space-y-4">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-base font-semibold">
            2. Chọn con vật có bóng ({value.sourceAssetIds.length}/{MATCHING_MAX_PAIRS} cặp)
          </p>
          <div className="flex flex-wrap items-center gap-3">
            {assets.length >= 4 && (
              <button
                type="button"
                className="asset-text-button min-h-8 text-xs"
                onClick={() =>
                  onChange({
                    sourceAssetIds: quickPickMatchingAssets(assets, 4),
                  })
                }
              >
                Chọn nhanh 4 cặp
              </button>
            )}
            {assets.length >= 6 && (
              <button
                type="button"
                className="asset-text-button min-h-8 text-xs"
                onClick={() =>
                  onChange({
                    sourceAssetIds: quickPickMatchingAssets(assets, 6),
                  })
                }
              >
                Chọn nhanh 6 cặp
              </button>
            )}
            {value.sourceAssetIds.length > 0 && (
              <button
                type="button"
                className="asset-text-button min-h-8 text-xs text-ink-soft"
                onClick={() => onChange({ sourceAssetIds: [] })}
              >
                Bỏ chọn hết
              </button>
            )}
          </div>
        </div>
        <p className="mt-1 text-xs leading-5 text-ink-soft">
          Chỉ hiển thị học liệu đã có sẵn đúng 1 ảnh bóng trong kho ({assets.length} học liệu).
          Chỉ cần chọn con vật, đáp án bóng tự động ghép. Không dùng AI.
        </p>

        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Tìm con vật (mèo, chó, voi, sư tử, gấu trúc...)"
          aria-label="Tìm học liệu ghép cặp bóng"
          className="asset-input mt-3 min-h-10 py-2 text-xs"
        />

        {assets.length === 0 ? (
          <p className="mt-3 rounded-xl border border-line bg-cream/60 p-3 text-xs text-ink-soft">
            Chưa có học liệu nào có ảnh bóng tương ứng trong kho.
          </p>
        ) : visible.length === 0 ? (
          <p className="mt-3 rounded-xl border border-line bg-cream/60 p-3 text-xs text-ink-soft">
            Không tìm thấy học liệu phù hợp với từ khóa này.
          </p>
        ) : (
          <div className="mt-3 grid max-h-80 grid-cols-2 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4">
            {visible.map((asset) => {
              const order = selectedIndex.get(asset.id);
              const picked = order !== undefined;
              const disabled = !picked && atLimit;
              return (
                <button
                  key={asset.id}
                  type="button"
                  aria-pressed={picked}
                  disabled={disabled}
                  data-matching-asset={asset.id}
                  onClick={() =>
                    onChange({
                      sourceAssetIds: toggleMatchingAsset(
                        value.sourceAssetIds,
                        asset.id,
                      ),
                    })
                  }
                  className={`relative flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-center transition ${
                    picked
                      ? "border-leaf bg-leaf-soft ring-2 ring-leaf/25"
                      : disabled
                        ? "cursor-not-allowed border-line bg-cream/40 opacity-50"
                        : "border-line bg-paper hover:border-leaf/50"
                  }`}
                >
                  {picked && (
                    <span className="absolute right-1.5 top-1.5 rounded-full bg-leaf px-1.5 py-0.5 text-[10px] font-bold leading-none text-paper">
                      Cặp {order}
                    </span>
                  )}
                  <span className="relative flex h-16 w-20 items-center justify-center rounded-lg bg-cream/60 p-1">
                    {asset.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={asset.image.url}
                        alt={asset.name}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : (
                      <span className="text-[11px] text-ink-soft">Ảnh</span>
                    )}
                    {asset.shadowImage && (
                      <span
                        title={asset.shadowName}
                        className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-md border border-line bg-paper/95 p-0.5 shadow-sm"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={asset.shadowImage.url}
                          alt={asset.shadowName}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          className="max-h-full max-w-full object-contain"
                        />
                      </span>
                    )}
                  </span>
                  <span className="line-clamp-2 text-xs font-semibold leading-tight text-ink">
                    {asset.name}
                  </span>
                  <span className="rounded-full bg-cream px-2 py-0.5 text-[10px] font-medium text-ink-soft">
                    Có bóng
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {value.sourceAssetIds.length > 0 && (
          <div className="mt-3 rounded-xl border border-line bg-cream/40 p-2.5">
            <p className="mb-1.5 text-[11px] font-semibold text-ink-soft">
              Đã chọn ({value.sourceAssetIds.length} cặp ghép bóng):
            </p>
            <div className="flex flex-wrap gap-1.5">
              {value.sourceAssetIds.map((id, index) => {
                const asset = byId.get(id);
                return (
                  <span
                    key={id}
                    className="inline-flex items-center gap-1 rounded-full border border-leaf/30 bg-paper px-2.5 py-1 text-xs text-ink"
                  >
                    <span className="font-semibold text-leaf">{index + 1}.</span>
                    <span>{asset?.name ?? "Đang tải…"}</span>
                    <button
                      type="button"
                      aria-label={`Bỏ ${asset?.name ?? "học liệu"}`}
                      onClick={() =>
                        onChange({
                          sourceAssetIds: toggleMatchingAsset(
                            value.sourceAssetIds,
                            id,
                          ),
                        })
                      }
                      className="ml-0.5 text-ink-soft hover:text-berry"
                    >
                      ✕
                    </button>
                  </span>
                );
              })}
            </div>
          </div>
        )}

        {showErrors && issue && (
          <p role="alert" className="mt-2 text-xs text-berry">
            {issue}
          </p>
        )}
      </div>
    </div>
  );
}

