import { test, expect, login as loginAccount, go, reload } from './support';
import type { Page } from '@playwright/test';

async function login(page: Page, role: 'teacher' | 'guardian') {
  await loginAccount(page, role + '1');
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
  await go(page, '/teacher/lesson-plans');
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
  await reload(page);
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
  const dob = page.locator('#family-child-dob');
  await dob.fill(new Date().getFullYear() - 1 + '-01-01');
  await expect(page.getByText(/Con chưa đủ 3 tuổi/)).toBeVisible();
  await expect(submit).toBeDisabled();
  await page.getByRole('button', { name: 'Kiểm tra lại ngày sinh' }).click();
  await expect(dob).toBeFocused();
  await dob.fill(new Date().getFullYear() - 7 + '-01-01');
  await expect(page.getByText(/Con đã qua độ tuổi/)).toBeVisible();
  await expect(submit).toBeDisabled();
  await capture(page, 'birthday');
  await dob.fill(new Date().getFullYear() - 5 + '-04-16');
  await submit.click();
  await expect(page).toHaveURL(/tab=start/);
  await expect(page.getByRole('button', { name: /Chơi ngay · Xem giờ/ }).first()).toBeVisible();
  await responsive(page);
  await page.getByRole('link', { name: 'Bỏ qua', exact: true }).click();
  await expect(page).not.toHaveURL(/tab=start/);
  await expect(page).toHaveURL(/family\/children\/[a-f0-9-]{36}/);
  await expect(page.getByText('Bé Bông', { exact: true }).first()).toBeVisible();
  const question = page.getByRole('button', { name: 'Giải thích các chuẩn phát triển nhận thức' });
  await expect(question).toBeVisible();
  const help = page.getByRole('button', { name: 'Trợ giúp', exact: true });
  await help.click();
  await page.getByRole('button', { name: 'Tiếp theo' }).click();
  await page.getByRole('button', { name: 'Tiếp theo' }).click();
  const resultsAction = page.getByRole('button', { name: 'Xem kết quả', exact: true });
  await expect(resultsAction).toHaveCSS('text-decoration-line', 'none');
  await resultsAction.hover();
  await expect(resultsAction).toHaveCSS('text-decoration-line', 'none');
  await capture(page, 'guide');
  await page.getByRole('button', { name: 'Tiếp theo' }).click();
  await expect(page.getByText('Hiểu từng chuẩn')).toBeVisible();
  await capture(page, 'spotlight');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await help.click();
  await page.getByRole('button', { name: 'Thoát hướng dẫn', exact: true }).click();
  await question.click();
  const modal = page.getByRole('dialog');
  for (const code of [15, 16, 17]) {
    if (code !== 15) await modal.getByRole('button', { name: new RegExp('Chuẩn ' + code) }).click();
    await expect(modal.locator('[aria-expanded="true"]')).toHaveCount(1);
    await expect(modal.locator('[aria-expanded="true"]')).toContainText('Chuẩn ' + code);
    await capture(page, code === 15 ? 'standard' : 'standard' + code);
  }
  await modal.getByRole('button', { name: 'Mở tất cả' }).click();
  await expect(modal.locator('[aria-expanded="true"]')).toHaveCount(3);
  await capture(page, 'all');
  await modal.getByRole('button', { name: 'Thu gọn tất cả' }).click();
  await expect(modal.locator('[aria-expanded="true"]')).toHaveCount(0);
  await modal.getByText('Nguồn và phạm vi áp dụng').click();
  await expect(modal.getByText(/4222/)).toBeVisible();
  await modal.getByRole('button', { name: 'Đóng', exact: true }).click();
  await responsive(page);
  await help.click();
  await page.getByRole('button', { name: /Xem thông tin/ }).click();
  await expect(page.getByRole('tab', { name: 'Thông tin & Lớp' })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('button', { name: 'Sửa', exact: true }).click();
  await dob.fill(new Date().getFullYear() - 7 + '-01-01');
  const save = page.getByRole('button', { name: 'Lưu', exact: true });
  await expect(save).toBeDisabled();
  await page.getByRole('checkbox', { name: /Ngày sinh đã đúng/ }).check();
  await save.click();
  await page.getByRole('button', { name: 'Sửa ngày sinh' }).click();
  await dob.fill(new Date().getFullYear() - 4 + '-04-16');
  await save.click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Sửa ngày sinh' })).toHaveCount(0);
});

async function capture(page: Page, name: string) {
  for (const [width, height] of [
    [390, 844],
    [768, 1024],
    [320, 640],
    [1024, 768],
  ]) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth))
      .toBeLessThanOrEqual(0);
    if (name.startsWith('standard'))
      await page
        .locator('dialog [aria-expanded="true"]')
        .evaluate((el) => el.scrollIntoView({ block: 'nearest' }));
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
    if (name === 'guide' || name === 'spotlight') {
      const exit = page.getByRole('button', { name: 'Thoát hướng dẫn' });
      await expect(exit).toBeInViewport();
      const size = await exit.boundingBox();
      expect(Math.min(size!.width, size!.height)).toBeGreaterThanOrEqual(44);
      const rect = await page
        .getByRole('dialog')
        .getByRole('heading')
        .evaluate((el) => el.parentElement!.parentElement!.getBoundingClientRect().toJSON());
      expect(rect.left).toBeGreaterThanOrEqual(8);
      expect(rect.right).toBeLessThanOrEqual(width - 8);
      expect(rect.top).toBeGreaterThanOrEqual(0);
      expect(rect.bottom).toBeLessThanOrEqual(height);
    }
    if (process.env.LUMI_CAPTURE_DIR)
      await page.screenshot({
        path: process.env.LUMI_CAPTURE_DIR + '/' + name + '-' + width + '.png',
        animations: 'disabled',
      });
  }
}
