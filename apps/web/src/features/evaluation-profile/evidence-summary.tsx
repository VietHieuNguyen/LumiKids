import type { CriterionLevel, EvidenceBreakdown, LastSufficientResult } from "@lumikids/shared";
import { formatDate } from "../classrooms/format";
import { StatusPill } from "../classrooms/classroom-ui";
import { difficultyLabels } from "../game-library/labels";

const percent = new Intl.NumberFormat("vi-VN", { style: "percent", maximumFractionDigits: 2 });

export function EvidenceSummary({ level, lastSufficient, reasons }: {
  level: CriterionLevel;
  lastSufficient: LastSufficientResult;
  reasons: readonly string[];
}) {
  if (level !== "LEVEL_0") return null;
  return (
    <p className="text-xs leading-6 text-ink-soft [overflow-wrap:anywhere]">
      {lastSufficient ? <>
        Chưa đủ dữ liệu gần đây · Lần đánh giá gần nhất: Mức {lastSufficient.level.replace("LEVEL_", "")} ({percent.format(lastSufficient.score / 100)}) ngày {formatDate(lastSufficient.computedAt)} · Cho trẻ chơi thêm để cập nhật
      </> : <>Chưa đủ dữ liệu{reasons[0] ? ` · ${reasons[0]}` : ""}</>}
    </p>
  );
}

export function EvidenceChips({ breakdown }: { breakdown: EvidenceBreakdown }) {
  const places = [["SCHOOL", "Ở lớp"], ["HOME", "Ở nhà"]] as const;
  return (
    <div className="space-y-2" aria-label="Phân bổ bằng chứng">
      <div className="flex flex-wrap gap-2">
        {places.filter(([key]) => breakdown.context[key] > 0).map(([key, label]) => (
          <StatusPill key={key} tone="slate">{label}: {breakdown.context[key]} phiên</StatusPill>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {(["EASY", "MEDIUM", "HARD"] as const).filter((key) => breakdown.difficulty[key] > 0).map((key) => (
          <StatusPill key={key} tone="slate">{difficultyLabels[key]}: {breakdown.difficulty[key]} phiên</StatusPill>
        ))}
      </div>
    </div>
  );
}
