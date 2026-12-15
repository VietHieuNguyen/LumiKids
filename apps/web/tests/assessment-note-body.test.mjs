import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { AssessmentNoteBody } from "../src/features/classrooms/assessment-note-body.tsx";

function render(content, audience = "teacher") {
  return renderToStaticMarkup(createElement(AssessmentNoteBody, { content, audience }));
}

test("assessment summary shows one row per standard and per scored criterion", () => {
  const html = render([
    "Nhận xét của cô",
    "- Tổng hợp theo chuẩn: Chuẩn 15 (chưa đủ bằng chứng: CS 42, CS 43); Chuẩn 16 (Đạt · 85%).",
    "- Chỉ số đã đủ dữ liệu: CS 45 (Đạt · 81%); CS 46 (Tốt · 95%).",
  ].join("\n"));
  assert.equal(html.match(/<li /g)?.length, 6);
  for (const code of ["Chuẩn 15", "Chuẩn 16", "CS 45", "CS 46"]) {
    assert.ok(html.includes(">" + code + "</strong>"));
  }
  assert.match(html, /81%/);
  assert.match(html, /95%/);
});

test("missing codes stay together and notes retain the audience rules", () => {
  const content = "- Chỉ số còn thiếu bằng chứng: CS 42, CS 43 (cần thêm lượt).\n- Cảnh báo: xem lại.";
  const html = render(content, "guardian");
  assert.match(html, />CS 42<\/li>/);
  assert.match(html, />CS 43<\/li>/);
  assert.match(html, /cần thêm lượt/);
  assert.doesNotMatch(html, /Cảnh báo/);
  assert.match(render(content), /Cảnh báo/);
  assert.match(render("Bé chơi tốt; cô ghi nhận CS 42."), /Bé chơi tốt; cô ghi nhận CS 42\./);
});
