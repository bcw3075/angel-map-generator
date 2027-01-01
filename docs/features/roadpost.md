---
feature: roadpost
files: [scripts/roadpost.mjs, tools/test/roadpost.mjs]
functions: []
dependsOn: [brief, place, render, fight, writer, stairs, camp, window]
since: 0.21.2
---
An old road post: a walled changing station on a road, with several buildings round a yard and cellars they share. It is built whole first, then ruined event by event.

## Decisions
- **A ruin is "a group of buildings above and below ground"** and "a place that is interesting to explore" (Rhea, 2026-12-30). So this one has a hall range, a row of rooms, a porter's lodge and a stable, a level below joined to two of them, and more than one way in and down.
- **What it was comes first**: "figure out what the place was first then make them into ruins so you have a guide to follow" (Rhea, 2026-12-30). `wholePost` lays out the place in use, by who worked there and what each needed; `ruinPost` applies seven dated events to it. Every broken wall, heap and hole names its event, and `historyProblems` refuses one that has none, or an event that left no mark.
- **One plan, not a family of plans.** An even layout number turns it round left to right, and each number has its own wood and growth. The window says so. (Angel; Rhea may overrule)
- **Four states**: in use, shut up and left, a ruin with much of it standing, a ruin whose stone was carted off. (Angel)
- **It is empty.** Nobody lives in it and nothing is said of creatures: that is for whoever sets the encounter.
- **Hardly anything that rots is left**: no paper, no cloth, no timber (Rhea, 2026-12-30, on paper). Writing is stone: the road's stops cut in a slab, names scratched on a wall, a gaming board in a flagstone.
- **Two ways down that join**: the steps in the keeper's room, and the kitchen chimney's rubble through the kitchen floor. A party can go round, and can be come round on.
- **The store's food and fuel are reached past the keeper**, on purpose: a road's store was counted. (Fable's review asked, declined)
- **Painted whole, one picture a floor**, with words of its own (`postPrompt`): the general words ran to 12,000 characters, over the bridge's limit. (Angel)
- **Its history goes in the scene's notes**, a journal entry only a GM can open. (Angel)

## How it works
- `postBrief` keeps a state and a layout number; size and means are fixed, since there is one plan. `postPlace` builds it, ruins it, mirrors it (`settle`), then plants the wood (`plant`), the land's own trees on a spot.
- The map is 32 by 30 squares and the walled yard 24 by 20 of them. `POST` holds the sizes.
- `ruinPost(place, level)`: `STAYS` is what outlasts the years, with its new words; `fell` turns wall into a gap or a low stub. The carted state goes on from the ruin and robs what a cart could reach.
- `waysIn` lists the runs of open squares in the yard's wall; `roundTrip` walks from the road to both ways down and between them below.
- A piece may name its drawing (`draw`), and those live in campdraw.mjs beside a camp's. The rubble slope keeps the stair's own box; its longer foot (`spill`) is only drawn. Its flight says `fallen`, so it gets no stairs' close-up (place.mjs `hasCloseUp`, `isFall`).
- `postNotes` is the GM's page: the events, ways in, ways down, what is underfoot and what there is to find.

## Checks
- (rp-1) {unit} Every state on twenty layout numbers stands by its own rules on one size of map, and the same brief gives the same place.
- (rp-2) {unit} Its brief holds only a state and a layout number.
- (rp-3) {unit} Every broken wall and mark has an event, every event a mark, nothing that rots is left; each fault is caught when put in.
- (rp-4) {unit} A ruin has three ways or more through its wall and two ways down that join; a whole one has its gate alone; the cleft is one square.
- (rp-5) {unit} Low walls are seen over and give cover, tall ones stop feet and eyes; the carted state is lower and has lost its good stone.
- (rp-6) {unit} Every thing has its kind, its part in a fight and its drawing.
- (rp-7) {unit} Even numbers turn the plan round, sides and stairs with it.
- (rp-8) {unit} The painter's words fit the bridge and tell nothing of the history.
- (rp-9) {unit} Painted whole: a picture a floor and its stairs, no frames; the rubble slope is painted in its floor, known to the check on a painting, and never asked for as a staircase.
- (rp-10) {unit} The fight read has room in the hall and names the rubble slope.
- (rp-11) {unit} The GM's notes tell every event in order, and what they promise is on the map.
- (rp-12) {unit} "Describe it" knows it and leaves out a state it can't read.
- (rp-13) {unit} The real button builds it: two levels, both ways down, notes no player can open, none left when a build fails.
- (rp-16) {unit} The notes' east and west hold on a plan turned round, and no carved stone hangs on a fallen wall.
- (rp-17) {unit} On the land's own spot its trees, its own ones too, and the painter's words follow the season; few trees are no wood.
- (rp-14) {live} {player} Built by the button in PF2 Test as a ruin: as Test Player a token walks in by the gate and by the cleft, is stopped by the tall wall, sees over the low ones, goes down by the slope and up by the steps, and finds no notes in the journal list.
- (rp-15) {live} The kept and the carted state built there: the kept one's lights and doors work; walls lie on the pictured walls in both.

## Traps
- **First free paintings (2027-01-01, 27 of build 2): the place held, its odd pieces didn't.** Walls, gaps, heaps and the pool stayed; a hole with a pale rim and round stones came out as a basin, pits ringed with pebbles as wells with a kerb, tight mounds of small slates and five small ponds as boulders, short roots round a dark spot as firewood, a strongbox from above as a sink, closed hoops as bowls. So: broken slabs are angular (`shard`), a hole has no rim and one side level with the floor, a pit has loose earth and no stones, water is one sheet, slates are wide and thin, roots come out of the wall, the strongbox has its lid beside it (`forcedbox`), hoops are broken arcs.
- A thing that stands outside (a heap, a tree) was refused inside a room. In a ruin it may be there when it grew or an event put it there (place.mjs).
- Stretching the slope over more squares broke the stair's own rules: its box and its drawing are two things.
- Without leaves and soil under it, a tree in a flagged hall throws a grey ring that reads as a well.
- A flight counts for a "way round" only if its foot can be walked to: rubble laid by eye shut the store's door twice.
- The plan was turned round and its history was not: "east of the keeper's room" was wrong on every even number until a reviewer read both.
- Every flight that isn't a spiral was sent for a stairs' close-up: live, wooden steps lay over the rubble slope on both floors. The local pictures never showed it, since only a build that paints (or practises) makes close-ups.

## Open items
- The history and what caused each break sit in the scene's flags with the rest of the model, so a player who digs in the browser's console could read them; the notes themselves are closed.
- Painted only by the free painter, and only as first drawn (below): the redrawn pieces have not been judged painted, and Google has painted none of it.
- Ragged wall edges come back tidied by the free painter; left as is.
- The drain under the front wall is a way in for a Small creature by the GM's hand only: the wall above it stands.
- Deleting the scene leaves its notes in the journal list.
- The kitchen's hatch in the kept state reads as a shut chest from above, as it does in every kind.
