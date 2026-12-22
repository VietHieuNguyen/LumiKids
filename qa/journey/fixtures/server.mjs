import { createServer } from 'node:http';
import { countingContent, lessonText } from './data.mjs';

/** Test double lives AFTER Nest: browser, authorization, metadata, PostgreSQL and MinIO are real. */
export async function startFixtures({ token, controlToken, port = 0 }) {
  let mode = 'ok';
  const calls = [];
  const server = createServer(async (req, res) => {
    const path = new URL(req.url, 'http://127.0.0.1').pathname;
    const json = (status, body) => {
      res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' });
      res.end(JSON.stringify(body));
    };
    if (req.method === 'GET' && path === '/health') return json(200, { ready: true });
    if (path.startsWith('/__test/')) {
      if (req.headers.authorization !== `Bearer ${controlToken}`) return json(403, {});
      if (path === '/__test/calls' && req.method === 'GET') return json(200, calls);
      if (path === '/__test/mode' && req.method === 'POST') {
        let body = ''; for await (const part of req) body += part;
        const value = JSON.parse(body).mode;
        if (!['ok', 'quota', 'timeout', 'invalid'].includes(value)) return json(400, {});
        mode = value;
        return json(200, { mode });
      }
      return json(404, {});
    }
    if (req.method !== 'POST' || req.headers.authorization !== `Bearer ${token}`) return json(403, {});
    try {
      let raw = ''; for await (const part of req) { raw += part; if (raw.length > 262144) return json(413, {}); }
      const body = JSON.parse(raw);
      // Only metadata needed by assertions. Never record prompts, credentials or child data.
      calls.push({ path, requestId: body.requestId, attempt: body.attempt, mode });
      if (path === '/v1/game-generation') {
        if (mode === 'timeout') return; // Real client deadline, socket closed during cleanup.
        if (mode === 'quota') return json(429, { error: { code: 'AI_QUOTA_EXCEEDED', retryable: false } });
        return json(200, { requestId: body.requestId, model: 'tc25-fixture', usage: null,
          gameContent: mode === 'invalid' ? { gameType: 'COUNTING' } : countingContent });
      }
      if (path === '/v1/lesson-plan-drafts') return json(200, {
        model: 'tc25-fixture', content: { title: `Khám phá ${body.topic}`, ...Object.fromEntries(
          ['objectives', 'preparation', 'evaluation'].map(key => [key, lessonText[key]])),
        blocks: [{ title: 'Chơi với đồng hồ', instruction: 'Trẻ chỉnh kim theo hướng dẫn của cô.', durationMinutes: body.durationMinutes, gameType: 'CLOCK_TIME' }] },
      });
      if (path === '/v1/lesson-section-rewrites') return json(200, { model: 'tc25-fixture', content: { text: lessonText.rewrite } });
      return json(404, {});
    } catch { return json(400, { error: 'INVALID_TEST_REQUEST' }); }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(port, '127.0.0.1', resolve); });
  return { url: `http://127.0.0.1:${server.address().port}`, close: () => new Promise(resolve => {
    server.closeAllConnections(); server.close(resolve);
  }) };
}
