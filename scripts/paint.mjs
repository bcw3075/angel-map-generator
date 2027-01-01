/* The painter's door for the bridge. A GM asks for a painting (writer.mjs `requestPaint` puts the ask on the scene's flag);
   the bridge's worker, on its own page, reads `pending()`, sends the floor's photograph and the prompt to the image model
   with Rhea's key (the key never reaches a browser), writes the picture into the world's folder on the server's disk, and
   hands its path to `answer()`. The painting becomes the floor's background; walls and lights stay as the model made them. */
import { ID, FLAG } from "./ids.mjs";
import { requestPaint, requestSheet, sheetScene, upload, levelOf, frameAt } from "./writer.mjs";
import { padTo, roomAt } from "./place.mjs";
import { settle, stepNote } from "./progress.mjs";
import { paintedDoors } from "./doors.mjs";
import { requestStairs, afterStairs, layBest, layPhoto, TRIES, spillWords } from "./stairs.mjs";
import { framed, matchTone, roofHome, copyTransform, sheetRoofs, laySharp, keepOff, OFF_PAD, PIECE_PAD, LAY_SIGMA, LAY_IN, LAID_BLUR, CUT_PAD, CUT_BLUR } from "./frame.mjs";
import { layRoofs, swatchPlace, sheetFor, sheetOfPlace } from "./roofsheet.mjs";
import { YARD } from "./brief.mjs";
import { voteOf, voteWords } from "./vote.mjs";
import { checkOver, modeOf, forBridge, recordDone, tallyOf, tallyWords, answerLeftover, staleAfter, tallyCopies, tallySheet, DRAFT_MODEL, roundOf, DRAFT_STATES, stale, draftKnown, pastLaunch, freshAnswer, mine, still, PAGE, inStore, storeKept, listen, pageOpen } from "./store.mjs";
import { containAnswer, lookOfHeld, MASK_MODEL } from "./mask.mjs";
import { loadCropped, judgePixels, needsRepaint, fixSpots, LIMITS, judgeLook, lookSpots, countPrompt, changedPieces, CHANGE } from "./check.mjs";

export { stale, draftKnown };   /* (0.11.1: their home is store.mjs, where every ask is written) */
/** 0.11.1: a build is taken up again by itself, paid asks and all, only within this long of its last ask; later the GM is told instead. */
export const RESUME_MS = 24 * 3600e3;
/** 0.11.1: how many times one ask is made again because the world was started again while it waited. */
export const RELAUNCHES = 1;
const tooOld = p => Date.now() - p.seq > RESUME_MS;   /* (`seq` is the asking GM's own clock; the server's restarts with each launch) */
const bareSrc = x => String(x ?? "").split("?")[0];
/** 0.11.1 (bug check 4): a step after a painting that failed is tried once more a moment later (one upload that didn't go through stopped a
    whole castle); free, nothing is asked. `f` is told when it is the last try. */
export const TRY_AGAIN_MS = 1500;
async function twice(f) {
  try { return await f(false); } catch (e) { if (e.gone || e.noStore) throw e; console.warn(`${ID} | trying once more`, e); await new Promise(r => setTimeout(r, TRY_AGAIN_MS)); return f(true); }
}

/** The oldest waiting ask the bridge hasn't taken yet (`skip`: "sceneId|seq" keys it has), or null. Read by the bridge on its own page; writes nothing.
    `kinds`: what the bridge can do (bridge 0.8.0 on: ["paint", "look"]); an older bridge passes none and gets paint asks only. */
export function pending(skip = [], { kinds = ["paint"] } = {}) {
  const skipped = new Set(skip), flags = kinds.includes("look") ? ["paint", "look"] : ["paint"];
  /* 0.9.1 (the draft painter): a draft is handed out only once a bridge that paints drafts (0.16.0 on) has said how the PC's painter stands
     (`draftSeen`): an older bridge would paint it with Google, on the paid painter (`draftKnown`) */
  const drafts = draftKnown();
  const asks = game.scenes.contents.flatMap(s => flags.map(f => ({ s, f, p: s.getFlag(ID, f) })))
    .filter(({ s, f, p }) => p?.state === "waiting" && !stale(p) && !skipped.has(`${s.id}|${p.seq}`) && (f !== "paint" || (forBridge(p) && (drafts || !p.draftMode)))).sort((a, b) => a.p.at - b.p.at);   /* 0.9.0 (cheaper painting): a stored or practice ask is answered on the asking page, never painted */
  const first = asks[0]; if (!first) return null;
  const { s, f, p } = first, dir = `worlds/${game.world.id}/${ID}`;
  if (f === "look") return { kind: "look", sceneId: s.id, seq: p.seq, floor: p.floor, src: p.src, painted: p.painted, prompt: p.prompt, world: game.world.id, dir };
  /* 0.9.1 (the draft painter): a draft ask (bridge 0.16.0) carries its facts and the PC painter's model, and how long it may wait for the PC
     when the world says (`draftWaitS`); never a look, a batch or a mask */
  if (p.draftMode && !p.practice) return { kind: "paint", sceneId: s.id, seq: p.seq, floor: p.floor, src: p.src, prompt: p.prompt, aspect: p.aspect, size: p.size, world: game.world.id, dir,
    grant: liveGrant(), draft: { ...(p.draft ?? {}) }, model: DRAFT_MODEL, ...(+p.draftWaitS >= 1 ? { draftWaitS: Math.min(3600, Math.round(+p.draftWaitS)) } : {}) };
  /* 0.9.0 (cheaper painting): bridge 0.14.0 sends a `batch` ask through Google's Batch (half the price, about 4 minutes) */
  return { kind: "paint", sceneId: s.id, seq: p.seq, floor: p.floor, src: p.src, prompt: p.prompt, aspect: p.aspect, size: p.size, world: game.world.id, dir,
    grant: liveGrant(), ...(p.look ? { look: p.look, lookSrc: p.lookSrc ?? p.src } : {}), ...(p.batch && !p.mask ? { batch: true } : {}),
    /* 0.9.0 (slice C): bridge 0.15.0 paints a masked fix on the model named, with the mask (white = may change); never batched */
    /* castles part 3, run 2: a plain ask's chosen model (`paintModel`) goes as `model` too, the field the masked ask names its model by */
    ...(p.mask ? { model: p.maskModel ?? MASK_MODEL, mask: p.mask } : p.paintModel ? { model: String(p.paintModel) } : {}) };
}

