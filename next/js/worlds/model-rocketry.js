// Model Rocketry: high red desert, mesas in bands of colour and canyons between them. The dry lake
// beds are flat for miles, and somebody is always launching from one.
import { fbm, noise } from '../noise.js';
import { latLon, smooth, dot, RAD } from '../math.js';
import { near } from '../scene.js';
import { rock } from '../models.js';
import { trail, folk } from './days2meet.js';

const at = {
  range: latLon(17, 4),
  shop: latLon(8, 74),
  plaza: latLon(2.6, 73),
  arc: latLon(-24, 40),
  shed: latLon(36, -38),
  found: latLon(-8, -92),
  mast: latLon(40, 150),
  basalt: latLon(-66, -150),
  dunes: latLon(-6, -150),
  lake2: latLon(-24, 40),
  lake3: latLon(22, -140),
};
const lakes = [
  [at.range, 24],
  [at.lake2, 19],
  [at.lake3, 13],
];
const flat = [
  [at.shop, 18, 0.006],
  [at.shed, 19, 0.012],
  [at.found, 11, 0.008],
  [at.mast, 12, 0.05],
];

// ---- things: few parts, each of them wide enough to be seen from far away ----
/** A model rocket: a body, a nose, a band and three fins. */
const model = (m, body = 'white', trim = 'red', h = 1.3, r = 0.17) => {
  m.mat(body, 0.3)
    .lathe(
      [
        [r, 0.06],
        [r, h * 0.7],
      ],
      8,
    )
    .mat(trim, 0.2)
    .lathe(
      [
        [r, h * 0.7],
        [r * 0.75, h * 0.86],
        [0, h],
      ],
      8,
    );
  m.push()
    .at(0, h * 0.44, 0)
    .cyl(r * 1.06, h * 0.12, 8)
    .pop();
  for (let i = 0; i < 3; i++)
    m.push()
      .turn('y', i * 120 + 60)
      .mat(trim)
      .slab(
        [
          [r * 0.8, 0.1],
          [r * 2.5, -0.02],
          [r * 2.5, 0.2],
          [r * 0.8, h * 0.4],
        ],
        0.07,
      )
      .pop();
};
const pad = (m) => {
  m.mat('slate', 1)
    .cyl(0.78, 0.1, 10)
    .push()
    .at(0, 0.1, 0)
    .mat('steel', 0.4)
    .cyl(0.34, 0.12, 8)
    .pop();
  m.push()
    .at(0, 0.1, -0.46)
    .mat('iron')
    .box(0.14, 1.2, 0.14)
    .at(0, 0.8, 0.12)
    .box(0.1, 0.1, 0.24)
    .pop();
};
const canopy = (m, mat) => {
  for (const x of [-0.62, 0.62])
    for (const z of [-0.5, 0.5]) m.push().at(x, 0, z).mat('white', -0.6).box(0.09, 0.6, 0.09).pop();
  m.push().at(0, 0.58, 0).turn('y', 45).mat(mat, 0.3).cone(1.12, 0.5, 4).pop();
  m.mat('wood', 0.4).box(0.95, 0.28, 0.4);
};
const adobe = (m, w, h, d) => {
  m.mat('sand', 0.2)
    .box(w, h, d, 0.92)
    .push()
    .at(0, h, 0)
    .mat('dune', 0.6)
    .box(w * 0.98, 0.09, d * 0.98)
    .pop();
  m.push()
    .at(-w * 0.2, 0, d * 0.49)
    .mat('cyan', -0.4)
    .box(0.22, 0.36, 0.04)
    .pop()
    .push()
    .at(w * 0.2, h * 0.36, d * 0.478)
    .mat('gold', 0, 0.85)
    .box(0.24, 0.2, 0.03)
    .pop();
};
const pickup = (m) => {
  m.push()
    .at(0, 0.18, 0)
    .mat('cyan', 0.2)
    .box(0.56, 0.22, 1.3)
    .at(0, 0.22, 0.1)
    .mat('white')
    .box(0.52, 0.26, 0.5, 0.85)
    .pop();
  for (const x of [-0.24, 0.24])
    for (const z of [-0.42, 0.42])
      m.push()
        .at(x + 0.08, 0.17, z)
        .turn('z', 90)
        .mat('ink')
        .cyl(0.17, 0.16, 8)
        .pop();
};
const balloon = (m, a, b) => {
  const prof = [
    [0.16, 0.34],
    [0.36, 0.6],
    [0.56, 0.95],
    [0.58, 1.25],
    [0.42, 1.52],
    [0, 1.66],
  ];
  for (let i = 0; i < 8; i++)
    m.mat(i % 2 ? a : b, i % 2 ? 0 : 0.3).lathe(prof, 1, false, i * 45, 45);
  m.mat('wood')
    .box(0.28, 0.2, 0.28)
    .push()
    .at(0, 0.26, 0)
    .mat('orange', 0, 0.95)
    .box(0.12, 0.12, 0.12)
    .pop();
};
const chute = (m, a, b) => {
  for (let i = 0; i < 6; i++) {
    m.mat(i % 2 ? a : b, 0.3)
      .lathe(
        [
          [0.85, 0],
          [0.72, 0.32],
          [0.4, 0.56],
          [0, 0.66],
        ],
        1,
        false,
        i * 60,
        60,
      )
      .lathe(
        [
          [0, 0.62],
          [0.4, 0.52],
          [0.72, 0.28],
          [0.83, 0],
        ],
        1,
        false,
        i * 60,
        60,
      );
    if (i % 2)
      m.push()
        .turn('y', i * 60)
        .mat('stone', 0.4)
        .beam([0, -0.85, 0], [0, 0, 0.82], 0.045)
        .pop();
  }
};
const saguaro = (m, k = 0.5) => {
  m.mat('forest', 0.8)
    .cyl(0.13, 0.8, 6)
    .beam([0, 0.34, 0], [0.32, 0.36, 0], 0.15)
    .beam([0.32, 0.3, 0], [0.32, 0.66, 0], 0.15);
  if (k > 0.5)
    m.beam([0, 0.24, 0], [-0.3, 0.26, 0], 0.15).beam([-0.3, 0.2, 0], [-0.3, 0.5, 0], 0.15);
};
/** One launch after another: up on a flame, over the top, and back down under a parachute. */
const launches = (
  S,
  la,
  lo,
  {
    high = 6,
    every = 26,
    start = 0,
    drift = [2.4, 1],
    trim = 'red',
    silk = ['orange', 'white'],
    size = 1,
  },
) => {
  const p = (t) => (((t + start) % every) + every) % every,
    stand = S.stand(la, lo, 0, undefined, size),
    none = { scale: 0 };
  const up = (u) => high * (1 - (1 - Math.min(1, u / 4.2)) ** 2.3),
    down = every - 7;
  S.mover(
    (m) => model(m, 'white', trim),
    S.part(stand, (t) => {
      const u = p(t);
      if (u < 4.2)
        return { at: [0, 0.1 + up(u), 0], turn: { y: u * 160, z: Math.max(0, u - 3) * -30 } };
      return u > every - 5 ? { at: [0, 0.1, 0], scale: Math.min(1, u - every + 5) } : none;
    }),
  );
  S.mover(
    (m) => m.mat('gold', 0.8, 0.95).cone(0.14, -0.8, 7).mat('orange', 0.4, 0.95).cone(0.2, -0.5, 7),
    S.part(stand, (t) =>
      p(t) < 1.7
        ? { at: [0, 0.14 + up(p(t)), 0], scale: [1, 1 + 0.35 * Math.sin(t * 31), 1] }
        : none,
    ),
    { twoSided: true },
  );
  const tall = up(1.7);
  S.mover(
    (m) => {
      for (let y = 0.1, i = 0; y < tall; i++, y += 0.42)
        m.push()
          .at(Math.sin(i * 2.4) * 0.12, y, Math.cos(i * 1.7) * 0.12)
          .turn('y', i * 40)
          .mat('stone', 0.6)
          .ball(0.5 - (y / tall) * 0.26, 6)
          .pop();
    },
    S.part(stand, (t) => {
      const u = p(t),
        w = Math.min(1, u * 2.5) * (0.8 + u * 0.16) * Math.max(0, 1 - Math.max(0, u - 2.2) / 3.2);
      return w > 0
        ? { at: [u * 0.07, 0, u * 0.03], scale: [w, Math.min(1, up(u) / tall), w] }
        : none;
    }),
  );
  S.mover(
    (m) => {
      m.push().at(0, 1.5, 0);
      chute(m, ...silk);
      m.pop().push().at(0, 0.7, 0).turn('z', 180).scale(0.8);
      model(m, 'white', trim);
      m.pop();
    },
    S.part(stand, (t) => {
      const u = p(t),
        f = (u - 4.2) / (down - 4.2);
      if (f < 0 || u > every - 1.5) return none;
      if (f < 1)
        return {
          at: [drift[0] * f, high * (1 - f), drift[1] * f],
          turn: { z: Math.sin(t * 1.5) * 11, x: Math.cos(t * 1.1) * 7, y: t * 9 },
          scale: Math.min(1, 0.3 + (u - 4.2) * 0.9),
        };
      const g = Math.min(1, (u - down) / 1.6); // on the ground the silk lies down
      return {
        at: [drift[0], -0.02, drift[1]],
        turn: { y: down * 9 },
        scale: [1 + g * 0.3, 1 - g * 0.8, 1 + g * 0.3],
      };
    }),
  );
};

