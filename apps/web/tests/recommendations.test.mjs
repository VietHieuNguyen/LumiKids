import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { RecommendationsContent } from "../src/features/adaptive/recommendations-content.tsx";

const base = {
  childId: "00000000-0000-4000-8000-000000000001",
  ageGroup: "5-6",
  ruleVersion: "adapt-v1",
  generatedAt: "2026-11-30T10:00:00.000Z",
  contexts: ["SCHOOL", "HOME"],
  targets: [],
};
const item = {
  activityId: "00000000-0000-4000-8000-0000000000bb",
  activityName: "Sắp xếp theo quy tắc",
  gameType: "PATTERN",
  criterionCode: "46",
  level: "LEVEL_2",
  scoreCS: 55,
  targetDifficulty: "MEDIUM",
  versionCount: 2,
  reason: "Chỉ số 46 đang ở Mức 2 (55%). Độ khó luyện: Trung bình.",
  evidenceSessionIds: [],
  alreadyAssigned: false,
};
const render = (data, props = {}) =>
  renderToStaticMarkup(createElement(RecommendationsContent, { data, action: (item) => createElement("button", null, props.audience === "guardian" ? "Cho con chơi" : item.alreadyAssigned ? "Giao lại" : "Giao bài này"), ...props }));

test("shows each suggested activity with its criterion, level, practice difficulty, versions, reason and action", () => {
  const html = render({ ...base, recommendations: [item] });
  for (const text of ["Chỉ số 46 · Mức 2", "Sắp xếp theo quy tắc", "Độ khó luyện Trung bình", "2 phiên bản Trung bình", "Độ khó luyện: Trung bình.", "Giao bài này"])
    assert.ok(html.includes(text), text);
});

test("offers one action for all suggestions only when there are several", () => {
  const second = { ...item, activityId: "00000000-0000-4000-8000-0000000000cc", activityName: "Xem giờ", criterionCode: "49" };
  const actionAll = (items) => createElement("button", null, `Giao cả ${items.length} hoạt động`);
  assert.match(render({ ...base, recommendations: [item, second] }, { actionAll }), /Giao cả 2 hoạt động/);
  assert.doesNotMatch(render({ ...base, recommendations: [item] }, { actionAll }), /Giao cả/);
});

test("says plainly when the library has nothing that fits, and when the child is outside 3–6", () => {
  assert.match(render({ ...base, recommendations: [] }), /Kho chưa có phiên bản đúng độ khó/);
  assert.match(render({ ...base, ageGroup: null, recommendations: [] }), /chưa thuộc nhóm 3–6 tuổi/);
});

test("labels a criterion without evidence as not enough data, never as a score", () => {
  const html = render({ ...base, recommendations: [{ ...item, level: "LEVEL_0", scoreCS: null }] });
  assert.match(html, /Chưa đủ dữ liệu/);
  assert.doesNotMatch(html, /Mức 0/);
});


test("already assigned shows its badge, offers teacher replay and hides the guardian action", () => {
  const data = { ...base, recommendations: [{ ...item, alreadyAssigned: true }] };
  const teacher = render(data);
  assert.match(teacher, /Đã có để chơi/);
  assert.match(teacher, /Giao lại/);
  const guardian = render(data, { audience: "guardian" });
  assert.match(guardian, /Đã có để chơi/);
  assert.doesNotMatch(guardian, /Cho con chơi|Giao lại/);
  assert.match(render({ ...data, recommendations: [item] }, { audience: "guardian" }), /Cho con chơi/);
});

test("loading and error with retry replace stale recommendations", () => {
  const data = { ...base, recommendations: [item] };
  const loading = render(data, { loading: true });
  assert.match(loading, /role="status"/);
  assert.match(loading, /Đang tìm trò phù hợp/);
  assert.doesNotMatch(loading, /Sắp xếp theo quy tắc/);
  const error = render(data, { error: "Không tải được gợi ý", onRetry() {} });
  assert.match(error, /role="alert"/);
  assert.match(error, /Không tải được gợi ý/);
  assert.match(error, /Thử lại/);
  assert.doesNotMatch(error, /Sắp xếp theo quy tắc/);
});

test("each adaptive decision shows compact criterion code, difficulty pill, trend arrow and reason", () => {
  const target = { criterionCode: "42", targetDifficulty: "MEDIUM", decision: "RAISE", previousDifficulty: "EASY", changedAt: "2026-11-30T10:00:00.000Z", reason: "Ba phiên gần đây phù hợp để tăng độ khó.", evidenceSessionIds: [] };
  const renderTarget = (changes) => render({ ...base, recommendations: [], targets: [{ ...target, ...changes }] });
  const raised = renderTarget({});
  assert.match(raised, /CS 42/);
  assert.match(raised, /Trung bình/);
  assert.match(raised, /↑ 30\/11/);
  assert.match(raised, /Ba phiên gần đây phù hợp/);
  assert.match(renderTarget({ decision: "LOWER", previousDifficulty: "MEDIUM", targetDifficulty: "EASY" }), /↓ 30\/11/);
  const initial = renderTarget({ decision: "INITIAL", previousDifficulty: null, changedAt: null, targetDifficulty: "EASY" });
  assert.match(initial, /Dễ/);
  assert.doesNotMatch(initial, /↑|↓|30\/11/);
  const kept = renderTarget({ decision: "KEEP", previousDifficulty: null, changedAt: null, reason: "Giữ độ khó Trung bình: 2 phiên gần nhất trung bình 95%." });
  assert.match(kept, /2 phiên gần nhất trung bình 95%/);
});

test("long reasons start condensed with an accessible expand action", () => {
  const html = render({ ...base, recommendations: [{ ...item, reason: "Luyện tập thêm để cập nhật bằng chứng. ".repeat(8) }] });
  assert.match(html, /Xem thêm/);
  assert.match(html, /aria-expanded="false"/);
  assert.match(html, /…/);
});

test("empty library preserves targets and gives guardians an appropriate next step", () => {
  const html = render({ ...base, recommendations: [] }, { audience: "guardian" });
  assert.match(html, /nhờ giáo viên tạo thêm trò/);
  assert.doesNotMatch(html, /Giao bài này|Cho con chơi/);
});
