"use client";
import { useState } from "react";
import {
  COMPARISON_MAX_QUESTIONS,
  comparisonRelation,
} from "@lumikids/shared";
import type {
  ComparisonMode,
  ComparisonPickOptions,
} from "@lumikids/shared";
import {
  comparisonCategoryLabel,
  filterComparisonAssets,
  groupComparisonAssets,
} from "./comparison-assets";
import type { ComparisonAssetChoice } from "./comparison-assets";

export interface ComparisonQuestionDraft {
  id: string;
  mode: ComparisonMode;
  assetId: string;
  initialCount: number;
  targetCount: number;
}

export const INITIAL_COMPARISON_QUESTIONS: ComparisonQuestionDraft[] = [
  { id: "c1", mode: "COMPARE", assetId: "", initialCount: 3, targetCount: 5 },
  { id: "c2", mode: "ADD", assetId: "", initialCount: 2, targetCount: 6 },
  { id: "c3", mode: "REMOVE", assetId: "", initialCount: 7, targetCount: 4 },
];

const MODE_CARDS: readonly {
  mode: ComparisonMode;
  label: string;
  symbol: string;
  hint: string;
}[] = [
  { mode: "COMPARE", label: "So sánh", symbol: "> < =", hint: "So sánh số lượng 2 giỏ" },
  { mode: "ADD", label: "Thêm", symbol: "+", hint: "Thêm vào giỏ cho đủ" },
  { mode: "REMOVE", label: "Bớt", symbol: "−", hint: "Lấy bớt ra khỏi giỏ" },
];

const RELATION_SYMBOL: Record<"GT" | "LT" | "EQ", string> = {
  GT: ">",
  LT: "<",
  EQ: "=",
};

function clampCount(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(10, Math.trunc(value)));
}

/** Switches a round's mode and auto-adjusts counts so ADD/REMOVE stay immediately valid. */
export function switchComparisonMode(
  row: ComparisonQuestionDraft,
  nextMode: ComparisonMode,
): ComparisonQuestionDraft {
  if (row.mode === nextMode) return row;
  if (nextMode === "COMPARE") return { ...row, mode: "COMPARE" };
  if (nextMode === "ADD") {
    const initial = row.initialCount >= 10 ? 2 : clampCount(row.initialCount);
    const target =
      row.targetCount > initial && row.targetCount <= 10
        ? row.targetCount
        : Math.min(10, initial + 3);
    return { ...row, mode: "ADD", initialCount: initial, targetCount: target };
  }
  const initial = row.initialCount <= 0 ? 6 : clampCount(row.initialCount);
  const target =
    row.targetCount < initial && row.targetCount >= 0
      ? row.targetCount
      : Math.max(0, initial - 3);
  return { ...row, mode: "REMOVE", initialCount: initial, targetCount: target };
}

/** Payload sent to the API: 1–5 rounds, no prompt, no AI call. */
export function comparisonPickOptions(
  rows: readonly ComparisonQuestionDraft[],
): ComparisonPickOptions {
  return {
    questions: rows.map(({ mode, assetId, initialCount, targetCount }) => ({
      mode,
      assetId,
      initialCount: clampCount(initialCount),
      targetCount: clampCount(targetCount),
    })),
  };
}

/** First blocking validation issue, or "" when every round is ready to create. */
export function comparisonPickIssue(
  rows: readonly ComparisonQuestionDraft[],
  assets: readonly ComparisonAssetChoice[],
): string {
  if (rows.length < 1 || rows.length > COMPARISON_MAX_QUESTIONS)
    return `Chọn từ 1 đến ${COMPARISON_MAX_QUESTIONS} phiên.`;
  const validAssets = new Set(assets.map((asset) => asset.id));
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const label = `Phiên ${i + 1}`;
    if (!validAssets.has(row.assetId)) return `${label}: hãy chọn học liệu.`;
    if (
      !Number.isInteger(row.initialCount) ||
      !Number.isInteger(row.targetCount) ||
      row.initialCount < 0 ||
      row.initialCount > 10 ||
      row.targetCount < 0 ||
      row.targetCount > 10
    )
      return `${label}: số lượng phải nằm trong khoảng 0 đến 10.`;
    if (row.mode === "ADD" && row.targetCount <= row.initialCount)
      return `${label} (Thêm): số cần đạt phải lớn hơn số ban đầu.`;
    if (row.mode === "REMOVE" && row.targetCount >= row.initialCount)
      return `${label} (Bớt): số còn lại phải nhỏ hơn số ban đầu.`;
  }
  return "";
}

