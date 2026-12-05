"use client";

import { useEffect, useState } from "react";
import { aiHistoryPageSchema, aiHistoryStatusText } from "@lumikids/shared";
import type { AiHistoryPage } from "@lumikids/shared";
import { AdminDateRange, daysThroughToday } from "../admin/date-range";
import { EmptyState, FilterSelect, Pagination, SortHeader, SortSelect, Toolbar, toParams } from "../admin/data-table";
import type { SortDir } from "../admin/data-table";
import { ClassroomShell, Dialog, ErrorBanner, Notice, Panel, StatusPill, TabLinks } from "../classrooms/classroom-shell";
import type { ClassroomApi } from "../classrooms/api";
import { useClassroomSession } from "../classrooms/use-classroom-session";
import { useResource } from "../classrooms/use-resource";
import { gameTypeLabels } from "../game-library/labels";
import { formatCost } from "./usage-analytics";

type Log = AiHistoryPage["items"][number];
const initial = { model: "", outcome: "", task: "", search: "", keyword: "" };
const pageSizes = [10, 20, 50, 100];
const dateTime = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", dateStyle: "short", timeStyle: "medium" });
const number = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 2 });
const taskName = (key: string) => (gameTypeLabels as Readonly<Record<string, string>>)[key] ?? key;
const statusText = (code: string) => Object.hasOwn(aiHistoryStatusText, code) ? aiHistoryStatusText[code] : "Lỗi chưa phân loại";
const modelName = (model: string | null) => model ?? "Không có thông tin model";

export function AdminAiHistoryPage() {
  const { session, api, loading, allowed } = useClassroomSession("MANAGE_USERS");
  if (loading || !session || !api) return <Notice>Đang kiểm tra phiên đăng nhập…</Notice>;
  if (!allowed || !session.user.roles.includes("ROLE_ADMIN")) return <Notice>Bạn chưa có quyền xem lịch sử AI.</Notice>;
  return <History key={session.user.userId} api={api} />;
}

