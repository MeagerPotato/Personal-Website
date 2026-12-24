# How it works

## A page

    build     content.js ─► html.js ─► src/pages + Base.astro ─► dist/<page>/index.html
              src/app ─► scripts/galaxy.mjs (Rolldown) ─► dist/app/<hash>/
              scripts/postbuild.mjs ─► dist/_headers (hashes for the CSP)

    browser   mode.inline.js   before the first paint: is there WebGL 2? then data-view on <html>
              boot.ts          the beacon, the copy button, and import(the galaxy)
              app.js           draws, flies, and from here on changes pages without loading them
              any failure  ─►  data-view="plain": the same page, as an ordinary one

`html[data-view]` is the whole state the stylesheet needs: `plain`, `home`, `fly`, `map` or `at` (at a
body, its page open). The address follows it: `/`, `/#fly`, `/projects/`, and `/about/`,
`/systems/<id>/`, `/projects/<id>/` (`routes.js`). `App.go()` is the only place that writes history. A
page opened directly keeps the server's words; after that `ui.js` writes them with the same functions.

## The files of `src/app`

| | |
| --- | --- |
| `content.js`, `html.js`, `routes.js` | every word; words to HTML; names to addresses. The build reads these too |
| `galaxy.js` | every body and where it is at time t; systems and their extent |
| `palette.js` | materials and the eight colours of each space |
| `app.js` | the loop, input, journeys, what is drawn at which size, `fit()` (how fine) |
| `ship.js`, `camera.js` | flight, landing, the autopilot; springs |
| `ui.js`, `sound.js` | names, pins, panel, prompt; every sound is synthesised |
| `render.js`, `shaders.js`, `gl.js` | WebGL 2: passes, GLSL, buffers |
| `world.js`, `suns.js`, `stars.js` | a world, a sun, the sky, on the GPU |
| `paint.js`, `bake.js`, `scene.js`, `mesh.js`, `models.js`, `noise.js` | from a recipe to a painted map and meshes. Pure: runs in a worker (`painter.js`), on the page, or in a test |
| `worlds/*.js` | one recipe for each body |
| `lab.html` | one body on a turntable (dev server only) |

## A frame

`App.frame(dt)`: the ship flies, the camera follows, `placeOf(body, t)` says where everything is, then
`draw()` renders the sky, the worlds back to front (land and landmarks lit once, in flat tones, outlines
from depth), orbits, and mixes the samples down to the picture's pixels. `fit()` watches what frames cost
and picks one of five pixel sizes; a hidden tab draws nothing. Worlds are painted by up to three workers
after the first picture, the nearest first, and go to the GPU one a frame. When the browser takes
the WebGL context and gives it back, the page loads again.

`window.still` stops the clock, for tests: they call `app.frame(dt)` themselves.

## Delivery

Cloudflare Workers static assets, no server code. Merging to `main` deploys
([runbook](runbooks/cloudflare-setup.md)); every branch gets a preview URL, `noindex`. The CSP
(`config/headers.template`) allows this origin and Cloudflare's analytics beacon, nothing inline but the
two hashes. The beacon only loads on `allenkh.com`, and not for a visitor who asks not to be tracked.
There are no cookies, and nothing is stored in the browser.
