// The worker: one world in, its numbers out.
import { paint, recipeOf } from './paint.js';

onmessage = async ({ data: { id, file, again, W } }) => {
  try {
    const run = paint(await recipeOf(file, again), W);
    let step = run.next();
    while (!step.done) step = run.next();
    const { map, mid, far, scenery, movers } = step.value,
      parts = [map && map.a, map && map.b, mid && mid.a, far && far.a];
    for (const m of [scenery, ...movers]) if (m) parts.push(m.vertices, m.index);
    // Handed over, not copied.
    const own = [...new Set(parts.filter(Boolean).map((p) => p.buffer || p))];
    postMessage({ id, done: step.value }, own);
  } catch (e) {
    postMessage({ id, failed: String(e) });
  }
};
