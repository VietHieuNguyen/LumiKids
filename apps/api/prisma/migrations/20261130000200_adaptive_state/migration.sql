-- ADAPT-1 (adapt-v1): append-only target difficulty per child, criterion and age group.
-- The greatest computedAt for each key is the current state.
CREATE TABLE "AdaptiveState" (
    "adaptiveStateId" UUID NOT NULL,
    "childId" UUID NOT NULL,
    "criterionCode" VARCHAR(20) NOT NULL,
    "ageGroup" VARCHAR(3) NOT NULL,
    "targetDifficulty" "GameDifficulty" NOT NULL,
    "previousDifficulty" "GameDifficulty",
    "changedAt" TIMESTAMPTZ(3),
    "decision" VARCHAR(20) NOT NULL,
    "reason" VARCHAR(300) NOT NULL,
    "sessionIds" UUID[] NOT NULL DEFAULT ARRAY[]::UUID[],
    "ruleVersion" VARCHAR(40) NOT NULL,
    "computedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdaptiveState_pkey" PRIMARY KEY ("adaptiveStateId"),
    CONSTRAINT "AdaptiveState_decision_check" CHECK ("decision" IN ('INITIAL', 'KEEP', 'RAISE', 'LOWER'))
);

CREATE UNIQUE INDEX "AdaptiveState_snapshot_key"
    ON "AdaptiveState" ("childId", "criterionCode", "ageGroup", "ruleVersion", "computedAt" DESC);

ALTER TABLE "AdaptiveState" ADD CONSTRAINT "AdaptiveState_childId_fkey"
    FOREIGN KEY ("childId") REFERENCES "Child"("childId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "AdaptiveState" ADD CONSTRAINT "AdaptiveState_criterionCode_fkey"
    FOREIGN KEY ("criterionCode") REFERENCES "AssessmentCriterion"("criterionCode") ON DELETE RESTRICT ON UPDATE CASCADE;
