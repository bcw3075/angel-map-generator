/* The Foundry writer: one place model becomes one scene, with its walls, doors, windows and lights, and each floor's
   photograph as its level's background (0.4.0: one native level a floor, joined by Change Level regions on the stairs).
   Runs on a GM's page that can upload files (not the bridge's own page). */
import { countPrompt } from "./check.mjs";
import { ID, FOLDER_NAME, PX, FLAG } from "./ids.mjs";
import { problems, foundryWalls, foundryLights, paintPrompt, fixPrompt, padTo, forPainter, hasCloseUp } from "./place.mjs";
import { photograph, lightSide } from "./render.mjs";
import { syncClock, calendarNow } from "./lighting.mjs";
import { seasonOf } from "./yard.mjs";
import { warmthOf } from "./clock.mjs";
import { furnitureWalls, slowRegion, steepRegion } from "./fight.mjs";
import { postNotes } from "./roadpost.mjs";
import { fightWords } from "./fightread.mjs";
import { framesOf, framed, yardOnly, surroundPrompt, frameAt, askOf, sheetRoofs } from "./frame.mjs";
import { sheetOfPlace, swatchPlace, sheetPrompt } from "./roofsheet.mjs";
import { cullingFloors, levelsSeen } from "./castle.mjs";
import { sendAsk, mayAsk, modeFields, worldModel } from "./store.mjs";
import { rectsOfSpots, imageSize, FLOOR_FEATHER, checkWay, worldWay } from "./mask.mjs";
export { frameAt };

const FP = () => foundry.applications.apps.FilePicker.implementation;

/** The world folder the module keeps its pictures in, made when missing. */
export async function pictureDir() {
  const dir = `worlds/${game.world.id}/${ID}`;
  await FP().createDirectory("data", dir).catch(() => {});   /* already there */
  return dir;
}

async function sceneFolder() {
  return game.folders.find(f => f.type === "Scene" && f.getFlag(ID, "folder")) ??
    await Folder.create({ name: FOLDER_NAME, type: "Scene", flags: { [ID]: { folder: true } } });
}

/** Uploads a picture into the module's world folder; returns its path. */
export async function upload(blob, name) {
  const up = await FP().upload("data", await pictureDir(), new File([blob], name, { type: blob.type }), {}, { notify: false });
  if (!up?.path) throw new Error("Foundry refused the picture upload. Check this user can upload files.");
  return up.path;
}

/** The level a floor's picture, walls and lights are on: the one the build recorded (0.4.0), or the scene's only level for a scene from before.
    0.11.1 (bug check 13): null when the build recorded one and the GM deleted it (its picture went onto the scene's first level before). */
export function levelOf(scene, floorId) {
  const id = scene?.getFlag(ID, FLAG)?.floors?.[floorId]?.level;
  return id ? scene.levels.get(id) ?? null : scene.levels.contents[0];
}
/** 0.11.1 (bug check 13): whether the level a build made for a floor is no longer in the scene. */
export const levelGone = (scene, floorId) => { const id = scene?.getFlag(ID, FLAG)?.floors?.[floorId]?.level; return !!id && !!scene.levels && !scene.levels.get(id); };
/** The floors from the lowest up, as Foundry's levels are made (floors.mjs `floorsUp`). */
const lowestFirst = place => [...place.floors].sort((a, b) => (a.elev ?? 0) - (b.elev ?? 0));

/** The season by the game clock (0.21.1: a camp is laid out by it, its trees bare or in leaf, so it is asked before the layout), or null. */
export function seasonNow(y = 0) { try { const c = calendarNow(); return seasonOf({ yearFrac: c.yearFrac, warmth: warmthOf(c.yearFrac), y }); } catch (e) { console.warn(`${ID} | season`, e); return null; } }

/** 0.21.1: how far out of focus the painter gets open ground, as a share of a square: 5 pixels of 64, tried on a real camp (camp.md). */
const SOFT = 5 / 64;

/** Builds a place as a new scene: one Foundry level for each floor (0.4.0: a cellar, the ground floor, upper floors), its walls and lights on
    that level only, and a Change Level region on every flight of stairs. `paint`: ask the bridge to paint the floors afterwards, one after
    another, the ground floor first. Returns what was made. */
