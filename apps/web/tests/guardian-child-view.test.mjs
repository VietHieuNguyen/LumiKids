import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GuardianPlayLogList, playItemStats } from "../src/features/family/guardian-play-log.tsx";
import { GuardianTeacherNotesSection } from "../src/features/family/guardian-teacher-notes.tsx";
import {
  CatalogPagination,
  GUARDIAN_CATALOG_PAGE_SIZE,
  GUARDIAN_GAME_CATEGORIES,
  groupGamesByType,
  guardianCatalogParams,
} from "../src/features/family/guardian-catalog-pagination.tsx";
import {
  GuardianNotificationPanel,
  formatNotificationTime,
} from "../src/features/family/guardian-notification-panel.tsx";
import { PlayHistoryFilterBar, playHistoryFilterParams } from "../src/features/classrooms/play-history-filter-bar.tsx";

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

test("GuardianPlayLogList displays FAMILY unscored practice sessions without criterion level", () => {
  const familyItem = {
    ...completedItem,
    sessionId: "00000000-0000-4000-8000-000000000002",
    gameName: "Ghép cặp (v9)",
    scope: "FAMILY",
    evaluation: null,
    practiceScore: 90,
    practicePerformance: completedItem.evaluation.performance,
  };
  const stats = playItemStats(familyItem);
  assert.equal(stats.isFamilyPractice, true);
  assert.equal(stats.scoreText, "90%");
  assert.equal(stats.levelText, null);
  assert.equal(stats.firstTryCount, 4);
  assert.equal(stats.wrongCount, 2);

  const html = renderToStaticMarkup(
    createElement(GuardianPlayLogList, {
      data: {
        items: [familyItem],
        pagination: { page: 1, pageSize: 20, total: 1, totalPages: 1 },
      },
      loading: false,
      page: 1,
      onPage() {},
    }),
  );
  assert.match(html, /Ghép cặp \(v9\)/);
  assert.match(html, /Không tính chỉ số/);
  assert.match(html, /90%/);
  assert.doesNotMatch(html, /Mức 4/);
});

test("PlayHistoryFilterBar renders skill, context, difficulty, status filters and serializes query params", () => {
  assert.deepEqual(
    playHistoryFilterParams({ skillCode: "15", context: "SCHOOL", difficulty: "HARD", status: "COMPLETED" }),
    { skillCode: "15", context: "SCHOOL", difficulty: "HARD", status: "COMPLETED" },
  );
  const html = renderToStaticMarkup(
    createElement(PlayHistoryFilterBar, {
      value: { skillCode: "16", difficulty: "MEDIUM" },
      onChange() {},
    }),
  );
  assert.match(html, /Chuẩn 15/);
  assert.match(html, /Ở lớp/);
  assert.match(html, /Trung bình/);
  assert.match(html, /Xóa lọc/);
});

test("guardianCatalogParams builds server-side paginated search params and CatalogPagination renders page controls", () => {
  const params = guardianCatalogParams({
    ageGroupId: "age-5-6",
    gameType: "SHAPE_RECOGNITION",
    difficulty: "MEDIUM",
    search: "  hình khối  ",
    page: 2,
  });
  assert.equal(params.get("page"), "2");
  assert.equal(params.get("pageSize"), String(GUARDIAN_CATALOG_PAGE_SIZE));
  assert.equal(params.get("status"), "ACTIVE");
  assert.equal(params.get("ageGroupId"), "age-5-6");
  assert.equal(params.get("gameType"), "SHAPE_RECOGNITION");
  assert.equal(params.get("difficulty"), "MEDIUM");
  assert.equal(params.get("search"), "hình khối");
  assert.equal(GUARDIAN_GAME_CATEGORIES.length, 11);
  const shelves = groupGamesByType([
    { id: "1", gameType: "COUNTING" },
    { id: "2", gameType: "SHAPE_RECOGNITION" },
    { id: "3", gameType: "COUNTING" },
  ]);
  assert.equal(shelves.length, 2);
  assert.equal(shelves[0].type, "COUNTING");
  assert.equal(shelves[0].games.length, 2);
  assert.equal(shelves[1].meta.label, "Hình khối");

  const familyParams = guardianCatalogParams({ scope: "FAMILY", page: 0 });
  assert.equal(familyParams.get("page"), "1");
  assert.equal(familyParams.get("scope"), "FAMILY");
  assert.equal(familyParams.get("gameType"), null);
  assert.equal(familyParams.get("search"), null);

  const singlePage = renderToStaticMarkup(
    createElement(CatalogPagination, {
      page: 1,
      totalPages: 1,
      total: 12,
      loading: false,
      onPage() {},
    }),
  );
  assert.match(singlePage, /1–12/);
  assert.match(singlePage, /Trang 1/);

  const multiPage = renderToStaticMarkup(
    createElement(CatalogPagination, {
      page: 2,
      totalPages: 3,
      total: 65,
      loading: false,
      onPage() {},
    }),
  );
  assert.match(multiPage, /Trang trước/);
  assert.match(multiPage, /65/);
  assert.match(multiPage, /Trang sau/);
});

