// FishAI: the deep sea, all the way round. What looks like air here is water: kelp stands in it, small
// lights drift through it, and the plankton on the floor has settled into something like a network.
import { fbm, rng } from '../noise.js';
import { latLon, smooth, dot, norm, cross, RAD } from '../math.js';
import { near } from '../scene.js';
import { round, fish, school } from './canadian-fish-demo.js';

const at = {
  lair: latLon(8, 10),
  lab: latLon(-24, 92),
  lilies: latLon(34, 62),
  bass: latLon(44, -62),
  temple: latLon(-12, -112),
  papers: latLon(34, 160),
  jelly: latLon(-44, -26),
};
// Rock standing off the floor: [where, reach, height].
const REEF = [
  [latLon(20, -86), 27, 1.1],
  [latLon(66, 120), 26, 1],
  [latLon(-54, 138), 30, 1.1],
  [latLon(0, 134), 18, 0.8],
  [latLon(-60, 40), 22, 0.9],
];
const LEVEL = [
  [at.lab, 15],
  [at.temple, 15],
  [at.papers, 14],
  [at.lair, 26],
  [at.lilies, 14],
];
// Forests of kelp: [lat, lon, reach, how many].
const FORESTS = [
  [-14, 50, 13, 15],
  [32, -28, 14, 17],
  [6, -146, 15, 17],
  [-46, 98, 13, 14],
  [64, 40, 13, 13],
  [-20, -66, 12, 12],
];

const BEDS = FORESTS.map(([lat, lon, r]) => [latLon(lat, lon), r + 5]);

// ---- the network: points spread evenly but not neatly, each tied to its nearest three ----
const NET = (() => {
  const r = rng(12),
    count = 30,
    pts = [];
  for (let i = 0; i < count; i++) {
    const y = 1 - ((i + 0.5) * 2) / count,
      a = i * 2.39996,
      c = Math.sqrt(1 - y * y),
      j = () => (r() - 0.5) * 0.26;
    pts.push({
      p: norm([c * Math.sin(a) + j(), y + j(), c * Math.cos(a) + j()]),
      size: 1.5 + r() * r() * 1.5,
      ties: [],
    });
  }
  pts.forEach((a, i) => {
    const by = pts
      .map((b, j) => [dot(a.p, b.p), j])
      .filter(([, j]) => j !== i)
      .sort((x, y) => y[0] - x[0])
      .slice(0, 3);
    for (const [, j] of by)
      if (!pts[j].ties.some((t) => t.to === i) && !a.ties.some((t) => t.to === j)) {
        const m = norm(cross(a.p, pts[j].p)),
          tie = (to) => ({ to, m, from: cross(m, a.p), until: cross(pts[j].p, m) });
        a.ties.push(tie(j));
        pts[j].ties.push(tie(i));
      }
  });
  return pts;
})();
const REACH = Math.cos(30 * RAD);

/** Skin over a row of cross-sections [z, half width, top, bottom], tail first. */
const loft = (m, rows, sides = 8) => {
  const P = ([z, w, t, b], i) => {
    const a = ((i + 0.5) / sides) * 2 * Math.PI;
    return [Math.sin(a) * w, (t + b) / 2 + Math.cos(a) * ((t - b) / 2), z];
  };
  for (let j = 0; j < rows.length - 1; j++)
    for (let i = 0; i < sides; i++)
      m.face([P(rows[j], i + 1), P(rows[j], i), P(rows[j + 1], i), P(rows[j + 1], i + 1)]);
  const end = rows[rows.length - 1];
  return m.face(Array.from({ length: sides }, (_, i) => P(end, sides - i)));
};
/** Two faces back to back, for fins and leaves. */
const leaf = (m, pts) => m.face(pts).face([...pts].reverse());