export default {
  id: 'model-rocketry',
  R: 9.5,
  tilt: 23,
  day: 58,
  precess: 84,
  cloud: 0,
  air: 0.7,
  sway: 0.05,
  surface(n, s) {
    s.kind = '';
    const broad = fbm(n, 1.7, 3, 5),
      bend = fbm(n, 3.4, 2, 9);
    let lake = 0,
      pad = 0;
    for (const [c, r] of lakes) {
      const q = near(n, c, r);
      if (q > 0) lake = Math.max(lake, q + (bend * 0.3 + broad * 0.7) * (1 - q));
    }
    for (const [c, r] of flat) pad = Math.max(pad, near(n, c, r));
    const open = smooth(0.02, 0.4, lake) + smooth(0.05, 0.5, pad);
    // Mesas: slow noise cut into steps, so that every edge is a cliff and every top is flat.
    const e = fbm(n, 1.9, 2, 11) + broad * 0.35 - open * 0.4;
    let h = 0.006 + broad * 0.012,
      wall = 0,
      level = 0;
    for (const [k, to, up] of [
      [0, 0.04, 0.036],
      [1, 0.15, 0.042],
      [2, 0.26, 0.036],
    ]) {
      const f = smooth(to, to + 0.045, e);
      h += f * up;
      if (f > 0.04) level = k + 1;
      if (f > 0.04 && f < 0.93) wall = f;
    }
    // Canyons: where a slow noise crosses nothing. The widest one still has its river.
    const wx = noise(n[0] * 3, n[1] * 3, n[2] * 3 + 5) * 0.16;
    const c =
        Math.abs(noise(n[0] * 1.25 + wx + 3.1, n[1] * 1.25 - wx, n[2] * 1.25 + wx)) + open * 0.2,
      deep = 1 - smooth(0.026, 0.08, c);
    if (deep > 0) {
      h += (-0.036 - h) * deep;
      if (deep < 0.97 && deep > 0.05) wall = 1 - deep;
    }
    for (const [q, r, ph] of flat) {
      const k = smooth(0.1, 0.6, near(n, q, r));
      h += (ph - h) * k;
    }
    s.h = h;
    if (lake > 0.16 && pad < 0.1) {
      // Dried mud: pale and flat, with a ring swept round each pad.
      s.h = -0.004;
      const d = Math.min(
        Math.acos(Math.min(1, dot(n, at.range))) / RAD,
        Math.acos(Math.min(1, dot(n, at.arc))) / RAD,
      );
      const ring = d > 5.6 && d < 7.4;
      s.mat = lake < 0.26 ? 'dune' : lake < 0.5 || ring ? 'sand' : 'stone';
      s.tone = lake < 0.26 ? 0.5 : 0.2;
      s.kind = 'lake';
      if (ring && lake > 0.3) s.glow = 0.5; // lit for a night launch
      return;
    }
    if (deep > 0.97) {
      s.mat = c < 0.018 ? 'shoal' : 'moss';
      s.wet = c < 0.018 ? 0.7 : 0;
      s.kind = c < 0.018 ? 'river' : 'bank';
      return;
    }
    // An old lava field, still warm underneath.
    const black =
      near(n, at.basalt, 62) * 1.3 + 0.7 * near(n, latLon(48, 100), 26) + broad * 0.5 - open;
    if (black > 0.36) {
      const vein = Math.abs(noise(n[0] * 2.3, n[1] * 2.3 + 9, n[2] * 2.3));
      if (!wall && black > 0.56 && vein < 0.026) {
        s.mat = 'lava';
        s.glow = 1;
        s.h -= 0.006;
        return;
      }
      s.mat = 'ash';
      s.tone = wall ? -0.4 : 0.6;
      s.kind = 'basalt';
      return;
    }
    if (wall) {
      s.mat = wall < 0.36 ? 'rust' : wall < 0.7 ? 'clay' : 'dune';
      s.tone = wall < 0.36 ? 0 : 0.3;
      return;
    }
    const dunes = near(n, at.dunes, 40) + broad * 0.6;
    if (level === 0 && dunes > 0.3) {
      const w = Math.sin(n[1] * 34 + noise(n[0] * 3, n[1] * 3, n[2] * 3) * 6);
      s.h += 0.007 * w * smooth(0.3, 0.5, dunes);
      s.mat = 'dune';
      s.tone = 0.4;
      s.kind = 'dunes';
      return;
    }
    if (near(n, at.shop, 13) > 0.12) {
      s.mat = 'sand';
      s.tone = -0.2;
      s.kind = 'town';
      s.glow = near(n, at.plaza, 3.6) > 0.1 ? 0.5 : 0;
      return;
    }
    const soil = broad + bend * 0.4;
    s.mat = level === 0 ? (soil > 0.1 ? 'rust' : 'clay') : 'dune';
    s.tone = s.mat === 'rust' ? 0.9 : [0.3, 0.1, 0.6, 1][level];
    s.kind = level ? 'mesa' : 'flat';
  },

  build(S) {
    const crowd = (spots, mats = ['blue', 'white', 'red', 'gold', 'orange']) =>
      spots.forEach(([la, lo, h], i) =>
        S.put(la, lo, h, 1.1, (m) => folk(m, mats[i % mats.length], (i * 0.37) % 1)),
      );
    // ---- The range, on the dry lake ----
    S.put(17, 4, 0, 1.3, pad);
    launches(S, 17, 4, { high: 4.6, every: 27, start: 25, drift: [3, 1.6], size: 1.3 });
    for (const [lo, trim] of [
      [-6.5, 'blue'],
      [14.5, 'orange'],
    ])
      S.put(19, lo, 0, 0.9, (m) => {
        pad(m);
        m.at(0, 0.2, 0);
        model(m, 'white', trim, 1.3, 0.19);
      });
    for (const [lo, mat] of [
      [-2.5, 'blue'],
      [10.5, 'red'],
    ])
      S.put(4.5, lo, 0, 1.05, (m) => canopy(m, mat));
    crowd([
      [9.4, -1, 180],
      [8.8, 2.4, 170],
      [9.8, 5.2, 180],
      [8.9, 8.6, 200],
    ]);
    S.put(6, -13.5, 60, 1, pickup);
    S.put(11.5, -10, 0, 1.1, (m) => m.mat('white').box(0.1, 1.1, 0.1));
    S.mover(
      (m) =>
        m
          .push()
          .at(0, 1.02, 0)
          .turn('x', 98)
          .mat('orange', 0.3)
          .lathe(
            [
              [0.2, 0],
              [0.17, 0.3],
            ],
            7,
          )
          .mat('white', 0.5)
          .lathe(
            [
              [0.17, 0.3],
              [0.14, 0.6],
            ],
            7,
          )
          .mat('orange', 0.3)
          .lathe(
            [
              [0.14, 0.6],
              [0.1, 0.92],
              [0, 0.92],
            ],
            7,
          )
          .pop(),
      S.stand(
        11.5,
        -10,
        80,
        (t) => ({ turn: Math.sin(t * 0.7) * 22 + Math.sin(t * 1.9) * 7 }),
        1.1,
      ),
      { twoSided: true },
    );
    S.spot(
      'launch-range',
      15,
      4,
      2,
      'The dry lake',
      'Eleven designs in, my staged-recovery rocket reached 3,200 feet and came back under its parachute.',
    );

    // ---- The shed, with every version stood outside it ----
    S.put(39, -38, 0, 1.15, (m) => {
      m.mat('wood', 0.7)
        .box(1.7, 0.66, 1)
        .push()
        .at(0, 0.66, 0)
        .turn('y', 90)
        .mat('cyan', -0.5)
        .roof(1.2, 0.42, 1.95)
        .pop();
      m.push().at(0, 0, 0.51).mat('gold', 0, 0.85).box(0.8, 0.5, 0.02).pop();
    });
    for (let i = 0; i < 11; i++) {
      const a = (i * 19 - 95) * RAD,
        r = 10.5;
      S.put(38 - Math.cos(a) * r, -38 + (Math.sin(a) * r) / 0.86, 0, 1, (m) =>
        model(m, 'white', i > 9 ? 'red' : 'blue', 0.62 + i * 0.07, 0.13 + i * 0.006),
      );
    }
    crowd([[33.5, -36, 30]]);
    S.spot(
      'eleven-iterations',
      34,
      -38,
      1.6,
      'The shed',
      'Eleven design iterations, stood in a row from the first to the last.',
    );

    // ---- Albuquerque: the workshop and the museum ----
    S.put(9, 74, 10, 1.1, (m) => {
      adobe(m, 1.6, 0.6, 1.1);
      m.push()
        .at(0.3, 0.66, -0.05)
        .mat('white')
        .cyl(0.44, 0.12, 10)
        .at(0, 0.12, 0)
        .mat('cyan', 0.3, 0.6)
        .dome(0.42, 10)
        .pop();
    });
    for (const [la, lo, h, w, k] of [
      [13, 64.5, -30, 1.1, 0.5],
      [0.5, 68, 20, 1, 0.7],
      [-0.5, 78, -20, 1.1, 0.5],
      [16.5, 80.5, 60, 0.9, 0.75],
      [4, 85, 40, 0.8, 0.45],
    ])
      S.put(la, lo, h, 1.05, (m) => adobe(m, w, k, w * 0.85));
    crowd([
      [4, 72, 10],
      [3.4, 75, 340],
    ]);
    S.spot(
      'summer-2024',
      7,
      74,
      1.5,
      'Albuquerque, summer 2024',
      'An engineer internship: a machining workshop and museum design. The rocket was my own project alongside it.',
    );
    [
      [4, 104, 1.5, 0.9, 'red', 'gold', 1.4, 3],
      [22, 92, 2, 1.3, 'cyan', 'white', 1.2, -2.4],
      [-10, 120, 1.3, 1.1, 'pink', 'gold', 1.3, 2],
    ].forEach(([la, lo, h, r, a, b, k, v]) =>
      S.mover((m) => balloon(m, a, b), S.hover(la, lo, h, r, v, { scale: k, bob: 0.12 })),
    );

    // ---- The team's own field ----
    launches(S, -23, 40, {
      high: 3.8,
      every: 21,
      start: 9,
      drift: [-2.4, 1.4],
      trim: 'blue',
      silk: ['blue', 'gold'],
    });
    S.put(-23, 40, 0, 1, pad);
    for (const [lo, mat] of [
      [34, 'red'],
      [47, 'gold'],
    ])
      S.put(-33, lo, 0, 1, (m) => canopy(m, mat));
    S.put(-27, 28.5, 0, 1, (m) => {
      m.mat('white')
        .box(0.09, 1.25, 0.09)
        .push()
        .at(0.04, 0.72, 0)
        .mat('red', 0.3)
        .sway(0.4)
        .slab(
          [
            [0, 0],
            [0.75, 0.06],
            [0.75, 0.44],
            [0, 0.5],
          ],
          0.03,
        )
        .pop()
        .sway(0);
    });
    crowd(
      [
        [-30, 38.6, 180],
        [-30.4, 41, 170],
        [-29.6, 43, 190],
      ],
      ['red', 'red', 'white'],
    );
    S.spot(
      'american-rocketry-challenge',
      -25,
      40,
      1.8,
      'The team field',
      'I founded and captained our American Rocketry Challenge team, and raised $2,000 from sponsors to fund it.',
    );

    // ---- One that came back ----
    S.put(-8, -92, 30, 1.2, (m) => {
      m.mat('rust', 0.6).box(1.1, 0.62, 0.9, 0.75).push().at(0, 0.5, 0).scale(0.95, 0.5, 0.95);
      chute(m, 'orange', 'white');
      m.pop().push().at(0.85, 0.16, 0.6).turn('y', 40).turn('x', 80);
      model(m, 'white', 'red');
      m.pop();
    });
    crowd([[-14.5, -88, 160]]);
    S.put(-14, -98, 70, 1, pickup);
    S.spot('recovery', -8, -92, 1.6, 'The landing', 'I like rockets that come back.');

    // ---- The tracking station, up on its mesa ----
    S.put(41, 144, 0, 1.1, (m) => {
      m.mat('white')
        .box(1.05, 0.5, 0.75)
        .push()
        .at(-0.1, 0.16, 0.38)
        .mat('gold', 0, 0.85)
        .box(0.5, 0.2, 0.02)
        .pop();
      m.push()
        .at(0.3, 0.5, -0.1)
        .mat('red', 0.2)
        .box(0.1, 0.9, 0.1)
        .at(0, 0.9, 0)
        .mat('red', 0.4, 0.95)
        .ball(0.11, 5)
        .pop();
    });
    S.put(38, 154, 0, 1.1, (m) => m.mat('steel').cyl(0.3, 0.5, 8, 0.16));
    S.mover(
      (m) =>
        m
          .at(0, 0.5, 0)
          .turn('x', 48)
          .mat('white', 0.3)
          .lathe(
            [
              [0, 0],
              [0.5, 0.12],
              [0.82, 0.36],
            ],
            10,
          )
          .mat('steel', -0.8)
          .lathe(
            [
              [0.82, 0.36],
              [0.5, 0.16],
              [0, 0.04],
            ],
            10,
          )
          .mat('iron')
          .beam([0, 0, 0], [0, 0.6, 0], 0.07)
          .at(0, 0.6, 0)
          .mat('red', 0.5, 0.95)
          .ball(0.09, 5),
      S.stand(38, 154, 0, (t) => ({ turn: Math.sin(t * 0.21) * 120 }), 1.1),
    );
    S.spot(
      'altimeter',
      40,
      149,
      1.8,
      'The tracking station',
      '3,200 feet, by the rocket’s own barometric altimeter.',
    );

    // ---- A stone arch, plants, stones, dust, a truck on its way ----
    S.put(-20, 158, 20, 1.7, (m) => {
      const P = [];
      for (let i = 0; i <= 7; i++) {
        const a = (i / 7) * Math.PI;
        P.push([Math.cos(a) * 0.72, Math.sin(a) * 0.86 - 0.08, 0]);
      }
      for (let i = 0; i < 7; i++)
        m.mat('clay', 0.6).beam(P[i], P[i + 1], 0.46 - Math.sin((i / 6) * Math.PI) * 0.14);
    });
    S.scatter({ count: 420, seed: 3, where: (g) => g.kind === 'bank', size: [0.8, 1.1] }, (m, k) =>
      m
        .push()
        .at(0, 0.24, 0)
        .mat('grass', k - 0.4)
        .sway(0.15)
        .ball(0.38, 7, 0.8)
        .pop()
        .sway(0),
    );
    S.scatter(
      {
        count: 190,
        seed: 4,
        where: (g, n, k) => g.kind === 'flat' && k < 0.62,
        size: [0.95, 1.35],
      },
      (m, k) => saguaro(m, k * 1.6),
    );
    S.scatter(
      {
        count: 90,
        seed: 6,
        where: (g, n, k) => (g.kind === 'mesa' && k < 0.5) || g.kind === 'basalt',
        size: [1.6, 2.6],
      },
      (m, k, g) => rock(m, (k * 1.6) % 1, g.kind === 'basalt' ? 'ash' : 'rust'),
    );
    S.mover(
      pickup,
      trail(S, [latLon(30, -24), latLon(24, -18), latLon(16, -14), latLon(9, -20)], 1.6, {
        wait: 7,
      }),
    );
  },
};
