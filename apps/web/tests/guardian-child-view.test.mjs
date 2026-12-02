import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GuardianPlayLogList, playItemStats } from "../src/features/family/guardian-play-log.tsx";

const completedItem = {
  sessionId: "00000000-0000-4000-8000-000000000001",
  versionId: "00000000-0000-4000-8000-000000000010",
  gameName: "Nhận biết hình (v2)",
  gameType: "SHAPE_RECOGNITION",
  status: "COMPLETED",
  attemptCount: 7,
  startedAt: "2026-12-01T08:00:00.000Z",
  endedAt: "2026-12-01T08:03:00.000Z",
  activeSeconds: 95,
  dataCompleteness: "COMPLETE",
  context: "HOME",
  evaluation: {
    criterionCode: "45",
    criterionDescription: "Nhận biết hình phẳng và hình khối.",
    score: 85,
    level: "LEVEL_4",
    minimumItemsMet: true,
    ruleVersion: "ce-score-v3",
    summary: null,
    performance: {
      totalScoredItems: 5,
      finalizedScoredItems: 5,
      firstAttemptCorrectCount: 4,
      retryCorrectCount: 1,
      secondAttemptCorrectCount: 1,
      thirdAttemptCorrectCount: 0,
      hintCorrectCount: 0,
      hintCount: 0,
      attemptCount: 7,
    },
  },
};

test("playItemStats calculates score, first-try, retried, and wrong counts accurately", () => {
  const stats = playItemStats(completedItem);
  assert.equal(stats.scoreText, "85%");
  assert.equal(stats.totalTasks, 5);
  assert.equal(stats.correctCount, 5);
  assert.equal(stats.firstTryCount, 4);
  assert.equal(stats.retryCount, 1);
  assert.equal(stats.wrongCount, 2);

  const unfinished = playItemStats({ ...completedItem, status: "ABANDONED", attemptCount: 3, evaluation: null });
  assert.equal(unfinished.scoreText, "Chưa xong");
  assert.equal(unfinished.wrongCount, 3);
});

test("GuardianPlayLogList renders compact clickable rows with game name and score pill", () => {
  const html = renderToStaticMarkup(
    createElement(GuardianPlayLogList, {
      data: {
        items: [completedItem],
        pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
      },
      loading: false,
      page: 1,
      onPage() {},
    }),
  );
  assert.match(html, /Nhận biết hình \(v2\)/);
  assert.match(html, /Ở nhà/);
  assert.match(html, /85%/);
  assert.match(html, /aria-expanded="false"/);
});
