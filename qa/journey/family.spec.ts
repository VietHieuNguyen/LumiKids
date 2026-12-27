import { test, expect, login, childLogin, api, playClock, teacherChildPath, evidence, go, reload } from './support';
import { ids } from './fixtures/data.mjs';
import { scoringEvidence, sessionEvidence } from './fixtures/evidence.mjs';

test('FAMILY-01 | phụ huynh chọn game FAMILY, con chơi, lịch sử đúng và không tính điểm', async ({ page, browser, baseURL }) => {
  await login(page, 'guardian-family');
  const before = await scoringEvidence(ids.familyChild);
  const profileBefore = await api(page, `/family/children/${ids.familyChild}/assessment-profile`);
  await go(page, `/family/children/${ids.familyChild}`);
  await expect(page.getByText('Con chưa có lượt chơi nào.', { exact: true })).toBeVisible();
  await page.getByRole('tab', { name: 'Tạo trò riêng', exact: true }).click();
  const createActivity = page.waitForResponse(r => r.url().endsWith(`/children/${ids.familyChild}/activities`) && r.request().method() === 'POST');
  await page.getByRole('button', { name: /Đồng hồ E2E FAMILY 4/ }).click();
  const response = await createActivity;
  expect(response.status()).toBe(201);
  const assignment = (await response.json()).data;
  const child = await browser.newPage({ baseURL });
  try {
    await childLogin(child, 'FMMY2345');
    const result = await playClock(child, ids.familyClock, assignment.assignmentId);
    await go(page, `/family/children/${ids.familyChild}`);
    await page.getByRole('tab', { name: 'Tạo trò riêng', exact: true }).click();
    await expect(page.getByText(/Đồng hồ E2E FAMILY 4/).first()).toBeVisible();
    const history = await api(page, `/family/children/${ids.familyChild}/play-sessions?scope=FAMILY`);
    expect(history.items).toEqual(expect.arrayContaining([expect.objectContaining({ sessionId: result.sessionId, status: 'COMPLETED' })]));
    const stored = await sessionEvidence(result.sessionId);
    expect(stored.session).toMatchObject({ childId: ids.familyChild, versionId: ids.familyClock, status: 'COMPLETED', eventCount: 5 });
    expect(stored.session.evaluation).toBeNull();
    expect(stored.session.performance.criterionCode).toBeNull();
    expect(await scoringEvidence(ids.familyChild)).toEqual(before);
    expect((await api(page, `/family/children/${ids.familyChild}/assessment-profile`)).profiles).toEqual(profileBefore.profiles);
    await page.getByRole('button', { name: /Không tính chỉ số/ }).click();
    await expect(page.getByText('Kết quả luyện', { exact: true })).toBeVisible();
    await expect(page.getByText('5/5', { exact: true })).toBeVisible();
    await evidence('family-practice', { assignmentId: assignment.assignmentId, stored, scoringUnchanged: true });
  } finally { await child.close(); }
});

