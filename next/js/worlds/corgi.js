// Corgi Hackathon: soft downs with one chalk lane that wanders all the way round and meets itself.
// It is the seam of a tennis ball, and somebody is running along it after a smaller one.
import { fbm, noise } from '../noise.js';
import { latLon, smooth, norm, cross, dot, spin, mulS, mad, compose, RAD } from '../math.js';
import { near } from '../scene.js';
import { flag, house, lamp, person, tree } from '../models.js';

// The seam: one closed curve, the same length on either side. A few hundred points of it.
const N = 480, TILT = 28;
const seam = Array.from({ length: N }, (_, i) => {
  const t = (i / N) * 2 * Math.PI, p = [0.75 * Math.cos(t) + 0.25 * Math.cos(3 * t), 0.866 * Math.sin(2 * t), 0.75 * Math.sin(t) - 0.25 * Math.sin(3 * t)];
  return spin(norm(p), [0, 0, 1], TILT * RAD);
});
/** How far n is from the seam, in degrees. */
const away = (n) => {
  let best = -2, at = 0;
  for (let i = 0; i < N; i += 12) { const p = seam[i], d = n[0] * p[0] + n[1] * p[1] + n[2] * p[2]; if (d > best) { best = d; at = i; } }
  if (best < 0.94) return 40;
  for (let i = at - 11; i < at + 12; i++) { const p = seam[(i + N) % N], d = n[0] * p[0] + n[1] * p[1] + n[2] * p[2]; if (d > best) best = d; }
  return Math.acos(Math.min(1, best)) / RAD;
};

// Ponds: where, how wide. Pads: level ground to build on.
const ponds = [[-28, 34, 9], [40, 96, 10], [-10, 158, 9], [30, -148, 8], [-52, -100, 10], [62, 8, 7]].map(([la, lo, r]) => [latLon(la, lo), r]);
const PADS = { frame: [6, 44], stones: [-34, -14], home: [36, -62], steps: [-20, 116], bench: [17, -152], post: [-24, -112] };
const pads = Object.values(PADS).map(([la, lo]) => latLon(la, lo));
const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

