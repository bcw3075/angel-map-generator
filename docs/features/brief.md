---
feature: brief
files: [scripts/brief.mjs]
functions: []
dependsOn: [furnish, place]
since: 0.3.0
---
The shell from a brief: the GM picks what kind of building, its size, the owner's means, its condition and a layout number, and the module lays out the rooms, walls, doors and windows, then furnishes them.

## Decisions
- **Ask it to make things** (Rhea, 2026-12-08, 6:15 PM: "to really give it a real test run I'd like to be able to ask it to make things"): 0.3.0 is the shell from a brief, the next release in her order (design doc, "The shell from a brief" and "Build order").
- **Kinds first: house, smithy with the smith's home, shop with the shopkeeper's rooms** (Angel's, from the design's list): the three kinds whose rooms the furnishing engine already knows (smithy, living, bedroom, shop, store), plus a kitchen and a parlour for a large house. The design's tailor, apothecary, chapel and farmstead need their own furnishing lists first and come later; the inn after them.
- **The brief, in the dialog:** building (with the 0.2.0 fixed buildings kept at the foot of the list for comparison), size (small, medium, large), the owner's means (humble, comfortable, grand), condition (kept and lived in, worn but lived in, abandoned) and a layout number. Each choice keeps its last value on the GM's page. Ruined waits for the ruins kind (gaps and rubble); the notes box waits for Rhea's answer on how to ask in words (open items).
- **Rooms by purpose in strips** (design, "The shell from a brief"): the public room along the front (the approach, the bottom of the map), service and private rooms behind, a hallway between when more than three private rooms open off it (and in a large shop, whose back rooms open off a hallway rather than off the shop floor). In a smithy the rooms behind the workshop are the workshop's (its store, an apprentice's bed) and the rooms behind the home are the home's, so every back room shares a wall with its own front room.
- **Rooms sized for a battle map, not for the community's measured rooms** (Angel's, 2026-12-08): the first try used the design's measured sizes (bedroom 3x3 to 4x4, kitchen 5x5) and the furnishing failed in most rooms, because two fifths of each room stay clear for a fight and every piece keeps its clear floor. The ranges now start from the 0.2.0 buildings Rhea judged: bedroom 25 to 36 squares (at least 5 wide), main room 40 to 64, kitchen 25 to 40, store 16 to 30, shop floor 54 to 100, smithy 60 to 96. A room may come out up to 1.6 times its range, never under nine tenths of it.
- **Doors by privacy** (design rules): each public room has its own way in from outside (a shop's or smithy's a pair of leaves); service rooms open off public ones or the hallway; bedrooms and stores are dead ends with one inside door; nobody walks through a bedroom; the back door, for a building of three rooms or more, goes from the store or kitchen to the yard on the back or a side wall. A door stands a square from a corner where the wall is long enough, and no two doors open into the same square. Off a shop floor the door to the back keeps to the end away from the middle, where the counter and the shopkeeper's stool stand.
- **The fire's wall before the windows** (design rule 6): each room with a hearth or forge keeps the middle of an outside wall (the back or a side before the front) clear of windows and doors, and a room with a fire sits at an end of its strip so it has a side wall.
- **Windows last** (design rule 7): one square each, outside walls only, never at a room's end square (a corner or a wall junction), never touching a door; spread evenly; by class (none in a store, about 3 per 100 squares in a bedroom or kitchen with at least one, about 6 in a main room with at least two) and by means (humble fewer, grand more); a shop front gets two each side of its double door.
- **An abandoned building is dark and cold:** no lights, no candles, the fires cold, and the painter told "abandoned for years: dust, cobwebs, cold hearths and no lamps lit".
- **The same brief always gives the same building** (the design: "nothing random where it should make sense"): the layout number only breaks near-ties (the room sizes inside their ranges, mirroring left to right).

