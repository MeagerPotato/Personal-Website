import { expect, open, state, step, test } from './support';

test.skip(({ isMobile }) => !isMobile, 'fingers only');

test('the map, a page in the lower half, and the phone on its side', async ({ page }) => {
  await open(page, '/');
  await step(page, 0.5);
  await page.getByText('See the projects').tap();
  await step(page, 3);
  expect(await state(page)).toMatchObject({ view: 'map', fits: true });
  await page.locator('#list a', { hasText: 'FishAI' }).tap();
  await step(page, 5);
  expect(await state(page)).toMatchObject({ at: 'fishai', fits: true });
  expect((await page.locator('#panel').boundingBox())?.y).toBeGreaterThan(300);

  await page.setViewportSize({ width: 844, height: 390 });
  await step(page, 1);
  await expect
    .poll(async () => {
      const box = await page.locator('#panel').boundingBox();
      return box ? box.y + box.height : Infinity;
    })
    .toBeLessThanOrEqual(391);
});
