"use client";
import { useState } from "react";
import { activeCurriculumSkills, assessmentCriterionLabels } from "@lumikids/shared";
import { TrendOverviewLines } from "./trend-overview-lines";
import type {
  AssessmentTrendPoint,
  AssessmentTrendResponse,
  AssessmentTrendSession,
  CriterionLevel,
} from "@lumikids/shared";

type SeriesValue = { score: number | null; level: CriterionLevel } | null;
type Series = {
  key: string;
  label: string;
  shortLabel: string;
  criterionCodes: readonly string[] | null;
  value: (point: AssessmentTrendPoint) => SeriesValue;
};

export interface SeriesDayPoint {
  point: AssessmentTrendPoint;
  value: SeriesValue;
  /** Sessions belonging ONLY to the selected series on this day (null when payload has no session details). */
  sessions: AssessmentTrendSession[] | null;
  /** Number of plays for the selected series on this day (falls back to total day count if sessions omitted). */
  playCount: number;
  /** Average score of this day's plays for the selected series, if any scored plays exist. */
  dayAverage: number | null;
}

const percent = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
const levelText = (level: CriterionLevel) =>
  level === "LEVEL_0" ? "Chưa đủ dữ liệu" : `Mức ${level.replace("LEVEL_", "")}`;
const shortDay = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}`;
const fullDay = (day: string) => `${day.slice(8, 10)}/${day.slice(5, 7)}/${day.slice(0, 4)}`;

const WEEKDAYS_VI = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
function weekdayAndDate(day: string): string {
  const date = new Date(`${day}T12:00:00+07:00`);
  const weekday = Number.isNaN(date.getTime()) ? "" : `${WEEKDAYS_VI[date.getUTCDay()]}, `;
  return `${weekday}${fullDay(day)}`;
}

function formatClockVietnam(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("vi-VN", {
    timeZone: "Asia/Ho_Chi_Minh",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

const DIFFICULTY_META: Record<"EASY" | "MEDIUM" | "HARD", { label: string; cls: string }> = {
  EASY: { label: "Dễ", cls: "bg-[#e7f4ea] text-[#1f5132]" },
  MEDIUM: { label: "Trung bình", cls: "bg-[#fbf2d8] text-[#7c5d14]" },
  HARD: { label: "Khó", cls: "bg-[#fbe8e5] text-[#9a342a]" },
};

const SKILL_MAP = new Map(activeCurriculumSkills.map((skill) => [skill.skillCode, skill]));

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

function scoreBarColor(score: number): string {
  if (score >= 85) return "bg-[#2e6b44]";
  if (score >= 60) return "bg-[#4f8a5e]";
  if (score >= 40) return "bg-[#c8962e]";
  return "bg-[#c65143]";
}

/** Profile, standards and criteria that appear in the trend, in curriculum order. */
export function trendSeries(points: readonly AssessmentTrendPoint[]): Series[] {
  const skills = [...new Set(points.flatMap((point) => point.skills.map((row) => row.skillCode)))].sort();
  const criteria = [...new Set(points.flatMap((point) => point.criteria.map((row) => row.criterionCode)))]
    .sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  return [
    {
      key: "cdp",
      label: "Tổng quan",
      shortLabel: "Tổng quan",
      criterionCodes: null,
      value: (point) => ({ score: point.profile.scoreCDP, level: point.profile.level }),
    },
    ...skills.map((code): Series => {
      const skill = SKILL_MAP.get(code);
      return {
        key: `s${code}`,
        label: `Chuẩn ${code}`,
        shortLabel: `Chuẩn ${code}`,
        criterionCodes: skill ? skill.criterions.map((c) => c.criterionCode) : null,
        value: (point) => {
          const row = point.skills.find((item) => item.skillCode === code);
          return row ? { score: row.scoreSS, level: row.level } : null;
        },
      };
    }),
    ...criteria.map((code): Series => ({
      key: `c${code}`,
      label: `Chỉ số ${code}`,
      shortLabel: `CS ${code}`,
      criterionCodes: [code],
      value: (point) => {
        const row = point.criteria.find((item) => item.criterionCode === code);
        return row ? { score: row.scoreCS, level: row.level } : null;
      },
    })),
  ];
}

/**
 * Extracts only the days relevant to a specific series.
 * When per-day session details are present, only days where the child actually played that series
 * are kept (so viewing Chỉ số 43 never shows unrelated days or inflated session counts).
 */
export function seriesDayPoints(
  series: Series,
  points: readonly AssessmentTrendPoint[],
): SeriesDayPoint[] {
  const hasSessionDetails = points.some((point) => Array.isArray(point.sessions));
  const out: SeriesDayPoint[] = [];
  for (const point of points) {
    if (hasSessionDetails) {
      const allDay = point.sessions ?? [];
      const matching =
        series.criterionCodes === null
          ? allDay
          : allDay.filter((item) => series.criterionCodes!.includes(item.criterionCode));
      if (matching.length === 0) continue;
      const scoredSessions = matching.filter((item) => item.score !== null);
      const dayAverage =
        scoredSessions.length > 0
          ? scoredSessions.reduce((sum, item) => sum + (item.score ?? 0), 0) / scoredSessions.length
          : null;
      out.push({
        point,
        value: series.value(point),
        sessions: matching,
        playCount: matching.length,
        dayAverage,
      });
    } else {
      out.push({
        point,
        value: series.value(point),
        sessions: null,
        playCount: point.sessionCount,
        dayAverage: null,
      });
    }
  }
  return out;
}

function seriesStats(series: Series, points: readonly AssessmentTrendPoint[]) {
  const days = seriesDayPoints(series, points);
  const scored: { index: number; day: string; score: number; level: CriterionLevel }[] = [];
  days.forEach((entry, index) => {
    if (entry.value?.score != null) {
      scored.push({ index, day: entry.point.day, score: entry.value.score, level: entry.value.level });
    }
  });
  const first = scored[0] ?? null;
  const latest = scored.at(-1) ?? null;
  const delta = first && latest && scored.length >= 2 ? latest.score - first.score : null;
  const totalPlays = days.reduce((sum, entry) => sum + entry.playCount, 0);
  return { days, scored, first, latest, delta, totalPlays };
}

/** Picks Tổng (CDP) when it has data; otherwise the first standard or criterion that already has a score. */
export function pickDefaultTrendKey(series: readonly Series[], points: readonly AssessmentTrendPoint[]): string {
  const firstScored = series.find((item) =>
    seriesDayPoints(item, points).some((entry) => entry.value?.score != null),
  );
  return firstScored?.key ?? series[0]?.key ?? "cdp";
}

function seriesFullLabel(series: Series): string {
  if (series.key.startsWith("s")) {
    const skill = SKILL_MAP.get(series.key.slice(1));
    if (skill) return `${series.label} – ${skill.name}`;
  }
  if (series.key.startsWith("c")) {
    const label = assessmentCriterionLabels[series.key.slice(1)];
    if (label) return `${series.label} – ${label}`;
  }
  return series.label;
}

function DayInspectorCard({
  days,
  selectedIndex,
  series,
  onSelectIndex,
}: {
  days: SeriesDayPoint[];
  selectedIndex: number;
  series: Series;
  onSelectIndex: (index: number) => void;
}) {
  const entry = days[selectedIndex];
  if (!entry) return null;
  const sessions = entry.sessions;

  return (
    <div
      className="rounded-2xl border border-leaf/25 bg-cream/35 p-4"
      aria-label={`Chi tiết ngày ${fullDay(entry.point.day)}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="text-base font-bold text-ink">
            Chi tiết {weekdayAndDate(entry.point.day).toLowerCase()}
          </h4>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-full border border-line bg-paper px-3 py-1 text-xs">
            <span className="text-ink-soft">Hồ sơ 30 ngày:</span>
            {entry.value?.score != null ? (
              <span className="font-bold text-ink tabular-nums">
                {percent.format(entry.value.score)}%
              </span>
            ) : null}
            <span className={`rounded-md px-2.5 py-1 text-xs font-semibold ${levelBadgeClass(entry.value?.level ?? "LEVEL_0")}`}>
              {entry.value ? levelText(entry.value.level) : "Chưa có"}
            </span>
          </div>

          {days.length > 1 && (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                aria-label="Xem ngày trước đó"
                disabled={selectedIndex <= 0}
                onClick={() => onSelectIndex(selectedIndex - 1)}
                className="min-h-8 rounded-lg border border-line bg-paper px-2.5 text-xs font-semibold text-ink hover:border-leaf disabled:opacity-40"
              >
                ← Trước
              </button>
              <button
                type="button"
                aria-label="Xem ngày tiếp theo"
                disabled={selectedIndex >= days.length - 1}
                onClick={() => onSelectIndex(selectedIndex + 1)}
                className="min-h-8 rounded-lg border border-line bg-paper px-2.5 text-xs font-semibold text-ink hover:border-leaf disabled:opacity-40"
              >
                Sau →
              </button>
            </div>
          )}
        </div>
      </div>

      {sessions && sessions.length > 0 ? (
        <div className="mt-3 space-y-2">
          <p className="text-xs text-ink-soft">
            Hôm đó bé đã hoàn thành <strong>{sessions.length} lượt</strong> ({series.label})
            {entry.dayAverage !== null ? (
              <>
                {" "}· trung bình riêng hôm đó:{" "}
                <strong className="text-ink tabular-nums">{percent.format(entry.dayAverage)}%</strong>
              </>
            ) : null}
          </p>
          <ul className="space-y-1.5">
            {sessions.map((session) => {
              const diff = session.difficulty ? DIFFICULTY_META[session.difficulty] : null;
              const time = formatClockVietnam(session.completedAt);
              return (
                <li
                  key={session.sessionId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-paper px-3 py-2 text-xs"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className="font-semibold text-ink">{session.gameName}</span>
                    {diff && (
                      <span className={`rounded-md px-2.5 py-1 text-xs font-semibold ${diff.cls}`}>
                        {diff.label}
                      </span>
                    )}
                    {session.context && (
                      <span className="rounded-full bg-cream px-2 py-0.5 text-[11px] text-ink-soft">
                        {session.context === "HOME" ? "Ở nhà" : "Ở lớp"}
                      </span>
                    )}
                    {session.scoredTaskCount != null && (
                      <span className="text-ink-soft">{session.scoredTaskCount} câu</span>
                    )}
                    {time && <span className="text-ink-soft tabular-nums">· {time}</span>}
                  </div>
                  <div className="flex items-center gap-2">
                    {session.score != null ? (
                      <>
                        <span className="h-1.5 w-16 overflow-hidden rounded-full bg-cream" aria-hidden="true">
                          <span
                            className={`block h-full rounded-full ${scoreBarColor(session.score)}`}
                            style={{ width: `${Math.min(100, Math.max(4, session.score))}%` }}
                          />
                        </span>
                        <span className="min-w-[3.2rem] text-right font-bold text-ink tabular-nums">
                          {percent.format(session.score)}%
                        </span>
                      </>
                    ) : (
                      <span className="text-ink-soft">Chưa chấm</span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      ) : (
        <p className="mt-2.5 text-xs text-ink-soft">
          Ghi nhận <strong>{entry.playCount} lượt chơi</strong> hoàn thành trong ngày {fullDay(entry.point.day)}.
        </p>
      )}
    </div>
  );
}

/** The profile over time (FR-4.1 AC-03), interactive & parent-friendly. */
export function AssessmentTrend({ data }: { data: AssessmentTrendResponse }) {
  const trends = data.trends.filter((trend) => trend.points.length > 0);
  const [ageGroup, setAgeGroup] = useState(trends.at(-1)?.ageGroup ?? null);
  const points = trends.find((trend) => trend.ageGroup === ageGroup)?.points ?? [];
  const series = trendSeries(points);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const defaultKey = pickDefaultTrendKey(series, points);
  const chosen = series.find((item) => item.key === (selectedKey ?? defaultKey)) ?? series[0];

  if (!trends.length || !chosen)
    return (
      <p role="status" className="text-sm text-ink-soft">
        Chưa có lượt chơi trong {data.horizonDays} ngày qua để vẽ xu hướng.
      </p>
    );

  const statsMap = new Map(series.map((item) => [item.key, seriesStats(item, points)]));
  const chosenStats = statsMap.get(chosen.key)!;
  const days = chosenStats.days;
  const scoredSeries = series.filter((item) => (statsMap.get(item.key)?.scored.length ?? 0) > 0);

  // Keep selectedDay synced to an existing day in the current series; default to the newest day.
  const matchedIdx = selectedDay ? days.findIndex((entry) => entry.point.day === selectedDay) : -1;
  const activeDayIndex = days.length > 0 ? (matchedIdx >= 0 ? matchedIdx : days.length - 1) : null;

  const profileSeries = series.filter((item) => item.key === "cdp");
  const skillSeries = series.filter((item) => item.key.startsWith("s"));
  const criterionSeries = series.filter((item) => item.key.startsWith("c"));

  const deltaLabel =
    chosenStats.delta === null
      ? chosenStats.scored.length === 1
        ? "Mới có 1 mốc"
        : "Đang tích lũy"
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

  function switchSeries(nextKey: string) {
    setSelectedKey(nextKey);
    setSelectedDay(null);
  }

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
                  setSelectedDay(null);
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
          <label className="min-w-[17rem] text-xs font-semibold text-ink-soft">
            Xem chi tiết của
            <select
              className="asset-input mt-1 min-h-10 py-1.5 text-sm"
              value={chosen.key}
              onChange={(event) => switchSeries(event.target.value)}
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
                        {seriesFullLabel(item)} {st?.latest ? `· ${percent.format(st.latest.score)}%` : "· Chưa đủ dữ liệu"}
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
          Dữ liệu: {data.contexts.includes("HOME") ? "ở lớp và ở nhà" : "chỉ lượt ở lớp"}
        </span>
      </div>

      {/* 3-card summary strip */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <div className="rounded-xl border border-line bg-cream/40 px-3.5 py-2.5">
          <p className="text-[11px] font-medium text-ink-soft">Mức gần nhất · {chosen.key === "cdp" ? "Tổng quan" : seriesFullLabel(chosen)}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            {chosenStats.latest ? (
              <>
                <span className="text-lg font-bold text-ink tabular-nums">
                  {percent.format(chosenStats.latest.score)}%
                </span>
                <span className={`rounded-md px-2.5 py-1 text-[13px] font-semibold ${levelBadgeClass(chosenStats.latest.level)}`}>
                  {levelText(chosenStats.latest.level)}
                </span>
              </>
            ) : (
              <span className="text-sm font-semibold text-ink-soft">Chưa đủ dữ liệu</span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-line bg-cream/40 px-3.5 py-2.5">
          <p className="text-[11px] font-medium text-ink-soft">Xu hướng thay đổi</p>
          <p className={`mt-1 text-base font-bold tabular-nums ${deltaColor}`}>{deltaLabel}</p>
          {chosenStats.first && chosenStats.latest && chosenStats.scored.length >= 2 && (
            <p className="text-[11px] text-ink-soft">
              {shortDay(chosenStats.first.day)} → {shortDay(chosenStats.latest.day)}
            </p>
          )}
        </div>

        <div className="rounded-xl border border-line bg-cream/40 px-3.5 py-2.5">
          <p className="text-[11px] font-medium text-ink-soft">Đã luyện ({chosen.shortLabel})</p>
          <p className="mt-1 text-base font-bold text-ink tabular-nums">
            {days.length} ngày · {chosenStats.totalPlays} lượt
          </p>
          <p className="text-[11px] text-ink-soft">
            {chosenStats.scored.length > 0
              ? `${chosenStats.scored.length}/${days.length} ngày đủ dữ liệu`
              : "Đang tích lũy bằng chứng"}
          </p>
        </div>
      </div>

      {/* The one chart: overall profile plus any standard switched on, with level bands and a day picker. */}
      <TrendOverviewLines
        points={points}
        lines={series
          .filter((item) => item.key === "cdp" || item.key.startsWith("s") || item.key === chosen.key)
          .map((item) => ({
            key: item.key,
            label: item.key === "cdp" ? "Tổng quan" : item.label,
            description: item.key === "cdp" ? "Điểm tổng hợp của cả hồ sơ" : (SKILL_MAP.get(item.key.slice(1))?.name ?? item.label),
            value: item.value,
          }))}
        selectedIndex={activeDayIndex}
        onSelectDay={(index) => setSelectedDay(days[index]?.point.day ?? null)}
      />

      {/* Interactive Day Inspector right below the chart */}
      {activeDayIndex !== null && (
        <DayInspectorCard
          days={days}
          selectedIndex={activeDayIndex}
          series={chosen}
          onSelectIndex={(index) => setSelectedDay(days[index]?.point.day ?? null)}
        />
      )}

      {/* Clickable history table (collapsed by default) */}
      <details className="rounded-xl border border-line bg-paper px-3.5 py-2 text-sm">
        <summary className="min-h-10 cursor-pointer py-1 font-semibold text-leaf">
          Xem bảng số liệu ({days.length} ngày có luyện {chosen.label})
        </summary>
        <div className="mt-2 max-h-72 overflow-y-auto">
          <table className="w-full text-left text-sm">
            <caption className="sr-only">{chosen.label} theo ngày</caption>
            <thead className="sticky top-0 border-b border-line bg-paper text-xs text-ink-soft">
              <tr>
                <th className="py-1.5 pr-3">Ngày</th>
                <th className="py-1.5 pr-3">Hôm đó đã chơi</th>
                <th className="py-1.5 pr-3">Điểm hồ sơ</th>
                <th className="py-1.5">Mức</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {[...days].reverse().map((entry) => {
                const isSelected = activeDayIndex !== null && days[activeDayIndex]?.point.day === entry.point.day;
                const diffs = entry.sessions
                  ? [...new Set(entry.sessions.map((s) => s.difficulty).filter(Boolean))] as ("EASY" | "MEDIUM" | "HARD")[]
                  : [];
                return (
                  <tr
                    key={entry.point.day}
                    onClick={() => setSelectedDay(entry.point.day)}
                    className={`cursor-pointer transition hover:bg-cream/50 ${isSelected ? "bg-leaf-soft/50" : ""}`}
                  >
                    <td className="py-1.5 pr-3 font-medium tabular-nums">{fullDay(entry.point.day)}</td>
                    <td className="py-1.5 pr-3 text-xs">
                      <span className="font-semibold text-ink tabular-nums">{entry.playCount} lượt</span>
                      {diffs.length > 0 && (
                        <span className="ml-1.5 inline-flex gap-1">
                          {diffs.map((d) => (
                            <span key={d} className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${DIFFICULTY_META[d].cls}`}>
                              {DIFFICULTY_META[d].label}
                            </span>
                          ))}
                        </span>
                      )}
                      {entry.dayAverage !== null && (
                        <span className="ml-1.5 text-ink-soft tabular-nums">
                          (TB {percent.format(entry.dayAverage)}%)
                        </span>
                      )}
                    </td>
                    <td className="py-1.5 pr-3 font-medium tabular-nums">
                      {entry.value?.score != null ? `${percent.format(entry.value.score)}%` : "—"}
                    </td>
                    <td className="py-1.5">
                      {entry.value ? (
                        <span className={`inline-block rounded-md px-2.5 py-1 text-[13px] font-semibold ${levelBadgeClass(entry.value.level)}`}>
                          {levelText(entry.value.level)}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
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
