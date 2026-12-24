// Draws one frame: space, stars, suns, worlds, ships, then the pass that turns samples into pixels.
import { program, texture, target, dropTarget, upload, FULLSCREEN } from './gl.js';
import * as S from './shaders.js';
import { ROWS, TONES, M, SPACE_NAMES, table } from './palette.js';
import { rng } from './noise.js';
import { perspective, ortho, lookAt, mul, sub, norm, cross, mad, len, add, mulS } from './math.js';

const SPACE0 = M['space_' + SPACE_NAMES[0]];
export const FOV = 0.6;
const NEAR = 1,
  FAR = 9000;

export class Renderer {
  constructor(canvas) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    if (!gl) throw new Error('This browser has no WebGL 2.');
    this.canvas = canvas;
    // A lost context (a phone tab in the background) comes back as a fresh page. If it does not come
    // back while someone is looking, or is lost again at once, the plain page is the better one.
    const plain = () => location.replace('?plain');
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      let left = 5;
      setInterval(() => document.hidden || --left || plain(), 1000);
    });
    canvas.addEventListener('webglcontextrestored', () => {
      const [came] = performance.getEntriesByType('navigation');
      if (came?.type === 'reload' && performance.now() < 15_000) plain();
      else location.reload();
    });
    this.gl = gl;
    this.float = !!(
      gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')
    );
    const C = S.COMMON,
      L = C + S.LIGHT,
      I = C + S.INK;
    this.p = {
      space: program(gl, FULLSCREEN, I + S.SPACE_FS),
      ball: program(gl, S.BALL_VS, L + S.BALL_FS),
      cloud: program(gl, S.BALL_VS, L + S.CLOUD_FS),
      model: program(gl, S.MODEL_VS, L + S.MODEL_FS),
      ballDepth: program(gl, S.BALL_VS, S.DEPTH_FS),
      modelDepth: program(gl, S.MODEL_VS, S.DEPTH_FS),
      air: program(gl, S.AIR_VS, S.AIR_FS),
      corona: program(gl, S.AIR_VS, S.CORONA_FS),
      sun: program(gl, S.BALL_VS, C + S.SUN_FS),
      dot: program(gl, S.DOT_VS, C + S.DOT_FS),
      star: program(gl, S.DOT_VS, I + S.STAR_FS),
      streak: program(gl, S.STREAK_VS, I + S.STREAK_FS),
      mix: program(gl, FULLSCREEN, I + S.MIX_FS),
      bright: program(gl, FULLSCREEN, S.BRIGHT_FS),
      blur: program(gl, FULLSCREEN, S.BLUR_FS),
      show: program(gl, FULLSCREEN, S.SHOW_FS),
    };
    if (this.float) this.p.wake = program(gl, FULLSCREEN, S.WAKE_FS);
    this.empty = gl.createVertexArray();
    this.balls = [this.grid(160, 80), this.grid(64, 32), this.grid(28, 14)];
    this.lut = texture(gl, TONES, ROWS, table({ home: 1 }));
    this.flat = texture(gl, 1, 1, new Uint8Array([0, 128, 0, 0]));
    this.level = texture(gl, 1, 1, new Uint8Array([128, 128, 64, 0]));
    this.clouds = this.cloudMap();
    this.shadowMap = target(gl, 1024, 1024, { depth: true, color: false });
    gl.bindTexture(gl.TEXTURE_2D, this.shadowMap.depth);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    this.wake = null;
    if (this.float) {
      this.wake = [0, 1].map(() => target(gl, 160, 160, { format: 'RGBA16F', linear: true }));
      for (const t of this.wake) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, t.fbo);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      }
    }
    this.wakeAt = [0, 0];
    this.wakeSize = 420;
    this.pushes = [];
    this.air = [
      [0.3, 0.45, 0.9],
      [0.75, 0.85, 1],
    ];
    this.fade = 0;
  }

  /** A ball as a grid of latitude and longitude. */
  grid(nx, ny) {
    const gl = this.gl,
      v = [],
      ix = [];
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v.push(i / nx, j / ny);
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i,
          b = a + nx + 1;
        ix.push(a, a + 1, b + 1, a, b + 1, b);
      }
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, n: ix.length };
  }
  cloudMap() {
    const W = 256,
      H = 128,
      d = new Uint8Array(W * H),
      k = rng(21),
      puffs = [];
    // Each cloud is a row of round puffs along the wind: large in the middle, small at the ends.
    for (let i = 0; i < 46; i++) {
      const y = k() * 1.7 - 0.85,
        lon = i * 2.4 + k(),
        n = 3 + Math.floor(k() * 4),
        size = 0.13 + k() * k() * 0.17,
        strong = 0.74 + 0.26 * k(); // weak ones only show on a cloudy world
      for (let j = 0; j < n; j++) {
        const at = (j - (n - 1) / 2) / n,
          a = lon + (at * n * size * 0.62) / Math.sqrt(1 - y * y),
          up = y + (k() - 0.5) * size * 0.5,
          c = Math.sqrt(1 - up * up);
        puffs.push([
          c * Math.sin(a),
          up,
          c * Math.cos(a),
          size * (1.1 - 1.7 * at * at - 0.35 * k()),
          strong,
        ]);
      }
    }
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const lat = ((j + 0.5) / H - 0.5) * Math.PI,
          lon = ((i + 0.5) / W) * 2 * Math.PI,
          c = Math.cos(lat),
          p = [c * Math.sin(lon), Math.sin(lat), c * Math.cos(lon)];
        let v = 0;
        for (const q of puffs) {
          const l = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / q[3];
          if (l < 2) v = Math.max(v, (1 - l / 2) * q[4]);
        }
        d[j * W + i] = v * 255;
      }
    return texture(this.gl, W, H, d, { format: 'R8', linear: true, repeat: true });
  }

  /** `cell` is how many real pixels one of ours covers; `fine`, how many samples a side it is mixed from. */
  resize(cssW, cssH, dpr, cell, fine, unit) {
    const gl = this.gl,
      w = Math.ceil((cssW * dpr) / cell),
      h = Math.ceil((cssH * dpr) / cell);
    this.aspect = w / h;
    // Always: zooming the browser changes these and nothing else.
    this.canvas.style.width = (w * cell) / dpr + 'px';
    this.canvas.style.height = (h * cell) / dpr + 'px';
    this.unit = unit;
    if (this.w === w && this.h === h && this.fine === fine) return;
    this.fine = fine;
    this.w = w;
    this.h = h;
    this.canvas.width = w;
    this.canvas.height = h;
    for (const t of [this.g, this.sky, this.c, ...(this.bloom || [])]) dropTarget(gl, t);
    this.g = target(gl, w * fine, h * fine, { depth: true });
    this.sky = target(gl, w, h);
    this.c = target(gl, w, h);
    this.glow = Math.max(1, Math.round(unit)) * 2;
    this.bloom = [1, 1, 2, 2, 4, 4].map((k) =>
      target(gl, Math.ceil(w / this.glow / k), Math.ceil(h / this.glow / k), { linear: true }),
    );
  }

  /** Every shader has compiled, or this throws. */
  check() {
    for (const k in this.p) if (!this.p[k].u) throw new Error(k);
  }
  use(prog) {
    this.gl.useProgram(prog.p);
    return prog.u;
  }
  bind(unit, tex, loc) {
    const gl = this.gl;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    if (loc) gl.uniform1i(loc, unit);
  }
  full(t) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null);
    gl.viewport(0, 0, t ? t.w : this.w, t ? t.h : this.h);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /** eye, at: world points. `shift` slides the picture sideways and up, in screen halves. */
  camera(eye, at, { fov = FOV, shift = [0, 0], up = [0, 1, 0] } = {}) {
    const P = perspective(fov, this.aspect, NEAR, FAR);
    P[8] = -shift[0];
    P[9] = -shift[1];
    const V = lookAt(eye, at, up);
    this.eye = eye;
    this.vp = mul(P, V);
    this.right = [V[0], V[4], V[8]];
    this.up = [V[1], V[5], V[9]];
    this.fwd = [-V[2], -V[6], -V[10]];
    this.tan = [Math.tan(fov / 2) * this.aspect, Math.tan(fov / 2)];
    this.shift = shift;
    return this;
  }

  /** How much of each system's space we are in: tints every shadow on screen. */
  space(where) {
    const gl = this.gl,
      was = this.where;
    if (was && SPACE_NAMES.every((n) => Math.abs((was[n] || 0) - (where[n] || 0)) < 0.004)) return;
    this.where = { ...where };
    table(where, (this.lutData ||= new Uint8Array(ROWS * TONES * 4)));
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.lut);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, TONES, ROWS, gl.RGBA, gl.UNSIGNED_BYTE, this.lutData);
    const mix = (tone) => {
      const c = [0, 0, 0];
      let sum = 0;
      SPACE_NAMES.forEach((n, i) => {
        const w = where[n] || 0,
          o = ((SPACE0 + i) * TONES + tone) * 4;
        sum += w;
        for (let k = 0; k < 3; k++) c[k] += (this.lutData[o + k] / 255) * w;
      });
      return c.map((v) => v / sum);
    };
    this.air = [mix(4), mix(5)];
  }

  /** Stir the disc at world x, z by velocity fx, fz (units a second). */
  push(x, z, fx, fz, reach) {
    if (this.pushes.length < 6) this.pushes.push([x, z, reach, fx, fz]);
  }
  stepWake(dt, cx, cz) {
    if (!this.wake) return;
    const gl = this.gl,
      u = this.use(this.p.wake),
      k = this.wakeSize,
      [a, b] = this.wake;
    const P = new Float32Array(24),
      F = new Float32Array(24);
    this.pushes.forEach(([x, z, r, fx, fz], i) => {
      P.set([(x - cx) / k + 0.5, (z - cz) / k + 0.5, r / k], i * 4);
      F.set([fx / k, fz / k], i * 4);
    });
    this.bind(0, a.tex, u.uS);
    gl.uniform2f(u.uPx, 1 / a.w, 1 / a.h);
    gl.uniform2f(u.uMove, (cx - this.wakeAt[0]) / k, (cz - this.wakeAt[1]) / k);
    gl.uniform1f(u.uDt, Math.min(dt, 0.04));
    gl.uniform4fv(u.uP, P);
    gl.uniform4fv(u.uF, F);
    gl.uniform1i(u.uN, this.pushes.length);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    this.full(b);
    this.wake = [b, a];
    this.wakeAt = [cx, cz];
    this.pushes.length = 0;
  }

  /** Shadows for one world: call before begin(). `draw(pass)` draws what casts them. */
  shadows(mid, reach, sun, draw) {
    const gl = this.gl,
      d = norm(sub(sun, mid)),
      up = Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0];
    this.svp = mul(ortho(reach, 1, reach * 4), lookAt(mad(mid, d, reach * 2), mid, up));
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadowMap.fbo);
    gl.viewport(0, 0, 1024, 1024);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.enable(gl.CULL_FACE);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(2, 4);
    this.casting = true;
    draw();
    this.casting = false;
    gl.disable(gl.POLYGON_OFFSET_FILL);
    this.shadowOn = true;
  }

  begin(time, wells, stars, streaks, pull, deep) {
    const gl = this.gl;
    this.time = time;
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.depthMask(true);
    gl.disable(gl.DEPTH_TEST);
    const u = this.use(this.p.space);
    gl.uniform2f(u.uRes, this.w, this.h);
    gl.uniform3fv(u.uEye, this.eye);
    gl.uniform3fv(u.uRight, this.right);
    gl.uniform3fv(u.uUp, this.up);
    gl.uniform3fv(
      u.uFwd,
      add(
        this.fwd,
        add(
          mulS(this.right, -this.shift[0] * this.tan[0]),
          mulS(this.up, -this.shift[1] * this.tan[1]),
        ),
      ),
    );
    gl.uniform2fv(u.uTan, this.tan);
    gl.uniform1f(u.uTime, time);
    gl.uniform1f(u.uDeep, deep);
    gl.uniform2f(u.uHaze, 160 + Math.max(0, this.eye[1]) * 3, 1500 + Math.max(0, this.eye[1]) * 5);
    gl.uniform3fv(
      u.uWell,
      wells.flatMap((w) => [w.x, w.z, w.reach]),
    );
    gl.uniform1fv(
      u.uPull,
      wells.map((w) => w.pull),
    );
    gl.uniform1fv(
      u.uOwn,
      wells.map((w) => w.own),
    );
    gl.uniform1i(u.uRow0, SPACE0);
    this.bind(0, this.wake ? this.wake[0].tex : this.flat, u.uWake);
    gl.uniform4f(
      u.uWakeBox,
      this.wake ? this.wakeAt[0] : 1e9,
      this.wakeAt[1],
      this.wakeSize,
      this.wakeSize,
    );
    this.bind(5, this.lut, u.uLut);
    this.full(this.sky);
    gl.enable(gl.BLEND); // stars go straight onto it
    gl.blendFuncSeparate(gl.ONE_MINUS_DST_COLOR, gl.ONE, gl.ONE, gl.ONE); // light on light
    if (stars) this.points(stars, 700);
    if (streaks) {
      const l = this.use(this.p.streak);
      this.bind(5, this.lut, l.uLut);
      gl.uniformMatrix4fv(l.uVP, false, this.vp);
      gl.uniform3fv(l.uEye, this.eye);
      gl.uniform3fv(l.uPull, pull);
      gl.uniform1f(l.uTile, 420);
      gl.uniform1f(l.uUnit, this.unit);
      gl.uniform2f(l.uRes, this.w, this.h);
      gl.bindVertexArray(streaks.vao);
      gl.drawArrays(gl.TRIANGLES, 0, streaks.n);
    }
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.g.fbo);
    gl.viewport(0, 0, this.g.w, this.g.h);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  }

  lights(u, sun, mid, R, amb) {
    const gl = this.gl;
    gl.uniformMatrix4fv(u.uVP, false, this.casting ? this.svp : this.vp);
    if (u.uTime) gl.uniform1f(u.uTime, this.time);
    if (this.casting) return;
    gl.uniform3fv(u.uSun, sun);
    gl.uniform3fv(u.uEye, this.eye);
    if (u.uMid) gl.uniform3fv(u.uMid, mid);
    if (u.uBall) gl.uniform1f(u.uBall, R);
    if (u.uAmb) gl.uniform1f(u.uAmb, amb);
    if (u.uShadow) {
      gl.uniform1f(u.uShadow, this.shadowOn ? 1 : 0);
      if (this.shadowOn) gl.uniformMatrix4fv(u.uSVP, false, this.svp);
      this.bind(4, this.shadowMap.depth, u.uSM);
    }
    if (u.uLamp) gl.uniform1i(u.uLamp, M.gold);
  }

  /** b: { m, mid, R, tex: {a, b}, sun, cloud, cloudTurn, air, amb, lod } */
  ball(b) {
    const gl = this.gl,
      u = this.use(this.casting ? this.p.ballDepth : this.p.ball),
      g = this.balls[b.lod || 0];
    this.lights(u, b.sun, b.mid, b.R, b.amb ?? 0.85);
    gl.uniformMatrix4fv(u.uM, false, b.m);
    gl.uniform1f(u.uR, b.R);
    gl.uniform1f(u.uRelief, 1);
    this.bind(1, b.tex ? b.tex.b : this.level, u.uB);
    if (!this.casting) {
      this.bind(0, b.tex ? b.tex.a : this.flat, u.uA);
      this.bind(2, this.clouds, u.uClouds);
      gl.uniform1f(u.uCloud, b.cloud || 0);
      gl.uniform1f(u.uCloudTurn, b.cloudTurn || 0);
      gl.uniform1f(u.uAir, b.air ?? 0.8);
      if (b.lamp) gl.uniform1i(u.uLamp, M[b.lamp]);
    }
    gl.enable(gl.CULL_FACE);
    gl.bindVertexArray(g.vao);
    gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0);
  }
  cloudShell(b) {
    const gl = this.gl,
      u = this.use(this.p.cloud),
      g = this.balls[b.lod || 0];
    this.lights(u, b.sun, b.mid, b.R, b.amb ?? 0.85);
    gl.uniform1f(u.uShadow, 0);
    gl.uniformMatrix4fv(u.uM, false, b.m);
    gl.uniform1f(u.uR, b.R * 1.085);
    gl.uniform1f(u.uRelief, 0);
    this.bind(1, b.tex.b, u.uB);
    this.bind(2, this.clouds, u.uClouds);
    gl.uniform1f(u.uCloud, b.cloud);
    gl.uniform1f(u.uCloudTurn, b.cloudTurn || 0);
    gl.uniform1f(u.uAir, b.air ?? 0.8);
    gl.uniform1i(u.uRow, M.cloud);
    gl.enable(gl.CULL_FACE);
    gl.bindVertexArray(g.vao);
    gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0);
  }
  /** Any model: { mesh, m, sun, mid, R (0: not on a ball), sway, lift, air } */
  model(o) {
    const gl = this.gl,
      u = this.use(this.casting ? this.p.modelDepth : this.p.model);
    this.lights(u, o.sun, o.mid || [0, 0, 0], o.R || 0, o.amb ?? 0.85);
    gl.uniformMatrix4fv(u.uM, false, o.m);
    if (u.uSway) gl.uniform1f(u.uSway, o.sway || 0);
    if (!this.casting) {
      gl.uniform1f(u.uAir, o.air ?? 0.8);
      gl.uniform1f(u.uLift, o.lift || 0);
      if (o.noShadow) gl.uniform1f(u.uShadow, 0);
    }
    if (o.twoSided) gl.disable(gl.CULL_FACE);
    else gl.enable(gl.CULL_FACE);
    gl.bindVertexArray(o.mesh.vao);
    gl.drawElements(gl.TRIANGLES, o.mesh.n, o.mesh.type, 0);
  }
  /** Air round a ball, or a sun's rays: only ever adds to the air already there. */
  halo(mid, R, tall, air, sun, rays = false) {
    const gl = this.gl,
      u = this.use(rays ? this.p.corona : this.p.air);
    const f = norm(sub(mid, this.eye)),
      r = norm(cross(f, [0, 1, 0])),
      up = cross(r, f);
    const d = len(sub(mid, this.eye));
    gl.uniformMatrix4fv(u.uVP, false, this.vp);
    gl.uniform3fv(u.uMid, mid);
    gl.uniform3fv(u.uRight, r);
    gl.uniform3fv(u.uUp, up);
    gl.uniform3fv(u.uEye, this.eye);
    gl.uniform1f(u.uSize, R * (1 + tall) * (1 + (R / d) * (R / d)) * 1.04);
    gl.uniform1f(u.uR, R);
    gl.uniform1f(u.uTall, tall);
    gl.uniform1f(u.uAir, air);
    if (rays) gl.uniform1f(u.uTime, this.time);
    else gl.uniform3fv(u.uSun, sun);
    gl.disable(gl.CULL_FACE);
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.colorMask(false, false, false, true);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.colorMask(true, true, true, true);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
  }
  sun(m, R, row, core, kind, lod = 1) {
    const gl = this.gl,
      u = this.use(this.p.sun),
      g = this.balls[lod];
    gl.uniformMatrix4fv(u.uVP, false, this.vp);
    gl.uniformMatrix4fv(u.uM, false, m);
    gl.uniform1f(u.uR, R);
    gl.uniform1f(u.uRelief, 0);
    gl.uniform3fv(u.uEye, this.eye);
    gl.uniform1f(u.uTime, this.time);
    gl.uniform1i(u.uRow, row);
    gl.uniform1i(u.uCore, core);
    gl.uniform1i(u.uKind, kind);
    this.bind(1, this.level, u.uB);
    gl.enable(gl.CULL_FACE);
    gl.bindVertexArray(g.vao);
    gl.drawElements(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0);
  }

  /** A buffer of dots: Float32Array of [x y z size, row tone glow phase]. */
  dots(n, usage = 'STATIC_DRAW') {
    const gl = this.gl,
      vao = gl.createVertexArray(),
      b = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, n * 32, gl[usage]);
    for (const k of [0, 1]) {
      gl.enableVertexAttribArray(k);
      gl.vertexAttribPointer(k, 4, gl.FLOAT, false, 32, k * 16);
    }
    gl.bindVertexArray(null);
    return { vao, b, n: 0, data: new Float32Array(n * 8) };
  }
  fill(d, n = d.data.length / 8) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, d.b);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, d.data, 0, n * 8);
    d.n = n;
    return d;
  }
  points(d, tile = 0) {
    if (!d.n) return;
    const gl = this.gl,
      u = this.use(tile ? this.p.star : this.p.dot);
    if (tile) this.bind(5, this.lut, u.uLut);
    gl.uniformMatrix4fv(u.uVP, false, this.vp);
    gl.uniform3fv(u.uEye, this.eye);
    gl.uniform1f(u.uTile, tile);
    gl.uniform1f(u.uTime, this.time);
    gl.uniform1f(u.uFine, this.fine);
    gl.uniform1f(u.uUnit, Math.max(1, this.unit * 0.66));
    gl.uniform2f(u.uRes, this.w, this.h);
    gl.bindVertexArray(d.vao);
    gl.drawArrays(gl.POINTS, 0, d.n);
  }

  /** Samples to pixels, glow, and out. */
  end() {
    const gl = this.gl;
    this.shadowOn = false;
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
    let u = this.use(this.p.mix);
    this.bind(0, this.g.tex, u.uG);
    this.bind(1, this.g.depth, u.uZ);
    this.bind(2, this.sky.tex, u.uSky);
    gl.uniform2f(u.uRes, this.w, this.h);
    gl.uniform1i(u.uFine, this.fine);
    gl.uniform1i(u.uEdge, Math.max(this.fine, Math.round(this.fine * this.unit * 0.5)));
    gl.uniform1f(u.uNear, NEAR);
    gl.uniform1f(u.uFar, FAR);
    this.bind(5, this.lut, u.uLut);
    gl.uniform3fv(u.uAirA, this.air[0]);
    gl.uniform3fv(u.uAirB, this.air[1]);
    this.full(this.c);
    const B = this.bloom;
    u = this.use(this.p.bright);
    this.bind(0, this.c.tex, u.uG);
    gl.uniform1i(u.uStep, this.glow);
    this.full(B[0]);
    u = this.use(this.p.blur);
    const blur = (from, to, k) => {
      this.bind(0, from.tex, u.uG);
      gl.uniform2f(u.uPx, k / from.w, k / from.h);
      this.full(to);
    };
    blur(B[0], B[1], 1);
    blur(B[1], B[0], 1.5);
    blur(B[0], B[2], 1);
    blur(B[2], B[3], 1.5);
    blur(B[3], B[2], 2);
    blur(B[2], B[4], 1);
    blur(B[4], B[5], 1.5);
    blur(B[5], B[4], 2.5);
    blur(B[4], B[5], 3.5);
    u = this.use(this.p.show);
    this.bind(0, this.c.tex, u.uG);
    this.bind(1, B[0].tex, u.uG1);
    this.bind(2, B[2].tex, u.uG2);
    this.bind(3, B[5].tex, u.uG3);
    gl.uniform1f(u.uFade, this.fade);
    gl.uniform3f(u.uFadeTo, 0.043, 0.051, 0.141);
    this.full(null);
  }
  upload(pack) {
    return upload(this.gl, pack);
  }
  /** A ball all in one material. */
  tint(row) {
    this.tints ||= {};
    return (this.tints[row] ||= {
      a: this.image(1, 1, new Uint8Array([row, 128, 0, 0])),
      b: this.level,
    });
  }
  image(w, h, data, o) {
    return texture(this.gl, w, h, data, o);
  }
}
