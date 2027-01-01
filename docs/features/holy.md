---
feature: holy
files: [scripts/holy.mjs, scripts/holydraw.mjs, tools/critic/holy-places.mjs, tools/test/holy.mjs]
functions: []
dependsOn: [brief, place, render, fight, faiths, yard, surroundings, crypt, window]
since: 0.22.0
---
Shrines and burial grounds: places with no building, or hardly one, laid out on open ground. Also the critic's checks of holy places and the dead.

## Decisions
- **A village has a shrine, not a temple** (Rhea, 2026-12-22): the shrine is the commonest holy place, a chapel is small and has a keeper, a temple belongs to larger settlements. The window says when a kind doesn't suit its settlement and offers the usual one.
- **A village's dead lie in a burial ground of marked graves**, kept by the community, with no crypt under it (her pages, read 2026-12-22).
- **Graves all lie one way**, one wide and two long in their cells, a clear square along each and a clear row between rows, so a token can walk among them. Poor graves have a wooden post, others a stone. (Angel)
- **The burial ground's bound** is a hedge, a dry-stone wall or a mortared one by means and country. Its gate is two wide for the coffin, its stile one wide in the side, so there are two ways in. (Angel)
- **Sizes** (Angel; no source measures one): 12 by 12 with 9 or 10 marked graves, 16 by 15 with 18 to 21, 20 by 18 with 30 to 34. The oldest graves have no markers left.
- **Three states for a burial ground**: tended, abandoned, defiled (burst open from below). A shrine takes a building's conditions.
- **An open grave is no fall hazard** in the fight read: it is difficult ground. (Angel)

## How it works
- `place.ground` marks a place with no building. Its one floor may have no rooms; the checks, the fight read, the frame and the painter's words all know it (`groundPrompt`).
- `burialGround` lays the bound, the gate and the stile, the paths, the standing stone where the words are said, an evergreen, then the graves row by row from the north.
- `shrineGround` lays one holy thing of four bodies (`marker`, `recess`, `shelter`, `room`) beside nothing, a path, a well, a spring, a gate or graves. Clear ground (`apron`, 3 by 2) lies before it and a path reaches it.
- Each is made one way round and mirrored by its layout number. On a spot, the land's own trees are kept off everything laid out.
- holydraw.mjs draws what stands there from above; a temple yard's few graves keep their older drawing.
- A chapel's burial plot is laid by brief.mjs `chapelPlot` with these same graves; the vestry's wall bounds it where they meet.

## Checks
- (hg-3) {unit} A shrine: each body beside each thing, one holy thing with one figure, clear ground before it, a path to it; its map grows with its size.
- (hg-4) {unit} A burial ground: as many marked graves as its size says, one way round, the oldest without markers; kept, disturbed and left each show it.
- (hg-5) {unit} A chapel is six wide and as long as its size says; a keeper's room only when large, with a bed, a table and a seat at it; a vestry with its own door at medium and large; candlesticks a level pair; graves in a bound beside one that serves a burial ground.
- (hg-6) {unit} A crypt's stairs are two wide, on the same squares on both levels; a wide vault has its piers.
- (hg-7) {unit} A crypt under a temple: a large one's only, two flights, piers under the nave's pillars, a round of 20 squares or fewer between the feet.
- (hg-8) {unit} Where a holy place stands is in the GM's name and in no painter's words.
- (hg-9) {unit} Every temple with nothing beneath it and every castle's chapel is laid out as 0.21.0 laid it out.
- (hg-10) {unit} The window asks each holy place its own questions, says what a faith doesn't build, and offers what is usual instead.
- (hg-11) {unit} "Describe it" knows the holy places and finds a named faith only in the world's list, sending none of it.
- (hg-12) {unit} A castle keeps a chapel, never a temple; an open ground has no building round it.
- (hg-14) {live} As Angel by the button: a shrine, a chapel with its plot, a burial ground and a large temple with its crypt are built; walls, doors, windows and lights stand where the model has them.
- (hg-15) {live} {player} As Test Player: in at the burial ground's gate and out over the stile, across a grave at difficult cost, stopped by the hedge; down one crypt stair and up the other.

## Traps
- Another build may take a kind's name: `spoil` was ours and the road post's, so ours is `graveheap`.
- A piece filled in by chance can't make a pair: two that belong together are placed as steps and levelled afterwards (crypt.mjs `flankAltar`).

## Open items
- A wall hanging is drawn flat and can read as a rug (every kind of place).
- A shrine's hedge can stand hard against its back wall.
