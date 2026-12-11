---
feature: yard
files: [scripts/yard.mjs]
functions: []
dependsOn: [place, brief, render]
since: 0.5.1
---
The yard: what stands round a building from a brief (by its kind, means and condition), and the season the painter is told.

## Decisions
- **Its own painted yard** (Rhea, 2026-12-11, 12:13 PM, card "How should the outside be drawn when a building sits on a Survey Sheet spot?", as recommended, over "Set into Survey Sheet's map" and "Both, chosen per build"): the Map Generator draws a yard of a few squares round the building, painted in the same look as the building, matched to the spot's ground, plants and season (the spot: 0.5.2).
- **Three squares of yard, not two** (0.5.1): room for things by the doors, planting and a fence, and for a fight to step outside. Four made the widest building from a brief 32 squares, past the 30 a 2K painting holds sharp (the unit test's limit).
- **What stands there** (rule 10 of the community maps: a path to the door, something by the door, planting at the edges): a house's front a bench against the wall beside the door and a rain barrel at the nearest corner; a shop's front a lantern on a post each side of the doorway (lit by the clock after dark: hooded lanterns, bright 30 ft, dim 60, Pathfinder's sizes) and a crate and a barrel of goods; a smithy's front a water trough and a cart wheel waiting for its rim; by a back door of a house or smithy the woodpile and a chopping stump; a kitchen garden behind a humble or comfortable house; a shrub at each corner of the map; a flower bed along the front of a house or shop; a low picket fence along the front of a comfortable or grand house, with a gap where each path goes through (the gate). An abandoned place keeps them broken, rotted, rusted or overgrown, its lanterns dark.
- **The season once, at the build** (design: a change of season is a rebuild): snow in deep winter (sooner further north), winter, spring, summer or autumn, each with the words the painter gets for the grass, the shrubs and the flowers.
- **No walls yet:** yard pieces stop nothing until 0.6.0 (tall blocks, low slows). No trees until the spot says where the land has them (0.5.2).

## How it works
- `yardPieces(place, floor, brief)` → `{ pieces, lights }`: each piece is tried at its place and a few others and kept only where it stays on the map, outside the building, off every path, clear of a square and a half before every outside door and of the chimneys and pieces already there; a piece that fits nowhere is left out. A double doorway is measured from its middle. Ids start `yard-`. `dressYard(place)` adds them to the ground floor of a place from a brief (brief.mjs `placeFromBrief`, after the abandoned pass, so an abandoned shop's lanterns get no light).
- `seasonOf({ yearFrac, warmth, y })` and `SEASON_WORDS`; writer.mjs sets `place.yard.season` at the build from the clock (clock.md).
- The catalogue's yard kinds (`seat`, `lanternpost`, `garden`, `flowers`, `shrub`, `fence`) are `outside`; render.mjs draws each.

## Checks
- (yd-1) {unit} Every brief (kind, size, means, kept and abandoned, layouts 1 to 4): something by the front door (a house's bench, a shop's lanterns, a smithy's trough), a shrub, nothing off the map, in the building or on a path (a fence crosses its path by its gap); two lit lanterns only by a kept shop, each with its fixture; an abandoned yard's pieces say so; the prompt lists the yard.
- (yd-2) {unit} The season: snow on the coldest day, summer on the warmest, spring and autumn by the half of the year, winter between, snow sooner far north; the prompt carries the season's words.
- (yd-3) {live} A house, a shop and a smithy from a brief built as Angel by the button: the yard's pieces in the photograph where the model has them, the scene's walls unchanged; one painted (a comfortable house): the painting shows the bench, barrel, woodpile, garden, shrubs, flower bed and fence, the season's ground, and adds no building or big piece in the yard.
- (yd-4) {live} The shop at night: its two lanterns lit by the clock (hidden by day), their light outside only.

## Traps

## Open items
- The first painted yard (0.5.1 live, 2026-12-11): Google added a work table and shelves on the grass; the check flagged them, its repaint scored worse and the first was kept. Watch whether yards draw added outdoor clutter more often than rooms do.
- The tie to a Survey Sheet spot (0.5.2): the yard's ground and edge planting from the land, trees where it has them.
