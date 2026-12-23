// How work that has not started yet looks: a world still being drawn. Most of the ball is dark
// and carries only its grid of latitude and longitude; one patch of it is already finished ground.
import { fbm } from '../noise.js';
import { RAD, latLon } from '../math.js';
import { near } from '../scene.js';

/** 0 where nothing is built, 1 on finished ground, by angle from `at` (radius in degrees). */
export const built = (n, at, deg) => {
  const k = near(n, at, deg);
  return k && k + fbm(n, 3.2, 4, 31) * 0.5;
};
/** The unbuilt part. Returns false once there is finished ground here. */
export function grid(n, s, k, step = 12) {
  if (k > 0.2) return false;
  const lat = Math.asin(n[1]) / RAD, lon = Math.atan2(n[0], n[2]) / RAD, c = Math.cos(lat * RAD);
  const every = c < 0.35 ? step * 3 : step, a = Math.abs(((lon % every) + every * 1.5) % every - every / 2) * c, b = Math.abs(((lat % step) + step * 1.5) % step - step / 2);
  s.h = -0.012;
  if (k > 0.16) { s.mat = 'cyan'; s.glow = 1; return true; } // the edge being drawn right now
  if (a < 0.45 || b < 0.45) { s.mat = 'blue'; s.tone = -1.3; s.glow = a < 0.45 && b < 0.45 ? 1 : 0; return true; }
  s.mat = 'ink';
  s.tone = fbm(n, 9, 2, 5) * 1.2 - 2.2;
  return true;
}
/** A tower crane, about three houses tall. Its arm is a mover: see fish-online.js. */
export const mast = (m, h = 1.8) => {
  for (const [x, z] of [[-0.08, -0.08], [0.08, -0.08], [0.08, 0.08], [-0.08, 0.08]]) m.mat('gold').beam([x, 0, z], [x, h, z], 0.035);
  for (let y = 0.1; y < h; y += 0.22) m.mat('gold', -0.5).beam([-0.08, y, 0.08], [0.08, y + 0.18, 0.08], 0.025).beam([0.08, y, -0.08], [0.08, y + 0.18, 0.08], 0.025).beam([-0.08, y, -0.08], [-0.08, y + 0.18, 0.08], 0.025);
};
export const arm = (m, reach = 1.3) => {
  m.mat('gold').box(0.2, 0.16, 0.2).push().at(0, 0.16, 0).beam([0, 0, 0], [0, 0.34, 0], 0.05).pop();
  m.beam([-0.5, 0.16, 0], [reach, 0.16, 0], 0.07).mat('gold', -0.4).beam([0, 0.5, 0], [reach * 0.85, 0.2, 0], 0.025).beam([0, 0.5, 0], [-0.45, 0.2, 0], 0.025);
  m.push().at(-0.48, 0, 0).mat('stone').box(0.2, 0.2, 0.2).pop().push().at(reach, 0.22, 0).mat('red', 0, 0.95).ball(0.035, 4).pop();
  m.mat('ink').beam([reach * 0.75, 0.16, 0], [reach * 0.75, -0.7, 0], 0.016);
};
export const at = latLon;
