/* The painter benchmark (0.9.0, cheaper painting). Google's image model repaints our photograph of a floor at random and strays from the
   model (it adds, doubles or moves furniture, paints stairs outside their squares, leaves a named piece unpainted). A prompt fix used to be
   "proved" by rebuilding and repainting a whole place once. Now a few fixed cases are each painted N times (the store keeps every sample,
   so each is paid once ever), the checks' verdicts are recorded per sample, and the rates go into the learning ledger
   (tools/ledger/painter.jsonl), where the unit test `pb-gate` holds every changed prompt of a case to a benchmark line.
   The pure parts (the cases, the asks they make, the summaries and scores) run in plain Node; the rest runs on a GM's page. */
import { voteOf } from "./vote.mjs";
import { ID, FLAG } from "./ids.mjs";
import { placeFromBrief } from "./brief.mjs";
import { framesOf, framed, frameAt } from "./frame.mjs";
import { padTo, forPainter, hasCloseUp, segments } from "./place.mjs";
import { askWords, buildPlace, requestPaint, upload } from "./writer.mjs";
import { lightSide } from "./render.mjs";
import { stairsWords, requestStairs, sheetOf, sheetSpill, placeholder, SPILL } from "./stairs.mjs";
import { sha, storeGet, storeIdle } from "./store.mjs";
import { paintView, judgeBoth, stale, fixOf, keepsFirst, REPAINT_FOR } from "./paint.mjs";
import { loadCropped, needsRepaint, changedPieces } from "./check.mjs";
import { WAYS, checkWay, lookOfHeld } from "./mask.mjs";

/** The season every benchmark place is built in: a build reads it from the game clock, which would change the painter's words with the date. */
export const BENCH_SEASON = "summer";
/** A case's place: the brief's, its season fixed. Pure. */
export function benchPlace(brief) {
  const p = placeFromBrief(brief);
  if (p.yard && !p.yard.season) p.yard.season = BENCH_SEASON;
  return p;
}

/* the building a frame paints, by its kind's words (a castle's ids are its parts' names: keep, store, stable) */
const bldIs = (place, R, re) => R.bld != null && re.test(`${R.bld} ${place.buildings?.find(b => b.id === R.bld)?.kind ?? ""}`);
const inside = (R, q) => q.x >= R.x && q.y >= R.y && q.x + q.w <= R.x + R.w && q.y + q.h <= R.y + R.h;
const guardFloor = place => place.floors.find(f => f.rooms.some(r => r.purpose === "guardroom" && r.bld != null && bldIs(place, { bld: r.bld }, /keep/)));

const HOUSE = { kind: "house", size: "small", means: "humble", condition: "kept", seed: 1, upper: 1 };
const FORT = { kind: "castle", size: "small", means: "comfortable", condition: "kept", seed: 1, frames: true };

/** The fixed cases. `floor` a floor's id or a test on a floor; `frame` a test on one of its frames (frame.mjs `framesOf`), so a layout
    change can't point a case at another building unseen; `flight` a test on a flight of stairs; `only: "surround"` the ground round the
    frames alone; `painted` the case's scene is built painted (its floors under the stairs' sheet must be painted). */
export const CASES = [
  { id: "smithy-ground", brief: { kind: "smithy", size: "medium", means: "comfortable", condition: "kept", seed: 1 }, floor: "ground",
    why: "a lone building painted whole: the common case, and the one the check's limits were set on" },
  { id: "house-upper", brief: HOUSE, floor: "upper", frame: R => !!R.up, painted: true,
    why: "a lone building's upper floor, painted in its frame on the ground floor's own painting" },
  { id: "house-stairs", brief: HOUSE, flight: f => f.lower === "ground" && f.upper === "upper", painted: true,
    why: "a flight's close-up sheet: the painter keeps painting the stairs outside their squares" },
  { id: "farm-ground", brief: { kind: "farm", size: "small", means: "humble", condition: "kept", seed: 1 }, floor: "ground", only: "surround",
    why: "the ground round a site's buildings, painted alone (no look, no check)" },
  { id: "fort-keep", brief: FORT, floor: "ground", frame: (R, place) => bldIs(place, R, /keep/),
    why: "a castle building's frame inside the curtain: the keep on the ground floor" },
  { id: "fort-stable", brief: FORT, floor: "ground", frame: (R, place, floor) => bldIs(place, R, /stable/) && floor.pieces.some(q => q.kind === "trough" && inside(R, q)),
    why: "the stable's frame, with the trough the painter keeps leaving unpainted" },
  /* the guardroom (and its weapon rack, the one the painter doubled) is on the keep's ground floor, the same frame as fort-keep, so this
     case is the keep's floor with the captain's room instead, with the rack in it (castles part 2, slice A: the captain's room moved up from
     the floor above the guardroom, which is all bunks now, to the walk's level; the case follows the room) */
  { id: "fort-guardroom", brief: FORT, floor: (f, place) => { const g = guardFloor(place); return !!g && (f.elev ?? 0) > (g.elev ?? 0) && f.rooms.some(r => r.kit === "captain" && bldIs(place, r, /keep/)); },
    frame: (R, place, floor) => bldIs(place, R, /keep/) && !R.roof && floor.pieces.some(q => q.kind === "rack" && q.bld === R.bld),
    why: "the keep's frame on the floor with the captain's room above the guardroom, with a weapon rack the painter doubled (the guardroom itself is fort-keep's frame)" },
  { id: "crypt", brief: { kind: "crypt", size: "medium", means: "grand", condition: "tended", entrance: "house", seed: 1 }, floor: f => f.outside === "rock", frame: () => true,
    why: "below ground: the crypt level under its chapel, in its frame of rock" },
  { id: "inn-roof", brief: { kind: "inn", size: "medium", means: "comfortable", condition: "kept", seed: 1 }, floor: "upper", frame: R => !!R.roof && !R.flat,
    why: "a roof's frame on an upper floor: a building with no floor that high (no look, no check)" }
];
export const CASE_IDS = CASES.map(c => c.id);
export const caseOf = id => { const c = CASES.find(x => x.id === id); if (!c) throw new Error(`There is no benchmark case "${id}" (the cases: ${CASE_IDS.join(", ")}).`); return c; };

/** Where a case points on its built place: `{ floor, fi, only, flight }` (`fi` the frame's index on the floor, null on an unframed floor).
    Throws with plain words when the place no longer has what the case names, or has it twice. Pure. */
export function resolveCase(place, c) {
  const say = w => { throw new Error(`The benchmark case ${c.id} ${w}: the place's layout changed, so look at the case in scripts/bench.mjs before measuring it.`); };
  if (c.flight) {
    const hits = (place.stairs ?? []).filter(f => c.flight(f, place));
    if (hits.length !== 1) say(`finds ${hits.length} flights of stairs (one expected)`);
    return { floor: hits[0].lower, fi: null, only: null, flight: hits[0].id };
  }
  const fls = place.floors.filter(f => (typeof c.floor === "function" ? c.floor(f, place) : f.id === c.floor));
  if (fls.length !== 1) say(`finds ${fls.length} floors (one expected)`);
  const floor = fls[0], Rs = framesOf(place, floor);
  if (c.only === "surround") { if (!Rs.length) say(`finds no frames on the ${floor.id} floor, so no ground painted round them`); return { floor: floor.id, fi: 0, only: "surround", flight: null }; }
  if (!c.frame) { if (Rs.length) say(`expects the ${floor.id} floor painted whole, but it has ${Rs.length} frames`); return { floor: floor.id, fi: null, only: null, flight: null }; }
  const hits = Rs.map((R, i) => ({ R, i })).filter(({ R }) => c.frame(R, place, floor));
  if (hits.length !== 1) say(`finds ${hits.length} frames on the ${floor.id} floor (one expected)`);
  return { floor: floor.id, fi: hits[0].i, only: "frame", flight: null };
}

