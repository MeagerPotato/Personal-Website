// Cal Hacks 13.0: a city that is up all night. Its blocks are laid out in staggered rows, with
// rounded corners and a letter on every other roof: the longest block of all is the space bar,
// and that is where the hackathon is.
import { fbm, ridge, noise } from '../noise.js';
import { latLon, standing, mulS, compose, RAD } from '../math.js';
import { near } from '../scene.js';
import { flag, lamp, person, tower, boat } from '../models.js';
import { bus, canopy } from './hackathons-at-berkeley.js';

const R = 6.5, STEP = 8; // degrees from one row of blocks to the next
const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const mid = latLon(12, 0), hills = latLon(34, -118), hills2 = latLon(-38, 128);
const land = (n) => fbm(n, 1.5, 5, 23) * 0.62 + 0.03 + 0.4 * near(n, mid, 62) + 0.22 * near(n, hills, 40) + 0.2 * near(n, hills2, 34);
const HOLD = { 3: 'QWERTYUIOP', 2: 'ASDFGHJKL', 1: 'ZXCVBNM' };
const OFF = [0.5, 0, 0.75, 0.25, 0, 0.4, 0.15, 0.6, 0.3, 0.8, 0.5];
const rows = {};
for (let r = -10; r <= 10; r++) {
  const c = Math.cos(r * STEP * RAD), n = Math.max(4, Math.round((360 * c) / STEP)), pitch = 360 / n, off = OFF[Math.abs(r)];
  rows[r] = { c, n, pitch, off, cells: [] };
  for (let i = 0; i < n; i++) {
    const lat = r * STEP, lon = (((i + off) * pitch + 540) % 360) - 180, w = pitch * c * 0.41;
    const spots = [[0, 0], [3.2, w / c], [3.2, -w / c], [-3.2, w / c], [-3.2, -w / c]].map(([a, b]) => land(latLon(lat + a, lon + b)));
    const g = latLon(lat, lon), high = Math.max(near(g, hills, 30), near(g, hills2, 26)), k = hash(r + 20, i);
    const word = HOLD[r], at = word ? Math.round((lon - off * pitch) / pitch) + Math.floor(word.length / 2) : -1;
    let kind = Math.min(...spots) < 0.03 || high > 0.08 ? '' : at >= 0 && word && at < word.length ? 'key' : k < 0.46 ? 'key' : k < 0.82 ? 'towers' : 'park';
    if (r === 0 && Math.abs(lon) < 29) kind = 'hall';
    rows[r].cells.push({ r, i, lat, lon, w, k, kind, letter: word && word[at], down: near(g, mid, 60) });
  }
}
// A few blocks are left open for something else.
const take = (lat, lon, kind, many = 1) => {
  const row = rows[Math.round(lat / STEP)], i = Math.round(lon / row.pitch - row.off);
  return Array.from({ length: many }, (_, j) => Object.assign(row.cells[(i + j + 2 * row.n) % row.n], { kind }))[0];
};
const food = take(-24, 72, 'square', 2), head = take(-32, -52, 'square'), dock = take(-8, -160, 'square', 2);
/** Which block is this, and how far from its edge (degrees)? */
const block = (lat, lon, o) => {
  const r = Math.max(-10, Math.min(10, Math.round(lat / STEP))), row = rows[r], x = lon / row.pitch - row.off, i = Math.round(x);
  o.cell = row.cells[((i % row.n) + row.n) % row.n];
  o.in = Math.min(3.3 - Math.abs(lat - r * STEP), (0.5 - Math.abs(x - i)) * row.pitch * row.c - 0.7);
  return o;
};
const o = {};
const ROADS = [20, 4, -12, -36, 52]; // the avenues that carry on over the water

