// Turns the site's content (Markdown and resume.yaml) into js/content.js.
//   node next/tools/content.mjs [path to src/content]
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url)),
  src = process.argv[2] || join(here, '../../src/content');
const yaml = createRequire(join(here, '../../package.json'))('js-yaml');
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const slug = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/**
 * What Allen settled on 2026-12-23, until src/content says it too: file, what it says, what it should
 * say. One that no longer fits stops the build.
 */
const SETTLED = [
  ['projects/canadian-fish-demo/index.md', '  demo: https://canadian-fish.vercel.app\n', ''],
  ['projects/cal-hacks-13/index.md', 'status: in-progress', 'status: completed'],
  ['projects/cal-hacks-13/index.md', 'I plan its catering', 'I planned its catering'],
  ['projects/cal-hacks-13/index.md', 'I work on it as', 'I worked on it as'],
  [
    'projects/cal-hacks-13/index.md',
    'the food arrives and the buses show up',
    'the food arrived and the buses showed up',
  ],
  [
    'projects/hackathons-at-berkeley/index.md',
    'Logistics director for the student team',
    'Logistics for the student team',
  ],
  [
    'projects/hackathons-at-berkeley/index.md',
    'role: Logistics Director',
    'role: Logistics Director 2026, Logistics Lead 2027',
  ],
  [
    'projects/hackathons-at-berkeley/index.md',
    'As its logistics director I handle',
    'As its logistics director for 2026 and its logistics lead for 2027 I handle',
  ],
  [
    'pages/about.md',
    'avionics team and\nrunning logistics for Cal Hacks 13.0.',
    'avionics team, and I\nran logistics for Cal Hacks 13.0.',
  ],
  [
    'pages/about.md',
    "I'm also logistics director at",
    "I'm also logistics director for 2026 and logistics lead for 2027 at",
  ],
  [
    'resume.yaml',
    '- role: Logistics Director',
    '- role: Logistics Director 2026, Logistics Lead 2027',
  ],
  ['resume.yaml', 'Plan catering and hacker buses', 'Planned catering and hacker buses'],
  ['resume.yaml', 'source its merchandise', 'sourced its merchandise'],
];
function text(file) {
  let s = readFileSync(join(src, file), 'utf8');
  for (const [f, was, now] of SETTLED)
    if (f === file) {
      if (s.split(was).length !== 2) throw new Error(`${file}: no longer says "${was}"`);
      s = s.replace(was, now);
    }
  return s;
}

