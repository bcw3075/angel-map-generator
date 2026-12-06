/* The Foundry writer: one place model becomes one scene, with its walls, doors, windows and lights, and the floor's
   photograph as the level's background. Runs on a GM's page that can upload files (not the bridge's own page). */
import { lookPrompt } from "./check.mjs";
import { ID, FOLDER_NAME, PX, FLAG } from "./ids.mjs";
import { problems, foundryWalls, foundryLights, paintPrompt, fixPrompt, padTo } from "./place.mjs";
import { photograph } from "./render.mjs";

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

/** Builds a place as a new scene. `paint`: ask the bridge to paint the floor afterwards. Returns what was made. */
export async function buildPlace(place, { paint = false, size = "1K", view = true } = {}) {
  if (!game.user.isGM) throw new Error("Only a GM can build a map.");
  const floor = place.floors[0], bad = problems(place, floor);
  if (bad.length) throw new Error(`The place has problems: ${bad.join(" ")}`);
  const rev = Date.now().toString(36);
  /* the photograph first: if the browser can't draw it, nothing is made */
  const t0 = performance.now(), { blob, pad } = await photograph(place, floor, { ppsq: 64 }), ms = Math.round(performance.now() - t0);
  const scene = await Scene.create({ name: place.name, folder: (await sceneFolder()).id, navigation: false,
    width: place.cols * PX, height: place.rows * PX, padding: 0.1,
    grid: { type: CONST.GRID_TYPES.SQUARE, size: PX, distance: 5, units: "ft", alpha: 0.15 }, tokenVision: true, fog: { mode: 2 },
    environment: { globalLight: { enabled: true, darkness: { min: 0, max: 0.5 } } },
    flags: { [ID]: { [FLAG]: { schema: place.schema, model: place, rev, floors: { [floor.id]: { photo: null, painted: null, pad } } } } } });
  let made;
  try {
    const photo = await upload(blob, `${scene.id}-${floor.id}-model-${rev}.jpg`);
    const d = scene.dimensions, at = { px: PX, ox: d.sceneX, oy: d.sceneY, scope: ID, gen: floor.id };
    const walls = foundryWalls(floor, { ...at, S: CONST }), lights = foundryLights(floor, at);
    await scene.createEmbeddedDocuments("Wall", walls);
    await scene.createEmbeddedDocuments("AmbientLight", lights);
    await scene.update({ [`flags.${ID}.${FLAG}.floors.${floor.id}.photo`]: photo });
    /* last of the documents: the picture, so each client redraws once with everything in place */
    const level = scene.levels.contents[0];
    await level.update({ background: { ...level.toObject().background, src: `${photo}?v=${rev}` } });
    made = { ok: true, scene: scene.id, name: scene.name, walls: walls.length, lights: lights.length, photo, renderMs: ms };
  } catch (e) { await scene.delete().catch(() => {}); throw e; }
  /* the scene is whole now: a failure past here leaves it standing */
  made.paint = paint ? (await requestPaint(scene, floor.id, { size }), "asked") : "no";
  if (view) await scene.view().catch(e => { console.warn(`${ID} | couldn't view the new scene`, e); });
  return made;
}

/** Asks the bridge to paint a floor's photograph. The bridge's worker picks it up within seconds (see paint.mjs). `round` 2 is the one repaint
    after the check, with `first` (the first painting's path and its doubtful squares) and `bare` (spots to name as bare floor). */
export async function requestPaint(scene, floorId, { size = "1K", round = 1, first = null, bare = [], fix = null } = {}) {
  /* fix = { src, spots, missing }: see below */
  const st = scene.getFlag(ID, FLAG), place = st?.model, floor = place?.floors.find(f => f.id === floorId);
  const photo = st?.floors?.[floorId]?.photo;
  if (!floor || !photo) throw new Error("That scene has no photographed floor to paint.");
  if (!["1K", "2K"].includes(size)) throw new Error("A painting is 1K or 2K.");
  /* `at` on the server's clock (the same on every page), so the bridge's page and the GM's agree on how old an ask is.
     The whole flag is replaced, so nothing of the last ask (its path, its reason) is carried into this one. */
  const seq = Date.now(), at = game.time.serverTime;
  const pad = st.floors[floorId].pad ?? padTo(place);
  /* fix = { src, spots }: the repaint edits the first painting at those spots instead of painting the photograph again */
  const ask = { floor: floorId, seq, state: "waiting", src: fix?.src ?? photo, prompt: fix ? fixPrompt(place, floor, { spots: fix.spots, missing: fix.missing ?? [], pad }) : paintPrompt(place, floor, { bare, pad }), aspect: pad.aspect, size, at,
    launch: game.world.lastPlayed ?? null, by: game.user.id, round, ...(first ? { first } : {}), ...(bare.length ? { bare } : {}), ...(fix ? { fix: fix.spots.map(s => s.words) } : {}),
    /* 0.2.0: a bridge from 0.8.0 on also has a vision model compare the painting with the photograph (check.mjs `lookPrompt`); an older one ignores it */
    look: lookPrompt(place, floor, pad), lookSrc: photo };   /* the look compares with the photograph, also when a repaint edits the first painting (bridge 0.8.1) */
  await scene.update({ [`flags.${ID}.paint`]: foundry.data.operators.ForcedReplacement.create(ask) });
  return seq;
}
