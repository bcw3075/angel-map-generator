---
feature: floors
files: [scripts/floors.mjs]
functions: []
dependsOn: [brief, place, furnish]
since: 0.4.0
---
Floors: a cellar and up to two upper floors for a building from a brief, joined by stairs that line up between floors.

## Decisions
- **Floors before new kinds of place** (Rhea, 2026-12-10, 8:04 PM Eastern, decision card "Keep the plan: floors first", after asking why she couldn't make ruins or a crypt): 0.4.0 is cellars and upper floors on the three kinds (house, smithy, shop), as the design's Build order has it; ruins, crypts and more kinds of building come after 0.6.0.
- **The brief says how many** (Angel's): `upper` 0, 1 or 2 and `cellar` yes or no, in the dialog beside the layout number, and read from the GM's words by "Describe it". The id stays the brief's (a building with and without floors has the same ground floor: the floors take their own stream of numbers).
- **Stairs first, the same squares on both floors** (design, "The shell from a brief", rule 2): a straight flight one square wide and three long (fifteen feet for a ten-foot rise), against a wall of the room it leaves from, its foot square clear below and the square you step off onto clear above. Below it is a staircase; above it is an open stairwell with a railing on every side but the one you step off.
- **Where the stairs go up from** (Angel's, realism first): the main room, the hallway, the shop floor, the parlour or the kitchen; never a bedroom, a store or a smithy's workshop (in a smithy only the main room or the hallway), and never along a shop floor's back wall, where the counter and the shopkeeper's stool stand. A flight never runs across a door's squares or the hearth's wall, and never stands across a window (Rhea, 2026-12-15, on the sample farm: the farmhouse's stairs ran across a front window and looked wrong): a flight along a window costs 2.5 in the scoring, so a wall with no window wins in the same room, and where the flight still lands on one, that window is not made, below and above. Windows are not blocked outright, because keeping stairs off them that way left no room in a third of the houses.
- **Upper floors: a landing two squares wide with rooms off it** (Angel's): the stairs arrive in the landing, which runs across the floor; bedrooms open off it, a room too small for a bed and its chest (under 20 squares or narrower than 4) is a storeroom, a floor of four rooms or more keeps one storeroom, and a shop's upper floor keeps one for its stock. Upstairs storerooms get a window (a loft under the eaves is lit). A second upper floor (the top floor) is reached by a second flight from the same row of the landing.
- **A smithy's workshop stays open to its roof** (Angel's, for the forge's heat and smoke): its upper floor stands over the rest of the building only, the biggest whole-width strip or whole-depth column clear of the workshop, and the rest shows from above as roof (from the top floor, two storeys down). A small smithy has room for one upper floor, not two; asked for two it says so in plain words.
- **Cellar: under the strip of the room its steps go down from** (Angel's): a store, the kitchen, the main room, the hallway, the shop floor, the parlour or the smithy (its coal cellar), best first; the cellar runs the whole width of the building under that strip; one 12 squares long or more (8 for a grand owner) is two rooms with a door between: the cellar and the root cellar (humble), the wine cellar, or a smithy's coal cellar. No windows; solid earth outside. Stone steps.
- **Chimneys run straight up** (realism): every upper floor gets the ground floor's chimney stacks where they stand below; a window upstairs a stack would cover is not made.
- **One scene, one native Foundry level a floor** (design, verified live 2026-12-10 on core 14.371): cellar -10 to 0 ft, ground 0 to 10, upper 10 to 20, top 20 to 30; walls and lights carry their level; each flight gets a Change Level region on both levels it joins; the scene opens on the ground floor (writer.md).

## How it works
- `addFloors(shell, brief, { reserved, rand })` runs at the end of brief.mjs `shellFromBrief`. Up stairs: `upperFootprint` gives the floor's outline (one, or two for a smithy, biggest first); `upCandidates` tries both directions, every position of the landing band (each side 0 or at least 3 deep) and every flight in the band's rows that stands in an allowed ground room along its edge with its foot and squares unblocked (`blockedOn`: door squares, the hearth's reserved wall, pieces); up to 200 are scored (room order, side depths, a window behind it from `windowSquares`, a square from the corner) and the first whose upper floors lay out (`upperFloor`: `splitSide`, `landingDoors`, `upperWindows`) is kept. A second flight goes in the same row of the landing, clear of the first's squares and its head. Cellar: `cellarFor` tries every flight along an edge of each allowed room and `cellarFloor` lays out the strip under it.
- `shell.stairs` lists each flight `{ id, lower, upper, x, y, w, h, footFace, headFace }` (`stair-upper`, `stair-top`, `stair-cellar`); each floor holds its piece (`stairs` below, z 9, facing its foot; `stairwell` above, z 3, facing its head) with `stair: id` and `keep: true`, so the furnishing leaves it.
- Floors carry `elev`, `height`, `outside` ("yard", "below" or "earth") and, over a smithy, `roofs`. `carryChimneys` runs after the furnishing. `floorsUp` sorts floors from the lowest.
- place.mjs `problems` enters a cellar or upper floor from its stair squares (not from outside) and checks each flight lines up with `place.stairs`; the furnishing's `reachable` starts at the stairs too, and walks over them.
- Unit test fl-1 runs every kind, size and means with layout numbers 1 to 4 and four floor choices (432 briefs); the record notes how many are refused.
- 0.4.1: the painted stairs are made to line up and match by a close-up pass after the floors are painted (stairs.md).

## How it works, 0.8.0
`flight`, `boxOf` and `stairPieces` are exported for site.mjs, which uses them for the barn's hayloft stair.
- No flight across a window (after Rhea's look at the sample farm): `windowSquares(floor)` gives the squares just inside a floor's windows, and `upCandidates` adds 2.5 to a flight whose squares touch one. `clearWindows(floor, f)` takes off a window a chosen flight stands against: `addFloors` calls it on both floors of each flight (the up stair, the top stair, the cellar steps' ground floor), and site.mjs on the barn floor under the hayloft stair.

## Checks
- (fl-1) {unit} Every kind, size and means with layout numbers 1 to 4 and floors (one upper; a cellar; both; two upper and a cellar): every floor has no problems and no missed pieces (bare corners or walls on under 1% of floors), the right floors at the right heights, no window in a cellar and no front door off the ground floor, each flight's stairs and stairwell on the same squares (3 by 1), the chimneys on every upper floor, the ground floor's rooms, doors and windows the same as without floors, but for a window behind a flight, which is not made; no window on either floor of any flight stands against its squares; only two upper floors over a smithy may be refused, in plain words.
- (fl-2) {unit} The same brief gives the same floors; the name says them; the prompts say earth round a cellar, the yard two storeys below a top floor, and how a stairwell looks; the brief's floor values are clamped.
- (fl-3) {unit} A cellar or upper floor room cut off from the stairs, a stairwell moved off its flight, and a floor with no stairs are each reported.
- (fl-4) {live} As Angel, the dialog builds a house with a cellar and two upper floors and a smithy with an upper floor: one scene with a level a floor at the right heights, the ground floor shown first, each level's picture its own floor's photograph, walls and lights on their own level only, a Change Level region on each flight.
- (fl-5) {live} {player} As Test Player in that house, with real drags: the token walks onto the stairs, is asked which floor, goes up and down, sees only that floor's walls, and reaches every room upstairs and in the cellar.
- (fl-6) {live} With Paint ticked, the floors are painted one after another (the ground floor first), each checked and kept, each level showing its painting; upper floors show the yard below and the roof, the cellar shows earth.
- (fl-7) {live} Rhea's look at a two-floor building: the floors read as one real building.

## Traps
- An upper floor's windows must be placed with the landing counted as a room, or a window lands on the wall between a bedroom and the landing (first test run).
- A room with no door (a cellar of one room) has its way in from the stairs: the furnishing's reach test refused every piece until the stairs counted as an entrance.
- The bed group's chest needs a room at least 4 wide: 3-wide bedrooms upstairs lost their chests.
- Google may paint a one-row flight about two rows wide on an upper floor (seen 2026-12-11 on the four-floor house); the walls are untouched, so the check passes it. If Rhea minds, the prompt's Stairs line is the place to tighten.

## Open items
- Dead space (a bare wall stretch or corner) on about 1 in 150 upper floors: the furnishing's filler stops early there.
- Two upper floors over a small smithy are refused (its upper floor is only one flight long).
