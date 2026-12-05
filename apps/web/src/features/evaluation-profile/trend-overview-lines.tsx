"use client";
import { useState } from "react";
import type { AssessmentTrendPoint } from "@lumikids/shared";

export interface OverviewLine {
  key: string;
  label: string;
  /** Plain-language name shown in the legend, e.g. "Số, đếm và đo lường". */
  description: string;
  value: (point: AssessmentTrendPoint) => { score: number | null } | null;
}

const palette = ["#1f5132", "#c8962e", "#3d6fa3", "#9a342a", "#7a4fa0", "#2f8a8a", "#8a6d3b", "#5b6b2f"];
const percent = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
const bands = [
  { from: 85, to: 100, label: "Mức 4", fill: "#edf6ef" },
  { from: 60, to: 85, label: "Mức 3", fill: "#f4f9f5" },
  { from: 40, to: 60, label: "Mức 2", fill: "#fdf9ee" },
  { from: 0, to: 40, label: "Mức 1", fill: "#fdf3f1" },
] as const;

function shortDay(day: string) {
  return `${day.slice(8, 10)}/${day.slice(5, 7)}`;
}

/**
 * One chart for the whole profile: the overall line plus any standard the viewer switches on.
 * Level bands behind the lines tell the reader what a height means; clicking a day selects it below.
 */
