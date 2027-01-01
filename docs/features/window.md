---
feature: window
files: [scripts/window.mjs, tools/test/window.mjs, tools/test/windowpage.mjs]
functions: []
dependsOn: [brief, describe, store, surroundings]
since: 0.12.1
---
The build window: what it asks for each kind of building, how it says it, what it costs, and where it opens.

## Decisions
- **Redrawn from the review of every window** (Rhea, 2026-12-22, 5:23 PM, shown the redraw: "Make all changes and then do another retest"): two columns under three headings, only the questions that fit the kind, hints in place of paragraphs, a bar at the foot that never scrolls with the cost and the one main button.
- **0.13.0: section headings are bold sentence case over a hairline**, no spaced capitals: one heading style in all our modules' windows (the retest of every window, 2026-12-22).
- **What a question depends on lives in one table** (`ASKS`), and what floors a kind can have in one function (`floorsFor`). Both read the kind's row in brief.mjs, so the window can't offer what the brief would change. The notices after Build stay as a safety net.
- **A pick is kept while its question is hidden** and comes back with it: the window holds what was picked (`w`), and shows and gives back what will be built (`formFor(w).values`).
- **One Painter choice of four** in place of a tick and a choice. "Don't paint" leaves the world's `paintMode` as it was; the other three set it, as before.
- **Cents a picture, not a floor:** a floor with stairs, or a castle's, takes several, so "a floor" was wrong. The bar says what the whole place costs.
- **The bar's button says "Build and paint" only when money will be spent**; practice and draft say "Build".
- **Enter in a field builds nothing.** A dialog's first button answers Enter from any field, and this one may spend money. Enter on the button itself works.
- **Build is greyed, with why, while it could only fail or would spend money not yet named** (Fable review 1): no overland sheet for a picked spot, a layout that doesn't work, the cost still being worked out. If the window can't be drawn it closes and says so, and only a painter that was picked paints: a half-drawn form would have built as Paid.
- **"Paint fresh" is offered for paid and draft only** (a practice run has nothing stored worth keeping) and never remembered.
- **One window at a time:** pressing the tool again brings the open one to the front.
- **0.14.0: "The country round it"** sits under the settlement, with what each country gives in a few words. A castle, a keep and a crypt with no house over it aren't asked: nothing of theirs answers to it. With a spot picked under Place it is greyed and says "Read from the spot when you press Build."
- **0.14.0: headings are 16 px**, one size in all our modules' windows.
- **0.18.0: "Household"** shows for a house and a farm (for a ruin its line says it is who lived there once, and that it sets the plan): a small family or a large one, with who gets a bed in the line under it. "By the household" is the first choice under Floors and says what that is ("a sleeping loft"); picking a number the household wouldn't build is kept, with one line saying what would be usual.
- **0.19.0: "Household"** shows for a trade and a tavern as well, and the inn's notice carries a real button, "Make it a tavern instead", which is reached by keyboard and says what it will change.
- 0.21.0: a farm asks "What it grows or keeps", and the line under it names the buildings that choice brings (`farmWords`). The cost is counted anew for each choice.

## How it works
- `askBuild(last, { fixed, faiths, sheet })` opens a DialogV2 on `last` and gives back the form's values with `kept` (every pick, hidden ones too), or null. main.mjs `buildDialog` does the rest.
- `formFor(w, context)` is pure: `show` (which rows), `options` (each list's choices, greyed ones with their reason), `values`, `hints`, `plain` (words where a kind has no choice), `labels`, `blocks` (why Build can't work), `dot`, `bright`. `refresh` in `wire` puts that on the page after every change; the markup holds each question once.
- **The cost** is `estimate(paintCount(place))`, the same sum as the notice at the build. The place is laid out a quarter second after the last change (a castle takes about a second), only when Paid is picked, and kept by `costKey`: the picks the count depends on. The layout number, settlement, road, gate and faith don't change it (wn-7). A home's, a trade's and a tavern's cost turns on their layout, so their key carries the household, the settlement and the layout number too. No layout is refused since 0.19.0.
- **Where it opens:** the client setting `windowPlace` (written only after the person drags it), else the middle; moved down and right while another window's corner is there (`freeSpot`), and kept on the screen. Every change calls `setPosition()`, so a longer form never runs off the foot.
- **While it stands open** it follows the PC painter's state, the painting size and counts (`updateSetting`), the open scene (`canvasReady`) and, with "Where the party is", the tokens (`updateToken`); the listeners go when it closes.
- **The look** is a `<style>` this file adds to the page once: Foundry's variables only, every rule under `.amg-build`.

