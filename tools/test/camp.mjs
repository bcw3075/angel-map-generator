/* The tests of a camp in the open (0.21.1; scripts/camp.mjs, scripts/campdraw.mjs): laid out over many layout numbers, judged on where things lie.
   Run from the repo's root: node tools/test/camp.mjs. No packages. */
import assert from "node:assert/strict";
import { placeFromBrief, briefProblems, normalBrief, footprintOf, BUILDINGS } from "../../scripts/brief.mjs";
import { paintPrompt, problems } from "../../scripts/place.mjs";
import { OPEN, CAMPS, campRead, freeLine, closedSquares } from "../../scripts/camp.mjs";
import { CAMP_DRAWN, campDrawn, bankAt } from "../../scripts/campdraw.mjs";
import { POST_STATES } from "../../scripts/roadpost.mjs";
import { landProblems } from "../../scripts/yard.mjs";
import { KINDS } from "../../scripts/catalog.mjs";
import { paintCount, framesOf } from "../../scripts/frame.mjs";
import { fightOf, slowSquares, furnitureWalls, slowRegion, steepRegion } from "../../scripts/fight.mjs";
import { fightRead, fightWords } from "../../scripts/fightread.mjs";
import { bareSquares } from "../../scripts/check.mjs";
import { describeSystem, readAnswer } from "../../scripts/describe.mjs";

let passed = 0; const test = (name, fn) => { fn(); passed++; console.log(`ok  ${name}`); };
const B = { kind: "camp", size: "medium", means: "humble", condition: "kept", fire: "cold", back: "bank", watch: "watched", woods: true };
const land = (cols, rows, more = {}) => ({ schema: 1, cols, rows, sqFt: 5, world: { x: 0, y: 0 }, latitude: 45, elev: { centre: 400, min: 398, max: 402 }, slope: { rise: 0, down: null }, ground: { main: "damp", mix: { damp: 1 } }, canopy: 0.5,
  season: { yearFrac: 0.2, warmth: 0.4, rising: true, leaf: 0, autumn: 0, snow: 0, fresh: 0, dormant: 0.8 }, trees: [], species: { oak: 5, birch: 3 }, water: { squares: 0, share: 0, lines: [] }, terrainCodes: { fields: 0, rough: 1, woods: 2, old: 3, damp: 4 },
  grids: { terrain: Array(cols * rows).fill(4), elev: Array(cols * rows).fill(400), water: Array(cols * rows).fill(0), canopy: Array(cols * rows).fill(0.5) }, ...more });
const ALL = []; for (let seed = 1; seed <= 40; seed++) for (const size of Object.keys(CAMPS)) for (const [i, means] of ["humble", "comfortable", "grand"].entries()) ALL.push(placeFromBrief({ ...B, size, means, seed, back: (seed + i) % 2 ? "bank" : "none", watch: seed % 3 ? "watched" : "none", fire: seed % 2 ? "cold" : "lit", woods: seed % 4 !== 0, condition: seed % 5 ? "kept" : "abandoned" }));
const of = (p, kind) => p.floors[0].pieces.filter(q => q.kind === kind), hit = (a, b, by = 0) => a.x < b.x + b.w + by && b.x < a.x + a.w + by && a.y < b.y + b.h + by && b.y < a.y + a.h + by;

