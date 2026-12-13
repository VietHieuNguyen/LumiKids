"use client";
import Link from "next/link";
import { useId, useState } from "react";
import type { AssignmentApi } from "./api";
import { ErrorBanner, Panel, StatusPill } from "./classroom-shell";
import { assignmentStateLabels, assignmentStateTones, formatDate } from "./format";
import { useResource } from "./use-resource";

export function AssignmentsPanel({ api, classId, canAssign }: { api: AssignmentApi; classId: string; canAssign: boolean }) {
  const filterId = useId();
  const [filter, setFilter] = useState("all");
  const [date, setDate] = useState("");
  const [cursors, setCursors] = useState<string[]>([]);
  const after = cursors.at(-1);
  const list = useResource((signal) => api.list(signal, filter, after, date), [classId, filter, after, date].join(":"));
  const items = list.loading ? [] : (list.data ?? []).slice(0, 20);
  const hasNext = (list.data?.length ?? 0) > 20;
  const filtered = filter !== "all" || !!date || !!after;
  return (
    <Panel
      title="Bài đã giao"
      actions={(
        <div className="flex flex-wrap items-center gap-2.5">
          <label className="text-xs text-ink-soft">Ngày mở
            <input type="date" className="asset-input ml-2 w-auto" value={date} onChange={event => { setDate(event.target.value); setCursors([]); }} />
          </label>
          <label className="sr-only" htmlFor={filterId}>Lọc bài giao</label>
          <select id={filterId} className="asset-input w-auto" value={filter} onChange={(event) => { setFilter(event.target.value); setCursors([]); }}>
            <option value="all">Tất cả trạng thái</option>
            <option value="OPEN">Đang mở</option>
            <option value="UPCOMING">Chưa mở</option>
            <option value="CLOSED">Đã hết hạn</option>
            <option value="CANCELLED">Đã hủy</option>
            <option value="replay">Có xin chơi lại</option>
          </select>
          <span role="status" className="text-xs font-medium text-ink-soft tabular-nums">Trang {cursors.length + 1}</span>
        </div>
      )}
    >
      {list.error && <ErrorBanner message={list.error} onRetry={list.reload} />}
      {list.loading && <p role="status" className="text-sm text-ink-soft">Đang tải…</p>}
      {!list.loading && !filtered && list.data?.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line bg-white p-8 text-center">
          <p className="font-display text-lg font-bold">Chưa có bài nào</p>
          {canAssign && <Link className="lumi-button-sun mt-4" href={`/teacher/classrooms/${classId}/assignments/new`}>Giao bài mới</Link>}
        </div>
      )}
      {filtered && !list.loading && !list.error && !items.length && <p className="py-4 text-sm text-ink-soft">Không có bài phù hợp với bộ lọc.</p>}
      <ul className="grid gap-3">
        {items.map((item) => {
          const percent = item.recipientCount ? Math.round((item.completedCount / item.recipientCount) * 100) : 0;
          return (
            <li key={item.assignmentId}>
              <Link
                href={`/${api.scope}/classrooms/${classId}/assignments/${item.assignmentId}`}
                className={`block rounded-2xl border border-line bg-white p-4 transition hover:border-leaf/50 hover:shadow-sm ${item.state === "CANCELLED" ? "opacity-60" : ""}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <p className="min-w-0 break-words font-display text-base font-bold text-ink">{item.title}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {item.pendingReplayCount > 0 && <StatusPill tone="amber">{item.pendingReplayCount} xin chơi lại</StatusPill>}
                    <StatusPill tone={assignmentStateTones[item.state]}>{assignmentStateLabels[item.state]}</StatusPill>
                  </div>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-soft">
                  <span>{item.targetLabel} · {item.gameCount} trò</span>
                  <span>
                    {formatDate(item.opensAt)} – {item.dueAt ? formatDate(item.dueAt) : "Không hạn"}
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-3">
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-ink/8" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100} aria-label="Tỉ lệ hoàn thành">
                    <div className="h-full rounded-full bg-leaf transition-[width]" style={{ width: `${percent}%` }} />
                  </div>
                  <span className="shrink-0 text-xs font-semibold tabular-nums text-ink">
                    {item.completedCount}/{item.recipientCount} xong
                  </span>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
      {(after || hasNext) && <nav aria-label="Trang bài giao" className="mt-4 flex justify-end gap-3">
        <button className="asset-button" disabled={!after || list.loading} onClick={() => setCursors(cursors.slice(0, -1))}>Trang trước</button>
        <button className="asset-button" disabled={!hasNext || list.loading} onClick={() => setCursors([...cursors, items[19].assignmentId])}>Trang sau</button>
      </nav>}
    </Panel>
  );
}
