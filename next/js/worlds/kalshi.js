// Kalshi, not started yet: a price chart that goes all the way round a small moon. Most of it is only
// a line on the drawing board; where the ground is finished, that line is the crest of a hillside cut
// in steps like rice fields, the higher the price the more of them, with a ticker tower on the top.
import { latLon, smooth, clamp, RAD } from '../math.js';
import { board, done, mast, arm } from './sports-analysis.js';
import { trail, oak, folk, cottage } from './days2meet.js';

const at = { patch: latLon(0, 6) };
/** The prices, 0 to 1, one for every twelve degrees round. The walk closes on itself. */
const N = 30,
  W = 360 / N;
const price = Array.from({ length: N }, (_, i) => {
  const a = (i / N) * 2 * Math.PI,
    j = Math.sin(i * 12.9898) * 43758.5453;
  return clamp(
    0.5 +
      0.2 * Math.sin(a * 2 + 0.6) +
      0.15 * Math.sin(a * 5 + 1) +
      (j - Math.floor(j) - 0.5) * 0.34,
    0.1,
    0.92,
  );
});
// Where the ground is finished the walk was drawn by hand.
[0.34, 0.46, 0.4, 0.56, 0.66, 0.6, 0.88, 0.74, 0.62, 0.7, 0.52].forEach(
  (p, i) => (price[(i + 25) % N] = p),
);
const latOf = (i) => (price[(i + N) % N] - 0.42) * 66;
const FOOT = -30,
  DEEP = 9.5; // where the terraces begin, and how deep each one is, in degrees

