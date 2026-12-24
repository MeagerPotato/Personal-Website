import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  canonicalUrl,
  cspHash,
  extractEagerScripts,
  extractInlineScripts,
  extractInlineStyles,
  extractStaticImports,
  extractUrls,
  metaContent,
  parseAttributes,
  toSitePath,
} from '../scripts/lib/html.mjs';
import { parseRedirects, redirectProblems } from '../scripts/lib/redirects.mjs';
import { resumeFingerprint, resumePdfProblems, sha256 } from '../scripts/lib/resume-pdf.mjs';

describe('parseAttributes', () => {
  it('handles quoted, unquoted and boolean attributes', () => {
    expect(parseAttributes(` type="module" src=/x.js defer data-a='b c'`)).toEqual({
      type: 'module',
      src: '/x.js',
      defer: '',
      'data-a': 'b c',
    });
  });
});

describe('extractInlineScripts', () => {
  it('returns executable inline bodies byte-for-byte', () => {
    const html = `<head><script>(function(){ var a = "x" ; })();</script></head>`;
    expect(extractInlineScripts(html)).toEqual(['(function(){ var a = "x" ; })();']);
  });

  it('skips external scripts, data blocks and empty tags', () => {
    const html = [
      '<script src="/_astro/boot.js" type="module"></script>',
      '<script type="application/ld+json">{"@type":"Person"}</script>',
      '<script type="application/json">{}</script>',
      '<script>  </script>',
      '<script type="module">import "/x.js";</script>',
      '<script type="importmap">{"imports":{}}</script>',
    ].join('');
    expect(extractInlineScripts(html)).toEqual(['import "/x.js";', '{"imports":{}}']);
  });
});

describe('cspHash', () => {
  it('matches the well-known sha256 of an empty-ish script', () => {
    // echo -n "alert(1)" | openssl dgst -sha256 -binary | openssl base64
    expect(cspHash('alert(1)')).toBe("'sha256-bhHHL3z2vDgxUt0W3dWQOrprscmda2Y5pLsLg4GF+pI='");
  });

  it('is sensitive to every byte, including whitespace', () => {
    expect(cspHash('a()')).not.toBe(cspHash('a() '));
  });
});

describe('extractUrls', () => {
  it('collects href, src, poster and every srcset candidate', () => {
    const html = `<a href="/about/">x</a><img src=/a.png srcset="/a-1x.avif 1x, /a-2x.avif 2x">
      <video poster='/p.jpg'></video><link href="/_astro/x.css" rel="stylesheet">`;
    expect(extractUrls(html).sort()).toEqual(
      ['/_astro/x.css', '/a-1x.avif', '/a-2x.avif', '/a.png', '/about/', '/p.jpg'].sort(),
    );
  });
});

describe('extractEagerScripts', () => {
  it('sees script src and modulepreload, but not other links', () => {
    const html = `<script type="module" src="/_astro/boot.js"></script>
      <link rel="modulepreload" href="/_astro/chunk.js"><link rel="stylesheet" href="/x.css">`;
    expect(extractEagerScripts(html)).toEqual(['/_astro/boot.js', '/_astro/chunk.js']);
  });
});

describe('extractStaticImports', () => {
  it('finds static imports and re-exports in minified output', () => {
    const js = `import{a as b}from"./one.js";import"./two.js";export{c}from'./three.js';export*from"./four.js";`;
    expect(extractStaticImports(js).sort()).toEqual(
      ['./four.js', './one.js', './three.js', './two.js'].sort(),
    );
  });

  it('ignores dynamic imports: a plain page relies on that to leave the galaxy alone', () => {
    const js = `const x=()=>import("./engine.js");x().then(m=>m.start());`;
    expect(extractStaticImports(js)).toEqual([]);
  });
});

