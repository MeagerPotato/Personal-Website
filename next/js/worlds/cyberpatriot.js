// CyberPatriot: a world that has been locked. Plate armour over old rock, star forts, canals that
// run like the traces of a circuit board, and one round door set into the ground.
import { fbm } from '../noise.js';
import { latLon, standing, smooth, dot, norm, cross, compose, mulS, RAD } from '../math.js';
import { near } from '../scene.js';
import { person } from '../models.js';

const hash = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
const spotAt = (lat, lon, deg, turn = 0) => {
  const c = latLon(lat, lon),
    [x, , z] = standing(c, turn);
  return { c, x, z, r: Math.sin(deg * RAD), cos: Math.cos(deg * 1.45 * RAD) };
};
const DOOR = spotAt(6, 16, 25);
const FORTS = [spotAt(-22, 100, 19, 10), spotAt(36, 172, 18, 40), spotAt(-16, -104, 19, 25)];
const BREACH = latLon(-24, -42),
  CLOCK = latLon(44, -66);
// The wall goes right round, through the door and the first fort.
const WALL = norm(cross(FORTS[0].c, DOOR.c));
// Canals: corners as [lat, lon]; they turn by 45 and 90 degrees, as copper does.
const CANALS = [
  [
    [10, 40],
    [10, 66],
    [26, 82],
    [26, 138],
    [36, 150],
  ],
  [
    [-22, 28],
    [-48, 54],
    [-48, 84],
    [-38, 94],
  ],
  [
    [20, -8],
    [26, -26],
    [26, -84],
    [4, -104],
  ],
  [
    [-22, 4],
    [-48, -22],
    [-48, -76],
    [-32, -92],
  ],
  [
    [-34, 112],
    [-50, 128],
    [-50, 190],
    [-14, 226],
    [-14, 242],
  ],
].map((line) => line.slice(1).map((b, i) => [...line[i], ...b]));
const LEGS = CANALS.flat().map(([a0, o0, a1, o1]) => {
  const p = latLon(a0, o0),
    mid = latLon((a0 + a1) / 2, (o0 + o1) / 2);
  return {
    a0,
    o0,
    a1,
    o1,
    o: (o0 + o1) / 2,
    mid,
    cos: Math.cos(Math.max(Math.acos(dot(p, mid)), Math.acos(dot(latLon(a1, o1), mid))) + 7 * RAD),
  };
});
const BASINS = [
    [26, 110],
    [10, 66],
    [-48, 54],
    [26, -56],
    [-48, -50],
    [-50, 160],
  ],
  NODES = BASINS.map((b) => latLon(...b));

/** 1 at the middle of a five pointed fort, 0 on its walls, less outside. */
const star = (x, y) => {
  const a = Math.abs((((Math.atan2(x, y) / (2 * Math.PI)) * 5 + 10.5) % 1) - 0.5) * (72 * RAD),
    r = Math.hypot(x, y);
  // One edge, from the point of a bastion (1, 0) to the notch beside it.
  const px = r * Math.cos(a),
    py = r * Math.sin(a),
    nx = 0.68 * Math.sin(36 * RAD),
    ny = 1 - 0.68 * Math.cos(36 * RAD),
    l = Math.hypot(nx, ny);
  return ((1 - px) * nx - py * ny) / l / (nx / l);
};

