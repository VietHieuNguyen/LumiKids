"use client";
import type { PlayHistoryPage } from "@lumikids/shared";
import { gameTypeLabels } from "../game-library/labels";
import { StatusPill } from "./classroom-ui";
import { EvaluationCell } from "./evaluation-cell";
import { formatDateTime, formatPlayTime, playStatusLabels } from "./format";
import { Pagination } from "../admin/data-table";

const playTones = { COMPLETED: "green", ABANDONED: "slate", IN_PROGRESS: "blue" } as const;
/** Lost connection or abnormal end: the record may miss part of the play (FR-3.6 AC-05). */
const interruptedLabel = "Dữ liệu chưa đầy đủ";

/** A child's play sessions with their stored score, newest first, paged (teacher, admin and family views). */
export function PlayHistoryTable({ data, loading, page, onPage }: { data: PlayHistoryPage; loading: boolean; page: number; onPage: (page: number) => void }) {
  return (
    <>
    {data.items.length > 0 && <ul aria-label="Lượt chơi" aria-busy={loading} className="divide-y divide-line xl:hidden">
      {data.items.map((item) => <li key={item.sessionId} className="min-w-0 space-y-3 py-4 text-sm [overflow-wrap:anywhere]">
        <p className="font-semibold">{item.gameName}</p>
        <div className="flex flex-wrap gap-2">
          <StatusPill tone="slate">{item.context === "HOME" ? "Ở nhà" : item.context === "SCHOOL" ? "Ở lớp" : "Chưa rõ nơi chơi"}</StatusPill>
          {item.assessmentExclusion && <small>Không tính đánh giá vì thiếu {item.assessmentExclusion === "UNKNOWN_CONTEXT" ? "bối cảnh" : "độ khó"}.</small>}
          <StatusPill tone={playTones[item.status]}>{playStatusLabels[item.status]}</StatusPill>
          {item.dataCompleteness === "INTERRUPTED" && <StatusPill tone="amber">{interruptedLabel}</StatusPill>}
        </div>
        <p className="text-xs text-ink-soft">{gameTypeLabels[item.gameType]} · {formatDateTime(item.startedAt)}</p>
        <p className="text-xs text-ink-soft">Thời gian tương tác: {formatPlayTime(item) ?? "—"} · {item.attemptCount} lần chọn</p>
        <EvaluationCell evaluation={item.evaluation} />
      </li>)}
    </ul>}
    {data && data.items.length > 0 && (
      <div className="hidden min-w-0 max-w-full rounded-md xl:block" role="region" aria-label="Bảng lượt chơi" aria-busy={loading} tabIndex={0}>
        <table className="w-full table-fixed text-left text-sm">
          <thead className="border-b border-line text-ink-soft">
            <tr>
              <th className="w-[22%] px-3 py-2 font-medium sm:px-2">Trò chơi</th>
              <th className="w-[14%] px-2 py-2 font-medium">Bắt đầu</th>
              <th className="w-[10%] px-2 py-2 font-medium">Thời gian</th>
              <th className="w-[8%] px-2 py-2 text-right font-medium">Chọn</th>
              <th className="w-[12%] px-2 py-2 font-medium">Kết quả</th>
              <th className="w-[34%] px-2 py-2 font-medium">Điểm · chi tiết</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {data.items.map((item) => (
              <tr key={item.sessionId}>
                <td className="px-4 py-3 sm:px-2">
                  <span className="block break-words font-medium">{item.gameName}</span>
                  <span className="text-xs text-ink-soft">
                    {gameTypeLabels[item.gameType]}
                  </span>
                  <span className="mt-1 block">
                    <StatusPill tone="slate">{item.context === "HOME" ? "Ở nhà" : item.context === "SCHOOL" ? "Ở lớp" : "Chưa rõ nơi chơi"}</StatusPill>
          {item.assessmentExclusion && <small>Không tính đánh giá vì thiếu {item.assessmentExclusion === "UNKNOWN_CONTEXT" ? "bối cảnh" : "độ khó"}.</small>}
                  </span>
                </td>
                <td className="px-2 py-3 tabular-nums">{formatDateTime(item.startedAt)}</td>
                <td className="px-2 py-3">{formatPlayTime(item) ?? "—"}</td>
                <td className="px-2 py-3 text-right tabular-nums">{item.attemptCount}</td>
                <td className="px-2 py-3">
                  <StatusPill tone={playTones[item.status]}>{playStatusLabels[item.status]}</StatusPill>
                  {item.dataCompleteness === "INTERRUPTED" && <span className="mt-1 block"><StatusPill tone="amber">{interruptedLabel}</StatusPill></span>}
                </td>
                <td className="px-2 py-3 align-top">
                  <EvaluationCell evaluation={item.evaluation} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )}
    {data && <Pagination page={page} pages={data.pagination.totalPages} total={data.pagination.total} size={data.pagination.pageSize} sizeOptions={[data.pagination.pageSize]} onPage={onPage} />}
    </>
  );
}
