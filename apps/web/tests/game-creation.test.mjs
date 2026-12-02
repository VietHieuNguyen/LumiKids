import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { getGameContentAssetIds, gameContentSchema } from "@lumikids/shared";
import {
  GameGenerationApi,
  GameGenerationApiError,
  parseGeneratedGame,
} from "../src/features/game-creation/api.ts";
import { createGameCreationController } from "../src/features/game-creation/controller.ts";
import {
  canCreateGames,
  MAX_GAME_PROMPT_LENGTH,
} from "../src/features/game-creation/types.ts";
import {
  GameCreator,
  gameCreationOptions,
} from "../src/features/game-creation/game-creator.tsx";
import { GamePreview } from "../src/features/game-preview/game-preview.tsx";
import { createPreviewAssetResolver } from "../src/features/game-preview/asset-resolver.ts";
import { createGameController } from "../src/features/game-runtime/model/controller.ts";

const load = (name) =>
  gameContentSchema.parse(
    JSON.parse(
      readFileSync(
        new URL(
          `../../../packages/shared/examples/game-content/${name}.v1.json`,
          import.meta.url,
        ),
        "utf8",
      ),
    ),
  );
function result(name = "counting") {
  const gameContent = load(name);
  const deterministic =
    gameContent.gameType === "CLASSIFICATION" ||
    gameContent.gameType === "MATCHING";
  return {
    gameType: gameContent.gameType,
    gameContent,
    generation: {
      requestId: "befb7424-2cc4-4f2c-8814-32476d0da920",
      model: deterministic ? "deterministic" : "fixture-model",
      attempts: deterministic ? 0 : 1,
      reviewRequired: true,
      warnings: ["ADULT_REVIEW_REQUIRED"],
      validatedAt: new Date().toISOString(),
      preview: {
        token: "fixture-preview-proof",
        expiresAt: new Date(Date.now() + 3600000).toISOString(),
      },
    },
  };
}
const envelope = (data) => ({ success: true, code: "OK", data });
const input = { gameType: "COUNTING", prompt: "Đếm 4 quả bóng" };
const resource = () => ({
  url: "http://media.example.test/private/image.png?X-Amz-Signature=keep%2Foriginal",
  expiresIn: 900,
  expiresAt: new Date(Date.now() + 900000).toISOString(),
});
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
async function until(predicate) {
  for (let i = 0; i < 100; i++) {
    if (predicate()) return;
    await new Promise((resolve) => setImmediate(resolve));
  }
  assert.fail("Expected state was not reached");
}

