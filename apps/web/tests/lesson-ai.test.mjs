import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ClassroomApiError } from "../src/features/classrooms/api.ts";
import { aiTaskLabel } from "../src/features/token-usage/labels.ts";
import { AiRewrite, LessonDraftPreview, lessonAiError } from "../src/features/lesson-plans/lesson-ai.tsx";

const draft = {
  requestId: "11111111-1111-4111-8111-111111111111",
  title: "Phân loại vật nuôi",
  objectives: "- Trẻ phân loại được.",
  preparation: "- Tranh vật nuôi.",
  evaluation: "- Quan sát trẻ.",
  blocks: [
    { title: "Trò chuyện", instruction: "Hỏi trẻ.", durationMinutes: 10, gameType: null },
    { title: "Chơi", instruction: "Xếp nhóm.", durationMinutes: 20, gameType: "CLASSIFICATION" },
  ],
};

test("the draft preview shows the AI label, four sections and the game still to be made, with no game link", () => {
  const html = renderToStaticMarkup(createElement(LessonDraftPreview, { draft }));
  assert.match(html, /Gợi ý AI - cần giáo viên xem xét/);
  for (const text of ["Mục tiêu", "Chuẩn bị", "Tiến trình", "Đánh giá", "Trẻ phân loại được", "10 phút"]) assert.ok(html.includes(text), text);
  assert.match(html, /Phân loại[^<]*<\/span>[^<]*<span[^>]*>Cần tạo/);
  assert.doesNotMatch(html, /<a /);
});

test("AI failures tell the teacher what happened instead of the generic message", () => {
  assert.match(lessonAiError(new ClassroomApiError("x", 504, "AI_TIMEOUT")), /quá 30 giây/);
  assert.match(lessonAiError(new ClassroomApiError("x", 503, "AI_NOT_CONFIGURED")), /chưa được cấu hình/);
  assert.match(lessonAiError(new ClassroomApiError("x", 429, "AI_QUOTA_EXCEEDED")), /hạn mức/);
  assert.equal(lessonAiError(new ClassroomApiError("Đợi một chút.", 429, "LESSON_AI_BUSY")), "Đợi một chút.");
});

test("the rewrite button names its section and offers to write when the section is empty", () => {
  const render = (value) =>
    renderToStaticMarkup(createElement(AiRewrite, { label: "Mục tiêu", value, request: async () => "", onApply() {} }));
  assert.match(render("Trẻ biết đếm."), /aria-label="AI viết lại: Mục tiêu"/);
  assert.match(render("  "), /aria-label="AI viết giúp: Mục tiêu"/);
});

test("AI history names lesson tasks in Vietnamese", () => {
  assert.equal(aiTaskLabel("LESSON_PLAN_DRAFT"), "Soạn nháp giáo án");
  assert.equal(aiTaskLabel("LESSON_PLAN_REWRITE"), "Viết lại giáo án");
  assert.equal(aiTaskLabel("COUNTING"), "Đếm số lượng");
  assert.equal(aiTaskLabel("SOMETHING_NEW"), "SOMETHING_NEW");
});

test("the teacher can attach a library game of the suggested type right in the draft", () => {
  const game = { versionId: "44444444-4444-4444-8444-444444444444", name: "Phân loại (v3)", gameType: "CLASSIFICATION", difficulty: "EASY", description: "Vật nuôi và giỏ" };
  const other = { ...game, versionId: "55555555-5555-4555-8555-555555555555", name: "Đếm số lượng (v1)", gameType: "COUNTING" };
  const render = (props) => renderToStaticMarkup(createElement(LessonDraftPreview, { draft, onPick() {}, ...props }));
  const open = render({ games: [game, other], picked: {} });
  assert.match(open, /<select[^>]*aria-label="Trò chơi cho hoạt động 2"/);
  assert.match(open, /Phân loại \(v3\) · Dễ · Vật nuôi và giỏ/);
  assert.doesNotMatch(open, /Đếm số lượng/);
  assert.match(open, /Cần tạo hoặc chọn từ kho/);
  const picked = render({ games: [game], picked: { 1: game.versionId } });
  assert.doesNotMatch(picked, /Cần tạo/);
  assert.match(picked, new RegExp(`href="/teacher/games/${game.versionId}"`));
  assert.match(render({ games: [], picked: {} }), /Kho chưa có trò này cho nhóm tuổi đã chọn/);
});
