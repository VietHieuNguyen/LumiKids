/** Presentation geometry only. This is not a GameContent or server event contract. */
export const SPATIAL_ZONES = ["TOP", "BOTTOM", "LEFT", "RIGHT", "FRONT", "BEHIND", "INSIDE"] as const;
export type SpatialZoneId = (typeof SPATIAL_ZONES)[number];
export interface ScenePoint { x: number; y: number }
export interface SpatialZone {
  zoneId: SpatialZoneId;
  region: { left: number; top: number; right: number; bottom: number };
  anchor: ScenePoint;
  renderPosition: ScenePoint;
  scale: number;
  layer: number;
}
export const SPATIAL_LABELS: Record<SpatialZoneId, string> = {
  TOP: "phía trên", BOTTOM: "phía dưới", LEFT: "bên trái", RIGHT: "bên phải",
  FRONT: "phía trước", BEHIND: "phía sau", INSIDE: "bên trong",
};
export const SPATIAL_START: ScenePoint = { x: 0.16, y: 0.82 };
export const BOX_RECT = { x: 0.32, y: 0.23, width: 0.36, height: 0.42 };

/** All targets exist regardless of the requested answer. Foot anchors use cropped visible bounds. */
export const spatialZones: readonly SpatialZone[] = [
  { zoneId: "TOP", region: { left: .37, top: .06, right: .63, bottom: .25 }, anchor: { x: .5, y: .18 }, renderPosition: { x: .5, y: .31 }, scale: .9, layer: 3 },
  { zoneId: "BOTTOM", region: { left: .37, top: .80, right: .63, bottom: .98 }, anchor: { x: .5, y: .9 }, renderPosition: { x: .5, y: .96 }, scale: 1, layer: 3 },
  { zoneId: "LEFT", region: { left: .05, top: .30, right: .30, bottom: .69 }, anchor: { x: .18, y: .5 }, renderPosition: { x: .18, y: .64 }, scale: 1, layer: 3 },
  { zoneId: "RIGHT", region: { left: .70, top: .30, right: .95, bottom: .69 }, anchor: { x: .82, y: .5 }, renderPosition: { x: .82, y: .64 }, scale: 1, layer: 3 },
  { zoneId: "FRONT", region: { left: .34, top: .63, right: .66, bottom: .79 }, anchor: { x: .5, y: .71 }, renderPosition: { x: .5, y: .77 }, scale: 1, layer: 3 },
  { zoneId: "BEHIND", region: { left: .64, top: .10, right: .84, bottom: .29 }, anchor: { x: .73, y: .20 }, renderPosition: { x: .53, y: .38 }, scale: 1.1, layer: 1 },
  { zoneId: "INSIDE", region: { left: .37, top: .32, right: .63, bottom: .58 }, anchor: { x: .5, y: .43 }, renderPosition: { x: .5, y: .57 }, scale: 1, layer: 3 },
];

export function scenePoint(client: ScenePoint, rect: { left: number; top: number; width: number; height: number }): ScenePoint | null {
  if (rect.width <= 0 || rect.height <= 0) return null;
  const point = { x: (client.x - rect.left) / rect.width, y: (client.y - rect.top) / rect.height };
  return Number.isFinite(point.x) && Number.isFinite(point.y) ? point : null;
}

export function snapZone(point: ScenePoint): SpatialZone | null {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return null;
  return spatialZones.filter(({ region: r }) => point.x >= r.left && point.x <= r.right && point.y >= r.top && point.y <= r.bottom)
    .sort((a, b) => Math.hypot(point.x - a.anchor.x, point.y - a.anchor.y) - Math.hypot(point.x - b.anchor.x, point.y - b.anchor.y))[0] ?? null;
}

export function releaseZone(previous: SpatialZoneId | null, point: ScenePoint | null): SpatialZoneId | null {
  return point ? snapZone(point)?.zoneId ?? previous : previous;
}

export function boxStateForZone(zone: SpatialZoneId | null): "OPEN" | "CLOSED" {
  return zone === "INSIDE" ? "OPEN" : "CLOSED";
}
