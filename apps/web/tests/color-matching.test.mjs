import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MATCHING_COLORS, applyGameAction, createInitialState, gameContentSchema } from "@lumikids/shared";
import { MatchingGame } from "../src/features/game-runtime/components/matching-game.tsx";
import { crossedIds, lineAnswer, liftFinger, moveTo, pressCell } from "../src/features/game-runtime/model/color-lines.ts";
import { MatchingKindPicker } from "../src/features/game-creation/color-matching-options.tsx";
import { validateGameRequest } from "../src/features/game-creation/api.ts";

// 5x5, every colour on its own row: balls in columns 1 and 4, the last column is free.
const content = gameContentSchema.parse({
  schemaVersion: 2, gameType: "MATCHING", relation: "COLOR", gridSize: 5, instruction: "Bé hãy nối hai màu giống nhau nhé!",
  sourceItems: MATCHING_COLORS.slice(0, 5).map(({ color }, i) => ({ id: `source-${i + 1}`, color, cell: i * 5 })),
  targetItems: MATCHING_COLORS.slice(0, 5).map(({ color }, i) => ({ id: `target-${i + 1}`, color, cell: i * 5 + 3 })),
  pairs: [0, 1, 2, 3, 4].map((i) => ({ sourceId: `source-${i + 1}`, targetId: `target-${i + 1}`, path: [0, 1, 2, 3].map((c) => i * 5 + c) })),
  completionRule: "ALL_PAIRS_CORRECT",
});
const fresh = createInitialState(content);
const join = (state, path) => applyGameAction(content, state, { actionType: "MATCH_DROP", ...lineAnswer(content, path), path }, { eventId: crypto.randomUUID(), timestamp: "2026-12-11T08:00:00.000Z" }).state;
const render = (state) => renderToStaticMarkup(createElement(MatchingGame, { content, state, assetUrls: {}, onAction() {}, presentationSeed: "seed" }));

test("the board shows 25 cells and two clay balls of every colour, named for screen readers", () => {
  const html = render(fresh);
  assert.equal(html.match(/class="color-cell"/g).length, 25);
  assert.equal(html.match(/<img[^>]*red\.webp/g).length, 2);
  assert.match(html, /aria-label="Màu đỏ, hàng 1, cột 1"/);
  assert.match(html, /aria-label="Màu đỏ, hàng 1, cột 4"/);
  assert.doesNotMatch(html, /class="color-rope"/);
});

test("before the first try a hand shows how to pull, without giving a whole line away", () => {
  assert.match(render(fresh), /class="color-demo-rope"[^>]*points="0\.5,0\.5 1\.5,0\.5 2\.5,0\.5"/);
  assert.match(render(fresh), /color-demo-hand/);
  assert.doesNotMatch(render(join(fresh, [0, 1, 2, 3])), /color-demo/);
});

test("a joined line is drawn through its cells and its balls can still be drawn again", () => {
  const html = render(join(fresh, [0, 1, 2, 3]));
  assert.match(html, /points="0\.5,0\.5 1\.5,0\.5 2\.5,0\.5 3\.5,0\.5"/);
  assert.match(html, /aria-label="Màu đỏ, hàng 1, cột 1, đã nối"/);
  assert.doesNotMatch(html, /<button[^>]*disabled/);
});

test("a line starts on a ball, continues from where the finger was lifted, and nowhere else", () => {
  assert.deepEqual(pressCell(content, null, 0), [0]);
  assert.equal(pressCell(content, null, 1), null);
  assert.deepEqual(pressCell(content, [0, 1], 2), [0, 1, 2]);
  assert.deepEqual(pressCell(content, [0, 1, 2], 1), [0, 1]);
  assert.deepEqual(pressCell(content, [0, 1], 13), [13]);
  // Tapping the other ball of the colour must not draw the line for the child.
  assert.deepEqual(pressCell(content, [0], 3), [3]);
  assert.deepEqual(pressCell(content, [0, 1, 2], 3), [0, 1, 2, 3]);
});

test("the line follows the finger cell by cell, goes back with it and never enters another ball", () => {
  assert.deepEqual(moveTo(content, [0], 2), [0, 1, 2]);
  assert.deepEqual(moveTo(content, [0, 1], 12), [0, 1, 6, 11, 12]);
  assert.deepEqual(moveTo(content, [0, 1, 2], 0), [0]);
  assert.deepEqual(moveTo(content, [0], 5), [0]);
  assert.deepEqual(moveTo(content, [0, 1, 2], 4), [0, 1, 2, 3]);
});

test("only a finger lifted on a ball gives an answer, right or wrong", () => {
  assert.deepEqual(lineAnswer(content, [3, 2, 1, 0]), { sourceId: "source-1", targetId: "target-1" });
  assert.deepEqual(lineAnswer(content, [0, 5]), { sourceId: "source-1", targetId: "target-2" });
  assert.equal(lineAnswer(content, [0, 1]), null);
  assert.equal(lineAnswer(content, [0]), null);
});

test("an unfinished line never takes away a joined one", () => {
  const state = join(fresh, [5, 6, 7, 8]);
  assert.deepEqual([...crossedIds(content, state, [0, 1, 6])], ["source-2"]);
  assert.deepEqual(liftFinger(content, state, [0, 1, 6]), [0, 1]);
  assert.equal(liftFinger(content, state, [5, 6]), null);
  assert.deepEqual(liftFinger(content, state, [0]), [0]);
});

test("the adult chooses the kind of matching, then only the age group", () => {
  const html = renderToStaticMarkup(createElement(MatchingKindPicker, { value: { colorAgeGroupId: "AGE_4_5", difficulty: "HARD" }, onChange() {} }));
  for (const text of ["Con vật với bóng", "Nối dây cùng màu", "3–4 tuổi", "5 màu · bàn 5×5", "7 màu · bàn 6×6", "9 màu · bàn 7×7"]) assert.match(html, new RegExp(text));
  for (const text of ["Dễ", "Trung bình", "Khó"]) assert.match(html, new RegExp(text));
  assert.equal(html.match(/checked=""/g).length, 3);
  const oneChild = renderToStaticMarkup(createElement(MatchingKindPicker, { value: { colorAgeGroupId: "AGE_4_5", difficulty: "HARD" }, onChange() {}, fixedAgeGroupId: "AGE_4_5" }));
  assert.doesNotMatch(oneChild, /5 màu|9 màu/);
  assert.deepEqual(
    validateGameRequest({ gameType: "MATCHING", prompt: "x", matching: { colorAgeGroupId: "AGE_4_5", difficulty: "HARD" } }),
    { gameType: "MATCHING", prompt: "Nối cùng màu", matching: { colorAgeGroupId: "AGE_4_5", difficulty: "HARD" } },
  );
});
