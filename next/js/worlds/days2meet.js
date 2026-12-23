// Days2Meet: gentle farmland, and a poll once you look twice. On one side the hedges run in narrow
// columns, days across and hours down; on the other the fields are whole days, a month of them. The
// more people are free, the greener the field, and every footpath leads to the best one.
import { fbm, noise } from '../noise.js';
import { latLon, smooth, clamp, dot, cross, norm, mulS, compose, RAD } from '../math.js';
import { near } from '../scene.js';
import { pine, tree, house, person, boat } from '../models.js';

const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const at = {
  best: latLon(22, 8), clock: latLon(-13, 38), gate: latLon(37, -46), store: latLon(-27, -34), mill: latLon(3, -76),
  autumn: latLon(12, 172), planner: latLon(-24, 128), sea: latLon(-58, 70), mere: latLon(33, 74), loch: latLon(-22, -128), top: latLon(84, 0),
};
const flat = [[at.best, 8, 0.016], [at.clock, 9, 0.014], [at.gate, 8, 0.016], [at.store, 8, 0.016], [at.planner, 7, 0.026]];

// ---- footpaths: from the villages and farms to the best field ----
const arc = (a, b) => ({ a, b, n: norm(cross(a, b)), mid: norm([a[0] + b[0], a[1] + b[1], a[2] + b[2]]), cos: Math.cos((Math.acos(dot(a, b)) / 2) * 1.02) });
const paths = [at.clock, at.gate, at.store, latLon(46, 30), latLon(12, 58), latLon(2, -30)].map((p) => arc(p, at.best));
const onPath = (n) => {
  let d = 9;
  for (const p of paths) if (dot(n, p.mid) > p.cos) d = Math.min(d, Math.abs(dot(n, p.n) / RAD + noise(n[0] * 5, n[1] * 5, n[2] * 5) * 2.4 * Math.min(1, (1 - Math.max(dot(n, p.a), dot(n, p.b))) * 40)));
  return d;
};
// ---- the two rivers, by longitude ----
const west = (lat) => -84 + 9 * Math.sin(lat / 11) + 4 * Math.sin(lat / 5.3 + 1);
const east = (lat) => 100 + 10 * Math.sin(lat / 13 + 2) + 4 * Math.sin(lat / 6);

/** How many are free, 0 to 1: best round one field, with a second and a third choice elsewhere. */
const free = (n, k) => 1.05 * near(n, at.best, 34) + 0.62 * near(n, at.clock, 26) + 0.5 * near(n, at.gate, 24) + 0.62 * near(n, at.autumn, 38) + 0.5 * near(n, at.planner, 26) + (k - 0.5) * 0.62 + 0.26;

// ---- going somewhere on foot: also used by robotics and model-rocketry ----
/** A pose that walks through unit vectors `pts` over the ground: there and back, or round if `loop`. */
export function trail(S, pts, degPerSec, { loop = false, wait = 0, phase = 0, scale = 1, lift = 0 } = {}) {
  const P = [], stops = loop ? [...pts, pts[0]] : pts;
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i], b = stops[i + 1], k = Math.max(1, Math.ceil(Math.acos(clamp(dot(a, b), -1, 1)) / RAD));
    for (let j = 0; j < k; j++) P.push(norm([0, 1, 2].map((c) => a[c] + ((b[c] - a[c]) * j) / k)));
  }
  P.push(stops.at(-1));
  const h = P.map((n) => S.ground(n).h), at = [0];
  for (let i = 1; i < P.length; i++) at.push(at[i - 1] + Math.acos(clamp(dot(P[i - 1], P[i]), -1, 1)) / RAD);
  const all = at.at(-1), leg = all / degPerSec + wait, round = loop ? all / degPerSec : leg * 2;
  return (t) => {
    let u = (((t + phase * round) % round) + round) % round, back = false;
    if (!loop && u > leg) { u -= leg; back = true; }
    let d = Math.min(all, u * degPerSec), i = 1;
    if (back) d = all - d;
    while (i < P.length - 1 && at[i] < d) i++;
    const f = (d - at[i - 1]) / (at[i] - at[i - 1] || 1), up = norm([0, 1, 2].map((c) => P[i - 1][c] + (P[i][c] - P[i - 1][c]) * f));
    const go = norm([0, 1, 2].map((c) => (P[i][c] - P[i - 1][c]) * (back ? -1 : 1))), x = norm(cross(up, go));
    return compose(mulS(up, S.R * (1 + h[i - 1] + (h[i] - h[i - 1]) * f) + lift), [x, up, cross(x, up)], scale * S.k);
  };
}
/** A footpath as it was painted, from its far end to the best field. */
const along = (p, short = 0.93) => Array.from({ length: 14 }, (_, i) => {
  let n = norm([0, 1, 2].map((c) => p.a[c] + ((p.b[c] - p.a[c]) * i * short) / 13));
  for (let k = 0; k < 2; k++) {
    const d = dot(n, p.n) + noise(n[0] * 5, n[1] * 5, n[2] * 5) * 2.4 * RAD * Math.min(1, (1 - Math.max(dot(n, p.a), dot(n, p.b))) * 40);
    n = norm([0, 1, 2].map((c) => n[c] - p.n[c] * d));
  }
  return n;
});

