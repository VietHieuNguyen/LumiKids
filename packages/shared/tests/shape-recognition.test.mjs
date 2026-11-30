import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyGameAction,
  confusableWith,
  createInitialState,
  currentVoiceInstruction,
  gameContentSchema,
  gameInteractionSchema,
  getGameContentAssetIds,
  getGameProgress,
  getHintTargets,
  shapeAnswer,
  shapeRecognitionDraftSchema,
  shapeRecognitionSchema,
} from "../dist/index.js";

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const clock = id(1);
const ball = id(2);
const circle = id(11);
const square = id(12);
const triangle = id(13);
const sphere = id(21);
const cube = id(22);
const cone = id(23);
const rectangle = id(14);

const flat = {
  id: "q1",
  questionMode: "FLAT_SHAPE",
  objectAssetId: clock,
  options: [
    { id: "q1-a", shape: "CIRCLE", assetId: circle },
    { id: "q1-b", shape: "TRIANGLE", assetId: triangle },
    { id: "q1-c", shape: "RECTANGLE", assetId: rectangle },
  ],
  correctOptionId: "q1-a",
  instruction: "Bé hãy chọn hình giống với đồng hồ nhé!",
};
const solid = {
  id: "q2",
  questionMode: "SOLID_SHAPE",
  objectAssetId: ball,
  options: [
    { id: "q2-a", shape: "CUBE", assetId: cube },
    { id: "q2-b", shape: "SPHERE", assetId: sphere },
    { id: "q2-c", shape: "CONE", assetId: cone },
  ],
  correctOptionId: "q2-b",
  instruction: "Bé hãy chọn hình khối giống với quả bóng nhé!",
};
function content(overrides = {}) {
  return {
    schemaVersion: 1,
    gameType: "SHAPE_RECOGNITION",
    instruction: "Bé hãy quan sát đồ vật rồi chạm vào hình giống với đồ vật đó nhé!",
    mode: "MIXED",
    questions: [flat, solid],
    completionRule: "ALL_QUESTIONS_COMPLETED",
    ...overrides,
  };
}
const issues = (value) => {
  const parsed = shapeRecognitionSchema.safeParse(value);
  return parsed.success ? [] : parsed.error.issues.map((issue) => issue.message);
};
let n = 0;
const identity = () => ({ eventId: crypto.randomUUID(), timestamp: new Date(Date.UTC(2026, 10, 30, 0, 0, n++)).toISOString() });
const pick = (questionId, optionId) => ({ actionType: "SELECT_SHAPE", sourceId: questionId, targetId: optionId });

test("a MIXED game with one flat and one solid question is valid GameContent", () => {
  assert.deepEqual(issues(content()), []);
  assert.equal(gameContentSchema.safeParse(content()).success, true);
  assert.deepEqual(getGameContentAssetIds(content()).sort(), [clock, ball, circle, triangle, rectangle, cube, sphere, cone].sort());
  assert.equal(shapeAnswer(flat), "CIRCLE");
  assert.equal(shapeAnswer(solid), "SPHERE");
});

test("options stay in the question's group, are distinct, three per question and contain the answer", () => {
  const mixedGroups = { ...flat, options: [flat.options[0], { id: "q1-b", shape: "CUBE", assetId: cube }, flat.options[2]] };
  assert.ok(issues(content({ questions: [mixedGroups, solid] })).some((m) => m.includes("2D or 3D")));
  const sameShape = { ...flat, options: [flat.options[0], { id: "q1-b", shape: "CIRCLE", assetId: square }, flat.options[2]] };
  assert.ok(issues(content({ questions: [sameShape, solid] })).some((m) => m.includes("different shapes")));
  const missing = { ...flat, correctOptionId: "nope" };
  assert.ok(issues(content({ questions: [missing, solid] })).some((m) => m.includes("one of the options")));
  assert.equal(shapeRecognitionSchema.safeParse(content({ questions: [{ ...flat, options: flat.options.slice(0, 2) }, solid] })).success, false);
  assert.equal(shapeRecognitionSchema.safeParse(content({ difficulty: "HARD" })).success, false);
  const self = { ...flat, options: [flat.options[0], { id: "q1-b", shape: "SQUARE", assetId: clock }, flat.options[2]] };
  assert.ok(issues(content({ questions: [self, solid] })).some((m) => m.includes("own options")));
});

test("mode rules: one kind for FLAT/SOLID games, both kinds for a MIXED game of two or more", () => {
  assert.ok(issues(content({ mode: "FLAT_SHAPE" })).some((m) => m.includes("FLAT_SHAPE game")));
  assert.ok(issues(content({ questions: [flat, { ...flat, id: "q3", options: flat.options.map((o) => ({ ...o, id: `q3-${o.id}` })), correctOptionId: "q3-q1-a" }] })).some((m) => m.includes("both kinds")));
  assert.deepEqual(issues(content({ questions: [flat] })), []);
  assert.deepEqual(issues(content({ mode: "FLAT_SHAPE", questions: [flat] })), []);
});

test("ids are unique across questions and options", () => {
  const clash = { ...solid, options: [{ ...solid.options[0], id: "q1-a" }, solid.options[1], solid.options[2]] };
  assert.ok(issues(content({ questions: [flat, clash] })).some((m) => m.includes("Duplicate")));
});

test("engine: only the current question counts; wrong stays, right moves on, last right completes", () => {
  const game = gameContentSchema.parse(content());
  let state = createInitialState(game);
  assert.equal(applyGameAction(game, state, pick("q2", "q2-b"), identity()).interaction, null);
  assert.equal(applyGameAction(game, state, pick("q1", "q2-b"), identity()).interaction, null);
  let step = applyGameAction(game, state, pick("q1", "q1-b"), identity());
  assert.equal(step.interaction.result, "INCORRECT");
  assert.deepEqual(step.state.solvedQuestionIds, []);
  step = applyGameAction(game, step.state, pick("q1", "q1-a"), identity());
  assert.equal(step.interaction.result, "CORRECT");
  assert.deepEqual(getGameProgress(game, step.state), { total: 2, correct: 1 });
  step = applyGameAction(game, step.state, pick("q2", "q2-b"), identity());
  assert.equal(step.completedNow, true);
  assert.equal(step.state.attemptCount, 3);
  assert.equal(gameInteractionSchema.safeParse(step.interaction).success, true);
  state = step.state;
  assert.equal(applyGameAction(game, state, pick("q2", "q2-a"), identity()).interaction, null);
});

test("no hints, and each question is read with its own instruction", () => {
  const game = gameContentSchema.parse(content());
  assert.deepEqual(getHintTargets(game), []);
  assert.equal(currentVoiceInstruction(game, "q2"), solid.instruction);
  assert.equal(currentVoiceInstruction(game, null), flat.instruction);
});

test("confusable pairs and the model draft contract", () => {
  assert.deepEqual(confusableWith("SQUARE"), ["RECTANGLE"]);
  assert.deepEqual(confusableWith("CYLINDER").sort(), ["CONE", "SPHERE"]);
  assert.deepEqual(confusableWith("TRIANGLE"), []);
  assert.equal(shapeRecognitionDraftSchema.safeParse({ mode: "MIXED", objectAssetIds: [clock], unavailableRequests: ["xúc xắc"] }).success, true);
  assert.equal(shapeRecognitionDraftSchema.safeParse({ mode: "MIXED", objectAssetIds: [clock], unavailableRequests: [], correctOptionId: "x" }).success, false);
});
