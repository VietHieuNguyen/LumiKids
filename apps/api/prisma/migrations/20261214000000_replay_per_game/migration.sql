BEGIN;
ALTER TABLE "ReplayRequest" ADD COLUMN "requestKey" UUID;
CREATE UNIQUE INDEX "ReplayRequest_recipientId_requestKey_key"
  ON "ReplayRequest" ("recipientId", "requestKey");
CREATE UNIQUE INDEX "ReplayRequest_pending_game_key"
  ON "ReplayRequest" ("recipientId", "versionId") WHERE "status" = 'PENDING' AND "versionId" IS NOT NULL;
CREATE UNIQUE INDEX "ReplayRequest_pending_time_key"
  ON "ReplayRequest" ("recipientId") WHERE "status" = 'PENDING' AND "versionId" IS NULL;
DROP INDEX "ReplayRequest_recipientId_pending_key";

-- A teacher can also remove the common deadline entirely.
ALTER TABLE "ReplayRequest" DROP CONSTRAINT "ReplayRequest_decision_check";
ALTER TABLE "ReplayRequest" ADD CONSTRAINT "ReplayRequest_decision_check" CHECK (
  ("status" = 'PENDING' AND "decidedAt" IS NULL AND "grantedUntil" IS NULL AND "grantedPlays" IS NULL) OR
  ("status" = 'APPROVED' AND "decidedAt" IS NOT NULL AND
    ("grantedUntil" IS NOT NULL OR "grantedPlays" IS NOT NULL OR
      ("versionId" IS NULL AND "decisionSource" IS NOT DISTINCT FROM 'COMMON_DEADLINE'))) OR
  ("status" = 'REJECTED' AND "decidedAt" IS NOT NULL AND "grantedUntil" IS NULL AND "grantedPlays" IS NULL)
);
-- Reconcile previously reopened assignments without inventing a teacher identity.
UPDATE "ReplayRequest" r
SET "status" = 'APPROVED', "decidedAt" = CURRENT_TIMESTAMP,
    "decisionSource" = 'COMMON_DEADLINE', "grantedUntil" = a."dueAt"
FROM "ActivityRecipient" c JOIN "ActivityAssignment" a USING ("assignmentId")
WHERE r."recipientId" = c."recipientId" AND r."status" = 'PENDING' AND r."versionId" IS NULL
  AND a."status" = 'ACTIVE' AND a."opensAt" <= CURRENT_TIMESTAMP
  AND (a."dueAt" IS NULL OR a."dueAt" >= CURRENT_TIMESTAMP);
COMMIT;
