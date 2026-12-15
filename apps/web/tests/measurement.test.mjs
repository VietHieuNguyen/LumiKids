import { parseMeasurementAssetChoices, removeMeasurementStage, canGenerateMeasurement, measurementChoicesExpireAt } from "../src/features/game-creation/measurement-assets.ts";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { createInitialState, createPouringState, pourCup, applyGameAction, gameContentSchema } from "@lumikids/shared";
import { pixelToBlock, adjustBlocks, blockConfirmation, pourConfirmation, snapMeasurementBlock, nextMeasurementBlock, measurementBoardGeometry, visibleAspect } from "../src/features/game-runtime/model/measurement-layout.ts";
import { demoContents } from "../src/features/game-runtime/demo-content.ts";
import { MeasurementGame, MeasurementPicture } from "../src/features/game-runtime/components/measurement-game.tsx";
import { createGameController } from "../src/features/game-runtime/model/controller.ts";
import { validateGameRequest, parseGeneratedGame, GameGenerationApi } from "../src/features/game-creation/api.ts";
import { MeasurementOptionsForm } from "../src/features/game-creation/measurement-options.tsx";
import { gameSceneTheme } from "../src/features/game-runtime/model/backgrounds.ts";
const content = demoContents.NON_STANDARD_MEASUREMENT;

