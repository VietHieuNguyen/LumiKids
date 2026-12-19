import { PrismaService } from '../../apps/api/dist/prisma/prisma.service.js';
import { ACTIVITY_CATALOG, gameContentSchema } from '../../packages/shared/dist/index.js';
const target = new URL(process.env.DATABASE_URL);
if (
  process.env.NODE_ENV !== 'test' ||
  target.hostname !== '127.0.0.1' ||
  !target.port ||
  target.pathname !== '/lumikids_db' ||
  process.env.DISPOSABLE_C6 !== '1'
)
  throw Error('Requires journey fixture');
const db = new PrismaService(
  { url: target.href },
  { key: Buffer.from(process.env.CHILD_DATA_KEY, 'base64') },
);
await db.onModuleInit();
try {
  const candidates = await db.activityVersion.findMany({
    where: { scope: 'LIBRARY', status: 'ACTIVE' },
    include: { criterions: true },
  });
  const combinations = [];
  for (const { gameType, criterionCode, activityId } of ACTIVITY_CATALOG) {
    for (const age of ['3-4', '4-5', '5-6']) {
      if (gameType === 'CLOCK_TIME' && age === '3-4') continue;
      for (const difficulty of ['EASY', 'MEDIUM', 'HARD']) {
        const found = candidates.filter(
          (v) =>
            v.activityId === activityId &&
            v.gameType === gameType &&
            v.ageGroupId === 'AGE_' + age.replace('-', '_') &&
            v.difficulty === difficulty &&
            v.criterions.some((c) => c.criterionCode === criterionCode) &&
            gameContentSchema.safeParse(v.content).success &&
            v.content.gameType === gameType,
        );
        combinations.push({ gameType, age, difficulty, ids: found.map((v) => v.versionId) });
      }
    }
  }
  if (new Set(combinations.map((c) => [c.gameType, c.age, c.difficulty].join('/'))).size !== 96)
    throw Error('Unexpected catalog');
  console.log(
    JSON.stringify({
      scope: 'Journey fixture only',
      covered: combinations.filter((c) => c.ids.length).length,
      combinations,
    }),
  );
} finally {
  await db.onModuleDestroy();
}
