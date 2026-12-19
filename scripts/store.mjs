/* The painting store (0.9.0, cheaper painting). Every painting the bridge paints is paid for (about 3.4 cents, and about a cent for the look),
   and before 0.9.0 nothing was ever reused: building the same place again paid for every picture again. So each painting that comes back is
   kept with a small sidecar file beside it in the module's world folder (`store-<key>.json`), named by a key over everything that decides
   the picture (the photograph's own bytes, the prompt, the look's words, the shape, the size, the round, the sample, the mode); an ask whose
   key is already stored is answered from the store at once, at no cost, and never reaches the bridge.
   Practice mode (the world setting `paintMode`): no painting is paid for; the photograph itself stands in for the painting, so a whole build
   with its checks, joins, queue and stairs can be tried for free.
   No Foundry globals at import time: the unit tests run the pure parts (`keyOf`, `storeName`, `estimate`, the tallies) in plain Node. */
import { ID, FLAG } from "./ids.mjs";
import { MASK_MODEL, maskCanvas, uploadMask, checkWay } from "./mask.mjs";

/** The sidecar's layout; a change of it changes every key, so old sidecars are never misread. */
export const STORE_REV = 1;

const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
/** SHA-256 (lowercase hex) of a string or bytes; the painter benchmark (bench.mjs `promptHash`) uses it too. */
export const sha = async data => hex(await crypto.subtle.digest("SHA-256", typeof data === "string" ? new TextEncoder().encode(data) : data));

/** The store's key for a picture: the SHA-256 (lowercase hex) of the photograph's bytes' own hash and every other field that decides it,
    as one JSON array, so a change in any field gives another key. */
export async function keyOf({ bytes, prompt, look = "", aspect = "", size = "1K", attempt = 1, sample = 1, practice = false, model = null, way = null, rects = null, pick = null }) {
  if (!(bytes instanceof ArrayBuffer || ArrayBuffer.isView(bytes))) throw new Error("A store key needs the photograph's bytes.");
  const bytesHash = await sha(bytes);
  /* 0.9.0 (cheaper painting, slice C; review C6): only a masked fix is another ask (another model, a mask sent with it): its key adds the
     model, the way and its rectangles' hash, and only then, so every key made before stays the same. A contained ask sends Google exactly
     what a plain one sends, so its key IS the plain key (the store keeps the raw answer; containing is a step after) */
  const held = way === "mask" ? [{ model: String(model ?? ""), way: "mask", rects: rects ? (await sha(JSON.stringify(rects))).slice(0, 16) : "" }] : [];
  /* castles part 3, run 2 (the painter's model on a plain ask): a model chosen for the ask (`paintModel`) paints another picture, so it is in
     the key, and only when it is set, so every key made before stays the same; a masked fix is painted on its own model (`held`) */
  const picked = pick && way !== "mask" ? [{ paint: String(pick) }] : [];
  return sha(JSON.stringify([STORE_REV, bytesHash, String(prompt ?? ""), String(look ?? ""), String(aspect ?? ""), String(size ?? "1K"), +attempt || 1, +sample || 1, practice ? "practice" : "paid", ...held, ...picked]));
}

/** The sidecar's file name (flat, in the module's world folder); practice paintings are kept apart from paid ones. */
export const storeName = (key, practice) => `store-${practice ? "practice-" : ""}${key}.json`;

/* review A2: no store read may hold an ask up: each gives up after this long and counts as a miss */
const WAIT_MS = 15000, lim = () => ({ cache: "no-store", signal: AbortSignal.timeout(WAIT_MS) });
const folder = () => `worlds/${game.world.id}/${ID}`;

/** Whether a sidecar read back is one of ours for this key, pointing at a picture inside the module's world folder. Pure. */
export function validEntry(e, key, world) {
  const dir = `worlds/${world}/${ID}/`;
  return !!e && typeof e === "object" && e.v === STORE_REV && e.key === key && typeof e.path === "string" && e.path.startsWith(dir) && !e.path.includes("..");
}

