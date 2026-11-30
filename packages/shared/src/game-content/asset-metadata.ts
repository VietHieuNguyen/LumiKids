/** Metadata projected to the AI gateway, independent from the GameContent contract. */
export const AI_ASSET_ATTRIBUTE_KEYS = [
  "color",
  "shape",
  "habitat",
  "habitats",
  "specificHabitats",
  "animalType",
  "aliases",
  "matchKey",
  "familyKey",
  "variant",
  "lifeStage",
  "visualStyle",
  "assetSet",
  "category",
  "material",
  "size",
  "number",
  // NON_STANDARD_MEASUREMENT (Chỉ số 44): what a picture may be used for when measuring.
  "measurementRoles",
  "measurementAxis",
] as const;
export const AI_ASSET_ARRAY_ATTRIBUTE_KEYS = [
  "aliases",
  "measurementRoles",
  "habitats",
  "specificHabitats",
] as const;
export const ASSET_VARIANTS = ["NORMAL", "SHADOW"] as const;
export const ASSET_LIFE_STAGES = ["ADULT", "YOUNG"] as const;
export const ASSET_VISUAL_STYLES = ["REALISTIC", "CARTOON_2D"] as const;

/** Roles of a picture in a measurement game, declared in `attributes.measurementRoles`. */
export const MEASUREMENT_ASSET_ROLES = [
  "MEASURE_HORIZONTAL",
  "MEASURE_VERTICAL",
  "CAPACITY_CONTAINER",
  "CAPACITY_CUP",
  "MEASUREMENT_UNIT",
] as const;
export type MeasurementAssetRole = (typeof MEASUREMENT_ASSET_ROLES)[number];

/**
 * Visible part of a picture (transparent margins trimmed), as fractions 0..1 of its width/height.
 * Stored in `attributes.visualBounds` and returned with the picture's read URL so a game can draw
 * the real object at an exact size. Never an answer: the measurement belongs to the question.
 */
export interface VisualBounds {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** A well-formed `visualBounds` value, or null when it is missing or malformed (never guessed). */
export function parseVisualBounds(value: unknown): VisualBounds | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  const { left, top, right, bottom } = value as Record<string, unknown>;
  const sides = [left, top, right, bottom];
  if (!sides.every((side) => typeof side === "number" && Number.isFinite(side) && side >= 0 && side <= 1))
    return null;
  const box = { left, top, right, bottom } as VisualBounds;
  return box.left < box.right && box.top < box.bottom ? box : null;
}
