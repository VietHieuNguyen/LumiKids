CREATE TABLE "ImprovementSurvey" (
  "id" UUID PRIMARY KEY,
  "userId" UUID NOT NULL REFERENCES "User"("userId") ON DELETE CASCADE ON UPDATE CASCADE,
  "role" "RoleCode" NOT NULL CHECK ("role" IN ('ROLE_TEACHER', 'ROLE_GUARDIAN')),
  "invitedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "answeredAt" TIMESTAMPTZ(3),
  "ease" TEXT,
  "usefulness" TEXT,
  "priorities" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "suggestion" VARCHAR(1000) NOT NULL DEFAULT '',
  CHECK ("answeredAt" IS NULL OR ("ease" IS NOT NULL AND "usefulness" IS NOT NULL AND cardinality("priorities") > 0))
);
CREATE INDEX "ImprovementSurvey_userId_invitedAt_idx" ON "ImprovementSurvey" ("userId", "invitedAt");
CREATE INDEX "ImprovementSurvey_answeredAt_id_idx" ON "ImprovementSurvey" ("answeredAt", "id");
