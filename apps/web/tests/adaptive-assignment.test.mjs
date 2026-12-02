import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ActivityPicker, AllocationReview, overridesFor } from "../src/features/adaptive/adaptive-assignment.tsx";

const activityId = "a0000000-0000-4000-8000-000000000008";
const [an, binh] = ["00000000-0000-4000-8000-000000000001", "00000000-0000-4000-8000-000000000002"];
const [easy, hard] = ["00000000-0000-4000-8000-0000000000e1", "00000000-0000-4000-8000-0000000000h1".replace("h", "a")];
const row = (childId, fullName, versionId, targetDifficulty, reason) => ({
  childId,
  fullName,
  activityId,
  activityName: "Xem giờ",
  targetDifficulty,
  versionId,
  versionName: versionId ? (versionId === easy ? "Xem giờ (v1)" : "Xem giờ (v3)") : null,
  difficulty: versionId ? (versionId === easy ? "EASY" : "HARD") : null,
  chosenBy: "SYSTEM",
  reason,
});
const preview = {
  rows: [
    row(an, "An", hard, "HARD", "Độ khó mục tiêu: Khó."),
    row(binh, "Bình", null, "MEDIUM", "Chưa có phiên bản Trung bình hoặc Khó hợp tuổi của trẻ."),
  ],
  choices: {
    [`${an}:${activityId}`]: [
      { versionId: easy, name: "Xem giờ (v1)", difficulty: "EASY", creatorName: "Cô Lan" },
      { versionId: hard, name: "Xem giờ (v3)", difficulty: "HARD", creatorName: "Cô Mai" },
    ],
    [`${binh}:${activityId}`]: [],
  },
};

test("allocation table shows each child's version, the reason and who has nothing that fits", () => {
  const html = renderToStaticMarkup(createElement(AllocationReview, { preview, overrides: {}, onChange() {} }));
  assert.match(html, /Xem giờ \(v3\) · Khó · Cô Mai/);
  assert.match(html, /Độ khó mục tiêu: Khó\./);
  assert.match(html, /Chưa có trò phù hợp \(1\):<\/strong> Bình – Xem giờ/);
  assert.match(html, /aria-label="Phiên bản Xem giờ cho An"/);

  // Even when other difficulties exist, a missing target-difficulty version is still flagged until overridden.
  const partialPreview = {
    rows: [row(binh, "Bình", null, "MEDIUM", "Chưa có phiên bản Trung bình hợp tuổi của trẻ.")],
    choices: { [`${binh}:${activityId}`]: [{ versionId: easy, name: "Xem giờ (v1)", difficulty: "EASY", creatorName: "Cô Lan" }] },
  };
  assert.match(
    renderToStaticMarkup(createElement(AllocationReview, { preview: partialPreview, overrides: {}, onChange() {} })),
    /Chưa có trò phù hợp \(1\):<\/strong> Bình – Xem giờ/,
  );
  assert.doesNotMatch(
    renderToStaticMarkup(createElement(AllocationReview, { preview: partialPreview, overrides: { [`${binh}:${activityId}`]: easy }, onChange() {} })),
    /Chưa có trò phù hợp/,
  );
});

test("only versions the adult actually switched are sent as overrides", () => {
  assert.deepEqual(overridesFor(preview, {}), []);
  assert.deepEqual(overridesFor(preview, { [`${an}:${activityId}`]: hard }), []);
  assert.deepEqual(overridesFor(preview, { [`${an}:${activityId}`]: easy }), [{ childId: an, activityId, versionId: easy }]);
});

test("activities without any version cannot be chosen", () => {
  const html = renderToStaticMarkup(
    createElement(ActivityPicker, {
      activities: [
        { activityId, name: "Xem giờ", gameType: "CLOCK_TIME", criterionCode: "49", versionCounts: { EASY: 1, MEDIUM: 0, HARD: 2 } },
        { activityId: "a0000000-0000-4000-8000-000000000006", name: "Sắp xếp theo quy tắc", gameType: "PATTERN", criterionCode: "46", versionCounts: { EASY: 0, MEDIUM: 0, HARD: 0 } },
      ],
      selected: [activityId],
      onChange() {},
    }),
  );
  assert.match(html, /Dễ 1 · Trung bình 0 · Khó 2/);
  assert.match(html, /Chưa có phiên bản/);
  assert.equal(html.match(/aria-pressed="true"/g)?.length, 1);
  assert.equal(html.match(/disabled=""/g)?.length, 1);
});
