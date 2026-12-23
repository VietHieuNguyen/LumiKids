"use client";
import { GuardianStandard } from "./guardian-standard";
import { useState } from "react";
import { LEARNING_DOMAINS, activeCurriculumSkills, assessmentCriterionLabels, curriculumByDomain } from "@lumikids/shared";
import type {
  AssessmentProfileResponse,
  ChildDevelopmentProfileView,
  CriterionLevel,
} from "@lumikids/shared";
import { Dialog } from "../classrooms/classroom-ui";
import type { GameLibraryApi } from "../game-library/api";
import { difficultyLabels } from "../game-library/labels";
import { EvidenceSummary, EvidenceChips } from "./evidence-summary";
import { formatDate, formatDateTime } from "../classrooms/format";
import { PlayedGamesByDifficulty } from "./played-games-strip";
import { isOutOfScopeCriterion, outOfScopeReason } from "./scope";

export type ProfileAudience = "guardian" | "staff";

type Profile = ChildDevelopmentProfileView;
type Breakdown = Profile["criteria"][number]["evidenceBreakdown"];

const percent = new Intl.NumberFormat("vi-VN", { style: "percent", maximumFractionDigits: 2 });
const emptyReason = "Chưa có lượt chơi phù hợp.";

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

export function AssessmentProfileContent({
  data,
  selectedAge: controlledAge,
  onSelectAge,
  audience = "staff",
  libraryApi,
}: {
  data: AssessmentProfileResponse;
  selectedAge?: string | null;
  onSelectAge?: (ageGroup: string) => void;
  audience?: ProfileAudience;
  libraryApi?: GameLibraryApi | null;
}) {
  const guardian = audience === "guardian";
  const ruleVersionFallback = data.ruleVersions.skillState;
  const [internalAge, setInternalAge] = useState<string | null>(null);
  const selectedAge = onSelectAge ? (controlledAge ?? null) : internalAge;
  const setSelectedAge = onSelectAge ?? setInternalAge;
  const profile = data.profiles.find((item) => item.ageGroup === selectedAge) ?? data.profiles[0] ?? null;
  const [openSkill, setOpenSkill] = useState<string | null>(null);
  const schoolOnly = !data.contexts.includes("HOME");

  return (
    <div className="min-w-0 space-y-5">
      <ProfileAgeSelect data={data} value={profile?.ageGroup} onChange={setSelectedAge} />

      <section aria-label="Tổng quan" className="rounded-2xl border border-line bg-paper p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-ink-soft">
            {guardian ? "Tổng quan Nhận thức" : "Nhận thức qua trò chơi"}
          </p>
          {guardian && profile && (
            <span className="rounded-full border border-line bg-cream px-2.5 py-0.5 text-xs font-medium text-ink-soft">
              {ageLabel(profile.ageGroup)}
            </span>
          )}
        </div>
        {profile ? (
          <>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <LevelPill level={profile.level} />
              <ScoreValue score={profile.level === "LEVEL_0" ? null : profile.scoreCDP} />
            </div>
            {guardian ? (
              profile.level === "LEVEL_0" && (
                <p className="mt-2 text-xs text-ink-soft">
                  {profile.lastSufficient
                    ? `Gần nhất: Mức ${levelNumber(profile.lastSufficient.level)} (${percent.format(profile.lastSufficient.score / 100)}) · ${formatDate(profile.lastSufficient.computedAt)}`
                    : "Cần thêm lượt chơi để tổng hợp."}
                </p>
              )
            ) : (
              <>
                <p className="mt-1 text-sm text-ink-soft">
                  {ageLabel(profile.ageGroup)} · {schoolOnly ? "chỉ gồm lượt chơi ở lớp" : "gồm lượt chơi ở lớp và ở nhà"}
                </p>
                <EvidenceSummary level={profile.level} lastSufficient={profile.lastSufficient} reasons={profile.insufficientEvidenceReasons} />
              </>
            )}
          </>
        ) : (
          <>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <LevelPill level="LEVEL_0" />
              <ScoreValue score={null} />
            </div>
            <p className="mt-1 text-sm text-ink-soft">
              {guardian ? "Chưa có lượt chơi nào." : emptyReason}
            </p>
          </>
        )}
      </section>

      <p className="text-xs leading-5 text-ink-soft">
        Điểm và mức là chỉ số theo quy tắc của hệ thống, không phải chẩn đoán. Ô &ldquo;Chưa có&rdquo; nghĩa là chưa đủ lượt chơi để đánh giá, không phải điểm 0.
      </p>

      {guardian && <p className="text-sm leading-6 text-ink-soft"><strong className="text-ink">Chuẩn</strong> là một nhóm kỹ năng. <strong className="text-ink">Chỉ số</strong> là một việc cụ thể con tập làm, như đếm đồ vật. Bấm “Chuẩn 15 là gì?” để xem ví dụ.</p>}
      {LEARNING_DOMAINS.map((domain) => {
        const domainSkills = curriculumByDomain[domain.code];
        // Inactive domains stay hidden until they are switched on (activeInTlcn), so no empty placeholders show.
        if (!domain.activeInTlcn || domainSkills.length === 0) return null;
        return (
      <section key={domain.code} aria-label={domain.name} className="space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-ink">{domain.name}</h3>
          <span className="text-xs text-ink-soft">{domainSkills.length} chuẩn</span>
        </div>
        <div className={guardian ? "grid items-start gap-3 lg:grid-cols-3" : "grid gap-3 sm:grid-cols-3"}>
        {domainSkills.map(({ skillCode, name, criterions }) => {
          const skill = profile?.skills.find((entry) => entry.skillCode === skillCode);
          const level = skill?.level ?? "LEVEL_0";
          const reasons = skill?.insufficientEvidenceReasons ?? [];
          const inScopeCodes = criterions
            .filter(({ criterionCode }) => !isOutOfScopeCriterion(criterionCode, profile?.ageGroup))
            .map(({ criterionCode }) => criterionCode);
          const inScopeCount = inScopeCodes.length;
          return (
            <article key={skillCode} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-line bg-paper p-4">
              <div className="min-w-0">
                <h3 className="text-sm font-semibold leading-5 text-ink [overflow-wrap:anywhere]">Chuẩn {skillCode} · {name}</h3>
              </div>
              {guardian && <GuardianStandard code={skillCode} />}
              <div className="flex flex-wrap items-center gap-2">
                <LevelPill level={level} />
                <ScoreValue score={level === "LEVEL_0" ? null : skill?.scoreSS ?? null} />
              </div>
              {!guardian && (
                <EvidenceSummary level={level} lastSufficient={skill?.lastSufficient ?? null} reasons={reasons} />
              )}
              <p title={skill?.ruleVersion ?? ruleVersionFallback} className="text-xs text-ink-soft">
                {skill?.criterionCount ?? 0}/{inScopeCount} chỉ số đạt đủ lượt
              </p>
              <button
                type="button"
                onClick={() => setOpenSkill(skillCode)}
                className="mt-auto min-h-10 rounded-lg border border-line text-sm font-semibold text-ink hover:border-leaf focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf"
              >
                Xem chi tiết
              </button>
            </article>
          );
        })}
        </div>
      </section>
        );
      })}

      {profile && (
        <footer className="text-xs text-ink-soft">
          <p title={`${profile.ruleVersion} · ${profile.scopeVersion}`}>
            Cập nhật <time dateTime={profile.computedAt}>{guardian ? formatDate(profile.computedAt) : `lúc ${formatDateTime(profile.computedAt)}`}</time>
          </p>
        </footer>
      )}

      {openSkill && (
        <SkillDialog
          skillCode={openSkill}
          profile={profile}
          audience={audience}
          libraryApi={libraryApi}
          onClose={() => setOpenSkill(null)}
        />
      )}
    </div>
  );
}

