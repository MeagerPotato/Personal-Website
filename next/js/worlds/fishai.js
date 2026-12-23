// FishAI: the deep sea, all the way round. What looks like air here is water: kelp stands in it, small
// lights drift through it, and the plankton on the floor has settled into something like a network.
import { fbm, ridge, rng } from '../noise.js';
import { latLon, smooth, dot, norm, cross, RAD } from '../math.js';
import { near } from '../scene.js';
import { round, fish, school } from './canadian-fish-demo.js';

const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const at = { lair: latLon(8, 12), lab: latLon(-24, 92), lilies: latLon(32, 58), bass: latLon(44, -62), temple: latLon(-10, -112), papers: latLon(36, 158), jelly: latLon(-46, -20) };
// Rock standing off the floor: [where, reach, height].
const REEF = [[latLon(-14, 70), 22, 1], [latLon(20, -88), 26, 1.1], [latLon(58, 110), 24, 1], [latLon(-52, 140), 26, 1.1], [latLon(8, 172), 20, 0.8], [latLon(-34, -70), 22, 0.9], [latLon(66, -10), 20, 0.7]];
const LEVEL = [[at.lab, 13], [at.temple, 12], [at.papers, 12], [at.lair, 24], [at.lilies, 12]];

// ---- the network: points spread evenly but not neatly, each tied to its nearest three ----
const NET = (() => {
  const r = rng(12), count = 74, pts = [];
  for (let i = 0; i < count; i++) {
    const y = 1 - ((i + 0.5) * 2) / count, a = i * 2.39996, c = Math.sqrt(1 - y * y), j = () => (r() - 0.5) * 0.24;
    pts.push({ p: norm([c * Math.sin(a) + j(), y + j(), c * Math.cos(a) + j()]), size: 0.45 + r() * r() * 1.1, ties: [] });
  }
  pts.forEach((a, i) => {
    const by = pts.map((b, j) => [dot(a.p, b.p), j]).filter(([, j]) => j !== i).sort((x, y) => y[0] - x[0]).slice(0, 3);
    for (const [, j] of by) if (!pts[j].ties.some((t) => t.to === i) && !a.ties.some((t) => t.to === j)) {
      const m = norm(cross(a.p, pts[j].p)), tie = (to) => ({ to, m, from: cross(m, a.p), until: cross(pts[j].p, m) });
      a.ties.push(tie(j));
      pts[j].ties.push(tie(i));
    }
  });
  return pts;
})();
const REACH = Math.cos(22 * RAD);

/** Skin over a row of cross-sections [z, half width, top, bottom], tail first. */
const loft = (m, rows, sides = 8) => {
  const P = ([z, w, t, b], i) => { const a = ((i + 0.5) / sides) * 2 * Math.PI; return [Math.sin(a) * w, (t + b) / 2 + Math.cos(a) * ((t - b) / 2), z]; };
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < sides; i++) m.face([P(rows[j], i + 1), P(rows[j], i), P(rows[j + 1], i), P(rows[j + 1], i + 1)]);
  const end = rows[rows.length - 1];
  return m.face(Array.from({ length: sides }, (_, i) => P(end, sides - i)));
};
/** Two faces back to back, for fins and leaves. */
const leaf = (m, pts) => m.face(pts).face([...pts].reverse());

