import { readFileSync } from 'node:fs';
import {
  AI_ASSET_ATTRIBUTE_KEYS,
  ASSET_VARIANTS,
  ASSET_VISUAL_STYLES,
  PLANE_SHAPES,
  SHAPE_DIMENSIONS,
  SHAPE_FIDELITIES,
  SOLID_SHAPES,
  countingColorSchema,
} from '@lumikids/shared';
import {
  MAX_TAGS,
  planAssetEnrichment,
  type AssetSnapshot,
  type EnrichmentEntry,
} from './asset-enrichment.js';

const entry = {
  id: 'a',
  objectType: 'TRUCK',
  name: 'Xe tải',
  tags: ['Xe tải', 'truck', 'đo chiều dài'],
  attributes: { category: 'VEHICLE', measurementRoles: ['MEASURE_HORIZONTAL'] },
};
const common = { variant: 'NORMAL', assetSet: 'MEASUREMENT_01' };
const asset = (overrides: Partial<AssetSnapshot> = {}): AssetSnapshot => ({
  id: 'a',
  objectType: 'TRUCK',
  name: 'Xe tải màu xanh',
  status: 'ACTIVE',
  tags: ['truck', 'old tag'],
  attributes: { keep: 1, category: 'OBJECT' },
  ...overrides,
});

describe('planAssetEnrichment', () => {
  it('unions tags, writes only manifest keys and keeps every other attribute', () => {
    const plan = planAssetEnrichment(asset(), entry, common, { left: 0.1 });
    expect(plan).toEqual({
      action: 'UPDATE',
      tags: ['truck', 'old tag', 'xe tải', 'đo chiều dài'],
      attributes: {
        keep: 1,
        category: 'VEHICLE',
        variant: 'NORMAL',
        assetSet: 'MEASUREMENT_01',
        measurementRoles: ['MEASURE_HORIZONTAL'],
        visualBounds: { left: 0.1 },
      },
      addedTags: ['xe tải', 'đo chiều dài'],
      changedKeys: ['variant', 'assetSet', 'category', 'measurementRoles', 'visualBounds'],
    });
  });

  it('is a no-op the second time', () => {
    const first = planAssetEnrichment(asset(), entry, common, { left: 0.1 });
    if (first.action !== 'UPDATE') throw new Error('expected update');
    expect(
      planAssetEnrichment(
        asset({ tags: first.tags, attributes: first.attributes }),
        entry,
        common,
        { left: 0.1 },
      ),
    ).toEqual({ action: 'UNCHANGED' });
  });

  it('never touches a missing, inactive, retyped or over-tagged asset', () => {
    expect(planAssetEnrichment(null, entry, common, null)).toMatchObject({ reason: 'NOT_FOUND' });
    expect(planAssetEnrichment(asset({ status: 'INACTIVE' }), entry, common, null)).toMatchObject({ reason: 'INACTIVE' });
    expect(planAssetEnrichment(asset({ objectType: 'BUS' }), entry, common, null)).toMatchObject({ reason: 'OBJECT_TYPE_MISMATCH' });
    expect(
      planAssetEnrichment(
        asset({ tags: Array.from({ length: 29 }, (_, i) => `t${i}`) }),
        entry,
        common,
        null,
      ),
    ).toMatchObject({ reason: 'TOO_MANY_TAGS' });
  });
});

