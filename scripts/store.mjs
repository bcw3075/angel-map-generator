/* The painting store (0.9.0, cheaper painting). Every painting the bridge paints is paid for (about 3.4 cents, and about a cent for the look),
   and before 0.9.0 nothing was ever reused: building the same place again paid for every picture again. So each painting that comes back is
   kept with a small sidecar file beside it in the module's world folder (`store-<key>.json`), named by a key over everything that decides
   the picture (the photograph's own bytes, the prompt, the look's words, the shape, the size, the round, the sample, the mode); an ask whose
   key is already stored is answered from the store at once, at no cost, and never reaches the bridge.
   Practice mode (the world setting `paintMode`): no painting is paid for; the photograph itself stands in for the painting, so a whole build
   with its checks, joins, queue and stairs can be tried for free.
   0.9.1 (the draft painter, draft.md): a third mode, `draft`: a free painter on the owner's PC, reached through the bridge (0.16.0): painted,
   free, for test runs only, never a final; stored under its own sidecars, keyed by the painter's round.
   No Foundry globals at import time: the unit tests run the pure parts (`keyOf`, `storeName`, `estimate`, the tallies) in plain Node. */
import { ID, FLAG } from "./ids.mjs";
import { MASK_MODEL, maskCanvas, uploadMask, checkWay } from "./mask.mjs";
import { draftFacts, frameAt } from "./frame.mjs";
import { voteFacts, voteOf, VOTE_REV } from "./vote.mjs";

/** The sidecar's layout; a change of it changes every key, so old sidecars are never misread. */
export const STORE_REV = 1;

const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
/** SHA-256 (lowercase hex) of a string or bytes; the painter benchmark (bench.mjs `promptHash`) uses it too. */
export const sha = async data => hex(await crypto.subtle.digest("SHA-256", typeof data === "string" ? new TextEncoder().encode(data) : data));

/** The store's key for a picture: the SHA-256 (lowercase hex) of the photograph's bytes' own hash and every other field that decides it,
    as one JSON array, so a change in any field gives another key. */
export async function keyOf({ bytes, prompt, look = "", aspect = "", size = "1K", attempt = 1, sample = 1, practice = false, draft = null, model = null, way = null, rects = null, pick = null }) {
  if (!(bytes instanceof ArrayBuffer || ArrayBuffer.isView(bytes))) throw new Error("A store key needs the photograph's bytes.");
  const bytesHash = await sha(bytes);
  /* 0.9.0 (cheaper painting, slice C; review C6): only a masked fix is another ask (another model, a mask sent with it): its key adds the
     model, the way and its rectangles' hash, and only then, so every key made before stays the same. A contained ask sends Google exactly
     what a plain one sends, so its key IS the plain key (the store keeps the raw answer; containing is a step after) */
  const held = way === "mask" ? [{ model: String(model ?? ""), way: "mask", rects: rects ? (await sha(JSON.stringify(rects))).slice(0, 16) : "" }] : [];
  /* castles part 3, run 2 (the painter's model on a plain ask): a model chosen for the ask (`paintModel`) paints another picture, so it is in
     the key, and only when it is set, so every key made before stays the same; a masked fix is painted on its own model (`held`) */
  const picked = pick && way !== "mask" ? [{ paint: String(pick) }] : [];
  /* 0.9.1 (the draft painter): a draft's slot is "draft:<round>" (`draft` the round as a string, "" when none was seen), so a draft never
     shares a key with a paid or practice painting, nor with another round's; with `draft` null the slot is as before, so every key made
     before stays the same */
  const mode = practice ? "practice" : draft != null ? `draft:${draft}` : "paid";
  return sha(JSON.stringify([STORE_REV, bytesHash, String(prompt ?? ""), String(look ?? ""), String(aspect ?? ""), String(size ?? "1K"), +attempt || 1, +sample || 1, mode, ...held, ...picked]));
}

/** The sidecar's file name (flat, in the module's world folder); practice paintings are kept apart from paid ones. */
/* 0.9.1 (the draft painter): `practice` may also be "draft" (`storeKind`): a draft's sidecar is `store-draft-<key>.json` */
export const storeName = (key, practice) => `store-${practice === "draft" ? "draft-" : practice ? "practice-" : ""}${key}.json`;
/** 0.9.1: which sidecars an ask's painting is kept under, as `storeName` and `storeGet` take it: true practice, "draft", false paid. Pure. */
export const storeKind = p => (p?.practice ? true : p?.draftMode ? "draft" : false);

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
  return upload(blob, storeName(entry.key, entry.draft ? "draft" : !!entry.practice));
}