/* ---------- a look on its own (0.2.0): the vision model judges a painting already made, without painting (tests, a GM's second opinion) ---------- */
/** Asks the bridge to look at the floor's latest painting beside its photograph. Its answer lands on the scene's flag `look`. */
export async function requestLook(scene, floorId = null, { painted = null } = {}) {
  const st = scene?.getFlag(ID, FLAG), p = scene?.getFlag(ID, "paint"), floor = floorId ?? p?.floor ?? Object.keys(st?.floors ?? {})[0];
  const place = st?.model, fl = place?.floors.find(f => f.id === floor), e = st?.floors?.[floor];
  /* 0.11.1 (MG-13): the painting the floor kept, not the last answer (after a build that is a stairs sheet, sent as the ground floor); it is
     cropped to the map, so the map-sized photograph goes beside it. A picture handed in is a raw answer, shaped as the painter's photograph. */
  const kept = !painted && bareSrc(e?.painted) !== bareSrc(e?.mapPhoto) ? bareSrc(e?.painted) : "", pic = painted ?? (kept || null), photo = painted ? e?.photo : e?.mapPhoto ?? (e?.pad?.ox || e?.pad?.oy ? null : e?.photo);
  if (!fl || !photo || !pic) throw new Error("That scene has no painted floor to look at.");
  /* 0.9.1 (the draft painter): a draft is never looked at (the bridge refuses it, and a look is paid) */
  if (st?.floors?.[floor]?.check?.draft || draftPicture(st, p, pic)) throw new Error("That floor's painting is a draft: a draft is never looked at. Paint it in Paid mode first.");
  const was = scene.getFlag(ID, "look"); if (was?.state === "waiting" && !stale(was)) throw new Error("A look is still being answered on that scene; wait for it to finish.");   /* 0.11.1 (MG-9) */
  const full = e.pad ?? padTo(place), pad = painted ? full : { ...full, cols: place.cols, rows: place.rows, ox: 0, oy: 0 }, seq = Math.max(Date.now(), (was?.seq ?? 0) + 1);
  await scene.update({ [`flags.${ID}.look`]: foundry.data.operators.ForcedReplacement.create({ floor, seq, state: "waiting", src: photo, painted: pic, pad, prompt: countPrompt(place, fl, pad),
    at: game.time.serverTime, launch: game.world.lastPlayed ?? null, by: game.user.id }) });
  return seq;
}
/** The bridge's answer to a look: `{ text, model, cost, seconds }` or `{ failed }`. Kept on the flag with what it means (`judgeLook`). */
export async function lookAnswer(sceneId, seq, result = {}) {
  if (!game.user.isGM) throw new Error("Only a GM page can take a look.");
  const scene = game.scenes.get(sceneId), p = scene?.getFlag(ID, "look");
  if (!p || p.seq !== seq) return { state: "ignored", why: "no such ask" };
  if (p.state !== "waiting") return { state: "ignored", why: `the ask is ${p.state}` };
  const st = scene.getFlag(ID, FLAG), place = st?.model, fl = place?.floors.find(f => f.id === p.floor), pad = p.pad ?? st?.floors?.[p.floor]?.pad ?? (place ? padTo(place) : null);
  const meta = { model: String(result.model ?? ""), cost: +result.cost || 0, seconds: +result.seconds || 0, done: Date.now() };
  if (result.failed || !result.text) { await scene.update({ [`flags.${ID}.look`]: { ...p, state: "failed", reason: String(result.failed ?? "no words came back").slice(0, 300), ...meta } }); return { state: "failed" }; }
  let judged = null; try { judged = fl ? judgeLook(place, fl, result.text, pad) : null; } catch (e) { judged = { error: `The look's answer couldn't be read: ${e.message}` }; }
  await scene.update({ [`flags.${ID}.look`]: { ...p, state: "done", text: String(result.text).slice(0, 20000), judged, ...meta } });
  return { state: "looked" };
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
/** The refused ask sent again exactly as it was (a new `seq` and `at`): the same floor, the same building's frame (`fi`), the same round,
    the same edit (`fixAsk`). 0.9.0 (V82-2, MG-4): the retry had dropped `fi` and the edit, so a site's floor started again at its first
    building and a refused repaint became a fresh painting. Exported for the unit test of its arguments (`retryArgs`). */
export function retryArgs(p) {
  /* 0.9.0 (cheaper painting): and its mode (fresh, sample, practice, batch, bench), so a resend is asked the way its build was */
  /* castles part 3, run 2: a roof sheet's ask is asked again as itself (the level waiting for it, a hand-made ask's `alone`) */
  if (p.part === "roofsheet") return { sheet: p.sheet, opts: { floor: p.floor, size: p.size, queue: p.queue ?? null, ...(p.alone ? { alone: true } : {}), ...modeOf(p) } };
  return p.stairs ? { stairs: p.stairs, opts: { size: p.size, queue: p.queue ?? null, attempt: p.attempt ?? 1, best: p.best ?? null, ...modeOf(p) } }
    : { floor: p.floor, opts: { size: p.size, round: p.round ?? 1, first: p.first ?? null, bare: p.bare ?? [], queue: p.queue ?? null, fi: p.fi ?? 0, fix: p.fixAsk ?? null, ...modeOf(p),
      ...(p.bench && p.part ? { only: p.part } : {}) } };   /* a benchmark's ask is one part of a framed floor: the ground or the frame */
}
/** Minutes between tries while a build waits out the hourly limit. */
export const LIMIT_WAIT_MIN = 5;
const resent = new Set(), asking = new Set();
async function resend(scene, p, { relaunch = false } = {}) {
  const k = `${scene.id}|${p.seq}`; if (resent.has(k)) return false;
  const now = scene.getFlag(ID, "paint"); if (now?.seq !== p.seq || !mine(now) || now.stopped || now.state !== (relaunch ? "waiting" : "failed")) return false;   /* asked again already, by hand, by the API or by this GM's other page */
  resent.add(k);
  const a = retryArgs(p), n = (p.relaunched ?? 0) + (relaunch ? 1 : 0), opts = { ...a.opts, link: { from: p.seq, ...(n ? { mark: { relaunched: n } } : {}) } };
  try { if (a.sheet) await requestSheet(scene, a.sheet, opts); else if (a.stairs) await requestStairs(scene, a.stairs, opts); else await requestPaint(scene, a.floor, opts); }
  catch (e) { if (e.gone) return false; resent.delete(k); throw e; }   /* 0.11.1: one that couldn't be sent may be sent later */
  return true;
}
/** On the asking GM's page, when the bridge refused for its hourly limit (0.9.0, the castles design: "a build that meets the guard waits
    and goes on by itself"): the build waits, asking the same painting again every LIMIT_WAIT_MIN minutes until the hour allows it; the GM
    may also allow more now (Rhea, 2026-12-06), one dialog a scene at a time. */
/* review R4: the wait stops after LIMIT_TRIES asks (a little over the hour the guard counts), never outlives its scene, and the dialog is
   offered once a wait, not at every refusal */
export const LIMIT_TRIES = 14;
const waits = new Map();
async function offerMore(scene, p) {
  const was = waits.get(scene.id), w = was && Date.now() - was.since < 2 * 3600e3 ? was : { n: 0, since: Date.now() };
  w.n++; waits.set(scene.id, w);
  if (w.n > LIMIT_TRIES) { waits.delete(scene.id); ui.notifications.warn(`${scene.name}: the bridge's painting limit still refuses after ${LIMIT_TRIES} tries; stopped waiting. Build it again later: what is painted already comes from the store at no cost.`, { permanent: true });
    /* 0.11.1: a refusal for good: the best there is stays on this floor or flight, and nothing more is asked */
    if (!p.bench && still(scene, p)) { await scene.update({ [`flags.${ID}.paint.stopped`]: true }); await onFailed(scene, scene.getFlag(ID, "paint"), { again: false, stop: true }); }
    return false; }
  stepNote(scene, `${scene.name}: the bridge's painting limit for this hour is reached. Waiting: the same painting is asked again in ${LIMIT_WAIT_MIN} minutes, until the hour allows it (try ${w.n} of ${LIMIT_TRIES}).`);
  /* 0.11.1: one that couldn't be sent waits on, as a refused one does (it ended the build) */
  setTimeout(() => { if (!game.scenes.has(scene.id)) return; resend(scene, p).catch(e => { console.warn(`${ID} | asking again`, e); return offerMore(scene, p); }).catch(e => ui.notifications.warn(`${scene.name}: the painting couldn't be asked again (${e.message}).`)); }, LIMIT_WAIT_MIN * 60e3);
  if (w.n > 1 || asking.has(scene.id)) return false;
  asking.add(scene.id);
  let ok;
  try {
    ok = await foundry.applications.api.DialogV2.confirm({ window: { title: "Map Generator: hourly painting limit" },
      content: `<p>The bridge's limit of paintings an hour is reached. It guards against a fault painting over and over.</p><p>The build waits and asks again every ${LIMIT_WAIT_MIN} minutes. If you are working hard on maps, allow ${GRANT_STEP} more this hour and paint <b>${foundry.utils.escapeHTML(scene.name)}</b> now?</p>`,
      /* 0.14.0: it opens by itself, over whatever is being typed: Enter waits, and only a press on its own button allows more spending */
      yes: { label: `Allow ${GRANT_STEP} more this hour`, default: false }, no: { label: "Wait", default: true }, rejectClose: false });
  } finally { asking.delete(scene.id); }
  if (!ok) return false;
  const extra = await grantMore();
  ui.notifications.info(`Allowed ${extra} more paintings this hour. Painting ${scene.name} again.`);
  /* the newest refusal on this scene, which may be a later one than the dialog was opened for */
  const now = scene.getFlag(ID, "paint");
  return resend(scene, now?.state === "failed" && now.limit === "hour" ? now : p);
}

/** Independent review (L6): whether the picture `pic` is a draft's anywhere on the scene: the paint flag's (its picture or raw answer, any
    floor) when that ask is a draft, or a floor whose check is a draft's and whose picture (painted, check's path) it is. Pure. */
export function draftPicture(st, p, pic) {
  const bare = x => String(x ?? "").split("?")[0], want = bare(pic); if (!want) return false;
  if (p?.draftMode && !p.practice && [p.path, p.raw].some(x => x && bare(x) === want)) return true;
  return Object.values(st?.floors ?? {}).some(f => f?.check?.draft && [f.painted, f.check.path].some(x => x && bare(x) === want));
}
/** The bridge's answer: `{ path, model, cost, seconds }` when painted, `{ failed: "<words>" }` when not. 0.9.0 (cheaper painting): the
    store's answer (store.mjs `sendAsk`) also carries `reused: { cost, at }`, what the painting cost when it was first painted. */
/* 0.9.1 (the draft painter): a draft's answer is `{ path, model: "local-klein", cost: 0, costFrom: "draft", seconds, draft: { round } }`, never
   a look (one sent is dropped); a draft the PC couldn't paint (`failed` with `draft.away`) is answered with its own photograph as a stand-in
   (`standIn: { why, state }`, what practice lays, never stored) and the build goes on; any other failure is a failure as before. A draft
   never falls back to the paid painter. */
export async function answer(sceneId, seq, result = {}) {
  if (!game.user.isGM) throw new Error("Only a GM page can take a painting.");
  const scene = game.scenes.get(sceneId), p = scene?.getFlag(ID, "paint");
  /* 0.11.1 (bug check 7): a painting that comes back after its wait is paid all the same: taken as the scene's when that is still its ask and
     nothing was laid in its place, else kept for the store (`lateAnswer`) */
  const got = !!result?.path && !result.failed, late = p?.state === "failed" && p.expired && p.seq === seq && got;
  if (p && got && (p.seq !== seq || (late && (p.check || p.placed)))) { const w = p.seq === seq ? p : (p.was ?? []).find(x => x.seq === seq); if (w && !w.draftMode) return lateAnswer(scene, p, w, result); }
  if (!p || p.seq !== seq) return { state: "ignored", why: "no such ask" };
  if (p.state !== "waiting" && !(late && !p.check && !p.placed)) return { state: "ignored", why: `the ask is ${p.state}` };
  if (p.draftMode && !p.practice) result = draftResult(p, result);
  const meta = { model: String(result.model ?? ""), cost: +result.cost || 0, seconds: +result.seconds || 0,
    /* 0.2.0: the vision model's words about the painting (bridge 0.8.0 on), read by the check (afterPaint) */
    ...(result.reused ? { reused: { cost: +result.reused.cost || 0, at: +result.reused.at || 0 } } : {}),
    ...(result.look ? { look: result.look.failed ? { failed: String(result.look.failed).slice(0, 300), model: String(result.look.model ?? "") } : { text: String(result.look.text ?? "").slice(0, 20000), model: String(result.look.model ?? ""), cost: +result.look.cost || 0 } } : {}) };
  if (p.draftMode && !p.practice && result.draftPaid) Object.assign(meta, { draftPaid: true, ...(result.costFrom ? { costFrom: String(result.costFrom).slice(0, 40) } : {}) });
  else if (p.draftMode && !p.practice) Object.assign(meta, { costFrom: "draft", cost: 0, ...(result.draft ? { draft: result.draft } : {}), ...(result.standIn ? { standIn: result.standIn } : {}) });
  if (result.failed || !result.path) {
    await scene.update({ [`flags.${ID}.paint`]: { ...p, state: "failed", reason: String(result.failed ?? "no picture came back").slice(0, 300), ...(result.limit === "hour" ? { limit: "hour" } : {}), ...meta, done: Date.now() } });
    return { state: "failed" };
  }
  const path = ownPath(result.path);
  if (late) Object.assign(meta, { reason: null, expired: null, told: null });   /* (a scene update merges: the failure's words are taken off) */
  /* the picture first (it makes every client redraw): if that fails, the ask still waits and the bridge can answer again. A painting of a padded
     photograph doesn't fit the scene until it is cropped: the asking GM's check (afterPaint) puts the crop on instead. */
  /* 0.4.1: a flight's close-up sheet is not a floor's picture: the asking GM's page puts it back on the floors (stairs.mjs `afterStairs`) */
  /* 0.9.0 (cheaper painting): nor is a benchmark's painting: a measurement, never part of a build (bench.mjs) */
  if (p.stairs || p.bench) { await scene.update({ [`flags.${ID}.paint`]: { ...p, state: "done", path, ...meta, done: Date.now(), doneAt: game.time.serverTime } }); return { state: "painted" }; }
  const pad = scene.getFlag(ID, FLAG)?.floors?.[p.floor]?.pad, padded = !!(pad && (pad.ox || pad.oy));
  const level = levelOf(scene, p.floor);   /* 0.4.0: the floor's own level */
  /* 0.7.1: a framed floor's two parts are laid together by the asking GM's page (afterSurround, afterPaint) */
  /* 0.9.0 (slice C): nor is a contained fix's raw answer: the asking page contains it first (mask.mjs `containAnswer`), afterPaint shows it */
  if (!padded && !p.part && !p.contain && level) await level.update({ background: { ...level.toObject().background, src: `${path}?v=${p.seq}` } });
  /* 0.7.1 (review): a framed floor's part isn't the floor's picture; `painted` is set once the parts are joined */
  await scene.update({ [`flags.${ID}.paint`]: { ...p, state: "done", path, ...meta, done: Date.now(), doneAt: game.time.serverTime }, ...(p.part ? {} : { [`flags.${ID}.${FLAG}.floors.${p.floor}.painted`]: path }) });
  return { state: "painted" };
}

/** A painting's path as the bridge gave it, only when it is in the module's world folder. */
function ownPath(x) { const path = String(x); if (!path.startsWith(`worlds/${game.world.id}/${ID}/`) || path.includes("..")) throw new Error("A painting must be in the module's world folder."); return path; }
/** 0.11.1 (bug check 7): a painting for an ask `w` that another has replaced (store.mjs `lateOf`): the very same picture asked again is
    answered with it; any other is left on the flag (`late`) for the asking GM's page to store and count (this may be the bridge's own page,
    which can't upload). */
async function lateAnswer(scene, p, w, result) {
  const path = ownPath(result.path);
  if (p.seq !== w.seq && p.state === "waiting" && w.key && w.key === p.key) return answer(scene.id, p.seq, result);
  const { was: _, check: __, ...ask } = w, look = result.look?.text ? { text: String(result.look.text).slice(0, 20000), model: String(result.look.model ?? ""), cost: +result.look.cost || 0 } : null;
  await scene.update({ [`flags.${ID}.paint.late`]: foundry.data.operators.ForcedReplacement.create({ ...ask, state: "done", path, model: String(result.model ?? ""), cost: +result.cost || 0, seconds: +result.seconds || 0, look, done: Date.now() }) });
  return { state: "ignored", why: "it came too late for the map; it is kept in the store" };
}

/** 0.9.1 (the draft painter): a draft ask's answer as `answer` takes it: no look; a painted one's `draft.round` kept (a number or short
    string, or `{ again: true }` for a picture handed in again); one the PC couldn't paint (`draft.away`) becomes the stand-in, the ask's own
    photograph (`standIn: { why, state }`); one painted by another model than the draft painter's, or at a cost, `draftPaid: true` with its
    own model and cost (independent review, M1). Pure. */
export function draftResult(p, result = {}) {
  const { look, ...r } = result ?? {}, d = r.draft && typeof r.draft === "object" ? r.draft : null;
  if ((r.failed || !r.path) && d?.away) {
    const state = DRAFT_STATES.includes(d.state) ? d.state : "away";
    return { path: String(p.sharp ?? p.src).split("?")[0], model: "stand-in (the photograph itself)", cost: 0, seconds: +r.seconds || 0, standIn: { why: String(r.failed ?? "the PC's painter didn't answer").slice(0, 300), state } };
  }
  if (r.failed || !r.path) return r;
  /* independent review (M1): a painting is free only when the draft painter made it (its model, no cost) or the store gave it; one a paid
     painter made (an older bridge put back after `draftSeen` was written) keeps its model, cost and costFrom, is marked `draftPaid`, and is
     counted and said as paid; it is still never repainted or looked at, and never stored */
  if (!r.reused && (String(r.model ?? "") !== DRAFT_MODEL || +r.cost > 0)) return { ...r, draftPaid: true };
  /* (the bridge hands a picture already on disk in again as `draft: { again: true }`) */
  const round = d?.again || (d?.round && typeof d.round === "object" && d.round.again) ? { again: true } : roundOf(d?.round);
  return { ...r, draft: { round, ...(round?.again ? {} : voteOf(d, !!p.draftVote)) } };   /* 0.9.3: how it was voted, when a vote was asked */
}

const RESTARTED = "The world was started again while this painting waited, and it isn't asked for by itself any more. Build the place again: what is painted already comes from the store at no cost.";
/** Asks nobody answered in time become failed, with words, so the GM learns it. Run by the active GM's page. */
export async function expireAsks() {
  if (!game.users.activeGM?.isSelf) return 0;
  let n = 0;
  for (const s of game.scenes.contents) {
    const p = s.getFlag(ID, "paint"), l = s.getFlag(ID, "look");
    if (l?.state === "waiting" && stale(l)) { await s.update({ [`flags.${ID}.look.state`]: "failed", [`flags.${ID}.look.reason`]: pastLaunch(l) ? "The world was started again before the look was answered; ask for it again." : "No bridge answered the look in 15 minutes (looks need bridge 0.8.0 or later).", [`flags.${ID}.look.done`]: Date.now() }); n++; }
    if (p?.state !== "waiting" || !stale(p)) continue;
    /* 0.11.1 (bug check 6): an ask from before the world was last started failed for no painter's sake: its own GM's page asks it again when it
       loads (`resume`); only one nobody came back to for a day, or a benchmark's, whose run ended with its page, is marked failed */
    if (pastLaunch(p) && !p.bench && !tooOld(p)) continue;
    /* 0.9.1 (the draft painter): a draft no bridge that paints drafts ever took says so (nothing was handed out, nothing paid) */
    const why = pastLaunch(p) ? (p.bench ? "The world was started again before this benchmark sample was painted." : RESTARTED) : p.draftMode && !p.practice && !draftKnown() ? `No bridge that paints drafts (0.16.0 or later, with the PC's painter on) has said so yet, so the draft was never handed out and nothing was paid. Update the bridge, or build in Practice or Paid.`
      : p.draftMode && !p.practice ? `The bridge's draft painter didn't answer in ${Math.round(staleAfter(p) / 60e3)} minutes. Is the bridge running, and the helper on the owner's PC? Nothing was paid.`
      : `No painter answered in ${Math.round(staleAfter(p) / 60e3)} minutes. Is the Foundry bridge running, with the painter's key on the server?`;
    await s.update({ [`flags.${ID}.paint`]: { ...p, state: "failed", reason: why, expired: true, done: Date.now() } }); n++;
  }
  return n;
}

/** Shows the GM how a painting went, once, on each GM page; on the asking GM's page it also runs the check after painting and offers the
    hourly override. Hooked on updateScene. */
export function noticePaint(scene, changed) {
  const p = changed?.flags?.[ID]?.paint; if (!p || !game.user.isGM) return;
  const now = scene.getFlag(ID, "paint"); if (!now) return;
  const ours = mine(now);
  /* 0.11.1 (bug check 7): a painting that came too late for the map is stored and counted */
  if (p.late?.path && now.late && ours) recordDone(scene, now.late);
  if (now.by === game.user.id && !ours) return watch(scene);   /* 0.11.1 (bug check 9): this GM's other page has it */
  if (p.state === "done") waits.delete(scene.id);   /* a painting came through: the next refusal starts a new wait (review R4) */
  /* 0.9.0 (cheaper painting): the asking page counts it (the scene's tally, the world's paid counts) and keeps it in the store; never in the
     check's way */
  if (p.state === "done" && now.state === "done" && ours) { try { recordDone(scene, now); } catch (e) { console.warn(`${ID} | counting the painting`, e); } }
  /* independent review (M1): a draft the paid painter painted is said at once, kept on screen, on every GM page */
  if (p.state === "done" && now.state === "done" && now.draftPaid) ui.notifications.warn(draftPaidWords(scene.name, now), { permanent: true });
  /* 0.9.0 (cheaper painting, slice C): a contained fix (a floor's repaint, a flight's sheet, a benchmark's fix case) is held to its asked
     area before anything judges or lays it: the one place every kind passes through; then the same notice runs on the contained picture */
  if (p.state === "done" && now.state === "done" && now.contain && !now.contained && ours) {
    containAnswer(scene).catch(e => console.warn(`${ID} | containing the painting`, e)).then(() => { const again = scene.getFlag(ID, "paint");
      if (again?.seq === now.seq && again.contained) noticePaint(scene, { flags: { [ID]: { paint: { state: "done" } } } }); });
    return;
  }
  /* 0.9.0 (cheaper painting): a benchmark's ask is a measurement, never part of a build: its own page judges it (bench.mjs `afterBench`) and
     nothing else runs (no check, repaint, join, stairs laid, next floor or notice); a refusal for the hourly limit still waits and asks again */
  if (now.bench) {
    if (!ours) return;
    if (p.state === "done") import("./bench.mjs").then(b => b.afterBench(scene)).catch(e => console.warn(`${ID} | the benchmark's judging`, e));
    else if (p.state === "failed" && now.limit === "hour") offerMore(scene, now).catch(e => ui.notifications.error(e.message));
    return;
  }
  if (p.state === "done") {
    if (!ours && (now.stairs || now.part === "roofsheet" || now.part === "surround")) return;   /* a close-up, a roof sheet or a ground is its own page's to say */
    if (!now.stairs && now.part !== "roofsheet" && now.part !== "surround") {
      /* 0.9.0 (cheaper painting): a painting from the store or a practice one says so, and what it didn't cost */
      /* 0.9.1 (the draft painter): a draft or its stand-in says so */
      /* independent review (L2): a stored draft is free, whatever its first painting "cost" */
      const how = now.reused && now.draftMode && !now.practice ? "draft taken from the store (free)" : now.reused ? `painting taken from the store (no cost; first painted for $${(now.reused.cost || 0).toFixed(3)})` : now.practice ? "practice painting (the photograph itself, no cost)"
        : now.draftPaid ? `a draft ask painted by the PAID painter (${now.model || "image model"}, about $${(now.cost || 0).toFixed(3)}, ${Math.round(now.seconds || 0)} s)`
        : now.draftMode && now.standIn ? `stand-in (the PC's draft painter is ${now.standIn.state}: the unpainted photograph, no cost)` : now.draftMode ? `draft painting (free${draftRoundWords(now)})`
        : `painted (${now.model || "image model"}, about $${(now.cost || 0).toFixed(3)}, ${Math.round(now.seconds || 0)} s)`;
      stepNote(scene, `${scene.name}: ${how}.${ours ? " Checking it against the model..." : ""}`);
    }
    if (ours) onDone(scene, now).catch(e => { console.error(`${ID} | after the painting`, e); settle(scene, e); });
  } else if (p.state === "failed") {
    /* 0.11.1 (bug check 1): a refusal for the hourly limit is a wait, never "the painting failed" */
    if (now.limit === "hour") { if (ours) offerMore(scene, now).catch(e => ui.notifications.error(e.message)); else stepNote(scene, `${scene.name}: the bridge's painting limit for this hour is reached; the build waits for it.`); }
    else if (ours) onFailed(scene, now).catch(e => { console.error(`${ID} | after a failed painting`, e); ui.notifications.warn(`${scene.name}: the painting failed. ${now.reason}`); });
    else ui.notifications.warn(`${scene.name}: the painting failed. ${now.reason}`);
  }
}

/** 0.11.1 (review 4): a build another page of this GM's took over is looked at again every minute, and taken back once that page is closed: a
    second page opened and closed again left the build standing. */
const WATCH_MS = 60e3, watched = new Set();
function watch(scene) {
  if (watched.has(scene.id)) return; watched.add(scene.id);
  setTimeout(async () => {
    watched.delete(scene.id);
    const p = game.scenes.has(scene.id) ? scene.getFlag(ID, "paint") : null, open = () => unfinished(scene.getFlag(ID, "paint"), scene.getFlag(ID, FLAG), scene.getFlag(ID, "queue"));
    if (!p || p.bench || p.by !== game.user.id || mine(p) || !open()) return;
    if (await pageOpen(p.page)) return watch(scene);
    const now = scene.getFlag(ID, "paint"); if (now?.page !== p.page || now.seq !== p.seq) return watch(scene);
    await resume(scene).catch(e => { if (!e.gone) console.warn(`${ID} | taking ${scene.name} back`, e); });
  }, WATCH_MS);
}

/* ---------- 0.11.1: what follows an ask, in one place, live (noticePaint) and on load (`resume`) ----------
   The bug check of 0.11.0: each step was written and then the next one asked, and a page that closed in between, a check that threw or a repaint
   that failed ended the build. So every end of an ask comes through here, and each goes on with what the stored flags say is next. */
/** On the asking GM's page, a painting that came back (contained already): checked, joined or laid, then the next ask. */
async function onDone(scene, now) {
  const name = scene.name;
  if (now.stairs) {
    /* 0.4.1: a flight's close-ups came back: laid on both floors, then the next flight sent */
    let r;
    try { r = await twice(() => afterStairs(scene)); }
    catch (e) {
      if (e.gone) return;
      console.error(`${ID} | the stairs`, e); settle(scene, e);
      /* 0.4.2 (MG-3): the floors are painted without their stairs, so the plain photograph's stairs mark the squares instead */
      const marked = await layPhoto(scene, now.stairs).catch(() => null);
      /* 0.11.1 (MG-15 d): marked either way, or every load tried it again with a console line only */
      if (!marked && still(scene, now)) await scene.update({ [`flags.${ID}.paint.placed`]: [], [`flags.${ID}.paint.layFailed`]: String(e.message).slice(0, 200) }).catch(() => {});
      ui.notifications.warn(`${name}: the ${stairWords(scene, now.stairs)} couldn't be laid on the floors (${e.message}); ${marked ? "the plain picture's stairs mark their squares" : "the floors show no stairs there"}.`);
      return carryOn(scene, now);
    }
    if (!r) return;
    /* test build 4: the painter strayed outside the stairs' squares, so that flight is being painted once more; nothing is laid on yet */
    if (r.again) { stepNote(scene, `${name}: the painter went outside the squares of the ${stairWords(scene, now.stairs)}; painting them once more (try ${r.attempt} of ${TRIES}).`); return; }
    settle(scene);
    /* 0.8.2 (u-22): which floor, by how much, and which try is kept; kept on screen until the GM closes it */
    if (r.spill && r.spill.worst > r.spill.limit && r.spill.tries > 1) { const fl = id => String(scene.getFlag(ID, FLAG)?.model?.floors?.find(f => f.id === id)?.name ?? id ?? "floor").toLowerCase(), st = scene.getFlag(ID, FLAG)?.model?.stairs?.find(f => f.id === now.stairs);
      ui.notifications.warn(`${name}: the ${stairWords(scene, now.stairs)} ${spillWords(r.spill, `the ${fl(st?.lower)}`, `the ${fl(st?.upper)}`)}`, { permanent: true }); }
    stepNote(scene, `${name}: the ${stairWords(scene, now.stairs)} are painted on both floors.`);
    return carryOn(scene, now);
  }
  if (now.part === "roofsheet") {
    /* castles part 3, run 2: the roof sheet came back: kept on the scene's flag, then the level that waited for it goes on */
    try { await twice(() => afterSheet(scene)); }
    catch (e) { if (e.gone) return; console.error(`${ID} | the roof sheet`, e); settle(scene, e);
      ui.notifications.warn(`${name}: the ${floorWords(scene, now.floor)} couldn't be sent to the painter after its roof sheet (${e.message}); it keeps its plain photograph.`);
      if (!now.alone) return paintNext(scene); }
    return;
  }
  if (now.part === "surround") {
    /* 0.7.1: the ground round a framed building came back: kept, then the building in its frame is asked for */
    try { await twice(() => afterSurround(scene)); }
    catch (e) { if (e.gone) return; console.error(`${ID} | the ground round the building`, e); settle(scene, e);
      if (!still(scene, now)) return;
      const fl = scene.getFlag(ID, FLAG)?.floors?.[now.floor], bare = !fl?.frame?.surround && fl?.mapPhoto;
      /* 0.11.1 (bug check 4): a ground that couldn't be kept doesn't take its buildings with it: they are laid on its plain photograph */
      if (bare) { try { await scene.update({ [`flags.${ID}.${FLAG}.floors.${now.floor}.frame.surround`]: bareSrc(bare) }); await askLevel(scene, now);
        return ui.notifications.warn(`${name}: the painted ground of the ${floorWords(scene, now.floor)} couldn't be kept (${e.message}); its buildings are painted on the plain photograph's ground.`); } catch (e2) { if (e2.gone) return; console.warn(`${ID} | the buildings on the plain ground`, e2); } }
      ui.notifications.warn(`${name}: the building couldn't be sent to the painter after its ground (${e.message}).`);
      /* review: the floors still waiting go on all the same */
      return paintNext(scene); }
    return;
  }
  const k = `${scene.id}|${now.seq}`;
  let r;
  try { r = await twice(last => afterPaint(scene, { last })); }
  catch (e) { if (e.gone) return; console.error(`${ID} | the check after painting`, e); settle(scene, e); return checkFailed(scene, now, e); }
  if (r !== null || checking.has(k) || !still(scene, now)) return;
  /* the panel's check step ends with the check's own flag write; one that was already written goes on */
  if (scene.getFlag(ID, "paint").check) return carryOn(scene, now);
  settle(scene);
}

/** Where a painting that isn't on the map can be had from, in words. */
export const storeWords = kept => (kept ? "The painting is in the store: building it again doesn't pay for it." : "It couldn't be saved in the store either, so building it again pays for it again.");
/** 0.11.1 (review 1): nothing more is asked while the paintings paid for can't be saved: said once, and the build ends as a failed one does. */
async function notKept(scene, p) {
  ui.notifications.warn(`${scene.name}: the last painting couldn't be saved in the world's folder, so no more are paid for. Check the server's disk, then build it again.`, { permanent: true });
  await leave(scene, p); return null;
}
/** 0.11.1 (bug check 4): a check that failed twice: said truly (whether the map shows the painting), every GM page's panel learns it from the
    flag, the next building gets the last good ground, and the build goes on. A repaint's leaves the first painting kept. */
async function checkFailed(scene, p, e) {
  const why = String(e.message).slice(0, 200);
  if (!still(scene, p)) return;
  if (scene.getFlag(ID, "paint").check) return carryOn(scene, p);   /* it was checked: only what came after failed */
  if ((p.round ?? 1) >= 2 && p.first?.path) return settleFirst(scene, p, `its check failed: ${why}`);
  const fl = scene.getFlag(ID, FLAG)?.floors?.[p.floor], fr = p.part === "frame" ? frameAt(fl, p.fi ?? 0) : null, shown = !fr && bareSrc(levelOf(scene, p.floor)?.background?.src) === bareSrc(p.path);
  /* the floor's `painted` is what an upper floor is laid on: never a picture that isn't the map's size */
  const kept = shown || await inStore(p), instead = fr ? fr.surround : shown ? p.path : fl?.mapPhoto ?? null;
  await scene.update({ [`flags.${ID}.paint.check`]: { error: why, round: p.round ?? 1, at: Date.now(), ...(shown ? {} : { shown: false }), ...(kept ? {} : { stored: false }) },
    [`flags.${ID}.${FLAG}.floors.${p.floor}.painted`]: bareSrc(instead) || null, ...(fr ? { [`flags.${ID}.${FLAG}.floors.${p.floor}.frame.base`]: bareSrc(fr.surround) || null } : {}) });
  ui.notifications.warn(shown ? `${scene.name}: the check after painting failed (${why}); the painting is kept.`
    : `${scene.name}: the ${floorWords(scene, p.floor)}${fr?.count > 1 ? `'s building ${fr.fi + 1} of ${fr.count}` : ""} came back painted but couldn't be put on the map (${why}); the map shows what was there before. ${storeWords(kept)}`, { permanent: !shown });
  return carryOn(scene, p);
}

/** 0.11.1 (MG-2, bug check 5): a repaint that failed, was never answered or couldn't be checked: the first painting, on the map already, is
    kept with its own check and its doors, and the build goes on (`go`). It had thrown away the floors, buildings and stairs after it. */
async function settleFirst(scene, p, why, { go = true } = {}) {
  if (!still(scene, p)) return;
  const st = scene.getFlag(ID, FLAG), fl = st?.floors?.[p.floor], v = paintView(st, p), fr = v?.fr, first = p.first;
  const check = { ...(first.check ?? { round: 1, runs: first.runs, path: first.path }), kept: "first", repaintFailed: String(why).slice(0, 200), at: Date.now() };
  const base = fr ? bareSrc(fl?.painted) || bareSrc(fr.surround) || null : bareSrc(first.path);
  await scene.update({ [`flags.${ID}.paint.check`]: check, [`flags.${ID}.${FLAG}.floors.${p.floor}.check`]: checkOver(fl?.check, check), [`flags.${ID}.${FLAG}.floors.${p.floor}.painted`]: base,
    ...(fr ? { [`flags.${ID}.${FLAG}.floors.${p.floor}.frame.painted`]: first.path, [`flags.${ID}.${FLAG}.floors.${p.floor}.frame.base`]: base } : {}) });
  if (check.copies) tallyCopies(scene, check.copies);
  if (check.sheetRoofs) tallySheet(scene, check.sheetRoofs);
  const level = levelOf(scene, p.floor);
  try {
    if (level && base && bareSrc(level.background?.src) !== base) await level.update({ background: { ...level.toObject().background, src: `${base}?v=${p.seq}` } });   /* (a plain repaint is on the level before its check) */
    if (v && base && (!fr || fr.last)) await paintedDoors(scene, p.floor, (await loadCropped(base, v.model, null)).canvas, p.seq);
  } catch (e) { console.warn(`${ID} | the first painting's doors`, e); }
  ui.notifications.warn(`${scene.name}: the repaint failed (${why}); the first painting is kept (${check.runs ?? "?"} doubtful squares).`);
  if (go) return carryOn(scene, p);
}

/** On the asking GM's page, an ask that failed (never the hourly limit's wait, `offerMore`). `again` false: nothing is asked a second time (a
    page that finds the failure on load); `stop`: nothing after it is asked either (the hour never allowed it). Told once (`told`, its seq). */
const failing = new Set();
async function onFailed(scene, p, { again = true, stop = false } = {}) {
  const k = `${scene.id}|${p.seq}`; if (failing.has(k)) return; failing.add(k);
  try {
    /* castles part 3, run 2: a roof sheet that failed: the castle's roofs are laid from the swatch's plain photograph instead, and the level
       goes on (a hand-made sheet's failure is only said) */
    if (p.part === "roofsheet" && !p.alone && !stop) {
      try { return await sheetFailed(scene, p); } catch (e) { if (e.gone) return; ui.notifications.warn(`${scene.name}: the ${floorWords(scene, p.floor)} couldn't be sent to the painter after its roof sheet failed (${e.message}); it keeps its plain photograph.`); return paintNext(scene); }
    }
    /* the floors are painted without their stairs (0.4.1), so a failed flight must still be laid on (0.4.2, code review MG-3): the best
       sheet of its earlier tries (painted and paid for); with none, its first failure is asked once more (not after the 15-minute expiry,
       when no painter is there to answer); failing that, the plain photograph's own stairs mark its squares. Then the next flight. */
    if (p.stairs) { if (!p.stopped) ui.notifications.warn(`${scene.name}: the ${stairWords(scene, p.stairs)} weren't painted. ${p.reason}`); await stairsFailed(scene, p, { again }); return stop ? leave(scene, p) : carryOn(scene, p); }
    if ((p.round ?? 1) >= 2 && p.first?.path) { await settleFirst(scene, p, p.stopped ? "the hourly limit never allowed it" : p.reason ?? "no picture", { go: !stop }); return stop ? leave(scene, p) : undefined; }
    if (!p.stopped) ui.notifications.warn(`${scene.name}: the painting failed. ${p.reason}`);
    await leave(scene, p);
  } finally { failing.delete(k); }
}
/** A first painting that failed ends the asks (0.4.0: with no painter answering, every later floor would fail the same way): what won't be
    painted is said, the buildings of that floor show their plain photographs (0.11.1, bug check 5's relative: their walls stood on painted
    open ground), and the flights not painted are marked with the photograph's stairs. */
async function leave(scene, p) {
  if (still(scene, p)) p = scene.getFlag(ID, "paint");   /* (review 2: as it stands now: a repaint just settled has its check, and its first painting stays) */
  const q = scene.getFlag(ID, "queue"), ours = q?.by === game.user.id && !!q.rev && p.queue === q.rev, floors = ours ? q.floors ?? [] : [], flights = ours ? q.stairs ?? [] : [];
  if (still(scene, p)) await scene.update({ [`flags.${ID}.paint.told`]: p.seq }).catch(() => {});
  if (p.part === "frame") { const n = await layPhotos(scene, p, (p.fi ?? 0) + (p.check ? 1 : 0)).catch(e => { console.warn(`${ID} | the buildings' photographs`, e); return 0; });
    if (n) ui.notifications.warn(`${scene.name}: ${n} building(s) on the ${floorWords(scene, p.floor)} show their plain photograph.`); }
  if (!floors.length && !flights.length) return;
  ui.notifications.warn(`${scene.name}: ${[floors.length ? `${floors.length} more floor(s)` : "", flights.length ? `the close-ups of ${flights.length} flight(s) of stairs` : ""].filter(Boolean).join(" and ")} were waiting to be painted and are not sent.${p.expired ? " If the painting still comes, the build goes on." : ""}`);
  for (const id of flights) await layPhoto(scene, id).catch(e => console.warn(`${ID} | the stairs' photograph`, e));
  /* (an ask nobody answered in time keeps its queue: a painting that comes late is taken, and its build goes on) */
  if (!p.expired && scene.getFlag(ID, "queue")?.rev === q.rev) await scene.update({ [`flags.${ID}.queue`]: foundry.data.operators.ForcedDeletion.create() }).catch(() => {});
}
/** 0.11.1: the buildings of a floor from frame `fi` on that won't be painted, laid from their plain photographs as their paintings would be. */
async function layPhotos(scene, p, fi) {
  let n = 0;
  for (;; fi++) {
    const st = scene.getFlag(ID, FLAG), v = paintView(st, { ...p, fi }); if (!v?.fr?.surround || !still(scene, p)) return n;
    const { canvas } = await loadCropped(v.fr.photo, v.place, v.pad);
    const blob = await new Promise((ok, no) => canvas.toBlob(b => b ? ok(b) : no(new Error("The browser couldn't crop the photograph.")), "image/jpeg", 0.92));
    const src = await upload(blob, `${scene.id}-${p.floor}-plain-${fi}-${p.seq}.jpg`), roofs = v.fr.last ? roofLay(st, v.model, v.whole) : null;
    const joined = await joinFrame(scene, v.model, v.fr, src, p.seq, { tight: (!!v.model.site || !!v.fr.R?.up) && v.whole.outside === "below", roofs, floor: v.whole }), level = levelOf(scene, p.floor);
    if (level) await level.update({ background: { ...level.toObject().background, src: `${joined.path}?v=${p.seq}` } });
    await scene.update({ [`flags.${ID}.${FLAG}.floors.${p.floor}.painted`]: joined.path, [`flags.${ID}.${FLAG}.floors.${p.floor}.frame.base`]: joined.path });
    n++;
  }
}
/** What follows an ask that is settled: the next building on its floor, else the next floor or flight of its build. Never throws. A build left
    for more than a day asks for nothing by itself: the GM is told, once. */
async function carryOn(scene, p) {
  if (!still(scene, p)) return null;
  const fr = p.part === "frame" ? frameAt(scene.getFlag(ID, FLAG)?.floors?.[p.floor], p.fi ?? 0) : null;
  if (tooOld(p) && ((fr && !fr.last) || queued(scene, p))) return leftOff(scene, p);
  if (fr && !fr.last) {
    try {
      await twice(() => requestPaint(scene, p.floor, { size: p.size, queue: p.queue ?? null, fi: fr.fi + 1, ...modeOf(p), link: { from: p.seq } }));
      stepNote(scene, `${scene.name}: now building ${fr.fi + 2} of ${fr.count} on the ${floorWords(scene, p.floor)}.`); return p.floor;
    } catch (e) {
      if (e.gone) return null;
      if (e.noStore) return notKept(scene, p);
      const n = await layPhotos(scene, p, fr.fi + 1).catch(() => 0);
      ui.notifications.warn(`${scene.name}: the next building on this floor couldn't be sent to the painter (${e.message})${n ? `; ${n} building(s) show their plain photograph` : ""}.`);
    }
  }
  return paintNext(scene).catch(e => { console.warn(`${ID} | the next floor`, e); ui.notifications.warn(`${scene.name}: the next floor couldn't be sent to the painter (${e.message}).`); return null; });
}
/** Whether the scene's queue is this ask's build's and still holds something. */
const queued = (scene, p) => { const q = scene.getFlag(ID, "queue"); return !!(q?.rev && q.by === game.user.id && p.queue === q.rev && (q.floors?.length || q.stairs?.length)); };
async function leftOff(scene, p) {
  if (p.told === p.seq) return null;
  await scene.update({ [`flags.${ID}.paint.told`]: p.seq });
  ui.notifications.warn(`${scene.name}: its painting was left unfinished more than a day ago, so nothing more is asked by itself. Build it again to finish it: what is painted already comes from the store at no cost.`, { permanent: true });
  return null;
}
/** The look's major findings by name, for the repaint's notice: "chest, bed moved, table missing" (a moved piece once, as moved). Pure. */
export function foundWords(lk) { return [...lk.added.filter(x => x.major).map(x => (x.moved ? `${x.what} moved` : x.what)), ...lk.missing.filter(x => x.major && !x.moved).map(x => `${x.what} missing`)].join(", "); }
/** "ground floor", "first storey": a floor's name in a notice. */
function floorWords(scene, id) { const n = String(scene.getFlag(ID, FLAG)?.model?.floors?.find(f => f.id === id)?.name ?? id).toLowerCase().replace(/^the /, ""); return /floor|storey|walk|cell|top|roof|crypt/.test(n) ? n : `${n} floor`; }

/* ---------- the check after painting, with at most one repaint (design doc, "A check after painting") ---------- */
/** What a painting ask is judged in: its floor, or its building's frame (0.8.0: `p.fi` names which one), seen through the frame's own
    squares with the frame's pad (0.7.1: a framed building is judged in its frame, as any building is). Null when the floor is gone.
    0.9.0 (cheaper painting): shared by `afterPaint` and the painter benchmark (bench.mjs). */
export function paintView(st, p) {
  const model = st?.model, whole = model?.floors.find(f => f.id === p.floor), fr = p.part === "frame" ? frameAt(st?.floors?.[p.floor], p.fi ?? 0) : null;
  if (!whole) return null;
  const view = fr ? framed(model, whole, fr.R) : null;
  return { model, whole, fr, place: view?.place ?? model, floor: view?.floor ?? whole, pad: fr ? fr.pad : st?.floors?.[p.floor]?.pad ?? null };
}
/** The check's two judges of a painting's pixels `px`: the pixel check, and the vision model's look (0.2.0, bridge 0.8.0 on), which sees
    pieces added beside listed ones and pieces moved, which the pixels can't. A look that failed, wasn't read or came from no bridge counts
    as no look (`none` says why): it neither passes nor fails the painting. 0.9.0 (cheaper painting): shared with the painter benchmark. */
export function judgeBoth(place, floor, px, p, pad) {
  const j = judgePixels(place, floor, px);
  let lk = null;
  if (p.look?.text) { try { lk = judgeLook(place, floor, p.look.text, pad ?? padTo(place)); } catch (e) { lk = { added: [], missing: [], major: 0, error: `couldn't be read (${e.message})` }; } }
  const looked = !!lk && !lk.error, major = looked ? lk.major : 0;
  const none = looked ? null : lk?.error ? `the look's answer ${lk.error.replace(/^The look's answer /, "")}` : p.look?.failed ? `the look failed: ${String(p.look.failed).slice(0, 200)}` : p.draftMode ? "no look (a draft is never looked at)" : p.practice ? "no look (a practice painting is never looked at)" : "no look (a bridge before 0.8.0)";
  return { j, lk, looked, major, none };
}

/** 0.9.0 (cheaper painting, slice C, R7): the kinds of finding that earn the one repaint: doubtful squares in runs (`squares`, the pixel
    check's needsRepaint), and the look's major findings by sort: an added piece or a second copy (`added`), a listed piece away from its
    place (`moved`), a listed piece missing (`missing`). All true is the rule before slice C; the painter benchmark's numbers will set it. */
export const REPAINT_FOR = { squares: true, added: true, moved: true, missing: true };
/** The look's major findings by kind of repaint: `{ added, moved, missing }` (a moved piece counted once, as moved). Pure. */
export function repaintKinds(lk, looked = true) {
  if (!looked || !lk) return { added: 0, moved: 0, missing: 0 };
  return { added: lk.added.filter(x => x.major && !x.moved).length, moved: lk.added.filter(x => x.major && x.moved).length, missing: lk.missing.filter(x => x.major && !x.moved).length };
}
/** Whether a judged painting earns the repaint under REPAINT_FOR (`R`). With every kind on it is literally the rule before slice C,
    `needsRepaint(j) || major > 0` (review C10: judgeLook's `major` is the sum of the three kinds, mk-9 checks it on real answers). Pure. */
export function wantsRepaint(j, lk, looked, R = REPAINT_FOR) {
  if (R.squares && R.added && R.moved && R.missing) return needsRepaint(j) || (looked && lk ? lk.major : 0) > 0;
  const k = repaintKinds(lk, looked);
  return (R.squares && needsRepaint(j)) || (R.added && k.added > 0) || (R.moved && k.moved > 0) || (R.missing && k.missing > 0);
}
/** The round-2 fix a judged painting asks for, from the model only: the spots to edit (the pixel check's runs, `fixSpots`, and the look's
    findings, `lookSpots`), the major missing pieces with their room, and `asked`, the pieces the repaint may move or paint back (every other
    listed piece's pixels may not change). `pad` the photograph's (padTo when none). Shared by `afterPaint` and the painter benchmark's fix
    cases (bench.mjs `fixes`), so both send the very same ask. Pure. */
export function fixOf(place, floor, j, lk, looked, pad = null) {
  const pd = pad ?? padTo(place), spots = [...fixSpots(place, floor, j.flagged, pd), ...(looked ? lookSpots(place, floor, lk, pd) : [])];
  const missing = (looked ? lk.missing : []).filter(m => m.major).map(m => ({ ...m, zone: roomAt(floor, m.pct.x / 100 * pd.cols - pd.ox, m.pct.y / 100 * pd.rows - pd.oy)?.id }));
  /* the pieces the repaint is asked to move or paint back: their pixels may change, every other listed piece's may not */
  const asked = [...new Set([...missing.map(m => m.piece), ...spots.filter(x => x.moved).map(x => x.piece), ...spots.flatMap(x => x.near ?? [])].filter(Boolean))];
  return { spots, missing, asked };
}
/** After the repaint, whether the build keeps the first painting: `first` round 1's `{ runs, score, looked }`, `now` the repaint's `{ runs,
    score, looked, counted, lost }` (`lost` the listed pieces it changed unasked). When both were looked at, by the score (a counted repaint
    decides alone, 0.8.3); else by the doubtful squares; each lost piece weighs CHANGE.lost unless counted. Shared with the benchmark. Pure. */
export function keepsFirst(first, now) {
  const both = !!now.looked && !!first?.looked, counted = both && !!now.counted;   /* one build asks both rounds the same way: a counted repaint had a counted first */
  const worse = counted ? 0 : CHANGE.lost * (now.lost || 0);
  return both ? first.score < now.score + worse : first.runs < now.runs + worse;
}

const checking = new Set();
/** On the asking GM's page: crops a padded painting back to the map, judges it against the model, keeps it or asks for the one repaint,
    and after a repaint keeps the better of the two. Returns what it did, or null when it isn't this page's to do. */
/* 0.11.1: `last` (the second try, `twice`): a join that fails no longer throws: the painting is kept, the map keeps what it showed, and the
   buildings and floors after it go on */
export async function afterPaint(scene, { last = false } = {}) {
  const p = scene.getFlag(ID, "paint"), k = `${scene.id}|${p?.seq}`;
  if (p?.state !== "done" || p.round == null || p.check || p.bench || !mine(p) || checking.has(k)) return null;   /* asks from before 0.1.1 carry no round and aren't checked; a benchmark's are judged by bench.mjs */
  /* 0.9.0 (slice C, review C1): a contained ask's raw answer is never judged or laid: noticePaint's run again on the contained picture does it */
  if (p.contain && !p.contained) return null;
  checking.add(k);
  try {
    /* 0.8.0: a site's floor has a frame a building (frameAt): `p.fi` names which one this painting is */
    const st = scene.getFlag(ID, FLAG), v = paintView(st, p);
    if (!v) return null;
    const { model, whole, fr, place, floor, pad } = v;
    const { canvas, px, cropped } = await loadCropped(p.path, place, pad);
    let path = p.path;
    if (cropped) {
      const blob = await new Promise((ok, no) => canvas.toBlob(b => b ? ok(b) : no(new Error("The browser couldn't crop the painting.")), "image/jpeg", 0.92));
      path = await upload(blob, `${scene.id}-${p.floor}-paint-${p.seq}-map.jpg`);
    }
    /* a painting checked long after it came back (its GM's page was away) is judged and kept, never repainted unasked */
    const fresh = freshAnswer(p);   /* 0.11.1 (MG-12): on the server's clock, never the answering page's own */
    const { j, lk: raw, looked, major: rawMajor, none } = judgeBoth(place, floor, px, p, pad), round = p.round ?? 1;
    /* 0.9.0 (slice C, review C2): a contained repaint's look was made on the raw answer; inside its rectangles that is the picture, outside
       them the picture is the first painting, whose own look speaks there (mask.mjs `heldLook`) */
    const lk = lookOfHeld(p, raw, looked), major = lk === raw ? rawMajor : lk.major;
    /* 0.9.0 (cheaper painting, slice C): the kinds of finding that earn a repaint (REPAINT_FOR); all of them, today's rule */
    /* 0.9.1 (the draft painter): a draft is never repainted: free, for test runs, never a final */
    const again = wantsRepaint(j, lk, looked) && round < 2 && fresh && !p.draftMode;
    /* after the repaint, the better of the two is kept: a counted piece weighs as much as four doubtful squares */
    const score = j.runs + 4 * major;   /* compared by the look only when both paintings had one (keepsFirst) */
    /* 0.2.0 live: the repaint wiped four listed pieces it wasn't asked to touch, and the look on it saw only one. So the repaint is also
       compared with the first painting pixel by pixel (`changedPieces`; round 1's `path` is already cropped to the map): each listed
       piece that changed and wasn't asked to move, come back or stay beside a cleared spot weighs CHANGE.lost in the repaint's score,
       unless the look already counted it missing */
    let lost = [], compared = null;
    if (round >= 2 && p.first?.path) {
      try {
        const { px: was } = await loadCropped(p.first.path, place, null), asked = new Set(p.first.asked ?? []), seen = new Set(looked ? lk.missing.filter(m => m.major).map(m => m.piece) : []);
        compared = changedPieces(place, floor, was, px); lost = compared.pieces.filter(x => x.changed && !asked.has(x.id) && !seen.has(x.id));
      } catch (e) { compared = { error: String(e.message).slice(0, 200) }; }
    }
    /* 0.8.3 live (the four-floor house and the smithy): a repaint the count scored better (58 to 46, 25 to 12) was thrown out for a small
       chest and a chair, a bedside table twice, whose pixels changed: the count looks at every room piece by piece and names what is gone,
       so when both paintings were counted it decides alone, and the pixel comparison weighs only when it didn't */
    const keepFirst = round >= 2 && p.first?.path && keepsFirst(p.first, { runs: j.runs, score, looked, counted: !!lk?.counted, lost: lost.length }), keep = keepFirst ? p.first.path : path;
    /* castles part 3, run 2: the level's roofs laid from the roof sheet, once its last frame is joined (`roofLay`) */
    const roofs = fr?.last ? roofLay(st, model, whole) : null;
    const check = { ...(model.open ? { open: true } : {}), ...(p.draftMode && !p.practice ? { draft: { round: p.draft?.round ?? null, ...(p.standIn || p.draftPaid || p.draft?.round?.again ? {} : voteOf(p.draft, !!p.draftVote)) }, ...(p.standIn ? { standIn: p.standIn } : {}), ...(p.draftPaid ? { draftPaid: true, cost: +p.cost || 0, model: p.model ?? "" } : {}) } : {}), ...(fr?.R?.copies?.length ? { copies: fr.R.copies.length } : {}), ...(roofs?.list.length ? { sheetRoofs: roofs.list.length } : {}), round, flagged: j.flagged.length, runs: j.runs, allowed: LIMITS.allowed, likeWall: j.likeWall, squares: j.squares, path, kept: keepFirst ? "first" : "this", at: Date.now(),
      spots: j.flagged.slice(0, 40).map(q => [q.x, q.y]), score,
      look: looked ? { major, added: lk.added.map(x => ({ what: x.what, zone: x.zone, area: x.area, furniture: x.furniture, major: x.major, same: x.same, pct: x.pct, ...(x.drift ? { drift: x.drift } : {}), ...(x.piece ? { piece: x.piece, moved: !!x.moved } : {}) })), missing: lk.missing, cost: p.look.cost ?? 0, ...(lk.held ? { held: lk.held } : {}) }
        : { none },
      ...(round >= 2 && p.first ? { first: p.first, compared: compared?.error ? compared : { median: compared?.median, limit: compared?.limit, changed: (compared?.pieces ?? []).filter(x => x.changed).map(x => ({ id: x.id, diff: x.diff })) }, lost: lost.map(x => x.label) } : {}) };
    /* 0.7.1: a framed building's painting is shown laid on the ground round it (joinFrame); `joined` keeps the last joined picture */
    let joined = null;
    if (!still(scene, p)) return null;   /* 0.11.1 (MG-9): another ask took the scene: nothing of this one is shown or written */
    const base = fr ? bareSrc((round >= 2 && st.floors[p.floor].painted) || fr.surround) || null : null;   /* what the map shows without this frame's join */
    const level = levelOf(scene, p.floor), put = async src => { if (level && still(scene, p)) await level.update({ background: { ...level.toObject().background, src } }); }, show = async f => {
      /* castles part 2, slice D: a roof painted for a level nearer it is laid darker by the storeys it lies further down here (frame.mjs `roofHome`) */
      if (fr) { const home = roofHome(model, whole, fr.R); joined = await joinFrame(scene, model, fr, f, p.seq, { tight: (!!model.site || !!fr.R?.up) && whole.outside === "below", dim: home?.storeys ? { f: home.dim, box: home.here } : null, roofs, floor: whole }); await put(`${joined.path}?v=${p.seq}`); return; }
      const src = f === p.path ? `${f}?v=${p.seq}` : f; if (level?.background?.src !== src) await put(src); };
    const doors = j.likeWall ? ` ${j.likeWall} door or window square(s) look like solid wall.` : "";
    /* this painting (cropped) goes on the level now, so the map is right whatever happens to a repaint */
    try { await show(keep); }
    catch (e) {
      if (!last || !fr) throw e;
      console.error(`${ID} | joining the painting`, e); joined = null; check.joinFailed = String(e.message).slice(0, 200); delete check.copies; delete check.sheetRoofs;
      ui.notifications.warn(`${scene.name}: the painting${fr.count > 1 ? ` of building ${fr.fi + 1} of ${fr.count}` : ""} couldn't be laid on the map (${e.message}); the map shows what was there before. ${storeWords(await inStore(p))}`, { permanent: true });
    }
    if (!still(scene, p)) return null;
    if (again) {
      const { spots, missing, asked } = fixOf(place, floor, j, lk, looked, pad);
      try {
        /* the new ask replaces the paint flag whole; round 1's check travels in `first`. The repaint edits this painting (as it came back,
           uncropped, so its shape matches the ask) at the flagged spots: a fresh painting of the photograph made new mistakes (0.1.1 live) */
        await requestPaint(scene, p.floor, { size: p.size, round: 2, queue: p.queue ?? null, fi: p.fi ?? 0, ...modeOf(p), link: { from: p.seq, also: { [`flags.${ID}.${FLAG}.floors.${p.floor}.painted`]: joined?.path ?? base ?? path, ...(fr ? { [`flags.${ID}.${FLAG}.floors.${p.floor}.frame.painted`]: path } : {}) } }, first: { path, runs: j.runs, score, looked, asked, check: { ...check, kept: "repainting" } }, fix: { src: p.path, spots, missing } });
        const what = [needsRepaint(j) ? `${j.runs} squares of bare floor came back with something painted on them` : "", major ? `the look found ${major} piece(s) added, moved or missing (${foundWords(lk)})` : ""].filter(Boolean).join(", and ") || "the painting needs fixing";
        ui.notifications.warn(`${scene.name}: ${what}. Asking the painter to fix those spots (${p.practice ? "practice, no cost" : p.draftMode ? "a draft, no cost" : `about ${(p.cost || (p.size === "2K" ? 0.05 : 0.034)).toFixed(3)} dollars`}).${doors}`);
        return { repainting: true, ...check };
      } catch (e) { if (e.gone) return null; check.repaintFailed = String(e.message).slice(0, 200); }
    }
    /* 0.8.2: a copy on the floor too, since a building's stairs ask replaces the paint flag whole and its check went with it (live, the smithy) */
    await scene.update({ [`flags.${ID}.paint.check`]: check, [`flags.${ID}.${FLAG}.floors.${p.floor}.check`]: checkOver(st?.floors?.[p.floor]?.check, check), [`flags.${ID}.${FLAG}.floors.${p.floor}.painted`]: joined?.path ?? base ?? keep, ...(fr ? { [`flags.${ID}.${FLAG}.floors.${p.floor}.frame.painted`]: keep, [`flags.${ID}.${FLAG}.floors.${p.floor}.frame.base`]: joined?.path ?? base } : {}) });
    /* castles part 3: the copies of a tower set laid with the master's kept painting, in the scene's tally (no ask, no cost) */
    if (check.copies) tallyCopies(scene, check.copies);
    /* castles part 3, run 2: and the roofs laid from the roof sheet (no ask, no cost) */
    if (check.sheetRoofs) tallySheet(scene, check.sheetRoofs);
    /* 0.8.0: a site's next building on this floor is painted now, laid on this join; the doors and the next floor wait for the last one */
    if (fr && !fr.last) {
      if (!check.joinFailed) stepNote(scene, `${scene.name}: building ${fr.fi + 1} of ${fr.count} on this floor is painted and laid on the ground (${j.runs} doubtful squares).`);
      await carryOn(scene, p); return check;
    }
    /* 0.3.1: the doors Foundry draws take their colour from the painting that was kept (doors.mjs) */
    try { const kept = joined ? joined.canvas : fr ? (await loadCropped(base, model, null)).canvas : keepFirst ? (await loadCropped(p.first.path, place, null)).canvas : canvas; await paintedDoors(scene, p.floor, kept, p.seq); }
    catch (e) { console.warn(`${ID} | the door picture`, e); ui.notifications.warn(`${scene.name}: the doors keep Foundry's own picture (${e.message}).`); }
    /* 0.4.0: the next floor waiting to be painted, now this one is settled */
    await carryOn(scene, p);
    if (check.repaintFailed) { ui.notifications.warn(`${scene.name}: ${j.runs} doubtful squares${major ? ` and ${major} piece(s) added, moved or missing` : ""}, and the repaint couldn't be asked (${check.repaintFailed}); this painting is kept.${doors}`); return check; }
    const lookWords = looked ? (major ? ` The look found ${major} piece(s) added, moved or missing.` : " The look found nothing added, moved or missing.") : ` (${check.look.none}.)`;
    const lostWords = lost.length ? ` It changed ${lost.map(x => x.label).join(", ")} without being asked, each counted as ${CHANGE.lost / 4} pieces lost.` : compared?.error ? ` (The repaint couldn't be compared with the first painting: ${compared.error}.)` : "";
    /* 0.14.0: a plain ending is on the card; one with something to look at is still said */
    const tell = doors || needsRepaint(j) ? (_, words) => ui.notifications.warn(words) : !looked && !p.practice && !p.draftMode ? (_, words) => ui.notifications.info(words) : stepNote;
    if (model.open) stepNote(scene, `${scene.name}: the ${p.practice ? "practice picture" : p.draftMode ? "draft" : "painting"} is on the map. Open ground is painted whole and nothing counts its leaves, so give it a look yourself.`);   /* 0.21.1 */
    else if (p.draftMode && !p.practice) tell(scene, `${scene.name}: the ${p.standIn ? "stand-in" : p.draftPaid ? "painting (a draft ask the paid painter painted)" : "draft"} is kept (${j.runs} doubtful squares${needsRepaint(j) ? `, over the ${LIMITS.allowed} allowed` : ""}); a draft is never repainted.${doors}`);
    else if (round >= 2) ui.notifications[lost.length || keepFirst ? "warn" : "info"](`${scene.name}: the repaint has ${j.runs} doubtful squares and ${major} piece(s) added, moved or missing, against ${p.first?.runs ?? "?"} squares before.${lostWords} Kept the ${keepFirst ? "first" : "second"} painting.${doors}`);
    else if (needsRepaint(j) || major) ui.notifications.warn(`${scene.name}: ${j.runs} doubtful squares.${lookWords} This painting came back over an hour ago, or before the world was last started, so it is kept without a repaint (paint it again from the API if you want).${doors}`);
    else tell(scene, `${scene.name}: the painting matches the model (${j.runs} doubtful squares, up to ${LIMITS.allowed} allowed).${lookWords}${doors}`);
    return check;
  } finally { checking.delete(k); }
}

/* ---------- castles part 3, run 2: castle roofs from one painted sheet (roofsheet.mjs) ---------- */
/** The roofs a level lays from its place's roof sheet at its last frame's join: { src, pad, place, list } (`src` the sheet's painting,
    or its plain photograph when the sheet failed), or null when the level has none or the sheet isn't on the flag. */
export function roofLay(st, model, floor) {
  const list = sheetRoofs(model, floor); if (!list.length) return null;
  const e = Object.values(st?.sheets ?? {})[0]; if (!e?.photo) return null;
  return { src: (e.painted ?? e.photo).split("?")[0], pad: e.pad, place: swatchPlace(e.sheet), list, from: e.painted ? "sheet" : "photo" };
}
const sheeting = new Set();
/** On the asking GM's page, when a roof sheet came back: its painting kept on the scene's flag (`sheets.<id>.painted`), then the level that
    waited for it asked again (it now goes on to its frames); a hand-made sheet (`alone`) only says where it is. */
export async function afterSheet(scene) {
  const p = scene.getFlag(ID, "paint"), k = `${scene.id}|${p?.seq}`;
  if (p?.state !== "done" || p.part !== "roofsheet" || !mine(p) || sheeting.has(k)) return null;
  sheeting.add(k);
  try {
    const was = scene.getFlag(ID, FLAG)?.sheets?.[p.sheet];
    if (was?.painted !== p.path) await scene.update({ [`flags.${ID}.${FLAG}.sheets.${p.sheet}.painted`]: p.path, [`flags.${ID}.${FLAG}.sheets.${p.sheet}.key`]: p.key ?? null, [`flags.${ID}.${FLAG}.sheets.${p.sheet}.seq`]: p.seq });
    const how = p.reused ? "taken from the store" : p.practice ? "a practice stand-in" : p.standIn ? "a stand-in (the PC's draft painter didn't paint it)" : p.draftPaid ? "painted by the paid painter (a draft ask)" : p.draftMode ? "a draft" : "painted";
    if (p.alone) { ui.notifications.info(`${scene.name}: the roof sheet is ${how}: ${p.path}`); return { path: p.path }; }
    stepNote(scene, `${scene.name}: the roof sheet is ${how}; every roof of the castle is laid from it at no cost.`);
    await askLevel(scene, p);
    return { path: p.path };
  } finally { sheeting.delete(k); }
}
/** The level a roof sheet or its ground was asked for, asked now that it is in. */
const askLevel = (scene, p) => requestPaint(scene, p.floor, { size: p.size, queue: p.queue ?? null, ...modeOf(p), link: { from: p.seq } });
/** A roof sheet that failed: marked failed (the roofs are laid from its plain photograph), the level asked again. */
async function sheetFailed(scene, p) {
  await scene.update({ [`flags.${ID}.${FLAG}.sheets.${p.sheet}.failed`]: String(p.reason ?? "failed").slice(0, 200) });
  ui.notifications.warn(`${scene.name}: the roof sheet couldn't be painted (${p.reason ?? "no picture"}); the roofs are laid from its plain photograph (a castle built again asks for it again).`);
  return askLevel(scene, p);
}

/** Castles part 3, run 2 (api.roof.sheet): asks one roof sheet on its own, on the "Roof sheets" scene (writer.mjs `sheetScene`), so the
    planner can pay for one and judge it before a castle: `means` and `condition` name the sheet (roofsheet.mjs `sheetFor`); `fresh` paints
    it again in place of the stored one (the only way: a castle's "Paint fresh" never repaints the shared sheet); `size`, `practice`,
    `batch`, `model` as a build's. Waits for the answer (`wait`, up to 50 minutes) and returns { sheet, scene, path, key, from } (`from`
    "store", "practice" or "painted"), or the ask's seq without `wait`. */
export async function roofSheetAlone({ means = "comfortable", condition = "kept", size = null, fresh = false, practice = null, draft = null, batch = false, model = null, wait = true } = {}) {
  const sheet = sheetFor(means, condition), scene = await sheetScene(sheet), busy = scene.getFlag(ID, "paint");
  if (busy?.state === "waiting" && !stale(busy)) throw new Error("A roof sheet is still being painted; wait for it to finish.");
  const { worldModel } = await import("./store.mjs");
  const seq = await requestSheet(scene, sheet.id, { size: size ?? game.settings.get(ID, "paintSize"), fresh, practice, draft, batch, model: model ?? worldModel(), alone: true });
  if (!wait) return { sheet: sheet.id, scene: scene.id, seq };
  const t0 = Date.now();
  for (;;) {
    const p = scene.getFlag(ID, "paint");
    if (p?.seq === seq && p.state === "failed" && p.limit !== "hour") throw new Error(`The roof sheet failed: ${p.reason ?? "no picture"}`);
    const e = scene.getFlag(ID, FLAG)?.sheets?.[sheet.id];
    if (p?.seq === seq && p.state === "done" && e?.painted === p.path) return { sheet: sheet.id, scene: scene.id, path: p.path, key: p.key ?? null, from: p.reused ? "store" : p.practice ? "practice" : p.standIn ? "stand-in" : p.draftPaid ? "paid-draft" : p.draftMode ? "draft" : "painted", cost: p.cost ?? 0, model: p.model ?? "" };
    if (Date.now() - t0 > 50 * 60e3) throw new Error("No roof sheet came back in 50 minutes.");
    await new Promise(r => setTimeout(r, 1000));
  }
}

/** Castles part 3, run 2 (api.roof.mock): a castle scene's levels with their roofs laid from a sheet picture, without a paid painting:
    `src` a picture of the swatch's map (16 by 14 squares, no padding; by default the scene's own sheet, painted or its photograph), laid
    on each level's current picture (its painting, else its photograph). Uploads each and returns { <floor>: path }; `show` also puts it on
    the level. */
export async function roofMock(sceneOrId, { src = null, show = false } = {}) {
  const scene = typeof sceneOrId === "string" ? game.scenes.get(sceneOrId) : sceneOrId, st = scene?.getFlag(ID, FLAG), model = st?.model, sh = sheetOfPlace(model);
  if (!sh) throw new Error("That scene's roofs aren't laid from a roof sheet (only a castle's are).");
  const e = st.sheets?.[sh.id], from = src ?? e?.painted ?? e?.photo; if (!from) throw new Error("That scene has no roof sheet picture: give one as `src`.");
  const { canvas: sheet } = await loadCropped(from.split("?")[0], swatchPlace(sh), src ? null : e.pad), out = {};
  const load = u => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => no(new Error(`The picture ${u} couldn't be loaded.`)); i.src = u; });
  for (const f of model.floors) {
    const list = sheetRoofs(model, f); if (!list.length) continue;
    const base = await load(String(st.floors?.[f.id]?.painted ?? st.floors?.[f.id]?.mapPhoto ?? st.floors?.[f.id]?.photo).split("?")[0]);
    const c = document.createElement("canvas"); c.width = base.width; c.height = base.height; const g = c.getContext("2d"); g.drawImage(base, 0, 0);
    layRoofs(g, c.width / model.cols, sheet, list, (w, h) => { const q = document.createElement("canvas"); q.width = w; q.height = h; return q; }, st.light ?? "se");
    const blob = await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error("The browser couldn't make the picture.")), "image/jpeg", 0.92));
    out[f.id] = await upload(blob, `${scene.id}-${f.id}-roofmock-${Date.now().toString(36)}.jpg`);
    if (show) { const level = levelOf(scene, f.id); await level.update({ background: { ...level.toObject().background, src: out[f.id] } }); }
  }
  return out;
}

