"use client";
import { useId, useState } from "react";
import { assessmentCriterionLabels } from "@lumikids/shared";
import type { AssessmentTrendPoint, AssessmentTrendResponse, CriterionLevel } from "@lumikids/shared";

type SeriesValue = { score: number | null; level: CriterionLevel } | null;
type Series = { key: string; label: string; value: (point: AssessmentTrendPoint) => SeriesValue };

const percent = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
const levelText = (level: CriterionLevel) => (level === "LEVEL_0" ? "Chưa đủ dữ liệu" : `Mức ${level.replace("LEVEL_", "")}`);
const shortDay = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;
const fullDay = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;

/** LEVEL cutoffs and soft background bands (mục 6.3.1). */
const cutoffs = [
  { score: 40, label: "Mức 2" },
  { score: 60, label: "Mức 3" },
  { score: 85, label: "Mức 4" },
] as const;

const levelBands = [
  { from: 85, to: 100, label: "Mức 4", fill: "#edf6ef", text: "#2e5c3e" },
  { from: 60, to: 85, label: "Mức 3", fill: "#f4f9f5", text: "#3d6b4c" },
  { from: 40, to: 60, label: "Mức 2", fill: "#fdf9ee", text: "#8a6d1f" },
  { from: 0, to: 40, label: "Mức 1", fill: "#fdf3f1", text: "#9f3d33" },
] as const;

function levelBadgeClass(level: CriterionLevel): string {
  switch (level) {
    case "LEVEL_4":
      return "bg-[#e3f2e7] text-[#1f5132]";
    case "LEVEL_3":
      return "bg-[#edf6ef] text-[#2e5c3e]";
    case "LEVEL_2":
      return "bg-[#fbf2d8] text-[#7c5d14]";
    case "LEVEL_1":
      return "bg-[#fbe8e5] text-[#9a342a]";
    default:
      return "bg-cream text-ink-soft";
  }
}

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

function seriesStats(series: Series, points: readonly AssessmentTrendPoint[]) {
  const scored: { index: number; day: string; score: number; level: CriterionLevel }[] = [];
  points.forEach((point, index) => {
    const val = series.value(point);
    if (val?.score != null) scored.push({ index, day: point.day, score: val.score, level: val.level });
  });
  const first = scored[0] ?? null;
  const latest = scored.at(-1) ?? null;
  const delta = first && latest && scored.length >= 2 ? latest.score - first.score : null;
  return { scored, first, latest, delta };
}

/** Picks Tổng (CDP) when it has data; otherwise the first standard or criterion that already has a score. */
export function pickDefaultTrendKey(series: readonly Series[], points: readonly AssessmentTrendPoint[]): string {
  const firstScored = series.find((item) => points.some((point) => item.value(point)?.score != null));
  return firstScored?.key ?? series[0]?.key ?? "cdp";
}

function seriesFullLabel(series: Series): string {
  if (series.key.startsWith("c")) {
    const label = assessmentCriterionLabels[series.key.slice(1)];
    if (label) return `${series.label} – ${label}`;
  }
  return series.label;
}

const W = 680;
const H = 256;
const PAD = { left: 44, right: 56, top: 18, bottom: 44 };
const PLOT_BOTTOM = H - PAD.bottom;

/**
 * FR-4.1 AC-03: score 0–100 with clear LEVEL bands, gap where evidence is insufficient,
 * activity ticks separated below the baseline (never drawn as 0%), hover/click tooltip and table.
 */
