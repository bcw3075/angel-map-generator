---
feature: ruin
files: [scripts/ruin.mjs]
functions: []
dependsOn: [place, brief, furnish, fight]
since: 0.7.0
---
Ruins: any building from a brief, crumbling or fallen down, made by wrecking the kept building (its doors, roof, lights and most furniture gone, its walls breached or fallen to low stubs, rubble about).

## Decisions
- **Ruins and crypts together** (Rhea, 2026-12-12, 10:06 AM, card "Which new kinds of place should the next Map Generator build make?", as recommended): one build makes a Ruined condition for every building kind and crypts underground; more buildings come after.
- **Two levels in the dialog** (Rhea, 2026-12-12, 10:20 AM, card "How fallen-down should a ruin be?", as recommended, over one level or a slider): crumbling (roof gone, most walls standing, some breaches) or fallen (mostly low stubs and rubble, a few walls standing), picked per build as the building's condition.
- **A low wall is not a wall** (Angel's rules call, told to Rhea 2026-12-12; Pathfinder has no rule for crossing a low wall: AoN Movement, Rules 2345, and Rubble, Rules 2786): a fallen stub is no Foundry wall for movement, sight, light or sound; its squares (both sides) are difficult terrain and it gives standard cover through Visioner's cover override, as a low piece of furniture does since 0.6.0. A breach is an empty gap with rubble. A rubble heap is difficult terrain with lesser cover.
- **See over the low ones** (Rhea, 2026-12-15, 9:47 AM, card "Decide how a ruin's low standing walls work in play", as recommended; code review MG-24): a standing wall the photograph draws lower than 5 feet (`LOW_WALL_FT`) stops movement but is seen over (no sight, light or sound blocked) and gives standard cover through Visioner (`coverOverride: "standard"`, `provideCover: true`, since a wall that blocks only movement gives no cover without them); a taller broken wall still blocks sight. The other options she was shown: paint every standing wall above head height; see over every broken wall.
- **What a ruin keeps**: masonry (hearths, forges, chimneys) and stairs stay, cold and cracked; rugs, candles, cloth, flowers and gardens go; about a third (crumbling) or an eighth (fallen) of the other furniture stays as broken, rotted wrecks; no doors (each doorway an empty gap), no lights, no roof, no upper floors (they fell in); a cellar stays.
- **Fable review 1 (0.8.0):** outside pieces are kept before the rot check (a ruined manor's garden stays, overgrown); a fallen stair's stump (`fallen`) is kept and not relabelled; aged labels for beds, racks, pegs, barrels, armour and braziers.
- **Fable review 2 (0.8.0):** a ruined coach is no longer "polished".
- **Fable review 3 (0.8.0):** a ruin's wreck drops words like "spare" (no "wreck of a spare chair").
- **Fable review 4 (0.8.0):** a ruin's doorways are named as doorways; a wreck drops its "with ..." words; a wooden yard piece has collapsed.
- **Fable review 5 (0.8.0):** a ruin's windows are named as empty holes.
- **Fable review 6 (0.8.0):** a breach and a stub carry their own words.
- **Fable review 8 (0.8.0):** a ruin's trough stays a dry stone trough; the wreck words drop aged words first and fix the article; a doorway drops the aged door's words.
- **Fable review 9 (0.8.0):** a yard trough always kept; a vase breaks to shards. A fallen ruin left with no breach by chance takes one walkable square of an outside stub to the footing.
- **0.15.0: a hall's pillars all stand in its ruin, broken off** ("a broken-off stone pillar, its top fallen"): they are its strongest stone, and a lost one had left a bare square where the roof had stood. Stone pillars and benches are weathered, never rotted.
- **0.19.0:** a stone sink weathers (cracked, silted) and an iron ring rusts in an abandoned or ruined place; that changes some words of ruined houses, farms and one keep. A ruined tavern keeps its bar and casks and a ruined shop its counter (Fable: nothing in it said tavern); a poor trade's empty window holes lost shutters, not glass.
- **0.20.0: a crumbling inn's cart gate is "the inn's cart gateway, its leaves long gone"**, and a wreck is named once ("the rotted wreck of a wreck of a coach" was not).
- 0.21.0: a fallen farm's stone drain is choked with dirt and rubble.

## How it works
`ruinPlace(place, level, seed)` runs after the building is furnished and its yard dressed (brief.mjs `placeFromBrief`). On each floor it turns doors into `gap` openings (`was: "door"`) and wrecks the pieces. On the ground floor it breaks the outer and inner walls square by square (`RUIN[level]`: how often a breach, a stub or a standing square), never where a standing piece (indoors or out) occupies the squares on either side, never behind masonry; a window beside broken squares falls with them; neighbouring broken squares merge into one opening (`broken: true`). Rubble heaps go near the breaches first, off every doorway's squares, the stairs and every kept piece's clear floor, and within the room's clear-floor share. The floor is then `sparse` (no dead-space check) and `ruin`.
Since 0.8.0 the height a standing wall is broken off at is place.mjs `wallHeight(floor, segment)` (seeded by the segment's ends: fallen 0.5 to 0.85 of full, crumbling 0.6 to 0.95), read by both the photograph and the writer, so the wall in play matches the wall in the picture (`foundryWalls` writes a low one with `part: "low"`).
`ruinSummary(floor)` counts standing squares, stubs, breaches, windows and rubble, for the tests and the build notice.
- **A keep's yard wall** (kind `barmkin`, 0.10.0) falls and stands as an outer wall does; its solid masonry is broken off in the photograph alone (render.mjs `solidRun`).

## How it works, 0.8.0
On a site each breach, stub and heap of rubble carries its building (`bld`), so each building's frame holds its own ruin (site.md).

## How it works, 0.11.0
- What a rotted yard thing was called keeps its whole name ("the remains of a small timber hen coop", not "of a small").

## How it works, 0.11.1
- 0.11.1: a wreck is named by what it is made of (`ruined`): stone is broken and weathered, iron rusted, coal rain-washed, and only wood is rotted ("the rotted, broken wreck of" a stone bench is gone).

## How it works, 0.16.0
- A tower's or a castle's broken ring is strong.mjs's (`wrapRing` reads the thin walls ruin.mjs took down): a `breach` through the stone where a wall fell, its slits still dark cuts. An oak post breaks off as a pillar does and takes no square.

## How it works, 0.22.0
- A shrine's holy thing (`focus`) outlasts its walls. A building under seven squares long on holy ground keeps no long stretches of wall: with the usual share it stood whole.

## Checks
- (ru-1) {unit} Every kind and size, crumbling and fallen, layouts 1 to 3 (a cellar on 2): no doors or lights, no upper floor, the front door a gap, a breach and rubble (and stubs when fallen), and no problems from place, furnish or brief.
- (ru-2) {unit} Fallen is more fallen than crumbling: fewer standing squares, more stubs and more rubble, every kind, layouts 1 to 4.
- (ru-3) {unit} A gap writes no Foundry wall; a stub writes one that stops nothing and gives standard cover through Visioner; its squares are in the difficult-terrain rectangles; rubble is difficult terrain with lesser cover.
- (ru-4) {unit} A ruin's paint prompt names the ruin, its breaches and windows with no glass, and no doorways; a kept building's names none of that.
- (ru-5) {live} A crumbling and a fallen ruin built as Angel by the button: the scene's walls drawn over the photograph sit on its standing walls, no wall in a breach, stubs as walls that stop nothing; one painted: the painting shows the breaches, rubble and low walls where the model has them, no roof and no doors.
- (ru-7) {unit} Over every kind, crumbling and fallen, layouts 1 to 3: each standing wall under 5 ft (by `wallHeight`) is written as a low wall (movement blocked; sight, light and sound not; Visioner standard cover with provideCover), every taller one blocks sight, both kinds occur, and a kept building has no low wall.
- (ru-8) {live} {player} As Test Player on a fallen ruin: a low standing wall stops the token's drag, the token sees past it, and Visioner gives standard cover across it.
- (ru-6) {live} {player} As Test Player on the fallen ruin: the token walks through a breach, crosses a stub's squares as difficult terrain, and sees over a stub.

## Traps
- A breach in front of a yard piece or the cellar's stairwell failed the doorway check: the breach test counts every standing piece, outdoor and walk pieces too.

## Open items
- A ruin's upper floors are dropped; a ruined tower or castle with a standing upper floor waits for those kinds of place.
