-- FR-3.6 AC-05: interaction time without pauses and a data completeness flag. Additive only.
-- CreateEnum
CREATE TYPE "PlayPresence" AS ENUM ('ACTIVE', 'PAUSED');

-- CreateEnum
CREATE TYPE "DataCompleteness" AS ENUM ('COMPLETE', 'INTERRUPTED');

-- AlterTable
ALTER TABLE "PlaySession" ADD COLUMN     "activeMs" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "dataCompleteness" "DataCompleteness",
ADD COLUMN     "lastSyncAt" TIMESTAMPTZ(3),
ADD COLUMN     "presence" "PlayPresence" NOT NULL DEFAULT 'ACTIVE',
ADD COLUMN     "syncGapCount" INTEGER NOT NULL DEFAULT 0;
