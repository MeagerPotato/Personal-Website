// DECLARE: a Fish bot tournament. A black sea with a dark land in it, and on the land the whole
// bracket, drawn in light: eight bots, seven matches, one table in the middle. Cards stand about like
// old stones, and a red betta swims over it all.
import { fbm } from '../noise.js';
import { near } from '../scene.js';
import { latLon, standing, smooth, dot, norm, add, mulS, RAD } from '../math.js';
import { round, fish, school } from './canadian-fish-demo.js';

const C = latLon(9, 6),
  [EAST, , SOUTH] = standing(C, 14);
/** A place on the bracket, x along it and y down it, on the ball. */
const spot = (x, y) =>
  norm(add(add(mulS(C, Math.sqrt(1 - x * x - y * y)), mulS(EAST, x)), mulS(SOUTH, y)));
const degrees = (n) => [Math.asin(n[1]) / RAD, Math.atan2(n[0], n[2]) / RAD];
// The bracket: [x0, y0, x1, y1], mirrored to both sides.
const LINES = [
  ...[-0.42, -0.14, 0.14, 0.42].map((y) => [0.58, y, 0.78, y]),
  [0.58, -0.42, 0.58, -0.14],
  [0.58, 0.14, 0.58, 0.42],
  [0.42, -0.28, 0.58, -0.28],
  [0.42, 0.28, 0.58, 0.28],
  [0.42, -0.28, 0.42, 0.28],
  [0.26, 0, 0.42, 0],
];
const off = (x, y) => {
  let d = 9;
  for (const [a, b, c, e] of LINES)
    d = Math.min(d, Math.max(a - x, x - c, 0) + Math.max(b - y, y - e, 0));
  return d;
};
const SEATS = [-1, 1].flatMap((s) => [-0.42, -0.14, 0.14, 0.42].map((y) => [s * 0.78, y]));
const ISLES = [
  [-20, 128, 34],
  [38, 172, 30],
  [-44, -150, 34],
  [30, -108, 26],
  [-62, 40, 22],
].map(([a, b, r]) => [latLon(a, b), r]);

/** A playing card standing up, its face to +z and to -z. */
const card = (m, pip, w = 1.15, h = 1.7) => {
  m.mat('stone', 1.4).box(w, h, 0.1);
  for (const side of [0, 180]) {
    m.push().turn('y', side).at(0, 0, 0.056);
    const mark = (x, y, k) =>
      m.mat('red', 0.2).face([
        [x - k * 0.72, y, 0],
        [x, y - k, 0],
        [x + k * 0.72, y, 0],
        [x, y + k, 0],
      ]);
    mark(-w * 0.36, h * 0.88, 0.11);
    mark(w * 0.36, h * 0.12, 0.11);
    if (pip === 'fish') {
      m.push()
        .at(0.06, h * 0.5, 0.01)
        .turn('x', 90)
        .turn('y', 90);
      fish(m, 'ink', -1, 0.8);
      m.pop();
    } else mark(0, h * 0.5, 0.34);
    m.pop();
  }
};
/** A bot, waiting for its match. */
const bot = (m, c) => {
  m.mat('iron').cyl(0.24, 0.12, 8, 0.2).at(0, 0.12, 0).mat(c, 0.2).box(0.44, 0.36, 0.36);
  m.push().at(0, 0.12, 0.185).mat('cyan', 0.8, 0.95).box(0.3, 0.12, 0.01).pop();
  m.at(0, 0.36, 0)
    .mat('steel')
    .cyl(0.03, 0.16, 4)
    .at(0, 0.16, 0)
    .mat('gold', 0.4, 0.95)
    .ball(0.07, 5);
};
/** A betta: a small body, and fins like a flag in the wind. */
const betta = (m) => {
  const fan = (at, from, to, r, n, c) => {
    for (let i = 0; i < n; i++) {
      const p = (k, q) => {
        const a = (from + ((to - from) * k) / n) * RAD,
          l = r * (q % 2 ? 0.82 : 1);
        return [Math.sin(k * 1.7) * 0.07, at[1] + Math.sin(a) * l, at[2] + Math.cos(a) * l];
      };
      m.mat(c, i % 2 ? -0.9 : 0.4).face([at, p(i, i), p(i + 1, i + 1)]);
    }
  };
  m.mat('red', -1.3).push().at(0, 0, 0.1).scale(0.5, 0.75, 1.5).at(0, -0.2, 0).ball(0.2, 7).pop();
  fan([0, 0.03, -0.12], 112, 248, 0.85, 9, 'red');
  fan([0, 0.1, 0.08], 78, 128, 0.52, 4, 'orange');
  fan([0, -0.08, 0.1], 225, 292, 0.62, 5, 'red');
};

