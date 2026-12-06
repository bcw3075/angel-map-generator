---
feature: module
files: [scripts/main.mjs, scripts/ids.mjs, module.json, tools/test/unit.mjs, tools/setup/calendar-off.js]
functions: []
dependsOn: []
since: 0.1.0
---
The module itself: its setting, its hooks, the left-bar button and the API other modules and tests use.

## Decisions
- **Its own module** (Rhea, 2026-12-05, 11:45 PM: "Own module, shared maps group"): it must also work in worlds without Survey Sheet. Its button goes into Survey Sheet's "Lythara Maps" group when that group is there, else into a group of its own.
- **Public repo** like the other mods (Rhea, 2026-12-06, 12:21 AM), so Foundry and the bridge's `module_swap` can download it without a login.
- **0.1.0 builds one fixed test building** (the approved build cut): a smithy with the smith's home, not a tavern (Rhea: "I highly doubt I'll ever really need many taverns").

## How it works
- `init`: the world setting `paintSize` ("1K" or "2K"; shown).
- `setup`: registers the `getSceneControlButtons` handler then, so it runs after every module's top-level handlers and finds Survey Sheet's `lythara` group when it is there (a top-level handler would run first: modules load in id order). Without that group it makes its own on the notes layer, with a plain Select tool active, so opening the group builds nothing.
- `ready`: on GM pages, `expireAsks` every minute (it acts only on the active GM's page).
- The button (GM only) opens a dialog: build the test building, with a tick box to paint it; the cost line follows the setting.
- `updateScene`: tells each GM page how a painting went (`noticePaint`).
- `ready`: `game.modules.get("angel-map-generator").api`: `version`, `testPlace()`, `problems(place)`, `paintPrompt(place)`, `build(place, { paint, size, view })`, `paint` (its `request(scene, floor)`, `pending(skip)`, `answer(sceneId, seq, result)`, `expireAsks()`, `showPhoto(scene)` and `state(sceneId)`), `place(sceneId)`.

## Checks
- (md-1) {live} The module loads in PF2 Test with no console error on the bridge's page, Angel's and Test Player's; `api` is there; the setting shows in Configure Settings.
- (md-2) {live} The house button shows in the "Lythara Maps" group with Survey Sheet on, and only for GMs (Test Player sees no button).
- (md-3) {unit} Hook handlers have block bodies; every script parses.

## Traps

## Open items
