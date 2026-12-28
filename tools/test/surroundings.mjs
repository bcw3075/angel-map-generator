/* Tests of the surroundings (0.12.0): the five facts, the tables, the classes and covers, the real-places checks (each seen to fail and to pass),
   the rules that wait, and the fight guard: node tools/test/surroundings.mjs    No packages. ONLY='<regex>' runs the tests whose names match. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { COUNTRIES, SETTLEMENTS, HOUSEHOLDS, GROWS, HOME, FITS, FAMILY, FARM_BUILDINGS, CLASSES, COVERS, fitsOf, noticesOf, prisonOf, householdOf, farmBuildingsOf, classOf, MATERIALS, WALLS, STONY_WALLS, materialsOf, glazingOf, litRoom, countryOfLand } from "../../scripts/surroundings.mjs";
import { placeFromBrief, shellFromBrief, normalBrief, BUILDINGS, HIDDEN, WORKS, ROOMS } from "../../scripts/brief.mjs";
import { paintPrompt, lightStrength } from "../../scripts/place.mjs";
import { bareSquares, lookPrompt } from "../../scripts/check.mjs";
import { framesOf, framed } from "../../scripts/frame.mjs";
import { wallsInAFight } from "../../scripts/fight.mjs";
import { COVERING, COVER_SHORT } from "../../scripts/roofsheet.mjs";
import { OUTBUILDINGS } from "../../scripts/site.mjs";
import { KINDS, kindOf } from "../../scripts/catalog.mjs";
import { sleepersOf } from "../../scripts/furnish.mjs";
import * as R from "../critic/real-places.mjs";
import { released, releasedHere, outlived, waitOf } from "../critic/waits.mjs";
import * as G from "../critic/fight-guard.mjs";

const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null, t0 = Date.now(); let n = 0; const fails = [];
const t = (name, f) => { if (ONLY && !ONLY.test(name)) return; try { f(); n++; } catch (e) { fails.push(name); console.log(`FAIL ${name}\n  ${String(e.message).split("\n").slice(0, 12).join("\n  ")}`); } };
const SIZES = ["small", "medium", "large"], MEANS = ["humble", "comfortable", "grand"], build = b => placeFromBrief({ size: "medium", means: "comfortable", seed: 1, ...b });
const said = hits => hits.map(h => h.said).join("\n");

t("sr-1 a brief that says nothing gets each fact's default, by kind; one it says is kept; a value nobody offers falls back; only a farm grows anything", () => {
  assert.deepEqual(Object.fromEntries(Object.keys(BUILDINGS).map(kind => [kind, normalBrief({ kind }).settlement])), { ...Object.fromEntries(Object.keys(BUILDINGS).map(k => [k, HOME[k]])) });
  const b = normalBrief({ kind: "farm", size: "large" }); assert.deepEqual([b.country, b.settlement, b.road, b.household, b.grows], ["farmland", "village", false, "large", "mixed"]);
  assert.deepEqual([normalBrief({ kind: "house", means: "grand" }).settlement, normalBrief({ kind: "house" }).household, normalBrief({ kind: "house" }).grows], ["smalltown", "small", undefined]);
  const c = normalBrief({ kind: "inn", country: "stony", settlement: "village", road: "on", household: "large" }); assert.deepEqual([c.country, c.settlement, c.road, c.household], ["stony", "village", true, "large"]);
  const d = normalBrief({ kind: "inn", country: "moon", settlement: "__proto__", road: "off", household: 3 }); assert.deepEqual([d.country, d.settlement, d.road, d.household], ["farmland", "smalltown", false, "small"]);
  assert.deepEqual(normalBrief(c), c, "a filled brief fills to itself");
});
t("sr-2 the facts move nothing that is built: a place is the same whatever its five facts say, but for the brief it carries and, since 0.14.0, what its walls and roofs are of and dry country's ground", () => {
  const bare = b => { const p = placeFromBrief(b); delete p.brief; if (["temple", "chapel", "crypt"].includes(b.kind)) { delete p.name; for (const f of p.floors) for (const l of f.lights) delete l.why; }   /* (0.22.0: the name says where it stands, a vault's lights who keeps them) */ if (p.yard?.ground === "dry") { assert.equal(b.country, "dry"); p.yard = { ground: "grass", paths: p.yard.paths, ...p.yard, ground: "grass" }; delete p.yard.groundWords; } for (const q of [p, ...(p.buildings ?? [])]) { delete q.materials; delete q.roofRecords; } for (const f of p.floors) for (const r of f.roofs ?? []) { delete r.cover; delete r.form; } return JSON.stringify(p); };
  for (const [i, kind] of Object.keys(BUILDINGS).entries()) { if (["house", "farm", "mill", "smithy", "shop", "tavern", "shrine", "burial"].includes(kind)) continue;   /* (0.22.0: a shrine and a burial ground answer to where they stand: hg-3, hg-4; 0.18.0: a home is planned from who lives there and where it stands: hm-1, hm-2; 0.19.0: a trade's home and a tavern too) */
    const b = { kind, size: SIZES[i % 3], means: MEANS[i % 3], seed: 3, upper: 1 }, k = i => Object.keys([COUNTRIES, SETTLEMENTS, HOUSEHOLDS, GROWS][i]);
    assert.equal(bare({ ...b, country: k(0)[(i % 4) + 1], settlement: k(1)[(i + 2) % 5], road: true, household: k(2)[i % 2], grows: k(3)[(i % 3) + 1] }), bare(b), kind); }
});
t("sr-3 every kind says where it is usual in every settlement, and stands by default where it is; an unusual cell says why", () => {
  const all = [...Object.keys(BUILDINGS), "palace"]; assert.deepEqual(Object.keys(FITS).sort(), all.sort());
  const table = R.fitsTable(Object.keys(BUILDINGS), Object.keys(BUILDINGS).flatMap(kind => SIZES.map(size => normalBrief({ kind, size }))));
  assert.deepEqual(table, [], said(table));
  assert.ok(R.fitsTable(["bathhouse"], []).some(h => /bathhouse has no row/.test(h.said)), "a new kind must say where it belongs");
  for (const kind of Object.keys(FITS)) for (const settlement of Object.keys(SETTLEMENTS)) for (const size of ["medium"]) { const f = fitsOf({ kind, size, settlement, road: false }); if (!f.usual) assert.ok(f.why.length > 20, `${kind} ${settlement}: no reason`); }
  assert.ok(R.fitsTable([], [{ ...normalBrief({ kind: "inn" }), settlement: "alone" }]).length === 1, "a default where it is unusual is found");
});
t("sr-4 the dialog's lines: an inn off a busy road, a staffed temple of any size in a village, a crypt under one, a farm in a city, which prison a castle gets and how to get cells; nothing where all is usual, and the pick is never changed", () => {
  const say = b => noticesOf(normalBrief(b)); const one = (b, re) => { const s = say(b); assert.equal(s.length, 1, `${JSON.stringify(b)}: ${s}`); assert.match(s[0], re); assert.doesNotMatch(s[0], /undefined|null/); };
  one({ kind: "inn", settlement: "village" }, /keeps a tavern/); one({ kind: "temple", settlement: "village" }, /shrine/); one({ kind: "temple", size: "small", settlement: "village" }, /a staffed temple belongs to a town/);
  one({ kind: "crypt", settlement: "village" }, /burial ground/); one({ kind: "farm", settlement: "city" }, /outside a city/); one({ kind: "castle", size: "medium" }, /just a strong room by the guard, as.*pick a large town or a city/); one({ kind: "castle", size: "small" }, /just a strong room/); one({ kind: "castle", size: "large", settlement: "smalltown" }, /strong room by the guard and a pit/);
  one({ kind: "castle", size: "large", settlement: "city" }, /a row of cells/); one({ kind: "castle", size: "medium", settlement: "largetown" }, /a row of cells/);
  for (const b of [{ kind: "inn", settlement: "village", road: true }, { kind: "inn" }, { kind: "crypt" }, { kind: "temple", size: "small" }]) assert.deepEqual(say(b), [], JSON.stringify(b));
  assert.deepEqual([prisonOf({ settlement: "city", size: "small" }), prisonOf({ settlement: "alone", size: "large" })], ["cells", "strong room and pit"]);
  const b = normalBrief({ kind: "inn", settlement: "village" }); noticesOf(b); assert.deepEqual([b.kind, b.settlement], ["inn", "village"]);
});
t("sr-5 who sleeps there grows with the household, size and means; a farm's buildings answer what it grows; a garrison's and a crypt's household is nobody's guess", () => {
  const need = b => householdOf(normalBrief(b))?.need ?? null;
  assert.deepEqual([need({ kind: "house" }), need({ kind: "house", household: "large" }), need({ kind: "house", means: "grand" }), need({ kind: "farm", size: "medium" }), need({ kind: "farm", size: "large" }), need({ kind: "mill", size: "small" }), need({ kind: "temple" })], [FAMILY.small[0], FAMILY.large[0], 7, 6, 12, 0, 1]);
  for (const kind of ["tower", "castle", "keep", "crypt"]) assert.equal(need({ kind }), null, kind);
  for (const kind of Object.keys(BUILDINGS)) { const v = SIZES.map(size => need({ kind, size, household: "small" })); if (v[0] !== null) assert.ok(v[0] <= v[1] && v[1] <= v[2], `${kind}: ${v}`); }
  for (const g of Object.keys(GROWS)) for (const s of SIZES) assert.ok(FARM_BUILDINGS[g][s].length && FARM_BUILDINGS[g][s].every(b => b.is), `${g} ${s}`);
  assert.deepEqual(farmBuildingsOf(normalBrief({ kind: "farm", size: "small", grows: "hay" })).map(b => b.is), ["hay barn", "stable"]); assert.equal(farmBuildingsOf(normalBrief({ kind: "inn" })), null);
});
t("sr-6 no table lacks a fact: a class on every building part, a cover and a span on every room, a job on every kind of piece; what is hung, a rug and a statue have none", () => {
  for (const [name, T] of Object.entries({ BUILDINGS, HIDDEN, WORKS, OUTBUILDINGS })) for (const [k, b] of Object.entries(T)) assert.ok(CLASSES.includes(b.cls), `${name}.${k}: class ${b.cls}`);
  for (const [k, r] of Object.entries(ROOMS)) { assert.ok(COVERS.includes(r.cover), `${k}: cover ${r.cover}`); assert.ok(r.span > 0, `${k}: span ${r.span}`); }
  for (const [k, p] of Object.entries(KINDS)) { assert.ok(["work", "rest", "store", "none"].includes(p.job), `${k}: job ${p.job}`); if (p.hung) assert.equal(p.job, "none", k); }
  for (const k of ["rug", "statue"]) assert.equal(kindOf({ kind: k }).job, "none", k); for (const k of ["hearth", "chimney", "brazier"]) assert.equal(kindOf({ kind: k }).job, "work", k);
  assert.deepEqual(Object.keys(KINDS).filter(k => KINDS[k].hay).sort(), ["bales", "hay", "haystack", "straw"]);
});
t("sr-7 every room of every built kind knows its class, cover and span (C54), in every state; the axis runs down a nave and a hall to what stands at its end; walls' own rooms and hot work are marked", () => {
  let rooms = 0; const seen = new Set();
  for (const [i, kind] of Object.keys(BUILDINGS).entries()) for (const [j, size] of SIZES.entries()) for (const condition of BUILDINGS[kind].crypt ? ["tended", "abandoned"] : ["kept", ["abandoned", "crumbling", "fallen"][(i + j) % 3]]) {
    const p = placeFromBrief({ kind, size, means: MEANS[(i + j) % 3], condition, seed: 2, upper: 1, cellar: true }); assert.deepEqual(R.factsKnown(p), [], `${kind} ${size} ${condition}`);
    for (const f of p.floors) for (const r of f.rooms) { rooms++; const c = classOf(p, f, r); seen.add(c); assert.ok(CLASSES.includes(c) && COVERS.includes(r.cover)); if (r.axis) assert.ok(r.axis.length === 2 && r.axis.flat().every(Number.isFinite), `${kind} ${r.label}`); } }
  assert.ok(rooms > 1000, `${rooms}`); assert.deepEqual([...seen].sort(), [...CLASSES].sort());
  const nave = build({ kind: "temple" }).floors[0].rooms.find(r => r.axis); assert.ok(nave); const altar = build({ kind: "temple" }).floors[0].pieces.find(q => q.kind === "altar"); assert.deepEqual(nave.axis[1], [nave.x + nave.w / 2, altar.y + altar.h / 2]);
  assert.ok(build({ kind: "keep" }).floors.some(f => f.rooms.some(r => r.inWall))); assert.ok(build({ kind: "smithy" }).floors[0].rooms.some(r => r.hotWork && r.purpose === "forge" || r.hotWork));
  const cellar = build({ kind: "house", cellar: true }).floors.find(f => f.elev < 0); assert.equal(cellar.cls, "under"); assert.ok(cellar.rooms.every(r => r.cover !== "roofed"));
  const lost = build({ kind: "house" }); delete lost.floors[0].rooms[0].cover; delete lost.cls; assert.ok(/class or cover/.test(said(R.factsKnown(lost))), "a room that lost them is found");
});
t("sr-8 a double bed counts two for who is housed and one for who is seated; a guest room's never", () => {
  const p = build({ kind: "house", means: "grand", upper: 1 }), beds = p.floors.flatMap(f => f.pieces).filter(q => q.kind === "bed"); assert.ok(beds.some(q => q.sleeps === 2));
  assert.ok(sleepersOf(p, { doubles: true }) > sleepersOf(p)); assert.equal(sleepersOf(p, { doubles: true }) - sleepersOf(p), beds.filter(q => q.sleeps === 2).length);
});

