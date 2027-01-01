---
feature: faiths
files: [scripts/faiths.mjs]
functions: []
dependsOn: [brief, window, module]
since: 0.22.0
---
The world's own list of faiths: what each one's shrines look like, how its graves are marked, and what its people don't build. The list is world data and never in this repo.

## Decisions
- **No faith is named here.** The repo holds only plain shapes (a stone, a niche, a roof on posts, a small room) and what they may stand beside. Every name and look comes from the world setting. (Rhea's standing rule on campaign content)
- **Her own pages decide what a faith builds** (Rhea, 2026-12-22): an entry can say that a faith keeps no chapel or no temple, and why; the window says so and offers what it does keep.
- **What was picked is copied onto the brief**, so a stored place is built the same way again whatever becomes of the list. (Angel)

## How it works
- `faithOf` cuts and checks one raw entry; `faithsOf` the whole list, leaving out a broken entry or a repeated id. An entry of the older shape `{ id, name, look }` still works.
- An entry: `{ id, name, look, chapelLook, keeps, notes, shrines, burial }`. At most four shrine forms, three extras each, of the kinds in `EXTRA_KINDS`; an extra takes the first free spot on its side and is left out when there is none (holy.mjs `leave`). `light: false` also keeps the plain lanterns away. Strings are cut to length, colours and sizes to sane ranges.
- A light is `false` (never a flame) or `{ color, bright, dim, always, words }` in feet.
- `faithFields(faith, kind, { form, beside })` gives the fields the brief keeps; `pickForm` finds the form.

## Checks
- (hg-2) {unit} An old entry still works, every string is cut, what isn't known is dropped, at most four forms and three extras, a broken entry never stops the rest.
- (hg-13) {live} A made-up faith in the setting: its form, colours and light show in a built shrine; a faith that keeps no temple says so in the window.

## Traps
- The list is a world setting, so a player's page can read it from the console: put no GM secrets in `notes`.
- A faith's name belongs in a place's `name`, never in its `kind`: the painter's words are made from `kind`.
- A faith's name must never reach the painter: it would paint what it thinks the name means. Its look does; its name stays in the GM's words (hg-8).

## Open items
- Temples that are not halls (an open court, a garden) are built as the hall, dressed, with the entry's note shown.
