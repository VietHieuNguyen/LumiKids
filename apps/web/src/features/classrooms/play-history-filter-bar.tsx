"use client";
import type { GameDifficulty, PlaySessionStatus } from "@lumikids/shared";

export interface PlayHistoryFilters {
  skillCode?: string;
  context?: "SCHOOL" | "HOME";
  difficulty?: GameDifficulty;
  status?: PlaySessionStatus;
}

export function playHistoryFilterParams(filters?: PlayHistoryFilters): Record<string, string> {
  if (!filters) return {};
  return {
    ...(filters.skillCode ? { skillCode: filters.skillCode } : {}),
    ...(filters.context ? { context: filters.context } : {}),
    ...(filters.difficulty ? { difficulty: filters.difficulty } : {}),
    ...(filters.status ? { status: filters.status } : {}),
  };
}

export function playHistoryFilterKey(filters: PlayHistoryFilters): string {
  return [
    filters.skillCode ?? "",
    filters.context ?? "",
    filters.difficulty ?? "",
    filters.status ?? "",
  ].join("|");
}

/** Compact filter bar for FR-3.4 AC-01 & FR-5.4 AC-02 (skill, SCHOOL/HOME, difficulty, status). */
export function PlayHistoryFilterBar({
  value,
  onChange,
}: {
  value: PlayHistoryFilters;
  onChange: (next: PlayHistoryFilters) => void;
}) {
  const hasFilter = Boolean(value.skillCode || value.context || value.difficulty || value.status);

  return (
    <div className="mb-3 flex flex-wrap items-center gap-2" role="region" aria-label="Bộ lọc lịch sử chơi">
      <select
        aria-label="Lọc theo chuẩn Nhận thức"
        value={value.skillCode ?? ""}
        onChange={(e) => onChange({ ...value, skillCode: e.target.value || undefined })}
        className="asset-input min-h-9 min-w-0 w-auto max-w-full py-1 text-xs"
      >
        <option value="">Tất cả chuẩn</option>
        <option value="15">Chuẩn 15 · Số, đếm, đo</option>
        <option value="16">Chuẩn 16 · Hình, quy tắc, không gian, thời gian</option>
        <option value="17">Chuẩn 17 · Phân loại</option>
      </select>

      <select
        aria-label="Lọc theo nơi chơi"
        value={value.context ?? ""}
        onChange={(e) =>
          onChange({
            ...value,
            context: (e.target.value as "SCHOOL" | "HOME" | "") || undefined,
          })
        }
        className="asset-input min-h-9 min-w-0 w-auto max-w-full py-1 text-xs"
      >
        <option value="">Mọi nơi</option>
        <option value="SCHOOL">Ở lớp</option>
        <option value="HOME">Ở nhà</option>
      </select>

      <select
        aria-label="Lọc theo độ khó"
        value={value.difficulty ?? ""}
        onChange={(e) =>
          onChange({
            ...value,
            difficulty: (e.target.value as GameDifficulty | "") || undefined,
          })
        }
        className="asset-input min-h-9 min-w-0 w-auto max-w-full py-1 text-xs"
      >
        <option value="">Mọi độ khó</option>
        <option value="EASY">Dễ</option>
        <option value="MEDIUM">Trung bình</option>
        <option value="HARD">Khó</option>
      </select>

      <select
        aria-label="Lọc theo trạng thái"
        value={value.status ?? ""}
        onChange={(e) =>
          onChange({
            ...value,
            status: (e.target.value as PlaySessionStatus | "") || undefined,
          })
        }
        className="asset-input min-h-9 min-w-0 w-auto max-w-full py-1 text-xs"
      >
        <option value="">Mọi trạng thái</option>
        <option value="COMPLETED">Hoàn thành</option>
        <option value="ABANDONED">Bỏ dở</option>
        <option value="IN_PROGRESS">Đang chơi</option>
      </select>

      {hasFilter && (
        <button
          type="button"
          onClick={() => onChange({})}
          className="min-h-9 rounded-lg px-2.5 text-xs font-semibold text-leaf hover:bg-leaf-soft"
        >
          Xóa lọc
        </button>
      )}
    </div>
  );
}
