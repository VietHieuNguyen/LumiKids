"use client";

import { useState } from "react";
import { SPATIAL_LABELS, SPATIAL_ZONES } from "../game-runtime/model/spatial-zones";
import type { SpatialZoneId } from "../game-runtime/model/spatial-zones";

export const SPATIAL_MAX_QUESTIONS = 5;
/** Local form state only, never sent to an invented generation endpoint. */
export interface SpatialQuestionDraft { id: string; animalAssetId: string; zoneId: SpatialZoneId }
export interface SpatialAnimalChoice { id: string; name: string }

export function spatialPrompt(name: string, zone: SpatialZoneId): string {
  return `Hãy dùng học liệu ${name}, sắp xếp vị trí của nó ở ${SPATIAL_LABELS[zone]} vật chuẩn.`;
}

export function SpatialPositionOptions({ animals, value, onChange, onPreview }: {
  animals: readonly SpatialAnimalChoice[];
  value: readonly SpatialQuestionDraft[];
  onChange: (questions: SpatialQuestionDraft[]) => void;
  onPreview?: (question: SpatialQuestionDraft) => void;
}) {
  const [selected, setSelected] = useState(0);
  return <section className="rounded-3xl border border-line bg-paper p-5" aria-label="Soạn câu hỏi vị trí trong không gian">
    <h2 className="text-xl font-bold">Vị trí trong không gian</h2>
    <p className="my-3 text-sm text-ink-soft">Mỗi phiên là một câu hỏi. Thêm tối đa 5 phiên, chơi thử rồi chọn độ khó khi lưu phiên bản.</p>
    {value.map((question, index) => {
      const name = animals.find((animal) => animal.id === question.animalAssetId)?.name;
      return <fieldset key={question.id} className="my-4 rounded-2xl border border-line p-4">
        <legend className="px-2 font-semibold">Phiên {index + 1}</legend>
        <div className="grid gap-3 sm:grid-cols-2"><label>Học liệu con vật<select className="asset-input mt-1 min-h-11 w-full" value={question.animalAssetId} onChange={(event) => onChange(value.map((entry) => entry.id === question.id ? { ...entry, animalAssetId: event.target.value } : entry))}><option value="">Chọn con vật</option>{animals.map((animal) => <option key={animal.id} value={animal.id}>{animal.name}</option>)}</select></label>
          <label>Vị trí so với hộp<select className="asset-input mt-1 min-h-11 w-full" value={question.zoneId} onChange={(event) => { const zoneId = SPATIAL_ZONES.find((zone) => zone === event.target.value); if (zoneId) onChange(value.map((entry) => entry.id === question.id ? { ...entry, zoneId } : entry)); }}>{SPATIAL_ZONES.map((zone) => <option key={zone} value={zone}>{SPATIAL_LABELS[zone]}</option>)}</select></label></div>
        <p className="my-3 rounded-xl bg-cream p-3 text-sm">{spatialPrompt(name ?? "con sư tử", question.zoneId)}</p>
        <div className="flex flex-wrap gap-2">{onPreview && <button type="button" className="asset-button-secondary" disabled={!name} aria-pressed={selected === index} onClick={() => { setSelected(index); onPreview(question); }}>Chơi thử phiên {index + 1}</button>}<button type="button" className="asset-button-secondary" disabled={value.length <= 1} onClick={() => { const next = value.filter((entry) => entry.id !== question.id); onChange(next); setSelected(0); if (next[0]?.animalAssetId) onPreview?.(next[0]); }}>Xóa phiên {index + 1}</button></div>
      </fieldset>;
    })}
    <button type="button" className="asset-button-secondary" disabled={value.length >= SPATIAL_MAX_QUESTIONS} onClick={() => { if (value.length < SPATIAL_MAX_QUESTIONS) onChange([...value, { id: crypto.randomUUID(), animalAssetId: "", zoneId: "FRONT" }]); }}>+ Thêm phiên ({value.length}/{SPATIAL_MAX_QUESTIONS})</button>
  </section>;
}
