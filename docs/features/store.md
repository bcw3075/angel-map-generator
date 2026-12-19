---
feature: store
files: [scripts/store.mjs]
functions: []
dependsOn: [paint, stairs, writer]
since: 0.9.0
---
The painting store and practice mode: a painting already paid for is reused at no cost, and a practice build pays for nothing.

## Decisions
- **0.9.0 (cheaper painting):** every painting the bridge paints is kept in a store beside it, under a key over everything that decides the picture (the photograph's own bytes, the prompt, the look's words, the shape, the size, the try, the sample, paid or practice). An ask whose key is stored is answered from the store at once, at no cost, and never reaches the bridge. The same place photographed twice gives byte-identical photographs, so rebuilding a place pays only for what changed.
- **0.9.0 (cheaper painting):** the store is plain files in the module's world folder (`store-<key>.json`, one sidecar a painting, next to the painting itself), not a world setting or a flag: it survives deleting the scene, costs no client anything on a document write, and a missing or broken sidecar is just a miss.
- **0.9.0 (cheaper painting):** practice mode (the world setting `paintMode`, also in the build dialog): nothing is painted or paid for; the photograph itself stands in for each painting, so a whole build, with its checks, joins, queue and stairs, can be tried for free.
- **0.9.0 (cheaper painting):** "Paint fresh" in the build dialog skips the store for that build and stores the new paintings in place of the old ones; it is not remembered between builds, so a paid build is never fresh by surprise.
- **0.9.0 (cheaper painting):** the mode is read once, at a build's first ask, and every later ask of that build (the repaint, the next frame, the next floor, the stairs, a resend after the hourly limit) carries it, so changing the setting mid-build can't mix paid and practice pictures.
- **0.9.0 (cheaper painting):** a store that fails never holds a painting up: an ask whose key can't be made, or whose lookup fails, goes to the bridge as before; a sidecar that can't be written only warns.
- **0.9.0 (cheaper painting):** the estimate before a build is the world's own: running counts of the paid paintings (`paintStats`) give the repaint rate, the tries a flight and the price, once there are enough of them; until then starting values from the test builds.

