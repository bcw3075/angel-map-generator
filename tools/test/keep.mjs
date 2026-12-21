/* Tests for the keep (a tower house in its walled yard, scripts/keep.mjs): node tools/test/keep.mjs
   Every means, condition and layout number 1 to 8 builds; the tower has one way in from outside, where the plan puts it; the spiral
   serves every level on the same squares; every room on every level is reached; the living rooms have a fire, a light and a window; the
   fires stand one over another on one wall under one stack; the top has its walk, its caphouse and the tower's one gabled roof; beds and
   stalls never fall as the means rise; the yard's things stand in the yard, outside the buildings; no piece overlaps another or blocks
   a door; a brief gives the same place twice. ONLY='<regex>' runs the tests whose names match. */
import assert from "node:assert/strict";
import { placeFromBrief, briefProblems } from "../../scripts/brief.mjs";
import { furnishProblems } from "../../scripts/furnish.mjs";
import { problems, openingSquares, useZones } from "../../scripts/place.mjs";
import { kindOf } from "../../scripts/catalog.mjs";
import { standsUp } from "../../scripts/keep.mjs";

const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
let n = 0; const fails = [];
const t = (name, f) => { if (ONLY && !ONLY.test(name)) return; try { f(); n++; } catch (e) { fails.push(name); console.log(`FAIL ${name}\n  ${String(e.message).split("\n").slice(0, 6).join("\n  ")}`); } };

const MEANS = ["humble", "comfortable", "grand"], CONDITIONS = ["kept", "worn", "abandoned", "crumbling", "fallen"], SEEDS = [1, 2, 3, 4, 5, 6, 7, 8];
const cache = new Map();
const build = b => { const k = JSON.stringify(b); if (!cache.has(k)) cache.set(k, placeFromBrief(b)); return cache.get(k); };
const brief = (means, condition, seed, size = "small") => ({ kind: "keep", size, means, condition, seed });
const each = (conds, f) => { for (const means of MEANS) for (const condition of conds) for (const seed of SEEDS) f(build(brief(means, condition, seed)), brief(means, condition, seed)); };
const hits = (a, b, m = 0.01) => a.x < b.x + b.w - m && b.x < a.x + a.w - m && a.y < b.y + b.h - m && b.y < a.y + a.h - m;
const inside = (p, r) => p.x >= r.x - 0.01 && p.y >= r.y - 0.01 && p.x + p.w <= r.x + r.w + 0.01 && p.y + p.h <= r.y + r.h + 0.01;
const tag = b => `${b.means} ${b.condition} ${b.seed}`;
const LIVED = ["kept", "worn"];

t("kp-1 every means, condition and layout number 1 to 8 builds, with no problem the checks find", () => {
  each(CONDITIONS, (p, b) => {
    assert.deepEqual(briefProblems(p), [], tag(b));
    assert.deepEqual(furnishProblems(p), [], tag(b));
  });
});

t("kp-2 medium and large keeps build too (the small tower house for now)", () => {
  for (const size of ["medium", "large"]) for (const means of MEANS) for (const seed of [1, 2]) {
    const p = build(brief(means, "kept", seed, size)), s = build(brief(means, "kept", seed));
    assert.deepEqual(furnishProblems(p), [], `${size} ${means} ${seed}`);
    assert.equal(p.floors.length, s.floors.length, `${size} ${means} ${seed}: as many levels as the small one`);
  }
});

t("kp-3 the tower has exactly one way in from outside: the first floor's door up the timber stair (humble), the ground's door in the angle (comfortable, grand)", () => {
  each(CONDITIONS, (p, b) => {
    const outer = p.floors.flatMap(f => f.openings.filter(o => o.front && o.bld === "tower" && ["door", "gap"].includes(o.kind)).map(o => ({ f: f.id, o })));
    const ruin = ["crumbling", "fallen"].includes(b.condition);
    if (ruin) { assert.ok(p.floors[0].openings.some(o => o.keepBreach), `${tag(b)}: a ruin is entered by its breach`); return; }
    assert.equal(outer.length, 1, `${tag(b)}: ${outer.map(x => x.f).join(", ")}`);
    assert.equal(outer[0].f, b.means === "humble" ? "upper" : "ground", tag(b));
    /* (in the tower's outside face: the square beyond it no room of the tower's but the timber landing, the one within it the entrance lobby) */
    const fl = p.floors.find(f => f.id === outer[0].f), sq = openingSquares(outer[0].o).map(s => fl.rooms.find(r => r.bld === "tower" && hits(s, r)));
    assert.ok(sq.some(r => !r || r.purpose === "stairhead") && sq.some(r => r?.purpose === "lobby"), `${tag(b)}: the door is in the tower's outside face, into the lobby`);
    /* its yett just inside it */
    assert.ok(p.floors.find(f => f.id === outer[0].f).openings.some(o => o.kind === "portcullis" && o.bld === "tower"), `${tag(b)}: the yett`);
  });
});