/** The stored painting for a key, or null: a missing, unreadable or foreign sidecar, or one whose picture is gone, is a miss. */
export async function storeGet(key, practice = false) {
  try {
    const r = await fetch(`${folder()}/${storeName(key, practice)}`, lim());
    if (!r.ok) return null;
    const e = await r.json();
    if (!validEntry(e, key, game.world.id)) return null;
    const pic = await fetch(e.path, { method: "HEAD", ...lim() });
    return pic.ok ? e : null;
  } catch { return null; }
}

/** Keeps a painting in the store: uploads its sidecar (the same name overwrites, so a fresh painting replaces the stored one). `up` is the
    uploader (writer.mjs `upload`, loaded when first needed so the unit tests need no Foundry). Returns the sidecar's path. */
export async function storePut(entry, up = null) {
  if (!entry?.key || typeof entry.path !== "string") throw new Error("A stored painting needs its key and path.");
  const upload = up ?? (await import("./writer.mjs")).upload;
  const blob = new Blob([JSON.stringify({ ...entry, v: STORE_REV })], { type: "application/json" });
  return upload(blob, storeName(entry.key, !!entry.practice));
}

/** The key of an ask on the paint flag: its photograph's bytes (fetched without the `?v=` query), its prompt, look, aspect, size and try;
    a masked fix's also its model, way and rectangles (`maskFields`). */
export async function askKey(ask, { sample = 1, practice = false } = {}) {
  const r = await fetch(String(ask.src).split("?")[0], lim());
  if (!r.ok) throw new Error(`The photograph couldn't be read for the store (${r.status}).`);
  return keyOf({ bytes: await r.arrayBuffer(), prompt: ask.prompt, look: ask.look ?? "", aspect: ask.aspect ?? "", size: ask.size ?? "1K", attempt: ask.attempt ?? 1, sample, practice,
    ...maskFields(ask), ...pickFields(ask) });
}
/** Review C4: what a masked ask adds to its key, read only from fields set when it was sent (`way`, `contain`, `maskModel`), never from
    `model`, which the answer overwrites with the painter's: a done flag keys as its waiting ask did. Nothing for any other ask. Pure. */
export const maskFields = ask => (ask?.way === "mask" && ask.contain ? { model: ask.maskModel ?? MASK_MODEL, way: "mask", rects: ask.contain.rects ?? null } : {});
/** Castles part 3, run 2: what a model chosen for an ask adds to its key (`paintModel`, set when the chain started; never `model`, the
    painter's answer). Nothing when none was chosen or the ask is a masked fix (painted on `maskModel`). Pure. */
export const pickFields = ask => (ask?.paintModel && !(ask.way === "mask" && ask.contain) ? { pick: String(ask.paintModel) } : {});
/** Castles part 3, run 2: the world's chosen painter model (`paintModel`; "" = the bridge's own), read once at a chain's start. */
export function worldModel() { try { return String(game.settings.get(ID, "paintModel") ?? "").trim() || null; } catch { return null; } }

/** The mode an ask's chain carries, from an ask or the build's queue: every later ask of the same build (the repaint, the next frame, the
    next floor, the stairs, a resend after the hourly limit) is asked the same way, so flipping the setting mid-build can't mix modes. */
/* 0.9.0 (cheaper painting, the painter benchmark): `batch` (Google's Batch, half the price, about 4 minutes; not in the store's key: the
   picture is the same kind of picture) and `bench` ({ case, run }: a benchmark's measurement, never part of a build) ride the same way */
/* 0.9.0 (cheaper painting, slice C): and `way` (the world's `paintFix` at the chain's start: "contain" or "mask"; "plain", today's, is left
   out, so a plain chain's fields are as before); a benchmark's fix case carries `bench.fix` ({ of, way }) */