const angler = (m) => {
  // Body, and the dark inside of the mouth.
  m.mat('ash', 1.2);
  loft(m, [
    [-2, 0.1, 0.2, -0.1],
    [-1.5, 0.3, 0.45, -0.3],
    [-0.8, 0.74, 0.88, -0.72],
    [0, 1.02, 1.14, -1],
    [0.62, 1.02, 1.06, -1.06],
  ]);
  m.mat('ink', -1.5);
  loft(m, [
    [0.4, 0.9, 0.9, -0.9],
    [0.68, 0.86, 0.7, -0.86],
  ]);
  m.mat('ash', 1.5);
  loft(m, [
    [0.5, 1.0, 1.05, 0.3],
    [0.85, 0.84, 0.9, 0.36],
    [1.12, 0.5, 0.7, 0.44],
  ]);
  m.mat('ash', 0.6);
  loft(m, [
    [0.45, 1.0, -0.42, -1.05],
    [1.15, 1.02, -0.36, -0.98],
    [1.6, 0.8, -0.28, -0.82],
    [1.85, 0.45, -0.24, -0.6],
  ]);
  m.mat('rust', -0.8);
  leaf(m, [
    [-0.5, -0.33, 0.7],
    [0.5, -0.33, 0.7],
    [0.4, -0.26, 1.45],
    [-0.4, -0.26, 1.45],
  ]);
  // Teeth: long ones below, shorter above.
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.3;
    m.mat('white', 0.5)
      .push()
      .at(Math.sin(a) * 0.9, -0.34, 0.86 + Math.cos(a) * 0.92)
      .turn('x', 14 * Math.cos(a))
      .cone(0.095, 0.4 + (i % 2 ? 0.2 : 0), 4)
      .pop();
    if (Math.abs(i) < 5)
      m.push()
        .at(Math.sin(a + 0.1) * 0.66, 0.44, 0.5 + Math.cos(a) * 0.58)
        .turn('x', 180)
        .cone(0.07, 0.3 + (i % 2 ? 0 : 0.14), 4)
        .pop();
  }
  for (const s of [-1, 1]) {
    m.push()
      .at(s * 0.74, 0.68, 0.74)
      .mat('ink')
      .ball(0.2, 6)
      .at(s * 0.06, 0.03, 0.07)
      .mat('ice', 0.6, 0.95)
      .ball(0.12, 5)
      .pop();
    m.mat('violet', -1.4);
    const root = [s * 0.86, -0.1, -0.25];
    [
      [1.55, 0.28, 0.1],
      [1.9, 0.2, -0.3],
      [1.95, 0.12, -0.75],
      [1.7, 0.05, -1.1],
      [1.3, 0, -1.2],
    ].forEach((q, i, all) => {
      m.mat('violet', i % 2 ? -1.6 : -0.9);
      if (i)
        leaf(m, [
          root,
          [s * all[i - 1][0], all[i - 1][1], all[i - 1][2]],
          [s * (q[0] + all[i - 1][0]) * 0.46, 0.1, (q[2] + all[i - 1][2]) * 0.48],
          [s * q[0], q[1], q[2]],
        ]);
    });
    // Lights along its side.
    for (let i = 0; i < 6; i++) {
      const z = 0.35 - i * 0.36,
        w = [1.03, 0.98, 0.9, 0.72, 0.5, 0.36][i];
      m.push()
        .at(s * w * 0.93, 0.3 + (i % 2) * 0.05, z)
        .mat('cyan', 0, 0.95)
        .box(0.085, 0.085, 0.085)
        .pop();
    }
  }
  // Spines down the back, with skin between them.
  const back = [
    [0.1, 1.1, 1.5],
    [-0.35, 1.02, 1.62],
    [-0.8, 0.82, 1.4],
    [-1.25, 0.56, 1.0],
  ];
  back.forEach(([z, y, t], i) => {
    m.mat('ash', 1.2).beam([0, y - 0.1, z], [0, t, z - 0.22], 0.06);
    if (i) {
      const [Z, Y, T] = back[i - 1];
      m.mat('violet', -1.2);
      leaf(m, [
        [0, Y - 0.05, Z],
        [0, T - 0.12, Z - 0.2],
        [0, t - 0.16, z - 0.18],
        [0, y - 0.05, z],
      ]);
    }
  });
  // The rod.
  const rod = [
    [0, 1.0, 0.45],
    [0, 1.72, 0.75],
    [0, 2.12, 1.35],
    [0, 2.1, 2.0],
    [0, 1.78, 2.42],
  ];
  rod.slice(1).forEach((q, i) => m.mat('ash', 1).beam(rod[i], q, 0.09 - i * 0.012));
};
const LURE = [0, 1.5, 2.5],
  POOL = latLon(5, 12);

