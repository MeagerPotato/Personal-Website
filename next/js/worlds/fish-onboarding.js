// Fish Onboarding: a warm shallow lagoon with a path across it. Eight small islands, each a bit more
// grown than the last, go once round the ball: the guide has eight steps, and two of them are yours.
import { fbm } from '../noise.js';
import { latLon, dot, norm, cross, spin, compose, mulS, RAD } from '../math.js';
import { near } from '../scene.js';
import { house, boat } from '../models.js';
import { fish, school } from './canadian-fish-demo.js';

// The path: a great circle, leaning. AXIS stands on it like the axle of a wheel.
const AXIS = norm([0.34, 0.86, -0.38]),
  START = norm(cross(AXIS, [0, 0, 1]));
const along = (deg, off = 0) => {
  const p = spin(START, AXIS, deg * RAD);
  return norm([0, 1, 2].map((k) => p[k] + AXIS[k] * Math.tan(off * RAD)));
};
const latOf = (n) => [Math.asin(n[1]) / RAD, Math.atan2(n[0], n[2]) / RAD];
const wander = (deg) => Math.sin(deg * RAD * 3) * 5 + Math.sin(deg * RAD * 5 + 1) * 3;
const STEPS = Array.from({ length: 8 }, (_, i) => {
  const deg = 14 + i * 43;
  return { deg, n: along(deg, wander(deg)), r: 7 + i * 1.3, i };
});
// Bars of dry sand, away from the path.
const BARS = [
  [[46, 118], 13],
  [[74, -70], 13],
  [[-34, 38], 11],
  [[-62, -150], 13],
].map(([p, r]) => [latLon(...p), r]);

/** A palm seen mostly from above: six broad leaves. */
const palm = (m, k) => {
  m.mat('wood').beam([0, 0, 0], [0.14, 0.62, 0], 0.11);
  for (let i = 0; i < 6; i++)
    m.push()
      .at(0.14, 0.62, 0)
      .turn('y', i * 60 + k * 50)
      .mat('green', i % 2 ? 0.6 : -0.3)
      .sway(0.5)
      .face([
        [0, 0, 0],
        [-0.17, -0.02, 0.28],
        [0, -0.16, 0.66],
      ])
      .face([
        [0, 0, 0],
        [0, -0.16, 0.66],
        [0.17, -0.02, 0.28],
      ])
      .pop()
      .sway(0);
};
/** Which way to stand at n to face along f. */
const facing = (n, f) => {
  const e = norm(cross([0, 1, 0], n)),
    u = cross(n, e);
  return Math.atan2(-dot(f, e), -dot(f, u)) / RAD;
};
/** The way the fish take: the path, but round the islands. */
const lane = (deg) => {
  let off = wander(deg);
  for (const k of STEPS) {
    const d = ((((deg - k.deg) % 360) + 540) % 360) - 180,
      w = k.r + 7;
    off += (k.i % 2 ? 1 : -1) * (k.r * 1.3 + 3.5) * Math.exp(-(d * d) / (w * w));
  }
  return off;
};
const swim =
  (S, start, speed, lift, scale = 1) =>
  (t) => {
    const deg = start + t * speed,
      up = along(deg, lane(deg)),
      q = along(deg + 1, lane(deg + 1)),
      d = dot(q, up),
      fwd = norm([0, 1, 2].map((k) => q[k] - up[k] * d));
    return compose(mulS(up, S.R + lift), [cross(up, fwd), up, fwd], S.k * scale);
  };

