import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { mkdtemp, rm } from 'node:fs/promises';
import { createWriteStream } from 'node:fs';
import { tmpdir } from 'node:os';
import { finished } from 'node:stream/promises';
import { gameContentSchema, lessonAiDraftContentSchema } from '../packages/shared/dist/index.js';
import { startFixtures } from './journey/fixtures/server.mjs';
import { sanitizeTrace } from './journey/fixtures/trace.mjs';

test('gateway fixture enforces its token and returns schema-valid game/lesson drafts', async () => {
  const server = await startFixtures({ token: 'internal-test-token', controlToken: 'controller-test-token' });
  try {
    const unauthorized = await fetch(server.url + '/v1/game-generation', { method: 'POST', body: '{}' });
    assert.equal(unauthorized.status, 403);
    const post = (path, body) => fetch(server.url + path, { method: 'POST',
      headers: { authorization: 'Bearer internal-test-token', 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const game = await (await post('/v1/game-generation', { requestId: 'request-1' })).json();
    assert.equal(game.requestId, 'request-1');
    assert.equal(gameContentSchema.parse(game.gameContent).gameType, 'COUNTING');
    const lesson = await (await post('/v1/lesson-plan-drafts', { topic: 'đồng hồ', durationMinutes: 25 })).json();
    assert.equal(lessonAiDraftContentSchema.parse(lesson.content).blocks[0].durationMinutes, 25);
    const mode = await fetch(server.url + '/__test/mode', { method: 'POST',
      headers: { authorization: 'Bearer controller-test-token' }, body: JSON.stringify({ mode: 'quota' }) });
    assert.equal(mode.status, 200);
    const quota = await post('/v1/game-generation', {});
    assert.equal(quota.status, 429);
    assert.equal((await quota.json()).error.retryable, false);
  } finally { await server.close(); }
});

test('sanitized trace preserves actions but removes credentials, network bodies and resource blobs', async () => {
  const require = createRequire(import.meta.url);
  const pw = createRequire(require.resolve('@playwright/test'));
  const { yauzl, yazl } = require(join(dirname(pw.resolve('playwright-core/package.json')), 'lib/zipBundle.js'));
  const directory = await mkdtemp(join(tmpdir(), 'lumikids-trace-check-'));
  try {
    const raw = join(directory, 'raw.zip'), safe = join(directory, 'safe.zip');
    const zip = new yazl.ZipFile();
    const output = createWriteStream(raw); zip.outputStream.pipe(output);
    zip.addBuffer(Buffer.from(JSON.stringify({ type: 'before', apiName: 'locator.fill',
      params: { value: 'private-password' }, headers: { authorization: 'Bearer hidden-token' },
      note: 'Bearer hidden-token', cookies: ['private-cookie'] }) + '\n'), '0.trace');
    zip.addBuffer(Buffer.from('private-password hidden-token private-cookie'), '0.network');
    zip.addBuffer(Buffer.from('private-password hidden-token'), 'resources/body.json');
    zip.addBuffer(Buffer.from([1, 2, 3]), 'resources/screenshot.jpeg');
    zip.end(); await finished(output);
    await sanitizeTrace(raw, safe, ['private-password', 'private-cookie']);
    const archive = await new Promise((resolve, reject) => yauzl.open(safe, { lazyEntries: true }, (e, value) => e ? reject(e) : resolve(value)));
    const entries = new Map();
    await new Promise((resolve, reject) => {
      archive.on('error', reject); archive.on('end', resolve);
      archive.on('entry', async entry => {
        try {
          const stream = await new Promise((ok, fail) => archive.openReadStream(entry, (e, value) => e ? fail(e) : ok(value)));
          const chunks = []; for await (const chunk of stream) chunks.push(chunk);
          entries.set(entry.fileName, Buffer.concat(chunks)); archive.readEntry();
        } catch (error) { reject(error); }
      }); archive.readEntry();
    });
    assert.equal(entries.has('resources/body.json'), false);
    assert.equal(entries.get('0.network').length, 0);
    assert.deepEqual(entries.get('resources/screenshot.jpeg'), Buffer.from([1, 2, 3]));
    const action = JSON.parse(entries.get('0.trace').toString());
    assert.equal(action.apiName, 'locator.fill');
    assert.equal(action.params.value, '[redacted]');
    for (const data of entries.values()) assert.doesNotMatch(data.toString(), /private-password|hidden-token|private-cookie/);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test('journey waits for the refresh budget before listening for game creation', async t => {
  const { go, startGame } = await import('./journey/support.ts?budget');
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'], now: 100000 });
  const events = [];
  const page = {
    goto: async () => events.push('navigate'),
    waitForResponse: async match => {
      const path = ['/auth/refresh-token', '/gameplay/sessions'].find(url =>
        match({ url: () => url, request: () => ({ method: () => 'POST' }) }));
      events.push(path);
      return { status: () => path === '/gameplay/sessions' ? 201 : 200,
        headers: () => ({ 'x-ratelimit-remaining': '1' }) };
    },
  };
  await go(page, '/family');
  events.length = 0;
  const game = startGame(page, 'version', 'assignment');
  await Promise.resolve();
  assert.deepEqual(events, []);
  t.mock.timers.tick(61000);
  await game;
  assert.deepEqual(events.slice(0, 2).sort(), ['/auth/refresh-token', '/gameplay/sessions']);
  assert.equal(events[2], 'navigate');
});

test('journey accepts anonymous login but reports broken sessions at navigation', async () => {
  const { go, reload } = await import('./journey/support.ts?auth');
  let status = 401;
  const page = {
    goto: async () => {}, reload: async () => {}, url: () => 'http://localhost/family',
    waitForResponse: async () => ({ status: () => status, headers: () => ({}) }),
  };
  await go(page, '/login?mode=child');
  await assert.rejects(go(page, '/family'), /401/);
  status = 429;
  await assert.rejects(reload(page), /429/);
});
