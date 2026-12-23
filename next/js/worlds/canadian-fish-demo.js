// Canadian Fish: an ocean where somebody dealt the islands. Every one of them is a playing card,
// worn by the sea: red suits grow maples, black suits grow pines, and the four 8s have sunk.
import { fbm, noise, ridge, rng } from '../noise.js';
import { near } from '../scene.js';
import { latLon, standing, smooth, dot, compose, mulS, spin, cross, norm, RAD } from '../math.js';
import { pine, palm, house, flag, boat } from '../models.js';

// ---- suits: above 0 inside, about 1 in the middle; y points up the card ----
const heart = (x, y) => 1 - Math.hypot(x * 1.12, y * 1.12 - 0.62 * Math.sqrt(Math.abs(x)) + 0.14);
const SUIT = {
  h: heart,
  d: (x, y) => 1 - Math.abs(x) * 1.32 - Math.abs(y) * 0.98,
  s: (x, y) => Math.max(heart(x, 0.12 - y), Math.min(0.5, (-0.3 - y) * 3, (y + 1) * 4, (0.1 - (y + 0.3) * 0.32 - Math.abs(x)) * 5)),
  c: (x, y) => Math.max(1 - Math.hypot(x, y - 0.46) / 0.44, 1 - Math.hypot(Math.abs(x) - 0.45, y + 0.16) / 0.44, 0.6 - Math.hypot(x, y) / 0.4, Math.min(0.5, (-0.1 - y) * 3, (y + 0.95) * 4, (0.1 - (y + 0.2) * 0.3 - Math.abs(x)) * 5)),
};
// Where the pips of a card stand, as on a real one, and how big they are.
const PIPS = {
  1: [[0, 0]], 2: [[0, 0.62], [0, -0.62]], 3: [[0, 0.68], [0, 0], [0, -0.68]], 4: [[-0.44, 0.6], [0.44, 0.6], [-0.44, -0.6], [0.44, -0.6]],
  5: [[-0.46, 0.62], [0.46, 0.62], [0, 0], [-0.46, -0.62], [0.46, -0.62]], 6: [[-0.44, 0.66], [0.44, 0.66], [-0.44, 0], [0.44, 0], [-0.44, -0.66], [0.44, -0.66]],
  8: [[-0.44, 0.7], [0.44, 0.7], [0, 0.36], [-0.44, 0], [0.44, 0], [0, -0.36], [-0.44, -0.7], [0.44, -0.7]],
};
const BIG = { 1: 0.62, 2: 0.36, 3: 0.3, 4: 0.32, 5: 0.29, 6: 0.27, 8: 0.24 };
const card = (lat, lon, turn, suit, n, k = 1, worn = 1, sunk = false) => {
  const c = latLon(lat, lon), [x, , z] = standing(c, turn), w = 0.15 * k, h = 0.212 * k;
  return { lat, lon, c, x, z, w, h, worn, cos: Math.cos((w + h) * 1.2), suit: SUIT[suit], red: suit === 'h' || suit === 'd', pips: PIPS[n], big: BIG[n] * w * 1.25, sunk };
};
const CARDS = [
  card(14, 6, 14, 'h', 1, 1.2, 0.8), card(-20, -24, -22, 's', 5, 1, 1.3), card(-14, 40, 32, 'd', 3, 0.92, 1.6), card(40, -34, 40, 'c', 3, 0.9, 1),
  card(46, 52, -28, 's', 1, 0.95, 1.2), card(8, 88, 8, 'h', 4, 1.02, 1.4), card(-38, 82, -36, 'c', 1, 0.95, 0.9), card(22, 132, 24, 'd', 5, 1.05, 1),
  card(-14, 150, -14, 's', 2, 0.95, 1.5), card(4, -168, 30, 'c', 5, 1, 0.9), card(46, 178, -20, 'h', 2, 0.9, 1.5), card(-8, -118, 16, 'd', 1, 1.12, 0.9),
  card(30, -98, -32, 's', 6, 1, 1.4), card(-48, -70, 24, 'h', 3, 0.86, 1.2), card(9, -66, -18, 'c', 2, 0.85, 1.7), card(76, 20, 0, 'd', 2, 0.8, 1.3),
  // The game is played without its four 8s.
  card(-46, 164, -38, 's', 8, 1.12, 0.6, true), card(-52, 189, -14, 'h', 8, 1.12, 0.6, true), card(-51, 217, 12, 'c', 8, 1.12, 0.6, true), card(-43, 241, 36, 'd', 8, 1.12, 0.6, true),
];
const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
/** The pip a place on card k stands on: above 0 on it. */
const pip = (k, x, y) => {
  let p = -1;
  for (const [px, py] of k.pips) p = Math.max(p, k.suit((x - px * k.w) / k.big, ((y - py * k.h) * (py < 0 ? -1 : 1)) / k.big));
  return p;
};
// Rock that was here before the cards were dealt.
const ISLES = [[-4, -52, 7], [30, 28, 6], [-34, 10, 8], [34, 100, 6], [-30, 122, 7], [20, -138, 8], [-28, -152, 6], [-24, -92, 5], [62, -120, 9], [60, 116, 7], [-74, -20, 9], [-4, 112, 4], [-66, 92, 6]].map(([a, b, r]) => [latLon(a, b), r]);

