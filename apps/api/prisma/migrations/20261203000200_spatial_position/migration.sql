-- Additive only: keep existing games and assessment snapshots intact.
ALTER TYPE "GameType" ADD VALUE IF NOT EXISTS 'SPATIAL_POSITION';
ALTER TYPE "InteractionEventType" ADD VALUE IF NOT EXISTS 'CONFIRM_SPATIAL_POSITION';
