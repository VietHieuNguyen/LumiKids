import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyGameAction,
  createInitialState,
  createPouringState,
  currentVoiceInstruction,
  gameContentSchema,
  gameInteractionSchema,
  getGameContentAssetIds,
  getHintTargets,
  inspectBlockMeasurement,
  isBlockMeasurementExact,
  measurementContentSchema,
  pourCup,
  pouringSummary,
  resetPours,
  undoPour,
  waterLevel,
} from "../dist/index.js";

const unit = "11111111-1111-4111-8111-111111111111";
const truck = "22222222-2222-4222-8222-222222222222";
const tree = "33333333-3333-4333-8333-333333333333";
const jar = "44444444-4444-4444-8444-444444444444";
const cup = "55555555-5555-4555-8555-555555555555";

function content(overrides = {}) {
  return {
    schemaVersion: 1,
    gameType: "NON_STANDARD_MEASUREMENT",
    instruction: "Bé hãy đo rồi chọn kết quả nhé!",
    difficulty: "EASY",
    unitAssetId: unit,
    stages: [
      { id: "length", kind: "HORIZONTAL_LENGTH", instruction: "Bé hãy đo chiều dài xe tải nhé!", objectAssetId: truck, units: 3, options: [2, 3, 4] },
      { id: "height", kind: "VERTICAL_HEIGHT", instruction: "Bé hãy đo chiều cao cây nhé!", objectAssetId: tree, units: 4, options: [3, 4, 5] },
      { id: "capacity", kind: "CAPACITY", instruction: "Bé hãy rót nước vào bình nhé!", containerAssetId: jar, cupAssetId: cup, capacityCups: 2, options: [1, 2, 3] },
    ],
    completionRule: "ALL_QUESTIONS_COMPLETED",
    ...overrides,
  };
}
const row = (count, step = 1, start = 0, across = 0) =>
  Array.from({ length: count }, (_, index) => ({ along: start + index * step, across }));