describe('shapes-01 manifest (Chỉ số 45)', () => {
  const manifest = JSON.parse(
    readFileSync(new URL('../../../../infra/asset-packs/shapes-01/metadata.json', import.meta.url), 'utf8'),
  ) as { common: Record<string, unknown>; assets: EnrichmentEntry[] };
  const allowed = new Set<string>(AI_ASSET_ATTRIBUTE_KEYS);

  it('lists each asset once, with a shape that matches its dimension and a known fidelity', () => {
    expect(new Set(manifest.assets.map((asset) => asset.id)).size).toBe(manifest.assets.length);
    for (const { objectType, attributes } of manifest.assets) {
      const shape = attributes.shape as string;
      const dimension = attributes.shapeDimension;
      expect(dimension === '2D' ? PLANE_SHAPES : SOLID_SHAPES, objectType).toContain(shape);
      expect(SHAPE_DIMENSIONS).toContain(dimension);
      expect(SHAPE_FIDELITIES).toContain(attributes.shapeFidelity);
    }
  });
  it('writes only attribute keys the generator knows, and colors it can count', () => {
    for (const { attributes, tags } of manifest.assets) {
      for (const key of Object.keys({ ...manifest.common, ...attributes })) expect(allowed).toContain(key);
      if (attributes.color !== undefined) expect(countingColorSchema.options).toContain(attributes.color);
      expect(tags.length).toBeLessThanOrEqual(MAX_TAGS);
    }
  });
  it('keeps the standard shapes distinct although they share objectType SHAPE', () => {
    const shapes = manifest.assets.filter((asset) => asset.objectType === 'SHAPE');
    expect(shapes.map((asset) => asset.attributes.shape).sort((a, b) => String(a).localeCompare(String(b)))).toEqual(['CIRCLE', 'RECTANGLE', 'SQUARE', 'TRIANGLE']);
  });
});

describe('daily-routine-01 manifest (Chỉ số 48)', () => {
  const manifest = JSON.parse(
    readFileSync(new URL('../../../../infra/asset-packs/daily-routine-01/metadata.json', import.meta.url), 'utf8'),
  ) as { common: Record<string, unknown>; assets: EnrichmentEntry[] };
  const allowed = new Set<string>(AI_ASSET_ATTRIBUTE_KEYS);
  const activityKinds = ['personal care', 'chores', 'play', 'pet care', 'plant care', 'learning', 'family'];
  // A picture shows an activity on any day: the day belongs to the question, never to the asset.
  const dayWords =
    /hôm qua|hôm nay|ngày mai|thứ (?:hai|ba|tư|năm|sáu|bảy)|chủ nhật|yesterday|today|tomorrow|monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekday|weekend/i;

  it('lists the 14 activity pictures once each', () => {
    expect(new Set(manifest.assets.map((asset) => asset.id)).size).toBe(14);
    expect(manifest.assets.map((asset) => asset.objectType).sort()).toEqual(
      ['BRUSH_TEETH', 'BUILD_BLOCKS', 'DRAW_PICTURE', 'EAT_BREAKFAST', 'FAMILY_READING', 'FEED_DOG', 'GO_TO_SCHOOL',
        'PLAY_SOCCER', 'READ_BOOK', 'RIDE_BICYCLE', 'TAKE_BATH', 'TIDY_TOYS', 'WAKE_UP', 'WATER_PLANTS'],
    );
  });
  it('writes only known keys: an activity category, names to search by, no day', () => {
    expect(manifest.common).toMatchObject({ category: 'DAILY_ACTIVITY', assetSet: 'DAILY_ROUTINE_01' });
    expect(ASSET_VARIANTS).toContain(manifest.common.variant);
    expect(ASSET_VISUAL_STYLES).toContain(manifest.common.visualStyle);
    for (const { objectType, attributes, tags } of manifest.assets) {
      for (const key of Object.keys({ ...manifest.common, ...attributes })) expect(allowed, objectType).toContain(key);
      const aliases = attributes.aliases as string[];
      expect(aliases.length, objectType).toBeGreaterThan(0);
      expect(tags.length, objectType).toBeLessThanOrEqual(MAX_TAGS);
      expect(tags.every((tag) => tag === tag.toLowerCase()), objectType).toBe(true);
      expect([...tags, ...aliases].filter((word) => dayWords.test(word)), objectType).toEqual([]);
      expect(tags, objectType).toContain('daily timeline');
      expect(activityKinds.some((kind) => tags.includes(kind)), objectType).toBe(true);
    }
  });
});