function TrendChart({
  points,
  series,
  firstScoredAlternative,
  onSelectSeries,
}: {
  points: AssessmentTrendPoint[];
  series: Series;
  firstScoredAlternative: Series | null;
  onSelectSeries: (key: string) => void;
}) {
  const gradientId = useId();
  const [active, setActive] = useState<number | null>(null);
  const times = points.map((point) => Date.parse(`${point.day}T00:00:00Z`));
  const firstTime = times[0];
  const span = Math.max(times[times.length - 1] - firstTime, 1);
  const plotWidth = W - PAD.left - PAD.right;
  const plotHeight = PLOT_BOTTOM - PAD.top;

  const x = (index: number) =>
    points.length === 1 ? PAD.left + plotWidth / 2 : PAD.left + ((times[index] - firstTime) / span) * plotWidth;
  const y = (score: number) => PAD.top + (1 - score / 100) * plotHeight;

  const values = points.map((point) => series.value(point));
  const scoredIndices = values.flatMap((val, index) => (val?.score != null ? [index] : []));
  const hasAnyScore = scoredIndices.length > 0;
  const latestScoredIndex = scoredIndices.at(-1) ?? null;

  // Build line & area segments joining only consecutive scored days; insufficient days leave a clear gap.
  const lineSegments: string[] = [];
  const areaSegments: string[] = [];
  let linePath = "";
  let segStartX = 0;
  let segLastX = 0;
  let segPoints = 0;

  const flushSegment = () => {
    if (!linePath) return;
    lineSegments.push(linePath);
    if (segPoints >= 2) {
      areaSegments.push(`${linePath}L${segLastX.toFixed(1)},${PLOT_BOTTOM.toFixed(1)}L${segStartX.toFixed(1)},${PLOT_BOTTOM.toFixed(1)}Z`);
    }
    linePath = "";
    segPoints = 0;
  };

  values.forEach((value, index) => {
    if (value?.score == null) {
      flushSegment();
      return;
    }
    const px = x(index);
    const py = y(value.score);
    if (!linePath) {
      segStartX = px;
      linePath = `M${px.toFixed(1)},${py.toFixed(1)}`;
    } else {
      linePath += `L${px.toFixed(1)},${py.toFixed(1)}`;
    }
    segLastX = px;
    segPoints += 1;
  });
  flushSegment();

  // Pick up to 6 evenly spaced date labels so X-axis ticks never collide.
  const xLabelIndices = new Set<number>();
  if (points.length <= 6) {
    points.forEach((_, idx) => xLabelIndices.add(idx));
  } else {
    const steps = 5;
    for (let s = 0; s <= steps; s++) {
      xLabelIndices.add(Math.round((s / steps) * (points.length - 1)));
    }
  }

  const tip = active === null ? null : { point: points[active], value: values[active], left: (x(active) / W) * 100 };
  const totalSessions = points.reduce((sum, p) => sum + p.sessionCount, 0);

  return (
    <div className="relative rounded-2xl border border-line bg-paper p-3 sm:p-4">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="h-auto w-full select-none"
        role="img"
        aria-label={`${series.label} theo ngày`}
        onMouseLeave={() => setActive(null)}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-leaf)" stopOpacity={0.18} />
            <stop offset="100%" stopColor="var(--color-leaf)" stopOpacity={0.01} />
          </linearGradient>
        </defs>

        {/* Soft horizontal level bands with right-edge Mức 1–4 labels */}
        {levelBands.map((band) => {
          const top = y(band.to);
          const height = y(band.from) - top;
          return (
            <g key={band.label}>
              <rect x={PAD.left} y={top} width={plotWidth} height={height} fill={band.fill} />
              <text
                x={W - PAD.right + 8}
                y={top + height / 2 + 4}
                fontSize="10.5"
                fontWeight="600"
                fill={band.text}
                opacity={0.85}
              >
                {band.label}
              </text>
            </g>
          );
        })}

        {/* Top & bottom plot borders */}
        {[0, 100].map((score) => (
          <line key={score} x1={PAD.left} x2={W - PAD.right} y1={y(score)} y2={y(score)} stroke="var(--color-line)" />
        ))}

        {/* Cutoff dashed lines (40%, 60%, 85%) */}
        {cutoffs.map((cutoff) => (
          <g key={cutoff.score}>
            <line
              x1={PAD.left}
              x2={W - PAD.right}
              y1={y(cutoff.score)}
              y2={y(cutoff.score)}
              stroke="var(--color-line)"
              strokeDasharray="4 4"
            />
            <text x={PAD.left - 8} y={y(cutoff.score) + 3.5} textAnchor="end" fontSize="11" fill="var(--color-ink-soft)">
              {cutoff.score}%
            </text>
          </g>
        ))}
        <text x={PAD.left - 8} y={y(100) + 3.5} textAnchor="end" fontSize="11" fill="var(--color-ink-soft)">
          100%
        </text>
        <text x={PAD.left - 8} y={y(0) + 3.5} textAnchor="end" fontSize="11" fill="var(--color-ink-soft)">
          0
        </text>

        {/* Soft area fills & main trend line */}
        {areaSegments.map((d) => (
          <path key={d} d={d} fill={`url(#${gradientId})`} />
        ))}
        {lineSegments.map((d) => (
          <path
            key={d}
            d={d}
            fill="none"
            stroke="var(--color-leaf)"
            strokeWidth={2.5}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}

        {/* Active vertical guide */}
        {active !== null && (
          <line
            x1={x(active)}
            x2={x(active)}
            y1={PAD.top}
            y2={PLOT_BOTTOM}
            stroke="var(--color-leaf)"
            strokeOpacity={0.35}
            strokeDasharray="3 3"
          />
        )}

        {/* Data markers: scored dots on the curve; insufficient days as subtle ticks BELOW the baseline */}
        {values.map((value, index) => {
          const px = x(index);
          const scored = value?.score != null;
          const isActive = active === index;
          return (
            <g key={points[index].day}>
              {scored ? (
                <circle
                  cx={px}
                  cy={y(value.score as number)}
                  r={isActive ? 6 : 4}
                  fill="var(--color-leaf)"
                  stroke="var(--color-paper)"
                  strokeWidth={2}
                />
              ) : (
                <rect
                  x={px - 1.5}
                  y={PLOT_BOTTOM + 4}
                  width={3}
                  height={isActive ? 9 : 6}
                  rx={1.5}
                  fill="var(--color-ink-soft)"
                  opacity={isActive ? 0.9 : 0.45}
                />
              )}
              <rect
                x={px - 10}
                y={PAD.top}
                width={20}
                height={PLOT_BOTTOM - PAD.top + 14}
                fill="transparent"
                className="cursor-pointer"
                tabIndex={0}
                aria-label={`${shortDay(points[index].day)}: ${scored ? `${percent.format(value.score as number)}%, ` : ""}${value ? levelText(value.level) : "chưa có"}`}
                onMouseEnter={() => setActive(index)}
                onClick={() => setActive(index)}
                onFocus={() => setActive(index)}
                onBlur={() => setActive(null)}
              />
            </g>
          );
        })}

        {/* Latest scored value badge right on the chart */}
        {latestScoredIndex !== null && active === null && (() => {
          const latestVal = values[latestScoredIndex]!;
          const px = x(latestScoredIndex);
          const py = y(latestVal.score as number);
          const label = `${percent.format(latestVal.score as number)}%`;
          const boxW = Math.max(38, label.length * 7 + 12);
          const boxX = Math.min(Math.max(px - boxW / 2, PAD.left + 2), W - PAD.right - boxW - 2);
          const boxY = py < PAD.top + 26 ? py + 10 : py - 25;
          return (
            <g className="pointer-events-none">
              <rect x={boxX} y={boxY} width={boxW} height={18} rx={9} fill="var(--color-leaf)" />
              <text
                x={boxX + boxW / 2}
                y={boxY + 12.5}
                textAnchor="middle"
                fontSize="10.5"
                fontWeight="700"
                fill="var(--color-paper)"
              >
                {label}
              </text>
            </g>
          );
        })()}

        {/* Date labels along the bottom */}
        {points.map((point, index) =>
          xLabelIndices.has(index) ? (
            <text
              key={point.day}
              x={x(index)}
              y={H - 10}
              textAnchor="middle"
              fontSize="11"
              fill="var(--color-ink-soft)"
            >
              {shortDay(point.day)}
            </text>
          ) : null,
        )}
      </svg>

      {/* Clear explanation overlay when the chosen series has no scored days yet */}
      {!hasAnyScore && (
        <div className="pointer-events-auto absolute inset-x-6 top-1/2 -translate-y-1/2 rounded-xl border border-line bg-paper/95 px-4 py-3 text-center shadow-sm sm:inset-x-16">
          <p className="text-sm font-semibold text-ink">
            {series.label} chưa đủ dữ liệu để vẽ đường điểm
          </p>
          <p className="mt-1 text-xs leading-5 text-ink-soft">
            Bé đã hoạt động <strong>{points.length} ngày</strong> ({totalSessions} lượt) — các vạch nhỏ dưới trục biểu thị ngày bé có chơi (không phải 0%).
            {series.key === "cdp" ? " Điểm tổng cần đủ bằng chứng ở tất cả các chuẩn trong phạm vi." : " Cần đủ 3 lượt, 2 ngày khác nhau, 2 trò khác nhau và 15 nhiệm vụ trong 30 ngày."}
          </p>
          {firstScoredAlternative && (
            <button
              type="button"
              onClick={() => onSelectSeries(firstScoredAlternative.key)}
              className="mt-2.5 inline-flex min-h-9 items-center rounded-full bg-leaf px-3.5 py-1.5 text-xs font-semibold text-paper hover:opacity-90"
            >
              Xem ngay {firstScoredAlternative.label} (đã có điểm)
            </button>
          )}
        </div>
      )}

      {/* Interactive hover/click tooltip */}
      {tip && (
        <div
          role="status"
          className="pointer-events-none absolute top-2 z-10 -translate-x-1/2 whitespace-nowrap rounded-xl border border-line bg-paper px-3 py-2 text-xs text-ink shadow-md"
          style={{ left: `${Math.min(Math.max(tip.left, 16), 84)}%` }}
        >
          <p className="font-semibold text-ink">
            {fullDay(tip.point.day)} · {series.label}
          </p>
          <p className="mt-0.5 flex items-center gap-1.5">
            {tip.value?.score != null && (
              <span className="font-bold text-leaf tabular-nums">
                {percent.format(tip.value.score)}%
              </span>
            )}
            <span className={`rounded-full px-1.5 py-0.5 text-[11px] font-medium ${levelBadgeClass(tip.value?.level ?? "LEVEL_0")}`}>
              {tip.value ? levelText(tip.value.level) : "Chưa có"}
            </span>
          </p>
          <p className="mt-0.5 text-ink-soft">{tip.point.sessionCount} lượt chơi trong ngày</p>
        </div>
      )}

      {/* Compact visual legend */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line/60 pt-2.5 text-[11px] text-ink-soft">
        <div className="flex flex-wrap items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-leaf" aria-hidden="true" />
            Điểm tính đến cuối ngày
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-1 rounded-full bg-ink-soft/50" aria-hidden="true" />
            Ngày có chơi (chưa đủ dữ liệu, không phải 0%)
          </span>
        </div>
        <span>Rê chuột hoặc chạm vào biểu đồ để xem từng ngày</span>
      </div>
    </div>
  );
}

/** The profile over time (FR-4.1 AC-03), for the newest age group with play. */
export function AssessmentTrend({ data }: { data: AssessmentTrendResponse }) {
  const trends = data.trends.filter((trend) => trend.points.length > 0);
  const [ageGroup, setAgeGroup] = useState(trends.at(-1)?.ageGroup ?? null);
  const points = trends.find((trend) => trend.ageGroup === ageGroup)?.points ?? [];
  const series = trendSeries(points);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const defaultKey = pickDefaultTrendKey(series, points);
  const chosen = series.find((item) => item.key === (selectedKey ?? defaultKey)) ?? series[0];

  if (!trends.length || !chosen)
    return <p role="status" className="text-sm text-ink-soft">Chưa có lượt chơi trong {data.horizonDays} ngày qua để vẽ xu hướng.</p>;

  const statsMap = new Map(series.map((item) => [item.key, seriesStats(item, points)]));
  const chosenStats = statsMap.get(chosen.key)!;
  const scoredSeries = series.filter((item) => (statsMap.get(item.key)?.scored.length ?? 0) > 0);
  const firstScoredAlternative = scoredSeries.find((item) => item.key !== chosen.key) ?? null;

  const totalSessions = points.reduce((sum, point) => sum + point.sessionCount, 0);
  const profileSeries = series.filter((item) => item.key === "cdp");
  const skillSeries = series.filter((item) => item.key.startsWith("s"));
  const criterionSeries = series.filter((item) => item.key.startsWith("c"));

  const deltaLabel =
    chosenStats.delta === null
      ? chosenStats.scored.length === 1
        ? "Mới có 1 mốc điểm"
        : "Chưa đủ mốc so sánh"
      : Math.abs(chosenStats.delta) < 0.5
        ? "→ Ổn định"
        : chosenStats.delta > 0
          ? `↗ +${percent.format(chosenStats.delta)}%`
          : `↘ ${percent.format(chosenStats.delta)}%`;

  const deltaColor =
    chosenStats.delta === null || Math.abs(chosenStats.delta) < 0.5
      ? "text-ink-soft"
      : chosenStats.delta > 0
        ? "text-[#1f5132]"
        : "text-[#9a342a]";

  return (
    <section aria-label="Xu hướng theo thời gian" className="space-y-4">
      {/* Controls row: Age group + grouped series selector */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap items-end gap-3">
          {trends.length > 1 && (
            <label className="text-xs font-semibold text-ink-soft">
              Nhóm tuổi
              <select
                className="asset-input mt-1 min-h-10 py-1.5 text-sm"
                value={ageGroup ?? ""}
                onChange={(event) => {
                  setAgeGroup(event.target.value as typeof ageGroup);
                  setSelectedKey(null);
                }}
              >
                {trends.map((trend) => (
                  <option key={trend.ageGroup} value={trend.ageGroup}>
                    {trend.ageGroup.replace("-", "–")} tuổi
                  </option>
                ))}
              </select>
            </label>
          )}
          <label className="min-w-[16rem] text-xs font-semibold text-ink-soft">
            Đang xem xu hướng của
            <select
              className="asset-input mt-1 min-h-10 py-1.5 text-sm"
              value={chosen.key}
              onChange={(event) => setSelectedKey(event.target.value)}
            >
              <optgroup label="Tổng quan hồ sơ">
                {profileSeries.map((item) => {
                  const st = statsMap.get(item.key);
                  return (
                    <option key={item.key} value={item.key}>
                      {item.label} {st?.latest ? `· ${percent.format(st.latest.score)}%` : "· Chưa đủ dữ liệu"}
                    </option>
                  );
                })}
              </optgroup>
              {skillSeries.length > 0 && (
                <optgroup label="Theo Chuẩn">
                  {skillSeries.map((item) => {
                    const st = statsMap.get(item.key);
                    return (
                      <option key={item.key} value={item.key}>
                        {item.label} {st?.latest ? `· ${percent.format(st.latest.score)}%` : "· Chưa đủ dữ liệu"}
                      </option>
                    );
                  })}
                </optgroup>
              )}
              {criterionSeries.length > 0 && (
                <optgroup label="Theo Chỉ số">
                  {criterionSeries.map((item) => {
                    const st = statsMap.get(item.key);
                    return (
                      <option key={item.key} value={item.key}>
                        {seriesFullLabel(item)} {st?.latest ? `· ${percent.format(st.latest.score)}%` : "· Chưa đủ dữ liệu"}
                      </option>
                    );
                  })}
                </optgroup>
              )}
            </select>
          </label>
        </div>

        <span className="rounded-full bg-cream px-3 py-1 text-xs text-ink-soft">
          Nguồn: {data.contexts.includes("HOME") ? "ở lớp và ở nhà" : "chỉ lượt ở lớp"}
        </span>
      </div>

      {/* Quick-pick pills for series that already have trend scores */}
      {scoredSeries.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Chuyển nhanh mục đã có điểm">
          <span className="mr-1 text-xs text-ink-soft">Đã có điểm:</span>
          {scoredSeries.map((item) => {
            const active = item.key === chosen.key;
            const latest = statsMap.get(item.key)?.latest;
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={active}
                onClick={() => setSelectedKey(item.key)}
                className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? "border-leaf bg-leaf text-paper"
                    : "border-line bg-paper text-ink hover:border-leaf/60"
                }`}
              >
                {item.label}
                {latest && (
                  <span className={`ml-1 tabular-nums ${active ? "text-paper/90" : "text-ink-soft"}`}>
                    {percent.format(latest.score)}%
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* 3-card summary strip so readers understand the chart at a glance */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-cream/40 px-3.5 py-2.5">
          <p className="text-[11px] font-medium text-ink-soft">Mức gần nhất ({chosen.label})</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            {chosenStats.latest ? (
              <>
                <span className="text-lg font-bold text-ink tabular-nums">
                  {percent.format(chosenStats.latest.score)}%
                </span>
                <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${levelBadgeClass(chosenStats.latest.level)}`}>
                  {levelText(chosenStats.latest.level)}
                </span>
              </>
            ) : (
              <span className="text-sm font-semibold text-ink-soft">Chưa đủ dữ liệu</span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-line bg-cream/40 px-3.5 py-2.5">
          <p className="text-[11px] font-medium text-ink-soft">Thay đổi trong kỳ</p>
          <p className={`mt-1 text-base font-bold tabular-nums ${deltaColor}`}>{deltaLabel}</p>
          {chosenStats.first && chosenStats.latest && chosenStats.scored.length >= 2 && (
            <p className="text-[11px] text-ink-soft">
              {shortDay(chosenStats.first.day)} → {shortDay(chosenStats.latest.day)}
            </p>
          )}
        </div>

        <div className="rounded-xl border border-line bg-cream/40 px-3.5 py-2.5">
          <p className="text-[11px] font-medium text-ink-soft">Hoạt động ghi nhận</p>
          <p className="mt-1 text-base font-bold text-ink tabular-nums">
            {points.length} ngày · {totalSessions} lượt
          </p>
          <p className="text-[11px] text-ink-soft">
            {chosenStats.scored.length > 0
              ? `${chosenStats.scored.length}/${points.length} ngày có điểm`
              : "Đang tích lũy bằng chứng"}
          </p>
        </div>
      </div>

      <TrendChart
        points={points}
        series={chosen}
        firstScoredAlternative={firstScoredAlternative}
        onSelectSeries={setSelectedKey}
      />

      <details className="rounded-xl border border-line bg-paper px-3.5 py-2 text-sm">
        <summary className="min-h-10 cursor-pointer py-1 font-semibold text-leaf">
          Xem bảng số liệu chi tiết ({points.length} ngày)
        </summary>
        <div className="mt-2 max-h-72 overflow-y-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{chosen.label} theo ngày</caption>
            <thead className="sticky top-0 border-b border-line bg-paper text-xs text-ink-soft">
              <tr>
                <th className="py-1.5 pr-3">Ngày</th>
                <th className="py-1.5 pr-3">Điểm</th>
                <th className="py-1.5 pr-3">Mức</th>
                <th className="py-1.5">Lượt chơi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {[...points].reverse().map((point) => {
                const value = chosen.value(point);
                return (
                  <tr key={point.day}>
                    <td className="py-1.5 pr-3 tabular-nums">{fullDay(point.day)}</td>
                    <td className="py-1.5 pr-3 font-medium tabular-nums">
                      {value?.score != null ? `${percent.format(value.score)}%` : "—"}
                    </td>
                    <td className="py-1.5 pr-3">
                      {value ? (
                        <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${levelBadgeClass(value.level)}`}>
                          {levelText(value.level)}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-1.5 tabular-nums">{point.sessionCount}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