/* castles part 3, run 2: and `model` (a painter model chosen at the chain's start, kept on an ask as `paintModel`, since the answer writes the
   painter's own `model`); left out when none was chosen, so a chain's fields are as before */
export const modeOf = p => ({ fresh: !!p?.fresh, sample: +p?.sample || 1, practice: !!p?.practice, batch: !!p?.batch, bench: p?.bench ?? null, ...(p?.way && p.way !== "plain" ? { way: p.way } : {}), ...(p?.paintModel ? { model: String(p.paintModel) } : {}) });
/** The mode's fields as they sit on an ask or a queue: only what differs from a plain paid ask. */
export const modeFields = ({ fresh = false, sample = 1, practice = false, batch = false, bench = null, way = "plain", model = null } = {}) => ({ ...(fresh ? { fresh: true } : {}), ...(sample !== 1 ? { sample } : {}), ...(practice ? { practice: true } : {}),
  ...(batch ? { batch: true } : {}), ...(bench ? { bench: { case: String(bench.case), run: String(bench.run), ...(bench.fix ? { fix: { of: bench.fix.of ?? null, way: String(bench.fix.way ?? "plain") } } : {}) } } : {}),
  ...(way && way !== "plain" ? { way: String(way) } : {}), ...(model ? { paintModel: String(model) } : {}) });

/** How long an ask may wait for its painting before it is past answering (paint.mjs `stale`, `expireAsks`): 15 minutes, and 45 for a
    batch ask (0.9.0, cheaper painting: Google's Batch usually answers in minutes but may queue). */
export const STALE_MS = 15 * 60e3, BATCH_STALE_MS = 45 * 60e3;
export const staleAfter = p => (p?.batch && !p?.mask ? BATCH_STALE_MS : STALE_MS);   /* 0.9.0 (slice C): the bridge never batches a masked ask */

/** Whether the bridge may be handed an ask: one answered from the store, or a practice one, is never the bridge's (both are answered on
    the asking page at once). */
export const forBridge = p => !!p && p.from !== "store" && !p.practice;

/** Writes an ask on the scene's paint flag the one way both kinds of ask use (writer.mjs `requestPaint`, stairs.mjs `requestStairs`):
    adds its mode and its store key, then answers it at once from the store, or in practice mode with its own photograph; otherwise the
    bridge takes it. A store that fails never holds a painting up: the ask goes to the bridge as before. Returns the ask's seq. */
