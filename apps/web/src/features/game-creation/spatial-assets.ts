import { isSpatialObjectCategory, parseVisualBounds } from "@lumikids/shared";
import type { GameAsset } from "../game-assets/types";
import type { ScenePoint } from "../game-runtime/model/spatial-zones";

export function spatialAssetChoices(assets: readonly GameAsset[]) {
  const active = assets.filter((asset) => asset.status === "ACTIVE");
  const boxes = active.filter((asset) => asset.attributes.spatialRole === "REFERENCE_BOX");
  return {
    open: boxes.find((asset) => asset.attributes.boxState === "OPEN"),
    closed: boxes.find((asset) => asset.attributes.boxState === "CLOSED"),
    // Placeable pictures: animals, fruit and everyday items.
    animals: active.filter((asset) => isSpatialObjectCategory(asset.attributes.category) && asset.attributes.variant === "NORMAL"),
  };
}

export function spatialFrontPolygon(asset: GameAsset | undefined): ScenePoint[] | undefined {
  const value = asset?.attributes.spatialFrontPolygon;
  if (!Array.isArray(value) || value.length < 3 || value.length > 40) return;
  const points: ScenePoint[] = [];
  for (const point of value) {
    if (!point || typeof point !== "object" || Array.isArray(point) || typeof point.x !== "number" || typeof point.y !== "number" || !Number.isFinite(point.x) || !Number.isFinite(point.y) || point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1) return;
    points.push({ x: point.x, y: point.y });
  }
  return points;
}

export function spatialBounds(assets: readonly GameAsset[]) {
  return Object.fromEntries(assets.map((asset) => [asset.id, parseVisualBounds(asset.attributes.visualBounds)]));
}
