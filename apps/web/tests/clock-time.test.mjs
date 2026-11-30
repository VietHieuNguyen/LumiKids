import { pointerClockAngle, angleToClockPosition, snapClockPosition, createClockDraft, adjustClockHand, clockConfirmation } from "../src/features/game-runtime/model/clock-hands.ts";
import { ClockOptionsForm, clockTimeError, clockTimesFromText } from "../src/features/game-creation/clock-options.tsx";
import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import { applyGameAction, createInitialState, gameContentSchema } from "@lumikids/shared";
import { demoContents } from "../src/features/game-runtime/demo-content.ts";
import { ClockTimeGame } from "../src/features/game-runtime/components/clock-time-game.tsx";
import { validateGameRequest } from "../src/features/game-creation/api.ts";
import { gameTypeLabels } from "../src/features/game-library/labels.ts";

const content = demoContents.CLOCK_TIME;

test("renders the current question with the starting hands and a confirm button", () => {
  const html = render(h(ClockTimeGame, { content, state: createInitialState(content), onAction() {}, assetUrls: {} }));
  assert.match(html, /Câu 1\/2/);
  assert.match(html, /Kim giờ chỉ số 7, kim phút chỉ số 4/);
  assert.match(html, /Xác nhận/);
  assert.equal(gameTypeLabels.CLOCK_TIME, "Xem giờ");
});

test("confirmations go to the engine: wrong stays, right moves on, then done", () => {
  let state = createInitialState(content);
  const set = (sourceId, hour, minute) =>
    applyGameAction(content, state, { actionType: "SET_CLOCK", sourceId, hands: { hour, minute }, adjustmentCount: 1 }, { eventId: crypto.randomUUID(), timestamp: new Date().toISOString() });
  let step = set("q1", 0, 15);
  assert.equal(step.interaction.result, "INCORRECT");
  state = step.state;
  assert.match(render(h(ClockTimeGame, { content, state, onAction() {}, assetUrls: {} })), /Bé thử quay kim lại/);
  state = set("q1", 3, 0).state;
  assert.match(render(h(ClockTimeGame, { content, state: { ...state, lastInteraction: null }, onAction() {}, assetUrls: {} })), /Câu 2\/2/);
  step = set("q2", 9, 30);
  assert.equal(step.completedNow, true);
  assert.match(render(h(ClockTimeGame, { content, state: { ...step.state, lastInteraction: null }, onAction() {}, assetUrls: {} })), /đúng tất cả/);
});

test("clock requests send only the typed times, no difficulty", () => {
  const times = [{ hour: 1, minute: 0 }, { hour: 1, minute: 50 }, { hour: 2, minute: 30 }];
  assert.deepEqual(validateGameRequest({ gameType: "CLOCK_TIME", prompt: "bất kỳ", clock: { times } }), {
    gameType: "CLOCK_TIME",
    prompt: "Xem giờ",
    clock: { times },
  });
  const hour = (h) => ({ hour: h, minute: 0 });
  assert.throws(() => validateGameRequest({ gameType: "CLOCK_TIME", prompt: "x", clock: { times: [1, 2, 3, 4, 5, 6].map(hour) } }));
  assert.throws(() => validateGameRequest({ gameType: "CLOCK_TIME", prompt: "x", clock: { times: [hour(2), hour(2)] } }));
  assert.throws(() => validateGameRequest({ gameType: "CLOCK_TIME", prompt: "x", clock: { times: [{ hour: 2, minute: 31 }] } }));
  assert.throws(() => validateGameRequest({ gameType: "CLOCK_TIME", prompt: "x" }));
});

