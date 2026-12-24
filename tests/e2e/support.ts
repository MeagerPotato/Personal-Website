// Shared by the end-to-end tests. The galaxy's clock is stepped by hand (window.still), so a test
// gives the same answer on any machine, however long it takes to draw a picture there.
import { test as base, expect, type Page } from '@playwright/test';
import { PAGES as WORDS } from '../../src/app/content.js';
import { hrefOf } from '../../src/app/routes.js';

export const IDS = Object.keys(WORDS);
/** The address of every page. */
export const PATHS = ['/', '/projects/', ...IDS.map((id) => hrefOf(id))];

/** What a test may ask of the running galaxy (src/app/app.js, and only in tests and the console). */
interface Body {
  b: { id: string };
  x: number;
  y: number;
  px: number;
  p: number[];
}
interface Galaxy {
  id?: string;
  low: number;
  seen?: Body[];
  worlds: Record<string, { pos: number[]; R: number; spots: { id: string }[] }>;
  queue: unknown[];
  job?: unknown;
  painting: unknown;
  painters: unknown[];
  focus?: { id: string };
  hold?: unknown;
  turn: { x: number };
  cam: { yaw: number; dist: number; eye: number[] };
  ship: {
    heading: number;
    speed: number;
    thrust: number;
    pos: number[];
    vel: number[];
    ring?: { id: string };
    trip?: unknown;
  };
  r: { fade: number };
  canvas: HTMLCanvasElement;
  size(): void;
  fit(ms: number): void;
  build(ms: number): Promise<void>;
  frame(seconds: number): void;
  draw?: () => void;
  drag(x: number, y: number, ms: number): void;
  throw(): void;
  see(id: string): void;
}
declare global {
  interface Window {
    app: Galaxy;
    still?: boolean;
  }
}

/** Every test fails on an error in the page, and on anything the CSP refused. */
export const test = base.extend<{ errors: string[] }>({
  errors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (line) => {
        // A 404 page is a 404, and a browser says so.
        if (line.type() === 'error' && !line.text().includes('status of 404'))
          errors.push(line.text());
      });
      await use(errors);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/** Opens a page with the galaxy in it, its clock stopped. */
export async function open(page: Page, path: string): Promise<void> {
  await page.addInitScript(() => {
    window.still = true;
  });
  await page.goto(path);
  await expect(page.locator('html')).toHaveAttribute('data-ready', /.*/, { timeout: 60_000 });
  // Drawn without a graphics card: its largest pixels will do.
  await page.evaluate(() => {
    window.app.low = 9;
    window.app.size();
  });
}

/** Lets time pass in the galaxy. Only the last frame is drawn. */
export const step = (page: Page, seconds: number): Promise<void> =>
  page.evaluate(async (seconds) => {
    await new Promise((go) => setTimeout(go, 20));
    const { app } = window,
      frames = Math.max(1, Math.round(seconds * 60));
    app.r.fade = 0;
    while (app.id && !app.worlds[app.id] && (app.queue.length || app.job)) await app.build(5000);
    for (let i = 0; i < frames; i++) {
      if (i < frames - 1 && app.seen) app.draw = () => {};
      else delete app.draw;
      app.frame(1 / 60);
    }
    delete app.draw;
  }, seconds);

export const state = (page: Page) =>
  page.evaluate(() => {
    const { ship, focus } = window.app;
    return {
      view: document.documentElement.dataset.view,
      at: ship.ring?.id,
      underway: !!ship.trip,
      heading: ship.heading,
      speed: ship.speed,
      focus: focus?.id,
      fits: document.documentElement.scrollWidth <= innerWidth,
    };
  });

/** Where a body stands on the screen. */
export const bodyAt = (page: Page, id: string) =>
  page.evaluate((id) => {
    const { app } = window,
      e = app.seen?.find((q) => q.b.id === id);
    if (!e) throw new Error(`${id} is not in the picture`);
    return { x: e.x, y: e.y, px: e.px, yaw: app.cam.yaw };
  }, id);

/** Follows a link to a page, as a click on it would. */
export const go = (page: Page, path: string): Promise<void> =>
  page.evaluate((path) => {
    const link = document.createElement('a');
    link.href = path;
    document.body.append(link);
    link.click();
    link.remove();
  }, path);
