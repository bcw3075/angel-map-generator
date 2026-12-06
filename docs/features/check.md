---
feature: check
files: [scripts/check.mjs]
functions: []
dependsOn: [place]
since: 0.1.1
---
The check after painting: judges a painting against the model (bare floor still bare, doors and windows still there) and decides the one repaint.

## Decisions
- **A check before the picture is kept, with at most one repaint** (design doc, "A check after painting", from the Fable review of 2026-12-06; Rhea's look note of 10:07 AM: the painting may not add furniture). It runs on the asking GM's page (a canvas, no bridge change, no cost). More than `LIMITS.allowed` (2) doubtful squares in runs asks for one repaint; after it the better of the two is kept and the GM is told. Never more than one automatic repaint a build, so it can't loop; the bridge's hourly guard counts it too.
- **The repaint edits the first painting, it doesn't paint the photograph again** (0.1.1 live, 2026-12-06): the first test build repainted from the photograph with the spots named as bare, and the fresh painting fixed the two added pieces but moved the anvil, the grindstone and the wall pegs (13 doubtful squares against 14). So round 2 sends the first painting itself as the picture, with `fixPrompt`: clear these spots, leave everything else as it is, and the touched rooms' inventory again so a moved piece goes back to its place instead of vanishing.
- **The geometry is never read from the painting**: the check only judges it; walls, doors, windows and lights stay the model's.

## How it works
- `bareSquares` lists the squares the model says are bare: in a room with nothing on them (hung things and rugs count as something), and bare grass a square clear of the building, the paths and every piece (zone "outside").
- `judgePixels` takes the painting's pixels shrunk to `SAMPLE` (16) a square. For each bare square it measures brightness and its spread over the square's middle 60% (clear of walls). Against the median of its zone: darker than `LIMITS.dark` (0.72) of it, or busier than `LIMITS.busy` (2.2) times the zone's spread and at least `busyFloor` (7) more, while not brighter (daylight from a window is busy and bright; a painted object is busy or dark). In a room with a fire (a piece that glows) a darker square counts only when its spread is over `LIMITS.soot` (2) times the zone's: soot, which Rhea allows, is dark but smooth. A flagged square touching another (8 ways) is in a run; a lone square may be a knot or a stain. Doors and windows: the colour of the opening's strip against the solid wall beside it on the same run; under 18 (doors) or 12 (windows) apart it "looks like wall" (reported, no repaint).
- The limits were set on 0.1.0's live painting with 0.1.0's model: it flagged 17 squares in runs, every one on a piece Google added or moved (the bedroom's corner cabinets, the counter along the living room's bottom wall, the moved trough, rack and benches in the smithy), and 6 windows lost; on 0.1.1's own photograph it flags nothing.
- `fixSpots` groups the squares in runs into one spot a run (touching 8 ways, one zone) with words: the room's part (`bareWords`: "the floor against the right wall of the smithy"), the area's size in squares, and where its centre is in the whole picture in percent (by the floor's `pad`), so a spot against a wall is told apart from the piece the model has elsewhere on that wall. `needsRepaint` decides.
- On 0.1.1's first live paintings the check was right about the pieces (the added rack and chest, the moved anvil, grindstone and pegs) and also flagged soot by the forge, which Rhea allows, and the painter's thicker inside wall spilling into the next row; the edit only clears those spots, so a false one costs little.
- `loadCropped` (browser) loads a painting, crops the padding back off by the floor's `pad` (`padTo` in place.mjs) and shrinks it. `afterPaint` in paint.mjs uses it.

## Checks
- (ck-1) {unit} Bare squares come from the model; a flat painting passes; smooth soot in a room with a fire passes and a dark patch with structure there doesn't; a dark block of four squares on bare floor is a run and asks for the repaint with words naming where; a lone dark square doesn't; a bright, busy daylight patch doesn't.
- (ck-4) {unit} The repaint's edit: one spot a run with its size and place in percent, a lone square is no spot, and the prompt lists only the touched rooms again.
- (ck-2) {unit} A door painted over as wall is reported; painted doors are not.
- (ck-3) {live} A real build's painting is checked on Angel's page: the scene's flag `paint.check` holds the result and the GM sees it in words; when the painting is doubtful, one repaint is asked as an edit of that painting at the spots named, and after it the better painting is kept.

## Traps

## Open items
- The zone's median is the reference: a room more than half filled by the painter would move it and pass. Compare with the photograph's own floor colour if that is ever seen (review of 0.1.1).
- The limits are set on one building's paintings (the smithy, 0.1.0 and 0.1.1); check them again on the house and the shop in 0.2.0.
