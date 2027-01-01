---
feature: things
files: [scripts/things.mjs]
functions: []
dependsOn: [place]
since: 0.20.1
---
The photograph's drawings of small pieces a stranger could not name: things hung on walls, chairs, washstands, statues, beds with posts, and 30 more.

## Decisions
- **Each piece is drawn by the one feature that names it** (0.20.1; Rhea, 2026-12-25: "I'm not sure what that thing in the lower left is"): two fresh readers were shown 273 pieces cut from the photographs and could not name 80. A piece nobody can name is one the painter guesses at. This file redraws 39 kinds of the great houses' share; farm, yard, kitchen and workshop pieces belong to another release.
- **Two different things never share a drawing** (Angel's pick): plain brown boards stood for a washstand, a kneeling bench and a spinet alike.
- **A hung thing is drawn as if it leaned out from its wall a little** (Angel's pick): from straight above, a cloak on a peg is a sliver, half sunk in the wall. So it lies on the floor beside its wall in the picture only, at most a bit over half a square, above whatever stands there. The walls, the rules and a fight see the piece where it always was.
- **A wreck keeps the drawing of a wreck**: rotted, broken, toppled, torn or bare pieces, and suits of armour, are left to the drawings they had.
- **A chair looks where its sitter would** (Angel's pick): now that backs show, one turned from its table shows too. `chairFace` goes by the table it was set out with, else the nearest table's or desk's edge, then the piece's own side, then the fire. The drawing alone: the piece's box stays.
- **Redrawn after a painter had them** (6 paintings of each, 2026-12-27): a great chair has a tall stuffed or panelled back (a rail and spindles were painted away); stacked stools are two pale oval seats with splayed legs (squares with legs up came back as crates); a cradle is a dark boat on two rockers with a red blanket (blue and white was a mirror or a window); a banner's arms are one large gold shield (a small cream one changed colour); a small statue has a clear head and open arms (joined hands were a folded cloth).
- **Drawing only**: nothing here changes a place, a word sent to the painter, a light or a fight.

- **A kitchen's hung board of pots and pans** (0.21.0, `pans`): copper and iron by turns, hung by their handles, where a kitchen has no shelf or dresser.

## How it works
- `thingOf(piece)` finds the drawing by the piece's kind and its own words, `thingBox` says where it lies (a hung thing from its wall's face out into the room), `drawThing` draws it on a clear canvas. `render.mjs` lays that canvas flat over the piece (`layThing`) and builds nothing else for it but a plain body under seven tall ones.
- What burns here (sconces, votive lamps, the cauldron's coals) is drawn unlit in a dark place, by the same `burns` as the lights.
- To see them all: cut each piece from its photograph with a little of its surroundings and ask somebody who has not seen the list to name it. That reading, not the drawer's eye, is the test.

## How it works, 0.22.0
- Burial niches torn open keep their drawing at full depth, most of them empty but for a rag and a bone.

## Checks
- (th-1) {unit} Every drawing is used by a real place, draws with sound numbers, and no two are alike.
- (th-2) {unit} A wreck, a toppled piece and a suit of armour keep the drawings they had.
- (th-3) {unit} A hung thing lies from its wall's face out into a room, never outside it, whichever wall it hangs on.
- (th-4) {unit} What is drawn burning gives a light, and nothing burns where the fires are out.
- (th-5) {unit} No script but the photographer reads the drawings.
- (th-7) {unit} A chair looks to the table or desk it stands at, or to its fire.
- (th-6) {live} A house, an inn and a temple built by the real button show the new drawings in the scene's picture, and walls, doors and lights are as the model has them.

## Traps
- The first try drew hung things under a shelf or a hearth's stack: they are laid above everything lower than the ceiling now.
- Slats and rails without their boards read as a ladder: the bedstead took three tries, until its headboard and footboard faced the room.
- A drawing named by its drawer isn't named by a stranger: folded linen tied with ribbon was read as gift boxes, a lattice of slats as folded furniture, three plain boards at angles as broken wood (they were stools).
- A banner on the wall behind a row of chairs covered them: where a seat stands under a hung thing, the hung thing is laid below it.
- A shape can be named by a reader and still be painted as something else: thin parts go first. What matters needs a broad patch of its own colour with a dark edge.

## Open items
- Still misnamed once by a third fresh reader (47 of 53 right, 4 near): the portcullis winch (a rack for torture) and the leaned bedstead (a carved settle). How the free painter paints the seven pieces redrawn after its first paintings is not seen yet.
