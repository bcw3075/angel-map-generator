---
feature: farm
files: [scripts/farm.mjs, scripts/farmkits.mjs]
functions: []
dependsOn: [site, surroundings, furnish, floors, strong, yard]
since: 0.21.0
---
A farm built for what it grows or keeps: its barns, beast houses and stores, set round a trodden yard.

## Decisions
- **No one barn for every farm** (Rhea, 2026-12-22, asked whether one barn fits all; her spelling tidied): "Different barns for different purposes. One barn can't fit all farms." `grows` (`mixed`, `stock`, `hay`, `grain`) picks the buildings from `FARM_BUILDINGS` (surroundings.md); nothing said is a bit of everything.
- Two buildings no table asks for (`extra`, left out of the critic's C50): a tool shed on medium and large farms without a cart shed, a granary on a large mixed farm. A hay or stock farm has no granary: it threshes nothing. (Angel)
- **A threshing barn** has its cart doors facing each other in the long sides over a boarded floor, sheaves in the bays beside it and no stalls. Over six wide it has a row of posts each side. From seven deep up, corn in the straw stands stacked high between the posts on each side of the floor, so no spot sees the whole barn (the fight guard). No windows: the cart doors light the work. (the study; Angel)
- **What is measured and what is not**: only the threshing barn (five bays of 2 to 3.5 squares) comes from measured buildings. The cow house rests on a longhouse's byre end, the stall (`STALL`, 1.25 by 1.85) on a handbook of about 1900, the hay barn and the cart shed on nothing measured. (Angel)
- **Who ploughs has something to pull** (the Opus review of 0.21.0). A small mixed farm keeps a pair of oxen and a cow or two in a lean-to on the barn's gable, one frame with it; a small corn farm its oxen; a medium mixed farm two oxen in the cow house; a bigger corn farm has a stable. A humble farm keeps oxen beside its horse. (Angel, Rhea may overrule)
- Cattle **and sheep** have a sheepfold of hurdles by the beasts' buildings. (Angel, Rhea may overrule)
- A hay barn's hay is laid by its shell: one bay nearly full, one part used, the middle bay free for the wagon. It is boarded on three sides and open to the yard: open at its ends as well, the hay stood in the way in. Its hay stays in tied sheaves, though real hay was loose: the sheaf is the drawing the free painter paints right. (Angel)
- **A dairy only where there are cows** (Fable, round 113): `keepsCows` (surroundings.mjs) sets `brief.cows`, and the farmhouse gets a dairy, else a scullery; a small humble cottage has no room for one. A churn on a farm with no cow is a bucket of slops. (Angel, Rhea may overrule)
- **The yard's things stand where they are used** (Fable, round 113): muck by the way from the beasts' own door, never before great doors; the trough by the well where that door is far off; the cart beside the great doors; six squares clear before a hay barn's open side; the sty against a building or the yard's edge; the coop off the well. On 108 farms the muck is at most 8.5 squares from the door, the trough 12.6 from the well. (Angel)
- Two ricks, three on a medium stock farm, one on a small one: 2 squares wide on a small farm, 2.4 on others. (Angel)
- A farm left for years: hay and straw are grey heaps, the corn is mould, the plough is split, and grass comes up through the yard.
- The house looks to the lane, its back door to the yard. The cart shed stands on the lane and opens to it, not to the yard. Every other building is within ten squares of the yard. (Angel)
- An inn's stable and a manor's coach house take the same stalls in one row (`stallRow`): four to nine horses at an inn, three to seven at a manor, by size and means. (Angel; the plan, RP-8)
- The plough is drawn with handles, mouldboard, share, beam and wheel and stands put away in the barn or the cart shed: Rhea, 2026-12-24, on the old one: "that's a really bad picture of a plough".

- **The kitchen's things stand by the kitchen's own back door** (Fable, round 114): well, garden, coop and firewood went by whichever back door came first, up to 29 squares away in a big farmhouse. Every farm has a woodpile and chopping block, against the house wall. Nothing stands before a great door or a hay barn's open side; the cattle shelter turns its back to the yard's edge; the trough goes by the well where the stable is over 8 squares off. The inner corner of an L-shaped house counts as yard (`kit` in site.mjs took the house as one block, so its garden lay 15 squares off beside an empty corner: the bug check). Measured on 72 farms: well and garden 2 to 3 squares from that door as a rule, never over 7.3; on 108, three troughs 8.4 from the well, the rest nearer.

## How it works
- `farmParts({ size, grows })` lists the buildings; `farmShell(part, means, opts)` builds one as a shell of its own, `lie` along or up the map, `back` the side its stalls stand on; furnish.mjs then adds the kits of `farmkits.mjs`.
- `farmPlan` tries every order of the loose buildings in a far row and a near row and keeps the smallest, squarest map. `YARD_DEEP` is the yard between them, `RICKS` the ground behind for the ricks. A tool shed goes behind the stable only where that keeps it within ten squares of the yard.
- `farmYard` sets out the well, trough, muck heap, ricks, cattle shelter, cart, pigsty, coop and garden, each off the three squares before every farm building's door. The yard is a patch of trodden earth (`worn`), and a path that arrives at it has arrived.
- An open side is a row of `gap` openings, the middle one the way in (`front`). The prompt says it once with its posts (`walkWords`, place.md).

## Checks
- (fa-1) {unit} A threshing barn's cart doors face each other across a boarded floor with a clear way through, sheaves in its bays and no stalls; a cow house and a stable have stalls in rows; a hay barn is open to the yard, a cart shed to the lane.
- (fa-2) {unit} Every framed picture of a farm (4 `grows`, small and large, humble and grand) has a prompt the bridge takes, calls its yard the farmyard, and says an open side once with its posts.
- (fa-3) {unit} No room of a lived-in farm is empty: a stable's hayloft has its hay.
- (fa-6) {unit} A farm that ploughs has an ox or a horse; cattle and sheep have a sheepfold; a hay barn is a third to two thirds hay, with some on its floor; an abandoned farm's hay is all rotted.
- (fa-7) {unit} A dairy and a churn only where there are cows, muck by the beasts, water within reach, one dog's blanket and one broom, and nothing fresh on a farm left for years; well and garden within 8 squares of the kitchen's back door, firewood on every farm, a front to every cattle shelter, nothing before a great door.
- (fa-4) {live} {player} As Test Player on a large mixed farm: in by one pair of the barn's cart doors and out by the other; in at the hay barn's open side; up the stable's stair to the hayloft and down.
- (fa-5) {live} Built by the button for each of the four choices: the buildings are the ones the window named.

## Traps
- A stable's `loft` kit is shared with the old barn: removing the barn's kit emptied every stable's loft (found by the desk check, fa-3).
- An open side with no `front` opening makes a framed view complain that the floor has no front door.

## Open items
- A small farm's oxen have no plough: its barn has no free wall. A yard has no loose mess of its own yet.
- No size of the cow house, hay barn, cart shed or granary is measured.