/** The text a case's words are hashed from: the painter's prompt and the look's words (a change in either changes what is measured). */
export const askText = a => JSON.stringify([String(a?.prompt ?? ""), String(a?.look ?? "")]);
/** The first 16 hex characters of the SHA-256 of a text: a case's words, as the ledger and the gate (`pb-gate`) keep them. */
export const promptHash = async text => (await sha(String(text))).slice(0, 16);

/** The ask today's code sends for a case, composed by the very functions `requestPaint` and `requestStairs` use (writer.mjs `askWords`,
    stairs.mjs `stairsWords`) on the place as a painted build records it (frame.mjs `framesOf`, the photographs' pads, the painter's
    photograph without stairs): `{ floor, fi, only, flight, prompt, look, aspect }`, `look` null where nothing is looked for (the ground, a
    roof's frame, a flight's sheet). Pure. */
export function caseAsk(place, c) {
  const r = resolveCase(place, c);
  if (r.flight) { const flight = place.stairs.find(f => f.id === r.flight); return { ...r, prompt: stairsWords(place, flight, 1), look: null, aspect: sheetOf(flight).aspect }; }
  const f = place.floors.find(x => x.id === r.floor), Rs = framesOf(place, f);
  if (r.only === "surround") return { ...r, ...askWords(place, r.floor, { part: "surround", R: Rs[0], Rs }), aspect: padTo(place).aspect };
  const R = r.fi != null ? Rs[r.fi] : null, pad = R ? padTo(framed(place, forPainter(f), R).place) : padTo(place);
  return { ...r, ...askWords(place, r.floor, { R, pad, stairsFree: forPainter(f) !== f }), aspect: pad.aspect };
}

/* ---------- the numbers ---------- */
const round = (x, k = 100) => Math.round(x * k) / k;
const mean = xs => (xs.length ? round(xs.reduce((m, x) => m + x, 0) / xs.length) : null);
/** The look's major findings by sort, from a recorded look (check.mjs `judgeLook`, the count's answer): `moved` an added box that is a
    listed piece painted far from its place (`moved`, or pulled out from its wall, `stray`); `doubled` a second copy of a listed piece
    (`second`); `added` any other major added thing (a piece of no listed kind, a wall the render lacks); `missing` a major listed piece
    nobody saw (a moved one is counted once, as moved). Pure. */
export function lookKinds(look) {
  const a = (look?.added ?? []).filter(x => x.major), m = (look?.missing ?? []).filter(x => x.major && !x.moved);
  return { added: a.filter(x => !x.moved && !x.second).length, doubled: a.filter(x => x.second && !x.moved).length, moved: a.filter(x => x.moved).length, missing: m.length };
}
/** One case's samples (the records `afterBench` makes) in numbers: `repaint` how many the pixel check would send back, the means of its
    doubtful squares and of the look's major findings, the look's findings by sort (lookKinds), a flight's spill, and what was paid.
    A number that doesn't apply to the case (no pixel check on the ground, no look on a roof, no spill but on a flight) is null. Pure. */
/* independent review (L5): a draft sample the PC's painter didn't paint (`standIn`, the photograph itself) is no painting: it is left out of
   every number (`n` too) and counted apart as `standIns` */
export function summarise(samples = []) {
  const stand = samples.filter(s => s.standIn).length; samples = samples.filter(s => !s.standIn);
  const ok = samples.filter(s => !s.failed), judged = ok.filter(s => Number.isFinite(s.runs)), looked = ok.filter(s => s.look && !s.look.none), sheets = ok.filter(s => s.spill);
  const sum = k => (looked.length ? looked.reduce((m, s) => m + lookKinds(s.look)[k], 0) : null);
  return { n: samples.length, failed: samples.length - ok.length, repaint: judged.length ? judged.filter(s => s.repaint).length : null, runsMean: mean(judged.map(s => s.runs)),
    majorMean: mean(looked.map(s => +s.look.major || 0)), added: sum("added"), doubled: sum("doubled"), moved: sum("moved"), missing: sum("missing"),
    spillMean: mean(sheets.map(s => +s.spill.worst || 0)), spillOver: sheets.length ? sheets.filter(s => s.spill.over).length : null,
    dollars: round(samples.reduce((m, s) => m + (+s.cost || 0) + (+s.lookCost || 0), 0), 1e4), ...(stand ? { standIns: stand } : {}) };
}
export const FAULTS = ["added", "doubled", "moved", "missing", "swapped"];
/** How well the checks agree with a judge's eye: `labels` { "<case>/<sample>": { bad, added, doubled, moved, missing, swapped, spill, note } }.
    For the pixel check (a flight's sheet: its spill over the limit) and the look apart, `{ tp, fp, tn, fn }`: positive is "the check wanted
    a repaint" (needsRepaint; the look's major > 0), true is the label's `bad`. `truth`: the share of labelled samples that are bad (and
    with the spill over), and the faults a labelled sample holds on average, by sort. A failed sample has no picture and is left out; one
    with no label is left out and counted in `unlabelled`. Pure. */
export function score(samples = [], labels = {}) {
  const z = () => ({ tp: 0, fp: 0, tn: 0, fn: 0 }), pixel = z(), look = z(), sums = { bad: 0, spill: 0, ...Object.fromEntries(FAULTS.map(k => [k, 0])) };
  const add = (m, want, bad) => { m[want ? (bad ? "tp" : "fp") : (bad ? "fn" : "tn")]++; };
  let labelled = 0, unlabelled = 0, px = 0, lk = 0;
  for (const s of samples) {
    if (s.failed || s.standIn) continue;   /* independent review (L5): a stand-in is no painting to score */
    const L = labels?.[`${s.case}/${s.sample}`]; if (!L) { unlabelled++; continue; }
    labelled++; const bad = !!L.bad;
    if (s.spill) { add(pixel, !!s.spill.over, bad); px++; } else if (Number.isFinite(s.runs)) { add(pixel, !!s.repaint, bad); px++; }
    if (s.look && !s.look.none) { add(look, (+s.look.major || 0) > 0, bad); lk++; }
    sums.bad += bad ? 1 : 0; sums.spill += L.spill ? 1 : 0;
    for (const k of FAULTS) sums[k] += L[k] === true ? 1 : +L[k] || 0;
  }
  return { labelled, unlabelled, pixel: px ? pixel : null, look: lk ? look : null, truth: labelled ? Object.fromEntries(Object.entries(sums).map(([k, v]) => [k, round(v / labelled)])) : null };
}
/** A run's line for one case in tools/ledger/painter.jsonl (ledger.py `add-bench` checks it). `samples` that case's records of the run.
    Pure. */
/* 0.9.0 (cheaper painting, slice C): a fix run's line is one a case a way, with `way` and the fix's own numbers (`majorBefore`, `lost`,
   `keptSecond`); a plain run's line is as before */
