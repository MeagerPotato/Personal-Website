// Days2Meet: gentle farmland, and a poll once you look twice. On one side the fields are hours, days
// across and hours down; on the other they are whole days, a month of them. The more people are free,
// the greener the field, and every footpath leads to the best one.
import { fbm, noise } from '../noise.js';
import { latLon, smooth, clamp, dot, cross, norm, mulS, compose, RAD } from '../math.js';
import { near } from '../scene.js';
import { boat } from '../models.js';

const hash = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const at = {
  best: latLon(22, 8),
  clock: latLon(-13, 38),
  gate: latLon(37, -46),
  store: latLon(-27, -34),
  mill: latLon(3, -76),
  autumn: latLon(12, 172),
  planner: latLon(-24, 128),
  sea: latLon(-58, 70),
  mere: latLon(33, 74),
  loch: latLon(-22, -128),
  table: latLon(15.4, 8),
};
const flat = [
  [at.best, 14, 0.016],
  [at.clock, 13, 0.014],
  [at.gate, 13, 0.016],
  [at.store, 11, 0.016],
  [at.planner, 14, 0.026],
  [at.autumn, 12, 0.016],
];

// ---- footpaths: from the villages and farms to the best field ----
const arc = (a, b) => ({
  a,
  b,
  n: norm(cross(a, b)),
  mid: norm([a[0] + b[0], a[1] + b[1], a[2] + b[2]]),
  cos: Math.cos((Math.acos(dot(a, b)) / 2) * 1.02),
});
const paths = [at.clock, at.gate, at.store, latLon(47, 34)].map((p) => arc(p, at.best));
const onPath = (n) => {
  let d = 9;
  for (const p of paths)
    if (dot(n, p.mid) > p.cos)
      d = Math.min(
        d,
        Math.abs(
          dot(n, p.n) / RAD +
            noise(n[0] * 5, n[1] * 5, n[2] * 5) *
              1.8 *
              Math.min(1, (1 - Math.max(dot(n, p.a), dot(n, p.b))) * 40),
        ),
      );
  return d;
};
// ---- the two rivers, by longitude ----
const west = (lat) => -84 + 9 * Math.sin(lat / 11) + 4 * Math.sin(lat / 5.3 + 1);
const east = (lat) => 100 + 10 * Math.sin(lat / 13 + 2) + 4 * Math.sin(lat / 6);

/** How many are free, 0 to 1: best round one field, with a second and a third choice elsewhere. */
const free = (n, k) =>
  1.05 * near(n, at.best, 34) +
  0.62 * near(n, at.clock, 26) +
  0.5 * near(n, at.gate, 24) +
  0.62 * near(n, at.autumn, 38) +
  0.5 * near(n, at.planner, 26) +
  (k - 0.5) * 0.5 +
  0.22;

// ---- going somewhere on foot: also used by robotics and model-rocketry ----
/** A pose that walks through unit vectors `pts` over the ground: there and back, or round if `loop`. */
export function trail(
  S,
  pts,
  degPerSec,
  { loop = false, wait = 0, phase = 0, scale = 1, lift = 0 } = {},
) {
  const P = [],
    stops = loop ? [...pts, pts[0]] : pts;
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i],
      b = stops[i + 1],
      k = Math.max(1, Math.ceil(Math.acos(clamp(dot(a, b), -1, 1)) / RAD));
    for (let j = 0; j < k; j++) P.push(norm([0, 1, 2].map((c) => a[c] + ((b[c] - a[c]) * j) / k)));
  }
  P.push(stops.at(-1));
  const h = P.map((n) => S.ground(n).h),
    at = [0];
  for (let i = 1; i < P.length; i++)
    at.push(at[i - 1] + Math.acos(clamp(dot(P[i - 1], P[i]), -1, 1)) / RAD);
  const all = at.at(-1),
    leg = all / degPerSec + wait,
    round = loop ? all / degPerSec : leg * 2;
  return (t) => {
    let u = (((t + phase * round) % round) + round) % round,
      back = false;
    if (!loop && u > leg) {
      u -= leg;
      back = true;
    }
    let d = Math.min(all, u * degPerSec),
      i = 1;
    if (back) d = all - d;
    while (i < P.length - 1 && at[i] < d) i++;
    const f = (d - at[i - 1]) / (at[i] - at[i - 1] || 1),
      up = norm([0, 1, 2].map((c) => P[i - 1][c] + (P[i][c] - P[i - 1][c]) * f));
    const go = norm([0, 1, 2].map((c) => (P[i][c] - P[i - 1][c]) * (back ? -1 : 1))),
      x = norm(cross(up, go));
    return compose(
      mulS(up, S.R * (1 + h[i - 1] + (h[i] - h[i - 1]) * f) + lift),
      [x, up, cross(x, up)],
      scale * S.k,
    );
  };
}
/** A footpath as it was painted, from its far end to the best field. */
const along = (p, short = 0.93) =>
  Array.from({ length: 14 }, (_, i) => {
    let n = norm([0, 1, 2].map((c) => p.a[c] + ((p.b[c] - p.a[c]) * i * short) / 13));
    for (let k = 0; k < 2; k++) {
      const d =
        dot(n, p.n) +
        noise(n[0] * 5, n[1] * 5, n[2] * 5) *
          1.8 *
          RAD *
          Math.min(1, (1 - Math.max(dot(n, p.a), dot(n, p.b))) * 40);
      n = norm([0, 1, 2].map((c) => n[c] - p.n[c] * d));
    }
    return n;
  });

