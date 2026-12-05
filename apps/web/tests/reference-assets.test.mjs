import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup as render } from "react-dom/server";
import {
  filterReferenceAnimals,
  filterReferenceEnvironments,
  parseReferenceAssetCatalog,
  referenceCatalogExpireAt,
} from "../src/features/game-creation/reference-assets.ts";
import { ReferenceAssetsPanel } from "../src/features/game-creation/reference-assets-panel.tsx";

const fixtureTime = Date.now();
const sampleCatalog = {
  animals: [
    {
      id: "00000000-0000-4000-8000-000000000001",
      name: "Con sư tử",
      objectType: "LION",
      habitats: ["LAND", "SAVANNA"],
      hasShadow: true,
      image: {
        url: "https://storage.example.test/lion.png",
        expiresIn: 300,
        expiresAt: new Date(fixtureTime + 300_000).toISOString(),
      },
    },
    {
      id: "00000000-0000-4000-8000-000000000002",
      name: "Cá heo",
      objectType: "DOLPHIN",
      habitats: ["WATER", "SEA"],
      hasShadow: false,
      image: null,
    },
  ],
  environments: [
    {
      id: "00000000-0000-4000-8000-000000000003",
      name: "Thảo nguyên",
      objectType: "ENVIRONMENT_SAVANNA",
      habitat: "SAVANNA",
      image: {
        url: "https://storage.example.test/savanna.png",
        expiresIn: 300,
        expiresAt: new Date(fixtureTime + 120_000).toISOString(),
      },
    },
  ],
};

test("parseReferenceAssetCatalog validates animals, environments and computes earliest expiry", () => {
  const parsed = parseReferenceAssetCatalog(sampleCatalog);
  assert.equal(parsed.animals.length, 2);
  assert.equal(parsed.environments.length, 1);
  assert.equal(
    referenceCatalogExpireAt(parsed),
    fixtureTime + 120_000,
  );
  assert.throws(() => parseReferenceAssetCatalog({ animals: "bad", environments: [] }));
  assert.throws(() =>
    parseReferenceAssetCatalog({
      animals: [{ ...sampleCatalog.animals[0], id: "not-a-uuid" }],
      environments: [],
    }),
  );
});

test("reference search filters Vietnamese names and habitats without requiring accents", () => {
  const parsed = parseReferenceAssetCatalog(sampleCatalog);
  assert.deepEqual(
    filterReferenceAnimals(parsed.animals, "su tu").map((a) => a.name),
    ["Con sư tử"],
  );
  assert.deepEqual(
    filterReferenceAnimals(parsed.animals, "bien").map((a) => a.name),
    ["Cá heo"],
  );
  assert.deepEqual(
    filterReferenceEnvironments(parsed.environments, "thao nguyen").map((e) => e.name),
    ["Thảo nguyên"],
  );
});

test("ReferenceAssetsPanel renders pictures, names, and stays strictly read-only", () => {
  const parsed = parseReferenceAssetCatalog(sampleCatalog);
  const classificationHtml = render(
    h(ReferenceAssetsPanel, {
      gameType: "CLASSIFICATION",
      catalog: parsed,
      loading: false,
      error: "",
    }),
  );
  assert.match(classificationHtml, /chỉ để tham khảo/);
  assert.match(classificationHtml, /Con vật \(2\)/);
  assert.match(classificationHtml, /Môi trường \(1\)/);
  assert.match(classificationHtml, /https:\/\/storage\.example\.test\/lion\.png/);
  assert.match(classificationHtml, /Con sư tử/);
  assert.match(classificationHtml, /Trên cạn · Thảo nguyên/);
  assert.match(classificationHtml, /Cá heo/);
  // Strictly read-only: no checkboxes or radios inside the reference panel.
  assert.doesNotMatch(classificationHtml, /type="checkbox"/);
  assert.doesNotMatch(classificationHtml, /type="radio"/);
  assert.doesNotMatch(classificationHtml, /Có hình bóng/);

  const matchingHtml = render(
    h(ReferenceAssetsPanel, {
      gameType: "MATCHING",
      catalog: parsed,
      loading: false,
      error: "",
    }),
  );
  assert.match(matchingHtml, /Có hình bóng/);
});

