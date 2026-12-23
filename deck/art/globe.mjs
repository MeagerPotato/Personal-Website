// The ball of a world: painted flat, as if the light came from everywhere. The engine lights it.
import { Pix } from './pix.mjs';

const hash = (x, y, s) => {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
};
export const rand = (seed) => {
  let i = 0;
  return () => hash(i++, seed * 7 + 3, seed);
};
export function noise(x, y, seed = 1) {
  const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(X, Y, seed), b = hash(X + 1, Y, seed), c = hash(X, Y + 1, seed), d = hash(X + 1, Y + 1, seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const fbm = (x, y, seed = 1, oct = 4) => {
  let s = 0, a = 0.5, t = 0;
  for (let i = 0; i < oct; i++) {
    s += a * noise(x, y, seed + i * 17);
    t += a;
    a *= 0.5; x *= 2.03; y *= 2.03;
  }
  return s / t;
};

export const PAD = 12;
/**
 * A ball of radius R in a square with PAD to spare. `paint(sx, sy, x, y, r)` gives the colour of
 * every pixel of the face: sx, sy run -1..1 over the disc and bulge like a sphere's surface
 * (use them for textures), x, y are art pixels from the centre.
 * `bumps(angle)` may lift the ground a few pixels, angle in radians clockwise from the top.
 */
export function globe(R, paint, { bumps = () => 0, ink = 'ink0' } = {}) {
  const S = R * 2 + PAD * 2, p = new Pix(S, S), c = S / 2;
  p.R = R;
  p.c = c;
  p.ground = bumps;
  p.face = p.mask((a, b) => {
    const x = a - c, y = b - c;
    return Math.hypot(x, y) <= R + bumps(Math.atan2(x, -y));
  });
  p.face.each((i, j) => {
    const x = i + 0.5 - c, y = j + 0.5 - c, r = Math.min(0.999, Math.hypot(x, y) / R);
    const k = r > 0 ? Math.asin(r) / (Math.PI / 2) / r : 2 / Math.PI;
    const col = paint((x / R) * k, (y / R) * k, x, y, r);
    if (col) p.px(i, j, col);
  });
  if (ink) p.outline(p.face, ink);
  return p;
}
