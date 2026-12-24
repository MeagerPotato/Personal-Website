// axe on every page, without and with the galaxy. What it cannot judge (text over a moving picture)
// it leaves out: tests/look.test.ts does those sums.
import { AxeBuilder } from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { expect, go, open, PATHS, step, test } from './support';

async function issues(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  return violations.map(
    ({ id, help, nodes }) =>
      `${id}: ${help} (${nodes.map(({ target }) => target.join(' ')).join('; ')})`,
  );
}

test('plain', async ({ page }) => {
  test.slow();
  for (const path of [...PATHS, '/nope/']) {
    await page.goto(`${path}?plain`);
    expect.soft(await issues(page), path).toEqual([]);
  }
});

test('in the galaxy', async ({ page }) => {
  test.slow();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, '/');
  for (const path of [...PATHS, '/#fly']) {
    await go(page, path);
    await step(page, 0.5);
    expect.soft(await issues(page), path).toEqual([]);
  }
});

test('the keyboard: skip to the words, and stay on the page', async ({ page, isMobile }) => {
  test.skip(isMobile, 'no keyboard');
  await open(page, '/#fly');
  await step(page, 0.5);
  const skip = page.locator('.skip');
  await skip.focus();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await step(page, 0.5);
  await expect(page.locator('#main')).toBeFocused();
  await expect(page).toHaveURL('/#fly');
  expect(await page.evaluate(() => document.documentElement.dataset.view)).toBe('fly');
});
