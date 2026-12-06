"use client";
import { activeCurriculumSkills, assessmentCriterionLabels } from "@lumikids/shared";
import type { ChildDevelopmentProfileView, CriterionLevel } from "@lumikids/shared";
import { isOutOfScopeCriterion } from "./scope";

type Profile = ChildDevelopmentProfileView;
type CriterionItem = Profile["criteria"][number];

const percent = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });
const CUTOFFS = [40, 60, 85] as const;

const barFillTone: Record<Exclude<CriterionLevel, "LEVEL_0">, string> = {
  LEVEL_1: "bg-berry/75",
  LEVEL_2: "bg-sun",
  LEVEL_3: "bg-leaf/65",
  LEVEL_4: "bg-leaf",
};

const badgeTone: Record<CriterionLevel, string> = {
  LEVEL_0: "border-line bg-cream text-ink-soft",
  LEVEL_1: "border-berry/30 bg-paper text-ink",
  LEVEL_2: "border-sun-edge/40 bg-sun-soft text-ink",
  LEVEL_3: "border-leaf/40 bg-leaf-soft text-ink",
  LEVEL_4: "border-leaf bg-leaf text-paper",
};

const legendItems: readonly { label: string; swatch: string }[] = [
  { label: "Mức 1 (<40%)", swatch: "bg-berry/75" },
  { label: "Mức 2 (40–<60%)", swatch: "bg-sun" },
  { label: "Mức 3 (60–<85%)", swatch: "bg-leaf/65" },
  { label: "Mức 4 (≥85%)", swatch: "bg-leaf" },
  { label: "Chưa đủ dữ liệu", swatch: "border border-dashed border-ink-soft/45 bg-cream" },
];

export interface CompetencyBarRow {
  criterionCode: string;
  label: string;
  level: CriterionLevel;
  score: number | null;
  detailText: string;
}

export interface CompetencySkillGroup {
  skillCode: string;
  name: string;
  level: CriterionLevel;
  scoreSS: number | null;
  rows: CompetencyBarRow[];
}

function clampScore(score: number): number {
  return Math.min(100, Math.max(0, score));
}

function levelText(level: CriterionLevel): string {
  return level === "LEVEL_0" ? "Chưa đủ" : `Mức ${level.replace("LEVEL_", "")}`;
}

function criterionDetail(criterion: CriterionItem | undefined, scored: boolean): string {
  if (!criterion) return "Chưa có lượt chơi phù hợp.";
  if (scored) {
    return `${criterion.evidenceSessionCount} phiên · ${criterion.evidenceDayCount} ngày · ${criterion.evidenceTaskCount} nhiệm vụ`;
  }
  return criterion.insufficientEvidenceReasons[0] ?? "Chưa đủ dữ liệu đánh giá.";
}

/** Builds grouped in-scope criteria rows for the horizontal competency chart. */
export function buildCompetencyGroups(profile: Profile): CompetencySkillGroup[] {
  return activeCurriculumSkills.map(({ skillCode, name, criterions }) => {
    const skill = profile.skills.find((entry) => entry.skillCode === skillCode);
    const skillLevel: CriterionLevel = skill?.level ?? "LEVEL_0";
    const scoreSS = skillLevel === "LEVEL_0" ? null : (skill?.scoreSS ?? null);
    const rows = criterions
      .filter(({ criterionCode }) => !isOutOfScopeCriterion(criterionCode, profile.ageGroup))
      .map(({ criterionCode, description }): CompetencyBarRow => {
        const criterion = profile.criteria.find((entry) => entry.criterionCode === criterionCode);
        const level: CriterionLevel = criterion?.level ?? "LEVEL_0";
        const scored = level !== "LEVEL_0" && criterion?.scoreCS !== null && criterion?.scoreCS !== undefined;
        return {
          criterionCode,
          label: assessmentCriterionLabels[criterionCode] ?? description,
          level,
          score: scored ? clampScore(criterion.scoreCS as number) : null,
          detailText: criterionDetail(criterion, scored),
        };
      });
    return { skillCode, name, level: skillLevel, scoreSS, rows };
  });
}

/**
 * Horizontal competency bar chart showing current score & level for every in-scope criterion
 * grouped by the 3 cognitive standards (excludes CS 50, CS 52, and CS 49 for 3-4).
 */
