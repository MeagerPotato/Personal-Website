// What search engines and link previews read. Plain functions, so every page says it the same way.
import { PAGES } from '../app/content.js';
import { BODY } from '../app/galaxy.js';
import { nameOf } from '../app/html.js';
import { hrefOf } from '../app/routes.js';
import { site } from '../config/site';

/** One page's words, as far as search engines care. */
interface Words {
  title: string;
  summary?: string;
  stack?: string;
  links?: string[][];
}
interface Body {
  kind: string;
  space: string;
  around?: string;
}
const wordsOf = (name: string): Words =>
  (PAGES as unknown as Record<string, Words>)[name] ?? { title: name };
const bodyOf = (name: string): Body | undefined => (BODY as unknown as Record<string, Body>)[name];

/** Every address that leaves the site (canonical, og:image, JSON-LD) must be absolute. */
export const absolute = (path: string): string => new URL(path, site.url).href;

const DESCRIPTIONS: Record<string, string> = {
  home: site.description,
  projects: 'Everything Allen builds: software, hardware, hackathons and research.',
  resume: 'The resume of Allen Hsieh: experience, education, leadership, skills and awards.',
  contact: 'How to reach Allen: email, GitHub and LinkedIn.',
  software: 'Software Allen builds, and the systems he defended.',
  hardware: 'Rockets and robots Allen has built.',
  hackathons: 'Hackathons Allen has built at, and the ones he helps run.',
  research: 'Research Allen is planning.',
};
export const descriptionOf = (name: string): string =>
  DESCRIPTIONS[name] ??
  wordsOf(name).summary ??
  `${wordsOf(name).title}, a project by ${site.name}.`;

type Node = Record<string, unknown>;
const PERSON = { '@id': `${site.url}/#allen` };

/** The page as structured data: who made it, and for a project what it is and where it belongs. */
export function dataOf(name: string): Node[] {
  if (name === 'home' || name === 'about') {
    const person: Node = {
      '@type': 'Person',
      ...PERSON,
      name: site.name,
      url: absolute(hrefOf('about')),
      description: site.description,
      sameAs: site.profiles,
      affiliation: { '@type': 'CollegeOrUniversity', name: 'University of California, Berkeley' },
    };
    return name === 'about'
      ? [{ '@type': 'ProfilePage', url: absolute(hrefOf('about')), mainEntity: person }]
      : [person, { '@type': 'WebSite', name: site.name, url: absolute('/'), author: PERSON }];
  }
  const body = bodyOf(name);
  if (!body || body.space === 'home') return [];
  // Projects > Software > Canadian Fish > FishAI
  const trail = [name];
  for (let up = body.around; up; up = bodyOf(up)?.around) trail.unshift(up);
  trail.unshift('projects');
  const nodes: Node[] = [
    {
      '@type': 'BreadcrumbList',
      itemListElement: trail.map((id, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: id === 'projects' ? 'Projects' : nameOf(bodyOf(id) as never),
        item: absolute(hrefOf(id)),
      })),
    },
  ];
  if (body.kind !== 'sun') {
    const { title, stack, links } = wordsOf(name),
      code = links?.find(([text]) => text === 'Code')?.[1];
    nodes.push({
      '@type': code ? 'SoftwareSourceCode' : 'CreativeWork',
      name: title,
      description: descriptionOf(name),
      url: absolute(hrefOf(name)),
      author: PERSON,
      ...(code ? { codeRepository: code } : {}),
      ...(stack ? { keywords: stack } : {}),
    });
  }
  return nodes;
}
/** "<" is escaped so that no string inside can ever close the script element. */
export const toLd = (nodes: Node[]): string =>
  JSON.stringify({ '@context': 'https://schema.org', '@graph': nodes }).replaceAll('<', '\\u003c');
