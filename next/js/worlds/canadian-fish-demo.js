// Canadian Fish: an ocean where somebody dealt the islands. Every one of them is a playing card,
// worn by the sea: red suits grow maples, black suits grow pines, and the four 8s have sunk.
import { fbm, rng } from '../noise.js';
import { near } from '../scene.js';
import { latLon, standing, smooth, dot, compose, mulS, spin, cross, norm, RAD } from '../math.js';
import { boat } from '../models.js';

// ---- suits: above 0 inside, about 1 in the middle; y points up the card ----
const heart = (x, y) => 1 - Math.hypot(x * 1.12, y * 1.12 - 0.62 * Math.sqrt(Math.abs(x)) + 0.14);
const SUIT = {
  h: heart,
  d: (x, y) => 1 - Math.abs(x) * 1.32 - Math.abs(y) * 0.98,
  s: (x, y) =>
    Math.max(
      heart(x, 0.12 - y),
      Math.min(0.5, (-0.3 - y) * 3, (y + 1) * 4, (0.1 - (y + 0.3) * 0.32 - Math.abs(x)) * 5),
    ),
  c: (x, y) =>
    Math.max(
      1 - Math.hypot(x, y - 0.46) / 0.44,
      1 - Math.hypot(Math.abs(x) - 0.45, y + 0.16) / 0.44,
      0.6 - Math.hypot(x, y) / 0.4,
      Math.min(0.5, (-0.1 - y) * 3, (y + 0.95) * 4, (0.1 - (y + 0.2) * 0.3 - Math.abs(x)) * 5),
    ),
};
// Where the pips of a card stand, as on a real one, and how big they are.
const PIPS = {
  1: [[0, 0]],
  2: [
    [0, 0.5],
    [0, -0.5],
  ],
  3: [
    [0, 0.62],
    [0, 0],
    [0, -0.62],
  ],
  4: [
    [-0.42, 0.46],
    [0.42, 0.46],
    [-0.42, -0.46],
    [0.42, -0.46],
  ],
};
const BIG = { 1: 0.78, 2: 0.56, 3: 0.4, 4: 0.4 };
const card = (lat, lon, turn, suit, n, k = 1, sunk = false) => {
  const c = latLon(lat, lon),
    [x, , z] = standing(c, turn),
    w = 0.19 * k,
    h = 0.265 * k;
  return {
    lat,
    lon,
    c,
    x,
    z,
    w,
    h,
    cos: Math.cos((w + h) * 1.1),
    suit: SUIT[suit],
    red: suit === 'h' || suit === 'd',
    pips: PIPS[n],
    big: BIG[n] * w,
    sunk,
  };
};
const CARDS = [
  card(13, 5, 12, 'h', 1, 1.1),
  card(-27, -32, -24, 's', 2),
  card(42, -40, 38, 'c', 3, 0.95),
  card(-22, 48, 30, 'd', 2, 0.95),
  card(46, 58, -30, 's', 1, 0.9),
  card(6, 88, 8, 'h', 4),
  card(-38, 102, -30, 'c', 1, 0.9),
  card(30, 134, 22, 'd', 3),
  card(-9, 158, -16, 's', 4),
  card(14, -160, 30, 'c', 2),
  card(52, -150, -24, 'h', 2, 0.9),
  card(-6, -112, 14, 'd', 1, 1.05),
  card(30, -92, -28, 's', 3, 0.9),
  // The game is played without its four 8s.
  card(-46, 168, -36, 's', 1, 0.95, true),
  card(-53, 197, -14, 'h', 1, 0.95, true),
  card(-53, 226, 10, 'c', 1, 0.95, true),
  card(-46, 253, 34, 'd', 1, 0.95, true),
];
/** The pip a place on card k stands on: above 0 on it. */
const pip = (k, x, y) => {
  let p = -1;
  for (const [px, py] of k.pips)
    p = Math.max(p, k.suit((x - px * k.w) / k.big, ((y - py * k.h) * (py < 0 ? -1 : 1)) / k.big));
  return p;
};
// Rock that was here before the cards were dealt.
const ISLES = [
  [-3, -58, 9],
  [25, 48, 7],
  [-60, 16, 11],
  [-28, 128, 8],
  [-22, -78, 7],
  [74, 0, 11],
  [22, -122, 7],
].map(([a, b, r]) => [latLon(a, b), r]);