export function CompetencyScoreChart({
  profile,
  audience = "staff",
}: {
  profile: Profile | null;
  audience?: "guardian" | "staff";
}) {
  if (!profile) {
    return (
      <p role="status" className="text-sm text-ink-soft">
        Chưa có dữ liệu điểm năng lực để vẽ biểu đồ.
      </p>
    );
  }

  const guardian = audience === "guardian";
  const groups = buildCompetencyGroups(profile);

  return (
    <section aria-label="Biểu đồ năng lực theo chỉ số" className="space-y-4">
      <div className="rounded-2xl border border-line bg-paper p-4 sm:p-5">
        <div className="mb-3 hidden items-center gap-3 text-[11px] font-medium tabular-nums text-ink-soft sm:grid sm:grid-cols-[minmax(11rem,15rem)_1fr_7.5rem]">
          <span>Chỉ số trong phạm vi</span>
          <div className="relative h-4" aria-hidden="true">
            <span className="absolute left-0">0%</span>
            {CUTOFFS.map((cutoff) => (
              <span
                key={cutoff}
                className="absolute -translate-x-1/2"
                style={{ left: `${cutoff}%` }}
              >
                {cutoff}%
              </span>
            ))}
            <span className="absolute right-0">100%</span>
          </div>
          <span className="text-right">Điểm · Mức</span>
        </div>

        <div className="space-y-5">
          {groups.map((group) => (
            <div key={group.skillCode} className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-1.5">
                <p className="text-xs font-semibold text-ink">
                  Chuẩn {group.skillCode} · <span className="font-normal text-ink-soft">{group.name}</span>
                </p>
                <span
                  title={group.level}
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tabular-nums ${badgeTone[group.level]}`}
                >
                  {group.level === "LEVEL_0" || group.scoreSS === null
                    ? "Chưa đủ dữ liệu"
                    : `${levelText(group.level)} · ${percent.format(group.scoreSS)}%`}
                </span>
              </div>

              <ul className="space-y-2.5">
                {group.rows.map((row) => {
                  const scored = row.level !== "LEVEL_0" && row.score !== null;
                  const barLabel = scored
                    ? `Chỉ số ${row.criterionCode} (${row.label}): ${percent.format(row.score as number)}%, ${levelText(row.level)}`
                    : `Chỉ số ${row.criterionCode} (${row.label}): Chưa đủ dữ liệu`;
                  return (
                    <li
                      key={row.criterionCode}
                      data-criterion={row.criterionCode}
                      className="grid grid-cols-1 gap-1.5 sm:grid-cols-[minmax(11rem,15rem)_1fr_7.5rem] sm:items-center sm:gap-3"
                    >
                      <div className="min-w-0" title={`Chỉ số ${row.criterionCode} – ${row.label}`}>
                        <span className="text-xs font-semibold text-ink">Chỉ số {row.criterionCode}</span>
                        <p className="truncate text-xs text-ink-soft">{row.label}</p>
                      </div>

                      <div
                        role="meter"
                        aria-label={barLabel}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={scored ? Math.round((row.score as number) * 10) / 10 : undefined}
                        aria-valuetext={scored ? `${percent.format(row.score as number)}% (${levelText(row.level)})` : "Chưa đủ dữ liệu"}
                        title={row.detailText}
                        className={`relative h-7 overflow-hidden rounded-lg border ${
                          scored
                            ? "border-line/80 bg-cream"
                            : "border-dashed border-line bg-cream/60"
                        }`}
                      >
                        {CUTOFFS.map((cutoff) => (
                          <span
                            key={cutoff}
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-y-0 z-10 border-l border-dashed border-ink/20"
                            style={{ left: `${cutoff}%` }}
                          />
                        ))}
                        {scored ? (
                          <div
                            data-bar-fill="true"
                            className={`h-full rounded-r-md transition-[width] duration-300 ${barFillTone[row.level as Exclude<CriterionLevel, "LEVEL_0">]}`}
                            style={{
                              width: `${row.score}%`,
                              minWidth: row.score === 0 ? "4px" : undefined,
                            }}
                          />
                        ) : (
                          <span className="relative z-20 flex h-full items-center px-2.5 text-[11px] font-medium text-ink-soft">
                            Chưa đủ dữ liệu
                          </span>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 sm:justify-end" title={row.detailText}>
                        <span className="text-xs font-semibold tabular-nums text-ink">
                          {scored ? `${percent.format(row.score as number)}%` : "—"}
                        </span>
                        <span
                          title={row.level}
                          className={`inline-flex min-h-6 items-center rounded-full border px-2 text-[11px] font-semibold ${badgeTone[row.level]}`}
                        >
                          {levelText(row.level)}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-soft">
        {legendItems.map(({ label, swatch }) => (
          <span key={label} className="inline-flex items-center gap-1.5">
            <span aria-hidden="true" className={`inline-block h-2.5 w-4 rounded-sm ${swatch}`} />
            {label}
          </span>
        ))}
      </div>

      <p className="text-xs leading-5 text-ink-soft">
        {guardian
          ? "Đường đứt: ngưỡng Mức 2 (40%), Mức 3 (60%), Mức 4 (85%). Thanh trống là chưa đủ dữ liệu."
          : `Hiển thị các chỉ số thuộc phạm vi đánh giá tự động (không tính Chỉ số 50 và 52${profile.ageGroup === "3-4" ? "; nhóm 3–4 tuổi không tính Chỉ số 49" : ""}). Đường đứt là ngưỡng Mức 2 (40%), Mức 3 (60%) và Mức 4 (85%). Thanh trống là chưa đủ bằng chứng, không phải 0%.`}
      </p>
    </section>
  );
}

