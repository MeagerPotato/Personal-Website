// Robotics: a world that is half machine. Slate and copper plates lie over rust-coloured valleys, big
// gears turn flush with the ground, and small robots are out finding their own way about.
import { fbm } from '../noise.js';
import { latLon, smooth, clamp, dot, norm, standing, RAD } from '../math.js';
import { near } from '../scene.js';
import { rock } from '../models.js';
import { trail, folk } from './days2meet.js';

const hash = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** A place `deg` away from `n`, `turn` round it (0 is south, 90 east), and the frame it is measured in. */
const away = (n, turn, deg) => {
  const [x, , z] = standing(n),
    c = Math.cos(deg * RAD),
    s = Math.sin(deg * RAD);
  return norm(
    [0, 1, 2].map(
      (k) => n[k] * c + (x[k] * Math.sin(turn * RAD) + z[k] * Math.cos(turn * RAD)) * s,
    ),
  );
};
const bearing = (from, to) => {
  const [x, , z] = standing(from);
  return Math.atan2(dot(to, x), dot(to, z));
};
/** The wheels in the ground: place, radius in degrees, teeth. Those after the first of a train mesh with it. */
const wheels = [];
for (const [n, r, teeth, more] of [
  [
    latLon(12, 14),
    16,
    20,
    [
      [118, 9.6, 12],
      [28, 8, 10],
    ],
  ],
  [latLon(-26, -148), 14, 18, [[150, 7.8, 10]]],
]) {
  const big = { n, r, teeth, first: 0, dir: 1, lead: teeth };
  wheels.push(big);
  for (const [turn, q, T] of more) {
    const m = away(n, turn, 0.945 * (r + q)),
      st = (2 * Math.PI) / T,
      a = bearing(n, m) / ((2 * Math.PI) / teeth) - 0.25;
    wheels.push({
      n: m,
      r: q,
      teeth: T,
      first: bearing(m, n) - st * (0.75 - (a - Math.floor(a))),
      dir: -1,
      lead: teeth,
    });
  }
}
for (const w of wheels) w.cos = Math.cos((w.r + 4) * RAD);
const at = {
  field: latLon(24, -58),
  lost: latLon(-20, -66),
  pits: latLon(-26, 78),
  arena: latLon(40, 122),
  camp: latLon(-44, 10),
  line: latLon(4, 172),
};
const flat = [
  [at.field, 18, 0.02],
  [at.lost, 18, 0.002],
  [at.pits, 24, 0.008],
  [at.arena, 18, 0.02],
  [at.camp, 17, 0.006],
  [at.line, 17, 0.02],
];

// Like the back of a watch, the plates lie in rings round three middles.
const hubs = [
  { c: [12, 14], from: 16, to: 63 },
  { c: [-26, -148], from: 14, to: 57 },
  { c: [40, 122], from: 13, to: 42 },
].map((h) => {
  const n = latLon(...h.c),
    [x, , z] = standing(n);
  return { ...h, n, x, z };
});
const RING = 14,
  ROAD = 35;
