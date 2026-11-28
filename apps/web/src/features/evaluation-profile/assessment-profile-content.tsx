"use client";
import { useEffect, useId, useRef, useState } from "react";
import { cognitiveCurriculum } from "@lumikids/shared";
import type {
  AssessmentProfileResponse,
  ChildDevelopmentProfileView,
  CriterionLevel,
} from "@lumikids/shared";
import { formatDateTime } from "../classrooms/format";

type Context = AssessmentProfileResponse["contexts"][number];
type Profile = ChildDevelopmentProfileView;

const contextLabels = { SCHOOL: "Ở lớp", HOME: "Ở nhà" } as const;
const difficultyLabels = { EASY: "Dễ", MEDIUM: "Vừa", HARD: "Khó" } as const;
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
const profileKey = (profile: Profile) => `${profile.ageGroup}:${profile.difficulty}`;

// Teachers read "Mức N"; the system code stays in the tooltip for support and audits.
const levelNumber = (level: CriterionLevel) => level.replace("LEVEL_", "");

function LevelPill({ level }: { level: CriterionLevel }) {
  return (
    <span
      title={level}
      className={`inline-flex min-h-7 items-center rounded-full border px-3 text-xs font-semibold ${levelTone[level]}`}
    >
      Mức {levelNumber(level)}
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
  const [context, setContext] = useState<Context>(data.contexts[0] ?? "SCHOOL");
  const contextProfiles = data.profiles.filter((profile) => profile.context === context);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const profile = contextProfiles.find((item) => profileKey(item) === selectedKey) ?? contextProfiles[0] ?? null;
  const [openSkill, setOpenSkill] = useState<string | null>(null);

  return (
    <div className="min-w-0 space-y-5">
      {data.contexts.length > 1 && (
        <div role="tablist" aria-label="Nơi chơi" className="inline-flex rounded-full border border-line bg-paper p-1">
          {data.contexts.map((item) => (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={context === item}
              onClick={() => {
                setContext(item);
                setSelectedKey(null);
              }}
              className={`min-h-9 rounded-full px-4 text-sm font-semibold ${context === item ? "bg-leaf text-paper" : "text-ink-soft"}`}
            >
              {contextLabels[item]}
            </button>
          ))}
        </div>
      )}

      {contextProfiles.length > 1 && (
        <label className="block text-sm">
          <span className="mb-1 block text-ink-soft">Nhóm tuổi và độ khó</span>
          <select
            value={profile ? profileKey(profile) : ""}
            onChange={(event) => setSelectedKey(event.target.value)}
            className="min-h-11 w-full rounded-lg border border-line bg-paper px-3"
          >
            {contextProfiles.map((item) => (
              <option key={profileKey(item)} value={profileKey(item)}>
                {ageLabel(item.ageGroup)} · {difficultyLabels[item.difficulty]}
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
              <ScoreValue score={profile.scoreCDP} />
            </div>
            <p className="mt-1 text-sm text-ink-soft">{ageLabel(profile.ageGroup)} · {difficultyLabels[profile.difficulty]}</p>
            {profile.level === "LEVEL_0" && (
              <div className="mt-2 space-y-1">
                <p className="text-sm font-medium text-ink-soft">Chưa đủ dữ liệu</p>
                <FirstReason reasons={profile.insufficientEvidenceReasons} />
              </div>
            )}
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
          return (
            <article key={skillCode} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-line bg-paper p-4">
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft">Chuẩn {skillCode}</p>
                <h3 className="mt-1 text-sm font-semibold leading-5 text-ink [overflow-wrap:anywhere]">{name}</h3>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <LevelPill level={level} />
                <ScoreValue score={skill?.scoreSS ?? null} />
              </div>
              {level === "LEVEL_0" && <p className="text-sm font-medium text-ink-soft">Chưa đủ dữ liệu</p>}
              <p title={skill?.ruleVersion ?? ruleVersionFallback} className="text-xs text-ink-soft">
                {skill?.criterionCount ?? 0} / {criterions.length} chỉ số có bằng chứng
              </p>
              {level === "LEVEL_0" && <FirstReason reasons={reasons} />}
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

function ProfileDialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}
      className="m-auto max-h-[85vh] w-[min(40rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-line bg-paper p-0 text-ink backdrop:bg-ink/40"
    >
      <div className="flex items-start justify-between gap-3 border-b border-line p-4">
        <h2 id={titleId} className="text-base font-semibold [overflow-wrap:anywhere]">{title}</h2>
        <button type="button" onClick={() => ref.current?.close()} className="min-h-11 shrink-0 rounded-lg px-3 text-sm font-semibold text-ink-soft hover:text-ink">
          Đóng
        </button>
      </div>
      <div className="p-4">{children}</div>
    </dialog>
  );
}

function SkillDialog({ skillCode, profile, onClose }: { skillCode: string; profile: Profile | null; onClose: () => void }) {
  const title = profile ? `Chuẩn ${skillCode} · ${ageLabel(profile.ageGroup)}` : `Chuẩn ${skillCode}`;
  return (
    <ProfileDialog title={title} onClose={onClose}>
      <SkillDetail skillCode={skillCode} profile={profile} />
    </ProfileDialog>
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
          const criterion = profile?.criteria.find((entry) => entry.criterionCode === criterionCode);
          return (
            <li key={criterionCode} className="space-y-2 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-ink">Chỉ số {criterionCode}</span>
                <LevelPill level={criterion?.level ?? "LEVEL_0"} />
                <span className="text-sm font-medium tabular-nums text-ink">
                  {criterion?.scoreCS === null || criterion?.scoreCS === undefined ? "—" : percent.format(criterion.scoreCS / 100)}
                </span>
              </div>
              <p className="text-sm text-ink-soft [overflow-wrap:anywhere]">{description}</p>
              {criterion ? (
                <>
                  <p className="text-xs text-ink-soft">
                    <span title={criterion.ruleVersion}>{criterion.evidenceSessionCount} phiên · {criterion.evidenceDayCount} ngày · {criterion.evidenceTaskCount} nhiệm vụ</span>
                  </p>
                  <FirstReason reasons={[...criterion.insufficientEvidenceReasons, ...criterion.evidenceExclusionReasons]} />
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
        <p className="mt-3 text-xs text-ink-soft">Chỉ số 51 chỉ chấm phần phân loại. Chỉ số 52 ngoài phạm vi chấm tự động.</p>
      )}
    </>
  );
}
