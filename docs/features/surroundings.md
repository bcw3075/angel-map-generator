---
feature: surroundings
files: [scripts/surroundings.mjs, tools/critic/real-places.mjs, tools/critic/waits.mjs, tools/critic/fight-guard.mjs, tools/ledger/fight-baseline.json, tools/test/surroundings.mjs, tools/review/geometry.mjs, tools/review/geometry-0.11.1.json, tools/review/pool.mjs]
functions: []
dependsOn: [brief, furnish, fight]
since: 0.12.0
---
What a place stands in and who lives there: five facts on the brief, the tables that answer to them, what it is built of there and what is in its windows, the class, cover and span every room carries, the critic's real-places checks (C41 to C54), and the fight guard that keeps a truer place from becoming a worse one to fight in.

## Decisions
- **The builder is told where a place stands** (the owner's answers of 2026-12-22, one for each rule of what real and typical-fantasy places are like): materials by what is common in the area, plain shutters for the poor, floors by the family and the farm, an inn only on a busy road in a village, a shrine and not a temple there, cells only where many arrests pass through, barns by what a farm does. 0.12.0 gives the builder the facts and the checks; it changes nothing that is built. Each later release builds one family of answers and turns its checks from counted warnings into fails.
- **Nothing built comes out different** (the build cut): proved by `tools/review/baseline.mjs` against 0.11.1 with the new fields left out.
- **A pick is never changed** (the design): where a kind is unusual for its settlement the dialog says what would be usual and why, in one line under the choice as it is made, and builds what was asked.
- **"Wherever such a building is usual" is the dialog's first choice** (the builder's): the default depends on the kind, so naming a settlement there would be wrong as soon as the kind changed. Country, household and what a farm grows are filled by default and shown from the release that uses them.
- **The line is live in the dialog** (since 0.12.1 the hint under "Settlement", window.md), not a notice after Build** (the builder's): a GM can still change the pick.
- **A small temple reads the chapel's row** (the builder's): its own words call it a wayside chapel. In a village it is told as unusual, since the brief can't say yet that it serves a garrison, an estate or a burial ground.
- **A rule may wait** (the design's "waits for RP-n"): a check is written now and fails for a class only once the release that mends it is out; until then its hits are warnings under a count of their own, which may not rise. Test sr-9 fails if a wait outlives its release.
- **A fact not there yet is counted apart** ("no fact"), so a check that can't look never reads as a pass.
- **0.14.0: a place is built of what is common where it stands** (the owner, 2026-12-22, 10:43 AM: "I would honestly use whatever materials is most common in the area"): `MATERIALS`, one wall and one roof for each country and means. The pairings are the builder's: reed and straw where they grow, logs, boards and shingles in a forest, stone and slate near rock, mud brick where nothing else is at hand.
- **0.14.0: plain board shutters for the poor, small leaded panes for those with money, glass for the rich** (the owner, the same day: "absolutely plain shutters"): `GLAZING`, by class and means, not by a kind's name.
- **0.14.0: strong and holy places keep stone walls, a holy one takes the rich household's roof, and no fire that works all day burns under thatch** (shingles there). A room with such a fire has shutters whatever the means: it wants the air more than the light (the builder's).
- **0.14.0: dry country is thin.** One photograph of an earth roof and no measured plan stand behind it, so it is offered in the window and never read from a spot. Its ground is bare and pale (`DRY_GROUND`), not grass.
- **0.14.0: the country never changes a wall, a door, a window's place or a piece**: only words, covers, glazing and (dry) the ground.
- **0.19.0: C41 to C43, C49's beds and C53's hay and thatch fail for trades and the tavern too** (they warned until then). C48's floors "usual by default" cover them as well.
- **0.19.0: an inn in a hamlet or a village off a through road is offered as a tavern**, the kind that is usual there (module.md).
- **0.20.0: a poor lord keeps fewer servants**: two in a small manor, six in a medium one, eight in a large one (Angel's pick); the rich and comfortable are as before.
- 0.21.0: farms are built from `FARM_BUILDINGS` (farm.md), so the critic's C50 judges them; a farm building marked `extra` isn't held against the table, and a path that arrives at a trodden yard has arrived (C52). `keepsCows` says whether a farm has cows (its dairy: farm.md).

## How it works
- **The brief's five facts** (`surroundingsOf`, called by `normalBrief`): `country` (farmland, forest, stony, wet, dry), `settlement` (alone, village, smalltown, largetown, city; by kind when not said, `HOME`; a grand house is a town house), `road`, `household` (small, large; large when the place is), and on a farm `grows` (mixed, grain, stock, hay).
- **Tables:** `FITS` and `fitsOf` (where each kind is usual, why not, what would be; a castle's prison), `noticesOf` (the dialog's lines), `householdOf` (who sleeps there and the fewest beds; null for a garrison and a crypt), `FARM_BUILDINGS`. The tavern, shrine, chapel, burial ground and palace have their rows before they are built, so none can ship without saying where it belongs.
- **Class, cover, span.** `cls` (dwelling, trade, great, strong, holy, farmwork, under) stands on every entry of BUILDINGS, HIDDEN, WORKS, OUTBUILDINGS and the keep's lean-tos, on the built part, on a level that differs (a cellar is under) and on the place; `classOf` resolves a room's. `cover` (roofed, vaulted, open, solid) and `span` (6; 8 in a great lord's hall) stand on every ROOMS purpose, and a kind's own room entry may say otherwise (`entryFacts`). `stampFacts` writes them on a finished place before any ruin breaks it. Also: `best`, `hotWork`, `inWall` on rooms, `axis` (the middle line of a nave or a hall, to its altar or dais; an off-centre door doesn't bend it), `job` and `hay` on the kinds of piece, `bears` on a pillar that carries a vault, `sleeps: 2` on a double bed.
- **The checks** (`tools/critic/real-places.mjs`, one function each, run by the critic on kept, worn and tended places and crypts; a ruin is judged as the building it was): C41 spans and posts, C42 one span deep, C43 no hallway in a home or trade, C44 a fire's stack on every floor and roof, C45 solid walls, C46 glazing, C47 roof records, C48 the table and its defaults, C49 beds, C50 a farm's buildings, C51 a mill's spillway, C52 paths, C53 hay from fire and C53K the kitchen, C54 every room knows its facts (a fail from 0.12.0, in every state). None reads a kind's or a room's name. The facts still to come are named in rules.json (`facts`): a part's `roofRecords` ([{ box, form, cover, stacks }]), `wall` (squares thick), `is` (which of the farm table's buildings), a window's `glazing`, a piece of kind `spillway`.
- **What C42 leaves out:** the aisles of a room with full rows of posts (any class but dwelling and trade), a great house's hallway two wide at most on the outer side of its rooms, a strong part's full-length spine wall; two full ranges of a great house side by side are "no fact" until each has its roof record. Two parts sharing a wall for 3 squares are one shape unless both are great or strong. Each strip between inner walls is judged by the widest span of its own rooms.
- **C49's other half** (upper floors within the household's limit where the GM left them to the builder) is checked since 0.18.0, when the brief began to say who chose the floors. C41, C42, C43 and C49 fail for every dwelling since then.
- **The fight guard** (`tools/critic/fight-guard.mjs`, a suite of the gate; `--report`, `--baseline`). The sample: every kind, size and means, kept, layouts 1 and 2, one upper floor; crypts tended, with a tomb house and without. Every level. Ruins are not measured. A square is clear when its centre is in a room that isn't solid stone, not inside a piece that stops movement, and not difficult terrain; the ward or yard inside a curtain is a room, on the ground only. A line runs centre to centre and is broken by a wall, a door not standing open or the inside of a tall piece; where walls meet on both sides of a corner it touches, it is broken too. A tall piece is seen into, not past: one that holds either end of a line stops nothing (a token may stand under a wall shelf).
  - `clear` the middle room's clear squares (rooms 3 or more both ways; in a ward, pockets under 9 squares are left out); `loop` the share of levels with a way round (outside is one place; two doors between the same two rooms are one); `big` rooms of 64 clear squares or more; `wideDoors` the share of door openings two squares wide; `oneWay` the share of rooms of 36 squares of floor or more with one way in at most, stairs counted; a window seat or closet in the wall is no way in.
  - `seeAll` the share of rooms of 36 clear squares or more where one square sees every other; `longLine` the middle place's longest run of clear squares in the eight directions from a square beside a wall; `foothold` the share of ways in from outside with standard cover within 5 moves inside, off the doorway's own squares.
  - A number that worsens for any kind and size fails unless the change record has a line `- fight-guard: <the number's name>, why`.
- **`tools/review/geometry.mjs`** keeps 0.11.1's walls, openings and pieces' places and every room's floor area, for the releases that promise to move none or to make none smaller.
- **0.14.0, what it is built of:** `materialsOf({ country, means }, { cls, hotWork })` gives `{ walls, roof }`; `WALLS` holds the walls' words and `WALLS_ABOVE` the ones for an upper floor, where the stonework at a wall's foot is out of sight. `stampRoofs` (called by `stampFacts`) writes `materials` and `roofRecords` ([{ box, form, cover, stacks }], one a range, a workshop's lean-to its own) on each building of a site, or on the place when it is one building, whether or not a picture shows the roof; every roof a floor shows gets the same `cover`. A castle's and a keep's keep the roofs and the stone their own builders gave them. An earth roof is `flat`.
- **0.14.0, what is in a window:** `glazingOf(cls, means, room)` gives "shutters", "small" or "glass", written on every window opening as `glazing` (a slit is "slit", a window no room is behind follows the one beside it). A strong place's best rooms are its halls, chambers and the window seats off them.
- **0.14.0, the country from a spot:** `countryOfLand(land)` reads Survey Sheet's terrain grid: the commonest country, not the commonest terrain, so woods and old woods count together; water is left aside.
- **An old stored place** has none of these fields and is painted as it was: shingles, glass and the old wall words (0.14.0's rule for every new word).
- 0.15.0: the holy class waits no longer (C41, C42), and C44 (stacks), C51 (spillway) and C52 (paths) fail for every class. A roof's record carries its `stacks`; a keep's bake oven has a flue through its lean-to.

## How it works, 0.16.0
- A castle's ward roofs carry their stacks on the pictures from above (`roofs[].stacks`), as other places' have since 0.15.0; a keep's still show only its flues.
- `prisonOf(brief)`: cells in a large town or a city; a strong room by the guard elsewhere, with a pit under it at a great castle. The builder follows it at every size. `noticesOf` says which prison a castle gets and that a large town or a city gives cells; the default castle has none.

## How it works, 0.22.0
- `FITS` has rows for shrine, chapel and burial ground. A chapel in a village fits only when it serves something (`served`). `USUAL` names what to offer instead.
- A humble chapel has plain shutters everywhere; a humble temple keeps small panes in its nave, as released.
- `hutOf`: a poor shrine under a roof on posts is built of the country's own stuff, not as a stone holy house.

## Checks
- (sr-1) {unit} A brief that says nothing gets each fact's default by kind; one it says is kept; an unknown value falls back; only a farm grows anything.
- (sr-2) {unit} A place is the same whatever its five facts say, but for the brief it carries (a home is not: it is planned from them, ranges.md).
- (sr-3) {unit} Every kind has a cell for every settlement and stands by default where it is usual (a castle's default is a strong room, 0.16.0); every unusual cell says why.
- (sr-4) {unit} The dialog's lines, for each unusual case, and none where all is usual.
- (sr-5) {unit} The household and the farm table.
- (sr-6) {unit} No table lacks a class, cover, span or job.
- (sr-7) {unit} Every room of every built kind, in every state, knows its class, cover and span; the axis; the walls' own rooms.
- (sr-8) {unit} A double bed counts two for who is housed.
- (sr-9) {unit} No wait outlives its release.
- (sr-10) {unit} C41: spans and posts, seen to fail and to pass.
- (sr-11) {unit} C42: one span deep, seen to fail and to pass.
- (sr-12) {unit} C43: no hallway, seen to fail and to pass.
- (sr-13) {unit} C44: a fire's stack, seen to fail and to pass.
- (sr-14) {unit} C45 to C47: solid walls, glazing, roof records, seen to fail and to pass.
- (sr-15) {unit} C49 to C51: beds, farm buildings, spillway, seen to fail and to pass.
- (sr-16) {unit} C52: paths, seen to fail and to pass.
- (sr-17) {unit} C53: hay from fire, and the kitchen, seen to fail and to pass.
- (sr-18) {unit} The guard's lines: walls, corners, windows, tall pieces.
- (sr-19) {unit} The guard's rooms: clear squares, seen whole or not, a ward as a room.
- (sr-20) {unit} What is worse for each number, and what the change record owns to.
- (sr-21) {unit} The dialog's two choices reach the scene's brief, and an unusual pick is built as asked.
- (sr-22) {live} As Angel in PF2 Test, the real dialog: "Settlement" and "On a busy through road" stand in the form; the line shows for an inn in a village, goes when the road is ticked, changes with the kind, shows for a medium castle once a settlement is picked (since 0.12.1) and not for one in a city; Build builds the pick.
- (sr-23) {live} As Angel, "Fill the form from my words" sets the settlement and the road from the words and the line follows.
- (sr-24) {unit} Every country and means names walls and a roof the painter has words for and the photograph draws; strong and holy keep stone; no thatch over a working fire; every class says what is in its windows.
- (sr-25) {unit} The country is what most of the land is, the woods counted together, water aside; dry country never comes from a spot.
- (sr-26) {unit} Roof records: one a range on every part above ground, a lean-to its own, an earth roof flat, the roofs a floor shows say the same cover, a stack stands on its roof.
- (sr-27) {unit} A working fire has shutters; a splayed recess is no window seat; upper floors never speak of stonework at the walls' foot; dry country has its own ground in words and drawing.
- (sr-28) {unit} Years with nobody there show on roofs and windows in words; a watermill's race is said from its upper floors and stands in a frame that shows it.
- (sr-29) {unit} Overlapping lights in one room are weaker, one alone keeps its strength; the fight read counts each window once and none in a ruin.
- (sr-30) {live} One building on a Survey Sheet spot in wooded country and one in open country: each scene's brief has the land's own country, and its walls' words, roof and windows are that country's.

## Traps
- A chimney breast stands on the wall's outer face, beside its hearth: the stack over a fire is looked for over the breast too, not only over the hearth's own squares.
- The paving before a front door ends in grass on both sides: that is no path's end (C52 looks for a run's end, with path behind it and none before).
- **A release that worsens a number on purpose writes the new baseline after it is out** (`--baseline`, run on the released tree, never on the next build's): 0.20.0 didn't, so 0.20.1's gate failed on 15 numbers 0.20.0's record had already answered for.
- A number is tried by hand on one plain room before its baseline is written: "sees all" first fell with every wall shelf, because a square under one could never be seen.
- A test for a fix is run once on the code before the fix: two of this release's passed there and proved nothing.

## Open items
- C52 finds nothing in the sweep, though the architecture review saw paths that stop in the grass in two paintings: in the model every one of them reaches the map's edge or a door. RP-3 looks at the photographs.
- Every number in `householdOf` and the farm table but the threshing barn is the builder's own. 0.18.0 set the household's against the study's inventories: an ordinary yeoman's house had 4 to 5 beds and 8 to 10 was not unusual, beds shared by two; a small family's 4 to 5 people and a large one's 8 to 10 with their servants fit in those, so the numbers stay.
- 0.14.0: a dry yard keeps its flower bed and green shrubs, which bare ground wouldn't: for the release that lays yards again.
- 0.14.0: the walls are the same pale grey in every photograph; only the words say log, frame or fieldstone. A wall is a thin band seen from straight above, so a texture there would be a mark a painter guesses at.
- 0.14.0: reed, sod and a flat earth roof have no map maker's drawing behind them: photographs only.
