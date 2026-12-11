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

## How it works
- Units are grid squares (5 ft), the map's top-left at (0, 0). A place: `schema`, `id`, `name`, `kind`, `cols`, `rows`, `yard`, `floors`. A floor: `rooms` (`x, y, w, h`, `purpose`, `floor`), `walls` (`a`, `b`, `kind` outer or inner), `openings` (door or window, `a`, `b`, `front`), `pieces` (`id`, `kind` from the catalogue, `label`, `x, y, w, h`, `z` in feet, `face` the side used, `group` pieces that work together, `on` the piece it sits on, `part` named with another, `surface` the small things the painter may lay on it, `plural`), `lights` (`x, y`, `bright`, `dim` in feet, `color`, `fixture` its piece's id). Schema 2 since 0.1.1.
- `catalog.mjs` `KINDS`: each kind of piece: tall or low, its use (`front`, `long`, `all`) and the clear floor it needs, flat (rugs), hung (pegs), on (sits on a piece), outside, and its shape for the photographer.
- `segments` cuts every wall run at its openings into wall, door and window pieces; `foundryWalls` turns those into wall data, flagged in the scope it is given with the floor (`gen`) and the piece's kind (`part`) (a window blocks movement and sound, not sight or light; a door is a shut door); `foundryLights` the lights (fires animated as torches).
- `problems` lists what is wrong in words: an opening off every wall, a window on an inside wall, no front door, a room nobody can reach from outside (a walk over the squares that crosses only doors), a door that isn't one square, a light with no fixture, and `placementProblems`: a piece across a wall (an outside piece may reach a quarter square in, a chimney), a piece in another's clear floor (`useZones`; shared clear floor is fine, pieces of one `group` or `part` may stand in each other's), anything in a door's two squares, anything tall against a window, a room with fewer than half its squares clear (a third for store rooms), and `deadSpace`: a room corner with nothing within a square and a half (a door there counts) and more than 3 squares of wall with no door, window or piece within a square.
- `paintPrompt(place, floor, { bare })` writes the image model's words (design doc, "The paint prompt"): the kind and condition; the doorways by wall, a pair as one doorway two squares wide, and that the game draws every door so none is painted; the windows by room and wall; every piece, room by room, each once with the centre of where the render shows it in percent of the whole picture (`roomInventory`, by the floor's pad: words like "free-standing in the middle of the room" made Google paint a second anvil there beside the render's own, 0.1.1 live), chairs with their table, things on a piece with it; the outside pieces; that every wall keeps the render's thickness with no footing or ledge (0.2.0: Google had painted walls about three times too thick); that bare floor and grass stay bare and the only shadows are small ones under listed pieces; the surfaces where small fitting things may lie and the wear allowed; light from straight above with fires that throw no wide glow; and no outlines said as what to do. `bare` names spots as bare floor (no longer used by the repaint). `roomInventory(floor, pad)` gives its room lines; `fixPrompt(place, floor, { spots })` is the repaint's edit prompt (check.md). Under 8,000 characters (the bridge's cut).
- `aspectOf` picks the image model's ratio nearest the map's; `padTo` pads the picture to it (`{ aspect, cols, rows, ox, oy }` in squares) and the painting is cropped back after (check.mjs `loadCropped`).

- 0.3.0: `deadSpace` skips a hallway (a room for walking), and counts a wall square in another piece's clear floor as in use (no filler could take it). `paintPrompt` gives a large building's piece list in the short form, "(34%, 56%)", with one line saying what it means, when the long form would pass `PROMPT_MAX - 200` (the bridge cuts at 8,000 characters); a building that fits keeps the long form word for word.
- 0.4.1: `forPainter(floor)` is the floor without its stair pieces, for the painter's photograph, prompt and look (stairs.md).

## How it works, 0.4.0
- `problems(place, floor)` enters the ground floor from outside and needs a front door there; a cellar or upper floor is entered from its stair squares (and has no stairs to it is a problem), and each flight of `place.stairs` must have its piece on this floor on the same squares with its use side in a room. Walk pieces (stairs) count as no obstacle in the room-to-fight count.
- The paint prompt says which floor it is ("the upper floor of ..., seen from above with the roof taken off", "the cellar of ..."), what lies outside (the yard far below and the roofs just under the floor; solid dark earth), how stairs and a stairwell look, no windows when there are none, and in the short form says the commonest floor once; surfaces are listed once each.

## Checks
- (pl-9) {unit} The prompts of a cellar, an upper and a top floor say what lies outside, how the stairs look and no porch or path at their doorways (fl-2 runs them); a long upper floor's prompt fits the bridge's limit (fl-1).
- (pl-1) {unit} The test building (0.1.1: no placement problems either) has no problems; a sealed room, a window on an inside wall and a missing front door are each reported.
- (pl-2) {unit} Segments cover every wall run end to end with no overlap; the test building gives 5 door leaves and 11 windows.
- (pl-3) {unit} Foundry walls: windows don't block sight, doors are shut doors with Foundry's swing door picture (a pair's two leaves start at the doorway's two outer ends), coordinates are whole pixels inside the scene.
- (pl-4) {unit} The paint prompt names every piece room by room with where it stands, counts like pieces, gives the doorways (a pair as one, by its width) with no door to paint and the windows by wall, says bare floor stays bare and where small things may lie, says no outlines, adds bare spots when given, stays under 8,000 characters; the test building's aspect is 5:4 and `padTo` pads other shapes to the ratio.
- (pl-6) {unit} Every light has its fixture, and a door two squares wide is refused.
- (pl-7) {unit} Placement: the corner pair of cabinets where one can't open is refused; nothing stands in a door's squares; nothing tall against a window, a low desk may; a piece across a wall and an outside piece reaching in are refused; a crammed room is refused; a bare corner and a bare wall stretch are found, and the test building has none.
- (pl-8) {unit} A building whose piece list would pass the bridge's limit gets the short form (and the line saying what it means); the test smithy keeps the long form.
- (pl-5) {live} Walls, doors and windows line up with the photograph's walls in PF2 Test (looked at as GM), and a token can't walk through a wall or a window but can through an opened door.

## Traps

## Open items
- Seen live 2026-12-06: Nano Banana 2.1 answered 1152 x 928 for 5:4 at 1K (1.241, not 1.25); stretched over 2000 x 1600 it is 0.7% off and the walls still met the painting. Bigger places with other ratios may drift more: check at 0.4.0.
- Padding to the ratio (`padTo`, 0.1.1) is tested only on paper: the test building is 5:4 and needs none. Try a place of another shape in 0.2.0.
