"use client";
/* eslint-disable @next/next/no-img-element -- Private, short-lived API URLs are loaded directly. */
import Link from "next/link";
import { useEffect, useState } from "react";
import type { AgeGroup, GameDifficulty, GameLibraryPage, SavedGame, Skill } from "@lumikids/shared";
import { StaffPage } from "@/components/staff-shell";
import { Notice } from "../classrooms/classroom-shell";
import { Pagination } from "../admin/data-table";
import { LibraryIcon as Icon } from "./library-icon";
import { GameLibraryApi, libraryError } from "./api";
import { ColorBoardCover } from "./color-board-cover";
import { useLibrarySession } from "./use-library-session";
import { difficultyLabels, gameTypeLabels } from "./labels";
export { difficultyLabels, gameTypeLabels };

const DIFFICULTY_PILLS: Record<GameDifficulty, { label: string; className: string }> = {
  EASY: { label: "Dễ", className: "bg-[#e7f4ea] text-[#1f5132]" },
  MEDIUM: { label: "Vừa", className: "bg-[#fbf2d8] text-[#7c5d14]" },
  HARD: { label: "Khó", className: "bg-[#fbe8e5] text-[#9a342a]" },
};

/** Consecutive versions of one activity, in the order the API returns them. */
function groupByActivity(items: SavedGame[]) {
  const groups: { activityId: string; activityName: string; criterionCode: string; items: SavedGame[] }[] = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    if (last && last.activityId === item.activityId) last.items.push(item);
    else
      groups.push({
        activityId: item.activityId,
        activityName: item.activityName,
        criterionCode: item.criterions[0]?.criterionCode ?? "",
        items: [item],
      });
  }
  return groups;
}

function Cover({ api, game }: { api: GameLibraryApi; game: SavedGame }) {
  const [images, setImages] = useState<{ id: string; url: string }[]>([]);
  useEffect(() => {
    let current = true;
    void Promise.allSettled(
      game.coverAssetIds.slice(0, 3).map(async (id) => ({
        id,
        url: (await api.readUrl(game.versionId, id)).url,
      })),
    ).then((results) => {
      if (current)
        setImages(
          results.flatMap((result) =>
            result.status === "fulfilled" ? [result.value] : [],
          ),
        );
    });
    return () => {
      current = false;
    };
  }, [api, game]);

  return (
    <div
      className="relative flex h-32 items-center justify-center gap-2 overflow-hidden border-b border-line/70 bg-[#f6f8f3] px-4"
      aria-hidden="true"
    >
      {game.coverBoard ? (
        <ColorBoardCover board={game.coverBoard} className="h-28 transition duration-200 group-hover:scale-105" />
      ) : images.length ? (
        images.map((image) => (
          <div
            className="flex h-20 min-w-0 max-w-24 flex-1 items-center justify-center rounded-xl border border-line/60 bg-white p-1.5"
            key={image.id}
          >
            <img
              src={image.url}
              alt=""
              loading="lazy"
              referrerPolicy="no-referrer"
              className="h-full w-full object-contain transition duration-200 group-hover:scale-105"
              onError={() => setImages((current) => current.filter((item) => item.id !== image.id))}
            />
          </div>
        ))
      ) : (
        <span className="grid h-14 w-14 place-items-center rounded-xl bg-white text-leaf">
          <Icon name={game.gameType} className="h-7 w-7" />
        </span>
      )}
    </div>
  );
}

const initialFilters = {
  search: "",
  gameType: "",
  difficulty: "",
  ageGroupId: "",
  skillCode: "",
  criterionCode: "",
  status: "ACTIVE",
  mine: "false",
};

export function LibraryPage({ admin = false }: { admin?: boolean }) {
  const { session, loading, api } = useLibrarySession();
  if (loading || !session || !api)
    return <Notice>Đang kiểm tra phiên đăng nhập…</Notice>;
  if (
    !session.user.permissions.includes("READ_GAMES") ||
    (admin && !session.user.permissions.includes("MANAGE_ALL_GAMES"))
  )
    return (
      <Notice>
        <h1 className="text-xl font-bold">
          Bạn chưa có quyền truy cập kho trò chơi này.
        </h1>
        <Link href="/account" className="asset-button-secondary mt-5">
          Về tài khoản
        </Link>
      </Notice>
    );
  return (
    <LibraryContent
      key={session.user.userId}
      api={api}
      admin={admin}
      canSave={
        session.user.permissions.includes("GENERATE_GAME_CONTENT") &&
        session.user.permissions.includes("SAVE_GAMES")
      }
    />
  );
}