// ---- things: few parts, each of them wide enough to be seen from far away ----
/** Somebody, as wide as a door. */
export const folk = (m, shirt = 'blue', k = 0.5) =>
  m
    .mat(shirt, 0.3)
    .box(0.24, 0.3, 0.2, 0.8)
    .push()
    .at(0, 0.3, 0)
    .mat(k > 0.5 ? 'skin' : 'sand', 0.3)
    .box(0.18, 0.17, 0.18)
    .pop();
export const cottage = (m, wall = 'white', roof = 'brick') => {
  m.mat(wall)
    .box(0.72, 0.42, 0.86)
    .push()
    .at(0, 0.42, 0)
    .mat(roof, 0.3)
    .roof(0.92, 0.42, 1.02)
    .pop();
  m.push().at(0, 0.1, 0.435).mat('gold', 0, 0.85).box(0.26, 0.24, 0.02).pop();
};
const barn = (m, wall = 'brick') => {
  m.mat(wall, 0.4)
    .box(1, 0.55, 1.4)
    .push()
    .at(0, 0.55, 0)
    .mat('white', -0.5)
    .roof(1.2, 0.55, 1.55)
    .pop();
  m.push().at(0, 0, 0.71).mat('white').box(0.48, 0.42, 0.02).pop();
  m.push()
    .at(0.85, 0, -0.3)
    .mat('stone')
    .cyl(0.27, 1.15, 8)
    .at(0, 1.15, 0)
    .mat('slate', 0.6)
    .dome(0.27, 8)
    .pop();
};
const bale = (m) =>
  m.push().at(-0.2, 0.22, 0).turn('z', -90).mat('gold', -0.5).cyl(0.22, 0.4, 8).pop();
const tent = (m, mat) =>
  m
    .mat(mat, 0.3)
    .roof(0.95, 0.72, 1.1)
    .push()
    .at(0, 0.02, 0.56)
    .mat('ink')
    .face([
      [-0.2, 0, 0],
      [0.2, 0, 0],
      [0, 0.46, 0],
    ])
    .pop();
const mill = (m) => {
  m.mat('white')
    .cyl(0.42, 1.05, 8, 0.27)
    .push()
    .at(0, 1.05, 0)
    .mat('brick', 0.2)
    .dome(0.33, 8, 0.9)
    .pop();
  m.push().at(0, 0, 0.4).mat('wood', -0.5).box(0.24, 0.36, 0.08).pop();
};
const sails = (m) => {
  for (let i = 0; i < 4; i++)
    m.push()
      .at(0, 1.05, 0.46)
      .turn('z', i * 90 + 20)
      .mat('wood', -0.4)
      .box(0.07, 0.9, 0.05)
      .at(0.13, 0.2, 0)
      .mat('white', 0.6)
      .box(0.24, 0.7, 0.03)
      .pop();
};
export const oak = (m, k = 0.5, mat = 'grass') =>
  m
    .mat('bark')
    .cyl(0.09, 0.4, 5)
    .push()
    .at(0, 0.62, 0)
    .mat(mat, k * 1.2 - 0.4)
    .sway(0.15)
    .ball(0.42, 7, 0.85)
    .pop()
    .sway(0);
