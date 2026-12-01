/**
 * One-off reset before the activity catalog migration (20261202000100_activity_catalog): deletes every
 * saved game and everything that depends on it — assignments, play sessions (events and criterion
 * evaluations cascade), assessment profile snapshots and ADAPT-1 states — in one transaction. Lesson
 * blocks keep their text and lose the linked game. Accounts, classes, children, login codes, pictures
 * and audit logs are kept. Prints counts only.
 * Usage: node dist/scripts/reset-game-library.js [--dry-run | --apply]
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { config } from 'dotenv';
import { apiEnvFiles } from '../common/config/env-files.js';
import { PrismaClient } from '../generated/prisma/client.js';

/** Deleted in this order (restrictive foreign keys first); events and evaluations cascade with sessions. */
const TABLES = [
  'AdaptiveState',
  'ChildDevelopmentProfile',
  'SkillState',
  'CriterionState',
  'InteractionEvent',
  'CriterionEvaluation',
  'PlaySession',
  'ReplayRequest',
  'ActivityRecipient',
  'ActivityAssignmentItem',
  'ActivityAssignment',
  'ActivityVersionCriterion',
  'ActivityVersion',
  'Activity',
] as const;

async function main(): Promise<void> {
  config({ path: apiEnvFiles(), quiet: true });
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL is required.');
  const apply = process.argv.includes('--apply');
  if (!apply && !process.argv.includes('--dry-run'))
    throw new Error('Pass --dry-run to count or --apply to delete.');
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    const counts: Record<string, number> = {};
    for (const table of TABLES) {
      const [row] = await prisma.$queryRawUnsafe<{ count: bigint }[]>(`SELECT COUNT(*) AS count FROM "${table}"`);
      counts[table] = Number(row.count);
    }
    const [linked] = await prisma.$queryRawUnsafe<{ count: bigint }[]>(
      `SELECT COUNT(*) AS count FROM "LessonBlock" WHERE "versionId" IS NOT NULL`,
    );
    counts.LessonBlockLinks = Number(linked.count);
    console.log(JSON.stringify({ mode: apply ? 'apply' : 'dry-run', counts }));
    if (!apply) return;
    await prisma.$transaction(async (tx) => {
      await tx.$executeRawUnsafe(`UPDATE "LessonBlock" SET "versionId" = NULL WHERE "versionId" IS NOT NULL`);
      for (const table of TABLES) await tx.$executeRawUnsafe(`DELETE FROM "${table}"`);
    });
    console.log(JSON.stringify({ deleted: true }));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Reset failed.');
  process.exitCode = 1;
});
