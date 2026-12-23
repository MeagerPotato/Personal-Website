// The resume, as a station: a ring you can walk all the way round, five districts for its five
// sections, turning about a neat stack of paper.
import { compose, len, RAD } from '../math.js';
import { dish, rocket } from '../models.js';

/** A landmark at a point in the station's own space (for worlds with size: 1). */
export const mark = (S, id, p, title, text) =>
  S.spot(
    id,
    Math.asin(p[1] / len(p)) / RAD,
    Math.atan2(p[0], p[2]) / RAD,
    len(p) - S.R,
    title,
    text,
  );
/** Turned by a degrees round the axis, at a point, as big as `scale`. */
export const turned = (a, p = [0, 0, 0], scale = 1) => {
  const c = Math.cos(a * RAD),
    s = Math.sin(a * RAD);
  return compose(
    p,
    [
      [c, 0, -s],
      [0, 1, 0],
      [s, 0, c],
    ],
    scale,
  );
};
/** A box with an underside, for things in space, which are seen from below as well. */
export const crate = (m, w, h, d) =>
  m.box(w, h, d).face([
    [-w / 2, 0, -d / 2],
    [w / 2, 0, -d / 2],
    [w / 2, 0, d / 2],
    [-w / 2, 0, d / 2],
  ]);
/** The same number, 0 to 1, for the same two, every time. */
export const hash2 = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** On for `on` of every `every` seconds. */
export const blink =
  (p, every, on, from = 0) =>
  (t) =>
    turned(0, p, (t + from) % every < on ? 1 : 0.001);

const DAY = 96,
  RING = 3.55;
const SECTIONS = [
  [
    'resume-education',
    'Education',
    'Aerospace engineering at UC Berkeley, expected May 2030.',
    'cyan',
  ],
  [
    'resume-experience',
    'Experience',
    'From an Air Force research lab to a fruit fly’s sense of direction.',
    'orange',
  ],
  [
    'resume-leadership',
    'Leadership',
    'CyberPatriot, robotics, rockets and a preparedness club.',
    'red',
  ],
  [
    'resume-skills',
    'Skills',
    'C++ and Python, SolidWorks and Fusion, a lathe and a mill.',
    'green',
  ],
  [
    'resume-awards',
    'Awards',
    'Two national finals at CyberPatriot, and 5th of more than 1,000 at a hackathon.',
    'gold',
  ],
];

