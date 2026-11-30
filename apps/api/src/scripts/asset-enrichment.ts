import { isDeepStrictEqual } from 'node:util';

export type JsonObject = { [key: string]: unknown };

export interface EnrichmentEntry {
  id: string;
  objectType: string;
  name: string;
  tags: string[];
  attributes: JsonObject;
}

export interface AssetSnapshot {
  id: string;
  objectType: string;
  name: string;
  status: string;
  tags: string[];
  attributes: unknown;
}

export type EnrichmentPlan =
  | { action: 'SKIP'; reason: 'NOT_FOUND' | 'OBJECT_TYPE_MISMATCH' | 'INACTIVE' | 'TOO_MANY_TAGS' }
  | { action: 'UNCHANGED' }
  | {
      action: 'UPDATE';
      tags: string[];
      attributes: JsonObject;
      addedTags: string[];
      changedKeys: string[];
    };

/** Same limit as the asset API (`game-asset.dto.ts`). */
export const MAX_TAGS = 30;

function asObject(value: unknown): JsonObject {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
}

/**
 * What enriching one asset would change. Tags are a lower-case union (existing ones kept); only the
 * manifest's attribute keys are written, every other key stays. The id, name, object key and
 * picture never change. Running it again on an enriched asset gives UNCHANGED.
 */
export function planAssetEnrichment(
  asset: AssetSnapshot | null,
  entry: EnrichmentEntry,
  common: JsonObject,
  visualBounds: JsonObject | null,
): EnrichmentPlan {
  if (!asset) return { action: 'SKIP', reason: 'NOT_FOUND' };
  if (asset.objectType !== entry.objectType)
    return { action: 'SKIP', reason: 'OBJECT_TYPE_MISMATCH' };
  if (asset.status !== 'ACTIVE') return { action: 'SKIP', reason: 'INACTIVE' };

  const tags = [...asset.tags];
  const addedTags: string[] = [];
  for (const tag of entry.tags.map((value) => value.trim().toLowerCase())) {
    if (tag && !tags.includes(tag)) {
      tags.push(tag);
      addedTags.push(tag);
    }
  }
  if (tags.length > MAX_TAGS) return { action: 'SKIP', reason: 'TOO_MANY_TAGS' };

  const current = asObject(asset.attributes);
  const wanted: JsonObject = {
    ...common,
    ...entry.attributes,
    ...(visualBounds ? { visualBounds } : {}),
  };
  const changedKeys = Object.keys(wanted).filter(
    (key) => !isDeepStrictEqual(current[key], wanted[key]),
  );
  if (!addedTags.length && !changedKeys.length) return { action: 'UNCHANGED' };
  return {
    action: 'UPDATE',
    tags,
    attributes: { ...current, ...wanted },
    addedTags,
    changedKeys,
  };
}
