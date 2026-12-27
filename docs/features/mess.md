---
feature: mess
files: [scripts/mess.mjs]
functions: []
dependsOn: [place, render, lived]
since: 0.20.0
---
The lived-in mess that needs its own spot: hay spilling out of the stalls, a thing or two left lying in every other kind of room.

## Decisions
- 2026-12-24: Rhea, on paintings of a new inn and manor: "Barns are not usually very clean", and she liked "some clutter and perhaps some hay spilling out of the stalls" (her spelling tidied). The builder draws it as well as the words saying it ("you have control of the builder so you can direct it that way in combination to the prompts").
- 2026-12-24: Angel, agreed with the painter's side: the builder draws what has a place (hay before a stall, a fork, a rope, sacks, a bucket, a broom, a blanket); trodden straw, muck and crumbs all over the floor stay the painter's words (`lived.mjs`).
- 2026-12-24: Angel: stables and barns in 0.20.0; every kind of room in 0.21.0 (`ROOM_CLUTTER`, by the room groups of lived.md), each thing one the room's work leaves.
- 2026-12-24: Angel: a richer household is tidier: one room in ten of a humble place has nothing lying about, one in four of a comfortable one, more than half of a grand one (`TIDY`).
- 2026-12-24: Angel: no coil of rope on a floor (a clay pot in 9 of 12 free drafts).
- 2026-12-25: Angel, from Fable's look (round 113): a place left for years has fallen things (`FELL`, `fallenIn`): dead leaves, plaster and laths, a broken chair on its side, a smashed crock, splintered boards. Never in a castle, whose paintings are shared, nor in a fallen place, which has its rubble.
- 2026-12-24: Angel: about half the stalls are swept (one in eight before Fable's look: every stall spilling read as a pattern), and every fan of hay differs in width, depth and edge, so a row of stalls is no row of copies.
- 2026-12-24: 36 free drafts, judged blind by Opus: the drawn hay is painted as loose hay in 36 of 36 and shuts no doorway; clutter asked for in words (hay, a feed trough in each stall) turned stalls into beds in 12 of 12 coach houses and inn stables, so the mess is drawn and a draft is sent no words for it. A neat coil of rope came back as a clay pot (9 of 12): it is drawn as loose loops with an end trailing off.

- 2026-12-25: Angel, from Fable's second look (round 114): a room people work in (`BUSY`: barn, stable, kitchen, workshop) is tidy at most 12 times in 100, whatever the owner's means; 40 to 60 in 100 stalls spill, never none; the mess a place has least of is taken first (`tell`, `told`), so rooms don't repeat each other. This wins over the lines above on stalls and tidiness.

## How it works
- `messUp(place)` runs last in `placeFromBrief`, before the facts are stamped, on rolls of its own (kind, size, seed, floor, room): no other piece, light or word moves for it.
- A room is messy by its kit or purpose (`MESSY`) or because it has stalls. `fanOf` lays a `spill` against a stall's open side (or a hay heap's), 0.4 to 1.3 squares deep, tried shallower when it doesn't fit, else left out. One to four `clutter` pieces by the room's size, along the walls, never two of a kind the room has already (`CLUTTER`).
- In any other lived-in room `roomMess` lays one to three things by its size, beside the piece they belong to where they have one (boots by a bed, kindling by the fire). A cow house and a hay barn are messy as a stable is, without the horses' things.
- A place has one dog's blanket and a building one broom left out (`once`). A dairy or scullery has its own list (`WASHROOM`): no sacks, no straw on a wet floor.
- Both kinds are flat and walked over: they stop, slow and cover nobody. None lies in a doorway's squares, at the foot or head of a stair, under or over a standing piece, or outside its room. A leaning thing leans where nothing hangs.
- A piece of mess carries its room's building (`bld`), or a building painted by itself drops it. A castle's towers of one set take their master's mess through the set's transform, for they share its painting.
- `messWords` ends the room's line in the prompt with them once ("; lying flat: ..."); the room's list of pieces leaves them out (`mess: true`). When the prompt is over the bridge's length these words go first, but for the hay at the stalls: the things are drawn. The free painter gets no words for them yet: its side sends the ones that work.
- `render.mjs` draws them on clear ground (`drawKeepTop`, shapes `spill` and `clutter`): single stalks, thick at the stall and ragged at the far edge.

## Checks
- (ms-1) {unit} Every lived-in stable and barn has hay before some of its stalls and something along a wall; none of it in a doorway, over a standing piece or out of its room; it changes no square of the fight; places left for years have only fallen things.
- (ms-1b) {unit} A building photographed by itself keeps its hay and clutter.
- (ms-2) {unit} Two stalls' hay differ; the same brief gives the same mess; without it the rest of the place is the same.
- (ms-4) {unit} Every kind of lived-in room has mess that fits its work, off the doorways and clear of every piece; a grand room is oftener tidy than a poor one; only fallen things lie in a place nobody lives in.
- (ms-5) {unit} A building painted by itself keeps all of its mess: inn, manor, farm, castle.
- (ms-3) {live} In a built inn's stable a token walks over the hay and the clutter at full speed, as the GM and as Test Player.

## Traps
- `drawKeepTop` is only asked for a keep's pieces and a few named kinds: a new shape drawn there shows as a plain box until `drawTop` lets it through.
- `place.site` isn't known while a place is furnished; this runs after.
- A piece with no `bld` is dropped when a building is photographed by itself (`framed`): the mess lost all its hay there until it carried its room's (0.20.0, found by the farms build).

## Open items
- The free painter gets no words for mess until its side sends ones that work; its next training round may change that.
