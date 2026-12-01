-- Additive only: keep existing games and assessment snapshots intact.
ALTER TYPE "GameType" ADD VALUE 'SPATIAL_POSITION';
ALTER TYPE "InteractionEventType" ADD VALUE 'CONFIRM_SPATIAL_POSITION';

INSERT INTO "Activity" ("activityId", "name", "gameType", "criterionCode") VALUES
  ('a0000000-0000-4000-8000-00000000000b', 'Vị trí trong không gian', 'SPATIAL_POSITION', '47');
