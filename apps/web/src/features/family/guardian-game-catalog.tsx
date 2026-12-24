"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ageGroupAccepts, ageInMonths, vietnamDate } from "@lumikids/shared";
import type {
  AgeGroup,
  FamilyActivity,
  FamilyChild,
  GameDifficulty,
  GameType,
  SavedGame,
} from "@lumikids/shared";
import { classroomError } from "../classrooms/api";
import { ErrorBanner } from "../classrooms/classroom-shell";
import { formatDateTime } from "../classrooms/format";
import { useResource } from "../classrooms/use-resource";
import type { GameLibraryApi } from "../game-library/api";
import { ColorBoardCover } from "../game-library/color-board-cover";
import { GameSymbol } from "../game-runtime/components/game-symbol";
import type { FamilyApi } from "./api";
import {
  CatalogPagination,
  GAME_TONE_STYLES,
  GUARDIAN_CATALOG_PAGE_SIZE,
  GUARDIAN_GAME_GROUPS,
  groupGamesByType,
  guardianCatalogParams,
} from "./guardian-catalog-pagination";

export const DIFFICULTY_STYLES: Record<GameDifficulty, { label: string; className: string }> = {
  EASY: { label: "Dễ", className: "bg-[#e7f4ea] text-[#1f5132]" },
  MEDIUM: { label: "Vừa", className: "bg-[#fbf2d8] text-[#7c5d14]" },
  HARD: { label: "Khó", className: "bg-[#fbe8e5] text-[#9a342a]" },
};

const FILTER_OPTIONS: { value: "" | GameDifficulty; label: string }[] = [
  { value: "", label: "Tất cả" },
  { value: "EASY", label: "Dễ" },
  { value: "MEDIUM", label: "Vừa" },
  { value: "HARD", label: "Khó" },
];

function GameCover({ game, library }: { game: SavedGame; library: GameLibraryApi }) {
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

  if (game.coverBoard) return <ColorBoardCover board={game.coverBoard} className="h-full p-2" />;
  if (url && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt={game.name}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-contain p-3 transition duration-200 group-hover:scale-105"
      />
    );
  }
  return (
    <span className="grid h-12 w-12 place-items-center rounded-xl bg-white text-leaf">
      <GameSymbol type={game.gameType} />
    </span>
  );
}

/**
 * Kho trò chơi cho phụ huynh:
 * - Bài cô giao thu gọn mặc định, bấm "Xem" để mở danh sách trò bên dưới.
 * - Thanh lọc 1 dòng gọn gàng (Loại trò chơi · Độ khó · Tìm kiếm).
 * - Trò chơi được chia theo từng nhóm loại rõ ràng, ít chữ, dễ nhìn.
 */