test("authorization follows generation permission, never role alone", () => {
  assert.equal(canCreateGames(null), false);
  assert.equal(
    canCreateGames({ roles: ["ROLE_ADMIN"], permissions: [] }),
    false,
  );
  assert.equal(
    canCreateGames({
      roles: ["ROLE_GUARDIAN"],
      permissions: ["READ_OWN_ACCOUNT"],
    }),
    false,
  );
  for (const role of ["ROLE_TEACHER", "ROLE_ADMIN"])
    assert.equal(
      canCreateGames({ roles: [role], permissions: ["GENERATE_GAME_CONTENT"] }),
      true,
    );
});
test("creator renders eleven choices, prompt limit, samples, disabled empty submission and draft notice", () => {
  const api = new GameGenerationApi(
    "fixture",
    "http://api.example.test",
    () => {
      assert.fail("SSR must not generate games");
    },
  );
  const html = renderToStaticMarkup(
    React.createElement(GameCreator, {
      api,
      onUnauthorized: () => {},
    }),
  );
  assert.match(html, /Thiết kế trò chơi bằng AI/);
  assert.equal((html.match(/type="radio"/g) ?? []).length, 11);
  assert.match(html, new RegExp(`maxLength="${MAX_GAME_PROMPT_LENGTH}"`, "i"));
  assert.match(html, /Tạo trò chơi từ mô tả/);
  assert.match(html, /disabled=""/);
  assert.match(html, /có thể mất khi tải lại hoặc rời trang/);
  assert.equal(gameCreationOptions.length, 11);
});
test("invalid prompt and unsupported type are rejected before network", async () => {
  const api = new GameGenerationApi("fixture", "http://api.example.test", () =>
    assert.fail("Must not call API"),
  );
  for (const value of [
    { ...input, prompt: "   " },
    { ...input, prompt: "x".repeat(2001) },
    { ...input, gameType: "ALIEN" },
  ])
    await assert.rejects(api.generate(value), { code: "INVALID_INPUT" });
});
test("generation uses the actual endpoint/envelope and binds browser fetch receiver", async () => {
  const api = new GameGenerationApi(
    "access-token",
    "http://api.example.test/",
    async function (url, init) {
      assert.equal(this, globalThis);
      assert.equal(
        url,
        "http://api.example.test/api/v1/game-generation/generate",
      );
      assert.equal(init.method, "POST");
      assert.equal(init.cache, "no-store");
      assert.equal(init.headers.Authorization, "Bearer access-token");
      assert.deepEqual(JSON.parse(init.body), {
        ...input,
        prompt: input.prompt,
      });
      return Response.json(envelope(result()));
    },
  );
  assert.equal(
    (await api.generate({ ...input, prompt: `  ${input.prompt}  ` })).gameType,
    "COUNTING",
  );
});
for (const name of ["counting", "matching", "classification"]) {
  test(`${name}: validates generation, resolves signed assets and completes/resets the existing Runtime without saving sessions`, async (t) => {
    const generated = result(name);
    const calls = [];
    const api = new GameGenerationApi(
      "fixture",
      "http://api.example.test",
      async (url, init) => {
        calls.push({ url, body: JSON.parse(init.body), method: init.method });
        if (url.endsWith("/generate"))
          return Response.json(envelope(generated));
        assert.match(
          url,
          /\/game-generation\/preview-assets\/[0-9a-f-]+\/read-url$/,
        );
        assert.deepEqual(JSON.parse(init.body), {
          previewToken: generated.generation.preview.token,
        });
        return Response.json(envelope(resource()));
      },
    );
    const creator = createGameCreationController(api);
    await creator.generate(
      name === "classification"
        ? {
            gameType: "CLASSIFICATION",
            prompt: "Phân loại",
            classification: {
              items: [
                {
                  animalAssetId: "51000000-0000-4000-8000-000000000001",
                  environmentAssetIds: ["51000000-0000-4000-8000-000000000010"],
                },
                {
                  animalAssetId: "51000000-0000-4000-8000-000000000002",
                  environmentAssetIds: [
                    "51000000-0000-4000-8000-000000000010",
                    "51000000-0000-4000-8000-000000000011",
                  ],
                },
              ],
            },
          }
        : name === "matching"
          ? {
              gameType: "MATCHING",
              prompt: "Ghép cặp bóng",
              matching: {
                sourceAssetIds: [
                  "52000000-0000-4000-8000-000000000001",
                  "52000000-0000-4000-8000-000000000002",
                ],
              },
            }
          : {
              gameType: generated.gameType,
              prompt: "Mô tả trò chơi thử",
            },
    );
    const game = creator.getSnapshot().draft.game;
    const reader = api.createPreviewReader(game);
    const ids = getGameContentAssetIds(game.gameContent);
    const resolver = createPreviewAssetResolver(ids, reader);
    t.after(() => {
      resolver.stop();
      creator.cancel();
    });
    resolver.start();
    await until(() => resolver.getSnapshot().status === "ready");
    assert.equal(calls.length, 1 + ids.length);
    assert.ok(
      Object.values(resolver.getSnapshot().urls).every((url) =>
        url.endsWith("keep%2Foriginal"),
      ),
    );
    const html = renderToStaticMarkup(
      React.createElement(GamePreview, {
        content: game.gameContent,
        assetReader: reader,
      }),
    );
    assert.ok(html.includes(game.gameContent.instruction));
    assert.match(html, /Chơi lại/);
    let completed = 0;
    const runtime = createGameController(game.gameContent, {
      onComplete: () => completed++,
    });
    if (name === "counting") {
      runtime.dispatch({ actionType: "SELECT_CHOICE", sourceId: "choice-3" });
      assert.equal(runtime.getState().completed, false);
      runtime.dispatch({
        actionType: "SELECT_CHOICE",
        sourceId: game.gameContent.correctChoiceId,
      });
    } else if (name === "matching") {
      runtime.dispatch({
        actionType: "MATCH_DROP",
        sourceId: game.gameContent.pairs[0].sourceId,
        targetId: game.gameContent.pairs[1].targetId,
      });
      assert.equal(runtime.getState().completed, false);
      for (const pair of game.gameContent.pairs)
        runtime.dispatch({ actionType: "MATCH_DROP", ...pair });
    } else {
      const item = game.gameContent.items[0];
      const wrong = game.gameContent.groups.find(
        (group) => group.id !== item.correctGroupId,
      );
      runtime.dispatch({
        actionType: "CLASSIFY_DROP",
        sourceId: item.id,
        targetId: wrong.id,
      });
      assert.equal(runtime.getState().completed, false);
      for (const entry of game.gameContent.items)
        runtime.dispatch({
          actionType: "CLASSIFY_DROP",
          sourceId: entry.id,
          targetId: entry.correctGroupId,
        });
    }
    assert.equal(runtime.getState().completed, true);
    assert.equal(completed, 1);
    runtime.reset();
    assert.equal(runtime.getState().completed, false);
    assert.equal(runtime.getState().attemptCount, 0);
    // Every request above is generation or scoped URL resolution, including completion/reset.
    assert.ok(
      calls.every(
        (call) =>
          call.method === "POST" && /\/game-generation\//.test(call.url),
      ),
    );
    resolver.stop();
    creator.cancel();
  });
}
test("invalid success data, mismatched game type or missing preview proof cannot replace a draft", () => {
  for (const value of [
    null,
    {},
    { ...result(), gameType: "MATCHING" },
    { ...result(), gameContent: { schemaVersion: 99 } },
    { ...result(), generation: { ...result().generation, preview: undefined } },
  ])
    assert.throws(() => parseGeneratedGame(value, "COUNTING"), {
      code: "INVALID_RESPONSE",
    });
});
test("provider/network/authorization failures use safe messages and never retry automatically", async () => {
  for (const [status, code] of [
    [422, "ASSETS_INSUFFICIENT"],
    [503, "AI_NOT_CONFIGURED"],
    [429, "AI_QUOTA_EXCEEDED"],
    [401, "UNAUTHORIZED"],
    [403, "FORBIDDEN"],
    [504, "AI_TIMEOUT"],
  ]) {
    let calls = 0;
    const api = new GameGenerationApi(
      "fixture",
      "http://api.example.test",
      async () => {
        calls++;
        return Response.json(
          { success: false, code, message: "secret raw provider failure" },
          { status },
        );
      },
    );
    await assert.rejects(
      api.generate(input),
      (error) => error.status === status && !error.message.includes("secret"),
    );
    assert.equal(calls, 1);
  }
  await assert.rejects(
    new GameGenerationApi("fixture", "http://api.example.test", async () => {
      throw new Error("private network data");
    }).generate(input),
    { code: "NETWORK_ERROR" },
  );
});
test("client has a deadline and external cancellation prevents stale completion", async () => {
  const fetcher = (_url, init) =>
    new Promise((_resolve, reject) =>
      init.signal.addEventListener("abort", () =>
        reject(new DOMException("cancelled", "AbortError")),
      ),
    );
  await assert.rejects(
    new GameGenerationApi(
      "fixture",
      "http://api.example.test",
      fetcher,
      10,
    ).generate(input),
    { code: "CLIENT_TIMEOUT" },
  );
  const signal = new AbortController();
  const promise = new GameGenerationApi(
    "fixture",
    "http://api.example.test",
    fetcher,
  ).generate(input, signal.signal);
  signal.abort();
  await assert.rejects(promise, { name: "AbortError" });
});
test("controller blocks duplicate clicks synchronously and publishes loading", async () => {
  const pending = deferred();
  let calls = 0;
  const controller = createGameCreationController({
    generate: () => {
      calls++;
      return pending.promise;
    },
  });
  const first = controller.generate(input);
  const second = controller.generate(input);
  assert.equal(controller.getSnapshot().status, "generating");
  assert.equal(await second, false);
  assert.equal(calls, 1);
  pending.resolve(result());
  assert.equal(await first, true);
  assert.equal(controller.getSnapshot().status, "ready");
});
test("failed regenerate preserves the exact old preview and successful identical content gets a new revision", async () => {
  let next = async () => result();
  const controller = createGameCreationController({ generate: () => next() });
  await controller.generate(input);
  const old = controller.getSnapshot().draft;
  next = async () => {
    throw new GameGenerationApiError(
      "Thử lại sau",
      503,
      "AI_SERVICE_UNAVAILABLE",
    );
  };
  await controller.generate(input);
  assert.equal(controller.getSnapshot().draft, old);
  assert.equal(controller.getSnapshot().status, "error");
  next = async () => result();
  await controller.generate(input);
  assert.equal(controller.getSnapshot().draft.revision, old.revision + 1);
  assert.equal(controller.getSnapshot().error, null);
});
test("late response after unmount/identity change is ignored and refreshed gateway preserves draft", async () => {
  const late = deferred();
  const controller = createGameCreationController({
    generate: () => late.promise,
  });
  const request = controller.generate(input);
  controller.cancel();
  late.resolve(result());
  assert.equal(await request, false);
  assert.equal(controller.getSnapshot().draft, null);
  let calls = 0;
  controller.setGateway({
    generate: async () => {
      calls++;
      return result();
    },
  });
  await controller.generate(input);
  const draft = controller.getSnapshot().draft;
  controller.setGateway({
    generate: async () => {
      calls++;
      return result("matching");
    },
  });
  assert.equal(controller.getSnapshot().draft, draft);
  await controller.generate({
    gameType: "MATCHING",
    prompt: "Ghép cặp bóng",
    matching: {
      sourceAssetIds: [
        "52000000-0000-4000-8000-000000000001",
        "52000000-0000-4000-8000-000000000002",
      ],
    },
  });
  assert.equal(controller.getSnapshot().draft.game.gameType, "MATCHING");
  assert.equal(calls, 2);
});
test("empty/too-long request never leaves controller stuck in generating", async () => {
  const controller = createGameCreationController({
    generate: () => assert.fail("Invalid prompt must not call API"),
  });
  assert.equal(await controller.generate({ ...input, prompt: " " }), false);
  assert.equal(controller.getSnapshot().status, "error");
  assert.equal(
    await controller.generate({ ...input, prompt: "x".repeat(2001) }),
    false,
  );
});