/* ---------- 0.7.1: the framed painting (frame.mjs) ---------- */
const surrounding = new Set();
/** On the asking GM's page, when the ground round a framed building came back: crops it to the map, keeps it on the floor's frame, and asks
    for the building in its frame. */
export async function afterSurround(scene) {
  const p = scene.getFlag(ID, "paint"), k = `${scene.id}|${p?.seq}`;
  if (p?.state !== "done" || p.part !== "surround" || p.bench || !mine(p) || surrounding.has(k)) return null;
  surrounding.add(k);
  try {
    const st = scene.getFlag(ID, FLAG), fr = st?.floors?.[p.floor]?.frame;
    if (!fr) return null;
    const { canvas } = await loadCropped(p.path, st.model, fr.aroundPad);
    const blob = await new Promise((ok, no) => canvas.toBlob(b => b ? ok(b) : no(new Error("The browser couldn't crop the painting.")), "image/jpeg", 0.92));
    const path = await upload(blob, `${scene.id}-${p.floor}-around-${p.seq}.jpg`);
    if (!still(scene, p)) return null;
    await scene.update({ [`flags.${ID}.${FLAG}.floors.${p.floor}.frame.surround`]: path });
    /* independent review (L2): a draft's ground is drafted; a stand-in is the photograph */
    stepNote(scene, `${scene.name}: ${p.standIn ? "the photograph stands in for the ground round the building (the PC's draft painter didn't paint it)" : p.draftMode && !p.practice && !p.draftPaid ? "the ground round the building is drafted" : "the ground round the building is painted"}; now the building itself.`);
    await askLevel(scene, p);
    return { path };
  } finally { surrounding.delete(k); }
}

