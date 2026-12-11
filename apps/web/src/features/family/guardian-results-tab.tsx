"use client";
import type { PlayHistoryPage, TeacherAssessment } from "@lumikids/shared";
import { ErrorBanner } from "../classrooms/classroom-shell";
import { PlayHistoryFilterBar } from "../classrooms/play-history-filter-bar";
import type { PlayHistoryFilters } from "../classrooms/play-history-filter-bar";
import { AssessmentProfilePanel } from "../evaluation-profile/assessment-profile-panel";
import type { GameLibraryApi } from "../game-library/api";
import type { FamilyApi } from "./api";
import { GuardianPlayLogList } from "./guardian-play-log";
import { GuardianTeacherNotesSection } from "./guardian-teacher-notes";

export { GuardianPlayLogList, playItemStats } from "./guardian-play-log";
export { GuardianTeacherNotesSection } from "./guardian-teacher-notes";

/**
 * Mục 3 — Kết quả học tập (tối giản chữ cho phụ huynh):
 * - Sơ đồ tổng chỉ số + Chuẩn + CDP
 * - Nhận xét giáo viên (3 cấp: Tổng quan · Theo chuẩn · Theo chỉ số)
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

      <GuardianTeacherNotesSection
        notes={notes}
        loading={notesLoading}
        error={notesError}
        onRetry={onRetryNotes}
        highlightNoteId={highlightNoteId}
      />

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
