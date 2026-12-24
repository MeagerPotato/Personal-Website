// The rocket: how it looks, how it flies by hand, and how it flies itself.
import {
  clamp,
  smooth,
  ease,
  lerp,
  norm,
  dot,
  sub,
  cross,
  len,
  mad,
  mulS,
  add,
  spin,
  compose,
} from './math.js';

/** Nose along +z, about three units long. */
export function hull(m) {
  m.push().turn('x', 90);
  m.mat('white', 0.3).lathe(
    [
      [0.3, -1.1],
      [0.46, -0.6],
      [0.5, 0.1],
      [0.4, 0.75],
    ],
    10,
  );
  m.mat('red', 0.2)
    .lathe(
      [
        [0.4, 0.75],
        [0.24, 1.2],
        [0, 1.55],
      ],
      10,
    )
    .mat('red', -0.2)
    .lathe(
      [
        [0.475, -0.42],
        [0.5, -0.25],
        [0.505, -0.1],
      ],
      10,
    );
  m.mat('iron').lathe(
    [
      [0.36, -1.36],
      [0.24, -1.05],
      [0, -1.05],
    ],
    10,
  );
  m.pop();
  m.push().at(0, 0.36, 0.42).turn('x', 20).mat('cyan', 0.6).box(0.42, 0.26, 0.6, 0.6).pop();
  for (const [a, k] of [
    [0, 1],
    [120, 1],
    [240, 1],
  ])
    m.push()
      .turn('z', a)
      .mat('red', k ? -0.1 : 0)
      .turn('y', 90)
      .slab(
        [
          [1.25, 1.02],
          [1.15, 0.42],
          [0.1, 0.42],
          [0.72, 1.02],
        ],
        0.12,
      )
      .pop();
}
export function flame(m) {
  m.push()
    .turn('x', -90)
    .mat('gold', 0.8, 0.95)
    .lathe(
      [
        [0.26, 0],
        [0.3, 0.35],
        [0.14, 1.1],
        [0, 1.9],
      ],
      8,
    )
    .pop();
}

const TOP = 40,
  BOOST = 88;
