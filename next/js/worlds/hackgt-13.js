// HackGT 13: a planet that is listening. Somebody spoke here once and the ice kept it: long ridges
// run out in rings from four places, and where two voices met the rings cross.
import { fbm, ridge, noise } from '../noise.js';
import { latLon, smooth, dot, spin, norm, cross, mulS, compose, standing, RAD } from '../math.js';
import { near } from '../scene.js';
import { dish, flag, lamp, person, pine } from '../models.js';

// Where, degrees from crest to crest, how loud, how far it carries. The third one is too even:
// a made-up voice.
const voices = [[latLon(14, 12), 5.6, 1, 34, 0], [latLon(-24, 122), 7.4, 0.95, 38, 0], [latLon(34, -112), 6.4, 0.9, 30, 1], [latLon(-48, -36), 5, 0.8, 26, 0]];
// Level ground to build on: where, how wide, how high.
const pads = [[14, 12, 9, 0.016], [-24, 122, 8, 0.016], [34, -112, 7, 0.016], [-48, -36, 9, 0.016], [-6, -78, 8, 0.016], [52, 72, 8, 0.02]].map(([la, lo, r, h]) => [latLon(la, lo), r, h]);
const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
export default {
  id: 'hackgt-13', R: 6.5, space: 'hackathons', tilt: 24, day: 72, precess: 80, cloud: 0.08, air: 0.85, sway: 0.04, lamp: 'cyan',
  surface(n, s) {
    const wild = fbm(n, 4, 3, 12), fine = fbm(n, 13, 2, 3);
    let wave = 0, loud = 0;
    for (const [c, gap, amp, far, fake] of voices) {
      const co = dot(n, c);
      if (co < 0.2) continue;
      const d0 = Math.acos(Math.min(1, co)) / RAD, d = d0 + (fake ? 0 : wild * 9);
      // A real voice breathes: its ridges swell and break off. The made-up one is the same all round.
      const say = fake ? 0.85 : 0.75 + 1.1 * fbm(n, 2.3, 2, 50) + 0.45 * noise(d0 * 0.16 + gap, gap * 3, 1.5);
      const a = amp * Math.max(0, say) * smooth(3.5, 9, d0) * Math.exp(-((d0 / far) ** 2) * 1.3);
      if (a < 0.02) continue;
      const w = Math.sin((d / gap) * 2 * Math.PI);
      wave += a * (fake ? (w > 0 ? 0.8 : -0.8) : w > 0 ? w : w * 0.7);
      loud += a;
    }
    let v = fbm(n, 1.7, 5, 63) * 0.7 + 0.015 + Math.min(loud, 1) * 0.13;
    let pad = 0, level = 0;
    for (const [c, r, h] of pads) { const q = near(n, c, r * 1.6) + (wild + fine) * 0.35; if (q > pad) { pad = q; level = h; } }
    v += Math.max(0, 0.08 - v) * smooth(0, 0.35, pad);
    pad = smooth(0.25, 0.7, pad);
    if (v < 0) {
      // The sea, half frozen: dark leads between the floes.
      const k = -v, floe = noise(n[0] * 8 + wild, n[1] * 10, n[2] * 8 - wild) + noise(n[0] * 19, n[1] * 19, n[2] * 19) * 0.35;
      if (floe > 0.12 + k * 1.6 && k > 0.012) { s.mat = floe > 0.3 + k ? 'cloud' : 'ice'; s.tone = -0.6 + wild; s.h = 0.004; return; }
      s.mat = k < 0.014 ? 'foam' : k < 0.06 ? 'shoal' : k < 0.16 ? 'sea' : 'deep';
      s.tone = noise(n[0] * 9, n[1] * 22, n[2] * 9) * 0.6 - (k < 0.014 ? 0.8 : 1);
      s.wet = 1;
      return;
    }
    const crag = smooth(0.16, 0.3, v) * (1 - Math.min(1, loud * 1.6)) * ridge(n, 3, 4, 7);
    s.h = 0.006 + Math.min(v, 0.2) * 0.07 + wild * 0.01 + crag * 0.075 + (wave > 0 ? wave ** 1.4 : wave * 0.6) * 0.045;
    s.h += (level - s.h) * pad;
    if (pad > 0.6) { s.mat = 'cloud'; s.tone = wild * 2 - 0.8; return; }
    if (wave < -0.36) {
      // Melt in the troughs: after dark the rings light up.
      s.mat = 'shoal'; s.tone = -1.2 + wild; s.wet = 0.7;
      if (hash(Math.floor(n[0] * 46), Math.floor(n[1] * 46) + Math.floor(n[2] * 46) * 3) < loud * 0.5) s.glow = 0.5;
      return;
    }
    if (crag > 0.36 + wild * 0.3 && crag < 0.58) { s.mat = 'slate'; s.tone = wild * 2; return; }
    s.mat = wave > 0.3 || crag > 0.5 ? 'snow' : wave < -0.1 || fine * 0.4 + wild + v * 0.5 < 0.07 ? 'ice' : 'cloud';
    s.tone = wild * 2.4 + fine * 0.8 - (s.mat === 'ice' ? 0.7 : 0.9);
  },

  build(S) {
    const { R, k } = S;
    // ---- Four detectors, sixteen experts: four big ears in the middle, sixteen small ones round them ----
    [[16.5, 9, 0], [16.8, 15, 1], [11.6, 9.4, 2], [11.8, 15.2, 3]].forEach(([la, lo, i]) => {
      S.put(la, lo, 0, 1, (m) => m.mat('steel', -1).cyl(0.3, 0.12, 8).at(0, 0.12, 0).mat('slate').cyl(0.15, 0.42, 6, 0.1));
      S.mover((m) => { m.at(0, 0.52, 0).mat('iron').box(0.14, 0.16, 0.14).at(0, 0.12, 0.04); dish(m, 0.58, 46); }, S.stand(la, lo, 0, (t) => ({ turn: 40 * Math.sin(t * 0.21 + i * 1.7) + i * 90 + t * 3 })));
    });
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, la = 14 + Math.sin(a) * 9.4, lo = 12 + (Math.cos(a) * 9.4) / Math.cos(la * RAD);
      S.put(la, lo, 90 - (a / RAD), 1, (m) => {
        m.mat('iron').box(0.05, 0.42, 0.05).at(0, 0.4, 0).turn('x', 62).mat('white', -0.4).cone(0.15, 0.09, 6).at(0, 0.1, 0).mat(i % 5 ? 'cyan' : 'gold', 0.5, 0.95).box(0.06, 0.06, 0.06);
      });
    }
    S.spot('four-detectors-and-sixteen-experts', 14, 12, 1.6, 'Four detectors, sixteen experts', 'Four deep detectors make the score. Sixteen experts write down why.');

    // ---- The first voice: a horn that hears everything ----
    S.put(-24, 122, 0, 1, (m) => m.mat('slate', -0.4).cyl(0.62, 0.14, 10).at(0, 0.14, 0).mat('steel', -0.8).cyl(0.2, 0.5, 6, 0.13));
    S.mover((m) => {
      m.at(0, 0.62, 0).turn('x', 58).mat('gold', -0.9).lathe([[0.07, -0.55], [0.09, 0], [0.17, 0.42], [0.36, 0.72], [0.66, 0.9]], 10);
      m.mat('ink', 0.6).lathe([[0.66, 0.9], [0.34, 0.7], [0.12, 0.36], [0, 0.3]], 10);
      m.at(0, 0.4, 0).mat('red', 0.4, 0.95).box(0.08, 0.08, 0.08);
    }, S.stand(-24, 122, 0, (t) => ({ turn: t * 7 })));
    S.spot('hearsay', -24, 122, 1.7, 'HEARSAY', '1,671 clips, one number each: how likely is it that this voice is synthetic?');

    // ---- The third voice, whose rings are too even ----
    S.put(34, -112, 0, 1, (m) => {
      m.mat('ink', 0.8).box(0.9, 0.1, 0.9).at(0, 0.1, 0);
      for (let i = 0; i < 4; i++) m.push().turn('y', i * 90).at(0, 0.05, 0.12).mat('slate', 0.2).box(0.42, 0.5, 0.2).at(0, 0.25, 0.1).turn('x', 90).mat('ink').cyl(0.15, 0.01, 8).at(0, 0.012, 0).mat('pink', 0.2, 0.95).cyl(0.06, 0.01, 6).pop();
      m.at(0, 0.55, 0).mat('steel').box(0.05, 1, 0.05).at(0, 1, 0).mat('pink', 0.4, 0.95).box(0.1, 0.1, 0.1);
    });
    S.spot('false-alarm', 34, -112, 1.9, 'Too even to be true', 'This voice is made up. Never accuse a real one: a false alarm costs four times a miss.');

    // ---- dh squad's camp ----
    S.put(-48, -36, 25, 1.15, (m) => {
      m.mat('red', -0.9).box(1.05, 0.42, 0.72).push().at(0, 0.42, 0).mat('snow', -0.5).roof(1.2, 0.36, 0.84).pop();
      m.push().at(-0.22, 0.12, 0.365).mat('gold', 0.2, 0.95).box(0.2, 0.18, 0.01).at(0.48, -0.1, 0).mat('ink').box(0.2, 0.32, 0.01).pop();
      m.push().at(0.32, 0.5, -0.1).mat('slate').box(0.13, 0.42, 0.13).pop();
    });
    for (const [la, lo, c] of [[-44.5, -31, 'cyan'], [-52, -32, 'violet'], [-51, -43, 'gold']]) S.put(la, lo, lo * 5, 1, (m) => { m.mat(c, -0.6).dome(0.34, 7, 0.9).push().at(0, 0, 0.3).mat('ink').box(0.18, 0.2, 0.08).pop(); });
    S.put(-45, -39, 0, 1, (m) => flag(m, 0.95, 'violet'));
    [[-50, -36.5, 'cyan'], [-49.4, -34.4, 'violet'], [-50.2, -39, 'gold'], [-46, -34, 'red']].forEach(([la, lo, c], i) => S.put(la, lo, i * 80, 1.15, (m) => person(m, c, i / 4)));
    S.spot('hackgt-13', -48, -36, 1.4, 'dh squad', 'My team at HackGT 13, where we took on the NSA’s HEARSAY challenge.');

    // ---- Reading the ice before believing it ----
    S.put(-6, -78, 0, 1, (m) => {
      m.mat('slate', -0.2).box(1, 0.08, 1);
      for (const x of [-1, 1]) for (const z of [-1, 1]) m.mat('gold', -1).beam([x * 0.4, 0, z * 0.4], [x * 0.06, 1.5, z * 0.06], 0.05);
      for (const y of [0.5, 0.95]) { const e = 0.4 - y * 0.226; m.mat('gold', -1.4).beam([-e, y, e], [e, y, e], 0.035).beam([-e, y, -e], [e, y, -e], 0.035).beam([e, y, -e], [e, y, e], 0.035).beam([-e, y, -e], [-e, y, e], 0.035); }
      m.push().at(0, 1.5, 0).mat('red', 0.4, 0.95).box(0.09, 0.09, 0.09).pop();
      // The cores, laid out in a row: a clean one, and noisier and noisier ones.
      for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) m.push().at(0.85 + i * 0.17, 0.05, j * 0.2 - 0.4).turn('x', 90).mat(['ice', 'shoal', 'sea'][Math.floor(hash(i, j) * (0.6 + i * 0.5)) % 3], -0.4).cyl(0.06, 0.18, 5).pop();
    });
    S.mover((m) => m.mat('iron').cyl(0.035, 0.9, 5).at(0, 0.5, 0).mat('steel').cyl(0.1, 0.2, 6), S.stand(-6, -78, 0, (t) => ({ turn: t * 160, lift: 0.1 + 0.07 * Math.sin(t * 0.8) })));
    S.spot('read-the-data-before-training-anything', -6, -78, 1.9, 'Read the data first', 'The test clips were about 17 dB noisier than the benchmark. Noise was what broke the detectors.');

    // ---- How it went ----
    S.put(52, 72, 0, 1, (m) => {
      [[-0.5, 1.4, 'steel'], [-0.2, 0.76, 'cyan'], [0.32, 1.79, 'steel'], [0.62, 1.53, 'cyan']].forEach(([x, h, c]) => m.push().at(x, 0, 0).mat(c, -0.8).box(0.22, h * 0.8, 0.22, 0.94).pop());
      m.mat('slate').box(1.6, 0.06, 0.6);
    });
    S.spot('results', 52, 72, 1.7, 'Shorter is better', 'Our error cost next to the best-known detector’s: for attacks it had seen, then for new ones.');

    // ---- Lights in the north ----
    for (const [lat, dir, from, sweep] of [[66, 1.1, 0, 200], [57, -0.8, 150, 130]])
      S.mover((m) => {
        const n = 90, foot = (i, y) => { const u = i / n, wav = Math.sin(u * 17 + from) * 4 + Math.sin(u * 7) * 3.4; return mulS(latLon(lat + wav, from + u * sweep), R + (1.7 + y) * k); };
        const tall = (i) => Math.sin((i / n) * Math.PI) ** 0.7 * (0.8 + 0.35 * Math.sin(i * 0.31) * Math.sin(i * 0.17 + from));
        for (let i = 0; i < n; i++) {
          let y0 = 0, y1 = 0;
          const a = tall(i), b = tall(i + 1);
          for (const [h, c, tone, glow] of [[0.13, 'cyan', 1, 0.95], [0.42, 'green', 0.4, 0.6], [0.5, 'violet', 1, 0]]) {
            m.mat(c, tone, glow).face(c === 'violet' ? [foot(i, y0), foot(i + 1, y1), foot(i + 0.5, y0 + h * a * (0.6 + hash(i, from) * 0.8))] : [foot(i, y0), foot(i + 1, y1), foot(i + 1, y1 + h * b), foot(i, y0 + h * a)]);
            y0 += h * a; y1 += h * b;
          }
        }
      }, ((d) => (t) => { const a = t * d * RAD, c = Math.cos(a), z = Math.sin(a); return compose([0, 0, 0], [[c, 0, -z], [0, 1, 0], [z, 0, c]]); })(dir), { twoSided: true });

    // ---- Sledges, firs, a snow cat's lamps ----
    for (const [la, lo, h, v, c] of [[6, 40, 70, 2.1, 'red'], [-34, -80, 120, 1.7, 'violet']]) S.mover((m) => sledge(m, c), run(S, la, lo, h, v));
    S.scatter({ count: 700, seed: 3, where: (g, n, q) => (g.mat === 'cloud' || g.mat === 'ice') && g.h > 0.004 && g.h < 0.03 && fbm(n, 2.6, 2, 90) > 0.13, size: [0.7, 1.15] }, (m, q) => { pine(m, q); });
    for (const [c] of voices.slice(0, 4)) for (let i = 0; i < 5; i++) { const p = spin(spin(c, norm(cross(c, [0, 1, 0])), 3.2 * RAD), c, i * 72 * RAD); S.putAt(p, 0, 1, (m) => lamp(m, 0.42)); }
  },
};