export function ledgerLine(caseId, samples, { date, build, run, batch = false, labels = null, note = "", thinking = null, way = null } = {}) {
  const s = summarise(samples), sc = labels ? score(samples, labels) : null, ok = samples.filter(x => !x.failed && !x.standIn);
  const common = k => { const c = new Map(); for (const x of ok) if (x[k]) c.set(x[k], (c.get(x[k]) ?? 0) + 1); return [...c].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ""; };
  /* castles part 3, run 2: a run on a chosen painter model says so (`asked`), so it is never read as the case's line of the bridge's own model */
  const asked = common("asked");
  return { date, build, run: String(run), case: caseId, prompt: common("promptHash") || (samples.find(x => x.promptHash)?.promptHash ?? ""), model: common("model"), ...(asked ? { asked } : {}), thinking, batch: !!batch, n: s.n, failed: s.failed,
    repaint: s.repaint, runsMean: s.runsMean, majorMean: s.majorMean, added: s.added, doubled: s.doubled, moved: s.moved, missing: s.missing, spillOver: s.spillOver, dollars: s.dollars, ...(s.standIns ? { standIns: s.standIns } : {}),
    labelled: sc?.labelled ?? 0, truth: sc?.labelled ? { bad: sc.truth.bad, ...Object.fromEntries(FAULTS.map(k => [k, sc.truth[k]])), spill: sc.truth.spill } : null,
    pixel: sc?.labelled ? sc.pixel : null, look: sc?.labelled ? sc.look : null, note: String(note ?? ""),
    ...(way ? (({ majorBefore, lost, keptSecond }) => ({ way: String(way), majorBefore, lost, keptSecond }))(fixSummary(samples)[way] ?? fixNumbers([])) : {}) };
}

/* ---------- 0.9.0 (cheaper painting, slice C): the fix cases ---------- */
/** Whether a judged sample's record earns the build's repaint (paint.mjs `wantsRepaint` on what the record keeps: the pixel check's
    `repaint` and the look's findings by sort, under REPAINT_FOR). Pure. */
export function recordWantsFix(rec, R = REPAINT_FOR) {
  if (!rec || rec.failed || rec.way || rec.draft || !Number.isFinite(rec.runs)) return false;   /* 0.9.1: a draft is never fixed */
  const k = rec.look && !rec.look.none ? lookKinds(rec.look) : { added: 0, doubled: 0, moved: 0, missing: 0 };
  return !!((R.squares && rec.repaint) || (R.added && k.added + k.doubled > 0) || (R.moved && k.moved > 0) || (R.missing && k.missing > 0));
}
/** The fix asks a finished run's results (`{ <case>: [records] }`) give, one a flagged floor sample a way: `[{ case, of, way }]` (`of` the
    first painting's sample); a flight's case gives its sheet once a way (`of` 1), held by the way; the ground and a roof (nothing judged)
    give none. Pure. */
export function fixJobs(results = {}, ways = WAYS) {
  const out = [];
  for (const [id, recs] of Object.entries(results ?? {})) {
    const c = CASES.find(x => x.id === id); if (!c || !Array.isArray(recs)) continue;
    if (c.flight) { if (recs.some(r => !r.failed && !r.way && !r.draft)) for (const way of ways) out.push({ case: id, of: 1, way, flight: true }); continue; }
    for (const r of recs) if (recordWantsFix(r)) for (const way of ways) out.push({ case: id, of: r.sample ?? 1, way });
  }
  return out;
}
/** A way's fix records in numbers: `n`, `failed`, the look's major findings before (the first painting) and after (the fix), the doubtful
    squares before and after, `lost` (listed pieces the fix changed unasked), `keptSecond` (the share the build's own rule would keep the
    fix over the first painting), a sheet's spill, and what was paid. Means; null where nothing applies. Pure. */
/* review C14: a first painting with no look has no major count (null), left out rather than counted as 0; review C7: a sheet's spill on
   the raw answer (`spillRaw`) beside the contained one's (`spill`, next to nothing by construction) */
export function fixNumbers(recs = []) {
  const ok = recs.filter(r => !r.failed), fl = ok.filter(r => r.before), sheets = ok.filter(r => r.spill), raws = sheets.filter(s => s.spillRaw), kept = fl.filter(r => r.kept);
  const m = f => mean(fl.map(f).filter(Number.isFinite));
  return { n: recs.length, failed: recs.length - ok.length, majorBefore: m(r => (r.before.major == null ? NaN : +r.before.major)), majorAfter: m(r => (r.look && !r.look.none ? +r.look.major || 0 : NaN)),
    runsBefore: m(r => +r.before.runs), runsAfter: m(r => +r.runs), lost: m(r => +r.lost), keptSecond: kept.length ? round(kept.filter(r => r.kept === "second").length / kept.length) : null,
    spillMean: mean(sheets.map(s => +s.spill.worst || 0)), spillOver: sheets.length ? sheets.filter(s => s.spill.over).length : null,
    spillRawMean: mean(raws.map(s => +s.spillRaw.worst || 0)), spillRawOver: raws.length ? raws.filter(s => s.spillRaw.over).length : null,
    dollars: round(recs.reduce((t, r) => t + (+r.cost || 0) + (+r.lookCost || 0), 0), 1e4) };
}
/** A fix run's records by way: `{ <way>: fixNumbers }`. Pure. */
export function fixSummary(recs = []) {
  const by = {}; for (const r of recs) if (r.way) (by[r.way] ??= []).push(r);
  return Object.fromEntries(WAYS.filter(w => by[w]).map(w => [w, fixNumbers(by[w])]));
}

/** A JSON text with every object's keys in order, so two equal values give one text whatever order their keys were written in. Pure. */
export function stableJson(v) {
  const sort = x => (Array.isArray(x) ? x.map(sort) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().map(k => [k, sort(x[k])])) : x);
  return JSON.stringify(sort(JSON.parse(JSON.stringify(v ?? null))));
}
/** Whether a scene's stored model is the place a case's brief gives now: buildPlace keeps the place itself as the model, and the only field
    it adds (the yard's season) a benchmark place already has (benchPlace), so the two are compared whole. Pure. */
export const sameModel = (model, place) => !!model && stableJson(model) === stableJson(place);

/* ---------- on a GM's page ---------- */
const FOLDER = "Painter benchmark";
/** How long one sample may take before it is recorded failed: past a batch ask's 45 minutes, and a wait for the hourly limit (paint.mjs
    `offerMore` asks again every 5 minutes) */
const SAMPLE_WAIT_MS = 2 * 3600e3, BUILD_WAIT_MS = 90 * 60e3;
const gm = () => { if (!game.user.isGM) throw new Error("Only a GM can run the painter benchmark."); };
const plain = src => String(src ?? "").split("?")[0];
const briefKey = brief => stableJson(brief);
const benchOf = brief => game.scenes.contents.filter(s => s.getFlag(ID, "bench")?.brief === briefKey(brief));

async function benchFolder() {
  return game.folders.find(f => f.type === "Scene" && f.getFlag(ID, "benchFolder")) ?? await Folder.create({ name: FOLDER, type: "Scene", flags: { [ID]: { benchFolder: true } } });
}
/** Resolves with the scene once `pred(scene)` holds, looked at on each of its updates (no polling); rejects after `ms` with `words`. */
function waitFor(sceneId, pred, ms, words) {
  return new Promise((ok, no) => {
    let id = null, timer = null, over = false;
    const end = (f, v) => { if (over) return; over = true; if (id != null) Hooks.off("updateScene", id); clearTimeout(timer); f(v); };
    const look = () => { const s = game.scenes.get(sceneId); if (!s) return end(no, new Error("The benchmark's scene was deleted."));
      try { if (pred(s)) end(ok, s); } catch (e) { end(no, e); } };
    id = Hooks.on("updateScene", s => { if (s.id === sceneId) look(); });
    timer = setTimeout(() => { end(no, new Error(words)); }, ms);
    look();
  });
}
/** Whether a painted build's painting is over: nothing queued or waiting, the last floor checked (or its flight laid), or a failure the
    build gives up on; after it, a benchmark sample judged or failed. */
