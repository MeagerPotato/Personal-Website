// Home: the Bay, folded into a ball. Everything standing on it is something in Allen's life.
import { sprite, wall, windows, gable, pine, bush, oak, person, flag, lamp, cloud, bend, bayer } from '../kit.mjs';
import { ship } from '../ship.mjs';
import { globe, fbm, noise } from '../globe.mjs';

const R = 84;

const ball = globe(R, (sx, sy, x, y) => {
  const n = fbm(sx * 3.1 + 7.3, sy * 3.1 + 2.9, 11, 4), m = fbm(sx * 7 + 1, sy * 7, 5, 3);
  const land = n + 0.10 * Math.sin(sx * 4 + 1) - 0.02;
  const i = Math.round(x), j = Math.round(y);
  if (land < 0.485) {
    const deep = 0.485 - land;
    if (deep < 0.012) return 'cyan4';
    if (deep < 0.03) return 'cyan3';
    if (deep < 0.055) return (i + j) % 2 ? 'cyan2' : 'cyan3';
    // Little waves.
    if (((j * 5 + (i >> 1)) % 13 === 0) && noise(i / 6, j / 3, 9) > 0.62) return 'cyan3';
    return deep > 0.11 ? 'blue2' : 'cyan2';
  }
  const high = land - 0.485;
  if (high < 0.016) return 'gold3';
  if (high < 0.024) return 'gold2';
  if (high > 0.17) return m > 0.55 ? 'olive3' : 'olive2';
  if (m > 0.56) return (i * 3 + j * 5) % 7 < 2 ? 'green1' : 'green2';
  if (m < 0.40) return (j + (i >> 2)) % 3 === 0 ? 'olive3' : 'green3';
  return (i * 7 + j * 11) % 29 === 0 ? 'green3' : 'green2';
}, { bumps: (a) => Math.max(0, Math.sin(a * 3 + 0.6)) * 2.2 + Math.max(0, Math.sin(a * 7 + 2)) * 1.4 });

// ---- standing on it ----
const campanile = sprite(23, 74, (p) => {
  const x = 5, w = 13;
  wall(p, x, 26, w, 46, 'ink', { base: 5, side: 4 });
  for (const i of [3, 6, 9]) p.fill(p.rect(x + i, 30, 1, 38), i === 9 ? 'ink3' : 'ink4');
  p.fill(p.rect(x - 1, 70, w + 2, 3), 'ink4').fill(p.rect(x - 1, 70, w + 2, 1), 'ink6');
  // Clocks.
  p.fill(p.disc(x + 5.5, 33.5, 3.4), 'ink7').fill(p.rect(x + 5, 31, 1, 3), 'ink1').fill(p.rect(x + 5, 33, 3, 1), 'ink1');
  p.rim(p.disc(x + 5.5, 33.5, 3.4), 'tblr', 'gold2');
  // The belfry and its arches.
  p.fill(p.rect(x - 1, 24, w + 2, 2), 'ink6').fill(p.rect(x + w - 3, 24, 4, 2), 'ink4');
  wall(p, x, 13, w, 11, 'ink', { base: 5, side: 4 });
  for (const i of [2, 5, 8]) p.fill(p.rect(x + i, 16, 2, 8), i === 5 ? 'gold3' : 'ink1').fill(p.rect(x + i, 15, 2, 1), 'ink3');
  p.fill(p.rect(x - 1, 12, w + 2, 1), 'ink6');
  // Four finials and the spire.
  for (const i of [0, w - 1]) p.fill(p.rect(x + i, 8, 1, 4), 'ink6');
  const sp = p.poly([x + w / 2, 1], [x + w - 1, 12], [x + 1, 12]);
  p.fill(sp, 'ink5').fill(sp.and(p.rect(x + 7, 0, 9, 13)), 'ink3').rim(sp, 'l', 'ink6');
  p.fill(p.rect(x + 6, 0, 1, 3), 'gold3');
});

