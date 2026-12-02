"use client";
import { useState } from "react";
import { cognitiveCurriculum } from "@lumikids/shared";
import type {
  AssessmentProfileResponse,
  ChildDevelopmentProfileView,
  CriterionLevel,
} from "@lumikids/shared";
import { Dialog } from "../classrooms/classroom-ui";
import { difficultyLabels } from "../game-library/labels";
import { EvidenceSummary, EvidenceChips } from "./evidence-summary";
import { formatDateTime } from "../classrooms/format";

type Profile = ChildDevelopmentProfileView;
type Breakdown = Profile["criteria"][number]["evidenceBreakdown"];

const percent = new Intl.NumberFormat("vi-VN", { style: "percent", maximumFractionDigits: 2 });
const emptyReason = "Chưa có lượt chơi phù hợp.";

// Matches backend cognitive-games-v3: CS 50 and CS 52 are excluded from scoring, profile
// aggregation, trend, and adaptive rules; CS 49 is excluded for the 3-4 age group.
const ALWAYS_OUT_OF_SCOPE_CRITERIA = new Set(["50", "52"]);

function isOutOfScopeCriterion(criterionCode: string, ageGroup?: string | null): boolean {
  return (
    ALWAYS_OUT_OF_SCOPE_CRITERIA.has(criterionCode) ||
    (criterionCode === "49" && ageGroup === "3-4")
  );
}

function outOfScopeReason(criterionCode: string): string {
  return criterionCode === "49"
    ? "Ngoài phạm vi chấm ở nhóm 3–4 tuổi."
    : "Không tham gia tính điểm và đánh giá trong phạm vi hệ thống.";
}

// Neutral tones only: a low level is shown as "chưa đủ", never as a failing label.
const levelTone: Record<CriterionLevel, string> = {
  LEVEL_0: "border-line bg-cream text-ink-soft",
  LEVEL_1: "border-line bg-paper text-ink",
  LEVEL_2: "border-leaf/30 bg-paper text-ink",
  LEVEL_3: "border-leaf/40 bg-leaf-soft text-ink",
  LEVEL_4: "border-leaf bg-leaf text-paper",
};

const ageLabel = (ageGroup: string) => `${ageGroup.replace("-", "–")} tuổi`;

/** "2 ở lớp · 1 ở nhà · Dễ 1, Trung bình 2"; zero counts are left out. */
export function breakdownText(breakdown: Breakdown): string {
  const places = [
    breakdown.context.SCHOOL > 0 ? `${breakdown.context.SCHOOL} ở lớp` : null,
    breakdown.context.HOME > 0 ? `${breakdown.context.HOME} ở nhà` : null,
  ].filter(Boolean);
  const levels = (["EASY", "MEDIUM", "HARD"] as const)
    .filter((key) => breakdown.difficulty[key] > 0)
    .map((key) => `${difficultyLabels[key]} ${breakdown.difficulty[key]}`);
  return [...places, levels.join(", ")].filter(Boolean).join(" · ");
}

// Teachers read "Mức N"; the system code stays in the tooltip for support and audits.
const levelNumber = (level: CriterionLevel) => level.replace("LEVEL_", "");

function LevelPill({ level }: { level: CriterionLevel }) {
  return (
    <span
      title={level}
      className={`inline-flex min-h-7 items-center rounded-full border px-3 text-xs font-semibold ${levelTone[level]}`}
    >
      {level === "LEVEL_0" ? "Chưa đủ dữ liệu" : `Mức ${levelNumber(level)}`}
    </span>
  );
}

function ScoreValue({ score }: { score: number | null }) {
  return score === null ? (
    <span className="text-2xl font-semibold tabular-nums text-ink-soft">—</span>
  ) : (
    <span className="text-2xl font-semibold tabular-nums text-ink">{percent.format(score / 100)}</span>
  );
}

function FirstReason({ reasons }: { reasons: readonly string[] }) {
  if (reasons.length === 0) return null;
  return <p className="text-xs leading-5 text-ink-soft">{reasons[0]}</p>;
}

