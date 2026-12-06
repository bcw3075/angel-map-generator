---
feature: place
files: [scripts/place.mjs]
functions: []
dependsOn: []
since: 0.1.0
---
The place model: a built place as plain data, and everything derived from it (wall pieces, Foundry walls and lights, the paint prompt).

## Decisions
- **The model is the truth** (Rhea, 2026-12-06, 12:12 AM, on sample G): walls, doors, windows, lights, stairs and cover come from the model, never from the painting.
- **Rules from the Dungeon Alchemist study** (design doc): windows one square, outside walls only, mirrored; a wider front door; lamps a third of a square off the wall; hearths with their chimney outside; every room reachable from a front door, checked before anything is written.
- **General enough for later kinds** (Rhea, 2026-12-06: ruins, dungeons from natural to worked, castles): walls are runs between any two points, rooms are areas, nothing in the writer is building-only.

## How it works
- Units are grid squares (5 ft), the map's top-left at (0, 0). A place: `schema`, `id`, `name`, `kind`, `cols`, `rows`, `yard`, `floors`. A floor: `rooms` (`x, y, w, h`, `purpose`, `floor`), `walls` (`a`, `b`, `kind` outer or inner), `openings` (door or window, `a`, `b`, `front`), `pieces` (`x, y, w, h`, `z` in feet, `keep` when the prompt must name it), `lights` (`x, y`, `bright`, `dim` in feet, `color`).
- `segments` cuts every wall run at its openings into wall, door and window pieces; `foundryWalls` turns those into wall data, flagged in the scope it is given with the floor (`gen`) and the piece's kind (`part`) (a window blocks movement and sound, not sight or light; a door is a shut door); `foundryLights` the lights (fires animated as torches).
- `problems` lists what is wrong in words: an opening off every wall, a window on an inside wall, no front door, a room nobody can reach from outside (a walk over the squares that crosses only doors).
- `paintPrompt` writes the image model's words: the kind of place, its rooms and floors, the must-keep pieces by name, and the style rules (no ink outlines, straight things straight, nothing added or removed). `aspectOf` picks the image model's aspect ratio nearest the map's.

## Checks
- (pl-1) {unit} The test building has no problems; a sealed room, a window on an inside wall and a missing front door are each reported.
- (pl-2) {unit} Segments cover every wall run end to end with no overlap; the test building gives 4 doors and 11 windows.
- (pl-3) {unit} Foundry walls: windows don't block sight, doors are shut doors, coordinates are whole pixels inside the scene.
- (pl-4) {unit} The paint prompt names every must-keep piece and says no outlines; the test building's aspect is 5:4.
- (pl-5) {live} Walls, doors and windows line up with the photograph's walls in PF2 Test (looked at as GM), and a token can't walk through a wall or a window but can through an opened door.

## Traps

## Open items
- Seen live 2026-12-06: Nano Banana 2.1 answered 1152 x 928 for 5:4 at 1K (1.241, not 1.25); stretched over 2000 x 1600 it is 0.7% off and the walls still met the painting. Bigger places with other ratios may drift more: check at 0.4.0.
- A map whose shape is none of the image model's aspect ratios comes back stretched to fit (`aspectOf` picks the nearest). The test building is 5:4; later kinds of place pad the photograph to the ratio and crop the painting back.
