// Last step of `npm run verify`. Asserts properties of the BUILT site:
//
//   1. HEADERS: dist/_headers exists, its CSP names the inline script and style that shipped, and
//      allows nothing inline or evaluated beyond them.
//   2. LINKS: every internal link and asset resolves, page links end with "/", every page names a
//      link-preview image that exists, and every link to another site opens without an opener.
//   3. OLD URLS (dist/_redirects): each one exact path, 301, to a page of this build, and never a
//      page itself nor linked to.
//   4. PAGES: every page has one <h1>, a title and a description of its own, no inline handlers, and
//      its words in the HTML.
//   5. WEIGHT: what a page costs without the galaxy, its fonts, and what the galaxy costs in total.
//      The galaxy is only ever reached through import(): a plain page never downloads it.
//   6. NO PLACEHOLDER COPY and nothing that is only for development.
//   7. THE RESUME'S PDF says what the resume page says.

import { readFile } from 'node:fs/promises';
import { posix, relative, resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { toPosix, walk } from './lib/fs.mjs';
import {
  canonicalUrl,
  extractEagerScripts,
  extractStaticImports,
  extractUrls,
  metaContent,
  parseAttributes,
  toSitePath,
} from './lib/html.mjs';
import { REDIRECTS, redirectProblems } from './lib/redirects.mjs';
import { RESUME_PDF, RESUME_PDF_LOCK, resumePdfProblems } from './lib/resume-pdf.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const DIST = resolve(ROOT, 'dist');

// Tripwires, not targets, in gzip -9 bytes (a stable stand-in for what Cloudflare sends).
// Raise one deliberately, in a PR that says why.
const BUDGET = {
  /** HTML + CSS + every script a page loads WITHOUT import(): the cost of a plain page. */
  plainPage: 30 * 1024,
  /** Everything a first visit downloads: the heaviest page, its fonts, and the whole galaxy. */
  total: 250 * 1024,
  /** Every font a page PRELOADS, in raw bytes (woff2 is compressed already). */
  fonts: 40 * 1024,
};

const errors = [];
const files = await walk(DIST);
if (files.length === 0) {
  console.error('verify-dist: dist/ is empty. Run `npm run build` first.');
  process.exit(1);
}
const sitePathOf = (file) => `/${toPosix(relative(DIST, file))}`;
const sitePaths = new Set(files.map(sitePathOf));
const htmlFiles = files.filter((file) => file.endsWith('.html'));

const gzipCache = new Map();
async function gzipSize(sitePath) {
  if (!gzipCache.has(sitePath)) {
    const bytes = await readFile(resolve(DIST, `.${sitePath}`));
    gzipCache.set(sitePath, gzipSync(bytes, { level: 9 }).length);
  }
  return gzipCache.get(sitePath);
}
const kib = (bytes) => `${(bytes / 1024).toFixed(1)} KiB`;

/** The fonts a page asks for with <link rel="preload" as="font">, as they appear in its HTML. */
function preloadedFonts(html) {
  const fonts = [];
  for (const [tag] of html.matchAll(/<link\b[^>]*>/gi)) {
    if (!/\brel=["']?preload\b/i.test(tag) || !/\bas=["']?font\b/i.test(tag)) continue;
    const href = /\bhref=["']?([^"'\s>]+)/i.exec(tag)?.[1];
    if (href) fonts.push(href);
  }
  return fonts;
}

// 1 --- headers ---------------------------------------------------------------------------
if (!sitePaths.has('/_headers')) {
  errors.push('dist/_headers is missing (postbuild did not run)');
} else {
  const headers = await readFile(resolve(DIST, '_headers'), 'utf8');
  if (/__\w+__/.test(headers)) errors.push('dist/_headers still has a placeholder');
  for (const part of ['script-src', 'style-src'])
    if (!new RegExp(`${part}[^;]*'sha256-`).test(headers))
      errors.push(`dist/_headers: ${part} has no hash, so the inline one would be blocked`);
  if (
    /'unsafe-|\*[ ;]| https?:[ ;]/.test(headers.split('\n').find((l) => /Security-Policy/.test(l)))
  )
    errors.push('dist/_headers: the CSP allows something unsafe or everything');
}

// 2 --- links ---------------------------------------------------------------------------------
const pagePathOf = (file) => sitePathOf(file).replace(/(^|\/)index\.html$/, '$1');

const pages = [];
const internalLinks = [];
let linkCount = 0;
for (const file of htmlFiles) {
  const pagePath = pagePathOf(file);
  const html = await readFile(file, 'utf8');
  const stylesheets = new Set();
  pages.push({ file, pagePath, html, stylesheets });

  for (const url of extractUrls(html)) {
    const target = toSitePath(url, pagePath);
    if (target === null) continue;
    linkCount += 1;
    internalLinks.push({ page: pagePath, target });

    const isFile = sitePaths.has(target);
    const isPage = sitePaths.has(posix.join(target, 'index.html'));
    if (isFile) {
      if (target.endsWith('.css')) stylesheets.add(target);
      continue;
    }
    if (isPage && target.endsWith('/')) continue;
    if (isPage) {
      errors.push(`${pagePath}: link "${url}" needs a trailing slash (it would 307 on Cloudflare)`);
    } else {
      errors.push(`${pagePath}: broken reference "${url}"`);
    }
  }
}

for (const { pagePath, html } of pages)
  for (const [, source] of html.matchAll(/<a\b([^>]*)>/gi)) {
    const { href = '', target, rel = '' } = parseAttributes(source);
    if (/^http:/.test(href)) errors.push(`${pagePath}: "${href}" is not https`);
    if (/^https:/.test(href) && !(target === '_blank' && rel.split(' ').includes('noopener')))
      errors.push(`${pagePath}: "${href}" must open with target="_blank" rel="noopener"`);
  }

// Link previews are fetched by crawlers from another origin, so the URL must be absolute, and it
// must point at a file this build actually produced.
for (const page of pages) {
  const image = metaContent(page.html, 'og:image');
  const canonical = canonicalUrl(page.html);
  if (!image || !canonical) {
    errors.push(`${page.pagePath}: needs both <link rel="canonical"> and og:image`);
    continue;
  }
  if (!URL.canParse(image) || new URL(image).origin !== new URL(canonical).origin) {
    errors.push(`${page.pagePath}: og:image "${image}" must be an absolute URL on this site`);
  } else if (!sitePaths.has(decodeURIComponent(new URL(image).pathname))) {
    errors.push(`${page.pagePath}: og:image "${image}" does not exist in dist/`);
  }
}

// 3 --- old URLs ------------------------------------------------------------------------------
// public/_redirects is the promise that a URL once shared keeps working (/systems/code/ became
// /systems/software/). Without the file every old URL would quietly 404, so it must be there.
if (!sitePaths.has(REDIRECTS)) {
  errors.push(`dist${REDIRECTS} is missing: public${REDIRECTS} keeps old URLs working`);
} else {
  errors.push(
    ...redirectProblems(await readFile(resolve(DIST, REDIRECTS.slice(1)), 'utf8'), {
      isPage: (path) => sitePaths.has(posix.join(path, 'index.html')),
      links: internalLinks,
    }),
  );
}

// 4 --- pages -----------------------------------------------------------------------------------
const said = new Map();
for (const { pagePath, html } of pages) {
  const headings = html.match(/<h1[\s>]/gi)?.length ?? 0;
  if (headings !== 1) errors.push(`${pagePath}: has ${headings} <h1> elements`);
  if (/<[a-z][^>]*\s(?:on[a-z]+|style)=/i.test(html))
    errors.push(`${pagePath}: has an inline handler or style, which the CSP blocks`);
  for (const [what, text] of [
    ['title', /<title>([^<]+)<\/title>/.exec(html)?.[1]],
    ['description', metaContent(html, 'description')],
  ]) {
    if (!text) errors.push(`${pagePath}: has no ${what}`);
    else if (said.has(text)) errors.push(`${pagePath}: same ${what} as ${said.get(text)}`);
    said.set(text, pagePath);
  }
}

// 5 --- weight ----------------------------------------------------------------------------------
const GALAXY = /^\/app\/[0-9a-f]{12}\/.*\.js$/;
const scriptSource = new Map();
for (const sitePath of sitePaths)
  if (sitePath.endsWith('.js'))
    scriptSource.set(sitePath, await readFile(resolve(DIST, `.${sitePath}`), 'utf8'));
const galaxy = [...scriptSource.keys()].filter((path) => GALAXY.test(path));
if (new Set(galaxy.map((path) => path.split('/')[2])).size !== 1)
  errors.push('dist/app must hold exactly one galaxy');
let galaxyWeight = 0;
for (const path of galaxy) {
  galaxyWeight += await gzipSize(path);
  if (extractStaticImports(scriptSource.get(path)).some((from) => !from.startsWith('.')))
    errors.push(`${path}: imports something that is not its own`);
}

/** Every script reachable from `entry` without import(). */
function eager(entry, found = new Set()) {
  if (found.has(entry) || !scriptSource.has(entry)) return found;
  found.add(entry);
  for (const specifier of extractStaticImports(scriptSource.get(entry)))
    eager(toSitePath(specifier, entry), found);
  return found;
}
let heaviest = { weight: 0 };
for (const page of pages) {
  const scripts = new Set();
  for (const url of extractEagerScripts(page.html)) eager(toSitePath(url, page.pagePath), scripts);
  if ([...scripts].some((path) => GALAXY.test(path)))
    errors.push(`${page.pagePath}: a plain page would download the galaxy`);
  let weight = await gzipSize(sitePathOf(page.file));
  for (const asset of [...page.stylesheets, ...scripts]) weight += await gzipSize(asset);
  if (weight > BUDGET.plainPage)
    errors.push(`${page.pagePath}: weighs ${kib(weight)}; the budget is ${kib(BUDGET.plainPage)}`);
  let fonts = 0;
  for (const href of preloadedFonts(page.html))
    if (sitePaths.has(href)) fonts += (await readFile(resolve(DIST, `.${href}`))).length;
  if (fonts > BUDGET.fonts)
    errors.push(`${page.pagePath}: ${kib(fonts)} of fonts; the budget is ${kib(BUDGET.fonts)}`);
  if (weight + fonts > heaviest.weight)
    heaviest = { pagePath: page.pagePath, weight: weight + fonts };
}
const total = heaviest.weight + galaxyWeight;
if (total > BUDGET.total)
  errors.push(`a first visit weighs ${kib(total)}; the budget is ${kib(BUDGET.total)}`);

// 6 --- nothing unfinished, nothing only for development ------------------------------------------
for (const file of files.filter((path) => /\.(html|js|json|xml|txt)$/.test(path)))
  if (/TODO\b|\blocalhost\b|[Ll]orem ipsum/.test(await readFile(file, 'utf8')))
    errors.push(`${sitePathOf(file)}: contains a TODO, "localhost" or placeholder text`);
if ([...sitePaths].some((path) => /lab|\.map$/.test(path) || path.endsWith('.md')))
  errors.push('dist/ holds the lab, a source map or notes');

// 7 --- the resume's PDF ------------------------------------------------------------------------
errors.push(
  ...resumePdfProblems({
    lock: JSON.parse(await readFile(resolve(ROOT, RESUME_PDF_LOCK), 'utf8')),
    pdf: await readFile(resolve(DIST, RESUME_PDF.slice(1))),
    html: await readFile(resolve(DIST, 'resume/index.html'), 'utf8'),
    css: await readFile(resolve(ROOT, 'src/styles/site.css'), 'utf8'),
  }),
);

// --- report ------------------------------------------------------------------------------------
if (errors.length > 0) {
  console.error(`verify-dist: ${errors.length} problem(s)\n  - ${errors.join('\n  - ')}`);
  process.exit(1);
}
console.log(
  `verify-dist: OK. ${pages.length} pages, ${linkCount} internal references.\n` +
    `  a first visit: ${kib(total)} of ${kib(BUDGET.total)}, of which the galaxy ` +
    `${kib(galaxyWeight)} (${galaxy.length} files); heaviest page ${heaviest.pagePath} with its fonts ` +
    kib(heaviest.weight),
);
