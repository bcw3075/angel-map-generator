---
feature: paint
files: [scripts/paint.mjs]
functions: []
dependsOn: [writer]
since: 0.1.0
---
The painter's door: the bridge paints a floor's photograph with Rhea's Google key and hands the picture back.

## Decisions
- **Her own Google API key, through the bridge** (Rhea, 2026-12-06, 12:13 AM, card "A Google API key of mine"): the key lives in the server's secrets folder and never reaches a browser; paid per picture.
- **Made once and stored**: a map never repaints by itself; the photograph stays stored beside it (`showPhoto` puts it back).
- **Price** (Google's page, read 2026-12-06): Nano Banana 2.1 about 3.4 cents at 1K, 5 cents at 2K; the setting `paintSize` picks.

## How it works
- The bridge's painter polls the API's `pending(skip)` on its own page: the oldest waiting ask that isn't stale and isn't in `skip` (the asks the painter has already answered), with `sceneId`, `seq`, `src`, `prompt`, `aspect`, `size` and the world's folder. An ask's time `at` is on the server's clock (`game.time.serverTime`, the same on every page) with the launch it was made in (`game.world.lastPlayed`); it is stale after 15 minutes or in a later launch (`stale`). It fetches the photograph from Foundry, sends it with the prompt to the image model, writes the picture into that folder on the server's disk and calls the API's `answer(sceneId, seq, { path, model, cost, seconds })`, or `{ failed }` with words.
- `answer` takes only the ask it names while it waits, only a path in the module's world folder; it sets the level's picture first, then records the result on the flag and the floor's `painted` path, so a failed picture update leaves the ask waiting for the bridge to answer again.
- `expireAsks` (the active GM's page, every minute) marks stale asks failed with words, so the GM learns that no painter answered.
- `noticePaint` (on `updateScene`) tells each GM page how it went.

## Checks
- (pa-4) {live} With the bridge's painter not answering, an ask turns failed with words after 15 minutes and the GM sees the notice.
- (pa-1) {live} A build with Paint ticked comes back painted within a minute: the level shows the painting, the flag says done with the model and cost, and Angel's page shows the notice.
- (pa-2) {live} With the bridge's painter off or without a key, the ask comes back failed with words saying why, and the photograph stays.
- (pa-3) {live} The painting keeps the layout: walls, doors, windows and the named pieces where the model has them (looked at against the photograph, both sent to Rhea).

## Traps

## Open items
