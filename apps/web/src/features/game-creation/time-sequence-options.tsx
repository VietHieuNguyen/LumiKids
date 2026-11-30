"use client";

import { useEffect, useState } from "react";
import { WEEK_DAYS, WEEK_DAY_LABELS, TIME_SLOTS, TIME_SLOT_LABELS, TIME_SEQUENCE_MAX_STAGES, timeSequenceStageSpec } from "@lumikids/shared";
import type { TimeSequenceContent, TimeSequenceStageSpec, WeekDay, TimeSlot } from "@lumikids/shared";
import { GameGenerationApi, GameGenerationApiError } from "./api";
import type { TimeActivityChoice } from "./api";
import type { GeneratedGame, GenerateGameInput } from "./types";
import { ShapePicture } from "../game-runtime/components/shape-picture";

export const timeSequencePrompts = [
  { title: "Chuyến tàu bảy ngày", prompt: "Hãy tạo trò chơi chuyến tàu bảy ngày, trong đó thiếu ngày thứ tư và thứ sáu, đưa ra 5 đáp án." },
  { title: "Nhật ký ba ngày", prompt: "Hãy tạo trò chơi nhật ký ba ngày: hôm qua bé tưới cây, hôm nay bé đọc sách, ngày mai bé đá bóng." },
  { title: "Kết hợp tàu và nhật ký", prompt: "Phiên 1 chuyến tàu thiếu thứ hai và chủ nhật; phiên 2 nhật ký ba ngày với đánh răng, đi học, xếp hình." },
];

export function TimeSequencePromptCards({ selected, onSelect }: { selected: string; onSelect: (prompt: string) => void }) {
  return <div className="mt-4 grid gap-3 sm:grid-cols-3" role="group" aria-label="Gợi ý Thứ tự thời gian">{timeSequencePrompts.map(({ title, prompt }, index) => <button type="button" key={title} aria-pressed={selected === prompt} onClick={() => onSelect(prompt)} className={`min-h-24 rounded-2xl border-2 p-4 text-left text-sm font-semibold ${selected === prompt ? "border-leaf bg-leaf-soft" : "border-line bg-cream"}`}><span className="mb-2 block text-2xl" aria-hidden="true">{["🚂", "☀", "✦"][index]}</span>{title}</button>)}</div>;
}

export function TimeSequenceWarnings({ generation }: { generation: GeneratedGame["generation"] }) {
  const messages: string[] = [];
  if (generation.warnings.includes("TIME_SEQUENCE_ACTIVITIES_UNAVAILABLE")) messages.push(`Kho chưa có các hoạt động: ${generation.unavailableRequests?.join(", ") || "một số hoạt động được yêu cầu"}`);
  if (generation.warnings.includes("TIME_SEQUENCE_ACTIVITIES_COMPLETED")) messages.push("Hệ thống đã bổ sung hoạt động cho đủ ba tranh");
  if (generation.warnings.includes("TIME_SEQUENCE_CARD_COUNT_ADJUSTED")) messages.push("Số thẻ đã được điều chỉnh, ít nhất bằng số ngày thiếu và nhiều nhất bảy thẻ");
  return messages.length ? <ul role="status" className="rounded-2xl border border-line bg-sun-soft p-4 text-sm">{messages.map((message) => <li key={message}>{message}</li>)}</ul> : null;
}

type EditorDraft = { index: number | null; id?: string; mode: "WEEK_TRAIN" | "DAILY_TIMELINE"; missingDays: WeekDay[]; cardCount: number; activities: Partial<Record<TimeSlot, string>> };

