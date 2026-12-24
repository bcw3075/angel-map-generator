/* Tests for the keep (a tower house in its walled yard, scripts/keep.mjs): node tools/test/keep.mjs
   Every means, condition and layout number 1 to 8 builds; the tower has one way in from outside, where the plan puts it; the spiral
   serves every level on the same squares; every room on every level is reached; the living rooms have a fire, a light and a window; the
   fires stand one over another on one wall under one stack; the top has its walk, its caphouse and the tower's one gabled roof; beds and
   stalls never fall as the means rise; the yard's things stand in the yard, outside the buildings; no piece overlaps another or blocks
   a door; every lean-to is closed in its own frame; a brief gives the same place twice. ONLY='<regex>' runs the tests whose names match. */
import assert from "node:assert/strict";
import { placeFromBrief, briefProblems } from "../../scripts/brief.mjs";
import { furnishProblems } from "../../scripts/furnish.mjs";
import { problems, openingSquares, useZones, paintPrompt, forPainter, PROMPT_MAX, standing } from "../../scripts/place.mjs";
import { framesOf, framed, surroundPrompt, yardOnly, draftFacts, yardOwners, layOf, layAlpha } from "../../scripts/frame.mjs";
import { cullingFloors } from "../../scripts/castle.mjs";
import { foundryWalls } from "../../scripts/place.mjs";
import { wallsInAFight } from "../../scripts/fight.mjs";
import { voteFacts } from "../../scripts/vote.mjs";
import { kindOf } from "../../scripts/catalog.mjs";
import { doorSquaresOut, standsUp } from "../../scripts/keep.mjs";
import { stairRegions } from "../../scripts/writer.mjs";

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