export async function buildPlace(place, { paint = false, size = "1K", view = true, fresh = false, sample = 1, practice = null, draft = null, batch = false, way = null, model = null } = {}) {
  if (!game.user.isGM) throw new Error("Only a GM can build a map.");
  if (way != null) checkWay(way);   /* 0.9.0 (slice C, review C11): before anything is built */
  for (const f of place.floors) { const bad = problems(place, f, { quality: false }); if (bad.length) throw new Error(`The place has problems${place.floors.length > 1 ? ` on the ${f.name ?? f.id}` : ""}: ${bad.join(" ")}`); }
  /* 0.5.1: the yard's season, read from the game clock once, at the build (a change of season is a rebuild; design "The yard") */
  if (place.yard && !place.yard.season) place.yard.season = seasonNow(place.spot?.y ?? 0) ?? undefined;
  const rev = Date.now().toString(36), many = place.floors.length > 1, floors = lowestFirst(place);
  /* the photographs first: if the browser can't draw one, nothing is made */
  const t0 = performance.now(), shots = {};
  for (const f of floors) shots[f.id] = await photograph(place, f, { ppsq: 64, soft: place.open ? SOFT : 0 });
  /* 0.4.1: with painting on, a floor with stairs is also photographed without them for the painter (place.mjs `forPainter`); the map shows the
     photograph with its stairs until the painting comes */
  const bare = {};
  if (paint) for (const f of floors) if (forPainter(f) !== f) bare[f.id] = await photograph(place, forPainter(f), { ppsq: 64 });
  /* 0.7.1 (frame.mjs): a building in a big stretch of open ground is painted in its frame, and the ground round it on its own */
  const frames = {};
  /* review: made with or without Paint ticked, so a floor painted later from the API is framed too */
  /* 0.8.0: a site's floor has a frame for each building on it (frame.mjs `framesOf`), painted one after another, each laid on the last */
  /* castles part 2, slice D (a roof painted once): a roof's frame is photographed once, from the lowest level it shows on, and the same picture
     sent from every level it shows on (frame.mjs `askOf`), so the store answers the second and third asks free */
  const roofShots = new Map();
  for (const f of floors) { const Rs = framesOf(place, f); if (!Rs.length) continue;
    const list = [];
    for (const R of Rs) { const k = askOf(place, f, R); let inner = k ? roofShots.get(k) : null;
      if (!inner) { const fr = framed(place, forPainter(f), R); inner = await photograph(fr.place, fr.floor, { ppsq: 64 }); if (k) roofShots.set(k, inner); }
      list.push({ R, inner }); }
    frames[f.id] = { list, around: await photograph(place, yardOnly(f, place.site ? Rs : Rs[0]), { ppsq: 64 }) }; }
  /* castles part 3, run 2: a castle's roofs are laid from one painted roof sheet: its swatch photographed once (the same bytes in every
     castle of the same sheet, so the store answers it) */
  const sheet = place.floors.some(f => sheetRoofs(place, f).length) ? sheetOfPlace(place) : null;
  const sheetShot = sheet ? await photograph(swatchPlace(sheet), swatchPlace(sheet).floors[0], { ppsq: 64 }) : null;
  const ms = Math.round(performance.now() - t0);
  /* a level a floor, each its height in feet from its floor (Foundry's elevation is in the grid's units); one floor keeps Foundry's default level */
  const ids = Object.fromEntries(floors.map(f => [f.id, foundry.utils.randomID(16)]));
  /* 0.9.0 (the levels sight test, design doc "Levels"): on a castle each level sees every level below it, so the walk sees the ward; what is
     under a roof is hidden from it by the culling floors below */
  const levels = many ? floors.map((f, i) => ({ _id: ids[f.id], name: f.name ?? f.id, elevation: { bottom: f.elev ?? 0, top: (f.elev ?? 0) + (f.height ?? 10) }, sort: i * 1000,
    ...((place.castle || place.keep) && levelsSeen(floors, i).length ? { visibility: { levels: levelsSeen(floors, i).map(g => ids[g.id]) } } : {}) })) : null;   /* (castles part 2: never the cells) */
  const ground = place.floors[0];
  const scene = await Scene.create({ name: place.name, folder: (await sceneFolder()).id, navigation: false,
    width: place.cols * PX, height: place.rows * PX, padding: 0.1,
    grid: { type: CONST.GRID_TYPES.SQUARE, size: PX, distance: 5, units: "ft", alpha: 0.15 }, tokenVision: true, fog: { mode: 2 },
    /* 0.5.0: the darkness follows the game clock by our own sums (lighting.mjs), so PF2e's world-clock sync is off for the scene */
    environment: { globalLight: { enabled: true, darkness: { min: 0, max: 0.5 } } },
    ...(many ? { levels, initialLevel: ids[ground.id] } : {}),
    /* 0.11.1 (bug check 6): `building` until the last picture is on: a page that reloads halfway leaves it, and `askUnfinished` finds it */
    flags: { pf2e: { syncDarkness: "disabled" }, [ID]: { building: { by: game.user.id }, [FLAG]: { schema: place.schema, model: place, rev, light: lightSide(), floors: Object.fromEntries(floors.map(f => [f.id, { photo: null, painted: null, pad: shots[f.id].pad, ...(many ? { level: ids[f.id] } : {}) }])) } } } });
  let made, notes = null;
  try {
    /* each floor's level must be the one asked for, or every floor would land on one level unseen (review 5) */
    if (many) for (const f of floors) if (!scene.levels.get(ids[f.id])) throw new Error(`Foundry didn't make the ${f.name ?? f.id}'s level.`);
    const d = scene.dimensions, totals = { walls: 0, lights: 0, regions: 0 }, photos = {}, maps = {}, slowRegions = [];
    let furnWalls = 0;
    for (const f of floors) {
      const photo = photos[f.id] = await upload(shots[f.id].blob, `${scene.id}-${f.id}-model-${rev}.jpg`), lv = levelOf(scene, f.id);
      /* 0.4.2 (MG-1): the level shows the photograph cropped to the map; the padded one is the painter's */
      maps[f.id] = shots[f.id].map === shots[f.id].blob ? photo : await upload(shots[f.id].map, `${scene.id}-${f.id}-model-map-${rev}.jpg`);
      const at = { px: PX, ox: d.sceneX, oy: d.sceneY, scope: ID, gen: f.id }, on = many ? { levels: [lv.id] } : {};
      /* 0.6.0: furniture in a fight (fight.mjs): tall pieces' rings, low pieces' cover rings and their difficult terrain */
      const walls = [...foundryWalls(f, { ...at, S: CONST }), ...furnitureWalls(f, { ...at, S: CONST })].map(w => ({ ...w, ...on }));
      const slow = slowRegion(f, { ...at, cols: place.cols, rows: place.rows, ...(many ? { levels: [lv.id], elevation: { bottom: f.elev ?? 0, top: (f.elev ?? 0) + (f.height ?? 10), topInclusive: false } } : {}) });
      if (slow) slowRegions.push(slow);
      const steep = steepRegion(f, { ...at, cols: place.cols, rows: place.rows }); if (steep) slowRegions.push(steep);
      const lights = foundryLights(f, at).map(l => ({ ...l, ...on, ...(many ? { elevation: f.elev ?? 0 } : {}) }));
      await scene.createEmbeddedDocuments("Wall", walls);
      if (lights.length) await scene.createEmbeddedDocuments("AmbientLight", lights);
      totals.walls += walls.length; totals.lights += lights.length; furnWalls += walls.filter(w => w.flags?.[ID]?.part === "furniture").length;
    }
    /* each flight: a Change Level region over its squares on both floors it joins. A token stepping onto the stairs is asked which floor to go to */
    const regions = stairRegions(place, ids, { x: d.sceneX, y: d.sceneY, px: PX });
    /* 0.7.0: a crypt is underground: dark at any hour, lit only by its own lights. A region over its whole level holds the darkness at full
       (Foundry's Adjust Darkness Level, override), whatever the game clock does to the scene above. 0.11.1 (bug check 3): so is a floor under
       earth, a cellar or a castle's cells, which stood in full daylight at noon */
    const OVERRIDE = foundry.data?.regionBehaviors?.AdjustDarknessLevelRegionBehaviorType?.MODES?.OVERRIDE ?? 0;
    const dark = floors.filter(f => f.outside === "rock" || f.outside === "earth").map(f => ({ name: `Underground: ${f.name ?? f.id}`, color: "#202030", visibility: 0,
      ...(many ? { levels: [ids[f.id]], elevation: { bottom: f.elev ?? 0, top: (f.elev ?? 0) + (f.height ?? 10), topInclusive: false } } : {}),
      shapes: [{ type: "rectangle", x: d.sceneX, y: d.sceneY, width: place.cols * PX, height: place.rows * PX, rotation: 0, hole: false }],
      behaviors: [{ name: "Always dark", type: "adjustDarknessLevel", system: { mode: OVERRIDE, modifier: 1 } }], flags: { [ID]: { gen: f.id, part: "underground" } } }));
    /* 0.9.0: a castle's culling floors (castle.mjs `cullingFloors`): a token under a building's floor or roof is hidden from a view above it;
       sight isn't blocked (with sight on, the floor under a viewer's own feet blocked every view down, 2026-12-18) */
    const culls = place.castle || place.keep ? cullingFloors(place).map(c => ({ name: `Floor over the ${c.bld} at ${c.elev} ft`, color: "#5a5048", visibility: 0,
      elevation: { bottom: c.elev, top: c.elev + 10 },
      shapes: [{ type: "rectangle", x: d.sceneX + c.x * PX, y: d.sceneY + c.y * PX, width: c.w * PX, height: c.h * PX, rotation: 0, hole: false }],
      behaviors: [{ name: "Hides what is beneath", type: "defineSurface", system: { placement: "bottom", culling: true, sight: false, light: false, sound: false, move: true, occlusion: true, exposure: false } }],
      flags: { [ID]: { gen: c.bld, part: "cull" } } })) : [];
    /* 0.21.1: a watched camp's traps, for the GM's eyes alone */
    const allRegions = [...(many ? regions : []), ...slowRegions, ...dark, ...culls, ...trapRegions(place, { x: d.sceneX, y: d.sceneY, px: PX })];
    if (allRegions.length) await scene.createEmbeddedDocuments("Region", allRegions);
    totals.regions = many ? regions.length : 0; totals.furniture = { walls: furnWalls, slowSquares: slowRegions.reduce((m, r) => m + r.shapes.reduce((k, q) => k + q.width * q.height / (PX * PX), 0), 0) };
    const forPaint = {};
    for (const f of floors) if (bare[f.id]) forPaint[`flags.${ID}.${FLAG}.floors.${f.id}.paintPhoto`] = await upload(bare[f.id].blob, `${scene.id}-${f.id}-model-nostairs-${rev}.jpg`);
    /* 0.21.1: open ground's painter is sent the picture out of focus; made with or without Paint ticked, so a camp painted later has it too */
    for (const f of floors) if (shots[f.id].soft) forPaint[`flags.${ID}.${FLAG}.floors.${f.id}.paintPhoto`] = await upload(shots[f.id].soft, `${scene.id}-${f.id}-model-soft-${rev}.jpg`);
    /* the first frame's R, photo and pad stay where 0.7.1 kept them; `list` holds every frame (one on a lone building) */
    const sent = new Map();   /* (a roof's one photograph, uploaded once: the same bytes whichever level sends it) */
    for (const [id, fr] of Object.entries(frames)) {
      const list = [];
      for (const [i, e] of fr.list.entries()) { const photo = sent.get(e.inner) ?? await upload(e.inner.blob, `${scene.id}-${id}-model-frame${i ? `-${i}` : ""}-${rev}.jpg`); sent.set(e.inner, photo);
        list.push({ R: e.R, photo, pad: e.inner.pad }); }
      forPaint[`flags.${ID}.${FLAG}.floors.${id}.frame`] = { ...list[0], list,
        around: await upload(fr.around.blob, `${scene.id}-${id}-model-around-${rev}.jpg`), aroundPad: fr.around.pad };
    }
    if (sheet) forPaint[`flags.${ID}.${FLAG}.sheets`] = { [sheet.id]: { photo: await upload(sheetShot.blob, `${scene.id}-roofsheet-${sheet.id}-${rev}.jpg`), pad: sheetShot.pad, sheet } };
    await scene.update({ ...Object.fromEntries(floors.flatMap(f => [[`flags.${ID}.${FLAG}.floors.${f.id}.photo`, photos[f.id]], [`flags.${ID}.${FLAG}.floors.${f.id}.mapPhoto`, maps[f.id]]])), ...forPaint });
    /* last of the documents: the pictures, so each client redraws once with everything in place */
    for (const f of floors) { const lv = levelOf(scene, f.id); await lv.update({ background: { ...lv.toObject().background, src: `${maps[f.id]}?v=${rev}` } }); }
    /* 0.5.0: the darkness and the lights for the hour, before anyone sees the scene; a fault here leaves the lights as made */
    const clock = await syncClock(scene).catch(e => { console.warn(`${ID} | clock`, e); return null; });
    totals.clock = clock ? { at: clock.at, dark: clock.dark, lit: clock.lit.length } : null;
    /* 0.21.2: an old road post's own history and its fight read, as the scene's notes: a journal entry no player can open */
    const told = place.post ? await notesFor(place).catch(e => { console.warn(`${ID} | the scene's notes`, e); return null; }) : null;
    if (told) { notes = told; await scene.update({ journal: told.id }); } else if (place.post) totals.notesFailed = true;
    await scene.update({ [`flags.${ID}.building`]: foundry.data.operators.ForcedDeletion.create() });
    made = { ok: true, scene: scene.id, name: scene.name, floors: floors.map(f => f.id), ...totals, photo: photos[ground.id], photos, renderMs: ms };
  } catch (e) { await scene.delete().catch(() => {}); await notes?.delete().catch(() => {}); throw e; }
  /* the scene is whole now: a failure past here leaves it standing. The ground floor is painted first, then the rest in turn (paint.mjs
     `paintNext`, after each floor's check) */
  if (paint) {
    /* 0.9.0 (cheaper painting): the mode is read once, at the build's first ask, and carried by the queue to every later ask (store.mjs `modeOf`) */
    /* 0.9.0 (cheaper painting, slice C): and how a fix is held to its area (the world's `paintFix`), read here once for the whole build */
    const mode = { fresh: !!fresh, sample: +sample || 1, practice: practice ?? game.settings.get(ID, "paintMode") === "practice", batch: !!batch, way: way ?? worldWay(), model: model ?? worldModel() };   /* castles part 3, run 2: the painter's model, read once (store.mjs `worldModel`) */
    /* 0.9.1 (the draft painter): a draft build, read once too (practice wins; a build told practice: false and nothing of draft is paid) */
    if (!mode.practice && (draft ?? (practice == null && game.settings.get(ID, "paintMode") === "draft"))) Object.assign(mode, { draft: true, batch: false, way: "plain", model: null });
    const order = [ground.id, ...floors.map(f => f.id).filter(id => id !== ground.id)];
    /* the queue names this build (`rev`) and only an ask made for it moves it on, so a left-over queue never sends paid paintings on a
       later hand-made ask (review 3) */
    /* 0.4.1: then each flight's close-ups, so the stairs line up and match on both floors (stairs.mjs) */
    /* 0.11.1: the queue is written in one with the first ask, so a page closed here leaves no queue without an ask to move it. (Bug check 8) An ask
       that can't be made is told in the answer (`paint` "failed", `paintError`), not thrown: thrown, the GM heard of no scene, wasn't taken to
       it, and built a second one */
    const also = order.length > 1 ? { [`flags.${ID}.queue`]: { floors: order.slice(1), stairs: (place.stairs ?? []).filter(hasCloseUp).map(s => s.id), size,   /* (castles part 2: a spiral stair has no close-up) */ by: game.user.id, rev, ...modeFields(mode) } } : null;
    try { await requestPaint(scene, ground.id, { size, queue: order.length > 1 ? rev : null, ...mode, link: { also } }); }
    catch (e) {
      console.warn(`${ID} | the painting couldn't be asked`, e); made.paintError = e.message;
      await scene.update({ [`flags.${ID}.queue`]: foundry.data.operators.ForcedDeletion.create() }).catch(() => {});
    }
  }
  made.paint = made.paintError ? "failed" : paint ? "asked" : "no";
  if (view) await scene.view().catch(e => { console.warn(`${ID} | couldn't view the new scene`, e); });
  return made;
}