function History({ api }: { api: ClassroomApi }) {
  const [range, setRange] = useState(() => daysThroughToday(30));
  const [filters, setFilters] = useState(initial);
  const [applied, setApplied] = useState(initial);
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(20);
  const [dateReset, setDateReset] = useState(0);
  const [selected, setSelected] = useState<Log | null>(null);
  const [sort, setSort] = useState<{ field: string; dir: SortDir }>({ field: "time", dir: "desc" });
  const params = toParams({ ...range, ...applied, sort: sort.field, dir: sort.dir, page, pageSize: size });
  const result = useResource(
    (signal) => api.raw(`/token-usage/history?${params}`, { signal }).then((data) => aiHistoryPageSchema.parse(data)),
    params.toString(),
  );
  const data = result.data;
  const total = data?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / size));
  useEffect(() => {
    if (!result.loading && !result.error && page > pages) setPage(pages);
  }, [result.loading, result.error, page, pages]);

  function changeSort(field: string, dir: SortDir) {
    setSort({ field, dir });
    setPage(1);
  }

  function reset() {
    setFilters(initial);
    setApplied(initial);
    setRange(daysThroughToday(30));
    setDateReset((value) => value + 1);
    setPage(1);
  }

  return (
    <ClassroomShell title="Lịch sử gọi AI">
      <TabLinks current="history" tabs={[
        { id: "summary", label: "Thống kê", href: "/admin/token-usage" },
        { id: "history", label: "Lịch sử gọi AI", href: "/admin/token-usage/history" },
      ]} />
      <Panel title="Tra cứu lượt gọi">
        <AdminDateRange key={dateReset} initialDays={30} range={range} onChange={(next) => { setRange(next); setPage(1); }} />
        <form className="mt-4" onSubmit={(event) => {
          event.preventDefault();
          setApplied({ ...filters, search: filters.search.trim(), keyword: filters.keyword.trim() });
          setPage(1);
        }}>
          <Toolbar>
            <FilterSelect id="ai-model" label="Model AI" value={filters.model} onChange={(model) => setFilters({ ...filters, model })}
              options={[{ value: "", label: "Tất cả" }, ...(data?.models ?? []).map((value) => ({ value: value ?? "__unknown__", label: modelName(value) }))]} />
            <FilterSelect id="ai-status" label="Trạng thái" value={filters.outcome} onChange={(outcome) => setFilters({ ...filters, outcome })}
              options={[{ value: "", label: "Tất cả" }, { value: "success", label: "Thành công" }, { value: "failure", label: "Thất bại" }, { value: "timeout", label: "Hết thời gian phản hồi" }]} />
            <FilterSelect id="ai-task" label="Loại tác vụ" value={filters.task} onChange={(task) => setFilters({ ...filters, task })}
              options={[{ value: "", label: "Tất cả" }, ...(data?.tasks ?? []).map((value) => ({ value, label: taskName(value) }))]} />
            <label className="asset-label">Người gọi<input className="asset-input mt-1" placeholder="Tên hoặc email" maxLength={100} value={filters.search} onChange={(event) => setFilters({ ...filters, search: event.target.value })} /></label>
            <label className="asset-label">Mã yêu cầu hoặc lỗi<input className="asset-input mt-1" placeholder="Ví dụ: AI_TIMEOUT" maxLength={100} value={filters.keyword} onChange={(event) => setFilters({ ...filters, keyword: event.target.value })} /></label>
            <div className="flex flex-wrap items-center gap-2 self-end">
              <button type="submit" className="asset-button-primary">Áp dụng bộ lọc</button>
              <button type="button" className="asset-button-secondary" onClick={reset}>Đặt lại bộ lọc</button>
            </div>
          </Toolbar>
        </form>
        <div aria-busy={result.loading}>
          {result.loading ? (
            <div className="space-y-2" role="status" aria-label="Đang tải lịch sử AI">
              {[1, 2, 3].map((row) => <div key={row} className="h-11 animate-pulse rounded bg-ink/5 motion-reduce:animate-none" />)}
            </div>
          ) : result.error ? <ErrorBanner message={result.error} onRetry={result.reload} />
            : !data?.items.length ? (
              <EmptyState filtered={Object.values(applied).some(Boolean)} title="Chưa có lượt gọi trong khoảng này" hint="Chọn một khoảng ngày khác để tra cứu." onReset={reset} />
            ) : (
              <div className="overflow-x-auto rounded-lg border border-line" role="region" aria-label="Bảng lịch sử AI" tabIndex={0}>
                <table className="w-full min-w-[680px] text-left text-sm">
                  <caption className="sr-only">Lịch sử gọi AI</caption>
                  <thead className="border-b border-line bg-cream/60 text-ink-soft"><tr>
                    <SortHeader label="Thời gian" field="time" sort={sort.field} dir={sort.dir} onSort={changeSort} />
                    <SortHeader label="Người gọi" field="user" sort={sort.field} dir={sort.dir} onSort={changeSort} />
                    <th scope="col" className="px-3 py-2 font-medium">Tác vụ và model</th>
                    <SortHeader label="Token" field="tokens" sort={sort.field} dir={sort.dir} onSort={changeSort} align="right" />
                    <th scope="col" className="px-3 py-2 font-medium">Trạng thái</th>
                    <th scope="col" className="px-3 py-2 font-medium"><span className="sr-only">Chi tiết</span></th>
                  </tr></thead>
                  <tbody className="divide-y divide-line">
                    {data.items.map((item) => (
                      <tr key={item.id} className="align-top hover:bg-cream/40">
                        <td className="whitespace-nowrap p-3 tabular-nums"><time dateTime={item.createdAt}>{dateTime.format(new Date(item.createdAt))}</time></td>
                        <td className="max-w-44 break-words p-3">{item.user.fullName}</td>
                        <td className="max-w-52 break-words p-3"><p className="font-medium">{taskName(item.gameType)}</p><p className="text-xs text-ink-soft">{modelName(item.model)}</p></td>
                        <td className="whitespace-nowrap p-3 text-right tabular-nums"><p className="font-semibold">{item.totalTokens === null ? "Chưa nhận" : number.format(item.totalTokens)}</p><p className="text-xs text-ink-soft">{item.inputTokens === null || item.outputTokens === null ? "thiếu số liệu" : `${number.format(item.inputTokens)} vào · ${number.format(item.outputTokens)} ra`}</p></td>
                        <td className="p-3"><StatusPill tone={item.status === "OK" ? "green" : "red"}>{item.status === "OK" ? "Thành công" : item.status === "AI_TIMEOUT" ? "Hết thời gian" : "Thất bại"}</StatusPill></td>
                        <td className="p-3"><button type="button" className="asset-text-button min-h-9" aria-label={`Xem lượt gọi ${item.requestId}, lần ${item.attempt}`} onClick={() => setSelected(item)}>Xem</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          {!result.loading && !result.error && data?.items.length ? <SortSelect id="ai-history-sort" sort={sort.field} dir={sort.dir} onSort={changeSort}
            options={[{ field: "time", label: "Thời gian" }, { field: "user", label: "Người gọi" }, { field: "tokens", label: "Token" }]} /> : null}
          {!result.loading && !result.error && <Pagination page={page} pages={pages} total={total} size={size} sizeOptions={pageSizes} onPage={setPage} onSize={(next) => { setSize(next); setPage(1); }} />}
        </div>
      </Panel>
      {selected && <HistoryDetail item={selected} onClose={() => setSelected(null)} />}
    </ClassroomShell>
  );
}

function HistoryDetail({ item, onClose }: { item: Log; onClose: () => void }) {
  const fields = [
    ["Mã yêu cầu", item.requestId],
    ["Lần gọi", String(item.attempt)],
    ["Thời gian", dateTime.format(new Date(item.createdAt))],
    ["Người gọi", `${item.user.fullName} (${item.user.email})`],
    ["Loại tác vụ", taskName(item.gameType)],
    ["Model", modelName(item.model)],
    ["Thời gian phản hồi", item.durationMs === null ? "Chưa ghi nhận" : `${number.format(item.durationMs)} ms`],
    ["Chi phí", `${formatCost(item.estimatedCostUsd, "USD")} / ${formatCost(item.estimatedCostVnd, "VND")}`],
  ];
  const tokens = [
    ["Đầu vào", item.inputTokens], ["Đầu ra", item.outputTokens], ["Suy luận", item.thoughtTokens],
    ["Từ cache", item.cachedTokens], ["Tổng", item.totalTokens],
  ] as const;
  return <Dialog title="Chi tiết lượt gọi AI" wide onClose={onClose}>
    <p className="mb-4 rounded border border-line bg-cream/60 p-3 text-sm">
      {statusText(item.status)}
      {item.status !== "OK" && <code className="mt-1 block break-all text-xs">{item.status}</code>}
    </p>
    <dl className="grid gap-3 sm:grid-cols-2">
      {fields.map(([label, value]) => <div key={label}><dt className="text-xs font-medium text-ink-soft">{label}</dt><dd className="text-sm">{value}</dd></div>)}
    </dl>
    <h3 className="mt-5 border-t border-line pt-3 text-sm font-semibold">Token</h3>
    <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-3">
      {tokens.map(([label, value]) => <div key={label}><dt className="text-xs text-ink-soft">{label}</dt><dd className="font-medium tabular-nums">{value === null ? "—" : number.format(value)}</dd></div>)}
    </dl>
  </Dialog>;
}
