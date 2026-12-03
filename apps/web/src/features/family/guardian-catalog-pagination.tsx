import type { ActivityScope, GameDifficulty, GameType } from "@lumikids/shared";

export const GUARDIAN_CATALOG_PAGE_SIZE = 24;

export interface GameCategoryTheme {
  type: GameType;
  label: string;
  bg: string;
  border: string;
  accent: string;
  dot: string;
}

export const GUARDIAN_GAME_CATEGORIES: readonly GameCategoryTheme[] = [
  { type: "COUNTING", label: "Đếm số", bg: "#e8f7ee", border: "#b8e4c9", accent: "#1c6f43", dot: "#26a65b" },
  { type: "QUANTITY", label: "Tách / Gộp", bg: "#f3edff", border: "#d8c6fc", accent: "#5f3ea3", dot: "#7c52cc" },
  { type: "QUANTITY_COMPARISON_CHANGE", label: "So sánh", bg: "#fff1e6", border: "#fcd0b1", accent: "#b85016", dot: "#e87032" },
  { type: "NON_STANDARD_MEASUREMENT", label: "Đo lường", bg: "#fef6dc", border: "#f5dc8f", accent: "#916200", dot: "#d99b16" },
  { type: "SHAPE_RECOGNITION", label: "Hình khối", bg: "#fdecf3", border: "#f6c1d7", accent: "#ad2d5b", dot: "#df4d80" },
  { type: "PATTERN", label: "Quy tắc", bg: "#e6f7f5", border: "#afe4dd", accent: "#126d66", dot: "#1da59a" },
  { type: "SPATIAL_POSITION", label: "Vị trí", bg: "#edf0fe", border: "#c4cdfa", accent: "#394ab3", dot: "#5568d8" },
  { type: "TIME_SEQUENCE", label: "Thứ tự", bg: "#e9f4fe", border: "#b7daf9", accent: "#1a5f9e", dot: "#2c82d4" },
  { type: "CLOCK_TIME", label: "Xem giờ", bg: "#e6f7fa", border: "#aee3ed", accent: "#0d6b7f", dot: "#1997b3" },
  { type: "CLASSIFICATION", label: "Phân loại", bg: "#f0f7e4", border: "#cce3a6", accent: "#48750e", dot: "#6da822" },
  { type: "MATCHING", label: "Ghép cặp", bg: "#feefe9", border: "#f7c7b5", accent: "#b24728", dot: "#df6847" },
];

export const GAME_CATEGORY_BY_TYPE: Record<GameType, GameCategoryTheme> = Object.fromEntries(
  GUARDIAN_GAME_CATEGORIES.map((item) => [item.type, item]),
) as Record<GameType, GameCategoryTheme>;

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
