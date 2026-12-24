// Which address shows what. Used by the pages when they are built and by the galaxy when it runs.
import { BODY } from './galaxy.js';

/** The address of a page: 'home', 'fly', 'projects', or the id of a body. */
export const hrefOf = (name) =>
  name === 'home'
    ? '/'
    : name === 'fly'
      ? '/#fly'
      : name === 'projects' || BODY[name].space === 'home'
        ? `/${name}/`
        : `/${BODY[name].kind === 'sun' ? 'systems' : 'projects'}/${name}/`;
/** Every page there is, by its address. In flight the address is the home page's, with #fly. */
const NAMES = new Map(
  ['home', 'projects', ...Object.keys(BODY).filter((id) => !BODY[id].url)].map((n) => [
    hrefOf(n),
    n,
  ]),
);
/** What an address shows; undefined for one that is not ours. */
export function nameAt({ pathname, hash }) {
  const name = NAMES.get(pathname.replace(/\/?$/, '/'));
  return name === 'home' && hash === '#fly' ? 'fly' : name;
}
