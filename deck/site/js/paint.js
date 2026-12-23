// The table: a slow paint you can stir. A procedural marbled flow, bent by a small fluid
// simulation that the pointer and the cards push, then cut into a five tone ramp with an
// ordered dither, one cell per art pixel.
import { context, program, target, FULLSCREEN_VS, hex } from './gl.js';

const SIM_W = 160;

const STEP = `
in vec2 v; out vec4 o;
uniform sampler2D uS; uniform vec2 uPx; uniform float uDt; uniform float uAspect;
uniform vec4 uP[8]; uniform vec4 uF[8]; uniform int uN;
// rg: velocity (screen heights per second), ba: how far the paint here has been carried.
void main(){
  vec2 vel = texture(uS, v).rg;
  vec2 back = v - vel * uDt / vec2(uAspect, 1.0);
  vec4 s = texture(uS, back);
  // A cheap projection: push against the local divergence and keep the curl.
  vec4 l = texture(uS, v - vec2(uPx.x,0.)), r = texture(uS, v + vec2(uPx.x,0.));
  vec4 b = texture(uS, v - vec2(0.,uPx.y)), t = texture(uS, v + vec2(0.,uPx.y));
  vec4 lb = texture(uS, v - uPx), rt = texture(uS, v + uPx);
  vec4 lt = texture(uS, v + vec2(-uPx.x,uPx.y)), rb = texture(uS, v + vec2(uPx.x,-uPx.y));
  vec2 gradDiv = vec2(
    r.x + l.x - 2.0*s.x + 0.25*(rt.y - rb.y - lt.y + lb.y),
    t.y + b.y - 2.0*s.y + 0.25*(rt.x - lt.x - rb.x + lb.x));
  s.xy += 0.22 * gradDiv;
  s.xy += 0.06 * (l.xy + r.xy + b.xy + t.xy - 4.0*s.xy);
  for (int i = 0; i < uN; i++) {
    vec2 d = (v - uP[i].xy) * vec2(uAspect, 1.0);
    float g = exp(-dot(d,d) / (uP[i].z*uP[i].z));
    s.xy += uF[i].xy * g;
    s.xy += vec2(-d.y, d.x) * uF[i].z * g / uP[i].z;
  }
  s.xy *= exp(-uDt * 1.15);
  s.zw += s.xy * uDt;
  s.zw *= exp(-uDt * 0.42);
  o = clamp(s, -4.0, 4.0);
}`;

const PAINT = `
in vec2 v; out vec4 o;
uniform sampler2D uS; uniform vec2 uRes; uniform float uT, uSpin, uZoom, uSeed, uRot, uMix, uFlash, uLift;
uniform vec3 uA[5]; uniform vec3 uB[5]; uniform vec2 uC;
mat2 rot(float a){ float c=cos(a), s=sin(a); return mat2(c,-s,s,c); }
float bayer(ivec2 p){
  int x = p.x & 3, y = p.y & 3;
  int m[16] = int[16](0,8,2,10, 12,4,14,6, 3,11,1,9, 15,7,13,5);
  return (float(m[y*4+x]) + 0.5) / 16.0;
}
// Folded paint: the warp is applied to itself, so sheets of colour slide over one another.
vec2 fold(vec2 p, float t){
  for (int i = 0; i < 6; i++) {
    float k = float(i);
    p += (0.92 - 0.07*k) * vec2(sin(p.y*1.31 + t*0.23 + k*1.9 + uSeed), cos(p.x*1.17 - t*0.19 + k*2.3));
    p = rot(0.62) * p * 1.07;
  }
  return p;
}
float height(vec2 p){
  vec2 q = fold(p, uT);
  float a = sin(q.x*0.83) * 0.5 + sin(q.y*0.71 + 1.3) * 0.5;
  return a + 0.22*sin(q.x*0.37 + q.y*0.53 + a*2.6);
}
void main(){
  vec2 px = floor(v * uRes);
  vec2 uv = (px + 0.5) / uRes;
  vec2 bent = uv - texture(uS, uv).zw / vec2(uRes.x/uRes.y, 1.0);
  vec2 p = (bent - uC) * vec2(uRes.x/uRes.y, 1.0);
  float r = length(p);
  // The vortex: everything turns, the middle most.
  p = rot(uRot + uSpin * 2.4 / (0.28 + r) ) * p;
  p *= uZoom;
  float e = 0.035 * uZoom;
  float h = height(p);
  float hx = height(p + vec2(e, 0.0)), hy = height(p + vec2(0.0, e));
  vec2 g = vec2(hx - h, hy - h) / e;
  g = g * rot(uRot + uSpin * 2.4 / (0.28 + r)); // back to the screen, so the light stays put
  float lit = dot(normalize(vec3(-g*0.9, 1.0)), normalize(vec3(-0.45, 0.62, 0.62)));
  // Tone 0 is ink, 4 the lightest: the sheet's height says which colour, the light bends it.
  float tone = 2.0 + h*1.55 + (lit - 0.60)*2.6 + uLift;
  tone -= 0.55 * smoothstep(0.35, 1.25, r);
  float d = bayer(ivec2(px));
  float f = fract(tone);
  // Dither only a band round each step, so the sheets stay flat and the edges sparkle.
  float t2 = floor(tone) + step(d, smoothstep(0.30, 0.70, f));
  int k = int(clamp(t2, 0.0, 4.0));
  vec3 c = mix(uA[k], uB[k], step(bayer(ivec2(px.yx)+ivec2(1,2)), uMix));
  o = vec4(c + uFlash, 1.0);
}`;