/** The key of an ask on the paint flag: its photograph's bytes (fetched without the `?v=` query), its prompt, look, aspect, size and try;
    a masked fix's also its model, way and rectangles (`maskFields`); a draft's its round (`draftKey`). */
export async function askKey(ask, { sample = 1, practice = false } = {}) {
  const r = await fetch(String(ask.src).split("?")[0], lim());
  if (!r.ok) throw new Error(`The photograph couldn't be read for the store (${r.status}).`);
  return keyOf({ bytes: await r.arrayBuffer(), prompt: ask.prompt, look: ask.look ?? "", aspect: ask.aspect ?? "", size: ask.size ?? "1K", attempt: ask.attempt ?? 1, sample, practice,
    draft: practice ? null : draftKey(ask), ...maskFields(ask), ...pickFields(ask) });
}
/** Review C4: what a masked ask adds to its key, read only from fields set when it was sent (`way`, `contain`, `maskModel`), never from
    `model`, which the answer overwrites with the painter's: a done flag keys as its waiting ask did. Nothing for any other ask. Pure. */
export const maskFields = ask => (ask?.way === "mask" && ask.contain ? { model: ask.maskModel ?? MASK_MODEL, way: "mask", rects: ask.contain.rects ?? null } : {});
/** Castles part 3, run 2: what a model chosen for an ask adds to its key (`paintModel`, set when the chain started; never `model`, the
    painter's answer). Nothing when none was chosen or the ask is a masked fix (painted on `maskModel`). Pure. */
export const pickFields = ask => (ask?.paintModel && !(ask.way === "mask" && ask.contain) ? { pick: String(ask.paintModel) } : {});
/** 0.9.1 (the draft painter): what a draft ask adds to its key: the round last seen when it was sent (`draftRound`, "" when none), read
    only from fields set when it was sent; null for any other ask. 0.9.3: and that three paintings vote on it (`draftVote`, the vote's rules),
    only then, so every draft key made before stays the same. Pure. */
export const draftKey = ask => (ask?.draftMode && !ask.practice ? `${ask.draftRound ?? ""}${ask.draftVote ? `:vote${ask.draftVote}` : ""}` : null);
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
/* 0.9.1 (the draft painter): and `draft` (kept on an ask as `draftMode`: `draft` is the facts object the bridge reads), only when set and
   never beside practice (practice wins), so every other chain's fields are as before */
export const modeOf = p => ({ fresh: !!p?.fresh, sample: +p?.sample || 1, practice: !!p?.practice, batch: !!p?.batch, bench: p?.bench ?? null, ...(p?.way && p.way !== "plain" ? { way: p.way } : {}), ...(p?.paintModel ? { model: String(p.paintModel) } : {}),
  ...(p?.draftMode && !p.practice ? { draft: true } : {}) });
/** The mode's fields as they sit on an ask or a queue: only what differs from a plain paid ask. */
export const modeFields = ({ fresh = false, sample = 1, practice = false, draft = false, batch = false, bench = null, way = "plain", model = null } = {}) => ({ ...(fresh ? { fresh: true } : {}), ...(sample !== 1 ? { sample } : {}), ...(practice ? { practice: true } : {}),
  ...(draft && !practice ? { draftMode: true } : {}),
  ...(batch ? { batch: true } : {}), ...(bench ? { bench: { case: String(bench.case), run: String(bench.run), ...(bench.fix ? { fix: { of: bench.fix.of ?? null, way: String(bench.fix.way ?? "plain") } } : {}) } } : {}),
  ...(way && way !== "plain" ? { way: String(way) } : {}), ...(model ? { paintModel: String(model) } : {}) });

/** How long an ask may wait for its painting before it is past answering (paint.mjs `stale`, `expireAsks`): 15 minutes, and 45 for a
    batch ask (0.9.0, cheaper painting: Google's Batch usually answers in minutes but may queue). 0.9.1 (the draft painter, review 1 M2): a
    draft costs nothing and the bridge always answers one in the end (painted, or `away` for a stand-in), but it may hold it for its wait
    (`draftWaitS`, or its own default, 420 s, a server setting the module can't read), the painting (up to 420 s), and longer while it works
    through a queue of drafts (bridge 0.16.1; a benchmark sends many at once): so a draft waits DRAFT_STALE_PAD more than its `draftWaitS`,
    and 45 minutes at least. A draft no bridge that paints drafts has spoken for (`known` false: `pending` withholds it) keeps 15 minutes,
    so a world with no such bridge fails it soon with words saying so. Pure. */
