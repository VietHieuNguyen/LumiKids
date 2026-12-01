import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { SPATIAL_ZONES, spatialZones, snapZone, scenePoint, releaseZone, boxStateForZone } from "../src/features/game-runtime/model/spatial-zones.ts";
import { SpatialScene } from "../src/features/game-runtime/components/spatial-scene.tsx";
import { SpatialPositionOptions, spatialChoiceGroups, spatialPrompt } from "../src/features/game-creation/spatial-position-options.tsx";
import { spatialAssetChoices, spatialFrontPolygon } from "../src/features/game-creation/spatial-assets.ts";
import { GameCreator, gameCreationOptions } from "../src/features/game-creation/game-creator.tsx";
import { GameGenerationApi, validateGameRequest, parseGeneratedGame } from "../src/features/game-creation/api.ts";
import { createGameCreationController } from "../src/features/game-creation/controller.ts";
import { SpatialPositionGame } from "../src/features/game-runtime/components/spatial-position-game.tsx";
import { demoContents } from "../src/features/game-runtime/demo-content.ts";
import { createInitialState } from "@lumikids/shared";

test("seven independent zones hit their anchors identically at mobile and desktop sizes", () => {
  for (const width of [360, 768, 1280]) {
    const rect = { left: 18, top: 72, width, height: width * .75 };
    for (const zone of spatialZones) {
      const point = scenePoint({ x: rect.left + zone.anchor.x * rect.width, y: rect.top + zone.anchor.y * rect.height }, rect);
      assert.equal(snapZone(point)?.zoneId, zone.zoneId);
    }
  }
  assert.equal(scenePoint({ x: 0, y: 0 }, { left: 0, top: 0, width: 0, height: 0 }), null);
});

test("wrong zones stay selected; dropping outside restores the prior position; nothing scores on drag", () => {
  let selected = null;
  for (const zone of spatialZones) selected = releaseZone(selected, zone.anchor);
  assert.equal(selected, "INSIDE");
  assert.equal(releaseZone(selected, { x: -1, y: -1 }), "INSIDE");
  assert.equal(releaseZone(null, { x: 1, y: 0 }), null);
  assert.equal(releaseZone("LEFT", null), "LEFT");
  assert.equal(snapZone({ x: NaN, y: .5 }), null);
  assert.equal(boxStateForZone("INSIDE"), "OPEN");
  assert.equal(boxStateForZone("BEHIND"), "CLOSED");
});

test("reads actual metadata rather than inferring box state from objectType or display name", () => {
  const box = { id: "box", name: "OPEN_CARDBOARD_BOX", objectType: "CARDBOARD_BOX", status: "ACTIVE", attributes: {} };
  assert.equal(spatialAssetChoices([box]).open, undefined);
  const open = { ...box, attributes: { spatialRole: "REFERENCE_BOX", boxState: "OPEN" } };
  assert.equal(spatialAssetChoices([open]).open, open);
  assert.equal(spatialAssetChoices([{ ...open, status: "INACTIVE" }]).open, undefined);
  assert.equal(spatialFrontPolygon({ attributes: { spatialFrontPolygon: [{ x: NaN, y: .2 }, { x: 0, y: 0 }, { x: 1, y: 1 }] } }), undefined);
  const animal = { ...box, id: "lion", attributes: { category: "ANIMAL", variant: "NORMAL" } };
  assert.deepEqual(spatialAssetChoices([animal, { ...animal, attributes: { category: "ANIMAL", variant: "SHADOW" } }]).animals, [animal]);
  const orange = { ...box, id: "orange", attributes: { category: "FRUIT", variant: "NORMAL" } };
  const number = { ...box, id: "three", attributes: { category: "NUMBER", variant: "NORMAL" } };
  assert.deepEqual(spatialAssetChoices([animal, orange, number]).animals, [animal, orange]);
});