const SHOW = `
in vec2 v; out vec4 o; uniform sampler2D uS; uniform vec2 uRes;
void main(){ o = texelFetch(uS, ivec2(v * uRes), 0); }`;

export class Paint {
  constructor(canvas, ramps) {
    this.canvas = canvas;
    const gl = (this.gl = context(canvas, { alpha: false }));
    if (!gl) throw new Error('no webgl2');
    this.float = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');
    gl.getExtension('OES_texture_float_linear');
    this.step = program(gl, FULLSCREEN_VS, STEP);
    this.paint = program(gl, FULLSCREEN_VS, PAINT);
    this.show = program(gl, FULLSCREEN_VS, SHOW);
    gl.bindVertexArray(gl.createVertexArray());
    this.ramps = ramps;
    this.a = ramps.home;
    this.b = ramps.home;
    this.mix = 1;
    this.mixDur = 1;
    this.t = 40;
    this.rot = 0;
    this.spin = 0.5;
    this.spinTo = 0.5;
    this.kick = 0;
    this.zoom = 2.1;
    this.zoomTo = 2.1;
    this.seed = 0;
    this.flash = 0;
    this.cx = 0.5;
    this.cxTo = 0.5;
    this.splats = [];
    this.speed = 1;
  }

  resize(w, h, cell) {
    this.canvas.width = Math.ceil(w / cell);
    this.canvas.height = Math.ceil(h / cell);
    const gl = this.gl;
    const simH = Math.max(40, Math.round((SIM_W * h) / w));
    const simW = simH > SIM_W ? Math.round((SIM_W * w) / h) : SIM_W;
    const sh = simH > SIM_W ? SIM_W : simH;
    if (this.float && (!this.s0 || this.s0.w !== simW || this.s0.h !== sh)) {
      this.s0 = target(gl, simW, sh, { float: true, linear: true });
      this.s1 = target(gl, simW, sh, { float: true, linear: true });
      if (!this.s0.ok) this.float = false;
    }
    if (!this.s0) this.s0 = target(gl, 1, 1);
  }

  /** Push the paint. x, y in 0..1 of the screen (y down), force in screen heights per second. */
  splat(x, y, fx, fy, radius = 0.09, curl = 0) {
    if (this.splats.length < 8) this.splats.push([x, 1 - y, radius, 0, fx, -fy, curl, 0]);
  }

  scene(name, dur = 0.9) {
    const next = this.ramps[name] || this.ramps.home;
    if (next === this.b) return;
    this.a = this.mix < 0.5 ? this.a : this.b;
    this.b = next;
    this.mix = 0;
    this.mixDur = dur;
    this.kick = 1;
  }

  frame(dt) {
    const gl = this.gl;
    const k = dt * this.speed;
    this.t += k * (1 + this.kick * 5);
    this.kick *= Math.exp(-dt * 2.2);
    this.spin += (this.spinTo - this.spin) * (1 - Math.exp(-dt * 2));
    this.zoom += (this.zoomTo - this.zoom) * (1 - Math.exp(-dt * 2));
    this.cx += (this.cxTo - this.cx) * (1 - Math.exp(-dt * 2));
    this.rot += k * (0.035 + this.kick * 1.1) ;
    this.mix = Math.min(1, this.mix + dt / this.mixDur);
    this.flash *= Math.exp(-dt * 7);
    gl.disable(gl.BLEND);
    const aspect = this.canvas.width / this.canvas.height;

    if (this.float) {
      const { p, u } = this.step;
      gl.useProgram(p);
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.s1.fbo);
      gl.viewport(0, 0, this.s1.w, this.s1.h);
      gl.bindTexture(gl.TEXTURE_2D, this.s0.tex);
      gl.uniform1i(u.uS, 0);
      gl.uniform2f(u.uPx, 1 / this.s0.w, 1 / this.s0.h);
      gl.uniform1f(u.uDt, Math.min(dt, 0.033));
      gl.uniform1f(u.uAspect, aspect);
      const P = new Float32Array(32), F = new Float32Array(32);
      this.splats.forEach((s, i) => {
        P.set(s.slice(0, 4), i * 4);
        F.set(s.slice(4), i * 4);
      });
      gl.uniform4fv(u.uP, P);
      gl.uniform4fv(u.uF, F);
      gl.uniform1i(u.uN, this.splats.length);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      [this.s0, this.s1] = [this.s1, this.s0];
    }
    this.splats.length = 0;

    const { p, u } = this.paint;
    gl.useProgram(p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.bindTexture(gl.TEXTURE_2D, this.s0.tex);
    gl.uniform1i(u.uS, 0);
    gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
    gl.uniform1f(u.uT, this.t);
    gl.uniform1f(u.uSpin, this.spin + this.kick * 0.5);
    gl.uniform1f(u.uZoom, this.zoom);
    gl.uniform1f(u.uSeed, this.seed);
    gl.uniform1f(u.uRot, this.rot);
    gl.uniform1f(u.uMix, this.mix * this.mix * (3 - 2 * this.mix));
    gl.uniform1f(u.uFlash, this.flash);
    gl.uniform1f(u.uLift, 0);
    gl.uniform2f(u.uC, this.cx, 0.5);
    gl.uniform3fv(u.uA, this.a.flatMap(hex));
    gl.uniform3fv(u.uB, this.b.flatMap(hex));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