export default {
  id: 'cal-hacks-13', R, space: 'hackathons', tilt: 14, day: 58, precess: 84, cloud: 0.1, air: 0.8, sway: 0.05,
  surface(n, s) {
    const lat = Math.asin(n[1]) / RAD, lon = Math.atan2(n[0], n[2]) / RAD, v = land(n), wild = fbm(n, 5, 3, 6);
    block(lat, lon, o);
    let causeway = false;
    for (const a of ROADS) if (Math.abs(lat - a) < 0.65) causeway = true;
    if (v < 0 && !causeway) {
      const k = -v;
      s.mat = k < 0.02 ? 'steel' : 'deep';
      s.tone = k < 0.02 ? -1.8 : noise(n[0] * 10, n[1] * 26, n[2] * 10) * 0.6 - (k < 0.09 ? 0.4 : 1.4);
      s.wet = k < 0.02 ? 0 : 1;
      return;
    }
    s.h = 0.006;
    const mt = Math.max(near(n, hills, 32), near(n, hills2, 28));
    if (o.in < 0 || causeway) {
      s.mat = 'slate';
      s.tone = -0.9;
      const along = Math.abs(lat - o.cell.r * STEP) > 3.3 ? lon * Math.cos(lat * RAD) : lat;
      const lamps = causeway ? 2.1 : 2.8;
      if (Math.abs(along / lamps - Math.round(along / lamps)) < 0.17 && (causeway || (o.cell.kind && o.in > -0.75 && o.cell.k * 7 % 1 < 0.7))) s.glow = 0.5;
      if (causeway || o.cell.kind) return;
    }
    if (o.cell.kind === 'park') { s.mat = 'forest'; s.tone = wild * 2 - 0.4; s.h += 0.004; return; }
    if (o.cell.kind) { s.mat = o.cell.kind === 'square' ? 'stone' : 'ink'; s.tone = o.cell.kind === 'square' ? -1.6 : 1.2; return; }
    // Outside town: dark hills, a few lights.
    s.glow = 0;
    const peak = mt * ridge(n, 3.4, 4, 9);
    s.h += Math.min(v, 0.2) * 0.05 + peak * 0.12;
    s.mat = v < 0.02 ? 'steel' : peak > 0.5 + wild * 0.2 ? 'snow' : peak > 0.24 + wild * 0.4 ? 'slate' : 'forest';
    s.tone = v < 0.02 ? -1.6 : wild * 2.6 - 0.9;
    if (peak < 0.2 && hash(Math.floor(n[0] * 40), Math.floor(n[1] * 40) + Math.floor(n[2] * 40) * 3) < 0.05) s.glow = 0.5;
  },

  build(S) {
    const k = S.k, H = R * 1.006;
    // ---- The city: keys, blocks of towers, and squares with trees ----
    const cells = Object.values(rows).flatMap((q) => q.cells).filter((q) => ['key', 'towers', 'park'].includes(q.kind));
    for (const q of cells) {
      const w = (q.w * 2 * RAD * R) / k, d = (6.2 * RAD * R) / k, z = hash(q.i, q.r);
      S.put(q.lat, q.lon, 0, 1, (m) => {
        if (q.kind === 'key') return key(m, w, d, 0.24 + z * z * (0.7 + q.down * 0.9), q, z);
        if (q.kind === 'park') {
          for (let i = 0; i < 6; i++) m.push().at((hash(i, z) - 0.5) * w * 0.8, 0, (hash(z, i) - 0.5) * d * 0.8).scale(0.75 + hash(i, 3) * 0.4).mat('forest', hash(z, i + 5) * 1.6 - 0.8).sway(0.2).lathe([[0.2, 0], [0.32, 0.22], [0, 0.55]], 5).sway(0).pop();
          m.push().at(w * 0.3, 0, d * 0.32);
          lamp(m, 0.45);
          return m.pop();
        }
        const nx = w > 2 ? 3 : 2;
        for (let i = 0; i < nx; i++) for (let j = 0; j < 2; j++) {
          const c = hash(i + z * 9, j + q.r), h = 0.3 + c * c * (0.7 + q.down);
          if (c < 0.12) continue;
          m.push().at(((i + 0.5) / nx - 0.5) * w, 0, (j - 0.5) * d * 0.5);
          slim(m, (w / nx) * (0.55 + c * 0.25), h, d * 0.36, ['slate', 'steel', 'violet', 'slate'][Math.floor(c * 40) % 4], c);
          m.pop();
        }
      });
    }

    // ---- The space bar: one long glasshouse that follows the curve of the ground ----
    const m = S.mesh, at = (lon, z, y) => mulS(latLon(z, lon), H + y * k), L = 27, N = 27;
    const arch = [[-2.9, 0], [-2.9, 0.36], [-2.2, 0.72], [-1, 0.92], [1, 0.92], [2.2, 0.72], [2.9, 0.36], [2.9, 0]];
    for (let i = 0; i < N; i++) {
      const a = -L + (i * 2 * L) / N, b = a + (2 * L) / N, rib = i % 3 === 0 || i === N - 1;
      arch.slice(1).forEach(([z1, y1], j) => {
        const [z0, y0] = arch[j];
        if (rib) m.mat('white', -0.5);
        else if (j === 3) m.mat('steel', -0.6);
        else m.mat((i + j) % 4 ? 'gold' : 'orange', -1.6, j === 0 || j === 6 ? 0.95 : 0.8);
        m.face([at(b, z0, y0), at(a, z0, y0), at(a, z1, y1), at(b, z1, y1)]);
      });
    }
    for (const e of [-1, 1]) { m.mat('violet', 0.2); m.face((e < 0 ? arch.map(([z, y]) => at(-L, z, y)) : [...arch].reverse().map(([z, y]) => at(L, z, y)))); }
    for (let i = -4; i <= 4; i++) S.put(-3.5, i * 6, 0, 1, (g) => flag(g, 0.9, i % 2 ? 'violet' : 'gold'));
    for (let i = 0; i < 32; i++) S.put(-3.9 + hash(i, 1) * 0.7, (hash(i, 2) - 0.5) * 30, i * 70, 1.25, (g) => person(g, ['gold', 'cyan', 'white', 'pink', 'violet'][i % 5], hash(i, 5)));
    S.spot('cal-hacks-13', 0, 0, 1.5, 'Cal Hacks 13.0', 'Berkeley’s hackathon: October 23 to 25, 2026, for more than 3,000 people.');
    S.spot('keys', 16, -30, 1.5, 'A city that types', 'Look at the roofs. It is one big keyboard, and the hall is the space bar.');

    // ---- The bridge over the bay, and the buses that use it ----
    const lon0 = 92, lon1 = 124, deck = (lon, z, y) => mulS(latLon(20 + z, lon), H + y * k);
    for (const lon of [100, 116]) for (const z of [-0.9, 0.9]) {
      m.mat('steel', -0.6).beam(deck(lon, z, -0.4), deck(lon, z * 0.8, 1.7), 0.05);
      m.mat('red', 0.4, 0.95).push().at(...deck(lon, z * 0.8, 1.74)).ball(0.03, 4).pop();
    }
    for (const y of [0.55, 1.25, 1.62]) for (const lon of [100, 116]) m.mat('steel', -0.6).beam(deck(lon, -0.9, y), deck(lon, 0.9, y), 0.045);
    const cable = (lon) => (lon < 100 ? 1.6 * ((lon - lon0) / 8) ** 1.4 : lon > 116 ? 1.6 * ((lon1 - lon) / 8) ** 1.4 : 0.35 + 1.25 * ((lon - 108) / 8) ** 2);
    for (const z of [-0.8, 0.8]) for (let lon = lon0; lon < lon1; lon += 2) {
      m.mat('violet', 0.6).beam(deck(lon, z, cable(lon)), deck(lon + 2, z, cable(lon + 2)), 0.035);
      m.mat('violet', -0.6).beam(deck(lon, z, 0), deck(lon, z, cable(lon) + 0.01), 0.016);
    }
    S.spot('hacker-buses', 20, 108, 2, 'Hacker buses', 'I plan the buses that bring people in.');

    // ---- Where the food is ----
    S.put(food.lat, food.lon + 4.5, 0, 1, (g) => {
      for (const [x, z, c] of [[-1.5, -0.5, 'violet'], [-0.4, -0.6, 'gold'], [0.8, -0.5, 'cyan']]) {
        g.push().at(x, 0, z).mat(c, c === 'gold' ? -1 : -0.4).box(0.74, 0.46, 0.4).push().at(0, 0.46, 0).mat('white', -0.6).box(0.78, 0.05, 0.44).pop();
        g.push().at(-0.04, 0.17, 0.205).mat('gold', 0, 0.95).box(0.44, 0.17, 0.01).at(0, 0.19, 0.08).mat('white').box(0.52, 0.03, 0.18).pop().pop();
      }
      for (const [x, z] of [[-1, 0.62], [0.3, 0.6], [1.5, 0.5]]) { g.push().at(x, 0, z).scale(0.62); canopy(g, x > 0 && x < 1 ? 'gold' : 'violet'); g.pop(); }
      for (let i = 0; i < 12; i++) { g.push().at(i * 0.24 - 1.4, 0, 0.02 + hash(i, 4) * 0.22); person(g, ['cyan', 'white', 'pink', 'gold'][i % 4], hash(i, 8)); g.pop(); }
    });
    S.spot('catering', food.lat, food.lon + 4, 1.3, 'Food, all weekend', 'I plan the catering, for everybody, until it is over.');

    // ---- The people who run it ----
    S.put(head.lat, head.lon, 0, 1, (g) => {
      g.push(); slim(g, 1.1, 0.7, 1, 'violet', 0.3); g.at(0, 0.7, 0); slim(g, 0.8, 0.7, 0.72, 'violet', 0.7); g.at(0, 0.7, 0); slim(g, 0.5, 0.6, 0.46, 'violet', 0.5); g.pop();
      for (const [y, w, d] of [[0.56, 1.14, 1.04], [1.26, 0.84, 0.76], [1.86, 0.54, 0.5]]) g.push().at(0, y, 0).mat('gold', -0.2, 0.95).box(w, 0.05, d).pop();
      g.at(0, 2.02, 0);
      flag(g, 0.6, 'gold');
    });
    S.spot('hackathons-at-berkeley', head.lat, head.lon, 2.7, 'Hackathons @ Berkeley', 'The student team that runs it. I am their logistics director.');

    // ---- The docks ----
    S.put(dock.lat, dock.lon + 4, 0, 1, (g) => {
      for (const [x, z, h, c] of [[-1.4, -0.5, 0.28, 'violet'], [-1.4, 0.1, 0.56, 'steel'], [-0.6, -0.4, 0.28, 'gold'], [-0.6, 0.2, 0.28, 'cyan'], [0.2, -0.5, 0.56, 'violet'], [0.2, 0.1, 0.28, 'steel']]) for (let y = 0; y < h - 0.01; y += 0.28) g.push().at(x, y, z).mat(c, y ? -0.4 : -1.1).box(0.7, 0.27, 0.34).pop();
      for (const x of [1, 1.6]) for (const z of [-0.6, 0.5]) g.mat('steel', -0.8).beam([x, 0, z], [x, 1.2, z], 0.06);
      g.mat('gold', -0.8).beam([1.3, 1.22, -0.8], [1.3, 1.22, 1.5], 0.1).push().at(1.3, 1.28, 1.45).mat('red', 0.4, 0.95).box(0.07, 0.07, 0.07).pop();
    });
    S.spot('my-part', dock.lat, dock.lon + 4, 1.6, 'My part', 'If the food arrives and the buses show up, my part went well.');

    // ---- What is awake: traffic, buses, a ship over the roofs, ferries ----
    const round = (speed, from = 0) => (t) => { const a = (from + t * speed) * RAD, c = Math.cos(a), z = Math.sin(a); return compose([0, 0, 0], [[c, 0, -z], [0, 1, 0], [z, 0, c]]); };
    const lane = (lat, n, way, draw, seed = 0) => (g) => {
      for (let i = 0; i < n; i++) {
        const p = latLon(lat + way * 0.3, (i * 360) / n + hash(i, lat + seed) * 22);
        g.push().frame(standing(p, way > 0 ? -90 : 90), mulS(p, H)).scale(k);
        draw(g, i);
        g.pop();
      }
    };
    ROADS.forEach((lat, i) => [1, -1].forEach((way) => S.mover(lane(lat, 7, way, car), round((way * (1.4 + (i % 3) * 0.4)) / Math.cos(lat * RAD)))));
    S.mover(lane(20, 3, -1, (g, i) => bus(g.scale(0.8), i ? 'gold' : 'white'), 5), round(-1.1));
    S.mover(airship, S.circle(8, -46, 78, 1.25, 4.5, { bob: 0.06 }));
    for (const [la, lo, h] of [[34, 96, 60], [6, -66, 200], [58, -100, 120], [-20, 172, 10]]) if (S.ground(latLon(la, lo)).wet) S.mover((g) => boat(g, 'white'), S.stand(la, lo, h, (t) => ({ lift: Math.sin(t + lo) * 0.015, turn: Math.sin(t * 0.12 + la) * 30 })));
    S.scatter({ count: 480, seed: 9, where: (g, n) => g.mat === 'forest' && !g.glow && !block(Math.asin(n[1]) / RAD, Math.atan2(n[0], n[2]) / RAD, o).cell.kind, size: [0.7, 1.2] }, (g, q) => g.mat('forest', q * 1.6 - 0.8).sway(0.2).cone(0.26, 0.6, 4).sway(0));
  },
};

