"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import type { AdminOverview } from "@lumikids/shared";
import { ClassroomShell, ErrorBanner, Notice, Panel, StatusPill } from "../classrooms/classroom-shell";
import { formatDateTime } from "../classrooms/format";
import { useClassroomSession } from "../classrooms/use-classroom-session";
import { useResource } from "../classrooms/use-resource";
import { useRowLink } from "../classrooms/use-row-link";
import type { ClassroomApi } from "../classrooms/api";
import { AdminApi } from "./api";
import { AdminDateRange, daysThroughToday } from "./date-range";
import { attentionItems } from "./attention";
import type { AttentionItem } from "./attention";
import { percent, shortDay, trendLabel } from "./format";

export function AdminDashboardPage() {
  const { session, loading, api, allowed } = useClassroomSession("MANAGE_CLASSROOMS");
  if (loading || !session || !api) return <Notice>Đang kiểm tra phiên đăng nhập…</Notice>;
  if (!allowed)
    return (
      <Notice>
        Tài khoản này không có quyền quản trị.{" "}
        <Link className="font-semibold text-leaf underline" href="/account">
          Về trang của bạn
        </Link>
      </Notice>
    );
  return <Dashboard key={session.user.userId} api={api} />;
}

function Dashboard({ api }: { api: ClassroomApi }) {
  const admin = useMemo(() => new AdminApi(api), [api]);
  const overview = useResource((signal) => admin.overview(signal), "overview");
  const data = overview.data;
  return (
    <ClassroomShell
      title="Tổng quan trường"
      actions={
        <button type="button" className="asset-button-secondary" onClick={overview.reload} disabled={overview.loading}>
          <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className={overview.loading ? "motion-safe:animate-spin" : ""}>
            <path d="M13.5 8A5.5 5.5 0 1 1 11.9 4.1M13.5 2.5v3h-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          {overview.loading ? "Đang tải…" : "Làm mới"}
        </button>
      }
    >
      {overview.error && <ErrorBanner message={overview.error} onRetry={overview.reload} />}
      {!data && !overview.error && <Skeleton />}
      {data && <DashboardBody data={data} admin={admin} />}
    </ClassroomShell>
  );
}

function DashboardBody({ data, admin }: { data: AdminOverview; admin: AdminApi }) {
  return (
    <div className="admin-dashboard">
      <Activity admin={admin} />
      <Kpis data={data} />
      <Attention items={attentionItems(data)} />
      <Classes data={data} />
      <p className="text-xs text-ink-soft">{data.schoolYear && <>Năm học {data.schoolYear.name}. </>}Cập nhật lúc {formatDateTime(data.generatedAt)}, giờ Việt Nam.</p>
    </div>
  );
}

function Skeleton() {
  return (
    <div className="space-y-6" role="status" aria-label="Đang tải tổng quan">
      {[160, 120, 260].map((height) => (
        <div key={height} className="motion-safe:animate-pulse rounded-3xl bg-ink/5" style={{ height }} />
      ))}
    </div>
  );
}

// ---------- 1. What needs action ----------

const toneClass = {
  block: "text-berry",
  warn: "text-ink",
  info: "text-ink-soft",
} as const;

