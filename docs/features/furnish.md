---
feature: furnish
files: [scripts/furnish.mjs]
functions: []
dependsOn: [place]
since: 0.2.0
---
The furnishing engine: fills a building's rooms with pieces by each room's purpose, so a place no longer needs every piece placed by hand. Three fixed shells (a smithy with the smith's home, a village house, a village shop) are its test buildings.

## Decisions
- **Furniture first, on three fixed buildings** (Rhea, 2026-12-06, 11:42 AM, card "Furniture first", after the full review): placement is built before buildings-from-a-brief, on a smithy, a house and a shop, for her look verdict on all three.
- **Realism above all** (Rhea, 2026-12-06, 11:43 AM): each room's list (`PURPOSES`) holds only what that room in a village would have: the forge with bellows, anvil on its stump, quench trough, coal, bench and tool rack; the house's hearth with woodbox, rug, table and chairs, shelves and sideboard; the shop's counter turned towards the front door with the shopkeeper's stool and shelves behind it, two display tables, and goods in barrels and sacks; a bed with its bedside table, a chest at its foot, a wardrobe, a washstand and wall pegs; a storeroom of shelves, crates and sacks.
- **Placement that makes sense** (her look note, 10:07 AM, and the design doc's "Furnishing: placement that makes sense"): every piece keeps its clear floor (shared clear floor is fine), nothing stands in a door's squares, nothing tall against a window, and a token one square wide must still reach every door and every piece's working side. A layout that breaks one is never chosen: the engine tries the next best spot.
- **No dead space** (10:09 AM: "Gemini tried to use up some extra dead space, and for the most part did a good job"): the fourth pass fills bare corners and bare wall stretches from the room's own list of fillers.
- **Rooms filled for their size** (Rhea, 2026-12-06, 4:09 PM: "some rooms look a little sparse for their size"): a big room also gets a few more pieces once its walls are dressed, mostly free-standing on its open floor and a few against a wall left free (`middle`, each with the smallest room area it needs, `minArea`), placed after the walls are dressed, as the community maps do (walls first, then a few pieces in the middle, lanes kept): the smithy a slack tub and a bucket of tongs by the anvil (not in the smith's group, so they keep off his working floor), a vise bench, bars on trestles, a swage block on a stump, a cart wheel; the house a fireside chair, a food work table, a butter churn, a spinning wheel, a boot bench by the door; the bedroom a rag rug on the bed's getting-in side and a small table with one chair; the shop a third display table, a crate of onions and turnips, a broom barrel, open grain sacks, a customer bench. An open-floor piece that doesn't fit is left out without a note. A bare wall stretch of three squares now gets a filler (was four).
- **Room to fight** (two fifths of a room's squares fully clear, a third in a store room: Rhea, 2026-12-06, 4:19 PM, card "Two-fifths clear", after "some rooms look a little sparse for their size"; the review had said half): past the anchor, a piece that would break it is left out and said (`furnished.skipped`), and every square a piece spoils counts against its spot, so pieces sit square to the grid where they can.
- **The layout number sways near-equal choices only** (Angel's): the same shell and number always give the same rooms; another number may move pieces between spots that score about the same, never past a real wish or a rule.
- Lights follow Pathfinder's sizes (Rhea, 11:44 AM): the forge and the hearth as torches at their mouths (20/40 ft), a candle (dim 10 ft) on each table, counter and bedside table the list asks for.

## How it works
- `furnish(shell, { seed })` returns a copy of the place with `pieces` and `lights` filled and `furnished: { seed, missed, skipped }`. Pieces the shell already holds with `keep: true` stay (the smithy's woodpile).
- Six passes, room by room inside each pass so every room's anchor goes first: 1 the anchor (forge, hearth, bed, counter, storeroom shelves), 2 the use groups, 3 storage along the walls left, 4 dead space, 4b a big room's open-floor pieces (`middle`), 5 fixtures and lights. The share of a room kept clear is `clearShare` in catalog.mjs, used by both this engine and place.mjs's check. A table with one chair (`chairs: 1`) puts it on its used side; `desk` is a table used from the front only, so a filler may stand beside it.
- A step names where it may go (`at`: a wall, a corner, free floor, hung on a wall, or in front of, behind or at the foot of another piece) and what it wants (`want`: an outside wall, under or away from a window, near or far from a piece or a door, centred on its wall, at the mouth of a fire, beside a bed's head, behind the counter, facing the front door, towards the room's middle). `candidates` lists every spot a quarter square apart; `score` adds the wishes; `place1` takes the best spot that `illegal` allows, whose companions (chairs round a table, the anvil on its stump) fit too, that leaves the room `reachable`, and whose chimney fits outside the wall behind it.
- `reachable` works on half squares: a token stands where a 2 x 2 block of half squares is free of standing pieces; from every door's square it floods the room and must touch every door and every standing piece's clear floor.
- `furnishProblems` = what the engine couldn't place plus place.mjs `problems` (which runs the placement rules and the dead-space check).
- `smithyShell(testSmithy())` is the 0.1.1 smithy's walls, doors and windows with only the woodpile kept; `houseShell()` (20 x 16: the main room with the hearth, a bedroom, a pantry, front and back doors) and `shopShell()` (20 x 16: the shop floor at the front behind a double front door, a storeroom with the back door, the shopkeeper's bedroom).
- The module's Build dialog offers the three furnished buildings, the 0.1.1 hand-placed smithy, and a layout number; the API has `furnish`, `furnishProblems`, `shells` and `buildings`.

## Checks
- (fu-1) {unit} Each of the three shells furnished with layout numbers 1 to 12: no problems, nothing missed or left out, every room crossable to every door and piece, every room's whole list there, every light on its fixture, unique ids, every kind in the catalogue; the same number gives the same layout.
- (fu-2) {unit} Pieces sit where their room keeps them, over six layout numbers: the forge has its chimney, the anvil is a step from the forge, the bellows at the forge; the shop counter faces the front door with shelves behind it; the bedside table is beside the bed.
- (fu-3) {live} Rhea's look verdict on the three painted buildings: each looks like a real smithy, house and shop, and the painting adds nothing major (the look check).

## Traps
- A wall piece's along-the-wall position starts a tenth of a square off the side wall: at 0 the bulging shapes (sacks) poke into the wall's thickness in the photograph.
- A `want` naming another piece only counts when that piece is already placed: list a piece after the one it wants to be near (a middle piece may also be left out, so its neighbour's wish is then ignored).
- `hits` with no margin counts touching as overlapping by a hair's tolerance: room-to-fight counts must use the same 1 x 1 squares as place.mjs, or the engine passes layouts the check refuses.

## Open items
- Two rooms of one purpose (two bedrooms) would repeat piece ids (`bed`, `counter`): ids must take the room's id before buildings from a brief (review of 2026-12-06, finding 8).
- Several floors, stairs and buildings from a brief come after Rhea's verdict (the plan's Next).
