"use client";

import { useState, type FormEvent } from "react";
import { tokenUsageReportSchema } from "@lumikids/shared";
import type { TokenUsageReport } from "@lumikids/shared";
import { useAuth } from "@/components/auth-provider";
import {
  ClassroomShell,
  ErrorBanner,
  Notice,
  Panel,
  StatusPill,
  TabLinks,
} from "@/features/classrooms/classroom-shell";
import { gameTypeLabels } from "@/features/game-library/labels";
import { useClassroomSession } from "@/features/classrooms/use-classroom-session";
import { useResource } from "@/features/classrooms/use-resource";
import type { ClassroomApi } from "@/features/classrooms/api";
import { daysThroughToday } from "../admin/date-range";
import { PAGE_SIZE, Pagination, SortHeader, SortSelect } from "../admin/data-table";
import type { SortDir } from "../admin/data-table";
import { UsageAnalytics, formatCost } from "./usage-analytics";

type AccountSortKey = "calls" | "totalTokens" | "unknownCalls";

const number = (value: number | null) =>
  value === null ? "Chưa nhận" : value.toLocaleString("vi-VN");
const day = (date: Date) =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);

export function TokenUsagePage({ admin = false }: { admin?: boolean }) {
  const { session, loading, api } = useClassroomSession(
    admin ? "MANAGE_USERS" : "READ_OWN_CLASSROOMS",
  );
  if (loading || !session || !api)
    return <Notice>Đang kiểm tra phiên đăng nhập…</Notice>;
  if (
    admin &&
    (!session.user.roles.includes("ROLE_ADMIN") ||
      !session.user.permissions.includes("MANAGE_USERS"))
  )
    return <Notice>Bạn chưa có quyền xem mức sử dụng của giáo viên.</Notice>;
  return <Usage key={session.user.userId} api={api} admin={admin} />;
}

