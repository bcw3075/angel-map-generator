/* The clock on the scenes (0.5.0): the active GM's page sets each built place's darkness and lights from the game clock (clock.mjs).
   Runs when the world's time moves, when a place is built and when the page loads. Its own updates carry `{ [ID]: { clock: true } }`. */
import { ID, FLAG } from "./ids.mjs";
import { sunTimes, darknessAt, warmthOf, lightNow, modelLightOf } from "./clock.mjs";

/** Where in the year and the day we are. Simple Calendar (Reborn) when it is running, so the world's own months and seasons count, the
    coldest day the middle of its Winter; without it, the date PF2e's own World Clock shows, a Gregorian year with the coldest day on 20 January. The same reading as Survey
    Sheet's encounter maps, so a building and the land around it agree. */
export function calendarNow() {
  const SC = globalThis.SimpleCalendar?.api, wt = game.time.worldTime;
  try {
    const d = SC?.timestampToDate?.(wt), months = SC?.getAllMonths?.(), seasons = SC?.getAllSeasons?.();
    if (d && months?.length) {
      const len = months.map(m => m.numberOfDays), total = len.reduce((a, b) => a + b, 0), doy = (m, day) => len.slice(0, m).reduce((a, b) => a + b, 0) + day;
      const iw = seasons?.findIndex(x => /winter/i.test(x.name)) ?? -1;
      let cold = 20;
      if (iw >= 0) { const w = seasons[iw], nx = seasons[(iw + 1) % seasons.length], a = doy(w.startingMonth, w.startingDay); let b = doy(nx.startingMonth, nx.startingDay); if (b <= a) b += total; cold = (a + (b - a) / 2) % total; }
      const now = doy(d.month, d.day) + (d.hour + d.minute / 60) / 24;
      return { yearFrac: (((now - cold) / total) % 1 + 1) % 1, hour: d.hour + d.minute / 60, label: d.display?.date ?? "", source: "Simple Calendar" };
    }
  } catch (e) { console.warn(`${ID} | calendar`, e); }
  /* 0.11.1 (bug check 7): PF2e's World Clock counts the world's time from the moment the world was made (`worldCreatedOn`, an ISO date, in UTC);
     counted from midnight 1970 it was night here at PF2e's midday. A world that never had one set keeps the bare world time */
  const made = Date.parse(game.pf2e?.settings?.worldClock?.worldCreatedOn ?? "") || 0;
  const t = new Date(made + wt * 1000), start = Date.UTC(t.getUTCFullYear(), 0, 1), doy = (t - start) / 864e5;
  return { yearFrac: (((doy - 20) / 365) % 1 + 1) % 1, hour: t.getUTCHours() + t.getUTCMinutes() / 60, label: t.toISOString().slice(0, 10), source: "world clock" };
}

/** The moment for one place: { hour, dark, warmth, label }. A place tied to a spot (`model.spot`, world miles) takes its latitude from there. */
export function momentFor(model, cal = calendarNow()) {
  const dark = darknessAt(cal.hour, sunTimes(cal.yearFrac, model?.spot?.y ?? 0));
  return { hour: cal.hour, dark, warmth: warmthOf(cal.yearFrac), label: cal.label };
}

const isActiveGM = () => game.user.isGM && game.users.activeGM?.id === game.user.id;
const ours = s => !!s.getFlag(ID, FLAG)?.model;

/* 0.11.1 (bug check 12): one sync at a time. Time put forward and back within a second ran two at once, and the slower one, with the older
   hour, wrote last. Each reads the clock when its turn comes; one that hangs (a lost connection) holds the next up for `TURN_MS` at most */
const TURN_MS = 20000;
let last = Promise.resolve();
function inTurn(work) {
  const before = last; let bell;
  const run = Promise.race([before.catch(() => {}), new Promise(go => { bell = setTimeout(go, TURN_MS); })]).then(() => { clearTimeout(bell); return work(); });
  last = run.catch(() => {});
  return run;
}

/* 0.11.1 (bug check 2): what the GM does to a light by hand stays. The clock keeps on each light (flag `clock`) what it last left there, and a
   light put out or lit since is the GM's until it stands so again, or until the clock wants what the GM set; one given another size keeps that size
   and is still lit and put out by the clock (review 7: a light resized by day stayed out at dusk). A light with no such flag (a
   scene from before) is the clock's */
const near = (a, b) => Math.abs((a ?? 0) - (b ?? 0)) < 0.01;
const sized = (a, b) => near(a.bright, b.bright) && near(a.dim, b.dim);

