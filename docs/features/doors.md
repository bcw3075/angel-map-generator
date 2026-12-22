---
feature: doors
files: [scripts/doors.mjs]
functions: []
dependsOn: [writer, paint, place]
since: 0.3.1
---
The doors Foundry draws: a swing door picture on every door wall, drawn in the colours of the floor's own painting.

## Decisions
- **Foundry draws the doors** (0.3.1, Rhea's card "Foundry draws the doors", 2026-12-08; try 1 had failed: Google painted the small smithy's pair outside the wall and the house's doors as gaps, even with dark leaves in the photograph and a direct prompt line). The painting shows an empty doorway; Foundry draws the leaf on the wall line, and it swings open when clicked in play. Rhea asked at 9:34 PM to keep pushing Google instead, then, told the trade (a painted door stays drawn shut when opened), at 9:36 PM: "Those aren't bad, but the look added in, the color doesn't match the rest of the drawing", and "If you can make them match the map better then I like them".
- **The picture in the painting's colours** (0.3.1, from that note): Foundry's own door pictures read as pasted on. Once a painting is kept, the door's wood colour is the median of the brownish pixels within a square of the floor's doors, a little darker, and the leaf is drawn in it with soft shading across (no ink outline, like the painted pieces), two iron straps and a ring pull. Free (no picture model), and the same on every page because it is uploaded as a file. Until a painting is kept, the walls carry Foundry's core picture (`DOOR_TEXTURE` in place.mjs).

## How it works
- `foundryWalls` (place.mjs) gives each door wall `animation: {type: "swing", texture: DOOR_TEXTURE, direction}`; a pair's leaves start at their outer jambs and an outside door opens into the building (place.md).
- `afterPaint` (paint.mjs), on the asking GM's page, after it writes the final check: `paintedDoors(scene, floor, canvas, seq)` takes the kept painting cropped to the map, picks the colour (`doorColour`), draws the 200 x 200 picture (`drawDoor`, the leaf a 40 px band across the middle, so a fifth of a square at Foundry's texture grid size of 200), uploads it as `<scene>-<floor>-door-<seq>.png` and sets it on every door wall of that floor. A failure leaves the core picture and says so.

- 0.11.1: only door leaves get the picture. A portcullis or a yett (flags part `portcullis`) is a door wall with no leaf; one given a wooden picture by an earlier version loses it when its floor is next painted.

## Checks
- (dr-3) {live} A painted gatehouse shows no wooden leaf at its portcullis, open or shut.
- (dr-1) {unit} `doorColour` picks the median of the brown pixels near the doors, darkened; with too few it gives the fallback oak.
- (dr-2) {live} After a build is painted, every door wall carries the uploaded door picture, and drawn over the painting at full size it sits in its doorway in the painting's wood colours.

## Traps
- A hidden session can't picture the map (DoorMesh included): check a door by drawing its picture over the painting by script, the way Foundry does (stretched along the wall from its first point, centred across it).

## Open items
