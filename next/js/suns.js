// The four suns. Each is a boiling ball (SUN_FS, by `kind`) with fire standing off it, and one thing
// going round it that says what its system is about. Models are made for a sun of radius 1, and stay
// within REACH of its middle, so that no planet flies through them.
import { M } from './palette.js';
import { Mesh } from './mesh.js';
import { rng } from './noise.js';
import { RAD, compose, spin, cross } from './math.js';

export const REACH = 1.42;

/** Loops of fire with both feet in the sun, a few to a bundle. */
const loops = (mat, n, seed) => (m) => {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const size = 0.1 + r() * 0.1;
    m.push()
      .turn('y', (i / n) * 360 + r() * 40)
      .turn('x', 28 + r() * 124)
      .at(0, 0.985, 0)
      .turn('y', r() * 180);
    for (let j = 0; j < 3; j++)
      m.push()
        .at(0, 0, (j - 1) * 0.035)
        .turn('x', 90 + (j - 1) * 13)
        .scale(1, 1, 1 + r() * 0.6)
        .mat(mat, 0, 0.95)
        .ring(size * (1 - j * 0.24), 0.0085, 16)
        .pop();
    m.pop();
  }
};
/** Something every so often along a ring lying flat. */
const along = (m, n, r, fn) => {
  for (let i = 0; i < n; i++) {
    m.push()
      .turn('y', (i * 360) / n)
      .at(0, 0, r);
    fn(i);
    m.pop();
  }
};

/** Bits: a belt of blocks, some of them lit, like a tape going by. */
const bits = (n, r, size, seed) => (m) => {
  const rand = rng(seed);
  along(m, n, r, () => {
    const k = rand();
    if (k < 0.24) return;
    m.mat(...(k < 0.48 ? ['white', 0, 0.95] : k < 0.74 ? ['cyan', 0, 0.95] : ['blue', 0.6]));
    m.at(0, -size / 2, 0).box(size, size * (k > 0.86 ? 2 : 1), size);
  });
};
/** A gear lying flat, `teeth` round it, open in the middle or on spokes. */
const gear = (r, teeth, deep, high, mat, spokes) => (m) => {
  const n = teeth * 2;
  const P = (i, R, y) => [
    Math.sin((i * 2 * Math.PI) / n) * R,
    y,
    Math.cos((i * 2 * Math.PI) / n) * R,
  ];
  const inn = r - deep * 1.6;
  for (let i = 0; i < n; i++) {
    const R = i % 2 ? r : r + deep,
      y = high / 2;
    m.mat(mat, 0.4).face([P(i, inn, y), P(i, R, y), P(i + 1, R, y), P(i + 1, inn, y)]);
    m.face([P(i, inn, -y), P(i + 1, inn, -y), P(i + 1, R, -y), P(i, R, -y)]);
    m.mat(mat, -0.8).face([P(i, R, -y), P(i + 1, R, -y), P(i + 1, R, y), P(i, R, y)]);
    m.face([P(i + 1, inn, -y), P(i, inn, -y), P(i, inn, y), P(i + 1, inn, y)]);
    const side = [P(i, r, -y), P(i, r + deep, -y), P(i, r + deep, y), P(i, r, y)];
    m.face(i % 2 ? side : side.reverse());
  }
  for (let i = 0; i < spokes; i++)
    m.push()
      .turn('y', (i * 360) / spokes)
      .mat(mat, -0.2)
      .at(0, -high * 0.3, inn / 2)
      .box(deep * 1.1, high * 0.6, inn)
      .pop();
};
/** A comet: a head, and a tail bent along the way it came. */
const comet = (r, mat, size) => (m) => {
  m.push().at(0, 0, r).mat('white', 0, 0.95).ball(size, 7).pop();
  const n = 12,
    P = (i, q) => {
      const a = -(i / n) * 0.95,
        w = size * 0.85 * (1 - i / n) ** 1.3;
      const R = r + Math.cos(q) * w;
      return [Math.sin(a) * R, Math.sin(q) * w, Math.cos(a) * R];
    };
  m.mat(mat, 0, 0.95);
  for (let i = 0; i < n; i++)
    for (let j = 0; j < 4; j++) {
      const u = (j * Math.PI) / 2,
        w = u + Math.PI / 2;
      m.face([P(i, u), P(i, w), P(i + 1, w), P(i + 1, u)]);
    }
};
const confetti = (m) => {
  const r = rng(12),
    mats = ['pink', 'gold', 'cyan', 'white', 'violet'];
  for (let i = 0; i < 90; i++)
    m.push()
      .turn('y', r() * 360)
      .turn('x', 90 + (r() - 0.5) * 34)
      .at(0, 1.16 + r() * 0.2, 0)
      .turn('x', r() * 180)
      .turn('z', r() * 180)
      .mat(mats[i % 5], 0, i % 3 ? 0.95 : 0)
      .box(0.03, 0.012, 0.045)
      .pop();
};
/** One ring of an armillary sphere, marked off in degrees. */
const hoop = (r, mat, marks) => (m) => {
  m.mat(mat, 0.4).ring(r, 0.016, 64, 4, 1.7);
  along(m, marks, r, (i) =>
    m
      .mat(i % 3 ? mat : 'white', 0.8)
      .at(0, -0.035, 0)
      .box(0.012, 0.07, i % 3 ? 0.04 : 0.055),
  );
};
/** A probe on the outermost ring, taking readings. */
const probe = (r) => (m) => {
  m.at(0, 0, r).mat('white', 0.4).at(0, -0.04, 0).box(0.07, 0.08, 0.07);
  for (const s of [-1, 1])
    m.push()
      .at(s * 0.1, 0.03, 0)
      .mat('blue', 0.6)
      .box(0.11, 0.012, 0.07)
      .pop();
  m.at(0, 0.08, 0)
    .mat('steel')
    .cyl(0.006, 0.05, 4)
    .at(0, 0.05, 0)
    .mat('gold', 0, 0.95)
    .ball(0.014, 5);
};

