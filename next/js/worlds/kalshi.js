// Kalshi, not started yet: a price chart that goes all the way round a small moon. Most of it is only
// a line on the drawing board; where the ground is finished, that line is the crest of a hillside cut
// in steps like rice fields, the higher the price the more of them, with a ticker tower on the top.
import { fbm, noise } from '../noise.js';
import { latLon, smooth, clamp, RAD } from '../math.js';
import { near } from '../scene.js';
import { tree, person } from '../models.js';
import { built, mast, arm } from './planned.js';
import { board } from './sports-analysis.js';
import { trail } from './days2meet.js';

const at = { patch: latLon(0, 6) };
/** The prices, 0 to 1, one for every eight degrees round. The walk closes on itself. */
const N = 45, W = 360 / N;
const price = Array.from({ length: N }, (_, i) => { const a = (i / N) * 2 * Math.PI, j = Math.sin(i * 12.9898) * 43758.5453; return clamp(0.5 + 0.2 * Math.sin(a * 2 + 0.6) + 0.13 * Math.sin(a * 5 + 1) + 0.1 * Math.sin(a * 9 + 2) + ((j - Math.floor(j)) - 0.5) * 0.3, 0.08, 0.95); });
// Where the ground is finished the walk was drawn by hand.
[0.36, 0.45, 0.41, 0.53, 0.62, 0.58, 0.7, 0.66, 0.87, 0.78, 0.68, 0.73, 0.6, 0.5].forEach((p, i) => (price[(i + 38) % N] = p));
const latOf = (i) => (price[(i + N) % N] - 0.5) * 62;
const FOOT = -31, DEEP = 5.4; // where the terraces begin, and how deep each one is, in degrees

