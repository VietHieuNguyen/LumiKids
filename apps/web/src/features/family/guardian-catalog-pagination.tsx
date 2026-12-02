import type { ActivityScope, GameDifficulty } from "@lumikids/shared";

export const GUARDIAN_CATALOG_PAGE_SIZE = 24;

export interface GuardianCatalogQuery {
  ageGroupId?: string;
  difficulty?: "" | GameDifficulty;
  search?: string;
  scope?: ActivityScope;
  page: number;
  pageSize?: number;
}

export function guardianCatalogParams({
  ageGroupId,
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
        Trang {page}/{totalPages} · {total} trò chơi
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