/** Round a place at sea level: `deg` out from it, `speed` degrees of that circle a second. */
export const round = (S, lat, lon, deg, speed, { lift = 0, bob = 0, at = 0, scale = 1 } = {}) => {
  const n = latLon(lat, lon),
    [e] = standing(n, 0),
    p = spin(n, e, deg * RAD),
    k = scale * S.k;
  return (t) => {
    const up = spin(p, n, (at + t * speed) * RAD),
      f = norm(cross(n, up)),
      fwd = speed < 0 ? mulS(f, -1) : f;
    return compose(
      mulS(up, S.R + lift + Math.sin(t * 1.6 + at) * bob),
      [cross(up, fwd), up, fwd],
      k,
    );
  };
};
/** A small fish swimming to +z, seen mostly from above. */
export const fish = (m, mat = 'steel', tone = 0, l = 0.5, glow = 0) => {
  const w = l * 0.17,
    h = l * 0.2,
    n = [0, 0, l * 0.5],
    b = [0, 0, -l * 0.34],
    T = [0, h, 0.05 * l],
    L = [w, 0, 0.05 * l],
    R = [-w, 0, 0.05 * l];
  m.mat(mat, tone, glow).face([n, L, T]).face([n, T, R]).face([b, T, L]).face([b, R, T]);
  m.mat(mat, tone - 0.7, glow)
    .face([
      [0, 0.02, -l * 0.24],
      [w * 1.3, 0.02, -l * 0.62],
      [0, 0.02, -l * 0.5],
    ])
    .face([
      [0, 0.02, -l * 0.24],
      [0, 0.02, -l * 0.5],
      [-w * 1.3, 0.02, -l * 0.62],
    ]);
};
/** Many of them: `spread` wide, a little longer than that. */
export const school = (m, count, seed, spread, draw) => {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const a = r() * 6.28,
      d = Math.sqrt((i + 0.5) / count) * spread;
    m.push()
      .at(Math.sin(a) * d, r() * 0.06, Math.cos(a) * d * 1.5)
      .turn('y', r() * 30 - 15);
    draw(m, r(), i);
    m.pop();
  }
};

