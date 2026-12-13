ALTER TABLE "TeacherAssessment" ADD COLUMN "publishedBy" UUID;
ALTER TABLE "PlaySession" ADD COLUMN "assessmentRetryAt" TIMESTAMPTZ(3);
CREATE TABLE "NotificationOutbox" (
  "eventId" TEXT PRIMARY KEY, "kind" TEXT NOT NULL, "payload" JSONB NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0, "availableAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX "NotificationOutbox_availableAt_idx" ON "NotificationOutbox" ("availableAt");
ALTER TABLE "NotificationOutbox" ADD COLUMN "lastError" TEXT;
ALTER TABLE "PlaySession" ADD COLUMN "assessmentAttempts" INTEGER NOT NULL DEFAULT 0, ADD COLUMN "assessmentError" TEXT;
ALTER TABLE "ActivityAssignment" ADD COLUMN "skippedAllocations" JSONB;
