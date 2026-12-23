// Paints and builds one world as plain numbers, ready for the graphics card. It touches no page, so
// that it can run in a worker (painter.js) while the galaxy keeps moving.
import { bake, small } from './bake.js';
import { Scene } from './scene.js';

export const recipeOf = async (file, again = '') =>
  (await import(`./worlds/${file}.js${again}`)).default;

/** A slice at a time; what it returns goes to World.take(). */
export function* paint(recipe, W = 512) {
  const S = new Scene(recipe),
    out = {};
  if (recipe.build) {
    recipe.build(S);
    yield* S.work();
  }
  if (recipe.surface) {
    out.map = yield* bake(recipe, W, W / 2, recipe.cloud ? S.spots : []);
    out.far = small(out.map);
    yield 1;
  }
  out.scenery = S.mesh.i.length ? S.mesh.pack() : null;
  out.movers = S.movers.map((m) => m.mesh.pack());
  return out;
}
