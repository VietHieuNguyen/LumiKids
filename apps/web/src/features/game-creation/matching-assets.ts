import type { MatchingOptions } from "@lumikids/shared";
import { gameAssetIdSchema } from "@lumikids/shared";
import { parseAssetReadUrl } from "../game-assets/api";
import type { AssetReadUrl } from "../game-assets/types";

export interface MatchingAssetChoice {
  id: string;
  name: string;
  objectType: string;
  category: string;
  shadowId: string;
  shadowName: string;
  image: AssetReadUrl | null;
  shadowImage: AssetReadUrl | null;
}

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

export function parseMatchingAssetChoices(
  value: unknown,
): MatchingAssetChoice[] | null {
  if (!Array.isArray(value)) return null;
  const out: MatchingAssetChoice[] = [];
  for (const item of value) {
    if (!record(item)) return null;
    if (
      !gameAssetIdSchema.safeParse(item.id).success ||
      !gameAssetIdSchema.safeParse(item.shadowId).success ||
      typeof item.name !== "string" ||
      !item.name.trim() ||
      typeof item.objectType !== "string" ||
      typeof item.category !== "string" ||
      typeof item.shadowName !== "string" ||
      !item.shadowName.trim()
    )
      return null;
    const image = parseOptionalImage(item.image);
    const shadowImage = parseOptionalImage(item.shadowImage);
    if (image === undefined || shadowImage === undefined) return null;
    out.push({
      id: item.id as string,
      name: item.name.trim(),
      objectType: item.objectType,
      category: item.category,
      shadowId: item.shadowId as string,
      shadowName: item.shadowName.trim(),
      image,
      shadowImage,
    });
  }
  return out;
}

export function matchingAssetsExpireAt(
  items: readonly MatchingAssetChoice[],
): number | null {
  const times = items
    .flatMap((item) => [
      item.image ? Date.parse(item.image.expiresAt) : Number.NaN,
      item.shadowImage ? Date.parse(item.shadowImage.expiresAt) : Number.NaN,
    ])
    .filter(Number.isFinite);
  return times.length ? Math.min(...times) : null;
}

function foldVietnamese(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .trim();
}

export function filterMatchingAssets(
  items: readonly MatchingAssetChoice[],
  query: string,
): MatchingAssetChoice[] {
  const needle = foldVietnamese(query);
  if (!needle) return [...items];
  return items.filter(
    (item) =>
      foldVietnamese(item.name).includes(needle) ||
      foldVietnamese(item.objectType).includes(needle) ||
      foldVietnamese(item.shadowName).includes(needle),
  );
}


/** The label sent with a matching request; the options alone decide the game. */
export function matchingPrompt(options: MatchingOptions): string {
  return "colorAgeGroupId" in options ? "Nối cùng màu" : "Ghép cặp bóng";
}