describe('toSitePath', () => {
  it('resolves absolute and relative references against the page', () => {
    expect(toSitePath('/about/', '/')).toBe('/about/');
    expect(toSitePath('cover.png', '/projects/fishai/')).toBe('/projects/fishai/cover.png');
    expect(toSitePath('./chunk.js', '/_astro/boot.js')).toBe('/_astro/chunk.js');
    expect(toSitePath('/a/?x=1#top', '/')).toBe('/a/');
  });

  it('ignores external links, other schemes, and pure query or hash links', () => {
    for (const url of [
      'https://github.com/MeagerPotato',
      '//cdn.example.com/x.js',
      'mailto:someone@example.com',
      'data:image/png;base64,AAAA',
      '#main',
      '?plain',
      '',
    ]) {
      expect(toSitePath(url, '/')).toBeNull();
    }
  });
});

describe('head metadata', () => {
  const head = [
    '<meta charset="utf-8">',
    '<meta name="description" content="Tom &amp; Jerry say &quot;hi&quot;" data-page-head>',
    '<link rel="canonical" href="https://site.invalid/about/" data-page-head>',
    '<meta property="og:image" content="https://site.invalid/og/default.png" data-page-head>',
    '<link rel="stylesheet" href="/_astro/x.css">',
  ].join('');

  it('reads a meta tag by property or by name, and decodes what Astro escaped', () => {
    expect(metaContent(head, 'og:image')).toBe('https://site.invalid/og/default.png');
    expect(metaContent(head, 'description')).toBe('Tom & Jerry say "hi"');
    expect(metaContent(head, 'og:video')).toBeNull();
  });

  it('finds the canonical link and nothing else', () => {
    expect(canonicalUrl(head)).toBe('https://site.invalid/about/');
    expect(canonicalUrl('<link rel="stylesheet" href="/x.css">')).toBeNull();
  });
});

