import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SPACES } from '../src/app/palette.js';
import { contrast } from '../src/site/contrast';

const css = readFileSync(new URL('../src/styles/site.css', import.meta.url), 'utf8');
const named = (name: string) => new RegExp(`--${name}: (#[0-9a-f]{6});`).exec(css)?.[1] ?? '';
const [ink = '', soft = '', gold = ''] = ['ink', 'soft', 'gold'].map(named);

// Text stands on a panel in the space's second colour, at darkest, and a quiet key in its fourth.
describe.each(Object.entries(SPACES as Record<string, string[]>))(
  'text in %s space',
  (_, space) => {
    it('can be read', () => {
      const [, panel = '', raised = '', key = '', , , mid = '', light = ''] = space;
      for (const under of [panel, raised])
        for (const text of [ink, soft, gold, light, mid])
          expect(contrast(text, under), `${text} on ${under}`).toBeGreaterThan(4.5);
      expect(contrast(ink, key)).toBeGreaterThan(4.5);
    });
  },
);
