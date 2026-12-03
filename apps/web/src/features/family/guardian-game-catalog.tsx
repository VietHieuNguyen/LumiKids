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
import { GameSymbol } from "../game-runtime/components/game-symbol";
import type { FamilyApi } from "./api";
import {
  CatalogPagination,
  GAME_CATEGORY_BY_TYPE,
  GUARDIAN_CATALOG_PAGE_SIZE,
  GUARDIAN_GAME_CATEGORIES,
  guardianCatalogParams,
} from "./guardian-catalog-pagination";

const DIFFICULTY_STYLES: Record<GameDifficulty, { label: string; className: string }> = {
  EASY: { label: "Dễ", className: "bg-[#dff3e4] text-[#185c34]" },
  MEDIUM: { label: "Vừa", className: "bg-[#fef0c7] text-[#8a5a00]" },
  HARD: { label: "Khó", className: "bg-[#fde2df] text-[#a32c22]" },
};

const FILTER_OPTIONS: { value: "" | GameDifficulty; label: string }[] = [
  { value: "", label: "Tất cả" },
  { value: "EASY", label: "Dễ" },
  { value: "MEDIUM", label: "Vừa" },
  { value: "HARD", label: "Khó" },
];

function GameCover({
  game,
  library,
  accent,
}: {
  game: SavedGame;
  library: GameLibraryApi;
  accent: string;
}) {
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
        className="h-full w-full object-contain p-2.5 transition duration-200 group-hover:scale-105"
      />
    );
  }
  return (
    <span
      className="grid h-12 w-12 place-items-center rounded-2xl bg-white/90 shadow-sm"
      style={{ color: accent }}
    >
      <GameSymbol type={game.gameType} />
    </span>
  );
}