- **0.9.0 (cheaper painting):** the painter benchmark's `batch` and `bench` ride a chain the same way (`modeOf`, `modeFields`), neither in the key: a batch picture is the same kind of picture, and a benchmark's sample 1 is the build's own stored painting (bench.md). A bench ask is stored and in the scene's tally, never in `paintStats`.
- **0.9.0 (cheaper painting, slice C):** `way` ("contain" or "mask"; "plain" is left out, so a plain chain's fields are as before) rides a chain the same way, and a fix case's `bench.fix` ({ of, way }) with it (mask.md). Only a masked fix is another ask (another model, a mask sent with it): its key gains the model, the way "mask" and a hash of its rectangles (`maskFields`, read from `way`, `contain` and `maskModel`, all set when it is sent, never from `model`, which the answer overwrites: a done flag keys as its waiting ask did, review C4). A contained ask sends Google exactly what a plain one sends, so its key IS the plain key (review C6): plain and contain share one stored answer, and containing is a step after. Every key made before slice C is the same (mk-4 pins two). The store keeps the raw answer (`entryOf` takes `raw` over `path`): a stored answer is contained again on every hit.

## How it works
- `keyOf` hashes (SHA-256, `crypto.subtle`) the photograph's bytes, then a JSON array of `STORE_REV`, that hash, the prompt, the look's words, the aspect, the size, the try (`attempt`), the sample and "paid" or "practice". `askKey` fetches an ask's `src` (without its `?v=`) and keys it.
- `sendAsk` (store.mjs) is the one way both kinds of ask are written: writer.mjs `requestPaint` (floors, frames, the ground round them, roofs, repaints) and stairs.mjs `requestStairs`. It adds the mode (`fresh` only when true, `sample` only when not 1, `practice` only when true, `batch` only when true, `bench` when given), keys the ask and, unless fresh, reads the store (`storeGet`: the sidecar, checked for its version, key and a path inside the module's world folder, then a HEAD of the painting itself). It writes the ask on the paint flag as before (replaced whole), with `from: "store"` on a hit, and on a hit or in practice answers it itself on the next turn with paint.mjs `answer`: the stored path, model and look at no cost with `reused: { cost, at }`, or the photograph as the painting with the model "practice (the photograph itself)". A stored painting without a look is no answer to a paid ask that wants one.
- `pending` never hands the bridge an ask from the store or a practice one (`forBridge`).
- 0.9.0 (slice C): `sendAsk` takes `way`; a masked fix (`way` "mask" with `contain`) gets `maskModel` before it is keyed, and its mask is uploaded only when the bridge will paint it (no store hit, not practice); `way` is checked (mask.mjs `checkWay`). `storeIdle` waits for every painting this page is putting in the store (the benchmark's contain way reuses its plain way's answer). `staleAfter` gives a masked ask 15 minutes even when its chain is a batch one (the bridge never batches it).
- On the asking GM's page, when an ask is done (`noticePaint`, floors and stairs alike), `recordDone` counts it once: the scene's tally (`tally` in the place flag: `paid`, `reused`, `practice`, `looks`, `dollars`; a dotted write, so nothing else of the place is touched), the world's paid counts `paintStats` (`first` checked first-round asks, `repaints`, `flights`, `sheets`, `pictures`, `dollars`; reused, practice and benchmark asks count in none), and a paid or practice painting that wasn't reused goes into the store (`storePut`, the paid and practice ones under different names; a failed look is stored as none). The writes are fire-and-forget and never hold the check up.
- Castles part 2, slice D (a roof painted once): `sendAsk` waits for `storeIdle` before reading the store, so a roof asked again on the next level finds the one painted for the level below. A fresh build reads the store too, but takes only what was stored since its own queue began (`ask.queue`, the build's `rev`, against the entry's `at`), so it never reuses what was there before it and still pays for each roof once.
- `estimate(paintCount(place), paintStats, size)`: `checked * (1 + repaints / first) + plain + flights * sheets / flights` pictures (0.6 and 1.7 until 20 first paintings and 10 flights are counted) at `dollars / pictures` each (0.045 at 1K and 0.062 at 2K until 20 pictures). frame.mjs `paintCount` gives `checked`, `plain` (the ground round frames and a roof's frame), `flights`, `least` and `most`.
- When a build's painting is over (paint.mjs `paintNext` finds nothing left after this page's own ask), one notice says what it took: "paid 3, reused 9, about $0.14".
- The API: the paint group's `store`: `key(scene)`, `get(key, practice)`, `stats()`, `tally(scene)`; `api.paint.request` and `api.paint.stairs` take `fresh` and `sample`.

- **Review fixes (0.9.0):** every store read gives up after 15 s and counts as a miss; a stored or practice ask its page never answered is answered when that page loads (`answerLeftover`); the world's counts keep pictures and dollars by size, and the estimate uses a size's own price once it has 20 pictures.
- Castles part 3: `tallyCopies(scene, n)` adds the tower copies laid from a set's painting to the tally (`copied`); `tallyWords` adds "N towers laid from their set's painting at no cost". A set's frame's key is the same in every castle of that means and condition, so a second castle takes its towers from the store (u-34).

## Checks
- (rs-1) {unit} A store key is the same for the same inputs and changes when any one field changes (bytes, prompt, look, aspect, size, try, sample, mode); the sidecar's name; a sidecar outside the module's folder or of another version or key is refused.
- (rs-2) {unit} One fix, one frame: on a farm, an inn and the small fort, changing one indoor piece of one building (its words or its place) changes that building's frame (photograph, prompt or look) and nothing else: the ground and every other frame stay identical, so they are reused.
- (rs-3) {unit} The estimate uses the starting rates with too few counts and the world's own with enough; `paintCount` keeps `least` and `most` as before on a house with stairs, a farm and the fort.
- (rs-4) {unit} A resend after the hourly limit keeps `fresh`, `sample` and `practice`; `pending` skips store and practice asks; the tally and the paid counts add one step an ask.
- (rs-5) {live} A practice build of a farm comes back whole with no paid ask: every floor and frame shows its photograph, the checks run, the stairs are laid, the API's store `tally(scene)` counts only practice, and the bridge's painter took nothing.
- (rs-6) {live} The same place built twice in paid mode: the second build's notice says each painting was taken from the store, the bridge paints nothing, its tally is all reused at $0.00, and the paintings are the first build's files.
- (rs-7) {live} With "Paint fresh" ticked the same place is painted again by the bridge, and a third build reuses the new paintings.

## Traps
- The asking page writes a store or practice ask and answers it itself: the answer waits for the next turn, so the caller's own next write (a floor taken off the queue, the floor's picture) lands first, and the two writes stay separate updates, so `noticePaint` sees the ask done.

## Open items
- A painting that came back while its GM's page was away (`checkLeftovers`) is checked but not counted or stored: counting it on load would count it again at every load.
- A fresh build's "since" compares the entry's `at` with the build's `rev`, both from this page's clock: two GM pages with clocks far apart could take an older roof as this build's (not seen; only one GM page builds).
- Practice stairs: the "painting" of a flight's close-up sheet is the sheet itself, so the striped placeholder is laid on the floors where the steps go.
- Sidecars are never cleaned up; a painting deleted by hand only makes its sidecar a miss.
- Two pages signed in as the same GM user would both count and store a painting (review A3).
- A sidecar is trusted by its key, version and folder only: someone able to upload into the world folder could point one at another picture there (review A10).
