import { PrismaPg } from '@prisma/adapter-pg';
import { config } from 'dotenv';
import { apiEnvFiles } from '../common/config/env-files.js';
import { PrismaClient } from '../generated/prisma/client.js';
import { PrismaAdaptiveStates } from '../modules/adaptive/infrastructure/prisma-adaptive-states.js';
import { PrismaAssessmentSnapshots } from '../modules/evaluation-profile/infrastructure/prisma-assessment-snapshots.js';

async function main(args: string[]): Promise<void> {
  const [flag] = args;
  if (
    args.length > 1 ||
    (flag !== undefined && flag !== '--dry-run' && flag !== '--apply')
  ) {
    console.error(
      'Usage: db:backfill:assessment-profiles [--dry-run | --apply]',
    );
    process.exitCode = 1;
    return;
  }
  const mode = flag === '--apply' ? 'apply' : 'dry-run';
  config({ path: apiEnvFiles(), quiet: true });
  let prisma: PrismaClient | undefined;
  try {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error();
    prisma = new PrismaClient({
      adapter: new PrismaPg({
        connectionString: url,
        connectionTimeoutMillis: 5000,
      }),
      errorFormat: 'minimal',
      log: [],
    });
    const totals = await new PrismaAssessmentSnapshots(
      prisma,
      new PrismaAdaptiveStates(),
    ).backfill(mode);
    console.log(JSON.stringify(totals));
  } catch {
    console.error('ASSESSMENT_PROFILE_BACKFILL_FAILED');
    process.exitCode = 1;
  } finally {
    await prisma?.$disconnect();
  }
}

await main(process.argv.slice(2));