function SkillDialog({
  skillCode,
  profile,
  audience = "staff",
  libraryApi,
  onClose,
}: {
  skillCode: string;
  profile: Profile | null;
  audience?: ProfileAudience;
  libraryApi?: GameLibraryApi | null;
  onClose: () => void;
}) {
  const title = profile ? `Chuẩn ${skillCode} · ${ageLabel(profile.ageGroup)}` : `Chuẩn ${skillCode}`;
  return (
    <Dialog title={title} onClose={onClose} wide>
      <SkillDetail skillCode={skillCode} profile={profile} audience={audience} libraryApi={libraryApi} />
    </Dialog>
  );
}

export function SkillDetail({
  skillCode,
  profile,
  audience = "staff",
  libraryApi,
}: {
  skillCode: string;
  profile: Profile | null;
  audience?: ProfileAudience;
  libraryApi?: GameLibraryApi | null;
}) {
  const guardian = audience === "guardian";
  const skill = activeCurriculumSkills.find((entry) => entry.skillCode === skillCode);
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
          const games = criterion?.evidenceGames ?? [];
          const shortTitle = guardian ? (assessmentCriterionLabels[criterionCode] ?? description) : description;
          return (
            <li
              key={criterionCode}
              data-out-of-scope={outOfScope ? "true" : undefined}
              className={outOfScope ? "space-y-2 py-3 opacity-55" : "space-y-2.5 py-3.5"}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className={outOfScope ? "text-sm font-semibold text-ink-soft" : "text-sm font-semibold text-ink"}>
                  Chỉ số {criterionCode}
                </span>
                {outOfScope ? (
                  <span className="inline-flex min-h-7 items-center rounded-full border border-dashed border-line bg-cream px-3 text-xs font-medium text-ink-soft">
                    {guardian ? "Ngoài phạm vi" : "Ngoài phạm vi đánh giá"}
                  </span>
                ) : (
                  <>
                    <LevelPill level={criterion?.level ?? "LEVEL_0"} />
                    <span className="text-sm font-semibold tabular-nums text-ink">
                      {criterion?.level === "LEVEL_0" || criterion?.scoreCS === null || criterion?.scoreCS === undefined ? "—" : percent.format(criterion.scoreCS / 100)}
                    </span>
                  </>
                )}
              </div>
              <p className="text-sm text-ink-soft [overflow-wrap:anywhere]">{shortTitle}</p>
              {outOfScope ? (
                !guardian && <p className="text-xs text-ink-soft">{outOfScopeReason(criterionCode)}</p>
              ) : criterion ? (
                guardian ? (
                  <>
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-ink-soft">
                      <span title="Số lượt chơi hoàn thành trong 30 ngày qua (cần ít nhất 3 lượt)">
                        {criterion.evidenceSessionCount} lượt
                      </span>
                      <span aria-hidden="true">·</span>
                      <span title="Số ngày khác nhau bé có chơi trong 30 ngày qua (cần ít nhất 2 ngày)">
                        {criterion.evidenceDayCount} ngày chơi
                      </span>
                      <span aria-hidden="true">·</span>
                      <span title="Tổng số câu hỏi đã chấm trong 30 ngày qua (cần ít nhất 15 câu)">
                        {criterion.evidenceTaskCount} câu
                      </span>
                      {criterion.evidenceBreakdown.context.SCHOOL > 0 && (
                        <span className="rounded-full bg-cream px-2 py-0.5 text-[11px] font-medium text-ink-soft">
                          Ở lớp {criterion.evidenceBreakdown.context.SCHOOL}
                        </span>
                      )}
                      {criterion.evidenceBreakdown.context.HOME > 0 && (
                        <span className="rounded-full bg-cream px-2 py-0.5 text-[11px] font-medium text-ink-soft">
                          Ở nhà {criterion.evidenceBreakdown.context.HOME}
                        </span>
                      )}
                    </div>
                    {games.length > 0 ? (
                      <PlayedGamesByDifficulty games={games} libraryApi={libraryApi} />
                    ) : criterion.evidenceSessionCount > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {(["EASY", "MEDIUM", "HARD"] as const)
                          .filter((key) => criterion.evidenceBreakdown.difficulty[key] > 0)
                          .map((key) => (
                            <span key={key} className="rounded-full border border-line bg-cream px-2.5 py-0.5 text-xs font-medium text-ink-soft">
                              {difficultyLabels[key]} · {criterion.evidenceBreakdown.difficulty[key]}
                            </span>
                          ))}
                      </div>
                    ) : null}
                    {criterion.level === "LEVEL_0" && (
                      <p className="text-xs text-ink-soft">
                        {criterion.lastSufficient
                          ? `Gần nhất: Mức ${levelNumber(criterion.lastSufficient.level)} (${percent.format(criterion.lastSufficient.score / 100)})`
                          : criterion.insufficientEvidenceReasons[0]
                            ? `Cần thêm lượt (${criterion.insufficientEvidenceReasons[0]})`
                            : "Cần thêm lượt chơi."}
                      </p>
                    )}
                  </>
                ) : (
                  <>
                    <p className="text-xs text-ink-soft">
                      <span title={criterion.ruleVersion}>{criterion.evidenceSessionCount} phiên · {criterion.evidenceDayCount} ngày · {criterion.evidenceTaskCount} nhiệm vụ</span>
                    </p>
                    {criterion.evidenceSessionCount > 0 && (
                      <EvidenceChips breakdown={criterion.evidenceBreakdown} />
                    )}
                    {games.length > 0 && (
                      <PlayedGamesByDifficulty games={games} libraryApi={libraryApi} />
                    )}
                    <EvidenceSummary level={criterion.level} lastSufficient={criterion.lastSufficient} reasons={[...criterion.insufficientEvidenceReasons, ...criterion.evidenceExclusionReasons]} />
                    {criterion.level !== "LEVEL_0" && <FirstReason reasons={criterion.evidenceExclusionReasons} />}
                  </>
                )
              ) : (
                <p className="text-xs text-ink-soft">{guardian ? "Chưa chơi." : emptyReason}</p>
              )}
            </li>
          );
        })}
      </ul>
      {!guardian && profile?.ageGroup === "3-4" && skillCode === "16" && (
        <p className="mt-3 text-xs text-ink-soft">Chỉ số 49 ngoài phạm vi chấm ở nhóm 3–4 tuổi.</p>
      )}
      {!guardian && skillCode === "17" && (
        <p className="mt-3 text-xs text-ink-soft">Chỉ số 51 chỉ chấm phần phân loại. Chỉ số 50 và 52 ngoài phạm vi đánh giá tự động.</p>
      )}
    </>
  );
}

export function ProfileAgeSelect({ data, value, onChange }: {
  data: AssessmentProfileResponse;
  value?: string;
  onChange: (value: string) => void;
}) {
  if (data.profiles.length < 2) return null;
  return (
    <label className="block text-sm">
      <span className="mb-1 block text-ink-soft">Nhóm tuổi đánh giá</span>
      <select
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value)}
        className="min-h-11 w-full rounded-lg border border-line bg-paper px-3"
      >
        {data.profiles.map((item) => (
          <option key={item.ageGroup} value={item.ageGroup}>
            {ageLabel(item.ageGroup)}
          </option>
        ))}
      </select>
    </label>
  );
}
