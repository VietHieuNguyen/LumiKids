// Portable launcher. Own every service/container we start and clean up on failure or interruption.
import { spawn, execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { createServer } from 'node:net';
import { mkdir, writeFile, cp } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { startFixtures } from './fixtures/server.mjs';
import { ids, png } from './fixtures/data.mjs';

const root = fileURLToPath(new URL('../../', import.meta.url));
process.chdir(root);
if (!process.env.npm_execpath) throw Error('Run with pnpm test:journey');
// pnpm may be a standalone executable or a Node entry point (including on Windows).
const pnpm = /[.](?:[cm]?js)$/i.test(process.env.npm_execpath)
  ? [process.execPath, process.env.npm_execpath]
  : [process.env.npm_execpath];
const args = process.argv.slice(2);
const built = args[0] === '--built'; if (built) args.shift();
const runId = new Date().toISOString().replaceAll(/[:.]/g, '-') + '-' + randomUUID().slice(0, 8);
const runDir = join(root, 'test-results/journey/runs', runId);
const children = new Set();
const env = { ...process.env, NODE_ENV: 'test', APP_MODE: 'standard' };
const secret = () => randomBytes(32).toString('hex');
for (const key of ['SEED_TEACHER_PASSWORD', 'SEED_GUARDIAN_PASSWORD', 'SEED_ADMIN_PASSWORD', 'SEED_CHILD_PASSWORD',
  'JWT_ACCESS_SECRET', 'CHILD_LOGIN_CODE_SECRET', 'AI_SERVICE_TOKEN', 'LUMI_FIXTURE_CONTROL_TOKEN']) env[key] = secret();
env.CHILD_DATA_KEY = randomBytes(32).toString('base64');
Object.assign(env, { NEXT_PUBLIC_API_URL: 'http://127.0.0.1:4415', PORT: '4415',
  AUTH_ALLOWED_ORIGINS: 'http://127.0.0.1:3415', AUTH_COOKIE_SECURE: 'false',
  EMAIL_HOST: '127.0.0.1', S3_ACCESS_KEY: 'test', S3_SECRET_KEY: secret(), S3_REGION: 'us-east-1',
  S3_BUCKET: 'lumikids-test', AI_SERVICE_TIMEOUT_MS: '1000', LUMI_JOURNEY: '1',
  LUMI_JUNIT: process.env.LUMI_JUNIT || 'journey.xml' });
Object.assign(env, { LUMI_JSON: join(runDir, 'results.json'),
  PLAYWRIGHT_HTML_OUTPUT_DIR: join(runDir, 'html'), LUMI_JOURNEY_OUTPUT: join(runDir, 'artifacts') });
delete env.TEST_DATABASE_URL;
delete env.S3_PUBLIC_ENDPOINT;
let container, storageContainer, fixtures;
let cleaning;
async function cleanup() {
  if (cleaning) return cleaning;
  cleaning = (async () => {
    for (const child of children) {
      if (child.exitCode !== null) continue;
      if (process.platform === 'win32') {
        try { execFileSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true }); } catch { /* already exited */ }
      } else child.kill('SIGTERM');
    }
    await fixtures?.close();
    for (const name of [container, storageContainer].filter(Boolean)) {
      try { execFileSync('docker', ['stop', name], { stdio: 'ignore', timeout: 45000, windowsHide: true }); }
      catch { console.error(`Could not stop temporary container ${name}`); process.exitCode = 1; }
    }
  })();
  return cleaning;
}
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => { await cleanup(); process.exit(130); });
function start(command, cwd = root, extra = {}) {
  const child = spawn(command[0], command.slice(1), { cwd, env: { ...env, ...extra }, stdio: 'inherit', windowsHide: true });
  children.add(child); child.once('exit', () => children.delete(child));
  return child;
}
function run(command, cwd = root, extra = {}) {
  return new Promise((resolve, reject) => {
    const child = start(command, cwd, extra);
    child.once('error', reject); child.once('exit', code => code === 0 ? resolve() : reject(Error(`${command[0]} exited ${code}`)));
  });
}
async function free(port) {
  const server = createServer();
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  await new Promise(resolve => server.close(resolve));
}
async function ready(url, child) {
  for (let i = 0; i < 160; i++) {
    if (child && child.exitCode !== null) throw Error('Service exited before ready');
    try { if ((await fetch(url, { signal: AbortSignal.timeout(1000) })).ok) return; } catch { /* starting */ }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw Error(`Readiness failed: ${url}`);
}
try {
  await Promise.all([free(3415), free(4415)]);
  if (!built) await run([...pnpm, 'build']);
  fixtures = await startFixtures({ token: env.AI_SERVICE_TOKEN, controlToken: env.LUMI_FIXTURE_CONTROL_TOKEN });
  Object.assign(env, { AI_SERVICE_URL: fixtures.url, S3_ENDPOINT: fixtures.url, LUMI_FIXTURE_URL: fixtures.url });
  storageContainer = `lumikids-tc25-s3-${randomUUID().slice(0, 8)}`;
  env.MINIO_ROOT_USER = env.S3_ACCESS_KEY = 'tc25-test';
  env.MINIO_ROOT_PASSWORD = env.S3_SECRET_KEY;
  execFileSync('docker', ['run', '--rm', '-d', '--name', storageContainer, '-p', '127.0.0.1::9000',
    '-e', 'MINIO_ROOT_USER', '-e', 'MINIO_ROOT_PASSWORD', 'cgr.dev/chainguard/minio:latest', 'server', '/data'],
  { env, stdio: ['ignore', 'ignore', 'inherit'], windowsHide: true });
  const storagePort = execFileSync('docker', ['port', storageContainer, '9000/tcp'], { encoding: 'utf8', windowsHide: true }).trim().split(':').pop();
  env.S3_ENDPOINT = `http://127.0.0.1:${storagePort}`;
  await ready(`${env.S3_ENDPOINT}/minio/health/live`);
  const requireApi = createRequire(new URL('../../apps/api/package.json', import.meta.url));
  const { S3Client, CreateBucketCommand, PutObjectCommand } = requireApi('@aws-sdk/client-s3');
  const s3 = new S3Client({ endpoint: env.S3_ENDPOINT, region: env.S3_REGION, forcePathStyle: true,
    credentials: { accessKeyId: env.S3_ACCESS_KEY, secretAccessKey: env.S3_SECRET_KEY } });
  try {
    await s3.send(new CreateBucketCommand({ Bucket: env.S3_BUCKET }));
    await s3.send(new PutObjectCommand({ Bucket: env.S3_BUCKET, Key: `game-assets/${ids.asset}.png`, Body: png, ContentType: 'image/png' }));
  } finally { s3.destroy(); }
  container = `lumikids-tc25-${randomUUID().slice(0, 8)}`;
  env.POSTGRES_PASSWORD = secret(); env.POSTGRES_DB = 'lumikids_db';
  // Pass generated credentials via inherited environment, never command-line output.
  execFileSync('docker', ['run', '--rm', '-d', '--name', container, '-p', '127.0.0.1::5432',
    '--tmpfs', '/var/lib/postgresql/data', '-e', 'POSTGRES_PASSWORD', '-e', 'POSTGRES_DB', 'postgres:16'],
  { env, stdio: ['ignore', 'ignore', 'inherit'], windowsHide: true });
  for (let i = 0; ; i++) {
    try { execFileSync('docker', ['exec', container, 'pg_isready', '-U', 'postgres'], { stdio: 'ignore', windowsHide: true }); break; }
    catch { if (i === 60) throw Error('Temporary PostgreSQL not ready'); await new Promise(resolve => setTimeout(resolve, 500)); }
  }
  const port = execFileSync('docker', ['port', container, '5432/tcp'], { encoding: 'utf8', windowsHide: true }).trim().split(':').pop();
  if (!/^\d+$/.test(port) || port === '5432') throw Error('Expected an ephemeral PostgreSQL port');
  env.DATABASE_URL = `postgresql://postgres:${env.POSTGRES_PASSWORD}@127.0.0.1:${port}/lumikids_db`;
  await run([...pnpm, '--filter', 'api', 'exec', 'prisma', 'migrate', 'deploy']);
  await run([process.execPath, 'dist/modules/auth/seed-development.js'], root + '/apps/api');
  await run([process.execPath, 'qa/journey/seed.mjs']);
  const api = start([process.execPath, '../../qa/journey/api.mjs'], root + '/apps/api');
  await ready(`${env.NEXT_PUBLIC_API_URL}/api/v1`, api);
  await mkdir(runDir, { recursive: true });
  await writeFile(join(runDir, 'run.json'), JSON.stringify({
    commit: execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(),
    startedAt: new Date().toISOString(), scope: 'Browser → Nest → disposable PostgreSQL/MinIO; HTTP AI gateway fixture',
    retries: 0, realModel: false,
  }, null, 2));
  console.log(`Journey reports: ${runDir}`);
  await run([...pnpm, 'exec', 'playwright', 'test', ...args], root, { NODE_ENV: 'production' });
} catch (error) {
  // Do not print environment or the database connection string on startup failure.
  console.error(error.message); process.exitCode = 1;
} finally {
  await cleanup();
  await cp(env.LUMI_JUNIT, join(runDir, 'junit.xml')).catch(() => {});
}