export async function sendAsk(scene, ask, { fresh = false, sample = 1, practice = null, batch = false, bench = null, way = "plain", model = null } = {}) {
  checkWay(way ?? "plain");   /* review C11 */
  /* the mode is read from the setting only for the first ask of a chain; every later one is handed it (modeOf) */
  const prac = practice ?? game.settings.get(ID, "paintMode") === "practice";
  Object.assign(ask, modeFields({ fresh, sample, practice: prac, batch, bench, way, model }));
  /* 0.9.0 (cheaper painting, slice C): a masked fix is painted by the model that reads a mask (part of its key; `maskModel`, set here once,
     so the answer's own `model` never changes the key, review C4) */
  const masked = way === "mask" && !!ask.contain;
  if (masked) ask.maskModel = MASK_MODEL;
  let key = null, hit = null;
  try { key = await askKey(ask, { sample, practice: prac }); } catch (e) { console.warn(`${ID} | the store's key`, e); }
  if (key) ask.key = key;
  /* review B1: the words as sent, hashed (the painter's prompt and the look's): the answer replaces `look` with the look's result, so the
     benchmark's record and its gate (bench.mjs, `pb-gate`) read the hash from here */
  try { ask.words = (await sha(JSON.stringify([String(ask.prompt ?? ""), String(ask.look ?? "")]))).slice(0, 16); } catch (e) { console.warn(`${ID} | the ask's words`, e); }
  /* a stored painting with no look is no answer to an ask that wants one (paid mode), or the check would judge it "no look" for the store's sake */
  /* castles part 2, slice D (a roof painted once): the painting this page is still putting in the store is waited for first, so a roof
     asked again on the next level finds the one just painted; and a fresh build takes what it painted itself (stored since its queue's
     `rev`, the build's start on this page's clock), never what was there before it */
  const since = fresh && ask.queue ? parseInt(ask.queue, 36) : null;
  if (key && (!fresh || since)) { await storeIdle(); hit = await storeGet(key, prac); if (hit && !hit.look && ask.look && !prac) hit = null; if (hit && fresh && !(+hit.at >= since)) hit = null; }
  if (hit) ask.from = "store";
  /* the mask the bridge sends with the picture: made only when the bridge will paint it (no store hit, not practice); exactly the sent
     picture's size (the rectangles were measured on it) */
  else if (masked && !prac) ask.mask = await uploadMask(scene, `${scene.id}-mask-${ask.seq}.png`, maskCanvas(ask.contain.w, ask.contain.h, ask.contain.rects));
  await scene.update({ [`flags.${ID}.paint`]: foundry.data.operators.ForcedReplacement.create(ask) });
  /* answered on the next turn, after the caller's own next write (paintNext takes the floor off the queue, the repaint writes the floor's
     picture), so the answer's notice can't run ahead of them; two separate updates, so noticePaint sees "waiting" and then "done" */
  if (hit || prac) setTimeout(() => { selfAnswer(scene, ask, hit); }, 0);
  return ask.seq;
}

/** Answers a stored or practice ask on the asking page: with the stored painting `hit` and its look at no cost, or in practice with the
    ask's own picture. A failure is said and the ask answered failed, so the build's usual failure path runs and nothing waits. */
export async function selfAnswer(scene, ask, hit = null) {
  const what = hit ? "stored" : "practice";
  const result = hit ? { path: hit.path, model: hit.model, cost: 0, seconds: 0, ...(hit.look ? { look: { ...hit.look, cost: 0 } } : {}), reused: { cost: hit.cost ?? 0, at: hit.at } }
    : { path: String(ask.src).split("?")[0], model: "practice (the photograph itself)", cost: 0, seconds: 0 };
  let paint;
  try { paint = await import("./paint.mjs"); return await paint.answer(scene.id, ask.seq, result); }
  catch (e) {
    console.warn(`${ID} | the ${what} painting`, e);
    ui.notifications.warn(`${scene.name}: the ${what} painting couldn't be laid on (${e.message}).`);
    try { return await paint?.answer(scene.id, ask.seq, { failed: `The ${what} painting couldn't be taken: ${e.message}` }); } catch (e2) { console.warn(`${ID} | the ${what} painting's failure couldn't be written`, e2); }
  }
  return null;
}
/** Review A1: a stored or practice ask this page wrote and never answered (the page closed in between) is answered when the page loads:
    the bridge is never handed such an ask, so nobody else would. A stored painting gone since then is answered failed. */
export async function answerLeftover(scene) {
  const p = scene.getFlag(ID, "paint");
  if (p?.state !== "waiting" || forBridge(p) || p.by !== game.user.id) return false;
  const hit = p.from === "store" ? await storeGet(p.key, !!p.practice) : null;
  if (p.from === "store" && !hit) { const paint = await import("./paint.mjs"); await paint.answer(scene.id, p.seq, { failed: "The stored painting is gone; ask for this painting again." }); return true; }
  await selfAnswer(scene, p, hit); return true;
}

