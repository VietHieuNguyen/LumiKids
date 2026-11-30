import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { applyGameAction, createInitialState } from "@lumikids/shared";
import { demoContents } from "../src/features/game-runtime/demo-content.ts";
import { ShapeRecognitionGame } from "../src/features/game-runtime/components/shape-recognition-game.tsx";
import { parseGeneratedGame } from "../src/features/game-creation/api.ts";
import { gameTypeLabels } from "../src/features/game-library/labels.ts";

const content = demoContents.SHAPE_RECOGNITION;

test("renders the current question, its progress and options named by shape", () => {
  const html = render(h(ShapeRecognitionGame, { content, state: createInitialState(content), assetUrls: {}, onAction() {} }));
  assert.match(html, /Câu 1\/2/);
  assert.match(html, /aria-label="Hình tròn"/);
  assert.match(html, /aria-label="Hình tam giác"/);
  assert.equal(gameTypeLabels.SHAPE_RECOGNITION, "Nhận biết hình");
});

test("a pick goes to the engine: wrong stays, right moves to the next question, then done", () => {
  let state = createInitialState(content);
  const pick = (sourceId, targetId) =>
    applyGameAction(content, state, { actionType: "SELECT_SHAPE", sourceId, targetId }, { eventId: crypto.randomUUID(), timestamp: new Date().toISOString() });
  let step = pick("q1", "q1-o1");
  assert.equal(step.interaction.result, "INCORRECT");
  state = step.state;
  assert.match(render(h(ShapeRecognitionGame, { content, state, assetUrls: {}, onAction() {} })), /Bé thử chọn lại/);
  state = pick("q1", "q1-o2").state;
  assert.match(render(h(ShapeRecognitionGame, { content, state: { ...state, lastInteraction: null }, assetUrls: {}, onAction() {} })), /Câu 2\/2/);
  step = pick("q2", "q2-o1");
  assert.equal(step.completedNow, true);
  assert.match(render(h(ShapeRecognitionGame, { content, state: { ...step.state, lastInteraction: null }, assetUrls: {}, onAction() {} })), /xong tất cả/);
});

test("generated games keep the unavailable object names for review", () => {
  const response = {
    gameType: "SHAPE_RECOGNITION",
    gameContent: content,
    generation: {
      requestId: "00000000-0000-4000-8000-000000000001",
      model: "fixture",
      attempts: 1,
      reviewRequired: true,
      warnings: ["SHAPE_OBJECTS_UNAVAILABLE"],
      unavailableRequests: ["xúc xắc"],
      validatedAt: new Date().toISOString(),
      preview: { token: "preview", expiresAt: new Date(Date.now() + 60000).toISOString() },
    },
  };
  assert.deepEqual(parseGeneratedGame(response, "SHAPE_RECOGNITION").generation.unavailableRequests, ["xúc xắc"]);
  assert.throws(() => parseGeneratedGame({ ...response, generation: { ...response.generation, unavailableRequests: [42] } }, "SHAPE_RECOGNITION"));
});


test("only the engine-picked wrong option shakes and correct selection celebrates before advancing", () => {
  const initial = createInitialState(content);
  const step = applyGameAction(content, initial, { actionType: "SELECT_SHAPE", sourceId: "q1", targetId: "q1-o1" }, { eventId: crypto.randomUUID(), timestamp: new Date().toISOString() });
  const wrong = render(h(ShapeRecognitionGame, { content, state: step.state, assetUrls: {}, onAction() {} }));
  assert.equal(wrong.match(/shape-option is-incorrect/g)?.length, 1);
  assert.match(wrong, /Câu 1\/2/);
  const right = applyGameAction(content, step.state, { actionType: "SELECT_SHAPE", sourceId: "q1", targetId: "q1-o2" }, { eventId: crypto.randomUUID(), timestamp: new Date().toISOString() });
  const html = render(h(ShapeRecognitionGame, { content, state: right.state, assetUrls: {}, onAction() {} }));
  assert.match(html, /is-celebrating/);
  assert.match(html, /is-correct/);
  assert.match(html, /disabled=""/);
});


test("shape pictures keep intrinsic proportions instead of stretching to the card", async () => {
  const { shapeCropViewBox, ShapePicture } = await import("../src/features/game-runtime/components/shape-picture.tsx");
  assert.equal(shapeCropViewBox(1000, 500, { left: .1, top: .2, right: .5, bottom: 1 }), "100 100 400 400");
  assert.equal(shapeCropViewBox(1000, 500, { left: .1, top: .2, right: .9, bottom: 1 }), "100 100 800 400");
  const html = render(h(ShapePicture, { assetId: "circle", label: "Hình tròn", assetUrls: { circle: "/game-demo/shape-circle.svg" }, assetBounds: { circle: { left: 0, top: 0, right: 1, bottom: 1 } } }));
  assert.match(html, /shape-preserved-picture/);
  assert.doesNotMatch(html, /object-fill/);
});
