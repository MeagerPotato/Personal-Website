// Cal Hacks 13.0: a city that is up all night. Its blocks are laid out in staggered rows, with
// rounded corners and a letter on the roof: the longest block of all is the space bar, and that is
// where the hackathon is.
import { fbm, ridge } from '../noise.js';
import { latLon, standing, mulS, compose, RAD } from '../math.js';
import { near } from '../scene.js';
import { flag, person, boat } from '../models.js';
import { bus, canopy } from './hackathons-at-berkeley.js';

const R = 6.5,
  STEP = 10.5,
  HALF = 4.4; // degrees from one row of blocks to the next, and from a block's middle to its edge
const hash = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const mid = latLon(12, 0),
  hills = latLon(34, -118),
  hills2 = latLon(-38, 128);
const land = (n) =>
  fbm(n, 1.5, 3, 23) * 0.62 +
  0.03 +
  0.4 * near(n, mid, 62) +
  0.22 * near(n, hills, 40) +
  0.2 * near(n, hills2, 34);
const HOLD = { 3: 'QWERTYUIOP', 2: 'ASDFGHJKL', 1: 'ZXCVBNM' };
const OFF = [0.5, 0, 0.75, 0.25, 0, 0.4, 0.15, 0.6, 0.3];
const TOP = 8,
  rows = {};
for (let r = -TOP; r <= TOP; r++) {
  const c = Math.cos(r * STEP * RAD),
    n = Math.max(4, Math.round((360 * c) / STEP)),
    pitch = 360 / n,
    off = OFF[Math.abs(r)];
  rows[r] = { c, n, pitch, off, cells: [] };
  for (let i = 0; i < n; i++) {
    const lat = r * STEP,
      lon = (((i + off) * pitch + 540) % 360) - 180,
      w = pitch * c * 0.42;
    const spots = [
      [0, 0],
      [HALF, w / c],
      [HALF, -w / c],
      [-HALF, w / c],
      [-HALF, -w / c],
    ].map(([a, b]) => land(latLon(lat + a, lon + b)));
    const g = latLon(lat, lon),
      high = Math.max(near(g, hills, 32), near(g, hills2, 28)),
      k = hash(r + 20, i);
    const word = HOLD[r],
      at = word ? Math.round((lon - off * pitch) / pitch) + Math.floor(word.length / 2) : -1;
    let kind =
      Math.min(...spots) < 0.03 || high > 0.08 || Math.abs(r) === TOP
        ? ''
        : word && at >= 0 && at < word.length
          ? 'key'
          : k < 0.5
            ? 'key'
            : k < 0.72
              ? 'towers'
              : 'park';
    if (r === 0 && Math.abs(lon) < 33) kind = 'hall';
    rows[r].cells.push({
      r,
      i,
      lat,
      lon,
      w,
      k,
      kind,
      letter: word && word[at],
      down: near(g, mid, 60),
    });
  }
}
// A few blocks are left open for something else.
const take = (lat, lon, kind, many = 1) => {
  const row = rows[Math.round(lat / STEP)],
    i = Math.round(lon / row.pitch - row.off);
  return Array.from({ length: many }, (_, j) =>
    Object.assign(row.cells[(i + j + 2 * row.n) % row.n], { kind }),
  )[0];
};
const food = take(-21, 72, 'square', 2),
  head = take(-31, -52, 'square'),
  dock = take(-10, -160, 'square', 2);
/** Which block is this, and how far from its edge (degrees)? */
const block = (lat, lon, o) => {
  const r = Math.max(-TOP, Math.min(TOP, Math.round(lat / STEP))),
    row = rows[r],
    x = lon / row.pitch - row.off,
    i = Math.round(x);
  o.cell = row.cells[((i % row.n) + row.n) % row.n];
  o.in = Math.min(
    HALF - Math.abs(lat - r * STEP),
    (0.5 - Math.abs(x - i)) * row.pitch * row.c - 0.8,
  );
  return o;
};
const o = {};
const ROADS = [2.5, 0.5, -1.5].map((r) => r * STEP); // the avenues that carry on over the water