/** Lays a framed building's painting (`src`, cropped to the frame) on the ground round it, at the frame's exact squares, its edges blended
    into the ground over BLEND squares (none along the map's own edge). Uploads it; returns `{ canvas, path }`. */
export async function joinFrame(scene, model, fr, src, seq, { tight = false, dim = null, roofs = null, floor = null } = {}) {
  const load = u => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => no(new Error(`The picture ${u} couldn't be loaded.`)); i.src = u; });
  if (!fr.surround) throw new Error("The ground round the building isn't painted yet.");
  const [ground, inner] = await Promise.all([load(fr.surround), load(src)]);
  /* 0.8.0: on a site the joined picture takes the buildings' own sharpness (a frame's pixels a square), up to 4096 across, and the painted
     ground is drawn up to it, so a wide farm's buildings aren't shrunk to the ground's 1K */
  const R = fr.R, sharp = model.site ? Math.min(4096 / model.cols, Math.max(ground.width / model.cols, inner.width / R.w)) : ground.width / model.cols;
  const s = sharp, c = document.createElement("canvas"); c.width = Math.round(model.cols * s); c.height = Math.round(model.rows * s);
  const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(ground, 0, 0, c.width, c.height);
  /* the frame's painting on a layer, masked by a rectangle blurred inward from each side that isn't the map's edge */
  const layer = document.createElement("canvas"); layer.width = c.width; layer.height = c.height; const l = layer.getContext("2d");
  l.imageSmoothingQuality = "high"; l.drawImage(inner, R.x * s, R.y * s, R.w * s, R.h * s);
  /* the blur's half-width b; the sharp rectangle sits 2.5 b inside each blended side, so the mask has faded to nothing at the frame's own
     edge, past which the layer holds nothing (review: inset b left a 16% step there) */
  const b = LAY_SIGMA * s, k = LAY_IN * s, edge = { l: R.x <= 0, t: R.y <= 0, r: R.x + R.w >= model.cols, btm: R.y + R.h >= model.rows };
  { const X = Math.round(R.x * s), Y = Math.round(R.y * s), W = Math.round(R.w * s), H = Math.round(R.h * s);
    const fd = l.getImageData(X, Y, W, H); matchTone(fd.data, g.getImageData(X, Y, W, H).data, W, H, (R.m ?? YARD) * s, s, edge); l.putImageData(fd, X, Y); }
  /* the sharp rectangle (frame.mjs `laySharp`, so the one-owner check reads the same numbers): LAY_IN inside each side that isn't the map's
     edge; 0.8.0: on a site's upper floor only the building (or its roof) and half a square round it come from the frame's painting, the yard
     staying the ground floor's own painting (Rhea, 2026-12-15, 4:06 PM; 0.8.2: a lone building's upper frame carries its footprint); 0.9.0
     (Fable review 23, C4-3: a building's frame reached across the curtain and its painting laid grass over the walk): in a castle a
     building's painting is laid only inside the curtain's inner face, a blur's half-width in (or to the building's own outer side where it
     stands in the wall), so the curtain keeps the ground painting's own wall top. The frame itself is not cut (test build 5: a frame cut at
     a building's wall lost that wall in the painting); a wall tower's or the gatehouse's frame (castles part 2, slice C) is laid whole */
  const sh = laySharp(model, R, { tight }), x0 = sh.x0 * s, y0 = sh.y0 * s, x1 = sh.x1 * s, y1 = sh.y1 * s;
  const mask = document.createElement("canvas"); mask.width = c.width; mask.height = c.height; const m = mask.getContext("2d");
  m.filter = `blur(${Math.max(1, b)}px)`; m.fillStyle = "#000"; m.fillRect(x0, y0, x1 - x0, y1 - y0);
  /* castles part 3 (a tower set's one painting): the master's frame as painted and toned, before any mask, for its copies */
  let tile = null;
  if (R.copies?.length) { tile = document.createElement("canvas"); tile.width = Math.round(R.w * s); tile.height = Math.round(R.h * s);
    tile.getContext("2d").drawImage(layer, Math.round(R.x * s), Math.round(R.y * s), tile.width, tile.height, 0, 0, tile.width, tile.height); }
  l.globalCompositeOperation = "destination-in"; l.drawImage(mask, 0, 0);
  /* castles part 3: a tower set's painting is laid only on the squares that are the same in every tower of the set (frame.mjs `laidOf`:
     the tower, the curtain in its frame, its walk braziers); the rest of its frame stays the ground painting's */
  const laidMask = rects => { const q = document.createElement("canvas"); q.width = c.width; q.height = c.height; const qg = q.getContext("2d");
    qg.filter = `blur(${Math.max(1, LAID_BLUR * s)}px)`; qg.fillStyle = "#000"; for (const r of rects) qg.fillRect(r.x * s, r.y * s, r.w * s, r.h * s); return q; };
  if (R.laid) l.drawImage(laidMask(R.laid), 0, 0);
  /* castles part 3, run 3 (ledger L28-2): a piece another painting owns is cut out of this frame's lay (frame.mjs `ownYard`: CUT_PAD round
     its box, blurred by CUT_BLUR), so the painting that draws it shows it whole; run 4 (review R4-1): a feather of about half a square.
     Each rectangle is blurred by itself and laid over the last (the canvas filters each draw), which frame.mjs `layAlpha` models exactly */
  const off = keepOff(model, floor ?? model.floors?.[0], R), px = (r, p) => { const x = Math.round((r.x - p) * s), y = Math.round((r.y - p) * s); return [x, y, Math.round((r.x + r.w + p) * s) - x, Math.round((r.y + r.h + p) * s) - y]; };
  const cutMask = () => { const q = document.createElement("canvas"); q.width = c.width; q.height = c.height; const qg = q.getContext("2d");
    qg.filter = `blur(${Math.max(1, CUT_BLUR * s)}px)`; qg.fillStyle = "#000"; for (const r of R.cut) qg.fillRect((r.x - CUT_PAD) * s, (r.y - CUT_PAD) * s, (r.w + 2 * CUT_PAD) * s, (r.h + 2 * CUT_PAD) * s);
    if (off) { qg.filter = "none"; for (const r of off.own) qg.clearRect(...px(r, OFF_PAD)); for (const r of R.cut) qg.fillRect(...px(r, PIECE_PAD)); for (const r of off.own) qg.clearRect(...px(r, 0)); } return q; };
  const cuts = R.cut?.length ? cutMask() : null;
  if (cuts) { l.globalCompositeOperation = "destination-out"; l.drawImage(cuts, 0, 0); }
  /* 0.10.0: a keep's building is never laid over the next one's squares nor the yard wall's (frame.mjs `keepOff`): a hard cut at the wall they share */
  if (off?.off.length) { const q = document.createElement("canvas"); q.width = c.width; q.height = c.height; const qg = q.getContext("2d");
    qg.fillStyle = "#000"; for (const r of off.off) qg.fillRect(...px(r, r.pad)); for (const r of off.own) qg.clearRect(...px(r, OFF_PAD));
    for (const r of off.off) qg.fillRect(...px(r, 0)); for (const r of off.own) qg.clearRect(...px(r, 0));
    l.globalCompositeOperation = "destination-out"; l.drawImage(q, 0, 0); }
  g.drawImage(layer, 0, 0);
  /* castles part 3: every other tower of the set takes the master's kept painting turned by its transform (frame.mjs `copyTransform`),
     laid on its own laid squares and faded inside its frame's edge as the master's is; no ask, no look, no repaint of its own */
  for (const cp of tile ? R.copies : []) {
    const Q = cp.R, cl = document.createElement("canvas"); cl.width = c.width; cl.height = c.height; const cg = cl.getContext("2d"); cg.imageSmoothingQuality = "high";
    cg.setTransform(...copyTransform(R, Q, cp.m, s)); cg.drawImage(tile, R.x * s, R.y * s, R.w * s, R.h * s); cg.setTransform(1, 0, 0, 1, 0, 0);
    const qe = { l: Q.x <= 0, t: Q.y <= 0, r: Q.x + Q.w >= model.cols, btm: Q.y + Q.h >= model.rows };
    const fm = document.createElement("canvas"); fm.width = c.width; fm.height = c.height; const fg = fm.getContext("2d"); fg.filter = `blur(${Math.max(1, b)}px)`; fg.fillStyle = "#000";
    fg.fillRect(Q.x * s + (qe.l ? -k : k), Q.y * s + (qe.t ? -k : k), Q.w * s - (qe.l ? -k : k) - (qe.r ? -k : k), Q.h * s - (qe.t ? -k : k) - (qe.btm ? -k : k));
    cg.globalCompositeOperation = "destination-in"; cg.drawImage(fm, 0, 0); cg.drawImage(laidMask(cp.laid), 0, 0);
    if (cuts) { cg.globalCompositeOperation = "destination-out"; cg.drawImage(cuts, 0, 0); }
    g.drawImage(cl, 0, 0);
  }
  /* castles part 2, slice D (a roof painted once): the darkening by storeys below, laid here instead of asked of the painter: the roof's own
     box multiplied by `dim.f` (frame.mjs `ROOF_DIM` a storey), its sharp edge the eaves; the ground round it stays the ground's */
  if (dim?.f < 1 && dim.box) { const v = Math.round(255 * dim.f); g.save(); g.globalCompositeOperation = "multiply"; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(dim.box.x * s, dim.box.y * s, dim.box.w * s, dim.box.h * s); g.restore(); }
  /* castles part 3, run 2 (castle roofs from one painted sheet): the level's roofs laid from the sheet at the level's own scale, each darkened
     by its storeys below (roofsheet.mjs `layRoofs`); a sheet that can't be loaded leaves them the ground's, and says so */
  if (roofs?.list.length) {
    try { const { canvas: sh } = await loadCropped(roofs.src, roofs.place, roofs.pad); layRoofs(g, s, sh, roofs.list, (w, h) => { const q = document.createElement("canvas"); q.width = w; q.height = h; return q; }, scene.getFlag(ID, FLAG)?.light ?? "se"); }
    catch (e) { console.warn(`${ID} | the roof sheet`, e); ui.notifications.warn(`${scene.name}: the roofs couldn't be laid from the roof sheet (${e.message}).`); }
  }
  const blob = await new Promise((ok, no) => c.toBlob(bl => bl ? ok(bl) : no(new Error("The browser couldn't make the picture.")), "image/jpeg", 0.92));
  return { canvas: c, path: await upload(blob, `${scene.id}-framed-${seq}-${Date.now().toString(36)}.jpg`) };
}

