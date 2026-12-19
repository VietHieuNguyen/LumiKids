import { test, expect, type Page } from '@playwright/test';

async function login(page: Page, role: 'teacher' | 'guardian') {
  await page.goto('/login');
  await page.locator('#email').fill(role + '1@lumikids.local');
  await page.locator('#password').fill(process.env['SEED_' + role.toUpperCase() + '_PASSWORD']!);
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page).toHaveURL(role === 'teacher' ? /\/teacher\/classrooms/ : /\/family/);
}
async function responsive(page: Page) {
  for (const [width, height] of [
    [390, 844],
    [768, 1024],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
      .toBeLessThanOrEqual(0);
  }
}
test('UC-AI-02 UC-AI-04 | Giáo viên tạo, sửa, lưu và mở lại bản nháp', async ({ page }) => {
  await login(page, 'teacher');
  await page.goto('/teacher/lesson-plans');
  await page.getByRole('button', { name: /Tạo giáo án/ }).click();
  await page.locator('#plan-title').fill('Bé đếm');
  await page.getByRole('button', { name: 'Tạo và soạn' }).click();
  await expect(page).toHaveURL(/lesson-plans\/[a-f0-9-]{36}/);
  const title = page.getByLabel('Tên giáo án', { exact: true });
  await expect(title).toHaveValue('Bé đếm');
  await responsive(page);
  await title.fill('Bé đếm hoa');
  const saved = page.waitForResponse(
    (r) => r.request().method() === 'PUT' && r.url().includes('/teacher/lesson-plans/'),
  );
  await page.getByRole('button', { name: 'Lưu nháp', exact: true }).first().click();
  expect((await saved).status()).toBe(200);
  await page.reload();
  await expect(title).toHaveValue('Bé đếm hoa');
  await page.getByRole('link', { name: 'Trình chiếu', exact: true }).first().click();
  await expect(page.getByRole('heading', { name: 'Bé đếm hoa', exact: true }).first()).toBeVisible();
});
test('FR-4.4 | Phụ huynh tạo và mở hồ sơ trẻ từ trang gia đình', async ({ page }) => {
  await login(page, 'guardian');
  const add = page.getByRole('button', { name: 'Thêm hồ sơ con' });
  await expect(add).toBeVisible();
  await responsive(page);
  await add.click();
  const submit = page.getByRole('button', { name: 'Thêm hồ sơ', exact: true });
  await expect(submit).toBeDisabled();
  await page.locator('#family-child-name').fill('Bé Bông');
  await page.locator('#family-child-dob').fill(new Date().getFullYear() - 5 + '-04-16');
  await submit.click();
  await page.getByRole('link', { name: /Bé Bông/ }).click();
  await expect(page).toHaveURL(/family\/children\/[a-f0-9-]{36}/);
  await expect(page.getByText('Bé Bông', { exact: true }).first()).toBeVisible();
});
