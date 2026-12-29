---
feature: spot
files: [scripts/stand.mjs]
functions: []
dependsOn: [yard, brief, clock]
since: 0.5.2
---
Where it stands: a building tied to a spot on a Survey Sheet, its yard matched to the land there and its clock to the spot's latitude.

## Decisions
- **Its own painted yard, matched to the spot** (Rhea, 2026-12-11, 12:13 PM, card "How should the outside be drawn when a building sits on a Survey Sheet spot?": "Its own painted yard", as recommended, over "Set into Survey Sheet's map" and "Both, chosen per build"): the yard stays the Map Generator's own, painted in the same look; the spot gives its ground, its trees, what grows at its edges and its season.
- **Survey Sheet reads the land; the Map Generator never plans land itself** (0.5.2): Survey Sheet 0.15.0 gained `api.readLand`, the same plan its encounter maps are drawn from, read as plain data with a schema number, without making a scene. One home for the land's rules (terrain, species by height and latitude, season by height and latitude); the Map Generator refuses a schema it doesn't know.
- **Three choices in the dialog** (Angel's, 0.5.2): nowhere in particular (the 0.5.1 yard, latitude 45°), where the party is, or a spot clicked on an overland sheet or the World Map after pressing Build. Offered only when Survey Sheet 0.15.0 or later is on; in a world without it nothing changes.
- **The land is read at the place's own size, centred on the spot** (0.5.2): the shell's size is known before the yard, so a square of the read is the same square of the place, and the spot is the building's middle.
- **Water isn't drawn yet** (0.5.2): a spot whose building squares are more than a quarter under water is refused ("pick dry ground a little away"); water in the yard is drawn as dry ground and the GM is told how many squares. Drawing a creek or pond in the yard is an open item.
- **0.14.0: the land decides what the building is made of**: the brief's country is read from the spot (surroundings.md `countryOfLand`) and wins over the window's. The line after a build says it.

## How it works
- `stand.mjs` (Foundry): `surveySheet()` (Survey Sheet's API when it is on, has `readLand`, `worldPoint`, `partyPoint` and a `landSchema` in yard.mjs `LAND_SCHEMAS`), `STANDS`, `pickSpot(choice)` (the party's point, or one left click on the canvas of a sheet or the World Map; a right click or two minutes cancel; refuses before waiting when the scene shown isn't one), `landAt(spot, cols, rows)` and `standWords(place)` (the GM's line).
- The build window's "Place" (window.md; "Where it stands" before 0.12.1; kept between builds), then main.mjs `buildDialog`: `pickSpot`, `footprintOf` (brief.mjs) for the size, `landAt`, yard.mjs `landProblems` (stop or warn), and `placeFromBrief(brief, { land })`.
- What the read does to the place is yard.mjs (yard.md): `place.spot` = { x, y, from, latitude, elev, ground, slope, water } (world miles and feet), `place.yard.ground`, `groundWords` and `season`. The clock reads the spot's `y` (clock.md `momentFor`); the writer keeps a season already set.
- 0.14.0: while a spot is waited for, a card says "Click where the building stands on this sheet. A right click cancels." and stays until it is done (progress.md `waitFor`); it had been a notice that faded.
- **0.21.1**: the click-the-spot line says "where it stands": it may be a camp.

## Checks
- (sp-1) {unit} The read's use: yd-5 and yd-6 in yard.md (trees where the land has them, the ground, edge planting and season from the land, water refused or warned, an unknown schema refused, no spot unchanged).
- (sp-2) {live} As Angel on PF2 Test with Survey Sheet 0.15.0: the build window offers "Place"; "A spot I click" on an overland sheet builds a house there whose yard has the land's ground and trees (compare `api.readLand` at the spot) and whose `place.spot` is the clicked point; a right click cancels and builds nothing; with an ordinary scene shown it says to open a sheet.
- (sp-3) {live} "Where the party is" builds at the party token's point on its sheet; the scene's darkness follows the spot's latitude (the API's clock `moment` against `sunTimes` at the spot's y).
- (sp-4) {live} One building on a spot painted: the painting shows the land's ground and trees in the season told, and the check keeps it.
- (sp-5) {live} The card stays while the spot is waited for; a click ends it and builds; a right click ends it and builds nothing.

## Traps

## Open items
- Water in the yard (a creek or a pond through it) is drawn as dry ground; draw it from the read's water grid.
- Since 0.6.0 each tree keeps its trunk's size from the read (`trunk`, radius in feet), and its trunk is a ring of walls (fight.md). A tree on the ground floor isn't seen from an upper floor's open air.
- The slope is read (the spot's `slope`) but not shown.
- "Back to the overland" from a building, as Survey Sheet's encounter maps have.
