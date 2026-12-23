// One world on the graphics card: its painted ball, its scenery, and how it turns.
import { bake } from './bake.js';
import { Scene } from './scene.js';
import { RAD, spin, mul, compose, norm, cross, sub } from './math.js';

export class World {
  constructor(recipe) {
    this.recipe = recipe;
    this.id = recipe.id;
    this.R = recipe.R;
    this.pos = [0, 0, 0];
    this.phase = 0;
    this.scale = 1;
    this.axes = [
      [1, 0, 0],
      [0, 1, 0],
      [0, 0, 1],
    ];
    this.ready = false;
  }
  /** Paint and build, a slice at a time. */
  *load(r, W = 512) {
    const rec = this.recipe,
      S = new Scene(rec);
    if (rec.build) rec.build(S);
    yield 0;
    if (rec.surface) {
      const map = yield* bake(rec, W, W / 2, rec.cloud ? S.spots : []);
      this.tex = {
        a: r.image(map.W, map.H, map.a, { repeat: true }),
        b: r.image(map.W, map.H, map.b, { repeat: true }),
      };
      yield 1;
    }
    this.spots = S.spots;
    this.scenery = S.mesh.i.length ? r.upload(S.mesh) : null;
    this.movers = S.movers.map((m) => ({ ...m, mesh: r.upload(m.mesh) }));
    this.ready = true;
  }
  /** Where it is turned to at time t: a tilted axis that itself goes slowly round, like a top's. */
  turn(t) {
    const { tilt = 18, day = 60, precess = 90, turned = 0 } = this.recipe;
    const p = (t / precess) * 2 * Math.PI + this.phase,
      a = tilt * RAD;
    const y = [Math.sin(a) * Math.sin(p), Math.cos(a), Math.sin(a) * Math.cos(p)];
    const x0 = norm(cross(y, [0, 0, 1])),
      s = (day ? (t / day) * 2 * Math.PI : 0) + turned * RAD + (this.spinBy || 0);
    const x = spin(x0, y, s);
    this.axes = [x, y, cross(x, y)];
    this.m = compose(this.pos, this.axes, this.scale);
    return this;
  }
  /** How much further to turn so that place n faces `yaw` at time t. */
  facing(n, yaw, t) {
    this.turn(t);
    const p = sub(this.place(n), this.pos),
      d = yaw - Math.atan2(p[0], p[2]);
    return Math.atan2(Math.sin(d), Math.cos(d));
  }
  /** A place on the ball (unit vector) in the world. */
  place(n, h = 0) {
    const [x, y, z] = this.axes,
      r = (this.R + h) * this.scale;
    return [0, 1, 2].map((k) => this.pos[k] + (x[k] * n[0] + y[k] * n[1] + z[k] * n[2]) * r);
  }
  draw(r, t, sun, { lod = 0, detail = true } = {}) {
    if (!this.ready) return;
    const c = this.recipe,
      R = this.R * this.scale,
      base = { sun, mid: this.pos, R, air: c.air ?? 0.8, amb: c.amb };
    if (c.surface)
      r.ball({
        ...base,
        R: this.R,
        m: this.m,
        tex: this.tex,
        relief: c.relief ?? 1,
        cloud: c.cloud,
        cloudTurn: t * 0.0016,
        lod,
        lamp: c.lamp,
      });
    if (detail && this.ready) {
      const ball = c.surface ? R : 0;
      if (this.scenery)
        r.model({ ...base, R: ball, mesh: this.scenery, m: this.m, sway: c.sway || 0 });
      for (const o of this.movers) {
        let m = o.pose(t);
        if (o.rotor) m = mul(m, wheel(o.rotor[0], t * o.rotor[1] * RAD));
        r.model({
          ...base,
          R: ball,
          mesh: o.mesh,
          m: mul(this.m, m),
          lift: o.lift,
          twoSided: o.twoSided,
        });
      }
    }
    if (c.cloud && !r.casting)
      r.cloudShell({
        ...base,
        R: this.R,
        m: this.m,
        tex: this.tex,
        cloud: c.cloud,
        cloudMat: c.cloudMat,
        cloudTop: c.cloudTop,
        cloudTurn: t * 0.0016,
        lod,
      });
  }
}
/** Turning in the xy plane round a hub h up. */
const wheel = (h, a) => {
  const c = Math.cos(a),
    s = Math.sin(a);
  return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, s * h, h - c * h, 0, 1]);
};
