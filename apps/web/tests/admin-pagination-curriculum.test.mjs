import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Pagination } from "../src/features/admin/data-table.tsx";

test("shared Pagination renders range, page numbers and optional custom sizeOptions", () => {
  const defaultMarkup = renderToStaticMarkup(
    createElement(Pagination, {
      page: 2,
      pages: 4,
      total: 90,
      size: 25,
      onPage() {},
      onSize() {},
    }),
  );
  assert.match(defaultMarkup, /Hiển thị .*26–50.*trong .*90/);
  assert.match(defaultMarkup, /Mỗi trang/);
  assert.match(defaultMarkup, /value="25"[^>]*selected=""/);
  assert.match(defaultMarkup, /aria-label="Trang 4"/);

  const customSizesMarkup = renderToStaticMarkup(
    createElement(Pagination, {
      page: 1,
      pages: 3,
      total: 45,
      size: 20,
      sizeOptions: [12, 20, 40, 100],
      onPage() {},
      onSize() {},
    }),
  );
  assert.match(customSizesMarkup, /<option value="12">12<\/option>/);
  assert.match(customSizesMarkup, /<option value="20"[^>]*>20<\/option>/);
  assert.match(customSizesMarkup, /<option value="40">40<\/option>/);
  assert.match(customSizesMarkup, /<option value="100">100<\/option>/);
});

test("school-years, token-usage, game-assets and game-library reuse shared Pagination", () => {
  const pages = [
    "../src/features/admin/school-years-page.tsx",
    "../src/features/token-usage/token-usage-page.tsx",
    "../src/features/game-assets/components/asset-library.tsx",
    "../src/features/game-library/library-page.tsx",
  ];
  for (const rel of pages) {
    const source = readFileSync(new URL(rel, import.meta.url), "utf8");
    assert.match(source, /import[\s\S]*\bPagination\b[\s\S]*from\s+["'].*data-table["']/, `${rel} must import shared Pagination`);
    assert.match(source, /<Pagination\b/, `${rel} must render shared <Pagination>`);
  }
  const tokenUsageSource = readFileSync(new URL("../src/features/token-usage/token-usage-page.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(tokenUsageSource, /Phân trang lịch sử token/);
  const assetsSource = readFileSync(new URL("../src/features/game-assets/components/asset-library.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(assetsSource, /Phân trang thư viện hình ảnh/);
  const assetFiltersSource = readFileSync(new URL("../src/features/game-assets/components/asset-filters.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(assetFiltersSource, /Số ảnh mỗi trang/);
  const gameLibSource = readFileSync(new URL("../src/features/game-library/library-page.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(gameLibSource, /Phân trang kho trò chơi/);
});

test("admin curriculum UI removes TLCN notes and spec IDs", () => {
  const source = readFileSync(new URL("../src/features/curriculum/admin-curriculum-page.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(source, /TLCN|tlcn/);
  assert.doesNotMatch(source, /FR-1\.6/);
  assert.doesNotMatch(source, /bảo toàn lịch sử/);
  assert.doesNotMatch(source, /ghi đè kết quả cũ/);
});
