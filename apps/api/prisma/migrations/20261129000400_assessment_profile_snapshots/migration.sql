-- Append assessment snapshots. The greatest computedAt for each scope is the current snapshot.
CREATE TABLE "CriterionState" (
    "criterionStateId" UUID NOT NULL,
    "childId" UUID NOT NULL,
    "criterionCode" VARCHAR(20) NOT NULL,
    "ageGroup" VARCHAR(3) NOT NULL,
    "context" "PlayContext" NOT NULL,
    "difficulty" "GameDifficulty" NOT NULL,
    "ruleVersion" VARCHAR(40) NOT NULL,
    "scopeVersion" VARCHAR(40) NOT NULL,
    "windowEnd" DATE,
    "evidenceSessionCount" INTEGER NOT NULL,
    "evidenceDayCount" INTEGER NOT NULL,
    "evidenceContentSetCount" INTEGER NOT NULL,
    "evidenceTaskCount" INTEGER NOT NULL,
    "sessionIds" UUID[] NOT NULL DEFAULT ARRAY[]::UUID[],
    "scoreCS" DOUBLE PRECISION,
    "level" "CriterionLevel" NOT NULL,
    "insufficientEvidenceReasons" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "evidenceExclusionReasons" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "computedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CriterionState_pkey" PRIMARY KEY ("criterionStateId"),
    CONSTRAINT "CriterionState_score_check" CHECK (
        ("scoreCS" IS NULL) = ("level" = 'LEVEL_0') AND "scoreCS" BETWEEN 0 AND 100
    )
);

CREATE TABLE "SkillState" (
    "skillStateId" UUID NOT NULL,
    "childId" UUID NOT NULL,
    "skillCode" VARCHAR(20) NOT NULL,
    "ageGroup" VARCHAR(3) NOT NULL,
    "context" "PlayContext" NOT NULL,
    "difficulty" "GameDifficulty" NOT NULL,
    "ruleVersion" VARCHAR(40) NOT NULL,
    "scopeVersion" VARCHAR(40) NOT NULL,
    "windowEnd" DATE,
    "criterionCount" INTEGER NOT NULL,
    "scoreSS" DOUBLE PRECISION,
    "level" "CriterionLevel" NOT NULL,
    "insufficientEvidenceReasons" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "computedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SkillState_pkey" PRIMARY KEY ("skillStateId"),
    CONSTRAINT "SkillState_score_check" CHECK (
        ("scoreSS" IS NULL) = ("level" = 'LEVEL_0') AND "scoreSS" BETWEEN 0 AND 100
    )
);

CREATE TABLE "ChildDevelopmentProfile" (
    "profileId" UUID NOT NULL,
    "childId" UUID NOT NULL,
    "ageGroup" VARCHAR(3) NOT NULL,
    "context" "PlayContext" NOT NULL,
    "difficulty" "GameDifficulty" NOT NULL,
    "ruleVersion" VARCHAR(40) NOT NULL,
    "scopeVersion" VARCHAR(40) NOT NULL,
    "windowEnd" DATE,
    "scoreCDP" DOUBLE PRECISION,
    "level" "CriterionLevel" NOT NULL,
    "insufficientEvidenceReasons" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "computedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ChildDevelopmentProfile_pkey" PRIMARY KEY ("profileId"),
    CONSTRAINT "ChildDevelopmentProfile_score_check" CHECK (
        ("scoreCDP" IS NULL) = ("level" = 'LEVEL_0') AND "scoreCDP" BETWEEN 0 AND 100
    )
);

CREATE UNIQUE INDEX "CriterionState_snapshot_key"
    ON "CriterionState" ("childId", "criterionCode", "ageGroup", "context", "difficulty", "ruleVersion", "scopeVersion", "computedAt" DESC);

CREATE UNIQUE INDEX "SkillState_snapshot_key"
    ON "SkillState" ("childId", "skillCode", "ageGroup", "context", "difficulty", "ruleVersion", "scopeVersion", "computedAt" DESC);

CREATE UNIQUE INDEX "ChildDevelopmentProfile_snapshot_key"
    ON "ChildDevelopmentProfile" ("childId", "ageGroup", "context", "difficulty", "ruleVersion", "scopeVersion", "computedAt" DESC);

ALTER TABLE "CriterionState" ADD CONSTRAINT "CriterionState_childId_fkey"
    FOREIGN KEY ("childId") REFERENCES "Child"("childId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CriterionState" ADD CONSTRAINT "CriterionState_criterionCode_fkey"
    FOREIGN KEY ("criterionCode") REFERENCES "AssessmentCriterion"("criterionCode") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "SkillState" ADD CONSTRAINT "SkillState_childId_fkey"
    FOREIGN KEY ("childId") REFERENCES "Child"("childId") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "SkillState" ADD CONSTRAINT "SkillState_skillCode_fkey"
    FOREIGN KEY ("skillCode") REFERENCES "Skill"("skillCode") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "ChildDevelopmentProfile" ADD CONSTRAINT "ChildDevelopmentProfile_childId_fkey"
    FOREIGN KEY ("childId") REFERENCES "Child"("childId") ON DELETE RESTRICT ON UPDATE CASCADE;
