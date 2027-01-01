/* Angel's Map Generator: settings, hooks, the left-bar buttons and the API. */
import { fightOf } from "./fight.mjs";
import { fightRead, fightWords, fightLine, BASIS } from "./fightread.mjs";
import { ID, FLAG } from "./ids.mjs";
import { testSmithy, problems, paintPrompt, PROMPT_MAX, forPainter } from "./place.mjs";
import { framesOf, framed, paintCount } from "./frame.mjs";
import { furnish, furnishProblems, smithyShell, houseShell, shopShell } from "./furnish.mjs";
import { seasonNow, buildPlace, requestPaint, askUnfinished } from "./writer.mjs";
import { placeFromBrief, shellFromBrief, footprintOf, briefProblems, normalBrief, BUILDINGS as WALLED, SIZES, MEANS, CONDITIONS, HOMES } from "./brief.mjs";
import { track, trackAll, forget, local } from "./progress.mjs";
import { requestStairs, afterStairs } from "./stairs.mjs";
import { pending, answer, noticePaint, showPhoto, expireAsks, afterPaint, checkLeftovers, dropRunning, grantMore, liveGrant, requestLook, lookAnswer, paintNext, roofSheetAlone, roofMock } from "./paint.mjs";
import { sheetFor } from "./roofsheet.mjs";
import { judgePixels, bareSquares, judgeLook } from "./check.mjs";
import { askKey, storeGet, storeKind, estimate, STATS0, worldModel, draftSeenSet, draftSeenNow, draftWords } from "./store.mjs";
import { checkWay, worldWay } from "./mask.mjs";
import { CASE_IDS, setup as benchSetup, run as benchRun, fixes as benchFixes, status as benchStatus, sheet as benchSheet, scoreRun, summary as benchSummary, lines as benchLines } from "./bench.mjs";
import { registerClock, syncClock, syncAll, calendarNow, momentFor } from "./lighting.mjs";
import { lightNow } from "./clock.mjs";
import { STANDS, surveySheet, pickSpot, landAt, standWords } from "./stand.mjs";
import { landProblems } from "./yard.mjs";
import { OPEN, FIRES, BACKS, WATCHES, campFightLine } from "./camp.mjs";
import { POSTS } from "./roadpost.mjs";
/* every kind a brief may name: the buildings, and the places with none (0.21.1) */
const KINDS = { ...WALLED, ...OPEN, ...POSTS };
import { registerDescribe, describe, describeSystem, readAnswer, pending as describePending, answer as describeAnswer, clearStaleAsk } from "./describe.mjs";
import { COUNTRIES, countryOfLand, SETTLEMENTS, HOUSEHOLDS, GROWS } from "./surroundings.mjs";
import { askBuild, briefOf, windowSettings } from "./window.mjs";
import { faithsOf } from "./faiths.mjs";

const OWN_GROUP = "angelMapGenerator";
/** The world's way of holding a fix to its area (`paintFix`), read at a chain's start (mask.mjs `worldWay`). */
const fixWay = worldWay;

