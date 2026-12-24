// The LinkedIn relay: a square blue probe in the middle of the people it knows, passing word along.
import { blink, crate, mark, turned } from './resume.js';

const people = [
  [1.08, 0.5, 0.35],
  [0.5, -0.62, 1.05],
  [-0.72, 0.72, 0.8],
  [-1.15, -0.3, -0.35],
  [0.1, 0.98, -0.85],
  [0.7, -0.55, -0.95],
];
const known = [
  [0, 1],
  [2, 3],
  [4, 5],
  [0, 4],
  [2, 4],
  [3, 5],
]; // who also knows whom

export default {
  id: 'linkedin',
  station: true,
  R: 1.5,
  size: 1,
  space: 'home',
  tilt: 15,
  day: 52,
  precess: 66,
  turned: -20,
  air: 0,
  build(S) {
    const m = S.mesh;
    // ---- The probe: a cube with its corners taken off ----
    const w = 0.36,
      c = 0.08,
      oct = [
        [-w + c, -w],
        [w - c, -w],
        [w, -w + c],
        [w, w - c],
        [w - c, w],
        [-w + c, w],
        [-w, w - c],
        [-w, -w + c],
      ];
    m.mat('blue', -0.2).slab(oct, 0.72);
    m.push().turn('y', 90).mat('white', -0.2).box(0.4, 0.05, 0.75).pop();
    m.push()
      .at(0, 0.36, 0)
      .mat('white', -0.3)
      .box(0.34, 0.07, 0.34)
      .at(0, 0.07, 0)
      .mat('iron')
      .box(0.07, 0.26, 0.07)
      .pop();
    for (const [x, on] of [
      [-0.18, 1],
      [0, 1],
      [0.18, 0],
    ])
      m.push()
        .at(x, 0.12, 0.362)
        .mat('gold', 0.2, on ? 0.95 : 0)
        .box(0.12, 0.14, 0.01)
        .pop();
    // ---- The people: a head and shoulders each ----
    people.forEach((p, i) => {
      m.mat('steel', -0.7).beam(
        p.map((v) => v * 0.3),
        p.map((v) => v * 0.9),
        0.07,
      );
      m.push()
        .at(...p)
        .push()
        .at(0, -0.17, 0)
        .mat(['white', 'cyan', 'stone'][i % 3], -0.4)
        .dome(0.22, 8, 0.95)
        .pop()
        .at(0, 0.11, 0)
        .mat(i % 2 ? 'skin' : 'sand', -0.2)
        .ball(0.12, 7)
        .pop();
    });
    for (const [a, b] of known)
      m.mat('cyan', -0.2).beam(
        people[a].map((v, k) => v * 0.94 - (k === 1 ? 0.06 : 0)),
        people[b].map((v, k) => v * 0.94 - (k === 1 ? 0.06 : 0)),
        0.05,
      );
    // ---- Word gets round ----
    people.forEach(
      (p, i) =>
        i % 2 ||
        S.mover(
          (d) => crate(d.mat('gold', 0.8, 0.95), 0.11, 0.11, 0.11),
          (t) => {
            const u = (t * 0.28 + i * 0.21) % 1,
              k = 0.3 + 0.58 * u;
            return turned(
              0,
              p.map((v) => v * k),
            );
          },
        ),
    );
    S.mover((d) => d.mat('red', 0.6, 0.95).box(0.11, 0.11, 0.11), blink([0, 0.72, 0], 2.3, 0.5));
    mark(S, 'linkedin', [0, 1.1, 0], 'LinkedIn', 'The formal version of me.');
  },
};