export const STALE_MS = 15 * 60e3, BATCH_STALE_MS = 45 * 60e3, DRAFT_STALE_PAD = 720;
export const staleAfter = (p, { known = true } = {}) => (p?.draftMode && !p?.practice ? (!known ? STALE_MS : Math.max(BATCH_STALE_MS, +p.draftWaitS > 0 ? (+p.draftWaitS + DRAFT_STALE_PAD) * 1e3 : 0))
  : p?.batch && !p?.mask ? BATCH_STALE_MS : STALE_MS);   /* 0.9.0 (slice C): the bridge never batches a masked ask */

/** 0.9.1 (the draft painter): whether a bridge that paints drafts has ever said how the PC's painter stands (the world's `draftSeen`). */
export const draftKnown = () => DRAFT_STATES.includes(draftSeenNow().state);
/** Whether an ask is past answering: older than its wait (`staleAfter`: 15 minutes, 45 for a batch ask or a draft, 15 for a draft no
    draft-painting bridge has spoken for) on the server's clock, or from an earlier launch of the world (the server's clock restarts with
    each launch). (0.11.1: here from paint.mjs, so every kind of ask reads the one test.) */
export function stale(p) {
  return pastLaunch(p) || game.time.serverTime - p.at > staleAfter(p, { known: !p.draftMode || draftKnown() }) || p.at > game.time.serverTime + 60000;
}
/** 0.11.1 (bug check 6): whether an ask was made before the world was last started: no painter failed it, its waiting ended with the launch. */
export const pastLaunch = p => (p?.launch ?? null) !== (game.world.lastPlayed ?? null);
/** 0.11.1 (MG-12): whether an answer came back within the hour, so a repaint may still be paid for: on the server's clock and in this launch
    alone. `done` is the answering page's own clock, another computer's: two hours behind, it stopped every repaint. */
export const freshAnswer = p => { const age = game.time.serverTime - (p?.doneAt ?? -Infinity); return !pastLaunch(p) && age >= 0 && age < 3600e3; };

/* ---------- 0.11.1 (bug check 8, 9; MG-9): one ask at a time on a scene, and one page that carries it on ---------- */
/** This page's own name. An ask carries it (`page`) beside its GM (`by`): the same GM signed in on two pages had both check a painting and
    both pay for its repaint. Another page of that GM's takes an ask over only when it loads (paint.mjs `resume`). */
export const PAGE = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
/** Whether an ask is this page's to carry on (one from before 0.11.1 names no page: its GM's). */
export const mine = p => !!p && p.by === game.user.id && (p.page == null || p.page === PAGE);
/** Whether `p` is still the scene's ask and still this page's: tested before every write that follows an await, so nothing of an old ask is
    written onto the one that replaced it. */
export const still = (scene, p) => { const now = scene.getFlag(ID, "paint"); return now?.seq === p.seq && mine(now); };
/** 0.11.1 (review 4): whether another page of this GM's, `page`, is still open: the pages of one browser answer each other. True when that
    can't be asked, so nothing is taken from a page that may be at work. `listen` starts answering, once a page. */
let line = null; const calls = new Map();
export function listen() {
  if (line || typeof BroadcastChannel === "undefined") return;
  line = new BroadcastChannel(`${ID}-pages`);
  line.onmessage = ({ data }) => { if (data?.ask === PAGE) line.postMessage({ here: PAGE }); else if (data?.here) calls.get(data.here)?.(true); };
}
export function pageOpen(page, waitMs = 3000) {
  if (!line) return Promise.resolve(true);
  return new Promise(ok => { const end = v => { clearTimeout(bell); calls.delete(page); ok(v); }, bell = setTimeout(() => end(false), waitMs); calls.set(page, end); line.postMessage({ ask: page }); });
}
/** How long a painting that came back may take to be checked, joined or laid before its page is taken to be away. */
export const WORK_MS = 10 * 60e3;
/** Why nobody may ask for another picture on a scene now, in words, or null: an ask still waiting, a refused one waiting for the hour, or a
    painting that came back and is still being checked or laid. A flight's own unlaid sheet doesn't stop that flight (`flight`). */
export function busyWith(p, st = null, flight = null) {
  if (!p) return null;
  const wait = "That scene is still being painted; wait for it to finish.", age = game.time.serverTime - (p.doneAt ?? p.at ?? 0), now = !pastLaunch(p) && age < WORK_MS;
  if (p.state === "waiting") return stale(p) ? null : wait;
  if (p.bench) return null;   /* a benchmark's sample is never laid: it holds nothing up */
  if (p.state === "failed") return p.limit === "hour" && !p.stopped && now ? "That scene waits for the bridge's hourly painting limit and goes on by itself; wait for it, or allow more paintings this hour." : null;
  if (p.state !== "done") return null;
  if (p.stairs) return !p.placed && p.stairs !== flight && (flight || now) ? wait : null;
  const work = p.part === "surround" ? !st?.floors?.[p.floor]?.frame?.surround : p.part === "roofsheet" ? !p.alone && st?.sheets?.[p.sheet]?.painted !== p.path : p.round != null && !p.check;
  return work && now ? wait : null;
}
const gone = () => Object.assign(new Error("Another ask has taken that scene."), { gone: true });
/** Throws unless an ask may be made now: one that follows another (`link.from`, that ask's seq) only while that one is still the scene's, with
    `gone` on the error when it isn't (nothing to tell anyone: whoever took the scene goes on); any other only when the scene isn't busy. */