/** Which plate a place is under: the direction of its middle, two dice, its ring, how far its nearest edge is. */
const P = { h: null, n: null, k: 0, k2: 0, ring: 0, edge: 0, out: 0 };
const plate = (n) => {
  let h = null,
    d = 1e9,
    best = 1e9;
  for (const q of hubs) {
    const e = Math.acos(clamp(dot(n, q.n), -1, 1)) / RAD;
    if (e - q.to < best) {
      best = e - q.to;
      h = q;
      d = e;
    }
  }
  const row = Math.max(0, Math.floor((d - h.from - 3) / RING)),
    mid = h.from + 3 + (row + 0.5) * RING,
    cols = Math.max(6, Math.round(15 * Math.sin(mid * RAD)));
  const x = (Math.atan2(dot(n, h.x), dot(n, h.z)) / (2 * Math.PI) + 1) * cols + (row % 2) * 0.5,
    i = Math.floor(x),
    W = (360 / cols) * Math.sin(mid * RAD);
  const id = i % cols,
    u = x - i,
    v = (d - h.from - 3) / RING - row;
  let eu = Math.min(u, 1 - u) * W;
  P.k = hash(id + 3, row + h.from);
  const ev = Math.min(v, 1 - v) * RING,
    z = ((i + 0.5 - (row % 2) * 0.5) / cols) * 2 * Math.PI,
    sm = Math.sin(mid * RAD),
    cm = Math.cos(mid * RAD);
  P.h = h;
  P.ring = row;
  P.edge = Math.min(eu, ev);
  P.k2 = hash(id * 3.7, row * 1.3 + h.from);
  P.out = mid - h.to;
  P.n = [0, 1, 2].map((c) => h.n[c] * cm + (h.x[c] * Math.sin(z) + h.z[c] * Math.cos(z)) * sm);
  return P;
};

