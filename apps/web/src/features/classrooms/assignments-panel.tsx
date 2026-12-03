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
  const list = useResource((signal) => api.list(signal), classId);
  const allItems = list.data ?? [];
  const hasReplay = allItems.some((item) => item.pendingReplayCount > 0);
  const items = allItems.filter((item) => filter === "all" || (filter === "replay" ? item.pendingReplayCount > 0 : item.state === filter));
  return (
    <Panel
      title="Bài đã giao"
      actions={allItems.length > 0 ? (
        <div className="flex items-center gap-2.5">
          <label className="sr-only" htmlFor={filterId}>Lọc bài giao</label>
          <select id={filterId} className="asset-input w-auto" value={filter} onChange={(event) => setFilter(event.target.value)}>
            <option value="all">Tất cả trạng thái</option>
            <option value="OPEN">Đang mở</option>
            <option value="UPCOMING">Chưa mở</option>
            <option value="CLOSED">Đã hết hạn</option>
            <option value="CANCELLED">Đã hủy</option>
            {hasReplay && <option value="replay">Có xin chơi lại</option>}
          </select>
          <span role="status" className="text-xs font-medium text-ink-soft tabular-nums">{items.length} bài</span>
        </div>
      ) : undefined}
    >
      {list.error && <ErrorBanner message={list.error} onRetry={list.reload} />}
      {list.loading && !list.data && <p role="status" className="text-sm text-ink-soft">Đang tải…</p>}
      {list.data?.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line bg-white p-8 text-center">
          <p className="font-display text-lg font-bold">Chưa có bài nào</p>
          {canAssign && <Link className="lumi-button-sun mt-4" href={`/teacher/classrooms/${classId}/assignments/new`}>Giao bài mới</Link>}
        </div>
      )}
      {!!list.data?.length && !items.length && <p className="py-4 text-sm text-ink-soft">Không có bài ở trạng thái này.</p>}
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
    </Panel>
  );
}
