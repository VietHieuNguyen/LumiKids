import assert from "node:assert/strict";
import { test } from "node:test";
import { startPresence } from "../src/features/gameplay/presence.ts";

function fakePage(hidden = false) {
  const page = {
    hidden,
    listeners: new Set(),
    ticks: new Set(),
    intervalMs: 0,
    isHidden: () => page.hidden,
    onVisibilityChange(listener) {
      page.listeners.add(listener);
      return () => page.listeners.delete(listener);
    },
    setInterval(callback, ms) {
      page.intervalMs = ms;
      page.ticks.add(callback);
      return () => page.ticks.delete(callback);
    },
    tick: () => page.ticks.forEach((callback) => callback()),
    toggle(value) {
      page.hidden = value;
      page.listeners.forEach((listener) => listener());
    },
  };
  return page;
}

test("heartbeats while on screen, one PAUSED while hidden, ACTIVE again when shown", () => {
  const page = fakePage();
  const sent = [];
  const stop = startPresence((state) => sent.push(state), page);
  assert.equal(page.intervalMs, 10000);
  page.tick();
  page.toggle(true);
  page.tick();
  page.tick();
  page.toggle(false);
  page.tick();
  assert.deepEqual(sent, ["ACTIVE", "PAUSED", "ACTIVE", "ACTIVE"]);
  stop();
  page.tick();
  page.toggle(true);
  assert.equal(sent.length, 4);
});

test("a session started on a hidden page reports PAUSED first", () => {
  const sent = [];
  startPresence((state) => sent.push(state), fakePage(true));
  assert.deepEqual(sent, ["PAUSED"]);
});
