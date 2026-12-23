---
feature: clock
files: [scripts/clock.mjs, scripts/lighting.mjs]
functions: []
dependsOn: [place, writer]
since: 0.5.0
---
The clock: a built place's darkness and lights follow the game's hour, the time of year and where the place stands.

## Decisions
- **One day painting a floor; the night is Foundry's** (Rhea, 2026-12-11, 12:03 PM, card "How should the maps look at night?", after a night sample over the 0.4.2 house): Foundry's darkness and the model's own lights, set by the game clock, make the night; no night paintings. The painting shows coals but no painted glow, so it is right with the lights out.
- **The darkness is ours, by Survey Sheet's sums** (0.5.0): day length from latitude and the time of year, an hour of twilight centred on sunrise and on sunset, night 0.95. The same sums and the same calendar reading as Survey Sheet's encounter maps, so a building and the land around it agree at any moment. PF2e's own world-clock darkness (fixed dawn and dusk) is switched off for the scene (`flags.pf2e.syncDarkness` "disabled"); global light only up to half dark, as before. A place with no spot stands at the world's origin (latitude 45°).
- **Lights by the household's day** (design "Lights", "Lit by sense"): up at six, abed at ten; meals 6 to 8, 11:30 to 1, 5 to 8; a smith at the forge 7 to 6. Candles and lamps burn while people are up and it is dark outside (darkness 0.4, a dull dusk), or all day in a room with no window; a bedside candle, or a light in no room (a porch, the yard), only after dark. A hearth burns full at meals, all day in the colder ~45% of the year, and on a cool evening; otherwise, and all night, it is banked (embers: dim light 5 ft). A forge burns full in working hours and is banked after. An abandoned place has no lights at all (made so since 0.3.0).
- **A window stops the model's lights** (0.5.0): with light passing, a hearth's 40 ft of dim light shone out through two windows as long pale beams across the yard at night (0.4.2's night sample, bottom-right of the house; no light outside caused it). A window still lets sight through and still stops movement. Daylight is Foundry's global light, which no wall stops, so rooms stay lit by day.

## How it works
- `clock.mjs` (pure): `sunTimes(yearFrac, y)`, `darknessAt(hour, sun)`, `warmthOf(yearFrac)` (0 the coldest day, 1 the warmest), `lightNow(floor, light, now, { lived })` → `{ on, bright, dim, why }`, `roomHasWindow(floor, room)`, `modelLightOf(floor, index, at)`; the household's hours in `DAY`, `LAMP_DARK`, `EMBERS`, `COLD`.
- `lighting.mjs` (Foundry): `calendarNow()` reads Simple Calendar when it runs (the coldest day is the middle of its Winter), else the world clock as a Gregorian year; `momentFor(model)` takes the latitude from the model's `spot` (its `y`) (world miles) when the place is tied to a spot. `syncClock(scene)` sets the scene's darkness (only when it moved 0.02 or more), switches PF2e's sync off once, makes the scene's window walls stop light (scenes built before 0.5.0 had them passing it), and for every light flagged `gen` hides it (`hidden`) or shows it, and sets its bright and dim for embers; every update carries `{ "angel-map-generator": { clock: true } }`. A light finds its model light by the flag `light` (its index, written since 0.5.0), else the nearest light of its floor within half a square (scenes built before).
- When it runs: on the active GM's page only, half a second after the world's time stops moving (`updateWorldTime`), when a page loads (catching up after time passed with no GM on) and again when Simple Calendar says it is ready (its API can come up after our `ready`), and in `buildPlace` before the scene is shown. API: `clock` with `now()`, `moment(model)`, `lightNow` and `sync(scene?)` (every built place when no scene is given).

## How it works, 0.7.0
A light with `always` (a crypt's candles and braziers) burns day and night when the place is lived in. `lived` comes from the place (`place.lived`) before the brief's condition, so a ruin is never lit and an abandoned crypt is dark.

## How it works, 0.11.1
- 0.11.1: **somebody is awake in the watch's rooms** (`watchKeeps(floor, light)`, read from the room's purpose, so places built before have it too): the lights of a guardroom, a gatehouse, a porter's lodge and a wall walk or tower roof burn full whenever it is dark, all night long. Those in the open (the walk, a tower's roof, the gatehouse's platform, the torches inside the gate) are out by day. The household's own lights (hall, chambers, kitchen, barracks) keep the household's hours.
- 0.11.1: a hand-made floor with no list of lights has none (MG-16).
- 0.11.1: **a light the GM changes by hand stays as the GM left it** (bug check 2). The clock writes on each light (flag `clock`: `on`, `bright`, `dim`) what it last left there. A light put out or lit since is left alone, until it stands so again or the clock itself wants what the GM set; one dimmed or made bigger keeps the GM's size and is still lit and put out by the clock (review: one resized by day stayed out at dusk): a candle put out in the evening is the clock's again once the household is abed, and is lit the next evening. A light moved, or given another colour, is still the clock's. A light from an older scene has no such flag at first and is taken as the clock's once. `syncClock`'s answer counts the lights left alone as `held`. The scene's darkness, its global-light limit, PF2e's darkness sync and the windows still follow the clock whatever is done to them.
- 0.11.1: **one sync at a time** (bug check 12): each waits for the one before it (20 seconds at most) and reads the clock when its turn comes, so time put forward and straight back ends at the hour the clock says.
- 0.11.1: **without Simple Calendar the hour is PF2e's own** (bug check 7): the moment the world was made (PF2e's `worldCreatedOn`, in UTC) plus the world's time, as its World Clock shows; before, it was counted from midnight. With Simple Calendar nothing changed. Survey Sheet still counts from midnight, so in such a world the two disagree until it is changed too.
- 0.11.1: **a cellar and a castle's cells are dark at any hour** (writer.md), so only their own lights show there. Most cellars have none: bring a torch. A lamp there burns from six in the morning to ten at night, day or not, because the room has no window; the cells' guard, who is always awake, keeps the lantern lit all day and night.