/* ---------- what really happened, and an honest estimate ---------- */
/** The stored entry for a painting that came back paid (or in practice): what the store keeps of the paint flag `p`. Pure. */
export function entryOf(p, at = Date.now()) {
  /* 0.9.0 (slice C): the raw answer, never the contained picture, so a key still means "what Google returned" */
  return { v: STORE_REV, key: p.key, practice: !!p.practice, kind: p.stairs ? "stairs" : p.part === "roofsheet" ? "roofsheet" : "paint", path: p.raw ?? p.path, model: p.model ?? "", size: p.size ?? "1K", aspect: p.aspect ?? "",
    cost: +p.cost || 0, seconds: +p.seconds || 0, look: p.look?.text && !p.look.failed ? { text: p.look.text, model: p.look.model ?? "", cost: +p.look.cost || 0 } : null, src: String(p.src ?? "").split("?")[0], at };
}

/** What an ask that came back adds to its scene's tally `{ paid, reused, practice, looks, dollars }`. Pure. */
export function tallyAdd(t, p) {
  const o = { paid: 0, reused: 0, practice: 0, looks: 0, dollars: 0, ...(t ?? {}) }, paid = !p.reused && !p.practice;
  if (p.reused) o.reused++; else if (p.practice) o.practice++; else o.paid++;
  if (paid && p.look?.text) o.looks++;
  if (p.part === "roofsheet") o.sheets = (o.sheets ?? 0) + 1;   /* castles part 3, run 2: the roof sheet, counted among the rest and named */
  if (paid) o.dollars = round4(o.dollars + (+p.cost || 0) + (+p.look?.cost || 0));
  return o;
}
/** What a paid ask adds to the world's running counts `paintStats` (reused, practice and benchmark asks add nothing). Pure. */
export const STATS0 = { first: 0, repaints: 0, flights: 0, sheets: 0, pictures: 0, dollars: 0 };
export function statsAdd(s, p) {
  const o = { ...STATS0, ...(s ?? {}) };
  if (p.reused || p.practice || p.bench) return o;   /* 0.9.0 (cheaper painting): a benchmark's samples would skew the repaint rate */
  if (p.stairs) { o.sheets++; if ((p.attempt ?? 1) === 1) o.flights++; }
  else if (p.look && p.part !== "surround") { const r = p.round ?? 1; if (r === 1) o.first++; else if (r === 2) o.repaints++; }   /* a checked ask: it carries a look (a roof's frame and the ground carry none) */
  const d = (+p.cost || 0) + (+p.look?.cost || 0), z = p.size === "2K" ? "2K" : "1K", was = o.sizes?.[z] ?? { pictures: 0, dollars: 0 };
  o.pictures++; o.dollars = round4(o.dollars + d);
  o.sizes = { ...(o.sizes ?? {}), [z]: { pictures: was.pictures + 1, dollars: round4(was.dollars + d) } };   /* review A7: a 2K picture costs half as much again */
  return o;
}
const round4 = x => Math.round(x * 1e4) / 1e4;

/** The paintings a build will likely take, and about what they cost: `count` from frame.mjs `paintCount`, `stats` the world's running
    counts. Each rate is the world's own once there are enough of them, else a starting value from the 0.8 and 0.9 test builds. Pure. */
export const START = { repaint: 0.6, tries: 1.7, price: { "1K": 0.045, "2K": 0.062 } };
export function estimate(count, stats, size = "1K") {
  const s = { ...STATS0, ...(stats ?? {}) };
  const repaint = s.first >= 20 ? s.repaints / s.first : START.repaint, tries = s.flights >= 10 ? s.sheets / s.flights : START.tries;
  const z = s.sizes?.[size === "2K" ? "2K" : "1K"];
  const price = z?.pictures >= 20 ? z.dollars / z.pictures : s.pictures >= 20 && !s.sizes ? s.dollars / s.pictures : START.price[size] ?? START.price["1K"];
  const pictures = Math.round(count.checked * (1 + repaint) + count.plain + count.flights * tries);
  return { pictures, dollars: Math.round(pictures * price * 100) / 100, most: count.most, mostDollars: Math.round(count.most * price * 100) / 100, price,
    measured: s.first >= 20 || s.flights >= 10 || s.pictures >= 20, paid: s.pictures };
}