/* ---------- the rules that wait ---------- */
const LEDGER = JSON.parse(readFileSync(new URL("../ledger/rules.json", import.meta.url), "utf8"));
t("sr-9 no rule waits for a release that is out, and none waits for one nobody planned", () => {
  assert.deepEqual(outlived(LEDGER.rules.map(r => ({ ...r, waits: { ...r.waits, ...(r.facts ? { "its facts": r.facts } : {}) } })), releasedHere(LEDGER.releases)), []);
  for (const r of LEDGER.rules) for (const w of [...Object.values(r.waits ?? {}), ...(r.facts ? [r.facts] : [])]) assert.ok(LEDGER.releases[w], `${r.id} waits for ${w}`);
  const rel = { "RP-2": { title: "Materials and shutters" }, "RP-3": { title: "Small faults", version: "0.14.0" } };
  assert.deepEqual([...released(rel, "0.12.0", ["0.12.0 — The surroundings"])], []); assert.deepEqual([...released(rel, "0.12.0", ["0.13.0 — Materials and Shutters (started)"])], ["RP-2"], "its own record's title"); assert.deepEqual([...released(rel, "0.14.1", [])], ["RP-3"], "its version");
  assert.deepEqual(outlived([{ id: "R-x", waits: { holy: "RP-3", trade: "RP-2" } }], new Set(["RP-3"])), [{ rule: "R-x", key: "holy", for: "RP-3" }]);
  assert.deepEqual([waitOf({ waits: { castle: "RP-4", trade: "RP-6" } }, ["castle", "trade"]).for, waitOf({ waits: { trade: "RP-6" } }, [null, "trade"]).for, waitOf({ waits: { trade: "RP-6" } }, ["holy"])], ["RP-4", "RP-6", null]);
});

