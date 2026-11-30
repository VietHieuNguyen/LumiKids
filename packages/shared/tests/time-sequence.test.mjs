import assert from "node:assert/strict";
import { test } from "node:test";
import {
  WEEK_DAYS,
  applyGameAction,
  createInitialState,
  currentTimeSequenceStage,
  currentVoiceInstruction,
  gameContentSchema,
  gameInteractionSchema,
  getGameContentAssetIds,
  getGameProgress,
  getHintTargets,
  timeSequenceSchema,
} from "../dist/index.js";

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [water, read, soccer] = [id(1), id(2), id(3)];

const train = {
  id: "s1",
  mode: "WEEK_TRAIN",
  missingDays: ["WEDNESDAY", "FRIDAY"],
  cards: ["MONDAY", "FRIDAY", "SUNDAY", "WEDNESDAY", "TUESDAY"],
  instruction: "Bé hãy tìm Thứ Tư và Thứ Sáu để hoàn thành chuyến tàu nhé!",
};
const diary = {
  id: "s2",
  mode: "DAILY_TIMELINE",
  cards: [
    { id: "s2-a", assetId: read },
    { id: "s2-b", assetId: soccer },
    { id: "s2-c", assetId: water },
  ],
  answer: { YESTERDAY: "s2-c", TODAY: "s2-a", TOMORROW: "s2-b" },
  instruction: "Hôm qua bé tưới cây, hôm nay bé đọc sách, ngày mai bé sẽ đá bóng. Bé hãy xếp tranh vào đúng ngày nhé!",
};
function content(overrides = {}) {
  return {
    schemaVersion: 1,
    gameType: "TIME_SEQUENCE",
    instruction: "Bé hãy lắng nghe rồi đặt các thẻ vào đúng chỗ nhé!",
    stages: [train, diary],
    completionRule: "ALL_QUESTIONS_COMPLETED",
    ...overrides,
  };
}
const issues = (value) => {
  const parsed = timeSequenceSchema.safeParse(value);
  return parsed.success ? [] : parsed.error.issues.map((issue) => issue.message);
};
let n = 0;
const identity = () => ({ eventId: crypto.randomUUID(), timestamp: new Date(Date.UTC(2026, 11, 1, 0, 0, n++)).toISOString() });
const confirm = (sourceId, pairs) => ({
  actionType: "CONFIRM_TIME_SEQUENCE",
  sourceId,
  placements: pairs.map(([slotId, cardId]) => ({ slotId, cardId })),
});

