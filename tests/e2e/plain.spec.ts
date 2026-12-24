// The pages themselves: what a search engine, a printer, an old phone or a reader mode gets.
import { expect, PATHS, test } from './support';

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });
  test('every page can be read, and leads on', async ({ page }) => {
    for (const path of PATHS) {
      await page.goto(path);
      await expect(page.locator('h1:visible'), path).toHaveCount(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    }
    await page.goto('/');
    await page.locator('#list a', { hasText: 'FishAI' }).click();
    await expect(page.locator('#page h1')).toHaveText('FishAI');
  });
});

test('without WebGL the plain page stays', async ({ page }) => {
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null;
  });
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-view', 'plain');
  await page.locator('#list a', { hasText: 'FishAI' }).click();
  await expect(page.locator('#page h1')).toHaveText('FishAI');
});

test('?plain never downloads the galaxy', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (request) => asked.push(new URL(request.url()).pathname));
  await page.goto('/about/?plain', { waitUntil: 'networkidle' });
  await expect(page.locator('#page h1')).toBeVisible();
  expect(asked.filter((path) => path.startsWith('/app/'))).toEqual([]);
});

test('old addresses lead to new ones, and unknown ones say so', async ({ page, request }) => {
  await page.goto('/projects/fish-online/?plain');
  await expect(page).toHaveURL(/\/projects\/declare\//);
  const missing = await request.get('/nope/');
  expect(missing.status()).toBe(404);
  await page.goto('/nope/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

test('the headers', async ({ request }) => {
  const headers = (await request.get('/')).headers();
  const csp = headers['content-security-policy'] ?? '';
  expect(csp).toContain("default-src 'none'");
  expect(csp).toContain("frame-ancestors 'none'");
  expect(csp).not.toContain('unsafe');
  expect(headers['x-content-type-options']).toBe('nosniff');
  expect(headers['strict-transport-security']).toBeTruthy();
  expect(headers['strict-transport-security']).not.toContain('includeSubDomains');
  const pdf = await request.get('/allen-hsieh-resume.pdf');
  expect(pdf.headers()['content-type']).toBe('application/pdf');
});
