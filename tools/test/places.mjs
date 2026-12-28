/* Tests that walk every kind of place the dialog can make, in every state (0.11.1, from the whole-module bug check): node tools/test/places.mjs
   No packages. One set of places (every kind, size, means and condition, with their upper floors and cellars, the layout number moving on
   from one to the next) is built once and each test reads them all: a rule tried on one kind, or on kept places only, is how most of the bug
   check's findings got past the older tests. ONLY='<regex>' runs the tests whose names match. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { placeFromBrief, spoiled, BUILDINGS } from "../../scripts/brief.mjs";
import { problems, paintPrompt, forPainter, foundryWalls, foundryLights, PROMPT_MAX, roomAt, segments } from "../../scripts/place.mjs";
import { furnitureWalls, fightOf, slowRects, ROLES } from "../../scripts/fight.mjs";
import { KINDS, kindOf } from "../../scripts/catalog.mjs";
import { lightNow, watchKeeps } from "../../scripts/clock.mjs";
import { bareWords, fixSpots, pieceNamed, bareSquares, countPrompt, countZones } from "../../scripts/check.mjs";
import { pillarSquares } from "../../scripts/posts.mjs";
import { walk as wayOf, runsOf } from "../../scripts/paths.mjs";
import { roofStacks } from "../../scripts/roofsheet.mjs";
import { pathsLead } from "../critic/real-places.mjs";
import { holyDrawn } from "../../scripts/holydraw.mjs";
import { drawTop, burns } from "../../scripts/render.mjs";
import { framesOf, framed } from "../../scripts/frame.mjs";
import { stairRegions } from "../../scripts/writer.mjs";

const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null, t0 = Date.now();
let n = 0; const fails = [];
const t = (name, f) => { if (ONLY && !ONLY.test(name)) return; const t1 = Date.now(); try { f(); n++; if (process.env.TIMES) console.log(`${Date.now() - t1} ms ${name.slice(0, 60)}`); } catch (e) { fails.push(name); console.log(`FAIL ${name}\n  ${String(e.message).split("\n").slice(0, 24).join("\n  ")}`); } };

const SIZES = ["small", "medium", "large"], MEANS = ["humble", "comfortable", "grand"], cache = new Map();
const build = b => { const k = JSON.stringify(b); if (!cache.has(k)) { let p = null; try { p = placeFromBrief(b); } catch (e) { if (!/layout number|no room for/.test(e.message)) throw e; } cache.set(k, p); } return cache.get(k); };
const tag = b => Object.entries(b).map(([k, v]) => (typeof v === "string" ? v : `${k} ${v}`)).join(" ");
const DEAD = ["abandoned", "crumbling", "fallen"], RUINS = ["crumbling", "fallen"];
/* every brief of the set: the layout number walks 1 to 24; of each size and means one place lived in and one left, turn about (FULL=1: every
   state, twice the places and the time) */
const SET = (() => { const out = []; let s = 0; const seed = () => (s++ % 24) + 1;
  let c = 0; const some = (live, dead) => (process.env.FULL ? [...live, ...dead] : [live[c % live.length], dead[c++ % dead.length]]);
  for (const kind of Object.keys(BUILDINGS)) for (const size of SIZES) for (const means of MEANS) {
    const b = { kind, size, means };
    if (kind === "crypt") for (const condition of ["tended", "abandoned", "defiled"]) out.push({ ...b, condition, seed: seed(), entrance: s % 2 ? "house" : "none" });
    else if (kind === "castle") for (const condition of [c++ % 2 ? "abandoned" : "kept"]) out.push({ ...b, condition, seed: seed(), gate: ["shut", "barred", "open"][s % 3] });
    else if (["temple", "tower", "keep"].includes(kind)) for (const condition of some(["kept", "worn"], DEAD)) out.push({ ...b, condition, seed: seed() });
    else for (const [condition, upper] of some([["kept", 2], ["worn", 1]], [["abandoned", 2], ["crumbling", 0], ["fallen", 0]])) out.push({ ...b, condition, seed: seed(), ...(upper ? { upper } : {}), ...(upper === 2 || RUINS.includes(condition) ? { cellar: true } : {}), ...(kind === "mill" ? { power: s % 2 ? "water" : "wind" } : {}) }); }
  return out; })();
const each = (f, only = () => true) => { let k = 0; for (const b of SET) if (only(b)) { const p = build(b); if (p) { f(p, b); k++; } } assert.ok(k > 0, "no place walked"); return k; };
/* the bad ones gathered, so one run shows them all */
const none = (bad, what) => assert.equal(bad.length, 0, `${bad.length} ${what}:\n${[...new Set(bad)].slice(0, 20).join("\n")}`);
const isDead = b => DEAD.includes(b.condition), mid = p => [p.x + p.w / 2, p.y + p.h / 2];

/* ---- walking a place as its walls are written ---- */
const S = { EDGE_SENSE_TYPES: { NONE: 0, LIMITED: 10, NORMAL: 20, PROXIMITY: 30, DISTANCE: 40 }, WALL_MOVEMENT_TYPES: { NONE: 0, NORMAL: 20 }, WALL_DOOR_TYPES: { NONE: 0, DOOR: 1, SECRET: 2 }, WALL_DOOR_STATES: { CLOSED: 0, OPEN: 1, LOCKED: 2 } };
S.WALL_SENSE_TYPES = S.EDGE_SENSE_TYPES;
const cross = (ax, ay, bx, by, [x1, y1, x2, y2]) => { const d = (bx - ax) * (y2 - y1) - (by - ay) * (x2 - x1); if (Math.abs(d) < 1e-9) return false;
  const u = ((x1 - ax) * (y2 - y1) - (y1 - ay) * (x2 - x1)) / d, v = ((x1 - ax) * (by - ay) - (y1 - ay) * (bx - ax)) / d; return u > 0 && u < 1 && v >= 0 && v <= 1; };
