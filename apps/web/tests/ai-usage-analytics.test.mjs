import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DailyUsageChart, formatCost } from "../src/features/token-usage/usage-analytics.tsx";

test("tiny costs and unavailable costs stay distinguishable from zero", () => {
  assert.equal(formatCost(null, "USD"), "Chưa xác định");
  assert.match(formatCost("0.00000001", "USD"), /</);
  assert.match(formatCost("0.1", "VND"), /</);
  assert.doesNotMatch(formatCost("0", "VND"), /Chưa|</);
});
test("daily chart supplies accessible values and leaves gaps for unpriced calls", () => {
  const day = (date, usd, unpricedCalls) => ({ date, calls: 1, unknownCalls: 0, totalTokens: 100, costs: { usd, vnd: null, unpricedCalls, unconvertedCalls: 1 } });
  const errors = [];
  const originalError = console.error;
  let html;
  try {
    console.error = (...args) => errors.push(args);
    html = renderToStaticMarkup(createElement(DailyUsageChart, { daily: [day("2026-12-01", "1", 0), day("2026-12-02", null, 1), day("2026-12-03", "2", 0)], metric: "cost", currency: "USD" }));
  } finally { console.error = originalError; }
  assert.equal(errors.length, 0, "chart markup must satisfy React semantics without console errors");
  assert.match(html, /role="group"/);
  assert.match(html, /usage-bar-fill/);
  assert.match(html, /<table/);
  assert.match(html, /2026-12-02/);
  assert.match(html, /Chưa xác định/);
  assert.doesNotMatch(html, /<polyline[^>]*points="[^"\n]+ [^"\n]+ [^"\n]+"/);
});

test("daily chart shows the known cost on days with incomplete accounting", () => {
  const daily = [{ date: "2026-12-05", calls: 2, unknownCalls: 1, totalTokens: 100, costs: { usd: "1", vnd: "26280", unpricedCalls: 1, unconvertedCalls: 1 } }];
  const html = renderToStaticMarkup(createElement(DailyUsageChart, { daily, metric: "cost", currency: "VND" }));
  assert.match(html, /usage-bar-fill/);
  assert.match(html, /26\.280/);
  assert.match(html, /Thiếu 1 lượt/);
});
