/* Angel's Map Generator: settings, hooks, the left-bar buttons and the API. */
import { fightOf, fightSummary } from "./fight.mjs";
import { ID, FLAG } from "./ids.mjs";
import { testSmithy, problems, paintPrompt, PROMPT_MAX, forPainter } from "./place.mjs";
import { framesOf, framed, paintCount } from "./frame.mjs";
import { furnish, furnishProblems, smithyShell, houseShell, shopShell } from "./furnish.mjs";
import { buildPlace, requestPaint, askUnfinished } from "./writer.mjs";
import { placeFromBrief, shellFromBrief, footprintOf, briefProblems, normalBrief, BUILDINGS as KINDS, SIZES, MEANS, CONDITIONS } from "./brief.mjs";
import { ENTRANCES } from "./crypt.mjs";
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
import { registerDescribe, describe, describeSystem, readAnswer, pending as describePending, answer as describeAnswer, clearStaleAsk, GATES, TEXT_MAX } from "./describe.mjs";
import { SETTLEMENTS, noticesOf } from "./surroundings.mjs";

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
    mapgenBuild: { name: "mapgenBuild", title: "Angel's Map Generator: build a building", icon: "fa-solid fa-house-chimney", button: true, order: 20,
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
let lastBrief = { kind: "house", size: "medium", means: "humble", condition: "kept", entrance: "house", seed: 1, upper: 0, cellar: false, paint: true, stand: "none", power: "water", faith: "", settlement: "", road: false };
/** The world's faiths for a temple (0.8.0), each { id, name, look }. */
const faiths = () => (game.settings.get(ID, "faiths") ?? []).filter(f => f && f.id && f.name).map(f => ({ id: String(f.id), name: String(f.name), look: String(f.look ?? "") }));   /* strings, as the form gives back (review 0.8.0 R2-13) */
/* 0.7.0: the conditions in two groups, a building's and a crypt's (abandoned fits both) */
const conditionOptions = at => [["building", "For a building"], ["crypt", "For a crypt"]].map(([k, l]) => `<optgroup label="${l}">${opt(Object.fromEntries(Object.entries(CONDITIONS).filter(([, v]) => v.for === k || (v.for === "both" && k === "building"))), at)}</optgroup>`).join("");
const opt = (table, at, lab = v => v.label ?? v) => Object.entries(table).map(([k, v]) => `<option value="${k}"${k === at ? " selected" : ""}>${lab(v)}</option>`).join("");
/** 0.9.1 (the draft painter): the dialog's line when Draft is picked and the PC's painter isn't ready: the build still starts. */
const draftNote = s => `The PC's painter is ${draftWords(s)}: the build still starts; each picture waits for it${s?.state === "away" || !s?.state ? ", and shows its unpainted photograph if it doesn't come" : ""}.`;
/* the dialog's draft line follows the Painter choice */
function wireDraft(el, seen) {
  const sel = el?.querySelector("select[name=painter]"), note = el?.querySelector("[data-amg-draftnote]"), free = el?.querySelector("[data-amg-draftfree]");
  if (!sel || !note || sel.dataset.wiredDraft) return;
  sel.dataset.wiredDraft = "1";
  /* independent review (L2): the paint tick's cents are the paid painter's; a draft says it is free */
  sel.addEventListener("change", () => { note.style.display = sel.value === "draft" && seen?.state !== "ready" ? "" : "none"; if (free) free.style.display = sel.value === "draft" ? "" : "none"; });
}
/** 0.11.1 (live test): the form scrolls inside its window, so Build is always in reach: on a page about 1,000 pixels high the window was cut
    off above it, and Foundry's dialog doesn't scroll. */
const inReach = el => { const c = el?.querySelector(".dialog-content"); if (c) Object.assign(c.style, { maxHeight: "calc(100vh - 230px)", overflowY: "auto" }); };
async function buildDialog() {
  const seen = draftSeenNow();   /* 0.9.1: how the PC's painter stands, as the bridge last said */
  const ss = surveySheet(), size = game.settings.get(ID, "paintSize"), mode = ["practice", "draft"].includes(game.settings.get(ID, "paintMode")) ? game.settings.get(ID, "paintMode") : "paid", cents = size === "2K" ? 5 : 3.4, L = lastBrief, row = "display:flex;gap:.5em;align-items:center;margin:.3em 0";
  const data = await foundry.applications.api.DialogV2.input({
    window: { title: "Angel's Map Generator" }, position: { width: 520 },
    content: `<p>Build a building as a new scene in the "Angel's Map Generator" folder: the rooms, doors and windows, the furniture, the 3D photograph, walls and lights.</p>
      <label style="display:block;margin:.3em 0">Describe it in your own words (optional)
        <textarea name="words" rows="3" maxlength="${TEXT_MAX}" style="width:100%" placeholder="For example: a run-down little blacksmith's forge with a room out back">${foundry.utils.escapeHTML(L.words ?? "")}</textarea></label>
      <div style="${row}"><button type="button" data-amg-describe style="flex:0 0 auto;width:auto">Fill the form from my words</button> <span style="opacity:.7">(Claude reads them through the bridge, about a cent; check the form after)</span></div>
      <p data-amg-said style="margin:.3em 0;display:none"></p>
      <label style="${row}">Building <select name="kind">${opt(KINDS, L.kind)}<optgroup label="The fixed test buildings (0.2.0)">${Object.entries(BUILDINGS).map(([k, b]) => `<option value="fixed:${k}"${`fixed:${k}` === L.kind ? " selected" : ""}>${b.label}</option>`).join("")}</optgroup></select></label>
      <label style="${row}">Size <select name="size">${opt(SIZES, L.size)}</select></label>
      <label style="${row}">The owner's means <select name="means">${opt(MEANS, L.means)}</select></label>
      <label style="${row}">Condition <select name="condition">${conditionOptions(L.condition)}</select> <span style="opacity:.7">(abandoned fits a crypt too)</span></label>
      <label style="${row}">Its settlement <select name="settlement">${opt({ "": "Wherever such a building is usual", ...SETTLEMENTS }, L.settlement ?? "")}</select></label>
      <label style="${row}"><input type="checkbox" name="road"${L.road ? " checked" : ""}> On a busy through road</label>
      <p data-amg-fits style="margin:.3em 0;display:none"></p>
      <label style="${row}">A crypt's way in <select name="entrance">${opt(ENTRANCES, L.entrance ?? "house")}</select></label>
      <label style="${row}">A mill's power <select name="power">${opt({ water: "A water wheel in a millrace", wind: "Wind (sails above the roof)" }, L.power ?? "water")}</select></label>
      <label style="${row}">A temple's or a castle chapel's faith <select name="faith"><option value="">None named</option>${faiths().map(f => `<option value="${foundry.utils.escapeHTML(f.id)}"${f.id === L.faith ? " selected" : ""}>${foundry.utils.escapeHTML(f.name)}</option>`).join("")}</select>${faiths().length ? "" : ` <span style="opacity:.7">(no faiths loaded yet)</span>`}</label>
      <label style="${row}">A castle's gate <select name="gate">${opt(GATES, L.gate ?? "shut")}</select></label>
      <label style="${row}"><input type="checkbox" name="onepicture"${L.onepicture ? " checked" : ""}> A small fort: paint each floor as one picture (else building by building)</label>
      <label style="${row}">Upper floors <select name="upper">${opt({ 0: "None", 1: "One upper floor", 2: "Two upper floors" }, String(L.upper ?? 0))}</select>
        <input type="checkbox" name="cellar"${L.cellar ? " checked" : ""}> A cellar</label>
      ${ss ? `<label style="${row}">Where it stands <select name="stand">${opt(STANDS, L.stand ?? "none")}</select></label>
      <p style="opacity:.7;margin:.3em 0">On a spot, the yard takes the land's ground, trees, plants and season from the overland sheet, and the clock its latitude. With "a spot I click", press Build and then click the spot.</p>` : ""}
      <label style="${row}">Layout number <input type="number" name="seed" value="${L.seed}" min="1" step="1" style="width:5em"> <span style="opacity:.7">(the same choices and number always give the same building; another number gives another sensible layout)</span></label>
      <label style="${row}"><input type="checkbox" name="paint"${L.paint ? " checked" : ""}> Paint it in the finished style (about ${cents} cents a floor, through the bridge, ${size}; each floor in turn; the painting is checked against the model, and painted once more if something was added)</label>
      <label style="${row}">Painter <select name="painter">${opt({ paid: "Paid", practice: "Practice (no cost)", draft: "Draft (free, the PC's painter)" }, mode)}</select> <span style="opacity:.7">(practice: the photograph stands in for each painting)</span></label>
      <p data-amg-draftfree style="margin:.3em 0;${mode === "draft" ? "" : "display:none"}">Draft: free (nothing is paid; the cents above are the paid painter's).</p>
      <p style="opacity:.7;margin:.3em 0">PC painter: ${foundry.utils.escapeHTML(draftWords(seen))}. A draft is for test runs only: painted free, never repainted, never a final.</p>
      <p data-amg-draftnote style="margin:.3em 0;${mode === "draft" && seen.state !== "ready" ? "" : "display:none"}">${foundry.utils.escapeHTML(draftNote(seen))}</p>
      <label style="${row}"><input type="checkbox" name="fresh"> Paint fresh (don't reuse stored paintings)</label>
      <p style="opacity:.7;margin:.3em 0">Size, means, condition and floors don't change the fixed test buildings. A ruin has no upper floors (they fell in); a crypt has none and no cellar. An inn and a manor have at least one upper floor, a mill at least one, a guard tower always two (its top an open roof); a temple, tower and mill have no cellar. A castle and a keep have their own floors, whatever is picked here. A large keep is built as the small tower house for now. A small smithy has hardly ever room for two upper floors.</p>`,
    ok: { label: "Build" }, rejectClose: false, render: (event, dialog) => { inReach(dialog.element); wireDescribe(dialog.element); wireFits(dialog.element); wireDraft(dialog.element, seen); } });
  if (!data) return;
  /* 0.9.0 (cheaper painting): the painter picked here is the world's setting from now on; "fresh" is never remembered (a paid surprise otherwise) */
  /* 0.9.1 (the draft painter): draft is the third choice */
  const painter = ["practice", "draft"].includes(data.painter) ? data.painter : "paid", practice = painter === "practice", draft = painter === "draft", fresh = !!data.fresh;
  if (painter !== mode) await game.settings.set(ID, "paintMode", painter);
  const seed = Math.max(1, Math.round(Number(data.seed) || 1));
  const upper = Math.max(0, Math.min(2, Math.round(Number(data.upper) || 0))), cellar = !!data.cellar;
  lastBrief = { kind: data.kind, size: data.size, means: data.means, condition: data.condition, entrance: data.entrance, seed, upper, cellar, paint: !!data.paint, onepicture: !!data.onepicture, words: String(data.words ?? ""), stand: ss && STANDS[data.stand] ? data.stand : (lastBrief.stand ?? "none"), power: data.power === "wind" ? "wind" : "water", faith: String(data.faith ?? ""), gate: ["open", "barred"].includes(data.gate) ? data.gate : "shut", settlement: Object.hasOwn(SETTLEMENTS, data.settlement) ? data.settlement : "", road: !!data.road };
  const faith = faiths().find(f => f.id === data.faith);
  let place, what;
  if (String(data.kind).startsWith("fixed:")) { const b = BUILDINGS[data.kind.slice(6)] ?? BUILDINGS.smithy; place = b.make(seed); what = b.label.replace(/ \(.*\)$/, "");
    if (data.stand && data.stand !== "none") ui.notifications.info("The fixed test buildings stand nowhere in particular: the spot is only for a building from a brief."); }   /* review 0.5.2 #6 */
  else {
    const brief = normalBrief({ kind: data.kind, size: data.size, means: data.means, condition: data.condition, entrance: data.entrance, seed, upper, cellar, power: data.power, frames: !data.onepicture, gate: data.gate, settlement: data.settlement, road: !!data.road,   /* castles part 2 (slice C): the gate open, shut or barred */   /* Fable review 21: a castle is painted building by building unless the tick asks one picture a floor */
     
      ...(faith ? { faith: faith.id, faithName: faith.name, faithLook: faith.look } : {}) });
    /* 0.7.0: say when the brief changed a choice that didn't fit (a crypt's state on a house, a ruin's upper floors) */
    if (brief.condition !== data.condition) ui.notifications.info(`"${CONDITIONS[data.condition]?.label}" doesn't fit a ${KINDS[brief.kind].label.toLowerCase()}: built as "${CONDITIONS[brief.condition].label}".`);
    /* 0.11.1 (bug check 4, places 12): a castle's and a keep's levels are their own (four or five): counted as upper floors they were told wrong.
       (5): and a large keep is the small one for now */
    const K = KINDS[brief.kind], ownFloors = !CONDITIONS[brief.condition].ruin && (K.castle || K.keep);
    if (K.keep && brief.size === "large") ui.notifications.info("There is no large keep yet: it is built as the small tower house for now. Medium is the bigger one, the great tower.");
    /* (places 12: another layout number never helps here; a grand one fits now and then) */
    if (brief.kind === "smithy" && brief.size === "small" && brief.upper === 2 && brief.means !== "grand") throw new Error("A small smithy has no room for two upper floors: pick one upper floor, or a bigger size.");
    if (ownFloors) { if (upper || cellar) ui.notifications.info(`A ${K.castle ? "castle" : "keep"} has its own floors: the Upper floors and Cellar choices don't change it.`); }
    else if (brief.upper !== upper || brief.cellar !== cellar) ui.notifications.info(KINDS[brief.kind].crypt ? "A crypt has no upper floors or cellar: built without them."
      : CONDITIONS[brief.condition].ruin ? `A ruin's upper floors fell in: built without them${cellar && !brief.cellar ? ", and with no cellar" : ""}.`
      : `${/^[aeiou]/i.test(KINDS[brief.kind].label) ? "An" : "A"} ${KINDS[brief.kind].label.replace(/ \(.*\)$/, "").toLowerCase()} is built with ${["no upper floor", "one upper floor", "two upper floors"][brief.upper]}${brief.cellar ? " and a cellar" : cellar ? " and no cellar" : ""}.`);
    if (data.onepicture && brief.kind === "castle" && brief.frames) ui.notifications.info("A medium or large castle is painted building by building: its whole ground is too much for one picture.");   /* castles part 2 (slice B) */
    if (data.faith && !faith) ui.notifications.warn("That faith is no longer in the world's list: built with none named.");
    /* 0.5.2: where it stands. The shell's size is known before the yard, so the land is read at the place's own size, centred on the spot */
    const spot = ss && data.stand && data.stand !== "none" ? await pickSpot(data.stand) : null;
    if (ss && data.stand === "click" && !spot) return ui.notifications.info("No spot picked: nothing built.");
    let land = null;
    if (spot) { const shell = footprintOf(brief); land = await landAt(spot, shell.cols, shell.rows, calendarNow().yearFrac);
      const lp = landProblems(land, shell); if (lp.stop) throw new Error(lp.stop); for (const w of lp.warn) ui.notifications.warn(w); }
    place = placeFromBrief(brief, { land }); what = place.name;
    if (place.spot) ui.notifications.info(standWords(place));
    const bad = briefProblems(place); if (bad.length) throw new Error(`That layout breaks the brief's rules: ${bad.join(" ")} Try another layout number.`);
  }
  /* the bridge cuts a prompt at 8,000 characters: say so rather than let a list be cut unseen (review, 2026-12-08) */
  /* 0.8.0: a site is painted a building at a time, so each frame's own prompt is what the bridge gets */
  const prompts = f => place.site && framesOf(place, f).length ? framesOf(place, f).map(R => { const v = framed(place, f, R); return paintPrompt(v.place, forPainter(v.floor)); }) : [paintPrompt(place, f)];
  if (data.paint && place.floors.some(f => prompts(f).some(t => t.length > PROMPT_MAX))) ui.notifications.warn("This building's piece list is longer than the bridge takes: the painter will not hear the end of it.");
  const left = place.furnished ? [...place.furnished.missed, ...place.furnished.skipped] : [];
  if (left.length) ui.notifications.warn(`Left out of the layout: ${left.join("; ")}.`);
  /* a square painted at 1K gets about 50 pixels up to 22 squares across (design, "The photograph"): say so for a wide building */
  if (data.paint && size === "1K" && !place.site && Math.max(place.cols, place.rows) > 22) ui.notifications.info(`This building is ${place.cols} squares wide: the "Painting size" setting at 2K paints it sharper (about 5 cents).`);
  /* 0.9.0: how many paintings, about what they cost and how long, before it starts (the castles design) */
  /* 0.9.0 (cheaper painting): about how many, from this world's own paid paintings once there are enough (store.mjs `estimate`) */
  if (data.paint && practice) ui.notifications.info("Practice run: no paintings are paid for.");
  else if (data.paint && draft) ui.notifications.info(`Draft run: painted on the PC's painter (${draftWords(draftSeenNow())}), at no cost ($0.00); never repainted, for test runs only.`);
  else if (data.paint) { const e = estimate(paintCount(place), game.settings.get(ID, "paintStats"), size);
    ui.notifications.info(`This place needs about ${e.pictures} paintings (about $${e.dollars.toFixed(2)}; at most ${e.most}, about $${e.mostDollars.toFixed(2)}). ${e.measured ? `From the ${e.paid} paintings paid for in this world so far.` : "From earlier builds' averages."} Pictures already in the store are reused and cost nothing. About ${Math.ceil(e.pictures * 0.75)} minutes.${e.pictures > 30 ? " That is more than the bridge's 30 an hour: the build waits for the limit and goes on by itself." : ""}`, { permanent: e.pictures > 15 }); }
  ui.notifications.info(`Building ${what[0].toLowerCase()}${what.slice(1)}...`);
  /* the panel shows the build until the paint ask takes over (progress.mjs) */
  const end = local(what, "Building the 3D model and its photograph, then uploading it");
  let r; try { r = await buildPlace(place, { paint: !!data.paint, size, fresh, practice, draft }); end(); } catch (e) { end(e); throw e; }
  if (r.paintError) ui.notifications.warn(`"${r.name}" is built, but its painting couldn't be asked: ${r.paintError} The scene shows its photographs; nothing was painted.`, { permanent: true });   /* 0.11.1 (bug check 8) */
  ui.notifications.info(`Built "${r.name}": ${r.floors.length > 1 ? `${r.floors.length} floors, ${r.regions} ${r.regions === 1 ? "flight" : "flights"} of stairs, ` : ""}${r.walls} walls (${r.furniture?.walls ?? 0} of them round furniture), ${r.lights} lights${r.furniture?.slowSquares ? `, ${r.furniture.slowSquares} squares of furniture to climb over` : ""}.${data.paint && !r.paintError ? " The painting is on its way: the panel at the top shows each step until it is done." : ""}`);
}

/* the dialog's "Fill the form from my words": the reading fills only the choices it read; what the words asked that the form can't do is said */
/** 0.12.0: the line under "Its settlement": what would be usual there and why, when the picks are unusual. It follows every pick and changes none. */
function wireFits(el) {
  const line = el?.querySelector("[data-amg-fits]"), get = n => el.querySelector(`[name=${n}]`);
  if (!line || line.dataset.wired) return;
  line.dataset.wired = "1";
  const show = () => { const kind = get("kind").value, text = kind.startsWith("fixed:") ? "" : noticesOf(normalBrief({ kind, size: get("size").value, means: get("means").value, condition: get("condition").value, settlement: get("settlement").value, road: get("road").checked })).join(" ");
    line.textContent = text; line.style.display = text ? "" : "none"; };
  for (const n of ["kind", "size", "means", "condition", "settlement", "road"]) get(n).addEventListener("change", show);
  show();
}
function wireDescribe(el) {
  const btn = el?.querySelector("[data-amg-describe]"), said = el?.querySelector("[data-amg-said]");
  if (!btn || !said || btn.dataset.wired) return;   /* a second render must not add a second listener: one press, one paid reading (review 8) */
  btn.dataset.wired = "1";
  const say = (text, bad = false) => { said.textContent = text; said.style.display = text ? "" : "none"; said.style.color = bad ? "var(--color-level-error, #c33)" : ""; };
  btn.addEventListener("click", async () => {
    const words = el.querySelector("textarea[name=words]")?.value ?? "";
    btn.disabled = true; const label = btn.textContent; btn.textContent = "Reading..."; say("");
    try {
      const r = await describe(words);
      if (r.error) return say(r.error, true);
      for (const [f, v] of Object.entries(r.values)) { const sel = el.querySelector(`select[name=${f}]`); if (sel) sel.value = String(v); }
      for (const f of ["cellar", "road"]) { const box = el.querySelector(`input[name=${f}]`); if (box && typeof r.values[f] === "boolean") box.checked = r.values[f]; }
      el.querySelector("select[name=settlement]")?.dispatchEvent(new Event("change", { bubbles: true }));   /* the line about what is usual there follows */
      const v = r.values, own = KINDS[v.kind]?.castle || KINDS[v.kind]?.keep, floorsW = own ? "its own floors" : [v.upper === 1 ? "one upper floor" : v.upper === 2 ? "two upper floors" : v.upper === 0 ? "no upper floor" : "", v.cellar === true ? "a cellar" : v.cellar === false ? "no cellar" : ""].filter(Boolean).join(" and ");
      const parts = [`Filled in: ${[KINDS[v.kind]?.label, SIZES[v.size], MEANS[v.means]?.label, CONDITIONS[v.condition]?.label, v.entrance ? ENTRANCES[v.entrance] : "", v.power ? `${v.power} power` : "", v.gate ? `the gate: ${GATES[v.gate].toLowerCase()}` : "", v.settlement ? SETTLEMENTS[v.settlement].toLowerCase() : "", v.road ? "on a busy through road" : "", floorsW].filter(Boolean).join(", ")}.`];
      if (r.unread.length) parts.push(`Not read, so left as it was: ${r.unread.join(", ")}.`);
      if (r.notes) parts.push(r.notes);
      say(parts.join(" "));
    } finally { btn.disabled = false; btn.textContent = label; }
  });
}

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
    fight: { of: fightOf, read: id => { const m = game.scenes.get(id)?.getFlag(ID, FLAG)?.model; return m ? Object.fromEntries(m.floors.map(f => [f.id, fightSummary(f, { cols: m.cols, rows: m.rows })])) : null; } },
    /* 0.5.0: the darkness and lights by the game clock (lighting.mjs); `sync` one scene or, with none, every built place */
    clock: { now: calendarNow, moment: momentFor, lightNow, sync: s => s ? syncClock(typeof s === "string" ? game.scenes.get(s) : s) : syncAll() }
  };
  /* a page that loads as the active GM brings every place up to the clock (the time may have moved while no GM was on) */
  syncAll().catch(e => console.warn(`${ID} | clock`, e));
});
