import {
  classificationContentV2Schema,
  classificationPickOptionsSchema,
} from '@lumikids/shared';
import type { ClassificationContentV2 } from '@lumikids/shared';
import { ApiProblem } from '../../common/http/api-problem.js';

export interface ClassificationPickAsset {
  id: string;
  name: string;
  status: string;
  attributes: unknown;
}

function category(asset: ClassificationPickAsset): {
  category?: unknown;
  variant?: unknown;
} {
  return asset.attributes &&
    typeof asset.attributes === 'object' &&
    !Array.isArray(asset.attributes)
    ? (asset.attributes as { category?: unknown; variant?: unknown })
    : {};
}
const isKind = (asset: ClassificationPickAsset, kind: string) =>
  asset.status === 'ACTIVE' &&
  category(asset).category === kind &&
  category(asset).variant !== 'SHADOW';

/**
 * Chỉ số 51 (classification) without a model call: the teacher picks each animal and one or more
 * environments it lives in. Each distinct environment becomes a group, in the order first picked,
 * and every environment the teacher checked for an animal is accepted as a right answer.
 */
export function composeClassificationPick(
  options: unknown,
  assets: readonly ClassificationPickAsset[],
): ClassificationContentV2 {
  const parsed = classificationPickOptionsSchema.safeParse(options);
  if (!parsed.success) throw new ApiProblem('CLASSIFICATION_PICK_INVALID');
  const byId = new Map(assets.map((asset) => [asset.id, asset]));
  const groups: { id: string; label: string; assetId: string }[] = [];
  const groupOf = new Map<string, string>();
  const items = parsed.data.items.map((pick, index) => {
    const animal = byId.get(pick.animalAssetId);
    if (!animal || !isKind(animal, 'ANIMAL'))
      throw new ApiProblem('CLASSIFICATION_PICK_INVALID');
    const correctGroupIds = pick.environmentAssetIds.map((envId) => {
      const environment = byId.get(envId);
      if (!environment || !isKind(environment, 'ENVIRONMENT'))
        throw new ApiProblem('CLASSIFICATION_PICK_INVALID');
      let groupId = groupOf.get(environment.id);
      if (!groupId) {
        groupId = `g${groups.length + 1}`;
        groupOf.set(environment.id, groupId);
        groups.push({
          id: groupId,
          label: environment.name,
          assetId: environment.id,
        });
      }
      return groupId;
    });
    return {
      id: `i${index + 1}`,
      assetId: animal.id,
      label: animal.name,
      correctGroupIds,
    };
  });
  return classificationContentV2Schema.parse({
    schemaVersion: 2,
    gameType: 'CLASSIFICATION',
    instruction: 'Bé hãy đưa mỗi con vật về đúng nơi sống của nó nhé!',
    items,
    groups,
    completionRule: 'ALL_ITEMS_CLASSIFIED_CORRECTLY',
  });
}
