import assert from "node:assert/strict";
import test from "node:test";
import { parseLessonImportText } from "../dist/index.js";

test("splits Vietnamese headings into the four sections", () => {
  const text = [
    "Mục tiêu: Trẻ đếm được đến 5.",
    "Chuẩn bị",
    "- 5 con vật bằng bìa",
    "Tiến trình",
    "1. Khởi động: hát bài đếm",
    "Trẻ hát cùng cô.",
    "2. Đếm con vật",
    "Đánh giá",
    "Quan sát trẻ đếm đúng.",
  ].join("\n");
  const result = parseLessonImportText(text);
  assert.equal(result.objectives, "Trẻ đếm được đến 5.");
  assert.equal(result.preparation, "- 5 con vật bằng bìa");
  assert.equal(result.evaluation, "Quan sát trẻ đếm đúng.");
  assert.deepEqual(result.blocks, [
    { title: "Khởi động: hát bài đếm", instruction: "Trẻ hát cùng cô." },
    { title: "Đếm con vật", instruction: "" },
  ]);
  assert.deepEqual(result.missing, []);
});

test("marks missing sections instead of guessing them", () => {
  const result = parseLessonImportText("Mục tiêu: Nhận biết hình tròn.");
  assert.deepEqual(result.missing, ["preparation", "progression", "evaluation"]);
  assert.equal(result.blocks.length, 0);
});

test("accepts markdown headings with bold markers", () => {
  const result = parseLessonImportText("## **Đánh giá**\nQuan sát.\n## **Mục tiêu**\nĐếm.");
  assert.equal(result.evaluation, "Quan sát.");
  assert.equal(result.objectives, "Đếm.");
});
