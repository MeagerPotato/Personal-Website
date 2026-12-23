// Home: the Bay and the rest of California, folded into a ball. Everything standing on it is
// something in Allen's life, spread over the whole of it so that there is always one coming round.
import { fbm, ridge } from '../noise.js';
import { latLon, smooth, RAD } from '../math.js';
import { near } from '../scene.js';
import { pine, tree, palm, house, tower, flag, person, boat, dish, rock } from '../models.js';

const at = {
  campus: latLon(24, 14),
  gate: latLon(16, -24),
  city: latLon(5, -13),
  marin: latLon(29, -38),
  bay: latLon(16, -4),
  sierra: latLon(28, 74),
  sierra2: latLon(4, 84),
  valley: latLon(6, 44),
  aero: latLon(-22, 30),
  lab: latLon(44, -6),
  radar: latLon(-14, 118),
  troy: latLon(12, 150),
  aid: latLon(-34, -52),
  pad: latLon(-6, -76),
  wind: latLon(38, 168),
  ice: latLon(78, 0),
};
const land = [
  [at.campus, 26, 0.34],
  [at.marin, 20, 0.34],
  [at.city, 13, 0.36],
  [at.valley, 32, 0.32],
  [at.sierra, 34, 0.34],
  [at.aero, 20, 0.3],
  [at.radar, 26, 0.3],
  [at.troy, 28, 0.32],
  [at.aid, 17, 0.3],
  [at.pad, 18, 0.3],
  [at.wind, 18, 0.26],
  [at.lab, 18, 0.3],
];
const flat = [
  [at.campus, 12, 0.012],
  [at.city, 9, 0.01],
  [at.lab, 9, 0.013],
  [at.aero, 13, 0.01],
  [at.troy, 12, 0.014],
  [at.radar, 9, 0.016],
  [at.aid, 9, 0.01],
  [at.pad, 9, 0.01],
];
const hash = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

