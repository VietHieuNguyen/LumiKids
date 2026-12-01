"use client";
import { useState } from "react";
import type { ReactNode } from "react";
import type { AdaptiveTarget, Recommendation, RecommendationsResponse } from "@lumikids/shared";
import { ErrorBanner, StatusPill } from "../classrooms/classroom-ui";
import { formatDate } from "../classrooms/format";
import { difficultyLabels, gameTypeLabels } from "../game-library/labels";

const levelText = (level: Recommendation["level"]) =>
  level === "LEVEL_0" ? "Chưa đủ dữ liệu" : `Mức ${level.replace("LEVEL_", "")}`;

function RecommendationReason({ reason }: { reason: string }) {
  const [expanded, setExpanded] = useState(false);
  const long = reason.length > 150;
  return <div className="text-sm leading-6 text-ink-soft [overflow-wrap:anywhere]">
    <p>{long && !expanded ? `${reason.slice(0, 150).trimEnd()}…` : reason}</p>
    {long && <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)} className="min-h-11 font-semibold text-leaf underline underline-offset-4">
      {expanded ? "Thu gọn" : "Xem thêm"}
    </button>}
  </div>;
}

export function AdaptiveTargets({ targets }: { targets: AdaptiveTarget[] }) {
  if (!targets.length) return null;
  return <section aria-label="Độ khó gợi ý theo chỉ số" className="rounded-2xl border border-line bg-cream p-4">
    <h3 className="text-sm font-semibold text-ink">Độ khó gợi ý theo chỉ số</h3>
    <p className="mt-1 text-xs leading-5 text-ink-soft">Dựa trên các lượt chơi gần đây; người lớn chọn trò trước khi trẻ chơi.</p>
    <ul className="mt-3 grid gap-3 md:grid-cols-2">
      {targets.map((target) => {
        const change = target.decision === "RAISE" ? "↑ Đã tăng" : "↓ Đã giảm";
        const date = target.changedAt ? ` ngày ${formatDate(target.changedAt).slice(0, 5)}` : "";
        return <li key={target.criterionCode} className="min-w-0 rounded-xl border border-line bg-paper p-3 text-xs leading-5 [overflow-wrap:anywhere]">
          <p className="font-semibold text-ink">Chỉ số {target.criterionCode} · Độ khó gợi ý: {difficultyLabels[target.targetDifficulty]}</p>
          <p className="mt-1 text-ink-soft">
            {target.decision === "INITIAL" ? `Bắt đầu ở mức ${difficultyLabels[target.targetDifficulty]}` :
              target.decision === "KEEP" ? "Giữ nguyên độ khó" :
                `${change}${target.previousDifficulty ? ` từ ${difficultyLabels[target.previousDifficulty]}` : ""}${date}`}
          </p>
          <p className="mt-1 text-ink-soft">{target.reason}</p>
        </li>;
      })}
    </ul>
  </section>;
}

export function RecommendationsContent({ data, action, actionAll, audience = "teacher", loading = false, error = "", onRetry }: {
  data: RecommendationsResponse | null;
  action: (item: Recommendation) => ReactNode;
  /** One action for every suggestion at once (assign them together at the child's level). */
  actionAll?: (items: Recommendation[]) => ReactNode;
  audience?: "teacher" | "guardian";
  loading?: boolean;
  error?: string;
  onRetry?: () => void;
}) {
  if (loading) return <div role="status" aria-live="polite" className="rounded-2xl border border-line bg-cream p-5 text-sm text-ink-soft">Đang tìm trò phù hợp…</div>;
  if (error) return <ErrorBanner message={error} onRetry={onRetry} />;
  if (!data) return null;
  if (!data.ageGroup)
    return <p role="status" className="rounded-2xl bg-cream p-5 text-sm leading-6 text-ink-soft">Trẻ chưa thuộc nhóm 3–6 tuổi nên chưa có gợi ý.</p>;
  return <div className="min-w-0 space-y-5">
    <p className="text-xs leading-5 text-ink-soft">Nhóm {data.ageGroup.replace("-", "–")} tuổi · {data.contexts.includes("HOME") ? "Dựa trên lượt chơi ở lớp và ở nhà" : "Chỉ dựa trên lượt chơi ở lớp"}</p>
    {!data.recommendations.length ?
      <div role="status" className="rounded-2xl border border-dashed border-line bg-cream p-5 text-sm leading-6 text-ink-soft">
        <p className="font-semibold text-ink">Kho chưa có phiên bản đúng độ khó cần luyện cho các chỉ số của trẻ.</p>
        <p className="mt-1">{audience === "teacher" ? "Hãy tạo thêm trò" : "Bạn có thể nhờ giáo viên tạo thêm trò"} cho nhóm {data.ageGroup.replace("-", "–")} tuổi, hoặc quay lại sau.</p>
      </div> :
      <>
      <ul className="grid gap-3 xl:grid-cols-3">
        {data.recommendations.map((item) => (
          <li key={item.activityId} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-line bg-paper p-4">
            <div className="flex flex-wrap gap-2">
              <StatusPill tone="blue">Độ khó luyện {difficultyLabels[item.targetDifficulty]}</StatusPill>
              {item.alreadyAssigned && <StatusPill tone="green">Đã có để chơi</StatusPill>}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-ink-soft">Chỉ số {item.criterionCode} · {levelText(item.level)}</p>
              <h3 className="mt-2 text-base font-semibold leading-6 text-ink [overflow-wrap:anywhere]">{item.activityName}</h3>
              <p className="mt-1 text-xs text-ink-soft">{gameTypeLabels[item.gameType]} · {item.versionCount} phiên bản {difficultyLabels[item.targetDifficulty]}</p>
            </div>
            <RecommendationReason reason={item.reason} />
            {!(audience === "guardian" && item.alreadyAssigned) && <div className="mt-auto pt-2">{action(item)}</div>}
          </li>
        ))}
      </ul>
      {actionAll && data.recommendations.length > 1 && <div className="flex justify-end">{actionAll(data.recommendations)}</div>}
      </>}
    <AdaptiveTargets targets={data.targets} />
  </div>;
}
