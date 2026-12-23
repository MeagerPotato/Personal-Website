# Drawing a world

Every world is one file, `worlds/<id>.mjs`, and every pixel in it is drawn by code: no image files.
`worlds/home.mjs` is the example and the quality bar. See it with

    node art/preview.mjs home /tmp/home.png 4

then look at the picture, not at the code.

## What a world is

```js
export default {
  id, R,                // the ball's radius in art pixels
  ball,                 // globe(R, paint, { bumps }) from globe.mjs, painted unlit
  air: 'cyan',          // the ramp its thin halo is tinted with
  turn: 1.2,            // degrees a second the world turns; 0 if it has an up (water, a goldfish bowl)
  blueprint: false,     // true for planned work: the engine draws it as a blueprint
  props: [              // things standing on the rim
    { s, a, y, z }      // s: sprite (its bottom edge is the ground), a: degrees clockwise from the
                        // top, y: how far above (+) or sunk into (-) the ground its bottom edge is,
                        // z: under 0.5 stands behind the ball's edge, over it in front of the edge
  ],                    // optional: frames: [..], fps  |  walk: deg/s round the rim  |  sway: degrees
                        // | bob: px | lean: degrees | flip | k: scale | real: not a blueprint
                        // | tip: [title, one short sentence], shown when somebody points at it
  orbit: [{ s, a, r, v }],   // things circling at radius r, v in deg/s; up: true never tilts
  face: [{ s, x, y, rx, ry, v, phase, turn }], // things moving on the ball's face (clipped to it), on an
                        // ellipse round x, y; turn: true flips them to face where they go
}
```

## Rules of the look

- One art pixel is one unit everywhere. No scaling to fake size, no anti-aliasing, no gradients.
- Colours only by ramp name (`red2`), from `palette.mjs`. Five tones a ramp, 0 dark to 4 light. Tones 1 to
  3 do the work, 0 is for deep shade, 4 is a glint: a few pixels, never a whole side.
- Light comes from the top left. Every sprite gets the ink outline from `sprite()`.
- Big flat shapes first, then one layer of small detail that says what the thing is (windows, rivets,
  stripes, a face). Dither only where a round form needs it.
- Readable small: a visitor sees the world 150 px wide before they see it 600 px wide. The ball itself
  should already say what the project is.
- Things overlap, differ in height and stand in groups. No even spacing round the rim.
- Something is always moving, slowly.
