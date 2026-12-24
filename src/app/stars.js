import { M } from './palette.js';
import { rng } from './noise.js';
/** An endless block of stars. */
export function stars(r, n = 1500, seed = 12) {
  const d = r.dots(n),
    k = rng(seed);
  for (let i = 0; i < n; i++) {
    const big = k(),
      warm = k();
    d.data.set(
      [
        k(),
        k(),
        k(),
        big > 0.985 ? 5 : big > 0.94 ? 3 : 1,
        M[warm > 0.86 ? 'gold' : warm > 0.72 ? 'cyan' : warm > 0.62 ? 'pink' : 'cloud'],
        big > 0.94 ? 6.4 : 2.6 + k() * 3,
        big > 0.94 ? 0.6 : 0.27,
        k(),
      ],
      i * 8,
    );
  }
  return r.fill(d);
}
/** The same block as lines, for `renderer.streaks`: two triangles each. A corner is 2 x end + side. */
export function streaks(r, stars) {
  const n = stars.data.length / 8,
    corners = [0, 3, 1, 0, 2, 3],
    d = r.dots(n * 6);
  for (let i = 0; i < n * 6; i++) {
    const k = Math.floor(i / 6) * 8;
    d.data.set(stars.data.subarray(k, k + 8), i * 8);
    d.data[i * 8 + 3] = corners[i % 6];
  }
  return r.fill(d);
}
