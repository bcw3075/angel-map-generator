# Developing Angel's Map Generator

## Layout
- `module.json`: the manifest; `download` is the zip committed at `dist/angel-map-generator.zip`, built only by `gate`.
- `scripts/main.mjs`: the setting, hooks, the button and the API (Foundry glue); `scripts/ids.mjs` the id and shared names.
- `scripts/place.mjs`: the place model and what is derived from it, pure logic with no Foundry globals (the unit tests run it in plain Node).
- What is built, pure logic too: `scripts/brief.mjs` (a brief becomes a place), `floors.mjs` (cellars and upper floors), `furnish.mjs` and `catalog.mjs` (the furniture), `yard.mjs`, `site.mjs` (several buildings on one map), `castle.mjs`, `keep.mjs` and `greattower.mjs`, `crypt.mjs`, `ruin.mjs`, `lived.mjs` (the words for how it is lived in), `fight.mjs` (furniture in a fight), `clock.mjs` (which lights burn).
- `scripts/render.mjs`: the 3D photograph (three.js; no Foundry globals, so the render test runs it in plain Chromium). `scripts/vendor/three.mjs`: the three.js bundle, built by `tools/build-three.sh` (licence in `NOTICE.md`).
- `scripts/writer.mjs`: the scene, walls, lights and pictures. `scripts/paint.mjs`: the painter's door for the bridge.
- Painting: `scripts/frame.mjs` (a building painted in its frame), `roofsheet.mjs` (castle roofs from one sheet), `stairs.mjs` (the flights' close-ups), `doors.mjs` (the door pictures), `check.mjs` (the check after painting), `mask.mjs` (a repaint held to its area), `store.mjs` (paintings kept and reused; the paid, practice and draft asks), `vote.mjs` (the draft painter's vote), `bench.mjs` (the painter benchmark).
- Foundry glue beside `main.mjs`: `scripts/lighting.mjs` (the clock on the scenes), `describe.mjs` ("Describe it"), `window.mjs` (the build window: a pure half that says what it asks for each kind, and the thin half that draws it), `stand.mjs` (a spot on a Survey Sheet), `progress.mjs` (the panel).
- `tools/test/window.mjs` (in the gate) tests the build window's pure half; `tools/test/windowpage.mjs` (by hand) opens the window in a real page and can take its pictures.
- `tools/test/unit.mjs`: the unit tests (`node tools/test/unit.mjs`). `tools/test/all.mjs`: what the gate runs, the ledger check, the critic, the suites below and every unit test in shards side by side (`SHARD=i/k`). `tools/test/keep.mjs`: the keep's tests. `tools/test/surroundings.mjs`: the five facts, the tables, the real-places checks and the fight guard (`tools/critic/fight-guard.mjs`, itself a suite). `tools/test/places.mjs`: every kind of place walked (0.11.1). `tools/test/paintflow.mjs`: whole paid builds walked in Node with a page that closes, a world started again, uploads and answers that fail, two pages, a copied scene (about two minutes, `SCRIPTS=<folder>` walks another copy of scripts/). `tools/test/foundry.mjs`: what the module writes and says in Foundry, on the stand-in `tools/test/standin.mjs` (0.11.1). `tools/test/render.mjs`: the render test (Playwright from the global packages: run node tools/test/render.mjs with NODE_PATH set to the output of npm root -g), its picture in the git-ignored `tools/test/out/`. `tools/setup/`: page checks run through the bridge's `run_script`. `tools/critic/critic.mjs` and `tools/ledger/`: the learning ledger and the critic, run in the gate before the unit tests (`tools/ledger/README.md`). The places the unit tests lay out are kept in the system's temporary folder under the hash of every script (`tools/test/placecache.mjs`, 0.13.0; NOCACHE=1 turns it off): change a script and they are laid out afresh.