/** Our own pages are fragments here: /projects/fishai/ is #fishai, and /projects/ the map. */
const href = (u) =>
  /^https?:|^mailto:/.test(u)
    ? u
    : u === '/projects/'
      ? '#projects'
      : '#' + (u.replace(/^\/(projects|systems)\//, '/').replace(/\//g, '') || 'home');
const inline = (s) =>
  esc(s)
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, t, u) => `<a href="${href(u)}">${t}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|\W)\*([^*]+)\*/g, '$1<em>$2</em>');

function blocks(md) {
  return md
    .trim()
    .split(/\n\s*\n/)
    .filter(Boolean)
    .map((b) => {
      if (/^\|/.test(b)) {
        const rows = b
          .split('\n')
          .filter((r) => !/^\|[\s|:-]+\|$/.test(r))
          .map((r) =>
            r
              .split('|')
              .slice(1, -1)
              .map((c) => inline(c.trim())),
          );
        return `<dl>${rows
          .slice(1)
          .map(([a, ...rest]) => `<dt>${a}</dt><dd>${rest.join('. ').replace(/\.\.+/g, '.')}</dd>`)
          .join('')}</dl>`;
      }
      if (/^- /.test(b))
        return `<ul>${b
          .split(/\n(?=- )/)
          .map((li) => `<li>${inline(li.slice(2).replace(/\n\s*/g, ' '))}</li>`)
          .join('')}</ul>`;
      return `<p>${inline(b.replace(/\n/g, ' '))}</p>`;
    })
    .join('');
}
/** The text before the first heading, then one part for each `##`. */
function parts(md) {
  const [lead, ...rest] = md.split(/^## /m);
  return [
    { id: '', title: '', html: blocks(lead) },
    ...rest.map((r) => {
      const cut = r.indexOf('\n'),
        title = r.slice(0, cut).trim();
      return { id: slug(title), title, html: blocks(r.slice(cut)) };
    }),
  ].filter((p) => p.html);
}
function read(file) {
  const [, front, body] = text(file).match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  return { ...yaml.load(front), parts: parts(body) };
}

const pages = {},
  STATUS = {
    shipped: 'Shipped',
    completed: 'Completed',
    'in-progress': 'In progress',
    planned: 'Planned',
    archived: 'Archived',
  };
const month = (d) =>
  d && new Date(d + '-15').toLocaleString('en-US', { month: 'short', year: 'numeric' });
for (const f of readdirSync(join(src, 'systems'))) {
  const id = f.replace('.md', ''),
    s = read(`systems/${f}`);
  if (!s.suns)
    pages[id] = { id, kind: 'system', title: s.name, summary: s.tagline, parts: s.parts };
}
for (const id of readdirSync(join(src, 'projects'))) {
  const p = read(`projects/${id}/index.md`);
  if (p.draft) continue;
  pages[id] = {
    id,
    kind: 'project',
    title: p.title,
    summary: p.summary,
    system: p.system,
    parent: p.parent,
    flagship: p.flagship,
    // Corgi is "planned" only because its write-up is: the text says it was built.
    status: id === 'corgi' ? 'Completed' : STATUS[p.status],
    when: p.date && (p.dateEnd ? `${month(p.date)} to ${month(p.dateEnd)}` : month(p.date)),
    role: p.role,
    stack: p.stack,
    links: [
      p.links?.demo && ['Open it', p.links.demo],
      p.links?.repo && ['Code on GitHub', p.links.repo],
    ].filter(Boolean),
    parts: p.parts,
  };
}
for (const p of Object.values(pages))
  for (let q = p; !p.system && q.parent;) {
    q = pages[q.parent];
    p.system = q.system;
  }
const about = read('pages/about.md'),
  contact = read('pages/contact.md'),
  resume = yaml.load(text('resume.yaml'));
pages.about = { id: 'about', kind: 'page', title: 'About me', summary: '', parts: about.parts };
pages.contact = {
  id: 'contact',
  kind: 'page',
  title: 'Contact',
  summary: '',
  parts: contact.parts,
};

const line = (i) =>
  `<li><h3>${esc(i.role || i.school)}</h3><p class="at">${esc([i.org || i.detail, i.location].filter(Boolean).join(', '))}<span>${esc(i.when)}</span></p>${i.bullets ? `<ul>${i.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}</li>`;
const sect = (k, title, html) => ({ id: k, title, html });
pages.resume = {
  id: 'resume',
  kind: 'page',
  title: 'Allen Hsieh',
  summary: 'Resume',
  parts: [
    sect(
      'experience',
      'Experience',
      `<ol class="cv">${resume.experience.items.map(line).join('')}</ol>`,
    ),
    sect(
      'education',
      'Education',
      `<ol class="cv">${resume.education.items.map(line).join('')}</ol>`,
    ),
    sect(
      'leadership',
      'Leadership',
      `<ol class="cv">${resume.leadership.items.map(line).join('')}</ol>`,
    ),
    sect(
      'skills',
      'Skills',
      `<dl>${resume.skills.items.map((s) => `<dt>${esc(s.label)}</dt><dd>${esc(s.values.join(', '))}</dd>`).join('')}</dl>`,
    ),
    sect(
      'awards',
      'Awards',
      `<ul>${resume.awards.items.map((a) => `<li>${esc(a.title)}${a.detail ? `<span class="when">${esc(a.detail)}</span>` : ''}</li>`).join('')}</ul>`,
    ),
  ],
};
writeFileSync(
  join(here, '../js/content.js'),
  `// Made by tools/content.mjs from the site's content. Do not edit by hand.\nexport const PAGES = ${JSON.stringify(pages, null, 1)};\n`,
);
console.log(Object.keys(pages).length, 'pages');
