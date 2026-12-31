---
feature: writer
files: [scripts/writer.mjs]
functions: []
dependsOn: [place, render]
since: 0.1.0
---
The Foundry writer: a place becomes a scene with its walls, doors, windows, lights and picture.

## Decisions
- **One scene, the floor's picture on its Level** (design doc): v14 keeps backgrounds on levels. Since 0.4.0 a building with floors gets one native Level a floor (floors.md), made in the same `Scene.create` (`levels`, `initialLevel` the ground floor); a building of one floor keeps Foundry's default level.
- **Stairs are Change Level regions** (0.4.0): a region over each flight, on both levels it joins, with Foundry's own `changeLevel` behaviour, so a token stepping on the stairs is asked which floor and moved there with no code of ours.
- **Floors are painted one after another** (0.4.0): the ground floor first, then the rest from the lowest; the scene holds one paint ask at a time, so the next floor is asked once the last one's check has settled (paint.md).
- **Pictures in the world's folder** `worlds/<world>/angel-map-generator/` (a module folder can't be uploaded into before it exists).
- **0.8.2:** a lone building's upper floor framed by `upperFrameOf` (`R.up`) takes the ground floor's finished painting as its surround, as a site's upper floor does, so no yard is painted again (frame.md).

- **0.8.3:** the paint ask's `look` is the count's words (`countPrompt`, check.md) instead of the free look's; the bridge passes it on unchanged.
- **0.9.0, castles** (the levels test, 2026-12-18): each level of a castle lists the levels below it in `visibility.levels`, and each of castle.mjs `cullingFloors` becomes a Region with a `defineSurface` behaviour that culls but doesn't block sight (castle.md); the ask keeps its fix words (`fixAsk`) so a refused painting can be asked again.- **0.13.0:** each scene built carries `light` on its flag, the side its photographs are lit from (render.mjs `lightSide`, "nw"); a scene without it was lit from the south-east. The painter benchmark rebuilds its own scenes that lack today's (bench.md); no repaint is refused.

