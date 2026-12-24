import { SPACES } from '../app/palette.js';

/** The colours of the space we are in, as --s0 (deepest) to --s7: one palette for page and picture. */
export const spacesCss = Object.entries(SPACES as Record<string, string[]>)
  .map(
    ([name, colours]) =>
      `${name === 'home' ? ':root' : `[data-space='${name}']`}{${colours.map((c, i) => `--s${i}:${c}`).join(';')}}`,
  )
  .join('');