export function mayAsk(scene, link = null, flight = null) {
  const p = scene.getFlag(ID, "paint");
  if (link?.from != null) { if (!p || p.seq !== link.from || !mine(p)) throw gone(); return; }
  const why = busyWith(p, scene.getFlag(ID, FLAG), flight); if (why) throw new Error(why);
}
const following = new Set();   /* the asks this page has already followed with another: one ask is followed once, whoever calls */
/** 0.11.1 (bug check 7): what is kept of asks the bridge may still be painting when another takes their place, so a painting that comes back
    late is stored and counted, not paid for again: the last three. */
const lateOf = p => { const l = Array.isArray(p?.was) ? p.was : []; if (!p?.seq || p.bench || p.draftMode || !forBridge(p) || !(p.state === "waiting" || p.expired)) return l;
  return [...l, Object.fromEntries(["seq", "key", "floor", "part", "stairs", "attempt", "round", "size", "aspect", "src", "page", "by"].filter(k => p[k] != null).map(k => [k, p[k]]))].slice(-3); };

/** Whether the bridge may be handed an ask: one answered from the store, or a practice one, is never the bridge's (both are answered on
    the asking page at once). */
export const forBridge = p => !!p && p.from !== "store" && !p.practice;

/** Writes an ask on the scene's paint flag the one way both kinds of ask use (writer.mjs `requestPaint`, stairs.mjs `requestStairs`):
    adds its mode and its store key, then answers it at once from the store, or in practice mode with its own photograph; otherwise the
    bridge takes it. A store that fails never holds a painting up: the ask goes to the bridge as before. Returns the ask's seq. */
