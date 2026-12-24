// Uses the app the way a visitor would, in a real browser: node next/tools/check.mjs
// The clock is stepped by hand (window.still), so it gives the same answer on any machine.
import { chromium } from '@playwright/test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.woff2': 'font/woff2',
};
const server = createServer(async (q, s) => {
  const path = normalize(new URL(q.url, 'http://x').pathname);
  try {
    const body = await readFile(join(ROOT, path === '/' ? 'index.html' : path));
    s.writeHead(200, { 'content-type': TYPES[extname(path)] || 'text/html' }).end(body);
  } catch {
    s.writeHead(404).end();
  }
});
await new Promise((go) => server.listen(0, go));
const HOME = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
let failed = 0;
const check = (name, ok, more = '') => {
  if (!ok) failed++;
  console.log(`${ok ? '✓' : '✗'} ${name}${ok ? '' : ' ' + JSON.stringify(more)}`);
};

/** A page with the app in it. step(seconds) lets time pass; only the last frame is drawn. */
async function open(hash, options = {}) {
  const context = await browser.newContext({
    viewport: { width: 1000, height: 640 },
    ...options.context,
  });
  const page = await context.newPage(),
    errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on(
    'console',
    (m) => m.type() === 'error' && !/favicon|404/.test(m.text()) && errors.push(m.text()),
  );
  await page.addInitScript(() => {
    window.still = true;
  });
  if (options.init) await page.addInitScript(options.init);
  await page.goto(HOME + hash);
  if (!options.plain)
    await page.waitForFunction(() => 'ready' in document.documentElement.dataset, null, {
      timeout: 60_000,
    });
  // Where the picture is drawn without a graphics card, its largest pixels will do.
  if (!options.plain && !options.init)
    await page.evaluate(() => {
      window.app.low = 9;
      window.app.size();
    });
  const step = (sec) =>
    page.evaluate(async (sec) => {
      await new Promise((go) => setTimeout(go, 20));
      const a = window.app,
        draw = a.draw,
        n = Math.max(1, Math.round(sec * 60));
      a.r.fade = 0;
      while (a.id && !a.worlds[a.id] && (a.queue.length || a.job)) await a.build(5000);
      for (let i = 0; i < n; i++) {
        a.draw = i < n - 1 && a.seen ? () => {} : draw;
        a.frame(1 / 60);
      }
      delete a.draw;
    }, sec);
  const state = () =>
    page.evaluate(() => ({
      view: document.documentElement.dataset.view,
      hash: location.hash,
      title: document.title,
      ship: window.app && {
        heading: window.app.ship.heading,
        speed: window.app.ship.speed,
        at: window.app.ship.ring && window.app.ship.ring.id,
        trip: !!window.app.ship.trip,
      },
      focus: window.app && window.app.focus && window.app.focus.id,
      h1: document.querySelector('#page h1')?.textContent,
      active: document.activeElement?.tagName,
      wide: document.documentElement.scrollWidth <= innerWidth,
    }));
  return { page, errors, step, state, close: () => context.close() };
}
const PAGES = await import('../js/content.js').then((m) => Object.keys(m.PAGES));

