import { expect, test } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });

test('Ghép bóng | Hủy kéo khi mất tiêu điểm rồi ghép tiếp bằng kéo và bấm', async ({ page }) => {
  await page.goto('/');
  await page.locator('.lk-cardPlay').first().click();
  const game = page.getByRole('dialog');
  const cat = game.getByRole('button', { name: 'Chọn Con mèo' });
  const dog = game.getByRole('button', { name: 'Chọn Con chó' });
  const shadow = (animal: string) => game.getByRole('button', { name: 'Ghép vào Bóng con ' + animal });
  const ghost = game.locator('.game-drag-ghost');

  await cat.hover();
  await page.mouse.down();
  await page.mouse.move(20, 20, { steps: 5 });
  await expect(ghost).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(ghost).toHaveCount(0);
  await page.mouse.up();
  await expect(cat).toHaveAttribute('aria-pressed', 'false');

  await cat.hover();
  await page.mouse.down();
  await page.mouse.move(20, 20, { steps: 5 });
  await page.mouse.up();
  await expect(ghost).toHaveCount(0);
  await expect(cat).toHaveAttribute('aria-pressed', 'false');

  await cat.dragTo(shadow('chó'));
  await expect(ghost).toHaveCount(0);
  await expect(game.getByText(/Chưa đúng rồi/)).toBeVisible();
  await cat.dragTo(shadow('mèo'));
  await expect(cat).toHaveCount(0);
  await dog.click();
  await shadow('chó').click();
  await expect(dog).toHaveCount(0);
});