// lean: which way its plane tips, [towards us, to the side] in degrees. turn: degrees a second.
const SUNS = {
  software: {
    fire: loops('cyan', 7, 3),
    parts: [
      { make: bits(84, 1.3, 0.05, 5), lean: [16, -14], turn: 4 },
      { make: bits(60, 1.19, 0.034, 9), lean: [16, -14], turn: -6 },
    ],
  },
  hardware: {
    fire: loops('gold', 7, 8),
    parts: [
      { make: gear(1.24, 40, 0.055, 0.075, 'steel', 0), lean: [15, 12], turn: 2.4 },
      // Its teeth run in the big one's: a quarter of them, so four times as fast, the other way.
      {
        make: gear(0.13, 5, 0.045, 0.06, 'gold', 0),
        lean: [15, 12],
        turn: -19.2,
        at: [1.1, 0.12, 0],
      },
    ],
  },
  hackathons: {
    fire: loops('pink', 9, 21),
    parts: [
      { make: confetti, lean: [18, 10], turn: 3 },
      { make: comet(1.27, 'gold', 0.045), lean: [38, -30], turn: 21 },
      { make: comet(1.33, 'cyan', 0.036), lean: [-24, 42], turn: 27, from: 140 },
      { make: comet(1.21, 'pink', 0.04), lean: [8, -62], turn: 24, from: 250 },
    ],
  },
  research: {
    fire: loops('foam', 6, 30),
    parts: [
      { make: hoop(1.18, 'gold', 36), lean: [78, 10], turn: 2.5 },
      { make: hoop(1.25, 'steel', 36), lean: [18, 24], turn: -3.5 },
      { make: hoop(1.32, 'foam', 36), lean: [-30, -48], turn: 3 },
      { make: probe(1.32), lean: [-30, -48], turn: 9 },
    ],
  },
};
const KINDS = Object.keys(SUNS);

export class Sun {
  /** `b`: its line in BODIES. */
  constructor(r, b) {
    this.b = b;
    this.kind = KINDS.indexOf(b.id);
    const upload = (make) => {
      const m = new Mesh();
      make(m);
      return r.upload(m.pack());
    };
    this.fire = upload(SUNS[b.id].fire);
    this.parts = SUNS[b.id].parts.map((p) => {
      // The plane it turns in: flat, tipped by `lean`.
      const m = new Mesh().turn('z', p.lean[1]).turn('x', p.lean[0]).m;
      return { ...p, mesh: upload(p.make), plane: m.slice(0, 3) };
    });
  }
  /** At p, k times its size, e.g. smaller while its system opens. `px`: how big its half is on the screen. */
  draw(r, t, p, k, px) {
    const { b } = this,
      R = b.R * k,
      a = t * 1.6 * RAD,
      ball = [
        [Math.cos(a), 0, -Math.sin(a)],
        [0, 1, 0],
        [Math.sin(a), 0, Math.cos(a)],
      ];
    r.sun(compose(p, ball, k), b.R, M[b.row], M[b.core], this.kind, px > 120 ? 0 : 1);
    if (px < 12) return;
    const base = { sun: p, air: 0, lift: 1.4, noShadow: true };
    r.model({ ...base, mesh: this.fire, m: compose(p, ball, R * (1 + 0.012 * Math.sin(t * 0.7))) });
    for (const o of this.parts) {
      const [x, y, z] = o.plane,
        c = (t * o.turn + (o.from || 0)) * RAD,
        at = o.at || [0, 0, 0];
      r.model({
        ...base,
        mesh: o.mesh,
        m: compose(
          p.map((v, i) => v + (x[i] * at[0] + y[i] * at[1] + z[i] * at[2]) * R),
          [spin(x, y, c), y, cross(spin(x, y, c), y)],
          R,
        ),
      });
    }
  }
}
