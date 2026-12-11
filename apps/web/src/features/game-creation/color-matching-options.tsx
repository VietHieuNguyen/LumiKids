"use client";

import { MATCHING_COLORS, MATCHING_COLOR_COUNT_BY_AGE, MATCHING_COLOR_GRID_BY_AGE } from "@lumikids/shared";
import type { MatchingColorAgeGroupId, MatchingOptions } from "@lumikids/shared";
import { colorBallUrl } from "../game-runtime/components/color-matching-game";

const AGE_LABELS: Record<MatchingColorAgeGroupId, string> = { AGE_3_4: "3–4 tuổi", AGE_4_5: "4–5 tuổi", AGE_5_6: "5–6 tuổi" };
const AGE_GROUPS = Object.keys(AGE_LABELS) as MatchingColorAgeGroupId[];


/** Kind of matching, then (for colours) the age group, which alone sets the colours and the board. */
export function MatchingKindPicker({ value, onChange, fixedAgeGroupId }: {
  value: MatchingOptions;
  onChange: (next: MatchingOptions) => void;
  /** A guardian makes the game for one child: only that child's age group is offered. */
  fixedAgeGroupId?: string;
}) {
  const fixed = AGE_GROUPS.filter((group) => group === fixedAgeGroupId);
  const groups = fixed.length ? fixed : AGE_GROUPS;
  const age = "colorAgeGroupId" in value ? value.colorAgeGroupId : null;
  const option = (selected: boolean) =>
    `cursor-pointer rounded-xl border px-4 py-3 text-sm font-semibold ${selected ? "border-leaf bg-leaf-soft text-ink" : "border-line text-ink-soft hover:bg-cream"}`;
  return (
    <div className="mt-6 space-y-5">
      <fieldset>
        <legend className="text-base font-semibold">2. Chọn kiểu ghép</legend>
        <div className="mt-3 flex flex-wrap gap-2">
          <label className={`${option(age === null)} flex items-center gap-2`}>
            <input type="radio" name="matching-kind" className="h-4 w-4 accent-leaf" checked={age === null} onChange={() => onChange({ sourceAssetIds: [] })} />
            Con vật với bóng
          </label>
          <label className={`${option(age !== null)} flex items-center gap-2`}>
            <input type="radio" name="matching-kind" className="h-4 w-4 accent-leaf" checked={age !== null} onChange={() => onChange({ colorAgeGroupId: groups[0] })} />
            Nối dây cùng màu
          </label>
        </div>
      </fieldset>
      {age !== null && (
        <fieldset>
          <legend className="text-base font-semibold">3. Chọn nhóm tuổi</legend>
          <div className="mt-3 grid gap-2">
            {groups.map((group) => (
              <label key={group} className={`${option(age === group)} flex flex-wrap items-center gap-x-4 gap-y-2`}>
                <input type="radio" name="matching-color-age" className="h-4 w-4 accent-leaf" checked={age === group} onChange={() => onChange({ colorAgeGroupId: group })} />
                <span className="w-16">{AGE_LABELS[group]}</span>
                <span className="w-32 font-normal">{`${MATCHING_COLOR_COUNT_BY_AGE[group]} màu · bàn ${MATCHING_COLOR_GRID_BY_AGE[group]}×${MATCHING_COLOR_GRID_BY_AGE[group]}`}</span>
                <span className="flex gap-1" aria-hidden="true">
                  {MATCHING_COLORS.slice(0, MATCHING_COLOR_COUNT_BY_AGE[group]).map(({ color }) => (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img key={color} src={colorBallUrl(color)} alt="" width={24} height={24} />
                  ))}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
    </div>
  );
}
