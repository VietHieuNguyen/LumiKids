const sleep = (p) => p.waitForTimeout(820);
async function login(p, role) {
  if (role === 'child') {
    await p.getByText('Bé vào chơi', { exact: true }).click();
    await p.waitForTimeout(250);
    console.log('kid', await p.locator('body').innerText(), await p.locator('input').count());
    await p.locator('input:visible').first().fill('ANAB2342');
  } else {
    await p
      .locator('[type=email]')
      .fill({ teacher: 'hieunguyen', guardian: 'viethieu', admin: 'admin' }[role] + '@lumikids.local');
    await p
      .locator('[type=password]')
      .fill(role === 'admin' ? process.env.UAT_ADMIN_PASSWORD : process.env.UAT_PASSWORD);
  }
  await p.locator('input:visible').last().press('Enter');
  await p.waitForURL((url) => !url.pathname.includes('login'), { timeout: 6600 }).catch(() => {});
  await sleep(p);
  if (p.url().includes('login')) throw Error(await p.locator('body').innerText());
}
module.exports = { login };