test("scene displays the supplied question, all seven targets and no hint or preselected answer", () => {
  let confirmations = 0;
  const html = render(h(SpatialScene, {
    animal: { assetId: "lion", label: "Con sư tử" }, boxes: { OPEN: "open", CLOSED: "closed" },
    assetUrls: {}, instruction: "Bé đặt con sư tử phía trước hộp nhé!", progress: { current: 2, total: 5 },
    onReadInstruction() {}, onConfirm() { confirmations++; },
  }));
  // Pictures and icons only: the request is spoken; its words stay for screen readers.
  assert.match(html, /class="sr-only">Bé đặt con sư tử phía trước hộp nhé! \(2\/5\)/);
  assert.match(html, /aria-label="Xong"/);
  assert.match(html, /aria-label="Làm lại"/);
  assert.doesNotMatch(html, />Nghe lại<|>Hoàn thành<|>Làm lại</);
  assert.equal((html.match(/class="spatial-zone /g) ?? []).length, 7);
  assert.doesNotMatch(html, /REQUEST_HINT|is-correct|is-hovered/);
  assert.equal(confirmations, 0);
});

test("five-question editor offers teacher prompts and disables adding a sixth question", () => {
  const html = render(h(SpatialPositionOptions, {
    animals: [{ id: "lion", name: "con sư tử" }],
    value: Array.from({ length: 5 }, (_, index) => ({ id: String(index), animalAssetId: "lion", zoneId: "FRONT" })),
    onChange() {}, onPreview() {},
  }));
  assert.match(html, /Hãy dùng học liệu con sư tử, sắp xếp vị trí của nó ở phía trước vật chuẩn\./);
  assert.deepEqual(
    spatialChoiceGroups([{ id: "c", name: "Quả cam", category: "FRUIT" }, { id: "b", name: "Quả bóng", category: "TOY" }, { id: "a", name: "Con mèo", category: "ANIMAL" }]).map((group) => [group.label, group.choices.map((choice) => choice.name)]),
    [["Con vật", ["Con mèo"]], ["Hoa quả", ["Quả cam"]], ["Đồ vật", ["Quả bóng"]]],
  );
  assert.match(html, /disabled="">\+ Thêm phiên \(5\/5\)/);
  assert.equal((html.match(/<fieldset/g) ?? []).length, 5);
  for (const zone of SPATIAL_ZONES) assert.ok(spatialPrompt("con sư tử", zone).includes("vật chuẩn"));
});

test("the real create screen lists spatial position and validates 1–5 configured questions", () => {
  assert.ok(gameCreationOptions.some((option) => option.type === "SPATIAL_POSITION"));
  const html = render(h(GameCreator, { api: new GameGenerationApi("fixture"), onUnauthorized() {} }));
  assert.match(html, /Vị trí trong không gian/);
  const spatialPosition = { questions: [{ animalAssetId: crypto.randomUUID(), zoneId: "FRONT" }] };
  assert.deepEqual(validateGameRequest({ gameType: "SPATIAL_POSITION", prompt: "x", spatialPosition }).spatialPosition, spatialPosition);
  assert.throws(() => validateGameRequest({ gameType: "SPATIAL_POSITION", prompt: "x", spatialPosition: { questions: [] } }));
});

test("a generated spatial preview uses the regular draft and post-preview difficulty flow", async () => {
  const content = demoContents.SPATIAL_POSITION;
  const generated = { gameType: "SPATIAL_POSITION", gameContent: content, generation: { requestId: crypto.randomUUID(), model: "deterministic", attempts: 0, reviewRequired: true, warnings: [], validatedAt: new Date().toISOString(), preview: { token: "fixture-proof", expiresAt: new Date(Date.now() + 60000).toISOString() } } };
  assert.equal(parseGeneratedGame(generated, "SPATIAL_POSITION").gameContent.gameType, "SPATIAL_POSITION");
  const calls = [];
  const controller = createGameCreationController({ async generate(input) { calls.push(input); return generated; } });
  const spatialPosition = { questions: content.questions.map((question) => ({ animalAssetId: question.animal.assetId, zoneId: question.zoneId })) };
  assert.equal(await controller.generate({ gameType: "SPATIAL_POSITION", prompt: "x", spatialPosition }), true);
  assert.equal(controller.getSnapshot().draft.difficulty, null);
  controller.setDifficulty("MEDIUM");
  assert.equal(controller.getSnapshot().draft.difficulty, "MEDIUM");
  assert.equal(calls.length, 1);
  const html = render(h(SpatialPositionGame, { content, state: createInitialState(content), assetUrls: {}, onAction() {} }));
  assert.match(html, /Bé hãy đặt con sư tử phía trước chiếc hộp nhé!/);
});
