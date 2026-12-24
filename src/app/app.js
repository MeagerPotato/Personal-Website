// The galaxy: one clock, one ship, one camera. Which page is open comes from the address; what
// happens on screen follows from that.
import { Renderer, FOV } from './render.js';
import { World } from './world.js';
import { paint, recipeOf } from './paint.js';
import { stars, streaks } from './stars.js';
import { Mesh } from './mesh.js';
import { M } from './palette.js';
import {
  BODIES,
  BODY,
  SYSTEMS,
  placeOf,
  sunOf,
  sizeOf,
  spaceAt,
  ringOf,
  extent,
  viewYaw,
  wallsAt,
} from './galaxy.js';
import { Ship, hull, flame } from './ship.js';
import { relay } from './models.js';
import { Camera, follow } from './camera.js';
import { UI } from './ui.js';
import { hrefOf, nameAt } from './routes.js';
import { Sound } from './sound.js';
import { Sun } from './suns.js';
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
  ease,
} from './math.js';

// How fine the picture is, from the best down: how wide a pixel is, in the page's own, and how many
// samples stand side by side in one.
const FINE = [
  [0.5, 2],
  [1, 3],
  [1, 2],
  [1.5, 2],
  [2.6, 2],
];
/** The same on this screen, in its own pixels: fewer samples at each step, and no two alike. */
const stepsOf = (dpr) =>
  FINE.map(([w, fine]) => ({ cell: Math.max(1, Math.round(dpr * w)), fine }))
    .sort((a, b) => b.fine / b.cell - a.fine / a.cell || a.cell - b.cell)
    .filter((s, i, all) => !i || s.fine / s.cell < all[i - 1].fine / all[i - 1].cell);
// How many samples there is memory for.
const MOST = matchMedia('(pointer: coarse)').matches ? 14e6 : 24e6;
const tan = Math.tan(FOV / 2),
  START = 6,
  // Everything listens through this, so that the whole galaxy can be switched off.
  live = new AbortController(),
  on = (el, type, f, o) => el.addEventListener(type, f, { signal: live.signal, ...o });

class App {
  constructor() {
    this.canvas = document.getElementById('sky');
    this.r = new Renderer(this.canvas);
    const still = matchMedia('(prefers-reduced-motion: reduce)');
    this.calm = still.matches;
    on(still, 'change', () => {
      this.calm = still.matches;
    });
    this.t = START;
    this.low = 0; // which step of how fine it is, 0 the best; fit() decides
    this.map = { x: 0, v: 0 }; // 0 down among the planets, 1 on the star map
    this.quiet = { x: 0, v: 0 };
    this.apart = Object.fromEntries(Object.keys(SYSTEMS).map((k) => [k, 0]));
    this.whole = { x: 0, v: 0 }; // 1 on a sun's page, which shows its whole system
    this.worlds = {};
    this.queue = [];
    for (const b of BODIES) if (b.kind !== 'sun') this.queue.push(b);
    this.hire();
    this.stars = stars(this.r);
    this.streaks = streaks(this.r, this.stars);
    this.cam = new Camera();
    this.ship = new Ship([0, 0, 40]);
    this.ship.ring = { id: 'about', goal: ringOf(BODY.about), a: 0.4 };
    this.view = 'home';
    this.keys = new Set();
    this.hold = null; // where a hand steers to
    this.press = null; // a hand on a world: it may yet be a tap
    this.turn = { yaw: 0, pitch: 0, zoom: 1, x: 0, z: 0 }; // what a hand has done to the view
    this.spin = null; // and how it keeps going after a throw
    this.focus = null;
    this.day = { x: 0, v: 0 };
    this.fast = { x: 0, v: 0 };
    this.sound = new Sound();
    this.models();
    this.r.check(); // whatever cannot be drawn here is found out before the page is touched
    this.ui = new UI(this);
    this.input();
    on(window, 'popstate', () => this.route());
    on(document, 'click', (e) => this.link(e));
    on(window, 'resize', () => {
      this.size();
      this.moved = performance.now();
    });
    on(document, 'visibilitychange', () => this.sound.sleep(document.hidden));
    this.size();
    this.route(true);
  }

  models() {
    const r = this.r,
      make = (f) => {
        const m = new Mesh();
        f(m);
        return r.upload(m.pack());
      };
    this.hull = make(hull);
    this.flame = make(flame);
    this.suns = Object.fromEntries(
      BODIES.filter((b) => b.kind === 'sun').map((b) => [b.id, new Sun(r, b)]),
    );
    this.relay = make(relay); // any station, from far away
    this.orbits = r.dots(2600, 'DYNAMIC_DRAW');
    this.trail = r.dots(120, 'DYNAMIC_DRAW');
    this.puffs = [];
  }

