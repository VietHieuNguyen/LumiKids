"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  assessmentCriterionLabels,
  assessmentSkillLabels,
  formatAssessmentTarget,
} from "@lumikids/shared";
import type {
  AssessmentDraftMode,
  AssessmentSkillCode,
  TeacherAssessment,
  TeacherAssessmentDetail,
  TeacherAssessmentScope,
} from "@lumikids/shared";
import { ClassroomApiError, classroomError } from "./api";
import type { ClassroomApi } from "./api";
import { AssessmentNoteBody, SCOPE_META, sortAssessments } from "./assessment-note-body";
import { ErrorBanner, Panel, StatusPill } from "./classroom-shell";
import { addDays, formatDateOnly, formatDateTime, localToday } from "./format";
import { useResource } from "./use-resource";

const SKILLS: readonly AssessmentSkillCode[] = ["15", "16", "17", "18"];
const CRITERIA = Array.from({ length: 11 }, (_, index) => String(42 + index));

type DraftFormState = {
  scope: TeacherAssessmentScope;
  skillCode: AssessmentSkillCode;
  criterionCode: string;
  periodStart: string;
  periodEnd: string;
  content: string;
};

type ScopeFilter = "ALL" | TeacherAssessmentScope;

type DraftSkipItem = {
  failed?:boolean;
  scope?: TeacherAssessmentScope;
  skillCode?: string | null;
  criterionCode: string;
  label?: string;
  reason: string;
};

function defaultDraft(): DraftFormState {
  const end = localToday();
  return {
    scope: "OVERALL",
    skillCode: "15",
    criterionCode: "42",
    periodStart: addDays(end, -29),
    periodEnd: end,
    content: "",
  };
}

function contentPlaceholder(scope: TeacherAssessmentScope): string {
  if (scope === "OVERALL") {
    return "Tổng quan sự tiến bộ của bé trong kỳ, điểm nổi bật và gợi ý đồng hành cùng gia đình…";
  }
  if (scope === "SKILL") {
    return "Tổng hợp nhận xét cho chuẩn này, ghi chú những chỉ số bé làm tốt hoặc còn thiếu dữ liệu…";
  }
  return "Quan sát của giáo viên về biểu hiện của bé ở chỉ số này…";
}

