/** Site-wide constants. No phone number, ever. */
export const site = {
  /** How the site names its owner everywhere but on the resume, which says "Allen Hsieh". */
  name: 'Allen',
  url: 'https://allenkh.com',
  /** One sentence about the site's owner, for search engines and link previews. */
  description:
    'Allen studies aerospace engineering at UC Berkeley and builds rockets, robots and software.',
  /** The PUBLIC contact address, and the only one that may appear anywhere in this repository. */
  email: 'allen@allenkh.com',
  profiles: ['https://github.com/MeagerPotato', 'https://www.linkedin.com/in/allenkhsieh'],
} as const;