/** The GM's notes of a place with a history (0.21.2), linked as its scene's notes: what happened to it, then how it fights. Nobody but a GM may open it. */
async function notesFor(place) {
  const esc = foundry.utils.escapeHTML, block = (name, lines) => ({ name, type: "text", text: { format: 1, content: lines.map(l => `<p>${esc(l)}</p>`).join("") } });
  return JournalEntry.create({ name: `${place.name} (GM notes)`, ownership: { default: 0 }, flags: { [ID]: { notes: true } },
    pages: [block(place.ruin ? "What happened here" : "The place", postNotes(place)), ...fightWords(place).map(f => block(`In a fight: ${f.name}`, f.lines))] });
}

/** 0.11.1 (bug check 6): the scenes this user's page was still making when it went away (`building`): each is asked about, deleted only on the
    GM's yes. "Keep it" takes the mark off, so it is asked once; a question closed unanswered comes again with the next load. */
export async function askUnfinished() {
  if (!game.user.isGM) return;
  const half = s => s?.getFlag(ID, "building")?.by === game.user.id;
  for (const { id } of game.scenes.filter(half)) {
    const s = game.scenes.get(id); if (!half(s)) continue;
    const yes = await foundry.applications.api.DialogV2.confirm({ window: { title: "Map Generator: a half-made scene" },
      content: `<p>The page was closed or reloaded while <b>${foundry.utils.escapeHTML(s.name)}</b> was being built, so that scene is only half made: walls, stairs, lights or pictures may be missing.</p><p>Delete it, and build it again? (If another page of yours is still building it, close this question.)</p>`,
      yes: { label: "Delete the half-made scene", default: false }, no: { label: "Keep it", default: true }, rejectClose: false });
    /* looked at again after the answer: another page may have finished or deleted it meanwhile */
    const now = game.scenes.get(id); if (yes == null || !half(now)) continue;
    if (yes) { await now.delete(); ui.notifications.info(`Deleted the half-made scene "${s.name}".`); }
    else await now.update({ [`flags.${ID}.building`]: foundry.data.operators.ForcedDeletion.create() });
  }
}

