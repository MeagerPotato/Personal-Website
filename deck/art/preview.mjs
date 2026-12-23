// node art/preview.mjs <world> <out.png> [scale=4] [sunDeg=-50] [turnDeg=0] [span=auto] [t=0]
// Puts one world together the way the engine does: ball lit from the sun, things round the rim.
import { writeFileSync } from 'node:fs';
import { rgbPng } from './png.mjs';
import { colors } from './palette.mjs';
import { shades, blueprint, steps, settle, LOW } from './light.mjs';
import { bayer } from './pix.mjs';

const AIR = { cyan: [47, 107, 240], blue: [47, 107, 240], red: [236, 70, 55], orange: [243, 129, 28], violet: [125, 80, 221], green: [39, 160, 113], pink: [228, 69, 140], gold: [216, 149, 42] };
const [id, out, scale = '4', sun = '-50', turn = '0', spanArg, time = '0'] = process.argv.slice(2);
const w = (await import(new URL(`./worlds/${id}.mjs`, import.meta.url))).default;
const S = +scale, t = +time, table = shades(), blue = blueprint();
const rgb = [[0, 0, 0], ...colors.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)))];
const span = +(spanArg || (w.span || (w.R || 40) + 72) * 2), W = Math.round(span * S);
const img = new Uint8Array(W * W * 3);
for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
  const n = Math.sin(x / W * 5 + Math.sin(y / W * 4) * 2) + Math.sin(y / W * 6);
  img.set(n > 0.6 ? [27, 32, 78] : n > -0.4 ? [20, 24, 60] : [14, 17, 44], (y * W + x) * 3);
}
const rad = Math.PI / 180, L = [Math.sin(sun * rad) * 0.8, -Math.cos(sun * rad) * 0.8, 0.6];
/** Draw a sprite with its pivot (px, py) at world (x, y), turned by a. */
function draw(p, { px = p.w / 2, py = p.h / 2, x, y, a = 0, shadow = 0, shade = 0, ball = 0, k = 1, flip = false, real = false, clip = 0 }) {
  const co = Math.cos(a), si = Math.sin(a), rr = Math.hypot(p.w, p.h) * k + 2;
  const cx = (x + span / 2) * S, cy = (y + span / 2) * S;
  for (let Y = Math.max(0, Math.floor(cy - rr * S)); Y < Math.min(W, cy + rr * S); Y++)
    for (let X = Math.max(0, Math.floor(cx - rr * S)); X < Math.min(W, cx + rr * S); X++) {
      if (clip && Math.hypot((X + 0.5) / S - span / 2, (Y + 0.5) / S - span / 2) > clip) continue;
      const dx = (X + 0.5 - cx) / S / k, dy = (Y + 0.5 - cy) / S / k;
      let u = dx * co + dy * si;
      const v = -dx * si + dy * co + py;
      u = flip ? p.w - (u + px) : u + px;
      const i = Math.floor(u), j = Math.floor(v);
      if (i < 0 || j < 0 || i >= p.w || j >= p.h) continue;
      const idx = p.d[j * p.w + i];
      if (!idx) continue;
      const o = (Y * W + X) * 3;
      if (shadow) { for (let q = 0; q < 3; q++) img[o + q] = img[o + q] * (1 - shadow); continue; }
      let s = shade;
      if (ball) {
        // The light of this pixel's place on the sphere, in the sprite's own turned frame.
        const bx = (i + 0.5 - px) / ball, by = (j + 0.5 - py) / ball, r2 = Math.min(1, bx * bx + by * by);
        s = steps((bx * co - by * si) * L[0] + (bx * si + by * co) * L[1] + Math.sqrt(1 - r2) * L[2]);
      }
      const st = Math.max(-3, Math.min(1, settle(s, bayer(i, j))));
      img.set(rgb[(w.blueprint && !real ? blue : table)[idx][st - LOW]], o);
    }
}
const T = turn * rad, list = [], pic = (q) => (q.frames ? q.frames[Math.floor(t * (q.fps || 4)) % q.frames.length] : q.s);
for (const q of w.props || []) {
  const p = pic(q), a = (q.a + (q.walk || 0) * t) * rad + T, r = (w.R || 0) + (q.y || 0) + (w.ball && w.ball.ground ? w.ball.ground(a - T) : 0);
  const facing = Math.sin(a) * L[0] - Math.cos(a) * L[1];
  list.push({ ...q, z: q.z || 0, p, px: q.px ?? p.w / 2, py: q.py ?? p.h - 1, x: Math.sin(a) * r, y: -Math.cos(a) * r, a: a + (q.lean || 0) * rad, shade: facing < -0.25 ? -0.9 : 0 });
}
for (const q of w.orbit || []) {
  const p = pic(q), a = (q.a + (q.v || 0) * t) * rad + T;
  list.push({ ...q, z: q.z ?? 3, p, px: undefined, py: undefined, x: Math.sin(a) * q.r, y: -Math.cos(a) * q.r, a: q.up ? 0 : a + (q.lean || 0) * rad });
}
for (const q of w.face || []) {
  const p = pic(q), f = (q.phase || 0) * rad + (q.v || 0) * rad * t;
  list.push({ ...q, z: 0.6, p, px: undefined, py: undefined, x: q.x + Math.sin(f) * (q.rx || 0), y: q.y + Math.cos(f) * (q.ry || 0), a: 0, flip: q.turn ? Math.cos(f) * (q.v || 1) < 0 : q.flip, clip: w.R - 1, flat: true });
}
if (w.ball) list.push({ z: 0.5, p: w.ball, x: 0, y: 0, a: T, ball: w.R });
list.sort((a, b) => a.z - b.z);
for (const o of list) if (!o.flat) draw(o.p, { ...o, x: o.x + 5, y: o.y + 7, shadow: 0.45, ball: 0 });
if (w.R) {
  const halo = AIR[w.air || 'cyan'];
  for (let Y = 0; Y < W; Y++) for (let X = 0; X < W; X++) {
    const i = Math.floor(X / S), j = Math.floor(Y / S), dx = i + 0.5 - span / 2, dy = j + 0.5 - span / 2, r = Math.hypot(dx, dy);
    const f = (1 - (r - w.R) / 26) * (0.55 + 0.45 * (dx * L[0] + dy * L[1]) / (r || 1));
    if (r > w.R && f > 0) {
      const lv = Math.floor(f * 3 + bayer(i, j)) / 3 * 0.42, o = (Y * W + X) * 3;
      for (let q = 0; q < 3; q++) img[o + q] += (halo[q] - img[o + q]) * lv;
    }
  }
}
for (const o of list) draw(o.p, o);
writeFileSync(out, rgbPng(W, W, img));
console.log(out, `${W}px`, 'props', (w.props || []).length, 'colours', colors.length);