export function AssessmentProfileContent({ data }: { data: AssessmentProfileResponse }) {
  const ruleVersionFallback = data.ruleVersions.skillState;
  const [selectedAge, setSelectedAge] = useState<string | null>(null);
  const profile = data.profiles.find((item) => item.ageGroup === selectedAge) ?? data.profiles[0] ?? null;
  const [openSkill, setOpenSkill] = useState<string | null>(null);
  const schoolOnly = !data.contexts.includes("HOME");

  return (
    <div className="min-w-0 space-y-5">
      {data.profiles.length > 1 && (
        <label className="block text-sm">
          <span className="mb-1 block text-ink-soft">Nhóm tuổi đánh giá</span>
          <select
            value={profile?.ageGroup ?? ""}
            onChange={(event) => setSelectedAge(event.target.value)}
            className="min-h-11 w-full rounded-lg border border-line bg-paper px-3"
          >
            {data.profiles.map((item) => (
              <option key={item.ageGroup} value={item.ageGroup}>
                {ageLabel(item.ageGroup)}
              </option>
            ))}
          </select>
        </label>
      )}

      <section aria-label="Tổng quan" className="rounded-2xl border border-line bg-paper p-5">
        <p className="text-sm font-semibold text-ink-soft">Nhận thức qua trò chơi</p>
        {profile ? (
          <>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <LevelPill level={profile.level} />
              <ScoreValue score={profile.level === "LEVEL_0" ? null : profile.scoreCDP} />
            </div>
            <p className="mt-1 text-sm text-ink-soft">
              {ageLabel(profile.ageGroup)} · {schoolOnly ? "chỉ gồm lượt chơi ở lớp" : "gồm lượt chơi ở lớp và ở nhà"}
            </p>
            <EvidenceSummary level={profile.level} lastSufficient={profile.lastSufficient} reasons={profile.insufficientEvidenceReasons} />
          </>
        ) : (
          <>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <LevelPill level="LEVEL_0" />
              <ScoreValue score={null} />
            </div>
            <p className="mt-1 text-sm text-ink-soft">{emptyReason}</p>
          </>
        )}
      </section>

      <section aria-label="Ba chuẩn Nhận thức" className="grid gap-3 sm:grid-cols-3">
        {cognitiveCurriculum.map(({ skillCode, name, criterions }) => {
          const skill = profile?.skills.find((entry) => entry.skillCode === skillCode);
          const level = skill?.level ?? "LEVEL_0";
          const reasons = skill?.insufficientEvidenceReasons ?? [];
          const inScopeCount = criterions.filter(
            ({ criterionCode }) => !isOutOfScopeCriterion(criterionCode, profile?.ageGroup),
          ).length;
          return (
            <article key={skillCode} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-line bg-paper p-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Chuẩn {skillCode}</p>
                <h3 className="mt-1 text-sm font-semibold leading-5 text-ink [overflow-wrap:anywhere]">{name}</h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <LevelPill level={level} />
                <ScoreValue score={level === "LEVEL_0" ? null : skill?.scoreSS ?? null} />
              </div>
              <EvidenceSummary level={level} lastSufficient={skill?.lastSufficient ?? null} reasons={reasons} />
              <p title={skill?.ruleVersion ?? ruleVersionFallback} className="text-xs text-ink-soft">
                {skill?.criterionCount ?? 0} / {inScopeCount} chỉ số có bằng chứng
              </p>
              <button
                type="button"
                onClick={() => setOpenSkill(skillCode)}
                className="mt-auto min-h-11 rounded-lg border border-line text-sm font-semibold text-ink hover:border-leaf focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf"
              >
                Xem {criterions.length} chỉ số
              </button>
            </article>
          );
        })}
      </section>

      <footer className="space-y-1 text-xs leading-5 text-ink-soft">
        <p><strong className="text-ink">Chuẩn 18.</strong> Giáo viên nhận xét, không tính tự động.</p>
        {profile && (
          <p title={`${profile.ruleVersion} · ${profile.scopeVersion}`}>
            Cập nhật lúc <time dateTime={profile.computedAt}>{formatDateTime(profile.computedAt)}</time>
          </p>
        )}
      </footer>

      {openSkill && (
        <SkillDialog
          skillCode={openSkill}
          profile={profile}
          onClose={() => setOpenSkill(null)}
        />
      )}
    </div>
  );
}

