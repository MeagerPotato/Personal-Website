// HackGT 13: a planet that is listening. Somebody spoke here once and the ice kept it: long ridges
// run out in rings from four places, and where two voices met the rings cross.
import { fbm, ridge, noise } from '../noise.js';
import { latLon, smooth, dot, spin, norm, cross, mulS, compose, standing, RAD } from '../math.js';
import { near } from '../scene.js';
import { person } from '../models.js';

// Where, degrees from crest to crest, how loud, how far it carries. The third one is too even:
// a made-up voice.
const voices = [
  [latLon(14, 12), 7.6, 1, 34, 0],
  [latLon(-24, 122), 9, 1, 38, 0],
  [latLon(34, -112), 7.8, 0.95, 30, 1],
  [latLon(-33, -36), 7, 0.85, 28, 0],
];
// Level ground to build on: where, how wide, how high.
const pads = [
  [14, 12, 12, 0.016],
  [-24, 122, 9, 0.016],
  [34, -112, 7.5, 0.016],
  [-33, -36, 12, 0.016],
  [-6, -76, 11, 0.016],
  [50, 70, 10, 0.02],
].map(([la, lo, r, h]) => [latLon(la, lo), r, h]);
const hash = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

export default {
  id: 'hackgt-13',
  R: 6.5,
  space: 'hackathons',
  tilt: 24,
  day: 72,
  precess: 80,
  cloud: 0.07,
  air: 0.85,
  sway: 0.04,
  lamp: 'cyan',
  surface(n, s) {
    const wild = fbm(n, 2.3, 2, 12);
    let wave = 0,
      loud = 0,
      first = 99;
    for (const [c, gap, amp, far, fake] of voices) {
      const co = dot(n, c);
      if (co < 0.2) continue;
      const d0 = Math.acos(Math.min(1, co)) / RAD,
        d = d0 + (fake ? 0 : wild * 6);
      // A real voice breathes: its ridges swell and break off. The made-up one is the same all round.
      const say = fake ? 0.9 : 0.95 + 0.8 * fbm(n, 1.7, 1, 50);
      const a =
        amp *
        Math.max(0, Math.min(1.2, say)) *
        smooth(4, 10, d0) *
        Math.exp(-((d0 / far) ** 2) * 1.3);
      if (a < 0.08) continue;
      const w = Math.sin((d / gap) * 2 * Math.PI);
      wave += a * (fake ? Math.max(-0.75, Math.min(0.75, w * 2.4)) : w > 0 ? w : w * 0.75);
      loud += a;
      first = Math.min(first, d / gap);
    }
    let v = fbm(n, 1.6, 3, 63) * 0.7 + 0.02 + Math.min(loud, 1) * 0.16,
      pad = 0,
      level = 0;
    for (const [c, r, h] of pads) {
      const q = near(n, c, r * 1.6) + wild * 0.2;
      if (q > pad) {
        pad = q;
        level = h;
      }
    }
    v += Math.max(0, 0.08 - v) * smooth(0, 0.35, pad);
    pad = smooth(0.25, 0.7, pad);
    if (v < 0) {
      // The sea, with a few big floes on it.
      const floe = noise(n[0] * 4.2 + wild, n[1] * 5, n[2] * 4.2 - wild);
      if (floe > 0.3 && v < -0.03) {
        s.mat = 'cloud';
        s.tone = -0.5;
        s.h = 0.006;
        return;
      }
      s.mat = v > -0.03 ? 'shoal' : v > -0.12 ? 'sea' : 'deep';
      s.tone = v > -0.03 ? -0.2 : -0.6;
      s.wet = 1;
      return;
    }
    const crag = smooth(0.14, 0.26, v) * (1 - Math.min(1, loud * 2)) * ridge(n, 2, 2, 7);
    s.h =
      0.006 + Math.min(v, 0.2) * 0.07 + crag * 0.08 + (wave > 0 ? wave ** 1.3 : wave * 0.6) * 0.05;
    s.h += (level - s.h) * pad;
    if (pad > 0.6) {
      // The detectors stand on dark ground, so that the white of the dishes carries.
      const plaza = dot(n, voices[0][0]) > Math.cos(11 * RAD);
      s.mat = plaza ? 'slate' : 'cloud';
      s.tone = plaza ? 0.4 : -0.3;
      return;
    }
    if (wave < -0.34) {
      // Melt in the troughs: after dark the rings nearest a voice light up.
      s.mat = 'shoal';
      s.tone = -0.6;
      s.wet = 0.6;
      if (wave < -0.42 && first < 2.6) s.glow = 0.5;
      return;
    }
    s.mat =
      wave > 0.3 || crag > 0.42
        ? 'snow'
        : crag > 0.24
          ? 'steel'
          : wild + v < 0.09
            ? 'ice'
            : 'cloud';
    s.tone = wild * 1.6 + { snow: 0, steel: -0.4, ice: -0.4, cloud: -0.5 }[s.mat];
  },

  build(S) {
    // ---- Four detectors, sixteen experts: four big ears in the middle, sixteen small ones round them ----
    [
      [19, 6.4],
      [19, 17.6],
      [9, 6.6],
      [9, 17.4],
    ].forEach(([la, lo], i) => {
      S.put(la, lo, 0, 1, (m) => m.mat('slate').cyl(0.3, 0.34, 6, 0.18));
      S.mover(
        (m) => {
          m.at(0, 0.34, 0);
          ear(m, 0.72, 40);
        },
        S.stand(la, lo, 0, (t) => ({ turn: 45 * Math.sin(t * 0.21 + i * 1.7) + i * 90 + t * 3 })),
      );
    });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2,
        la = 14 + Math.sin(a) * 12.5,
        lo = 12 + (Math.cos(a) * 12.5) / Math.cos(la * RAD);
      S.put(la, lo, 0, 1, (m) =>
        m
          .mat(i % 4 ? 'iron' : 'violet', 0.4)
          .box(0.2, 0.34, 0.2)
          .at(0, 0.34, 0)
          .mat('gold', 0.2, 0.85)
          .box(0.24, 0.16, 0.24),
      );
    }
    S.spot(
      'four-detectors-and-sixteen-experts',
      14,
      12,
      1.6,
      'Four detectors, sixteen experts',
      'Four deep detectors make the score. Sixteen experts write down why.',
    );

    // ---- The first voice: a horn that hears everything ----
    S.put(-24, 122, 0, 1, (m) =>
      m.mat('slate').cyl(0.6, 0.2, 8).at(0, 0.2, 0).mat('steel').cyl(0.24, 0.46, 6, 0.16),
    );
    S.mover(
      (m) => {
        m.at(0, 0.72, 0)
          .turn('x', 52)
          .mat('gold', 0.2)
          .lathe(
            [
              [0.12, -0.6],
              [0.14, 0],
              [0.28, 0.42],
              [0.52, 0.72],
              [0.9, 0.92],
            ],
            10,
          );
        m.mat('gold', -1.2)
          .lathe(
            [
              [0.9, 0.92],
              [0.5, 0.7],
              [0.2, 0.36],
              [0, 0.3],
            ],
            10,
          )
          .at(0, 0.5, 0)
          .mat('red', 0.4, 0.95)
          .ball(0.13, 5);
      },
      S.stand(-24, 122, 0, (t) => ({ turn: t * 7 })),
    );
    S.spot(
      'hearsay',
      -24,
      122,
      1.7,
      'HEARSAY',
      '1,671 clips, one number each: how likely is it that this voice is synthetic?',
    );

    // ---- The third voice, whose rings are too even: a loudspeaker, not a mouth ----
    S.put(34, -112, 0, 1, (m) => {
      m.scale(1.3).mat('ink', 1).box(1, 1.15, 0.8);
      for (const y of [0, 180])
        for (const [h, r] of [
          [0.4, 0.33],
          [0.9, 0.17],
        ])
          m.push()
            .turn('y', y)
            .at(0, h, 0.4)
            .turn('x', 90)
            .mat('slate', 0.6)
            .cyl(r, 0.05, 8)
            .at(0, 0.05, 0)
            .mat('pink', 0.2, 0.95)
            .cyl(r * 0.5, 0.03, 6)
            .pop();
    });
    S.spot(
      'false-alarm',
      34,
      -112,
      1.5,
      'Too even to be true',
      'This voice is made up. Never accuse a real one: a false alarm costs four times a miss.',
    );

    // ---- dh squad's camp: one red hut, two tents, the four of them ----
    S.put(-34, -37, 180, 1, (m) => {
      m.scale(1.3)
        .mat('wood')
        .box(1.3, 0.56, 0.95)
        .push()
        .at(0, 0.56, 0)
        .mat('red')
        .roof(1.56, 0.56, 1.16)
        .pop();
      m.push()
        .at(0, 0, 0.48)
        .mat('gold', 0.2, 0.95)
        .box(0.32, 0.4, 0.02)
        .pop()
        .push()
        .at(0.4, 0.62, -0.25)
        .mat('slate')
        .box(0.22, 0.6, 0.22)
        .pop();
    });
    for (const [la, lo, c] of [
      [-31.5, -26, 'cyan'],
      [-38.5, -26, 'violet'],
    ])
      S.put(la, lo, 180, 1, (m) =>
        m
          .mat(c)
          .dome(0.46, 7, 0.95)
          .push()
          .at(0, 0, 0.42)
          .mat('gold', -0.6, 0.8)
          .box(0.24, 0.28, 0.08)
          .pop(),
      );
    ['cyan', 'violet', 'gold', 'red'].forEach((c, i) =>
      S.put(-26 - (i % 2), -42 + i * 3.4, 170, 1.8, (m) => person(m, c, i / 4)),
    );
    S.spot(
      'hackgt-13',
      -33,
      -36,
      1.4,
      'dh squad',
      'My team at HackGT 13, where we took on the NSA’s HEARSAY challenge.',
    );

    // ---- Reading the ice before believing it ----
    S.put(-6, -76, 180, 1, (m) => {
      m.mat('slate').box(1.1, 0.12, 1.1);
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          m.mat('gold', 0.2).beam([x * 0.44, 0, z * 0.44], [x * 0.08, 1.5, z * 0.08], 0.14);
      m.push()
        .at(0, 0.6, 0)
        .box(0.66, 0.12, 0.66)
        .pop()
        .push()
        .at(0, 1.5, 0)
        .mat('red', 0.4, 0.95)
        .box(0.2, 0.18, 0.2)
        .pop();
      // The cores, laid out in a row, from clean to noisy.
      ['ice', 'ice', 'shoal', 'sea', 'deep'].forEach((c, i) =>
        m
          .push()
          .at(1 + i * 0.3, 0.12, -0.5)
          .turn('x', 90)
          .mat(c, 0.4)
          .cyl(0.12, 1, 6)
          .pop(),
      );
    });
    S.mover(
      (m) => m.mat('iron').cyl(0.08, 0.9, 5).at(0, 0.3, 0).mat('white').box(0.34, 0.22, 0.34),
      S.stand(-6, -76, 0, (t) => ({ turn: t * 90, lift: 0.1 + 0.08 * Math.sin(t * 0.8) })),
    );
    S.spot(
      'read-the-data-before-training-anything',
      -6,
      -76,
      1.8,
      'Read the data first',
      'The test clips were about 17 dB noisier than the benchmark. Noise was what broke the detectors.',
    );

    // ---- How it went: 0.140 against 0.076, then 0.179 against 0.153 ----
    S.put(50, 70, 0, 1, (m) =>
      [
        [-0.75, 1.4, 'steel'],
        [-0.33, 0.76, 'cyan'],
        [0.33, 1.79, 'steel'],
        [0.75, 1.53, 'cyan'],
      ].forEach(([x, h, c]) =>
        m
          .push()
          .at(x, 0, 0)
          .mat(c)
          .box(0.36, h * 0.8, 0.36)
          .pop(),
      ),
    );
    S.spot(
      'results',
      50,
      70,
      1.7,
      'Shorter is better',
      'Our error cost next to the best-known detector’s: for attacks it had seen, then for new ones.',
    );

    // ---- Sledges, and woods in a few clumps ----
    for (const [lo, h, c] of [
      [-6, 0, 'red'],
      [174, 180, 'violet'],
    ])
      S.mover((m) => sledge(m, c), run(S, 0, lo, h, 2, 1.25));
    for (const [la, lo, many] of [
      [60, -66, 7],
      [36, 54, 7],
      [-60, 60, 6],
      [57, 150, 6],
      [-31, -160, 7],
      [1, -44, 6],
      [-16, 34, 6],
    ])
      for (let i = 0; i < many; i++) {
        const p = latLon(
            la + Math.cos(i * 2.4) * Math.sqrt(i) * 3,
            lo + (Math.sin(i * 2.4) * Math.sqrt(i) * 3) / Math.cos(la * RAD),
          ),
          g = S.ground(p);
        if (!g.wet)
          S.putAt(p, i * 50, 1.25 + hash(i, la) * 0.5, (m) =>
            m
              .mat('forest', i % 2 ? 0.2 : -0.3)
              .cone(0.34, 0.5, 6)
              .at(0, 0.3, 0)
              .mat(i % 3 ? 'forest' : 'snow', 0)
              .cone(0.24, 0.44, 6),
          );
      }
  },
};