export default {
  id: 'kalshi',
  R: 4.5,
  tilt: 16,
  day: 46,
  precess: 70,
  cloud: 0,
  air: 0.55,
  sway: 0.05,
  surface(n, s) {
    s.kind = '';
    const k = done(n, at.patch, 60);
    const lat = Math.asin(n[1]) / RAD,
      lon = Math.atan2(n[0], n[2]) / RAD,
      x = (lon + 360) / W,
      i = Math.floor(x) % N,
      u = (x - Math.floor(x)) * W;
    if (board(n, s, k)) {
      if (k > 0.158) return;
      // The chart itself, over the grid: a stepped line, and what is under it a little lighter.
      const y = latOf(i),
        y0 = latOf(i - 1),
        step =
          u < 3 / Math.cos(lat * RAD) && lat > Math.min(y, y0) - 1.5 && lat < Math.max(y, y0) + 1.5;
      if (Math.abs(lat - y) < 1.5 || step) {
        s.mat = y >= y0 ? 'green' : 'pink';
        s.tone = 1;
        s.glow = 1;
        return;
      }
      if (lat < y) {
        s.mat = 'blue';
        s.tone = -1.7;
      }
      return;
    }
    const v = k - 0.2,
      rise = smooth(0.02, 0.12, v),
      crest = latOf(i),
      up = (lat - FOOT) / DEEP,
      level = lat < crest ? Math.max(0, Math.floor(up) + 1) : 0,
      f = up - Math.floor(up);
    s.h = 0.004 + level * 0.022 * rise;
    if (v < 0.045) {
      s.mat = 'dune';
      s.tone = -0.3;
      s.kind = 'earth';
      return;
    }
    if (level && lat > crest - 3) {
      s.mat = 'sand';
      s.tone = 0.8;
      s.kind = 'crest';
      return;
    }
    if (level && f < 0.24) {
      s.mat = 'clay';
      s.tone = -0.6;
      s.kind = 'wall';
      return;
    }
    if (level === 2) {
      s.mat = 'shoal';
      s.tone = -0.2;
      s.wet = 0.9;
      s.kind = 'water';
      return;
    }
    s.mat = level ? (level % 2 ? 'meadow' : 'grass') : lat > 30 ? 'forest' : 'grass';
    s.tone = level ? 0.2 : s.mat === 'forest' ? 0.4 : -0.6;
    s.kind = level
      ? 'field'
      : lat > Math.max(latOf(i - 1), crest, latOf(i + 1)) + 12 || lat < FOOT - 6
        ? 'wood'
        : 'verge'; // no trees in front of the line
  },
  build(S) {
    // ---- The ticker tower, on the highest price of all ----
    const top = [latOf(1) - 5.5, 1.5 * W];
    S.put(
      ...top,
      0,
      1,
      (m) => {
        m.mat('stone')
          .cyl(0.72, 0.14, 10)
          .push()
          .at(0, 0.14, 0)
          .mat('slate', 0.8)
          .cyl(0.42, 1.5, 9, 0.34);
        for (let i = 0; i < 6; i++)
          m.push()
            .turn('y', i * 60)
            .at(0, 0.24 + (i % 2) * 0.28, 0.4)
            .mat('gold', 0, 0.85)
            .box(0.16, 0.18, 0.05)
            .pop();
        m.at(0, 0.88, 0)
          .mat('ink')
          .cyl(0.56, 0.42, 12)
          .at(0, 0.62, 0)
          .mat('steel', 0.4)
          .cone(0.4, 0.3, 9)
          .at(0, 0.3, 0)
          .mat('red', 0.2, 0.95)
          .ball(0.1, 5)
          .pop();
      },
      0.06,
    );
    // The band round it: bars that climb and fall, always passing.
    S.mover(
      (m) => {
        for (let i = 0; i < 10; i++) {
          const a = price[(i * 2 + 5) % N],
            b = price[(i * 2 + 3) % N],
            h = 0.1 + a * 0.24;
          m.push()
            .turn('y', i * 36)
            .at(0, 1.05, 0.565)
            .mat(a >= b ? 'green' : 'pink', 0.6, 0.95)
            .box(0.2, h, 0.04)
            .pop();
        }
      },
      S.stand(...top, 0, (t) => ({ turn: t * -16 })),
    );
    S.spot(
      'kalshi',
      ...top,
      2.2,
      'Kalshi',
      'Planned: a project that grows out of the sports analysis research. Nothing has started yet.',
    );

    // ---- The hillside ----
    S.scatter(
      {
        count: 420,
        seed: 3,
        lat: 2,
        lon: 6,
        reach: 50,
        where: (g) => g.kind === 'wood',
        size: [0.8, 1.1],
      },
      (m, k) => oak(m, k * 1.4, k > 0.75 ? 'pink' : 'grass'),
    );
    S.put(latOf(3) - 7, 42, 200, 0.9, (m) => cottage(m));
    S.put(latOf(28) - 7, -18, 160, 0.9, (m) => cottage(m, 'white', 'red'));
    for (const [la, lo, c] of [
      [-11, 6, 'white'],
      [-11.5, 24, 'gold'],
      [-29, 14, 'orange'],
    ])
      S.put(la, lo, lo * 9, 0.9, (m) => folk(m, c, lo > 10 ? 0.7 : 0.2));
    S.spot(
      'terraces',
      -12,
      -8,
      0.6,
      'The terraces',
      'One step up or down for every price. These are made up; the real ones come later.',
    );

    // ---- Where the next steps go: a crane at the edge of the finished ground ----
    const edge = [latOf(26) + 8, -39];
    S.put(...edge, 0, 0.9, (m) => mast(m, 1.3));
    S.mover(
      (m) => arm(m, 1.3),
      S.part(S.stand(...edge, 0, undefined, 0.9), (t) => ({
        at: [0, 1.3, 0],
        turn: { y: 150 + Math.sin(t * 0.13) * 70 },
      })),
    );

    // ---- The line itself, and the light that runs along it ----
    const P = [];
    for (let i = 0; i < N; i++)
      for (const e of [1.5, W - 0.5])
        P.push(latLon(latOf(i) - (i < 6 || i > 24 ? 1.4 : 0), i * W + e));
    S.mover(
      (m) =>
        m
          .mat('gold', 0.2, 0.95)
          .cyl(0.34, 0.08, 9)
          .at(0, 0.3, 0)
          .mat('white', 0, 0.95)
          .ball(0.24, 7),
      trail(S, P, 6, { loop: true }),
    );
    let low = 9,
      high = 9;
    for (let i = 8; i < 23; i++) {
      if (price[i] < price[low]) low = i;
      if (price[i] > price[high]) high = i;
    }
    S.spot(
      'the-line',
      latOf(high),
      high * W + W / 2,
      1,
      'The line',
      'It goes all the way round. Most of it is still only a drawing.',
    );
    // Somebody with a level, checking the lowest one.
    const spot = [latOf(low) - 9, low * W + 6];
    S.put(...spot, 0, 1, (m) => {
      for (let i = 0; i < 3; i++)
        m.push()
          .turn('y', i * 120)
          .mat('wood', 0.6)
          .beam([0, 0.6, 0], [0, 0, 0.34], 0.11)
          .pop();
      m.push()
        .at(0, 0.6, 0)
        .mat('gold', 0.4)
        .box(0.24, 0.2, 0.4)
        .pop()
        .push()
        .at(0.12, 0, -0.66)
        .scale(1.2);
      folk(m, 'orange', 0.3);
      m.pop();
    });
    S.spot(
      'surveyor',
      ...spot,
      0.7,
      'The surveyor',
      'Measuring first. Sports Analysis, the planet next door, has to come before this moon does.',
    );
  },
};