const golden = bend(sprite(118, 46, (p) => {
  const deck = 33;
  const red = (m, k = 2) => p.fill(m, 'red' + k);
  // Main cable: down from each tower, sagging between them.
  const cable = (x) => (x < 26 ? 8 + ((26 - x) / 26) * 24 : x > 91 ? 8 + ((x - 91) / 26) * 24 : 8 + (1 - ((x - 58.5) / 32.5) ** 2) * 20);
  for (let x = 1; x < 117; x++) {
    const y = Math.round(cable(x));
    if (x % 4 === 0) p.fill(p.rect(x, y, 1, deck - y), 'red1');
    p.px(x, y, 'red3'); p.px(x, y + 1, 'red2');
  }
  for (const tx of [23, 88]) {
    for (const k of [0, 5]) { red(p.rect(tx + k, 3, 2, 42)); p.fill(p.rect(tx + k, 3, 1, 42), 'red3'); }
    for (const y of [5, 12, 20, 28]) red(p.rect(tx, y, 7, 2), 1), p.fill(p.rect(tx, y, 7, 1), 'red3');
    p.fill(p.rect(tx - 1, 42, 9, 4), 'ink4').fill(p.rect(tx - 1, 42, 9, 1), 'ink6');
  }
  p.fill(p.rect(0, deck, 118, 3), 'red2').fill(p.rect(0, deck, 118, 1), 'red3').fill(p.rect(0, deck + 3, 118, 1), 'red1');
  for (let x = 0; x < 118; x += 5) p.fill(p.line(x, deck + 4, x + 2, deck + 5), 'red1');
  for (const [x, c] of [[12, 'gold3'], [40, 'ink7'], [61, 'cyan2'], [74, 'gold3'], [104, 'ink7']]) p.fill(p.rect(x, deck - 2, 4, 2), c).fill(p.rect(x + 1, deck - 3, 2, 1), 'ink2');
}), R, { sink: 4 });

const lady = (ramp, trim, k = 0) => sprite(21, 36, (p) => {
  wall(p, 3, 15, 15, 20, ramp, { base: 2, side: 4 });
  gable(p, 3, 15, 15, 11, ramp, { base: 1 });
  p.fill(p.poly([6, 15], [10.5, 8], [15, 15]), ramp + '3');
  p.fill(p.disc(10.5, 12, 1.8), 'ink1');
  // Bay window.
  p.fill(p.rect(4, 18, 8, 8), trim).fill(p.rect(5, 19, 2, 6), k ? 'gold3' : 'ink2').fill(p.rect(9, 19, 2, 6), 'ink2').fill(p.rect(4, 26, 8, 1), ramp + '1');
  p.fill(p.rect(13, 27, 4, 8), 'brown1').fill(p.rect(13, 27, 1, 8), 'brown2').px(16, 31, 'gold3');
  p.fill(p.rect(5, 28, 6, 4), trim).fill(p.rect(6, 29, 4, 3), 'ink2');
  p.fill(p.rect(3, 34, 15, 1), 'ink4').fill(p.rect(3, 15, 15, 1), trim);
  p.fill(p.rect(13, 3, 2, 5), 'brown1');
});

const horse = sprite(46, 44, (p) => {
  const w = { lo: 1, hi: 3, dither: 0.4 };
  // Wheels and cart.
  p.fill(p.rect(5, 35, 32, 3), 'brown1').fill(p.rect(5, 35, 32, 1), 'brown2');
  for (const x of [10, 32]) {
    p.shade(p.disc(x, 38, 4.6), 'brown', { form: 'ball', lo: 1, hi: 3 }).fill(p.disc(x, 38, 1.4), 'gold3');
  }
  for (const x of [9, 14, 27, 32]) wall(p, x, 24, 4, 11, 'brown', { base: 2, side: 1, top: false });
  const body = p.rrect(7, 14, 29, 13, 5);
  p.shade(body, 'brown', { form: 'tubeX', ...w });
  const neck = p.poly([27, 17], [31, 5], [37, 3], [38, 9], [36, 20]);
  p.shade(neck, 'brown', { form: 'tubeY', ...w });
  const head = p.poly([31, 3], [36, 1], [44, 9], [43, 13], [39, 13], [33, 10]);
  p.shade(head, 'brown', { form: 'dome', depth: 3, ...w });
  // Planks, a hatch, somebody in it.
  for (let x = 11; x < 34; x += 5) p.fill(p.rect(x, 15, 1, 11), 'brown1');
  p.fill(p.rect(17, 17, 7, 6), 'ink0').fill(p.rect(17, 17, 7, 1), 'brown3').px(19, 19, 'paper').px(22, 19, 'paper');
  p.fill(p.stroke([[30, 3], [27, 8], [26, 15]], 3), 'gold2').fill(p.stroke([[7, 16], [3, 20], [4, 28]], 3), 'gold2');
  p.px(37, 6, 'ink0').px(38, 6, 'ink0').px(35, 0, 'brown2').px(34, 1, 'brown2');
});

