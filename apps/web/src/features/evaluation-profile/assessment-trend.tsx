"use client";
import { useState } from "react";
import { assessmentCriterionLabels } from "@lumikids/shared";
import type { AssessmentTrendPoint, AssessmentTrendResponse, CriterionLevel } from "@lumikids/shared";

type Series = { key: string; label: string; value: (point: AssessmentTrendPoint) => { score: number | null; level: CriterionLevel } | null };

const percent = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
const levelText = (level: CriterionLevel) => (level === "LEVEL_0" ? "Chưa đủ dữ liệu" : `Mức ${level.replace("LEVEL_", "")}`);
const shortDay = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;
/** LEVEL cutoffs (mục 6.3.1), drawn as recessive reference lines. */
const cutoffs = [
  { score: 40, label: "Mức 2" },
  { score: 60, label: "Mức 3" },
  { score: 85, label: "Mức 4" },
];

/** Profile, standards and criteria that appear in the trend, in curriculum order. */
export function trendSeries(points: readonly AssessmentTrendPoint[]): Series[] {
  const skills = [...new Set(points.flatMap((point) => point.skills.map((row) => row.skillCode)))].sort();
  const criteria = [...new Set(points.flatMap((point) => point.criteria.map((row) => row.criterionCode)))]
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  return [
    { key: "cdp", label: "Tổng (CDP)", value: (point) => ({ score: point.profile.scoreCDP, level: point.profile.level }) },
    ...skills.map((code): Series => ({
      key: `s${code}`,
      label: `Chuẩn ${code}`,
      value: (point) => {
        const row = point.skills.find((item) => item.skillCode === code);
        return row ? { score: row.scoreSS, level: row.level } : null;
      },
    })),
    ...criteria.map((code): Series => ({
      key: `c${code}`,
      label: `Chỉ số ${code}`,
      value: (point) => {
        const row = point.criteria.find((item) => item.criterionCode === code);
        return row ? { score: row.scoreCS, level: row.level } : null;
      },
    })),
  ];
}

const W = 640;
const H = 220;
const PAD = { left: 40, right: 16, top: 12, bottom: 28 };

/**
 * FR-4.1 AC-03: one series at a time (single hue, no legend; the picker names it), score 0–100 with
 * the LEVEL cutoffs, a gap where the evidence was not enough, hover/focus tooltips and a table view.
 */
