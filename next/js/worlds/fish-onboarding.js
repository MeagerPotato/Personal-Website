// Fish Onboarding: a warm shallow lagoon with a path across it. Eight small islands, each a bit more
// grown than the last, go once round the ball: the guide has eight steps, and two of them are yours.
import { fbm } from '../noise.js';
import { latLon, dot, norm, cross, spin, compose, mulS, RAD } from '../math.js';
import { near } from '../scene.js';
import { pine, palm, house, boat } from '../models.js';
import { fish, school } from './canadian-fish-demo.js';

const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
// The path: a great circle, leaning. AXIS stands on it like the axle of a wheel.
const AXIS = norm([0.34, 0.86, -0.38]), START = norm(cross(AXIS, [0, 0, 1]));
const along = (deg, off = 0) => { const p = spin(START, AXIS, deg * RAD); return norm([0, 1, 2].map((k) => p[k] + AXIS[k] * Math.tan(off * RAD))); };
const latOf = (n) => [Math.asin(n[1]) / RAD, Math.atan2(n[0], n[2]) / RAD];
const wander = (deg) => Math.sin(deg * RAD * 3) * 5 + Math.sin(deg * RAD * 5 + 1) * 3;
const STEPS = Array.from({ length: 8 }, (_, i) => { const deg = 14 + i * 43; return { deg, n: along(deg, wander(deg)), r: 5.5 + i * 1.35, i }; });
// Places where the floor falls away, and bars of dry sand.
const HOLES = [[[58, 60], 9], [[-50, -30], 11], [[34, 168], 7], [[-62, 130], 8], [[30, -96], 7]].map(([p, r]) => [latLon(...p), r]);
const BARS = [[[78, -60], 17], [[-72, -140], 18], [[46, 118], 13], [[-34, 40], 12], [[42, -40], 11], [[-46, 178], 12], [[-24, -96], 10], [[-80, 40], 10]].map(([p, r]) => [latLon(...p), r]);

/** Which way to stand at n to face along f. */
const facing = (n, f) => { const e = norm(cross([0, 1, 0], n)), u = cross(n, e); return Math.atan2(-dot(f, e), -dot(f, u)) / RAD; };
/** The way the fish take: the path, but round the islands. */
const lane = (deg) => {
  let off = wander(deg);
  for (const k of STEPS) { const d = (((deg - k.deg) % 360) + 540) % 360 - 180, w = k.r + 7; off += (k.i % 2 ? 1 : -1) * (k.r * 1.3 + 3.5) * Math.exp(-(d * d) / (w * w)); }
  return off;
};
const swim = (S, start, speed, lift, scale = 1) => (t) => {
  const deg = start + t * speed, up = along(deg, lane(deg)), q = along(deg + 1, lane(deg + 1)), d = dot(q, up), fwd = norm([0, 1, 2].map((k) => q[k] - up[k] * d));
  return compose(mulS(up, S.R + lift), [cross(up, fwd), up, fwd], S.k * scale);
};

