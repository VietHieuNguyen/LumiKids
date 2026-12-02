import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import {
  ClassificationPickOptionsForm,
  classificationPickIssue,
  classificationPickOptions,
  environmentChoices,
  toggleEnvironmentId,
} from "../src/features/game-creation/classification-pick-options.tsx";
import { parseGeneratedGame, validateGameRequest } from "../src/features/game-creation/api.ts";

const uuid = (n) => `51000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const animals = [
  { id: uuid(1), name: "Con mèo", objectType: "cat", habitats: ["LAND"], hasShadow: false, image: null },
  { id: uuid(2), name: "Con ếch", objectType: "frog", habitats: ["LAND", "WATER"], hasShadow: false, image: null },
];
const environments = [
  { id: uuid(10), name: "Trên cạn", objectType: "land", habitat: "LAND", image: null },
  { id: uuid(11), name: "Dưới nước", objectType: "water", habitat: "WATER", image: null },
];
const row = (id, animalAssetId, environmentAssetIds) => ({ id, animalAssetId, environmentAssetIds });

test("classification picks allow multiple environments per animal and need at least two distinct environments", () => {
  assert.equal(classificationPickIssue([row("p1", uuid(2), [uuid(10), uuid(11)])], animals, environments), "");
  assert.equal(classificationPickIssue([row("p1", uuid(1), [uuid(10)]), row("p2", uuid(2), [uuid(10), uuid(11)])], animals, environments), "");
  assert.match(classificationPickIssue([row("p1", uuid(1), [uuid(10)]), row("p2", uuid(2), [uuid(10)])], animals, environments), /hai môi trường/);
  assert.match(classificationPickIssue([row("p1", uuid(1), [uuid(10)]), row("p2", uuid(1), [uuid(11)])], animals, environments), /một lần/);
  assert.match(classificationPickIssue([row("p1", uuid(1), [])], animals, environments), /ít nhất một môi trường/);
  assert.match(classificationPickIssue(Array.from({ length: 11 }, (_, n) => row(`p${n}`, uuid(1), [uuid(10)])), animals, environments), /1 đến 10/);
});

test("toggleEnvironmentId adds and removes environments cleanly", () => {
  const added = toggleEnvironmentId([uuid(10)], uuid(11));
  assert.deepEqual(added, [uuid(10), uuid(11)]);
  assert.deepEqual(toggleEnvironmentId(added, uuid(10)), [uuid(11)]);
});

test("environments that fit the animal are offered first", () => {
  const { suggested, others } = environmentChoices(animals[0], environments);
  assert.deepEqual(suggested.map((env) => env.name), ["Trên cạn"]);
  assert.deepEqual(others.map((env) => env.name), ["Dưới nước"]);
});

test("the request carries multi-environment picks and no free prompt", () => {
  const classification = classificationPickOptions([
    row("p1", uuid(1), [uuid(10)]),
    row("p2", uuid(2), [uuid(10), uuid(11)]),
  ]);
  assert.deepEqual(validateGameRequest({ gameType: "CLASSIFICATION", prompt: "Phân loại", classification }), {
    gameType: "CLASSIFICATION",
    prompt: "Phân loại",
    classification,
  });
  assert.throws(() => validateGameRequest({ gameType: "CLASSIFICATION", prompt: "Phân loại", classification: { items: [classification.items[0]] } }));
});

test("the form renders checkboxes per animal with suggested environments marked", () => {
  const html = render(
    h(ClassificationPickOptionsForm, {
      animals,
      environments,
      value: [row("p1", uuid(2), [uuid(10), uuid(11)])],
      onChange() {},
      showErrors: true,
    }),
  );
  assert.match(html, /Nơi sống đúng \(tích 1 hoặc nhiều đáp án\)/);
  assert.equal(html.match(/type="checkbox"/g)?.length, 2);
  assert.equal(html.match(/data-suggested="true"/g)?.length, 2);
  assert.match(html, /Đã chọn 2/);
  assert.match(html, /Số nhóm môi trường trên bảng:.*2/);
  assert.match(html, /Thêm con vật \(1\/10\)/);
});

test("parseGeneratedGame accepts deterministic CLASSIFICATION (0 attempts) and rejects prompt-only requests", () => {
  assert.throws(() => validateGameRequest({ gameType: "CLASSIFICATION", prompt: "Phân loại" }), { code: "INVALID_INPUT" });
  const future = new Date(Date.now() + 3_600_000).toISOString();
  const response = {
    gameType: "CLASSIFICATION",
    gameContent: {
      schemaVersion: 2,
      gameType: "CLASSIFICATION",
      instruction: "Bé hãy đưa mỗi con vật về đúng nơi sống của nó nhé!",
      items: [
        { id: "i1", assetId: uuid(1), label: "Con mèo", correctGroupIds: ["g1"] },
        { id: "i2", assetId: uuid(2), label: "Con ếch", correctGroupIds: ["g1", "g2"] },
      ],
      groups: [
        { id: "g1", label: "Trên cạn", assetId: uuid(10) },
        { id: "g2", label: "Dưới nước", assetId: uuid(11) },
      ],
      completionRule: "ALL_ITEMS_CLASSIFIED_CORRECTLY",
    },
    generation: {
      requestId: uuid(99),
      model: "deterministic",
      attempts: 0,
      reviewRequired: true,
      warnings: [],
      validatedAt: new Date().toISOString(),
      preview: { token: "preview-token", expiresAt: future },
    },
  };
  const parsed = parseGeneratedGame(response, "CLASSIFICATION");
  assert.equal(parsed.gameContent.gameType, "CLASSIFICATION");
  assert.equal(parsed.generation.attempts, 0);
  assert.throws(
    () => parseGeneratedGame({ ...response, generation: { ...response.generation, attempts: 1 } }, "CLASSIFICATION"),
    { code: "INVALID_RESPONSE" },
  );
});
