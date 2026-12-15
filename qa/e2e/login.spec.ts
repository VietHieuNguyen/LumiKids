import { expect, test } from '@playwright/test';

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
