import { gameAssetIdSchema, MEASUREMENT_STAGE_KINDS } from "@lumikids/shared";
import type { MeasurementStageKind } from "@lumikids/shared";
import { parseAssetReadUrl } from "../game-assets/api";
import type { AssetReadUrl } from "../game-assets/types";
import type { MeasurementGenerationOptions } from "./types";

export interface MeasurementAssetChoice {
  id: string;
  name: string;
  objectType: string;
  image: AssetReadUrl | null;
}
export type MeasurementAssetChoices = Record<MeasurementStageKind, MeasurementAssetChoice[]>;

export function parseMeasurementAssetChoices(value: unknown): MeasurementAssetChoices {
  const invalid = () => { throw new Error("Danh sách học liệu đo lường không hợp lệ. Vui lòng tải lại."); };
  if (!value || typeof value !== "object" || Array.isArray(value)) return invalid();
  const source = value as Record<string, unknown>;
  const result: MeasurementAssetChoices = { HORIZONTAL_LENGTH: [], VERTICAL_HEIGHT: [], CAPACITY: [] };
  for (const kind of MEASUREMENT_STAGE_KINDS) {
    const entries = source[kind];
    if (!Array.isArray(entries) || entries.length > 24) return invalid();
    const ids = new Set<string>();
    result[kind] = entries.map((entry: unknown) => {
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) return invalid();
      const item = entry as Record<string, unknown>;
      if (!gameAssetIdSchema.safeParse(item.id).success || typeof item.name !== "string" || typeof item.objectType !== "string") return invalid();
      const id = item.id as string;
      if (ids.has(id)) return invalid();
      ids.add(id);
      return { id, name: item.name, objectType: item.objectType, image: item.image === null ? null : parseAssetReadUrl(item.image) };
    });
  }
  return result;
}

export function removeMeasurementStage(options: MeasurementGenerationOptions, kind: MeasurementStageKind): MeasurementGenerationOptions {
  const stageAssets = { ...options.stageAssets };
  delete stageAssets[kind];
  return { ...options, stages: options.stages.filter((entry) => entry !== kind), stageAssets };
}

export function measurementChoicesExpireAt(choices: MeasurementAssetChoices): number | null {
  const times = Object.values(choices).flat().flatMap((entry) => entry.image ? [Date.parse(entry.image.expiresAt)] : []);
  return times.length ? Math.min(...times) : null;
}

export function canGenerateMeasurement(options: MeasurementGenerationOptions, choices: MeasurementAssetChoices | null): boolean {
  return Boolean(choices && options.stages.length && options.stages.every((kind) =>
    choices[kind].length > 0 && (!options.stageAssets?.[kind] || choices[kind].some((entry) => entry.id === options.stageAssets?.[kind])),
  ));
}
