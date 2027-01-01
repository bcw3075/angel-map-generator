---
feature: place
files: [scripts/place.mjs, scripts/catalog.mjs]
functions: []
dependsOn: []
since: 0.1.0
---
The place model: a built place as plain data, and everything derived from it (wall pieces, Foundry walls and lights, the paint prompt).

## Decisions
- **Foundry draws the doors** (0.3.1, Rhea's card "Foundry draws the doors", 2026-12-08, after try 1: with clear dark leaves in the photograph and a direct line in the prompt, Google still painted the small smithy's pair outside the wall and the house's doors as gaps or plain wall). The painting shows only an empty doorway with a stone threshold; each door wall carries Foundry's own swing door picture (`DOOR_TEXTURE`, a core file, nothing shipped), drawn exactly on the wall line and swinging open when clicked in play. A pair's leaves hinge on their outer jambs, so they meet in the middle. The prompt calls every opening a doorway and says the game draws the door, so paint none.
- **The model is the truth** (Rhea, 2026-12-06, 12:12 AM, on sample G): walls, doors, windows, lights, stairs and cover come from the model, never from the painting.
- **Rules from the Dungeon Alchemist study** (design doc): windows one square, outside walls only, mirrored; a wider front door; lamps a third of a square off the wall; hearths with their chimney outside; every room reachable from a front door, checked before anything is written.
- **Realism above all** (Rhea, 2026-12-06, 11:43 AM: "things should be there that make sense for that setting"): every piece of the test building is there because a village smithy and its smith's home would have it, and the painter's small things are named per surface (smith's tools on the workbench, crockery on the sideboard).
- **The honest model** (0.1.1, the Fable review): doors are one square each (a wide door is a pair of leaves, `pair`), every light names its fixture piece, light sizes are Pathfinder's (Rhea, 11:44 AM: candle dim 10 ft, torch 20/40, lantern 30/60; the forge and hearth as torches), and the pieces keep their clear floor and leave no dead space (her look note, 10:07 and 10:09 AM).
- **General enough for later kinds** (Rhea, 2026-12-06: ruins, dungeons from natural to worked, castles): walls are runs between any two points, rooms are areas, nothing in the writer is building-only.
- **Fable review 1 (0.8.0):** the prompt says when every window is an arrow slit, an upper floor's walls are unbroken, and a tower's roof is an open walled platform; dead space skips an open fighting roof, a room already as full as its fighting floor allows (clear squares under the share plus four, since a filler can straddle four), and a corner inside another piece's clear floor. New kinds in the catalogue: shaft, trapdoor, axle, privy, grave, bell post, sluice, footbridge.
- **Fable review 2 (0.8.0):** new kinds coop (a hen coop) and sty (a pigsty).
- **Fable review 3 (0.8.0):** new kind sails (a windmill's sails edge-on, flat on the ground plan).
- **0.8.2 (0.8.0 live: a second anvil in a small smithy, a second chimney stack by a large shop's shop floor):** the prompt counts the big single pieces Google is apt to paint twice (`ONE_OF`: forge, anvil, fireplace, altar, font, well, millstones, water wheel, grindstone) when a floor has one, and the Chimneys line forbids a stack against any other stretch of outside wall.
- **0.8.2: a flight's place stays bare in the floor's painting** (Fable review 10: the floor is painted without its stairs, so Google filled the bare squares: a barrel on the smithy's stair foot, a pan stand on the house's). `forPainter` keeps each flight's rectangle as `later`, and the prompt names it with the square at each end of its long side (`stairClear`) as plain bare floor with nothing on it.

- **0.8.3: a hung thing is said to hang flat** (Fable review 15, R83-15-5: an apron and a dress, and smocks with hats, painted lying loose on the floor): `roomInventory` adds "hung flat against the wall" (in the full prompt; a big building's short one has no room for it) to pegs whose label doesn't already say it hangs.
- **0.8.3: an open archway is an open gap from above** (Fable review 15, R83-15-4, and again on test build 4, R83-16-2: a grey stone band painted across the landing's open archway, which reads as a wall): the archway words add that from above the floor runs straight through it with no stone, sill or beam drawn across it. The count did not report the band (its added list held only small tables), so the fix is in the prompt.
- **0.8.3: no stair words in the floor's prompt** (Fable review 17, R83-17-1 and 5: crates painted to the cellar stairwell's head, a second hole beside the top flight; tried on test build 7, R83-18-1): a line saying each flight is one hole or staircase with its end squares bare made Google paint both ground-floor flights in new shapes (the cellar hole turned across, the flight up turned in an L), which the stair close-ups could not mend (spill 25 and 20 against 12; 8 on test builds 5 and 6 without it). Taken out: the flights are left to the close-ups, and a piece on a stair end to the count (ck-12). (Test build 8, without the words, still painted the flight up as an L: the shapes are Google's variance, and the words mended neither fault.)
- **0.8.4 (V82-1):** the kept-clear words round a flight cover its own squares and only the end walked onto on that floor (`stairClear(p, floor)`, `stairEnd`), only in the flight's own room and only where the model has nothing there: a square at both ends whatever stood there ordered one spot bare and furnished at once (80 of 216 buildings with stairs). `forPainter` keeps each flight's `face` for it.

- **0.9.0, castles:** two wall kinds: `curtain` (the curtain's faces, thick and tall) and `edge` (a walk's or landing's open drop: stops movement only); a solid room (the curtain's stone) is exempt from reach and dead space; a wall stair's foot in the open ward opens onto no room. The prompt says a castle's slits and windows apart, its cut stone, identical room lines once, its upper floors as the keep's storey or the wall walk, and a castle's ward pieces by where they stand.
- **0.9.0: a rack, a stand or a chest says its wall** (Fable review 22, C3-6: the armoury's spear rack painted free-standing, its armour stand a square and a half off its place, its bolt chest on the far wall): in the full prompt `roomInventory` adds "against the left / right / top / bottom wall" to a rack, statue or chest whose back is within 0.35 of a wall of its room (the wall its `face` turns from first).
- **Castles part 2, slice C** (castle.md): opening kind `portcullis` (passable when open, in `PASSABLE` and `WAY`); `foundryWalls` writes it as a door that stops movement and lets sight, light and sound through, locked when barred, open when raised, with no animation picture; a door with `open` is written open; the prompt lists the portcullises ("Portcullises (n)") with each one's state; a castle work's frame is told it is the tower's or the gatehouse's storey or roof, never the keep's. catalog.mjs kinds `grate` (flat, walked on), `winch`, `cauldron` (round).
- **0.9.2: the words say how the place is lived in** (the owner, 2026-12-21; lived.md): each room's line ends with its signs of use or neglect, and one standing sentence replaces the two lines on what may lie on top of the pieces. The list of a room's pieces is now said to be the whole list "of pieces", and bare floor is bare "but for wear and stains", so no line contradicts the signs.
- **0.15.0: a hall's pillars are said once, by their rows** ("a stone pillar holding up the roof, six of them in two rows of three", then each place), and that hall's pews the same way, so a painting can be counted against the model. A crypt's pillars keep their words.
- **0.15.0: a chimney seen from above says which roof it stands out of**, in the one line that counts the chimneys; the roof's own line doesn't say it again (told twice, a second stack was painted).
- **0.18.0: a stack inside the building** (`between`) is left out of its room's list and said in the Chimneys line ("in the wall between the kitchen and the main room").
- **0.19.0: the strip behind a shop's counter counts as in use** by the bare-wall rule: the shopkeeper stands there, and nothing should fill it.
- **0.20.0: a covered walk's posts stand on its open edge, where four squares meet**, and the prompt says the open side once, with the posts counted; the door and floor checks leave them out.
- **0.20.0: a prompt past 8,000 characters is said in fewer words before anything is dropped** (`tightly`, `TIGHT_WORDS`): places without their percent signs, candles counted, then the longest labels by their short twins, one after another and only as many as must. Inns and manors only: a castle that long is painted building by building.
- 0.21.0: every open side is said once with its posts (`walkWords`), a covered walk's, a hay barn's or a cart shed's; the yard of a farm is the farmyard, not the inn's yard.

## How it works
- Units are grid squares (5 ft), the map's top-left at (0, 0). A place: `schema`, `id`, `name`, `kind`, `cols`, `rows`, `yard`, `floors`. A floor: `rooms` (`x, y, w, h`, `purpose`, `floor`), `walls` (`a`, `b`, `kind` outer or inner), `openings` (door or window, `a`, `b`, `front`), `pieces` (`id`, `kind` from the catalogue, `label`, `x, y, w, h`, `z` in feet, `face` the side used, `group` pieces that work together, `on` the piece it sits on, `part` named with another, `surface` the small things the painter may lay on it, `plural`), `lights` (`x, y`, `bright`, `dim` in feet, `color`, `fixture` its piece's id). Schema 2 since 0.1.1.
- `catalog.mjs` `KINDS`: each kind of piece (what it does in a fight since 0.6.0: fight.md): tall or low, its use (`front`, `long`, `all`) and the clear floor it needs, flat (rugs), hung (pegs), on (sits on a piece), outside, and its shape for the photographer.
- `segments` cuts every wall run at its openings into wall, door and window pieces; `foundryWalls` turns those into wall data, flagged in the scope it is given with the floor (`gen`) and the piece's kind (`part`) (a window blocks movement and sound, not sight; since 0.5.0 it stops light too, clock.md; a door is a shut door); `foundryLights` the lights (fires animated as torches; each flagged `light` with its index in the floor's list since 0.5.0, for the clock).
- `problems` lists what is wrong in words: an opening off every wall, a window on an inside wall, no front door, a room nobody can reach from outside (a walk over the squares that crosses only doors), a door that isn't one square, a light with no fixture, and `placementProblems`: a piece across a wall (an outside piece may reach a quarter square in, a chimney), a piece in another's clear floor (`useZones`; shared clear floor is fine, pieces of one `group` or `part` may stand in each other's), anything in a door's two squares, anything tall against a window, a room with fewer than half its squares clear (a third for store rooms), and `deadSpace`: a room corner with nothing within a square and a half (a door there counts) and more than 3 squares of wall with no door, window or piece within a square.
- `paintPrompt(place, floor, { bare })` writes the image model's words (design doc, "The paint prompt"): the kind and condition; the doorways by wall, a pair as one doorway two squares wide, and that the game draws every door so none is painted; the windows by room and wall; every piece, room by room, each once with the centre of where the render shows it in percent of the whole picture (`roomInventory`, by the floor's pad: words like "free-standing in the middle of the room" made Google paint a second anvil there beside the render's own, 0.1.1 live), chairs with their table, things on a piece with it; the outside pieces; that every wall keeps the render's thickness with no footing or ledge (0.2.0: Google had painted walls about three times too thick); that bare floor and grass stay bare and the only shadows are small ones under listed pieces; the surfaces where small fitting things may lie and the wear allowed; light from straight above with fires that throw no wide glow; and no outlines said as what to do. `bare` names spots as bare floor (no longer used by the repaint). `roomInventory(floor, pad)` gives its room lines; `fixPrompt(place, floor, { spots })` is the repaint's edit prompt (check.md). Under 8,000 characters (the bridge's cut). Since 0.5.1 the Outside line lists the yard's pieces (ids `yard-...`) with where the render shows them, several of one label as one entry, and says the season (`place.yard.season`, yard.md).
- `aspectOf` picks the image model's ratio nearest the map's; `padTo` pads the picture to it (`{ aspect, cols, rows, ox, oy }` in squares) and the painting is cropped back after (check.mjs `loadCropped`).

- 0.3.0: `deadSpace` skips a hallway (a room for walking), and counts a wall square in another piece's clear floor as in use (no filler could take it). `paintPrompt` gives a large building's piece list in the short form, "(34%, 56%)", with one line saying what it means, when the long form would pass `PROMPT_MAX - 200` (the bridge cuts at 8,000 characters); a building that fits keeps the long form word for word.
- 0.4.1: `forPainter(floor)` is the floor without its stair pieces, for the painter's photograph, prompt and look (stairs.md).
- 0.5.2: the prompt's outside line says the yard's ground (`yard.groundWords`, from the land on a spot, else grass), and on ground that isn't grass the season's words speak of growth, not grass.
- **Chimneys in the paint prompt (0.6.1):** a chimney against an outside wall is said with its place (percent across and down, like the yard's pieces), and a line of its own counts them: "Chimneys: exactly one, where the render shows it; no other chimney or stone stack anywhere" ("none" when a floor has none; a cellar's prompt says nothing of chimneys). Said only by its wall, Google painted a second stack on a house's side wall in 0.5.1 and 0.5.2, kept through the repaint; Rhea didn't like it (2026-12-11, 10:47 PM).

- 0.17.0: every kind also says what hurts (`hazard`) and what it is good for (`handy`); `burns` and `opensDown`, whether a piece's state makes it so, live beside `KINDS` (fight.md).
- 0.21.2: `forPainter` keeps a spiral and a fall of rubble (`isFall`) in the floor's own picture; `hasCloseUp(flight)` says which flights get a stairs' close-up.

## How it works, 0.4.0
- `problems(place, floor)` enters the ground floor from outside and needs a front door there; a cellar or upper floor is entered from its stair squares (and has no stairs to it is a problem), and each flight of `place.stairs` must have its piece on this floor on the same squares with its use side in a room. Walk pieces (stairs) count as no obstacle in the room-to-fight count.
- The paint prompt says which floor it is ("the upper floor of ..., seen from above with the roof taken off", "the cellar of ..."), what lies outside (the yard far below and the roofs just under the floor; solid dark earth), how stairs and a stairwell look, no windows when there are none, and in the short form says the commonest floor once; surfaces are listed once each.

## How it works, 0.7.0
Two new kinds of opening: `gap` (an empty doorway, a crypt's stone archway `arch`, a ruin's breach `broken`; a ruin's old doorway keeps `was: "door"`) and `stub` (a wall fallen to a low stub). `PASSABLE` (door, gap, stub) don't block the reachability walk; `WAY` (door, gap) count as doorways for placement. `foundryWalls` writes no wall for a gap and a no-block wall with Visioner's standard cover for a stub. A `sparse` floor skips the dead-space check. The paint prompt learns rock outside (a crypt), ruin wording (no roof, breaches, low walls, empty window holes, weeds), archways, no-doors floors and the crypt states' floors. New catalog kinds: rubble, sarcophagus, niches, altar, statue, pillar, urn, bones, brazier, pew, ossuary, ritual circle; a tomb keeps a third of its floor clear.

## How it works, 0.7.1
- The short prompt (review MG-22): a label said several times in one room is said once with all its places; a long label (with a comma) used in three rooms or more is said by its first words in the rooms and whole once, in an "Each ..." line after them; more than three archways are said by count only. `fixPrompt`'s outside word comes from `floor.outside` (MG-23).
- `roomInventory`: a room with nothing listed whose purpose is "stairway" (a crypt's) is said as bare floor whose steps are added later, ending at its own walls with solid rock beyond (crypt.md, 0.7.1).

## How it works, 0.8.0
**Wall heights** (0.8.0, MG-24): `wallHeight(floor, s)` is the one home of a wall's height (render.mjs draws it, `foundryWalls` writes it): full height in a kept building; in a ruin a share of it fixed by the wall's own ends on the map (a framed view adds its `at` back, frame.md). A ruin's standing wall under `LOW_WALL_FT` (5 ft) is written as a low wall: it stops movement, doesn't block sight, light or sound, and gives standard cover through Visioner (ruin.md).

A **parapet** (a tower's roof, floors.md) is 3.5 ft in `WALL_H`, so `foundryWalls` writes it as a low wall too: the low-wall rule is by height now, not only in a ruin. `paintPrompt`'s short form, for a floor whose list of doorways or windows runs past six, says "each exactly where the render shows" instead of listing each (a large manor's floors went past 8,000 characters).

## How it works, 0.8.1
- **Clear floor across walls.** An indoor piece's clear floor ends at its room's walls, and an outside piece (a chimney stack) stands in a room's clear floor only where it reaches past the wall's thickness (0.25) into that room; a stack out in the yard counts whole. The furnishing's own `illegal` counts stacks the same way (furnish.md, 0.8.1), so a table may stand against the inside of a wall a stack climbs.

## How it works, 0.9.2
- `paintPrompt` tries the long words, then the short ones, then the short ones without the list of what lies on which piece (nor the words on an open stairwell where the floor has none). In the last two the room up to `SIGN_ROOM` characters is filled with the rooms' clauses, biggest rooms first (lived.md).
- An upper floor's line on the lower roofs in its picture names each one's form (`roofWords`, frame.md).
- The longest prompt of a sweep of 2,132 is 7,987 characters (7,799 before), against the bridge's 8,000; 231 are short (202 before). Seeds 2 to 8 of the medium and large briefs (11,091 more prompts) stay under it too; the longest is always a great defiled crypt's.

## How it works, 0.10.0
- A keep's walls are worded by `keepWallWords`; `forPainter` leaves out a pit's hatch and rope, which are in the vault overhead (`pitHatch`); a window through a thick wall counts once. "Shingled" is said only of shingles (keep.md, kp-45).

## How it works, 0.11.0
- A great tower: its wall is told as ten feet thick; doorways, slits and window seats are said once together when the words run long; solid stone is never the floor most rooms have (a castle still counts it, so its words, and the key its stored paintings are found by, stay); at the very last a keep drops its second sentence on chimneys and shortens the one on low walls. A piece in a `niche` (the well in the spine wall) fills it and blocks nobody.

## How it works, 0.11.1
- 0.11.1: `problems(place, floor, { quality: false })` leaves out the bare-wall line: a bare stretch of wall is a matter of quality the tests are told of, never a fault that stops a build. Everything else it finds still does.
- 0.11.1: `groundAt(place, floor, x, y)` says what lies outside the rooms at a square: solid rock round a crypt, packed earth round a cellar, the yard far below an upper floor, a court's beaten earth or cobbles, else the yard's own ground (MG-6). The repaint's words and the check's both use it.
- 0.11.1: a list of windows with nothing to name one by one says "each exactly where the render shows a window" instead of ending on an empty list; words still too long for the bridge after every other cut stop naming doorways and windows one by one.

## How it works, 0.12.0
- catalog.mjs: every kind has a `job` (work, rest, store, none), hay its `hay` (surroundings.md). Read by the critic only.

## How it works, 0.14.0
- **The window words come from each window's `glazing`** (`PANES`; `PANES_SHORT` where a keep's prompt is long; `PANES_OLD` for a place left for years): one sentence for each kind the floor has. A ruin's are holes, a place stored before says glass, as it was painted.
- **The wall words come from each part's `materials`** (its `walls`): one sentence when a site is all of one, else each stone or timber part named; an upper floor says only the frame. The words against a painted footing say the stonework is no wider than the wall.
- **What the roofs are covered with is said once** when all are alike (`coverSaid`, roofsheet.mjs `COVER`), and not again on each roof. A country's or a settlement's name is never in a prompt, only the material.
- `agedRoofs(place)`: a dwelling left for years has old roof and window words. `raceBelow(place, floor)`: a watermill's race as seen from an upper floor.
- **`lightStrength(floor)`**: Foundry adds the colours of lights that overlap, and two braziers a few squares apart bleached a pale crypt floor. Lights whose bright parts overlap in one room share the strength of one, by how far they overlap; one alone keeps its own.

## How it works, 0.16.0
- Words still past 8,000 characters after every other cut lose what they say a second time (`SAID_TWICE`): a small abandoned castle's whole ground floor in one picture.
- Strong parts (strong.md): `ringSaid(floor)` is the floor as its words speak of it, without the ring's bare squares, each opening through the ring said once where it meets its room; `ringWords` says the wall's thickness in feet, that it is solid stone right through, and where its flues show. The `short` inventory's `solid` option is gone: a wall top is no floor and says only its label.
- `problems`: a `post` takes no square of the room to fight or of a piece's clear floor; a chimney may stand in a ring; a `splay` gap counts as a window (a low piece may stand before it); a lock-up's walls may be bare.
- **0.21.1**: `placeProblems` and `paintPrompt` hand a place in the open to camp.mjs.
- **0.21.2**: in a ruin a thing of the outdoors may lie in a room when it grew there or an event put it there (`grown`, `cause`). `paintPrompt` hands an old road post to `postPrompt`.

## How it works, 0.22.0
- `place.ground`: a level with no rooms and no front door is no fault. Its painter's words are holy.mjs `groundPrompt`.

## Checks
- (bc-13) {unit} Every floor's words fit what the bridge takes, and none leaves a list empty.
- (bc-16) {unit} A hand-made floor with no list of lights passes the checks and is written.
- (bc-2) {unit} A bare wall is still told to the tests, as quality.
- (pl-13) {unit} The medium comfortable house's upper-floor prompt says its landing archway is an open gap from above, with no stone, sill or beam drawn across it.
- (pl-12) {unit} The medium comfortable house's top-floor prompt says its maid's pegs hang flat against the wall, and no line says it twice.
- (pl-10) {unit} The paint prompt counts each floor's chimneys, says where each stands and forbids any other; a floor with none says none; a cellar names none.
- (pl-11) {live} A house with one hearth painted from the button in PF2 Test shows one chimney, where the model has it.
- (pl-9) {unit} The prompts of a cellar, an upper and a top floor say what lies outside, how the stairs look and no porch or path at their doorways (fl-2 runs them); a long upper floor's prompt fits the bridge's limit (fl-1).
- (pl-1) {unit} The test building (0.1.1: no placement problems either) has no problems; a sealed room, a window on an inside wall and a missing front door are each reported.
- (pl-2) {unit} Segments cover every wall run end to end with no overlap; the test building gives 5 door leaves and 11 windows.
- (pl-3) {unit} Foundry walls: windows don't block sight (they block light, cl-1), doors are shut doors with Foundry's swing door picture (a pair's two leaves start at the doorway's two outer ends), coordinates are whole pixels inside the scene.
- (pl-4) {unit} The paint prompt names every piece room by room with where it stands, counts like pieces, gives the doorways (a pair as one, by its width) with no door to paint and the windows by wall, says bare floor stays bare and where small things may lie, says no outlines, adds bare spots when given, stays under 8,000 characters; the test building's aspect is 5:4 and `padTo` pads other shapes to the ratio.
- (pl-6) {unit} Every light has its fixture, and a door two squares wide is refused.
- (pl-7) {unit} Placement: the corner pair of cabinets where one can't open is refused; nothing stands in a door's squares; nothing tall against a window, a low desk may; a piece across a wall and an outside piece reaching in are refused; a crammed room is refused; a bare corner and a bare wall stretch are found, and the test building has none.
- (pl-8) {unit} A building whose piece list would pass the bridge's limit gets the short form (and the line saying what it means); the test smithy keeps the long form.
- (pl-5) {live} Walls, doors and windows line up with the photograph's walls in PF2 Test (looked at as GM), and a token can't walk through a wall or a window but can through an opened door.
- (sf-2) {unit} Every pillar said once, counted by its rows, and asked for by the count; a castle chapel's words as they were.

## Traps
- The longest prompts are a great defiled crypt's, and they differ by layout number: a sweep of layouts 1 and 2 stayed under the bridge's 8,000 while layout 3 was 8,040 (0.9.2). After any change to the words, run cr-3 (layouts 1 to 3) as well as bd-6.
- What a picture is told of must stand in that picture (0.15.0, bug check): `framed` clips the yard's paths but keeps their facts, so a barn was told of a way to a well outside its frame. Read such a fact from the pieces in the frame.
- Words that run too long are shortened in a fixed order, the least missed first (trees and shrubs, then phrases, firewood and garden beds last), and never by leaving a piece out (0.20.0: two fixes in a row dropped the wrong thing).

## Open items
- Seen live 2026-12-06: Nano Banana 2.1 answered 1152 x 928 for 5:4 at 1K (1.241, not 1.25); stretched over 2000 x 1600 it is 0.7% off and the walls still met the painting. Bigger places with other ratios may drift more: check at 0.4.0.
- Padding to the ratio (`padTo`, 0.1.1) is tested only on paper: the test building is 5:4 and needs none. Try a place of another shape in 0.2.0.
