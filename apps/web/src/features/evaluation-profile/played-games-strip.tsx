"use client";
import { useEffect, useState } from "react";
import type { EvidenceGame, GameDifficulty, GameType } from "@lumikids/shared";
import type { GameLibraryApi } from "../game-library/api";
import { difficultyLabels, gameTypeLabels } from "../game-library/labels";
import { LibraryIcon } from "../game-library/library-icon";

const DIFFICULTY_ORDER: readonly GameDifficulty[] = ["EASY", "MEDIUM", "HARD"];

const difficultyBadgeTone: Record<GameDifficulty, string> = {
  EASY: "border-leaf/25 bg-leaf-soft text-leaf",
  MEDIUM: "border-sun-edge/40 bg-sun-soft text-[#805b13]",
  HARD: "border-berry/25 bg-[#fff1ee] text-berry",
};

const tileSurface: Record<GameType, string> = {
  COUNTING: "bg-sky text-[#245b73]",
  MATCHING: "bg-leaf-soft text-[#27633b]",
  CLASSIFICATION: "bg-sun-soft text-[#805b13]",
  QUANTITY_COMPARISON_CHANGE: "bg-sky-50 text-sky-900",
  QUANTITY: "bg-amber-50 text-amber-900",
  PATTERN: "bg-[#f4ecfb] text-[#5d4380]",
  NON_STANDARD_MEASUREMENT: "bg-leaf-soft text-[#27633b]",
  SHAPE_RECOGNITION: "bg-[#fdeee4] text-[#8a4a24]",
  SPATIAL_POSITION: "bg-leaf-soft text-leaf",
  CLOCK_TIME: "bg-[#e8f1fb] text-[#2e5a86]",
  TIME_SEQUENCE: "bg-[#fdf0e1] text-[#8a5a1c]",
};

type CachedUrl = { url: string | null; expiresAt: number };
const urlCache = new Map<string, CachedUrl>();

function useGameThumbUrl(
  libraryApi: GameLibraryApi | null | undefined,
  versionId: string,
  assetId: string | null,
): string | null {
  const cacheKey = assetId ? `${versionId}:${assetId}` : null;
  const [url, setUrl] = useState<string | null>(() => {
    if (!cacheKey) return null;
    const hit = urlCache.get(cacheKey);
    return hit && hit.expiresAt > Date.now() ? hit.url : null;
  });

  useEffect(() => {
    if (!libraryApi || !assetId || !cacheKey) return;
    const hit = urlCache.get(cacheKey);
    if (hit && hit.expiresAt > Date.now()) return;

    let active = true;
    libraryApi
      .readUrl(versionId, assetId)
      .then((result) => {
        const exp = Date.parse(result.expiresAt);
        urlCache.set(cacheKey, {
          url: result.url,
          expiresAt: Number.isFinite(exp) ? exp - 30_000 : Date.now() + 60_000,
        });
        if (active) setUrl(result.url);
      })
      .catch(() => {
        if (active) setUrl(null);
      });
    return () => {
      active = false;
    };
  }, [libraryApi, versionId, assetId, cacheKey]);

  return url;
}

/** Groups played evidence games into EASY / MEDIUM / HARD buckets, omitting empty ones. */
export function groupGamesByDifficulty(
  games: readonly EvidenceGame[],
): { difficulty: GameDifficulty; totalSessions: number; games: EvidenceGame[] }[] {
  return DIFFICULTY_ORDER.flatMap((difficulty) => {
    const items = games.filter((game) => game.difficulty === difficulty);
    if (items.length === 0) return [];
    const totalSessions = items.reduce((sum, item) => sum + item.sessionCount, 0);
    return [{ difficulty, totalSessions, games: items }];
  });
}

