"use client";
import { useState } from "react";
import type { PlayHistoryItem, PlayHistoryPage } from "@lumikids/shared";
import { criterionLevelLabels, formatDateTime, formatPlayTime, formatScore } from "../classrooms/format";

export function playItemStats(item: PlayHistoryItem) {
  const isFamilyPractice = item.scope === "FAMILY";
  const evalData = item.evaluation;
  if (evalData) {
    const p = evalData.performance;
    const correctCount = p.firstAttemptCorrectCount + p.retryCorrectCount + p.hintCorrectCount;
    const wrongCount = Math.max(0, item.attemptCount - correctCount);
    const levelText =
      evalData.level === "LEVEL_0"
        ? "Chưa đủ dữ liệu"
        : evalData.level
          ? criterionLevelLabels[evalData.level]
          : null;
    return {
      isFamilyPractice: false,
      scoreText: evalData.level === "LEVEL_0" ? "—" : formatScore(evalData.score),
      levelText,
      totalTasks: p.totalScoredItems,
      correctCount,
      firstTryCount: p.firstAttemptCorrectCount,
      retryCount: p.retryCorrectCount,
      hintCount: p.hintCorrectCount,
      wrongCount,
    };
  }
  const practicePerf = item.practicePerformance ?? null;
  if (isFamilyPractice && practicePerf) {
    const correctCount =
      practicePerf.firstAttemptCorrectCount +
      practicePerf.retryCorrectCount +
      practicePerf.hintCorrectCount;
    const wrongCount = Math.max(0, item.attemptCount - correctCount);
    return {
      isFamilyPractice: true,
      scoreText:
        item.practiceScore !== null && item.practiceScore !== undefined
          ? formatScore(item.practiceScore)
          : "Đã xong",
      levelText: null as string | null,
      totalTasks: practicePerf.totalScoredItems,
      correctCount,
      firstTryCount: practicePerf.firstAttemptCorrectCount,
      retryCount: practicePerf.retryCorrectCount,
      hintCount: practicePerf.hintCorrectCount,
      wrongCount,
    };
  }
  return {
    isFamilyPractice,
    scoreText: item.status === "COMPLETED" ? (isFamilyPractice ? "Đã xong" : "Chưa chấm") : "Chưa xong",
    levelText: null as string | null,
    totalTasks: null as number | null,
    correctCount: null as number | null,
    firstTryCount: null as number | null,
    retryCount: null as number | null,
    hintCount: null as number | null,
    wrongCount: item.attemptCount,
  };
}

/**
 * Clickable minimal play log for parents (shared between Results tab & Family Games tab):
 * Collapsed line = Game name · Date · Score pill.
 * Click to expand = Score, Correct (first-try / retried), Wrong count, Total tasks.
 */
export function GuardianPlayLogList({
  data,
  loading,
  page,
  onPage,
  emptyText = "Con chưa có lượt chơi nào.",
}: {
  data: PlayHistoryPage;
  loading: boolean;
  page: number;
  onPage: (next: number) => void;
  emptyText?: string;
}) {
  const [openId, setOpenId] = useState<string | null>(null);

  if (data.items.length === 0) {
    return <p className="text-sm text-ink-soft">{emptyText}</p>;
  }

  return (
    <div aria-busy={loading} className="space-y-2">
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-paper">
        {data.items.map((item) => {
          const expanded = openId === item.sessionId;
          const stats = playItemStats(item);
          const completed = item.status === "COMPLETED";
          const hasPositiveScore =
            completed &&
            ((item.evaluation && item.evaluation.level !== "LEVEL_0") ||
              (stats.isFamilyPractice && item.practiceScore !== null && item.practiceScore !== undefined));
          return (
            <li key={item.sessionId}>
              <button
                type="button"
                aria-expanded={expanded}
                onClick={() => setOpenId(expanded ? null : item.sessionId)}
                className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-3 text-left transition hover:bg-cream/50"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">{item.gameName}</p>
                  <p className="mt-0.5 text-xs text-ink-soft tabular-nums">
                    {formatDateTime(item.startedAt)}
                    {stats.isFamilyPractice
                      ? " · Không tính chỉ số"
                      : item.context
                        ? ` · ${item.context === "HOME" ? "Ở nhà" : "Ở lớp"}`
                        : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${
                      hasPositiveScore ? "bg-leaf-soft text-leaf" : "bg-cream text-ink-soft"
                    }`}
                  >
                    {stats.scoreText}
                  </span>
                  <span aria-hidden="true" className="text-xs text-ink-soft">
                    {expanded ? "▲" : "▼"}
                  </span>
                </div>
              </button>

              {expanded && (
                <div className="border-t border-line/60 bg-cream/35 px-4 py-3 text-xs">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    <div className="rounded-xl border border-line bg-paper px-3 py-2">
                      <p className="text-ink-soft">{stats.isFamilyPractice ? "Kết quả luyện" : "Điểm"}</p>
                      <p className="mt-0.5 text-base font-bold text-ink tabular-nums">
                        {stats.scoreText}
                      </p>
                      {stats.isFamilyPractice ? (
                        <p className="text-[11px] text-ink-soft">Không tính chỉ số</p>
                      ) : (
                        stats.levelText && <p className="text-[11px] text-leaf">{stats.levelText}</p>
                      )}
                    </div>
                    <div className="rounded-xl border border-line bg-paper px-3 py-2">
                      <p className="text-ink-soft">Đúng ngay</p>
                      <p className="mt-0.5 text-base font-bold text-[#1f5132] tabular-nums">
                        {stats.firstTryCount ?? "—"}
                        {stats.totalTasks !== null ? `/${stats.totalTasks}` : ""}
                      </p>
                    </div>
                    <div className="rounded-xl border border-line bg-paper px-3 py-2">
                      <p className="text-ink-soft">Sửa lại đúng</p>
                      <p className="mt-0.5 text-base font-bold text-[#7c5d14] tabular-nums">
                        {stats.retryCount !== null ? stats.retryCount + (stats.hintCount ?? 0) : "—"}
                      </p>
                    </div>
                    <div className="rounded-xl border border-line bg-paper px-3 py-2">
                      <p className="text-ink-soft">Chọn sai</p>
                      <p className="mt-0.5 text-base font-bold text-[#9a342a] tabular-nums">
                        {stats.wrongCount} lần
                      </p>
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-3 text-ink-soft">
                    {!stats.isFamilyPractice && item.evaluation && (
                      <span>Chỉ số {item.evaluation.criterionCode}</span>
                    )}
                    {formatPlayTime(item) && <span>Thời gian: {formatPlayTime(item)}</span>}
                    {!completed && <span>Chưa hoàn thành</span>}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {data.pagination.totalPages > 1 && (
        <div className="flex items-center justify-between pt-1 text-xs">
          <button
            type="button"
            className="asset-button-secondary min-h-9 text-xs"
            disabled={page <= 1 || loading}
            onClick={() => onPage(page - 1)}
          >
            ← Mới hơn
          </button>
          <span className="tabular-nums text-ink-soft">
            Trang {page}/{data.pagination.totalPages}
          </span>
          <button
            type="button"
            className="asset-button-secondary min-h-9 text-xs"
            disabled={page >= data.pagination.totalPages || loading}
            onClick={() => onPage(page + 1)}
          >
            Cũ hơn →
          </button>
        </div>
      )}
    </div>
  );
}