test("pixel conversion uses block centre and measures vertical from bottom without snapping", () => {
  assert.deepEqual(pixelToBlock(35, 80, { x: 10, y: 60 }, 20, false), { along: 0.75, across: 1 });
  assert.deepEqual(pixelToBlock(50, 75, { x: 30, y: 100 }, 20, true), { along: 0.75, across: 1 });
  assert.throws(() => pixelToBlock(1, 1, { x: 0, y: 0 }, 0, false));
});
test("one adjustment per add, move and remove, immutable drafts and limit 15", () => {
  const initial = { blocks: [], adjustmentCount: 0 };
  const added = adjustBlocks(initial, null, { along: 0.2, across: 1 });
  const moved = adjustBlocks(added, 0, { along: 1.7, across: -1 });
  const removed = adjustBlocks(moved, 0, null);
  assert.equal(removed.adjustmentCount, 3);
  assert.deepEqual(initial.blocks, []);
  assert.deepEqual(moved.blocks, [{ along: 1.7, across: -1 }]);
  assert.equal(adjustBlocks(removed, 10, null), removed);
  const full = { blocks: Array.from({ length: 15 }, () => ({ along: 0, across: 0 })), adjustmentCount: 15 };
  assert.equal(adjustBlocks(full, null, { along: 0, across: 0 }), full);
});
test("block confirmation copies placements and contains neither pours nor client result", () => {
  const draft = { blocks: [{ along: 0.5, across: 1 }], adjustmentCount: 3 };
  const action = blockConfirmation("stage-1", 3, draft);
  assert.deepEqual(action, { actionType: "CONFIRM_MEASUREMENT", sourceId: "stage-1", selectedAnswer: 3, blocks: draft.blocks, adjustmentCount: 3 });
  assert.notEqual(action.blocks, draft.blocks);
  assert.ok(!("result" in action) && !("pours" in action));
});
test("capacity confirmation uses the reducer summary including overflow and no blocks", () => {
  let pouring = createPouringState(2);
  for (let index = 0; index < 3; index++) pouring = pourCup(pouring);
  assert.deepEqual(pourConfirmation("capacity", 2, pouring), { actionType: "CONFIRM_MEASUREMENT", sourceId: "capacity", selectedAnswer: 2, pours: { pouredCups: 2, overflowCount: 1, resetCount: 0 }, adjustmentCount: 3 });
});
test("renderer starts empty, uses MATCHING forest and exposes all stage controls", () => {
  const state = createInitialState(content);
  const horizontal = render(h(MeasurementGame, { content, state, assetUrls: {}, onAction() {} }));
  assert.match(horizontal, /Màn 1\/3/);
  assert.match(horizontal, /aria-label="Thêm một khối"/);
  assert.doesNotMatch(horizontal, /aria-label="Xác nhận số đo"/);
  assert.match(horizontal, /aria-label="Chọn số /);
  assert.doesNotMatch(horizontal, /class="measurement-block /);
  const vertical = render(h(MeasurementGame, { content, state: { ...state, solvedStageIds: [content.stages[0].id] }, assetUrls: {}, onAction() {} }));
  assert.match(vertical, /aria-label="Đo chiều cao"/);
  assert.doesNotMatch(vertical, /aria-label="Xác nhận số đo"/);
  const capacity = render(h(MeasurementGame, { content, state: { ...state, solvedStageIds: content.stages.slice(0, 2).map(s => s.id) }, assetUrls: {}, onAction() {} }));
  for (const text of ["measurement-cup-svg", "measurement-vessel-svg", "Rót một cốc", "Bớt một cốc nước", "Đổ hết nước"]) assert.ok(capacity.includes(text), text);
  assert.doesNotMatch(capacity, /measurement-cup-count/);
  assert.doesNotMatch(capacity, /aria-label="Xác nhận số đo"/);
  assert.equal(gameSceneTheme(content.gameType), gameSceneTheme("MATCHING"));
});
test("cropped picture uses exact bounds; absent bounds use contain", () => {
  const props = { assetId: "a", label: "Vật đo", assetUrls: { a: "/game-demo/apple.svg" } };
  const html = render(h(MeasurementPicture, { ...props, assetBounds: { a: { left: 0.25, top: 0.1, right: 0.75, bottom: 0.9 } } }));
  assert.match(html, /width:200%/);
  assert.match(html, /left:-50%/);
  assert.match(html, /object-fill/);
  assert.match(render(h(MeasurementPicture, props)), /object-contain/);
});
test("wrong confirmation stays at stage; correct confirmations progress to summary through engine", () => {
  const controller = createGameController(content);
  controller.dispatch(blockConfirmation(content.stages[0].id, 2, { blocks: [], adjustmentCount: 0 }));
  assert.equal(controller.getState().lastInteraction.result, "INCORRECT");
  assert.deepEqual(controller.getState().solvedStageIds, []);
  for (const stage of content.stages) {
    if (stage.kind === "CAPACITY") {
      let pouring = createPouringState(stage.capacityCups);
      for (let i = 0; i < stage.capacityCups; i++) pouring = pourCup(pouring);
      controller.dispatch(pourConfirmation(stage.id, stage.capacityCups, pouring));
    } else controller.dispatch(blockConfirmation(stage.id, stage.units, { blocks: Array.from({ length: stage.units }, (_, along) => ({ along, across: 0 })), adjustmentCount: stage.units }));
  }
  assert.equal(controller.getState().completed, true);
  assert.match(render(h(MeasurementGame, { content, state: controller.getState(), assetUrls: {}, onAction() {} })), /đo xong tất cả/);
});
test("measurement generation sends structured options, accepts deterministic response, rejects reordered stages", () => {
  const request = validateGameRequest({ gameType: content.gameType, prompt: "ignored free text", measurement: { stages: ["HORIZONTAL_LENGTH", "CAPACITY"], difficulty: "EASY" } });
  assert.equal(request.prompt, "Đo lường");
  assert.deepEqual(request.measurement.stages, ["HORIZONTAL_LENGTH", "CAPACITY"]);
  assert.throws(() => validateGameRequest({ ...request, measurement: { ...request.measurement, stages: ["CAPACITY", "HORIZONTAL_LENGTH"] } }));
  const response = { gameType: content.gameType, gameContent: content, generation: { requestId: "00000000-0000-4000-8000-000000000001", model: "measurement-v1", attempts: 0, reviewRequired: true, warnings: [], validatedAt: new Date().toISOString(), preview: { token: "preview-test", expiresAt: new Date(Date.now()+60000).toISOString() } } };
  assert.equal(parseGeneratedGame(response, content.gameType).gameContent.difficulty, "EASY");
  const html = render(h(MeasurementOptionsForm, { value: request.measurement, onChange() {} }));
  assert.match(html, /Thêm màn: Đo chiều cao/);
});


test("drawing geometry to pointer to snap to confirmation passes each stage at mobile and desktop sizes", () => {
  for (const width of [300, 1200]) for (const amount of [2, 4, 8, 10]) {
    const hard = gameContentSchema.parse({ ...content, difficulty: amount >= 8 ? "HARD" : "EASY", stages: content.stages.map((stage) => ({ ...stage, ...(stage.kind === "CAPACITY" ? { capacityCups: amount } : { units: amount }), options: amount === 10 ? [8, 9, 10] : [amount - 1, amount, amount + 1] })) });
    let state = createInitialState(hard);
    for (const stage of hard.stages) {
      let action;
      if (stage.kind === "CAPACITY") {
        let pouring = createPouringState(amount);
        for (let i = 0; i < amount; i++) pouring = pourCup(pouring);
        action = pourConfirmation(stage.id, amount, pouring);
      } else {
        const vertical = stage.kind === "VERTICAL_HEIGHT";
        const geometry = measurementBoardGeometry(width, 430, amount, vertical);
        const { origin, unit, object } = geometry;
        assert.ok(Math.abs((vertical ? object.height : object.width) - amount * unit) < 1e-8);
        assert.ok(Math.abs((vertical ? object.top + object.height : object.left) - (vertical ? origin.y : origin.x)) < 1e-8);
        let draft = { blocks: [], adjustmentCount: 0 };
        for (let i = 0; i < amount; i++) {
          const x = vertical ? origin.x + 9 : object.left + (i + 0.5) * unit + 2;
          const y = vertical ? object.top + object.height - (i + 0.5) * unit + 2 : origin.y - 9;
          const dropped = pixelToBlock(x, y, origin, unit, vertical);
          draft = adjustBlocks(draft, null, snapMeasurementBlock(dropped, draft.blocks));
        }
        assert.deepEqual(draft.blocks, Array.from({ length: amount }, (_, along) => ({ along, across: 0 })));
        action = blockConfirmation(stage.id, amount, draft);
      }
      const result = applyGameAction(hard, state, action, { eventId: crypto.randomUUID(), timestamp: new Date().toISOString() });
      assert.equal(result.interaction.result, "CORRECT", `${width}, ${stage.kind}, ${amount}`);
      assert.equal(result.state.solvedStageIds.length, state.solvedStageIds.length + 1);
      state = result.state;
    }
    assert.equal(state.completed, true);
  }
});

test("snapping avoids occupied cells but never fills gaps or reads the answer", () => {
  const blocks = [{ along: 0, across: 0 }, { along: 2, across: 0 }];
  assert.deepEqual(snapMeasurementBlock({ along: 0.1, across: 7 }, blocks), { along: 1, across: 0 });
  assert.deepEqual(snapMeasurementBlock({ along: 5.1, across: -7 }, blocks), { along: 5, across: 0 });
  assert.deepEqual(snapMeasurementBlock({ along: 0.2, across: 3 }, blocks, 0), { along: 0, across: 0 });
  assert.deepEqual(nextMeasurementBlock(blocks), { along: 1, across: 0 });
  assert.equal(blocks.length, 2);
});

test("selected stage assets survive validation and references to removed stages are refused", () => {
  const id = "00000000-0000-4000-8000-000000000001";
  const input = { gameType: content.gameType, prompt: "Đo lường", measurement: { stages: ["HORIZONTAL_LENGTH"], difficulty: "EASY", stageAssets: { HORIZONTAL_LENGTH: id } } };
  assert.deepEqual(validateGameRequest(input).measurement.stageAssets, { HORIZONTAL_LENGTH: id });
  assert.throws(() => validateGameRequest({ ...input, measurement: { ...input.measurement, stageAssets: { CAPACITY: id } } }));
  assert.throws(() => validateGameRequest({ ...input, measurement: { ...input.measurement, stageAssets: { HORIZONTAL_LENGTH: "invalid" } } }));
});


const choiceId = "00000000-0000-4000-8000-000000000001";
const fixtureChoices = () => ({ HORIZONTAL_LENGTH: [{ id: choiceId, name: "Xe tải", objectType: "TRUCK", image: { url: "https://media.example.test/truck.png?sig=unchanged", expiresIn: 900, expiresAt: new Date(Date.now() + 900000).toISOString(), visualBounds: { left: .1, top: .1, right: .9, bottom: .9 } } }], VERTICAL_HEIGHT: [], CAPACITY: [{ id: choiceId, name: "Bình", objectType: "JAR", image: null }] });

test("measurement assets GET is authenticated, parses bounds and preserves null images and empty stages", async () => {
  const choices = fixtureChoices();
  const api = new GameGenerationApi("fixture-token", "https://api.example.test", async (url, options) => {
    assert.equal(url, "https://api.example.test/api/v1/game-generation/measurement-assets");
    assert.equal(options.method, "GET");
    assert.equal(options.body, undefined);
    assert.equal(options.headers.Authorization, "Bearer fixture-token");
    return new Response(JSON.stringify({ success: true, data: choices }), { status: 200 });
  });
  const result = await api.measurementAssets();
  assert.deepEqual(result, choices);
  assert.equal(measurementChoicesExpireAt(result), Date.parse(choices.HORIZONTAL_LENGTH[0].image.expiresAt));
  const options = { stages: ["HORIZONTAL_LENGTH", "CAPACITY"], difficulty: "EASY", stageAssets: { HORIZONTAL_LENGTH: choiceId, CAPACITY: choiceId } };
  assert.equal(canGenerateMeasurement(options, result), true);
  assert.equal(canGenerateMeasurement({ ...options, stages: ["VERTICAL_HEIGHT"] }, result), false);
  const removed = removeMeasurementStage(options, "CAPACITY");
  assert.deepEqual(removed.stageAssets, { HORIZONTAL_LENGTH: choiceId });
  assert.deepEqual(options.stageAssets, { HORIZONTAL_LENGTH: choiceId, CAPACITY: choiceId });
  const html = render(h(MeasurementOptionsForm, { value: options, choices: result, onChange() {} }));
  for (const text of ["Xe tải", "Để hệ thống chọn", "Chưa đủ học liệu đo chiều cao"]) assert.ok(html.includes(text), text);
  assert.match(html, /aria-pressed="true"/);
});

test("malformed or expired choice images are rejected; unknown selections block generation", () => {
  const choices = fixtureChoices();
  assert.throws(() => parseMeasurementAssetChoices({ ...choices, CAPACITY: null }));
  assert.throws(() => parseMeasurementAssetChoices({ ...choices, HORIZONTAL_LENGTH: [{ ...choices.HORIZONTAL_LENGTH[0], image: { ...choices.HORIZONTAL_LENGTH[0].image, expiresAt: "2000-01-01T00:00:00.000Z" } }] }));
  assert.equal(canGenerateMeasurement({ stages: ["HORIZONTAL_LENGTH"], difficulty: "EASY", stageAssets: { HORIZONTAL_LENGTH: "00000000-0000-4000-8000-000000000002" } }, choices), false);
});

test("new asset rejection has an actionable Vietnamese message and stage selections are sent in POST", async () => {
  const input = { gameType: content.gameType, prompt: "Đo lường", measurement: { stages: ["HORIZONTAL_LENGTH"], difficulty: "EASY", stageAssets: { HORIZONTAL_LENGTH: choiceId } } };
  const api = new GameGenerationApi("fixture-token", "https://api.example.test", async (url, options) => {
    assert.match(url, /generate$/);
    assert.equal(options.method, "POST");
    assert.deepEqual(JSON.parse(options.body).measurement.stageAssets, input.measurement.stageAssets);
    return new Response(JSON.stringify({ code: "MEASUREMENT_ASSET_NOT_ALLOWED" }), { status: 422 });
  });
  await assert.rejects(api.generate(input), (error) => error.code === "MEASUREMENT_ASSET_NOT_ALLOWED" && error.message === "Học liệu đã chọn không còn dùng được, hãy chọn lại");
});

test("object keeps the picture's visible aspect, measures exactly units x unit and stays on the board", () => {
  assert.equal(visibleAspect(null, null), null);
  assert.equal(visibleAspect({ width: 0, height: 10 }, null), null);
  assert.equal(visibleAspect({ width: 400, height: 200 }, null), 2);
  // Half the width and the full height are visible: 200 x 200.
  assert.equal(visibleAspect({ width: 400, height: 200 }, { left: 0.25, top: 0, right: 0.75, bottom: 1 }), 1);
  for (const [width, height] of [[320, 380], [1200, 520]]) for (const units of [2, 5, 10]) for (const vertical of [false, true]) for (const aspect of [0.4, 1, 3, 6]) {
    const { unit, origin, object } = measurementBoardGeometry(width, height, units, vertical, aspect);
    const label = `${width}x${height} ${vertical ? "V" : "H"} ${units} ${aspect}`;
    assert.ok(Math.abs(object.width / object.height - aspect) < 1e-9, `aspect ${label}`);
    assert.ok(Math.abs((vertical ? object.height : object.width) - units * unit) < 1e-9, `length ${label}`);
    assert.ok(Math.abs((vertical ? object.top + object.height : object.left) - (vertical ? origin.y : origin.x)) < 1e-9, `start ${label}`);
    if (unit > 8) {
      assert.ok(object.left >= 0 && object.top >= 0 && object.left + object.width <= width + 1e-9 && object.top + object.height <= height + 1e-9, `inside ${label}`);
      // Blocks sit beside/below the object without covering it.
      if (vertical) assert.ok(origin.x - unit / 2 >= object.left + object.width, `gap ${label}`);
      else assert.ok(origin.y - unit / 2 >= object.top + object.height, `gap ${label}`);
    }
  }
});

test("a drop past the ruler stays visible and survives rotation", () => {
  for (const vertical of [false, true]) {
    for (const units of [2, 4, 10]) {
      let extent = 0;
      for (const [width, height] of [[1050, 440], [255, 250], [620, 180]]) {
        const { slots, unit, origin } = measurementBoardGeometry(width, height, units, vertical, null, extent);
        assert.ok(slots >= units && slots >= extent && slots <= 15);
        const last = snapMeasurementBlock({ along: 19, across: 3 }, [], null, slots);
        assert.equal(last.along, slots - 1);
        extent = last.along + 1;
        assert.ok(vertical ? origin.y - extent * unit >= 0 : origin.x + extent * unit <= width);
        assert.equal(snapMeasurementBlock(last, [last], null, slots).along, slots - 2);
      }
    }
  }
});
