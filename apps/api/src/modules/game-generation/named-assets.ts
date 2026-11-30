import type { CandidateAsset } from '@lumikids/ai-client';

/** Keeps Vietnamese diacritics: "của" (of) must never read as "cửa" (door). */
export const accentedWords = (text: string) =>
  ` ${text.normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;

export function assetAliases(asset: CandidateAsset): string[] {
  const value = asset.attributes.aliases;
  return Array.isArray(value) ? value : [];
}

/** Where a picture is named in a request (character offsets in `accentedWords(prompt)`). */
export interface NamedAssetMatch {
  id: string;
  start: number;
  end: number;
}

/**
 * Pictures the request names, by their aliases, in the order they are named. The longest name wins
 * where names overlap, so "cửa sổ" means the window, not the door ("cửa"), and "đọc sách cùng gia
 * đình" the family reading, not "đọc sách".
 */
export function namedAssetMatches(prompt: string, assets: readonly CandidateAsset[]): NamedAssetMatch[] {
  const text = accentedWords(prompt);
  const found: NamedAssetMatch[] = [];
  for (const asset of assets)
    for (const alias of assetAliases(asset)) {
      const phrase = accentedWords(alias).trim();
      if (!phrase) continue;
      let at = text.indexOf(` ${phrase} `);
      while (at >= 0) {
        found.push({ id: asset.id, start: at + 1, end: at + 1 + phrase.length });
        at = text.indexOf(` ${phrase} `, at + 1);
      }
    }
  const kept: NamedAssetMatch[] = [];
  for (const match of found.sort((a, b) => b.end - b.start - (a.end - a.start) || a.start - b.start))
    if (!kept.some((other) => match.start < other.end && other.start < match.end)) kept.push(match);
  return kept.sort((a, b) => a.start - b.start);
}

/** Ids of the pictures the request names, first mention first. */
export function namedAssetIds(prompt: string, assets: readonly CandidateAsset[]): string[] {
  return [...new Set(namedAssetMatches(prompt, assets).map((match) => match.id))];
}
