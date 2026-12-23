// Model Rocketry: high red desert, mesas in bands of colour and canyons between them. The dry lake
// beds are flat for miles, and somebody is always launching from one.
import { fbm, noise } from '../noise.js';
import { latLon, smooth, RAD } from '../math.js';
import { near } from '../scene.js';
import { cactus, tree, rock, person, flag, dish } from '../models.js';
import { trail } from './days2meet.js';

const at = {
  range: latLon(17, 4), shop: latLon(8, 74), arc: latLon(-24, 40), shed: latLon(36, -38), found: latLon(-8, -92), mast: latLon(40, 150), ball: latLon(4, 128),
  basalt: latLon(-66, -150), dunes: latLon(-6, -150), lake2: latLon(-24, 40), lake3: latLon(22, -140),
};
const lakes = [[at.range, 21], [at.lake2, 14], [at.lake3, 11]];
const flat = [[at.shop, 10, 0.006], [at.shed, 14, 0.012], [at.found, 7, 0.008], [at.mast, 7, 0.05], [at.ball, 8, 0.006]];

// ---- things ----
/** A model rocket: long and thin, on three fins. */
const model = (m, body = 'white', trim = 'red', h = 1, r = 0.075) => {
  m.mat(body).lathe([[r, 0.04], [r, h * 0.72]], 7).mat(trim).lathe([[r, h * 0.72], [r * 0.72, h * 0.88], [0, h]], 7);
  m.push().at(0, h * 0.42, 0).mat(trim).cyl(r * 1.08, 0.07, 7).pop();
  for (let i = 0; i < 3; i++) m.push().turn('y', i * 120).mat(trim, -0.2).slab([[r * 0.8, 0.06], [r * 3, -0.02], [r * 3, 0.12], [r * 0.8, 0.32]], 0.03).pop();
};
const pad = (m) => {
  m.mat('iron').box(0.34, 0.04, 0.34).push().at(0, 0.04, 0).mat('steel').box(0.22, 0.05, 0.22).pop();
  m.mat('steel', 0.8).beam([0.1, 0.04, 0], [0.1, 1.05, 0], 0.03);
};
const canopy = (m, mat, w = 0.8) => {
  for (const x of [-1, 1]) for (const z of [-1, 1]) m.mat('steel').beam([x * w * 0.45, 0, z * w * 0.45], [x * w * 0.45, 0.42, z * w * 0.45], 0.035);
  m.push().at(0, 0.42, 0).turn('y', 45).mat(mat).cone(w * 0.76, 0.26, 4).pop();
};
const adobe = (m, w, h, d, door = true) => {
  m.mat('sand', -0.3).box(w, h, d, 0.95).push().at(0, h, 0).mat('sand', 0.5).box(w * 0.86, 0.05, d * 0.86).pop();
  for (let i = 0; i < 4; i++) m.push().at((i / 3 - 0.5) * w * 0.7, h * 0.78, d * 0.48).mat('wood', -1).box(0.05, 0.05, 0.09).pop();
  if (door) m.push().at(-w * 0.2, 0, d * 0.495).mat('cyan', -0.8).box(0.14, 0.24, 0.02).pop().push().at(w * 0.2, h * 0.32, d * 0.485).mat('gold', 0, 0.8).box(0.14, 0.12, 0.02).pop();
};
const pickup = (m) => {
  m.push().at(0, 0.1, 0).mat('cyan', -0.3).box(0.32, 0.12, 0.76).at(0, 0.12, 0.06).box(0.3, 0.14, 0.26, 0.85).at(0, 0.02, 0).mat('ink').box(0.31, 0.08, 0.2).pop();
  m.push().at(0, 0.22, -0.24).mat('ink').box(0.24, 0.02, 0.26).pop();
  for (const x of [-0.15, 0.15]) for (const z of [-0.24, 0.24]) m.push().at(x, 0.09, z).turn('z', 90).mat('ink').cyl(0.09, 0.06, 7).pop();
};
const balloon = (m, a, b) => {
  const prof = [[0.12, 0.34], [0.34, 0.6], [0.54, 0.95], [0.56, 1.25], [0.4, 1.52], [0, 1.66]];
  for (let i = 0; i < 10; i++) m.mat(i % 2 ? a : b, i % 2 ? 0 : 0.3).lathe(prof, 1, false, i * 36, 36);
  for (const x of [-0.08, 0.08]) for (const z of [-0.08, 0.08]) m.mat('ink').beam([x, 0.12, z], [x * 1.3, 0.36, z * 1.3], 0.02);
  m.mat('wood').box(0.2, 0.14, 0.2).push().at(0, 0.24, 0).mat('orange', 0, 0.95).box(0.07, 0.07, 0.07).pop();
};
const chute = (m, a, b) => {
  for (let i = 0; i < 8; i++) {
    m.mat(i % 2 ? a : b, 0.3).lathe([[0.52, 0], [0.44, 0.2], [0.24, 0.34], [0, 0.4]], 1, false, i * 45, 45).lathe([[0, 0.38], [0.24, 0.32], [0.44, 0.18], [0.51, 0]], 1, false, i * 45, 45);
    if (i % 2) m.push().turn('y', i * 45).mat('stone', 0.6).beam([0, -0.62, 0], [0, 0, 0.5], 0.02).pop();
  }
};
/** One launch after another: up on a flame, over the top, and back down under a parachute. */
const launches = (S, la, lo, { high = 6, every = 26, start = 0, drift = [2.4, 1], trim = 'red', silk = ['orange', 'white'], size = 1.3 }) => {
  const p = (t) => (((t + start) % every) + every) % every, stand = S.stand(la, lo, 0, undefined, size), none = { scale: 0 };
  const up = (u) => high * (1 - (1 - Math.min(1, u / 4.2)) ** 2.3), down = every - 7;
  S.mover((m) => model(m, 'white', trim), S.part(stand, (t) => {
    const u = p(t);
    if (u < 4.2) return { at: [0, 0.1 + up(u), 0], turn: { y: u * 160, z: Math.max(0, u - 3) * -30 } };
    return u > every - 5 ? { at: [0, 0.1, 0], scale: Math.min(1, u - every + 5) } : none;
  }));
  S.mover((m) => m.mat('gold', 0.8, 0.95).cone(0.07, -0.5, 6).mat('orange', 0.4, 0.95).cone(0.1, -0.32, 6), S.part(stand, (t) => (p(t) < 1.7 ? { at: [0, 0.14 + up(p(t)), 0], scale: [1, 1 + 0.35 * Math.sin(t * 31), 1] } : none)), { twoSided: true });
  const tall = up(1.7);
  S.mover((m) => { for (let y = 0.05, i = 0; y < tall; i++, y += 0.2) m.push().at(Math.sin(i * 2.4) * 0.17, y, Math.cos(i * 1.7) * 0.17).turn('y', i * 40).mat('stone', 0.3 - (i % 2) * 0.2).ball((0.32 - (y / tall) * 0.2) * (i % 3 ? 1 : 0.7), 5).pop(); }, S.part(stand, (t) => {
    const u = p(t), w = Math.min(1, u * 2.5) * (0.8 + u * 0.16) * Math.max(0, 1 - Math.max(0, u - 2.2) / 3.2);
    return w > 0 ? { at: [u * 0.07, 0, u * 0.03], scale: [w, Math.min(1, up(u) / tall), w] } : none;
  }));
  S.mover((m) => {
    m.push().at(0, 1.1, 0).scale(1.15);
    chute(m, ...silk);
    m.pop().push().at(0, 0.38, 0).turn('z', 180).scale(0.9);
    model(m, 'white', trim);
    m.pop();
  }, S.part(stand, (t) => {
    const u = p(t), f = (u - 4.2) / (down - 4.2);
    if (f < 0 || u > every - 1.5) return none;
    if (f < 1) return { at: [drift[0] * f, high * (1 - f), drift[1] * f], turn: { z: Math.sin(t * 1.5) * 11, x: Math.cos(t * 1.1) * 7, y: t * 9 }, scale: Math.min(1, 0.3 + (u - 4.2) * 0.9) };
    const g = Math.min(1, (u - down) / 1.6); // on the ground the silk lies down
    return { at: [drift[0], -0.02, drift[1]], turn: { y: down * 9 }, scale: [1 + g * 0.3, 1 - g * 0.8, 1 + g * 0.3] };
  }));
};