export function GuardianGameCatalog({
  child,
  family,
  library,
  activities,
  highlightAssignmentId = null,
  onActivitiesChanged,
  onOpenCode,
}: {
  child: FamilyChild;
  family: FamilyApi;
  library: GameLibraryApi;
  activities: FamilyActivity[];
  highlightAssignmentId?: string | null;
  onActivitiesChanged: () => void;
  onOpenCode?: () => void;
}) {
  const router = useRouter();
  const groups = useResource((signal) => library.ageGroups(signal), "guardian-age-groups");
  const months = ageInMonths(child.dob, vietnamDate(new Date()));
  const group: AgeGroup | undefined = groups.data?.find((entry) => ageGroupAccepts(entry, months));

  const [gameType, setGameType] = useState<"" | GameType>("");
  const [difficulty, setDifficulty] = useState<"" | GameDifficulty>("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
  // All teacher assignments start collapsed; only open when user clicks "Xem" (or via ?assignment=...).
  const [expandedAssignments, setExpandedAssignments] = useState<Record<string, boolean>>(() =>
    highlightAssignmentId ? { [highlightAssignmentId]: true } : {},
  );
  const [launchingId, setLaunchingId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const games = useResource(
    group
      ? (signal) =>
          library.list(
            guardianCatalogParams({
              ageGroupId: group.ageGroupId,
              gameType,
              difficulty,
              search: debouncedSearch,
              page,
              pageSize: GUARDIAN_CATALOG_PAGE_SIZE,
            }),
            signal,
          )
      : null,
    `guardian-catalog:${group?.ageGroupId ?? ""}:${gameType}:${difficulty}:${debouncedSearch}:${page}`,
  );

  const teacherAssignments = activities.filter((a) => a.source === "TEACHER" && a.state === "OPEN");
  const openAssignments = activities.filter((a) => a.source !== "TEACHER" && a.state === "OPEN");
  const openByVersion = new Map<string, string>();
  for (const act of [...teacherAssignments, ...openAssignments]) {
    for (const g of act.games) {
      if (g.available && !openByVersion.has(g.versionId)) openByVersion.set(g.versionId, act.assignmentId);
    }
  }

  const visibleGames = games.data?.items ?? [];
  const pagination = games.data?.pagination;
  const shelves = groupGamesByType(visibleGames);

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

  async function cancelOpen(activity: FamilyActivity) {
    if (cancellingId) return;
    setCancellingId(activity.assignmentId);
    setError("");
    try {
      await family.cancelActivity(child.childId, activity.assignmentId);
      onActivitiesChanged();
    } catch (failure) {
      setError(classroomError(failure));
    } finally {
      setCancellingId(null);
    }
  }

  const needsCode = !child.currentClass && !child.loginCodeIssuedAt;

  function renderGameCard(game: SavedGame) {
    const isOpen = openByVersion.has(game.versionId);
    const isBusy = launchingId === game.versionId;
    const diff = DIFFICULTY_STYLES[game.difficulty];
    return (
      <li key={game.versionId}>
        <button
          type="button"
          disabled={launchingId !== null}
          onClick={() => void playNow(game)}
          className="guardian-game-card group disabled:opacity-60"
        >
          <div className="guardian-game-stage">
            <GameCover game={game} library={library} />
            <span
              className={`absolute right-2 top-2 rounded-md px-2.5 py-1 text-xs font-semibold ${diff.className}`}
            >
              {diff.label}
            </span>
            {isOpen && (
              <span className="absolute left-2 top-2 rounded-full bg-ink px-2 py-0.5 text-[10px] font-semibold text-white">
                Đang mở
              </span>
            )}
          </div>
          <div className="flex flex-1 flex-col justify-between gap-2.5 p-3">
            <p className="line-clamp-2 text-sm font-semibold leading-snug text-ink">{game.name}</p>
            <span className="guardian-game-play">{isBusy ? "Đang mở…" : "▶ Chơi"}</span>
          </div>
        </button>
      </li>
    );
  }

  return (
    <div className="space-y-4">
      {needsCode && onOpenCode && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#e6dec4] bg-[#fcfaf2] px-4 py-2.5 text-xs font-medium text-ink">
          <span>Cấp mã để lưu kết quả chơi của con.</span>
          <button
            type="button"
            onClick={onOpenCode}
            className="rounded-full bg-leaf px-3 py-1 font-semibold text-white"
          >
            Cấp mã
          </button>
        </div>
      )}

      {activities.filter(a=>a.state==="UPCOMING").map(a=><section key={a.assignmentId} className={"guardian-assigned-card p-4 "+(highlightAssignmentId===a.assignmentId?"ring-2 ring-leaf":"")}>
        <strong>{a.title}</strong> · Sắp mở vào {new Date(a.opensAt).toLocaleString("vi-VN")}
        <p>{a.games.map(g=>g.name).join(" · ")}</p>
      </section>)}
      {/* Teacher assignments — all collapsed by default; click row or "Xem" to expand */}
      {teacherAssignments.length > 0 && (
        <section aria-label="Bài giáo viên giao" className="guardian-assigned-card space-y-2">
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[#c4841d]" />
            <h2 className="text-sm font-bold text-ink">
              Bài cô giao ({teacherAssignments.length})
            </h2>
          </div>
          <ul className="space-y-1.5">
            {teacherAssignments.map((act) => {
              const highlighted = highlightAssignmentId === act.assignmentId;
              const completedCount = act.games.filter((g) => g.completed).length;
              const allDone = act.games.length > 0 && completedCount === act.games.length;
              const expanded = Boolean(expandedAssignments[act.assignmentId]);
              return (
                <li
                  key={act.assignmentId}
                  className={`guardian-assigned-item ${highlighted ? "is-highlighted" : ""}`}
                >
                  <button
                    type="button"
                    aria-expanded={expanded}
                    onClick={() =>
                      setExpandedAssignments((prev) => ({
                        ...prev,
                        [act.assignmentId]: !expanded,
                      }))
                    }
                    className="flex w-full flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-left transition hover:bg-cream/60"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span
                        aria-hidden="true"
                        className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                          allDone
                            ? "bg-[#e7f4ea] text-[#1f5132]"
                            : "bg-[#faf2df] text-[#91600c]"
                        }`}
                      >
                        {allDone ? "✓" : "•"}
                      </span>
                      <span className="truncate text-sm font-semibold text-ink">{act.title}</span>
                      <span className="shrink-0 rounded-full bg-cream px-2 py-0.5 text-[11px] font-semibold tabular-nums text-ink-soft">
                        {completedCount}/{act.games.length}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      {act.dueAt && !allDone && (
                        <span className="text-[11px] text-ink-soft">
                          Hạn {formatDateTime(act.dueAt)}
                        </span>
                      )}
                      <span className="text-xs font-semibold text-leaf">
                        {expanded ? "Ẩn ▴" : "Xem ▾"}
                      </span>
                    </div>
                  </button>
                  {expanded && (
                    <div className="flex flex-wrap gap-2 border-t border-[#f0ece0] bg-[#fdfcf8] px-3.5 py-3">
                      {act.games.map((g) => (
                        <button
                          key={g.versionId}
                          type="button"
                          disabled={!g.available}
                          onClick={() =>
                            router.push(`/child/games/${g.versionId}?assignmentId=${act.assignmentId}`)
                          }
                          className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                            g.completed
                              ? "border border-[#cfe2d3] bg-[#edf6ef] text-[#245433] hover:bg-[#e1f0e4]"
                              : "bg-leaf text-white hover:opacity-90"
                          }`}
                        >
                          <span>{g.completed ? "✓" : "▶"}</span>
                          <span>{g.name}{g.remainingPlays!=null&&` · Còn ${g.remainingPlays} lượt`}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Clean, calm, shelf-organized Game Catalog */}
      <section aria-label="Kho trò chơi" className="guardian-catalog-frame space-y-5">
        {/* Single-row toolbar: Category dropdown + Difficulty pills + Search */}
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Loại trò chơi"
              value={gameType}
              onChange={(event) => {
                setGameType(event.target.value as "" | GameType);
                setPage(1);
              }}
              className="asset-input min-h-9 w-auto py-1.5 pr-8 text-xs font-semibold"
            >
              <option value="">Tất cả loại</option>
              {GUARDIAN_GAME_GROUPS.map((grp) => (
                <optgroup key={grp.label} label={grp.label}>
                  {grp.items.map((item) => (
                    <option key={item.type} value={item.type}>
                      {item.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>

            <div
              className="inline-flex items-center gap-1 rounded-full border border-line bg-cream/60 p-1"
              role="group"
              aria-label="Độ khó"
            >
              {FILTER_OPTIONS.map((opt) => {
                const active = difficulty === opt.value;
                return (
                  <button
                    key={opt.label}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setDifficulty(opt.value);
                      setPage(1);
                    }}
                    className={`min-h-7 rounded-full px-3 text-xs font-semibold transition ${
                      active
                        ? "bg-leaf text-white"
                        : "text-ink-soft hover:bg-white hover:text-ink"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex w-full items-center gap-2 sm:w-auto">
            {pagination && (
              <span className="shrink-0 text-xs font-medium tabular-nums text-ink-soft">
                {pagination.total} trò
              </span>
            )}
            <input
              type="search"
              aria-label="Tìm trò chơi"
              placeholder="Tìm trò chơi…"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              className="asset-input min-h-9 w-full py-1.5 text-xs sm:w-52"
            />
          </div>
        </div>

        {openAssignments.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-ink-soft">Đang mở:</span>
            {openAssignments.map((act) => (
              <span
                key={act.assignmentId}
                className="inline-flex items-center gap-1.5 rounded-full border border-line bg-cream/50 px-2.5 py-0.5 text-xs font-medium text-ink"
              >
                <span>{act.title}</span>
                <button
                  type="button"
                  aria-label={`Hủy ${act.title}`}
                  disabled={cancellingId === act.assignmentId}
                  onClick={() => void cancelOpen(act)}
                  className="text-ink-soft hover:text-berry disabled:opacity-40"
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
        )}

        {error && <ErrorBanner message={error} />}
        {groups.error && <ErrorBanner message={groups.error} onRetry={groups.reload} />}
        {games.error && <ErrorBanner message={games.error} onRetry={games.reload} />}

        {groups.data && !group && (
          <p className="rounded-xl bg-[#fcfaf2] p-4 text-sm text-[#805309]">
            Chưa có trò chơi cho độ tuổi này.
          </p>
        )}

        {((groups.loading && !groups.data) || (group && games.loading && !games.data)) && (
          <p role="status" className="py-8 text-center text-sm text-ink-soft">
            Đang tải…
          </p>
        )}

        {group && games.data && visibleGames.length === 0 && (
          <p className="rounded-xl border border-dashed border-line bg-cream/30 p-8 text-center text-sm text-ink-soft">
            Không có trò chơi phù hợp.
          </p>
        )}

        {visibleGames.length > 0 && (
          <>
            {gameType ? (
              <ul className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
                {visibleGames.map((game) => renderGameCard(game))}
              </ul>
            ) : (
              <div className="space-y-6">
                {shelves.map((shelf) => {
                  const tone = GAME_TONE_STYLES[shelf.meta.tone];
                  return (
                    <div key={shelf.type} className="space-y-3">
                      <div className="flex items-center justify-between gap-2 border-b border-line/70 pb-2">
                        <div className="flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: tone.dot }}
                          />
                          <h3 className="text-sm font-bold text-ink">{shelf.meta.label}</h3>
                          <span
                            className="rounded-md px-2.5 py-1 text-xs font-semibold tabular-nums"
                            style={{ backgroundColor: tone.badgeBg, color: tone.badgeText }}
                          >
                            {shelf.games.length}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setGameType(shelf.type);
                            setPage(1);
                          }}
                          className="text-xs font-semibold text-leaf hover:underline"
                        >
                          Xem tất cả →
                        </button>
                      </div>
                      <ul className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
                        {shelf.games.map((game) => renderGameCard(game))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            )}

            {pagination && (
              <CatalogPagination
                page={page}
                totalPages={pagination.totalPages}
                total={pagination.total}
                loading={games.loading}
                onPage={setPage}
              />
            )}
          </>
        )}
      </section>
    </div>
  );
}