t("kp-4 the spiral serves every level on the same squares", () => {
  each(["kept", "abandoned"], (p, b) => {
    const sp = p.floors.map(f => f.pieces.find(q => q.kind === "spiral"));
    assert.ok(sp.every(Boolean), `${tag(b)}: a spiral on every level`);
    for (const q of sp) for (const k of ["x", "y", "w", "h"]) assert.ok(Math.abs(q[k] - sp[0][k]) < 0.01, `${tag(b)}: same squares`);
    const flights = p.stairs.filter(s => s.spiral);
    assert.equal(flights.length, p.floors.length - 1, `${tag(b)}: a turn between every two levels`);
    for (let i = 0; i + 1 < p.floors.length; i++) assert.ok(flights.some(s => s.lower === p.floors[i].id && s.upper === p.floors[i + 1].id), `${tag(b)}: ${p.floors[i].id} to ${p.floors[i + 1].id}`);
  });
});

t("kp-5 every room on every level is reached (over doors, gaps and stairs from outside or the stairs)", () => {
  each(CONDITIONS, (p, b) => { for (const f of p.floors) assert.deepEqual(problems(p, f).filter(x => /reached|no stairs|no front door/.test(x)), [], `${tag(b)} ${f.id}`); });
});

t("kp-6 every living room (hall, chambers, kitchen) has its fire, a light and a window or slit in its outside wall", () => {
  each(LIVED, (p, b) => {
    for (const f of p.floors) for (const r of f.rooms.filter(r => ["greathall", "bedroom", "kitchen"].includes(r.purpose))) {
      const mine = f.pieces.filter(q => inside(q, r));
      assert.ok(mine.some(q => q.kind === "hearth" || q.kind === "brazier"), `${tag(b)}: ${r.label} has a fire`);
      assert.ok((f.lights ?? []).some(l => l.x >= r.x && l.x <= r.x + r.w && l.y >= r.y && l.y <= r.y + r.h), `${tag(b)}: ${r.label} has a light`);
      /* a window in its own wall (a slit or a small window straight through), or at the end of a window seat's recess off it */
      const near = { x: r.x - 1.01, y: r.y - 1.01, w: r.w + 2.02, h: r.h + 2.02 };
      assert.ok(f.openings.some(o => o.kind === "window" && [o.a, o.b].every(([x, y]) => x >= near.x && x <= near.x + near.w && y >= near.y && y <= near.y + near.h)), `${tag(b)}: ${r.label} has a window`);
    }
  });
});

t("kp-7 the fires stand one over another on the north wall (west to east as laid), under the one stack that rises past every level", () => {
  each(["kept"], (p, b) => {
    const fires = p.floors.flatMap(f => f.pieces.filter(q => q.kind === "hearth" && q.bld === "tower"));
    assert.ok(fires.length >= (b.means === "humble" ? 2 : 4), tag(b));
    assert.equal(new Set(fires.map(q => q.y.toFixed(2))).size, 1, `${tag(b)}: every fire against one wall`);
    const stacks = p.floors.map(f => f.pieces.filter(q => q.kind === "chimney" && q.bld === "tower"));
    assert.ok(stacks.every(s => s.length === 1), `${tag(b)}: one stack on every level`);
    const st = stacks.at(-1)[0];
    for (const q of fires) assert.ok(q.x < st.x + st.w && st.x < q.x + q.w, `${tag(b)}: ${q.id} under the stack`);
  });
});