function TrendChart({ points, series }: { points: AssessmentTrendPoint[]; series: Series }) {
  const [active, setActive] = useState<number | null>(null);
  const times = points.map((point) => Date.parse(`${point.day}T00:00:00Z`));
  const first = times[0];
  const span = Math.max(times[times.length - 1] - first, 1);
  const x = (index: number) =>
    points.length === 1 ? (PAD.left + W - PAD.right) / 2 : PAD.left + ((times[index] - first) / span) * (W - PAD.left - PAD.right);
  const y = (score: number) => PAD.top + (1 - score / 100) * (H - PAD.top - PAD.bottom);
  const values = points.map((point) => series.value(point));
  // A line only joins consecutive days that both had a score; LEVEL_0 days leave a gap.
  const segments: string[] = [];
  let path = "";
  values.forEach((value, index) => {
    if (value?.score == null) {
      if (path) segments.push(path);
      path = "";
      return;
    }
    path += `${path ? "L" : "M"}${x(index).toFixed(1)},${y(value.score).toFixed(1)}`;
  });
  if (path) segments.push(path);
  const tip = active === null ? null : { point: points[active], value: values[active], left: (x(active) / W) * 100 };
  const labelEvery = Math.max(1, Math.ceil(points.length / 6));

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${series.label} theo ngày`} onMouseLeave={() => setActive(null)}>
        {[0, 100].map((score) => (
          <line key={score} x1={PAD.left} x2={W - PAD.right} y1={y(score)} y2={y(score)} stroke="var(--color-line)" />
        ))}
        {cutoffs.map((cutoff) => (
          <g key={cutoff.score}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(cutoff.score)} y2={y(cutoff.score)} stroke="var(--color-line)" strokeDasharray="3 4" />
            <text x={PAD.left - 6} y={y(cutoff.score) + 4} textAnchor="end" fontSize="11" fill="var(--color-ink-soft)">{cutoff.score}%</text>
          </g>
        ))}
        <text x={PAD.left - 6} y={y(100) + 4} textAnchor="end" fontSize="11" fill="var(--color-ink-soft)">100%</text>
        <text x={PAD.left - 6} y={y(0) + 4} textAnchor="end" fontSize="11" fill="var(--color-ink-soft)">0</text>
        {points.map((point, index) =>
          index % labelEvery === 0 || index === points.length - 1 ? (
            <text key={point.day} x={x(index)} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--color-ink-soft)">{shortDay(point.day)}</text>
          ) : null,
        )}
        {segments.map((d) => (
          <path key={d} d={d} fill="none" stroke="var(--color-leaf)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {active !== null && <line x1={x(active)} x2={x(active)} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--color-ink-soft)" strokeOpacity={0.4} />}
        {values.map((value, index) => {
          const scored = value?.score != null;
          const cy = scored ? y(value.score as number) : y(0);
          return (
            <g key={points[index].day}>
              {/* Insufficient days sit on the baseline as hollow markers, never as a 0% score. */}
              <circle cx={x(index)} cy={cy} r={4.5} fill={scored ? "var(--color-leaf)" : "var(--color-paper)"} stroke={scored ? "var(--color-paper)" : "var(--color-ink-soft)"} strokeWidth={scored ? 2 : 1.5} />
              <rect
                x={x(index) - 12}
                y={PAD.top}
                width={24}
                height={H - PAD.top - PAD.bottom}
                fill="transparent"
                tabIndex={0}
                aria-label={`${shortDay(points[index].day)}: ${scored ? `${percent.format(value.score as number)}%, ` : ""}${value ? levelText(value.level) : "chưa có"}`}
                onMouseEnter={() => setActive(index)}
                onFocus={() => setActive(index)}
                onBlur={() => setActive(null)}
              />
            </g>
          );
        })}
      </svg>
      {tip && (
        <div
          role="status"
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 whitespace-nowrap rounded-lg border border-line bg-paper px-3 py-2 text-xs text-ink shadow-sm"
          style={{ left: `${Math.min(Math.max(tip.left, 12), 88)}%` }}
        >
          <p className="font-semibold">{shortDay(tip.point.day)} · {series.label}</p>
          <p>{tip.value?.score != null ? `${percent.format(tip.value.score)}% · ` : ""}{tip.value ? levelText(tip.value.level) : "Chưa có"}</p>
          <p className="text-ink-soft">{tip.point.sessionCount} lượt chơi trong ngày</p>
        </div>
      )}
    </div>
  );
}

/** The profile over time (FR-4.1 AC-03), for the newest age group with play. */
export function AssessmentTrend({ data }: { data: AssessmentTrendResponse }) {
  const trends = data.trends.filter((trend) => trend.points.length > 0);
  const [ageGroup, setAgeGroup] = useState(trends.at(-1)?.ageGroup ?? null);
  const points = trends.find((trend) => trend.ageGroup === ageGroup)?.points ?? [];
  const series = trendSeries(points);
  const [key, setKey] = useState("cdp");
  const chosen = series.find((item) => item.key === key) ?? series[0];

  if (!trends.length || !chosen)
    return <p role="status" className="text-sm text-ink-soft">Chưa có lượt chơi trong {data.horizonDays} ngày qua để vẽ xu hướng.</p>;
  return (
    <section aria-label="Xu hướng theo thời gian" className="space-y-3">
      <div className="flex flex-wrap items-end gap-3">
        {trends.length > 1 && (
          <label className="text-xs font-semibold text-ink-soft">
            Nhóm tuổi
            <select className="asset-input mt-1" value={ageGroup ?? ""} onChange={(event) => setAgeGroup(event.target.value as typeof ageGroup)}>
              {trends.map((trend) => <option key={trend.ageGroup} value={trend.ageGroup}>{trend.ageGroup.replace("-", "–")} tuổi</option>)}
            </select>
          </label>
        )}
        <label className="text-xs font-semibold text-ink-soft">
          Hiển thị
          <select className="asset-input mt-1" value={chosen.key} onChange={(event) => setKey(event.target.value)}>
            {series.map((item) => (
              <option key={item.key} value={item.key}>
                {item.label}{item.key.startsWith("c") && assessmentCriterionLabels[item.key.slice(1)] ? ` – ${assessmentCriterionLabels[item.key.slice(1)]}` : ""}
              </option>
            ))}
          </select>
        </label>
      </div>
      <TrendChart points={points} series={chosen} />
      <p className="text-xs leading-5 text-ink-soft">
        Mỗi điểm là kết quả tính đến cuối ngày có lượt chơi ({data.contexts.includes("HOME") ? "ở lớp và ở nhà" : "chỉ lượt ở lớp"}), cùng quy tắc với hồ sơ.
        Chấm rỗng ở đáy là ngày chưa đủ dữ liệu, không phải 0%. Đường đứt là ngưỡng các mức.
      </p>
      <details className="text-sm">
        <summary className="min-h-11 cursor-pointer font-semibold text-leaf">Xem bảng số liệu</summary>
        <table className="mt-2 w-full text-left text-sm">
          <caption className="sr-only">{chosen.label} theo ngày</caption>
          <thead className="border-b border-line text-xs text-ink-soft">
            <tr><th className="py-1 pr-3">Ngày</th><th className="py-1 pr-3">Điểm</th><th className="py-1 pr-3">Mức</th><th className="py-1">Lượt chơi</th></tr>
          </thead>
          <tbody className="divide-y divide-line">
            {points.map((point) => {
              const value = chosen.value(point);
              return (
                <tr key={point.day}>
                  <td className="py-1 pr-3 tabular-nums">{shortDay(point.day)}</td>
                  <td className="py-1 pr-3 tabular-nums">{value?.score != null ? `${percent.format(value.score)}%` : "—"}</td>
                  <td className="py-1 pr-3">{value ? levelText(value.level) : "—"}</td>
                  <td className="py-1 tabular-nums">{point.sessionCount}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </details>
    </section>
  );
}
