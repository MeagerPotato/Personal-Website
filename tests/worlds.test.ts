import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BODIES, placeOf, sizeOf } from '../src/app/galaxy.js';
import { paint, recipeOf } from '../src/app/paint.js';

const files = readdirSync(new URL('../src/app/worlds', import.meta.url))
  .map((file) => file.replace('.js', ''))
  .filter((name) => name !== 'planned'); // what two of them are made with
const used = BODIES.filter((b) => b.kind !== 'sun').map((b) => b.world ?? b.id);

describe('worlds', () => {
  it('has a file for every world, and no file without one', () => {
    expect([...files].sort()).toEqual([...used].sort());
  });

  it.each(used)('%s can be painted and built, within what a phone can draw', async (file) => {
    const recipe = await recipeOf(file);
    const run = paint(recipe, 64);
    let step = run.next();
    while (!step.done) step = run.next();
    const { map, scenery, movers } = step.value as {
      map?: { a: Uint8Array };
      scenery?: { vertices: ArrayBuffer; index: Uint32Array };
      movers: { vertices: ArrayBuffer; index: Uint32Array }[];
    };
    if (recipe.surface) expect(map?.a.length).toBe(64 * 32 * 4);
    const meshes = [scenery, ...movers].filter((m) => !!m);
    expect(meshes.length).toBeGreaterThan(0);
    for (const m of meshes) {
      // 20 bytes a corner, the first twelve its place.
      const places = new Float32Array(m.vertices);
      for (let i = 0; i < places.length; i += 5)
        expect(Math.hypot(...places.subarray(i, i + 3))).toBeLessThan(40);
    }
    const triangles = meshes.reduce((n, m) => n + m.index.length / 3, 0);
    expect(triangles).toBeLessThan(120_000);
  });

  it('nothing flies through anything else, however long we wait', () => {
    for (let t = 0; t < 9000; t += 15) {
      const at = BODIES.map((b) => ({ b, p: placeOf(b, t), r: b.R * sizeOf(b, 0) }));
      at.forEach((x, i) => {
        for (const y of at.slice(i + 1)) {
          const gap =
            Math.hypot(...x.p.map((v: number, k: number) => v - (y.p[k] ?? NaN))) - x.r - y.r;
          if (!(gap > 0)) throw new Error(`${x.b.id} and ${y.b.id} touch after ${t} s: ${gap}`);
        }
      });
    }
  });
});
