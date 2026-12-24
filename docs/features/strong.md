---
feature: strong
files: [scripts/strong.mjs]
functions: []
dependsOn: [place, furnish, floors]
since: 0.16.0
---
The solid stone walls of a strong place: a guard tower's, a wall tower's, a gatehouse's and a castle keep's, with everything cut into them, and the timber posts under a wide floor.

## Decisions
- **Real thickness** (the owner, 2026-12-22, asked whether castle walls should be drawn at their real thickness though the building grows: "Yes, there is no reason you can't make the size larger. Make the rooms the right size and the whole castle what it should be"): the rooms keep their size and the ring goes round them. Counted on the castle plans that carry a scale: a guard tower and a wall tower 1 square, a gatehouse 2, a castle's keep 1, 2 or 3 by the castle's size (`WALLS`). A ward's other buildings keep thin walls, and the curtain is what it was.
- **Released keeps stay** as they plan their own walls (keep.mjs, greattower.mjs); this ring is for the parts laid out as plain rooms.
- **A door through a thick wall is a passage one square wide**, on purpose: a strong place is held at its door. A gate's passage stays two wide.
- **Posts** (the owner, 2026-12-22, asked whether wide rooms should get posts: "Sure"): under every timber floor more than 6 squares across; never on a square, always on a crossing of the grid, each over a post, a wall or solid stone below. Two squares or more apart, and two or more from a wall (Fable reviews 71 and 73).
- **Fable reviews 71 to 73**: slits all round a great keep; the posts square, on a pale stone pad; a cellar's ring solid between its rooms; a garderobe set in the wall and dropping where the wall has a free outer face; the square inside every slit clear, so somebody can stand at it.
- **0.20.0: `two` asks for two rows of posts** where a room is ten or more across: a great lord's hall keeps a clear way of up to eight between them (`setPosts`).

## How it works
- `wrapRing(shell, R, T, options)` takes a furnished part whose rooms fill the box `R` and adds the ring, `T` squares thick, on every level. Solid runs are rooms nobody enters (`solid`, purpose `wallstone`); squares cut in are rooms with `inWall`; both carry `ring`. The outline's walls are written again round what was cut.
- What is cut in, in order: a gate's passage run on through the wall (`gateEnd`), rooms given in `cells` (a lock-up), doors (`wallpass`: the leaf at the outer face, a `gap` marked `way` at the room's), garderobes where T is 2 or more (a closet two squares along the wall, its door at one end and the seat round the turn), then windows and slits (an `embrasure` before each at T 2 or 3, its open side a `gap` marked `splay`; the window itself also stands in the room's line as `inner` at T 1, so the furnishing's rules see it). A window whose recess would run into a flue or another recess is left out.
- `drop(d, t)` scores a garderobe's place: the castle gives 100 to a face against the curtain or the hall and near the front door, and within four squares of the keep's well, a little to the front and to the way to a tower's door. Where every place scores 100, or the wall has none, the room keeps `CLOSE_STOOL` instead (a boxed seat over a pot). A row of pegs or a hanging makes way for a closet; `mendBare` puts pegs, a hanging or a basket where that left a wall or a corner bare.
- `clearSlits`, before the ring: what stands on the square inside a slit moves along its wall, or a small thing to another wall, by the furnishing's own rules (`illegal`) and leaving no corner bare; a bunk stays and its slit moves to the nearest clear square (`moveSlits`, not in a wall tower). A bench, table, desk or chair may stay: an archer shoots over it.
- An open top's room grows to the wall's outer face, its parapet there, and what stood against the parapet goes out with it.
- `setPosts(shell)` runs before the furnishing, which then goes round them (`post: true`, `bears: true`, 0.4 square across). The rows of all rooms are picked together, fewest posts first. A stable's row keeps three squares off the stalls' wall (`back`).
- `ringTower` is the lone guard tower; `ruinRing` lets part of a ring fall in a ruin (breaches, rubble, open to the ground).
- Below ground the ring's inside is stone wherever no room uses it.
- `setPosts` never sets a post at a door's corner, and prices every line of posts in a room past what its width wants, so an upper room's row doesn't come down as stray stumps where another choice stands. A grand small castle's three-floored keep can still hold a few.
- `ruinRing`: wide gaps before narrow, each on a side of its own, none straight across from another or within two squares of the door on its side.

## Checks
- (sg-1) {unit} Every ring is whole: each strong part's outer band is solid stone, a cut-in room or an opening's way, `WALLS` thick, on every level; each door and window goes right through.
- (sg-2) {unit} No strong part's room is smaller than in 0.11.1's geometry, but a small fort's watch room (six wide, so no post stands in it).
- (sg-3) {unit} Posts: none wanted at 6 across, some at 7; none nearer than 1.9 to another or 2 to a wall; each stands over a post, a wall or stone.
- (sg-4) {unit} No barrel, sack, chest, rack, shelf, crate or fire on the square inside a slit but in 3 of 100 at most (where the room has no better place).
- (sg-5) {unit} The prison: cells under a castle's keep only in a large town or a city; else one strong room with one locked door, over a pit with its trapdoor at a great castle. `HOT_WORK` is the rooms brief.mjs marks `hotWork`. (The garderobes: cs-19.)
- (sg-7) {unit} Round 76's bugs: castles of every size build in every settlement with nothing standing wrong (a post under which no cellar is dug stands on the ground, and none stands at a door's corner), no light lies in the stone, a post stops nobody, a fallen tower is broken in two places or more (three wherever the walls between its slits, corners and door leave room), none within two squares of the door on its side, and none is read as a passage.
- (sg-6) {live} As Angel and Test Player: a guard tower and a medium castle: a token walks through the wall at the door's passage, is stopped by the stone beside it, and sees out of a slit; a post stops nobody.

## Traps
- A castle has a cellar only in a large town or a city: a sweep on the default settlement never builds one. Sweep each size in a city too, through `problems` (bug check, round 76: every small castle there refused to build).
- A door's opening stands on the ring's OUTER face after the ring is set; the room's side has the `way` gap. A check that asks which rooms a door joins must follow the passage.
- `problems` with `quality: false` leaves out bare walls and corners: use the default to see them.
- The pictures of a set of wall towers are one picture turned: nothing of the ward, not even the wall stair's bay, may come within two squares of a corner tower.

## Open items
- The two released keeps draw their walls by their own code; they move here only if their models come out the same.