const angler = (m) => {
  // Body, and the dark inside of the mouth.
  m.mat('ash', 0.4);
  loft(m, [[-2, 0.1, 0.2, -0.1], [-1.5, 0.3, 0.45, -0.3], [-0.8, 0.74, 0.88, -0.72], [0, 1.02, 1.14, -1], [0.62, 1.02, 1.06, -1.06]]);
  m.mat('ink', -1.5);
  loft(m, [[0.4, 0.9, 0.9, -0.9], [0.68, 0.86, 0.7, -0.86]]);
  m.mat('ash', 0.7);
  loft(m, [[0.5, 1.0, 1.05, 0.3], [0.85, 0.84, 0.9, 0.36], [1.12, 0.5, 0.7, 0.44]]);
  m.mat('ash', -0.2);
  loft(m, [[0.45, 1.0, -0.42, -1.05], [1.15, 1.02, -0.36, -0.98], [1.6, 0.8, -0.28, -0.82], [1.85, 0.45, -0.24, -0.6]]);
  m.mat('rust', -0.8);
  leaf(m, [[-0.5, -0.33, 0.7], [0.5, -0.33, 0.7], [0.4, -0.26, 1.45], [-0.4, -0.26, 1.45]]);
  // Teeth: long ones below, shorter above.
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.3;
    m.mat('white', 0.5).push().at(Math.sin(a) * 0.9, -0.34, 0.86 + Math.cos(a) * 0.92).turn('x', 14 * Math.cos(a)).cone(0.095, 0.4 + (i % 2 ? 0.2 : 0), 4).pop();
    if (Math.abs(i) < 5) m.push().at(Math.sin(a + 0.1) * 0.66, 0.44, 0.5 + Math.cos(a) * 0.58).turn('x', 180).cone(0.07, 0.3 + (i % 2 ? 0 : 0.14), 4).pop();
  }
  for (const s of [-1, 1]) {
    m.push().at(s * 0.74, 0.68, 0.74).mat('ink').ball(0.2, 6).at(s * 0.06, 0.03, 0.07).mat('ice', 0.6, 0.95).ball(0.12, 5).pop();
    m.mat('violet', -1.4);
    const root = [s * 0.86, -0.1, -0.25];
    [[1.55, 0.28, 0.1], [1.9, 0.2, -0.3], [1.95, 0.12, -0.75], [1.7, 0.05, -1.1], [1.3, 0, -1.2]].forEach((q, i, all) => {
      m.mat('violet', i % 2 ? -1.6 : -0.9);
      if (i) leaf(m, [root, [s * all[i - 1][0], all[i - 1][1], all[i - 1][2]], [s * (q[0] + all[i - 1][0]) * 0.46, 0.1, (q[2] + all[i - 1][2]) * 0.48], [s * q[0], q[1], q[2]]]);
    });
    // Lights along its side.
    for (let i = 0; i < 6; i++) { const z = 0.35 - i * 0.36, w = [1.03, 0.98, 0.9, 0.72, 0.5, 0.36][i]; m.push().at(s * w * 0.93, 0.3 + (i % 2) * 0.05, z).mat('cyan', 0, 0.95).box(0.085, 0.085, 0.085).pop(); }
  }
  // Spines down the back, with skin between them.
  const back = [[0.1, 1.1, 1.5], [-0.35, 1.02, 1.62], [-0.8, 0.82, 1.4], [-1.25, 0.56, 1.0]];
  back.forEach(([z, y, t], i) => {
    m.mat('ash', 1.2).beam([0, y - 0.1, z], [0, t, z - 0.22], 0.06);
    if (i) { const [Z, Y, T] = back[i - 1]; m.mat('violet', -1.2); leaf(m, [[0, Y - 0.05, Z], [0, T - 0.12, Z - 0.2], [0, t - 0.16, z - 0.18], [0, y - 0.05, z]]); }
  });
  // The rod.
  const rod = [[0, 1.0, 0.45], [0, 1.72, 0.75], [0, 2.12, 1.35], [0, 2.1, 2.0], [0, 1.78, 2.42]];
  rod.slice(1).forEach((q, i) => m.mat('ash', 1).beam(rod[i], q, 0.09 - i * 0.012));
};
const LURE = [0, 1.5, 2.5];

