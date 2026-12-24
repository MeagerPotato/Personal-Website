import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SPACES } from '../src/app/palette.js';
import { contrast } from '../src/site/contrast';

const css = readFileSync(new URL('../src/styles/site.css', import.meta.url), 'utf8');
const named = (name: string) => new RegExp(`--${name}: (#[0-9a-f]{6});`).exec(css)?.[1] ?? '';
const [ink = '', soft = '', gold = ''] = ['ink', 'soft', 'gold'].map(named);

const mix = (a: string, b: string, k: number): string =>
  '#' +
  [1, 3, 5]
    .map((i) => {
      const [x, y] = [a, b].map((hex) => parseInt(hex.slice(i, i + 2), 16)) as [number, number];
      return Math.round(x + (y - x) * k)
        .toString(16)
        .padStart(2, '0');
    })
    .join('');

// Text stands on a panel in the space's second colour, at darkest, and a quiet key in its fifth.
describe.each(Object.entries(SPACES as Record<string, string[]>))(
  'text in %s space',
  (_, space) => {
    it('can be read', () => {
      const [, panel = '', raised = '', dim = '', key = '', lit = '', mid = '', light = ''] = space;
      for (const under of [panel, raised])
        for (const text of [ink, soft, gold, light, mid])
          expect(contrast(text, under), `${text} on ${under}`).toBeGreaterThan(4.5);
      // The Map key, a quiet key, and the same with a mouse over it (30% of the way to the next colour).
      for (const under of [dim, key, mix(key, lit, 0.3)])
        expect(contrast(ink, under)).toBeGreaterThan(4.5);
    });
  },
);