test("GuardianNotificationPanel renders unread activity notifications and relative time", () => {
  const now = Date.parse("2026-12-03T08:30:00.000Z");
  assert.equal(formatNotificationTime("2026-12-03T08:25:00.000Z", now), "5 phút trước");
  assert.equal(formatNotificationTime("2026-12-03T06:00:00.000Z", now), "2 giờ trước");

  const emptyHtml = renderToStaticMarkup(
    createElement(GuardianNotificationPanel, {
      items: [],
      unreadCount: 0,
      loading: false,
      error: "",
      onSelect() {},
      onMarkAllRead() {},
    }),
  );
  assert.match(emptyHtml, /Chưa có thông báo nào/);

  const html = renderToStaticMarkup(
    createElement(GuardianNotificationPanel, {
      items: [
        {
          notificationId: "dddddddd-dddd-4ddd-8ddd-dddddddddddd",
          type: "ACTIVITY_ASSIGNED",
          childId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
          childName: "Bé Minh An",
          assignmentId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          title: "Bài giao mới: Ôn tập hình khối",
          body: "Giáo viên Cô Minh (Lá 1) vừa giao 2 trò chơi.",
          targetUrl:
            "/family/children/cccccccc-cccc-4ccc-8ccc-ccccccccccc1?assignment=aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          deliveryStatus: "DELIVERED",
          attempts: 1,
          deliveredAt: "2026-12-03T08:25:00.000Z",
          readAt: null,
          createdAt: "2026-12-03T08:25:00.000Z",
        },
        {
          notificationId: "dddddddd-dddd-4ddd-8ddd-ddddddddddde",
          type: "TEACHER_ASSESSMENT_PUBLISHED",
          childId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
          childName: "Bé Minh An",
          assignmentId: null,
          title: "Nhận xét mới: Chỉ số 47 · Xác định vị trí trong không gian theo vật chuẩn",
          body: "Giáo viên Lê Thị Nguyệt (Lớp Lá 1) vừa phát hành nhận xét kỳ 11/11–10/12.",
          targetUrl:
            "/family/children/cccccccc-cccc-4ccc-8ccc-ccccccccccc1?note=bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
          deliveryStatus: "DELIVERED",
          attempts: 1,
          deliveredAt: "2026-12-03T08:28:00.000Z",
          readAt: null,
          createdAt: "2026-12-03T08:28:00.000Z",
        },
        {
          notificationId: "dddddddd-dddd-4ddd-8ddd-dddddddddddf",
          type: "CLASS_TRANSFERRED",
          childId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
          childName: "Bé Minh An",
          assignmentId: null,
          title: "Lớp mới: Mầm 2",
          body: "Nhà trường chuyển con từ Mầm 1 sang Mầm 2.",
          targetUrl: "/family/children/cccccccc-cccc-4ccc-8ccc-ccccccccccc1?tab=info",
          deliveryStatus: "DELIVERED",
          attempts: 1,
          deliveredAt: "2026-12-03T08:29:00.000Z",
          readAt: null,
          createdAt: "2026-12-03T08:29:00.000Z",
        },
      ],
      unreadCount: 2,
      loading: false,
      error: "",
      onSelect() {},
      onMarkAllRead() {},
    }),
  );
  assert.match(html, /2 mới/);
  assert.match(html, /Đọc tất cả/);
  assert.match(html, /Bài giao/);
  assert.match(html, /Nhận xét/);
  assert.match(html, /Bé Minh An/);
  assert.match(html, /Bài giao mới: Ôn tập hình khối/);
  assert.match(html, /Nhận xét mới: Chỉ số 47/);
  assert.match(html, /Giáo viên Cô Minh/);
  assert.match(html, /Lê Thị Nguyệt/);
  assert.match(html, />Lớp học</);
  assert.match(html, /Lớp mới: Mầm 2/);
});

