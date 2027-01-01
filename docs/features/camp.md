---
feature: camp
files: [scripts/camp.mjs, scripts/campdraw.mjs, tools/test/camp.mjs]
functions: []
dependsOn: [brief, place, render, fight, writer, yard, paint, window]
since: 0.21.1
---
A camp in the open: the first kind of place with no building. Shelters round a trodden middle and a fire, on ground of its own: a wood or a clearing, a bank of loose earth behind it, lookouts and traps before it.

## Decisions
- **A camp is a kind the window offers, built like any other** (Rhea, 2026-12-29: "we need to teach ... the map generator how to build the camp and make it look right"). It is no building with the walls left out: `OPEN` stands beside `BUILDINGS`, since no rule for rooms, floors or roofs fits it, and `place.open` marks one.
- **Four questions of its own**: the fire (burning, cold), what is behind it (open ground, a steep bank), the watch (nobody; lookouts' trees and traps) and whether it lies in a wood. The means are its shelters: brush lean-tos and leaf beds, canvas tents, tents round a big one. In use, or left weeks ago: a camp doesn't crumble. (Angel, Rhea may overrule)
- **Sizes**: about four sleep in a small one (24 by 18 squares), ten in a medium one (36 by 27), sixteen in a large one (40 by 30). Every map is four by three, a shape the painters paint whole. (Angel)
- **Painted whole, once**: no frames and no look piece by piece. A wood's floor is bare nowhere, so leaves, moss and twigs would each count as something added and buy a second painting for nothing. The GM is told to look for himself or herself. (Angel)
- **The traps are the GM's.** `place.traps` holds where each is and what sort: rattles, trip-lines, warning strings, snags, one or two spiteful ones. Every way in is shut from thorns to thorns: the gap in the barrier by a trip-line with a pit a step behind it, each side lane by a rattle, a snag and one worse thing (a pit in the west, a log in the east). The lanes stay open on purpose, as bait (Rhea, 2026-12-29: "the two side passates should be heavly traped aswell"). With a bank and brambles no line of squares gets past them all (`freeLine`); a hole left between two mounds gets a mound of its own. They are written as regions only a GM sees, never drawn and never said to a painter: a painted trap is a trap every player finds. (Angel)
- **A bank of loose earth is greater difficult terrain**, up it or down it: three squares' cost a square. Only a lookout's scrambled way with its rope says where the camp's own people climb. (Angel, by the terrain rules)
- **Every drawing carries its own light** (`campdraw.mjs`): bare trees, bark and brush on flat sheets, from above, light from the north-west as everywhere else in the module. Models of twigs read as sticks from above; drawn ones read as trees.
- **What the picture reviews taught** (rounds 117 to 121, 123 and 124 in the ledger): a bank with an even edge is a road, so it is bitten back in bowls with spilled fans below them; a pot that fills a ring of stones is a well; roofs of leaves are netting in a bare wood; a ring of even shelters was planned by nobody, so two crowd together, one is turned away and one sags; a barrier across open ground guards nothing, so only a camp in a wood has one; and brambles, roofs, barrier and firewood must not share one brown. Nothing in the camp may hint at a trap (round 123): no sharpened stakes, no rope ending in a ring. A lookout's tree keeps living limbs over his platform, or it is a sawn stump with a pallet on it, and pale bark is held dark, or it is coral (round 124).
- **The painter gets the picture out of focus** (`render.mjs` `photograph`'s `soft`, 5 pixels of 64 a square; writer.md). A camp's drawings already look finished, so Google, sent them sharp and asked to repaint a render, handed the drawing back almost as it was, with old words and new, on two of its models. Softened, with words that say the plan decides where things are and never how they look, it painted a real place and moved nothing (five paid pictures of one camp, one layout: a strong lead, not a count). The map, a practice painting and a stand-in show the sharp one (`ask.sharp`). (Angel)
- **Season**: bare trees in bud in early spring, leaf in summer, evergreens always. The land's own season when it stands on a spot, else the world's date, and it is read before the layout so that trees and words agree.

## How it works
- `campBrief(b, out)` fills a camp's own part of a brief; an empty camp is cold and unwatched. `campPlace(brief, land, season)` lays it out: bank, middle, way in, fire, shelters and beds (each with the ground before its mouth), stores, brambles on the flanks, the barrier, the lookouts' trees, the wood. The layout number moves the gap in the barrier, the fire, the stores' side, the lanes and the rear lookout.
- `place.camp` keeps what the drawing and the fight need: the middle, the way in, the bank's lip and foot, the climb, the posts and the lanes through the brambles. `floor.steep` lists the bank's squares; the floor's zones are its named parts.
- `campProblems` is its check, called by `placeProblems` and `briefProblems`. `campPrompt` is what the painter is told; `campRead` and `campFightWords` what a GM and the Encounter Builder are.
- The writer makes a region of the bank ("Steep loose slope") and one of each trap ("Trap: ..."), both for the GM's eyes.
- **0.21.2**: campdraw.mjs also holds an old road post's drawings (slates, the rubble slope, the pits, the torn root plate, roots through a vault and the rest: roadpost.md). A trunk may taper (`taper`), and its light stays in the north-west when the plan is turned round. A piece's own `lift` wins over its drawing's (a trunk that lies over wall stones).

## Checks
- (cp-1) {unit} Every camp of every size, shelter, state and seed stands by its own rules, on the size its brief says, and the same brief gives the same camp.
- (cp-2) {unit} A brief keeps only what a camp has; an empty camp is cold and unwatched.
- (cp-3) {unit} A bed for everyone said to sleep there, the fire clear of every shelter, nothing standing in the way in.
- (cp-4) {unit} A watched camp in a wood has a lookout before it on each side, a barrier that runs into the brambles, and lanes that are open.
- (cp-5) {unit} The traps are near the ways in, are never told to the painter and are never drawn.
- (cp-6) {unit} Every thing a camp may hold has a drawing, a kind and a part in a fight.
- (cp-7) {unit} The painter's words fit the bridge, name every heap and shelter with its place, and speak of a slope only when there is one.
- (cp-8) {unit} Painted whole and once: no frames, one picture counted.
- (cp-9) {unit} The bank costs three a square, and nothing else does; no square is in two regions.
- (cp-10) {unit} The fight read has named parts, with room in the middle.
- (cp-11) {unit} On the land's own spot it has that land's trees, season and ground, and a wood's floor.
- (cp-12) {unit} "Describe it" knows a camp and reads only its questions.
- (cp-13) {unit} The real button builds a camp from the window's own answers.
- (cp-14) {unit} With no spot it is laid out by the season it is told; a lookout's platform shows in leaf too.
- (cp-15) {unit} A spot in the water is refused by where the camp itself lies.
- (pf-90) {unit} The painter is sent the picture out of focus; the map and a free practice show the sharp one; its end claims no count.
- (cp-17) {unit} A watched camp with a bank and brambles has no free line past its traps: gap and lanes shut from thorns to thorns, each lane by a rattle, a snag and something worse; without them its lanes and its gap are open to walk.
- (cp-18) {unit} A barrier of cut thorns is slow going on every square it crosses, slanted or not.
- (cp-16) {live} {player} Built by the button in PF2 Test: the photograph is on the map, as Test Player no trap's name or edge shows, a token walks in by the way, pays three a square on the bank and is stopped by a tree's trunk.

## Traps
- `open` was already a flag of towers and mills (what is open under them); a camp's kind says `field: true` instead.
- `campPlace` needs the season before it draws one tree. Set afterwards, the trees were in leaf and the words said early spring.
- A camp's drawings are plain sheets with `toneMapped: false`: with the module's own light on them too, every colour came out pale.
- The window and the button each keep a list of kinds. One that knew only the buildings threw on the first camp.

## Open items
- A trap's region can be read on a player's page by its console, as every hidden thing in Foundry can.
- A turned shelter's ring of cover follows the squares, not its slant: at most a third of a square off at a corner.
- The ground a camp stands on is flat but for its bank: a spot's own slope is read and not used.
- No stream runs by a camp yet; water skins hang on a frame instead.
