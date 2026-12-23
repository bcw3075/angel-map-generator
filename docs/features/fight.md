---
feature: fight
files: [scripts/fight.mjs]
functions: []
dependsOn: [place, writer]
since: 0.6.0
---
Furniture in a fight: tall pieces block movement and sight, low pieces are difficult terrain that gives cover, a tree's trunk stands in the way.

## Decisions
- **Tall blocks, low slows** (Rhea, 2026-12-06, 11:44 AM, the card's option, as recommended; design doc "Furniture"): tall, solid pieces (wardrobe, tall shelves, rack, forge, hearth and chimney, a tree's trunk) get a ring of walls that stops movement and limits sight; low pieces (tables, beds, benches, chests, troughs, crates, barrels, counters...) stop nothing, become difficult terrain and give cover, so a goblin can jump on the table. Rugs, hung things, things on a surface and small clutter (a chair, a stool, a bucket, a candle) get nothing.
- **Seen into, not past** (design doc, from Dungeon Alchemist's post rings and Survey Sheet's trunks): a tall piece's ring is Foundry's "limited" sight and light, so a line crosses one side and stops at the other. Sound passes furniture.
- **A thin tall piece against a wall leaves its square usable** (design doc, "Whole squares for a battle map"): shelves or a rack half a square deep or less keep their ring for sight but stop no movement, so a token can stand at them. Only one with its back to a wall counts as thin (it has a use side, `face`, and is thin across it); its ring is drawn at most 0.45 square from the wall, short of the square's centre.
- **A castle walk's alarm bell blocks** (0.9.0, Fable review 1 of the castle): the bell on its iron frame (`alarmbell`, a tall pillar not marked outside, since it stands on the walk) is a tall piece, so it blocks as a bell post does.
- **Cover sizes follow Rhea's trunk rule** (Survey Sheet 0.12.2, 2026-11-06): 3 ft across or more standard cover, less lesser. A tall piece's ring says standard too, as trunks do, because Visioner's own reckoning from walls gave greater cover behind most of them. A shrub slows and gives no cover (Survey Sheet's undergrowth is difficult terrain only).
- **Trunks as Survey Sheet draws them** (its trunk walls): under 0.42 ft radius (10 inches through; 0.75 ft until 0.12.1, when most trees of a young wood gave nothing) nothing, under 1.6 ft limited, from 1.6 ft solid; standard cover from 1.5 ft. The size comes from Survey Sheet's read of the land (`trunk`, radius in feet); a tree with no size gets 1 ft.
- **Whole squares for difficult terrain** (Angel's, 0.6.0): a square is slowed when its centre lies in the piece (inside the ellipse for a round piece; Foundry measures a token by its centre, and PF2e counts difficult terrain by squares), else the one square a small piece covers most when that is a third of it or more; a fence slows the squares it runs half a square or more through.
- **Fable review 1 (0.8.0):** the new kinds' roles: shaft, privy and bell post block; axle, grave and sluice are difficult ground.
- **Fable review 2 (0.8.0):** a hen coop blocks; a pigsty's low fence and mud are difficult ground.

- **Castles part 2, slice B:** the bigger castle's new kinds: a garderobe, a bakehouse oven, a pell and an archery butt block; a hall's table bench, the keep's well and a dog pen slow.
- **Castles part 2, slice C** (castle.md): a portcullis winch and a cauldron slow; `wallsInAFight(floor)` (exported, spread into `fightSummary`) names the gate (its two leaves once, with state and numbers), each portcullis (open or down, locked when barred, Hardness and HP, the DC to lift it and to climb it), the murder holes, and every arrow slit of a tower or gatehouse as greater cover (unverified: this module's reading).
- **A keep** (0.10.0): a pallet slows like a bed; a slit through a wall a square thick is one slit (its inner opening isn't counted).
- **0.14.0: what is in a window is said, not decided** (this module's own reading of the rules, unverified against their text): shutters with no pane let an arrow or a spell pass when they stand open; small panes and glass stop both, and sight passes. Whether a shutter stands open is the GM's to say. The Foundry walls a window writes are the same for every kind.
- **0.15.0: running water really slows** (found by sf-4): a millrace was in the roles' table as slow and in this doc since 0.8.0, but `fightOf` threw out every flat piece before it looked, so no race ever slowed a token. Now a flat piece with the slow part counts; the race and the spillway are the only two.

## How it works
- `ROLES` gives each catalogue kind "block", "slow" or nothing (a kind it doesn't name blocks when the catalogue calls it tall); `fightOf(piece)` its part: `role`, `moves` (does it stop movement), `sight` ("limited", "normal" or none), `cover` ("standard", "lesser" or none) and `shape` (the footprint, or a tree's trunk at its crown's centre; `round` for barrels, stumps, shrubs, trunks).
- `ring(shape)` is four wall runs round a rectangle or eight round a round piece. `furnitureWalls(floor, at)` writes them: a block's ring stops movement (unless thin) with limited sight and light; a low piece's ring blocks nothing at all. Every ring that gives cover carries PF2e Visioner's wall flag `coverOverride` (Visioner applies a wall's override whenever the line between the two creatures' centres crosses it, whether or not the wall blocks anything: read in its cover detector's wall-override check, 8.15.7). Flagged `part: "furniture"`, `piece` and `role`.
- `slowSquares(piece)`, `slowRects(floor)` (the floor's slowed squares merged into rectangles) and `slowRegion(floor, at)`: one region a floor, "Difficult terrain" (until 0.15.0 "Furniture: difficult terrain": a mill's water slows too), PF2e's `modifyMovementCost` with walk and travel 2 (PF2e tokens travel outside a fight); on a building with floors it is on that floor's level and elevation only.
- The writer (writer.md) adds the rings to each floor's walls and creates the regions with the stairs' ones, before the pictures. `buildPlace` answers `furniture: { walls, slowSquares }`; the Build notice says both.
- API: `fight`, with of(piece) and read(sceneId) (each floor's counts and every piece's part, for other modules such as Encounter Builder).

## How it works, 0.7.0
Rubble, sarcophagi, altars and pews are difficult terrain; statues, pillars and ossuaries block. Rubble always gives lesser cover. `stubSquares` puts the squares on both sides of each fallen stub into the difficult-terrain rectangles (ruin.md: a low wall is difficult terrain with standard cover).

## How it works, 0.8.0
The farm's pieces: stalls, bales, the plough, barrow, feed bin, well, cart and muck heap slow (all but the muck heap give cover); a hay stack in the barn and the haystack in the yard block.

The five kinds' pieces: a bar, bunks, the millstones and hopper, a race, a font, a hitching rail and a carriage slow; the gears and the water wheel block. A millrace lies flat but its running water is difficult terrain, so it slows and gives no cover (`NO_COVER`).

## How it works, 0.11.1
- 0.11.1: a brazier, an urn, a basket and the stump of a fallen stair are low pieces: difficult ground that gives cover (MG-26).
- 0.11.1: a furniture wall lying exactly on a square's middle line is written a twentieth of a square inside the piece (`offCentre`), so a token in that square is never shut in by walls that touch its centre.

## How it works, 0.14.0
- `fightSummary` gives `windows`: for each kind of glazing on the floor, how many windows and the words (`WINDOWS`). A window through a thick wall counts once (its inner opening is left out), a slit is told with the slits, a ruin has none.

## How it works, 0.16.0
- A strong part's wall is solid stone (strong.md), so `wallsInAFight` names `chokes`: each door's passage through it (one square wide on purpose, with its building, place and length; nothing Large or bigger gets into a guard tower, a wall tower or a keep that way, while a gate's own passage stays two squares wide) and `recesses`: how many one-square window and slit recesses a defender can stand in. This module's own reading, for the GM.
- Posts that hold a floor up (`post`) have a part of their own, `post`: they stand on the crossings of the grid, two feet across, and stop, slow and hide nobody, not on a diagonal step either; whoever stands behind one has lesser cover, as behind a thin trunk. (Until bug check round 76 their walls stopped every diagonal step past them.) The furnishing counts them as taking no square.
- A ruined tower's breaches (`breach`) are ways through the wall and not passages: `chokes` leaves them out.

## Checks
- (bc-8) {unit} Every piece laid is a kind the catalogue holds, with a drawing of its own, and every standing one has its part in a fight.
- (bc-11) {unit} A token can walk from outside into every room of every place, and no open square is shut in by the furniture.
- (bk-5) {unit} The race slows, the wheel and the gears block, and every new kind is in the catalogue.
- (fi-1) {unit} Every catalogue kind's part: tall kinds block, flat, hung, on-a-surface and walk kinds get nothing (but a millrace, which slows), the small clutter nothing; a thin rack stops no movement, a wardrobe does; a small barrel gives lesser cover, a shrub none.
- (fi-2) {unit} The squares a low piece slows (a table, a bed, a barrel in one square and across four, a fence, a piece at the map's edge) and their rectangles.
- (fi-3) {unit} Foundry walls and the region: block rings move 20, sight and light limited, sound none, standard cover; low rings block nothing and carry the cover; a round piece eight sides; whole pixels; the region on its level and elevation with walk and travel 2; none on a floor with nothing low.
- (fi-4) {unit} Trunks by size: none, limited, solid; lesser and standard cover; a tree with no size.
- (fi-5) {unit} Every brief (4 layout numbers each), with and without a cellar and two upper floors: no door's squares slowed or blocked, every room square a token can stand on still reached from the doors and stairs.
- (fi-6) {live} A building from the real Build button in PF2 Test: the furniture rings and the region are there on every floor's level; as Test Player with real drags, a token can't walk into a wardrobe or forge, can stand at thin shelves, can step onto a table and pays double for it; Visioner gives standard cover across a table and nothing in the open; a token behind a wardrobe can't be seen.
- (fi-7) {live} A building on a Survey Sheet spot: its trees' trunks are rings by size; a token can't walk through a trunk.

## Traps
- A creature standing on a low piece counts as behind it for Visioner (the line from inside the ring crosses it). The GM can set cover by hand; see Open items.
- A kind called slow in `ROLES` slows nobody if the step that reads it skips flat pieces (the millrace, 0.8.0 to 0.14.0). Test the squares Foundry is given (`slowRects`), not the table.

## Open items
- A creature standing on a table or bed gets cover from it against everyone (the line leaves through its own ring). A fix needs Visioner to know who stands where: look again if it matters in play.
- A token put by hand or by a script on a square whose centre is inside a blocking ring (a wardrobe, a thick trunk) is shut in it until moved with a teleport. Placement code can avoid those squares through the API's fight read.
- Encounter Builder doesn't read the API's fight read yet; it sees the walls and the region as any map's.
