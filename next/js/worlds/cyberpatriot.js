// CyberPatriot: a world that has been locked. Plate armour over old rock, star forts, canals that
// run like the traces of a circuit board, and one round door set into the ground.
import { fbm, noise, ridge } from '../noise.js';
import { latLon, standing, smooth, dot, norm, cross, compose, mulS, RAD } from '../math.js';
import { near } from '../scene.js';
import { person } from '../models.js';

const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
const spotAt = (lat, lon, deg, turn = 0) => { const c = latLon(lat, lon), [x, , z] = standing(c, turn); return { c, x, z, r: Math.sin(deg * RAD), cos: Math.cos(deg * 1.45 * RAD) }; };
const DOOR = spotAt(6, 16, 17);
const FORTS = [spotAt(-24, 100, 15, 10), spotAt(34, 172, 14, 40), spotAt(-18, -104, 15, 25), spotAt(42, -66, 12, 0)];
const BREACH = latLon(-12, -34);
// The wall goes right round, a little askew.
const WALL = norm([0.42, 0.86, -0.3]);
// Canals: corners as [lat, lon]; they turn by 45 and 90 degrees, as copper does.
const CANALS = [
  [[26, 34], [26, 58], [14, 70], [14, 104], [-8, 118]], [[-10, 30], [-26, 46], [-26, 82]], [[16, 0], [30, -14], [30, -48]],
  [[-8, 4], [-30, -18], [-30, -60], [-22, -86]], [[14, 104], [34, 124], [34, 156]], [[-24, 118], [-40, 134], [-40, 176], [-20, 196]],
  [[40, 190], [20, 210], [20, 236], [-4, 250]], [[52, -54], [62, -20], [62, 40], [44, 58]], [[-20, 196], [-4, 212], [-4, 232]], [[-40, 160], [-60, 180], [-60, 250]],
].map((line) => line.slice(1).map((b, i) => [...line[i], ...b]));
const LEGS = CANALS.flat().map(([a0, o0, a1, o1]) => {
  const p = latLon(a0, o0), mid = latLon((a0 + a1) / 2, (o0 + o1) / 2);
  return { a0, o0, a1, o1, o: (o0 + o1) / 2, mid, cos: Math.cos(Math.max(Math.acos(dot(p, mid)), Math.acos(dot(latLon(a1, o1), mid))) + 7 * RAD) };
});
const NODES = CANALS.flatMap((l) => l.map((s) => latLon(s[2], s[3])));

/** 1 at the middle of a five pointed fort, 0 on its walls, less outside. */
const star = (x, y) => {
  const a = Math.abs((((Math.atan2(x, y) / (2 * Math.PI)) * 5 + 10.5) % 1) - 0.5) * (72 * RAD), r = Math.hypot(x, y);
  // One edge, from the point of a bastion (1, 0) to the notch beside it.
  const px = r * Math.cos(a), py = r * Math.sin(a), nx = 0.68 * Math.sin(36 * RAD), ny = 1 - 0.68 * Math.cos(36 * RAD), l = Math.hypot(nx, ny);
  return ((1 - px) * nx - py * ny) / l / (nx / l);
};