describe('old URLs (_redirects)', () => {
  /** The real file, as public/ holds it and the build copies it. */
  const real = readFileSync(new URL('../public/_redirects', import.meta.url), 'utf8');
  /** A build with these pages, as verify-dist asks: is there a path/index.html. */
  const built =
    (...pages: string[]) =>
    (path: string) =>
      pages.includes(path.endsWith('/') ? path : `${path}/`);
  const context = (links: Array<{ page: string; target: string }> = []) => ({
    isPage: built(
      '/',
      '/projects/',
      '/systems/software/',
      '/projects/declare/',
      '/projects/canadian-fish-demo/',
    ),
    links: [{ page: '/', target: '/projects/' }, ...links],
  });

  it('reads one rule a line, skipping comments and blank lines, and reports the rest', () => {
    const { rules, unreadable } = parseRedirects(
      '# old URLs\n\n/a/  /b/  301\r\n  /c /d/\n/lonely\n/e /f/ 301 extra\n',
    );
    expect(rules).toEqual([
      { line: 3, from: '/a/', to: '/b/', status: 301 },
      { line: 4, from: '/c', to: '/d/', status: null },
    ]);
    expect(unreadable).toEqual([
      { line: 5, text: '/lonely' },
      { line: 6, text: '/e /f/ 301 extra' },
    ]);
  });

  it('sends every address that has moved to where it went, for good, in both spellings', () => {
    const { rules, unreadable } = parseRedirects(real);
    expect(unreadable).toEqual([]);
    expect(rules.map(({ from, to, status }) => [from, to, status])).toEqual([
      ['/systems/code/', '/systems/software/', 301],
      ['/systems/code', '/systems/software/', 301],
      ['/projects/fish-online/', '/projects/declare/', 301],
      ['/projects/fish-online', '/projects/declare/', 301],
      ['/projects/fish-onboarding/', '/projects/canadian-fish-demo/', 301],
      ['/projects/fish-onboarding', '/projects/canadian-fish-demo/', 301],
    ]);
    expect(redirectProblems(real, context())).toEqual([]);
  });

  it('refuses a destination that is not a page of the build, or not written as one', () => {
    const problems = (to: string) => redirectProblems(`/old/ ${to} 301`, context());
    expect(problems('/systems/gone/')).toEqual([
      expect.stringMatching(/"\/old\/" goes to "\/systems\/gone\/", which must be a page/),
    ]);
    expect(problems('/systems/software')).toHaveLength(1);
    expect(problems('https://example.com/')).toHaveLength(1);
    expect(problems('//example.com/')).toHaveLength(1);
    expect(problems('/systems/software/')).toEqual([]);
  });

  it('refuses a source that is a page: the redirect would hide it', () => {
    // (The home page's link to /projects/ now only redirects too, and is reported as such.)
    expect(redirectProblems('/projects/ /systems/software/ 301', context())).toEqual([
      expect.stringMatching(/"\/projects\/" is a page of this build/),
      expect.stringMatching(/^\/: links to "\/projects\/", which only redirects/),
    ]);
    expect(redirectProblems('/projects /systems/software/ 301', context())).toEqual([
      expect.stringMatching(/"\/projects" is a page of this build/),
    ]);
  });

  it('asks for 301 on every line: a line without a code is a 302', () => {
    expect(redirectProblems('/old/ /projects/ 302', context())).toEqual([
      expect.stringMatching(/must say 301 \(moved for good\), not 302/),
    ]);
    expect(redirectProblems('/old/ /projects/', context())).toEqual([
      expect.stringMatching(/not nothing \(302\)/),
    ]);
  });

  it('allows one exact path each: no splats, no placeholders, no second rule for it', () => {
    expect(redirectProblems('/old/* /projects/ 301', context())).toEqual([
      expect.stringMatching(/must be one exact path/),
    ]);
    expect(redirectProblems('/old/:id/ /projects/ 301', context())).toHaveLength(1);
    expect(
      redirectProblems('/old/ /projects/ 301\n/old/ /systems/software/ 301', context()),
    ).toEqual([expect.stringMatching(/line 2: "\/old\/" is redirected twice \(also line 1\)/)]);
  });

  it('refuses a line Cloudflare would ignore', () => {
    expect(redirectProblems('/systems/code/', context())).toEqual([
      expect.stringMatching(/line 1 is not "source destination 301"/),
    ]);
  });

  it('refuses a page that links to an old URL instead of where it goes', () => {
    const links = [{ page: '/about/', target: '/systems/code/' }];
    expect(redirectProblems(real, context(links))).toEqual([
      expect.stringMatching(/^\/about\/: links to "\/systems\/code\/", which only redirects/),
    ]);
  });
});

describe('extractInlineStyles', () => {
  it('returns what the CSP must hash, and no linked stylesheet', () => {
    expect(
      extractInlineStyles('<link rel="stylesheet" href="/x.css"><style>a{b:c}</style>'),
    ).toEqual(['a{b:c}']);
  });
});

describe("the resume's PDF", () => {
  const html = '<main><article id="page"><h1>R</h1></article></main>';
  const css = 'a{}\n/* Paper: x */\nb{}';
  const lock = { pdf: sha256('pdf'), printedFrom: resumeFingerprint(html, css) };

  it('is fine while neither it nor what it was printed from has changed', () => {
    expect(resumePdfProblems({ lock, pdf: 'pdf', html, css })).toEqual([]);
    expect(resumePdfProblems({ lock, pdf: 'pdf', html, css: `z${css}` })).toEqual([]);
  });
  it('is stale once the words, the print style or the file change', () => {
    const stale = [
      { html: html.replace('R', 'S') },
      { css: css.replace('b{}', 'c{}') },
      { pdf: 'other' },
    ];
    for (const change of stale)
      expect(resumePdfProblems({ lock, pdf: 'pdf', html, css, ...change })).toHaveLength(1);
  });
  it('says so when there is nothing to hold it to', () => {
    expect(() => resumeFingerprint('<main></main>', css)).toThrow();
    expect(() => resumeFingerprint(html, 'a{}')).toThrow();
  });
});
