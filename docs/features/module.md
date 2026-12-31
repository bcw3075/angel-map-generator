---
feature: module
files: [scripts/main.mjs, scripts/ids.mjs, module.json, tools/test/unit.mjs, tools/setup/calendar-off.js]
functions: []
dependsOn: []
since: 0.1.0
---
The module itself: its setting, its hooks, the left-bar button and the API other modules and tests use.

## Decisions
- **The hourly guard and its override** (Rhea, 2026-12-06, 9:59 to 10:00 AM: no cap on spending on our side, she caps it at Google; keep a high hourly limit against a bug repainting in a loop, "but there should be a way to override it if we are doing alot of work on a map"). 0.1.1: when the bridge refuses for the hour, the asking GM is offered "Allow 30 more this hour"; pressing it writes the grant and asks again.
- **Its own module** (Rhea, 2026-12-05, 11:45 PM: "Own module, shared maps group"): it must also work in worlds without Survey Sheet. Its button goes into Survey Sheet's group ("Maps"; "Lythara Maps" before Survey Sheet 0.23.0) when that group is there, else into a group of its own.
- **Public repo** like the other mods (Rhea, 2026-12-06, 12:21 AM), so Foundry and the bridge's `module_swap` can download it without a login.
- **0.1.0 builds one fixed test building** (the approved build cut): a smithy with the smith's home, not a tavern (Rhea: "I highly doubt I'll ever really need many taverns").

- **0.9.0:** the dialog's tick "A castle: paint each floor as one picture (else building by building)" (`onepicture`; building by building, `frames`, is the default since Fable review 21), kept with the last brief; before a build the notice says how many paintings it will take and roughly what they cost, and stays up when it is more than 15 (castle.md).
- **Castles part 2, slice B:** the tick reads "A small fort: paint each floor as one picture"; a medium or large castle is always painted building by building (its whole ground's words run past the bridge's 8,000 characters), with a notice when the tick was set; the "built as a small fort" notice is gone (every size is built); the faith list reads "A temple's or a castle chapel's faith".
- **Castles part 2, slice C:** the dialog's "A castle's gate" select (shut, open, barred; kept in the last brief) sets the brief's `gate` (castle.md).
- **0.9.0 (cheaper painting):** the world setting `paintMode` (shown: paid, or practice at no cost) and the hidden `paintStats` (the paid paintings' running counts); the build dialog's "Painter" (paid or practice, written back to the setting) and "Paint fresh (don't reuse stored paintings)" (off each time, never remembered); the notice before a build says about how many paintings it takes and what they cost from the world's own counts, that stored pictures cost nothing, or in practice that nothing is paid for; the paint group's `store` in the API, and `fresh` and `sample` on its `request` and `stairs` (store.md).
- **0.9.1 (the draft painter):** `paintMode` gains `draft` (draft.md), the dialog's Painter its third choice "Draft (free, the PC's painter)" with the PC painter's line; the hidden settings `draftSeen` (Object) and `draftWaitS` (Number); the API's `paint.draft` (`seen`, `get`) and `draft: true` beside `practice` in `build`, `paint.request`, `paint.stairs`, `roof.sheet` and `bench.run`.
- **0.12.1, one Maps group on the left toolbar** (Rhea, 2026-12-22, 5:36 PM: two buttons, Fights and Maps): the tool is called "Build a building" and stands sixth (seventh from 0.13.0, after Map key) in the group, after Survey Sheet's everyday five.
- **0.12.1:** the build dialog is its own file and feature now (window.md): what it asks, says and looks like is there. The lines below about the dialog's rows tell when each came; where one stands and when it shows is window.md's.
- **0.19.0: an inn where a tavern is usual can be made one in a click**: the inn's notice in the build dialog has "Make it a tavern instead". It changes the form only; Build still builds. The floors picked earlier for the other kind come back, as they do when the kind is changed by hand.
- **0.19.0: a free draft is told more of what the photograph shows**: the roof's form and cover, the yard's ground and a mill's water, in words tested on the free painter first (draft.md).
- 0.21.0: the build dialog asks a farm what it grows or keeps (`grows`: bits of everything, beasts, hay, corn), kept with the last brief; the choices are surroundings.md's, their buildings farm.md's.

