import type { CandidateAsset } from '@lumikids/ai-client';
import {
  MATCHING_MIN_PAIRS,
  matchingContentSchema,
  matchingPickOptionsSchema,
  voiceInstructionText,
} from '@lumikids/shared';
import type { MatchingPictureContent } from '@lumikids/shared';
import { ApiProblem } from '../../common/http/api-problem.js';
import {
  isCompatiblePair,
  isShadowAsset,
  metadataString,
} from './asset-policy.js';
import { toCandidate } from './asset-selection.js';
import type { GenerationAssetRow } from './asset-selection.js';

export const MATCHING_ASSET_CATEGORIES = [
  'ANIMAL',
  'FRUIT',
  'VEGETABLE',
  'OBJECT',
  'VEHICLE',
  'SCHOOL_SUPPLY',
  'TOY',
  'FOOD',
] as const;

export interface ShadowPairCandidate {
  source: CandidateAsset;
  shadow: CandidateAsset;
  category: string;
}

/**
 * Finds ACTIVE non-shadow library assets that each have exactly one compatible shadow asset
 * (1-to-1 by declared matchKey and compatible metadata). Assets without a unique shadow are excluded.
 */
export function resolveShadowPairs(
  rows: readonly GenerationAssetRow[],
): ShadowPairCandidate[] {
  const active = rows
    .filter((row) => row.status === 'ACTIVE')
    .map(toCandidate);
  const shadows = active.filter(isShadowAsset);
  const normals = active.filter((asset) => !isShadowAsset(asset));

  const rawPairs: ShadowPairCandidate[] = [];
  const shadowUseCount = new Map<string, number>();

  for (const source of normals) {
    const matches = shadows.filter((shadow) =>
      isCompatiblePair(source, shadow, 'SHADOW'),
    );
    if (matches.length !== 1) continue;
    const shadow = matches[0];
    shadowUseCount.set(shadow.id, (shadowUseCount.get(shadow.id) ?? 0) + 1);
    rawPairs.push({
      source,
      shadow,
      category: (
        metadataString(source, 'category') ?? 'ANIMAL'
      ).toUpperCase(),
    });
  }

  // Keep only strictly 1-to-1 source <-> shadow pairs.
  return rawPairs
    .filter((pair) => shadowUseCount.get(pair.shadow.id) === 1)
    .sort(
      (a, b) =>
        a.source.name.localeCompare(b.source.name, 'vi') ||
        a.source.id.localeCompare(b.source.id),
    );
}

export function shuffleOrder<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  if (copy.length >= 2 && copy.every((item, idx) => item === items[idx])) {
    copy.push(copy.shift()!);
  }
  return copy;
}

/**
 * Deterministic shadow-matching composer: the adult picks 2–10 shadow-paired items and the server
 * automatically attaches each item's unique shadow as its target. Never calls an LLM.
 */
export function composeMatchingShadowGame(
  options: unknown,
  rows: readonly GenerationAssetRow[],
  random: () => number,
): MatchingPictureContent {
  const parsed = matchingPickOptionsSchema.safeParse(options);
  if (!parsed.success) throw new ApiProblem('MATCHING_PICK_INVALID');

  const pool = resolveShadowPairs(rows);
  if (pool.length < MATCHING_MIN_PAIRS)
    throw new ApiProblem('MATCHING_ASSETS_INSUFFICIENT');

  const bySourceId = new Map(pool.map((pair) => [pair.source.id, pair]));
  const picked = parsed.data.sourceAssetIds.map((id) => {
    const pair = bySourceId.get(id);
    if (!pair) throw new ApiProblem('MATCHING_PICK_INVALID');
    return pair;
  });

  if (new Set(picked.map((pair) => pair.shadow.id)).size !== picked.length)
    throw new ApiProblem('MATCHING_PICK_INVALID');

  const entries = picked.map((pair, index) => ({
    sourceId: `source-${index + 1}`,
    targetId: `target-${index + 1}`,
    pair,
  }));

  const sourceItems = entries.map(({ sourceId, pair }) => ({
    id: sourceId,
    assetId: pair.source.id,
    label: pair.source.name.slice(0, 120),
  }));

  const targetItems = shuffleOrder(entries, random).map(
    ({ targetId, pair }) => ({
      id: targetId,
      assetId: pair.shadow.id,
      label: pair.shadow.name.slice(0, 120),
    }),
  );

  const pairs = entries.map(({ sourceId, targetId }) => ({
    sourceId,
    targetId,
  }));

  const allAnimals = picked.every((pair) => pair.category === 'ANIMAL');
  const instruction = voiceInstructionText(
    allAnimals
      ? 'Bé hãy tìm bóng đúng cho từng con vật nhé!'
      : 'Bé hãy tìm bóng đúng cho từng hình nhé!',
  );

  return matchingContentSchema.parse({
    schemaVersion: 1,
    gameType: 'MATCHING',
    instruction,
    instructions: allAnimals
      ? 'Ghép mỗi con vật với hình bóng tương ứng.'
      : 'Ghép mỗi hình với bóng tương ứng.',
    sourceItems,
    targetItems,
    pairs,
    completionRule: 'ALL_PAIRS_CORRECT',
  });
}

