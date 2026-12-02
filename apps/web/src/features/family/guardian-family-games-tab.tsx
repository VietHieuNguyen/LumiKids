"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ageGroupAccepts, ageInMonths, vietnamDate } from "@lumikids/shared";
import type { AgeGroup, FamilyActivity, FamilyChild, GameDifficulty, SavedGame } from "@lumikids/shared";
import { classroomError } from "../classrooms/api";
import { ErrorBanner } from "../classrooms/classroom-shell";
import { useResource } from "../classrooms/use-resource";
import type { GameGenerationApi } from "../game-creation/api";
import { GameCreator } from "../game-creation/game-creator";
import type { GameLibraryApi } from "../game-library/api";
import { difficultyLabels, gameTypeLabels } from "../game-library/labels";
import { GameSymbol } from "../game-runtime/components/game-symbol";
import type { FamilyApi } from "./api";
import {
  CatalogPagination,
  GUARDIAN_CATALOG_PAGE_SIZE,
  guardianCatalogParams,
} from "./guardian-catalog-pagination";
import { GuardianPlayLogList } from "./guardian-play-log";

const DIFFICULTY_STYLES: Record<GameDifficulty, string> = {
  EASY: "bg-[#e7f4ea] text-[#1f5132]",
  MEDIUM: "bg-[#fbf2d8] text-[#7c5d14]",
  HARD: "bg-[#fbe8e5] text-[#9a342a]",
};

function FamilyGameCover({ game, library }: { game: SavedGame; library: GameLibraryApi }) {
  const assetId = game.coverAssetIds[0] ?? null;
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!assetId) return;
    let alive = true;
    library
      .readUrl(game.versionId, assetId)
      .then((res) => {
        if (alive) setUrl(res.url);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [library, game.versionId, assetId]);

  if (url && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={game.name}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-contain p-2 transition group-hover:scale-105"
      />
    );
  }
  return (
    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-paper/90 text-leaf shadow-sm">
      <GameSymbol type={game.gameType} />
    </span>
  );
}

/**
 * Mục — Tạo trò chơi riêng cho trẻ (Kho trò chơi gia đình):
 * - Phụ huynh tự tạo trò chơi không dùng AI, lưu hành nội bộ trong gia đình.
 * - Không tính vào điểm chỉ số (CDP) hay thích ứng (ADAPT-1).
 * - Có lịch sử chơi riêng ngay bên dưới (giống bảng lịch sử ở mục Kết quả).
 */