// ---- things ----
const bush = (m, k, mat = 'forest') => m.push().at(0, 0.12, 0).mat(mat, k * 1.4 - 0.5).sway(0.15).ball(0.2 + k * 0.08, 5, 0.9).pop().sway(0);
const barn = (m, wall = 'brick') => {
  m.mat(wall).box(0.7, 0.42, 1);
  m.push().at(0, 0.42, 0).mat(wall === 'brick' ? 'stone' : 'brick', -0.6).roof(0.84, 0.36, 1.1).pop();
  m.push().at(0, 0.02, 0.505).mat('white', -0.6).box(0.3, 0.3, 0.01).pop();
  m.push().at(0.6, 0, -0.2).mat('stone').cyl(0.17, 0.82, 7).at(0, 0.82, 0).mat('slate', 0.6).dome(0.17, 7).pop();
};
const bale = (m) => m.push().at(-0.12, 0.13, 0).turn('z', -90).mat('gold', -0.6).cyl(0.13, 0.24, 7).pop();
const tent = (m, mat) => m.mat(mat).roof(0.55, 0.42, 0.7).push().at(0, 0.02, 0.356).mat('ink').face([[-0.1, 0, 0], [0.1, 0, 0], [0, 0.26, 0]]).pop();
const mill = (m) => {
  m.mat('white', -0.3).cyl(0.34, 1.05, 8, 0.22).push().at(0, 1.05, 0).mat('brick', -0.2).dome(0.25, 8, 0.9).pop();
  m.push().at(0, 0.02, 0.33).mat('wood', -0.5).box(0.16, 0.26, 0.04).pop().push().at(0, 0.55, 0.29).mat('gold', 0, 0.8).box(0.1, 0.12, 0.02).pop();
};
const sails = (m) => {
  for (let i = 0; i < 4; i++) m.push().at(0, 1.02, 0.34).turn('z', i * 90 + 20).mat('wood').box(0.035, 0.8, 0.03).at(0.075, 0.18, 0).mat('white', 0.4).box(0.13, 0.6, 0.015).pop();
};

