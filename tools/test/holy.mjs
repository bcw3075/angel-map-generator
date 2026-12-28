/* Tests of the holy places and the dead's (0.22.0): the Faith list, the crypt's stairs and piers, burial grounds, shrines, chapels and the crypt under
   a great temple: node tools/test/holy.mjs    No packages. ONLY='<regex>' runs the tests whose names match. The faiths here are invented. */
import assert from "node:assert/strict";
import { placeFromBrief, normalBrief, briefProblems, BUILDINGS, SIZES, MEANS } from "../../scripts/brief.mjs";
import { faithOf, faithsOf, faithFields, pickForm, BODIES, BESIDES } from "../../scripts/faiths.mjs";
import { problems, paintPrompt, forPainter } from "../../scripts/place.mjs";
import { furnishProblems } from "../../scripts/furnish.mjs";
import { framesOf, surroundPrompt, yardOnly } from "../../scripts/frame.mjs";
import { FLIGHT } from "../../scripts/floors.mjs";
import { ENTRANCES } from "../../scripts/crypt.mjs";
import { pierSquares, VAULT_SPAN } from "../../scripts/posts.mjs";
import { SETTLEMENTS } from "../../scripts/surroundings.mjs";
import * as R from "../critic/real-places.mjs";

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
t("hg-6 a crypt's stairs are two squares wide at every means and way in, on the same squares on both levels; a wide vault has its piers, a narrow one none", () => { let vaults = 0;
  for (const size of SZ) for (const means of MN) for (const entrance of Object.keys(ENTRANCES)) for (const seed of [1, 2, 3]) {
    const p = build({ kind: "crypt", size, means, entrance, seed, condition: "tended" }), tag = `${size} ${means} ${entrance} ${seed}`, c = p.floors.find(f => f.outside === "rock"), hall = c.rooms.find(r => r.purpose === "crypthall");
    assert.deepEqual(R.waysDown(p), [], tag); assert.deepEqual(R.spans(p), [], tag);
    const foot = c.openings.filter(o => o.pair === "stair-foot"); assert.equal(foot.length, 2, `${tag}: the archway at the foot`);
    if (entrance === "house" && means === "humble") { const h = p.floors[0].rooms[0]; assert.deepEqual([h.w, h.h], [6, 5], tag); }
    for (const r of c.rooms) { const piers = c.pieces.filter(q => q.kind === "pillar" && q.x >= r.x && q.x < r.x + r.w && q.y >= r.y && q.y < r.y + r.h);
      if (Math.min(r.w, r.h) <= VAULT_SPAN) { assert.equal(piers.length, 0, `${tag}: ${r.label}`); continue; }
      vaults++; assert.ok(piers.length >= 8 && piers.every(q => q.bears && q.w === 1), tag);
      for (const o of c.openings.filter(o => o.pair === "hall-arch")) assert.ok(!piers.some(q => q.y === Math.min(o.a[1], o.b[1])), `${tag}: a pier in the archway's row`); }
    assert.ok(c.pieces.some(q => q.kind === "sarcophagus" && q.x > hall.x), `${tag}: the hall's tomb`);
  }
  assert.ok(vaults >= 4, `${vaults} wide vaults seen`);
  for (const n of [12, 14, 16, 18]) { const s = pierSquares(n); assert.deepEqual(s, s.map(v => n - 1 - v).reverse()); assert.ok(!s.includes(n / 2) && !s.includes(n / 2 - 1)); assert.ok(s.every((v, i) => !i || v - s[i - 1] <= 4), `${n}: ${s}`); }
  assert.equal(FLIGHT, 3);
});
t("hg-8 where a holy place or the dead's stands is in the GM's name and in no painter's words", () => {
  const word = { alone: "lonely", village: "village", smalltown: "town", largetown: "town", city: "city" };
  for (const kind of ["temple", "crypt"]) for (const settlement of Object.keys(SETTLEMENTS)) for (const [i, size] of SZ.entries()) {
    const p = build({ kind, size, means: MN[i], settlement, condition: ["kept", "abandoned", "kept"][i] }); assert.match(p.name, new RegExp(`\\b${word[settlement]}\\b`), p.name);
    assert.doesNotMatch(painted(p), /\b(village|town|city|lonely|catacomb)\b|wayside chapel/i, p.name); }
  assert.match(build({ kind: "temple", size: "large", means: "grand", settlement: "city" }).name, /^Large richly built city temple \(/); assert.match(build({ kind: "crypt", size: "small", means: "humble", condition: "abandoned" }).name, /^Abandoned small lonely family tomb /);
});
console.log(`holy places tests: ${n} passed, ${fails.length} failed in ${Math.round((Date.now() - t0) / 1000)} s`); if (fails.length) { console.log(fails.join("\n")); process.exitCode = 1; }