## Checks
- (cl-1) {unit} A window wall stops light (`light` NORMAL) and still passes sight and stops movement.
- (cl-2) {unit} The sun: a midsummer day of 14 to 16.5 hours and a midwinter one of 8 to 10 at the origin, shorter winter days further north; midday 0, midnight 0.95, sunset in twilight.
- (cl-3) {unit} The lights by hour, season and lived-in: at 2 AM candles out and the hearth banked; at 8:30 PM in the dark in a mild season candles lit and the hearth full; a summer afternoon no candle in a room with a window and the hearth banked, a cold one the hearth full, the midday meal full; a bedside candle never by day; nothing in an abandoned place; a forge in working hours only.
- (cl-4) {unit} A Foundry light finds its model light by index, or by the nearest within half a square.
- (cl-5) {live} On a built house as Angel: setting the world's time to 2 AM, noon in winter, 3 PM in summer and 8:30 PM moves the scene's darkness (about 0.95, 0, 0, 0.95) and the lights as cl-3 says, within a second or two of the time change; nothing of other scenes changes.
- (cl-6) {live} {player} At night on the built house, Test Player's view: no light outside the walls beside a lit room's window (the 0.4.2 beams gone), the lit rooms warm, the dark ones dark; looking in through a window from outside still sees the lit room.
- (cl-7) {live} The 0.4.2 sample house (built before 0.5.0, no `light` flags) is brought to the clock when a GM page loads: its lights hide and show by the hour like a new build's, and its window walls now stop light (no beams at night).
- (cl-8) {unit} A light the GM put out stays out, one dimmed or resized keeps its size and is still lit and put out by the hour, through a combat round, the night and the next day; put back as the clock left it, it follows the clock; the darkness and the other lights follow all along; with nothing to change nothing is written.
- (cl-9) {unit} Time put forward and back while a sync is still writing ends at the hour the clock says.
- (cl-10) {unit} Without Simple Calendar the hour and the day are PF2e's World Clock's, or the bare world time where the world has no such date; with it, its own reading, whatever PF2e's date.
- (cl-11) {live} On a built house at 9 PM, a lit candle hidden by the GM stays out when a combat round moves the time; in a world without Simple Calendar, the API's clock (`calendarNow`) gives the hour PF2e's World Clock shows.
- (cl-12) {unit} When the time moves, the scenes someone is looking at are lit first, then the active one, then the rest (0.11.1's live test: with 120 built scenes the map on screen followed ten seconds late).
- (cl-13) {unit} When the time moves again while an update is still going round, the scenes someone is looking at get the new hour at once, the rest go on with it, and every scene ends on it.

## Traps

## Open items
- Since 0.5.2 a place on a spot sets `model.spot` (spot.md), so its darkness follows the spot's latitude; checked live in sp-3.
- Two bright lights a few squares apart bleach a pale stone floor (a crypt's burial hall, 0.13.0, seen as a player): a white token is told only by its outline there, and the pieces lose their marks. Lights that overlap in one room want less strength each.
