-- Chỉ số 48: week train and three-day diary stages (TIME_SEQUENCE).
ALTER TYPE "GameType" ADD VALUE IF NOT EXISTS 'TIME_SEQUENCE';
ALTER TYPE "InteractionEventType" ADD VALUE IF NOT EXISTS 'CONFIRM_TIME_SEQUENCE';
