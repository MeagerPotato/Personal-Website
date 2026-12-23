// Small things that stand on more than one world. One unit is about a house.
export const pine = (m, k = 0.5, mat = 'forest') => {
  m.mat('bark', -1).cyl(0.05, 0.2, 4);
  m.push()
    .at(0, 0.14, 0)
    .mat(mat, k > 0.6 ? 0.4 : -0.3)
    .sway(0.3)
    .cone(0.3, 0.52, 5)
    .at(0, 0.3, 0)
    .cone(0.22, 0.44, 5)
    .pop()
    .sway(0);
};
export const tree = (m, k = 0.5, mat = 'grass') => {
  m.mat('bark', -1).cyl(0.05, 0.3, 4);
  m.push()
    .at(0, 0.48, 0)
    .mat(mat, k * 1.2 - 0.6)
    .sway(0.25)
    .ball(0.28, 6, 0.85)
    .pop()
    .sway(0);
};
export const palm = (m, k = 0.5) => {
  m.mat('wood').beam([0, 0, 0], [0.12, 0.7, 0], 0.07);
  for (let i = 0; i < 6; i++)
    m.push()
      .at(0.12, 0.7, 0)
      .turn('y', i * 60 + k * 50)
      .mat('grass', i % 2 ? 0.5 : -0.4)
      .sway(0.5)
      .face([
        [0, 0, 0],
        [0, -0.16, 0.42],
        [0.11, -0.02, 0.2],
      ])
      .face([
        [0, 0, 0],
        [-0.11, -0.02, 0.2],
        [0, -0.16, 0.42],
      ])
      .pop()
      .sway(0);
};
export const cactus = (m, k = 0.5) => {
  m.mat('forest', 0.6).cyl(0.08, 0.6, 5);
  m.beam([0.05, 0.28, 0], [0.22, 0.3, 0], 0.09).beam([0.22, 0.28, 0], [0.22, 0.5, 0], 0.09);
  if (k > 0.4)
    m.beam([-0.05, 0.2, 0], [-0.2, 0.22, 0], 0.08).beam([-0.2, 0.2, 0], [-0.2, 0.4, 0], 0.08);
};
export const rock = (m, k = 0.5, mat = 'rock') =>
  m
    .mat(mat, k - 0.5)
    .turn('y', k * 300)
    .box(0.34, 0.2 + k * 0.2, 0.26, 0.6);
export const house = (m, wall = 'white', roof = 'brick', lit = true) => {
  m.mat(wall).box(0.5, 0.32, 0.6);
  m.push().at(0, 0.32, 0).mat(roof).roof(0.6, 0.26, 0.7).pop();
  if (lit) m.push().at(0, 0.09, 0.305).mat('gold', 0, 0.8).box(0.12, 0.13, 0.01).pop();
};
/** A tall block with lit windows; k picks which. */
export const tower = (m, w, h, d, mat = 'slate', k = 0.5) => {
  m.mat(mat, 0.2).box(w, h, d);
  const rows = Math.max(1, Math.floor(h / 0.22));
  for (let j = 0; j < rows; j++)
    for (const s of [0, 1, 2, 3])
      if ((j * 7 + s * 5 + Math.floor(k * 97)) % 3) {
        const on = (j * 3 + s + Math.floor(k * 31)) % 4 !== 0,
          W = s % 2 ? d : w,
          D = s % 2 ? w : d;
        m.push()
          .turn('y', s * 90)
          .at(0, 0.1 + j * 0.22, D / 2 + 0.004)
          .mat(on ? 'gold' : 'ink', 0, on ? 0.7 : 0)
          .box(W * 0.66, 0.07, 0.004)
          .pop();
      }
  m.push()
    .at(0, h, 0)
    .mat(mat, 0.9)
    .box(w * 0.5, 0.06, d * 0.5)
    .pop();
};
export const flag = (m, h, mat) => {
  m.mat('steel').box(0.03, h, 0.03);
  m.push()
    .at(0.02, h - 0.26, 0)
    .mat(mat)
    .sway(0.6)
    .slab(
      [
        [0, 0],
        [0.38, 0.03],
        [0.38, 0.23],
        [0, 0.24],
      ],
      0.012,
    )
    .pop()
    .sway(0);
};
export const lamp = (m, h = 0.4) =>
  m
    .mat('iron')
    .box(0.03, h, 0.03)
    .push()
    .at(0, h, 0)
    .mat('gold', 0, 0.85)
    .box(0.09, 0.08, 0.09)
    .pop();
