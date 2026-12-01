import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { test } from "node:test";
import { gameContentSchema, gameInteractionSchema, applyGameAction, createInitialState, currentVoiceInstruction, getHintTargets, getGameContentAssetIds, GAME_TYPE_CRITERION } from "../dist/index.js";
const content = gameContentSchema.parse(JSON.parse(await readFile(new URL("../examples/game-content/spatial-position.v1.json", import.meta.url), "utf8")));
const identity = () => ({ eventId: crypto.randomUUID(), timestamp: "2026-12-01T09:00:00Z" });

test("spatial content has 1–5 unique questions, seven relations, distinct boxes and no difficulty", () => {
  assert.equal(GAME_TYPE_CRITERION.SPATIAL_POSITION, "47");
  assert.equal(getGameContentAssetIds(content).length, 3);
  for (const patch of [{ questions: [] }, { questions: Array(6).fill(content.questions[0]) }, { questions: [content.questions[0], content.questions[0]] }, { difficulty: "EASY" }, { boxes: { ...content.boxes, CLOSED: content.boxes.OPEN } }])
    assert.equal(gameContentSchema.safeParse({ ...content, ...patch }).success, false);
  assert.equal(gameInteractionSchema.safeParse({ schemaVersion: 1, ...identity(), actionType: "CONFIRM_SPATIAL_POSITION", sourceId: "q1", zoneId: "OUTSIDE", result: "CORRECT", attemptIndex: 1 }).success, false);
});

test("only confirmation scores; wrong stays, correction advances, final right completes; hints are unavailable", () => {
  let state = createInitialState(content);
  const confirm = (sourceId, zoneId) => applyGameAction(content, state, { actionType: "CONFIRM_SPATIAL_POSITION", sourceId, zoneId }, identity());
  assert.equal(confirm("q2", "INSIDE").interaction, null);
  assert.deepEqual(getHintTargets(content), []);
  assert.equal(applyGameAction(content, state, { actionType: "REQUEST_HINT", sourceId: "q1" }, identity()).interaction, null);
  let next = confirm("q1", "BEHIND");
  assert.equal(next.interaction.result, "INCORRECT"); state = next.state;
  next = confirm("q1", "FRONT"); assert.equal(next.interaction.attemptIndex, 2); state = next.state;
  next = confirm("q2", "INSIDE"); assert.equal(next.completedNow, true); state = next.state;
  assert.equal(confirm("q2", "INSIDE").interaction, null);
  assert.equal(currentVoiceInstruction(content, "q2"), content.questions[1].instruction);
});