/* ---------- the checks, on made-up places ---------- */
const room = (x, y, w, h, o = {}) => ({ id: `r${x}-${y}`, label: `the room at ${x},${y}`, purpose: "store", x, y, w, h, cover: "roofed", span: 6, bld: "b", ...o });
const door = (a, b, o = {}) => ({ kind: "door", a, b, bld: "b", ...o }), post = (x, y, s = 0.2) => ({ id: `post-${x}-${y}`, kind: "post", bears: true, x: x - s / 2, y: y - s / 2, w: s, h: s, bld: "b" });
const wallsOf = r => [[[r.x, r.y], [r.x + r.w, r.y]], [[r.x, r.y + r.h], [r.x + r.w, r.y + r.h]], [[r.x, r.y], [r.x, r.y + r.h]], [[r.x + r.w, r.y], [r.x + r.w, r.y + r.h]]].map(([a, b]) => ({ a, b, kind: "inner", bld: "b" }));
const fake = (cls, rooms, o = {}) => ({ cols: 40, rows: 40, brief: { kind: "x" }, lived: true, cls: null, buildings: [{ id: "b", cls, box: { x: 0, y: 0, w: 40, h: 40 }, ...o.b }], yard: { paths: o.paths ?? [] },
  floors: [{ id: "ground", elev: 0, outside: "yard", rooms, walls: rooms.flatMap(wallsOf), openings: o.openings ?? [], pieces: o.pieces ?? [] }, ...(o.floors ?? [])], ...o.p });