/** A flight whose ask failed (0.4.2, MG-3): lays the best earlier sheet, or asks once more, or lays the photograph's stairs. `again` false
    never asks (a page that finds the failure later). Says what it did in a notice. */
async function stairsFailed(scene, now, { again = true } = {}) {
  const words = stairWords(scene, now.stairs);
  try {
    const laid = await layBest(scene).catch(e => { console.warn(`${ID} | the stairs' best sheet`, e); return null; });
    if (laid) return stepNote(scene, `${scene.name}: the ${words} are painted on both floors from an earlier try.`);
    /* another run on this page laid it, or a newer ask took the scene (review): nothing more to do here */
    const cur = scene.getFlag(ID, "paint"); if (cur?.seq !== now.seq || !mine(cur) || cur.placed) return;
    /* 0.9.1 (the draft painter): a draft's flight is never asked again */
    if (again && !now.draftMode && !now.best && (now.attempt ?? 1) < 2 && !now.expired && scene.getFlag(ID, "paint")?.seq === now.seq) {
      try { await requestStairs(scene, now.stairs, { size: now.size, queue: now.queue ?? null, attempt: 2, ...modeOf(now), link: { from: now.seq } }); return stepNote(scene, `${scene.name}: asking for the ${words} once more.`); }
      catch (e) { if (e.gone) return; console.warn(`${ID} | the stairs asked again`, e); }
    }
    if (await layPhoto(scene, now.stairs)) return ui.notifications.warn(`${scene.name}: the ${words} couldn't be painted; the plain picture's stairs mark their squares on both floors (api.paint.stairs paints them again).`);
  } catch (e) { console.warn(`${ID} | the stairs after a failure`, e); }
  /* 0.11.1: marked all the same, so it is said once and not at every load */
  if (still(scene, now)) await scene.update({ [`flags.${ID}.paint.placed`]: [], [`flags.${ID}.paint.layFailed`]: String(now.reason ?? "not painted").slice(0, 200) }).catch(() => {});
  ui.notifications.warn(`${scene.name}: the ${words} couldn't be painted or marked; the floors show no stairs there (api.paint.stairs paints them again).`);
}