export const fir = (m, k = 0.5, mat = 'forest') =>
  m
    .mat('bark')
    .cyl(0.09, 0.2, 4)
    .push()
    .at(0, 0.16, 0)
    .mat(mat, k * 0.8 - 0.2)
    .cone(0.42, 1.05, 6)
    .pop();

export default {
  id: 'days2meet',
  R: 9,
  tilt: 17,
  day: 64,
  precess: 90,
  cloud: 0.15,
  sway: 0.05,
  surface(n, s) {
    s.kind = '';
    const lat = Math.asin(n[1]) / RAD,
      lon = Math.atan2(n[0], n[2]) / RAD,
      cl = Math.cos(lat * RAD);
    const roll = fbm(n, 2.2, 2, 3),
      fell = fbm(n, 2.4, 2, 12);
    const rd =
      Math.min(Math.abs(lon - west(lat)), Math.abs(lon - east(lat))) * cl -
      (1.3 + smooth(10, -45, lat) * 1.6);
    let v =
      0.2 +
      roll * 0.46 -
      0.62 * near(n, at.sea, 62) -
      0.5 * near(n, at.mere, 20) -
      0.62 * near(n, at.loch, 32) +
      0.35 * near(n, at.planner, 24) +
      0.3 * near(n, at.clock, 20) +
      0.2 * near(n, at.store, 16);
    const dry = v > 0;
    v = Math.min(v, rd * 0.02);
    if (v < 0) {
      s.mat = dry
        ? rd > -0.6
          ? 'shoal'
          : 'sea'
        : v > -0.02
          ? 'foam'
          : v > -0.075
            ? 'shoal'
            : 'sea';
      s.wet = 0.8;
      return;
    }
    // Rolling country, and high moors round the top.
    const moor = smooth(52, 64, lat + roll * 22),
      down = smooth(
        -0.02,
        0.24,
        fell -
          0.34 * near(n, at.best, 40) -
          0.3 * near(n, at.clock, 18) -
          0.2 * near(n, at.autumn, 26),
      );
    let h =
      (0.008 + (roll + 0.4) * 0.018 + down * 0.05 + moor * 0.03) * smooth(-0.01, 0.12, v) + 0.003;
    for (const [c, r, ph] of flat) h += (ph - h) * smooth(0.1, 0.7, near(n, c, r));
    s.h = h;
    if (v < 0.02 && rd > 1.5) {
      s.mat = 'sand';
      return;
    }
    if (moor > 0.5 || lat < -66) {
      s.mat = lat > 73 + roll * 14 || lat < -80 ? 'snow' : 'moss';
      s.tone = roll * 1.2;
      s.kind = 'moor';
      return;
    }
    if (onPath(n) < 0.95) {
      s.mat = 'sand';
      s.tone = 0.7;
      s.kind = 'path';
      return;
    }
    const heart = near(n, at.best, 11);
    if (heart > 0.05) {
      s.mat = 'green';
      s.tone = -0.2;
      s.kind = 'best';
      s.glow = near(n, at.table, 5) > 0.1 ? 0.5 : 0;
      return;
    }
    if (near(n, at.clock, 10.5) > 0.1) {
      s.mat = 'stone';
      s.tone = -0.6;
      s.kind = 'square';
      s.glow = near(n, at.clock, 5) > 0.1 ? 0.5 : 0;
      return;
    }
    // Hills and woods, left as they were. The fields go round them.
    if (down > 0.5) {
      s.mat = down > 0.93 ? 'grass' : 'forest';
      s.tone = down > 0.93 ? -0.3 : 0.5;
      s.kind = down > 0.58 ? 'wood' : 'down';
      return;
    }
    if (rd < 2.4) {
      s.mat = 'grass';
      s.tone = -0.4;
      s.kind = 'bank';
      return;
    }
    // The fields, days across and hours down. Their lines bend a little with the land.
    const month = lon > east(lat) || lon < west(lat),
      W = month ? 18 : 14,
      H = month ? 15 : 11;
    const x =
        (lon + 360 * (lon < -100) + 9 * noise(n[0] * 1.5, n[1] * 1.5 + 4, n[2] * 1.5)) / W + 0.5,
      y = (lat + 8 * noise(n[0] * 1.6 + 9, n[1] * 1.6, n[2] * 1.6)) / H + 0.25;
    const i = Math.floor(x),
      j = Math.floor(y),
      u = (x - i) * W * cl,
      w = (y - j) * H;
    // The weekend that everybody kept: two days of the month have turned.
    if (month && near(n, at.autumn, 21) > 0.24) {
      s.mat = 'dune';
      s.tone = 0.2;
      s.kind = 'october';
      return;
    }
    const level = (j) =>
        clamp(Math.floor(free(latLon((j + 0.25) * H, i * W), hash(i, j)) * 5), 0, 4),
      me = level(j);
    if (
      Math.min(u, W * cl - u) < 0.85 ||
      (Math.min(w, H - w) < 0.8 && level(w < H / 2 ? j - 1 : j + 1) !== me)
    ) {
      s.mat = 'forest';
      s.tone = -0.2;
      s.h += 0.003;
      s.kind = 'hedge';
      return;
    }
    s.mat = ['sand', 'meadow', 'meadow', 'grass', 'green'][me];
    s.tone = [0, 1.1, -0.3, 0, 0.3][me];
    s.kind = 'field' + me;
  },

  build(S) {
    // ---- The best field: everybody can make it ----
    S.put(24, 8, 0, 1, (m) => {
      m.mat('bark')
        .cyl(0.27, 1, 7, 0.2)
        .beam([0, 0.7, 0], [0.6, 1.3, 0], 0.16)
        .beam([0, 0.7, 0], [-0.6, 1.3, 0], 0.16);
      for (const [x, y, z, r, k] of [
        [0, 1.62, 0, 0.92, 0.7],
        [0.82, 1.36, 0.1, 0.66, 0.2],
        [-0.8, 1.4, 0, 0.68, 0],
        [0.1, 1.32, 0.72, 0.62, 0.4],
        [0, 1.4, -0.7, 0.62, -0.3],
      ])
        m.push()
          .at(x, y, z)
          .mat('meadow', k - 0.2)
          .sway(0.15)
          .ball(r, 9, 0.72)
          .pop()
          .sway(0);
      // Lanterns in the tree.
      for (let i = 0; i < 5; i++)
        m.push()
          .turn('y', i * 72 + 36)
          .at(1.02, 0.82, 0)
          .mat('gold', 0.3, 0.9)
          .box(0.17, 0.2, 0.17)
          .pop();
    });
    S.put(15.4, 8, 0, 1, (m) => {
      m.mat('wood', -0.4)
        .cyl(0.2, 0.26, 6)
        .push()
        .at(0, 0.26, 0)
        .mat('white', 0.3)
        .cyl(0.78, 0.09, 14)
        .at(0, 0.09, 0)
        .mat('red', 0.3)
        .cyl(0.24, 0.07, 8)
        .pop();
      for (let i = 0; i < 7; i++) {
        m.push()
          .turn('y', i * 51.4)
          .at(0, 0, 1.08)
          .turn('y', 180)
          .scale(1.25);
        folk(m, ['blue', 'orange', 'pink', 'gold', 'red', 'cyan', 'violet'][i], (i * 0.37) % 1);
        m.pop();
      }
    });
    S.spot(
      'best-field',
      21,
      8,
      2.4,
      'The best field',
      'The greener a field, the more people are free. Every path leads to this one.',
    );
    paths.forEach((p, i) =>
      S.mover(
        (m) => {
          folk(m, ['orange', 'blue', 'red', 'violet'][i], (i * 0.61) % 1);
          if (i % 2) {
            m.at(0.34, 0, -0.1);
            folk(m, ['pink', 'cyan'][i >> 1], (i * 0.23) % 1);
          }
        },
        trail(S, along(p, 0.8), 1.1, { wait: 9, phase: i * 0.17, scale: 1.2 }),
      ),
    );

    // ---- The village with the clock ----
    S.put(-13, 38, 20, 1.2, (m) => {
      m.mat('stone', 0.5).box(0.66, 1.2, 0.66);
      for (const s of [0, 1, 2, 3])
        m.push()
          .turn('y', s * 90)
          .at(0, 0.66, 0.335)
          .mat('gold', 0.4, 0.95)
          .box(0.46, 0.46, 0.02)
          .at(-0.03, 0.2, 0.02)
          .mat('ink')
          .box(0.07, 0.2, 0.01)
          .at(0.07, 0, 0)
          .box(0.2, 0.07, 0.01)
          .pop();
      m.push().at(0, 1.2, 0).mat('slate', 0.4).cone(0.56, 0.62, 4).pop();
    });
    [
      ['white', 'brick'],
      ['stone', 'slate'],
      ['white', 'brick'],
      ['white', 'slate'],
      ['stone', 'brick'],
      ['white', 'brick'],
      ['stone', 'slate'],
    ].forEach(([w, r], i) => {
      const a = (i * 51.4 + 12) * RAD,
        d = 7.8 + (i % 3);
      S.put(-13 + Math.cos(a) * d, 38 + (Math.sin(a) * d) / 0.97, i * 51.4 + 12 + 180, 1.05, (m) =>
        cottage(m, w, r),
      );
    });
    S.spot(
      'dates-and-times',
      -13,
      38,
      2,
      'Dates and times',
      'The classic grid: days across, hours down, painted by dragging.',
    );
    // Someone is painting a column right now.
    S.mover(
      (m) => {
        m.push()
          .at(0, 0.18, 0)
          .mat('red', 0.3)
          .box(0.36, 0.26, 0.84)
          .at(0, 0.26, -0.16)
          .mat('white')
          .box(0.34, 0.26, 0.36)
          .pop();
        for (const x of [-0.26, 0.26])
          m.push()
            .at(x + 0.07, 0.22, -0.22)
            .turn('z', 90)
            .mat('ink')
            .cyl(0.24, 0.14, 8)
            .pop()
            .push()
            .at(x + 0.06, 0.13, 0.32)
            .turn('z', 90)
            .mat('ink')
            .cyl(0.14, 0.12, 6)
            .pop();
      },
      trail(S, [latLon(8, 32), latLon(1, 31), latLon(1, 35), latLon(8, 36)], 0.9, {
        loop: true,
        scale: 1.25,
      }),
    );

    // ---- No accounts: a farm whose gate is always open ----
    S.put(40, -50, -30, 1.1, (m) => barn(m));
    S.put(33.4, -39.5, -62, 1.25, (m) => {
      for (const x of [-0.62, 0.62])
        m.push().at(x, 0, 0).mat('white', 0.4).box(0.17, 0.72, 0.17).pop();
      for (const y of [0.18, 0.48])
        m.mat('white', 0.2)
          .beam([-0.62, y, 0], [-1, y, 0.75], 0.12)
          .beam([0.62, y, 0], [1, y, 0.75], 0.12);
    });
    for (const [la, lo] of [
      [33, -51],
      [31.5, -47.5],
      [46, -41],
    ])
      S.put(la, lo, la * 40, 1.2, bale);
    S.spot(
      'the-details-that-make-it-usable',
      37,
      -45,
      1.4,
      'An open gate',
      'No accounts here: type a name and start marking.',
    );

    // ---- The granary: small, and shut properly ----
    S.put(-27, -34, -30, 1.15, (m) => {
      m.mat('stone', 0.5)
        .cyl(0.52, 1, 10, 0.48)
        .push()
        .at(0, 1, 0)
        .mat('slate', 0.3)
        .cone(0.68, 0.5, 10)
        .pop();
      m.push().at(0, 0.62, 0).mat('iron').cyl(0.535, 0.13, 10, 0.53).pop();
      m.push()
        .at(0, 0, 0.5)
        .mat('iron', -0.6)
        .box(0.42, 0.52, 0.08)
        .at(0, 0.17, 0.05)
        .mat('gold', 0.3, 0.95)
        .box(0.17, 0.19, 0.03)
        .pop();
      for (let i = 1; i < 9; i++)
        m.push()
          .turn('y', i * 40)
          .at(0, 0, 1.3)
          .mat('stone', i % 2 ? -0.3 : -0.8)
          .box(0.94, 0.3, 0.2)
          .pop();
    });
    S.mover(
      (m) => {
        folk(m, 'blue', 0.7);
        m.at(0.2, 0.18, 0.1).mat('gold', 0, 0.95).box(0.13, 0.15, 0.13);
      },
      S.hover(-27, -34, 0, S.k * 1.95, -14, { bob: 0, scale: 1.2 }),
    );
    S.spot(
      'security-on-purpose',
      -27,
      -34,
      1.7,
      'The granary',
      'Names and email addresses deserve a lock. I wrote up a security audit before launch.',
    );

    // ---- The mill turns when the water comes, not every five seconds ----
    const bankLon = west(3) + 7.4;
    S.put(3, bankLon, 90, 1.1, (m) => {
      m.mat('white')
        .box(0.95, 0.66, 1.15)
        .push()
        .at(0, 0.66, 0)
        .mat('brick', 0.3)
        .roof(1.15, 0.5, 1.35)
        .pop();
      m.push().at(0.2, 0.16, 0.58).mat('gold', 0, 0.85).box(0.26, 0.26, 0.02).pop();
    });
    S.mover(
      (m) => {
        for (let i = 0; i < 8; i++)
          m.push()
            .at(0, 0.42, 0)
            .turn('z', i * 45)
            .mat('wood', i % 2 ? 0.7 : -0.2)
            .box(0.12, 0.74, 0.24)
            .at(0, 0.6, 0)
            .box(0.44, 0.12, 0.3)
            .pop();
      },
      S.stand(3, west(3) + 2.6, 0),
      { rotor: [0.42, -28] },
    );
    S.spot(
      'no-polling',
      3,
      bankLon,
      1.4,
      'The mill',
      'Answers load with the page and refresh when you ask, not every five seconds.',
    );

    // ---- Windmills: the Event Planner's hill ----
    for (const [i, la, lo, k] of [
      [0, -23, 130, 1.12],
      [1, -15, 119, 0.92],
      [2, -33, 119, 0.92],
    ]) {
      S.put(la, lo, 330, k, mill);
      S.mover(sails, S.stand(la, lo, 330, undefined, k), { rotor: [1.05, 24 + i * 5] });
    }
    S.spot(
      'event-planner',
      -23,
      126,
      2,
      'Mill hill',
      'The Event Planner can move the dates; the answers people already gave move with them.',
    );

    // ---- That weekend in October ----
    S.scatter(
      {
        count: 230,
        seed: 21,
        lat: 12,
        lon: 172,
        reach: 21,
        where: (g, n) => g.kind === 'october' && dot(n, at.autumn) < 0.988,
        size: [1, 1.5],
      },
      (m, k) => oak(m, k, k > 0.6 ? 'orange' : k > 0.3 ? 'lava' : 'brick'),
    );
    S.put(14, 169, 200, 1.2, (m) => {
      m.push()
        .at(0, 0.16, 0)
        .mat('cyan', 0.3)
        .box(0.62, 0.3, 1.3)
        .at(0, 0.3, -0.05)
        .mat('white', 0.3)
        .box(0.6, 0.3, 1.2, 0.9)
        .pop();
      for (const s of [-1, 1])
        m.push()
          .at(s * 0.3, 0.52, 0.05)
          .mat('gold', 0, 0.8)
          .box(0.02, 0.17, 0.7)
          .pop();
      for (const x of [-0.2, 0.36])
        for (const z of [-0.4, 0.4])
          m.push().at(x, 0.15, z).turn('z', 90).mat('ink').cyl(0.16, 0.14, 8).pop();
    });
    S.put(9, 177, 250, 1.1, (m) => tent(m, 'blue'));
    S.put(7, 169, 130, 1.1, (m) => tent(m, 'white'));
    S.put(9.6, 172.6, 0, 1.2, (m) =>
      m
        .mat('bark')
        .box(0.4, 0.09, 0.12)
        .push()
        .turn('y', 90)
        .box(0.4, 0.1, 0.12)
        .pop()
        .push()
        .at(0, 0.1, 0)
        .mat('orange', 0.6, 0.95)
        .cone(0.17, 0.4, 6)
        .pop(),
    );
    for (const [i, la, lo] of [
      [0, 12, 174.5],
      [1, 6.8, 173.4],
      [2, 9.2, 169.8],
    ])
      S.put(la, lo, [150, 20, 260][i], 1.15, (m) =>
        folk(m, ['red', 'white', 'green'][i], (i * 0.37) % 1),
      );
    S.spot(
      'dates-only',
      11,
      172,
      1.2,
      'That weekend in October',
      'Dates only: a month where people mark whole days. No times, no time zones.',
    );

    // ---- Winter break, at the top ----
    S.put(80, 10, 0, 1.15, (m) => {
      m.mat('wood')
        .box(1.2, 0.5, 0.9)
        .push()
        .at(0, 0.5, 0)
        .turn('y', 90)
        .mat('snow', 0.5)
        .roof(1.2, 0.6, 1.4)
        .pop();
      m.push().at(0.36, 0.7, -0.15).mat('stone').box(0.2, 0.5, 0.2).pop();
      for (const x of [-0.32, 0.32])
        m.push().at(x, 0.14, 0.455).mat('gold', 0, 0.9).box(0.26, 0.22, 0.02).pop();
    });
    S.scatter(
      {
        count: 24,
        seed: 6,
        lat: 80,
        lon: 10,
        reach: 15,
        where: (g, n) => dot(n, latLon(76, 10)) < 0.988,
        size: [1, 1.6],
      },
      (m, k) => fir(m, k, k > 0.6 ? 'snow' : 'forest'),
    );
    S.spot(
      'winter-break',
      80,
      10,
      1.3,
      'Winter break',
      'Whole days count here: hours are meaningless up at the cabin.',
    );

    // ---- Woods, farms, boats, birds ----
    S.scatter({ count: 800, seed: 2, where: (g) => g.kind === 'wood', size: [1, 1.5] }, (m, k) =>
      k > 0.6 ? fir(m, k) : oak(m, k * 1.4),
    );
    S.scatter({ count: 420, seed: 3, where: (g) => g.kind === 'hedge', size: [0.8, 1.1] }, (m, k) =>
      oak(m, k),
    );
    for (const [la, lo, kind] of [
      [46, 116, 0],
      [-6, 84, 1],
      [20, -118, 0],
      [-40, -88, 1],
      [-44, 160, 0],
      [48, -150, 1],
    ])
      S.put(la, lo, lo * 3, 1, (m) => (kind ? cottage(m) : barn(m)));
    S.mover(
      (m) => boat(m.scale(2)),
      S.stand(-36, 86, 60, (t) => ({
        lift: Math.sin(t * 1.3) * 0.02,
        turn: Math.sin(t * 0.13) * 25,
      })),
    );
    S.mover(
      (m) =>
        m
          .mat('ink')
          .box(0.44, 0.16, 1.7, 0.9)
          .push()
          .at(0, 0.16, -0.1)
          .mat('red')
          .box(0.36, 0.26, 1)
          .pop(),
      trail(
        S,
        Array.from({ length: 16 }, (_, i) => latLon(26 - i * 3.4, east(26 - i * 3.4))),
        0.7,
      ),
    );
    S.mover(
      (m) => {
        for (let i = 0; i < 5; i++) {
          const x = (i - 2) * 0.5,
            z = -Math.abs(i - 2) * 0.45;
          m.mat('white', 0.6)
            .face([
              [x, 0, z + 0.18],
              [x + 0.26, 0.1, z - 0.1],
              [x, 0, z - 0.04],
            ])
            .face([
              [x, 0, z + 0.18],
              [x, 0, z - 0.04],
              [x - 0.26, 0.1, z - 0.1],
            ]);
        }
      },
      S.circle(30, 20, 115, 1.35, 4, { bob: 0.1, scale: 1.5 }),
      { twoSided: true },
    );
  },
};