export function TrendOverviewLines({
  points,
  lines,
  selectedIndex,
  onSelectDay,
}: {
  points: readonly AssessmentTrendPoint[];
  lines: readonly OverviewLine[];
  selectedIndex: number | null;
  onSelectDay: (index: number) => void;
}) {
  const [visible, setVisible] = useState<Set<string>>(() => new Set(lines.slice(0, 1).map((line) => line.key)));
  const [hovered, setHovered] = useState<number | null>(null);
  if (points.length === 0 || lines.length === 0) return null;

  const last = Math.max(1, points.length - 1);
  const xAt = (index: number) => (points.length === 1 ? 500 : (index * 1000) / last);
  const yAt = (score: number) => 200 - (score / 100) * 200;
  const series = lines.map((line, index) => ({
    ...line,
    color: palette[index % palette.length],
    scores: points.map((point) => line.value(point)?.score ?? null),
  }));
  const shown = series.filter((line) => visible.has(line.key));
  const anyScore = series.some((line) => line.scores.some((score) => score !== null));
  if (!anyScore)
    return (
      <p role="status" className="rounded-xl border border-dashed border-line px-4 py-6 text-sm text-ink-soft">
        Chưa đủ dữ liệu để vẽ đường điểm. Cần có lượt chơi được chấm trong khoảng thời gian này.
      </p>
    );
  const focusIndex = hovered ?? selectedIndex;

  function toggle(key: string) {
    setVisible((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Chọn đường hiển thị trên biểu đồ">
        {series.map((line) => {
          const on = visible.has(line.key);
          return (
            <button
              key={line.key}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(line.key)}
              title={line.description}
              className={`inline-flex min-h-10 items-center gap-2 rounded-lg border px-3 py-1.5 text-left text-sm transition ${
                on ? "border-ink bg-paper font-semibold text-ink" : "border-line bg-paper text-ink-soft hover:border-leaf/60"
              }`}
            >
              <span
                aria-hidden="true"
                className="h-3 w-3 shrink-0 rounded-full"
                style={{ background: on ? line.color : "transparent", boxShadow: `inset 0 0 0 2px ${line.color}` }}
              />
              <span>{line.label}</span>
              {line.key !== "cdp" && <span className="hidden text-xs font-normal text-ink-soft sm:inline">{line.description}</span>}
            </button>
          );
        })}
      </div>

      <div className="relative pl-16">
        <div className="absolute inset-y-0 left-0 w-16 text-right text-xs text-ink-soft" aria-hidden="true">
          {bands.map((band) => (
            <span key={band.label} className="absolute right-2 -translate-y-1/2 whitespace-nowrap font-semibold text-ink" style={{ top: `${100 - (band.from + band.to) / 2}%` }}>
              {band.label}
            </span>
          ))}
        </div>
        <div className="relative">
          <svg viewBox="0 0 1000 200" preserveAspectRatio="none" className="h-64 w-full overflow-visible" role="img" aria-label="Biểu đồ mức đạt theo ngày">
            {bands.map((band) => (
              <rect key={band.label} x="0" y={yAt(band.to)} width="1000" height={yAt(band.from) - yAt(band.to)} fill={band.fill} />
            ))}
            {[40, 60, 85].map((score) => (
              <line key={score} x1="0" x2="1000" y1={yAt(score)} y2={yAt(score)} stroke="#c9d6cc" strokeDasharray="4 6" vectorEffect="non-scaling-stroke" />
            ))}
            {focusIndex !== null && points[focusIndex] && (
              <line x1={xAt(focusIndex)} x2={xAt(focusIndex)} y1="0" y2="200" stroke="#1f2a22" strokeOpacity="0.35" vectorEffect="non-scaling-stroke" />
            )}
            {shown.map((line) => {
              const segments: string[][] = [[]];
              line.scores.forEach((score, index) => {
                if (score === null) segments.push([]);
                else segments[segments.length - 1].push(`${xAt(index).toFixed(1)},${yAt(score).toFixed(1)}`);
              });
              return segments
                .filter((segment) => segment.length > 1)
                .map((segment, i) => (
                  <polyline
                    key={`${line.key}-${i}`}
                    points={segment.join(" ")}
                    fill="none"
                    stroke={line.color}
                    strokeWidth={line.key === "cdp" ? 3 : 2}
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                ));
            })}
            {shown.flatMap((line) =>
              line.scores.map((score, index) =>
                score === null ? null : (
                  <circle
                    key={`${line.key}-dot-${index}`}
                    cx={xAt(index)}
                    cy={yAt(score)}
                    r={index === focusIndex ? 5 : 3}
                    fill={line.color}
                    stroke="#fff"
                    strokeWidth="1"
                    vectorEffect="non-scaling-stroke"
                  />
                ),
              ),
            )}
          </svg>
          <div className="absolute inset-0 flex">
            {points.map((point, index) => (
              <button
                key={point.day}
                type="button"
                aria-label={`${shortDay(point.day)}: xem chi tiết ngày này`}
                aria-pressed={selectedIndex === index}
                onMouseEnter={() => setHovered(index)}
                onMouseLeave={() => setHovered(null)}
                onFocus={() => setHovered(index)}
                onBlur={() => setHovered(null)}
                onClick={() => onSelectDay(index)}
                className="h-full min-w-0 flex-1 cursor-pointer bg-transparent outline-none focus-visible:bg-ink/5"
              />
            ))}
          </div>
          {hovered !== null && points[hovered] && (
            <div
              className="pointer-events-none absolute top-0 z-10 w-max max-w-[260px] -translate-x-1/2 rounded-lg bg-ink px-3 py-2 text-xs text-paper shadow-lg"
              style={{ left: `${(hovered / last) * 100}%` }}
            >
              <p className="font-semibold">{shortDay(points[hovered].day)}</p>
              <ul className="mt-1 space-y-0.5">
                {shown.map((line) => {
                  const score = line.scores[hovered];
                  return (
                    <li key={line.key}>
                      {line.label}: {score === null ? "không chơi" : `${percent.format(score)}%`}
                    </li>
                  );
                })}
                {shown.length === 0 && <li>Chưa bật đường nào.</li>}
              </ul>
            </div>
          )}
          <div className="mt-2 flex justify-between text-xs text-ink-soft" aria-hidden="true">
            <span>{shortDay(points[0].day)}</span>
            <span>{shortDay(points[points.length - 1].day)}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-soft">
        <span>Nền xanh càng cao là mức càng cao (Mức 1 thấp nhất, Mức 4 cao nhất).</span>
        <span>Đoạn đứt: ngày không có lượt chơi của đường đó.</span>
        <span>Bấm vào một ngày để xem chi tiết bên dưới.</span>
      </div>
    </div>
  );
}
