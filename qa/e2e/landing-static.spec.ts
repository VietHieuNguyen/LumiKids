import { expect, test } from '@playwright/test';

for (const scene of ['VALLEY', 'ARCTIC']) {
  test(`Landing | ${scene} uses its poster when motion is reduced`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(value => localStorage.setItem('lumikids.landingScene', value), scene);
    await page.route('**/api/v1/site-settings*', route => route.fulfill({
      headers: {
        'access-control-allow-origin': new URL(page.url()).origin,
        'access-control-allow-credentials': 'true',
      },
      json: {
        success: true, code: 'OK', message: 'OK',
        data: { siteName: 'LumiKids', landingScene: scene, logoPath: null, tagline: null, updatedAt: new Date().toISOString() },
      },
    }));
    await page.goto('/');
    const root = page.locator('.lk-root');
    await expect(root).toHaveAttribute('data-scene', scene);
    await expect(root).toHaveAttribute('data-mode', 'static');
    await expect(root.locator('.lk-canvas')).toBeHidden();
    const poster = root.locator('.lk-poster');
    await expect.poll(() => poster.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
    const url = await poster.evaluate((image: HTMLImageElement) => image.src);
    await expect.poll(() => root.locator('.lk-sky').evaluate(el => getComputedStyle(el).backgroundImage)).toContain(url);
    const sky = root.locator('.lk-sky');
    await expect(sky).toBeInViewport({ ratio: 0.8 });
    await expect(root.locator('.lk-guide')).not.toBeInViewport();
    await expect(root.locator('.lk-hero .lk-cta')).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(root.locator('.lk-cardPlay').first()).toBeEnabled();
  });
}
