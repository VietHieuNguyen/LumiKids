import { randomUUID } from 'node:crypto';
import {
  MEASUREMENT_RANGE,
  MEASUREMENT_STAGE_KINDS,
  gameContentSchema,
  getGameContentAssetIds,
  measurementAnswer,
} from '@lumikids/shared';
import type { GameDifficulty, MeasurementStageKind } from '@lumikids/shared';
import type { CandidateAsset } from '@lumikids/ai-client';
import { measurementOptionsSchema } from '@lumikids/ai-client';
import { ApiProblem } from '../../common/http/api-problem.js';
import {
  composeMeasurement,
  measurementChoices,
  measurementOptions,
  seededRandom,
} from './measurement-composition.js';

const asset = (
  name: string,
  objectType: string,
  measurementRoles: string[],
  extra: Record<string, string> = {},
): CandidateAsset => ({
  id: randomUUID(),
  name,
  objectType,
  tags: [],
  attributes: { measurementRoles, variant: 'NORMAL', ...extra },
});
const library = [
  asset('Xe tải màu xanh', 'TRUCK', ['MEASURE_HORIZONTAL']),
  asset('Bút chì màu vàng', 'PENCIL', ['MEASURE_HORIZONTAL']),
  asset('Cây xanh', 'TREE', ['MEASURE_VERTICAL']),
  asset('Ngôi nhà', 'HOME', ['MEASURE_VERTICAL']),
  asset('Bình chứa nước', 'WATER_JAR', ['CAPACITY_CONTAINER']),
  asset('Cốc đong nước', 'CUP', ['CAPACITY_CUP']),
  asset('Khối vuông đo lường', 'MEASUREMENT_UNIT', ['MEASUREMENT_UNIT']),
  asset('Bóng xe tải', 'TRUCK', ['MEASURE_HORIZONTAL'], { variant: 'SHADOW' }),
  asset('Quyển sách', 'BOOK', []),
];
const ids = (types: string[]) =>
  library.filter((a) => types.includes(a.objectType) && a.attributes.variant === 'NORMAL').map((a) => a.id);

/** Every non-empty ordered subset of the three stages. */
const stageSets: MeasurementStageKind[][] = [1, 2, 3, 4, 5, 6, 7].map((mask) =>
  MEASUREMENT_STAGE_KINDS.filter((_, index) => mask & (1 << index)),
);

describe('composeMeasurement', () => {
  it.each(
    stageSets.flatMap((stages) =>
      (['EASY', 'MEDIUM', 'HARD'] as GameDifficulty[]).map((difficulty) => [stages, difficulty] as const),
    ),
  )('builds a valid game for %j at %s', (stages, difficulty) => {
    for (let seed = 0; seed < 20; seed++) {
      const content = composeMeasurement(
        { stages, difficulty },
        library,
        seededRandom(seed.toString(16).padStart(8, '0')),
      );
      expect(gameContentSchema.safeParse(content).success).toBe(true);
      expect(content.stages.map((stage) => stage.kind)).toEqual(stages);
      const { min, max } = MEASUREMENT_RANGE[difficulty];
      for (const stage of content.stages) {
        const answer = measurementAnswer(stage);
        expect(answer).toBeGreaterThanOrEqual(min);
        expect(answer).toBeLessThanOrEqual(max);
        expect(stage.options).toContain(answer);
        // The wording never gives the amount away.
        expect(stage.instruction).not.toMatch(/\d/);
        expect(stage.instruction).not.toContain(['', 'một', 'hai', 'ba', 'bốn', 'năm', 'sáu', 'bảy', 'tám', 'chín', 'mười'][answer]);
      }
    }
  });

  it('uses only pictures with the right role, never a silhouette or an untagged picture', () => {
    for (let seed = 0; seed < 30; seed++) {
      const content = composeMeasurement(
        { stages: [...MEASUREMENT_STAGE_KINDS], difficulty: 'MEDIUM' },
        library,
        seededRandom(seed.toString(16).padStart(8, '0')),
      );
      const [length, height, capacity] = content.stages;
      expect(ids(['TRUCK', 'PENCIL'])).toContain(length.kind !== 'CAPACITY' && length.objectAssetId);
      expect(ids(['TREE', 'HOME'])).toContain(height.kind !== 'CAPACITY' && height.objectAssetId);
      expect(capacity).toMatchObject({ containerAssetId: ids(['WATER_JAR'])[0], cupAssetId: ids(['CUP'])[0] });
      expect(content.unitAssetId).toBe(ids(['MEASUREMENT_UNIT'])[0]);
      expect(getGameContentAssetIds(content)).not.toContain(ids(['BOOK'])[0]);
    }
  });

  it('is reproducible for the same seed', () => {
    const options = { stages: [...MEASUREMENT_STAGE_KINDS], difficulty: 'HARD' as const };
    expect(composeMeasurement(options, library, seededRandom('abcdef01'))).toEqual(
      composeMeasurement(options, library, seededRandom('abcdef01')),
    );
  });

  it('reports missing role pictures instead of guessing', () => {
    const noJar = library.filter((a) => a.objectType !== 'WATER_JAR');
    const noUnit = library.filter((a) => a.objectType !== 'MEASUREMENT_UNIT');
    for (const [candidates, stages] of [
      [noJar, ['CAPACITY']],
      [noUnit, ['HORIZONTAL_LENGTH']],
      [library.filter((a) => a.objectType !== 'TREE' && a.objectType !== 'HOME'), ['VERTICAL_HEIGHT']],
    ] as const) {
      expect(() =>
        composeMeasurement({ stages: [...stages], difficulty: 'EASY' }, candidates, seededRandom('01')),
      ).toThrow(ApiProblem);
    }
  });

  it('keeps options distinct and inside 1–10 at the edges', () => {
    for (let seed = 0; seed < 50; seed++) {
      const random = seededRandom(seed.toString(16).padStart(8, '0'));
      for (const answer of [1, 2, 10]) {
        const options = measurementOptions(answer, random);
        expect(options).toHaveLength(3);
        expect(new Set(options).size).toBe(3);
        expect(options).toContain(answer);
        expect(Math.min(...options)).toBeGreaterThanOrEqual(1);
        expect(Math.max(...options)).toBeLessThanOrEqual(10);
      }
    }
  });
});

