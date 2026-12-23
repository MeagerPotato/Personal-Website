// Sports Analysis, not started yet: a world on the drawing board. Contour lines mark where the hills
// will go and courts are chalked out all over it, but only one piece is ground so far, with a stadium
// going up on it. One ball is already in play, and its path goes right round.
import { fbm } from '../noise.js';
import { latLon, smooth, clamp, dot, cross, norm, mulS, compose, standing, spin, RAD } from '../math.js';
import { near } from '../scene.js';
import { tree, pine, person, flag } from '../models.js';
import { built, grid, mast, arm } from './planned.js';

const at = { patch: latLon(14, 6), bowl: latLon(17, 2), pitch: latLon(1, 16), track: latLon(-20, 112), diamond: latLon(28, 152), court: latLon(-34, -118), tennis: latLon(24, -78), glass: latLon(-42, 40) };
/** Degrees east and north of a place, turned by `a`. */
const local = (c, a) => { const [x, , z] = standing(c, a); return (n) => [Math.asin(dot(n, x)) / RAD, -Math.asin(dot(n, z)) / RAD]; };
const box = (x, y, w, h) => Math.max(Math.abs(x) - w, Math.abs(y) - h);
const on = {
  track: local(at.track, 20), diamond: local(at.diamond, 45), court: local(at.court, -25), tennis: local(at.tennis, 12), pitch: local(at.pitch, -14),
};
// Every drawing: where it is, how wide, and how far a place is from its nearest line, in degrees.
const oval = (x, y, w, r) => Math.hypot(Math.max(0, Math.abs(x) - w), y) - r;
const drawings = [
  [at.track, 17, (n) => { const [x, y] = on.track(n), d = oval(x, y, 6, 5); return Math.min(Math.abs(d), Math.abs(d - 1.6), Math.abs(d - 3.2), d > 0 && d < 3.2 && x > 0 && x < 0.6 ? 0 : 9); }],
  [at.diamond, 19, (n) => { const [x, y] = on.diamond(n).map((v) => v + 5.5), r = Math.hypot(x, y); if (x < -0.4 || y < -0.4) return 9; return Math.min(r < 15 ? Math.min(Math.abs(x), Math.abs(y)) : 9, Math.abs(r - 15), Math.abs(box(x - 3, y - 3, 3, 3)), Math.abs(Math.hypot(x - 3, y - 3) - 0.9)); }],
  [at.court, 14, (n) => { const [x, y] = on.court(n), a = Math.abs(x); return Math.min(Math.abs(box(x, y, 9, 5)), Math.abs(y) < 5 ? Math.abs(x) : 9, Math.abs(Math.hypot(x, y) - 1.7), a < 9 && a > 5.6 ? Math.abs(box(x - Math.sign(x) * 7.3, y, 1.7, 1.6)) : 9, a < 9 ? Math.abs(Math.hypot(a - 8.4, y) - 4.3) : 9); }],
  [at.tennis, 13, (n) => { const [x, y] = on.tennis(n); return Math.min(Math.abs(box(x, y, 8, 4)), Math.abs(box(x, y, 8, 3)), Math.abs(box(x, y, 4.2, 3)), Math.abs(x) < 4.2 ? Math.abs(y) : 9, Math.abs(y) < 4.6 ? Math.abs(x) : 9); }],
].map(([c, r, f]) => ({ c, cos: Math.cos(r * RAD), f }));

/** The drawing board: the grid, dark even in full sun, with contour lines where there will be hills. */
export function board(n, s, k, step, seed) {
  if (!grid(n, s, k, step)) return false;
  if (k > 0.16) { s.tone = -0.6; return true; }
  const hill = Math.max(0, fbm(n, 1.8, 2, seed) * 15 + 0.6), ring = Math.floor(hill), f = hill - ring;
  s.glow = 0;
  s.h = -0.012 + ring * 0.006;
  if (s.mat === 'blue') s.tone = -1.3 + ring * 0.25;
  else if (ring && f < 0.13) { s.mat = 'blue'; s.tone = -1.7 + ring * 0.2; }
  else s.tone = Math.min(-1.5, -2.3 + ring * 0.4) + s.tone * 0.3;
  return true;
}

