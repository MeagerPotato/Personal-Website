// The galaxy: one clock, one ship, one camera. Which page is open comes from the address; what
// happens on screen follows from that.
import { Renderer, FOV } from './render.js';
import { World } from './world.js';
import { stars, streaks } from './stars.js';
import { Mesh } from './mesh.js';
import { M } from './palette.js';
import { BODIES, BODY, SYSTEMS, placeOf, sunOf, sizeOf, spaceAt } from './galaxy.js';
import { Ship, hull, flame } from './ship.js';
import { Camera, follow } from './camera.js';
import { UI, plain } from './ui.js';
import { Sound } from './sound.js';
import {
  RAD,
  clamp,
  smooth,
  lerp,
  mix,
  norm,
  sub,
  dot,
  len,
  mad,
  mulS,
  cross,
  compose,
  project,
} from './math.js';

const tan = Math.tan(FOV / 2),
  START = 6;

class App {
  constructor() {
    this.canvas = document.getElementById('sky');
    this.r = new Renderer(this.canvas);
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.t = START;
    this.map = { x: 0, v: 0 }; // 0 down among the planets, 1 on the star map
    this.worlds = {};
    this.queue = [];
    for (const b of BODIES) if (b.kind !== 'sun') this.queue.push(b);
    this.stars = stars(this.r);
    this.streaks = streaks(this.r, this.stars);
    this.cam = new Camera();
    this.ship = new Ship([0, 0, 40]);
    this.ship.ring = { id: 'about', goal: this.goal('about'), a: 0.4 };
    this.view = 'home';
    this.keys = new Set();
    this.hold = null;
    this.turn = { yaw: 0, pitch: 0, zoom: 1, x: 0, z: 0 };
    this.focus = null;
    this.day = { x: 0, v: 0 };
    this.fast = { x: 0, v: 0 };
    this.sound = new Sound();
    this.models();
    this.ui = new UI(this);
    this.input();
    addEventListener('hashchange', () => this.route());
    addEventListener('resize', () => this.size());
    this.size();
    this.route(true);
  }

  models() {
    const r = this.r,
      make = (f) => {
        const m = new Mesh();
        f(m);
        return r.upload(m);
      };
    this.hull = make(hull);
    this.flame = make(flame);
    this.orbits = r.dots(2600, 'DYNAMIC_DRAW');
    this.trail = r.dots(120, 'DYNAMIC_DRAW');
    this.puffs = [];
  }

  // ---- worlds, painted a little at a time ----
  world(b) {
    return this.worlds[b.id];
  }
  /** Bring one to the front of the queue. */
  want(id) {
    const i = this.queue.findIndex((b) => b.id === id);
    if (i > 0) this.queue.unshift(...this.queue.splice(i, 1));
  }
  async build(ms) {
    if (this.busy) return;
    if (!this.job) {
      const b = this.queue.shift();
      if (!b) return;
      this.busy = true;
      const rec = (await import(`./worlds/${b.world || b.id}.js`)).default,
        w = new World(rec);
      this.busy = false;
      w.phase = b.seed;
      this.job = { b, w, run: w.load(this.r) };
    }
    const until = performance.now() + ms;
    while (performance.now() < until) {
      if (!this.job.run.next().done) continue;
      this.worlds[this.job.b.id] = this.job.w;
      this.job.w.born = this.t;
      if (this.job.b.id === this.id) this.ui.marks(this.job.w.spots);
      this.job = null;
      return;
    }
  }

