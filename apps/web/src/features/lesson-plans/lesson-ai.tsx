"use client";
import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  LESSON_AI_LABEL,
  LESSON_AI_MAX_MINUTES,
  LESSON_AI_MIN_MINUTES,
  lessonAiDraftRequestSchema,
  lessonDraftToPlan,
} from "@lumikids/shared";
import type { LessonAiDraft, LessonAiDraftContent, LessonAiDraftRequest, SavedGame } from "@lumikids/shared";
import { ClassroomApiError, classroomError } from "../classrooms/api";
import { Dialog, StatusPill } from "../classrooms/classroom-ui";
import { useResource } from "../classrooms/use-resource";
import type { GameLibraryApi } from "../game-library/api";
import { difficultyLabels, gameTypeLabels } from "../game-library/labels";
import type { LessonPlanApi } from "./api";

const messages: Readonly<Record<string, string>> = {
  AI_TIMEOUT: "AI chưa trả lời kịp (quá 30 giây).",
  AI_NOT_CONFIGURED: "AI chưa được cấu hình trên hệ thống. Hãy báo quản trị viên.",
  AI_SERVICE_UNAVAILABLE: "Chưa kết nối được dịch vụ AI.",
  AI_QUOTA_EXCEEDED: "AI đã hết hạn mức lúc này. Hãy thử lại sau.",
  AI_OUTPUT_BLOCKED: "AI không viết được nội dung này. Hãy đổi chủ đề hoặc ghi chú.",
  LESSON_AI_OUTPUT_INVALID: "AI chưa trả về nội dung dùng được.",
};
/** The shared client hides 5xx messages; these codes are safe and useful to a teacher. */
export function lessonAiError(error: unknown) {
  const known = error instanceof ClassroomApiError && error.code ? messages[error.code] : undefined;
  return known ?? classroomError(error);
}

export function AiMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M8 1.5 9.6 6.4 14.5 8 9.6 9.6 8 14.5 6.4 9.6 1.5 8 6.4 6.4Z" fill="currentColor" />
    </svg>
  );
}
function AiLabel() {
  return <StatusPill tone="amber">{LESSON_AI_LABEL}</StatusPill>;
}

type PickableGame = Pick<SavedGame, "versionId" | "name" | "gameType" | "difficulty" | "description">;

/** A suggested kind of game: the teacher may attach a real one from the library, or leave it for later. */
function SuggestedGame({ index, gameType, games, picked, onPick, disabled }: {
  index: number;
  gameType: SavedGame["gameType"];
  games: readonly PickableGame[] | null;
  picked: string | undefined;
  onPick: (index: number, versionId: string) => void;
  disabled: boolean;
}) {
  const options = games?.filter((game) => game.gameType === gameType);
  return (
    <div className="mt-2 space-y-2">
      <p className="flex flex-wrap items-center gap-2">
        <span>Trò chơi gợi ý: {gameTypeLabels[gameType]}</span>
        {!picked && <StatusPill tone="slate">Cần tạo hoặc chọn từ kho</StatusPill>}
      </p>
      {options?.length === 0 && <p className="text-xs text-ink-soft">Kho chưa có trò này cho nhóm tuổi đã chọn.</p>}
      {options && options.length > 0 && (
        <div className="flex flex-wrap items-center gap-3">
          <select
            className="asset-input min-w-0 flex-1 basis-52"
            aria-label={`Trò chơi cho hoạt động ${index + 1}`}
            value={picked ?? ""}
            disabled={disabled}
            onChange={(event) => onPick(index, event.target.value)}
          >
            <option value="">Gắn sau</option>
            {options.map((game) => (
              <option key={game.versionId} value={game.versionId}>
                {[game.name, difficultyLabels[game.difficulty], game.description].filter(Boolean).join(" · ")}
              </option>
            ))}
          </select>
          {picked && <a className="asset-text-button" href={`/teacher/games/${picked}`} target="_blank" rel="noreferrer">Xem trò</a>}
        </div>
      )}
    </div>
  );
}

