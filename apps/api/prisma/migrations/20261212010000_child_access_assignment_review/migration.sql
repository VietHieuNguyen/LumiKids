ALTER TABLE "ChildLoginLock" ADD COLUMN "unlockReason" VARCHAR(500);
ALTER TABLE "ActivityAssignment" ADD COLUMN "requestKey" UUID, ADD COLUMN "requestHash" CHAR(64), ADD COLUMN "lessonSnapshot" JSONB;
CREATE UNIQUE INDEX "ActivityAssignment_createdBy_requestKey_key" ON "ActivityAssignment"("createdBy","requestKey");
ALTER TABLE "TeacherAssessment" ADD COLUMN "draftKey" CHAR(64);
CREATE UNIQUE INDEX "TeacherAssessment_draftKey_key" ON "TeacherAssessment"("draftKey");
ALTER TABLE "InteractionEvent" ADD COLUMN "sequenceNo" INTEGER, ADD COLUMN "durationMs" INTEGER;
UPDATE "InteractionEvent" SET "sequenceNo" = "attemptIndex";

-- Previous expiry was D+30 inclusive. Reuse stored scores only through D+29.
UPDATE "CriterionState" SET "windowEnd" = "windowEnd" - 1 WHERE "windowEnd" IS NOT NULL AND "ruleVersion" = 'cs-score-v2';
UPDATE "SkillState" SET "windowEnd" = "windowEnd" - 1 WHERE "windowEnd" IS NOT NULL AND "ruleVersion" = 'ss-score-v2';
UPDATE "ChildDevelopmentProfile" SET "windowEnd" = "windowEnd" - 1 WHERE "windowEnd" IS NOT NULL AND "ruleVersion" = 'cdp-score-v2';
