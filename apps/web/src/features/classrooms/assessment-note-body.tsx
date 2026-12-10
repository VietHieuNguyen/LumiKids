"use client";
import type { TeacherAssessment, TeacherAssessmentScope } from "@lumikids/shared";

export const SCOPE_META: Record<
  TeacherAssessmentScope,
  {
    label: string;
    badgeClass: string;
    cardClass: string;
  }
> = {
  OVERALL: {
    label: "Tổng quan",
    badgeClass: "bg-leaf text-white",
    cardClass: "border-leaf/35 bg-leaf-soft/25",
  },
  SKILL: {
    label: "Theo chuẩn",
    badgeClass: "bg-[#e8f2f7] text-[#1d5a73] ring-1 ring-inset ring-[#1d5a73]/20",
    cardClass: "border-line bg-paper",
  },
  CRITERION: {
    label: "Theo chỉ số",
    badgeClass: "bg-cream text-ink ring-1 ring-inset ring-line",
    cardClass: "border-line bg-paper",
  },
};

const SCOPE_ORDER: Record<TeacherAssessmentScope, number> = {
  OVERALL: 0,
  SKILL: 1,
  CRITERION: 2,
};

/** Orders notes so within the same period OVERALL comes first, then Chuẩn 15→18, then CS 42→52. */
export function sortAssessments(notes: readonly TeacherAssessment[]): TeacherAssessment[] {
  return [...notes].sort((a, b) => {
    if (a.periodEnd !== b.periodEnd) return b.periodEnd.localeCompare(a.periodEnd);
    const scopeDiff = SCOPE_ORDER[a.scope] - SCOPE_ORDER[b.scope];
    if (scopeDiff !== 0) return scopeDiff;
    if (a.scope === "SKILL" && b.scope === "SKILL") {
      return (a.skillCode ?? "").localeCompare(b.skillCode ?? "");
    }
    if (a.scope === "CRITERION" && b.scope === "CRITERION") {
      return (a.criterionCode ?? "").localeCompare(b.criterionCode ?? "");
    }
    return b.createdAt.localeCompare(a.createdAt);
  });
}

function isMissingBullet(text: string): boolean {
  return /^(Chỉ số còn thiếu|Quan sát trực tiếp)/i.test(text);
}

function isHintBullet(text: string): boolean {
  return /^Gợi ý:/i.test(text);
}

function isInternalWarningBullet(text: string): boolean {
  return /^Cảnh báo:/i.test(text);
}

function isDisclaimerBullet(text: string): boolean {
  return /^Bản nháp tự động từ số liệu/i.test(text);
}

/**
 * Renders teacher assessment content cleanly:
 * - Structured AI drafts (opening paragraph + `- Label: detail` lines) show as crisp lead text + scannable bullets.
 * - In `guardian` mode, internal draft disclaimers and draft-check warnings are hidden, and home suggestions (`Gợi ý:`) are softly highlighted.
 * - Hand-written freeform notes render with preserved line breaks.
 */
export function AssessmentNoteBody({
  content,
  audience = "teacher",
}: {
  content: string;
  audience?: "teacher" | "guardian";
}) {
  const rawLines = content.split(/\r?\n/).map((line) => line.trimEnd());
  const bulletStart = rawLines.findIndex((line) => /^-\s+/.test(line.trim()));

  if (bulletStart === -1) {
    return <p className="mt-2.5 whitespace-pre-line text-sm leading-6 text-ink">{content}</p>;
  }

  const leadLines = rawLines.slice(0, bulletStart).filter((line) => line.trim().length > 0);
  const bullets: string[] = [];
  const disclaimers: string[] = [];

  for (const line of rawLines.slice(bulletStart)) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const text = trimmed.replace(/^-\s+/, "");
    if (isDisclaimerBullet(text)) {
      if (audience !== "guardian") disclaimers.push(text);
    } else if (audience === "guardian" && isInternalWarningBullet(text)) {
      continue;
    } else {
      bullets.push(text);
    }
  }

  return (
    <div className="mt-3 space-y-2.5">
      {leadLines.length > 0 && (
        <p className="text-[14.5px] font-medium leading-6 text-ink">
          {leadLines.join(" ")}
        </p>
      )}
      {bullets.length > 0 && (
        <ul className="space-y-1.5 text-[13.5px] leading-5 text-ink">
          {bullets.map((item, index) => {
            const colonIndex = item.indexOf(":");
            const hasLabel = colonIndex > 0 && colonIndex <= 38;
            const label = hasLabel ? item.slice(0, colonIndex + 1) : "";
            const body = hasLabel ? item.slice(colonIndex + 1).trim() : item;
            const warn = isMissingBullet(item) || isInternalWarningBullet(item);
            const hint = audience === "guardian" && isHintBullet(item);
            return (
              <li
                key={index}
                className={
                  warn
                    ? "flex items-start gap-2 rounded-lg bg-sun-soft/75 px-2.5 py-1.5 text-[#784f08]"
                    : hint
                      ? "flex items-start gap-2 rounded-lg bg-leaf-soft/65 px-2.5 py-1.5 text-ink"
                      : "flex items-start gap-2"
                }
              >
                <span
                  aria-hidden="true"
                  className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${
                    warn ? "bg-[#c68a1a]" : hint ? "bg-leaf" : "bg-leaf/60"
                  }`}
                />
                <span className="min-w-0 flex-1">
                  {label && (
                    <strong className={`font-semibold ${hint ? "text-leaf" : ""}`}>
                      {label}{" "}
                    </strong>
                  )}
                  <span className={warn || hint ? "" : "text-ink-soft"}>{body}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {disclaimers.length > 0 && (
        <p className="pt-0.5 text-[11px] italic leading-4 text-ink-soft/80">
          {disclaimers.join(" ")}
        </p>
      )}
    </div>
  );
}
