-- Chỉ số 44: measuring length, height and capacity with non-standard units.
ALTER TYPE "GameType" ADD VALUE IF NOT EXISTS 'NON_STANDARD_MEASUREMENT';
ALTER TYPE "InteractionEventType" ADD VALUE IF NOT EXISTS 'CONFIRM_MEASUREMENT';
