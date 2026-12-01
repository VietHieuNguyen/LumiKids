-- Seed the built-in spatial position activity in its own transaction after the enum values commit.
INSERT INTO "Activity" ("activityId", "name", "gameType", "criterionCode") VALUES
  ('a0000000-0000-4000-8000-00000000000b', 'Vị trí trong không gian', 'SPATIAL_POSITION', '47')
ON CONFLICT ("activityId") DO NOTHING;

