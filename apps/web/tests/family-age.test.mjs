import assert from "node:assert/strict";
import { test } from "node:test";
import { familyAge } from "../src/features/family/family-age.ts";

test("Kho gia đình mở từ sinh nhật 3 tuổi và dừng ở sinh nhật 6 tuổi theo ngày Việt Nam", () => {
  const before = new Date("2026-12-23T16:59:59Z");
  const birthday = new Date("2026-12-23T17:00:00Z");
  assert.match(familyAge("2023-12-24", before).warning, /chưa đủ 3/);
  assert.equal(familyAge("2023-12-24", birthday).warning, "");
  assert.equal(familyAge("2020-12-24", before).warning, "");
  assert.match(familyAge("2020-12-24", birthday).warning, /qua độ tuổi/);
  assert.equal(familyAge("", birthday).warning, "");
  assert.match(familyAge("2026-12-25", birthday).warning, /tương lai/);
});