export default {
  id: 'cal-hacks-13',
  R,
  space: 'hackathons',
  tilt: 14,
  day: 58,
  precess: 84,
  cloud: 0,
  air: 0.8,
  sway: 0.05,
  surface(n, s) {
    const lat = Math.asin(n[1]) / RAD,
      lon = Math.atan2(n[0], n[2]) / RAD,
      v = land(n),
      wild = fbm(n, 2.6, 2, 6);
    block(lat, lon, o);
    const causeway = ROADS.some((a) => Math.abs(lat - a) < 0.95);
    if (v < 0 && !causeway) {
      s.mat = v > -0.025 ? 'shoal' : 'deep';
      s.tone = v > -0.025 ? -1.4 : v > -0.12 ? 0.4 : -0.7;
      s.wet = 1;
      return;
    }
    s.h = 0.006;
    const town = o.cell.kind;
    if (causeway || (town && o.in < 0)) {
      s.mat = 'slate';
      s.tone = -1.2;
      const along = (lon * Math.cos(lat * RAD)) / 9;
      if (causeway && Math.abs(along - Math.round(along)) < 0.06) s.glow = 0.5;
      return;
    }
    if (town === 'park') {
      s.mat = 'forest';
      s.tone = -0.2;
      return;
    }
    if (town) {
      s.mat = town === 'square' ? 'stone' : 'ink';
      s.tone = town === 'square' ? -1.4 : 0.6;
      return;
    }
    // Outside town: dark hills.
    const mt = Math.max(near(n, hills, 34), near(n, hills2, 30)),
      peak = mt * ridge(n, 1.9, 2, 9);
    s.h += Math.min(v, 0.2) * 0.04 + peak * 0.14;
    s.mat = peak > 0.52 ? 'snow' : peak > 0.3 ? 'slate' : 'forest';
    s.tone = s.mat === 'forest' ? wild * 2 - 0.9 : s.mat === 'snow' ? -0.4 : 0;
  },

  build(S) {
    const k = S.k,
      H = R * 1.006;
    // ---- The city: keys, a few towers, and squares with trees ----
    const cells = Object.values(rows)
      .flatMap((q) => q.cells)
      .filter((q) => ['key', 'towers', 'park'].includes(q.kind));
    for (const q of cells) {
      const w = (q.w * 2 * RAD * R) / k,
        d = (HALF * 1.9 * RAD * R) / k,
        z = hash(q.i, q.r);
      S.put(q.lat, q.lon, 0, 1, (m) => {
        if (q.kind === 'key')
          return key(m, w, d, 0.32 + (z > 0.7 ? 0.24 : 0) + q.down * 0.14, q, z);
        if (q.kind === 'park') {
          for (const [x, y, e] of [
            [-0.26, -0.2, 1.3],
            [0.24, 0.05, 1.6],
            [-0.18, 0.3, 1],
          ]) {
            m.push()
              .at(x * w * (z > 0.5 ? 1 : -1), 0, y * d)
              .scale(e);
            crown(m, 0.7);
            m.pop();
          }
          return;
        }
        const f = z > 0.5 ? 1 : -1;
        m.push().at(-0.24 * w * f, 0, -0.08 * d);
        slim(
          m,
          w * 0.42,
          0.7 + q.down * 0.9 + z * 0.3,
          d * 0.6,
          z > 0.6 ? 'violet' : 'steel',
          q.down > 0.2,
        );
        m.pop()
          .push()
          .at(0.25 * w * f, 0, 0.14 * d);
        slim(m, w * 0.36, 0.45 + z * 0.35, d * 0.5, 'slate', false);
        m.pop();
      });
    }

    // ---- The space bar: one long hall that follows the curve of the ground ----
    const m = S.mesh,
      at = (lon, z, y) => mulS(latLon(z, lon), H + y * k),
      L = 31,
      N = 15;
    const arch = [
      [-4.3, 0],
      [-4.2, 0.26],
      [-4.1, 0.6],
      [-3.1, 0.82],
      [3.1, 0.82],
      [4.1, 0.6],
      [4.2, 0.26],
      [4.3, 0],
    ];
    for (let i = 0; i < N; i++) {
      const a = -L + (i * 2 * L) / N,
        b = a + (2 * L) / N;
      arch.slice(1).forEach(([z1, y1], j) => {
        const [z0, y0] = arch[j];
        if (j === 1 || j === 5) m.mat('gold', 0.2, 0.95);
        else m.mat('white', j === 3 ? 0 : -0.5);
        m.face([at(a, z0, y0), at(b, z0, y0), at(b, z1, y1), at(a, z1, y1)]);
      });
    }
    for (const e of [-1, 1])
      m.mat('violet', 0.2).face(
        (e < 0 ? arch : [...arch].reverse()).map(([z, y]) => at(e * L, z, y)),
      );
    // A line of light along the roof, the way a space bar has its line.
    m.mat('violet', 0.6, 0.95);
    for (let lon = -9; lon < 9; lon += 3)
      m.face([
        at(lon, -0.7, 0.85),
        at(lon + 3, -0.7, 0.85),
        at(lon + 3, 0.7, 0.85),
        at(lon, 0.7, 0.85),
      ]);
    for (const lon of [-20, 20])
      S.put(5.3, lon, 0, 1.5, (g) => flag(g.scale(1.3, 1, 1.3), 0.95, 'gold'));
    for (let i = 0; i < 9; i++)
      S.put(5 + hash(i, 1) * 0.8, i * 3.6 - 14.4 + hash(i, 2), 0, 1.7, (g) =>
        person(g, ['gold', 'cyan', 'white', 'pink'][i % 4], hash(i, 5)),
      );
    S.spot(
      'cal-hacks-13',
      0,
      0,
      1.4,
      'Cal Hacks 13.0',
      'Berkeley’s hackathon: October 23 to 25, 2026, for more than 3,000 people.',
    );
    S.spot(
      'keys',
      21,
      -30,
      1.3,
      'A city that types',
      'Look at the roofs. It is one big keyboard, and the hall is the space bar.',
    );

    // ---- The bridge over the bay, and the buses that use it ----
    const lon0 = 90,
      lon1 = 126,
      road = ROADS[0],
      deck = (lon, z, y) => mulS(latLon(road + z, lon), H + y * k);
    for (const lon of [99, 117]) {
      for (const z of [-1.4, 1.4])
        m.mat('violet', 0.4).beam(deck(lon, z, -0.4), deck(lon, z, 1.6), 0.17);
      m.beam(deck(lon, -1.4, 1.5), deck(lon, 1.4, 1.5), 0.15)
        .push()
        .at(...deck(lon, 0, 1.72))
        .mat('red', 0.4, 0.95)
        .ball(0.07, 4)
        .pop();
    }
    const cable = (lon) =>
      lon < 99
        ? 1.5 * ((lon - lon0) / 9) ** 1.4
        : lon > 117
          ? 1.5 * ((lon1 - lon) / 9) ** 1.4
          : 0.4 + 1.1 * ((lon - 108) / 9) ** 2;
    for (const z of [-1.4, 1.4])
      for (let lon = lon0; lon < lon1; lon += 3) {
        m.mat('white').beam(deck(lon, z, cable(lon)), deck(lon + 3, z, cable(lon + 3)), 0.085);
        if ((lon - lon0) % 6 === 3 && lon !== 99 && lon !== 117)
          m.mat('white', -0.8).beam(deck(lon, z, 0), deck(lon, z, cable(lon)), 0.06);
      }
    S.spot(
      'hacker-buses',
      road,
      108,
      1.8,
      'Hacker buses',
      'I planned the buses that brought people in.',
    );

    // ---- Where the food is ----
    S.put(food.lat, food.lon + 5.5, 180, 1, (g) => {
      for (const [x, c] of [
        [-1, 'violet'],
        [0.35, 'gold'],
      ]) {
        g.push()
          .at(x, 0, -0.4)
          .mat(c, 0.2)
          .box(1.05, 0.6, 0.56)
          .push()
          .at(0, 0.6, 0)
          .mat('white')
          .box(1.12, 0.1, 0.62)
          .pop();
        g.push()
          .at(0, 0.22, 0.285)
          .mat('gold', 0.4, 0.95)
          .box(0.66, 0.24, 0.02)
          .at(0, 0.26, 0.12)
          .mat('white')
          .box(0.76, 0.06, 0.26)
          .pop()
          .pop();
      }
      g.push().at(1.4, 0, 0.2).scale(0.95);
      canopy(g, 'cyan');
      g.pop();
      for (let i = 0; i < 6; i++) {
        g.push()
          .at(i * 0.36 - 1.3, 0, 0.36 + hash(i, 4) * 0.14)
          .turn('y', 180)
          .scale(1.6);
        person(g, ['cyan', 'white', 'pink'][i % 3], hash(i, 8));
        g.pop();
      }
    });
    S.spot(
      'catering',
      food.lat,
      food.lon + 5,
      1.3,
      'Food, all weekend',
      'I planned the catering, for everybody, until it was over.',
    );

    // ---- The people who run it: the one tower with its lights on all the way up ----
    S.put(head.lat, head.lon, 180, 1, (g) => {
      for (const [y, w, h] of [
        [0, 1.3, 0.62],
        [0.62, 0.96, 0.62],
        [1.24, 0.62, 0.56],
      ]) {
        g.push()
          .at(0, y, 0)
          .mat('violet', 0.3)
          .box(w, h, w)
          .at(0, h - 0.2, 0)
          .mat('gold', 0.2, 0.95)
          .box(w + 0.03, 0.12, w + 0.03)
          .pop();
      }
      g.at(0, 1.8, 0).scale(1.5, 1, 1.5);
      flag(g, 0.6, 'gold');
    });
    S.spot(
      'hackathons-at-berkeley',
      head.lat,
      head.lon,
      2.4,
      'Hackathons @ Berkeley',
      'The student team that runs it. I am its logistics director for 2026, and its logistics lead for 2027.',
    );

    // ---- The docks ----
    S.put(dock.lat, dock.lon + 5, 180, 1, (g) => {
      for (const [x, z, n, c] of [
        [-1.3, -0.4, 2, 'violet'],
        [-1.3, 0.35, 1, 'gold'],
        [-0.3, -0.4, 1, 'cyan'],
        [-0.3, 0.35, 1, 'violet'],
      ])
        for (let y = 0; y < n; y++)
          g.push()
            .at(x, y * 0.4, z)
            .mat(y ? 'cyan' : c, 0)
            .box(0.9, 0.38, 0.6)
            .pop();
      for (const z of [-0.6, 0.6]) g.push().at(1.1, 0, z).mat('gold').box(0.17, 1.3, 0.17).pop();
      g.mat('gold', 0.3)
        .push()
        .at(1.1, 1.3, 0.2)
        .box(0.2, 0.2, 2.2)
        .at(0, 0.2, 1)
        .mat('red', 0.4, 0.95)
        .box(0.14, 0.14, 0.14)
        .pop();
    });
    S.spot(
      'my-part',
      dock.lat,
      dock.lon + 5,
      1.6,
      'My part',
      'If the food arrived and the buses showed up, my part went well.',
    );

    // ---- What is awake: traffic, buses, a ship over the roofs, sails ----
    const round = (speed) => (t) => {
      const a = t * speed * RAD,
        c = Math.cos(a),
        z = Math.sin(a);
      return compose(
        [0, 0, 0],
        [
          [c, 0, -z],
          [0, 1, 0],
          [z, 0, c],
        ],
      );
    };
    const lane = (lat, n, way, draw) => (g) => {
      for (let i = 0; i < n; i++) {
        const p = latLon(lat, (i * 360) / n + hash(i, lat) * 40);
        g.push()
          .frame(standing(p, way > 0 ? -90 : 90), mulS(p, H))
          .scale(k);
        draw(g, i);
        g.pop();
      }
    };
    ROADS.forEach((lat, i) =>
      S.mover(
        lane(
          lat,
          5,
          i % 2 ? 1 : -1,
          i ? car : (g, j) => bus(g.scale(0.72), j % 2 ? 'gold' : 'white'),
        ),
        round((i % 2 ? 1.5 : -1.3) / Math.cos(lat * RAD)),
      ),
    );
    S.mover(airship, S.circle(8, -46, 78, 1.5, 4.5, { bob: 0.06 }));
    for (const [la, lo, h] of [
      [36, 98, 60],
      [6, -66, 200],
      [58, -100, 120],
      [-25, 172, 10],
    ])
      if (S.ground(latLon(la, lo)).wet)
        S.mover(
          (g) => boat(g, 'white'),
          S.stand(
            la,
            lo,
            h,
            (t) => ({ lift: Math.sin(t + lo) * 0.015, turn: Math.sin(t * 0.12 + la) * 30 }),
            1.3,
          ),
        );
    // Woods on the hills, in clumps.
    S.scatter(
      {
        count: 380,
        seed: 9,
        where: (g, n) =>
          g.mat === 'forest' &&
          fbm(n, 2.6, 2, 6) > 0.02 &&
          !block(Math.asin(n[1]) / RAD, Math.atan2(n[0], n[2]) / RAD, o).cell.kind,
        size: [1.1, 1.7],
      },
      crown,
    );
  },
};