## How it works
- `shellFromBrief(brief)` returns a shell (rooms, walls, openings, no pieces) on a map with three squares of yard round the building (two before 0.5.1); `placeFromBrief(brief)` furnishes it (furnish.mjs), when abandoned takes the lights and the fires' glow away, and since 0.5.1 dresses the yard (yard.md). `normalBrief` fills and checks a brief; `briefProblems(place)` checks the brief's own rules (room shapes, dead ends, the back door, two doors into one square), on top of place.mjs `problems`.
- The data: `ROOMS` (each purpose's zone, area range, narrowest side, longest shape, floor, window rate, fire width, dead end), `BUILDINGS` (each kind's rooms per size, front strip and back strip, grouped per front room or one run; which rooms have a double front door), `SIZES`, `MEANS`, `CONDITIONS`.
- Layout, in order: the room list (areas inside each range by the means and the layout number; mirroring; fire rooms to the strip ends; a grand front set with its main room in the middle); the footprint (every width up to 26 squares and every strip depth near the areas, scored by how close each room comes to its area, refusing rooms of the wrong size or shape); the rooms placed; `wallsOf` turns the rooms' edges into runs (an edge between two rooms is an inside wall, an edge with nothing beyond an outside wall); the fires' wall stretches reserved; front doors; inside doors room by room, each off the best room already reached that its zone allows; a door between two public rooms side by side (the smithy and the smith's home); the back door; windows. Paths in the yard run from each outside door to the map's edge.
- The furnishing engine renames piece ids by room where two rooms would share one (two bedrooms' beds, a kitchen's and a parlour's hearth).
- The API: `fromBrief`, `shellFromBrief`, `briefProblems` and `kinds`; `build(api.fromBrief({ kind, size, means, condition, seed }))` builds one.
- 0.5.2: `placeFromBrief(brief, { land })` passes Survey Sheet's read of the land at the spot to the yard (yard.md, spot.md); with none the place is as before.

## How it works, 0.4.0
- `normalBrief` adds `upper` (0 to 2) and `cellar` (true only for true, "true" or "on"); `shellFromBrief` names the floors ("with a cellar and an upper floor") and calls floors.mjs `addFloors` with the hearth walls it reserved, from its own stream of numbers so the ground floor is the same with or without floors; `placeFromBrief` carries the chimneys up after furnishing; `briefProblems` runs per floor, the back-door rule on the ground floor only, and a cellar's shape is free (it follows the room above).
- **No fresh food in an abandoned place** (0.4.2; seen on 0.3.0's abandoned shop, whose prompt asked for "a barrel of apples" and "open sacks of grain and beans for sale"): `placeFromBrief`'s abandoned branch runs every piece's label and surface through `spoiled`: rotted roots and fruit, mouldy grain and flour, spoiled salt fish and meat, soured ale, a crust gone green, a mould-black rind, rat-gnawed sacks, nothing for sale. Pieces and kinds stay the same. Nor is it "well-kept": the comfortable means' word is dropped from an abandoned building's name and the painter's words (seen live on test build 1's large shop).

## How it works, 0.7.0
`kind: "crypt"` goes to the crypt engine (crypt.md); its sizes are said in words (`rooms`), not room strips. Conditions say which kinds they fit (`for`): crumbling and fallen (`ruin`) for a building, tended and defiled for a crypt, kept, worn and abandoned for either; `normalBrief` maps a building's to a crypt's (kept to tended, worn to abandoned) and back, fills `entrance` (default a tomb house), and gives a ruin no upper floors. `placeFromBrief` dresses the yard, then sets `lived` and wrecks a ruin (ruin.md). A ruin is named "crumbling ruin of a ..." or "fallen ruin of a ...". The checks treat a doorway that was a door (a ruin's gap) as one, and a floor reached by its own steps (`entry: "stairs"`) as entered there, not by a front door.

## How it works, 0.7.1
- A `stairway` room kind (a crypt's steps and their landing; long, like the passage).

## How it works, 0.8.0
A **farm** (`BUILDINGS.farm`, `site: true`) is several buildings on one map (site.md): `shellFromBrief` hands it to `siteShell`, each building furnished on its own; `siteNames` names it by size, means and its buildings ("Medium prosperous farm: farmhouse, barn and tool shed (layout 1)"); the brief's floors are the farmhouse's. `placeFromBrief` dresses a site's yard with `dressSite` instead of `dressYard`; `briefProblems` runs per building. br-1 checks a site a frame at a time (each frame 30 squares at most, each frame's prompt and the ground's under 8,000 characters), since a site is painted a building at a time; fl-1 leaves sites to si-1.

## Checks
- (br-1) {unit} Every kind, size and means with layout numbers 1 to 8 (216 buildings): no problems from place.mjs, the furnishing or the brief's rules; unique piece ids; every light on its fixture; every room's anchor (hearth, forge, bed, counter, shelves) in it; the paint prompt within the bridge's 8,000 characters; the map at most 30 squares a side. (The record runs 60 numbers a kind, 1,620 buildings, once a release.)
- (br-2) {unit} The same brief gives the same building, and its name says the size once; another number gives another; an unknown brief value falls back to the first choice.
- (br-3) {unit} Every public room has its own way in; bedrooms and stores are dead ends with one inside door, never reached through a bedroom; a shop's and a smithy's front door is two leaves; no window at a room's corner square or touching a door.
- (br-4) {unit} The checks catch a bedroom walked through and a missing back door; `wallsOf` gives one inside run for a shared edge and the outline as outside wall.
- (br-5) {unit} An abandoned building has no lights, no candles and no glowing fires, passes every check, and the prompt says abandoned.
- (br-6) {unit} Two bedrooms each have their own bed and bedside table.
- (br-7) {live} As Angel, the left-bar button's dialog builds a medium humble house, a small smithy and a large shop from their briefs in PF2 Test: each scene's walls, doors and windows sit on the photograph's walls (drawn over the picture), and the painting comes back and is checked.
- (br-8) {live} {player} As Test Player in one of those buildings, with real drags: the token walks in by the front door, reaches every room, stops at walls and windows, and goes out by the back door.
- (br-9) {live} Rhea's look at the first buildings from a brief: each reads as a real house, smithy or shop of its means.
- (br-10) {unit} An abandoned house, smithy and shop (large, grand, three layouts, a cellar and an upper floor) have no fresh food words in any label, surface or prompt, keep the same pieces as the kept building, and words with no food (the wine cellar, a grindstone) are untouched; an abandoned comfortable shop isn't called well-kept.

## Traps
- A room's clear floor and room to fight need room: sizes from small hand-drawn maps leave no room for the pieces (see Decisions).
- The bridge cuts a prompt at 8,000 characters: a large building's piece list goes in the short form (place.mjs `paintPrompt`).

## Open items
- How Rhea wants to ask in words (a box Claude reads into the brief through the bridge, or the form only): asked 2026-12-08 on a decision card; the notes box is built once she answers.
- The design's L-shaped footprint with a lean-to for humble places, and the tailor, apothecary, chapel and farmstead kinds, are not built yet.
- A building wider than 22 squares paints softer at 1K: the dialog says so; whether 2K is enough for the widest (28 squares) is unverified.