Hooks.once("init", () => {
  game.settings.register(ID, "paintSize", { name: "Painting size", hint: "How big the image model paints each floor. 2K is sharper and costs more (about 3 cents a floor at 1K, 5 cents at 2K, on Google's prices of 2026-12).",
    scope: "world", config: true, type: String, choices: { "1K": "1K (cheaper)", "2K": "2K (sharper)" }, default: "1K" });
  /* 0.9.0 (cheaper painting): paid paintings, or practice ones (the photograph stands in, nothing is paid); the build dialog sets it too */
  /* 0.9.1 (the draft painter): and draft, the owner's PC's free painter through the bridge (0.16.0), for test runs */
  game.settings.register(ID, "paintMode", { name: "Painter", hint: "Paid: the bridge's painter paints each picture (paintings already in the store are reused at no cost). Practice: nothing is painted or paid for; each floor's photograph stands in for its painting, so a whole build, its checks and its stairs can be tried for free. Draft: painted free on the owner's PC through the bridge, for test runs only (never a final, never repainted).",
    scope: "world", config: true, type: String, choices: { paid: "Paid: the bridge's painter", practice: "Practice: no cost, the photograph stands in for the painting", draft: "Draft: free, painted on the owner's PC; for test runs, never a final" }, default: "paid" });
  /* 0.9.1 (the draft painter): how the PC's painter stands, as the bridge last said when it changed (store.mjs `draftSeenSet`), so every GM
     page reads it; and how long a draft may wait for the PC (seconds, 1 to 3600; 0 the bridge's own, 420). Neither in the settings window */
  game.settings.register(ID, "draftSeen", { scope: "world", config: false, type: Object, default: {} });
  game.settings.register(ID, "draftWaitS", { scope: "world", config: false, type: Number, default: 0 });
  /* 0.9.0: running counts of the paid paintings only, written by the asking GM's page (store.mjs `statsAdd`), for the build's estimate */
  /* 0.9.0 (cheaper painting, slice C): how a repaint and a flight's sheet are held to their asked area: "plain" (today's), "contain" (the
     answer laid over the sent picture inside the fix's rectangles only) or "mask" (the same, painted with a mask, bridge 0.15.0); read once at
     a build's first ask and carried by its chain. No dialog control yet: the painter benchmark (api.bench.fixes) decides first */
  /* 0.9.0 (cheaper painting, slice C): "contain" since the fix benchmark of 2026-12-18 (18 repaints: 1.2 listed pieces lost a repaint the plain way, 0.1 contained; a stairs sheet's spill 10.3 to 0.4; no edge to the eye; no extra cost) */
  game.settings.register(ID, "paintFix", { scope: "world", config: false, type: String, default: "contain" });
  /* castles part 3, run 2: the painter's model for a plain ask ("" = the bridge's own, today gemini-nano-banana-2.1; or a model the bridge
     lists, such as gemini-nano-banana-3), read once at a chain's start and carried by it (store.mjs `modeOf`). No dialog control yet: the
     painter benchmark (api.bench.run with `model`) decides first */
  game.settings.register(ID, "paintModel", { scope: "world", config: false, type: String, default: "" });
  game.settings.register(ID, "paintStats", { scope: "world", config: false, type: Object, default: { ...STATS0 } });
  /* the GM's override of the bridge's hourly painting limit (paint.mjs `grantMore`); written only by a GM's press */
  game.settings.register(ID, "paintGrant", { scope: "world", config: false, type: Object, default: {} });
  /* 0.8.0: the world's faiths for a temple (Rhea, 2026-12-15, 9:48 AM: "each faith should already have this detail in notion"): a list of
     { id, name, look }, filled from her faiths' own pages by Angel through the bridge; it lives in her world, never in this repo */
  windowSettings();
  game.settings.register(ID, "faiths", { scope: "world", config: false, type: Array, default: [] });
  registerDescribe();
  registerClock();
});

/* The buttons: in Survey Sheet's "Lythara Maps" group when that is there, else in a group of our own.
   Added from `setup`, so this handler runs after every module's top-level handlers (Survey Sheet's makes its group). */
Hooks.once("setup", () => {
  Hooks.on("getSceneControlButtons", controls => { addButtons(controls); });
});

function addButtons(controls) {
  if (!game.user.isGM) return;
  const tools = {
    mapgenBuild: { name: "mapgenBuild", title: "Build a place", icon: "fa-solid fa-house-chimney", button: true, order: 7,   /* 0.12.1 (MG-9): after Survey Sheet's own six (0.13.0: its Map key is 6 since its 0.25.1), before its last two */
      onChange: () => { buildDialog().catch(e => ui.notifications.error(e.message)); } }
  };
  const group = controls.lythara;
  if (group) { Object.assign(group.tools, tools); return; }
  /* our own group, as Survey Sheet makes its own: on the notes layer, with a plain select tool active so opening the group builds nothing */
  controls[OWN_GROUP] = { name: OWN_GROUP, title: "Angel's Map Generator", icon: "fa-solid fa-house-chimney", layer: "notes", order: (controls.notes?.order ?? 10) + 0.6, activeTool: "select",
    tools: { select: { name: "select", title: "Select", icon: "fa-solid fa-expand", order: 1 }, ...tools } };
}