/** Drives a great circle and keeps to the ground: the heights are measured once. */
export function run(S, lat, lon, heading, speed, scale = 1) {
  const n0 = latLon(lat, lon),
    [, , z] = standing(n0, heading),
    axis = cross(n0, z),
    N = 240,
    hs = [];
  for (let i = 0; i <= N; i++)
    hs.push(Math.max(0, S.ground(spin(n0, axis, (i / N) * 2 * Math.PI)).h));
  const at = (d) => {
    const u = ((((d / 360) % 1) + 1) % 1) * N,
      i = Math.floor(u);
    return S.R * (1 + hs[i] + (hs[(i + 1) % N] - hs[i]) * (u - i));
  };
  return (t) => {
    const d = t * speed,
      up = spin(n0, axis, d * RAD),
      fwd = spin(z, axis, d * RAD),
      pitch = Math.atan2(at(d + 2) - at(d - 2), S.R * 4 * RAD);
    const f = norm([0, 1, 2].map((i) => fwd[i] * Math.cos(pitch) + up[i] * Math.sin(pitch))),
      u = cross(f, cross(up, f));
    return compose(mulS(up, at(d)), [cross(u, f), u, f], scale * S.k);
  };
}
const ear = (m, r, tilt) => {
  m.push()
    .at(0, 0.08, 0)
    .turn('x', tilt)
    .mat('white', 0.4)
    .lathe(
      [
        [0, 0],
        [r * 0.62, r * 0.16],
        [r, r * 0.46],
      ],
      10,
    )
    .mat('steel')
    .lathe(
      [
        [r, r * 0.46],
        [r * 0.6, r * 0.22],
        [0, r * 0.08],
      ],
      10,
    );
  m.mat('iron')
    .box(0.1, r * 0.85, 0.1)
    .at(0, r * 0.85, 0)
    .mat('red', 0.5, 0.95)
    .ball(0.12, 5)
    .pop();
};
function sledge(m, c) {
  m.push()
    .at(0, 0.06, -0.1)
    .mat('wood', 0.4)
    .box(0.42, 0.1, 1)
    .at(0, 0.1, 0.14)
    .mat(c, 0.2)
    .box(0.4, 0.3, 0.6)
    .pop();
  m.push().at(0, 0.14, -0.46).scale(1.7);
  person(m, 'cyan', 0.8);
  m.pop();
  for (const z of [0.85, 1.25])
    m.push()
      .at(0, 0.06, z)
      .mat(z > 1 ? 'white' : 'slate')
      .box(0.18, 0.18, 0.3)
      .at(0, 0.12, 0.17)
      .box(0.15, 0.15, 0.14)
      .pop();
}