/** 0.21.1: a camp's traps as regions only a GM's page draws (Foundry's region visibility 1, "gamemaster"): each its squares, its name and what it does.
    (Like every hidden thing in Foundry, a page's own console could still read them.)
    They do nothing by themselves: what a trap rolls is the GM's, or a hazard placed on it. Pure. */
export const trapRegions = (place, at) => (place.traps ?? []).map(t => ({ name: `Trap: ${t.label} (${t.does})`, color: "#b3261e", visibility: 1,
  shapes: [{ type: "rectangle", x: at.x + t.x * at.px, y: at.y + t.y * at.px, width: t.w * at.px, height: t.h * at.px, rotation: 0, hole: false }], behaviors: [], flags: { [ID]: { gen: place.floors[0].id, part: "trap", trap: t.id, kind: t.kind } } }));

/** The Change Level regions of a place's stairs (0.4.0; pure, so the unit tests read what the writer makes): a region over each straight
    flight on the two levels it joins. Castles part 3 (ledger L27-1, live test build 11: a spiral on a middle level stood in two regions
    at once, the storey below's and the storey above's, and stepping on it opened two questions stacked on each other): a spiral stair is
    ONE region over its squares on every level it serves, from its lowest level's floor to its highest level's top, so a token on it at
    any level stands in exactly one region and Foundry asks once, offering every level the spiral reaches. `ids` the levels' ids by floor
    id, `at` the scene's offset (`x`, `y`) and pixels a square (`px`). */