/** Sends the next floor of a building with several floors to the painter (writer.mjs puts the order on the scene's `queue` flag when it
    builds with painting on). Only the asking GM's page does it, once a floor's check has settled. Returns the floor sent, or null. */
export async function paintNext(scene, { force = false } = {}) {
  const q = scene?.getFlag(ID, "queue"), p = scene?.getFlag(ID, "paint");
  /* 0.9.0 (cheaper painting): nothing left to send after this page's own ask: the painting is over, and the GM hears what it really took */
  if (!(q?.floors?.length || q?.stairs?.length) && scene && mine(p) && p.state !== "waiting") ended(scene);
  if (!(q?.floors?.length || q?.stairs?.length) || q.by !== game.user.id) return null;
  /* only the build's own asks move the queue on (review 3); `force` (the API's `next`) sends it by hand */
  if (!force && (!q.rev || p?.queue !== q.rev || !mine(p))) return null;
  const floors = [...(q.floors ?? [])], stairs = [...(q.stairs ?? [])], done = { [`flags.${ID}.queue`]: foundry.data.operators.ForcedDeletion.create() };
  /* 0.11.1: an ask and its place in the queue are written as one now; a queue from before, left between the two writes, still names the ask just made */
  if (!force && !p.stairs && floors[0] === p.floor) floors.shift();
  if (!force && p.stairs && stairs[0] === p.stairs) stairs.shift();
  /* sent and taken off the queue in one write, so a failed send leaves the floor waiting (review 4) and a closed page neither asks it twice nor
     loses it (0.11.1) */
  const link = () => ({ ...(force ? {} : { from: p.seq }), also: floors.length || stairs.length ? { [`flags.${ID}.queue.floors`]: [...floors], [`flags.${ID}.queue.stairs`]: [...stairs] } : done });
  while (floors.length) {
    const next = floors.shift();
    /* 0.11.1 (bug check 4, 13): a floor that can't be sent (its level deleted, say) is said and passed over; it held up every floor after it */
    try { await (force ? f => f() : twice)(() => requestPaint(scene, next, { size: q.size ?? "1K", queue: q.rev ?? null, ...modeOf(q), link: link() })); }
    catch (e) { if (e.gone) return null; if (force) throw e; if (e.noStore) return notKept(scene, p); ui.notifications.warn(`${scene.name}: the ${floorWords(scene, next)} couldn't be sent to the painter (${e.message}); it isn't painted.`); continue; }
    stepNote(scene, `${scene.name}: now painting the ${floorWords(scene, next)}.`);
    return next;
  }
  /* 0.4.1: once every floor is painted and checked, each flight's close-ups (stairs.mjs), one after another */
  while (stairs.length) {
    const flight = stairs.shift();
    try { await twice(() => requestStairs(scene, flight, { size: q.size ?? "1K", queue: q.rev ?? null, ...modeOf(q), link: link() })); }
    catch (e) {
      if (e.gone) return null;
      if (e.noStore && !force) return notKept(scene, p);
      /* a flight that can't be asked is passed over, so it can't hold up the rest (review 1); the floors are painted without their stairs, so
         the plain photograph's stairs mark its squares (0.4.2, MG-3) */
      const marked = await layPhoto(scene, flight).catch(err => { console.warn(`${ID} | the stairs' photograph`, err); return null; });
      ui.notifications.warn(`${scene.name}: the ${stairWords(scene, flight)} couldn't be sent to the painter (${e.message}); ${marked ? "the plain picture's stairs mark their squares" : "the floors show no stairs there"}.`);
      continue;
    }
    stepNote(scene, `${scene.name}: now painting the ${stairWords(scene, flight)} close up, so they line up on both floors.`);
    return flight;
  }
  await scene.update(done);
  if (mine(p) && p.state !== "waiting") ended(scene);
  return null;
}

