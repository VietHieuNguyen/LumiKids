"use client";
import { useState } from "react";
import { SHAPE_LABELS, SHAPES_BY_MODE } from "@lumikids/shared";
import type { ShapeGameMode, ShapePickOptions, ShapeValue } from "@lumikids/shared";
import { filterShapeAssets } from "./shape-assets";
import type { ShapeAssetChoice } from "./shape-assets";
import type { GeneratedGame } from "./types";

export const SHAPE_MAX_QUESTIONS = 20;

export const SHAPE_MODE_CARDS: readonly {
  mode: ShapeGameMode;
  icon: string;
  title: string;
  subtitle: string;
}[] = [
  { mode: "FLAT_SHAPE", icon: "◯ △", title: "Hình phẳng (2D)", subtitle: "Tròn, vuông, tam giác, chữ nhật" },
  { mode: "SOLID_SHAPE", icon: "◒ ◇", title: "Hình khối (3D)", subtitle: "Cầu, lập phương, trụ, hộp, nón" },
  { mode: "MIXED", icon: "◯ ◇", title: "Kết hợp 2D & 3D", subtitle: "Trộn câu hỏi hình phẳng và hình khối" },
];

export function toggleShapeObject(current: readonly string[], assetId: string): string[] {
  if (current.includes(assetId)) return current.filter((id) => id !== assetId);
  if (current.length >= SHAPE_MAX_QUESTIONS) return [...current];
  return [...current, assetId];
}

/** Switches mode and keeps only previously selected objects that fit the new mode. */
export function switchShapeGameMode(
  current: ShapePickOptions,
  nextMode: ShapeGameMode,
  assets: readonly ShapeAssetChoice[],
): ShapePickOptions {
  if (current.mode === nextMode) return current;
  const byId = new Map(assets.map((asset) => [asset.id, asset]));
  const kept = current.objectAssetIds.filter((id) => {
    const asset = byId.get(id);
    return asset && (nextMode === "MIXED" || asset.questionMode === nextMode);
  });
  return { mode: nextMode, objectAssetIds: kept };
}

/** Picks up to `count` diverse objects matching the chosen mode (preferring EXACT & distinct shapes). */
export function quickPickShapeObjects(
  mode: ShapeGameMode,
  assets: readonly ShapeAssetChoice[],
  count = 6,
): string[] {
  const pool = assets.filter((asset) => mode === "MIXED" || asset.questionMode === mode);
  const sorted = [...pool].sort(
    (a, b) =>
      Number(a.fidelity !== "EXACT") - Number(b.fidelity !== "EXACT") ||
      a.name.localeCompare(b.name, "vi"),
  );
  const picked: ShapeAssetChoice[] = [];
  const usedShapes = new Set<ShapeValue>();

  const takeFrom = (list: readonly ShapeAssetChoice[], limit: number) => {
    for (const item of list) {
      if (picked.length >= limit) break;
      if (picked.includes(item) || usedShapes.has(item.shape)) continue;
      picked.push(item);
      usedShapes.add(item.shape);
    }
    for (const item of list) {
      if (picked.length >= limit) break;
      if (picked.includes(item)) continue;
      picked.push(item);
    }
  };

  if (mode === "MIXED") {
    const flat = sorted.filter((item) => item.questionMode === "FLAT_SHAPE");
    const solid = sorted.filter((item) => item.questionMode === "SOLID_SHAPE");
    const half = Math.ceil(count / 2);
    takeFrom(flat, half);
    takeFrom(solid, count);
    takeFrom(sorted, count);
  } else {
    takeFrom(sorted, count);
  }

  return picked.slice(0, SHAPE_MAX_QUESTIONS).map((item) => item.id);
}

/** First validation issue blocking generation, or "" when picks are ready. */
export function shapePickIssue(
  value: ShapePickOptions,
  assets: readonly ShapeAssetChoice[],
): string {
  const { mode, objectAssetIds } = value;
  if (objectAssetIds.length < 1 || objectAssetIds.length > SHAPE_MAX_QUESTIONS)
    return `Chọn từ 1 đến ${SHAPE_MAX_QUESTIONS} đồ vật để tạo câu hỏi.`;
  const byId = new Map(assets.map((asset) => [asset.id, asset]));
  const picked = objectAssetIds.map((id) => byId.get(id));
  if (picked.some((item) => !item))
    return "Có đồ vật không còn khả dụng. Hãy tải lại danh sách.";
  if (mode !== "MIXED" && picked.some((item) => item!.questionMode !== mode))
    return "Tất cả đồ vật phải thuộc đúng chế độ hình đã chọn.";
  if (mode === "MIXED" && picked.length >= 2) {
    const kinds = new Set(picked.map((item) => item!.questionMode));
    if (kinds.size < 2)
      return "Chế độ Kết hợp (từ 2 câu trở lên) cần chọn ít nhất 1 đồ vật hình phẳng và 1 đồ vật hình khối.";
  }
  return "";
}