test("cp-1: every camp stands by its own rules, on the size its brief says, and the same brief gives the same camp", () => {
  for (const p of ALL) { assert.deepEqual(briefProblems(p), [], p.id); assert.deepEqual(problems(p, p.floors[0]), []); assert.deepEqual([p.cols, p.rows], [CAMPS[p.brief.size].cols, CAMPS[p.brief.size].rows]); assert.equal(p.open, "camp"); assert.deepEqual([p.floors.length, p.floors[0].rooms.length, p.floors[0].walls.length], [1, 0, 0]); }
  assert.deepEqual(JSON.stringify(placeFromBrief({ ...B, seed: 7 })), JSON.stringify(placeFromBrief({ ...B, seed: 7 }))); assert.notEqual(JSON.stringify(placeFromBrief({ ...B, seed: 7 }).floors), JSON.stringify(placeFromBrief({ ...B, seed: 8 }).floors));
  const f = footprintOf(normalBrief(B)); assert.deepEqual([f.cols, f.rows], [36, 27]); assert.ok(!Object.hasOwn(BUILDINGS, "camp"), "a camp is no building");
});
test("cp-2: its brief: only what a camp has; an empty one is cold and unwatched", () => {
  const b = normalBrief({ ...B, upper: 2, cellar: true, household: "large", settlement: "city" }); assert.deepEqual([b.upper, b.cellar, b.household, b.settlement, b.fire, b.back, b.watch, b.woods], [0, false, undefined, undefined, "cold", "bank", "watched", true]);
  const e = normalBrief({ ...B, condition: "abandoned", fire: "lit" }); assert.deepEqual([e.condition, e.fire, e.watch], ["abandoned", "cold", "none"]); assert.equal(normalBrief({ ...B, condition: "crumbling" }).condition, "abandoned");
  assert.deepEqual(Object.values(normalBrief({ kind: "camp", fire: "x", back: 3, watch: null, woods: "false" })).slice(-4), ["lit", "none", "none", false]);
});
test("cp-3: beds for everyone, the fire clear of every shelter, nothing standing in the way in", () => {
  for (const p of ALL) { const S = CAMPS[p.brief.size], beds = of(p, "straw").length, tents = of(p, "tent").length; if (p.brief.means === "humble") assert.ok(beds >= S.sleeps, `${p.id}: ${beds} beds`); else assert.ok(tents >= S.shelters - 1, `${p.id}: ${tents} tents`);
    const fire = of(p, "campfire")[0]; for (const q of [...of(p, "leanto"), ...of(p, "tent"), ...of(p, "straw")]) assert.ok(!hit(fire, q, 0.5), `${p.id}: ${q.id} by the fire`);
    /* the gap in the barrier: nothing solid on the way through it */
    const gap = p.camp.way[3]; for (const q of p.floors[0].pieces) if (["log", "boulder", "thornline", "thicket"].includes(q.kind)) assert.ok(!hit({ x: gap[0] - 0.7, y: gap[1] - 0.5, w: 1.4, h: 1 }, q), `${p.id}: ${q.id} in the gap`); }
});
test("cp-4: a watched camp in a wood: a lookout before it on each side, the barrier's ends run into the brambles, its lanes open", () => {
  for (const p of ALL) { if (p.brief.watch !== "watched") { assert.equal(p.traps, undefined); continue; }
    if (!p.brief.woods) { assert.equal(of(p, "thornline").length, 0); continue; } const posts = of(p, "tree").filter(q => q.lookout), T = of(p, "thornline"); assert.ok(posts.length >= 2, `${p.id}: ${posts.length} lookouts`); assert.ok(T.length >= 4, p.id);
    for (const l of p.camp.lanes.slice(0, 4)) assert.ok(l.length === 7, "each lane is walked in bends"); const S = [...of(p, "leanto"), ...of(p, "tent")];
    const shut = closedSquares(p.floors[0], p); for (const t of p.traps.filter(t => t.kind === "snag")) for (let y = t.y; y < t.y + t.h; y++) assert.ok(!shut.has(`${t.x},${y}`), `${p.id}: brambles over the lane's snag`); assert.ok(S.length >= 2); }
});
/* Rhea, 2026-12-29, of the first painted camp: "There are two clear ways in to either side", "the two side passates should be heavly traped aswell" */
test("cp-17: a watched camp with a bank and brambles has no line of squares past its traps: the gap and both lanes are shut from thorns to thorns, a lane by a rattle, a snag and something worse", () => {
  let n = 0; for (const p of ALL) { if (!p.traps || !p.brief.woods) continue; const L = s => p.traps.filter(t => t.label.includes(`${s}ern lane`)); for (const [s, worst] of [["west", "stakes"], ["east", "deadfall"]]) { assert.deepEqual(L(s).map(t => t.kind), ["rattle", "snag", worst], `${p.id} ${s}`); const [a, b, c] = L(s).map(t => t.x), d = s === "west" ? 1 : -1; assert.ok(b === a + d && c === b + d, `${p.id} ${s}: ${a} ${b} ${c}`); }
    const shut = closedSquares(p.floors[0], p); assert.ok(p.traps.filter(t => /lane$/.test(t.label)).every(t => { for (let y = t.y; y < t.y + t.h; y++) if (!shut.has(`${t.x},${y}`)) return true; return false; }), `${p.id}: a lane's trap in the thorns`);
    if (p.brief.back !== "bank") continue; n++; assert.equal(freeLine(p), null, p.id); assert.ok(freeLine({ ...p, traps: p.traps.filter(t => !/lane/.test(t.label)) }), `${p.id}: its lanes are open to walk`); assert.ok(freeLine({ ...p, traps: p.traps.filter(t => /lane|bank|lip/.test(t.label)) }), `${p.id}: and its gap`); }
  assert.ok(n >= 20, `${n} camps`);
});
test("cp-18: a barrier of cut thorns is slow going on every square it crosses, slanted or not", () => {
  for (const p of ALL) for (const q of of(p, "thornline")) { const sq = slowSquares(q, p); for (let i = 1; i < sq.length; i++) assert.ok(Math.abs(sq[i][0] - sq[i - 1][0]) + Math.abs(sq[i][1] - sq[i - 1][1]) <= 2, `${p.id} ${q.id}`); assert.ok(sq.length >= 2 || q.x < 0 || q.x + q.w > p.cols, `${p.id} ${q.id}: ${sq.length}`); }
});
test("cp-5: the traps are the GM's: on the map, near the ways in, and never told to the painter or drawn", () => {
  for (const p of ALL) if (p.traps) { assert.ok(p.traps.length >= 3, p.id); for (const t of p.traps) { assert.ok(t.x >= 0 && t.y >= 0 && t.x + t.w <= p.cols && t.y + t.h <= p.rows, `${p.id} ${t.id}`); assert.ok(t.label && t.does); } const words = paintPrompt(p); assert.ok(!/\btrap|trip-line|deadfall|snare|rattle|\bpit\b/i.test(words), words.match(/.{30}(trap|trip-line|deadfall|snare|rattle|\bpit\b).{30}/i)?.[0]); assert.ok(!/\btrap|trip-line|deadfall/i.test(JSON.stringify(p.floors)), "nor in the pieces"); }
  assert.deepEqual([...new Set(placeFromBrief({ ...B, seed: 3 }).traps.map(t => t.kind))].sort(), ["deadfall", "loose", "rattle", "snag", "stakes", "tripline"]);
});
test("cp-6: every thing of a camp has its drawing, its kind and what it does in a fight", () => {
  const seen = new Set(); for (const p of ALL) for (const q of p.floors[0].pieces) { seen.add(q.draw); assert.ok(campDrawn(q), `${q.id} has no drawing`); assert.ok(KINDS[q.kind], q.kind); assert.ok([null, "slow", "block"].includes(fightOf(q).role), q.kind); assert.ok(q.label && q.z > 0); }
  /* 0.21.2: an old road post's drawings live beside the camp's */
  for (const condition of Object.keys(POST_STATES)) for (const f of placeFromBrief({ kind: "roadpost", condition, seed: 1 }).floors) for (const q of f.pieces) if (q.draw) seen.add(q.draw);
  assert.deepEqual([...seen].sort(), Object.keys(CAMP_DRAWN).sort(), "and no drawing is left unused");
});
test("cp-7: the painter's words fit the bridge, name every heap and shelter with its place, and speak of a slope only when there is one", () => {
  for (const p of ALL) { const w = paintPrompt(p); assert.ok(w.length < 7500, `${p.id}: ${w.length}`); assert.ok(!/undefined|NaN|\[object/.test(w), w); assert.equal(/steep bank of loose/.test(w), p.brief.back === "bank"); assert.match(w, /^The picture is a soft, blurred plan of a /); assert.match(w, /The plan decides where things are/); assert.ok(!/the render/.test(w)); { const T = p.floors[0].pieces.filter(q => q.kind === "tree"); assert.equal(/The broadleaved ones are bare/.test(w), T.some(q => q.bare && !q.dead)); assert.equal(/ dead: grey/.test(w), T.some(q => q.dead)); assert.equal(/Crowns are deep/.test(w), T.some(q => !q.bare && !q.dead)); if (!p.brief.woods) assert.ok(!/the wood's floor/i.test(w)); } assert.equal(/real heavy canvas/.test(w), !/real branches, bark/.test(w)); if (p.brief.back !== "bank") assert.ok(!/ The bank is/.test(w)); assert.equal(/No fire burns/.test(w), p.brief.fire === "cold"); assert.ok(!/\b(two|three|four|five|six|seven|eight|nine|ten|\d+) an? /.test(w), w.match(/\b(two|three|four|five|six|seven|eight|nine|ten|\d+) an? .{20}/)?.[0]); }
});
test("cp-8: painted whole, once: no frames, no second painting asked for by a wood's leaves", () => { for (const p of ALL.slice(0, 30)) { assert.deepEqual(framesOf(p, p.floors[0]), []); assert.deepEqual(paintCount(p), { checked: 0, plain: 1, flights: 0, least: 1, most: 1 }); assert.deepEqual(bareSquares(p), []); } });
test("cp-9: the bank costs three a square, up it or down it, and only the bank", () => {
  const p = placeFromBrief({ ...B, seed: 3 }), f = p.floors[0], at = { px: 100, ox: 0, oy: 0, scope: "x", gen: "g" }, R = steepRegion(f, at); assert.equal(R.behaviors[0].system.difficulties.walk, 3);
  const n = R.shapes.reduce((m, s) => m + s.width * s.height / 10000, 0); assert.equal(n, f.steep.length); for (const [x, y] of f.steep) { const d = bankAt(p.camp.bank, x + 0.5, y + 0.5); assert.ok(d > 0 && d < 1); } assert.equal(steepRegion(placeFromBrief({ ...B, back: "none" }).floors[0], at), null);
  assert.ok(slowRegion(f, { ...at, cols: p.cols, rows: p.rows })); for (const q of slowRegion(f, { ...at, cols: p.cols, rows: p.rows }).shapes) for (const [x, y] of f.steep) assert.ok(x * 100 + 50 < q.x || x * 100 + 50 > q.x + q.width || y * 100 + 50 < q.y || y * 100 + 50 > q.y + q.height, `slow and steep both at ${x},${y}`); const walls = furnitureWalls(f, { px: 100, ox: 0, oy: 0, S: { EDGE_SENSE_TYPES: { NONE: 0, LIMITED: 10, NORMAL: 20 }, WALL_MOVEMENT_TYPES: { NONE: 0, NORMAL: 20 }, WALL_DOOR_TYPES: { NONE: 0 }, WALL_DOOR_STATES: { CLOSED: 0 } }, scope: "x", gen: "g" }); const by = id => walls.filter(w => w.flags.x.piece === id); assert.ok(walls.length > 20 && walls.every(w => { const q = f.pieces.find(z => z.id === w.flags.x.piece); return !w.move || q.kind === "tree"; }), "only a trunk stops anyone in a camp"); assert.ok(by(of(p, "boulder")[0].id).length && by(of(p, "thicket")[0].id).length && by("shelter-1").length);
});
test("cp-10: its fight read has named parts for whoever sets the monsters, with room in the middle", () => {
  for (const p of ALL) { const r = fightRead(p); assert.deepEqual(Object.keys(r), ["ground"]); const mid = r.ground.rooms.find(q => q.id === "middle"); assert.ok(mid.clear >= (p.brief.size === "small" ? 45 : 90), `${p.id}: ${mid.clear}`); assert.ok(fightWords(p).every(s => s.endsWith(".") && !/undefined|NaN/.test(s))); for (const q of r.ground.rooms) assert.ok(q.box.x >= 0 && q.box.y >= 0 && q.box.x + q.box.w <= p.cols && q.box.y + q.box.h <= p.rows, `${p.id} ${q.id}`); } assert.ok(campRead(ALL[0]).ground);
});
test("cp-11: on the land's own spot: its trees, its season, a wood's floor whatever lies round it", () => {
  const p = placeFromBrief({ ...B, seed: 3 }, { land: land(36, 27) }), T = of(p, "tree"); assert.equal(p.yard.season, "spring", "the first warm weeks, before any leaf"); assert.equal(p.yard.ground, "litter"); assert.ok(/damp woodland/.test(p.yard.groundWords)); assert.deepEqual([...new Set(T.map(t => t.species))].sort(), ["birch", "oak"]); assert.ok(T.every(t => t.bare)); assert.ok(/still bare, just in bud/.test(paintPrompt(p)));
  assert.equal(placeFromBrief({ ...B, seed: 3 }, { land: land(36, 27, { season: { leaf: 0, rising: false, warmth: 0.1, snow: 0 } }) }).yard.season, "winter"); assert.equal(placeFromBrief({ ...B, woods: false }, { land: land(36, 27) }).yard.ground, "wet"); assert.throws(() => placeFromBrief(B, { land: land(30, 30) }), /30 by 30/);
});
test("cp-12: \"describe it\" knows a camp, and reads only its own questions", () => {
  assert.ok(/"camp"/.test(describeSystem()) && /woods \(a camp only\)/.test(describeSystem())); const r = readAnswer({ kind: "camp", size: "medium", means: "humble", condition: "kept", fire: "cold", back: "bank", watch: "watched", woods: true, upper: 0, cellar: false, gate: "shut", settlement: "alone" });
  assert.deepEqual(r.values, { kind: "camp", size: "medium", means: "humble", condition: "kept", fire: "cold", back: "bank", watch: "watched", woods: true }); assert.deepEqual(r.unread, []); assert.deepEqual(readAnswer({ kind: "camp", size: "huge", means: "humble", fire: "blue" }).unread, ["size", "fire", "back", "watch", "woods"]); assert.ok(Object.hasOwn(OPEN, "camp"));
});
test("cp-14: with no spot it is laid out by the season it is told, so its trees match its words; a lookout's platform shows in leaf too", () => {
  for (const season of ["spring", "summer", "autumn", "winter", "snow"]) { const p = placeFromBrief({ ...B, seed: 5 }, { season }), T = of(p, "tree").filter(q => !q.evergreen && !q.dead), bare = ["spring", "winter", "snow"].includes(season), w = paintPrompt(p); assert.equal(p.yard.season, season); assert.ok(T.every(q => q.bare === bare), season); assert.equal(/nearly leafless/.test(w), bare); assert.match(w, /lookouts' trees/); }
  assert.equal(placeFromBrief(B).yard.season, "summer", "never left for the builder to fill in after the layout"); for (let seed = 1; seed < 30; seed++) assert.ok(of(placeFromBrief({ ...B, size: "small", woods: false, seed }), "tree").some(q => q.lookout), "an open camp's watch has its tree too");
});
test("cp-15: a spot in the water is refused by where the camp itself lies", () => {
  const at = f => { const l = land(36, 27); for (let y = 0; y < 27; y++) for (let x = 0; x < 36; x++) if (f(x, y)) l.grids.water[y * 36 + x] = 1; return landProblems(l, footprintOf(normalBrief(B))); };
  assert.match(at((x, y) => y >= 8 && y < 20).stop, /The camp would stand in water/); assert.equal(at(x => x < 2).stop, null); assert.match(at(x => x < 2).warn[0], /54 squares of the map there; the camp doesn't draw water/); assert.deepEqual(at(() => false), { stop: null, warn: [] });
});
console.log(`camp: ${passed} passed of ${passed}`);
