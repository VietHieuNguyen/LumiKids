"use client";

import { useEffect, useState } from "react";
import {
  WEEK_DAYS,
  WEEK_DAY_LABELS,
  WEEK_TRAIN_MAX_MISSING,
  TIME_SLOTS,
  TIME_SLOT_LABELS,
  TIME_SEQUENCE_MAX_STAGES,
  timeSequenceStageSpec,
} from "@lumikids/shared";
import type {
  TimeSequenceContent,
  TimeSequenceMode,
  TimeSequenceStageSpec,
  WeekDay,
  TimeSlot,
} from "@lumikids/shared";
import { GameGenerationApi, GameGenerationApiError } from "./api";
import type { TimeActivityChoice } from "./api";
import type { GeneratedGame, GenerateGameInput } from "./types";
import { ShapePicture } from "../game-runtime/components/shape-picture";

export interface TimeSequenceStageDraft {
  id: string;
  mode: TimeSequenceMode;
  missingDays: WeekDay[];
  cardCount: number;
  activities: Partial<Record<TimeSlot, string>>;
}

export const INITIAL_TIME_SEQUENCE_STAGES: TimeSequenceStageDraft[] = [
  {
    id: "ts-1",
    mode: "WEEK_TRAIN",
    missingDays: ["WEDNESDAY", "FRIDAY"],
    cardCount: 5,
    activities: {},
  },
];

export function toggleWeekTrainDay(
  current: readonly WeekDay[],
  day: WeekDay,
): WeekDay[] {
  if (current.includes(day)) return current.filter((item) => item !== day);
  if (current.length >= WEEK_TRAIN_MAX_MISSING) return [...current];
  return WEEK_DAYS.filter((item) => item === day || current.includes(item));
}

export function addTimeSequenceStage(
  current: readonly TimeSequenceStageDraft[],
  mode: TimeSequenceMode,
  choices: readonly TimeActivityChoice[],
): TimeSequenceStageDraft[] {
  if (current.length >= TIME_SEQUENCE_MAX_STAGES) return [...current];
  const nextId = `ts-${Date.now().toString(36)}-${current.length + 1}`;
  if (mode === "WEEK_TRAIN") {
    return [
      ...current,
      {
        id: nextId,
        mode: "WEEK_TRAIN",
        missingDays: ["WEDNESDAY", "FRIDAY"],
        cardCount: 5,
        activities: {},
      },
    ];
  }
  const defaults: Partial<Record<TimeSlot, string>> =
    choices.length >= 3
      ? {
          YESTERDAY: choices[0].id,
          TODAY: choices[1].id,
          TOMORROW: choices[2].id,
        }
      : {};
  return [
    ...current,
    {
      id: nextId,
      mode: "DAILY_TIMELINE",
      missingDays: ["WEDNESDAY"],
      cardCount: 4,
      activities: defaults,
    },
  ];
}

export function removeTimeSequenceStage(
  current: readonly TimeSequenceStageDraft[],
  index: number,
): TimeSequenceStageDraft[] {
  if (current.length <= 1) return [...current];
  return current.filter((_, position) => position !== index);
}