/** Round a place at sea level: `deg` out from it, `speed` degrees of that circle a second. */
export const round = (S, lat, lon, deg, speed, { lift = 0, bob = 0, at = 0, scale = 1 } = {}) => {
  const n = latLon(lat, lon), [e] = standing(n, 0), p = spin(n, e, deg * RAD), k = scale * S.k;
  return (t) => {
    const up = spin(p, n, (at + t * speed) * RAD), f = norm(cross(n, up)), fwd = speed < 0 ? mulS(f, -1) : f;
    return compose(mulS(up, S.R + lift + Math.sin(t * 1.6 + at) * bob), [cross(up, fwd), up, fwd], k);
  };
};
/** A small fish swimming to +z, seen mostly from above. */
export const fish = (m, mat = 'steel', tone = 0, l = 0.5, glow = 0) => {
  const w = l * 0.17, h = l * 0.2, n = [0, 0, l * 0.5], b = [0, 0, -l * 0.34], T = [0, h, 0.05 * l], L = [w, 0, 0.05 * l], R = [-w, 0, 0.05 * l];
  m.mat(mat, tone, glow).face([n, L, T]).face([n, T, R]).face([b, T, L]).face([b, R, T]);
  m.mat(mat, tone - 0.7, glow).face([[0, 0.02, -l * 0.24], [w * 1.3, 0.02, -l * 0.62], [0, 0.02, -l * 0.5]]).face([[0, 0.02, -l * 0.24], [0, 0.02, -l * 0.5], [-w * 1.3, 0.02, -l * 0.62]]);
};
/** Many of them: `spread` wide, a little longer than that. */
export const school = (m, count, seed, spread, draw) => {
  const r = rng(seed);
  for (let i = 0; i < count; i++) {
    const a = r() * 6.28, d = Math.sqrt((i + 0.5) / count) * spread;
    m.push().at(Math.sin(a) * d, r() * 0.06, Math.cos(a) * d * 1.5).turn('y', r() * 30 - 15);
    draw(m, r(), i);
    m.pop();
  }
};

