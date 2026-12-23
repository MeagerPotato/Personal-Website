// Hackathons @ Berkeley: golden plains, red lakes, round dark woods. A hackathon runs on pizza, and
// so does this planet: the mountain ring is the crust, the lakes are the sauce.
import { fbm, ridge, noise } from '../noise.js';
import { latLon, smooth, dot, spin, norm, cross, mulS, compose, RAD } from '../math.js';
import { near } from '../scene.js';
import { boat, flag, lamp, person } from '../models.js';

const FACE = latLon(10, 18); // the middle of the pie; the crust stands in a ring round it
const CRUST = 63, ROAD = 56.5;
const cap = (la, lo, r) => [latLon(la, lo), Math.cos(r * RAD), r, la, lo];
// Mesas: flat, round, brick red. No two the same size, and never in a row.
const mesas = [
  cap(24, 6, 6.5), cap(-14, 12, 8), cap(6, 40, 5), cap(-26, 40, 4), cap(38, 36, 4.5), cap(0, -16, 4.2),
  cap(14, 116, 7.5), cap(6, 126, 4), cap(-22, 142, 8.5), cap(30, 160, 6), cap(-44, -170, 7), cap(-37, -156, 3.6), cap(20, -140, 8), cap(-14, -112, 5.5), cap(52, -120, 6), cap(-54, 110, 5),
];
const woods = [
  cap(9, 22, 8), cap(3, 31, 5), cap(-32, 22, 7), cap(20, -20, 6), cap(46, 14, 8), cap(41, 2, 5),
  cap(-2, 132, 9), cap(42, 128, 8), cap(6, 162, 9), cap(12, 174, 6), cap(-36, 164, 8), cap(2, -156, 8), cap(38, -164, 11), cap(-38, -126, 10), cap(24, -112, 7), cap(-60, 60, 9),
];
// Level ground to build on: where, how wide, how high.
const pads = [[-3, 1, 11, 0.013], [16, 142, 11, 0.014], [-16, -140, 10, 0.014], [-62, -165, 9, 0.014]].map(([la, lo, r, h]) => [latLon(la, lo), r, h]);
const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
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
  id: 'hackathons-at-berkeley', R: 9, space: 'hackathons', tilt: 17, day: 66, precess: 96, cloud: 0.13, air: 0.75, sway: 0.05,
  surface(n, s) {
    const wild = fbm(n, 5, 3, 8), d = Math.acos(Math.min(1, dot(n, FACE))) / RAD;
    const e = (d - CRUST + wild * 7) / 6.5, ring = Math.exp(-e * e);
    const w = fbm(n, 2.6, 2, 77) * 0.5, p = [n[0] + w, n[1] - w, n[2] + w * 0.6];
    let v = fbm(p, 2.1, 5, 14) * 0.6 + 0.052 + 0.04 * smooth(50, 20, d);
    v -= 0.2 * Math.exp(-(((d - 47) / 7) ** 2)) * smooth(-0.3, 0.3, noise(n[0] * 2.2, n[1] * 2.2 + 4, n[2] * 2.2)); // bays along the foot of the crust
    const m = inside(n, mesas, wild * 0.3), g = inside(n, woods, wild * 1.1);
    if (m > -0.9) v += Math.max(0, 0.08 - v) * smooth(-0.9, 0, m); // there is always ground under a mesa or a wood
    if (g > -0.3) v += Math.max(0, 0.05 - v) * smooth(-0.3, 0.1, g);
    let pad = 0, ph = 0;
    for (const [c, r, h] of pads) { const k = near(n, c, r); if (k > pad) { pad = k; ph = h; } }
    if (pad > 0) v += Math.max(0, 0.06 - v) * smooth(0, 0.4, pad);
    pad = smooth(0.12, 0.7, pad);
    const road = smooth(2.4, 1, Math.abs(d - ROAD));
    if (ring > 0.2 || road > 0.3) {
      const blister = fbm(n, 9, 3, 3), high = ring * (0.02 + 0.1 * ridge(n, 3.6, 4, 5));
      s.h = 0.008 + high;
      s.h += (0.03 - s.h) * road;
      s.mat = blister > 0.2 ? 'bark' : blister > 0.13 ? 'wood' : high > 0.052 ? 'dune' : 'clay';
      s.tone = blister > 0.13 ? 0.3 : wild * 2.4 + high * 12 - 0.6;
      if (Math.abs(d - ROAD) < 0.8) { s.mat = 'bark'; s.tone = 1; if (hash(Math.floor(n[0] * 34), Math.floor(n[1] * 34) * 7 + Math.floor(n[2] * 34)) < 0.16) s.glow = 0.5; }
      return;
    }
    if (v < 0) {
      const k = -v;
      s.mat = k < 0.014 ? 'clay' : k < 0.06 ? 'brick' : 'rust';
      s.tone = noise(n[0] * 9, n[1] * 24, n[2] * 9) * 0.6 + (k < 0.014 ? 0.6 : k < 0.06 ? -0.5 : k < 0.14 ? -0.5 : -1.3);
      s.wet = 0.8;
      return;
    }
    const hill = smooth(0.06, 0.2, v) * ridge(n, 3.1, 4, 40);
    s.h = (0.005 + Math.min(v, 0.2) * 0.06 + hill * 0.05) * (1 - pad) + ph * pad;
    if (m > 0) {
      const top = smooth(0, 0.2, m);
      s.h = 0.014 + 0.03 * top - 0.006 * smooth(0.3, 0.8, m) + wild * 0.006;
      const spice = noise(n[0] * 21, n[1] * 21, n[2] * 21);
      s.mat = spice > 0.45 ? 'clay' : top < 0.9 ? 'rust' : 'brick';
      s.tone = spice < -0.4 ? -0.8 : wild * 2.4 - 0.3;
      return;
    }
    if (g > 0 && pad < 0.5) { s.mat = 'forest'; s.tone = wild * 2 - 0.5; s.h += 0.004; return; }
    const brown = fbm(n, 4.4, 4, 61);
    if (hill > 0.62 + wild * 0.3 && pad < 0.3) { s.mat = hill > 0.66 + wild * 0.3 ? 'white' : 'stone'; s.tone = -0.7 + wild * 1.5; s.h += 0.006; return; }
    s.mat = v < 0.012 ? 'sand' : brown > 0.2 ? 'clay' : brown > 0.1 ? 'dune' : brown < -0.16 ? 'sand' : 'gold';
    s.tone = s.mat === 'gold' ? wild * 2 - 0.8 : s.mat === 'clay' ? 0.3 : wild * 2 - 0.3;
    s.h += brown * 0.012 * (1 - pad);
    if (pad > 0.1 && hash(Math.floor(n[0] * 55), Math.floor(n[1] * 55) + Math.floor(n[2] * 55) * 3) < pad * 0.3) s.glow = 0.5;
  },

  build(S) {
    const R = S.R, k = S.k;
    // ---- The hacker buses: a road along the inside of the crust, all the way round ----
    const east = norm(cross([0, 1, 0], FACE)), foot = spin(FACE, east, ROAD * RAD);
    const drive = (from, speed, scale = 1.15) => (t) => {
      const up = spin(foot, FACE, (from + t * speed) * RAD), fwd = mulS(norm(cross(FACE, up)), Math.sign(speed)), side = cross(up, fwd);
      return compose([0, 1, 2].map((i) => up[i] * R * 1.031 + side[i] * -0.02), [side, up, fwd], scale * k);
    };
    for (const from of [118, 236, 348]) S.mover((m) => bus(m, from === 236 ? 'white' : 'gold'), drive(from, 2.6));
    for (let a = 0; a < 360; a += 12) S.putAt(spin(spin(FACE, east, (ROAD - 1.5) * RAD), FACE, a * RAD), 0, 1.1, (m) => lamp(m, 0.5));
    const stop = spin(spin(FACE, east, (ROAD - 2) * RAD), FACE, 118 * RAD), sla = Math.asin(stop[1]) / RAD, slo = Math.atan2(stop[0], stop[2]) / RAD;
    S.putAt(stop, 0, 1.2, (m) => { m.mat('white').box(0.9, 0.05, 0.4).mat('steel').beam([-0.4, 0, 0], [-0.4, 0.55, 0], 0.05).beam([0.4, 0, 0], [0.4, 0.55, 0], 0.05).push().at(0, 0.55, 0).mat('violet', 0.3).box(1, 0.07, 0.5).pop(); });
    S.spot('hacker-buses', sla, slo, 1.3, 'Hacker buses', 'I plan the buses that bring everyone in. This one never stops.');

    // ---- The stage, and the camp in front of it ----
    S.put(-3, 1, 200, 1.1, (m) => {
      m.mat('ink', 0.5).box(2.3, 0.22, 1.1);
      for (const x of [-1.1, 1.1]) for (const z of [-0.5, 0.5]) m.mat('steel').beam([x, 0, z], [x, 1.35, z], 0.07);
      m.push().at(0, 1.35, 0).mat('violet', -0.4).box(2.5, 0.1, 1.3, 0.94).pop();
      m.push().at(0, 0.32, -0.46).mat('cyan', 0, 0.75).box(1.5, 0.82, 0.04).pop();
      for (let i = -3; i < 4; i++) m.push().at(i * 0.3, 1.22, 0.56).mat(i % 2 ? 'pink' : 'gold', 0.4, 0.95).box(0.1, 0.1, 0.1).pop();
      for (const x of [-1.42, 1.42]) m.push().at(x, 0, 0.3).mat('ink').box(0.26, 0.8, 0.3).pop();
      m.push().at(0.1, 0.22, 0.1); person(m, 'gold', 0.3); m.pop();
    });
    for (let i = 0; i < 26; i++) S.put(-6 - (i % 5) * 0.75 - hash(i, 2) * 0.5, 0.6 + (Math.floor(i / 5) - 2) * 1.15 - (i % 5) * 0.25 + hash(i, 3) * 0.6, 200 + i * 9, 1.15, (m) => person(m, ['violet', 'cyan', 'white', 'orange'][i % 4], hash(i, 1)));
    [[-0.5, 8.5, 'violet'], [-3.6, 9.4, 'cyan'], [-7, 8.4, 'white'], [2.4, 6.4, 'white'], [-10, 5.6, 'violet'], [3.4, 1.4, 'cyan'], [-9.6, -4.4, 'white'], [-6.2, -6, 'violet'], [-2.6, -6.4, 'white']].forEach(([la, lo, c], i) => S.put(la, lo, i * 47, 1.1, (m) => tent(m, c)));
    S.spot('hackathons-at-berkeley', -3, 1, 1.9, 'Hackathons @ Berkeley', 'The student team that runs Cal Hacks. I am its logistics director.');

    // ---- Catering: ovens, long tables, and somebody always queueing ----
    for (const [la, lo, h] of [[20, 138, 20], [21.4, 142.5, 0], [20.4, 147, -20]]) S.put(la, lo, h, 1.25, (m) => {
      m.mat('stone', -0.3).box(0.9, 0.24, 0.9).push().at(0, 0.24, 0).mat('brick', 0.2).dome(0.42, 9, 1.05).pop();
      m.push().at(0, 0.27, 0.36).mat('orange', 0, 0.95).box(0.26, 0.17, 0.12).pop().push().at(0, 0.6, -0.12).mat('stone', -0.6).box(0.13, 0.34, 0.13).pop();
    });
    for (let i = 0; i < 3; i++) S.mover((m) => { for (let j = 0; j < 3; j++) m.push().at(j * 0.06, j * 0.42, j * j * 0.05).mat('cloud', j * 0.3 - 0.6).ball(0.1 + j * 0.055, 5).pop(); }, S.stand([20, 21.4, 20.4][i], [138.4, 142.5, 146.6][i], 0, (t) => ({ lift: 0.72 + ((t * 0.22 + i * 0.37) % 1) * 0.2, turn: t * 24 + i * 90, scale: 0.85 + 0.25 * Math.sin(t * 0.9 + i * 2) })));
    for (const [la, lo] of [[16.2, 138], [16.8, 143.4], [13, 140.6], [13.4, 146]]) {
      S.put(la, lo, 8, 1.1, (m) => {
        m.mat('wood').box(1.5, 0.2, 0.34).push().at(0, 0.2, 0).mat('white', -0.4).box(1.6, 0.04, 0.42).pop();
        for (let i = 0; i < 4; i++) m.push().at(i * 0.38 - 0.57, 0.24, 0).mat(i % 2 ? 'dune' : 'brick', 0.3).box(0.24, 0.06 + (i % 3) * 0.05, 0.24).pop();
      });
      for (let i = 0; i < 5; i++) S.put(la - 1.5, lo - 2.2 + i * 1.05, 180 + i * 30, 1.1, (m) => person(m, ['cyan', 'white', 'violet'][(i + lo) % 3 | 0], hash(i, lo)));
    }
    for (const [la, lo] of [[17.6, 134], [12, 135.6], [10, 143]]) S.put(la, lo, lo * 3, 1.2, (m) => canopy(m, 'violet'));
    S.spot('catering', 17, 142, 1.5, 'Catering', 'Three days of food for more than 3,000 people, planned by me.');

    // ---- Merchandise: the warehouse and its loading yard ----
    S.put(-16, -140, 25, 1.2, (m) => {
      m.mat('white', -0.6).box(2.1, 0.62, 1.1);
      for (const x of [-0.7, 0, 0.7]) m.push().at(x, 0.62, 0).mat('slate', 0.4).roof(0.7, 0.24, 1.14).pop();
      for (const x of [-0.7, 0, 0.7]) m.push().at(x, 0, 0.553).mat(x ? 'steel' : 'gold', -0.4, x ? 0 : 0.8).box(0.46, 0.4, 0.01).pop();
      for (const [x, z, h] of [[-1.3, 0.9, 0.3], [-1, 1.1, 0.2], [1.2, 0.95, 0.42], [1.5, 0.75, 0.2]]) m.push().at(x, 0, z).mat('wood', 0.6).box(0.28, h, 0.28).pop();
    });
    S.mover((m) => truck(m), S.hover(-16, -140, 0.01, 1.62, 9, { bob: 0 }));
    S.put(-21.5, -133, 20, 1.2, (m) => {
      m.mat('steel').beam([-0.8, 0, 0], [-0.8, 0.62, 0], 0.045).beam([0.8, 0, 0], [0.8, 0.62, 0], 0.045).beam([-0.8, 0.6, 0], [0.8, 0.6, 0], 0.03);
      ['violet', 'white', 'cyan', 'gold', 'violet'].forEach((c, i) => m.push().at(i * 0.3 - 0.6, 0.24, 0).mat(c).sway(0.35).slab([[-0.09, 0], [0.09, 0], [0.09, 0.2], [0.15, 0.2], [0.13, 0.33], [-0.13, 0.33], [-0.15, 0.2], [-0.09, 0.2]], 0.03).pop().sway(0));
    });
    S.spot('merchandise', -16, -140, 1.6, 'Merchandise', 'Sourced end to end, from vendor quotes to delivery.');

    // ---- What nobody notices ----
    S.put(-62, -165, 0, 1.15, (m) => {
      m.mat('stone', -0.4).box(0.8, 0.36, 0.6).push().at(0, 0.36, 0).mat('slate').roof(0.9, 0.24, 0.7).pop();
      for (const [x, z] of [[1, -0.2], [1.3, -0.2], [1, 0.1], [1.3, 0.1]]) m.mat('steel', -0.6).beam([x, 0, z], [x * 0.96 + 0.045, 0.7, z * 0.9], 0.045);
      m.push().at(1.15, 0.7, -0.05).mat('white').cyl(0.27, 0.3, 8).at(0, 0.3, 0).mat('violet').cone(0.3, 0.16, 8).pop();
      m.push().at(-0.8, 0, 0.2).mat('gold', -0.4).box(0.4, 0.26, 0.26).at(0.1, 0.26, 0).mat('iron').box(0.06, 0.2, 0.06).pop();
    });
    for (const [la, lo, c] of [[-58, -158, 'cyan'], [-65, -152, 'violet'], [-59, -176, 'white']]) S.put(la, lo, lo, 1.1, (m) => tent(m, c));
    S.spot('behind-the-scenes', -62, -165, 1.4, 'Behind the scenes', 'I handle the parts nobody notices until they go wrong.');

    // ---- The mesa with a view ----
    S.put(24, 6, 0, 1, (m) => flag(m, 0.95, 'violet'));
    for (let i = 0; i < 4; i++) S.put(24 + Math.cos(i * 1.8) * 2.2, 6 + Math.sin(i * 1.8) * 2.2, i * 110, 1.15, (m) => person(m, ['white', 'cyan'][i % 2], i / 4));
    S.spot('pizza', 24, 6, 1.2, 'Look again', 'Crust mountains, sauce lakes, basil woods. Hackathons run on pizza.');

    // ---- Basil woods, boats, a courier in the air ----
    woods.forEach(([, , r, la, lo], i) => S.scatter({ count: Math.round(r * r * 1.05), seed: 20 + i, lat: la, lon: lo, reach: r * 1.15, where: (g) => g.mat === 'forest', size: [0.8, 1.35] }, basil));
    S.scatter({ count: 420, seed: 5, where: (g, n, q) => (g.mat === 'gold' || g.mat === 'sand' || g.mat === 'dune') && q < 0.42, size: [0.6, 1] }, (m, q) => basil(m, q * 2));
    [[30, -8, 30, 'white'], [-14, 34, 200, 'gold'], [-26, 122, 80, 'white'], [-2, -132, 310, 'white'], [2, 100, 120, 'violet']].forEach(([la, lo, h, c]) => {
      if (S.ground(latLon(la, lo)).wet) S.mover((m) => boat(m, c), S.stand(la, lo, h, (t) => ({ lift: Math.sin(t * 1.3 + lo) * 0.02, turn: Math.sin(t * 0.13 + la) * 25 })));
    });
    S.mover((m) => {
      m.mat('ink', 1).box(0.3, 0.09, 0.3).mat('steel');
      for (const x of [-1, 1]) for (const z of [-1, 1]) m.beam([0, 0.05, 0], [x * 0.32, 0.09, z * 0.32], 0.05).push().at(x * 0.32, 0.1, z * 0.32).cyl(0.17, 0.02, 6).pop();
      m.push().at(0, -0.12, 0).mat('dune', 0.4).box(0.34, 0.1, 0.34).pop().push().at(0, 0.09, 0.16).mat('red', 0.4, 0.95).box(0.06, 0.05, 0.05).pop();
    }, S.circle(16, 142, 250, 1.5, 7, { bob: 0.08 }));
  },
};