function Attention({ items }: { items: AttentionItem[] }) {
  if (!items.length)
    return (
      <section aria-labelledby="attention-heading" className="admin-ready flex items-center gap-4 rounded-3xl border border-leaf/25 bg-leaf-soft p-5">
        <span aria-hidden="true" className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-leaf text-white">
          <svg width="24" height="24" viewBox="0 0 24 24"><path d="M5.5 12.5l4 4 9-9" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </span>
        <div>
          <h2 id="attention-heading" className="font-display text-xl font-bold">Mọi thứ đã sẵn sàng</h2>
          <p className="text-sm text-ink-soft">Lớp nào cũng có giáo viên, trẻ đã được xếp lớp và có bài để chơi.</p>
        </div>
      </section>
    );
  return (
    <section aria-labelledby="attention-heading" className="admin-panel">
      <h2 id="attention-heading">Cần xử lý <span className="ml-1 text-xs font-normal tabular-nums text-ink-soft">({items.length})</span></h2>
      <ul className="mt-2 divide-y divide-line">
        {items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2 py-3">
            <div className="min-w-0 flex-1 basis-52">
              <p className={`text-sm font-semibold ${toneClass[item.tone]}`}>{item.title}</p>
              <p className="mt-1 text-xs leading-5 text-ink-soft">{item.detail}</p>
            </div>
            {item.href && <Link className="asset-text-button inline-flex min-h-9 items-center" href={item.href}>{item.action}</Link>}
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---------- 2. Headline numbers: one strip, the first figure leads ----------

function Kpis({ data }: { data: AdminOverview }) {
  const trend = trendLabel(data.week.sessions, data.week.previousSessions);
  const participation = percent(data.week.activeChildren, data.totals.enrolledChildren);
  const completion = percent(data.week.completed, data.week.sessions);
  const n = (value: number) => value.toLocaleString("vi-VN");
  return (
    <dl className="admin-summary-strip" aria-label="Chỉ số chính">
      <div>
        <dt><Link href="/admin/children">Trẻ đang học</Link></dt>
        <dd>{n(data.totals.enrolledChildren)}</dd>
        <dd className="admin-report-note">{data.attention.unassignedChildren ? `${n(data.attention.unassignedChildren)} trẻ chưa vào lớp nào` : "Tất cả trẻ đã vào lớp"}</dd>
      </div>
      <div>
        <dt><Link href="/admin/classrooms">Lớp đang mở</Link></dt>
        <dd>{n(data.totals.activeClasses)}</dd>
        <dd className="admin-report-note">{n(data.totals.activeTeachers)} giáo viên đang dạy</dd>
      </div>
      <div>
        <dt>Trẻ đã chơi trong 7 ngày qua</dt>
        <dd>{n(data.week.activeChildren)}</dd>
        <dd className="admin-report-note">{participation === null ? "Chưa có trẻ đang học" : `${participation}% trong số trẻ đang học`}</dd>
      </div>
      <div>
        <dt>Lượt chơi trong 7 ngày qua</dt>
        <dd>{n(data.week.sessions)}</dd>
        <dd className="admin-report-note">{completion === null ? trend.text : `${completion}% lượt chơi đến hết · ${trend.text}`}</dd>
      </div>
    </dl>
  );
}

// ---------- 3. Use over time ----------

function Activity({ admin }: { admin: AdminApi }) {
  const [range, setRange] = useState(() => daysThroughToday(14));
  const result = useResource((signal) => admin.activity(range, signal), range.from + range.to);
  const days = result.data ?? [];
  const total = days.reduce((sum, day) => sum + day.sessions, 0);
  const completed = days.reduce((sum, day) => sum + day.completed, 0);
  const rate = percent(completed, total);
  const max = Math.max(1, ...days.map((day) => day.sessions));
  return (
    <section className="admin-report-primary" aria-labelledby="school-activity">
      <div className="admin-report-heading">
        <div>
          <h2 id="school-activity">Lượt chơi theo ngày</h2>
          <p className="mt-1 text-xs text-ink-soft">Từ {shortDay(range.from)} đến {shortDay(range.to)}</p>
        </div>
        <AdminDateRange initialDays={14} range={range} onChange={setRange} />
      </div>
      <div className="mt-4" aria-busy={result.loading}>
        {result.loading ? (
          <div role="status" aria-label="Đang tải biểu đồ" className="h-40 animate-pulse rounded bg-ink/5 motion-reduce:animate-none" />
        ) : result.error ? (
          <ErrorBanner message={result.error} onRetry={result.reload} />
        ) : total === 0 ? (
          <p className="rounded-lg border border-dashed border-line px-4 py-8 text-sm text-ink-soft">
            Chưa có lượt chơi từ {shortDay(range.from)} đến {shortDay(range.to)}. Chọn khoảng ngày khác để xem hoạt động.
          </p>
        ) : (
          <>
            <p className="mb-3 text-sm text-ink-soft"><strong className="admin-report-total">{total.toLocaleString("vi-VN")}</strong> lượt chơi {rate !== null && <span>· {rate}% chơi đến hết</span>}</p>
            <div className="admin-chart relative flex items-end gap-px border-b border-line pt-4" aria-hidden="true">
              {days.map((day, index) => (
                <div key={day.date} title={`${shortDay(day.date)}: ${day.sessions} lượt chơi, ${day.completed} chơi hết, ${day.children} trẻ`}
                  className={`admin-chart-bar min-w-0 flex-1 rounded-t-sm ${index === days.length - 1 ? "is-today" : ""}`}
                  style={{ height: day.sessions ? `${Math.max(2, day.sessions / max * 100)}%` : 1 }} />
              ))}
            </div>
            <div className="mt-2 flex justify-between gap-3 text-xs tabular-nums text-ink-soft" aria-hidden="true">
              <span>{shortDay(range.from)}</span><span>{shortDay(range.to)}</span>
            </div>
            <details className="mt-2 text-sm">
              <summary className="min-h-10 cursor-pointer py-2 font-medium">Xem số liệu từng ngày</summary>
              <div className="max-h-72 overflow-auto rounded border border-line">
                <table className="w-full text-left text-sm tabular-nums">
                  <caption className="sr-only">Lượt chơi theo ngày, giờ Việt Nam</caption>
                  <thead><tr><th scope="col" className="p-2">Ngày</th><th scope="col" className="p-2">Lượt chơi</th><th scope="col" className="p-2">Chơi đến hết</th><th scope="col" className="p-2">Số trẻ</th></tr></thead>
                  <tbody className="divide-y divide-line">
                    {days.map((day) => <tr key={day.date}><th scope="row" className="p-2 font-normal">{shortDay(day.date)}</th><td className="p-2">{day.sessions}</td><td className="p-2">{day.completed}</td><td className="p-2">{day.children}</td></tr>)}
                  </tbody>
                </table>
              </div>
            </details>
          </>
        )}
      </div>
    </section>
  );
}

// ---------- 4. Class by class ----------

function Classes({ data }: { data: AdminOverview }) {
  const rowLink = useRowLink();
  return (
    <Panel title="Các lớp đang mở" description="Tỉ lệ trẻ chơi trong 7 ngày cho biết lớp nào cần giáo viên để ý.">
      {data.classes.length === 0 ? (
        <p className="text-sm text-ink-soft">
          Chưa có lớp nào. <Link className="font-semibold text-leaf underline" href="/admin/classrooms">Tạo lớp</Link>
        </p>
      ) : (
        <>
        <ul className="divide-y divide-line sm:hidden">
          {data.classes.map((row) => {
            const rate = percent(row.activeChildren7d, row.childCount);
            return (
              <li key={row.classId}>
                <Link href={`/admin/classrooms/${row.classId}`} className="block py-3">
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{row.className} <span className="text-xs font-normal text-ink-soft">· {row.ageGroupName}</span></span>
                    {!row.teacherCount ? <StatusPill tone="red">Chưa có GV</StatusPill> : !row.openAssignments && row.childCount ? <StatusPill tone="amber">Không có bài</StatusPill> : null}
                  </span>
                  <span className="mt-2 flex items-center gap-2 text-sm">
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-ink/10">
                      <span className={`block h-full rounded-full ${rate !== null && rate < 50 ? "bg-sun-edge" : "bg-leaf"}`} style={{ width: `${rate ?? 0}%` }} />
                    </span>
                    <span className="tabular-nums text-ink-soft">{row.activeChildren7d}/{row.childCount} trẻ chơi</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <div className="hidden sm:block">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-ink-soft">
              <tr>
                <th className="py-2 pr-3 font-semibold">Lớp</th>
                <th className="py-2 pr-3 font-semibold">Giáo viên</th>
                <th className="py-2 pr-3 text-right font-semibold">Trẻ</th>
                <th className="py-2 pr-3 font-semibold">Trẻ chơi 7 ngày</th>
                <th className="py-2 text-right font-semibold">Bài đang mở</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {data.classes.map((row) => {
                const rate = percent(row.activeChildren7d, row.childCount);
                return (
                  <tr key={row.classId} {...rowLink(`/admin/classrooms/${row.classId}`)} className="cursor-pointer hover:bg-cream/60">
                    <td className="py-3 pr-3">
                      <Link href={`/admin/classrooms/${row.classId}`} className="font-semibold text-ink hover:text-leaf">
                        {row.className}
                      </Link>
                      <span className="block text-xs text-ink-soft">{row.ageGroupName}</span>
                    </td>
                    <td className="py-3 pr-3">{row.teacherCount ? row.teacherCount : <StatusPill tone="red">Chưa có</StatusPill>}</td>
                    <td className="py-3 pr-3 text-right tabular-nums">{row.childCount}</td>
                    <td className="py-3 pr-3">
                      {rate === null ? (
                        <span className="text-ink-soft">—</span>
                      ) : (
                        <span className="flex items-center gap-2">
                          <span className="h-2 w-24 overflow-hidden rounded-full bg-ink/10">
                            <span className={`block h-full rounded-full ${rate < 50 ? "bg-sun-edge" : "bg-leaf"}`} style={{ width: `${rate}%` }} />
                          </span>
                          <span className="tabular-nums">
                            {row.activeChildren7d}/{row.childCount} <span className="text-ink-soft">({rate}%)</span>
                          </span>
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      {row.openAssignments ? <span className="tabular-nums">{row.openAssignments}</span> : row.childCount ? <StatusPill tone="amber">Không có</StatusPill> : <span className="text-ink-soft">—</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </>
      )}
    </Panel>
  );
}
