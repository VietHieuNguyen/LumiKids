import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { applyGameAction, createInitialState, currentTimeSequenceStage, timeSequenceStageSpec, timeSequenceStageSpecSchema } from "@lumikids/shared";
import { demoContents, demoAssetUrls } from "../src/features/game-runtime/demo-content.ts";
import { TimeSequenceGame } from "../src/features/game-runtime/components/time-sequence-game.tsx";
import { placeTimeCard, timeSequenceConfirmation } from "../src/features/game-runtime/model/time-sequence-placements.ts";
import { GameGenerationApi, parseGeneratedGame, validateGameRequest } from "../src/features/game-creation/api.ts";
import { createGameCreationController } from "../src/features/game-creation/controller.ts";
import {
  INITIAL_TIME_SEQUENCE_STAGES,
  TimeSequenceOptionsForm,
  TimeSequenceWarnings,
  TimeSequenceEditor,
  addTimeSequenceStage,
  moveTimeSequenceStage,
  removeTimeSequenceStage,
  timeSequenceStageSpecs,
  timeSequenceStagesIssue,
  toggleWeekTrainDay,
} from "../src/features/game-creation/time-sequence-options.tsx";
import { SaveGamePanel } from "../src/features/game-library/save-game-panel.tsx";

const content = demoContents.TIME_SEQUENCE;
const [train, diary] = content.stages;
const renderGame = (state = createInitialState(content)) => render(h(TimeSequenceGame, { content, state, assetUrls: demoAssetUrls, onAction() {} }));
const event = () => ({ eventId: crypto.randomUUID(), timestamp: new Date().toISOString() });
function generated(attempts = 0) {
  return { gameType: "TIME_SEQUENCE", gameContent: content, generation: { requestId: crypto.randomUUID(), model: "deterministic", attempts, reviewRequired: true, warnings: [], validatedAt: new Date().toISOString(), preview: { token: crypto.randomUUID(), expiresAt: new Date(Date.now() + 3600000).toISOString() } } };
}
test("week train shows fixed seven wagons, ordered tray, empty slots without manual confirmation button", () => {
  const html = renderGame();
  assert.match(html, /Màn 1\/2/);
  assert.equal((html.match(/aria-label="Toa /g) ?? []).length, 7);
  assert.ok(html.indexOf('data-time-card="FRIDAY"') < html.indexOf('data-time-card="WEDNESDAY"'));
  assert.doesNotMatch(html, /aria-label="Xác nhận"/);
  assert.equal(timeSequenceConfirmation(train, {}), null);
  // Days are shown as numbers (children do not read words yet); the full name stays for screen readers.
  const numbers = [...html.matchAll(/class="time-day-number"[^>]*>([^<]+)</g)].map((match) => match[1]);
  assert.ok(numbers.includes("2") && numbers.includes("CN"));
  assert.ok(numbers.every((text) => /^([2-7]|CN|\?)$/.test(text)));
  assert.match(html, /aria-label="Toa 1: Thứ Hai"/);
});
test("placements move, swap and return without duplicates; confirmation is a single engine action", () => {
  let placed = placeTimeCard({}, "FRIDAY", "WEDNESDAY");
  assert.equal(timeSequenceConfirmation(train, placed), null);
  placed = placeTimeCard(placed, "WEDNESDAY", "FRIDAY");
  placed = placeTimeCard(placed, "FRIDAY", "FRIDAY");
  assert.deepEqual(placed, { WEDNESDAY: "WEDNESDAY", FRIDAY: "FRIDAY" });
  assert.deepEqual(timeSequenceConfirmation(train, placed), { actionType: "CONFIRM_TIME_SEQUENCE", sourceId: train.id, placements: [{ slotId: "WEDNESDAY", cardId: "WEDNESDAY" }, { slotId: "FRIDAY", cardId: "FRIDAY" }] });
  assert.deepEqual(placeTimeCard(placed, "FRIDAY", null), { WEDNESDAY: "WEDNESDAY" });
  // A tray card displaces the old card to the tray, rather than duplicating it.
  assert.deepEqual(placeTimeCard(placed, "MONDAY", "FRIDAY"), { WEDNESDAY: "WEDNESDAY", FRIDAY: "MONDAY" });
});
test("engine owns scoring: wrong stays, right advances to diary, final confirmation completes", () => {
  let state = createInitialState(content);
  let step = applyGameAction(content, state, timeSequenceConfirmation(train, { WEDNESDAY: "FRIDAY", FRIDAY: "WEDNESDAY" }), event());
  assert.equal(step.interaction.result, "INCORRECT");
  state = step.state;
  assert.equal(currentTimeSequenceStage(content, state).id, train.id);
  assert.match(renderGame(state), /Bé thử xếp lại/);
  step = applyGameAction(content, state, timeSequenceConfirmation(train, { WEDNESDAY: "WEDNESDAY", FRIDAY: "FRIDAY" }), event());
  assert.equal(step.interaction.result, "CORRECT");
  state = step.state;
  assert.equal(currentTimeSequenceStage(content, state).id, diary.id);
  const html = renderGame({ ...state, lastInteraction: null });
  assert.match(html, /Màn 2\/2/);
  assert.match(html, /Hôm qua/);
  assert.match(html, /Hôm nay/);
  assert.match(html, /Ngày mai/);
  assert.ok(html.indexOf('data-time-card="activity-ball"') < html.indexOf('data-time-card="activity-cat"'));
  const wrong = { YESTERDAY: diary.cards[0].id, TODAY: diary.cards[1].id, TOMORROW: diary.cards[2].id };
  step = applyGameAction(content, state, timeSequenceConfirmation(diary, wrong), event());
  assert.equal(step.interaction.result, "INCORRECT");
  step = applyGameAction(content, step.state, timeSequenceConfirmation(diary, diary.answer), event());
  assert.equal(step.interaction.result, "CORRECT");
  assert.equal(step.completedNow, true);
  assert.match(renderGame({ ...step.state, lastInteraction: null }), /hoàn thành tất cả/);
});
test("stage requests require structured stages and preserve unchanged cards and card order", () => {
  assert.throws(() => validateGameRequest({ gameType: "TIME_SEQUENCE", prompt: "  Chuyến tàu  " }), /một đến hai mươi màn/);
  const specs = content.stages.map(timeSequenceStageSpec);
  assert.deepEqual(specs[0].cards, train.cards);
  assert.deepEqual(specs[1].cardOrder, diary.cards.map((card) => card.assetId));
  assert.equal(timeSequenceStageSpecSchema.safeParse(specs[1]).success, true);
  assert.deepEqual(validateGameRequest({ gameType: "TIME_SEQUENCE", prompt: "edit", timeSequence: { stages: specs } }), { gameType: "TIME_SEQUENCE", prompt: "Thứ tự thời gian", timeSequence: { stages: specs } });
  assert.throws(() => validateGameRequest({ gameType: "TIME_SEQUENCE", prompt: "edit", timeSequence: { stages: [] } }));
  assert.throws(() => validateGameRequest({ gameType: "TIME_SEQUENCE", prompt: "edit", timeSequence: { stages: [{ mode: "WEEK_TRAIN", missingDays: ["MONDAY", "TUESDAY"], cardCount: 1 }] } }));
  assert.throws(() => validateGameRequest({ gameType: "TIME_SEQUENCE", prompt: "edit", timeSequence: { stages: [{ mode: "DAILY_TIMELINE", activities: { YESTERDAY: diary.cards[0].assetId, TODAY: diary.cards[0].assetId, TOMORROW: diary.cards[1].assetId } }] } }));
});
test("response parser requires deterministic attempts === 0 and keeps warnings", () => {
  const value = generated(0);
  value.generation.unavailableRequests = ["tưới cây"];
  assert.deepEqual(parseGeneratedGame(value, "TIME_SEQUENCE").generation.unavailableRequests, ["tưới cây"]);
  assert.throws(() => parseGeneratedGame(generated(1), "TIME_SEQUENCE"), { code: "INVALID_RESPONSE" });
  assert.throws(() => parseGeneratedGame(generated(2), "TIME_SEQUENCE"), { code: "INVALID_RESPONSE" });
});
test("controller renews draft and preview proof, leaves difficulty local and retains old draft on failure", async () => {
  let calls = 0;
  const controller = createGameCreationController({ async generate() { calls++; if (calls === 3) throw new Error("fixture unavailable"); return generated(0); } });
  const initialRequest = { gameType: "TIME_SEQUENCE", prompt: "Thứ tự thời gian", timeSequence: { stages: [{ mode: "WEEK_TRAIN", missingDays: ["WEDNESDAY", "FRIDAY"], cardCount: 5 }] } };
  await controller.generate(initialRequest);
  const first = controller.getSnapshot().draft;
  assert.equal(first.difficulty, null);
  controller.setDifficulty("HARD");
  assert.equal(controller.getSnapshot().draft.difficulty, "HARD");
  assert.equal(calls, 1);
  const request = { gameType: "TIME_SEQUENCE", prompt: "Thứ tự thời gian", timeSequence: { stages: content.stages.map(timeSequenceStageSpec) } };
  assert.equal(await controller.generate(request), true);
  const second = controller.getSnapshot().draft;
  assert.notEqual(second.game.generation.preview.token, first.game.generation.preview.token);
  assert.equal(second.revision, 2);
  assert.equal(await controller.generate(request), false);
  assert.equal(controller.getSnapshot().draft, second);
});
test("activity choices load through authorized endpoint with signed-image parsing", async () => {
  let request;
  const image = { url: "https://media.example.test/picture.png", expiresAt: new Date(Date.now() + 900000).toISOString(), expiresIn: 900, visualBounds: null };
  const api = new GameGenerationApi("test-token", "https://api.example.test", async (url, init) => {
    request = { url, init };
    return Response.json({ success: true, data: [{ id: diary.cards[0].assetId, name: "Bóng", objectType: "BALL", phrase: "chơi bóng", image }] });
  });
  const choices = await api.timeSequenceAssets();
  assert.match(request.url, /\/time-sequence-assets$/);
  assert.equal(request.init.method, "GET");
  assert.equal(request.init.headers.Authorization, "Bearer test-token");
  assert.equal(choices[0].phrase, "chơi bóng");
  assert.equal(choices[0].image.url, image.url);
});
test("API sends structured stages deterministically and translates time-sequence errors", async () => {
  const requests = [];
  const api = new GameGenerationApi("test-token", "https://api.example.test", async (_url, init) => {
    const request = JSON.parse(init.body);
    requests.push(request);
    return Response.json({ success: true, data: generated(0) });
  });
  const specs = content.stages.map(timeSequenceStageSpec);
  await api.generate({ gameType: "TIME_SEQUENCE", prompt: "sửa", timeSequence: { stages: specs } });
  assert.equal(requests[0].prompt, "Thứ tự thời gian");
  assert.deepEqual(requests[0].timeSequence.stages[1].cardOrder, diary.cards.map((card) => card.assetId));
  for (const [code, message] of [["TIME_SEQUENCE_ASSETS_INSUFFICIENT", /ba tranh/], ["TIME_SEQUENCE_STAGES_INVALID", /ngày thiếu/], ["ASSETS_CHANGED", /Học liệu vừa thay đổi/]]) {
    const failing = new GameGenerationApi("test-token", "https://api.example.test", async () => Response.json({ code }, { status: 422 }));
    await assert.rejects(failing.generate({ gameType: "TIME_SEQUENCE", prompt: "Thứ tự thời gian", timeSequence: { stages: specs } }), message);
  }
});
test("teacher sees visual stage builder, helpers, warnings, stage editor, and locked criterion 48", () => {
  const choices = diary.cards.map((card, i) => ({
    id: card.assetId,
    name: `Hoạt động ${i + 1}`,
    objectType: `ACT_${i + 1}`,
    phrase: `bé làm việc ${i + 1}`,
    image: null,
  }));
  const twoStages = addTimeSequenceStage(INITIAL_TIME_SEQUENCE_STAGES, "DAILY_TIMELINE", choices);
  assert.equal(twoStages.length, 2);
  assert.equal(timeSequenceStagesIssue(twoStages, choices), "");
  assert.equal(timeSequenceStageSpecs(twoStages)[1].mode, "DAILY_TIMELINE");
  assert.deepEqual(toggleWeekTrainDay(["WEDNESDAY"], "MONDAY"), ["MONDAY", "WEDNESDAY"]);
  assert.equal(moveTimeSequenceStage(twoStages, 0, 1)[0].mode, "DAILY_TIMELINE");
  assert.equal(removeTimeSequenceStage(twoStages, 1).length, 1);

  const formHtml = render(
    h(TimeSequenceOptionsForm, {
      choices,
      loadingChoices: false,
      value: twoStages,
      onChange() {},
      showErrors: false,
    }),
  );
  assert.match(formHtml, /Chuyến tàu 7 ngày/);
  assert.match(formHtml, /Nhật ký 3 ngày/);
  assert.match(formHtml, /bé làm việc 1/);
  assert.doesNotMatch(formHtml, /type="radio"|Trung bình/);

  const warnings = render(h(TimeSequenceWarnings, { generation: { warnings: ["TIME_SEQUENCE_ACTIVITIES_UNAVAILABLE", "TIME_SEQUENCE_ACTIVITIES_COMPLETED", "TIME_SEQUENCE_CARD_COUNT_ADJUSTED"], unavailableRequests: ["đánh răng"] } }));
  assert.match(warnings, /Kho chưa có các hoạt động: đánh răng/);
  assert.match(warnings, /đủ ba tranh/);
  assert.match(warnings, /nhiều nhất bảy thẻ/);
  const editor = render(h(TimeSequenceEditor, { content, api: {}, busy: false, async onGenerate() { return true; }, onUnauthorized() {} }));
  assert.match(editor, /Chuyến tàu bảy ngày/);
  assert.match(editor, /Nhật ký ba ngày/);
  assert.match(editor, /Đưa xuống màn 1/);
  const panel = render(h(SaveGamePanel, { game: generated(0), api: {}, difficulty: "EASY", libraryHref: "/games" }));
  // The game type fixes the activity and its single criterion; the adult picks neither.
  assert.match(panel, /Lưu phiên bản mới của “Thứ tự thời gian”/);
  assert.match(panel, /Chỉ số 48/);
  assert.doesNotMatch(panel, /name="criterion"|Tên trò chơi/);
});