/** Drives a great circle and keeps to the ground: the heights are measured once. */
export function run(S, lat, lon, heading, speed, scale = 1) {
  const n0 = latLon(lat, lon), [, , z] = standing(n0, heading), axis = cross(n0, z), N = 240, hs = [];
  for (let i = 0; i <= N; i++) hs.push(Math.max(0, S.ground(spin(n0, axis, (i / N) * 2 * Math.PI)).h));
  const at = (d) => { const u = ((((d / 360) % 1) + 1) % 1) * N, i = Math.floor(u); return S.R * (1 + hs[i] + (hs[(i + 1) % N] - hs[i]) * (u - i)); };
  return (t) => {
    const d = t * speed, up = spin(n0, axis, d * RAD), fwd = spin(z, axis, d * RAD), pitch = Math.atan2(at(d + 2) - at(d - 2), S.R * 4 * RAD);
    const f = norm([0, 1, 2].map((i) => fwd[i] * Math.cos(pitch) + up[i] * Math.sin(pitch))), u = cross(f, cross(up, f));
    return compose(mulS(up, at(d)), [cross(u, f), u, f], scale * S.k);
  };
}
function sledge(m, c) {
  for (const x of [-0.13, 0.13]) m.mat('wood').beam([x, 0.03, -0.42], [x, 0.03, 0.36], 0.05);
  m.push().at(0, 0.07, -0.1).mat('wood', 0.5).box(0.3, 0.06, 0.62).at(0, 0.06, 0.1).mat(c, -0.6).box(0.26, 0.16, 0.34).pop();
  m.push().at(0, 0.1, -0.36);
  person(m, c, 0.8);
  m.pop().push().at(0.16, 0.12, 0.2).mat('gold', 0.4, 0.95).box(0.07, 0.09, 0.07).pop();
  for (const [x, z] of [[-0.1, 0.72], [0.1, 0.78], [0, 1.05]]) m.push().at(x, 0.05, z).mat(z > 1 ? 'white' : 'slate', -0.3).box(0.08, 0.1, 0.22).at(0, 0.08, 0.12).box(0.08, 0.08, 0.09).pop();
  m.mat('ink').beam([0, 0.1, 0.36], [0, 0.1, 1], 0.02);
}
