"use client";
import { useState } from "react";
import { MEASUREMENT_STAGE_KINDS } from "@lumikids/shared";
import type { MeasurementStageKind } from "@lumikids/shared";
import type { MeasurementGenerationOptions as MeasurementOptions } from "./types";
import { difficultyLabels } from "../game-library/labels";
import type { MeasurementAssetChoice, MeasurementAssetChoices } from "./measurement-assets";
import { removeMeasurementStage } from "./measurement-assets";

const labels = { HORIZONTAL_LENGTH: "Đo chiều dài", VERTICAL_HEIGHT: "Đo chiều cao", CAPACITY: "Đong dung tích" };
function ChoicePicture({ choice, onRefresh }: { choice: MeasurementAssetChoice; onRefresh?: () => void }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const image = choice.image;
  if (!image || image.url === failedUrl) return <span className="grid h-20 place-items-center rounded-lg bg-cream text-3xl text-ink-soft" aria-label="Chưa có ảnh xem trước">▧</span>;
  // The URL is already validated by parseAssetReadUrl; never rewrite presigned URLs.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={image.url} alt="" referrerPolicy="no-referrer" className="h-20 w-full rounded-lg bg-cream object-contain" onError={() => { setFailedUrl(image.url); if (Date.parse(image.expiresAt) <= Date.now()) onRefresh?.(); }} />;
}

export function MeasurementOptionsForm({ value, onChange, choices = null, loading = false, error = "", onRetry }: {
  value: MeasurementOptions;
  onChange: (value: MeasurementOptions) => void;
  choices?: MeasurementAssetChoices | null;
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
}) {
  function selectAsset(kind: MeasurementStageKind, id: string | null) {
    const stageAssets = { ...value.stageAssets };
    if (id) stageAssets[kind] = id; else delete stageAssets[kind];
    onChange({ ...value, stageAssets });
  }
  return <div className="mt-5 min-w-0 space-y-4">
    <p className="text-sm text-ink-soft">Chọn vật cần đo cho từng màn. Trò dùng học liệu có sẵn; khối vuông và cốc đong do hệ thống chọn.</p>
    {loading && <p role="status" className="text-sm text-ink-soft">Đang tải học liệu…</p>}
    {error && <div role="alert" className="asset-error"><p>{error}</p><button type="button" className="asset-button-secondary mt-2" onClick={onRetry}>Tải lại học liệu</button></div>}
    <ol className="space-y-4">
      {value.stages.map((kind, index) => <li key={kind} className="min-w-0 rounded-2xl border border-line p-3 sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="font-semibold">Màn {index + 1}: {labels[kind]} · {kind === "CAPACITY" ? "Bình nước" : "Vật cần đo"}</span>
          <button type="button" className="asset-button-secondary" disabled={value.stages.length === 1} onClick={() => onChange(removeMeasurementStage(value, kind))} aria-label={`Bỏ màn ${labels[kind]}`}>Bỏ màn</button>
        </div>
        {choices && choices[kind].length === 0 ? <p role="status" className="rounded-xl bg-sun-soft p-3 text-sm text-ink-soft">Màn này chưa có đủ học liệu. Nhờ quản trị viên bổ sung vật đo{kind === "CAPACITY" ? ", bình và cốc đong" : ", khối vuông"} phù hợp.</p> :
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="group" aria-label={`Học liệu ${labels[kind]}`}>
            <button type="button" disabled={!choices || loading} aria-pressed={!value.stageAssets?.[kind]} onClick={() => selectAsset(kind, null)} className={`min-h-32 min-w-0 rounded-xl border-2 p-2 text-sm font-medium ${!value.stageAssets?.[kind] ? "border-leaf bg-leaf-soft" : "border-line bg-paper"}`}>
              <span className="grid h-20 place-items-center text-3xl text-leaf" aria-hidden="true">✦</span>Để hệ thống chọn
            </button>
            {choices?.[kind].map((choice) => <button key={choice.id} type="button" disabled={loading} aria-pressed={value.stageAssets?.[kind] === choice.id} onClick={() => selectAsset(kind, choice.id)} className={`min-h-32 min-w-0 rounded-xl border-2 p-2 text-left text-sm ${value.stageAssets?.[kind] === choice.id ? "border-leaf bg-leaf-soft" : "border-line bg-paper"}`}>
              <ChoicePicture choice={choice} onRefresh={onRetry} />
              <span className="mt-2 block break-words leading-5">{choice.name}</span>
            </button>)}
          </div>}
      </li>)}
    </ol>
    <div className="flex flex-wrap gap-2">
      {MEASUREMENT_STAGE_KINDS.filter((kind) => !value.stages.includes(kind)).map((kind) => <div key={kind} className="min-w-0">
        <button type="button" className="asset-button-secondary" disabled={!choices || loading || choices[kind].length === 0} onClick={() => onChange({ ...value, stages: MEASUREMENT_STAGE_KINDS.filter((entry) => entry === kind || value.stages.includes(entry)) })}>+ Thêm màn: {labels[kind]}</button>
        {choices?.[kind].length === 0 && <p className="mt-1 max-w-64 text-xs text-ink-soft">Chưa đủ học liệu {labels[kind].toLowerCase()}. Nhờ quản trị viên bổ sung.</p>}
      </div>)}
    </div>
    <label className="asset-label block">Độ khó
      <select className="asset-input mt-1" value={value.difficulty} onChange={(event) => onChange({ ...value, difficulty: event.target.value as MeasurementOptions["difficulty"] })}>
        {(["EASY", "MEDIUM", "HARD"] as const).map((difficulty) => <option key={difficulty} value={difficulty}>{difficultyLabels[difficulty]}</option>)}
      </select>
    </label>
    <p className="text-xs text-ink-soft">Khi lưu: Chỉ số 44 và độ khó đã chọn được giữ theo nội dung trò.</p>
  </div>;
}
