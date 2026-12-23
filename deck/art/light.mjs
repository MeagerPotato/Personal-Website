// The one lighting rule, shared by the preview here and (word for word) by the sprite shader.
import { RAMPS, c, colors } from './palette.mjs';

/** Steps along a colour's own ramp for a surface facing the light by `d` (-1..1). */
export const steps = (d) => Math.max(-3, Math.min(0.62, d > 0.6 ? (d - 0.8) * 3 : (d - 0.6) * 2.35 - 0.6));
/** The dither: only a band round each step sparkles, the rest of the step is flat. */
export const settle = (s, b) => {
  const f = s - Math.floor(s), t = Math.max(0, Math.min(1, (f - 0.34) / 0.32));
  return Math.floor(s) + (t > b ? 1 : 0);
};

export const LOW = -3, HIGH = 1;
/** table[index][step - LOW] -> palette index. Built after all art is drawn. */
export function shades() {
  const home = new Map();
  for (const [name, ramp] of Object.entries(RAMPS)) ramp.forEach((_, i) => home.set(c(name + i), [name, i, ramp.length]));
  const table = [new Array(HIGH - LOW + 1).fill(0)];
  for (let k = 1; k <= colors.length; k++) {
    const row = [];
    for (let s = LOW; s <= HIGH; s++) {
      const h = home.get(k);
      if (!h) { row.push(k); continue; }
      const [name, i, n] = h;
      const j = name === 'ink' && i <= 1 ? i : Math.max(0, Math.min(n - 1, i + s));
      row.push(c(name + j));
    }
    table.push(row);
  }
  return table;
}
/** Planned worlds are drawn as blueprints: pale lines, blue fills. Same shape as shades(). */
export function blueprint() {
  const fill = ['blue0', 'blue0', 'blue1', 'blue1', 'blue2'].map(c), line = c('blue4'), table = [new Array(HIGH - LOW + 1).fill(0)];
  for (let k = 1; k <= colors.length; k++) {
    const h = colors[k - 1], v = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const lum = (v[0] * 0.3 + v[1] * 0.59 + v[2] * 0.11) / 255;
    const row = [];
    for (let s = LOW; s <= HIGH; s++) row.push(h === RAMPS.ink[0] ? (s < -1 ? c('blue3') : line) : fill[Math.max(0, Math.min(4, Math.round(lum * 5 + s * 0.5 - 0.2)))]);
    table.push(row);
  }
  return table;
}