function paintingOver(s) {
  const q = s.getFlag(ID, "queue"), p = s.getFlag(ID, "paint");
  if (q?.floors?.length || q?.stairs?.length || !p || p.state === "waiting") return false;
  /* review B5: a benchmark's sample that came back is over whether or not a page judged it, and any failure but the hourly limit's (which
     is asked again) is over, or setup would wait its 90 minutes on a scene nothing will ever move */
  if (p.bench) return p.state === "done" || p.limit !== "hour";
  if (p.state === "failed") return p.limit !== "hour";
  return p.stairs ? !!p.placed : p.part !== "surround" && !!p.check;
}
/** Whether a painted case's scene has every floor painted and every flight laid. */
function paintedWhole(s) {
  const st = s.getFlag(ID, FLAG);
  return !!st?.model && Object.values(st.floors ?? {}).every(f => f.painted) && (st.model.stairs ?? []).filter(hasCloseUp).every(f => st.floors?.[f.lower]?.stairs && st.floors?.[f.upper]?.stairs);
}
/** The current scene of a brief (its model the brief's place now, and for a painted one painted whole), or null. */
function currentOf(brief, painted) {
  const place = benchPlace(brief);
  return benchOf(brief).find(s => sameModel(s.getFlag(ID, FLAG)?.model, place) && s.getFlag(ID, FLAG).light === lightSide() && (!painted || (paintedWhole(s) && paintingOver(s)))) ?? null;
}

/** Makes sure each case's scene exists and is current, in the scene folder "Painter benchmark": one scene a brief, flagged `bench`. A
    missing or stale one is built again, unpainted and free (`paint: false`), and the stale one deleted (only scenes carrying the bench flag
    are ever deleted). A `painted` case's scene (the house) is built painted, in the world's paint mode with the store's reuse, and waited
    for: its asks are the build's own and are what the house cases' first sample reuses. Returns `{ scenes, cases }`. */
export async function setup() {
  gm();
  const folder = await benchFolder(), scenes = [], seen = new Map();
  for (const c of CASES) {
    const key = briefKey(c.brief); if (seen.has(key)) { if (c.painted) seen.get(key).painted = true; continue; }
    seen.set(key, { brief: c.brief, painted: !!c.painted });
  }
  for (const { brief, painted } of seen.values()) {
    const place = benchPlace(brief), have = benchOf(brief), same = have.filter(s => sameModel(s.getFlag(ID, FLAG)?.model, place) && s.getFlag(ID, FLAG).light === lightSide());   /* (0.13.0: a scene lit from another side is stale: its photographs aren't today's) */
    let scene = currentOf(brief, painted), rebuilt = false;
    /* a painted build still going (setup called twice): waited for, never built twice */
    if (!scene && painted) { const going = same.find(s => !paintingOver(s)); if (going) { scene = await waitFor(going.id, paintingOver, BUILD_WAIT_MS, `The ${going.name}'s painting didn't end in ${BUILD_WAIT_MS / 60e3} minutes.`); } }
    if (!scene) {
      const made = await buildPlace(place, { paint: painted, view: false, size: game.settings.get(ID, "paintSize") });   /* review B2: the size the run asks with, or the house cases' first sample is paid twice */
      if (made.paintError) throw new Error(made.paintError);   /* 0.11.1: told, no longer thrown, by the build; or setup waits 90 minutes for a painting nobody asked */
      scene = game.scenes.get(made.scene); rebuilt = true;
      await scene.update({ folder: folder.id, [`flags.${ID}.bench`]: { brief: briefKey(brief), at: Date.now() } });
      if (painted) { ui.notifications.info(`Painter benchmark: ${scene.name} is being painted for the house cases; setup waits for it.`);
        await waitFor(scene.id, paintingOver, BUILD_WAIT_MS, `The ${scene.name}'s painting didn't end in ${BUILD_WAIT_MS / 60e3} minutes.`); }
    }
    for (const s of have) if (s.id !== scene.id && !same.includes(s) && s.getFlag(ID, "bench") && s.getFlag(ID, "paint")?.state !== "waiting") await s.delete();   /* (one still being painted is left for the next setup) */
    if (painted && !paintedWhole(scene)) ui.notifications.warn(`Painter benchmark: ${scene.name} isn't painted whole (a painting failed); its cases can't run until setup builds it again.`, { permanent: true });
    scenes.push({ brief, sceneId: scene.id, rebuilt, ...(painted ? { painted: paintedWhole(scene) } : {}) });
  }
  const cases = [];
  for (const c of CASES) { const sc = scenes.find(x => briefKey(x.brief) === briefKey(c.brief)), a = caseAsk(benchPlace(c.brief), c);
    cases.push({ id: c.id, sceneId: sc.sceneId, floor: a.floor, fi: a.fi, only: a.only, flight: a.flight, promptHash: await promptHash(askText(a)) }); }
  return { scenes, cases };
}

/* the run on this page: lost if the page reloads (the samples already painted are in the store, so running again reuses them) */
let RUN = null;
const records = new Map();
const recKey = (sceneId, p) => `${sceneId}|${p?.bench?.run}|${p?.bench?.case}|${p?.sample ?? 1}${p?.bench?.fix ? `|${p.bench.fix.of}:${p.bench.fix.way}` : ""}`;
const runId = () => new Date().toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-");

/** Paints each case `n` times (samples 1 to n, each a store key of its own, so a sample already painted is reused at no cost) and records
    the checks' verdicts. Cases on different scenes run side by side, a scene's cases one after another, never more than one ask waiting
    on a scene; a failed sample is recorded and not asked again. Starts the work and returns `{ run, cases, n }` at once; `status()` follows
    it, and the results are uploaded as `bench-run-<run>.json` into the module's world folder when it ends. */
/* castles part 3, run 2: `model` paints the run on a painter model chosen for it (each ask's `paintModel`, in its store key); none is the
   bridge's own. Each record keeps it as `asked` beside the answering `model`, and the line too (`ledgerLine`), so pb-gate holds only the
   lines of the bridge's own model */
/* 0.9.1 (the draft painter): `draft` paints the run on the PC's free draft painter (never batched, no look), so a round can be compared on
   the fixed cases for free; each record says `draft: true` and the painter's `round` */