/** The squares a token can stand in, "floor|x,y", from outside, through doors (locked ones too) and over stairs. */
function walk(place) {
  const E = {}; for (const f of place.floors) { const m = (E[f.id] = new Set()), at = { px: 100, ox: 0, oy: 0, scope: "m", gen: f.id, S };
    for (const w of [...foundryWalls(f, at), ...furnitureWalls(f, at)]) if (w.move > 0 && !w.door) { const c = w.c;
      for (let x = Math.floor(Math.min(c[0], c[2]) / 100 - 1); x < Math.max(c[0], c[2]) / 100 + 1; x++) for (let y = Math.floor(Math.min(c[1], c[3]) / 100 - 1); y < Math.max(c[1], c[3]) / 100 + 1; y++)
        for (const [k, dx, dy] of [["r", 1, 0], ["d", 0, 1]]) if (cross(x * 100 + 50, y * 100 + 50, (x + dx) * 100 + 50, (y + dy) * 100 + 50, c)) m.add(`${x},${y}${k}`); } }
  const up = new Map(), ids = Object.fromEntries(place.floors.map(f => [f.id, f.id]));
  if (place.floors.length > 1) for (const r of stairRegions(place, ids, { x: 0, y: 0, px: 1 })) { const s = r.shapes[0]; for (let x = Math.floor(s.x + 0.01); x < s.x + s.width - 0.01; x++) for (let y = Math.floor(s.y + 0.01); y < s.y + s.height - 0.01; y++) for (const l of r.levels) up.set(`${l}|${x},${y}`, [...(up.get(`${l}|${x},${y}`) ?? []), ...r.levels.filter(q => q !== l).map(q => `${q}|${x},${y}`)]); }
  const g = place.floors.find(f => (f.elev ?? 0) === 0), start = [];
  if (g.entry === "stairs") for (const p of g.pieces.filter(q => q.entry)) start.push(`${g.id}|${Math.floor(mid(p)[0])},${Math.floor(mid(p)[1])}`);
  else for (let x = 0; x < place.cols; x++) for (const y of [0, place.rows - 1]) start.push(`${g.id}|${x},${y}`);
  const seen = new Set(start), q = [...start];
  while (q.length) { const k = q.pop(), [l, c] = k.split("|"), [x, y] = c.split(",").map(Number), add = v => { if (!seen.has(v)) { seen.add(v); q.push(v); } };
    for (const [dx, dy, e] of [[1, 0, `${x},${y}r`], [-1, 0, `${x - 1},${y}r`], [0, 1, `${x},${y}d`], [0, -1, `${x},${y - 1}d`]]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < place.cols && ny < place.rows && !E[l].has(e)) add(`${l}|${nx},${ny}`); }
    for (const v of up.get(k) ?? []) add(v); }
  return seen;
}

/* ---- 1. the build is not refused ---- */
t("bc-1 (bug check 1, 11) the writer refuses none of them: only a real fault stops a build, never a bare stretch of wall; and the three castles a stack or a garderobe stopped build too", () => {
  const src = readFileSync(new URL("../../scripts/writer.mjs", import.meta.url), "utf8"); assert.match(src, /problems\(place, f, \{ quality: false \}\)/, "the writer asks for faults only");
  const bad = [], look = (p, b) => { for (const f of p.floors) for (const x of problems(p, f, { quality: false })) bad.push(`${tag(b)} ${f.id}: ${x}`); };
  each(look);
  for (const b of [["large", "comfortable", 14], ["large", "humble", 18], ["medium", "comfortable", 19]].map(([size, means, seed]) => ({ kind: "castle", size, means, condition: "kept", seed }))) look(build(b), b);
  none(bad, "faults");
});
t("bc-2 (bug check 1) a bare wall is still told to the tests, as quality", () => {
  const b = { kind: "mill", size: "small", means: "humble", condition: "kept", upper: 2, power: "water", seed: 1 }, p = structuredClone(build(b)); for (const f of p.floors) f.pieces = f.pieces.filter(q => !/-fill-\d+$/.test(q.id));   /* (its fillers taken out: 0.19.0 leaves no small mill bare) */
  const all = p.floors.flatMap(f => problems(p, f)), hard = p.floors.flatMap(f => problems(p, f, { quality: false }));
  assert.ok(all.some(x => /are bare/.test(x)), "the bin floor's bare wall"); assert.deepEqual(hard, []);
});

