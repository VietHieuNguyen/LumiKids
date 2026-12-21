import { expect, test, type Route } from '@playwright/test';

function corsHeaders(route: Route) {
  const origin = route.request().headers().origin;
  return {
    'access-control-allow-credentials': 'true',
    'access-control-allow-methods': 'POST, OPTIONS',
    'access-control-allow-headers': 'content-type, x-csrf-protection',
    ...(origin ? { 'access-control-allow-origin': origin } : {}),
  };
}

// These are anonymous form/layout checks. Do not consume the real API's
// per-IP refresh budget before an authenticated journey on the same machine.
// The classroom journey continues to exercise real login and cookie refresh.
test.beforeEach(async ({ page }) => {
  await page.route(/\/api\/v1\/auth\/(?:child\/)?refresh-token(?:\?.*)?$/, async (route) => {
    const headers = corsHeaders(route);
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

test('Đổi người dùng trên máy chung xóa thông tin đã nhập và ẩn mật khẩu', async ({ page }) => {
  await page.goto('/login');
  await page.locator('#email').fill('demo@example.invalid');
  await page.locator('#password').fill('demo');
  await page.getByRole('button', { name: 'Hiện mật khẩu' }).click();
  await page.getByRole('button', { name: 'Bé vào chơi' }).click();
  await page.getByLabel('Mã của con').fill('ABCD2345');
  await page.getByRole('button', { name: 'Người lớn' }).click();
  await expect(page.locator('#password')).toHaveAttribute('type', 'password');
  await expect(page.locator('#password')).toHaveValue('');
  await expect(page.locator('#email')).toHaveValue('');
  await page.getByRole('button', { name: 'Bé vào chơi' }).click();
  await expect(page.getByLabel('Mã của con')).toHaveValue('');
});

test('Mã của trẻ có khoảng trắng vẫn nhận đủ tám ký tự', async ({ page }) => {
  await page.goto('/login?mode=child');
  const code = page.getByLabel('Mã của con');
  await code.fill(' abcd - 2345 ');
  await expect(code).toHaveValue('ABCD-2345');
});

for (const child of [false, true]) {
  test(`Đăng nhập ${child ? 'trẻ' : 'người lớn'} cho phép thử lại khi máy chủ không phản hồi`, async ({ page }) => {
    // Shorten only the 12s auth deadline in the browser matrix.
    await page.addInitScript(() => {
      const timeout = AbortSignal.timeout.bind(AbortSignal);
      AbortSignal.timeout = ms => timeout(ms === 12000 ? 800 : ms);
    });
    let attempts = 0;
    await page.route(/\/api\/v1\/auth\/(?:child\/)?login$/, async route => {
      if (route.request().method() === 'OPTIONS') return route.fulfill({
        status: 204,
        headers: corsHeaders(route),
      });
      if (++attempts === 1) return; // Hold the first request until the browser cancels it.
      await route.abort('failed');
    });
    await page.goto(child ? '/login?mode=child' : '/login');
    if (child) await page.getByLabel('Mã của con').fill('ABCD2345');
    else {
      await page.locator('#email').fill('demo@example.invalid');
      await page.locator('#password').fill('demo');
    }
    const submit = page.locator('form button[type=submit]');
    await submit.click();
    await expect(submit).toBeDisabled();
    const alert = page.locator('form').getByRole('alert');
    await expect(alert).toContainText('quá lâu');
    await expect(submit).toBeEnabled();
    expect(attempts).toBe(1);
    await submit.click();
    await expect(alert).toContainText('kết nối');
    expect(attempts).toBe(2);
  });
}
