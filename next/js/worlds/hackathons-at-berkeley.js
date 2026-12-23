// Hackathons @ Berkeley: golden plains, red lakes, round dark woods. A hackathon runs on pizza, and
// so does this planet: the mountain ring is the crust, the lakes are the sauce.
import { fbm, noise } from '../noise.js';
import {
  latLon,
  smooth,
  dot,
  spin,
  norm,
  cross,
  sub,
  mulS,
  compose,
  standing,
  RAD,
} from '../math.js';
import { near } from '../scene.js';
import { boat, flag, person } from '../models.js';

const FACE = latLon(10, 18); // the middle of the pie; the crust stands in a ring round it
const CRUST = 64,
  ROAD = 55;
const cap = (la, lo, r) => [latLon(la, lo), Math.cos(r * RAD), r, la, lo];
// Mesas: flat, round, brick red. No two the same size, and never in a row.
const mesas = [
  cap(26, 4, 8),
  cap(-17, 20, 9),
  cap(8, 45, 6.5),
  cap(-10, -21, 6),
  cap(12, 113, 8.5),
  cap(-20, 142, 9.5),
  cap(35, 160, 7),
  cap(-42, -168, 7.5),
  cap(22, -138, 9),
  cap(-18, -108, 7),
  cap(-58, 105, 7),
];
const woods = [
  cap(12, 24, 9),
  cap(-34, 14, 8),
  cap(45, 22, 9),
  cap(18, -22, 7),
  cap(-5, 128, 8),
  cap(44, 126, 10),
  cap(5, 164, 10),
  cap(-42, 168, 9),
  cap(3, -160, 8),
  cap(44, -166, 11),
  cap(-42, -126, 11),
  cap(-62, 50, 10),
];
const cheeses = [
  cap(-28, 38, 7),
  cap(33, -8, 6),
  cap(-32, 118, 7),
  cap(20, 178, 8),
  cap(-10, -176, 6),
  cap(0, -122, 8),
  cap(62, 170, 9),
  cap(-70, -30, 8),
  cap(60, -110, 8),
];
// Level ground to build on: where, how wide, how high.
const pads = [
  [0, 2, 13, 0.013],
  [17, 141, 12, 0.014],
  [-16, -141, 13, 0.014],
  [-60, -165, 11, 0.014],
].map(([la, lo, r, h]) => [latLon(la, lo), r, h]);
const hash = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** 1 in the middle of the nearest cap, 0 at its edge, negative outside; the edge wanders by `w`. */
const inside = (n, caps, w) => {
  let best = -9;
  for (const [c, cr, r] of caps) {
    const d = n[0] * c[0] + n[1] * c[1] + n[2] * c[2];
    if (d < cr - 0.02) continue;
    best = Math.max(best, 1 - Math.acos(Math.min(1, d)) / RAD / r + w);
  }
  return best;
};