export function LessonDraftPreview({ draft, games = null, picked = {}, onPick = () => undefined, disabled = false }: {
  draft: LessonAiDraftContent;
  /** Library games for the age group; null while loading or when the library cannot be read. */
  games?: readonly PickableGame[] | null;
  picked?: Readonly<Record<number, string>>;
  onPick?: (index: number, versionId: string) => void;
  disabled?: boolean;
}) {
  const section = (title: string, text: string) => (
    <section>
      <h4 className="font-semibold">{title}</h4>
      <p className="mt-1 whitespace-pre-wrap leading-6">{text}</p>
    </section>
  );
  return (
    <div className="space-y-4 text-sm">
      <AiLabel />
      <h3 className="font-display text-lg font-bold">{draft.title}</h3>
      {section("1. Mục tiêu", draft.objectives)}
      {section("2. Chuẩn bị", draft.preparation)}
      <section>
        <h4 className="font-semibold">3. Tiến trình</h4>
        <ol className="mt-2 divide-y divide-line border-y border-line">
          {draft.blocks.map((block, index) => (
            <li key={index} className="py-3">
              <p className="flex items-baseline justify-between gap-3">
                <span className="font-semibold">{index + 1}. {block.title}</span>
                <span className="shrink-0 tabular-nums text-ink-soft">{block.durationMinutes} phút</span>
              </p>
              <p className="mt-1 whitespace-pre-wrap leading-6">{block.instruction}</p>
              {block.gameType && (
                <SuggestedGame index={index} gameType={block.gameType} games={games} picked={picked[index]} onPick={onPick} disabled={disabled} />
              )}
            </li>
          ))}
        </ol>
      </section>
      {section("4. Đánh giá", draft.evaluation)}
    </div>
  );
}

type FieldErrors = Partial<Record<"topic" | "ageGroupId" | "skillCode" | "durationMinutes" | "notes", string>>;
const fieldMessages: Required<FieldErrors> = {
  topic: "Nhập chủ đề.",
  ageGroupId: "Chọn nhóm tuổi.",
  skillCode: "Chọn chuẩn phát triển.",
  durationMinutes: `Nhập thời lượng từ ${LESSON_AI_MIN_MINUTES} đến ${LESSON_AI_MAX_MINUTES} phút.`,
  notes: "Ghi chú tối đa 1000 ký tự.",
};

