import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AssessmentTrend, pickDefaultTrendKey, trendSeries } from "../src/features/evaluation-profile/assessment-trend.tsx";

const point = (day, scoreCS, level, sessionCount = 1) => ({
  day,
  sessionCount,
  criteria: [{ criterionCode: "42", scoreCS, level }],
  skills: [{ skillCode: "15", scoreSS: null, level: "LEVEL_0" }],
  profile: { scoreCDP: null, level: "LEVEL_0" },
});
const data = {
  childId: "00000000-0000-4000-8000-000000000001",
  contexts: ["SCHOOL", "HOME"],
  ruleVersions: { criterionState: "cs-score-v2", skillState: "ss-score-v2", childDevelopmentProfile: "cdp-score-v2" },
  scopeVersion: "cognitive-games-v2",
  horizonDays: 90,
  trends: [
    {
      ageGroup: "5-6",
      points: [point("2026-11-20", null, "LEVEL_0", 2), point("2026-11-21", 70, "LEVEL_3"), point("2026-11-22", 55, "LEVEL_2")],
    },
  ],
};

test("lists the profile, each standard and each criterion as a series and defaults to the first scored series", () => {
  const series = trendSeries(data.trends[0].points);
  assert.deepEqual(series.map((item) => item.label), ["Tổng (CDP)", "Chuẩn 15", "Chỉ số 42"]);
  assert.equal(pickDefaultTrendKey(series, data.trends[0].points), "c42");
});

test("draws the chart with level bands, summary strip, and table that never shows missing data as 0%", () => {
  const html = renderToStaticMarkup(createElement(AssessmentTrend, { data }));
  assert.match(html, /aria-label="Chỉ số 42 theo ngày"/);
  for (const text of ["40%", "60%", "85%", "Mức 1", "Mức 2", "Mức 3", "Mức 4", "Xem bảng số liệu", "Chưa đủ dữ liệu", "ở lớp và ở nhà", "55%"])
    assert.ok(html.includes(text), text);
  assert.doesNotMatch(html, />0%</);
});

test("shows a clear explanation when no series has enough evidence yet", () => {
  const unscored = {
    ...data,
    trends: [{ ageGroup: "5-6", points: [point("2026-11-20", null, "LEVEL_0", 2)] }],
  };
  const html = renderToStaticMarkup(createElement(AssessmentTrend, { data: unscored }));
  assert.match(html, /aria-label="Tổng \(CDP\) theo ngày"/);
  assert.match(html, /chưa đủ dữ liệu để vẽ đường điểm/);
  assert.doesNotMatch(html, />0%</);
});

test("says so when there was no play in the horizon", () => {
  const html = renderToStaticMarkup(createElement(AssessmentTrend, { data: { ...data, trends: [] } }));
  assert.match(html, /Chưa có lượt chơi trong 90 ngày qua/);
});