export default {
  id: 'canadian-fish-demo', space: 'software', R: 9.5, tilt: 17, day: 70, precess: 95, cloud: 0.18, sway: 0.04,
  surface(n, s) {
    const wave = fbm(n, 2.1, 3, 12), bay = fbm(n, 5.5, 2, 9), fine = fbm(n, 13, 2, 5);
    let edge = 1, C = null, X = 0, Y = 0, low = 1, L = null, lx = 0, ly = 0, isle = 0;
    for (const k of CARDS) {
      if (dot(n, k.c) < k.cos) continue;
      const x = dot(n, k.x), y = -dot(n, k.z), r = k.w * 0.26;
      const a = Math.abs(x) - k.w + r, b = Math.abs(y) - k.h + r;
      const d = Math.hypot(Math.max(a, 0), Math.max(b, 0)) + Math.min(Math.max(a, b), 0) - r + (bay * 0.085 + fine * 0.035) * k.worn;
      if (k.sunk) { if (d < 0.012) { low = d; L = k; lx = x; ly = y; } } // the last one dealt lies on top
      else if (d < edge) { edge = d; C = k; X = x; Y = y; }
    }
    for (const [c, r] of ISLES) if (dot(n, c) > 0.96) isle = Math.max(isle, near(n, c, r * 1.6));
    const land = isle - 0.42 + bay * 0.9 + fine * 0.4; // above 0 is an island of rock
    if (isle > 0) edge = Math.min(edge, -land * 0.14);
    if (edge > 0) {
      // Water: a pale shelf round every shore, then the open sea and its slow currents.
      const d = edge + wave * 0.06 + fine * 0.015;
      s.wet = 0.24;
      s.tone = noise(n[0] * 7 + wave * 3, n[1] * 20, n[2] * 7) * 0.5;
      s.mat = edge < 0.007 ? 'foam' : d < 0.034 ? 'shoal' : d < 0.085 || wave > 0.17 ? 'sea' : 'deep';
      if (low < 0.012 && s.mat !== 'foam') {
        const p = pip(L, lx, ly) + fine * 0.6;
        s.mat = low > -0.007 ? 'deep' : p > 0.05 ? 'sea' : 'shoal';
        s.tone = low > -0.007 ? -0.6 : p > 0.05 ? -0.4 : -1.1 + fine * 3;
      }
      return;
    }
    const d = -edge;
    if (land > 0) {
      const up = land * (0.5 + ridge(n, 6, 3, 4)) * 0.11;
      s.h = 0.004 + up;
      s.mat = land < 0.07 ? 'sand' : up > 0.045 ? 'rock' : fine > 0.02 ? 'forest' : 'grass';
      s.tone = fine * 2;
      return;
    }
    s.h = 0.004 + Math.min(d, 0.03) * 0.25 + fine * 0.006;
    s.mat = 'sand';
    // Lamps along the shore: after dark they draw the card.
    if (d > 0.012 && d < 0.021 && hash(Math.floor(n[0] * 75), Math.floor(n[1] * 75) + Math.floor(n[2] * 75) * 3) < 0.38) s.glow = 0.5;
    if (d < 0.012 + fine * 0.02) return;
    const p = pip(C, X, Y) + fine * 0.6 + bay * 0.2;
    if (p > 0) { s.mat = C.red ? 'brick' : 'forest'; s.h += 0.006 * smooth(0, 0.4, p); s.tone = -0.3 + fine * 2; return; }
    s.tone = 0.6 + fine * 2;
    if (p > -0.16) { s.mat = 'moss'; s.tone = 0.4; }
    else if (bay + fine > 0.16) s.mat = 'meadow';
    else if (fine < 0.02) s.mat = 'stone';
  },
  build(S) {
    // ---- What grows on the cards ----
    for (const [i, k] of CARDS.entries()) {
      if (k.sunk) continue;
      const near = { lat: k.lat, lon: k.lon, reach: 13.5 };
      if (k.red) S.scatter({ ...near, count: 340, seed: i + 1, where: (g) => g.mat === 'brick', size: [0.45, 0.8] }, (m, r) => m.at(0, 0.16, 0).mat(r > 0.75 ? 'orange' : r > 0.35 ? 'red' : 'brick', r > 0.75 ? -0.6 : r - 0.7).sway(0.25).ball(0.27, 5, 0.9).sway(0));
      else S.scatter({ ...near, count: 340, seed: i + 1, where: (g) => g.mat === 'forest', size: [0.45, 0.85] }, (m, r) => m.mat('forest', r - 0.4).sway(0.3).cone(0.26, 0.5, 5).at(0, 0.26, 0).cone(0.19, 0.42, 5).sway(0));
      S.scatter({ ...near, count: 26, seed: i + 40, where: (g, n, r) => (g.mat === 'meadow' || g.mat === 'moss') && r < 0.5 }, (m, r) => house(m.scale(0.75), r > 0.25 ? 'white' : 'sand', 'slate'));
      S.scatter({ ...near, count: 16, seed: i + 80, where: (g) => g.mat === 'sand' && g.h < 0.012 }, (m, r) => palm(m, r));
    }
    S.scatter({ count: 1500, seed: 3, where: (g) => g.mat === 'forest' && g.h > 0.012 }, (m, r) => pine(m, r));
    S.spot('literature', 14, 6, 1.2, 'The ace of hearts', 'Canadian Fish is Literature, a card game for six. I built the place to play it in the browser.');

    // ---- The lighthouse, with a lamp for each letter of a room code ----
    S.put(-4, -52, 200, 1.25, (m) => {
      m.mat('stone').cyl(0.3, 0.14, 8).push().at(0, 0.14, 0).mat('white').cyl(0.2, 1.25, 8, 0.12);
      m.push().at(0, 0.42, 0).mat('red').cyl(0.182, 0.24, 8, 0.165).pop().push().at(0, 1.25, 0).mat('iron').cyl(0.2, 0.05, 8).at(0, 0.05, 0).mat('gold', 0.5, 0.95).cyl(0.1, 0.17, 6).at(0, 0.17, 0).mat('red').cone(0.17, 0.17, 6).pop().pop();
    });
    for (let i = 0; i < 6; i++) S.put(-9.6 - i * 1.05, -49.5 + i * 0.5, 0, 1, (m) => { m.mat('wood').box(0.2, 0.09, 0.36).push().at(0.08, 0.09, 0).mat('iron').box(0.04, 0.2, 0.04).at(0, 0.2, 0).mat('gold', 0.3, 0.8).box(0.1, 0.09, 0.1).pop(); });
    S.spot('room-code', -4, -52, 2.2, 'The code light', 'Open a table and you get a six-letter room code. No accounts, and nothing persists past the room.');

    // ---- A round table at sea, with a boat at each of its six seats ----
    S.mover((m) => {
      m.mat('wood', 0.3).cyl(0.72, 0.1, 12).push().at(0, 0.1, 0).mat('forest', 0.8).cyl(0.5, 0.03, 12).pop();
      m.scale(0.85).push().at(0, 0.1, 0).mat('iron').box(0.05, 0.4, 0.05).at(0, 0.4, 0).mat('gold', 0.3, 0.8).box(0.12, 0.12, 0.12).pop();
      for (let i = 0; i < 6; i++) { m.push().turn('y', i * 60).at(0, 0.02, 1.25).turn('y', 90).scale(1.1); boat(m, i % 2 ? 'white' : 'red'); m.pop(); }
    }, S.stand(-9, 65, 0, (t) => ({ lift: 0.01 + Math.sin(t * 1.1) * 0.02, turn: Math.sin(t * 0.21) * 7 })));
    S.spot('six-seats', -9, 65, 1.2, 'Six seats', 'Six people around one table, each on their own phone. It is built phone first, because that is who plays.');

    // ---- The referee's tower ----
    S.put(-30, 122, 20, 1.2, (m) => {
      m.mat('stone', -0.4).box(0.7, 0.3, 0.6).push().at(0, 0.3, 0).mat('white').box(0.26, 1.1, 0.26, 0.8).at(0, 1.1, 0).mat('white', 0.4).box(0.5, 0.05, 0.5).at(0, 0.05, 0).mat('cyan', 0.2, 0.75).box(0.34, 0.2, 0.34).at(0, 0.2, 0).mat('slate').cone(0.32, 0.2, 4).pop();
      m.push().at(-0.24, 0.3, 0.1); flag(m, 1, 'red'); m.pop();
    });
    S.spot('referee', -30, 122, 2.1, 'The referee', 'The server is the referee: the game logic that counts runs there, and reaches all six seats live.');

    // ---- Bots in the empty seats: buoys that watch and work things out ----
    for (const [i, [la, lo]] of [[24, -58], [26.5, -53], [22, -52]].entries())
      S.mover((m) => {
        m.mat('orange', -0.4).cyl(0.2, 0.14, 8, 0.26).push().at(0, 0.14, 0).mat('steel').box(0.28, 0.26, 0.22).push().at(0, 0.09, 0.112).mat('cyan', 0.6, 0.95).box(0.2, 0.08, 0.01).pop();
        m.at(0, 0.26, 0).mat('iron').box(0.03, 0.2, 0.03).at(0, 0.2, 0).mat('red', 0.4, 0.95).ball(0.045, 4).pop();
      }, S.stand(la, lo, 150, (t) => ({ lift: Math.sin(t * 1.4 + i * 2) * 0.03, turn: Math.sin(t * 0.5 + i * 1.7) * 60 }), 1.25));
    S.spot('bots-that-deduce', 24, -55, 1.1, 'Bots that deduce', 'Empty seats go to bots that work out what every ask and answer proves, rather than guessing.');

    // ---- Practice drills: a slalom, and the fish that are good at it ----
    for (let i = 0; i < 6; i++) S.put(-33 - (i % 2) * 3, 34 + i * 4.2, 0, 1, (m) => m.mat('orange', 0.2).cyl(0.13, 0.12, 6, 0.1).at(0, 0.12, 0).mat('white').cone(0.09, 0.26, 6));
    const lane = S.stand(-34.5, 44.5, 0);
    for (const [i, c] of ['steel', 'steel', 'ice', 'orange'].entries())
      S.mover((m) => school(m, 4, i + 5, 0.16, (q) => fish(q, c, 0.4, 0.34)), S.part(lane, (t) => {
        const u = t * 0.42 - i * 0.3, x = Math.sin(u), out = Math.cos(u) > 0 ? 1 : -1;
        return { at: [x * 3.4, 0.1 - x * x * 0.24, out * (0.55 + Math.cos(x * 12) * 0.3) * Math.abs(Math.cos(u))], turn: { y: out * 90 } };
      }));
    S.spot('practice-drills', -34, 44, 0.7, 'Practice drills', 'A drill suite for the skills the game rewards, for when five friends are not available.');

    S.spot('no-eights', -50, 203, 0.2, 'The sunken eights', 'This is the 48-card game: the four 8s are taken out, which leaves eight half-suits of six.');

    // ---- Life at sea ----
    for (const [la, lo, r, v, n, c, k] of [[14, 6, 17, 7, 16, 'steel', 0.5], [8, 88, 17, -6, 14, 'orange', 0.5], [4, -168, 18, 6, 18, 'steel', 0.45], [40, -34, 16, -7, 12, 'ice', 0.45], [-8, -118, 18, 6, 14, 'orange', 0.5], [-50, 203, 11, -6, 20, 'steel', 0.45], [22, 132, 18, -5, 12, 'ice', 0.5]])
      S.mover((m) => school(m, n, la + 90, 0.85, (q, a) => fish(q, c, a * 1.4 - 0.5, k * (0.8 + a * 0.5))), round(S, la, lo, r, v, { lift: 0.02, bob: 0.02 }));
    // One salmon keeps jumping.
    S.mover((m) => { fish(m, 'red', 0.2, 0.75); }, S.part(round(S, 14, 6, 22, 9), (t) => { const u = (t * 0.45) % 1; return { at: [0, Math.sin(u * 6.283) * 0.9 - 0.15, 0], turn: { x: -Math.cos(u * 6.283) * 55 } }; }), { twoSided: true });
    for (const [la, lo, r, v, c] of [[-12, -90, 9, 5, 'white'], [36, 0, 8, -6, 'white'], [22, 112, 7, 6, 'red'], [-32, 172, 7, -6, 'white']])
      S.mover((m) => boat(m.turn('y', -90), c), round(S, la, lo, r, v, { bob: 0.015, scale: 1.3 }));
  },
};