const radar = sprite(34, 40, (p) => {
  wall(p, 9, 29, 15, 10, 'ink', { base: 4, side: 4 });
  windows(p, 11, 32, 2, 1, { w: 3, h: 3, on: 'green3', lit: (i) => i === 0 });
  p.fill(p.poly([14, 29], [19, 29], [18, 19], [15, 19]), 'ink3');
  const dish = p.poly([4, 3], [8, 1], [27, 18], [25, 23], [16, 24], [8, 17]);
  p.shade(dish, 'ink', { form: (x, y, b) => 0.95 - ((x - b.x0) / b.w) * 0.45 - ((y - b.y0) / b.h) * 0.5, lo: 3, hi: 7, dither: 0.6 });
  p.fill(p.stroke([[5, 3], [16, 9], [26, 19]], 2.4), 'ink6');
  p.fill(p.line(14, 14, 24, 5), 'ink3').fill(p.disc(25, 5, 2), 'red2').px(24, 4, 'red3');
});

const flyLab = sprite(46, 40, (p) => {
  wall(p, 3, 23, 39, 16, 'ink', { base: 6, side: 9 });
  p.fill(p.rect(2, 21, 41, 2), 'green2').fill(p.rect(2, 21, 41, 1), 'green3');
  windows(p, 6, 26, 5, 2, { w: 4, h: 3, gx: 2, gy: 2, off: 'cyan1', on: 'gold3', lit: (i, j) => (i + j * 2) % 3 === 0 });
  p.fill(p.rect(35, 30, 5, 9), 'ink2').fill(p.rect(36, 31, 3, 8), 'cyan2');
  // The fly on the roof, much too big.
  for (const s of [-1, 1]) {
    const wing = p.poly([21, 12], [21 + s * 5, 3], [21 + s * 15, 1], [21 + s * 17, 6], [21 + s * 9, 13]);
    p.fill(wing, 'cyan4').tex(wing, (x, y) => ((x + y * 2) % 5 === 0 ? 'cyan3' : null)).rim(wing, 'b', 'cyan2');
    p.fill(p.line(21 + s * 4, 16, 21 + s * 9, 20), 'ink1').fill(p.line(21 + s * 5, 14, 21 + s * 11, 17), 'ink1');
  }
  p.shade(p.disc(21, 14, 5, 7), 'brown', { form: 'ball', lo: 1, hi: 3 });
  for (const y of [13, 16, 19]) p.fill(p.rect(17, y, 9, 1).and(p.disc(21, 14, 5, 7)), 'brown0');
  p.shade(p.disc(18, 6, 3.4), 'red', { form: 'ball', lo: 1, hi: 4 }).shade(p.disc(24, 6, 3.4), 'red', { form: 'ball', lo: 1, hi: 4 });
});

const hangar = sprite(44, 27, (p) => {
  const m = p.disc(21, 25, 18, 22).and(p.rect(0, 0, 44, 26));
  p.shade(m, 'orange', { form: (x, y, b) => 1.02 - ((x - b.x0) / b.w) * 0.85, lo: 1, hi: 3, dither: 0.5 });
  for (let x = 6; x < 38; x += 4) p.tex(m, (i, j) => (i === x ? 'orange1' : null));
  const d = p.disc(21, 26, 13, 16).and(p.rect(0, 0, 44, 26));
  p.fill(d, 'ink1').rim(d, 'lt', 'orange4');
  // A plane, nose out.
  p.fill(p.rect(9, 19, 25, 2), 'ink6').fill(p.rect(9, 20, 25, 1), 'ink4');
  p.shade(p.disc(21, 19, 3.6), 'ink', { form: 'ball', lo: 4, hi: 7 }).fill(p.rect(20, 11, 2, 5), 'red2').fill(p.disc(21, 19, 1), 'red2');
});

