// The galaxy, used the way a visitor would.
import { hrefOf } from '../../src/app/routes.js';
import { bodyAt, expect, go, IDS, open, state, step, test } from './support';

test.skip(({ isMobile }) => isMobile, 'phone.spec.ts is the phone’s');

test('every page: the ship lands, the words are there, and nothing loads again', async ({
  page,
}) => {
  test.slow();
  await open(page, '/');
  await step(page, 1);
  await expect(page.locator('#title h1')).toBeVisible();
  await page.evaluate(() => Object.assign(window, { same: true }));
  for (const id of IDS) {
    await go(page, hrefOf(id));
    await step(page, 5);
    await expect(page).toHaveURL(hrefOf(id));
    expect(await state(page), id).toMatchObject({
      view: 'at',
      at: id,
      underway: false,
      fits: true,
    });
    await expect(page.locator('h1:visible')).toHaveCount(1);
    await expect(page.locator('#page h1')).toBeFocused();
    const { server, galaxy } = await page.evaluate(async () => {
      const read = (doc: Document) => [doc.title, doc.querySelector('#page')?.textContent?.trim()];
      const html = await (await fetch(location.href)).text();
      return {
        server: read(new DOMParser().parseFromString(html, 'text/html')),
        galaxy: read(document),
      };
    });
    expect(galaxy, 'the words the server sends').toEqual(server);
  }
  expect(await page.evaluate(() => 'same' in window)).toBe(true);
});

test('flying: take off, steer, stop, land, look at a landmark, leave', async ({ page }) => {
  test.slow();
  await open(page, '/');
  await step(page, 0.5);
  await page.getByText('Start flying').click();
  await step(page, 1);
  let s = await state(page);
  expect(s).toMatchObject({ view: 'fly', at: undefined });
  expect(s.speed).toBeGreaterThan(5);
  await step(page, 1.5);

  const { heading } = await state(page);
  await page.keyboard.down('KeyD');
  await step(page, 0.6);
  await page.keyboard.up('KeyD');
  expect((await state(page)).heading, 'D turns right').toBeLessThan(heading - 0.3);

  await page.mouse.move(150, 400);
  await page.mouse.down();
  await step(page, 1.2);
  expect(await page.evaluate(() => window.app.ship.thrust), 'the mouse flies').toBeGreaterThan(0.3);
  await page.mouse.up();
  await page.keyboard.down('Space');
  await step(page, 2);
  await page.keyboard.up('Space');
  expect((await state(page)).speed, 'space stops').toBeLessThan(2);

  await page.evaluate(() => {
    const { ship, seen } = window.app,
      p = seen?.find((q) => q.b.id === 'days2meet')?.p ?? [];
    ship.pos = [(p[0] ?? 0) + 24, 0, (p[2] ?? 0) + 10];
    ship.vel = [0, 0, 0];
  });
  await page.locator('#sound').click(); // a button with the focus does not take E away
  await step(page, 1.2);
  await expect(page.locator('#prompt')).toBeVisible();
  await expect(page.locator('#prompt')).toContainText('Days2Meet');
  await page.keyboard.press('KeyE');
  await step(page, 4);
  expect(await state(page)).toMatchObject({ view: 'at', at: 'days2meet' });
  await expect(page.locator('#page h1')).toHaveText('Days2Meet');

  await page.locator('.pin[data-on]').first().click();
  await step(page, 1.5);
  expect((await state(page)).focus).toBeTruthy();
  await expect(page.locator('#tip')).toBeVisible();
  await page.keyboard.press('Escape');
  await step(page, 0.5);
  s = await state(page);
  expect(s, 'Escape leaves the landmark, not the page').toMatchObject({ view: 'at' });
  expect(s.focus).toBeUndefined();
  await page.locator('.spots button').last().click();
  await step(page, 1.5);
  expect((await state(page)).focus, 'the list under the text does the same').toBeTruthy();

  await page.locator('#close').click();
  await step(page, 1);
  expect((await state(page)).view).toBe('fly');
  await page.keyboard.press('KeyM');
  await step(page, 3);
  expect((await state(page)).view).toBe('map');
  await expect(page).toHaveURL('/projects/');
  await expect(page.locator('#list h1')).toBeFocused();
  expect(await page.evaluate(() => window.app.ship.thrust), 'the engine rests').toBeLessThan(0.01);
  await page.goBack();
  await step(page, 0.5);
  expect((await state(page)).view).toBe('fly');
});

test('the map: every project is named, and a click goes there', async ({ page }) => {
  await open(page, '/projects/');
  await step(page, 3);
  await expect(page.locator('#list li a')).toHaveCount(
    IDS.filter((id) => hrefOf(id).startsWith('/projects/')).length,
  );
  expect(await page.locator('.name[data-on]').count()).toBeGreaterThanOrEqual(13);

  const far = await page.evaluate(() => window.app.cam.dist);
  await page.mouse.move(700, 330);
  await page.mouse.wheel(0, -400);
  await step(page, 1.5);
  expect(await page.evaluate(() => window.app.cam.dist)).toBeLessThan(far * 0.95);
  await page.mouse.down();
  await page.mouse.move(600, 300, { steps: 4 });
  await page.mouse.up();
  expect(Math.abs(await page.evaluate(() => window.app.turn.x))).toBeGreaterThan(5);
  expect((await state(page)).view, 'a drag opens nothing').toBe('map');

  await page.locator('#list a', { hasText: 'Robotics' }).click();
  await step(page, 5);
  expect((await state(page)).at).toBe('robotics');
  await page.keyboard.press('KeyM');
  await step(page, 3);
  const { x, y } = await bodyAt(page, 'corgi');
  await page.mouse.click(x, y);
  await step(page, 5);
  expect((await state(page)).at).toBe('corgi');
});