test("a 401 from an old gateway does not invalidate a refreshed session", async () => {
  const pending = deferred();
  const controller = createGameCreationController({
    generate: () => pending.promise,
  });
  const request = controller.generate(input);
  controller.setGateway({ generate: async () => result() });
  pending.reject(
    new GameGenerationApiError("Expired old access token", 401, "UNAUTHORIZED"),
  );
  assert.equal(await request, false);
  assert.equal(controller.getSnapshot().error.code, "SESSION_UPDATED");
  assert.equal(controller.getSnapshot().error.status, 0);
  await controller.generate(input);
  assert.equal(controller.getSnapshot().status, "ready");
});
test("scoped asset reader deduplicates and refreshes expiring signed URLs without changing their hostname", async () => {
  let calls = 0;
  const api = new GameGenerationApi(
    "fixture",
    "http://api.example.test",
    async () => {
      calls++;
      return Response.json(envelope(resource()));
    },
  );
  const game = result();
  const reader = api.createPreviewReader(game);
  const id = getGameContentAssetIds(game.gameContent)[0];
  const values = await Promise.all([
    reader.getReadUrl(id),
    reader.getReadUrl(id),
  ]);
  assert.equal(calls, 1);
  assert.equal(values[0].url, resource().url);
  await reader.getReadUrl(id);
  assert.equal(calls, 1);
  await reader.getReadUrl(id, true);
  assert.equal(calls, 2);
  await assert.rejects(
    reader.getReadUrl("8e180e94-9105-4be1-9fea-f6cf43144099"),
    { status: 403 },
  );
  game.generation.preview.expiresAt = new Date(Date.now() - 1).toISOString();
  await assert.rejects(reader.getReadUrl(id, true), {
    code: "PREVIEW_ACCESS_EXPIRED",
  });
  assert.equal(calls, 2);
});
test("missing/inactive assets and expired preview proof appear as existing Preview errors", async () => {
  for (const [status, code, text] of [
    [404, "NOT_FOUND", "Ảnh không tồn tại"],
    [409, "ASSETS_CHANGED", "ngừng sử dụng"],
    [410, "PREVIEW_ACCESS_EXPIRED", "hết hạn"],
  ]) {
    const api = new GameGenerationApi(
      "fixture",
      "http://api.example.test",
      async () => Response.json({ success: false, code }, { status }),
    );
    const game = result();
    const resolver = createPreviewAssetResolver(
      getGameContentAssetIds(game.gameContent),
      api.createPreviewReader(game),
    );
    resolver.start();
    await until(() => resolver.getSnapshot().status === "error");
    assert.ok(
      resolver
        .getSnapshot()
        .issues.every((issue) => issue.message.includes(text)),
    );
    resolver.stop();
  }
});

