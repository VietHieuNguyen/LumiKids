import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AssessmentProfileContent, SkillDetail } from "../src/features/evaluation-profile/assessment-profile-content.tsx";
import { EvaluationCell } from "../src/features/classrooms/evaluation-cell.tsx";
import { PlayHistoryTable } from "../src/features/classrooms/play-history-table.tsx";

const ruleVersions = { criterionState: "cs-score-v2", skillState: "ss-score-v2", childDevelopmentProfile: "cdp-score-v2" };
const empty = { childId: "00000000-0000-4000-8000-000000000001", scopeVersion: "cognitive-games-v2", ruleVersions, contexts: ["SCHOOL"], profiles: [] };
const unavailable = { lastSufficient: null, level: "LEVEL_0", insufficientEvidenceReasons: ["chỉ có 2 phiên"], windowEnd: "2026-12-01", computedAt: "2026-11-27T12:00:00.000Z" };
const zero = { ...unavailable, level: "LEVEL_1", insufficientEvidenceReasons: [] };
const criterion = { ...zero, criterionCode: "42", ruleVersion: ruleVersions.criterionState, scoreCS: 0, evidenceSessionCount: 3, evidenceDayCount: 2, evidenceContentSetCount: 2, evidenceTaskCount: 15, evidenceExclusionReasons: [],
  evidenceBreakdown: { context: { SCHOOL: 2, HOME: 1 }, difficulty: { EASY: 3, MEDIUM: 0, HARD: 0 } } };
const profile = {
  ...unavailable, ageGroup: "5-6", scopeVersion: empty.scopeVersion,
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
  assert.doesNotMatch(html, /Chuẩn 18/);
});