export function stairRegions(place, ids, at) {
  const fl = id => place.floors.find(f => f.id === id), name = id => fl(id)?.name ?? id, elev = id => fl(id)?.elev ?? 0, top = id => elev(id) + (fl(id)?.height ?? 10);
  const shape = st => [{ type: "rectangle", x: at.x + st.x * at.px, y: at.y + st.y * at.px, width: st.w * at.px, height: st.h * at.px, rotation: 0, hole: false }];
  const out = [], spirals = new Map();
  for (const st of place.stairs ?? []) {
    if (st.spiral) { const k = `${st.bld ?? ""}|${st.x},${st.y},${st.w},${st.h}`; (spirals.get(k) ?? spirals.set(k, []).get(k)).push(st); continue; }
    out.push({ name: `Stairs: ${name(st.lower)} and ${name(st.upper)}`, color: "#c9a14a", levels: [ids[st.lower], ids[st.upper]],
      elevation: { bottom: elev(st.lower), top: top(st.upper), topInclusive: false }, shapes: shape(st),
      behaviors: [{ name: "Take the stairs", type: "changeLevel", system: {} }], visibility: 0, flags: { [ID]: { gen: st.id } } });
  }
  /* 0.11.0: a trapdoor over a room with no door (a keep's pit prison): one square on both levels, or no token gets in or out */
  for (const f of place.floors) for (const p of f.pieces.filter(q => q.over && fl(q.over.floor))) {
    const lo = p.over.floor, sq = { x: Math.floor(p.x + p.w / 2), y: Math.floor(p.y + p.h / 2), w: 1, h: 1 };
    out.push({ name: `Trapdoor: ${p.over.room} and ${name(f.id)}`, color: "#c9a14a", levels: [ids[lo], ids[f.id]],
      elevation: { bottom: elev(lo), top: top(f.id), topInclusive: false }, shapes: shape(sq),
      behaviors: [{ name: "Climb the ladder", type: "changeLevel", system: {} }], visibility: 0, flags: { [ID]: { gen: p.id } } });
  }
  for (const L of spirals.values()) {
    const served = [...new Set(L.flatMap(s => [s.lower, s.upper]))].sort((a, b) => elev(a) - elev(b)), lo = served[0], hi = served[served.length - 1];
    out.push({ name: `Spiral stair: ${served.map(name).join(", ")}`, color: "#c9a14a", levels: served.map(id => ids[id]),
      elevation: { bottom: elev(lo), top: top(hi), topInclusive: false }, shapes: shape(L[0]),
      behaviors: [{ name: "Take the spiral stair", type: "changeLevel", system: {} }], visibility: 0, flags: { [ID]: { gen: L[0].id, serves: L.map(s => s.id) } } });
  }
  return out;
}