export default {
  id: 'fish-onboarding',
  space: 'software',
  R: 4.5,
  tilt: 19,
  day: 55,
  precess: 75,
  cloud: 0,
  sway: 0.035,
  surface(n, s) {
    const wave = fbm(n, 1.5, 2, 3),
      edge = fbm(n, 3.6, 2, 6);
    let v = -1,
      step = null,
      bar = -1;
    for (const k of STEPS) {
      const c = dot(n, k.n);
      if (c > 0.86) {
        const h = near(n, k.n, k.r * 1.9) - 0.5;
        if (h > v) {
          v = h;
          step = k;
        }
      }
    }
    for (const [c, r] of BARS) if (dot(n, c) > 0.9) bar = Math.max(bar, near(n, c, r) - 0.35);
    v += edge * 0.3;
    if (v > 0) {
      const beach = 0.2 - step.i * 0.012;
      s.h = 0.006 + Math.min(v, 0.4) * (0.03 + step.i * 0.008);
      s.mat = v < beach || !step.i ? 'sand' : v > beach + 0.14 && edge < 0.03 ? 'meadow' : 'grass';
      s.tone = s.mat === 'sand' ? 0 : -0.3;
      return;
    }
    if (bar > -0.2) {
      bar += edge * 0.4;
      if (bar > 0) {
        s.mat = 'sand';
        s.h = 0.012;
        return;
      }
    }
    s.wet = 0.22;
    if (v > -0.05 || bar > -0.07) {
      s.mat = 'foam';
      s.tone = -0.5;
      return;
    }
    // The path keeps to the shallows; either side of it the floor falls away in two steps.
    const off = Math.abs(Math.asin(dot(n, AXIS)) / RAD - wave * 34);
    if (off < 27 || v > -0.3 || bar > -0.25) {
      s.mat = 'shoal';
      s.tone = off < 13 || v > -0.22 ? 0.4 : -0.4;
    } else {
      s.mat = 'sea';
      s.tone = off < 52 ? 0 : -0.9;
    }
  },
  build(S) {
    const ahead = (k) => facing(k.n, cross(AXIS, k.n));
    /** Put something on island k: `f` along the path, `r` to the right of it, in island radii. */
    const on = (k, f, r, turn, scale, fn) => {
      const F = cross(AXIS, k.n),
        Q = cross(F, k.n),
        a = k.r * RAD;
      S.putAt(
        norm([0, 1, 2].map((j) => k.n[j] + (F[j] * f + Q[j] * r) * a)),
        ahead(k) + turn,
        scale,
        fn,
      );
    };
    // ---- Stepping stones ----
    for (const [i, k] of STEPS.slice(0, 7).entries()) {
      const next = STEPS[i + 1],
        from = k.deg + k.r * 1.05 + 2,
        to = next.deg - next.r * 1.05 - 2,
        many = Math.max(2, Math.round((to - from) / 6.5));
      for (let j = 0; j <= many; j++) {
        const deg = from + ((to - from) * j) / many;
        S.putAt(along(deg, wander(deg)), j * 40, 1.15, (m) => {
          m.mat('stone', 0.2).cyl(0.42, 0.16, 8, 0.36);
          if (j % 2 === 0) m.at(0, 0.16, 0).mat('gold', 0.2, 0.85).box(0.24, 0.2, 0.24);
        });
      }
    }
    // ---- What has grown on each island so far ----
    const [one, two, three, four, five, six, seven, eight] = STEPS;
    // The two checkpoints: a tall gate over the path, on a round floor of pale stone.
    const gate = (k) =>
      on(k, 0, 0, 0, 1.35, (m) => {
        m.mat('stone', 0.6).cyl(1.02, 0.1, 14).at(0, 0.1, 0);
        for (const x of [-0.62, 0.62])
          m.push().at(x, 0, 0).mat('orange', -0.3).box(0.24, 1.2, 0.24).pop();
        m.push()
          .at(0, 1.18, 0)
          .mat('orange', 0.4)
          .box(1.95, 0.24, 0.36)
          .at(0, 0.24, 0)
          .mat('red', -0.2)
          .box(2.15, 0.12, 0.5)
          .pop();
        m.push().at(0, 0.78, 0).mat('orange', -0.3).box(1.1, 0.16, 0.18).pop();
        m.push().at(0, 0.52, 0).mat('gold', 0.3, 0.95).box(0.3, 0.26, 0.24).pop();
      });
    on(one, 0, 0, 180, 1.4, (m) => {
      m.mat('wood')
        .box(0.12, 0.5, 0.12)
        .push()
        .at(0, 0.3, 0.06)
        .mat('white', 0.3)
        .box(0.84, 0.84, 0.08);
      for (const [x, y, w] of [
        [-0.22, 0.5, 0.24],
        [0.22, 0.5, 0.24],
        [-0.22, 0.09, 0.24],
        [0.14, 0.12, 0.13],
        [0.29, 0.27, 0.12],
      ])
        m.push().at(x, y, 0.045).mat('ink').box(w, w, 0.02).pop();
      m.pop();
    });
    gate(three);
    gate(six);
    const green = (m, r) =>
      m
        .at(0, 0.24, 0)
        .mat('forest', r * 0.8)
        .sway(0.2)
        .ball(0.42, 6, 0.95)
        .sway(0);
    for (const [k, f, r, tall] of [
      [two, 0.05, -0.1, 1.3],
      [three, -0.5, -0.75, 1],
      [four, 0.45, 0.5, 1.2],
      [five, 0.65, -0.4, 1.1],
      [seven, 0.75, 0.4, 1.1],
    ])
      on(k, f, r, f * 300, tall, (m) => palm(m, r + 0.5));
    for (const [k, f, r, q] of [
      [three, 0.75, -0.55, 0.8],
      [four, -0.55, 0.1, 1],
      [four, -0.3, 0.5, 0.75],
      [five, 0.1, -0.65, 1],
      [five, -0.2, -0.55, 0.8],
      [six, 0.55, 0.75, 1],
      [six, 0.2, 0.9, 0.75],
      [six, -0.6, -0.75, 0.95],
      [seven, -0.65, -0.2, 1.05],
      [seven, -0.6, 0.15, 0.8],
      [seven, 0.5, -0.6, 0.95],
      [eight, -0.75, 0.05, 1.05],
      [eight, -0.68, 0.36, 0.85],
      [eight, 0.2, -0.78, 1],
      [eight, 0.48, -0.66, 0.8],
    ])
      on(k, f, r, 0, q * 1.15, (m) => green(m, q - 0.5));
    for (const [i, [k, f, r]] of [
      [four, 0, -0.45],
      [five, -0.25, 0.4],
      [five, 0.35, 0.35],
      [seven, 0.05, 0.05],
      [seven, -0.15, 0.55],
      [seven, 0.4, -0.12],
      [eight, 0.1, 0.55],
      [eight, 0.5, 0.3],
      [eight, -0.3, 0.62],
      [eight, 0.55, -0.15],
    ].entries())
      on(k, f, r, i * 67, 1.25, (m) => {
        house(m, 'white', i % 3 ? 'brick' : 'blue');
        m.at(0.42, 0, 0.3)
          .mat('wood')
          .box(0.07, 0.3, 0.07)
          .at(0, 0.3, 0)
          .mat('gold', 0.3, 0.85)
          .box(0.2, 0.18, 0.2);
      });
    // The last one has a hall with a light on its tower.
    on(eight, -0.1, -0.2, 20, 1.45, (m) => {
      m.mat('white')
        .box(1.05, 0.5, 0.75)
        .push()
        .at(0, 0.5, 0)
        .mat('brick')
        .roof(1.2, 0.42, 0.9)
        .pop();
      for (const x of [-0.28, 0.28])
        m.push().at(x, 0.12, 0.38).mat('gold', 0, 0.8).box(0.24, 0.26, 0.02).pop();
      m.push()
        .at(0, 0.4, 0)
        .mat('white', 0.4)
        .box(0.36, 0.8, 0.36)
        .at(0, 0.8, 0)
        .mat('gold', 0.2, 0.95)
        .box(0.28, 0.22, 0.28)
        .at(0, 0.22, 0)
        .mat('brick')
        .cone(0.34, 0.32, 4)
        .pop();
    });
    const say = (k, id, h, title, text) => S.spot(id, ...latOf(k.n), h, title, text);
    say(
      one,
      'first-step',
      1.2,
      'The first step',
      'Most people get here by scanning a code at the table. Eight steps, 448 words, about four minutes.',
    );
    say(
      three,
      'first-checkpoint',
      1.8,
      'First checkpoint',
      'Here the guide stops talking: you have to make the move yourself.',
    );
    say(
      six,
      'second-checkpoint',
      1.8,
      'Second checkpoint',
      'The deal is written by hand, so that both checkpoints can be worked out and never have to be guessed.',
    );
    say(
      eight,
      'cheat-sheet',
      2.4,
      'The last island',
      'Everything else a table asks about is on a cheat sheet you can print.',
    );

    // ---- A mill: the same engine turns every step ----
    S.put(46, 118, -40, 1.4, (m) => {
      m.mat('white')
        .cyl(0.44, 1, 8, 0.3)
        .push()
        .at(0, 1, 0)
        .mat('brick')
        .cone(0.42, 0.4, 8)
        .pop()
        .push()
        .at(0, 0.14, 0.4)
        .mat('gold', 0, 0.8)
        .box(0.2, 0.26, 0.08)
        .pop();
    });
    S.mover(
      (m) => {
        for (let i = 0; i < 4; i++)
          m.push()
            .at(0, 1.02, 0.46)
            .turn('z', i * 90)
            .mat('wood')
            .box(0.08, 0.95, 0.05)
            .at(0.11, 0.24, 0)
            .mat('white', 0.4)
            .box(0.24, 0.68, 0.03)
            .pop();
        m.at(0, 0.95, 0.36).mat('wood').box(0.14, 0.14, 0.16);
      },
      S.stand(46, 118, -40, () => ({}), 1.4),
      { rotor: [1.02, 26] },
    );
    S.spot(
      'nothing-is-hand-waved',
      46,
      118,
      1.9,
      'The mill',
      'Nothing is hand-waved: every step replays a real game action through the same pure rules engine.',
    );

    // ---- Six rafts: the two teams differ in shape, not in colour ----
    for (let i = 0; i < 6; i++) {
      const a = i * 60 * RAD;
      S.mover(
        (m) => {
          if (i % 2)
            m.mat('wood', -0.2)
              .cyl(0.5, 0.14, 12)
              .at(0, 0.14, 0)
              .mat('white', 0.4)
              .cyl(0.31, 0.08, 10);
          else
            m.mat('wood', -0.2)
              .box(0.9, 0.14, 0.9)
              .at(0, 0.14, 0)
              .mat('white', 0.4)
              .box(0.54, 0.08, 0.54);
        },
        S.stand(
          -46 + Math.cos(a) * 13,
          84 + (Math.sin(a) * 13) / Math.cos(46 * RAD),
          0,
          (t) => ({
            lift: 0.012 + Math.sin(t * 1.3 + i) * 0.012,
            turn: Math.sin(t * 0.4 + i * 2) * 12,
          }),
          1.15,
        ),
      );
    }
    S.spot(
      'colour-never-carries-meaning-alone',
      -46,
      84,
      0.5,
      'Round rafts, square rafts',
      'Colour never carries meaning alone: a team is a corner shape, a suit is a glyph, and it all survives greyscale.',
    );

    // ---- One small parcel ----
    S.mover(
      (m) => {
        m.mat('wood', -0.3)
          .box(0.95, 0.12, 0.8)
          .push()
          .at(0, 0.12, 0)
          .mat('sand')
          .box(0.58, 0.44, 0.5)
          .push()
          .at(0, 0.002, 0)
          .mat('red')
          .box(0.15, 0.45, 0.51)
          .pop()
          .pop();
      },
      S.stand(
        -42,
        -58,
        30,
        (t) => ({ lift: 0.015 + Math.sin(t * 1.2) * 0.015, turn: t * 4 }),
        1.25,
      ),
    );
    S.spot(
      'small-parcel',
      -42,
      -58,
      0.8,
      'One small parcel',
      'The whole guide is 82 KB gzipped. No accounts, no backend, and no network requests once it has loaded.',
    );

    // ---- One bigger fish, and everyone who is learning from it ----
    S.mover((m) => fish(m, 'orange', 0.4, 1.5), swim(S, 40, 3, 0.03));
    for (const [lag, n, v] of [
      [8, 5, 0.6],
      [15, 6, 0.75],
    ])
      S.mover(
        (m) => school(m, n, lag * 7, v, (q, r) => fish(q, 'white', r - 0.4, 0.62)),
        swim(S, 40 - lag, 3, 0.025),
      );
    S.mover(
      (m) => boat(m.turn('y', -90), 'white'),
      S.part(swim(S, 220, -2.2, 0, 1.2), () => ({ at: [1.6, 0, 0] })),
    );
  },
};