export function ShapePickOptionsForm({
  assets,
  value,
  onChange,
  showErrors,
}: {
  assets: readonly ShapeAssetChoice[];
  value: ShapePickOptions;
  onChange: (next: ShapePickOptions) => void;
  showErrors: boolean;
}) {
  const [shapeFilter, setShapeFilter] = useState<ShapeValue | "">("");
  const [query, setQuery] = useState("");
  const byId = new Map(assets.map((asset) => [asset.id, asset]));
  const modeAssets = assets.filter(
    (asset) => value.mode === "MIXED" || asset.questionMode === value.mode,
  );
  const availableShapes: ShapeValue[] =
    value.mode === "MIXED"
      ? [...SHAPES_BY_MODE.FLAT_SHAPE, ...SHAPES_BY_MODE.SOLID_SHAPE]
      : [...SHAPES_BY_MODE[value.mode]];
  const activeShapeFilter =
    shapeFilter && availableShapes.includes(shapeFilter) ? shapeFilter : "";
  const visible = filterShapeAssets(assets, value.mode, activeShapeFilter, query);
  const issue = shapePickIssue(value, assets);
  const selectedAssets = value.objectAssetIds
    .map((id) => byId.get(id))
    .filter((item): item is ShapeAssetChoice => Boolean(item));

  return (
    <div className="mt-6 space-y-5">
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-base font-semibold">2. Chọn chế độ hình</p>
          <span className="text-xs text-ink-soft">Không dùng AI</span>
        </div>
        <div
          role="radiogroup"
          aria-label="Chế độ Nhận biết hình"
          className="mt-3 grid gap-2.5 sm:grid-cols-3"
        >
          {SHAPE_MODE_CARDS.map((card) => {
            const active = value.mode === card.mode;
            return (
              <button
                key={card.mode}
                type="button"
                role="radio"
                aria-checked={active}
                data-shape-mode={card.mode}
                onClick={() => {
                  setShapeFilter("");
                  onChange(switchShapeGameMode(value, card.mode, assets));
                }}
                className={`rounded-2xl border-2 p-3.5 text-left transition ${
                  active
                    ? "border-leaf bg-leaf-soft text-ink"
                    : "border-line bg-cream text-ink hover:border-leaf/50"
                }`}
              >
                <span aria-hidden="true" className="mb-1.5 block text-xl text-leaf">
                  {card.icon}
                </span>
                <span className="block text-sm font-bold">{card.title}</span>
                <span className="mt-0.5 block text-xs leading-5 text-ink-soft">
                  {card.subtitle}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-base font-semibold">
            3. Chọn đồ vật làm câu hỏi ({value.objectAssetIds.length}/{SHAPE_MAX_QUESTIONS})
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              className="asset-text-button min-h-8 text-xs"
              disabled={modeAssets.length === 0}
              onClick={() =>
                onChange({
                  mode: value.mode,
                  objectAssetIds: quickPickShapeObjects(value.mode, assets, 6),
                })
              }
            >
              Chọn nhanh 6 câu
            </button>
            {value.objectAssetIds.length > 0 && (
              <button
                type="button"
                className="asset-text-button min-h-8 text-xs text-ink-soft"
                onClick={() => onChange({ mode: value.mode, objectAssetIds: [] })}
              >
                Bỏ chọn hết
              </button>
            )}
          </div>
        </div>
        <p className="mt-1 text-xs leading-5 text-ink-soft">
          Mỗi đồ vật được chọn là một câu hỏi với 3 đáp án hình chuẩn (đáp án đúng tự lấy từ metadata của học liệu). Độ khó chọn sau khi chơi thử.
        </p>

        <div className="mt-3 flex flex-wrap gap-1.5" role="group" aria-label="Lọc theo hình">
          <button
            type="button"
            onClick={() => setShapeFilter("")}
            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
              activeShapeFilter === ""
                ? "bg-leaf text-paper"
                : "bg-cream text-ink-soft hover:text-ink"
            }`}
          >
            Tất cả ({modeAssets.length})
          </button>
          {availableShapes.map((shape) => {
            const count = modeAssets.filter((item) => item.shape === shape).length;
            if (count === 0) return null;
            return (
              <button
                key={shape}
                type="button"
                onClick={() => setShapeFilter(activeShapeFilter === shape ? "" : shape)}
                className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                  activeShapeFilter === shape
                    ? "bg-leaf text-paper"
                    : "bg-cream text-ink-soft hover:text-ink"
                }`}
              >
                {SHAPE_LABELS[shape]} ({count})
              </button>
            );
          })}
        </div>

        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Tìm đồ vật (đồng hồ, quả bóng, lon nước, cánh cửa...)"
          aria-label="Tìm đồ vật nhận biết hình"
          className="asset-input mt-2.5 min-h-10 py-2 text-xs"
        />

        {visible.length === 0 ? (
          <p className="mt-3 rounded-xl border border-line bg-cream/50 p-4 text-xs text-ink-soft">
            Không có đồ vật nào phù hợp với bộ lọc hiện tại.
          </p>
        ) : (
          <div className="mt-3 grid max-h-72 grid-cols-2 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-3 md:grid-cols-4">
            {visible.map((asset) => {
              const order = value.objectAssetIds.indexOf(asset.id);
              const selected = order !== -1;
              return (
                <button
                  key={asset.id}
                  type="button"
                  aria-pressed={selected}
                  data-shape-asset={asset.id}
                  onClick={() =>
                    onChange({
                      mode: value.mode,
                      objectAssetIds: toggleShapeObject(value.objectAssetIds, asset.id),
                    })
                  }
                  className={`relative flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-center transition ${
                    selected
                      ? "border-leaf bg-leaf-soft ring-2 ring-leaf/25"
                      : "border-line bg-paper hover:border-leaf/50"
                  }`}
                >
                  {selected && (
                    <span className="absolute right-1.5 top-1.5 rounded-full bg-leaf px-1.5 py-0.5 text-[10px] font-bold leading-none text-paper">
                      Câu {order + 1}
                    </span>
                  )}
                  <span className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-lg bg-cream/60 p-1">
                    {asset.image ? (
                      /* eslint-disable-next-line @next/next/no-img-element -- Short-lived signed preview read URLs */
                      <img
                        src={asset.image.url}
                        alt={asset.name}
                        className="h-full w-full object-contain"
                        loading="lazy"
                      />
                    ) : (
                      <span className="text-[11px] text-ink-soft">Ảnh</span>
                    )}
                  </span>
                  <span className="line-clamp-2 text-xs font-semibold leading-tight text-ink">
                    {asset.name}
                  </span>
                  <span className="rounded-full bg-cream px-2 py-0.5 text-[10px] font-medium text-ink-soft">
                    {SHAPE_LABELS[asset.shape]}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {selectedAssets.length > 0 && (
          <div className="mt-3 rounded-xl border border-line bg-cream/40 p-2.5">
            <p className="mb-1.5 text-[11px] font-semibold text-ink-soft">
              Đã chọn ({selectedAssets.length} câu):
            </p>
            <div className="flex flex-wrap gap-1.5">
              {selectedAssets.map((asset, index) => (
                <span
                  key={asset.id}
                  className="inline-flex items-center gap-1 rounded-full border border-leaf/30 bg-paper px-2.5 py-1 text-xs text-ink"
                >
                  <span className="font-semibold text-leaf">{index + 1}.</span>
                  <span>{asset.name}</span>
                  <button
                    type="button"
                    aria-label={`Bỏ ${asset.name}`}
                    onClick={() =>
                      onChange({
                        mode: value.mode,
                        objectAssetIds: value.objectAssetIds.filter((id) => id !== asset.id),
                      })
                    }
                    className="ml-0.5 text-ink-soft hover:text-berry"
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {showErrors && issue && (
        <p role="alert" className="text-sm text-berry">
          {issue}
        </p>
      )}
    </div>
  );
}

export function ShapeGenerationWarnings({ generation }: { generation: GeneratedGame["generation"] }) {
  const messages: string[] = [];
  if (generation.warnings.includes("SHAPE_OBJECTS_UNAVAILABLE"))
    messages.push(`Chưa có học liệu: ${generation.unavailableRequests?.join(", ") || "một số đồ vật được yêu cầu"}`);
  if (generation.warnings.includes("SHAPE_OBJECTS_SKIPPED"))
    messages.push("Một số đồ vật chưa tạo được câu hỏi rõ ràng nên đã bỏ qua");
  if (generation.warnings.includes("SHAPE_MIXED_COMPLETED"))
    messages.push("Đã thêm một câu loại còn lại để trò có cả hình phẳng và hình khối");
  return messages.length ? (
    <ul role="status" className="space-y-2 rounded-2xl border border-sun-edge/30 bg-sun-soft p-4 text-sm leading-6 text-ink">
      {messages.map((message) => (
        <li key={message}>{message}</li>
      ))}
    </ul>
  ) : null;
}