/** 0.9.0 (cheaper painting, the painter benchmark): the words of a floor's or a frame's ask, from the place model alone, so the benchmark
    (bench.mjs `caseAsk`) composes exactly what `requestPaint` sends. `R` the frame (null on a floor painted whole), `Rs` all of the floor's
    frames (a site's ground is painted round every one), `part` "surround" for the ground round them, `pad` the photograph's (padTo when
    none), `stairsFree` whether the painter's photograph is of the floor without its stairs, `fix` and `bare` the repaint's. Returns
    `{ prompt, look }` (`look` null where nothing is looked for: the ground, a roof's frame). Pure. */
export function askWords(model, floorId, { R = null, Rs = null, part = null, pad = null, stairsFree = false, fix = null, bare = [] } = {}) {
  const whole = model?.floors.find(f => f.id === floorId);
  if (!whole) throw new Error("That scene has no photographed floor to paint.");
  if (part === "surround") return { prompt: surroundPrompt(model, yardOnly(whole, model.site ? Rs : R)), look: null };
  const view = R ? framed(model, whole, R) : null, place = view?.place ?? model, floor = view?.floor ?? whole;
  /* 0.4.1: the painter gets the floor without its stairs (they are painted afterwards, close up) when the build made that photograph */
  const shown = R || stairsFree ? forPainter(floor) : floor, pd = pad ?? padTo(place);
  /* fix = { spots, missing }: the repaint edits the first painting at those spots instead of painting the photograph again */
  return { prompt: fix ? fixPrompt(place, shown, { spots: fix.spots, missing: fix.missing ?? [], pad: pd }) : R?.roof ? surroundPrompt(place, shown) : paintPrompt(place, shown, { bare, pad: pd }),
    /* 0.2.0: a bridge from 0.8.0 on also has a vision model compare the painting with the photograph; an older one ignores it. 0.8.3: the
       look is the count (check.mjs `countPrompt`), every piece in every room with its box, judged against the model by `judgeLook` */
    look: R?.roof || model.open ? null : countPrompt(place, shown, pd) };   /* (0.21.1: nor is a camp counted: the count goes room by room) */   /* a roof's frame holds no rooms or pieces to look for */
}

/** Castles part 3, run 2 (api.roof.sheet): the scene a roof sheet is asked on by hand ("Roof sheets", flagged `roofsheets`, in the module's
    scene folder; made when missing), its swatch photographed and on its flag (`sheets.<id>`), any earlier painting of it dropped from the
    flag (the store keeps it). Returns the scene. */
export async function sheetScene(sheet) {
  if (!game.user.isGM) throw new Error("Only a GM can ask for a roof sheet.");
  const sw = swatchPlace(sheet), shot = await photograph(sw, sw.floors[0], { ppsq: 64 });
  const scene = game.scenes.find(x => x.getFlag(ID, "roofsheets")) ?? await Scene.create({ name: "Roof sheets", folder: (await sceneFolder()).id, navigation: false,
    width: sw.cols * PX, height: sw.rows * PX, padding: 0.1, grid: { type: CONST.GRID_TYPES.SQUARE, size: PX, distance: 5, units: "ft", alpha: 0.15 },
    flags: { [ID]: { roofsheets: true, [FLAG]: { schema: sw.schema, model: sw, floors: {}, sheets: {} } } } });
  const photo = await upload(shot.blob, `${scene.id}-roofsheet-${sheet.id}-${Date.now().toString(36)}.jpg`);
  await scene.update({ [`flags.${ID}.${FLAG}.sheets.${sheet.id}`]: foundry.data.operators.ForcedReplacement.create({ photo, pad: shot.pad, sheet }) });
  return scene;
}