test('a hand on the globe: it follows, coasts, and is caught', async ({ page }) => {
  await open(page, '/');
  await step(page, 3);
  const a = await bodyAt(page, 'about');
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move(a.x + 120, a.y, { steps: 6 });
  await step(page, 0.01);
  const went = (a.yaw - (await bodyAt(page, 'about')).yaw) * a.px;
  expect(Math.abs(went - 120), `a drag of 120 pixels turned it by ${went}`).toBeLessThan(6);
  await page.mouse.up();
  await page.evaluate(() => {
    for (let i = 0; i < 6; i++) window.app.drag(30, 0, 16);
    window.app.throw();
  });
  const from = (await bodyAt(page, 'about')).yaw;
  await step(page, 0.3);
  expect(from - (await bodyAt(page, 'about')).yaw).toBeGreaterThan(0.1);
  await page.mouse.down();
  await page.mouse.up();
  await step(page, 0.1);
  expect((await state(page)).view, 'catching it opens nothing').toBe('home');
});

test('the camera never goes underground, and stays behind the ship', async ({ page }) => {
  await open(page, '/projects/days2meet/');
  await step(page, 2);
  await page.evaluate(() => {
    const { app } = window;
    app.see(app.worlds.days2meet?.spots[0]?.id ?? '');
  });
  await step(page, 1.5);
  for (const drag of [
    [0, 240],
    [600, 0],
    [0, -500],
    [-1200, 0],
  ] as const) {
    await page.evaluate(([x, y]) => window.app.drag(x, y, 500), drag);
    await step(page, 0.5);
    const height = await page.evaluate(() => {
      const { cam, worlds } = window.app,
        w = worlds.days2meet;
      return w ? Math.hypot(...cam.eye.map((v, i) => v - (w.pos[i] ?? 0))) / w.R : 0;
    });
    expect(height).toBeGreaterThan(1.15);
  }

  await go(page, '/#fly');
  await step(page, 3);
  const sun = await bodyAt(page, 'software');
  await page.mouse.move(sun.x, sun.y);
  await page.mouse.down();
  await page.mouse.move(sun.x + 150, sun.y + 40, { steps: 5 });
  await step(page, 0.5);
  expect(await page.evaluate(() => !!window.app.hold), 'a drag from a body steers').toBe(true);
  await page.mouse.up();
  await step(page, 2);
  expect((await state(page)).view).toBe('fly');
  const off = await page.evaluate(() => {
    const d = window.app.cam.yaw - window.app.ship.heading - Math.PI;
    return Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
  });
  expect(off).toBeLessThan(0.1);
});

test('on its own clock: every world is painted, and the picture fits the machine', async ({
  page,
}) => {
  test.slow();
  await page.setViewportSize({ width: 480, height: 320 });
  await page.goto('/systems/software/');
  await expect(page.locator('html')).toHaveAttribute('data-ready', /.*/, { timeout: 60_000 });
  await expect(page.locator('#page h1')).toHaveText('Software');
  await page.waitForFunction(() => !window.app.painting && !window.app.painters.length, null, {
    timeout: 90_000,
  });
  const worlds = await page.evaluate(() => Object.keys(window.app.worlds).length);
  expect(worlds).toBe(18);
  // With all the time in the world a pixel is one of the page's own; with none it is the largest.
  const widths = await page.evaluate(() =>
    [1e9, 0].map((ms) => (window.app.fit(ms), window.app.canvas.width)),
  );
  const dpr = await page.evaluate(() => devicePixelRatio);
  expect(widths[0]).toBe(480 * dpr);
  expect(widths[1]).toBeLessThan(200);
});

test('the sound key: nothing, then sounds, then music as well', async ({ page }) => {
  await open(page, '/');
  const key = page.locator('#sound');
  await expect(key).toHaveAccessibleName('Sound: Muted');
  for (const level of ['1', '2', '0']) {
    await key.click();
    await expect(key).toHaveAttribute('data-level', level);
  }
});

test('reduced motion: a page opens at once', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page, '/');
  await step(page, 0.3);
  await go(page, '/resume/');
  await step(page, 0.1);
  expect(await state(page)).toMatchObject({ at: 'resume', underway: false });
});

test('paper shows the page that is open, not the one we came in by', async ({ page }) => {
  await open(page, '/about/');
  await go(page, '/projects/');
  await step(page, 3);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('#list')).toBeVisible();
  await expect(page.locator('#panel')).toBeHidden();
  const cut = await page.locator('#list').evaluate((e) => e.scrollHeight - e.clientHeight);
  expect(cut, 'all of the list').toBeLessThanOrEqual(1);
});

test('a picture that is lost for good leaves the ordinary page', async ({ page }) => {
  await open(page, '/about/');
  await page.evaluate(() => {
    window.app.canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
  });
  await expect(page).toHaveURL(/\/about\/\?plain$/);
  await expect(page.locator('html')).toHaveAttribute('data-view', 'plain');
  await expect(page.locator('#page h1')).toBeVisible();
  await expect(page.locator('[data-spot]').first()).toBeDisabled();
});
