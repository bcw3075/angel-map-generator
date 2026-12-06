---
feature: writer
files: [scripts/writer.mjs]
functions: []
dependsOn: [place, render]
since: 0.1.0
---
The Foundry writer: a place becomes a scene with its walls, doors, windows, lights and picture.

## Decisions
- **One scene, the floor's picture on its Level** (design doc): v14 keeps backgrounds on levels; one Level per floor comes in 0.4.0.
- **Pictures in the world's folder** `worlds/<world>/angel-map-generator/` (a module folder can't be uploaded into before it exists).

## How it works
- `buildPlace` checks `problems`, photographs the floor (nothing is made if that fails), creates the scene (100 px squares, 5 ft, token vision, fog, global light up to half dark) in the "Angel's Map Generator" folder with the model on its flag `place`, uploads the photograph, creates the walls and lights (each flagged `gen` with the floor id and `part`), and sets the level's picture last of the documents so every client redraws once; if anything up to there fails, the scene is deleted again. Only then, with the scene whole, does it ask for a painting and view the scene (a failure there leaves the scene standing).
- The photograph is padded to the image model's ratio; `pad` is kept on the floor's flag (`floors.<id>.pad`) for the crop after painting.
- `requestPaint(scene, floor, { size, round, first, bare, fix })` replaces the scene's flag `paint` whole (`ForcedReplacement`, so nothing of the last ask is carried over) with the ask: floor, `seq`, `state: "waiting"`, the photograph's path, the prompt, aspect, size (1K or 2K only), `at` on the server's clock and the launch, `by` (the asking GM), `round` (1, or 2 for the repaint) with `first` for a repaint; `fix: { src, spots }` makes the ask an edit of the painting at `src` with `fixPrompt` (the spots' words kept in the ask as `fix`). `upload` is exported for the crop. Since 0.2.0 every ask also carries `look`, the vision model's words (`lookPrompt`), and a repaint's `fix` may name pieces the look found moved (`missing`), which `fixPrompt` asks to be painted back at their places.
- Runs on a GM page that can upload (the bridge's own page can't).

## Checks
- (wr-1) {live} The button builds the scene as GM (Angel) with the photograph, 5 door leaves (the smithy's front door two), 11 windows and 4 lights (candles dim 10 ft, forge and hearth 20/40); the scene is in the "Angel's Map Generator" folder; nothing of the GM's is touched.
- (wr-2) {live} {player} As Test Player on the built scene (pulled there): vision stops at walls and shut doors, sees through windows, and the lights show.

## Traps

## Open items
