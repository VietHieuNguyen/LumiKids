import { PrismaService } from '../../../apps/api/dist/prisma/prisma.service.js';

async function read(query) {
  const target = new URL(process.env.DATABASE_URL);
  if (process.env.LUMI_JOURNEY !== '1' || target.hostname !== '127.0.0.1' || target.port === '5432' || target.pathname !== '/lumikids_db')
    throw Error('Evidence reads require the disposable journey database');
  const db = new PrismaService({ url: target.href }, { key: Buffer.from(process.env.CHILD_DATA_KEY, 'base64') });
  await db.onModuleInit();
  try { return await query(db); } finally { await db.onModuleDestroy(); }
}
export function sessionEvidence(sessionId) {
  return read(async db => ({
    session: await db.playSession.findUniqueOrThrow({ where: { sessionId }, select: {
      sessionId: true, childId: true, versionId: true, status: true, eventCount: true, performance: true, evaluation: true,
      _count: { select: { interactions: true } },
    } }),
  }));
}
export function scoringEvidence(childId) {
  return read(async db => ({
    evaluations: await db.criterionEvaluation.count({ where: { session: { childId } } }),
    criteria: await db.criterionState.findMany({ where: { childId }, select: { criterionCode: true, scoreCS: true, level: true } }),
    adaptive: await db.adaptiveState.findMany({ where: { childId }, select: { criterionCode: true, targetDifficulty: true, ruleVersion: true } }),
  }));
}
