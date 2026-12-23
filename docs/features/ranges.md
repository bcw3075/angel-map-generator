---
feature: ranges
files: [scripts/ranges.mjs]
functions: []
dependsOn: [brief, surroundings, floors, furnish, yard, frame]
since: 0.18.0
---
Homes as ranges: a house, a farmhouse and a miller's house is one or more long narrow parts, each one room deep under its own roof, planned from who lives there and where it stands.

## Decisions
- **Wings, not a square block** (the owner, 2026-12-22: "Sure, that makes since to me", asked whether big buildings should be ranges each with its own roof): a home is never two rooms deep under one roof (check C42).
- **No hallway in an ordinary house** (the owner, 2026-12-22: "Yes, that makes sense to me"): rooms open off each other; upstairs only a landing or a stair chamber (check C43). It replaces the old "never reached through a bedroom" upstairs: one chamber of a floor may be the way to the next, never the best bed.
- **Floors by the family and the farm** (the owner, 2026-12-22): "By the household" is the floors' first choice. A small family has one floor and a sleeping loft; a family of several generations an upper floor, a wing and an added room or lean-to; two upper floors only in a large town or a city. A number the GM picks is built as picked, and one line says what would be usual.
- **A poor home is 5 squares deep**, not the 3 to 4 of the excavated cottages, so a fight fits. Picked by the project's coordinator (2026-12-23), not by the owner, because it is easy to change: `DEEP.humble`.
- **Four programmes** (`programmeOf`; the sizes in squares are the builder's own, only the pattern is from the study): a **cottage** (a poor small family's small house: the main room and an inner room), **three** rooms in a row (kitchen, main room, the parlour with the best bed; the store under a lean-to), **grown** (the same with a wing behind for the dairy and the old folks, and a chamber or lean-to at the gable), **town** (parlour and hall in front, the kitchen in a wing behind; every rich home too).
- **A humble house in a town** is the town programme at 5 deep, with a store where the rich have a scullery and a servants' chamber. **A farm by a town** still stands in its own fields, so it follows the country programmes unless its owner is rich. **A small family on a large farm** keeps its loft, and the hands sleep in a wing behind, not in the family's loft (the builder's).
- **One great stack between the two heated rooms**, fires back to back (the study's farmhouse of 1609); a cottage's stands at its gable. One upstairs chamber beside it has a small fire of its own in a home that isn't poor (the study's house had one).
- **A house of two upper floors is 6 deep** (`DEEP.tall`): the second flight stands along the other wall.
- **No plan over 24 squares a side**, so a lone home's map stays within 30 with its yard; a farm's hands may have a chamber at the gable besides (27 at most, inside a farm's bigger map).
- **The main room of a large family is nine squares long or more**, so its table seats eight or more; the rest sit by the fire (the builder's).
- **A rich farm has its dairymaid** beside its hands, and a home that isn't poor a maid in the garret or in a closet by the stair (the builder's).
- **Left out: the lobby by the stack** (a front door into a small lobby against the great stack, a winding stair beside it; real, about 1609). The plan offers it as a variant for one house in three at most. It makes the front door a one-square queue, so it waits.

## How it works
- `homePlan(brief, rand)` gives rooms, ranges, the stack, doors, flights and the loft from the building's own corner; brief.mjs `shellFromBrief` sets it down (a kind with `layout: "ranges"`), then lays doors, windows and walls as for any building. Half the layout numbers are mirrored.
- `standsOn(building)`: the rectangles a building stands on, its ranges or its one box. Paths, yard pieces and the checks keep clear of those, so a wing's nook is open ground.
- `floorsFor(brief)` is what a household builds, `floorsWords` says it, `unusualFloors` is the notice when a pick differs.
- `stackPieces`: the chimney in the wall between two rooms (`between`, said in the painter's Chimneys line) and a fire each side.
- `homeFloors`: the loft (a level over one end, by a ladder stair) or the upper floors over the front range only; the lower ranges show as roofs beside them. A stair with no window gets one, over its own flight when no other square is free.
- The range's `form` is its roof: gable, hip for a rich home, `leanto` without a ridge.

## Checks
- (hm-1) {unit} A home is one or more ranges, each one room deep under its own roof, its rooms filling them; the front door into the main room, a way out behind, no plan over 24 squares.
- (hm-2) {unit} A household's floors: a loft over a small country family, an upper floor for a large one or in a town, two in a city for a large one; each lower range shows its roof beside them; the fires' one stack goes up through every floor.
- (hm-3) {unit} Everyone in the household has a bed; the two fires stand back to back on one stack in the wall between their rooms.
- (hm-4) {unit} Round the wings: a path at every outside door, firewood on a wall that isn't the front, the privy behind, nothing standing in a range.
- (hm-5) {live} {player} As Test Player with real drags through a home with a wing and a loft: in by the front door, out by the back, up to the loft by Change Level and down.

## Traps
- The bounding box of a home with a wing holds open ground: use `standsOn`, never `box`, for "is this inside the house".
- A farm's farmhouse carries its hands and farm facts on its own brief (`farm`, `hands`), set by site.mjs.

## Open items
- The lobby by the stack with a winding stair (above).
- The room sizes, the number of maids and hands and every length are the builder's own numbers.
