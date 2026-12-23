---
feature: keep
files: [scripts/keep.mjs, scripts/greattower.mjs]
functions: []
dependsOn: [place, brief, furnish, floors, yard, frame, render]
since: 0.10.0
---
Keeps: a lone stone tower in its small walled yard, its own kind of place beside the castle.

## Decisions
- **A Keep is its own kind, not a castle** (Rhea, 2026-12-21, 10:37 AM: "there should probly be a difference between a Keep and a castle"): one great tower holds everything a household needs, floor over floor, and the yard round it only the beasts and the working sheds. A castle spreads the same rooms round a ward.
- **Real plans first** (Rhea, 2026-12-20): the layouts come from real tower houses: a vaulted ground floor of stores, the hall above it, the lord's chamber above that, one spiral stair in a corner, closets and window seats inside walls five feet thick, the fires one over another on one wall.
- **By means** (design): humble a plain rectangle (rough fieldstone, thatch, its door on the first floor up an outside timber stair); comfortable an L, a wing on one corner (cut stone, slab roofs); grand a Z, a tower on each of two opposite corners (dressed stone, slate).
- **Kept, worn, abandoned, crumbling, fallen**: a ruin is its own kept twin with the years taken off it, so its rooms, yard and wrecks lie where the whole keep had them.
- **Medium is a great tower** (0.11.0): one square block about seventy feet a side with walls ten feet thick, standing free in its yard, a spine wall across every floor. Large still builds the small tower house of its means; the palace keep is next.
- **No room without a way in the picture shows** (Rhea, 2026-12-22, on the painted tower house: "There is a room completely blocked in with no way of accessing it"; of the ladder and the working trapdoor: "that's an awesome idea"): the pit prison stays a pit under a trapdoor, with a ladder standing in it on the ground floor and a Change Level square under the trapdoor on both levels (`over` on the trapdoor, `stairRegions`). The rope is gone.
- **Choices made while planning the great tower, open to the owner**: chimney stacks stand tall outside the walls; a humble one is an old tower half shut up (one stair, one floor of lumber, no forebuilding); a second spiral joins the guard hall, the withdrawing chamber and the bower; the tower's door and the great spiral share a corner; the kitchen stands beside the hall while the bakehouse and brewhouse are in the yard; the spirals' heads are drawn without a roof; no gallery, moat or two-storey hall.

## How it works
`keepShell(brief)` picks the means' plan (`PLANS`), one of its yards by the layout number, and turns and mirrors the whole place (`turnPlace`). Every plan is drawn by hand in squares: the block and its wings (rings of solid stone one square thick), the spiral's squares, the lobby, the passages through the wall, the hearths, the high table, the garderobes, the window seats, the slits. Furniture whose place matters is planned (`fit`); the furnisher finds room for the rest.
- **Levels**: `ground`, `upper`, `top`, `fourth` (not when humble) and `walk`: the wall walk round the top behind its battlements, the caphouse over the stair and the tower's roof inside the walk. Every level stands on the same squares with the same spiral.
- **The yard**: the yard wall (`barmkin`), its gate, on the gate side a walk with its steps when the means allow, and the lean-tos against the wall (stable, byre, bakehouse, brewhouse). Each lean-to is its own building with its own frame; an end wall shared with the next one is drawn in both frames (frame.mjs `partOnEdge`).
- **The photograph** (render.mjs, only for a keep): solid masonry with cut stone on top, a thin rough yard wall, the yard seen from the levels above (`yardBelow`), one trodden track for all the paths (`pathSheet`; `keepPaths` lays each door's own near-shortest way to the gate, joining where ways run together), the flags and battlements of the yard wall's walk in every picture that shows it, battlements on the parapet, roofs in their own covering (`coverTex`), a pit prison darker than the rooms beside it, small windows shown as a pane in its frame at the wall's outer face.
- **Sight between the levels** (writer.mjs, castle.mjs `cullingFloors`): as a castle's, each level sees those below it, and every room, lean-to and gate passage is hidden from above by a culling floor, so from the walk the yard's tokens show and the rooms' don't.
- **The words**: `keepWallWords` (place.mjs) for the walls and `keepYardWords` (frame.mjs) for the yard. A window through the thick wall is two openings and is said once. The pit's hatch is in the vault overhead, so its floor's painter is not told of it; the ladder up to it is told and shown. A roof's covering comes from its label (roofsheet.mjs `coveringOf`).
- 0.12.0 (surroundings.md): the tower, its lean-tos and its rooms carry class, cover and span; what is built in the wall's thickness is `inWall` (`IN_WALL`), the halls span 8, the vaults say so.
- 0.14.0: a window seat's label says the same as its window's glazing (small leaded panes, or tall and glazed for a grand one). A keep's stone and roofs are its own; the country changes neither.

## How it works: the great tower (greattower.mjs)
`keepShell` hands a medium brief to `greatTowerShell`; the yard, the walls, the paths, the dressing and the ruin are the tower house's own code. Every number in a plan is a square in the tower's own frame.
- **The way in is on the first floor**: open steps at humble, else a forebuilding on the east face (stair, vestibule, a chapel over them). The basement has no outside door; its spiral is the way down.
- **Levels**: basement, guard hall (not at humble), hall with its kitchen, the lord's chambers, and a walk two squares wide round twin roofs with a lead gutter between.
- **Fires** stand under two outside stacks, the north rooms' and the south rooms'; a stack is solid below its first fire. A chamber on neither has a brazier. **Privies** all empty down one face (`keep.chutes`): nothing is kept or trodden under them.
- **Water**: a well shaft in the spine wall, with a niche on every floor but the lord's, and the yard's own well for the beasts and the brewing.
- **A flight longer than three squares** says how much of it is landing (`landing`, in squares; render.mjs), or two squares climb a storey and the rest lies flat.
- **A ruin** keeps its basement: a breach three squares wide, stairs in stumps, drifts of stone and great broken beams where the floors came down (what stood there is buried).

## How it works, 0.11.1
- 0.11.1: **a ruined tower's pit has a way in**: the wall between it and the vault beside it has fallen through, a gap with its stones on both sides, drawn in the photograph, told to the painter and walked through by a token. The vault over it has fallen, so no hatch is drawn there (it read as a slab lying on the pit's floor).

