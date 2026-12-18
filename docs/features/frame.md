---
feature: frame
files: [scripts/frame.mjs]
functions: []
dependsOn: [paint, writer, place, render]
since: 0.7.1
---
The framed painting: a building standing in a big stretch of open ground is painted in its own frame, the ground round it on its own, and the two joined.

## Decisions
- **The painting must keep the model's walls** (the module's rule: the model wins). On 0.7.0's chapel over a crypt Google painted the chapel about twice its size, because the chapel was a small building in the middle of a big empty yard (the crypt below runs on under the yard, so the level is the crypt's size); the walls in play missed the painted ones (Rhea, 2026-12-14, 10:42 PM: "the staira ... look cut off and out of place in the ground floor"). Every building from a brief fills most of its map and was painted true, so the fix makes a lone building's painting look like theirs.
- **0.8.2: a roof's frame keeps its chimney** (0.8.0 live: the miller's house's chimney didn't show on its roof from the mill's upper floor): the frame of a building with no floor that high carries its ground floor's chimney stacks (`roofStack`), photographed rising through the roof, and the roof's prompt counts them; a roof with none says no chimney.
- **0.8.2: a lone building's upper floors on the ground floor's yard** (Rhea, 2026-12-17, card "Keep the ground floor's yard on a lone building's upper floors?": "Yes, same yard on every floor"): as a site's are, a house's, shop's, smithy's or tower's upper floor is painted in one frame round the whole building (`upperFrameOf`: the ground floor's footprint and SITE_MARGIN squares round, `up` and `box`), laid on the ground floor's own finished painting; only the building and half a square round it come from the frame's painting.
- **0.8.2: a frame keeps only its own flights' bare places** (`later`, place.mjs), moved into the frame's squares, so a barn's frame doesn't name the farmhouse's stairs.

