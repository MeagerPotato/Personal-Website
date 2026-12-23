// Robotics: a world that is half machine. Slate and copper plates lie over rust-coloured valleys, big
// gears turn flush with the ground, and small robots are out finding their own way about.
import { fbm, ridge } from '../noise.js';
import { latLon, smooth, clamp, dot, norm, standing, RAD } from '../math.js';
import { near } from '../scene.js';
import { person, flag, rock } from '../models.js';
import { trail } from './days2meet.js';

const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
/** A place `deg` away from `n`, `turn` round it (0 is south, 90 east), and the frame it is measured in. */
const away = (n, turn, deg) => { const [x, , z] = standing(n), c = Math.cos(deg * RAD), s = Math.sin(deg * RAD); return norm([0, 1, 2].map((k) => n[k] * c + (x[k] * Math.sin(turn * RAD) + z[k] * Math.cos(turn * RAD)) * s)); };
const bearing = (from, to) => { const [x, , z] = standing(from); return Math.atan2(dot(to, x), dot(to, z)); };
/** The wheels in the ground: place, radius in degrees, teeth. Those after the first of a train mesh with it. */
const wheels = [];
for (const [n, r, teeth, more] of [[latLon(12, 14), 15, 28, [[118, 8.6, 16], [32, 7, 13]]], [latLon(-26, -148), 12.5, 24, [[150, 6.8, 13]]]]) {
  const big = { n, r, teeth, first: 0, dir: 1, lead: teeth };
  wheels.push(big);
  for (const [turn, q, T] of more) {
    const m = away(n, turn, 0.945 * (r + q)), st = (2 * Math.PI) / T, a = bearing(n, m) / ((2 * Math.PI) / teeth) - 0.25;
    wheels.push({ n: m, r: q, teeth: T, first: bearing(m, n) - st * (0.75 - (a - Math.floor(a))), dir: -1, lead: teeth });
  }
}
for (const w of wheels) w.cos = Math.cos((w.r + 3) * RAD);
const at = {
  field: latLon(24, -58), lost: latLon(-20, -66), pits: latLon(-26, 78), arena: latLon(40, 122), camp: latLon(-44, 10), line: latLon(4, 172),
};
const flat = [[at.field, 14, 0.02], [at.lost, 16, 0.002], [at.pits, 17, 0.008], [at.arena, 13, 0.022], [at.camp, 12, 0.006], [at.line, 13, 0.02]];

// Like the back of a watch, the plates lie in rings round three middles.
const hubs = [{ c: [12, 14], from: 15, to: 63 }, { c: [-26, -148], from: 12.5, to: 57 }, { c: [40, 122], from: 13, to: 40 }].map((h) => { const n = latLon(...h.c), [x, , z] = standing(n); return { ...h, n, x, z }; });
const RING = 9, ROAD = 36;
/** Which plate a place is under: the direction of its middle, two dice, its ring, how far its nearest edge is. */
const P = { h: null, n: null, k: 0, k2: 0, ring: 0, row: 0, edge: 0, corner: 0, out: 0 };
const plate = (n) => {
  let h = null, d = 1e9, best = 1e9;
  for (const q of hubs) { const e = Math.acos(clamp(dot(n, q.n), -1, 1)) / RAD; if (e - q.to < best) { best = e - q.to; h = q; d = e; } }
  const row = Math.max(0, Math.floor((d - h.from - 3) / RING)), mid = h.from + 3 + (row + 0.5) * RING, cols = 12 * Math.max(1, Math.round((23 * Math.sin(mid * RAD)) / 12));
  const x = (Math.atan2(dot(n, h.x), dot(n, h.z)) / (2 * Math.PI) + 1) * cols + (row % 2) * 0.5, i = Math.floor(x), W = (360 / cols) * Math.sin(mid * RAD);
  const id = i % cols, u = x - i, v = (d - h.from - 3) / RING - row;
  let half = 0, eu = Math.min(u, 1 - u) * W;
  P.k = hash(id + 3, row + h.from);
  if (P.k > 0.62) { half = u > 0.5 ? 1 : -1; eu = Math.min(eu, Math.abs(u - 0.5) * W); }
  const ev = Math.min(v, 1 - v) * RING, z = ((i + 0.5 + half * 0.25 - (row % 2) * 0.5) / cols) * 2 * Math.PI, sm = Math.sin(mid * RAD), cm = Math.cos(mid * RAD);
  P.h = h;
  P.ring = row;
  P.row = ev;
  P.edge = Math.min(eu, ev);
  P.corner = Math.max(eu, ev);
  P.k2 = hash(id * 3.7 + half, row * 1.3 + h.from);
  P.out = mid - h.to;
  P.n = [0, 1, 2].map((c) => h.n[c] * cm + (h.x[c] * Math.sin(z) + h.z[c] * Math.cos(z)) * sm);
  return P;
};