export const person = (m, shirt = 'blue', k = 0.5) => {
  m.mat('ink')
    .box(0.09, 0.1, 0.06)
    .push()
    .at(0, 0.1, 0)
    .mat(shirt, 0.4)
    .box(0.11, 0.12, 0.07)
    .at(0, 0.12, 0)
    .mat(k > 0.5 ? 'skin' : 'sand')
    .box(0.075, 0.08, 0.07)
    .pop();
};
export const boat = (m, sail = 'white') => {
  m.mat('white').slab(
    [
      [-0.3, 0],
      [0.26, 0],
      [0.4, 0.12],
      [-0.34, 0.12],
    ],
    0.18,
  );
  m.mat('wood').box(0.03, 0.75, 0.03);
  m.mat(sail, 0.5)
    .slab(
      [
        [0.03, 0.18],
        [0.3, 0.18],
        [0.03, 0.72],
      ],
      0.015,
    )
    .mat(sail, 0.1)
    .slab(
      [
        [-0.03, 0.18],
        [-0.03, 0.62],
        [-0.24, 0.18],
      ],
      0.015,
    );
};
export const rocket = (m, body = 'white', trim = 'red') => {
  m.mat(body)
    .lathe(
      [
        [0.1, 0.1],
        [0.15, 0.3],
        [0.15, 0.72],
      ],
      8,
    )
    .mat(trim)
    .lathe(
      [
        [0.15, 0.72],
        [0.1, 0.92],
        [0, 1.08],
      ],
      8,
    );
  m.mat('iron').lathe(
    [
      [0.12, 0.02],
      [0.09, 0.1],
      [0, 0.1],
    ],
    8,
  );
  for (let i = 0; i < 4; i++)
    m.push()
      .turn('y', i * 90 + 45)
      .mat(trim, -0.3)
      .slab(
        [
          [0.12, 0.1],
          [0.3, 0],
          [0.3, 0.14],
          [0.14, 0.38],
        ],
        0.03,
      )
      .pop();
};
export const dish = (m, r = 0.4, tilt = 40) => {
  m.push()
    .turn('x', tilt)
    .mat('white')
    .lathe(
      [
        [0, 0],
        [r * 0.6, r * 0.14],
        [r, r * 0.42],
      ],
      10,
    )
    .mat('steel', -1)
    .lathe(
      [
        [r, r * 0.42],
        [r * 0.6, r * 0.17],
        [0, r * 0.03],
      ],
      10,
    );
  m.mat('iron')
    .beam([0, 0, 0], [0, r * 0.75, 0], 0.03)
    .push()
    .at(0, r * 0.75, 0)
    .mat('red', 0.5, 0.95)
    .ball(0.04, 5)
    .pop()
    .pop();
};
/** Any station from far away: a body between two wings, about two units across. */
export const relay = (m) => {
  m.mat('white', 0.4).at(0, -0.3, 0).box(0.56, 0.6, 0.6).at(0, 0.3, 0);
  for (const s of [-1, 1])
    m.mat('blue', 0.9)
      .push()
      .at(s * 0.72, -0.22, 0)
      .box(0.56, 0.44, 0.1)
      .pop();
  m.mat('gold', 0.4, 0.95).push().at(0, 0.44, 0).ball(0.16, 5).pop();
};
