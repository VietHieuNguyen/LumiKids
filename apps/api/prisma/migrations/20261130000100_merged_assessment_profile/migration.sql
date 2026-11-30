-- Assessment profile v2: one profile per child and age group (BR-18, FR-4.1).
-- v2 snapshots combine SCHOOL and HOME sessions and every difficulty, so they leave
-- "context" and "difficulty" null. v1 snapshots keep their values as history.
ALTER TABLE "CriterionState" ALTER COLUMN "context" DROP NOT NULL,
    ALTER COLUMN "difficulty" DROP NOT NULL,
    ADD COLUMN "evidenceBreakdown" JSONB;

ALTER TABLE "SkillState" ALTER COLUMN "context" DROP NOT NULL,
    ALTER COLUMN "difficulty" DROP NOT NULL;

ALTER TABLE "ChildDevelopmentProfile" ALTER COLUMN "context" DROP NOT NULL,
    ALTER COLUMN "difficulty" DROP NOT NULL;

-- Null context/difficulty must still collide, so the snapshot keys treat NULLs as equal.
DROP INDEX "CriterionState_snapshot_key";
CREATE UNIQUE INDEX "CriterionState_snapshot_key"
    ON "CriterionState" ("childId", "criterionCode", "ageGroup", "context", "difficulty", "ruleVersion", "scopeVersion", "computedAt" DESC)
    NULLS NOT DISTINCT;

DROP INDEX "SkillState_snapshot_key";
CREATE UNIQUE INDEX "SkillState_snapshot_key"
    ON "SkillState" ("childId", "skillCode", "ageGroup", "context", "difficulty", "ruleVersion", "scopeVersion", "computedAt" DESC)
    NULLS NOT DISTINCT;

DROP INDEX "ChildDevelopmentProfile_snapshot_key";
CREATE UNIQUE INDEX "ChildDevelopmentProfile_snapshot_key"
    ON "ChildDevelopmentProfile" ("childId", "ageGroup", "context", "difficulty", "ruleVersion", "scopeVersion", "computedAt" DESC)
    NULLS NOT DISTINCT;