/** Castles part 3, run 2: the roof sheet a floor still waits for: the place's sheet id when the floor has roofs laid from it and the
    scene's flag holds its photograph but neither its painting nor a failure; else null. Pure. */
export function sheetWanted(st, model, floor) {
  const sh = sheetOfPlace(model); if (!sh || !floor || !sheetRoofs(model, floor).length) return null;
  const e = st?.sheets?.[sh.id]; return e?.photo && !e.painted && !e.failed ? sh.id : null;
}
/** Castles part 3, run 2: asks for a roof sheet (`id`, roofsheet.mjs) from its swatch's photograph on the scene's flag (`sheets.<id>`):
    one plain ask (no look, no check, no repaint), answered from the store when any castle has painted it. `floor` the level that waits
    for it (asked again once it is in, paint.mjs `afterSheet`); `alone` an ask made by hand (api.roof.sheet), which nothing follows. Never
    fresh in a build; `fresh` only by hand. Returns the ask's seq. */
export async function requestSheet(scene, id, { floor = null, size = "1K", queue = null, sample = 1, practice = null, draft = null, batch = false, way = "plain", model = null, fresh = false, alone = false, link = null } = {}) {
  const st = scene.getFlag(ID, FLAG), e = st?.sheets?.[id];
  if (!e?.photo || !e.sheet) throw new Error(`That scene has no photograph of the roof sheet "${id}".`);
  if (!["1K", "2K"].includes(size)) throw new Error("A painting is 1K or 2K.");
  const seq = Date.now();
  const ask = { floor: floor ?? st?.model?.floors?.[0]?.id ?? "upper", part: "roofsheet", sheet: id, seq, state: "waiting", src: e.photo, prompt: sheetPrompt(e.sheet), aspect: e.pad.aspect, size,
    at: game.time.serverTime, launch: game.world.lastPlayed ?? null, by: game.user.id, ...(queue ? { queue } : {}), ...(alone ? { alone: true } : {}) };
  return sendAsk(scene, ask, { fresh, sample, practice, draft, batch, way, model, link });
}

/** Asks the bridge to paint a floor's photograph. The bridge's worker picks it up within seconds (see paint.mjs). `round` 2 is the one repaint
    after the check, with `first` (the first painting's path and its doubtful squares) and `bare` (spots to name as bare floor).
    0.9.0 (cheaper painting, the painter benchmark): `batch` asks through Google's Batch; `bench` ({ case, run }) marks a benchmark's
    measurement, which may ask one part of a framed floor alone (`only`: "surround" the ground, "frame" frame `fi` with no ground painted). */
/* 0.9.0 (cheaper painting, slice C): `way` ("plain", "contain" or "mask", carried by the chain): a round-2 fix asked another way than plain
   carries `contain` (the rectangles of the sent picture its spots may change, mask.mjs `rectsOfSpots`), and the answer is held to them */