export default {
  id: 'home',
  R: 10,
  tilt: 21,
  day: 60,
  precess: 80,
  cloud: 0.29,
  sway: 0.05,
  surface(n, s) {
    let v = fbm(n, 1.7, 3, 4) * 0.66 - 0.13;
    for (const [c, r, a] of land) v += a * near(n, c, r);
    v -= 0.5 * near(n, at.gate, 9) + 0.42 * near(n, at.bay, 11);
    if (v < 0) {
      const d = -v;
      s.mat = d < 0.018 ? 'foam' : d < 0.075 ? 'shoal' : d < 0.2 ? 'sea' : 'deep';
      s.wet = d < 0.018 ? 0.3 : 1;
      return;
    }
    let h = 0.004 + Math.min(v, 0.2) * 0.05;
    const wild = fbm(n, 3.6, 2, 8),
      dry =
        fbm(n, 2.2, 3, 21) +
        0.35 * near(n, at.troy, 50) +
        0.25 * near(n, at.radar, 40) -
        0.2 * near(n, at.campus, 40);
    const mt =
      near(n, at.sierra, 27) +
      near(n, at.sierra2, 25) +
      0.45 * near(n, at.marin, 15) +
      0.4 * near(n, at.wind, 20);
    const peak = mt * ridge(n, 3.4, 3, 2) * 0.115 * smooth(0.01, 0.12, v);
    h += peak;
    let pad = 0;
    for (const [c, r, ph] of flat) {
      const k = smooth(0.1, 0.75, near(n, c, r));
      h += (ph - h) * k;
      pad = Math.max(pad, k);
    }
    s.h = h;
    if (v < 0.02) {
      s.mat = 'sand';
      return;
    }
    if (n[1] > 0.93 - wild * 0.12) {
      s.mat = 'snow';
      s.tone = wild;
      return;
    }
    if (peak > 0.066 + wild * 0.02) {
      s.mat = 'snow';
      return;
    }
    if (peak > 0.038) {
      s.mat = 'rock';
      s.tone = wild * 1.5;
      return;
    }
    s.mat =
      dry > 0.12
        ? 'dune'
        : dry > 0.04
          ? 'sand'
          : wild > 0.07
            ? 'forest'
            : wild > -0.08
              ? 'grass'
              : 'meadow';
    s.tone = wild * 1.8;
    // The valley: fields laid out by hand.
    const f = near(n, at.valley, 26);
    if (f > 0.14 && peak < 0.012) {
      const lat = Math.asin(n[1]) / RAD,
        lon = Math.atan2(n[0], n[2]) / RAD,
        gx = lon / 5.6,
        gy = lat / 4.6 + Math.floor(gx) * 0.37,
        e = Math.min(gx - Math.floor(gx), gy - Math.floor(gy));
      const k = hash(Math.floor(gx), Math.floor(gy));
      s.mat =
        e < 0.12
          ? 'forest'
          : ['meadow', 'grass', 'moss', 'sand', 'grass', 'dune'][Math.floor(k * 6)];
      s.tone = e < 0.12 ? -0.4 : k * 0.8 - 0.4;
    }
    // Streets, and their lights after dark.
    for (const [c, r] of [
      [at.city, 11],
      [at.campus, 13],
      [at.troy, 11],
      [at.aero, 10],
      [at.radar, 7],
    ]) {
      const t = near(n, c, r);
      if (t > 0.12) {
        const g = hash(Math.floor(n[0] * 34), Math.floor(n[1] * 34) + Math.floor(n[2] * 34) * 3);
        if (g < t * 0.36) {
          s.glow = 0.5;
          s.mat = c === at.city ? 'stone' : s.mat;
        }
      }
    }
  },

  build(S) {
    // ---- Berkeley ----
    S.put(24, 14, 0, 1.15, (m) => {
      m.mat('stone', 0.4)
        .box(0.62, 0.14, 0.62)
        .push()
        .at(0, 0.14, 0)
        .mat('white')
        .box(0.36, 1.6, 0.36, 0.94);
      m.at(0, 1.6, 0)
        .mat('stone', 0.6)
        .box(0.42, 0.06, 0.42)
        .at(0, 0.06, 0)
        .mat('white')
        .box(0.34, 0.36, 0.34);
      for (const s of [0, 1, 2, 3])
        m.push()
          .turn('y', s * 90)
          .at(0, 0.05, 0.172)
          .mat('gold', 0, 0.95)
          .box(0.18, 0.24, 0.01)
          .at(0, -0.34, 0)
          .mat('ink')
          .box(0.16, 0.16, 0.01)
          .pop();
      m.at(0, 0.36, 0)
        .mat('stone', 0.6)
        .box(0.42, 0.05, 0.42)
        .at(0, 0.05, 0)
        .mat('white', -0.4)
        .box(0.3, 0.44, 0.3, 0.05)
        .at(0, 0.42, 0)
        .mat('gold', 0.5, 0.95)
        .ball(0.05, 5)
        .pop();
    });
    for (const [la, lo, h, w, d] of [
      [27.5, 11, 20, 1.2, 0.5],
      [27, 18, -15, 0.9, 0.5],
      [20.5, 18, 80, 1.1, 0.45],
      [20, 10.5, 5, 0.8, 0.6],
      [23.5, 20.5, 70, 0.8, 0.4],
    ])
      S.put(la, lo, h, 1, (m) => {
        m.mat('white', -0.3)
          .box(w, 0.36, d)
          .push()
          .at(0, 0.36, 0)
          .turn('y', 90)
          .mat('brick', 0.3)
          .roof(d * 1.1, 0.2, w * 1.05)
          .pop();
        for (let i = 0; i < 4; i++)
          m.push()
            .at((i / 3 - 0.5) * w * 0.75, 0.1, d / 2 + 0.004)
            .mat('gold', 0, 0.75)
            .box(0.08, 0.16, 0.005)
            .pop();
      });
    S.spot('berkeley', 24, 14, 2.6, 'UC Berkeley', 'Aerospace engineering, class of 2030.');
    // ---- The Fisher Lab, and what it studies ----
    S.put(44, -6, 30, 0.85, (m) => {
      m.mat('white')
        .box(1.5, 0.5, 0.8)
        .push()
        .at(-0.35, 0.5, 0)
        .mat('white', -0.6)
        .box(0.8, 0.34, 0.8)
        .pop();
      for (let i = 0; i < 6; i++)
        m.push()
          .at(i * 0.24 - 0.6, 0.16, 0.404)
          .mat(i % 3 ? 'gold' : 'cyan', 0, 0.8)
          .box(0.15, 0.18, 0.01)
          .pop();
      m.push().at(0.42, 0.5, 0).mat('cyan', 0.4, 0.5).dome(0.3, 10).pop();
    });
    S.mover(
      (m) => {
        m.push()
          .turn('x', 90)
          .mat('wood', 0.4)
          .ball(0.16, 8, 1.35)
          .pop()
          .push()
          .at(0, 0.04, 0.24)
          .mat('red', 0.4)
          .ball(0.11, 6)
          .pop();
        for (const s of [-1, 1])
          m.push()
            .at(s * 0.06, 0.1, -0.02)
            .mat('ice', 0.8)
            .face([
              [0, 0, 0.05],
              [s * 0.42, 0.12, -0.1],
              [s * 0.34, 0.08, -0.3],
              [0, 0, -0.12],
            ])
            .face([
              [0, 0, -0.12],
              [s * 0.34, 0.08, -0.3],
              [s * 0.42, 0.12, -0.1],
              [0, 0, 0.05],
            ])
            .pop();
      },
      S.hover(44, -6, 1.5, 0.8, 50),
    );
    S.spot(
      'fisher-lab',
      44,
      -6,
      1.6,
      'Fisher Lab',
      'Student lab assistant: how a fruit fly’s compass finds its bearings again.',
    );
    // ---- The bridge ----
    S.put(
      16,
      -24,
      38,
      0.95,
      (m) => {
        const span = 2.35,
          y = (x) => 0.62 - (x * x) / 20;
        for (let i = -10; i < 10; i++) {
          const a = (i / 10) * span * 1.35,
            b = ((i + 1) / 10) * span * 1.35;
          m.mat('red', 0.2).beam([a, y(a), 0], [b, y(b), 0], 0.13);
        }
        for (const s of [-1, 1]) {
          const x = s * span * 0.62;
          for (const z of [-0.13, 0.13]) m.mat('red').beam([x, -0.4, z], [x, 1.62, z], 0.1);
          for (const h of [0.95, 1.3, 1.6]) m.beam([x, h, -0.16], [x, h, 0.16], 0.09);
          m.push().at(x, 1.7, 0).mat('red', 0.5, 0.95).ball(0.04, 4).pop();
        }
        const cable = (x) => {
          const u = Math.abs(x) / (span * 0.62);
          return u < 1 ? 0.78 + u * u * 0.8 : 1.58 - (u - 1) * 1.32;
        };
        for (const z of [-0.13, 0.13])
          for (let i = -14; i < 14; i++) {
            const a = (i / 14) * span * 1.12,
              b = ((i + 1) / 14) * span * 1.12;
            m.mat('red', 0.6).beam([a, cable(a), z], [b, cable(b), z], 0.035);
            if (i % 2 === 0) m.mat('red', -0.4).beam([a, y(a), z], [a, cable(a), z], 0.018);
          }
      },
      0.02,
    );
    S.spot('golden-gate', 16, -24, 2.1, 'The Golden Gate', 'Home is Berkeley, across the bay.');
    // ---- San Francisco ----
    [
      [2, -11, 0.9, 'slate'],
      [6, -9.5, 0.6, 'stone'],
      [8, -13, 0.8, 'steel'],
      [3, -15.5, 0.65, 'white'],
      [6.5, -16.5, 0.45, 'slate'],
      [0.5, -13.5, 0.5, 'steel'],
      [5.5, -6.5, 0.4, 'white'],
    ].forEach(([la, lo, h, c], i) =>
      S.put(la, lo, 12, 1, (m) => tower(m, 0.36, h, 0.34, c, i / 7)),
    );
    S.put(5, -13, 0, 1, (m) =>
      m
        .mat('white', 0.4)
        .box(0.42, 1.75, 0.42, 0.08)
        .push()
        .at(0, 1.7, 0)
        .mat('red', 0, 0.95)
        .ball(0.06, 4)
        .pop(),
    );
    S.scatter(
      {
        count: 60,
        seed: 8,
        lat: 5,
        lon: -13,
        reach: 9,
        where: (g, n, k) =>
          g.h > 0.004 && k > 0.45 && g.mat !== 'sand' && near(n, at.city, 5.5) === 0,
      },
      (m, k) =>
        house(m, ['pink', 'cyan', 'gold', 'white', 'violet'][Math.floor(k * 50) % 5], 'slate'),
    );
    // ---- Cal Aero ----
    S.put(-22, 30, 25, 1, (m) => {
      m.mat('slate', -0.4).box(4.2, 0.03, 0.62);
      for (let i = -6; i < 7; i++)
        m.push()
          .at(i * 0.3, 0.03, 0)
          .mat('white')
          .box(0.16, 0.01, 0.04)
          .pop();
      for (let i = -7; i < 8; i++)
        for (const z of [-0.36, 0.36])
          m.push()
            .at(i * 0.29, 0, z)
            .mat('gold', 0, 0.8)
            .box(0.05, 0.05, 0.05)
            .pop();
      m.push().at(-0.7, 0, -1.05);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 6,
          b = ((i + 1) * Math.PI) / 6,
          r = 0.55;
        m.mat('orange', i % 2 ? 0.3 : -0.2).face([
          [Math.cos(a) * r, Math.sin(a) * r, 0.6],
          [Math.cos(a) * r, Math.sin(a) * r, -0.6],
          [Math.cos(b) * r, Math.sin(b) * r, -0.6],
          [Math.cos(b) * r, Math.sin(b) * r, 0.6],
        ]);
      }
      m.pop()
        .push()
        .at(0.7, 0, -0.95)
        .mat('white')
        .box(0.3, 0.9, 0.3)
        .at(0, 0.9, 0)
        .mat('cyan', 0, 0.6)
        .box(0.44, 0.2, 0.44)
        .pop();
    });
    S.mover(
      (m) => {
        m.push()
          .turn('x', 90)
          .mat('white')
          .lathe(
            [
              [0, -0.5],
              [0.07, -0.4],
              [0.11, 0.1],
              [0.09, 0.34],
              [0, 0.42],
            ],
            8,
          )
          .pop();
        m.mat('orange').slab(
          [
            [-0.72, 0],
            [0.72, 0],
            [0.72, 0.03],
            [-0.72, 0.03],
          ],
          0.2,
        );
        m.push()
          .at(0, 0.02, -0.42)
          .slab(
            [
              [-0.24, 0],
              [0.24, 0],
              [0.24, 0.025],
              [-0.24, 0.025],
            ],
            0.12,
          )
          .push()
          .turn('y', 90)
          .slab(
            [
              [-0.08, 0],
              [0.08, 0],
              [0.08, 0.2],
              [0, 0.2],
            ],
            0.02,
          )
          .pop()
          .pop();
        m.push().at(0, 0.05, 0.2).mat('cyan', 0.4).box(0.1, 0.09, 0.2).pop();
      },
      S.circle(-22, 30, 20, 1.9, 9, { bank: 14, bob: 0.15 }),
    );
    S.spot(
      'cal-aero',
      -22,
      30,
      1.4,
      'Cal Aero SAE',
      'Avionics: a motor test jig, and a black box for turbulence.',
    );
    // ---- Raytheon ----
    S.put(-14, 118, 0, 1, (m) =>
      m
        .mat('white', -0.3)
        .box(1.3, 0.4, 0.6)
        .push()
        .at(0.4, 0.4, 0)
        .mat('slate')
        .box(0.3, 0.2, 0.3)
        .pop(),
    );
    for (const [la, lo, k, w] of [
      [-11, 113, 1.2, 14],
      [-17, 124, 0.9, -20],
      [-10, 122, 0.8, 26],
    ]) {
      S.put(la, lo, 0, k, (m) => m.mat('steel').cyl(0.16, 0.5, 6, 0.1));
      S.mover(
        (m) => dish(m.at(0, 0.5, 0).mat('iron').box(0.1, 0.12, 0.1).at(0, 0.1, 0.05), 0.52, 48),
        S.stand(la, lo, 0, (t) => ({ turn: t * w }), k),
      );
    }
    S.spot('raytheon', -14, 118, 1.4, 'Raytheon', 'Systems engineering intern, summer 2025.');
    // ---- Troy ----
    S.put(12, 150, -30, 1.25, (m) => {
      m.mat('wood', -0.5).box(1.1, 0.1, 0.56);
      for (const x of [-0.4, 0.4])
        for (const z of [-0.3, 0.3])
          m.push().at(x, 0.02, z).turn('x', 90).mat('wood', 0.6).cyl(0.13, 0.06, 8).pop();
      for (const x of [-0.34, 0.34])
        for (const z of [-0.14, 0.14])
          m.push().at(x, 0.1, z).mat('wood').box(0.12, 0.42, 0.12).pop();
      m.push().at(0, 0.48, 0).mat('wood', 0.3).box(0.98, 0.4, 0.44).pop();
      m.push()
        .at(0.42, 0.7, 0)
        .turn('z', -28)
        .mat('wood', 0.1)
        .box(0.26, 0.62, 0.28, 0.8)
        .at(0.02, 0.56, 0)
        .turn('z', -52)
        .mat('wood', 0.4)
        .box(0.22, 0.44, 0.24, 0.65)
        .pop();
      m.push()
        .at(0.36, 0.86, 0)
        .turn('z', -28)
        .mat('dune')
        .box(0.07, 0.6, 0.1)
        .pop()
        .push()
        .at(-0.54, 0.5, 0)
        .mat('dune')
        .box(0.07, 0.34, 0.1)
        .pop();
      m.push().at(0, 0.6, 0.224).mat('gold', 0, 0.8).box(0.18, 0.18, 0.01).pop();
    });
    for (const [la, lo, h] of [
      [17, 146, 10],
      [8, 157, 80],
      [16, 156, 40],
    ])
      S.put(la, lo, h, 1, (m) => {
        m.mat('stone')
          .box(1.1, 0.34, 0.5)
          .push()
          .at(0, 0.34, 0)
          .mat('gold', -0.2)
          .box(1.16, 0.06, 0.56)
          .pop();
        for (let i = 0; i < 4; i++)
          m.push()
            .at(i * 0.25 - 0.375, 0.1, 0.254)
            .mat('gold', 0, 0.75)
            .box(0.12, 0.13, 0.01)
            .pop();
      });
    S.put(7, 147, 0, 1, (m) => flag(m, 0.9, 'gold'));
    S.spot(
      'troy',
      12,
      150,
      1.9,
      'Troy High School',
      'Rockets, robots and CyberPatriot, for four years.',
    );
    // ---- The preparedness club ----
    for (const [la, lo, k] of [
      [-34, -52, 1.2],
      [-31.5, -47, 0.8],
      [-37, -46, 0.8],
    ])
      S.put(la, lo, 20, k, (m) => {
        m.mat('white')
          .roof(0.9, 0.62, 1.1)
          .push()
          .at(0, 0.2, 0.556)
          .mat('green', 0.3)
          .box(0.26, 0.08, 0.01)
          .at(0, -0.09, 0)
          .box(0.08, 0.26, 0.01)
          .pop();
      });
    for (let i = 0; i < 9; i++)
      S.put(-36 + Math.sin(i * 2.4) * 3.4, -54 + Math.cos(i * 1.7) * 4, i * 50, 1.2, (m) =>
        person(m, ['green', 'orange', 'white'][i % 3], (i * 0.37) % 1),
      );
    S.put(-32.5, -55, 0, 1, (m) => flag(m, 0.9, 'green'));
    S.spot(
      'preparedness',
      -34,
      -52,
      1.3,
      'Troy Preparedness Club',
      'Founder: about 150 students certified, more than 300 families reached.',
    );
    // ---- Launch pad: the rocket you fly leaves from here ----
    S.put(-6, -76, 0, 1, (m) => {
      m.mat('stone', -0.3)
        .cyl(1.05, 0.1, 12)
        .push()
        .at(0, 0.1, 0)
        .mat('slate')
        .cyl(0.62, 0.1, 12)
        .pop();
      m.push().at(0.72, 0.1, 0).mat('red', -0.2).box(0.2, 1.7, 0.2, 0.7).pop();
      for (const h of [0.6, 1.1, 1.5]) m.mat('steel').beam([0.7, h, 0], [0.24, h, 0], 0.06);
      for (let i = 0; i < 8; i++)
        m.push()
          .turn('y', i * 45)
          .at(0, 0.1, 0.92)
          .mat('gold', 0, 0.9)
          .box(0.07, 0.07, 0.07)
          .pop();
    });
    // ---- Wind farm, lighthouse, forests, boats ----
    for (let i = 0; i < 7; i++) {
      const la = 36 + (i % 3) * 5,
        lo = 160 + i * 4.5;
      S.put(la, lo, 0, 1, (m) => m.mat('white').box(0.07, 1.05, 0.07, 0.6));
      S.mover(
        (m) => {
          for (let k = 0; k < 3; k++)
            m.push()
              .at(0, 1.05, 0.07)
              .turn('z', k * 120)
              .mat('white', 0.5)
              .slab(
                [
                  [-0.03, 0],
                  [0.04, 0],
                  [0.012, 0.62],
                ],
                0.015,
              )
              .pop();
          m.at(0, 1.05, 0.02).mat('steel').box(0.1, 0.08, 0.14);
        },
        S.stand(la, lo, 20, () => ({})),
        { rotor: [1.05, 90 + i * 9] },
      );
    }
    S.put(20, -33, 0, 1, (m) => {
      m.mat('white')
        .cyl(0.17, 0.8, 8, 0.12)
        .push()
        .at(0, 0.3, 0)
        .mat('red')
        .cyl(0.155, 0.16, 8, 0.145)
        .pop()
        .push()
        .at(0, 0.8, 0)
        .mat('gold', 0.5, 0.95)
        .cyl(0.1, 0.14, 6)
        .at(0, 0.14, 0)
        .mat('red')
        .cone(0.15, 0.14, 6)
        .pop();
    });
    const wood = (g) => g.mat === 'forest' && g.h > 0;
    S.scatter({ count: 2600, seed: 2, where: wood, size: [0.7, 1.25] }, (m, k) => pine(m, k));
    S.scatter(
      {
        count: 150,
        seed: 14,
        lat: 29,
        lon: -38,
        reach: 13,
        where: (g) => g.h > 0.005 && g.mat !== 'sand' && g.mat !== 'rock',
        size: [0.9, 1.6],
      },
      (m, k) => pine(m, k),
    );
    S.scatter(
      {
        count: 900,
        seed: 3,
        where: (g, n, k) => (g.mat === 'grass' || g.mat === 'meadow') && !g.glow && k < 0.5,
        size: [0.8, 1.2],
      },
      (m, k) => tree(m, k * 2),
    );
    S.scatter(
      {
        count: 260,
        seed: 4,
        where: (g, n, k) => g.mat === 'sand' && Math.abs(n[1]) < 0.5 && k < 0.4,
      },
      (m, k) => palm(m, k),
    );
    S.scatter(
      {
        count: 120,
        seed: 6,
        where: (g, n, k) => (g.mat === 'rock' || g.mat === 'dune') && k < 0.6,
      },
      (m, k) => rock(m, k, k > 0.3 ? 'rock' : 'clay'),
    );
    S.scatter({ count: 1400, seed: 7, where: (g, n, k) => g.glow > 0 && k < 0.8 }, (m, k) =>
      house(m, k > 0.4 ? 'white' : 'stone', k > 0.5 ? 'brick' : 'slate'),
    );
    [
      [14, -10, 30, 'white', 1.6],
      [21, -4, 200, 'orange', -1.2],
      [-2, -30, 80, 'white', 1.4],
      [-20, 74, 300, 'gold', 1.1],
      [-50, 10, 120, 'white', -1.4],
      [30, 118, 10, 'red', 1.2],
    ].forEach(([la, lo, h, c]) =>
      S.mover(
        (m) => boat(m.scale(1.15), c),
        S.stand(la, lo, h, (t) => ({
          lift: Math.sin(t * 1.3 + lo) * 0.03,
          turn: Math.sin(t * 0.13 + la) * 25,
        })),
      ),
    );
  },
};