## How it works
- Castles part 2 (Fable review 24, A1-1): an upper level's frames are laid on the ground floor's finished painting, or on the finished painting of the level it names in `on` (a castle's tower tops on the wall walk's level, painted after it in the queue's order).
- `buildPlace` checks `problems`, photographs the floor (nothing is made if that fails), creates the scene (100 px squares, 5 ft, token vision, fog, global light up to half dark) in the "Angel's Map Generator" folder with the model on its flag `place`, uploads the photograph, creates the walls and lights (each flagged `gen` with the floor id and `part`), and sets the level's picture last of the documents so every client redraws once; if anything up to there fails, the scene is deleted again. Only then, with the scene whole, does it ask for a painting and view the scene (a failure there leaves the scene standing; 0.11.1: and is told in the answer, below).
- The photograph is padded to the image model's ratio; `pad` is kept on the floor's flag (`floors.<id>.pad`) for the crop after painting.
- `requestPaint(scene, floor, { size, round, first, bare, fix })` replaces the scene's flag `paint` whole (`ForcedReplacement`, so nothing of the last ask is carried over) with the ask: floor, `seq`, `state: "waiting"`, the photograph's path, the prompt, aspect, size (1K or 2K only), `at` on the server's clock and the launch, `by` (the asking GM), `round` (1, or 2 for the repaint) with `first` for a repaint; `fix: { src, spots }` makes the ask an edit of the painting at `src` with `fixPrompt` (the spots' words kept in the ask as `fix`). `upload` is exported for the crop. Since 0.2.0 every ask also carries `look`, the vision model's words (`lookPrompt`), and a repaint's `fix` may name pieces the look found moved (`missing`), which `fixPrompt` asks to be painted back at their places.
- 0.4.0: every floor is photographed before anything is made; each floor's walls and lights are created with `levels: [its level]` (lights also at the floor's elevation); `regions` for `place.stairs` (shape a rectangle by its top-left corner, `levels` both floors, elevation from the lower floor's to the top of the upper, behaviour `changeLevel`, flag `gen` the stair id); the flag `floors.<id>.level` names each floor's level and `levelOf(scene, floorId)` finds it (the scene's only level for a building of one floor or one built before 0.4.0). With Paint, `flags.<id>.queue` holds the floors still to paint `{ floors, size, by }`.
- Runs on a GM page that can upload (the bridge's own page can't).
- 0.5.1: before the photograph, a place with a yard and no season yet gets `yard.season` from the game clock (lighting.mjs `calendarNow`, yard.mjs `seasonOf`, the latitude from `spot` when there is one), so the painter is told the season the building was made in.
- 0.5.0: the scene is made with PF2e's world-clock darkness off (`flags.pf2e.syncDarkness` "disabled"), and before the pictures are shown `syncClock` (clock.md) sets its darkness and lights for the game's hour; the build's answer carries `clock` (the date read, the darkness, how many lights burn).
- 0.4.1: a build with Paint ticked and more than one floor queues every flight after the floors (`queue.stairs`), for the close-up pass (stairs.md).
- 0.4.1: with painting on, a floor with stairs is also photographed without them (`paintPhoto`, place.mjs `forPainter`); `requestPaint` sends that one, with a prompt and a look that don't name the stairs, so the floor painting has no stairs to stray (the close-up pass adds them). The map shows the photograph with its stairs until the painting comes.
- **The level shows the photograph cropped to the map** (0.4.2, code review MG-1): the photograph is padded to the image model's ratio for the painter, and that padded picture used to be the level's background, which Foundry stretched over the scene (walls up to a square off on a large shop). `photograph` now also returns `map`, the same picture cropped to the map; the build uploads it as `floors.<floor>.mapPhoto` and shows it on the level, and `showPhoto` uses it. `photo` (padded) stays the painter's and the check's. A place already 5:4 (no padding) uploads one picture.

- 0.6.0: each floor's walls also get its furniture's rings, and its low pieces' difficult terrain is one region on its level, made with the stairs' regions before the pictures (fight.md). The answer's `regions` counts stairs only; `furniture` says the rings and slowed squares.

- **0.9.0 (cheaper painting):** `buildPlace` takes `fresh`, `sample` and `practice` (read from the setting `paintMode` when not given) and keeps them on the build's `queue` with its size; `requestPaint` takes them too and writes its ask through store.mjs `sendAsk`, which may answer it from the store or in practice mode (store.md).
- **0.9.1 (the draft painter):** `buildPlace`, `requestPaint` and `requestSheet` take `draft` beside `practice` (draft.md; practice wins; read from `paintMode` only when neither is given) and pass it to `sendAsk`; a draft build's queue carries `draftMode`, never `batch` or a way.
- 0.14.0: each light's strength is `lightStrength`'s (place.md). The question about a half-made scene is titled "Map Generator", as the build window is.

## How it works, 0.7.0
A floor under rock (a crypt) gets an "Underground" region with Foundry's Adjust Darkness Level behaviour (override to full dark) on its level, so the day never lights it; only its own lights do (cr-5 checks it live).

## How it works, 0.7.1
- With Paint ticked, a floor `frameOf` frames also gets its frame's photograph (stairs left out) and the ground's (`yardOnly`) at the build, kept on `floors.<id>.frame` (frame.md). `requestPaint` asks for the ground first on such a floor, then the building in its frame (`part`).

## How it works, 0.8.0
On a site's upper floor `requestPaint` takes the ground floor's finished painting as the ground (no ground ask): the yard is the same picture on every floor (Rhea, 2026-12-15, 4:06 PM). A site's floor stores every frame (`floors.<id>.frame.list`, one photograph each) and one photograph of the ground with every frame cut out (`around`); `requestPaint(..., { fi })` asks for one frame by its number, the ground only with frame 0 (paint.md).

## How it works, castles part 3
`stairRegions(place, ids, at)` (pure, exported) gives the stairs' Change Level regions: a straight flight one a storey on the two levels it joins, as before; a spiral (its stair entries grouped by building and squares) one region, named "Spiral stair: <levels>", on every level it serves, lowest first, its elevation from the lowest level's floor to the top of the highest, flags `gen` (its first entry) and `serves` (every entry) (ledger L27-1). `buildPlace` creates them. Checked by castle.md's cs-37.

## How it works, castles part 3, run 2
- `buildPlace` takes `model` (else the world setting `paintModel`, `worldModel`) into the build's mode; `requestPaint` passes it to `sendAsk`. For a castle with sheet roofs it photographs the sheet's swatch at build time and keeps it on the scene's paint flag (`sheets.<id>`: the photograph, its pad, the sheet); the first frame of the first level with roofs asks the sheet first (`sheetWanted`, `requestSheet`: kind `roofsheet`, no look or repaint round, never fresh from the build), then the level's frames go on. `sheetScene` makes the "Roof sheets" scene `api.roof.sheet` asks on (paint.md).
- **A keep's levels** (0.10.0) see the ones below them and get culling floors over every room, lean-to and gate passage, as a castle's do (castle.mjs `levelsSeen`, `cullingFloors`; keep.md, "Sight between the levels").

## How it works, 0.11.0
- **A trapdoor over a room with no door** (keep.md, the pit prison): a piece with `over: { floor, room }` gets one Change Level region of one square, under its middle, on its own level and the one named (`stairRegions`).

## How it works, 0.11.1
- 0.11.1: `buildPlace` refuses only a real fault (`problems` with `quality: false`). Before, one bare stretch of wall stopped the whole build (nearly half of the three-storey mills), and the GM could only take another layout.
- 0.11.1: `levelOf` gives no level for a floor whose own level was deleted (it gave the scene's first, so another floor's picture was replaced); such a floor isn't painted. The build's queue is written with its first ask.
- 0.11.1: **a floor under earth is dark too**: a cellar and a castle's cells get the "Underground" region a crypt has; before, they stood in full daylight at noon. Rooms above ground with no window (a keep's vaults) are as they were. A scene built before 0.11.1 keeps its bright cellar until it is built again.
- 0.11.1: **a half-made scene is found**: the scene carries the flag `building: { by }` from its creation until its last picture is on. When a page loads, `askUnfinished` asks that GM about each scene their page left half made: delete it, or keep it (which takes the mark off). Nothing is deleted without the yes; closed unanswered, the question comes back at the next load. The pictures already uploaded stay.
- 0.11.1: **a painting that can't be asked** no longer hides the scene: `buildPlace` shows it and answers `paint: "failed"` with the reason in `paintError`; the dialog tells the GM both.
- **0.21.1**: `trapRegions` writes one region for each of a camp's traps, seen by GMs only, and the steep region beside the slow one. `seasonNow` (the world's date as a season) is exported for a place with no spot.
- 0.21.1: open ground's floor keeps `paintPhoto`, the photograph out of focus (`SOFT`, 5 pixels of 64), made with or without Paint ticked; `requestPaint` sends it with the sharp one beside it as `ask.sharp`. A building's picture is never softened.
- **0.21.2**: `notesFor` writes an old road post's history and its fight read to a journal entry linked as the scene's notes, ownership none for players. It goes with a scene that fails; if it can't be made, the scene stands without it.

