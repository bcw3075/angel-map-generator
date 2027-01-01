/* Tests of what the build window asks and says (scripts/window.mjs, its pure half): node tools/test/window.mjs
   The grid test walks every kind, size, means, condition, floor and cellar pick: what the window holds is what the brief builds. The window
   itself, in a real page: tools/test/windowpage.mjs (by hand, it needs a browser). */
import assert from "node:assert/strict";
import { boot, fresh } from "./standin.mjs";
boot(); fresh();
const { formFor, floorsFor, ASKS, costKey, costWords, freeSpot, filledWords, CSS } = await import("../../scripts/window.mjs");
const { BUILDINGS, SIZES, MEANS, CONDITIONS, normalBrief, placeFromBrief } = await import("../../scripts/brief.mjs");
const { ENTRANCES } = await import("../../scripts/crypt.mjs"), { SETTLEMENTS } = await import("../../scripts/surroundings.mjs"), { paintCount } = await import("../../scripts/frame.mjs");
const SIZE_KEYS = Object.keys(SIZES);

let n = 0; const fails = [];
const t = (name, f) => { try { f(); n++; } catch (e) { fails.push(name); console.log(`FAIL ${name}\n  ${String(e.message).split("\n").slice(0, 8).join("\n  ")}`); } };
const HELD = { kind: "house", size: "medium", means: "humble", condition: "kept", entrance: "house", seed: 1, upper: 0, cellar: false, stand: "none", power: "water", faith: "", gate: "shut", settlement: "", road: false, painter: "paid", onepicture: false, fresh: false, words: "" };
const form = (w, ctx) => formFor({ ...HELD, ...w }, { price: 0.034, ...ctx }), shown = F => Object.keys(F.show).filter(k => F.show[k]).sort();
const EVERY = ["country", "size", "means", "condition", "floors", "settlement", "road", "stand", "seed"];

t("wn-1 only the questions that fit the kind are asked: way in, power, faith, gate and the one picture where they mean something, and nothing but the layout number for a fixed test building", () => {
  const extra = { crypt: ["entrance"], mill: ["power"], temple: ["faith", "beneath"], chapel: ["faith", "serves"], shrine: ["faith", "beside"], burial: ["faith"], house: ["household"], farm: ["household", "grows"], smithy: ["household"], shop: ["household"], tavern: ["household"], castle: ["faith", "gate"] };
  for (const k of Object.keys(BUILDINGS)) assert.deepEqual(shown(form({ kind: k, painter: "practice" })), [...EVERY, ...(extra[k] ?? [])].filter(q => q !== "country" || !["castle", "keep"].includes(k)).sort(), k);
  assert.ok(!form({ kind: "crypt", entrance: "none" }).show.country, "a crypt with nothing above ground has no walls to choose");
  assert.ok(form({ kind: "castle", size: "small" }).show.onepicture); assert.ok(!form({ kind: "castle", size: "small", painter: "none" }).show.onepicture); assert.ok(!form({ kind: "castle", onepicture: true }).values.onepicture);
  assert.equal(form({ kind: "castle" }).labels.faith, "Chapel's faith"); assert.equal(form({ kind: "temple" }).labels.faith, "Faith");
  for (const k of ["smithy", "house", "shop"]) assert.deepEqual(shown(form({ kind: `fixed:${k}`, painter: "none", stand: "click" })), ["seed"]);
  assert.deepEqual(shown(form({ kind: "fixed:hand", painter: "none" })), []); assert.equal(form({ kind: "fixed:house", stand: "click" }).values.stand, "none"); assert.ok(!form({}, { sheet: false }).show.stand);
});