// Letters on a 3 by 5 grid: a digit is a row, its bits are the dots.
const FONT = { A: '25755', B: '65656', C: '74447', D: '65556', E: '74647', F: '74644', G: '74557', H: '55755', J: '11157', K: '55655', L: '44447', M: '57755', N: '65555', O: '75557', P: '75744', Q: '75571', R: '75655', S: '74717', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255', Y: '55222', Z: '71247', I: '72227', 1: '26227', 2: '71747', 3: '71717', 4: '55711', 7: '71111', '+': '02720', '/': '11244', '<': '12421', '>': '42124' };
const SPARE = 'WASD1234+/<>EOKN7H';

const car = (m, i) => {
  m.mat(['steel', 'ink', 'violet', 'white'][i % 4], -0.8).box(0.15, 0.1, 0.32).push().at(0, 0.1, -0.02).mat('ink', 0.6).box(0.12, 0.06, 0.16).pop();
  m.push().at(0, 0.03, 0.165).mat('gold', 1, 0.95).box(0.13, 0.05, 0.02).pop().push().at(0, 0.03, -0.165).mat('red', 0, 0.95).box(0.13, 0.05, 0.02).pop();
};
const airship = (m) => {
  m.push().turn('x', 90).mat('violet', 0.2).lathe([[0, -0.95], [0.2, -0.8], [0.36, -0.3], [0.36, 0.2], [0.2, 0.75], [0, 0.95]], 8).pop();
  m.push().at(0, -0.46, 0.1).mat('ink', 0.5).box(0.16, 0.14, 0.4).at(0, 0.04, 0).mat('gold', 0, 0.95).box(0.17, 0.05, 0.3).pop();
  for (const s of [-1, 1]) m.push().at(s * 0.345, -0.05, 0).mat('cyan', 0.4, 0.95).box(0.03, 0.1, 0.62).pop();
  for (let i = 0; i < 4; i++) m.push().turn('z', i * 90).at(0, 0.12, -0.74).turn('y', 90).mat('white', -0.4).slab([[-0.02, 0], [0.24, 0], [0.24, 0.26], [0.1, 0.26]], 0.03).pop();
};

/** One block of the city: walls that lean in, cut corners, lit windows, a letter on the roof. */
function key(m, w, d, h, q, z) {
  const wall = z > 0.95 ? 'gold' : z > 0.86 ? 'violet' : ['slate', 'ink', 'slate', 'steel', 'slate'][Math.floor(z * 37) % 5];
  const lift = { gold: -1.8, violet: -1, ink: 1, steel: -1.8, slate: -0.4 }[wall];
  const loop = (inset, y) => {
    const a = w / 2 - inset, b = d / 2 - inset, c = 0.2;
    return [[-a + c, y, b], [a - c, y, b], [a, y, b - c], [a, y, -b + c], [a - c, y, -b], [-a + c, y, -b], [-a, y, -b + c], [-a, y, b - c]];
  };
  const L = [loop(0, 0), loop(0.06, h - 0.09), loop(0.16, h)];
  for (let j = 0; j < 2; j++) for (let i = 0; i < 8; i++) m.mat(wall, lift + j * 0.8).face([L[j][i], L[j][(i + 1) % 8], L[j + 1][(i + 1) % 8], L[j + 1][i]]);
  m.mat(wall, lift + 0.5).face(L[2]);
  for (let s = 0; s < 4; s++) {
    const W = (s % 2 ? d : w) - 0.5, D = (s % 2 ? w : d) / 2;
    m.push().turn('y', s * 90);
    for (let y = 0.12; y < h - 0.2; y += 0.2) {
      const a = hash(y * 9 + s, z), e = hash(z * 5, y + s), z1 = D - (0.07 * y) / h + 0.012, x0 = -W / 2 + W * a * 0.5, x1 = x0 + W * (0.2 + e * 0.35);
      m.mat(e > 0.85 ? 'cyan' : 'gold', -0.6, 0.8).face([[x0, y, z1], [x1, y, z1], [x1, y + 0.09, z1], [x0, y + 0.09, z1]]);
    }
    m.pop();
  }
  const glyph = FONT[q.letter || (z < 0.35 ? SPARE[Math.floor(z * 173) % SPARE.length] : '')], u = 0.15;
  if (!glyph) { // no letter: a smaller block on top, or what roofs have on them
    m.push().at(w * 0.08, h, -d * 0.08);
    if (z > 0.6) { slim(m, w * 0.5, 0.2 + z * 0.35, d * 0.5, wall, z); m.at(0, 0.2 + z * 0.35, 0).mat('steel').box(0.05, 0.3, 0.05).at(0, 0.3, 0).mat('red', 0.4, 0.95).box(0.07, 0.07, 0.07); }
    else m.mat('steel', -1.4).box(0.5, 0.12, 0.36);
    return void m.pop();
  }
  // By day a letter is paint that has faded; after dark it is a sign.
  m.mat(['cyan', 'gold', 'white', 'cyan', 'pink'][Math.floor(z * 91) % 5], -1.7, 0.8);
  [...glyph].forEach((row, j) => {
    for (let i = 0; i < 3; i++) if ((row >> (2 - i)) & 1) {
      let e = i;
      while (e < 2 && (row >> (1 - e)) & 1) e++;
      const x0 = (i - 1.5) * u, x1 = (e - 0.5) * u, z0 = (j - 2.5) * u, y = h + 0.015;
      m.face([[x0, y, z0 + u], [x1, y, z0 + u], [x1, y, z0], [x0, y, z0]]);
      i = e;
    }
  });
}
/** A tower with a few lit floors. */
function slim(m, w, h, d, mat, k) {
  m.mat(mat, { steel: -1.6, gold: -1.8, violet: -1, ink: 1 }[mat] ?? -0.3).box(w, h, d);
  for (let s = 0; s < 4; s++) {
    const W = (s % 2 ? d : w) * 0.36, D = (s % 2 ? w : d) / 2 + 0.01, y = 0.1 + hash(k, s) * (h - 0.3), t = Math.min(h - 0.08, y + 0.08 + hash(s, k) * 0.3);
    m.push().turn('y', s * 90).mat('gold', -0.6, 0.8).face([[-W, y, D], [W, y, D], [W, t, D], [-W, t, D]]).pop();
  }
}
