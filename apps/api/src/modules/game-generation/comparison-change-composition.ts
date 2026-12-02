import {
  comparisonChangeSchema,
  comparisonPickOptionsSchema,
} from '@lumikids/shared';
import type { ComparisonChangeContent } from '@lumikids/shared';
import { ApiProblem } from '../../common/http/api-problem.js';
import type { GenerationAssetRow } from '../game-assets/dto/generation-asset.js';
import { toCandidate } from './asset-selection.js';
import { prepareComparisonVoice } from './comparison-change-validation.js';

/** Countable, concrete asset categories suitable for So sánh · Thêm · Bớt (Chỉ số 43). */
export const COMPARISON_ASSET_CATEGORIES = [
  'FRUIT',
  'VEGETABLE',
  'ANIMAL',
  'SCHOOL_SUPPLY',
  'TOY',
  'FOOD',
  'VEHICLE',
  'OBJECT',
  'HOUSEHOLD',
  'KITCHENWARE',
  'PLANT',
] as const;

export type ComparisonAssetCategory =
  (typeof COMPARISON_ASSET_CATEGORIES)[number];

const ALLOWED_CATEGORY_SET = new Set<string>(COMPARISON_ASSET_CATEGORIES);

const EXCLUDED_OBJECT_TYPES = new Set<string>([
  'BASKET',
  'MEASUREMENT_UNIT',
  'OPEN_CARDBOARD_BOX',
  'CLOSE_CARDBOARD_BOX',
  'WATER_JAR',
  'CUP',
]);

function readAttrs(attributes: unknown): {
  category?: string;
  variant?: string;
} {
  if (!attributes || typeof attributes !== 'object' || Array.isArray(attributes))
    return {};
  const record = attributes as Record<string, unknown>;
  return {
    category:
      typeof record.category === 'string'
        ? record.category.trim().toUpperCase()
        : undefined,
    variant:
      typeof record.variant === 'string'
        ? record.variant.trim().toUpperCase()
        : undefined,
  };
}

export function comparisonAssetCategory(
  asset: Pick<GenerationAssetRow, 'attributes'>,
): ComparisonAssetCategory | null {
  const { category } = readAttrs(asset.attributes);
  return category && ALLOWED_CATEGORY_SET.has(category)
    ? (category as ComparisonAssetCategory)
    : null;
}

export function isComparisonPickAsset(
  asset: Pick<GenerationAssetRow, 'status' | 'objectType' | 'attributes'>,
): boolean {
  if (asset.status !== 'ACTIVE') return false;
  if (EXCLUDED_OBJECT_TYPES.has(asset.objectType.trim().toUpperCase()))
    return false;
  const { category, variant } = readAttrs(asset.attributes);
  if (variant === 'SHADOW') return false;
  return Boolean(category && ALLOWED_CATEGORY_SET.has(category));
}

/**
 * Chỉ số 43 (So sánh · Thêm · Bớt) without a model call: 1–5 rounds chosen by the adult, each
 * with a mode (COMPARE / ADD / REMOVE), a concrete library picture, and counts in 0..10.
 */
export function composeComparisonChange(
  options: unknown,
  assets: readonly GenerationAssetRow[],
  basketAsset: GenerationAssetRow | undefined,
): ComparisonChangeContent {
  const parsed = comparisonPickOptionsSchema.safeParse(options);
  if (!parsed.success) throw new ApiProblem('COMPARISON_QUESTION_INVALID');
  if (
    !basketAsset ||
    basketAsset.status !== 'ACTIVE' ||
    basketAsset.objectType !== 'BASKET'
  )
    throw new ApiProblem('ASSETS_INSUFFICIENT');

  const byId = new Map(assets.map((asset) => [asset.id, asset]));
  const items: { id: string; assetId: string; label: string }[] = [];
  const seenAssets = new Set<string>();
  const pickedRows: GenerationAssetRow[] = [basketAsset];

  const questions = parsed.data.questions.map((q, index) => {
    const asset = byId.get(q.assetId);
    if (!asset || !isComparisonPickAsset(asset))
      throw new ApiProblem('COMPARISON_QUESTION_INVALID');
    if (!seenAssets.has(asset.id)) {
      seenAssets.add(asset.id);
      pickedRows.push(asset);
      items.push({
        id: `item-${items.length + 1}`,
        assetId: asset.id,
        label: asset.name.slice(0, 120),
      });
    }
    return {
      id: `q${index + 1}`,
      mode: q.mode,
      assetId: asset.id,
      label: asset.name.slice(0, 120),
      initialCount: q.initialCount,
      targetCount: q.targetCount,
      instruction: 'So sánh, thêm và bớt số lượng.',
    };
  });

  const draft = comparisonChangeSchema.parse({
    schemaVersion: 1,
    gameType: 'QUANTITY_COMPARISON_CHANGE',
    instruction: 'Cùng bé so sánh, thêm và bớt số lượng trong phạm vi mười.',
    instructions:
      'Bé hãy so sánh, thêm hoặc bớt đồ vật qua từng màn chơi nhé!',
    items,
    basketAssetId: basketAsset.id,
    questions,
    completionRule: 'ALL_QUESTIONS_COMPLETED',
  });

  return comparisonChangeSchema.parse(
    prepareComparisonVoice(draft, pickedRows.map(toCandidate)),
  );
}