/**
 * Kho trò chơi cho phụ huynh:
 * - Chia trò chơi theo loại với bảng màu tươi sáng, trực quan, ít chữ.
 * - Bài giáo viên giao hiển thị gọn (bài đã hoàn thành 100% tự thu gọn 1 dòng).
 * - Bấm 1 chạm để mở cho con chơi ngay.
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
  const [expandedDoneIds, setExpandedDoneIds] = useState<Record<string, boolean>>({});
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

  // Separate teacher assignments from guardian picks.
  const teacherAssignments = activities.filter((a) => a.source === "TEACHER" && a.state === "OPEN");
  const openAssignments = activities.filter((a) => a.source !== "TEACHER" && a.state === "OPEN");
  const openByVersion = new Map<string, string>();
  for (const act of [...teacherAssignments, ...openAssignments]) {
    for (const g of act.games) {
      if (!openByVersion.has(g.versionId)) openByVersion.set(g.versionId, act.assignmentId);
    }
  }

  const visibleGames = games.data?.items ?? [];
  const pagination = games.data?.pagination;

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

  return (
    <div className="space-y-4">
      {needsCode && onOpenCode && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#f2d488] bg-[#fef7e0] px-4 py-2.5 text-xs font-medium text-[#7a5400]">
          <span>Cấp mã để lưu kết quả chơi của con.</span>
          <button
            type="button"
            onClick={onOpenCode}
            className="rounded-full bg-[#c9870a] px-3 py-1 font-bold text-white"
          >
            Cấp mã
          </button>
        </div>
      )}

      {/* Teacher assignments — warm accent; 100%-completed ones collapse to 1 compact line */}
      {teacherAssignments.length > 0 && (
        <section aria-label="Bài giáo viên giao" className="guardian-assigned-card space-y-2.5">
          <div className="flex items-center gap-2">
            <span
              aria-hidden="true"
              className="inline-block h-2.5 w-2.5 rounded-full bg-[#e09218]"
            />
            <h2 className="text-sm font-bold text-ink">
              Bài cô giao ({teacherAssignments.length})
            </h2>
          </div>
          <ul className="space-y-2">
            {teacherAssignments.map((act) => {
              const highlighted = highlightAssignmentId === act.assignmentId;
              const completedCount = act.games.filter((g) => g.completed).length;
              const allDone = act.games.length > 0 && completedCount === act.games.length;
              const expanded = !allDone || highlighted || Boolean(expandedDoneIds[act.assignmentId]);
              return (
                <li
                  key={act.assignmentId}
                  className={`guardian-assigned-item ${highlighted ? "is-highlighted" : ""}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      {allDone && (
                        <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#dff3e4] text-[11px] font-bold text-[#185c34]">
                          ✓
                        </span>
                      )}
                      <p className="truncate text-sm font-bold text-ink">{act.title}</p>
                      <span className="shrink-0 rounded-full bg-[#f4f6f1] px-2 py-0.5 text-[11px] font-semibold text-ink-soft">
                        {completedCount}/{act.games.length}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      {act.dueAt && !allDone && (
                        <span className="text-[11px] font-medium text-[#9a6300]">
                          Hạn {formatDateTime(act.dueAt)}
                        </span>
                      )}
                      {allDone && (
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedDoneIds((prev) => ({
                              ...prev,
                              [act.assignmentId]: !expanded,
                            }))
                          }
                          className="text-xs font-semibold text-leaf hover:underline"
                        >
                          {expanded ? "Thu gọn" : "Xem"}
                        </button>
                      )}
                    </div>
                  </div>
                  {expanded && (
                    <div className="mt-2.5 flex flex-wrap gap-2">
                      {act.games.map((g) => (
                        <button
                          key={g.versionId}
                          type="button"
                          disabled={!g.available}
                          onClick={() =>
                            router.push(`/child/games/${g.versionId}?assignmentId=${act.assignmentId}`)
                          }
                          className={`inline-flex min-h-9 items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                            g.completed
                              ? "border border-[#b8e4c9] bg-[#eef8f2] text-[#1c6f43] hover:bg-[#dff3e4]"
                              : "bg-[#2c7a4b] text-white hover:bg-[#23653d]"
                          }`}
                        >
                          <span>{g.completed ? "✓" : "▶"}</span>
                          <span>{g.name}</span>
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

      {/* Main colorful catalog frame */}
      <section aria-label="Kho trò chơi" className="guardian-catalog-frame space-y-4">
        {/* Category chips (11 game types with distinct pastel themes) */}
        <div
          className="flex flex-wrap items-center gap-2"
          role="group"
          aria-label="Lọc theo loại trò chơi"
        >
          <button
            type="button"
            aria-pressed={gameType === ""}
            onClick={() => {
              setGameType("");
              setPage(1);
            }}
            className="guardian-type-chip"
            style={
              gameType === ""
                ? { backgroundColor: "#20382b", borderColor: "#20382b", color: "#ffffff" }
                : { backgroundColor: "#ffffff", borderColor: "#dfe2d9", color: "#20382b" }
            }
          >
            Tất cả
          </button>
          {GUARDIAN_GAME_CATEGORIES.map((cat) => {
            const active = gameType === cat.type;
            return (
              <button
                key={cat.type}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setGameType(active ? "" : cat.type);
                  setPage(1);
                }}
                className="guardian-type-chip"
                style={
                  active
                    ? { backgroundColor: cat.accent, borderColor: cat.accent, color: "#ffffff" }
                    : { backgroundColor: cat.bg, borderColor: cat.border, color: cat.accent }
                }
              >
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: active ? "#ffffff" : cat.dot }}
                />
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Compact difficulty + search bar */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-line/70 pt-3">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Độ khó">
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
                  className={`min-h-8 rounded-full border px-3 text-xs font-semibold transition ${
                    active
                      ? "border-leaf bg-leaf text-paper"
                      : "border-line bg-paper text-ink hover:border-leaf/50"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
          <div className="flex w-full items-center gap-2 sm:w-auto">
            {pagination && (
              <span className="shrink-0 text-xs font-semibold tabular-nums text-ink-soft">
                {pagination.total} trò
              </span>
            )}
            <input
              type="search"
              aria-label="Tìm trò chơi"
              placeholder="Tìm…"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              className="asset-input min-h-9 w-full py-1.5 text-xs sm:w-48"
            />
          </div>
        </div>

        {openAssignments.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-ink-soft">Đang mở:</span>
            {openAssignments.map((act) => (
              <span
                key={act.assignmentId}
                className="inline-flex items-center gap-1.5 rounded-full border border-leaf/30 bg-white px-2.5 py-0.5 text-xs font-medium text-ink"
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
          <p className="rounded-2xl bg-[#fef6dc] p-4 text-sm text-[#8a5a00]">
            Chưa có trò chơi cho độ tuổi này.
          </p>
        )}

        {((groups.loading && !groups.data) || (group && games.loading && !games.data)) && (
          <p role="status" className="py-6 text-center text-sm text-ink-soft">
            Đang tải…
          </p>
        )}

        {group && games.data && visibleGames.length === 0 && (
          <p className="rounded-2xl border border-dashed border-line bg-white/70 p-6 text-center text-sm text-ink-soft">
            Không có trò chơi phù hợp.
          </p>
        )}

        {visibleGames.length > 0 && (
          <>
            <ul className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">
              {visibleGames.map((game) => {
                const isOpen = openByVersion.has(game.versionId);
                const isBusy = launchingId === game.versionId;
                const theme = GAME_CATEGORY_BY_TYPE[game.gameType];
                const diff = DIFFICULTY_STYLES[game.difficulty];
                return (
                  <li key={game.versionId}>
                    <button
                      type="button"
                      disabled={launchingId !== null}
                      onClick={() => void playNow(game)}
                      className="guardian-game-card group disabled:opacity-60"
                      style={{ borderColor: theme.border }}
                    >
                      <div
                        className="relative flex aspect-[16/10] w-full items-center justify-center"
                        style={{ backgroundColor: theme.bg }}
                      >
                        <GameCover game={game} library={library} accent={theme.accent} />
                        <span
                          className={`absolute right-2 top-2 rounded-full px-2 py-0.5 text-[11px] font-bold ${diff.className}`}
                        >
                          {diff.label}
                        </span>
                        {isOpen && (
                          <span className="absolute left-2 top-2 rounded-full bg-[#20382b] px-2 py-0.5 text-[10px] font-bold text-white">
                            Đang mở
                          </span>
                        )}
                      </div>
                      <div className="flex flex-1 flex-col justify-between gap-2.5 p-3">
                        <div className="space-y-1">
                          <p className="line-clamp-2 text-sm font-bold leading-snug text-ink">
                            {game.name}
                          </p>
                          {!gameType && (
                            <span
                              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
                              style={{ backgroundColor: theme.bg, color: theme.accent }}
                            >
                              <span
                                aria-hidden="true"
                                className="h-1.5 w-1.5 rounded-full"
                                style={{ backgroundColor: theme.dot }}
                              />
                              {theme.label}
                            </span>
                          )}
                        </div>
                        <span
                          className="guardian-game-play"
                          style={{ backgroundColor: theme.bg, color: theme.accent }}
                        >
                          {isBusy ? "Đang mở…" : "▶ Chơi"}
                        </span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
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
