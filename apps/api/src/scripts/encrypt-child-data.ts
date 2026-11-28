/**
 * One-off, repeatable backfill: seals child name and date of birth that are still plaintext.
 * Run with CHILD_DATA_KEY and DATABASE_URL in the environment. Prints counts only, never names or dates.
 * Usage: node dist/scripts/encrypt-child-data.js [--dry-run]
 */
import { PrismaPg } from '@prisma/adapter-pg';
import { isSealed, parseChildDataKey, sealText } from '../common/crypto/child-data-cipher.js';
import { PrismaClient } from '../generated/prisma/client.js';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL;
  const keyText = process.env.CHILD_DATA_KEY;
  if (!url || !keyText) throw new Error('DATABASE_URL and CHILD_DATA_KEY are required.');
  const key = parseChildDataKey(keyText);
  const dryRun = process.argv.includes('--dry-run');
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url }) });
  try {
    const rows = await prisma.$queryRawUnsafe<{ childId: string; fullName: string; dob: string }[]>(
      `SELECT "childId", "fullName", "dob" FROM "Child"`,
    );
    const pending = rows.filter((row) => !isSealed(row.fullName) || !isSealed(row.dob));
    const badDates = pending.filter((row) => !isSealed(row.dob) && !DATE_ONLY.test(row.dob));
    if (badDates.length) throw new Error(`${badDates.length} child row(s) have an unreadable date; fix them first.`);
    console.log(JSON.stringify({ children: rows.length, toSeal: pending.length, dryRun }));
    if (dryRun) return;
    for (const row of pending) {
      await prisma.$executeRawUnsafe(
        `UPDATE "Child" SET "fullName" = $1, "dob" = $2 WHERE "childId" = $3::uuid`,
        isSealed(row.fullName) ? row.fullName : sealText(key, row.fullName),
        isSealed(row.dob) ? row.dob : sealText(key, row.dob),
        row.childId,
      );
    }
    console.log(JSON.stringify({ sealed: pending.length }));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Backfill failed.');
  process.exit(1);
});
