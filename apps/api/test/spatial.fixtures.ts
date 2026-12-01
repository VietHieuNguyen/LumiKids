import type { SpatialAsset } from '../src/modules/game-generation/spatial-position-composition.js';
export const spatialBounds = { left: 0, top: 0, right: 1, bottom: 1 };
export const spatialRows: SpatialAsset[] = [
  {
    id: '47000000-0000-4000-8000-000000000001',
    name: 'Hộp mở',
    status: 'ACTIVE',
    attributes: {
      spatialRole: 'REFERENCE_BOX',
      boxState: 'OPEN',
      visualBounds: spatialBounds,
      spatialFrontPolygon: [
        { x: 0, y: 0.5 },
        { x: 1, y: 0.5 },
        { x: 1, y: 1 },
        { x: 0, y: 1 },
      ],
    },
  },
  {
    id: '47000000-0000-4000-8000-000000000002',
    name: 'Hộp đóng',
    status: 'ACTIVE',
    attributes: {
      spatialRole: 'REFERENCE_BOX',
      boxState: 'CLOSED',
      visualBounds: spatialBounds,
    },
  },
  {
    id: '47000000-0000-4000-8000-000000000003',
    name: 'Con sư tử',
    status: 'ACTIVE',
    attributes: { category: 'ANIMAL', variant: 'NORMAL' },
  },
];
export const spatialOptions = {
  questions: [
    { animalAssetId: spatialRows[2].id, zoneId: 'FRONT' as const },
    { animalAssetId: spatialRows[2].id, zoneId: 'INSIDE' as const },
  ],
};
