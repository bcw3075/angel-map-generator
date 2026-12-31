/* The tests of an old road post (0.21.2; scripts/roadpost.mjs): one place built whole, then ruined event by event, judged on many layout numbers.
   Run from the repo's root: node tools/test/roadpost.mjs. No packages. */
import assert from "node:assert/strict";
import { placeFromBrief, briefProblems, normalBrief, footprintOf, BUILDINGS } from "../../scripts/brief.mjs";
import { paintPrompt, problems, foundryWalls, forPainter, hasCloseUp } from "../../scripts/place.mjs";
import { POSTS, POST_STATES, POST, EVENTS, historyProblems, waysIn, roundTrip, postNotes } from "../../scripts/roadpost.mjs";
import { countPrompt } from "../../scripts/check.mjs";
import { campDrawn } from "../../scripts/campdraw.mjs";
import { KINDS } from "../../scripts/catalog.mjs";
import { ROLES, fightOf } from "../../scripts/fight.mjs";
import { fightRead, fightWords, fightLine } from "../../scripts/fightread.mjs";
import { paintCount, framesOf } from "../../scripts/frame.mjs";
import { describeSystem, readAnswer } from "../../scripts/describe.mjs";

const S = { EDGE_SENSE_TYPES: { NONE: 0, LIMITED: 10, NORMAL: 20 }, WALL_MOVEMENT_TYPES: { NONE: 0, NORMAL: 20 }, WALL_DOOR_TYPES: { NONE: 0, DOOR: 1, SECRET: 2 }, WALL_DOOR_STATES: { CLOSED: 0, OPEN: 1, LOCKED: 2 } };
let passed = 0; const fails = []; const test = (name, fn) => { try { fn(); passed++; } catch (e) { fails.push(name); console.log(`FAIL ${name}\n  ${String(e.stack).split("\n").filter(l => !/node:internal/.test(l)).slice(0, 14).join("\n  ")}`); } };
const B = { kind: "roadpost", condition: "crumbling" }, STATES = Object.keys(POST_STATES), RUINS = ["crumbling", "fallen"], SEEDS = 20;
const ALL = STATES.flatMap(condition => Array.from({ length: SEEDS }, (_, i) => placeFromBrief({ ...B, condition, seed: i + 1 }))), RUINED = ALL.filter(p => p.ruin);
const land = season => { const n = POST.cols * POST.rows, all = v => Array(n).fill(v); return { schema: 1, cols: POST.cols, rows: POST.rows, sqFt: 5, world: { x: 0, y: 0 }, latitude: 45, elev: { centre: 400, min: 398, max: 402 }, slope: { rise: 0, down: null }, ground: { main: "rough", mix: { rough: 1 } }, canopy: 0, season: { yearFrac: 0.5, rising: true, autumn: 0, fresh: 0, dormant: 0, ...season }, trees: [], species: { oak: 5 }, water: { squares: 0, share: 0, lines: [] }, terrainCodes: { fields: 0, rough: 1 }, grids: { terrain: all(1), elev: all(400), water: all(0), canopy: all(0) } }; };
const pieces = p => p.floors.flatMap(f => f.pieces), piece = (p, id) => pieces(p).find(q => q.id === id), copy = p => structuredClone(p);

