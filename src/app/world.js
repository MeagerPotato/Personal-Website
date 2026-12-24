// One world on the graphics card: its painted ball, its scenery, and how it turns.
import { Scene } from './scene.js';
import {
  RAD,
  spin,
  mul,
  compose,
  norm,
  cross,
  sub,
  add,
  mulS,
  clamp,
  smooth,
  ease,
  standing,
  quat,
  slerp,
  axesOf,
} from './math.js';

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
  /** Onto the graphics card: `done` is what paint.js made of the recipe. */
  take(r, { map, mid, far, scenery, movers }) {
    const S = new Scene(this.recipe);
    if (this.recipe.build) this.recipe.build(S); // where its landmarks are and how things move
    if (map) {
      this.tex = {
        a: r.image(map.W, map.H, map.a, { repeat: true }),
        b: r.image(map.W, map.H, map.b, { repeat: true, linear: true }),
      };
      this.mid = { a: r.image(mid.W, mid.H, mid.a, { repeat: true }), b: this.tex.b };
      this.far = { a: r.image(far.W, far.H, far.a, { repeat: true }), b: r.level };
    }
    this.spots = S.spots;
    this.scenery = scenery && r.upload(scenery);
    this.movers = S.movers.map((m, i) => ({ ...m, mesh: r.upload(movers[i]) }));
    this.ready = true;
    return this;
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
    if (this.held) this.axes = axesOf(slerp(quat(this.axes), this.hand, this.held));
    this.m = compose(this.pos, this.axes, this.scale);
    return this;
  }
  /**
   * Turn the globe by hand, until landmark `spot` stands upright before someone who looks from `yaw`
   * and `pitch`; null lets go of it again. Returns which way is up there.
   */
  show(spot, yaw, pitch, dt, high = 34 * RAD) {
    this.grip = clamp((this.grip || 0) + (spot ? dt : -dt) / 0.7);
    this.held = smooth(0, 1, this.grip);
    if (!spot) return null;
    const c = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)],
      u = [-Math.sin(yaw) * Math.sin(pitch), Math.cos(pitch), -Math.cos(yaw) * Math.sin(pitch)];
    const y = add(mulS(c, Math.sin(high)), mulS(u, Math.cos(high))),
      z = sub(mulS(c, Math.cos(high)), mulS(u, Math.sin(high))),
      x = cross(y, z),
      l = standing(spot.up, spot.face);
    const goal = quat(
      [0, 1, 2].map((i) => [0, 1, 2].map((r) => x[r] * l[0][i] + y[r] * l[1][i] + z[r] * l[2][i])),
    );
    this.hand = this.held < 0.03 ? goal : slerp(this.hand, goal, ease(6, dt));
    return y;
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
  /** `few`: how many pixels its half is across. With few of them, only its largest shapes. `bare`: nothing stands on it. */
  draw(r, t, sun, { lod = 0, few = 1e3, bare = false } = {}) {
    if (!this.ready) return;
    const c = this.recipe,
      cloud = (c.cloud || 0) * (1 - (this.held || 0)), // the clouds part when we look closer
      R = this.R * this.scale,
      base = { sun, mid: this.pos, R, air: c.air ?? 0.8, amb: c.amb };
    if (few < 9 && c.surface)
      return r.ball({ ...base, R: this.R, m: this.m, tex: this.far, amb: 1.7, lod });
    if (c.surface)
      r.ball({
        ...base,
        R: this.R,
        m: this.m,
        tex: few < 54 ? this.mid : this.tex,
        relief: c.relief ?? 1,
        cloud,
        cloudTurn: t * 0.0016,
        lod,
        lamp: c.lamp,
      });
    if ((few >= 17 && !bare) || !c.surface) {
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
    if (cloud > 0.02 && !r.casting)
      r.cloudShell({
        ...base,
        R: this.R,
        m: this.m,
        tex: this.tex,
        cloud,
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