export async function sendAsk(scene, ask, { fresh = false, sample = 1, practice = null, draft = null, batch = false, bench = null, way = "plain", model = null, link = null } = {}) {
  /* 0.11.1: `link` ({ from, also, mark }): the ask this one follows (`mayAsk`), what else of the scene changes with it in the same write (the
     queue without this floor: a page closed between two writes asked the floor twice, or never), and marks for the ask itself */
  mayAsk(scene, link, ask.stairs ?? null);
  checkWay(way ?? "plain");   /* review C11 */
  /* the mode is read from the setting only for the first ask of a chain; every later one is handed it (modeOf) */
  const setting = practice == null ? game.settings.get(ID, "paintMode") : null, prac = practice ?? setting === "practice";
  /* 0.9.1 (the draft painter): a draft only when no practice: practice wins; a chain that says practice (true or false) but not draft is no draft */
  const drf = !prac && !!(draft ?? (practice == null && setting === "draft"));
  if (drf) {
    /* 0.9.1: a draft is a first painting only, on the PC's painter: never a repaint, a fix, a second try or a benchmark's fix case */
    if ((ask.round ?? 1) >= 2 || ask.fixAsk || ask.fix || (ask.attempt ?? 1) > 1 || bench?.fix) throw new Error("A draft is a first painting only: it is never repainted, fixed or asked again.");
    batch = false; way = "plain"; model = DRAFT_MODEL;
  }
  Object.assign(ask, modeFields({ fresh, sample, practice: prac, draft: drf, batch, bench, way, model }));
  if (drf) {
    /* no look (the bridge refuses a draft's look), no batch, no mask or containing: the facts the painter is told (frame.mjs `draftFacts`),
       the round last seen (its key's) and how long it may wait for the PC (`draftWaitS`, 0 the bridge's own) */
    for (const k of ["look", "lookSrc", "batch", "contain", "mask", "maskModel"]) { if (k === "look" && ask.look) ask.wouldLook = true; delete ask[k]; }
    ask.draft = askFacts(scene, ask); ask.draftRound = seenRound();
    if (ask.draft.vote) ask.draftVote = VOTE_REV; else delete ask.draftVote;   /* 0.9.3: kept beside `draft`, which the answer writes over */
    const wait = draftWait(); if (wait) ask.draftWaitS = wait;
  }
  /* 0.9.0 (cheaper painting, slice C): a masked fix is painted by the model that reads a mask (part of its key; `maskModel`, set here once,
     so the answer's own `model` never changes the key, review C4) */
  const masked = way === "mask" && !!ask.contain;
  if (masked) ask.maskModel = MASK_MODEL;
  let key = null, hit = null;
  try { key = await askKey(ask, { sample, practice: prac }); } catch (e) { console.warn(`${ID} | the store's key`, e); }   /* (a draft's round from the ask, `draftKey`) */
  if (key) ask.key = key;
  /* review B1: the words as sent, hashed (the painter's prompt and the look's): the answer replaces `look` with the look's result, so the
     benchmark's record and its gate (bench.mjs, `pb-gate`) read the hash from here */
  try { ask.words = (await sha(JSON.stringify([String(ask.prompt ?? ""), String(ask.look ?? "")]))).slice(0, 16); } catch (e) { console.warn(`${ID} | the ask's words`, e); }
  /* a stored painting with no look is no answer to an ask that wants one (paid mode), or the check would judge it "no look" for the store's sake */
  /* castles part 2, slice D (a roof painted once): the painting this page is still putting in the store is waited for first, so a roof
     asked again on the next level finds the one just painted; and a fresh build takes what it painted itself (stored since its queue's
     `rev`, the build's start on this page's clock), never what was there before it */
  const since = fresh && ask.queue ? parseInt(ask.queue, 36) : null;
  if (key && (!fresh || since)) { await storeIdle(); hit = await storeGet(key, drf ? "draft" : prac); if (hit && !hit.look && ask.look && !prac) hit = null; if (hit && fresh && !(+hit.at >= since)) hit = null; }
  if (hit) ask.from = "store";
  /* 0.11.1 (review 1): while what was paid for can't be kept, nothing more is paid for (every upload of a build failed and all of it was still
     bought, then lost) */
  else if (!prac && !drf && !(await storeKept())) throw Object.assign(new Error("the paintings already paid for can't be saved in the world's folder"), { noStore: true });
  /* the mask the bridge sends with the picture: made only when the bridge will paint it (no store hit, not practice); exactly the sent
     picture's size (the rectangles were measured on it) */
  if (!hit && masked && !prac && !drf) ask.mask = await uploadMask(scene, `${scene.id}-mask-${ask.seq}.png`, maskCanvas(ask.contain.w, ask.contain.h, ask.contain.rects));
  /* 0.11.1: asked again here: the store and the mask were waited for, and the scene may have been taken meanwhile */
  mayAsk(scene, link, ask.stairs ?? null);
  const before = scene.getFlag(ID, "paint"), step = link?.from != null ? `${scene.id}|${link.from}` : null, was = lateOf(before);
  if (step) { if (following.has(step)) throw gone(); following.add(step); }
  if (before?.seq >= ask.seq) ask.seq = before.seq + 1;   /* every ask its own number, also two in one millisecond */
  Object.assign(ask, { page: PAGE, ...(was.length ? { was } : {}), ...(link?.mark ?? {}) });
  try { await scene.update({ [`flags.${ID}.paint`]: foundry.data.operators.ForcedReplacement.create(ask), ...(link?.also ?? {}) }); }
  catch (e) { if (step) following.delete(step); throw e; }
  /* answered on the next turn, after the caller's own next write (paintNext takes the floor off the queue, the repaint writes the floor's
     picture), so the answer's notice can't run ahead of them; two separate updates, so noticePaint sees "waiting" and then "done" */
  if (hit || prac) setTimeout(() => { selfAnswer(scene, ask, hit); }, 0);
  return ask.seq;
}

/** 0.9.1 (the draft painter): the painter's model a draft is asked of; the bridge paints an ask with `draft` and this model on the PC. */
export const DRAFT_MODEL = "local-klein";
/** The draft facts of an ask on its scene: its floor, part, frame (`fi`) or flight read from the place flag (frame.mjs `draftFacts`).
    0.9.3: with `vote` (vote.mjs `voteFacts`) for a building's floor, only while the PC's painter says it votes (`draftSeen.vote`): with an
    older bridge or helper, or voting off on the PC, every ask is as before. */
