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

## How it works
`cryptShell(brief)` lays the rooms: a burial passage two squares wide whose near end (`ENTRY` squares) holds the steps, rows of burial chambers above and below it (and a lower passage and third row in a large crypt), and a hall at the far end the full height. Chambers open by stone archways (`gap` with `arch: true`); one or two are sealed by an iron-bound door. With a tomb house the crypt floor is at -10 ft under a ground floor holding the tomb house or chapel, its front door in the bottom wall, a stairwell over the steps, and a yard round it; alone, the crypt is the only floor (`entry: "stairs"`: reached from its steps, `entry: true`). Its `outside` is `rock` (painted as solid dark rock; the writer adds a darkness region so day never lights it). `furnish` places the tomb, hall, passage, tomb-house and chapel furniture; `dress(place, state)` lays the state on it; `cryptFromBrief` does both and sets `lived` (every state but abandoned has lights, and crypt lights burn always: clock.mjs).

## Checks
- (cr-1) {unit} Every size, means, state and way in, layouts 1 and 2: the crypt floor under rock, a tomb house with a stair down at -10 ft or the crypt alone with its steps, no problems from place, furnish or brief, at most 30 squares a side, a sarcophagus, and a ritual circle when defiled.
- (cr-2) {unit} Tended: every light always on (at noon too); abandoned: no lights or candles; defiled: cold green-blue lights, bones and a ritual circle.
- (cr-3) {unit} The crypt's paint prompt says solid rock outside and has no yard, daylight or windows; a crypt's states are only a crypt's, a building's "kept" becomes "tended", a ruin has no upper floors.
- (cr-4) {unit} Describe-it names crypts, ruins and the way in, and reads an entrance only for a crypt.
- (cr-5) {live} A crypt under a tomb house and a crypt alone built as Angel by the button: two levels (the tomb house and the crypt) joined by a Change Level region on the steps, or one level whose steps are at its edge; the crypt dark at noon with only its own lights; walls and the sealed doors where the model has them; one painted (a defiled crypt).
- (cr-6) {live} {player} As Test Player: the token goes down the tomb house's steps to the crypt level, sees only by the crypt's lights there, and is stopped by the walls and the sealed door.

## Traps
- A large crypt as one long passage was 38 squares long: the third row of chambers keeps it under 30 (cr-1 checks the size).
- A ritual circle three squares across found no clear floor in a narrow hall: it is laid smaller (down to 1.5) rather than left out.

## Open items
- The crypt-alone steps are painted by Google, not laid on as a stairs close-up (stairs.mjs does that only for a flight between two floors).