/* the test buildings (0.2.0): the three fixed shells the furnishing engine fills (Rhea, 2026-12-06, 11:42 AM), and the hand-placed 0.1.1 smithy */
const BUILDINGS = {
  smithy: { label: "Smithy with the smith's home (furnished by the generator)", make: seed => furnish(smithyShell(testSmithy()), { seed }) },
  house: { label: "Village house (furnished by the generator)", make: seed => furnish(houseShell(), { seed }) },
  shop: { label: "Village shop with the shopkeeper's rooms (furnished by the generator)", make: seed => furnish(shopShell(), { seed }) },
  hand: { label: "Smithy, hand-placed (the 0.1.1 test building)", make: () => testSmithy() }
};

/* the dialog (0.3.0, the shell from a brief): what kind of building, how big, the owner's means, its condition and a layout number; the
   0.2.0 fixed buildings stay at the foot of the list for comparison. Each choice keeps its last value on this page, so a second build
   with the next layout number is one change and a press. */
let lastBrief = { kind: "house", size: "medium", means: "humble", condition: "kept", entrance: "house", seed: 1, household: "small", grows: "mixed", upper: "", cellar: false, paint: true, stand: "none", power: "water", faith: "", form: "", beside: "none", serves: "households", beneath: "", cryptState: "", settlement: "", country: "farmland", road: false, fire: "lit", back: "none", watch: "none", woods: true };
/** The world's faiths (0.8.0). */
const faiths = () => faithsOf(game.settings.get(ID, "faiths"));   /* cut and checked (faiths.mjs) */
async function buildDialog() {
  const ss = surveySheet(), modeNow = () => { const m = game.settings.get(ID, "paintMode"); return ["practice", "draft"].includes(m) ? m : "paid"; };
  /* 0.12.1: the window itself is window.mjs: it asks only what fits, so the notices below about a corrected choice are a safety net */
  const { paint: painted, ...last } = lastBrief, data = await askBuild({ ...last, painter: painted ? modeNow() : "none" }, { fixed: BUILDINGS, faiths: faiths(), sheet: ss });
  if (!data) return;
  const size = game.settings.get(ID, "paintSize"), mode = modeNow();   /* read now: another GM may have changed them while the window stood open */
  /* 0.9.0 (cheaper painting): the painter picked here is the world's setting from now on; "fresh" is never remembered (a paid surprise otherwise) */
  /* 0.9.1 (the draft painter): draft is the third choice; 0.12.1: "Don't paint" is the fourth and leaves the world's painter as it is */
  const paint = ["practice", "draft", "paid"].includes(data.painter), painter = paint ? data.painter : mode,   /* only a painter that was picked paints: never paid by default (review 1) */
    practice = painter === "practice", draft = painter === "draft", fresh = !!data.fresh;
  if (painter !== mode) await game.settings.set(ID, "paintMode", painter);
  const seed = Math.max(1, Math.round(Number(data.seed) || 1));
  /* 0.18.0: "" is "by the household", a home's own choice (normalBrief reads it); any other kind counts it as none */
  const floorsOf = (v, kind) => (v === "" && HOMES.has(kind) ? "" : Math.max(0, Math.min(2, Math.round(Number(v) || 0)))), upper = floorsOf(data.upper, data.kind), cellar = !!data.cellar;
  /* what the window is opened with next time: every pick made in it, a hidden question's too */
  const L = data.kept ?? data;
  lastBrief = { kind: L.kind, size: L.size, means: L.means, condition: L.condition, entrance: L.entrance, seed, household: Object.hasOwn(HOUSEHOLDS, L.household) ? L.household : "small", grows: Object.hasOwn(GROWS, L.grows) ? L.grows : "mixed", upper: L.upper === "" ? "" : Math.max(0, Math.min(2, Math.round(Number(L.upper) || 0))), cellar: !!L.cellar, paint, onepicture: !!L.onepicture, words: String(L.words ?? ""), stand: ss && STANDS[L.stand] ? L.stand : (lastBrief.stand ?? "none"), power: L.power === "wind" ? "wind" : "water", faith: String(L.faith ?? ""), form: String(L.form ?? ""), beside: String(L.beside ?? "none"), serves: String(L.serves ?? "households"), beneath: L.beneath === "crypt" ? "crypt" : "", cryptState: String(L.cryptState ?? ""), gate: ["open", "barred"].includes(L.gate) ? L.gate : "shut", country: Object.hasOwn(COUNTRIES, L.country) ? L.country : "farmland", settlement: Object.hasOwn(SETTLEMENTS, L.settlement) ? L.settlement : "", road: !!L.road,
    fire: Object.hasOwn(FIRES, L.fire) ? L.fire : "lit", back: Object.hasOwn(BACKS, L.back) ? L.back : "none", watch: Object.hasOwn(WATCHES, L.watch) ? L.watch : "none", woods: L.woods !== false };
  const faith = faiths().find(f => f.id === data.faith);
  let place, what;
  if (String(data.kind).startsWith("fixed:")) { const b = BUILDINGS[data.kind.slice(6)] ?? BUILDINGS.smithy; place = b.make(seed); what = b.label.replace(/ \(.*\)$/, "");
    if (data.stand && data.stand !== "none") ui.notifications.info("The fixed test buildings stand nowhere in particular: the spot is only for a building from a brief."); }   /* review 0.5.2 #6 */
  else {
    const brief = normalBrief({ kind: data.kind, size: data.size, means: data.means, condition: data.condition, entrance: data.entrance, seed, upper, household: L.household, grows: L.grows, cellar, power: data.power, frames: !data.onepicture, gate: data.gate, settlement: data.settlement, country: L.country, road: !!data.road, fire: L.fire, back: L.back, watch: L.watch, woods: L.woods !== false,   /* castles part 2 (slice C): the gate open, shut or barred */   /* Fable review 21: a castle is painted building by building unless the tick asks one picture a floor */
     
      ...briefOf({ kind: data.kind, faith: data.faith, form: data.form, beside: data.beside }, faiths()), serves: data.serves, beneath: data.beneath, cryptState: data.cryptState });   /* 0.22.0: what a holy place is asked */
    /* 0.7.0: say when the brief changed a choice that didn't fit (a crypt's state on a house, a ruin's upper floors) */
    if (brief.condition !== data.condition) ui.notifications.info(`"${CONDITIONS[data.condition]?.label}" doesn't fit a ${KINDS[brief.kind].label.toLowerCase()}: built as "${CONDITIONS[brief.condition].label}".`);
    /* 0.11.1 (bug check 4, places 12): a castle's and a keep's levels are their own (four or five): counted as upper floors they were told wrong.
       (5): and a large keep is the small one for now */
    const K = KINDS[brief.kind], ownFloors = !CONDITIONS[brief.condition].ruin && (K.castle || K.keep) || !!K.post;
    if (K.keep && brief.size === "large") ui.notifications.info("There is no large keep yet: it is built as the small tower house for now. Medium is the bigger one, the great tower.");
    if (ownFloors) { if (upper || cellar) ui.notifications.info(`${K.post ? "An old road post" : K.castle ? "A castle" : "A keep"} has its own floors: the Upper floors and Cellar choices don't change it.`); }
    else if ((upper !== "" && brief.upper !== upper) || brief.cellar !== cellar) ui.notifications.info(KINDS[brief.kind].crypt ? "A crypt has no upper floors or cellar: built without them."
      : CONDITIONS[brief.condition].ruin ? `A ruin's upper floors fell in: built without them${cellar && !brief.cellar ? ", and with no cellar" : ""}.`
      : `${/^[aeiou]/i.test(KINDS[brief.kind].label) ? "An" : "A"} ${KINDS[brief.kind].label.replace(/ \(.*\)$/, "").toLowerCase()} is built with ${["no upper floor", "one upper floor", "two upper floors"][brief.upper]}${brief.cellar ? " and a cellar" : cellar ? " and no cellar" : ""}.`);
    if (data.onepicture && brief.kind === "castle" && brief.frames) ui.notifications.info("A medium or large castle is painted building by building: its whole ground is too much for one picture.");   /* castles part 2 (slice B) */
    if (data.faith && !faith) ui.notifications.warn("That faith is no longer in the world's list: built with none named.");
    /* 0.5.2: where it stands. The shell's size is known before the yard, so the land is read at the place's own size, centred on the spot */
    const spot = ss && data.stand && data.stand !== "none" ? await pickSpot(data.stand) : null;
    if (ss && data.stand === "click" && !spot) return ui.notifications.info("No spot picked: nothing built.");
    let land = null;
    if (spot) { const shell = footprintOf(brief); land = await landAt(spot, shell.cols, shell.rows, calendarNow().yearFrac);
      const lp = landProblems(land, shell); if (lp.stop) throw new Error(lp.stop); for (const w of lp.warn) ui.notifications.warn(w);
      if (land) brief.country = countryOfLand(land); }   /* 0.14.0: what it is built of comes from the land it stands on */
    place = placeFromBrief(brief, { land, season: land ? null : seasonNow() }); what = place.name;
    if (place.spot) ui.notifications.info(standWords(place));
    const bad = briefProblems(place); if (bad.length) throw new Error(`That layout breaks the brief's rules: ${bad.join(" ")} Try another layout number.`);
  }
  /* the bridge cuts a prompt at 8,000 characters: say so rather than let a list be cut unseen (review, 2026-12-08) */
  /* 0.8.0: a site is painted a building at a time, so each frame's own prompt is what the bridge gets */
  const prompts = f => place.site && framesOf(place, f).length ? framesOf(place, f).map(R => { const v = framed(place, f, R); return paintPrompt(v.place, forPainter(v.floor)); }) : [paintPrompt(place, f)];
  if (paint && place.floors.some(f => prompts(f).some(t => t.length > PROMPT_MAX))) ui.notifications.warn("This building's piece list is longer than the bridge takes: the painter will not hear the end of it.");
  const left = place.furnished ? [...place.furnished.missed, ...place.furnished.skipped] : [];
  if (left.length) ui.notifications.warn(`Left out of the layout: ${left.join("; ")}.`);
  /* a square painted at 1K gets about 50 pixels up to 22 squares across (design, "The photograph"): say so for a wide building */
  if (paint && size === "1K" && !place.site && Math.max(place.cols, place.rows) > 22) ui.notifications.info(`This ${place.open ? "place" : "building"} is ${place.cols} squares wide: the "Painting size" setting at 2K paints it sharper (about 5 cents).`);
  /* 0.9.0: how many paintings, about what they cost and how long, before it starts (the castles design) */
  /* 0.9.0 (cheaper painting): about how many, from this world's own paid paintings once there are enough (store.mjs `estimate`) */
  /* 0.14.0 (MG-8): on the panel's card, which stays while it builds, instead of two notices over it */
  const cost = e => `about ${e.pictures} paintings, about $${e.dollars.toFixed(2)} (at most ${e.most}, $${e.mostDollars.toFixed(2)}), pictures already in the store free, about ${Math.ceil(e.pictures * 0.75)} minutes${e.pictures > 30 ? "; more than the bridge's 30 an hour, so it waits for the limit and goes on by itself" : ""}`;
  const run = !paint ? "" : practice ? "practice run, nothing is paid" : draft ? `a draft on the PC's painter (${draftWords(draftSeenNow())}), $0.00, never repainted`
    : cost(estimate(paintCount(place), game.settings.get(ID, "paintStats"), size));
  /* the panel shows the build until the paint ask takes over (progress.mjs) */
  if (paint && !practice && !draft && paintCount(place) > 15) ui.notifications.info(`This place needs ${cost(estimate(paintCount(place), game.settings.get(ID, "paintStats"), size))}.`, { permanent: true });   /* a big one: said till it is read, as before */
  const end = local(what, `Building the 3D model and its photograph, then uploading it${run ? ` (painting: ${run})` : ""}`);
  let r; try { r = await buildPlace(place, { paint, size, fresh, practice, draft }); end(); } catch (e) { end(e); throw e; }
  if (r.paintError) ui.notifications.warn(`"${r.name}" is built, but its painting couldn't be asked: ${r.paintError} The scene shows its photographs; nothing was painted.`, { permanent: true });   /* 0.11.1 (bug check 8) */
  ui.notifications.info(`Built "${r.name}": ${r.floors.length > 1 ? `${r.floors.length} floors, ${r.regions} ${r.regions === 1 ? "flight" : "flights"} of stairs, ` : ""}${r.walls} walls (${r.furniture?.walls ?? 0} of them round furniture), ${r.lights} lights${r.furniture?.slowSquares ? `, ${r.furniture.slowSquares} squares of slow ground` : ""}.${inAFight(place)}${paint && !r.paintError ? " The painting is on its way: the panel at the top shows each step until it is done." : ""}${r.notesFailed ? " Its GM notes couldn't be written: build it again for its history." : ""}`);
}

