// How work that has not started yet looks: a world still being drawn. Most of the ball is dark
// and carries only its grid of latitude and longitude; one patch of it is already finished ground.
import { fbm } from '../noise.js';
import { RAD, latLon } from '../math.js';
import { near } from '../scene.js';

/** 0 where nothing is built, 1 on finished ground, by angle from `at` (radius in degrees). */
export const built = (n, at, deg) => {
  const k = near(n, at, deg);
  return k && k + fbm(n, 2.6, 2, 31) * 0.5;
};
/** The unbuilt part. Returns false once there is finished ground here. */
export function grid(n, s, k, step = 20) {
  if (k > 0.2) return false;
  // Cells much smaller than 20 degrees would be all line.
  step = Math.max(step, 18);
  const lat = Math.asin(n[1]) / RAD,
    lon = Math.atan2(n[0], n[2]) / RAD,
    c = Math.cos(lat * RAD),
    off = (v, by) => Math.abs(v - Math.round(v / by) * by);
  const top = 90 - step,
    every = Math.abs(lat) > top - 1 ? 360 / Math.round(120 / step) : step; // fewer lines meet at the poles
  const a = Math.abs(lat) > 86 ? 9 : off(lon, every) * c,
    b = Math.abs(lat) > top + 2 ? 9 : off(lat, step);
  s.h = -0.012;
  if (k > 0.14) {
    s.mat = 'cyan';
    s.glow = 1;
    return true;
  } // the edge being drawn right now
  if (Math.abs(lat) <= top && off(lon, step) * c + off(lat, step) < 2.6) {
    s.mat = 'cyan';
    s.tone = -0.8;
    return true;
  } // a pin where two lines cross
  if (a < 0.95 || b < 0.95) {
    s.mat = 'blue';
    s.tone = -1;
    return true;
  }
  s.mat = 'ink';
  s.tone = -2;
  return true;
}
/** A tower crane, about three houses tall. Its arm is a mover: see sports-analysis.js. */
export const mast = (m, h = 1.8) => {
  for (const [x, z] of [
    [-0.11, -0.11],
    [0.11, -0.11],
    [0.11, 0.11],
    [-0.11, 0.11],
  ])
    m.mat('gold').beam([x, 0, z], [x, h, z], 0.08);
  for (let y = 0.1, i = 0; y < h - 0.2; y += 0.4, i++)
    for (const z of [-0.11, 0.11])
      m.mat('gold', -0.7).beam(
        [i % 2 ? 0.11 : -0.11, y, z],
        [i % 2 ? -0.11 : 0.11, y + 0.4, z],
        0.06,
      );
};
export const arm = (m, reach = 1.3) => {
  m.mat('gold')
    .box(0.32, 0.24, 0.32)
    .push()
    .at(0, 0.24, 0)
    .beam([0, 0, 0], [0, 0.36, 0], 0.1)
    .pop();
  m.beam([-0.6, 0.2, 0], [reach, 0.2, 0], 0.13)
    .mat('gold', -0.6)
    .beam([0, 0.58, 0], [reach * 0.85, 0.24, 0], 0.055)
    .beam([0, 0.58, 0], [-0.55, 0.24, 0], 0.055);
  m.push()
    .at(-0.56, -0.02, 0)
    .mat('stone')
    .box(0.3, 0.3, 0.3)
    .pop()
    .push()
    .at(reach, 0.3, 0)
    .mat('red', 0, 0.95)
    .ball(0.08, 5)
    .pop();
  m.mat('steel').beam([reach * 0.75, 0.2, 0], [reach * 0.75, -0.7, 0], 0.045);
};
export const at = latLon;
