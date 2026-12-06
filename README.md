# Angel's Map Generator

A Foundry VTT (v14, PF2e) module that builds encounter maps of built places.

- **The skeleton:** the module's own code models the place (rooms, walls, doors, windows, furniture, lights) and photographs each floor in 3D from straight above with three.js, so every wall, door and window lands exactly on the grid.
- **The skin:** an image model repaints the photograph in a painted battle-map style. The call goes through the Foundry Claude Bridge on the server, with the owner's own key; no key ever reaches a browser.
- **The truth stays in the model:** Foundry's walls, doors, windows and lights are written from the model, never read from the painting. Each painting is made once and stored.

Release 0.1.0 builds one fixed test building (a smithy with the smith's home) to prove the whole pipeline. GM only: the house button in the left-hand bar.

Licences: three.js (MIT), see `NOTICE.md`.