/** UC-AI-01: what the teacher wants → a draft to read → a plan in the editor. Nothing is saved before the last step. */
export function AiPlanDialog({ plans, library, groups, skills, onClose, onManual, onCreated }: {
  plans: LessonPlanApi;
  library: GameLibraryApi;
  groups: { ageGroupId: string; name: string }[];
  skills: { skillCode: string; name: string }[];
  onClose: () => void;
  onManual: () => void;
  onCreated: (id: string) => void;
}) {
  const [form, setForm] = useState({ topic: "", ageGroupId: "", skillCode: "", durationMinutes: "30", notes: "" });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [result, setResult] = useState<{ request: LessonAiDraftRequest; draft: LessonAiDraft } | null>(null);
  const [picked, setPicked] = useState<Record<number, string>>({});
  const gameTypes = [...new Set(result?.draft.blocks.flatMap((block) => block.gameType ?? []))];
  const ageGroupId = result?.request.ageGroupId ?? "";
  const games = useResource(
    gameTypes.length
      ? async (signal) => {
          const pages = await Promise.all(
            gameTypes.map((gameType) =>
              library.list(new URLSearchParams({ page: "1", pageSize: "48", status: "ACTIVE", gameType, ageGroupId }), signal),
            ),
          );
          return pages.flatMap((page) => page.items);
        }
      : null,
    `ai-games:${ageGroupId}:${gameTypes.join()}`,
  );
  const [busy, setBusy] = useState<"draft" | "create" | null>(null);
  const [error, setError] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  const set = (patch: Partial<typeof form>) => setForm((current) => ({ ...current, ...patch }));
  async function generate(request: LessonAiDraftRequest) {
    if (busy) return;
    const current = new AbortController();
    controller.current = current;
    setBusy("draft");
    setError("");
    try {
      const draft = await plans.aiDraft(request, current.signal);
      setResult({ request, draft });
      setPicked({});
    } catch (failure) {
      if (current.signal.aborted) return;
      setError(lessonAiError(failure));
    }
    setBusy(null);
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = lessonAiDraftRequestSchema.safeParse({ ...form, durationMinutes: Number(form.durationMinutes) });
    if (parsed.success) {
      setFieldErrors({});
      void generate(parsed.data);
      return;
    }
    const fields = [...new Set(parsed.error.issues.map((issue) => issue.path[0] as keyof FieldErrors))];
    setFieldErrors(Object.fromEntries(fields.map((field) => [field, fieldMessages[field]])));
    document.getElementById(`ai-${fields[0]}`)?.focus();
  }
  async function create() {
    if (busy || !result) return;
    setBusy("create");
    setError("");
    try {
      onCreated((await plans.create(lessonDraftToPlan(result.draft, result.request, picked))).lessonPlanId);
    } catch (failure) {
      setError(classroomError(failure));
      setBusy(null);
    }
  }
  function close() {
    if (result && !window.confirm("Bỏ bản nháp AI này? Nội dung chưa được lưu.")) return;
    onClose();
  }
  const field = (name: keyof FieldErrors) => ({
    id: `ai-${name}`,
    "aria-invalid": Boolean(fieldErrors[name]),
    "aria-describedby": fieldErrors[name] ? `ai-${name}-error` : undefined,
  });
  const fieldError = (name: keyof FieldErrors) =>
    fieldErrors[name] && <p id={`ai-${name}-error`} className="mt-1 text-xs font-semibold text-berry">{fieldErrors[name]}</p>;

  return (
    <Dialog title={result ? "Xem bản nháp" : "Soạn giáo án với AI"} onClose={close} wide>
      {result ? (
        <div className="space-y-5">
          <div className={busy === "draft" ? "opacity-50" : undefined}>
            <LessonDraftPreview
              draft={result.draft}
              games={games.loading ? null : games.data}
              picked={picked}
              disabled={Boolean(busy)}
              onPick={(index, versionId) =>
                setPicked((current) => {
                  const next = { ...current };
                  if (versionId) next[index] = versionId;
                  else delete next[index];
                  return next;
                })
              }
            />
            {games.error && <p role="alert" className="mt-3 text-sm text-berry">Chưa tải được kho trò chơi. Bạn có thể gắn trò sau khi lưu nháp.</p>}
          </div>
          {busy === "draft" && <p role="status" className="text-sm text-ink-soft">AI đang soạn lại, có thể mất đến 30 giây…</p>}
          {error && <p role="alert" className="asset-error">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" className="asset-button-secondary" disabled={Boolean(busy)} onClick={() => { setResult(null); setError(""); }}>Sửa yêu cầu</button>
            <button type="button" className="asset-button-secondary" disabled={Boolean(busy)} onClick={() => void generate(result.request)}>Tạo lại</button>
            <button type="button" className="asset-button-primary" disabled={Boolean(busy)} onClick={() => void create()}>
              {busy === "create" ? "Đang tạo…" : "Lưu nháp và chỉnh sửa"}
            </button>
          </div>
        </div>
      ) : (
        <form className="space-y-4" onSubmit={submit} noValidate>
          <div>
            <label className="asset-label" htmlFor="ai-topic">Chủ đề</label>
            <input {...field("topic")} className="asset-input mt-1" maxLength={200} placeholder="Ví dụ: Các con vật nuôi trong gia đình" value={form.topic} onChange={(event) => set({ topic: event.target.value })} />
            {fieldError("topic")}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="asset-label" htmlFor="ai-ageGroupId">Nhóm tuổi</label>
              <select {...field("ageGroupId")} className="asset-input mt-1" value={form.ageGroupId} onChange={(event) => set({ ageGroupId: event.target.value })}>
                <option value="">Chưa chọn</option>
                {groups.map((group) => <option key={group.ageGroupId} value={group.ageGroupId}>{group.name}</option>)}
              </select>
              {fieldError("ageGroupId")}
            </div>
            <div>
              <label className="asset-label" htmlFor="ai-durationMinutes">Thời lượng (phút)</label>
              <input {...field("durationMinutes")} type="number" inputMode="numeric" min={LESSON_AI_MIN_MINUTES} max={LESSON_AI_MAX_MINUTES} className="asset-input mt-1" value={form.durationMinutes} onChange={(event) => set({ durationMinutes: event.target.value })} />
              {fieldError("durationMinutes")}
            </div>
          </div>
          <div>
            <label className="asset-label" htmlFor="ai-skillCode">Chuẩn phát triển</label>
            <select {...field("skillCode")} className="asset-input mt-1" value={form.skillCode} onChange={(event) => set({ skillCode: event.target.value })}>
              <option value="">Chưa chọn</option>
              {skills.map((skill) => <option key={skill.skillCode} value={skill.skillCode}>Chuẩn {skill.skillCode} · {skill.name}</option>)}
            </select>
            {fieldError("skillCode")}
          </div>
          <div>
            <label className="asset-label" htmlFor="ai-notes">Ghi chú (tùy chọn)</label>
            <textarea {...field("notes")} className="asset-input mt-1" rows={3} maxLength={1000} placeholder="Ví dụ: lớp 25 trẻ, có sân vườn, muốn chơi theo nhóm nhỏ" value={form.notes} onChange={(event) => set({ notes: event.target.value })} />
            <p className="mt-1 text-xs text-ink-soft">Không nhập họ tên hoặc thông tin riêng của trẻ.</p>
            {fieldError("notes")}
          </div>
          {busy === "draft" && <p role="status" className="text-sm text-ink-soft">AI đang soạn, có thể mất đến 30 giây…</p>}
          {error && <p role="alert" className="asset-error">{error}</p>}
          <div className="flex flex-wrap justify-end gap-2">
            {error && <button type="button" className="asset-button-secondary" onClick={onManual}>Soạn thủ công</button>}
            <button type="button" className="asset-button-secondary" onClick={close}>Hủy</button>
            <button className="asset-button-primary" disabled={Boolean(busy)}>
              {busy ? "Đang soạn…" : error ? "Thử lại" : "Tạo gợi ý"}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}

/**
 * UC-AI-02: rewrites one part. The suggestion sits under the current text, which changes only when the
 * teacher accepts it, and can be put back.
 */
export function AiRewrite({ label, value, request, onApply }: {
  label: string;
  value: string;
  request: (instruction: string, signal: AbortSignal) => Promise<string>;
  onApply: (text: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [instruction, setInstruction] = useState("");
  const [suggestion, setSuggestion] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [applied, setApplied] = useState<{ before: string; after: string } | null>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const action = value.trim() ? "AI viết lại" : "AI viết giúp";

  async function run() {
    if (busy) return;
    const current = new AbortController();
    controller.current = current;
    setBusy(true);
    setError("");
    try {
      const text = await request(instruction.trim(), current.signal);
      if (current.signal.aborted) return;
      setSuggestion(text);
    } catch (failure) {
      if (current.signal.aborted) return;
      setError(lessonAiError(failure));
    }
    setBusy(false);
  }
  function close() {
    controller.current?.abort();
    setOpen(false);
    setBusy(false);
    setSuggestion("");
    setError("");
  }
  if (!open)
    return (
      <div className="mt-1 flex flex-wrap items-center gap-x-4">
        <button type="button" className="asset-text-button inline-flex items-center gap-1.5" aria-label={`${action}: ${label}`} onClick={() => setOpen(true)}>
          <AiMark />
          {action}
        </button>
        {applied && applied.after === value && (
          <button type="button" className="asset-text-button" onClick={() => { onApply(applied.before); setApplied(null); }}>
            Hoàn tác
          </button>
        )}
      </div>
    );
  return (
    <div role="group" aria-label={`${action}: ${label}`} className="mt-3 space-y-3 border-t border-line pt-3 text-sm">
      <label className="asset-label block">
        Bạn muốn sửa thế nào? (tùy chọn)
        <input
          autoFocus
          className="asset-input mt-1 font-normal"
          maxLength={500}
          placeholder="Ví dụ: ngắn hơn, thêm câu hỏi gợi mở"
          value={instruction}
          onChange={(event) => setInstruction(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              void run();
            }
          }}
        />
      </label>
      {suggestion && (
        <div className={`space-y-2 rounded-xl bg-cream p-3 ${busy ? "opacity-50" : ""}`}>
          <AiLabel />
          <p className="whitespace-pre-wrap leading-6">{suggestion}</p>
        </div>
      )}
      {busy && <p role="status" className="text-ink-soft">AI đang viết, có thể mất đến 30 giây…</p>}
      {error && <p role="alert" className="asset-error">{error}</p>}
      <div className="flex flex-wrap gap-2">
        {suggestion && (
          <button
            type="button"
            className="asset-button-primary"
            disabled={busy}
            onClick={() => {
              setApplied({ before: value, after: suggestion });
              onApply(suggestion);
              close();
            }}
          >
            {value.trim() ? "Thay nội dung" : "Dùng nội dung này"}
          </button>
        )}
        <button type="button" className={suggestion ? "asset-button-secondary" : "asset-button-primary"} disabled={busy} onClick={() => void run()}>
          {suggestion ? "Tạo lại" : error ? "Thử lại" : "Tạo gợi ý"}
        </button>
        <button type="button" className="asset-button-secondary" onClick={close}>{suggestion ? "Giữ nội dung cũ" : "Đóng"}</button>
      </div>
    </div>
  );
}
