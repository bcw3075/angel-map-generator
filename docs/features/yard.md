---
feature: yard
files: [scripts/yard.mjs, scripts/paths.mjs]
functions: []
dependsOn: [place, brief, render]
since: 0.5.1
---
The yard: what stands round a building from a brief (by its kind, means and condition), and the season the painter is told.

## Decisions
- **Its own painted yard** (Rhea, 2026-12-11, 12:13 PM, card "How should the outside be drawn when a building sits on a Survey Sheet spot?", as recommended, over "Set into Survey Sheet's map" and "Both, chosen per build"): the Map Generator draws a yard of a few squares round the building, painted in the same look as the building, matched to the spot's ground, plants and season (the spot: 0.5.2).
- **Three squares of yard, not two** (0.5.1): room for things by the doors, planting and a fence, and for a fight to step outside. Four made the widest building from a brief 32 squares, past the 30 a 2K painting holds sharp (the unit test's limit).
- **What stands there** (rule 10 of the community maps: a path to the door, something by the door, planting at the edges): a house's front a bench against the wall beside the door and a rain barrel at the nearest corner; a shop's front a lantern on a post each side of the doorway (lit by the clock after dark: hooded lanterns, bright 30 ft, dim 60, Pathfinder's sizes) and a crate and a barrel of goods; a smithy's front a water trough and a cart wheel waiting for its rim; by a back door of a house or smithy the woodpile and a chopping stump; a kitchen garden behind a humble or comfortable house; a shrub at each corner of the map; a flower bed along the front of a house or shop; a low picket fence along the front of a comfortable or grand house, with a gap where each path goes through (the gate). An abandoned place keeps them broken, rotted, rusted or overgrown, its lanterns dark.
- **The season once, at the build** (design: a change of season is a rebuild): snow in deep winter (sooner further north), winter, spring, summer or autumn, each with the words the painter gets for the grass, the shrubs and the flowers. In winter and snow the flower bed's and the garden's own entries also say bare (0.5.2: told only in the season line, Google painted the bed in bloom in winter).
- **In a fight** (0.6.0, fight.md): a tree's trunk is a ring of walls by its size; the bench, barrel, crate, trough, cart wheel, stump, woodpile, fence and shrubs are difficult terrain (all but shrubs give cover); flower beds, gardens and lantern posts nothing.
- **On a spot, the land decides** (0.5.2; spot.md): the ground under the yard is the terrain of most yard squares (meadow grass, rough tussocks, a woodland or needled floor, wet rushy grass, close-cropped stony grass, thin grass over rock), with its own colour in the photograph; the land's trees stand at their own spots, biggest first, at most eight, kept after the household's pieces and before the edge planting; the corner shrubs become what grows there (a young sapling of the wood's main kind, rushes on wet ground, juniper on stony or high ground, a blackthorn in open country: blackthorn and juniper are Angel's best guess, not from the land); the season comes from Survey Sheet's season at the spot's own height and latitude.
- **A crown no wider than the yard** (0.5.2): three squares across at most (the yard is three deep), smaller to fit; a crown kept smaller says its true size in the painter's words. A crown may hang over a path or the map's edge, never over the building, a door's clear squares or another yard piece; its trunk stands off the paths.
- **Fable review 1 (0.8.0):** a temple's yard has a bell post beside the front door (never against a window square) and up to eight graves; the woodpile keeps off window squares and its chopping stump stands beside it; back pieces never go by a front door.
- **Fable review 2 (0.8.0):** a privy behind a guard tower and behind a temple with a priest's room, and that temple's well.
- **Fable review 3 (0.8.0):** a temple's privy keeps off the altar's axis, toward the priest's room.
- **Fable review 4 (0.8.0):** a temple's privy off the sanctuary's axis; the land's trees once per site.
- **Fable review 5 (0.8.0):** a temple's privy not under the vestry's window.
- **Fable review 6 (0.8.0):** a temple's privy anywhere along the back, nearest the priest's own door, clear of every window; the woodpile by the kitchen's door first, a square out when the wall is all windows or a path; the stump 1.1 out (inside a site's frame).
- **Fable review 7 (0.8.0):** a medium or large tower's privy has two seats; a temple's firewood keeps a square from its privy (`putClear`).
- **Fable review 8 (0.8.0):** a temple's graves on the side away from the priest's room first, its privy three squares clear of them; a woodpile may stand against a side wall without a window when the back wall has no room.
- **Fable review 10 (0.8.0):** yard pieces keep clear of the well too (`putClear`); a woodpile lies along a wall with both ends by the building (`alongWall`), beside a kitchen's or priest's door first; a temple's well is the one nearest the priest's door.
- **0.8.2 (u-18): the water check counts only the buildings' own squares**: on a site the open ground between the buildings is yard, so water there warns and doesn't refuse; a building is refused only when a quarter of its rooms' squares are wet.

- **0.9.0:** `landTrees` is shared with castle.mjs (a castle's trees stand outside its wall only).
- **0.9.0, castles part 3, run 5:** a castle's ward is dressed at its edges by castle.mjs `dressWard` (castle.md): kitchen garden, woodpile, stores, cart, hay rick, rail and the rest, from the catalogue's yard kinds and a new `dovecote`. A garden bed is flat and blocks nothing; a fence slows; the rest as their kinds already do (fight.mjs).
- **0.15.0: every path leads somewhere** (plan S-12): a path goes round a chimney's foot by moving the whole run, never under it, and a way one square wide is worn from the well, then from the privy, to the nearest path. Both are laid after the yard is dressed, so no piece moves. An abandoned or ruined place gets no such way: nobody walks it. Castles and keeps keep their own court's paths.
- **0.18.0: a yard goes round a home's wings** (ranges.md `standsOn`): doors into a corner get their path, the garden lies in the nook a wing shelters, the firewood against any wall but the front (never past the front corner), and a home standing alone has a privy behind it.
- **0.18.0: what a home's yard holds**: a fence round a town plot or a village one (a stone wall for the rich), the privy three squares or more from any wall where it fits and never within 4.5 of the well, its own way in and the well's kept clear before anything else is set down (a coop, a well or a town's woodpile had shut it in), no well on a poor town plot (the street's is used), a coop, a muck heap, fruit trees in the country, a hay rick for a home alone, box-edged beds and a bench for a rich one outside a town. A town house has its trodden court instead of beds.
- **0.19.0: a trade's yard**: a tavern has a bench by its door and its empty casks by the kitchen's or the store's; a smithy's trough stands end on to a narrow workshop; a town or village trade is fenced at the sides and the back only, its front open to whoever comes by road; the trodden ground reaches the home's own front door too.
- **0.20.0: firewood stands dry under an inn's gallery**, not in the yard; a manor's only against its kitchen or store, never on the front of its hall.
- **0.20.0: nothing stands in the way out from under a gallery or a cart way.**
- **0.21.0: five squares behind a lone house** (`BACK_YARD`, ranges.md; the coordinator's pick, Rhea may overrule), where the map stays within the 30 squares a painting holds sharp. A town's plot keeps its own depth.
- **0.21.0: a rich house alone in the wilds** has a stone wall (`yardwall`) higher than a man and two gateposts at its front path; a rich house in a village or town keeps its low wall. A token can't see over it or cross it but by its gaps. (Angel)
- **0.21.0:** no flower bed in a dry country or in a place left for years; a dry ruin's floor has blown sand, not grass. (the RP-3 review)
- **0.21.0:** a farmyard trodden all over counts as a path: no spur is worn across it (`wearSpurs`).

## How it works
- `yardPieces(place, floor, brief)` → `{ pieces, lights }`: each piece is tried at its place and a few others and kept only where it stays on the map, outside the building, off every path, clear of a square and a half before every outside door and of the chimneys and pieces already there; a piece that fits nowhere is left out. A double doorway is measured from its middle. Ids start `yard-`. `dressYard(place)` adds them to the ground floor of a place from a brief (brief.mjs `placeFromBrief`, after the abandoned pass, so an abandoned shop's lanterns get no light).
- 0.5.2: `yardPieces(place, floor, brief, land)` and `dressYard(place, land)` take Survey Sheet's read (`LAND_SCHEMAS` it knows; same size as the place); `groundOfLand`, `GROUND`, `shrubOfLand`, `seasonOfLand` (snow over a quarter or a snowfield, leaves under 0.3 winter, turning autumn, coming out spring, else summer), `MAX_TREES`, `landProblems` (stop when the building's squares are over a quarter water; warn for water in the yard). The catalogue's `tree` (round, outside) is drawn by render.mjs as leafy clumps, a conifer's star of boughs, or bare branches (`bare`: a broadleaf in winter or snow, or dead).
- `seasonOf({ yearFrac, warmth, y })` and `SEASON_WORDS`; writer.mjs sets `place.yard.season` at the build from the clock (clock.md).
- The catalogue's yard kinds (`seat`, `lanternpost`, `garden`, `flowers`, `shrub`, `fence`) are `outside`; render.mjs draws each.
- 0.14.0: "spruce" (Survey Sheet 0.25.0) has its colour. In dry country the ground is surroundings.md's `DRY_GROUND` in place of grass.

## How it works, 0.7.0
Whether a yard is kept comes from `place.lived` before the brief's condition, so a ruin's or an abandoned crypt's yard is overgrown and broken.

## How it works, 0.8.0
`yardPieces` takes `avoid` (boxes kept clear, a square round each) and `corners` (the corner shrubs). A site's main building gets its yard with the other buildings avoided and no corner shrubs; then the farmyard: a well, a trough, a cart, a haystack and a muck heap in the open ground between the buildings (site.md `dressSite`). `landFits` and `landSpot` are shared with `dressSite`, so a farm on a Survey Sheet spot keeps its spot, ground and season like a lone building.

By the front door, 0.8.0: a temple a stone bench, a tower a water barrel; an inn's, manor's and mill's yards are dressed in site.mjs (a hitching rail, flowers, sacks). The main building's yard avoids a watermill's race. A site's yard pieces are left out of any piece's clear floor (a manor parlour's table reaches out through its wall).

## How it works, 0.15.0
- `paths.mjs`: `walk` finds a way over the squares it is told are clear (shortest, fewest turns); site.mjs `sitePaths` uses it for the doors' paths, `wearSpurs(place)` for the well's and privy's (`spur` on the path's record), round every piece, building and water. Squares on the map's edge cost half a step more, so they are used only where that saves a long way round. The last bit reaches the piece itself, never across a hedge. A way over 30 squares is left out.
- The painter is told "and a narrow one to the well and the privy"; a picture from an upper floor shows neither those two nor the ways to them.

## How it works, 0.16.0
- A privy's or a well's way round a tower in its solid ring may be `SPUR_RING` squares longer for each square of the wall's thickness; without it a large tower's privy had no way at all.
- **0.21.1**: `landProblems` measures water against a camp's own middle, not a building's rooms: it has none (cp-15).

## How it works, 0.22.0
- A temple's yard graves lie side by side, their heads to the west, 3, 5 or 7 by size, half a square clear of the map's edge. A chapel's own plot is brief.mjs `chapelPlot`; a chapel where nobody sleeps has no firewood.

## Checks
- (yd-1) {unit} Every brief (kind, size, means, kept and abandoned, layouts 1 to 4): something by the front door (a house's bench, a shop's lanterns, a smithy's trough; an inn's hitching rail, a manor's flowers, a mill's sacks, a temple's stone bench, a tower's water barrel), a shrub, nothing off the map, in the building or on a path (a fence crosses its path by its gap); two lit lanterns only by a kept shop and one by a kept inn, each with its fixture; an abandoned yard's pieces say so; the prompt lists the yard.
- (yd-20) {unit} A lone country house has five squares of yard behind it where the map has room; a rich one stands behind a stone wall with gateposts, and one in a village or a town doesn't.
- (yd-21) {live} {player} As Test Player at a rich lone house: in by the gate; the wall stops the token and its sight.
- (yd-2) {unit} The season: snow on the coldest day, summer on the warmest, spring and autumn by the half of the year, winter between, snow sooner far north; the prompt carries the season's words.
- (yd-3) {live} A house, a shop and a smithy from a brief built as Angel by the button: the yard's pieces in the photograph where the model has them, the scene's walls unchanged; one painted (a comfortable house): the painting shows the bench, barrel, woodpile, garden, shrubs, flower bed and fence, the season's ground, and adds no building or big piece in the yard.
- (yd-5) {unit} A yard on a spot, every kind and size on fields, woods, needled old growth, wet ground and hills, kept and abandoned: the front door's piece still there, trees only where the land has them and named by kind, crowns at most three squares, off the building, the squares before every door and the other pieces, trunks off the paths; the prompt says the land's ground; the spot, ground and season set; the edge planting from the land.
- (yd-6) {unit} The season from the spot (snow, winter, autumn, spring, summer, a snowfield always snow); a building in water refused, water in the yard warned; winter trees bare; a read of an unknown schema or the wrong size refused; no spot, the 0.5.1 yard unchanged.
- (yd-4) {live} The shop at night: its two lanterns lit by the clock (hidden by day), their light outside only.
- (sf-5) {unit} Every path of every yard leads somewhere: none under a chimney or through a piece, a building or the water; in a kept place the well and the privy are reached; none in a place long empty.

## Traps
- A yard piece is also checked by place.mjs `problems` (clear floor of every piece, the doors' squares), which the build runs: a tree crown in a trough's clear floor failed it (0.5.2 review). Anything new in the yard keeps off `useZones` of every piece, and yd-5 runs `problems` and `briefProblems` on each build.

## Open items
- The first painted yard (0.5.1 live, 2026-12-11): Google added a work table and shelves on the grass; the check flagged them, its repaint scored worse and the first was kept. Watch whether yards draw added outdoor clutter more often than rooms do.
- Water and the slope: spot.md's open items.
- Castles part 3, run 3 (ledger L28-2): on a framed ground (a farm's, an inn's, a manor's, a mill's) a yard piece standing in a frame's fading margin or across two frames is painted by a frame but not laid whole (frame.md's one-owner rule): the critic counts it as a warning (216 on the gate's sweep); the castles' placement and ownership fix is not applied to these kinds in 0.9.0, as their paintings are approved.
