import { test, expect, login, api, fixtureMode, fixtureCalls, evidence, paceGeneration, go } from './support';
import { countingContent } from './fixtures/data.mjs';
import type { Page } from '@playwright/test';

async function openCreator(page: Page) {
  await go(page, '/teacher/games/create');
  await page.getByRole('button', { name: 'Bắt đầu tạo', exact: true }).click();
  await page.getByLabel('2. Mô tả trò chơi').fill('Đếm 2 quả bóng đỏ, chọn đáp án đúng từ 3 lựa chọn.');
}
async function generate(page: Page) {
  await paceGeneration();
  const response = page.waitForResponse(r => r.url().endsWith('/game-generation/generate') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Tạo trò chơi', exact: true }).click();
  return response;
}

test.afterEach(async () => { await fixtureMode('ok'); });

test('GAME-01 | COUNTING qua gateway, preview, duyệt, lưu và mở lại', async ({ page }) => {
  await login(page, 'teacher-game');
  await fixtureMode('ok');
  const before = await api(page, '/game-library?gameType=COUNTING');
  await openCreator(page);
  const generated = await generate(page);
  expect(generated.status()).toBe(200);
  const result = (await generated.json()).data;
  const { instruction: _instruction, ...expected } = countingContent;
  expect(result.gameContent).toMatchObject(expected);
  expect(result.gameContent.instruction).toBe('Bé hãy đếm tất cả các hình rồi chạm vào số đúng nhé!');
  expect(result.generation.model).toBe('tc25-fixture');
  expect((await fixtureCalls()).some(call => call.requestId === result.generation.requestId)).toBe(true);
  expect(await api(page, '/game-library?gameType=COUNTING')).toEqual(before);
  await api(page, '/game-library', 'POST', { saveRequestId: crypto.randomUUID(), ageGroupId: 'AGE_5_6',
    difficulty: 'EASY', description: 'Chưa duyệt', content: result.gameContent,
    previewToken: result.generation.preview.token, reviewConfirmed: false }, 400);
  await page.getByRole('radio', { name: 'Dễ', exact: true }).check();
  const save = page.getByRole('button', { name: 'Lưu phiên bản vào kho', exact: true });
  await page.getByRole('radio', { name: /5.*6/ }).check();
  await expect(save).toBeDisabled();
  const images = page.getByRole('region', { name: 'Khu vực Preview' }).locator('img');
  await expect.poll(() => images.evaluateAll(imgs => imgs.filter(img => (img as HTMLImageElement).naturalWidth > 0).length)).toBeGreaterThan(0);
  const preview = page.getByRole('region', { name: 'Khu vực Preview' });
  await preview.getByRole('button', { name: 'Chọn đáp án 1', exact: true }).click();
  await expect(preview.getByRole('button', { name: 'Chọn đáp án 1', exact: true })).toHaveAttribute('data-result', 'incorrect');
  await preview.getByRole('button', { name: 'Chọn đáp án 2', exact: true }).click();
  await expect(preview.getByRole('button', { name: 'Chọn đáp án 2', exact: true })).toHaveAttribute('data-result', 'correct');
  await page.getByRole('checkbox', { name: /Tôi đã kiểm tra hình ảnh/ }).check();
  await expect(save).toBeEnabled();
  const saved = page.waitForResponse(r => r.url().includes('/game-library') && r.request().method() === 'POST');
  await save.click();
  const response = await saved;
  expect(response.ok()).toBe(true);
  const game = (await response.json()).data;
  await expect(page.getByRole('status').filter({ hasText: 'Đã lưu' })).toBeVisible();
  await go(page, `/teacher/games/${game.versionId}`);
  await expect(page.getByText('Đếm số lượng', { exact: true }).first()).toBeVisible();
  const detail = await api(page, `/game-library/${game.versionId}`);
  expect(detail.content).toEqual(result.gameContent);
  expect(detail).toMatchObject({ ageGroup: { ageGroupId: 'AGE_5_6' }, difficulty: 'EASY', scope: 'LIBRARY' });
  await evidence('saved-game', { versionId: game.versionId, content: detail.content, generationRequestId: result.generation.requestId });
});

for (const mode of ['quota', 'timeout', 'invalid'] as const) {
  test(`GAME-02 | AI ${mode}: báo lỗi, không lưu version và có thể thử lại`, async ({ page }) => {
    await login(page, 'teacher-game');
    const before = await api(page, '/game-library?gameType=COUNTING');
    await fixtureMode(mode);
    await openCreator(page);
    const beforeCalls = (await fixtureCalls()).length;
    const response = await generate(page);
    expect(response.ok()).toBe(false);
    const failure = await response.json();
    expect(failure.code).toBe(mode === 'quota' ? 'AI_QUOTA_EXCEEDED' : mode === 'timeout' ? 'AI_TIMEOUT' : 'AI_OUTPUT_INVALID');
    const attempts = (await fixtureCalls()).slice(beforeCalls).filter(call => call.path === '/v1/game-generation');
    expect(attempts.map(call => call.attempt)).toEqual(mode === 'quota' ? [1] : [1, 2]);
    await expect(page.getByRole('button', { name: /Mở mô tả/ })).toBeVisible();
    expect(await api(page, '/game-library?gameType=COUNTING')).toEqual(before);
    await fixtureMode('ok');
    // Failed generation keeps the editor dialog open; retry there, without clicking its backdrop.
    if (!(await page.getByRole('dialog', { name: 'Thiết kế trò chơi', exact: true }).isVisible()))
      await page.getByRole('button', { name: /Mở mô tả/ }).click();
    const retry = await generate(page);
    expect(retry.status()).toBe(200);
    await expect(page.getByRole('radio', { name: 'Dễ', exact: true })).toBeVisible();
    await evidence('ai-error-recovery', { mode, code: failure.code });
  });
}
