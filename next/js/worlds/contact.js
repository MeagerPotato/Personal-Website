// The comms satellite: a mailbox with wings. The flag is up, the dish never stops looking round,
// and there is always a letter on its way in.
import { compose, norm, cross, sub } from '../math.js';
import { blink, crate, mark, turned } from './resume.js';

export default {
  id: 'contact',
  station: true,
  R: 3,
  size: 1,
  space: 'home',
  tilt: 16,
  day: 80,
  precess: 70,
  turned: -28,
  air: 0,
  build(S) {
    const m = S.mesh;
    // ---- The box: a flat floor, straight sides and a round top, long from door to back ----
    const arch = [
      [0.62, -0.62],
      [0.62, 0.22],
    ];
    for (let i = 1; i < 8; i++)
      arch.push([0.62 * Math.cos((i * Math.PI) / 8), 0.22 + 0.62 * Math.sin((i * Math.PI) / 8)]);
    arch.push([-0.62, 0.22], [-0.62, -0.62]);
    m.mat('steel', -0.2).slab(arch, 1.9);
    for (const z of [-0.86, -0.1, 0.62])
      m.push().at(0, 0, z).scale(1.045, 1.035, 1).mat('iron', 0.4).slab(arch, 0.07).pop();
    // The door, its slot and its handle.
    m.push().at(0, 0, 0.97).scale(0.9, 0.91, 1).mat('white', -0.3).slab(arch, 0.06).pop();
    m.push()
      .at(0, 0.22, 1.005)
      .mat('ink')
      .box(0.72, 0.13, 0.02)
      .pop()
      .push()
      .at(0, 0.34, 1.02)
      .mat('steel')
      .box(0.8, 0.05, 0.09)
      .pop();
    m.push().at(0, -0.36, 1.005).mat('blue', -0.2).box(0.5, 0.32, 0.015).pop();
    for (const s of [-1, 1]) m.mat('white').beam([s * 0.22, -0.08, 1.02], [0, -0.22, 1.02], 0.05);
    // The flag is up.
    m.mat('iron').push().at(0.68, 0.05, 0.42).turn('z', -90).cyl(0.09, 0.06, 6).pop();
    m.mat('red')
      .beam([0.71, 0.05, 0.42], [0.71, 1.1, 0.42], 0.1)
      .push()
      .at(0.71, 0.86, 0.22)
      .turn('y', 90)
      .slab(
        [
          [-0.2, 0],
          [0.28, 0],
          [0.28, 0.32],
          [-0.2, 0.32],
        ],
        0.1,
      )
      .pop();
    // ---- Wings ----
    for (const s of [-1, 1]) {
      m.mat('iron').beam([s * 0.62, -0.1, -0.2], [s * 2.85, -0.1, -0.2], 0.12);
      for (let i = 0; i < 3; i++)
        crate(
          m
            .push()
            .at(s * (1.22 + i * 0.64), -0.1, -0.2)
            .turn('x', 34)
            .mat('steel', -0.6),
          0.61,
          0.05,
          1.3,
        )
          .at(0, 0.05, 0)
          .mat('blue', i % 2 ? -0.5 : 0)
          .box(0.52, 0.02, 1.2)
          .at(0, 0.02, 0)
          .mat('cyan', -0.6)
          .box(0.54, 0.02, 0.06)
          .pop();
      m.push()
        .at(s * 2.9, -0.1, -0.2)
        .mat('gold', -0.2)
        .ball(0.07, 5)
        .pop();
    }
    // ---- Underneath: tanks in gold foil, a small engine ----
    for (const s of [-1, 1])
      m.push()
        .at(s * 0.3, -0.76, -0.1)
        .mat('gold', -0.9)
        .ball(0.25, 8)
        .pop();
    m.push()
      .at(0, -0.62, -0.62)
      .turn('x', 180)
      .mat('iron')
      .lathe(
        [
          [0.1, 0],
          [0.2, 0.34],
        ],
        8,
      )
      .pop();
    // ---- The dish sweeps the sky ----
    m.push().at(0, 0.82, -0.42).mat('iron').cyl(0.1, 0.3, 6).pop();
    S.mover(
      (d) => {
        d.push()
          .at(0, 0.02, 0)
          .mat('iron')
          .box(0.18, 0.16, 0.18)
          .pop()
          .push()
          .at(0, 0.16, 0.05)
          .turn('x', 52);
        d.mat('white', -0.1)
          .lathe(
            [
              [0, 0],
              [0.34, 0.08],
              [0.62, 0.27],
            ],
            12,
          )
          .mat('stone', -0.4)
          .lathe(
            [
              [0.62, 0.27],
              [0.34, 0.1],
              [0, 0.03],
            ],
            12,
          );
        for (let i = 0; i < 3; i++)
          d.mat('iron').beam(
            [Math.sin(i * 2.09) * 0.5, 0.2, Math.cos(i * 2.09) * 0.5],
            [0, 0.56, 0],
            0.055,
          );
        d.at(0, 0.56, 0).mat('red', 0.5, 0.95).ball(0.09, 5).pop();
      },
      (t) => turned(70 * Math.sin(t * 0.33) + 20, [0, 1.12, -0.42]),
    );
    // ---- Letters ----
    const from = [
        [2.2, 1.9, 6.4],
        [-2.6, 0.9, 6],
        [0.8, -1.4, 6.6],
      ],
      slot = [0, 0.28, 1.05];
    from.forEach((a, i) =>
      S.mover(
        (l) => {
          crate(l.mat('white', 0.4), 0.6, 0.4, 0.05);
          for (const z of [0.026, -0.026])
            for (const s of [-1, 1])
              l.mat('steel', -0.6).beam([s * 0.27, 0.36, z], [0, 0.18, z], 0.045);
          l.push().at(0, 0.12, 0.04).mat('red').box(0.11, 0.11, 0.02).pop();
        },
        (t) => {
          const u = (t / 13 + i / 3) % 1,
            e = u * u * (3 - 2 * u),
            p = [0, 1, 2].map(
              (k) =>
                a[k] +
                (slot[k] - a[k]) * e +
                Math.sin(u * Math.PI) *
                  [0.5 * Math.sin(t * 0.9 + i), 0.35 * Math.cos(t * 1.1 + i * 2), 0][k],
            );
          const z = norm(sub(slot, a)),
            x = norm(cross([0, 1, 0], z));
          return compose(
            p,
            [x, cross(z, x), z],
            u > 0.97 ? (1 - u) / 0.03 + 0.001 : Math.min(1, u * 8),
          );
        },
      ),
    );
    for (const [p, every, c] of [
      [[2.9, 0.02, -0.2], 2.2, 'red'],
      [[-2.9, 0.02, -0.2], 2.2, 'green'],
      [[0, -1.02, 0.5], 3.1, 'gold'],
    ])
      S.mover(
        (b) => crate(b.mat(c, 0.6, 0.95), 0.13, 0.13, 0.13),
        blink(p, every, 0.6, c === 'red' ? 1.1 : 0),
      );
    mark(S, 'contact-ways', [0, 0.5, 1.5], 'The mailbox', 'Email is the fastest way to reach me.');
    mark(
      S,
      'flag',
      [0.75, 1.5, 0.4],
      'The flag is up',
      'Write about an internship, a project, or a card game that needs a sixth player.',
    );
    mark(
      S,
      'dish',
      [0, 2, -0.42],
      'Always listening',
      'The comms satellite never stops turning its ear.',
    );
    mark(S, 'letters', [-1.4, 0.9, 2.4], 'Post', 'One more on its way in.');
  },
};
