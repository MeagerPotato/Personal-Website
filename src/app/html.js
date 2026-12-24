// The words as HTML. The build writes them into every page, and the galaxy writes the same ones when
// it goes from one page to the next, so both always say the same.
import { PAGES } from './content.js';
import { BODIES, BODY } from './galaxy.js';
import { hrefOf } from './routes.js';

const SYSTEMS = ['software', 'hardware', 'hackathons', 'research'];
const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (s) => s.replace(/[&<>"]/g, (c) => ENTITIES[c]);
const inside = (id) => BODIES.filter((b) => b.around === id);
export const nameOf = (b) => b.name || PAGES[b.id].title;

/** The title in the browser's tab. */
export const titleOf = (name) =>
  name === 'home' || name === 'fly'
    ? 'Allen'
    : `${name === 'projects' ? 'Projects' : name === 'resume' ? 'Resume' : PAGES[name].title}, Allen`;
/** What `aria-current` a link to `to` in the main menu has on page `name`, if any. */
export const currentOf = (to, name) =>
  to === name
    ? 'page'
    : to === 'projects' && BODY[name] && BODY[name].space !== 'home'
      ? 'true'
      : null;

/** The first screen. */
export const homeHtml = () => `<h1 tabindex="-1">Allen</h1>
  <p>Aerospace engineering at UC Berkeley. I&nbsp;build rockets, robots and software.</p>
  <p class="keys"><a class="key" href="${hrefOf('fly')}">Start flying</a><a class="key quiet" href="${hrefOf('projects')}">See the projects</a></p>`;

/** The projects, system by system. */
export function listHtml() {
  const link = (b, more = '') =>
    `<a href="${hrefOf(b.id)}" data-b="${b.id}">${esc(nameOf(b))}${more}</a>`;
  const row = (b) =>
    `<li class="${b.kind}">${link(b, `<small>${PAGES[b.id].status}</small>`)}${inside(b.id).length ? `<ul>${inside(b.id).map(row).join('')}</ul>` : ''}</li>`;
  return SYSTEMS.map(
    (s) =>
      `<section data-space="${s}"><h2>${link(BODY[s])}</h2><ul>${inside(s).map(row).join('')}</ul></section>`,
  ).join('');
}
/** Where a world is, for the strip over its text. */
export function whereHtml(id) {
  const b = BODY[id];
  if (b.kind === 'sun') return `<a href="${hrefOf('projects')}">All projects</a>`;
  if (!b.around) return 'Home planet';
  return `${b.kind === 'moon' ? 'A moon of' : 'Orbits'} <a href="${hrefOf(b.around)}">${esc(nameOf(BODY[b.around]))}</a>`;
}

const key = (text, url, quiet) =>
  `<a class="key${quiet ? ' quiet' : ''}" href="${esc(url)}" ${url[0] === '/' ? 'download' : 'target="_blank" rel="noopener"'}>${esc(text)}</a>`;
const facts = (rows) =>
  `<dl class="facts">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
const jobHtml = (j) =>
  `<li><h3>${esc(j.role)}</h3><p class="at">${esc(j.at)}<span>${esc(j.when)}</span></p>${j.did.length ? `<ul>${j.did.map((d) => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}</li>`;
const partHtml = ([id, s]) =>
  `<section data-part="${id}"><h2>${esc(s.title)}</h2>${s.jobs ? `<ol class="cv">${s.jobs.map(jobHtml).join('')}</ol>` : facts(s.facts)}</section>`;
const kidsHtml = (kids) =>
  `<ul>${kids
    .map((k) => {
      const moons = k.kind === 'planet' ? inside(k.id) : [];
      return `<li><a href="${hrefOf(k.id)}" data-b="${k.id}">${esc(nameOf(k))}</a>${PAGES[k.id].summary ? `<p>${esc(PAGES[k.id].summary)}</p>` : ''}${moons.length ? kidsHtml(moons) : ''}</li>`;
    })
    .join('')}</ul>`;
/** A landmark in the list: it turns the globe, or with a # it leads to another world. */
const spotHtml = ([id, [title, text]]) =>
  `<li>${id[0] === '#' ? `<a href="${hrefOf(id.slice(1))}">${esc(title)}</a>` : `<button type="button" data-spot="${id}" disabled>${esc(title)}</button>`}<p>${esc(text)}</p></li>`;

/** A page: one line on what it is, its facts, its landmarks and what goes round it. */
export function pageHtml(id) {
  const p = PAGES[id],
    b = BODY[id],
    kids = inside(id).filter((k) => k.kind !== 'station'),
    rows = [
      ['Status', [p.status, p.when].filter(Boolean).join(', ')],
      ['Role', p.role],
      ['Built with', p.stack],
    ].filter(([, v]) => v);
  return [
    `<header><h1 tabindex="-1">${esc(p.title)}</h1>${p.summary ? `<p class="lede">${esc(p.summary)}</p>` : ''}</header>`,
    p.paper && `<p class="only-paper">${esc(p.paper)}</p>`,
    p.mail &&
      `<p class="mail"><a href="mailto:${p.mail}">${p.mail}</a></p><p class="keys"><button type="button" class="key" data-copy="${p.mail}">Copy the address</button></p>`,
    p.links &&
      `<p class="keys">${p.links.map(([text, url], i) => key(text, url, i || p.mail)).join('')}</p>`,
    rows.length && facts(rows),
    ...Object.entries(p.parts || {}).map(partHtml),
    p.spots &&
      `<section class="spots"><ul>${Object.entries(p.spots).map(spotHtml).join('')}</ul></section>`,
    kids.length &&
      `<section class="kids">${b.kind === 'sun' ? '' : `<h2>${kids.length > 1 ? 'Its moons' : 'Its moon'}</h2>`}${kidsHtml(kids)}</section>`,
  ]
    .filter(Boolean)
    .join('\n');
}