export default {
  id: 'resume',
  station: true,
  R: 4.5,
  size: 1,
  space: 'home',
  tilt: 11,
  day: DAY,
  precess: 110,
  turned: 20,
  air: 0,
  build(S) {
    const m = S.mesh;
    // ---- The ring: 40 bays, 8 to a district ----
    const hull = [
      [3.2, -0.3],
      [3.8, -0.3],
      [3.98, -0.12],
      [3.98, 0.14],
      [3.8, 0.32],
      [3.24, 0.32],
      [3.1, 0.16],
      [3.1, -0.14],
      [3.2, -0.3],
    ];
    for (let i = 0; i < 40; i++) {
      const sec = SECTIONS[Math.floor(i / 8)],
        bay = i % 8,
        joint = bay === 0;
      m.push().turn('y', i * 9);
      m.mat(joint ? 'iron' : 'white', joint ? 0 : bay % 2 ? -0.1 : -0.7);
      const prof = joint ? hull.map(([r, y]) => [3.55 + (r - 3.55) * 0.86, y * 0.86]) : hull;
      m.lathe(prof, 1, false, -4.5, 9);
      if (!joint) {
        // Windows outside, a strip of colour on the roof, and light on the promenade within.
        m.push()
          .at(0, 0, 3.985)
          .mat('gold', 0.2, bay === 3 ? 0 : 0.95)
          .box(0.36, 0.15, 0.012)
          .pop();
        m.push().at(0, 0.325, 3.52).mat(sec[3], -0.2).box(0.57, 0.014, 0.24).pop();
        m.push().at(0, -0.06, 3.09).mat('gold', -0.4, 0.95).box(0.28, 0.13, 0.012).pop();
      } else m.push().at(0, 0.3, RING).mat('red', 0.4, 0.95).box(0.12, 0.12, 0.12).pop();
      m.pop();
    }
    // Something to know each district by.
    const roof = (k, fn) => {
      m.push()
        .turn('y', (k * 8 + 4) * 9)
        .at(0, 0.32, RING)
        .scale(1.45);
      fn();
      m.pop();
    };
    roof(0, () => {
      m.mat('white')
        .box(0.17, 0.62, 0.17, 0.94)
        .at(0, 0.62, 0)
        .mat('stone', 0.6)
        .box(0.21, 0.04, 0.21)
        .at(0, 0.04, 0)
        .mat('gold', 0.2, 0.95)
        .box(0.11, 0.1, 0.11)
        .at(0, 0.1, 0)
        .mat('white')
        .cone(0.12, 0.17, 4);
    });
    roof(1, () => {
      m.mat('orange', -0.6)
        .beam([-0.34, 0, 0], [-0.34, 0.5, 0], 0.06)
        .beam([0.34, 0, 0], [0.34, 0.5, 0], 0.06)
        .beam([-0.42, 0.5, 0], [0.42, 0.5, 0], 0.07);
      m.push()
        .at(0, 0.05, 0)
        .turn('z', 90)
        .turn('y', 90)
        .mat('steel')
        .lathe(
          [
            [0.08, -0.16],
            [0.12, 0],
            [0.08, 0.16],
            [0, 0.18],
          ],
          6,
        )
        .pop();
    });
    roof(2, () => {
      for (const [x, h, c] of [
        [-0.24, 0.42, 'white'],
        [0, 0.62, 'red'],
        [0.24, 0.42, 'white'],
      ])
        m.push()
          .at(x, 0, 0)
          .mat('steel')
          .box(0.03, h, 0.03)
          .at(0.015, h - 0.17, 0)
          .mat(c, -0.2)
          .slab(
            [
              [0, 0],
              [0.19, 0.02],
              [0.19, 0.14],
              [0, 0.16],
            ],
            0.02,
          )
          .pop();
    });
    roof(3, () => {
      m.mat('green', -1)
        .dome(0.27, 9, 0.9)
        .mat('cyan', 0.4, 0.95)
        .push()
        .at(0, 0.02, 0.255)
        .box(0.2, 0.05, 0.02)
        .pop();
    });
    roof(4, () => {
      m.mat('ink', 1)
        .cyl(0.13, 0.07, 6)
        .at(0, 0.07, 0)
        .mat('gold', 0.2)
        .lathe(
          [
            [0.05, 0],
            [0.03, 0.1],
            [0.12, 0.2],
            [0.14, 0.34],
          ],
          7,
        )
        .lathe(
          [
            [0.14, 0.34],
            [0.03, 0.18],
          ],
          7,
        );
    });
    // ---- Spokes, and the shaft they meet at ----
    for (let i = 0; i < 5; i++) {
      m.push()
        .turn('y', i * 72)
        .mat('steel', -0.6)
        .beam([0, 0, 0.42], [0, 0, 3.14], 0.2);
      for (let k = 0; k < 3; k++)
        m.push()
          .at(0, 0.1, 1 + k * 0.75)
          .mat('gold', 0, 0.95)
          .box(0.1, 0.012, 0.34)
          .pop();
      m.pop();
    }
    m.push()
      .at(0, -0.24, 0)
      .mat('white', -0.6)
      .cyl(0.52, 0.48, 10)
      .at(0, 0.17, 0)
      .mat('gold', 0, 0.95)
      .cyl(0.53, 0.08, 10)
      .pop();

    // ---- The hub keeps still while the ring goes round it: paper above, sunlight below ----
    const still = (t) => turned((-t / DAY) * 360);
    S.mover((h) => {
      h.mat('iron').push().at(0, 0.2, 0).cyl(0.16, 0.5, 6).pop();
      for (let i = 0; i < 4; i++)
        crate(
          h
            .push()
            .at(0, 0.6 + i * 0.13, 0)
            .turn('y', [5, -4, 3, 0][i])
            .mat(i % 2 ? 'white' : 'stone', i % 2 ? 0.4 : -0.2),
          1.6,
          0.13,
          2.1,
        ).pop();
      h.push().at(0, 1.122, 0);
      // What is written on the top sheet, as far as anyone can read it from here.
      const line = (x, z, w, d, c, tone = 0) =>
        h
          .push()
          .at(x + w / 2 - 0.62, 0, z)
          .mat(c, tone)
          .box(w, 0.008, d)
          .pop();
      line(0, -0.78, 0.8, 0.22, 'ink');
      for (const [z, w] of [
        [-0.42, 1.24],
        [0.14, 1.05],
        [0.7, 1.24],
      ]) {
        line(0, z, 0.5, 0.12, 'blue');
        line(0, z + 0.22, w, 0.09, 'steel', -0.4);
      }
      h.pop();
      // The mast below, with the wings.
      h.mat('steel')
        .push()
        .at(0, -1.5, 0)
        .cyl(0.09, 1.3, 6)
        .pop()
        .push()
        .at(0, -1.72, 0)
        .mat('white', -0.4)
        .cyl(0.26, 0.42, 8)
        .pop();
      h.mat('steel').beam([-3.3, -1.5, 0], [3.3, -1.5, 0], 0.13);
      for (const s of [-1, 1])
        for (let i = 0; i < 4; i++)
          crate(
            h
              .push()
              .at(s * (0.86 + i * 0.68), -1.5, 0)
              .turn('x', 28)
              .mat('steel', -0.6),
            0.66,
            0.05,
            1.6,
          )
            .at(0, 0.05, 0)
            .mat('blue', i % 2 ? -0.5 : 0)
            .box(0.56, 0.02, 1.5)
            .at(0, 0.02, 0)
            .mat('cyan', -0.6)
            .box(0.56, 0.02, 0.08)
            .pop();
      h.push().at(0, -1.95, 0).turn('x', 180);
      h.scale(1.5);
      dish(h, 0.42, 26);
      h.pop();
    }, still);
    // ---- Coming and going ----
    m.push().at(0, 0, -4.32).turn('x', 90).at(0, -0.5, 0).scale(0.72);
    rocket(m, 'white', 'red');
    m.pop().mat('iron').beam([0, 0, -3.95], [0, 0, -4.2], 0.2);
    S.mover(
      (c) => {
        crate(c.scale(1.7).mat('gold', -0.2), 0.16, 0.13, 0.3)
          .push()
          .at(0, 0.04, 0.155)
          .mat('cyan', 0.4, 0.95)
          .box(0.11, 0.06, 0.01)
          .pop()
          .push()
          .at(0, 0.04, -0.16)
          .mat('orange', 0.6, 0.95)
          .box(0.08, 0.05, 0.03)
          .pop();
      },
      (t) => {
        const a = t * 11,
          r = 2.05 + 0.25 * Math.sin(t * 0.31);
        return turned(a + 90, [
          Math.sin(a * RAD) * r,
          0.55 + 0.35 * Math.sin(t * 0.23),
          Math.cos(a * RAD) * r,
        ]);
      },
    );
    S.mover(
      (c) =>
        crate(c.scale(1.7).mat('white'), 0.1, 0.13, 0.08)
          .at(0, 0.13, 0)
          .mat('gold', 0.4)
          .box(0.08, 0.08, 0.08)
          .at(0, -0.05, -0.06)
          .mat('steel')
          .box(0.09, 0.12, 0.05),
      (t) => turned(t * 9, [1.3 + 0.12 * Math.sin(t * 0.4), 1.5 + 0.1 * Math.sin(t * 0.7), 0.7]),
    );
    S.mover((c) => crate(c.mat('red', 0.4, 0.95), 0.14, 0.14, 0.14), blink([0, -2.4, 0], 2.4, 0.5));

    SECTIONS.forEach(([id, title, text], k) => {
      const a = (k * 8 + 4) * 9 * RAD;
      mark(S, id, [Math.sin(a) * RING, 1, Math.cos(a) * RING], title, text);
    });
  },
};