// ---- things ----
/** A gear lying on the ball, curved with it: `w` a wheel, sizes in degrees, `u` units in the ball's radius. */
const gear = (m, w, u, mat = 'steel', spokes = 6) => {
  const at = (deg, turn, up) => { const a = deg * RAD, q = u * (1 + up); return [q * Math.sin(a) * Math.sin(turn), q * Math.cos(a) - u, q * Math.sin(a) * Math.cos(turn)]; };
  const T = w.teeth, st = (2 * Math.PI) / T, r1 = w.r * 0.7, r2 = w.r * 0.88, top = 0.021, low = 0.004;
  const flat = (a, b, s, e, up, tone) => m.mat(mat, tone).face([at(a, s, up), at(b, s, up), at(b, e, up), at(a, e, up)]);
  const wall = (d, s, e, up, out, tone) => m.mat(mat, tone).face(out ? [at(d, s, low), at(d, e, low), at(d, e, up), at(d, s, up)] : [at(d, e, low), at(d, s, low), at(d, s, up), at(d, e, up)]);
  for (let i = 0; i < T; i++) {
    const a = i * st, b = a + st * 0.5, c = a + st;
    for (const [s, e] of [[a, b], [b, c]]) { flat(r1, r2, s, e, top, i % 2 ? 0.1 : 0); wall(r1, s, e, top, false, -0.6); }
    wall(r2, b, c, top, true, -0.6);
    const s1 = a + st * 0.1, e1 = a + st * 0.4; // a tooth, narrower at its tip
    m.mat(mat, 0.3).face([at(r2, a, top), at(w.r, s1, top), at(w.r, e1, top), at(r2, b, top)]);
    wall(w.r, s1, e1, top, true, -0.3);
    m.mat(mat, -0.6).face([at(r2, a, low), at(w.r, s1, low), at(w.r, s1, top), at(r2, a, top)]).face([at(w.r, e1, low), at(r2, b, low), at(r2, b, top), at(w.r, e1, top)]);
  }
  for (let i = 0; i < spokes; i++) {
    const c = (i / spokes) * 2 * Math.PI, half = (d, k) => (w.r * k) / d / 14;
    for (const [d0, d1] of [[w.r * 0.24, w.r * 0.48], [w.r * 0.48, w.r * 0.72]]) {
      const p = half(d0, 1), q = half(d1, 1);
      m.mat(mat, -0.3).face([at(d0, c - p, top), at(d1, c - q, top), at(d1, c + q, top), at(d0, c + p, top)]);
      m.mat(mat, -0.9).face([at(d0, c - p, low), at(d1, c - q, low), at(d1, c - q, top), at(d0, c - p, top)]).face([at(d1, c + q, low), at(d0, c + p, low), at(d0, c + p, top), at(d1, c + q, top)]);
    }
  }
  const H = w.r * 0.28 * RAD * u; // the hub, and its bolt
  m.push().at(0, u * low, 0).mat('gold', -0.9).cyl(H, u * 0.022, 12, H * 0.92).at(0, u * 0.022, 0).mat('iron').cyl(H * 0.5, u * 0.012, 6).pop();
};
/** A turning wheel stood on edge, half in the ground. */
const upright = (m, r, teeth, mat) => {
  const pts = [];
  for (let i = 0; i < teeth; i++) for (const [f, q] of [[0, 0.86], [0.16, 1], [0.38, 1], [0.54, 0.86]]) { const a = ((i + f) / teeth) * 2 * Math.PI; pts.push([Math.cos(a) * r * q, Math.sin(a) * r * q]); }
  const n = pts.length, q = r * 0.66;
  for (let i = 0; i < n; i++) {
    const [x, y] = pts[i], [X, Y] = pts[(i + 1) % n], a = Math.atan2(y, x), b = Math.atan2(Y, X), z = r * 0.11;
    const I = [Math.cos(a) * q, Math.sin(a) * q], J = [Math.cos(b) * q, Math.sin(b) * q];
    m.mat(mat).face([[...I, z], [x, y, z], [X, Y, z], [...J, z]]).face([[...J, -z], [X, Y, -z], [x, y, -z], [...I, -z]]);
    m.mat(mat, 0.4).face([[x, y, z], [x, y, -z], [X, Y, -z], [X, Y, z]]).mat(mat, -0.8).face([[...J, z], [...J, -z], [...I, -z], [...I, z]]);
  }
  for (let i = 0; i < 5; i++) m.push().turn('z', i * 72).mat(mat, -0.2).box(r * 0.14, r * 0.7, r * 0.14).pop();
  m.push().at(0, 0, -r * 0.16).turn('x', 90).mat('gold', -0.6).cyl(r * 0.22, r * 0.32, 8).pop();
};
/** A small robot: four wheels, two arms and a light. */
const robot = (m, mat, lamp = 'cyan') => {
  m.push().at(0, 0.07, 0).mat('steel').box(0.36, 0.1, 0.4).at(0, 0.1, -0.05).mat(mat).box(0.24, 0.14, 0.24).at(0, 0.14, 0).mat(lamp, 0.3, 0.95).box(0.1, 0.06, 0.1).pop();
  for (const x of [-0.2, 0.2]) { for (const z of [-0.13, 0.13]) m.push().at(x, 0.08, z).turn('z', 90).mat('ink').cyl(0.085, 0.06, 7).pop(); m.mat(mat, 0.6).beam([x * 0.7, 0.2, 0.05], [x * 0.7, 0.34, 0.34], 0.05).beam([x * 0.7, 0.34, 0.34], [x * 0.5, 0.22, 0.46], 0.045); }
};