/* 0.17.0: the fight read's own line for the Build notice; a fault in it never spoils a build that is done */
function inAFight(place) { try { const s = place.open ? campFightLine(place) : fightLine(fightRead(place)); return s ? ` ${s}` : ""; } catch (e) { console.warn(`${ID} | the fight read`, e); return ""; } }
/** The model a scene was built from, or null. */
const modelAt = id => game.scenes.get(id)?.getFlag(ID, FLAG)?.model ?? null;

Hooks.on("updateScene", (scene, changed) => {
  /* the panel first: a fault in either must not stop the other */
  if (changed?.flags?.[ID]?.paint) { try { track(scene, { seen: true }); } catch (e) { console.warn(`${ID} | progress panel`, e); } }
  noticePaint(scene, changed);
});
/* 0.11.1 (u-47): a token moved by a script (a module's or a macro's teleport) fails with "testPoint" on a region nobody has looked at on this
   page: Foundry tests its private polygon tree, which only the public getter makes. Every user's page looks at each region once */
Hooks.on("canvasReady", () => {
  const s = canvas.scene; if (!s?.getFlag(ID, FLAG)?.model) return;
  for (const r of s.regions.contents) { try { void r.polygonTree; } catch (e) { console.warn(`${ID} | region ${r.name}`, e); } }
});
Hooks.on("deleteScene", scene => { forget(scene.id); });
/* 0.11.1 (bug check 10): a copied scene doesn't go on painting (and paying) beside the one it was copied from */
Hooks.on("preCreateScene", doc => { dropRunning(doc); });

