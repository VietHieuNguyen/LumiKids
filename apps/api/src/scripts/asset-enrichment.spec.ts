import { planAssetEnrichment, type AssetSnapshot } from './asset-enrichment.js';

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