function NoteForm({
  initial,
  locked = false,
  published,
  busy,
  onSubmit,
  onCancel,
  submitLabel,
}: {
  locked?: boolean;
  initial: DraftFormState;
  published: boolean;
  busy: boolean;
  onSubmit: (draft: DraftFormState, reason: string) => void;
  onCancel: () => void;
  submitLabel: string;
}) {
  const [draft, setDraft] = useState(initial);
  const [reason, setReason] = useState("");
  const [localError, setLocalError] = useState("");

  return (
    <form
      className="rounded-2xl border border-leaf/30 bg-cream/40 p-4 sm:p-5 space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (!draft.periodStart || !draft.periodEnd) return setLocalError("Chọn kỳ đánh giá.");
        if (draft.periodStart > draft.periodEnd) return setLocalError("Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.");
        if (!draft.content.trim()) return setLocalError("Nhập nội dung nhận xét.");
        if (published && !reason.trim()) return setLocalError("Sửa nhận xét đã phát hành cần ghi lý do.");
        setLocalError("");
        onSubmit(draft, reason.trim());
      }}
    >
      {locked && <p className="text-sm">Kỳ và phạm vi gắn với bằng chứng. Để thay đổi, hãy tạo nhận xét mới.</p>}
      <fieldset className="space-y-4" disabled={locked}>
      <div>
        <span className="asset-label">Phạm vi nhận xét</span>
        <div
          role="radiogroup"
          aria-label="Phạm vi nhận xét"
          className="mt-1.5 grid grid-cols-3 gap-2"
        >
          {(
            [
              ["OVERALL", "Tổng quan trẻ", "Nhận xét chung cả kỳ"],
              ["SKILL", "Theo chuẩn", "Chuẩn 15 – 18"],
              ["CRITERION", "Theo chỉ số", "Chỉ số 42 – 52"],
            ] as const
          ).map(([value, title, hint]) => {
            const selected = draft.scope === value;
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={selected}
                disabled={busy}
                onClick={() => setDraft({ ...draft, scope: value })}
                className={`rounded-xl border px-3 py-2 text-left transition ${
                  selected
                    ? "border-leaf bg-leaf-soft/75 text-ink shadow-xs"
                    : "border-line bg-paper text-ink-soft hover:border-leaf/40 hover:text-ink"
                }`}
              >
                <span className="block text-xs font-bold sm:text-sm">{title}</span>
                <span className="hidden text-[11px] opacity-80 sm:block">{hint}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Target selector + Period */}
      <div className={`grid gap-3 ${draft.scope === "OVERALL" ? "sm:grid-cols-2" : "sm:grid-cols-4"}`}>
        {draft.scope === "SKILL" && (
          <div className="sm:col-span-2">
            <label className="asset-label" htmlFor="note-skill">Chuẩn phát triển</label>
            <select
              id="note-skill"
              className="asset-input mt-1"
              value={draft.skillCode}
              onChange={(event) => setDraft({ ...draft, skillCode: event.target.value as AssessmentSkillCode })}
              disabled={busy}
            >
              {SKILLS.map((code) => (
                <option key={code} value={code}>
                  Chuẩn {code} · {assessmentSkillLabels[code]}
                </option>
              ))}
            </select>
          </div>
        )}
        {draft.scope === "CRITERION" && (
          <div className="sm:col-span-2">
            <label className="asset-label" htmlFor="note-criterion">Chỉ số</label>
            <select
              id="note-criterion"
              className="asset-input mt-1"
              value={draft.criterionCode}
              onChange={(event) => setDraft({ ...draft, criterionCode: event.target.value })}
              disabled={busy}
            >
              {CRITERIA.map((code) => (
                <option key={code} value={code}>
                  CS {code} · {assessmentCriterionLabels[code]}
                </option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label className="asset-label" htmlFor="note-start">Từ ngày</label>
          <input
            id="note-start"
            type="date"
            className="asset-input mt-1"
            value={draft.periodStart}
            onChange={(event) => setDraft({ ...draft, periodStart: event.target.value })}
            disabled={busy}
            required
          />
        </div>
        <div>
          <label className="asset-label" htmlFor="note-end">Đến ngày</label>
          <input
            id="note-end"
            type="date"
            className="asset-input mt-1"
            value={draft.periodEnd}
            onChange={(event) => setDraft({ ...draft, periodEnd: event.target.value })}
            disabled={busy}
            required
          />
        </div>
      </div>

      </fieldset>
      <div>
        <div className="flex items-baseline justify-between">
          <label className="asset-label" htmlFor="note-content">Nội dung nhận xét</label>
          <span className="text-[11px] tabular-nums text-ink-soft">{draft.content.length}/2000</span>
        </div>
        <textarea
          id="note-content"
          className="asset-input mt-1 min-h-32 leading-6"
          maxLength={2000}
          placeholder={contentPlaceholder(draft.scope)}
          value={draft.content}
          onChange={(event) => setDraft({ ...draft, content: event.target.value })}
          disabled={busy}
        />
      </div>

      {published && (
        <div>
          <label className="asset-label" htmlFor="note-reason">Lý do chỉnh sửa (bắt buộc)</label>
          <input
            id="note-reason"
            className="asset-input mt-1"
            maxLength={500}
            placeholder="Ví dụ: Bổ sung quan sát thực tế tại lớp"
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            disabled={busy}
          />
        </div>
      )}

      {localError && <p role="alert" className="asset-error">{localError}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <p className="text-xs text-ink-soft">Chỉ lưu quan sát của giáo viên, không ảnh hưởng điểm trò chơi.</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="asset-button-secondary" onClick={onCancel} disabled={busy}>
            Hủy
          </button>
          <button className="asset-button-primary" disabled={busy}>
            {busy ? "Đang lưu…" : submitLabel}
          </button>
        </div>
      </div>
    </form>
  );
}

function DraftEvidenceView({ api, classId, childId, assessmentId }: { api: ClassroomApi; classId: string; childId: string; assessmentId: string }) {
  const detail = useResource<TeacherAssessmentDetail>((signal) => api.assessment(classId, childId, assessmentId, signal), assessmentId);
  if (detail.error) return <ErrorBanner message={detail.error} onRetry={detail.reload} />;
  if (!detail.data) return <p role="status">Đang tải bằng chứng…</p>;
  const evidence = detail.data.evidence;
  if (!evidence) return <p>Không có bằng chứng trong phạm vi được phép xem.</p>;
  return (
    <div className="mt-2 space-y-2 rounded-xl bg-leaf-soft/40 p-3 text-xs leading-5">
      <p>Bằng chứng lúc tạo nháp · {evidence.ageGroup} tuổi · {evidence.scope === "OVERALL" ? "Tổng quan" : evidence.scope === "SKILL" ? `Chuẩn ${evidence.code}` : `Chỉ số ${evidence.code}`}</p>
      <p>{evidence.contexts.includes("HOME") ? "Ở trường và ở nhà" : "Ở trường"} · {evidence.ruleVersion} · {evidence.scopeVersion}</p>
      {([evidence.current, evidence.previous]).map((period, index) => (
        <div key={period.periodStart}>
          <strong>{index ? "Kỳ trước" : "Kỳ đánh giá"} · {formatDateOnly(period.periodStart)} – {formatDateOnly(period.periodEnd)}</strong>
          <p>{period.score === null ? "Chưa đủ bằng chứng" : `${period.score.toFixed(1)}% · Mức ${period.level.slice(-1)}`} · {period.sessions.length} phiên</p>
          <ul className="max-h-56 divide-y divide-line overflow-auto">
            {period.sessions.map((play) => (
              <li key={play.sessionId} className="py-1">
                CS {play.criterionCode} · {formatDateTime(play.completedAt)} · {play.context === "HOME" ? "Ở nhà" : "Ở trường"} · {play.score}%
                <div className="break-all text-ink-soft">Mã phiên {play.sessionId} · {play.ruleVersion}</div>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

function History({ api, classId, childId, assessmentId }: { api: ClassroomApi; classId: string; childId: string; assessmentId: string }) {
  const detail = useResource<TeacherAssessmentDetail>((signal) => api.assessment(classId, childId, assessmentId, signal), assessmentId);
  if (detail.error) return <ErrorBanner message={detail.error} onRetry={detail.reload} />;
  if (!detail.data) return <p role="status" className="text-xs text-ink-soft">Đang tải lịch sử…</p>;
  if (detail.data.revisions.length === 0) return <p className="text-xs text-ink-soft">Chưa có lần sửa nào.</p>;
  return (
    <ol className="space-y-3 text-xs">
      {detail.data.revisions.map((revision) => {
        const target = formatAssessmentTarget(revision.previous);
        return (
          <li key={revision.revisionNo} className="rounded-xl border border-line/80 bg-cream/40 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-ink">
                Lần sửa {revision.revisionNo} · {revision.changedByName || "Giáo viên"}
              </span>
              <span className="text-ink-soft">{formatDateTime(revision.changedAt)}</span>
            </div>
            {revision.reason && <p className="mt-1 text-ink"><strong>Lý do:</strong> {revision.reason}</p>}
            <p className="mt-1.5 whitespace-pre-line text-ink-soft">
              {formatDateOnly(revision.previous.periodStart)} – {formatDateOnly(revision.previous.periodEnd)} · [{target.badge} · {revision.previous.status === "PUBLISHED" ? "đã phát hành" : "nháp"}] {revision.previous.content}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

function skipItemLabel(item: DraftSkipItem): string {
  if (item.label) return item.label;
  if (item.scope === "OVERALL") return "Tổng quan";
  if (item.scope === "SKILL" && item.skillCode) return `Chuẩn ${item.skillCode}`;
  return item.criterionCode ? `CS ${item.criterionCode}` : "Nhận xét";
}

function toCreatePayload(draft: DraftFormState) {
  return {
    scope: draft.scope,
    ...(draft.scope === "SKILL" ? { skillCode: draft.skillCode, criterionCode: null } : {}),
    ...(draft.scope === "CRITERION" ? { criterionCode: draft.criterionCode, skillCode: null } : {}),
    ...(draft.scope === "OVERALL" ? { skillCode: null, criterionCode: null } : {}),
    periodStart: draft.periodStart,
    periodEnd: draft.periodEnd,
    content: draft.content,
  };
}

/** FR-3.1 & FR-3.2: Teacher notes across OVERALL, SKILL (Chuẩn 15–18), and CRITERION (CS 42–52). */
export function ChildAssessmentsPanel({ api, classId, childId, readOnly }: { readOnly?: boolean; api: ClassroomApi; classId: string; childId: string }) {
  const list = useResource<TeacherAssessment[]>((signal) => api.assessments(classId, childId, signal), `${classId}:${childId}`);
  const [creating, setCreating] = useState(false);
  const [editVersion, setEditVersion] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [openHistory, setOpenHistory] = useState<string | null>(null);
  const [scopeFilter, setScopeFilter] = useState<ScopeFilter>("ALL");
  const [draftMenuOpen, setDraftMenuOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [draftAge, setDraftAge] = useState("");
  const [openEvidence, setOpenEvidence] = useState<string | null>(null);
  const [drafting, setDrafting] = useState(false);
  const [draftResult, setDraftResult] = useState<{ mode:AssessmentDraftMode; age:string;created: number; skipped: DraftSkipItem[] } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!draftMenuOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) setDraftMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDraftMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [draftMenuOpen]);

  const notes = useMemo(() => {
    if (list.error || !list.data) return [];
    // useResource retains the previous response while switching children or classes.
    return sortAssessments(list.data.filter((note) =>
      note.childId === childId && (note.classId === classId || note.status === "PUBLISHED"),
    ));
  }, [list.data, list.error, childId, classId]);
  const counts = useMemo(
    () => ({
      ALL: notes.length,
      OVERALL: notes.filter((n) => n.scope === "OVERALL").length,
      SKILL: notes.filter((n) => n.scope === "SKILL").length,
      CRITERION: notes.filter((n) => n.scope === "CRITERION").length,
    }),
    [notes],
  );
  const visibleNotes = scopeFilter === "ALL" ? notes : notes.filter((n) => n.scope === scopeFilter);
  const editingNote = notes.find((note) => note.assessmentId === editing) ?? null;

  async function run(action: () => Promise<unknown>, done?: () => void) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await action();
      done?.();
      list.reload();
    } catch (failure) {
      if (failure instanceof ClassroomApiError && failure.status === 409) {
        list.reload();
        setError("Nhận xét đã thay đổi. Hãy sao chép phần vừa sửa nếu cần, đóng biểu mẫu và đọc lại bản mới.");
        return;
      }
      setError(classroomError(failure));
    } finally {
      setBusy(false);
    }
  }

  async function requestDrafts(mode: AssessmentDraftMode,age:string=draftAge) {
    if (drafting || busy) return;
    setDraftMenuOpen(false);
    setDrafting(true);
    setError("");
    setDraftResult(null);
    try {
      const result = await api.createAssessmentDrafts(classId, childId, mode, age || undefined);
      setDraftResult({ mode, age, created: result.created.length, skipped: result.skipped });
      if (result.created.length > 0) setScopeFilter("ALL");
      list.reload();
    } catch (failure) {
      setError(classroomError(failure));
    } finally {
      setDrafting(false);
    }
  }

  return (
    <Panel
      title="Nhận xét của giáo viên"
      actions={
        !readOnly && !creating && (
          <div className="flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-ink-soft">
              Nhóm tuổi đánh giá
              <select className="rounded-xl border border-line bg-paper px-2 py-2 text-ink" disabled={drafting || busy}
                value={draftAge} onChange={(event) => setDraftAge(event.target.value)}>
                <option value="">Theo tuổi hiện tại</option>
                {["3-4", "4-5", "5-6"].map((age) => <option key={age} value={age}>{age} tuổi</option>)}
              </select>
            </label>
            <div ref={menuRef} className="relative">
              <button
                type="button"
                aria-expanded={draftMenuOpen}
                aria-haspopup="menu"
                disabled={drafting || busy}
                onClick={() => setDraftMenuOpen((prev) => !prev)}
                className="asset-button-secondary inline-flex items-center gap-1.5"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z" />
                </svg>
                <span>{drafting ? "Đang tạo nháp…" : "Gợi ý nhận xét"}</span>
                <svg width="14" height="14" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="m5 8 5 5 5-5" />
                </svg>
              </button>
              {draftMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-full z-30 mt-1.5 w-72 overflow-hidden rounded-2xl border border-line bg-paper p-1.5 shadow-lg"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void requestDrafts("SUMMARY")}
                    className="w-full rounded-xl px-3 py-2.5 text-left transition hover:bg-leaf-soft/55"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-ink">Tổng quan &amp; Theo chuẩn</span>
                      <span className="rounded-full bg-leaf-soft px-2 py-0.5 text-[10px] font-bold text-leaf">
                        Khuyên dùng
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] leading-4 text-ink-soft">
                      1 nhận xét tổng quan + Chuẩn 15, 16, 17 (ghi rõ chỉ số còn thiếu).
                    </p>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => void requestDrafts("CRITERIA")}
                    className="mt-1 w-full rounded-xl px-3 py-2.5 text-left transition hover:bg-cream"
                  >
                    <span className="block text-xs font-bold text-ink">Theo từng chỉ số</span>
                    <p className="mt-0.5 text-[11px] leading-4 text-ink-soft">
                      Tạo bản nháp chi tiết cho từng chỉ số (CS 42–52) đủ bằng chứng.
                    </p>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              className="asset-button-primary"
              onClick={() => {
                setCreating(true);
                setEditing(null);
                setError("");
              }}
            >
              + Viết nhận xét
            </button>
          </div>
        )
      }
    >
      {error && <p role="alert" className="asset-error mb-4">{error}</p>}

      {draftResult && (
        <div role="status" className="mb-4 rounded-2xl border border-leaf/25 bg-leaf-soft/50 px-4 py-3 text-sm">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-semibold text-ink">
                {draftResult.created > 0
                  ? `Đã tạo ${draftResult.created} bản nháp mới. Cô xem lại và chỉnh trước khi phát hành.`
                  : "Không có bản nháp mới được tạo."}
              </p>
              {draftResult.skipped.some(s=>s.failed)&&<button type="button" className="asset-button-secondary" disabled={drafting||busy} onClick={()=>void requestDrafts(draftResult.mode,draftResult.age)}>Thử lại các mục chưa lưu</button>}
              {draftResult.skipped.length > 0 && (
                <ul className="mt-1.5 flex flex-wrap gap-1.5 text-xs text-ink-soft">
                  {draftResult.skipped.map((item, idx) => (
                    <li
                      key={`${item.criterionCode}-${item.skillCode ?? ""}-${idx}`}
                      className="rounded-lg bg-paper/80 px-2 py-0.5 ring-1 ring-line"
                    >
                      <strong className="font-semibold text-ink">{skipItemLabel(item)}:</strong> {item.reason}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <button
              type="button"
              aria-label="Đóng thông báo"
              onClick={() => setDraftResult(null)}
              className="text-xs font-semibold text-ink-soft hover:text-ink"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      {creating && (
        <div className="mb-5">
          <NoteForm
            initial={defaultDraft()}
            published={false}
            busy={busy}
            submitLabel="Lưu bản nháp"
            onCancel={() => setCreating(false)}
            onSubmit={(draft) =>
              void run(() => api.createAssessment(classId, childId, toCreatePayload(draft)), () => setCreating(false))
            }
          />
        </div>
      )}

      {notes.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Lọc theo phạm vi nhận xét">
          {(
            [
              ["ALL", "Tất cả"],
              ["OVERALL", "Tổng quan"],
              ["SKILL", "Theo chuẩn"],
              ["CRITERION", "Theo chỉ số"],
            ] as const
          ).map(([id, label]) => {
            const active = scopeFilter === id;
            const count = counts[id];
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setScopeFilter(id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  active
                    ? "bg-leaf text-white"
                    : "bg-cream/80 text-ink-soft hover:bg-leaf-soft/60 hover:text-ink"
                }`}
              >
                <span>{label}</span>
                <span className={`tabular-nums ${active ? "text-white/85" : "text-ink-soft"}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {list.error && <ErrorBanner message={list.error} onRetry={list.reload} />}
      {!list.data && !list.error && <p role="status" className="py-4 text-sm text-ink-soft">Đang tải nhận xét…</p>}

      {list.data && !list.error && !list.loading && notes.length === 0 && !creating && (
        <div className="rounded-2xl border border-dashed border-line bg-cream/30 px-5 py-8 text-center">
          <p className="text-sm font-semibold text-ink">Chưa có nhận xét nào cho bé</p>
          <p className="mt-1 text-xs text-ink-soft">
            Dùng <strong>Gợi ý nhận xét</strong> để tổng hợp nhanh theo Tổng quan &amp; 3 Chuẩn, hoặc tự viết quan sát mới.
          </p>
        </div>
      )}

      {notes.length > 0 && visibleNotes.length === 0 && (
        <p className="py-4 text-sm text-ink-soft">Chưa có nhận xét ở mục này.</p>
      )}

      <ul className="space-y-3.5">
        {visibleNotes.map((note) => {
          const published = note.status === "PUBLISHED";
          const currentClass = note.classId === classId;
          const target = formatAssessmentTarget(note);
          const style = SCOPE_META[note.scope];
          return (
            <li
              key={note.assessmentId}
              className={`rounded-2xl border p-4 sm:p-5 transition ${style.cardClass}`}
            >
              {/* Card Header */}
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold ${style.badgeClass}`}>
                    {target.badge}
                  </span>
                  <h3 className="min-w-0 break-words text-sm font-bold text-ink">
                    {target.title}
                  </h3>
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <span className="text-xs tabular-nums text-ink-soft">
                    {formatDateOnly(note.periodStart)} – {formatDateOnly(note.periodEnd)}
                  </span>
                  <StatusPill tone={published ? "green" : "amber"}>
                    {published ? "Đã phát hành" : "Bản nháp"}
                  </StatusPill>
                  {!currentClass && <span className="text-xs text-ink-soft">Lớp trước · Chỉ xem</span>}
                </div>
              </div>

              {/* Card Body or Inline Editor */}
              {!readOnly && currentClass && editing === note.assessmentId && editingNote ? (
                <div className="mt-3">
                  <NoteForm
                    initial={{
                      scope: note.scope,
                      skillCode: (note.skillCode ?? "15") as AssessmentSkillCode,
                      criterionCode: note.criterionCode ?? "42",
                      periodStart: note.periodStart,
                      periodEnd: note.periodEnd,
                      content: note.content,
                    }}
                    locked={!!note.draftAgeGroup}
                    published={published}
                    busy={busy}
                    submitLabel="Lưu thay đổi"
                    onCancel={() => setEditing(null)}
                    onSubmit={(draft, reason) =>
                      void run(
                        () =>
                          api.updateAssessment(classId, childId, note.assessmentId, {
                            expectedUpdatedAt: editVersion,
                            ...toCreatePayload(draft),
                            ...(published ? { reason } : {}),
                          }),
                        () => setEditing(null),
                      )
                    }
                  />
                </div>
              ) : (
                <AssessmentNoteBody content={note.content} />
              )}

              {currentClass && note.draftAgeGroup && <p className="text-xs text-ink-soft">Nguồn nháp · {note.draftSource === "AI" ? "AI" : note.draftSource === "MOCK" ? "Mô phỏng" : note.draftSource === "TEMPLATE" ? "Mẫu có sẵn" : "Chưa ghi nhận"}</p>}
              {currentClass && note.draftAgeGroup && editing !== note.assessmentId && (
                <div className="mt-3 text-xs">
                  <button type="button" className="font-bold text-leaf underline underline-offset-4"
                    aria-expanded={openEvidence === note.assessmentId}
                    onClick={() => setOpenEvidence(openEvidence === note.assessmentId ? null : note.assessmentId)}>
                    {openEvidence === note.assessmentId ? "Ẩn bằng chứng" : "Xem bằng chứng"} · {note.draftAgeGroup} tuổi
                  </button>
                  {openEvidence === note.assessmentId && (
                    <DraftEvidenceView api={api} classId={classId} childId={childId} assessmentId={note.assessmentId} />
                  )}
                </div>
              )}

              <p className="mt-2 text-xs leading-5 text-ink-soft">
                {note.authorName}{note.editedAt && <span className="block text-xs">Cập nhật gần nhất bởi {note.lastEditorName??"giáo viên"} · {new Date(note.editedAt).toLocaleString("vi-VN")}</span>} · Tạo {formatDateTime(note.createdAt)}
                {note.publishedAt && ` · Người phát hành ban đầu ${note.publisherName ?? "chưa ghi nhận"} · Phát hành ${formatDateTime(note.publishedAt)}`}
              </p>
              {/* Card Footer Actions */}
              {!readOnly && currentClass && editing !== note.assessmentId && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {!published && (
                      <button
                        type="button"
                        className="asset-button-primary !min-h-8 !px-3.5 !py-1.5 text-xs"
                        disabled={busy || creating}
                        onClick={() => void run(() => api.publishAssessment(classId, childId, note.assessmentId, note.updatedAt))}
                      >
                        Phát hành gửi phụ huynh
                      </button>
                    )}
                    <button
                      type="button"
                      className="asset-button-secondary !min-h-8 !px-3 !py-1.5 text-xs"
                      disabled={busy || creating}
                      onClick={() => {
                        setEditVersion(note.updatedAt);
                        setEditing(note.assessmentId);
                        setCreating(false);
                        setError("");
                      }}
                    >
                      Chỉnh sửa
                    </button>
                    {note.revisionCount > 0 && (
                      <button
                        type="button"
                        className="asset-text-button text-xs text-ink-soft"
                        onClick={() => setOpenHistory(openHistory === note.assessmentId ? null : note.assessmentId)}
                      >
                        {openHistory === note.assessmentId ? "Ẩn lịch sử" : `Lịch sử sửa (${note.revisionCount})`}
                      </button>
                    )}
                  </div>
                  {!published && (
                    <button
                      type="button"
                      className="asset-text-button text-xs !text-berry hover:!text-ink"
                      disabled={busy || creating}
                      onClick={() => void run(() => api.deleteAssessment(classId, childId, note.assessmentId))}
                    >
                      Xóa nháp
                    </button>
                  )}
                </div>
              )}

              {currentClass && openHistory === note.assessmentId && (
                <div className="mt-3 border-t border-line/70 pt-3">
                  <History api={api} classId={classId} childId={childId} assessmentId={note.assessmentId} />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}
