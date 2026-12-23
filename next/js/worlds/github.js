// The GitHub relay: a round dark probe that trails its cables. Its wings are a year of small
// green squares, and the aerial on top splits, and joins up again.
import { blink, hash2, mark, turned } from './resume.js';

export default {
  id: 'github', station: true, R: 1.5, size: 1, space: 'home', tilt: 18, day: 46, precess: 60, turned: 25, air: 0,
  build(S) {
    const m = S.mesh;
    m.mat('slate', -0.7).ball(0.5, 12).mat('steel', -0.4).ring(0.5, 0.045, 16, 4);
    m.push().at(0, 0.06, 0.02).turn('x', 90).at(0, 0.4, 0).mat('stone', 0.4).lathe([[0.31, 0], [0.27, 0.1], [0, 0.12]], 10).at(0, 0.121, 0).mat('ink', 0.4).cyl(0.2, 0.01, 10).pop();
    for (const s of [-1, 1]) m.push().at(s * 0.085, 0.03, 0.56).mat('cyan', 0.8, 0.95).box(0.07, 0.09, 0.02).pop();
    // ---- The year, seven days deep ----
    for (const s of [-1, 1]) {
      m.mat('steel', -0.6).beam([s * 0.5, 0, 0], [s * 1.46, 0, 0], 0.05);
      m.push().at(s * 1.05, 0, 0).turn('x', 62).mat('ink', 0.6).box(0.8, 0.03, 0.72);
      for (let i = 0; i < 8; i++) for (let j = 0; j < 7; j++) {
        const h = hash2(i + (s > 0 ? 8 : 0), j), on = h > 0.86;
        m.push().at(i * 0.096 - 0.336, 0.03, j * 0.098 - 0.294).mat(h < 0.3 ? 'slate' : 'green', h < 0.3 ? -0.8 : on ? 1 : h * 3 - 2.6, on ? 0.95 : 0).box(0.078, 0.012, 0.08).pop();
      }
      m.pop();
    }
    // ---- The aerial: a branch leaves the trunk and is merged ----
    const g = (x, y) => [x, y, 0];
    m.mat('white', -0.4).beam(g(0, 0.48), g(0, 1.42), 0.045).mat('green', 0.2).beam(g(0, 0.68), g(0.24, 0.86), 0.04).beam(g(0.24, 0.86), g(0.24, 1.08), 0.04).beam(g(0.24, 1.08), g(0, 1.26), 0.04);
    for (const [x, y, c] of [[0, 0.68, 'white'], [0.24, 0.97, 'green'], [0, 1.26, 'white'], [0, 0.97, 'white']]) m.push().at(x, y, 0).mat(c, 0.4).ball(0.066, 6).pop();
    // ---- Cables, trailing ----
    for (let i = 0; i < 5; i++) S.mover((c) => {
      let y = 0, z = 0;
      for (let k = 0; k < 4; k++) { const y1 = y - 0.15, z1 = z + [0.09, 0.05, -0.02, -0.07][k]; c.mat('slate', -0.4 - k * 0.1).beam([0, y, z], [0, y1, z1], 0.085 - k * 0.014); y = y1; z = z1; }
      c.push().at(0, y, z).mat(i % 2 ? 'cyan' : 'green', 0.6, 0.95).box(0.05, 0.05, 0.05).pop();
    }, S.part((t) => turned(i * 72 + 36 + Math.sin(t * 0.7 + i) * 7), (t) => ({ at: [0, -0.4, 0.2], turn: { x: -14 + 9 * Math.sin(t * 0.9 + i * 1.3) } })));
    S.mover((b) => b.mat('gold', 0.8, 0.95).box(0.08, 0.08, 0.08), blink([0, 1.42, 0], 1.9, 0.45));
    mark(S, 'github', [0, 1.6, 0], 'GitHub', 'Where the projects live.');
  },
};
