import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  AssessmentTrend,
  pickDefaultTrendKey,
  seriesDayPoints,
  trendSeries,
} from "../src/features/evaluation-profile/assessment-trend.tsx";

const point = (day, scoreCS, level, sessionCount = 1, sessions) => ({
  day,
  sessionCount,
  criteria: [
    { criterionCode: "42", scoreCS, level },
    { criterionCode: "43", scoreCS: 100, level: "LEVEL_4" },
  ],
  skills: [{ skillCode: "15", scoreSS: null, level: "LEVEL_0" }],
  profile: { scoreCDP: null, level: "LEVEL_0" },
  ...(sessions ? { sessions } : {}),
});
const data = {
  childId: "00000000-0000-4000-8000-000000000001",
  contexts: ["SCHOOL", "HOME"],
  ruleVersions: { criterionState: "cs-score-v2", skillState: "ss-score-v2", childDevelopmentProfile: "cdp-score-v2" },
  scopeVersion: "cognitive-games-v3",
  horizonDays: 90,
  trends: [
    {
      ageGroup: "5-6",
      points: [
        point("2026-11-20", null, "LEVEL_0", 2, [
          {
            sessionId: "s-1",
            criterionCode: "42",
            versionId: "v-1",
            gameName: "Tách, gộp số lượng (v1)",
            gameType: "QUANTITY",
            difficulty: "EASY",
            context: "SCHOOL",
            score: 80,
            scoredTaskCount: 5,
            completedAt: "2026-11-20T03:00:00.000Z",
          },
          {
            sessionId: "s-2",
            criterionCode: "43",
            versionId: "v-2",
            gameName: "So sánh, thêm, bớt (v1)",
            gameType: "QUANTITY_COMPARISON_CHANGE",
            difficulty: "MEDIUM",
            context: "HOME",
            score: 100,
            scoredTaskCount: 5,
            completedAt: "2026-11-20T04:00:00.000Z",
          },
        ]),
        point("2026-11-21", 70, "LEVEL_3", 1, [
          {
            sessionId: "s-3",
            criterionCode: "42",
            versionId: "v-1",
            gameName: "Tách, gộp số lượng (v2)",
            gameType: "QUANTITY",
            difficulty: "MEDIUM",
            context: "SCHOOL",
            score: 70,
            scoredTaskCount: 6,
            completedAt: "2026-11-21T03:00:00.000Z",
          },
        ]),
        point("2026-11-22", 55, "LEVEL_2", 1, [
          {
            sessionId: "s-4",
            criterionCode: "42",
            versionId: "v-1",
            gameName: "Tách, gộp số lượng (v2)",
            gameType: "QUANTITY",
            difficulty: "HARD",
            context: "HOME",
            score: 40,
            scoredTaskCount: 5,
            completedAt: "2026-11-22T03:00:00.000Z",
          },
        ]),
      ],
    },
  ],
};

test("lists series, defaults to the first scored series, and filters days strictly to plays of that series", () => {
  const series = trendSeries(data.trends[0].points);
  assert.deepEqual(series.map((item) => item.label), ["Tổng (CDP)", "Chuẩn 15", "Chỉ số 42", "Chỉ số 43"]);
  assert.equal(pickDefaultTrendKey(series, data.trends[0].points), "c42");

  // Chỉ số 43 was only played on 2026-11-20 (1 session), NOT on 11-21 or 11-22!
  const cs43 = series.find((item) => item.key === "c43");
  const cs43Days = seriesDayPoints(cs43, data.trends[0].points);
  assert.equal(cs43Days.length, 1);
  assert.equal(cs43Days[0].point.day, "2026-11-20");
  assert.equal(cs43Days[0].playCount, 1);
  assert.equal(cs43Days[0].sessions[0].gameName, "So sánh, thêm, bớt (v1)");
});

test("draws level bands, clickable chart, interactive Day Inspector with game details, and never shows missing data as 0%", () => {
  const html = renderToStaticMarkup(createElement(AssessmentTrend, { data }));
  assert.match(html, /aria-label="Chỉ số 42 theo ngày"/);
  for (const text of [
    "40%",
    "60%",
    "85%",
    "Mức 1",
    "Mức 2",
    "Mức 3",
    "Mức 4",
    "Chi tiết ngày đã chọn",
    "Tách, gộp số lượng (v2)",
    "Khó",
    "Ở nhà",
    "Xem bảng số liệu",
    "Chưa đủ dữ liệu",
    "ở lớp và ở nhà",
    "55%",
  ])
    assert.ok(html.includes(text), text);
  assert.doesNotMatch(html, />0%</);
});

test("shows a clear explanation when no series has enough evidence yet", () => {
  const unscored = {
    ...data,
    trends: [
      {
        ageGroup: "5-6",
        points: [
          {
            day: "2026-11-20",
            sessionCount: 2,
            criteria: [{ criterionCode: "42", scoreCS: null, level: "LEVEL_0" }],
            skills: [{ skillCode: "15", scoreSS: null, level: "LEVEL_0" }],
            profile: { scoreCDP: null, level: "LEVEL_0" },
          },
        ],
      },
    ],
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
