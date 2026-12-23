// The rocket you fly. It points up; the engine turns it.
import { Pix } from './pix.mjs';
const p = new Pix(30, 44);
const bell = p.poly([11, 35], [19, 35], [21, 40], [9, 40]);
p.shade(bell, 'ink', { form: 'tubeY', lo: 1, hi: 4 });
for (const flip of [0, 1]) {
  const f = flip ? p.poly([19, 23], [27, 33], [28, 41], [24, 40], [19, 36]) : p.poly([11, 23], [3, 33], [2, 41], [6, 40], [11, 36]);
  p.shade(f, 'red', { form: 'dome', depth: 3, lo: 1, hi: 3, bias: flip ? -0.15 : 0.05, dither: 0.3 });
}
const body = p.poly([15, 2], [19, 8], [22, 17], [22, 28], [20, 36], [10, 36], [8, 28], [8, 17], [11, 8]);
p.shade(body, ['ink4', 'ink5', 'ink6', 'ink7'], { form: 'tubeY', dither: 0.3, bias: 0.08 });
const nose = body.and(p.rect(0, 0, 30, 13));
p.shade(nose, 'red', { form: 'tubeY', lo: 1, hi: 3, dither: 0.3 });
p.fill(body.and(p.rect(0, 13, 30, 1)), 'ink3');
p.fill(body.and(p.rect(0, 30, 30, 2)), 'gold3').fill(body.and(p.rect(19, 30, 5, 2)), 'gold2').fill(body.and(p.rect(0, 32, 30, 1)), 'ink3');
const w = p.disc(15, 20, 4.4);
p.fill(w, 'gold2').rim(w, 'lt', 'gold3').fill(p.disc(15, 20, 3), 'cyan2').fill(p.disc(14.2, 19.2, 1.5), 'cyan3').px(13, 18, 'cyan4');
// The middle fin, seen edge on.
p.fill(p.rect(14, 30, 2, 11), 'red2').fill(p.rect(14, 30, 1, 11), 'red3');
p.outline(p.drawn(), 'ink0');
export const ship = p;