// ---- things ----
/** A gear lying on the ball, curved with it: `w` a wheel, sizes in degrees, `u` units in the ball's radius. */
const gear = (m, w, u, mat = 'steel', spokes = 6) => {
  const at = (deg, turn, up) => {
    const a = deg * RAD,
      q = u * (1 + up);
    return [
      q * Math.sin(a) * Math.sin(turn),
      q * Math.cos(a) - u,
      q * Math.sin(a) * Math.cos(turn),
    ];
  };
  const T = w.teeth,
    st = (2 * Math.PI) / T,
    r1 = w.r * 0.7,
    r2 = w.r * 0.88,
    top = 0.021,
    low = 0.004;
  const flat = (a, b, s, e, up, tone) =>
    m.mat(mat, tone).face([at(a, s, up), at(b, s, up), at(b, e, up), at(a, e, up)]);
  const wall = (d, s, e, up, out, tone) =>
    m
      .mat(mat, tone)
      .face(
        out
          ? [at(d, s, low), at(d, e, low), at(d, e, up), at(d, s, up)]
          : [at(d, e, low), at(d, s, low), at(d, s, up), at(d, e, up)],
      );
  for (let i = 0; i < T; i++) {
    const a = i * st,
      b = a + st * 0.5,
      c = a + st;
    for (const [s, e] of [
      [a, b],
      [b, c],
    ]) {
      flat(r1, r2, s, e, top, i % 2 ? 0.1 : 0);
      wall(r1, s, e, top, false, -0.6);
    }
    wall(r2, b, c, top, true, -0.6);
    const s1 = a + st * 0.1,
      e1 = a + st * 0.4; // a tooth, narrower at its tip
    m.mat(mat, 0.3).face([at(r2, a, top), at(w.r, s1, top), at(w.r, e1, top), at(r2, b, top)]);
    wall(w.r, s1, e1, top, true, -0.3);
    m.mat(mat, -0.6)
      .face([at(r2, a, low), at(w.r, s1, low), at(w.r, s1, top), at(r2, a, top)])
      .face([at(w.r, e1, low), at(r2, b, low), at(r2, b, top), at(w.r, e1, top)]);
  }
  for (let i = 0; i < spokes; i++) {
    const c = (i / spokes) * 2 * Math.PI,
      half = (d, k) => (w.r * k) / d / 11;
    for (const [d0, d1] of [
      [w.r * 0.24, w.r * 0.48],
      [w.r * 0.48, w.r * 0.72],
    ]) {
      const p = half(d0, 1),
        q = half(d1, 1);
      m.mat(mat, -0.3).face([
        at(d0, c - p, top),
        at(d1, c - q, top),
        at(d1, c + q, top),
        at(d0, c + p, top),
      ]);
      m.mat(mat, -0.9)
        .face([at(d0, c - p, low), at(d1, c - q, low), at(d1, c - q, top), at(d0, c - p, top)])
        .face([at(d1, c + q, low), at(d0, c + p, low), at(d0, c + p, top), at(d1, c + q, top)]);
    }
  }
  const H = w.r * 0.28 * RAD * u; // the hub, and its bolt
  m.push()
    .at(0, u * low, 0)
    .mat('gold', -0.9)
    .cyl(H, u * 0.022, 12, H * 0.92)
    .at(0, u * 0.022, 0)
    .mat('iron')
    .cyl(H * 0.5, u * 0.012, 6)
    .pop();
};
/** A turning wheel stood on edge, half in the ground. */
const upright = (m, r, teeth, mat) => {
  const pts = [];
  for (let i = 0; i < teeth; i++)
    for (const [f, q] of [
      [0, 0.86],
      [0.16, 1],
      [0.38, 1],
      [0.54, 0.86],
    ]) {
      const a = ((i + f) / teeth) * 2 * Math.PI;
      pts.push([Math.cos(a) * r * q, Math.sin(a) * r * q]);
    }
  const n = pts.length,
    q = r * 0.66;
  for (let i = 0; i < n; i++) {
    const [x, y] = pts[i],
      [X, Y] = pts[(i + 1) % n],
      a = Math.atan2(y, x),
      b = Math.atan2(Y, X),
      z = r * 0.11;
    const I = [Math.cos(a) * q, Math.sin(a) * q],
      J = [Math.cos(b) * q, Math.sin(b) * q];
    m.mat(mat)
      .face([
        [...I, z],
        [x, y, z],
        [X, Y, z],
        [...J, z],
      ])
      .face([
        [...J, -z],
        [X, Y, -z],
        [x, y, -z],
        [...I, -z],
      ]);
    m.mat(mat, 0.4)
      .face([
        [x, y, z],
        [x, y, -z],
        [X, Y, -z],
        [X, Y, z],
      ])
      .mat(mat, -0.8)
      .face([
        [...J, z],
        [...J, -z],
        [...I, -z],
        [...I, z],
      ]);
  }
  for (let i = 0; i < 5; i++)
    m.push()
      .turn('z', i * 72)
      .mat(mat, -0.2)
      .box(r * 0.14, r * 0.7, r * 0.14)
      .pop();
  m.push()
    .at(0, 0, -r * 0.16)
    .turn('x', 90)
    .mat('gold', -0.6)
    .cyl(r * 0.22, r * 0.32, 8)
    .pop();
};
/** A small robot: four wheels, two arms and a light. */
const robot = (m, mat, lamp = 'cyan') => {
  m.push()
    .at(0, 0.09, 0)
    .mat(mat, 0.2)
    .box(0.5, 0.26, 0.56)
    .at(0, 0.26, -0.06)
    .mat('steel', 0.4)
    .box(0.3, 0.14, 0.3)
    .at(0, 0.14, 0)
    .mat(lamp, 0.3, 0.95)
    .box(0.18, 0.12, 0.18)
    .pop();
  for (const x of [-0.3, 0.3]) {
    for (const z of [-0.18, 0.18])
      m.push()
        .at(x + 0.06, 0.13, z)
        .turn('z', 90)
        .mat('ink')
        .cyl(0.14, 0.12, 8)
        .pop();
    m.mat(mat, 0.7).beam([x * 0.6, 0.3, 0.2], [x * 0.6, 0.42, 0.66], 0.1);
  }
};

