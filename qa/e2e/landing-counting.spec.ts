import { expect, test } from '@playwright/test';

test('Đếm số lượng | Thấy đủ bốn quả và đáp án trước lần chọn đầu tiên', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await expect(page.locator('.lk-root')).toHaveAttribute('data-mode', 'static');
  await page.locator('.lk-cardPlay').nth(1).click();
  const dialog = page.getByRole('dialog');
  const pictures = dialog.locator('.counting-picture-card img');
  const answers = dialog.locator('.counting-number-choice');
  await expect(pictures).toHaveCount(4);
  await expect(answers).toHaveCount(3);
  for (const [width, height] of [[320, 568], [568, 320], [390, 844], [844, 390], [768, 1024], [1024, 768]]) {
    await page.setViewportSize({ width, height });
    for (const item of [...await pictures.all(), ...await answers.all()]) {
      // Unlike toBeVisible, this catches cards clipped by a horizontal scroll rail.
      await expect(item).toBeInViewport({ ratio: 0.99 });
      await expect.poll(() => item.evaluate(el => {
        const { left, top, width, height } = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(left + width / 2, top + height / 2));
      })).toBe(true);
    }
  }
  for (const [index, count] of [4, 3, 2].entries()) {
    await expect(dialog.locator('.counting-progress')).toHaveText(`Câu ${index + 1}/3`);
    await expect(pictures).toHaveCount(count);
    await expect(dialog.locator('[data-feedback="complete"]')).toHaveCount(0);
    await dialog.getByRole('button', { name: 'Chọn đáp án ' + count }).click();
  }
  await expect(dialog.locator('[data-feedback="complete"]')).toHaveCount(1);
});