function LibraryContent({
  api,
  admin,
  canSave,
}: {
  api: GameLibraryApi;
  admin: boolean;
  canSave: boolean;
}) {
  const base = admin ? "/admin/games" : "/teacher/games";
  const [filters, setFilters] = useState(initialFilters);
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [advanced, setAdvanced] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(24);
  const [reload, setReload] = useState(0);
  const [catalog, setCatalog] = useState<Skill[]>([]);
  const [ageGroups, setAgeGroups] = useState<AgeGroup[]>([]);
  const [data, setData] = useState<GameLibraryPage | null>(null);
  const [loadedKey, setLoadedKey] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(filters.search.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [filters.search]);

  useEffect(() => {
    const abort = new AbortController();
    Promise.all([api.curriculum(abort.signal), api.ageGroups(abort.signal)])
      .then(([skills, groups]) => {
        if (abort.signal.aborted) return;
        setCatalog(skills);
        setAgeGroups(groups);
      })
      .catch(() => {});
    return () => abort.abort();
  }, [api]);

  const queryKey = JSON.stringify({
    search: debouncedSearch,
    gameType: filters.gameType,
    difficulty: filters.difficulty,
    ageGroupId: filters.ageGroupId,
    skillCode: filters.skillCode,
    criterionCode: filters.criterionCode,
    status: filters.status,
    mine: filters.mine,
    page,
    pageSize,
    reload,
  });
  const busy = loadedKey !== queryKey;

  useEffect(() => {
    const abort = new AbortController();
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
    });
    if (debouncedSearch) params.set("search", debouncedSearch);
    if (filters.gameType) params.set("gameType", filters.gameType);
    if (filters.difficulty) params.set("difficulty", filters.difficulty);
    if (filters.ageGroupId) params.set("ageGroupId", filters.ageGroupId);
    if (filters.skillCode) params.set("skillCode", filters.skillCode);
    if (filters.criterionCode) params.set("criterionCode", filters.criterionCode);
    if (filters.status) params.set("status", filters.status);
    if (filters.mine === "true") params.set("mine", "true");

    api
      .list(params, abort.signal)
      .then((result) => {
        if (abort.signal.aborted) return;
        if (result.pagination.totalPages > 0 && page > result.pagination.totalPages) {
          setPage(result.pagination.totalPages);
          return;
        }
        setData(result);
        setError("");
      })
      .catch((failure) => {
        if (!abort.signal.aborted) setError(libraryError(failure));
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoadedKey(queryKey);
      });
    return () => abort.abort();
  }, [
    api,
    debouncedSearch,
    filters.gameType,
    filters.difficulty,
    filters.ageGroupId,
    filters.skillCode,
    filters.criterionCode,
    filters.status,
    filters.mine,
    page,
    pageSize,
    reload,
    queryKey,
  ]);

  function updateFilter<K extends keyof typeof initialFilters>(key: K, value: string) {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
      ...(key === "skillCode" ? { criterionCode: "" } : {}),
    }));
    setPage(1);
  }

  function reset() {
    setFilters(initialFilters);
    setDebouncedSearch("");
    setPage(1);
  }

  const criteria = catalog
    .filter((skill) => !filters.skillCode || skill.skillCode === filters.skillCode)
    .flatMap((skill) => skill.criterions);
  const advancedCount =
    Number(Boolean(filters.skillCode)) +
    Number(Boolean(filters.criterionCode)) +
    Number(filters.status !== "ACTIVE");
  const hasFilters =
    Boolean(filters.search.trim()) ||
    Boolean(filters.gameType) ||
    Boolean(filters.difficulty) ||
    Boolean(filters.ageGroupId) ||
    filters.mine === "true" ||
    advancedCount > 0;

  return (
    <StaffPage>
      <main className="mx-auto max-w-6xl space-y-5 px-4 pb-16 pt-5 sm:px-6">
        {admin && <h1 className="font-display text-2xl font-bold">Kho trò chơi</h1>}
        {/* Compact instant-filter toolbar + Create action */}
        <section
          aria-label="Bộ lọc kho trò chơi"
          className="space-y-3 rounded-2xl border border-line bg-paper p-3.5 sm:p-4"
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="search"
              aria-label="Tìm trò chơi"
              placeholder="Tìm trò chơi…"
              value={filters.search}
              maxLength={200}
              onChange={(e) => updateFilter("search", e.target.value)}
              className="asset-input min-h-9 min-w-[180px] flex-1 py-1.5 text-xs"
            />
            <select
              aria-label="Loại trò chơi"
              className="asset-input min-h-9 w-auto py-1.5 text-xs"
              value={filters.gameType}
              onChange={(e) => updateFilter("gameType", e.target.value)}
            >
              <option value="">Tất cả loại</option>
              {Object.entries(gameTypeLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            <select
              aria-label="Độ khó"
              className="asset-input min-h-9 w-auto py-1.5 text-xs"
              value={filters.difficulty}
              onChange={(e) => updateFilter("difficulty", e.target.value)}
            >
              <option value="">Độ khó</option>
              {Object.entries(difficultyLabels).map(([key, label]) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
            <select
              aria-label="Nhóm tuổi"
              className="asset-input min-h-9 w-auto py-1.5 text-xs"
              value={filters.ageGroupId}
              onChange={(e) => updateFilter("ageGroupId", e.target.value)}
            >
              <option value="">Nhóm tuổi</option>
              {ageGroups.map((group) => (
                <option key={group.ageGroupId} value={group.ageGroupId}>
                  {group.name}
                </option>
              ))}
            </select>
            {canSave && (
              <Link href={`${base}/create`} className="lumi-button-sun shrink-0">
                <Icon name="plus" className="h-4 w-4" />
                Tạo trò chơi
              </Link>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line/70 pt-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-ink-soft hover:text-ink">
                <input
                  type="checkbox"
                  checked={filters.mine === "true"}
                  onChange={(e) => updateFilter("mine", e.target.checked ? "true" : "false")}
                  className="h-3.5 w-3.5 accent-leaf"
                />
                Do tôi tạo
              </label>
              <button
                type="button"
                aria-expanded={advanced}
                aria-controls="library-advanced-filters"
                onClick={() => setAdvanced((value) => !value)}
                className="inline-flex items-center gap-1.5 font-medium text-ink-soft hover:text-ink"
              >
                <Icon name="filter" className="h-3.5 w-3.5" />
                Lọc thêm
                {advancedCount > 0 && (
                  <span className="rounded-full bg-leaf-soft px-1.5 py-0.5 text-[10px] font-bold text-leaf">
                    {advancedCount}
                  </span>
                )}
              </button>
              {hasFilters && (
                <button type="button" onClick={reset} className="font-semibold text-leaf hover:underline">
                  Xóa lọc
                </button>
              )}
            </div>
            {data && !error && (
              <span className="font-semibold tabular-nums text-ink-soft">
                {data.pagination.total} trò chơi
              </span>
            )}
          </div>

          {advanced && (
            <div
              id="library-advanced-filters"
              className="grid gap-2.5 border-t border-line/70 pt-3 sm:grid-cols-3"
            >
              <select
                aria-label="Chuẩn"
                className="asset-input min-h-9 py-1.5 text-xs"
                value={filters.skillCode}
                onChange={(e) => updateFilter("skillCode", e.target.value)}
              >
                <option value="">Tất cả chuẩn</option>
                {catalog.map((skill) => (
                  <option key={skill.skillCode} value={skill.skillCode}>
                    Chuẩn {skill.skillCode} · {skill.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Chỉ số"
                className="asset-input min-h-9 py-1.5 text-xs"
                value={filters.criterionCode}
                onChange={(e) => updateFilter("criterionCode", e.target.value)}
              >
                <option value="">Tất cả chỉ số</option>
                {criteria.map((c) => (
                  <option key={c.criterionCode} value={c.criterionCode}>
                    CS {c.criterionCode} · {c.description}
                  </option>
                ))}
              </select>
              <select
                aria-label="Trạng thái"
                className="asset-input min-h-9 py-1.5 text-xs"
                value={filters.status}
                onChange={(e) => updateFilter("status", e.target.value)}
              >
                <option value="ACTIVE">Đang dùng</option>
                <option value="ARCHIVED">Đã lưu trữ{admin ? "" : " (của tôi)"}</option>
              </select>
            </div>
          )}
        </section>

        {/* Results */}
        <section aria-label="Danh sách trò chơi" aria-busy={busy} className="space-y-6">
          {busy && (admin || !data) ? (
            admin ? <div role="status" aria-label="Đang tải kho trò chơi" className="space-y-2">
              {[1, 2, 3].map((row) => <div key={row} className="h-11 animate-pulse rounded bg-ink/5 motion-reduce:animate-none" />)}
            </div> : <p role="status" className="rounded-2xl border border-line bg-paper p-10 text-center text-sm text-ink-soft">Đang tải…</p>
          ) : error ? (
            <div role="alert" className="asset-error flex items-center justify-between gap-3 p-4">
              <span>{error}</span>
              <button
                type="button"
                className="asset-button-secondary"
                onClick={() => setReload((n) => n + 1)}
              >
                Thử lại
              </button>
            </div>
          ) : !data?.items.length ? (
            <div className="rounded-2xl border border-dashed border-line bg-paper px-6 py-12 text-center">
              <p className="text-sm font-semibold text-ink">
                {hasFilters ? "Không có trò chơi phù hợp" : "Chưa có trò chơi nào"}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {hasFilters && (
                  <button type="button" className="asset-button-secondary" onClick={reset}>
                    Xóa lọc
                  </button>
                )}
                {canSave && (
                  <Link href={`${base}/create`} className="lumi-button-sun">
                    <Icon name="plus" className="h-4 w-4" />
                    Tạo trò chơi
                  </Link>
                )}
              </div>
            </div>
          ) : (
            <>
              {admin ? <AdminGameTable items={data.items} /> : groupByActivity(data.items).map((group) => (
                <section key={group.activityId} className="space-y-3" aria-label={group.activityName}>
                  <div className="flex items-baseline gap-2 border-b border-line/70 pb-1.5">
                    <h2 className="text-sm font-bold text-ink">{group.activityName}</h2>
                    {group.criterionCode && (
                      <span className="rounded-full bg-leaf-soft px-2 py-0.5 text-[11px] font-semibold text-leaf">
                        CS {group.criterionCode}
                      </span>
                    )}
                    <span className="text-xs text-ink-soft">{group.items.length}</span>
                  </div>
                  <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {group.items.map((game) => {
                      const diff = DIFFICULTY_PILLS[game.difficulty];
                      return (
                        <Link
                          key={game.versionId}
                          href={`${base}/${game.versionId}`}
                          className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-paper transition hover:border-leaf/60"
                        >
                          <div className="relative">
                            <Cover api={api} game={game} />
                            <span
                              className={`absolute right-2 top-2 rounded-md px-2.5 py-1 text-xs font-semibold ${diff.className}`}
                            >
                              {diff.label}
                            </span>
                            {game.status === "ARCHIVED" && (
                              <span className="absolute left-2 top-2 rounded-full bg-ink/80 px-2 py-0.5 text-[10px] font-semibold text-white">
                                Lưu trữ
                              </span>
                            )}
                          </div>
                          <div className="flex flex-1 flex-col gap-1.5 p-3.5">
                            <p className="line-clamp-1 text-sm font-bold text-ink group-hover:text-leaf">
                              {game.name}
                            </p>
                            {game.description && (
                              <p className="line-clamp-1 text-xs text-ink-soft">{game.description}</p>
                            )}
                            <div className="mt-auto flex items-center justify-between gap-2 pt-2 text-[11px] text-ink-soft">
                              <span className="truncate">
                                {game.ageGroup?.name ?? "Chưa gắn tuổi"}
                              </span>
                              <span className="shrink-0 font-semibold text-leaf">Xem →</span>
                            </div>
                          </div>
                        </Link>
                      );
                    })}
                  </div>
                </section>
              ))}

              <Pagination
                page={Math.min(page, Math.max(1, data.pagination.totalPages))}
                pages={Math.max(1, data.pagination.totalPages)}
                total={data.pagination.total}
                size={pageSize}
                sizeOptions={[12, 24, 36, 48]}
                onPage={setPage}
                onSize={(nextSize) => {
                  setPageSize(nextSize);
                  setPage(1);
                }}
              />
            </>
          )}
        </section>
      </main>
    </StaffPage>
  );
}

function AdminGameTable({ items }: { items: SavedGame[] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-paper" role="region" aria-label="Bảng trò chơi" tabIndex={0}>
      <table className="w-full min-w-[620px] text-left text-sm">
        <thead><tr>
          {["Trò chơi", "Loại", "Nhóm tuổi", "Độ khó", "Trạng thái"].map((label) => <th key={label} scope="col" className="px-3">{label}</th>)}
        </tr></thead>
        <tbody className="divide-y divide-line">
          {items.map((game) => (
            <tr key={game.versionId} className="align-top hover:bg-cream/50">
              <th scope="row" className="w-[38%] min-w-40 break-words px-3">
                <Link href={`/admin/games/${game.versionId}`} className="font-semibold text-leaf hover:underline">{game.name}</Link>
                <p className="text-xs text-ink-soft">
                  {game.activityName}{game.criterions[0] && ` · ${game.criterions[0].criterionCode}`}
                </p>
              </th>
              <td className="px-3">{gameTypeLabels[game.gameType]}</td>
              <td className="px-3">{game.ageGroup?.name ?? "Chưa gắn nhóm tuổi"}</td>
              <td className="px-3">{difficultyLabels[game.difficulty]}</td>
              <td className="px-3">{game.status === "ACTIVE" ? "Đang dùng" : "Đã lưu trữ"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