export default {
  id: 'corgi', R: 8, space: 'hackathons', tilt: 20, day: 64, precess: 88, cloud: 0.12, air: 0.8, sway: 0.07,
  surface(n, s) {
    const wild = fbm(n, 3.2, 3, 5), d = away(n) + wild * 1.2;
    const down = fbm(n, 1.8, 4, 31);
    s.h = 0.014 + down * 0.075 + wild * 0.012;
    let pad = 0, pond = 0;
    for (const c of pads) pad = Math.max(pad, near(n, c, 10));
    for (const [c, r] of ponds) pond = Math.max(pond, near(n, c, r) + (near(n, c, r * 2) > 0 ? wild * 0.8 : 0));
    pad = smooth(0.1, 0.6, pad);
    s.h += (0.012 - s.h) * pad;
    // The nap of the felt: short strokes, all combed one way and then another.
    const w = down * 3, nap = noise(n[0] * 34 + w, n[1] * 12 + w * 2, n[2] * 34 - w);
    if (d < 2.1) {
      s.h -= 0.008;
      s.mat = 'stone';
      s.tone = nap * 0.8 + 0.2 - (d > 1.5 ? 0.9 : 0);
      return;
    }
    if (pond > 0.3 && d > 4.5) {
      s.h = 0.002;
      s.mat = pond > 0.62 ? 'sea' : pond > 0.4 ? 'shoal' : 'moss';
      s.tone = noise(n[0] * 9, n[1] * 22, n[2] * 9) * 0.5 - (pond > 0.4 ? 1.1 : 0.9);
      s.wet = pond > 0.4 ? 1 : 0;
      return;
    }
    s.h += 0.012 * Math.exp(-(((d - 3.2) / 1.1) ** 2));
    s.mat = down + nap * 0.12 > 0.09 ? 'moss' : wild + nap * 0.1 < -0.12 ? 'grass' : 'meadow';
    s.tone = nap * 1.5 + wild * 2 - (s.mat === 'meadow' ? 1.1 : s.mat === 'grass' ? 0.8 : 0.1) - (d < 3.4 ? 0.7 : 0);
    if (pad < 0.3 && hash(Math.floor(n[0] * 60), Math.floor(n[1] * 60) + Math.floor(n[2] * 60) * 5) < 0.012 + smooth(0, 0.25, down) * 0.03) s.glow = 0.5; // fireflies
    // Wild flowers, in drifts.
    const drift = fbm(n, 5, 2, 44);
    if (drift > 0.16 && pad < 0.5 && hash(Math.floor(n[0] * 70), Math.floor(n[1] * 70) + Math.floor(n[2] * 70) * 3) < (drift - 0.16) * 2.4) { s.mat = down > 0 ? 'gold' : 'violet'; s.tone = s.mat === 'gold' ? -0.7 : 0.3; }
  },

  build(S) {
    const { R, k } = S, at = (id, dla = 0, dlo = 0) => [PADS[id][0] + dla, PADS[id][1] + dlo];
    // ---- Somebody running, for ever, after a ball ----
    const lane = (deg) => {
      const u = ((((deg / LAP) % 1) + 1) % 1) * N, i = Math.floor(u), f = u - i, p = seam[i], q = seam[(i + 1) % N];
      const up = norm([0, 1, 2].map((j) => p[j] + (q[j] - p[j]) * f)), fwd = norm(mad([q[0] - p[0], q[1] - p[1], q[2] - p[2]], up, -dot([q[0] - p[0], q[1] - p[1], q[2] - p[2]], up)));
      return [up, fwd];
    };
    const hs = seam.map((p) => S.ground(p).h), level = (deg) => { const u = ((((deg / LAP) % 1) + 1) % 1) * N, i = Math.floor(u); return R * (1 + hs[i] + (hs[(i + 1) % N] - hs[i]) * (u - i)); };
    const along = (ahead, scale, lift = () => 0) => (t) => { const g = t * 5.5 + ahead, [up, fwd] = lane(g); return compose(mulS(up, level(g) + lift(t) * k), [cross(up, fwd), up, fwd], scale * k); };
    const gait = (t) => Math.sin(t * 9), dog = along(0, 1.25, (t) => 0.04 + 0.07 * Math.abs(gait(t)));
    S.mover(corgi, dog);
    for (const [x, z, ph] of [[-0.1, 0.24, 0], [0.1, 0.24, 0.5], [-0.1, -0.27, 2.6], [0.1, -0.27, 3.1]]) S.mover(leg, S.part(dog, (t) => ({ at: [x, 0.2, z], turn: { x: 42 * Math.sin(t * 9 + ph) } })));
    S.mover((m) => ball(m, 0.17), S.part(along(15, 1, (t) => 0.2 + 0.75 * Math.abs(Math.sin(t * 2.4))), (t) => ({ turn: { x: t * 260 } })));
    // The line the race starts and ends at.
    const [here, ahead] = lane(4), arch = S.mesh.push().frame([cross(here, ahead), here, ahead], mulS(here, level(4))).scale(k);
    for (const x of [-0.78, 0.78]) arch.mat('white', -0.4).beam([x, -0.05, 0], [x, 1.25, 0], 0.08);
    arch.push().at(0, 1, 0).mat('orange', -0.6).box(1.64, 0.3, 0.07).pop();
    for (let i = 0; i < 8; i++) arch.push().at(i * 0.15 - 0.525, 0.004, i % 2 ? 0.075 : -0.075).mat('ink', 0.4).box(0.15, 0.02, 0.15).pop();
    arch.pop();
    S.spot('corgi', Math.asin(here[1]) / RAD, Math.atan2(here[0], here[2]) / RAD, 1.6, 'Corgi Hackathon', 'At Y Combinator’s Startup School, summer 2026. The planet is a tennis ball, naturally.');

    // ---- RunItBack: a photo you can walk into ----
    S.put(...at('frame'), 20, 1.15, (m) => {
      const W = 1.5, H = 1.1;
      m.push().at(0, 0.08, -0.5);
      for (const [x, y, w, h] of [[0, 0, W + 0.24, 0.12], [0, H + 0.12, W + 0.24, 0.12], [-W / 2 - 0.06, 0.12, 0.12, H], [W / 2 + 0.06, 0.12, 0.12, H]]) m.push().at(x, y, 0).mat('white', -0.5).box(w, h, 0.14).pop();
      const pane = (pts, c, tone, z) => m.mat(c, tone).face(pts.map(([x, y]) => [x * W - W / 2, 0.12 + y * H, z]));
      pane([[0, 0], [1, 0], [1, 1], [0, 1]], 'orange', 0.6, 0);
      pane([[0, 0.5], [1, 0.5], [1, 0.72], [0, 0.72]], 'gold', 1.2, 0.006);
      pane([[0.62, 0.52], [0.8, 0.52], [0.8, 0.72], [0.62, 0.72]], 'gold', 2, 0.012);
      pane([[0, 0], [1, 0], [1, 0.3], [0.74, 0.44], [0.42, 0.36], [0.2, 0.52], [0, 0.42]], 'violet', 0.8, 0.018);
      pane([[0, 0], [1, 0], [1, 0.2], [0, 0.26]], 'shoal', 0.8, 0.024);
      m.pop();
      // What was in it, spilling out on to the grass.
      m.push().at(0, 0.03, -0.42).mat('shoal', -1.6).face([[-0.72, 0, 0], [-0.95, 0, 1.1], [0.1, 0, 1.35], [0.75, 0, 0]]).at(0, 0.012, 0).mat('sand', -1.2).face([[0.2, 0, 0], [0.05, 0, 1.4], [1.1, 0, 1.25], [0.72, 0, 0]]).pop();
      m.push().at(0.62, 0.04, 0.35).scale(0.7).turn('y', -30);
      house(m, 'white', 'brick');
      m.pop().push().at(0.95, 0.03, 0.72).scale(0.8);
      tree(m, 0.6);
      m.pop().push().at(0.35, 0.03, 0.72);
      person(m, 'pink', 0.7);
      m.pop().push().at(-0.42, 0.04, 0.45).turn('y', 40).mat('white').slab([[-0.2, 0], [0.18, 0], [0.28, 0.08], [-0.24, 0.08]], 0.12).mat('wood').box(0.03, 0.45, 0.03).mat('gold').slab([[0.03, 0.12], [0.2, 0.12], [0.03, 0.44]], 0.015).pop();
    });
    S.spot('runitback', ...at('frame'), 1.7, 'RunItBack', 'It turns a single photo into a 3D place you can step into.');

    // ---- Twelve stones, one an hour ----
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * 2 * Math.PI, c = Math.cos(PADS.stones[0] * RAD);
      S.put(...at('stones', Math.cos(a) * 6, (Math.sin(a) * 6) / c), -(a / RAD), 1, (m) => m.mat('stone', -0.6 + hash(i, 2) * 0.8).box(0.3, 0.5 + hash(i, 1) * 0.2 + (i % 3 ? 0 : 0.22), 0.18, 0.86));
    }
    S.put(...at('stones'), 0, 1, (m) => m.mat('stone', -0.9).cyl(0.7, 0.05, 12).at(0, 0.05, 0).turn('x', -38).mat('gold', -0.8).box(0.09, 1.25, 0.09, 0.4));
    S.spot('twelve-hours', ...at('stones'), 1.4, 'Twelve hours', 'All the time there was to build it. One stone for each.');

    // ---- Kennels ----
    for (const [dla, dlo, h, c] of [[0, 0, 160, 'red'], [-3.6, 6, 200, 'cyan']]) S.put(...at('home', dla, dlo), h, 1.05, (m) => {
      m.mat('white', -0.6).box(0.7, 0.42, 0.8).push().at(0, 0.42, 0).mat(c, -0.7).roof(0.94, 0.4, 0.96).pop();
      m.push().at(0, 0, 0.405).mat('ink').face([[-0.17, 0, 0], [0.17, 0, 0], [0.17, 0.24, 0], [0.08, 0.35, 0], [-0.08, 0.35, 0], [-0.17, 0.24, 0]]).pop();
    });
    S.put(...at('home', -4, -3), 210, 1.15, (m) => corgi(m, true));
    S.put(...at('home', -5.4, 3.4), 30, 1, (m) => m.mat('red', -0.6).cyl(0.24, 0.13, 8, 0.19).at(0, 0.1, 0).mat('shoal', 0.4).cyl(0.17, 0.045, 8));
    S.put(...at('home', -1.4, -6), 60, 1, (m) => { m.mat('white').beam([-0.2, 0.06, 0], [0.2, 0.06, 0], 0.08); for (const x of [-0.24, 0.24]) for (const z of [-0.06, 0.06]) m.push().at(x, 0.07, z).ball(0.07, 5).pop(); });
    S.spot('kennels', ...at('home'), 1.3, 'Good dogs', 'One is asleep. The other has been running since the hackathon ended.');

    // ---- Fifth of a thousand ----
    S.put(...at('steps'), 10, 1.1, (m) => {
      [['stone', 1], ['stone', 0.82], ['stone', 0.66], ['stone', 0.5], ['gold', 0.36]].forEach(([c, h], i) => m.push().at(i * 0.42 - 0.84, 0, 0).mat(c, c === 'gold' ? -0.4 : -0.7).box(0.4, h * 0.9, 0.5).pop());
      m.push().at(0.84, 0.33, 0);
      person(m, 'violet', 0.8);
      m.at(0.16, 0, 0);
      flag(m, 0.8, 'gold');
      m.pop();
    });
    for (let i = 0; i < 22; i++) S.put(...at('steps', -3.4 - (i % 3) * 0.9 - hash(i, 1) * 0.4, (Math.floor(i / 3) - 3) * 1.1 + hash(i, 2) * 0.5), i * 17, 1.1, (m) => person(m, ['cyan', 'white', 'pink', 'orange'][i % 4], hash(i, 3)));
    S.spot('fifth-place', ...at('steps'), 1.5, 'Fifth of more than 1,000', 'RunItBack placed 5th of more than 1,000 competitors.');

    // ---- Remembering ----
    S.put(...at('bench'), 200, 1.1, (m) => {
      m.push().at(0.1, 0, -0.5).scale(2.1);
      tree(m, 0.2, 'forest');
      m.pop().mat('wood', 0.3).push().at(0, 0.2, 0.1).box(0.9, 0.05, 0.26).at(0, 0.05, -0.12).box(0.9, 0.28, 0.04).pop();
      for (const x of [-0.36, 0.36]) m.push().at(x, 0, 0.1).mat('iron').box(0.05, 0.2, 0.22).pop();
      for (const [x, c] of [[-0.14, 'pink'], [0.12, 'cyan']]) { m.push().at(x, 0.2, 0.12); person(m, c, x > 0 ? 0.3 : 0.8); m.pop(); }
    });
    S.put(...at('bench', -2, 4), 0, 1, (m) => lamp(m, 0.6));
    S.spot('reminiscence', ...at('bench'), 1.6, 'A place to remember', 'RunItBack is for reminiscence therapy, for people living with dementia.');

    // ---- The write-up, on its way ----
    S.put(...at('post'), 330, 1.2, (m) => {
      m.mat('wood', -0.4).box(0.08, 0.95, 0.08);
      m.push().at(0.18, 0.66, 0.05).turn('z', 4).mat('white', -0.6).slab([[-0.34, 0], [0.3, 0], [0.44, 0.1], [0.3, 0.2], [-0.34, 0.2]], 0.05).pop();
      m.push().at(-0.14, 0.4, 0.05).turn('z', -5).mat('gold', -0.9).slab([[-0.42, 0.09], [-0.3, 0], [0.3, 0], [0.3, 0.18], [-0.3, 0.18]], 0.05).pop();
      m.push().at(0.6, 0, 0.3).mat('violet', -0.6).box(0.34, 0.24, 0.26).at(0, 0.24, 0).mat('white').box(0.2, 0.02, 0.16).pop();
    });
    S.spot('write-up', ...at('post'), 1.2, 'The write-up', 'It is on its way. The dog is faster.');

    // ---- Hedges, copses, tufts, dandelions, drifting seeds ----
    const hedge = (la, lo, la1, lo1) => { const a = latLon(la, lo), b = latLon(la1, lo1), n = Math.ceil(Math.acos(dot(a, b)) / RAD / 1.55); for (let i = 0; i <= n; i++) { const p = norm(mad(mulS(a, 1 - i / n), b, i / n)); if (away(p) > 3.4 && !S.ground(p).wet) S.putAt(p, i * 60, 1, (m) => m.mat('forest', hash(i, la) * 1.2 - 0.8).lathe([[0.24, 0], [0.27, 0.22], [0.12, 0.4], [0, 0.42]], 5)); } };
    for (const h of [[46, -78, 30, -84], [30, -84, 22, -62], [22, -62, 26, -46], [-6, 60, 14, 66], [14, 66, 24, 48], [-30, 100, -34, 124], [-34, 124, -22, 134], [8, 174, 26, 172], [-46, 40, -60, 10], [-14, -128, -36, -128], [70, 120, 56, 160]]) hedge(...h);
    S.scatter({ count: 620, seed: 6, where: (g, n) => !g.wet && g.mat !== 'stone' && fbm(n, 2.4, 2, 70) > 0.2 && away(n) > 5 && pads.every((p) => dot(p, n) < 0.98), size: [0.9, 1.5] }, (m, q) => { tree(m, q, q > 0.5 ? 'forest' : 'grass'); });
    S.scatter({ count: 2100, seed: 11, where: (g) => !g.wet && g.mat !== 'stone', size: [0.8, 1.5] }, (m, q, g) => {
      m.mat(g.mat === 'gold' || g.mat === 'violet' ? 'meadow' : g.mat, q * 1.4 - 0.9).sway(0.5);
      const up = [[0, 1, 0], [0, 1, 0], [0, 1, 0]]; // lit like the ground it grows out of
      m.face([[-0.13, 0, 0], [0.13, 0, 0], [0.05, 0.24, 0]], up).face([[0.13, 0, 0], [-0.13, 0, 0], [0.05, 0.24, 0]], up);
      m.sway(0);
    });
    S.scatter({ count: 260, seed: 12, where: (g, n) => !g.wet && g.mat !== 'stone', size: [0.8, 1.2] }, (m, q) => {
      m.mat('grass', -0.6).sway(0.4).box(0.03, 0.2, 0.03).at(0, 0.18, 0);
      if (q > 0.5) m.mat('gold', -0.2).cyl(0.075, 0.05, 5);
      else m.mat('white', -0.3).at(0, 0.06, 0).ball(0.085, 4);
      m.sway(0);
    });
    for (const [la, lo, h, up, v] of [[10, -20, 40, 0.75, 3.2], [-30, 80, 100, 0.95, 2.6], [40, 170, 210, 0.85, 3]]) S.mover((m) => { for (let i = 0; i < 9; i++) m.push().at((hash(i, 1) - 0.5) * 2.6, (hash(i, 2) - 0.5) * 0.9, (hash(i, 3) - 0.5) * 2.6).mat('white', 0.2).ball(0.05, 4).at(0, -0.12, 0).mat('stone', -1).box(0.02, 0.1, 0.02).pop(); }, S.circle(la, lo, h, up, v, { bob: 0.12 }));
  },
};