export function moveTimeSequenceStage(
  current: readonly TimeSequenceStageDraft[],
  index: number,
  direction: -1 | 1,
): TimeSequenceStageDraft[] {
  const target = index + direction;
  if (target < 0 || target >= current.length) return [...current];
  const next = [...current];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** First validation issue blocking generation, or "" when every stage is ready. */
export function timeSequenceStagesIssue(
  stages: readonly TimeSequenceStageDraft[],
  choices: readonly TimeActivityChoice[],
): string {
  if (stages.length < 1 || stages.length > TIME_SEQUENCE_MAX_STAGES)
    return `Thiết lập từ 1 đến ${TIME_SEQUENCE_MAX_STAGES} màn chơi.`;
  const availableIds = new Set(choices.map((choice) => choice.id));
  for (let i = 0; i < stages.length; i++) {
    const stage = stages[i];
    if (stage.mode === "WEEK_TRAIN") {
      if (
        stage.missingDays.length < 1 ||
        stage.missingDays.length > WEEK_TRAIN_MAX_MISSING
      )
        return `Màn ${i + 1}: chọn từ 1 đến ${WEEK_TRAIN_MAX_MISSING} ngày bị thiếu.`;
      if (
        stage.cardCount < stage.missingDays.length ||
        stage.cardCount > WEEK_DAYS.length
      )
        return `Màn ${i + 1}: số thẻ phải từ ${stage.missingDays.length} đến ${WEEK_DAYS.length}.`;
    } else {
      if (choices.length < 3)
        return "Kho cần ít nhất 3 tranh hoạt động khác nhau để tạo màn Nhật ký ba ngày.";
      const picked = TIME_SLOTS.map((slot) => stage.activities[slot]);
      if (picked.some((id) => !id || !availableIds.has(id)))
        return `Màn ${i + 1}: chọn đủ 3 tranh cho Hôm qua, Hôm nay và Ngày mai.`;
      if (new Set(picked).size !== 3)
        return `Màn ${i + 1}: 3 tranh hoạt động phải khác nhau.`;
    }
  }
  return "";
}

export function timeSequenceStageSpecs(
  stages: readonly TimeSequenceStageDraft[],
): TimeSequenceStageSpec[] {
  return stages.map((stage) =>
    stage.mode === "WEEK_TRAIN"
      ? {
          mode: "WEEK_TRAIN",
          missingDays: WEEK_DAYS.filter((day) => stage.missingDays.includes(day)),
          cardCount: Math.min(
            WEEK_DAYS.length,
            Math.max(stage.missingDays.length, stage.cardCount),
          ),
        }
      : {
          mode: "DAILY_TIMELINE",
          activities: {
            YESTERDAY: stage.activities.YESTERDAY ?? "",
            TODAY: stage.activities.TODAY ?? "",
            TOMORROW: stage.activities.TOMORROW ?? "",
          },
        },
  );
}

export function TimeSequenceOptionsForm({
  choices,
  loadingChoices,
  value,
  onChange,
  onRefreshChoices,
  showErrors,
}: {
  choices: readonly TimeActivityChoice[];
  loadingChoices: boolean;
  value: readonly TimeSequenceStageDraft[];
  onChange: (next: TimeSequenceStageDraft[]) => void;
  onRefreshChoices?: () => void;
  showErrors: boolean;
}) {
  const urls = Object.fromEntries(
    choices.filter((choice) => choice.image).map((choice) => [choice.id, choice.image!.url]),
  );
  const bounds = Object.fromEntries(
    choices.map((choice) => [choice.id, choice.image?.visualBounds ?? null]),
  );
  const issue = timeSequenceStagesIssue(value, choices);

  function updateStage(
    index: number,
    updater: (stage: TimeSequenceStageDraft) => TimeSequenceStageDraft,
  ) {
    onChange(value.map((stage, pos) => (pos === index ? updater(stage) : stage)));
  }

  return (
    <div className="mt-6 space-y-4">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-base font-semibold">
            2. Thiết lập các màn Thứ tự thời gian ({value.length}/{TIME_SEQUENCE_MAX_STAGES})
          </p>
        </div>
        <p className="mt-1 text-xs leading-5 text-ink-soft">
          Mỗi màn chọn Chuyến tàu 7 ngày hoặc Nhật ký 3 ngày từ kho hoạt động có sẵn. Độ khó chọn sau khi xem trước. Không dùng AI.
        </p>
      </div>

      <ol className="space-y-4">
        {value.map((stage, index) => (
          <li
            key={stage.id}
            data-time-stage={index + 1}
            className="space-y-3 rounded-2xl border border-line bg-cream/35 p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-leaf px-2.5 py-0.5 text-xs font-bold text-paper">
                  Màn {index + 1}
                </span>
                <div
                  role="group"
                  aria-label={`Chọn dạng cho màn ${index + 1}`}
                  className="inline-flex rounded-xl border border-line bg-paper p-0.5"
                >
                  <button
                    type="button"
                    aria-pressed={stage.mode === "WEEK_TRAIN"}
                    onClick={() =>
                      updateStage(index, (current) => ({
                        ...current,
                        mode: "WEEK_TRAIN",
                        missingDays: current.missingDays.length
                          ? current.missingDays
                          : ["WEDNESDAY", "FRIDAY"],
                        cardCount: Math.max(
                          current.missingDays.length || 2,
                          Math.min(7, current.cardCount || 5),
                        ),
                      }))
                    }
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                      stage.mode === "WEEK_TRAIN"
                        ? "bg-leaf-soft text-leaf"
                        : "text-ink-soft hover:text-ink"
                    }`}
                  >
                    🚂 Chuyến tàu 7 ngày
                  </button>
                  <button
                    type="button"
                    aria-pressed={stage.mode === "DAILY_TIMELINE"}
                    disabled={!loadingChoices && choices.length < 3}
                    onClick={() =>
                      updateStage(index, (current) => ({
                        ...current,
                        mode: "DAILY_TIMELINE",
                        activities:
                          TIME_SLOTS.every((slot) => current.activities[slot]) || choices.length < 3
                            ? current.activities
                            : {
                                YESTERDAY: choices[0].id,
                                TODAY: choices[1].id,
                                TOMORROW: choices[2].id,
                              },
                      }))
                    }
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition disabled:opacity-40 ${
                      stage.mode === "DAILY_TIMELINE"
                        ? "bg-leaf-soft text-leaf"
                        : "text-ink-soft hover:text-ink"
                    }`}
                  >
                    ☀ Nhật ký 3 ngày
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label={`Đưa lên màn ${index + 1}`}
                  disabled={index === 0}
                  onClick={() => onChange(moveTimeSequenceStage(value, index, -1))}
                  className="rounded-lg border border-line bg-paper px-2 py-1 text-xs disabled:opacity-40"
                >
                  ↑
                </button>
                <button
                  type="button"
                  aria-label={`Đưa xuống màn ${index + 1}`}
                  disabled={index === value.length - 1}
                  onClick={() => onChange(moveTimeSequenceStage(value, index, 1))}
                  className="rounded-lg border border-line bg-paper px-2 py-1 text-xs disabled:opacity-40"
                >
                  ↓
                </button>
                {value.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Xóa màn ${index + 1}`}
                    onClick={() => onChange(removeTimeSequenceStage(value, index))}
                    className="rounded-lg border border-line bg-paper px-2 py-1 text-xs text-berry"
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            {stage.mode === "WEEK_TRAIN" ? (
              <div className="space-y-3">
                <div>
                  <p className="text-xs font-semibold text-ink">
                    Chọn các ngày bị thiếu trên đoàn tàu ({stage.missingDays.length}/{WEEK_TRAIN_MAX_MISSING} ngày):
                  </p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {WEEK_DAYS.map((day) => {
                      const picked = stage.missingDays.includes(day);
                      const disabled =
                        !picked && stage.missingDays.length >= WEEK_TRAIN_MAX_MISSING;
                      return (
                        <button
                          key={day}
                          type="button"
                          aria-pressed={picked}
                          disabled={disabled}
                          onClick={() =>
                            updateStage(index, (current) => {
                              const nextDays = toggleWeekTrainDay(current.missingDays, day);
                              return {
                                ...current,
                                missingDays: nextDays,
                                cardCount: Math.min(
                                  WEEK_DAYS.length,
                                  Math.max(nextDays.length, current.cardCount),
                                ),
                              };
                            })
                          }
                          className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-40 ${
                            picked
                              ? "border-leaf bg-leaf-soft text-leaf"
                              : "border-line bg-paper text-ink hover:border-leaf/50"
                          }`}
                        >
                          {WEEK_DAY_LABELS[day]}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label className="flex flex-wrap items-center gap-2 text-xs font-semibold text-ink">
                  <span>Số thẻ ngày cho bé chọn:</span>
                  <select
                    aria-label={`Số thẻ màn ${index + 1}`}
                    className="asset-input min-h-9 w-auto py-1 text-xs"
                    value={Math.max(stage.missingDays.length || 1, stage.cardCount)}
                    onChange={(event) =>
                      updateStage(index, (current) => ({
                        ...current,
                        cardCount: Number(event.target.value),
                      }))
                    }
                  >
                    {Array.from(
                      { length: WEEK_DAYS.length - Math.max(1, stage.missingDays.length) + 1 },
                      (_, offset) => Math.max(1, stage.missingDays.length) + offset,
                    ).map((count) => (
                      <option key={count} value={count}>
                        {count} thẻ
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ) : (
              <div className="space-y-3">
                {choices.length < 3 ? (
                  <p className="rounded-xl border border-line bg-paper p-3 text-xs text-ink-soft">
                    {loadingChoices
                      ? "Đang tải tranh hoạt động…"
                      : "Kho cần ít nhất 3 tranh hoạt động khác nhau để tạo màn Nhật ký ba ngày."}
                  </p>
                ) : (
                  <div className="space-y-3">
                    {TIME_SLOTS.map((slot) => (
                      <fieldset key={slot}>
                        <legend className="mb-1.5 text-xs font-semibold text-ink">
                          {TIME_SLOT_LABELS[slot]}
                        </legend>
                        <div className="grid max-h-48 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
                          {choices.map((choice) => {
                            const selected = stage.activities[slot] === choice.id;
                            const takenElsewhere = TIME_SLOTS.some(
                              (other) =>
                                other !== slot && stage.activities[other] === choice.id,
                            );
                            return (
                              <button
                                key={choice.id}
                                type="button"
                                disabled={takenElsewhere}
                                aria-pressed={selected}
                                onClick={() =>
                                  updateStage(index, (current) => ({
                                    ...current,
                                    activities: {
                                      ...current.activities,
                                      [slot]: choice.id,
                                    },
                                  }))
                                }
                                className={`flex flex-col items-center gap-1 rounded-xl border p-2 text-center text-[11px] transition disabled:opacity-35 ${
                                  selected
                                    ? "border-leaf bg-leaf-soft font-semibold text-ink ring-2 ring-leaf/25"
                                    : "border-line bg-paper text-ink hover:border-leaf/50"
                                }`}
                              >
                                <span className="block h-14 w-14">
                                  <ShapePicture
                                    assetId={choice.id}
                                    label={choice.name}
                                    assetUrls={urls}
                                    assetBounds={bounds}
                                    onAssetError={onRefreshChoices}
                                  />
                                </span>
                                <span className="line-clamp-2 leading-tight">
                                  {choice.phrase}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </fieldset>
                    ))}
                  </div>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="asset-button-secondary text-xs"
          disabled={value.length >= TIME_SEQUENCE_MAX_STAGES}
          onClick={() => onChange(addTimeSequenceStage(value, "WEEK_TRAIN", choices))}
        >
          + Thêm màn Chuyến tàu 7 ngày
        </button>
        <button
          type="button"
          className="asset-button-secondary text-xs"
          disabled={
            value.length >= TIME_SEQUENCE_MAX_STAGES ||
            loadingChoices ||
            choices.length < 3
          }
          onClick={() => onChange(addTimeSequenceStage(value, "DAILY_TIMELINE", choices))}
        >
          + Thêm màn Nhật ký 3 ngày
        </button>
      </div>

      {showErrors && issue && (
        <p role="alert" className="text-xs text-berry">
          {issue}
        </p>
      )}
    </div>
  );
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