t("kp-2 a large keep builds too (the small tower house for now)", () => {
  for (const size of ["large"]) for (const means of MEANS) for (const seed of [1, 2]) {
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

t("kp-7 the fires stand one over another on one wall, under the one stack that rises past every level", () => {
  each(["kept"], (p, b) => {
    const fires = p.floors.flatMap(f => f.pieces.filter(q => q.kind === "hearth" && q.bld === "tower"));
    assert.ok(fires.length >= (b.means === "humble" ? 2 : 4), tag(b));
    assert.equal(new Set(fires.map(q => q.face)).size, 1, `${tag(b)}: every fire on one wall`);
    const mid = q => ["n", "s"].includes(q.face) ? q.x + q.w / 2 : q.y + q.h / 2, across = q => ["n", "s"].includes(q.face) ? "x" : "y";
    const stacks = p.floors.map(f => f.pieces.filter(q => q.kind === "chimney" && q.bld === "tower"));
    assert.ok(stacks.every(s => s.length === 1), `${tag(b)}: one stack on every level`);
    const st = stacks.at(-1)[0];
    for (const q of fires) { const k = across(q), l = k === "x" ? "w" : "h"; assert.ok(q[k] < st[k] + st[l] && st[k] < q[k] + q[l], `${tag(b)}: ${q.id} under the stack`);
      assert.ok(Math.abs(mid(q) - (st[k] + st[l] / 2)) < 0.3, `${tag(b)}: ${q.id} centred under the stack (T1-21)`); }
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
            for (const r of g.rooms) assert.ok(!hits(q, r), `${tag(b)}: ${q.id} outside ${r.id}`);
    }
    for (const id of [...(b.means === "grand" ? [] : ["yard-well"]), "yard-muck", ...(["crumbling", "fallen"].includes(b.condition) ? [] : ["yard-woodpile", "yard-trough", "yard-bench", ...(b.means === "grand" ? [] : ["yard-garden"])])]) assert.ok(g.pieces.some(q => q.id === id), `${tag(b)}: ${id}`);
  });
});

t("kp-11 no standing piece overlaps another, and none stands in a doorway's squares (a door, a gap, the yett)", () => {
  each(["kept", "abandoned", "crumbling"], (p, b) => {
    for (const f of p.floors) {
      const st = f.pieces.filter(q => standsUp(q) && !q.stair && !q.walled && !kindOf(q).outside);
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
    for (const p of [c, g]) { assert.ok(walks(p).length >= 1, "the walk on the gate side");
      const Y = p.keep.yard, B = p.keep.bar; assert.ok(walks(p).every(r => !/walk along/.test(r.label) || !hits(r, Y)) && (Y.w < B.w) !== (Y.h < B.h), "on the gate side only (T1-2)"); }
    assert.ok(g.buildings.some(b => b.id === "gate"), "grand: a small gate tower");
    assert.ok(!h.buildings.some(b => b.id === "gate") && !c.buildings.some(b => b.id === "gate"));
  }
});

/* ---------- the design review's findings (T1), each by its number ---------- */
const mid = q => [q.x + q.w / 2, q.y + q.h / 2], far = (a, b) => Math.hypot(mid(a)[0] - mid(b)[0], mid(a)[1] - mid(b)[1]);
const LEFT = ["abandoned"], RUIN = ["crumbling", "fallen"], ground = p => p.floors[0], up = (p, id) => p.floors.find(f => f.id === id);
const inRoom = (f, r) => f.pieces.filter(q => inside(q, r)), roomOf = (f, x, y) => f.rooms.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
const winAt = o => ({ x: (o.a[0] + o.b[0]) / 2, y: (o.a[1] + o.b[1]) / 2, w: 0, h: 0 });
const box = (o, sq = openingSquares(o)) => sq;
const gapOf = (a, b) => Math.hypot(Math.max(0, b.x - a.x - a.w, a.x - b.x - b.w), Math.max(0, b.y - a.y - a.h, a.y - b.y - b.h));
/* where the yard's gate lets in: the box of its leaves' squares and its passage */
const gateOf = p => { const g = ground(p), sq = g.openings.filter(o => o.pair === "yard-gate").flatMap(o => openingSquares(o)), B = p.keep.bar, r = g.rooms.filter(r => r.purpose === "gate"), all = [...sq.filter(s => hits(s, B)), ...r], x = Math.min(...all.map(s => s.x)), y = Math.min(...all.map(s => s.y));
  return { x, y, w: Math.max(...all.map(s => s.x + s.w)) - x, h: Math.max(...all.map(s => s.y + s.h)) - y }; };
/* a way two squares wide from the gate to within reach of a piece (steps of a quarter square, found apart from the generator's own) */
const wideWay = (p, to) => { const g = ground(p), Y = p.keep.yard, G = gateOf(p), solid = [...g.rooms.filter(r => r.purpose !== "gate"), ...g.pieces.filter(q => (standsUp(q) || q.stair || q.kind === "garden") && !["rubble", "weeds"].includes(q.kind) && hits(q, Y))];
  const free = c => c.x >= Math.min(Y.x, G.x) - 0.01 && c.y >= Math.min(Y.y, G.y) - 0.01 && c.x + 2 <= Math.max(Y.x + Y.w, G.x + G.w) + 0.01 && c.y + 2 <= Math.max(Y.y + Y.h, G.y + G.h) + 0.01 && (inside(c, Y)) && !solid.some(s => hits(c, s, 0.12));
  const seen = new Set(), q = []; for (let x = Y.x; x + 2 <= Y.x + Y.w; x += 0.25) for (let y = Y.y; y + 2 <= Y.y + Y.h; y += 0.25) { const c = { x, y, w: 2, h: 2 }; if (gapOf(c, G) < 0.8 && far(c, G) < 2.6 && free(c)) { q.push(c); seen.add(`${x},${y}`); } }
  while (q.length) { const c = q.pop(); if (gapOf(c, to) < 0.5) return true; for (const [dx, dy] of [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]]) { const n = { x: c.x + dx, y: c.y + dy, w: 2, h: 2 }, k = `${n.x},${n.y}`; if (!seen.has(k) && free(n)) { seen.add(k); q.push(n); } } }
  return false; };

t("kp-14 (T1-1) the tower's wall is solid stone a square thick, the yard wall a thin rough one, thick only under its walk", () => {
  each(CONDITIONS, (p, b) => {
    const g = ground(p); assert.ok(g.walls.some(w => w.kind === "barmkin"), `${tag(b)}: a thin yard wall`);
    assert.ok(g.rooms.some(r => r.solid && r.bld === "tower"), `${tag(b)}: solid masonry`);
    assert.equal(g.rooms.some(r => r.solid && !r.bld), b.means !== "humble", `${tag(b)}: a thick stretch only where there is a walk`);
  });
});

t("kp-15 (T1-2) a grand yard is a tower house's, not a castle's: about 19 by 14 inside, two clear squares between the tower and any lean-to", () => {
  each(["kept"], (p, b) => { const Y = p.keep.yard; assert.ok(Math.max(Y.w, Y.h) <= 19 && Math.min(Y.w, Y.h) <= 15, `${tag(b)}: ${Y.w}x${Y.h}`);
    if (b.means !== "grand") return; const g = ground(p), T = g.rooms.filter(r => r.bld === "tower"), L = g.rooms.filter(r => ["stable", "byre", "brewhouse", "bakehouse"].includes(r.id));
    for (const l of L) for (const r of T) assert.ok(!hits({ x: l.x - 2, y: l.y - 2, w: l.w + 4, h: l.h + 4 }, r), `${tag(b)}: ${l.id} by ${r.id}`); });
});

t("kp-16 (T1-4) the spiral is walled off from the rooms, with a door of its own on every level", () => {
  each(["kept", "abandoned"], (p, b) => { for (const f of p.floors) { assert.equal(f.openings.filter(o => o.spiral && ["door", "gap"].includes(o.kind)).length, 1, `${tag(b)} ${f.id}`); assert.ok(f.pieces.find(q => q.kind === "spiral").walled); } });
});

t("kp-17 (T1-5) a keep left empty looks it: no trodden paths, a dry trough, weeds, fallen gate leaves, toppled pieces; a ruin has broken yard walls and fans of stone", () => {
  each([...LEFT, ...RUIN], (p, b) => { const g = ground(p); assert.equal(p.yard.paths.length, 0, `${tag(b)}: paths`);
    assert.equal(g.pieces.filter(q => q.kind === "gateleaf").length, RUIN.includes(b.condition) ? 0 : 2, `${tag(b)}: the fallen leaves`); assert.ok(!g.openings.some(o => o.pair === "yard-gate" && o.kind === "door"), `${tag(b)}: the gate`);
    assert.ok(g.pieces.filter(q => q.kind === "weeds").length >= 3, `${tag(b)}: weeds`);
    const tr = g.pieces.find(q => q.id === "yard-trough"); if (tr) assert.match(tr.label, /dry/, tag(b));
    for (const q of g.pieces.filter(q => q.kind === "stall")) assert.match(q.label, /empty|rotted|wreck|broken|fallen/, `${tag(b)}: ${q.label}`);
    if (b.condition === "abandoned") assert.ok(p.floors.flatMap(f => f.pieces).filter(q => q.toppled).length >= 2, `${tag(b)}: toppled`);
    if (RUIN.includes(b.condition)) assert.ok(g.pieces.filter(q => q.kind === "scree").length >= 3, `${tag(b)}: fans of stone`); });
  each(LIVED, (p, b) => { assert.ok(p.yard.paths.length > 0, tag(b)); assert.ok(!p.floors.flatMap(f => f.pieces).some(q => q.toppled || ["weeds", "gateleaf", "scree"].includes(q.kind)), tag(b)); });
});

t("kp-18 (T1-6, T1-9) every hall has its long board with a bench either side, a settle, a cupboard and a chest or board for the household", () => {
  each(LIVED, (p, b) => { const f = up(p, "upper"), ids = f.pieces.map(q => q.id); for (const id of ["hall-board", "hall-board-bench-1", "hall-board-bench-2", "hall-settle", "hall-cupboard", "high-table"]) assert.ok(ids.includes(id), `${tag(b)}: ${id}`);
    const T = f.pieces.find(q => q.id === "hall-board"); assert.ok(Math.max(T.w, T.h) >= 3, `${tag(b)}: the board's length`);
    if (b.means === "humble") { assert.match(f.pieces.find(q => q.id === "thhall-hearth").label, /pot.*crane/); assert.ok(ids.includes("hall-water") && ids.includes("hall-chest")); } });
});

t("kp-19 (T1-7) on the chambers' level no room but a passage is walked through to reach another chamber", () => {
  each(["kept"], (p, b) => { const f = up(p, "fourth"); if (b.means === "humble") return; const guest = f.rooms.find(r => /guest/.test(r.label)), kids = f.rooms.find(r => r.kit === "thchild");
    assert.ok(f.rooms.some(r => r.purpose === "corridor"), `${tag(b)}: a passage`);
    for (const r of [guest, kids]) assert.ok(f.openings.filter(o => o.kind === "door" && !o.spiral).some(o => { const [a, c] = openingSquares(o).map(s => roomOf(f, s.x, s.y)); return [a, c].includes(r) && [a, c].some(q => q?.purpose === "corridor"); }), `${tag(b)}: ${r.label} off the passage`);
    assert.ok(!f.openings.some(o => o.kind === "door" && !o.spiral && [guest, kids].every(r => openingSquares(o).some(s => roomOf(f, s.x, s.y) === r))), `${tag(b)}: no door between them`); });
});

t("kp-20 (T1-8) the household has beds: the cook by the kitchen fire, the porter, the groom in the stable, the watch in a gate tower, a nurse", () => {
  const want = { humble: ["groom-pallet"], comfortable: ["kitchen-pallet", "porter-pallet", "groom-pallet", "maid-pallet", "nurse-bed"], grand: ["kitchen-pallet", "porter-pallet", "groom-pallet", "gate-pallet", "nurse-bed"] };
  each(LIVED, (p, b) => { const ids = p.floors.flatMap(f => f.pieces.map(q => q.id)); for (const id of want[b.means]) assert.ok(ids.includes(id), `${tag(b)}: ${id}`); });
});

t("kp-21 (T1-10) the hatch over the pit lies in the porter's closet, right over the pit's own", () => {
  each(["kept", "abandoned"], (p, b) => { if (b.means === "humble") return; const f = up(p, "upper"), h = f.pieces.find(q => q.id === "tower-pit-trap"), below = ground(p).pieces.find(q => q.id === "tower-pit-hatch");
    assert.equal(roomOf(f, ...mid(h)).kit, "thporter", tag(b)); assert.ok(far(h, below) < 0.01, tag(b)); assert.equal(roomOf(ground(p), ...mid(below)).purpose, "pit", tag(b)); });
});

t("kp-22 (T1-11) the muck heap lies by the yard wall near the byre, off the windows and six squares from the well", () => {
  each(CONDITIONS, (p, b) => { const g = ground(p), m = g.pieces.find(q => q.id === "yard-muck"), w = g.pieces.find(q => q.id === "yard-well"), Y = p.keep.yard, byre = g.rooms.find(r => r.id === "byre");
    if (w) assert.ok(far(m, w) >= 6, `${tag(b)}: ${far(m, w)} from the well`);
    assert.ok(Math.min(m.x - Y.x, m.y - Y.y, Y.x + Y.w - m.x - m.w, Y.y + Y.h - m.y - m.h) < 0.6, `${tag(b)}: against the wall`);
    const [x, y] = mid(m), d = Math.hypot(Math.max(byre.x - x, 0, x - byre.x - byre.w), Math.max(byre.y - y, 0, y - byre.y - byre.h)); assert.ok(d < 4, `${tag(b)}: ${d} from the byre`);
    for (const f of p.floors.filter(f => f.elev <= 10)) for (const o of f.openings.filter(o => o.kind === "window" && !o.inner)) assert.ok(far(m, winAt(o)) >= 1.5, `${tag(b)}: a window ${far(m, winAt(o))} off`); });
});

t("kp-23 (T1-12) one well to a keep: the grand tower's own in its vault, the others' in the yard", () => {
  each(CONDITIONS, (p, b) => { const ws = p.floors.flatMap(f => f.pieces.filter(q => ["well", "wellhead"].includes(q.kind))); assert.equal(ws.length, 1, tag(b)); assert.equal(ws[0].kind, b.means === "grand" ? "wellhead" : "well", tag(b)); });
});

t("kp-24 (T1-13, T1-22) no lean-to stands against a slit of the ground floor (a window above looks out over its roof), and nothing tall stands before any slit or window", () => {
  each(LIVED, (p, b) => { const g = ground(p); for (const f of p.floors.slice(0, 1)) for (const o of f.openings.filter(o => o.kind === "window" && o.bld === "tower" && !o.inner)) for (const s of box(o)) {
      assert.ok(!["stable", "byre", "brewhouse", "bakehouse"].includes(roomOf(g, s.x, s.y)?.id), `${tag(b)} ${f.id}: a lean-to against the window at ${o.a}`); }
    for (const f of p.floors) for (const o of f.openings.filter(o => o.kind === "window")) for (const s of box(o)) for (const q of f.pieces) assert.ok(!(kindOf(q).tall && !q.on && hits(q, s, 0.05)), `${tag(b)} ${f.id}: ${q.id} before the window at ${o.a}`); });
});

t("kp-25 (T1-14, T1-15, T1-16) the working rooms are full: hay and a feed bin or pegs with the beasts, a dresser and a salting place in the kitchen, meal and casks in the store", () => {
  each(["kept"], (p, b) => { const f = ground(p), ks = id => inRoom(f, f.rooms.find(r => r.id === id)).map(q => q.kind), n = (id, k) => ks(id).filter(x => k.includes(x)).length;
    for (const id of ["stable", "byre"]) assert.ok(n(id, ["hay", "bin", "pegs"]) >= 1, `${tag(b)}: ${id} ${ks(id)}`);
    assert.ok(f.pieces.some(q => ["yard-rick", "yard-cart", "yard-coop"].includes(q.id)), `${tag(b)}: the yard's own clutter`);
    if (b.means === "humble") { assert.ok(n("tower-vault", ["casks", "sack", "chest", "barrel"]) >= 4, `${tag(b)}: ${ks("tower-vault")}`); return; }
    assert.ok(n("tower-kitchen", ["shelves"]) && n("tower-kitchen", ["table"]) && n("tower-kitchen", ["trough", "pegs"]), `${tag(b)}: ${ks("tower-kitchen")}`);
    assert.ok(n("brewhouse", ["casks", "trough"]) >= 1 && n("bakehouse", ["table", "bin", "sack", "shelves"]) >= 2, `${tag(b)}: ${ks("brewhouse")} | ${ks("bakehouse")}`); });
});

t("kp-26 (T1-17, T1-18) the lord's chamber has its press, desk, chest and a table with two chairs by the fire; the children's two beds and a table", () => {
  each(LIVED, (p, b) => { if (b.means === "humble") return; const a = up(p, "top").pieces.map(q => q.id), c = up(p, "fourth").pieces.map(q => q.id);
    for (const id of ["lord-bed", "lord-press", "lord-desk", "lord-chest", "lord-table", "lord-table-chair-1", "lord-table-chair-2", "lord-rug"]) assert.ok(a.includes(id), `${tag(b)}: ${id}`);
    for (const id of ["child-bed-1", "child-bed-2", "child-table"]) assert.ok(c.includes(id), `${tag(b)}: ${id}`); });
});

t("kp-27 (T1-19) a ruin's breach is three squares wide, through the main block's wall from the yard into its big room", () => {
  each(RUIN, (p, b) => { const g = ground(p), br = g.rooms.find(r => r.id === "tower-breach"); assert.equal(br.w * br.h, 3, tag(b));
    const sides = g.openings.filter(o => o.keepBreach).flatMap(o => openingSquares(o)).filter(s => !hits(s, br)).map(s => roomOf(g, s.x, s.y));
    assert.ok(sides.some(r => !r) && sides.some(r => ["kitchen", "cellar"].includes(r?.purpose)), `${tag(b)}: ${sides.map(r => r?.id)}`); });
});

t("kp-28 (T1-20) no two garderobe chutes fall in one square, and none falls over a slit, a window or the outside stair", () => {
  each(["kept"], (p, b) => { const seats = p.floors.flatMap(f => f.pieces.filter(q => q.kind === "garderobe").map(q => ({ f, q, k: mid(q).map(Math.floor).join() }))); assert.ok(seats.length >= 2, tag(b)); assert.equal(new Set(seats.map(s => s.k)).size, seats.length, `${tag(b)}: ${seats.map(s => s.k)}`);
    for (const { f, q, k } of seats) { for (const d of p.floors.filter(d => d.elev < f.elev)) for (const o of d.openings.filter(o => o.kind === "window")) for (const s of box(o)) assert.notEqual(`${s.x},${s.y}`, k, `${tag(b)}: over a window of ${d.id}`);
      for (const st of ground(p).pieces.filter(x => x.stair && x.bld === "tower" && x.outdoor)) assert.ok(!hits({ x: q.x - 0.5, y: q.y - 0.5, w: q.w + 1, h: q.h + 1 }, st), `${tag(b)}: over the outside stair`); } });
});

t("kp-29 (T1-23, T1-24) a grand tower's two closets differ on every level, and no words contradict the place", () => {
  each(["kept"], (p, b) => { const all = p.floors.flatMap(f => [...f.pieces, ...f.rooms, ...(f.roofs ?? [])].map(q => q.label));
    if (b.means === "humble") assert.ok(!all.some(l => /kitchen/.test(l)), tag(b)); if (b.means === "comfortable") assert.ok(!all.some(l => /corner tower/.test(l)), tag(b)); assert.ok(!all.some(l => /north wall|smithy/.test(l) && !/chimney|hearth/.test(l)), tag(b));
    if (b.means === "grand") for (const f of p.floors.slice(0, 4)) { const ks = f.rooms.filter(r => r.purpose === "closet").map(r => r.kit); assert.equal(new Set(ks).size, ks.length, `${tag(b)} ${f.id}: ${ks}`); } });
});

t("kp-30 (T1-25) the layout number moves the tower's corner, the gate's wall and the lean-tos: eight layouts, eight different keeps", () => {
  for (const means of MEANS) { const seen = SEEDS.map(s => { const p = build(brief(means, "kept", s)), B = p.keep.bar, T = p.keep.tower, o = ground(p).openings.find(o => o.pair === "yard-gate"), [tx, ty] = mid(T), [bx, by] = mid(B);
      const h = o.a[1] === o.b[1]; return { corner: `${tx < bx ? "w" : "e"}${ty < by ? "n" : "s"}`, gate: h ? (o.a[1] > by ? "s" : "n") : o.a[0] > bx ? "e" : "w", all: JSON.stringify(ground(p).rooms.map(r => [r.id.split("-")[0], r.x, r.y])) }; });
    assert.equal(new Set(seen.map(x => x.corner)).size, 4, `${means}: ${seen.map(x => x.corner)}`); assert.equal(new Set(seen.map(x => x.gate)).size, 4, `${means}: ${seen.map(x => x.gate)}`); assert.equal(new Set(seen.map(x => x.all)).size, 8, means); }
});

t("kp-31 every level's words to the painter, whole and framed, are under the bridge's length, and name the yard wall where it shows (T1-1, T1-3)", () => {
  each(CONDITIONS, (p, b) => { if (b.seed > 3) return; for (const f of p.floors) { const R = framesOf(p, f); assert.ok(paintPrompt(p, f).length <= PROMPT_MAX, `${tag(b)} ${f.id}`); for (const r of R) { const v = framed(p, f, r); assert.ok(paintPrompt(v.place, v.floor).length <= PROMPT_MAX, `${tag(b)} ${f.id} ${r.bld}`); if (f.elev > 0) assert.ok(v.place.keepGround, `${tag(b)} ${f.id}: the yard goes with the frame`); }
    assert.match(surroundPrompt(p, yardOnly(f, R)), /yard wall/, `${tag(b)} ${f.id}`); } });
});

/* ---------- the second review's findings (T2), each by its number ---------- */
t("kp-32 (T2-3, T2-4) a way two squares wide runs from the gate to the cart and to the muck heap", () => {
  each(CONDITIONS, (p, b) => { const g = ground(p); assert.ok(g.pieces.some(q => q.kind === "cart"), `${tag(b)}: a cart`);
    for (const q of g.pieces.filter(q => ["muck", "cart"].includes(q.kind))) assert.ok(wideWay(p, q), `${tag(b)}: no way to ${q.id}`); });
});

t("kp-33 (T2-5, T2-7) the muck heap lies on the yard wall by the byre's door: a square off the tower, three off any window, four off the gate", () => {
  each(CONDITIONS, (p, b) => { const g = ground(p), m = g.pieces.find(q => q.id === "yard-muck"), door = g.openings.find(o => o.front && o.bld === "byre");
    for (const r of g.rooms.filter(r => r.bld === "tower")) assert.ok(gapOf(m, r) >= 1, `${tag(b)}: ${gapOf(m, r)} off the tower`);
    assert.ok(gapOf(m, gateOf(p)) >= 4, `${tag(b)}: ${gapOf(m, gateOf(p))} off the gate`); assert.ok(far(m, winAt(door)) <= 5, `${tag(b)}: ${far(m, winAt(door))} off the byre's door`);
    for (const f of p.floors.filter(f => f.elev <= 10)) for (const o of f.openings.filter(o => o.kind === "window" && !o.inner)) assert.ok(far(m, winAt(o)) >= 3, `${tag(b)}: ${far(m, winAt(o))} off a window`); });
});

t("kp-34 (T2-6) the hall's long board runs away from the high table, never beside it", () => {
  each(["kept"], (p, b) => { const f = up(p, "upper"), H = f.pieces.find(q => q.id === "high-table"), B = f.pieces.find(q => q.id === "hall-board"); assert.notEqual(H.w > H.h, B.w > B.h, tag(b)); });
});

t("kp-35 (T2-8) no strip too narrow to walk lies between a lean-to and the yard wall: it stands against the wall or two squares off", () => {
  each(["kept"], (p, b) => { const Y = p.keep.yard; for (const r of ground(p).rooms.filter(r => ["stable", "byre", "brewhouse", "bakehouse"].includes(r.id))) for (const d of [r.x - Y.x, r.y - Y.y, Y.x + Y.w - r.x - r.w, Y.y + Y.h - r.y - r.h]) assert.ok(d === 0 || d >= 2, `${tag(b)}: ${r.id} ${d} off the wall`); });
});

t("kp-36 (T2-2, T2-9, T2-10) no timber or cloth stands whole in a ruin; the fallen gate leaves lie long in the gateway of an empty keep", () => {
  each(RUIN, (p, b) => { for (const q of ground(p).pieces) assert.ok(!["woodpile", "haystack", "hay", "sack", "pallet", "woodbox", "gateleaf"].includes(q.kind), `${tag(b)}: ${q.label}`);
    for (const q of ground(p).pieces.filter(q => ["oven", "cauldron", "hearth", "well", "wellhead"].includes(q.kind))) assert.doesNotMatch(q.label, /rotted, broken wreck/, tag(b)); });
  each(LEFT, (p, b) => { for (const q of ground(p).pieces.filter(q => q.kind === "gateleaf")) { assert.ok(Math.max(q.w, q.h) >= 2 * Math.min(q.w, q.h), tag(b)); assert.ok(gapOf(q, gateOf(p)) < 0.4, `${tag(b)}: ${gapOf(q, gateOf(p))} off the gateway`); }
    assert.ok(!p.floors.flatMap(f => f.pieces).some(q => q.kind === "pegs" && /heap of old hay/.test(q.label)), tag(b)); });
});

t("kp-37 (T2-11, T2-12) every bakehouse has its kneading table, out on the floor where the room is five squares across; the cows are tethered at a rail, the horses in stalls", () => {
  each(["kept"], (p, b) => { const g = ground(p), bake = g.rooms.find(r => r.id === "bakehouse"); if (bake) { const T = g.pieces.find(q => q.id === "bake-table"); assert.ok(T, `${tag(b)}: a table`); assert.ok(bake.w * bake.h < 20 || Math.min(T.x - bake.x, T.y - bake.y, bake.x + bake.w - T.x - T.w, bake.y + bake.h - T.y - T.h) >= 0.5, `${tag(b)}: the table`); }
    for (const q of g.pieces.filter(q => q.kind === "stall")) assert.match(q.label, /^byre/.test(q.id) ? /tether rail.*hay rack/ : /horse stall.*manger/, tag(b)); });
});

t("kp-38 (T2-13, T2-14) a ruin's fans of stone differ in size; a small keep is never called great; the roof level is the walk", () => {
  each(RUIN, (p, b) => { const S = ground(p).pieces.filter(q => q.kind === "scree"); assert.ok(new Set(S.map(q => Math.round(q.w * q.h * 100))).size >= S.length / 2, `${tag(b)}: ${S.map(q => q.w * q.h)}`); assert.ok(S.every(q => q.face), tag(b));
    const G = ground(p).rooms.filter(r => r.purpose === "gate"); assert.ok(!ground(p).openings.some(o => o.broken && openingSquares(o).some(s => G.some(r => hits(s, r)))), `${tag(b)}: nothing broken across the gateway`); });
  each(["kept"], (p, b) => { assert.doesNotMatch(p.name + p.kind, /great tower/, tag(b)); assert.equal(p.floors.at(-1).id, "walk", tag(b)); assert.equal(p.floors.at(-1).elev, 10 * (p.floors.length - 1), tag(b)); });
});

t("kp-39 (T3-1) nothing lies or stands on the trapdoor over the pit", () => {
  each(["kept", "abandoned"], (p, b) => { for (const f of p.floors) { const T = f.pieces.find(q => q.id === "tower-pit-trap"); if (T) for (const q of f.pieces.filter(q => q !== T && !kindOf(q).hung)) assert.ok(!hits(q, T), `${tag(b)}: ${q.id} on the trapdoor`); } });
});

t("kp-40 (T3-2, T3-10) the cart stands off the muck heap or has two squares open before it; a hay rick keeps two squares off the tower", () => {
  each(["kept"], (p, b) => { const g = ground(p), c = g.pieces.find(q => q.id === "yard-cart"), m = g.pieces.find(q => q.id === "yard-muck"), k = g.pieces.find(q => q.id === "yard-rick");
    if (gapOf(c, m) < 1.4) { const h = c.w > c.h, S = h ? [{ ...c, y: c.y - 1.9, h: 1.9 }, { ...c, y: c.y + c.h, h: 1.9 }] : [{ ...c, x: c.x - 1.9, w: 1.9 }, { ...c, x: c.x + c.w, w: 1.9 }];
      assert.ok(S.some(s => ![...g.rooms, ...g.pieces.filter(standsUp)].some(q => q !== c && hits(s, q))), `${tag(b)}: the cart is shut in`); }
    if (k) for (const r of g.rooms.filter(r => r.bld === "tower")) assert.ok(gapOf(k, r) >= 2, `${tag(b)}: the rick ${gapOf(k, r)} off the tower`); });
});

t("kp-41 (T3-3, T3-4, T3-5) a ruin's yard is its kept twin's: what is left lies where it stood; the steps are a stump, no yett and no shutter is left", () => {
  for (const means of MEANS) for (const seed of SEEDS) { const twin = ground(placeFromBrief({ kind: "keep", size: "small", means, condition: "kept", seed }));
    for (const condition of RUIN) { const g = ground(placeFromBrief({ kind: "keep", size: "small", means, condition, seed })), w = `${means} ${condition} ${seed}`;
      for (const q of g.pieces.filter(q => /^yard-(well|garden|trough|cart|muck|bench|coop)$/.test(q.id))) { const o = twin.pieces.find(x => x.id === q.id); assert.ok(o && o.x === q.x && o.y === q.y, `${w}: ${q.id} moved`); }
      assert.equal(g.pieces.some(q => q.kind === "stepstump"), twin.pieces.some(q => q.stair === "yard-walk-stair"), `${w}: the steps' stump`);
      assert.ok(!g.openings.some(o => o.kind === "portcullis" || /a small shuttered/.test(o.label ?? "")), w); } }
});

t("kp-42 (T4-1, T4-4) a ruined bakehouse keeps its fallen oven; the bench by the tower has room for legs before it", () => {
  each(RUIN, (p, b) => { const g = ground(p); if (g.rooms.some(r => r.id === "bakehouse")) assert.ok(g.pieces.some(q => q.kind === "oven" && /dome fallen in/.test(q.label)), `${tag(b)}: the oven`); });
  each(["kept"], (p, b) => { const g = ground(p), B = g.pieces.find(q => q.id === "yard-bench"); for (const q of g.pieces.filter(q => q !== B && ["garden", "cart", "coop", "woodpile"].includes(q.kind) && (hits({ ...B, x: B.x - 0.7, w: B.w + 1.4 }, q) || hits({ ...B, y: B.y - 0.7, h: B.h + 1.4 }, q)))) assert.notEqual(q.kind, "garden", `${tag(b)}: ${q.id} at the bench's foot`); });
});

t("kp-43 (T4-2) a ruin's furniture indoors lies where the same keep had it while it was whole", () => {
  each(RUIN, (p, b) => { const was = new Map(ground(placeFromBrief({ ...b, condition: "kept" })).pieces.map(q => [q.id, q]));
    for (const q of ground(p).pieces.filter(q => /^(vault|kitchen|larder|brew|bake|byre|stall|stable|groom)-/.test(q.id) && !q.toppled)) { const w = was.get(q.id); assert.ok(w && Math.hypot(w.x - q.x, w.y - q.y) < 0.01, `${tag(b)}: ${q.id} (${q.label}) ${w ? "moved" : "never stood in the whole keep"}`); } });
});

t("kp-44 (the tower's first drafts) a lean-to photographed alone is closed on every side: a wall it shares with the next one is in both frames", () => {
  each(LIVED, (p, b) => { const g = ground(p);
    for (const R of framesOf(p, g).filter(R => R.bld && R.bld !== "tower" && R.bld !== "gate")) { const f = framed(p, g, R).floor;
      for (const r of f.rooms.filter(r => r.bld === R.bld && !r.solid && !r.open)) for (const [hz, c, lo, hi] of [[true, r.y, r.x, r.x + r.w], [true, r.y + r.h, r.x, r.x + r.w], [false, r.x, r.y, r.y + r.h], [false, r.x + r.w, r.y, r.y + r.h]])
        for (let k = lo + 0.5; k < hi; k++) { const x = hz ? k : c, y = hz ? c : k;
          assert.ok(f.walls.some(w => (w.a[1] === w.b[1]) === hz && Math.abs((hz ? w.a[1] : w.a[0]) - c) < 0.01 && Math.min(hz ? w.a[0] : w.a[1], hz ? w.b[0] : w.b[1]) < k && Math.max(hz ? w.a[0] : w.a[1], hz ? w.b[0] : w.b[1]) > k)
            || f.rooms.some(q => q !== r && x + (hz ? 0 : 0.3) > q.x && x - (hz ? 0 : 0.3) < q.x + q.w && y + (hz ? 0.3 : 0) > q.y && y - (hz ? 0.3 : 0) < q.y + q.h), `${tag(b)}: ${R.bld} open at ${x},${y}`); } } });
});

t("kp-45 (the tower's first drafts) the painter's words: each window once, the roof's own covering, no hatch on the pit's floor, the stair in its turret, the walk under the open sky", () => {
  each(LIVED, (p, b) => { for (const f0 of p.floors) { const R = framesOf(p, f0).find(R => R.bld === "tower"); if (!R) continue; const v = framed(p, forPainter(f0), R), w = paintPrompt(v.place, v.floor), at = `${tag(b)} ${f0.id}`;
      for (const m of w.matchAll(/^(?:Arrow slits|Windows) \((\w+),.*?\): (.*)$/gm)) { const N = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"], said = [...m[2].matchAll(/\b(one|two|three|four|five|six) in the \w+ wall/g)].reduce((a, x) => a + N.indexOf(x[1]), 0); if (said) assert.equal(N.indexOf(m[1]), said, `${at}: ${m[0]}`); }
      assert.ok(!/hatch high overhead/.test(w), `${at}: the pit's hatch`); assert.ok(!/spiral stair[^.;]*against the outside/.test(w), `${at}: the stair outside`);
      if (f0.id === "walk") { assert.ok(!/shingle/.test(w) && !/roof taken off/.test(w) && !/tops of tables|top of tables/.test(w), `${at}: the walk`); assert.match(w, b.means === "humble" ? /thatch|slab|turf/ : /slab|slate/, at); } } });
});

t("kp-46 the draft painter is told what a keep's pictures are: its rooms indoors in stone and voted on (unless too full of furniture), its top roofs and never voted on, its yard a yard", () => {
  let voted = 0; const single = [];
  each(["kept"], (p, b) => { for (const f of p.floors) for (const R of framesOf(p, f)) { const at = `${tag(b)} ${f.id} ${R.bld}`, d = draftFacts(p, f.id, { part: "frame", frame: R }), want = R.roof || f.id === "walk" ? "roof" : "indoor";
      assert.equal(d.setting.replace(/^roof-(thatch|reed|tile|sod|slabs|slate|board)$/, "roof"), want, at); if (want === "roof") assert.equal(voteFacts(p, f.id, { facts: d, frame: R }), null, at); else if (R.bld === "tower") { assert.equal(d.walls, "stone", at); if (voteFacts(p, f.id, { facts: d, frame: R })) voted++; else single.push(at); } }
    assert.equal(draftFacts(p, "ground", { part: "surround" }).setting, "yard", tag(b)); });
  assert.ok(voted > single.length, `voted ${voted}, too full to vote on ${single.length}: ${single.join("; ")}`);
});

/** Foundry's constants as the writer reads them, and a level's walls that stop a walker (doors open unless `shut`). */
const S = { EDGE_SENSE_TYPES: { NONE: 0, NORMAL: 20, LIMITED: 10 }, WALL_MOVEMENT_TYPES: { NONE: 0, NORMAL: 20 }, WALL_DOOR_TYPES: { NONE: 0, DOOR: 1, SECRET: 2 }, WALL_DOOR_STATES: { CLOSED: 0, OPEN: 1, LOCKED: 2 } };
const wallsOn = f => foundryWalls(f, { px: 1, ox: 0, oy: 0, S, scope: "t", gen: f.id });
const reach = (p, f, from) => { const stop = new Set(); for (const w of wallsOn(f)) { if (w.door || !w.move) continue; const [x0, y0, x1, y1] = w.c;
    if (y0 === y1) for (let x = Math.min(x0, x1); x < Math.max(x0, x1); x++) stop.add(`h,${x},${y0}`); else for (let y = Math.min(y0, y1); y < Math.max(y0, y1); y++) stop.add(`v,${x0},${y}`); }
  const seen = new Set([from.join()]), q = [from]; while (q.length) { const [x, y] = q.pop(); for (const [a, b, e] of [[x, y - 1, `h,${x},${y}`], [x, y + 1, `h,${x},${y + 1}`], [x - 1, y, `v,${x},${y}`], [x + 1, y, `v,${x + 1},${y}`]])
      if (a >= 0 && b >= 0 && a < p.cols && b < p.rows && !stop.has(e) && !seen.has(`${a},${b}`)) { seen.add(`${a},${b}`); q.push([a, b]); } } return seen; };

t("kp-47 (independent review R2) nobody walks off into the air: from the spiral, doors open, no level above the ground reaches the map's edge", () => {
  each(LIVED, (p, b) => { for (const f of p.floors.filter(f => f.elev > 0)) { const s = f.pieces.find(q => /spiral/.test(q.label ?? "")); assert.ok(s, `${tag(b)} ${f.id}: no spiral`);
      assert.ok(!reach(p, f, [Math.floor(s.x), Math.floor(s.y)]).has("0,0"), `${tag(b)} ${f.id}: a way out over the edge`); } });
});

t("kp-48 (independent review R3) the two leaves of the yard gate open the same way, into the yard or the gate passage", () => {
  each(LIVED, (p, b) => { const g = ground(p), K = p.keep.bar, gate = g.openings.filter(o => o.pair === "yard-gate" && o.kind === "door"); assert.equal(gate.length, 2, tag(b));
    const lines = wallsOn(g).filter(w => w.door && gate.some(o => (o.a[0] + o.b[0]) === w.c[0] + w.c[2] && (o.a[1] + o.b[1]) === w.c[1] + w.c[3])); assert.equal(lines.length, 2, tag(b));
    for (const w of lines) { const dx = w.c[2] - w.c[0], dy = w.c[3] - w.c[1], d = w.animation.direction, x = (w.c[0] + w.c[2]) / 2 - dy * d * 0.5, y = (w.c[1] + w.c[3]) / 2 + dx * d * 0.5;
      assert.ok((x > K.x && x < K.x + K.w && y > K.y && y < K.y + K.h) || g.rooms.some(r => r.purpose === "gate" && x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h), `${tag(b)}: a leaf opens outward`); } });
});

t("kp-49 (independent review R1, R4) from the walk what stands in a room below is hidden and what stands in the yard is not; a slit through the thick wall is one slit", () => {
  each(LIVED, (p, b) => { const culls = cullingFloors(p), over = (x, y, lo, hi) => culls.some(c => c.elev > lo && c.elev <= hi && x >= c.x && x < c.x + c.w && y >= c.y && y < c.y + c.h), top = Math.max(...p.floors.map(f => f.elev));
    for (const f of p.floors.filter(f => f.elev < top)) for (const r of f.rooms.filter(r => !r.solid && !r.open)) for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) assert.ok(over(x, y, f.elev, top), `${tag(b)} ${f.id}: ${r.id} seen from the top`);
    const g = ground(p), Y = p.keep.yard; for (let x = Y.x; x < Y.x + Y.w; x++) for (let y = Y.y; y < Y.y + Y.h; y++) if (!g.rooms.some(r => inside({ x, y, w: 1, h: 1 }, r))) assert.ok(!over(x, y, 0, top), `${tag(b)}: the yard hidden at ${x},${y}`);
    for (const f of p.floors) assert.equal((wallsInAFight(f)?.slits ?? []).length, f.openings.filter(o => o.slit && o.bld && !o.inner).length, `${tag(b)} ${f.id}: slits`); });
});

t("kp-50 (second drafts, P1, P3) every yard door's trodden way to the gate is near the shortest there is", () => {
  each(LIVED, (p, b) => { const g = ground(p), Y = p.keep.yard, on = (x, y) => p.yard.paths.some(q => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h);
    const gates = g.rooms.filter(r => r.purpose === "gate" && !r.bld), inGate = (x, y) => gates.some(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
    const far = (from, ok) => { const d = new Map([[from.join(), 0]]), q = [from]; while (q.length) { const [x, y] = q.shift(), n = d.get(`${x},${y}`); if (inGate(x, y)) return n; for (const [i, j] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const X = x + i, Z = y + j; if (d.has(`${X},${Z}`) || !(inGate(X, Z) || ok(X, Z))) continue; d.set(`${X},${Z}`, n + 1); q.push([X, Z]); } } return Infinity; };
    const free = (x, y) => x >= Y.x && x < Y.x + Y.w && y >= Y.y && y < Y.y + Y.h && !g.rooms.some(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) && !g.pieces.some(q => q.stair && x + 1 > q.x && x < q.x + q.w && y + 1 > q.y && y < q.y + q.h);
    for (const { o, sq } of doorSquaresOut(p).filter(d => d.o?.bld && d.o.bld !== "gate" && free(...d.sq) && on(...d.sq))) { const way = far(sq, (x, y) => free(x, y) && on(x, y)), least = far(sq, free); assert.ok(way <= least * 1.35 + 1, `${tag(b)}: from ${o.bld}'s door ${way} squares by the path, ${least} straight`); } });
});

/* ---------- the great tower (greattower.mjs, the medium keep) ---------- */
const great = (conds, f, seeds = SEEDS) => { for (const means of MEANS) for (const condition of conds) for (const seed of seeds) { const b = brief(means, condition, seed, "medium"); f(build(b), b); } };
const spirals = p => { const by = new Map(); for (const f of p.floors) for (const q of f.pieces) if (q.kind === "spiral") { const k = `${Math.round(q.x)},${Math.round(q.y)}`; by.set(k, [...(by.get(k) ?? []), f.id]); } return by; };

t("gt-1 every means, condition and layout number 1 to 8 of the great tower builds, with no problem the checks find, and none is the tower house", () => {
  great(CONDITIONS, (p, b) => { assert.deepEqual(briefProblems(p), [], tag(b)); assert.deepEqual(furnishProblems(p), [], tag(b)); assert.ok(p.keep.great, tag(b)); assert.match(p.kind, /great tower/, tag(b)); assert.doesNotMatch(p.kind, /tower house|barmkin/, tag(b)); });
});

t("gt-2 the tower stands free in its yard: two clear squares or more between it and the yard wall, and every lean-to", () => {
  great(["kept"], (p, b) => { const g = p.floors[0], T = p.keep.tower, Y = p.keep.yard;
    assert.ok(T.x - Y.x >= 2 && T.y - Y.y >= 2 && Y.x + Y.w - T.x - T.w >= 2 && Y.y + Y.h - T.y - T.h >= 2, `${tag(b)}: off the yard wall`);
    for (const l of p.buildings.filter(q => !q.main)) assert.ok(gapOf(l.box, T) >= 2, `${tag(b)}: ${l.id} is ${gapOf(l.box, T)} off the tower`);
    assert.ok(g.rooms.some(r => r.bld === "stable"), tag(b)); });
});

t("gt-3 its one door for living is on the first floor, off the landing or the vestibule, with the yett inside it; the yard reaches it only up the stair", () => {
  great(["kept", "abandoned"], (p, b) => { const f = p.floors[1], front = f.openings.filter(o => o.front && o.bld === "tower"); assert.equal(front.length, 1, tag(b));
    const sq = openingSquares(front[0]).map(s => f.rooms.find(r => r.bld === "tower" && hits(s, r)));
    assert.ok(sq.some(r => ["stairhead", "stairway"].includes(r?.purpose)) && sq.some(r => r?.purpose === "lobby"), tag(b)); assert.ok(f.openings.some(o => o.kind === "portcullis" && o.yett), `${tag(b)}: the yett`);
    const low = p.floors[0].openings.filter(o => o.front && o.bld === "tower"); assert.equal(low.length, b.means === "humble" ? 0 : 1, `${tag(b)}: on the ground only the forebuilding's door`);
    /* from the ground's vaults no doorway leads out: they are reached down the spiral */
    const g = p.floors[0], vaults = g.rooms.filter(r => r.purpose === "cellar"); for (const o of g.openings.filter(o => ["door", "gap"].includes(o.kind))) { const rs = openingSquares(o).map(s => g.rooms.find(r => hits(s, r))); if (rs.some(r => vaults.includes(r))) assert.ok(rs.every(r => r?.bld === "tower" && r.purpose !== "stairway"), `${tag(b)}: a way out of a vault`); }
    assert.equal(p.stairs.filter(s => s.id === "tower-stair").length, 1, tag(b)); });
});

t("gt-4 its spiral stairs stand in opposite corners, one from the basement to the walk, the lord's from the first floor up (none at humble), each on the same squares on every level", () => {
  great(["kept"], (p, b) => { const by = [...spirals(p).values()], ids = p.floors.map(f => f.id); assert.equal(by.length, b.means === "humble" ? 1 : 2, tag(b));
    const long = by.find(l => l.length === ids.length); assert.deepEqual(long, ids, tag(b)); if (b.means !== "humble") assert.deepEqual(by.find(l => l !== long), ids.slice(1), tag(b));
    if (b.means !== "humble") { const [q, r] = p.floors[1].pieces.filter(x => x.kind === "spiral"); assert.ok(Math.abs(q.x - r.x) > 10 && Math.abs(q.y - r.y) > 10, `${tag(b)}: opposite corners`); } });
});

t("gt-5 its wall is solid stone two squares thick: from every big room's square at the wall the outside is at least two squares off", () => {
  great(["kept"], (p, b) => { for (const f of p.floors.slice(0, -1)) for (const r of f.rooms.filter(r => r.bld === "tower" && ["cellar", "greathall", "guardroom", "bedroom", "kitchen"].includes(r.purpose)))
    for (let x = r.x - 1; x <= r.x + r.w; x++) for (let y = r.y - 1; y <= r.y + r.h; y++) assert.ok(f.rooms.some(q => q.bld === "tower" && x + 0.5 > q.x && x + 0.5 < q.x + q.w && y + 0.5 > q.y && y + 0.5 < q.y + q.h), `${tag(b)} ${f.id}: ${r.label} is one square off the open air at ${x},${y}`); }, [1, 2, 3, 4]);
});

t("gt-6 its fires stand one over another under two stacks, and the well shaft on the same square of every floor below the roof but the lord's", () => {
  great(["kept"], (p, b) => { const top = p.floors.at(-1), st = top.pieces.filter(q => q.kind === "chimney" && q.bld === "tower"); assert.equal(st.length, 2, tag(b));
    for (const f of p.floors) for (const q of f.pieces.filter(q => q.kind === "hearth" && q.bld === "tower")) { const k = ["n", "s"].includes(q.face) ? "x" : "y", l = k === "x" ? "w" : "h"; assert.ok(st.some(s => Math.abs(q[k] + q[l] / 2 - s[k] - s[l] / 2) < 0.3), `${tag(b)} ${f.id}: ${q.id} under a stack`); }
    const lord = f => f.rooms.some(r => r.kit === "thlord"), wells = p.floors.slice(0, -1).filter(f => !lord(f)).map(f => f.pieces.filter(q => q.kind === "wellhead" && q.bld === "tower")); assert.ok(p.floors.filter(lord).every(f => !f.pieces.some(q => q.kind === "wellhead" && q.bld === "tower")), `${tag(b)}: nobody draws water through the lord's chamber`); assert.ok(wells.every(w => w.length === 1 && w[0].x === wells[0][0].x && w[0].y === wells[0][0].y), `${tag(b)}: the shaft`); });
});

t("gt-7 every big room has its light and its window, the hall and the lord's chamber and the kitchen their fires", () => {
  great(LIVED, (p, b) => { for (const f of p.floors) for (const r of f.rooms.filter(r => ["greathall", "guardroom", "bedroom", "kitchen"].includes(r.purpose))) {
    const mine = f.pieces.filter(q => inside(q, r)); assert.ok((f.lights ?? []).some(l => l.x >= r.x && l.x <= r.x + r.w && l.y >= r.y && l.y <= r.y + r.h), `${tag(b)}: ${r.label} has a light`);
    if (r.purpose !== "bedroom" || /lord's/.test(r.label)) assert.ok(mine.some(q => q.kind === "hearth"), `${tag(b)}: ${r.label} has its fire`);
    const near = { x: r.x - 2.01, y: r.y - 2.01, w: r.w + 4.02, h: r.h + 4.02 }; assert.ok(f.openings.some(o => o.kind === "window" && [o.a, o.b].every(([x, y]) => x >= near.x && x <= near.x + near.w && y >= near.y && y <= near.y + near.h)), `${tag(b)}: ${r.label} has a window`); } });
});

t("gt-8 the top is a walk two squares wide all round twin gabled roofs, a gutter between them joining its sides, a caphouse on every spiral", () => {
  great(["kept"], (p, b) => { const f = p.floors.at(-1), roofs = f.roofs.filter(r => r.bld === "tower" && r.form === "gable"); assert.equal(roofs.length, 2, tag(b));
    assert.ok(f.rooms.some(r => r.purpose === "thwalk" && /gutter/.test(r.label) && Math.max(r.w, r.h) === 10), tag(b)); assert.equal(f.rooms.filter(r => r.purpose === "caphouse").length, b.means === "humble" ? 1 : 2, tag(b));
    assert.deepEqual(problems(p, f).filter(x => /reached/.test(x)), [], tag(b)); });
});

t("gt-9 a ruin of it is its basement alone, open to the sky, entered by a breach three squares wide through both thicknesses of the wall, its stairs stumps", () => {
  great(["crumbling", "fallen"], (p, b) => { assert.equal(p.floors.length, 1, tag(b)); const g = p.floors[0]; assert.equal(g.openings.filter(o => o.keepBreach).length, 6, tag(b)); assert.ok(g.pieces.some(q => q.kind === "spiral" && q.fallen), tag(b)); assert.ok(g.pieces.some(q => q.id === "fore-stump"), tag(b)); assert.equal(p.stairs.length, 0, tag(b)); });
});

t("gt-10 every level's words, whole and framed, are under the bridge's length, speak of ten feet of wall and never of a floor of walltop; an abandoned one lays no table", () => {
  great(CONDITIONS, (p, b) => { for (const f of p.floors) { const R = framesOf(p, f).filter(r => r.bld === "tower"); for (const w of [paintPrompt(p, f), ...R.map(r => { const v = framed(p, forPainter(f), r); return paintPrompt(v.place, v.floor); })]) {
    assert.ok(w.length <= PROMPT_MAX, `${tag(b)} ${f.id}: ${w.length}`); assert.match(w, /ten feet thick/, tag(b)); assert.doesNotMatch(w, /is walltop|five feet thick/, `${tag(b)} ${f.id}`); if (b.condition === "abandoned") assert.doesNotMatch(w, /laid with|silver cups|treads grey and rotten/, `${tag(b)} ${f.id}`); } } }, [1, 2, 3]);
});

t("gt-12 its privy chutes all come down one face, and nothing is kept or trodden at their foot; its hay rick stands three squares off the muck", () => {
  great(CONDITIONS, (p, b) => { const C = p.keep.chutes, g = ground(p), hit = (a, q) => a.x < q.x + q.w - 0.01 && q.x < a.x + a.w - 0.01 && a.y < q.y + q.h - 0.01 && q.y < a.y + a.h - 0.01; if (b.condition === "kept") assert.ok(C.length >= 1, tag(b));
    assert.ok(new Set(C.map(c => c.w > c.h ? c.y : c.x)).size <= 1, `${tag(b)}: one face`);
    for (const c of C) { for (const q of g.pieces.filter(q => /^yard-/.test(q.id) && !["weeds", "scree"].includes(q.kind))) assert.ok(!hit(c, q), `${tag(b)}: ${q.id} under a chute`); assert.ok(!p.yard.paths.some(q => hit(c, q)), `${tag(b)}: a path under a chute`); }
    const k = g.pieces.find(q => q.id === "yard-rick"), m = g.pieces.find(q => q.id === "yard-muck"); if (k && m && b.condition === "kept") assert.ok(Math.hypot(Math.max(0, m.x - k.x - k.w, k.x - m.x - m.w), Math.max(0, m.y - k.y - k.h, k.y - m.y - m.h)) >= 2.9, `${tag(b)}: the rick by the muck`); });
});

t("gt-13 (Fable's second look) the entry stair's treads run its whole length but one square, no privy stands over another, every bedroom kept warm has a fire or a brazier, the yard has its own well, and the hay rick stands off the brewhouse and the bakehouse", () => {
  great(["kept"], (p, b) => { const g = ground(p); assert.equal(g.pieces.find(q => q.id === "tower-stair-up")?.landing, 1, tag(b)); assert.ok(g.pieces.some(q => q.id === "yard-well"), tag(b));
    const seats = p.floors.flatMap(f => f.pieces.filter(q => q.kind === "garderobe")); for (const [i, a] of seats.entries()) for (const q of seats.slice(i + 1)) assert.ok(far(a, q) >= 1, `${tag(b)}: ${a.id} over ${q.id}`);
    const bower = p.floors.find(f => f.rooms.some(r => r.id === "bower")); if (bower) assert.ok(bower.pieces.some(q => q.id === "bower-brazier"), tag(b));
    const k = g.pieces.find(q => q.id === "yard-rick"); if (k) for (const r of g.rooms.filter(q => ["brewhouse", "bakehouse"].includes(q.bld))) assert.ok(Math.hypot(Math.max(0, r.x - k.x - k.w, k.x - r.x - r.w), Math.max(0, r.y - k.y - k.h, k.y - r.y - r.h)) >= 2.99, tag(b)); });
});

t("gt-11 the layout number moves the gate, the lean-tos and the way the tower faces: eight layouts, eight different places", () => {
  for (const means of MEANS) assert.equal(new Set(SEEDS.map(s => { const p = build(brief(means, "kept", s, "medium")); return JSON.stringify([p.cols, p.rows, p.floors[0].rooms.map(r => [r.id, r.x, r.y])]); })).size, 8, means);
});

t("kp-51 (the first painted tower house) every building's own painting is laid whole up to the wall it shares with the next, no other building's painting reaches over it or the yard wall, and every yard piece is whole in one painting", () => {
  each(["kept", "crumbling"], (p, b) => { for (const f of p.floors) { const Rs = framesOf(p, f), Ls = Rs.map(R => layOf(p, f, R)[0]);
    for (const q of yardOwners(p, f)) assert.ok(q.whole, `${tag(b)} ${f.id}: ${q.id} painted by ${q.by.join(" and ") || "nobody"}, not whole ${JSON.stringify(q.lay)}`);
    const boxes = [...f.rooms.filter(r => r.bld != null || (r.solid && !f.elev)), ...(f.roofs ?? []).filter(r => r.bld != null && !f.rooms.some(q => q.bld === r.bld))];
    for (const r of boxes) for (let x = r.x + 0.05; x < r.x + r.w; x += 0.45) for (let y = r.y + 0.05; y < r.y + r.h; y += 0.45) Rs.forEach((R, i) => { const a = layAlpha(Ls[i], x, y), mine = R.bld === r.bld;
      if (!mine) assert.equal(a, 0, `${tag(b)} ${f.id}: the ${R.bld}'s painting over ${r.id ?? r.bld} at ${x.toFixed(2)},${y.toFixed(2)}`);
      else assert.ok(a > 0.75, `${tag(b)} ${f.id}: the ${R.bld}'s own painting only ${a.toFixed(2)} at ${x.toFixed(2)},${y.toFixed(2)}`); }); } });
});

t("kp-54 (Rhea, 2026-12-22: \"There is a room completely blocked in with no way of accessing it\") every room is one a token can get into: a pit prison has its ladder in the picture, told to the painter, and a Change Level square on both levels under its trapdoor, free of furniture", () => {
  each(["kept", "worn", "abandoned"], (p, b) => { const g = ground(p), pit = g.rooms.find(r => r.purpose === "pit"), at = tag(b);
    const regs = stairRegions(p, Object.fromEntries(p.floors.map(f => [f.id, f.id])), { x: 0, y: 0, px: 1 });
    /* any room no door, gap or stair opens on must stand under a trapdoor */
    for (const f of p.floors) for (const r of f.rooms.filter(r => !r.solid && !r.open && !r.bld?.startsWith("yard"))) {
      const on = o => [o.a, o.b].every(([x, y]) => x >= r.x - 0.01 && x <= r.x + r.w + 0.01 && y >= r.y - 0.01 && y <= r.y + r.h + 0.01);
      const way = f.openings.some(o => ["door", "gap", "portcullis"].includes(o.kind) && on(o)) || regs.some(q => q.levels.includes(f.id) && q.shapes[0].x >= r.x - 0.01 && q.shapes[0].x < r.x + r.w && q.shapes[0].y >= r.y - 0.01 && q.shapes[0].y < r.y + r.h);
      const open = f.rooms.some(q => q !== r && !q.solid && q.purpose === r.purpose && hits(q, { x: r.x - 0.1, y: r.y - 0.1, w: r.w + 0.2, h: r.h + 0.2 }));   /* (one space cut in rectangles) */
      assert.ok(way || open, `${at} ${f.id}: ${r.label} has no way in`); }
    assert.equal(!!pit, b.means !== "humble", `${at}: a pit under every wing`);
    if (!pit) return assert.equal(regs.some(q => /^Trapdoor/.test(q.name)), false, at);
    const L = g.pieces.find(q => q.id === "tower-pit-ladder"), R = regs.filter(q => /^Trapdoor/.test(q.name)); assert.ok(L && roomOf(g, ...mid(L)) === pit, `${at}: the ladder`);
    assert.ok(forPainter(g).pieces.includes(L), `${at}: the painter sees it`); assert.ok(standing(forPainter(g)).includes(L), `${at}: the painting is checked for it`); assert.equal(R.length, 1, at); assert.deepEqual(R[0].levels, ["ground", "upper"], at);
    const s = R[0].shapes[0], sq = { x: s.x, y: s.y, w: 1, h: 1 }, u = up(p, "upper"); assert.ok(roomOf(g, s.x + 0.5, s.y + 0.5) === pit, `${at}: its foot in the pit`); assert.equal(roomOf(u, s.x + 0.5, s.y + 0.5).kit, "thporter", at);
    for (const q of u.pieces) if (q.id !== "tower-pit-trap" && !kindOf(q).hung && !kindOf(q).walk) assert.ok(!hits(q, { x: sq.x + 0.1, y: sq.y + 0.1, w: 0.8, h: 0.8 }), `${at}: ${q.id} stands on the trapdoor's square`);
    assert.ok(!hits(L, g.pieces.find(q => q.id === "tower-pit-straw")), `${at}: clear of the straw`);
    for (const q of regs) if (q !== R[0]) { const z = q.shapes[0]; assert.ok(!hits({ x: z.x, y: z.y, w: z.width, h: z.height }, sq), `${at}: one question a square`); }
    /* its head under the hatch, its foot (its face) away from it */
    const h = g.pieces.find(q => q.id === "tower-pit-hatch"), [lx, ly] = mid(L), [hx, hy] = mid(h), to = { n: ly - hy, s: hy - ly, w: lx - hx, e: hx - lx }[L.face]; assert.ok(to < 0.01, `${at}: the ladder leans to the hatch (${L.face} ${to.toFixed(2)})`); });
  each(["crumbling", "fallen"], (p, b) => { assert.ok(!stairRegions(p, Object.fromEntries(p.floors.map(f => [f.id, f.id])), { x: 0, y: 0, px: 1 }).some(q => /^Trapdoor/.test(q.name)) && !ground(p).pieces.some(q => q.kind === "ladder"), `${tag(b)}: a ruin's pit has lost its ladder and its hatch`);
    /* (0.11.1, bug check 6: "lies open" was asserted here, and every ruin's pit had four whole walls: the same rule as a standing keep's, over gaps) */
    const g = ground(p); for (const r of g.rooms.filter(r => !r.solid && !r.open && !r.bld?.startsWith("yard"))) { const on = o => [o.a, o.b].every(([x, y]) => x >= r.x - 0.01 && x <= r.x + r.w + 0.01 && y >= r.y - 0.01 && y <= r.y + r.h + 0.01);
      assert.ok(g.openings.some(o => ["door", "gap", "portcullis"].includes(o.kind) && on(o)) || g.rooms.some(q => q !== r && !q.solid && q.purpose === r.purpose && hits(q, { x: r.x - 0.1, y: r.y - 0.1, w: r.w + 0.2, h: r.h + 0.2 })), `${tag(b)}: ${r.label} has no way in`); } });
});

t("kp-53 (the second painted tower house) no bare ground shows between the paintings: just outside a building's walls, corners and the yard wall's foot too, some building's painting is laid", () => {
  each(["kept", "crumbling"], (p, b) => { for (const f of p.floors) { const Ls = framesOf(p, f).map(R => layOf(p, f, R)[0]), solid = f.rooms.concat(p.floors[0].rooms).filter(r => r.bld == null && r.solid);
    const pieces = f.pieces.concat(p.floors[0].pieces).filter(q => q.bld == null), near = (r, x, y, q) => x > r.x - q && x < r.x + r.w + q && y > r.y - q && y < r.y + r.h + q;
    const own = [...f.rooms.filter(r => r.bld != null), ...(f.roofs ?? []).filter(r => r.bld != null)], d = 0.09;
    for (const r of own) { const pts = []; for (let x = r.x - d; x <= r.x + r.w + d + 1e-9; x += (r.w + 2 * d) / 40) pts.push([x, r.y - d], [x, r.y + r.h + d]); for (let y = r.y - d; y <= r.y + r.h + d + 1e-9; y += (r.h + 2 * d) / 40) pts.push([r.x - d, y], [r.x + r.w + d, y]);
      for (const [x, y] of pts) { if (solid.some(q => near(q, x, y, 0)) || pieces.some(q => near(q, x, y, 0.7))) continue;
        const a = Math.max(0, ...Ls.map(L => layAlpha(L, x, y))); assert.ok(a > 0.5, `${tag(b)} ${f.id}: bare ground (${a.toFixed(2)}) beside ${r.id ?? r.bld} at ${x.toFixed(2)},${y.toFixed(2)}`); } } } });
});

t("kp-52 (Fable, the first painted tower house) the wing's little roof is hipped, never a gable two strips wide, and a pit that still has its floor above holds a heap of straw", () => {
  each(["kept", "abandoned"], (p, b) => { for (const r of (p.floors.at(-1).roofs ?? []).filter(q => q.bld === "tower" && !q.ridge)) assert.equal(r.form, "hip", `${tag(b)}: ${r.label}`);
    const f = ground(p), pit = f.rooms.find(r => r.purpose === "pit"); if (pit) assert.equal(roomOf(f, ...mid(f.pieces.find(q => q.id === "tower-pit-straw")))?.purpose, "pit", tag(b)); });
});

console.log(fails.length ? `keep tests: ${n} passed, ${fails.length} failed` : `keep tests: all ${n} passed`);
process.exit(fails.length ? 1 : 0);