export default {
  id: 'days2meet', R: 9, tilt: 17, day: 64, precess: 90, cloud: 0.17, sway: 0.05,
  surface(n, s) {
    s.kind = '';
    const lat = Math.asin(n[1]) / RAD, lon = Math.atan2(n[0], n[2]) / RAD, cl = Math.cos(lat * RAD);
    const roll = fbm(n, 2.5, 3, 3), wild = fbm(n, 6, 3, 9), fell = fbm(n, 2.7, 2, 12);
    const rd = Math.min(Math.abs(lon - west(lat)), Math.abs(lon - east(lat))) * cl - (1.1 + smooth(10, -45, lat) * 1.6);
    let v = 0.2 + roll * 0.42 + wild * 0.12 - 0.62 * near(n, at.sea, 62) - 0.5 * near(n, at.mere, 20) - 0.62 * near(n, at.loch, 32) + 0.35 * near(n, at.planner, 24) + 0.3 * near(n, at.clock, 20) + 0.2 * near(n, at.store, 16);
    const dry = v > 0;
    v = Math.min(v, rd * 0.02);
    if (v < 0) {
      s.mat = v > -0.012 ? 'foam' : v > -0.05 ? 'shoal' : 'sea';
      if (dry) s.mat = rd > -0.6 ? 'shoal' : 'sea';
      s.tone = noise(n[0] * 9, n[1] * 26, n[2] * 9) * 0.5;
      s.wet = 0.8;
      return;
    }
    // Rolling country, and high moors round the top.
    const moor = smooth(50, 66, lat + roll * 26), down = smooth(0.02, 0.36, fell - 0.3 * near(n, at.best, 30));
    let h = (0.008 + (roll + 0.4) * 0.016 + down * (0.042 + wild * 0.02) + moor * (0.02 + wild * 0.05)) * smooth(-0.01, 0.12, v) + 0.003, pad = 0;
    for (const [c, r, ph] of flat) { const k = smooth(0.1, 0.7, near(n, c, r)); h += (ph - h) * k; pad = Math.max(pad, k); }
    s.h = h;
    if (v < 0.012 && rd > 1) { s.mat = 'sand'; return; }
    if (moor > 0.5 || lat < -66) {
      const cold = lat > 0 ? lat + wild * 30 : -lat - 14 + wild * 20;
      s.mat = cold > 74 ? 'snow' : wild > 0.05 ? 'forest' : 'moss';
      s.tone = wild * 1.6;
      return;
    }
    if (onPath(n) < 0.42) { s.mat = 'sand'; s.tone = 0.2; s.kind = 'path'; s.glow = hash(Math.floor(n[0] * 34), Math.floor(n[1] * 34)) > 0.8 ? 0.5 : 0; return; }
    const heart = near(n, at.best, 7.5);
    if (near(n, at.clock, 7) > 0.1 && hash(Math.floor(n[0] * 60), Math.floor(n[1] * 60)) > 0.62) s.glow = 0.5;
    if (heart > 0.05) { s.mat = heart > 0.62 ? 'meadow' : 'green'; s.tone = heart > 0.62 ? 0.7 : 0.6; return; }
    // Woods and commons, left as they were. The fields go round them.
    if (down > 0.5 + wild * 0.5) { s.mat = down > 0.86 + wild * 0.3 ? 'moss' : 'grass'; s.tone = wild * 2.4 + 0.1; s.kind = 'down'; return; }
    const wood = fbm(n, 3.1, 3, 40) + moor * 0.3 - pad * 0.4 - 0.2 * near(n, at.best, 22);
    if (wood > 0.14) { s.mat = 'forest'; s.tone = wild * 1.4 - 0.2; s.kind = 'wood'; return; }
    if (rd < 1.6 + wild * 3) { s.mat = 'meadow'; s.tone = wild * 2 - 0.2; s.kind = 'bank'; return; }
    // The fields. Their lines bend with the land.
    const month = lon > east(lat) || lon < west(lat), W = month ? 13 : 7.6, H = month ? 11 : 5.4;
    const x = (lon + 360 * (lon < -100) + 11 * noise(n[0] * 1.7, n[1] * 1.7 + 4, n[2] * 1.7) + 1.6 * wild) / W, y = (lat + 11 * noise(n[0] * 1.9 + 9, n[1] * 1.9, n[2] * 1.9) + 1.6 * wild) / H;
    const i = Math.floor(x), j = Math.floor(y), u = (x - i) * W * cl, w = (y - j) * H, k = hash(i, j);
    const c = latLon((j + 0.5) * H, (i + 0.5) * W), level = (a, b) => clamp(Math.floor(free(a, b) * 5), 0, 4);
    const me = level(c, k), week = month ? false : ((i % 7) + 7) % 7 === 5;
    const side = Math.min(u, W * cl - u), end = Math.min(w, H - w);
    if (week && u < 0.55) { s.mat = 'sand'; s.tone = -0.3; s.kind = 'lane'; return; }
    // Two columns of the month have turned: that weekend in October.
    const oct = month && (i === 13 || i === 14) && j >= 0 && j < 2;
    if (side < 0.5 || (end < 0.42 && (month || level(latLon((j + (w < H / 2 ? -0.5 : 1.5)) * H, (i + 0.5) * W), hash(i, j + (w < H / 2 ? -1 : 1))) !== me))) {
      s.kind = oct ? 'october' : 'hedge';
      s.h += 0.002;
      // Some hedges are thick, some are only a line of longer grass.
      if (noise(n[0] * 7, n[1] * 7, n[2] * 7) > -0.25) { s.mat = 'forest'; s.tone = -0.3; return; }
      s.mat = me > 2 ? 'grass' : 'moss';
      s.tone = -0.3;
      return;
    }
    // Here and there a farmyard, with its light on after dark.
    if (!oct && me < 4 && hash(j + 40, i) > (month ? 0.72 : 0.83) && side > W * cl * 0.5 - 0.9 && end > H * 0.5 - 0.8) { s.mat = 'sand'; s.tone = -0.4; s.kind = 'yard'; s.glow = side > W * cl * 0.5 - 0.35 ? 0.5 : 0; return; }
    s.mat = oct ? 'dune' : ['sand', 'meadow', 'meadow', 'grass', 'green'][me];
    s.tone = [-0.2, 0.7, -0.4, 0, 0.1][me] + (month ? wild * 1.2 : (Math.floor(u / 0.85) % 2 ? 0.28 : -0.28) + wild * 0.8);
    s.kind = oct ? 'october' : 'field' + me;
  },

  build(S) {
    // ---- The best field: everybody can make it ----
    S.put(22, 8, 0, 1, (m) => {
      m.mat('bark').cyl(0.17, 1, 6, 0.11).beam([0, 0.7, 0], [0.42, 1.25, 0.1], 0.1).beam([0, 0.75, 0], [-0.4, 1.3, -0.1], 0.1);
      for (const [x, y, z, r, k] of [[0, 1.75, 0, 0.62, 0.5], [0.52, 1.42, 0.12, 0.44, 0], [-0.5, 1.48, -0.12, 0.46, -0.3], [0.05, 1.4, 0.5, 0.42, 0.2], [0, 1.45, -0.5, 0.42, -0.5]]) m.push().at(x, y, z).mat('grass', k).sway(0.2).ball(r, 8, 0.8).pop().sway(0);
      // Lanterns in the tree.
      for (let i = 0; i < 6; i++) m.push().turn('y', i * 60 + 20).at(0.78, 1.02, 0).mat('gold', 0, 0.85).box(0.09, 0.11, 0.09).pop();
      m.push().at(0.1, 0, 1.25).mat('wood', -0.4).cyl(0.07, 0.2, 5).at(0, 0.2, 0).mat('white').cyl(0.46, 0.05, 12).at(0, 0.05, 0).mat('red', 0.2).cyl(0.14, 0.04, 6).at(0.25, 0, 0.1).mat('gold').cyl(0.07, 0.07, 5).pop();
      for (let i = 0; i < 9; i++) m.push().at(0.1, 0, 1.25).turn('y', i * 40 + 10).at(0, 0, 0.68).turn('y', 180).scale(1.35), person(m, ['white', 'blue', 'orange', 'pink', 'gold'][i % 5], (i * 0.37) % 1), m.pop();
    });
    S.spot('best-field', 22, 8, 2.6, 'The best field', 'The greener a field, the more people are free. Every path leads to this one.');
    paths.forEach((p, i) => S.mover((m) => {
      person(m, ['orange', 'blue', 'white', 'red', 'gold', 'violet'][i], (i * 0.61) % 1);
      if (i % 2) m.at(0.16, 0, -0.1), person(m, ['pink', 'white', 'cyan'][i >> 1], (i * 0.23) % 1);
    }, trail(S, along(p), 0.9, { wait: 9, phase: i * 0.17, scale: 1.35 })));

    // ---- The village with the clock ----
    S.put(-13, 38, 20, 1, (m) => {
      m.mat('stone').box(0.42, 1.15, 0.42);
      for (const s of [0, 1, 2, 3]) m.push().turn('y', s * 90).at(0, 0.84, 0.212).mat('gold', 0, 0.95).box(0.24, 0.24, 0.01).at(0, 0.12, 0.012).mat('ink').box(0.03, 0.1, 0.01).at(0.035, -0.015, 0).box(0.09, 0.03, 0.01).pop();
      m.push().at(0, 1.15, 0).mat('slate', 0.4).cone(0.34, 0.72, 4).pop();
      m.push().at(0, 0, -0.68).mat('stone', 0.4).box(0.5, 0.42, 0.95).at(0, 0.42, 0).mat('slate').roof(0.62, 0.34, 1.02).pop();
    });
    S.scatter({ count: 60, seed: 5, lat: -13, lon: 38, reach: 6.4, where: (g, n, k) => k < 0.62 && dot(n, at.clock) < 0.9993 && g.kind !== 'path', size: [0.85, 1.1] }, (m, k) => house(m, k > 0.3 ? 'white' : 'stone', k > 0.2 ? 'brick' : 'slate'));
    S.spot('dates-and-times', -13, 38, 2, 'Dates and times', 'The classic grid: days across, hours down, painted by dragging.');
    // Someone is painting a column right now.
    S.mover((m) => {
      m.push().at(0, 0.1, 0).mat('red').box(0.2, 0.16, 0.44).at(0, 0.16, -0.1).mat('ink').box(0.17, 0.15, 0.18).at(0, 0.15, 0).mat('red', 0.4).box(0.2, 0.03, 0.22).pop();
      for (const x of [-0.13, 0.13]) m.push().at(x, 0.12, -0.12).turn('z', 90).mat('ink').cyl(0.13, 0.07, 7).pop().push().at(x, 0.07, 0.16).turn('z', 90).mat('ink').cyl(0.07, 0.06, 6).pop();
      m.push().at(0, 0.03, -0.42).mat('iron', 0.5).box(0.6, 0.05, 0.12).pop();
    }, trail(S, [latLon(2, 26), latLon(-9, 25), latLon(-9, 27.5), latLon(2, 28.5)], 1.1, { loop: true, scale: 1.25 }));

    // ---- No accounts: a farm whose gate is always open ----
    S.put(37, -46, 60, 1.05, (m) => barn(m));
    S.put(39.4, -49.5, 150, 1, (m) => house(m, 'white', 'brick'));
    S.put(34.6, -42.6, 40, 1, (m) => {
      for (const x of [-0.42, 0.42]) m.push().at(x, 0, 0).mat('white').box(0.08, 0.5, 0.08).pop();
      for (const y of [0.12, 0.26, 0.4]) m.mat('white').beam([-0.42, y, 0], [-0.72, y, 0.5], 0.045).beam([0.42, y, 0], [0.72, y, 0.5], 0.045);
      m.push().at(1.05, 0, 0.1).mat('wood').box(0.05, 0.6, 0.05).at(0, 0.34, 0.03).mat('white', 0.3).box(0.34, 0.24, 0.02).pop();
    });
    for (const [la, lo] of [[35.5, -50.5], [34.4, -49], [40.5, -43.5], [36, -40.6]]) S.put(la, lo, la * 40, 1.1, bale);
    S.spot('the-details-that-make-it-usable', 37, -46, 1.4, 'An open gate', 'No accounts here: type a name and start marking.');

    // ---- The granary: small, and shut properly ----
    S.put(-27, -34, 10, 1, (m) => {
      m.mat('stone').cyl(0.4, 0.95, 9, 0.36).push().at(0, 0.95, 0).mat('slate').cone(0.5, 0.45, 9).pop();
      for (const y of [0.3, 0.62]) m.push().at(0, y, 0).mat('iron').cyl(0.41, 0.05, 9, 0.405).pop();
      m.push().at(0, 0, 0.39).mat('iron', -0.4).box(0.24, 0.34, 0.05).at(0, 0.13, 0.03).mat('gold', 0, 0.95).box(0.07, 0.09, 0.02).pop();
      for (let i = 0; i < 12; i++) {
        m.push().turn('y', i * 30).at(0, 0, 1.18);
        if (i) m.mat('stone', -0.6).box(0.64, 0.26, 0.12);
        m.at(0.31, 0, 0).mat('stone', -0.2).box(0.15, 0.36, 0.15);
        if (i % 3 === 0) m.at(0, 0.36, 0).mat('gold', 0, 0.85).box(0.08, 0.1, 0.08);
        m.pop();
      }
    });
    S.mover((m) => { person(m, 'blue', 0.7); m.at(0.1, 0.12, 0.05).mat('gold', 0, 0.95).box(0.06, 0.08, 0.06); }, S.hover(-27, -34, 0, S.k * 1.6, -14, { bob: 0, scale: 1.3 }));
    S.spot('security-on-purpose', -27, -34, 1.7, 'The granary', 'Names and email addresses deserve a lock. I wrote up a security audit before launch.');

    // ---- The mill turns when the water comes, not every five seconds ----
    const bankLon = west(3) + 4.4;
    S.put(3, bankLon, 90, 1.05, (m) => {
      m.mat('stone', -0.3).box(0.62, 0.34, 0.8).push().at(0, 0.34, 0).mat('white').box(0.62, 0.28, 0.8).at(0, 0.28, 0).mat('brick').roof(0.76, 0.36, 0.92).pop();
      m.push().at(0.1, 0.42, 0.405).mat('gold', 0, 0.8).box(0.12, 0.14, 0.01).pop();
    });
    S.mover((m) => { for (let i = 0; i < 8; i++) m.push().at(0, 0.3, 0).turn('z', i * 45).mat('wood', i % 2 ? 0.4 : -0.3).box(0.06, 0.5, 0.16).at(0, 0.42, 0).box(0.3, 0.05, 0.2).pop(); }, S.stand(3, west(3) + 2.2, 0), { rotor: [0.3, -28] });
    S.spot('no-polling', 3, bankLon, 1.2, 'The mill', 'Answers load with the page and refresh when you ask, not every five seconds.');

    // ---- Windmills: the Event Planner's hill ----
    for (const [i, la, lo, k] of [[0, -24, 128, 1.25], [1, -20, 122.5, 0.95], [2, -28.5, 122, 0.95]]) {
      S.put(la, lo, 330, k, mill);
      S.mover(sails, S.stand(la, lo, 330, undefined, k), { rotor: [1.02, 24 + i * 5] });
    }
    S.spot('event-planner', -24, 128, 2.2, 'Mill hill', 'The Event Planner can move the dates; the answers people already gave move with them.');

    // ---- That weekend in October ----
    S.scatter({ count: 620, seed: 21, lat: 12, lon: 172, reach: 24, where: (g, n, k) => g.kind === 'october' && noise(n[0] * 9, n[1] * 9, n[2] * 9) > -0.05 && dot(n, at.autumn) < 0.9994, size: [0.7, 1.35] }, (m, k) => tree(m, k * 1.4 - 0.2, k > 0.55 ? 'orange' : k > 0.25 ? 'dune' : 'brick'));
    S.put(12, 172, 200, 1.1, (m) => {
      m.push().at(0, 0.1, 0).mat('cyan', 0.3).box(0.4, 0.18, 0.86).at(0, 0.18, -0.03).mat('white').box(0.4, 0.2, 0.8, 0.92).pop();
      for (const s of [-1, 1]) m.push().at(s * 0.2, 0.31, 0.05).mat('gold', 0, 0.8).box(0.01, 0.1, 0.44).pop();
      for (const x of [-0.17, 0.17]) for (const z of [-0.27, 0.27]) m.push().at(x, 0.09, z).turn('z', 90).mat('ink').cyl(0.09, 0.06, 7).pop();
    });
    S.put(9.6, 175.4, 250, 1.1, (m) => tent(m, 'orange'));
    S.put(9.2, 171.8, 100, 1, (m) => tent(m, 'white'));
    S.put(10.6, 173.6, 0, 1, (m) => { m.mat('bark').beam([-0.1, 0.03, 0], [0.12, 0.05, 0.04], 0.06).beam([0, 0.03, -0.1], [0, 0.05, 0.12], 0.06).push().at(0, 0.04, 0).mat('orange', 0.6, 0.95).cone(0.07, 0.2, 5).pop(); });
    for (let i = 0; i < 4; i++) S.put(10.6 + Math.sin(i * 1.7) * 1.3, 173.6 + Math.cos(i * 1.7) * 1.4, i * 97 + 180, 1.3, (m) => person(m, ['blue', 'white', 'red', 'green'][i], (i * 0.37) % 1));
    S.spot('dates-only', 12, 172, 1, 'That weekend in October', 'Dates only: a month where people mark whole days. No times, no time zones.');

    // ---- Winter break, at the top ----
    S.put(80, 10, 0, 1.15, (m) => {
      m.mat('wood', -0.2).box(0.8, 0.36, 0.6).push().at(0, 0.36, 0).turn('y', 90).mat('snow', 0.3).roof(0.8, 0.42, 0.96).pop();
      m.push().at(0.22, 0.5, -0.12).mat('stone').box(0.13, 0.4, 0.13).pop();
      for (const x of [-0.24, 0.24]) m.push().at(x, 0.12, 0.305).mat('gold', 0, 0.85).box(0.14, 0.14, 0.01).pop();
    });
    S.scatter({ count: 46, seed: 6, lat: 80, lon: 10, reach: 12, where: (g, n, k) => k < 0.8 && dot(n, latLon(80, 10)) < 0.9985, size: [0.9, 1.5] }, (m, k) => pine(m, k, k > 0.5 ? 'snow' : 'forest'));
    S.spot('winter-break', 80, 10, 1.3, 'Winter break', 'Whole days count here: hours are meaningless up at the cabin.');

    // ---- Woods, hedges, farms, boats, birds ----
    S.scatter({ count: 1000, seed: 2, where: (g) => g.kind === 'wood', size: [0.8, 1.35] }, (m, k) => (k > 0.6 ? pine(m, k) : k > 0.3 ? tree(m, k * 2, 'forest') : bush(m, k * 3, 'grass')));
    S.scatter({ count: 1700, seed: 3, where: (g) => g.kind === 'hedge' && g.mat === 'forest', size: [0.8, 1.3] }, (m, k) => (k > 0.86 ? tree(m, k, 'grass') : bush(m, k)));
    S.scatter({ count: 420, seed: 11, where: (g, n) => (g.kind === '' && (g.mat === 'forest' || g.mat === 'moss') && n[1] > 0.6) || (g.kind === 'down' && g.tone > 0.7), size: [0.7, 1.1] }, (m, k) => pine(m, k));
    S.scatter({ count: 4200, seed: 4, where: (g) => g.kind === 'yard', size: [0.75, 1] }, (m, k) => (k > 0.55 ? barn(m, k > 0.78 ? 'brick' : 'wood') : house(m, k > 0.3 ? 'white' : 'stone', 'brick')));
    S.scatter({ count: 260, seed: 9, where: (g, n, k) => g.kind === 'field0' && k < 0.6 }, bale);
    S.scatter({ count: 420, seed: 10, where: (g, n, k) => g.kind === 'down' && k < 0.45, size: [0.9, 1.2] }, (m) => m.push().at(0, 0.05, 0).mat('white').box(0.12, 0.1, 0.18).at(0, 0.05, 0.11).mat('ink').box(0.06, 0.06, 0.06).pop());
    S.mover((m) => boat(m.scale(1.1)), S.stand(-34, 86, 60, (t) => ({ lift: Math.sin(t * 1.3) * 0.02, turn: Math.sin(t * 0.13) * 25 })));
    S.mover((m) => m.mat('ink').box(0.24, 0.1, 1, 0.9).push().at(0, 0.1, -0.08).mat('red', -0.2).box(0.2, 0.14, 0.62).at(0, 0.03, 0).mat('gold', 0, 0.8).box(0.21, 0.06, 0.44).pop(), trail(S, Array.from({ length: 16 }, (_, i) => latLon(26 - i * 3.4, east(26 - i * 3.4))), 0.7));
    S.mover((m) => { for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.26, z = -Math.abs(i - 3) * 0.24; m.mat('white', 0.4).face([[x, 0, z + 0.08], [x + 0.13, 0.05, z - 0.04], [x, 0, z]]).face([[x, 0, z + 0.08], [x, 0, z], [x - 0.13, 0.05, z - 0.04]]); } }, S.circle(30, 20, 115, 1.25, 4, { bob: 0.1 }), { twoSided: true });
  },
};
