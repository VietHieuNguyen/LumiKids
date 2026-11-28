import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AssessmentProfileContent } from "../src/features/evaluation-profile/assessment-profile-content.tsx";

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

test("renders a valid zero as LEVEL_1 and leaves insufficient scores absent", () => {
  const html = render({ ...empty, profiles: [profile] });
  for (const label of ["LEVEL_1", "0%", "chỉ có 2 phiên", "3 phiên", "2 ngày", "5–6 tuổi", "cs-score-v1", "ss-score-v1", "cdp-score-v1"]) {
    assert.ok(html.includes(label), label);
  }
  assert.equal(html.match(/0%/g)?.length, 1);
  assert.equal(html.match(/<th scope="row"/g)?.length, 3);
});

test("renders only the granted contexts and preserves expiry reasons", () => {
  const home = { ...profile, context: "HOME", criteria: [{
    ...criterion, ...unavailable, scoreCS: null, insufficientEvidenceReasons: ["hết cửa sổ bằng chứng"],
  }] };
  const html = render({ ...empty, contexts: ["SCHOOL", "HOME"], profiles: [profile, home] });
  assert.match(html, /Ở nhà/);
  assert.match(html, /hết cửa sổ bằng chứng/);
  assert.doesNotMatch(render({ ...empty, profiles: [profile, home] }), /Ở nhà|hết cửa sổ bằng chứng/);
});