export function TimeSequenceEditor({ content, api, busy, onGenerate, onUnauthorized }: { content: TimeSequenceContent; api: GameGenerationApi; busy: boolean; onGenerate: (input: GenerateGameInput) => Promise<boolean>; onUnauthorized: () => void }) {
  const [editing, setEditing] = useState<EditorDraft | null>(null);
  const [choices, setChoices] = useState<TimeActivityChoice[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      setLoading(true);
      try {
        const values = await api.timeSequenceAssets(abort.signal);
        if (abort.signal.aborted) return;
        setChoices(values);
        setError("");
        const expires = values.flatMap((choice) => choice.image ? [Date.parse(choice.image.expiresAt)] : []);
        if (expires.length) timer = setTimeout(load, Math.max(1000, Math.min(...expires) - Date.now() - 30000));
      } catch (reason) {
        if (abort.signal.aborted) return;
        if (reason instanceof GameGenerationApiError && reason.status === 401) onUnauthorized();
        setError(reason instanceof Error ? reason.message : "Không tải được kho hoạt động.");
      } finally { if (!abort.signal.aborted) setLoading(false); }
    }
    void load();
    return () => { abort.abort(); clearTimeout(timer); };
  }, [api, onUnauthorized, refresh]);
  const urls = Object.fromEntries(choices.filter((choice) => choice.image).map((choice) => [choice.id, choice.image!.url]));
  const bounds = Object.fromEntries(choices.map((choice) => [choice.id, choice.image?.visualBounds ?? null]));
  const specs = () => content.stages.map(timeSequenceStageSpec);
  async function generate(stages: TimeSequenceStageSpec[]) {
    if (await onGenerate({ gameType: "TIME_SEQUENCE", prompt: "Thứ tự thời gian", timeSequence: { stages } })) setEditing(null);
    else setRefresh((value) => value + 1);
  }
  function open(index: number | null, mode: EditorDraft["mode"]) {
    const stage = index === null ? null : content.stages[index];
    const spec = stage ? timeSequenceStageSpec(stage) : null;
    setEditing({ index, id: stage?.id, mode, missingDays: spec?.mode === "WEEK_TRAIN" ? spec.missingDays : ["WEDNESDAY"], cardCount: spec?.mode === "WEEK_TRAIN" ? spec.cardCount ?? 4 : 4, activities: spec?.mode === "DAILY_TIMELINE" ? spec.activities : {} });
  }
  function save() {
    if (!editing) return;
    const spec: TimeSequenceStageSpec = editing.mode === "WEEK_TRAIN"
      ? { ...(editing.id ? { id: editing.id } : {}), mode: editing.mode, missingDays: editing.missingDays, cardCount: editing.cardCount }
      : { ...(editing.id ? { id: editing.id } : {}), mode: editing.mode, activities: { YESTERDAY: editing.activities.YESTERDAY!, TODAY: editing.activities.TODAY!, TOMORROW: editing.activities.TOMORROW! } };
    const next = specs();
    if (editing.index === null) next.push(spec); else next[editing.index] = spec;
    void generate(next);
  }
  const valid = editing && (editing.mode === "WEEK_TRAIN" ? editing.missingDays.length >= 1 && editing.missingDays.length <= 6 && editing.cardCount >= editing.missingDays.length : TIME_SLOTS.every((slot) => choices.some((choice) => choice.id === editing.activities[slot])) && new Set(Object.values(editing.activities)).size === 3);
  return <section className="space-y-4 rounded-2xl border border-line bg-paper p-4 sm:p-5" aria-label="Chỉnh sửa các màn Thứ tự thời gian">
    <h3 className="font-display text-xl font-bold">Các màn chơi</h3>
    <p className="text-sm text-ink-soft">Chỉnh màn rồi lưu thay đổi để cập nhật bản chơi thử và lời đọc.</p>
    {error && <div role="alert" className="asset-error">{error} <button type="button" onClick={() => setRefresh((value) => value + 1)}>Tải lại kho</button></div>}
    <fieldset disabled={busy} className="space-y-3 disabled:opacity-60"><legend className="sr-only">Danh sách màn</legend>
      <ol className="space-y-3">{content.stages.map((stage, index) => <li key={stage.id} className="rounded-xl border border-line p-3">
        <p className="font-semibold">Màn {index + 1}: {stage.mode === "WEEK_TRAIN" ? "Chuyến tàu bảy ngày" : "Nhật ký ba ngày"}</p>
        {stage.mode === "WEEK_TRAIN" ? <p className="mt-1 text-sm">Thiếu {stage.missingDays.map((day) => WEEK_DAY_LABELS[day]).join(", ")} · {stage.cards.length} thẻ</p> : <div className="mt-3 grid grid-cols-3 gap-2">{TIME_SLOTS.map((slot) => {
          const card = stage.cards.find((entry) => entry.id === stage.answer[slot])!;
          return <div key={slot} className="text-center text-xs"><span className="font-semibold">{TIME_SLOT_LABELS[slot]}</span><div className="mx-auto mt-1 h-20 w-20"><ShapePicture assetId={card.assetId} label={choices.find((choice) => choice.id === card.assetId)?.phrase ?? "Tranh hoạt động"} assetUrls={urls} assetBounds={bounds} onAssetError={() => setRefresh((value) => value + 1)} /></div><p>{choices.find((choice) => choice.id === card.assetId)?.phrase ?? (loading ? "Đang tải…" : "Tranh hoạt động")}</p></div>;
        })}</div>}
        <div className="mt-3 flex flex-wrap gap-2"><button type="button" className="asset-button-secondary" onClick={() => open(index, stage.mode)}>Sửa</button><button type="button" className="asset-button-secondary" disabled={content.stages.length === 1} onClick={() => void generate(specs().filter((_, position) => position !== index))}>Xóa</button>{[-1, 1].map((direction) => <button type="button" key={direction} className="asset-button-secondary" aria-label={`${direction < 0 ? "Đưa lên" : "Đưa xuống"} màn ${index + 1}`} disabled={index + direction < 0 || index + direction >= content.stages.length} onClick={() => { const next = specs(); [next[index], next[index + direction]] = [next[index + direction], next[index]]; void generate(next); }}>{direction < 0 ? "↑" : "↓"}</button>)}</div>
      </li>)}</ol>
      <div className="flex flex-wrap gap-2"><button type="button" className="asset-button-secondary" disabled={content.stages.length >= TIME_SEQUENCE_MAX_STAGES} onClick={() => open(null, "WEEK_TRAIN")}>+ Chuyến tàu bảy ngày</button><button type="button" className="asset-button-secondary" disabled={content.stages.length >= TIME_SEQUENCE_MAX_STAGES || loading || choices.length < 3} onClick={() => open(null, "DAILY_TIMELINE")}>+ Nhật ký ba ngày</button></div>
      {!loading && choices.length < 3 && <p className="text-sm text-ink-soft">Kho cần ít nhất ba tranh hoạt động khác nhau. Nhờ quản trị viên bổ sung để tạo nhật ký.</p>}
      {editing && <div className="space-y-4 rounded-xl border-2 border-leaf bg-leaf-soft p-4" role="group" aria-label="Thông tin màn đang sửa">
        <h4 className="font-semibold">{editing.index === null ? "Thêm màn" : `Sửa màn ${editing.index + 1}`} · {editing.mode === "WEEK_TRAIN" ? "Chuyến tàu bảy ngày" : "Nhật ký ba ngày"}</h4>
        {editing.mode === "WEEK_TRAIN" ? <><p className="text-sm">Chọn từ một đến sáu ngày thiếu</p><div className="flex flex-wrap gap-2">{WEEK_DAYS.map((day) => <button type="button" key={day} aria-pressed={editing.missingDays.includes(day)} disabled={!editing.missingDays.includes(day) && editing.missingDays.length === 6} className={`rounded-xl border-2 px-3 py-3 text-sm ${editing.missingDays.includes(day) ? "border-leaf bg-paper" : "border-line"}`} onClick={() => { const days = WEEK_DAYS.filter((value) => value === day ? !editing.missingDays.includes(value) : editing.missingDays.includes(value)); setEditing({ ...editing, missingDays: days, cardCount: Math.min(7, days.length + 3) }); }}>{WEEK_DAY_LABELS[day]}</button>)}</div><label className="asset-label">Số thẻ<select className="asset-input" value={editing.cardCount} onChange={(event) => setEditing({ ...editing, cardCount: Number(event.target.value) })}>{Array.from({ length: 8 - Math.max(1, editing.missingDays.length) }, (_, index) => Math.max(1, editing.missingDays.length) + index).map((count) => <option key={count}>{count}</option>)}</select></label></> : TIME_SLOTS.map((slot) => <fieldset key={slot}><legend className="mb-2 font-semibold">{TIME_SLOT_LABELS[slot]}</legend><div className="grid max-h-64 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-4">{choices.map((choice) => <button type="button" key={choice.id} disabled={TIME_SLOTS.some((other) => other !== slot && editing.activities[other] === choice.id)} aria-pressed={editing.activities[slot] === choice.id} className={`rounded-xl border-2 bg-paper p-2 text-sm disabled:opacity-40 ${editing.activities[slot] === choice.id ? "border-leaf" : "border-line"}`} onClick={() => setEditing({ ...editing, activities: { ...editing.activities, [slot]: choice.id } })}><span className="mx-auto block h-20 w-20"><ShapePicture assetId={choice.id} label={choice.name} assetUrls={urls} assetBounds={bounds} onAssetError={() => setRefresh((value) => value + 1)} /></span>{choice.phrase}</button>)}</div></fieldset>)}
        <div className="flex gap-2"><button type="button" className="asset-button-primary" disabled={!valid} onClick={save}>Lưu thay đổi màn</button><button type="button" className="asset-button-secondary" onClick={() => setEditing(null)}>Hủy</button></div>
      </div>}
    </fieldset>
  </section>;
}