export default {
  id: 'kalshi', R: 4.5, tilt: 16, day: 46, precess: 70, cloud: 0, air: 0.55, sway: 0.05,
  surface(n, s) {
    s.kind = '';
    const reach = near(n, at.patch, 58), k = reach > 0 ? built(n, at.patch, 58) : 0;
    const lat = Math.asin(n[1]) / RAD, lon = Math.atan2(n[0], n[2]) / RAD, x = (lon + 360) / W, i = Math.floor(x) % N, u = (x - Math.floor(x)) * W;
    if (board(n, s, k, 15, 71)) {
      if (k > 0.16) return;
      // The chart itself, over the grid: a stepped line, and what is under it a little lighter.
      const y = latOf(i), y0 = latOf(i - 1), step = u < 0.9 / Math.cos(lat * RAD) && lat > Math.min(y, y0) - 0.4 && lat < Math.max(y, y0) + 0.4;
      s.h = -0.012;
      if (Math.abs(lat - y) < 0.75 || step) { s.mat = y >= y0 ? 'green' : 'pink'; s.tone = 1; s.glow = 1; return; }
      if (lat < y && lat > -48) { s.tone = (s.mat === 'blue' ? -1 : -1.5) - smooth(y, -48, lat) * 0.9 + (i % 2) * 0.3; if (u < 0.35 / Math.cos(lat * RAD)) { s.mat = 'blue'; s.tone = -2; } }
      return;
    }
    const v = k - 0.2, wild = fbm(n, 6, 3, 9), rise = smooth(0.02, 0.12, v), wavy = lat + noise(n[0] * 4, n[1] * 4, n[2] * 4) * 2.2;
    const crest = latOf(i), up = (wavy - FOOT) / DEEP, level = lat < crest ? Math.max(0, Math.floor(up) + 1) : 0, f = up - Math.floor(up);
    const rising = crest >= latOf(i - 1);
    s.h = 0.004 + level * 0.0125 * rise + (level ? 0 : Math.max(0, fbm(n, 3, 3, 6)) * 0.05 * rise);
    s.kind = rising ? 'up' : 'down';
    if (v < 0.03 + wild * 0.04) { s.mat = v < 0.012 ? 'bark' : 'dune'; s.tone = wild * 2 - 0.5; s.kind = 'earth'; return; }
    if (level && lat > crest - 1.7) { s.mat = 'sand'; s.tone = 0.5; s.glow = u > 3.2 && u < 4.4 && crest - lat < 0.9 ? 0.5 : 0; s.kind = 'crest'; return; }
    if (level && f < 0.2) { s.mat = 'clay'; s.tone = -1.3; s.kind = 'wall'; return; }
    if (level % 4 === 2) { s.mat = 'shoal'; s.tone = -0.7 + wild; s.wet = 0.9; s.kind = 'water'; return; }
    s.mat = level ? (level % 2 ? 'grass' : 'meadow') : wild > 0.0 ? 'forest' : 'grass';
    s.tone = wild * 1.6 + (level ? (Math.floor(f * 5) % 2) * 0.4 - 0.5 + (rising ? 0.35 : -0.25) : -0.2);
    if (!level) s.kind = lat > Math.max(latOf(i - 1), crest, latOf(i + 1)) + 4 + wild * 9 ? 'low' : 'verge'; // no trees in front of the line
  },
  build(S) {
    // ---- The ticker tower, on the highest price of all ----
    const top = [latOf(2) - 3, 20];
    S.put(...top, 0, 1, (m) => {
      m.mat('stone', -0.3).box(0.72, 0.1, 0.72).push().at(0, 0.1, 0).mat('slate', 0.4).cyl(0.24, 1.7, 8, 0.2);
      for (let i = 0; i < 26; i++) if ((i * 7) % 4) m.push().turn('y', (i % 8) * 45 + 22.5).at(0, 0.12 + Math.floor(i / 8) * 0.2, 0.226).mat('gold', 0, 0.75).box(0.08, 0.09, 0.012).pop();
      m.at(0, 1.02, 0).mat('ink').cyl(0.31, 0.32, 12).at(0, 0.68, 0).mat('steel').cyl(0.27, 0.05, 8).at(0, 0.05, 0).beam([0, 0, 0], [0, 0.42, 0], 0.035).at(0, 0.42, 0).mat('red', 0, 0.95).ball(0.04, 4).pop();
    }, 0.01);
    // The band round it: small lights that climb and fall, always passing.
    S.mover((m) => { for (let i = 0; i < 24; i++) { const a = price[(i * 2 + 5) % N], b = price[(i * 2 + 3) % N]; m.push().turn('y', i * 15).at(0, 1.15 + a * 0.22, 0.318).mat(a >= b ? 'green' : 'pink', 0.6, 0.95).box(0.055, 0.05, 0.02).pop(); } }, S.stand(...top, 0, (t) => ({ turn: t * -16 })));
    S.spot('kalshi', ...top, 2.4, 'Kalshi', 'Planned: a project that grows out of the sports analysis research. Nothing has started yet.');

    // ---- The hillside ----
    S.scatter({ count: 1150, seed: 3, lat: 2, lon: 6, reach: 46, where: (g, n, k) => g.kind === 'low' && (g.mat === 'forest' || k < 0.12), size: [0.62, 1.05] }, (m, k) => tree(m, k * 2, k > 0.78 ? 'pink' : k > 0.4 ? 'forest' : 'grass'));
    S.scatter({ count: 60, seed: 8, lat: -8, lon: 8, reach: 26, where: (g, n, k) => (g.kind === 'up' || g.kind === 'down') && k < 0.4 }, (m, k) => person(m, ['white', 'gold', 'cyan'][Math.floor(k * 60) % 3], (k * 9) % 1));
    for (const [lo, i] of [[4, 0], [36, 4]]) S.put(latOf(i) - 2.6, lo, lo > 9 ? 200 : 160, 0.9, (m) => { m.mat('white').box(0.5, 0.3, 0.42).push().at(0, 0.3, 0).turn('y', 90).mat('brick').roof(0.56, 0.24, 0.62).pop(); m.push().at(0, 0.08, 0.215).mat('gold', 0, 0.8).box(0.13, 0.14, 0.01).pop(); });
    S.spot('terraces', -12, -8, 0.6, 'The terraces', 'One step up or down for every price. These are made up; the real ones come later.');

    // ---- Where the next steps go: a crane at the edge of the finished ground ----
    S.put(latOf(-4) + 4, -30, 0, 0.95, (m) => mast(m, 1.7));
    S.mover((m) => arm(m, 1.25), S.part(S.stand(latOf(-4) + 4, -30, 0, undefined, 0.95), (t) => ({ at: [0, 1.7, 0], turn: { y: 150 + Math.sin(t * 0.13) * 70 } })));

    // ---- The line itself, and the light that runs along it ----
    const P = [];
    for (let i = 0; i < N; i++) for (const e of [0.5, W - 0.5]) P.push(latLon(latOf(i) - (i < 7 || i > 38 ? 0.8 : 0), i * W + e));
    S.mover((m) => m.push().at(0, 0.16, 0).mat('white', 0, 0.95).ball(0.1, 6).pop().mat('gold', 0, 0.95).cyl(0.16, 0.03, 8), trail(S, P, 5, { loop: true, scale: 1.1 }));
    // Posts at the turns of the chart, a little taller for a higher price.
    for (let i = 8; i < 38; i += 3) S.put(latOf(i), i * W + W / 2, 0, 1, (m) => { const h = 0.2 + price[i] * 0.7; m.mat('cyan', 0, 0.95).box(0.03, h, 0.03).push().at(0, h, 0).mat(latOf(i) >= latOf(i - 1) ? 'green' : 'pink', 0.5, 0.95).box(0.1, 0.1, 0.1).pop(); });
    let low = 9, high = 9;
    for (let i = 9; i < 37; i++) { if (price[i] < price[low]) low = i; if (price[i] > price[high]) high = i; }
    S.spot('the-line', latOf(high), high * W + W / 2, 1, 'The line', 'It goes all the way round. Most of it is still only a drawing.');
    // Somebody with a level, checking the lowest one.
    S.put(latOf(low) - 3.4, low * W + 4, 0, 1.1, (m) => {
      for (let i = 0; i < 3; i++) m.push().turn('y', i * 120).mat('wood').beam([0, 0.34, 0], [0, 0, 0.17], 0.035).pop();
      m.push().at(0, 0.34, 0).mat('gold', 0.3).box(0.1, 0.09, 0.18).pop().push().at(0.05, 0, -0.32), person(m, 'orange', 0.3), m.pop();
    });
    S.spot('surveyor', latOf(low) - 3.4, low * W + 4, 0.7, 'The surveyor', 'Measuring first. Sports Analysis, the planet next door, has to come before this moon does.');
  },
};
