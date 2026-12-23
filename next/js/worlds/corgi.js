// Corgi Hackathon: soft downs with one chalk lane that wanders all the way round and meets itself.
// It is the seam of a tennis ball, and somebody is running along it after a smaller one.
import { fbm } from '../noise.js';
import { latLon, smooth, norm, cross, dot, spin, mulS, mad, compose, RAD } from '../math.js';
import { near } from '../scene.js';
import { person } from '../models.js';

// The seam: one closed curve, the same length on either side. A few hundred points of it.
const N = 480,
  TILT = 28;
const seam = Array.from({ length: N }, (_, i) => {
  const t = (i / N) * 2 * Math.PI,
    p = [
      0.75 * Math.cos(t) + 0.25 * Math.cos(3 * t),
      0.866 * Math.sin(2 * t),
      0.75 * Math.sin(t) - 0.25 * Math.sin(3 * t),
    ];
  return spin(norm(p), [0, 0, 1], TILT * RAD);
});
/** How far n is from the seam, in degrees. */
const away = (n) => {
  let best = -2,
    at = 0;
  for (let i = 0; i < N; i += 12) {
    const p = seam[i],
      d = n[0] * p[0] + n[1] * p[1] + n[2] * p[2];
    if (d > best) {
      best = d;
      at = i;
    }
  }
  for (let i = at - 10, end = at + 11; i < end; i += 2) {
    const p = seam[(i + N) % N],
      d = n[0] * p[0] + n[1] * p[1] + n[2] * p[2];
    if (d > best) {
      best = d;
      at = i;
    }
  }
  // Between two points of it as well, or the edge would come out scalloped.
  let far = 9;
  for (const j of [at - 2, at]) {
    const p = seam[(j + N) % N],
      q = seam[(j + 2 + N) % N],
      e = [q[0] - p[0], q[1] - p[1], q[2] - p[2]],
      o = [n[0] - p[0], n[1] - p[1], n[2] - p[2]],
      u = Math.max(0, Math.min(1, dot(o, e) / dot(e, e)));
    far = Math.min(far, Math.hypot(o[0] - e[0] * u, o[1] - e[1] * u, o[2] - e[2] * u));
  }
  return (2 * Math.asin(Math.min(1, far / 2))) / RAD;
};

// Everything with an edge is a round patch: where, how wide.
const spread = (rows) => rows.map(([la, lo, r]) => [latLon(la, lo), r, Math.cos(r * RAD)]);
const PADS = {
  frame: [6, 60],
  stones: [-34, -14],
  home: [36, -62],
  steps: [-20, 116],
  bench: [16, -152],
  post: [-24, -112],
};
const pads = spread(Object.values(PADS).map(([la, lo]) => [la, lo, 13]));
const ponds = spread([
  [-36, 36, 10],
  [44, 100, 12],
  [38, 112, 8],
  [-2, 170, 9],
  [-54, -96, 11],
  [-48, -84, 8],
  [6, -88, 8],
]);
const woods = spread([
  [62, 6, 13],
  [56, 22, 9],
  [4, -34, 12],
  [-6, -26, 9],
  [-60, 34, 12],
  [-54, 50, 9],
  [12, 116, 9],
  [-46, 150, 11],
  [-4, -124, 9],
  [48, -164, 9],
  [56, -98, 9],
]);
const lavender = spread([
    [30, 40, 11],
    [24, 50, 8],
    [-44, -140, 10],
  ]),
  buttercups = spread([
    [14, -64, 9],
    [10, -54, 6],
    [-46, 104, 10],
  ]);
const most = (n, list, wild) => {
  let q = 0;
  for (const [c, r, edge] of list) if (dot(n, c) > edge) q = Math.max(q, near(n, c, r));
  return q > 0 ? q + wild : 0;
};
const hash = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const LANE = 2.9;

