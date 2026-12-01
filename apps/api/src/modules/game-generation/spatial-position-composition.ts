import {
  isSpatialObjectCategory,
  SPATIAL_OBJECT_CATEGORIES,
  spatialBoundsSchema,
  spatialOptionsSchema,
  spatialPointSchema,
  spatialPositionSchema,
  SPATIAL_LABELS,
  voiceInstructionText,
} from '@lumikids/shared';
import type { SpatialQuestionSpec } from '@lumikids/shared';
import { z } from 'zod';
import { ApiProblem } from '../../common/http/api-problem.js';

export interface SpatialAsset {
  id: string;
  name: string;
  status: string;
  attributes: unknown;
}
function metadata(asset: SpatialAsset): Record<string, unknown> {
  return asset.attributes &&
    typeof asset.attributes === 'object' &&
    !Array.isArray(asset.attributes)
    ? (asset.attributes as Record<string, unknown>)
    : {};
}
/** Asset search terms: the reference boxes and every placeable category (exact metadata match). */
export const SPATIAL_SEARCH_TERMS = [
  'reference_box',
  ...SPATIAL_OBJECT_CATEGORIES.map(
    (category) => `"category": "${category.toLowerCase()}"`,
  ),
];
export function spatialPool(assets: readonly SpatialAsset[]) {
  const active = assets
    .filter((asset) => asset.status === 'ACTIVE')
    .slice()
    .sort((a, b) => a.id.localeCompare(b.id));
  const reference = (state: string) =>
    active.find(
      (asset) =>
        metadata(asset).spatialRole === 'REFERENCE_BOX' &&
        metadata(asset).boxState === state,
    );
  return {
    open: reference('OPEN'),
    closed: reference('CLOSED'),
    // Placeable pictures: animals, fruit and everyday items (normal pictures only).
    animals: active.filter(
      (asset) =>
        isSpatialObjectCategory(metadata(asset).category) &&
        metadata(asset).variant === 'NORMAL',
    ),
  };
}
export function composeSpatialPosition(
  options: { questions: SpatialQuestionSpec[] },
  assets: readonly SpatialAsset[],
) {
  const parsed = spatialOptionsSchema.safeParse(options);
  if (!parsed.success) throw new ApiProblem('SPATIAL_QUESTION_INVALID');
  const pool = spatialPool(assets);
  if (!pool.open || !pool.closed)
    throw new ApiProblem('SPATIAL_ASSETS_INSUFFICIENT');
  const openBounds = spatialBoundsSchema.safeParse(
    metadata(pool.open).visualBounds,
  );
  const closedBounds = spatialBoundsSchema.safeParse(
    metadata(pool.closed).visualBounds,
  );
  const polygon = z
    .array(spatialPointSchema)
    .min(3)
    .max(40)
    .safeParse(metadata(pool.open).spatialFrontPolygon);
  if (!openBounds.success || !closedBounds.success || !polygon.success)
    throw new ApiProblem('SPATIAL_ASSETS_INSUFFICIENT');
  const questions = parsed.data.questions.map((spec, index) => {
    const animal = pool.animals.find(
      (asset) => asset.id === spec.animalAssetId,
    );
    if (!animal) throw new ApiProblem('SPATIAL_QUESTION_INVALID');
    return {
      id: `q${index + 1}`,
      animal: { assetId: animal.id, label: animal.name },
      zoneId: spec.zoneId,
      instruction: voiceInstructionText(
        `Bé hãy đặt ${animal.name.toLocaleLowerCase('vi')} ${SPATIAL_LABELS[spec.zoneId]} chiếc hộp nhé!`,
      ),
    };
  });
  return spatialPositionSchema.parse({
    schemaVersion: 1,
    gameType: 'SPATIAL_POSITION',
    instruction:
      'Bé hãy kéo hình tới vị trí được yêu cầu rồi bấm nút xong nhé!',
    boxes: {
      OPEN: {
        assetId: pool.open.id,
        bounds: openBounds.data,
        frontPolygon: polygon.data,
      },
      CLOSED: { assetId: pool.closed.id, bounds: closedBounds.data },
    },
    questions,
    completionRule: 'ALL_QUESTIONS_COMPLETED',
  });
}