export async function run({ cases = CASE_IDS, n = 5, batch = false, model = null, draft = false, run: id = runId() } = {}) {
  gm();
  if (RUN && !RUN.finished) throw new Error(`The benchmark run ${RUN.run} is still going (api.bench.status()).`);
  const list = [...new Set(cases)].map(caseOf), k = Math.round(+n);
  if (!(k >= 1 && k <= 50)) throw new Error("A benchmark run paints each case 1 to 50 times.");
  if (!/^[\w-]{1,40}$/.test(String(id))) throw new Error("A run's name is letters, digits, - and _ only.");
  const jobs = list.map(c => {
    const scene = currentOf(c.brief, c.painted);
    if (!scene) throw new Error(`The benchmark case ${c.id} has no current scene: run api.bench.setup() first.`);
    const busy = scene.getFlag(ID, "paint");
    if (busy?.state === "waiting" && !stale(busy)) throw new Error(`${scene.name} is still being painted; wait for it to finish.`);
    return { c, scene, a: caseAsk(benchPlace(c.brief), c) };
  });
  RUN = { light: lightSide(), run: String(id), cases: list.map(c => c.id), n: k, batch: !!batch && !draft, ...(model && !draft ? { model: String(model) } : {}), ...(draft ? { draft: true } : {}), total: list.length * k, done: 0, finished: false, waiting: new Map(), started: Date.now(),
    results: Object.fromEntries(list.map(c => [c.id, []])) };
  const R = RUN, byScene = new Map();
  for (const j of jobs) byScene.set(j.scene.id, [...(byScene.get(j.scene.id) ?? []), j]);
  Promise.all([...byScene.values()].map(async group => {
    for (const j of group) {
      const want = await promptHash(askText(j.a));
      for (let i = 1; i <= k; i++) {
        let rec;
        try { rec = await sample(R, j, i); } catch (e) { rec = { case: j.c.id, run: R.run, sample: i, failed: String(e.message).slice(0, 300) }; }
        /* the words sent must be the words the case composes, or the gate (pb-gate) would hold the wrong ones */
        if (rec.promptHash && rec.promptHash !== want) { rec.wordsDiffer = want; console.warn(`${ID} | benchmark ${j.c.id}: the ask's words differ from the case's (${rec.promptHash} against ${want})`); }
        R.results[j.c.id].push(rec); R.done++;
      }
    }
  })).then(() => finish(R), e => { console.error(`${ID} | the benchmark run`, e); return finish(R, e); });
  return { run: R.run, cases: R.cases, n: k };
}

/** 0.9.1: a draft run's asks are drafts (never practice, whatever the world's mode); any other run's as before. */
const benchDraft = R => (R.draft ? { practice: false, draft: true } : {});
/** One sample of one case: its ask sent, then waited for until it is judged (afterBench) or fails. */
async function sample(R, { c, scene, a }, i) {
  const bench = { case: c.id, run: R.run }, size = game.settings.get(ID, "paintSize");
  R.waiting.set(scene.id, { case: c.id, sample: i, sceneId: scene.id, since: Date.now() });
  try {
    if (a.flight) await requestStairs(scene, a.flight, { size, sample: i, bench, batch: R.batch, model: R.model ?? null, ...benchDraft(R) });
    else await requestPaint(scene, a.floor, { size, fi: a.fi ?? 0, ...(a.only ? { only: a.only } : {}), sample: i, bench, batch: R.batch, model: R.model ?? null, ...benchDraft(R) });
    const mine = p => p?.bench?.run === R.run && p.bench.case === c.id && (p.sample ?? 1) === i;
    /* a refusal for the hourly limit is asked again by paint.mjs `offerMore`, with the same bench and sample: waited through */
    const s = await waitFor(scene.id, x => { const p = x.getFlag(ID, "paint"); return mine(p) && ((p.state === "failed" && p.limit !== "hour") || (p.state === "done" && !!p.check)); },
      SAMPLE_WAIT_MS, `No painting came back in ${SAMPLE_WAIT_MS / 3600e3} hours.`);
    const p = s.getFlag(ID, "paint");
    if (p.state === "failed") return { case: c.id, run: R.run, sample: i, seq: p.seq, batch: !!p.batch, failed: String(p.reason ?? "failed").slice(0, 300), ...(p.expired ? { expired: true } : {}) };
    return records.get(recKey(scene.id, p)) ?? { case: c.id, run: R.run, sample: i, seq: p.seq, failed: "judged on another page" };
  } finally { R.waiting.delete(scene.id); }
}

/** 0.9.0 (cheaper painting, slice C): the fix cases. For every floor sample of the finished run `from` that the build would repaint
    (`fixJobs`), the very round-2 ask the build would send for that first painting (paint.mjs `fixOf`, the spots and words `afterPaint`
    composes; the first painting judged again with its stored look) is sent once a way in `ways` ("plain", "contain", "mask"); a flight's
    case sends its sheet once a way. Each is judged by `afterBench` as a floor sample is, plus the listed pieces it changed unasked against
    the first painting (`lost`) and which of the two the build's rule would keep (`kept`). One ask at a time on a scene, scenes side by
    side; a masked ask is never batched. Starts the work and returns `{ run, from, ways, asks }` at once; `status()` follows it, and the
    results go up as `bench-run-<run>.json` (each record with `way` and `of`). */
export async function fixes({ run: id = runId(), from, ways = WAYS, batch = false } = {}) {
  gm();
  if (RUN && !RUN.finished) throw new Error(`The benchmark run ${RUN.run} is still going (api.bench.status()).`);
  if (!from) throw new Error("Name the finished benchmark run whose first paintings are fixed (from).");
  /* review C11: the shared check; review C6: in WAYS' order, so a sample's plain way is painted (and stored) before its contain way reuses it */
  for (const w of ways) checkWay(w);
  const wl = WAYS.filter(w => ways.includes(w)); if (!wl.length) throw new Error(`A fix is asked these ways: ${WAYS.join(", ")}.`);
  if (!/^[\w-]{1,40}$/.test(String(id))) throw new Error("A run's name is letters, digits, - and _ only.");
  const src = await resultsOf(from); if (src.light !== lightSide()) throw new Error(`The run ${src.run} was painted from photographs lit from another side: run the benchmark again and fix that run.`);   /* (0.13.0) */
  const list = fixJobs(src.results, wl);
  if (!list.length) throw new Error(`The run ${src.run} has no sample the build would repaint, and no flight's sheet.`);
  const jobs = list.map(x => {
    const c = caseOf(x.case), scene = currentOf(c.brief, c.painted);
    if (!scene) throw new Error(`The benchmark case ${c.id} has no current scene: run api.bench.setup() first.`);
    const busy = scene.getFlag(ID, "paint");
    if (busy?.state === "waiting" && !stale(busy)) throw new Error(`${scene.name} is still being painted; wait for it to finish.`);
    /* the first painting's record (a flight's: its sample 1), whose size and mode the fix is asked in (review C9) */
    const base = src.results[x.case].find(r => (r.sample ?? 1) === x.of && !r.way) ?? null;
    return { ...x, c, scene, a: caseAsk(benchPlace(c.brief), c), base, rec: x.flight ? null : base };
  });
  const cases = [...new Set(jobs.map(j => j.case))];
  RUN = { light: lightSide(), run: String(id), from: src.run, ways: wl, cases, n: null, batch: !!batch, total: jobs.length, done: 0, finished: false, waiting: new Map(), started: Date.now(),
    results: Object.fromEntries(cases.map(k => [k, []])) };
  const R = RUN, byScene = new Map();
  for (const j of jobs) byScene.set(j.scene.id, [...(byScene.get(j.scene.id) ?? []), j]);
  Promise.all([...byScene.values()].map(async group => {
    for (const j of group) {
      let rec;
      try { rec = await fixSample(R, j); } catch (e) { rec = { case: j.case, run: R.run, sample: j.of, of: j.of, way: j.way, failed: String(e.message).slice(0, 300) }; }
      R.results[j.case].push(rec); R.done++;
    }
  })).then(() => finish(R), e => { console.error(`${ID} | the benchmark's fix run`, e); return finish(R, e); });
  return { run: R.run, from: R.from, ways: wl, asks: R.total };
}

/** One fix ask: composed as the build would compose it, sent the way named, waited for until judged or failed. */
/* review C9: asked at the first painting's own size and in its own mode (paid or practice), from its record; a record from before they were
   kept falls back to the setting's size and paid. Review C6: a contain way sends what its plain way sent (the same key), so it waits for
   that answer to reach the store and is answered from it at no cost: plain and contain are judged on the very same draw */
