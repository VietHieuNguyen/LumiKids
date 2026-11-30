import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyGameAction,
  clockShowsTime,
  clockTimeSchema,
  clockTimeWords,
  createInitialState,
  currentVoiceInstruction,
  dialDistance,
  formatClockTime,
  gameContentSchema,
  gameInteractionSchema,
  getGameContentAssetIds,
  getGameProgress,
  getHintTargets,
  parseClockTime,
} from "../dist/index.js";

const question = (id, hour, minute, start) => ({
  id,
  hour,
  minute,
  start,
  instruction: `Bé hãy quay kim để đồng hồ chỉ ${clockTimeWords({ hour, minute })} nhé!`,
});
function content(overrides = {}) {
  return {
    schemaVersion: 1,
    gameType: "CLOCK_TIME",
    instruction: "Bé hãy quay kim giờ và kim phút cho đúng giờ rồi bấm xác nhận nhé!",
    questions: [question("q1", 3, 0, { hour: 7, minute: 20 }), question("q2", 2, 30, { hour: 9, minute: 10 })],
    completionRule: "ALL_QUESTIONS_COMPLETED",
    ...overrides,
  };
}
const issues = (value) => {
  const parsed = clockTimeSchema.safeParse(value);
  return parsed.success ? [] : parsed.error.issues.map((issue) => issue.message);
};
let n = 0;
const id = () => ({ eventId: crypto.randomUUID(), timestamp: new Date(Date.UTC(2026, 11, 1, 0, 0, n++)).toISOString() });
const set = (sourceId, hour, minute, adjustmentCount = 2) => ({ actionType: "SET_CLOCK", sourceId, hands: { hour, minute }, adjustmentCount });

test("a clock game uses no picture, no difficulty and 1–5 questions with different times", () => {
  assert.deepEqual(issues(content()), []);
  assert.equal(gameContentSchema.safeParse(content()).success, true);
  assert.deepEqual(getGameContentAssetIds(gameContentSchema.parse(content())), []);
  assert.equal(clockTimeSchema.safeParse(content({ difficulty: "EASY" })).success, false);
  const six = [1, 2, 3, 4, 5, 6].map((h) => question(`q${h}`, h, 0, { hour: (h + 4) % 12, minute: 30 }));
  assert.equal(clockTimeSchema.safeParse(content({ questions: six })).success, false);
  // Same hour, different minutes: two different times.
  assert.deepEqual(issues(content({ questions: [question("q1", 1, 0, { hour: 7, minute: 20 }), question("q2", 1, 50, { hour: 7, minute: 20 })] })), []);
  assert.ok(issues(content({ questions: [question("q1", 3, 0, { hour: 7, minute: 20 }), question("q2", 3, 0, { hour: 1, minute: 20 })] })).some((m) => m.includes("different time")));
});

test("minutes sit on 5-minute marks and the hands never start on the answer", () => {
  assert.equal(clockTimeSchema.safeParse(content({ questions: [question("q1", 3, 52, { hour: 7, minute: 20 })] })).success, false);
  assert.ok(issues(content({ questions: [question("q1", 2, 30, { hour: 2, minute: 30 })] })).some((m) => m.includes("never start")));
});

