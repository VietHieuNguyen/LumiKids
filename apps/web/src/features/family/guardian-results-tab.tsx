"use client";
import { useEffect, useMemo } from "react";
import { formatAssessmentTarget } from "@lumikids/shared";
import type { PlayHistoryPage, TeacherAssessment } from "@lumikids/shared";
import { AssessmentNoteBody, SCOPE_META, sortAssessments } from "../classrooms/assessment-note-body";
import { ErrorBanner } from "../classrooms/classroom-shell";
import { formatDate, formatDateOnly } from "../classrooms/format";
import { PlayHistoryFilterBar } from "../classrooms/play-history-filter-bar";
import type { PlayHistoryFilters } from "../classrooms/play-history-filter-bar";
import { AssessmentProfilePanel } from "../evaluation-profile/assessment-profile-panel";
import type { GameLibraryApi } from "../game-library/api";
import type { FamilyApi } from "./api";
import { GuardianPlayLogList } from "./guardian-play-log";

export { GuardianPlayLogList, playItemStats } from "./guardian-play-log";

/**
 * Mục 3 — Kết quả học tập (tối giản chữ cho phụ huynh):
 * - Sơ đồ tổng chỉ số + Chuẩn + CDP (không nhồi biểu đồ xu hướng phức tạp)
 * - Nhận xét giáo viên
 * - Lịch sử log lượt chơi (bấm vào xem điểm, đúng/sai)
 */
export function GuardianResultsTab({
  childId,
  classKey,
  family,
  library,
  notes,
  notesLoading,
  notesError,
  onRetryNotes,
  highlightNoteId = null,
  history,
  historyLoading,
  historyError,
  onRetryHistory,
  page,
  onPage,
  filters,
  onFilters,
}: {
  childId: string;
  classKey: string;
  family: FamilyApi;
  library: GameLibraryApi;
  notes: TeacherAssessment[] | null | undefined;
  notesLoading: boolean;
  notesError: string;
  onRetryNotes: () => void;
  highlightNoteId?: string | null;
  history: PlayHistoryPage | null | undefined;
  historyLoading: boolean;
  historyError: string;
  onRetryHistory: () => void;
  page: number;
  onPage: (page: number) => void;
  filters: PlayHistoryFilters;
  onFilters: (next: PlayHistoryFilters) => void;
}) {
  const orderedNotes = useMemo(() => (notes ? sortAssessments(notes) : []), [notes]);

  useEffect(() => {
    if (!highlightNoteId || !orderedNotes.some((note) => note.assessmentId === highlightNoteId)) return;
    const element = document.getElementById(`teacher-note-${highlightNoteId}`);
    element?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [highlightNoteId, orderedNotes]);
  return (
    <div className="space-y-6">
      <AssessmentProfilePanel
        key={classKey}
        childId={childId}
        audience="guardian"
        libraryApi={library}
        load={(signal) => family.assessmentProfile(childId, signal)}
      />

      <AssessmentProfilePanel
        key={`trend-${classKey}`}
        childId={childId}
        view="trend"
        audience="guardian"
        load={(signal) => family.assessmentProfile(childId, signal)}
        loadTrend={(signal) => family.assessmentTrend(childId, signal)}
      />

      <section className="space-y-3.5 rounded-2xl border border-line bg-paper p-4 sm:p-5" aria-label="Nhận xét của giáo viên">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-bold text-ink">Nhận xét của giáo viên</h3>
          {orderedNotes.length > 0 && (
            <span className="text-xs text-ink-soft">{orderedNotes.length} nhận xét</span>
          )}
        </div>
        {notesError && <ErrorBanner message={notesError} onRetry={onRetryNotes} />}
        {notesLoading && !notes && <p role="status" className="text-sm text-ink-soft">Đang tải…</p>}
        {notes && orderedNotes.length === 0 && <p className="text-sm text-ink-soft">Chưa có nhận xét nào.</p>}
        {orderedNotes.length > 0 && (
          <ul className="space-y-3">
            {orderedNotes.map((note) => {
              const highlighted = highlightNoteId === note.assessmentId;
              const target = formatAssessmentTarget(note);
              const style = SCOPE_META[note.scope];
              return (
                <li
                  key={note.assessmentId}
                  id={`teacher-note-${note.assessmentId}`}
                  className={
                    highlighted
                      ? "rounded-2xl border border-leaf bg-leaf-soft/45 p-4 ring-2 ring-leaf/30 transition"
                      : `rounded-2xl border p-4 transition ${style.cardClass}`
                  }
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${style.badgeClass}`}>
                        {target.badge}
                      </span>
                      <p className="text-sm font-bold text-ink">{target.title}</p>
                    </div>
                    {highlighted && (
                      <span className="rounded-full bg-leaf px-2.5 py-0.5 text-[10px] font-bold text-white">
                        Từ thông báo
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[11px] text-ink-soft">
                    Kỳ {formatDateOnly(note.periodStart)} – {formatDateOnly(note.periodEnd)} · {note.authorName}
                    {note.publishedAt ? ` · Phát hành ${formatDate(note.publishedAt)}` : ""}
                  </p>
                  <AssessmentNoteBody content={note.content} />
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="space-y-3" aria-label="Lịch sử chơi">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-ink">Lịch sử chơi</h3>
          <span className="text-xs text-ink-soft">Bấm vào từng lượt để xem chi tiết</span>
        </div>
        <PlayHistoryFilterBar value={filters} onChange={onFilters} />
        {historyError && <ErrorBanner message={historyError} onRetry={onRetryHistory} />}
        {historyLoading && !history && <p role="status" className="text-sm text-ink-soft">Đang tải…</p>}
        {history && (
          <GuardianPlayLogList
            data={history}
            loading={historyLoading}
            page={page}
            onPage={onPage}
          />
        )}
      </section>
    </div>
  );
}
