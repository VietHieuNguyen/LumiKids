BEGIN;
ALTER TABLE "AiTokenUsage" ADD COLUMN "promptVersion" TEXT;
ALTER TABLE "NotificationOutbox" ADD COLUMN "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
CREATE TABLE "NotificationDelivery" (
  "eventId" TEXT PRIMARY KEY, "latencyMs" BIGINT NOT NULL, "attempts" INTEGER NOT NULL,
  "finishedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "NotificationDelivery_finishedAt_idx" ON "NotificationDelivery"("finishedAt");
ALTER TABLE "CriterionState" ADD COLUMN "expiryAttempts" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "expiryRetryAt" TIMESTAMPTZ(3), ADD COLUMN "expiryError" TEXT;
ALTER TABLE "TeacherAssessment" ADD COLUMN "lastEditorId" UUID REFERENCES "User"("userId") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD COLUMN "editedAt" TIMESTAMPTZ(3);
-- Attribute legacy edits only when the replaced snapshot was already published.
WITH latest AS (
  SELECT DISTINCT ON ("assessmentId") "assessmentId", "changedBy", "changedAt"
  FROM "TeacherAssessmentRevision"
  WHERE previous->>'status' = 'PUBLISHED'
  ORDER BY "assessmentId", "revisionNo" DESC
)
UPDATE "TeacherAssessment" a
SET "lastEditorId" = u."userId", "editedAt" = l."changedAt"
FROM latest l LEFT JOIN "User" u ON u."userId" = l."changedBy"
WHERE a."assessmentId" = l."assessmentId" AND a.status = 'PUBLISHED';
ALTER TABLE "ActivityAssignment" ADD COLUMN "maxPlays" INTEGER CHECK ("maxPlays" BETWEEN 1 AND 100);
ALTER TABLE "ActivityAssignmentItem" ADD COLUMN "assignedAgeGroupId" VARCHAR(20);
ALTER TABLE "ReplayRequest" ADD COLUMN "versionId" UUID, ADD COLUMN "grantedPlays" INTEGER CHECK ("grantedPlays" BETWEEN 1 AND 100),
  ADD COLUMN "decisionSource" TEXT, DROP CONSTRAINT "ReplayRequest_decision_check";
ALTER TABLE "ReplayRequest" ADD CONSTRAINT "ReplayRequest_decision_check" CHECK (
  ("status" = 'PENDING' AND "decidedAt" IS NULL AND "grantedUntil" IS NULL AND "grantedPlays" IS NULL) OR
  ("status" = 'APPROVED' AND "decidedAt" IS NOT NULL AND ("grantedUntil" IS NOT NULL OR "grantedPlays" IS NOT NULL)) OR
  ("status" = 'REJECTED' AND "decidedAt" IS NOT NULL AND "grantedUntil" IS NULL AND "grantedPlays" IS NULL)
);
-- Concurrent starts serialize on Child FOR UPDATE. Preserve legacy sessions.
COMMIT;
