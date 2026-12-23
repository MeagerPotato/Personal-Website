// A small indexed-colour pixel painter. Everything is drawn at one art pixel, with no
// anti-aliasing: masks are shapes, `shade` lights a mask with a colour ramp, `outline` inks it.
import { c, RAMPS } from './palette.mjs';

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
export const bayer = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

export class Mask {
  constructor(w, h, bits) {
    this.w = w;
    this.h = h;
    this.b = bits || new Uint8Array(w * h);
  }
  at(x, y) {
    return x >= 0 && y >= 0 && x < this.w && y < this.h ? this.b[y * this.w + x] : 0;
  }
  each(fn) {
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) if (this.b[y * this.w + x]) fn(x, y);
  }
  map(fn) {
    const m = new Mask(this.w, this.h);
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) m.b[y * this.w + x] = fn(this.b[y * this.w + x], x, y) ? 1 : 0;
    return m;
  }
  or(...ms) {
    return this.map((v, x, y) => v || ms.some((m) => m.at(x, y)));
  }
  and(o) {
    return this.map((v, x, y) => v && o.at(x, y));
  }
  not(...ms) {
    return this.map((v, x, y) => v && !ms.some((m) => m.at(x, y)));
  }
  shift(dx, dy) {
    return this.map((_, x, y) => this.at(x - dx, y - dy));
  }
  flipX(axis = this.w - 1) {
    return this.map((_, x, y) => this.at(axis - x, y));
  }
  flipY(axis = this.h - 1) {
    return this.map((_, x, y) => this.at(x, axis - y));
  }
  grow(n = 1, diag = false) {
    let m = this;
    for (let i = 0; i < n; i++) {
      const a = m;
      m = a.map(
        (v, x, y) =>
          v || a.at(x - 1, y) || a.at(x + 1, y) || a.at(x, y - 1) || a.at(x, y + 1) ||
          (diag && (a.at(x - 1, y - 1) || a.at(x + 1, y - 1) || a.at(x - 1, y + 1) || a.at(x + 1, y + 1))),
      );
    }
    return m;
  }
  shrink(n = 1) {
    let m = this;
    for (let i = 0; i < n; i++) {
      const a = m;
      m = a.map((v, x, y) => v && a.at(x - 1, y) && a.at(x + 1, y) && a.at(x, y - 1) && a.at(x, y + 1));
    }
    return m;
  }
  box() {
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    this.each((x, y) => {
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    });
    return { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
}

export class Pix {
  constructor(w = 80, h = 112) {
    this.w = w;
    this.h = h;
    this.d = new Uint8Array(w * h);
  }

  // ---- shapes: each returns a Mask ----
  mask(fn) {
    return new Mask(this.w, this.h).map((_, x, y) => fn(x + 0.5, y + 0.5, x, y));
  }
  rect(x, y, w, h) {
    return this.mask((_, __, i, j) => i >= x && i < x + w && j >= y && j < y + h);
  }
  rrect(x, y, w, h, r) {
    return this.mask((a, b) => {
      if (a < x || a > x + w || b < y || b > y + h) return false;
      const dx = Math.max(x + r - a, a - (x + w - r), 0), dy = Math.max(y + r - b, b - (y + h - r), 0);
      return dx * dx + dy * dy <= r * r;
    });
  }
  disc(cx, cy, rx, ry = rx) {
    return this.mask((a, b) => ((a - cx) / rx) ** 2 + ((b - cy) / ry) ** 2 <= 1);
  }
  ring(cx, cy, r, t, ry = r) {
    return this.disc(cx, cy, r, ry).not(this.disc(cx, cy, r - t, ry - t));
  }
  poly(...pts) {
    return this.mask((a, b) => {
      let inside = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if (yi > b !== yj > b && a < ((xj - xi) * (b - yi)) / (yj - yi) + xi) inside = !inside;
      }
      return inside;
    });
  }
  /** A closed smooth shape through the points (Catmull-Rom). */
  blob(...pts) {
    const out = [], n = pts.length;
    for (let i = 0; i < n; i++) {
      const p0 = pts[(i + n - 1) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n];
      for (let k = 0; k < 10; k++) out.push(spline(p0, p1, p2, p3, k / 10));
    }
    return this.poly(...out);
  }
  /** A stroke through the points; width may be a number or a function of 0..1 along it. */
  stroke(pts, width = 1, smooth = true) {
    const path = [];
    if (smooth && pts.length > 2) {
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
        for (let k = 0; k < 24; k++) path.push(spline(p0, p1, p2, p3, k / 24));
      }
      path.push(pts[pts.length - 1]);
    } else {
      for (let i = 0; i < pts.length - 1; i++)
        for (let k = 0; k < 48; k++) {
          const t = k / 48;
          path.push([pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t]);
        }
      path.push(pts[pts.length - 1]);
    }
    const wf = typeof width === 'function' ? width : () => width;
    return this.mask((a, b) => {
      for (let i = 0; i < path.length; i++) {
        const r = wf(i / (path.length - 1)) / 2;
        const dx = path[i][0] - a, dy = path[i][1] - b;
        if (dx * dx + dy * dy <= r * r + 0.06) return true;
      }
      return false;
    });
  }
  /** A one pixel line, the way a pixel artist would place it. */
  line(x0, y0, x1, y1) {
    const m = new Mask(this.w, this.h);
    let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let e = dx + dy;
    for (;;) {
      if (x0 >= 0 && y0 >= 0 && x0 < this.w && y0 < this.h) m.b[y0 * this.w + x0] = 1;
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * e;
      if (e2 >= dy) { e += dy; x0 += sx; }
      if (e2 <= dx) { e += dx; y0 += sy; }
    }
    return m;
  }
  /** What is drawn so far, as a mask. */
  drawn() {
    return new Mask(this.w, this.h, Uint8Array.from(this.d, (v) => (v ? 1 : 0)));
  }

  // ---- paint ----
  px(x, y, col) {
    if (x >= 0 && y >= 0 && x < this.w && y < this.h) this.d[y * this.w + x] = typeof col === 'string' ? c(col) : col;
    return this;
  }
  get(x, y) {
    return this.d[y * this.w + x];
  }
  fill(m, col) {
    const k = typeof col === 'string' ? c(col) : col;
    m.each((x, y) => (this.d[y * this.w + x] = k));
    return this;
  }
  /** Fill where fn(x,y) says; fn may return a colour name or null. */
  tex(m, fn) {
    m.each((x, y) => {
      const k = fn(x, y);
      if (k) this.px(x, y, k);
    });
    return this;
  }
  /** Lines of text art: one character is one pixel, `key` says which colour. */
  art(x, y, rows, key, flip = false) {
    rows.forEach((row, j) => [...row].forEach((ch, i) => {
      if (key[ch]) this.px(x + (flip ? row.length - 1 - i : i), y + j, key[ch]);
    }));
    return this;
  }
  /**
   * Light a mask with a ramp. `form` says what solid it is:
   *   dome (a pillow), ball, tubeY (an upright tube), tubeX (a lying one), flat, or a function
   *   (x, y, box) -> 0..1. `lo`/`hi` clip the ramp, `dither` is how wide the dithered steps are.
   */
  shade(m, ramp, { form = 'dome', lo = 0, hi = 4, light = [-0.55, -0.75, 0.55], dither = 0.5, depth = 6, bias = 0, gain = 1 } = {}) {
    const names = typeof ramp === 'string' ? RAMPS[ramp].map((_, i) => ramp + i) : ramp;
    const top = Math.min(hi, names.length - 1);
    const L = Math.hypot(...light);
    const l = light.map((v) => v / L);
    const box = m.box();
    let dist;
    if (form === 'dome') dist = distance(m);
    const tone = (x, y) => {
      if (typeof form === 'function') return form(x, y, box);
      if (form === 'flat') return 0.5;
      let nx = 0, ny = 0, nz = 1;
      if (form === 'ball') {
        nx = (x + 0.5 - (box.x0 + box.w / 2)) / (box.w / 2);
        ny = (y + 0.5 - (box.y0 + box.h / 2)) / (box.h / 2);
        nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      } else if (form === 'tubeY' || form === 'tubeX') {
        // Across the run of pixels the mask has on this row (or column).
        const [a, b] = run(m, x, y, form === 'tubeY');
        const t = ((form === 'tubeY' ? x : y) + 0.5 - a) / (b - a) * 2 - 1;
        if (form === 'tubeY') nx = t * 0.96; else ny = t * 0.96;
        nz = Math.sqrt(Math.max(0, 1 - t * t * 0.92));
      } else {
        const d = (i, j) => Math.min(depth, dist[Math.max(0, Math.min(this.h - 1, j)) * this.w + Math.max(0, Math.min(this.w - 1, i))]);
        const hh = (v) => Math.sqrt(Math.max(0, 1 - (1 - v / depth) ** 2)) * depth;
        nx = -(hh(d(x + 1, y)) - hh(d(x - 1, y))) / 2;
        ny = -(hh(d(x, y + 1)) - hh(d(x, y - 1))) / 2;
        nz = 1;
        const n = Math.hypot(nx, ny, nz);
        nx /= n; ny /= n; nz /= n;
      }
      return 0.5 + 0.5 * (nx * l[0] + ny * l[1] + nz * l[2]);
    };
    m.each((x, y) => {
      let t = lo + ((tone(x, y) - 0.5) * gain + 0.5 + bias) * (top - lo + 0.999);
      const f = t - Math.floor(t);
      let k = Math.floor(t);
      if (dither > 0) {
        const edge = (f - (1 - dither)) / dither; // the upper part of a step dithers into the next
        if (edge > 0 && bayer(x, y) < edge) k++;
      }
      k = Math.max(lo, Math.min(top, k));
      this.px(x, y, names[k]);
    });
    return this;
  }
  /** Ink round a mask, outside it. */
  outline(m, col = 'ink0', { diag = false, where = null } = {}) {
    const k = typeof col === 'string' ? c(col) : col;
    m.grow(1, diag).not(m).each((x, y) => {
      if (!where || where(x, y)) this.d[y * this.w + x] = k;
    });
    return this;
  }
  /** The mask's own border pixels on the given sides: 'l','t','r','b'. */
  rim(m, sides, col) {
    const k = typeof col === 'string' ? c(col) : col;
    m.each((x, y) => {
      if ((sides.includes('l') && !m.at(x - 1, y)) || (sides.includes('r') && !m.at(x + 1, y)) ||
          (sides.includes('t') && !m.at(x, y - 1)) || (sides.includes('b') && !m.at(x, y + 1)))
        this.d[y * this.w + x] = k;
    });
    return this;
  }
  /** Copy another Pix on top. */
  blit(o, dx = 0, dy = 0, { flipX = false, flipY = false, only = null } = {}) {
    for (let y = 0; y < o.h; y++)
      for (let x = 0; x < o.w; x++) {
        const v = o.d[y * o.w + x];
        if (!v || (only && !only.at(x, y))) continue;
        this.px(dx + (flipX ? o.w - 1 - x : x), dy + (flipY ? o.h - 1 - y : y), v);
      }
    return this;
  }
  /** Swap colours: { from: to }. */
  swap(map, m = null) {
    const t = Object.entries(map).map(([a, b]) => [c(a), c(b)]);
    for (let i = 0; i < this.d.length; i++) {
      if (m && !m.b[i]) continue;
      const hit = t.find(([a]) => a === this.d[i]);
      if (hit) this.d[i] = hit[1];
    }
    return this;
  }
}

function spline(p0, p1, p2, p3, t) {
  const f = (a, b, d, e) =>
    0.5 * (2 * b + (d - a) * t + (2 * a - 5 * b + 4 * d - e) * t * t + (3 * b - a - 3 * d + e) * t * t * t);
  return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])];
}

function run(m, x, y, horizontal) {
  let a = horizontal ? x : y, b = a;
  if (horizontal) { while (m.at(a - 1, y)) a--; while (m.at(b + 1, y)) b++; }
  else { while (m.at(x, a - 1)) a--; while (m.at(x, b + 1)) b++; }
  return [a, b + 1];
}

/** Distance to the outside, good enough for a pillow (two-pass chamfer). */
function distance(m) {
  const { w, h } = m, d = new Float32Array(w * h);
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      d[y * w + x] = m.b[y * w + x] ? Math.min(at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.41, at(x + 1, y - 1) + 1.41) : 0;
  for (let y = h - 1; y >= 0; y--)
    for (let x = w - 1; x >= 0; x--)
      if (m.b[y * w + x])
        d[y * w + x] = Math.min(d[y * w + x], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.41, at(x - 1, y + 1) + 1.41);
  return d;
}