## How it works, 0.16.0
- The released keeps keep their own walls (`wallsOf`), and so do their gate and side towers: a standing exception to C45. Two yards of the comfortable tower house are laid in another order, the brewhouse between the bakehouse and the stable, and a rick, a byre's hay and a hay loft keep 4 squares off a bakehouse and a brewhouse (C53).

## Checks
- (bc-12) {unit} A ruined tower's pit is entered by a gap in its wall, with its stones on both sides, and the painter is told.
- (kp-1) {unit} Every means, condition and layout number 1 to 8 builds, with no problem the checks find.
- (kp-2) {unit} Medium and large keeps build too (large: the small tower house of its means for now).
- (kp-3) {unit} The tower has exactly one way in from outside: the first floor's door up the timber stair (humble), the ground's door in the angle (comfortable, grand).
- (kp-4) {unit} The spiral serves every level on the same squares.
- (kp-5) {unit} Every room on every level is reached (over doors, gaps and stairs from outside or the stairs).
- (kp-6) {unit} Every living room (hall, chambers, kitchen) has its fire, a light and a window or slit in its outside wall.
- (kp-7) {unit} The fires stand one over another on one wall, under the one stack that rises past every level.
- (kp-8) {unit} The top level has the walk round the wall's thickness, the caphouse over the spiral and the tower's one gabled roof.
- (kp-9) {unit} Beds and stalls never fall as the means rise (humble, comfortable, grand).
- (kp-10) {unit} The yard's things stand inside the yard wall and outside every building.
- (kp-11) {unit} No standing piece overlaps another, and none stands in a doorway's squares (a door, a gap, the yett).
- (kp-12) {unit} A brief gives the same place twice, byte for byte.
- (kp-13) {unit} The levels by means: four to the humble tower, five to the others; the yard wall's walk and gate by means.
- (kp-14) {unit} (T1-1) the tower's wall is solid stone a square thick, the yard wall a thin rough one, thick only under its walk.
- (kp-15) {unit} (T1-2) a grand yard is a tower house's, not a castle's: about 19 by 14 inside, two clear squares between the tower and any lean-to.
- (kp-16) {unit} (T1-4) the spiral is walled off from the rooms, with a door of its own on every level.
- (kp-17) {unit} (T1-5) a keep left empty looks it: no trodden paths, a dry trough, weeds, fallen gate leaves, toppled pieces; a ruin has broken yard walls and fans of stone.
- (kp-18) {unit} (T1-6, T1-9) every hall has its long board with a bench either side, a settle, a cupboard and a chest or board for the household.
- (kp-19) {unit} (T1-7) on the chambers' level no room but a passage is walked through to reach another chamber.
- (kp-20) {unit} (T1-8) the household has beds: the cook by the kitchen fire, the porter, the groom in the stable, the watch in a gate tower, a nurse.
- (kp-21) {unit} (T1-10) the hatch over the pit lies in the porter's closet, right over the pit's own.
- (kp-22) {unit} (T1-11) the muck heap lies by the yard wall near the byre, off the windows and six squares from the well.
- (kp-23) {unit} (T1-12) one well to a keep: the grand tower's own in its vault, the others' in the yard.
- (kp-24) {unit} (T1-13, T1-22) no lean-to stands against a slit of the ground floor (a window above looks out over its roof), and nothing tall stands before any slit or window.
- (kp-25) {unit} (T1-14, T1-15, T1-16) the working rooms are full: hay and a feed bin or pegs with the beasts, a dresser and a salting place in the kitchen, meal and casks in the store.
- (kp-26) {unit} (T1-17, T1-18) the lord's chamber has its press, desk, chest and a table with two chairs by the fire; the children's two beds and a table.
- (kp-27) {unit} (T1-19) a ruin's breach is three squares wide, through the main block's wall from the yard into its big room.
- (kp-28) {unit} (T1-20) no two garderobe chutes fall in one square, and none falls over a slit, a window or the outside stair.
- (kp-29) {unit} (T1-23, T1-24) a grand tower's two closets differ on every level, and no words contradict the place.
- (kp-30) {unit} (T1-25) the layout number moves the tower's corner, the gate's wall and the lean-tos: eight layouts, eight different keeps.
- (kp-31) {unit} Every level's words to the painter, whole and framed, are under the bridge's length, and name the yard wall where it shows (T1-1, T1-3).
- (kp-32) {unit} (T2-3, T2-4) a way two squares wide runs from the gate to the cart and to the muck heap.
- (kp-33) {unit} (T2-5, T2-7) the muck heap lies on the yard wall by the byre's door: a square off the tower, three off any window, four off the gate.
- (kp-34) {unit} (T2-6) the hall's long board runs away from the high table, never beside it.
- (kp-35) {unit} (T2-8) no strip too narrow to walk lies between a lean-to and the yard wall: it stands against the wall or two squares off.
- (kp-36) {unit} (T2-2, T2-9, T2-10) no timber or cloth stands whole in a ruin; the fallen gate leaves lie long in the gateway of an empty keep.
- (kp-37) {unit} (T2-11, T2-12) every bakehouse has its kneading table, out on the floor where the room is five squares across; the cows are tethered at a rail, the horses in stalls.
- (kp-38) {unit} (T2-13, T2-14) a ruin's fans of stone differ in size; a small keep is never called great; the roof level is the walk.
- (kp-39) {unit} (T3-1) nothing lies or stands on the trapdoor over the pit.
- (kp-40) {unit} (T3-2, T3-10) the cart stands off the muck heap or has two squares open before it; a hay rick keeps two squares off the tower.
- (kp-41) {unit} (T3-3, T3-4, T3-5) a ruin's yard is its kept twin's: what is left lies where it stood; the steps are a stump, no yett and no shutter is left.
- (kp-42) {unit} (T4-1, T4-4) a ruined bakehouse keeps its fallen oven; the bench by the tower has room for legs before it.
- (kp-43) {unit} (T4-2) a ruin's furniture indoors lies where the same keep had it while it was whole.
- (kp-44) {unit} (the tower's first drafts) a lean-to photographed alone is closed on every side: a wall it shares with the next one is in both frames.
- (kp-45) {unit} (the tower's first drafts) the painter's words: each window once, the roof's own covering, no hatch on the pit's floor, the stair in its turret, the walk under the open sky.
- (kp-46) {unit} The draft painter is told what a keep's pictures are: its rooms indoors in stone and voted on, its top roofs and never voted on, its yard a yard.
- (kp-47) {unit} (Independent review R2) Nobody walks off into the air: from the spiral, doors open, no level above the ground reaches the map's edge.
- (kp-48) {unit} (Independent review R3) The two leaves of the yard gate open the same way, into the yard or the gate passage.
- (kp-49) {unit} (Independent review R1, R4) From the walk what stands in a room below is hidden and what stands in the yard is not; a slit through the thick wall is one slit.
- (kp-50) {unit} (second drafts) Every yard door's trodden way to the gate is near the shortest there is.
- (kp-51) {unit} (the first painted tower house) Every building's own painting is laid whole up to the wall it shares with the next, no other building's painting reaches over it or over the yard wall, and every yard piece is whole in one painting.
- (kp-52) {unit} (Fable, the first painted tower house) The wing's little roof is hipped; a pit whose floor above still stands holds a heap of straw.
- (kp-53) {unit} (the second painted tower house) No bare ground shows between the paintings: just outside every building's walls, at its corners and at the yard wall's foot, some building's painting is laid.
- (gt-1) {unit} Every means, condition and layout number 1 to 8 of the great tower builds, with no problem the checks find, and none is the tower house.
- (gt-2) {unit} The tower stands free in its yard: two clear squares or more between it and the yard wall, and every lean-to.
- (gt-3) {unit} Its one door for living is on the first floor, off the landing or the vestibule, with the yett inside it; the yard reaches it only up the stair.
- (gt-4) {unit} Its spiral stairs stand in opposite corners, one from the basement to the walk, the lord's from the first floor up (none at humble), each on the same squares on every level.
- (gt-5) {unit} Its wall is solid stone two squares thick: from every big room's square at the wall the outside is at least two squares off.
- (gt-6) {unit} Its fires stand one over another under two stacks, and the well shaft on the same square of every floor below the roof but the lord's.
- (gt-7) {unit} Every big room has its light and its window, the hall and the lord's chamber and the kitchen their fires.
- (gt-8) {unit} The top is a walk two squares wide all round twin gabled roofs, a gutter between them joining its sides, a caphouse on every spiral.
- (gt-9) {unit} A ruin of it is its basement alone, open to the sky, entered by a breach three squares wide through both thicknesses of the wall, its stairs stumps.
- (gt-10) {unit} Every level's words, whole and framed, are under the bridge's length, speak of ten feet of wall and never of a floor of walltop; an abandoned one lays no table.
- (gt-11) {unit} The layout number moves the gate, the lean-tos and the way the tower faces: eight layouts, eight different places.
- (gt-12) {unit} Its privy chutes all come down one face, and nothing is kept or trodden at their foot; its hay rick stands three squares off the muck.
- (gt-13) {unit} (Fable's second look) the entry stair's treads run its whole length but one square, no privy stands over another, every bedroom kept warm has a fire or a brazier, the yard has its own well, and the hay rick stands off the brewhouse and the bakehouse.
- (kp-54) {unit} (Rhea, 2026-12-22) Every room is one a token can get into, in a ruin too (0.11.1); a standing tower's pit prison has its ladder, shown to the painter, and one Change Level square under its trapdoor on both levels, free of furniture.
- (bc-19) {unit} A ruined tower's pit has no hatch lying on its floor.
- (kp-63) {live} {player} As Test Player: from the porter's closet down through the trapdoor into the pit, and up again.
- (gt-60) {live} A great tower built as Angel by the button: every level, both spirals, the entry stair and the walls where the model has them; as Test Player, in by the entry stair and up to the walk.
- (kp-60) {live} A tower house built as Angel by the button: five levels, the spiral one Change Level region over all of them, the walls, slits and doors where the model has them; one painted.
- (kp-61) {live} {player} As Test Player: in at the gate and the tower's door, up the spiral to the walk, stopped by the walls and the parapet, seeing over the parapet into the yard.
- (kp-62) {live} Rhea's look at the painted tower house.

## Traps
- Before a release compare every word sent to the painter with the last release's, kind by kind: a changed word is a changed key, and a stored painting that can't be found is paid for again (0.11.0: `mainFloor` left out solid stone for every kind and changed a castle's words).
- A gable only two squares wide, painted, is two flat strips: a pair of cellar hatches. Four slopes (a hip) read as a roof. A room with nothing in it is painted as an unfinished hole (the pit): give it one thing that says what it is.
- The buildings stand wall to wall, so a frame's soft two-square margin faded grass over its neighbour's edge and over the yard wall: laid by `keepOff` now (frame.md, 0.10.0). Judge the joined picture: each building's own photograph looked right. A cut on both sides of a corner leaves neither painting there (the second painting's pale chips): one side must always own the strip (kp-53).
- What the free painter made of the first photographs (2026-12-22), each a drawing fault: a ring round a black disc is a well (the brewing copper); a red square with a fire is an open hearth (the oven); a flat brown block on a pallet is a pit; a dark slab across a doorway is a trough; thin black joints on a round disc are a cart wheel (the spiral); two flat striped fields are a deck (the roof); hard-edged square paths are a stone platform.
- A slope shaded from dark eave to pale ridge on both sides reads as a barrel: give each slope one even tone, one lighter than the other. A lean-to has one slope alone, and there an even tone reads as a deck: it runs pale at the wall to dark at the eaves, its shadow on the low side only.
- Words that name something the photograph doesn't show (the yard wall's walk) get it painted wrong or not at all: draw it, or don't say it.
- Strands fanned out from one middle read as a bush, not hay.
- A strip laid under the height of the room floors (0.05 ft) is never seen: the portcullis's and the yett's slot lay there until 0.10.0.
- The whole third floor's words are within 100 characters of the bridge's 8,000 at comfortable: shorten something before adding a sentence (kp-31).

## Open items
- The palace keep (large) is not built. The great tower has no moat, no two-storey hall with a wall gallery and no altar recess.