async function fixSample(R, { c, scene, a, rec, base, of, way }) {
  /* 0.9.1 (the draft painter): a draft painting is never fixed (fixJobs leaves it out; this is the last guard) */
  if (base?.draft) throw new Error(`sample ${of} is a draft painting: a draft is never fixed`);
  const bench = { case: c.id, run: R.run, fix: { of, way } }, size = base?.size ?? game.settings.get(ID, "paintSize"), practice = !!base?.practice, batch = R.batch && way !== "mask";
  if (way === "contain") await storeIdle();
  R.waiting.set(scene.id, { case: c.id, of, way, sceneId: scene.id, since: Date.now() });
  try {
    if (a.flight) await requestStairs(scene, a.flight, { size, sample: 1, bench, batch, way, practice });
    else {
      if (!rec?.path) throw new Error(`the run has no painting of sample ${of}`);
      const st = scene.getFlag(ID, FLAG), v = paintView(st, { floor: a.floor, part: a.only === "frame" ? "frame" : null, fi: a.fi ?? 0 }); if (!v) throw new Error("the scene has no such floor");
      /* the first painting judged again as afterPaint judged it, with the look it came back with (the store keeps it) */
      const entry = rec.key ? await storeGet(rec.key, !!rec.practice) : null;
      /* review C9: a first painting that was looked at, whose look can't be read back, would be fixed on other spots than the build's: skipped */
      if (rec.look && !rec.look.none && !entry?.look?.text) throw new Error(`the first painting's look (sample ${of}) couldn't be read back from the store`);
      const { px } = await loadCropped(rec.path, v.place, v.pad), { j, lk, looked, major } = judgeBoth(v.place, v.floor, px, { look: entry?.look?.text ? { text: entry.look.text } : null }, v.pad);
      const fx = fixOf(v.place, v.floor, j, lk, looked, v.pad);
      /* `check.look`: round 1's findings, as afterPaint hands them on, for the contained fix's look outside its rectangles (mask.mjs `heldLook`) */
      const look = looked ? { major, added: lk.added.map(x => ({ what: x.what, major: !!x.major, pct: x.pct, ...(x.piece ? { piece: x.piece, moved: !!x.moved } : {}) })), missing: lk.missing } : { none: true };
      await requestPaint(scene, a.floor, { size, round: 2, fi: a.fi ?? 0, ...(a.only ? { only: a.only } : {}), sample: 1, bench, batch, way, practice,
        first: { path: rec.path, runs: j.runs, score: j.runs + 4 * major, looked, asked: fx.asked, major: looked ? major : null, sample: of, check: { look } }, fix: { src: rec.path, spots: fx.spots, missing: fx.missing } });
    }
    const mine = p => p?.bench?.run === R.run && p.bench.case === c.id && p.bench.fix?.of === of && p.bench.fix?.way === way;
    const s = await waitFor(scene.id, x => { const p = x.getFlag(ID, "paint"); return mine(p) && ((p.state === "failed" && p.limit !== "hour") || (p.state === "done" && !!p.check)); },
      SAMPLE_WAIT_MS, `No painting came back in ${SAMPLE_WAIT_MS / 3600e3} hours.`);
    const p = s.getFlag(ID, "paint");
    if (p.state === "failed") return { case: c.id, run: R.run, sample: of, of, way, seq: p.seq, failed: String(p.reason ?? "failed").slice(0, 300) };
    return records.get(recKey(scene.id, p)) ?? { case: c.id, run: R.run, sample: of, of, way, seq: p.seq, failed: "judged on another page" };
  } finally { R.waiting.delete(scene.id); }
}

async function finish(R, err = null) {
  R.finished = true; R.ended = Date.now(); if (err) R.error = String(err.message ?? err);
  const out = { run: R.run, build: game.modules.get(ID)?.version ?? "", light: R.light, cases: R.cases, n: R.n, batch: R.batch, ...(R.model ? { model: R.model } : {}), ...(R.draft ? { draft: true } : {}), ...(R.from ? { from: R.from, ways: R.ways } : {}), started: R.started, ended: R.ended, ...(R.error ? { error: R.error } : {}),
    summary: Object.fromEntries(Object.entries(R.results).map(([k, v]) => [k, summarise(v)])), results: R.results };
  try { R.file = await upload(new Blob([JSON.stringify(out, null, 1)], { type: "application/json" }), `bench-run-${R.run}.json`); }
  catch (e) { console.warn(`${ID} | the benchmark's results`, e); ui.notifications.warn(`Painter benchmark ${R.run}: the results couldn't be uploaded (${e.message}); api.bench.status() still has them on this page.`); }
  const paid = Object.values(out.summary).reduce((m, s) => m + s.dollars, 0);
  ui.notifications.info(`Painter benchmark ${R.run} is finished: ${R.done} of ${R.total} samples, about $${paid.toFixed(2)} paid.${R.file ? ` Results: ${R.file}.` : ""}`, { permanent: true });
}

/** The run on this page: `{ run, done, total, finished, waiting, results }`. */
export function status() {
  if (!RUN) return { run: null, done: 0, total: 0, finished: true, waiting: [], results: {} };
  return { run: RUN.run, done: RUN.done, total: RUN.total, finished: RUN.finished, batch: RUN.batch, ...(RUN.model ? { model: RUN.model } : {}), ...(RUN.draft ? { draft: true } : {}), ...(RUN.from ? { from: RUN.from, ways: RUN.ways } : {}), waiting: [...RUN.waiting.values()], results: RUN.results, ...(RUN.file ? { file: RUN.file } : {}), ...(RUN.error ? { error: RUN.error } : {}) };
}
/** A run's results by case: this page's run, or one uploaded earlier (`bench-run-<run>.json` in the module's world folder). */
async function resultsOf(id = null) {
  if (RUN && (!id || id === RUN.run)) return { run: RUN.run, batch: RUN.batch, light: RUN.light, results: RUN.results };
  if (!id) throw new Error("No benchmark run on this page: name the run.");
  const r = await fetch(`worlds/${game.world.id}/${ID}/bench-run-${encodeURIComponent(id)}.json`, { cache: "no-store" });
  if (!r.ok) throw new Error(`There is no benchmark run "${id}" in the world folder (${r.status}).`);
  const o = await r.json(); return { run: o.run, batch: !!o.batch, light: o.light ?? "se", results: o.results ?? {} };
}
/** `summarise` of each case of a run. */
/* 0.9.0 (slice C): a fix run's case also by way (`ways`: n, major before and after, lost, kept-second rate, cost) */
export async function summary(id = null) { const r = await resultsOf(id); return { run: r.run, cases: Object.fromEntries(Object.entries(r.results).map(([k, v]) => [k, v.some(x => x.way) ? { ...summarise(v), ways: fixSummary(v) } : summarise(v)])) }; }
/** `score` of each case of a run against a judge's labels. */
export async function scoreRun(labels = {}, id = null) { const r = await resultsOf(id); return { run: r.run, cases: Object.fromEntries(Object.entries(r.results).map(([k, v]) => [k, score(v, labels)])) }; }
/** The run's lines for tools/ledger/painter.jsonl, one a case (`ledger.py add-bench '<line>'` appends each), with the judge's labels when given. */
export async function lines({ run: id = null, labels = null, note = "", thinking = null } = {}) {
  const r = await resultsOf(id), date = new Date().toISOString().slice(0, 10), build = game.modules.get(ID)?.version ?? "";
  /* 0.9.0 (slice C): a fix run's case gives a line a way */
  return Object.entries(r.results).flatMap(([k, v]) => (v.some(x => x.way) ? WAYS.filter(w => v.some(x => x.way === w)).map(w => ledgerLine(k, v.filter(x => x.way === w), { date, build, run: r.run, batch: r.batch && w !== "mask", labels, note, thinking, way: w }))
    : [ledgerLine(k, v, { date, build, run: r.run, batch: r.batch, labels, note, thinking })]));
}

