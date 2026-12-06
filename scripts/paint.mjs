/* The painter's door for the bridge. A GM asks for a painting (writer.mjs `requestPaint` puts the ask on the scene's flag);
   the bridge's worker, on its own page, reads `pending()`, sends the floor's photograph and the prompt to the image model
   with Rhea's key (the key never reaches a browser), writes the picture into the world's folder on the server's disk, and
   hands its path to `answer()`. The painting becomes the floor's background; walls and lights stay as the model made them. */
import { ID, FLAG } from "./ids.mjs";
import { requestPaint, upload } from "./writer.mjs";
import { padTo } from "./place.mjs";
import { loadCropped, judgePixels, needsRepaint, fixSpots, LIMITS } from "./check.mjs";

const STALE_MS = 15 * 60 * 1000;   /* an ask nobody answered in 15 minutes is left alone */

/** Whether an ask is past answering: older than STALE_MS on the server's clock, or from an earlier launch of the world
    (the server's clock restarts with each launch). */
export function stale(p) {
  return (p.launch ?? null) !== (game.world.lastPlayed ?? null) || game.time.serverTime - p.at > STALE_MS || p.at > game.time.serverTime + 60000;
}

/** The oldest waiting ask the bridge hasn't taken yet (`skip`: "sceneId|seq" keys it has), or null. Read by the bridge on its own page; writes nothing. */
export function pending(skip = []) {
  const skipped = new Set(skip);
  const asks = game.scenes.contents.map(s => ({ s, p: s.getFlag(ID, "paint") }))
    .filter(({ s, p }) => p?.state === "waiting" && !stale(p) && !skipped.has(`${s.id}|${p.seq}`)).sort((a, b) => a.p.at - b.p.at);
  const first = asks[0]; if (!first) return null;
  const { s, p } = first;
  return { kind: "paint", sceneId: s.id, seq: p.seq, floor: p.floor, src: p.src, prompt: p.prompt, aspect: p.aspect, size: p.size, world: game.world.id, dir: `worlds/${game.world.id}/${ID}`,
    grant: liveGrant() };
}

/* ---------- the hourly guard's override (Rhea, 2026-12-06, 10:00 AM: "there should be a way to override it if we are doing alot of work on a map") ----------
   The bridge keeps an hourly limit on paintings as a guard against a bug repainting in a loop. A GM who hits it is offered "Allow 30 more this
   hour": that writes a grant to a world setting, the bridge reads it with each ask (`pending`) and counts the hour from when it first sees it.
   The bridge never raises its limit by itself, and caps any grant. */
export const GRANT_STEP = 30;
/** The GM's grant still inside its hour (on the server's clock, this launch of the world), as `{ id, extra }`, or null. */
export function liveGrant() {
  const g = game.settings.get(ID, "paintGrant");
  if (!g?.id || g.launch !== (game.world.lastPlayed ?? null)) return null;
  const age = game.time.serverTime - g.at; if (!(age >= 0 && age < 3600e3)) return null;
  return { id: String(g.id), extra: Math.max(0, Math.min(300, +g.extra || 0)) };
}
/** Writes a grant of GRANT_STEP more paintings this hour (adding to one still running). GMs only. */
export async function grantMore() {
  if (!game.user.isGM) throw new Error("Only a GM can allow more paintings.");
  const live = liveGrant(), extra = Math.min(300, (live?.extra ?? 0) + GRANT_STEP);   /* the bridge caps a grant at 300 too */
  await game.settings.set(ID, "paintGrant", { id: `${Date.now()}`, at: game.time.serverTime, launch: game.world.lastPlayed ?? null, extra, by: game.user.id });
  return extra;
}
/** On the asking GM's page, when the bridge refused for its hourly limit: offers the override and asks again. */
async function offerMore(scene, p) {
  const ok = await foundry.applications.api.DialogV2.confirm({ window: { title: "Angel's Map Generator: hourly limit" },
    content: `<p>The bridge's limit of paintings an hour is reached. It guards against a fault painting over and over.</p><p>If you are working hard on maps, allow ${GRANT_STEP} more this hour and paint <b>${foundry.utils.escapeHTML(scene.name)}</b> again?</p>`,
    yes: { label: `Allow ${GRANT_STEP} more this hour`, default: true }, no: { label: "Not now" }, rejectClose: false });
  if (!ok) return false;
  const extra = await grantMore();
  ui.notifications.info(`Allowed ${extra} more paintings this hour. Painting ${scene.name} again.`);
  await requestPaint(scene, p.floor, { size: p.size, round: p.round ?? 1, first: p.first ?? null, bare: p.bare ?? [] });
  return true;
}