test("rp-1: every road post of every state stands by its own rules on one size of map, and the same brief gives the same place", () => {
  for (const p of ALL) { for (const f of p.floors) assert.deepEqual(problems(p, f), [], `${p.name} ${f.id}`); assert.deepEqual(briefProblems(p), [], p.name); assert.deepEqual([p.cols, p.rows, p.floors.map(f => f.id)], [POST.cols, POST.rows, ["ground", "cellar"]]); }
  const a = JSON.stringify(placeFromBrief({ ...B, seed: 7 })); assert.equal(a, JSON.stringify(placeFromBrief({ ...B, seed: 7 }))); assert.notEqual(a, JSON.stringify(placeFromBrief({ ...B, seed: 9 })));
  const f = footprintOf(normalBrief(B)); assert.deepEqual([f.cols, f.rows], [POST.cols, POST.rows]); assert.ok(!Object.hasOwn(BUILDINGS, "roadpost") && POSTS.roadpost);
});
test("rp-2: its brief holds only what a road post has: a state and a layout number", () => {
  const b = normalBrief({ ...B, size: "large", means: "grand", upper: 2, settlement: "city", household: "large" }); assert.deepEqual([b.size, b.means, b.settlement, b.household], ["medium", "comfortable", undefined, undefined]);
  for (const [said, is] of [["worn", "kept"], ["tended", "kept"], ["defiled", "abandoned"], ["fallen", "fallen"]]) assert.equal(normalBrief({ ...B, condition: said }).condition, is);
});
test("rp-3: every broken wall and every mark in a ruin has an event behind it, every event left a mark, and nothing that rots is left; each fault is caught when it is put in", () => {
  for (const p of RUINED) { assert.deepEqual(historyProblems(p), [], p.name); assert.deepEqual(p.history.map(e => e.id), EVENTS.map(e => e.id).filter(id => id !== "carted" || p.brief.condition === "fallen")); } for (const p of ALL.filter(p => !p.ruin)) assert.deepEqual(historyProblems(p), []);
  const spoil = f => { const p = copy(RUINED[0]); f(p); return historyProblems(p).join(" "); };
  assert.match(spoil(p => { p.floors[0].pieces.find(q => q.kind === "rubble").cause = "nobody"; }), /has no event behind it/); assert.match(spoil(p => { p.history.push({ id: "flood" }); }), /"flood" left no mark/);
  assert.match(spoil(p => { p.floors[0].pieces[0].label = "an oak table"; }), /would have rotted/); assert.match(spoil(p => { p.stairs = p.stairs.filter(s => s.id !== "kitchen-fall"); }), /Only 1 way down/);
});
test("rp-4: a ruin has three ways or more through its wall and two ways below that join, so a party can go round; a whole one has its gate alone", () => {
  for (const p of RUINED) { assert.ok(waysIn(p).length >= 3, p.name); assert.ok(roundTrip(p), p.name); assert.equal(p.stairs.filter(s => s.lower === "cellar").length, 2); }
  for (const p of ALL.filter(p => p.brief.condition === "kept")) assert.deepEqual(waysIn(p).map(w => w.wide), [2], "the gate, and nothing else");
  const cleft = waysIn(RUINED[0]).find(w => /cleft/.test(w.label)); assert.equal(cleft.wide, 1, "one person wide");
});
test("rp-5: a ruin's low walls are seen over, stepped over slowly and give cover, its tall ones stop feet and eyes; the carters lowered most of the last state and took the good stone", () => {
  const stubs = p => p.floors[0].openings.filter(o => o.kind === "stub").length, at = (condition, seed) => ALL.find(p => p.brief.condition === condition && p.brief.seed === seed);
  for (let s = 1; s <= SEEDS; s++) assert.ok(stubs(at("fallen", s)) > stubs(at("crumbling", s)) * 1.5, `layout ${s}`);
  for (const id of ["yard-trough", "yard-block", "gate-pier"]) { assert.ok(piece(at("crumbling", 1), id), id); assert.ok(!piece(at("fallen", 1), id), id); }
  for (const p of RUINED) { const W = foundryWalls(p.floors[0], { px: 100, ox: 0, oy: 0, S, scope: "t", gen: "ground", visioner: "v" }), low = W.filter(w => w.flags.t.part === "stub"), tall = W.filter(w => w.move && w.sight); assert.equal(low.length, stubs(p)); assert.ok(low.every(w => !w.move && !w.sight && w.flags.v.coverOverride === "standard")); assert.ok(tall.length >= 10, `${p.name}: ${tall.length}`); assert.ok(W.every(w => !w.door), "no door left to open"); }
});
test("rp-6: every thing in it has its kind, its part in a fight and, where it names one, its drawing", () => {
  for (const p of ALL) for (const q of pieces(p)) { assert.ok(KINDS[q.kind], `${q.id}: ${q.kind}`); assert.ok([null, "slow", "block"].includes(fightOf(q).role), q.id); assert.ok(q.label && q.z > 0, q.id); if (q.draw) assert.ok(campDrawn(q), `${q.id}: ${q.draw} has no drawing`); }
  assert.equal(ROLES.hollow, "slow"); assert.equal(KINDS.cavein.hazard, "fall"); assert.equal(KINDS.digpit.hazard, "fall");
});
test("rp-7: even layout numbers turn the plan round left to right, and every side turns with it", () => {
  for (const condition of ["kept", ...RUINS]) { const [a, b] = [1, 2].map(seed => placeFromBrief({ ...B, condition, seed })), C = a.cols; for (const id of ["kitchen-hearth", "hall-stack"]) { const p = piece(a, id), q = piece(b, id); assert.ok(Math.abs(p.x + p.w + q.x - C) < 0.01 && p.y === q.y, `${condition} ${id}`); } assert.equal(piece(a, "kitchen-hearth").face, "e"); assert.equal(piece(b, "kitchen-hearth").face, "w"); assert.deepEqual(a.stairs.map(s => C - s.x - s.w), b.stairs.map(s => s.x)); }
});
test("rp-8: the painter's words fit the bridge, say each floor as it is, and say nothing of the history or of any trap", () => {
  for (const p of ALL) for (const f of p.floors) { const w = paintPrompt(p, f); assert.ok(w.length < 7500, `${p.name} ${f.id}: ${w.length}`); assert.ok(!/undefined|NaN|\[object/.test(w), w.match(/.{40}(undefined|NaN|\[object).{20}/)?.[0]); assert.ok(!/goblin|treasure|strongbox was|carters|the road's court/i.test(w), p.name); }
  assert.match(paintPrompt(RUINED[0], RUINED[0].floors[0]), /rubble|slates/); assert.ok(!/rubble|broken/.test(paintPrompt(ALL[0], ALL[0].floors[1])), "a kept cellar has no ruin in it");
});
test("rp-9: painted whole, one picture a floor and its stairs, no frames; a rubble slope is painted in its floor and never asked for as a staircase", () => {
  for (const p of ALL.slice(0, 3).concat(RUINED.slice(0, 3))) { for (const f of p.floors) assert.deepEqual(framesOf(p, f), []); const c = paintCount(p); assert.deepEqual([c.checked, c.plain, c.flights], [2, 0, 1]); }
  /* (live, 2026-12-31: the rubble slope was sent for a stairs' close-up and came back as wooden stairs) */
  for (const p of RUINED) { assert.deepEqual(p.stairs.filter(hasCloseUp).map(s => s.id), ["cellar-stair"], p.name);
    for (const [i, id] of [[0, "kitchen-hole"], [1, "kitchen-slope"]]) { const f = p.floors.find(f => f.pieces.some(q => q.id === id)), v = forPainter(f); assert.ok(v.pieces.some(q => q.id === id), `${p.name}: ${id} is painted in its floor`); assert.equal(v.later.length, 1, `${p.name} ${f.id}`); assert.match(paintPrompt(p, v), i ? /slope of chimney rubble/ : /hole broken through/); if (i) assert.match(countPrompt(p, f), /screeslope \(/, "the check on a painting knows the slope"); } }
});
test("rp-10: its fight read has room for a fight in the hall, names the rubble slope for what it is, and is whole sentences", () => {
  for (const p of [...ALL.filter(p => p.brief.seed <= 2)]) { const r = fightRead(p), hall = r.ground.rooms.find(q => q.id === "hall"); assert.ok(hall.clear >= 28, `${p.name}: ${hall.clear}`); const said = fightWords(p).flatMap(f => f.lines).join("\n"); assert.ok(!/undefined|NaN/.test(said + fightLine(r)), p.name); if (p.ruin) { assert.match(said, /rubble slope/); const kit = fightWords(p).flatMap(f => f.lines).find(l => /kitchen/i.test(l) && /hold/i.test(l)); if (kit) assert.ok(!/head of the stair/.test(kit), kit); } }
});
test("rp-11: the GM's notes tell every event in order, the ways in as they are, and what there is to find, all of it on the map", () => {
  for (const p of RUINED.filter(p => p.brief.seed <= 2)) { const n = postNotes(p), all = n.join("\n"); assert.ok(!/undefined|NaN/.test(all)); let at = -1; for (const e of p.history) { const i = n.findIndex(l => l.includes(e.did.slice(0, 40)) || l.startsWith(e.title)); assert.ok(i > at, `${p.name}: ${e.id}`); at = i; } assert.ok(n.some(l => l.startsWith("Ways in:")) && n.some(l => l.startsWith("Things to find:")));
    for (const id of ["guest-1-names", "guards-board", "root-fall", "niche-chest"]) assert.ok(piece(p, id), `${p.name}: the notes promise ${id}`); const board = piece(p, "guards-board"), lodge = p.floors[0].rooms.find(r => r.id === "lodge"); assert.ok(board.x > lodge.x && board.x + board.w < lodge.x + lodge.w && board.y > lodge.y && board.y + board.h < lodge.y + lodge.h, "the board is in the lodge"); }
});
test("rp-16: the notes' words hold on the map as it is drawn, turned round too: which side the cleft is on, and no carved stone on a wall that fell", () => {
  for (const p of RUINED) { const g = p.floors[0], keeper = g.rooms.find(r => r.id === "keeper"), cleft = waysIn(p).find(w => /cleft/.test(w.label)), side = Math.min(cleft.a[0], cleft.b[0]) >= keeper.x + keeper.w ? "east" : "west"; assert.match(p.history.find(e => e.id === "water").did, new RegExp(`${side} of the keeper's room`), p.name);
    for (const q of g.pieces.filter(q => q.kind === "roadlist")) for (const o of g.openings.filter(o => o.broken || o.was)) { const wide = Math.abs(o.a[0] - o.b[0]) > 0.5, x = Math.min(o.a[0], o.b[0]), y0 = Math.min(o.a[1], o.b[1]), y1 = Math.max(o.a[1], o.b[1]); assert.ok(wide || x < q.x - 0.3 || x > q.x + q.w + 0.3 || q.y >= y1 - 0.01 || q.y + q.h <= y0 + 0.01, `${p.name}: ${q.id} on ${o.label}`); } }
  const n = c => postNotes(ALL.find(p => p.brief.condition === c)).join(" "); assert.match(n("crumbling"), /knee high \(slow ground\)/); assert.match(n("abandoned"), /still locked, with nothing in it/);
});
test("rp-17: on the land's own spot it has that land's trees and season, its own trees too, and the painter hears of them; with few trees it isn't said to stand in a wood", () => {
  for (const [snow, bare] of [[1, true], [0, false]]) for (const condition of ["kept", "crumbling"]) { const p = placeFromBrief({ ...B, condition, seed: 1 }, { land: land({ snow, leaf: bare ? 0 : 1, warmth: bare ? 0.1 : 0.9 }) }), T = p.floors[0].pieces.filter(q => q.kind === "tree"), w = paintPrompt(p, p.floors[0]); assert.ok(T.length); assert.ok(T.every(t => !!t.bare === bare), `${condition} ${p.yard.season}`); assert.equal(/without a leaf/.test(w), bare); assert.equal(/round leafy crown/.test(w), !bare); assert.match(w, bare ? /The season: deep winter/ : /The season: (spring|summer)/); assert.ok(!/standing in a wood|\ba old\b|one round leafy crowns/.test(w)); assert.deepEqual(briefProblems(p), []); }
  assert.match(paintPrompt(RUINED[0], RUINED[0].floors[0]), /standing in a wood/); assert.match(paintPrompt(ALL[0], ALL[0].floors[0]), /render of an old road post/);
});
test("rp-12: \"describe it\" knows a road post and its states, and leaves out a state it can't read", () => {
  assert.ok(/"roadpost"/.test(describeSystem())); assert.deepEqual(readAnswer({ kind: "roadpost", condition: "crumbling" }).values, { kind: "roadpost", condition: "crumbling" }); const r = readAnswer({ kind: "roadpost", condition: "zz" }); assert.ok(!("condition" in r.values) && r.unread.includes("condition"));
});
console.log(`road post tests: ${passed} passed, ${fails.length} failed`); if (fails.length) process.exitCode = 1;
