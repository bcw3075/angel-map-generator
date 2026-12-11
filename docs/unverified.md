# Unverified items (one running list)

What a release did not prove, until it is checked live or dropped. Change records add to it with
`guide unverified add "<text>"`; close an item by editing its status in place:
`verified <date> in <version>: <text>. Seen: <what was seen>` or `dropped <date>: <text>. Why: <reason>`.
The gate counts the open ones; above the limit in `.modtools.json` a release must close some.

- (u-1) [0.1.0] verified 2026-12-06 in 0.1.0: Google's Interactions API answer shape for an image edit (the painter reads model_output image blocks; only the stand-in has been seen). Seen: two live paintings read and written by bridge 0.6.0 (19 s and 13 s, $0.0336 each)
- (u-2) [0.1.0] verified 2026-12-06 in 0.1.0: ForcedReplacement as the value of a flags path in scene.update (v14) replaces the paint flag whole. Seen: a new ask on a scene whose flag held a failed answer left none of its keys (reason, model, cost, done)
- (u-3) [0.1.0] open: The module's own control group (notes layer, Select tool) in a world without Survey Sheet, e.g. Darkmoon Vale
- (u-4) [0.1.0] open: Two floors of one building lining up after painting, night with a baked daylight painting, and a large place (the brief's sample tests, before 0.4.0 and 0.5.0)
- (u-5) [0.1.1] verified 2026-12-06 in 0.1.1: The check's limits (dark 0.72, busy 2.2, 2 squares allowed) hold on Google's 0.1.1 paintings, not only on 0.1.0's. Seen: on nine live paintings, once soot by a fire was allowed (`LIMITS.soot`), every run sat on a piece Google added or moved; the two faithful paintings scored 0 and 2. The check can't see a piece added right beside a listed one (it reads only bare floor)
- (u-6) [0.1.1] open: Padding a photograph to the image model's ratio and cropping the painting back on a place that isn't 5:4
- (u-7) [0.1.1] open: A piece Google adds right beside a listed one (not on bare floor) is not seen by the check: seen in 0.1.1 (a second washstand by the pegs, a second bedside table by the bed)
- (u-8) [0.2.0] open: How often the vision model's look misses a piece Google added, or names one that isn't there, over many paintings (measured only on the kept paintings of 0.1.1 and 0.2.0)
- (u-9) [0.3.0] open: A building wider than 22 squares painted at 2K: whether the painting is sharp enough for the widest from a brief (28 squares)
- (u-10) [0.3.0] open: The look check's added and missing lists can carry positions over 100% (x 204, y 543 seen on test build 1's large shop): whether the look model's coordinates or check.mjs's reading of them is wrong
- (u-11) [0.4.0] open: 0.4.0: dead space (a bare wall stretch or corner) on about 1 in 150 upper floors from a brief; the furnishing's filler stops early there
- (u-12) [0.4.1] open: 0.4.1: a repeat stairs ask stopped by the bridge's hourly limit, then allowed with "Allow 30 more this hour", should go again as the same try with the best earlier sheet kept; not seen live (the limit wasn't reached).
- (u-13) [0.4.1] open: 0.4.1: a repeat stairs ask that fails or runs out of time should lay the best earlier sheet (layBest) and move on to the next flight; not seen live (no ask failed in the test house).
