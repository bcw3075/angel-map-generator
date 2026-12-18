/* The painter benchmark (0.9.0, cheaper painting). Google's image model repaints our photograph of a floor at random and strays from the
   model (it adds, doubles or moves furniture, paints stairs outside their squares, leaves a named piece unpainted). A prompt fix used to be
   "proved" by rebuilding and repainting a whole place once. Now a few fixed cases are each painted N times (the store keeps every sample,
   so each is paid once ever), the checks' verdicts are recorded per sample, and the rates go into the learning ledger
   (tools/ledger/painter.jsonl), where the unit test `pb-gate` holds every changed prompt of a case to a benchmark line.
   The pure parts (the cases, the asks they make, the summaries and scores) run in plain Node; the rest runs on a GM's page. */
import { ID, FLAG } from "./ids.mjs";
import { placeFromBrief } from "./brief.mjs";
import { framesOf, framed, frameAt } from "./frame.mjs";
import { padTo, forPainter, segments } from "./place.mjs";
import { askWords, buildPlace, requestPaint, upload } from "./writer.mjs";
import { stairsWords, requestStairs, sheetOf, sheetSpill, placeholder, SPILL } from "./stairs.mjs";
import { sha } from "./store.mjs";
import { paintView, judgeBoth, stale } from "./paint.mjs";
import { loadCropped, needsRepaint } from "./check.mjs";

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
const upFrom = (place, g) => [...place.floors].filter(f => (f.elev ?? 0) > (g.elev ?? 0)).sort((a, b) => (a.elev ?? 0) - (b.elev ?? 0))[0];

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
     case is the keep's next floor up instead, with the rack in the captain's room */
  { id: "fort-guardroom", brief: FORT, floor: (f, place) => { const g = guardFloor(place); return !!g && f === ((g.elev ?? 0) === 0 ? upFrom(place, g) : g); },
    frame: (R, place, floor) => bldIs(place, R, /keep/) && !R.roof && floor.pieces.some(q => q.kind === "rack" && q.bld === R.bld),
    why: "the keep's frame on the floor above the guardroom, with a weapon rack the painter doubled (the guardroom itself is fort-keep's frame)" },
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
export function summarise(samples = []) {
  const ok = samples.filter(s => !s.failed), judged = ok.filter(s => Number.isFinite(s.runs)), looked = ok.filter(s => s.look && !s.look.none), sheets = ok.filter(s => s.spill);
  const sum = k => (looked.length ? looked.reduce((m, s) => m + lookKinds(s.look)[k], 0) : null);
  return { n: samples.length, failed: samples.length - ok.length, repaint: judged.length ? judged.filter(s => s.repaint).length : null, runsMean: mean(judged.map(s => s.runs)),
    majorMean: mean(looked.map(s => +s.look.major || 0)), added: sum("added"), doubled: sum("doubled"), moved: sum("moved"), missing: sum("missing"),
    spillMean: mean(sheets.map(s => +s.spill.worst || 0)), spillOver: sheets.length ? sheets.filter(s => s.spill.over).length : null,
    dollars: round(samples.reduce((m, s) => m + (+s.cost || 0) + (+s.lookCost || 0), 0), 1e4) };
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
    if (s.failed) continue;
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
export function ledgerLine(caseId, samples, { date, build, run, batch = false, labels = null, note = "", thinking = null } = {}) {
  const s = summarise(samples), sc = labels ? score(samples, labels) : null, ok = samples.filter(x => !x.failed);
  const common = k => { const c = new Map(); for (const x of ok) if (x[k]) c.set(x[k], (c.get(x[k]) ?? 0) + 1); return [...c].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ""; };
  return { date, build, run: String(run), case: caseId, prompt: common("promptHash") || (samples.find(x => x.promptHash)?.promptHash ?? ""), model: common("model"), thinking, batch: !!batch, n: s.n, failed: s.failed,
    repaint: s.repaint, runsMean: s.runsMean, majorMean: s.majorMean, added: s.added, doubled: s.doubled, moved: s.moved, missing: s.missing, spillOver: s.spillOver, dollars: s.dollars,
    labelled: sc?.labelled ?? 0, truth: sc?.labelled ? { bad: sc.truth.bad, ...Object.fromEntries(FAULTS.map(k => [k, sc.truth[k]])), spill: sc.truth.spill } : null,
    pixel: sc?.labelled ? sc.pixel : null, look: sc?.labelled ? sc.look : null, note: String(note ?? "") };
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
  return !!st?.model && Object.values(st.floors ?? {}).every(f => f.painted) && (st.model.stairs ?? []).every(f => st.floors?.[f.lower]?.stairs && st.floors?.[f.upper]?.stairs);
}
/** The current scene of a brief (its model the brief's place now, and for a painted one painted whole), or null. */
function currentOf(brief, painted) {
  const place = benchPlace(brief);
  return benchOf(brief).find(s => sameModel(s.getFlag(ID, FLAG)?.model, place) && (!painted || (paintedWhole(s) && paintingOver(s)))) ?? null;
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
    const place = benchPlace(brief), have = benchOf(brief), same = have.filter(s => sameModel(s.getFlag(ID, FLAG)?.model, place));
    let scene = currentOf(brief, painted), rebuilt = false;
    /* a painted build still going (setup called twice): waited for, never built twice */
    if (!scene && painted) { const going = same.find(s => !paintingOver(s)); if (going) { scene = await waitFor(going.id, paintingOver, BUILD_WAIT_MS, `The ${going.name}'s painting didn't end in ${BUILD_WAIT_MS / 60e3} minutes.`); } }
    if (!scene) {
      const made = await buildPlace(place, { paint: painted, view: false, size: game.settings.get(ID, "paintSize") });   /* review B2: the size the run asks with, or the house cases' first sample is paid twice */
      scene = game.scenes.get(made.scene); rebuilt = true;
      await scene.update({ folder: folder.id, [`flags.${ID}.bench`]: { brief: briefKey(brief), at: Date.now() } });
      if (painted) { ui.notifications.info(`Painter benchmark: ${scene.name} is being painted for the house cases; setup waits for it.`);
        await waitFor(scene.id, paintingOver, BUILD_WAIT_MS, `The ${scene.name}'s painting didn't end in ${BUILD_WAIT_MS / 60e3} minutes.`); }
    }
    for (const s of have) if (s.id !== scene.id && !sameModel(s.getFlag(ID, FLAG)?.model, place) && s.getFlag(ID, "bench")) await s.delete();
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
const recKey = (sceneId, p) => `${sceneId}|${p?.bench?.run}|${p?.bench?.case}|${p?.sample ?? 1}`;
const runId = () => new Date().toISOString().slice(0, 19).replace(/[-:]/g, "").replace("T", "-");

/** Paints each case `n` times (samples 1 to n, each a store key of its own, so a sample already painted is reused at no cost) and records
    the checks' verdicts. Cases on different scenes run side by side, a scene's cases one after another, never more than one ask waiting
    on a scene; a failed sample is recorded and not asked again. Starts the work and returns `{ run, cases, n }` at once; `status()` follows
    it, and the results are uploaded as `bench-run-<run>.json` into the module's world folder when it ends. */
export async function run({ cases = CASE_IDS, n = 5, batch = false, run: id = runId() } = {}) {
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
  RUN = { run: String(id), cases: list.map(c => c.id), n: k, batch: !!batch, total: list.length * k, done: 0, finished: false, waiting: new Map(), started: Date.now(),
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

/** One sample of one case: its ask sent, then waited for until it is judged (afterBench) or fails. */
async function sample(R, { c, scene, a }, i) {
  const bench = { case: c.id, run: R.run }, size = game.settings.get(ID, "paintSize");
  R.waiting.set(scene.id, { case: c.id, sample: i, sceneId: scene.id, since: Date.now() });
  try {
    if (a.flight) await requestStairs(scene, a.flight, { size, sample: i, bench, batch: R.batch });
    else await requestPaint(scene, a.floor, { size, fi: a.fi ?? 0, ...(a.only ? { only: a.only } : {}), sample: i, bench, batch: R.batch });
    const mine = p => p?.bench?.run === R.run && p.bench.case === c.id && (p.sample ?? 1) === i;
    /* a refusal for the hourly limit is asked again by paint.mjs `offerMore`, with the same bench and sample: waited through */
    const s = await waitFor(scene.id, x => { const p = x.getFlag(ID, "paint"); return mine(p) && ((p.state === "failed" && p.limit !== "hour") || (p.state === "done" && !!p.check)); },
      SAMPLE_WAIT_MS, `No painting came back in ${SAMPLE_WAIT_MS / 3600e3} hours.`);
    const p = s.getFlag(ID, "paint");
    if (p.state === "failed") return { case: c.id, run: R.run, sample: i, seq: p.seq, batch: !!p.batch, failed: String(p.reason ?? "failed").slice(0, 300), ...(p.expired ? { expired: true } : {}) };
    return records.get(recKey(scene.id, p)) ?? { case: c.id, run: R.run, sample: i, seq: p.seq, failed: "judged on another page" };
  } finally { R.waiting.delete(scene.id); }
}

async function finish(R, err = null) {
  R.finished = true; R.ended = Date.now(); if (err) R.error = String(err.message ?? err);
  const out = { run: R.run, build: game.modules.get(ID)?.version ?? "", cases: R.cases, n: R.n, batch: R.batch, started: R.started, ended: R.ended, ...(R.error ? { error: R.error } : {}),
    summary: Object.fromEntries(Object.entries(R.results).map(([k, v]) => [k, summarise(v)])), results: R.results };
  try { R.file = await upload(new Blob([JSON.stringify(out, null, 1)], { type: "application/json" }), `bench-run-${R.run}.json`); }
  catch (e) { console.warn(`${ID} | the benchmark's results`, e); ui.notifications.warn(`Painter benchmark ${R.run}: the results couldn't be uploaded (${e.message}); api.bench.status() still has them on this page.`); }
  const paid = Object.values(out.summary).reduce((m, s) => m + s.dollars, 0);
  ui.notifications.info(`Painter benchmark ${R.run} is finished: ${R.done} of ${R.total} samples, about $${paid.toFixed(2)} paid.${R.file ? ` Results: ${R.file}.` : ""}`, { permanent: true });
}

/** The run on this page: `{ run, done, total, finished, waiting, results }`. */
export function status() {
  if (!RUN) return { run: null, done: 0, total: 0, finished: true, waiting: [], results: {} };
  return { run: RUN.run, done: RUN.done, total: RUN.total, finished: RUN.finished, batch: RUN.batch, waiting: [...RUN.waiting.values()], results: RUN.results, ...(RUN.file ? { file: RUN.file } : {}), ...(RUN.error ? { error: RUN.error } : {}) };
}
/** A run's results by case: this page's run, or one uploaded earlier (`bench-run-<run>.json` in the module's world folder). */
async function resultsOf(id = null) {
  if (RUN && (!id || id === RUN.run)) return { run: RUN.run, batch: RUN.batch, results: RUN.results };
  if (!id) throw new Error("No benchmark run on this page: name the run.");
  const r = await fetch(`worlds/${game.world.id}/${ID}/bench-run-${encodeURIComponent(id)}.json`, { cache: "no-store" });
  if (!r.ok) throw new Error(`There is no benchmark run "${id}" in the world folder (${r.status}).`);
  const o = await r.json(); return { run: o.run, batch: !!o.batch, results: o.results ?? {} };
}
/** `summarise` of each case of a run. */
export async function summary(id = null) { const r = await resultsOf(id); return { run: r.run, cases: Object.fromEntries(Object.entries(r.results).map(([k, v]) => [k, summarise(v)])) }; }
/** `score` of each case of a run against a judge's labels. */
export async function scoreRun(labels = {}, id = null) { const r = await resultsOf(id); return { run: r.run, cases: Object.fromEntries(Object.entries(r.results).map(([k, v]) => [k, score(v, labels)])) }; }
/** The run's lines for tools/ledger/painter.jsonl, one a case (`ledger.py add-bench '<line>'` appends each), with the judge's labels when given. */
export async function lines({ run: id = null, labels = null, note = "", thinking = null } = {}) {
  const r = await resultsOf(id), date = new Date().toISOString().slice(0, 10), build = game.modules.get(ID)?.version ?? "";
  return Object.entries(r.results).map(([k, v]) => ledgerLine(k, v, { date, build, run: r.run, batch: r.batch, labels, note, thinking }));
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
  judging.add(k);
  try {
    let rec = { case: p.bench.case, run: p.bench.run, sample: p.sample ?? 1, seq: p.seq, key: p.key ?? null, path: p.path, src: plain(p.src), promptHash: p.words ?? null, ...(p.practice ? { practice: true } : {}),
      model: p.model ?? "", cost: +p.cost || 0, lookCost: +p.look?.cost || 0, reused: !!p.reused, seconds: +p.seconds || 0, batch: !!p.batch, ...(p.reused ? { firstCost: +p.reused.cost || 0 } : {}) };
    try {
      const st = scene.getFlag(ID, FLAG);
      if (p.stairs) {
        const flight = st?.model?.stairs?.find(f => f.id === p.stairs); if (!flight) throw new Error(`the scene has no flight "${p.stairs}"`);
        const sp = await sheetSpill(p, flight); rec.spill = { worst: sp.worst, limit: SPILL.limit, over: sp.worst > SPILL.limit };
      } else if (p.round != null && p.part !== "surround" && p.look) {
        const v = paintView(st, p); if (!v) throw new Error("the scene has no such floor");
        const { px } = await loadCropped(p.path, v.place, v.pad), { j, lk, looked, major, none } = judgeBoth(v.place, v.floor, px, p, v.pad);
        rec = { ...rec, runs: j.runs, flagged: j.flagged.length, likeWall: j.likeWall, repaint: needsRepaint(j),
          look: looked ? { major, added: lk.added.map(x => ({ what: x.what, zone: x.zone, area: x.area, furniture: x.furniture, major: !!x.major, same: !!x.same,
            ...Object.fromEntries(["piece", "moved", "second", "stray", "wall", "blocks", "drift"].filter(f => x[f] != null && x[f] !== false).map(f => [f, x[f]])) })), missing: lk.missing } : { none } };
      } else rec.plain = true;   /* the ground round frames, a roof's frame: no look, no check */
    } catch (e) { rec.failed = `the painting couldn't be judged: ${String(e.message).slice(0, 200)}`; }
    records.set(recKey(scene.id, p), rec);
    await scene.update({ [`flags.${ID}.paint.check`]: { bench: true, at: Date.now(), ...(rec.failed ? { error: rec.failed } : {}) } });
    return rec;
  } finally { judging.delete(k); }
}

/* ---------- the contact sheet, for judging by eye ---------- */
const loadImg = src => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => no(new Error(`The picture ${src} couldn't be loaded.`)); i.src = src; });
const SEG = { wall: "rgba(255,70,70,.95)", door: "rgba(80,255,80,.95)", window: "rgba(80,200,255,.95)" };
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
    draw = (g, img, x, y) => { g.drawImage(img, x, y, W, cellH); g.strokeStyle = SEG.wall; g.lineWidth = 2;
      for (const i of [0, 1]) { const q = placeholder(i, sh); g.strokeRect(x + q.x * k, y + q.y * k, q.w * k, q.h * k); } };
  } else {
    const v = paintView(st, { floor: a.floor, part: a.only === "frame" ? "frame" : null, fi: a.fi ?? 0 }); if (!v) throw new Error(`The scene has no floor ${a.floor}.`);
    const { place, floor } = v, pad = a.only === "surround" ? (frameAt(st.floors?.[a.floor], 0)?.aroundPad ?? v.pad) : v.pad, pd = pad ?? padTo(place), s = W / place.cols; cellH = Math.round(place.rows * s);
    const segs = a.only === "surround" ? [] : segments(floor), frames = a.only === "surround" ? (st.floors?.[a.floor]?.frame?.list ?? []).map(e => e.R) : [];
    draw = (g, img, x, y) => {
      const fx = img.naturalWidth / pd.cols, fy = img.naturalHeight / pd.rows;
      g.drawImage(img, pd.ox * fx, pd.oy * fy, place.cols * fx, place.rows * fy, x, y, W, cellH);
      g.lineWidth = 2;
      for (const q of segs) { if (q.type === "gap") continue; g.strokeStyle = SEG[q.type] ?? SEG.wall; g.beginPath(); g.moveTo(x + q.a[0] * s, y + q.a[1] * s); g.lineTo(x + q.b[0] * s, y + q.b[1] * s); g.stroke(); }
      g.setLineDash([8, 6]); g.strokeStyle = SEG.door; for (const R of frames) g.strokeRect(x + R.x * s, y + R.y * s, R.w * s, R.h * s); g.setLineDash([]);
    };
  }
  const items = [{ label: a.flight ? "the sheet as sent" : "the photograph", src: samples[0].src, sample: 0 }, ...samples.map(s => ({ label: verdictWords(s), src: s.path, sample: s.sample }))];
  const n = Math.max(1, Math.min(8, Math.round(+cols) || 3)), gap = 8, rows = Math.ceil(items.length / n);
  const cv = document.createElement("canvas"); cv.width = n * W + (n + 1) * gap; cv.height = rows * cellH + (rows + 1) * gap;
  const g = cv.getContext("2d"); g.fillStyle = "#222"; g.fillRect(0, 0, cv.width, cv.height); g.imageSmoothingQuality = "high";
  const cells = [];
  for (const [i, it] of items.entries()) {
    const x = gap + (i % n) * (W + gap), y = gap + Math.floor(i / n) * (cellH + gap);
    try { draw(g, await loadImg(it.src), x, y); } catch (e) { g.fillStyle = "#555"; g.fillRect(x, y, W, cellH); console.warn(`${ID} | the benchmark's sheet`, e); }
    g.font = "bold 15px sans-serif"; const tw = g.measureText(it.label).width + 12;
    g.fillStyle = "rgba(0,0,0,.72)"; g.fillRect(x, y, tw, 24); g.fillStyle = "#fff"; g.fillText(it.label, x + 6, y + 17);
    cells.push({ label: it.label, sample: it.sample, x, y, w: W, h: cellH });
  }
  const blob = await new Promise((ok, no) => cv.toBlob(b => (b ? ok(b) : no(new Error("The browser couldn't make the sheet."))), "image/jpeg", 0.9));
  return { path: await upload(blob, `bench-sheet-${r.run}-${caseId}.jpg`), cells };
}