  // ---- worlds: painted by workers, or without those, here, a little at a time ----
  /** Bring one to the front of the queue. */
  want(id) {
    const i = this.queue.findIndex((b) => b.id === id);
    if (i > 0) this.queue.unshift(...this.queue.splice(i, 1));
  }
  hire() {
    this.painters = [];
    this.painted = [];
    if (window.still) return; // a clock stepped by hand waits for nobody
    try {
      for (let i = clamp((navigator.hardwareConcurrency || 2) >> 1, 1, 3); i > 0; i--) {
        const p = new Worker(new URL('./painter.js', import.meta.url), { type: 'module' });
        p.onmessage = ({ data }) => {
          const b = p.at;
          p.at = null;
          if (data.done) this.painted.push([b, data.done]);
          else this.missed(b, data.failed);
        };
        // No workers here after all: what this one had goes back in front of the others.
        p.onerror = () => {
          this.painters = this.painters.filter((q) => q !== p);
          if (p.at) this.queue.unshift(p.at);
          p.terminate();
        };
        this.painters.push(p);
        live.signal.addEventListener('abort', () => p.terminate());
      }
    } catch (e) {
      console.warn(e);
    }
  }
  /** The connection dropped: the others first, then this one again. */
  missed(b, e) {
    b.missed = (b.missed || 0) + 1;
    if (b.missed < 6) this.queue.push(b);
    this.rest = performance.now() + 1500 * b.missed;
    console.warn(e);
  }
  /** Is there still something to paint? */
  get painting() {
    return !!(
      this.busy ||
      this.queue.length ||
      this.job ||
      this.painted.length ||
      this.painters.some((p) => p.at)
    );
  }
  /** One world on its way: hand it out, or paint for `ms` right here, or put a finished one up. */
  async build(ms) {
    if (this.busy) return;
    // Putting one up takes a moment: on the way, only the one we are going to.
    const { trip } = this.ship,
      i = trip ? this.painted.findIndex(([b]) => b.id === trip.id) : 0;
    if (this.painted[i]) return this.put(...this.painted.splice(i, 1)[0]);
    if (this.painters.length) {
      const p = this.painters.find((q) => !q.at);
      if (!p || !this.queue.length || performance.now() < this.rest) return;
      p.at = this.queue.shift();
      p.postMessage({
        file: p.at.world || p.at.id,
        again: againOf(p.at),
        W: this.detail,
      });
      return;
    }
    if (!this.job) {
      if (!this.queue.length || performance.now() < this.rest) return;
      const b = this.queue.shift();
      this.busy = true;
      try {
        this.job = { b, run: paint(await recipeOf(b.world || b.id, againOf(b)), this.detail) };
      } catch (e) {
        this.missed(b, e);
      }
      this.busy = false;
      if (!this.job) return;
    }
    const until = performance.now() + ms;
    while (performance.now() < until) {
      const step = this.job.run.next();
      if (!step.done) continue;
      const { b } = this.job;
      this.job = null;
      return this.put(b, step.value);
    }
  }
  async put(b, done) {
    this.busy = true;
    try {
      const w = new World(await recipeOf(b.world || b.id, againOf(b)));
      w.phase = b.seed;
      this.worlds[b.id] = w.take(this.r, done);
      for (const s of w.spots) s.world = b.id;
      if (b.id === this.id) this.ui.marks(w.spots);
    } catch (e) {
      this.missed(b, e);
    }
    this.busy = false;
  }