/** Sets one built place's darkness and lights for now. Returns what it did. Called on the active GM's page, or by hand from the API. */
export function syncClock(scene, cal = null) { return inTurn(() => syncOne(scene, cal ?? calendarNow())); }
async function syncOne(scene, cal) {
  const st = scene?.getFlag(ID, FLAG), model = st?.model; if (!model) return null;
  const now = momentFor(model, cal), lived = model.lived ?? (model.brief ? model.brief.condition !== "abandoned" : true), opts = { [ID]: { clock: true } };
  /* the darkness is ours: PF2e's own world-clock sync is switched off for the scene, global light only while it is light enough */
  const env = {};
  if (scene.getFlag("pf2e", "syncDarkness") !== "disabled") env["flags.pf2e.syncDarkness"] = "disabled";
  if ((scene.environment?.globalLight?.darkness?.max ?? 1) !== 0.5) env["environment.globalLight.darkness.max"] = 0.5;
  if (Math.abs((scene.environment?.darknessLevel ?? 0) - now.dark) >= 0.02) env["environment.darknessLevel"] = now.dark;
  if (Object.keys(env).length) await scene.update(env, opts);
  /* a scene built before 0.5.0 has windows that pass light: they stop it now, as a new build's do (review 2) */
  const E = CONST.EDGE_SENSE_TYPES, wins = scene.walls.contents.filter(w => w.flags?.[ID]?.part === "window" && w.light !== E.NORMAL).map(w => ({ _id: w.id, light: E.NORMAL }));
  if (wins.length) await scene.updateEmbeddedDocuments("Wall", wins, opts);
  const d = scene.dimensions, px = scene.grid.size, changes = [], on = []; let held = 0;
  for (const L of scene.lights.contents) {
    const f = L.flags?.[ID]; if (!f?.gen) continue;
    const floor = model.floors.find(x => x.id === f.gen); if (!floor) continue;
    const ml = modelLightOf(floor, f.light, { x: (L.x - d.sceneX) / px, y: (L.y - d.sceneY) / px }); if (!ml) continue;
    const w = lightNow(floor, ml, now, { lived }), is = { on: !L.hidden, bright: L.config.bright, dim: L.config.dim }, was = f.clock;
    if (was && is.on !== was.on && is.on !== !!w.on) { held++; continue; }
    /* (`clock` keeps the size the clock last gave it, so the GM's own is known for as long as it stands) */
    const own = !!was && !sized(is, was) && !sized(is, w), want = { on: !!w.on, ...(w.on && !own ? { bright: w.bright, dim: w.dim } : { bright: (was ?? is).bright, dim: (was ?? is).dim }) };
    if (w.on) on.push(`${f.gen} ${ml.kind}: ${w.why}`);
    const ch = { _id: L.id };
    if (L.hidden !== !w.on) ch.hidden = !w.on;
    if (w.on && !own && (L.config.bright !== w.bright || L.config.dim !== w.dim)) { ch["config.bright"] = w.bright; ch["config.dim"] = w.dim; }
    if (!was || was.on !== want.on || !sized(was, want)) ch[`flags.${ID}.clock`] = want;
    if (Object.keys(ch).length > 1) changes.push(ch);
  }
  if (changes.length) await scene.updateEmbeddedDocuments("AmbientLight", changes, opts);
  return { scene: scene.id, windows: wins.length, at: now.label, hour: +now.hour.toFixed(2), dark: now.dark, warmth: now.warmth, changed: changes.length, held, lit: on };
}

/** Every built place, on the active GM's page only (one writer). */
export function syncAll() { return inTurn(syncEvery); }
async function syncEvery() {
  if (!isActiveGM()) return [];
  /* 0.11.1 (live test: with 120 built scenes dusk took ten seconds to reach the map on screen): the scenes someone is looking at come first,
     then the active one; and when the time moves again meanwhile, those looked at are done again at once and the rest go on with the new hour */
  const seen = () => { const ids = new Set([canvas?.scene?.id, ...game.users.filter(u => u.active).map(u => u.viewedScene)]); return s => ids.has(s.id); };
  const out = new Map(), one = async s => { try { out.set(s.id, await syncOne(s, cal)); } catch (e) { console.warn(`${ID} | clock on ${s.name}`, e); } };
  let at = game.time.worldTime, cal = calendarNow(), looked = seen();
  const rank = s => (looked(s) ? 2 : s.active ? 1 : 0), scenes = game.scenes.filter(ours).sort((a, b) => rank(b) - rank(a));
  for (const s of scenes) {
    if (game.time.worldTime !== at) { at = game.time.worldTime; cal = calendarNow(); looked = seen(); for (const v of scenes.filter(looked)) await one(v); }
    await one(s);
  }
  return [...out.values()];
}

/* the world's time moves in jumps (a rest, a combat round): settle once the jumps stop for a moment */
let timer = null;
export function registerClock() {
  /* Simple Calendar makes its API ready in its own ready hook, which may run after ours: read the calendar again once it says so (review 3) */
  Hooks.once("simple-calendar-ready", () => { syncAll().catch(e => console.warn(`${ID} | clock`, e)); });
  Hooks.on("updateWorldTime", () => { if (!isActiveGM()) return; clearTimeout(timer); timer = setTimeout(() => { syncAll().catch(e => console.warn(`${ID} | clock`, e)); }, 500); });
}