Hooks.once("ready", () => {
  /* the active GM's page marks asks nobody answered as failed, so the GM hears of it */
  if (game.user.isGM) setInterval(() => { expireAsks().catch(e => console.warn(`${ID} | expiring asks`, e)); }, 60000);
  /* a painting that came back while this GM's page was away is checked now */
  /* work still running when this page loads shows on the panel */
  try { trackAll(); } catch (e) { console.warn(`${ID} | progress panel`, e); }
  if (game.user.isGM) checkLeftovers().catch(e => console.warn(`${ID} | checking leftovers`, e));
  askUnfinished().catch(e => { ui.notifications.error(e.message); });
  clearStaleAsk().catch(e => console.warn(`${ID} | an old describe ask`, e));
  game.modules.get(ID).api = {
    version: game.modules.get(ID).version,
    testPlace: testSmithy, problems, paintPrompt,
    /* 0.3.0: a building from a brief ({ kind, size, means, condition, seed }); `build(api.fromBrief(b))` builds it */
    fromBrief: placeFromBrief, shellFromBrief, footprintOf, briefProblems, kinds: { buildings: KINDS, sizes: SIZES, means: MEANS, conditions: CONDITIONS },
    /* "describe it": the GM's words read by the bridge's API worker into the form's choices (bridge 0.9.0) */
    describe: { ask: describe, pending: describePending, answer: describeAnswer, system: describeSystem, read: readAnswer },
    furnish, furnishProblems, shells: { smithy: () => smithyShell(testSmithy()), house: houseShell, shop: shopShell }, buildings: Object.fromEntries(Object.entries(BUILDINGS).map(([k, b]) => [k, b.make])),
    build: (place = testSmithy(), opts = {}) => buildPlace(place, opts),   /* opts: paint, size, fresh, practice, draft (0.9.1), batch, way, model */
    paint: {
      /* 0.4.0: `floor` names any floor ("cellar", "ground", "upper", "top"); `next` sends the next floor waiting in a build's queue */
      next: s => paintNext(typeof s === "string" ? game.scenes.get(s) : s, { force: true }),
      request: (sceneOrId, floor = "ground", opts = {}) => { const s = typeof sceneOrId === "string" ? game.scenes.get(sceneOrId) : sceneOrId; return requestPaint(s, floor, { size: game.settings.get(ID, "paintSize"), way: fixWay(), model: worldModel(), ...opts }); },
      pending, answer, expireAsks, lookAnswer, look: (s, floor = null, opts = {}) => requestLook(typeof s === "string" ? game.scenes.get(s) : s, floor, opts), judgeLook, showPhoto: (s, floor = null) => showPhoto(typeof s === "string" ? game.scenes.get(s) : s, floor),
      check: s => afterPaint(typeof s === "string" ? game.scenes.get(s) : s), grantMore, grant: liveGrant, judgePixels, bareSquares,
      state: id => game.scenes.get(id)?.getFlag(ID, "paint") ?? null,
      /* 0.4.1: one flight's close-ups painted again by hand (stairs.mjs); `place` lays a sheet that came back while away */
      stairs: (s, flight, opts = {}) => requestStairs(typeof s === "string" ? game.scenes.get(s) : s, flight, { size: game.settings.get(ID, "paintSize"), way: fixWay(), model: worldModel(), ...opts }),
      /* 0.9.0 (cheaper painting, slice C): how a fix is held to its area (the world's `paintFix`): get(), set("plain" | "contain" | "mask") */
      fix: { get: fixWay, set: async w => { await game.settings.set(ID, "paintFix", checkWay(w)); return w; } },
      placeStairs: s => afterStairs(typeof s === "string" ? game.scenes.get(s) : s),
      /* 0.9.0 (cheaper painting), for the live tests: the key of a scene's current ask, a stored painting, the world's paid counts, a scene's tally */
      /* (0.9.1: `get(key, "draft")` reads a draft's sidecar; a draft ask's key carries its round) */
      store: { key: s => { const p = (typeof s === "string" ? game.scenes.get(s) : s)?.getFlag(ID, "paint"); return p ? askKey(p, { sample: p.sample ?? 1, practice: !!p.practice }) : Promise.resolve(null); },
        get: storeGet, kind: storeKind, stats: () => game.settings.get(ID, "paintStats"), tally: s => (typeof s === "string" ? game.scenes.get(s) : s)?.getFlag(ID, FLAG)?.tally ?? null },
      /* 0.9.1 (the draft painter): the bridge says how the PC's painter stands (`seen({ state, round, at })`, kept only when it changed);
         `get()` reads it. `request`, `stairs`, `api.build` and `api.roof.sheet` take `draft: true` beside `practice` */
      draft: { seen: draftSeenSet, get: draftSeenNow }
    },
    /* 0.9.0 (cheaper painting): the painter benchmark (bench.mjs): fixed cases painted n times each, the checks' verdicts per sample */
    bench: { cases: CASE_IDS, setup: benchSetup, run: benchRun, fixes: benchFixes, status: benchStatus, sheet: benchSheet, score: (labels, run = null) => scoreRun(labels, run), summary: (run = null) => benchSummary(run), lines: benchLines },
    /* castles part 3, run 2: castle roofs from one painted roof sheet (roofsheet.mjs): one sheet asked on its own, and a castle's roofs laid
       from a given sheet picture */
    roof: { sheet: roofSheetAlone, mock: roofMock, of: sheetFor },
    place: id => game.scenes.get(id)?.getFlag(ID, FLAG) ?? null,
    /* 0.6.0: what a built place's furniture does in a fight, floor by floor (fight.mjs): which pieces block, which slow, the cover each gives */
    /* 0.17.0: and room by room, what the place allows (fightread.mjs): `read` as data, `words` as sentences, `basis` which of it is a rule */
    fight: { of: fightOf, read: id => { const m = modelAt(id); return m ? fightRead(m) : null; }, words: id => { const m = game.user.isGM ? modelAt(id) : null; return m ? fightWords(m) : null; }, basis: BASIS },
    /* 0.5.0: the darkness and lights by the game clock (lighting.mjs); `sync` one scene or, with none, every built place */
    clock: { now: calendarNow, moment: momentFor, lightNow, sync: s => s ? syncClock(typeof s === "string" ? game.scenes.get(s) : s) : syncAll() }
  };
  /* a page that loads as the active GM brings every place up to the clock (the time may have moved while no GM was on) */
  syncAll().catch(e => console.warn(`${ID} | clock`, e));
});
