import assert from "node:assert/strict";
import test from "node:test";
import {
  MATCHING_COLORS, MATCHING_COLOR_COUNT_BY_AGE, MATCHING_COLOR_GRID_BY_AGE, applyGameAction, createInitialState, fixedDifficulty,
  gameContentSchema, gameContentStructureSchema, getGameContentAssetIds, getHintTargets, matchingColorAgeGroupId,
  matchingColorOptionsSchema,
} from "../dist/index.js";

/** Every colour runs straight across its own row; the last columns of the 5x5 board stay free. */
const content = () => {
  const colors = MATCHING_COLORS.slice(0, 5).map((entry) => entry.color);
  return {
    schemaVersion: 2, gameType: "MATCHING", relation: "COLOR", gridSize: 5,
    instruction: "Bé hãy nối hai màu giống nhau nhé!",
    sourceItems: colors.map((color, i) => ({ id: `left-${i + 1}`, color, cell: i * 5 })),
    targetItems: colors.map((color, i) => ({ id: `right-${i + 1}`, color, cell: i * 5 + 3 })),
    pairs: colors.map((_, i) => ({ sourceId: `left-${i + 1}`, targetId: `right-${i + 1}`, path: [0, 1, 2, 3].map((c) => i * 5 + c) })),
    completionRule: "ALL_PAIRS_CORRECT",
  };
};
const row = (i) => [0, 1, 2, 3].map((c) => (i - 1) * 5 + c);
const act = (game, state, from, to, path) =>
  applyGameAction(game, state, { actionType: "MATCH_DROP", sourceId: `left-${from}`, targetId: `right-${to}`, path }, { eventId: crypto.randomUUID(), timestamp: "2026-12-11T08:00:00.000Z" });
const refused = (change) => { const game = content(); change(game); assert.equal(gameContentSchema.safeParse(game).success, false); };

test("each age group has its own number of colours and its own board", () => {
  assert.deepEqual(MATCHING_COLOR_COUNT_BY_AGE, { AGE_3_4: 5, AGE_4_5: 7, AGE_5_6: 9 });
  assert.deepEqual(MATCHING_COLOR_GRID_BY_AGE, { AGE_3_4: 5, AGE_4_5: 6, AGE_5_6: 7 });
  const game = gameContentSchema.parse(content());
  assert.ok(gameContentStructureSchema.safeParse(game).success);
  assert.equal(matchingColorAgeGroupId(game), "AGE_3_4");
  assert.deepEqual(getGameContentAssetIds(game), []);
  assert.equal(matchingColorOptionsSchema.safeParse({ colorAgeGroupId: "AGE_2_3", difficulty: "EASY" }).success, false);
  assert.equal(matchingColorOptionsSchema.safeParse({ colorAgeGroupId: "AGE_3_4" }).success, false);
  assert.equal(matchingColorOptionsSchema.safeParse({ colorAgeGroupId: "AGE_3_4", difficulty: "HARD" }).success, true);
  assert.equal(fixedDifficulty(game), null);
  assert.equal(fixedDifficulty(gameContentSchema.parse({ ...content(), difficulty: "HARD" })), "HARD");
});

test("a board that breaks the colour rules or cannot be solved is refused", () => {
  assert.equal(gameContentSchema.safeParse(content()).success, true);
  refused((g) => { g.gridSize = 6; });
  refused((g) => { g.sourceItems[1].color = "RED"; });
  refused((g) => { [g.pairs[0].targetId, g.pairs[1].targetId] = ["right-2", "right-1"]; });
  refused((g) => { g.pairs.pop(); });
  refused((g) => { g.sourceItems[0].cell = 5; }); // two balls on one cell
  refused((g) => { g.pairs[0].path = [0, 1, 3]; }); // jumps
  refused((g) => { g.pairs[0].path = [0, 1, 6, 7, 2, 3]; }); // crosses the line of the next colour
  refused((g) => { g.pairs[0].path = [0, 1, 2]; }); // stops early
});

test("a line joins a pair from either ball, and only along the free cells", () => {
  const game = gameContentSchema.parse(content());
  const start = createInitialState(game);
  const joined = act(game, start, 1, 1, row(1));
  assert.equal(joined.interaction.result, "CORRECT");
  assert.deepEqual(joined.interaction.path, row(1));
  assert.deepEqual(joined.state.matches, [{ sourceId: "left-1", targetId: "right-1", path: row(1) }]);
  assert.equal(act(game, start, 1, 1, [...row(1)].reverse()).interaction.result, "CORRECT");
  for (const path of [undefined, [0, 3], [0, 1, 2], [1, 2, 3], [0, 5, 6, 1, 2, 3], [0, 1, 0, 1, 2, 3], [0, 1, 2, 3, 4]])
    assert.equal(act(game, start, 1, 1, path).interaction, null, JSON.stringify(path));
  // Cell 4 and cell 5 have neighbouring numbers but are on different rows.
  assert.equal(act(game, start, 1, 2, [3, 4, 5]).interaction, null);
});

test("reaching a ball of another colour is a wrong answer and leaves the board as it was", () => {
  const game = gameContentSchema.parse(content());
  const wrong = act(game, createInitialState(game), 1, 2, [0, 5]);
  assert.equal(wrong.interaction.result, "INCORRECT");
  assert.deepEqual(wrong.state.matches, []);
});

test("a new line removes the line it crosses, so the game ends only with every pair joined at once", () => {
  const game = gameContentSchema.parse(content());
  let state = act(game, createInitialState(game), 2, 2, row(2)).state;
  state = act(game, state, 1, 1, [0, 1, 6, 7, 2, 3]).state;
  assert.deepEqual(state.matches.map((pair) => pair.sourceId), ["left-1"]);
  for (const i of [3, 4, 5]) state = act(game, state, i, i, row(i)).state;
  assert.equal(state.completed, false);
  state = act(game, state, 2, 2, row(2)).state; // now cuts colour 1
  assert.equal(state.completed, false);
  const last = act(game, state, 1, 1, row(1));
  assert.equal(last.completedNow, true);
  assert.deepEqual(getHintTargets(game)[0], { taskId: "left-1", targetIds: ["right-1"] });
});
