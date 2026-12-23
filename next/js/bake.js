// Paints a world's surface once, into two small textures the shader wraps round the ball.
//   a: material row, tone (128 is none, 16 a step), lights at night, wetness
//   b: slope to the east, slope to the north, height, where cloud keeps away
import { M } from './palette.js';

export const SLOPE = 40;
/**
 * `surface(n, s)` fills s = { mat, tone, h, glow, wet } for unit vector n; h is the height in units of
 * the ball's radius. A generator, so that a big world can be painted a few rows per frame.
 */
export function* bake(world, W, H, spots = [], rowsPerStep = 8) {
  const a = new Uint8Array(W * H * 4),
    b = new Uint8Array(W * H * 4),
    h = new Float32Array(W * H);
  const s = { mat: 'rock', tone: 0, h: 0, glow: 0, wet: 0 },
    n = [0, 0, 0];
  for (let j = 0; j < H; j++) {
    const lat = ((j + 0.5) / H - 0.5) * Math.PI,
      cl = Math.cos(lat);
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
  yield* calm(a, h, W, H);
  yield 1;
  const clip = (v) => Math.max(0, Math.min(255, Math.round(128 + v)));
  for (let j = 0; j < H; j++) {
    if (j % 32 === 0) yield 1;
    const cl = Math.max(0.08, Math.cos(((j + 0.5) / H - 0.5) * Math.PI)),
      dx = (2 * Math.PI * cl) / W,
      dy = Math.PI / H;
    for (let i = 0; i < W; i++) {
      const k = j * W + i,
        e = h[j * W + ((i + 1) % W)] - h[j * W + ((i + W - 1) % W)];
      const nn = h[Math.min(H - 1, j + 1) * W + i] - h[Math.max(0, j - 1) * W + i];
      b[k * 4] = clip((e / dx / 2) * SLOPE);
      b[k * 4 + 1] = clip((nn / dy / 2) * SLOPE);
      b[k * 4 + 2] = Math.max(0, Math.min(255, h[k] * 1000 + 64));
      if (!spots.length) continue;
      const lat = ((j + 0.5) / H - 0.5) * Math.PI,
        lon = ((i + 0.5) / W) * 2 * Math.PI;
      let clear = 0; // no cloud over a landmark
      for (const { up } of spots)
        clear = Math.max(
          clear,
          (Math.cos(lat) * (Math.sin(lon) * up[0] + Math.cos(lon) * up[2]) +
            Math.sin(lat) * up[1] -
            0.94) /
            0.06,
        );
      b[k * 4 + 3] = Math.min(1, clear * 1.6) * 255;
    }
  }
  return { W, H, a, b };
}
/**
 * The same map `w` wide, for a world seen smaller: one colour for every patch, whichever covers most
 * of it. `plain`: only a few pixels across, so softer, and without lamps and glints.
 */
export function small({ W, H, a }, w, plain) {
  const k = W / w,
    h = H / k,
    skip = Math.max(1, k >> 3),
    out = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const seen = new Map();
      for (let y = 0; y < k; y += skip)
        for (let x = 0; x < k; x += skip) {
          const o = ((j * k + y) * W + i * k + x) * 4;
          let e = seen.get(a[o]);
          if (!e) seen.set(a[o], (e = [0, 0, 0, 0]));
          e[0]++;
          for (let c = 1; c < 4; c++) e[c] += a[o + c];
        }
      const [row, [n, tone, glow, wet]] = [...seen].reduce((p, e) => (e[1][0] > p[1][0] ? e : p));
      out.set(
        plain ? [row, 128 + (tone / n - 128) * 0.5, 0, 0] : [row, tone / n, glow / n, wet / n],
        (j * w + i) * 4,
      );
    }
  return { W: w, H: h, a: out };
}
/** The ground height at n, in radii, straight from the recipe. */
export function groundAt(world, n) {
  const s = { mat: 'rock', tone: 0, h: 0, glow: 0, wet: 0 };
  world.surface(n, s);
  return s;
}

/**
 * Take out what is finer than a pixel on screen: a patch of one or two texels joins what is round it,
 * and heights and tones are softened, so that the light falls in clean areas instead of speckles.
 */
function* calm(a, h, W, H) {
  const at = (i, j) => Math.max(0, Math.min(H - 1, j)) * W + ((i + W) % W);
  for (let pass = 0; pass < 2; pass++) {
    const was = a.slice();
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        if (!i && j % 16 === 0) yield 1;
        const k = at(i, j) * 4,
          me = was[k],
          seen = [];
        if (
          was[at(i - 1, j) * 4] === me &&
          was[at(i + 1, j) * 4] === me &&
          was[at(i, j - 1) * 4] === me &&
          was[at(i, j + 1) * 4] === me
        )
          continue;
        for (let y = -1; y <= 1; y++)
          for (let x = -1; x <= 1; x++) {
            const q = at(i + x, j + y) * 4,
              f = seen.find((e) => was[e[0]] === was[q]);
            if (f) f[1]++;
            else seen.push([q, 1]);
          }
        if (seen.length < 2 || was[k + 2]) continue;
        const top = seen.reduce((p, e) => (e[1] > p[1] ? e : p)),
          mine = seen.find((e) => was[e[0]] === was[k]);
        if (mine[1] < 4 && top[1] > mine[1]) for (const c of [0, 1, 3]) a[k + c] = was[top[0] + c];
      }
  }
  const t = new Float32Array(W * H);
  for (let k = 0; k < t.length; k++) t[k] = a[k * 4 + 1];
  for (const f of [h, t])
    for (let pass = 0; pass < (f === h ? 1 : 2); pass++) {
      const was = f.slice();
      for (let j = 0; j < H; j++)
        for (let i = 0; i < W; i++) {
          if (!i && j % 16 === 0) yield 1;
          const k = at(i, j),
            m = a[k * 4];
          let sum = was[k] * 2,
            n = 2;
          for (let y = -1; y <= 1; y++)
            for (let x = -1; x <= 1; x++) {
              const q = at(i + x, j + y);
              if (f === h || a[q * 4] === m) {
                sum += was[q];
                n++;
              } // a tone never bleeds into another material
            }
          f[k] = sum / n;
        }
    }
  for (let k = 0; k < t.length; k++) if (!a[k * 4 + 2]) a[k * 4 + 1] = t[k];
}
