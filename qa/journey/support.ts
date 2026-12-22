import { test as base, expect, type Page } from '@playwright/test';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sanitizeTrace } from './fixtures/trace.mjs';

export { expect };
export const test = base.extend<{ safeTrace: void }>({
  safeTrace: [async ({ context }, use, info) => {
    await context.tracing.start({ screenshots: true, snapshots: true, sources: false });
    try { await use(); } finally {
      if (info.status === info.expectedStatus) await context.tracing.stop();
      else {
        const temporary = await mkdtemp(join(tmpdir(), 'lumikids-trace-'));
        const raw = join(temporary, 'raw.zip');
        try {
          await context.tracing.stop({ path: raw });
          const safe = info.outputPath('trace-sanitized.zip');
          await sanitizeTrace(raw, safe, Object.entries(process.env)
            .filter(([key]) => /PASSWORD|SECRET|TOKEN|DATABASE_URL|CHILD_DATA_KEY/.test(key)).map(([, value]) => value!));
          await info.attach('trace (HTTP headers and bodies removed)', { path: safe, contentType: 'application/zip' });
        } finally { await rm(temporary, { recursive: true, force: true }); }
      }
    }
  }, { auto: true }],
});
const tokens = new WeakMap<Page, string>();
const loginTimes: number[] = [];
const generationTimes: number[] = [];
const refreshTimes: number[] = [];
async function pace(times: number[], limit: number) {
  // Exercise production limits unchanged; wait for the real one-minute window between scenarios.
  while (times.length && Date.now() - times[0] >= 61_000) times.shift();
  if (times.length >= limit) {
    await new Promise(resolve => setTimeout(resolve, Math.max(1, 61_000 - (Date.now() - times[0]))));
    while (times.length && Date.now() - times[0] >= 61_000) times.shift();
  }
  times.push(Date.now());
}
export const paceGeneration = () => pace(generationTimes, 4);
export const apiURL = 'http://127.0.0.1:4415/api/v1';
export async function go(page: Page, path: string) {
  // Wait before issuing requests: delaying a route would spend the browser's real auth deadline.
  await pace(refreshTimes, 9);
  const restored = page.waitForResponse(r => r.url().endsWith('/auth/refresh-token') && r.request().method() === 'POST', { timeout: 90_000 });
  await page.goto(path);
  await restored;
}
export async function reload(page: Page) {
  await pace(refreshTimes, 9);
  const restored = page.waitForResponse(r => r.url().endsWith('/auth/refresh-token') && r.request().method() === 'POST', { timeout: 90_000 });
  await page.reload();
  await restored;
}

export async function login(page: Page, account: string) {
  await pace(loginTimes, 6);
  await go(page, '/login');
  await page.locator('#email').fill(`${account}@lumikids.local`);
  await page.locator('#password').fill(process.env[account.startsWith('guardian') ? 'SEED_GUARDIAN_PASSWORD' : 'SEED_TEACHER_PASSWORD']!);
  const response = page.waitForResponse(r => r.url().endsWith('/auth/login') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  const result = await response;
  expect(result.status()).toBe(200);
  tokens.set(page, (await result.json()).data.accessToken);
  await expect(page).toHaveURL(account.startsWith('guardian') ? /\/family/ : /\/teacher\/classrooms/);
}

export async function childLogin(page: Page, code: string) {
  await pace(loginTimes, 6);
  await go(page, '/login?mode=child');
  await page.getByLabel('Mã của con').fill(code);
  const response = page.waitForResponse(r => r.url().endsWith('/auth/child/login') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Vào chơi', exact: true }).click();
  const result = await response;
  expect(result.status()).toBe(200);
  tokens.set(page, (await result.json()).data.accessToken);
  await expect(page).toHaveURL(/\/child/);
}

export async function api(page: Page, path: string, method = 'GET', data?: unknown, status = 200) {
  const response = await page.request.fetch(apiURL + path, { method, data,
    headers: { authorization: `Bearer ${tokens.get(page)}`, 'x-csrf-protection': '1', origin: 'http://127.0.0.1:3415' } });
  expect(response.status(), `${method} ${path}`).toBe(status);
  return (await response.json()).data;
}

export async function fixtureMode(mode: 'ok' | 'quota' | 'timeout' | 'invalid') {
  const response = await fetch(`${process.env.LUMI_FIXTURE_URL}/__test/mode`, {
    method: 'POST', headers: { authorization: `Bearer ${process.env.LUMI_FIXTURE_CONTROL_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify({ mode }),
  });
  expect(response.ok).toBe(true);
}
export async function fixtureCalls(): Promise<{ path: string; requestId: string; attempt: number; mode: string }[]> {
  const response = await fetch(`${process.env.LUMI_FIXTURE_URL}/__test/calls`, {
    headers: { authorization: `Bearer ${process.env.LUMI_FIXTURE_CONTROL_TOKEN}` },
  });
  expect(response.ok).toBe(true);
  return response.json();
}

export async function playClock(page: Page, versionId: string, assignmentId: string) {
  try {
    const starting = page.waitForResponse(r => r.url().endsWith('/gameplay/sessions') && r.request().method() === 'POST', { timeout: 90_000 });
    await go(page, `/child/games/${versionId}?assignmentId=${assignmentId}`);
    const started = await starting;
    expect(started.status()).toBe(201);
    await page.getByText('Bắt đầu', { exact: true }).first().click();
    let completed;
    for (let i = 0; i < 5; i++) {
      await expect(page.locator('.clock-progress')).toHaveText(`Câu ${i + 1}/5`);
      await expect(page.getByRole('button', { name: 'Xác nhận giờ' })).toBeEnabled();
      await page.getByRole('button', { name: 'Kim giờ: lùi một nấc' }).press('Enter');
      const saved = page.waitForResponse(r => r.url().endsWith('/events') && r.request().method() === 'POST', { timeout: 15_000 });
      await page.getByRole('button', { name: 'Xác nhận giờ' }).press('Enter');
      const response = await saved;
      expect(response.ok()).toBe(true);
      completed = (await response.json()).data;
    }
    expect(completed.status).toBe('COMPLETED');
    return completed;
  } catch (error) {
    await test.info().attach('child-game-state', { body: await page.locator('body').innerText(), contentType: 'text/plain' });
    await test.info().attach('child-game-screen', { body: await page.screenshot(), contentType: 'image/png' });
    throw error;
  }
}

export function teacherChildPath(classId: string, childId: string) {
  return `/teacher/classrooms/${classId}/children/${childId}`;
}

export async function evidence(name: string, value: unknown) {
  // Only explicitly selected business data; never attach requests, cookies or login responses.
  await test.info().attach(name, { body: JSON.stringify(value, null, 2), contentType: 'application/json' });
}
