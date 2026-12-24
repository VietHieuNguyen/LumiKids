import type { SavedGame } from "@lumikids/shared";

const rank = { EASY: 0, MEDIUM: 1, HARD: 2 };

export function firstPicks(games: SavedGame[], groupId: string, completed: Set<string>) {
  const eligible = games
    .filter(
      (game) =>
        game.scope === "LIBRARY" &&
        game.status === "ACTIVE" &&
        game.ageGroup?.ageGroupId === groupId &&
        !completed.has(game.versionId),
    )
    .sort((a, b) => rank[a.difficulty] - rank[b.difficulty]);
  const picks: SavedGame[] = [];
  for (const game of eligible) {
    if (!picks.some((other) => other.gameType === game.gameType)) picks.push(game);
    if (picks.length === 3) return picks;
  }
  for (const game of eligible) {
    if (!picks.some((other) => other.versionId === game.versionId)) picks.push(game);
    if (picks.length === 3) break;
  }
  return picks;
}
