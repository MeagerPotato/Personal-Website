// Worlds are drawn into a picture that holds no colours, only: which material (r), which tone of it
// (g), how much it glows (b), how much air is in front (a). It is a few times finer than what is
// shown. Each sample gets one flat colour, and each pixel on screen is the mix of the samples under
// it: flat inside a shape, and a blend where an edge crosses it. So a shape that moves slides through
// the pixels. (One winner a pixel is crisper in a still, but then whole pixels flip as things turn,
// which looks like static and like a low frame rate.) No dither.

export const COMMON = `
const float PI = 3.14159265;
vec4 pack(int row, float tone, float glow, float air){
  return vec4(float(row) / 255.0, clamp(tone, 0.0, 7.0) / 8.0, glow, air);
}`;
/** Straight to colours, for what is not a world: stars and space. */
export const INK = `
uniform sampler2D uLut;
vec3 flatInk(int row, int tone){ return texelFetch(uLut, ivec2(clamp(tone, 0, 7), row), 0).rgb; }
// Flat tones, with the edge between two of them as wide as \`w\` says.
vec3 ink(int row, float t, float w){
  t = clamp(t, 0.0, 7.0);
  float k = floor(t);
  return mix(flatInk(row, int(k)), flatInk(row, int(k) + 1), clamp((t - k - 0.5) / max(w, 1e-4) + 0.5, 0.0, 1.0));
}`;