test("reading the hands: the minute hand exactly, the hour hand from the number to where a real clock puts it", () => {
  assert.equal(clockShowsTime({ hour: 3, minute: 0 }, 3, 0), true);
  assert.equal(clockShowsTime({ hour: 3.3, minute: 58.5 }, 3, 0), true);
  assert.equal(clockShowsTime({ hour: 0.2, minute: 1 }, 12, 0), true);
  assert.equal(clockShowsTime({ hour: 11.8, minute: 0 }, 12, 0), true);
  // Swapped hands: long hand on 3, short hand on 12 — not three o'clock.
  assert.equal(clockShowsTime({ hour: 0, minute: 15 }, 3, 0), false);
  assert.equal(clockShowsTime({ hour: 4, minute: 0 }, 3, 0), false);
  // 1:50 — the short hand may point at 1 (as taught) or at 2 (as on a real clock).
  assert.equal(clockShowsTime({ hour: 1, minute: 50 }, 1, 50), true);
  assert.equal(clockShowsTime({ hour: 2, minute: 50 }, 1, 50), true);
  assert.equal(clockShowsTime({ hour: 3, minute: 50 }, 1, 50), false);
  assert.equal(clockShowsTime({ hour: 1, minute: 45 }, 1, 50), false);
  // 2:30 — at 2 or halfway, never at 3 (that reads as half past three).
  assert.equal(clockShowsTime({ hour: 2, minute: 30 }, 2, 30), true);
  assert.equal(clockShowsTime({ hour: 2.5, minute: 30 }, 2, 30), true);
  assert.equal(clockShowsTime({ hour: 3, minute: 30 }, 2, 30), false);
  assert.equal(clockShowsTime({ hour: 2, minute: 0 }, 2, 30), false);
  // 12:45 wraps past 12.
  assert.equal(clockShowsTime({ hour: 0, minute: 45 }, 12, 45), true);
  assert.equal(clockShowsTime({ hour: 1, minute: 45 }, 12, 45), true);
  assert.equal(dialDistance(59, 1, 60), 2);
});

test("times typed by the adult", () => {
  assert.deepEqual(parseClockTime("1:00"), { hour: 1, minute: 0 });
  assert.deepEqual(parseClockTime(" 1:50 "), { hour: 1, minute: 50 });
  assert.deepEqual(parseClockTime("02:30"), { hour: 2, minute: 30 });
  assert.deepEqual(parseClockTime("2h30"), { hour: 2, minute: 30 });
  assert.deepEqual(parseClockTime("2 giờ 30 phút"), { hour: 2, minute: 30 });
  assert.deepEqual(parseClockTime("12"), { hour: 12, minute: 0 });
  for (const bad of ["", "0:00", "13:00", "2:52", "2:60", "abc", "2:30:00", "-1:00"]) assert.equal(parseClockTime(bad), null, bad);
  assert.equal(formatClockTime({ hour: 1, minute: 5 }), "1:05");
  assert.equal(clockTimeWords({ hour: 3, minute: 0 }), "ba giờ đúng");
  assert.equal(clockTimeWords({ hour: 1, minute: 50 }), "một giờ năm mươi phút");
  assert.equal(clockTimeWords({ hour: 12, minute: 15 }), "mười hai giờ mười lăm phút");
});

test("engine: only the current question; wrong stays, right moves on, last right completes", () => {
  const game = gameContentSchema.parse(content());
  let state = createInitialState(game);
  assert.equal(applyGameAction(game, state, set("q2", 2, 30), id()).interaction, null);
  let step = applyGameAction(game, state, set("q1", 0, 15), id());
  assert.equal(step.interaction.result, "INCORRECT");
  assert.equal(gameInteractionSchema.safeParse(step.interaction).success, true);
  step = applyGameAction(game, step.state, set("q1", 3, 0, 5), id());
  assert.equal(step.interaction.result, "CORRECT");
  assert.deepEqual(getGameProgress(game, step.state), { total: 2, correct: 1 });
  step = applyGameAction(game, step.state, set("q2", 2, 0), id());
  assert.equal(step.interaction.result, "INCORRECT");
  step = applyGameAction(game, step.state, set("q2", 2, 30), id());
  assert.equal(step.completedNow, true);
  state = step.state;
  assert.equal(applyGameAction(game, state, set("q2", 2, 30), id()).interaction, null);
});

test("no hint, and each question is read aloud with its own instruction", () => {
  const game = gameContentSchema.parse(content());
  assert.deepEqual(getHintTargets(game), []);
  assert.match(currentVoiceInstruction(game, "q2"), /hai giờ ba mươi phút/);
  assert.match(currentVoiceInstruction(game, null), /ba giờ đúng/);
});