/* ---------- judging a benchmark's painting, on the asking page ---------- */
const judging = new Set();
/** A benchmark's ask that came back (paint.mjs `noticePaint` hands it here, and nothing else runs for it): a floor's or frame's painting is
    judged exactly as the check after painting judges round 1 (paint.mjs `paintView`, `loadCropped`, `judgeBoth`, `needsRepaint`); the ground
    and a roof's frame (no look, no check) keep the picture and its cost only; a flight's sheet is measured as afterStairs measures it
    (stairs.mjs `sheetSpill`), and nothing is laid. Writes `check: { bench: true, at }` on the paint flag, so nothing runs twice, and the
    record goes to this page's run. Returns the record, or null when it isn't this page's to judge. */
export async function afterBench(scene) {
  const p = scene.getFlag(ID, "paint"), k = `${scene.id}|${p?.seq}`;
  if (p?.state !== "done" || !p.bench || p.check || p.by !== game.user.id || judging.has(k)) return null;
  if (p.contain && !p.contained) return null;   /* 0.9.0 (slice C): held to its area first (paint.mjs noticePaint, mask.mjs containAnswer) */
  judging.add(k);
  try {
    let rec = { case: p.bench.case, run: p.bench.run, sample: p.sample ?? 1, seq: p.seq, key: p.key ?? null, path: p.path, src: plain(p.src), promptHash: p.words ?? null, ...(p.practice ? { practice: true } : {}),
      ...(p.draftMode && !p.practice ? { draft: true, round: p.draft?.round ?? null, ...(p.standIn || p.draftPaid ? {} : voteOf(p.draft, !!p.draftVote)), ...(p.standIn ? { standIn: p.standIn } : {}), ...(p.draftPaid ? { draftPaid: true } : {}) } : {}),   /* 0.9.1 (the draft painter); independent review (M1): a paid painter's answer to a draft ask says so, its cost kept */
      model: p.model ?? "", ...(p.paintModel ? { asked: String(p.paintModel) } : {}), size: p.size ?? "1K", cost: +p.cost || 0, lookCost: +p.look?.cost || 0, reused: !!p.reused, seconds: +p.seconds || 0, batch: !!p.batch && !p.mask, ...(p.reused ? { firstCost: +p.reused.cost || 0 } : {}),
      /* 0.9.0 (slice C): a fix case's way, the first painting it fixes, its rectangles and its raw answer */
      ...(p.bench.fix ? { way: p.bench.fix.way, of: p.bench.fix.of, ...(p.contain ? { rects: p.contain.rects } : {}), ...(p.mask ? { mask: true } : {}), ...(p.raw ? { raw: p.raw } : {}), ...(p.contained?.error ? { containError: p.contained.error } : {}),
        /* review C6: the mask way is painted on another model than plain and contain, so its numbers differ by model as well as by mask */
        ...(p.bench.fix.way === "mask" ? { differs: ["model", "mask"] } : {}) } : {}) };
    try {
      const st = scene.getFlag(ID, FLAG);
      if (p.stairs) {
        const flight = st?.model?.stairs?.find(f => f.id === p.stairs); if (!flight) throw new Error(`the scene has no flight "${p.stairs}"`);
        const sp = await sheetSpill(p, flight); rec.spill = { worst: sp.worst, limit: SPILL.limit, over: sp.worst > SPILL.limit };
        /* review C7: a fix case's sheet also measured as it came back (`spillRaw`), since a contained one's spill is next to nothing by
           construction; a plain one's raw is the sheet itself */
        if (p.bench.fix) { const sr = p.raw ? await sheetSpill({ ...p, path: p.raw }, flight) : sp; rec.spillRaw = { worst: sr.worst, limit: SPILL.limit, over: sr.worst > SPILL.limit }; }
      } else if (p.round != null && p.part !== "surround" && (p.look || p.wouldLook)) {   /* 0.9.1: a draft carries no look; `wouldLook` marks the asks a paid one looks at */
        const v = paintView(st, p); if (!v) throw new Error("the scene has no such floor");
        const { px } = await loadCropped(p.path, v.place, v.pad), { j, lk: raw, looked, major: rawMajor, none } = judgeBoth(v.place, v.floor, px, p, v.pad);
        /* 0.9.0 (slice C, review C2): a contained fix's look, as afterPaint takes it (mask.mjs `lookOfHeld`) */
        const lk = lookOfHeld(p, raw, looked), major = lk === raw ? rawMajor : lk.major;
        rec = { ...rec, runs: j.runs, flagged: j.flagged.length, likeWall: j.likeWall, repaint: needsRepaint(j),
          look: looked ? { major, added: lk.added.map(x => ({ what: x.what, zone: x.zone, area: x.area, furniture: x.furniture, major: !!x.major, same: !!x.same,
            ...Object.fromEntries(["piece", "moved", "second", "stray", "wall", "blocks", "drift"].filter(f => x[f] != null && x[f] !== false).map(f => [f, x[f]])) })), missing: lk.missing, ...(lk.held ? { held: lk.held } : {}) } : { none } };
        /* 0.9.0 (slice C): a fix case is also compared with the first painting it fixes, as afterPaint compares a repaint (`changedPieces`:
           a listed piece changed that the fix wasn't asked to move or paint back is lost), and the build's own rule says which it keeps */
        if (p.bench.fix && p.first && p.fixAsk?.src) {
          const { px: was } = await loadCropped(plain(p.fixAsk.src), v.place, v.pad), asked = new Set(p.first.asked ?? []), seen = new Set(looked ? lk.missing.filter(m => m.major).map(m => m.piece) : []);
          const lost = changedPieces(v.place, v.floor, was, px).pieces.filter(x => x.changed && !asked.has(x.id) && !seen.has(x.id));
          rec = { ...rec, before: { runs: p.first.runs, major: p.first.major ?? null }, lost: lost.length, lostPieces: lost.map(x => x.label),
            kept: keepsFirst(p.first, { runs: j.runs, score: j.runs + 4 * major, looked, counted: !!lk?.counted, lost: lost.length }) ? "first" : "second" };
        }
      } else rec.plain = true;   /* the ground round frames, a roof's frame: no look, no check */
    } catch (e) { rec.failed = `the painting couldn't be judged: ${String(e.message).slice(0, 200)}`; }
    records.set(recKey(scene.id, p), rec);
    await scene.update({ [`flags.${ID}.paint.check`]: { bench: true, at: Date.now(), ...(rec.failed ? { error: rec.failed } : {}) } });
    return rec;
  } finally { judging.delete(k); }
}

