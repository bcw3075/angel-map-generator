/* Holy ground (0.22.0): places with no building, laid out whole by their own layout: a burial ground, and a shrine (a standing stone, a niche in
   a wall, a roof on posts or one small room). `place.ground` marks one; its one floor may have no rooms at all. Nothing here knows a faith: what a
   shrine is and stands beside, what is left at it and how graves are marked come on the brief (faiths.mjs), else the plain ones below.
   Every layout is made one way round and mirrored by its layout number. Pure: no Foundry globals, and no import of the builder. */
import { KINDS } from "./catalog.mjs";
import { landFits, landSpot, landTrees, groundOfLand, seasonOfLand } from "./yard.mjs";

const r3 = v => Math.round(v * 1000) / 1000;
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const hashOf = str => [...String(str)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const meets = (a, b, by = 0) => a.x < b.x + b.w + by && b.x < a.x + a.w + by && a.y < b.y + b.h + by && b.y < a.y + a.h + by;
const TOWNS = ["smalltown", "largetown", "city"];

/* ---------- what both are made of ---------- */
/** What marks a plot off, by the owner's means: a low bound (slow, seen over) that keeps the beasts out. A town's poor plot is walled too: nobody
    plants a hedge along a street. */
export function boundOf(brief, kept = true) {
  const hedge = brief.means === "humble" && !TOWNS.includes(brief.settlement);
  if (hedge) return { kind: "hedge", label: kept ? "a low, thick thorn hedge" : "a straggling, overgrown thorn hedge", d: 0.9, z: 4, color: kept ? "#4c6330" : "#5a6538" };
  const fine = brief.means === "grand";
  return { kind: "lowwall", label: kept ? (fine ? "a low mortared stone wall with a flat coping" : "a low dry-stone wall") : "a crumbling low stone wall, furred with moss", d: fine ? 0.6 : 0.7, z: 3, color: kept ? (fine ? "#b3ada0" : "#8f897c") : "#7f8170" };
}
/** A bound laid along whole squares: `runs` = [{ x, y, n, dir }] ("h" or "v"), each cut into lengths of four squares at most. */
export function boundPieces(B, runs, id) {
  const out = [], off = (1 - B.d) / 2;
  for (const { x, y, n, dir } of runs) for (let i = 0; i < n; i += 4) { const l = Math.min(4, n - i);
    out.push({ id: `${id}-${out.length + 1}`, kind: B.kind, label: B.label, x: r3(dir === "h" ? x + i : x + off), y: r3(dir === "h" ? y + off : y + i), w: dir === "h" ? l : B.d, h: dir === "h" ? B.d : l, z: B.z, color: B.color, keep: true }); }
  /* a length along the map's rows runs on into the upright one it meets, so a corner has no gap in it */
  for (const p of out.filter(p => p.w > p.h)) for (const q of out.filter(q => q.h > q.w && p.y < q.y + q.h + off + 0.01 && q.y < p.y + p.h + off + 0.01)) {
    if (Math.abs(q.x - off - p.x - p.w) < 0.01) p.w = r3(p.w + off); else if (Math.abs(q.x + q.w + off - p.x) < 0.01) { p.x = r3(p.x - off); p.w = r3(p.w + off); } }
  return out;
}
export const gatepost = (id, x, y, brief, kept) => { const wood = brief.means === "humble";
  return { id, kind: "gatepost", label: wood ? (kept ? "a stout timber gatepost" : "a leaning, rotten timber gatepost") : kept ? "a square stone gatepost" : "a mossy old stone gatepost", x: r3(x + 0.15), y: r3(y + 0.15), w: 0.7, h: 0.7, z: 6, color: wood ? "#6b4d30" : "#a59f92", keep: true }; };
const lantern = (id, x, y) => ({ piece: { id, kind: "lanternpost", label: "a lantern on an iron post", x: r3(x), y: r3(y), w: 0.6, h: 0.6, z: 7, color: "#2e2e30", lit: true, keep: true },
  light: { kind: "lantern", fixture: id, x: r3(x + 0.3), y: r3(y + 0.3), bright: 30, dim: 60, color: "#ffcf8f" } });
/** A faith's own light at the holy thing, else a candle; nothing where nobody keeps it, unless the light never goes out by itself. */
function lightAt(spec, id, x, y, on, kept) {
  if (spec === false || (!kept && !spec?.always)) return null; const s = spec ?? { color: "#ffb95d", bright: 0, dim: 10, words: "" };
  return { piece: { id, kind: "candle", label: s.words || "a lit candle", x: r3(x - 0.1), y: r3(y - 0.1), w: 0.2, h: 0.2, z: 5.6, color: "#efe6cf", on, ...(spec ? { flame: s.color, always: !!s.always } : {}) }, light: { kind: "candle", fixture: id, x: r3(x), y: r3(y), bright: s.bright, dim: s.dim, color: s.color } };
}
/** The whole place the other way round, left to right. In place. */
/** A faith's own things, each on the first of its spots that is free, and left out when none is: never one in another, in a way in, or off the map.
    (Code review, 0.22.0: two at one side stood in each other, and one before a roofed shrine shut its open side, so the place couldn't be built.) */
function leave(place, extras, spots, shut) {
  const g = place.floors[0], clear = [];
  for (const [i, e] of extras.entries()) {
    const room = KINDS[e.kind]?.use ? 1 : 0, taken = [...g.pieces.filter(p => !p.on), ...shut, ...clear];
    const at = spots(e).find(([x, y]) => { const q = { x, y, w: e.w, h: e.h + room }; return x >= 0 && y >= 0 && x + q.w <= place.cols && y + q.h <= place.rows && !taken.some(b => meets(q, b, -0.01)); });
    if (!at) continue; if (room) clear.push({ x: at[0], y: at[1] + e.h, w: e.w, h: 1 });
    g.pieces.push({ id: `rite-${i + 1}`, kind: e.kind, label: e.label, x: r3(at[0]), y: r3(at[1]), w: e.w, h: e.h, z: 1, color: "#a08c62", ...(room ? { face: "s" } : {}), keep: true });
  }
  return clear.map(q => (place.brief.seed % 2 ? q : { ...q, x: place.cols - q.x - q.w }));   /* (the floor each needs before it, as the place will lie once mirrored: the land's trees keep off it) */
}
export function mirrored(place) {
  const W = place.cols, box = q => { q.x = r3(W - q.x - q.w); }, pt = ([x, y]) => [r3(W - x), y], turn = { e: "w", w: "e" };
  for (const f of place.floors) { f.rooms.forEach(box); for (const p of f.pieces) { box(p); if (turn[p.face]) p.face = turn[p.face]; } for (const o of [...f.walls, ...f.openings]) { o.a = pt(o.a); o.b = pt(o.b); } for (const l of f.lights) l.x = r3(W - l.x); }
  for (const q of [...place.yard.paths, ...(place.yard.patches ?? []), ...(place.gaps ?? []), ...(place.apron ? [place.apron] : [])]) box(q);
  return place;
}
/** The land's own ground, season and trees round a place tied to a spot; its trees stand clear of everything laid out and of `keepOut`. */
function ontoLand(place, land, keepOut) {
  landFits(place, land); if (!land) return place;
  const g = place.floors[0], ground = groundOfLand(land, g), season = seasonOfLand(land.season, ground.main);
  g.pieces.push(...landTrees(land, season, q => q.x >= 0 && q.y >= 0 && q.x + q.w <= place.cols && q.y + q.h <= place.rows && ![...keepOut, ...place.yard.paths, ...g.rooms, ...g.pieces.filter(p => p.kind !== "tree")].some(b => meets(q, b)) && !g.pieces.some(p => p.kind === "tree" && meets(q, p, -0.5))));
  landSpot(place, land, ground, season); return place;
}
const shell = (brief, names, cols, rows) => ({ schema: 2, ...names, brief, cols, rows, ground: true, yard: { ground: "grass", paths: [], patches: [] },
  floors: [{ id: "ground", name: "Ground", elev: 0, height: 10, outside: "yard", sparse: true, rooms: [], walls: [], openings: [], pieces: [], lights: [] }] });

/* ---------- graves ----------
   A grave is 0.8 by 1.6, its marker at its north end, in a cell 1 wide by 2 long; cells stand every 2 squares across and every 3 down, so a clear
   square lies along each grave and a clear row between head and foot. Every grave of a place lies the same way. */
export const GRAVE = { w: 0.8, h: 1.6, across: 2, down: 3 };
/** The cells of a block of ground, row by row from the north, west to east: `cols` the columns that may hold one. */
export const gravePlots = (cols, y, rows) => Array.from({ length: rows }, (_, j) => cols.map(x => ({ x, y: y + j * GRAVE.down, w: 1, h: 2, row: j }))).flat();
const MARKERS = { humble: "a short weathered wooden post", comfortable: "a small plain round-topped slab of grey stone", grand: "a small carved slab of pale stone" };
const markerOf = brief => brief.faithBurial?.marker || MARKERS[brief.means];
/** One grave in its cell. `state`: kept, old (sunken, its marker gone: flat), left (nobody tends it) or burst. */
export function graveIn(cell, brief, id, { state = "kept", fresh = false, i = 0 } = {}) {
  const m = markerOf(brief), at = { id, x: r3(cell.x + 0.1), y: r3(cell.y + 0.2), w: GRAVE.w, h: GRAVE.h, face: "s", keep: true, plot: true }, bare = m.replace(/^an? /, "");
  if (state === "old") return { ...at, kind: "oldgrave", label: "a sunken, grass-grown old grave, its marker long gone", z: 0.1, color: "#76864f" };
  if (state === "burst") return { ...at, kind: "grave", burst: true, label: `a grave burst open from below, a ragged empty pit with nothing in it, its earth thrown to one side and its ${bare} toppled`, plural: "burst graves", z: 1, color: "#3a2c1f", ...(/wood|post|timber/.test(m) ? { wood: true } : {}) };
  const words = state === "left" ? `an overgrown grave mound, its ${bare} ${i % 3 ? "leaning and lichened" : "fallen"}` : fresh ? `a fresh grave of bare dark earth with wild flowers laid on it, ${m} standing at its head` : `a grave mound, ${m} standing at its head`;
  return { ...at, kind: "grave", label: words, z: 1.5, color: state === "left" ? "#6b6a4a" : "#5c4732", ...(fresh ? { fresh: true } : {}), ...(state === "left" ? { left: true } : {}), ...(/wood|post|timber/.test(m) ? { wood: true } : {}) };
}

/* ---------- the burial ground ----------
   A fenced plot, a path from its gate to a standing stone, rows of graves all one way, the oldest at the north. `marked`: how many graves still have
   their markers, by the layout number (Angel's own sizes: no source of ours measures one). The plot steps out by a square along half its north side: it
   was added to. */
export const BURIALS = { small: { w: 12, h: 12, rows: 3, clear: 3, marked: [9, 10] }, medium: { w: 16, h: 15, rows: 4, clear: 6, marked: [18, 21] }, large: { w: 20, h: 18, rows: 5, clear: 6, marked: [30, 34] } };
export function burialGround(brief, names, land = null) {
  const S = BURIALS[brief.size], rand = rng(hashOf(`burial|${brief.size}|${brief.means}|${brief.seed}`)), kept = brief.condition === "tended", burst = brief.condition === "defiled", left = brief.condition === "abandoned";
  const old = ["alone", "village"].includes(brief.settlement) && brief.size !== "small", north = old ? 5 : 0, ex = 3, ey = 4 + north, mid = ex + S.w / 2;
  const place = shell(brief, names, S.w + 6, S.h + 7 + north), g = place.floors[0], P = g.pieces, paths = place.yard.paths;
  place.lived = !left; place.dead = brief.condition;
  const B = boundOf(brief, kept), bottom = ey + S.h, clear = ey + S.clear;   /* `clear`: the row between two rows of graves that the memorial faces and the stile opens on */
  /* the bound: the west half of the north side on its line, the east half a square further out; a gate two wide, a stile one wide in the east side */
  const stile = { x: ex + S.w, y: clear, w: 1, h: 1, stile: true }, gate = { x: mid - 1, y: bottom, w: 2, h: 1, gate: true }; place.gaps = [gate, stile];
  const sideW = { x: ex - 1, y: ey - 1, n: S.h + 2, dir: "v" }, fallen = [];
  /* (nobody mends it: the wall has tumbled, or the hedge died back, in one or two places along its west side) */
  if (left) for (let i = 0, ys = [ey + 1 + Math.floor(rand() * 3), ey + S.h - 3 - Math.floor(rand() * 2)]; i < 1 + (brief.seed % 2); i++) fallen.push({ x: ex - 1, y: ys[i], w: 1, h: 1, fallen: true });
  const cut = (run, gaps) => { const out = []; let from = run.y; for (const q of [...gaps].sort((a, b) => a.y - b.y)) { if (q.y > from) out.push({ ...run, y: from, n: q.y - from }); from = q.y + q.h; } if (run.y + run.n > from) out.push({ ...run, y: from, n: run.y + run.n - from }); return out; };
  const runs = [...cut(sideW, fallen), { x: ex, y: ey - 1, n: S.w / 2 - 1, dir: "h" }, { x: mid - 1, y: ey - 2, n: 2, dir: "v" }, { x: mid, y: ey - 2, n: S.w / 2, dir: "h" }, ...cut({ x: ex + S.w, y: ey - 2, n: S.h + 3, dir: "v" }, [{ y: clear - 0.4, h: 1.8 }]),
    { x: ex, y: bottom, n: S.w / 2 - 2, dir: "h" }, { x: mid + 2, y: bottom, n: S.w / 2 - 2, dir: "h" }];
  P.push(...boundPieces(B, runs, "bound"), gatepost("gatepost-1", mid - 2, bottom, brief, !left), gatepost("gatepost-2", mid + 1, bottom, brief, !left)); place.gaps.push(...fallen);
  for (const [i, y] of [clear - 0.4, clear + 1].entries()) P.push({ ...gatepost(`stile-post-${i + 1}`, 0, 0, brief, !left), x: r3(ex + S.w + 0.25), y: r3(y), w: 0.5, h: 0.4, z: 5 });   /* (Fable review 116: an opening with nothing to show it was meant) */
  if (B.kind !== "hedge") for (const [i, q] of fallen.entries()) P.push({ id: `tumbled-${i + 1}`, kind: "rubble", label: "stones tumbled from a gap in the wall", x: r3(q.x + 0.1), y: r3(q.y + 0.1), w: 0.8, h: 0.8, z: 1, color: B.color, keep: true });
  if (!left) P.push({ id: "gate-leaf", kind: "gateleaf", label: "a low plank gate standing open", x: r3(mid + 1.02), y: r3(bottom - 2.15), w: 0.22, h: 2.15, z: 3.5, color: "#7a5c3c", keep: true });
  /* the ways: the coffin's, two wide, from the lane through the gate to the stone; the gravedigger's, from the stone out over the stile */
  paths.push({ x: mid - 1, y: clear, w: 2, h: place.rows - clear }, { x: mid + 1, y: clear, w: place.cols - mid - 1, h: 1 });
  /* the standing stone at the head of the path, where the words are said */
  const spec = brief.faithBurial, stone = { id: "memorial", kind: "marker", focus: true, label: left ? "a tall old standing stone, leaning and lichened" : brief.means === "grand" ? "a tall carved standing stone" : "a tall rough standing stone", x: r3(mid - 0.7), y: r3(clear - 0.95), w: 1.4, h: 0.8, z: 7, color: "#99958a", face: "s", keep: true };
  P.push(stone); const own = spec?.light ? lightAt(spec.light, "memorial-light", mid, clear - 0.35, "memorial", !left) : null; if (own) { P.push(own.piece); g.lights.push(own.light); }
  /* the evergreen in the north-west corner, no grave within a square of its trunk */
  const tree = { id: "old-tree", kind: "tree", label: "an old dark evergreen tree", species: "yew", x: ex, y: ey, w: 3, h: 3, z: 9, trunk: 1.8, evergreen: true, dead: false, bare: false, color: "#33472e", keep: true }, trunk = { x: ex + 1, y: ey + 1, w: 1, h: 1 };
  P.push(tree);
  /* the graves */
  const half = S.w / 2 - 1, cols = [...Array(half / 2 | 0).keys()].flatMap(i => 1 + 2 * i < half ? [ex + 1 + 2 * i, ex + S.w - 2 - 2 * i] : []).sort((a, b) => a - b);
  const plots = gravePlots(cols, ey + 1, S.rows).filter(c => !meets(c, trunk, 0.4)), oldRows = Math.ceil(S.rows / 2), inOld = plots.filter(c => c.row < oldRows);
  const nOld = Math.max(1, Math.round(inOld.length / 5)), unmarked = new Set(); while (unmarked.size < nOld) unmarked.add(inOld[Math.floor(rand() * inOld.length)]);
  const [lo, hi] = S.marked, want = Math.min(plots.length - nOld, lo + brief.seed % (hi - lo + 1)), used = []; let marked = 0;
  for (const c of plots) { if (marked >= want) break; used.push(c); if (!unmarked.has(c)) marked++; }
  const graves = used.filter(c => !unmarked.has(c)), open = new Set();
  if (burst) { const n = Math.round(graves.length * (1 / 3 + rand() / 7)); while (open.size < n) open.add(graves[Math.floor(rand() * graves.length)]); }
  const last = used.at(-1), fresh = kept ? new Set(graves.slice(-(1 + brief.seed % 3))) : new Set();
  const seat = { x: mid - 1.75, y: clear + 1.2, w: 0.5, h: 1.6 };   /* where the bench stands: no earth is thrown there */
  used.forEach((c, i) => { const state = unmarked.has(c) ? "old" : open.has(c) ? "burst" : left ? "left" : "kept"; P.push(graveIn(c, brief, `grave-${i + 1}`, { state, fresh: fresh.has(c), i }));
    if (open.has(c)) { const heap = { y: r3(c.y + 0.5 - 0.3 * (i % 2)), w: 0.9, h: 1.3 }, x = (hashOf(`${brief.seed}|heap|${i}`) % 2 ? [1, -0.9] : [-0.9, 1]).map(dx => r3(c.x + dx)).find(x => x < mid - 1.8 === c.x < mid && x + 0.9 > ex && !meets({ x, ...heap }, seat) && !P.some(q => q.kind === "thrown" && meets({ x, ...heap }, q))); if (x != null) P.push({ id: `thrown-${i + 1}`, kind: "thrown", label: "earth thrown out of a burst grave", x, ...heap, z: 0.2, color: "#4b3a29", keep: true }); } });
  /* the worn way along the newest row, to the newest grave, or to the one just dug */
  const next = plots[used.length], dug = kept && brief.size !== "small" && brief.seed % 3 === 0 && next ? next : null, end = dug ?? last, to = end.x + 0.5 > mid ? { x: mid + 1, w: end.x + 1 - mid - 1 } : { x: end.x, w: mid - 1 - end.x };
  paths.push({ ...to, y: end.y + 2, h: 1 });
  if (dug) P.push({ id: "open-grave", kind: "opengrave", label: "a freshly dug empty grave, a neat rectangular pit of dark earth", x: r3(dug.x + 0.1), y: r3(dug.y + 0.2), w: GRAVE.w, h: GRAVE.h, z: 0.1, face: "s", color: "#2a1f16", keep: true },
    { id: "spoil", kind: "graveheap", label: "a heap of dug earth with two planks and a spade", x: r3(dug.x + 1), y: r3(dug.y + 0.4), w: 0.95, h: 1.2, z: 2, color: "#5c4732", keep: true });
  if (brief.size !== "small") { P.push({ id: "bench", kind: "seat", label: left ? "a rotted old plank bench" : "a plain wooden bench", x: r3(seat.x), y: r3(seat.y), w: seat.w, h: seat.h, z: 1.6, face: "e", color: left ? "#6d6550" : "#7a5c3c", keep: true });
    if (kept) P.push({ id: "bier", kind: "bier", label: "a low wooden bier with carrying poles", ...(end.x < mid && end.y + 2 >= bottom - 3 ? { x: r3(mid + 1.15), y: r3(bottom - 4.4) } : { x: r3(mid - 1.95), y: r3(bottom - 2.15) }), w: 0.8, h: 2, z: 1.5, face: "e", color: "#7a5a3a", keep: true }); }
  if (left) for (const [i, [x, y]] of [[ex + 0.1, bottom - 1.6], [ex + S.w - 1.5, bottom - 1.5], [ex + S.w - 1.4, ey - 0.9], [ex + 3.4, ey - 0.1]].slice(0, 3 + brief.seed % 2).entries())
    P.push({ id: `bramble-${i + 1}`, kind: "shrub", label: "a sprawling bramble bush", x: r3(x), y: r3(y), w: 1.2, h: i === 3 ? 0.9 : 1.2, z: 3, color: "#54622f", keep: true });
  if (kept && brief.means === "grand" && spec?.light !== false) { const l = lantern("gate-lantern", mid + 1.3, bottom + 1.1); P.push(l.piece); g.lights.push(l.light); }
  /* the old dead beyond the kept ground */
  if (old) for (const [i, x] of (brief.seed % 2 ? [mid + 1.5] : [mid - 5.5, mid + 2.5]).entries()) P.push({ id: `mound-${i + 1}`, kind: "tumulus", label: "an old round grass-grown burial mound with a kerb of half-sunk stones", x: r3(x), y: 1, w: 4, h: 4, z: 6, color: "#7d9152", keep: true });
  place.yard.patches.push({ x: mid - 1, y: clear, w: 2, h: 1, tex: "earth", worn: true });
  if (left) place.yard.groundWords = "long, tussocky grass with nettles and brambles";
  else if (!land) place.yard.groundWords = "short grass, grazed or scythed";
  if (kept) leave(place, spec?.extras ?? [], e => e.at === "back" ? [0.05, 1].flatMap(up => [0, -1.2, 1.2].map(d => [mid - e.w / 2 + d, stone.y - e.h - up]))
    : e.at === "side" ? [clear - 0.9, clear - 1.9].flatMap(y => [[mid + 0.8, y], [mid - 0.8 - e.w, y], [mid + 1.9, y], [mid - 1.9 - e.w, y]]) : [[mid - 1.05 - e.w, clear + 0.1], [mid - 2.2 - e.w, clear + 0.1], [mid - 2.2 - e.w * 2, clear + 0.1], [mid + 1.05, clear + 1.1]], paths);
  if (brief.seed % 2 === 0) mirrored(place);
  const flip = brief.seed % 2 === 0, out = [{ x: ex - 1, y: ey - 2, w: S.w + 2, h: S.h + 3 }].map(q => (flip ? { ...q, x: place.cols - q.x - q.w } : q));
  return ontoLand(place, land, out);
}

/* ---------- the shrine ----------
   The holy thing (`focus`) facing south, three squares of trodden ground two deep before it (the apron), a path to it, and its dressing. */
export const SHRINES = { small: 11, medium: 13, large: 15 };
const BODY_BY_SIZE = { small: "marker", medium: "shelter", large: "room" };
export const PLAIN_TOKEN = "a small carved stone figure", PLAIN_OFFERINGS = "a few coins, a candle stub and wilted flowers";
/** What a brief's shrine is and stands beside: its form's, else by size, beside a road where the brief's is busy. */
export const shrineForm = brief => ({ body: brief.shrine?.body ?? BODY_BY_SIZE[brief.size], beside: brief.shrine?.beside && brief.shrine.beside !== "none" ? brief.shrine.beside : brief.beside ?? (brief.shrine ? "none" : brief.road ? "path" : "none"),
  token: brief.shrine?.token || PLAIN_TOKEN, offerings: brief.shrine?.offerings || PLAIN_OFFERINGS, light: brief.shrine?.light ?? null, extras: brief.shrine?.extras ?? [] });
export function shrineGround(brief, names, land = null) {
  const F = shrineForm(brief), kept = ["kept", "worn"].includes(brief.condition), fresh = brief.condition === "kept", M = Math.max(SHRINES[brief.size], F.body === "room" ? 13 : 0), humble = brief.means === "humble", grand = brief.means === "grand";
  const place = shell(brief, names, M, M), g = place.floors[0], P = g.pieces, paths = place.yard.paths, tilt = brief.condition === "crumbling" ? "leaning" : brief.condition === "fallen" ? "toppled" : null;
  place.lived = kept; place.form = { body: F.body, beside: F.beside };
  const big = brief.size === "large", c = F.beside === "gate" ? Math.floor(M / 2) - 1 : F.beside === "graves" ? M - 4 : Math.floor(M / 2), r = Math.floor(M / 2) - (F.body === "room" ? 0 : 1), room = F.body === "room" || F.body === "shelter";
  const wood = humble && !TOWNS.includes(brief.settlement), stoneWord = kept ? "" : "old, mossy ", tone = humble ? "#8f897c" : grand ? "#c2bcae" : "#a29c8f", apron = { x: c - 1, y: r + 1, w: 3, h: 2 }; place.apron = { ...apron };
  /* the holy thing, and what is prayed to: `ledge` the south edge of what it stands on */
  let ledge = r + 0.72, home = "focus";
  if (F.body === "marker") P.push({ id: "focus", kind: "marker", focus: true, label: `${tilt ? `a ${tilt}, ` : "a "}${stoneWord}${wood ? "stout timber post with a carved niche" : grand ? "tall dressed and carved standing stone with a niche" : humble ? "rough standing stone with a niche cut in it" : "carved standing stone with a niche"}`, x: r3(c + 0.05), y: r3(r + 0.05), w: 0.9, h: 0.55, z: 5, color: wood ? "#6b4d30" : tone, face: "s", keep: true });
  else if (F.body === "recess") { P.push({ id: "focus", kind: "yardwall", focus: true, label: `a ${stoneWord}length of ${grand ? "dressed" : humble ? "rough" : "mortared"} stone wall with a niche in its middle`, x: c - 1, y: r, w: 3, h: 1, z: 6, niched: true, color: tone, face: "s", keep: true }); }
  else { const deep = F.body === "room" ? 5 : 3, half = F.body === "room" ? 2 : 1, X0 = c - half, X1 = c + half + 1, Y0 = r + 1 - deep, Y1 = r + 1, w = "outer";
    g.rooms.push({ id: "shrine", purpose: "shrine", zone: "public", label: "the shrine", x: X0, y: Y0, w: X1 - X0, h: deep, floor: humble ? "earth" : "stone" });
    g.walls.push({ a: [X0, Y0], b: [X1, Y0], kind: w }, { a: [X1, Y0], b: [X1, Y1], kind: w }, { a: [X1, Y1], b: [X0, Y1], kind: w }, { a: [X0, Y1], b: [X0, Y0], kind: w });
    if (F.body === "room") { g.openings.push({ kind: "door", a: [c, Y1], b: [c + 1, Y1], front: true, label: humble ? "the shrine's plank door" : "the shrine's carved door" }, { kind: "window", a: [X0, Y0 + 2], b: [X0, Y0 + 3] }, { kind: "window", a: [X1, Y0 + 2], b: [X1, Y0 + 3] });
      P.push({ id: "offering-table", kind: "altar", label: kept ? "a plain offering table" : "a plain offering table, thick with dust and leaves", x: r3(c - 0.3), y: r3(Y0 + 1.15), w: 1.6, h: 0.7, z: 3, face: "s", color: humble ? "#7b5634" : "#a9a395", keep: true });
      for (const [i, x] of [X0 + 0.2, X1 - 1.6].entries()) P.push({ id: `kneeler-${i + 1}`, kind: "tablebench", label: kept ? "a plain kneeling bench" : "a broken kneeling bench", x: r3(x), y: r3(Y0 + 3.2), w: 1.4, h: 0.5, z: 1.5, color: "#7a5a3a", face: "n", keep: true }); }
    else { for (let i = 0; i < 3; i++) g.openings.push({ kind: "gap", way: true, ...(i === 1 ? { front: true } : {}), a: [X0 + i, Y1], b: [X0 + i + 1, Y1], label: "the open side of the shrine" });
      for (const [i, x] of [X0, X1].entries()) P.push({ id: `shelter-post-${i + 1}`, kind: "pillar", bears: true, post: true, walk: true, label: wood ? "a timber post at the shrine's open side" : "a stone post at the shrine's open side", x: r3(x - 0.2), y: r3(Y1 - 0.2), w: 0.4, h: 0.4, z: 9, color: wood ? "#6f4a2a" : "#a29c8f", keep: true }); }
    P.push({ id: "focus", kind: "plinth", focus: true, label: humble ? "a block of rough stone against the back wall" : "a carved stone plinth against the back wall", x: r3(c + 0.02), y: r3(Y0 + 0.08), w: 0.96, h: 0.9, z: 3, color: tone, face: "s", keep: true }); ledge = Y0 + 0.92; }
  const T = F.body === "marker" ? 0.55 : big ? 0.95 : 0.8, tk = { id: "token", kind: "token", label: tilt === "toppled" ? `${F.token}, fallen and cracked` : F.token, x: r3(c + 0.5 - T / 2), y: r3(ledge - 0.45), w: T, h: F.body === "marker" ? 0.45 : 0.72, z: F.body === "recess" ? 6.2 : 5.4, on: home, color: "#cfc8b6", face: "s", keep: true };
  if (room) { tk.y = r3(ledge - 0.8); } if (F.body === "recess") tk.y = r3(r + 0.4);
  P.push(tk);
  if (kept) P.push({ id: "offerings", kind: "offerings", label: fresh ? `offerings laid before it: ${F.offerings}` : `a few old offerings laid before it: ${F.offerings}`, few: !fresh, x: r3(c + 0.05), y: r3(F.body === "room" ? r - 2 : F.body === "shelter" ? ledge + 0.08 : r + 1.05), w: 0.9, h: 0.6, z: 0.15, color: "#c9b07a", keep: true });
  if (F.body === "room" && kept) Object.assign(P.at(-1), { on: "offering-table", x: r3(c + 0.05), y: r3(P.find(p => p.id === "offering-table").y + 0.08), z: 3.1, h: 0.55 });
  const lit = lightAt(F.light, "shrine-light", c + 0.5 + T / 2 - 0.1, tk.y + 0.5, "focus", kept); if (lit) { P.push(lit.piece); g.lights.push(lit.light); }
  /* the ways and what it stands beside */
  const patch = place.yard.patches; patch.push({ ...apron, tex: "earth", worn: true });
  const foot = apron.y + apron.h, flagged = kept && (grand || (brief.means === "comfortable" && TOWNS.includes(brief.settlement)));
  const B = boundOf(brief, kept), wall = { ...B, kind: "yardwall", d: 0.8, z: 6, label: B.kind === "hedge" ? `a ${stoneWord}rough stone wall, head high` : `a ${stoneWord}stone wall, head high`, color: tone };
  if (F.beside === "path") paths.push({ x: 0, y: foot + 1, w: M, h: 2 }, { x: c, y: foot, w: 1, h: 1 });
  else if (F.beside === "gate") { const gx = c + 3; paths.push({ x: gx, y: 0, w: 2, h: M }, { x: c + 2, y: r + 1, w: 1, h: 1 });
    const x0 = F.body === "recess" ? c - 1 : c, x1 = F.body === "recess" ? c + 2 : c + 1;
    if (!room) P.push(...boundPieces(wall, [{ x: 0, y: r, n: x0, dir: "h" }, ...(gx - 1 > x1 ? [{ x: x1, y: r, n: gx - 1 - x1, dir: "h" }] : []), { x: gx + 3, y: r, n: M - gx - 3, dir: "h" }], "wall"));
    else P.push(...boundPieces(wall, [{ x: 0, y: r, n: g.rooms[0].x, dir: "h" }, { x: gx + 3, y: r, n: M - gx - 3, dir: "h" }], "wall"));
    if (F.body !== "room") P.push(gatepost("gatepost-1", gx - (F.body === "shelter" ? 0.9 : 1), r, { means: "comfortable" }, kept)); P.push(gatepost("gatepost-2", gx + 2, r, { means: "comfortable" }, kept)); place.gaps = [{ x: gx, y: r, w: 2, h: 1, gate: true }];
    if (kept) P.push({ id: "gate-leaf", kind: "gateleaf", label: "a tall plank gate standing open", x: r3(gx + 2.02), y: r3(r + 1), w: 0.22, h: 2.1, z: 6, color: "#7a5c3c", keep: true }); }
  else { /* one square wide from the bottom edge, with a kink on some layouts */
    if (brief.seed % 3 === 0) { const k = foot + Math.floor((M - foot) / 2); paths.push({ x: c, y: foot, w: 1, h: k - foot }, { x: c - 1, y: k, w: 2, h: 1 }, { x: c - 1, y: k + 1, w: 1, h: M - k - 1 }); } else paths.push({ x: c, y: foot, w: 1, h: M - foot }); }
  if (F.beside === "well") { const wx = Math.min(c + 3.1, M - 1.6); P.push({ id: "yard-well", kind: "well", label: kept ? "an old stone well with a wooden winch and a bucket" : "an old stone well, its winch rotted away", x: r3(wx), y: r3(r + 1.2), w: 1.4, h: 1.4, z: 3, color: "#8a847a", keep: true }); paths.push({ x: c + 2, y: r + 1, w: 1, h: 1, spur: "well" }); }
  if (F.beside === "spring") { const sx = apron.x - 2.9, sy = r + 1.15;   /* (Fable review 116: it lay behind the shrine) beside the ground before it */ paths.push({ x: apron.x - 1, y: r + 1, w: 1, h: 1, spur: "spring" }); P.push({ id: "spring", kind: "spring", label: kept ? "a small natural pool of clear water among rocks" : "a small natural pool among rocks, choked with weed", x: r3(sx), y: r3(sy), w: 2, h: 1.5, z: 0.3, color: "#4f8296", keep: true }, { id: "rill", kind: "rill", label: "a thin stream running from the pool", x: 0, y: r3(sy + 0.5), w: r3(sx + 0.15), h: 0.6, z: 0.15, color: "#5b8da0", keep: true });
    patch.unshift({ x: 0, y: r, w: Math.ceil(sx + 2), h: 4, tex: "wet", damp: true }); }
  if (F.beside === "graves") { const n = Math.min(5, Math.max(3, Math.floor((c - (room ? 2 : 1)) / 2))), cells = Array.from({ length: n }, (_, i) => ({ x: (room ? g.rooms[0].x : c) - 2 - 2 * i, y: r - 1, w: 1, h: 2, row: 0 })).filter(q => q.x >= 0); for (const [i, q] of cells.entries()) P.push(graveIn(q, brief, `grave-${i + 1}`, { state: kept ? "kept" : "left", i })); }
  /* its bench, its bound, its tree, by size */
  /* a ruined shrine's bound has fallen too: a gap or two in each length of it, the stones of a wall lying there (Fable review 116) */
  const broken = runs => (!tilt ? runs : runs.flatMap((run, k) => { const out = [], at = [1 + hashOf(`${brief.seed}|fell|${k}`) % 2, run.n - 2 - hashOf(`${brief.seed}|fell too|${k}`) % 2].slice(0, tilt === "toppled" && run.n > 5 ? 2 : 1); let from = 0;
    for (const a of at) { if (a > from) out.push({ ...run, [run.dir === "h" ? "x" : "y"]: (run.dir === "h" ? run.x : run.y) + from, n: a - from }); from = a + 1;
      if (B.kind !== "hedge") P.push({ id: `tumbled-${k + 1}-${a}`, kind: "rubble", label: "stones tumbled from a gap in the wall", x: r3((run.dir === "h" ? run.x + a : run.x) + 0.1), y: r3((run.dir === "h" ? run.y : run.y + a) + 0.1), w: 0.8, h: 0.8, z: 1, color: B.color, keep: true, fallen: true }); }
    out.push({ ...run, [run.dir === "h" ? "x" : "y"]: (run.dir === "h" ? run.x : run.y) + from, n: run.n - from }); return out; }));
  const open = ["none", "well"].includes(F.beside), side = F.beside === "well" ? -1 : 1;
  if (brief.size !== "small" && F.body !== "room" && F.beside !== "gate" && F.beside !== "spring") P.push({ id: "bench", kind: "seat", label: kept ? (grand ? "a low stone bench" : "a plain wooden bench") : "a rotted old bench", x: r3(side > 0 ? c + 2.3 : c - 1.8), y: r3(r + 1.4), w: 0.5, h: 1.4, z: 1.5, face: side > 0 ? "w" : "e", color: grand ? "#a29c8f" : "#7a5c3c", keep: true });
  if (F.beside === "none" && brief.size === "medium" && F.body !== "room") P.push(...boundPieces(B, broken([{ x: c - 2, y: r - 3, n: 5, dir: "h" }, { x: c - 3, y: r - 3, n: 5, dir: "v" }, { x: c + 3, y: r - 3, n: 5, dir: "v" }]), "bound"));
  if (open && big) { const top = Math.min(1, r - 5) + (F.body === "room" ? 0 : 1), w = 11, n = apron.y + apron.h - top;
    P.push(...boundPieces(B, broken([{ x: c - 4, y: top, n: w - 2, dir: "h" }, { x: c - 5, y: top, n: n + 1, dir: "v" }, { x: c + 5, y: top, n: n + 1, dir: "v" }]), "bound"));
    if (F.beside === "none") P.push({ id: "old-tree", kind: "tree", label: "a broad old tree", species: "oak", x: r3(c + 2.1), y: r3(r + 1.1), w: 2.8, h: 2.8, z: 9, trunk: 1.7, evergreen: false, dead: false, bare: false, color: "#56642f", keep: true });
    if (kept && !humble && F.light !== false) { const l = lantern("shrine-lantern", c - 1.8, foot + 0.4); P.push(l.piece); g.lights.push(l.light); } }
  if (!kept) for (const [i, [x, y]] of [[c - (big ? 4.1 : 2.1), r - (room ? 0.9 : 1.6)], [c + (big ? 3.2 : 2.4), r - 0.7]].entries()) { const q = { id: `bramble-${i + 1}`, kind: "shrub", label: "a sprawling bramble bush", x: r3(x), y: r3(y), w: 1.1, h: 1.1, z: 3, color: "#54622f", keep: true };
    if (![...P.filter(p => !p.on), ...g.rooms, ...paths].some(b => meets(q, b)) && q.x >= 0 && q.x + q.w <= M) P.push(q); }
  if (flagged) { for (const p of paths) p.tex = "flags"; patch.push({ ...apron, tex: "flags" }); }
  if (!kept && !land) place.yard.groundWords = "long, tussocky grass";
  const before = []; if (kept) { const R = room ? g.rooms[0] : null, end = R ? R.x + R.w : c + 1, head = R ? R.x : c, y0 = room ? r + 1.1 : r + 0.1, out = room ? 3.1 : 2.1;
    before.push(...leave(place, F.extras, e => e.at === "back" ? [0.2, 1.1].flatMap(up => [0, 1.1, -1.1].map(d => [c + 0.5 - e.w / 2 + d, (R ? R.y : r) - e.h - up]))
      : e.at === "side" ? [0, 1, -1].flatMap(d => [[c + out, y0 + d], [c + 1 - out - e.w, y0 + d]]) : [r + 1.7, r + 2.1].flatMap(y => [[c + 1.05, y], [c - 0.05 - e.w, y], [end + 0.1, y], [head - 0.1 - e.w, y]]),
      [...paths, ...(R ? [R, { x: R.x, y: R.y + R.h, w: R.w, h: 1 }] : [])])); }
  if (brief.seed % 2 === 0) mirrored(place);
  return ontoLand(place, land, [place.apron, ...before]);
}

/* ---------- its words for the painter ---------- */
/** What a place of open ground is called: never where it stands. */
export function groundKind(brief) {
  if (brief.kind === "burial") return { humble: "plain burial ground with wooden grave markers", comfortable: "well-kept burial ground with small headstones", grand: "walled burial ground with carved headstones" }[brief.means].replace(brief.condition === "tended" ? /^$/ : /^well-kept /, "").replace("with wooden grave markers", brief.faithBurial?.marker ? "" : "with wooden grave markers").trim();
  return { marker: "small wayside shrine", recess: "small wayside shrine", shelter: "small roofed shrine", room: "small one-room shrine" }[shrineForm(brief).body];
}
export const BURIAL_STATES = { tended: "tended: the grass kept short, the graves cared for", abandoned: "overgrown and forgotten for years: long grass and brambles, markers leaning and fallen", defiled: "disturbed: a good many graves broken open from below, their earth thrown out, nobody about" };
/** The painter's words for a place of open ground: a list of what stands on it, each once, and nothing a building has. `at(p)` gives a piece's place in the
    picture in percent, `count` a number in words, `season` the season's words, `room` the room's own line ("" where it has none). */
export function groundPrompt(place, floor, { at, count, season, bare = [], openings = "", walls = "stone" }) {
  const g = new Map(), long = new Set(["hedge", "lowwall", "yardwall"]);
  for (const p of floor.pieces) { if (p.walk && p.post) { const e = g.get(p.label) ?? { p, spots: [] }; e.spots.push(at(p)); g.set(p.label, e); continue; } const e = g.get(p.label) ?? { p, spots: [] }; e.spots.push(at(p)); g.set(p.label, e); }
  const say = ({ p, spots }) => { const n = spots.length, pc = ([x, y]) => `${x}% across, ${y}% down`;
    if (long.has(p.kind) && !p.focus) return `${p.label}, along its line in the render`;
    if (n === 1) return `${p.label} (${pc(spots[0])})`;
    return `${count(n)} alike, each ${p.label} (${n > 6 ? "each exactly where the render shows it" : spots.map(pc).join("; ")})`; };
  const lines = [...g.values()], graves = lines.filter(e => ["grave", "oldgrave", "opengrave"].includes(e.p.kind)), rest = lines.filter(e => !graves.includes(e)), nG = graves.reduce((s, e) => s + e.spots.length, 0);
  const room = floor.rooms[0], open = place.form?.body === "shelter", look = place.brief?.faithLook, flags = place.yard.paths.some(p => p.tex === "flags");
  return [
    `Repaint this top-down render of ${room ? "a" : "open ground with no building on it,"} ${room ? "" : "a "}${place.kind.replace(/, dressed for its faith:.*$/, "")} (${place.condition}) as a finished, realistic painted fantasy battle map, seen straight from above with no perspective and no tilt.`.replace(/ {2,}/g, " "),
    `Keep the exact layout: everything stays exactly where it is, at the same size and shape, lying the same way round.${room ? "" : " There is NO building anywhere: no walls of a house, no roof, no ruins and no floor."}`,
    ...(room ? [`The shrine is one small room with its roof taken off, so its floor shows: walls of ${walls}, painted only inside the light band in the render, as thin as it is there; its floor is ${room.floor === "earth" ? "packed earth" : "worn stone flags"}. ${open ? "Its front, toward the bottom of the picture, is open to the air from post to post: no wall, door, step or sill there." : openings}`] : []),
    `Everything that stands here, each painted once, over its shape in the render, and nowhere else: ${rest.map(say).join("; ")}.`,
    ...(nG ? [`Graves: exactly ${count(nG)}, all lying the same way with the head toward the top of the picture, and no more: ${graves.map(say).join("; ")}. Add no other grave, marker, cross, coffin or bones.`] : []),
    `The ground is ${place.yard.groundWords ?? "grass"}; ${flags ? "the ways are flat stone flags" : place.lived === false ? "the ways are faint old paths, half grown over," : "the ways are bare trodden earth"}, exactly where the render shows them${(place.yard.patches ?? []).some(p => p.damp) ? "; round the pool and the stream it is wet, rushy grass" : ""}.${season ? ` The season is ${season}.` : ""}`,
    ...(look ? [`It is dressed for its faith: ${look}`.replace(/\.?$/, ".")] : []),
    "Bare ground in the render is bare ground: no extra stones, statues, posts, fences, lanterns, candles, flowers in rows, people or animals. Small natural wear is welcome: moss, lichen, fallen leaves, scuffed earth. The only shadows are the small soft ones right under the things listed.",
    ...(bare.length ? [`Last time something was painted on bare ground. These spots have nothing on them: ${bare.join("; ")}.`] : []),
    "Light: soft, even daylight from straight above.",
    "Style: rich painted textures; edges are made by colour and shadow, as in a gouache or oil painting, with no drawn lines and no black ink outlines. No grid lines, no text, no labels, no border, no frame."
  ].join("\n");
}
/** A place of open ground from its brief. */
export const groundFromBrief = (brief, names, land = null) => (brief.kind === "burial" ? burialGround : shrineGround)(brief, names, land);