// ---- PATTERN ----
const patternInput = {
  gameType: "PATTERN",
  prompt: "dãy thỏ và gà con",
  pattern: { rules: ["AB"], sequenceCount: 5 },
};
function patternResult() {
  const value = result("pattern");
  value.generation = { ...value.generation, model: "deterministic", attempts: 0, warnings: [] };
  return value;
}
test("PATTERN request sends its rule options; other types never send them", async () => {
  const bodies = [];
  const api = new GameGenerationApi("t", "http://api.example.test", async (_url, init) => {
    bodies.push(JSON.parse(init.body));
    return Response.json(envelope(bodies.length === 1 ? patternResult() : result()));
  });
  await api.generate(patternInput);
  await api.generate({ ...input, pattern: { rules: ["AB"], sequenceCount: 5 } });
  assert.deepEqual(bodies[0], patternInput);
  assert.equal("pattern" in bodies[1], false);
});
test("a deterministic PATTERN preview (0 model attempts) is accepted", () => {
  const parsed = parseGeneratedGame(patternResult(), "PATTERN");
  assert.equal(parsed.gameContent.gameType, "PATTERN");
  assert.equal(parsed.generation.attempts, 0);
  // Model-generated types still need 1–2 attempts.
  const counting = result();
  counting.generation.attempts = 0;
  assert.throws(() => parseGeneratedGame(counting, "COUNTING"), { code: "INVALID_RESPONSE" });
});
test("PATTERN_ASSETS_INSUFFICIENT has its own message", async () => {
  const api = new GameGenerationApi("t", "http://api.example.test", async () =>
    Response.json({ success: false, code: "PATTERN_ASSETS_INSUFFICIENT", message: "x" }, { status: 422 }),
  );
  await assert.rejects(api.generate(patternInput), (error) => {
    assert.equal(error.code, "PATTERN_ASSETS_INSUFFICIENT");
    assert.match(error.message, /chưa đủ hình/);
    return true;
  });
});
test("creator offers the PATTERN option", () => {
  assert.ok(gameCreationOptions.some((option) => option.type === "PATTERN"));
});