test("typed times become the request in order; bad or repeated rows block creating", () => {
  assert.deepEqual(clockTimesFromText(["1:00", "1:50", " 2:30 "]), { times: [{ hour: 1, minute: 0 }, { hour: 1, minute: 50 }, { hour: 2, minute: 30 }] });
  assert.equal(clockTimesFromText([]), null);
  assert.equal(clockTimesFromText([""]), null);
  assert.equal(clockTimesFromText(["2:32"]), null);
  assert.equal(clockTimesFromText(["2:30", "02:30"]), null);
  assert.equal(clockTimesFromText(["1", "2", "3", "4", "5", "6"]), null);
  assert.match(clockTimeError(["2:30", "2h30"], 1), /đã có/);
  assert.match(clockTimeError(["13:00"], 0), /1:50/);
  assert.equal(clockTimeError(["12:55"], 0), null);
});


test("pointer angles start at twelve and turn clockwise", () => {
  assert.equal(pointerClockAngle(100, 0, 0, 0), 90);
  assert.equal(pointerClockAngle(0, -100, 0, 0), 0);
  assert.equal(angleToClockPosition(90, "hour"), 3);
  assert.equal(angleToClockPosition(90, "minute"), 15);
  assert.equal(angleToClockPosition(0, "hour"), 0);
  assert.equal(angleToClockPosition(360, "minute"), 0);
  assert.equal(snapClockPosition(2.8, "hour"), 3);
  assert.equal(snapClockPosition(13.9, "minute"), 15);
  assert.equal(snapClockPosition(59, "minute"), 0);
  assert.equal(snapClockPosition(11.9, "hour"), 0);
});

test("moves are counted only for a changed snapped position and cap at 1000", () => {
  const initial = createClockDraft({ hour: 2.8, minute: 59 });
  assert.deepEqual(initial, { hands: { hour: 3, minute: 0 }, adjustmentCount: 0 });
  assert.equal(adjustClockHand(initial, "hour", 3.2), initial);
  const moved = adjustClockHand(initial, "minute", 6);
  assert.equal(moved.adjustmentCount, 1);
  assert.equal(moved.hands.minute, 5);
  assert.equal(adjustClockHand({ ...moved, adjustmentCount: 1000 }, "hour", 4).adjustmentCount, 1000);
});

test("snapped positions of both hands confirm correctly through the engine", () => {
  {
    const game = gameContentSchema.parse({ ...content, questions: content.questions.map(q => ({ ...q, start: { hour: 6, minute: 10 } })) });
    let state = createInitialState(game);
    for (const question of game.questions) {
      let draft = createClockDraft(question.start);
      draft = adjustClockHand(draft, "hour", angleToClockPosition(question.hour * 30 + 2, "hour"));
      draft = adjustClockHand(draft, "minute", angleToClockPosition((question.minute * 6 + 359) % 360, "minute"));
      const action = clockConfirmation(question.id, draft);
      assert.ok(!("result" in action));
      const result = applyGameAction(game, state, action, { eventId: crypto.randomUUID(), timestamp: new Date().toISOString() });
      assert.equal(result.interaction.result, "CORRECT");
      state = result.state;
    }
    assert.equal(state.completed, true);
  }
});

test("clock form: one time box per question, + adds up to five, no difficulty", () => {
  const html = render(h(ClockOptionsForm, { value: ["1:00", "2:30"], onChange() {} }));
  assert.equal(html.match(/type="text"/g)?.length, 2);
  assert.match(html, /Câu 2/);
  assert.match(html, /aria-label="Thêm câu"/);
  assert.match(html, /aria-label="Xóa câu 1"/);
  assert.doesNotMatch(html, /type="radio"|<select|<textarea|Độ khó<|Dễ</);
  const full = render(h(ClockOptionsForm, { value: ["1:00", "2:00", "3:00", "4:00", "5:00"], onChange() {} }));
  assert.match(full, /Tối đa 5 câu/);
  assert.match(full.match(/<button[^>]*aria-label="Thêm câu"[^>]*>/)[0], /disabled=""/);
  const one = render(h(ClockOptionsForm, { value: ["2:31"], onChange() {}, showErrors: true }));
  assert.doesNotMatch(one, /Xóa câu/);
  assert.match(one, /phút chia hết cho 5/);
});