export const LIGHT = `
uniform vec3 uSun, uEye, uMid; uniform mat4 uSVP; uniform lowp sampler2DShadow uSM; uniform float uShadow, uAmb, uBall;
// 1 in the light, 0 where something stands between here and the sun.
float shade(vec3 wp, vec3 n){
  if (uShadow < 0.5) return 1.0;
  vec3 q = (uSVP * vec4(wp + n * 0.05, 1.0)).xyz * 0.5 + 0.5;
  if (any(lessThan(q, vec3(0.0))) || any(greaterThan(q, vec3(1.0)))) return 1.0;
  // The card mixes four neighbours, which puts the edge between texels: it glides, and stays sharp.
  return smoothstep(0.3, 0.7, texture(uSM, vec3(q.xy, q.z - 0.002)));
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
// What is painted here. The map holds one material a texel, and materials cannot be mixed: so of the
// nine texels round this place, near ones counting most, the material that weighs most wins. An edge
// then runs smoothly between them instead of in teeth. The tone, lamp and glint are mixed.
vec4 paint(vec2 uv){
  ivec2 size = textureSize(uA, 0);
  vec2 q = uv * vec2(size), f = fract(q) - 0.5;
  ivec2 p = ivec2(floor(q));
  vec3 wx = vec3(0.5 * (0.5 - f.x) * (0.5 - f.x), 0.75 - f.x * f.x, 0.5 * (0.5 + f.x) * (0.5 + f.x));
  vec3 wy = vec3(0.5 * (0.5 - f.y) * (0.5 - f.y), 0.75 - f.y * f.y, 0.5 * (0.5 + f.y) * (0.5 + f.y));
  // Each ground votes for itself, and so does each kind of light on it (none, a lamp, always lit).
  vec4 sum[4] = vec4[4](vec4(0.0), vec4(0.0), vec4(0.0), vec4(0.0)); vec4 n = vec4(0.0), id = vec4(-1.0);
  for (int j = 0; j < 3; j++) for (int i = 0; i < 3; i++) {
    vec4 t = texelFetch(uA, ivec2((p.x + i - 1 + size.x) % size.x, clamp(p.y + j - 1, 0, size.y - 1)), 0);
    float w = wx[i] * wy[j], me = floor(t.r * 255.0 + 0.5) + 256.0 * floor(t.b * 2.0 + 0.5);
    for (int k = 0; k < 4; k++) if (id[k] == me || id[k] < 0.0) { id[k] = me; n[k] += w; sum[k] += t * w; break; }
  }
  int k = 0;
  for (int i = 1; i < 4; i++) if (n[i] > n[k]) k = i;
  return sum[k] / n[k];
}
void main(){
  vec3 n = normalize(vN);
  vec2 uv = vec2(atan(n.x, n.z) / (2.0 * PI), asin(clamp(n.y, -1.0, 1.0)) / PI + 0.5);
  uv.x = fract(uv.x);
  vec4 a = paint(uv), b = textureLod(uB, uv, 0.0);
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

// ---- a sun: boiling, brightest in the middle, and each (uKind) in its own way ----
export const SUN_FS = `
in vec3 vN; in vec3 vW; out vec4 o;
uniform vec3 uEye; uniform mat4 uM; uniform float uTime; uniform int uRow, uCore, uKind;
float fold(vec3 p){
  float a = 0.0, k = 1.0;
  for (int i = 0; i < 5; i++) { p += 0.75 * sin(p.yzx * 1.7 + uTime * (0.10 + 0.05 * float(i)) + float(i) * 1.3); a += k * sin(p.x + p.y * 0.7 + p.z * 0.4); k *= 0.72; p *= 1.32; }
  return a * 0.42;
}
/** Where n is on a cube round the ball, in squares of 1/N: which square, and where in it. */
vec3 square(vec3 n, float N, out vec2 q){
  vec3 a = abs(n), f = a.x > a.y && a.x > a.z ? vec3(n.yz / a.x, sign(n.x)) : a.y > a.z ? vec3(n.zx / a.y, 2.0 * sign(n.y)) : vec3(n.xy / a.z, 3.0 * sign(n.z));
  vec2 g = atan(f.xy) * 1.27324 * N;
  q = fract(g) - 0.5;
  vec2 c = tan((floor(g) + 0.5) / N * 0.785398);
  float s = sign(f.z);
  return normalize(abs(f.z) < 1.5 ? vec3(s, c) : abs(f.z) < 2.5 ? vec3(c.y, s, c.x) : vec3(c, s));
}
void main(){
  vec3 n = normalize(vN), up = normalize(mat3(uM) * n), V = normalize(uEye - vW);
  float c = clamp(dot(up, V), 0.0, 1.0), k = sqrt(c) * 2.75, line = 0.0, dark = 0.0;
  if (uKind == 0) {
    // Software: plasma in blocks, with paths between them that signals run along.
    vec2 q; vec3 m = square(n, 8.0, q);
    float e = max(abs(q.x), abs(q.y));
    k = sqrt(clamp(dot(normalize(mat3(uM) * m), V), 0.0, 1.0)) * 2.5 + fold(m * 2.4) * 1.3;
    float h = fract(sin(dot(floor(m * 40.0), vec3(12.99, 78.23, 37.72))) * 43758.5);
    h = fract(h + uTime * 0.03);
    if (e > 0.45) k -= 0.5;
    else if (h > 0.86 && e < 0.24) line = 1.0;
    else if (h < 0.1) dark = step(e, 0.32);
  } else if (uKind == 1) {
    // Hardware: a crust of plates, and molten metal in the cracks.
    float f = fold(n * 3.4), g = fold(n * 2.3 + 9.0), w = min(abs(f), abs(g) * 1.2);
    k = sqrt(c) * 0.9 + 0.25 + fold(n * 6.0 + 5.0) * 0.55;
    if (w < 0.05) line = 1.0;
    else if (w < 0.13) k = 2.8;
    else if (w < 0.2) k = max(k, 1.9);
  } else if (uKind == 2) {
    // Hackathons: bands that slide past each other, and rings spreading from where something went off.
    float s = n.y * 5.0 + 1.1 * fold(n * 1.6), a = 0.9 * sin(n.y * 4.0) + uTime * 0.02;
    vec3 m = vec3(n.x * cos(a) - n.z * sin(a), n.y, n.x * sin(a) + n.z * cos(a));
    k += 0.75 * sin(s * 1.9) + fold(m * vec3(3.0, 8.0, 3.0)) * 0.6;
    for (int i = 0; i < 4; i++) {
      float j = float(i), t = uTime * 0.09 + j * 0.25, b = floor(t) * 2.4 + j * 1.9, y = sin(b * 1.7) * 0.6;
      float d = acos(clamp(dot(n, vec3(cos(b) * sqrt(1.0 - y * y), y, sin(b) * sqrt(1.0 - y * y))), -1.0, 1.0)), r = fract(t);
      if (abs(d - r * 0.75) < 0.035 * (1.0 - r)) line = 1.0;
      else if (d < r * 0.75) k += 0.5 * (1.0 - r);
    }
  } else {
    // Research: a field drawn as a map, line by line, round two dark poles.
    float f = fold(n * 1.7), g = f * 2.2 + n.y * 2.0, w = abs(fract(g) - 0.5);
    k += (floor(g) - 0.5) * 0.42 + 0.2;
    if (w > 0.44) line = 1.0;
    dark = step(1.9, abs(n.y) * 2.2 + f * 0.25);
  }
  if (line > 0.0) { o = pack(uCore, 5.0 + 2.0 * smoothstep(0.1, 0.5, c), 0.55, 0.0); return; }
  if (dark > 0.0) k = min(k, 0.9 + c * 0.6);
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
uniform mat4 uVP; uniform vec3 uEye; uniform float uTile, uTime, uFine, uUnit; uniform vec2 uRes;
flat out vec4 vQ; flat out vec4 vS; // vS: size, where its middle is, in pixels, and how wide its parts are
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
  gl_PointSize = uTile > 0.0 ? s * uUnit + 2.0 : s * uUnit * uFine;
  vS = vec4(s, (gl_Position.xy / gl_Position.w * 0.5 + 0.5) * uRes, uUnit);
  float tw = uTile > 0.0 ? 0.6 * sin(uTime * (0.6 + aQ.w * 1.7) + aQ.w * 40.0) : 0.0;
  vQ = vec4(aQ.x, aQ.y + tw, aQ.z, near);
  if (near < 0.02) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
export const DOT_FS = `
flat in vec4 vQ; flat in vec4 vS; out vec4 o;
void main(){ o = pack(int(vQ.x), vQ.y, vQ.z, 0.0); }`;
// A star is a small square, or a small cross. It covers each pixel under it by as much as it
// lies on it, so it glides instead of hopping from one to the next.
export const STAR_FS = `
flat in vec4 vQ; flat in vec4 vS; out vec4 o;
void main(){
  vec2 d = abs(gl_FragCoord.xy - vS.yz), one = clamp((vS.w + 1.0) * 0.5 - d, 0.0, 1.0), all = clamp((vS.x * vS.w + 1.0) * 0.5 - d, 0.0, 1.0);
  float far = max(d.x, d.y) / vS.w, k = vS.x > 2.5 ? max(all.x * one.y, one.x * all.y) : one.x * one.y;
  if (k <= 0.0) discard;
  float t = vQ.y - (vS.x > 2.5 ? far * 1.3 : 0.0);
  o = vec4(ink(int(vQ.x), t, 1.0), vQ.z * smoothstep(1.4, 0.4, far)) * pow(k, 0.75) * vQ.w;
}`;
// The same stars at speed: each one a line as long as the way we came in a moment.
export const STREAK_VS = `
layout(location=0) in vec4 aP; layout(location=1) in vec4 aQ; // xyz corner | row tone glow phase
uniform mat4 uVP; uniform vec3 uEye, uPull; uniform vec2 uRes; uniform float uTile, uUnit;
flat out int vRow; out vec2 vTone;
void main(){
  vec3 p = uEye + (fract((aP.xyz * uTile - uEye) / uTile + 0.5) - 0.5) * uTile;
  float d = length(p - uEye), k = smoothstep(uTile * 0.5, uTile * 0.3, d);
  // A line as wide as a small star: its two ends, cut where it passes the eye, and a step to the side.
  float end = floor(aP.w / 2.0), near = 0.5;
  vec4 a = uVP * vec4(p, 1.0), b = uVP * vec4(p + uPull * (0.5 + aQ.w), 1.0), c = a, e = b;
  if (a.w < near) c = mix(a, b, (near - a.w) / (b.w - a.w));
  if (b.w < near) e = mix(b, a, (near - b.w) / (a.w - b.w));
  vec2 way = (e.xy / e.w - c.xy / c.w) * uRes;
  way /= max(length(way), 1e-3);
  gl_Position = end > 0.5 ? e : c;
  gl_Position.xy += vec2(-way.y, way.x) * (mod(aP.w, 2.0) * 2.0 - 1.0) * max(uUnit, 1.0) / uRes * gl_Position.w;
  vRow = int(aQ.x);
  vTone = vec2(aQ.y + 1.2, k * (1.0 - end));
  if (k < 0.02 || max(a.w, b.w) < near) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;
export const STREAK_FS = `flat in int vRow; in vec2 vTone; out vec4 o; void main(){ o = vec4(ink(vRow, vTone.x, 1.0), 0.3) * vTone.y; }`;

// ---- space: the disc of the galaxy, a slow liquid seen from above, or edge on ----
export const SPACE_FS = `
in vec2 v; out vec4 o;
uniform vec2 uRes; uniform vec3 uEye, uRight, uUp, uFwd; uniform vec2 uTan; uniform float uTime, uDeep;
uniform vec3 uWell[5]; // where each system stirs the disc: x, z, reach
uniform float uPull[5], uOwn[5]; uniform vec2 uHaze;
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
  float tone, haze = 1.0, mine = -1.0;
  float t = down > 0.004 ? (uEye.y + uDeep) / down : 1e5;
  vec2 g = uEye.xz + rd.xz * min(t, 9000.0);
  // Who owns this stretch of space?
  float w[5]; int bi = 0, si = 0;
  for (int i = 0; i < 5; i++) {
    float d = length(g - uWell[i].xy) / uWell[i].z;
    w[i] = i == 0 ? 0.32 + uOwn[0] * exp(-d*d) : 1.25 * uOwn[i] * exp(-d*d);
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
    // Their colours meet like wet paints: the fold decides how far each one reaches, and the two
    // that reach furthest here share the pixel.
    float best = -1.0, next = -1.0;
    for (int i = 0; i < 5; i++) {
      float s = w[i] * (1.0 + 0.45 * sin(h * 2.2 + float(i) * 2.4) * (1.0 - haze));
      if (s > best) { next = best; si = bi; best = s; bi = i; } else if (s > next) { next = s; si = i; }
    }
    mine = (next - best) / best;
  } else tone = sky;
  float soft = fwidth(tone);
  vec3 c = ink(uRow0 + bi, tone, soft);
  float k = clamp(mine / max(fwidth(mine), 1e-4) * 0.5 + 0.5, 0.0, 0.5);
  if (k > 0.0) c = mix(c, ink(uRow0 + si, tone, soft), k);
  o = vec4(c, 0.0);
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

// ---- samples to pixels ----
export const MIX_FS = `
in vec2 v; out vec4 o;
uniform sampler2D uG, uZ, uSky; uniform vec2 uRes; uniform float uNear, uFar; uniform int uFine, uEdge; uniform vec3 uAirA, uAirB;
float lin(float d){ d = d * 2.0 - 1.0; return 2.0*uNear*uFar / (uFar + uNear - d*(uFar - uNear)); }
float z(ivec2 q){ return lin(texelFetch(uZ, clamp(q, ivec2(0), ivec2(uRes) * uFine - 1), 0).r); }
void main(){
  ivec2 p = ivec2(v * uRes);
  vec4 sky = texelFetch(uSky, p, 0);
  // The samples by colour: what covers most of the pixel counts a little more than its share, so
  // that shapes stay crisp.
  int key[5] = int[5](-1, -1, -1, -1, -1);
  float n[5] = float[5](0., 0., 0., 0., 0.);
  vec4 sum[5] = vec4[5](vec4(0), vec4(0), vec4(0), vec4(0), vec4(0));
  for (int j = 0; j < uFine; j++) for (int i = 0; i < uFine; i++) {
    ivec2 q = p * uFine + ivec2(i, j);
    vec4 g = texelFetch(uG, q, 0);
    float d = texelFetch(uZ, q, 0).r, w = 0.7;
    int r = 1000;
    vec4 c = sky;
    if (d < 0.99999) {
      // An edge in front of something further away catches a little light; what is behind it, a
      // little shade.
      float t = g.g * 8.0, me = lin(d), far = 0.006 * me + 0.14;
      float a = z(q + ivec2(0,uEdge)), b = z(q - ivec2(uEdge,0)), e = z(q + ivec2(uEdge,0)), f = z(q - ivec2(0,uEdge));
      if (max(a - me, b - me) > far && g.b < 0.2) t += 0.6 * smoothstep(1.5, 4.0, t);
      if (max(max(me - a, me - b), max(me - e, me - f)) > far) t -= 0.7;
      int row = int(g.r * 255.0 + 0.5), tone = int(clamp(t + 0.5, 0.0, 7.0));
      r = row * 8 + tone;
      c = vec4(flatInk(row, tone), g.b);
      w = g.b > 0.3 ? 2.0 : 1.0;
    }
    float air = floor(g.a * 5.0 + 0.5) / 5.0;
    c.rgb = mix(c.rgb, mix(uAirA, uAirB, smoothstep(0.3, 1.0, air)), min(air, 0.86));
    c.rgb *= c.rgb; // light adds up, not its square root
    for (int k = 0; k < 5; k++) if (key[k] == r || key[k] < 0 || k == 4) { key[k] = r; n[k] += w; sum[k] += w * c; break; }
  }
  vec4 c = vec4(0.0); float all = 0.0;
  for (int k = 0; k < 5; k++) if (n[k] > 0.0) { float s = pow(n[k], 0.5); c += sum[k] * s; all += n[k] * s; }
  c /= all;
  o = vec4(sqrt(c.rgb), c.a);
}`;
export const BRIGHT_FS = `
in vec2 v; out vec4 o; uniform sampler2D uG; uniform int uStep;
void main(){
  vec3 s = vec3(0.0); ivec2 p = ivec2(gl_FragCoord.xy) * uStep, end = textureSize(uG, 0) - 1;
  for (int j = 0; j < uStep; j++) for (int i = 0; i < uStep; i++) { vec4 c = texelFetch(uG, min(p + ivec2(i, j), end), 0); s += c.rgb * c.a; }
  o = vec4(s / float(uStep * uStep), 1.0);
}`;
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