async function pages() {
  const { page, errors, step, state, close } = await open('#home');
  await step(1);
  check('home: the title is there', await page.locator('#title h1').isVisible());
  for (const id of PAGES) {
    await page.evaluate((id) => (location.hash = id), id);
    await step(5);
    // The first screen's title fades by the real clock.
    await page
      .waitForFunction(
        () => getComputedStyle(document.querySelector('#title')).visibility === 'hidden',
        null,
        { timeout: 5000 },
      )
      .catch(() => {});
    const s = await state(),
      n = await page.locator('h1:visible').count(),
      pins = await page.locator('.pin').count();
    check(
      `page ${id}`,
      s.view === 'at' && !s.ship.trip && s.ship.at === id && n === 1 && s.active === 'H1' && s.wide,
      { ...s, n, pins },
    );
  }
  check('no errors on any page', !errors.length, errors);
  await close();
}
async function flying() {
  const { page, errors, step, state, close } = await open('#home');
  await step(0.5);
  await page.click('text=Start flying');
  await step(1);
  let s = await state();
  check('take off', s.view === 'fly' && !s.ship.at && s.ship.speed > 5, s);
  await step(1.5);
  const before = (await state()).ship.heading;
  await page.keyboard.down('KeyD');
  await step(0.6);
  await page.keyboard.up('KeyD');
  s = await state();
  check('D turns right', s.ship.heading < before - 0.3, [before, s.ship.heading]);
  await page.mouse.move(150, 400);
  await page.mouse.down();
  await step(1.2);
  const left = await page.evaluate(() => window.app.ship.thrust);
  await page.mouse.up();
  check('holding the mouse flies', left > 0.3, left);
  await page.keyboard.down('Space');
  await step(2);
  await page.keyboard.up('Space');
  s = await state();
  check('space stops', s.ship.speed < 2, s.ship.speed);
  await page.evaluate(() => {
    const a = window.app,
      e = a.seen.find((q) => q.b.id === 'days2meet');
    a.ship.pos = [e.p[0] + 24, 0, e.p[2] + 10];
    a.ship.vel = [0, 0, 0];
  });
  await step(1.2);
  check(
    'a planet nearby offers to land',
    (await page.locator('#prompt').innerText()).includes('Days2Meet') &&
      (await page.locator('#prompt').isVisible()),
  );
  await page.keyboard.press('KeyE');
  await step(4);
  s = await state();
  check('E lands', s.view === 'at' && s.ship.at === 'days2meet' && s.h1 === 'Days2Meet', s);
  await page.locator('.pin[data-on]').first().click();
  await step(1.5);
  check(
    'a landmark opens its note',
    (await state()).focus && (await page.locator('#tip').isVisible()),
  );
  await page.keyboard.press('Escape');
  await step(0.5);
  s = await state();
  check('Escape goes back from the landmark, not from the page', !s.focus && s.view === 'at', s);
  await page.locator('.spots button').last().click();
  await step(1.5);
  check('the list under the text does the same', (await state()).focus);
  await page.click('#close');
  await step(1);
  check('Take off leaves', (await state()).view === 'fly');
  await page.keyboard.press('KeyM');
  await step(3);
  check('M opens the map', (await state()).view === 'map');
  await page.goBack();
  await step(0.5);
  check('Back works', (await state()).view === 'fly');
  check('no errors in flight', !errors.length, errors);
  await close();
}
async function map() {
  const { page, errors, step, state, close } = await open('#projects');
  await step(3);
  check('the list has every project', (await page.locator('#list li a').count()) === 14);
  const names = await page.locator('.name[data-on]').count();
  check('most names are shown on the map', names >= 14, names);
  const at = () => page.evaluate(() => window.app.cam.dist);
  const d = await at();
  await page.mouse.move(700, 330);
  await page.mouse.wheel(0, -400);
  await step(1.5);
  check('the wheel zooms in', (await at()) < d * 0.95);
  await page.mouse.down();
  await page.mouse.move(600, 300, { steps: 4 });
  await page.mouse.up();
  check(
    'dragging moves the map',
    Math.abs(await page.evaluate(() => window.app.turn.x)) > 5 && (await state()).view === 'map',
  );
  await page.locator('#list a', { hasText: 'Robotics' }).click();
  await step(5);
  check('the list flies there', (await state()).ship.at === 'robotics');
  await page.keyboard.press('KeyM');
  await step(3);
  const p = await page.evaluate(() => {
    const e = window.app.seen.find((q) => q.b.id === 'corgi');
    return [e.x, e.y];
  });
  await page.mouse.click(...p);
  await step(5);
  check('clicking a planet flies there', (await state()).ship.at === 'corgi', await state());
  check('no errors on the map', !errors.length, errors);
  await close();
}
/** A hand on the picture: it answers at once, and never ends up somewhere silly. */
async function hands() {
  const home = await open('#home');
  await home.step(3);
  const body = (id) =>
    home.page.evaluate((id) => {
      const e = window.app.seen.find((q) => q.b.id === id);
      return { x: e.x, y: e.y, px: e.px, R: e.R, yaw: window.app.cam.yaw };
    }, id);
  const a = await body('about');
  await home.page.mouse.move(a.x, a.y);
  await home.page.mouse.down();
  await home.page.mouse.move(a.x + 120, a.y, { steps: 6 });
  await home.step(0.01);
  const went = (a.yaw - (await body('about')).yaw) * a.px;
  check('a drag of 120 pixels turns the globe by 120', Math.abs(went - 120) < 6, went);
  await home.page.mouse.up();
  await home.page.evaluate(() => {
    for (let i = 0; i < 6; i++) window.app.drag(30, 0, 16);
    window.app.throw();
  });
  const from = (await body('about')).yaw;
  await home.step(0.3);
  check('a throw coasts', from - (await body('about')).yaw > 0.1);
  await home.page.mouse.down();
  await home.page.mouse.up();
  await home.step(0.1);
  check('catching it opens nothing', (await home.state()).view === 'home', await home.state());

  await home.page.evaluate(() => (location.hash = 'days2meet'));
  await home.step(5);
  await home.page.evaluate(() => window.app.see(window.app.worlds.days2meet.spots[0].id));
  await home.step(1.5);
  const out = [];
  for (const [dx, dy] of [
    [0, 240],
    [600, 0],
    [0, -500],
    [-1200, 0],
  ]) {
    await home.page.evaluate(([x, y]) => window.app.drag(x, y, 500), [dx, dy]);
    await home.step(0.5);
    out.push(
      await home.page.evaluate(() => {
        const w = window.app.worlds.days2meet;
        return Math.hypot(...window.app.cam.eye.map((v, i) => v - w.pos[i])) / w.R;
      }),
    );
  }
  check('dragging round a landmark never goes underground', Math.min(...out) > 1.15, out);

  await home.page.evaluate(() => (location.hash = 'fly'));
  await home.step(3);
  const b = await body('software');
  await home.page.mouse.move(b.x, b.y);
  await home.page.mouse.down();
  await home.page.mouse.move(b.x + 150, b.y + 40, { steps: 5 });
  await home.step(0.5);
  const steers = await home.page.evaluate(() => !!window.app.hold);
  await home.page.mouse.up();
  await home.step(2);
  const off = await home.page.evaluate(() => {
    const d = window.app.cam.yaw - window.app.ship.heading - Math.PI;
    return Math.abs(Math.atan2(Math.sin(d), Math.cos(d)));
  });
  check('in flight a drag from a planet steers', steers && (await home.state()).view === 'fly');
  check('and the camera stays behind the ship', off < 0.1, off);
  check('no errors by hand', !home.errors.length, home.errors);
  await home.close();
}
/** As it is for real, with its own clock: a sun's page opened directly, and every world painted. */
async function alive() {
  const { page, errors, close } = await open('#software', {
    init: () => {
      window.still = false;
    },
    context: { viewport: { width: 480, height: 320 } },
  });
  check('a sun opens directly', (await page.locator('#page h1').innerText()) === 'Software');
  await page
    .waitForFunction(() => !window.app.painting && !window.app.painters.length, null, {
      timeout: 60_000,
    })
    .catch(() => {});
  const n = await page.evaluate(() => Object.keys(window.app.worlds).length);
  check('workers paint every world, then go home', n === 19 && !errors.length, { n, errors });
  // With all the time in the world a pixel is one of the page's own; with none it is the largest.
  const wide = await page.evaluate(() =>
    [1e9, 0].map((ms) => (window.app.fit(ms), window.app.canvas.width)),
  );
  check('the picture is as fine as the machine can draw', wide.join() === '480,160', wide);
  await close();
}
async function others() {
  const calm = await open('#home', {
    context: { reducedMotion: 'reduce', viewport: { width: 1000, height: 640 } },
  });
  await calm.step(0.3);
  await calm.page.evaluate(() => (location.hash = 'resume'));
  await calm.step(0.1);
  const s = await calm.state();
  check('reduced motion: a page opens at once', s.ship.at === 'resume' && !s.ship.trip, s);
  await calm.close();

  const phone = await open('#home', {
    context: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
  });
  await phone.step(0.5);
  await phone.page.tap('text=See the projects');
  await phone.step(3);
  check('phone: map', (await phone.state()).view === 'map' && (await phone.state()).wide);
  await phone.page.locator('#list a', { hasText: 'FishAI' }).tap();
  await phone.step(5);
  const f = await phone.state(),
    box = await phone.page.locator('#panel').boundingBox();
  check('phone: page in the lower half', f.ship.at === 'fishai' && box.y > 300 && f.wide, box);
  await phone.page.setViewportSize({ width: 844, height: 390 });
  await phone.step(1);
  await phone.page.waitForTimeout(600);
  const turned = await phone.page.locator('#panel').boundingBox();
  check(
    'phone on its side: still there, inside the window',
    turned.y + turned.height <= 391,
    turned,
  );
  check('phone: no errors', !phone.errors.length, phone.errors);
  await phone.close();

  const none = await open('#home', {
    plain: true,
    init: () => {
      HTMLCanvasElement.prototype.getContext = () => null;
    },
  });
  await none.page.waitForSelector('[data-view=plain]');
  await none.page.locator('#list a', { hasText: 'FishAI' }).click();
  await none.page.waitForSelector('#page h1');
  check('without WebGL: the words are there', (await none.state()).h1 === 'FishAI');
  await none.close();
}
const t = Date.now();
await Promise.all([pages(), flying(), map(), others(), hands(), alive()]);
console.log(
  `${failed ? failed + ' failed' : 'all good'}, ${((Date.now() - t) / 1000).toFixed(0)} s`,
);
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
