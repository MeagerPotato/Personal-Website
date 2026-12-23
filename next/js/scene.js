// Stands things on a world. Everything that never moves becomes one mesh, so a whole planet's
// scenery is one draw; what moves gets a mesh of its own and a function of time.
import { Mesh } from './mesh.js';
import { groundAt } from './bake.js';
import { latLon, standing, mulS, dot, RAD, compose, spin, mul } from './math.js';
import { rng } from './noise.js';

const BIG = 1.36,
  FEWER = 0.42;

export class Scene {
  constructor(world) {
    this.world = world;
    this.R = world.R;
    // How big a house is: a little too big for its planet, so that it can be read from the ship.
    this.k = world.surface ? (world.size ?? world.R * 0.062) * BIG : world.size;
    this.mesh = new Mesh();
    this.movers = [];
    this.spots = []; // named landmarks: { id, title, text, lat, lon, up, h }
    this.todo = []; // the drawing itself waits, so that it can be done a little at a time
    this.fronts = []; // where things stand and which way they face
  }
  *work() {
    for (const f of this.todo) {
      f();
      yield 0;
    }
  }
  ground(n) {
    return groundAt(this.world, n);
  }
  /** Draw `fn(mesh)` standing at lat, lon; heading 0 faces its +z south, 90 west. */
  put(lat, lon, heading, scale, fn, sink = 0) {
    this.fronts.push([latLon(lat, lon), heading]);
    this.todo.push(() => this.putAt(latLon(lat, lon), heading, scale, fn, sink));
    return this;
  }
  putAt(n, heading, scale, fn, sink = 0) {
    const m = this.mesh,
      r = this.R * (1 + this.ground(n).h) - sink;
    m.push()
      .frame(standing(n, heading), mulS(n, r))
      .scale(scale * this.k);
    fn(m);
    m.pop();
  }
  /** Try `count` random places in a cap; `where(ground, n)` says yes or no. */
  scatter(
    {
      count,
      seed = 1,
      lat = 0,
      lon = 0,
      reach = 180,
      where = () => true,
      size = [0.8, 1.2],
      sink = 0,
    },
    fn,
  ) {
    this.todo.push(() => this.sow({ count, seed, lat, lon, reach, where, size, sink }, fn));
    return this;
  }
  sow({ count, seed, lat, lon, reach, where, size, sink }, fn) {
    const r = rng(seed),
      mid = latLon(lat, lon),
      cr = Math.cos(reach * RAD);
    const [x, , z] = standing(mid, 0);
    for (let i = 0; i < Math.ceil(count * (count > 30 ? FEWER : 1)); i++) {
      const c = 1 - r() * (1 - cr),
        s = Math.sqrt(1 - c * c),
        a = r() * Math.PI * 2;
      const n = [0, 1, 2].map((k) => mid[k] * c + (x[k] * Math.cos(a) + z[k] * Math.sin(a)) * s);
      const g = this.ground(n),
        roll = r(),
        k = size[0] + (size[1] - size[0]) * r(),
        h = r() * 360;
      if (where(g, n, roll)) this.putAt(n, h, k, (m) => fn(m, roll, g), sink);
    }
  }
  /**
   * A landmark people can point at. `face`: the heading it is looked at from; without one, the front
   * of whatever stands there.
   */
  spot(id, lat, lon, h, title, text, face) {
    const up = latLon(lat, lon);
    if (face === undefined) {
      const [d, a] = this.fronts.reduce(
        (p, [n, a]) => (dot(n, up) > p[0] ? [dot(n, up), a] : p),
        [0.99, 0],
      );
      face = d > 0.99 ? a : 0;
    }
    this.spots.push({ id, lat, lon, up, h: h * this.k, title, text, face });
    return this;
  }
  /** Something that moves: draw it round its own origin, `pose(t)` gives a matrix on the ball. */
  mover(fn, pose, o = {}) {
    const mesh = new Mesh();
    this.todo.push(() => fn(mesh));
    this.movers.push({ mesh, pose, ...o });
    return this;
  }
  /** A pose that circles: a great circle through `from` heading `heading`, `height` above the ground. */
  circle(lat, lon, heading, height, degPerSec, { bank = 0, bob = 0, scale = 1 } = {}) {
    const n0 = latLon(lat, lon),
      [, , z] = standing(n0, heading),
      axis = [
        n0[1] * z[2] - n0[2] * z[1],
        n0[2] * z[0] - n0[0] * z[2],
        n0[0] * z[1] - n0[1] * z[0],
      ];
    return (t) => {
      const a = t * degPerSec * RAD,
        up = spin(n0, axis, a),
        fwd = spin(z, axis, a),
        side = axis;
      const r = this.R + height + Math.sin(t * 1.7) * bob;
      const u = bank ? spin(up, fwd, bank * RAD) : up,
        s = bank ? spin(side, fwd, bank * RAD) : side;
      return compose(mulS(up, r), [s, u, fwd], scale * this.k);
    };
  }
  /** Loops round over one place, `reach` out and `height` up. */
  hover(lat, lon, height, reach, degPerSec, { scale = 1, bob = 0.1, bank = 0 } = {}) {
    const n = latLon(lat, lon),
      [x, , z] = standing(n, 0),
      r = this.R * (1 + this.ground(n).h) + height;
    return (t) => {
      const a = t * degPerSec * RAD,
        c = Math.cos(a),
        s = Math.sin(a),
        out = [0, 1, 2].map((k) => x[k] * c + z[k] * s),
        fwd = [0, 1, 2].map((k) => z[k] * c - x[k] * s);
      const up = bank ? spin(n, fwd, -bank * RAD) : n,
        side = bank ? spin(out, fwd, -bank * RAD) : out;
      return compose(
        [0, 1, 2].map((k) => n[k] * (r + Math.sin(t * 2.1) * bob) + out[k] * reach),
        [side, up, fwd],
        scale * this.k,
      );
    };
  }
  /** Standing still, but free to turn or bob: `f(t)` gives { turn, lift, scale }. */
  stand(lat, lon, heading, f = () => ({}), scale = 1) {
    this.fronts.push([latLon(lat, lon), heading]);
    const n = latLon(lat, lon),
      r = this.R * (1 + this.ground(n).h);
    return (t) => {
      const { turn = 0, lift = 0, scale: k = 1 } = f(t);
      return compose(mulS(n, r + lift), standing(n, heading + turn), scale * k * this.k);
    };
  }
  /** A part of something that moves: `f(t)` gives { at, turn: { x, y, z } in degrees, scale } in its frame. */
  part(pose, f) {
    return (t) => mul(pose(t), local(f(t)));
  }
}
/** A small matrix from a place, turns (z, then x, then y) and a scale. */
export function local({ at = [0, 0, 0], turn = {}, scale = 1 }) {
  let ax = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  for (const [k, u] of [
    ['z', 2],
    ['x', 0],
    ['y', 1],
  ])
    if (turn[k]) ax = ax.map((v) => spin(v, [+(u === 0), +(u === 1), +(u === 2)], turn[k] * RAD));
  const s = Array.isArray(scale) ? scale : [scale, scale, scale];
  return new Float32Array([
    ...ax[0].map((v) => v * s[0]),
    0,
    ...ax[1].map((v) => v * s[1]),
    0,
    ...ax[2].map((v) => v * s[2]),
    0,
    ...at,
    1,
  ]);
}
/** 0..1, highest at the place itself. */
export const near = (n, at, deg) => {
  const d = Math.acos(Math.min(1, Math.max(-1, dot(n, at)))) / RAD / deg;
  return d >= 1 ? 0 : (1 - d * d) * (1 - d * d);
};
