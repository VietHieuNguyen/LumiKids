"use client";
import { useId } from "react";
import type { ChildProfile } from "@lumikids/shared";
import { childMatches } from "./classroom-workflow";
import type { RosterFilter } from "./classroom-workflow";
import { useNavigationMemory } from "./navigation-memory";

const directoryFilters = new Map<string, { query: string; filter: RosterFilter }>();

export function useRoster<T extends ChildProfile>(children: T[], memoryKey?: string) {
  const memory = useNavigationMemory(directoryFilters, memoryKey, () => ({ query: "", filter: "all" as const }));
  const { query, filter } = memory.value;
  const setQuery = (value: string) => memory.update((previous) => ({ ...previous, query: value }));
  const setFilter = (value: RosterFilter) => memory.update((previous) => ({ ...previous, filter: value }));
  return {
    query, setQuery, filter, setFilter,
    children: children.filter((child) => childMatches(child, query, filter)),
  };
}

export function RosterTools({
  query, setQuery, filter, setFilter, count,
}: {
  query: string;
  setQuery: (query: string) => void;
  filter?: RosterFilter;
  setFilter?: (filter: RosterFilter) => void;
  count: number;
}) {
  const id = useId();
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2.5 border-b border-line pb-3.5">
      <div className="min-w-0 grow basis-52">
        <label className="sr-only" htmlFor={id}>Tìm tên trẻ</label>
        <input
          id={id}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          className="asset-input"
          placeholder="Tìm tên trẻ…"
        />
      </div>
      {setFilter && (
        <div className="min-w-0 shrink-0">
          <label className="sr-only" htmlFor={`${id}-status`}>Trạng thái</label>
          <select
            id={`${id}-status`}
            className="asset-input"
            value={filter}
            onChange={(event) => setFilter(event.target.value as RosterFilter)}
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="missing-code">Chưa có mã</option>
            <option value="disabled">Ngưng hoạt động</option>
          </select>
        </div>
      )}
      <span role="status" className="ml-auto text-xs font-medium text-ink-soft tabular-nums">
        {count} trẻ
      </span>
    </div>
  );
}