  // ---- where we are ----
  size() {
    const w = innerWidth,
      h = innerHeight,
      d = devicePixelRatio || 1;
    this.W = w;
    this.H = h;
    this.wide = w > 820 && w > h * 0.9;
    // Our pixels are a 270th of the height; a tall narrow window gets finer ones.
    this.cell = Math.max(
      2,
      Math.round((h * d) / ((this.wide ? 270 : 340) * (this.low ? 0.78 : 1))),
    );
    this.r.resize(w, h, d, this.cell, this.low ? 2 : 3);
  }
  /** The address says what is open. */
  route(first = false) {
    const name = decodeURIComponent(location.hash.slice(1)) || 'home';
    const view =
      name === 'home'
        ? 'home'
        : name === 'fly'
          ? 'fly'
          : name === 'map' || name === 'projects'
            ? 'map'
            : BODY[name] && !BODY[name].url
              ? 'at'
              : 'home';
    const id = view === 'at' ? name : null,
      was = this.view;
    this.focus = null;
    this.hold = null;
    this.turn = { yaw: 0, pitch: 0, zoom: 1, x: 0, z: 0 };
    this.view = view;
    this.id = id;
    if (id) this.want(id);
    const here = this.ship.ring && this.ship.ring.id,
      to = id || (view === 'home' ? 'about' : null);
    if (to && (first || this.calm)) {
      this.ship.trip = null;
      this.ship.ring = { id: to, goal: this.goal(to), a: this.sunYaw(BODY[to]) + 0.4 };
      this.cut = true;
    } else if (to && here !== to && !(this.ship.trip && this.ship.trip.id === to)) {
      this.ship.go(to, this.goal(to), this.t);
      this.sound.go(this.ship.trip.long);
    } else if (view === 'fly' && was !== 'fly') {
      const from = BODY[here || (this.ship.trip && this.ship.trip.id) || 'about'];
      this.away = { b: this.ahead(from), left: 2.4 };
      this.ship.trip = this.ship.ring = null;
      if (first) this.cut = true;
    }
    if (view === 'map' && this.calm) this.cut = true;
    this.meet = to ? { id: to, k: 0 } : null; // turn it so that its best side faces us
    this.far = !!this.ship.trip; // on the way: the page waits until we are nearly there
    this.ui.open(view, id, this.far);
    const w = id && this.worlds[id];
    if (w) this.ui.marks(w.spots);
  }
  go(name) {
    if (location.hash.slice(1) === name) this.route();
    else location.hash = name;
  }
  /** What to point at when leaving `b`: the sun it goes round, or from a sun or home, its largest neighbour. */
  ahead(b) {
    const up = BODY[b.around];
    if (up && up.id !== 'about') return up;
    const around = BODIES.filter((c) => c.around === b.id && c.kind === 'planet');
    return around.at(-1) || BODY.software;
  }
  goal(id) {
    const b = BODY[id],
      a = 14 * RAD;
    return (t) => ({
      mid: placeOf(b, t),
      r: b.R * (b.kind === 'station' ? 2.3 : 1.42) + 1.6,
      period: 15 + b.R,
      x: [1, 0, 0],
      z: [0, Math.sin(a), Math.cos(a)],
    });
  }
  sunYaw(b) {
    const p = placeOf(b, this.t),
      s = sunOf(b);
    return Math.atan2(s[0] - p[0], s[2] - p[2]);
  }
  /** The part of the window that is free for the picture: its middle, and the radius a ball gets. */
  room() {
    const { W, H, wide } = this;
    if (this.view === 'home')
      return wide
        ? { x: W * 0.7, y: H * 0.52, r: Math.min(W * 0.235, H * 0.41) }
        : { x: W * 0.5, y: H * 0.36, r: Math.min(W * 0.4, H * 0.25) };
    const p = this.far ? { left: 0, right: 0, bottom: 0 } : this.ui.taken(); // { right, left, bottom }
    const w = W - p.left - p.right,
      h = H - p.bottom - 56;
    return { x: p.left + w / 2, y: 56 + h / 2, r: Math.min(w * 0.36, h * 0.37), w, h };
  }
  shiftTo(k) {
    return [(k.x / this.W) * 2 - 1, 1 - (k.y / this.H) * 2];
  }