/** 0.9.0 (cheaper painting): once a scene's painting is over, one notice of what it took ("paid 3, reused 9, about $0.14"), once a tally. */
const told = new Map(), storeSaid = new Set();
function ended(scene) {
  tallyOf(scene).then(t => { if (!t) return; const w = tallyWords(t); if (told.get(scene.id) === w) return; told.set(scene.id, w);
    ui.notifications.info(`${scene.name}: the painting is finished: ${w}.`);
    if (t.paid && !storeSaid.has(scene.id)) storeKept().then(k => { if (k) return; storeSaid.add(scene.id); ui.notifications.warn(`${scene.name}: not every painting could be saved in the store; building it again pays for those again.`, { permanent: true }); });
    /* 0.9.1 (the draft painter): the stand-ins said once a build, here, not once a picture */
    if (t.standIn) ui.notifications.warn(`${scene.name}: the PC's draft painter is ${t.standInState ?? "away"}: ${t.standIn} picture${t.standIn > 1 ? "s show" : " shows"} the unpainted photograph instead.`, { permanent: true }); }).catch(e => console.warn(`${ID} | the painting's tally`, e));
}

/** Independent review (M1): the GM's warning when a draft ask came back painted by the paid painter (`draftPaid`). Pure. */
export const draftPaidWords = (name, p) => `${name}: a draft was painted by the PAID painter (${p.model || "an unnamed model"}, about $${(+p.cost || 0).toFixed(3)}), not the PC's free draft painter. It is counted as paid, never stored as a draft, never repainted or looked at. Check the bridge: one before 0.16.0 paints a draft on its paid model.`;
/** 0.9.1: ", round 7" for a draft's notice, or nothing when no round came back. */
const draftRoundWords = p => { const r = p.draft?.round; return (r?.again ? ", handed in again" : r != null ? `, round ${r}` : "") + voteWords(p.draft); };