/* ---- 2. lights ---- */
const LIVED = b => ["kept", "worn", "tended"].includes(b.condition), NIGHT = { hour: 2, dark: 0.95, warmth: 0.5 }, NOON = { hour: 13, dark: 0, warmth: 0.5 };
t("bc-3 (bug check 2) the watch's lights burn all night and those in the open are out by day: a castle's gate, walk, tower roofs and guardrooms, a guard tower's, a keep's; the household's still sleep", () => {
  const bad = [], seen = new Set();
  each((p, b) => { for (const f of p.floors) for (const l of f.lights) { const w = watchKeeps(f, l), r = roomAt(f, l.x, l.y), fx = f.pieces.find(q => q.id === l.fixture);
    if (w) seen.add(`${b.kind} ${w}`);
    if (w && lightNow(f, l, NIGHT).dim !== l.dim) bad.push(`${tag(b)} ${f.id}: ${fx?.label} is out or low at two in the morning`);
    if (w === "out" && lightNow(f, l, NOON).on) bad.push(`${tag(b)} ${f.id}: ${fx?.label} burns at noon`);
    if (!w && /wall walk|gatehouse's platform|tower's roof|torch post just inside the gate|for the watch's hands/.test(fx?.label ?? "")) bad.push(`${tag(b)} ${f.id}: ${fx.label} is nobody's to keep`);
    if (!w && !l.always && ["bedroom", "greathall", "kitchen", "parlor"].includes(r?.purpose) && l.kind !== "hearth" && lightNow(f, l, NIGHT).on) bad.push(`${tag(b)} ${f.id}: ${fx?.label} in ${r.label} burns while the household sleeps`); } }, LIVED);
  none(bad, "lights"); for (const k of ["castle out", "castle in", "tower in", "keep in"]) assert.ok(seen.has(k), k);
});
t("bc-4 (bug check 3, 10; MG-25) what is drawn burning gives a light and what gives a light is drawn burning, in the light's own colour", () => {
  const bad = []; let lit = 0;
  each((p, b) => { const dead = p.lived === false; for (const f of p.floors) { const of = new Map(f.lights.map(l => [l.fixture, l]));
    for (const q of f.pieces) if (["brazier", "cauldron", "candle"].includes(q.kind) && !/copper/.test(q.label)) { const on = burns(q, dead), l = of.get(q.id); if (on) lit++;
      if (on !== !!l) bad.push(`${b.kind} ${b.condition} ${f.id}: ${q.label}: ${on ? "burns with no light" : "a light and no fire"}`);
      if (l && b.condition === "defiled" && (q.flame !== l.color || !/cold/.test(q.label))) bad.push(`${tag(b)}: ${q.label} burns ${q.flame}, its light is ${l.color}`); }
    if (dead && (f.lights.length || f.pieces.some(q => q.glow))) bad.push(`${tag(b)} ${f.id}: something burns in a place left empty`); } });
  none(bad, "fires"); assert.ok(lit > 100, `${lit} lit`);
});
t("bc-5 (bug check 9) every light lies in its fixture's own room, never in the wall's stone", () => {
  const bad = [];
  each((p, b) => { for (const f of p.floors) for (const l of f.lights) { const q = f.pieces.find(x => x.id === l.fixture); if (!q || kindOf(q).hung || ["lanternpost", "lantern"].includes(q.kind)) continue; const r = roomAt(f, ...mid(q)), s = roomAt(f, l.x, l.y); if (r !== s) bad.push(`${tag(b)} ${f.id}: ${q.label} in ${r?.label}, its light in ${s?.label}`); } });
  none(bad, "lights");
});

/* ---- 3. what is drawn ---- */
/* a canvas that writes down the colours and the lines it was asked for */
function sheet(p, extra = {}, n = 100) {
  const seen = { fill: [], line: [] }, noop = () => {}; let at = null;
  const g = new Proxy({ fillStyle: "", strokeStyle: "" }, { get: (o, k) => (k in o ? o[k] : k === "moveTo" ? (x, y) => { at = [x, y]; } : k === "lineTo" ? (x, y) => { if (at) seen.line.push([...at, x, y]); at = [x, y]; } : k === "fillRect" ? (x, y, w, h) => seen.fill.push({ c: o.fillStyle, x, y, w, h }) : k === "fill" ? () => seen.fill.push({ c: o.fillStyle }) : /Gradient$/.test(String(k)) ? () => ({ addColorStop: noop }) : noop), set: (o, k, v) => { o[k] = v; return true; } });
  drawTop(p, g, p.w * n, p.h * n, n, extra); return seen;
}
const blue = c => { const m = /^#(..)(..)(..)$/.exec(c ?? ""); if (!m) return false; const [r, , b] = m.slice(1).map(x => parseInt(x, 16)); return b > r + 40; };
const gold = c => { const m = /^#(..)(..)(..)$/.exec(c ?? ""); if (!m) return false; const [r, , b] = m.slice(1).map(x => parseInt(x, 16)); return r > 170 && r - b > 60; };
t("bc-6 (bug check 5) nothing in a place left for years is drawn with water in it or fresh straw on its floor", () => {
  const bad = []; let k = 0;
  each((p, b) => { for (const f of p.floors) for (const q of f.pieces) if (["trough", "stall", "bucket"].includes(kindOf(q).shape) && q.kind !== "race") { k++;   /* (a silted race still holds its stagnant water) */
      const s = sheet(q, { dark: true, ...(p.keep ? { keep: true } : {}) });
    if (s.fill.some(x => blue(x.c))) bad.push(`${b.kind} ${b.condition}: ${q.label} holds blue water`);
    if (kindOf(q).shape === "stall" && s.fill.some(x => gold(x.c))) bad.push(`${b.kind} ${b.condition}: ${q.label} has golden straw`); } }, isDead);
  none(bad, "drawings"); assert.ok(k > 50, `${k} drawn`);
  assert.ok(sheet({ kind: "trough", label: "a stone water trough", w: 2, h: 1 }).fill.some(x => blue(x.c)), "a kept trough holds water");
});
t("bc-7 (bug check 4) pews are rows, each a seat with its back away from the altar and floor between, and nothing slants across a pew or a water wheel", () => {
  const block = { kind: "pew", label: "rows of wooden pews facing the sanctuary", x: 0, y: 0, w: 3, h: 10, z: 2.5, color: "#7b5634", face: "n" }, s = sheet(block), seats = s.fill.filter(x => x.w > 250 && x.h > 30 && x.h < 70);
  assert.equal(seats.length, 10, "a row a square"); assert.ok(!s.fill.slice(1).some(x => x.h > 200), "no platform under them");
  for (const q of [block, { ...block, w: 0.7, h: 2.4, face: "e" }, { kind: "waterwheel", label: "the great wooden water wheel", w: 1, h: 3, z: 12, color: "#6e4a2c" }]) for (const [x0, y0, x1, y1] of sheet(q).line) assert.ok(Math.abs(x0 - x1) < 1 || Math.abs(y0 - y1) < 1, `${q.kind}: a line from ${x0},${y0} to ${x1},${y1}`);
});
t("bc-8 (bug check 14; MG-26) every piece laid is a kind the catalogue holds, with a drawing of its own, and every standing one has its part in a fight", () => {
  /* (small things stepped round on purpose, and three that are plain boxes from above, their lid or slab) */
  const SMALL = new Set(["nightstand", "chair", "stool", "bucket", "barstock", "lanternpost", "lectern"]), PLAIN = new Set(["privy", "coop", "grave", "garderobe"]);
  const src = readFileSync(new URL("../../scripts/render.mjs", import.meta.url), "utf8"), bad = [];
  for (const [kind, k] of Object.entries(KINDS)) if (k.shape && k.shape !== "box" && !PLAIN.has(kind) && !holyDrawn({ kind }) && !src.includes(`"${k.shape}"`)) bad.push(`${kind}: no drawing for ${k.shape}`);
  each((p, b) => { for (const f of p.floors) for (const q of f.pieces) { if (!Object.hasOwn(KINDS, q.kind)) bad.push(`${b.kind}: ${q.kind}, ${q.label}`); else { const k = kindOf(q); if (!k.flat && !k.hung && !k.on && !k.walk && !q.on && q.kind !== "tree" && !SMALL.has(q.kind) && !ROLES[q.kind] && !fightOf(q).role) bad.push(`no fight role: ${q.kind}`); } } });
  none(bad, "kinds");
});

/* ---- 4. what is said of a place left for years ---- */
const WRONG = [[/log fire burning|fire laid|few coals in its grate|fire glowing|glowing coals|, burning\b/, "a fire burns"], [/\bcold and empty\b.*\bcold\b|\bcold\b.*\bcold and (?:empty|full)|, cold, cold/, "cold twice"],
  [/\bloa(?:f|ves)\b|(?<!mould(?:y|-green) )\bbread\b(?! crock| oven| peels| and cheese long)|\bstew\b|fruit bowl|bowl of fruit|cheese and|\bhams\b|(?<!rancid )\bbutter\b(?! churn)|fresh|steaming/, "fresh food"], [/white cloth|laid with|decanter|silver cups/, "a laid table"],
  [/dried-out .*\bof water|holy water|(?:bucket|trough) of water/, "water in what is dry"], [/\blocked\b.*(?:hanging open|forced)/, "locked and open"], [/safe from mice/, "food kept safe"], [/mouldy (?:grain|flour|meal) (?:bin|hopper)|salted mouldy/, "the mould on the wrong word"],
  [/,\s*,|\s,|  |\ba [aeio]\w+ (?!one)\b(?<!\ba one \w*)|\ban [^aeiouh\W]/, "garbled"], [/rotten for the/, "words out of order"], [/(?:its|their) iron rusted, its door/, "a door gone and its iron rusted"], [/clean straw|with straw and a manger/, "fresh straw"]];
const SOLID = /^the rotted, broken wreck of an? (?:[a-z-]+ )*(?:stone (?!bottles)|slate|iron (?!hoop|bound|tyre)|marble|altar\b(?! cloth)|font|statue|urn|brazier|candlestick|candle stand|coal\b)/;
t("bc-9 (bug check 7, 8, 13) no word of a place left for years or ruined contradicts its state: no fire, no fresh food, no laid table, no rotted stone, nothing garbled", () => {
  const bad = []; let k = 0;
  const read = (b, f, w) => { k++; for (const [re, why] of WRONG) if (re.test(w)) bad.push(`${why}: "${w}" (${b.kind} ${b.condition})`); if (SOLID.test(w)) bad.push(`it does not rot: "${w}" (${b.kind} ${b.condition})`); };
  each((p, b) => { for (const f of p.floors) { for (const q of f.pieces) { read(b, f, q.label); if (q.surface) read(b, f, q.surface); } for (const o of f.openings) if (o.label) read(b, f, o.label); } }, isDead);
  none(bad, "words"); assert.ok(k > 2000, `${k} words`);
  for (const w of ["two loaves, a pot of stew, bowls and mugs", "a wooden grain bin full of barley", "a barrel of salted beans", "a lidded bin of oatmeal, safe from mice"]) assert.equal(spoiled(spoiled(w)), spoiled(w), `twice is once: ${w}`);
});
t("bc-10 (MG-21) a tended crypt's lights are kept by whose dead lie there: no servants in a villagers' vault; a vault's by where it stands", () => {
  const why = (means, settlement = "village") => { const b = { kind: "crypt", size: "small", means, condition: "tended", seed: 1, settlement }; return new Set(build(b).floors.flatMap(f => f.lights.map(l => l.why))); };
  assert.match([...why("humble")].join(), /^kept lit by the family$/); assert.match([...why("comfortable")].join(), /^kept lit by the villagers$/); assert.match([...why("grand")].join(), /servants/);
  for (const s of ["smalltown", "largetown", "city"]) assert.match([...why("comfortable", s)].join(), /^kept lit by the families whose dead lie here$/); assert.match([...why("comfortable", "alone")].join(), /^kept lit by whoever still comes$/);
});

/* ---- 5. a way into every room, and onto every square ---- */
t("bc-11 (bug check 6, 14) a token can walk from outside into every room of every place, a ruined tower's pit too, and no open square is shut in by the furniture", () => {
  const bad = [], more = [["house", "small", "humble", 1, "kept", { upper: 2, cellar: true }], ["keep", "medium", "humble", 9, "kept", {}], ["keep", "medium", "grand", 9, "kept", {}], ...[1, 2, 3, 4].flatMap(s => ["comfortable", "grand"].flatMap(m => RUINS.map(c => ["keep", "small", m, s, c, {}])))].map(([kind, size, means, seed, condition, x]) => ({ kind, size, means, condition, seed, ...x }));
  const look = (p, b) => { const seen = walk(p); for (const f of p.floors) { const stand = f.pieces.filter(q => { const k = kindOf(q); return !k.flat && !k.hung && !k.walk && !q.on; });
    for (const r of f.rooms.filter(q => !q.solid)) { let any = false, open = 0; const shut = [];
      for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) { if (seen.has(`${f.id}|${x},${y}`)) { any = true; continue; } if (stand.some(q => x + 0.5 > q.x + 1e-6 && x + 0.5 < q.x + q.w - 1e-6 && y + 0.5 > q.y + 1e-6 && y + 0.5 < q.y + q.h - 1e-6)) continue; open++; shut.push(`${x},${y}`); }
      if (!any) bad.push(`${tag(b)} ${f.id}: no way into ${r.label}`); else if (open) bad.push(`${tag(b)} ${f.id}: ${shut.join(" ")} of ${r.label} is walled in`); } } };
  each(look); for (const b of more) look(build(b), b);
  none(bad, "places");
});
t("bc-12 (bug check 6) a ruined tower's pit is entered by a gap in its wall, with its stones on both sides, and the painter is told", () => {
  for (const means of ["comfortable", "grand"]) for (const condition of RUINS) for (const size of ["small", "large"]) { const p = build({ kind: "keep", size, means, condition, seed: 2 }), f = p.floors[0], hole = f.rooms.find(r => r.id === "tower-pitgap");
    assert.ok(hole, `${size} ${means} ${condition}`); assert.equal(f.openings.filter(o => o.kind === "gap" && /into the pit prison/.test(o.label ?? "")).length, 2); assert.ok(f.pieces.filter(q => /^scree-pit/.test(q.id)).length >= 2, "its fallen stones");
    assert.ok(!f.pieces.some(q => !kindOf(q).flat && q.kind !== "scree" && q.x < hole.x + hole.w && q.x + q.w > hole.x && q.y < hole.y + hole.h && q.y + q.h > hole.y), "nothing stands in it"); }
});

/* ---- 6. the painter's words and the check ---- */
t("bc-13 (bug check 14) every floor's words fit what the bridge takes, and none leaves a list empty", () => {
  const bad = []; let i = 0;
  /* (a site's floor is painted a building at a time: those pictures' words, on every third place; a floor painted whole, its own, and a small castle's, which may be painted so) */
  const look = (p, b) => { const nth = i++ % 3; for (const f of p.floors) { const Rs = p.site && !(b.kind === "castle" && b.size === "small") ? framesOf(p, f) : []; for (const w of !Rs.length ? [paintPrompt(p, forPainter(f))] : nth ? [] : Rs.map(R => { const v = framed(p, f, R); return paintPrompt(v.place, forPainter(v.floor)); })) { if (w.length > PROMPT_MAX) bad.push(`${tag(b)} ${f.id}: ${w.length} characters`); const m = /[^\n]{0,60}(?:: \.|; ;|\(\)|undefined|NaN|: ;)[^\n]{0,20}/.exec(w); if (m) bad.push(`${tag(b)} ${f.id}: "${m[0]}"`); } } };
  each(look); for (const b of [{ kind: "castle", size: "small", means: "humble", condition: "abandoned", seed: 3 }, { kind: "keep", size: "medium", means: "comfortable", condition: "kept", seed: 1 }]) look(build(b), b);
  none(bad, "prompts");
});
t("bc-14 (MG-6) the pixel check calls what lies outside the walls what it is: the yard far below, a court's beaten earth, packed earth, rock, grass", () => {
  const at = (b, id, x = 0, y = 0) => { const p = build(b), f = p.floors.find(q => q.id === id); return bareWords(p, f, [{ zone: "outside", x, y }])[0]; }, house = { kind: "house", size: "small", means: "humble", condition: "kept", upper: 2, cellar: true, seed: 1 };
  assert.equal(at(house, "upper"), "the yard far below outside the walls"); assert.equal(at(house, "cellar"), "the packed earth outside the walls"); assert.match(at(house, "ground"), /^the .*grass.* outside$/);
  const cb = { kind: "castle", size: "medium", means: "humble", condition: "kept", seed: 1 }, c = build(cb), q = c.yard.patches.find(z => z.tex === "earth"), sq = []; for (let x = q.x; x < q.x + q.w; x++) for (let y = q.y; y < q.y + q.h; y++) if (!roomAt(c.floors[0], x + 0.5, y + 0.5)) sq.push([x, y]);
  assert.ok(sq.some(s => at(cb, "ground", ...s) === "the beaten earth outside")); assert.ok(!sq.some(s => /grass outside/.test(at(cb, "ground", ...s)) && !/short grass/.test(at(cb, "ground", ...s))), "no yard grass in the court");
  const p = build(house), f = p.floors.find(z => z.id === "upper"); assert.equal(fixSpots(p, f, [{ zone: "outside", x: 0, y: 0, run: true }, { zone: "outside", x: 1, y: 0, run: true }])[0].ground, "yard far below");
});
t("bc-15 (MG-10) the look's plurals name their piece", () => {
  for (const [many, one] of [["tables", "a round table"], ["crates", "a crate of nails"], ["beds", "a plain narrow bed"], ["bins", "a feed bin"], ["benches", "a bench by the door"], ["shelves", "a low shelf of ledgers"], ["boxes", "a box of firewood"], ["barrels", "a barrel"], ["washstands", "a washstand"], ["table", "tables"]]) assert.ok(pieceNamed([{ id: "a", kind: "x", label: one }], many), `${many}: ${one}`);
  assert.equal(pieceNamed([{ id: "a", kind: "nightstand", label: "a small bedside table" }], "bed"), null); assert.equal(pieceNamed([{ id: "a", kind: "glass", label: "a glass" }], "glas"), null);
});
t("bc-16 (MG-16) a hand-made floor with no list of lights passes the checks and is written", () => {
  const f = { id: "g", name: "Ground", outside: "yard", rooms: [{ id: "r", label: "the room", x: 1, y: 1, w: 4, h: 4, floor: "planks" }], walls: [{ a: [1, 1], b: [5, 1], kind: "outer" }, { a: [5, 1], b: [5, 5], kind: "outer" }, { a: [5, 5], b: [1, 5], kind: "outer" }, { a: [1, 5], b: [1, 1], kind: "outer" }], openings: [{ kind: "door", a: [2, 5], b: [3, 5], front: true }], pieces: [] };
  assert.ok(segments(f).length); assert.deepEqual(foundryLights(f, { px: 100, ox: 0, oy: 0, scope: "m", gen: "g" }), []);
});

/* ---- 0.11.1, the reviews of its fixes ---- */
t("bc-17 (review 8, 11) nothing alive, polished, scrubbed, locked or left lying of worth in a place left for years; kept, the hounds and the locks stay", () => {
  const bad = [], CASTLES = ["humble", "comfortable", "grand"].flatMap(means => [1, 3].map(seed => ({ kind: "castle", size: "large", means, seed, settlement: "city" }))), USED = /\bhounds?\b|\basleep\b|\bpolished(?! by)|\bscrubbed\b|\bring of keys\b|\bfew coins\b|bucket of tongs|leashes and collars/;
  const look = (p, b) => { for (const f of p.floors) { for (const q of f.pieces) if (USED.test(`${q.label} ${q.surface ?? ""}`)) bad.push(`${tag(b)} ${f.id}: ${q.label} / ${q.surface ?? ""}`); if (b.gate !== "barred") for (const o of f.openings) if (o.kind === "door" && o.locked) bad.push(`${tag(b)} ${f.id}: ${o.label}, locked`); } };
  each(look, isDead); let hounds = 0, locks = 0;
  for (const c of CASTLES) { const b = { ...c, condition: "abandoned" }; look(build(b), b); const k = build({ ...c, condition: "kept" }); for (const f of k.floors) { hounds += f.pieces.filter(q => /hound/.test(q.label)).length; locks += f.openings.filter(o => o.locked).length; } }
  none(bad, "in use"); assert.ok(hounds > 6 && locks > 6, `${hounds} ${locks}`);
});
t("bc-18 (review 9) food gone bad on a shelf or a hook is drawn dull, never in a fresh loaf's or cheese's colour", () => {
  const bright = c => { const m = /^#(..)(..)(..)$/.exec(c ?? ""); if (!m) return false; const v = m.slice(1).map(x => parseInt(x, 16)); return Math.max(...v) - Math.min(...v) > 76; }, FOOD = /cheese|loaf|loaves|bread|meat|\bhams?\b|apple|pear/; let k = 0; const bad = [];
  const own = q => sheet({ ...q, label: "shelves of old boxes" }).fill.map(x => x.c);   /* the wood is the same whatever lies on it (and glazed crocks and the hooks' pegs keep their colour) */
  for (const [kind, label] of [["shelves", "shelves of salt meat, hard bread and cheese"], ["shelves", "racks of cooling loaves"], ["shelves", "a shelf of apples"], ["pegs", "hams hung from the beams"]]) { const q = { kind, label, w: 2.4, h: 0.5, color: "#6a4a2e" }; assert.ok(sheet(q).fill.some(x => bright(x.c) && !own(q).includes(x.c)), `${label}, fresh`); }
  each((p, b) => { for (const f of p.floors) for (const q of f.pieces) if (["shelves", "pegs"].includes(q.kind) && FOOD.test(q.label)) { k++; const w = own(q); for (const x of sheet(q, { dark: true, ...(p.keep ? { keep: true } : {}) }).fill) if (bright(x.c) && !w.includes(x.c) && !["#a87a3a", "#a8845a", "#8a5a32"].includes(x.c)) bad.push(`${tag(b)}: ${q.label} in ${x.c}`); } }, isDead);
  none(bad, "drawings"); assert.ok(k > 3, `${k} drawn`);
});
t("bc-19 (review 10) a ruined tower's pit has no hatch lying on its floor: the vault over it has fallen", () => {
  let k = 0; for (const size of SIZES) for (const means of MEANS) for (const seed of [1, 2]) for (const condition of ["crumbling", "fallen"]) { const p = build({ kind: "keep", size, means, condition, seed }); if (!p?.floors.some(f => f.rooms.some(r => r.purpose === "pit"))) continue; k++; assert.ok(!p.floors.some(f => f.pieces.some(q => q.kind === "trapdoor" && /pit/.test(q.label))), `${size} ${means} ${condition}`); }
  assert.ok(k > 0);
});

/* ---------- 0.15.0: small faults ---------- */
const hitR = (a, b, m = 0.001) => a.x < b.x + b.w - m && b.x < a.x + a.w - m && a.y < b.y + b.h - m && b.y < a.y + a.h - m, groundOf = p => p.floors.find(f => f.outside === "yard");
const cellsUnder = ps => new Set(ps.flatMap(r => Array.from({ length: r.w * r.h }, (_, i) => `${r.x + (i % r.w)},${r.y + Math.floor(i / r.w)}`)));
t("sf-1 a temple's nave is 6 wide with no pillar, or 10 with two rows a bay of 3 apart: aisle 2, pillar, middle 4, pillar, aisle 2; the middle way open from door to altar, pews that can be stepped between, two fifths of the floor clear", () => {
  const bad = [], sizes = {};
  for (const size of SIZES) for (const means of MEANS) for (const seed of [1, 2, 3, 4]) { const b = { kind: "temple", size, means, condition: "kept", seed }, p = build(b), g = p.floors[0], n = g.rooms.find(r => r.id === "nave"), T = `${tag(b)}: `;
    const posts = g.pieces.filter(q => q.kind === "pillar"), pews = g.pieces.filter(q => q.kind === "pew"), say = (ok, w) => { if (!ok) bad.push(T + w); };
    (sizes[`${size} ${means}`] ??= new Set()).add(`${n.w}x${n.h}`); say([6, 10].includes(n.w), `${n.w} wide`);
    if (n.w === 6) say(!posts.length, "pillars in a nave one roof spans");
    else { say([...new Set(posts.map(q => q.x - n.x))].sort((a, c) => a - c).join() === "2,7", `rows at ${posts.map(q => q.x - n.x)}`); const ys = [...new Set(posts.map(q => q.y))].sort((a, c) => a - c);
      say(ys.length * 2 === posts.length && ys.length >= 3 && ys.slice(1).every((y, i) => y - ys[i] === 4), `bays at ${ys}`); say(ys[0] - n.y <= 5 && n.y + n.h - ys.at(-1) - 1 <= 5, "an end bay left long"); say(posts.every(q => q.bears), "a pillar that bears nothing"); }
    say(g.pieces.some(q => q.kind === "font"), "no font: something in the nave keeps every later piece out");
    const mid = n.x + n.w / 2; say(!g.pieces.some(q => !q.on && !kindOf(q).flat && roomAt(g, ...[q.x + q.w / 2, q.y + q.h / 2]) === n && hitR(q, { x: mid - 1, y: n.y, w: 2, h: n.h }) && q.kind !== "rug" && q.kind !== "altar"), "the middle way shut");
    const free = (x, y) => !g.pieces.some(q => !q.on && !kindOf(q).flat && q.kind !== "rug" && hitR(q, { x, y, w: 1, h: 1 }, 0.1)); let clear = 0; for (let x = n.x; x < n.x + n.w; x++) for (let y = n.y; y < n.y + n.h; y++) clear += free(x, y); say(clear >= 0.4 * n.w * n.h, `${clear} of ${n.w * n.h} squares clear`);
    for (const x of [n.x + 1, n.x + n.w - 2]) { let run = 0; for (let y = n.y; y < n.y + n.h; y++) { run = pews.some(q => hitR(q, { x, y, w: 1, h: 1 }, 0.1)) ? run + 1 : 0; if (run > 3) { say(false, "four rows of pews with no way through"); break; } } } }
  none(bad, "naves"); assert.deepEqual([...sizes["small humble"], ...sizes["small comfortable"], ...sizes["large grand"]], ["6x13", "6x15", "10x15"]);
});
t("sf-2 every pillar is said once, counted by its rows, and asked for by the count; and a castle chapel's words are as they were", () => {
  const p = build({ kind: "temple", size: "large", means: "comfortable", condition: "kept", seed: 1 }), w = paintPrompt(p, p.floors[0]); assert.match(w, /a stone pillar holding up the roof, six of them in two rows of three /); assert.equal(w.match(/holding up the roof/g).length, 1);
  assert.match(countPrompt(p, p.floors[0]), /pillar \(stone pillar holding up the roof\)/); const q = build({ kind: "castle", size: "medium", means: "comfortable", condition: "kept", seed: 1 }); assert.ok(!q.floors.some(f => /holding up the roof/.test(paintPrompt(q, f)))); assert.ok(q.floors[0].pieces.some(q => q.kind === "pew"));
  assert.deepEqual([13, 15, 17].map(pillarSquares), [[2, 6, 10], [3, 7, 11], [2, 6, 10, 14]], "the bays, worked out by hand");
});
t("sf-3 a fire has its stack on every floor over it, and on the roof of its part where an upper floor looks down on that; each is drawn, counted, said and known to the look, once", () => {
  const bad = []; let k = 0;
  each((p, b) => { const g = p.floors.find(f => f.id === "ground"); if (p.castle) return;
    for (const f of p.floors.filter(f => f.outside === "below" && (f.elev ?? 0) > 0)) { const here = [...f.pieces.filter(q => q.kind === "chimney"), ...roofStacks(f)], T = `${tag(b)} ${f.id}`;
      for (const [i, q] of here.entries()) if (here.slice(i + 1).some(o => hitR(o, q))) bad.push(`${T}: ${q.label} shown twice`);
      if (p.site && !RUINS.includes(b.condition)) for (const c of g.pieces.filter(q => q.kind === "chimney")) if (!here.some(q => hitR(q, { x: c.x - 1, y: c.y - 1, w: c.w + 2, h: c.h + 2 }))) bad.push(`${T}: ${c.label} gone`);
      const n = roofStacks(f).length; if (!n) continue; k++; const said = paintPrompt(p, forPainter(f)), all = /Chimneys: exactly (\w+)/.exec(said); if (!all || all[1] !== ["none", "one", "two", "three", "four", "five", "six"][here.length]) bad.push(`${T}: ${all?.[1]} said of ${here.length}`);
      if (countZones(p, f).find(z => z.id === "outside").pieces.filter(q => q.kind === "chimney").length !== here.length) bad.push(`${T}: the count asks for another number`); if (bareSquares(p, f).some(s => here.some(q => hitR(q, { x: s[0] ?? s.x, y: s[1] ?? s.y, w: 1, h: 1 }, 0.1)))) bad.push(`${T}: a stack's square called bare`); } });
  none(bad, "stacks"); assert.ok(k >= 5, `${k} floors look down on a stack`);
});
t("sf-4 every watermill has its spillway, on the map and in its frame, a square of ground and a square of water beyond the race; slow ground on just the squares the picture shows, but under the plank; a windmill none; a place from before keeps its words", () => {
  const bad = [];
  for (const size of SIZES) for (const means of MEANS) for (const seed of [1, 2, 3]) for (const condition of ["kept", "crumbling"]) { const b = { kind: "mill", size, means, condition, power: "water", seed }, p = build(b), g = groundOf(p), R = p.race, S = R.spill, T = tag(b), wet = [...S.runs, ...S.legs];
    if (wet.some(q => q.x < 1 || q.y < 1 || q.x + q.w > p.cols - 1 || q.y + q.h > p.rows)) bad.push(`${T}: off the map`); if (wet.some(q => g.rooms.some(r => hitR(q, r)))) bad.push(`${T}: in a building`);
    if (!S.runs.every(q => (R.west ? R.x - q.x - 1 : q.x - R.x - R.w) === 1)) bad.push(`${T}: no strip`); const F = framesOf(p, g).find(F => F.bld === p.buildings[0].id); if (!wet.every(q => q.x >= F.x && q.x + q.w <= F.x + F.w)) bad.push(`${T}: outside the mill's frame`);
    const slow = [...cellsUnder(slowRects({ pieces: g.pieces.filter(q => q.kind === "spillway") }))].sort().join(" "); if (condition === "kept" && slow !== [...cellsUnder(wet)].sort().join(" ")) bad.push(`${T}: slow ground and water differ: ${slow}`); }
  none(bad, "spillways"); assert.ok(!build({ kind: "mill", size: "medium", means: "comfortable", condition: "kept", power: "wind", seed: 1 }).floors[0].pieces.some(q => q.kind === "spillway"));
  const old = JSON.parse(JSON.stringify(build({ kind: "mill", size: "medium", means: "comfortable", condition: "kept", power: "water", seed: 1 }))); delete old.race.spill; for (const f of old.floors) for (const r of f.roofs ?? []) delete r.stacks; assert.doesNotMatch(paintPrompt(old, old.floors.find(f => f.outside === "below")), /spillway|undefined|on the roof/);
});
t("sf-5 every path leads somewhere: none under a chimney or through a piece, a building or the water; the well and the privy reached; none along the map's edge", () => {
  const bad = []; let k = 0;
  each((p, b) => { const g = groundOf(p), P = p.yard?.paths ?? []; if (!g || !P.length || p.castle || p.keep) return; const T = tag(b); k++;
    for (const h of pathsLead(p)) bad.push(`${T}: ${h.said}`); for (const q of g.pieces.filter(q => q.kind === "chimney")) if (P.some(r => hitR(r, q, 0.05))) bad.push(`${T}: under ${q.label}`);
    for (const r of P.filter(r => r.spur)) { if ([...g.rooms, ...g.pieces.filter(q => !kindOf(q).walk), ...(p.race ? [p.race, ...(p.race.spill?.runs ?? [])] : [])].some(q => hitR(r, q, 0.05))) bad.push(`${T}: the ${r.spur}'s way runs through something`); if (r.x < 0 || r.y < 0 || r.x + r.w > p.cols || r.y + r.h > p.rows) bad.push(`${T}: the ${r.spur}'s way off the map`); if ((r.x < 1 || r.y < 1) && r.w > 9) bad.push(`${T}: the ${r.spur}'s way along the map's edge`); }
    if (DEAD.includes(b.condition)) { if (P.some(r => r.spur)) bad.push(`${T}: a fresh way to the well of a dead place`); } else for (const q of g.pieces.filter(q => ["yard-well", "yard-privy"].includes(q.id))) if (![...P, ...(p.yard?.patches ?? []).filter(r => r.worn) /* (0.21.0: or in the trodden farmyard) */].some(r => hitR(r, { x: q.x - 1, y: q.y - 1, w: q.w + 2, h: q.h + 2 }))) bad.push(`${T}: ${q.id} never reached`);
    /* (bug check) a building's own picture is told of the narrow way to a well or a privy only where that stands in it */
    const G = forPainter(g); for (const R of framesOf(p, G)) { const z = framed(p, G, R), m = paintPrompt(z.place, z.floor).match(/a narrow one to ([^;.]*)/)?.[1] ?? ""; for (const w of ["well", "privy"]) if (m.includes(w) && !z.floor.pieces.some(q => q.id === `yard-${w}`)) bad.push(`${T} ${R.bld}: told of a way to the ${w}, which isn't in its picture`); } });
  none(bad, "paths"); assert.ok(k > 60, `${k} yards`);
  /* by hand: a wall of chimney between, so the whole run moves out one square and never kinks */
  const clear = (x, y) => x >= 0 && y >= 0 && x < 9 && y < 9 && !(x === 1 && y === 4), way = wayOf({ from: [[1, 0]], clear, done: (x, y) => y === 8 }); assert.deepEqual([...new Set(way.slice(1).map(([x]) => x))].length, 1, "one straight run"); assert.equal(wayOf({ from: [[0, 0]], clear: () => false, done: () => false }), null); assert.deepEqual(runsOf(["3,2", "1,2", "2,2", "5,2"]), [{ x: 1, y: 2, w: 3, h: 1 }, { x: 5, y: 2, w: 1, h: 1 }]);
});

console.log(`${fails.length ? `places tests: ${n} passed, ${fails.length} failed` : `places tests: all ${n} passed`} (${cache.size} places, ${Math.round((Date.now() - t0) / 1000)} s)`);
process.exit(fails.length ? 1 : 0);
