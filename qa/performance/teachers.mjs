// Disposable journey database only. Issue each fixture a normal in-memory session.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';
import { AppModule } from '../../apps/api/dist/app.module.js';
import { AuthService } from '../../apps/api/dist/modules/auth/auth.service.js';
import { PrismaService } from '../../apps/api/dist/prisma/prisma.service.js';
const dbUrl = new URL(process.env.DATABASE_URL);
if (
  process.env.NODE_ENV !== 'test' ||
  dbUrl.hostname !== '127.0.0.1' ||
  dbUrl.pathname !== '/lumikids_db' ||
  Number(dbUrl.port) < 10000 ||
  process.env.DISPOSABLE_C6 !== '1'
)
  throw Error('Requires ephemeral DB');
const api = createRequire(new URL('../../apps/api/package.json', import.meta.url));
const { NestFactory } = api('@nestjs/core');
const app = await NestFactory.createApplicationContext(AppModule, { logger: false });
const tokens = [];
try {
  const db = app.get(PrismaService);
  const auth = app.get(AuthService);
  const { passwordHash } = await db.user.findUniqueOrThrow({
    where: { email: 'teacher1@lumikids.local' },
  });
  const { roleId } = await db.role.findUniqueOrThrow({ where: { code: 'ROLE_TEACHER' } });
  for (let i = 0; i < 50; i++) {
    const email = 'load' + i + '@lumikids.local';
    const { userId } = await db.user.create({
      data: { email, passwordHash, fullName: 'Test ' + i, phone: '', address: '', status: 'ACTIVE' },
    });
    await db.teacher.create({ data: { userId } });
    await db.userRole.create({ data: { userId, roleId } });
    const result = await auth.login({ email, password: process.env.SEED_TEACHER_PASSWORD });
    if (!result.accessToken) throw Error('Fixture login failed');
    tokens.push(result.accessToken);
  }
} finally {
  await app.close();
}
const container = process.argv.includes('--container');
const script = process.env.C6_LOAD_PROFILE === 'steady'
  ? 'qa/performance/teacher-steady.js'
  : 'qa/performance/teacher.js';
const args = container
  ? [
      'run', '--rm', '-i', '--network', 'host',
      '-e', 'VUS', '-e', 'TEACHER_SESSIONS', '-e', 'DATABASE_POOL_MAX', '-e', 'K6_NO_USAGE_REPORT',
      'docker.io/grafana/k6:1.4.2', 'run', '--quiet', '-',
    ]
  : ['run', '--quiet', script];
for (const vus of [1, 10, 50]) {
  console.log('C6_PHASE ' + JSON.stringify({vus,startedAt:new Date().toISOString(),poolMax:Number(process.env.DATABASE_POOL_MAX||10)}));
  const run = spawnSync(container ? 'docker' : 'k6', args, {
    stdio: ['pipe', 'inherit', 'inherit'],
    input: container ? readFileSync(script) : undefined,
    env: {
      ...process.env,
      K6_NO_USAGE_REPORT: 'true',
      VUS: String(vus),
      TEACHER_SESSIONS: JSON.stringify(tokens),
    },
  });
  if (run.error) throw run.error;
  if (run.status !== 0) process.exitCode = 1;
}
