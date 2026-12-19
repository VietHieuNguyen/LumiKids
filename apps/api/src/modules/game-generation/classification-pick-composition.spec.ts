import { Logger } from '@nestjs/common';
import type { AiClient } from '@lumikids/ai-client';
import { composeClassificationPick } from './classification-pick-composition.js';
import { GameGenerationService } from './game-generation.service.js';
import type { GameAssetService } from '../game-assets/game-asset.service.js';
import type { TokenUsageService } from '../token-usage/token-usage.service.js';
import { adminFixture } from '../../../test/game-asset.fixtures.js';

const id = (n: number) => `51000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const animal = (n: number, name: string) => ({
  id: id(n),
  name,
  status: 'ACTIVE',
  attributes: { category: 'ANIMAL', variant: 'NORMAL', habitats: ['LAND'] },
});
const environment = (n: number, name: string) => ({
  id: id(n),
  name,
  status: 'ACTIVE',
  attributes: { category: 'ENVIRONMENT', habitat: 'LAND' },
});
const cat = animal(1, 'Con mèo');
const fish = animal(2, 'Con cá');
const duck = animal(3, 'Con vịt');
const land = environment(10, 'Trên cạn');
const water = environment(11, 'Dưới nước');
const assets = [cat, fish, duck, land, water];

describe('classification built from picked animals and environments', () => {
  it('groups by the picked environments and accepts every checked environment for each animal', () => {
    const content = composeClassificationPick(
      {
        items: [
          { animalAssetId: cat.id, environmentAssetIds: [land.id] },
          { animalAssetId: fish.id, environmentAssetIds: [water.id] },
          { animalAssetId: duck.id, environmentAssetIds: [land.id, water.id] },
        ],
      },
      assets,
    );
    expect(content.groups).toEqual([
      { id: 'g1', label: 'Trên cạn', assetId: land.id },
      { id: 'g2', label: 'Dưới nước', assetId: water.id },
    ]);
    expect(content.items.map((item) => [item.label, item.correctGroupIds])).toEqual([
      ['Con mèo', ['g1']],
      ['Con cá', ['g2']],
      ['Con vịt', ['g1', 'g2']],
    ]);
    expect(content.schemaVersion).toBe(2);
    expect(content).not.toHaveProperty('difficulty');
  });

  it('rejects one environment only, repeated animals, duplicate environments per animal, more than ten animals and wrong or inactive pictures', () => {
    const pick = (animalAssetId: string, ...environmentAssetIds: string[]) => ({
      animalAssetId,
      environmentAssetIds,
    });
    const many = Array.from({ length: 11 }, (_, n) => animal(20 + n, `Con ${n}`));
    for (const [items, rows] of [
      [[pick(cat.id, land.id), pick(fish.id, land.id)], assets],
      [[pick(cat.id, land.id), pick(cat.id, water.id)], assets],
      [[pick(cat.id, land.id, land.id), pick(fish.id, water.id)], assets],
      [[pick(cat.id)], assets],
      [many.map((a, n) => pick(a.id, n % 2 ? land.id : water.id)), [...assets, ...many]],
      [[pick(land.id, land.id), pick(fish.id, water.id)], assets],
      [[pick(cat.id, fish.id), pick(fish.id, water.id)], assets],
      [[pick(cat.id, land.id), pick(fish.id, water.id)], assets.map((a) => (a.id === cat.id ? { ...a, status: 'INACTIVE' } : a))],
      [[pick(cat.id, land.id), pick(fish.id, water.id)], assets.map((a) => (a.id === cat.id ? { ...a, attributes: { category: 'ANIMAL', variant: 'SHADOW' } } : a))],
      [[pick(cat.id, land.id), pick(fish.id, water.id)], assets.filter((a) => a.id !== water.id)],
    ] as const)
      expect(() => composeClassificationPick({ items }, rows)).toThrow();
  });

  it('generates through the service without calling the model', async () => {
    const log = vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    try {
      const gameAssets = {
        generationCategoryAssets: vi.fn().mockResolvedValue(assets),
        generationAssets: vi.fn().mockResolvedValue(assets),
      };
      const ai = { generate: vi.fn() };
      const service = new GameGenerationService(
        gameAssets as unknown as GameAssetService,
        { url: undefined, token: undefined, timeoutMs: 1000, requestDeadlineMs: 1000 },
        ai as unknown as AiClient,
        {} as TokenUsageService,
        { childNamesOfTeacher: async () => [] },
      );
      const user = { ...adminFixture, permissions: [...adminFixture.permissions, 'GENERATE_GAME_CONTENT' as const] };
      const input = {
        gameType: 'CLASSIFICATION' as const,
        prompt: 'Phân loại',
        classification: {
          items: [
            { animalAssetId: cat.id, environmentAssetIds: [land.id] },
            { animalAssetId: duck.id, environmentAssetIds: [land.id, water.id] },
          ],
        },
      };
      const result = await service.generate(user, input);
      expect(result.generation).toMatchObject({ model: 'deterministic', attempts: 0 });
      expect(ai.generate).not.toHaveBeenCalled();
      gameAssets.generationAssets.mockResolvedValue(assets.filter((a) => a.id !== duck.id));
      await expect(service.generate(user, input)).rejects.toThrow();
      await expect(
        service.generate(user, { gameType: 'CLASSIFICATION', prompt: 'Phân loại' }),
      ).rejects.toMatchObject({ publicCode: 'CLASSIFICATION_PICK_INVALID' });
      expect(ai.generate).not.toHaveBeenCalled();
    } finally {
      log.mockRestore();
    }
  });
});