function GameThumbBox({
  game,
  libraryApi,
  size,
}: {
  game: EvidenceGame;
  libraryApi?: GameLibraryApi | null;
  size: "sm" | "md";
}) {
  const signedUrl = useGameThumbUrl(libraryApi, game.versionId, game.coverAssetId);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const imageUrl = signedUrl && signedUrl !== failedUrl ? signedUrl : null;
  const dims = size === "sm" ? "h-9 w-9 rounded-lg p-1" : "h-14 w-[76px] rounded-xl p-1.5";
  const iconDims = size === "sm" ? "h-4 w-4" : "h-6 w-6";

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden border border-line/80 ${dims} ${
        imageUrl ? "bg-paper" : tileSurface[game.gameType]
      }`}
    >
      {imageUrl ? (
        /* eslint-disable-next-line @next/next/no-img-element -- Short-lived signed API read URLs */
        <img
          src={imageUrl}
          alt={game.name}
          className="h-full w-full object-contain"
          loading="lazy"
          onError={() => setFailedUrl(imageUrl)}
        />
      ) : (
        <LibraryIcon name={game.gameType} className={iconDims} />
      )}
      {size === "md" && (
        <span
          className="absolute right-1 top-1 rounded-full bg-ink/80 px-1.5 py-0.5 text-[10px] font-semibold leading-none tabular-nums text-paper"
          title={`${game.sessionCount} lượt chơi`}
        >
          ×{game.sessionCount}
        </span>
      )}
    </div>
  );
}

/** Visual strip of games played for one criterion, cleanly split by Easy / Medium / Hard. */
export function PlayedGamesByDifficulty({
  games,
  libraryApi,
}: {
  games: readonly EvidenceGame[];
  libraryApi?: GameLibraryApi | null;
}) {
  const groups = groupGamesByDifficulty(games);
  if (groups.length === 0) return null;

  return (
    <div className="space-y-2.5 pt-1" aria-label="Trò chơi đã chơi theo độ khó">
      {groups.map((group) => (
        <div
          key={group.difficulty}
          data-difficulty-group={group.difficulty}
          className="rounded-xl border border-line/70 bg-cream/60 p-2.5"
        >
          <div className="mb-2 flex items-center gap-2">
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold ${difficultyBadgeTone[group.difficulty]}`}
            >
              {difficultyLabels[group.difficulty]}
            </span>
            <span className="text-[11px] tabular-nums text-ink-soft">
              {group.totalSessions} lượt
            </span>
          </div>
          <ul className="flex flex-wrap gap-2">
            {group.games.map((game) => (
              <li
                key={`${game.versionId}:${game.difficulty}`}
                className="w-[76px]"
                title={`${game.name} · ${gameTypeLabels[game.gameType]} · ${difficultyLabels[game.difficulty]} (${game.sessionCount} lượt)`}
              >
                <GameThumbBox game={game} libraryApi={libraryApi} size="md" />
                <p className="mt-1 truncate text-center text-[11px] font-medium text-ink-soft">
                  {game.name}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** Compact row of up to 4 mini thumbnails for a standard card on the guardian overview. */
export function SkillGamesPreview({
  games,
  libraryApi,
}: {
  games: readonly EvidenceGame[];
  libraryApi?: GameLibraryApi | null;
}) {
  if (games.length === 0) return null;
  const unique = new Map<string, EvidenceGame>();
  for (const game of games) {
    if (!unique.has(game.versionId)) unique.set(game.versionId, game);
  }
  const items = [...unique.values()];
  const shown = items.slice(0, 4);
  const rest = items.length - shown.length;

  return (
    <div className="flex items-center gap-1.5" aria-label="Trò chơi đã luyện">
      {shown.map((game) => (
        <span
          key={game.versionId}
          title={`${game.name} · ${difficultyLabels[game.difficulty]}`}
        >
          <GameThumbBox game={game} libraryApi={libraryApi} size="sm" />
        </span>
      ))}
      {rest > 0 && (
        <span className="inline-flex h-9 min-w-9 items-center justify-center rounded-lg border border-line bg-cream px-1.5 text-xs font-semibold tabular-nums text-ink-soft">
          +{rest}
        </span>
      )}
    </div>
  );
}