t("sr-10 C41: a room wider than its span fails; two rows a bay apart mend it, a short row or a gap in it doesn't; a post on the axis, between facing doors or on nothing is told; a vault may be 8", () => {
  const S = (r, pieces = [], o = {}) => R.spans(fake("great", [r], { pieces, ...o })), row = (x, ys) => ys.map(y => post(x, y));
  assert.deepEqual(S(room(2, 2, 6, 12)), []); assert.match(said(S(room(2, 2, 9, 12))), /spans 9 clear \(at most 6\)/); assert.equal(S(room(2, 2, 8, 12, { cover: "vaulted" })).length, 0); assert.equal(S(room(2, 2, 8, 12, { span: 8 })).length, 0);
  const wide = room(2, 2, 10, 12), rows = [...row(4, [5, 8, 11]), ...row(10, [5, 8, 11])]; assert.deepEqual(S(wide, rows), []);
  assert.match(said(S(wide, rows.filter(q => q.id !== "post-10-8"))), /spans 7\.9/); assert.match(said(S(wide, [...row(4, [5, 8]), ...row(10, [5, 8, 11])])), /spans 7\.9/);
  assert.deepEqual(S(room(2, 2, 8, 8), row(6, [5, 8])), [], "a square room's middle line of two"); assert.match(said(S(room(2, 2, 8, 12), row(6, [5, 8]))), /spans 8/, "but not a long one's");
  assert.match(said(S({ ...wide, axis: [[4, 14], [4, 3]] }, rows)), /middle line/); assert.match(said(S(wide, rows, { openings: [door([3, 2], [5, 2]), door([3, 14], [5, 14])] })), /facing doors/);
  const up = { id: "upper", elev: 10, rooms: [wide], walls: wallsOf(wide), openings: [], pieces: rows }; assert.match(said(S(wide, [], { floors: [up] })), /nothing under it on ground/); assert.doesNotMatch(said(S(wide, rows, { floors: [up] })), /nothing under/);
  const nil = rows.map(q => ({ ...q, x: q.x + q.w / 2, y: q.y + q.h / 2, w: 0, h: 0 })); assert.doesNotMatch(said(S(wide, nil, { floors: [{ ...up, pieces: nil }] })), /nothing under/, "a post that takes no square"); assert.match(said(S(wide, rows.map(q => ({ ...q, x: q.x + q.w })), { floors: [up] })), /nothing under/, "a pillar beside the one above");
  assert.deepEqual(S(room(2, 2, 12, 12, { cover: "open" })), []); assert.deepEqual(S(room(2, 2, 12, 12, { inWall: true })), []);
});
t("sr-11 C42: two rooms deep under one roof fails; a wing at right angles, aisles, a great house's outer hallway and a tower's spine wall pass; a dwelling's posts don't excuse it; two blocks sharing a wall are one", () => {
  const D = (cls, rooms, o) => R.oneSpanDeep(fake(cls, rooms, o)); assert.equal(R.largestSquare(["0,0", "1,0", "0,1", "1,1", "2,0"]), 2);
  assert.match(said(D("dwelling", [room(2, 2, 12, 5), room(2, 7, 12, 5)])), /10 by 10/); assert.deepEqual(D("dwelling", [room(2, 2, 12, 5), room(2, 7, 5, 8)]), [], "an L"); assert.deepEqual(D("dwelling", [room(2, 2, 20, 6)]), []);
  const aisled = room(2, 2, 10, 14), rows = [4, 10].flatMap(x => [5, 8, 11, 14].map(y => post(x, y))); assert.deepEqual(D("farmwork", [aisled], { pieces: rows }), []); assert.equal(D("dwelling", [aisled], { pieces: rows }).length, 1); assert.equal(D("farmwork", [aisled]).length, 1);
  assert.deepEqual(D("great", [room(2, 2, 16, 6), room(2, 8, 16, 2)]), [], "a hallway along the outside"); assert.equal(D("trade", [room(2, 2, 16, 6), room(2, 8, 16, 2)]).length, 1); assert.equal(D("great", [room(2, 2, 16, 5), room(2, 7, 16, 2), room(2, 9, 16, 5)]).length, 1, "one between two rows is a block");
  assert.deepEqual(D("strong", [room(2, 2, 5, 12), room(7, 2, 5, 12)]), [], "a spine wall"); const g = D("great", [room(2, 2, 5, 12), room(7, 2, 5, 12)]); assert.ok(g.length === 1 && !g[0].missing && /ranges side by side/.test(g[0].said), "two ranges of a great house under one roof");
  const rec = { box: {}, form: "gable", cover: "tile", stacks: [] }; assert.deepEqual(D("great", [room(2, 2, 5, 12), room(7, 2, 5, 12)], { b: { roofRecords: [rec, rec] } }), [], "each its own roof");
  assert.match(said(D("great", [room(2, 2, 26, 8, { span: 8 }), room(2, 10, 26, 8)])), /is 8 by 8 under one roof .*at most 6/); const own = D("great", [room(2, 2, 26, 8, { span: 8 }), room(2, 10, 26, 8)]); assert.ok(own.length === 1 && !own[0].missing, "a range 8 deep of ordinary rooms, whatever the hall in the other range may be");
  const two = fake("dwelling", [room(2, 2, 12, 5), room(2, 7, 12, 5, { bld: "c" })]); two.buildings.push({ id: "c", cls: "farmwork" }); assert.match(said(R.oneSpanDeep(two)), /b and c/); two.floors[0].rooms[1].y = 9; assert.deepEqual(R.oneSpanDeep(two), [], "standing apart");
});
t("sr-12 C43: a room with two doors and nothing to do in it is a hallway in a home or a trade, whatever it is called; a chest, a small stair room or a great house excuses it, a hung lantern doesn't", () => {
  const H = (cls, pieces = [], r = room(2, 2, 10, 2)) => R.noHallway(fake(cls, [r], { pieces, openings: [door([3, 2], [4, 2]), door([8, 4], [9, 4])] })), at = (kind, w = 1) => ({ id: kind, kind, x: 5, y: 2.2, w, h: 1, bld: "b" });
  assert.equal(H("dwelling").length, 1); assert.equal(H("trade", [at("pegs"), at("rug")]).length, 1); assert.deepEqual(H("dwelling", [at("chest")]), []); assert.deepEqual(H("great"), []);
  assert.equal(H("dwelling", [at("stairs", 3)]).length, 1, "a landing 10 long"); assert.deepEqual(R.noHallway(fake("dwelling", [room(2, 2, 3, 3)], { pieces: [{ ...at("stairs", 3), x: 2 }], openings: [door([3, 2], [4, 2]), door([3, 5], [4, 5])] })), []);
});
t("sr-13 C44: a fire with no stack over it on the next floor fails, one whose stack stands on the wall beside it passes; its roof waits for the roof records and is read once they are there", () => {
  const r = room(2, 2, 6, 6), fire = { id: "fire", kind: "hearth", label: "a hearth", x: 7.2, y: 4, w: 0.8, h: 2, bld: "b" }, stack = { id: "stack", kind: "chimney", x: 8.06, y: 4.2, w: 0.9, h: 1.6, bld: "b" }, F = (g, u, b) => R.fireShows(fake("dwelling", [r], { b, pieces: g, floors: [{ id: "upper", elev: 10, rooms: [r], walls: [], openings: [], pieces: u }] }));
  assert.match(said(F([fire, stack], []).filter(h => !h.missing)), /no stack over it on upper/); assert.deepEqual(F([fire, stack], [stack]).map(h => !!h.missing), [true]);
  assert.deepEqual(F([fire, stack], [stack], { roofRecords: [{ box: r, form: "gable", stacks: [stack] }] }), []); assert.match(said(F([fire, stack], [stack], { roofRecords: [{ box: r, form: "gable", stacks: [] }] })), /on its roof/);
});
t("sr-14 C45 to C47: a strong part that doesn't say its walls' thickness is counted as a missing fact; once it does, a room within that of the outside fails; a window or a part that says nothing, or not what the table gives, fails", () => {
  const solid = [[2, 2, 10, 1], [2, 11, 10, 1], [2, 3, 1, 8], [11, 3, 1, 8]].map(([x, y, w, h]) => room(x, y, w, h, { solid: true, cover: "solid" })), W = (wall, P) => R.solidWalls(fake("strong", [room(3, 3, 8, 8), ...solid], { b: { wall } }), P);
  assert.ok(W(undefined)[0].missing); assert.deepEqual(W(1), []); assert.match(said(W(2)), /within its outer wall's 2/); assert.deepEqual(R.solidWalls({ ...fake("strong", [room(3, 3, 8, 8)]), keep: {} }, { standing: [{ place: "keep", bld: "b" }] }), []);
  const p = fake("dwelling", [room(2, 2, 6, 6)], { openings: [{ kind: "window", a: [3, 2], b: [4, 2], bld: "b" }] }); p.brief = { country: "wet", means: "humble" };
  assert.match(said(R.glazed(p)), /don't say what is in them/); assert.match(said(R.roofed(p)), /has no roof record/); const w = p.floors[0].openings[0], rec = { box: { x: 2, y: 2, w: 6, h: 6 }, form: "gable", cover: "reed", stacks: [] };
  w.glazing = "glass"; p.buildings[0].roofRecords = [{ ...rec, cover: "shingles" }]; assert.match(said(R.glazed(p)), /are "glass" where the table gives "shutters"/); assert.match(said(R.roofed(p)), /shingles where the table gives reed/);
  w.glazing = "shutters"; p.buildings[0].roofRecords = [rec]; assert.deepEqual([...R.glazed(p), ...R.roofed(p)], []); p.floors[0].rooms[0].hotWork = true; assert.match(said(R.roofed(p)), /reed where the table gives shingles/, "a fire that works all day, under thatch");
});
t("sr-24 materials: every country and means says walls and a roof the painter has words for and the photograph draws; strong and holy keep stone; no thatch over a working fire; every class says what is in its windows", () => {
  assert.deepEqual(Object.keys(MATERIALS), Object.keys(COUNTRIES));
  for (const country of Object.keys(COUNTRIES)) for (const means of MEANS) { const [w, r] = MATERIALS[country][means]; assert.ok(WALLS[w] && COVERING[r] && COVER_SHORT[r], `${country} ${means}`);
    for (const cls of CLASSES) { const m = materialsOf({ country, means }, { cls }); if (cls === "strong" || cls === "holy") { assert.ok(STONY_WALLS.includes(m.walls)); assert.equal(m.roof, MATERIALS[country].grand[1]); } else assert.deepEqual([m.walls, m.roof], [w, r]); }
    assert.ok(!["thatch", "reed"].includes(materialsOf({ country, means }, { cls: "trade", hotWork: true }).roof)); }
  for (const cls of CLASSES.filter(c => c !== "under")) for (const means of MEANS) assert.ok(["shutters", "small", "glass"].includes(glazingOf(cls, means)), `${cls} ${means}`); assert.equal(glazingOf("under", "grand"), null);
  assert.equal(glazingOf("great", "humble", { best: true }), "small"); assert.equal(glazingOf("great", "humble", {}), "shutters"); assert.equal(glazingOf("farmwork", "grand"), "shutters");
  const inn = build({ kind: "inn", means: "humble", size: "medium" }), of = id => inn.floors.find(f => f.id === "ground").openings.filter(o => o.kind === "window" && litRoom(inn.floors.find(f => f.id === "ground"), o)?.id === id).map(o => o.glazing), best = inn.floors[0].rooms.find(r => r.best);
  assert.ok(of(best.id).length && of(best.id).every(g => g === "small"), "an inn's common room has panes"); assert.ok(inn.floors.flatMap(f => f.openings).some(o => o.glazing === "shutters"), "its other rooms shutters");
});
t("sr-25 the country is read from the land: what most of it is, the woods counted together, water aside; dry country never", () => {
  const land = (...n) => ({ cols: 10, rows: 10, grids: { terrain: n.flatMap(([c, k]) => Array(k).fill(c)) } });
  assert.equal(countryOfLand(land([0, 40], [2, 30], [3, 30])), "forest"); assert.equal(countryOfLand(land([5, 90], [4, 10])), "wet"); assert.equal(countryOfLand(land([1, 60], [6, 40])), "farmland");
  for (const c of [6, 7, 8, 9]) assert.equal(countryOfLand(land([c, 100])), "stony"); assert.equal(countryOfLand({ ...land([7, 100]), terrainCodes: { woods: 7 } }), "forest", "the read's own codes win"); assert.equal(countryOfLand(null), "farmland");
});
t("sr-26 roof records: one a range on every part above ground, a workshop's lean-to its own; an earth roof is flat; the roofs a floor shows say the same cover; a stack stands on its roof", () => {
  const s = build({ kind: "smithy", size: "medium", upper: 1, seed: 10 }); assert.deepEqual(s.roofRecords.map(r => r.form), ["gable", "gable", "leanto"], "the workshop, the home and the lean-to store"); assert.ok(s.roofRecords.every(r => r.cover === "shingles"), "farmland's thatch is kept off a forge"); assert.equal(s.roofRecords.flatMap(r => r.stacks).length, 2);
  for (const means of MEANS) { const f = build({ kind: "farm", size: "medium", means, country: "dry", upper: 1 }); for (const b of f.buildings) assert.ok((b.ranges ? b.roofRecords.length === b.ranges.length : b.roofRecords.length === 1) && b.roofRecords.every(r => r.form === "flat" && r.cover === "earth"), b.id); assert.ok(f.floors.flatMap(q => q.roofs ?? []).every(r => r.cover === "earth" && r.form === "flat")); }
  const k = build({ kind: "keep", size: "small", means: "humble" }); assert.ok(k.buildings.every(b => b.roofRecords?.length)); assert.ok(k.buildings.filter(b => b.id !== "tower" && b.id !== "gate").every(b => b.roofRecords.every(r => r.cover === "thatch")), "a keep's keep their own builder's covers");
  assert.equal(build({ kind: "tower" }).roofRecords[0].form, "open");
});
t("sr-27 a room with a working fire has shutters whatever the means; a splayed recess is no window seat; upper floors never speak of stonework at the foot of the walls; dry country has its own ground, in the words too", () => {
  for (const means of MEANS) { assert.equal(glazingOf("trade", means, { hotWork: true }), "shutters"); assert.equal(glazingOf("strong", means, { purpose: "embrasure", zone: "wall", label: "the splayed recess of a small window off the kitchen" }), "small"); }
  assert.equal(glazingOf("strong", "grand", { purpose: "embrasure", zone: "wall", label: "the window seat off the hall" }), "glass");
  const p = build({ kind: "house", means: "comfortable", upper: 1 }), W = p.floors.map(f => paintPrompt(p, f)); assert.match(W[0], /low stonework/); assert.match(W[0], /let no footing, ledge or skirting stick out/); assert.doesNotMatch(W[0], /add no stone footing/); assert.doesNotMatch(W[1], /stonework/); assert.match(W[1], /add no stone footing/);
  const d = build({ kind: "house", country: "dry", means: "humble" }), w = paintPrompt(d, d.floors[0]); assert.equal(d.yard.ground, "dry"); assert.match(w, /sun-baked earth/); assert.match(w, /ground is bare ground/); assert.doesNotMatch(w, /Outside: grass/);
});
t("sr-28 years with nobody there show on roofs and windows, in words; a watermill's race is said from its upper floors, and stands in a frame where the frame shows it", () => {
  const a = build({ kind: "farm", size: "medium", upper: 1, condition: "abandoned" }), k = build({ kind: "farm", size: "medium", upper: 1 }), up = q => paintPrompt(q, q.floors.find(f => f.id === "upper")); assert.match(up(a), /thatched with straw, grey and sagging/); assert.match(up(build({ kind: "farm", size: "medium", upper: 1, condition: "abandoned", means: "humble" })), /hanging crooked and a few gone/); /* (0.21.0: only a poor house has shutters now the barn has no loft) */ assert.doesNotMatch(up(k), /sagging|crooked/);
  const m = build({ kind: "mill", power: "water", size: "medium", upper: 1 }), f = m.floors.find(q => q.outside === "below"); assert.match(up(m), /stone-edged millrace/); assert.ok(!/millrace/.test(up(k)));
  /* the painting's check never takes the race for something added */
  assert.ok(m.race.wheel); assert.ok(!bareSquares(m, f).some(q => q.x + 1 > m.race.x && q.x < m.race.x + m.race.w)); assert.match(lookPrompt(m, f), /stone-edged millrace/); assert.doesNotMatch(up(build({ kind: "keep", size: "small", condition: "abandoned" })), /hanging crooked|panes broken/);
  /* the window over the wheel is shuttered whatever the means: the words, the picture and the fight read all go by its glazing */
  let shut = 0; for (const means of ["humble", "comfortable", "grand"]) { const q = build({ kind: "mill", power: "water", size: "medium", upper: 1, means }); for (const g of q.floors) for (const o of g.openings) if (/shutters closed/.test(o.label ?? "")) { shut++; assert.equal(o.glazing, "shutters"); assert.match(up(q), /has its shutters closed/); } } assert.ok(shut);
  /* one stored before 0.14.0, with none of its facts, is said as it was photographed */
  const old = q => { const c = JSON.parse(JSON.stringify(q)); for (const h of [c, ...(c.buildings ?? [])]) { delete h.materials; delete h.roofRecords; } if (c.race) delete c.race.wheel; for (const g of c.floors) { for (const o of g.openings) delete o.glazing; for (const r of g.roofs ?? []) delete r.cover; } return c; };
  assert.doesNotMatch(up(old(a)), /grey and sagging|hanging crooked|panes broken|dirty/); assert.doesNotMatch(up(old(m)), /millrace|shutters/);
  for (const R of framesOf(m, f)) { const v = framed(m, f, R), r = v.place.race; assert.equal(/stone-edged millrace/.test(paintPrompt(v.place, v.floor)), !!r); if (r) assert.ok(r.x >= 0 && r.x + r.w <= R.w + 0.01 && r.h <= R.h + 0.01); }
});
t("sr-29 overlapping lights in one room are weaker, one alone keeps its strength; the fight read counts each window once, a thick wall's too, and none in a ruin", () => {
  const F = lights => ({ rooms: [room(2, 2, 12, 12)], walls: [], openings: [], pieces: [], lights: lights.map(([x, y]) => ({ x, y, bright: 10, dim: 20, kind: "candle" })) }), one = lightStrength(F([[8, 8]]))[0]; assert.ok(lightStrength(F([[8, 8], [8.5, 8]])).every(v => v < one)); assert.equal(lightStrength(F([[3, 3], [13, 13]]))[0], one);
  const k = build({ kind: "keep", size: "medium", means: "grand" }); for (const f of k.floors) { const n = f.openings.filter(o => o.kind === "window" && !o.slit && !o.inner).length; assert.equal((wallsInAFight(f).windows ?? []).reduce((s, w) => s + w.count, 0), n, f.id); }
  const r = build({ kind: "house", condition: "crumbling" }); assert.equal(wallsInAFight(r.floors[0]).windows, undefined);
});
t("sr-15 C49 to C51: a household short of beds is told, a full one not; a farm's buildings are the table's once they say what they are; a race without a spillway fails", () => {
  const p = build({ kind: "house", upper: 1 }); assert.ok(R.bedsForAll(p).every(h => h.missing), "only who chose its floors is unsaid"); for (const f of p.floors) f.pieces = f.pieces.filter(q => q.kind !== "bed"); assert.match(said(R.bedsForAll(p)), /beds for 0 of a household of 5/);
  const farm = build({ kind: "farm", size: "small", grows: "stock" }); assert.deepEqual(R.farmSet(farm), [], "0.21.0: built from the table"); for (const b of farm.buildings) if (b.cls === "farmwork") delete b.is; assert.ok(R.farmSet(farm)[0].missing); for (const b of farm.buildings) if (b.cls === "farmwork") b.is = "threshing barn"; assert.match(said(R.farmSet(farm)), /the table's cow house/); farm.buildings = [...farm.buildings.filter(b => b.cls !== "farmwork"), { id: "cow", cls: "farmwork", is: "cow house" }]; assert.deepEqual(R.farmSet(farm), []);
  const mill = build({ kind: "mill", power: "water" }); assert.deepEqual(R.spillway(mill), []);
  const but = f => { const m = JSON.parse(JSON.stringify(mill)); m.floors[0].pieces = m.floors[0].pieces.filter(q => !f(q)); return R.spillway(m); };   /* 0.15.0: every watermill has one; each part taken away is told */
  assert.equal(but(q => q.kind === "spillway").length, 1, "none at all"); for (const id of ["yard-spillway-mouth", "yard-spillway-back", "yard-spillway-2", "yard-spill-gate"]) assert.equal(but(q => q.id === id).length, 1, id); assert.deepEqual(R.spillway(build({ kind: "mill", power: "wind" })), []);
});
t("sr-16 C52: a path that stops in the grass is told; one that ends at a door, the well, another path or the map's edge isn't, nor the paving's own side before a door", () => {
  const P = (paths, o = {}) => R.pathsLead(fake("dwelling", [room(10, 10, 6, 6)], { paths, openings: [door([12, 16], [13, 16])], ...o })), run = (x, y, w, h) => ({ x, y, w, h });
  assert.deepEqual(P([run(12, 16, 1, 24)]), [], "door to edge"); assert.match(said(P([run(12, 16, 1, 10)])), /open ground at 12,25/); assert.deepEqual(P([run(12, 16, 1, 10)], { pieces: [{ id: "yard-well", kind: "well", x: 12, y: 26.2, w: 1.5, h: 1.5 }] }), []);
  assert.deepEqual(P([run(12, 16, 1, 10)], { pieces: [{ id: "yard-garden-1", kind: "garden", x: 11, y: 26.5, w: 3, h: 2 }] }), [], "0.20.0: a kitchen garden is somewhere to go");
  assert.deepEqual(P([run(12, 16, 1, 24), run(13, 30, 27, 1)]), [], "a branch to the east edge"); assert.equal(P([run(12, 16, 1, 24), run(13, 30, 8, 1)]).length, 1); assert.deepEqual(P([run(10, 16, 5, 2), run(12, 18, 1, 22)]), [], "a forecourt"); assert.equal(P([run(12, 16, 2, 24), run(14, 30, 8, 2)]).length, 1, "two wide");
});
t("sr-17 C53: hay within 4 squares of hot work is told through walls, and a hayloft by its room; a great house's kitchen may not open onto a chamber or a parlour", () => {
  const F = (x, o = {}) => R.fireFromHay(fake("trade", [room(2, 2, 6, 6, { hotWork: true }), room(9, 2, 12, 6)], { pieces: o.up ? [] : [{ id: "hay", kind: "hay", x, y: 3, w: 1, h: 1, bld: "b" }], floors: o.up ? [{ id: "upper", elev: 10, rooms: [room(9, 2, 12, 6)], walls: [], openings: [], pieces: [{ id: "hay", kind: "hay", x, y: 3, w: 1, h: 1, bld: "b" }] }] : [] }));
  assert.match(said(F(10)), /lies 2 from/); assert.deepEqual(F(12), []); assert.match(said(F(18, { up: true })), /lies 1 from/);
  const K = (cls, purpose) => R.kitchenApart(fake(cls, [room(2, 2, 6, 6, { purpose: "kitchen" }), room(8, 2, 6, 6, { purpose })], { openings: [door([8, 4], [8, 5])] }), ROOMS); assert.equal(K("great", "parlour").length, 1); assert.deepEqual(K("great", "store"), []); assert.deepEqual(K("dwelling", "parlour"), []);
  const G1 = R.fireFromHay({ ...fake("trade", [room(2, 2, 6, 6, { hotWork: true })], { pieces: [{ id: "hay", kind: "hay", x: 9, y: 3, w: 1, h: 1, bld: "b" }] }), cls: "great" }); assert.deepEqual(G1[0].keys.filter(Boolean), ["great", "trade"], "a great house's fires wait with the great house");
});

/* ---------- the fight guard ---------- */
t("sr-18 a line is stopped by a wall and by the corner two walls make on both its sides, not by a wall's end alone, a window or a gap; a tall piece stops it, touching its edge doesn't", () => {
  const w = (a, b) => ({ a, b }), f = (walls, openings = []) => G.barriers({ walls, openings }, o => ["gap", "window"].includes(o.kind)), V = f([w([5, 0], [5, 10])]);
  assert.ok(G.crossesWall([4.5, 3.5], [5.5, 3.5], V)); assert.ok(!G.crossesWall([4.5, 3.5], [4.5, 8.5], V)); assert.ok(!G.crossesWall([4.5, 3.5], [5.5, 3.5], f([w([5, 0], [5, 10])], [{ kind: "gap", a: [5, 3], b: [5, 4] }]))); assert.ok(G.crossesWall([4.5, 3.5], [5.5, 3.5], f([w([5, 0], [5, 10])], [{ kind: "door", a: [5, 3], b: [5, 4] }])));
  assert.ok(!G.crossesWall([4.5, 4.5], [5.5, 5.5], f([w([5, 0], [5, 5])])), "past a wall's end"); assert.ok(!G.crossesWall([4.5, 4.5], [5.5, 5.5], f([w([5, 0], [5, 5]), w([5, 5], [9, 5])])), "both arms on one side"); assert.ok(G.crossesWall([4.5, 5.5], [5.5, 4.5], f([w([5, 0], [5, 5]), w([5, 5], [9, 5])])), "into the corner they make");
  assert.ok(G.crossesWall([4.5, 4.5], [5.5, 5.5], f([w([5, 0], [5, 5]), w([5, 5], [5, 9])])), "where one wall is written in two runs"); const s = { x: 4, y: 4, w: 2, h: 2 }; assert.ok(G.throughShape([1, 5], [9, 5], s)); assert.ok(!G.throughShape([1, 4], [9, 4], s)); assert.ok(!G.throughShape([1, 1], [9, 1], s)); assert.ok(G.throughShape([1, 5], [9, 5], { ...s, round: true })); assert.ok(!G.throughShape([3.5, 4.5], [4.5, 3.5], { ...s, round: true }));
});
t("sr-19 a box is seen whole from its middle until a tall stack stands in it; a square under a table is not clear; a castle's ward is a room of its own", () => {
  const R0 = [{ ...room(2, 2, 8, 8), bld: undefined }], see = pieces => { const p = fake("dwelling", R0, { pieces }), L = G.levelOf(p, p.floors[0]); return [L.spaces[0].clear.length, G.seesAll(L, L.spaces[0], G.barriers(p.floors[0], () => false))]; };
  assert.deepEqual(see([]), [64, true]); const [n1, s1] = see([{ id: "h", kind: "haystack", x: 5, y: 5, w: 2, h: 2 }]); assert.deepEqual([n1, s1], [60, false]); const [n2, s2] = see([{ id: "t", kind: "table", x: 5, y: 5, w: 2, h: 1 }]); assert.deepEqual([n2, s2], [62, true]);
  assert.deepEqual(see([{ id: "s", kind: "shelves", x: 4, y: 2.1, w: 2, h: 0.5, face: "s" }])[1], true, "a square under a thin shelf is seen into, not past");
  const c = build({ kind: "castle" }), L = G.levelOf(c, c.floors[0]); assert.ok(L.spaces.filter(s => s.ward && s.cells.length > 100).length === 1); const up = c.floors.find(f => f.outside === "below"); assert.ok(!G.levelOf(c, up).spaces.some(s => s.ward));
});
t("sr-20 a number that worsens is told, whichever way is worse for it, unless the change record owns to it by name; one that gets better, or that neither side has, isn't", () => {
  const was = { "inn/small": { clear: 27, loop: 0.5, big: 4, wideDoors: 0.1, oneWay: 0.4, seeAll: null, longLine: 15, foothold: 1 } }, now = d => ({ "inn/small": { ...was["inn/small"], ...d } }), names = d => G.worse(was, now(d)).map(w => w.name);
  assert.deepEqual(names({}), []); assert.deepEqual(names({ clear: 26, loop: 0.4, big: 3, wideDoors: 0, oneWay: 0.5, longLine: 16, foothold: 0.9 }), ["clear", "loop", "big", "wideDoors", "oneWay", "longLine", "foothold"]); assert.deepEqual(names({ clear: 30, oneWay: 0.1, longLine: 9, seeAll: 0.5 }), []); assert.deepEqual(names({ clear: null }), ["clear"]);
  assert.deepEqual(G.owned("- fight-guard: oneWay, clear: the hall lost a door\n<!-- - fight-guard: loop -->\nfight-guard: big"), ["clear", "oneWay"]);
  const m = G.measure({ kind: "house", size: "small", means: "humble", seed: 1, condition: "kept", upper: 1 }); assert.equal(m.levels, 2); assert.ok(m.ins >= 1 && m.rooms.length > 3 && m.line > 4 && m.doors > 4);
});
console.log(`surroundings tests: ${n} passed, ${fails.length} failed in ${Math.round((Date.now() - t0) / 1000)} s`); if (fails.length) { console.log(fails.join("\n")); process.exitCode = 1; }