export default {
  id: 'robotics',
  R: 8.5,
  tilt: 14,
  day: 70,
  precess: 96,
  cloud: 0,
  air: 0.7,
  lamp: 'orange',
  surface(n, s) {
    s.kind = '';
    // The gears lie in wells of their own.
    for (const w of wheels) {
      if (dot(n, w.n) < w.cos) continue;
      const d = Math.acos(Math.min(1, dot(n, w.n))) / RAD - w.r;
      if (d < 1.2) {
        s.mat = 'ink';
        s.h = -0.022;
        s.tone = -0.6;
        s.kind = 'well';
        s.glow = w.dir > 0 && d < -w.r * 0.34 && d > -w.r * 0.68 ? 0.5 : 0;
        return;
      }
      s.h = 0.022;
      s.mat = 'gold';
      s.tone = -0.5;
      s.kind = 'rim';
      if (d < 3) return;
    }
    // One ring road goes all the way round the big movement, over plates and valleys alike.
    const road = Math.abs(Math.acos(clamp(dot(n, hubs[0].n), -1, 1)) / RAD - ROAD);
    if (road < 2.6) {
      s.h = 0.021;
      s.kind = 'road';
      s.mat = road < 0.95 ? 'gold' : 'iron';
      s.tone = road < 0.95 ? -0.6 : -0.3;
      return;
    }
    const broad = fbm(n, 1.6, 2, 23),
      roll = fbm(n, 2.6, 2, 9);
    let pad = 0,
      ph = 0;
    for (const [c, r, h] of flat) {
      const k = smooth(0.08, 0.5, near(n, c, r));
      if (k > pad) {
        pad = k;
        ph = h;
      }
    }
    const p = plate(n),
      deck =
        fbm(p.n, 1.9, 2, 23) * 0.9 -
        p.out * 0.012 -
        0.04 +
        near(p.n, at.pits, 16) * 0.5 +
        near(p.n, at.field, 16) * 0.5 +
        near(p.n, at.line, 16) * 0.5 -
        near(p.n, at.lost, 20) * 0.9 -
        near(p.n, at.camp, 18) * 0.9;
    if (deck > 0) {
      // Plates, each a little higher or lower than the next.
      s.kind = 'deck';
      s.h = pad > 0.3 ? ph : p.k2 > 0.66 ? 0.027 : 0.018;
      if (p.edge < 0.8) {
        s.mat = 'iron';
        s.tone = -1.6;
        s.h -= 0.006;
        return;
      }
      s.mat = p.ring % 3 === 1 ? (p.k < 0.7 ? 'clay' : 'slate') : p.k > 0.66 ? 'steel' : 'slate';
      s.tone = s.mat === 'steel' ? -1 : s.mat === 'clay' ? -0.2 : p.k2 > 0.5 ? 0.7 : 0;
      return;
    }
    // The valleys between: old red ground in long smooth ridges, with a lake or two of coolant.
    const lost = Math.acos(clamp(dot(n, at.lost), -1, 1)) / RAD;
    let h = -0.008 + smooth(-0.1, 0.34, roll) * 0.07 * (1 - pad);
    const pool = roll * 0.55 + broad * 0.75 + pad * 0.8 + 0.05;
    if (pool < -0.2) {
      s.mat = pool < -0.235 ? 'shoal' : 'dune';
      s.wet = pool < -0.235 ? 0.8 : 0;
      s.tone = -0.4;
      s.h = -0.013;
      return;
    }
    h += (ph - h) * pad;
    s.h = h;
    // Where the lost robot has been, by its own reckoning.
    if (Math.abs(lost - 9) < 0.95) {
      s.mat = 'gold';
      s.tone = 0.2;
      s.kind = 'track';
      return;
    }
    s.mat = h > 0.03 ? 'dune' : h > 0.008 ? 'clay' : 'rust';
    s.tone = s.mat === 'rust' ? 0.9 : 0.1;
    s.kind = 'valley';
  },
  build(S) {
    const u = S.R / S.k;
    const crowd = (spots, mats) =>
      spots.forEach(([la, lo, h], i) =>
        S.put(la, lo, h, 1.1, (m) => folk(m, mats[i % mats.length], (i * 0.37) % 1)),
      );
    // ---- The gears: slow away, steady, slow to stop ----
    wheels.forEach((w, i) => {
      const e = Math.asin(w.n[1]) / RAD,
        o = Math.atan2(w.n[0], w.n[2]) / RAD,
        h = S.ground(w.n).h;
      S.mover(
        (m) =>
          gear(m, w, u, ['steel', 'orange', 'stone', 'orange', 'steel'][i], [6, 5, 4, 5, 4][i]),
        S.part(S.stand(e, o, 0), (t) => {
          const beat = 12,
            k = Math.floor(t / beat),
            f = clamp((t / beat - k) * 1.25),
            step = (4 * 360) / w.lead;
          return {
            at: [0, -h * u, 0],
            turn: {
              y:
                w.first / RAD +
                ((k + f * f * f * (f * (f * 6 - 15) + 10)) * step * w.dir * w.lead) / w.teeth,
            },
          };
        }),
      );
    });
    S.spot(
      'motion-profiling',
      12,
      14,
      1.2,
      'The big movement',
      'Motion profiling, in C++: away slowly, steady in the middle, and a soft stop.',
    );
    S.mover((m) => upright(m, 1.9, 12, 'orange'), S.stand(48, -20, 62), { rotor: [0.1, 9] });
    S.mover((m) => upright(m, 1.6, 10, 'steel'), S.stand(2, 100, 20), { rotor: [0.05, -12] });
    // The little train on the ring road.
    const loop = Array.from({ length: 60 }, (_, i) => away(hubs[0].n, i * 6, ROAD)),
      all = 360 * Math.sin(ROAD * RAD);
    for (let c = 0; c < 3; c++)
      S.mover(
        (m) => {
          m.push()
            .at(0, 0.1, 0)
            .mat(c ? 'white' : 'red', 0.2)
            .box(0.62, 0.42, 1.1, c ? 1 : 0.86)
            .at(0, 0.42, 0)
            .mat(c ? 'red' : 'white')
            .box(0.5, 0.08, 0.92)
            .pop();
          for (const x of [-0.31, 0.31])
            m.push().at(x, 0.24, 0).mat('gold', 0, 0.85).box(0.03, 0.17, 0.8).pop();
        },
        trail(S, loop, 3.4, { loop: true, phase: (-c * 6.4) / all }),
      );

    // ---- The field: the first team, eleven of us ----
    S.put(
      24,
      -58,
      20,
      1,
      (m) => {
        m.mat('iron')
          .box(3.3, 0.3, 3.3)
          .push()
          .at(0, 0.3, 0)
          .mat('stone', -0.6)
          .box(3.1, 0.02, 3.1)
          .pop();
        for (const s of [-1, 1]) {
          m.push()
            .at(s * 1.6, 0.3, 0)
            .mat('white')
            .box(0.14, 0.2, 3.34)
            .pop()
            .push()
            .at(0, 0.3, s * 1.6)
            .mat('white')
            .box(3.06, 0.2, 0.14)
            .pop();
          m.push()
            .at(s * 1.13, 0.325, s * 1.13)
            .mat(s < 0 ? 'red' : 'blue', 0.2)
            .box(0.8, 0.015, 0.8)
            .pop();
          m.push()
            .at(s * -1, 0.32, s)
            .mat('gold', 0.3)
            .cyl(0.26, 0.4, 7)
            .pop();
        }
        m.push().at(0, 0.325, 0).turn('y', 45).mat('white').box(0.14, 0.012, 3.9).pop();
      },
      0.16,
    );
    const floor = S.part(S.stand(24, -58, 20), () => ({ at: [0, 0.18, 0], scale: 1.15 }));
    S.mover(
      (m) => robot(m, 'red'),
      S.part(floor, (t) => ({
        at: [-0.72 + 0.25 * Math.sin(t * 0.31), 0, 0.2 + 0.5 * Math.sin(t * 0.22)],
        turn: { y: 50 * Math.sin(t * 0.27) + t * 5 },
      })),
    );
    S.mover(
      (m) => robot(m, 'blue', 'gold'),
      S.part(floor, (t) => ({
        at: [0.72 + 0.25 * Math.sin(t * 0.27 + 1), 0, -0.2 + 0.5 * Math.cos(t * 0.19)],
        turn: { y: 180 + 60 * Math.sin(t * 0.23) - t * 4 },
      })),
    );
    for (let i = 0; i < 11; i++)
      S.put(
        24 + (i < 6 ? -12 : 6 - (i - 6) * 3.4),
        -58 + (i < 6 ? (i - 2.5) * 3.6 : -14.6),
        i < 6 ? 180 : 90,
        1,
        (m) => folk(m, i % 2 ? 'orange' : 'gold', (i * 0.37) % 1),
      );
    S.spot(
      'first-team',
      24,
      -58,
      1.6,
      'The first field',
      'In 2023 I co-founded my school’s first VEX team, eleven of us, and became its lead programmer.',
    );

    // ---- Knowing where you are ----
    const way = trail(
      S,
      Array.from({ length: 24 }, (_, i) => away(at.lost, i * 15, 9)),
      1.8,
      { loop: true, scale: 1.7 },
    );
    S.mover((m) => robot(m, 'orange'), way);
    S.mover(
      (m) => {
        for (let i = 0; i < 9; i++) {
          const a = i * 2.4,
            r = 0.62 + (i % 3) * 0.3;
          m.push()
            .at(Math.sin(a) * r, 0.05, Math.cos(a) * r)
            .mat('cyan', 0.4, 0.95)
            .box(0.15, 0.1, 0.15)
            .pop();
        }
      },
      S.part(way, (t) => {
        const f = (t % 14) / 14,
          k = 0.7 + 1.2 * (1 - smooth(0, 0.6, f)) * smooth(0, 0.08, f);
        return { scale: [k, 1, k] };
      }),
    );
    S.spot(
      'knowing-where-you-are',
      -20,
      -66,
      0.9,
      'The lost robot',
      'When the wheels slip it guesses where it could be, many times over, and drops the guesses that do not fit.',
    );

    // ---- One team, three, seven, fourteen ----
    for (const [i, bays] of [1, 3, 7, 7, 7].entries())
      S.put(
        -13.5 - i * 6 - (i > 3 ? -0.8 : 0),
        78,
        0,
        1,
        (m) => {
          const w = bays * 0.46;
          m.mat('white', -0.4)
            .box(w + 0.12, 0.62, 0.62)
            .push()
            .at(0, 0.62, 0)
            .turn('y', 90)
            .mat(['gold', 'orange', 'red', 'blue', 'blue'][i], 0.2)
            .roof(0.78, 0.26, w + 0.26)
            .pop();
          for (let b = 0; b < bays; b++)
            m.push()
              .at((b - (bays - 1) / 2) * 0.46, 0.18, 0.315)
              .mat('gold', -0.4, 0.7)
              .box(0.3, 0.32, 0.02)
              .pop();
        },
        0.12,
      );
    crowd(
      [
        [-17, 68, 20],
        [-19, 90, 340],
        [-12, 84, 30],
      ],
      ['orange', 'white', 'blue'],
    );
    S.spot(
      'growing-a-program',
      -26,
      78,
      1.1,
      'The team garages',
      'One team became three, then seven, then fourteen: more than 90 members now.',
    );

    // ---- The arena ----
    S.put(
      40,
      122,
      0,
      1.15,
      (m) => {
        const out = [
            [2.1, 0],
            [2.25, 0.72],
          ],
          seats = [
            [2.25, 0.72],
            [1.75, 0.5],
            [1.25, 0.12],
          ];
        for (let i = 0; i < 24; i++)
          m.mat('iron', 0.7)
            .lathe(out, 1, false, i * 15, 15)
            .mat(['blue', 'blue', 'white', 'red', 'red', 'white'][i % 6], i % 3 === 2 ? -0.6 : 0)
            .lathe(seats, 1, false, i * 15, 15);
        m.push()
          .at(0, 0.05, 0)
          .mat('stone', -0.4)
          .cyl(1.28, 0.04, 24)
          .at(0, 0.04, 0)
          .mat('slate')
          .box(1.36, 0.05, 1.36)
          .at(0, 0.05, 0)
          .mat('white')
          .box(0.12, 0.01, 1.36)
          .pop();
        for (let i = 0; i < 8; i++)
          m.push()
            .turn('y', i * 45 + 22)
            .at(0, 0.2, 2.2)
            .mat('gold', 0, 0.85)
            .box(0.5, 0.26, 0.05)
            .pop();
        for (let i = 0; i < 4; i++)
          m.push()
            .turn('y', i * 90 + 45)
            .at(0, 0, 2.36)
            .mat('steel')
            .box(0.18, 1.5, 0.18, 0.7)
            .at(0, 1.4, -0.1)
            .turn('x', 25)
            .mat('white', 0.3, 0.95)
            .box(0.7, 0.36, 0.1)
            .pop();
      },
      0.12,
    );
    S.mover(
      (m) => robot(m, 'violet', 'gold'),
      S.part(S.stand(40, 122, 0), (t) => ({
        at: [0.42 * Math.sin(t * 0.4), 0.06, 0.4 * Math.cos(t * 0.33)],
        turn: { y: t * 14 },
        scale: 1.1,
      })),
    );
    S.spot(
      'vex-worlds',
      40,
      122,
      2.1,
      'The arena',
      'Four VEX Worlds qualifications, and National Division Finalist twice.',
    );

    // ---- The summer camp ----
    for (let i = 0; i < 5; i++)
      S.put(
        -44 + Math.cos(i * 0.9 + 1.35) * 9,
        10 + (Math.sin(i * 0.9 + 1.35) * 9) / 0.72,
        i * 50 - 60,
        1.1,
        (m) =>
          m
            .mat(['orange', 'white', 'cyan'][i % 3], 0.2)
            .roof(1, 0.74, 1.15)
            .push()
            .at(0, 0.02, 0.58)
            .mat('ink')
            .face([
              [-0.22, 0, 0],
              [0.22, 0, 0],
              [0, 0.5, 0],
            ])
            .pop(),
      );
    S.put(-44, 10, 0, 1.2, (m) =>
      m
        .mat('bark')
        .box(0.46, 0.1, 0.14)
        .push()
        .turn('y', 90)
        .box(0.46, 0.11, 0.14)
        .pop()
        .push()
        .at(0, 0.1, 0)
        .mat('orange', 0.6, 0.95)
        .cone(0.2, 0.46, 6)
        .pop(),
    );
    crowd(
      [
        [-39.5, 8, 180],
        [-41, 16, 140],
        [-47.6, 15, 40],
        [-47, 4, 320],
        [-42, 3.4, 240],
      ],
      ['gold', 'cyan', 'orange', 'white', 'red'],
    );
    S.put(-35.5, 14, 30, 1.2, (m) => robot(m, 'green', 'gold'));
    S.spot(
      'summer-camp',
      -44,
      10,
      1.1,
      'Robot camp',
      'The program ran a robotics summer camp for more than 50 students.',
    );

    // ---- The line ----
    S.put(
      4,
      172,
      0,
      1,
      (m) => {
        m.mat('iron')
          .box(3.4, 0.42, 0.7)
          .push()
          .at(0, 0.42, 0)
          .mat('ink', -0.4)
          .box(3.4, 0.03, 0.54)
          .pop();
        for (const s of [-1, 1]) {
          m.push()
            .at(s * 1.9, 0, 0)
            .mat('white', -0.2)
            .box(1.1, 1, 1.3)
            .at(0, 1, 0)
            .mat('red', 0.2)
            .roof(1.25, 0.4, 1.45)
            .pop();
          m.push()
            .at(s * 1.34, 0.42, 0)
            .mat('ink')
            .box(0.04, 0.46, 0.62)
            .pop()
            .push()
            .at(s * 1.9, 0.4, 0.655)
            .mat('gold', 0, 0.85)
            .box(0.6, 0.32, 0.02)
            .pop();
        }
      },
      0.12,
    );
    S.mover(
      (m) => {
        for (let i = -2; i < 2; i++)
          m.push()
            .at(i * 0.8 + 0.4, 0.34, 0)
            .mat(i % 2 ? 'orange' : 'cyan', 0.3)
            .box(0.38, 0.28, 0.38)
            .pop();
      },
      S.part(S.stand(4, 172, 0), (t) => ({ at: [((t * 0.16) % 1.6) - 0.8, 0, 0] })),
    );
    const reach = (t) => {
      const f = (t % 10) / 10,
        q = smooth(0.05, 0.35, f) - smooth(0.55, 0.85, f);
      return {
        q,
        dip:
          smooth(0.36, 0.42, f) -
          smooth(0.48, 0.54, f) +
          smooth(0.86, 0.91, f) -
          smooth(0.95, 1, f),
      };
    };
    const elbow = S.part(S.stand(4, 172, 0), (t) => ({
      at: [0, 0, 1.2],
      turn: { y: 180 + reach(t).q * 115 },
    }));
    S.mover(
      (m) =>
        m
          .mat('iron')
          .cyl(0.36, 0.3, 9, 0.3)
          .at(0, 0.3, 0)
          .mat('orange', 0.2)
          .beam([0, 0, 0], [0, 0.95, -0.3], 0.26)
          .push()
          .at(-0.17, 0.95, -0.3)
          .turn('z', -90)
          .mat('iron')
          .cyl(0.2, 0.34, 8)
          .pop(),
      elbow,
    );
    S.mover(
      (m) =>
        m
          .mat('orange', 0.6)
          .beam([0, 0, 0], [0, -0.05, 1.2], 0.2)
          .mat('iron')
          .beam([0, -0.05, 1.2], [0, -0.36, 1.2], 0.2),
      S.part(elbow, (t) => ({ at: [0, 1.25, -0.3], turn: { x: 4 + reach(t).dip * 9 } })),
    );
    S.spot(
      'awards',
      4,
      172,
      1.4,
      'The assembly line',
      'National Build, Create and Inspire Awards, across the program.',
    );

    // ---- What lies about ----
    S.scatter(
      {
        count: 120,
        seed: 3,
        where: (g, n, k) =>
          g.kind === 'valley' &&
          g.mat !== 'dune' &&
          k < 0.5 &&
          dot(n, at.lost) < 0.97 &&
          dot(n, at.camp) < 0.96,
        size: [1.6, 2.6],
      },
      (m, k) => rock(m, (k * 2) % 1, 'clay'),
    );
    S.scatter(
      {
        count: 110,
        seed: 9,
        where: (g, n, k) =>
          g.kind === 'deck' &&
          g.mat === 'slate' &&
          k < 0.4 &&
          ![at.field, at.pits, at.line, at.arena].some((p) => dot(n, p) > 0.94),
        size: [1, 1.3],
      },
      (m, k) => {
        if (k < 0.2)
          m.mat('iron')
            .cyl(0.5, 0.16, 8, 0.42)
            .push()
            .at(0, 0.16, 0)
            .mat('gold', -0.4)
            .cyl(0.24, 0.14, 6)
            .pop();
        else
          m.mat('steel', 0.3)
            .dome(0.46, 9, 0.8)
            .push()
            .at(0, 0.1, 0.4)
            .mat('gold', 0, 0.85)
            .box(0.24, 0.17, 0.1)
            .pop();
      },
    );
  },
};