export function GuardianFamilyGamesTab({
  child,
  family,
  library,
  generationApi,
  activities,
  onActivitiesChanged,
  onUnauthorized,
}: {
  child: FamilyChild;
  family: FamilyApi;
  library: GameLibraryApi;
  generationApi: GameGenerationApi;
  activities: FamilyActivity[];
  onActivitiesChanged: () => void;
  onUnauthorized: () => void;
}) {
  const router = useRouter();
  const groups = useResource((signal) => library.ageGroups(signal), "guardian-family-age-groups");
  const months = ageInMonths(child.dob, vietnamDate(new Date()));
  const group: AgeGroup | undefined = groups.data?.find((entry) => ageGroupAccepts(entry, months));

  const [creating, setCreating] = useState(false);
  const [gamesPage, setGamesPage] = useState(1);
  const [historyPage, setHistoryPage] = useState(1);
  const [launchingId, setLaunchingId] = useState<string | null>(null);
  const [archivingId, setArchivingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const familyGames = useResource(
    (signal) =>
      library.list(
        guardianCatalogParams({
          ageGroupId: group?.ageGroupId,
          scope: "FAMILY",
          page: gamesPage,
          pageSize: GUARDIAN_CATALOG_PAGE_SIZE,
        }),
        signal,
      ),
    `guardian-family-games:${group?.ageGroupId ?? "all"}:${gamesPage}`,
  );

  const familyHistory = useResource(
    (signal) => family.playHistory(child.childId, historyPage, signal, "FAMILY"),
    `guardian-family-history:${child.childId}:${historyPage}`,
  );

  const openByVersion = new Map<string, string>();
  for (const act of activities) {
    if (act.state !== "OPEN") continue;
    for (const g of act.games) {
      if (!openByVersion.has(g.versionId)) openByVersion.set(g.versionId, act.assignmentId);
    }
  }

  async function playNow(game: SavedGame) {
    if (launchingId) return;
    setError("");
    const existingAssignmentId = openByVersion.get(game.versionId);
    if (existingAssignmentId) {
      router.push(`/child/games/${game.versionId}?assignmentId=${existingAssignmentId}`);
      return;
    }
    setLaunchingId(game.versionId);
    try {
      const created = await family.createActivity(child.childId, {
        title: game.name,
        versionIds: [game.versionId],
        dueAt: null,
      });
      onActivitiesChanged();
      router.push(`/child/games/${game.versionId}?assignmentId=${created.assignmentId}`);
    } catch (failure) {
      setError(classroomError(failure));
      setLaunchingId(null);
    }
  }

  async function archiveGame(game: SavedGame) {
    if (archivingId) return;
    if (!window.confirm(`Ẩn trò “${game.name}” khỏi kho gia đình?`)) return;
    setArchivingId(game.versionId);
    setError("");
    try {
      await library.status(game.versionId, "ARCHIVED");
      if ((familyGames.data?.items.length ?? 0) <= 1 && gamesPage > 1) {
        setGamesPage((prev) => Math.max(1, prev - 1));
      } else {
        familyGames.reload();
      }
    } catch (failure) {
      setError(classroomError(failure));
    } finally {
      setArchivingId(null);
    }
  }

  if (creating) {
    return (
      <GameCreator
        api={generationApi}
        libraryApi={library}
        onUnauthorized={onUnauthorized}
        familyMode
        defaultAgeGroupId={group?.ageGroupId}
        onCancel={() => setCreating(false)}
        onSaved={() => {
          if (gamesPage !== 1) {
            setGamesPage(1);
          } else {
            familyGames.reload();
          }
          setCreating(false);
        }}
      />
    );
  }

  const items = familyGames.data?.items ?? [];

  return (
    <div className="space-y-6">
      {/* Compact action bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-cream/40 px-4 py-3">
        <span className="text-xs font-medium text-ink-soft">
          Kho riêng gia đình · Không tính điểm chỉ số
        </span>
        <button
          type="button"
          onClick={() => setCreating(true)}
          className="rounded-full bg-leaf px-4 py-2 text-xs font-bold text-paper transition hover:opacity-90"
        >
          + Tạo trò chơi mới
        </button>
      </div>

      {error && <ErrorBanner message={error} />}
      {familyGames.error && <ErrorBanner message={familyGames.error} onRetry={familyGames.reload} />}

      {familyGames.loading && !familyGames.data && (
        <p role="status" className="text-sm text-ink-soft">Đang tải…</p>
      )}

      {familyGames.data && items.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line bg-paper p-8 text-center">
          <p className="text-sm font-semibold text-ink">Chưa có trò chơi riêng nào</p>
          <button
            type="button"
            onClick={() => setCreating(true)}
            className="mt-3 rounded-full bg-leaf px-4 py-2 text-xs font-bold text-paper"
          >
            + Tạo trò đầu tiên
          </button>
        </div>
      )}

      {items.length > 0 && (
        <>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {items.map((game) => {
              const isBusy = launchingId === game.versionId;
              return (
                <li
                  key={game.versionId}
                  className="group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-paper transition hover:border-leaf hover:shadow-sm"
                >
                  <button
                    type="button"
                    disabled={launchingId !== null}
                    onClick={() => void playNow(game)}
                    className="flex flex-1 flex-col text-left disabled:opacity-60"
                  >
                    <div className="relative flex aspect-[16/10] w-full items-center justify-center bg-cream/70">
                      <FamilyGameCover game={game} library={library} />
                      <span
                        className={`absolute right-2 top-2 rounded-full px-2 py-0.5 text-[11px] font-semibold ${DIFFICULTY_STYLES[game.difficulty]}`}
                      >
                        {difficultyLabels[game.difficulty]}
                      </span>
                    </div>
                    <div className="flex flex-1 flex-col justify-between gap-2 p-3">
                      <div>
                        <p className="line-clamp-2 text-sm font-semibold leading-snug text-ink">
                          {game.description || game.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-ink-soft">
                          {gameTypeLabels[game.gameType]}
                        </p>
                      </div>
                      <span className="inline-flex items-center justify-center rounded-xl bg-leaf-soft px-3 py-1.5 text-xs font-bold text-leaf transition group-hover:bg-leaf group-hover:text-paper">
                        {isBusy ? "Đang mở…" : "Chơi ngay ▶"}
                      </span>
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label={`Ẩn ${game.name}`}
                    disabled={archivingId === game.versionId}
                    onClick={() => void archiveGame(game)}
                    className="absolute left-2 top-2 rounded-full bg-paper/90 px-2 py-0.5 text-[11px] font-medium text-ink-soft shadow-sm hover:text-berry disabled:opacity-40"
                  >
                    Ẩn
                  </button>
                </li>
              );
            })}
          </ul>
          {familyGames.data && (
            <CatalogPagination
              page={gamesPage}
              totalPages={familyGames.data.pagination.totalPages}
              total={familyGames.data.pagination.total}
              loading={familyGames.loading}
              onPage={setGamesPage}
            />
          )}
        </>
      )}

      {/* Family game play history (same collapsible log as Results tab) */}
      <section className="space-y-3" aria-label="Lịch sử chơi kho gia đình">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-ink">Lịch sử chơi</h3>
          <span className="text-xs text-ink-soft">Bấm vào từng lượt để xem chi tiết</span>
        </div>
        {familyHistory.error && (
          <ErrorBanner message={familyHistory.error} onRetry={familyHistory.reload} />
        )}
        {familyHistory.loading && !familyHistory.data && (
          <p role="status" className="text-sm text-ink-soft">Đang tải…</p>
        )}
        {familyHistory.data && (
          <GuardianPlayLogList
            data={familyHistory.data}
            loading={familyHistory.loading}
            page={historyPage}
            onPage={setHistoryPage}
            emptyText="Chưa có lượt chơi nào trong kho gia đình."
          />
        )}
      </section>
    </div>
  );
}
