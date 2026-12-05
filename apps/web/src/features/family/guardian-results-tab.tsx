"use client";
import { assessmentCriterionLabels } from "@lumikids/shared";
import type { PlayHistoryPage, TeacherAssessment } from "@lumikids/shared";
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
  history: PlayHistoryPage | null | undefined;
  historyLoading: boolean;
  historyError: string;
  onRetryHistory: () => void;
  page: number;
  onPage: (page: number) => void;
  filters: PlayHistoryFilters;
  onFilters: (next: PlayHistoryFilters) => void;
}) {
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

      <section className="space-y-3 rounded-2xl border border-line bg-paper p-4 sm:p-5" aria-label="Nhận xét của giáo viên">
        <h3 className="text-base font-bold text-ink">Nhận xét của giáo viên</h3>
        {notesError && <ErrorBanner message={notesError} onRetry={onRetryNotes} />}
        {notesLoading && !notes && <p role="status" className="text-sm text-ink-soft">Đang tải…</p>}
        {notes && notes.length === 0 && <p className="text-sm text-ink-soft">Chưa có nhận xét nào.</p>}
        {notes && notes.length > 0 && (
          <ul className="divide-y divide-line">
            {notes.map((note) => (
              <li key={note.assessmentId} className="py-3 first:pt-0 last:pb-0">
                <p className="text-xs font-semibold text-leaf">
                  Chỉ số {note.criterionCode} · {assessmentCriterionLabels[note.criterionCode]}
                </p>
                <p className="mt-0.5 text-[11px] text-ink-soft">
                  {formatDateOnly(note.periodStart)} – {formatDateOnly(note.periodEnd)} · {note.authorName}
                  {note.publishedAt ? ` · ${formatDate(note.publishedAt)}` : ""}
                </p>
                <p className="mt-2 whitespace-pre-line text-sm leading-6 text-ink">{note.content}</p>
              </li>
            ))}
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
