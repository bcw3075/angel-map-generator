/* Tests of the holy places and the dead's (0.22.0): the Faith list, the crypt's stairs and piers, burial grounds, shrines, chapels and the crypt under
   a great temple: node tools/test/holy.mjs    No packages. ONLY='<regex>' runs the tests whose names match. The faiths here are invented. */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { placeFromBrief, normalBrief, briefProblems, BUILDINGS, SIZES, MEANS } from "../../scripts/brief.mjs";
import { faithOf, faithsOf, faithFields, pickForm, BODIES, BESIDES, EXTRA_KINDS } from "../../scripts/faiths.mjs";
import { KINDS } from "../../scripts/catalog.mjs";
import { problems, paintPrompt, forPainter } from "../../scripts/place.mjs";
import { furnishProblems } from "../../scripts/furnish.mjs";
import { framesOf, surroundPrompt, yardOnly } from "../../scripts/frame.mjs";
import { FLIGHT } from "../../scripts/floors.mjs";
import { ENTRANCES } from "../../scripts/crypt.mjs";
import { countPrompt, lookPrompt } from "../../scripts/check.mjs";
import { pierSquares, VAULT_SPAN } from "../../scripts/posts.mjs";
import { SETTLEMENTS } from "../../scripts/surroundings.mjs";
import { formFor, briefOf, filledWords, faithSays, costKey } from "../../scripts/window.mjs";
import { describeSystem, readAnswer, faithNamed } from "../../scripts/describe.mjs";
import * as R from "../critic/real-places.mjs";
import * as C from "../critic/holy-places.mjs";

const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null, t0 = Date.now(); let n = 0; const fails = [];
const t = (name, f) => { if (ONLY && !ONLY.test(name)) return; try { f(); n++; } catch (e) { fails.push(name); console.log(`FAIL ${name}\n  ${String(e.message).split("\n").slice(0, 12).join("\n  ")}`); } };
const SZ = Object.keys(SIZES), MN = Object.keys(MEANS), build = b => placeFromBrief({ size: "medium", means: "comfortable", seed: 1, ...b });
const said = hits => hits.map(h => h.said).join("\n");
/** Every word a painter is sent about a place: each level's prompt and its ground's. */
const painted = p => p.floors.flatMap(f => [paintPrompt(p, forPainter(f)), ...(framesOf(p, f).length ? [surroundPrompt(p, yardOnly(f, framesOf(p, f)[0]))] : [])]).join("\n");
const sound = (p, tag) => { for (const f of p.floors) assert.deepEqual(problems(p, f), [], `${tag} ${f.id}`); assert.deepEqual(furnishProblems(p), [], tag); assert.deepEqual(briefProblems(p), [], tag); assert.ok(p.cols <= 30 && p.rows <= 30, `${tag}: ${p.cols} x ${p.rows}`); };

