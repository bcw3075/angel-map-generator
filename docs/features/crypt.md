---
feature: crypt
files: [scripts/crypt.mjs]
functions: []
dependsOn: [place, brief, furnish, writer, clock]
since: 0.7.0
---
Crypts: a burial vault cut into rock, reached from a tomb house or chapel above or by steps from the surface, tended, abandoned or defiled.

## Decisions
- **Ruins and crypts together** (Rhea, 2026-12-12, 10:06 AM, card, as recommended): see ruin.md.
- **Pick the way in in the dialog** (Rhea, 2026-12-12, 10:08 AM, card "How should the party get into a crypt?", over Angel's pick of a tomb house above every crypt): the dialog offers a tomb house above (a chapel for a grand crypt, with a stair down) or the crypt alone (steps at one edge up to the surface, where the party arrives).
- **Tended, abandoned, defiled** (Rhea, 2026-12-12, 10:20 AM, card "What states can a crypt be in?", as recommended): tended has candles at the altar and lit braziers, swept; abandoned is dark, dusty, cobwebbed, nothing lit; defiled has cold green-blue flames, tombs broken open, bones on the floor and a ritual circle in the hall.
- **Sizes by means and size** (Angel's call): a humble crypt is a family tomb, a comfortable one a village catacomb, a grand one a noble family's crypt; small has one chamber each side of the passage, medium two, large a third row of chambers off a second passage. Every crypt fits 30 squares a side, the most a painting holds sharp (brief.mjs `YARD`).

- **The steps depend on the building and the crypt** (Rhea, 2026-12-14, 10:46 PM, in words instead of the card "Where should the steps down to the crypt sit?" whose options were in line with the door, behind the altar, or along a side wall: "I feel like this should not be a fixed thing but should depend on the layout of the first floor, and the general kind of crypt it is"), after her 10:42 PM look at 0.7.0 ("the staira are poorly placed ... look cut off and out of place in the ground floor, and the orentqation makes no since"). How each is chosen: How it works, 0.7.1.
- **0.15.0: a grand crypt's chapel is 12 by 6** (it was 10 by 8, wider than one roof spans without posts): the same double door, altar at the east end and steps two wide, its pews on the side the steps don't take. The steps' own side stays free of pews: two there took the room a large creature needs to turn in.

## How it works
`cryptShell(brief)` lays the rooms: a burial passage two squares wide whose near end (`ENTRY` squares) holds the steps, rows of burial chambers above and below it (and a lower passage and third row in a large crypt), and a hall at the far end the full height. Chambers open by stone archways (`gap` with `arch: true`); one or two are sealed by an iron-bound door. With a tomb house the crypt floor is at -10 ft under a ground floor holding the tomb house or chapel, its front door in the bottom wall, a stairwell over the steps, and a yard round it; alone, the crypt is the only floor (`entry: "stairs"`: reached from its steps, `entry: true`). Its `outside` is `rock` (painted as solid dark rock; the writer adds a darkness region so day never lights it). `furnish` places the tomb, hall, passage, tomb-house and chapel furniture; `dress(place, state)` lays the state on it; `cryptFromBrief` does both and sets `lived` (every state but abandoned has lights, and crypt lights burn always: clock.mjs).
- 0.12.0 (surroundings.md): the crypt's level is class under and its rooms vaulted, its tomb house holy; its pillars say they carry the vault (`bears`).

## How it works, 0.7.1
- The stairway's line in the paint prompt (place.mjs `roomInventory`) says its floor is bare because the steps are laid on later, and that it ends at its walls with rock beyond (live: Google painted a flight running on west through the wall). The check flags anything painted in the rock (check.md, 0.7.1).
- **The way down** (`wayDown`; Rhea, 2026-12-14, 10:46 PM: the steps "should depend on the layout of the first floor, and the general kind of crypt it is"): every building over a crypt has its door in its west wall and its altar or offering table at the east end, and its steps go down eastward. A humble tomb house: one flight straight on from the door. A comfortable one: straight on, or along its north or south wall (layout number). A chapel (10 by 8, its nave east to west): a flight two squares wide; tended, down the side aisle along the north or south wall with the pews in rows on the far side of the aisle and the altar on the east wall; defiled, at the back behind a free-standing altar, the pews in two blocks either side of the aisle; abandoned, either. Back steps are used only where the crypt still fits 30 squares east of them (a small crypt), else the side aisle. The chapel's altar and pews are placed with the steps (`keep`), pews a square apart facing east; the furnisher takes a kept piece with a step's id as that step (its candle still comes).
- **Below**: the stairway, as wide as the flight, its flight and a landing square (ENTRY, 4), opens by an archway as wide as the flight into the passage's west end; the building is placed so its stairwell lies over the stairway (Y0 moves down where the yard needs room above it). The crypt alone has the same stairway, two squares wide for a grand crypt.
- The stair close-ups take a two-square flight (stairs.md, SHEET2).

## How it works, 0.11.1
- 0.11.1: a tended crypt's lights are kept by whose dead lie there: the family at a humble one, the village at a catacomb, the family's servants only at a noble one (MG-21). An abandoned crypt's braziers are drawn cold, a defiled one's burn green-blue in the picture as in the words (MG-25).
- A large crypt has seven chambers.

## How it works, 0.22.0
- Every crypt's stairs are two squares wide, at every means and way in; a tomb house's own door is one (a small house's door).
- A hall wider than a vault spans (`VAULT_SPAN`, 8) has two rows of piers (posts.mjs `addPiers`); a narrower one four pillars; a family's own small one none.
- A family tomb has a plain sarcophagus, not a founder's carved one.
- `flankAltar` levels a pair (the hall's braziers, a chapel's candlesticks) either side of the altar; `tombsInLine` sets a chamber's two tombs side by side.
- `templeCrypt` lays the crypt under a large temple: two flights down from the nave's aisles, piers under the nave's own pillars, four sarcophagi along the walls and the founder's in the middle. It is the only crypt with a second stair. An ordinary crypt keeps one way in and out, as a burial vault had.

## Checks
- (bc-10) {unit} A tended crypt's lights are kept by whose dead lie there: no servants in a village's catacomb.
- (cr-1) {unit} Every size, means, state and way in, layouts 1 and 2: the crypt floor under rock, a tomb house with a stair down at -10 ft or the crypt alone with its steps, no problems from place, furnish or brief, at most 30 squares a side, a sarcophagus, and a ritual circle when defiled.
- (cr-2) {unit} Tended: every light always on (at noon too); abandoned: no lights or candles; defiled: cold green-blue lights, bones and a ritual circle.
- (cr-3) {unit} The crypt's paint prompt says solid rock outside and has no yard, daylight or windows; a crypt's states are only a crypt's, a building's "kept" becomes "tended", a ruin has no upper floors.
- (cr-4) {unit} Describe-it names crypts, ruins and the way in, and reads an entrance only for a crypt.
- (cr-5) {live} A crypt under a tomb house and a crypt alone built as Angel by the button: two levels (the tomb house and the crypt) joined by a Change Level region on the steps, or one level whose steps are at its edge; the crypt dark at noon with only its own lights; walls and the sealed doors where the model has them; one painted (a defiled crypt).
- (cr-6) {live} {player} As Test Player: the token goes down the tomb house's steps to the crypt level, sees only by the crypt's lights there, and is stopped by the walls and the sealed door.

- (cr-7) {unit} Over every size, means and state with layouts 1 to 4 under a building: every flight two squares wide (0.22.0; a tomb house's was one); the stairwell above and the steps below on the very same squares; the flight inside the building with its head square clear; the door in the west wall; below, the stairway on the flight's squares and the passage from its landing through an archway as wide as the flight; a chapel's pews facing east with its altar; a humble tomb house always straight on, a comfortable one both ways, a tended chapel never back steps, a defiled one back steps where they fit.
- (cr-8) {live} A crypt under a chapel and one under a tomb house built and painted as Angel: on both levels the stairs are painted on exactly their squares (walls drawn over at full size), the stairwell over the stairway; as Test Player the token walks in at the door, down the steps and into the passage.
- (cr-9) {live} Rhea's look at the new stairs on the chapel and the tomb house.

## Traps
- A large crypt as one long passage was 38 squares long: the third row of chambers keeps it under 30 (cr-1 checks the size).
- A ritual circle three squares across found no clear floor in a narrow hall: it is laid smaller (down to 1.5) rather than left out.

## Open items
- The crypt-alone steps are painted by Google, not laid on as a stairs close-up (stairs.mjs does that only for a flight between two floors).