/* 0.9.1 (the draft painter): `draft` paints on the PC's free painter (store.mjs `sendAsk`), a first painting only */
export async function requestPaint(scene, floorId, { size = "1K", round = 1, first = null, bare = [], fix = null, queue = null, fi = 0, fresh = false, sample = 1, practice = null, draft = null, batch = false, bench = null, only = null, way = "plain", model: pick = null, link = null } = {}) {
  /* fix = { src, spots, missing }: see below. `fi` (0.8.0): which of the floor's frames (a site's buildings, frameAt) */
  const st = scene.getFlag(ID, FLAG), model = st?.model, whole = model?.floors.find(f => f.id === floorId), fr = frameAt(st?.floors?.[floorId], fi);
  if (!whole) throw new Error("That scene has no photographed floor to paint.");
  mayAsk(scene, link);   /* 0.11.1 (MG-9): a hand-made ask replaced one still being painted: its paid answer was ignored and the build stopped */
  if (levelGone(scene, floorId)) throw new Error(`the ${whole.name ?? floorId}'s level was deleted from the scene`);
  /* a benchmark's ask is one part of the floor, the frame unless the ground is asked; without `bench`, `only` is ignored */
  const part = bench ? (only ?? (fr ? "frame" : null)) : null;
  if (bench && part === "surround" && !fr) throw new Error("That floor has no ground painted on its own (it has no frames).");
  /* 0.7.1 (frame.mjs): a framed floor is painted in two asks: first the ground round the building (no check), then the building in its
     frame, which is checked and repainted as any building, all in the frame's own squares, and laid on the ground's painting after */
  /* 0.8.0 (Rhea, 2026-12-15, 4:06 PM: "the ground is completely different between the two"): a site's upper floor is laid on the ground
     floor's own finished painting, not a yard painted again; only the buildings are painted on it, each in its frame (a roof where a
     building has no floor this high) */
  /* castles part 2 (Fable review 24, A1-1): a level marked `on` another (a castle's tower tops, on the wall walk's level) is laid on that
     level's finished painting instead of the ground's */
  const groundDone = st?.floors?.[whole.on ?? "ground"]?.painted?.split("?")[0];
  if (!bench && fr && (model.site || fr.R?.up) && whole.outside === "below" && fi === 0 && !fr.surround && groundDone) {   /* 0.8.2: a lone building's upper floor too */
    await scene.update({ [`flags.${ID}.${FLAG}.floors.${floorId}.frame.surround`]: groundDone });
    fr.surround = groundDone;
  }
  /* castles part 3, run 2: a level with roofs laid from the roof sheet asks for the sheet first, once a build (afterwards it is on the
     scene's flag); never fresh (the sheet is shared by every castle: only api.roof.sheet({ fresh }) paints it again) */
  const wantSheet = !bench && !fix && round === 1 && fi === 0 && sheetWanted(st, model, whole);
  if (wantSheet) return requestSheet(scene, wantSheet, { floor: floorId, size, queue, sample, practice, draft, batch, way, model: pick, link });
  if (fr && (bench ? part === "surround" : !fix && round === 1 && fi === 0 && !fr.surround)) {
    const seq = Date.now(), ask = { floor: floorId, part: "surround", seq, state: "waiting", src: fr.around, prompt: askWords(model, floorId, { part: "surround", R: fr.R, Rs: fr.list?.map(e => e.R) }).prompt, aspect: fr.aroundPad.aspect, size,
      at: game.time.serverTime, launch: game.world.lastPlayed ?? null, by: game.user.id, ...(queue ? { queue } : {}) };
    return sendAsk(scene, ask, { fresh, sample, practice, draft, batch, bench, way, model: pick, link });   /* 0.9.0 (cheaper painting): the store, or practice, may answer it at once */
  }
  if (fr && fi > 0 && !fr.surround && !bench) throw new Error("The buildings before this one on that floor aren't painted and joined yet.");   /* review 0.8.0 R-5 */
  const photo = fr ? fr.photo : st?.floors?.[floorId]?.paintPhoto ?? st?.floors?.[floorId]?.photo;
  if (!photo) throw new Error("That scene has no photographed floor to paint.");
  if (!["1K", "2K"].includes(size)) throw new Error("A painting is 1K or 2K.");
  /* `at` on the server's clock (the same on every page), so the bridge's page and the GM's agree on how old an ask is.
     The whole flag is replaced, so nothing of the last ask (its path, its reason) is carried into this one. */
  const seq = Date.now(), at = game.time.serverTime;
  const pad = fr ? fr.pad : st.floors[floorId].pad ?? padTo(model);
  /* fix = { src, spots }: the repaint edits the first painting at those spots instead of painting the photograph again */
  const words = askWords(model, floorId, { R: fr?.R ?? null, pad, stairsFree: !!st?.floors?.[floorId]?.paintPhoto, fix, bare });
  const ask = { floor: floorId, seq, state: "waiting", src: fix?.src ?? photo, ...(model.open && !fix && st?.floors?.[floorId]?.photo ? { sharp: st.floors[floorId].photo } : {}), prompt: words.prompt, aspect: pad.aspect, size, at,
    launch: game.world.lastPlayed ?? null, by: game.user.id, round, ...(fr ? { part: "frame", fi } : {}), ...(queue ? { queue } : {}), ...(first ? { first } : {}), ...(bare.length ? { bare } : {}), ...(fix ? { fix: fix.spots.map(s => s.words), fixAsk: fix } : {}),   /* 0.9.0 (MG-4): the whole edit, so a retry after the hourly limit asks the same */
    ...(words.look ? { look: words.look, lookSrc: photo } : {}) };   /* the look compares with the photograph, also when a repaint edits the first painting (bridge 0.8.1) */
  /* 0.9.0 (slice C): the rectangles in the sent picture's own pixels (the first painting as it came back, padded like the photograph), from
     the fix's spots in the frame's or floor's own squares; the feather a quarter square */
  if (fix && way && way !== "plain") {
    const v = fr ? framed(model, whole, fr.R) : { place: model, floor: whole }, { w, h } = await imageSize(fix.src), rects = rectsOfSpots(v.place, v.floor, fix, pad, w, h);
    /* review C3: a fix whose spots give no rectangle is asked plain (no contain, no mask, no model): containing it would throw the answer away */
    if (rects.length) ask.contain = { rects, feather: Math.max(1, Math.round(FLOOR_FEATHER * w / pad.cols)), w, h };
    else console.info(`${ID} | the ${floorId} floor's fix has no rectangles to hold it to; asked plain`);
  }
  /* 0.9.0 (cheaper painting): written the one way stairs.mjs writes its asks too (store.mjs `sendAsk`): reused from the store, or answered
     with the photograph in practice mode, or left for the bridge */
  return sendAsk(scene, ask, { fresh, sample, practice, draft, batch, bench, way, model: pick, link });
}
