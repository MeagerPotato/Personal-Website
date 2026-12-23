// Everything on the canvas is drawn into a picture that holds no colours, only: which material (r),
// which tone of it (g), how much it glows (b), how much air is in front (a). It is a few times
// finer than what is shown: each pixel on screen is then VOTED for by the samples under it, one
// material and one flat tone, and lone pixels join their neighbours. No dither: clean shapes.

export const COMMON = `
const float PI = 3.14159265;
vec4 pack(int row, float tone, float glow, float air){
  return vec4(float(row) / 255.0, clamp(tone, 0.0, 7.0) / 8.0, glow, air);
}`;

export const LIGHT = `
uniform vec3 uSun, uEye, uMid; uniform mat4 uSVP; uniform sampler2D uSM; uniform float uShadow, uAmb, uBall;
// 1 in the light, 0 where something stands between here and the sun.
float shade(vec3 wp, vec3 n){
  if (uShadow < 0.5) return 1.0;
  vec3 q = (uSVP * vec4(wp + n * 0.05, 1.0)).xyz * 0.5 + 0.5;
  if (any(lessThan(q, vec3(0.0))) || any(greaterThan(q, vec3(1.0)))) return 1.0;
  return texture(uSM, q.xy).r < q.z - 0.002 ? 0.0 : 1.0;
}
// Day on this side of the ball, whatever stands on it.
float day(vec3 up, vec3 L){ return smoothstep(-0.16, 0.22, dot(up, L)); }`;

// ---- the ball of a world ----
export const BALL_VS = `
layout(location=0) in vec2 aLL;
uniform mat4 uVP, uM; uniform sampler2D uB; uniform float uR, uRelief;
out vec3 vN; out vec3 vW;
void main(){
  float lat = (aLL.y - 0.5) * 3.14159265, lon = aLL.x * 6.2831853, c = cos(lat);
  vec3 n = vec3(c * sin(lon), sin(lat), c * cos(lon));
  float h = (textureLod(uB, aLL, 0.0).b * 255.0 - 64.0) / 1000.0 * uRelief;
  vN = n;
  vec4 w = uM * vec4(n * (1.0 + h) * uR, 1.0);
  vW = w.xyz;
  gl_Position = uVP * w;
}`;
export const BALL_FS = `
in vec3 vN; in vec3 vW; out vec4 o;
uniform sampler2D uA, uB, uClouds; uniform mat4 uM; uniform float uTime, uCloud, uAir, uCloudTurn;
uniform int uLamp;
void main(){
  vec3 n = normalize(vN);
  vec2 uv = vec2(atan(n.x, n.z) / (2.0 * PI), asin(clamp(n.y, -1.0, 1.0)) / PI + 0.5);
  uv.x = fract(uv.x);
  vec4 a = textureLod(uA, uv, 0.0), b = textureLod(uB, uv, 0.0);
  vec3 east = normalize(vec3(n.z, 0.0, -n.x) + 1e-5), north = cross(n, east);
  vec2 s = (b.rg * 255.0 - 128.0) / 40.0;
  mat3 R = mat3(uM) / length(uM[0].xyz);
  vec3 up = R * n, N = normalize(R * (n - east * s.x * 1.6 - north * s.y * 1.6));
  vec3 L = normalize(uSun - vW), V = normalize(uEye - vW);
  float d = day(up, L), lit = max(dot(N, L), 0.0) * d * shade(vW, up);
  // The clouds above throw their shadow here.
  if (uCloud > 0.0) {
    vec3 Lb = transpose(R) * L, q = normalize(n + Lb * 0.075);
    float c = textureLod(uClouds, vec2(fract(atan(q.x, q.z) / (2.0*PI) + uCloudTurn), asin(clamp(q.y, -1.0, 1.0)) / PI + 0.5), 0.0).r - 0.5 * b.a;
    lit *= 1.0 - 0.55 * smoothstep(1.0 - uCloud, 1.02 - uCloud, c);
  }
  float tone = uAmb + max(-up.y, 0.0) * 0.5 + lit * 5.6 + (a.g * 255.0 - 128.0) / 16.0 * (0.35 + 0.65 * d);
  int row = int(a.r * 255.0 + 0.5);
  float glow = 0.0;
  if (a.a > 0.0) {
    // Water: a glint under the sun, broken into short bars by slow swell.
    vec3 H = normalize(L + V);
    float w = sin(n.y*62.0 + 2.0*sin(n.x*9.0 + uTime*0.35) - uTime*0.7) + 0.6*sin(n.x*31.0 + n.z*27.0 + uTime*0.5);
    float g = pow(max(dot(up, H), 0.0), 90.0) * d * a.a;
    tone += step(0.62, g + 0.24*w) * step(0.08, g) * 2.4;
  }
  // Towns come on as the light goes.
  float night = 1.0 - smoothstep(0.10, 0.45, d);
  if (a.b > 0.94) { tone = max(tone, 4.6); glow = 0.5; } // always lit, in its own colour
  else if (a.b > 0.4 && night > 0.0) { row = uLamp; tone = mix(tone, 5.6, night); glow = 0.55 * night; }
  float rim = pow(clamp(1.0 - dot(up, V), 0.0, 1.0), 4.2);
  o = pack(row, tone, glow, uAir * rim * (0.12 + 0.88 * day(up + V*0.1, L)));
}`;

