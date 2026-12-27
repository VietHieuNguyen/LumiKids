"use client";

import { useState } from "react";
import type { TokenUsageReport } from "@lumikids/shared";

type Currency = "USD" | "VND";
type Metric = "cost" | "tokens" | "calls";
type Daily = TokenUsageReport["daily"];
export function formatCost(value: string | null, currency: Currency) {
  if (value === null) return "Chưa xác định";
  const amount = Number(value);
  if (amount > 0 && amount < (currency === "VND" ? 1 : 0.000001)) return currency === "VND" ? "<1 ₫" : "<0,000001 US$";
  return new Intl.NumberFormat("vi-VN", { style: "currency", currency, minimumFractionDigits: currency === "VND" ? 0 : 2, maximumFractionDigits: currency === "VND" ? 0 : 6 }).format(amount);
}
function dayValue(day: Daily[number], metric: Metric, currency: Currency) {
  if (metric === "calls") return day.calls;
  if (metric === "tokens") return day.unknownCalls ? null : day.totalTokens;
  const cost = currency === "USD" ? day.costs.usd : day.costs.vnd;
  return cost === null ? null : Number(cost);
}

function DailyBars({ daily, metric, currency }: { daily: Daily; metric: Metric; currency: Currency }) {
  const values = daily.map(day => dayValue(day, metric, currency));
  const max = Math.max(0, ...values.flatMap(value => value === null ? [] : [value]));
  const label = metric === "cost" ? `Chi phí ước tính (${currency})` : metric === "tokens" ? "Tổng token" : "Số lần gọi AI";
  const shown = (day: Daily[number], value: number | null) => {
    if (value === null) return "Chưa xác định";
    if (metric !== "cost") return value.toLocaleString("vi-VN");
    const amount = formatCost(String(value), currency);
    const missing = currency === "USD" ? day.costs.unpricedCalls : day.costs.unconvertedCalls;
    return missing ? `${amount} · Thiếu ${missing.toLocaleString("vi-VN")} lượt` : amount;
  };
  const short = (date: string) => date.slice(8) + "/" + date.slice(5, 7);
  const step = Math.max(1, Math.ceil(daily.length / 6));
  const ratio = (value: number | null) => value === null || max === 0 ? 0 : value / max;
  const area = daily.length > 31;
  const last = daily.length - 1;
  const points = values.map((value, index) => `${(daily.length === 1 ? 500 : index * 1000 / last).toFixed(1)},${(200 - ratio(value) * 190).toFixed(1)}`).join(" ");
  const columns = daily.map((day, index) => {
    const value = values[index];
    return <div key={day.date} className="usage-col" tabIndex={0} aria-label={`${day.date}: ${shown(day, value)}`}>
      <span className="usage-tip" aria-hidden="true">{short(day.date)} · {shown(day, value)}</span>
      {!area && <span className="usage-bar-fill" style={{ height: `${Math.max(value ? 2 : 0, ratio(value) * 100)}%` }} data-unknown={value === null ? "true" : undefined} />}
      {area && <span className="usage-hit" />}
    </div>;
  });
  return <div className="usage-bars">
    <div className="usage-plot" role="group" aria-label={`${label} theo ngày. Rê chuột hoặc chạm vào một ngày để xem số liệu.`}>
      {area && <svg className="usage-area-svg" viewBox="0 0 1000 200" preserveAspectRatio="none" aria-hidden="true">
        <polygon className="usage-area-fill" points={`0,200 ${points} 1000,200`} />
        <polyline className="usage-area-line" points={points} vectorEffect="non-scaling-stroke" />
      </svg>}
      <div className="usage-cols">{columns}</div>
    </div>
    <div className="usage-axis" aria-hidden="true">
      {daily.map((day, index) => (index % step === 0 || index === last) && <span key={day.date} className="usage-axis-label" style={{ left: `${daily.length === 1 ? 50 : index * 100 / last}%`, transform: index === 0 ? "none" : index === last ? "translateX(-100%)" : "translateX(-50%)" }}>{short(day.date)}</span>)}
    </div>
    <p className="mt-3 text-xs leading-5 text-ink-soft">Ngày theo giờ Việt Nam. Rê chuột hoặc chạm vào ngày để xem số liệu. Ô trống là ngày chưa xác định được giá trị.</p>
    <details className="mt-3">
      <summary className="min-h-11 cursor-pointer py-3 text-sm font-semibold text-ink">Xem số liệu từng ngày</summary>
      <div className="max-h-80 overflow-auto rounded-lg border border-line">
        <table className="w-full text-left text-sm"><caption className="sr-only">{label} theo ngày</caption><thead><tr><th scope="col" className="p-3">Ngày</th><th scope="col" className="p-3 text-right">{label}</th></tr></thead><tbody>{daily.map((day, index) => <tr key={day.date} className="border-t border-line"><th scope="row" className="p-3 font-normal">{day.date}</th><td className="p-3 text-right tabular-nums">{shown(day, values[index])}</td></tr>)}</tbody></table>
      </div>
    </details>
  </div>;
}

