-- Private family games (FR-5.5): guardians may build deterministic practice games
-- isolated to their own family scope; never scored into CDP or ADAPT-1.
CREATE TYPE "ActivityScope" AS ENUM ('LIBRARY', 'FAMILY');

ALTER TABLE "ActivityVersion"
  ADD COLUMN "scope" "ActivityScope" NOT NULL DEFAULT 'LIBRARY';

CREATE INDEX "ActivityVersion_scope_createdBy_status_idx"
  ON "ActivityVersion" ("scope", "createdBy", "status");

-- Allow guardians to compose deterministic games and save them into their private FAMILY scope.
-- Server-side checks block guardians from AI/LLM generation and force scope = 'FAMILY'.
INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."roleId", p."permissionId"
FROM "Role" r
JOIN "Permission" p ON p."code" IN ('GENERATE_GAME_CONTENT', 'SAVE_GAMES')
WHERE r."code" = 'ROLE_GUARDIAN'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