  // ---- where we are ----
  size() {
    const w = innerWidth,
      h = innerHeight,
      d = devicePixelRatio || 1;
    this.W = w;
    this.H = h;
    this.wide = w > 820 && w > h * 0.9;
    // How wide the worlds' maps are, in texels: by the screen, for the window may grow later.
    this.detail ||= Math.min(screen.width, screen.height) > 600 ? 1024 : 512;
    this.fitted = false;
    this.dpr = d;
    this.steps = stepsOf(d);
    this.fine(this.low);
  }
  /** Take a step of how fine it is. Clears the picture: draw a frame right after. */
  fine(i) {
    this.low = Math.min(i, this.steps.length - 1);
    // Stars, orbit dots, outlines and glow keep their size in the window, whatever a pixel is.
    const { cell, fine } = this.steps[this.low],
      { W, H, dpr } = this;
    this.cell = cell;
    this.r.resize(W, H, dpr, cell, fine, (H * dpr) / (this.wide ? 270 : 340) / cell);
  }
  /**
   * The finest picture that this machine draws in `ms` a frame, from step `i` down. It is measured:
   * a few frames at each step, each waited for, and the quickest counts.
   */
  fit(ms, i = 0) {
    const { gl } = this.r,
      { W, H, dpr, steps } = this,
      one = new Uint8Array(4),
      max = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    for (; ; i++) {
      const last = i >= steps.length - 1,
        s = steps[last ? steps.length - 1 : i],
        k = (dpr * s.fine) / s.cell; // samples to one of the page's pixels, a side
      if (!last && (W * H * k * k > MOST || Math.max(W, H) * k > max)) continue;
      this.fine(i);
      if (!last && !this.r.g.ok) continue;
      let cost = 1e4;
      for (let n = 0; n < 4 && (n < 2 || cost < 60); n++) {
        const t = performance.now();
        this.frame(1e-4);
        gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
        cost = Math.min(cost, performance.now() - t);
      }
      this.cost = cost;
      if (last || cost <= ms) break;
      if (cost > ms * 3) i++; // the next step would not do either
    }
    this.budget = ms;
    this.fitted = true;
  }
  /** The address says what is open. */
  route(first = false) {
    const name = nameAt(location) || 'home',
      view = { home: 'home', fly: 'fly', projects: 'map' }[name] || 'at';
    const id = view === 'at' ? name : null,
      was = this.view;
    this.focus = this.hold = this.press = this.hot = null;
    this.reset();
    this.view = view;
    this.id = id;
    if (id) this.want(id);
    const here = this.ship.ring && this.ship.ring.id,
      to = id || (view === 'home' ? 'about' : null);
    if (to && (first || this.calm)) {
      this.ship.trip = null;
      this.ship.ring = { id: to, goal: ringOf(BODY[to]), a: viewYaw(BODY[to], this.t) - 0.6 };
      this.cut = true;
    } else if (to && here !== to && !(this.ship.trip && this.ship.trip.id === to)) {
      this.ship.go(to, ringOf(BODY[to]), this.t);
      this.sound.go(this.ship.trip.long);
    } else if (view === 'fly' && was !== 'fly') {
      // Coming from a world, the ship lifts off by itself; coming back from the map, it is as it was.
      const from = first ? 'about' : here || (this.ship.trip && this.ship.trip.id);
      this.away = from && !this.calm ? { b: this.ahead(BODY[from]), left: 2.4 } : null;
      this.ship.trip = this.ship.ring = null;
      if (first) this.cut = true;
    }
    if (view === 'map' && this.calm) this.cut = true;
    this.meet = to ? { id: to, k: 0 } : null; // turn it so that its best side faces us
    this.far = !!this.ship.trip; // on the way: the page waits until we are nearly there
    this.ui.open(name, view, id, this.far);
    const w = id && this.worlds[id];
    if (w) this.ui.marks(w.spots);
  }
  /** The view back as it was before anyone turned it. */
  reset() {
    this.cam.release();
    this.turn = { yaw: 0, pitch: 0, zoom: 1, x: 0, z: 0 };
    this.spin = null;
  }
  /** Open a page: an entry in the history, unless we are there. */
  go(name) {
    if (nameAt(location) !== name) history.pushState(null, '', hrefOf(name));
    this.route();
  }
  /** A link to one of our own pages is a flight. Anything else is the browser's. */
  link(e) {
    const a = e.target.closest?.('a[href]');
    if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (a.classList.contains('skip')) {
      e.preventDefault(); // the address says where we are: it stays
      return this.ui.skip();
    }
    if (a.target || a.hasAttribute('download') || a.origin !== location.origin) return;
    const name = nameAt(a);
    if (!name || (a.hash && name !== 'fly')) return;
    e.preventDefault();
    this.sound.tick();
    this.go(name);
  }
  /** What to point at when leaving `b`: the sun it goes round, or from a sun or home, its largest neighbour. */
  ahead(b) {
    const up = BODY[b.around];
    if (up && up.id !== 'about') return up;
    const around = BODIES.filter((c) => c.around === b.id && c.kind === 'planet');
    return around.at(-1) || BODY.software;
  }
  /** The part of the window that is free for the picture: its middle, and the radius a ball gets. */
  room(all = false) {
    const { W, H, wide } = this;
    if (this.view === 'home' && !all)
      return wide
        ? { x: W * 0.7, y: H * 0.52, r: Math.min(W * 0.235, H * 0.41) }
        : { x: W * 0.5, y: H * 0.36, r: Math.min(W * 0.4, H * 0.25) };
    const p = all ? { left: 0, right: 0, bottom: 0 } : this.ui.taken();
    const w = W - p.left - p.right,
      h = H - p.bottom - 56;
    return {
      x: p.left + w / 2,
      y: 56 + h / 2,
      r: Math.max(8, Math.min(w * 0.36, h * 0.37)),
      w: Math.max(w, 60),
      h: Math.max(h, 60),
    };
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
    follow(this.map, this.view === 'map' ? 1 : 0, this.calm ? 0.05 : 0.5, dt);
    let done = 1;
    if (ship.trip) done = ship.follow(t, dt, wallsAt(t));
    else if (ship.ring) ship.circle(t, dt * slow);
    else if (this.view === 'fly') ship.fly(dt, this.steer(dt), wallsAt(t, true));
    else ship.thrust *= 1 - ease(4, dt); // it waits while someone looks at the map
    follow(
      this.fast,
      this.view === 'map' && !ship.trip
        ? 0
        : ship.trip
          ? clamp((ship.speed - 90) / 160)
          : clamp((ship.speed - 50) / 120) * 0.6,
      0.35,
      dt,
    );
    const sun = this.id && BODY[this.id].kind === 'sun';
    if (sun) this.system = this.id;
    follow(this.whole, sun && done > 0.5 ? 1 : 0, this.calm || this.cut ? 0.01 : 0.6, dt);
    if (this.far && done >= 0.66) this.arrive();
    this.greet(dt, !ship.trip && !this.seen);
    this.look(dt, done);
    this.smoke(dt);
    this.sound.set(ship.thrust, this.fast.x, this.place || 'home');
    this.draw(dt);
    this.ui.frame(this, dt);
  }
  /** The page, now: we are nearly there, or someone would rather not wait. */
  arrive() {
    this.far = false;
    this.ui.arrive();
    this.sound.land();
  }
  steer(dt) {
    const k = this.keys,
      has = (...a) => a.some((c) => k.has(c));
    const turn = (has('KeyA', 'ArrowLeft') ? 1 : 0) - (has('KeyD', 'ArrowRight') ? 1 : 0);
    let thrust = has('KeyW', 'ArrowUp') ? 1 : 0,
      aim = null;
    // A finger that stays on a world, or slides off it, steers like any other. A tap goes there.
    if (this.press && !this.hold && (this.press.far > 8 || performance.now() - this.press.at > 220))
      this.hold = this.press;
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
      m.by = w.facing(w.spots[0].up, viewYaw(BODY[m.id], this.t) - 0.55, this.t + left) || 1e-6;
      m.was = w.spinBy || 0;
    }
    m.k = now ? 1 : Math.min(1, m.k + dt / 1.1);
    w.spinBy = m.was + m.by * smooth(0, 1, m.k);
    if (m.k === 1) this.meet = null;
  }
  /** From where to look at body b so that no other body is in the way: `yaw`, or as near it as there is. */
  clear(b, at, dist, yaw, pitch) {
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
    if (!this.aside || this.aside.id !== b.id) this.aside = { id: b.id, off: 0 };
    if (!free(this.aside.off, 1.05)) {
      const off = [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3].find((o) =>
        free(o, 1.4),
      );
      if (off !== undefined) this.aside.off = off;
    }
    return yaw + this.aside.off;
  }
  look(dt, done) {
    const { ship, cam, H } = this,
      k = this.room(),
      open = this.room(true),
      fit = (R, r) => (R * (H / 2)) / (tan * r);
    const dock = (b) => {
      if (b.kind === 'sun') {
        // The whole system, from the side the map shows it from.
        const pitch = 47 * RAD,
          { mid, reach } = extent(b, this.t);
        return {
          at: mid,
          dist: Math.max(fit(reach, k.w * 0.42), fit(reach * 0.8, k.h * 0.42)),
          yaw: 0,
          pitch,
          fov: FOV,
          shift: this.shiftTo(k),
        };
      }
      const p = placeOf(b, this.t),
        pitch = (b.kind === 'station' ? 27 : 15) * RAD,
        d = fit(b.R * (b.kind === 'station' ? 1.08 : 1), k.r),
        f = this.focus,
        w = this.worlds[b.id];
      const yaw = this.clear(b, p, d, viewYaw(b, this.t), pitch),
        up =
          w && w.show(f, yaw, pitch, this.calm ? 9 : dt, b.kind === 'station' ? 1.05 : undefined);
      if (up) {
        // The landmark a little over the middle: its caption goes under it.
        const tall = clamp(f.h * 0.62, b.R * 0.2, b.R * 0.34);
        return {
          at: mad(p, up, b.R * (w.recipe.surface ? 1.01 : 0.9) + f.h * 0.4),
          dist: fit(tall, k.r * 0.66),
          yaw,
          pitch,
          fov: FOV,
          shift: this.shiftTo({ x: k.x, y: k.y - (this.wide ? H * 0.06 : 30) }),
        };
      }
      return {
        at: p,
        dist: d,
        yaw,
        pitch,
        fov: FOV,
        shift: this.shiftTo(k),
      };
    };
    const chase = () => ({
      // Low behind the ship, and the ship low in the window: what we fly towards stands over it.
      at: add3(ship.pos, mulS(ship.vel, 0.085), 1.2, mulS(ship.fwd, 6)),
      dist: (this.wide ? 28 : 36) + clamp(ship.speed / 200) * 12,
      yaw: ship.heading + Math.PI,
      pitch: 9.5 * RAD,
      fov: FOV + 0.28 * this.fast.x,
      shift: [this.shiftTo(open)[0], this.shiftTo(open)[1] - (this.wide ? 0.34 : 0.2)],
      quick: 0.1,
      swing: 0.22,
    });
    let to,
      time = 0.55;
    if (this.view === 'map') {
      const d = Math.max(fit(388, k.w * 0.49), fit(318, k.h * 0.49));
      to = {
        at: [10, 0, -18],
        dist: d,
        yaw: 0,
        pitch: 57 * RAD,
        fov: FOV,
        shift: this.shiftTo(k),
      };
    } else if (ship.trip) {
      // Behind the ship, and as it comes in, round to where the world is seen from.
      const k = smooth(0.42, 0.9, done),
        c = chase(),
        d = dock(BODY[ship.trip.id]);
      const turnBy = Math.atan2(Math.sin(d.yaw - c.yaw), Math.cos(d.yaw - c.yaw));
      to = {
        at: mix(c.at, d.at, k),
        dist: Math.exp(lerp(Math.log(c.dist), Math.log(d.dist), k)),
        yaw: c.yaw + turnBy * k,
        pitch: lerp(c.pitch, d.pitch, k),
        fov: lerp(c.fov, d.fov, k),
        shift: mix(c.shift, d.shift, k),
        quick: 0.1,
        swing: 0.32,
      };
      time = 0.36;
    } else if (this.view === 'fly') {
      to = chase();
      time = 0.4;
    } else to = dock(BODY[this.id || 'about']);
    if (this.view === 'home' && !ship.trip) to.pitch = 13 * RAD;
    this.coast(dt);
    cam.step(to, this.calm ? 0.02 : this.focus ? 0.75 : time, dt, this.cut || this.calm);
    if (this.cut && !this.calm && !this.shown) {
      cam.s.dist.x += 0.55;
      cam.s.yaw.x -= 0.5;
    } // the first look glides in
    this.shown = true;
    this.cut = false;
    for (const id in this.worlds)
      if (id !== (this.id || 'about')) this.worlds[id].show(null, 0, 0, dt);
    follow(this.day, this.focus ? 1 : 0, this.calm ? 0.05 : 0.45, dt);
  }
  /** A globe that was thrown turns on for a moment. */
  coast(dt) {
    const { turn, spin } = this;
    if (spin && spin.free) {
      for (const k in spin.v) turn[k] += spin.v[k] * dt;
      this.within();
      const slow = Math.exp(-3.4 * dt);
      for (const k in spin.v) spin.v[k] *= slow;
      if ((spin.left -= dt) < 0) this.spin = null;
    }
    this.cam.held(turn, dt, this.calm || this.cut);
  }
  within() {
    const { turn } = this;
    if (this.focus) {
      // Round a landmark, not round its back and into the ground.
      turn.yaw = clamp(turn.yaw, -0.8, 0.8);
      turn.pitch = clamp(turn.pitch, -0.25, 0.75);
    } else turn.pitch = clamp(turn.pitch, -1.1, 1.05);
    turn.x = clamp(turn.x, -420, 420);
    turn.z = clamp(turn.z, -420, 420);
  }
  /** Turn or slide the view by a drag of dx, dy: what is under the pointer stays under it. */
  drag(dx, dy, ms) {
    const { turn, cam } = this,
      by = {};
    if (this.view === 'map') {
      const k = (2 * tan * cam.dist) / this.H;
      by.x = -dx * k;
      by.z = -dy * k * 1.2;
    } else {
      const e = this.seen && this.seen.find((s) => s.b.id === (this.id || 'about')),
        k = this.focus ? 0.005 : clamp(1 / (e ? e.px : 300), 0.0022, 0.009);
      by.yaw = -dx * k;
      by.pitch = dy * k;
    }
    const s = (this.spin ||= { v: {} }),
      now = ease(26, ms / 1000);
    s.free = false;
    s.at = performance.now();
    for (const k in by) {
      turn[k] += by[k];
      s.v[k] = lerp(s.v[k] || 0, (by[k] / Math.max(ms, 4)) * 1000, now);
    }
    this.within();
  }
  /** Let go of it. */
  throw() {
    const s = this.spin;
    if (!s) return;
    if (this.calm || performance.now() - s.at > 60) this.spin = null;
    else {
      s.free = true;
      s.left = 1.6;
    }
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
    // At a world, the colours of the other systems keep back.
    const { space } = BODY[this.id || 'about'];
    follow(this.quiet, this.view === 'at' || this.view === 'home' ? 1 : 0, 0.6, dt);
    const wells = Object.entries(SYSTEMS).map(([k, w]) => ({
      ...w,
      own: 1 + (k === space ? 0.4 : -0.5) * clamp(this.quiet.x),
    }));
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
      const own = b.space === this.system ? Math.max(map, 0.75 * clamp(this.whole.x)) : map,
        p = placeOf(b, t, own),
        d = len(sub(p, cam.eye)),
        whole = sizeOf(b, own, this.view === 'fly' || ship.trip ? d : 0),
        k =
          whole *
          (b.around === 'about' ? this.beside(b, p, dt) : 1) *
          (b.space === space ? 1 : 1 - this.apart[b.space]),
        R = b.R * k,
        px = (R * (this.H / 2)) / (Math.tan(cam.fov / 2) * d);
      const s = project(r.vp, p),
        on =
          s.w > 0 &&
          k > 0.02 &&
          Math.abs(s.x - 0.5) < 0.5 + (px * 1.6) / this.W &&
          Math.abs(s.y - 0.5) < 0.5 + (px * 1.6) / this.H;
      const e = { b, p, k, R, d, px, on, whole, own, x: s.x * this.W, y: s.y * this.H, w: s.w };
      seen.push(e);
      if (b.kind !== 'sun' && on && px > 40 && d - R < best && this.worlds[b.id]) {
        best = d - R;
        main = e;
      }
    }
    this.seen = seen;
    this.part(seen, dt);
    const sunFor = (e) => {
      // Never only a night side: some of the light comes over our left shoulder. All of it when we
      // look closer at a landmark, and on the map.
      const s = sunOf(e.b),
        at = e.b.id === (this.id || 'about') && this.view !== 'fly' && this.view !== 'map';
      const k = Math.max(at ? this.day.x : 0.62, e.own),
        l = Math.min(len(sub(s, e.p)), 300);
      return this.lamp(e.p, s, k, Math.max(l, 60));
    };
    for (const e of seen) {
      const w = this.worlds[e.b.id];
      if (!w || !e.on) continue;
      w.pos = e.p;
      w.scale = e.k * (this.hot === e.b && (this.view !== 'at' || this.whole.x > 0.5) ? 1.05 : 1);
      w.turn(t);
    }
    if (main) {
      const w = this.worlds[main.b.id],
        s = sunFor(main);
      r.shadows(main.p, main.R * (main.b.kind === 'station' ? 1.7 : 1.35), s, () => {
        w.draw(r, t, s);
        if (ship.ring) this.drawShip(s, false, 0);
      });
    }
    const fast = this.fast.x > 0.03 && !this.calm;
    r.begin(
      t,
      wells,
      this.stars,
      fast && this.streaks,
      mulS(ship.vel, 0.16 * this.fast.x),
      lerp(74, 8, Math.max(map, clamp(this.whole.x))), // from above, each colour right under its sun
    );
    for (const e of seen) {
      if (!e.on) continue;
      // Our pixels across half of it: with few of them, only its largest shapes.
      const few = (e.px * this.dpr) / this.cell;
      if (e.b.kind === 'sun') {
        this.suns[e.b.id].draw(r, t, e.p, e.k, e.px);
        continue;
      }
      const w = this.worlds[e.b.id];
      if (e.b.kind === 'station' && (!w || few < 9 || e.px < 9)) {
        const c = Math.cos(t * 0.2 + e.b.seed) * 0.5,
          m = compose(
            e.p,
            [
              [Math.cos(c), 0, -Math.sin(c)],
              [0, 1, 0],
              [Math.sin(c), 0, Math.cos(c)],
            ],
            e.R,
          );
        r.model({ mesh: this.relay, m, sun: sunFor(e), air: 0, lift: 0.6 });
      } else if (w)
        w.draw(r, t, sunFor(e), {
          lod: e.px > 110 ? 0 : e.px > 34 ? 1 : 2,
          few,
          bare: e.px < 30, // so small, houses and trees are only specks that flicker
        });
      else r.ball(this.plain(e, sunFor(e)));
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
        dt,
        map,
      );
    this.drawOrbits(seen);
    r.points(this.trail);
    for (const e of seen) {
      if (!e.on) continue;
      if (e.b.kind === 'sun') r.halo(e.p, e.R, 0.8, 0.8, null, true);
      else if (e.b.kind !== 'station')
        r.halo(e.p, e.R, 0.26, this.worlds[e.b.id]?.recipe.air ?? 0.8, sunFor(e));
    }
    r.end();
  }
  /** A world that is still being painted: a ball in its main colour. */
  plain(e, sun) {
    const m = compose(
      e.p,
      [
        [1, 0, 0],
        [0, 1, 0],
        [0, 0, 1],
      ],
      e.k,
    );
    return { m, mid: e.p, R: e.b.R, sun, tex: this.r.tint(M[e.b.tint]), lod: e.px > 60 ? 1 : 2 };
  }
  /**
   * On the first screen, what circles home draws in to nothing before it would pass behind the
   * words, and out again on the other side. Everywhere else it is there: 1.
   */
  beside(b, p, dt) {
    const s = project(this.r.vp, p),
      k = this.room(),
      x = s.x * this.W,
      gone = this.wide
        ? this.view === 'home' && x < Math.max(k.x - k.r * 1.3, this.ui.words() + 100)
        : this.view !== 'map' &&
          this.view !== 'fly' &&
          this.id !== b.id &&
          Math.min(x, this.W - x) < 44;
    this.shy ||= {};
    const was = this.shy[b.id] ?? (gone ? 0 : 1);
    return (this.shy[b.id] = clamp(was + ((gone ? -1 : 1) * dt) / 0.45));
  }
  /** A far system that would touch the open world, or lie under the menu, is left out of its picture. */
  part(seen, dt) {
    const open = this.view === 'at' || (this.view === 'home' && !this.wide),
      at = seen.find((e) => e.b.id === (this.id || 'about')),
      near = new Set();
    if (open && at.b.kind !== 'sun' && !this.ship.trip)
      for (const e of seen) {
        if (e.b.space === at.b.space || e.w <= 0) continue;
        const r = ((e.b.R * e.whole * (this.H / 2)) / (Math.tan(this.cam.fov / 2) * e.d)) * 1.4,
          was = this.apart[e.b.space] > 0 ? 24 : 0; // not in and out on the edge of it
        if (r < 5 || e.x + r < 0 || e.y + r < 0) continue;
        if (Math.hypot(e.x - at.x, e.y - at.y) < r + at.px * 1.08 + was || e.y - r < 60 + was)
          near.add(e.b.space);
      }
    for (const k in this.apart)
      this.apart[k] = clamp(this.apart[k] + ((near.has(k) ? 1 : -1) * dt) / 0.45);
  }
  /** Light for something at p: from `sun`, and a share k of it from over our left shoulder. */
  lamp(p, sun, k, far = 200) {
    const v = norm(sub(this.cam.eye, p)),
      side = norm(cross([0, 1, 0], v)),
      up = cross(v, side);
    const mine = norm([0, 1, 2].map((i) => v[i] * 0.75 - side[i] * 0.72 + up[i] * 0.5));
    return mad(p, norm(mix(norm(sub(sun, p)), mine, k)), far);
  }
  drawShip(sun, all, dt, map = 0) {
    sun = this.lamp(this.ship.pos, sun, 0.7);
    const { ship, r, t } = this,
      near = ship.ring ? BODY[ship.ring.id].R / 10 : 1; // smaller beside a small world
    this.shipSize = this.shipSize
      ? this.shipSize +
        ((ship.ring ? 0.62 * clamp(near, 0.34, 1.2) : 1) - this.shipSize) * ease(5, dt)
      : 0.7;
    const m = ship.matrix(
      this.shipSize * (1 + map * 5 + clamp(this.whole.x) * 1.6),
      Math.sin(t * 1.9) * 0.12,
    );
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
  drawOrbits(seen) {
    const d = this.orbits.data,
      by = Object.fromEntries(seen.map((e) => [e.b.id, e]));
    let n = 0;
    for (const b of BODIES) {
      if (!b.around) continue;
      const c = by[b.around],
        e = by[b.id];
      // From close by, only the orbits of the system we are in: the others are specks.
      if (
        e.own < 0.05 &&
        (c.d > 420 || (this.view !== 'fly' && b.space !== BODY[this.id || 'about'].space))
      )
        continue;
      const r = Math.hypot(e.p[0] - c.p[0], e.p[2] - c.p[2]),
        N = Math.round(clamp(r * (e.own > 0.5 ? 0.9 : 0.6), 20, 150)),
        row = M['space_' + b.space],
        tone = lerp(3.6, 5, e.own);
      const a0 = Math.atan2(e.p[0] - c.p[0], e.p[2] - c.p[2]),
        eye = this.cam.eye,
        to = norm(sub(c.p, eye)),
        wide = (c.R / c.d) * 1.04;
      for (let i = 1; i < N && n < 2590; i++) {
        const a = a0 + (i / N) * 2 * Math.PI,
          x = c.p[0] + Math.sin(a) * r,
          y = b.y || 0,
          z = c.p[2] + Math.cos(a) * r;
        // None in front of what it goes round: there it would only be noise.
        const vx = x - eye[0],
          vy = y - eye[1],
          vz = z - eye[2],
          along = vx * to[0] + vy * to[1] + vz * to[2];
        if (along < c.d && vx * vx + vy * vy + vz * vz - along * along < (wide * along) ** 2)
          continue;
        const o = n++ * 8;
        d[o] = x;
        d[o + 1] = y;
        d[o + 2] = z;
        d[o + 3] = 1;
        d[o + 4] = row;
        d[o + 5] = tone;
        d[o + 6] = 0.27;
        d[o + 7] = 0;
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
      if (this.view === 'fly' && e.px < 16 && !this.ui.named(e.b)) continue; // a speck in the way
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
    let last = 0,
      moved = 0,
      gap = 0,
      pressed = null;
    on(c, 'pointerdown', (e) => {
      if (e.button) return;
      c.setPointerCapture(e.pointerId);
      at.set(e.pointerId, [e.clientX, e.clientY]);
      moved = this.spin && this.spin.free ? 8 : 0; // catching what was thrown is no tap
      gap = 0;
      last = e.timeStamp;
      this.spin = null;
      pressed = this.pick(e.clientX, e.clientY);
      if (this.view === 'fly') {
        const p = { x: e.clientX, y: e.clientY, at: performance.now(), far: 0 },
          first = this.hold || this.press;
        // The first finger steers. A second one only makes it faster.
        if (first) first.two = true;
        else if (pressed) this.press = p;
        else this.hold = p;
      }
      if (document.activeElement !== document.body) document.activeElement?.blur();
    });
    on(c, 'pointermove', (e) => {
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
      if (this.view === 'fly') {
        const p = this.hold || this.press;
        if (p && e.pointerId === at.keys().next().value)
          Object.assign(p, { x: e.clientX, y: e.clientY, far: moved });
        return;
      }
      if (at.size === 2) {
        const [a, b] = [...at.values()],
          g = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (gap) this.zoom(gap / g);
        gap = g;
        return;
      }
      this.drag(dx, dy, e.timeStamp - last);
      last = e.timeStamp;
    });
    const up = (e) => {
      if (!at.delete(e.pointerId)) return;
      if (moved < 8 && e.type === 'pointerup' && !(pressed && this.hold)) {
        const b = this.pick(e.clientX, e.clientY);
        if (b && b === pressed && b.id !== this.id) this.open(b);
        else if (this.far) this.arrive();
        else if (this.focus) this.see(null);
      }
      if (!at.size) {
        this.hold = this.press = null;
        this.throw();
      } else if (this.hold || this.press) {
        this.press = null;
        const [x, y] = at.values().next().value; // the finger that is still there
        this.hold = { x, y, two: at.size > 1 };
      }
    };
    on(c, 'pointerup', up);
    on(c, 'pointercancel', up);
    on(c, 'pointerleave', () => {
      this.hot = null;
    });
    on(
      c,
      'wheel',
      (e) => {
        e.preventDefault();
        this.zoom(Math.exp(clamp(e.deltaY, -120, 120) * 0.0016));
      },
      { passive: false },
    );
    const FLY = [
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
    on(window, 'keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const { code: key, target } = e,
        inText = target.closest && target.closest('#panel, #list'),
        flying = this.view === 'fly';
      if (e.repeat && !(flying && FLY.includes(key))) return; // a key held through a change of page
      if (key === 'Escape') {
        if (this.focus) this.see(null);
        else if (flying) this.go('home');
        else if (this.view === 'map') this.go(this.ship.ring ? 'home' : 'fly');
        else if (this.view === 'at') this.go('fly');
        return;
      }
      if (key === 'KeyM') return this.go(this.view === 'map' ? 'fly' : 'projects');
      const land = key === 'KeyE' || (key === 'Enter' && target === document.body);
      if (flying && land && this.ui.near) return this.open(this.ui.near);
      if (!FLY.includes(key)) return;
      if (flying) {
        if (key !== 'Space' || target === document.body) e.preventDefault();
        this.keys.add(key);
      } else if (!inText && ['KeyW', 'KeyA', 'KeyD'].includes(key) && this.view !== 'map') {
        this.keys.add(key);
        this.go('fly');
      }
    });
    on(window, 'keyup', (e) => {
      // A Mac says nothing of keys let go while Command is held.
      if (e.key === 'Meta') this.keys.clear();
      else this.keys.delete(e.code);
    });
    on(window, 'blur', () => {
      this.keys.clear();
      this.hold = this.press = null;
    });
  }
  zoom(k) {
    if (this.view === 'fly') {
      if (k > 1.12) this.go('projects');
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
    this.reset();
    this.ui.saw(this.focus);
  }
}
/** A browser remembers a module that failed: ask for it by another name. */
const againOf = (b) => (b.missed ? '?' + b.missed : '');
const add3 = (a, b, y = 0, c = [0, 0, 0]) => [
  a[0] + b[0] + c[0],
  a[1] + b[1] + c[1] + y,
  a[2] + b[2] + c[2],
];

/**
 * P shows how many pictures a second the screen really gets, and the longest wait for one. Returns a
 * function to call with the length of every frame, which gives the shortest usual one so far.
 */
function meter(app) {
  const el = document.createElement('output');
  el.id = 'rate';
  el.hidden = true;
  document.body.append(el);
  on(window, 'keydown', (e) => {
    if (e.code === 'KeyP' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey)
      el.hidden = !el.hidden;
  });
  let n = 0,
    sum = 0,
    worst = 0,
    beat = 17;
  return (ms) => {
    n++;
    sum += ms;
    worst = Math.max(worst, ms);
    if (sum < 500) return beat;
    beat = clamp(sum / n, 6, beat);
    if (!el.hidden)
      el.textContent = `${Math.round((n * 1000) / sum)} a second, longest wait ${Math.round(worst)} ms, picture ${app.steps.length - app.low} of ${app.steps.length}`;
    n = sum = worst = 0;
    return beat;
  };
}

async function start() {
  // The words first: a shader takes a moment to compile, a heading does not.
  await new Promise((done) => {
    requestAnimationFrame(() => setTimeout(done));
    setTimeout(done, 200); // a hidden tab has no frames
  });
  let app;
  try {
    app = new App();
    // Where we are, whole; the rest while we fly. A sun needs no painting. And after eight seconds
    // we start with plain balls rather than nothing.
    const at = BODY[app.id || 'about'],
      first = at.kind === 'sun' ? BODY.about : at,
      until = performance.now() + 8000;
    while (!app.worlds[first.id] && !first.missed && performance.now() < until) {
      await app.build(1e4);
      await new Promise((done) => setTimeout(done, 4));
    }
  } catch (e) {
    live.abort();
    throw e; // boot.js shows the page without us
  }
  window.app = app;
  document.documentElement.dataset.ready = '';
  let last = performance.now(),
    pace = 17, // how long a frame takes lately
    slow = 0, // the share of late ones
    rest = 0, // no looking into it before this
    again = 0, // when to try for a finer picture again
    wait = 10_000;
  const rate = meter(app);
  app.r.fade = 1;
  const loop = (now) => {
    requestAnimationFrame(loop);
    const ms = now - last;
    last = now;
    if (document.hidden || !innerWidth || !innerHeight) return;
    const beat = rate(ms);
    // Not every change comes with an event: another screen, or a window that had no size at first.
    if (devicePixelRatio !== app.dpr || innerWidth !== app.W || innerHeight !== app.H) app.size();
    pace += (clamp(ms, 1, 100) - pace) * 0.06;
    slow = app.painting ? 0 : slow + ((ms > Math.max(20, beat * 1.6) ? 1 : 0) - slow) * 0.012;
    const still = !app.painting && !(app.ship.trip || app.hold || app.press || app.spin);
    // How fine the picture can be is measured at once, again when everything is painted, and
    // whenever the window has changed.
    if (!app.budget) {
      app.fit(6);
      app.fitted = !app.painting;
    } else if (still && !app.fitted && now > (app.moved || 0) + 600) {
      app.fit(clamp(beat * 0.7, 4.5, 10));
      slow = again = 0;
    } else if (still && slow > 0.15 && now > rest && app.low < app.steps.length - 1) {
      // Frames come late. A step down helps only where the drawing takes a good part of their time: a
      // browser may also hold itself to 30 a second.
      const was = app.low;
      app.fit(app.budget, was);
      if (app.low === was && app.cost > pace * 0.3) app.fine(was + 1);
      if (app.low > was) again = now + (wait *= 2);
      else rest = now + 20_000;
      slow = 0;
    } else if (again && now > again && slow < 0.02) app.fitted = false;
    app.r.fade = Math.max(0, app.r.fade - ms / 700);
    app.frame(clamp(ms / 1000, 0.001, 0.05));
    if (app.painting) app.build(app.ship.trip ? 2 : 3);
    else for (const p of app.painters.splice(0)) p.terminate();
  };
  if (window.still) return;
  requestAnimationFrame(loop);
}
export default start();