export function DailyUsageChart({ daily, metric, currency }: { daily: Daily; metric: Metric; currency: Currency; admin?: boolean }) {
  return <DailyBars daily={daily} metric={metric} currency={currency} />;
}

export function UsageAnalytics({ data, onModel, onSyncRate, admin = false }: { data: TokenUsageReport; onModel: (model: string) => void; onSyncRate: () => Promise<void>; admin?: boolean }) {
  const [metric, setMetric] = useState<Metric>(admin ? "calls" : "cost");
  const [currency, setCurrency] = useState<Currency>("USD");
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState("");
  const fx = data.exchangeRate;
  async function syncRate() {
    if (syncing) return;
    setSyncing(true); setSyncError("");
    try { await onSyncRate(); }
    catch { setSyncError("Chưa đồng bộ được tỷ giá. Vui lòng thử lại sau."); }
    finally { setSyncing(false); }
  }
  const syncButton = (
    <button type="button" className="asset-button-secondary min-h-9 px-3 text-sm" onClick={syncRate} disabled={syncing} aria-busy={syncing}>
      {syncing ? "Đang đồng bộ…" : "Đồng bộ tỷ giá"}
    </button>
  );
  const costFigures = (
    <dl className="usage-cost-figures">
      <div>
        <dt>USD</dt>
        <dd>{data.costs.usd === null ? "Chưa có giá" : formatCost(data.costs.usd, "USD")}</dd>
        {data.costs.usd !== null && data.costs.unpricedCalls > 0 && <dd className="usage-cost-note">Chưa tính {data.costs.unpricedCalls.toLocaleString("vi-VN")} lượt thiếu đơn giá</dd>}
      </div>
      <div>
        <dt>VND</dt>
        <dd>{data.costs.vnd === null ? "Chưa quy đổi" : formatCost(data.costs.vnd, "VND")}</dd>
        {data.costs.unconvertedCalls > 0 && <dd className="usage-cost-note">Chưa tính {data.costs.unconvertedCalls.toLocaleString("vi-VN")} lượt thiếu quy đổi</dd>}
      </div>
    </dl>
  );
  const rateDetails = <>
    <div className="usage-cost-foot">
      <p>{fx ? <>1 USD = {Number(fx.usdToVnd).toLocaleString("vi-VN")} VND · <a href={fx.sourceUrl} target="_blank" rel="noreferrer" className="font-semibold text-ink lumi-text-action">Vietcombank</a>{fx.stale ? " · đã cũ" : ""}{" · "}<time dateTime={fx.fetchedAt}>cập nhật {new Date(fx.fetchedAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })}</time></> : "Chưa có tỷ giá"}</p>
      {syncButton}
    </div>
    {syncError && <p role="alert" className="mt-2 text-sm text-berry">{syncError}</p>}
    <details className="usage-cost-details">
      <summary className="cursor-pointer py-2 font-semibold text-ink">Thông tin chi phí</summary>
      <p>Ước tính theo giá token, chưa gồm thuế, phí khác hoặc ưu đãi. Tỷ giá mới áp dụng cho lượt chưa quy đổi và các lượt gọi tiếp theo.</p>
    </details>
  </>;
  const teacherCosts = <section aria-labelledby="usage-costs" className="rounded-lg border border-line bg-paper p-4 sm:p-5">
    <h2 id="usage-costs" className="usage-section-title">Chi phí ước tính</h2>
    <div className="mt-3">{costFigures}</div>
    {rateDetails}
  </section>;
  const trend = (
    <section aria-labelledby="usage-trend" className={admin ? "admin-report-primary" : "rounded-lg border border-line bg-paper p-4 sm:p-5"}>
      <div className={admin ? "admin-report-heading" : "flex flex-wrap items-end justify-between gap-3"}>
        <h2 id="usage-trend" className="usage-section-title">Xu hướng sử dụng AI</h2>
        <div className="flex flex-wrap gap-3">
          <label className="asset-label">Chỉ số<select className="asset-input mt-1 min-h-11" value={metric} onChange={event => setMetric(event.target.value as Metric)}><option value="cost">Chi phí ước tính</option><option value="tokens">Token</option><option value="calls">Lần gọi AI</option></select></label>
          {metric === "cost" && <label className="asset-label">Đơn vị<select className="asset-input mt-1 min-h-11" value={currency} onChange={event => setCurrency(event.target.value as Currency)}><option value="USD">USD</option><option value="VND">VND</option></select></label>}
        </div>
      </div>
      {data.daily.some(day => day.calls > 0) ? <DailyUsageChart daily={data.daily} metric={metric} currency={currency} admin={admin} /> : <p className="py-10 text-center text-sm text-ink-soft">Chưa có lần gọi AI trong khoảng thời gian đã chọn.</p>}
    </section>
  );
  return <>
    {admin ? (
      <div className="admin-report-layout">
        {trend}
        <section aria-labelledby="usage-costs" className="admin-report-side">
          <h2 id="usage-costs">Chi phí ước tính</h2>
          <div className="mt-3">{costFigures}</div>
          {rateDetails}
        </section>
      </div>
    ) : <>{teacherCosts}{trend}</>}
    <section aria-labelledby="usage-models" className="rounded-lg border border-line bg-paper p-4 sm:p-5">
      <h2 id="usage-models" className="usage-section-title">Sử dụng theo model</h2>
      <p className="mt-1 text-xs text-ink-soft">Tổng hợp toàn bộ khoảng ngày và tài khoản đang lọc. Mỗi lần thử lại được tính là một lần gọi.</p>
      {data.models.length ? <div className="mt-3 overflow-x-auto"><table className="w-full min-w-[700px] text-left text-sm">
        <thead><tr>{["Model", "Lần gọi", "Đầu vào", "Đầu ra", "Tỷ lệ lỗi", "Ước tính USD", "Ước tính VND"].map((name, index) => <th key={name} scope="col" className={`p-2 ${index ? "text-right" : ""}`}>{name}</th>)}</tr></thead>
        <tbody>{data.models.map(model => <tr key={model.model ?? "__unknown__"} className="border-t border-line">
          <th scope="row" className="p-2 font-medium"><button type="button" className="min-h-11 text-left hover:text-leaf" onClick={() => onModel(model.model ?? "__unknown__")}>{model.model ?? (admin ? "Không có thông tin model" : "Chưa ghi nhận model")}</button>{model.unknownCalls > 0 && <p className="text-xs font-normal text-ink-soft">{model.unknownCalls} lần chưa đủ token</p>}</th>
          <td className="p-2 text-right tabular-nums">{model.calls.toLocaleString("vi-VN")}</td><td className="p-2 text-right tabular-nums">{model.inputTokens.toLocaleString("vi-VN")}</td><td className="p-2 text-right tabular-nums">{model.outputTokens.toLocaleString("vi-VN")}</td>
          <td className="p-2 text-right tabular-nums">{(100 * model.failedCalls / Math.max(1, model.calls)).toLocaleString("vi-VN", { maximumFractionDigits: 1 })}%</td>
          <td className="p-2 text-right tabular-nums">{formatCost(model.costs.usd, "USD")}{model.costs.unpricedCalls > 0 && <p className="text-xs text-ink-soft">Thiếu {model.costs.unpricedCalls} lần gọi</p>}</td>
          <td className="p-2 text-right tabular-nums">{formatCost(model.costs.vnd, "VND")}{model.costs.unconvertedCalls > 0 && <p className="text-xs text-ink-soft">Thiếu {model.costs.unconvertedCalls} lần gọi</p>}</td>
        </tr>)}</tbody>
      </table></div> : <p className="py-6 text-sm text-ink-soft">Chưa có dữ liệu theo model.</p>}
    </section>
  </>;
}