// ---- models: what stands on a world, ships, stations ----
export const MODEL_VS = `
layout(location=0) in vec3 aP; layout(location=1) in vec4 aN; layout(location=2) in uvec4 aC;
uniform mat4 uVP, uM; uniform float uTime, uSway; uniform vec3 uPivot;
out vec3 vW; out vec3 vNw; flat out ivec4 vC;
void main(){
  vec4 w = uM * vec4(aP, 1.0);
  float s = float(aC.a) / 255.0;
  if (s > 0.0) w.xyz += s * uSway * vec3(sin(uTime*1.3 + aP.x*2.0 + aP.z), 0.0, cos(uTime*1.1 + aP.y*2.0));
  vW = w.xyz;
  vNw = mat3(uM) * aN.xyz;
  vC = ivec4(aC);
  gl_Position = uVP * w;
}`;
export const MODEL_FS = `
in vec3 vW; in vec3 vNw; flat in ivec4 vC; out vec4 o;
uniform float uTime, uAir, uLift; uniform int uLamp;
void main(){
  vec3 N = normalize(vNw), L = normalize(uSun - vW), V = normalize(uEye - vW);
  vec3 up = uBall > 0.0 ? normalize(vW - uMid) : vec3(0.0, 1.0, 0.0);
  float d = uBall > 0.0 ? day(up, L) : 1.0;
  float lit = max(dot(N, L), 0.0) * d * shade(vW, N);
  float tone = uAmb + uLift + 0.3 * d + max(-N.y, 0.0) * 0.5 + lit * 5.0 + (0.5 + 0.5 * dot(N, up)) * 0.8 * d + (float(vC.y) - 128.0) / 16.0 * (0.4 + 0.6 * d);
  float g = float(vC.z) / 255.0, glow = 0.0;
  if (g > 0.0) {
    // Lamps under 0.9 only show after dark.
    float on = g > 0.9 ? 1.0 : 1.0 - smoothstep(0.15, 0.6, d);
    tone = mix(tone, 5.7, on);
    glow = on * g * 0.7;
  }
  float rim = uBall > 0.0 ? pow(clamp(1.0 - dot(up, V), 0.0, 1.0), 4.2) * step(length(vW - uMid), uBall * 1.4) : 0.0;
  o = pack(vC.x, tone, glow, uAir * rim * 0.8 * d);
}`;
export const DEPTH_FS = `void main(){}`;