/** A ribbon of kelp: each joint bends further than the one below. */
const kelp = (m, k, tall) => {
  const joints = 4,
    wide = 0.26,
    mat = k > 0.5 ? 'green' : 'forest',
    X = (j) => Math.sin(j * 1.2 + k * 6) * 0.16 * (j > 0),
    W = (j) => (j === joints ? 0.02 : wide * (1 - (j / joints) * 0.45));
  for (let j = 0; j < joints; j++) {
    const from = m.v.length,
      y0 = (j / joints) * tall,
      y1 = ((j + 1) / joints) * tall;
    m.mat(mat, -1.1 + j * 0.5);
    leaf(m, [
      [X(j) - W(j), y0, 0],
      [X(j) + W(j), y0, 0],
      [X(j + 1) + W(j + 1), y1, 0],
      [X(j + 1) - W(j + 1), y1, 0],
    ]);
    for (let q = 0; q < 8; q++)
      m.v[from + q * 10 + 9] =
        230 * ((q < 4 ? q > 1 : q < 2) ? (j + 1) / joints : j / joints) ** 1.5;
  }
};

export default {
  id: 'fishai',
  space: 'software',
  R: 5.5,
  tilt: 14,
  day: 75,
  precess: 85,
  cloud: 0,
  air: 0.95,
  amb: 1.4,
  lamp: 'cyan',
  sway: 0.16,
  size: 0.36,
  surface(n, s) {
    const slow = fbm(n, 1.5, 2, 4);
    let rock = 0,
      level = 0;
    for (const [c, r, k] of REEF) if (dot(n, c) > 0.86) rock += near(n, c, r) * k;
    for (const [c, r] of LEVEL)
      if (dot(n, c) > 0.88) level = Math.max(level, smooth(0.1, 0.5, near(n, c, r)));
    // The floor: broad banks of silt, and the troughs between them.
    const bank = fbm(n, 3.1, 2, 11);
    s.mat = slow + bank * 0.4 > 0.12 ? 'sea' : 'deep';
    s.tone = s.mat === 'sea' ? -1.3 : slow > -0.16 ? -0.4 : -1.4;
    s.h = (slow + bank * 0.5) * 0.03 * (1 - level);
    if (rock > 0.1) {
      const up =
        smooth(0.15, 0.75, rock + slow * 0.5) * smooth(-0.35, 0.3, fbm(n, 2.6, 2, 7)) * (1 - level);
      s.h += up * 0.085;
      if (up > 0.3) {
        s.mat = 'slate';
        s.tone = up > 0.62 ? 0.4 : -0.8;
      }
    }
    for (const [c, r] of BEDS)
      if (dot(n, c) > 0.9) {
        // Where the kelp has taken hold: a ragged bed, thicker in the middle.
        const k = near(n, c, r) + slow * 0.5 + bank * 1.1;
        if (k > 0.42) {
          s.mat = k > 0.78 ? 'forest' : 'green';
          s.tone = k > 0.78 ? -0.2 : -1.5;
        }
      }
    // ---- the light the lure throws on the floor ----
    const pool = Math.acos(Math.min(1, dot(n, POOL))) / RAD + slow * 4;
    if (pool < 21) {
      s.mat = pool < 8 ? 'shoal' : pool < 14 ? 'sea' : 'deep';
      s.tone = pool < 14 ? 0 : -0.6;
      s.glow = 1;
    }
    if (pool < 14) return;
    // ---- plankton ----
    const w = norm([n[0] + slow * 0.05, n[1] - slow * 0.06, n[2] + slow * 0.04]);
    let node = 9,
      tie = 9;
    for (const p of NET) {
      const d = dot(w, p.p);
      if (d < REACH) continue;
      node = Math.min(node, Math.acos(Math.min(1, d)) / RAD / p.size);
      for (const t of p.ties)
        if (dot(w, t.from) > 0 && dot(w, t.until) > 0)
          tie = Math.min(tie, Math.abs(dot(w, t.m)) / RAD);
    }
    // By day a pale vein in the floor; it only glows where it is dark.
    if (node < 1 || tie < 0.5) {
      s.mat = 'shoal';
      s.tone = node < 1 ? 0.6 : -0.6;
      s.glow = 0.5;
    }
  },
  build(S) {
    // ---- The angler, hanging over its lair ----
    const body = S.stand(
        10,
        8,
        -38,
        (t) => ({ lift: 1 + Math.sin(t * 0.6) * 0.05, turn: Math.sin(t * 0.23) * 16 }),
        1.3,
      ),
      hang = S.part(body, (t) => ({
        turn: { x: -40, y: Math.sin(t * 1.5) * 3, z: Math.sin(t * 0.7) * 4 },
      }));
    S.mover(angler, hang);
    S.mover(
      (m) => {
        m.mat('ash', 0.2);
        loft(
          m,
          [
            [-0.55, 0.05, 0.12, -0.1],
            [0.1, 0.12, 0.2, -0.1],
          ],
          6,
        );
        m.mat('violet', -1);
        leaf(m, [
          [0, 0.1, -0.2],
          [0, 0.95, -1.05],
          [0, 0.4, -0.85],
          [0, 0.05, -1.15],
          [0, -0.3, -0.85],
          [0, -0.7, -1],
          [0, 0, -0.2],
        ]);
      },
      S.part(hang, (t) => ({ at: [0, 0, -1.95], turn: { y: Math.sin(t * 1.5 - 1) * 24 } })),
    );
    S.mover(
      (m) => m.mat('gold', 0.4, 0.95).ball(0.4, 8),
      S.part(hang, (t) => ({
        at: [0, LURE[1] + Math.sin(t * 1.1) * 0.05, LURE[2]],
        scale: 1 + Math.sin(t * 2.3) * 0.07,
      })),
    );
    // Small fish that should know better.
    S.mover(
      (m) => school(m, 5, 4, 0.6, (q, r) => fish(q, 'white', r - 0.5, 0.5)),
      S.part(body, (t) => ({
        at: [Math.sin(t * 0.8) * 1.1, 1.5 + Math.sin(t * 1.3) * 0.2, 3.4 + Math.cos(t * 0.8) * 0.8],
        turn: { y: t * 45.8 + 90 },
      })),
    );
    S.spot(
      'fishai',
      10,
      8,
      3.4,
      'FishAI',
      'Bots for Canadian Fish, a card game of hidden information, and the lab that measures them.',
    );

    // ---- The lab ----
    S.put(-24, 92, 20, 1.25, (m) => {
      const pod = (x, z, r, k) => {
        m.push()
          .at(x, 0, z)
          .mat('steel')
          .cyl(r * 1.1, 0.3, 12)
          .at(0, 0.3, 0)
          .mat('ice', -0.4)
          .dome(r * 0.96, 10, 0.85);
        for (let i = 0; i < k; i++)
          m.push()
            .turn('y', (i * 360) / k + 30)
            .at(0, -0.2, r * 1.06 + 0.02)
            .mat('gold', 0, 0.95)
            .box(0.24, 0.14, 0.02)
            .pop();
        m.pop();
      };
      pod(0, 0, 0.9, 5);
      pod(1.6, 0.4, 0.55, 3);
      pod(-1.15, 1.05, 0.55, 3);
      m.mat('steel', -0.6)
        .beam([0.7, 0.16, 0.2], [1.2, 0.16, 0.3], 0.26)
        .beam([-0.55, 0.16, 0.5], [-0.85, 0.16, 0.8], 0.26);
      m.mat('steel')
        .beam([0, 1, 0], [0, 1.6, 0], 0.1)
        .push()
        .at(0, 1.6, 0)
        .mat('red', 0.4, 0.95)
        .ball(0.12, 6)
        .pop();
    });
    S.mover(
      (m) => {
        m.push()
          .turn('x', 90)
          .mat('gold')
          .ball(0.34, 8, 1.3)
          .pop()
          .push()
          .at(0, 0.03, 0.36)
          .mat('ice', 0.6, 0.95)
          .ball(0.18, 6)
          .pop()
          .push()
          .at(0, 0, -0.5)
          .mat('iron')
          .box(0.44, 0.1, 0.12)
          .pop()
          .push()
          .at(0, 0.3, 0)
          .mat('gold', -1)
          .box(0.18, 0.18, 0.24)
          .pop();
      },
      S.hover(-24, 92, 0.85, 1.3, 20, { bob: 0.05, scale: 1.1 }),
    );
    S.spot(
      'what-the-lab-found',
      -24,
      92,
      1.6,
      'The lab',
      'Monet v1.0 won 58.38% of 14,400 games against SESTINA, a third-party bot. The test was registered before the games were played.',
    );

    // ---- Three lines of bots: Bass in ice, Monet’s lilies, a temple for ATHENA ----
    S.put(44, -62, 35, 1.35, (m) => {
      m.push().at(0, 0.86, 0).turn('y', 90).turn('x', -8).mat('green', 0.2);
      loft(m, [
        [-1.25, 0.08, 0.16, -0.14],
        [-0.7, 0.24, 0.32, -0.24],
        [0.2, 0.36, 0.46, -0.4],
        [0.9, 0.28, 0.32, -0.3],
        [1.25, 0.1, 0.1, -0.14],
      ]);
      m.mat('green', 1);
      leaf(m, [
        [0, 0, -1.1],
        [0, 0.55, -1.65],
        [0, 0, -1.45],
        [0, -0.5, -1.65],
      ]);
      leaf(m, [
        [0, 0.4, 0.4],
        [0, 0.4, -0.5],
        [0, 0.88, -0.4],
      ]);
      for (const x of [0.25, -0.25])
        m.push().at(x, 0.1, 0.92).mat('white', 0, 0.95).ball(0.09, 5).pop();
      m.pop()
        .mat('ice')
        .box(1.5, 0.92, 1.1, 0.86)
        .push()
        .at(-0.8, 0, 0.35)
        .turn('y', 30)
        .mat('ice', 0.6)
        .box(0.8, 0.5, 0.7, 0.6)
        .pop();
    });
    S.spot(
      'bass',
      44,
      -62,
      1.7,
      'Bass, on ice',
      'The first line of bots is frozen at v2.0: nine play styles over one shared inference engine.',
    );
    for (const [i, [x, y, r]] of [
      [0, 0, 1],
      [7, 3, 0.8],
      [-6, 5, 0.85],
      [3, -7.5, 0.9],
      [-5.5, -5, 0.7],
      [1, 8.5, 0.65],
    ].entries())
      S.put(34 + y, 62 + x / 0.83, i * 67, r * 1.5, (m) => {
        const h = 0.3 + (i % 3) * 0.16;
        m.mat('forest', -1)
          .beam([0, 0, 0], [0, h, 0], 0.09)
          .at(0, h, 0)
          .mat('green', i % 2 ? -1.6 : -0.9)
          .lathe(
            [
              [0, -0.03],
              [0.62, 0.02],
              [0.62, 0.1],
              [0, 0.07],
            ],
            10,
            false,
            0,
            318,
          );
        if (i % 2) return;
        m.at(0, 0.08, 0);
        for (let q = 0; q < 6; q++) {
          m.push()
            .turn('y', q * 60)
            .mat('white', q % 2 ? 0 : -0.8);
          leaf(m, [
            [0, 0.02, 0.02],
            [0.17, 0.12, 0.24],
            [0, 0.26, 0.44],
            [-0.17, 0.12, 0.24],
          ]);
          m.pop();
        }
        m.at(0, 0.06, 0).mat('gold', 0.4, 0.95).box(0.17, 0.2, 0.17);
      });
    S.spot(
      'the-bots',
      34,
      62,
      1.4,
      'Monet’s water lilies',
      'Monet is the current line. It copies a stronger bot’s choice, and a second network, trained on what wins, can overrule it.',
    );
    S.put(-12, -112, 0, 1.25, (m) => {
      m.mat('stone', -1)
        .box(2.5, 0.14, 1.7)
        .at(0, 0.14, 0)
        .mat('stone', -0.4)
        .box(2.2, 0.12, 1.4)
        .at(0, 0.12, 0);
      for (const [x, z, h] of [
        [-0.86, 0.5, 1],
        [-0.1, 0.5, 1],
        [0.76, 0.5, 0.5],
        [-0.86, -0.5, 1],
        [-0.1, -0.5, 1],
        [0.76, -0.5, 0.25],
      ])
        m.push().at(x, 0, z).mat('stone', 0.2).cyl(0.19, h, 7, 0.16).pop();
      m.push()
        .at(-0.48, 1, 0)
        .mat('stone', -0.4)
        .box(1.25, 0.16, 1.4)
        .at(0, 0.16, 0)
        .mat('stone', 0.2)
        .roof(1.25, 0.4, 1.4)
        .pop();
      m.push().at(0.4, 0.42, 0).mat('violet', 0.6, 0.95).ball(0.26, 7).pop();
    });
    S.spot(
      'athena',
      -12,
      -112,
      1.8,
      'A temple for ATHENA',
      'Next in line: a bot that learns its own play from game outcomes, from scratch. It is not finished.',
    );

    // ---- Nine jellyfish, one bell of each style ----
    for (let i = 0; i < 9; i++)
      S.mover(
        (m) => {
          const c = i % 3 ? 'violet' : 'cyan';
          m.mat(c, -0.6).lathe(
            [
              [0, 0],
              [0.5, -0.04],
              [0.46, 0.14],
              [0.26, 0.34],
              [0, 0.4],
            ],
            8,
          );
          for (let k = 0; k < 4; k++)
            m.push()
              .turn('y', k * 90 + 45)
              .mat(c, 0.2, 0.95)
              .beam([0, 0, 0.3], [0, -0.55, 0.5], 0.1)
              .pop();
        },
        S.part(
          round(S, -44, -26, [4, 11, 11][i % 3], i % 3 ? 5 : -5, {
            at: i * 40 + (i % 3) * 10,
            lift: 0.7,
          }),
          (t) => {
            const b = Math.sin(t * 1.7 + i * 1.4);
            return {
              at: [0, b * 0.18 + (i % 2) * 0.4, 0],
              scale: [1 + b * 0.1, 1 - b * 0.12, 1 + b * 0.1],
            };
          },
        ),
      );
    S.spot(
      'nine-styles',
      -44,
      -26,
      1.6,
      'Nine styles',
      'Bass knew nine ways to play. One of them dominates, so the clever layer on top only paid for its own warm-up.',
    );

    // ---- Twelve papers, standing in a ring ----
    for (let i = 0; i < 12; i++) {
      const a = i * 30 * RAD;
      S.put(
        34 + Math.cos(a) * 9.5,
        160 + (Math.sin(a) * 9.5) / Math.cos(34 * RAD),
        180 - i * 30,
        1.2,
        (m) =>
          m
            .mat('stone', 0.3)
            .slab(
              [
                [-0.24, -0.1],
                [0.24, -0.1],
                [0.24, 0.62],
                [-0.24, 0.62],
              ],
              0.14,
            )
            .push()
            .at(0, 0.14, 0.09)
            .mat('ice', 0, 0.95)
            .box(0.3, 0.36, 0.02)
            .pop(),
      );
    }
    S.spot(
      'how-it-is-built',
      34,
      160,
      1,
      'Twelve papers',
      'A rules engine with no runtime dependencies, duplicate deals so that luck cancels out, and twelve papers on what came of it.',
    );

    // ---- Kelp, and drifting lights ----
    for (const [i, [lat, lon, reach, count]] of FORESTS.entries())
      S.scatter({ count, seed: 21 + i, lat, lon, reach, size: [0.9, 1.4] }, (m, r) =>
        kelp(m, r, 1.5 + r * 1.3),
      );
    for (const [la, lo, r, v, l, c] of [
      [14, 128, 16, 5, 0.6, 'cyan'],
      [-60, 200, 14, 5, 0.5, 'cyan'],
      [22, -112, 15, -5, 0.5, 'violet'],
    ])
      S.mover(
        (m) =>
          school(m, 5, lo + 300, 1.1, (q) => {
            fish(q, 'steel', -0.8, 0.62);
            q.push().at(0, 0.1, 0.4).mat(c, 0.4, 0.95).box(0.15, 0.15, 0.15).pop();
          }),
        round(S, la, lo, r, v, { lift: l, bob: 0.08 }),
      );
  },
};
