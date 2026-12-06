/* Unit tests for the pure logic: node tools/test/unit.mjs */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { testSmithy, segments, problems, foundryWalls, foundryLights, paintPrompt, aspectOf, wallOf } from "../../scripts/place.mjs";

let n = 0; const t = (name, f) => { try { f(); n++; } catch (e) { console.error(`FAIL: ${name}`); throw e; } };
const dir = new URL("../../scripts/", import.meta.url);

t("every script parses", () => { for (const f of readdirSync(dir)) if (f.endsWith(".mjs")) execFileSync(process.execPath, ["--check", new URL(f, dir).pathname]); });
t("hook handlers have block bodies", () => {
  for (const f of readdirSync(dir)) {
    if (!f.endsWith(".mjs")) continue;
    const src = readFileSync(new URL(f, dir), "utf8");
    const bad = src.match(/Hooks\.(on|once)\([^,]+,\s*(async\s*)?(\([^)]*\)|\w+)\s*=>(?!\s*\{)/g);
    assert.equal(bad, null, `${f}: ${bad}`);
  }
});
t("three.js licence notice is there", () => { const s = readFileSync(new URL("vendor/three.mjs", dir), "utf8").slice(0, 300); assert.match(s, /SPDX-License-Identifier: MIT/); assert.match(readFileSync(new URL("../../NOTICE.md", import.meta.url), "utf8"), /THE SOFTWARE IS PROVIDED "AS IS"/); });

const place = testSmithy(), floor = place.floors[0];
const clone = () => JSON.parse(JSON.stringify(place));

t("pl-1 the test building is sound", () => assert.deepEqual(problems(place), []));
t("pl-1 a sealed room is found", () => { const p = clone(); p.floors[0].openings = p.floors[0].openings.filter(o => o.label !== "the bedroom door"); assert.match(problems(p).join(" "), /the bedroom can't be reached/); });
t("pl-1 a window on an inside wall is found", () => { const p = clone(); p.floors[0].openings.push({ kind: "window", a: [11, 10], b: [11, 11] }); assert.match(problems(p).join(" "), /inside wall/); });
t("pl-1 an opening off every wall is found", () => { const p = clone(); p.floors[0].openings.push({ kind: "door", a: [7, 7], b: [8, 7] }); assert.match(problems(p).join(" "), /isn't on any wall/); });
t("pl-1 no front door is found", () => { const p = clone(); for (const o of p.floors[0].openings) delete o.front; assert.match(problems(p).join(" "), /no front door/); });
t("pl-1 a room reached only through a window is sealed", () => { const p = clone(); const f = p.floors[0];
  f.openings = f.openings.filter(o => o.label !== "the bedroom door"); f.openings.push({ kind: "window", a: [14, 8], b: [15, 8] }); assert.match(problems(p).join(" "), /the bedroom can't be reached/); });

t("pl-2 segments cover every wall run exactly", () => {
  const segs = segments(floor);
  floor.walls.forEach((w, wi) => {
    const len = Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]);
    const mine = segs.filter(s => s.wall === wi);
    const sum = mine.reduce((a, s) => a + Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), 0);
    assert.ok(Math.abs(sum - len) < 1e-6, `wall ${wi}: ${sum} of ${len}`);
  });
  assert.equal(segs.filter(s => s.type === "door").length, 4);
  assert.equal(segs.filter(s => s.type === "window").length, 11);
});
t("pl-2 no two segments overlap", () => {
  const segs = segments(floor), unit = [];
  for (const s of segs) { const [x0, y0] = s.a, [x1, y1] = s.b, L = Math.round(Math.hypot(x1 - x0, y1 - y0));
    for (let k = 0; k < L; k++) unit.push(`${(x0 + (x1 - x0) * (k + .5) / L).toFixed(2)},${(y0 + (y1 - y0) * (k + .5) / L).toFixed(2)}`); }
  assert.equal(new Set(unit).size, unit.length);
});

const S = { EDGE_SENSE_TYPES: { NONE: 0, LIMITED: 10, NORMAL: 20 }, WALL_MOVEMENT_TYPES: { NONE: 0, NORMAL: 20 }, WALL_DOOR_TYPES: { NONE: 0, DOOR: 1, SECRET: 2 }, WALL_DOOR_STATES: { CLOSED: 0, OPEN: 1, LOCKED: 2 } };
t("pl-3 Foundry walls", () => {
  const ws = foundryWalls(floor, { px: 100, ox: 200, oy: 160, S, scope: "mod", gen: "ground" });
  const win = ws.filter(w => w.flags.mod.part === "window"), door = ws.filter(w => w.flags.mod.part === "door");
  assert.ok(ws.every(w => w.flags.mod.gen === "ground" && Object.keys(w.flags).length === 1));
  assert.equal(win.length, 11); assert.ok(win.every(w => w.sight === 0 && w.light === 0 && w.move === 20));
  assert.equal(door.length, 4); assert.ok(door.every(w => w.door === 1 && w.ds === 0 && w.sight === 20));
  assert.ok(ws.every(w => w.c.every(Number.isInteger)));
  assert.ok(ws.every(w => w.c[0] >= 200 && w.c[2] <= 200 + 2000 && w.c[1] >= 160 && w.c[3] <= 160 + 1600 && w.c[2] >= 200 && w.c[3] >= 160));
});
t("pl-3 Foundry lights", () => { const ls = foundryLights(floor, { px: 100, ox: 0, oy: 0, scope: "mod", gen: "ground" }); assert.equal(ls.length, 7); assert.ok(ls.every(l => l.config.dim > l.config.bright && l.flags.mod.gen === "ground")); assert.equal(ls.find(l => l.flags.mod.part === "forge").config.animation.type, "torch"); });
t("pl-4 the paint prompt", () => {
  const p = paintPrompt(place);
  for (const k of floor.pieces.filter(x => x.keep)) assert.ok(p.includes(k.label), k.label);
  assert.match(p, /No black ink outlines/); assert.match(p, /straight from above/);
  assert.equal(aspectOf(place), "5:4");
  assert.equal(aspectOf({ cols: 30, rows: 30 }), "1:1"); assert.equal(aspectOf({ cols: 32, rows: 18 }), "16:9");
});
console.log(`unit: ${n} passed`);
