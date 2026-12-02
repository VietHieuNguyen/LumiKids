import {
  SHAPE_FIDELITIES,
  SHAPE_LABELS,
  gameAssetIdSchema,
  shapeQuestionModeSchema,
  shapeValueSchema,
} from "@lumikids/shared";
import type {
  ShapeFidelity,
  ShapeGameMode,
  ShapeQuestionMode,
  ShapeValue,
} from "@lumikids/shared";
import { parseAssetReadUrl } from "../game-assets/api";
import type { AssetReadUrl } from "../game-assets/types";

export interface ShapeAssetChoice {
  id: string;
  name: string;
  objectType: string;
  shape: ShapeValue;
  questionMode: ShapeQuestionMode;
  fidelity: ShapeFidelity;
  image: AssetReadUrl | null;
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

export function parseShapeAssetChoices(value: unknown): ShapeAssetChoice[] | null {
  if (!Array.isArray(value)) return null;
  const out: ShapeAssetChoice[] = [];
  for (const item of value) {
    if (!record(item)) return null;
    const shape = shapeValueSchema.safeParse(item.shape);
    const questionMode = shapeQuestionModeSchema.safeParse(item.questionMode);
    if (
      !gameAssetIdSchema.safeParse(item.id).success ||
      typeof item.name !== "string" ||
      !item.name.trim() ||
      typeof item.objectType !== "string" ||
      !shape.success ||
      !questionMode.success ||
      !SHAPE_FIDELITIES.includes(item.fidelity as ShapeFidelity)
    )
      return null;
    const image = parseOptionalImage(item.image);
    if (image === undefined) return null;
    out.push({
      id: item.id as string,
      name: item.name.trim(),
      objectType: item.objectType,
      shape: shape.data,
      questionMode: questionMode.data,
      fidelity: item.fidelity as ShapeFidelity,
      image,
    });
  }
  return out;
}

export function shapeAssetsExpireAt(items: readonly ShapeAssetChoice[]): number | null {
  const times = items
    .map((item) => (item.image ? Date.parse(item.image.expiresAt) : Number.NaN))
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

export function filterShapeAssets(
  items: readonly ShapeAssetChoice[],
  gameMode: ShapeGameMode,
  shapeFilter: ShapeValue | "",
  query: string,
): ShapeAssetChoice[] {
  const needle = foldVietnamese(query);
  return items.filter((item) => {
    if (gameMode !== "MIXED" && item.questionMode !== gameMode) return false;
    if (shapeFilter && item.shape !== shapeFilter) return false;
    if (!needle) return true;
    return (
      foldVietnamese(item.name).includes(needle) ||
      foldVietnamese(SHAPE_LABELS[item.shape]).includes(needle)
    );
  });
}

