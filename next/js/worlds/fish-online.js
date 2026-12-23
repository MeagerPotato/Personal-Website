// Fish Online: planned, not built. One harbour is finished as far as the crane can reach; the rest of
// the ball is still the drawing: its grid, the coasts it will have, and outlines of what goes there.
import { fbm } from '../noise.js';
import { latLon, smooth, dot, cross, spin, compose, mulS, RAD } from '../math.js';
import { near } from '../scene.js';
import { house, boat } from '../models.js';
import { built, grid, mast, arm } from './planned.js';
import { round, fish, school } from './canadian-fish-demo.js';

const HARBOUR = latLon(14, 8),
  ISLE = latLon(20, 2),
  BAY = latLon(11, 11),
  TOWN = latLon(23, 7);
const hash = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

export default {
  id: 'fish-online',
  space: 'software',
  R: 4.5,
  tilt: 16,
  day: 65,
  precess: 80,
  cloud: 0,
  air: 0.7,
  sway: 0.03,
  size: 0.3,
  surface(n, s) {
    const k = dot(n, HARBOUR) > 0.2 ? built(n, HARBOUR, 54) : 0;
    if (grid(n, s, k)) {
      if (k > 0.14 || s.mat === 'cyan') return;
      // The coasts of islands to come, already drawn in.
      const v = fbm(n, 1.35, 2, 23) - 0.13;
      if (v > 0.028) {
        if (s.mat === 'ink') {
          s.mat = 'space_software';
          s.tone = -1.7;
        }
      } else if (v > 0) {
        s.mat = 'cyan';
        s.tone = -0.8;
      }
      return;
    }
    const wave = fbm(n, 2.6, 2, 9),
      v = near(n, ISLE, 30) - 0.4 - near(n, BAY, 13) * 0.85 + wave * 0.5;
    s.h = 0.014;
    if (v < 0) {
      s.mat = v > -0.045 ? 'foam' : v > -0.2 ? 'shoal' : 'sea';
      if (s.mat === 'foam') s.tone = -0.8;
      s.wet = 0.24;
      return;
    }
    s.h += 0.004 + smooth(0, 0.5, v) * 0.022;
    s.mat = v < 0.13 ? 'sand' : wave > 0.02 ? 'grass' : 'meadow';
    s.tone = -0.3;
    if (
      dot(n, TOWN) > 0.975 &&
      s.mat !== 'sand' &&
      hash(Math.floor(n[0] * 26), Math.floor(n[1] * 26) + Math.floor(n[2] * 26) * 3) < 0.22
    )
      s.glow = 0.5;
  },
  build(S) {
    // ---- What is finished: a small harbour ----
    S.put(17, 13.5, -40, 1, (m) =>
      m
        .mat('wood')
        .box(0.42, 0.14, 1.7)
        .push()
        .at(0, 0.14, -0.7)
        .mat('gold', 0.3, 0.8)
        .box(0.18, 0.26, 0.18)
        .pop(),
    );
    for (const [la, lo, h, c] of [
      [24, 9, 20, 'brick'],
      [21, -1, 110, 'brick'],
      [30, 5, -20, 'brick'],
    ])
      S.put(la, lo, h, 1.1, (m) => house(m, 'white', c));
    for (const [la, lo, r] of [
      [29, -5, 1],
      [26, -9, 0.8],
      [17, -7, 1.05],
      [13, -5, 0.8],
      [32, -1, 0.75],
      [23, -5, 0.7],
    ])
      S.put(la, lo, 0, r, (m) =>
        m.at(0, 0.24, 0).mat('forest', 0.2).sway(0.2).ball(0.42, 6, 0.95).sway(0),
      );
    S.mover(
      (m) => boat(m, 'red'),
      S.stand(
        7,
        15,
        60,
        (t) => ({ lift: Math.sin(t * 1.3) * 0.012, turn: Math.sin(t * 0.3) * 14 }),
        1.2,
      ),
    );
    S.mover(
      (m) => school(m, 5, 3, 0.5, (q, r) => fish(q, 'orange', r - 0.4, 0.62)),
      round(S, 14, 8, 29, 6, { lift: 0.08 }),
    );
    S.spot(
      'harbour',
      20,
      4,
      1.2,
      'The first harbour',
      'This will be a home for playing Canadian Fish online, beyond a single room code.',
    );

    // ---- The crane at the edge, lowering the next piece of coast ----
    const C = [16, 55],
      H = 1.75,
      K = 1.25;
    S.put(...C, 0, K, (m) => {
      m.mat('stone', -0.6).box(0.95, 0.2, 0.95).at(0, 0.2, 0);
      mast(m, H);
    });
    const top = S.part(
      S.stand(...C, 0, (t) => ({ turn: 215 + Math.sin(t * 0.13) * 75 }), K),
      () => ({ at: [0, H + 0.2, 0] }),
    );
    S.mover((m) => arm(m, 2), top);
    S.mover(
      (m) => {
        m.mat('steel')
          .beam([-0.4, 0.2, 0], [0, 0.66, 0], 0.05)
          .beam([0.4, 0.2, 0], [0, 0.66, 0], 0.05);
        m.mat('stone', -0.8)
          .box(0.95, 0.14, 0.95)
          .at(0, 0.14, 0)
          .mat('shoal')
          .box(0.95, 0.08, 0.95)
          .at(0.1, 0.08, 0.08)
          .mat('sand')
          .box(0.62, 0.07, 0.62)
          .at(0.04, 0.07, 0.04)
          .mat('grass')
          .box(0.4, 0.07, 0.4);
      },
      S.part(top, (t) => ({
        at: [1.5, -1.32, 0],
        turn: { y: Math.sin(t * 0.5) * 20, z: Math.sin(t * 0.9) * 3 },
      })),
    );
    S.spot(
      'crane',
      ...C,
      2.6,
      'Under construction',
      'Planned: nothing is built yet, however busy the crane looks.',
    );

    // ---- The barge, bringing more of it ----
    S.mover(
      (m) => {
        m.mat('rust', 0.2)
          .box(0.74, 0.24, 1.7)
          .push()
          .at(0, 0.24, 0.58)
          .mat('white')
          .box(0.5, 0.42, 0.4)
          .at(0, 0.2, 0.205)
          .mat('gold', 0, 0.85)
          .box(0.34, 0.14, 0.01)
          .pop();
        for (const [z, c] of [
          [0, 'sand'],
          [-0.54, 'grass'],
        ])
          m.push().at(0, 0.24, z).mat(c, -0.2).box(0.56, 0.26, 0.44).pop();
      },
      round(S, 14, 8, 34, -2.4, { lift: 0.05, bob: 0.01, at: 60 }),
    );
    S.spot(
      'barge',
      -12,
      12,
      0.8,
      'On its way',
      'It is the step after the demo, which is the big ocean next door and can be played today.',
    );

    // ---- Things that exist only as outlines ----
    const line = (m, pts, t = 0.1) => pts.slice(1).forEach((p, i) => m.beam(pts[i], p, t));
    const pen = (m) => m.mat('blue', 1, 0.95);
    const hoop = (m, r, y, n = 8) =>
      line(
        m,
        Array.from({ length: n + 1 }, (_, i) => [
          Math.sin((i / n) * 6.2832) * r,
          y,
          Math.cos((i / n) * 6.2832) * r,
        ]),
      );
    S.put(-22, 150, 0, 1.15, (m) => {
      pen(m);
      hoop(m, 0.5, 0.05);
      hoop(m, 0.32, 1.3);
      for (let i = 0; i < 4; i++) {
        const a = i * 1.5708,
          p = (r, y) => [Math.sin(a) * r, y, Math.cos(a) * r];
        line(m, [p(0.5, 0), p(0.32, 1.3), [0, 1.75, 0]]);
      }
      m.at(0, 1.42, 0).mat('cyan', 0.5, 0.95).ball(0.17, 6);
    });
    S.put(30, -130, 0, 1.15, (m) => {
      pen(m);
      hoop(m, 0.62, 0.12, 10);
      for (let i = 0; i < 6; i++) {
        m.push()
          .turn('y', i * 60)
          .at(0, 0.05, 1.3);
        line(
          m,
          [
            [-0.2, 0, -0.32],
            [0.2, 0, -0.32],
            [0.2, 0, 0.2],
            [0, 0, 0.46],
            [-0.2, 0, 0.2],
            [-0.2, 0, -0.32],
          ],
          0.08,
        );
        m.pop();
      }
    });
    for (const [la, lo, h] of [
      [-50, 78, 10],
      [-50, -70, 25],
      [50, 110, -30],
    ])
      S.put(la, lo, h, 1.35, (m) => {
        pen(m);
        for (const z of [-0.5, 0.5])
          line(m, [
            [-0.42, 0, z],
            [-0.42, 0.5, z],
            [0, 0.95, z],
            [0.42, 0.5, z],
            [0.42, 0, z],
            [-0.42, 0, z],
          ]);
        for (const [x, y] of [
          [-0.42, 0.5],
          [0.42, 0.5],
          [0, 0.95],
        ])
          line(m, [
            [x, y, -0.5],
            [x, y, 0.5],
          ]);
      });
    S.spot(
      'drawing',
      30,
      -130,
      1,
      'Still on paper',
      'Past the edge there is only the drawing: a round table, six boats, and where the coast might go.',
    );
    S.spot(
      'outline',
      -22,
      150,
      2,
      'A light for later',
      'Nothing here is switched on. Come back when the lines have been filled in.',
    );
    // The pen: small lights running along the grid, drawing it again and again.
    for (const [i, [axis, sp]] of [
      [[0, 1, 0], 9],
      [[1, 0, 0], -8],
    ].entries())
      S.mover(
        (m) =>
          m
            .mat('cyan', 0.6, 0.95)
            .box(0.24, 0.08, 0.24)
            .push()
            .at(0, 0, -0.42)
            .box(0.16, 0.06, 0.36)
            .pop(),
        (t) => {
          const a = (t * sp + i * 120) * RAD,
            up = spin(i ? [0, 1, 0] : [0, 0, 1], axis, a),
            fwd = mulS(cross(axis, up), Math.sign(sp));
          return compose(mulS(up, S.R * 0.992), [cross(up, fwd), up, fwd], S.k);
        },
      );
  },
};