export default {
  id: 'hackathons-at-berkeley',
  R: 9,
  space: 'hackathons',
  tilt: 17,
  day: 66,
  precess: 96,
  cloud: 0,
  air: 0.75,
  sway: 0.05,
  surface(n, s) {
    const wild = fbm(n, 2.4, 2, 8),
      d = Math.acos(Math.min(1, dot(n, FACE))) / RAD;
    const e = (d - CRUST + wild * 5) / 6.5,
      ring = Math.exp(-e * e),
      road = Math.abs(d - ROAD);
    let v = fbm(n, 1.9, 3, 14) * 0.6 + 0.05 + 0.04 * smooth(50, 20, d);
    v -=
      0.2 *
      Math.exp(-(((d - 46) / 7) ** 2)) *
      smooth(-0.3, 0.3, noise(n[0] * 2.2, n[1] * 2.2 + 4, n[2] * 2.2)); // bays along the foot of the crust
    const m = inside(n, mesas, 0),
      g = inside(n, woods, wild * 0.5),
      c = inside(n, cheeses, wild * 0.8);
    if (m > -0.9) v += Math.max(0, 0.08 - v) * smooth(-0.9, 0, m); // there is always ground under a mesa or a wood
    if (g > -0.4) v += Math.max(0, 0.05 - v) * smooth(-0.4, 0.1, g);
    let pad = 0,
      ph = 0;
    for (const [q, r, h] of pads) {
      const k = near(n, q, r);
      if (k > pad) {
        pad = k;
        ph = h;
      }
    }
    if (pad > 0) v += Math.max(0, 0.06 - v) * smooth(0, 0.4, pad);
    pad = smooth(0.12, 0.7, pad);
    if (ring > 0.2 || road < 2.6) {
      // The crust: puffed up in the oven, browned where it rose the most.
      const puff = fbm(n, 3, 2, 3),
        high = ring * (0.055 + 0.07 * puff);
      s.h = 0.008 + high + (0.03 - 0.008 - high) * smooth(3, 1.8, road);
      s.mat = road < 1.7 ? 'bark' : puff > 0.15 ? 'wood' : ring > 0.66 ? 'dune' : 'clay';
      s.tone = road < 1.7 ? 0.6 : wild * 1.6 + (s.mat === 'dune' ? 0 : 0.2);
      return;
    }
    if (v < 0) {
      s.mat = v > -0.05 ? 'brick' : 'rust';
      s.tone = v > -0.012 ? 1.1 : v > -0.05 ? -0.3 : v > -0.12 ? -0.3 : -1.1;
      s.wet = 0.7;
      return;
    }
    s.h = (0.006 + Math.min(v, 0.2) * 0.13) * (1 - pad) + ph * pad;
    if (m > 0) {
      s.h = 0.016 + 0.032 * smooth(0, 0.16, m) - 0.008 * smooth(0.25, 0.8, m);
      s.mat = m < 0.2 ? 'rust' : 'brick';
      s.tone = m < 0.2 ? 0 : wild * 1.5;
      return;
    }
    if (g > 0 && pad < 0.5) {
      s.mat = 'forest';
      s.tone = -1.2;
      return;
    }
    if (c > 0 && pad < 0.3) {
      s.mat = 'white';
      s.tone = -0.7;
      s.h += 0.03 * smooth(0, 0.6, c);
      return;
    }
    const brown = fbm(n, 2.6, 2, 61);
    s.mat = brown > 0.13 ? 'dune' : 'gold';
    s.tone = brown > 0.13 ? 0 : -0.7 - brown * 2.4;
  },

  build(S) {
    const R = S.R,
      k = S.k;
    // ---- The hacker buses: a road along the inside of the crust, all the way round ----
    const east = norm(cross([0, 1, 0], FACE)),
      foot = spin(FACE, east, ROAD * RAD);
    const drive =
      (from, speed, scale = 1.25) =>
      (t) => {
        const up = spin(foot, FACE, (from + t * speed) * RAD),
          fwd = mulS(norm(cross(FACE, up)), Math.sign(speed)),
          side = cross(up, fwd);
        return compose(mulS(up, R * 1.03), [side, up, fwd], scale * k);
      };
    for (const from of [104, 224, 344])
      S.mover((m) => bus(m, from === 224 ? 'white' : 'gold'), drive(from, 2.6));
    const side = (a, off) => spin(spin(FACE, east, (ROAD + off) * RAD), FACE, a * RAD);
    for (let a = 8; a < 360; a += 24) S.putAt(side(a, -2.8), 0, 1, (m) => post(m));
    const stop = side(98, -4.3),
      look = standing(stop, 0),
      to = sub(side(98, 0), stop),
      turn = Math.atan2(-dot(to, look[0]), dot(to, look[2])) / RAD;
    S.putAt(stop, turn, 1, (m) => {
      m.mat('stone').box(1.3, 0.08, 0.6);
      for (const x of [-0.5, 0.5])
        m.push().at(x, 0.08, -0.16).mat('steel').box(0.12, 0.6, 0.12).pop();
      m.push().at(0, 0.68, 0).mat('violet', 0.4).box(1.4, 0.14, 0.72).pop();
    });
    S.spot(
      'hacker-buses',
      Math.asin(stop[1]) / RAD,
      Math.atan2(stop[0], stop[2]) / RAD,
      1.3,
      'Hacker buses',
      'I plan the buses that bring everyone in. This one never stops.',
    );

    // ---- The stage, and the camp in front of it ----
    S.put(-4, 1, 184, 1, (m) => {
      m.mat('ink', 0.6).box(2.3, 0.26, 1.1);
      for (const x of [-1, 1])
        m.push()
          .at(x, 0.26, -0.3)
          .mat('steel')
          .box(0.16, 1.1, 0.16)
          .pop()
          .push()
          .at(x * 1.02, 0.26, 0.28)
          .mat('ink')
          .box(0.34, 0.62, 0.34)
          .pop();
      m.push().at(0, 0.34, -0.36).mat('cyan', 0.2, 0.95).box(1.5, 0.86, 0.08).pop();
      m.push().at(0, 1.36, -0.1).mat('violet', 0.2).box(2.5, 0.2, 0.9, 0.9).pop();
      m.push().at(0, 0.26, 0.05).scale(1.9);
      person(m, 'gold', 0.3);
      m.pop();
    });
    for (let i = 0; i < 11; i++)
      S.put(3 + (i % 3) * 2 + hash(i, 2) * 0.7, -5 + (i * 11) / 10 + hash(i, 3), 0, 1.9, (m) =>
        person(m, ['violet', 'cyan', 'white', 'orange'][i % 4], hash(i, 1)),
      );
    [
      [4, 13, 'violet'],
      [-3, 14, 'white'],
      [-10, 14, 'cyan'],
      [-1, -11.5, 'violet'],
    ].forEach(([la, lo, c], i) => S.put(la, lo, 150 + i * 25, 1.15, (m) => tent(m, c)));
    S.spot(
      'hackathons-at-berkeley',
      -4,
      1,
      1.9,
      'Hackathons @ Berkeley',
      'The student team that runs Cal Hacks. I am its logistics director for 2026, and its logistics lead for 2027.',
    );

    // ---- Catering: two ovens, long tables, and somebody always queueing ----
    for (const [i, lo] of [
      [0, 136],
      [1, 145],
    ]) {
      S.put(22, lo, 0, 1.15, (m) => {
        m.mat('stone', -0.3)
          .box(1.15, 0.26, 1.1)
          .push()
          .at(0, 0.26, 0)
          .mat('white', -0.4)
          .dome(0.55, 8, 1.05)
          .pop();
        m.push()
          .at(0, 0.26, 0.42)
          .mat('orange', 0.3, 0.95)
          .box(0.44, 0.3, 0.2)
          .pop()
          .push()
          .at(0, 0.66, -0.2)
          .mat('stone', -0.6)
          .box(0.22, 0.46, 0.22)
          .pop();
      });
      S.mover(
        (m) => {
          for (let j = 0; j < 3; j++)
            m.push()
              .at(j * j * 0.13, j * 0.38, 0)
              .mat('cloud', -0.4)
              .ball(0.15 + j * 0.08, 6)
              .pop();
        },
        S.stand(23.2, lo, 0, (t) => ({
          lift: 1 + 0.12 * Math.sin(t * 0.8 + i * 2),
          turn: t * 14,
          scale: 0.9 + 0.12 * Math.sin(t * 0.6 + i * 3),
        })),
      );
    }
    for (const [la, lo] of [
      [14.5, 136],
      [14.5, 146],
    ]) {
      S.put(la, lo, 0, 1, (m) => {
        m.mat('wood')
          .box(1.5, 0.26, 0.42)
          .push()
          .at(0, 0.26, 0)
          .mat('white')
          .box(1.7, 0.07, 0.6)
          .pop();
        for (const x of [-0.5, 0, 0.5])
          m.push()
            .at(x, 0.33, 0)
            .mat('dune')
            .cyl(0.19, 0.05, 8)
            .at(0, 0.05, 0)
            .mat('red', -0.2)
            .cyl(0.14, 0.02, 8)
            .pop();
      });
      for (let i = 0; i < 4; i++)
        S.put(la - 3, lo - 3 + i * 2.1, 0, 1.9, (m) =>
          person(m, ['cyan', 'white', 'violet'][(i + lo) % 3], hash(i, lo)),
        );
    }
    S.put(18, 129, 20, 1.1, (m) => canopy(m, 'violet'));
    S.put(10, 141, 0, 1.1, (m) => canopy(m, 'cyan'));
    S.spot(
      'catering',
      17,
      141,
      1.5,
      'Catering',
      'Three days of food for more than 3,000 people, planned by me.',
    );

    // ---- Merchandise: the warehouse, its van, and what it holds ----
    S.put(-15, -141, 180, 1, (m) => {
      m.mat('white', -0.2).box(2.1, 0.62, 1.1);
      for (const x of [-0.7, 0, 0.7])
        m.push()
          .at(x, 0.62, 0)
          .mat('violet', x ? -0.2 : 0.2)
          .roof(0.72, 0.32, 1.2)
          .pop();
      m.push().at(0, 0, 0.56).mat('gold', 0, 0.95).box(0.56, 0.42, 0.03).pop();
    });
    S.mover(truck, S.hover(-15, -141, 0.01, 1.75, 9, { bob: 0, scale: 1.15 }));
    S.put(-24, -146, 180, 1, (m) => {
      for (const x of [-0.95, 0.95]) m.push().at(x, 0, 0).mat('wood').box(0.13, 0.9, 0.13).pop();
      m.push().at(0, 0.82, 0).mat('wood').box(1.9, 0.09, 0.09).pop();
      ['violet', 'gold', 'cyan'].forEach((c, i) =>
        m
          .push()
          .at(i * 0.58 - 0.58, 0.26, 0)
          .mat(c, 0.2)
          .slab(
            [
              [-0.17, 0],
              [0.17, 0],
              [0.17, 0.3],
              [0.27, 0.3],
              [0.22, 0.56],
              [-0.22, 0.56],
              [-0.27, 0.3],
              [-0.17, 0.3],
            ],
            0.1,
          )
          .pop(),
      );
    });
    S.spot(
      'merchandise',
      -16,
      -141,
      1.6,
      'Merchandise',
      'Sourced end to end, from vendor quotes to delivery.',
    );

    // ---- What nobody notices: water, power, a place to sleep ----
    S.put(-59, -166, 180, 1, (m) => {
      m.push()
        .at(-0.75, 0, 0)
        .mat('stone')
        .box(1, 0.46, 0.8)
        .at(0, 0.46, 0)
        .mat('slate')
        .roof(1.16, 0.38, 0.94)
        .pop();
      m.push().at(-0.75, 0, 0.41).mat('gold', 0, 0.8).box(0.3, 0.3, 0.02).pop();
      for (const x of [0.35, 0.85])
        for (const z of [-0.25, 0.25])
          m.push().at(x, 0, z).mat('steel', -0.6).box(0.12, 0.8, 0.12).pop();
      m.push()
        .at(0.6, 0.8, 0)
        .mat('white')
        .cyl(0.46, 0.5, 8)
        .at(0, 0.5, 0)
        .mat('violet', 0.2)
        .cone(0.52, 0.32, 8)
        .pop();
    });
    for (const [la, lo, c] of [
      [-52, -152, 'cyan'],
      [-66, -148, 'violet'],
    ])
      S.put(la, lo, 170, 1.15, (m) => tent(m, c));
    S.spot(
      'behind-the-scenes',
      -59,
      -166,
      1.7,
      'Behind the scenes',
      'I handle the parts nobody notices until they go wrong.',
    );

    // ---- The mesa with a view ----
    S.put(26, 4, 0, 1.7, (m) => {
      m.scale(1.4, 1, 1.4);
      flag(m, 0.85, 'violet');
    });
    for (let i = 0; i < 3; i++)
      S.put(25 + (i % 2) * 2.4, -0.5 + i * 3.4, 0, 1.9, (m) =>
        person(m, ['white', 'cyan', 'orange'][i], i / 3),
      );
    S.spot(
      'pizza',
      26,
      4,
      1.7,
      'Look again',
      'Crust mountains, sauce lakes, basil woods. Hackathons run on pizza.',
    );

    // ---- Basil woods, boats, a courier in the air ----
    for (const [c, , r] of woods) {
      const [x, , z] = standing(c, 0),
        many = Math.round(r * 1.3);
      for (let i = 0; i < many; i++) {
        const a = i * 2.4,
          q = Math.sqrt((i + 0.3) / many) * r * 0.95 * RAD,
          p = norm([0, 1, 2].map((k) => c[k] + (x[k] * Math.cos(a) + z[k] * Math.sin(a)) * q)),
          t = S.ground(p).mat;
        if (t === 'forest')
          S.putAt(p, i * 77, 1.75 + 0.6 * hash(i, r), (m) => basil(m, i % 3), 0.05);
      }
    }
    [
      [31, -9, 30, 'white'],
      [-15, 36, 200, 'gold'],
      [-26, 122, 80, 'white'],
      [-2, -132, 310, 'white'],
      [2, 100, 120, 'violet'],
      [10, -4, 60, 'white'],
      [-30, -160, 10, 'white'],
    ].forEach(([la, lo, h, c]) => {
      if (S.ground(latLon(la, lo)).wet)
        S.mover(
          (m) => boat(m, c),
          S.stand(
            la,
            lo,
            h,
            (t) => ({ lift: Math.sin(t * 1.3 + lo) * 0.02, turn: Math.sin(t * 0.13 + la) * 25 }),
            1.3,
          ),
        );
    });
    S.mover(
      (m) => {
        m.mat('white').box(0.36, 0.16, 0.36);
        for (const x of [-1, 1])
          for (const z of [-1, 1])
            m.push()
              .at(x * 0.32, 0.14, z * 0.32)
              .mat('ink', 0.6)
              .cyl(0.23, 0.06, 6)
              .pop();
        m.push().at(0, -0.18, 0).mat('dune', 0.4).box(0.5, 0.16, 0.5).pop();
      },
      S.circle(17, 141, 250, 1.7, 7, { bob: 0.08 }),
    );
  },
};

