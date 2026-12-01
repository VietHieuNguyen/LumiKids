import { Logger } from '@nestjs/common';
import { composeSpatialPosition } from './spatial-position-composition.js';
import { spatialRows, spatialOptions } from '../../../test/spatial.fixtures.js';
import { adminFixture } from '../../../test/game-asset.fixtures.js';
import { GameGenerationService } from './game-generation.service.js';
import type { GameAssetService } from '../game-assets/game-asset.service.js';
import type { AiClient } from '@lumikids/ai-client';
import type { TokenUsageService } from '../token-usage/token-usage.service.js';

describe('spatial position deterministic generation', () => {
  it('builds questions and voice with distinct open/closed boxes and no content difficulty', () => {
    const content = composeSpatialPosition(spatialOptions, spatialRows);
    expect(content.questions[0].instruction).toContain('con sư tử phía trước');
    expect(content.questions[1].instruction).toContain('con sư tử bên trong');
    expect(content).not.toHaveProperty('difficulty');
    expect(content.boxes.OPEN.frontPolygon.length).toBeGreaterThan(2);
  });
  it('rejects inactive or shadow animals, missing front geometry, wrong box state and more than five questions', () => {
    for (const rows of [
      spatialRows.slice(1),
      spatialRows.map((row) =>
        row.id === spatialRows[2].id ? { ...row, status: 'INACTIVE' } : row,
      ),
      spatialRows.map((row) =>
        row.id === spatialRows[2].id
          ? { ...row, attributes: { category: 'ANIMAL', variant: 'SHADOW' } }
          : row,
      ),
      spatialRows.map((row) =>
        row.id === spatialRows[0].id
          ? {
              ...row,
              attributes: { boxState: 'OPEN', spatialRole: 'REFERENCE_BOX' },
            }
          : row,
      ),
    ])
      expect(() => composeSpatialPosition(spatialOptions, rows)).toThrow();
    expect(() =>
      composeSpatialPosition(
        {
          questions: Array.from(
            { length: 6 },
            () => spatialOptions.questions[0],
          ),
        },
        spatialRows,
      ),
    ).toThrow();
  });
  it('uses the existing authorized asset port, rechecks assets and never calls AI', async () => {
    const log = vi
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);
    try {
      const assets = {
        generationCandidates: vi.fn().mockResolvedValue(spatialRows),
        generationAssets: vi.fn().mockResolvedValue(spatialRows),
      };
      const ai = { generate: vi.fn() };
      const service = new GameGenerationService(
        assets as unknown as GameAssetService,
        {
          url: undefined,
          token: undefined,
          timeoutMs: 1000,
          requestDeadlineMs: 1000,
        },
        ai as unknown as AiClient,
        {} as TokenUsageService,
      );
      const input = {
        gameType: 'SPATIAL_POSITION' as const,
        prompt: 'Vị trí',
        spatialPosition: spatialOptions,
      };
      const result = await service.generate(
        {
          ...adminFixture,
          permissions: [...adminFixture.permissions, 'GENERATE_GAME_CONTENT'],
        },
        input,
      );
      expect(result.generation).toMatchObject({
        attempts: 0,
        model: 'deterministic',
      });
      expect(ai.generate).not.toHaveBeenCalled();
      expect(assets.generationCandidates).toHaveBeenCalledWith(
        expect.anything(),
        ['reference_box', 'animal'],
      );
      expect(assets.generationAssets).toHaveBeenCalled();
      await expect(
        service.generate({ ...adminFixture, permissions: [] }, input),
      ).rejects.toThrow();
      assets.generationAssets.mockResolvedValue(spatialRows.slice(0, 2));
      await expect(
        service.generate(
          {
            ...adminFixture,
            permissions: [...adminFixture.permissions, 'GENERATE_GAME_CONTENT'],
          },
          input,
        ),
      ).rejects.toThrow();
    } finally {
      log.mockRestore();
    }
  });
});