test("shape recognition requests carry deterministic mode and objectAssetIds; difficulty is chosen after preview", async () => {
  const { validateGameRequest: validate } = await import("../src/features/game-creation/api.ts");
  const clockId = "00000000-0000-4000-8000-000000000011";
  const ballId = "00000000-0000-4000-8000-000000000012";
  const request = validate({
    gameType: "SHAPE_RECOGNITION",
    prompt: "Nhận biết hình",
    shapeRecognition: { mode: "MIXED", objectAssetIds: [clockId, ballId] },
  });
  assert.deepEqual(request, {
    gameType: "SHAPE_RECOGNITION",
    prompt: "Nhận biết hình",
    shapeRecognition: { mode: "MIXED", objectAssetIds: [clockId, ballId] },
  });
  assert.throws(() => validate({ gameType: "SHAPE_RECOGNITION", prompt: "Nhận biết hình" }), /SHAPE_PICK_INVALID|đồ vật/);
});


test("shape form offers three mode cards and visual object picker without difficulty before preview", async () => {
  const options = await import("../src/features/game-creation/shape-options.tsx");
  const { ShapePickOptionsForm, SHAPE_MODE_CARDS, ShapeGenerationWarnings } = options;
  assert.equal("ShapeDifficultyOptions" in options, false);
  assert.equal(SHAPE_MODE_CARDS.length, 3);
  const assets = [
    { id: "00000000-0000-4000-8000-000000000011", name: "Đồng hồ treo tường", objectType: "WALL_CLOCK", shape: "CIRCLE", questionMode: "FLAT_SHAPE", fidelity: "EXACT", image: null },
    { id: "00000000-0000-4000-8000-000000000012", name: "Quả bóng đá", objectType: "SOCCER_BALL", shape: "SPHERE", questionMode: "SOLID_SHAPE", fidelity: "EXACT", image: null },
  ];
  const form = renderToStaticMarkup(
    React.createElement(ShapePickOptionsForm, {
      assets,
      value: { mode: "MIXED", objectAssetIds: [assets[0].id] },
      onChange() {},
      showErrors: false,
    }),
  );
  for (const card of SHAPE_MODE_CARDS) assert.ok(form.includes(card.title.replace(/&/g, "&amp;")));
  assert.match(form, /Đồng hồ treo tường/);
  assert.match(form, /Quả bóng đá/);
  assert.match(form, /Câu 1/);
  assert.doesNotMatch(form, /type="radio"|Trung bình/);
  const warnings = renderToStaticMarkup(React.createElement(ShapeGenerationWarnings, { generation: { warnings: ["SHAPE_OBJECTS_UNAVAILABLE", "SHAPE_OBJECTS_SKIPPED", "SHAPE_MIXED_COMPLETED"], unavailableRequests: ["xúc xắc", "viên gạch"] } }));
  assert.match(warnings, /Chưa có học liệu: xúc xắc, viên gạch/);
  assert.match(warnings, /chưa tạo được câu hỏi rõ ràng/);
  assert.match(warnings, /Đã thêm một câu loại còn lại/);
});

