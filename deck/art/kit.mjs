// What every world is drawn with. A sprite stands on its bottom edge, is lit from the top left
// and carries a one pixel ink outline, so it can stand on any planet and still read as a sticker.
import { Pix, bayer } from './pix.mjs';
export { Pix, bayer };

/** Draw a sprite on its own little canvas, then ink its silhouette. */
export function sprite(w, h, draw, { ink = 'ink0' } = {}) {
  const p = new Pix(w, h);
  draw(p);
  if (ink) p.outline(p.drawn(), ink);
  return p;
}

/** A plain wall: lit left edge, dark right edge, a light top row. */
export function wall(p, x, y, w, h, ramp, { base = 2, side = Math.max(1, Math.round(w * 0.28)), top = true } = {}) {
  p.fill(p.rect(x, y, w, h), ramp + base);
  if (side) p.fill(p.rect(x + w - side, y, side, h), ramp + (base - 1));
  p.fill(p.rect(x, y, 1, h), ramp + (base + 1));
  if (top) p.fill(p.rect(x, y, w, 1), ramp + (base + 1));
  return p;
}
/** Windows on a grid. `lit` says which glow: (i, j) => boolean. */
export function windows(p, x, y, nx, ny, { w = 2, h = 3, gx = 2, gy = 2, off = 'ink2', on = 'gold3', lit = (i, j) => (i * 7 + j * 5) % 3 === 0 } = {}) {
  for (let j = 0; j < ny; j++)
    for (let i = 0; i < nx; i++) p.fill(p.rect(x + i * (w + gx), y + j * (h + gy), w, h), lit(i, j) ? on : off);
  return p;
}
/** A gable roof over x..x+w whose eaves are at y. */
export function gable(p, x, y, w, h, ramp, { base = 2 } = {}) {
  const m = p.poly([x - 1, y], [x + w / 2, y - h], [x + w + 1, y]);
  p.fill(m, ramp + base);
  p.fill(m.and(p.poly([x + w / 2, y - h - 1], [x + w + 2, y], [x + w / 2, y])), ramp + (base - 1));
  p.rim(m, 'l', ramp + (base + 1));
  return p;
}
export function pine(h, ramp = 'green', w = Math.round(h * 0.56)) {
  return sprite(w + 4, h + 3, (p) => {
    const cx = (w + 4) / 2, tiers = Math.max(3, Math.round(h / 8));
    p.fill(p.rect(Math.round(cx) - 1, h - 3, 3, 5), 'brown1').fill(p.rect(Math.round(cx) - 1, h - 3, 1, 5), 'brown2');
    for (let i = tiers - 1; i >= 0; i--) {
      const y0 = 1 + (i * (h - 6)) / tiers, y1 = y0 + (h - 4) / tiers + 4, r = ((i + 1.25) / (tiers + 0.25)) * (w / 2);
      const m = p.poly([cx, y0], [cx + r, y1], [cx - r, y1]);
      p.shade(m, ramp, { form: (x, y, b) => 0.95 - ((x - b.x0) / b.w) * 0.75 - ((y - b.y0) / b.h) * 0.35, lo: 0, hi: 3, dither: 0.6 });
      p.fill(m.and(p.rect(0, Math.floor(y1) - 1, w + 4, 1)), ramp + '0');
    }
  });
}
export function bush(w, h, ramp = 'green', dots = null) {
  return sprite(w + 4, h + 3, (p) => {
    const m = p.disc(2 + w * 0.32, 2 + h * 0.62, w * 0.32, h * 0.42).or(p.disc(2 + w * 0.66, 2 + h * 0.6, w * 0.34, h * 0.44), p.disc(2 + w * 0.5, 2 + h * 0.4, w * 0.3, h * 0.38), p.rect(4, h - 2, w - 4, 4));
    p.shade(m, ramp, { form: 'dome', depth: 5, lo: 0, hi: 3, dither: 0.6 });
    if (dots) p.tex(m, (x, y) => ((x * 5 + y * 11) % 17 === 0 ? dots : null));
  });
}
/** A round-crowned tree. */
export function oak(r, trunk, ramp = 'green', dots = null) {
  const w = r * 2 + 6, h = r * 2 + trunk + 2;
  return sprite(w, h, (p) => {
    const cx = w / 2;
    p.fill(p.poly([cx - 1.5, r], [cx + 1.5, r], [cx + 2.5, h - 1], [cx - 2.5, h - 1]), 'brown1');
    p.fill(p.rect(Math.floor(cx) - 1, r, 1, h - r - 1), 'brown2');
    const m = p.disc(cx, r + 1, r, r * 0.92).or(p.disc(cx - r * 0.55, r * 1.35, r * 0.62), p.disc(cx + r * 0.6, r * 1.3, r * 0.6), p.disc(cx + r * 0.2, r * 0.7, r * 0.66));
    p.shade(m, ramp, { form: 'ball', lo: 0, hi: 3, dither: 0.7, bias: 0.02 });
    p.tex(m, (x, y) => ((x * 7 + y * 13) % 19 === 0 && x > 2 ? ramp + (y < r ? 3 : 0) : null));
    if (dots) p.tex(m, (x, y) => ((x * 5 + y * 11) % 23 === 0 ? dots : null));
  });
}
/** Somebody, eleven pixels tall. */
export function person({ shirt = 'blue2', legs = 'ink2', hair = 'brown0', skin = 'brown4', arms = 'down', hat = null, hold = null } = {}) {
  return sprite(13, 15, (p) => {
    const x = 4, y = 2;
    p.fill(p.rect(x + 1, y + 1, 3, 3), skin).fill(p.rect(x + 1, y, 3, 1), hair).fill(p.rect(x + 3, y + 1, 1, 1), hair);
    if (hat) p.fill(p.rect(x, y, 5, 1), hat).fill(p.rect(x + 1, y - 1, 3, 1), hat);
    p.fill(p.rect(x, y + 4, 5, 4), shirt);
    if (arms === 'up') p.fill(p.rect(x - 1, y + 1, 1, 4), skin).fill(p.rect(x + 5, y + 1, 1, 4), skin);
    else if (arms === 'wave') p.fill(p.rect(x - 1, y + 4, 1, 3), skin).fill(p.rect(x + 5, y + 1, 1, 4), skin);
    else p.fill(p.rect(x - 1, y + 4, 1, 3), skin).fill(p.rect(x + 5, y + 4, 1, 3), skin);
    p.fill(p.rect(x, y + 8, 2, 4), legs).fill(p.rect(x + 3, y + 8, 2, 4), legs).fill(p.rect(x, y + 8, 5, 1), legs);
    if (hold) hold(p, x, y);
  });
}
/** A flag on a pole. */
export function flag(h, cloth, { w = 12, ch = 8 } = {}) {
  return sprite(w + 5, h + 2, (p) => {
    p.fill(p.rect(2, 1, 1, h), 'ink5').fill(p.rect(1, 1, 3, 1), 'gold3');
    const m = p.mask((a, b, x, y) => x >= 3 && x < 3 + w && y >= 2 + Math.round(Math.sin(x * 0.8)) && y < 2 + ch + Math.round(Math.sin(x * 0.8)));
    if (typeof cloth === 'function') cloth(p, m);
    else p.shade(m, cloth, { form: (x) => 0.55 + 0.3 * Math.cos(x * 0.8), lo: 1, hi: 3, dither: 0.3 });
  });
}
export function lamp(h = 16) {
  return sprite(9, h + 2, (p) => {
    p.fill(p.rect(4, 4, 1, h - 3), 'ink3').fill(p.rect(3, h, 3, 1), 'ink3');
    p.fill(p.rect(3, 1, 3, 3), 'gold4').fill(p.rect(3, 4, 3, 1), 'ink2');
  });
}
export function cloud(w, h) {
  return sprite(w + 2, h + 2, (p) => {
    const m = p.disc(w * 0.3, h * 0.65, w * 0.24, h * 0.34).or(p.disc(w * 0.55, h * 0.45, w * 0.26, h * 0.44), p.disc(w * 0.78, h * 0.66, w * 0.2, h * 0.32), p.rrect(w * 0.12, h * 0.6, w * 0.8, h * 0.38, 3));
    p.shade(m, ['ink4', 'ink5', 'ink6', 'ink7'], { form: (x, y, b) => 1.05 - ((y - b.y0) / b.h) * 0.95, dither: 0.5 });
  }, { ink: 'ink3' });
}
/** Bend a long flat sprite round a planet of radius R: its bottom row lies on the ground. */
export function bend(p, R, { sink = 0 } = {}) {
  const half = p.w / 2 / R, r1 = R + p.h, r0 = R - sink;
  const W = Math.ceil(2 * r1 * Math.sin(Math.min(Math.PI / 2, half))) + 4, H = Math.ceil(r1 - r0 * Math.cos(half)) + 4;
  const o = new Pix(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const dx = x + 0.5 - W / 2, dy = r1 + 2 - (y + 0.5); // up from the planet's middle
      const u = Math.atan2(dx, dy) * (R + p.h * 0.3) * (R / (R + p.h * 0.3)) + p.w / 2, v = p.h - (Math.hypot(dx, dy) - R + sink);
      const i = Math.floor(u), j = Math.floor(v);
      if (i >= 0 && j >= 0 && i < p.w && j < p.h) o.d[y * W + x] = p.d[j * p.w + i];
    }
  o.py = r1 + 2 - R; // the ground, under the middle of the sprite
  return o;
}
