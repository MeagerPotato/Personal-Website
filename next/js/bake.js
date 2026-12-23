// Paints a world's surface once, into two small textures the shader wraps round the ball.
//   a: material row, tone (128 is none, 16 a step), lights at night, wetness
//   b: slope to the east, slope to the north, height, how much cloud belongs here
import { M } from './palette.js';

export const SLOPE = 40;
/**
 * `surface(n, s)` fills s = { mat, tone, h, glow, wet } for unit vector n; h is the height in units of
 * the ball's radius. A generator, so that a big world can be painted a few rows per frame.
 */
export function* bake(world, W, H, rowsPerStep = 8) {
  const a = new Uint8Array(W * H * 4), b = new Uint8Array(W * H * 4), h = new Float32Array(W * H);
  const s = { mat: 'rock', tone: 0, h: 0, glow: 0, wet: 0 }, n = [0, 0, 0];
  for (let j = 0; j < H; j++) {
    const lat = ((j + 0.5) / H - 0.5) * Math.PI, cl = Math.cos(lat);
    n[1] = Math.sin(lat);
    for (let i = 0; i < W; i++) {
      const lon = ((i + 0.5) / W) * 2 * Math.PI;
      n[0] = cl * Math.sin(lon);
      n[2] = cl * Math.cos(lon);
      s.tone = s.h = s.glow = s.wet = 0;
      world.surface(n, s);
      const o = (j * W + i) * 4;
      a[o] = M[s.mat];
      a[o + 1] = Math.max(0, Math.min(255, 128 + s.tone * 16));
      a[o + 2] = s.glow * 255;
      a[o + 3] = s.wet * 255;
      h[j * W + i] = s.h;
    }
    if (j % rowsPerStep === rowsPerStep - 1) yield j / H;
  }
  const clip = (v) => Math.max(0, Math.min(255, Math.round(128 + v)));
  for (let j = 0; j < H; j++) {
    const cl = Math.max(0.08, Math.cos(((j + 0.5) / H - 0.5) * Math.PI)), dx = (2 * Math.PI * cl) / W, dy = Math.PI / H;
    for (let i = 0; i < W; i++) {
      const k = j * W + i, e = h[j * W + ((i + 1) % W)] - h[j * W + ((i + W - 1) % W)];
      const nn = h[Math.min(H - 1, j + 1) * W + i] - h[Math.max(0, j - 1) * W + i];
      b[k * 4] = clip((e / dx / 2) * SLOPE);
      b[k * 4 + 1] = clip((nn / dy / 2) * SLOPE);
      b[k * 4 + 2] = Math.max(0, Math.min(255, h[k] * 1000 + 64));
      b[k * 4 + 3] = 0;
    }
  }
  return { W, H, a, b };
}
/** The ground height at n, in radii, straight from the recipe. */
export function groundAt(world, n) {
  const s = { mat: 'rock', tone: 0, h: 0, glow: 0, wet: 0 };
  world.surface(n, s);
  return s;
}