export default {
  id: 'fish-onboarding', space: 'software', R: 4.5, tilt: 19, day: 55, precess: 75, cloud: 0.08, sway: 0.035,
  surface(n, s) {
    const wave = fbm(n, 1.9, 3, 3), fine = fbm(n, 8, 2, 6);
    let v = -1, step = null, bar = 0, hole = 0;
    for (const k of STEPS) { const c = dot(n, k.n); if (c > 0.9) { const h = near(n, k.n, k.r * 1.9) - 0.5; if (h > v) { v = h; step = k; } } }
    v += fine * 0.35 + wave * 0.12;
    for (const [c, r] of BARS) if (dot(n, c) > 0.9) bar = Math.max(bar, near(n, c, r));
    for (const [c, r] of HOLES) if (dot(n, c) > 0.9) hole = Math.max(hole, near(n, c, r));
    if (v > 0) {
      s.h = 0.006 + v * (0.02 + step.i * 0.009) + fine * 0.006;
      s.mat = v < 0.13 + (7 - step.i) * 0.05 ? 'sand' : fine > 0.1 ? 'forest' : fine > -0.05 ? 'grass' : 'meadow';
      s.tone = fine * 2 - (s.mat === 'sand' ? 0.2 : 0.4);
      if (s.mat !== 'sand' && hash(Math.floor(n[0] * 60), Math.floor(n[1] * 60) + Math.floor(n[2] * 60) * 3) < step.i * 0.014) s.glow = 0.5;
      return;
    }
    // Shallow water over sand that the tide has combed into long curving bars.
    const comb = Math.sin(n[0] * 9 + n[1] * 5 - n[2] * 7 + wave * 21), swell = comb * 0.5 + 0.5, depth = wave * 1.5 + swell * 0.42 + fine * 0.35;
    s.wet = 0.3;
    if (bar > 0) {
      const d = bar + comb * 0.16 + fine * 0.3;
      if (d > 0.42) { s.mat = 'sand'; s.tone = -0.5 + fine * 2; s.h = 0.005 + (d - 0.42) * 0.01; s.wet = 0; return; }
      if (d > 0.36) { s.mat = 'foam'; s.tone = -0.8; return; }
    }
    if (hole > 0.1 + fine * 0.2) { s.mat = hole > 0.34 + fine * 0.2 ? 'deep' : 'sea'; s.tone = hole > 0.6 ? -1 : -0.3; return; }
    if (v > -0.05) { s.mat = 'foam'; s.tone = -0.8; return; }
    s.mat = depth < -0.22 ? 'sea' : 'shoal';
    s.tone = depth < -0.22 ? -0.2 : depth < 0.02 ? -1.7 : depth < 0.24 ? -1.1 : depth < 0.44 ? -0.3 : 0.4;
    if (v > -0.24) { s.mat = 'shoal'; s.tone = 0.1; }
  },
  build(S) {
    const ahead = (k) => facing(k.n, cross(AXIS, k.n));
    /** Put something on island k: `f` along the path, `r` to the right of it, in island radii. */
    const on = (k, f, r, turn, scale, fn) => {
      const F = cross(AXIS, k.n), Q = cross(F, k.n), a = k.r * RAD;
      S.putAt(norm([0, 1, 2].map((j) => k.n[j] + (F[j] * f + Q[j] * r) * a)), ahead(k) + turn, scale, fn);
    };
    // ---- Stepping stones ----
    for (let deg = STEPS[0].deg; deg < STEPS[7].deg; deg += 4.6) {
      if (STEPS.some((k) => Math.abs(deg - k.deg) < k.r * 1.12 + 1)) continue;
      const n = along(deg, wander(deg) + Math.sin(deg * 7) * 0.8), k = 0.8 + ((deg * 13) % 1) * 0.5;
      S.putAt(n, deg * 40, k, (m) => { m.mat('stone', -0.5).cyl(0.34, 0.14, 7, 0.29).at(0.12, 0.14, 0).mat('gold', 0.2, 0.85).box(0.12, 0.14, 0.12); });
    }
    // ---- What has grown on each island so far ----
    const [one, two, three, four, five, six, seven, eight] = STEPS;
    const gate = (k) => on(k, 0, 0, 0, 1.3, (m) => {
      for (const x of [-0.5, 0.5]) m.push().at(x, 0, 0).mat('wood', -0.3).box(0.12, 1.05, 0.12).pop();
      m.push().at(0, 1.02, 0).mat('orange', -0.2).box(1.4, 0.12, 0.2).at(0, -0.2, 0).mat('wood').box(1.05, 0.08, 0.1).pop();
      for (const x of [-0.24, 0.24]) m.push().at(x, 0.66, 0).mat('gold', 0.3, 0.95).box(0.11, 0.13, 0.11).pop();
    });
    on(one, 0, 0, 180, 1.2, (m) => {
      m.mat('wood').box(0.07, 0.7, 0.07).push().at(0, 0.36, 0.05).mat('white').box(0.5, 0.5, 0.04);
      for (const [x, y, w] of [[-0.14, 0.32, 0.13], [0.14, 0.32, 0.13], [-0.14, 0.05, 0.13], [0.1, 0.08, 0.06], [0.17, 0.16, 0.05], [0, 0.2, 0.06]]) m.push().at(x, y, 0.021).mat('ink').box(w, w, 0.01).pop();
      m.pop();
    });
    gate(three);
    gate(six);
    for (const [k, f, r, tall] of [[two, 0.1, -0.2, 1], [three, -0.3, -0.6, 1], [three, 0.4, -0.7, 0.8], [four, 0.4, 0.5, 1.1], [four, -0.5, 0.4, 0.9], [five, 0.6, -0.4, 1.1], [six, -0.6, 0.5, 1], [seven, 0.75, 0.4, 1.1]]) on(k, f, r, f * 300, 1.1 * tall, (m) => palm(m, r + 0.5));
    const huts = [[four, -0.1, -0.4], [five, -0.3, 0.35], [five, 0.15, 0.55], [seven, 0.1, 0.1], [seven, -0.25, 0.4], [seven, 0.2, -0.45], [seven, 0.45, -0.1], [eight, 0.05, 0.55], [eight, 0.35, 0.4], [eight, -0.3, 0.55], [eight, 0.5, 0.05], [eight, 0.3, -0.35], [eight, -0.05, 0.25]];
    huts.forEach(([k, f, r], i) => on(k, f, r, i * 67, 1.05, (m) => house(m, i % 3 ? 'white' : 'sand', i % 2 ? 'brick' : 'wood')));
    // The last one has a hall, with a sheet to take home pinned up outside.
    on(eight, -0.1, -0.2, 20, 1.2, (m) => {
      m.mat('white', -0.3).box(0.95, 0.5, 0.7).push().at(0, 0.5, 0).mat('brick').roof(1.1, 0.42, 0.85).pop();
      for (const x of [-0.26, 0.26]) m.push().at(x, 0.16, 0.355).mat('gold', 0, 0.8).box(0.16, 0.2, 0.01).pop();
      m.push().at(0, 0.5, 0).mat('white').box(0.26, 0.85, 0.26).at(0, 0.85, 0).mat('gold', 0.2, 0.95).box(0.18, 0.16, 0.18).at(0, 0.16, 0).mat('brick').cone(0.24, 0.26, 4).pop();
      m.push().at(0.75, 0, 0.6).mat('wood').box(0.06, 0.5, 0.06).at(0, 0.24, 0.05).mat('white', 0.4).box(0.36, 0.46, 0.03).pop();
    });
    STEPS.forEach((k, i) => i > 2 && S.scatter({ count: 50 + i * 26, seed: i + 3, lat: latOf(k.n)[0], lon: latOf(k.n)[1], reach: k.r * 1.05, where: (g) => (g.mat === 'forest' || g.mat === 'grass') && g.h > 0.012, size: [0.5, 0.9] }, (m, r) => (r > 0.35 ? m.at(0, 0.17, 0).mat(r > 0.7 ? 'forest' : 'grass', r - 0.7).sway(0.25).ball(0.28, 5, 0.95).sway(0) : pine(m, r))));
    const say = (k, id, h, title, text) => S.spot(id, ...latOf(k.n), h, title, text);
    say(one, 'first-step', 1.2, 'The first step', 'Most people get here by scanning a code at the table. Eight steps, 448 words, about four minutes.');
    say(three, 'first-checkpoint', 1.8, 'First checkpoint', 'Here the guide stops talking: you have to make the move yourself.');
    say(six, 'second-checkpoint', 1.8, 'Second checkpoint', 'The deal is written by hand, so that both checkpoints can be worked out and never have to be guessed.');
    say(eight, 'cheat-sheet', 2.4, 'The last island', 'Everything else a table asks about is on a cheat sheet you can print.');

    // ---- A mill: the same engine turns every step ----
    S.put(46, 118, -40, 1.25, (m) => { m.mat('white').cyl(0.36, 0.95, 8, 0.24).push().at(0, 0.95, 0).mat('wood').cone(0.32, 0.34, 8).pop().push().at(0, 0.14, 0.33).mat('gold', 0, 0.8).box(0.13, 0.18, 0.05).pop(); });
    S.mover((m) => { for (let i = 0; i < 4; i++) m.push().at(0, 0.98, 0.36).turn('z', i * 90).mat('wood').box(0.04, 0.8, 0.03).at(0.09, 0.2, 0).mat('white', 0.3).box(0.16, 0.56, 0.015).pop(); m.at(0, 0.94, 0.28).mat('wood').box(0.08, 0.08, 0.14); }, S.stand(46, 118, -40, () => ({}), 1.25), { rotor: [0.98, 26] });
    S.spot('nothing-is-hand-waved', 46, 118, 1.9, 'The mill', 'Nothing is hand-waved: every step replays a real game action through the same pure rules engine.');

    // ---- Six rafts: the two teams differ in shape, not in colour ----
    for (let i = 0; i < 6; i++) {
      const a = i * 60 * RAD;
      S.mover((m) => {
        if (i % 2) m.mat('wood', 0.2).cyl(0.34, 0.09, 10); else m.mat('wood', 0.2).box(0.62, 0.09, 0.62);
        m.push().at(0, 0.09, 0).mat('stone', 0.4); if (i % 2) m.cyl(0.2, 0.05, 8); else m.box(0.34, 0.05, 0.34);
        m.pop();
      }, S.stand(-46 + Math.cos(a) * 10, 84 + (Math.sin(a) * 10) / Math.cos(46 * RAD), 0, (t) => ({ lift: 0.012 + Math.sin(t * 1.3 + i) * 0.012, turn: Math.sin(t * 0.4 + i * 2) * 12 }), 1.15));
    }
    S.spot('colour-never-carries-meaning-alone', -46, 84, 0.5, 'Round rafts, square rafts', 'Colour never carries meaning alone: a team is a corner shape, a suit is a glyph, and it all survives greyscale.');

    // ---- One small parcel ----
    S.mover((m) => { m.mat('wood', -0.2).box(0.66, 0.08, 0.5).push().at(0, 0.08, 0).mat('sand', -0.2).box(0.34, 0.26, 0.3).push().at(0, 0.001, 0).mat('orange').box(0.08, 0.265, 0.306).pop().pop(); }, S.stand(-34, -52, 30, (t) => ({ lift: 0.015 + Math.sin(t * 1.2) * 0.015, turn: t * 4 }), 1.2));
    S.spot('small-parcel', -34, -52, 0.6, 'One small parcel', 'The whole guide is 82 KB gzipped. No accounts, no backend, and no network requests once it has loaded.');

    // ---- One bigger fish, and everyone who is learning from it ----
    S.mover((m) => fish(m, 'orange', 0.3, 1.15), swim(S, 40, 3, 0.03));
    for (const [lag, n, v] of [[5.5, 9, 0.5], [10, 11, 0.65], [15, 7, 0.5]]) S.mover((m) => school(m, n, lag * 7, v, (q, r) => fish(q, r > 0.8 ? 'orange' : 'white', r - 0.6, 0.36 + r * 0.1)), swim(S, 40 - lag, 3, 0.025));
    S.mover((m) => boat(m.turn('y', -90), 'white'), S.part(swim(S, 220, -2.2, 0), () => ({ at: [1.6, 0, 0] })));
  },
};
