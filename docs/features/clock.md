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

## Checks
- (cl-1) {unit} A window wall stops light (`light` NORMAL) and still passes sight and stops movement.
- (cl-2) {unit} The sun: a midsummer day of 14 to 16.5 hours and a midwinter one of 8 to 10 at the origin, shorter winter days further north; midday 0, midnight 0.95, sunset in twilight.
- (cl-3) {unit} The lights by hour, season and lived-in: at 2 AM candles out and the hearth banked; at 8:30 PM in the dark in a mild season candles lit and the hearth full; a summer afternoon no candle in a room with a window and the hearth banked, a cold one the hearth full, the midday meal full; a bedside candle never by day; nothing in an abandoned place; a forge in working hours only.
- (cl-4) {unit} A Foundry light finds its model light by index, or by the nearest within half a square.
- (cl-5) {live} On a built house as Angel: setting the world's time to 2 AM, noon in winter, 3 PM in summer and 8:30 PM moves the scene's darkness (about 0.95, 0, 0, 0.95) and the lights as cl-3 says, within a second or two of the time change; nothing of other scenes changes.
- (cl-6) {live} {player} At night on the built house, Test Player's view: no light outside the walls beside a lit room's window (the 0.4.2 beams gone), the lit rooms warm, the dark ones dark; looking in through a window from outside still sees the lit room.
- (cl-7) {live} The 0.4.2 sample house (built before 0.5.0, no `light` flags) is brought to the clock when a GM page loads: its lights hide and show by the hour like a new build's, and its window walls now stop light (no beams at night).

## Traps

## Open items
- (0.5.2) A place on a spot sets `model.spot` (spot.md), so its darkness follows the spot's latitude; checked live in sp-3.
