# allenkh.com

Allen's personal site: a small galaxy of pixel art in real 3D. Suns are passions, planets are projects,
moons are sub-projects. Fly the rocket, use the star map, or just read.

Every page is real pre-rendered HTML with all its words. Where the browser has WebGL 2, a galaxy is drawn
behind it by an engine written for this site: no libraries, no image files, under 150 KB for a first
visit. Anywhere else, or with `?plain` in the address, it is a fast ordinary page.

## Quick start

Needs Node 24 (see `.node-version`).

```bash
npm ci
```

```bash
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Astro dev server on http://localhost:4321 |
| `npm run build` | asset checks, static build into `dist/`, then `dist/_headers` with CSP hashes |
| `npm run preview` | serve `dist/` with `wrangler dev`, exactly as Cloudflare will (build first) |
| `npm run verify` | format check, lint, type check, tests, build, and checks on the built site. Run before every commit; CI runs the same thing |

## Stack

[Astro](https://astro.build) 7 writes the pages. The rest is plain JavaScript and WebGL 2, bundled by
[Rolldown](https://rolldown.rs). Hosted on Cloudflare Workers static assets; every push to `main` deploys and
every pull request gets a preview URL.

## Where things are

| | |
| --- | --- |
| [AGENTS.md](AGENTS.md) | the rules: invariants, commands, repo map, the "never" list |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | how it works |
| [docs/DESIGN.md](docs/DESIGN.md) | how it looks and moves, and how a world is made |
| [docs/PLAN.md](docs/PLAN.md) | what has been decided |
| `src/app/` | the galaxy: words, worlds, engine, sound |
| `sites/` | the blog and the journal, sites of their own |

## License

© 2026 Allen Hsieh. All rights reserved. The source is public to read and learn from, not to
reuse: see [LICENSE](LICENSE).

## Who builds it

Allen is the product owner and co-developer. [Claude Code](https://claude.com/claude-code) does the
engineering and design. Astra (an OpenAI Codex agent) does focused visual passes. How they work together: [AGENTS.md](AGENTS.md).