describe('adult-chosen measurement pictures', () => {
  const [truck, pencil, tree, home, jar] = library;

  it('lists usable pictures per stage with the composer rules', () => {
    const choices = measurementChoices(library);
    expect(choices.HORIZONTAL_LENGTH.map((a) => a.id).sort()).toEqual([truck.id, pencil.id].sort());
    expect(choices.VERTICAL_HEIGHT.map((a) => a.id).sort()).toEqual([tree.id, home.id].sort());
    expect(choices.CAPACITY.map((a) => a.id)).toEqual([jar.id]);
    // Without the unit block nothing can be measured; without a cup there is no capacity stage.
    const noUnit = measurementChoices(library.filter((a) => a.objectType !== 'MEASUREMENT_UNIT'));
    expect(noUnit).toEqual({ HORIZONTAL_LENGTH: [], VERTICAL_HEIGHT: [], CAPACITY: [] });
    expect(measurementChoices(library.filter((a) => a.objectType !== 'CUP')).CAPACITY).toEqual([]);
  });

  it('uses the chosen picture for every seed', () => {
    for (let seed = 0; seed < 20; seed++) {
      const content = composeMeasurement(
        {
          stages: [...MEASUREMENT_STAGE_KINDS],
          difficulty: 'EASY',
          stageAssets: { HORIZONTAL_LENGTH: pencil.id, VERTICAL_HEIGHT: home.id, CAPACITY: jar.id },
        },
        library,
        seededRandom(seed.toString(16).padStart(8, '0')),
      );
      expect(content.stages).toMatchObject([
        { objectAssetId: pencil.id, label: pencil.name },
        { objectAssetId: home.id, label: home.name },
        { containerAssetId: jar.id },
      ]);
    }
  });

  it('rejects a chosen picture that does not fit the stage, a silhouette or an unknown id', () => {
    const shadow = library.find((a) => a.attributes.variant === 'SHADOW')!;
    for (const stageAssets of [
      { HORIZONTAL_LENGTH: tree.id },
      { HORIZONTAL_LENGTH: shadow.id },
      { HORIZONTAL_LENGTH: randomUUID() },
    ]) {
      expect(() =>
        composeMeasurement({ stages: ['HORIZONTAL_LENGTH'], difficulty: 'EASY', stageAssets }, library, seededRandom('01')),
      ).toThrow(expect.objectContaining({ publicCode: 'MEASUREMENT_ASSET_NOT_ALLOWED' }));
    }
  });

  it('accepts chosen pictures only for selected stages', () => {
    expect(
      measurementOptionsSchema.safeParse({ stages: ['HORIZONTAL_LENGTH'], difficulty: 'EASY', stageAssets: { CAPACITY: jar.id } })
        .success,
    ).toBe(false);
    expect(
      measurementOptionsSchema.safeParse({ stages: ['CAPACITY'], difficulty: 'EASY', stageAssets: { CAPACITY: jar.id } }).success,
    ).toBe(true);
    expect(
      measurementOptionsSchema.safeParse({ stages: ['CAPACITY'], difficulty: 'EASY', stageAssets: { CAPACITY: 'jar' } }).success,
    ).toBe(false);
  });
});