export default {
  id: 'cyberpatriot',
  space: 'software',
  R: 7,
  tilt: 24,
  day: 80,
  precess: 100,
  cloud: 0,
  air: 0.55,
  size: 0.56,
  surface(n, s) {
    // ---- the door ----
    if (dot(n, DOOR.c) > DOOR.cos) {
      const x = dot(n, DOOR.x) / DOOR.r,
        y = -dot(n, DOOR.z) / DOOR.r,
        r = Math.hypot(x, y),
        a = Math.atan2(x, y) / (2 * Math.PI) + 1;
      if (r < 1.1) {
        const bolt = Math.abs(((a * 10) % 1) - 0.5) * 2 * r;
        if (r > 1) {
          s.mat = 'ink';
          s.h = -0.012;
        } else if (r > 0.76) {
          s.mat = 'steel';
          s.h = 0.03;
          s.tone = 0.4;
          if (r > 0.82 && r < 0.94 && bolt < 0.2) {
            s.mat = 'iron';
            s.tone = -0.5;
          }
        } else if (r > 0.68) {
          s.mat = 'cyan';
          s.glow = 1;
        } else if (r > 0.34) {
          s.mat = 'steel';
          s.h = 0.016;
          s.tone = -1;
        } else {
          s.mat = 'iron';
          s.h = 0.016;
        }
        return;
      }
    }
    // ---- a hole somebody has to close ----
    const hole = near(n, BREACH, 14);
    if (hole > 0) {
      const t = hole + fbm(n, 4, 2, 3) * 0.6;
      if (t > 0.5) {
        s.mat = 'ink';
        s.tone = -1.5;
        s.h = -0.03;
        return;
      }
      if (t > 0.32) {
        s.mat = 'orange';
        s.glow = 1;
        s.h = 0.004;
        return;
      }
      if (t > 0.16) {
        s.mat = 'rust';
        s.tone = -0.5;
        s.h = 0.012;
        return;
      }
    }
    // ---- star forts ----
    for (const f of FORTS) {
      if (dot(n, f.c) < f.cos) continue;
      const x = dot(n, f.x) / f.r,
        y = -dot(n, f.z) / f.r,
        d = star(x, y);
      if (d < -0.4) continue;
      if (d < -0.3) {
        s.mat = 'steel';
        s.tone = -1.2;
        s.h = 0.01;
      } else if (d < 0) {
        s.mat = 'sea';
        s.h = -0.012;
        s.wet = 0.3;
      } else if (d < 0.2) {
        s.mat = 'steel';
        s.h = 0.04;
        s.tone = 0.8;
      } else {
        s.mat = 'steel';
        s.h = 0.012;
        s.tone = -2.4;
      }
      return;
    }
    // ---- the wall ----
    const w = Math.abs(dot(n, WALL));
    if (w < 0.052) {
      s.mat = w < 0.034 ? 'steel' : 'ink';
      s.h = w < 0.034 ? 0.034 : -0.006;
      s.tone = 0.3;
      return;
    }
    const lat = Math.asin(n[1]) / RAD,
      lon = Math.atan2(n[0], n[2]) / RAD,
      cl = Math.cos(lat * RAD);
    // ---- the clock's own square ----
    const square = near(n, CLOCK, 9.5);
    if (square > 0) {
      s.mat = 'steel';
      s.tone = square < 0.2 ? 0.6 : -1;
      s.h = 0.016;
      return;
    }
    // ---- canals ----
    let c = 9,
      node = 0;
    for (const k of LEGS) {
      if (dot(n, k.mid) < k.cos) continue;
      const lo = lon + Math.round((k.o - lon) / 360) * 360,
        dx = (k.o1 - k.o0) * cl,
        dy = k.a1 - k.a0,
        px = (lo - k.o0) * cl,
        py = lat - k.a0;
      const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy)));
      c = Math.min(c, Math.hypot(px - dx * t, py - dy * t));
    }
    if (c < 9) for (const k of NODES) node = Math.max(node, dot(n, k));
    if (node > 0.9973) {
      s.mat = 'sea';
      s.h = -0.01;
      s.wet = 0.3;
      return;
    } // a round basin, 4 degrees out
    if (node > 0.9936) {
      s.mat = 'steel';
      s.tone = -0.2;
      s.h = 0.014;
      return;
    }
    if (c < 1.9) {
      s.mat = 'sea';
      s.h = -0.01;
      s.wet = 0.3;
      return;
    }
    if (c < 3.6) {
      s.mat = 'steel';
      s.tone = -1.2;
      s.h = 0.01;
      return;
    }
    // ---- plates: courses of them, some long, each its own height and shade ----
    const H = 18,
      row = Math.floor((lat + 90) / H),
      mid = Math.cos((row * H + H / 2 - 90) * RAD),
      many = Math.max(4, 2 * Math.round(9 * mid)),
      u = (lon / 360 + 1) * many + (row % 2) * 0.5;
    let col = Math.floor(u) % many,
      wide = 1;
    const pair = col >> 1;
    if (hash(row, pair + 50) > 0.5) {
      col = pair * 2;
      wide = 2;
    }
    const fu = ((u % many) - col) / wide,
      W = (360 / many) * mid * wide,
      ex = Math.min(fu, 1 - fu) * W,
      fv = (lat + 90) / H - row,
      ey = Math.min(fv, 1 - fv) * H,
      e = Math.min(ex, ey),
      k = hash(row, col);
    const at = latLon(row * H + H / 2 - 90, ((col + wide / 2 - (row % 2) * 0.5) / many) * 360);
    // ---- where they never reached, or have come off: old rock under snow ----
    if (fbm(at, 1.5, 2, 6) + 0.6 * Math.max(0, Math.abs(at[1]) - 0.8) + (k - 0.5) * 0.1 > 0.075) {
      const up = smooth(0.02, 0.4, fbm(n, 2.3, 2, 19)) * smooth(1, 4, e);
      s.h = -0.01 + up * 0.075;
      s.mat = up > 0.62 ? 'white' : up > 0.2 ? 'rock' : 'snow';
      s.tone = up > 0.2 ? -0.4 : -0.2;
      return;
    }
    if (e < 0.95) {
      s.mat = 'ink';
      s.h = -0.008;
      return;
    }
    s.h = 0.006 + k * 0.012;
    s.mat = 'steel';
    s.tone = [-2.6, -2, -1.4][Math.floor(hash(col, row) * 3)];
    const kind = hash(row + 9, col * 3);
    if (kind < 0.34) {
      if (e > 3.6) s.tone -= 0.8;
    } // a panel
    else if (kind > 0.74 && e > 3) {
      // a few plates with people at home
      const a = ((fu - 0.5) * W) / 4.4 + 0.5,
        b = ((fv - 0.5) * H) / 4.4 + 0.5;
      if (Math.abs(a - Math.floor(a) - 0.5) < 0.24 && Math.abs(b - Math.floor(b) - 0.5) < 0.24) {
        s.mat = 'ink';
        s.glow = 0.5;
      }
    }
  },
  build(S) {
    const lamp = (m, w = 0.16) => m.mat('gold', 0.2, 0.95).box(w, w, w);
    const turret = (m, h, w = 0.44) =>
      m
        .mat('slate', 0.6)
        .box(w, h, w, 0.85)
        .push()
        .at(0, h, 0)
        .mat('steel', 0.6)
        .box(w * 1.4, 0.16, w * 1.4)
        .pop();
    // ---- The door's wheel, trying the lock ----
    S.mover(
      (m) => {
        m.mat('iron', 0.4)
          .cyl(0.62, 0.3, 10)
          .push()
          .at(0, 0.3, 0)
          .mat('steel', 1)
          .ring(1.5, 0.22, 20, 5)
          .cyl(0.36, 0.2, 8)
          .pop();
        for (let i = 0; i < 5; i++)
          m.push()
            .turn('y', i * 72)
            .at(0, 0.3, 0)
            .mat('steel', 0.7)
            .beam([0, 0, 0], [0, 0, 2], 0.24)
            .at(0, -0.02, 2.05)
            .mat('gold')
            .ball(0.27, 7)
            .pop();
      },
      S.stand(6, 16, 0, (t) => {
        const u = t / 9,
          k = Math.floor(u),
          f = Math.min(1, (u - k) * 2.2);
        return { turn: (k + f * f * (3 - 2 * f)) * 72 };
      }),
    );
    S.spot(
      'vault',
      6,
      16,
      1,
      'The round door',
      'CyberPatriot: find the vulnerabilities, close them, and do not break the services the scenario needs.',
    );

    // ---- A keep with a light on the points of every fort ----
    for (const f of FORTS)
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * 2 * Math.PI,
          k = f.r * 0.76,
          n = norm(
            [0, 1, 2].map((j) => f.c[j] + (f.x[j] * Math.sin(a) - f.z[j] * Math.cos(a)) * k),
          );
        S.putAt(n, 0, 1, (m) => {
          turret(m, 0.42);
          m.at(0, 0.58, 0);
          lamp(m, 0.22);
        });
      }
    // ---- The hall with four panes in its roof ----
    S.put(-22, 100, 10, 0.95, (m) => {
      m.mat('steel', -0.4)
        .box(1.9, 0.5, 1.6, 0.92)
        .push()
        .at(0, 0.5, 0)
        .mat('iron')
        .box(1.5, 0.1, 1.26);
      for (const x of [-0.33, 0.33])
        for (const z of [-0.27, 0.27])
          m.push().at(x, 0.1, z).mat('gold', 0, 0.95).box(0.5, 0.03, 0.4).pop();
      m.pop();
      for (const s of [0, 180])
        for (const i of [-0.5, 0, 0.5])
          m.push().turn('y', s).at(i, 0.12, 0.79).mat('gold', 0, 0.75).box(0.26, 0.22, 0.02).pop();
    });
    S.spot(
      'windows',
      -22,
      100,
      1,
      'The hall of panes',
      'I was my team’s Microsoft Windows specialist for all four years, and earned the GIAC GFACT certification on the way.',
    );

    // ---- The drill yard ----
    S.put(36, 172, 0, 0.95, (m) => {
      m.push()
        .at(0, 0, -0.98)
        .mat('iron')
        .box(1.5, 0.72, 0.22)
        .at(0, 0.14, 0.12)
        .mat('cyan', 0, 0.7)
        .box(1.2, 0.46, 0.02)
        .pop();
      m.push().at(0, 0, -0.5).mat('steel').box(0.44, 0.1, 0.34).at(0, 0.1, 0).scale(2.3);
      person(m, 'orange', 0.2);
      m.pop();
      for (let i = 0; i < 9; i++) {
        m.push()
          .at((i % 3) * 0.5 - 0.5, 0, Math.floor(i / 3) * 0.42 + 0.05)
          .turn('y', 180)
          .scale(2);
        person(m, i % 2 ? 'blue' : 'white', (i * 0.37) % 1);
        m.pop();
      }
    });
    S.spot(
      'instructor',
      36,
      172,
      1,
      'The drill yard',
      'From 2024 to 2026 I taught Windows to middle and high school students in Troy High School’s program.',
    );

    // ---- Two silver spires ----
    S.put(-16, -104, 25, 0.95, (m) => {
      m.mat('steel', -0.8).cyl(1.05, 0.14, 12).at(0, 0.14, 0);
      for (const x of [-0.46, 0.46])
        m.push()
          .at(x, 0, 0)
          .mat('iron')
          .box(0.62, 0.22, 0.62)
          .at(0, 0.22, 0)
          .mat('steel', 1.4)
          .box(0.44, 1.2, 0.44, 0.4)
          .at(0, 1.18, 0)
          .mat('white', 0.6, 0.95)
          .ball(0.15, 6)
          .pop();
    });
    S.spot(
      'national-finals',
      -16,
      -104,
      1.8,
      'Two silver spires',
      'Second place at the National Finals twice, in 2025 and 2026. CyberPatriot 17 had 1,406 teams.',
    );

    // ---- The clock ----
    S.put(44, -66, 0, 1, (m) => {
      m.mat('iron', 0.5)
        .box(1, 0.16, 1)
        .at(0, 0.16, 0)
        .mat('slate', 0.5)
        .box(0.72, 0.7, 0.72, 0.95)
        .at(0, 0.7, 0)
        .mat('steel', 0.4)
        .box(0.98, 0.86, 0.98);
      for (let i = 0; i < 4; i++)
        m.push()
          .turn('y', i * 90)
          .at(0, 0.43, 0.49)
          .turn('x', 90)
          .mat('white', 0.6, 0.8)
          .cyl(0.38, 0.02, 12)
          .pop();
      m.at(0, 0.86, 0).mat('red', -0.5).cone(0.76, 0.5, 4);
    });
    for (let i = 0; i < 4; i++)
      for (const [v, l] of [
        [-24, 0.33],
        [-4, 0.22],
      ])
        S.mover(
          (m) =>
            m
              .push()
              .at(0, 1.29, 0.53)
              .mat('ink')
              .slab(
                [
                  [-0.045, -0.05],
                  [0.045, -0.05],
                  [0.04, l],
                  [-0.04, l],
                ],
                0.03,
              )
              .pop(),
          S.stand(44, -66, i * 90, () => ({}), 1),
          { rotor: [1.29, v] },
        );
    S.spot(
      'clock',
      44,
      -66,
      2.2,
      'Against the clock',
      'Each team gets a set of deliberately broken computers, and a clock.',
    );

    // ---- The network: a mast in the canal basins, and lights that carry messages between them ----
    for (const [i, [la, lo]] of BASINS.entries())
      S.put(la, lo, 0, 1, (m) => {
        const k = i ? 0.7 : 1.1;
        for (const a of [0, 120, 240])
          m.push().turn('y', a).mat('steel', 0.5).beam([0, -0.1, 0.36], [0, k, 0], 0.11).pop();
        m.at(0, k, 0).mat('cyan', 0.5, 0.95).ball(0.2, 6);
      });
    for (const [i, line] of [CANALS[0], CANALS[2], CANALS[4]].entries()) {
      const legs = line.map(([a, b, c, d]) => {
          const p = latLon(a, b),
            q = latLon(c, d);
          return [p, q, Math.acos(dot(p, q))];
        }),
        all = legs.reduce((v, l) => v + l[2], 0);
      S.mover(
        (m) => {
          m.mat('brick').box(0.3, 0.14, 0.72).push().at(0, 0.14, -0.1);
          lamp(m, 0.22);
          m.pop();
        },
        (t) => {
          let u = (t * 0.05 + i * 0.4) % (2 * all),
            back = u > all;
          if (back) u = 2 * all - u;
          let k = 0;
          while (k < legs.length - 1 && u > legs[k][2]) u -= legs[k++][2];
          const [p, q, l] = legs[k],
            f = u / l,
            up = norm(p.map((v, j) => v + (q[j] - v) * f)),
            d = dot(q, up),
            to = norm(q.map((v, j) => v - up[j] * d)),
            z = f > 0.999 ? norm(cross(cross(p, q), up)) : to,
            fwd = back ? mulS(z, -1) : z;
          return compose(mulS(up, S.R * 0.992), [cross(up, fwd), up, fwd], S.k);
        },
      );
    }
    S.spot(
      'networking',
      26,
      110,
      1.8,
      'The basins',
      'First in the Cisco Networking Challenge in both 2025 and 2026.',
    );

    // ---- The breach, and the drones that are closing it ----
    const drone = (m) => {
      m.mat('white', -0.4)
        .box(0.36, 0.16, 0.44)
        .push()
        .at(0, 0.04, 0.23)
        .mat('cyan', 0.3, 0.95)
        .box(0.22, 0.09, 0.02)
        .pop();
      for (const x of [-0.32, 0.32])
        for (const z of [-0.28, 0.28]) m.push().at(x, 0.12, z).mat('iron').cyl(0.2, 0.05, 6).pop();
    };
    S.mover(
      (m) => {
        drone(m);
        m.mat('iron', 0.8)
          .at(0, -0.34, 0)
          .box(0.7, 0.09, 0.7)
          .at(0, 0.09, 0)
          .mat('steel')
          .box(0.06, 0.26, 0.06);
      },
      S.hover(-24, -42, 0.62, 0.7, 34, { bob: 0.04 }),
    );
    S.mover(drone, S.hover(-24, -42, 0.8, 1.2, -26, { bob: 0.05, bank: 10 }));
    S.spot(
      'breach',
      -24,
      -42,
      0.8,
      'The breach',
      'Four years of this: find what is broken, and close it before the clock runs out.',
    );

    // ---- Watchtowers along the wall ----
    const e0 = norm(cross(WALL, [0, 1, 0])),
      e1 = cross(WALL, e0);
    for (let i = 0; i < 9; i++) {
      const a = i * 40 * RAD,
        n = e0.map((v, k) => v * Math.cos(a) + e1[k] * Math.sin(a));
      if (FORTS.some((f) => dot(n, f.c) > f.cos) || dot(n, DOOR.c) > DOOR.cos) continue;
      S.putAt(n, 0, 1, (m) => {
        turret(m, 0.7, 0.54);
        m.at(0, 0.86, 0);
        lamp(m, 0.24);
      });
    }
  },
};
