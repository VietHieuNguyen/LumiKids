import type { ActivityScope, GameDifficulty, GameType } from "@lumikids/shared";

export const GUARDIAN_CATALOG_PAGE_SIZE = 24;

export type GameTone = "sage" | "sky" | "honey";

export interface GameCategoryMeta {
  type: GameType;
  label: string;
  group: string;
  tone: GameTone;
}

export const GAME_TONE_STYLES: Record<GameTone, { dot: string; badgeBg: string; badgeText: string }> = {
  sage: { dot: "#3a734b", badgeBg: "#eaf3ec", badgeText: "#245433" },
  sky: { dot: "#356d9c", badgeBg: "#eaf2f9", badgeText: "#204c73" },
  honey: { dot: "#c4841d", badgeBg: "#faf2df", badgeText: "#805309" },
};

export const GUARDIAN_GAME_CATEGORIES: readonly GameCategoryMeta[] = [
  { type: "COUNTING", label: "Đếm số", group: "Số & Đo lường", tone: "sage" },
  { type: "QUANTITY", label: "Tách / Gộp", group: "Số & Đo lường", tone: "sage" },
  { type: "QUANTITY_COMPARISON_CHANGE", label: "So sánh · Thêm · Bớt", group: "Số & Đo lường", tone: "sage" },
  { type: "NON_STANDARD_MEASUREMENT", label: "Đo lường", group: "Số & Đo lường", tone: "sage" },
  { type: "SHAPE_RECOGNITION", label: "Hình khối", group: "Hình, Quy tắc & Thời gian", tone: "sky" },
  { type: "PATTERN", label: "Sắp xếp theo quy tắc", group: "Hình, Quy tắc & Thời gian", tone: "sky" },
  { type: "SPATIAL_POSITION", label: "Vị trí không gian", group: "Hình, Quy tắc & Thời gian", tone: "sky" },
  { type: "TIME_SEQUENCE", label: "Thứ tự thời gian", group: "Hình, Quy tắc & Thời gian", tone: "sky" },
  { type: "CLOCK_TIME", label: "Xem giờ", group: "Hình, Quy tắc & Thời gian", tone: "sky" },
  { type: "CLASSIFICATION", label: "Phân loại", group: "Khám phá & Ghép cặp", tone: "honey" },
  { type: "MATCHING", label: "Ghép cặp", group: "Khám phá & Ghép cặp", tone: "honey" },
];

export const GAME_CATEGORY_BY_TYPE: Record<GameType, GameCategoryMeta> = Object.fromEntries(
  GUARDIAN_GAME_CATEGORIES.map((item) => [item.type, item]),
) as Record<GameType, GameCategoryMeta>;

export const GUARDIAN_GAME_GROUPS: readonly { label: string; items: readonly GameCategoryMeta[] }[] =
  ["Số & Đo lường", "Hình, Quy tắc & Thời gian", "Khám phá & Ghép cặp"].map((label) => ({
    label,
    items: GUARDIAN_GAME_CATEGORIES.filter((item) => item.group === label),
  }));

export function groupGamesByType<T extends { gameType: GameType }>(
  items: readonly T[],
): { type: GameType; meta: GameCategoryMeta; games: T[] }[] {
  const byType = new Map<GameType, T[]>();
  for (const item of items) {
    const bucket = byType.get(item.gameType);
    if (bucket) bucket.push(item);
    else byType.set(item.gameType, [item]);
  }
  return [...byType.entries()].map(([type, games]) => ({
    type,
    meta: GAME_CATEGORY_BY_TYPE[type],
    games,
  }));
}

export interface GuardianCatalogQuery {
  ageGroupId?: string;
  gameType?: "" | GameType;
  difficulty?: "" | GameDifficulty;
  search?: string;
  scope?: ActivityScope;
  page: number;
  pageSize?: number;
}

export function guardianCatalogParams({
  ageGroupId,
  gameType,
  difficulty,
  search,
  scope,
  page,
  pageSize = GUARDIAN_CATALOG_PAGE_SIZE,
}: GuardianCatalogQuery): URLSearchParams {
  const safePage = Math.max(1, Math.floor(page));
  const trimmedSearch = search?.trim() ?? "";
  return new URLSearchParams({
    page: String(safePage),
    pageSize: String(pageSize),
    status: "ACTIVE",
    ...(scope ? { scope } : {}),
    ...(ageGroupId ? { ageGroupId } : {}),
    ...(gameType ? { gameType } : {}),
    ...(difficulty ? { difficulty } : {}),
    ...(trimmedSearch ? { search: trimmedSearch } : {}),
  });
}

export function CatalogPagination({
  page,
  totalPages,
  total,
  loading,
  onPage,
}: {
  page: number;
  totalPages: number;
  total: number;
  loading: boolean;
  onPage: (nextPage: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <nav
      aria-label="Phân trang kho trò chơi"
      className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs"
    >
      <button
        type="button"
        className="asset-button-secondary min-h-9 text-xs"
        disabled={page <= 1 || loading}
        onClick={() => onPage(Math.max(1, page - 1))}
      >
        ← Trang trước
      </button>
      <span className="tabular-nums text-ink-soft">
        Trang {page}/{totalPages} · {total} trò
      </span>
      <button
        type="button"
        className="asset-button-secondary min-h-9 text-xs"
        disabled={page >= totalPages || loading}
        onClick={() => onPage(Math.min(totalPages, page + 1))}
      >
        Trang sau →
      </button>
    </nav>
  );
}
