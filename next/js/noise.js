// Seeded noise. The same seed gives the same planet on every device.
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const P = new Uint8Array(512);
{
  const r = rng(77),
    a = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  for (let i = 0; i < 512; i++) P[i] = a[i & 255];
}
const grad = (h, x, y, z) => {
  h &= 15;
  const u = h < 8 ? x : y,
    v = h < 4 ? y : h === 12 || h === 14 ? x : z;
  return (h & 1 ? -u : u) + (h & 2 ? -v : v);
};
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
/** Gradient noise, about -1..1. */
export function noise(x, y, z) {
  const xi = Math.floor(x),
    yi = Math.floor(y),
    zi = Math.floor(z);
  x -= xi;
  y -= yi;
  z -= zi;
  const X = xi & 255,
    Y = yi & 255,
    Z = zi & 255;
  const u = fade(x),
    v = fade(y),
    w = fade(z);
  const A = P[X] + Y,
    B = P[X + 1] + Y,
    AA = P[A & 255] + Z,
    AB = P[(A + 1) & 255] + Z,
    BA = P[B & 255] + Z,
    BB = P[(B + 1) & 255] + Z;
  const l = (a, b, t) => a + (b - a) * t;
  return l(
    l(
      l(grad(P[AA], x, y, z), grad(P[BA], x - 1, y, z), u),
      l(grad(P[AB], x, y - 1, z), grad(P[BB], x - 1, y - 1, z), u),
      v,
    ),
    l(
      l(grad(P[AA + 1], x, y, z - 1), grad(P[BA + 1], x - 1, y, z - 1), u),
      l(grad(P[AB + 1], x, y - 1, z - 1), grad(P[BB + 1], x - 1, y - 1, z - 1), u),
      v,
    ),
    w,
  );
}
/** Layers of noise at point n (a unit vector) and frequency f. */
export function fbm(n, f, oct = 4, seed = 0) {
  let s = 0,
    a = 0.5,
    x = n[0] * f + seed * 7.1,
    y = n[1] * f - seed * 3.7,
    z = n[2] * f + seed * 1.9;
  for (let i = 0; i < oct; i++) {
    s += a * noise(x, y, z);
    x = x * 2.02 + 11.3;
    y = y * 2.02 + 5.1;
    z = z * 2.02 - 7.7;
    a *= 0.5;
  }
  return s;
}
/** Ridges: sharp crests, for mountains. 0..1 */
export function ridge(n, f, oct = 4, seed = 0) {
  let s = 0,
    a = 0.5,
    x = n[0] * f + seed * 7.1,
    y = n[1] * f - seed * 3.7,
    z = n[2] * f + seed * 1.9;
  for (let i = 0; i < oct; i++) {
    const r = 1 - Math.abs(noise(x, y, z));
    s += a * r * r;
    x = x * 2.05 + 3.3;
    y = y * 2.05 + 9.1;
    z = z * 2.05 - 1.7;
    a *= 0.5;
  }
  return s;
}