// ---- clouds: a thin shell with holes ----
export const CLOUD_FS = `
in vec3 vN; in vec3 vW; out vec4 o;
uniform sampler2D uClouds, uB; uniform mat4 uM; uniform float uCloud, uAir, uCloudTurn; uniform int uRow;
void main(){
  vec3 n = normalize(vN);
  vec2 uv = vec2(fract(atan(n.x, n.z) / (2.0*PI) + uCloudTurn), asin(clamp(n.y,-1.0,1.0)) / PI + 0.5);
  float c = textureLod(uClouds, uv, 0.0).r - 0.5 * textureLod(uB, vec2(fract(uv.x - uCloudTurn), uv.y), 0.0).a, e = c - (1.0 - uCloud);
  if (e < 0.0) discard;
  vec3 up = normalize(mat3(uM) * n), L = normalize(uSun - vW), V = normalize(uEye - vW);
  if (dot(up, V) < 0.36) discard; // edge on, a cloud is only a streak
  // Thicker cloud stands higher: lean its light by how fast it thickens.
  float cx = textureLod(uClouds, uv + vec2(0.006, 0.0), 0.0).r - c, cy = textureLod(uClouds, uv + vec2(0.0, 0.012), 0.0).r - c;
  vec3 east = normalize(vec3(n.z, 0.0, -n.x) + 1e-5), north = cross(n, east);
  vec3 N = normalize(mat3(uM) * (n - east * cx * 3.4 - north * cy * 3.4));
  float d = day(up, L);
  float rim = pow(clamp(1.0 - dot(up, V), 0.0, 1.0), 4.2);
  // White on top, one soft shade underneath: anything more and it looks like rock.
  float lit = smoothstep(0.12, 0.62, dot(N, L));
  o = pack(uRow, uAmb + 0.3 + d * (4.0 + 1.9 * lit), 0.0, uAir * rim * d);
}`;

// ---- the air round a world, added to whatever is behind it ----
export const AIR_VS = `
uniform mat4 uVP; uniform vec3 uMid, uRight, uUp; uniform float uSize;
out vec3 vP;
void main(){
  vec2 q = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  vP = uMid + (uRight * q.x + uUp * q.y) * uSize;
  gl_Position = uVP * vec4(vP, 1.0);
}`;
export const AIR_FS = `
in vec3 vP; out vec4 o;
uniform vec3 uSun, uEye, uMid; uniform float uR, uTall, uAir;
void main(){
  vec3 rd = normalize(vP - uEye);
  float t = dot(uMid - uEye, rd);
  vec3 c = uEye + rd * t - uMid;
  float b = length(c);
  if (b < uR * 0.985) discard;
  float f = 1.0 - (b - uR) / (uTall * uR);
  if (f <= 0.0) discard;
  float d = smoothstep(-0.45, 0.75, dot(c / b, normalize(uSun - uMid)));
  o = vec4(0.0, 0.0, 0.0, uAir * f * f * (0.05 + 0.95 * d));
}`;

// ---- a sun: boiling, brightest in the middle ----
export const SUN_FS = `
in vec3 vN; in vec3 vW; out vec4 o;
uniform vec3 uEye; uniform mat4 uM; uniform float uTime; uniform int uRow, uCore;
float fold(vec3 p){
  float a = 0.0, k = 1.0;
  for (int i = 0; i < 5; i++) { p += 0.75 * sin(p.yzx * 1.7 + uTime * (0.10 + 0.05 * float(i)) + float(i) * 1.3); a += k * sin(p.x + p.y * 0.7 + p.z * 0.4); k *= 0.72; p *= 1.32; }
  return a * 0.42;
}
void main(){
  vec3 n = normalize(vN), up = normalize(mat3(uM) * n), V = normalize(uEye - vW);
  // Slow continents of plasma, small grains on them, and darker towards the edge: a ball of fire.
  float c = clamp(dot(up, V), 0.0, 1.0), f = fold(n * 2.4), g = fold(n * 7.0 + 5.0);
  float k = sqrt(c) * 2.75 + f * 0.8 + g * 0.66 * c;
  if (k < 1.0) o = pack(uRow, 3.0, 0.4, 0.0);
  else if (k < 1.75) o = pack(uRow, 5.0, 0.45, 0.0);
  else if (k < 2.4) o = pack(uRow, 6.0, 0.5, 0.0);
  else if (k < 3.05) o = pack(uCore, 5.0, 0.5, 0.0);
  else if (k < 3.7) o = pack(uCore, 6.0, 0.5, 0.0);
  else o = pack(uCore, 7.0, 0.55, 0.0);
}`;
export const CORONA_FS = `
in vec3 vP; out vec4 o;
uniform vec3 uEye, uMid, uRight, uUp; uniform float uR, uTall, uAir, uTime;
void main(){
  vec3 c = vP - uMid;
  float b = length(c), a = atan(dot(c, uUp), dot(c, uRight));
  float rays = 0.5 + 0.5 * sin(a * 14.0 + sin(a * 5.0 + uTime * 0.13) * 1.9 + uTime * 0.05);
  float f = 1.0 - (b - uR) / (uTall * uR * (0.72 + 0.28 * rays));
  if (b < uR * 0.98 || f <= 0.0) discard;
  o = vec4(0.0, 0.0, 0.0, uAir * f * f);
}`;