// Letters on a 3 by 5 grid: a digit is a row, its bits are the dots.
const FONT = {
  A: '25755',
  B: '65656',
  C: '74447',
  D: '65556',
  E: '74647',
  F: '74644',
  G: '74557',
  H: '55755',
  J: '11157',
  K: '55655',
  L: '44447',
  M: '57755',
  N: '65555',
  O: '75557',
  P: '75744',
  Q: '75571',
  R: '75655',
  S: '74717',
  T: '72222',
  U: '55557',
  V: '55552',
  W: '55775',
  X: '55255',
  Y: '55222',
  Z: '71247',
  I: '72227',
  1: '26227',
  2: '71747',
  3: '71717',
  4: '55711',
  7: '71111',
  '+': '02720',
  '/': '11244',
  '<': '12421',
  '>': '42124',
};
const SPARE = '1234+/<>7';

/** One block of the city: walls that lean in, cut corners, a clean roof and a bold letter. */
function key(m, w, d, h, q, z) {
  const wall = z > 0.93 && !q.letter ? 'gold' : z > 0.74 ? 'violet' : z > 0.4 ? 'steel' : 'slate',
    lift = { gold: -0.6, violet: -0.5, steel: -0.7, slate: 0.5 }[wall];
  const loop = (inset, y) => {
    const a = w / 2 - inset,
      b = d / 2 - inset,
      c = 0.22;
    return [
      [-a + c, y, b],
      [a - c, y, b],
      [a, y, b - c],
      [a, y, -b + c],
      [a - c, y, -b],
      [-a + c, y, -b],
      [-a, y, -b + c],
      [-a, y, b - c],
    ];
  };
  const L = [loop(0, 0), loop(0.06, h - 0.1), loop(0.2, h)];
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 8; i++)
      m.mat(wall, lift - 0.8 + j * 1.2).face([
        L[j][i],
        L[j][(i + 1) % 8],
        L[j + 1][(i + 1) % 8],
        L[j + 1][i],
      ]);
  m.mat(wall, lift).face(L[2]);
  // Downtown the blocks have lit doors; the rest of the city is asleep.
  if (q.down > 0.25 && z > 0.55)
    m.push()
      .at(0, 0.08, d / 2 - 0.02)
      .mat('gold', 0, 0.8)
      .box(w * 0.4, 0.15, 0.03)
      .pop();
  const glyph =
      FONT[
        q.letter || (wall !== 'gold' && z < 0.34 ? SPARE[Math.floor(z * 173) % SPARE.length] : '')
      ],
    u = 0.235;
  if (!glyph) return;
  // By day a letter is paint; after dark, downtown, it is a sign.
  m.mat(
    wall === 'steel' ? 'ink' : 'white',
    wall === 'steel' ? 0.4 : 0.6,
    q.letter && wall !== 'steel' ? 0.8 : 0,
  );
  [...glyph].forEach((row, j) => {
    for (let i = 0; i < 3; i++)
      if ((row >> (2 - i)) & 1) {
        let e = i;
        while (e < 2 && (row >> (1 - e)) & 1) e++;
        const x0 = (i - 1.5) * u,
          x1 = (e - 0.5) * u,
          z0 = (j - 2.5) * u,
          y = h + 0.02;
        m.face([
          [x0, y, z0 + u],
          [x1, y, z0 + u],
          [x1, y, z0],
          [x0, y, z0],
        ]);
        i = e;
      }
  });
}
const crown = (m, q) =>
  m.mat('forest', q > 0.5 ? 0.3 : -0.2).lathe(
    [
      [0.26, 0],
      [0.32, 0.2],
      [0.18, 0.42],
      [0, 0.48],
    ],
    6,
  );