const aid = sprite(30, 22, (p) => {
  const m = p.poly([15, 2], [27, 21], [2, 21]);
  p.fill(m, 'ink7').fill(m.and(p.poly([15, 1], [28, 22], [15, 22])), 'ink5');
  p.fill(p.poly([15, 9], [19, 21], [11, 21]), 'ink2');
  p.fill(p.rect(20, 14, 5, 1).or(p.rect(22, 12, 1, 5)), 'green2');
  p.fill(p.rect(5, 15, 5, 1).or(p.rect(7, 13, 1, 5)), 'green2');
  p.fill(p.rect(14, 0, 1, 3), 'ink4');
});

const boat = (sail) => sprite(20, 24, (p) => {
  p.fill(p.rect(9, 1, 1, 17), 'brown1');
  const a = p.poly([11, 2], [18, 16], [11, 16]), b = p.poly([8, 4], [8, 16], [2, 16]);
  p.fill(a, 'ink7').rim(a, 'r', 'ink5').fill(b, sail);
  const h = p.poly([1, 18], [19, 18], [15, 22], [5, 22]);
  p.fill(h, 'red2').fill(h.and(p.rect(0, 18, 20, 1)), 'ink7').rim(h, 'b', 'red1');
});

const cable = sprite(28, 20, (p) => {
  p.fill(p.rect(3, 2, 22, 2), 'gold3').fill(p.rect(2, 4, 24, 1), 'gold2');
  wall(p, 4, 5, 20, 10, 'red', { base: 2, side: 4, top: false });
  windows(p, 6, 6, 4, 1, { w: 3, h: 4, gx: 1, on: 'gold4', off: 'gold4' });
  p.fill(p.rect(4, 11, 20, 1), 'gold3').fill(p.rect(1, 15, 26, 2), 'brown1');
  for (const x of [7, 20]) p.fill(p.disc(x + 0.5, 17, 1.8), 'ink2');
});

const bear = sprite(34, 24, (p) => p.art(2, 2, [
  '.........bbbb.................',
  '.......bbccccbbb....bb..bb....',
  '.....bbcccccccccbb.bbbbbbbb...',
  '....bccccccccccccbbbccccccbb..',
  '...bcccccccccccccccccccccccb..',
  '..bcccccccccccccccccccc0cccbdd',
  '.bbccccccccccccccccccccccccddx',
  '.bbccccccccccccccccccccccccddd',
  'bbbcccccccccccccccccccccccddd.',
  'bbbccccccccccccccccccccbbb....',
  'bbbbcccccccccccccccccbbb......',
  '.bbbbccccccccccccccccbb.......',
  '.bbbbbbccccbbbbccccccbb.......',
  '.bbbbbbb.......bbccccbb.......',
  '.bbb.abbb......bbcc.abbb......',
  '.bbb..abb......bbcc..abb......',
  '.bbb..abb......bbcc..abb......',
  '.bbbb.abbb.....bbccc.abbb.....',
], { b: 'brown1', c: 'brown2', d: 'brown3', a: 'brown0', 0: 'ink0', x: 'ink0' }));

const plane = sprite(36, 22, (p) => {
  const f = p.poly([3, 9], [26, 7], [33, 11], [26, 14], [6, 12]);
  p.shade(f, 'ink', { form: 'tubeX', lo: 4, hi: 7 });
  p.fill(p.poly([3, 10], [2, 2], [6, 2], [10, 9]), 'orange2').fill(p.poly([14, 11], [23, 11], [17, 19], [11, 19]), 'orange2').fill(p.poly([14, 11], [23, 11], [22, 12], [14, 12]), 'orange3');
  p.fill(p.rrect(20, 6, 6, 3, 1), 'cyan2').fill(p.rect(33, 5, 1, 13), 'ink4');
});