t("wn-19 an old road post is asked only its state, its layout number and where it stands; its floors are said to be its own, and what the window holds is what is built", () => {
  const F = form({ kind: "roadpost", condition: "crumbling", size: "large", means: "grand", upper: 2, settlement: "city" }); assert.deepEqual(shown(F), ["condition", "floors", "fresh", "seed", "stand"]);
  assert.deepEqual(F.options.condition.map(([k]) => k), ["kept", "abandoned", "crumbling", "fallen"]); assert.match(F.hints.seed, /Even numbers turn the plan round/); assert.ok(!/undefined|NaN/.test(JSON.stringify([F.hints, F.labels])));
  for (const condition of ["kept", "abandoned", "crumbling", "fallen"]) { const v = form({ kind: "roadpost", condition }).values, b = normalBrief(v); for (const k of ["kind", "condition", "seed"]) assert.equal(String(v[k]), String(b[k]), k); assert.equal(paintCount(placeFromBrief(b)).checked, 2); }
});
t("wn-18 a camp is asked only what a camp has: its shelters, fire, back, watch and wood; an empty one no fire and no watch; it costs one picture", () => {
  const F = form({ kind: "camp", upper: 2, cellar: true, settlement: "city" }); assert.deepEqual(shown(F), ["back", "condition", "fire", "fresh", "means", "seed", "size", "stand", "watch", "woods"]); assert.equal(F.labels.means, "Shelters"); assert.deepEqual([F.values.upper, F.values.cellar, F.hints.settlement, F.offers.instead], [0, false, "", null]);
  assert.deepEqual(F.options.condition.map(([k]) => k), ["kept", "abandoned"]); assert.match(F.options.means[0][1], /lean-tos/); assert.match(F.hints.size, /About ten sleep there/); const E = form({ kind: "camp", condition: "abandoned" }); assert.ok(!E.show.fire && !E.show.watch && E.show.back);
  assert.match(form({ kind: "camp", watch: "watched" }).hints.watch, /for you alone/); assert.match(F.hints.painter, /painted whole, once/); assert.ok(!/checked/.test(F.hints.painter));
  for (const size of Object.keys(SIZES)) for (const condition of ["kept", "abandoned"]) for (const watch of ["none", "watched"]) { const v = form({ kind: "camp", size, condition, watch, fire: "cold", back: "bank" }).values, b = normalBrief(v); for (const k of ["kind", "size", "means", "condition", "back", "woods"]) assert.equal(String(v[k]), String(b[k]), k); }
});

