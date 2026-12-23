// Sports Analysis, not started yet: a world on the drawing board. A track, a diamond and two courts
// are drawn out on it, but only one piece is ground so far, with a stadium going up on it.
import { fbm } from '../noise.js';
import {
  latLon,
  smooth,
  clamp,
  dot,
  cross,
  norm,
  mulS,
  compose,
  standing,
  spin,
  RAD,
} from '../math.js';
import { near } from '../scene.js';
import { oak, fir, folk } from './days2meet.js';

const at = {
  patch: latLon(7, 6),
  bowl: latLon(19, 0),
  pitch: latLon(-12, 17),
  track: latLon(-14, 108),
  diamond: latLon(30, 162),
  court: latLon(-26, -128),
  tennis: latLon(26, -76),
  glass: latLon(-44, 48),
  crane: latLon(2, -14),
};
/** Degrees east and north of a place, turned by `a`. */
const local = (c, a) => {
  const [x, , z] = standing(c, a);
  return (n) => [Math.asin(dot(n, x)) / RAD, -Math.asin(dot(n, z)) / RAD];
};
const box = (x, y, w, h) => Math.max(Math.abs(x) - w, Math.abs(y) - h);
const on = {
  track: local(at.track, 20),
  diamond: local(at.diamond, 45),
  court: local(at.court, -20),
  tennis: local(at.tennis, 12),
  pitch: local(at.pitch, -14),
};
// Every drawing: where it is, how wide, how far a place is from its nearest line in degrees, and
// whether the place is inside it.
const drawings = [
  [
    at.track,
    27,
    (n) => {
      const [x, y] = on.track(n),
        d = Math.hypot(Math.max(0, Math.abs(x) - 9), y) - 11;
      return [Math.min(Math.abs(d), Math.abs(d + 4.6)), d < 0];
    },
  ],
  [
    at.diamond,
    30,
    (n) => {
      const [x, y] = on.diamond(n).map((v) => v + 10),
        r = Math.hypot(x, y),
        inside = x > 0 && y > 0 && r < 25;
      return [
        Math.min(
          inside || (x > -1 && y > -1 && r < 26)
            ? Math.min(Math.abs(x), Math.abs(y), Math.abs(r - 25))
            : 9,
          inside ? Math.abs(box(x - 5.5, y - 5.5, 5.5, 5.5)) : 9,
        ),
        inside,
      ];
    },
  ],
  [
    at.court,
    23,
    (n) => {
      const [x, y] = on.court(n),
        d = box(x, y, 16, 9.5);
      return [
        Math.min(
          Math.abs(d),
          d < 0 ? Math.abs(x) : 9,
          Math.abs(Math.hypot(x, y) - 3.8),
          d < 0 ? Math.abs(box(x - Math.sign(x) * 13, y, 3.4, 3.6)) : 9,
        ),
        d < 0,
      ];
    },
  ],
  [
    at.tennis,
    21,
    (n) => {
      const [x, y] = on.tennis(n),
        d = box(x, y, 14.5, 8);
      return [
        Math.min(
          Math.abs(d),
          Math.abs(box(x, y, 7.5, 8)),
          Math.abs(x) < 7.5 && d < 0 ? Math.abs(y) : 9,
        ),
        d < 0,
      ];
    },
  ],
].map(([c, r, f]) => ({ c, cos: Math.cos(r * RAD), f }));

/** How finished the ground is: 0 on the drawing, over 0.2 on real ground. Its edge is one smooth line. */
export const done = (n, c, deg) =>
  dot(n, c) < 0
    ? 0
    : Math.max(0, 1 - (Math.acos(Math.min(1, dot(n, c))) / RAD + fbm(n, 2, 2, 31) * 22) / deg);
/** The drawing board: dark and quiet, with a few wide lines of latitude and longitude. False on real ground. */
export function board(n, s, k, step = 20) {
  if (k > 0.2) return false;
  const lat = Math.asin(n[1]) / RAD,
    lon = Math.atan2(n[0], n[2]) / RAD,
    c = Math.cos(lat * RAD),
    every = c < 0.5 ? step * 3 : step;
  const off = (v, q) => Math.abs((((v % q) + q * 1.5) % q) - q / 2);
  s.h = -0.012;
  if (k > 0.158) {
    s.mat = 'cyan';
    s.glow = 1;
    return true;
  } // the edge being drawn right now
  const line = Math.abs(lat) < 85 && (off(lon, every) * c < 1 || off(lat, step) < 1);
  s.mat = line ? 'blue' : 'ink';
  s.tone = line ? -1.7 : -2.1;
  return true;
}