const car = (m, i) => {
  m.mat(['white', 'violet', 'cyan'][i % 3], 0)
    .box(0.34, 0.2, 0.7)
    .push()
    .at(0, 0.2, -0.04)
    .mat('ink', 0.6)
    .box(0.28, 0.13, 0.36)
    .pop();
  m.push()
    .at(0, 0.05, 0.36)
    .mat('gold', 1, 0.95)
    .box(0.3, 0.1, 0.03)
    .pop()
    .push()
    .at(0, 0.05, -0.36)
    .mat('red', 0, 0.95)
    .box(0.3, 0.1, 0.03)
    .pop();
};
const airship = (m) => {
  m.push()
    .turn('x', 90)
    .mat('violet', 0.5)
    .lathe(
      [
        [0, -1.1],
        [0.26, -0.9],
        [0.46, -0.3],
        [0.46, 0.25],
        [0.26, 0.85],
        [0, 1.1],
      ],
      8,
    )
    .pop();
  m.push().at(0, -0.62, 0.1).mat('gold', 0, 0.95).box(0.26, 0.2, 0.6).pop();
  for (let i = 0; i < 4; i++)
    m.push()
      .turn('z', i * 90)
      .at(0, 0.14, -0.84)
      .turn('y', 90)
      .mat('white')
      .slab(
        [
          [-0.02, 0],
          [0.32, 0],
          [0.32, 0.36],
          [0.12, 0.36],
        ],
        0.08,
      )
      .pop();
};
/** A tower, with one lit side or none. */
function slim(m, w, h, d, mat, lit) {
  m.mat(mat, { steel: -0.7, violet: -0.3, slate: 0.3 }[mat]).box(w, h, d);
  if (lit)
    for (let y = 0.24; y < h - 0.2; y += 0.34)
      for (const s of [0, 180])
        m.push()
          .turn('y', s)
          .at(0, y, d / 2)
          .mat('gold', 0, 0.8)
          .box(w * 0.66, 0.14, 0.03)
          .pop();
}