  // ---- one frame ----
  frame(dt) {
    const slow = this.calm ? 0.3 : 1;
    this.t += dt * slow;
    const t = this.t,
      ship = this.ship;
    follow(this.map, this.view === 'map' ? 1 : 0, this.calm ? 0.05 : 0.7, dt);
    let done = 1;
    if (ship.trip) done = ship.follow(t, dt, this.solid(t));
    else if (ship.ring) ship.circle(t, dt * slow);
    else if (this.view === 'fly') ship.fly(dt, this.steer(dt), this.solid(t));
    follow(
      this.fast,
      ship.trip ? clamp((ship.speed - 90) / 160) : clamp((ship.speed - 50) / 120) * 0.6,
      0.35,
      dt,
    );
    if (this.far && done >= 0.58) {
      this.far = false;
      this.ui.arrive();
      this.sound.land();
    }
    this.greet(dt, !ship.trip && !this.seen);
    this.look(dt, done);
    this.smoke(dt);
    this.sound.set(ship.thrust, this.fast.x, this.place || 'home');
    this.draw(dt);
    this.ui.frame(this, dt);
  }
  solid(t) {
    return BODIES.map((b) => ({
      id: b.id,
      p: placeOf(b, t),
      r: b.R * (b.kind === 'station' ? 1.4 : b.kind === 'sun' ? 1.6 : 1.22) + 1.6,
    }));
  }
  steer(dt) {
    const k = this.keys,
      has = (...a) => a.some((c) => k.has(c));
    const turn = (has('KeyA', 'ArrowLeft') ? 1 : 0) - (has('KeyD', 'ArrowRight') ? 1 : 0);
    let thrust = has('KeyW', 'ArrowUp') ? 1 : 0,
      aim = null;
    if (this.hold) {
      const e = this.cam.eye,
        d = this.ray(this.hold.x, this.hold.y),
        q = d[1] < -0.02 ? mad(e, d, -(e[1] - 0) / d[1]) : mad(e, d, 400);
      const v = sub(q, this.ship.pos),
        l = Math.hypot(v[0], v[2]);
      aim = Math.atan2(v[0], v[2]);
      thrust = smooth(3, 22, l);
    }
    if (this.away) {
      // Lift off: out and towards the next thing, until the pilot takes over.
      const p = placeOf(this.away.b, this.t),
        a = Math.atan2(p[0] - this.ship.pos[0], p[2] - this.ship.pos[2]),
        far = Math.hypot(p[0] - this.ship.pos[0], p[2] - this.ship.pos[2]) / this.away.b.R;
      this.away.left -= dt;
      if (this.hold || turn || thrust || has('Space', 'KeyS') || this.away.left < 0)
        this.away = null;
      else
        return {
          turn: 0,
          thrust: 0.85 * smooth(3.4, 6, far),
          aim: a,
          boost: false,
          brake: far < 3.6,
        };
    }
    const boost = has('ShiftLeft', 'ShiftRight') || (this.hold && this.hold.two);
    return {
      turn,
      thrust: boost && !this.hold ? 1 : thrust,
      aim: turn ? null : aim,
      boost,
      brake: has('Space', 'KeyS', 'ArrowDown'),
    };
  }
  /** While it is still far off, a world turns its first landmark towards where we will be. */
  greet(dt, now) {
    const m = this.meet,
      w = m && this.worlds[m.id];
    if (!w || !w.spots.length) return;
    if (!m.by) {
      const left = this.ship.trip ? this.ship.trip.t0 + this.ship.trip.long - this.t : 0;
      w.pos = placeOf(BODY[m.id], this.t);
      m.by = w.facing(w.spots[0].up, this.sunYaw(BODY[m.id]) + 1.02 - 0.55, this.t + left) || 1e-6;
      m.was = w.spinBy || 0;
    }
    m.k = now ? 1 : Math.min(1, m.k + dt / 1.1);
    w.spinBy = m.was + m.by * smooth(0, 1, m.k);
    if (m.k === 1) this.meet = null;
  }
  /** From where to look at body b so that no other body is in the way: `yaw`, or as near it as there is. */
  clear(b, what, at, dist, yaw, pitch) {
    const free = (off, room) => {
      const c = Math.cos(pitch),
        d = [Math.sin(yaw + off) * c, Math.sin(pitch), Math.cos(yaw + off) * c]; // from it to us
      return BODIES.every((o) => {
        if (o === b) return true;
        const v = sub(placeOf(o, this.t), at),
          far = dot(v, d);
        if (far < 0 || far > dist + o.R * 2) return true;
        return len(mad(v, d, -far)) > o.R * room + b.R * Math.max(0, 1 - far / dist);
      });
    };
    const key = b.id + what;
    if (!this.aside || this.aside.key !== key) this.aside = { key, off: 0 };
    if (!free(this.aside.off, 1.05)) {
      const off = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3].find((o) =>
        free(o, 1.4),
      );
      if (off !== undefined) this.aside.off = off;
    }
    return yaw + this.aside.off;
  }
  look(dt, done) {
    const { ship, turn, cam, H } = this,
      k = this.room(),
      fit = (R, r) => (R * (H / 2)) / (tan * r);
    const dock = (b) => {
      const p = placeOf(b, this.t),
        pitch = (b.kind === 'station' ? 27 : 15) * RAD + turn.pitch,
        d = fit(b.R * (b.kind === 'station' ? 1.08 : b.kind === 'sun' ? 1.15 : 1), k.r) * turn.zoom,
        f = this.focus,
        w = this.worlds[b.id];
      if (f && w) {
        const n = norm(sub(w.place(f.up), w.pos)),
          at = mad(p, n, b.R * 0.86),
          dist = fit(b.R, k.r) * (this.wide ? 0.56 : 0.66) * turn.zoom,
          tip = clamp(Math.asin(n[1]) * 0.8 + 0.42 + turn.pitch, -1.2, 1.35);
        return {
          at,
          dist,
          yaw: this.clear(b, f.id, at, dist, Math.atan2(n[0], n[2]) + 0.35, tip) + turn.yaw,
          pitch: tip,
          fov: FOV,
          shift: this.shiftTo(k),
        };
      }
      return {
        at: p,
        dist: d,
        yaw: this.clear(b, '', p, d, this.sunYaw(b) + 1.02, pitch) + turn.yaw,
        pitch,
        fov: FOV,
        shift: this.shiftTo(k),
      };
    };
    const chase = () => ({
      at: add3(ship.pos, mulS(ship.vel, 0.135), 2.5, mulS(ship.fwd, 6)),
      dist: (this.wide ? 28 : 36) + clamp(ship.speed / 200) * 12,
      yaw: ship.heading + Math.PI,
      pitch: 17 * RAD,
      fov: FOV + 0.28 * this.fast.x,
      shift: [this.shiftTo(k)[0], this.shiftTo(k)[1] - 0.02],
      quick: 0.16,
    });
    let to,
      time = 0.8;
    if (this.view === 'map') {
      const d = Math.max(fit(388, k.w * 0.49), fit(318, k.h * 0.49)) * turn.zoom;
      to = {
        at: [10 + turn.x, 0, -18 + turn.z],
        dist: d,
        yaw: 0,
        pitch: 57 * RAD,
        fov: FOV,
        shift: this.shiftTo(k),
      };
    } else if (ship.trip) {
      // Behind the ship, and as it comes in, round to where the world is seen from.
      const k = smooth(0.52, 0.94, done),
        c = chase(),
        d = dock(BODY[ship.trip.id]);
      const turnBy = Math.atan2(Math.sin(d.yaw - c.yaw), Math.cos(d.yaw - c.yaw));
      to = {
        at: mix(c.at, d.at, k),
        dist: Math.exp(lerp(Math.log(c.dist), Math.log(d.dist), k)),
        yaw: c.yaw + turnBy * k,
        pitch: lerp(c.pitch, d.pitch, k),
        fov: lerp(c.fov, d.fov, k),
        shift: d.shift,
        quick: 0.16,
      };
      time = 0.5;
    } else if (this.view === 'fly') {
      to = chase();
      time = 0.5;
    } else to = dock(BODY[this.id || 'about']);
    if (this.view === 'home' && !ship.trip) to.pitch = 13 * RAD + turn.pitch;
    cam.step(to, this.calm ? 0.02 : this.focus ? 1 : time, dt, this.cut || this.calm);
    if (this.cut && !this.calm && !this.shown) {
      cam.s.dist.x += 0.55;
      cam.s.yaw.x -= 0.5;
    } // the first look glides in
    this.shown = true;
    this.cut = false;
    follow(this.day, this.focus ? 1 : 0, this.calm ? 0.05 : 0.45, dt);
  }
  smoke(dt) {
    const { ship, puffs } = this,
      back = mad(ship.pos, ship.fwd, -1.7);
    this.due = (this.due || 0) + dt * (ship.thrust > 0.1 ? 26 + ship.thrust * 26 : 0);
    while (this.due > 1) {
      this.due -= 1;
      const j = () => Math.random() - 0.5;
      puffs.push({
        p: [
          back[0] + j() * 0.5,
          ship.pos[1] - Math.sin(ship.pitch) * 1.7 + j() * 0.5,
          back[2] + j() * 0.5,
        ],
        v: [j() * 2, j() * 2, j() * 2],
        age: 0,
        life: 0.5 + Math.random() * 0.7,
      });
    }
    const d = this.trail.data;
    let n = 0;
    this.puffs = puffs.filter((q) => (q.age += dt) < q.life).slice(-110);
    for (const q of this.puffs) {
      q.p = mad(q.p, q.v, dt);
      const a = q.age / q.life;
      d.set(
        [
          ...q.p,
          a < 0.35 ? 2 : 1,
          a < 0.25 ? M.gold : a < 0.6 ? M.orange : M.cloud,
          a < 0.6 ? 6 - a * 3 : 3.4 - a * 2,
          a < 0.5 ? 0.5 : 0,
          0,
        ],
        n++ * 8,
      );
    }
    this.r.fill(this.trail, n);
  }

  draw(dt) {
    const { r, t, cam, ship } = this,
      map = clamp(this.map.x);
    r.camera(cam.eye, cam.at, { fov: cam.fov, shift: cam.shift });
    const where = spaceAt(cam.at[0], cam.at[2]);
    this.place = Object.keys(where).reduce((a, k) => (where[k] > where[a] ? k : a));
    if (map > 0) for (const k in where) where[k] = lerp(where[k], k === 'home' ? 1 : 0.12, map);
    r.space(where);
    const wells = Object.values(SYSTEMS);
    if (!this.calm) {
      if (ship.speed > 3 && map < 0.5)
        r.push(ship.pos[0], ship.pos[2], ship.vel[0] * 0.55, ship.vel[2] * 0.55, 13);
      r.stepWake(dt, ship.pos[0], ship.pos[2]);
    }
    // Which world gets the shadows: the one in the middle of the picture.
    const seen = [];
    let main = null,
      best = 1e9;
    for (const b of BODIES) {
      const p = placeOf(b, t, map),
        k = sizeOf(b, map),
        R = b.R * k,
        d = len(sub(p, cam.eye)),
        px = (R * (this.H / 2)) / (Math.tan(cam.fov / 2) * d);
      const s = project(r.vp, p),
        on =
          s.w > 0 &&
          Math.abs(s.x - 0.5) < 0.5 + (px * 1.6) / this.W &&
          Math.abs(s.y - 0.5) < 0.5 + (px * 1.6) / this.H;
      const e = { b, p, k, R, d, px, on, x: s.x * this.W, y: s.y * this.H, w: s.w };
      seen.push(e);
      if (b.kind !== 'sun' && on && px > 40 && d - R < best && this.worlds[b.id]) {
        best = d - R;
        main = e;
      }
    }
    this.seen = seen;
    const sunFor = (e) => {
      // Never only a night side: some of the light comes over our left shoulder. All of it when we
      // look closer at a landmark, and on the map.
      const s = sunOf(e.b),
        at = e.b.id === (this.id || 'about') && this.view !== 'fly' && this.view !== 'map';
      const k = Math.max(at ? this.day.x : 0.62, map),
        l = Math.min(len(sub(s, e.p)), 300);
      return this.lamp(e.p, s, k, Math.max(l, 60));
    };
    for (const e of seen) {
      const w = this.worlds[e.b.id];
      if (!w || !e.on) continue;
      w.pos = e.p;
      w.scale =
        e.k *
        (this.calm ? 1 : 1 - 0.35 * Math.pow(1 - clamp((t - w.born) / 0.7), 3)) *
        (this.hot === e.b && this.view !== 'at' ? 1.05 : 1);
      w.turn(t);
    }
    if (main) {
      const w = this.worlds[main.b.id],
        s = sunFor(main);
      r.shadows(main.p, main.R * (main.b.kind === 'station' ? 1.7 : 1.35), s, () => {
        w.draw(r, t, s);
        if (ship.ring) this.drawShip(s);
      });
    }
    const fast = this.fast.x > 0.03 && !this.calm;
    r.begin(t, wells, this.stars, fast && this.streaks, mulS(ship.vel, 0.16 * this.fast.x));
    for (const e of seen) {
      if (!e.on) continue;
      if (e.b.kind === 'sun') {
        const m = compose(
          e.p,
          [
            [1, 0, 0],
            [0, 1, 0],
            [0, 0, 1],
          ],
          e.k,
        );
        r.sun(m, e.b.R, M[e.b.row], M[e.b.core], e.px > 120 ? 0 : 1);
        continue;
      }
      const w = this.worlds[e.b.id];
      if (!w) continue;
      w.draw(r, t, sunFor(e), { lod: e.px > 110 ? 0 : e.px > 34 ? 1 : 2, detail: e.px > 13 });
    }
    r.shadowOn = !!main && ship.ring && ship.ring.id === main.b.id;
    if (map < 0.98)
      this.drawShip(
        sunOf(
          ship.ring || ship.trip
            ? BODY[(ship.ring || ship.trip).id]
            : BODY[this.nearest(seen).b.id],
        ),
        true,
        map,
      );
    this.drawOrbits(seen, map);
    r.points(this.trail);
    for (const e of seen) {
      if (!e.on) continue;
      if (e.b.kind === 'sun') r.halo(e.p, e.R, 1.25, 0.95, null, true);
      else if (this.worlds[e.b.id] && e.b.kind !== 'station')
        r.halo(
          e.p,
          this.worlds[e.b.id].R * this.worlds[e.b.id].scale,
          0.26,
          this.worlds[e.b.id].recipe.air ?? 0.8,
          sunFor(e),
        );
    }
    r.end();
  }
  /** Light for something at p: from `sun`, and a share k of it from over our left shoulder. */
  lamp(p, sun, k, far = 200) {
    const v = norm(sub(this.cam.eye, p)),
      side = norm(cross([0, 1, 0], v)),
      up = cross(v, side);
    const mine = norm([0, 1, 2].map((i) => v[i] * 0.75 - side[i] * 0.72 + up[i] * 0.5));
    return mad(p, norm(mix(norm(sub(sun, p)), mine, k)), far);
  }
  drawShip(sun, all, map = 0) {
    sun = this.lamp(this.ship.pos, sun, 0.7);
    const { ship, r, t } = this,
      near = ship.ring ? BODY[ship.ring.id].R / 10 : 1; // smaller beside a small world
    this.shipSize = this.shipSize
      ? this.shipSize + ((ship.ring ? 0.62 * clamp(near, 0.34, 1.2) : 1) - this.shipSize) * 0.06
      : 0.7;
    const m = ship.matrix(this.shipSize * (1 + map * 5), Math.sin(t * 1.9) * 0.12);
    r.model({ mesh: this.hull, m, sun, air: 0, lift: 0.4 });
    if (all && ship.thrust > 0.05) {
      const k =
          (0.55 + 0.9 * ship.thrust) * (0.85 + 0.15 * Math.sin(t * 41) + 0.1 * Math.sin(t * 67)),
        tail = m.slice();
      for (let i = 0; i < 3; i++) {
        tail[12 + i] += tail[8 + i] * -1.3;
        tail[8 + i] *= k;
      }
      r.model({ mesh: this.flame, m: tail, sun, air: 0, noShadow: true });
    }
  }
  drawOrbits(seen, map) {
    const d = this.orbits.data,
      by = Object.fromEntries(seen.map((e) => [e.b.id, e]));
    let n = 0;
    for (const b of BODIES) {
      if (!b.around) continue;
      const c = by[b.around],
        e = by[b.id];
      if (c.d > 420 && map < 0.05) continue;
      const r = Math.hypot(e.p[0] - c.p[0], e.p[2] - c.p[2]),
        N = Math.round(clamp(r * (map > 0.5 ? 0.9 : 1.3), 24, 150)),
        row = M['space_' + b.space],
        tone = lerp(3.6, 5, map);
      const a0 = Math.atan2(e.p[0] - c.p[0], e.p[2] - c.p[2]);
      for (let i = 1; i < N && n < 2590; i++) {
        const a = a0 + (i / N) * 2 * Math.PI;
        d.set(
          [c.p[0] + Math.sin(a) * r, b.y || 0, c.p[2] + Math.cos(a) * r, 1, row, tone, 0.27, 0],
          n++ * 8,
        );
      }
    }
    this.r.points(this.r.fill(this.orbits, n));
  }

  // ---- hands ----
  nearest(seen = this.seen) {
    const s = this.ship.pos;
    return seen.reduce((a, e) => {
      const d = Math.hypot(e.p[0] - s[0], e.p[2] - s[2]) - e.R;
      return !a || d < a.far ? Object.assign(e, { far: d }) : a;
    }, null);
  }
  ray(x, y) {
    const r = this.r,
      a = ((x / this.W) * 2 - 1 - r.shift[0]) * r.tan[0],
      b = (1 - (y / this.H) * 2 - r.shift[1]) * r.tan[1];
    return norm(
      add3(
        r.fwd,
        [0, 1, 2].map((i) => r.right[i] * a + r.up[i] * b),
      ),
    );
  }
  /** What is under the pointer. */
  pick(x, y) {
    let hit = null,
      best = 1e9;
    for (const e of this.seen || []) {
      if (!e.on || e.w < 0) continue;
      const d = Math.hypot(e.x - x, e.y - y);
      if (d < Math.max(e.px * (e.b.kind === 'station' ? 1.2 : 1), 16) && e.d < best) {
        best = e.d;
        hit = e;
      }
    }
    return hit && hit.b;
  }
  open(b) {
    if (b.url) this.ui.leave(b.url);
    else this.go(b.id);
  }
  input() {
    const c = this.canvas,
      at = new Map();
    let moved = 0,
      gap = 0;
    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId);
      at.set(e.pointerId, [e.clientX, e.clientY]);
      moved = 0;
      gap = 0;
      if (this.view === 'fly' && !this.pick(e.clientX, e.clientY))
        this.hold = { x: e.clientX, y: e.clientY, two: at.size > 1 };
      if (document.activeElement !== document.body) document.activeElement?.blur();
    });
    c.addEventListener('pointermove', (e) => {
      if (!at.has(e.pointerId)) {
        if (e.pointerType === 'mouse') {
          const b = this.pick(e.clientX, e.clientY);
          this.hot = b && b.id !== this.id ? b : null;
          c.style.cursor = this.hot ? 'pointer' : this.view === 'fly' ? 'crosshair' : 'grab';
        }
        return;
      }
      const was = at.get(e.pointerId),
        dx = e.clientX - was[0],
        dy = e.clientY - was[1];
      at.set(e.pointerId, [e.clientX, e.clientY]);
      moved += Math.abs(dx) + Math.abs(dy);
      if (this.hold) {
        this.hold.x = e.clientX;
        this.hold.y = e.clientY;
        return;
      }
      if (at.size === 2) {
        const [a, b] = [...at.values()],
          g = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (gap) this.zoom(gap / g);
        gap = g;
        return;
      }
      if (this.view === 'map') {
        const k = (2 * tan * this.cam.dist) / this.H;
        this.turn.x = clamp(this.turn.x - dx * k, -420, 420);
        this.turn.z = clamp(this.turn.z - dy * k * 1.2, -420, 420);
      } else {
        this.turn.yaw -= dx * 0.006;
        this.turn.pitch = clamp(this.turn.pitch + dy * 0.005, -1.1, 1.05);
      }
    });
    const up = (e) => {
      if (!at.delete(e.pointerId)) return;
      if (moved < 8 && e.type === 'pointerup') {
        const b = this.pick(e.clientX, e.clientY);
        if (b && b.id !== this.id) this.open(b);
        else if (this.focus) this.see(null);
      }
      if (!at.size) this.hold = null;
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('pointerleave', () => {
      this.hot = null;
    });
    c.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.zoom(Math.exp(clamp(e.deltaY, -120, 120) * 0.0016));
      },
      { passive: false },
    );
    addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const typing = e.target.closest && e.target.closest('#panel, #list'),
        key = e.code;
      if (key === 'Escape') {
        if (this.focus) this.see(null);
        else if (this.view === 'fly') this.go('home');
        else if (this.view !== 'home')
          this.go(
            this.view === 'map' && !this.ship.ring ? 'fly' : this.view === 'map' ? 'home' : 'fly',
          );
        return;
      }
      if (e.target.closest && e.target.closest('input, textarea')) return;
      if (key === 'KeyM') return this.go(this.view === 'map' ? 'fly' : 'map');
      if (
        this.view === 'fly' &&
        (key === 'KeyE' || key === 'Enter') &&
        this.ui.near &&
        e.target === document.body
      )
        return this.open(this.ui.near);
      const fly = [
        'KeyW',
        'KeyA',
        'KeyD',
        'KeyS',
        'ArrowUp',
        'ArrowLeft',
        'ArrowRight',
        'ArrowDown',
        'Space',
        'ShiftLeft',
        'ShiftRight',
      ];
      if (!fly.includes(key)) return;
      if (this.view === 'fly') {
        if (key !== 'Space' || e.target === document.body) e.preventDefault();
        this.keys.add(key);
      } else if (!typing && ['KeyW', 'KeyA', 'KeyD'].includes(key) && this.view !== 'map') {
        this.keys.add(key);
        this.go('fly');
      }
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => {
      this.keys.clear();
      this.hold = null;
    });
  }
  zoom(k) {
    if (this.view === 'fly') {
      if (k > 1.12) this.go('map');
      return;
    }
    this.turn.zoom = clamp(
      this.turn.zoom * k,
      this.view === 'map' ? 0.28 : 0.6,
      this.view === 'map' ? 1.15 : 1.7,
    );
  }
  /** Go and look at a landmark; null goes back. */
  see(id) {
    const w = this.worlds[this.id];
    this.focus = (id && w && w.spots.find((s) => s.id === id)) || null;
    this.turn.yaw = this.turn.pitch = 0;
    this.turn.zoom = 1;
    this.ui.saw(this.focus);
  }
}
const add3 = (a, b, y = 0, c = [0, 0, 0]) => [
  a[0] + b[0] + c[0],
  a[1] + b[1] + c[1] + y,
  a[2] + b[2] + c[2],
];