/* ---------- the contact sheet, for judging by eye ---------- */
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => no(new Error(`The picture ${src} couldn't be loaded.`)); i.src = src; });
const SEG = { wall: "rgba(255,70,70,.95)", door: "rgba(80,255,80,.95)", window: "rgba(80,200,255,.95)" }, RECT = "rgba(255,220,40,.95)";
/** The words in a cell's corner: the sample and what the checks said of it. Pure. */
export function verdictWords(s) {
  if (!s) return "";
  if (s.failed) return `#${s.sample} failed`;
  const bits = [`#${s.sample}${s.reused ? " (stored)" : ""}`];
  if (s.spill) bits.push(`spill ${s.spill.worst}/${s.spill.limit}${s.spill.over ? " OVER" : ""}`);
  if (Number.isFinite(s.runs)) bits.push(`runs ${s.runs}${s.repaint ? " REPAINT" : ""}`);
  if (s.look) bits.push(s.look.none ? "no look" : `look ${s.look.major} major${s.look.major ? " REPAINT" : ""}`);
  return bits.join(" · ");
}
/** 0.9.0 (slice C): the words in a fix cell's corner: the checks' verdict, and what it lost and which the build would keep. Pure. */
export function fixWords(s) {
  if (!s) return ""; if (s.failed) return "failed";
  return [verdictWords(s).replace(/^#\d+( \(stored\))? · /, s.reused ? "(stored) " : ""), ...(s.lost != null ? [`lost ${s.lost}`] : []), ...(s.kept ? [`keeps ${s.kept}`] : [])].filter(Boolean).join(" · ");
}
/** A contact sheet of a case for judging by eye: its photograph (a flight's sheet as sent) and each sample's painting side by side, `cols`
    a row, each with the model's walls (red), doors (green) and windows (blue) drawn over it from the framed place's wall segments (place.mjs
    `segments`, as the scene's walls are written), the frames' outlines on the ground round them, a flight's two placeholders outlined, and
    the sample and the checks' verdict in a corner. Uploaded as a JPEG into the module's world folder; returns `{ path, cells }`, each cell's
    pixel box. */
export async function sheet(caseId, { run: id = null, cols = 3 } = {}) {
  gm();
  const c = caseOf(caseId), r = await resultsOf(id), samples = (r.results[caseId] ?? []).filter(s => !s.failed && s.path);
  if (!samples.length) throw new Error(`The run ${r.run} has no painted sample of ${caseId}.`);
  const scene = currentOf(c.brief, false) ?? benchOf(c.brief)[0]; if (!scene) throw new Error(`The case ${caseId} has no scene (api.bench.setup()).`);
  const st = scene.getFlag(ID, FLAG), a = resolveCase(st.model, c), W = 480;
  /* each cell: a picture drawn into its box and what is drawn over it */
  let cellH, draw;
  if (a.flight) {
    const flight = st.model.stairs.find(f => f.id === a.flight), sh = sheetOf(flight), k = W / sh.w; cellH = Math.round(sh.h * k);
    draw = (g, img, x, y, rects = null) => { g.drawImage(img, x, y, W, cellH); g.strokeStyle = SEG.wall; g.lineWidth = 2;
      for (const i of [0, 1]) { const q = placeholder(i, sh); g.strokeRect(x + q.x * k, y + q.y * k, q.w * k, q.h * k); }
      /* 0.9.0 (slice C): a fix's rectangles (the sheet's own pixels: a contained sheet is the sheet's size) */
      if (rects) { const f = W / (img.naturalWidth || sh.w); g.setLineDash([6, 4]); g.strokeStyle = RECT; for (const q of rects) g.strokeRect(x + q.x * f, y + q.y * f, q.w * f, q.h * f); g.setLineDash([]); } };
  } else {
    const v = paintView(st, { floor: a.floor, part: a.only === "frame" ? "frame" : null, fi: a.fi ?? 0 }); if (!v) throw new Error(`The scene has no floor ${a.floor}.`);
    const { place, floor } = v, pad = a.only === "surround" ? (frameAt(st.floors?.[a.floor], 0)?.aroundPad ?? v.pad) : v.pad, pd = pad ?? padTo(place), s = W / place.cols; cellH = Math.round(place.rows * s);
    const segs = a.only === "surround" ? [] : segments(floor), frames = a.only === "surround" ? (st.floors?.[a.floor]?.frame?.list ?? []).map(e => e.R) : [];
    draw = (g, img, x, y, rects = null) => {
      const fx = img.naturalWidth / pd.cols, fy = img.naturalHeight / pd.rows;
      g.drawImage(img, pd.ox * fx, pd.oy * fy, place.cols * fx, place.rows * fy, x, y, W, cellH);
      g.lineWidth = 2;
      for (const q of segs) { if (q.type === "gap") continue; g.strokeStyle = SEG[q.type] ?? SEG.wall; g.beginPath(); g.moveTo(x + q.a[0] * s, y + q.a[1] * s); g.lineTo(x + q.b[0] * s, y + q.b[1] * s); g.stroke(); }
      g.setLineDash([8, 6]); g.strokeStyle = SEG.door; for (const R of frames) g.strokeRect(x + R.x * s, y + R.y * s, R.w * s, R.h * s); g.setLineDash([]);
      /* 0.9.0 (slice C): a fix's rectangles, in the sent picture's pixels (the first painting as it came back, padded) */
      if (rects) { g.setLineDash([6, 4]); g.strokeStyle = RECT; for (const q of rects) g.strokeRect(x + (q.x / fx - pd.ox) * s, y + (q.y / fy - pd.oy) * s, q.w / fx * s, q.h / fy * s); g.setLineDash([]); }
    };
  }
  /* 0.9.0 (slice C): a fix run's sheet is a row a first painting: it, then each way's fix beside it with its rectangles */
  const fixRun = samples.some(s => s.way), ways = WAYS.filter(w => samples.some(s => s.way === w));
  const items = fixRun ? [...new Set(samples.map(s => s.of))].sort((x, y) => x - y).flatMap(of => { const mine = samples.filter(s => s.of === of);
      return [{ label: a.flight ? "the sheet as sent" : `first painting #${of}`, src: mine[0].src, sample: of }, ...ways.map(w => { const s = mine.find(x => x.way === w);
        return s ? { label: `${w}: ${fixWords(s)}`, src: s.path, sample: of, way: w, rects: s.rects ?? null } : { label: `${w}: none`, src: null, sample: of, way: w }; })]; })
    : [{ label: a.flight ? "the sheet as sent" : "the photograph", src: samples[0].src, sample: 0 }, ...samples.map(s => ({ label: verdictWords(s), src: s.path, sample: s.sample }))];
  const n = fixRun ? 1 + ways.length : Math.max(1, Math.min(8, Math.round(+cols) || 3)), gap = 8, rows = Math.ceil(items.length / n);
  const cv = document.createElement("canvas"); cv.width = n * W + (n + 1) * gap; cv.height = rows * cellH + (rows + 1) * gap;
  const g = cv.getContext("2d"); g.fillStyle = "#222"; g.fillRect(0, 0, cv.width, cv.height); g.imageSmoothingQuality = "high";
  const cells = [];
  for (const [i, it] of items.entries()) {
    const x = gap + (i % n) * (W + gap), y = gap + Math.floor(i / n) * (cellH + gap);
    try { if (!it.src) throw new Error("no picture"); draw(g, await loadImg(it.src), x, y, it.rects ?? null); } catch (e) { g.fillStyle = "#555"; g.fillRect(x, y, W, cellH); console.warn(`${ID} | the benchmark's sheet`, e); }
    g.font = "bold 15px sans-serif"; const tw = g.measureText(it.label).width + 12;
    g.fillStyle = "rgba(0,0,0,.72)"; g.fillRect(x, y, tw, 24); g.fillStyle = "#fff"; g.fillText(it.label, x + 6, y + 17);
    cells.push({ label: it.label, sample: it.sample, ...(it.way ? { way: it.way } : {}), x, y, w: W, h: cellH });
  }
  const blob = await new Promise((ok, no) => cv.toBlob(b => (b ? ok(b) : no(new Error("The browser couldn't make the sheet."))), "image/jpeg", 0.9));
  return { path: await upload(blob, `bench-sheet-${r.run}-${caseId}.jpg`), cells };
}
