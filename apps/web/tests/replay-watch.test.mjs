import assert from "node:assert/strict";
import { test } from "node:test";
import { replayDelay, watchReplays } from "../src/features/gameplay/replay-watch.ts";

const tick = () => new Promise(resolve => setImmediate(resolve));
const pending = [{ assignmentId: "A", replayRequest: { status: "PENDING", requestedAt: "first" } }];

function browser(t) {
  const doc = new EventTarget();
  const win = new EventTarget();
  const net = { onLine: true };
  for (const [key, value] of Object.entries({ document: doc, window: win, navigator: net })) {
    const old = Object.getOwnPropertyDescriptor(globalThis, key);
    Object.defineProperty(globalThis, key, { configurable: true, value });
    t.after(() => old ? Object.defineProperty(globalThis, key, old) : delete globalThis[key]);
  }
  t.mock.timers.enable({ apis: ["setTimeout"] });
  return {
    visible(show) {
      doc.hidden = !show;
      doc.dispatchEvent(new Event("visibilitychange"));
    },
    online(connected) {
      net.onLine = connected;
      win.dispatchEvent(new Event(connected ? "online" : "offline"));
    },
  };
}

test("check intervals grow with jitter and stop growing after two rounds", () => {
  assert.deepEqual([0, 1, 2, 99].map(n => replayDelay(n, 0)), [20000, 40000, 80000, 80000]);
  assert.equal(replayDelay(2, 0.5), 100000);
});

test("only a changed pending set reloads assignments, including after a hidden tab or network loss", async t => {
  const env = browser(t);
  let checks = 0, loads = 0, updates = 0;
  const watch = watchReplays({
    async pendingReplays() {
      checks++;
      return checks < 3 ? [{ assignmentId: "A", requestedAt: "first" }] : [];
    },
    async assignments() { loads++; return []; },
  }, pending, () => updates++, () => {});
  t.mock.timers.tick(40000);
  await tick();
  assert.deepEqual([checks, loads], [1, 0]);
  env.visible(false);
  t.mock.timers.tick(200000);
  assert.equal(checks, 1);
  env.visible(true);
  await tick();
  assert.deepEqual([checks, loads], [2, 0]);
  env.online(false);
  t.mock.timers.tick(200000);
  assert.equal(checks, 2);
  env.online(true);
  await tick();
  t.mock.timers.tick(200000);
  assert.deepEqual([checks, loads, updates], [3, 1, 1]);
  watch.stop();
});

test("idle screens do no work and stale responses cannot overwrite a new request", async t => {
  browser(t);
  let checks = 0, resolve;
  const api = {
    pendingReplays() { checks++; return new Promise(done => { resolve = done; }); },
    assignments() { assert.fail("stale watcher reloaded the page"); },
  };
  const idle = watchReplays(api, [], assert.fail, assert.fail);
  idle.check();
  t.mock.timers.tick(200000);
  assert.equal(checks, 0);
  idle.stop();
  const active = watchReplays(api, pending, assert.fail, () => {});
  active.check();
  active.check();
  assert.equal(checks, 1);
  active.stop();
  resolve([]);
  await tick();
  t.mock.timers.tick(200000);
  assert.equal(checks, 1);
});

test("a temporary error keeps the watcher alive and a replacement request is detected", async t => {
  browser(t);
  let checks = 0, loads = 0;
  const messages = [];
  const watch = watchReplays({
    async pendingReplays() {
      if (++checks === 1) throw new Error("connection lost");
      return [{ assignmentId: "A", requestedAt: "second" }];
    },
    async assignments() { loads++; return []; },
  }, pending, () => {}, message => messages.push(message));
  t.mock.timers.tick(40000);
  await tick();
  assert.match(messages.at(-1), /thử lại/);
  t.mock.timers.tick(80000);
  await tick();
  assert.equal(loads, 1);
  watch.stop();
});

test("reopening one assignment clears only its time request and preserves both game requests", async t => {
  browser(t);
  const requests = [null, "game-1", "game-2"].map(versionId => ({
    versionId, requestId: versionId ?? "time", status: "PENDING",
  }));
  const item = { assignmentId: "A", replayRequests: requests };
  const reopened = {
    ...item,
    replayRequests: [{ ...requests[0], status: "APPROVED" }, ...requests.slice(1)],
  };
  let current = requests;
  const updates = [];
  const watch = watchReplays({
    async pendingReplays() {
      return current.map(request => ({ ...request, assignmentId: "A" })).reverse();
    },
    async assignments() { return [reopened]; },
  }, [item], next => updates.push(next), () => {});
  t.mock.timers.tick(40000);
  await tick();
  assert.deepEqual(updates, []);
  current = requests.slice(1);
  t.mock.timers.tick(80000);
  await tick();
  assert.deepEqual(updates, [[reopened]]);
  watch.stop();
});
