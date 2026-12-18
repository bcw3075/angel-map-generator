---
feature: paint
files: [scripts/paint.mjs]
functions: []
dependsOn: [writer]
since: 0.1.0
---
The painter's door: the bridge paints a floor's photograph with Rhea's Google key and hands the picture back.

## Decisions
- Each floor keeps its own check result (`place.floors.<floor>.check`, 0.8.2): the stairs ask replaces the paint flag whole, and the 0.8.2 live smithy showed every multi-floor building's checks gone afterwards, so nobody could read why a painting was kept.
- **Her own Google API key, through the bridge** (Rhea, 2026-12-06, 12:13 AM, card "A Google API key of mine"): the key lives in the server's secrets folder and never reaches a browser; paid per picture.
- **Checked, and painted once more at most** (0.1.1, design doc "A check after painting"): see the check feature.
- **The hourly guard's override** (Rhea, 2026-12-06, 10:00 AM): see the module feature's decision.
- **Made once and stored**: a map never repaints by itself; the photograph stays stored beside it (`showPhoto` puts it back).
- **Price** (Google's page, read 2026-12-06): Nano Banana 2.1 about 3.4 cents at 1K, 5 cents at 2K; the setting `paintSize` picks.
- **0.8.2 (u-22): the stairs' notice says where and how far**: a flight still outside its squares after every try says which floor's close-up strayed most, by how much against the limit, and which try is kept, and stays on screen until the GM closes it (`spillWords`).
- **0.8.2:** the join keeps only the building and half a square round it on a lone building's upper floor too (`R.up`, its `box`), as on a site's (frame.md).

- **0.8.3:** a GM's look on its own (`requestLook`) asks the count (`countPrompt`, check.md), as the look after a painting does.
- **0.8.3: a counted repaint is judged by the count** (live, the four-floor house and the smithy on test build 4: three repaints the count scored better, 58 to 46, 31 to 25, 25 to 12, were thrown out because a small chest and a chair, a bedside table twice, or a cradle changed their pixels, each weighing as much as two big pieces): when both rounds were counted, `afterPaint` keeps the one with the lower score (doubtful squares plus four for each major finding) and the pixel comparison's `lost` is recorded but adds nothing; a round whose count was void falls back on the pixels as before.

- **0.9.0** (Rhea's standing order, 2026-12-17, 10:17 to 10:18 PM: "please don't waste time waiting"): a painting the hourly guard refuses no longer fails the build: a notice says so, the GM can press "Allow 30 more this hour", and otherwise the same ask (`retryArgs`: its frame, round, first painting, bare squares, queue and fix words, or a flight's attempt and best) is sent again every five minutes until the guard lets it through.
- **0.9.0 (cheaper painting):** an ask may be answered without the bridge: from the painting store at no cost (`from: "store"`, the answer's `reused: { cost, at }` kept on the flag), or in practice mode with its own photograph; `pending` never hands such an ask to the bridge, and the notice says "taken from the store" or "practice painting" instead of the model and price (store.md). Every later ask of a build (the repaint, the next frame, the next floor, the stairs, a resend) carries the build's `fresh`, `sample` and `practice`, as `retryArgs` and the queue do.
- **0.9.0 (cheaper painting):** an ask may go through Google's Batch (`batch`, bridge 0.14.0: half the price, about 4 minutes): `pending` hands it `batch: true`, and it is stale after 45 minutes instead of 15 (store.mjs `staleAfter`). A painter benchmark's ask (`bench`, bench.md) is a measurement: `answer` touches no level or floor for it, and `noticePaint` hands it to bench.mjs `afterBench` and does nothing else with it but wait out the hourly limit. `afterPaint`'s view and its two judges are `paintView` and `judgeBoth`, shared with the benchmark.
## How it works
- The bridge's painter polls the API's `pending(skip)` on its own page: the oldest waiting ask that isn't stale and isn't in `skip` (the asks the painter has already answered), with `sceneId`, `seq`, `src`, `prompt`, `aspect`, `size` and the world's folder. An ask's time `at` is on the server's clock (`game.time.serverTime`, the same on every page) with the launch it was made in (`game.world.lastPlayed`); it is stale after 15 minutes (45 for a batch ask) or in a later launch (`stale`). It fetches the photograph from Foundry, sends it with the prompt to the image model, writes the picture into that folder on the server's disk and calls the API's `answer(sceneId, seq, { path, model, cost, seconds })`, or `{ failed }` with words.
- 0.3.1: once `afterPaint` has written its final check (a painting kept, not a repaint asked), it hands the kept painting to `paintedDoors` (doors.md), which recolours the floor's door picture from it; a failure there only warns.
- `answer` takes only the ask it names while it waits, only a path in the module's world folder; it sets the level's picture first, then records the result on the flag and the floor's `painted` path, so a failed picture update leaves the ask waiting for the bridge to answer again.
- The look (0.2.0, bridge 0.8.0 on): every paint ask carries `look`, the vision model's words (check.mjs `lookPrompt`); `pending(skip, { kinds })` hands it on, and a bridge that names `look` among its kinds also gets look asks of their own (the scene's flag `look`, made by `requestLook` / `api.paint.look(scene)`: the photograph `src`, the painting `painted`, `prompt`), oldest first among both kinds. An older bridge passes no kinds and sees paint asks only. The bridge hands the look's words back inside the paint result (`look: { text, model, cost }` or `{ failed }`, kept on the paint flag for `afterPaint`), or to `lookAnswer` for a look of its own, which keeps the words and `judgeLook`'s reading on the `look` flag.
- `expireAsks` (the active GM's page, every minute) marks stale asks failed with words, so the GM learns that no painter answered.
- `noticePaint` (on `updateScene`) tells each GM page how it went. On the asking GM's page (`by`) a painting that came back runs `afterPaint`; a failure the bridge marked `limit: "hour"` runs `offerMore`.
- `afterPaint` (0.1.1; asks from before 0.1.1 carry no `round` and are left alone): loads the painting, crops it back to the map when the photograph was padded and uploads the crop, judges it (check.mjs), writes `paint.check` (round, flagged, runs, likeWall, the spots, which was kept), the same check on the floor (`place.floors.<floor>.check`, since 0.8.2: a building's stairs ask replaces the paint flag whole, so `paint.check` alone was lost on every building with stairs) and the floor's `painted`. Too many doubtful squares in round 1: `requestPaint` round 2 with `first` (path, runs) and `bare` (the spots in words). In round 2 the painting with fewer runs is kept and becomes the level's picture.
- `pending` carries the GM's live grant (`liveGrant`: the `paintGrant` setting, this launch, under an hour old on the server's clock, its extra at most 300). `grantMore` adds 30 to a live grant (or starts one) with a new id; the bridge counts each grant's hour from when it first sees its id. `offerMore` asks the GM ("Allow 30 more this hour" or "Not now") and, on yes, writes the grant and asks again with the same round.
- `answer` keeps the bridge's `limit: "hour"` on a failure.
- `answer` writes `doneAt` on the server's clock beside `done` (0.2.1, for the progress panel). A check after painting that throws writes `check: { error }` (0.2.1), so it is never re-run and every GM page sees it ended.
- 0.4.1: an ask with `stairs` (a flight's close-up sheet, stairs.mjs) is answered without touching a level; on the asking GM's page `noticePaint` hands it to `afterStairs` and then sends the next flight; a failed one still sends the next. `paintNext` sends the queue's floors first, then its `stairs`, one flight at a time; `checkLeftovers` also lays a sheet that came back while away.

## How it works, 0.4.0
- The painting goes on the floor's own level (`levelOf`), in `answer`, `afterPaint` and `showPhoto`. When a floor's check has settled (kept, not repainting), `paintNext` sends the next floor in the scene's `queue` (only on the asking GM's page, and only after an ask the build itself made: each such ask carries the build's `rev` as `queue`, so a left-over queue never sends paid paintings after a hand-made ask) and says so; a floor leaves the queue only once its ask is written; a failed painting stops the queue with a notice. In the API, `next` in the paint group sends the next one by hand, and `request` any floor.
- **A failed flight of stairs** (0.4.2, code review MG-3): `stairsFailed` lays the best sheet of its earlier tries; with none, a first failure that isn't the 15-minute expiry (`expired` on the flag) is asked once more; failing that, `layPhoto` (stairs.md) lays the plain photograph's stairs on its squares; each says so in a notice. A flight that couldn't be asked at all, or whose sheet couldn't be laid on, gets the photograph's stairs too. A page that finds a failed flight on load (`checkLeftovers`) lays the best sheet or the photograph's stairs without asking again.

## How it works, 0.7.1
- A framed floor (frame.md) is painted in two asks: `part: "surround"` (the ground, no check, no look, never put on the level by `answer`), then `part: "frame"`, checked and repainted in the frame's own squares (`afterPaint` judges `framed(...)` with the frame's pad), shown and kept joined onto the ground (`joinFrame`); `floors.<id>.painted` is the joined picture, `frame.painted` the frame's own.

## How it works, 0.8.0
On a site's upper floor `joinFrame` keeps only the building (or roof) and half a square round it from the frame's painting (`tight`), so the yard stays the ground floor's own. **A site is painted a frame at a time** (0.8.0): after a frame's check settles, `afterPaint` asks the next frame of the same floor (`fi + 1`), laid on the last join (`frame.base`); only after the last frame do the doors and the next floor follow. A join that fails keeps the last good picture as the next frame's base, and `requestPaint` refuses a later frame with no base, so one bad join never drops the buildings after it. `joinFrame` on a site draws the ground at the frames' own sharpness (up to 4,096 pixels across), so a building isn't blurred by being joined onto a big map.

## Checks
- (pa-6) {live} A building with floors built with Paint ticked: after the ground floor's check the next floor is asked by itself, and so on to the last; each painting lands on its own level only.
- (pa-4) {live} With the bridge's painter not answering, an ask turns failed with words after 15 minutes and the GM sees the notice.
- (pa-1) {live} A build with Paint ticked comes back painted within a minute: the level shows the painting, the flag says done with the model and cost, and Angel's page shows the notice.
- (pa-2) {live} With the bridge's painter off or without a key, the ask comes back failed with words saying why, and the photograph stays.
- (pa-5) {live} The same smithy repainted from 0.1.1's photograph and prompt adds no furniture of its own: the check finds no run, and looked at with the walls over it, doors and windows are where the model has them (the proof Rhea asked for).
- (pa-3) {live} The painting keeps the layout: walls, doors, windows and the named pieces where the model has them (looked at against the photograph, both sent to Rhea).

## Traps
- Before showing a painted place, draw the scene's walls over EVERY level's painting at full size, not only the level the change was about. 0.7.0: the crypt's walls were checked, the chapel's weren't, and the chapel had been painted at about twice its model size.

## Open items
