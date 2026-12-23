/* Where it stands (0.5.2): a building tied to a spot on a Survey Sheet. The dialog's choice, the spot (where the party is, or a click on an
   overland sheet or the World Map) and Survey Sheet's read of the land there (its api.readLand). Foundry glue; the yard's use of the read
   is pure (yard.mjs). Survey Sheet missing or too old: the choice isn't offered and the place stands nowhere in particular, as before. */
import { LAND_SCHEMAS } from "./yard.mjs";
import { waitFor } from "./progress.mjs";

const SS = "lythara-survey-sheet";
export const STANDS = { none: "Nowhere in particular", party: "Where the party is", click: "A spot I click on an overland sheet" };

/** Survey Sheet's API when it is on and can read the land in a version we know, else null. */
export function surveySheet() {
  const m = game.modules.get(SS), api = m?.active ? m.api : null;
  return api?.readLand && api.worldPoint && api.partyPoint && LAND_SCHEMAS.includes(api.landSchema) ? api : null;
}

/** The spot for a choice: { x, y, from } in world miles, or null (with the reason told to the GM). `click` waits for one left click on the
    canvas (a right click or two minutes cancel); the scene shown must be an overland sheet or the World Map. */
let picking = false;   /* one pick at a time: a second Build while one waits is refused (review 0.5.2 #7b) */
export async function pickSpot(choice) {
  const api = surveySheet(); if (!api || choice === "none") return null;
  if (choice === "party") {
    const at = api.partyPoint();
    if (!at) throw new Error("Couldn't find the party: put the party token on an overland sheet or the World Map, or pick another place to stand.");
    return { x: +at.x.toFixed(4), y: +at.y.toFixed(4), from: at.from ?? null };
  }
  const scene = canvas.scene;
  if (!scene || !api.worldPoint(scene, { x: 0, y: 0 })) throw new Error("Open an overland sheet (or the World Map) first, then build again and click the spot.");
  if (picking) throw new Error("A spot is already being picked: click it on the sheet, or right-click to cancel that one first.");
  picking = true;
  const said = waitFor("Map Generator: pick the spot", "Click where the building stands on this sheet. A right click cancels.");   /* 0.14.0 (MG-8): stays until it is done */
  try {
    return await new Promise(res => {
      let timer = null;
      const done = v => { canvas.stage.off("pointerdown", h); clearTimeout(timer); res(v); };
      const h = ev => {
        if (ev.button === 2) return done(null);
        if (ev.button !== 0) return;
        const w = api.worldPoint(canvas.scene, ev.getLocalPosition(canvas.stage));
        if (!w) { ui.notifications.warn("That isn't on an overland sheet or the World Map."); return done(null); }
        done({ x: +w.x.toFixed(4), y: +w.y.toFixed(4), from: canvas.scene.id });
      };
      canvas.stage.on("pointerdown", h);
      timer = setTimeout(() => done(null), 120000);
    });
  } finally { picking = false; said(); }
}

/** Survey Sheet's read of the land at a spot, the place's own size, centred on it (so a square of the read is the same square of the place). */
export async function landAt(spot, cols, rows, yearFrac = null) {
  const api = surveySheet(); if (!spot) return null;
  if (!api) throw new Error("Survey Sheet isn't there any more: build again with \"Nowhere in particular\".");   /* review 0.5.2 #14 */
  /* the Map Generator's own date (review 0.5.2 #8): the yard's season and the scene's clock read the same moment */
  return api.readLand({ x: spot.x, y: spot.y, cols, rows, from: spot.from ?? null, ...(Number.isFinite(yearFrac) ? { yearFrac } : {}) });
}

/** A line for the GM: where it stands and what the land gave the yard. */
export function standWords(place) {
  const s = place.spot; if (!s) return "";
  const trees = place.floors.find(f => f.id === "ground")?.pieces.filter(p => p.kind === "tree").length ?? 0;
  const ew = `${Math.abs(s.x).toFixed(2)} mi ${s.x < 0 ? "west" : "east"}`, ns = `${Math.abs(s.y).toFixed(2)} mi ${s.y < 0 ? "south" : "north"}`;
  return `Standing ${ew} and ${ns} of the world origin, ${s.elev} ft up: ${place.yard.groundWords}, ${trees ? `${trees} tree${trees > 1 ? "s" : ""} of the land in the yard` : "no trees in the yard"}, ${place.yard.season}.${place.brief?.country && !place.castle && !place.keep ? ` Built of what is at hand in ${{ farmland: "open farmland", forest: "a forest", stony: "stony hills", wet: "wet ground", dry: "dry country" }[place.brief.country]}.` : ""}`;
}
