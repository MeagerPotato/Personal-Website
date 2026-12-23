import { deflateSync } from 'node:zlib';
const T = Int32Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n;
});
const crc = (b) => {
  let v = -1;
  for (const x of b) v = T[(v ^ x) & 255] ^ (v >>> 8);
  return (v ^ -1) >>> 0;
};
const chunk = (type, data) => {
  const b = Buffer.concat([Buffer.from(type), data]);
  const n = Buffer.alloc(4), s = Buffer.alloc(4);
  n.writeUInt32BE(data.length);
  s.writeUInt32BE(crc(b));
  return Buffer.concat([n, b, s]);
};
/** An indexed PNG: `d` holds palette indices, 0 is transparent, `colors[i]` is index i + 1. */
export function indexedPng(w, h, d, colors) {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 3, 0, 0, 0], 8);
  const pal = Buffer.from([0, 0, 0, ...colors.flatMap((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)))]);
  const raw = Buffer.alloc((w + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(d.buffer, d.byteOffset + y * w, w).copy(raw, y * (w + 1) + 1);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head), chunk('PLTE', pal), chunk('tRNS', Buffer.from([0])),
    chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}

/** A plain RGB PNG, for previews. */
export function rgbPng(w, h, rgb) {
  const head = Buffer.alloc(13);
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, 2, 0, 0, 0], 8);
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0)),
  ]);
}
