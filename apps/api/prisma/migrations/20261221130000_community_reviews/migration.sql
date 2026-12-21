ALTER TABLE "SystemReview" ADD COLUMN "isPublic" BOOLEAN NOT NULL DEFAULT false;
CREATE INDEX "SystemReview_isPublic_updatedAt_userId_idx" ON "SystemReview" ("isPublic", "updatedAt", "userId");