export default {
  id: 'robotics', R: 8.5, tilt: 14, day: 70, precess: 96, cloud: 0, air: 0.7, lamp: 'orange',
  surface(n, s) {
    s.kind = '';
    // The gears lie in wells of their own.
    for (const w of wheels) {
      if (dot(n, w.n) < w.cos) continue;
      const d = Math.acos(Math.min(1, dot(n, w.n))) / RAD - w.r;
      if (d < 1) { s.mat = 'ink'; s.h = -0.022; s.tone = d < -w.r + 2.4 ? 1 : 0; s.kind = 'well'; return; }
      s.h = 0.022; s.mat = d < 1.9 ? 'gold' : 'iron'; s.tone = d < 1.9 ? -1 : 0.2; s.kind = 'rim';
      if (d < 2.7) return;
    }
    // One ring road goes all the way round the big movement, over plates and valleys alike.
    const road = Math.abs(Math.acos(clamp(dot(n, hubs[0].n), -1, 1)) / RAD - ROAD);
    if (road < 1.3) { s.h = 0.021; s.kind = 'road'; s.mat = road < 0.35 ? 'ink' : road < 0.72 ? 'gold' : 'iron'; s.tone = s.mat === 'gold' ? -1 : 0; return; }
    const wild = fbm(n, 6, 3, 9), broad = fbm(n, 1.6, 3, 23);
    let pad = 0, ph = 0;
    for (const [c, r, h] of flat) { const k = smooth(0.08, 0.5, near(n, c, r)); if (k > pad) { pad = k; ph = h; } }
    const p = plate(n), deck = fbm(p.n, 2.1, 3, 23) * 0.9 - p.out * 0.012 - 0.06 + (p.k2 - 0.5) * 0.1 + near(p.n, at.pits, 14) * 0.5 + near(p.n, at.field, 14) * 0.5 + near(p.n, at.line, 14) * 0.5 - near(p.n, at.lost, 17) * 0.8 - near(p.n, at.camp, 16) * 0.8;
    if (deck > 0) {
      // Plates, each a little higher or lower than the next, and lights along some of the rings.
      const copper = p.ring % 4 === 2 ? p.k < 0.8 : deck < 0.07 && p.k < 0.4, pale = p.ring % 4 === 0 && p.k > 0.25;
      s.kind = 'deck';
      s.h = pad > 0.3 ? ph : p.k2 > 0.8 ? 0.024 : 0.018;
      if (p.edge < 0.34) { s.mat = p.ring % 4 === 1 && p.row < 0.34 ? 'gold' : 'iron'; s.tone = s.mat === 'gold' ? -1.4 : -1.2; s.h -= 0.004; s.glow = p.ring % 2 && p.corner > 1.9 && p.corner < 2.7 ? 0.5 : 0; return; }
      s.mat = copper ? 'clay' : pale ? 'steel' : 'slate';
      s.tone = wild * 1.8 + (copper ? -0.7 : pale ? -1.5 : 0.1) + (p.k2 - 0.5) * 0.5;
      if (p.edge > 0.8 && p.corner < 1.4) s.tone += 1.4; // a bolt in each corner
      return;
    }
    // The valleys between: old red ground.
    const crest = ridge(n, 3.3, 4, 6), low = smooth(0.0, -0.3, broad);
    let h = -0.012 + wild * 0.01 + low * crest * 0.075;
    h += (ph - h) * pad;
    s.h = h;
    if (h < -0.0145 && pad < 0.05) { s.mat = 'shoal'; s.tone = -0.9; s.wet = 0.8; s.h = -0.0145; return; }
    // Where the lost robot has been, by its own reckoning.
    const lost = Math.acos(clamp(dot(n, at.lost), -1, 1)) / RAD;
    if (Math.abs(lost - 6.4) < 0.34 && Math.sin(bearing(at.lost, n) * 22) > -0.1) { s.mat = 'gold'; s.tone = -0.2; s.glow = 0.5; return; }
    s.mat = h > 0.034 ? 'dune' : h > 0.018 ? 'clay' : wild > 0.1 ? 'brick' : 'rust';
    s.tone = wild * 2 + (h > 0.034 ? 0 : 0.5);
    s.kind = 'valley';
  },
  build(S) {
    const u = S.R / S.k;
    const crowd = (la, lo, r, n, seed, mats = ['blue', 'orange', 'white', 'gold']) => {
      for (let i = 0; i < n; i++) S.put(la + Math.sin(i * 2.4 + seed) * r * (0.55 + ((i * 0.37) % 0.45)), lo + (Math.cos(i * 2.4 + seed) * r * (0.55 + ((i * 0.61) % 0.45))) / Math.cos(la * RAD), i * 67 + seed * 40, 1.25, (m) => person(m, mats[i % mats.length], (i * 0.37) % 1));
    };
    // ---- The gears: slow away, steady, slow to stop ----
    wheels.forEach((w, i) => {
      const e = Math.asin(w.n[1]) / RAD, o = Math.atan2(w.n[0], w.n[2]) / RAD, h = S.ground(w.n).h;
      S.mover((m) => gear(m, w, u, ['steel', 'clay', 'stone', 'clay', 'steel'][i], [7, 5, 4, 6, 4][i]), S.part(S.stand(e, o, 0), (t) => {
        const beat = 12, k = Math.floor(t / beat), f = clamp((t / beat - k) * 1.25), step = (4 * 360) / w.lead;
        return { at: [0, -h * u, 0], turn: { y: w.first / RAD + ((k + f * f * f * (f * (f * 6 - 15) + 10)) * step * w.dir * w.lead) / w.teeth } };
      }));
    });
    S.spot('motion-profiling', 12, 14, 1.2, 'The big movement', 'Motion profiling, in C++: away slowly, steady in the middle, and a soft stop.');
    S.mover((m) => upright(m, 2, 18, 'clay'), S.stand(44, -26, 62), { rotor: [0.1, 9] });
    S.mover((m) => upright(m, 1.5, 14, 'steel'), S.stand(-2, 100, 20), { rotor: [0.05, -12] });
    // The little train on the ring road.
    const loop = Array.from({ length: 60 }, (_, i) => away(hubs[0].n, i * 6, ROAD)), all = 360 * Math.sin(ROAD * RAD);
    for (let c = 0; c < 4; c++) S.mover((m) => {
      m.push().at(0, 0.06, 0).mat(c ? 'steel' : 'red', c ? -0.4 : 0).box(0.36, 0.3, 0.72, c ? 1 : 0.88).at(0, 0.3, 0).mat('iron').box(0.28, 0.05, 0.6).pop();
      for (const x of [-0.182, 0.182]) m.push().at(x, 0.19, 0).mat('gold', 0, 0.85).box(0.012, 0.1, 0.56).pop();
      if (!c) m.push().at(0, 0.14, 0.35).mat('gold', 0.6, 0.95).box(0.16, 0.06, 0.03).pop();
    }, trail(S, loop, 3.4, { loop: true, phase: (-c * 2.85) / all }));

    // ---- The field: the first team, eleven of us ----
    S.put(24, -58, 20, 1, (m) => {
      m.mat('iron').box(3.5, 0.2, 3.5).at(0, 0.2, 0);
      for (let i = 0; i < 6; i++) for (let j = 0; j < 6; j++) m.push().at((i - 2.5) * 0.54, 0, (j - 2.5) * 0.54).mat((i < 1 && j < 1) ? 'red' : (i > 4 && j > 4) ? 'blue' : 'stone', (i + j) % 2 ? -0.7 : -1.2).box(0.53, 0.015, 0.53).pop();
      for (const s of [-1, 1]) {
        m.push().at(s * 1.68, 0, 0).mat('steel').box(0.08, 0.2, 3.44).pop().push().at(0, 0, s * 1.68).mat('steel').box(3.44, 0.2, 0.08).pop();
        m.push().at(s * 0.03, 0.016, 0).mat('white').box(0.035, 0.004, 3.2).pop();
      }
      for (const [x, z, c, k] of [[-0.8, 0.8, 'gold', 3], [0.8, -0.8, 'gold', 3], [0, 1.3, 'red', 2], [0, -1.3, 'blue', 2], [-1.3, 0, 'gold', 1], [1.3, 0, 'gold', 1], [-0.27, 0.3, 'red', 1], [0.3, -0.27, 'blue', 1]]) m.push().at(x, 0.015, z).mat(c).cyl(0.12, 0.1 * k, 6).pop();
      for (const s of [-1, 1]) m.push().at(s * 1.9, -0.2, -1.9).mat('iron').box(0.08, 1.5, 0.08).at(0, 1.5, 0.05).mat('white', 0, 0.85).box(0.4, 0.16, 0.06).pop();
    }, 0.05);
    const floor = S.part(S.stand(24, -58, 20), () => ({ at: [0, 0.12, 0] }));
    S.mover((m) => robot(m, 'red'), S.part(floor, (t) => ({ at: [-0.75 + 0.5 * Math.sin(t * 0.31), 0, 0.95 * Math.sin(t * 0.22)], turn: { y: 50 * Math.sin(t * 0.27) + t * 5 } })));
    S.mover((m) => robot(m, 'blue', 'gold'), S.part(floor, (t) => ({ at: [0.8 + 0.45 * Math.sin(t * 0.27 + 1), 0, 0.95 * Math.cos(t * 0.19)], turn: { y: 180 + 60 * Math.sin(t * 0.23) - t * 4 } })));
    for (let i = 0; i < 11; i++) S.put(24 + (i < 6 ? -9.4 : 1.5 - (i - 6) * 1.9), -58 + (i < 6 ? (i - 2.5) * 2 : -11), i < 6 ? 180 : 90, 1.3, (m) => person(m, i % 3 ? 'orange' : 'white', (i * 0.37) % 1));
    S.spot('first-team', 24, -58, 1.6, 'The first field', 'In 2023 I co-founded my school’s first VEX team, eleven of us, and became its lead programmer.');

    // ---- Knowing where you are ----
    const way = trail(S, Array.from({ length: 16 }, (_, i) => away(at.lost, i * 22.5, 6.4)), 1.5, { loop: true, scale: 1.5 });
    S.mover((m) => robot(m, 'orange'), way);
    S.mover((m) => { for (let i = 0; i < 34; i++) { const a = i * 2.4, r = 0.28 + 0.75 * Math.sqrt(i / 34); m.push().at(Math.sin(a) * r, 0.05, Math.cos(a) * r).mat('cyan', 0.4, 0.95).box(0.055, 0.03, 0.055).pop(); } }, S.part(way, (t) => { const f = (t % 14) / 14, k = 0.45 + 2.4 * (1 - smooth(0, 0.6, f)) * smooth(0, 0.04, f); return { scale: [k, 1, k] }; }));
    S.spot('knowing-where-you-are', -20, -66, 0.9, 'The lost robot', 'When the wheels slip it guesses where it could be, many times over, and drops the guesses that do not fit.');

    // ---- One team, three, seven, fourteen ----
    for (const [i, bays] of [1, 3, 7, 7, 7].entries()) S.put(-20.4 - i * 2.75, 78, 0, 1, (m) => {
      const w = bays * 0.4;
      m.mat('slate', 0.4).box(w + 0.1, 0.36, 0.5).push().at(0, 0.36, 0).turn('y', 90).mat(['red', 'clay', 'clay', 'stone', 'stone'][i], -0.4).roof(0.6, 0.17, w + 0.2).pop();
      for (let b = 0; b < bays; b++) m.push().at((b - (bays - 1) / 2) * 0.4, 0.03, 0.253).mat('ink').box(0.3, 0.27, 0.01).at(0, 0.02, 0.006).mat('gold', 0, 0.85).box(0.22, 0.2, 0.01).pop();
    });
    crowd(-37, 78, 2.6, 9, 3);
    S.spot('growing-a-program', -26, 78, 1.1, 'The team garages', 'One team became three, then seven, then fourteen: more than 90 members now.');

    // ---- The arena ----
    S.put(40, 122, 0, 1.15, (m) => {
      const out = [[2.1, 0], [2.2, 0.5], [2.12, 0.78]], seats = [[2.12, 0.78], [1.8, 0.62], [1.5, 0.42], [1.16, 0.2], [1.1, 0.06]];
      for (let i = 0; i < 24; i++) m.mat(i % 2 ? 'slate' : 'iron', 0.5).lathe(out, 1, false, i * 15, 15).mat(['blue', 'iron', 'iron', 'red', 'iron', 'iron'][i % 6], -0.3).lathe(seats, 1, false, i * 15, 15);
      m.push().at(0, 0.05, 0).mat('stone', -0.8).cyl(1.12, 0.02, 24).at(0, 0.02, 0).mat('steel', 0.2).box(1.1, 0.04, 1.1).mat('white').box(0.03, 0.05, 1.08).pop();
      for (let i = 0; i < 24; i++) m.push().turn('y', i * 15 + 7).at(0, 0.25, 2.19).mat('gold', 0, 0.85).box(0.2, 0.12, 0.02).pop();
      for (let i = 0; i < 70; i++) { const r = 1.25 + ((i * 0.618) % 1) * 0.75; m.push().turn('y', i * 137.5).at(0, 0.12 + (r - 1.1) * 0.62, r).mat(['white', 'gold', 'orange', 'skin', 'cyan'][i % 5], -0.3).box(0.08, 0.12, 0.07).pop(); }
      for (let i = 0; i < 4; i++) m.push().turn('y', i * 90 + 45).at(0, 0, 2.3).mat('steel').box(0.1, 1.75, 0.1, 0.7).at(0, 1.68, -0.08).turn('x', 25).mat('white', 0.3, 0.95).box(0.5, 0.24, 0.06).pop();
    }, 0.04);
    S.mover((m) => robot(m, 'violet', 'gold'), S.part(S.stand(40, 122, 0), (t) => ({ at: [0.35 * Math.sin(t * 0.4), 0.1, 0.35 * Math.cos(t * 0.33)], turn: { y: t * 14 }, scale: 0.9 })));
    S.spot('vex-worlds', 40, 122, 2.1, 'The arena', 'Four VEX Worlds qualifications, and National Division Finalist twice.');

    // ---- The summer camp ----
    for (let i = 0; i < 7; i++) S.put(-44 + Math.cos(i * 0.62 - 1.9) * 4.6, 10 + (Math.sin(i * 0.62 - 1.9) * 4.6) / 0.72, i * -35 + 110, 1.05, (m) => m.mat(['orange', 'white', 'cyan'][i % 3], -0.2).roof(0.62, 0.46, 0.74).push().at(0, 0.02, 0.376).mat('ink').face([[-0.12, 0, 0], [0.12, 0, 0], [0, 0.28, 0]]).pop());
    S.put(-44, 10, 0, 1.1, (m) => { m.mat('bark').beam([-0.14, 0.03, 0], [0.16, 0.05, 0.05], 0.07).beam([0, 0.03, -0.14], [0, 0.05, 0.15], 0.07).push().at(0, 0.05, 0).mat('orange', 0.6, 0.95).cone(0.1, 0.28, 5).pop(); });
    crowd(-44, 10, 2.8, 13, 1, ['gold', 'cyan', 'orange', 'white']);
    S.put(-41.4, 14.4, 40, 0.9, (m) => robot(m, 'green', 'gold'));
    S.put(-40.6, 6, 0, 1.1, (m) => flag(m, 1.1, 'orange'));
    S.spot('summer-camp', -44, 10, 1.1, 'Robot camp', 'The program ran a robotics summer camp for more than 50 students.');

    // ---- The line ----
    S.put(4, 172, 0, 1, (m) => {
      m.mat('iron').box(4.4, 0.2, 0.44).push().at(0, 0.2, 0).mat('ink', 0.8).box(4.4, 0.02, 0.34).pop();
      for (let i = -8; i < 9; i++) m.push().at(i * 0.25, 0.08, 0.222).mat('gold', -0.6).box(0.08, 0.08, 0.01).pop();
      for (const s of [-1, 1]) {
        m.push().at(s * 2.35, 0, 0).mat('slate', 0.3).box(0.95, 0.72, 1).at(0, 0.72, 0).mat('clay', -0.3).roof(1.05, 0.26, 1.1).pop();
        m.push().at(s * 1.87, 0.2, 0).mat('ink').box(0.03, 0.34, 0.42).pop().push().at(s * 2.35, 0.25, 0.505).mat('gold', 0, 0.85).box(0.5, 0.18, 0.01).pop();
        m.push().at(s * 2.6, 0.8, -0.3).mat('steel').cyl(0.1, 0.62, 6).pop();
      }
    });
    S.mover((m) => { for (let i = -3; i < 3; i++) { m.push().at(i * 0.75 + 0.37, 0.22, 0).mat(i % 2 ? 'orange' : 'steel').box(0.22, 0.12, 0.22).at(0, 0.12, 0).mat('gold', 0.4).cyl(0.05, 0.1, 5, 0.09).pop(); } }, S.part(S.stand(4, 172, 0), (t) => ({ at: [((t * 0.16) % 0.75) - 0.37, 0, 0] })));
    S.put(4, 172, 0, 1, (m) => m.at(0, 0, 0.85).mat('iron').cyl(0.24, 0.22, 8, 0.2));
    const reach = (t) => { const f = (t % 9.4) / 9.4, q = smooth(0.05, 0.35, f) - smooth(0.55, 0.85, f); return { q, dip: smooth(0.36, 0.42, f) - smooth(0.48, 0.54, f) + smooth(0.86, 0.91, f) - smooth(0.95, 1, f) }; };
    const elbow = S.part(S.stand(4, 172, 0), (t) => ({ at: [0, 0.22, 0.85], turn: { y: 180 + reach(t).q * 115 } }));
    S.mover((m) => m.mat('orange').cyl(0.17, 0.16, 8).beam([0, 0.14, 0], [0, 0.8, -0.24], 0.13).push().at(-0.09, 0.8, -0.24).turn('z', -90).mat('iron').cyl(0.1, 0.18, 7).pop(), elbow);
    S.mover((m) => { m.mat('orange', 0.3).beam([0, 0, 0], [0, -0.1, 0.92], 0.1).mat('iron').beam([0, -0.1, 0.92], [0, -0.28, 0.92], 0.07); for (const s of [-1, 1]) m.beam([s * 0.07, -0.26, 0.92], [s * 0.09, -0.4, 0.92], 0.04); }, S.part(elbow, (t) => ({ at: [0, 0.8, -0.24], turn: { x: 4 + reach(t).dip * 13 } })));
    S.spot('awards', 4, 172, 1.4, 'The assembly line', 'National Build, Create and Inspire Awards, across the program.');

    // ---- What lies about ----
    S.scatter({ count: 620, seed: 3, where: (g, n, k) => g.kind === 'valley' && g.h > -0.005 && k < 0.42 && dot(n, at.lost) < 0.985 && dot(n, at.camp) < 0.985, size: [0.6, 1.7] }, (m, k) => rock(m, (k * 2.3) % 1, k > 0.2 ? 'rust' : 'clay'));
    S.scatter({ count: 560, seed: 9, where: (g, n, k) => g.kind === 'deck' && g.mat !== 'iron' && k < 0.3 && ![at.field, at.pits, at.line, at.arena].some((p) => dot(n, p) > 0.97) }, (m, k) => {
      if (k < 0.12) m.mat('iron', 0.4).box(0.34, 0.12, 0.34).push().at(0, 0.12, 0).mat('steel').cyl(0.1, 0.1, 6).pop();
      else if (k < 0.2) m.mat('steel').box(0.05, 0.7, 0.05).push().at(0, 0.7, 0).mat('orange', 0.3, 0.85).box(0.09, 0.08, 0.09).pop();
      else m.mat('clay', -0.2).dome(0.2, 7, 0.8).push().at(0, 0.05, 0.19).mat('gold', 0, 0.8).box(0.08, 0.06, 0.03).pop();
    });
  },
};
