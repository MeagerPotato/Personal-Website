import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';
import astro from 'eslint-plugin-astro';
import prettier from 'eslint-config-prettier';
import globals from 'globals';

// Type-aware rules are off: `astro check` owns types. The boundaries are at the bottom.
// FLAT-CONFIG GOTCHA: when two blocks set the same rule for the same file, the later block REPLACES
// the earlier one; options are never merged.

export default defineConfig(
  globalIgnores([
    'dist/',
    '.astro/',
    '.wrangler/',
    'node_modules/',
    'coverage/',
    'playwright-report/',
    // Other agents' checkouts of this repository (the Claude app keeps its worktrees here, and
    // .gitignore leaves them out): each is linted in its own checkout, never from this one.
    '.claude/worktrees/',
    // Third-party Claude skills, kept as their authors wrote them (.claude/skills/README.md).
    '.claude/skills/',
    // blog.allenkh.com and journal.allenkh.com: their own workspace, lint config and CI job.
    'sites/',
  ]),

  js.configs.recommended,
  ...tseslint.configs.strict,
  ...astro.configs.recommended,
  ...astro.configs['jsx-a11y-recommended'],

  // --- Environments ----------------------------------------------------------------------------
  {
    files: ['src/shell/**', 'src/app/**'],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    files: ['tests/e2e/**'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  {
    files: ['scripts/**', '*.config.{js,mjs,ts}', '.prettierrc.mjs'],
    languageOptions: { globals: { ...globals.node } },
  },
  {
    // Shipped verbatim as the one inline <script>; written in ES5 on purpose so that even a
    // very old browser parses it and lands in plain mode instead of throwing.
    files: ['src/shell/mode.inline.js'],
    languageOptions: { ecmaVersion: 5, sourceType: 'script', globals: { ...globals.browser } },
    rules: {
      // ES5 has no optional catch binding: `catch (error)` must name a variable it never reads.
      '@typescript-eslint/no-unused-vars': ['error', { caughtErrors: 'none' }],
    },
  },

  // --- Boundaries ---------------------------------------------------------------------------------
  // What the build reads too (words, places, colours) knows no page and no clock.
  {
    files: ['content', 'galaxy', 'html', 'routes', 'palette', 'math', 'noise'].map(
      (name) => `src/app/${name}.js`,
    ),
    rules: {
      'no-restricted-globals': ['error', 'document', 'window', 'location', 'performance'],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: 'Use rng() from noise.js.' },
        {
          object: 'Date',
          property: 'now',
          message: 'Every place is a function of the time given.',
        },
      ],
    },
  },

  prettier,
);
