// Small models, built out of a few solids. Flat shaded: every face has its own corners.
import { M } from './palette.js';
import { norm, cross, sub, RAD } from './math.js';

export class Mesh {
  constructor() {
    this.v = []; // x y z nx ny nz material tone glow sway
    this.i = [];
    this.m = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
      [0, 0, 0],
    ]; // three axes and an origin
    this.stack = [];
    this.c = [0, 128, 0, 0];
  }
  /** What the next solids are made of. tone: -4..4 steps, glow: 0..1 how much it lights itself. */
  mat(name, tone = 0, glow = 0) {
    if (!(name in M)) throw new Error('no material ' + name);
    this.c = [M[name], Math.round(128 + tone * 16), Math.round(glow * 255), this.c[3]];
    return this;
  }
  /** 0 stands still; more bends in the wind. */
  sway(s) {
    this.c[3] = Math.round(s * 255);
    return this;
  }
  push() {
    this.stack.push(this.m.map((r) => [...r]));
    return this;
  }
  pop() {
    this.m = this.stack.pop();
    return this;
  }
  at(x, y, z) {
    this.m[3] = this.tf([x, y, z]);
    return this;
  }
  turn(axis, deg) {
    const c = Math.cos(deg * RAD),
      s = Math.sin(deg * RAD),
      [a, b] = axis === 'y' ? [2, 0] : axis === 'x' ? [1, 2] : [0, 1];
    const A = this.m[a],
      B = this.m[b];
    this.m[a] = A.map((v, k) => v * c + B[k] * s);
    this.m[b] = B.map((v, k) => v * c - A[k] * s);
    return this;
  }
  scale(x, y = x, z = x) {
    [x, y, z].forEach((s, k) => (this.m[k] = this.m[k].map((v) => v * s)));
    return this;
  }
  /** Stand on a ball: `axes` from math.standing, `o` the spot. */
  frame(axes, o) {
    this.m = [...axes.map((a) => [...a]), [...o]];
    return this;
  }
  tf(p) {
    const m = this.m;
    return [0, 1, 2].map((k) => m[0][k] * p[0] + m[1][k] * p[1] + m[2][k] * p[2] + m[3][k]);
  }
  /** One flat face, corners counterclockwise from outside. `soft` gives per-corner normals. */
  face(pts, soft = null) {
    const q = pts.map((p) => this.tf(p)),
      at = this.v.length / 10;
    let n = [0, 0, 0];
    for (let k = 1; k < q.length - 1; k++) {
      const c = cross(sub(q[k], q[0]), sub(q[k + 1], q[0]));
      n = [n[0] + c[0], n[1] + c[1], n[2] + c[2]];
    }
    n = norm(n);
    q.forEach((p, k) => {
      let nn = n;
      if (soft) {
        const s = soft[k],
          m = this.m;
        nn = norm([0, 1, 2].map((j) => m[0][j] * s[0] + m[1][j] * s[1] + m[2][j] * s[2]));
      }
      this.v.push(...p, ...nn, ...this.c);
    });
    for (let k = 1; k < q.length - 1; k++) this.i.push(at, at + k, at + k + 1);
    return this;
  }
  /** A box standing on y. `taper` shrinks its top. */
  box(w, h, d, taper = 1) {
    const a = w / 2,
      b = d / 2,
      c = a * taper,
      e = b * taper;
    const p = [
      [-a, 0, b],
      [a, 0, b],
      [a, 0, -b],
      [-a, 0, -b],
      [-c, h, e],
      [c, h, e],
      [c, h, -e],
      [-c, h, -e],
    ];
    for (const f of [
      [0, 1, 5, 4],
      [1, 2, 6, 5],
      [2, 3, 7, 6],
      [3, 0, 4, 7],
      [4, 5, 6, 7],
    ])
      this.face(f.map((k) => p[k]));
    return this;
  }
  /** A gable roof w wide, d long. */
  roof(w, h, d) {
    const a = w / 2,
      b = d / 2;
    this.face([
      [a, 0, b],
      [a, 0, -b],
      [0, h, -b],
      [0, h, b],
    ]);
    this.face([
      [-a, 0, -b],
      [-a, 0, b],
      [0, h, b],
      [0, h, -b],
    ]);
    this.face([
      [-a, 0, b],
      [a, 0, b],
      [0, h, b],
    ]);
    return this.face([
      [a, 0, -b],
      [-a, 0, -b],
      [0, h, -b],
    ]);
  }
  /** A turned solid: pairs of [radius, height], bottom to top. */
  lathe(profile, n = 8, soft = false, from = 0, sweep = 360) {
    for (let k = 0; k < n; k++) {
      const a = (from + (k * sweep) / n) * RAD,
        b = (from + ((k + 1) * sweep) / n) * RAD;
      for (let j = 0; j < profile.length - 1; j++) {
        const [r0, y0] = profile[j],
          [r1, y1] = profile[j + 1];
        const P = (r, t, y) => [r * Math.sin(t), y, r * Math.cos(t)];
        const pts = [],
          ns = [],
          slope = norm([y1 - y0, r0 - r1, 0]);
        const add = (r, t, y) => {
          pts.push(P(r, t, y));
          ns.push([Math.sin(t) * slope[0], slope[1], Math.cos(t) * slope[0]]);
        };
        add(r0, a, y0);
        if (r0 > 1e-6) add(r0, b, y0);
        add(r1, b, y1);
        if (r1 > 1e-6) add(r1, a, y1);
        if (pts.length > 2) this.face(pts, soft ? ns : null);
      }
    }
    return this;
  }
  cyl(r, h, n = 8, top = r) {
    return this.lathe(
      [
        [r, 0],
        [top, h],
        [0, h],
      ],
      n,
    );
  }
  cone(r, h, n = 6) {
    return this.lathe(
      [
        [r, 0],
        [0, h],
      ],
      n,
    );
  }
  /** A ball sitting with its middle at the origin. */
  ball(r, n = 8, squash = 1) {
    const k = Math.max(3, Math.round(n / 2)),
      prof = [];
    for (let j = 0; j <= k; j++) {
      const t = -Math.PI / 2 + (j * Math.PI) / k;
      prof.push([Math.max(0, Math.cos(t) * r), Math.sin(t) * r * squash]);
    }
    prof[0][0] = prof[k][0] = 0;
    return this.lathe(prof, n);
  }
  dome(r, n = 10, squash = 1) {
    const prof = [];
    for (let j = 0; j <= 4; j++)
      prof.push([Math.cos((j * Math.PI) / 8) * r, Math.sin((j * Math.PI) / 8) * r * squash]);
    prof[4][0] = 0;
    return this.lathe(prof, n);
  }
  /** A flat outline in x, y (counterclockwise) given thickness d. */
  slab(pts, d) {
    const z = d / 2;
    this.face(pts.map(([x, y]) => [x, y, z]));
    this.face([...pts].reverse().map(([x, y]) => [x, y, -z]));
    pts.forEach(([x, y], k) => {
      const [X, Y] = pts[(k + 1) % pts.length];
      this.face([
        [x, y, z],
        [x, y, -z],
        [X, Y, -z],
        [X, Y, z],
      ]);
    });
    return this;
  }
  /** A ring lying flat: radius r, tube t. */
  ring(r, t, n = 24, k = 4, flat = 1) {
    for (let i = 0; i < n; i++) {
      const a = (i * 2 * Math.PI) / n,
        b = ((i + 1) * 2 * Math.PI) / n;
      for (let j = 0; j < k; j++) {
        const u = ((j + 0.5) * 2 * Math.PI) / k,
          w = ((j + 1.5) * 2 * Math.PI) / k;
        const P = (s, q) => {
          const R = r + Math.cos(q) * t;
          return [R * Math.sin(s), Math.sin(q) * t * flat, R * Math.cos(s)];
        };
        this.face([P(a, u), P(b, u), P(b, w), P(a, w)]);
      }
    }
    return this;
  }
  /** A thin beam from a to b. */
  beam(a, b, t = 0.05) {
    const d = sub(b, a),
      l = Math.hypot(...d),
      y = norm(d),
      x = norm(cross(Math.abs(y[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], y)),
      z = cross(x, y);
    const o = this.tf(a),
      m = this.m;
    this.push();
    this.m = [x, y, z].map((v) =>
      [0, 1, 2].map((k) => m[0][k] * v[0] + m[1][k] * v[1] + m[2][k] * v[2]),
    );
    this.m.push(o);
    this.box(t, l, t);
    return this.pop();
  }
  /** 20 bytes a corner. */
  pack() {
    const n = this.v.length / 10,
      buf = new ArrayBuffer(n * 20),
      f = new Float32Array(buf),
      i8 = new Int8Array(buf),
      u8 = new Uint8Array(buf);
    for (let k = 0; k < n; k++) {
      const s = k * 10,
        o = k * 20;
      f[k * 5] = this.v[s];
      f[k * 5 + 1] = this.v[s + 1];
      f[k * 5 + 2] = this.v[s + 2];
      for (let j = 0; j < 3; j++) i8[o + 12 + j] = Math.round(this.v[s + 3 + j] * 127);
      for (let j = 0; j < 4; j++) u8[o + 16 + j] = this.v[s + 6 + j];
    }
    return { vertices: buf, index: new Uint32Array(this.i) };
  }
}