const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
export default {
  id: 'model-rocketry', R: 9.5, tilt: 23, day: 58, precess: 84, cloud: 0.12, cloudMat: 'sand', air: 0.7, sway: 0.05,
  surface(n, s) {
    s.kind = '';
    const wild = fbm(n, 7, 3, 9), broad = fbm(n, 1.7, 3, 5);
    let lake = 0, pad = 0;
    for (const [c, r] of lakes) { const q = near(n, c, r); if (q > 0) lake = Math.max(lake, q + (wild * 0.3 + broad * 0.9) * (1 - q)); }
    for (const [c, r] of flat) pad = Math.max(pad, near(n, c, r));
    const open = smooth(0.02, 0.4, lake) + smooth(0.05, 0.5, pad);
    // Mesas: noise cut into steps, so that every edge is a cliff.
    const e = fbm(n, 2.05, 3, 11) + broad * 0.35 - open * 0.4;
    let h = 0.006 + broad * 0.012 + wild * 0.004, wall = 0, level = 0;
    for (const [k, to, up] of [[0, 0.05, 0.028], [1, 0.15, 0.034], [2, 0.25, 0.034]]) {
      const f = smooth(to, to + 0.04, e + wild * 0.035);
      h += f * up;
      if (f > 0.04) level = k + 1;
      if (f > 0.04 && f < 0.93) wall = f;
    }
    // Canyons: where a slow noise crosses nothing. The widest one still has its river.
    const wx = noise(n[0] * 3, n[1] * 3, n[2] * 3 + 5) * 0.16;
    const c = Math.abs(noise(n[0] * 1.25 + wx + 3.1, n[1] * 1.25 - wx, n[2] * 1.25 + wx)) + open * 0.2 + wild * 0.012, deep = 1 - smooth(0.022, 0.075, c);
    if (deep > 0) { h += (-0.034 - h) * deep; if (deep < 0.97 && deep > 0.05) wall = 1 - deep; }
    for (const [q, r, ph] of flat) { const k = smooth(0.1, 0.6, near(n, q, r)); h += (ph - h) * k; }
    s.h = h;
    if (lake > 0.16 && pad < 0.1) {
      // Dried mud: pale, flat, and cracked.
      s.h = -0.004;
      const crack = Math.min(Math.abs(noise(n[0] * 8, n[1] * 8, n[2] * 8)), Math.abs(noise(n[0] * 7 + 40, n[1] * 7, n[2] * 7)));
      s.mat = lake < 0.24 ? 'dune' : lake > 0.62 + wild * 0.5 ? 'stone' : 'sand';
      s.tone = lake < 0.24 ? 0.4 : (crack < 0.03 ? -0.9 : -0.1) + wild * 1.4;
      s.kind = 'lake';
      if (lake > 0.3 && lake < 0.36 && hash(Math.floor(n[0] * 40), Math.floor(n[1] * 40)) > 0.75) s.glow = 0.5; // lights round the range
      return;
    }
    if (deep > 0.97) {
      if (c < 0.011) { s.mat = 'shoal'; s.wet = 0.7; s.tone = -0.4; s.h = -0.036; return; }
      s.mat = c < 0.017 ? 'moss' : 'rust';
      s.kind = c < 0.019 ? 'bank' : 'floor';
      s.tone = wild * 2;
      return;
    }
    // An old lava field, still warm underneath.
    const black = near(n, at.basalt, 62) * 1.3 + 0.7 * near(n, latLon(48, 100), 26) + broad * 0.5 + wild * 0.25 - open;
    if (black > 0.36) {
      const vein = Math.abs(noise(n[0] * 4.2 + wild * 0.5, n[1] * 4.2 + 9, n[2] * 4.2));
      if (!wall && black > 0.5 && vein < 0.014) { s.mat = 'lava'; s.glow = 1; s.h -= 0.004; return; }
      s.mat = vein < 0.05 && black > 0.5 ? 'rust' : 'ash';
      s.tone = wild * 2.4 + (wall ? -0.5 : 0.3);
      s.kind = 'basalt';
      return;
    }
    if (wall) {
      const b = Math.floor(h * 190 + wild * 1.2);
      s.mat = ['rust', 'clay', 'rust', 'brick', 'clay', 'dune'][((b % 6) + 6) % 6];
      s.tone = (b % 2) * 0.5 - 0.3;
      return;
    }
    const dunes = near(n, at.dunes, 40) + broad * 0.6;
    if (level === 0 && dunes > 0.3) {
      const w = Math.sin((n[1] * 34 + noise(n[0] * 3, n[1] * 3, n[2] * 3) * 7) * 1.2);
      s.h += 0.006 * w * smooth(0.3, 0.5, dunes);
      s.mat = 'dune';
      s.tone = w * 0.5 + 0.3;
      s.kind = 'dunes';
      return;
    }
    const soil = broad + wild * 0.5;
    s.mat = level === 0 ? (soil > 0.13 ? 'rust' : soil > -0.1 ? 'clay' : 'dune') : level === 1 ? (soil > 0.02 ? 'clay' : 'dune') : level === 2 ? 'clay' : 'dune';
    s.tone = wild * 2 + (s.mat === 'rust' ? 0.9 : [0, 0.3, 0.7, 0.4][level]);
    s.kind = level ? 'mesa' : 'flat';
    // Lamps in the town and at the camps, and a fire here and there on the plain.
    const spark = hash(Math.floor(n[0] * 55), Math.floor(n[1] * 55) + Math.floor(n[2] * 55) * 3);
    if (spark > (near(n, at.shop, 10) > 0.4 ? 0.72 : pad > 0.5 ? 0.94 : 0.996)) s.glow = 0.5;
  },

  build(S) {
    const crowd = (la, lo, r, n, seed, mats = ['blue', 'white', 'orange', 'red', 'gold']) => {
      for (let i = 0; i < n; i++) S.put(la + Math.sin(i * 2.4 + seed) * r * (0.5 + ((i * 0.37) % 0.5)), lo + (Math.cos(i * 2.4 + seed) * r * (0.5 + ((i * 0.61) % 0.5))) / Math.cos(la * RAD), i * 67 + seed * 40, 1.25, (m) => person(m, mats[i % mats.length], (i * 0.37) % 1));
    };
    // ---- The range, on the dry lake ----
    for (const [i, dlo] of [-4.6, -2.3, 2.3, 4.6].entries()) S.put(17 + Math.abs(dlo) * 0.12, 4 + dlo, 0, 1.2, (m) => { pad(m); if (i !== 1) m.at(0, 0.09, 0), model(m, ['white', 'white', 'gold', 'white'][i], ['blue', 'red', 'ink', 'orange'][i], [0.8, 1, 0.66, 0.92][i], 0.065); });
    S.put(17, 4, 0, 1.3, pad);
    launches(S, 17, 4, { high: 5, every: 27, start: 25, drift: [3, 1.6] });
    for (const [la, lo, mat] of [[8.6, 1.5, 'white'], [8.2, 5, 'blue'], [9.4, 8.6, 'white']]) S.put(la, lo, 0, 1.15, (m) => { canopy(m, mat); m.mat('wood').box(0.5, 0.18, 0.24); });
    crowd(10.8, 4.6, 3.4, 12, 1);
    for (const [la, lo, h] of [[6, -1.5, 30], [6.2, 11, 120]]) S.put(la, lo, h, 1.1, pickup);
    S.put(11, -3, 0, 1.2, (m) => m.mat('steel').box(0.04, 1, 0.04));
    S.mover((m) => m.push().at(0, 0.98, 0).turn('x', 100).mat('orange').lathe([[0.1, 0], [0.085, 0.14]], 6).mat('white').lathe([[0.085, 0.14], [0.07, 0.28]], 6).mat('orange').lathe([[0.07, 0.28], [0.055, 0.42]], 6).mat('white').lathe([[0.055, 0.42], [0.04, 0.54], [0, 0.54]], 6).pop(), S.stand(11, -3, 80, (t) => ({ turn: Math.sin(t * 0.7) * 22 + Math.sin(t * 1.9) * 7 }), 1.2), { twoSided: true });
    S.spot('launch-range', 17, 4, 2, 'The dry lake', 'Eleven designs in, my staged-recovery rocket reached 3,200 feet and came back under its parachute.');

    // ---- The shed, with every version stood outside it ----
    S.put(37.5, -38, 0, 1.15, (m) => {
      m.mat('wood', 0.2).box(1.3, 0.5, 0.75).push().at(0, 0.5, 0).turn('y', 90).mat('stone', -1.2).roof(0.92, 0.3, 1.44).pop();
      m.push().at(-0.28, 0, 0.38).mat('ink').box(0.5, 0.38, 0.01).at(0, 0.05, 0.006).mat('gold', 0, 0.85).box(0.42, 0.26, 0.01).pop().push().at(0.4, 0.2, 0.38).mat('gold', 0, 0.8).box(0.2, 0.14, 0.01).pop();
    });
    for (let i = 0; i < 11; i++) S.put(33.4 - Math.sin((i / 10) * Math.PI) * 1.2, -47.5 + i * 1.9, 0, 1.15, (m) => {
      m.mat('iron').box(0.2, 0.05, 0.2).at(0, 0.05, 0);
      model(m, ['stone', 'stone', 'sand', 'white'][Math.min(3, i >> 1)], ['wood', 'slate', 'gold', 'orange', 'blue', 'red'][i >> 1], 0.42 + i * 0.062, 0.095 - i * 0.003);
    });
    crowd(31.3, -38, 1.6, 2, 3);
    S.spot('eleven-iterations', 36, -38, 1.5, 'The shed', 'Eleven design iterations, stood in a row from the first to the last.');

    // ---- Albuquerque: the workshop and the museum ----
    S.put(8, 74, 10, 1.05, (m) => {
      adobe(m, 1.25, 0.46, 0.8);
      m.push().at(0.28, 0.48, -0.08).mat('stone').cyl(0.33, 0.1, 10).at(0, 0.1, 0).mat('cyan', 0.2, 0.6).dome(0.3, 10).pop();
    });
    S.put(9.6, 67.6, -20, 1, (m) => {
      adobe(m, 1.05, 0.4, 0.7);
      for (let i = 0; i < 3; i++) m.push().at(i * 0.32 - 0.32, 0.42, 0).mat('stone', -0.4).slab([[-0.14, 0], [0.16, 0], [0.16, 0.2]], 0.6).pop();
    });
    for (const [la, lo, h, w, k] of [[4.2, 70.5, 30, 0.6, 0.34], [4, 76.5, -10, 0.7, 0.52], [11.8, 74.5, 70, 0.62, 0.36], [7.4, 80, 40, 0.55, 0.6], [12.4, 69.5, 0, 0.5, 0.3], [2, 73.4, 80, 0.5, 0.3], [11.2, 79.4, 15, 0.6, 0.32]]) S.put(la, lo, h, 1, (m) => { adobe(m, w, k, w * 0.9); if (k > 0.5) m.at(0.06, k, 0), adobe(m, w * 0.6, 0.22, w * 0.6, false); });
    crowd(5.6, 73.5, 2.2, 6, 5);
    S.spot('summer-2024', 8, 74, 1.3, 'Albuquerque, summer 2024', 'An engineer internship: a machining workshop and museum design. The rocket was my own project alongside it.');
    [[4, 100, 1.5, 0.9, 'red', 'gold', 1.35, 3], [16, 88, 2, 1.3, 'cyan', 'white', 1.15, -2.4], [-6, 118, 1.3, 1.1, 'orange', 'pink', 1.25, 2]].forEach(([la, lo, h, r, a, b, k, v]) => S.mover((m) => balloon(m, a, b), S.hover(la, lo, h, r, v, { scale: k, bob: 0.12 })));

    // ---- The team's own field ----
    launches(S, -23, 40, { high: 3.8, every: 21, start: 9, drift: [-2, 1.4], trim: 'blue', silk: ['blue', 'gold'], size: 1.15 });
    S.put(-23, 40, 0, 1.15, pad);
    for (const [la, lo, mat] of [[-29, 36.5, 'red'], [-29.6, 40.5, 'white'], [-28.6, 44.5, 'red']]) S.put(la, lo, 0, 1.1, (m) => { canopy(m, mat); m.mat('wood').box(0.5, 0.18, 0.24); });
    for (const [lo, mat] of [[33.6, 'gold'], [47.2, 'blue']]) S.put(-27, lo, 0, 1.2, (m) => flag(m, 1, mat));
    crowd(-26.6, 40.5, 3, 10, 2, ['red', 'red', 'white', 'red', 'gold']);
    S.spot('american-rocketry-challenge', -24, 40, 1.8, 'The team field', 'I founded and captained our American Rocketry Challenge team, and raised $2,000 from sponsors to fund it.');

    // ---- One that came back ----
    S.put(-8, -92, 30, 1.2, (m) => {
      m.mat('rust', 0.4).box(0.7, 0.5, 0.6, 0.8).push().at(0.04, 0.5, 0).mat('clay', 0.6).box(0.5, 0.2, 0.42, 0.85).at(0, 0.18, 0.04).scale(1.05, 0.45, 1.05);
      chute(m, 'orange', 'white');
      m.pop().push().at(0.62, 0.05, 0.3).turn('y', 40).turn('x', 82);
      model(m, 'white', 'red');
      m.pop();
    });
    crowd(-11, -90, 1.5, 3, 4);
    S.put(-10, -95.4, 70, 1.15, pickup);
    S.spot('recovery', -8, -92, 1.5, 'The landing', 'I like rockets that come back.');

    // ---- The tracking station, up on its mesa ----
    S.put(41, 147.5, 0, 1.1, (m) => { m.mat('white', -0.4).box(0.7, 0.3, 0.45).push().at(-0.12, 0.14, 0.228).mat('gold', 0, 0.8).box(0.3, 0.1, 0.01).pop(); m.push().at(0.2, 0.3, 0).mat('steel').beam([0, 0, 0], [0, 1.3, 0], 0.045).at(0, 1.3, 0).mat('red', 0, 0.95).ball(0.05, 4).pop(); });
    S.put(39, 152.5, 0, 1.1, (m) => m.mat('steel').cyl(0.15, 0.4, 6, 0.1));
    S.mover((m) => dish(m.at(0, 0.4, 0), 0.46, 50), S.stand(39, 152.5, 0, (t) => ({ turn: Math.sin(t * 0.21) * 120 }), 1.1));
    S.spot('altimeter', 40, 150, 1.8, 'The tracking station', '3,200 feet, by the rocket’s own barometric altimeter.');

    // ---- A stone arch, plants, stones, dust, a truck on its way ----
    S.put(-20, 158, 20, 1.5, (m) => { const P = []; for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI; P.push([Math.cos(a) * (0.75 + 0.06 * Math.sin(i * 3)), Math.sin(a) * 0.95 - 0.08, 0]); } for (let i = 0; i < 8; i++) m.mat('clay', 0.5 - i * 0.06).beam(P[i], P[i + 1], 0.38 - Math.sin((i / 7) * Math.PI) * 0.14); });
    S.scatter({ count: 900, seed: 3, where: (g, n, k) => g.kind === 'bank' || (g.kind === 'floor' && k < 0.2), size: [0.6, 1] }, (m, k) => tree(m, k * 2, k > 0.4 ? 'moss' : 'grass'));
    S.scatter({ count: 520, seed: 4, where: (g, n, k) => g.kind === 'flat' && k < 0.62, size: [0.7, 1.25] }, (m, k) => cactus(m, k * 1.5));
    S.scatter({ count: 420, seed: 6, where: (g, n, k) => (g.kind === 'mesa' && k < 0.4) || g.kind === 'basalt', size: [0.7, 1.9] }, (m, k, g) => rock(m, k * 1.6 % 1, g.kind === 'basalt' ? 'ash' : 'rust'));
    S.mover(pickup, trail(S, [latLon(30, -31), latLon(24, -20), latLon(16, -10), latLon(9, -4)], 1.6, { wait: 7, scale: 1.15 }));
    S.mover((m) => { for (let i = 0; i < 5; i++) m.push().at(Math.sin(i * 1.9) * 0.08, i * 0.3, Math.cos(i * 1.9) * 0.08).mat('dune', 0.6 - i * 0.2).lathe([[0.07 + i * 0.045, 0], [0.12 + i * 0.05, 0.26]], 7).pop(); }, S.hover(-4, -146, 0, 1.6, 9, { bob: 0 }), { twoSided: true });
  },
};