test("matching requests require 2-10 shadow-paired sourceAssetIds and deterministic attempts === 0", async () => {
  const { validateGameRequest: validate } = await import("../src/features/game-creation/api.ts");
  const catId = "52000000-0000-4000-8000-000000000001";
  const dogId = "52000000-0000-4000-8000-000000000002";
  assert.deepEqual(
    validate({ gameType: "MATCHING", prompt: "ignored", matching: { sourceAssetIds: [catId, dogId] } }),
    { gameType: "MATCHING", prompt: "Ghép cặp bóng", matching: { sourceAssetIds: [catId, dogId] } },
  );
  assert.throws(() => validate({ gameType: "MATCHING", prompt: "Ghép mèo và chó" }), /2 đến 10/);
  assert.throws(
    () => validate({ gameType: "MATCHING", prompt: "Ghép cặp", matching: { sourceAssetIds: [catId] } }),
    /2 đến 10/,
  );
  const bad = result("matching");
  bad.generation.attempts = 1;
  assert.throws(() => parseGeneratedGame(bad, "MATCHING"), { code: "INVALID_RESPONSE" });
});

test("matching form parses shadow-paired assets, filters, validates, and renders shadow thumbnails", async () => {
  const { parseMatchingAssetChoices, filterMatchingAssets } = await import("../src/features/game-creation/matching-assets.ts");
  const {
    MatchingPickOptionsForm,
    toggleMatchingAsset,
    quickPickMatchingAssets,
    matchingPickIssue,
  } = await import("../src/features/game-creation/matching-options.tsx");
  const expiresAt = new Date(Date.now() + 60000).toISOString();
  const raw = [
    {
      id: "52000000-0000-4000-8000-000000000001",
      name: "Con mèo",
      objectType: "CAT",
      category: "ANIMAL",
      shadowId: "52000000-0000-4000-8000-000000000101",
      shadowName: "Bóng con mèo",
      image: { url: "https://cdn.example.test/cat.png", expiresIn: 60, expiresAt },
      shadowImage: { url: "https://cdn.example.test/cat-shadow.png", expiresIn: 60, expiresAt },
    },
    {
      id: "52000000-0000-4000-8000-000000000002",
      name: "Con chó",
      objectType: "DOG",
      category: "ANIMAL",
      shadowId: "52000000-0000-4000-8000-000000000102",
      shadowName: "Bóng con chó",
      image: null,
      shadowImage: null,
    },
  ];
  const parsed = parseMatchingAssetChoices(raw);
  assert.ok(parsed);
  assert.equal(parsed.length, 2);
  assert.equal(parseMatchingAssetChoices([{ id: "bad" }]), null);
  assert.deepEqual(filterMatchingAssets(parsed, "meo").map((a) => a.id), [raw[0].id]);
  assert.deepEqual(toggleMatchingAsset([raw[0].id], raw[1].id), [raw[0].id, raw[1].id]);
  assert.deepEqual(toggleMatchingAsset([raw[0].id, raw[1].id], raw[0].id), [raw[1].id]);
  assert.deepEqual(quickPickMatchingAssets(parsed, 4), [raw[0].id, raw[1].id]);
  assert.match(matchingPickIssue({ sourceAssetIds: [raw[0].id] }, parsed), /2 đến 10/);
  assert.equal(matchingPickIssue({ sourceAssetIds: [raw[0].id, raw[1].id] }, parsed), "");

  const html = renderToStaticMarkup(
    React.createElement(MatchingPickOptionsForm, {
      assets: parsed,
      value: { sourceAssetIds: [raw[0].id, raw[1].id] },
      onChange() {},
      showErrors: false,
    }),
  );
  assert.match(html, /Con mèo/);
  assert.match(html, /Con chó/);
  assert.match(html, /Cặp 1/);
  assert.match(html, /Cặp 2/);
  assert.match(html, /cat-shadow\.png/);
});