/** A frond of kelp: each joint bends further than the one below. */
const kelp = (m, k, tall) => {
  const joints = 4, mat = k > 0.55 ? 'moss' : 'forest';
  for (let j = 0; j < joints; j++) {
    const y0 = (j / joints) * tall, y1 = ((j + 1) / joints) * tall, w0 = 0.13 * (1 - (j / joints) * 0.55), w1 = j === joints - 1 ? 0.01 : 0.13 * (1 - ((j + 1) / joints) * 0.55), x0 = Math.sin(j * 1.1 + k * 6) * 0.1 * (j > 0), x1 = Math.sin((j + 1) * 1.1 + k * 6) * 0.1;
    const from = m.v.length;
    m.mat(mat, -1.6 + j * 0.35);
    leaf(m, [[x0 - w0, y0, 0], [x0 + w0, y0, 0], [x1 + w1, y1, 0], [x1 - w1, y1, 0]]);
    for (let q = 0; q < 8; q++) m.v[from + q * 10 + 9] = 230 * ((q < 4 ? q > 1 : q < 2) ? (j + 1) / joints : j / joints) ** 1.5;
  }
};

export default {
  id: 'fishai', space: 'software', R: 5.5, tilt: 14, day: 75, precess: 85, cloud: 0, air: 0.95, sway: 0.16, size: 0.36,
  surface(n, s) {
    const slow = fbm(n, 1.4, 3, 4), fine = fbm(n, 7, 2, 8);
    let rock = 0, level = 0;
    for (const [c, r, k] of REEF) if (dot(n, c) > 0.88) rock += near(n, c, r) * k;
    for (const [c, r] of LEVEL) if (dot(n, c) > 0.9) level = Math.max(level, smooth(0.1, 0.6, near(n, c, r)));
    // The floor: banks and troughs of silt, combed by a slow current.
    const comb = Math.sin((n[1] + slow * 0.9) * 26 + slow * 9) * 0.5 + 0.5;
    s.h = slow * 0.03 * (1 - level);
    s.mat = 'space_software';
    s.tone = -3.1 + slow * 2.2 + comb * 0.55 + fine * 0.6;
    if (slow < -0.16 + fine * 0.1) { s.mat = 'ink'; s.tone = -3.2 + comb * 0.4; s.h -= 0.012 * (1 - level); }
    if (rock > 0.12) {
      const up = smooth(0.12, 0.7, rock + fine * 0.5) * ridge(n, 5, 3, 7) * (1 - level);
      s.h += up * 0.1;
      if (up > 0.16) { s.mat = up > 0.4 ? 'slate' : 'iron'; s.tone = -2.9 + fine * 2.5; }
    }
    // ---- plankton ----
    let lit = 0, tie = 9;
    const w = norm([n[0] + fine * 0.05, n[1] + slow * 0.05, n[2] - fine * 0.05]);
    for (const p of NET) {
      const d = dot(w, p.p);
      if (d < REACH) continue;
      const a = Math.acos(Math.min(1, d)) / RAD / p.size;
      lit = Math.max(lit, a < 1.1 ? 3 : a < 1.9 ? 2 : a < 3.2 ? 1 : 0);
      for (const t of p.ties) if (dot(w, t.from) > 0 && dot(w, t.until) > 0) tie = Math.min(tie, Math.abs(dot(w, t.m)) / RAD);
    }
    const g = hash(Math.floor(n[0] * 88), Math.floor(n[1] * 88) + Math.floor(n[2] * 88) * 3);
    const thick = 0.5 + slow * 1.6; // more of it where the banks are
    if (lit === 3) { s.mat = 'cyan'; s.glow = 1; }
    else if (lit === 2 ? g < 0.6 : lit === 1 && g < 0.2) { s.mat = 'sea'; s.glow = 1; }
    else if (tie < 0.42 ? g < thick : tie < 1.4 && g < thick * 0.16) { s.mat = g < 0.07 ? 'cyan' : tie < 0.42 && g < 0.3 ? 'sea' : 'deep'; s.glow = 1; }
    else if (g > 0.9972) { s.mat = 'sea'; s.glow = 1; }
  },
  build(S) {
    // ---- The angler, going slowly round its lair ----
    const swim = round(S, 8, 12, 13, -7, { lift: 0.62, bob: 0.07, scale: 1.12 }), body = S.part(swim, (t) => ({ turn: { x: -17, y: Math.sin(t * 1.5) * 4, z: Math.sin(t * 0.7) * 4 } }));
    S.mover(angler, body);
    S.mover((m) => {
      m.mat('ash', 0.2);
      loft(m, [[-0.55, 0.05, 0.12, -0.1], [0.1, 0.12, 0.2, -0.1]], 6);
      m.mat('violet', -1);
      leaf(m, [[0, 0.1, -0.2], [0, 0.85, -0.95], [0, 0.4, -0.8], [0, 0.05, -1.05], [0, -0.3, -0.8], [0, -0.6, -0.9], [0, 0, -0.2]]);
    }, S.part(body, (t) => ({ at: [0, 0, -1.95], turn: { y: Math.sin(t * 1.5 - 1) * 24 } })));
    S.mover((m) => m.mat('gold', 0, 0.95).ball(0.27, 8).mat('white', 1, 0.95).ball(0.18, 6), S.part(body, (t) => ({ at: [0, LURE[1] + Math.sin(t * 1.1) * 0.05, LURE[2]], scale: 1 + Math.sin(t * 2.3) * 0.08 })));
    // The light it throws on the floor: grains, thick under the lure and thinning out.
    S.mover((m) => {
      const r = rng(5), c = 0.13;
      for (let x = -17; x <= 17; x++) for (let z = -17; z <= 17; z++) {
        const q = Math.hypot(x, z) * c, k = 1 - q / 2.2;
        if (k <= 0 || r() > k * k * 0.9 + 0.04) continue;
        const drop = (q * q * S.k) / (2 * S.R), h = c * 0.52;
        m.push().at(x * c, -drop, z * c).mat(q < 0.45 ? 'shoal' : q < 1.05 ? 'sea' : 'deep', 0, 0.95).face([[-h, 0, h], [h, 0, h], [h, 0, -h], [-h, 0, -h]]).pop();
      }
    }, S.part(round(S, 8, 12, 13, -7, { lift: 0.05 }), () => ({ at: [0, 0, 2.9] })));
    // Small fish that should know better.
    S.mover((m) => school(m, 7, 4, 0.5, (q, r) => fish(q, 'ice', r, 0.3)), S.part(body, (t) => ({ at: [Math.sin(t * 0.8) * 0.9, 1.5 + Math.sin(t * 1.3) * 0.2, 3.2 + Math.cos(t * 0.8) * 0.7], turn: { y: t * 45.8 + 90 } })));
    S.spot('fishai', 8, 12, 2, 'FishAI', 'Bots for Canadian Fish, a card game of hidden information, and the lab that measures them.');

    // ---- The lab ----
    S.put(-24, 92, 20, 1.1, (m) => {
      const pod = (x, z, r) => { m.push().at(x, 0, z).mat('steel', -0.8).cyl(r * 1.08, 0.12, 12).at(0, 0.12, 0).mat('steel', -0.2).cyl(r, 0.16, 12).at(0, 0.16, 0).mat('ice', -0.8).dome(r * 0.96, 12, 0.85); for (let i = 0; i < 6; i++) m.push().turn('y', i * 60 + 30).at(0, -0.12, r + 0.005).mat('gold', -0.2, 0.95).box(0.13, 0.09, 0.01).pop(); m.pop(); };
      pod(0, 0, 0.85); pod(1.55, 0.5, 0.55); pod(-1.2, 0.95, 0.5);
      m.mat('steel', -0.6).beam([0.7, 0.14, 0.2], [1.1, 0.14, 0.36], 0.2).beam([-0.6, 0.14, 0.45], [-0.85, 0.14, 0.68], 0.2);
      m.mat('iron').beam([0, 1, 0], [0, 1.7, 0], 0.05).push().at(0, 1.7, 0).mat('red', 0.4, 0.95).ball(0.06, 5).pop();
    });
    S.mover((m) => {
      m.mat('gold', -0.6).push().turn('x', 90).ball(0.22, 8, 1.3).pop().push().at(0, 0.02, 0.24).mat('ice', 0.5, 0.95).ball(0.11, 6).pop().push().at(0, 0, -0.32).mat('iron').box(0.3, 0.05, 0.08).pop().push().at(0, 0.2, 0).mat('iron').box(0.1, 0.1, 0.14).pop();
    }, S.hover(-24, 92, 0.75, 1.05, 22, { bob: 0.06, scale: 1.1 }));
    S.spot('what-the-lab-found', -24, 92, 1.5, 'The lab', 'Monet v1.0 won 58.38% of 14,400 games against SESTINA, a third-party bot. The test was registered before the games were played.');

    // ---- Three lines of bots: Bass in ice, Monet’s lilies, a temple for ATHENA ----
    S.put(44, -62, 35, 1.15, (m) => {
      m.push().at(0, 0.62, 0).turn('y', 90).turn('x', -8).mat('forest', 0.2);
      loft(m, [[-1.15, 0.05, 0.12, -0.1], [-0.7, 0.2, 0.26, -0.2], [0.2, 0.32, 0.4, -0.34], [0.9, 0.24, 0.26, -0.26], [1.2, 0.08, 0.08, -0.12]]);
      m.mat('forest', 0.8); leaf(m, [[0, 0, -1.05], [0, 0.42, -1.5], [0, 0, -1.35], [0, -0.38, -1.5]]); leaf(m, [[0, 0.36, 0.3], [0, 0.36, -0.4], [0, 0.72, -0.3]]);
      m.push().at(0.2, 0.08, 0.92).mat('white', 0, 0.8).ball(0.05, 4).pop().push().at(-0.2, 0.08, 0.92).ball(0.05, 4).pop().pop();
      m.mat('ice', -0.3).box(1.35, 1.15, 1, 0.8).push().at(-0.6, 0, 0.4).turn('y', 30).mat('ice', 0.4).box(0.7, 0.6, 0.6, 0.6).pop().push().at(0.62, 0, -0.35).turn('y', 50).mat('ice', -0.9).box(0.7, 0.8, 0.5, 0.55).pop();
    });
    S.spot('bass', 44, -62, 1.7, 'Bass, on ice', 'The first line of bots is frozen at v2.0: nine play styles over one shared inference engine.');
    S.scatter({ count: 30, seed: 6, lat: 32, lon: 58, reach: 11, size: [0.7, 1.35] }, (m, r) => {
      const h = 0.35 + r * 0.9;
      m.mat('forest', -1).beam([0, 0, 0], [0, h, 0], 0.045).at(0, h, 0).mat(r > 0.5 ? 'green' : 'forest', -2.4 + r * 1.2).lathe([[0, -0.02], [0.44, 0.03], [0, 0.05]], 9, false, r * 300, 320);
      if (r > 0.55) { m.at(0.05, 0.05, 0.05).mat('gold', 0, 0.95).box(0.07, 0.12, 0.07); for (let i = 0; i < 6; i++) { m.push().turn('y', i * 60).mat('pink', i % 2 ? 0 : -0.8); leaf(m, [[0, 0.02, 0.03], [0.1, 0.07, 0.16], [0, 0.16, 0.3], [-0.1, 0.07, 0.16]]); m.pop(); } }
    });
    S.spot('the-bots', 32, 58, 1.4, 'Monet’s water lilies', 'Monet is the current line. It copies a stronger bot’s choice, and a second network, trained on what wins, can overrule it.');
    S.put(-10, -112, 0, 1.1, (m) => {
      m.mat('stone', -1).box(2.5, 0.12, 1.6).at(0, 0.12, 0).box(2.2, 0.12, 1.35).at(0, 0.12, 0);
      const cols = [[-0.9, 0.5, 1], [-0.3, 0.5, 1], [0.3, 0.5, 1], [0.9, 0.5, 0.45], [-0.9, -0.5, 1], [-0.3, -0.5, 1], [0.3, -0.5, 0.7], [0.9, -0.5, 0.2]];
      for (const [x, z, h] of cols) m.push().at(x, 0, z).mat('stone', -0.4).cyl(0.13, h * 1.05, 7, 0.11).pop();
      m.push().at(-0.35, 1.05, 0.5).mat('stone', -0.2).box(1.5, 0.14, 0.32).pop().push().at(-0.6, 1.05, -0.5).box(0.9, 0.14, 0.32).pop();
      m.push().at(-0.6, 1.19, 0).mat('stone', -0.6).roof(0.9, 0.3, 1.3).pop();
      m.push().at(0, 0, 0).mat('steel').box(0.3, 0.3, 0.3).at(0, 0.45, 0).mat('violet', 0.6, 0.95).ball(0.14, 6).pop();
    });
    S.spot('athena', -10, -112, 1.8, 'A temple for ATHENA', 'Next in line: a bot that learns its own play from game outcomes, from scratch. It is not finished.');

    // ---- Nine jellyfish, one bell of each style ----
    for (let i = 0; i < 9; i++)
      S.mover((m) => {
        const c = ['violet', 'cyan', 'pink'][i % 3];
        m.mat(c, -1.4).lathe([[0, 0], [0.4, -0.04], [0.36, 0.1], [0.2, 0.24], [0, 0.29]], 8);
        for (let k = 0; k < 4; k++) m.push().turn('y', k * 90 + 45).at(0, 0.23, 0.15).mat(c, 0, 0.95).box(0.1, 0.05, 0.1).pop();
        for (let k = 0; k < 8; k++) m.push().turn('y', k * 45).mat(c, k % 2 ? -0.4 : -1.6, k % 2 ? 0.8 : 0).beam([0, 0, 0.3], [0.08, -0.4, 0.62 + (k % 2) * 0.16], 0.045).pop();
      }, S.part(round(S, -46, -20, 13, 3.4, { at: i * 40, lift: 0.75 }), (t) => { const b = Math.sin(t * 1.7 + i * 1.4); return { at: [0, b * 0.18 + (i % 2) * 0.35, 0], scale: [1 + b * 0.1, 1 - b * 0.12, 1 + b * 0.1] }; }));
    S.spot('nine-styles', -46, -20, 2, 'Nine styles', 'Bass knew nine ways to play. One of them dominates, so the clever layer on top only paid for its own warm-up.');

    // ---- Twelve papers, standing in a ring ----
    for (let i = 0; i < 12; i++) { const a = i * 30 * RAD; S.put(36 + Math.cos(a) * 7.5, 158 + (Math.sin(a) * 7.5) / Math.cos(36 * RAD), 180 - i * 30, 1, (m) => m.mat('stone', -0.6).slab([[-0.2, -0.1], [0.2, -0.1], [0.2, 0.62], [-0.2, 0.62]], 0.08).push().at(0, 0.18, 0.045).mat('ice', 0, 0.8).box(0.24, 0.32, 0.01).pop()); }
    S.spot('how-it-is-built', 36, 158, 1, 'Twelve papers', 'A rules engine with no runtime dependencies, duplicate deals so that luck cancels out, and twelve papers on what came of it.');

    // ---- Kelp, and drifting lights ----
    const bare = (n) => [at.lab, at.temple, at.papers, at.bass, at.lilies].every((c) => dot(n, c) < 0.985) && dot(n, at.lair) < 0.93;
    S.scatter({ count: 2300, seed: 21, where: (g, n) => g.h > -0.012 && g.h < 0.03 && !g.glow && bare(n) && fbm(n, 2.6, 2, 15) > 0.17, size: [0.6, 1.1] }, (m, r) => kelp(m, r, 1.1 + r * 1.5));
    for (const [la, lo, r, v, l, c] of [[20, -30, 12, 6, 0.5, 'cyan'], [-30, 40, 14, -5, 0.4, 'cyan'], [10, 130, 16, 5, 0.6, 'cyan'], [60, 40, 12, -6, 0.4, 'violet'], [-60, 200, 14, 5, 0.5, 'cyan'], [0, -150, 15, -5, 0.5, 'violet']])
      S.mover((m) => school(m, 7, lo + 300, 1.3, (q, k) => { fish(q, 'iron', -1, 0.36); q.push().at(0, 0.06, 0.24).mat(c, 0.4, 0.95).box(0.07, 0.07, 0.07).pop(); }), round(S, la, lo, r, v, { lift: l, bob: 0.08 }));
  },
};
