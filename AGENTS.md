# AGENTS.md

Shared rules for every coding agent in this repo (Claude Code, OpenAI Codex "Astra") and for humans.
`CLAUDE.md` imports this file. How the pieces fit: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md). How it
looks and moves, and how a world is made: [docs/DESIGN.md](docs/DESIGN.md). What has been decided:
[docs/PLAN.md](docs/PLAN.md).

## What this is

**allenkh.com**: Allen's personal site as a small galaxy of pixel art in real 3D. Suns are passions,
planets are projects, moons are sub-projects. Fly the rocket, use the star map, or just read. Built from
scratch in December 2026 (the site before it: the history before that merge). The owner appears as
"Allen"; only the resume page (and its PDF) gives the full name.

## Invariants

1. **One URL, two ways to see it.** Every page is real pre-rendered HTML with all its words. The galaxy is
   drawn behind them where the browser has WebGL 2; anywhere else (or with `?plain`, or without
   JavaScript) the same page is an ordinary one. Words are written once, in `src/app/content.js`, and
   turned into HTML by one file, `src/app/html.js`, for the build and the browser alike.
2. **A plain page never downloads the galaxy.** It is only reached through `import()` in
   `src/shell/boot.ts`. `scripts/verify-dist.mjs` fails the build otherwise, and holds the budgets: 30 KiB
   for a plain page, 250 KiB for everything a first visit downloads (gzip).
3. **Exactly one inline script**, `src/shell/mode.inline.js`, and one inline style, the palette
   (`src/site/spaces.ts`). `scripts/postbuild.mjs` writes their hashes into the CSP. Nothing else inline,
   no `style="…"` in HTML, no per-page scripts.
4. **No frameworks and no libraries in the browser.** `src/app` is plain JavaScript modules and WebGL 2.
   Astro writes the pages and nothing more: no islands, no `<ClientRouter/>`, no scoped styles.
5. **Every place is a function of time** (`src/app/galaxy.js`): nothing stores where a planet is, and no
   two bodies may ever touch (`tests/worlds.test.ts`).
6. **Colours live in two places**: `src/app/palette.js` (the galaxy and its pages) and
   `src/universe/design/tokens.ts`, which only the subdomain sites read (`sites/packages/design`) and whose
   keys are API there, like the exports of `src/site/contrast.ts`.
7. **Every page has one `<h1>`, a title and a description of its own**; page links end with `/`
   (`src/app/routes.js` makes them). A URL that has been public keeps working: retire it with a line in
   `public/_redirects`, one exact path, 301, never a wildcard.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on http://localhost:4321. Does **not** apply the headers, so CSP bugs are invisible here. The lab, one body on a turntable, is at `/app/dev/lab.html?w=home` (see docs/DESIGN.md). |
| `npm run build` | Asset checks, pages, the galaxy's bundle (`dist/app/<hash>/`), `dist/_headers`. |
| `npm run preview` | `wrangler dev` serving `dist/` the way Cloudflare will. Build first; restart after a rebuild. |
| `npm run verify` | Format check, lint, types, unit tests, build, `verify-dist`. **Run before every commit.** CI runs exactly this. |
| `npm run e2e` | Build, then Playwright (Chromium, WebKit, a phone) against `wrangler dev` with the real headers. CI runs it as a second, non-required job. |
| `npm run resume-pdf` | Prints `/resume/` into `public/allen-hsieh-resume.pdf`. Run it after any change to the resume's words or the paper section of the stylesheet, and commit the PDF with `config/resume-pdf.json`; `verify-dist` refuses a stale one. |

Node 24, npm 11. npm scripts run in `cmd.exe` on Windows: Node scripts only. The computers are Allen's:
nothing heavy on the MacBook.

## Newer than your training data

Do not "fix" these back: **Astro 7** on Vite 8 (Rolldown), **TypeScript 6.0** (not 7), **ESLint 10** (flat
config), **Vitest 5**, **wrangler 4** (Workers static assets, not Pages), `actions/checkout@v7`.

## Repo map

| Path | What |
| --- | --- |
| `src/app/**` | the galaxy: words, places, worlds, engine, sound |
| `src/shell/**` | the script every page loads, and the analytics beacon |
| `src/site/**`, `src/config/**` | what the build needs to write a page; site constants |
| `src/pages`, `src/layouts` | markup-only `.astro` |
| `src/styles/site.css` | the one stylesheet |
| `public/**` | fonts, icons, the link-preview picture, the resume PDF, redirects |
| `scripts/**`, `config/**`, `tests/**` | build, headers, checks |
| `sites/**` | the subdomain sites (blog, journal): their own workspace with their own rules, [sites/AGENTS.md](sites/AGENTS.md) |
| Cloudflare dashboard, DNS, GitHub settings | **Allen only** |

## Never

- Touch DNS, Cloudflare zone settings, or anything that could affect the project sites on this domain:
  **`days2meet.allenkh.com`** and **`fishai.allenkh.com`** (both on Vercel), and any subdomain added later.
  No wildcard routes. No `includeSubDomains` on HSTS.
- Run `wrangler deploy` locally. Deploys happen from `main` through Workers Builds.
- Write a phone number, a private email address, a teammate's name or a secret anywhere in the repo.
- Add `unsafe-inline` or another origin to the CSP without saying why in the PR.
- Commit any file over 5 MiB, names that are not lowercase kebab-case, or Git LFS pointers.
- Add a dependency without naming it and the reason in the PR description.
- Ship placeholder copy: `TODO` in `dist/` fails the build.
- Commit with `--no-verify`, force-push `main`, or weaken a test, a lint rule or a budget to get green.

## Recipes

**Change words.** `src/app/content.js`, nothing else. Short: one line for each fact, no introductions.
Then `npm run resume-pdf` if it was the resume.

**Add a project.** Its words in `content.js` (`status`: Shipped, Completed, In progress or Planned); its
place in `galaxy.js` (`planet` round a sun, `moon` round a planet, on an orbit with room for its own size
and that of its neighbours' moons; the tests fly the galaxy forward and name any two that touch); its
world in `worlds/<id>.js`, or `planned.js` for one that has not begun. The id is the URL, for good. The
tests say what is missing.

**Give a sentence a landmark.** `spots` in `content.js` are keyed by the ids of `S.spot(...)` in the
world's file.

**Add a sun.** A body of kind `sun` and its system in `galaxy.js`, a palette in `palette.js` (`SPACES`,
eight steps from night to light; the tests check that text can be read on it), a character in `suns.js`.

**Judge a picture.** The lab first, then the page, on a desktop and a phone, moving. `P` on the page shows
the real frame rate.

**Test in a browser.** `tests/e2e/support.ts`: `open()` stops the galaxy's clock and `step(seconds)` moves
it, so nothing waits for a slow machine. Every test fails on a console error or a CSP violation.

## Working together

`main` is always deployable and protected (required check `verify`, squash merges). Branches: `claude/…`,
`astra/NN-…`, `allen/…`, at most 40 lowercase characters (the name becomes a preview hostname). Commits:
imperative subject, a body that says why.

**Astra** gets one packet at a time, `docs/handoffs/NN-title.md` (from `TEMPLATE.md`): one packet, one
session, one PR. Astra edits only what the packet lists, adds no dependencies, and writes
`ASTRA-REQUEST: …` in the PR for anything else.
