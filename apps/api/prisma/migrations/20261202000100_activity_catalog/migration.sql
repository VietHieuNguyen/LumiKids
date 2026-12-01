-- Built-in Activity catalog (one per game type, one criterion each); saved games become versions.
-- Requires an empty game library: run `node dist/scripts/reset-game-library.js --apply` first.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM "Activity") OR EXISTS (SELECT 1 FROM "ActivityVersion") THEN
    RAISE EXCEPTION 'Game library is not empty: run reset-game-library --apply before this migration.';
  END IF;
END $$;

-- CreateEnum
CREATE TYPE "AssignmentAllocation" AS ENUM ('FIXED', 'ADAPTIVE');

-- CreateEnum
CREATE TYPE "AllocationChooser" AS ENUM ('SYSTEM', 'ADULT');

-- DropForeignKey
ALTER TABLE "Activity" DROP CONSTRAINT "Activity_createdBy_fkey";

-- DropForeignKey
ALTER TABLE "Activity" DROP CONSTRAINT "Activity_ageGroupId_fkey";

-- DropIndex
DROP INDEX "Activity_status_createdAt_activityId_idx";

-- DropIndex
DROP INDEX "Activity_createdBy_status_idx";

-- DropIndex
DROP INDEX "Activity_createdBy_saveRequestId_key";

-- AlterTable
ALTER TABLE "Activity" DROP COLUMN "ageGroupId",
DROP COLUMN "createdBy",
DROP COLUMN "saveFingerprint",
DROP COLUMN "saveRequestId",
DROP COLUMN "status",
DROP COLUMN "updatedAt",
ADD COLUMN     "criterionCode" VARCHAR(20) NOT NULL,
ADD COLUMN     "gameType" "GameType" NOT NULL;

-- AlterTable
ALTER TABLE "ActivityVersion" ADD COLUMN     "ageGroupId" VARCHAR(20) NOT NULL,
ADD COLUMN     "createdBy" UUID NOT NULL,
ADD COLUMN     "description" VARCHAR(1000) NOT NULL DEFAULT '',
ADD COLUMN     "saveFingerprint" CHAR(64) NOT NULL,
ADD COLUMN     "saveRequestId" UUID NOT NULL,
ADD COLUMN     "status" "ActivityStatus" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN     "updatedAt" TIMESTAMPTZ(3) NOT NULL;

-- AlterTable
ALTER TABLE "ActivityAssignment" ADD COLUMN     "allocation" "AssignmentAllocation" NOT NULL DEFAULT 'FIXED';

-- CreateTable
CREATE TABLE "ActivityAssignmentActivity" (
    "assignmentId" UUID NOT NULL,
    "activityId" UUID NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "ActivityAssignmentActivity_pkey" PRIMARY KEY ("assignmentId","activityId")
);

-- CreateTable
CREATE TABLE "ActivityRecipientGame" (
    "assignmentId" UUID NOT NULL,
    "childId" UUID NOT NULL,
    "activityId" UUID NOT NULL,
    "versionId" UUID,
    "targetDifficulty" "GameDifficulty" NOT NULL,
    "chosenBy" "AllocationChooser" NOT NULL DEFAULT 'SYSTEM',
    "reason" VARCHAR(300) NOT NULL,

    CONSTRAINT "ActivityRecipientGame_pkey" PRIMARY KEY ("assignmentId","childId","activityId")
);

-- CreateIndex
CREATE UNIQUE INDEX "ActivityAssignmentActivity_assignmentId_position_key" ON "ActivityAssignmentActivity"("assignmentId", "position");

-- CreateIndex
CREATE INDEX "ActivityRecipientGame_childId_idx" ON "ActivityRecipientGame"("childId");

-- CreateIndex
CREATE INDEX "ActivityRecipientGame_versionId_idx" ON "ActivityRecipientGame"("versionId");

-- CreateIndex
CREATE UNIQUE INDEX "Activity_gameType_key" ON "Activity"("gameType");

-- CreateIndex
CREATE INDEX "ActivityVersion_activityId_status_difficulty_idx" ON "ActivityVersion"("activityId", "status", "difficulty");

-- CreateIndex
CREATE INDEX "ActivityVersion_status_createdAt_versionId_idx" ON "ActivityVersion"("status", "createdAt", "versionId");

-- CreateIndex
CREATE INDEX "ActivityVersion_createdBy_status_idx" ON "ActivityVersion"("createdBy", "status");

-- CreateIndex
CREATE UNIQUE INDEX "ActivityVersion_createdBy_saveRequestId_key" ON "ActivityVersion"("createdBy", "saveRequestId");

-- AddForeignKey
ALTER TABLE "Activity" ADD CONSTRAINT "Activity_criterionCode_fkey" FOREIGN KEY ("criterionCode") REFERENCES "AssessmentCriterion"("criterionCode") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityVersion" ADD CONSTRAINT "ActivityVersion_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES "User"("userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityVersion" ADD CONSTRAINT "ActivityVersion_ageGroupId_fkey" FOREIGN KEY ("ageGroupId") REFERENCES "AgeGroup"("ageGroupId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityAssignmentActivity" ADD CONSTRAINT "ActivityAssignmentActivity_assignmentId_fkey" FOREIGN KEY ("assignmentId") REFERENCES "ActivityAssignment"("assignmentId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityAssignmentActivity" ADD CONSTRAINT "ActivityAssignmentActivity_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "Activity"("activityId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityRecipientGame" ADD CONSTRAINT "ActivityRecipientGame_assignmentId_childId_fkey" FOREIGN KEY ("assignmentId", "childId") REFERENCES "ActivityRecipient"("assignmentId", "childId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityRecipientGame" ADD CONSTRAINT "ActivityRecipientGame_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "Activity"("activityId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityRecipientGame" ADD CONSTRAINT "ActivityRecipientGame_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "ActivityVersion"("versionId") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Seed the catalog (ids match ACTIVITY_CATALOG in packages/shared/src/activity-catalog.ts).
INSERT INTO "Activity" ("activityId", "name", "gameType", "criterionCode") VALUES
  ('a0000000-0000-4000-8000-000000000001', 'Đếm số lượng', 'COUNTING', '42'),
  ('a0000000-0000-4000-8000-000000000002', 'Tách, gộp số lượng', 'QUANTITY', '42'),
  ('a0000000-0000-4000-8000-000000000003', 'So sánh, thêm, bớt', 'QUANTITY_COMPARISON_CHANGE', '43'),
  ('a0000000-0000-4000-8000-000000000004', 'Đo lường', 'NON_STANDARD_MEASUREMENT', '44'),
  ('a0000000-0000-4000-8000-000000000005', 'Nhận biết hình', 'SHAPE_RECOGNITION', '45'),
  ('a0000000-0000-4000-8000-000000000006', 'Sắp xếp theo quy tắc', 'PATTERN', '46'),
  ('a0000000-0000-4000-8000-000000000007', 'Thứ tự thời gian', 'TIME_SEQUENCE', '48'),
  ('a0000000-0000-4000-8000-000000000008', 'Xem giờ', 'CLOCK_TIME', '49'),
  ('a0000000-0000-4000-8000-000000000009', 'Ghép đôi', 'MATCHING', '51'),
  ('a0000000-0000-4000-8000-00000000000a', 'Phân loại', 'CLASSIFICATION', '51');