export default {
  id: 'cyberpatriot', space: 'software', R: 7, tilt: 24, day: 80, precess: 100, cloud: 0, air: 0.55, size: 0.56,
  surface(n, s) {
    const lat = Math.asin(n[1]) / RAD, lon = Math.atan2(n[0], n[2]) / RAD, cl = Math.cos(lat * RAD);
    
    // ---- the door ----
    if (dot(n, DOOR.c) > DOOR.cos) {
      const x = dot(n, DOOR.x) / DOOR.r, y = -dot(n, DOOR.z) / DOOR.r, r = Math.hypot(x, y), a = Math.atan2(x, y) / (2 * Math.PI) + 1;
      if (r < 1.16) {
        const bolt = Math.abs(((a * 16) % 1) - 0.5) * 2;
        s.mat = 'iron';
        if (r > 1.06) { s.mat = 'ink'; s.h = -0.012; }
        else if (r > 0.86) { s.mat = 'steel'; s.h = 0.026; s.tone = -0.5; if (r > 0.92 && r < 1.0 && bolt < 0.3) { s.mat = 'iron'; s.h = 0.034; } }
        else if (r > 0.8) { s.mat = 'ink'; s.h = -0.01; }
        else if (r > 0.62) { s.mat = 'steel'; s.h = 0.012; s.tone = bolt > 0.86 ? -3 : -1.2; }
        else if (r > 0.56) { s.mat = 'steel'; s.h = 0.02; }
        else { s.h = 0.012 + 0.012 * (0.56 - r); s.tone = Math.floor(r * 14) % 2 ? 0.5 : -0.3; }
        return;
      }
    }
    // ---- a hole somebody has to close ----
    const hole = near(n, BREACH, 9);
    if (hole > 0) {
      const t = hole + fbm(n, 11, 2, 3) * 0.7;
      if (t > 0.62) { s.mat = 'ink'; s.tone = -1; s.h = -0.035; if (Math.abs(noise(n[0] * 17, n[1] * 17, n[2] * 17)) < 0.05) { s.mat = 'orange'; s.glow = 1; } return; }
      if (t > 0.5) { s.mat = 'rust'; s.h = 0.012; return; }
    }
    // ---- star forts ----
    for (const f of FORTS) {
      if (dot(n, f.c) < f.cos) continue;
      const x = dot(n, f.x) / f.r, y = -dot(n, f.z) / f.r, d = star(x, y);
      if (d < -0.3) continue;
      if (d < -0.24) { s.mat = 'steel'; s.tone = -1; s.h = 0.008; }
      else if (d < 0) { s.mat = 'sea'; s.tone = -0.6; s.h = -0.012; s.wet = 0.5; }
      else if (d < 0.14) { s.mat = 'steel'; s.h = 0.04; s.tone = d > 0.1 ? 1 : 0.2; }
      else { s.mat = 'iron'; s.h = 0.012; s.tone = Math.floor(x * 9) % 2 === Math.floor(y * 9) % 2 ? 0.3 : -0.2; }
      return;
    }
    // ---- the wall ----
    const w = dot(n, WALL);
    if (Math.abs(w) < 0.03) {
      const a = Math.abs(w);
      s.mat = a < 0.017 ? 'steel' : 'ink';
      s.h = a < 0.017 ? 0.032 : -0.006;
      s.tone = a < 0.008 ? -1.4 : 0;
      return;
    }
    // ---- canals ----
    let c = 9;
    for (const k of LEGS) {
      if (dot(n, k.mid) < k.cos) continue;
      const lo = lon + Math.round((k.o - lon) / 360) * 360, dx = (k.o1 - k.o0) * cl, dy = k.a1 - k.a0, px = (lo - k.o0) * cl, py = lat - k.a0;
      const t = Math.max(0, Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy)));
      c = Math.min(c, Math.hypot(px - dx * t, py - dy * t));
    }
    if (c < 4.6) {
      let node = 0;
      for (const k of NODES) node = Math.max(node, dot(n, k));
      if (node < 0.9965) node = 0;
      if (node) { s.mat = node > 0.9984 ? 'sea' : 'steel'; s.h = node > 0.9984 ? -0.01 : 0.014; s.wet = node > 0.9984 ? 0.5 : 0; s.tone = -0.4; return; }
      const k = Math.abs(((c + 0.9) % 2.6) - 1.3); // three lanes side by side
      if (c < 4.3 && k > 0.62) { s.mat = 'sea'; s.tone = -0.5; s.h = -0.004; s.wet = 0.5; return; }
      s.mat = 'slate'; s.h = 0.003; s.tone = -0.3;
      return;
    }
    // ---- plates: courses of them, some long, some cut in four, each its own height and shade ----
    const row = Math.floor((lat + 90) / 9), mid = Math.cos((row * 9 + 4.5 - 90) * RAD), many = Math.max(4, 2 * Math.round(15 * mid)), u = (lon / 360 + 1) * many + (row % 2);
    let col = Math.floor(u) % many, wide = 1;
    const pair = col >> 1;
    if (hash(row, pair + 50) > 0.62) { col = pair * 2; wide = 2; }
    const fu = (((u % many) - col) / wide), W = (360 / many) * mid * wide, ex = Math.min(fu, 1 - fu) * W, fv = (lat + 90) / 9 - row, ey = Math.min(fv, 1 - fv) * 9, e = Math.min(ex, ey), k = hash(row, col);
    const at = latLon(row * 9 + 4.5 - 90, ((col + wide / 2 - (row % 2)) / many) * 360);
    const bare = fbm(at, 1.5, 2, 6) + 0.45 * Math.max(0, Math.abs(at[1]) - 0.8) + (k - 0.5) * 0.1;
    // ---- where they never reached, or have come off: old rock under frost ----
    if (bare > 0.045) {
      const rough = fbm(n, 4, 2, 6), up = smooth(0.06, 0.26, fbm(n, 1.5, 2, 6) + rough * 0.3) * ridge(n, 3.2, 3, 2);
      s.h = -0.008 + up * 0.1 + rough * 0.004;
      s.mat = up > 0.52 ? 'snow' : up > 0.26 ? 'rock' : up > 0.17 ? 'ash' : rough < -0.02 ? 'ice' : 'snow';
      s.tone = up > 0.17 && up < 0.52 ? rough * 2 : up < 0.2 ? -1.1 + rough : 0;
      if (e < 0.5 && up < 0.1) { s.mat = 'ash'; s.h -= 0.004; } // the beds the plates lay in
      return;
    }
    if (e < 0.38) { s.mat = 'ink'; s.h = -0.008; return; }
    s.h = 0.004 + k * 0.014;
    s.mat = k > 0.7 ? 'slate' : 'iron';
    s.tone = (hash(col, row) - 0.5) * 1.8 + noise(n[0] * 14, n[1] * 14, n[2] * 14) * 0.6 - 0.3;
    if (e < 0.95) { s.tone += 0.6; return; }
    const kind = hash(row + 9, col * 3);
    if (kind < 0.24) { const q = Math.abs(fv - 0.5) * 9 < 0.24 || Math.abs(fu - 0.5) * W < 0.24; if (q) { s.mat = 'ink'; s.h -= 0.006; } else if (fv > 0.5 === fu > 0.5) s.tone += 0.7; }
    else if (kind < 0.36) { if (ex > 2 && ey > 2 && Math.floor(fv * 9 * 1.1) % 2) { s.mat = 'ink'; s.h -= 0.006; } }
    else if (kind > 0.58 && fv > 0.3 && fv < 0.42 && Math.floor(fu * W * 1.1) % 2) { s.mat = 'ink'; s.glow = hash(Math.floor(fu * W * 1.1), row + col) > 0.35 ? 0.5 : 0; }
  },
  build(S) {
    const lamp = (m, w = 0.09) => m.mat('gold', 0.2, 0.95).box(w, w * 0.8, w);
    const turret = (m, h, w = 0.26) => {
      m.mat('iron', 0.4).box(w, h, w, 0.8).push().at(0, h, 0).mat('steel', 0.4).box(w * 1.5, 0.09, w * 1.5).at(0, 0.09, 0).mat('iron').box(w * 0.8, 0.14, w * 0.8).pop();
    };
    // ---- The door's wheel, trying the lock ----
    S.mover((m) => {
      m.mat('iron').cyl(0.5, 0.26, 10).push().at(0, 0.26, 0).mat('steel', 0.7).ring(1.2, 0.13, 20, 4).cyl(0.28, 0.16, 8).pop();
      for (let i = 0; i < 5; i++) m.push().turn('y', i * 72).at(0, 0.26, 0).mat('steel', 0.3).beam([0, 0, 0], [0, 0, 1.55], 0.16).at(0, -0.02, 1.62).mat('gold', -0.2).ball(0.17, 6).pop();
    }, S.stand(6, 16, 0, (t) => { const u = t / 9, k = Math.floor(u), f = Math.min(1, (u - k) * 2.2); return { turn: (k + f * f * (3 - 2 * f)) * 72 }; }));
    for (let i = 0; i < 8; i++) S.put(6 + Math.cos(i * 0.785) * 18.6, 16 + Math.sin(i * 0.785) * 18.7, 0, 1, (m) => turret(m, 0.4));
    S.spot('vault', 6, 16, 1, 'The round door', 'CyberPatriot: find the vulnerabilities, close them, and do not break the services the scenario needs.');

    // ---- Lights and small keeps on the points of every fort ----
    for (const f of FORTS) for (let i = 0; i < 5; i++) {
      const a = (i / 5) * 2 * Math.PI, k = f.r * 0.82, n = norm([0, 1, 2].map((j) => f.c[j] + (f.x[j] * Math.sin(a) - f.z[j] * Math.cos(a)) * k));
      S.putAt(n, 0, 1, (m) => { turret(m, 0.5, 0.3); m.at(0, 0.73, 0); lamp(m, 0.12); });
    }

    for (const [j, f] of FORTS.entries()) for (let i = 0; i < 5; i++) {
      const a = ((i + 0.5) / 5) * 2 * Math.PI, k = f.r * 0.46, n = norm([0, 1, 2].map((q) => f.c[q] + (f.x[q] * Math.sin(a) - f.z[q] * Math.cos(a)) * k));
      S.putAt(n, [10, 40, 25, 0][j] - i * 72 - 36, 0.8, (m) => {
        m.mat('slate', 0.4).box(0.95, 0.26, 0.36).push().at(0, 0.26, 0).mat('steel', -0.6).box(0.8, 0.06, 0.24).pop();
        for (const s of [0, 180]) for (const x of [-0.3, 0, 0.3]) m.push().turn('y', s).at(x, 0.08, 0.182).mat('gold', 0, 0.8).box(0.14, 0.1, 0.01).pop();
      });
    }

    // ---- The hall with four panes in its roof ----
    S.put(-24, 100, 10, 0.8, (m) => {
      m.mat('slate').box(2, 0.42, 1.7, 0.94).push().at(0, 0.42, 0).mat('steel', -0.3).box(1.5, 0.12, 1.3);
      for (const x of [-0.33, 0.33]) for (const z of [-0.28, 0.28]) m.push().at(x, 0.12, z).mat('gold', -0.4, 0.95).box(0.54, 0.02, 0.44).pop();
      m.pop();
      for (const s of [0, 180]) for (let i = -2; i < 3; i++) m.push().turn('y', s).at(i * 0.36, 0.12, 0.84).mat('gold', 0, 0.75).box(0.16, 0.16, 0.02).pop();
    });
    S.spot('windows', -24, 100, 1, 'The hall of panes', 'I was my team’s Microsoft Windows specialist for all four years, and earned the GIAC GFACT certification on the way.');

    // ---- The drill yard ----
    S.put(34, 172, 40, 1, (m) => {
      m.push().at(0, 0, -1.25).mat('slate').box(1.5, 0.5, 0.4).at(0, 0.14, 0.206).mat('cyan', 0, 0.7).box(1, 0.26, 0.01).pop();
      m.push().at(0, 0, -0.75).mat('steel').box(0.5, 0.1, 0.3).at(0, 0.1, 0).turn('y', 0).scale(1.7); person(m, 'orange', 0.2); m.pop();
      for (let i = 0; i < 16; i++) { m.push().at((i % 4) * 0.36 - 0.54, 0, Math.floor(i / 4) * 0.34 - 0.1).turn('y', 180).scale(1.5); person(m, i % 3 ? 'blue' : 'white', (i * 0.37) % 1); m.pop(); }
    });
    S.spot('instructor', 34, 172, 1, 'The drill yard', 'From 2024 to 2026 I taught Windows to middle and high school students in Troy High School’s program.');

    // ---- Two silver spires ----
    S.put(-18, -104, 25, 1, (m) => {
      m.mat('slate').cyl(1.05, 0.14, 10).at(0, 0.14, 0);
      for (const x of [-0.42, 0.42]) m.push().at(x, 0, 0).mat('steel', -0.6).box(0.5, 0.22, 0.5).at(0, 0.22, 0).mat('steel', 0.9).box(0.3, 1.5, 0.3, 0.35).at(0, 1.5, 0).mat('white', 0.6, 0.95).ball(0.1, 6).pop();
    });
    S.spot('national-finals', -18, -104, 2.1, 'Two silver spires', 'Second place at the National Finals twice, in 2025 and 2026. CyberPatriot 17 had 1,406 teams.');

    // ---- The clock ----
    S.put(42, -66, 0, 1.1, (m) => {
      m.mat('slate').box(1.1, 0.2, 1.1).at(0, 0.2, 0).mat('iron', 0.6).box(0.6, 1.5, 0.6, 0.9).push().at(0, 1.5, 0).mat('steel').box(0.8, 0.74, 0.8);
      for (let i = 0; i < 4; i++) m.push().turn('y', i * 90).at(0, 0.36, 0.402).turn('x', 90).mat('white', 0.3, 0.8).cyl(0.3, 0.02, 12).pop();
      m.at(0, 0.74, 0).mat('slate').cone(0.62, 0.6, 4).pop();
    });
    for (let i = 0; i < 4; i++) for (const [v, l] of [[-24, 0.26], [-4, 0.17]])
      S.mover((m) => m.push().at(0, 1.915, 0.47).mat('ink').slab([[-0.025, -0.03], [0.025, -0.03], [0.02, l], [-0.02, l]], 0.02).pop(), S.stand(42, -66, i * 90, () => ({}), 1.1), { rotor: [1.915, v] });
    S.spot('clock', 42, -66, 2.8, 'Against the clock', 'Each team gets a set of deliberately broken computers, and a clock.');

    // ---- The network: a mast on the canal basins, and lights that carry messages between them ----
    for (const [la, lo, k] of [[14, 104, 1.5], [14, 70, 1.1], [26, 58, 0.9], [34, 124, 1], [-8, 118, 0.8]])
      S.put(la, lo, 0, 1, (m) => {
        for (const a of [0, 120, 240]) m.push().turn('y', a).mat('steel').beam([0, -0.1, 0.42], [0, k, 0.05], 0.05).pop();
        m.at(0, k, 0).mat('steel').cyl(0.16, 0.05, 8).at(0, 0.05, 0).mat('iron').box(0.04, 0.4, 0.04).at(0, 0.4, 0); lamp(m, 0.1);
      });
    for (const [i, line] of [CANALS[0], CANALS[4], CANALS[5], CANALS[7]].entries()) {
      const legs = line.map(([a, b, c, d]) => { const p = latLon(a, b), q = latLon(c, d); return [p, q, Math.acos(dot(p, q))]; }), all = legs.reduce((v, l) => v + l[2], 0);
      S.mover((m) => { m.mat('wood', -0.5).box(0.2, 0.07, 0.42).push().at(0, 0.07, 0.04); lamp(m, 0.14); m.pop(); }, (t) => {
        let u = (t * 0.05 + i * 0.4) % (2 * all), back = u > all;
        if (back) u = 2 * all - u;
        let k = 0;
        while (k < legs.length - 1 && u > legs[k][2]) u -= legs[k++][2];
        const [p, q, l] = legs[k], f = u / l, up = norm(p.map((v, j) => v + (q[j] - v) * f)), d = dot(q, up) - 0, to = norm(q.map((v, j) => v - up[j] * d)), z = f > 0.999 ? norm(cross(cross(p, q), up)) : to, fwd = back ? mulS(z, -1) : z;
        return compose(mulS(up, S.R * 0.992), [cross(up, fwd), up, fwd], S.k);
      });
    }
    S.spot('networking', 14, 104, 2.2, 'The basins', 'First in the Cisco Networking Challenge in both 2025 and 2026.');

    // ---- The breach, and the drones that are closing it ----
    const drone = (m) => {
      m.mat('steel').box(0.24, 0.09, 0.3).push().at(0, 0.02, 0.16).mat('cyan', 0.3, 0.95).box(0.12, 0.05, 0.02).pop();
      for (const x of [-0.22, 0.22]) for (const z of [-0.2, 0.2]) m.push().at(x, 0.06, z).mat('iron').cyl(0.13, 0.03, 6).pop();
    };
    S.mover((m) => { drone(m); m.mat('orange', 0.5, 0.95).beam([0, 0, 0], [0, -0.55, 0.1], 0.035); }, S.hover(-12, -34, 0.3, 0.42, 40, { bob: 0.04 }));
    S.mover(drone, S.hover(-12, -34, 0.6, 0.8, -28, { bob: 0.05, bank: 10 }));
    S.put(-12, -26, 0, 1, (m) => { m.mat('iron', 0.5).box(0.6, 0.12, 0.9).at(0, 0.12, 0).mat('slate', 0.6).box(0.5, 0.06, 0.8).at(0, 0.06, 0).box(0.5, 0.06, 0.8); });
    S.spot('breach', -12, -34, 0.6, 'The breach', 'Four years of this: find what is broken, and close it before the clock runs out.');

    // ---- Watchtowers along the wall ----
    const e0 = norm(cross(WALL, [0, 1, 0])), e1 = cross(WALL, e0);
    for (let i = 0; i < 12; i++) {
      const a = (i * 30 + 12) * RAD, n = e0.map((v, k) => v * Math.cos(a) + e1[k] * Math.sin(a)), la = Math.asin(n[1]) / RAD, lo = Math.atan2(n[0], n[2]) / RAD;
      if (FORTS.some((f) => dot(n, f.c) > f.cos)) continue;
      S.putAt(n, 0, 1, (m) => turret(m, 0.62, 0.34));
      if (i % 3 === 0) S.mover((m) => {
        m.at(0, 0.86, 0).mat('iron').box(0.2, 0.18, 0.2).push().at(0, 0.04, 0.105).mat('gold', 0.5, 0.95).box(0.14, 0.1, 0.02).pop();
        for (const [z, l] of [[0.3, 0.24], [0.7, 0.18], [1.05, 0.12], [1.35, 0.07]]) m.push().at(0, 0.07 - z * 0.12, z).mat('gold', 0, 0.95).box(0.035, 0.035, l).pop();
      }, S.stand(la, lo, i * 50, (t) => ({ turn: Math.sin(t * 0.35 + i) * 110 })));
    }
    // ---- Vents, sheds and masts on the plates ----
    S.scatter({ count: 420, seed: 5, where: (g, n, r) => (g.mat === 'iron' || g.mat === 'slate') && g.h > 0.004 && g.h < 0.02 && r < 0.42 && dot(n, DOOR.c) < DOOR.cos }, (m, r) => {
      if (r < 0.16) { m.mat('slate', 0.3).box(0.5, 0.2 + r, 0.36); m.at(0, 0.08, 0.183).mat('gold', 0, 0.75).box(0.24, 0.08, 0.01); }
      else if (r < 0.3) m.mat('iron', 0.6).cyl(0.16, 0.18, 6).at(0, 0.18, 0).mat('ink').cyl(0.1, 0.02, 6);
      else m.mat('steel').box(0.05, 0.7, 0.05).at(0, 0.5, 0).box(0.26, 0.04, 0.04);
    });
  },
};