t("wn-2 whatever is held, the window's own values are what the brief builds, and each is one of the choices shown and not greyed", () => {
  let seen = 0;
  for (const kind of Object.keys(BUILDINGS)) for (const size of Object.keys(SIZES)) for (const means of Object.keys(MEANS)) for (const condition of Object.keys(CONDITIONS)) for (const upper of [0, 1, 2]) for (const cellar of [false, true]) {
    const F = form({ kind, size, means, condition, upper, cellar }), v = F.values, b = normalBrief({ ...v, frames: true }), K = BUILDINGS[kind], at = JSON.stringify({ kind, size, means, condition, upper, cellar }), own = (K.castle || K.keep) && !CONDITIONS[b.condition].ruin; seen++;
    for (const f of ["kind", "size", "means", "condition", ...(own ? [] : ["upper", "cellar"])]) assert.equal(v[f], b[f], `${at}: ${f}`);
    if (own) assert.deepEqual([v.upper, v.cellar], [0, false], at);
    for (const f of ["size", "means", "condition", "upper"]) { const o = F.options[f].find(([k]) => k === String(v[f])); assert.ok(o && !o[2], `${at}: ${f} ${v[f]} isn't offered`); }
    if (F.plain.upper == null) assert.ok(F.options.upper.filter(o => !o[2]).length > 1, `${at}: a choice of one`);
    for (const h of Object.values(F.hints)) { assert.doesNotMatch(h, /undefined|\[object/, at); assert.ok(h.length <= 170, `${at}: a paragraph: ${h}`); }
  }
  assert.ok(seen > 1500, `${seen}`);
});

t("wn-3 a pick made for one kind is still held after another kind that can't have it", () => {
  const w = { ...HELD, kind: "house", upper: 2, cellar: true, condition: "kept" };
  assert.deepEqual([formFor({ ...w, kind: "crypt" }).values.upper, formFor({ ...w, kind: "crypt" }).values.condition], [0, normalBrief({ ...w, kind: "crypt" }).condition]);
  assert.deepEqual([formFor(w).values.upper, formFor(w).values.cellar, w.upper], [2, true, 2]);
});

t("wn-4 the floors are said in words where there is no choice, with why", () => {
  const f = w => { const F = form(w); return [F.plain.upper, F.plain.cellar, F.hints.floors].filter(Boolean).join(" | "); };
  assert.match(f({ kind: "castle", settlement: "city" }), /^Its own: cells/); assert.match(f({ kind: "castle", settlement: "village", size: "small" }), /^Its own: two storeys/); assert.match(f({ kind: "castle", size: "large" }), /^Its own: a pit prison, two storeys/); assert.match(f({ kind: "keep" }), /^Its own: vaults/); assert.match(f({ kind: "tower" }), /^Two upper floors, no cellar \| A guard tower is always this high/);
  assert.match(f({ kind: "temple" }), /^No upper floors or cellar$/); assert.match(f({ kind: "mill" }), /No cellar \| A mill has at least one upper floor and never a cellar\./); assert.match(f({ kind: "inn" }), /^An inn has at least one upper floor\.$/);
  assert.match(f({ kind: "house", condition: "crumbling" }), /No upper floors \| A ruin's upper floors fell in\.$/); assert.match(f({ kind: "crypt" }), /^The crypt, under its tomb house$/); assert.equal(f({ kind: "house" }), "");
  assert.match(form({ kind: "castle" }).hints.settlement, /row of cells/); assert.match(form({ kind: "castle", settlement: "alone" }).hints.settlement, /row of cells/);
  /* (0.19.0: a trade's upper floors stand over its home's range, so every size and layout number has room for two) */
  for (const kind of ["smithy", "shop", "tavern"]) for (const size of SIZE_KEYS) assert.ok(form({ kind, size, means: "humble" }).options.upper.every(o => !o[2]), `${kind} ${size}: an upper floor greyed`);
  const keep = form({ kind: "keep", size: "large" }); assert.equal(keep.values.size, "medium"); assert.match(keep.options.size.at(-1)[1], /not built yet/); assert.ok(keep.options.size.at(-1)[2]);
  assert.ok(form({ kind: "castle" }).options.condition.filter(o => CONDITIONS[o[0]].ruin).every(o => o[2]));
});

t("wn-5 the painter: four choices, a practice run and no painting never offer fresh paint, a draft says how the PC's painter stands", () => {
  assert.deepEqual(form({}).options.painter.map(o => o[0]), ["none", "practice", "draft", "paid"]); assert.match(form({}).options.painter[3][1], /about 3.5 cents a picture/);
  for (const [p, on] of [["none", false], ["practice", false], ["draft", true], ["paid", true]]) { const F = form({ painter: p, fresh: true }); assert.equal(F.show.fresh, on); assert.equal(F.values.fresh, on); assert.equal(F.bright, p === "paid"); assert.equal(!!F.dot, p === "draft"); }
  assert.deepEqual(form({ painter: "draft" }, { draft: { state: "ready", round: 7 } }).dot, { ready: true, words: "PC painter ready" }); assert.match(form({ painter: "draft" }, { draft: { state: "away" } }).hints.painter, /shows its plain photograph if it doesn't come/);
  assert.match(form({ painter: "draft" }, { draft: {} }).dot.words, /not seen yet/); assert.equal(form({ painter: "gold" }).values.painter, "paid");
});

t("wn-6 the place: nothing to say until one is picked, then what to do, or what is in the way", () => {
  assert.match(form({}).hints.stand, /overland map/); assert.deepEqual([form({}).blocks, form({ stand: "click" }).blocks, form({ stand: "party" }, { sheet: false, party: false }).blocks], [{}, {}, {}]); assert.ok(form({ stand: "click" }, { onSheet: false }).blocks.stand && form({ stand: "party" }, { party: false }).blocks.stand); assert.match(form({ stand: "click" }).hints.stand, /^Press Build, then click the spot/); assert.match(form({ stand: "click" }, { onSheet: false }).hints.stand, /^Open an overland sheet/); assert.match(form({ stand: "party" }, { party: false }).hints.stand, /isn't on an overland sheet/);
});

t("wn-7 the cost: in words, and the same for every pick the cost's key leaves out", () => {
  assert.equal(costWords({ dollars: 0.41, mostDollars: 0.59 }), "about 41 cents, at most 59 cents"); assert.equal(costWords({ dollars: 0.01, mostDollars: 2.4 }), "about 1 cent, at most $2.40"); assert.equal(costWords({ dollars: 0.996, mostDollars: 1 }), "about $1.00, at most $1.00"); assert.equal(costWords({ dollars: 0.09, mostDollars: 0.09 }), "about 9 cents");
  const count = v => JSON.stringify(paintCount(placeFromBrief({ ...v, frames: !v.onepicture })));
  for (const b of [{ kind: "house" }, { kind: "shop" }, { kind: "farm" }, { kind: "mill" }, { kind: "castle", size: "small" }, { kind: "temple" }]) {
    const base = form(b).values, was = count(base);
    for (const d of [{ seed: 4 }, { road: true }, { gate: "barred" }, ...Object.keys(SETTLEMENTS).map(settlement => ({ settlement }))]) { const v = form({ ...b, ...d }).values; if (b.kind === "castle" && ["largetown", "city"].includes(v.settlement)) { assert.notEqual(costKey(v), costKey(base), "0.16.0: cells are more to paint"); assert.notEqual(count(v), was); continue; }
      /* 0.18.0: a home's rooms and wings go by its settlement and layout number, so its key holds them */
      if (["house", "farm", "shop"].includes(b.kind) && (d.seed || (d.settlement && d.settlement !== base.settlement))) { assert.notEqual(costKey(v), costKey(base)); continue; }
      assert.equal(costKey(v), costKey(base)); assert.equal(count(v), was, `${b.kind} ${JSON.stringify(d)}`); }
  }
});

t("wn-15 a home's floors go by its household until a number is picked, said beforehand, and an unusual pick is told and kept", () => {
  const F = w => form({ upper: "", household: "small", ...w }), first = w => F(w).options.upper[0];
  assert.deepEqual(first({}), ["", "By the household (a sleeping loft)", false]); assert.equal(F({}).values.upper, ""); assert.equal(normalBrief(F({}).values).floorsBy, "household"); assert.equal(normalBrief(F({}).values).loft, true);
  assert.match(first({ household: "large" })[1], /an upper floor/); assert.match(first({ household: "large", settlement: "city" })[1], /two upper floors/); assert.match(first({ settlement: "smalltown" })[1], /an upper floor/);
  assert.equal(F({ kind: "farm", size: "small", grows: "mixed" }).hints.grows, "With a threshing barn, a lean-to for the beasts on its end."); assert.equal(F({ kind: "farm", size: "large", grows: "hay" }).values.grows, "hay"); assert.equal(F({ kind: "farm", grows: "gold" }).values.grows, "mixed");
  const own = F({ upper: 2 }); assert.equal(own.values.upper, 2); assert.equal(normalBrief(own.values).floorsBy, "gm"); assert.match(own.hints.floors, /^A small family in the country usually has a sleeping loft\. Built with two upper floors, as you picked\.$/);
  assert.equal(F({ upper: 1, household: "large" }).hints.floors, ""); assert.match(F({ kind: "farm", size: "large" }).hints.household, /and for 4 farm hands/);
  /* (live test 0.18.0: "Beds for 8 to 10" beside "No upper floor", in a house with beds for four) */
  assert.equal(F({ household: "large", upper: 0 }).hints.household, "8 to 10 people. With no upper floor there may not be a bed for everyone."); assert.match(F({ household: "large", upper: 0, means: "comfortable" }).hints.household, /^8 to 10 people, and a servant\. With/); assert.match(F({ household: "large", upper: 1 }).hints.household, /^Beds for 8 to 10/);
  assert.equal(form({ kind: "smithy", upper: "" }).values.upper, "", "0.19.0: a trade's home goes by its household too"); assert.equal(form({ kind: "inn", upper: "" }).values.upper, 1); assert.ok(F({ condition: "fallen" }).show.household && /sets the plan/.test(F({ condition: "fallen" }).hints.household)); assert.equal(F({ condition: "fallen" }).values.upper, 0);
});

t("wn-16 an inn where none belongs is offered as a tavern by a button, and nothing is offered where the pick is usual, where a tavern isn't either, or before a settlement is picked", () => {
  const offer = w => form(w).offers.instead;
  assert.deepEqual(offer({ kind: "inn", settlement: "village" }), { kind: "tavern", words: "Make it a tavern instead" });
  for (const w of [{ kind: "inn", settlement: "village", road: true }, { kind: "inn", settlement: "city" }, { kind: "inn", settlement: "" }, { kind: "inn", settlement: "alone" }, { kind: "tavern", settlement: "village" }, { kind: "house", settlement: "village" }, { kind: "temple", settlement: "smalltown" }]) assert.equal(offer(w) ?? null, null, JSON.stringify(w));
  const made = form({ kind: offer({ kind: "inn", settlement: "village" }).kind, settlement: "village" }); assert.equal(made.values.kind, "tavern"); assert.equal(made.offers.instead ?? null, null);
});

t("wn-8 it opens where it was left, never exactly over another window, and always on the screen", () => {
  const at = { size: { width: 520, height: 600 }, view: { width: 1600, height: 900 } };
  assert.deepEqual(freeSpot({ left: 100, top: 50 }, [], at), { left: 100, top: 50 }); assert.deepEqual(freeSpot({ left: 100, top: 50 }, [{ left: 104, top: 47 }], at), { left: 136, top: 86 });
  assert.deepEqual(freeSpot({ left: 5000, top: -80 }, [], at), { left: 1080, top: 0 }); assert.deepEqual(freeSpot({ left: 40, top: 40 }, [], { size: { width: 520, height: 1200 }, view: { width: 400, height: 900 } }), { left: 0, top: 0 });
});

t("wn-9 what a reading filled in is said as the form shows it: a castle's gate and own floors, a ruin's floors as they will be built, and what wasn't read", () => {
  const say = (values, r = {}) => filledWords({ values, unread: [], ...r }, form(values).values);
  const c = say({ kind: "castle", size: "medium", means: "grand", condition: "kept", upper: 0, cellar: false, gate: "barred" }); assert.match(c, /the gate: barred/); assert.match(c, /its own floors/); assert.doesNotMatch(c, /no upper floor/);
  assert.match(say({ kind: "house", size: "small", means: "humble", condition: "crumbling", upper: 2, cellar: true }), /no upper floor, a cellar\.$/);
  assert.match(say({ kind: "mill", size: "small", means: "humble", condition: "kept", upper: 0, cellar: true, power: "wind" }, { unread: ["road"], notes: "No room out back." }), /wind power.*one upper floor, no cellar\. Not read, so left as it was: the road\. No room out back\.$/);
});

t("wn-10 the form scrolls inside the window with the Build bar below it, and the window uses Foundry's colours and no others", () => {
  assert.match(CSS, /\.dialog-content \{[^}]*max-height: calc\(100vh - \d+px\); overflow-y: auto/); assert.match(CSS, /\.form-footer \{ flex: 0 0 auto/); assert.doesNotMatch(CSS, /#[0-9a-f]{3,8}\b|rgba?\(|font-size: *\d/i);
  for (const rule of CSS.trim().split("\n")) assert.match(rule, /^\.amg-build/, "a rule that reaches other windows");
  assert.deepEqual(Object.keys(ASKS).filter(k => !Object.hasOwn(form({}).show, k)), []); assert.ok(Object.keys(ENTRANCES).length > 1);
});

console.log(fails.length ? `window tests: ${n} passed, ${fails.length} failed` : `window tests: all ${n} passed`);
process.exit(fails.length ? 1 : 0);