## Data
- Scene flag `place`: `{ schema, model, rev, floors: { <floor id>: { photo, painted } } }`; the whole place model is kept so a rebuild can start from it. A floor also has `mapPhoto` (the photograph cropped to the map, shown on the level), `pad` (the padding added for the painter), `level` (its Foundry level's id), `paintPhoto` (the floor without its stairs), `frame` (its frames' photographs), `check` and `stairs` once painted; `sheets` holds a castle's roof sheet, `tally` what its paintings cost.
- Scene flags beside it: `queue` (the floors and flights still to paint), `look` (a look on its own), `building` (0.11.1: the scene is still being made, and by whom), `bench`, `roofsheets`.
- World settings: `paintSize` and `paintMode` (shown); hidden: `paintFix`, `paintModel`, `paintStats`, `paintGrant`, `draftSeen`, `draftWaitS`, `faiths`, `describeAsk`. What each is for is said where main.mjs and describe.mjs register it.
- Scene flag `paint`: the latest painting ask and its outcome (`floor`, `seq`, `state` waiting, done or failed, `src`, `prompt`, `aspect`, `size`, `path`, `model`, `cost`, `seconds`, `reason`). 0.9.0 (slice C, `scripts/mask.mjs`): a fix held to its area also has `way`, `contain` (its rectangles in the sent picture's pixels), a masked one `mask`, and once contained `raw` (the answer as it came back) and `contained`.
- Walls and lights the module made carry the flag `gen` (the floor id) and `part`, so a rebuild removes only its own; a light also `light` (its index in the model) and `clock` (0.11.1: what the clock last left on it).
- Pictures: `worlds/<world>/angel-map-generator/<scene id>-<floor>-model-<rev>.jpg` (photographs, uploaded by the GM's page; the other kinds say so in the name: the map's own cut, without stairs, a frame, the surround, a roof sheet) and the paintings, written there by the bridge.

## Rules for every change
- Hook handlers have block bodies and return nothing (the unit tests check every `Hooks.on`).
- The model is the truth: nothing is ever read back from a painting.
- Every document the module makes carries its flag.

## Testing and releasing
The build protocol of `bcw3075/foundry-mod-tools`: `guide start`, guide --diff, `gate`, push to `main` (the pre-push hook checks the stamp), install, live checks, `gate` again.

## Features
<!-- feature-index:start -->
| Feature | Doc | Owns | Checks |
|---|---|---|---|
| bench | `docs/features/bench.md` | scripts/bench.mjs, tools/bench/cases.json, tools/bench/waivers.json | 10 |
| brief | `docs/features/brief.md` | scripts/brief.mjs, scripts/posts.mjs | 20 |
| camp | `docs/features/camp.md` | scripts/camp.mjs, scripts/campdraw.mjs, tools/test/camp.mjs | 19 |
| castle | `docs/features/castle.md` | scripts/castle.mjs, tools/review/baseline-0.10.0.json, tools/review/baseline-0.11.1.json, tools/review/baseline-0.16.0.json, tools/review/baseline-before-castles-h.json, tools/review/baseline.mjs, tools/review/baseline-before-castles-a.json, tools/review/baseline-before-castles-b.json, tools/review/baseline-before-castles-c.json, tools/review/baseline-before-castles-e.json, tools/review/shots.mjs, tools/review/baseline-before-castles-f.json, tools/review/sheetshots.mjs, tools/review/baseline-before-castles-g.json | 49 |
| check | `docs/features/check.md` | scripts/check.mjs | 17 |
| clock | `docs/features/clock.md` | scripts/clock.mjs, scripts/lighting.mjs | 13 |
| crypt | `docs/features/crypt.md` | scripts/crypt.mjs | 10 |
| describe | `docs/features/describe.md` | scripts/describe.mjs | 7 |
| doors | `docs/features/doors.md` | scripts/doors.mjs | 3 |
| draft | `docs/features/draft.md` | scripts/vote.mjs | 29 |
| faiths | `docs/features/faiths.md` | scripts/faiths.mjs | 2 |
| farm | `docs/features/farm.md` | scripts/farm.mjs, scripts/farmkits.mjs | 7 |
| fight | `docs/features/fight.md` | scripts/fight.mjs, scripts/fightgrid.mjs, scripts/fightread.mjs, tools/test/fightread.mjs | 27 |
| floors | `docs/features/floors.md` | scripts/floors.mjs | 9 |
| frame | `docs/features/frame.md` | scripts/frame.mjs, scripts/roofsheet.mjs | 11 |
| furnish | `docs/features/furnish.md` | scripts/furnish.mjs | 6 |
| holy | `docs/features/holy.md` | scripts/holy.mjs, scripts/holydraw.mjs, tools/critic/holy-places.mjs, tools/test/holy.mjs | 12 |
| keep | `docs/features/keep.md` | scripts/keep.mjs, scripts/greattower.mjs | 74 |
| lived | `docs/features/lived.md` | scripts/lived.mjs | 7 |
| mask | `docs/features/mask.md` | scripts/mask.mjs | 14 |
| mess | `docs/features/mess.md` | scripts/mess.mjs | 6 |
| module | `docs/features/module.md` | scripts/main.mjs, scripts/ids.mjs, module.json, tools/test/unit.mjs, tools/setup/calendar-off.js | 10 |
| paint | `docs/features/paint.md` | scripts/paint.mjs | 39 |
| place | `docs/features/place.md` | scripts/place.mjs, scripts/catalog.mjs | 17 |
| progress | `docs/features/progress.md` | scripts/progress.mjs | 5 |
| ranges | `docs/features/ranges.md` | scripts/ranges.mjs, scripts/trades.mjs, scripts/greathouses.mjs | 21 |
| render | `docs/features/render.md` | scripts/render.mjs, scripts/named.mjs, scripts/vendor/three.mjs, tools/review/small.mjs, tools/test/render.mjs, tools/build-three.sh, tools/three-entry.mjs | 21 |
| roadpost | `docs/features/roadpost.md` | scripts/roadpost.mjs, tools/test/roadpost.mjs | 17 |
| ruin | `docs/features/ruin.md` | scripts/ruin.mjs | 8 |
| site | `docs/features/site.md` | scripts/site.mjs | 10 |
| spot | `docs/features/spot.md` | scripts/stand.mjs | 5 |
| stairs | `docs/features/stairs.md` | scripts/stairs.mjs | 9 |
| store | `docs/features/store.md` | scripts/store.mjs | 9 |
| strong | `docs/features/strong.md` | scripts/strong.mjs | 7 |
| surroundings | `docs/features/surroundings.md` | scripts/surroundings.mjs, tools/critic/real-places.mjs, tools/critic/waits.mjs, tools/critic/fight-guard.mjs, tools/ledger/fight-baseline.json, tools/test/surroundings.mjs, tools/review/geometry.mjs, tools/review/geometry-0.11.1.json, tools/review/pool.mjs | 30 |
| things | `docs/features/things.md` | scripts/things.mjs | 7 |
| window | `docs/features/window.md` | scripts/window.mjs, tools/test/window.mjs, tools/test/windowpage.mjs | 17 |
| writer | `docs/features/writer.md` | scripts/writer.mjs | 10 |
| yard | `docs/features/yard.md` | scripts/yard.mjs, scripts/paths.mjs | 9 |
<!-- feature-index:end -->