/** Once round the seam, in degrees of the ball. */
const LAP = seam.reduce((s, p, i) => s + Math.acos(Math.min(1, dot(p, seam[(i + 1) % N]))), 0) / RAD;

/** Long, low, and mostly ears. Asleep it lies flat. */
function corgi(m, asleep = false) {
  const y = asleep ? 0.13 : 0.3;
  m.push().at(0, y, 0).turn('x', 90).mat('orange', -0.7).lathe([[0, -0.44], [0.15, -0.4], [0.185, -0.1], [0.18, 0.22], [0.1, 0.36], [0, 0.38]], 8).pop();
  m.push().at(0, y - 0.055, 0.03).turn('x', 90).mat('white', -0.3).lathe([[0, -0.4], [0.15, -0.36], [0.16, 0.2], [0.13, 0.4], [0, 0.42]], 8).pop();
  m.push().at(0, y + 0.02, -0.43).mat('white', -0.2).ball(0.075, 5).pop();
  m.push().at(0, asleep ? 0.12 : y + 0.15, asleep ? 0.48 : 0.42);
  m.mat('orange', -0.6).push().at(0, -0.02, 0).box(0.27, 0.22, 0.24, 0.86).pop();
  m.push().at(0, -0.01, 0.13).mat('white').box(0.13, 0.1, 0.17).at(0, 0.065, 0.075).mat('ink').box(0.055, 0.045, 0.04).pop();
  m.push().at(0, 0.08, 0.115).mat('white').box(0.06, 0.12, 0.02).pop();
  for (const s of [-1, 1]) {
    m.push().at(s * 0.075, 0.1, 0.122).mat('ink').box(0.035, 0.045, 0.01).pop();
    m.push().at(s * 0.09, 0.18, 0).turn('z', -s * 14).mat('orange', -0.4).slab([[-0.075, 0], [0.075, 0], [0, 0.2]], 0.05).push().at(0, 0.025, 0.03).mat('pink', -0.4).slab([[-0.04, 0], [0.04, 0], [0, 0.11]], 0.01).pop().pop();
  }
  m.pop();
  if (asleep) for (const s of [-1, 1]) m.push().at(s * 0.13, 0, 0.36).mat('white', -0.4).box(0.07, 0.07, 0.22).pop();
}
function leg(m) {
  m.push().at(0, -0.1, 0).mat('orange', -0.8).box(0.09, 0.14, 0.11).at(0, -0.1, 0.01).mat('white', -0.2).box(0.085, 0.11, 0.12).pop();
}
function ball(m, r) {
  m.mat('meadow', 1.2).ball(r, 8).mat('white').push().turn('x', 60).ring(r * 0.97, r * 0.13, 12, 4).pop();
}
