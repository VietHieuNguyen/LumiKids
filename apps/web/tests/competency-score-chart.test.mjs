import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  buildCompetencyGroups,
  CompetencyScoreChart,
} from "../src/features/evaluation-profile/competency-score-chart.tsx";

const baseSnapshot = {
  lastSufficient: null,
  insufficientEvidenceReasons: [],
  windowEnd: "2026-12-20",
  computedAt: "2026-12-02T09:00:00.000Z",
};

function makeCriterion(criterionCode, overrides = {}) {
  return {
    ...baseSnapshot,
    criterionCode,
    ruleVersion: "cs-score-v2",
    level: "LEVEL_3",
    scoreCS: 75,
    evidenceSessionCount: 5,
    evidenceDayCount: 3,
    evidenceContentSetCount: 2,
    evidenceTaskCount: 20,
    evidenceExclusionReasons: [],
    evidenceBreakdown: {
      context: { SCHOOL: 3, HOME: 2 },
      difficulty: { EASY: 2, MEDIUM: 3, HARD: 0 },
    },
    ...overrides,
  };
}

function makeProfile(overrides = {}) {
  return {
    ...baseSnapshot,
    ageGroup: "5-6",
    scopeVersion: "cognitive-games-v3",
    ruleVersion: "cdp-score-v2",
    level: "LEVEL_3",
    scoreCDP: 78.6,
    skills: [
      { ...baseSnapshot, skillCode: "15", ruleVersion: "ss-score-v2", level: "LEVEL_4", scoreSS: 91.5, criterionCount: 3 },
      { ...baseSnapshot, skillCode: "16", ruleVersion: "ss-score-v2", level: "LEVEL_3", scoreSS: 74.2, criterionCount: 5 },
      { ...baseSnapshot, skillCode: "17", ruleVersion: "ss-score-v2", level: "LEVEL_2", scoreSS: 52.9, criterionCount: 1 },
    ],
    criteria: [
      makeCriterion("42", { level: "LEVEL_4", scoreCS: 96.2 }),
      makeCriterion("43", { level: "LEVEL_1", scoreCS: 0 }),
      makeCriterion("44", { level: "LEVEL_0", scoreCS: 50, insufficientEvidenceReasons: ["chỉ có 2 phiên"] }),
      makeCriterion("49", { level: "LEVEL_2", scoreCS: 48.5 }),
      makeCriterion("51", { level: "LEVEL_2", scoreCS: 52.87 }),
    ],
    ...overrides,
  };
}

test("shows an empty status message without fabricating scores when profile is null", () => {
  const html = renderToStaticMarkup(createElement(CompetencyScoreChart, { profile: null }));
  assert.match(html, /Chưa có dữ liệu điểm năng lực để vẽ biểu đồ/);
  assert.doesNotMatch(html, /0%|Mức/);
});

test("excludes criteria 50 and 52 in all age groups and excludes 49 in 3-4", () => {
  const groups5to6 = buildCompetencyGroups(makeProfile({ ageGroup: "5-6" }));
  assert.deepEqual(
    groups5to6.map((group) => group.rows.map((row) => row.criterionCode)),
    [
      ["42", "43", "44"],
      ["45", "46", "47", "48", "49"],
      ["51"],
    ],
  );

  const groups3to4 = buildCompetencyGroups(makeProfile({ ageGroup: "3-4" }));
  assert.deepEqual(
    groups3to4.map((group) => group.rows.map((row) => row.criterionCode)),
    [
      ["42", "43", "44"],
      ["45", "46", "47", "48"],
      ["51"],
    ],
  );
});

test("renders bars for scored criteria, keeps valid 0% LEVEL_1 distinct, and hides LEVEL_0 scores", () => {
  const html = renderToStaticMarkup(createElement(CompetencyScoreChart, { profile: makeProfile() }));

  for (const label of ["Chuẩn 15", "Chuẩn 16", "Chuẩn 17", "Chỉ số 42", "Chỉ số 49", "Chỉ số 51", "96,2%", "52,9%", "40%", "60%", "85%"]) {
    assert.ok(html.includes(label), `expected ${label}`);
  }
  assert.doesNotMatch(html, /data-criterion="50"|data-criterion="52"/);
  assert.doesNotMatch(html, /Mức 0/);

  // Only 42 (96.2%), 43 (valid 0% LEVEL_1), 49 (48.5%), and 51 (52.87%) are scored; 44 is LEVEL_0 (even with numeric 50) and 45-48 are missing.
  assert.equal(html.match(/data-bar-fill="true"/g)?.length, 4);
  assert.match(html, /width:0%;min-width:4px/);
  assert.doesNotMatch(html, /50%/);
  assert.match(html, /Chưa đủ dữ liệu/);
});