function roundPreviewText(row: ComparisonQuestionDraft, assetName: string): string {
  const item = assetName || "đồ vật";
  if (row.mode === "COMPARE") {
    const sign = RELATION_SYMBOL[comparisonRelation(row.initialCount, row.targetCount)];
    return `Giỏ trái ${row.initialCount} ${sign} Giỏ phải ${row.targetCount} (${item})`;
  }
  if (row.mode === "ADD") {
    const delta = row.targetCount - row.initialCount;
    return delta > 0
      ? `Có sẵn ${row.initialCount}, bé thêm ${delta} để được ${row.targetCount} ${item}`
      : `Số cần đạt phải lớn hơn ${row.initialCount}`;
  }
  const delta = row.initialCount - row.targetCount;
  return delta > 0
    ? `Có sẵn ${row.initialCount}, bé bớt ${delta} để còn ${row.targetCount} ${item}`
    : `Số còn lại phải nhỏ hơn ${row.initialCount}`;
}

function AssetVisualPicker({
  assets,
  selectedId,
  onPick,
  onClose,
}: {
  assets: readonly ComparisonAssetChoice[];
  selectedId: string;
  onPick: (assetId: string) => void;
  onClose: () => void;
}) {
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");
  const groups = groupComparisonAssets(assets);
  const visible = filterComparisonAssets(assets, category, query);

  return (
    <div className="mt-2 rounded-xl border border-leaf/30 bg-paper p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Nhóm học liệu">
          <button
            type="button"
            onClick={() => setCategory("")}
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
              category === "" ? "bg-leaf text-paper" : "bg-cream text-ink-soft hover:text-ink"
            }`}
          >
            Tất cả ({assets.length})
          </button>
          {groups.map((group) => (
            <button
              key={group.category}
              type="button"
              onClick={() => setCategory(group.category)}
              className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                category === group.category
                  ? "bg-leaf text-paper"
                  : "bg-cream text-ink-soft hover:text-ink"
              }`}
            >
              {group.label} ({group.items.length})
            </button>
          ))}
        </div>
        <button type="button" className="asset-text-button text-xs" onClick={onClose}>
          Thu gọn
        </button>
      </div>
      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Tìm nhanh (táo, mèo, bút chì, ô tô...)"
        aria-label="Tìm học liệu"
        className="asset-input mt-2.5 min-h-9 py-1.5 text-xs"
      />
      {visible.length === 0 ? (
        <p className="mt-3 text-xs text-ink-soft">Không tìm thấy học liệu phù hợp.</p>
      ) : (
        <div className="mt-2.5 grid max-h-56 grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
          {visible.map((asset) => {
            const active = asset.id === selectedId;
            return (
              <button
                key={asset.id}
                type="button"
                onClick={() => {
                  onPick(asset.id);
                  onClose();
                }}
                className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-center transition ${
                  active
                    ? "border-leaf bg-leaf-soft ring-2 ring-leaf/25"
                    : "border-line bg-cream/40 hover:border-leaf/50 hover:bg-paper"
                }`}
              >
                <span className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-lg bg-paper p-1">
                  {asset.image ? (
                    /* eslint-disable-next-line @next/next/no-img-element -- Short-lived signed preview read URLs */
                    <img
                      src={asset.image.url}
                      alt={asset.name}
                      className="h-full w-full object-contain"
                      loading="lazy"
                    />
                  ) : (
                    <span className="text-[10px] text-ink-soft">Ảnh</span>
                  )}
                </span>
                <span className="line-clamp-2 text-[11px] font-medium leading-tight text-ink">
                  {asset.name}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function ComparisonChangeOptionsForm({
  assets,
  value,
  onChange,
  showErrors,
}: {
  assets: readonly ComparisonAssetChoice[];
  value: ComparisonQuestionDraft[];
  onChange: (rows: ComparisonQuestionDraft[]) => void;
  showErrors: boolean;
}) {
  const [openPickerRow, setOpenPickerRow] = useState<string | null>(null);
  const groups = groupComparisonAssets(assets);
  const byId = new Map(assets.map((asset) => [asset.id, asset]));
  const issue = comparisonPickIssue(value, assets);

  const update = (id: string, next: (row: ComparisonQuestionDraft) => ComparisonQuestionDraft) =>
    onChange(value.map((row) => (row.id === id ? next(row) : row)));
  const applyAssetToAll = (assetId: string) =>
    onChange(value.map((row) => ({ ...row, assetId })));
  const nextId = () => `c${Math.max(0, ...value.map((row) => Number(row.id.slice(1)) || 0)) + 1}`;

  const addRound = () => {
    const last = value[value.length - 1];
    const cycle: ComparisonMode[] = ["COMPARE", "ADD", "REMOVE"];
    const nextMode = cycle[value.length % cycle.length];
    const defaults =
      nextMode === "COMPARE"
        ? { initialCount: 3, targetCount: 5 }
        : nextMode === "ADD"
          ? { initialCount: 2, targetCount: 6 }
          : { initialCount: 7, targetCount: 4 };
    onChange([
      ...value,
      {
        id: nextId(),
        mode: nextMode,
        assetId: last?.assetId ?? "",
        ...defaults,
      },
    ]);
  };

  return (
    <div className="mt-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-base font-semibold">2. Thiết lập các phiên chơi</p>
        <span className="text-xs text-ink-soft">
          {value.length}/{COMPARISON_MAX_QUESTIONS} phiên · Không dùng AI
        </span>
      </div>
      <p className="mt-1 text-xs leading-5 text-ink-soft">
        Mỗi phiên là một câu hỏi: chọn dạng thẻ (So sánh, Thêm hoặc Bớt), chọn học liệu có sẵn và nhập số lượng trong phạm vi 0–10. Độ khó chọn sau khi chơi thử.
      </p>

      <ol className="mt-3 space-y-3">
        {value.map((row, index) => {
          const picked = byId.get(row.assetId);
          const pickerOpen = openPickerRow === row.id;
          const countBad =
            (row.mode === "ADD" && row.targetCount <= row.initialCount) ||
            (row.mode === "REMOVE" && row.targetCount >= row.initialCount);
          const relation = comparisonRelation(row.initialCount, row.targetCount);
          const delta =
            row.mode === "ADD"
              ? row.targetCount - row.initialCount
              : row.initialCount - row.targetCount;

          return (
            <li
              key={row.id}
              data-comparison-round={index + 1}
              className="space-y-3 rounded-2xl border border-line bg-cream/40 p-3.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-ink">Phiên {index + 1}</span>
                <button
                  type="button"
                  className="asset-button-secondary min-h-9 px-2.5 py-1 text-xs"
                  aria-label={`Xóa phiên ${index + 1}`}
                  disabled={value.length <= 1}
                  onClick={() => onChange(value.filter((entry) => entry.id !== row.id))}
                >
                  ✕
                </button>
              </div>

              <div
                role="radiogroup"
                aria-label={`Dạng câu hỏi phiên ${index + 1}`}
                className="grid grid-cols-3 gap-2"
              >
                {MODE_CARDS.map((card) => {
                  const active = row.mode === card.mode;
                  return (
                    <button
                      key={card.mode}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      data-mode-card={card.mode}
                      onClick={() => update(row.id, (current) => switchComparisonMode(current, card.mode))}
                      className={`flex flex-col items-start rounded-xl border p-2.5 text-left transition ${
                        active
                          ? "border-leaf bg-leaf-soft text-ink shadow-xs"
                          : "border-line bg-paper text-ink-soft hover:border-leaf/40 hover:text-ink"
                      }`}
                    >
                      <span className="flex w-full items-center justify-between gap-1">
                        <span className="text-xs font-bold">{card.label}</span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold tabular-nums ${
                            active ? "bg-leaf text-paper" : "bg-cream text-ink-soft"
                          }`}
                        >
                          {card.symbol}
                        </span>
                      </span>
                      <span className="mt-1 text-[11px] leading-4 text-ink-soft">
                        {card.hint}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label htmlFor={`cmp-asset-${row.id}`} className="text-xs font-medium text-ink-soft">
                    Học liệu
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    {value.length > 1 && row.assetId && (
                      <button
                        type="button"
                        className="asset-text-button min-h-7 text-xs"
                        onClick={() => applyAssetToAll(row.assetId)}
                      >
                        Dùng cho mọi phiên
                      </button>
                    )}
                    <button
                      type="button"
                      className="asset-text-button min-h-7 text-xs"
                      onClick={() => setOpenPickerRow(pickerOpen ? null : row.id)}
                    >
                      {pickerOpen ? "Đóng thư viện hình" : "Chọn theo hình"}
                    </button>
                  </div>
                </div>
                <div className="mt-1 flex items-center gap-2.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-line bg-paper p-1">
                    {picked?.image ? (
                      /* eslint-disable-next-line @next/next/no-img-element -- Short-lived signed preview read URLs */
                      <img
                        src={picked.image.url}
                        alt={picked.name}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <span className="text-[10px] text-ink-soft">?</span>
                    )}
                  </div>
                  <select
                    id={`cmp-asset-${row.id}`}
                    className="asset-input min-h-11 flex-1"
                    value={row.assetId}
                    onChange={(event) =>
                      update(row.id, (current) => ({ ...current, assetId: event.target.value }))
                    }
                  >
                    <option value="">Chọn học liệu (hoa quả, con vật, đồ dùng...)</option>
                    {groups.map((group) => (
                      <optgroup key={group.category} label={group.label}>
                        {group.items.map((asset) => (
                          <option key={asset.id} value={asset.id}>
                            {asset.name}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>
                {picked && (
                  <p className="mt-1 text-[11px] text-ink-soft">
                    Nhóm: {comparisonCategoryLabel(picked.category)}
                  </p>
                )}
                {pickerOpen && (
                  <AssetVisualPicker
                    assets={assets}
                    selectedId={row.assetId}
                    onPick={(assetId) =>
                      update(row.id, (current) => ({ ...current, assetId }))
                    }
                    onClose={() => setOpenPickerRow(null)}
                  />
                )}
              </div>

              <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
                <label className="text-xs text-ink-soft">
                  {row.mode === "COMPARE" ? "Giỏ trái (0–10)" : "Ban đầu trong giỏ"}
                  <input
                    type="number"
                    min={row.mode === "REMOVE" ? 1 : 0}
                    max={row.mode === "ADD" ? 9 : 10}
                    step={1}
                    value={row.initialCount}
                    onChange={(event) =>
                      update(row.id, (current) => ({
                        ...current,
                        initialCount: clampCount(Number(event.target.value)),
                      }))
                    }
                    className="asset-input mt-1 min-h-11 tabular-nums"
                  />
                </label>

                <span
                  aria-hidden="true"
                  className={`mb-1.5 inline-flex h-8 min-w-10 items-center justify-center rounded-lg border px-2 text-sm font-bold tabular-nums ${
                    countBad
                      ? "border-berry/40 bg-[#fff1ee] text-berry"
                      : "border-leaf/30 bg-leaf-soft text-leaf"
                  }`}
                >
                  {row.mode === "COMPARE"
                    ? RELATION_SYMBOL[relation]
                    : row.mode === "ADD"
                      ? delta > 0
                        ? `+${delta}`
                        : "!"
                      : delta > 0
                        ? `−${delta}`
                        : "!"}
                </span>

                <label className="text-xs text-ink-soft">
                  {row.mode === "COMPARE"
                    ? "Giỏ phải (0–10)"
                    : row.mode === "ADD"
                      ? "Cần thêm thành"
                      : "Còn lại sau khi bớt"}
                  <input
                    type="number"
                    min={row.mode === "ADD" ? 1 : 0}
                    max={row.mode === "REMOVE" ? 9 : 10}
                    step={1}
                    value={row.targetCount}
                    onChange={(event) =>
                      update(row.id, (current) => ({
                        ...current,
                        targetCount: clampCount(Number(event.target.value)),
                      }))
                    }
                    className="asset-input mt-1 min-h-11 tabular-nums"
                  />
                </label>
              </div>

              <p className={`text-xs ${countBad ? "text-berry" : "text-ink-soft"}`}>
                {roundPreviewText(row, picked?.name ?? "")}
              </p>
            </li>
          );
        })}
      </ol>

      {value.length < COMPARISON_MAX_QUESTIONS && (
        <button type="button" className="asset-text-button mt-3" onClick={addRound}>
          + Thêm phiên ({value.length}/{COMPARISON_MAX_QUESTIONS})
        </button>
      )}
      {showErrors && issue && (
        <p role="alert" className="mt-2 text-sm text-berry">
          {issue}
        </p>
      )}
    </div>
  );
}

