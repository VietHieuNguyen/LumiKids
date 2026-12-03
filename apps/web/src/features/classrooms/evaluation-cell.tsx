import type { PlayHistoryItem } from "@lumikids/shared";
import { StatusPill } from "./classroom-ui";
import { criterionLevelLabels, formatScore } from "./format";

const levelTones = { LEVEL_0: "slate", LEVEL_1: "slate", LEVEL_2: "slate", LEVEL_3: "green", LEVEL_4: "green" } as const;

/**
 * Stored result of one completed session, formatted row-by-row for readability.
 */
export function EvaluationCell({ evaluation }: { evaluation: PlayHistoryItem["evaluation"] }) {
  if (!evaluation) return <span className="text-ink-soft">—</span>;
  const p = evaluation.performance;
  const retryDetail =
    p.retryCorrectCount > 0 && p.secondAttemptCorrectCount !== undefined
      ? ` (lần 2: ${p.secondAttemptCorrectCount}, lần 3: ${p.thirdAttemptCorrectCount ?? 0})`
      : "";

  return (
    <div className="min-w-0 space-y-1.5 [overflow-wrap:anywhere]">
      <div
        className="flex flex-wrap items-center gap-1.5"
        title={`Chỉ số ${evaluation.criterionCode}: ${evaluation.criterionDescription}`}
      >
        <span className="font-bold tabular-nums text-ink">
          {evaluation.level === "LEVEL_0" ? "Chưa đủ dữ liệu" : formatScore(evaluation.score)}
        </span>
        {evaluation.level && evaluation.level !== "LEVEL_0" && (
          <StatusPill tone={levelTones[evaluation.level]}>
            {criterionLevelLabels[evaluation.level]}
          </StatusPill>
        )}
        <span className="text-xs text-ink-soft">CS {evaluation.criterionCode}</span>
      </div>

      <ul className="space-y-0.5 text-xs leading-5 text-ink-soft">
        <li>
          Đúng ngay: <strong className="font-semibold text-ink">{p.firstAttemptCorrectCount}/{p.totalScoredItems}</strong> nhiệm vụ
        </li>
        <li>
          Sửa đúng: <strong className="font-semibold text-ink">{p.retryCorrectCount}</strong>{retryDetail}
        </li>
        <li>
          Nhờ gợi ý: <strong className="font-semibold text-ink">{p.hintCorrectCount}</strong>
        </li>
      </ul>

      {!evaluation.minimumItemsMet && (
        <p className="text-xs font-medium text-amber-700">Chưa đủ 5 nhiệm vụ</p>
      )}
      {evaluation.summary && (
        <p className="rounded-lg bg-cream/60 px-2.5 py-1.5 text-xs leading-5 text-ink">
          {evaluation.summary}
        </p>
      )}
    </div>
  );
}
