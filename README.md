# Angel's Map Generator

A Foundry VTT (v14, PF2e) module that builds encounter maps of built places.

- **The skeleton:** the module's own code models the place (rooms, walls, doors, windows, furniture, lights) and photographs each floor in 3D from straight above with three.js, so every wall, door and window lands exactly on the grid.
- **The skin:** an image model repaints the photograph in a painted battle-map style. The call goes through the Foundry Claude Bridge on the server, with the owner's own key; no key ever reaches a browser.
- **The truth stays in the model:** Foundry's walls, doors, windows and lights are written from the model, never read from the painting. Each painting is made once and stored.

It builds houses, smithies, shops, farms, inns, manors, temples, guard towers, mills, keeps, castles and crypts, from a short form: the size, the owner's means, the condition (kept to fallen in), upper floors and a cellar, and a layout number. The same choices always give the same building. It lays out camps in the open too: brush shelters or tents round a fire, with a bank behind, lookouts and traps for the GM if asked. And it builds an old road post, a walled yard of several buildings over shared cellars, whole or ruined by its own history, which it tells the GM. Each floor is a level of one scene, joined by its stairs; the lights and the darkness follow the game's clock. Painting is optional: without it the scene shows the photographs.

GM only: the house button in the left-hand bar.

Licences: three.js (MIT), see `NOTICE.md`.
