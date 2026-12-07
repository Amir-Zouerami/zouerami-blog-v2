import { expect, type Page, test } from '@playwright/test';

const PAGES = ['/', '/blog', '/fa', '/fa/blog'];
const rows = (page: Page) =>
  page
    .locator('.ptiles')
    .first()
    .evaluate((g) => getComputedStyle(g).gridAutoRows);

test.describe('post tiles (homepage and featured)', () => {
  test('show no tags, are 240px a row and cut long titles', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    for (const path of PAGES) {
      await page.goto(path);
      await expect(page.locator('.ptile').first(), path).toBeVisible();
      await expect(page.locator('.ptile .tagp, .ptile .meta-tag'), path).toHaveCount(0);
      expect(await rows(page), path).toBe('240px');
      for (const h of await page.locator('.ptile h3').all()) {
        const shown = (await h.textContent()) ?? '';
        expect(shown.length, shown).toBeLessThanOrEqual(101);
        if (await h.getAttribute('title')) expect(shown).toMatch(/…$/);
      }
    }
  });

  test('the date takes its color from the cover behind it', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    // a plain white and then a plain black picture in place of every cover
    for (const [fill, ink] of [
      ['#fff', 'dark'],
      ['#000', 'light'],
    ] as const) {
      await page.goto('/blog');
      const meta = page.locator('.ptile .ptile-meta').first();
      await page
        .locator('.ptile .ptile-bg')
        .first()
        .evaluate((bg, color) => {
          const img = document.createElement('img');
          img.src = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675"><rect width="100%" height="100%" fill="${color}"/></svg>`)}`;
          bg.replaceChildren(img);
        }, fill);
      await page.waitForFunction(
        () => document.querySelector<HTMLImageElement>('.ptile-bg img')?.complete,
      );
      await page.setViewportSize({ width: fill === '#fff' ? 1400 : 1380, height: 900 }); // repaints
      await expect(meta).toHaveAttribute('data-ink', ink);
    }
  });

  test('on a phone the date is under the cover and keeps the theme color', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/blog');
    await expect(page.locator('.ptile').first()).toBeVisible();
    await expect(page.locator('.ptile-meta[data-ink]')).toHaveCount(0);
  });
});
