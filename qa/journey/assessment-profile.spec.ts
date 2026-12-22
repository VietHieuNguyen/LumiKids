import { test, expect, login, childLogin, api, playClock, teacherChildPath, evidence, go, reload } from './support';
import { ids } from './fixtures/data.mjs';
import { sessionEvidence, scoringEvidence } from './fixtures/evidence.mjs';

test('ASSESS-01 RESILIENCE-01 | mất phản hồi sau commit, gửi lại không nhân đôi, thiếu bằng chứng', async ({ page, browser, baseURL }) => {
  await childLogin(page, 'FRES2345');
  let lost = false;
  let batch: unknown;
  await page.route('**/gameplay/sessions/*/events', async route => {
    if (route.request().method() !== 'POST' || lost) return route.continue();
    lost = true;
    batch = route.request().postDataJSON();
    const response = await route.fetch();
    expect(response.status()).toBe(200); // Commit happened; only the acknowledgement is lost.
    await route.abort('connectionfailed');
  });
  const result = await playClock(page, ids.clock, ids.freshAssignment);
  expect(lost).toBe(true);
  const duplicate = await api(page, `/gameplay/sessions/${result.sessionId}/events`, 'POST', batch);
  expect(duplicate).toMatchObject({ status: 'COMPLETED', accepted: 0 });
  expect(duplicate.duplicates).toBeGreaterThan(0);
  const stored = await sessionEvidence(result.sessionId);
  expect(stored.session).toMatchObject({ childId: ids.freshChild, status: 'COMPLETED', eventCount: 5,
    _count: { interactions: 5 }, evaluation: { score: 100, minimumItemsMet: true, ruleVersion: 'ce-score-v3' },
    performance: { attemptCount: 5, criterionCode: '49', criterionPerformance: { totalScoredItems: 5, firstAttemptCorrectCount: 5, hintCount: 0 } } });
  const teacher = await browser.newPage({ baseURL });
  try {
    await login(teacher, 'teacher-assessment');
    await go(teacher, teacherChildPath(ids.classroom, ids.freshChild));
    await expect(teacher.getByRole('heading', { name: 'Hồ sơ phát triển', exact: true })).toBeVisible();
    const profile = await api(teacher, `${teacherChildPath(ids.classroom, ids.freshChild)}/assessment-profile`);
    expect(profile.profiles[0].criteria.find((c: { criterionCode: string }) => c.criterionCode === '49')).toMatchObject({
      scoreCS: null, level: 'LEVEL_0', evidenceSessionCount: 1, evidenceTaskCount: 5,
    });
    await expect(teacher.getByText('Chưa đủ dữ liệu', { exact: true }).first()).toBeVisible();
    await evidence('fresh-profile-and-deduplication', { profile, stored, duplicate });
  } finally { await teacher.close(); }
});

test('ASSESS-02 | đủ 3 lượt, 3 ngày, 2 bộ nội dung, 15 câu → CS 100/Mức 4 và Adaptive', async ({ page, browser, baseURL }) => {
  await childLogin(page, 'ASMT2345');
  const result = await playClock(page, ids.clock, ids.evidenceAssignment);
  const teacher = await browser.newPage({ baseURL });
  const guardian = await browser.newPage({ baseURL });
  try {
    await login(teacher, 'teacher-assessment');
    await go(teacher, teacherChildPath(ids.classroom, ids.evidenceChild));
    const path = `${teacherChildPath(ids.classroom, ids.evidenceChild)}/assessment-profile`;
    await expect.poll(async () => {
      const response = await api(teacher, path);
      return response.profiles[0]?.criteria.find((c: { criterionCode: string }) => c.criterionCode === '49')?.level;
    }).toBe('LEVEL_4');
    const profile = await api(teacher, path);
    const criterion = profile.profiles[0].criteria.find((c: { criterionCode: string }) => c.criterionCode === '49');
    expect(criterion).toMatchObject({ scoreCS: 100, level: 'LEVEL_4', evidenceSessionCount: 3,
      evidenceDayCount: 3, evidenceContentSetCount: 2, evidenceTaskCount: 15 });
    // The other criteria are untested: a high single criterion must not imply a high CDP.
    expect(profile.profiles[0]).toMatchObject({ scoreCDP: null, level: 'LEVEL_0' });
    const stored = await scoringEvidence(ids.evidenceChild);
    expect(stored.evaluations).toBe(3);
    expect(stored.adaptive).toEqual(expect.arrayContaining([expect.objectContaining({ criterionCode: '49', targetDifficulty: 'MEDIUM' })]));
    await teacher.getByRole('tab', { name: 'Xu hướng', exact: true }).click();
    await expect(teacher.getByRole('heading', { name: 'Xu hướng theo thời gian', exact: true })).toBeVisible();
    const trend = await api(teacher, path + '/trend');
    expect(trend.trends.find((t: { ageGroup: string }) => t.ageGroup === '5-6').points).toHaveLength(3);
    await login(guardian, 'guardian-linked');
    await go(guardian, `/family/children/${ids.evidenceChild}`);
    await expect(guardian.getByRole('heading', { name: 'Hồ sơ phát triển', exact: true })).toBeVisible();
    const family = await api(guardian, `/family/children/${ids.evidenceChild}/assessment-profile`);
    expect(family.profiles).toEqual(profile.profiles);
    await evidence('sufficient-profile', { sessionId: result.sessionId, criterion, trend, stored });
  } finally { await teacher.close(); await guardian.close(); }
});

test('ASSESS-03 | nhận xét nháp riêng, phát hành cho phụ huynh, không đổi điểm', async ({ page, browser, baseURL }) => {
  await login(page, 'teacher-assessment');
  const before = await scoringEvidence(ids.freshChild);
  await go(page, teacherChildPath(ids.classroom, ids.freshChild));
  await page.getByRole('tab', { name: 'Nhận xét', exact: true }).click();
  await page.getByRole('button', { name: '+ Viết nhận xét', exact: true }).click();
  const text = 'Bé chủ động quan sát đồng hồ và trao đổi cùng cô TC25.';
  await page.getByLabel('Nội dung nhận xét', { exact: true }).fill(text);
  const created = page.waitForResponse(r => r.url().endsWith('/assessments') && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Lưu bản nháp', exact: true }).click();
  const response = await created;
  expect(response.status()).toBe(201);
  const note = (await response.json()).data;
  const guardian = await browser.newPage({ baseURL });
  try {
    await login(guardian, 'guardian-linked');
    await go(guardian, `/family/children/${ids.freshChild}`);
    await expect(guardian.getByRole('heading', { name: 'Hồ sơ phát triển', exact: true })).toBeVisible();
    expect(await api(guardian, `/family/children/${ids.freshChild}/teacher-notes`)).toEqual([]);
    await expect(guardian.getByText(text, { exact: true })).toHaveCount(0);
    const published = page.waitForResponse(r => r.url().endsWith(`/assessments/${note.assessmentId}/publish`) && r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Phát hành gửi phụ huynh', exact: true }).click();
    expect((await published).status()).toBe(200);
    await reload(guardian);
    await expect(guardian.getByText(text, { exact: true })).toBeVisible();
    const notes = await api(guardian, `/family/children/${ids.freshChild}/teacher-notes`);
    expect(notes).toEqual(expect.arrayContaining([expect.objectContaining({ assessmentId: note.assessmentId, status: 'PUBLISHED', content: text })]));
    expect(await scoringEvidence(ids.freshChild)).toEqual(before);
    await evidence('published-note', { assessmentId: note.assessmentId, notes, scoringUnchanged: true });
  } finally { await guardian.close(); }
});
