ALTER TABLE "AiTokenUsage"
  ADD COLUMN "usageDay" DATE,
  ADD COLUMN "estimatedCostUsd" DECIMAL(24,12),
  ADD COLUMN "estimatedCostVnd" DECIMAL(24,6),
  ADD COLUMN "pricingVersion" VARCHAR(100),
  ADD COLUMN "usdToVnd" DECIMAL(20,8),
  ADD COLUMN "fxFetchedAt" TIMESTAMPTZ(3);
UPDATE "AiTokenUsage" SET "usageDay" = ("createdAt" AT TIME ZONE 'Asia/Ho_Chi_Minh')::date;
ALTER TABLE "AiTokenUsage" ALTER COLUMN "usageDay" SET NOT NULL, ALTER COLUMN "usageDay" SET DEFAULT CURRENT_DATE;
CREATE INDEX "AiTokenUsage_usageDay_model_idx" ON "AiTokenUsage"("usageDay", "model");
CREATE TABLE "AiExchangeRate" (
  "id" UUID NOT NULL,
  "usdToVnd" DECIMAL(20,8) NOT NULL,
  "quotedAt" VARCHAR(100),
  "fetchedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AiExchangeRate_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "AiExchangeRate_fetchedAt_idx" ON "AiExchangeRate"("fetchedAt");