function Usage({ api, admin }: { api: ClassroomApi; admin: boolean }) {
  const { session } = useAuth();
  const [filters, setFilters] = useState(() => ({
    ...daysThroughToday(30),
    search: "",
    model: "",
  }));
  const [applied, setApplied] = useState(filters);
  const [userId, setUserId] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [accountPage, setAccountPage] = useState(1);
  const [accountSize, setAccountSize] = useState(10);
  const [accountSort, setAccountSort] = useState<{ key: AccountSortKey; dir: "asc" | "desc" }>({ key: "totalTokens", dir: "desc" });
  const query = new URLSearchParams({
    ...applied,
    page: String(page),
    pageSize: String(pageSize),
    ...(userId ? { userId } : {}),
  });
  const result = useResource(
    (signal) =>
      api
        .raw(`/token-usage/${admin ? "teachers" : "me"}?${query}`, { signal })
        .then((data) => tokenUsageReportSchema.parse(data)),
    query.toString(),
  );
  const data = (result.loading && !admin) || result.error ? null : result.data;
  const accounts = data
    ? [...data.accounts].sort((a, b) => {
        const left = a.totals[accountSort.key];
        const right = b.totals[accountSort.key];
        return accountSort.dir === "asc" ? left - right : right - left;
      })
    : [];
  const accountPages = Math.max(1, Math.ceil(accounts.length / accountSize));
  const currentAccountPage = Math.min(accountPage, accountPages);
  const shownAccounts = accounts.slice((currentAccountPage - 1) * accountSize, currentAccountPage * accountSize);
  function changeAccountSort(field: string, dir: SortDir) {
    setAccountSort({ key: field as AccountSortKey, dir });
    setAccountPage(1);
  }
  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setApplied(filters);
    setUserId("");
    setPage(1);
    const details = event.currentTarget.closest("details");
    if (details) details.open = false;
  }
  function changeModel(model: string) {
    setFilters((current) => ({ ...current, model }));
    setApplied((current) => ({ ...current, model }));
    setPage(1);
  }
  function applyPreset(days: number) {
    const range = daysThroughToday(days);
    const next = { ...applied, ...range };
    setFilters(next);
    setApplied(next);
    setPage(1);
  }
  const presets = [7, 14, 30, 90].map((days) => {
    const range = daysThroughToday(days);
    return { days, selected: applied.from === range.from && applied.to === range.to };
  });
  const filterCount = Number(Boolean(applied.search)) + Number(Boolean(applied.model));
  const dateFields = (
    <>
      <label className="asset-label">
        Từ ngày
        <input
          type="date"
          required
          className="asset-input mt-1"
          value={filters.from}
          max={filters.to}
          onChange={(event) => setFilters({ ...filters, from: event.target.value })}
        />
      </label>
      <label className="asset-label">
        Đến ngày
        <input
          type="date"
          required
          className="asset-input mt-1"
          value={filters.to}
          min={filters.from}
          onChange={(event) => setFilters({ ...filters, to: event.target.value })}
        />
      </label>
    </>
  );
  return (
    <ClassroomShell
      title="Mức sử dụng AI"
      actions={
        <button
          className="asset-button-secondary"
          onClick={result.reload}
          disabled={result.loading}
        >
          Làm mới
        </button>
      }
    >
      {admin && <TabLinks current="summary" tabs={[
        { id: "summary", label: "Thống kê", href: "/admin/token-usage" },
        { id: "history", label: "Lịch sử gọi AI", href: "/admin/token-usage/history" },
      ]} />}
      {admin ? (
        <div className="admin-ai-filters mb-5">
          <div className="admin-ai-presets" role="group" aria-label="Khoảng thời gian nhanh">
            {presets.map(({ days, selected }) => (
              <button key={days} type="button" className={selected ? "asset-button-primary" : "asset-button-secondary"} aria-pressed={selected} onClick={() => applyPreset(days)}>
                {days} ngày
              </button>
            ))}
          </div>
          <details className="admin-ai-filter-details">
            <summary className="asset-text-button">
              Bộ lọc chi tiết{filterCount ? ` (${filterCount})` : ""}
            </summary>
            <form onSubmit={apply} className="flex flex-wrap items-end gap-3 border-t border-line pt-3">
              {dateFields}
              <label className="asset-label min-w-0 flex-1 basis-48">
                Tìm tài khoản
                <input
                  type="search"
                  maxLength={100}
                  className="asset-input mt-1"
                  placeholder="Tên hoặc email giáo viên"
                  value={filters.search}
                  onChange={(event) => setFilters({ ...filters, search: event.target.value })}
                />
              </label>
              <label className="asset-label min-w-0 flex-1 basis-36">
                Model
                <select className="asset-input mt-1 w-full" value={filters.model} onChange={(event) => setFilters({ ...filters, model: event.target.value })}>
                  <option value="">Tất cả model</option>
                  {result.data?.availableModels.map((model) => <option key={model ?? "__unknown__"} value={model ?? "__unknown__"}>{model ?? "Không có thông tin model"}</option>)}
                </select>
              </label>
              <button className="asset-button-primary" type="submit">Áp dụng</button>
            </form>
          </details>
        </div>
      ) : (
        <form onSubmit={apply} className="mb-5 flex flex-wrap items-end gap-3 rounded-lg border border-line bg-paper p-4">
          {dateFields}
          <button className="asset-button-primary" type="submit">Áp dụng</button>
        </form>
      )}
      {result.error && (
        <ErrorBanner message={result.error} onRetry={result.reload} />
      )}
      {result.loading && (
        admin ? <div role="status" aria-label="Đang tải mức sử dụng" className="h-52 rounded-lg border border-line bg-paper p-5">
          <div className="h-full animate-pulse rounded bg-ink/5 motion-reduce:animate-none" />
        </div> : <p role="status" className="py-6 text-sm text-ink-soft">Đang tải mức sử dụng…</p>
      )}
      {data && (
        <div className="space-y-5" hidden={result.loading}>
          {userId && (
            <div className="flex flex-wrap items-center gap-3 text-sm">
              <span>
                Đang xem: {data.accounts[0]?.fullName ?? "Tài khoản đã chọn"}
              </span>
              <button
                className="asset-text-button"
                onClick={() => {
                  setUserId("");
                  setPage(1);
                }}
              >
                Xem tất cả tài khoản
              </button>
            </div>
          )}
          <div className="usage-hero" role="group" aria-label="Tổng trong kỳ">
            <section className="usage-hero-card usage-hero-main">
              <p className="text-sm font-semibold text-ink-soft">Tổng token</p>
              <p className="usage-hero-value">{number(data.totals.totalTokens)}</p>
              <p className="text-sm text-ink-soft">
                {number(data.totals.inputTokens)} đầu vào · {number(data.totals.outputTokens)} đầu ra
              </p>
            </section>
            {(
              [
                ["Đầu vào", data.totals.inputTokens],
                ["Đầu ra", data.totals.outputTokens],
                ["Lần gọi AI", data.totals.calls],
              ] as const
            ).map(([label, value]) => (
              <div key={label} className="usage-hero-card">
                <p className="text-sm font-semibold text-ink-soft">{label}</p>
                <p className="text-2xl font-bold tabular-nums text-ink">{number(value)}</p>
              </div>
            ))}
          </div>
          {!admin && <div className="flex flex-wrap items-end gap-3">
            <label className="asset-label min-w-0 flex-1 sm:max-w-sm">Model
              <select className="asset-input mt-1 min-h-11" value={applied.model} onChange={event => { const model = event.target.value; setFilters(current => ({ ...current, model })); setApplied(current => ({ ...current, model })); setPage(1); }}>
                <option value="">Tất cả model</option>
                {data.availableModels.map(model => <option key={model ?? "__unknown__"} value={model ?? "__unknown__"}>{model ?? "Chưa ghi nhận model"}</option>)}
              </select>
            </label>
            <div className="flex flex-wrap gap-2" aria-label="Khoảng thời gian nhanh">
              {[7, 30, 90].map(days => <button key={days} type="button" className="asset-button-secondary min-h-11" onClick={() => { const next = { ...applied, from: day(new Date(Date.now() - (days - 1) * 86400000)), to: day(new Date()) }; setFilters(next); setApplied(next); setPage(1); }}>{days} ngày</button>)}
            </div>
          </div>}
          <UsageAnalytics
            data={data}
            admin={admin}
            onModel={changeModel}
            onSyncRate={async () => {
              await api.raw("/token-usage/exchange-rate/sync", { method: "POST", body: {} });
              result.reload();
            }}
          />
          <LatencyPanel latency={data.latency} />
          {data.totals.unknownCalls > 0 && (
            <p
              role="status"
              className="rounded-xl border border-line bg-paper px-4 py-3 text-xs text-ink-soft"
            >
              {number(data.totals.unknownCalls)} lần gọi chưa ghi nhận được token; tổng phía trên chỉ tính các lần đã nhận đủ.
            </p>
          )}
          {admin && (
            <Panel
              title="Sử dụng theo tài khoản"
              description="Tối đa 100 tài khoản có nhiều lượt gọi nhất. Dùng ô tìm kiếm hoặc lịch sử để tra cứu tài khoản khác."
            >
              <SortSelect id="account-sort" sort={accountSort.key} dir={accountSort.dir} onSort={changeAccountSort}
                options={[{ field: "totalTokens", label: "Tổng token" }, { field: "calls", label: "Lần gọi" }, { field: "unknownCalls", label: "Chưa nhận số liệu" }]} />
              <div className="relative overflow-x-auto">
                <table className="w-full min-w-[580px] text-left">
                  <thead>
                    <tr>
                      <th className="p-2">Tài khoản</th>
                      <SortHeader label="Lần gọi" field="calls" sort={accountSort.key} dir={accountSort.dir} onSort={changeAccountSort} align="right" />
                      <SortHeader label="Tổng token" field="totalTokens" sort={accountSort.key} dir={accountSort.dir} onSort={changeAccountSort} align="right" />
                      <SortHeader label="Chưa nhận số liệu" field="unknownCalls" sort={accountSort.key} dir={accountSort.dir} onSort={changeAccountSort} align="right" />
                      <th>
                        <span className="sr-only">Chi tiết</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {shownAccounts.map((a) => (
                      <tr key={a.userId}>
                        <td className="p-2">
                          <p className="font-medium">
                            {a.fullName}
                            {a.userId === session?.user.userId ? " (tôi)" : ""}
                          </p>
                          <p className="text-xs text-ink-soft">{a.email}</p>
                        </td>
                        <td className="p-2 text-right">
                          {number(a.totals.calls)}
                        </td>
                        <td className="p-2 text-right">
                          {number(a.totals.totalTokens)}
                        </td>
                        <td className="p-2 text-right">
                          {number(a.totals.unknownCalls)}
                        </td>
                        <td className="p-2 text-right">
                          <button
                            className="asset-text-button"
                            aria-label={`Xem token của ${a.fullName}`}
                            onClick={() => {
                              setUserId(a.userId);
                              setPage(1);
                            }}
                          >
                            Xem
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!data.accounts.length && (
                <p className="py-4 text-sm text-ink-soft">
                  Không có tài khoản phù hợp.
                </p>
              )}
              {accounts.length > 0 && (
                <Pagination
                  page={currentAccountPage}
                  pages={accountPages}
                  total={accounts.length}
                  size={accountSize}
                  sizeOptions={[10, 25, 50]}
                  onPage={setAccountPage}
                  onSize={(next) => { setAccountSize(next); setAccountPage(1); }}
                />
              )}
            </Panel>
          )}
          {!admin && <Panel
            title="Lịch sử gọi AI"
          >
            {!data.items.length ? (
              <p className="py-4 text-sm text-ink-soft">
                Chưa có lịch sử trong khoảng thời gian đã chọn.
              </p>
            ) : (
              <div className="relative overflow-x-auto">
                <table className="w-full min-w-[760px] text-left">
                  <thead>
                    <tr>
                      <th className="p-2">Thời gian</th>
                      {admin && <th className="p-2">Tài khoản</th>}
                      <th className="p-2">Loại / mô hình</th>
                      <th className="p-2 text-right">Đầu vào</th>
                      <th className="p-2 text-right">Đầu ra</th>
                      <th className="p-2 text-right">Tổng</th>
                      <th className="p-2 text-right">Ước tính USD</th>
                      <th className="p-2">Phản hồi AI</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {data.items.map((i) => (
                      <tr key={i.id}>
                        <td className="p-2">
                          <time dateTime={i.createdAt}>
                            {new Date(i.createdAt).toLocaleString("vi-VN", {
                              timeZone: "Asia/Ho_Chi_Minh",
                            })}
                          </time>
                          <p className="text-xs text-ink-soft">
                            Lần {i.attempt}
                            {i.durationMs !== null && ` · ${seconds(i.durationMs)}`}
                          </p>
                        </td>
                        {admin && <td className="p-2">{i.user.fullName}</td>}
                        <td className="p-2">
                          {(gameTypeLabels as Record<string, string>)[i.gameType] ?? i.gameType}
                          <p className="text-xs text-ink-soft">
                            {i.model ?? "—"}
                          </p>
                        </td>
                        <td className="p-2 text-right tabular-nums">
                          {number(i.inputTokens)}
                        </td>
                        <td className="p-2 text-right tabular-nums">
                          {number(i.outputTokens)}
                        </td>
                        <td
                          className="p-2 text-right tabular-nums"
                          title={`Suy luận: ${number(i.thoughtTokens)}; cache: ${number(i.cachedTokens)}`}
                        >
                          {number(i.totalTokens)}
                        </td>
                        <td className="p-2 text-right text-xs tabular-nums">{formatCost(i.estimatedCostUsd, "USD")}</td>
                        <td className="p-2 text-xs" title={i.status}>
                          <StatusPill tone={i.status === "OK" ? "green" : "red"}>
                            {i.status === "OK" ? "Thành công" : "Lỗi"}
                          </StatusPill>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <Pagination
              page={Math.min(page, Math.max(1, data.pagination.totalPages))}
              pages={Math.max(1, data.pagination.totalPages)}
              total={data.pagination.total}
              size={pageSize}
              onPage={setPage}
              onSize={(nextSize) => {
                setPageSize(nextSize);
                setPage(1);
              }}
            />
          </Panel>}
        </div>
      )}
    </ClassroomShell>
  );
}

function seconds(ms: number) {
  return `${(ms / 1000).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} giây`;
}

/** NFR-2: generation should answer within 30 s; p50/p95 over the calls measured in the range. */
function LatencyPanel({ latency }: { latency: TokenUsageReport["latency"] }) {
  if (!latency.measuredCalls) return null;
  const over = latency.overBudgetCalls > 0;
  return (
    <section aria-label="Thời gian phản hồi AI" className="rounded-2xl border border-line bg-paper p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-bold text-ink">Thời gian phản hồi</h2>
        <p className="text-xs text-ink-soft">{number(latency.measuredCalls)} lần đo · mục tiêu &lt; 30s</p>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(
          [
            ["Trung vị (p50)", latency.p50Ms === null ? "—" : seconds(latency.p50Ms)],
            ["p95", latency.p95Ms === null ? "—" : seconds(latency.p95Ms)],
            ["Chậm nhất", latency.maxMs === null ? "—" : seconds(latency.maxMs)],
            ["Quá 30 giây / hết giờ", `${number(latency.overBudgetCalls)} / ${number(latency.timeoutCalls)}`],
          ] as const
        ).map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-ink-soft">{label}</dt>
            <dd className={`mt-1 text-lg font-semibold tabular-nums ${label.startsWith("Quá") && over ? "text-berry" : ""}`}>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
