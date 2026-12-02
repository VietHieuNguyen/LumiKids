import { gameAssetIdSchema } from "@lumikids/shared";
import { parseAssetReadUrl } from "../game-assets/api";
import type { AssetReadUrl } from "../game-assets/types";

export interface ComparisonAssetChoice {
  id: string;
  name: string;
  objectType: string;
  category: string;
  image: AssetReadUrl | null;
}

export const COMPARISON_CATEGORY_LABELS: Readonly<Record<string, string>> = {
  FRUIT: "Hoa quả",
  VEGETABLE: "Rau củ",
  ANIMAL: "Động vật",
  SCHOOL_SUPPLY: "Đồ dùng học tập",
  TOY: "Đồ chơi",
  FOOD: "Đồ ăn & thức uống",
  VEHICLE: "Phương tiện",
  OBJECT: "Đồ vật quen thuộc",
  HOUSEHOLD: "Đồ dùng gia đình",
  KITCHENWARE: "Đồ dùng bếp",
  PLANT: "Cây cối",
};

export const COMPARISON_CATEGORY_ORDER: readonly string[] = [
  "FRUIT",
  "VEGETABLE",
  "ANIMAL",
  "SCHOOL_SUPPLY",
  "TOY",
  "FOOD",
  "VEHICLE",
  "OBJECT",
  "HOUSEHOLD",
  "KITCHENWARE",
  "PLANT",
];

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parseOptionalImage(value: unknown): AssetReadUrl | null | undefined {
  if (value === null || value === undefined) return null;
  try {
    return parseAssetReadUrl(value);
  } catch {
    return undefined;
  }
}

export function parseComparisonAssetChoices(value: unknown): ComparisonAssetChoice[] | null {
  if (!Array.isArray(value)) return null;
  const out: ComparisonAssetChoice[] = [];
  for (const item of value) {
    if (
      !record(item) ||
      !gameAssetIdSchema.safeParse(item.id).success ||
      typeof item.name !== "string" ||
      !item.name.trim() ||
      typeof item.objectType !== "string" ||
      typeof item.category !== "string"
    )
      return null;
    const image = parseOptionalImage(item.image);
    if (image === undefined) return null;
    out.push({
      id: item.id as string,
      name: item.name.trim(),
      objectType: item.objectType,
      category: item.category,
      image,
    });
  }
  return out;
}

export function comparisonAssetsExpireAt(items: readonly ComparisonAssetChoice[]): number | null {
  const times = items
    .map((item) => (item.image ? Date.parse(item.image.expiresAt) : Number.NaN))
    .filter(Number.isFinite);
  return times.length ? Math.min(...times) : null;
}

export function comparisonCategoryLabel(category: string): string {
  return COMPARISON_CATEGORY_LABELS[category] ?? "Đồ vật khác";
}

export function groupComparisonAssets(
  items: readonly ComparisonAssetChoice[],
): { category: string; label: string; items: ComparisonAssetChoice[] }[] {
  const byCategory = new Map<string, ComparisonAssetChoice[]>();
  for (const item of items) {
    const list = byCategory.get(item.category);
    if (list) list.push(item);
    else byCategory.set(item.category, [item]);
  }
  const order = (cat: string) => {
    const idx = COMPARISON_CATEGORY_ORDER.indexOf(cat);
    return idx === -1 ? 999 : idx;
  };
  return [...byCategory.entries()]
    .sort(([a], [b]) => order(a) - order(b) || a.localeCompare(b))
    .map(([category, list]) => ({
      category,
      label: comparisonCategoryLabel(category),
      items: list,
    }));
}

function foldVietnamese(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .trim();
}

export function filterComparisonAssets(
  items: readonly ComparisonAssetChoice[],
  category: string,
  query: string,
): ComparisonAssetChoice[] {
  const needle = foldVietnamese(query);
  return items.filter((item) => {
    if (category && item.category !== category) return false;
    if (!needle) return true;
    return (
      foldVietnamese(item.name).includes(needle) ||
      foldVietnamese(comparisonCategoryLabel(item.category)).includes(needle)
    );
  });
}