/* ---------- on the asking GM's page, when an ask is done ---------- */
const counted = new Set(), puts = new Set();
let statsChain = Promise.resolve();
const tallies = new Map();
/** Counts a finished ask once (its scene's tally, the world's paid counts) and keeps a paid or practice painting in the store. Never throws
    and never holds the check up: each part warns on its own. */
export function recordDone(scene, p) {
  const k = `${scene.id}|${p.seq}`; if (counted.has(k)) return; counted.add(k);
  /* the tally lives inside the place flag, written by a dotted path, so nothing else of the place is touched */
  const was = tallies.get(scene.id) ?? Promise.resolve();
  const next = was.then(() => scene.update({ [`flags.${ID}.${FLAG}.tally`]: tallyAdd(scene.getFlag(ID, FLAG)?.tally, p) })).catch(e => console.warn(`${ID} | the scene's tally`, e));
  tallies.set(scene.id, next);
  if (!p.reused && !p.practice) statsChain = statsChain.then(() => game.settings.set(ID, "paintStats", statsAdd(game.settings.get(ID, "paintStats"), p))).catch(e => console.warn(`${ID} | the painting counts`, e));
  if (p.key && p.path && !p.reused) { const put = storePut(entryOf(p)).catch(e => console.warn(`${ID} | keeping the painting in the store`, e)); puts.add(put); put.finally(() => puts.delete(put)); }
}
/** Once every painting this page is keeping has reached the store (the benchmark's contain way reuses its plain way's answer, review C6). */
export const storeIdle = () => Promise.all([...puts]);
/** Castles part 3: `n` towers laid with their set's master painting (no ask, no cost) added to the scene's tally as `copied`, after its
    last write. Never throws. */
export function tallyCopies(scene, n) {
  const was = tallies.get(scene.id) ?? Promise.resolve();
  const next = was.then(() => { const t = scene.getFlag(ID, FLAG)?.tally ?? {}; return scene.update({ [`flags.${ID}.${FLAG}.tally`]: { paid: 0, reused: 0, practice: 0, looks: 0, dollars: 0, ...t, copied: (t.copied ?? 0) + n } }); })
    .catch(e => console.warn(`${ID} | the scene's tally`, e));
  tallies.set(scene.id, next); return next;
}
/** Castles part 3, run 2: `n` roofs laid from the roof sheet (no ask, no cost) added to the scene's tally as `sheetRoofs`. Never throws. */
export function tallySheet(scene, n) {
  const was = tallies.get(scene.id) ?? Promise.resolve();
  const next = was.then(() => { const t = scene.getFlag(ID, FLAG)?.tally ?? {}; return scene.update({ [`flags.${ID}.${FLAG}.tally`]: { paid: 0, reused: 0, practice: 0, looks: 0, dollars: 0, ...t, sheetRoofs: (t.sheetRoofs ?? 0) + n } }); })
    .catch(e => console.warn(`${ID} | the scene's tally`, e));
  tallies.set(scene.id, next); return next;
}
/** The scene's tally once its last write has landed. */
export async function tallyOf(scene) { await (tallies.get(scene.id) ?? Promise.resolve()); return scene.getFlag(ID, FLAG)?.tally ?? null; }
/** "paid 3, reused 9, about $0.14" */
export const tallyWords = t => [`paid ${t.paid ?? 0}`, `reused ${t.reused ?? 0}`, ...(t.practice ? [`practice ${t.practice}`] : []), ...(t.copied ? [`${t.copied} towers laid from their set's painting at no cost`] : []), ...(t.sheets ? [`the roof sheet ${t.sheets > 1 ? `asked ${t.sheets} times` : "asked once"}`] : []), ...(t.sheetRoofs ? [`${t.sheetRoofs} roofs laid from the roof sheet at no cost`] : [])].join(", ") + `, about $${(t.dollars ?? 0).toFixed(2)}`;
