import { ForbiddenException } from '@nestjs/common';
import type { AiClient } from '@lumikids/ai-client';
import type { Principal } from '../../common/security/principal.js';
import type { GameAssetService } from '../game-assets/game-asset.service.js';
import type { TokenUsageService } from '../token-usage/token-usage.service.js';
import { GameGenerationService } from './game-generation.service.js';

const teacher: Principal = {
  userId: '11111111-1111-4111-8111-111111111111',
  fullName: 'Cô Lan',
  email: 'lan@example.test',
  phone: '',
  address: '',
  status: 'ACTIVE',
  roles: ['ROLE_TEACHER'],
  permissions: ['GENERATE_GAME_CONTENT'],
};

const readUrl = (id: string) => ({
  url: `https://storage.example.test/${id}.png`,
  expiresIn: 300,
  expiresAt: '2026-12-01T16:00:00.000Z',
});

describe('GameGenerationService.referenceAssetCatalog', () => {
  it('returns ACTIVE non-shadow animals and environments with signed images and shadow flags', async () => {
    const rows = [
      {
        id: '00000000-0000-4000-8000-000000000001',
        name: 'Con sư tử',
        objectType: 'LION',
        tags: ['sư tử'],
        status: 'ACTIVE' as const,
        attributes: {
          category: 'ANIMAL',
          variant: 'NORMAL',
          matchKey: 'LION_POSE_01',
          habitats: ['LAND', 'SAVANNA'],
        },
      },
      {
        id: '00000000-0000-4000-8000-000000000002',
        name: 'Bóng con sư tử',
        objectType: 'LION',
        tags: ['bóng'],
        status: 'ACTIVE' as const,
        attributes: {
          category: 'ANIMAL',
          variant: 'SHADOW',
          matchKey: 'LION_POSE_01',
        },
      },
      {
        id: '00000000-0000-4000-8000-000000000003',
        name: 'Cá heo',
        objectType: 'DOLPHIN',
        tags: ['cá heo'],
        status: 'ACTIVE' as const,
        attributes: {
          category: 'ANIMAL',
          variant: 'NORMAL',
          habitats: ['WATER', 'SEA'],
        },
      },
      {
        id: '00000000-0000-4000-8000-000000000004',
        name: 'Thảo nguyên',
        objectType: 'ENVIRONMENT_SAVANNA',
        tags: ['thảo nguyên'],
        status: 'ACTIVE' as const,
        attributes: {
          category: 'ENVIRONMENT',
          variant: 'NORMAL',
          habitat: 'SAVANNA',
        },
      },
      {
        id: '00000000-0000-4000-8000-000000000005',
        name: 'Biển',
        objectType: 'ENVIRONMENT_SEA',
        tags: ['biển'],
        status: 'INACTIVE' as const,
        attributes: {
          category: 'ENVIRONMENT',
          variant: 'NORMAL',
          habitat: 'SEA',
        },
      },
    ];
    const assets = {
      generationCategoryAssets: vi.fn().mockResolvedValue(rows),
      generatedPreviewReadUrl: vi.fn((_user: Principal, id: string) =>
        id.endsWith('003')
          ? Promise.reject(new Error('storage offline'))
          : Promise.resolve(readUrl(id)),
      ),
    };
    const service = new GameGenerationService(
      assets as unknown as GameAssetService,
      { diagnosticLogFile: undefined, timeoutMs: 30000 } as never,
      {} as unknown as AiClient,
      {} as unknown as TokenUsageService,
      { childNamesOfTeacher: async () => [] },
    );

    const catalog = await service.referenceAssetCatalog(teacher);

    expect(assets.generationCategoryAssets).toHaveBeenCalledWith(teacher, [
      'ANIMAL',
      'ENVIRONMENT',
    ]);
    // Shadow asset is excluded from cards and never signed.
    expect(assets.generatedPreviewReadUrl).toHaveBeenCalledTimes(3);
    expect(catalog.animals).toEqual([
      {
        id: '00000000-0000-4000-8000-000000000003',
        name: 'Cá heo',
        objectType: 'DOLPHIN',
        habitats: ['WATER', 'SEA'],
        hasShadow: false,
        image: null,
      },
      {
        id: '00000000-0000-4000-8000-000000000001',
        name: 'Con sư tử',
        objectType: 'LION',
        habitats: ['LAND', 'SAVANNA'],
        hasShadow: true,
        image: readUrl('00000000-0000-4000-8000-000000000001'),
      },
    ]);
    expect(catalog.environments).toEqual([
      {
        id: '00000000-0000-4000-8000-000000000004',
        name: 'Thảo nguyên',
        objectType: 'ENVIRONMENT_SAVANNA',
        habitat: 'SAVANNA',
        image: readUrl('00000000-0000-4000-8000-000000000004'),
      },
    ]);
  });

  it('rejects users without GENERATE_GAME_CONTENT permission', async () => {
    const service = new GameGenerationService(
      {} as unknown as GameAssetService,
      { diagnosticLogFile: undefined, timeoutMs: 30000 } as never,
      {} as unknown as AiClient,
      {} as unknown as TokenUsageService,
      { childNamesOfTeacher: async () => [] },
    );
    await expect(
      service.referenceAssetCatalog({ ...teacher, permissions: [] }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