test("GuardianTeacherNotesSection orders notes Overall → Skill → Criterion, collapses criterion details when high-level notes exist, and hides internal draft disclaimers", () => {
  const baseNote = {
    childId: "cccccccc-cccc-4ccc-8ccc-ccccccccccc1",
    classId: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
    authorId: "11111111-1111-4111-8111-111111111111",
    authorName: "Lê Thị Nguyệt",
    periodStart: "2026-11-11",
    periodEnd: "2026-12-10",
    status: "PUBLISHED",
    publishedAt: "2026-12-10T07:00:00.000Z",
    createdAt: "2026-12-10T06:50:00.000Z",
    updatedAt: "2026-12-10T07:00:00.000Z",
    revisionCount: 0,
  };

  const criterionNote = {
    ...baseNote,
    assessmentId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa3",
    scope: "CRITERION",
    skillCode: null,
    criterionCode: "47",
    content: "Bé tham gia tốt.\n- Gợi ý: Chơi thêm trò định hướng.\n- Bản nháp tự động từ số liệu trò chơi, không phải kết luận chuyên môn; giáo viên xem lại và chỉnh trước khi phát hành.",
  };
  const skillNote = {
    ...baseNote,
    assessmentId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa2",
    scope: "SKILL",
    skillCode: "15",
    criterionCode: null,
    content: "Bé nắm chắc phần đếm.\n- Chỉ số còn thiếu bằng chứng: CS 44.",
  };
  const overallNote = {
    ...baseNote,
    assessmentId: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaa1",
    scope: "OVERALL",
    skillCode: null,
    criterionCode: null,
    content: "Bé tiến bộ đều trong tháng.\n- Gợi ý: Đồng hành cùng bé mỗi tối.",
  };

  const html = renderToStaticMarkup(
    createElement(GuardianTeacherNotesSection, {
      notes: [criterionNote, skillNote, overallNote],
      loading: false,
      error: "",
      onRetry() {},
      highlightNoteId: overallNote.assessmentId,
    }),
  );

  assert.match(html, /Tổng quan/);
  assert.match(html, /Chuẩn 15/);
  assert.match(html, /Nhận xét chi tiết theo chỉ số \(1\)/);
  assert.match(html, /Từ thông báo/);
  assert.doesNotMatch(html, /Bản nháp tự động từ số liệu trò chơi/);
  assert.ok(html.indexOf("Nhận xét tổng quan về trẻ") < html.indexOf("Chuẩn 15"));
  assert.ok(html.indexOf("Chuẩn 15") < html.indexOf("CS 47"));
});

import { firstPicks } from "../src/features/family/first-picks.ts";

test("first play filters by age and active library scope, excludes completed versions and varies activities", () => {
  const game = (versionId, overrides = {}) => ({
    versionId, ageGroup: { ageGroupId: "AGE_4_5" }, difficulty: "EASY",
    gameType: "COUNTING", scope: "LIBRARY", status: "ACTIVE", ...overrides,
  });
  const pool = [
    game("older", {ageGroup: {ageGroupId: "AGE_5_6"}}), game("missing", {ageGroup:null}),
    game("private", {scope:"FAMILY"}), game("archived", {status:"ARCHIVED"}), game("played"),
    game("hard", {difficulty:"HARD"}), game("count"), game("repeat"),
    game("match", {gameType:"MATCHING"}), game("pattern", {gameType:"PATTERN"}),
  ];
  const ids = items => firstPicks(items, "AGE_4_5", new Set(["played"])).map(g => g.versionId);
  assert.deepEqual(ids(pool), ["count", "match", "pattern"]);
  assert.deepEqual(ids(pool.slice(0, 5)), []);
  assert.deepEqual(ids([game("a"),game("b")]), ["a","b"]);
});