export default {
  id: 'canadian-fish-demo',
  space: 'software',
  R: 9.5,
  tilt: 17,
  day: 70,
  precess: 95,
  cloud: 0,
  sway: 0.04,
  surface(n, s) {
    const wave = fbm(n, 1.5, 2, 12);
    let edge = 1,
      C = null,
      X = 0,
      Y = 0,
      low = 1,
      L = null,
      lx = 0,
      ly = 0,
      isle = 0,
      bay = null;
    for (const k of CARDS) {
      if (dot(n, k.c) < k.cos) continue;
      bay ??= fbm(n, 4.2, 2, 9);
      const x = dot(n, k.x),
        y = -dot(n, k.z),
        r = k.w * 0.24;
      const a = Math.abs(x) - k.w + r,
        b = Math.abs(y) - k.h + r;
      const d =
        Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r + bay * 0.085;
      if (k.sunk) {
        if (d < 0.02) {
          low = d;
          L = k;
          lx = x;
          ly = y;
        }
      } // the last one dealt lies on top
      else if (d < edge) {
        edge = d;
        C = k;
        X = x;
        Y = y;
      }
    }
    for (const [c, r] of ISLES) if (dot(n, c) > 0.92) isle = Math.max(isle, near(n, c, r * 1.6));
    const land = isle && isle - 0.42 + fbm(n, 4.2, 2, 9) * 0.6; // above 0 is an island of rock
    if (isle) edge = Math.min(edge, -land * 0.2);
    if (edge > 0) {
      // Water: a pale shelf round every shore, then the open sea and a few deep basins.
      s.wet = 0.24;
      s.mat =
        edge < 0.012
          ? 'foam'
          : edge < 0.062
            ? 'shoal'
            : edge < 0.12 + wave * 0.1 || wave > 0.1
              ? 'sea'
              : 'deep';
      if (s.mat === 'foam') s.tone = -0.8;
      if (low < 0.02 && edge > 0.062) {
        s.mat = low > -0.012 ? 'deep' : pip(L, lx, ly) > 0.02 ? 'deep' : 'shoal';
        s.tone = s.mat === 'deep' ? -0.4 : -1.3;
      }
      return;
    }
    if (land > 0) {
      s.h = 0.006 + smooth(0, 0.6, land) * 0.075;
      s.mat = land < 0.12 ? 'sand' : land > 0.4 ? 'rock' : 'grass';
      s.tone = land > 0.4 ? 0 : -0.6;
      return;
    }
    const d = -edge,
      p = pip(C, X, Y);
    s.h = 0.008 + smooth(0, 0.03, d) * 0.006;
    s.mat = 'sand';
    s.tone = -0.5;
    if (d < 0.028) {
      // Lamps along the shore, evenly: after dark they draw the card.
      const side = Math.abs(X) / C.w > Math.abs(Y) / C.h ? Y : X;
      if (d > 0.008 && Math.abs(((side / 0.075 + 40.5) % 1) - 0.5) < 0.13) s.glow = 0.5;
      return;
    }
    if (p > 0.02) {
      s.mat = C.red ? 'red' : 'forest';
      s.h += 0.022 * smooth(0, 0.35, p);
      s.tone = C.red ? -0.8 : -0.4;
      return;
    }
    if (bay > 0.13 && p < -0.12) {
      s.mat = 'meadow';
      s.tone = -0.3;
      return;
    }
    s.tone = 1.5;
  },
  build(S) {
    // ---- What grows on the cards ----
    for (const [i, k] of CARDS.entries()) {
      if (k.sunk) continue;
      const at = { lat: k.lat, lon: k.lon, reach: 16, count: 230, seed: i + 1 };
      if (k.red)
        S.scatter(
          { ...at, where: (g) => g.mat === 'red' && g.h > 0.018, size: [0.8, 1.15] },
          (m, r) =>
            m
              .mat(r > 0.8 ? 'orange' : 'red', r > 0.8 ? -0.9 : r - 0.9)
              .sway(0.2)
              .ball(0.32, 6, 0.8)
              .sway(0),
        );
      else
        S.scatter(
          { ...at, where: (g) => g.mat === 'forest' && g.h > 0.018, size: [0.75, 1.05] },
          (m, r) =>
            m
              .mat('forest', r - 0.4)
              .sway(0.25)
              .cone(0.32, 0.75, 6)
              .sway(0),
        );
    }
    S.spot(
      'literature',
      13,
      5,
      1.2,
      'The ace of hearts',
      'Canadian Fish is Literature, a card game for six. I built the place to play it in the browser.',
    );

    // ---- The lighthouse, with a lamp for each letter of a room code ----
    S.put(-3, -58, 200, 1.1, (m) => {
      m.mat('white')
        .cyl(0.27, 1.05, 8, 0.17)
        .push()
        .at(0, 0.34, 0)
        .mat('red')
        .cyl(0.25, 0.3, 8, 0.225)
        .pop();
      m.at(0, 1.05, 0)
        .mat('iron')
        .cyl(0.27, 0.08, 8)
        .at(0, 0.08, 0)
        .mat('gold', 0.5, 0.95)
        .cyl(0.15, 0.2, 6)
        .at(0, 0.2, 0)
        .mat('red')
        .cone(0.24, 0.24, 6);
    });
    for (let i = 0; i < 6; i++)
      S.put(-10.4 - i * 2, -53.5 + i * 0.9, 0, 1, (m) => {
        m.mat('wood')
          .box(0.26, 0.1, 0.46)
          .push()
          .at(0, 0.1, 0)
          .mat('gold', 0.3, 0.8)
          .box(0.14, 0.2, 0.14)
          .pop();
      });
    S.spot(
      'room-code',
      -3,
      -58,
      1.8,
      'The code light',
      'Open a table and you get a six-letter room code. No accounts, and nothing persists past the room.',
    );

    // ---- A round table at sea, with a boat at each of its six seats ----
    S.mover(
      (m) => {
        m.mat('wood', 0.3)
          .cyl(0.66, 0.14, 12)
          .push()
          .at(0, 0.14, 0)
          .mat('forest', 0.8)
          .cyl(0.48, 0.03, 12)
          .pop();
        for (let i = 0; i < 6; i++) {
          m.push()
            .turn('y', i * 60)
            .at(0, 0.02, 1.18)
            .turn('y', 90)
            .scale(1.05);
          boat(m, i % 2 ? 'white' : 'red');
          m.pop();
        }
      },
      S.stand(
        -17,
        73,
        0,
        (t) => ({ lift: 0.01 + Math.sin(t * 1.1) * 0.02, turn: Math.sin(t * 0.21) * 7 }),
        0.9,
      ),
    );
    S.spot(
      'six-seats',
      -17,
      73,
      1,
      'Six seats',
      'Six people around one table, each on their own phone. It is built phone first, because that is who plays.',
    );

    // ---- The referee's tower ----
    S.put(-28, 128, 20, 1, (m) => {
      m.mat('white')
        .box(0.42, 0.95, 0.42, 0.8)
        .at(0, 0.95, 0)
        .mat('slate')
        .box(0.62, 0.1, 0.62)
        .at(0, 0.1, 0)
        .mat('cyan', 0.2, 0.75)
        .box(0.46, 0.24, 0.46)
        .at(0, 0.24, 0)
        .mat('red')
        .cone(0.46, 0.3, 4);
    });
    S.spot(
      'referee',
      -28,
      128,
      1.7,
      'The referee',
      'The server is the referee: the game logic that counts runs there, and reaches all six seats live.',
    );

    // ---- Bots in the empty seats: buoys that watch and work things out ----
    for (const [i, [la, lo]] of [
      [13, -36],
      [19, -31],
      [11, -28],
    ].entries())
      S.mover(
        (m) => {
          m.mat('orange', -0.4)
            .cyl(0.24, 0.16, 8, 0.32)
            .at(0, 0.16, 0)
            .mat('steel', 0.3)
            .box(0.36, 0.32, 0.3)
            .push()
            .at(0, 0.1, 0.155)
            .mat('cyan', 0.6, 0.95)
            .box(0.26, 0.12, 0.01)
            .pop();
          m.at(0, 0.32, 0).mat('red', 0.4, 0.95).ball(0.09, 5);
        },
        S.stand(
          la,
          lo,
          150,
          (t) => ({
            lift: Math.sin(t * 1.4 + i * 2) * 0.03,
            turn: Math.sin(t * 0.5 + i * 1.7) * 60,
          }),
          1,
        ),
      );
    S.spot(
      'bots-that-deduce',
      14,
      -32,
      1,
      'Bots that deduce',
      'Empty seats go to bots that work out what every ask and answer proves, rather than guessing.',
    );

    // ---- Practice drills: a slalom, and the fish that are good at it ----
    for (let i = 0; i < 4; i++)
      S.put(-40, 44 + i * 9, 0, 1, (m) =>
        m
          .mat('orange', 0.2)
          .cyl(0.2, 0.16, 7, 0.16)
          .at(0, 0.16, 0)
          .mat('white')
          .cone(0.15, 0.36, 7),
      );
    S.mover(
      (m) => school(m, 4, 5, 0.34, (q) => fish(q, 'orange', 0.3, 0.62)),
      S.part(S.stand(-40, 57.5, 0), (t) => {
        const u = t * 0.4,
          x = Math.sin(u),
          out = Math.cos(u) > 0 ? 1 : -1;
        return {
          at: [
            x * 2.6,
            0.06 - x * x * 0.2,
            out * (0.6 + Math.cos(x * 8) * 0.25) * Math.abs(Math.cos(u)),
          ],
          turn: { y: out * 90 },
        };
      }),
    );
    S.spot(
      'practice-drills',
      -40,
      57.5,
      0.7,
      'Practice drills',
      'A drill suite for the skills the game rewards, for when five friends are not available.',
    );

    S.spot(
      'no-eights',
      -51,
      211,
      0.2,
      'The sunken eights',
      'This is the 48-card game: the four 8s are taken out, which leaves eight half-suits of six.',
    );

    // ---- Life at sea ----
    for (const [la, lo, r, v, c] of [
      [13, 5, 21, 6, 'white'],
      [6, 88, 20, -5, 'orange'],
      [14, -160, 20, 5, 'white'],
      [-6, -112, 20, 5, 'orange'],
      [-51, 211, 8, -7, 'white'],
    ])
      S.mover(
        (m) => school(m, 6, la + 90, 0.75, (q, a) => fish(q, c, -0.3, 0.72 + a * 0.14)),
        round(S, la, lo, r, v, { lift: 0.02, bob: 0.02 }),
      );
    // One salmon keeps jumping.
    S.mover(
      (m) => {
        fish(m, 'red', 0.2, 0.9);
      },
      S.part(round(S, 13, 5, 24, 8), (t) => {
        const u = (t * 0.4) % 1;
        return {
          at: [0, Math.sin(u * 6.283) * 0.8 - 0.15, 0],
          turn: { x: -Math.cos(u * 6.283) * 55 },
        };
      }),
      { twoSided: true },
    );
    for (const [la, lo, r, v, c] of [
      [8, -88, 5, 7, 'white'],
      [30, 12, 6, -6, 'white'],
      [10, 118, 7, 6, 'red'],
      [-32, -170, 6, -6, 'white'],
    ])
      S.mover(
        (m) => boat(m.turn('y', -90), c),
        round(S, la, lo, r, v, { bob: 0.015, scale: 1.15 }),
      );
  },
};
