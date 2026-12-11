---
feature: stairs
files: [scripts/stairs.mjs]
functions: []
dependsOn: [floors, paint, writer]
since: 0.4.1
---
Painted stairs that line up and match: each flight is painted again close up, both floors at once, and put back on its exact squares.

## Decisions
- **Stairs must line up exactly and match on both floors** (Rhea, 2026-12-10, 10:33 PM Eastern, on the 0.4.0 four-floor house: "They need to line up exactly, and they should look like they match on the floors"). Measured on that house: a stairwell painted half a square off its squares, a flight painted two rows deep, and a flight below that looked nothing like its stairwell above.
- **Not drawn by code** (her card pick 10:34 PM "Draw stairs like the doors" was tried as a mock-up; 11:42 PM: "very flat, don't have any direction on them and just poorly drawn"). Code-drawn stairs are out.
- **Google paints each flight close up, and the close-ups go back on the exact squares** (Angel's try 2 on her house's hall stairs; Rhea, 2026-12-11, 12:08 AM: "It's better. We can see what it looks like when you actually implement it"). The squares are fixed by the cut, not by the painter, so a close-up can't drift by more than its own margin, and both floors of one flight are painted in one picture, so they match.

## How it works
- After the last floor is painted and checked, the build's queue (writer.mjs, `queue.stairs`) sends each flight in turn (paint.mjs `paintNext`). One flight, one ask, one picture (about 3 cents at 1K).
- `requestStairs` cuts a 4:5 sheet (900 by 1125 px, `SHEET`): on top the floor below, under it the floor above, each a close-up of five by three squares round the flight (`closeUp`: one square all round), turned so the flight runs left to right with its foot at the left (an upright flight is turned, a flight with its foot to the east is mirrored). The flight's own three squares are covered by a flat striped placeholder (`placeholder`). The sheet is uploaded and asked on the scene's paint flag with `stairs` (the flight's id) and `pics` (each floor's picture and its pixels a square), with `stairsPrompt`: the direction both ways, twelve steps, the railing on three sides inside the rectangle, the head open, and any other steps or hole in the close-up made plain floor. Stone steps (a flight whose stairs piece says stone) get stone and an iron railing.
- The bridge paints it like any ask; `answer` keeps the path and touches no level. On the asking GM's page `afterStairs` maps each painted close-up back through the inverse of the same transform (`toSheet`, `invert`, `compose`), keeps only the flight's own squares and `MARGIN` (0.35 of a square) round them (`pasteBox`: room for the railings, no more), fades that part's outer `FEATHER` (0.14 of a square), lays it on that floor's current picture, uploads the result and shows it on the floor's level; `flags.<id>.place.floors.<floor>.stairs` keeps the path. Then the next flight. A failed flight leaves the floors with their own painted stairs and the next flight is still sent; a sheet that came back while the page was away is laid when it loads (`checkLeftovers`).
- The API: `api.paint.stairs(scene, flightId)` paints one flight again by hand; `api.paint.placeStairs(scene)` lays a sheet that came back.
- Note for anyone extending it: a module that exports a function named `then` makes its namespace a thenable, and `import()` of it hangs or throws; the combiner is called `compose`.
- Only the flight and a thin margin are laid on (0.4.1 test build 3): on test build 2's house Google painted the upper floor's stairwell 0.7 of a square longer than its squares, railing and all, inside the close-up's one-square margin. Past `MARGIN` the floor's own painting (painted without stairs) shows instead.
- A painted sheet is checked before it is laid on (0.4.1 test build 4, `spillOf`, `SPILL`, `TRIES`): everything outside the two placeholders was to stay as sent, so the band 0.25 to 0.6 of a square outside each side of each placeholder is compared with the sheet as sent (both shrunk five times; mean colour difference, 0 to 255). On test build 3's house the eleven good sides measured 2.6 to 9.7, a pale strip that showed 15, and a stairwell Google painted a third of a square too wide 47 (the part laid on cut it off across the steps). Over the limit (12) the same flight is asked again, three tries at most, and the sheet with the lowest worst side is the one laid on (`best` travels on the ask with `attempt`); the notice says which try it is, and a warning says when the last try is still over. A sheet found more than an hour after it came back (by the answering page's clock and the server's) is never paid for again: the best sheet so far is laid on. A try that can't be measured counts as worse than one that was. A flight asked again whose ask then fails or is never answered still gets the best sheet of its earlier tries (`layBest`, from the failed notice and from `checkLeftovers`); only the hourly limit refused with "Not now" leaves it unlaid. Only the page whose ask is still the scene's ask acts, so the same GM on two pages can't ask twice or move the queue on. The result is kept on the paint flag (`spill`: worst, limit, tries, kept, and this try's own measure).
- The floor paintings are made without stairs (writer.md, `paintPhoto`): on the first test house a flight Google painted two rows deep left a ghost of planks beside its stairwell that the close-up kept, one square off its rectangle.

## Checks
- (st-1) {unit} Every way a flight can face (foot west, east, north, south): the foot square lands at the placeholder's left, the top step at its right, the close-up fills its panel exactly, and the way back is exact; the part laid on is the flight's squares and `MARGIN` round them, inside the close-up; a level flight with its foot to the north is refused; the sheet is 4:5.
- (st-2) {unit} The prompt says the direction, twelve steps, the railing and the open head, and makes stray steps plain floor; stone flights get stone; every flight of a built house, smithy and shop has its close-up inside the map.
- (st-3) {live} The four-floor house built with Paint ticked: after the floors, each of its three flights is painted close up in turn, and every level shows its stairs on exactly the model's squares (looked at full size with the walls drawn over), the flight below and the stairwell above plainly the same stairs, with soft edges that don't show.
- (st-4) {live} {player} As Test Player in that house, the stairs still take the token up and down (the Change Level regions are untouched) and the pictures show the steps where the token stands.
- (st-5) {live} Rhea's look at the stairs on the rebuilt house.
- (st-6) {unit} The check on a painted sheet: a sheet that stays inside its placeholders (a railing's width round them allowed) measures nothing; a stairwell painted half a square too deep or too long is found on the side it strays, on either panel; a change far from the placeholders is not counted.

## Traps
- The painted sheet comes back at Google's own size and a little off 4:5 (928 by 1152 for a 853 by 1067 sheet in the sample): scale across and down separately before turning it back (review 2).
- Both floors' new pictures are uploaded first and the two levels changed in one update, so the floors never disagree.

## Open items
- The limit of the sheet check (12) rests on four sheets of two houses; watch the `spill` numbers on later houses and move it if good sheets are asked again or bad ones pass.
- A floor repainted by hand after the stairs pass loses its close-ups until `api.paint.stairs` is run for its flights.
