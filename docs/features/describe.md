---
feature: describe
files: [scripts/describe.mjs]
functions: []
dependsOn: [brief, module]
since: 0.3.0
---
"Describe it": in the build dialog the GM writes the building in plain words, presses "Fill the form from my words", and Claude, through the bridge's API worker, reads them into the form's choices (kind, size, means, condition). The GM checks the filled-in form, then presses Build.

## Decisions
- **Describe it, Claude fills the form** (Rhea, 2026-12-08, 6:48 PM, decision card, over Angel's "the form now, words later"): she types what she wants; Claude turns it into the form's choices; she checks the form; then it builds. About a cent a reading.
- **It only fills the form, never builds** (Angel's): what Claude read is shown in the form before anything is made, so a misreading costs a glance, not a scene and a painting.
- **Through the bridge's API worker, with Rhea's Claude API key** (Angel's): the key stays in the bridge's config on the server; the module writes the ask and its own prompt to a world setting and the worker answers it (bridge 0.9.0). Sonnet: the reading is a short matching job, and the GM checks every value.
- **Only the form's values** (Angel's): an answer's value the form doesn't have is dropped and named; a kind the form doesn't have is an error in words. The fixed test buildings are not offered to the reading.
- **What the words ask that the form can't do is said, not guessed** (Angel's): a second floor, a cellar, another kind of building or a room the size doesn't give come back as a short note under the button. Choosing rooms one by one is not in 0.3.0.
- **0.18.0:** the reading takes the household ("three generations under one roof" is a large one), and floors the words don't give are left to the household.
- **0.19.0:** the reading knows the tavern: an alehouse, a taproom or a pub with no rooms to let is one; rooms or a stable make it an inn.
- 0.21.0: a description's crops or beasts fill `grows` (corn is grain; cattle, sheep or a dairy is stock; meadows are hay); no hint is mixed; a word it doesn't know is told as unread.

## How it works
- `describeSystem()` builds the prompt from brief.mjs's own tables (each kind's rooms by size, the sizes, means and conditions), so a new kind or room shows in the prompt with no second list.
- `describe(text)` on a GM's page writes `{ seq, state: "waiting", text, system, model, user, at }` to the hidden world setting `describeAsk` and waits up to 120 s for the setting's change (the bridge's three tries of 30 s fit inside); on giving up it marks the ask expired; `pending()` and `answer()` run on the bridge's page (the module API's `describe` entry). An ask older than the wait (on the server's clock, `game.time.serverTime`) is never read. The answer drops the words and prompt from the setting, which every page, players' included, receives. One ask at a time in the world: a newer ask replaces an older one, whose dialog then says so after its wait.
- `readAnswer()` turns the answer into `{ values, notes, unread }` or `{ error }`; the window takes only the choices in `values` and says what it filled as the form then shows it (`filledWords`, window.md), what it couldn't read and the note.
- 0.14.0: the reading may also give the country round it, from the words' own hints (a wood, a moor, a marsh; a log cabin, a sod roof). Nothing said leaves the form as it was.

## How it works, 0.4.0
- The prompt offers `upper` (0, 1 or 2) and `cellar` (true or false) with what words mean them (two-storey or a loft is 1, three-storey 2; a basement or undercroft is a cellar); `readAnswer` keeps them only as the form has them and names them unread otherwise; the dialog sets the select and the checkbox and says the floors in its "Filled in" line. More than two upper floors is a note.

## How it works, 0.7.0
Claude's reading learns the crypt (its sizes in words, the tomb words by means), the ruin conditions (ruined, roofless or tumbledown is crumbling; mostly fallen is fallen), a crypt's states and its way in (`entrance`, read only for a crypt). A ruin has no upper floors and a crypt none and no cellar.

## How it works, 0.8.0
The farm is offered as `"farm"`, with its buildings by size in words and a note that its floors are the main house's; the kind rule sends a farm, farmstead, homestead or a farmhouse with its barn there, and a farmhouse on its own to `"house"`.

The five kinds are offered with their rooms by size (`b.rooms`) and a rule each: an inn, tavern or roadhouse is `"inn"`; a manor, hall or great house `"manor"`; a temple, chapel, shrine or church `"temple"`; a watchtower or guard tower `"tower"`; a mill `"mill"` with `power` ("water" or "wind", read only for a mill: `readAnswer` marks it unread when missing). The floors rule says which kinds keep their own floors.

## How it works, 0.11.1
- 0.11.1: the reading knows a castle's gate (`gate`: shut, open or barred, read only for a castle; `GATES`, which the dialog's list uses too), when to pick a castle or a keep and which size, and that both have their own floors; `power` is listed with the choices. The dialog's "Filled in" line says the power, the gate, and "its own floors" for a castle or a keep.
- 0.11.1: the ask keeps the world's `launch`. One from an earlier launch, or older than the wait, is never read, and the active GM's page closes it as it loads (`clearStaleAsk`; one still young is looked at again once its time is up), so the GM's words don't stay in a setting every page receives.
- 0.12.0: the reading fills "Its settlement" (`settlement`, "" when the words give no hint: wherever such a building is usual) and "On a busy through road" (`road`); one it can't match is named unread, one left out is no hint.

## How it works, 0.16.0
- A castle's prison follows its settlement: the reader is told to keep the settlement the words name and, where they ask for cells or a dungeon in a lone castle, to say in its notes that a large town or a city gives it cells.
- **0.21.1**: the prompt offers a camp with its four questions, and `readAnswer` reads a camp's own fields and none of a building's; a description of open ground with nobody camped there still gets a "none" (cp-12, camp.md).
- **0.21.2**: the prompt offers an old road post and its four states, and `readAnswer` reads those alone (rp-12, roadpost.md).

## How it works, 0.22.0
- It knows shrines, chapels, burial grounds and a temple's crypt. A god the words name is looked for in the world's list on the GM's own page (`faithNamed`): the list is never sent. An unknown name is said in the notes.

## Checks
- (dc-1) {unit} The prompt names every kind, size, means and condition; an answer fills only values the form has (case ignored), names the rest, and refuses no building, an unknown kind, a fixed test building and a non-object.
- (dc-2) {live} As Angel in PF2 Test, plain words typed in the dialog fill the four choices sensibly within seconds, with a short note when they ask for something the form can't do; Build then builds from the filled form.
- (dc-3) {live} Words that describe no building come back as an error in words in the dialog, and nothing is filled or built.
- (dc-4) {unit} The prompt names every gate, the castle and the keep and their own floors; a gate is read for a castle only, and one the form doesn't have is named unread; the dialog's gates are the brief's.
- (dc-5) {unit} An ask left waiting when the world restarts is never read, and its words leave the setting when the active GM's page next loads; a young one of the same launch is left.
- (dc-7) {unit} The reading may say the country: every one is offered to it, one it names fills the form, none leaves the form as it was, one the form hasn't is named.
- (dc-6) {unit} "Fill the form" on "a barred castle" sets the gate and says the gate and "its own floors".

## Traps
- A world setting reaches every client, players' too: keep the GM's words in it only while they wait.
- DialogV2's `render` callback can run more than once: mark the wired button so one press makes one paid reading.

## Open items
- Rooms picked one by one from the words (more bedrooms, a kitchen in a medium house) need the brief to take a room list first.