/** The bridge's answer: `{ path, model, cost, seconds }` when painted, `{ failed: "<words>" }` when not. */
export async function answer(sceneId, seq, result = {}) {
  if (!game.user.isGM) throw new Error("Only a GM page can take a painting.");
  const scene = game.scenes.get(sceneId), p = scene?.getFlag(ID, "paint");
  if (!p || p.seq !== seq) return { state: "ignored", why: "no such ask" };
  if (p.state !== "waiting") return { state: "ignored", why: `the ask is ${p.state}` };
  const meta = { model: String(result.model ?? ""), cost: +result.cost || 0, seconds: +result.seconds || 0 };
  if (result.failed || !result.path) {
    await scene.update({ [`flags.${ID}.paint`]: { ...p, state: "failed", reason: String(result.failed ?? "no picture came back").slice(0, 300), ...(result.limit === "hour" ? { limit: "hour" } : {}), ...meta, done: Date.now() } });
    return { state: "failed" };
  }
  const path = String(result.path);
  if (!path.startsWith(`worlds/${game.world.id}/${ID}/`) || path.includes("..")) throw new Error("A painting must be in the module's world folder.");
  /* the picture first (it makes every client redraw): if that fails, the ask still waits and the bridge can answer again. A painting of a padded
     photograph doesn't fit the scene until it is cropped: the asking GM's check (afterPaint) puts the crop on instead. */
  const pad = scene.getFlag(ID, FLAG)?.floors?.[p.floor]?.pad, padded = !!(pad && (pad.ox || pad.oy));
  const level = scene.levels.contents[0];
  if (!padded) await level.update({ background: { ...level.toObject().background, src: `${path}?v=${p.seq}` } });
  await scene.update({ [`flags.${ID}.paint`]: { ...p, state: "done", path, ...meta, done: Date.now() }, [`flags.${ID}.${FLAG}.floors.${p.floor}.painted`]: path });
  return { state: "painted" };
}

/** Asks nobody answered in time become failed, with words, so the GM learns it. Run by the active GM's page. */
export async function expireAsks() {
  if (!game.users.activeGM?.isSelf) return 0;
  let n = 0;
  for (const s of game.scenes.contents) {
    const p = s.getFlag(ID, "paint"); if (p?.state !== "waiting" || !stale(p)) continue;
    await s.update({ [`flags.${ID}.paint`]: { ...p, state: "failed", reason: "No painter answered in 15 minutes. Is the Foundry bridge running, with the painter's key on the server?", done: Date.now() } }); n++;
  }
  return n;
}

/** Shows the GM how a painting went, once, on each GM page; on the asking GM's page it also runs the check after painting and offers the
    hourly override. Hooked on updateScene. */
export function noticePaint(scene, changed) {
  const p = changed?.flags?.[ID]?.paint; if (!p || !game.user.isGM) return;
  const now = scene.getFlag(ID, "paint"); if (!now) return;
  if (p.state === "done") {
    ui.notifications.info(`${scene.name}: painted (${now.model || "image model"}, about $${(now.cost || 0).toFixed(3)}, ${Math.round(now.seconds || 0)} s).${now.by === game.user.id ? " Checking it against the model..." : ""}`);
    afterPaint(scene).catch(e => { console.error(`${ID} | the check after painting`, e); ui.notifications.warn(`${scene.name}: the check after painting failed (${e.message}); the painting is kept.`); });
  } else if (p.state === "failed") {
    ui.notifications.warn(`${scene.name}: the painting failed. ${now.reason}`);
    if (now.limit === "hour" && now.by === game.user.id) offerMore(scene, now).catch(e => ui.notifications.error(e.message));
  }
}

/* ---------- the check after painting, with at most one repaint (design doc, "A check after painting") ---------- */
const checking = new Set();
/** On the asking GM's page: crops a padded painting back to the map, judges it against the model, keeps it or asks for the one repaint,
    and after a repaint keeps the better of the two. Returns what it did, or null when it isn't this page's to do. */
