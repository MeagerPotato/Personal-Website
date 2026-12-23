// The camera: always on its way from where it is to where it should be, never cut. What a hand does to
// it comes on top of that, at once: a globe that follows the pointer late feels heavy.
import { clamp, RAD } from './math.js';

/** A spring with no overshoot. s: { x, v }. */
export function follow(s, to, time, dt) {
  const w = 2 / time,
    x = w * dt,
    k = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x),
    d = s.x - to,
    j = (s.v + w * d) * dt;
  s.v = (s.v - w * j) * k;
  s.x = to + (d + j) * k;
  return s.x;
}
const near = (a, to) => to + Math.round((a - to) / (2 * Math.PI)) * 2 * Math.PI;

export class Camera {
  constructor() {
    this.s = null;
    this.hand = { yaw: 0, pitch: 0, x: 0, z: 0, zoom: { x: 0, v: 0 } };
  }
  /** By how much the visitor has turned, slid and zoomed the view: `by` is app.turn. */
  held(by, dt, cut) {
    const h = this.hand;
    for (const k of ['yaw', 'pitch', 'x', 'z']) h[k] = by[k];
    if (cut) h.zoom = { x: Math.log(by.zoom), v: 0 };
    else follow(h.zoom, Math.log(by.zoom), 0.09, dt); // a wheel turns in notches
  }
  /** Let go of all that: from where it is now, it glides back by itself. */
  release() {
    const { s, hand: h } = this;
    if (!s) return;
    s.x.x += h.x;
    s.z.x += h.z;
    s.yaw.x += h.yaw;
    s.pitch.x += h.pitch;
    s.dist.x += h.zoom.x;
    this.hand = { yaw: 0, pitch: 0, x: 0, z: 0, zoom: { x: 0, v: 0 } };
  }
  /**
   * to: { at, dist, yaw, pitch, fov, shift }. time: about how long it takes to get there; `quick`
   * and `swing` are the same for the place it looks at and for the way it turns.
   */
  step(to, time, dt, cut = false) {
    const goal = {
      x: to.at[0],
      y: to.at[1],
      z: to.at[2],
      dist: Math.log(to.dist),
      yaw: to.yaw,
      pitch: to.pitch,
      fov: to.fov,
      sx: to.shift[0],
      sy: to.shift[1],
    };
    if (!this.s || cut)
      this.s = Object.fromEntries(Object.entries(goal).map(([k, x]) => [k, { x, v: 0 }]));
    const s = this.s,
      h = this.hand;
    goal.yaw = near(s.yaw.x, goal.yaw); // the short way round
    const pace = { x: to.quick, y: to.quick, z: to.quick, yaw: to.swing, fov: 0.5 };
    for (const k in goal) follow(s[k], goal[k], pace[k] || time, dt);
    this.at = [s.x.x + h.x, s.y.x, s.z.x + h.z];
    const d = Math.exp(s.dist.x + h.zoom.x),
      p = clamp(s.pitch.x + h.pitch, -80 * RAD, 88 * RAD),
      yaw = s.yaw.x + h.yaw,
      c = Math.cos(p);
    this.dist = d;
    this.eye = [
      this.at[0] + Math.sin(yaw) * c * d,
      this.at[1] + Math.sin(p) * d,
      this.at[2] + Math.cos(yaw) * c * d,
    ];
    this.fov = s.fov.x;
    this.shift = [s.sx.x, s.sy.x];
    this.yaw = yaw;
    return this;
  }
}
