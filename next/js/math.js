// Vectors are plain arrays, matrices are column-major Float32Arrays, as WebGL wants them.
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mulS = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const mad = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => mulS(a, 1 / (len(a) || 1));
export const lerp = (a, b, t) => a + (b - a) * t;
export const mix = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** How far to move towards a target this frame: frame rate does not matter. */
export const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
export const RAD = Math.PI / 180;

/** Latitude and longitude in degrees to a unit vector. Longitude 0 faces +z, 90 faces +x. */
export const latLon = (lat, lon) => {
  const c = Math.cos(lat * RAD);
  return [c * Math.sin(lon * RAD), Math.sin(lat * RAD), c * Math.cos(lon * RAD)];
};

export function perspective(fovY, aspect, near, far) {
  const f = 1 / Math.tan(fovY / 2),
    m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[10] = (far + near) / (near - far);
  m[11] = -1;
  m[14] = (2 * far * near) / (near - far);
  return m;
}
export function ortho(r, near, far) {
  const m = new Float32Array(16);
  m[0] = m[5] = 1 / r;
  m[10] = 2 / (near - far);
  m[14] = (far + near) / (near - far);
  m[15] = 1;
  return m;
}
export function lookAt(eye, at, up = [0, 1, 0]) {
  const z = norm(sub(eye, at)),
    x = norm(cross(up, z)),
    y = cross(z, x);
  return new Float32Array([
    x[0],
    y[0],
    z[0],
    0,
    x[1],
    y[1],
    z[1],
    0,
    x[2],
    y[2],
    z[2],
    0,
    -dot(x, eye),
    -dot(y, eye),
    -dot(z, eye),
    1,
  ]);
}
export function mul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      o[c * 4 + r] =
        a[r] * b[c * 4] +
        a[4 + r] * b[c * 4 + 1] +
        a[8 + r] * b[c * 4 + 2] +
        a[12 + r] * b[c * 4 + 3];
  return o;
}
/** Position, rotation (a 3x3 as three column vectors) and scale to a matrix. */
export const compose = (p, [x, y, z], s = 1) =>
  new Float32Array([
    x[0] * s,
    x[1] * s,
    x[2] * s,
    0,
    y[0] * s,
    y[1] * s,
    y[2] * s,
    0,
    z[0] * s,
    z[1] * s,
    z[2] * s,
    0,
    p[0],
    p[1],
    p[2],
    1,
  ]);
/** Turn vector v round unit axis k by angle a. */
export const spin = (v, k, a) => {
  const c = Math.cos(a),
    s = Math.sin(a),
    d = dot(k, v) * (1 - c),
    x = cross(k, v);
  return [
    v[0] * c + x[0] * s + k[0] * d,
    v[1] * c + x[1] * s + k[1] * d,
    v[2] * c + x[2] * s + k[2] * d,
  ];
};
/** Axes for something standing on a ball at unit vector `up`, facing `heading` degrees from north. */
export function standing(up, heading = 0) {
  const pole = Math.abs(up[1]) > 0.999 ? [0, 0, 1] : [0, 1, 0];
  const east = norm(cross(pole, up)),
    north = cross(up, east);
  const a = heading * RAD,
    x = add(mulS(east, Math.cos(a)), mulS(north, -Math.sin(a)));
  return [x, up, cross(x, up)];
}
/** Column vectors a times b, both 3x3. */
export const mul3 = (a, b) =>
  b.map((c) => [0, 1, 2].map((i) => a[0][i] * c[0] + a[1][i] * c[1] + a[2][i] * c[2]));
/** Axes (three column vectors) to a quaternion [x, y, z, w], and back. */
export function quat([x, y, z]) {
  const q = [
    1 + x[0] - y[1] - z[2],
    1 - x[0] + y[1] - z[2],
    1 - x[0] - y[1] + z[2],
    1 + x[0] + y[1] + z[2],
  ].map((v) => Math.sqrt(Math.max(0, v)) / 2);
  // The largest one is sure; the others follow from it.
  const k = q.indexOf(Math.max(...q)),
    s = 1 / (4 * q[k]);
  const [a, b, c] = [y[2] - z[1], z[0] - x[2], x[1] - y[0]],
    [d, e, f] = [x[1] + y[0], z[0] + x[2], y[2] + z[1]];
  return [
    [q[0], d * s, e * s, a * s],
    [d * s, q[1], f * s, b * s],
    [e * s, f * s, q[2], c * s],
    [a * s, b * s, c * s, q[3]],
  ][k];
}
export const axesOf = ([x, y, z, w]) => [
  [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w)],
  [2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w)],
  [2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)],
];
/** From turn a to turn b, the short way round. */
export function slerp(a, b, t) {
  let d = a.reduce((s, v, i) => s + v * b[i], 0);
  const k = d < 0 ? -1 : 1;
  d = Math.min(1, d * k);
  const o = Math.acos(d),
    s = Math.sin(o),
    u = s < 1e-4 ? 1 - t : Math.sin((1 - t) * o) / s,
    v = (s < 1e-4 ? t : Math.sin(t * o) / s) * k;
  const q = a.map((x, i) => x * u + b[i] * v),
    l = Math.hypot(...q);
  return q.map((x) => x / l);
}
/** World to screen: x, y in 0..1 (y down), w the distance along the view. */
export function project(vp, p) {
  const w = vp[3] * p[0] + vp[7] * p[1] + vp[11] * p[2] + vp[15];
  return {
    x: ((vp[0] * p[0] + vp[4] * p[1] + vp[8] * p[2] + vp[12]) / w) * 0.5 + 0.5,
    y: 0.5 - ((vp[1] * p[0] + vp[5] * p[1] + vp[9] * p[2] + vp[13]) / w) * 0.5,
    w,
  };
}
