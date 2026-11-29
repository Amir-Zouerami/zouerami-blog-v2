import { expect, test } from '@playwright/test';

test('diagrams are drawn as the reader gets near them, without moving the page', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto('/blog/diagrams-demo');
  await expect(page.locator('.mermaid-block svg').first()).toBeAttached({ timeout: 20000 });
  const last = page.locator('.mermaid-block').last();
  await expect(last).not.toHaveAttribute('data-done', /./);
  const before = await last.evaluate((el) => el.getBoundingClientRect().height);
  // until then it shows a loading outline, never the raw source or an empty box
  await expect(last.locator('.mermaid-src')).toBeHidden();
  expect(await last.evaluate((el) => getComputedStyle(el, '::after').content)).toContain('Drawing');
  await last.scrollIntoViewIfNeeded();
  await expect(last.locator('.mm-view svg')).toBeVisible({ timeout: 20000 });
  const after = await last.evaluate((el) => el.getBoundingClientRect().height);
  expect(Math.abs(after - before)).toBeLessThanOrEqual(1);
});