test('FAMILY-02 | mã mời, thiếu consent bị chặn, giáo viên duyệt rồi rút chia sẻ', async ({ page, browser, baseURL }) => {
  await login(page, 'teacher-invite');
  await go(page, `/teacher/classrooms/${ids.inviteClass}?tab=families`);
  await page.getByRole('button', { name: /Tạo mã mời|Tạo lời mời/ }).first().click();
  const issued = page.waitForResponse(r => r.url().endsWith('/invites') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Tạo lời mời', exact: true }).click();
  const issuedResponse = await issued;
  expect(issuedResponse.status()).toBe(201);
  const invitation = (await issuedResponse.json()).data;
  await page.getByRole('button', { name: 'Xong', exact: true }).click();
  const guardian = await browser.newPage({ baseURL });
  try {
    await login(guardian, 'guardian-join');
    await go(guardian, `/family/join?code=${encodeURIComponent(invitation.code)}&childId=${ids.joinChild}`);
    await expect(guardian.getByText('Lớp Mã Mời E2E', { exact: true })).toBeVisible();
    await guardian.getByRole('radio', { name: /Bé Xin Vào Lớp/ }).check();
    const send = guardian.getByRole('button', { name: 'Gửi yêu cầu vào lớp', exact: true });
    await expect(send).toBeDisabled();
    await api(guardian, '/family/join-requests', 'POST', { code: invitation.code, childId: ids.joinChild }, 400);
    expect((await api(page, `/teacher/classrooms/${ids.inviteClass}/join-requests`)).items).toEqual([]);
    await guardian.getByRole('checkbox', { name: /Tôi là người giám hộ/ }).check();
    await send.click();
    await expect(guardian.getByText('Đang chờ giáo viên duyệt', { exact: true })).toBeVisible();
    await reload(page);
    await page.getByRole('button', { name: 'Duyệt vào lớp', exact: true }).click();
    await expect(page.getByText('Không có yêu cầu nào đang chờ.', { exact: true })).toBeVisible();
    await go(guardian, `/family/children/${ids.joinChild}`);
    await guardian.getByRole('tab', { name: 'Thông tin & Lớp', exact: true }).click();
    await expect(guardian.getByText('Lớp Mã Mời E2E', { exact: true }).first()).toBeVisible();
    await go(page, teacherChildPath(ids.inviteClass, ids.joinChild));
    await expect(page.getByRole('heading', { name: 'Hồ sơ phát triển', exact: true })).toBeVisible();
    guardian.once('dialog', dialog => dialog.accept());
    await guardian.getByRole('button', { name: /Rời lớp/ }).click();
    await expect(guardian.getByText('Lớp Mã Mời E2E', { exact: true })).toHaveCount(0);
    await api(page, `${teacherChildPath(ids.inviteClass, ids.joinChild)}/assessment-profile`, 'GET', undefined, 404);
    await evidence('consent-lifecycle', { childId: ids.joinChild, classId: ids.inviteClass, approvedThenWithdrawn: true });
  } finally { await guardian.close(); }
});

test('FAMILY-03 | phụ huynh/giáo viên khác không đọc hồ sơ, lịch sử hay nhận xét', async ({ page, browser, baseURL }) => {
  await login(page, 'guardian-other');
  for (const path of ['assessment-profile', 'assessment-profile/trend', 'play-sessions', 'teacher-notes'])
    await api(page, `/family/children/${ids.freshChild}/${path}`, 'GET', undefined, 404);
  await go(page, `/family/children/${ids.freshChild}`);
  await expect(page.getByText('Hồ sơ này không có trong danh sách con của bạn.', { exact: true })).toBeVisible();
  await expect(page.getByText('Bé Điểm Mới', { exact: true })).toHaveCount(0);
  const teacher = await browser.newPage({ baseURL });
  try {
    await login(teacher, 'teacher-other');
    await api(teacher, `${teacherChildPath(ids.classroom, ids.freshChild)}/assessment-profile`, 'GET', undefined, 404);
    await evidence('unrelated-access', { guardianStatuses: [404, 404, 404, 404], teacherStatus: 404 });
  } finally { await teacher.close(); }
});

test('FAMILY-04 | bìa WebP và ba câu đếm chỉ lưu một kết quả', async ({ page: guardian, browser, baseURL }) => {
  await login(guardian, 'guardian-counting');
  await go(guardian, `/family/children/${ids.countingChild}`);
  const cover = guardian.waitForResponse(r => r.url().endsWith(`/${ids.familyCounting}/assets/${ids.asset}/thumbnail`));
  await guardian.getByRole('tab', { name: 'Tạo trò riêng', exact: true }).click();
  const image = await cover;
  expect(image.status()).toBe(200);
  expect(image.headers()['content-type']).toContain('image/webp');
  expect(image.headers()['cache-control']).toContain('private');
  const creating = guardian.waitForResponse(r => r.url().endsWith(`/children/${ids.countingChild}/activities`) && r.request().method() === 'POST');
  await guardian.getByRole('button', { name: /Đếm bóng E2E/ }).click();
  const assignment = (await (await creating).json()).data;
  const page = await browser.newPage({ baseURL });
  try {
    await childLogin(page, 'CNTT2345');
    const starting = page.waitForResponse(r => r.url().endsWith('/gameplay/sessions') && r.request().method() === 'POST');
    await go(page, `/child/games/${ids.familyCounting}?assignmentId=${assignment.assignmentId}`);
    const session = (await (await starting).json()).data;
    expect(session.practiceVersion).toBe(2);
    await page.getByText('Bắt đầu', { exact: true }).first().click();
    for (const [index, count] of [2, 1, 3].entries()) {
      await expect(page.locator('.counting-progress')).toHaveText(`Câu ${index + 1}/3`);
      const progress = page.getByRole('progressbar', { name: 'Tiến độ hoàn thành' });
      await expect(progress).toHaveAttribute('aria-valuenow', String(index));
      if (index === 1) {
        await page.setViewportSize({ width: 280, height: 490 });
        await expect(page.getByText('Hiện trò chơi không hỗ trợ trên màn hình này.')).toBeVisible();
        await expect(page.locator('.game-forest-scene fieldset')).toHaveJSProperty('disabled', true);
        await expect(page.locator('.game-forest-scene button').first()).toBeDisabled();
        for (const [width, height] of [[320, 568], [568, 320], [360, 640], [390, 844], [820, 1180]]) {
          await page.setViewportSize({ width, height });
          await expect(progress).toHaveAttribute('aria-valuenow', '1');
          await expect(progress.locator('svg')).toHaveCount(3);
          for (const star of await progress.locator('svg').all()) {
            await expect(star).toBeInViewport({ ratio: 0.99 });
            expect((await star.boundingBox())?.width).toBeGreaterThanOrEqual(16);
          }
          const controls = page.locator('.game-picture-only > header');
          const count = controls.locator('.game-progress-count');
          await expect(count).toHaveText('1/3');
          await expect.poll(() => count.evaluate(el => {
            const box = el.getBoundingClientRect();
            return !Array.from(el.closest('header')!.querySelectorAll('button')).some(button => {
              const b = button.getBoundingClientRect();
              return b.left < box.right && b.right > box.left && b.top < box.bottom && b.bottom > box.top;
            });
          })).toBe(true);
        }
        await page.getByRole('button', { name: 'Tạm nghỉ' }).click();
        const rest = page.getByRole('dialog', { name: 'Tạm nghỉ' });
        await expect(rest.getByRole('link', { name: 'Dừng và về danh sách' })).toHaveAttribute('href', '/child/games');
        await rest.getByRole('button', { name: 'Chơi tiếp' }).click();
        await expect(progress).toHaveAttribute('aria-valuenow', '1');
      }
      const saved = page.waitForResponse(r => r.url().endsWith('/events') && r.request().method() === 'POST');
      await page.getByRole('button', { name: 'Chọn đáp án ' + count, exact: true }).click();
      const result = (await (await saved).json()).data;
      expect(result.sessionId).toBe(session.sessionId);
      expect(result.status).toBe(index === 2 ? 'COMPLETED' : 'IN_PROGRESS');
    }
    const stored = await sessionEvidence(session.sessionId);
    expect(stored.session).toMatchObject({
      eventCount: 3, evaluation: null, performance: { criterionPerformance: { totalScoredItems: 3, firstAttemptCorrectCount: 3 } },
    });
  } finally { await page.close(); }
});
