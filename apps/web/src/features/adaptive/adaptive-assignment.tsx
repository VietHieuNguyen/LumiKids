"use client";
import type { ActivitySummary, AllocationPreview, AllocationRow } from "@lumikids/shared";
import { GameSymbol } from "../game-runtime/components/game-symbol";
import { difficultyLabels } from "../game-library/labels";
import type { GameType } from "@lumikids/shared";

export const MAX_ACTIVITIES = 10;

/** "childId:activityId" → the version the adult switched to. */
export type AllocationOverrides = Record<string, string>;
export const allocationKey = (row: Pick<AllocationRow, "childId" | "activityId">) => `${row.childId}:${row.activityId}`;

/** The adult's switches as the API expects them (only rows the adult actually changed). */
export function overridesFor(preview: AllocationPreview, overrides: AllocationOverrides) {
  return preview.rows.flatMap((row) => {
    const versionId = overrides[allocationKey(row)];
    return versionId && versionId !== row.versionId ? [{ childId: row.childId, activityId: row.activityId, versionId }] : [];
  });
}

/** Built-in activities to assign; the system then picks one version per child. */
export function ActivityPicker({
  activities,
  selected,
  onChange,
}: {
  activities: ActivitySummary[];
  selected: string[];
  onChange: (activityIds: string[]) => void;
}) {
  const chosen = new Set(selected);
  function toggle(activityId: string) {
    if (chosen.has(activityId)) onChange(selected.filter((id) => id !== activityId));
    else if (selected.length < MAX_ACTIVITIES) onChange([...selected, activityId]);
  }
  return (
    <ul className="grid gap-2 sm:grid-cols-2" aria-label="Hoạt động">
      {activities.map((activity) => {
        const total = activity.versionCounts.EASY + activity.versionCounts.MEDIUM + activity.versionCounts.HARD;
        const isChosen = chosen.has(activity.activityId);
        return (
          <li key={activity.activityId}>
            <button
              type="button"
              aria-pressed={isChosen}
              disabled={!total || (!isChosen && selected.length >= MAX_ACTIVITIES)}
              onClick={() => toggle(activity.activityId)}
              className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition disabled:opacity-40 ${isChosen ? "border-leaf bg-leaf-soft" : "border-line bg-white hover:border-leaf/50"}`}
            >
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sun-soft text-ink">
                <GameSymbol type={activity.gameType as GameType} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{activity.name}</span>
                <span className="block text-xs text-ink-soft">
                  Chỉ số {activity.criterionCode} ·{" "}
                  {total
                    ? `Dễ ${activity.versionCounts.EASY} · Trung bình ${activity.versionCounts.MEDIUM} · Khó ${activity.versionCounts.HARD}`
                    : "Chưa có phiên bản"}
                </span>
              </span>
              <span aria-hidden="true" className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 text-xs font-bold ${isChosen ? "border-leaf bg-leaf text-white" : "border-line"}`}>
                {isChosen ? "✓" : ""}
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The version each child gets for each activity, at their ADAPT-1 level. The adult may switch a child
 * to another version of the same activity; children with no fitting version are listed apart.
 */
export function AllocationReview({
  preview,
  overrides,
  onChange,
  disabled,
}: {
  preview: AllocationPreview;
  overrides: AllocationOverrides;
  onChange: (next: AllocationOverrides) => void;
  disabled?: boolean;
}) {
  const missing = preview.rows.filter((row) => !(overrides[allocationKey(row)] ?? row.versionId));
  const children = [...new Map(preview.rows.map((row) => [row.childId, row.fullName])).entries()];
  return (
    <div className="space-y-4">
      {missing.length > 0 && (
        <div role="status" className="rounded-xl bg-sun-soft p-3 text-sm text-ink">
          <strong>Chưa có trò phù hợp ({missing.length}):</strong>{" "}
          {missing.map((row) => `${row.fullName} – ${row.activityName}`).join("; ")}. Các bé này sẽ không nhận hoạt
          động đó trừ khi người lớn chọn phiên bản khác bên dưới hoặc tạo thêm bản đúng độ khó.
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] text-left text-sm">
          <caption className="sr-only">Phiên bản giao cho từng trẻ</caption>
          <thead>
            <tr className="border-b border-line text-xs uppercase tracking-wide text-ink-soft">
              <th className="py-2 pr-3">Trẻ</th>
              <th className="py-2 pr-3">Hoạt động</th>
              <th className="py-2 pr-3">Mục tiêu</th>
              <th className="py-2">Phiên bản</th>
            </tr>
          </thead>
          <tbody>
            {children.flatMap(([childId, fullName]) =>
              preview.rows
                .filter((row) => row.childId === childId)
                .map((row, index) => {
                  const choices = preview.choices[allocationKey(row)] ?? [];
                  const value = overrides[allocationKey(row)] ?? row.versionId ?? "";
                  return (
                    <tr key={allocationKey(row)} className="border-b border-line/60 align-top">
                      <td className="py-2 pr-3 font-semibold">{index === 0 ? fullName : ""}</td>
                      <td className="py-2 pr-3">{row.activityName}</td>
                      <td className="py-2 pr-3">
                        {difficultyLabels[row.targetDifficulty]}
                        <span className="block text-xs text-ink-soft">{value === row.versionId ? row.reason : "Người lớn chọn phiên bản này."}</span>
                      </td>
                      <td className="py-2">
                        {choices.length ? (
                          <select
                            className="asset-input"
                            aria-label={`Phiên bản ${row.activityName} cho ${fullName}`}
                            disabled={disabled}
                            value={value}
                            onChange={(event) => onChange({ ...overrides, [allocationKey(row)]: event.target.value })}
                          >
                            {!row.versionId && <option value="">Không giao</option>}
                            {choices.map((choice) => (
                              <option key={choice.versionId} value={choice.versionId}>
                                {choice.name} · {difficultyLabels[choice.difficulty]} · {choice.creatorName}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-ink-soft">Chưa có phiên bản hợp tuổi</span>
                        )}
                      </td>
                    </tr>
                  );
                }),
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