/** "stairs up to the upper floor", from a flight's id, for notices. */
function stairWords(scene, id) {
  const st = scene.getFlag(ID, FLAG)?.model, f = st?.stairs?.find(x => x.id === id), up = st?.floors.find(x => x.id === f?.upper);
  return f ? `stairs up to the ${(up?.name ?? f.upper).toLowerCase()}` : "stairs";
}

/** 0.11.1: whether a scene's paint flag `p` (its place flag `st`, its `queue`) still has a step to come. Pure. */
export function unfinished(p, st, queue = null) {
  if (!p?.state || p.bench) return false;
  if (p.state === "waiting") return true;
  const more = !!queue?.rev && p.queue === queue.rev && !!(queue.floors?.length || queue.stairs?.length), fr = p.part === "frame" ? frameAt(st?.floors?.[p.floor], p.fi ?? 0) : null, next = more || !!(fr && !fr.last);
  if (p.told === p.seq) return false;
  if (p.state === "failed") return p.limit === "hour" ? !p.stopped : p.check || p.placed ? next : p.page != null || more;   /* (a failure from before 0.11.1 with nothing waiting on it was said then) */
  if (p.stairs) return !p.placed || more;
  if (p.part === "roofsheet") return !p.alone || st?.sheets?.[p.sheet]?.painted !== p.path;
  if (p.part === "surround") return true;
  return p.round != null && (!p.check || next);
}
/** 0.11.1 (bug check 1, 2, 6; MG-8): one scene of this GM's taken up where the page that asked left it, when a page of theirs loads: the
    stored flags say which step is next, and it is done by the same code as live (`onDone`, `onFailed`, `carryOn`, `offerMore`). Nothing in
    the store is paid for again; an ask still being painted is left to come. */
export async function resume(scene) {
  let p = scene.getFlag(ID, "paint");
  if (!p || p.bench || p.by !== game.user.id) return null;   /* a benchmark's run ended with the page that made it (bench.md) */
  const get = () => scene.getFlag(ID, "paint"), open = unfinished(p, scene.getFlag(ID, FLAG), scene.getFlag(ID, "queue"));
  /* this page has it now, so another of this GM's that is still open stops (store.mjs `mine`) */
  /* (review 3: one from before 0.11.1 names no page: what came back then was counted then, and one left for a day, or waiting for the hour, is
     left in peace; read before this page's name goes on it) */
  const old = p.page == null, quiet = old && p.state !== "waiting" && (tooOld(p) || (p.state === "failed" && p.limit === "hour"));
  if (open && p.page !== PAGE) {
    await scene.update({ [`flags.${ID}.paint.page`]: PAGE, ...(old && p.state === "done" ? { [`flags.${ID}.paint.counted`]: p.seq } : {}), ...(quiet ? { [`flags.${ID}.paint.told`]: p.seq } : {}) });
    p = get(); if (!mine(p)) return null;
  }
  if (quiet) { if (open && !tooOld(p)) ui.notifications.info(`${scene.name}: its painting stopped at the hourly limit before this version. Build it again to finish it: what is painted already comes from the store at no cost.`); return null; }
  /* a painting that came back while the page was away is stored and counted, once */
  if (!old && p.state === "done" && p.counted !== p.seq) recordDone(scene, p);
  if (p.late?.path && p.late.counted !== p.late.seq) recordDone(scene, p.late);
  if (!open) return null;
  if (p.state === "waiting") {
    /* 0.9.0 (cheaper painting, review A1): a stored or practice ask this GM's page wrote and never answered is answered now */
    if (!forBridge(p)) return answerLeftover(scene);
    if (!pastLaunch(p)) return null;
    if (tooOld(p) || (p.relaunched ?? 0) >= RELAUNCHES) return scene.update({ [`flags.${ID}.paint`]: { ...p, state: "failed", reason: RESTARTED, done: Date.now() } });   /* noticePaint goes on from there */
    stepNote(scene, `${scene.name}: the world was started again while it was being painted; the same painting is asked for again.`);
    return resend(scene, p, { relaunch: true });
  }
  if (p.state === "failed") {
    if (p.limit === "hour") { if (tooOld(p)) return leftOff(scene, p); offerMore(scene, p).catch(e => ui.notifications.error(e.message)); return true; }   /* (not waited for: it holds a dialog) */
    if (p.check || p.placed) return carryOn(scene, p);
    if (p.part === "roofsheet" && !p.alone && tooOld(p)) return leftOff(scene, p);
    return onFailed(scene, p, { again: false });
  }
  /* 0.9.0 (slice C): a contained fix that came back while away is held to its area first, once (`contained` marks it) */
  if (p.contain && !p.contained) {
    await containAnswer(scene).catch(e => console.warn(`${ID} | containing the painting`, e));
    /* review C1: still not contained (noticePaint's own containing holds it): that run goes on with the scene when it is done */
    p = get(); if (!p.contained) return null;
  }
  if (p.stairs ? p.placed : p.check) return carryOn(scene, p);
  if ((p.part === "surround" || p.part === "roofsheet") && !p.alone && tooOld(p)) return leftOff(scene, p);
  return onDone(scene, p);
}
/** Every scene of this GM's, when a page of theirs loads. */
export async function checkLeftovers() {
  listen();
  for (const s of game.scenes.contents) await resume(s).catch(e => { if (!e.gone) console.warn(`${ID} | taking up ${s.name}`, e); });
}
/** 0.11.1 (bug check 10): a scene being made from another (copied, or brought in) keeps the paintings it has but none of the running painting:
    the bridge painted the copy's waiting ask too, and its whole queue. Hooked on preCreateScene. */
export function dropRunning(doc) {
  const f = doc?.flags?.[ID]; if (!f) return;
  const gone = ["queue", "look", ...(unfinished(f.paint, f[FLAG], f.queue) || ["failed", "waiting"].includes(f.paint?.state) ? ["paint"] : [])].filter(k => f[k] != null);
  if (gone.length) doc.updateSource(Object.fromEntries(gone.map(k => [`flags.${ID}.${k}`, foundry.data.operators.ForcedDeletion.create()])));
}

/** Puts the plain photograph back as the floor's picture (the painting stays stored). `floorId` which floor; without one, the floor asked last. */
export async function showPhoto(scene, floorId = null) {
  const st = scene?.getFlag(ID, FLAG), p = scene?.getFlag(ID, "paint"), floor = floorId ?? p?.floor ?? Object.keys(st?.floors ?? {})[0];
  /* 0.4.2 (MG-1): the map-sized photograph; a scene built before 0.4.2 has only the padded one */
  const photo = st?.floors?.[floor]?.mapPhoto ?? st?.floors?.[floor]?.photo; if (!photo) throw new Error("That scene has no photograph.");
  const level = levelOf(scene, floor); if (!level) throw new Error("That floor's level was deleted from the scene.");
  await level.update({ background: { ...level.toObject().background, src: photo } });
}
