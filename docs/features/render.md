---
feature: render
files: [scripts/render.mjs, scripts/named.mjs, scripts/vendor/three.mjs, tools/review/small.mjs, tools/test/render.mjs, tools/build-three.sh, tools/three-entry.mjs]
functions: []
dependsOn: [place]
since: 0.1.0
---
The photographer: builds a floor in 3D with three.js and photographs it from straight above.

## Decisions
- **Two different things never share one drawing** (0.21.0; Rhea, 2026-12-25, on a picture of a built place: "the builder still needs improving aswell. I'm not sure what that thing in the lower left is"). Two readers were shown 273 pieces cut from the photographs and got 80 wrong; most of the 80 borrowed another thing's drawing (a pail of water stood for tongs, a coal shovel, a grain measure, milk pails and a broom; a crate for a cheese press, a sack barrow and peats; a brown disc for a churn and three wheels; an empty box for a pigsty). So `scripts/named.mjs` holds a drawing for each such thing, chosen by the piece's own words, and each shows the one feature that names it from straight above: the tongs' handles, the wheel's spokes, the pigs in the sty, the privy's seat. A privy is cut across like every other building, because its roof alone told nobody what it was. A piece whose words say it is rotted or caved in keeps the drawing of a wreck.
- **Doorways, not doors** (0.3.1, Rhea, 2026-12-08, 8:37 PM: the small smithy's "weird double doors on the south ... look tacked on" and the house "not having doors"; then her card "Foundry draws the doors"): try 1 drew each leaf as a full-thickness dark slab, and Google still painted doors outside the wall or gaps. A door is now an empty doorway between its jambs, the floor running through it (0.20.1; a stone threshold before) (a pair is one doorway, with no post where its halves meet); Foundry draws the leaf in play (place.md). The walls of the same run stop flush at a doorway (they ran half their thickness into it, leaving a 3.6 ft gap for a 5 ft door, and Google once painted the store-room doorway half again too wide: Rhea, 9:58 PM, "make sure the door fits the width"), and the jambs are timber-coloured, so the gap is exactly the door's square from post to post.
- **3D skeleton, painted skin** (Rhea, 2026-12-06, 12:12 AM): plain shapes, plain colours and true shadows are enough for the painter (samples F and G were painted from exactly that), so no scanned asset library.
- **The honest photograph** (0.1.1, the Fable review of 2026-12-06): every piece Google invented in 0.1.0's painting sat on a dark shadow of the photograph, so the photograph must stop showing things that aren't there: light from almost straight above, each piece drawn so it reads as what it is, doors as leaves, windows that read, a body for every light.
- **three.js inside the module** (MIT, design doc): only the parts used, bundled and minified by `tools/build-three.sh` (about 540 KB).
- **Fable review 1 (0.8.0):** an arrow slit is drawn as full-height wall with a narrow dark slot, so Google paints a slit, not a window.
- **Fable review 2 (0.8.0):** a pigsty is drawn as trodden mud in a low rail fence (`pen`).
- **Fable review 3 (0.8.0):** a windmill's sails are drawn as a lattice of stocks and frames (`sails`).
- **Fable review 4 (0.8.0):** sails on a side face are drawn upright.
- **0.8.2 (0.8.0 live: a chapel's painted floor kept the photograph's pink, green and blue flags):** stone flags vary in grey only, a little lighter or darker, so the painter reads one stone.
- **0.8.3: an archway has no threshold** (Fable review 15, R83-15-4, and live on test builds 4 and 5, R83-16-3): the grey stone threshold strip the length of an archway's gap was painted as a low stone wall across the house's landing arch, even after the paint words said the floor runs straight through. The model now leaves the gap as open floor; the jambs show where it stops. Doors lost theirs in 0.20.1.

- **0.9.0:** the `walltop` floor (the curtain's top seen from above): grey cut stone (castle.md).
- **Castles part 2, slice C** (castle.md): a portcullis is drawn as its slot in the floor between two jambs, with its bars across when it is down; piece shapes `grate` (a murder hole's iron grid), `winch` (a drum between two posts) and `cauldron`.
- **0.9.2: the photograph shows each thing as what it is** (the owner, 2026-12-21; ledger rounds 40 and 41): the builder is the truth for the painter, so a roof, a stall, a flight and a rack of arms must be modelled in the form they would have, not as a slab, a coloured box or a striped strip. Render only: no wall, door, light, piece or place in the model moved for it, but for the roofs' new `form`.
- **0.9.2: what a piece holds is drawn from its label** (the planner, 2026-12-21): the furnishing already writes "a rack of spears and halberds", so the label is read (`goodsOf`), not a new field on every piece. A label that names nothing known keeps the plain drawing.
- **0.13.0: the light comes from the upper left** (2026-12-22, design doc, "The sun moves to the upper left"): the sun stands a few feet north-west of overhead (`SUN`), so north and west slopes are lit and shadows fall right and down. Until then it stood south-east of overhead. Why the top: people read shading as lit from the picture's top, and a ridge lit from below can read as a valley (small lab studies). Why the left: most of the paintings the owner praised, and Survey Sheet's ground, are lit from there; the evidence for left over right is thin, so this is the planner's call. The painter's words still say soft light from straight above. A picture already painted is never relit: a scene keeps the photographs of its own build, and only a rebuild takes the new light, on every floor at once.
- **0.13.0: walls, floor and ground apart in value**, at least 7 or 8 L* on the photograph where measured, in places kept up: a wall's top and the floor beside it in ordinary buildings and keeps, stone flags and planks against grass, planks against the ground far below (a keep's tower had been one grey with its flags, and within 4 of its grass). A keep's stone is lighter, and its means are told by hue and stone size, not darkness (humble small warm rubble, comfortable grey, grand large and pale); one left for years is stained and mossy. A grand yard wall is paler than its ground, as its words say, but for the flagged walk a tall one carries. A ruined keep's stumps come nearer their ground (a humble or comfortable one's within 2 to 6 of the grass) and are told by hue, broken tops and shadow. A castle's curtain walk is told from the grass by the pale band along both its edges. Flags beside cobbles, rock or stony ground are still near each other in value and are told apart by pattern. The yard far below an upper floor is darker, its paths with it. No dark line is drawn at a wall's foot: a dark mark is where a painter invents things.
- **0.19.0: a graveyard's graves and a field's sheaves were redrawn** (drawing only, laid in from the painted-look pass): a grave is a low mound with its stone (bare dark earth since 0.20.1), a sheaf is tied at its waist. The bellows, the bar and its casks are drawn as what they are.
- **0.20.0: no patch of daylight under a window** (the free paintings turned it into slabs, smoke and crates), for every kind.
- **0.20.0: stairs are darker at the foot, paler at the front edge of each tread, with a side string**, on boards of their own brown too, for every kind; a little shed, and a privy, is seen by its boarded roof.
- **0.20.0: pieces that read as something else are drawn as themselves**: a cart with its rails and wheels and two shafts, a wagon with one pole and a crossbar, a coach the same with a round-cornered green lacquered roof, trunks behind and the coachman's seat before (a red-brown roof was painted as a cart of planks in 12 of 12 free drafts), a pump on its slab, a mash tun, a barrow, a chamber pot, a basket, a churn, armchairs, a spinet with its keys, writing tables with a pale top, onions with green tops, apples big and more green than red, a rag rug in stripes with a fringe.
- **0.20.0: a table that is a spinet, a dressing table or a desk is drawn so inside `drawGoods`** (`deskTop`): every table is drawn there first, so a drawing further on is never reached. A wrecked coach and a broken wagon have a drawing of their own (`drawWreck`), a carriage is drawn the way it faces, old canvas and rotted sheaves are grey, hay is green-gold.
- **0.20.0: the glow before a hearth is a third as strong**: it came out as flames on the rug.
- **0.20.1: small pieces a stranger could not name have a drawing of their own** (39 kinds, hung things above all): [things.md](things.md). `layThing` lays the drawing flat over the piece, before any other shape is tried.
- **0.20.1: no sill in any doorway** (counted on the free painter's pictures, 2026-12-27): the dark sill was painted as a shut door or a beam in 156 of 156 doorways; with the inside floor running out to the wall's outer face 320 of 338 stayed open. It replaces 0.3.1's threshold and a keep's pale one. `throughFloor` picks the floor: the room's own in an outer wall; between two rooms boards before stone, else the larger room's. A flagged floor running out through a side wall was still closed about half the time (three doorways): see 0.21.2.
- **0.21.2: flagstones run on past a side wall** (`floorRunsOn`; the free painter's count, 2026-12-28: open 27 of 27 against 1 of 18): a stone floor that leaves through a left or right wall runs on a third of the doorway's height beyond it, as a doorstep outside or a short tongue on boards, unless the floor beyond is stone too. In every kind of place. Front and back walls stay as they were.
- **0.20.1: a grave is bare dark earth**, no green blades: the old one was painted as straw 6 of 6, this as a grave 6 of 6.
- 0.21.0: shapes for a farm's threshing floor, drain, plough and shelter, a stone garden wall, and the things left lying in rooms (mess.md); each strewn thing on a smear of its own colour.
- 0.21.0 (Fable, round 113): what is broken or left is drawn so: a fallen shelter, coop or privy (`wreckshed`), a feed bin open and dark, a plough with a snapped beam, gaps in a fence, a holed grey rug, a dry well. A thrown-down blanket is a crumpled heap (flat and square it read as a crate), the dog's with a bone on it.
- 0.21.0 (after paintings of the new pieces, 6 of each, 2026-12-27): a groom's cot has a plain dark blue blanket (a bed in 11 of 12, against 0 of 12 with stripes on brown), and no quilt has lines; hens are white or buff with a red comb; two pairs of tongs lean one way in their tub (handles all round were painted as a star of spikes); threshed grain is a dull straw-grey (gold glowed like embers); a woodpile shows its round sawn ends (it was painted as planks). Not painted again since.
- 0.21.0 (round 114): the paths of a place left for years go to weeds at every kind but a castle.

## How it works
- Units are feet: x right, z down the map, y up. The ground (reaching past the padding) and paths, each room's floor (a small drawn texture so the painter can tell earth from planks from stone; earth and grass only finely speckled), walls cut by `segments` (a solid wall runs half its thickness past each end so corners close; a door leaf is a square less a quarter foot each end, with stone jambs, so a pair shows its gap, the floor running through it; a window is a low wall, a dark wooden frame across the whole thickness, and a blue pane; until 0.20.0 also a patch of daylight on the floor inside, which painters turned into slabs, smoke and crates), pieces as boxes or cylinders whose tops are drawn by `drawTop` per catalogue shape (a bed's pillow and blanket by its `head`, shelves' uprights and pots, a table's grain, a chair's back away from its table, a wardrobe's two doors, a chest's bands, a barrel's hoops, a forge's bricks and coals, an anvil as a body and a horn, a shop counter with a darker front board on the customers' side (0.2.0), a stool as a small round seat; 0.5.1, the yard: a bench's planks, a lantern post as a dark disc with its lamp, a garden's dug rows with greens, a flower bed's colours, a shrub as leafy blobs, a fence's pickets), sacks as one squashed sphere per bag along the piece's long side (0.2.0), a candle as a small cylinder with a flame, a strong hemisphere sky light, a sun about 87 degrees high (walls cast almost no shadow) and small warm lights at forge and hearth that throw no wide glow.
- `photograph` renders with an orthographic camera looking straight down (so one square is exactly `ppsq` pixels) over the padded area (`padTo`) into its own canvas and WebGL context, returns `{ blob, pad }`, and frees the context. three.js's bundle has no cone: a cone is a cylinder with a top radius of 0. Spheres were added for sacks in 0.2.0 (`SphereGeometry` in `tools/three-entry.mjs`; a new three.js part means rebuilding the bundle, or the page fails with "is not a constructor").
- `tools/test/render.mjs` runs it in headless Chromium and saves the pictures of the 0.1.1 test smithy and the three furnished buildings (0.2.0) to `tools/test/out/` to look at.
- 0.5.2: the yard's ground colour follows `yard.ground` (grass, rough, litter, wet, stony, rock); a `tree` is drawn from above as leafy clumps, a conifer's star of boughs, or bare branches.

## How it works, 0.4.0
- What lies outside a floor follows `floor.outside`: the yard at the floor's level (ground), the yard 10 or 20 ft below and shaded darker with the floors casting the building's shadow on it, and the roofs of `floor.roofs` as shingled slabs just under the floor (an upper floor), or dark earth with no paths (a cellar).
- Stairs are six treads rising away from the foot (`face`) up to 9 ft; a stairwell is its drawing laid flat (treads fading into the dark away from the head) with a railing on its three sides other than the head; casks are a cradle of casks on their sides with two hoops each.

## How it works, 0.4.2
- `photograph` returns `{ blob, pad, map }`: `blob` padded to the image model's ratio (the painter's), `map` the same picture cropped to the map's own squares (the level's; writer.md). With no padding `map` is `blob`. Wall thickness `WALL_T` lives in place.mjs since 0.4.2 (stairs.mjs keeps its close-ups off the walls with it).
- A forge or hearth with no `glow` (an abandoned place's) is drawn with cold grey ash in its pit, not embers (seen live on 0.4.2 test build 1).

## How it works, 0.7.0
Rock outside a crypt is a bedrock texture with no paths. A ruin's standing walls stand at uneven, lower heights; a gap is a broken footing (a breach) or an open floor between stone jambs (an archway); a stub is a run of jagged low blocks; a ruin's windows have no glass. Every new catalog kind has its top-down shape, and braziers glow in the photograph.

## How it works, 0.8.0
`WALL_H` and `wallHeight` come from place.mjs (one height for the picture and the walls in play). New top-down shapes for the farm: stall, hay and bales, haystack, well, cart, muck heap, plough, barrow, bin.

- Castles part 2, Fable review 26 (C1-3): the winch room's cauldron is drawn on its brazier: the iron bowl, its coals glowing round the pot (grey ash when not lit), the trivet's three legs, the black pot.

## How it works, castles part 3, run 2
- A roof with a `ridge` (a castle's building roofs, the roof sheet's swatch) is drawn by `ridgeTop`: shingle courses parallel to the ridge, a ridge strip down the middle, the slope away from the light (south, or east) a shade darker, so the painter sees which way the roof runs. Roofs with no `ridge` are drawn as before.

## How it works, 0.9.2
- **Roofs** (`pitchedRoof`): a gable, a hip or a lean-to as real slopes in the roof's own rectangle, with shingle courses along the eaves, darker down the fall; the shaded slope is about 0.7 of the sunny one to the eye. The shape is roofsheet.mjs `roofShape`, the same reading the painter's words use (frame.md). A flat roof is still the slab, and the roof sheet's swatch keeps its own drawing (`ridgeTop`).
- **Flights**: a tread every ten inches or so of run, touching, with a thin nosing shadow and an even ramp of light from the foot to the head; side walls or strings, a newel post. A spiral's wedges rise round the newel with an even ramp and a dark gap where the turn passes over its foot.
- **Stalls**: an open-fronted pen with thick, dark plank partitions on three sides, straw on the floor, a manger with hay in it and a bucket.
- **Goods** (`goodsOf`, `drawGoods`, and meshes in `buildScene`): racks, shelves, pegs, armour stands, chests, crates, barrels, bins, casks, sacks, woodpiles, beds and tables show what their labels say, in the label's order. `state` is `full`, `old` (spoiled, rusted, dusty), `empty` or `wreck`; `left` is how many an empty one still holds ("a few cracked, mouldered straps still hanging").

## How it works, 0.10.0
- **Coverings** (`coverTex`): a pitched roof is drawn as shingles, slate, stone slabs or thatch by its label (roofsheet.mjs `coveringOf`), each slope one even tone with no ramp from eave to ridge. Low rails and lean-tos cast a soft shade under their eaves.
- **Pieces drawn as what they are**: a domed bread oven with its mouth and hearthstone, a copper pan in a square brick furnace, straw pallets with a blanket, loose hay (tied sheaves only where the label says "sheaves" or "bale"), flat chest lids with straps and a hasp, firewood, coal, an anvil, urns, a muck heap, a kale yard, rope tethers.
- **A portcullis's and a yett's slot** lie above the floor's own finish; they were laid under it and never seen, castles' too.
- What is drawn only for a keep (solid masonry, `pathSheet`, `solidRun`, the yard below) is in keep.md.

## How it works, 0.11.0
- `landing` on a flight says how many of its squares lie flat; the rest climb. A chimney marked `solid` is a stack below its first fire: no flue drawn. `lead` is the gutter between twin roofs. Great broken beams lie over a ruin's drifts of stone.
- **A ladder** (`ladder`) is two rails and round rungs as real timbers, leaning from its foot: the gaps show the floor and the shadow. The hatch far overhead shows its square of light alone, no rope.

## How it works, 0.11.1
- 0.11.1: **what burns** (`burns(piece, dark)`): a brazier's coals glow orange, or in its own `flame` colour (a defiled crypt's cold green-blue); one gone out holds grey ash; one laid ready holds stacked wood; a stand of candles is drawn as candles, not as a bowl of coals. `gone(piece, dark)` says a trough is dry, a stall's straw is old and grey, a bucket is empty.
- 0.11.1: **pews are rows** (`pewRows`): a bench with its back every square, floor between them, facing the altar. **A water wheel** is two rims with paddles between them on an iron axle, seen on edge from above. Both had been one slab with slanting lines across it.
- 0.11.1: a basket of coal is a basket of coal; casks have their rounded ends (MG-11). Food gone bad (its label says spoiled, rotted or mouldy) is drawn dull grey-brown on its shelf or hook, never in a fresh loaf's colour.

- 0.17.0: `burns` moved to catalog.mjs, unchanged, so the fight read can use it without three.js; render.mjs still hands it on.

## How it works, 0.13.0
- `SUN` is the light's one home: the sun lamp, `pitchedRoof`'s slope tone and `lightSide()` ("nw", stamped on each scene, writer.md) read it. The soft shade under a keep's lean-to and hipped eaves lies on the sides away from it. Drawn to match it, by hand: `ridgeTop`'s lit slope, a turned roof laid from the sheet (frame.md), and the small shadows drawn on a piece's own top, which already fell right and down. A flight's ramp of light follows the flight, not the sun.
- A lean-to's fall from pale at the wall to dark at the eaves is gentle: steeper, the ramp itself read as light from the wall's side (Fable, 0.13.0).
- `slopeDepth`: a gable's slopes meet over the middle also when its ridge runs across the longer side; they stopped short there and left a gap (no place the builder makes sets such a ridge; training photographs did).
- **Small marks** (`tools/review/small.mjs`, free): a piece the painter must recognise wants about 64 pixels across at the size the painter works at. That is a rule of thumb, not a cliff: at Google's 1K and on the Draft painter (about 51 to 76 pixels a square) nearly every piece of the benchmark is under it (the smithy 51 of 55, the crypt 28 of 28), those painted right included; at 2K far fewer (none to 17 a picture). The pieces painted as something else were 31 to 46 pixels on their short side: sacks as a stone basin, a trough as a pit, chests as barrels. So a mark under about 50 pixels must be unmistakable by shape and colour.

## How it works, 0.14.0
- **What a roof is covered with** (`coverTex`, by roofsheet.mjs `coveringOf`: the roof's own `cover`, else its label, else shingles). Drawn after a look at 30 pictures (16 map makers' roof pieces that held roofs or sheets of them, the rest photographs): **tile** in small courses, each tile its own tone, a pale ridge; **thatch** in long fine strokes down the slope with no courses, a dark fringe at the eaves; **reed** greyer and smoother, its ridge cap apart; **boards** running down the slope in two overlapping tiers, dark gaps; **sod** mottled and yellowing over a kerb of stones, so it isn't a lawn; **slabs, slate and shingles** as before, the shingles drawn again (they had read as iron). Each keeps two slope values, the shaded one plainly darker.
- **An earth roof** (`form: "flat"`) is pale smooth clay with a low rim of darker mud brick that throws its shade, faint ridges where the beams lie under it, beam ends and rain spouts past the wall: without them it read as a yard.
- **`oldRoof`**: a roof nobody has kept is greyed, patched and mossed, thatch and sod most.
- **Shutters** are plain boards folded back flat on the outside of the wall beside the window, so the picture says "no pane" from above; they stand square where a corner or a chimney leaves no room, hang crooked or are gone on an abandoned place, and are shut on a mill's window over its wheel. A humble window has a post up its middle. Small panes have their leads, glass a cool tint with dark frame lines.
- **A roof's eaves shade the ground** at every building, not a keep's alone (left open in 0.13.0).
- **A watermill's race and wheel** (`waterWheel`) are drawn far below from its upper floors, where bare grass had been.
- **Dry ground** is bare pale earth with a few dry tufts.
- A window with no `glazing` (a place stored before 0.14.0) is drawn with glass, a roof with no cover as shingles.
- **Small marks:** a shutter is about a quarter of a square deep: under what a painter can be trusted to recognise. If it is lost, the GM still has the fight read's words (fight.md); the painting check doesn't count shutters.

## How it works, 0.15.0
- **Stacks on roofs seen from above** (`roofStacks`, roofsheet.mjs, from each roof's record): beside the wall at the eaves for a fire on an outside wall, through the roof for one inside.
- **Shapes:** a footbridge is boards laid across with a beam along each side (it was a rug's shape); a gate in the water is a thin board on edge between two posts; a side channel has stone along its sides and runs open into the race; silted water is mud, weeds and small pools; a broken-off pillar has a ragged dark core, cracks and chips.
- The upper floors' ground shows the spillway beside the race. The footbridge, the plank and the gates are not drawn there yet.

## How it works, 0.16.0
- The ring (rooms with `ring`, strong.md) is laid in the castle's own masonry in any place; a way through it is the room's floor a little darker; a flue in it is a dark shaft; a pit is dark, darkest under its walls. A square post is an oak end grain on a pale pad, turned a little, so it is no stool. A dovecote's roof is a slated cone with the doves' louvre.
- `mossOver`: a place nobody lives in has moss on its curtain, walks and gate platform as on its towers (keeps not). A broken ring's slits are drawn as dark cuts, and a breach has no sill.
- **Pieces redrawn because the free painter misread them** (each proven by the painter thread, three paintings each): a stack is grey cut stone with a sooty flue in a dressed edge (it was a brown box, painted as a wooden one 11 times in 24; now right 21 of 21); rubble is angular grey stones, big over small; a mill's axle is one round timber with iron hoops; a water trough has a thick pale rim, dark water and ripples. A kneading trough holds flour and dough, never water (looked at, not yet painted).
- **0.21.1**: a camp's ground is one drawn sheet (`layCampGround`) and each of its things another (`layCampThing`), from campdraw.mjs, with no light of the scene's on them; what a camp doesn't draw itself is modelled as ever (camp.md).
- 0.21.1: `photograph`'s `soft` (a share of a square) also returns the padded picture out of focus, for a camp's painter (camp.md).
- **0.21.2**: an old road post's stone is a keep's (`keepStone`). A ruin's stairwell whose words say "no rail left" is drawn without its timber railing.

## Checks
- (nm-1) {unit} Every drawing in `named.mjs` draws, holds no stroke that is not a number, puts its canvas back, and no two are the same.
- (nm-2) {unit} In the sample places no pail, crate, sack, wheel, stump, pen or small house is left with its kind's plain drawing unless its words say it is that very thing. A new label that borrows a drawing fails here.
- (nm-3) {unit} A pen or coop shows hounds, hens or pigs only when its words name them.
- (ph-1) {unit} The light has one side, the upper left: the sun a little north-west of overhead, that side as the scene's stamp, and a turned roof's lit slope on its west.
- (ph-2) {unit} A gable's slopes meet at the ridge whichever way it runs.
- (ph-3) {live} A place built in Foundry carries the light's side on its flag, and its photograph's shadows fall right and down.
- (ph-4) {live} {player} As Test Player: a pale and a dark token on the lightest and the darkest floor of a built place, and in a crypt under Foundry's darkness: say what was seen.
- (bc-4) {unit} What is drawn burning gives a light and what gives a light is drawn burning, in the light's own colour.
- (bc-6) {unit} Nothing in a place left for years is drawn with water in it or fresh straw.
- (bc-18) {unit} Food gone bad on a shelf or a hook is drawn dull, never in a fresh loaf's or cheese's colour.
- (bc-7) {unit} Pews are rows with floor between, and nothing slants across a pew or a water wheel.
- (rn-4) {unit} The render test photographs every floor of a house with a cellar and two upper floors and of a smithy with an upper floor and a cellar with no page error; looked at: the stairs rise, the stairwell is a dark hole with its railing, the upper floor shows the yard below and the smithy's roof, the cellar is surrounded by earth.
- (rn-1) {unit} The render test makes a picture of the test building at 1280 x 1024 with no page error; looked at: doors as empty doorways with the floor running through (0.20.1; 0.3.1: the front pair one doorway), windows with frame and pane, every piece reads as what it is, no long shadows.
- (rn-7) {unit} In the render test's photograph of a house, the outer half of every outside doorway has the colour of the floor inside, not of a sill, the path or the grass.
- (rn-6) {unit} Flagstones run on a third of a side doorway and no other floor or wall does (0.21.2). Every doorway (a yard's own gate apart, with yard on both sides) of a house, an inn, a keep, a castle and a crypt has a floor to run through it: the inside one in an outer wall, boards before stone between rooms.
- (rn-3) {live} Rebuilt from the button, the small smithy and the medium house (layout 1) come back painted with an empty doorway at every door and no painted door anywhere (none outside the wall), and Foundry's door picture sits on each door wall, in the gap, looked at full size over the painting.
- (rn-5) {live} Rebuilt from the button, the four-floor house's landing archways on the upper and top floors are painted as open floor, with no stone strip across them (walls drawn over the picture).
- (rn-2) {live} On a GM's page in Foundry the photograph is made beside Foundry's own canvas without breaking it (the map still draws and pans afterwards), and the time it took is reported.
- (bd-1) {unit} `goodsOf` on a dozen real labels: the goods in the label's order, the state, and how many an emptied rack still holds.
- (bd-L2) {live} A place built in Foundry on the release: its walls, doors and lights are the same as the model's (counted and compared, none moved by the new roofs, stalls and flights), and the level's picture lines up with them.
- (sf-3) {unit} A fire has its stack on every floor over it, and on the roof of its part where an upper floor looks down on that: drawn, counted, said and known to the look, once each.

## Traps
- `shade` multiplies linear light, so a factor f looks about f^(1/2.2) as bright to the eye: 0.5 is not half as bright but about 0.73, and 3 is about 1.65 times. Work out a ramp of treads or a shaded slope for the eye first, then raise it to 2.2.
- `goodsOf` reads labels written for people: "an empty tack rack, a few cracked, mouldered straps still hanging" has a comma inside its list, and a pattern that stopped at a comma drew the rack bare. Try a new pattern on the furnishing's real labels (bd-1), not on made-up ones.

## Open items
- 0.9.2, seen and left (ledger round 41): what hangs on wall pegs and an armour stand are small at their own size; halberd heads are faint on grey stone; a shop's shelves are generic goods; a rack's goods cast no shadow.
