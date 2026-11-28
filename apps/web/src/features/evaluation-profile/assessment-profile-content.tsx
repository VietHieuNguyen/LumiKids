import { cognitiveCurriculum } from "@lumikids/shared";
import type {
  AssessmentProfileResponse,
  ChildDevelopmentProfileView,
  CriterionLevel,
} from "@lumikids/shared";
import { formatDateTime } from "../classrooms/format";

const contextLabels = { SCHOOL: "Ở lớp", HOME: "Ở nhà" } as const;
const difficultyLabels = { EASY: "Dễ", MEDIUM: "Vừa", HARD: "Khó" } as const;
const percent = new Intl.NumberFormat("vi-VN", { style: "percent", maximumFractionDigits: 2 });
const emptyReason = "Chưa có lượt chơi phù hợp.";

function Result({ level, score, reasons }: {
  level: CriterionLevel; score: number | null; reasons: readonly string[];
}) {
  return (
    <div className="min-w-0 text-sm [overflow-wrap:anywhere]">
      <span className="font-semibold tabular-nums text-ink">{level}</span>
      {score === null ? (
        <>
          <p className="text-ink-soft">Chưa đủ dữ liệu</p>
          {reasons.length > 0 && <p className="text-xs leading-5 text-ink-soft">{reasons.join(" · ")}</p>}
        </>
      ) : (
        <p className="font-medium tabular-nums text-leaf">{percent.format(score / 100)}</p>
      )}
    </div>
  );
}

export function AssessmentProfileContent({ data }: { data: AssessmentProfileResponse }) {
  return (
    <div className="min-w-0 space-y-5">
      {data.contexts.map((context) => {
        const profiles = data.profiles.filter((profile) => profile.context === context);
        return (
          <section key={context} className="min-w-0 space-y-3">
            <h3 className="font-semibold text-ink">{contextLabels[context]}</h3>
            {profiles.length === 0 ? (
              <div className="rounded-xl bg-cream/60 p-3">
                <Result level="LEVEL_0" score={null} reasons={[emptyReason]} />
              </div>
            ) : (
              profiles.map((profile, index) => (
                <details key={`${profile.ageGroup}:${profile.difficulty}`} open={index === 0} className="min-w-0 rounded-xl border border-line bg-paper px-3 sm:px-4">
                  <summary className="min-h-11 cursor-pointer rounded-lg py-3 text-sm font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-leaf">
                    {profile.ageGroup.replace("-", "–")} tuổi · {difficultyLabels[profile.difficulty]}
                  </summary>
                  <ScopeResults profile={profile} ruleVersions={data.ruleVersions} />
                </details>
              ))
            )}
          </section>
        );
      })}
      <p className="text-sm text-ink-soft"><strong className="text-ink">Chuẩn 18.</strong> Giáo viên nhận xét, không tính tự động</p>
    </div>
  );
}

function ScopeResults({ profile, ruleVersions }: {
  profile: ChildDevelopmentProfileView; ruleVersions: AssessmentProfileResponse["ruleVersions"];
}) {
  const ageLabel = `${profile.ageGroup.replace("-", "–")} tuổi`;
  return (
    <div className="space-y-4 pb-4 [overflow-wrap:anywhere]">
      <div className="rounded-lg bg-leaf-soft/50 p-3">
        <h4 className="mb-1 text-sm font-semibold">Nhận thức qua trò chơi</h4>
        <Result level={profile.level} score={profile.scoreCDP} reasons={profile.insufficientEvidenceReasons} />
        <p className="mt-1 text-xs leading-5 text-ink-soft">
          {profile.ruleVersion} · {profile.scopeVersion} · <time dateTime={profile.computedAt}>{formatDateTime(profile.computedAt)}</time>
        </p>
      </div>

      <table className="w-full table-fixed text-left text-sm">
        <caption className="sr-only">Kết quả ba chuẩn Nhận thức, nhóm {ageLabel}</caption>
        <thead className="border-b border-line text-xs text-ink-soft">
          <tr>
            <th scope="col" className="w-[45%] pb-2 pr-2 font-medium">Chuẩn</th>
            <th scope="col" className="w-[34%] pb-2 pr-2 font-medium">Mức và điểm</th>
            <th scope="col" className="pb-2 font-medium">Chỉ số có bằng chứng</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {cognitiveCurriculum.map(({ skillCode, name }) => {
            const skill = profile.skills.find((entry) => entry.skillCode === skillCode);
            return (
              <tr key={skillCode} className="align-top">
                <th scope="row" className="py-3 pr-2 font-medium">
                  <span className="block font-semibold">Chuẩn {skillCode}</span>
                  {name}
                  <span className="mt-1 block text-xs font-normal leading-5 text-ink-soft">{ageLabel} · {skill?.ruleVersion ?? ruleVersions.skillState}</span>
                </th>
                <td className="py-3 pr-2">
                  <Result level={skill?.level ?? "LEVEL_0"} score={skill?.scoreSS ?? null} reasons={skill?.insufficientEvidenceReasons ?? [emptyReason]} />
                </td>
                <td className="py-3 tabular-nums">{skill?.criterionCount ?? 0}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <section className="space-y-2">
        <h4 className="text-sm font-semibold">Bằng chứng theo chỉ số</h4>
        {profile.criteria.length > 0 ? (
          <ul className="divide-y divide-line rounded-lg border border-line px-3">
            {cognitiveCurriculum.flatMap(({ criterions }) => criterions).map(({ criterionCode, description }) => {
              const criterion = profile.criteria.find((entry) => entry.criterionCode === criterionCode);
              if (!criterion) return null;
              return (
                <li key={criterionCode} className="space-y-1 py-3">
                  <p className="text-sm font-semibold">Chỉ số {criterionCode} · {description}</p>
                  <Result level={criterion.level} score={criterion.scoreCS} reasons={[...criterion.insufficientEvidenceReasons, ...criterion.evidenceExclusionReasons]} />
                  <p className="text-xs leading-5 text-ink-soft">
                    {criterion.evidenceSessionCount} phiên · {criterion.evidenceDayCount} ngày · {criterion.evidenceTaskCount} nhiệm vụ · {criterion.ruleVersion}
                  </p>
                </li>
              );
            })}
          </ul>
        ) : <p className="text-sm text-ink-soft">{emptyReason}</p>}
        <p className="text-xs leading-5 text-ink-soft">
          {profile.ageGroup === "3-4" ? "Chỉ số 49 ngoài phạm vi chấm ở nhóm 3–4 tuổi. " : ""}
          Chỉ số 51 chỉ chấm phần phân loại. Chỉ số 52 ngoài phạm vi chấm tự động.
        </p>
      </section>
    </div>
  );
}