// ---- a crane with few and heavy parts: also used by kalshi ----
export const mast = (m, h = 1.4) => {
  m.mat('stone', -0.4)
    .box(0.62, 0.14, 0.62)
    .push()
    .at(0, 0.14, 0)
    .mat('gold')
    .box(0.22, h - 0.14, 0.22)
    .pop();
};
export const arm = (m, reach = 1.5) => {
  m.mat('gold', 0.3).box(0.36, 0.26, 0.36).push().at(0, 0.26, 0).cone(0.18, 0.36, 4).pop();
  m.beam([-0.7, 0.13, 0], [reach, 0.13, 0], 0.16)
    .push()
    .at(-0.7, -0.1, 0)
    .mat('stone')
    .box(0.32, 0.36, 0.32)
    .pop();
  m.mat('ink')
    .beam([reach * 0.8, 0.1, 0], [reach * 0.8, -0.5, 0], 0.07)
    .push()
    .at(reach * 0.8, -0.72, 0)
    .mat('red', 0.2)
    .box(0.34, 0.22, 0.24)
    .pop();
};

export default {
  id: 'sports-analysis',
  R: 8,
  tilt: 19,
  day: 66,
  precess: 88,
  cloud: 0,
  air: 0.6,
  sway: 0.05,
  lamp: 'cyan',
  surface(n, s) {
    s.kind = '';
    const k = done(n, at.patch, 54);
    if (board(n, s, k)) {
      if (k > 0.158) return;
      for (const d of drawings)
        if (dot(n, d.c) > d.cos) {
          const [e, inside] = d.f(n);
          if (e < 0.85) {
            s.mat = 'cyan';
            s.tone = 0.6;
            s.glow = 0.5;
          } else if (inside) {
            s.mat = 'blue';
            s.tone = -0.9;
          }
          return;
        }
      return;
    }
    const v = k - 0.2,
      bowl = near(n, at.bowl, 24),
      pitch = near(n, at.pitch, 17),
      hill = smooth(0.02, 0.34, fbm(n, 2.4, 2, 6));
    const flat = Math.max(
      smooth(0.1, 0.5, bowl),
      smooth(0.1, 0.4, pitch),
      smooth(0.1, 0.4, near(n, at.crane, 17)),
    );
    s.h = 0.004 + smooth(0, 0.2, v) * 0.012 + hill * 0.05 * smooth(0.05, 0.3, v);
    s.h += (0.016 - s.h) * flat;
    if (v < 0.05) {
      s.mat = 'dune';
      s.tone = -0.3;
      s.kind = 'earth';
      return;
    }
    const [x, y] = on.pitch(n),
      b = box(x, y, 9, 6);
    if (pitch > 0 && b < 0.8) {
      const line = Math.min(Math.abs(b), b < 0 ? Math.abs(x) : 9, Math.abs(Math.hypot(x, y) - 2.6));
      s.mat = line < 0.7 ? 'white' : 'green';
      s.tone = line < 0.7 ? -0.4 : Math.floor(x / 3 + 60) % 2 ? 0.5 : -0.3;
      return;
    }
    if (bowl > 0.42) {
      s.mat = 'sand';
      s.tone = 0.2;
      s.kind = 'site';
      return;
    }
    s.mat = hill * (1 - flat) > 0.36 ? 'forest' : 'grass';
    s.tone = s.mat === 'forest' ? 0.4 : 0;
    s.kind = s.mat === 'forest' ? 'wood' : 'green';
  },
  build(S) {
    // ---- The stadium, half built, and its crane ----
    S.put(
      19,
      0,
      25,
      1,
      (m) => {
        m.scale(1.22, 1, 1).mat('green', 0.5).cyl(1.42, 0.2, 24);
        m.push().at(0, 0.2, 0).mat('white').box(0.1, 0.01, 2.2).pop();
        for (let i = 0; i < 16; i++) {
          const a = i * 22.5,
            high = [1, 1, 1, 1, 1, 1, 1, 1, 0.7, 0.4][i];
          // A slice of stand: two wide steps of seats inside, a white wall outside.
          if (high)
            m.mat(i % 2 ? 'cyan' : 'blue', 0.3)
              .lathe(
                [
                  [2.2, 1.05 * high],
                  [1.8, 0.74 * high],
                  [1.36, 0.26],
                ],
                1,
                false,
                a,
                22.5,
              )
              .mat('white', 0.2)
              .lathe(
                [
                  [2.3, 0],
                  [2.44, 1.05 * high],
                  [2.2, 1.05 * high],
                ],
                1,
                false,
                a,
                22.5,
              );
          else if (i % 2)
            m.push()
              .turn('y', a + 11)
              .mat('gold')
              .beam([0, 0, 2.3], [0, 0.95, 2.3], 0.16)
              .beam([0, 0.1, 1.4], [0, 0.95, 2.3], 0.13)
              .pop(); // not poured yet
        }
        for (const a of [20, 90, 160])
          m.push()
            .turn('y', a)
            .at(0, 0, 2.56)
            .mat('steel')
            .box(0.16, 1.6, 0.16)
            .at(0, 1.45, -0.1)
            .turn('x', 25)
            .mat('white', 0.3, 0.9)
            .box(0.76, 0.4, 0.1)
            .pop();
      },
      0.12,
    );
    S.put(4, -14, 0, 1.15, (m) => mast(m, 1.5));
    S.mover(
      (m) => arm(m, 1.9),
      S.part(S.stand(4, -14, 0, undefined, 1.15), (t) => ({
        at: [0, 1.5, 0],
        turn: { y: -60 + Math.sin(t * 0.11) * 65 },
      })),
    );
    for (const [la, lo, h, c] of [
      [-2.5, -6, 20, 'steel'],
      [-3.5, -17, 70, 'wood'],
    ])
      S.put(la, lo, h, 1, (m) =>
        m.mat(c, 0.2).box(0.9, 0.18, 0.5).at(0, 0.18, 0).mat(c, 0.6).box(0.66, 0.18, 0.42),
      );
    for (const [i, la, lo] of [
      [0, 1, -8],
      [1, -1.5, -11.5],
      [2, 1.5, -19.5],
    ])
      S.put(la, lo, i * 77, 1.1, (m) => {
        folk(m, 'orange', (i * 0.37) % 1);
        m.at(0, 0.45, 0).mat('gold', 0.6).box(0.22, 0.08, 0.22);
      });
    S.spot(
      'sports-analysis',
      19,
      0,
      1.9,
      'Sports Analysis',
      'Research I want to do. Nothing has started yet, so the stadium is only half here.',
    );

    // ---- On the drawing: two hoops, a net and a grandstand, still only in outline ----
    const at2 = (c, a, x, y) => {
      const [ex, , ez] = standing(c, a);
      return norm(
        [0, 1, 2].map((k) => c[k] + ex[k] * Math.tan(x * RAD) - ez[k] * Math.tan(y * RAD)),
      );
    };
    for (const s of [-1, 1])
      S.putAt(at2(at.court, -20, s * 17, 0), -20 + s * -90, 1.1, (m) => {
        m.mat('cyan', 0.3, 0.9)
          .box(0.12, 0.9, 0.12)
          .push()
          .at(0, 0.72, 0.06)
          .mat('white', 0, 0.9)
          .box(0.84, 0.56, 0.08)
          .at(0, 0.08, 0.3)
          .mat('orange', 0.2, 0.95)
          .ring(0.22, 0.06, 10, 4)
          .pop();
      });
    S.putAt(at.tennis, 12 + 90, 1.1, (m) => {
      m.mat('cyan', 0.3, 0.9).beam([-1.5, 0.4, 0], [1.5, 0.4, 0], 0.1);
      for (const x of [-1.5, -0.75, 0, 0.75, 1.5]) m.beam([x, 0, 0], [x, 0.4, 0], 0.08);
    });
    S.putAt(at2(at.track, 20, 0, 15.5), 20, 1.1, (m) => {
      m.mat('cyan', 0.3, 0.9);
      for (let i = 0; i < 3; i++)
        m.beam(
          [-1.3, 0.08 + 0.26 * i, 0.4 - i * 0.36],
          [1.3, 0.08 + 0.26 * i, 0.4 - i * 0.36],
          0.1,
        );
      for (const x of [-1.3, 1.3])
        m.beam([x, 0.08, 0.4], [x, 0.6, -0.32], 0.1).beam([x, 0, -0.32], [x, 0.6, -0.32], 0.1);
    });
    S.spot(
      'track',
      -14,
      108,
      0.7,
      'A track, on paper',
      'Every line here is a plan. This page fills in when the work starts.',
    );
    S.spot(
      'diamond',
      30,
      162,
      0.7,
      'A diamond, on paper',
      'I would like to start from a question here, not from a product.',
    );
    S.spot(
      'court',
      -26,
      -128,
      1,
      'A court, on paper',
      'The hoops are up, in outline. The data comes later.',
    );

    // ---- A telescope for the moon next door ----
    S.put(-44, 48, 20, 1.2, (m) => {
      m.mat('sand').cyl(0.95, 0.1, 10).at(0, 0.1, 0);
      for (let i = 0; i < 3; i++)
        m.push()
          .turn('y', i * 120)
          .mat('wood', 0.5)
          .beam([0, 0.62, 0], [0, 0, 0.4], 0.12)
          .pop();
      m.push()
        .at(0, 0.68, 0)
        .turn('x', 48)
        .at(0, -0.36, 0)
        .mat('gold')
        .cyl(0.12, 0.3, 7)
        .at(0, 0.3, 0)
        .mat('white', 0.4)
        .cyl(0.17, 0.85, 8, 0.24)
        .pop();
      m.push().at(0.5, 0, -0.25);
      folk(m, 'green', 0.7);
      m.pop();
    });
    S.spot(
      'kalshi-lookout',
      -44,
      48,
      1.3,
      'The lookout',
      'The moon up there is Kalshi: a project that grows out of this research.',
    );

    // ---- Two balls in play: one between the pitch and the stadium, one over the court ----
    const flight = (a, b, up, sec, paint) => {
      const w = Math.acos(clamp(dot(a, b), -1, 1)),
        axis = norm(cross(a, b)),
        fly = (u) => mulS(spin(a, axis, w * u), S.R * (1.03 + up * 4 * u * (1 - u)));
      S.mover(paint, (t) => {
        const f = (((t / sec) % 2) + 2) % 2,
          u = f > 1 ? 2 - f : f,
          p = fly(u),
          [x, y, z] = standing(norm(p), 0),
          q = t * 2.4;
        return compose(p, [spin(x, z, q), spin(y, z, q), z], S.k * 1.2);
      });
    };
    flight(at.pitch, latLon(17, 1), 0.17, 4.6, (m) => {
      m.mat('white', 0.4).ball(0.3, 8);
      for (let i = 0; i < 3; i++)
        m.push()
          .turn('y', i * 120)
          .at(0, 0, 0.25)
          .mat('ink')
          .box(0.18, 0.18, 0.08)
          .pop();
    });
    flight(at2(at.court, -20, -14.5, 0), at2(at.court, -20, 14.5, 0), 0.13, 3.8, (m) =>
      m.mat('orange', 0.4).ball(0.3, 8).mat('ink').ring(0.285, 0.04, 12, 4),
    );
    S.scatter(
      {
        count: 420,
        seed: 5,
        lat: 7,
        lon: 6,
        reach: 46,
        where: (g) => g.kind === 'wood',
        size: [1, 1.4],
      },
      (m, k) => (k > 0.6 ? fir(m, k) : oak(m, k * 1.5)),
    );
    for (const s of [-1, 1])
      S.putAt(at2(at.pitch, -14, s * 9.4, 0), -14 + 90, 1.1, (m) =>
        m
          .mat('white', 0.4)
          .beam([-0.4, 0, 0], [-0.4, 0.46, 0], 0.09)
          .beam([0.4, 0, 0], [0.4, 0.46, 0], 0.09)
          .beam([-0.45, 0.46, 0], [0.45, 0.46, 0], 0.09),
      );
    [
      [-5.5, 2.6],
      [-3.6, -3],
      [4.4, 3.4],
      [6, -2.4],
    ].forEach(([x, y], i) =>
      S.putAt(at2(at.pitch, -14, x, y), i * 71, 1, (m) =>
        folk(m, i < 2 ? 'red' : 'gold', (i * 0.37) % 1),
      ),
    );
  },
};