export function askFacts(scene, ask) {
  const st = scene?.getFlag?.(ID, FLAG), place = st?.model; if (!place) return { setting: "indoor" };
  const fr = ask.part === "frame" ? frameAt(st.floors?.[ask.floor], ask.fi ?? 0) : null;
  const facts = draftFacts(place, ask.stairs ? place.floors.find(f => f.id === ask.floor) : ask.floor, { part: ask.part ?? null, flight: ask.stairs ?? null, frame: fr?.R ?? null });
  let vote = null;
  if (draftSeenNow().vote === true) { try { vote = voteFacts(place, ask.floor, { facts, frame: fr?.R ?? null, pad: fr ? fr.pad : st.floors?.[ask.floor]?.pad ?? null }); } catch (e) { console.warn(`${ID} | the vote's boxes`, e); } }
  return vote ? { ...facts, vote } : facts;
}
/** The PC painter's state last seen (`draftSeen`, written by `draftSeenSet`), or {}. */
export function draftSeenNow() { try { const v = game.settings.get(ID, "draftSeen"); return v && typeof v === "object" ? v : {}; } catch { return {}; } }
/** The PC painter's round last seen, or null. */
const seenRound = () => { const r = draftSeenNow().round; return r == null || r === "" ? null : r; };
/** The world's `draftWaitS` (seconds a draft may wait for the PC, 1 to 3600), or 0 for the bridge's own. */
export function draftWait() { try { const v = Math.round(+game.settings.get(ID, "draftWaitS")); return v >= 1 && v <= 3600 ? v : 0; } catch { return 0; } }
export const DRAFT_STATES = ["ready", "busy", "paused", "away"];
/** A painter's round as kept: a number, or a short string; null for anything else (`{ again: true }`, nothing). Pure. */
export const roundOf = r => (typeof r === "number" && Number.isFinite(r) ? r : typeof r === "string" && r.trim() && r.length <= 40 ? r.trim() : null);
/** What the bridge says of the PC's painter (`{ state, round, at }`) as it is kept, or null when it isn't one. Pure. */
export function draftSeenOf(x) {
  if (!x || typeof x !== "object" || !DRAFT_STATES.includes(x.state)) return null;
  const at = typeof x.at === "string" && !Number.isNaN(Date.parse(x.at)) ? x.at : null;
  return { state: x.state, round: roundOf(x.round), at, ...(x.vote === true ? { vote: true } : {}) };   /* 0.9.3: it votes between three paintings */
}
/** Whether a seen state is worth writing over the kept one: only when the state, the round or (0.9.3) whether it votes changed (the bridge says it every minute). Pure. */
export const draftChanged = (was, now) => !!now && (was?.state !== now.state || String(was?.round ?? "") !== String(now.round ?? "") || !!was?.vote !== !!now.vote);
/** api.paint.draft.seen: the bridge (on its own page, when the PC's painter changes and at most once a minute) tells how it stands; kept in
    the world setting `draftSeen` only when its state or round changed, so every GM page reads it. Returns { written, seen }. */
export async function draftSeenSet(x) {
  const now = draftSeenOf(x); if (!now) throw new Error(`The PC painter's state is one of ${DRAFT_STATES.join(", ")}.`);
  const was = draftSeenNow();
  if (!draftChanged(was, now)) return { written: false, seen: was };
  if (!game.user?.isGM) throw new Error("Only a GM page can keep the PC painter's state.");
  const v = { ...now, at: now.at ?? new Date().toISOString() };
  await game.settings.set(ID, "draftSeen", v);
  return { written: true, seen: v };
}
/** The dialog's words for the PC's painter: "ready (round 7)", "busy", "paused", "away" or "not seen yet". Pure. */
export const draftWords = s => (DRAFT_STATES.includes(s?.state) ? `${s.state}${s.state === "ready" && s.round != null && s.round !== "" ? ` (round ${s.round})` : ""}` : "not seen yet");

/** Answers a stored or practice ask on the asking page: with the stored painting `hit` and its look at no cost, or in practice with the
    ask's own picture. A failure is said and the ask answered failed, so the build's usual failure path runs and nothing waits. */
export async function selfAnswer(scene, ask, hit = null) {
  const what = hit ? "stored" : "practice";
  const result = hit ? { path: hit.path, model: hit.model, cost: 0, seconds: 0, ...(hit.look ? { look: { ...hit.look, cost: 0 } } : {}), reused: { cost: hit.cost ?? 0, at: hit.at }, ...(hit.draft ? { costFrom: "draft", draft: { round: hit.round ?? null, ...(hit.votes ? { votes: hit.votes } : {}), ...(hit.unvoted ? { unvoted: hit.unvoted } : {}) } } : {}) }
    : { path: String(ask.sharp ?? ask.src).split("?")[0], model: "practice (the photograph itself)", cost: 0, seconds: 0 };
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
  if (p?.state !== "waiting" || forBridge(p) || !mine(p)) return false;
  const hit = p.from === "store" ? await storeGet(p.key, storeKind(p)) : null;
  if (p.from === "store" && !hit) { const paint = await import("./paint.mjs"); await paint.answer(scene.id, p.seq, { failed: "The stored painting is gone; ask for this painting again." }); return true; }
  await selfAnswer(scene, p, hit); return true;
}