t("kp-8 the top level has the walk round the wall's thickness, the caphouse over the spiral and the tower's one gabled roof", () => {
  each(["kept", "abandoned"], (p, b) => {
    const top = p.floors.at(-1);
    assert.ok(top.rooms.some(r => r.purpose === "thwalk" && r.open), `${tag(b)}: the walk`);
    const cap = top.rooms.filter(r => r.purpose === "caphouse"); assert.equal(cap.length, 1, `${tag(b)}: one caphouse`);
    assert.ok(top.pieces.some(q => q.kind === "spiral" && inside(q, cap[0])), `${tag(b)}: the spiral's head in the caphouse`);
    assert.ok(top.walls.some(w => w.kind === "parapet"), `${tag(b)}: a parapet`);
    const main = (top.roofs ?? []).filter(r => r.bld === "tower" && r.form === "gable" && /the tower's own/.test(r.label));
    assert.equal(main.length, 1, `${tag(b)}: one gabled roof of the tower's own`);
  });
});

t("kp-9 beds and stalls never fall as the means rise (humble, comfortable, grand)", () => {
  for (const seed of SEEDS) {
    const count = (means, kind) => build(brief(means, "kept", seed)).floors.reduce((s, f) => s + f.pieces.filter(q => q.kind === kind).length, 0);
    for (const kind of ["bed", "stall"]) { const c = MEANS.map(m => count(m, kind)); assert.ok(c[0] <= c[1] && c[1] <= c[2], `${kind} ${c} (layout ${seed})`); }
    const stalls = m => build(brief(m, "kept", seed)).floors[0].pieces.filter(q => q.kind === "stall" && /^stall-/.test(q.id)).length;
    assert.deepEqual(MEANS.map(stalls), [2, 3, 4], `horse stalls by means (layout ${seed})`);
  }
});

t("kp-10 the yard's things stand inside the yard wall and outside every building", () => {
  each(CONDITIONS, (p, b) => {
    const g = p.floors[0], Y = p.keep.yard;
    for (const q of g.pieces.filter(q => /^yard-/.test(q.id) && !/^yard-(shrub|tree)|^yard-gate|^yard-walk/.test(q.id))) {
      assert.ok(inside(q, Y), `${tag(b)}: ${q.id} in the yard`);
      for (const bl of p.buildings) assert.ok(!hits(q, bl.box), `${tag(b)}: ${q.id} outside ${bl.id}`);
      for (const r of g.rooms) assert.ok(!hits(q, r), `${tag(b)}: ${q.id} outside ${r.id}`);
    }
    for (const id of ["yard-well", "yard-woodpile", "yard-muck", "yard-trough", "yard-garden", "yard-bench"]) assert.ok(g.pieces.some(q => q.id === id), `${tag(b)}: ${id}`);
  });
});

t("kp-11 no standing piece overlaps another, and none stands in a doorway's squares (a door, a gap, the yett)", () => {
  each(["kept", "abandoned", "crumbling"], (p, b) => {
    for (const f of p.floors) {
      const st = f.pieces.filter(q => standsUp(q) && !q.stair && !kindOf(q).outside);
      const same = (a, c) => (a.group && a.group === c.group) || a.part === c.id || c.part === a.id || (a.part && a.part === c.part);
      for (let i = 0; i < st.length; i++) for (let j = i + 1; j < st.length; j++) if (!same(st[i], st[j])) assert.ok(!hits(st[i], st[j], 0.02), `${tag(b)} ${f.id}: ${st[i].id} on ${st[j].id}`);
      for (const o of f.openings.filter(o => ["door", "gap", "portcullis"].includes(o.kind))) for (const s of openingSquares(o)) for (const q of st) assert.ok(!hits(q, s, 0.02), `${tag(b)} ${f.id}: ${q.id} in ${o.label}`);
      /* and each standing piece's clear floor is free of the others */
      for (const q of st) for (const z of useZones(q)) for (const o of st) if (o !== q && !same(o, q) && f.rooms.some(r => inside(q, r) && hits(z, r))) assert.ok(!hits(o, z, 0.02) || !f.rooms.some(r => inside(o, r) && inside(q, r)), `${tag(b)} ${f.id}: ${o.id} in ${q.id}'s clear floor`);
    }
  });
});

t("kp-12 a brief gives the same place twice, byte for byte", () => {
  for (const means of MEANS) for (const condition of ["kept", "crumbling"]) for (const seed of [1, 2]) {
    const a = JSON.stringify(placeFromBrief(brief(means, condition, seed))), c = JSON.stringify(placeFromBrief(brief(means, condition, seed)));
    assert.equal(a, c, `${means} ${condition} ${seed}`);
  }
});

t("kp-13 the levels by means: four to the humble tower, five to the others; the yard wall's walk and gate by means", () => {
  for (const seed of [1, 2]) {
    const [h, c, g] = MEANS.map(m => build(brief(m, "kept", seed)));
    assert.deepEqual([h, c, g].map(p => p.floors.length), [4, 5, 5]);
    const walks = p => (p.floors.find(f => f.id === "upper")?.rooms ?? []).filter(r => r.purpose === "walk");
    assert.equal(walks(h).length, 0, "humble: a low yard wall with no walk");
    assert.ok(walks(c).length >= 1 && walks(g).length > walks(c).length, "the walk on the gate side (comfortable), right round (grand)");
    assert.ok(g.buildings.some(b => b.id === "gate"), "grand: a small gate tower");
    assert.ok(!h.buildings.some(b => b.id === "gate") && !c.buildings.some(b => b.id === "gate"));
  }
});

console.log(fails.length ? `keep tests: ${n} passed, ${fails.length} failed` : `keep tests: all ${n} passed`);
process.exit(fails.length ? 1 : 0);
