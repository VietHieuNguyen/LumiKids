import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AssessmentTrend, trendSeries } from "../src/features/evaluation-profile/assessment-trend.tsx";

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

test("lists the profile, each standard and each criterion as a series", () => {
  assert.deepEqual(trendSeries(data.trends[0].points).map((series) => series.label), ["Tổng (CDP)", "Chuẩn 15", "Chỉ số 42"]);
});

test("draws the chart with level cutoffs and a table that never shows missing data as 0%", () => {
  const html = renderToStaticMarkup(createElement(AssessmentTrend, { data }));
  assert.match(html, /aria-label="Tổng \(CDP\) theo ngày"/);
  for (const text of ["40%", "60%", "85%", "Xem bảng số liệu", "Chưa đủ dữ liệu", "ở lớp và ở nhà"]) assert.ok(html.includes(text), text);
  assert.doesNotMatch(html, />0%</);
});

test("says so when there was no play in the horizon", () => {
  const html = renderToStaticMarkup(createElement(AssessmentTrend, { data: { ...data, trends: [] } }));
  assert.match(html, /Chưa có lượt chơi trong 90 ngày qua/);
});
