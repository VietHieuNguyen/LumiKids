"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ageGroupAccepts, ageInMonths, vietnamDate } from "@lumikids/shared";
import type { AgeGroup, FamilyActivity, FamilyChild, GameDifficulty, SavedGame } from "@lumikids/shared";
import { classroomError } from "../classrooms/api";
import { ErrorBanner } from "../classrooms/classroom-shell";
import { formatDateTime } from "../classrooms/format";
import { useResource } from "../classrooms/use-resource";
import type { GameLibraryApi } from "../game-library/api";
import { difficultyLabels, gameTypeLabels } from "../game-library/labels";
import { GameSymbol } from "../game-runtime/components/game-symbol";
import type { FamilyApi } from "./api";
import {
  CatalogPagination,
  GUARDIAN_CATALOG_PAGE_SIZE,
  guardianCatalogParams,
} from "./guardian-catalog-pagination";

const DIFFICULTY_STYLES: Record<GameDifficulty, string> = {
  EASY: "bg-[#e7f4ea] text-[#1f5132]",
  MEDIUM: "bg-[#fbf2d8] text-[#7c5d14]",
  HARD: "bg-[#fbe8e5] text-[#9a342a]",
};

const FILTER_OPTIONS: { value: "" | GameDifficulty; label: string }[] = [
  { value: "", label: "Tất cả" },
  { value: "EASY", label: "Dễ" },
  { value: "MEDIUM", label: "Trung bình" },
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
 * Mục 1 — Kho trò chơi cho phụ huynh:
 * Lưới thẻ trực quan có ảnh đại diện + nhãn độ khó. Bấm 1 chạm để mở cho con chơi ngay
 * (tự ghi ActivityAssignment GUARDIAN theo đúng spec rồi chuyển sang góc chơi của con).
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

  const [difficulty, setDifficulty] = useState<"" | GameDifficulty>("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);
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
              difficulty,
              search: debouncedSearch,
              page,
              pageSize: GUARDIAN_CATALOG_PAGE_SIZE,
            }),
            signal,
          )
      : null,
    `guardian-catalog:${group?.ageGroupId ?? ""}:${difficulty}:${debouncedSearch}:${page}`,
  );

  // Map versionId -> currently OPEN assignmentId so 1-click opens straight into the existing pick.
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
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-sun-soft/70 px-4 py-2.5 text-xs text-ink">
          <span>Cấp mã đăng nhập cho con để lưu kết quả mỗi khi chơi.</span>
          <button type="button" onClick={onOpenCode} className="rounded-full bg-leaf px-3 py-1 font-semibold text-paper">
            Cấp mã ngay
          </button>
        </div>
      )}

      {teacherAssignments.length > 0 && (
        <section
          aria-label="Bài giáo viên giao"
          className="space-y-2.5 rounded-2xl border border-leaf/35 bg-leaf-soft/25 p-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-ink">
              Bài giáo viên giao ({teacherAssignments.length})
            </h2>
            <span className="text-xs text-ink-soft">Bấm vào trò chơi để cho con luyện tập ngay</span>
          </div>
          <ul className="space-y-2.5">
            {teacherAssignments.map((act) => {
              const highlighted = highlightAssignmentId === act.assignmentId;
              return (
                <li
                  key={act.assignmentId}
                  className={`rounded-xl border bg-paper p-3 transition ${
                    highlighted ? "border-leaf ring-2 ring-leaf/35" : "border-line"
                  }`}
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-sm font-bold text-ink">{act.title}</p>
                    <span className="text-xs text-ink-soft">
                      {[act.teacherName, act.className].filter(Boolean).join(" · ")}
                      {act.dueAt ? ` · Hạn ${formatDateTime(act.dueAt)}` : ""}
                    </span>
                  </div>
                  {act.note && <p className="mt-1 text-xs text-ink-soft">{act.note}</p>}
                  <div className="mt-2.5 flex flex-wrap gap-2">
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
                            ? "border border-leaf/30 bg-leaf-soft/60 text-leaf hover:bg-leaf-soft"
                            : "bg-leaf text-paper hover:opacity-90"
                        }`}
                      >
                        <span>{g.completed ? "✓" : "▶"}</span>
                        <span>{g.name}</span>
                      </button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {openAssignments.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-line bg-cream/40 px-3.5 py-2.5">
          <span className="mr-1 text-xs font-semibold text-ink-soft">Đang mở ({openAssignments.length}):</span>
          {openAssignments.map((act) => (
            <span
              key={act.assignmentId}
              className="inline-flex items-center gap-1.5 rounded-full border border-leaf/30 bg-paper px-2.5 py-1 text-xs font-medium text-ink"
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

      {/* Compact filter bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Lọc theo độ khó">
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
                className={`min-h-9 rounded-full border px-3.5 text-xs font-semibold transition ${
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
            <span className="shrink-0 text-xs tabular-nums text-ink-soft">
              {pagination.total} trò chơi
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
            className="asset-input min-h-9 w-full py-1.5 text-xs sm:w-56"
          />
        </div>
      </div>

      {error && <ErrorBanner message={error} />}
      {groups.error && <ErrorBanner message={groups.error} onRetry={groups.reload} />}
      {games.error && <ErrorBanner message={games.error} onRetry={games.reload} />}

      {groups.data && !group && (
        <p className="rounded-2xl bg-sun-soft p-4 text-sm text-[#8a5a00]">
          Độ tuổi của con chưa có trò chơi phù hợp trong kho.
        </p>
      )}

      {((groups.loading && !groups.data) || (group && games.loading && !games.data)) && (
        <p role="status" className="text-sm text-ink-soft">Đang tải kho trò chơi…</p>
      )}

      {group && games.data && visibleGames.length === 0 && (
        <p className="rounded-2xl border border-dashed border-line bg-cream/40 p-6 text-center text-sm text-ink-soft">
          Chưa có trò chơi phù hợp.
        </p>
      )}

      {visibleGames.length > 0 && (
        <>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {visibleGames.map((game) => {
              const isOpen = openByVersion.has(game.versionId);
              const isBusy = launchingId === game.versionId;
              return (
                <li key={game.versionId}>
                  <button
                    type="button"
                    disabled={launchingId !== null}
                    onClick={() => void playNow(game)}
                    className="group flex h-full w-full flex-col overflow-hidden rounded-2xl border border-line bg-paper text-left transition hover:border-leaf hover:shadow-sm disabled:opacity-60"
                  >
                    <div className="relative flex aspect-[16/10] w-full items-center justify-center bg-cream/70">
                      <GameCover game={game} library={library} />
                      <span
                        className={`absolute right-2 top-2 rounded-full px-2 py-0.5 text-[11px] font-semibold ${DIFFICULTY_STYLES[game.difficulty]}`}
                      >
                        {difficultyLabels[game.difficulty]}
                      </span>
                      {isOpen && (
                        <span className="absolute left-2 top-2 rounded-full bg-leaf px-2 py-0.5 text-[10px] font-bold text-paper">
                          Đang mở
                        </span>
                      )}
                    </div>
                    <div className="flex flex-1 flex-col justify-between gap-2 p-3">
                      <div>
                        <p className="line-clamp-2 text-sm font-semibold leading-snug text-ink">
                          {game.name}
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
    </div>
  );
}