test("a game mixes week-train and diary stages, has no difficulty, and only diary pictures are assets", () => {
  assert.deepEqual(issues(content()), []);
  assert.equal(gameContentSchema.safeParse(content()).success, true);
  assert.equal(timeSequenceSchema.safeParse(content({ difficulty: "EASY" })).success, false);
  assert.deepEqual(getGameContentAssetIds(gameContentSchema.parse(content())).sort(), [water, read, soccer].sort());
  assert.deepEqual(WEEK_DAYS, ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY", "SUNDAY"]);
});

test("week-train rules: missing days distinct, in week order, all on cards; at least one car shown", () => {
  const bad = (stage) => issues(content({ stages: [{ ...train, ...stage }] }));
  assert.ok(bad({ missingDays: ["FRIDAY", "WEDNESDAY"] }).some((m) => m.includes("week order")));
  assert.ok(bad({ missingDays: ["FRIDAY", "FRIDAY"] }).some((m) => m.includes("distinct")));
  assert.ok(bad({ cards: ["MONDAY", "FRIDAY"] }).some((m) => m.includes("has a card")));
  assert.ok(bad({ cards: ["FRIDAY", "FRIDAY", "WEDNESDAY"] }).some((m) => m.includes("Day cards are distinct")));
  assert.equal(timeSequenceSchema.safeParse(content({ stages: [{ ...train, missingDays: [...WEEK_DAYS], cards: [...WEEK_DAYS] }] })).success, false);
});

test("diary rules: three different pictures, each day one card, never shown in answer order", () => {
  const bad = (stage) => issues(content({ stages: [{ ...diary, ...stage }] }));
  assert.ok(bad({ cards: [{ id: "s2-a", assetId: read }, { id: "s2-b", assetId: read }, { id: "s2-c", assetId: water }] }).some((m) => m.includes("different pictures")));
  assert.ok(bad({ answer: { YESTERDAY: "s2-a", TODAY: "s2-a", TOMORROW: "s2-b" } }).some((m) => m.includes("one of the three")));
  assert.ok(bad({ answer: { YESTERDAY: "s2-a", TODAY: "s2-b", TOMORROW: "s2-c" } }).some((m) => m.includes("answer order")));
  assert.ok(issues(content({ stages: [train, { ...diary, id: "s1" }] })).some((m) => m.includes("Duplicate")));
});

test("engine: only full, distinct boards of the current stage count; wrong stays, right moves on", () => {
  const game = gameContentSchema.parse(content());
  let state = createInitialState(game);
  // Another stage, a half board, a card twice, a card not on this stage: ignored, no attempt.
  assert.equal(applyGameAction(game, state, confirm("s2", [["YESTERDAY", "s2-c"], ["TODAY", "s2-a"], ["TOMORROW", "s2-b"]]), identity()).interaction, null);
  assert.equal(applyGameAction(game, state, confirm("s1", [["WEDNESDAY", "WEDNESDAY"]]), identity()).interaction, null);
  assert.equal(applyGameAction(game, state, confirm("s1", [["WEDNESDAY", "FRIDAY"], ["FRIDAY", "FRIDAY"]]), identity()).interaction, null);
  assert.equal(applyGameAction(game, state, confirm("s1", [["WEDNESDAY", "WEDNESDAY"], ["FRIDAY", "SATURDAY"]]), identity()).interaction, null);
  assert.equal(applyGameAction(game, state, confirm("s1", [["WEDNESDAY", "WEDNESDAY"], ["MONDAY", "FRIDAY"]]), identity()).interaction, null);
  let step = applyGameAction(game, state, confirm("s1", [["WEDNESDAY", "FRIDAY"], ["FRIDAY", "WEDNESDAY"]]), identity());
  assert.equal(step.interaction.result, "INCORRECT");
  assert.equal(gameInteractionSchema.safeParse(step.interaction).success, true);
  assert.equal(currentTimeSequenceStage(game, step.state).id, "s1");
  step = applyGameAction(game, step.state, confirm("s1", [["FRIDAY", "FRIDAY"], ["WEDNESDAY", "WEDNESDAY"]]), identity());
  assert.equal(step.interaction.result, "CORRECT");
  assert.deepEqual(getGameProgress(game, step.state), { total: 2, correct: 1 });
  step = applyGameAction(game, step.state, confirm("s2", [["YESTERDAY", "s2-a"], ["TODAY", "s2-c"], ["TOMORROW", "s2-b"]]), identity());
  assert.equal(step.interaction.result, "INCORRECT");
  step = applyGameAction(game, step.state, confirm("s2", [["YESTERDAY", "s2-c"], ["TODAY", "s2-a"], ["TOMORROW", "s2-b"]]), identity());
  assert.equal(step.completedNow, true);
  assert.equal(step.state.attemptCount, 4);
  state = step.state;
  assert.equal(applyGameAction(game, state, confirm("s2", [["YESTERDAY", "s2-c"], ["TODAY", "s2-a"], ["TOMORROW", "s2-b"]]), identity()).interaction, null);
});

test("no hint, and each stage is read with its own instruction", () => {
  const game = gameContentSchema.parse(content());
  assert.deepEqual(getHintTargets(game), []);
  assert.equal(currentVoiceInstruction(game, "s2"), diary.instruction);
  assert.equal(currentVoiceInstruction(game, null), train.instruction);
});
