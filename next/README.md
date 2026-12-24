# How a world is made

A world is one file in `worlds/`: a recipe the engine paints, builds, lights and turns. `worlds/home.js`
is the example. No image files, no libraries. Look at one with any static server on `next/`:

    lab.html?w=home&t=0&d=40        d: camera distance (about 4 x R shows all of it, 2.6 x R is close)
    &yaw=120 &pitch=16              where the camera is, in degrees
    &sun=60 &high=110               where the light is (degrees, height); 180 from yaw is the night side
    &space=software                 whose space it is in: home software hardware hackathons research
    &run                            let it turn

```js
export default {
  id, R,              // ball radius: about 8 to 10 for a planet, 3.5 to 5.5 for a moon
  space,              // whose space it is in
  tilt, day, precess, // degrees of tilt, seconds a turn takes, seconds its axis takes to go round
  cloud: 0.27,        // share of the sky with cloud, 0 for none; cloudMat, cloudTop
  air: 0.8,           // how much air it has, 0 to 1
  sway: 0.05,         // how far what is marked sway() bends in the wind
  size,               // how big one unit (a house) is; R * 0.062 unless you say otherwise
  lamp: 'gold',       // the colour of its lights at night
  surface(n, s) {},   // for unit vector n set s.mat (palette.js), s.tone (-3..3 steps darker or
                      // lighter), s.h (height in radii: 0.01 is a hill, 0.06 a mountain), s.wet (0..1
                      // glints like water), s.glow (0.5: a light that comes on at night; 1: always lit,
                      // in its own colour). Called about 525,000 times: keep it quick.
  build(S) {},        // stand things on it: S is scene.js
}
```

`S.put(lat, lon, heading, scale, fn)` draws `fn(mesh)` standing there; `S.scatter({...}, fn)` strews many;
`S.mover(fn, pose)` draws something that moves, `pose` from `S.circle`, `S.hover`, `S.stand`, and
`S.part(pose, f)` for a part turning on something that moves; `S.spot(id, lat, lon, height)` marks a
landmark; its words are in `js/content.js`, like every other word on the site. In a mesh: `mat(name, tone, glow)` then `box lathe cyl cone ball dome roof slab ring beam
face`, with `push at turn scale pop` round them. Faces are one-sided and counterclockwise from outside.
`models.js` has trees, houses, towers, rockets, dishes.

## The look

- **A real planet first, the idea second.** From afar it is a believable, beautiful little world with its
  own land, light and weather. Up close you notice what it is made of. No labels, no giant toys.
- **Subtle landmarks, spread over the whole ball**, so that one is always coming round the edge. The largest
  is about a sixth of the radius tall. Between them there is quiet ground.
- **It belongs to its space.** Two or three main materials per world, muted, near the colours of its system;
  one small accent. Shadows and nights do the rest, so leave dark things dark.
- **Every world moves**: besides turning, a few small things live on it.
- **Clean, never noisy.** Every sample is one flat tone, and a pixel on screen is the mix of the 4 or 9 under it: flat
  inside a shape, a blend where an edge crosses. So things slide through the pixels as they move. Never let one
  sample win the whole pixel: whole pixels then flip as a world turns, which reads as static and as a low frame
  rate. There is no dither. Ground is softened when it is painted (`calm`, bake.js), so a stripe needs to be at least 1.6 degrees
  wide and a patch 3 degrees. Prefer a few large shapes with a clear edge to many small ones; leave quiet ground.
- **As fine as the machine can draw.** At best a pixel is one of the screen's own (two on a phone with three to the page's). The page measures what a frame
  costs (`App.fit`) and picks one of up to five steps (`FINE`, app.js), so a slow machine gets larger pixels, not
  fewer pictures a second. Pixels three times as wide as the page's own made every small planet a blur: a mix of
  16 samples has no edges when the planet is 15 pixels across. Stars, orbit dots, outlines and glow are sized in the
  window (`unit`, render.js), not in pixels, so they stay about as large at every step.
- **Edges of painted ground run smoothly.** `paint()` (shaders.js) lets the nine texels around a point vote, so a
  coast is a line and not a staircase. A small world wears a coarser map (`mid`, `far`), and under 30 of the page's
  pixels nothing stands on it: a house there is a speck that flickers.
- **Landmarks can be read.** On a phone or a slow machine a pixel is about R/110 when a planet fills the screen. Make
  the main parts of a landmark 4 of those or more, walls and poles at least 1.5 (0.12 units), windows 2. Say it with
  silhouette and one colour.
  `scene.js` already makes everything a third bigger and strews less than half of what `count` asks for.

## Motion

- **A hand is answered at once.** A drag moves what is under the pointer by as much as the pointer moved
  (`App.drag`), and a throw coasts. Springs (`follow`, camera.js) are for journeys only, never between a hand and
  the picture.
- **Nothing snaps to whole pixels**: not stars, not orbit dots, not names. Everything has a place between them.
- **Nothing on the page waits for painting.** Workers paint the worlds (`painter.js`); one finished world goes up
  at a time. Without workers it happens on the page, a slice a frame.
- **P** shows how many pictures a second the screen really gets, the longest wait for one, and at which step
  the picture is.
