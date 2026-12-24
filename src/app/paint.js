// Paints and builds one world as plain numbers, ready for the graphics card. It touches no page, so
// that it can run in a worker (painter.js) while the galaxy keeps moving.
import { bake, small } from './bake.js';
import { Scene } from './scene.js';

export const recipeOf = async (file, again = '') =>
  (await import(`./worlds/${file}.js${again}`)).default;

/** A slice at a time, on a map W wide; what it returns goes to World.take(). */
export function* paint(recipe, W) {
  const S = new Scene(recipe),
    out = {};
  if (recipe.build) {
    recipe.build(S);
    yield* S.work();
  }
  if (recipe.surface) {
    out.map = yield* bake(recipe, W, W / 2, recipe.cloud ? S.spots : []);
    out.mid = small(out.map, 256);
    out.far = small(out.map, 32, true);
    yield 1;
  }
  out.scenery = S.mesh.i.length ? S.mesh.pack() : null;
  out.movers = S.movers.map((m) => m.mesh.pack());
  return out;
}
