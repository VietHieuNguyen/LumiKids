import Link from "next/link";
import type { AgeGroup, SavedGame } from "@lumikids/shared";

/** Library games the recipients are too young or too old for (R-01): named with the reason, never selectable. */
export function OtherAgeGames({ items, ageGroup, open }: {
  items: readonly Pick<SavedGame, "versionId" | "name" | "ageGroup">[];
  ageGroup: Pick<AgeGroup, "ageGroupId" | "minAge" | "maxAge">;
  open: boolean;
}) {
  const others = items.filter((game) => game.ageGroup?.ageGroupId !== ageGroup.ageGroupId);
  if (!others.length) return null;
  return (
    <details open={open} className="mt-4 rounded-xl border border-line bg-cream/50 px-4 py-3 text-sm">
      <summary className="cursor-pointer font-semibold">Trò của nhóm tuổi khác ({others.length})</summary>
      <p className="mt-2 text-ink-soft">
        Trẻ nhận bài thuộc nhóm {ageGroup.minAge}–{ageGroup.maxAge} tuổi nên chưa giao được các trò này.{" "}
        <Link className="font-semibold text-leaf lumi-text-action" href="/teacher/games/create">Tạo trò cho nhóm {ageGroup.minAge}–{ageGroup.maxAge} tuổi</Link>
      </p>
      <ul className="mt-2 max-h-60 divide-y divide-line overflow-y-auto">
        {others.map((game) => (
          <li key={game.versionId} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-2">
            <span className="font-semibold">{game.name}</span>
            <span className="text-ink-soft">{game.ageGroup?.name ?? "Chưa gắn nhóm tuổi"}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
