const ids = require('./ids.json'),
  { login } = require('./probe.cjs');
require('./browser.cjs')(async (p, base) => {
  await login(p, 'child');
  await p.goto(base + '/child/games/' + ids.versionId + '?assignmentId=' + ids.home);
  await p
    .getByText('Bắt đầu', { exact: true })
    .first()
    .click({ timeout: 5000 })
    .catch(() => {});
  await p.waitForTimeout(750);
  for (const [width, height] of [
    [1440, 960],
    [390, 844],
    [1366, 768],
    [1536, 1152],
  ]) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(300);
    console.log(
      width,
      await p.locator('.clock-dial').boundingBox(),
      await p.locator('.clock-dial-wrap').boundingBox(),
    );
  }
  await p.setViewportSize({ width: 1440, height: 960 });
  const shot = async (i, title) => {
    const file = 'child-' + i;
    await p.screenshot({ path: 'evidence/' + file + '.png', fullPage: true });
    const text = await p.locator('body').innerText();
    require('fs').writeFileSync(
      'evidence/' + file + '.json',
      JSON.stringify({ file, title, role: 'child', href: p.url().replace(base, ''), text }),
    );
    console.log(i, text.slice(-220));
  };
  const turn = async (hand, dir, count) => {
    const button = p.getByRole('button', { name: 'Kim ' + hand + ': ' + dir + ' một nấc' });
    for (let n = 0; n < count; n++) {
      await button.press('Enter', { timeout: 2000 });
      await p.waitForTimeout(90);
    }
    console.log(await p.locator('.clock-dial').getAttribute('aria-label'));
  };
  const ok = async () => {
    await p.locator('.clock-confirm').press('Enter');
    await p.waitForTimeout(2600);
  };
  await turn('giờ', 'lùi', 4);
  await turn('phút', 'lùi', 4);
  await ok();
  await shot('12', 'Trả lời câu thứ nhất bằng bàn phím');
  await turn('giờ', 'lùi', 5);
  await turn('phút', 'tiến', 6);
  await ok();
  await shot('13', 'Kết quả sau hai câu');
});
