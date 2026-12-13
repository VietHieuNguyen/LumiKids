"use client";
import { useEffect, useMemo, useState } from "react";
import { formatAssessmentTarget } from "@lumikids/shared";
import type { TeacherAssessment, TeacherAssessmentScope } from "@lumikids/shared";
import { AssessmentNoteBody, SCOPE_META, sortAssessments } from "../classrooms/assessment-note-body";
import { ErrorBanner } from "../classrooms/classroom-ui";
import { formatDate, formatDateOnly } from "../classrooms/format";

type GuardianNoteFilter = "ALL" | TeacherAssessmentScope;

function GuardianNoteCard({
  note,
  highlighted,
}: {
  note: TeacherAssessment;
  highlighted: boolean;
}) {
  const target = formatAssessmentTarget(note);
  const style = SCOPE_META[note.scope];
  return (
    <li
      id={`teacher-note-${note.assessmentId}`}
      className={
        highlighted
          ? "flex flex-col rounded-2xl border border-leaf bg-leaf-soft/45 p-4 ring-2 ring-leaf/30 transition sm:p-5"
          : `flex flex-col rounded-2xl border p-4 transition sm:p-5 ${style.cardClass}`
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${style.badgeClass}`}>
            {target.badge}
          </span>
          <h4 className="min-w-0 break-words text-sm font-bold text-ink">{target.title}</h4>
        </div>
        {highlighted && (
          <span className="shrink-0 rounded-full bg-leaf px-2.5 py-0.5 text-[10px] font-bold text-white">
            Từ thông báo
          </span>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line/60 pb-2.5 text-[11.5px] text-ink-soft">
        <span className="inline-flex items-center gap-1 font-medium text-ink">
          <span aria-hidden="true" className="grid h-5 w-5 place-items-center rounded-full bg-leaf-soft text-[10px] font-bold text-leaf">
            {note.authorName.trim().split(/\s+/).pop()?.charAt(0).toUpperCase() || "G"}
          </span>
          {note.authorName}{note.editedAt && <span className="block text-xs">Cập nhật gần nhất bởi {note.lastEditorName??"giáo viên"} · {new Date(note.editedAt).toLocaleString("vi-VN")}</span>}
        </span>
        <span aria-hidden="true" className="text-line">·</span>
        <span>Kỳ {formatDateOnly(note.periodStart)} – {formatDateOnly(note.periodEnd)}</span>
        {note.publishedAt && (
          <>
            <span aria-hidden="true" className="text-line">·</span>
            <span>{note.publisherName && `${note.publisherName} · `}Phát hành {formatDate(note.publishedAt)}</span>
          </>
        )}
      </div>

      <AssessmentNoteBody content={note.content} audience="guardian" />
    </li>
  );
}

export function GuardianTeacherNotesSection({
  notes,
  loading,
  error,
  onRetry,
  highlightNoteId = null,
}: {
  notes: TeacherAssessment[] | null | undefined;
  loading: boolean;
  error: string;
  onRetry: () => void;
  highlightNoteId?: string | null;
}) {
  const orderedNotes = useMemo(() => (notes ? sortAssessments(notes) : []), [notes]);
  const [filter, setFilter] = useState<GuardianNoteFilter>("ALL");

  const counts = useMemo(
    () => ({
      ALL: orderedNotes.length,
      OVERALL: orderedNotes.filter((n) => n.scope === "OVERALL").length,
      SKILL: orderedNotes.filter((n) => n.scope === "SKILL").length,
      CRITERION: orderedNotes.filter((n) => n.scope === "CRITERION").length,
    }),
    [orderedNotes],
  );

  const visibleScopes = useMemo(
    () =>
      (
        [
          ["ALL", "Tất cả"],
          ["OVERALL", "Tổng quan"],
          ["SKILL", "Theo chuẩn"],
          ["CRITERION", "Theo chỉ số"],
        ] as const
      ).filter(([id]) => id === "ALL" || counts[id] > 0),
    [counts],
  );

  useEffect(() => {
    if (!highlightNoteId || !orderedNotes.some((note) => note.assessmentId === highlightNoteId)) return;
    const element = document.getElementById(`teacher-note-${highlightNoteId}`);
    element?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [highlightNoteId, orderedNotes]);

  const overallNotes = orderedNotes.filter((n) => n.scope === "OVERALL");
  const skillNotes = orderedNotes.filter((n) => n.scope === "SKILL");
  const criterionNotes = orderedNotes.filter((n) => n.scope === "CRITERION");
  const hasHighLevel = overallNotes.length > 0 || skillNotes.length > 0;
  const highlightIsCriterion = Boolean(
    highlightNoteId && criterionNotes.some((n) => n.assessmentId === highlightNoteId),
  );

  return (
    <section className="space-y-4 rounded-2xl border border-line bg-paper p-5 sm:p-6" aria-label="Nhận xét của giáo viên">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <h3 className="text-base font-bold text-ink">Nhận xét của giáo viên</h3>
          {orderedNotes.length > 0 && (
            <span className="rounded-full bg-cream px-2.5 py-0.5 text-xs font-semibold tabular-nums text-ink-soft">
              {orderedNotes.length}
            </span>
          )}
        </div>
        {visibleScopes.length > 2 && (
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Lọc phạm vi nhận xét">
            {visibleScopes.map(([id, label]) => {
              const active = filter === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFilter(id)}
                  className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold transition ${
                    active
                      ? "bg-leaf text-white"
                      : "bg-cream/80 text-ink-soft hover:bg-leaf-soft/60 hover:text-ink"
                  }`}
                >
                  <span>{label}</span>
                  <span className={`tabular-nums ${active ? "text-white/85" : "text-ink-soft"}`}>
                    {counts[id]}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {error && <ErrorBanner message={error} onRetry={onRetry} />}
      {loading && !notes && <p role="status" className="text-sm text-ink-soft">Đang tải…</p>}
      {notes && orderedNotes.length === 0 && (
        <div className="rounded-xl border border-dashed border-line bg-cream/35 px-4 py-6 text-center text-sm text-ink-soft">
          Giáo viên chưa phát hành nhận xét nào.
        </div>
      )}

      {orderedNotes.length > 0 && (
        <div className="space-y-4">
          {(filter === "ALL" || filter === "OVERALL") && overallNotes.length > 0 && (
            <ul className="space-y-3">
              {overallNotes.map((note) => (
                <GuardianNoteCard
                  key={note.assessmentId}
                  note={note}
                  highlighted={highlightNoteId === note.assessmentId}
                />
              ))}
            </ul>
          )}

          {(filter === "ALL" || filter === "SKILL") && skillNotes.length > 0 && (
            <div className="space-y-2.5">
              {filter === "ALL" && overallNotes.length > 0 && (
                <h4 className="text-xs font-bold uppercase tracking-wide text-ink-soft">
                  Theo từng chuẩn ({skillNotes.length})
                </h4>
              )}
              <ul className="grid gap-3.5 md:grid-cols-2">
                {skillNotes.map((note) => (
                  <GuardianNoteCard
                    key={note.assessmentId}
                    note={note}
                    highlighted={highlightNoteId === note.assessmentId}
                  />
                ))}
              </ul>
            </div>
          )}

          {filter === "CRITERION" && criterionNotes.length > 0 && (
            <ul className="grid gap-3.5 md:grid-cols-2">
              {criterionNotes.map((note) => (
                <GuardianNoteCard
                  key={note.assessmentId}
                  note={note}
                  highlighted={highlightNoteId === note.assessmentId}
                />
              ))}
            </ul>
          )}

          {filter === "ALL" && criterionNotes.length > 0 && (
            hasHighLevel ? (
              <details
                open={highlightIsCriterion}
                className="rounded-xl border border-line bg-cream/35 p-3.5"
              >
                <summary className="cursor-pointer select-none text-xs font-bold text-ink hover:text-leaf">
                  Nhận xét chi tiết theo chỉ số ({criterionNotes.length})
                </summary>
                <ul className="mt-3 grid gap-3.5 md:grid-cols-2">
                  {criterionNotes.map((note) => (
                    <GuardianNoteCard
                      key={note.assessmentId}
                      note={note}
                      highlighted={highlightNoteId === note.assessmentId}
                    />
                  ))}
                </ul>
              </details>
            ) : (
              <ul className="grid gap-3.5 md:grid-cols-2">
                {criterionNotes.map((note) => (
                  <GuardianNoteCard
                    key={note.assessmentId}
                    note={note}
                    highlighted={highlightNoteId === note.assessmentId}
                  />
                ))}
              </ul>
            )
          )}
        </div>
      )}
    </section>
  );
}