## How it works, 0.16.0
- A castle's line about its prison shows at once, not only once a settlement is picked, because it says how to get cells. Its floors line names cells or a pit only where it has them (`prisonOf`), and `costKey` holds its prison: cells are a level more to paint, so a city's castle has a price of its own.
- **0.21.1**: a camp stands in the list under "In the open". Its rows are its size, shelters, state, fire, back, watch and wood; floors, settlement, country and road are not asked (camp.md).
- **0.21.2**: an old road post stands in the list by itself. It is asked its state, its layout number and where it stands; its floors are said to be its own.

## How it works, 0.22.0
- A holy place is asked only what fits it: a shrine its form and what it stands by, a chapel whom it serves, a large temple whether a crypt lies under it and in what state. A faith that doesn't build the kind says so, with what it does keep as a button.

## Checks
- (wn-1) {unit} Only the questions that fit the kind are asked; a fixed test building asks for nothing but the layout number.
- (wn-2) {unit} For every kind, size, means, condition, floors and cellar, the window's values are what the brief builds, each a choice shown and not greyed.
- (wn-3) {unit} A pick made for one kind is still held after another kind that can't have it.
- (wn-4) {unit} The floors are said in words, with why, where there is no choice.
- (wn-5) {unit} The painter's four choices, "Paint fresh", the draft's dot and hint.
- (wn-6) {unit} The hint under Place.
- (wn-7) {unit} The cost in words, and that it doesn't change with what its key leaves out.
- (wn-8) {unit} Where the window opens.
- (wn-9) {unit} What a reading filled in is said as the form shows it.
- (wn-10) {unit} The form scrolls and the bar doesn't; no colour or size of our own, no rule that reaches another window.
- (wn-11) {live} As Angel with real clicks, dark and light: each kind shows its own questions, the bar's cost follows, no correcting notice after Build, and the scene's brief is what the window showed.
- (wn-12) {live} Dragged, closed and opened again it is where it was left; opened where another window's corner is, it stands a title bar down and right of it; the tool pressed twice gives one window; Enter in the layout number, or as it opens, builds nothing.
- (wn-13) {live} "Place" with a spot to click: the hint, the click, and the brief's spot; with no overland sheet open, the hint says so.
- (wn-14) {live} With real clicks: the country shows for a house and not for a castle or a keep; picked, it is on the scene's brief; with a spot to click it is greyed and says why.
- (wn-15) {unit} The household shows for a house and a farm, a ruined one too (who lived there once), and for no other kind; its line says who gets a bed, and with no upper floor picked that there may not be one for everyone; "By the household" says its floors, and a picked number that is unusual gets one line.
- (wn-18) {unit} A camp is asked only what a camp has, an empty one neither fire nor watch, and it costs one picture.
- (wn-19) {unit} An old road post is asked only its state, its layout number and where it stands, and what the window holds is what is built.

## Traps
- DialogV2 takes a textarea's `placeholder` and `maxlength` out of its content, and may call `render` twice: `wire` puts them back and runs once.
- An empty tick box is almost invisible in Foundry's dark theme, and a "bright" button isn't bright in the light one: the style gives both Foundry's own stronger variables.
- Foundry focuses the first `autofocus` after the render hooks, and DialogV2 puts it on the button: a `focus()` in `render` is overruled, and the next Enter built. The attribute is moved to the form's body (seen live on the first test build; the stand-in had the order wrong, so its test had passed).
- A number field says `change` only when it is left: the layout number is read on `input` too. The page test pressed Tab after typing, as a person might not, and so passed.

## Open items
- The hourly question's default, the stacked notices, the click-the-spot line and the questions' titles (0.13.0's live look) were mended in 0.14.0: paint.md, progress.md, spot.md.
