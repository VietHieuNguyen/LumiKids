import { test, expect, login, childLogin, go, reload } from './support';

test('Giáo viên giao bài, bé hoàn thành và giáo viên xem kết quả', async ({ page, browser, baseURL }) => {
  test.setTimeout(120000); // Includes deliberate pacing through the real auth limiter.
  page.setDefaultTimeout(9000);
  await login(page, 'teacher1');
  await page.getByText('Lớp Hoa Nắng', { exact: true }).first().click();
  await page.waitForURL(/classrooms\/[^/]+/);
  await go(page, page.url().split('?')[0] + '/assignments/new');
  await page.getByRole('button', { name: 'Tiếp tục chọn trò' }).click();
  await page.getByRole('button', { name: /Xem giờ \(v1\)/ }).click();
  await page.getByRole('button', { name: 'Kiểm tra bài' }).click();
  const title = 'Thử thách đồng hồ';
  await page.locator('#title').fill(title);
  await page.getByRole('button', { name: 'Giao bài', exact: true }).click();
  await expect(page).toHaveURL(/assignments\/[a-f0-9-]{36}/);
  await expect(page.getByText('Bé Mây', { exact: true }).first()).toBeVisible();

  const child = await browser.newPage({ baseURL });
  child.setDefaultTimeout(9000);
  await childLogin(child, 'ANAB2342');
  const card = child.getByRole('article', { name: title });
  await card.getByRole('heading', { name: title }).click();
  await card.getByRole('link').click();
  await child.getByText('Bắt đầu', { exact: true }).first().click();
  await child.getByRole('button', { name: 'Kim giờ: lùi một nấc' }).press('Enter');
  const confirm = child.getByRole('button', { name: 'Xác nhận giờ' });
  await confirm.press('Enter');
  await expect(child.locator('.clock-dial')).toHaveAttribute('aria-label', /Kim giờ chỉ số 9/);
  await child.getByRole('button', { name: 'Kim phút: tiến một nấc' }).press('Enter');
  const saved = child.waitForResponse(r => r.url().endsWith('/events') && r.request().method() === 'POST');
  await confirm.press('Enter');
  const response = await saved;
  expect(response.ok()).toBe(true);
  const second = (await response.json()).data;
  expect(second.status).toBe('IN_PROGRESS');

  // The two authored questions are followed by a practice round from 5:00 to 4:00.
  await expect(child.locator('.clock-progress')).toHaveText('Câu 3/3');
  await expect(child.locator('.clock-dial')).toHaveAttribute('aria-label', /Kim giờ chỉ số 5/);
  await child.getByRole('button', { name: 'Kim giờ: lùi một nấc' }).press('Enter');
  const finished = child.waitForResponse(r => r.url().endsWith('/events') && r.request().method() === 'POST');
  await confirm.press('Enter');
  const finalResponse = await finished;
  expect(finalResponse.ok()).toBe(true);
  expect((await finalResponse.json()).data).toMatchObject({ sessionId: second.sessionId, status: 'COMPLETED' });
  await child.close();
  await reload(page);
  await expect(page.getByText('Hoàn thành', { exact: true })).toBeVisible();
  await expect(page.getByText(/1\/1 trò đã xong/)).toBeVisible();
});
