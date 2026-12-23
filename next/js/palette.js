// One set of colours for everything on the canvas. A material is one colour; its eight tones are
// made here, and every one of them sinks into the colour of the space it is in. That is what ties
// a planet to what is behind it.

/** The space round each system: its deep colour, then the paint from dark to bright. */
export const SPACES = {
  home: ['#0b0d24', '#101434', '#171c49', '#212a66', '#2f3f8c', '#4a5fb8', '#7f93dd', '#c3cdf7'],
  software: [
    '#080f26',
    '#0b1838',
    '#0f2450',
    '#14356f',
    '#1c4f95',
    '#3179c0',
    '#66aee2',
    '#b9e3f8',
  ],
  hardware: [
    '#160b1c',
    '#251026',
    '#3a152f',
    '#571d35',
    '#7f2b38',
    '#b1483c',
    '#e08150',
    '#f8cb93',
  ],
  hackathons: [
    '#110a26',
    '#1b103a',
    '#2a1753',
    '#3f2175',
    '#5c3099',
    '#874ebf',
    '#b987e2',
    '#e8c8f8',
  ],
  research: [
    '#07131f',
    '#0a1f2b',
    '#0e2f3a',
    '#13454a',
    '#1b655d',
    '#339078',
    '#6fc49c',
    '#c4eec9',
  ],
};
export const SPACE_NAMES = Object.keys(SPACES);

export const MATERIALS = {
  // Ground
  deep: '#1f4fa0',
  sea: '#2c73bd',
  shoal: '#3fb0bd',
  foam: '#bfeee6',
  sand: '#dfb878',
  grass: '#5fae62',
  meadow: '#8fbf5a',
  forest: '#2f7d5b',
  moss: '#7f9448',
  rock: '#7d7f9a',
  slate: '#565b7d',
  snow: '#dde6f6',
  ice: '#a5cfe8',
  clay: '#c56a42',
  rust: '#9c4232',
  dune: '#dc9650',
  ash: '#4a4360',
  lava: '#f2703a',
  // Things
  steel: '#93a1c0',
  iron: '#4e5878',
  white: '#eef0f6',
  stone: '#c9c3b8',
  wood: '#9c6240',
  bark: '#66413a',
  brick: '#b0523f',
  red: '#df4e42',
  orange: '#ee8a3c',
  gold: '#efbd52',
  green: '#46a878',
  cyan: '#46bccf',
  blue: '#3f74dc',
  violet: '#8765da',
  pink: '#e2709f',
  ink: '#262a4a',
  cloud: '#d9def2',
  skin: '#d99a72',
};
export const MATERIAL_NAMES = Object.keys(MATERIALS);
/** Rows of the colour table: the materials, then the five spaces. */
export const M = Object.fromEntries(
  [...MATERIAL_NAMES, ...SPACE_NAMES.map((n) => 'space_' + n)].map((n, i) => [n, i]),
);
export const ROWS = MATERIAL_NAMES.length + SPACE_NAMES.length;
export const TONES = 8;

const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gam = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
export const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
/** sRGB hex to OKLab: mixing there keeps a colour's hue while it darkens. */
export function lab(h) {
  const [r, g, b] = (typeof h === 'string' ? rgb(h) : h).map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
export function unlab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3,
    m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3,
    s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => Math.max(0, Math.min(1, gam(Math.max(0, v)))));
}
const mixLab = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// The light: warm on most things, but on blue it would only turn it grey.
const WARM = lab('#fff0cf'),
  COOL = lab('#d3f3ff');
const INTO = [0.1, 0.22, 0.4, 0.62, 0.84, 1];
const mats = MATERIAL_NAMES.map((n) => lab(MATERIALS[n]));
const spaces = SPACE_NAMES.map((n) => SPACES[n].map(lab));

/** The whole table as RGBA bytes. `where` gives how much of each space the camera is in. */
export function table(where, out = new Uint8Array(ROWS * TONES * 4)) {
  let deep = [0, 0, 0],
    mid = [0, 0, 0],
    sum = 0;
  SPACE_NAMES.forEach((n, i) => {
    const w = where[n] || 0;
    sum += w;
    deep = deep.map((v, k) => v + spaces[i][1][k] * w);
    mid = mid.map((v, k) => v + spaces[i][3][k] * w);
  });
  deep = deep.map((v) => v / sum);
  mid = mid.map((v) => v / sum);
  const put = (row, tone, c) => {
    const o = (row * TONES + tone) * 4,
      v = unlab(c);
    out[o] = v[0] * 255;
    out[o + 1] = v[1] * 255;
    out[o + 2] = v[2] * 255;
    out[o + 3] = 255;
  };
  mats.forEach((c, row) => {
    for (let t = 0; t < TONES; t++) {
      if (t < 6) put(row, t, mixLab(t < 2 ? deep : mixLab(deep, mid, (t - 1) * 0.25), c, INTO[t]));
      else put(row, t, mixLab(c, c[2] < -0.075 ? COOL : WARM, t === 6 ? 0.3 : 0.6));
    }
  });
  spaces.forEach((s, i) => s.forEach((c, t) => put(mats.length + i, t, c)));
  return out;
}