const identity = (n) => ({ eventId: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`, timestamp: "2026-11-30T10:00:00.000Z" });
const confirm = (sourceId, extra) => ({ actionType: "CONFIRM_MEASUREMENT", sourceId, adjustmentCount: 4, ...extra });

test("accepts 1–3 stages in the fixed order with amounts inside the difficulty range", () => {
  assert.equal(gameContentSchema.safeParse(content()).success, true);
  assert.equal(measurementContentSchema.safeParse(content({ stages: [content().stages[2]] })).success, true);
  assert.equal(
    measurementContentSchema.safeParse(content({ difficulty: "HARD", stages: [{ ...content().stages[0], units: 10, options: [8, 9, 10] }] })).success,
    true,
  );
});

test("rejects wrong order, repeated stages, more than three, and amounts outside the range", () => {
  const [length, height, capacity] = content().stages;
  const invalid = [
    { stages: [height, length] },
    { stages: [length, { ...length, id: "length-2" }] },
    { stages: [length, height, capacity, { ...capacity, id: "extra" }] },
    { stages: [] },
    { stages: [{ ...length, units: 5, options: [4, 5, 6] }] }, // EASY is 2–4
    { difficulty: "MEDIUM", stages: [length] },
    { stages: [{ ...length, options: [2, 2, 4] }] },
    { stages: [{ ...length, options: [1, 2, 4] }] }, // answer 3 missing
    { stages: [{ ...length, units: 11, options: [9, 10, 11] }] },
  ];
  for (const overrides of invalid)
    assert.equal(measurementContentSchema.safeParse(content(overrides)).success, false, JSON.stringify(overrides).slice(0, 80));
});

test("lists every picture the game needs and has no hint task", () => {
  assert.deepEqual(getGameContentAssetIds(content()).sort(), [unit, truck, tree, jar, cup].sort());
  assert.deepEqual(getHintTargets(content()), []);
});

test("describes the block layout without using the answer", () => {
  assert.equal(inspectBlockMeasurement([]).status, "EMPTY");
  assert.equal(inspectBlockMeasurement(row(3)).status, "CONTINUOUS");
  assert.equal(inspectBlockMeasurement(row(3, 1, 0.5)).status, "NOT_AT_START");
  assert.equal(inspectBlockMeasurement(row(3, 0.5)).status, "OVERLAP");
  assert.equal(inspectBlockMeasurement(row(3, 1.6)).status, "GAP");
  assert.equal(inspectBlockMeasurement(row(3, 1, 0, 0.9)).status, "OFF_AXIS");
  // Touch tolerance: small slips still count, in any input order.
  const loose = [{ along: 2.2, across: 0.3 }, { along: -0.2, across: -0.4 }, { along: 1.1, across: 0 }];
  assert.deepEqual(inspectBlockMeasurement(loose), { status: "CONTINUOUS", blockCount: 3, extent: 3.2 });
});

test("an exact measurement is continuous, starts at the edge and ends at the object's end", () => {
  assert.equal(isBlockMeasurementExact(row(3), 3), true);
  assert.equal(isBlockMeasurementExact(row(2), 3), false);
  assert.equal(isBlockMeasurementExact(row(4), 3), false);
  // Each step within tolerance, but the drift overshoots the end edge.
  assert.equal(isBlockMeasurementExact(row(10, 1.25), 10), false);
});

test("pouring fills to 100%, then only overflows; the 11th cup is never counted", () => {
  let jarState = createPouringState(10);
  for (let i = 0; i < 10; i++) jarState = pourCup(jarState);
  assert.equal(jarState.pouredCups, 10);
  assert.equal(jarState.lastEvent, "FULL");
  assert.equal(waterLevel(jarState), 1);
  jarState = pourCup(jarState);
  assert.deepEqual(
    { poured: jarState.pouredCups, overflow: jarState.overflowCount, event: jarState.lastEvent, level: waterLevel(jarState) },
    { poured: 10, overflow: 1, event: "OVERFLOW", level: 1 },
  );
  jarState = undoPour(jarState);
  assert.equal(jarState.pouredCups, 9);
  assert.equal(waterLevel(jarState), 0.9);
  jarState = resetPours(jarState);
  assert.deepEqual(pouringSummary(jarState), { pouredCups: 0, overflowCount: 1, resetCount: 1 });
  assert.equal(jarState.adjustmentCount, 13);
});

test("only a valid measurement with the right choice solves a stage; the last stage completes the game", () => {
  const game = content();
  let state = createInitialState(game);
  let n = 0;
  const apply = (action) => {
    const transition = applyGameAction(game, state, action, identity(++n));
    state = transition.state;
    return transition;
  };
  // Right number but the blocks have a gap: incorrect.
  assert.equal(apply(confirm("length", { selectedAnswer: 3, blocks: row(3, 1.6) })).interaction.result, "INCORRECT");
  // Right blocks, wrong choice: incorrect.
  assert.equal(apply(confirm("length", { selectedAnswer: 4, blocks: row(3) })).interaction.result, "INCORRECT");
  // Out of order or malformed confirmations are ignored (no event, no attempt).
  assert.equal(apply(confirm("height", { selectedAnswer: 4, blocks: row(4) })).interaction, null);
  assert.equal(apply(confirm("length", { selectedAnswer: 3, pours: { pouredCups: 3, overflowCount: 0, resetCount: 0 } })).interaction, null);
  assert.equal(apply(confirm("length", { selectedAnswer: 3, blocks: row(3) })).interaction.result, "CORRECT");
  assert.equal(apply(confirm("height", { selectedAnswer: 4, blocks: row(4) })).interaction.result, "CORRECT");
  // Not filled yet: incorrect even with the right number.
  assert.equal(apply(confirm("capacity", { selectedAnswer: 2, pours: { pouredCups: 1, overflowCount: 0, resetCount: 0 } })).interaction.result, "INCORRECT");
  const last = apply(confirm("capacity", { selectedAnswer: 2, pours: { pouredCups: 2, overflowCount: 3, resetCount: 1 } }));
  assert.equal(last.interaction.result, "CORRECT");
  assert.equal(last.completedNow, true);
  assert.equal(state.attemptCount, 6);
  assert.equal(gameInteractionSchema.parse(last.interaction).adjustmentCount, 4);
});

test("each stage voices its own instruction", () => {
  assert.equal(currentVoiceInstruction(content(), "height"), "Bé hãy đo chiều cao cây nhé!");
  assert.equal(currentVoiceInstruction(content(), null), "Bé hãy đo chiều dài xe tải nhé!");
});

test("visualBounds is read strictly, never guessed", async () => {
  const { parseVisualBounds } = await import("../dist/index.js");
  const box = { left: 0.1, top: 0, right: 0.9, bottom: 1 };
  assert.deepEqual(parseVisualBounds({ ...box, extra: 1 }), box);
  for (const bad of [
    undefined,
    null,
    [],
    "0,0,1,1",
    { left: 0.1, top: 0, right: 0.9 },
    { left: -0.1, top: 0, right: 0.9, bottom: 1 },
    { left: 0.1, top: 0, right: 1.2, bottom: 1 },
    { left: 0.9, top: 0, right: 0.1, bottom: 1 },
    { left: 0.1, top: 0.5, right: 0.9, bottom: 0.5 },
    { left: "0.1", top: 0, right: 0.9, bottom: 1 },
  ])
    assert.equal(parseVisualBounds(bad), null);
});
