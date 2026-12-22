# Code review of Angel's Map Generator (2026-12-11)

Rhea, 2026-12-11: "look for bugs, poorly written code, ways to improve each project... Make these notes that the projects can see and act on." This file is that review for this module.

**How to use this file.** It is a working list, not a release record. Each finding has an id (MG-1, MG-2...), a severity, where it is, what is wrong, why it matters, a suggested fix, and how it was checked. Nothing here has been fixed: the review changed no code and no other file. When a thread fixes a finding, it changes that finding's **Status** line in place (for example `fixed in 0.4.2`), and files the lesson where `guide` says. Line numbers are those of `main` at `3ee8885`; search for the quoted code if they have moved.

**State reviewed:** `main` at `3ee8885`, version 0.4.1, test build 4, in a cloud sandbox with Node 22. This is a test build in progress: another thread holds the build lock and its live checks are still pending, so some of what is below may already be on that thread's list. `main` moved from test build 3 to test build 4 during the review; the diff was read and the findings and line numbers were brought up to the new commit. Nothing on a Foundry server or in any world was touched or read, so nothing here was seen live.

**How it was done.** One reviewer read every file line by line: the README, the manifest, the developer doc, the unverified list, all 13 feature docs, the 0.4.1 change record, all 15 files under `scripts/` (not the bundled three.js), `tools/test/unit.mjs`, `tools/test/render.mjs` and the build and setup tools. The unit tests were run (54 passed, about 75 seconds). Each finding was then checked against the code a second time, and where a small script could show it, one was written and run against the real module files. The "Checked" line of each finding says which it is:

- **read**: the cited lines were read twice and the fault is plain from the code;
- **proved**: a small Node script against the real module file shows it.

"To check live" means the code path is real but what Foundry or the painter does with it was not seen.

**Security and privacy notes are kept privately.** Notes about who may call what, what a player's client can read, text that reaches a notice, and how releases and the bundled library are trusted are not in this public file. They are in the private plan repo; its docs index names the file. A thread fixing things from this list should read that file too.

## The short list

| Id | Severity | What |
|---|---|---|
| MG-1 | High (to check live) | On about 4 in 5 buildings from a brief, the plain photograph on the map is stretched: its walls sit up to a square off the real walls |
| MG-2 | Medium | A repaint that fails or is never answered drops the rest of the build, though a good first painting is already on the map |
| MG-3 | Medium | A flight of stairs whose first close-up fails leaves both floors with no stairs painted at all, and the notices say the opposite |
| MG-4 | Medium | After "Allow more this hour", a repaint is asked as a fresh painting, not as the edit of the first one |
| MG-5 | Medium | A look answer with positions off the scale (over 100%) counts as an added piece and buys a repaint |
| MG-6 | Low | The pixel check calls everything outside the walls "grass": a lower roof on an upper floor, solid earth round a cellar |
| MG-7 | Low | The check judges a floor with its stairs, though the painter was given the floor without them |
| MG-8 | Low | Three ways a build's queue is left stuck or dropped without a word |
| MG-9 | Low | `requestPaint` has no "busy" check, so a hand-made ask replaces one that is still being painted |
| MG-10 | Low | The look's name matching misses common plurals ("tables", "crates", "beds") |
| MG-11 | Low | Casks never get their rounded ends, and a brick pattern has two equal branches |
| MG-12 | Low | The floor check's "is this painting new" test compares two computers' clocks |
| MG-13 | Low | `showPhoto` and `api.paint.look` reach only the floor asked last |
| MG-14 | Low | Pictures are never cleaned up, and every upload asks to make the folder again |
| MG-15 | Low | Small quality points in the stairs pass |
| MG-16 | Low | A hand-made model with no `lights` passes `problems` and then throws |
| MG-17 | Low | Tests: a means that doesn't exist, the render test outside the gate, and no test of the page code |
| MG-18 | Low | Docs and comments that no longer match the code |

## Findings

### MG-1 (High, to check live): the plain photograph on the map is stretched on most buildings

