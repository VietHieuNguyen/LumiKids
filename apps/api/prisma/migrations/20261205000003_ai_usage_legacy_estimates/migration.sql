-- Standard paid-tier prices per million tokens for gemini-3.5-flash-lite.
-- https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite
UPDATE "AiTokenUsage"
SET "estimatedCostUsd" = ROUND((
    ("inputTokens" - "cachedTokens") * 0.30
    + "cachedTokens" * 0.03
    + ("outputTokens"::bigint + "thoughtTokens") * 2.50
  ) / 1000000, 12),
  "pricingVersion" = 'google-standard-2026-12-05'
WHERE "model" = 'gemini-3.5-flash-lite'
  AND "estimatedCostUsd" IS NULL
  AND "inputTokens" >= "cachedTokens"
  AND "cachedTokens" >= 0
  AND "outputTokens" >= 0
  AND "thoughtTokens" >= 0
  AND "inputTokens"::bigint + "outputTokens" + "thoughtTokens" = "totalTokens";