- **0.9.0:** a castle is painted building by building (a frame a building on the ground, its ground keeping the curtain, gate passage and stair base) unless the brief's `frames: false` asks for one picture a floor (Rhea's sample painted both ways; Fable review 21 found one picture a floor lost the keep's flights and moved pieces, castle.md); `paintCount(place)` gives the least and most paintings a build will take, shown with the cost before it builds.
- **0.9.0, Fable review 22:** a roof frame's words say both slopes, the sunlit and the shaded, are shingles (C3-1: a shaded slope came out as turf); the wall top over the gate is the very same walk as on either side, same flags and merlons (C3-5: a dark cobbled patch).
- **0.9.0, Fable review 23:** in a castle, `joinFrame` lays a building's painting only inside the curtain's inner face (a blur's half-width in from it), or to the building's own outer side where it stands in the wall: a frame's margin had reached across the curtain and its painting laid grass over the walk (C4-3). The frame itself keeps its margin: test build 5 cut the frames at the face, and the stable's and storehouse's walls on that edge went unpainted. The walk's flat frame over the gate is laid whole.
- **0.9.0 (cheaper painting):** `paintCount` also splits its count for the estimate (store.md): `checked` (the asks with a look, which may be repainted), `plain` (the ground round the frames and a roof's frame) and `flights`; `least` and `most` are as before.
## How it works, 0.7.1
- `frameOf(place, floor)`: a ground floor (elevation 0) in its yard whose rooms and YARD squares round them cover at most FRAME_SHARE (0.6) of the map gets a frame (whole squares, inside the map); no building from a brief does (fr-1).
- `framed(place, floor, R)`: the place seen through the frame, a place of its own R.w by R.h squares with only that floor, every room, wall, opening, piece, light, path and stair moved by (-R.x, -R.y), only the pieces and lights whose middle is inside. Every prompt, photograph and check runs on it unchanged.
- `yardOnly(floor, R)`: the floor with no building: no rooms, walls, openings or lights, only the yard's own pieces outside the frame. `surroundPrompt` asks for open ground only, in the building's season words, and forbids any building.
- At the build (writer.mjs, with or without Paint ticked, so a floor painted later from the API is framed too) a framed floor also gets `floors.<id>.frame` = { R, photo (the frame's photograph, stairs left out), pad, around (the ground's photograph), aroundPad }.
- `requestPaint` on a framed floor with no painted ground yet asks for the ground (`part: "surround"`, no round, no look); `afterSurround` (the asking GM's page) crops it to the map, keeps it as `frame.surround` and asks for the building (`part: "frame"`), which is checked and repainted as any building in the frame's own squares (paint.md). `joinFrame` lays the kept painting on the ground at the frame's squares, blended inside each side that isn't the map's edge (the mask's sharp edge 2.5 blur widths in, BLEND 0.8 squares of blur, so it has faded to nothing at the frame's edge), uploads it and shows it; the door picture is taken from the joined picture. `answer` never puts either part on the level by itself.

## How it works, below ground (0.7.1 test build 3)
- A crypt's level (`outside` rock or earth) is framed too, always when the frame leaves any rock out: its rooms and `ROCK_MARGIN` (2) squares of rock, painted as any floor is; the surround is plain rock (`surroundPrompt` says nothing built: no room, passage or steps). Why: test builds 1 and 2 gave Google a crypt in a wide field of rock, and it painted a long stair passage, then a whole stone room, out in the rock.
- `matchTone` (pure, here; paint.mjs `joinFrame` calls it before the mask): Google darkens the edges of a frame's painting, which showed as a darker band round the chapel. A gain per channel, from the ground's and the frame's mean colour in a ring 0.6 squares deep along each blended side (kept within 0.6 to 1.6), is applied in full at the frame's edge and fades to none within `R.m` squares of it, so the building is untouched.

## How it works, 0.8.0
On a site's upper floor `framesOf` adds a roof's frame (`roof: true`) for each building with no floor that high; its view holds only that roof and is painted from `surroundPrompt`'s words, with no look. **A site** (0.8.0, site.md): `framesOf(place, floor)` gives one frame a building (its rooms and `SITE_MARGIN` squares round them; `ROCK_MARGIN` below ground), each tagged with its building; a lone building keeps `frameOf`'s one frame. `framed` keeps only the frame's own building and the yard pieces in it, and words the view as that building alone; `yardOnly` takes the list and leaves the ground with nothing any frame holds (an upper floor's ground keeps the other buildings' roofs). `frameAt(fl, fi)` (moved here from writer.mjs) reads the stored frame or a site's list: frame 0 carries the ground's ask, the others are laid on the last join (`base`). What the yard is: `isYard` (an outside kind, or any piece in no room, such as the farmyard's trough); on a site a yard piece goes to the frame its middle is in, counted half-open so two frames sharing an edge never both take it, else to the ground. A yard piece still reaching over a frame's edge grows that frame round it when that stays clear of the others. A framed floor carries `at`, where its squares sit on the map, so `wallHeight` gives a framed ruin's walls the heights they are written with (review R-1).

A roof frame's words (0.8.0 live, the stable and miller's house roofs painted as lawn): the roof is named on its own line as old wooden shingles with ridge and courses, filling exactly the shape the render shows, never grass, ground, a garden or a floor; the open air is "outside an upper floor" onto "the yard", not a farm's (an inn and a mill have roofs too).

`framesOf` grows no frame round a millrace (`kind: "race"`): it runs the map's full height, so it is the ground's, painted once with the yard.

## Checks
- (fr-3) {unit} The tone match lifts a darkened frame edge to the ground's colour, leaves the building's middle untouched, and does nothing when every side is on the map's edge.
- (fr-1) {unit} A chapel over a crypt is framed (its rooms and 3 squares round them); the crypt below and every house, smithy and shop from a brief are not; the place seen through the frame has the frame's size, its rooms moved, every piece inside it, no problems, and a prompt naming the chapel; the ground has no rooms, walls, openings or lights and no piece inside the frame, and its prompt forbids a building.
- (fr-2) {live} A crypt under a chapel built with Paint ticked: the ground is painted first, then the chapel in its frame and checked; the level shows the chapel joined onto the ground with no seam that reads as a patch, and the scene's walls drawn over the painting at full size sit on the painted walls.

## Traps
- Google fills its picture with the subject: a building in under about half its picture's area comes back bigger than the model. Never send a lone building in a big empty map.

## Open items
- Once the ground is painted, a repaint from the API repaints only the building in its frame; there is no way yet to ask for the ground again (review 0.7.1, 9).
- A yard piece standing across the frame's edge is kept whole by its middle in the framed place and hangs a little past it (review 0.7.1, 7); harmless today (the photograph cuts it at the edge).
- The ground round a chapel is plain grass; a churchyard (graves, a wall, yews) round a chapel would read better and is Rhea's call.