export default {
  id: 'corgi',
  R: 8,
  space: 'hackathons',
  tilt: 20,
  day: 64,
  precess: 88,
  cloud: 0.26,
  air: 0.8,
  sway: 0.07,
  surface(n, s) {
    const wild = fbm(n, 2.4, 2, 5),
      d = away(n),
      down = fbm(n, 1.5, 2, 31);
    const pad = smooth(0.05, 0.5, most(n, pads, 0)),
      pond = d > LANE + 3 ? most(n, ponds, wild * 0.5) : 0;
    s.h = 0.02 + down * 0.07;
    s.h += (0.018 - s.h) * pad;
    if (d < LANE) {
      // The seam, sunk between two kerbs of turf.
      s.h -= 0.008;
      s.mat = 'stone';
      s.tone = d > LANE - 0.7 ? -0.5 : 0.7;
      if (d < 0.9) s.glow = 0.5; // after dark a line of light down the middle: still a tennis ball
      return;
    }
    if (pond > 0.22) {
      s.h = 0.004;
      s.mat = pond > 0.5 ? 'sea' : pond > 0.32 ? 'shoal' : 'sand';
      s.tone = -0.5;
      s.wet = pond > 0.32 ? 1 : 0;
      return;
    }
    s.h += 0.014 * Math.exp(-(((d - LANE - 1.2) / 1.3) ** 2));
    const wood = d > LANE + 3 && pad < 0.2 ? most(n, woods, wild * 0.5) : 0,
      flower =
        d > LANE + 2 && pad < 0.4
          ? Math.max(most(n, lavender, wild * 0.4), most(n, buttercups, wild * 0.4))
          : 0;
    if (wood > 0.3) {
      s.mat = 'forest';
      s.tone = -0.6;
      return;
    }
    if (flower > 0.3) {
      // Rows of flowers, four degrees apart.
      const row =
        Math.sin(((n[0] * 0.8 + n[2] * 0.3 + n[1] * 0.6) / (4.4 * RAD)) * 2 * Math.PI) > -0.35;
      s.mat = most(n, lavender, 0) > 0 ? 'violet' : 'gold';
      s.tone = row ? 0.1 : -0.8;
      return;
    }
    // Mown once round the lane and then once round that: broad bands, one light, one dark.
    const band = Math.sin(((d - LANE + wild * 2) / 14) * 2 * Math.PI) > 0;
    s.mat = down > 0.16 ? 'grass' : 'meadow';
    s.tone = (s.mat === 'grass' ? 0.3 : -0.35) - (band ? 0 : 0.85);
  },

  build(S) {
    const { R, k } = S,
      at = (id, dla = 0, dlo = 0) => [PADS[id][0] + dla, PADS[id][1] + dlo];
    // ---- Somebody running, for ever, after a ball ----
    const lane = (deg) => {
      const u = ((((deg / LAP) % 1) + 1) % 1) * N,
        i = Math.floor(u),
        f = u - i,
        p = seam[i],
        q = seam[(i + 1) % N];
      const up = norm([0, 1, 2].map((j) => p[j] + (q[j] - p[j]) * f)),
        go = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      return [up, norm(mad(go, up, -dot(go, up)))];
    };
    const hs = seam.map((p) => S.ground(p).h),
      level = (deg) => {
        const u = ((((deg / LAP) % 1) + 1) % 1) * N,
          i = Math.floor(u);
        return R * (1 + hs[i] + (hs[(i + 1) % N] - hs[i]) * (u - i));
      };
    const along =
      (ahead, scale, lift = () => 0) =>
      (t) => {
        const g = t * 5.5 + ahead,
          [up, fwd] = lane(g);
        return compose(mulS(up, level(g) + lift(t) * k), [cross(up, fwd), up, fwd], scale * k);
      };
    const BIG = 2.3,
      dog = along(0, BIG, (t) => 0.1 + 0.16 * Math.abs(Math.sin(t * 6)));
    S.mover((m) => corgi(m), dog);
    for (const [x, z, ph] of [
      [-0.11, 0.24, 0],
      [0.11, 0.24, 0.5],
      [-0.11, -0.27, 2.6],
      [0.11, -0.27, 3.1],
    ])
      S.mover(
        leg,
        S.part(dog, (t) => ({ at: [x, 0.2, z], turn: { x: 40 * Math.sin(t * 6 + ph) } })),
      );
    S.mover(
      (m) => ball(m, 0.36),
      S.part(
        along(17, 1, (t) => 0.36 + 1.1 * Math.abs(Math.sin(t * 1.9))),
        (t) => ({ turn: { x: t * 200 } }),
      ),
    );
    // The line the race starts and ends at.
    const [here, ahead] = lane(4),
      line = S.mesh
        .push()
        .frame([cross(here, ahead), here, ahead], mulS(here, level(4)))
        .scale(k);
    for (let i = 0; i < 6; i++)
      for (const j of [0, 1])
        line
          .push()
          .at(i * 0.36 - 0.9, 0.01, j * 0.36 - 0.18)
          .mat((i + j) % 2 ? 'white' : 'ink', 0.4)
          .box(0.36, 0.03, 0.36)
          .pop();
    for (const x of [-1.35, 1.35]) {
      line.push().at(x, -0.05, 0);
      banner(line, 1.7, 'orange', x < 0 ? -1 : 1);
      line.pop();
    }
    line.pop();
    S.spot(
      'corgi',
      Math.asin(here[1]) / RAD,
      Math.atan2(here[0], here[2]) / RAD,
      1.6,
      'Corgi Hackathon',
      'At Y Combinator’s Startup School, summer 2026. The planet is a tennis ball, naturally.',
    );

    // ---- RunItBack: a photo you can walk into ----
    S.put(...at('frame', 2), 0, 1.25, (m) => {
      const W = 1.7,
        H = 1.15,
        T = 0.17;
      for (const x of [-0.7, 0.7]) m.mat('wood').beam([x, -0.1, -1.2], [x, 0.56, -1.2], 0.12);
      m.push().at(0, 0.02, -0.2).turn('x', -56);
      for (const [x, y, w, h] of [
        [0, 0, W + 2 * T, T],
        [0, H + T, W + 2 * T, T],
        [-(W + T) / 2, T, T, H],
        [(W + T) / 2, T, T, H],
      ])
        m.push().at(x, y, 0).mat('white', 0.2).box(w, h, 0.2).pop();
      const pane = (pts, c, tone, z) =>
        m.mat(c, tone).face(pts.map(([x, y]) => [x * W - W / 2, T + y * H, z]));
      pane(
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
        'orange',
        0.3,
        0,
      );
      pane(
        [
          [0.6, 0.44],
          [0.86, 0.44],
          [0.86, 0.8],
          [0.6, 0.8],
        ],
        'gold',
        1,
        0.02,
      );
      pane(
        [
          [0, 0],
          [1, 0],
          [1, 0.5],
          [0.6, 0.36],
          [0.28, 0.66],
          [0, 0.44],
        ],
        'violet',
        0.4,
        0.04,
      );
      pane(
        [
          [0, 0],
          [1, 0],
          [1, 0.22],
          [0, 0.22],
        ],
        'shoal',
        0.4,
        0.06,
      );
      m.push()
        .turn('y', 180)
        .mat('wood', -0.6)
        .face([
          [-W / 2, T, 0],
          [W / 2, T, 0],
          [W / 2, T + H, 0],
          [-W / 2, T + H, 0],
        ])
        .pop()
        .pop();
      // What was in it, spilling out on to the grass.
      m.push()
        .at(0, 0.05, -0.1)
        .mat('shoal', -0.4)
        .face([
          [-0.85, 0, 0],
          [-1.05, -0.09, 1.3],
          [0.35, -0.12, 1.6],
          [0.85, 0, 0],
        ])
        .pop();
      m.push()
        .at(0.95, -0.04, 0.85)
        .scale(1.25)
        .mat('white')
        .box(0.6, 0.36, 0.5)
        .push()
        .at(0, 0.36, 0)
        .mat('red')
        .roof(0.76, 0.32, 0.64)
        .pop()
        .push()
        .at(0, 0, 0.26)
        .mat('gold', 0, 0.8)
        .box(0.18, 0.24, 0.02)
        .pop()
        .pop();
      m.push()
        .at(-0.35, 0, 0.8)
        .turn('y', 50)
        .mat('white')
        .slab(
          [
            [-0.3, 0],
            [0.26, 0],
            [0.4, 0.14],
            [-0.34, 0.14],
          ],
          0.24,
        )
        .mat('wood')
        .box(0.07, 0.75, 0.07)
        .mat('gold')
        .slab(
          [
            [0.05, 0.2],
            [0.36, 0.2],
            [0.05, 0.74],
          ],
          0.05,
        )
        .pop();
    });
    S.spot(
      'runitback',
      ...at('frame'),
      1.9,
      'RunItBack',
      'It turns a single photo into a 3D place you can step into.',
    );

    // ---- Twelve stones, one an hour ----
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 2 * Math.PI,
        c = Math.cos(PADS.stones[0] * RAD);
      S.put(...at('stones', Math.cos(a) * 8.5, (Math.sin(a) * 8.5) / c), -(a / RAD), 1, (m) =>
        m.mat('stone', i % 3 ? -0.3 : 0.5).box(0.44, i % 3 ? 0.75 : 1.15, 0.3, 0.84),
      );
    }
    S.put(...at('stones'), 0, 1, (m) =>
      m
        .mat('stone', 0.2)
        .cyl(0.95, 0.12, 12)
        .at(0, 0.12, 0)
        .mat('gold', 0.2)
        .beam([0, -0.1, 0.5], [0, 1, -0.5], 0.17),
    );
    S.spot(
      'twelve-hours',
      ...at('stones'),
      1.4,
      'Twelve hours',
      'All the time there was to build it. One stone for each.',
    );

    // ---- Kennels ----
    for (const [dla, dlo, h, c] of [
      [2, -6, 14, 'red'],
      [1, 7, -14, 'cyan'],
    ])
      S.put(...at('home', dla, dlo), h, 1.6, (m) => {
        m.mat('white')
          .box(0.8, 0.46, 0.9)
          .push()
          .at(0, 0.46, -0.09)
          .mat(c, 0.1)
          .roof(0.98, 0.42, 0.86)
          .pop();
        // A bone along the ridge, so that nobody takes it for a house.
        m.push().at(0, 0.9, -0.09).mat('white', 0.4).beam([0, 0, -0.22], [0, 0, 0.22], 0.13);
        for (const x of [-0.09, 0.09])
          for (const z of [-0.27, 0.27]) m.push().at(x, 0, z).ball(0.11, 5).pop();
        m.pop();
        m.push()
          .at(0, 0, 0.46)
          .mat('ink', 0, 0)
          .face([
            [-0.22, 0, 0],
            [0.22, 0, 0],
            [0.22, 0.28, 0],
            [0.12, 0.4, 0],
            [-0.12, 0.4, 0],
            [-0.22, 0.28, 0],
          ])
          .at(0, 0.02, 0.01)
          .mat('gold', -1, 0.6)
          .face([
            [-0.13, 0, 0],
            [0.13, 0, 0],
            [0.13, 0.24, 0],
            [0, 0.32, 0],
            [-0.13, 0.24, 0],
          ])
          .pop();
      });
    S.put(...at('home', -7, -3), 60, 1.9, (m) => corgi(m, true));
    S.put(...at('home', -6, 8), 30, 1.8, (m) =>
      m.mat('red').cyl(0.28, 0.16, 8, 0.22).at(0, 0.14, 0).mat('shoal', 0.4).cyl(0.18, 0.04, 8),
    );
    S.put(...at('home', 9, 0), 0, 1, (m) => {
      m.push().at(0, 0, 0);
      post(m, 1.1);
      m.pop();
    });
    S.spot(
      'kennels',
      ...at('home'),
      1.6,
      'Good dogs',
      'One is asleep. The other has been running since the hackathon ended.',
    );

    // ---- Fifth of a thousand ----
    S.put(...at('steps'), 180, 1.5, (m) => {
      [1.1, 0.92, 0.74, 0.56, 0.38].forEach((h, i) =>
        m
          .push()
          .at(i * 0.46 - 0.92, 0, 0)
          .mat(i < 4 ? 'stone' : 'gold', i < 4 ? 0.3 - (i % 2) * 0.9 : 0.2)
          .box(0.46, h * 0.9, 0.6)
          .pop(),
      );
      m.push().at(0.84, 0.33, 0).scale(1.3);
      person(m, 'violet', 0.8);
      m.pop().push().at(1.3, 0, 0);
      banner(m, 1.15, 'gold', 1);
      m.pop();
    });
    for (let i = 0; i < 11; i++)
      S.put(...at('steps', 7 + (i % 2) * 2.4, (i - 5) * 1.9), 0, 1.8, (m) =>
        person(m, ['cyan', 'white', 'pink', 'orange'][i % 4], hash(i, 3)),
      );
    S.spot(
      'fifth-place',
      ...at('steps'),
      1.8,
      'Fifth of more than 1,000',
      'RunItBack placed 5th of more than 1,000 competitors.',
    );

    // ---- Remembering ----
    S.put(...at('bench'), 0, 1.5, (m) => {
      m.push()
        .at(0.25, 0, -0.55)
        .mat('bark')
        .cyl(0.11, 0.7, 5)
        .at(0, 0.85, 0)
        .mat('pink', 0.2)
        .sway(0.15)
        .ball(0.6, 7, 0.75)
        .pop()
        .sway(0);
      m.mat('wood', 0.3)
        .push()
        .at(0, 0.18, 0.14)
        .box(1.05, 0.08, 0.3)
        .at(0, 0.08, -0.13)
        .box(1.05, 0.26, 0.08)
        .pop();
      for (const x of [-0.4, 0.4]) m.push().at(x, 0, 0.12).mat('iron').box(0.1, 0.18, 0.24).pop();
      for (const [x, c] of [
        [-0.17, 'gold'],
        [0.17, 'cyan'],
      ]) {
        m.push().at(x, 0.24, 0.16).scale(1.2);
        person(m, c, x > 0 ? 0.3 : 0.8);
        m.pop();
      }
    });
    S.put(...at('bench', -1, 6), 0, 1, (m) => post(m, 0.9));
    S.spot(
      'reminiscence',
      ...at('bench'),
      1.8,
      'A place to remember',
      'RunItBack is for reminiscence therapy, for people living with dementia.',
    );

    // ---- The write-up, on its way ----
    S.put(...at('post'), 180, 1.4, (m) => {
      m.mat('wood').box(0.14, 1.2, 0.14);
      m.push()
        .at(0.14, 0.82, 0.1)
        .mat('white')
        .slab(
          [
            [-0.46, 0],
            [0.36, 0],
            [0.56, 0.14],
            [0.36, 0.28],
            [-0.46, 0.28],
          ],
          0.08,
        )
        .pop();
      m.push()
        .at(-0.14, 0.44, 0.1)
        .mat('gold')
        .slab(
          [
            [-0.56, 0.14],
            [-0.36, 0],
            [0.46, 0],
            [0.46, 0.28],
            [-0.36, 0.28],
          ],
          0.08,
        )
        .pop();
      m.push()
        .at(0.85, 0, 0.3)
        .mat('red')
        .box(0.4, 0.3, 0.32)
        .at(0, 0.3, 0)
        .mat('white')
        .box(0.28, 0.08, 0.22)
        .pop();
    });
    S.put(...at('post', 4, -6), 0, 1, (m) => post(m, 0.9));
    S.spot('write-up', ...at('post'), 1.4, 'The write-up', 'It is on its way. The dog is faster.');

    // ---- Hedges, woods, and dandelions the size of trees ----
    const hedge = (la, lo, la1, lo1) => {
      const a = latLon(la, lo),
        b = latLon(la1, lo1),
        n = Math.ceil(Math.acos(dot(a, b)) / RAD / 2.1);
      for (let i = 0; i <= n; i++) {
        const p = norm(mad(mulS(a, 1 - i / n), b, i / n));
        if (away(p) > LANE + 2.5 && !S.ground(p).wet)
          S.putAt(p, i * 60, 1, (m) =>
            m.mat('forest', 0.1).lathe(
              [
                [0.4, -0.05],
                [0.42, 0.3],
                [0.24, 0.54],
                [0, 0.58],
              ],
              6,
            ),
          );
      }
    };
    for (const h of [
      [50, -82, 34, -84],
      [34, -84, 22, -74],
      [50, -82, 52, -48],
      [-6, 78, 20, 76],
      [-34, 100, -36, 128],
      [-36, 128, -20, 136],
      [28, -166, 30, -140],
      [-38, -122, -40, -100],
    ])
      hedge(...h);
    for (const [c, r] of woods) {
      const n = Math.round((r * r) / 7);
      for (let i = 0; i < n; i++) {
        const far = r * 0.95 * Math.sqrt((i + 0.5) / n) * RAD,
          a = i * 2.4,
          e = norm(cross([0, 1, 0], c)),
          u = cross(c, e);
        const p = norm(mad(mad(c, e, Math.tan(far) * Math.cos(a)), u, Math.tan(far) * Math.sin(a))),
          g = S.ground(p);
        if (g.mat === 'forest')
          S.putAt(p, i * 40, 1.7 + hash(i, r) * 0.7, (m) =>
            m
              .mat(i % 4 ? 'forest' : 'grass', i % 2 ? 0.4 : -0.1)
              .sway(0.1)
              .lathe(
                [
                  [0.26, 0],
                  [0.33, 0.22],
                  [0.2, 0.46],
                  [0, 0.54],
                ],
                7,
              )
              .sway(0),
          );
      }
    }
    [
      [26, 14],
      [22, 20],
      [18, 12],
      [-12, 62],
      [-16, 68],
      [-18, -56],
      [-24, -50],
      [-23, -60],
      [30, 160],
      [35, 166],
      [-8, -154],
      [-13, -148],
    ].forEach(([la, lo], i) => {
      if (away(latLon(la, lo)) > LANE + 2 && !S.ground(latLon(la, lo)).wet)
        S.put(la, lo, i * 50, 1 + (i % 3) * 0.2, (m) =>
          m
            .mat('grass', -0.4)
            .sway(0.25)
            .box(0.13, 0.95, 0.13)
            .at(0, 1.1, 0)
            .mat(i % 4 === 1 ? 'gold' : 'white', 0.2)
            .ball(0.32, 7)
            .sway(0),
        );
    });
  },
};