test("shows the level as Mức N and keeps rule versions out of visible text", () => {
  const html = render({ ...empty, profiles: [profile] });
  for (const label of ["Chưa đủ dữ liệu", "5–6 tuổi", "chỉ có 2 phiên"]) {
    assert.ok(html.includes(label), label);
  }
  assert.doesNotMatch(html.replace(/title="[^"]*"/g, ""), /score-v2/);
  assert.equal(html.match(/<article/g)?.length, 3);
  assert.doesNotMatch(html, /0%/);
});

test("the criteria detail shows a valid zero as Mức 1 with its evidence and rule version", () => {
  const html = renderToStaticMarkup(createElement(SkillDetail, { skillCode: "15", profile }));
  for (const label of ["Mức 1", "0%", "3 phiên", "2 ngày", "15 nhiệm vụ", "Ở lớp: 2 phiên", "Ở nhà: 1 phiên", "Dễ: 3 phiên"]) {
    assert.ok(html.includes(label), label);
  }
  assert.equal(html.match(/0%/g)?.length, 1);
});

test("states whether the combined profile includes home practice and keeps expiry reasons in the detail", () => {
  const expired = { ...profile, criteria: [{
    ...criterion, ...unavailable, scoreCS: null, insufficientEvidenceReasons: ["hết cửa sổ bằng chứng"],
  }] };
  const html = render({ ...empty, contexts: ["SCHOOL", "HOME"], profiles: [expired] });
  assert.match(html, /gồm lượt chơi ở lớp và ở nhà/);
  assert.doesNotMatch(html, /hết cửa sổ bằng chứng/);
  const detail = renderToStaticMarkup(createElement(SkillDetail, { skillCode: "15", profile: expired }));
  assert.match(detail, /hết cửa sổ bằng chứng/);
  assert.match(render({ ...empty, profiles: [profile] }), /chỉ gồm lượt chơi ở lớp/);
});

test("offers one entry per age group, without a context or difficulty selector", () => {
  const html = render({ ...empty, contexts: ["SCHOOL", "HOME"], profiles: [profile, { ...profile, ageGroup: "4-5" }] });
  assert.match(html, /Nhóm tuổi đánh giá/);
  assert.equal(html.match(/<option/g)?.length, 2);
  assert.doesNotMatch(html, /Nơi chơi|độ khó/);
});

const lastSufficient = { level: "LEVEL_3", score: 72.5, computedAt: "2026-11-24T12:00:00.000Z" };

test("last sufficient result is shown at overview, standard and criterion layers", () => {
  const past = { ...profile, lastSufficient, skills: [{ ...unavailable, skillCode: "15", ruleVersion: ruleVersions.skillState, scoreSS: null, criterionCount: 0, lastSufficient }], criteria: [{ ...criterion, ...unavailable, scoreCS: null, lastSufficient }] };
  const html = render({ ...empty, profiles: [past] });
  assert.equal(html.match(/Lần đánh giá gần nhất/g)?.length, 2);
  for (const text of ["Chưa đủ dữ liệu gần đây", "Mức 3 (72,5%) ngày 24/11/2026", "Cho trẻ chơi thêm để cập nhật"]) assert.ok(html.includes(text), text);
  const detail = renderToStaticMarkup(createElement(SkillDetail, { skillCode: "15", profile: past }));
  assert.match(detail, /Lần đánh giá gần nhất: Mức 3/);
  assert.doesNotMatch(html + detail, /Mức 0|0%/);
});

test("LEVEL_0 hides even a numeric current score, without hiding a valid historical score", () => {
  const past = { ...profile, scoreCDP: 0, lastSufficient, skills: [{ ...unavailable, skillCode: "15", scoreSS: 0, criterionCount: 0 }], criteria: [{ ...criterion, ...unavailable, scoreCS: 0 }] };
  const html = render({ ...empty, profiles: [past] }) + renderToStaticMarkup(createElement(SkillDetail, { skillCode: "15", profile: past }));
  assert.doesNotMatch(html, /0%|Mức 0/);
  assert.match(html, /72,5%/);
});

test("breakdown hides zero counts and labels each nonzero source and difficulty", () => {
  const html = renderToStaticMarkup(createElement(SkillDetail, { skillCode: "15", profile }));
  assert.match(html, /Ở lớp: 2 phiên/);
  assert.match(html, /Ở nhà: 1 phiên/);
  assert.match(html, /Dễ: 3 phiên/);
  assert.doesNotMatch(html, /Trung bình: 0|Khó: 0/);
});

test("history labels both play locations and supplies a small-screen list without horizontal scrolling", () => {
  const item = { sessionId: "one", gameName: "Đếm lá", gameType: "COUNTING", startedAt: "2026-11-30T10:00:00.000Z", endedAt: null, status: "IN_PROGRESS", attemptCount: 0, evaluation: null };
  const data = { items: [{ ...item, context: "HOME" }, { ...item, sessionId: "two", context: "SCHOOL" }], pagination: { totalPages: 1 } };
  const html = renderToStaticMarkup(createElement(PlayHistoryTable, { data, loading: false, page: 1, onPage() {} }));
  assert.match(html, /Ở nhà/);
  assert.match(html, /Ở lớp/);
  assert.match(html, /aria-label="Lượt chơi"/);
  assert.doesNotMatch(html, /overflow-x-auto|min-w-\[820px\]/);
});

test("history LEVEL_0 also hides a zero score and uses a neutral label", () => {
  const evaluation = { level: "LEVEL_0", score: 0, criterionCode: "42", criterionDescription: "Đếm", minimumItemsMet: false, summary: null, performance: { firstAttemptCorrectCount: 0, retryCorrectCount: 0, hintCorrectCount: 0, totalScoredItems: 4 } };
  const html = renderToStaticMarkup(createElement(EvaluationCell, { evaluation }));
  assert.match(html, /Chưa đủ dữ liệu/);
  assert.doesNotMatch(html, /0%|Mức 0/);
});

test("dims out-of-scope criteria 50 and 52 in standard 17 and excludes them from the in-scope count", () => {
  const criterion51 = { ...criterion, criterionCode: "51", level: "LEVEL_2", scoreCS: 52.87 };
  const skill17 = { ...zero, skillCode: "17", ruleVersion: ruleVersions.skillState, level: "LEVEL_2", scoreSS: 52.87, criterionCount: 1 };
  const withSkill17 = { ...profile, skills: [skill17], criteria: [criterion51] };
  const overview = render({ ...empty, profiles: [withSkill17] });
  assert.match(overview, /1\/1 chỉ số đạt đủ lượt/);
  assert.doesNotMatch(overview, /1\/3 chỉ số đạt đủ lượt/);

  const overview3to4 = render({ ...empty, profiles: [{ ...withSkill17, ageGroup: "3-4" }] });
  assert.match(overview3to4, /0\/4 chỉ số đạt đủ lượt/);

  const detail = renderToStaticMarkup(createElement(SkillDetail, { skillCode: "17", profile: withSkill17 }));
  assert.equal(detail.match(/data-out-of-scope="true"/g)?.length, 2);
  assert.equal(detail.match(/Ngoài phạm vi đánh giá/g)?.length, 2);
  assert.match(detail, /opacity-55/);
  assert.match(detail, /Chỉ số 51/);
  assert.match(detail, /52,87%/);
  assert.match(detail, /Chỉ số 50 và 52 ngoài phạm vi đánh giá tự động/);
  assert.doesNotMatch(detail, /Chưa đủ dữ liệu/);
  assert.doesNotMatch(detail, /Chưa có lượt chơi phù hợp/);
});

test("guardian mode uses concise text and renders played game thumbnails separated by difficulty", () => {
  const games = [
    { versionId: "11111111-1111-4111-8111-111111111111", name: "Đếm số lượng (v1)", gameType: "COUNTING", difficulty: "EASY", sessionCount: 3, coverAssetId: null },
    { versionId: "22222222-2222-4222-8222-222222222222", name: "Tách, gộp số lượng (v2)", gameType: "QUANTITY", difficulty: "MEDIUM", sessionCount: 2, coverAssetId: null },
    { versionId: "33333333-3333-4333-8333-333333333333", name: "Đếm số lượng (v3)", gameType: "COUNTING", difficulty: "HARD", sessionCount: 3, coverAssetId: null },
  ];
  const criterion42 = {
    ...criterion,
    criterionCode: "42",
    level: "LEVEL_4",
    scoreCS: 100,
    evidenceSessionCount: 8,
    evidenceDayCount: 7,
    evidenceTaskCount: 60,
    evidenceBreakdown: { context: { SCHOOL: 0, HOME: 8 }, difficulty: { EASY: 3, MEDIUM: 2, HARD: 3 } },
    evidenceGames: games,
  };
  const guardianProfile = {
    ...profile,
    skills: [{ ...zero, skillCode: "15", ruleVersion: ruleVersions.skillState, level: "LEVEL_4", scoreSS: 100, criterionCount: 1 }],
    criteria: [criterion42],
  };

  const overview = renderToStaticMarkup(
    createElement(AssessmentProfileContent, { data: { ...empty, contexts: ["SCHOOL", "HOME"], profiles: [guardianProfile] }, audience: "guardian" }),
  );
  assert.match(overview, /Tổng quan Nhận thức/);
  assert.match(overview, /Xem chi tiết/);
  assert.doesNotMatch(overview, /Trò chơi đã luyện/); // the game strip now lives in the standard detail dialog only
  assert.doesNotMatch(overview, /Chuẩn 18/);

  const detail = renderToStaticMarkup(
    createElement(SkillDetail, { skillCode: "15", profile: guardianProfile, audience: "guardian" }),
  );
  for (const text of ["data-difficulty-group=\"EASY\"", "data-difficulty-group=\"MEDIUM\"", "data-difficulty-group=\"HARD\"", "Đếm số lượng (v1)", "Tách, gộp số lượng (v2)", "Đếm số lượng (v3)", "×3", "×2", "8 lượt", "7 ngày chơi", "60 câu"]) {
    assert.ok(detail.includes(text), `expected ${text}`);
  }
  assert.doesNotMatch(detail, /nhiệm vụ/);
});
