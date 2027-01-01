---
feature: progress
files: [scripts/progress.mjs]
functions: []
dependsOn: [paint]
since: 0.2.1
---
The progress panel: a card at the top of each GM page for every map being built, painted, checked or repainted, up until it is done or fails.

## Decisions
- **A panel that stays up** (Rhea, 2026-12-08: "There needs to be a progress bar or something displayed saying that it's working on the painting. There was a bar at the top but it disappeared before I even finished reading it"). Foundry's notices fade after a few seconds; the panel stays for the whole run: the build, the painting, the check, the one repaint and its check. A finished map stays up 20 seconds; a failure stays until closed (or 30 minutes), with the reason.
- **A bar against the usual time, not a true percentage**: Google gives no progress while painting, so the bar fills toward the usual time of the step (`EXPECT`: build 10 s, paint 45 s, check 15 s, repaint 45 s), stops at 95 %, and past that turns striped with "taking longer than usual; still working". The time so far is shown beside the map's name.

- **0.9.0 (cheaper painting):** a painter benchmark's sample (bench.md) shows as done once it came back ("A painter benchmark sample, judged."), never as a build's painting being checked or laid.

## How it works
- `stageOf(p, now, { old })` (p the paint flag) (pure): a waiting ask is the painting (round 1) or the repaint (round 2), timed from its `at` on the server's clock; a stale one (`old`, paint.mjs `stale`) isn't shown (expireAsks turns it failed). A painting back (`done`) with a round and no `check` is the check, timed from `doneAt` on the server's clock (written by `answer` since 0.2.1; the answering page is the bridge's, on another computer, so its `done` can't be compared with this page's clock), for at most 10 minutes; `check` written gives the finished words (`doneWords`, including a check that failed); `failed` gives the reason.
- A check that throws on the asking GM's page writes `paint.check = { error }`, so every GM page's card ends, not only the asking one's.
- The cards are rebuilt only when their words change; each second only the time and the bar's width are set, so a press on × isn't lost to a rebuild.
- `track(scene, { seen })` on `updateScene` when the paint flag changed (main.mjs), `trackAll()` at `ready` (work still running when the page loads; finished work isn't shown again), `forget` on `deleteScene`. The panel is drawn each second while it has a card; it reads the flag again each time, so a stage that ends without a hook (a check that never comes) still moves on.
- `local(name, text)`: the build dialog's own step before the ask exists; ends when `buildPlace` returns (or shows the error).
- `settle(scene, err)`: on the asking GM's page, a check that ended without writing a result (afterPaint answered null or threw) closes its card.
- GM pages only, every GM page alike (the flag is the source). Close buttons are per page.
- 0.4.1: a stairs ask shows "Google is painting the stairs close up" while it waits, "Laying the painted stairs on both floors" while the GM's page puts it back, and "The stairs are painted on both floors" when done.
- Castles part 3: a done frame whose painting was laid on matching towers too adds "Laid on N matching tower(s) too, at no cost." (`doneWords`, from the check's `copies`).
- 0.14.0: `stepNote(scene, words)`: while a card is up for the scene, a step's words go to the console only (they stacked five deep over the card); with none up they are a notice as before. What the run will cost is on the building card.
- 0.14.0: `waitFor(name, text)`: a card with a gold edge that stays until what it asks for is done, and gives back the call that ends it. The spot pick uses it (spot.md).

## How it works, castles part 3, run 2
- While the roof sheet is painted the card says "Google is painting the roof sheet: one plain shingled roof, from which every roof of the castle is laid at no cost"; the done words add "N roofs laid from the roof sheet at no cost." The tally adds the sheet asks and the roofs laid (store.md).
- 0.9.3 (voting): a waiting draft that wants a vote says three paintings, then a vote; the done words say it was voted, or why it is one painting.

- 0.11.1: a refusal for the hourly limit shows as waiting, not failed; a repaint that failed shows the first painting as kept, with the reason; a painting that couldn't be put on the map says so.

## How it works, 0.21.1
- A camp's end says that nothing counts open ground and asks for a look (`doneWords`, from the check's `open`); it said that the painting matched the model, which nothing had checked. A camp's ask (it carries `sharp`) promises no check on the way either, and a camp's draft claims no count.

## Checks
- (pg-1) {unit} The stages follow the paint flag: waiting round 1 and 2, done without a check (inside and past 10 minutes), before 0.1.1, failed, and the done words.
- (pg-2) {live} A build with Paint ticked from the real button: the panel shows the build, then the painting with its bar and time, then the check (and the repaint and its check when the check asks for one), then the finished words for about 20 seconds, then goes. Looked at on the GM's page, the panel not covering the notices or the scene controls.
- (pg-3) {live} A failure stays on the panel with its reason until its × is pressed.
- (pg-4) {live} A page reloaded while a painting is under way shows it again on load.
- (pg-5) {live} A build in practice shows its steps on the card and no blue notice repeats them; a warning still shows as one.

## Traps
- The "bar at the top" in Rhea's note was Foundry's scene-loading notice ("Loading <scene> 100%") when the build views the new scene, and the module's notices fade the same way: neither says the painting is still going, hence the panel.

## Open items