/* ---------- what really happened, and an honest estimate ---------- */
/** The stored entry for a painting that came back paid (or in practice): what the store keeps of the paint flag `p`. Pure. */
export function entryOf(p, at = Date.now()) {
  /* 0.9.0 (slice C): the raw answer, never the contained picture, so a key still means "what Google returned" */
  return { v: STORE_REV, key: p.key, practice: !!p.practice, ...(p.draftMode && !p.practice ? { draft: true, round: roundOf(p.draft?.round), ...voteOf(p.draft, !!p.draftVote) } : {}), kind: p.stairs ? "stairs" : p.part === "roofsheet" ? "roofsheet" : "paint", path: p.raw ?? p.path, model: p.model ?? "", size: p.size ?? "1K", aspect: p.aspect ?? "",
    cost: +p.cost || 0, seconds: +p.seconds || 0, look: p.look?.text && !p.look.failed ? { text: p.look.text, model: p.look.model ?? "", cost: +p.look.cost || 0 } : null, src: String(p.src ?? "").split("?")[0], at };
}

/** What an ask that came back adds to its scene's tally `{ paid, reused, practice, looks, dollars }`. Pure. */
/* 0.9.1 (the draft painter): a draft painting adds `draft` (and the round, `draftRound`), a stand-in for one the PC couldn't paint `standIn`
   (and the painter's state, `standInState`); neither is paid, and neither field is there until one is counted */
/* independent review (M1): a draft ask a paid painter answered (`draftPaid`) is paid: counted with the paid ones, its dollars too, and
   named (`draftPaid`) so the build's words say so */
/** 0.9.1 (live test build 1): a floor's check as it is written over the one kept (`was`): a scene update merges objects, so a paid or practice
    painting laid over a draft's would keep the old check's `draft`, `standIn` and `draftPaid`, and the floor would still read as a draft
    (its words, and the look refused). The marks the new check doesn't carry are written as null; a check over one with no such marks is
    the check itself, unchanged. Pure. */
