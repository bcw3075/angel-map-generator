---
feature: render
files: [scripts/render.mjs, scripts/vendor/three.mjs, tools/test/render.mjs, tools/build-three.sh, tools/three-entry.mjs]
functions: []
dependsOn: [place]
since: 0.1.0
---
The photographer: builds a floor in 3D with three.js and photographs it from straight above.

## Decisions
- **3D skeleton, painted skin** (Rhea, 2026-12-06, 12:12 AM): plain shapes, plain colours and true shadows are enough for the painter (samples F and G were painted from exactly that), so no scanned asset library.
- **three.js inside the module** (MIT, design doc): only the parts used, bundled and minified by `tools/build-three.sh` (about 540 KB).

## How it works
- Units are feet: x right, z down the map, y up. The ground and paths, each room's floor (a small drawn texture so the painter can tell earth from planks from stone), walls cut by `segments` (a solid wall runs half its thickness past each end so corners close; a door is a wooden leaf; a window a low wall with a glass pane), pieces as boxes or cylinders (fires glow), a hemisphere sky light, a soft-shadowed sun from the south-east and warm point lights at forge and hearth.
- `photograph` renders with an orthographic camera looking straight down (so one square is exactly `ppsq` pixels) into its own canvas and WebGL context, returns a JPEG blob, and frees the context.
- `tools/test/render.mjs` runs it in headless Chromium and saves the picture to `tools/test/out/` to look at.

## Checks
- (rn-1) {unit} The render test makes a picture of the test building at 1280 x 1024 with no page error.
- (rn-2) {live} On a GM's page in Foundry the photograph is made beside Foundry's own canvas without breaking it (the map still draws and pans afterwards), and the time it took is reported.

## Traps

## Open items