export class Ship {
  constructor(pos, heading = 0) {
    this.pos = pos;
    this.vel = [0, 0, 0];
    this.heading = heading; // radians, 0 along +z
    this.bank = 0;
    this.pitch = 0;
    this.thrust = 0;
    this.trip = null;
    this.ring = null; // { id, a } while it circles a body
  }
  get speed() {
    return len(this.vel);
  }
  get fwd() {
    return [Math.sin(this.heading), 0, Math.cos(this.heading)];
  }
  /** by: { turn -1..1, thrust 0..1, brake, boost, aim: heading to turn to, or null } */
  fly(dt, by, solid) {
    this.ring = null;
    let turn = by.turn;
    if (by.aim != null) {
      let d = by.aim - this.heading;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      turn = clamp(d * 3.4, -1, 1);
    }
    this.heading += turn * 2.5 * dt * (0.7 + 0.3 * clamp(this.speed / 24));
    this.bank += (-turn * 0.62 - this.bank) * ease(8, dt);
    this.pitch += (0 - this.pitch) * ease(4, dt);
    const top = by.boost ? BOOST : TOP,
      f = this.fwd,
      along = this.vel[0] * f[0] + this.vel[2] * f[2];
    const want = by.brake ? 0 : by.thrust * top,
      rate = by.brake ? 3.4 : want > along ? 2.6 : 0.8;
    const v = along + (want - along) * ease(rate, dt);
    // What slides sideways dies out, so that it goes where it points, with a little drift.
    const side = [this.vel[0] - f[0] * along, 0, this.vel[2] - f[2] * along].map(
      (s) => s * Math.exp(-2.4 * dt),
    );
    this.vel = [f[0] * v + side[0], this.vel[1], f[2] * v + side[2]];
    // Back to the plane the planets are in.
    this.vel[1] += (-this.pos[1] * 2.2 - this.vel[1] * 2.6) * dt;
    this.pos = mad(this.pos, this.vel, dt);
    for (const { p, r } of solid) {
      const d = [this.pos[0] - p[0], 0, this.pos[2] - p[2]],
        l = Math.hypot(d[0], d[2]) || 1,
        over = r - l;
      if (over > 0) {
        const n = [d[0] / l, 0, d[2] / l],
          into = this.vel[0] * n[0] + this.vel[2] * n[2];
        this.pos = mad(this.pos, n, over * ease(9, dt));
        if (into < 0) this.vel = mad(this.vel, n, -into * ease(8, dt));
      }
    }
    this.thrust += ((by.brake ? 0 : by.thrust * (by.boost ? 1.5 : 1)) - this.thrust) * ease(8, dt);
  }
  /** Set off for `id`. `goal(t)` gives the ring it will circle: { mid, r, normal axes } at time t. */
  go(id, goal, t) {
    const g = goal(t),
      far = len(sub(g.mid, this.pos)),
      long = clamp(1.05 + far / 330, 1.25, 2.7);
    const from = this.pos.slice(),
      out = norm([from[0] - g.mid[0], 0, from[2] - g.mid[2]]);
    // Come in along the ring, on the side we arrive from.
    const a0 = Math.atan2(dot(out, g.x), dot(out, g.z)) + 0.75;
    this.trip = {
      id,
      goal,
      t0: t,
      long,
      from,
      v0: mulS(this.vel, 1),
      a: a0,
      far,
      rise: Math.min(46, far * 0.13),
    };
    this.ring = null;
  }
  /** Fly the trip. Returns how far along it is, 0..1. */
  follow(t, dt, solid) {
    const k = this.trip,
      s = clamp((t - k.t0) / k.long),
      was = this.pos;
    const e = s < 0.5 ? 4 * s ** 3 : 1 - 4 * (1 - s) ** 3,
      soft = lerp(smooth(0, 1, s), e, clamp(k.far / 160));
    const end = ringAt(k.goal(k.t0 + k.long), k.a),
      tan = ringAt(k.goal(k.t0 + k.long), k.a + 0.02);
    const dir = norm(sub(tan, end)),
      m = k.far * 0.55;
    // A curve that leaves the way we were going and arrives along the ring.
    const u = soft,
      u2 = u * u,
      u3 = u2 * u,
      h0 = 2 * u3 - 3 * u2 + 1,
      h1 = u3 - 2 * u2 + u,
      h3 = u3 - u2;
    const v0 =
      len(k.v0) > 1
        ? mulS(norm(k.v0), Math.min(m, 60))
        : mulS(this.fwd0 || (this.fwd0 = this.fwd), Math.min(m, 24));
    let p = [0, 1, 2].map((i) => k.from[i] * h0 + v0[i] * h1 + end[i] * (1 - h0) + dir[i] * m * h3);
    p[1] += Math.sin(Math.PI * u) * k.rise;
    // Round whatever is in the way.
    const w = smooth(0, 0.25, s) * smooth(1, 0.75, s);
    for (const b of solid) {
      const d = sub(p, b.p),
        l = len(d) || 1;
      // From two radii out it bends away, ever more, and never comes closer than one.
      if (b.id !== k.id && l < b.r * 2) p = mad(p, d, ((b.r + (l * l) / (4 * b.r)) / l - 1) * w);
    }
    this.pos = p;
    this.steer(was, dt);
    this.thrust +=
      ((s < 0.62 ? 1.25 + 0.5 * clamp(k.far / 300) : 0.25) - this.thrust) * ease(7, dt);
    if (s >= 1) {
      this.ring = { id: k.id, goal: k.goal, a: k.a };
      this.trip = this.fwd0 = null;
    }
    return s;
  }
  /** Go round what it is at. */
  circle(t, dt) {
    const was = this.pos,
      g = this.ring.goal(t);
    this.ring.a += (dt * 2 * Math.PI) / g.period;
    this.pos = ringAt(g, this.ring.a);
    this.steer(was, dt);
    this.thrust += (0.35 - this.thrust) * ease(4, dt);
  }
  /** Point along the way it has just gone. */
  steer(was, dt) {
    const v = mulS(sub(this.pos, was), 1 / Math.max(dt, 1e-3)),
      flat = Math.hypot(v[0], v[2]);
    this.vel = v;
    if (flat < 0.05) return;
    const h = Math.atan2(v[0], v[2]),
      d = Math.atan2(Math.sin(h - this.heading), Math.cos(h - this.heading));
    this.heading += d * ease(12, dt);
    this.bank += (clamp(-d * 3, -0.9, 0.9) - this.bank) * ease(4, dt);
    this.pitch += (Math.atan2(v[1], flat) - this.pitch) * ease(8, dt);
  }
  matrix(scale = 1, bob = 0) {
    let z = [
      Math.sin(this.heading) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      Math.cos(this.heading) * Math.cos(this.pitch),
    ];
    const x = norm(cross([0, 1, 0], z)),
      y = cross(z, x);
    return compose(
      add(this.pos, [0, bob, 0]),
      [spin(x, z, this.bank), spin(y, z, this.bank), z],
      scale,
    );
  }
}
/** A place on a ring: { mid, r, x, z: two axes across it }. */
export const ringAt = (g, a) =>
  [0, 1, 2].map((i) => g.mid[i] + (g.x[i] * Math.sin(a) + g.z[i] * Math.cos(a)) * g.r);