export async function afterPaint(scene) {
  const p = scene.getFlag(ID, "paint"), k = `${scene.id}|${p?.seq}`;
  if (p?.state !== "done" || p.round == null || p.check || p.by !== game.user.id || checking.has(k)) return null;   /* asks from before 0.1.1 carry no round and aren't checked */
  checking.add(k);
  try {
    const st = scene.getFlag(ID, FLAG), place = st?.model, floor = place?.floors.find(f => f.id === p.floor), pad = st?.floors?.[p.floor]?.pad ?? null;
    if (!floor) return null;
    const { canvas, px, cropped } = await loadCropped(p.path, place, pad);
    let path = p.path;
    if (cropped) {
      const blob = await new Promise((ok, no) => canvas.toBlob(b => b ? ok(b) : no(new Error("The browser couldn't crop the painting.")), "image/jpeg", 0.92));
      path = await upload(blob, `${scene.id}-${p.floor}-paint-${p.seq}-map.jpg`);
    }
    /* a painting checked long after it came back (its GM's page was away) is judged and kept, never repainted unasked */
    const fresh = Date.now() - (p.done ?? 0) < 3600e3;
    const j = judgePixels(place, floor, px), round = p.round ?? 1, again = needsRepaint(j) && round < 2 && fresh;
    /* after the repaint, the better of the two (fewer squares in runs) is kept */
    const keepFirst = round >= 2 && p.first?.path && p.first.runs < j.runs, keep = keepFirst ? p.first.path : path;
    const check = { round, flagged: j.flagged.length, runs: j.runs, allowed: LIMITS.allowed, likeWall: j.likeWall, squares: j.squares, path, kept: keepFirst ? "first" : "this", at: Date.now(),
      spots: j.flagged.slice(0, 40).map(q => [q.x, q.y]), ...(round >= 2 && p.first ? { first: p.first } : {}) };
    const level = scene.levels.contents[0], show = async f => { const src = f === p.path ? `${f}?v=${p.seq}` : f; if (level.background?.src !== src) await level.update({ background: { ...level.toObject().background, src } }); };
    const doors = j.likeWall ? ` ${j.likeWall} door or window square(s) look like solid wall.` : "";
    /* this painting (cropped) goes on the level now, so the map is right whatever happens to a repaint */
    await show(keep);
    if (again) {
      const spots = fixSpots(place, floor, j.flagged, pad ?? padTo(place));
      try {
        /* the new ask replaces the paint flag whole; round 1's check travels in `first`. The repaint edits this painting (as it came back,
           uncropped, so its shape matches the ask) at the flagged spots: a fresh painting of the photograph made new mistakes (0.1.1 live) */
        await requestPaint(scene, p.floor, { size: p.size, round: 2, first: { path, runs: j.runs, check: { ...check, kept: "repainting" } }, fix: { src: p.path, spots } });
        ui.notifications.warn(`${scene.name}: ${j.runs} squares of bare floor came back with something painted on them. Asking the painter to clear those spots (about ${(p.cost || 0.034).toFixed(3)} dollars).${doors}`);
        await scene.update({ [`flags.${ID}.${FLAG}.floors.${p.floor}.painted`]: path });
        return { repainting: true, ...check };
      } catch (e) { check.repaintFailed = String(e.message).slice(0, 200); }
    }
    await scene.update({ [`flags.${ID}.paint.check`]: check, [`flags.${ID}.${FLAG}.floors.${p.floor}.painted`]: keep });
    if (check.repaintFailed) { ui.notifications.warn(`${scene.name}: ${j.runs} doubtful squares, and the repaint couldn't be asked (${check.repaintFailed}); this painting is kept.${doors}`); return check; }
    if (round >= 2) ui.notifications.info(`${scene.name}: the repaint has ${j.runs} doubtful squares against ${p.first?.runs ?? "?"} before; kept the ${keepFirst ? "first" : "second"} painting.${doors}`);
    else if (needsRepaint(j)) ui.notifications.warn(`${scene.name}: ${j.runs} doubtful squares, but this painting came back over an hour ago, so it is kept without a repaint (paint it again from the API if you want).${doors}`);
    else ui.notifications.info(`${scene.name}: the painting matches the model (${j.runs} doubtful squares, up to ${LIMITS.allowed} allowed).${doors}`);
    return check;
  } finally { checking.delete(k); }
}

/** A painting that finished while its GM's page was away is checked when that page next loads. */
export async function checkLeftovers() {
  for (const s of game.scenes.contents) { const p = s.getFlag(ID, "paint"); if (p?.state === "done" && p.round != null && !p.check && p.by === game.user.id) await afterPaint(s).catch(e => console.warn(`${ID} | check after painting`, e)); }
}

/** Puts the plain photograph back as the floor's picture (the painting stays stored). */
export async function showPhoto(scene) {
  const st = scene?.getFlag(ID, FLAG), p = scene?.getFlag(ID, "paint"), floor = p?.floor ?? Object.keys(st?.floors ?? {})[0];
  const photo = st?.floors?.[floor]?.photo; if (!photo) throw new Error("That scene has no photograph.");
  const level = scene.levels.contents[0];
  await level.update({ background: { ...level.toObject().background, src: photo } });
}