// ---- small lights: stars, orbit dots, sparks ----
export const DOT_VS = `
layout(location=0) in vec4 aP; layout(location=1) in vec4 aQ; // xyz size | row tone glow phase
uniform mat4 uVP; uniform vec3 uEye; uniform float uTile, uTime, uFine; uniform vec2 uRes;
flat out vec4 vQ; flat out float vS;
void main(){
  vec3 p = aP.xyz;
  float s = aP.w, near = 1.0;
  if (uTile > 0.0) {
    // Endless stars: the same block of them, wherever the camera goes.
    p = uEye + (fract((p * uTile - uEye) / uTile + 0.5) - 0.5) * uTile;
    float d = length(p - uEye);
    near = smoothstep(uTile * 0.5, uTile * 0.36, d) * smoothstep(8.0, 40.0, d);
  }
  gl_Position = uVP * vec4(p, 1.0);
  // Snap to whole pixels of the shown picture, so that a dot is one clean square.
  vec2 g = (gl_Position.xy / gl_Position.w * 0.5 + 0.5) * uRes;
  g = floor(g) + (mod(s, 2.0) < 0.5 ? 0.0 : 0.5);
  gl_Position.xy = (g / uRes * 2.0 - 1.0) * gl_Position.w;
  gl_PointSize = s * uFine;
  vS = s;
  float tw = uTile > 0.0 ? 0.6 * sin(uTime * (0.6 + aQ.w * 1.7) + aQ.w * 40.0) : 0.0;
  vQ = vec4(aQ.x, (aQ.y + tw) * near, aQ.z * near, near);
  if (near < 0.05) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
// The same stars at speed: each one a line as long as the way we came in a moment.
export const STREAK_VS = `
layout(location=0) in vec4 aP; layout(location=1) in vec4 aQ; // xyz end | row tone glow phase
uniform mat4 uVP; uniform vec3 uEye, uPull; uniform float uTile;
flat out int vRow; out float vTone;
void main(){
  vec3 p = uEye + (fract((aP.xyz * uTile - uEye) / uTile + 0.5) - 0.5) * uTile;
  float d = length(p - uEye), k = smoothstep(uTile * 0.5, uTile * 0.3, d);
  gl_Position = uVP * vec4(p + uPull * aP.w * (0.5 + aQ.w), 1.0);
  vRow = int(aQ.x);
  vTone = mix(aQ.y + 1.2, 1.6, aP.w) * k;
  if (k < 0.05) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
export const STREAK_FS = `flat in int vRow; in float vTone; out vec4 o; void main(){ o = pack(vRow, vTone, 0.3, 0.0); }`;
export const DOT_FS = `
flat in vec4 vQ; flat in float vS; out vec4 o;
void main(){
  if (vS > 2.5) {
    // The bigger ones are small crosses.
    vec2 q = abs(gl_PointCoord - 0.5) * vS;
    if (min(q.x, q.y) > 0.5) discard;
    float far = max(q.x, q.y);
    o = pack(int(vQ.x), vQ.y - far * 1.3, vQ.z * (far < 0.6 ? 1.0 : 0.3), 0.0);
    return;
  }
  o = pack(int(vQ.x), vQ.y, vQ.z, 0.0);
}`;

// ---- space: the disc of the galaxy, a slow liquid seen from above, or edge on ----
export const SPACE_FS = `
in vec2 v; out vec4 o;
uniform vec2 uRes; uniform vec3 uEye, uRight, uUp, uFwd; uniform vec2 uTan; uniform float uTime, uDeep;
uniform vec3 uWell[5]; // where each system stirs the disc: x, z, reach
uniform float uPull[5]; uniform vec2 uHaze;
uniform sampler2D uWake; uniform vec4 uWakeBox;
uniform int uRow0;
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
// Folded paint: the warp is applied to itself, so sheets of colour slide over one another.
vec2 fold(vec2 p, float t){
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    p += (0.92 - 0.08*k) * vec2(sin(p.y*1.31 + t*0.23 + k*1.9), cos(p.x*1.17 - t*0.19 + k*2.3));
    p = rot(0.62) * p * 1.07;
  }
  return p;
}
float height(vec2 p, float t){
  vec2 q = fold(p, t);
  float a = sin(q.x*0.83) * 0.5 + sin(q.y*0.71 + 1.3) * 0.5;
  return a + 0.22*sin(q.x*0.37 + q.y*0.53 + a*2.6);
}
void main(){
  vec2 px = floor(v * uRes);
  vec2 s = ((px + 0.5) / uRes * 2.0 - 1.0) * uTan;
  vec3 rd = normalize(uFwd + uRight * s.x + uUp * s.y);
  float down = -rd.y;
  float tone, haze = 1.0; int row = uRow0;
  float t = down > 0.004 ? (uEye.y + uDeep) / down : 1e5;
  vec2 g = uEye.xz + rd.xz * min(t, 9000.0);
  // Who owns this stretch of space?
  float w[5]; float best = 0.0, second = 0.0; int bi = 0, si = 0;
  for (int i = 0; i < 5; i++) {
    float d = length(g - uWell[i].xy) / uWell[i].z;
    w[i] = i == 0 ? 0.32 + exp(-d*d) : 1.25 * exp(-d*d);
    if (w[i] > best) { second = best; si = bi; best = w[i]; bi = i; } else if (w[i] > second) { second = w[i]; si = i; }
  }
  float band = exp(-abs(rd.y) * 7.0);
  float sky = 0.55 + 2.1 * band * (0.55 + 0.45 * sin(atan(rd.x, rd.z) * 3.0 + 1.0));
  if (t < 8000.0) {
    vec2 q = g;
    vec2 wk = (q - uWakeBox.xy) / uWakeBox.zw + 0.5;
    if (all(greaterThan(wk, vec2(0.0))) && all(lessThan(wk, vec2(1.0)))) q -= textureLod(uWake, wk, 0.0).zw * uWakeBox.zw;
    float lift = 0.0;
    for (int i = 0; i < 5; i++) {
      vec2 d = q - uWell[i].xy; float r = length(d) / uWell[i].z;
      q = uWell[i].xy + rot(uPull[i] * 2.6 * exp(-r*r*2.2) / (0.25 + r)) * d;
      lift += uPull[i] * exp(-r*r*5.0);
    }
    vec2 p = q / 88.0;
    float e = 0.05, h = height(p, uTime), hx = height(p + vec2(e, 0.0), uTime), hy = height(p + vec2(0.0, e), uTime);
    vec2 gr = vec2(hx - h, hy - h) / e;
    float lit = dot(normalize(vec3(-gr * 0.8, 1.0)), normalize(vec3(-0.45, 0.5, 0.7)));
    tone = 1.55 + h * 0.95 + (lit - 0.66) * 1.5 + lift * 1.7;
    haze = smoothstep(uHaze.x, uHaze.y, t);
    tone = mix(tone, sky, haze);
    // Two systems' colours meet like two paints: the fold decides how far each one reaches.
    row += second / best + h * 0.5 * (1.0 - haze) > 1.02 ? si : bi;
  } else { tone = sky; row += bi; }
  o = pack(row, tone, 0.0, 0.0);
}`;

// ---- the wake: a small fluid on the disc, moving with the camera ----
export const WAKE_FS = `
in vec2 v; out vec4 o;
uniform sampler2D uS; uniform vec2 uPx, uMove; uniform float uDt; uniform vec4 uP[6]; uniform vec4 uF[6]; uniform int uN;
void main(){
  vec2 q = v + uMove;
  vec2 vel = texture(uS, q).rg;
  vec2 back = q - vel * uDt;
  vec4 s = texture(uS, back);
  vec4 l = texture(uS, q - vec2(uPx.x,0.)), r = texture(uS, q + vec2(uPx.x,0.)), d = texture(uS, q - vec2(0.,uPx.y)), t = texture(uS, q + vec2(0.,uPx.y));
  vec4 lb = texture(uS, q - uPx), rt = texture(uS, q + uPx), lt = texture(uS, q + vec2(-uPx.x,uPx.y)), rb = texture(uS, q + vec2(uPx.x,-uPx.y));
  s.xy += 0.22 * vec2(r.x + l.x - 2.0*s.x + 0.25*(rt.y - rb.y - lt.y + lb.y), t.y + d.y - 2.0*s.y + 0.25*(rt.x - lt.x - rb.x + lb.x));
  s.xy += 0.06 * (l.xy + r.xy + d.xy + t.xy - 4.0*s.xy);
  for (int i = 0; i < uN; i++) { vec2 e = v - uP[i].xy; s.xy += uF[i].xy * exp(-dot(e,e) / (uP[i].z*uP[i].z)); }
  s.xy *= exp(-uDt * 0.9);
  s.zw = (s.zw + s.xy * uDt) * exp(-uDt * 0.35);
  vec2 edge = smoothstep(vec2(0.0), vec2(0.08), v) * smoothstep(vec2(0.0), vec2(0.08), 1.0 - v);
  o = clamp(s, -2.0, 2.0) * min(edge.x, edge.y);
}`;

// ---- the vote: which material and which flat tone each shown pixel gets ----
export const VOTE_FS = `
in vec2 v; out vec4 o;
uniform sampler2D uG, uZ, uSky; uniform vec2 uRes; uniform float uNear, uFar; uniform int uFine;
float lin(float d){ d = d * 2.0 - 1.0; return 2.0*uNear*uFar / (uFar + uNear - d*(uFar - uNear)); }
float z(ivec2 p){ return lin(texelFetch(uZ, clamp(p, ivec2(0), ivec2(uRes) - 1) * uFine + uFine / 2, 0).r); }
void main(){
  ivec2 p = ivec2(v * uRes);
  vec4 sky = texelFetch(uSky, p, 0);
  // Collect the samples by material. What stands in front counts a little more, so thin things hold.
  int row[4] = int[4](-1, -1, -1, -1);
  float n[4] = float[4](0., 0., 0., 0.), tone[4] = float[4](0., 0., 0., 0.), glow[4] = float[4](0., 0., 0., 0.);
  float air = 0.0;
  for (int j = 0; j < uFine; j++) for (int i = 0; i < uFine; i++) {
    ivec2 q = p * uFine + ivec2(i, j);
    vec4 g = texelFetch(uG, q, 0);
    air += g.a;
    bool behind = texelFetch(uZ, q, 0).r > 0.99999;
    if (behind) g = sky;
    int r = int(g.r * 255.0 + 0.5);
    float w = behind ? 0.7 : g.b > 0.3 ? 2.2 : 1.0;
    for (int k = 0; k < 4; k++) if (row[k] == r || row[k] < 0) { row[k] = r; n[k] += w; tone[k] += w * g.g; glow[k] += w * g.b; break; }
  }
  int k = 0;
  for (int i = 1; i < 4; i++) if (n[i] > n[k]) k = i;
  float t = tone[k] / n[k] * 8.0, gl = glow[k] / n[k];
  // An edge in front of something further away catches a little light; what is behind it, a little shade.
  float me = z(p);
  if (me < uFar * 0.9) {
    float a = z(p + ivec2(0,1)), c = z(p + ivec2(-1,0)), e = z(p + ivec2(1,0)), f = z(p + ivec2(0,-1));
    float far = 0.006 * me + 0.14;
    if (max(a - me, c - me) > far && gl < 0.2) t += 0.6 * smoothstep(1.5, 4.0, t);
    if (max(max(me - a, me - c), max(me - e, me - f)) > far) t -= 0.7;
  }
  o = vec4(float(row[k]) / 255.0, clamp(floor(t + 0.5), 0.0, 7.0) / 8.0, gl, floor(air / float(uFine * uFine) * 5.0 + 0.5) / 5.0);
}`;
// ---- the last pass: lone pixels join their neighbours, then tones become colours ----
export const INK_FS = `
in vec2 v; out vec4 o;
uniform sampler2D uG, uLut; uniform vec2 uRes; uniform vec3 uAirA, uAirB;
vec4 at(ivec2 p){ return texelFetch(uG, clamp(p, ivec2(0), ivec2(uRes) - 1), 0); }
bool same(vec4 a, vec4 b){ return abs(a.r - b.r) < 0.002 && abs(a.g - b.g) < 0.06; }
void main(){
  ivec2 p = ivec2(v * uRes);
  vec4 g = at(p);
  if (g.b < 0.25) {
    vec4 q[4] = vec4[4](at(p + ivec2(0,1)), at(p + ivec2(-1,0)), at(p + ivec2(1,0)), at(p + ivec2(0,-1)));
    int mine = 0, best = 0, bi = 0;
    for (int i = 0; i < 4; i++) {
      if (same(q[i], g)) mine++;
      int c = 0;
      for (int j = 0; j < 4; j++) if (same(q[i], q[j])) c++;
      if (q[i].b < 0.25 && c > best) { best = c; bi = i; }
    }
    if (mine == 0 && best >= 2 || mine == 1 && best == 3) g.rg = q[bi].rg;
  }
  vec3 c = texelFetch(uLut, ivec2(int(g.g * 8.0 + 0.5), int(g.r * 255.0 + 0.5)), 0).rgb;
  c = mix(c, mix(uAirA, uAirB, smoothstep(0.3, 1.0, g.a)), min(g.a, 0.86));
  o = vec4(c, g.b);
}`;
export const BRIGHT_FS = `in vec2 v; out vec4 o; uniform sampler2D uG; void main(){ vec4 c = texture(uG, v); o = vec4(c.rgb * c.a, 1.0); }`;
export const BLUR_FS = `
in vec2 v; out vec4 o; uniform sampler2D uG; uniform vec2 uPx;
void main(){
  vec4 s = texture(uG, v) * 4.0;
  s += texture(uG, v + uPx) + texture(uG, v - uPx) + texture(uG, v + vec2(uPx.x,-uPx.y)) + texture(uG, v - vec2(uPx.x,-uPx.y));
  o = s / 8.0;
}`;
export const SHOW_FS = `
in vec2 v; out vec4 o; uniform sampler2D uG, uG1, uG2, uG3; uniform float uFade; uniform vec3 uFadeTo;
void main(){
  vec3 c = texture(uG, v).rgb, b = texture(uG1, v).rgb * 0.35 + texture(uG2, v).rgb * 0.45 + texture(uG3, v).rgb * 0.55;
  c = 1.0 - (1.0 - c) * (1.0 - min(b, 1.0));
  vec2 q = v - 0.5;
  c *= 1.0 - 0.28 * smoothstep(0.35, 0.85, length(q));
  o = vec4(mix(c, uFadeTo, uFade), 1.0);
}`;
