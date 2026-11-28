import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AssessmentProfileContent, SkillDetail } from "../src/features/evaluation-profile/assessment-profile-content.tsx";

const ruleVersions = { criterionState: "cs-score-v1", skillState: "ss-score-v1", childDevelopmentProfile: "cdp-score-v1" };
const empty = { childId: "00000000-0000-4000-8000-000000000001", scopeVersion: "cognitive-games-v1", ruleVersions, contexts: ["SCHOOL"], profiles: [] };
const unavailable = { level: "LEVEL_0", insufficientEvidenceReasons: ["chỉ có 2 phiên"], windowEnd: "2026-12-01", computedAt: "2026-11-27T12:00:00.000Z" };
const zero = { ...unavailable, level: "LEVEL_1", insufficientEvidenceReasons: [] };
const criterion = { ...zero, criterionCode: "42", ruleVersion: ruleVersions.criterionState, scoreCS: 0, evidenceSessionCount: 3, evidenceDayCount: 2, evidenceContentSetCount: 2, evidenceTaskCount: 15, evidenceExclusionReasons: [] };
const profile = {
  ...unavailable, context: "SCHOOL", ageGroup: "5-6", difficulty: "EASY", scopeVersion: empty.scopeVersion,
  ruleVersion: ruleVersions.childDevelopmentProfile, scoreCDP: null,
  criteria: [criterion], skills: [],
};
const render = (data) => renderToStaticMarkup(createElement(AssessmentProfileContent, { data }));

test("renders a reason for an empty scope without fabricating a zero score", () => {
  const html = render(empty);
  assert.match(html, /Chưa đủ dữ liệu/);
  assert.match(html, /Chưa có lượt chơi phù hợp/);
  assert.doesNotMatch(html, /0%/);
  assert.doesNotMatch(html, /Ở nhà/);
  assert.match(html, /Giáo viên nhận xét, không tính tự động/);
});

test("shows the level as Mức N and keeps rule versions out of visible text", () => {
  const html = render({ ...empty, profiles: [profile] });
  for (const label of ["Mức 0", "5–6 tuổi", "chỉ có 2 phiên"]) {
    assert.ok(html.includes(label), label);
  }
  assert.doesNotMatch(html.replace(/title="[^"]*"/g, ""), /score-v1/);
  assert.equal(html.match(/<article/g)?.length, 3);
  assert.doesNotMatch(html, /0%/);
});

test("the criteria detail shows a valid zero as Mức 1 with its evidence and rule version", () => {
  const html = renderToStaticMarkup(createElement(SkillDetail, { skillCode: "15", profile }));
  for (const label of ["Mức 1", "0%", "3 phiên", "2 ngày", "15 nhiệm vụ"]) {
    assert.ok(html.includes(label), label);
  }
  assert.equal(html.match(/0%/g)?.length, 1);
});

test("renders only the granted contexts and keeps expiry reasons in the detail", () => {
  const home = { ...profile, context: "HOME", criteria: [{
    ...criterion, ...unavailable, scoreCS: null, insufficientEvidenceReasons: ["hết cửa sổ bằng chứng"],
  }] };
  const html = render({ ...empty, contexts: ["SCHOOL", "HOME"], profiles: [profile, home] });
  assert.match(html, /Ở nhà/);
  assert.doesNotMatch(html, /hết cửa sổ bằng chứng/);
  const detail = renderToStaticMarkup(createElement(SkillDetail, { skillCode: "15", profile: home }));
  assert.match(detail, /hết cửa sổ bằng chứng/);
  assert.doesNotMatch(render({ ...empty, profiles: [profile, home] }), /Ở nhà/);
});
