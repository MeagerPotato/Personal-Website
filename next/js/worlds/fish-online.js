// Fish Online: planned, not built. One harbour is finished as far as the crane can reach; the rest of
// the ball is still the drawing: its grid, the coasts it will have, and outlines of what goes there.
import { fbm, noise } from '../noise.js';
import { latLon, dot, cross, spin, compose, mulS, RAD } from '../math.js';
import { near } from '../scene.js';
import { palm, house, lamp, boat } from '../models.js';
import { built, grid, mast, arm } from './planned.js';
import { round, fish, school } from './canadian-fish-demo.js';

const HARBOUR = latLon(14, 8), ISLE = latLon(20, 2), BAY = latLon(11, 11), TOWN = latLon(23, 7);
const hash = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };

export default {
  id: 'fish-online', space: 'software', R: 4.5, tilt: 16, day: 65, precess: 80, cloud: 0, air: 0.7, sway: 0.03, size: 0.3,
  surface(n, s) {
    const k = dot(n, HARBOUR) > 0.2 ? built(n, HARBOUR, 52) : 0;
    if (grid(n, s, k, 15)) {
      if (k > 0.16 || s.glow) return;
      s.tone -= s.mat === 'ink' ? 2.2 : 1.2; // drawing paper is dark, also at noon
      // The coasts of islands to come, in dashes.
      const v = fbm(n, 1.7, 3, 23), a = Math.abs(v - 0.1), dash = Math.sin((n[0] - n[2]) * 34) + Math.sin(n[1] * 34);
      if (a < 0.008 && dash > -0.9) { s.mat = 'cyan'; s.tone = 0.4; s.glow = dash > 0.9 ? 1 : 0; }
      else if (v > 0.1) { s.mat = 'space_software'; s.tone = Math.abs((v * 14) % 1) < 0.08 ? -0.9 : -2.3; }
      return;
    }
    const wave = fbm(n, 3, 3, 9), fine = fbm(n, 9, 2, 4), v = near(n, ISLE, 27) - 0.4 - near(n, BAY, 11) * 0.75 + wave * 0.65 + fine * 0.35;
    s.h = 0.014;
    if (v < 0) {
      s.mat = v > -0.035 ? 'foam' : v > -0.17 ? 'shoal' : v > -0.42 + wave * 0.3 ? 'sea' : 'deep';
      s.tone = noise(n[0] * 6, n[1] * 16 + wave * 3, n[2] * 6) * 0.6 - 0.3;
      s.wet = 0.3;
      return;
    }
    s.h += 0.004 + v * 0.035 + fine * 0.006;
    s.mat = v < 0.16 ? 'sand' : fine > 0.02 ? 'grass' : 'meadow';
    s.tone = fine * 2 - 0.2;
    if (dot(n, TOWN) > 0.985 && hash(Math.floor(n[0] * 60), Math.floor(n[1] * 60) + Math.floor(n[2] * 60) * 3) < 0.16) s.glow = 0.5;
  },
  build(S) {
    // ---- What is finished: a small harbour ----
    S.put(17.5, 12, -40, 1, (m) => { m.mat('wood').box(0.34, 0.12, 1.5); for (const z of [-0.6, 0, 0.6]) { m.push().at(0.2, 0.05, z); lamp(m, 0.3); m.pop(); } });
    for (const [la, lo, h, c] of [[23, 9, 20, 'brick'], [26, 5, 70, 'slate'], [19.5, 0, 110, 'brick'], [28, 11, -20, 'brick']]) S.put(la, lo, h, 1.05, (m) => house(m, 'white', c));
    S.scatter({ count: 260, seed: 4, lat: 20, lon: 2, reach: 17, where: (g) => g.mat === 'grass' && g.h > 0.022, size: [0.5, 0.95] }, (m, r) => m.at(0, 0.17, 0).mat(r > 0.5 ? 'forest' : 'grass', r - 0.6).sway(0.25).ball(0.28, 5, 0.95).sway(0));
    S.scatter({ count: 60, seed: 9, lat: 20, lon: 2, reach: 18, where: (g) => g.mat === 'sand', size: [0.7, 1] }, (m, r) => palm(m, r));
    S.mover((m) => boat(m, 'red'), S.stand(8, 15, 60, (t) => ({ lift: Math.sin(t * 1.3) * 0.012, turn: Math.sin(t * 0.3) * 14 }), 1.15));
    S.mover((m) => school(m, 10, 3, 0.6, (q, r) => fish(q, 'orange', r - 0.4, 0.36)), round(S, 14, 8, 27, 6, { lift: 0.08 }));
    S.spot('harbour', 20, 4, 1.2, 'The first harbour', 'This will be a home for playing Canadian Fish online, beyond a single room code.');

    // ---- The crane at the edge, lowering the next piece of coast ----
    const C = [18, 53], H = 2.6, K = 1.3;
    S.put(...C, 0, K, (m) => { m.mat('stone', -0.6).box(0.9, 0.16, 0.9).at(0, 0.16, 0); mast(m, H); });
    const top = S.part(S.stand(...C, 0, (t) => ({ turn: 215 + Math.sin(t * 0.13) * 75 }), K), () => ({ at: [0, H + 0.16, 0] }));
    S.mover((m) => arm(m, 2.1), top);
    S.mover((m) => {
      for (const x of [-0.3, 0.3]) for (const z of [-0.3, 0.3]) m.mat('ink').beam([x, 0.22, z], [0, 0.8, 0], 0.02);
      m.mat('stone', -0.8).box(0.8, 0.1, 0.8).push().at(0, 0.1, 0).mat('shoal').box(0.8, 0.07, 0.8).at(0.1, 0.07, 0.08).mat('sand').box(0.5, 0.06, 0.5).at(0.03, 0.06, 0.03).mat('grass').box(0.32, 0.05, 0.32).at(0, 0.05, 0).scale(0.6); palm(m, 0.3); m.pop();
    }, S.part(top, (t) => ({ at: [2.1 * 0.75, -1.45, 0], turn: { y: Math.sin(t * 0.5) * 20, z: Math.sin(t * 0.9) * 3 } })));
    S.spot('crane', ...C, 3.2, 'Under construction', 'Planned: nothing is built yet, however busy the crane looks.');

    // ---- The barge, bringing more of it ----
    S.mover((m) => {
      m.mat('rust', -0.4).box(0.66, 0.2, 1.7).push().at(0, 0.2, 0.62).mat('white').box(0.4, 0.34, 0.34).at(0, 0.18, 0.175).mat('gold', 0, 0.85).box(0.28, 0.1, 0.01).pop();
      for (const [x, z, c] of [[-0.15, 0.15, 'sand'], [0.15, 0.1, 'grass'], [-0.12, -0.3, 'shoal'], [0.16, -0.35, 'sand'], [0, -0.66, 'grass']]) m.push().at(x, 0.2, z).mat(c, -0.2).box(0.27, 0.2, 0.32).pop();
    }, round(S, 14, 8, 33, -2.4, { lift: 0.05, bob: 0.01, scale: 1.05, at: 60 }));
    S.spot('barge', -14, 14, 0.8, 'On its way', 'It is the step after the demo, which is the big ocean next door and can be played today.');

    // ---- Things that exist only as outlines ----
    const line = (m, pts, t = 0.045) => pts.slice(1).forEach((p, i) => m.beam(pts[i], p, t));
    const frame = (m, w, h, d) => { const a = w / 2, b = d / 2, q = [[-a, b], [a, b], [a, -b], [-a, -b], [-a, b]]; line(m, q.map(([x, z]) => [x, 0.03, z])); line(m, q.map(([x, z]) => [x, h, z])); for (const [x, z] of q.slice(1)) line(m, [[x, 0, z], [x, h, z]]); };
    const hoop = (m, r, y, n = 8) => line(m, Array.from({ length: n + 1 }, (_, i) => [Math.sin((i / n) * 6.2832) * r, y, Math.cos((i / n) * 6.2832) * r]));
    const lighthouse = (m) => { m.mat('blue', 1, 0.95); hoop(m, 0.42, 0.03); hoop(m, 0.3, 1); hoop(m, 0.22, 1.9); hoop(m, 0.3, 2.0); for (let i = 0; i < 4; i++) { const a = i * 1.5708, p = (r, y) => [Math.sin(a) * r, y, Math.cos(a) * r]; line(m, [p(0.42, 0), p(0.22, 1.9), p(0.3, 2), [0, 2.4, 0]]); } m.at(0, 2.05, 0).mat('cyan', 0.5, 0.95).ball(0.09, 5); };
    const home = (m) => { m.mat('blue', 1, 0.95); frame(m, 0.8, 0.5, 1); for (const z of [-0.5, 0.5]) line(m, [[-0.4, 0.5, z], [0, 0.95, z], [0.4, 0.5, z]]); line(m, [[0, 0.95, -0.5], [0, 0.95, 0.5]]); };
    S.put(-22, 150, 0, 1.5, lighthouse);
    S.put(34, -128, 0, 1.5, (m) => {
      m.mat('blue', 1, 0.95); hoop(m, 0.62, 0.2, 12); hoop(m, 0.62, 0.05, 12);
      for (let i = 0; i < 6; i++) {
        m.push().turn('y', i * 60).at(0, 0, 1.15);
        line(m, [[-0.16, 0.04, -0.3], [0.16, 0.04, -0.3], [0.16, 0.04, 0.2], [0, 0.04, 0.42], [-0.16, 0.04, 0.2], [-0.16, 0.04, -0.3]]);
        line(m, [[0, 0, 0], [0, 0.75, 0], [0, 0.15, -0.28]]);
        m.pop();
      }
    });
    for (const [la, lo, h] of [[-48, 78, 10], [-53, 92, 60], [-44, 95, -30], [44, 126, 30], [-30, -78, 15], [-36, -68, 70]]) S.put(la, lo, h, 1.35, home);
    S.spot('drawing', 34, -128, 1, 'Still on paper', 'Past the edge there is only the drawing: a round table, six boats, and where the coast might go.');
    S.spot('outline', -22, 150, 2.6, 'A light for later', 'Nothing here is switched on. Come back when the lines have been filled in.');
    // The pen: small lights running along the grid, drawing it again and again.
    for (const [i, [axis, sp]] of [[[0, 1, 0], 9], [[1, 0, 0], -8], [[0.7071, 0, 0.7071], 7]].entries())
      S.mover((m) => m.mat('cyan', 0.6, 0.95).box(0.13, 0.05, 0.13).push().at(0, 0, -0.24).box(0.08, 0.04, 0.2).at(0, 0, -0.26).box(0.05, 0.03, 0.18).pop(), (t) => {
        const a = (t * sp + i * 120) * RAD, p = i ? [0, 1, 0] : [0, 0, 1], up = spin(p, axis, a), fwd = mulS(cross(axis, up), Math.sign(sp));
        return compose(mulS(up, S.R * 0.992), [cross(up, fwd), up, fwd], S.k);
      });
  },
};