- **Status:** fixed in 0.4.2 (the level shows a photograph cropped to the map, `mapPhoto`; writer.md)
- **Where:** `scripts/writer.mjs` L58 (the scene is `place.cols` by `place.rows` squares), L62 (`pad` is kept), L69 and L90 (the padded photograph is uploaded and set as each level's background); `scripts/render.mjs` L305-322 (`photograph` makes a picture of `pad.cols` by `pad.rows` squares); `scripts/paint.mjs` L308-313 (`showPhoto`); `scripts/stairs.mjs` L129 and L203.
- **What is wrong:** The photograph is padded to the image model's ratio, which is right for the painter. But the same padded picture is put on the level, and Foundry stretches a background over the scene. The scene is the size of the map without the padding, so the photograph is squeezed: its walls no longer sit on the scene's walls. Paintings don't have this fault: `answer` (paint.mjs L107-113) holds a padded painting back and `afterPaint` crops it first, and the comment there says why ("doesn't fit the scene until it is cropped"). The photograph was missed.
- **Why it matters:** Of 108 buildings from a brief (3 kinds, 3 sizes, 3 means, seeds 1 to 4, one upper floor and a cellar), 85 have a padded photograph. The padding is up to 1.125 squares a side; on the worst one (a large shop, 24 by 21 squares) the pictured map edge lands about a square inside the scene's edge. It shows whenever the photograph is what the level shows: Paint unticked (for good), every floor until its painting arrives (upper floors wait minutes), a floor whose painting failed, and after `showPhoto`. A token then walks through pictured walls. `stairs.mjs` also takes `img.width / place.cols` as the scale with no offset, so a flight asked by hand on a floor still showing its photograph is cut from, and laid on, the wrong place. The docs know half of it: place.md L48 and open item u-6 say padding is "tested only on paper".
- **Suggested fix:** In `buildPlace`, upload two pictures per floor: the padded one for the painter (as now) and one cropped to the map for the level (`pad` says where the map sits; `loadCropped` in check.mjs already does this crop for paintings). Keep the cropped path on the floor's flag and have `showPhoto` use it. In `stairs.mjs`, refuse a picture whose ratio isn't the map's. Add a check to the writer's list: the level's picture has the map's ratio.
- **Checked:** proved for the numbers (script over the 108 briefs); read for the code path. To check live: build a house that isn't 5:4 with Paint unticked and draw the walls over the picture.

### MG-2 (Medium): a failed repaint drops the rest of the build

- **Status:** fixed in 0.11.1 (the first painting is kept with its check and doors and the build goes on, `settleFirst`; paint.md)
- **Where:** `scripts/paint.mjs` L225-238 (round 1: the first painting goes on the level, round 2 is asked, the function returns), L159-173 (`noticePaint`, the failed branch), L119-129 (`expireAsks`), L241-246 (what a settled floor gets); `scripts/progress.mjs` L28.
- **What is wrong:** When the check asks for the one repaint, the first painting is already on the map, but its check, its door colours and the move to the next floor all wait for the repaint to come back. If the repaint fails at the painter, is refused, or is never answered in 15 minutes, the failed branch only warns and deletes the queue (L171). `paint.check` is never written for that floor (round 1's check sits unused in `first.check`), `paintedDoors` never runs for it, the floors and stairs still waiting are dropped, and the panel says "The painting failed".
- **Why it matters:** A four-floor house whose ground floor needed a repaint, with one bad answer from the painter, ends with one floor painted, three floors as photographs (see MG-1) and no stairs pass, and a message that reads as if nothing was kept. The first painting was good enough to keep.
- **Suggested fix:** In the failed branch (and in `checkLeftovers`), when the ask is round 2 and carries `first`, settle with the first painting: write `paint.check` from `first.check` with `kept: "first"` and the reason, run `paintedDoors` on it, then `paintNext`. Word the notice "the repaint failed; the first painting is kept".
- **Checked:** read.

### MG-3 (Medium): a flight whose first close-up fails leaves no stairs painted

- **Status:** fixed in 0.4.2 (a failed flight is asked once more, then marked with the photograph's stairs, `layPhoto`; notices and stairs.md say so)
- **Where:** `scripts/place.mjs` L367 (`forPainter`); `scripts/writer.mjs` L87 and L115 (`paintPhoto`); `scripts/paint.mjs` L150, L163, L270-272; `scripts/stairs.mjs` L185-196 (`layBest`); `docs/features/stairs.md` L18.
- **What is wrong:** Since test build 2 the floors are painted without their stairs, and the stairs come only from the close-up pass. So when a flight's close-up can't be asked, fails at the painter or can't be laid on, both floors show plain floor where the flight is, over a working Change Level region. Test build 4's `layBest` saves a flight that was asked again (it needs an earlier sheet in `best`), not one whose first try failed. The words still describe the old design: the comment at L163 and the notice at L272 say the flight "keeps its painted stairs", L150 says "the floors keep their paintings", and stairs.md L18 says "A failed flight leaves the floors with their own painted stairs" (its own L23 says the floors are painted without stairs).
- **Why it matters:** The GM is told the stairs are fine when the map has none; players see no stairs where the token changes floor.
- **Suggested fix:** Give a failed first try something to fall back on: ask once more, or lay the photograph's own stairs (the floor's `photo` still has them) over the flight's squares so the place is at least marked. Change the three notices and the doc line to say what happens.
- **Checked:** read.

### MG-4 (Medium): the hourly-limit retry of a repaint loses the edit

- **Status:** open
- **Where:** `scripts/paint.mjs` L88 (`offerMore`); `scripts/writer.mjs` L123-124.
- **What is wrong:** A repaint is an edit of the first painting: `requestPaint` gets `fix: { src, spots, missing }`, sends the first painting as `src` and writes `fixPrompt`. The ask on the flag keeps only the spots' words (`fix: fix.spots.map(s => s.words)`). When the painter refuses for the hourly limit and the GM allows more, `offerMore` asks again with `round`, `first` and `bare` but no `fix`. So the retry is a fresh painting of the photograph with the ordinary prompt, labelled round 2.
- **Why it matters:** The recorded decision (paint.mjs L232-233) is that a fresh painting "made new mistakes". The fresh painting is then compared with the first one piece by piece (L209-216), nearly everything "changed", and the first painting is kept: a paid painting thrown away, with a notice that blames the repaint.
- **Suggested fix:** Keep what the retry needs on the ask (`src` and `prompt` are already there) and have `offerMore` resend the ask as it was, with only a new `seq` and `at`. The stairs retry on the same line does this already.
- **Checked:** read.

### MG-5 (Medium): a look answer off the scale buys a repaint

- **Status:** fixed in 0.4.2 (an answer in thousandths is read as such; one off even that scale is no look; check.md)
- **Where:** `scripts/check.mjs` L215-235 (`judgeLook`), and `lookSpots` below it.
- **What is wrong:** Positions in the look's answer are percentages of the picture. Nothing checks they are between 0 and 100. With the very values in open item u-10 (x 204, y 543), `judgeLook` counts one major added piece in the zone "outside", and `lookSpots` writes a repaint spot "centred about 224% from the left and 563% from the top of the picture".
- **Why it matters:** One unreadable answer from the vision model costs a repaint with an instruction the painter can't follow, and can lose a good first painting to a worse second one.
- **Suggested fix:** Treat any box outside 0 to 100 (with a little slack) as an unreadable look: no look, neither pass nor fail, as a failed look is treated now. Keep the raw answer on the check so u-10 can be closed from real data.
- **Checked:** proved (script with those values).

### MG-6 (Low): everything outside the walls is "grass" to the pixel check

- **Status:** fixed in 0.11.1 (`groundAt`, bc-14; the lower roofs were already left out of the bare squares in 0.8.0)
- **Where:** `scripts/check.mjs` L16-29 (`bareSquares`), L154-162 (`bareWords`); `scripts/place.mjs` L434 (`fixPrompt`, `floorOf`).
- **What is wrong:** `bareSquares` gives every square outside the rooms the zone "outside" on every floor, and the words for it are "the grass outside ... (plain grass)". On an upper floor those squares include the lower roof (`floor.roofs` is not counted as a piece); on a cellar they are solid earth. On one two-floor smithy, 108 of the upper floor's 194 "outside" squares lie over the lower roof.
- **Why it matters:** Roof tiles are busy and dark, which is what the check flags. A flagged run there is sent to the painter as grass to clear. Whether it bites on real paintings was not seen.
- **Suggested fix:** Skip outside squares on floors whose surround isn't the yard, or zone them (yard, roof, earth) and word each.
- **Checked:** proved for the counts and the words; the effect on a real painting is to check live.

### MG-7 (Low): the check judges a floor with its stairs; the painter got it without

- **Status:** open
- **Where:** `scripts/writer.mjs` L115, L123, L126 (`shown = forPainter(floor)` for the prompt and the look); `scripts/paint.mjs` L185, L195, L198, L227 (`floor` with stairs for `judgePixels`, `judgeLook`, `fixSpots`, `lookSpots`), L36-45 (`requestLook`).
- **What is wrong:** The painter and the look are told about the floor without stairs. The answers are then judged against the floor with stairs. A look that names "stairs" a few squares from the flight is turned into the repaint spot "a second wooden staircase ... the list has one ... keep that one exactly where it is", on a painting that has no staircase. With `forPainter(floor)` the same answer reads "is not in the list", which is right. `requestLook` by hand also sends the photograph with stairs.
- **Why it matters:** A wrong repaint instruction now and then, and three places that must each remember which floor to use.
- **Suggested fix:** One helper, "the floor as it was painted" (from `paintPhoto` on the flag), used by the ask, the check and the look.
- **Checked:** proved for the two wordings; read for the rest.

### MG-8 (Low): a queue left stuck or dropped without a word

- **Status:** fixed in 0.11.1 (one `resume` on load takes a build up from its stored flags; a failure while away is said once; the hourly wait survives a reload; paint.md)
- **Where:** `scripts/paint.mjs` L241-246, L295-305 (`checkLeftovers`), L83-84 and L172 (`offerMore`), L171.
- **What is wrong:** (a) If the page closes between writing `paint.check` (L241) and `paintNext` (L246), nothing resumes the build: `checkLeftovers` only picks up floors with no check, and stairs asks. (b) A floor ask that failed while its GM's page was away gets no notice on return and its queue stays on the scene; only a failed stairs ask is handled (L302-303). (c) "Not now" on the hourly offer leaves the queue as it is; only `api.paint.next` moves it. The stairs doc already records that "Not now" also leaves a best sheet unlaid.
- **Why it matters:** A half-painted building with no message saying why or what to press.
- **Suggested fix:** In `checkLeftovers`, when a scene has a queue of this GM's and its paint flag is settled (a check, or failed), say so once and offer to carry on. After "Not now", say how to carry on later.
- **Checked:** read.

### MG-9 (Low): `requestPaint` has no busy check

- **Status:** fixed in 0.11.1 (one busy test for every kind of ask, `mayAsk` in store.mjs)
- **Where:** `scripts/writer.mjs` L111-129; `scripts/stairs.mjs` L118-121; `scripts/paint.mjs` L17-19.
- **What is wrong:** `requestStairs` refuses while another ask is waiting. `requestPaint` replaces the paint flag whatever its state. A hand-made `api.paint.request` during a build replaces the waiting ask; the painter's paid answer is then ignored ("no such ask") and the queue stalls. The stairs check also hard-codes 15 minutes (L120) where `stale()` exists and also knows about a relaunched world.
- **Why it matters:** One call from the console during a build wastes a painting and stops the build.
- **Suggested fix:** Move the busy test into one function next to `stale()` and call it from both; let `force` skip it.
- **Checked:** read.

### MG-10 (Low): the look's name matching misses common plurals

- **Status:** fixed in 0.11.1 (both sides are cut the same way, bc-15)
- **Where:** `scripts/check.mjs` L262 (`lookWords`), used by `pieceNamed`.
- **What is wrong:** The word ending is cut with `(es|s)$`, so "tables" becomes "tabl" and "crates" becomes "crat", which match nothing. Four-letter words keep their s ("beds", "bins"). "washstands" and "benches" do match.
- **Why it matters:** "two tables" from the look is not tied to the listed table, so it counts as added instead of as the piece it is.
- **Suggested fix:** Compare with the piece's label cut the same way (cut both sides), or try "s" before "es".
- **Checked:** proved.

### MG-11 (Low): casks never get rounded ends

- **Status:** fixed in 0.11.1 (one branch or the other; the brick spacing is 0.3)
- **Where:** `scripts/render.mjs` L138, L103.
- **What is wrong:** `g.roundRect?.(...) ?? g.rect(...)`: `roundRect` returns nothing, so `rect` always runs too and a plain rectangle is added to the same path. At L103, `n * (brick ? 0.3 : 0.3)` has two equal branches.
- **Why it matters:** Small: the photograph's casks are square-cornered, and the second line reads as if a value was meant to differ.
- **Suggested fix:** `if (g.roundRect) g.roundRect(...); else g.rect(...);`. Decide the brick spacing or drop the choice.
- **Checked:** proved (a stub canvas counts both calls).

### MG-12 (Low): "is this painting new" compares two computers' clocks

- **Status:** fixed in 0.11.1 (`freshAnswer`: the server's clock in this launch, for floors and stairs)
- **Where:** `scripts/paint.mjs` L194; compare `scripts/stairs.mjs` L168.
- **What is wrong:** `fresh` is `Date.now() - p.done < 1 hour`. `p.done` is written by the page that took the answer (the bridge's), `Date.now()` is the asking GM's computer. Test build 4 fixed the same line for the stairs (it now also needs the server's `doneAt`); the floor check still has the old form.
- **Why it matters:** With clocks more than an hour apart no repaint is ever asked, or a painting found a day later is repainted unasked.
- **Suggested fix:** Use the same test as stairs.mjs L168, from one shared function.
- **Checked:** read.

### MG-13 (Low): `showPhoto` and `api.paint.look` reach only the last-asked floor

- **Status:** fixed in 0.11.1 (`showPhoto` takes a floor; a look reads the painting the floor kept)
- **Where:** `scripts/paint.mjs` L308-313, L36-39.
- **What is wrong:** `showPhoto(scene)` takes no floor: it acts on the paint flag's floor, which after a build is the lower floor of the last flight. `requestLook` with no picture uses `p.path`, the last ask's raw answer: the uncropped second painting even when the first was kept, and after the stairs pass a stairs sheet.
- **Why it matters:** The hand tools do something other than what their names say on any building with more than one floor.
- **Suggested fix:** Give both a floor argument, and read the picture from `place.floors.<id>.painted` (what was kept), not from the paint flag.
- **Checked:** read.

### MG-14 (Low): pictures are never cleaned up

- **Status:** open
- **Where:** `scripts/writer.mjs` L12-16 (`pictureDir`), L69, L87, L92; `scripts/stairs.mjs` L137, L215; `scripts/paint.mjs` L191; `scripts/doors.mjs`.
- **What is wrong:** A failed build deletes its scene and leaves the uploaded photographs. A deleted scene leaves its photographs, paintings, crops, door pictures, stairs sheets and stairs pictures. Each flight uploads a sheet per try (up to three since test build 4) and a new picture of each floor. `pictureDir` calls `createDirectory` before every upload and swallows every error, so a real one (no permission) surfaces later as a failed upload.
- **Why it matters:** The world folder grows by tens of megabytes a building, and nothing says which files are still used.
- **Suggested fix:** A `deleteScene` hook for scenes the module made (or an `api.cleanup` that lists files no scene flag names), remember the folder was made once per page, and pass on any error that isn't "already exists". Foundry has no delete in its file picker, so cleaning needs the bridge or a note for the server: decide which.
- **Checked:** read.

### MG-15 (Low): small quality points in the stairs pass

- **Status:** (d) fixed in 0.11.1 (a sheet that can't be laid is marked and said once); (a) to (c) open
- **Where:** `scripts/stairs.mjs` L102, L86, L212; `scripts/paint.mjs` L300.
- **What is wrong:** (a) Each flight saves each of its floors again as a JPEG at 0.92, so a floor between two flights is saved twice more on top of the crop's own save (the change record accepts this). (b) `materialOf` reads the word "stone" out of the piece's label; a material field on the piece would not break when a label changes. (c) The soft edge uses canvas `filter: blur(...)`, which not every browser has; without it the edge is hard (not tried). (d) A sheet that can't be laid (`afterStairs` throws) is tried again on every page load, with only a console line, until another ask replaces the flag.
- **Suggested fix:** Lay all of a floor's flights on one copy and save once at the end of the stairs pass; add `material` to the stairs piece; draw the soft edge with a gradient; after a failed lay, mark the flag so it is not retried and tell the GM.
- **Checked:** read.

### MG-16 (Low): a model with no `lights` passes `problems` and then throws

- **Status:** fixed in 0.11.1 (the lights are guarded wherever they are read, bc-16)
- **Where:** `scripts/place.mjs` L176, L305, L382; `scripts/render.mjs` L299.
- **What is wrong:** `problems` guards `floor.lights ?? []`, but `foundryLights` and the renderer use `floor.lights` bare, so a hand-made floor without the key is passed and then throws a TypeError. L382 uses `r.label` of a door that touches no room the same way.
- **Why it matters:** Only hand-made models (the API's `build` with a model, and later the importer); every place from a brief has the key.
- **Suggested fix:** Either make `problems` require the key, or guard the two uses.
- **Checked:** proved for `foundryLights`; read for the others.

### MG-17 (Low): tests

- **Status:** (a) fixed in 0.11.1 (both tests build a humble smithy by name); (c) fixed in 0.11.1 (tools/test/paintflow.mjs walks whole paid builds, tools/test/foundry.mjs the build, the clock, the dialog and "Describe it"); (b) and (d) open
- **Where:** `tools/test/unit.mjs` L578; `tools/test/render.mjs` L29; `.modtools.json` L9; `scripts/brief.mjs` (`normalBrief`).
- **What is wrong:** (a) Both tests build a smithy with `means: "common"`. The means are humble, comfortable and grand; `normalBrief` turns anything else into "humble" without a word, so the tests test a humble smithy. (b) The render test is not in the gate (it needs Playwright), so nothing run at release proves a photograph can still be made. (c) Nothing tests the page code in paint.mjs, writer.mjs and stairs.mjs: the queue, the failure branches, the retry. MG-2, MG-3, MG-4, MG-8 and MG-9 all live there. (d) The suite takes about 75 seconds, nearly all of it one test that builds every brief.
- **Suggested fix:** Use a real means, and have `briefProblems` name an unknown one. Move the decisions of the paint flow into pure functions ("what next, given this flag and this queue") and test those. Sample the every-brief test by default and keep the full run behind a flag.
- **Checked:** proved for (a); read for the rest.

### MG-18 (Low): docs and comments that no longer match

- **Status:** partly fixed in 0.11.1: README.md, the manifest's description and DEVELOPING.md's layout and data say what is there now; the old stairs wording was already gone. Still open: a world restart is reported as "No painter answered in 15 minutes" (paint.mjs), and place.mjs's comments weren't looked at
- **Where:** `README.md` L9; `module.json` L4; `docs/DEVELOPING.md` L3-15; `docs/features/stairs.md` L18; `scripts/paint.mjs` L126, L163; `scripts/place.mjs` L266-269, L340-346, L428-431.
- **What is wrong:** The README and the manifest's description still say the module builds "one fixed test building". DEVELOPING.md's Layout leaves out nine code files (brief, floors, furnish, check, stairs, doors, progress, describe, catalog) and its Data section leaves out `pad`, `level`, `paintPhoto`, `stairs`, the `queue` and `look` flags, the three settings and most picture names. stairs.md L18 and the comment at paint.mjs L163 describe failed stairs as they were before test build 2 (MG-3). The expiry reason "No painter answered in 15 minutes" is also what a world relaunch gives. Three doc comments in place.mjs sit above the wrong function.
- **Suggested fix:** Bring them up to date in the next release that touches each; the description in the manifest is what the module list shows.
- **Checked:** read.

## Holding up through Foundry updates

- Levels, Change Level regions, `DialogV2` and `ForcedReplacement` / `ForcedDeletion` are v14 APIs; the manifest's minimum of 14 is right. `scene.dimensions.sceneX` (the padding offset) is read once in `buildPlace`; fine while the scene's padding and size are never changed after.
- The prompts sit close to the bridge's 8,000-character cut: the longest paint prompt from a brief is 7,793 and the longest look prompt 7,800. Only the paint prompt has a length test. `fixPrompt` and `lookPrompt` have none, and a few more words in either will be cut without a sign. Test all three, or measure and trim in code.
- `tools/build-three.sh` names its versions (`three@0.187.0`, `esbuild@0.24.0`) but keeps no lockfile and no checksum of `scripts/vendor/three.mjs`, so two builds can differ and nothing shows whether the committed bundle is the one the script makes.
- Every push to `main` is what an install or update gets, test builds included (the manifest says 0.4.1 while its live checks are pending). That is the build protocol's design for all the modules; the review of `foundry-mod-tools` is the place for it.

## Structure and code that is hard to change

- The same helper written more than once: the seeded random and hash (`render.mjs`, `brief.mjs`, `furnish.mjs`), the squares of a door (`openingSquares`, `sqOf`, `doorSquares`), `roomAt` in several shapes, overlap tests (`hits`, `overlap`), `standing` and `stands`. `furnish.mjs` `bareSpots` (L547-565) is a copy of `place.mjs` `deadSpace` (L237-259) with one limit different (a run of 3 or more against more than 3): the furnishing and the check can disagree by one square.
- Two import circles: `brief.mjs` and `floors.mjs` import each other, and so do `paint.mjs` and `progress.mjs`. They work because nothing is used at load time; one moved line can break that.
- `furnish.mjs` hangs a hidden `_place` on the floor (L472, read at L443) and never takes it off. Pass the size as an argument.
- `writer.mjs` L56 takes `place.floors[0]` as the ground floor. True for every place from a brief; not written down as a rule of the model. Use the floor with `elev` 0, or say so in `problems`.
- `paint.mjs` holds the bridge's door, the check's flow, the queue, the limit dialog and the hand tools in one file, with lines up to 475 characters. The flow in `afterPaint` (L180-255) is the hardest part of the module to read and has no test. Splitting the decisions from the Foundry calls would fix MG-17 (c) at the same time.
- `main.mjs` is glue, the dialog and the API together; fine at its size, but the API list has grown past what DEVELOPING.md documents.

## Dead and needless code

- `place.mjs` L315: `SIDE` maps each side to itself.
- `furnish.mjs` L14 documents the wishes `opposite` and `long`; nothing scores them (`opposite` is only renamed at L537). L366 scores `want.door === "far-front"`, which no furnishing step asks for.
- `tools/three-entry.mjs` exports `AmbientLight`, `Group` and `REVISION`, which `render.mjs` doesn't use; they add to the bundle.

## Performance

- Each floor's photograph uses a 4096 by 4096 shadow map, and a floor with stairs is photographed twice (with and without). On a four-floor house that is up to eight renders in the GM's browser at the press of the button. Not timed in a real browser.
- `furnish.mjs` `score` works out the room's doors again for every candidate spot, and scores a spot before testing whether the piece may stand there. Building a place from a brief still takes only about 70 ms in Node, so this is tidiness, not a wait.
- The progress panel redraws once a second while any card is shown.

## Already recorded, not new

- `docs/unverified.md` is at its limit of eight open items (u-3, u-4, u-6 to u-11). u-6 (padding on a place that isn't 5:4) is the open question behind MG-1; u-10 (look positions over 100%) is the cause behind MG-5; u-11 (dead space on about 1 in 150 upper floors) and u-9 (2K on wide buildings) stand as they are.
- stairs.md's open items: the limit of the sheet check rests on four sheets; a floor repainted by hand loses its close-ups; "Not now" on the hourly limit leaves a best sheet unlaid.
- The 0.4.1 change record's live checks all read "not run: pending live test", and its Learned section is empty: expected in a test build.

## What was checked

- Every file named under "How it was done", read in full at `abff6b5` and the diff to `3ee8885` read after.
- `node tools/test/unit.mjs`: 54 passed at `3ee8885` (53 at `abff6b5`), about 75 seconds, needing no private data.
- Proof scripts in plain Node against the module's own pure files: the padding of 108 briefs (MG-1), the look's off-scale answer (MG-5), the outside squares of each floor (MG-6), the two wordings of a look that names stairs (MG-7), the plurals (MG-10), `roundRect` (MG-11), a floor without lights (MG-16), the unknown means (MG-17), the prompt lengths of 324 floors, and the time to build a place.
- Candidates dropped after checking: an empty "surfaces" sentence in the prompt (no brief can make one); a repaint spot that names the stairs' own squares (the check never flags squares beside a piece); `lookJson`, `stats` with no squares and `loadCropped`'s rounding (all fine).

## What was not checked

- Nothing live: no Foundry world, no real photograph in a browser, no painting, no player's view. MG-1 above all needs one look at a real map.
- The painter's side in the Foundry Claude Bridge (it has its own review).
- The render test (`tools/test/render.mjs`): it needs Playwright, which is not installed on the review's computer.
- The bundled `scripts/vendor/three.mjs` was not read or compared with a fresh build.
- Change records 0.1.0 to 0.4.0 were searched, not read in full.

## Review of 0.7.0 (2026-12-14, late evening Eastern)

Rhea asked for a review of the night's releases, and added: "Make sure Fable isn't just looking for code bugs but also that it does what it's intended to do correctly." This section reviews the change from 0.6.1 (`f15d967`) to 0.7.0 (`c0e0a3a`): ruins and crypts. The 0.7.1 build in progress (the crypt's steps) was left alone and is not reviewed here. Nothing was fixed.

No proven bug was found in the parts read. The ruin and crypt logic, the Foundry walls for breaches and low walls, the always-dark region and the dialog's handling of choices that don't fit all read as doing what the feature docs and Rhea's decisions say.

| Id | Severity | What |
|---|---|---|
| MG-19 | Note | The crypt's steps, which Rhea judged badly placed in 0.7.0, are the one part known not to meet its goal; 0.7.1 is redoing them |
| MG-20 | Note | A low wall's cover and rubble's cover are Angel's rules calls and depend on Visioner |
| MG-21 | Low | Small wording leftovers in `scripts/crypt.mjs` |

### MG-19 (Note): the steps down to a crypt

- **Status:** in work (0.7.1). Rhea, 2026-12-14, 10:42 PM, on 0.7.0: the stairs are "poorly placed", "look cut off and out of place in the ground floor". Recorded in `docs/features/crypt.md`. Not reviewed again here so as not to cross the build in progress.

### MG-20 (Note): cover from low walls and rubble

- **Status:** a note, nothing to fix unless Rhea decides otherwise.
- **What:** a fallen wall stub is written as a Foundry wall that stops nothing, with Visioner's cover override set to standard (`foundryWalls` in `scripts/place.mjs`), and the squares on both sides are difficult terrain (`stubSquares` in `scripts/fight.mjs`); a rubble heap is difficult terrain with lesser cover. Archives of Nethys has no rule for a low wall, and its Rubble rule (https://2e.aonprd.com/Rules.aspx?ID=2786) gives difficult terrain, or uneven ground when deep, and no cover. So the terrain matches the rules and the cover is a house call, as `docs/features/ruin.md` already says. Two things follow from how it is built: the cover exists only in a world with Visioner on, and a stub gives standard cover to anyone on the far side of it, however far from the stub either creature stands.

### MG-21 (Low): wording leftovers

- **Status:** fixed in 0.11.1 (bc-10)
- `scripts/crypt.mjs`: the header says a large crypt has six chambers; the code and the dialog's words give seven (the third row's last chamber under the hall).
- `dress` in `scripts/crypt.mjs`: every tended crypt's lights carry the reason "kept lit by the family's servants", a village catacomb's too.

### What was checked (0.7.0)

- Read in full: the diff of `scripts/brief.mjs`, `catalog.mjs`, `check.mjs`, `clock.mjs`, `crypt.mjs`, `fight.mjs`, `ruin.mjs`, `writer.mjs`, `yard.mjs`, and the changed lines of `main.mjs` and `place.mjs`.
- Intent, against Rhea's decisions in `docs/features/ruin.md` and `docs/features/crypt.md`: two ruin levels, no doors, lights or upper floors in a ruin, a cellar kept whole, breaches a token can walk through, stubs as difficult terrain with cover; a crypt's three states, its two ways in, dark at any hour with its own lights always on, at most 30 squares a side.
- That a choice that doesn't fit is changed and said (a crypt's state on a house, a ruin's upper floors), and that "describe it" takes an entrance only from the list.
- Rules on Archives of Nethys: Rubble.
- `node tools/test/unit.mjs` at `c0e0a3a`: 77 passed.

### What was not checked (0.7.0)

- The diffs of `scripts/furnish.mjs`, `render.mjs`, `describe.mjs` (beyond the entrance reading) and `lighting.mjs` were not read: the crypt's furniture placing and the 3D look of ruins and crypts are unreviewed.
- Nothing was run in Foundry and no painting was looked at.
- The 0.7.1 build in progress.

## Second pass on 0.7.0 (2026-12-15, early morning Eastern)

An earlier review of the same release was stopped before it could check its own leads. Each lead was checked here against the code at `c0e0a3a`, and the first one again on 0.7.1 test build 2 (`50212e7`).

| Id | Severity | What |
|---|---|---|
| MG-22 | Medium | A large defiled crypt's paint prompt is longer than the bridge takes |
| MG-23 | Medium | A crypt's rock is called "grass" in the look check and the repaint ask |
| MG-24 | Medium | A ruin's low standing walls block sight completely |
| MG-25 | Low | Braziers are drawn burning orange in abandoned and defiled crypts |
| MG-26 | Low | Smaller leads, real by reading |

### MG-22 (Medium): a large defiled crypt's prompt runs over 8,000 characters

- **Status:** fixed in 0.7.1 (test build 3): the short list says a label repeated in one room once with all its places, a long label used in three rooms or more by its first words with its whole wording once in its own line, and more than three archways by "where the render shows"; every crypt (324 briefs, as framed for painting) now fits, the worst 7,836 characters, and cr-3 checks it with the style line last.
- **Where:** `paintPrompt` in `scripts/place.mjs` (`PROMPT_MAX = 8000`; after falling back to the short wording nothing checks the length again), the per-room labels in `scripts/crypt.mjs` (`dress`), and `scripts/main.mjs` (only warns the GM).
- **What is wrong:** measured over every crypt brief (3 sizes, 3 means, 3 states, 2 entrances, 6 seeds): all 36 large defiled crypts give a crypt-floor prompt over the limit, up to 9,537 characters at 0.7.0 and 9,618 on 0.7.1 test build 2. No other crypt goes over. The bridge cuts the text at 8,000, and what is cut is the end: the light and the style lines (no grid, no text).
- **Why it matters:** the painting of the biggest, most dressed crypt is the one made without its style rules. The 0.7.0 live check built this very case.
- **Suggested fix:** after the short wording, if the text is still too long, shorten the furniture list (group like pieces: "six stone sarcophagi, lids broken") and never the closing lines; or put the style lines first.
- **Checked:** by a script over the real `placeFromBrief` and `paintPrompt`. Not checked: what the bridge does with the extra text beyond cutting it.

### MG-23 (Medium): a crypt's rock is called "grass"

- **Status:** fixed in 0.7.1: `lookPrompt` says below ground that the rock holds nothing, `lookSpots` and `bareWords` say "the solid rock outside the walls", and `fixPrompt`'s `floorOf` says solid rock or packed earth from `floor.outside` (ck-9).
- **Where:** `lookPrompt` in `scripts/check.mjs` ("Outside on the grass: nothing but the paths") and `fixPrompt` in `scripts/place.mjs` (`floorOf` falls back to "grass" for a spot outside every room).
- **What is wrong:** a crypt floor's surround is solid rock, and the paint prompt says so ("no grass, no paths"). The look check and the repaint ask still speak of grass outside the walls.
- **Why it matters:** the checker is told to expect grass where the painting was told to paint rock, so it can fail a correct painting or ask the painter to add grass. It makes MG-6 worse for crypts.
- **Suggested fix:** take the outside word from the floor (`floor.outside`), as `paintPrompt` does.
- **Checked:** by printing both prompts for a crypt floor at 0.7.0 and on main.

### MG-24 (Medium): a ruin's low walls are full walls in Foundry

- **Status:** fixed in 0.8.0 (Rhea's choice, 2026-12-15, "See over the low ones"): a ruin's standing wall under 5 feet by `wallHeight` is written as a low wall that stops movement and lets sight, light and sound through, with Visioner standard cover (ruin.md, ru-7 unit over every kind); live, a fallen ruin's low wall stopped Test Player's drag and was seen over (ru-8), and a fallen ruin's breach and stubs were walked (ru-6). A guard tower's parapet is written the same way.
- **Where:** `scripts/render.mjs` (a ruin's standing wall is drawn at 0.5 to 0.85 of its height when fallen, 0.6 to 0.95 when crumbling: about 4 to 7 feet for an 8-foot wall) and `foundryWalls` in `scripts/place.mjs` (every wall blocks movement, sight, light and sound).
- **What is wrong:** the picture shows a broken wall a person could see over, and the wall in Foundry hides everything behind it. Only the openings marked as stubs let sight through.
- **Why it matters:** a ruin's point at the table is broken cover and long sight lines; players will see a chest-high wall and be told they can't see past it. Related to MG-20 (cover from low walls is a house call).
- **Suggested fix:** decide with Rhea: either a wall drawn below about 5 feet is written like a stub (blocks movement, limited sight), or the picture keeps every standing wall above head height.
- **Checked:** the height formula and the wall writer, by reading. No painting was looked at.

### MG-25 (Low): braziers burn orange where the prompt says cold or dead

- **Status:** fixed in 0.11.1 (cold ones are ash, defiled ones green-blue, bc-4)
- **Where:** `scripts/render.mjs` (a brazier is drawn orange unless `lit === false`) and `dress` in `scripts/crypt.mjs` (sets the label to "a cold, rusted iron brazier" or "a cold green-blue flame" but never sets `lit`).
- **What is wrong:** the photograph the painter works from shows a warm fire while the prompt asks for a dead brazier or a green-blue one.
- **Suggested fix:** set `lit: false` for an abandoned crypt, and give the defiled one its own colour.

### MG-26 (Low): smaller leads, real by reading

- **Status:** the fight roles fixed in 0.11.1 (brazier, urn, stair stump; bc-8); the sealed door is open, a question for the owner
- **Brazier and urn have no fight role.** `ROLES` in `scripts/fight.mjs` has no entry for them, so they are neither cover nor slow ground unless their kind is tall.
- **A "sealed" chamber's door is a plain closed door.** `cryptShell` names the room "the sealed ..." and the door "iron-bound", and `foundryWalls` writes it closed, not locked. A question of intent for Rhea: should sealed mean locked?

### What the second pass did not confirm

- "A lone crypt drops the spot the GM clicked", "defiled bones can land on the steps' clear floor" and the three wording nits were not traced; they stay as leads.

### What was checked and not (second pass)

- Checked: the leads above against `scripts/place.mjs`, `check.mjs`, `render.mjs`, `crypt.mjs` and `fight.mjs`; prompt lengths by script over 324 crypt briefs.
- Not checked: nothing was run in Foundry and no painting was looked at.
