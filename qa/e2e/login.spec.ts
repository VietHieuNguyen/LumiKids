import { expect, test } from '@playwright/test';

// These are anonymous form/layout checks. Do not consume the real API's
// per-IP refresh budget before an authenticated journey on the same machine.
// The classroom journey continues to exercise real login and cookie refresh.
test.beforeEach(async ({ page }) => {
  await page.route(/\/api\/v1\/auth\/(?:child\/)?refresh-token(?:\?.*)?$/, async (route) => {
    const origin = route.request().headers().origin;
    const headers: Record<string, string> = {
      'access-control-allow-credentials': 'true',
      'access-control-allow-methods': 'POST, OPTIONS',
      'access-control-allow-headers': 'content-type, x-csrf-protection',
      ...(origin ? { 'access-control-allow-origin': origin } : {}),
    };
    if (route.request().method() === 'OPTIONS') {
      await route.fulfill({ status: 204, headers });
      return;
    }
    await route.fulfill({
      status: 401,
      headers,
      contentType: 'application/json',
      body: JSON.stringify({ code: 'UNAUTHORIZED', message: 'No test session.' }),
    });
  });
});

test('NFR-8 | Chuyển sang tài khoản trẻ và kiểm tra mã thiếu ký tự', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'Bé vào chơi' }).click();
  await page.getByLabel('Mã của con').fill('AB');
  await page.getByRole('button', { name: 'Vào chơi', exact: true }).click();
  await expect(page.locator('form').getByRole('alert')).toContainText('Mã có 8 kí tự');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole('button', { name: 'Người lớn' }).click();
  await expect(page.locator('#email')).toBeVisible();
  await expect(page.locator('form').getByRole('alert')).toHaveCount(0);
});

test('NFR-8 | Hiện và ẩn mật khẩu trên màn hình người lớn', async ({ page }) => {
  await page.goto('/login');
  const password = page.locator('#password');
  await expect(password).toHaveAttribute('type', 'password');
  await page.getByRole('button', { name: 'Hiện mật khẩu' }).click();
  await expect(password).toHaveAttribute('type', 'text');
  await page.getByRole('button', { name: 'Ẩn mật khẩu' }).click();
  await expect(password).toHaveAttribute('type', 'password');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
