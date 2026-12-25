---
feature: ranges
files: [scripts/ranges.mjs, scripts/trades.mjs, scripts/greathouses.mjs]
functions: []
dependsOn: [brief, surroundings, floors, furnish, yard, frame]
since: 0.18.0
---
Homes and trades as ranges: a house, a farmhouse, a miller's house, and since 0.19.0 a smithy, a shop, a mill and a tavern, and since 0.20.0 an inn and a manor, is one or more long narrow parts, each one room deep under its own roof, planned from who lives there and where it stands.

## Decisions
- **Wings, not a square block** (the owner, 2026-12-22: "Sure, that makes since to me", asked whether big buildings should be ranges each with its own roof): a home is never two rooms deep under one roof (check C42).
- **No hallway in an ordinary house** (the owner, 2026-12-22: "Yes, that makes sense to me"): rooms open off each other; upstairs only a landing or a stair chamber (check C43). It replaces the old "never reached through a bedroom" upstairs: one chamber of a floor may be the way to the next, never the best bed.
- **Floors by the family and the farm** (the owner, 2026-12-22): "By the household" is the floors' first choice. A small family has one floor and a sleeping loft; a family of several generations an upper floor, a wing and an added room or lean-to; two upper floors only in a large town or a city. A number the GM picks is built as picked, and one line says what would be usual. A brief saved before 0.18.0 is read as picked, so its place keeps the floors it had.
- **A poor home is 5 squares deep**, not the 3 to 4 of the excavated cottages, so a fight fits. Picked by the project's coordinator (2026-12-23), not by the owner, because it is easy to change: `DEEP.humble`.
- **Four programmes** (`programmeOf`; the sizes in squares are the builder's own, only the pattern is from the study): a **cottage** (a poor small family's small house: the main room and an inner room), **three** rooms in a row (kitchen, main room, the parlour with the best bed; the store under a lean-to), **grown** (the same with a wing behind for the dairy and the old folks, and a chamber or lean-to at the gable), **town** (parlour and hall in front, the kitchen in a wing behind; every rich home too; a small or medium town house that isn't rich has them in one line).
- **The loft is boarded off** (0.18.0, the builder's): it stands over one end room and its inner edge is a wall, not an open rail, so nobody on it sees or shoots into the room below, or is seen from it, but by the ladder. The brief's question, whether a level with an open edge can use a castle's sight settings, does not arise; a loft open to the hall would have to settle it first (writer.mjs gives those settings to castles and keeps only).
- **A humble house in a town** is the town programme at 5 deep, with a store where the rich have a scullery and a servants' chamber. **A farm by a town** still stands in its own fields, so it follows the country programmes unless its owner is rich. **A small family on a large farm** keeps its loft, and the hands sleep in a wing behind, not in the family's loft (the builder's).
- **One great stack between the two heated rooms**, fires back to back (the study's farmhouse of 1609); a cottage's stands at its gable. One upstairs chamber beside it has a small fire of its own in a home that isn't poor (the study's house had one).
- **A house of two upper floors is 6 deep** (`DEEP.tall`): the second flight stands along the other wall.
- **No plan over 24 squares a side**, so a lone home's map stays within 30 with its yard; a farm's hands may have a chamber at the gable besides (27 at most, inside a farm's bigger map).
- **The main room of a large family is nine squares long or more**, so its table seats eight or more; the rest sit by the fire (the builder's).
- **A rich farm has its dairymaid** beside its hands, and a home that isn't poor a maid in the garret or in a closet by the stair (the builder's).
- **Left out: the lobby by the stack** (a front door into a small lobby against the great stack, a winding stair beside it; real, about 1609). The plan offers it as a variant for one house in three at most. It makes the front door a one-square queue, so it waits.
- **A town house stands gable end to the street** (Fable's reviews 2 and 5; the builder's numbers): a poor one, and a small or medium one that isn't rich; the others show the street their long side. So do three village houses in ten that aren't rich. Never a farm, a house that is part of a site, or one alone in the wilds. Its front door is in the passage at its side, as strip houses had it (`plan.turned`).
- **A front workroom**: a poor town house with a room to spare on the street, and three small comfortable households in five, work at home there (cloth and wool), and the room has its own door to the street for customers.
- **One passage for both doors** when a town house has its store at the end: the kitchen's fire takes the far side, its door the front door's.
- **A farm's hands have their own door** to the yard, and the family doesn't go through their room.
- **A chamber more, not a corridor**: a home with no maid has a stair chamber in half the layouts, a landing and a closet in the rest; a poor home's closet is a store, not linen.
- **0.19.0: a trade is its workshop's range and its home's** (`tradePlan`, trades.mjs), in line or at a right angle, never side by side. The smithy's workshop and the shop's floor are 6 deep and longer (`long` 2.7 at most), so they keep their squares; the walk-in shop stays (the owner's, 2026-12-22). A door between forge and home is allowed.
- **0.19.0: the mill is one range 6 deep**, its store in line with the mill room, so its one-room upper floors are within the span. A windmill is a square stone tower with its cap; a round tower or a post mill is not built (the builder's; named to the owner as a gap).
- **0.19.0: the tavern** (kind `tavern`): a taproom 5 to 6 wide and as long as its tables need, a bar with its casks, a kitchen, the keeper's room; no guest rooms, no stable. It is a dwelling, so its floors follow the household as a home's do.
- **0.19.0: every length of a trade is the builder's own**, the forge's hood and the size of its bellows with them: no source of the study gives one.
- **0.19.0: a smithy's wide door stands to one side** of a front over 6 squares, and in a front of 8 the forge takes the other end, so nobody walks in at the fire. In a gable end six wide the leaves stand in the middle and the forge at the side. The slack tub, a low thing, may reach half a square into the line there (4 in 150).
- **0.19.0: a small smithy can have two upper floors**: they stand over its home's range (it was refused before).
- **0.19.0: the way out behind is the workshop's or the shop floor's** where the home has no kitchen or store to give one and its front door is in the only wall left: two doors side by side in one wall looked like a mistake.
- **0.19.0: a stair bay six squares wide or more is a stair chamber**, never a landing: seven squares of landing is a hallway.
- **0.20.0: an inn is its ranges round a yard** (`greatPlan`, greathouses.mjs). Small: one range (kitchen, common room, the keeper's room), the ale store under a lean-to, the guest rooms off a hallway upstairs. Medium: a guest range and the common room's own range, an L. Large: a back range behind them, a U, with a brewhouse and a back court. The guest rooms open off a hallway that stands over a covered walk (`undergallery`), posts along its open side; most have a gate bay with a chamber over it (`cartway`).
- **0.20.0: a manor is a hall between two wings**: the great hall open to its roof, the screens passage at its low end with the front and the back door, the family's wing at the high end (parlour, study, great chamber over), the service wing at the low end (kitchen, pantry or dining room, servants over). Its front is alike each side only when it is rich; the front door stays at the screens' end either way.
- **0.20.0: the hall's and the common room's sizes are real ones** (`HALL`, `COMMON`): 6 to 9 across for a hall, 12 for a great lord's with its rows of posts. Rhea chose it (2026-12-24, card: "Real sizes, as built now", over about a third bigger or bigger only in large houses); the two tables are the one place to change.
- **0.20.0: how two great rooms join is one constant** (`JOIN`): a pair of doors two squares wide. Rhea chose it (2026-12-24, card: "Double doors, two squares wide", over an open archway or single doors).
- **0.20.0: a small inn's guest rooms are reached by an outside stair under the gallery**, so nobody passes behind the bar; the bigger ones have a stair hall as well.
- **0.20.0: who sleeps where in a manor** (nine rounds of review): the lord over the parlour, his guests over the study and his children and their nurse near him, on the family's stair; the servants on their own over the kitchen, a dormitory only in a rich medium or large house. An upper floor more brings more family rooms and stores, not more servants.
- **0.20.0: a front door and a garden door never open on a table's end**, and the kitchen's garden door never beside a window.
- **0.20.0: servants share wide beds**, two to a bed, in rooms over the kitchen; a great house's household is its family and its servants (surroundings.mjs `householdOf`).
- **0.20.0: firewood stands dry under the gallery**, not in the open yard, where there is one; the inn's kitchen garden is in the back court.
- **0.20.0: a large manor's service wing** (Fable's first look at the finished set): the servants' hall stands behind the kitchen with its own fire and its own back door; a lean-to along the wing (`outshot`) holds the larder, reached from the kitchen, and the steward's room, reached from the service stair hall and by a door of its own that callers use. No upper window looks onto a lean-to's roof; the servants' landing beside it is lit by its lantern.
- **0.19.0: left for later**: a city plot (a narrow front, the neighbours' walls) is the small-town build's; the striker's bare stump waits for the next drawing pass.
- 0.21.0: `deepenYard` makes a lone house's yard five squares deep on its back door's side (yard.md); a farmhouse, being part of a site, keeps its own.

## How it works
- `homePlan(brief, rand)` gives rooms, ranges, the stack, doors, flights and the loft from the building's own corner; brief.mjs `shellFromBrief` sets it down (a kind with `layout: "ranges"`), then lays doors, windows and walls as for any building. Half the layout numbers are mirrored.
- `turnHome` lays a built home end-on: across and down change places in every room, wall, piece, stair and light, before it is furnished; it adds the deeper back yard (`extra`) and the street gable's windows and workroom door.
- `homePaths`: the front path, a path from each other outside door to an edge, and the trodden ground by the back door. A broad town house's court is the largest clear rectangle behind its front range that its back door opens on; with none, a patch by the door.
- `standsOn(building)`: the rectangles a building stands on, its ranges or its one box. Paths, yard pieces and the checks keep clear of those, so a wing's nook is open ground.
- `floorsFor(brief)` is what a household builds, `floorsWords` says it, `unusualFloors` is the notice when a pick differs.
- `stackPieces`: the chimney in the wall between two rooms (`between`, said in the painter's Chimneys line) and a fire each side.
- `homeFloors`: the loft (a level over one end, by a ladder stair) or the upper floors over the front range only; the lower ranges show as roofs beside them. A stair with no window gets one, over its own flight when no other square is free.
- The range's `form` is its roof: gable, hip for a rich home's front range only (a hipped wing would slope down against the taller range it runs into), `leanto` without a ridge.
- `tradePlan(brief, rand)` (trades.mjs) answers as `homePlan` does: rooms, ranges, the home's stack, doors and flights. brief.mjs reads `home.trade` for what differs: the wide door's place, the fire's wall (never the road's side of a turned plan), the back door and the last-resort window.
- `greatPlan(brief, rand)` answers as `homePlan` does, with more: `outs` (every outside door and open side), `fires` (the stretch of wall each fire takes), `pillars` (the walk's posts), `flights` and `levels` (the upper floors' rooms, drawn with the ground's). `settle` puts its corner at 0, 0 and mirrors the whole plan. `greatFloors` builds the levels over the tall ranges only.
- A `walk` post stands where four squares meet and takes none; the place's checks and the painter's list leave it out, and the prompt says the walk's open side once, with its posts counted.
- A great house's ground prompt can pass the bridge's 8,000 characters: place.mjs `tightly` says it in fewer words before anything is left out.
- A trade's children's chamber stands against the young couple's wing when the household needs both: no strip a square wide between them.

## Checks
- (hm-1) {unit} A home is one or more ranges, each one room deep under its own roof, its rooms filling them; the front door into the main room, a way out behind, no plan over 24 squares.
- (hm-2) {unit} A household's floors: a loft over a small country family, an upper floor for a large one or in a town, two in a city for a large one; each lower range shows its roof beside them; the fires' one stack goes up through every floor.
- (hm-3) {unit} Everyone in the household has a bed, and a home whose GM picked no upper floor has one at least, in a town too; the two fires stand back to back on one stack in the wall between their rooms.
- (hm-4) {unit} Round the wings: a path at every outside door, firewood on a wall that isn't the front, the privy behind, nothing standing in a range.
- (hm-5) {unit} What the reviews asked of every home: a kitchen has a window and a way out (its own, or its dairy's or store's), a wing's roof runs into its range, the privy stands clear of the well and has a way to it, every room but a store has a window (cellar steps that take a room's only one leave it another), a front workroom has a door to the street.
- (hm-5b) {unit} A small home of any layout takes a cellar: its steps go down from the kitchen, the main room or, last, the inner room.
- (tr-1) {unit} A smithy, a shop and a tavern are ranges six deep at most, each under its own roof; the work range has its own wide door on the road and the home its own front door.
- (tr-2) {unit} A smithy works: a forge with its stack, bellows, anvil, tub and coal in every one; the forge and the anvils off the wide door's line, the tubs too but in a gable end six wide.
- (tr-3) {unit} A tavern serves: a bar with its casks within reach, six places to sit or more, none behind the bar, and a fifth of its squares wholly clear.
- (tr-4) {unit} A trade's household all has a bed where the floors are its own choice, its main room has daylight, and nineteen shops in twenty have shelves by the counter.
- (tr-5) {unit} A mill is one range: every way in walks to every other round the axle, and the hoist has its trap and its landing.
- (tr-6) {live} {player} As Angel with the real button a smithy, a shop and a tavern are built, the tavern by the notice's button; as Test Player with real drags in by the wide door, behind the counter or the bar, through to the home and out behind.
- (gh-1) {unit} An inn and a manor are ranges one room deep; the common room or the great hall has its own, open to its roof, with posts; the front door opens into the common room or the screens passage.
- (gh-2) {unit} The covered walk has only thin posts on its open side, the kitchen and the hallway give on it, and the cart gate leads to it.
- (gh-3) {unit} The high table stands away from the screen, the screen has two ways, the kitchen is apart from the hall, and each wing has its stair.
- (gh-4) {unit} Everyone of the household has a bed.
- (gh-5) {unit} The painter's words of the biggest ones fit the bridge's length and still name every room.
- (gh-6) {live} {player} As Angel with the real button an inn and a manor are built; as Test Player with real drags in by the front door, through the hall or common room, out to the yard under the gallery and between its posts, up each stair by Change Level and down.
- (gh-7) {unit} A large manor's servants eat in a hall of their own and its steward has a room, each with a way out; no upper window looks onto a lean-to's roof.
- (gh-8) {unit} In an inn's stable and a manor's coach house nine stalls in ten stand along the long walls, and a coach stands square behind the middle of its doors.
- (hm-6) {live} {player} As Test Player with real drags through a home with a wing and a loft: in by the front door, out by the back, up to the loft by Change Level and down.

## Traps
- The bounding box of a home with a wing holds open ground: use `standsOn`, never `box`, for "is this inside the house".
- A farm's farmhouse carries its hands and farm facts on its own brief (`farm`, `hands`), set by site.mjs.
- A fix to homes is walked on fresh random ones (every size, means, household, settlement), never only on the ones that showed the fault: four faults of 0.18.0 were in the fixes themselves.
- "Rather there than not" is a preference, not a filter: a rule that dropped every place in the door's line left one smithy in ten with no forge (0.19.0, code review). Sort the bad places last, and check that the work's own piece is there.
- Moving a wide door is walked again for every plan (long front, front of eight, gable end six wide): the move that cured one put another's door before the forge (0.19.0).
- "On a stack" means its own stack: a check that took any stack in line passed cold hearths for two reviews (0.20.0).
- Upper windows make way for a chimney before the furnishing, never after: a fire that finds no wall is simply left out (0.20.0).
- A new kit's labels are read at once as a ruin's and as a house left for years: iron "rotted", a ham stayed fresh (0.20.0; bc-9).

## Open items
- The lobby by the stack with a winding stair (above).
- The room sizes, the number of maids and hands and every length are the builder's own numbers.
