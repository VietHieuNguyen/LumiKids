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
    if (scene === 'ARCTIC') {
      await expect(root.locator('.lk-encounter')).toBeHidden();
      return;
    }
    await root.locator('.lk-pinButton').first().click();
    await expect(root.locator('.lk-card:not([hidden])')).toBeVisible();
    await root.locator('.lk-card:not([hidden]) .lk-cardClose').click();
    await expect(root.locator('.lk-card:not([hidden])')).toHaveCount(0);
  });
}

test('Landing | a previous fallback and software rendering still allow a new 3D attempt', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await page.addInitScript(() => {
    sessionStorage.setItem('lumikids.landing.static', '1');
    localStorage.setItem('lumikids.landingScene', 'VALLEY');
    // Simulate a successful software probe, then context creation failing on the real stage.
    HTMLCanvasElement.prototype.getContext = new Proxy(HTMLCanvasElement.prototype.getContext, {
      apply(original, canvas, args) {
        if (args[0] !== 'webgl2') return Reflect.apply(original, canvas, args);
        if (canvas.classList.contains('lk-canvas')) {
          canvas.dataset.attempted = 'true';
          return null;
        }
        return {
          getExtension: (name: string) => name === 'WEBGL_debug_renderer_info' ? {} : null,
          getParameter: () => 'SwiftShader',
        };
      },
    });
  });
  await page.goto('/');
  await expect(page.locator('.lk-canvas')).toHaveAttribute('data-attempted', 'true', { timeout: 15000 });
  await expect(page.locator('.lk-root')).toHaveAttribute('data-mode', 'static');
  await expect(page.locator('.lk-retryScene')).toBeVisible();
});

test('Landing | demo controls stay reachable after rotation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.lk-root')).toHaveAttribute('data-mode', 'static');
  const cards = page.locator('.lk-cardPlay');
  await expect(cards).toHaveCount(3);
  for (const card of await cards.all()) {
    await card.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.locator('fieldset')).toBeVisible();
    const initial = page.viewportSize()!;
    for (const size of [initial, { width: initial.height, height: initial.width }]) {
      await page.setViewportSize(size);
      await expect.poll(() => dialog.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      await dialog.evaluate(el => { el.scrollTop = el.scrollHeight; });
      await expect(dialog.locator('.lk-demoClose')).toBeInViewport();
    }
    await dialog.locator('.lk-demoClose').click();
    await page.setViewportSize(initial);
  }
});