export const wheels = (m, xs, w, r = 0.09) => { for (const z of xs) for (const x of [-w, w]) m.push().at(x, r, z).turn('z', 90).mat('ink', -0.5).cyl(r, 0.05, 6).pop(); };
export const bus = (m, c) => {
  wheels(m, [-0.36, 0.34], 0.2);
  m.push().at(0, 0.08, 0).mat(c, 0.2).box(0.42, 0.36, 1.16).at(0, 0.36, 0).mat('white').box(0.38, 0.05, 1.08).pop();
  for (const x of [-0.212, 0.212]) m.push().at(x, 0.24, 0).mat('ink', 0.4).box(0.006, 0.13, 0.98).pop();
  for (const x of [-0.214, 0.214]) for (let i = 0; i < 4; i++) m.push().at(x, 0.25, i * 0.25 - 0.37).mat('cyan', 0.6, 0.7).box(0.006, 0.1, 0.16).pop();
  m.push().at(0, 0.24, 0.583).mat('cyan', 0.4, 0.6).box(0.34, 0.14, 0.006).pop();
  for (const x of [-0.14, 0.14]) m.push().at(x, 0.13, 0.585).mat('gold', 1, 0.95).box(0.07, 0.06, 0.01).pop();
};
const truck = (m) => {
  wheels(m, [-0.24, 0.28], 0.17);
  m.push().at(0, 0.08, -0.1).mat('white').box(0.38, 0.4, 0.62).pop().push().at(0, 0.08, 0.34).mat('violet').box(0.36, 0.26, 0.24, 0.85).pop();
  for (const x of [-0.11, 0.11]) m.push().at(x, 0.12, 0.465).mat('gold', 1, 0.95).box(0.06, 0.05, 0.01).pop();
};
const tent = (m, c) => m.mat(c, -0.1).roof(0.62, 0.42, 0.74).push().at(0, 0, 0.374).mat('ink').face([[-0.12, 0, 0], [0.12, 0, 0], [0, 0.26, 0]]).pop();
export const canopy = (m, c) => {
  for (const x of [-0.38, 0.38]) for (const z of [-0.38, 0.38]) m.mat('steel').beam([x, 0, z], [x, 0.44, z], 0.04);
  m.push().at(0, 0.44, 0).mat(c).box(0.92, 0.1, 0.92).at(0, 0.1, 0).turn('y', 45).mat('white').cone(0.64, 0.3, 4).pop();
};
/** A round bush: basil, seen from a bus. */
const basil = (m, k) => m.mat('forest', k * 1.6 - 0.6).sway(0.2).lathe([[0.2, 0], [0.32, 0.2], [0, 0.46]], 5).sway(0);
