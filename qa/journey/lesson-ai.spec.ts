import { test, expect, login, api, evidence, fixtureCalls, go, reload } from './support';
import { ids, lessonText } from './fixtures/data.mjs';
import type { Page } from '@playwright/test';

async function draftWithAI(page: Page, topic: string) {
  await go(page, '/teacher/lesson-plans');
  await page.locator('header').getByRole('button', { name: 'Soạn với AI', exact: true }).click();
  await page.getByLabel('Chủ đề', { exact: true }).fill(topic);
  await page.locator('#ai-ageGroupId').selectOption('AGE_5_6');
  await page.locator('#ai-skillCode').selectOption('16');
  await page.locator('#ai-durationMinutes').fill('25');
  const generated = page.waitForResponse(r => r.url().endsWith('/lesson-plans/ai-draft') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Tạo gợi ý', exact: true }).click();
  const response = await generated;
  expect(response.status()).toBe(200);
  const result = (await response.json()).data;
  expect((await fixtureCalls()).some(call => call.requestId === result.requestId && call.path === '/v1/lesson-plan-drafts')).toBe(true);
  await expect(page.getByRole('heading', { name: 'Xem bản nháp', exact: true })).toBeVisible();
  return result;
}

test('LESSON-01/03 | AI draft chưa lưu, gắn game, sửa đầy đủ và COMPLETE', async ({ page }) => {
  await login(page, 'teacher-lesson');
  const before = await api(page, '/teacher/lesson-plans');
  const draft = await draftWithAI(page, 'đồng hồ TC25');
  expect(await api(page, '/teacher/lesson-plans')).toEqual(before);
  await page.getByLabel('Trò chơi cho hoạt động 1').selectOption(ids.clock);
  await page.getByRole('button', { name: 'Lưu nháp và chỉnh sửa', exact: true }).click();
  await expect(page).toHaveURL(/lesson-plans\/[a-f0-9-]{36}$/);
  const planId = page.url().split('/').pop()!;
  await page.getByLabel('Tên giáo án', { exact: true }).fill('Đồng hồ đã duyệt TC25');
  const objectives = page.locator('#plan-objectives textarea');
  await expect(objectives).toHaveValue(lessonText.objectives);
  await objectives.fill('');
  await page.getByRole('button', { name: 'Hoàn thành', exact: true }).click();
  await expect(page.locator('main').getByRole('alert')).toContainText('cần điền');
  expect((await api(page, `/teacher/lesson-plans/${planId}`)).status).toBe('DRAFT');
  await objectives.fill('Mục tiêu đã được giáo viên xem xét.');
  const saved = page.waitForResponse(r => r.url().endsWith(`/lesson-plans/${planId}`) && r.request().method() === 'PUT');
  await page.getByRole('button', { name: 'Hoàn thành', exact: true }).click();
  expect((await saved).status()).toBe(200);
  await expect(page.getByRole('button', { name: 'Chuyển về nháp', exact: true }).first()).toBeEnabled();
  await reload(page);
  await expect(page.getByLabel('Tên giáo án', { exact: true })).toHaveValue('Đồng hồ đã duyệt TC25');
  await expect(objectives).toHaveValue('Mục tiêu đã được giáo viên xem xét.');
  const plan = await api(page, `/teacher/lesson-plans/${planId}`);
  expect(plan).toMatchObject({ status: 'COMPLETE', preparation: lessonText.preparation, evaluation: lessonText.evaluation });
  expect(plan.blocks[0].game.versionId).toBe(ids.clock);
  expect(plan.blocks[0].durationMinutes).toBe(25);
  await evidence('complete-lesson', { planId, requestId: draft.requestId, plan });
});

test('LESSON-02 | AI viết lại: hủy, thay nội dung, hoàn tác, lưu và mở lại', async ({ page }) => {
  await login(page, 'teacher-lesson');
  await draftWithAI(page, 'viết lại TC25');
  await page.getByRole('button', { name: 'Lưu nháp và chỉnh sửa', exact: true }).click();
  await expect(page).toHaveURL(/lesson-plans\/[a-f0-9-]{36}$/);
  const planId = page.url().split('/').pop()!;
  const section = page.locator('#plan-objectives');
  const text = section.locator('textarea');
  async function suggestion() {
    await section.getByRole('button', { name: 'AI viết lại: Mục tiêu', exact: true }).click();
    await section.getByLabel('Bạn muốn sửa thế nào? (tùy chọn)').fill('Viết rõ hơn');
    const response = page.waitForResponse(r => r.url().endsWith('/ai-rewrite') && r.request().method() === 'POST');
    await section.getByRole('button', { name: 'Tạo gợi ý', exact: true }).click();
    expect((await response).status()).toBe(200);
    await expect(section.getByText(lessonText.rewrite, { exact: true })).toBeVisible();
    await expect(text).toHaveValue(lessonText.objectives);
  }
  await suggestion();
  await section.getByRole('button', { name: 'Giữ nội dung cũ', exact: true }).click();
  await expect(text).toHaveValue(lessonText.objectives);
  await suggestion();
  await section.getByRole('button', { name: 'Thay nội dung', exact: true }).click();
  await expect(text).toHaveValue(lessonText.rewrite);
  await section.getByRole('button', { name: 'Hoàn tác', exact: true }).click();
  await expect(text).toHaveValue(lessonText.objectives);
  await suggestion();
  await section.getByRole('button', { name: 'Thay nội dung', exact: true }).click();
  expect((await api(page, `/teacher/lesson-plans/${planId}`)).objectives).toBe(lessonText.objectives);
  const saved = page.waitForResponse(r => r.url().endsWith(`/lesson-plans/${planId}`) && r.request().method() === 'PUT');
  await page.getByRole('button', { name: 'Lưu nháp', exact: true }).first().click();
  expect((await saved).status()).toBe(200);
  await expect(page.getByRole('button', { name: 'Lưu nháp', exact: true }).first()).toBeEnabled();
  await reload(page);
  await expect(text).toHaveValue(lessonText.rewrite);
  const plan = await api(page, `/teacher/lesson-plans/${planId}`);
  expect(plan).toMatchObject({ objectives: lessonText.rewrite, preparation: lessonText.preparation, evaluation: lessonText.evaluation });
  await evidence('rewritten-lesson', { planId, objectives: plan.objectives, preparation: plan.preparation, evaluation: plan.evaluation });
});