async function start() {
  // The words first: a shader takes a moment to compile, a heading does not.
  if (!location.hash || location.hash === '#home') document.documentElement.dataset.view = 'home';
  await new Promise((done) => {
    requestAnimationFrame(() => setTimeout(done));
    setTimeout(done, 200); // a hidden tab has no frames
  });
  let app;
  try {
    app = new App();
    await app.build(1e4); // home first, whole
    while (app.job || app.busy) await app.build(1e4);
    app.r.check();
  } catch (e) {
    console.warn(e);
    plain();
    return;
  }
  window.app = app;
  document.documentElement.dataset.ready = '';
  let last = performance.now(),
    slow = 0;
  app.r.fade = 1;
  const loop = (now) => {
    requestAnimationFrame(loop);
    const ms = now - last;
    last = now;
    if (document.hidden) return;
    app.r.fade = Math.max(0, app.r.fade - ms / 700);
    app.frame(clamp(ms / 1000, 0.001, 0.05));
    if (app.queue.length || app.job) app.build(app.ship.trip ? 3 : 6);
    // A slow machine gets fewer, larger pixels.
    slow += ((ms > 26 ? 1 : 0) - slow) * 0.02;
    if (slow > 0.7 && !app.low && !app.queue.length && now > 9000 && !window.still) {
      app.low = true;
      app.size();
    }
  };
  if (window.still) return;
  requestAnimationFrame(loop);
}
start();
