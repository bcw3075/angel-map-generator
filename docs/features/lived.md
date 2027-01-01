---
feature: lived
files: [scripts/lived.mjs]
functions: []
dependsOn: [furnish, place]
since: 0.9.2
---
The setting script as words: what a place's kind, means and condition say about the small signs of use or neglect the painter may add.

## Decisions
- **0.9.2: the builder decides what is there, the painter makes it feel real** (the owner, 2026-12-21). The model is the truth for walls, doors, windows, stairs, the big pieces and the shape of a roof. The painter may add small believable details of its own, as long as they fit the place's setting script (its kind, its means, its condition), and never a new, moved or missing piece of furniture, wall, door, window or stair.
- **0.9.2: the yardstick for a painting** (the owner, 2026-12-21): does it look like a real place, and does anything in it look unbelievable for what the place is.
- **0.9.2: signs of use go through the words, not the model** (the planner, 2026-12-21): a crumb or a scuff is too small to photograph, and a model piece for each would be one more thing to place, check and walk round. So each room's line in the prompt ends with one or two signs, and one standing sentence says what else is welcome.
- **0.9.2: a sign never stands on the floor.** It is a stain, wear, litter lying flat, or a small thing on top of a piece the room has. So the look can still call every added piece of furniture a fault (check.md).
- **0.9.2: ways through have no clause**: corridors, cell passages, stairways, landings, the wall walk and the curtain's own stone (`EXCUSED`). Their wear is the standing sentence's.
- **0.18.0:** the homes' new kits are in the signs-of-use groups (a houseplace as a hall, a stair chamber as a parlour, chambers and lofts as bedrooms, the dairy and scullery as stores).
- **0.19.0:** the taproom's signs of use are the common room's, the bar's its counter's.
- **0.20.0: the great houses' rooms join the older rooms' lists** (a `manorhall` lives as a hall, an `innbrew` as a brewhouse, a `nursery` as a plain bedroom); a screens passage and the covered walks are excused: nothing small lies on their floors.
- 0.21.0: a cow house, a farm's stable, an inn's stable and a hay barn are lived in as a stable is; a cart shed as a shed.

## How it works
- `livedWords(room, floor, place)`: the room's group (`groupOf`, by its kit, else its purpose), then the list for the place's tier in `SIGNS`: `lived` (kept, worn, tended), `left` (abandoned, defiled; a defiled tomb or chapel has its own list) or `ruin` (crumbling, fallen). A sign can name the piece kinds it needs and is said only where the room holds one. The room says its first fitting sign and one more picked by a hash of its id, so the same room always says the same and a row of bedrooms doesn't repeat itself. Some signs have a wording for each means. A group with nothing to add in a ruin says nothing.
- `settingWords(place, …)`: the one standing sentence of a floor's or a frame's prompt. It starts with `SETTING_HEAD`, says the setting (`settingOf`: kind, condition, means), what is welcome, what lies on which piece (the old list of tops, now in brackets inside it), and that nothing else may stand, move or go missing. `groundSetting` is the same for the open ground, `stairSetting` for a flight's close-up sheet.
- place.mjs `paintPrompt` builds the words: the long form with every clause; past the bridge's length the short form; still past it, the short form without the list of tops. In a short prompt the room left is filled with clauses, biggest rooms first, so the clauses are the first thing to go and the standing sentence always stays.
- The clauses are in the painter's words only. `roomInventory`, which the look and the repaint read, never lists them, so a sign is never counted as a piece.
- With no standing sentence: a roof's own frame, the roof sheet (nothing lies on a roof, and the sheet is shared by every castle of its look) and the solid rock round an underground floor.
- The draft painter's facts carry the same script as `kind`, `means` and `condition` (draft.md).

## How it works, 0.10.0
- `settingWords` takes `open` for a level under the sky (a keep's top): "roofs and a walk in the open air" instead of an indoor setting.

## How it works, 0.11.0
- The great tower's rooms (names beginning with `gt`) take the signs of use of the same kind of room elsewhere.

## How it works, 0.22.0
- `asLevel(place, floor)` gives the place as one of its levels is: the crypt under a temple is a crypt, in its own state. Every painter's word about a level starts from it.

## Checks
- (bd-4) {unit} Over the sweep every clause in a prompt is this file's own for that room's group and the place's condition; no abandoned or ruined place says a lived-in sign, and none of its own signs has a fresh, polished or lit word.
- (bd-5) {unit} Every room of a lived-in place has a clause but the excused ones, every kit has a group, and the same room says the same words twice.
- (bd-6) {unit} Over the sweep no prompt passes the bridge's length, and the setting sentence stands exactly once in every floor's, frame's and open ground's prompt, with none of the old lines that said otherwise.
- (bd-8) {unit} A flight's sheet says the setting once, about the staircase alone; the draft painter's facts carry the place's kind (a frame's own building's), means and condition.
- (bd-9) {unit} In every room of the sweep a sign is only said of what its piece's label holds; broken crates and slack sacks lie flat (render.mjs `flatHeap`); a left place's ground, a tended crypt's floor and the draft painter's facts say nothing that contradicts them.
- (bd-10) {unit} A repaint's long list of bare spots never pushes the words past the bridge's length.
- (bd-L1) {live} The nine benchmark frames, each painted once by the draft painter, looked at against the yardstick: each reads as a real place of its kind, means and condition; the signs of use are there and small; nothing stands on the floor that the model doesn't have; roofs, stalls and flights keep the shape the photograph shows.

## Traps
- A sign that names a thing which could stand on the floor (boots by a bed, a bucket by a hearth) comes back as an added piece, or as one the look must be taught to forgive. Put it on top of a piece, or leave it out.
- A room can hold fewer pieces than its kit names, so a sign about a piece must name the kind it needs; "ash on the hearthstone" in a kitchen with an oven only is a new hearth to a painter.
- A ruined castle's brief is built as an abandoned one: read the condition from the finished place's brief, never from the brief that was asked for.

## Open items
- A left or ruined place drops "busy" from its kind words in the setting sentence (0.9.2), but the prompt's first line still says the kind as brief.mjs words it ("the ruin of a busy smithy").