## How it works
- `init`: the world setting `paintSize` ("1K" or "2K"; shown), and `paintGrant` (hidden, an Object): the GM's override of the bridge's hourly painting limit, written only by a GM's press (paint.mjs); and `describeAsk` (hidden, an Object), the dialog's plain-words reading (describe.mjs).
- `setup`: registers the `getSceneControlButtons` handler then, so it runs after every module's top-level handlers and finds Survey Sheet's `lythara` group when it is there (a top-level handler would run first: modules load in id order). Without that group it makes its own on the notes layer, with a plain Select tool active, so opening the group builds nothing.
- `ready`: on GM pages, `expireAsks` every minute (it acts only on the active GM's page), and `checkLeftovers` once (a painting that came back while the asking GM's page was away is checked now).
- The button (GM only) opens the build window (`askBuild`, window.md); `buildDialog` turns what comes back into a brief, builds it and says how it went. Its notices about a choice that was changed to fit the kind are a safety net: the window doesn't let one happen.
- `updateScene`: when the paint flag changed, the progress panel first (`track`, 0.2.1; see the progress feature), then tells each GM page how a painting went (`noticePaint`); `deleteScene` drops the scene's card. `ready` also shows work still running (`trackAll`).
- The build dialog shows the build step on the panel (`local`) until the scene is made.
- `ready`: `game.modules.get("angel-map-generator").api`: `version`, `testPlace()`, `problems(place)`, `paintPrompt(place)`, `build(place, { paint, size, view })`, `paint` (its `request(scene, floor)`, `pending(skip)`, `answer(sceneId, seq, result)`, `expireAsks()`, `showPhoto(scene)`, `state(sceneId)`, and since 0.1.1 `check(scene)` (the check after painting), `grantMore()`, `grant()`, `judgePixels`, `bareSquares`, and since 0.2.0 `look(scene, floor, { painted })` (a look on its own), `lookAnswer(sceneId, seq, result)` (the bridge's answer to it), `judgeLook`; `pending(skip, { kinds })`), `place(sceneId)`.

- 0.3.0: the button's dialog builds a building from a brief (brief.md): building, size, the owner's means, condition, layout number and the paint choice, each kept for the next build on this page; the 0.2.0 fixed buildings stay at the foot of the building list. A building wider than 22 squares painted at 1K gets a note that 2K paints it sharper. The button's tooltip is "build a building".
- 0.5.0: `init` registers the clock (`registerClock`, an `updateWorldTime` hook on the active GM's page); `ready` adds the API's `clock` (`now`, `moment`, `lightNow`, `sync`) and brings every built place to the clock once (clock.md).
- 0.6.0: the API's `fight`: of(piece) and read(sceneId) (fight.md); the Build notice says how many walls are round furniture and how many squares it slows.
- 0.4.1: `api.paint.stairs(scene, flightId)` and `api.paint.placeStairs(scene)` (stairs.md); unit tests st-1 and st-2.
- 0.5.2: the dialog's "Where it stands" (shown only with Survey Sheet 0.15.0 or later) and the steps after it are spot.md's.
- 0.12.0: the dialog's settlement, "On a busy through road" and the live line under them (surroundings.md).
- 0.14.0: `country` is on the form's values, the API's brief and the remembered picks. The cost of a run is said on its card, not in a notice.

- 0.17.0: `fight` also has `words` and `basis`, and its `read` gives each level's rooms (fight.md); the Build notice ends with the fight read's one line. A read that fails only warns in the console: the build is already done.

## How it works, 0.4.0
- The dialog has "Upper floors" (none, one, two) and "A cellar", kept with the last brief; the painting's price is a floor's, each floor in turn; the notice after a build counts floors and flights of stairs; the prompt-length warning looks at every floor.

## How it works, 0.7.0
The build dialog's condition list is grouped "For a building" (kept, worn, abandoned, crumbling, fallen) and "For a crypt" (tended, abandoned, defiled); a new select, "A crypt's way in" (a tomb house above, or just the crypt with steps to the surface). The build says when it changed the condition or the floors to fit the kind (a ruin's upper floors, a building's crypt state). Describe-it fills the way in.

## How it works, 0.8.0
The Build dialog offers the farm. Its warning that a piece list is too long for the bridge reads a site a frame at a time (each building's own prompt is what the painter gets), not the whole farm's list.

The dialog offers the five new kinds, a row **A mill's power** (water or wind, shown for a mill) and a row **A temple's faith** (shown for a temple), read from the world setting `faiths` (an array of `{ id, name, look }`, not in Configure Settings; filled from Rhea's faith pages, never stored in this repo; names escaped in the dialog). The brief carries the faith's id, name and look. A notification says when a kind changes the floors asked for (a tower always has three, a temple one); a warning says when a temple's faith is no longer in the list. The last brief keeps power and faith.
- 0.10.0: "Keep" is a building kind in the dialog; the API gains `footprintOf(brief)`, the squares a brief's map will take, which "Pick a spot" asks for before it builds.

## How it works, 0.11.1
- 0.11.1: the dialog tells the truth about floors: a castle and a keep "have their own floors", whatever was picked (said only when something was); a large keep is built as the small tower house for now, said in the form and again at the build; a small smithy with two upper floors (never found to fit, except now and then a grand one) is refused with "pick one upper floor, or a bigger size" instead of "another layout number".
- 0.11.1: when a scene of this module is drawn (`canvasReady`), every user's page reads each region's `polygonTree` once. Foundry's own move of a token by a script (a teleport) fails with "testPoint" on a region nobody has looked at on that page.
- `ready` also asks about half-made scenes (writer.md) and closes an old "Describe it" ask (describe.md).
- The build dialog starts as a small family's house with its floors "by the household" (0.18.0): `upper` is `""` for that, a number when the GM picks one. For a kind that has no household, `""` counts as none, so no notice says floors were taken away. The last picks, the household too, are held on the page until it reloads.
- **0.21.1**: the button is "Build a place", since a camp is no building; the dialog's kinds are the buildings and `OPEN` together, and a camp's last answers are kept like the others. the API's fight words answer only a GM: a camp's words tell its traps.
- **0.21.2**: the dialog's kinds take in the old road post, and the notice about floors says that it has its own.

## Checks
- (md-1) {live} The module loads in PF2 Test with no console error on the bridge's page, Angel's and Test Player's; `api` is there; the setting shows in Configure Settings.
- (md-2) {live} The house button shows as "Build a place" in Survey Sheet's Maps group, seventh in it (after Map key), with Survey Sheet on, and only for GMs (Test Player sees no button).
- (md-3) {unit} Hook handlers have block bodies; every script parses.
- (md-4) {live} With the bridge's hourly limit reached, Angel's page offers "Allow 30 more this hour"; pressing it writes the grant, the ask goes again and is painted; "Not now" leaves the failure as it is.
- (md-5) {unit} The build's notices: a keep's and a castle's own floors, the large keep, the guard tower's two upper floors, a ruined keep, the small smithy.
- (md-6) {unit} Each region of a built scene is read once when it is drawn, on a player's page too; a broken one stops none; other scenes are left alone.
- (md-7) {unit} Every choice of the dialog changes the place of each kind it is for.
- (md-8) {live} {player} On a freshly loaded page with a built keep showing, a script's `token.update` with `teleport: true` to another level works with no "testPoint" error, on the GM's page and on Test Player's.
- (md-9) {unit} The button opens the build window, one at a time; the next one opens on what was built last; "Don't paint" leaves the world's painter as it is.
- (md-10) {live} On a page 1,000 pixels high the build window's Build button is on the screen, and the mouse wheel over the form reaches its last line. Read the button's place: a test tool scrolls to a button by itself and presses one no person can reach.

## Traps

## Open items
