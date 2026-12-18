---
feature: castle
files: [scripts/castle.mjs]
functions: []
dependsOn: [brief, site, floors, furnish, place, frame, writer, yard]
since: 0.9.0
---
A castle: buildings in a ward inside a curtain wall with a gate, a stair up to the wall walk, the levels each showing the ones below, and a floor that hides what is under each roof.

## Decisions
- **The design is Rhea's answered "Castles" section** (design doc in the private repo, 2026-12-17): three sizes (a small fort, a medium castle, a great castle), a curtain wall that is solid stone on the ground with its top as the walk a level up, stone flights up to it, wall towers, a gatehouse, the keep grown from the guard tower, lean-tos against the curtain. 0.9.0 builds the small fort first; medium and large follow her look at the sample.
- **The sample is painted both ways** (Rhea, 2026-12-17, 11:46 to 11:47 AM: "Won't the castle be done by floor?"): one picture a floor by default; the dialog's "A castle: paint its ground floor building by building" tick paints the ground in frames as a site's. Her look at both picks the default.
- **The small fort** (Angel's numbers, from the design's, to be tuned on the sample): the curtain two squares thick, two storeys high, five squares of open ground round it; inside, the keep (a large guard tower's engine, called the keep) against the back wall, the storehouse in a back corner and the stable lean-to below it against the same side wall, a square's gap between; the side is mirrored at random by the layout number. The gate two squares wide in the middle of the front wall: a pair of leaves at the outer face (Foundry doors, 0.3.1's rule), an open arch at the inner face. About 41 by 38 squares.
- **Up to the walk** (design item 2): two straight stone flights against the front wall's inner face, three squares or more from the gate on the side away from the lean-to: the first to a landing a storey up (its own small room on the upper level, open edges walled by a low edge that only stops movement), the second on to a bay on the walk.
- **The walk** (design item 1): on the top level, a strip the curtain's width round the whole wall, its outer edge a crenellated parapet (the tower roof's low wall: stops movement, seen over, standard cover), its inner edge an open drop (an edge wall that stops movement only, so nobody walks off by mistake), left open where a building's wall stands on the line.
- **Sight from the wall** (the levels test of 2026-12-18, Test Player's own page): every level above the ground lists the levels below it in `visibility.levels`, so the ward's tokens show and can be targeted from the walk; a `defineSurface` region (culling on, sight off) over each building at every ten feet up to its roof hides what is inside it from above. The keep's open top has none: defenders stand there.
- **Fable review 1 (ledger round 20)**: the wall's top over the gate is its own flat frame on the levels above (the walk runs across it, not the open passage); the landing and upper flight stand on a solid stone base on the ground (nobody walks under them); the storehouse is a fort's store (`fortstore`: ale, flour and oats, pitch and oil, timber); the ward is said as trampled earth with nothing built or grown in it, and the wall top as level with no steps; the privy, the walk's braziers, bolts and bell, the gate's drawbar and mirrored torches added. The keep's roof at the walk's height (C1-3) waits for Rhea's look.
- **No window into the curtain**: a face of a building that touches the curtain has no window or slit (`blind`), decided before the furnishing so no room is left with a bare wall.
- **What the painter is told** (0.9.0): the curtain and the keep are cut stone, the lean-tos fieldstone; the keep's slits and the lean-tos' windows are each said as what they are; the wall top's stretches are one line; the floors above the ground open as the keep's storey or the wall walk. A castle on a spot takes the land's ground and season and its trees outside the wall only (a square clear of the curtain, none on the road).
- **Paintings before the build** (design, "How many paintings"): the dialog shows how many paintings a castle will take and roughly what they cost before it builds (`paintCount`), and stays up when it is more than 15. When the hourly guard stops a painting, the build asks again every five minutes until the guard lets it through, instead of failing, and the GM can allow 30 more this hour (paint.mjs).

## How it works
- `castleShell(brief, { buildOne, words })` builds each part on its own (the keep by `buildOne`, the brief's furnish and chimneys; the lean-tos by site.mjs `outbuildingShell`), sets them in the ward (`moveInto`), then adds the curtain: solid rooms (`purpose: "curtain"`, `solid: true`, zone `wall`) on the ground and upper levels, the gate room, the wall stair (`flight`), the landing, the walk rooms and their walls (`curtain`, `parapet`, `edge`). Buildings with no floor at a level show there as roofs. `place.castle` holds `{ T, inner, outer, gate }`.
- `castlePaths(place)`: the road from the map's bottom edge through the gate, then a path from each building's door to it, inside the ward, round buildings and stairs.
- `dressCastle(place, land)`: a well in the open ward off the line from the gate (to the side away from the wall stair), a trough and a muck heap by the stable, a torch post either side of the gate's inner arch mirrored about the passage (lit when kept), the garrison's privy hut against the curtain's inner face in a back corner (six squares from the well, three from any window or door); on the walk, iron braziers at the back corners and either side of the gate (lit when kept), a crate of bolts by the stair's head and the alarm bell beside the gate; with a land, its ground, season and trees outside the wall.
- `cullingFloors(place)`: one floor per building per ten feet up to its roof (an open rooftop counts as its own level), up to the top level, and one over the gate passage. writer.mjs makes each a Region with a `defineSurface` behaviour and sets each level's `visibility.levels`.
- place.mjs: wall kinds `curtain` (thick, tall) and `edge` (stops movement only); `problems` skips solid rooms for reach and dead space; check.mjs skips them for bare squares. frame.mjs: a castle's ground is framed only when `brief.frames`; `paintCount(place)` gives the least and most paintings.

## Checks
- (cs-1) {unit} 72 small forts (3 means, kept, worn, abandoned, layouts 1 to 8): no place, furnish or brief problems; three levels; the walk of five rooms with a parapet on the outer edge and an edge on the inner; the curtain's ground and upper squares solid.
- (cs-2) {unit} The gate's two leaves on the outer face, the open inner arch, the road through it; no building door opens into the curtain; the stair's foot three squares or more from the gate; no window or slit on a face against the curtain; the well in the open ward.
- (cs-3) {unit} With frames: a frame a building on the ground, none overlapping, every prompt within 8,000 characters; the culling floors: the keep at 10 and 20 feet (the floor at the top level's own height hides the storey under the walk's feet), each lean-to at 10, the gate passage at 10, none higher; a framed keep on an upper level is told it is the keep; both mirror sides occur for each means.
- (cs-4) {unit} `retryArgs` keeps a floor's frame, round, first painting, bare squares, queue and fix words, and a flight's attempt and best.
- (cs-5) {live} As Angel, the dialog builds the small stone fort with Paint ticked, once a picture a floor and once with the frames tick; the notice says how many paintings and the cost before it builds; every level's painting with the model's walls drawn over it sits on the painted walls.
- (cs-6) {live} {player} As Test Player with real drags: in by the gate (the leaves open with a click), across the ward into each building, up the wall stair (Change Level twice) and round the walk; the parapet stops the token and is seen over; from the walk the ward's token is seen and targeted and a token inside the keep's ground floor is not.
- (cs-7) {live} Rhea's look at the sample painted both ways.

## Traps
- Removing windows that face the curtain after the furnishing left bare walls in three layouts: the faces are given to the shell (`blind`) before it is furnished.
- Every layout mirrored the same way (the review's R1): the layout number's hash moved the generator's first draw by almost nothing; the hash is mixed first, and cs-3 checks both sides occur.
- An opening on the inner gate line needed its wall there: the inner face is kept over the gate and the arch cut in it.

## Open items
- Medium and large castles, the timber fort, round towers, wall towers with spiral stairs, the gatehouse's portcullis, ditch and moat, ruins with breaches, keep cells, "describe it": after Rhea's look at the sample.
- The roof painted once for every level it shows on (design, "painting changes"): not built yet.