const gull = sprite(13, 8, (p) => p.art(1, 1, ['##.....##', '.###.###.', '...###...', '....#+...'], { '#': 'ink7', '+': 'gold3' }));

export const pad = sprite(40, 17, (p) => {
  p.fill(p.poly([3, 16], [8, 7], [32, 7], [37, 16]), 'ink3').fill(p.poly([26, 7], [32, 7], [37, 16], [28, 16]), 'ink2');
  p.fill(p.rect(5, 4, 30, 4), 'ink5').fill(p.rect(5, 4, 30, 1), 'ink7');
  for (let x = 6; x < 34; x += 6) p.fill(p.poly([x, 8], [x + 3, 8], [x + 1, 5], [x - 2, 5]).and(p.rect(5, 5, 30, 3)), 'gold3');
  for (const x of [6, 32]) p.fill(p.rect(x, 1, 2, 3), 'red2').px(x, 1, 'red4');
});

const P = person;
export default {
  id: 'home', R, ball,
  props: [
    // Behind, on the far side of the hill.
    { s: pine(30), a: -28, z: -1, y: -3 }, { s: pine(24), a: -22, z: -1, y: -2 }, { s: pine(34), a: -34, z: -1, y: -3 },
    { s: oak(9, 6), a: 27, z: -1, y: -2 }, { s: pine(28), a: 95, z: -1, y: -3 }, { s: pine(22), a: 101, z: -1, y: -3 },
    { s: pine(26), a: 203, z: -1, y: -3 }, { s: pine(32), a: 210, z: -1, y: -3 }, { s: oak(8, 5), a: 188, z: -1, y: -2 }, { s: oak(10, 5), a: 157, z: -1, y: -2 },
    { s: golden, a: 268, py: golden.py, y: 0, z: -1, tip: ['Golden Gate', 'Home is Berkeley, across the bay.'] },
    // On top.
    { s: ship, a: 0, y: 13, only: 'preview' }, { s: pad, a: 0, y: -2, id: 'pad' },
    { s: campanile, a: 21, y: -3, tip: ['Berkeley', 'Aerospace engineering, class of 2030.'] },
    { s: bear, a: 35, y: -2 },
    { s: flyLab, a: 58, y: -4, tip: ['Fisher Lab', 'Student lab assistant: fly stocks, 3D printing and rigs for research on the fruit fly compass.'] },
    { s: oak(7, 5), a: 76, y: -2 }, { s: P({ shirt: 'ink7', hair: 'ink1' }), a: 81, y: -2 },
    { s: hangar, a: 113, y: -3, tip: ['Cal Aero SAE', 'Avionics: a motor test jig, and an ESP32 telemetry and black-box system.'] },
    { s: flag(22, 'gold'), a: 128, y: -2 },
    { s: radar, a: 141, y: -3, tip: ['Raytheon', 'Systems engineering intern, summer 2025.'] },
    { s: horse, a: 170, y: -3, tip: ['Troy High School', 'Four years of rockets, robots and CyberPatriot.'] },
    { s: aid, a: 195, y: -2, tip: ['Troy Preparedness Club', 'Founder: about 150 students certified, 300+ families reached.'] }, { s: P({ shirt: 'green2', arms: 'wave' }), a: 206, y: -2 },
    { s: boat('red3'), a: 228, y: -4, bob: 1 }, { s: boat('gold3'), a: 302, y: -4, bob: 1 },
    { s: lady('pink', 'ink7', 1), a: 322, y: -3 }, { s: lady('cyan', 'ink7'), a: 333.5, y: -3 }, { s: lady('violet', 'ink7', 1), a: 345, y: -3 },
    { s: cable, a: 312, y: -3 },
  ],
  orbit: [
    { s: cloud(34, 13), a: 48, r: R + 62, v: 1.2 }, { s: cloud(24, 10), a: 285, r: R + 56, v: 0.8 }, { s: cloud(28, 11), a: 160, r: R + 50, v: 1 },
    { s: plane, a: 88, r: R + 44, v: 9 }, { s: gull, a: 240, r: R + 34, v: 5 }, { s: gull, a: 246, r: R + 40, v: 5 },
  ],
};
