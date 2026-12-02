import { describe, expect, it } from 'vitest';
import type { GenerationAssetRow } from './asset-selection.js';
import { seededRandom } from './measurement-composition.js';
import {
  composeMatchingShadowGame,
  resolveShadowPairs,
} from './matching-pick-composition.js';

let seq = 0;
function assetRow(
  name: string,
  objectType: string,
  attributes: Record<string, unknown>,
  status: 'ACTIVE' | 'INACTIVE' = 'ACTIVE',
): GenerationAssetRow {
  return {
    id: `6a0c1f0e-0000-4000-8000-${String(++seq).padStart(12, '0')}`,
    name,
    objectType,
    tags: [],
    attributes,
    status,
  };
}

describe('matching-pick-composition', () => {
  const cat = assetRow('Con mèo', 'CAT', {
    category: 'ANIMAL',
    animalType: 'CAT',
    variant: 'NORMAL',
    matchKey: 'CAT_POSE_01',
  });
  const catShadow = assetRow('Bóng con mèo', 'CAT', {
    category: 'ANIMAL',
    animalType: 'CAT',
    variant: 'SHADOW',
    matchKey: 'CAT_POSE_01',
  });
  const dog = assetRow('Con chó', 'DOG', {
    category: 'ANIMAL',
    animalType: 'DOG',
    variant: 'NORMAL',
    matchKey: 'DOG_POSE_01',
  });
  const dogShadow = assetRow('Bóng con chó', 'DOG', {
    category: 'ANIMAL',
    animalType: 'DOG',
    variant: 'SHADOW',
    matchKey: 'DOG_POSE_01',
  });
  const duck = assetRow('Con vịt', 'DUCK', {
    category: 'ANIMAL',
    animalType: 'DUCK',
    variant: 'NORMAL',
    matchKey: 'DUCK_POSE_01',
  });
  const duckShadow = assetRow('Bóng con vịt', 'DUCK', {
    category: 'ANIMAL',
    animalType: 'DUCK',
    variant: 'SHADOW',
    matchKey: 'DUCK_POSE_01',
  });
  // Animal without any shadow asset in the library.
  const owlNoShadow = assetRow('Con cú', 'OWL', {
    category: 'ANIMAL',
    animalType: 'OWL',
    variant: 'NORMAL',
    matchKey: 'OWL_POSE_01',
  });
  // Fruit without shadow.
  const apple = assetRow('Quả táo', 'APPLE', {
    category: 'FRUIT',
    variant: 'NORMAL',
  });
  // Animal with ambiguous duplicate shadows (must be excluded because answer is not unique).
  const fox = assetRow('Con cáo', 'FOX', {
    category: 'ANIMAL',
    animalType: 'FOX',
    variant: 'NORMAL',
    matchKey: 'FOX_POSE_01',
  });
  const foxShadow1 = assetRow('Bóng con cáo 1', 'FOX', {
    category: 'ANIMAL',
    animalType: 'FOX',
    variant: 'SHADOW',
    matchKey: 'FOX_POSE_01',
  });
  const foxShadow2 = assetRow('Bóng con cáo 2', 'FOX', {
    category: 'ANIMAL',
    animalType: 'FOX',
    variant: 'SHADOW',
    matchKey: 'FOX_POSE_01',
  });
  // Inactive shadow: animal must not appear as paired.
  const bear = assetRow('Con gấu', 'BEAR', {
    category: 'ANIMAL',
    animalType: 'BEAR',
    variant: 'NORMAL',
    matchKey: 'BEAR_POSE_01',
  });
  const bearShadowInactive = assetRow(
    'Bóng con gấu',
    'BEAR',
    {
      category: 'ANIMAL',
      animalType: 'BEAR',
      variant: 'SHADOW',
      matchKey: 'BEAR_POSE_01',
    },
    'INACTIVE',
  );

  const pool = [
    cat,
    catShadow,
    dog,
    dogShadow,
    duck,
    duckShadow,
    owlNoShadow,
    apple,
    fox,
    foxShadow1,
    foxShadow2,
    bear,
    bearShadowInactive,
  ];

  it('keeps only ACTIVE items that have a unique 1-to-1 shadow partner', () => {
    const pairs = resolveShadowPairs(pool);
    expect(pairs.map((p) => p.source.id)).toEqual([dog.id, cat.id, duck.id]);
    expect(pairs.find((p) => p.source.id === cat.id)?.shadow.id).toBe(
      catShadow.id,
    );
    expect(pairs.find((p) => p.source.id === dog.id)?.shadow.id).toBe(
      dogShadow.id,
    );
    expect(pairs.find((p) => p.source.id === duck.id)?.shadow.id).toBe(
      duckShadow.id,
    );
  });

  it('composes a valid MATCHING game pairing each picked animal with its unique shadow and shuffles targets', () => {
    const content = composeMatchingShadowGame(
      { sourceAssetIds: [cat.id, dog.id, duck.id] },
      pool,
      seededRandom('abcdef1234567890'),
    );
    expect(content.gameType).toBe('MATCHING');
    expect(content.completionRule).toBe('ALL_PAIRS_CORRECT');
    expect(content.sourceItems.map((item) => item.assetId)).toEqual([
      cat.id,
      dog.id,
      duck.id,
    ]);
    expect(content.targetItems).toHaveLength(3);
    // Targets are never trivially in identical parallel order to sources.
    expect(content.targetItems.map((item) => item.assetId)).not.toEqual([
      catShadow.id,
      dogShadow.id,
      duckShadow.id,
    ]);
    // Every pair maps each source asset to its exact shadow asset.
    const sourceById = new Map(content.sourceItems.map((i) => [i.id, i.assetId]));
    const targetById = new Map(content.targetItems.map((i) => [i.id, i.assetId]));
    const mapped = new Map(
      content.pairs.map((p) => [
        sourceById.get(p.sourceId),
        targetById.get(p.targetId),
      ]),
    );
    expect(mapped.get(cat.id)).toBe(catShadow.id);
    expect(mapped.get(dog.id)).toBe(dogShadow.id);
    expect(mapped.get(duck.id)).toBe(duckShadow.id);
  });

  it('rejects fewer than 2 items, duplicates, items without unique shadows, and insufficient pools', () => {
    expect(() =>
      composeMatchingShadowGame(
        { sourceAssetIds: [cat.id] },
        pool,
        seededRandom('00000001'),
      ),
    ).toThrow(expect.objectContaining({ publicCode: 'MATCHING_PICK_INVALID' }));

    expect(() =>
      composeMatchingShadowGame(
        { sourceAssetIds: [cat.id, cat.id] },
        pool,
        seededRandom('00000001'),
      ),
    ).toThrow(expect.objectContaining({ publicCode: 'MATCHING_PICK_INVALID' }));

    expect(() =>
      composeMatchingShadowGame(
        { sourceAssetIds: [cat.id, owlNoShadow.id] },
        pool,
        seededRandom('00000001'),
      ),
    ).toThrow(expect.objectContaining({ publicCode: 'MATCHING_PICK_INVALID' }));

    expect(() =>
      composeMatchingShadowGame(
        { sourceAssetIds: [cat.id, fox.id] },
        pool,
        seededRandom('00000001'),
      ),
    ).toThrow(expect.objectContaining({ publicCode: 'MATCHING_PICK_INVALID' }));

    expect(() =>
      composeMatchingShadowGame(
        { sourceAssetIds: [cat.id, dog.id] },
        [cat, catShadow],
        seededRandom('00000001'),
      ),
    ).toThrow(
      expect.objectContaining({ publicCode: 'MATCHING_ASSETS_INSUFFICIENT' }),
    );
  });
});