t("hg-2 the Faith list: an old entry still works, every string is cut, what isn't known is dropped, at most four forms and three extras, a broken entry never stops the rest", () => {
  const a = faithOf({ id: "faith-a", name: "Faith A", look: "green glass lamps" });
  assert.deepEqual([a.keeps, a.shrines, a.burial, a.chapelLook], [{ shrine: true, chapel: true, temple: true }, [], null, "green glass lamps"]);
  const long = "x".repeat(2000), form = { id: long, label: long, body: "marker", beside: "well", token: long, offerings: long, look: long, light: { color: "red", bright: 99, dim: 99, always: "yes", words: long }, extras: [1, 2, 3, 4].map(() => ({ kind: "bench", label: long, w: 9, h: 0, at: "above" })) };
  const b = faithOf({ id: "b", name: long, look: long, chapelLook: long, keeps: { temple: false, chapel: "no" }, notes: { temple: long }, shrines: [form, { ...form, body: "ziggurat", beside: "moon" }, form, form, form], burial: { marker: long, look: long, light: false } });
  assert.deepEqual([b.name.length, b.look.length, b.chapelLook.length, b.notes.temple.length, b.shrines.length], [80, 600, 400, 200, 4]); assert.deepEqual(b.keeps, { shrine: true, chapel: true, temple: false });
  const f = b.shrines[0]; assert.deepEqual([f.id.length, f.label.length, f.token.length, f.offerings.length, f.look.length, f.extras.length], [24, 60, 80, 160, 300, 3]);
  assert.deepEqual(f.light, { color: "#ffcf8f", bright: 10, dim: 20, always: false, words: "x".repeat(80) }); assert.deepEqual([f.extras[0].w, f.extras[0].h, f.extras[0].at], [2, 0.4, "side"]);
  assert.deepEqual([b.shrines[1].body, b.shrines[1].beside], [undefined, "none"]); assert.deepEqual([b.burial.marker.length, b.burial.light], [100, false]);
  assert.deepEqual(faithsOf([null, 3, {}, { id: "a b", name: "spaces" }, { id: "a" }, a, { id: "faith-a", name: "again" }, { id: "c", name: "C", shrines: "none", burial: 4 }]).map(x => x.name), ["Faith A", "C"]); assert.deepEqual(faithsOf(undefined), []);
  assert.equal(pickForm(b, "nothing", "well"), b.shrines[0]); assert.equal(pickForm(a, "", ""), null);
  assert.deepEqual(faithFields(a, "temple"), { faith: "faith-a", faithName: "Faith A", faithLook: "green glass lamps" }); assert.deepEqual(faithFields(null, "temple"), {});
  assert.ok(BODIES.length === 4 && BESIDES.length === 6);
});
const CARE = ["kept", "worn", "abandoned", "crumbling", "fallen"], seeds = [1, 2, 3, 4, 5, 6], form = (body, beside) => ({ id: "f", label: "a form", body, beside, token: "a bronze bowl", offerings: "white pebbles" });
const ENDS = JSON.parse(readFileSync(new URL("../ledger/rules.json", import.meta.url))).rules.find(r => r.check.id === "C52").params;
t("hg-2 an entry with the wrong sort of thing in it is cut like any other and never throws (code review, 0.22.0)", () => {
  const bad = { toString: 1, valueOf: 1 }, L = faithsOf([{ id: "x", name: "X", shrines: [{ light: { color: bad, bright: bad, dim: [5] }, extras: [{ kind: bad, label: "a" }, { kind: ["urn"], label: "b" }, { kind: "stairs", label: "c" }, { kind: "urn", label: "d", w: bad, h: [2] }] }], burial: { light: { color: ["#ffffff"] } } }, { id: "y", name: "Y" }]);
  assert.deepEqual(L.map(f => f.id), ["x", "y"]); assert.deepEqual(L[0].shrines[0].light, { color: "#ffcf8f", bright: 0, dim: 10, always: false, words: "" });
  assert.deepEqual(L[0].shrines[0].extras, [{ kind: "urn", label: "d", w: 0.8, h: 0.8, at: "side" }]); assert.equal(L[0].burial.light.color, "#ffcf8f");
});
t("hg-2 three thousand shrines and burial grounds with a faith's things of any kind, size and side, half of them in a wood: the build never stops (bug check, 0.22.0)", () => {
  let s = 5, left = 0, trees = 0; const R = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, pick = a => a[Math.floor(R() * a.length)], cut = (lo, hi) => +(lo + R() * (hi - lo)).toFixed(2);
  for (let i = 0; i < 3000; i++) {
    const extras = Array.from({ length: 1 + Math.floor(R() * 3) }, (_, k) => ({ kind: pick(EXTRA_KINDS), label: `thing ${k}`, w: cut(0.4, 2), h: cut(0.4, 2), at: pick(["front", "side", "back"]) })), shrine = R() < 0.75;
    const b = { kind: shrine ? "shrine" : "burial", size: pick(SZ), means: pick(MN), condition: "kept", seed: 1 + Math.floor(R() * 40), settlement: pick(Object.keys(SETTLEMENTS)), faith: "f", ...(shrine ? { shrine: { ...form(pick(BODIES), pick(BESIDES)), extras } } : { faithBurial: { marker: "a stone", extras } }) };
    let p = placeFromBrief(b); if (i % 2) { const { cols, rows } = p, all = v => Array(cols * rows).fill(v);
      const oaks = Array.from({ length: 60 }, () => ({ u: R() * cols * 5, v: R() * rows * 5, at: [0, 0], crown: 4 + R() * 6, trunk: 1, kind: "oak", species: "oak", young: false, dead: false, evergreen: false }));
      p = placeFromBrief(b, { land: { schema: 1, cols, rows, sqFt: 5, world: { x: 1, y: 1 }, latitude: 45, elev: { centre: 400, min: 398, max: 402 }, slope: { rise: 0, down: null }, ground: { main: "woods", mix: { woods: 1 } }, canopy: 0.5, season: { yearFrac: 0.5, warmth: 1, rising: false, leaf: 1, autumn: 0, snow: 0, fresh: 0, dormant: 0 }, trees: oaks, species: { oak: 60 }, water: { squares: 0, share: 0, lines: [] }, grids: { terrain: all(2), elev: all(400), water: all(0), canopy: all(0) }, from: "x" } }); }
    assert.deepEqual(problems(p, p.floors[0], { quality: false }), [], JSON.stringify(b)); left += p.floors[0].pieces.filter(q => /^rite-/.test(q.id)).length; trees += p.floors[0].pieces.filter(q => /^yard-tree/.test(q.id)).length; }
  assert.ok(left > 4000 && trees > 3000, `${left} things, ${trees} trees`);
});
t("hg-2 a faith that never lights a flame has none at its shrine or its graves, a lantern neither (bug check, 0.22.0)", () => {
  for (const body of BODIES) for (const beside of BESIDES) assert.deepEqual(build({ kind: "shrine", size: "large", means: "grand", condition: "kept", faith: "f", shrine: { ...form(body, beside), light: false } }).floors[0].lights, [], `${body} ${beside}`);
  assert.deepEqual(faithOf({ id: "n", name: "N", burial: { light: false, extras: [{ kind: "brazier", label: "a" }, { kind: "urn", label: "b" }] } }).burial.extras.map(e => e.kind), ["urn"]);
  const dark = b => build({ kind: "burial", size: "large", means: "grand", condition: "kept", ...b }).floors[0].lights; assert.deepEqual(dark({ faith: "f", faithBurial: { marker: "a stone", light: false } }), []); assert.ok(dark({}).length);
});
t("hg-2 a faith's own things stand apart, off the ways in, and never stop a build, at every shrine and burial ground", () => {
  for (const kind of EXTRA_KINDS) for (const at of ["front", "side", "back"]) for (const [i, wide] of [0.8, 2].entries()) {
    const extras = [1, 2, 3].map(n => ({ kind, label: `thing ${n}`, w: wide, h: 0.8, at }));
    for (const body of BODIES) for (const beside of BESIDES) check({ kind: "shrine", size: ["small", "medium", "large"][(i + body.length) % 3], means: "comfortable", seed: 1 + i, condition: "kept", faith: "f", shrine: { ...form(body, beside), extras } }, wide);
    for (const size of ["small", "medium", "large"]) check({ kind: "burial", size, means: "humble", seed: 3 + i, condition: "kept", faith: "f", faithBurial: { marker: "a stone", extras } }, wide);
  }
  function check(b, wide) { const p = placeFromBrief(b), own = p.floors[0].pieces.filter(q => /^rite-/.test(q.id)), at = JSON.stringify([b.kind, b.size, b.shrine ?? b.faithBurial]); assert.deepEqual(problems(p, p.floors[0], { quality: false }), [], at);
    assert.ok(own.length || wide === 2 || KINDS[(b.shrine ?? b.faithBurial).extras[0].kind].use, `nothing left: ${at}`); for (const a of own) for (const q of p.floors[0].pieces) assert.ok(a === q || q.on || a.x + 0.07 > q.x + q.w || q.x + 0.07 > a.x + a.w || a.y + 0.07 > q.y + q.h || q.y + 0.07 > a.y + a.h, `${a.id} in ${q.id}: ${at}`); }
});
/** Nothing wrong by the module's own checks or by the critic's of holy places. */
const right = (p, tag) => { sound(p, tag); for (const [k, f] of Object.entries({ graves: C.gravesInOrder, fenced: C.deadFenced, kind: C.rightHolyPlace, focus: C.shrineFocus, paths: p => R.pathsLead(p, ENDS), spans: R.spans, facts: R.factsKnown })) if (k !== "paths" || p.lived) assert.equal(said(f(p)), "", `${tag}: ${k}`); };
const each = (kind, conditions, look) => { for (const size of SZ) for (const means of MN) for (const settlement of ["alone", "village", "smalltown", "city"]) for (const condition of conditions) for (const seed of seeds) { const b = { kind, size, means, settlement, condition, seed }; look(build(b), `${size} ${means} ${settlement} ${condition} ${seed}`, b); } };
t("hg-3 a shrine: each body beside each thing, one holy thing with one figure, clear ground before it, a path to it; its map grows with its size", () => {
  each("shrine", CARE, right);
  for (const size of SZ) for (const means of MN) for (const condition of ["kept", "abandoned"]) for (const body of BODIES) for (const beside of BESIDES) for (const seed of [1, 2, 3]) {
    const p = build({ kind: "shrine", size, means, condition, seed, settlement: "village", shrine: form(body, beside) }), tag = `${size} ${means} ${condition} ${body} ${beside} ${seed}`; right(p, tag);
    assert.deepEqual([p.form.body, p.form.beside], [body, beside], tag); assert.equal(p.cols, Math.max({ small: 11, medium: 13, large: 15 }[size], body === "room" ? 13 : 0), tag); assert.equal(p.floors[0].rooms.length, ["shelter", "room"].includes(body) ? 1 : 0, tag);
    assert.match(p.floors[0].pieces.find(q => q.id === "token").label, /^a bronze bowl/); if (condition === "kept") assert.match(p.floors[0].pieces.find(q => q.id === "offerings").label, /white pebbles/); else assert.equal(p.floors[0].lights.length, 0, tag); }
  const hut = build({ kind: "shrine", size: "medium", means: "humble", settlement: "village", seed: 1 }); assert.doesNotMatch(JSON.stringify(hut.materials ?? hut.buildings), /stone/, "a poor shelter is a timber hut");
  for (const body of ["shelter", "room"]) for (const condition of ["crumbling", "fallen"]) assert.ok(build({ kind: "shrine", size: "large", condition, shrine: form(body, "none") }).floors[0].pieces.some(q => q.focus), `${body} ${condition}: its holy thing still stands`);
});
t("hg-4 a burial ground: as many marked graves as its size says, one way round, the oldest without markers; kept, disturbed and left each show it", () => {
  const MARKED = { small: [9, 10], medium: [18, 21], large: [30, 34] };
  each("burial", ["tended", "abandoned", "defiled"], (p, tag, b) => { right(p, tag); const f = p.floors[0], g = f.pieces.filter(q => q.kind === "grave"), old = f.pieces.filter(q => q.kind === "oldgrave"), burst = g.filter(q => q.burst).length, [lo, hi] = MARKED[b.size];
    assert.equal(f.rooms.length, 0); assert.ok(g.length >= lo && g.length <= hi, `${tag}: ${g.length} graves`); assert.ok(old.length && Math.max(...old.map(q => q.y)) < Math.max(...g.map(q => q.y)), `${tag}: the oldest at the north`);
    if (b.condition === "defiled") assert.ok(burst >= Math.floor(g.length / 3) && burst <= Math.ceil(g.length / 2), `${tag}: ${burst} of ${g.length} burst`); else assert.equal(burst, 0, tag);
    const has = k => f.pieces.some(q => q.kind === k); assert.equal(has("bier"), b.condition === "tended" && b.size !== "small", tag); if (b.condition === "abandoned") { assert.equal(f.lights.length, 0, tag); assert.equal(p.lived, false); assert.ok(p.gaps.some(q => q.fallen)); }
    assert.equal(has("tumulus"), ["alone", "village"].includes(b.settlement) && b.size !== "small", tag); });
  assert.equal(normalBrief({ kind: "burial", condition: "kept" }).condition, "tended"); assert.equal(normalBrief({ kind: "burial", condition: "fallen" }).condition, "abandoned");
  assert.match(painted(build({ kind: "burial", faithBurial: { marker: "a smooth river stone" } })), /a grave mound, a smooth river stone standing at its head/);
});
t("hg-6 a crypt's stairs are two squares wide at every means and way in, on the same squares on both levels; a wide vault has its piers, a narrower hall four pillars, a family's own small one none", () => { let vaults = 0;
  for (const size of SZ) for (const means of MN) for (const entrance of Object.keys(ENTRANCES)) for (const seed of [1, 2, 3]) {
    const p = build({ kind: "crypt", size, means, entrance, seed, condition: "tended" }), tag = `${size} ${means} ${entrance} ${seed}`, c = p.floors.find(f => f.outside === "rock"), hall = c.rooms.find(r => r.purpose === "crypthall");
    assert.deepEqual(R.waysDown(p), [], tag); assert.deepEqual(R.spans(p), [], tag);
    const foot = c.openings.filter(o => o.pair === "stair-foot"); assert.equal(foot.length, 2, `${tag}: the archway at the foot`);
    if (entrance === "house" && means === "humble") { const h = p.floors[0].rooms[0]; assert.deepEqual([h.w, h.h], [6, 5], tag); }
    for (const r of c.rooms) { const piers = c.pieces.filter(q => q.kind === "pillar" && q.x >= r.x && q.x < r.x + r.w && q.y >= r.y && q.y < r.y + r.h);
      if (Math.min(r.w, r.h) <= VAULT_SPAN) { assert.equal(piers.length, r === hall && means !== "humble" ? 4 : 0, `${tag}: ${r.label}`); continue; }
      vaults++; assert.ok(piers.length >= 8 && piers.every(q => q.bears && q.w === 1), tag);
      for (const o of c.openings.filter(o => o.pair === "hall-arch")) assert.ok(!piers.some(q => q.y === Math.min(o.a[1], o.b[1])), `${tag}: a pier in the archway's row`); }
    assert.ok(c.pieces.some(q => q.kind === "sarcophagus" && q.x > hall.x), `${tag}: the hall's tomb`);
  }
  assert.ok(vaults >= 4, `${vaults} wide vaults seen`);
  for (const n of [12, 14, 16, 18]) { const s = pierSquares(n); assert.deepEqual(s, s.map(v => n - 1 - v).reverse()); assert.ok(!s.includes(n / 2) && !s.includes(n / 2 - 1)); assert.ok(s.every((v, i) => !i || v - s[i - 1] <= 4), `${n}: ${s}`); }
  assert.equal(FLIGHT, 3);
});
t("hg-5 a chapel is six wide and as long as its size says, a keeper's bed only when large, a vestry with its own door at medium and large; one that serves a burial ground has graves in a bound", () => {
  for (const size of SZ) for (const means of MN) for (const condition of CARE) for (const serves of ["households", "garrison", "estate", "burial"]) for (const seed of [1, 2, 3]) {
    const p = build({ kind: "chapel", size, means, condition, serves, seed }), tag = `${size} ${means} ${condition} ${serves} ${seed}`, g = p.floors[0], nave = g.rooms.find(r => r.purpose === "nave"), has = x => g.rooms.find(r => r.purpose === x);
    sound(p, tag); assert.equal(p.floors.length, 1, tag); assert.deepEqual([nave.w, nave.h], [6, { small: 8, medium: 10, large: 12 }[size]], tag);
    assert.equal(!!has("vestry"), size !== "small", `${tag}: the vestry`); assert.equal(!!has("priestroom"), size === "large", `${tag}: the keeper's room`);
    /* (Fable review 130) a keeper who eats there has a table and a seat at it; the candlesticks are a pair, level, either side of the altar */
    if (size === "large" && !["crumbling", "fallen"].includes(condition)) { const t = g.pieces.find(p => /keeper-(table|board)$/.test(p.id) && p.kind === "table"); assert.ok(t, `${tag}: the keeper's table`); assert.ok(g.pieces.some(p => p.part === t.id || /keeper-seat$/.test(p.id)), `${tag}: a seat at it`); }
    if (!["crumbling", "fallen"].includes(condition)) { const a = g.pieces.find(p => p.id === "altar"), two = g.pieces.filter(p => /altar-stick-[12]$/.test(p.id)); assert.equal(two.length, 2, `${tag}: two candlesticks`); assert.ok(two[0].y === two[1].y && Math.abs(two[0].x + two[1].x + two[0].w - 2 * a.x - a.w) < 0.02, `${tag}: a pair either side of the altar`); }
    if (condition === "kept") assert.equal(g.pieces.filter(q => ["bed", "cot"].includes(q.kind)).length, size === "large" ? 1 : 0, `${tag}: beds`);
    assert.equal(g.openings.some(o => /vestry's own door/.test(o.label ?? "")), size !== "small", `${tag}: the vestry's door`);
    const graves = g.pieces.filter(q => /^(old)?grave$/.test(q.kind)), bound = g.pieces.some(q => ["hedge", "lowwall"].includes(q.kind));
    if (serves === "burial") assert.ok(graves.length >= 1 && graves.length <= 12 && bound, `${tag}: ${graves.length} graves`); else assert.ok(!graves.length && !bound, tag);
    assert.deepEqual([...C.gravesInOrder(p), ...C.rightHolyPlace(p)], [], tag);
  }
});
t("hg-9 every temple with nothing beneath it and every castle's chapel is laid out as 0.21.0 laid it out", () => {
  const WAS = JSON.parse(readFileSync(new URL("./holy-layouts-0.21.0.json", import.meta.url)));
  const geometry = f => JSON.stringify([f.rooms.map(r => [r.purpose, r.x, r.y, r.w, r.h]), f.openings.map(o => [o.kind, o.a, o.b]), f.pieces.filter(p => p.kind === "pew" || p.bears).map(p => [p.x, p.y, p.w, p.h])]);
  for (const [tag, was] of Object.entries(WAS)) { const [kind, size] = tag.split(" "), h = createHash("sha256");
    for (const means of MN) for (let seed = 1; seed <= (kind === "castle" ? 2 : 12); seed++) for (const f of placeFromBrief({ kind, size, means, seed }).floors) h.update(geometry(f));
    assert.equal(h.digest("hex").slice(0, 16), was, tag); }
});
t("hg-7 a crypt under a temple: a large one's only; two flights in the aisles on the same squares on both levels; a pier under every nave pillar over the hall; no pew on a flight or its head; a round of 20 squares or fewer between the feet", () => {
  for (const size of ["small", "medium"]) assert.equal(JSON.stringify(build({ kind: "temple", size, beneath: "crypt", cryptState: "defiled" })), JSON.stringify(build({ kind: "temple", size })), size);
  assert.equal(normalBrief({ kind: "chapel", size: "large", beneath: "crypt" }).beneath, undefined);
  assert.equal(normalBrief({ kind: "temple", size: "large", condition: "abandoned", beneath: "crypt", cryptState: "tended" }).cryptState, "abandoned");
  for (const means of MN) for (const condition of CARE) for (const cryptState of ["tended", "abandoned", "defiled"]) for (const seed of [1, 2, 3, 4]) {
    const p = build({ kind: "temple", size: "large", means, condition, cryptState, beneath: "crypt", seed }), tag = `${means} ${condition} ${cryptState} ${seed}`, g = p.floors[0], c = p.floors.find(f => f.outside === "rock"), hall = c.rooms.find(r => r.purpose === "crypthall"), nave = g.rooms.find(r => r.purpose === "nave");
    sound(p, tag); assert.deepEqual([...R.waysDown(p), ...R.spans(p)], [], tag); assert.match(p.name, /with a crypt beneath it/);
    assert.equal(p.stairs.length, 2, tag);
    for (const s of p.stairs) { const ends = p.floors.flatMap(f => f.pieces.filter(q => q.stair === s.id)); assert.deepEqual(ends.map(q => [q.kind, Math.floor(q.x), Math.floor(q.y)]).sort(), [["stairs", s.x, s.y], ["stairwell", s.x, s.y]], tag);
      assert.ok([s.w, s.h].join() === "2,3" && (s.x === nave.x || s.x + 2 === nave.x + nave.w), `${tag}: in a side aisle`);
      const way = { x: s.x, y: s.y, w: 2, h: 4 }; assert.ok(!g.pieces.some(q => q.kind === "pew" && q.x < way.x + way.w && way.x < q.x + q.w && q.y < way.y + way.h && way.y < q.y + q.h), `${tag}: a pew on the steps`); }
    const piers = c.pieces.filter(q => q.kind === "pillar"); assert.ok(piers.length >= 4 && piers.every(q => q.bears), tag);
    if (!CARE.slice(3).includes(condition)) for (const q of g.pieces.filter(q => q.bears && q.y + 1 <= hall.y + hall.h)) assert.ok(piers.some(k => k.x === q.x && k.y === q.y), `${tag}: nothing under the pillar at ${q.x}, ${q.y}`);
    const flights = p.stairs.map(s => s.x), walk = Math.abs(flights[0] - flights[1]) * 2; assert.ok(walk <= 20, `${tag}: ${walk} round`);
    const now = p.brief.cryptState; assert.equal(c.lights.length > 0, now !== "abandoned", `${tag}: its lights`);
    const words = paintPrompt(p, forPainter(c)); assert.match(words, { tended: /swept clean/, abandoned: /thick dust/, defiled: /filthy/ }[now], tag); assert.match(words, /crypt under a/, tag); assert.doesNotMatch(words, /kept and lived in|temple, kept/, tag);
  }
});
t("hg-8 a faith's name is in the GM's name and in no painter's words, its looks are (code review, 0.22.0)", () => {
  const F = faithOf({ id: "z", name: "Zorblax", look: "green glass lamps", shrines: [{ label: "A stone", look: "green glass lamps" }], burial: { marker: "a stone", look: "green glass lamps" } });
  for (const b of [{ kind: "temple", size: "large", means: "grand" }, { kind: "temple", size: "large", beneath: true, condition: "abandoned" }, { kind: "chapel" }, { kind: "crypt" }, { kind: "shrine" }, { kind: "burial" }, { kind: "castle", size: "large" }]) { const p = build({ ...b, ...faithFields(F, b.kind) }), tag = JSON.stringify(b);
    if (b.kind !== "castle" && b.kind !== "crypt") assert.match(p.name, /Zorblax/, tag); assert.doesNotMatch(painted(p) + p.floors.map(f => countPrompt(p, f) + lookPrompt(p, f)).join(), /Zorblax/, tag); if (/temple|chapel/.test(b.kind)) assert.match(painted(p), /green glass lamps/, tag); }
});
t("hg-8 where a holy place or the dead's stands is in the GM's name and in no painter's words", () => {
  const word = { alone: "lonely", village: "village", smalltown: "town", largetown: "town", city: "city" };
  for (const kind of ["temple", "chapel", "crypt", "shrine", "burial"]) for (const settlement of Object.keys(SETTLEMENTS)) for (const [i, size] of SZ.entries()) {
    const p = build({ kind, size, means: MN[i], settlement, condition: ["kept", "abandoned", "kept"][i] }); assert.match(p.name, new RegExp(`\\b${word[settlement]}\\b`), p.name);
    assert.doesNotMatch(painted(p), /\b(village|town|city|lonely|catacomb)\b|wayside chapel/i, p.name); }
  assert.match(build({ kind: "temple", size: "large", means: "grand", settlement: "city" }).name, /^Large richly built city temple \(/); assert.match(build({ kind: "crypt", size: "small", means: "humble", condition: "abandoned" }).name, /^Abandoned small lonely family tomb /);
});
const LIST = faithsOf([{ id: "a", name: "Faith A", look: "green glass lamps", keeps: { temple: false }, shrines: [{ id: "w", label: "A well stone", body: "marker", beside: "well" }, { id: "r", label: "A lamp room", body: "room", beside: "path" }] },
  { id: "b", name: "Faith B", notes: { temple: "Its temples are round." }, shrines: [{ id: "n", label: "A niche", body: "recess" }], burial: { marker: "a river stone" } }]);
t("hg-10 the window asks each holy place its own questions, says what a faith doesn't build, and offers what is usual instead", () => {
  const F = (w, faiths = LIST) => formFor({ size: "medium", means: "humble", condition: "kept", seed: 1, painter: "none", ...w }, { faiths }), rows = f => Object.keys(f.show).filter(k => f.show[k]).filter(k => ["faith", "form", "beside", "serves", "beneath", "cryptState", "entrance", "household"].includes(k)).sort().join(" "), greyed = (f, k) => f.options[k].filter(o => o[2]).map(o => o[0]);
  assert.deepEqual(["shrine", "chapel", "burial", "temple", "crypt", "house"].map(kind => rows(F({ kind }))), ["beside faith", "faith serves", "faith", "beneath faith", "entrance", "household"]);
  assert.equal(rows(F({ kind: "shrine", faith: "a" })), "faith form"); assert.equal(rows(F({ kind: "shrine", faith: "a" }, [])), "beside faith");
  assert.equal(F({ kind: "shrine", faith: "b" }).plain.form, "A niche"); assert.equal(F({ kind: "shrine", faith: "a" }).plain.form, null); assert.equal(F({ kind: "shrine", faith: "a", form: "gone" }).values.form, "w");
  assert.deepEqual([F({ kind: "shrine", size: "small" }), F({ kind: "shrine", faith: "a", form: "r", size: "small" }), F({ kind: "burial" })].map(f => f.plain.upper), ["Open ground, no building", "One small room", "Open ground, no building"]);
  assert.deepEqual(F({ kind: "burial" }).options.condition.map(o => o[0]), ["tended", "abandoned", "defiled"]); assert.equal(F({ kind: "burial" }).labels.faith, "Whose rites");
  /* the crypt under a temple */
  for (const size of ["small", "medium"]) { const f = F({ kind: "temple", size, beneath: "crypt" }); assert.deepEqual(greyed(f, "beneath"), ["crypt"]); assert.equal(f.values.beneath, ""); assert.ok(!f.show.cryptState); }
  const big = F({ kind: "temple", size: "large", beneath: "crypt" }); assert.deepEqual([greyed(big, "beneath"), big.values.beneath, big.show.cryptState, big.values.cryptState], [[], "crypt", true, "tended"]);
  const left = F({ kind: "temple", size: "large", beneath: "crypt", condition: "abandoned", cryptState: "tended" }); assert.deepEqual([greyed(left, "cryptState"), left.values.cryptState], [["tended"], "abandoned"]);
  /* offers */
  const offer = w => F(w).offers; assert.equal(offer({ kind: "temple", settlement: "village" }).instead.words, "Make it a shrine instead"); assert.equal(offer({ kind: "chapel", settlement: "village" }).instead.kind, "shrine"); assert.equal(offer({ kind: "chapel", settlement: "village", serves: "garrison" }).instead, null);
  assert.deepEqual(offer({ kind: "crypt", settlement: "smalltown" }).instead, { kind: "burial", words: "Make it a burial ground instead" });
  assert.equal(offer({ kind: "temple", faith: "a" }).faith.kind, "shrine"); assert.equal(offer({ kind: "temple", faith: "a", settlement: "village" }).faith, null); assert.equal(offer({ kind: "temple", faith: "b" }).faith, null);
  assert.match(F({ kind: "temple", faith: "a" }).hints.faith, /^This faith keeps no temples\. Built as a worship hall/); assert.match(F({ kind: "temple", faith: "b" }).hints.faith, /^Its temples are round\. Built as/); assert.equal(faithSays(LIST[0], "burial"), null);
  /* what it shows is what is built, and what is priced */
  for (const w of [{ kind: "shrine", faith: "a", form: "r" }, { kind: "shrine", beside: "well" }, { kind: "chapel", serves: "burial", faith: "a" }, { kind: "burial", faith: "b" }, { kind: "temple", size: "large", beneath: "crypt", cryptState: "defiled" }]) {
    const v = F(w).values, b = normalBrief(briefOf(v, LIST)); sound(placeFromBrief(b), JSON.stringify(w)); assert.equal(b.condition, v.condition);
    if (w.form) assert.equal(b.shrine.id, "r"); if (w.beside) assert.equal(b.beside, "well"); if (w.serves) assert.equal(b.serves, "burial"); if (w.kind === "burial") assert.equal(b.faithBurial.marker, "a river stone"); if (w.beneath) assert.deepEqual([b.beneath, b.cryptState], ["crypt", "defiled"]); }
  assert.notEqual(costKey(F({ kind: "temple", size: "large" }).values), costKey(big.values));
});
t("hg-11 'Describe it' knows the holy places, reads each one's own answers, finds a named faith only in the world's list and sends none of it", () => {
  const s = describeSystem(); for (const w of ['"chapel"', '"shrine"', '"burial"', "holy well", "churchyard", "garrison", "graves broken open", "a crypt needs the large one"]) assert.ok(s.includes(w), w); assert.doesNotMatch(s, /Faith A|Faith B/);
  const base = { size: "medium", means: "humble", condition: "kept", upper: 0, cellar: false }, read = a => readAnswer({ ...base, ...a }, LIST);
  const a = read({ kind: "shrine", beside: "path", faith: "the god Faith A" }); assert.deepEqual([a.values.beside, a.values.faith, a.values.form, a.unread, a.notes], ["path", "a", "r", [], ""]);
  assert.match(filledWords(a, formFor({ ...a.values, painter: "none" }, { faiths: LIST }).values, LIST), /faith: Faith A, A lamp room/);
  assert.match(read({ kind: "temple", faith: "Faith Z" }).notes, /No faith called "Faith Z"/); assert.equal(faithNamed("faith", LIST), null); assert.equal(faithNamed("", LIST), null);
  assert.equal(read({ kind: "chapel", serves: "garrison" }).values.serves, "garrison"); assert.deepEqual(read({ kind: "chapel", serves: "the moon" }).unread, ["serves"]);
  assert.deepEqual([read({ kind: "temple", size: "large", beneath: "crypt", cryptState: "defiled" })].map(r => [r.values.beneath, r.values.cryptState]), [["crypt", "defiled"]]);
  for (const k of ["beside", "serves", "beneath", "faith"]) assert.ok(!(k in read({ kind: "house", household: "small", [k]: "path" }).values), k);
});
t("hg-12 a castle keeps a chapel, never a temple; the count and the look call the hall below a crypt, and an open ground has no building round it", () => {
  for (const size of ["medium", "large"]) for (const [means, words] of [["humble", "plain stone chapel"], ["comfortable", "stone chapel"], ["grand", "richly built chapel"]]) {
    const kinds = placeFromBrief({ kind: "castle", size, means, seed: 1 }).buildings.map(b => b.kind); assert.ok(kinds.includes(words) && !kinds.some(k => /temple/.test(k)), `${size} ${means}: ${kinds.join(", ")}`); }
  const p = placeFromBrief({ kind: "temple", size: "large", means: "comfortable", seed: 1, beneath: "crypt" }), under = p.floors.find(f => f.outside === "rock");
  for (const words of [countPrompt(p, under), lookPrompt(p, under)]) assert.match(words.split("\n")[0], /battle map of a crypt under/);
  const g = placeFromBrief({ kind: "burial", size: "small", means: "humble", seed: 1 }); assert.match(countPrompt(g, g.floors[0]), /Zone 0, the open ground, the whole picture:/);
});
console.log(`holy places tests: ${n} passed, ${fails.length} failed in ${Math.round((Date.now() - t0) / 1000)} s`); if (fails.length) { console.log(fails.join("\n")); process.exitCode = 1; }
