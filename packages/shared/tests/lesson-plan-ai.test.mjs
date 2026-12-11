import assert from "node:assert/strict";
import { test } from "node:test";
import {
  createLessonPlanSchema,
  fitBlockMinutes,
  lessonAiDraftContentSchema,
  lessonAiDraftRequestSchema,
  lessonDraftToPlan,
  lessonGameTypesForSkill,
} from "../dist/index.js";

const request = { topic: "Vật nuôi trong nhà", ageGroupId: "AGE_5_6", skillCode: "17", durationMinutes: 30 };
const draft = {
  requestId: "11111111-1111-4111-8111-111111111111",
  title: "Phân loại vật nuôi",
  objectives: "Trẻ phân loại được vật nuôi.",
  preparation: "Tranh vật nuôi.",
  evaluation: "Quan sát cách trẻ phân loại.",
  blocks: [
    { title: "Trò chuyện", instruction: "Hỏi trẻ về vật nuôi.", durationMinutes: 10, gameType: null },
    { title: "Chơi phân loại", instruction: "Trẻ xếp con vật vào nhóm.", durationMinutes: 20, gameType: "CLASSIFICATION" },
  ],
};

test("a draft request names every missing or out-of-scope field", () => {
  assert.equal(lessonAiDraftRequestSchema.parse(request).notes, "");
  const bad = lessonAiDraftRequestSchema.safeParse({ topic: " ", ageGroupId: "", skillCode: "18", durationMinutes: 5 });
  assert.deepEqual([...new Set(bad.error.issues.map((issue) => issue.path[0]))].sort(), ["ageGroupId", "durationMinutes", "skillCode", "topic"]);
});

test("a draft missing one of the four sections is not a valid draft", () => {
  const { requestId, ...content } = draft;
  assert.ok(lessonAiDraftContentSchema.safeParse(content).success);
  for (const patch of [{ objectives: " " }, { preparation: "" }, { evaluation: "" }, { blocks: [] }])
    assert.equal(lessonAiDraftContentSchema.safeParse({ ...content, ...patch }).success, false);
});

test("only game types that assess the chosen skill may be suggested", () => {
  assert.deepEqual(lessonGameTypesForSkill("17").map((game) => game.gameType).sort(), ["CLASSIFICATION", "MATCHING"]);
  assert.ok(lessonGameTypesForSkill("15").some((game) => game.gameType === "COUNTING"));
  assert.ok(lessonGameTypesForSkill("16").some((game) => game.gameType === "SPATIAL_POSITION"));
});

test("block minutes always add up to the lesson length", () => {
  assert.deepEqual(fitBlockMinutes([10, 20], 30), [10, 20]);
  for (const [minutes, total] of [[[10, 10, 10], 25], [[1, 100, 1], 10], [[5, 5], 45]]) {
    const fitted = fitBlockMinutes(minutes, total);
    assert.equal(fitted.reduce((sum, value) => sum + value, 0), total);
    assert.ok(fitted.every((value) => Number.isInteger(value) && value >= 1));
  }
});

test("a suggested game becomes a note to create or pick one, never a game link", () => {
  const plan = lessonDraftToPlan(draft, lessonAiDraftRequestSchema.parse(request));
  assert.ok(createLessonPlanSchema.safeParse(plan).success);
  assert.ok(plan.blocks.every((block) => block.versionId === null));
  assert.match(plan.blocks[1].instruction, /Trò chơi gợi ý: Phân loại \(cần tạo hoặc chọn từ kho\)/);
  assert.doesNotMatch(plan.blocks[0].instruction, /Trò chơi gợi ý/);
  assert.equal(plan.skillCode, "17");
  assert.equal(plan.durationMinutes, 30);
});

test("a game the teacher picked is attached and no longer listed as work to do", () => {
  const versionId = "44444444-4444-4444-8444-444444444444";
  const plan = lessonDraftToPlan(draft, lessonAiDraftRequestSchema.parse(request), { 1: versionId });
  assert.ok(createLessonPlanSchema.safeParse(plan).success);
  assert.deepEqual(plan.blocks.map((block) => block.versionId), [null, versionId]);
  assert.equal(plan.blocks[1].instruction, draft.blocks[1].instruction);
});