export function checkOver(was, check) {
  const gone = ["draft", "standIn", "draftPaid"].filter(k => was?.[k] != null && check?.[k] == null);
  /* 0.9.3: and inside the draft's own mark, how the last one was voted */
  const old = check?.draft ? ["votes", "unvoted"].filter(k => was?.draft?.[k] != null && check.draft[k] == null) : [];
  return gone.length || old.length ? { ...check, ...Object.fromEntries(gone.map(k => [k, null])), ...(old.length ? { draft: { ...check.draft, ...Object.fromEntries(old.map(k => [k, null])) } } : {}) } : check;
}
export const freeDraft = p => !!(p?.draftMode && !p.practice && !p.draftPaid);
export function tallyAdd(t, p) {
  const o = { paid: 0, reused: 0, practice: 0, looks: 0, dollars: 0, ...(t ?? {}) }, paid = !p.reused && !p.practice && !freeDraft(p);
  if (p.reused) o.reused++; else if (p.practice) o.practice++;
  else if (p.draftPaid) { o.paid++; o.draftPaid = (o.draftPaid ?? 0) + 1; }
  else if (p.draftMode && p.standIn) { o.standIn = (o.standIn ?? 0) + 1; o.standInState = String(p.standIn.state ?? "away"); }
  else if (p.draftMode) { o.draft = (o.draft ?? 0) + 1; const r = roundOf(p.draft?.round); if (r != null) o.draftRound = r;
    /* 0.9.3: how many were voted, and how many wanted a vote and are one painting */
    const v = voteOf(p.draft, !!p.draftVote); if (v.votes) o.voted = (o.voted ?? 0) + 1; else if (v.unvoted) o.unvoted = (o.unvoted ?? 0) + 1; }
  else o.paid++;
  if (paid && p.look?.text) o.looks++;
  if (p.part === "roofsheet") o.sheets = (o.sheets ?? 0) + 1;   /* castles part 3, run 2: the roof sheet, counted among the rest and named */
  if (paid) o.dollars = round4(o.dollars + (+p.cost || 0) + (+p.look?.cost || 0));
  return o;
}
/** What a paid ask adds to the world's running counts `paintStats` (reused, practice and benchmark asks add nothing). Pure. */
export const STATS0 = { first: 0, repaints: 0, flights: 0, sheets: 0, pictures: 0, dollars: 0 };
export function statsAdd(s, p) {
  const o = { ...STATS0, ...(s ?? {}) };
  if (p.reused || p.practice || p.bench || freeDraft(p)) return o;   /* 0.9.0 (cheaper painting): a benchmark's samples would skew the repaint rate; 0.9.1: a draft is free and never repainted */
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
/* 0.11.1 (review 1): the paintings that couldn't be put in the store, by key: tried again before anything more is paid for, and never said to
   be in the store */
const unkept = new Map();
function keep(entry) {
  const put = storePut(entry).then(() => { unkept.delete(entry.key); }, e => { unkept.set(entry.key, entry); console.warn(`${ID} | keeping the painting in the store`, e); });
  puts.add(put); put.finally(() => puts.delete(put));
  return put;
}
/** Whether every painting this page paid for is in the store, those that weren't tried twice more first. Never throws. */
export async function storeKept(pauseMs = 1500) {
  for (let i = 0; i < 2; i++) {
    await storeIdle(); if (!unkept.size) return true;
    if (i) await new Promise(r => setTimeout(r, pauseMs));
    await Promise.all([...unkept.values()].map(keep));
  }
  return !unkept.size;
}
/** Whether the painting of ask `p` can be had again without paying (or never cost anything). */
export async function inStore(p) { await storeIdle(); return !!(p.reused || p.practice || freeDraft(p) || (p.key && !unkept.has(p.key))); }
/** Counts a finished ask once (its scene's tally, the world's paid counts) and keeps a paid or practice painting in the store. Never throws
    and never holds the check up: each part warns on its own. */
export function recordDone(scene, p) {
  const k = `${scene.id}|${p.seq}`; if (counted.has(k)) return; counted.add(k);
  /* the tally lives inside the place flag, written by a dotted path, so nothing else of the place is touched */
  const was = tallies.get(scene.id) ?? Promise.resolve();
  /* 0.11.1: and that it is counted (`counted`, its seq), in the same write, so a page that loads later counts and stores one that came back
     while away, once (paint.mjs `resume`) */
  const next = was.then(() => { const now = scene.getFlag(ID, "paint"), at = now?.seq === p.seq ? "paint" : now?.late?.seq === p.seq ? "paint.late" : null;
    return scene.update({ [`flags.${ID}.${FLAG}.tally`]: tallyAdd(scene.getFlag(ID, FLAG)?.tally, p), ...(at ? { [`flags.${ID}.${at}.counted`]: p.seq } : {}) }); }).catch(e => console.warn(`${ID} | the scene's tally`, e));
  tallies.set(scene.id, next);
  if (!p.reused && !p.practice && !freeDraft(p)) statsChain = statsChain.then(() => game.settings.set(ID, "paintStats", statsAdd(game.settings.get(ID, "paintStats"), p))).catch(e => console.warn(`${ID} | the painting counts`, e));
  if (p.key && p.path && !p.reused && draftStorable(p)) keep(entryOf(p));
}
/** 0.9.1 (the draft painter): whether a done ask may go into the store as far as drafts go: any ask that isn't a draft; a draft only when it
    was painted (never a stand-in) by the round its key was made with (a round seen at the answer that differs, or none, is not stored, so
    the key's round always says what painted it). 0.9.3: one that asked for a vote only when it was voted, or when there was no empty floor
    to vote on (asked again, it would be the same); a vote that failed, took too long or gave way is tried again next time. Pure. */
export const draftStorable = p => !p?.draftMode || p.practice || (!p.standIn && !p.draftPaid && roundOf(p.draft?.round) != null && String(roundOf(p.draft.round)) === String(p.draftRound ?? "")
  && (!p.draftVote || !!voteOf(p.draft, true).votes || p.draft.unvoted === "nofloor"));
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
export const tallyWords = t => [`paid ${t.paid ?? 0}`, `reused ${t.reused ?? 0}`, ...(t.draftPaid ? [`${t.draftPaid} of them ${t.draftPaid > 1 ? "draft asks" : "a draft ask"} painted by the paid painter (check the bridge)`] : []), ...(t.practice ? [`practice ${t.practice}`] : []), ...(t.draft ? [`${t.draft} draft painting${t.draft > 1 ? "s" : ""} (free${t.draftRound != null ? `, round ${t.draftRound}` : ""}${t.voted ? `, ${t.voted} voted from 3 paintings` : ""}${t.unvoted ? `, ${t.unvoted} not voted (one painting)` : ""})`] : []),
  ...(t.standIn ? [`${t.standIn} stand-in${t.standIn > 1 ? "s" : ""} (the unpainted photograph: the PC's draft painter was ${t.standInState ?? "away"})`] : []), ...(t.copied ? [`${t.copied} towers laid from their set's painting at no cost`] : []), ...(t.sheets ? [`the roof sheet ${t.sheets > 1 ? `asked ${t.sheets} times` : "asked once"}`] : []), ...(t.sheetRoofs ? [`${t.sheetRoofs} roofs laid from the roof sheet at no cost`] : [])].join(", ") + `, about $${(t.dollars ?? 0).toFixed(2)}`;
