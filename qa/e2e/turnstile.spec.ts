import { expect, test } from '@playwright/test';

test('Guardian email | load Turnstile on demand and obtain a new token for resend', async ({ page }) => {
  const requests: string[] = [];
  let scripts = 0;
  await page.route('https://challenges.cloudflare.com/turnstile/**', route => {
    scripts++;
    return route.fulfill({
      contentType: 'application/javascript',
      body: `window.turnstile = {
        render(node, options) {
          if (options.appearance === 'interaction-only') options.callback('proof-' + options.action);
          else options['error-callback']();
          return 'widget';
        },
        remove() {}
      };`,
    });
  });
  await page.route('**/api/v1/auth/**', route => {
    const req = route.request();
    const headers = {
      'access-control-allow-origin': new URL(page.url()).origin,
      'access-control-allow-credentials': 'true',
      'access-control-allow-methods': 'GET, POST, OPTIONS',
      'access-control-allow-headers': 'content-type, x-csrf-protection, x-turnstile-token',
    };
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (req.url().endsWith('/turnstile')) return route.fulfill({ headers, json: { data: { siteKey: 'fixture' } } });
    if (/\/(register|resend)$/.test(req.url())) {
      requests.push(req.headers()['x-turnstile-token']);
      return route.fulfill({ headers, json: { data: { email: 'demo@example.org', expiresInMinutes: 15 } } });
    }
    return route.fulfill({ status: 401, headers });
  });
  await page.goto('/register');
  await page.locator('#reg-name').fill('Demo');
  await page.locator('#reg-email').fill('demo@example.org');
  await page.locator('#reg-password').fill('Sample-only-123');
  await page.locator('#reg-confirm').fill('Sample-only-123');
  expect(scripts).toBe(0);
  await page.locator('.lg-submit').click();
  await expect(page).toHaveURL(/verify-email/);
  await page.getByRole('button', { name: 'Gửi lại mã' }).click();
  await expect.poll(() => requests).toEqual(['proof-register', 'proof-resend']);
});