## Checks
- (bc-1) {unit} The writer's own refusal over every kind, size and means, lived in and left, seeds walked: none is refused.
- (wr-1) {live} The button builds the scene as GM (Angel) with the photograph, 5 door leaves (the smithy's front door two), 11 windows and 4 lights (candles dim 10 ft, forge and hearth 20/40; since 0.5.0 each shown, hidden or banked by the clock, clock.md); the scene is in the "Angel's Map Generator" folder; nothing of the GM's is touched.
- (wr-2) {live} {player} As Test Player on the built scene (pulled there): vision stops at walls and shut doors, sees through windows, and the lights show.
- (wr-3) {live} A building that isn't 5:4 (a large shop from a brief) built with Paint unticked: each level's picture has the map's own ratio (not the padded one) and the scene's walls sit on the pictured walls, drawn over it at full size.
- (wr-4) {unit} A build refused at any step (folder, scene, a picture, walls, lights, regions, a level, the flags) says so and leaves no scene; a refused view leaves the whole scene, which carries no `building` mark.
- (wr-5) {unit} A cellar, a castle's cells and a crypt have the dark region on their own level, a keep's vaults and a house have none; the cells' lantern burns at noon.
- (wr-6) {unit} A page gone halfway: its GM is asked at the next load; deleted on the yes only, kept on the no and not asked again, asked again when closed; another GM isn't asked; a scene finished meanwhile isn't deleted.
- (wr-7) {unit} A painting that can't be asked: the scene stands, is shown and named, and the GM is told why.
- (wr-8) {live} {player} At noon, Test Player's token in a house's cellar and in a fort's cells is in the dark but for its own light and the cells' lantern, and the ground floor is bright.
- (wr-9) {live} The GM's page reloaded while a castle uploads: the question comes, names the scene, and each answer does what it says.

## Traps

## Open items
