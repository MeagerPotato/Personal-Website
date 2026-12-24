import { describe, expect, it } from 'vitest';
import { PAGES } from '../src/app/content.js';
import { BODIES, BODY } from '../src/app/galaxy.js';
import { currentOf, homeHtml, listHtml, pageHtml, titleOf, whereHtml } from '../src/app/html.js';
import { hrefOf, nameAt } from '../src/app/routes.js';
import { dataOf, descriptionOf, toLd } from '../src/site/seo';

interface Page {
  title: string;
  summary?: string;
  status?: string;
  spots?: Record<string, string[]>;
  parts?: Record<string, unknown>;
  links?: string[][];
}
const pages = Object.entries(PAGES as unknown as Record<string, Page>);
const bodyOf = (id: string) => BODY[id as keyof typeof BODY];
const ids = pages.map(([id]) => id);

describe('words and places', () => {
  it('every body has a page, or leads to another site, and no page is without a body', () => {
    expect(
      BODIES.filter((b) => !b.url)
        .map((b) => b.id)
        .sort(),
    ).toEqual([...ids].sort());
  });

  it.each(pages)('%s: its landmarks are on its world', async (id, page) => {
    const body = bodyOf(id);
    if (body?.kind === 'sun') return;
    const { Scene } = await import('../src/app/scene.js');
    const { default: recipe } = await import(`../src/app/worlds/${body?.world ?? id}.js`);
    const scene = new Scene(recipe);
    recipe.build(scene);
    const there = scene.spots.map((s: { id: string }) => s.id);
    for (const spot of [...Object.keys(page.spots ?? {}), ...Object.keys(page.parts ?? {})])
      if (spot.startsWith('#')) expect(ids).toContain(spot.slice(1));
      else expect(there).toContain(spot);
  });

  it('every project says how far along it is', () => {
    for (const [id, page] of pages) {
      const kind = bodyOf(id)?.kind;
      if (kind === 'planet' || kind === 'moon')
        if (id !== 'about')
          expect(['Shipped', 'Completed', 'In progress', 'Planned']).toContain(page.status);
    }
  });

  it('links go over https, or to a file of ours', () => {
    for (const [, page] of pages)
      for (const [, url] of page.links ?? []) expect(url).toMatch(/^(https:\/\/|\/[a-z-]+\.pdf$)/);
  });
});

describe('addresses', () => {
  const at = (href: string) => nameAt(new URL(href, 'https://allenkh.com') as never);

  it('lead back to the page they were made from', () => {
    for (const name of ['home', 'fly', 'projects', ...ids]) expect(at(hrefOf(name))).toBe(name);
  });
  it('keep the shape that has been shared before', () => {
    expect(['about', 'software', 'fishai', 'projects'].map(hrefOf)).toEqual([
      '/about/',
      '/systems/software/',
      '/projects/fishai/',
      '/projects/',
    ]);
  });
  it('do without the last slash, and know what is not theirs', () => {
    expect(at('/about')).toBe('about');
    expect(at('/projects/software/')).toBeUndefined();
    expect(at('/allen-hsieh-resume.pdf')).toBeUndefined();
    expect(at('/constructor/')).toBeUndefined();
  });
});

describe('the HTML', () => {
  const all = [homeHtml(), listHtml(), ...ids.flatMap((id) => [pageHtml(id), whereHtml(id)])];

  it('has nothing undefined in it, and no text that breaks out', () => {
    for (const html of all) {
      expect(html).not.toMatch(/undefined|null|\[object/);
      expect(html.replace(/<\/?[a-z][a-z0-9]*(?: [a-z-]+(?:="[^"<>]*")?)*>/g, '')).not.toMatch(
        /[<>]/,
      );
    }
  });
  it('knows where in the menu we are', () => {
    expect(currentOf('projects', 'projects')).toBe('page');
    expect(currentOf('projects', 'fishai')).toBe('true');
    expect(currentOf('projects', 'about')).toBeNull();
    expect(currentOf('about', 'about')).toBe('page');
  });
});

describe('what search engines read', () => {
  it('is different on every page', () => {
    const names = ['home', 'projects', ...ids];
    expect(new Set(names.map(titleOf)).size).toBe(names.length);
    expect(new Set(names.map(descriptionOf)).size).toBe(names.length);
  });
  it('puts a moon under its planet and its sun', () => {
    const [trail] = dataOf('fishai');
    expect(
      (trail as { itemListElement: { name: string }[] }).itemListElement.map((i) => i.name),
    ).toEqual(['Projects', 'Software', 'Canadian Fish', 'FishAI']);
  });
  it('can never close its script element', () => {
    expect(toLd([{ name: '</script>' }])).not.toContain('</script>');
  });
});
