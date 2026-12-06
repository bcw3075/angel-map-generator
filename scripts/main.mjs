/* Angel's Map Generator: settings, hooks, the left-bar buttons and the API. */
import { ID, FLAG } from "./ids.mjs";
import { testSmithy, problems, paintPrompt } from "./place.mjs";
import { buildPlace, requestPaint } from "./writer.mjs";
import { pending, answer, noticePaint, showPhoto, expireAsks, afterPaint, checkLeftovers, grantMore, liveGrant, requestLook, lookAnswer } from "./paint.mjs";
import { judgePixels, bareSquares, judgeLook } from "./check.mjs";

const OWN_GROUP = "angelMapGenerator";

Hooks.once("init", () => {
  game.settings.register(ID, "paintSize", { name: "Painting size", hint: "How big the image model paints each floor. 2K is sharper and costs more (about 3 cents a floor at 1K, 5 cents at 2K, on Google's prices of 2026-12).",
    scope: "world", config: true, type: String, choices: { "1K": "1K (cheaper)", "2K": "2K (sharper)" }, default: "1K" });
  /* the GM's override of the bridge's hourly painting limit (paint.mjs `grantMore`); written only by a GM's press */
  game.settings.register(ID, "paintGrant", { scope: "world", config: false, type: Object, default: {} });
});

/* The buttons: in Survey Sheet's "Lythara Maps" group when that is there, else in a group of our own.
   Added from `setup`, so this handler runs after every module's top-level handlers (Survey Sheet's makes its group). */
Hooks.once("setup", () => {
  Hooks.on("getSceneControlButtons", controls => { addButtons(controls); });
});

function addButtons(controls) {
  if (!game.user.isGM) return;
  const tools = {
    mapgenBuild: { name: "mapgenBuild", title: "Angel's Map Generator: build the test building", icon: "fa-solid fa-house-chimney", button: true, order: 20,
      onChange: () => { buildDialog().catch(e => ui.notifications.error(e.message)); } }
  };
  const group = controls.lythara;
  if (group) { Object.assign(group.tools, tools); return; }
  /* our own group, as Survey Sheet makes its own: on the notes layer, with a plain select tool active so opening the group builds nothing */
  controls[OWN_GROUP] = { name: OWN_GROUP, title: "Angel's Map Generator", icon: "fa-solid fa-house-chimney", layer: "notes", order: (controls.notes?.order ?? 10) + 0.6, activeTool: "select",
    tools: { select: { name: "select", title: "Select", icon: "fa-solid fa-expand", order: 1 }, ...tools } };
}

async function buildDialog() {
  const size = game.settings.get(ID, "paintSize"), cents = size === "2K" ? 5 : 3.4;
  const data = await foundry.applications.api.DialogV2.input({
    window: { title: "Angel's Map Generator" },
    content: `<p>Build the test building (a smithy with the smith's home) as a new scene in the "Angel's Map Generator" folder: the 3D photograph, walls, doors, windows and lights.</p>
      <label style="display:flex;gap:.5em;align-items:center"><input type="checkbox" name="paint" checked> Paint it in the finished style (about ${cents} cents, through the bridge, ${size}; the painting is checked against the model, and painted once more if something was added)</label>`,
    ok: { label: "Build" }, rejectClose: false });
  if (!data) return;
  ui.notifications.info("Building the test building...");
  const r = await buildPlace(testSmithy(), { paint: !!data.paint, size });
  ui.notifications.info(`Built "${r.name}": ${r.walls} walls, ${r.lights} lights.${data.paint ? " The painting is on its way (about half a minute); if no painter answers in 15 minutes you'll be told." : ""}`);
}

Hooks.on("updateScene", (scene, changed) => { noticePaint(scene, changed); });

Hooks.once("ready", () => {
  /* the active GM's page marks asks nobody answered as failed, so the GM hears of it */
  if (game.user.isGM) setInterval(() => { expireAsks().catch(e => console.warn(`${ID} | expiring asks`, e)); }, 60000);
  /* a painting that came back while this GM's page was away is checked now */
  if (game.user.isGM) checkLeftovers().catch(e => console.warn(`${ID} | checking leftovers`, e));
  game.modules.get(ID).api = {
    version: game.modules.get(ID).version,
    testPlace: testSmithy, problems, paintPrompt,
    build: (place = testSmithy(), opts = {}) => buildPlace(place, opts),
    paint: {
      request: (sceneOrId, floor = "ground", opts = {}) => { const s = typeof sceneOrId === "string" ? game.scenes.get(sceneOrId) : sceneOrId; return requestPaint(s, floor, { size: game.settings.get(ID, "paintSize"), ...opts }); },
      pending, answer, expireAsks, lookAnswer, look: (s, floor = null, opts = {}) => requestLook(typeof s === "string" ? game.scenes.get(s) : s, floor, opts), judgeLook, showPhoto: s => showPhoto(typeof s === "string" ? game.scenes.get(s) : s),
      check: s => afterPaint(typeof s === "string" ? game.scenes.get(s) : s), grantMore, grant: liveGrant, judgePixels, bareSquares,
      state: id => game.scenes.get(id)?.getFlag(ID, "paint") ?? null
    },
    place: id => game.scenes.get(id)?.getFlag(ID, FLAG) ?? null
  };
});