function SkillDialog({ skillCode, profile, onClose }: { skillCode: string; profile: Profile | null; onClose: () => void }) {
  const title = profile ? `Chuẩn ${skillCode} · ${ageLabel(profile.ageGroup)}` : `Chuẩn ${skillCode}`;
  return (
    <Dialog title={title} onClose={onClose} wide>
      <SkillDetail skillCode={skillCode} profile={profile} />
    </Dialog>
  );
}

export function SkillDetail({ skillCode, profile }: { skillCode: string; profile: Profile | null }) {
  const skill = cognitiveCurriculum.find((entry) => entry.skillCode === skillCode);
  if (!skill) return null;
  return (
    <>
      <p className="mb-4 text-sm text-ink-soft">{skill.name}</p>
      <ul className="divide-y divide-line">
        {skill.criterions.map(({ criterionCode, description }) => {
          const outOfScope = isOutOfScopeCriterion(criterionCode, profile?.ageGroup);
          const criterion = outOfScope
            ? undefined
            : profile?.criteria.find((entry) => entry.criterionCode === criterionCode);
          return (
            <li
              key={criterionCode}
              data-out-of-scope={outOfScope ? "true" : undefined}
              className={outOfScope ? "space-y-2 py-3 opacity-55" : "space-y-2 py-3"}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className={outOfScope ? "text-sm font-semibold text-ink-soft" : "text-sm font-semibold text-ink"}>
                  Chỉ số {criterionCode}
                </span>
                {outOfScope ? (
                  <span className="inline-flex min-h-7 items-center rounded-full border border-dashed border-line bg-cream px-3 text-xs font-medium text-ink-soft">
                    Ngoài phạm vi đánh giá
                  </span>
                ) : (
                  <>
                    <LevelPill level={criterion?.level ?? "LEVEL_0"} />
                    <span className="text-sm font-medium tabular-nums text-ink">
                      {criterion?.level === "LEVEL_0" || criterion?.scoreCS === null || criterion?.scoreCS === undefined ? "—" : percent.format(criterion.scoreCS / 100)}
                    </span>
                  </>
                )}
              </div>
              <p className="text-sm text-ink-soft [overflow-wrap:anywhere]">{description}</p>
              {outOfScope ? (
                <p className="text-xs text-ink-soft">{outOfScopeReason(criterionCode)}</p>
              ) : criterion ? (
                <>
                  <p className="text-xs text-ink-soft">
                    <span title={criterion.ruleVersion}>{criterion.evidenceSessionCount} phiên · {criterion.evidenceDayCount} ngày · {criterion.evidenceTaskCount} nhiệm vụ</span>
                  </p>
                  {criterion.evidenceSessionCount > 0 && (
                    <EvidenceChips breakdown={criterion.evidenceBreakdown} />
                  )}
                  <EvidenceSummary level={criterion.level} lastSufficient={criterion.lastSufficient} reasons={[...criterion.insufficientEvidenceReasons, ...criterion.evidenceExclusionReasons]} />
                  {criterion.level !== "LEVEL_0" && <FirstReason reasons={criterion.evidenceExclusionReasons} />}
                </>
              ) : (
                <p className="text-xs text-ink-soft">{emptyReason}</p>
              )}
            </li>
          );
        })}
      </ul>
      {profile?.ageGroup === "3-4" && skillCode === "16" && (
        <p className="mt-3 text-xs text-ink-soft">Chỉ số 49 ngoài phạm vi chấm ở nhóm 3–4 tuổi.</p>
      )}
      {skillCode === "17" && (
        <p className="mt-3 text-xs text-ink-soft">Chỉ số 51 chỉ chấm phần phân loại. Chỉ số 50 và 52 ngoài phạm vi đánh giá tự động.</p>
      )}
    </>
  );
}