export default {
  id: 'sports-analysis', R: 8, tilt: 19, day: 66, precess: 88, cloud: 0, air: 0.6, sway: 0.05,
  surface(n, s) {
    s.kind = '';
    const reach = near(n, at.patch, 50), k = reach > 0 ? built(n, at.patch, 50) : 0;
    if (board(n, s, k, 12, 44)) {
      if (k > 0.16) return;
      for (const d of drawings) if (dot(n, d.c) > d.cos) {
        const e = d.f(n);
        if (e < 0.4) { s.mat = 'cyan'; s.tone = 0; }
        else if (s.mat === 'blue') s.tone -= 0.9;
        s.h = -0.012;
        return;
      }
      return;
    }
    const wild = fbm(n, 6, 3, 9), v = k - 0.2, bowl = near(n, at.bowl, 15), pitch = near(n, at.pitch, 11);
    let h = 0.004 + smooth(0, 0.2, v) * 0.012 + Math.max(0, fbm(n, 3, 3, 6)) * 0.07 * smooth(0.05, 0.3, v);
    const flat = Math.max(smooth(0.1, 0.5, bowl), smooth(0.1, 0.5, pitch));
    s.h = h + (0.016 - h) * flat;
    if (v < 0.05 + wild * 0.05) { s.mat = v < 0.02 ? 'bark' : 'dune'; s.tone = wild * 2 - 0.4; s.kind = 'earth'; return; }
    const [x, y] = on.pitch(n), b = box(x, y, 5.2, 3.4);
    if (pitch > 0 && b < 0.9) {
      const line = Math.min(Math.abs(b), b < 0 ? Math.abs(x) : 9, Math.abs(Math.hypot(x, y) - 1.2), b < 0 ? Math.abs(box(x - Math.sign(x) * 4.4, y, 0.9, 1.4)) : 9);
      s.mat = line < 0.22 ? 'white' : 'grass';
      s.tone = line < 0.22 ? 0 : Math.floor(x / 1.15) % 2 ? 0.5 : -0.2;
      return;
    }
    if (bowl > 0.55) { s.mat = bowl < 0.62 ? 'stone' : 'dune'; s.tone = -0.8 + wild; return; }
    s.mat = h > 0.034 ? 'moss' : wild > 0.05 ? 'forest' : wild > -0.12 ? 'grass' : 'meadow';
    s.tone = wild * 2;
    s.kind = s.mat === 'forest' ? 'wood' : 'green';
  },
  build(S) {
    // ---- The stadium, half built, and its crane ----
    const bank = (m, a, b, high) => {
      // A slice of stand: steps of seats inside, a wall on columns outside.
      const r = [1.25, 1.52, 1.79, 2.06], y = [0.14, 0.34, 0.54, 0.74].map((v) => v * high);
      const prof = [[2.2, y[3]], [r[3], y[3]], [r[3], y[2]], [r[2], y[2]], [r[2], y[1]], [r[1], y[1]], [r[1], y[0]], [r[0], y[0]], [r[0], 0]];
      m.mat('stone', -0.2).lathe(prof, 1, false, a, b - a).mat('white', -0.6).lathe([[2.2, 0], [2.32, y[3] * 0.6], [2.2, y[3]]], 1, false, a, b - a);
    };
    S.put(17, 2, 25, 1.1, (m) => {
      m.scale(1.28, 1, 1).mat('grass', 0.3).cyl(1.2, 0.02, 24);
      for (let i = -2; i < 3; i += 2) m.push().at(i * 0.3, 0.021, 0).mat('grass', -0.5).box(0.28, 0.004, 1.5).pop();
      m.push().at(0, 0.026, 0).mat('white').box(0.03, 0.003, 1.5).pop();
      for (let i = 0; i < 24; i++) if (i < 14) bank(m, i * 15, i * 15 + 15, i > 11 ? 0.6 : 1);
        else if (i < 21) {
          // Not poured yet: columns and rakers.
          m.push().turn('y', i * 15 + 7).mat('gold', -0.6).beam([0, 0, 2.2], [0, 0.74, 2.2], 0.05).beam([0, 0.05, 1.25], [0, 0.74, 2.2], 0.05).beam([-0.28, 0.4, 2.2], [0.28, 0.4, 2.2], 0.04).pop();
        }
      for (let i = 0; i < 60; i++) { const k = (i * 0.618) % 1, step = Math.floor(k * 3); m.push().turn('y', ((i * 137.5) % 170) + 4).at(0, [0.14, 0.34, 0.54][step], 1.4 + step * 0.27).mat(['green', 'cyan', 'green', 'white'][i % 4], -0.4).box(0.09, 0.07, 0.07).pop(); }
      for (const a of [30, 95, 160]) m.push().turn('y', a).at(0, 0, 2.4).mat('steel').box(0.07, 1.35, 0.07).at(0, 1.3, -0.05).turn('x', 25).mat('white', 0.2, 0.85).box(0.42, 0.2, 0.05).pop();
    }, 0.02);
    S.put(9.4, -8, 0, 1.15, (m) => mast(m, 2.1));
    S.mover((m) => arm(m, 1.7), S.part(S.stand(9.4, -8, 0, undefined, 1.15), (t) => ({ at: [0, 2.1, 0], turn: { y: -60 + Math.sin(t * 0.11) * 65 } })));
    for (const [la, lo, h, c] of [[7.6, -3, 20, 'steel'], [6.8, -5.4, 70, 'wood'], [11.2, -12.6, 10, 'stone']]) S.put(la, lo, h, 1, (m) => { for (let i = 0; i < 3; i++) m.mat(c, i * 0.3 - 0.3).box(0.6 - i * 0.12, 0.09, 0.3).at(0, 0.09, 0); });
    for (let i = 0; i < 7; i++) S.put(6 + (i % 3) * 1.5, -9 + i * 2.1, i * 77, 1.2, (m) => { person(m, 'orange', (i * 0.37) % 1); m.at(0, 0.3, 0).mat('gold', 0.4).box(0.08, 0.03, 0.08); });
    S.spot('sports-analysis', 17, 2, 1.9, 'Sports Analysis', 'Research I want to do. Nothing has started yet, so the stadium is only half here.');

    // ---- Out on the drawing: what is chalked, and a peg at every corner ----
    const peg = (m, c = 'orange') => m.mat('white', 0, 0.95).box(0.03, 0.34, 0.03).push().at(0.07, 0.24, 0).mat(c, 0.2, 0.95).box(0.13, 0.08, 0.015).pop();
    const at2 = (c, a, x, y) => { const [ex, , ez] = standing(c, a), q = norm([0, 1, 2].map((k) => c[k] + ex[k] * Math.tan(x * RAD) - ez[k] * Math.tan(y * RAD))); return q; };
    for (const [c, a, pts] of [[at.track, 20, [[-11.6, 0], [11.6, 0], [0, 8.6], [0, -8.6]]], [at.diamond, 45, [[-5.5, -5.5], [0.5, -5.5], [0.5, 0.5], [-5.5, 0.5], [9.5, -5.5], [-5.5, 9.5]]], [at.court, -25, [[-9, -5], [9, -5], [9, 5], [-9, 5]]], [at.tennis, 12, [[-8, -4], [8, -4], [8, 4], [-8, 4]]]])
      for (const [x, y] of pts) S.putAt(at2(c, a, x, y), 0, 1.1, (m) => peg(m));
    const plan = (m, w, h, d) => { for (const y of [0, h]) for (const s of [-1, 1]) m.beam([-w, y, s * d], [w, y, s * d], 0.03).beam([s * w, y, -d], [s * w, y, d], 0.03); for (const x of [-w, w]) for (const z of [-d, d]) m.beam([x, 0, z], [x, h, z], 0.03); };
    // Two hoops, a net and a grandstand, still only lines.
    for (const s of [-1, 1]) S.putAt(at2(at.court, -25, s * 9, 0), -25 + s * -90, 1.1, (m) => { m.mat('cyan', 0, 0.95).beam([0, 0, 0], [0, 0.72, 0], 0.035).push().at(0, 0.62, 0).beam([-0.2, 0, 0], [0.2, 0, 0], 0.03).beam([-0.2, 0.28, 0], [0.2, 0.28, 0], 0.03).beam([-0.2, 0, 0], [-0.2, 0.28, 0], 0.03).beam([0.2, 0, 0], [0.2, 0.28, 0], 0.03).pop().push().at(0, 0.66, 0.14).mat('orange', 0, 0.95).ring(0.09, 0.02, 8, 3).pop(); });
    S.putAt(at.tennis, 12 + 90, 1.1, (m) => { m.mat('cyan', 0, 0.95); for (const y of [0.06, 0.24]) m.beam([-1.05, y, 0], [1.05, y, 0], 0.025); for (let i = -4; i < 5; i++) m.beam([i * 0.26, 0, 0], [i * 0.26, 0.26, 0], 0.02); });
    S.putAt(at2(at.track, 20, 0, 11.4), 20, 1.1, (m) => { m.mat('cyan', 0, 0.95); plan(m, 1.1, 0.5, 0.28); for (let i = 0; i < 3; i++) m.beam([-1.1, 0.16 * i, 0.28 - i * 0.18], [1.1, 0.16 * i, 0.28 - i * 0.18], 0.025); });
    S.spot('track', -20, 112, 0.7, 'A track, on paper', 'Every line here is a plan. This page fills in when the work starts.');
    S.spot('diamond', 28, 152, 0.7, 'A diamond, on paper', 'I would like to start from a question here, not from a product.');
    S.spot('court', -34, -118, 1, 'A court, on paper', 'The hoops are up, in outline. The data comes later.');

    // ---- A telescope for the moon next door ----
    S.put(-42, 40, 20, 1.15, (m) => {
      for (let i = 0; i < 3; i++) m.push().turn('y', i * 120).mat('wood').beam([0, 0.5, 0], [0, 0, 0.26], 0.04).pop();
      m.push().at(0, 0.54, 0).turn('x', 48).mat('white', 0.2).cyl(0.07, 0.55, 7, 0.1).at(0, -0.2, 0).mat('gold').cyl(0.05, 0.22, 6).pop();
      m.push().at(0.32, 0, 0.2), person(m, 'green', 0.7), m.pop();
      m.push().at(-0.5, 0, 0.1), peg(m, 'gold'), m.pop();
    });
    S.spot('kalshi-lookout', -42, 40, 1.1, 'The lookout', 'The moon up there is Kalshi: a project that grows out of this research.');

    // ---- One ball, all the way round ----
    // It bounces from the stadium over every court and back. A dotted line shows each flight.
    const stops = [at.bowl, at.glass, at.track, at.diamond, at.tennis, at.court, latLon(-8, -40)].map((n, i) => (i === 1 ? latLon(-16, 58) : n));
    const flights = stops.map((a, i) => { const b = stops[(i + 1) % stops.length], w = Math.acos(clamp(dot(a, b), -1, 1)); return { a, b, w, axis: norm(cross(a, b)), up: 0.1 + w * 0.13, sec: 2.6 + w * 2.2 }; });
    const fly = (f, u) => mulS(spin(f.a, f.axis, f.w * u), S.R * (1.012 + f.up * 4 * u * (1 - u)));
    for (const f of flights) for (let k = 1, n = Math.round(f.w * 22); k < n; k++) S.mesh.mat(f === flights[0] ? 'white' : 'cyan', f === flights[0] ? 0 : -0.3, 0.95).beam(fly(f, k / n), fly(f, (k + 0.45) / n), S.k * 0.085);
    const all = flights.reduce((q, f) => q + f.sec, 0);
    S.mover((m) => { m.mat('orange', 0.2).ball(0.17, 8).mat('ink').ring(0.166, 0.012, 14, 3).push().turn('x', 90).ring(0.166, 0.012, 14, 3).pop(); }, (t) => {
      let u = ((t % all) + all) % all, i = 0;
      while (u > flights[i].sec && i < flights.length - 1) u -= flights[i++].sec;
      const p = fly(flights[i], Math.min(1, u / flights[i].sec)), [x, y, z] = standing(norm(p), 0), a = t * 3;
      return compose(p, [spin(x, z, a), spin(y, z, a), z], S.k * 1.3);
    });
    S.scatter({ count: 420, seed: 5, lat: 14, lon: 6, reach: 44, where: (g, n, k) => g.kind === 'wood' || (g.kind === 'green' && k < 0.1), size: [0.7, 1.15] }, (m, k) => (k > 0.6 ? pine(m, k) : tree(m, k * 2, k > 0.3 ? 'forest' : 'grass')));
    for (const s of [-1, 1]) S.putAt(at2(at.pitch, -14, s * 5.2, 0), -14 + 90, 1, (m) => { m.mat('white').beam([-0.22, 0, 0], [-0.22, 0.24, 0], 0.03).beam([0.22, 0, 0], [0.22, 0.24, 0], 0.03).beam([-0.22, 0.24, 0], [0.22, 0.24, 0], 0.03); });
    for (let i = 0; i < 8; i++) S.putAt(at2(at.pitch, -14, Math.sin(i * 2.4) * 3.6, Math.cos(i * 1.9) * 2.4), i * 71, 1.15, (m) => person(m, i % 2 ? 'cyan' : 'white', (i * 0.37) % 1));
    S.put(8.5, 24, 0, 1.1, (m) => flag(m, 0.9, 'green'));
  },
};
