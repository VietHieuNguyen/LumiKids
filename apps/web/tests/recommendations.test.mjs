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
  versionId: "00000000-0000-4000-8000-0000000000aa",
  activityId: "00000000-0000-4000-8000-0000000000bb",
  gameName: "Quy luật hoa quả",
  gameType: "PATTERN",
  difficulty: "MEDIUM",
  criterionCode: "46",
  level: "LEVEL_2",
  scoreCS: 55,
  reason: "Chỉ số 46 đang ở Mức 2 (55%). Độ khó gợi ý: Trung bình.",
  evidenceSessionIds: [],
  alreadyAssigned: false,
};
const render = (data, props = {}) =>
  renderToStaticMarkup(createElement(RecommendationsContent, { data, action: (item) => createElement("button", null, props.audience === "guardian" ? "Cho con chơi" : item.alreadyAssigned ? "Giao lại" : "Giao bài này"), ...props }));

test("shows each suggestion with its criterion, level, difficulty, reason and the adult's action", () => {
  const html = render({ ...base, recommendations: [item] });
  for (const text of ["Chỉ số 46 · Mức 2", "Quy luật hoa quả", "Độ khó Trung bình", "Độ khó gợi ý: Trung bình", "Giao bài này"])
    assert.ok(html.includes(text), text);
});

test("says plainly when the library has nothing that fits, and when the child is outside 3–6", () => {
  assert.match(render({ ...base, recommendations: [] }), /Kho chưa có trò phù hợp/);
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
  assert.doesNotMatch(loading, /Quy luật hoa quả/);
  const error = render(data, { error: "Không tải được gợi ý", onRetry() {} });
  assert.match(error, /role="alert"/);
  assert.match(error, /Không tải được gợi ý/);
  assert.match(error, /Thử lại/);
  assert.doesNotMatch(error, /Quy luật hoa quả/);
});

test("each adaptive decision shows the target, previous difficulty, date and reason", () => {
  const target = { criterionCode: "42", targetDifficulty: "MEDIUM", decision: "RAISE", previousDifficulty: "EASY", changedAt: "2026-11-30T10:00:00.000Z", reason: "Ba phiên gần đây phù hợp để tăng độ khó.", evidenceSessionIds: [] };
  const renderTarget = (changes) => render({ ...base, recommendations: [], targets: [{ ...target, ...changes }] });
  assert.match(renderTarget({}), /Độ khó gợi ý: Trung bình/);
  assert.match(renderTarget({}), /↑ Đã tăng từ Dễ ngày 30\/11/);
  assert.match(renderTarget({}), /Ba phiên gần đây phù hợp/);
  assert.match(renderTarget({ decision: "LOWER", previousDifficulty: "MEDIUM", targetDifficulty: "EASY" }), /↓ Đã giảm từ Trung bình ngày 30\/11/);
  const initial = renderTarget({ decision: "INITIAL", previousDifficulty: null, changedAt: null, targetDifficulty: "EASY" });
  assert.match(initial, /Bắt đầu ở mức Dễ/);
  assert.doesNotMatch(initial, /Đã tăng|Đã giảm|ngày 30/);
  assert.match(renderTarget({ decision: "KEEP", previousDifficulty: null, changedAt: null }), /Giữ nguyên độ khó/);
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