export default {
  id: 'declare',
  space: 'software',
  R: 5.4,
  tilt: 14,
  day: 80,
  precess: 90,
  cloud: 0,
  air: 0.6,
  lamp: 'gold',
  surface(n, s) {
    const wave = fbm(n, 2.4, 3, 17);
    let land = near(n, C, 74) - 0.24 + wave * 0.5;
    for (const [c, r] of ISLES) land = Math.max(land, near(n, c, r) - 0.36 + wave * 0.9);
    if (land < 0) {
      s.mat = land > -0.03 ? 'stone' : land > -0.13 ? 'iron' : 'ink';
      s.tone = land > -0.03 ? -0.5 : land > -0.13 ? -1 : wave > 0.08 ? -0.4 : -1.2;
      s.wet = 0.3;
      return;
    }
    s.h = 0.008 + smooth(0, 0.3, land) * 0.012;
    s.mat = 'ash';
    s.tone = wave > 0.1 ? 0.1 : -0.7;
    if (dot(n, C) > 0.3) {
      const x = Math.abs(dot(n, EAST)),
        y = dot(n, SOUTH),
        r = Math.hypot(x, y),
        d = off(x, y);
      if (r < 0.255) {
        // The pit: red felt, and steps up out of it.
        s.h = 0.012 + smooth(0.13, 0.24, r) * 0.02;
        s.mat = r < 0.125 ? 'red' : 'stone';
        s.tone = r < 0.125 ? -1.6 : -1.7 + Math.floor((r - 0.125) * 38) * 0.45;
        return;
      }
      if (d < 0.062) s.h = 0.02;
      if (d < 0.013) {
        s.mat = 'red';
        s.tone = 1;
        s.glow = 1;
        return;
      }
      if (d < 0.05) {
        s.mat = 'ink';
        s.tone = -0.6;
        return;
      }
    }
    if (land > 0.42 && dot(n, C) < 0.2) {
      s.h += smooth(0.42, 0.8, land) * 0.09;
      s.mat = land > 0.6 ? 'slate' : 'ash';
      s.tone = 0.3;
    } else if (land < 0.06) s.mat = 'iron';
  },
  build(S) {
    const [la, lo] = degrees(C);
    // ---- The table, its six seats, and a lamp on every corner of the pit ----
    S.put(la, lo, 14, 1, (m) => {
      m.mat('wood', -0.3).cyl(0.46, 0.2, 12).at(0, 0.2, 0).mat('stone', 1).cyl(0.36, 0.02, 12);
      for (let i = 0; i < 6; i++) {
        m.push()
          .turn('y', i * 60)
          .at(0, 0.02, 0.24)
          .mat(i % 2 ? 'red' : 'white')
          .box(0.12, 0.02, 0.09)
          .pop();
        m.push()
          .turn('y', i * 60)
          .at(0, -0.2, 0.86)
          .turn('y', 180)
          .scale(0.8);
        bot(m, i % 2 ? 'red' : 'white');
        m.pop();
      }
    });
    for (let i = 0; i < 4; i++) {
      const a = (45 + i * 90) * RAD,
        [y, x] = degrees(spot(Math.cos(a) * 0.285, Math.sin(a) * 0.285));
      S.put(y, x, 0, 1, (m) =>
        m.mat('iron').cyl(0.06, 1, 5).at(0, 1, 0).mat('gold', 0.5, 0.95).ball(0.13, 6),
      );
    }
    // ---- The eight that got in ----
    SEATS.forEach(([x, y], i) => {
      const [a, b] = degrees(spot(x, y));
      S.put(a, b, 14 + (x < 0 ? 40 : -40), 1.25, (m) => {
        m.mat('stone', -0.6).cyl(0.44, 0.14, 8).at(0, 0.14, 0);
        bot(m, ['white', 'red', 'gold', 'steel', 'orange', 'white', 'cyan', 'red'][i]);
      });
    });
    // ---- Cards, standing ----
    const [ta, tb] = degrees(spot(0, -0.5));
    S.put(ta, tb, 14, 1.75, (m) => card(m, 'fish'));
    for (const [a, b, h, k, p] of [
      [-20, 122, 30, 1.7, 0],
      [-12, 136, -20, 1.3, 'fish'],
      [40, 170, 10, 1.8, 'fish'],
      [32, -176, 60, 1.2, 0],
      [-42, -146, -25, 1.7, 0],
      [31, -106, 25, 1.6, 'fish'],
      [-60, 42, 0, 1.2, 0],
    ])
      S.put(a, b, h, k, (m) => card(m.turn('z', (a % 5) * 2), p));
    // A house of them.
    S.put(-50, -168, 0, 1.1, (m) => {
      const lean = (x, y) => {
        for (const s of [-1, 1])
          m.push()
            .at(x + s * 0.22, y, 0)
            .turn('z', s * 17)
            .mat('stone', s > 0 ? 1.5 : 0.8)
            .box(0.05, 0.75, 0.6)
            .pop();
      };
      for (let row = 0; row < 3; row++)
        for (let i = 0; i < 3 - row; i++) {
          lean((i - (2 - row) / 2) * 0.88, row * 0.76);
          if (row < 2 && i < 2 - row)
            m.push()
              .at((i - (1 - row) / 2) * 0.88, row * 0.76 + 0.71, 0)
              .mat('red', -0.4)
              .box(0.8, 0.05, 0.6)
              .pop();
        }
    });
    // Red coral in the dark.
    S.scatter(
      { lat: 0, lon: 0, reach: 180, count: 420, seed: 8, where: (g) => g.mat === 'iron' && !g.wet },
      (m, r) => m.mat(r > 0.7 ? 'orange' : 'red', r - 1.2).cone(0.12 + r * 0.08, 0.5 + r * 0.4, 5),
    );

    // ---- What moves ----
    for (const [a, b, d, v, h, k] of [
      [9, 6, 44, -5, 1.25, 1.9],
      [20, 160, 24, 6, 0.8, 1.4],
    ]) {
      const way = round(S, a, b, d, v, { lift: h, bob: 0.07, scale: k });
      S.mover(
        betta,
        S.part(way, (t) => ({ turn: { y: Math.sin(t * 1.9) * 9, z: Math.sin(t) * 6 } })),
        {
          twoSided: true,
        },
      );
    }
    S.mover(
      (m) => school(m, 6, 4, 0.6, (q, r) => fish(q, 'white', -r, 0.6)),
      round(S, -10, -80, 20, 6, { lift: 0.05 }),
    );
    // Whose move it is: a light going round the table.
    S.mover(
      (m) => m.mat('gold', 0.8, 0.95).ball(0.1, 6),
      (t) =>
        S.part(S.stand(la, lo, 14 + Math.floor(t * 0.8) * 60, undefined, 1), () => ({
          at: [0, 1.05, 0.86],
        }))(t),
    );
    S.spot('final', la, lo, 1.4);
  },
};