/** Once round the seam, in degrees of the ball. */
const LAP =
  seam.reduce((s, p, i) => s + Math.acos(Math.min(1, dot(p, seam[(i + 1) % N]))), 0) / RAD;

/** A lamp with a fat head. */
const post = (m, h) =>
  m.mat('iron').box(0.1, h, 0.1).at(0, h, 0).mat('gold', 0.2, 0.8).box(0.28, 0.24, 0.28);
const banner = (m, h, c, side) =>
  m
    .mat('white')
    .box(0.12, h, 0.12)
    .push()
    .at(side * 0.06, h - 0.5, 0)
    .mat(c, 0.2)
    .sway(0.3)
    .slab(
      side > 0
        ? [
            [0, 0],
            [0.7, 0.22],
            [0, 0.46],
          ]
        : [
            [0, 0],
            [0, 0.46],
            [-0.7, 0.22],
          ],
      0.06,
    )
    .sway(0)
    .pop();

/** Long, low, and mostly ears. Asleep it lies flat. */
function corgi(m, asleep = false) {
  const y = asleep ? 0.14 : 0.31;
  m.push()
    .at(0, y, 0)
    .turn('x', 90)
    .mat('orange', 0.1)
    .lathe(
      [
        [0, -0.46],
        [0.15, -0.42],
        [0.2, -0.1],
        [0.19, 0.22],
        [0.12, 0.36],
        [0, 0.38],
      ],
      8,
    )
    .pop();
  m.push()
    .at(0, y - 0.07, 0.05)
    .turn('x', 90)
    .mat('white')
    .lathe(
      [
        [0, -0.38],
        [0.15, -0.34],
        [0.165, 0.2],
        [0.14, 0.4],
        [0, 0.42],
      ],
      8,
    )
    .pop();
  m.push()
    .at(0, y + 0.06, -0.45)
    .mat('white')
    .ball(0.09, 5)
    .pop();
  // A collar with a light on it, for running at night.
  m.push()
    .at(0, asleep ? 0.15 : y + 0.06, 0.31)
    .turn('x', 70)
    .mat('cyan', 0.2, 0.85)
    .cyl(0.17, 0.07, 8)
    .pop();
  m.push().at(0, asleep ? 0.12 : y + 0.17, asleep ? 0.5 : 0.44);
  m.mat('orange', 0.2).push().at(0, -0.02, 0).box(0.33, 0.26, 0.27, 0.88).pop();
  m.push()
    .at(0, -0.01, 0.14)
    .mat('white')
    .box(0.16, 0.13, 0.2)
    .at(0, 0.08, 0.08)
    .mat('ink')
    .box(0.08, 0.06, 0.06)
    .pop();
  m.push().at(0, 0.1, 0.125).mat('white').box(0.08, 0.15, 0.03).pop();
  for (const s of [-1, 1]) {
    if (!asleep)
      m.push()
        .at(s * 0.1, 0.12, 0.14)
        .mat('ink')
        .box(0.05, 0.07, 0.02)
        .pop();
    m.push()
      .at(s * 0.11, 0.2, 0)
      .turn('z', -s * 14)
      .mat('orange')
      .slab(
        [
          [-0.095, 0],
          [0.095, 0],
          [0, 0.26],
        ],
        0.08,
      )
      .push()
      .at(0, 0.03, 0.05)
      .mat('pink')
      .slab(
        [
          [-0.05, 0],
          [0.05, 0],
          [0, 0.15],
        ],
        0.01,
      )
      .pop()
      .pop();
  }
  m.pop();
  if (asleep)
    for (const s of [-1, 1])
      m.push()
        .at(s * 0.14, 0, 0.4)
        .mat('white')
        .box(0.09, 0.08, 0.26)
        .pop();
}
function leg(m) {
  m.push()
    .at(0, -0.1, 0)
    .mat('orange', -0.3)
    .box(0.11, 0.14, 0.13)
    .at(0, -0.1, 0.01)
    .mat('white')
    .box(0.11, 0.11, 0.15)
    .pop();
}
function ball(m, r) {
  m.mat('meadow', 1.2, 0.3)
    .ball(r, 9)
    .mat('white')
    .push()
    .turn('x', 60)
    .ring(r * 0.95, r * 0.18, 12, 4)
    .pop();
}
