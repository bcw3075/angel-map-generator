---
feature: site
files: [scripts/site.mjs]
functions: []
dependsOn: [brief, furnish, floors, frame, yard, ruin, place]
since: 0.8.0
---
A site: several buildings on one map in one yard (a farm's farmhouse, barn, shed and granary first), each enterable, each painted in its own frame.

## Decisions
- **One map, all of them enterable** (Rhea, 2026-12-15, 9:47 AM, card "Decide how a farm's barn and other outbuildings are built", as recommended): farmhouse, barn and the yard between are one map and the party can walk into each; an inn's stable and a manor's outbuildings work the same way. The other options she was shown: outbuildings painted as solid scenery; a separate map for each.
- **All six kinds in one build** (Rhea, 2026-12-15, 9:46 AM): farmhouse with barn, mill, guard tower, temple, inn, manor; the farm is built first and shown to her before the other five (the design's risk: joined paintings must not look pasted together).
- **Each building painted in its own frame** (Angel's call in the design, from 0.7.1's lesson that Google paints a small building in a big empty picture too big): the ground once, then each building in a frame of its rooms and SITE_MARGIN squares round them, laid on the last join. Fallback if the joins show: one painting of the whole site at a bigger size.
- **The farm's buildings, by size** (Angel's call): small a farmhouse and a barn; medium adds a tool shed and the barn gets a hayloft; large a bigger farmhouse, barn, shed and a granary. The brief's floors (upper, cellar) are the farmhouse's. A ruin has no hayloft (its upper floors fell in).
- **The barn** (Angel's call, from the design): one big earth-floored room, its long side up the map, a pair of one-square leaves in the middle of each gable end (the front pair facing the approach), stalls down one wall, hay, a feed bin, tack; a hayloft over the whole floor from medium up, reached by a steep wooden stair against a long wall near the back, with a hay door (a window) in the front gable. Barns have no lights (no fire near hay).

## How it works
- `SITES[kind][size]` lists the buildings: `{ id, kind }` (a building kind of brief.mjs, laid out by its own strips) or `{ id, out }` (an `OUTBUILDINGS` entry: one room, laid out by `outbuildingShell`). The first is the main building.
- `siteShell(brief, { buildOne, words, ruin })`: each building built alone (`buildOne` is brief.mjs's shell, furnish and chimneys; an outbuilding is furnished by furnish.mjs's `barn`, `loft`, `shed` and `granary` purposes) with its own seed (brief seed + 101 per place in the list), then `arrange`d: the main building and the barn along the front with a farmyard GAP + 2 squares wide between, the smaller ones behind; EDGE squares to the map's edge; the layout number may mirror it. `moveInto` moves every room, wall, opening, piece, light, roof and stair, gives each `bld` (its building's id) and puts the building's id in front of every id it names (`id`, `on`, `part`, `group`, `stair`, `pair`, `fixture`), so two buildings never share one. The floors are joined level by level; a building with no floor at a level shows there as its roof (`roofs`, `below` storeys down). `place.site` names the kind, `place.buildings` lists `{ id, kind (the painter's words), box, floors, main }`.
- `sitePaths`: a breadth-first path from every outside door (one per pair) round the buildings, never within a square of another building, to the bottom edge or an earlier path; the main building's front door first. Returned as one-square-high runs.
- `dressSite`: the main building's yard pieces as a lone house's (yard.mjs `yardPieces`, with `avoid` the other buildings and a square round them, and the map's corner shrubs once), then `farmYard`: a well in the farmyard, a trough by the barn, a cart, a haystack and a muck heap, each where it fits (off the buildings and a margin, the paths, the squares before every door and every piece's clear floor), else left out.
- brief.mjs: `BUILDINGS.farm` (`site: true`), `shellFromBrief` and `placeFromBrief` hand a site to here; the abandoned and ruin passes run over the whole site as over one building (ruin.mjs gives its breaches and rubble the building's `bld`); `briefProblems` checks each building on its own.
- frame.mjs `framesOf`: on a site, a frame for each building with rooms on the floor; `framed(place, floor, R)` with `R.bld` keeps only that building (and the yard pieces whose middle is in the frame), with that building's painter words; `yardOnly(floor, frames)` keeps what no frame holds, and on an upper floor the roofs of buildings with no floor there; `surroundPrompt` for an upper floor asks for the farmyard seen a storey down with those roofs. writer.mjs stores every frame in `floors.<id>.frame.list` (the first also as 0.7.1 kept it); `frameAt(fl, fi)` gives frame `fi` over the ground (`surround`) or the last join (`base`). paint.mjs: after a frame is checked and kept, `base` is the join and the next frame is asked (`fi + 1`); only after the last are the doors drawn and the next floor sent. On a site the joined picture takes the frames' sharpness (up to 4096 pixels across).

## Checks
- (si-1) {unit} Every farm (3 sizes, 3 means, kept, abandoned, crumbling, fallen, layouts 1 to 3, with an upper floor or a cellar): no place, furnish or brief problems; every building there and at least GAP squares from every other; every room, wall, opening and light names its building; no two pieces of a floor share an id; a ruin has no floor above ground; paths inside the map, none on a building, one reaching the approach.
- (si-2) {unit} The medium farm: its name lists farmhouse, barn and tool shed; the barn has stalls, a loft upstairs with its stair, the house and shed show as roofs upstairs; the barn's front pair is in its bottom wall; the yard has a well.
- (si-3) {unit} One frame a building on every floor, none overlapping; each framed view holds only its building, in its own words, with no problems, its prompt naming it; the ground holds nothing a frame holds; every yard piece is painted exactly once; an upper floor's ground names the roofs.
- (si-4) {unit} `frameAt` reads a 0.7.1 frame as frame 0 and the last, and a site's list as each frame over the last join.
- (si-5) {unit} A lone building keeps 0.7.1's frames: a chapel over a crypt framed once, a house from a brief not.
- (si-6) {live} A medium farm with an upper floor built as Angel by the button with Paint ticked: the ground painted, then the farmhouse, the barn and the shed each in its frame, checked and joined in turn, then the upper floor the same; on each level the scene's walls drawn over the joined painting sit on the painted walls, and no join reads as a patch.
- (si-7) {live} {player} As Test Player on the farm: walk from the approach into the farmhouse, the barn and the shed through their doors; up the barn's stair to the hayloft and down again.

## Traps
- A small barn of 6 by 8 squares couldn't hold three stalls, hay and a feed bin and keep two fifths of its floor clear: its corners came out bare (18 of 108 farms). The barn grew to 7 by 9.
- The farmyard's pieces are checked both ways against what stands there: a trough set where a tree's crown already hung failed place.mjs `problems` (its clear floor), found by yd-5 on a wooded spot.
- A yard piece lying across a building's frame edge is cut by the join: 129 of 1,556 were in a first scan (the review's R-4). The farmyard's pieces are placed wholly in or out of each frame (the cart and haystack are a little smaller than first drawn for it), the farmhouse's fence runs along its own frame only, and a house yard piece across an edge is left out.

## Open items
- Five more kinds after Rhea's look at the farm: mill, guard tower, temple (with the Faith list from her Notion pages), inn, manor.