const post = (m) =>
  m
    .mat('iron', 0.6)
    .box(0.14, 0.34, 0.14)
    .push()
    .at(0, 0.34, 0)
    .mat('gold', 0.4, 0.85)
    .box(0.22, 0.18, 0.22)
    .pop();
export const bus = (m, c) => {
  for (const z of [-0.4, 0.4])
    for (const x of [-0.24, 0.24])
      m.push().at(x, 0.12, z).turn('z', 90).mat('ink', -0.5).cyl(0.13, 0.1, 6).pop();
  m.push()
    .at(0, 0.1, 0)
    .mat(c, 0.3)
    .box(0.52, 0.5, 1.3)
    .at(0, 0.5, 0)
    .mat('white', 0.4)
    .box(0.46, 0.08, 1.2)
    .pop();
  for (const x of [-0.262, 0.262])
    for (const z of [-0.4, 0, 0.4])
      m.push().at(x, 0.32, z).mat('ink', 0.4, 0.8).box(0.01, 0.19, 0.28).pop();
  m.push()
    .at(0, 0.3, 0.652)
    .mat('cyan', 0.4)
    .box(0.42, 0.22, 0.01)
    .at(0, -0.14, 0.004)
    .mat('gold', 1, 0.95)
    .box(0.46, 0.09, 0.01)
    .pop();
};
const truck = (m) => {
  for (const z of [-0.26, 0.3])
    for (const x of [-0.2, 0.2])
      m.push().at(x, 0.1, z).turn('z', 90).mat('ink', -0.5).cyl(0.11, 0.09, 6).pop();
  m.push()
    .at(0, 0.09, -0.12)
    .mat('white', 0.4)
    .box(0.46, 0.5, 0.7)
    .pop()
    .push()
    .at(0, 0.09, 0.38)
    .mat('violet', 0.2)
    .box(0.44, 0.34, 0.32, 0.85)
    .pop();
  m.push().at(0, 0.14, 0.545).mat('gold', 1, 0.95).box(0.36, 0.09, 0.02).pop();
};
const tent = (m, c) =>
  m
    .mat(c, 0.1)
    .roof(0.86, 0.56, 0.9)
    .push()
    .at(0, 0, 0.455)
    .mat('gold', -0.8, 0.8)
    .face([
      [-0.2, 0, 0],
      [0.2, 0, 0],
      [0, 0.36, 0],
    ])
    .pop();
export const canopy = (m, c) => {
  for (const x of [-0.4, 0.4])
    for (const z of [-0.4, 0.4]) m.push().at(x, 0, z).mat('steel').box(0.1, 0.44, 0.1).pop();
  m.push().at(0, 0.44, 0).turn('y', 45).mat(c, 0.2).cone(0.78, 0.46, 4).pop();
};
/** A round crown: basil, seen from a bus. */
const basil = (m, k) =>
  m.mat('forest', [-0.5, 0.2, 0.8][k]).lathe(
    [
      [0.3, 0],
      [0.37, 0.2],
      [0.22, 0.42],
      [0, 0.48],
    ],
    6,
  );
