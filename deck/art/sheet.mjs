// node art/sheet.mjs <module> <out.png> [scale] : a contact sheet of one module's cards.
import { writeFileSync } from 'node:fs';
import { indexedPng } from './png.mjs';
import { colors, c } from './palette.mjs';
const [mod, out, scale = 5, only = '', bg = '#2140a8'] = process.argv.slice(2);
const m = await import(new URL('./cards/' + mod + '.mjs', import.meta.url));
const fns = Object.entries(m).filter(([k, f]) => typeof f === 'function' && (!only || only.split(',').includes(k)));
const s = +scale, cols = Math.min(fns.length, 5), gap = 5;
const ps = fns.map(([, f]) => f());
const cw = Math.max(...ps.map((p) => p.w)), ch = Math.max(...ps.map((p) => p.h));
const W = (cols * (cw + gap) + gap) * s, H = (Math.ceil(fns.length / cols) * (ch + gap) + gap) * s;
const d = new Uint8Array(W * H).fill(c(bg));
ps.forEach((p, i) => {
  const ox = gap + (i % cols) * (cw + gap), oy = gap + Math.floor(i / cols) * (ch + gap);
  for (let y = 0; y < p.h * s; y++)
    for (let x = 0; x < p.w * s; x++) {
      const v = p.d[Math.floor(y / s) * p.w + Math.floor(x / s)];
      if (v) d[(oy * s + y) * W + ox * s + x] = v;
    }
});
writeFileSync(out, indexedPng(W, H, d, colors));
console.log(out, W, H, fns.map(([k]) => k).join(' '));
