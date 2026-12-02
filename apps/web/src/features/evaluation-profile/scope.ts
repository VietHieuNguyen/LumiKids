// Matches backend cognitive-games-v3: CS 50 and CS 52 are excluded from scoring, profile
// aggregation, trend, and adaptive rules; CS 49 is excluded for the 3-4 age group.
const ALWAYS_OUT_OF_SCOPE_CRITERIA = new Set(["50", "52"]);

export function isOutOfScopeCriterion(criterionCode: string, ageGroup?: string | null): boolean {
  return (
    ALWAYS_OUT_OF_SCOPE_CRITERIA.has(criterionCode) ||
    (criterionCode === "49" && ageGroup === "3-4")
  );
}

export function outOfScopeReason(criterionCode: string): string {
  return criterionCode === "49"
    ? "Ngoài phạm vi chấm ở nhóm 3–4 tuổi."
    : "Không tham gia tính điểm và đánh giá trong phạm vi hệ thống.";
}

