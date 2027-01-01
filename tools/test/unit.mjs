/* Unit tests for the pure logic: node tools/test/unit.mjs */
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { doorColour, DOOR_FALLBACK } from "../../scripts/doors.mjs";
import { wallHeight, LOW_WALL_FT, WALL_H, forPainter, standing, testSmithy, segments, problems, foundryWalls, foundryLights, paintPrompt, aspectOf, wallOf, placementProblems, deadSpace, whereIn, padTo, useZones, fixPrompt, roomInventory, DOOR_TEXTURE, roomAt, PROMPT_MAX, openingSquares } from "../../scripts/place.mjs";
import { namedPiece, drawNamed, NAMED_KEYS } from "../../scripts/named.mjs";
import { bareSquares, judgePixels, needsRepaint, bareWords, fixSpots, SAMPLE, LIMITS, lookPrompt, judgeLook, lookSpots, LOOK, pieceNamed, changedPieces, CHANGE, countPrompt, countZones, countJson, judgeCount, COUNT } from "../../scripts/check.mjs";
import { stageOf, doneWords, EXPECT } from "../../scripts/progress.mjs";
import { KINDS, burns, kindOf } from "../../scripts/catalog.mjs";
import { furnish, furnishProblems, reachable, smithyShell, houseShell, shopShell, PURPOSES, kitOf, sleepersOf } from "../../scripts/furnish.mjs";
import { describeSystem, readAnswer } from "../../scripts/describe.mjs";
import { COUNTRIES } from "../../scripts/surroundings.mjs";
import { FLIGHT, FLOOR_NAMES, floorsUp, doorSquares as edgeSquares, flightCut } from "../../scripts/floors.mjs";
import { spillWords, worstSide } from "../../scripts/stairs.mjs";
import { paintPrompt as paintPrompt2, ONE_OF, stairClear, stairEnd, ringSaid } from "../../scripts/place.mjs";
import { SQ_FT } from "../../scripts/place.mjs";
import { closeUp, apply, invert, compose, toSheet, placeholder, stairsPrompt, materialOf, pasteBox, pasteArea, MARGIN, END, SHEET, STEPS, treadTones, drawPlaceholder, spillOf, SPILL, TRIES } from "../../scripts/stairs.mjs";
import { sunTimes, darknessAt, warmthOf, lightNow, modelLightOf, roomHasWindow, EMBERS, DAY } from "../../scripts/clock.mjs";
import { seasonOf, SEASON_WORDS, yardPieces, seasonOfLand, groundOfLand, shrubOfLand, landProblems, dressYard, GROUND, MAX_TREES, LAND_SCHEMAS } from "../../scripts/yard.mjs";
import { ROLES, fightOf, ring, slowSquares, slowRects, furnitureWalls, slowRegion, fightSummary, wallsInAFight, THIN, THIN_RING, TRUNK } from "../../scripts/fight.mjs";
import { RUIN, ruinSummary } from "../../scripts/ruin.mjs";
import { ENTRANCES, COLD_LIGHT, wayDown } from "../../scripts/crypt.mjs";
import { frameOf, framesOf, frameAt, framed, yardOnly, isYard, surroundPrompt, FRAME_SHARE, ROCK_MARGIN, matchTone } from "../../scripts/frame.mjs";
import { GAP, SITE_MARGIN, SITES, sitePaths, sitePartsOf } from "../../scripts/site.mjs";
import { BACK_YARD } from "../../scripts/ranges.mjs";
import { ROOM_CLUTTER } from "../../scripts/mess.mjs";
import { farmSet, pathsLead } from "../critic/real-places.mjs";
import { OPEN_TOP, WALLS } from "../../scripts/strong.mjs";
import { HOT_WORK } from "../../scripts/furnish.mjs";
import { geometryOf } from "../review/geometry.mjs";
import { prisonFits } from "../critic/real-places.mjs";
import { CASTLES, CURTAIN_T, GATE_CLEAR, cullingFloors, levelsSeen, TOWER, GATEHOUSE, GATE_STATS } from "../../scripts/castle.mjs";
import { TOWER_SETS, turnFace, turnWords, castleFamily } from "../../scripts/castle.mjs";
import { copyTransform, laidOf } from "../../scripts/frame.mjs";
import { yardOwners, laySharp, layOf, layAlpha, layOver, LAY_IN, LAY_SIGMA, SOLID_IN, SOLID_A, CLEAR_A, CUT_PAD, CUT_BLUR, FACE_SOLID, FRAME_REACH } from "../../scripts/frame.mjs";
import { stairRegions } from "../../scripts/writer.mjs";
import { briefs as idBriefs, hashOf as idHash, wardOf as idWard } from "../review/baseline.mjs";
import { castleOnCurtain, hallOrder, castleCourt, innerGateTower } from "../critic/castle-rules.mjs";
import { retryArgs, pending, stale, joinFrame } from "../../scripts/paint.mjs";
import { CASES, CASE_IDS, benchPlace, resolveCase, caseAsk, askText, promptHash, summarise, score, lookKinds, ledgerLine, stableJson, sameModel, verdictWords } from "../../scripts/bench.mjs";
import { requestPaint } from "../../scripts/writer.mjs";
import { STALE_MS, BATCH_STALE_MS } from "../../scripts/store.mjs";
import { STORE_REV, keyOf, storeName, validEntry, storePut, estimate, START, STATS0, modeOf, modeFields, forBridge, tallyAdd, statsAdd, entryOf, tallyWords } from "../../scripts/store.mjs";
import { paintCount, roofHome, askOf, ROOF_DIM, sheetRoofs } from "../../scripts/frame.mjs";
import { SWATCH, BANDS, sheetFor, sheetOfPlace, swatchPlace, sheetPrompt, sheetParts, sliceOps, roofPlacement, layRoofs, ridgeOf, LOOKS, MATERIAL } from "../../scripts/roofsheet.mjs";
import { pickFields, worldModel } from "../../scripts/store.mjs";
import { askWords } from "../../scripts/writer.mjs";
import { SHEET2, sheetOf } from "../../scripts/stairs.mjs";
import { stubSquares } from "../../scripts/fight.mjs";
import { CONDITIONS as BCONDS } from "../../scripts/brief.mjs";
import { householdOf } from "../../scripts/surroundings.mjs";
import { standsOn, programmeOf, floorsFor as homeFloorsFor, floorsWords, unusualFloors, homePlan, stackPieces, LONGEST } from "../../scripts/ranges.mjs";
import { placeFromBrief, newTest } from "./placecache.mjs";
import { footprintOf, spoiled, shellFromBrief, briefProblems, wallsOf, normalBrief, BUILDINGS as BKINDS, SIZES as BSIZES, MEANS as BMEANS, ROOMS as BROOMS, HIDDEN as BHIDDEN, WORKS as BWORKS } from "../../scripts/brief.mjs";
import { WAYS, MASK_MODEL, GROW, SHEET_MARGIN, clampRects, rectsOfSpots, rectsOfSheet, maskWeights, containPixels, checkWay, heldLook, lookOfHeld } from "../../scripts/mask.mjs";
import { REPAINT_FOR, wantsRepaint, repaintKinds, fixOf, keepsFirst, afterPaint, noticePaint, foundWords } from "../../scripts/paint.mjs";
import { afterStairs } from "../../scripts/stairs.mjs";
import { askKey, maskFields } from "../../scripts/store.mjs";
import { draftFacts as draftFactsOf, draftFloor, DRAFT_FLOORS } from "../../scripts/frame.mjs";
import { answer as paintAnswer, draftResult, draftPaidWords, draftPicture, expireAsks } from "../../scripts/paint.mjs";
import { freeDraft, checkOver } from "../../scripts/store.mjs";
import { voteFacts, freeFloor, voteOf, voteWords, VOTE_REV, VOTE_MOST } from "../../scripts/vote.mjs";
import { DRAFT_MODEL, storeKind, draftKey, draftStorable, sendAsk, askFacts, staleAfter, draftSeenSet, draftSeenNow, draftSeenOf, draftChanged, draftWords, storeIdle, tallyOf } from "../../scripts/store.mjs";
import { fixJobs, recordWantsFix, fixNumbers, fixSummary, fixWords } from "../../scripts/bench.mjs";
import { goodsOf, flatHeap, SUN, lightSide, slopeDepth, throughFloor, floorRunsOn } from "../../scripts/render.mjs";
import { thingOf, thingBox, drawThing, THING_KEYS, chairFace } from "../../scripts/things.mjs";
import { roofShape, roofWords } from "../../scripts/roofsheet.mjs";
import { SIGNS, TIERS, EXCUSED, SETTING_HEAD, livedWords, groupOf, tierOf, kindShort, settingWords, groundSetting } from "../../scripts/lived.mjs";
import { stairsWords } from "../../scripts/stairs.mjs";

/* KEEP=1 runs on past a failure and lists every failing id at the end (castles part 4, slice E) */
/* SHARD=i/k runs every k-th test from the i-th (tools/test/all.mjs runs all k at once); the tests share no state but caches */
let n = 0, seen = 0; const [SI, SK] = (process.env.SHARD ?? "0/1").split("/").map(Number), skip = name => (ONLY && !ONLY.test(name)) || seen++ % SK !== SI;
const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null, KEEP = !!process.env.KEEP, failed = [];
const failOf = (name, e) => { console.error(`FAIL: ${name}`); if (!KEEP) throw e; console.error(`  ${String(e?.message ?? e).split("\n")[0].slice(0, 400)}`); failed.push(name.split(" ")[0]); };
const t = (name, f) => { if (skip(name)) return; newTest(); try { f(); n++; } catch (e) { failOf(name, e); } };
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
  assert.equal(segs.filter(s => s.type === "door").length, 5);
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
  assert.equal(win.length, 11); assert.ok(win.every(w => w.sight === 0 && w.light === 20 && w.move === 20));   /* 0.5.0 (cl-1): a window stops the model's lights */
  assert.equal(door.length, 5); assert.ok(door.every(w => w.door === 1 && w.ds === 0 && w.sight === 20));
  /* rn-4: Foundry draws every leaf; a pair's two leaves hinge on their outer jambs, so their first points are the doorway's two ends */
  assert.ok(door.every(w => w.animation?.type === "swing" && w.animation.texture === DOOR_TEXTURE));
  const segs = segments(floor), pair = ws.filter((w, i) => segs[i].opening?.pair);
  assert.equal(pair.length, 2); assert.deepEqual(pair.map(w => w.c[0]).sort((x, y) => x - y), [700, 900], JSON.stringify(pair.map(w => w.c)));
  /* each outside leaf swings into the building: its free end goes toward (-dy, dx) times its direction, and that side is a room */
  const inside = w => { const [ax, ay, bx, by] = w.c.map((v, i) => (v - (i % 2 ? 160 : 200)) / 100), k = w.animation.direction;
    return !!roomAt(floor, (ax + bx) / 2 - (by - ay) * 0.5 * k, (ay + by) / 2 + (bx - ax) * 0.5 * k); };
  assert.ok(door.every(inside), JSON.stringify(door.map(w => [w.c, w.animation.direction])));
  assert.deepEqual(pair.map(w => w.animation.direction).sort(), [-1, 1], "a pair's leaves run opposite ways, so they open the same side");
  assert.ok(ws.every(w => w.c.every(Number.isInteger)));
  assert.ok(ws.every(w => w.c[0] >= 200 && w.c[2] <= 200 + 2000 && w.c[1] >= 160 && w.c[3] <= 160 + 1600 && w.c[2] >= 200 && w.c[3] >= 160));
});
t("dr-1 the door's colour: the median brown near the doors, darkened; the fallback with too few", () => {
  const w = 40, h = 20, px = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { const x = i % w, brown = x < 20; px.set(brown ? [x % 2 ? 120 : 100, 80, 50, 255] : [90, 140, 70, 255], i * 4); }
  /* a door on the line y = 10 from x 5 to 15, reach 5: brown pixels on both sides of the median red (100 and 120) */
  const c = doorColour(px, w, h, [[5, 10, 15, 10]], 5);
  assert.deepEqual(c.slice(1), [Math.round(80 * 0.78), Math.round(50 * 0.78)]); assert.ok(c[0] === Math.round(100 * 0.78) || c[0] === Math.round(120 * 0.78));
  assert.deepEqual(doorColour(px, w, h, [[30, 10, 35, 10]], 2), DOOR_FALLBACK, "green grass only: the fallback");
});
t("pl-3 Foundry lights by Pathfinder's sizes", () => { const ls = foundryLights(floor, { px: 100, ox: 0, oy: 0, scope: "mod", gen: "ground" }); assert.equal(ls.length, 4); assert.ok(ls.every(l => l.config.dim > l.config.bright && l.flags.mod.gen === "ground")); assert.equal(ls.find(l => l.flags.mod.part === "forge").config.animation.type, "torch");
  const by = k => ls.filter(l => l.flags.mod.part === k).map(l => [l.config.bright, l.config.dim]);
  assert.deepEqual(by("candle"), [[0, 10], [0, 10]]); assert.deepEqual(by("forge"), [[20, 40]]); assert.deepEqual(by("hearth"), [[20, 40]]); });
t("pl-4 the paint prompt names every piece, room by room, and says bare stays bare", () => {
  const p = paintPrompt(place);
  for (const k of floor.pieces.filter(x => !x.part && x.kind !== "anvil")) assert.ok(p.includes(k.label), k.label);
  assert.match(p, /a wooden table with four chairs at about \d+% across/); assert.equal(p.match(/a barrel of scrap iron at about/g).length, 2, "each piece once, with its place");
  assert.match(p, /- the bedroom \(floor of worn wooden planks\): a bed at about 84% across and 77% down/); assert.match(p, /a candle on the wooden table/);
  assert.match(p, /Doorways \(four\)/); assert.match(p, /double front doorway in the bottom wall of the smithy[^;]*, two squares wide/); assert.match(p, /paint NO door anywhere/); assert.doesNotMatch(p, /leaves/); assert.match(p, /Windows \(eleven/);
  assert.match(p, /Bare floor in the render is bare floor/); assert.match(p, /\nThe setting, for anything small you add: /);
  assert.match(p, /no drawn lines and no black ink outlines/); assert.match(p, /straight from above/); assert.doesNotMatch(p, /Last time/);
  assert.match(paintPrompt(place, floor, { bare: ["the floor in the top-right corner of the bedroom"] }), /These spots are bare floor with nothing on them: the floor in the top-right corner of the bedroom/);
  assert.ok(p.length < 8000, `${p.length} characters: the bridge cuts at 8000`);
  assert.equal(aspectOf(place), "5:4");
  assert.equal(aspectOf({ cols: 30, rows: 30 }), "1:1"); assert.equal(aspectOf({ cols: 32, rows: 18 }), "16:9");
});
t("pl-4 padTo pads to the image model's ratio", () => {
  assert.deepEqual(padTo(place), { aspect: "5:4", cols: 20, rows: 16, ox: 0, oy: 0 });
  const w = padTo({ cols: 30, rows: 17 }); assert.equal(w.aspect, "16:9"); assert.ok(Math.abs(w.cols / w.rows - 16 / 9) < 1e-3 && w.rows === 17 && w.ox > 0 && w.oy === 0);
  const t2 = padTo({ cols: 10, rows: 19 }); assert.ok(Math.abs(t2.cols / t2.rows - eval(t2.aspect.replace(":", "/"))) < 1e-3 && t2.cols >= 10 && t2.rows >= 19);
});
t("pl-6 every light has its fixture; a wide door is refused", () => {
  const p = clone(); p.floors[0].lights.push({ kind: "lamp", x: 5, y: 5, bright: 20, dim: 40, color: "#fff" }); assert.match(problems(p).join(" "), /lamp light at 5,5 has no fixture/);
  const q = clone(); q.floors[0].openings.push({ kind: "door", a: [3, 2], b: [5, 2], front: true }); q.floors[0].openings = q.floors[0].openings.filter(o => !(o.kind === "window" && o.a[0] === 4 && o.a[1] === 2));
  assert.match(problems(q).join(" "), /isn't one square wide/);
});
t("pl-7 clear floor: the corner pair where one can't open is refused", () => {
  /* 0.1.0's painting: two cabinets meeting in the bedroom's corner */
  const p = clone(), f = p.floors[0]; f.pieces = f.pieces.filter(x => x.id !== "washstand");
  f.pieces.push({ id: "cab-a", kind: "wardrobe", label: "a cabinet", x: 16.3, y: 8.15, w: 1.5, h: 0.6, z: 6, face: "s" }, { id: "cab-b", kind: "wardrobe", label: "a cabinet", x: 17.25, y: 8.75, w: 0.6, h: 1.3, z: 6, face: "w" });
  assert.match(placementProblems(p).join(" "), /a cabinet \(cab-b\) stands in the clear floor a cabinet \(cab-a\) needs/);
});
t("pl-7 nothing in a door's squares, nothing tall against a window, nothing across a wall", () => {
  const p = clone(), f = p.floors[0]; f.pieces.push({ id: "box", kind: "crate", label: "a crate", x: 14.1, y: 8.1, w: 0.8, h: 0.8, z: 2 });
  assert.match(placementProblems(p).join(" "), /a crate \(box\) stands in front of the bedroom door/);
  const q = clone(); q.floors[0].pieces.push({ id: "tall", kind: "wardrobe", label: "a tall cupboard", x: 4.0, y: 2.2, w: 1.2, h: 0.6, z: 6, face: "s" });
  assert.match(placementProblems(q).join(" "), /a tall cupboard \(tall\) is tall and stands against a window/);
  const r = clone(); r.floors[0].pieces.push({ id: "x", kind: "crate", label: "a long crate", x: 10.5, y: 6.2, w: 1.2, h: 0.6, z: 2 });
  assert.match(placementProblems(r).join(" "), /a long crate \(x\) crosses a wall/);
  const s2 = clone(); s2.floors[0].pieces.push({ id: "shed", kind: "woodpile", label: "a woodpile", x: 18.3, y: 12, w: 1, h: 1, z: 3 }, { id: "in", kind: "woodpile", label: "a woodpile", x: 17.2, y: 12.6, w: 1, h: 1, z: 3 });
  assert.match(placementProblems(s2).join(" "), /a woodpile \(in\) reaches into the bedroom/);
  const low = clone(); low.floors[0].pieces.push({ id: "desk", kind: "bench", label: "a desk", x: 12.2, y: 13.1, w: 1, h: 0.7, z: 2.5, face: "n" });
  assert.doesNotMatch(placementProblems(low).join(" "), /a desk \(desk\) is tall/);
});
t("pl-7 room to fight and dead space", () => {
  const p = clone(), f = p.floors[0]; for (let x = 11.2; x < 17.5; x += 1) for (let y = 8.9; y < 11.4; y += 1) f.pieces.push({ id: `c${x}${y}`, kind: "crate", label: "a crate", x, y, w: 0.9, h: 0.9, z: 2 });
  assert.match(placementProblems(p).join(" "), /the bedroom has only \d+ clear squares of 42/);
  const q = clone(), g = q.floors[0]; g.pieces = g.pieces.filter(x => x.id !== "washstand");
  assert.match(deadSpace(g).join(" "), /The top-right corner of the bedroom is bare/);
  const r = clone(), h = r.floors[0]; h.pieces = h.pieces.filter(x => x.id !== "sideboard" && x.id !== "water-barrel");
  assert.match(deadSpace(h).join(" "), /(bottom wall|bottom-left corner|bottom-right corner) of the living room and kitchen (is|are) bare/);
  assert.deepEqual(deadSpace(floor), []);
});
t("pl-7 the catalogue covers every piece of the test building", () => { for (const p of floor.pieces) assert.ok(KINDS[p.kind], p.kind); assert.equal(useZones({ kind: "table", x: 0, y: 0, w: 2, h: 1 }).length, 4); });
t("pl-4 whereIn says corner, wall or free-standing", () => {
  const r = { x: 0, y: 0, w: 6, h: 6 };
  assert.equal(whereIn({ x: 0.1, y: 0.1, w: 1, h: 1 }, r), "in the top-left corner"); assert.equal(whereIn({ x: 2, y: 5.2, w: 1, h: 0.7 }, r), "against the bottom wall");
  assert.equal(whereIn({ x: 2.5, y: 2.5, w: 1, h: 1 }, r), "free-standing in the middle of the room"); assert.equal(whereIn({ x: 4, y: 1, w: 1, h: 1 }, r), "free-standing in the upper right of the room");
});

/* the check after painting, on made-up pixels: flat floors, then a dark block on bare floor, then a bright busy daylight patch */
const W = place.cols * SAMPLE, H = place.rows * SAMPLE;
const picture = paint => { const data = new Uint8ClampedArray(W * H * 4); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const [r, g, b] = paint(i / SAMPLE, j / SAMPLE, i, j); const k = (j * W + i) * 4; data[k] = r; data[k + 1] = g; data[k + 2] = b; data[k + 3] = 255; } return { data, width: W, height: H }; };
const plain = (x, y, i, j) => { const n = ((i * 7 + j * 13) % 9) - 4; return [130 + n * 2, 110 + n * 2, 80 + n * 2]; };
t("ck-1 bare squares come from the model", () => {
  const b = bareSquares(place); assert.ok(b.length > 120);
  assert.ok(!b.some(q => q.x === 4 && q.y === 7), "the stump's square isn't bare"); assert.ok(b.some(q => q.x === 7 && q.y === 7 && q.zone === "smithy"));
  assert.ok(b.some(q => q.zone === "outside")); assert.ok(!b.some(q => q.zone === "outside" && q.x >= 1 && q.x <= 18 && q.y >= 1 && q.y <= 14), "nothing hugging the building");
});
t("ck-1 a flat painting passes; something dark on bare floor is a run and asks for the repaint", () => {
  const ok = judgePixels(place, floor, picture(plain)); assert.equal(ok.runs, 0); assert.equal(needsRepaint(ok), false);
  const cab = judgePixels(place, floor, picture((x, y, i, j) => (x >= 12 && x < 14 && y >= 10 && y < 12) ? [40, 30, 22] : plain(x, y, i, j)));
  assert.ok(cab.runs >= 3, JSON.stringify(cab.flagged)); assert.equal(needsRepaint(cab), true);
  assert.ok(cab.flagged.every(q => q.zone === "bedroom" && q.x >= 12 && q.x < 14 && q.y >= 10 && q.y < 12));
  assert.deepEqual(bareWords(place, floor, cab.flagged), ["the floor in the left part of the bedroom", "the floor in the middle part of the bedroom"]);
  const lone = judgePixels(place, floor, picture((x, y, i, j) => (x >= 16 && x < 17 && y >= 9 && y < 10) ? [40, 30, 22] : plain(x, y, i, j)));
  assert.equal(lone.flagged.length, 1); assert.equal(lone.runs, 0); assert.equal(needsRepaint(lone), false);
});
t("ck-4 the repaint edits the painting at the runs' spots only, and lists those rooms again", () => {
  const cab = judgePixels(place, floor, picture((x, y, i, j) => ((x >= 12 && x < 14 && y >= 10 && y < 12) || (x === 16 && y === 9)) ? [40, 30, 22] : plain(x, y, i, j)));
  const spots = fixSpots(place, floor, cab.flagged);
  assert.deepEqual(spots.map(s => [s.zone, s.squares]), [["bedroom", 4]], "one run is one spot; a lone square is none");
  assert.match(spots[0].words, /an area about 2 by 2 squares, centred about 65% from the left and 69% from the top of the picture/);
  const f = fixPrompt(place, floor, { spots });
  assert.match(f, /Edit it: change only the spots/); assert.match(f, /of the bedroom, an area .* \(plain worn wooden planks\)/);
  const bed = roomInventory(floor, padTo(place)).find(r => r.id === "bedroom").line, smithy = roomInventory(floor, padTo(place)).find(r => r.id === "smithy").line;
  assert.ok(f.includes(bed)); assert.ok(!f.includes(smithy)); assert.ok(f.length < 8000);
});
t("ck-1 smooth soot in a room with a fire is allowed wear; something dark with structure there is not", () => {
  const soot = judgePixels(place, floor, picture((x, y, i, j) => (x >= 6 && x < 8 && y >= 9 && y < 11) ? [60, 52, 44] : plain(x, y, i, j)));
  assert.equal(soot.flagged.length, 0, JSON.stringify(soot.flagged));
  const thing = judgePixels(place, floor, picture((x, y, i, j) => (x >= 6 && x < 8 && y >= 9 && y < 11) ? (((i >> 1) + (j >> 1)) % 2 ? [20, 16, 12] : [90, 70, 50]) : plain(x, y, i, j)));
  assert.ok(thing.runs >= 3, JSON.stringify(thing.flagged));
});
t("ck-1 bright busy daylight is not something added", () => {
  const sun = judgePixels(place, floor, picture((x, y, i, j) => (x >= 4 && x < 6 && y >= 2 && y < 4) ? (((i + j) % 4) < 2 ? [250, 240, 200] : [150, 130, 100]) : plain(x, y, i, j)));
  assert.equal(sun.runs, 0, JSON.stringify(sun.flagged));
});
t("ck-2 a door painted over as wall is reported", () => {
  const segs = segments(floor), wallish = [150, 150, 150];
  const flat = picture((x, y, i, j) => segs.some(s => s.type !== "door" && Math.abs((s.a[1] === s.b[1] ? y - s.a[1] : x - s.a[0])) < 0.2 && (s.a[1] === s.b[1] ? x >= Math.min(s.a[0], s.b[0]) && x <= Math.max(s.a[0], s.b[0]) : y >= Math.min(s.a[1], s.b[1]) && y <= Math.max(s.a[1], s.b[1]))) ? wallish
    : segs.some(s => s.type === "door" && Math.abs((s.a[1] === s.b[1] ? y - s.a[1] : x - s.a[0])) < 0.2 && (s.a[1] === s.b[1] ? x >= Math.min(s.a[0], s.b[0]) && x <= Math.max(s.a[0], s.b[0]) : y >= Math.min(s.a[1], s.b[1]) && y <= Math.max(s.a[1], s.b[1]))) ? [90, 55, 25] : plain(x, y, i, j));
  const j1 = judgePixels(place, floor, flat); assert.ok(j1.doors.every(d => !d.likeWall), JSON.stringify(j1.doors));
  const j2 = judgePixels(place, floor, picture((x, y, i, j) => Math.abs(y - 14) < 0.2 && x >= 2 && x <= 18 ? wallish : plain(x, y, i, j)));
  assert.ok(j2.doors.filter(d => d.likeWall && d.a[1] === 14).length === 2, JSON.stringify(j2.doors));
  assert.equal(LIMITS.allowed, 2);
});
t("ck-13 an arrow slit is never said to look like solid wall; an ordinary window still is", () => {
  const tower = placeFromBrief({ kind: "tower", size: "small", means: "comfortable", condition: "kept", seed: 1 }), g = tower.floors.find(f => f.id === "ground");
  assert.ok(g.openings.some(o => o.slit));
  const j = judgePixels(tower, g, { data: new Uint8ClampedArray(tower.cols * SAMPLE * tower.rows * SAMPLE * 4).fill(150), width: tower.cols * SAMPLE, height: tower.rows * SAMPLE }); assert.equal(j.windows.length, 0); assert.ok(j.doors.length >= 2);
  assert.ok(judgePixels(place, floor, picture(() => [150, 150, 150])).windows.some(w => w.likeWall));
});
t("ck-5 the look: its prompt lists the model's pieces with where the render shows them, and asks for JSON", () => {
  const p = lookPrompt(place, floor);
  assert.match(p, /Picture 1 is the render/); assert.match(p, /Picture 2 is the painting/);
  assert.match(p, /a washstand at about 85% across and 53% down/); assert.match(p, /Outside on the grass: the forge's stone chimney at about 8% across/);
  assert.match(p, /right beside a listed piece/); assert.match(p, /Answer with JSON only/); assert.ok(p.length < 12000);
});
t("ck-5 the look's answer is read against the model: furniture or half a square counts, a box over a listed piece is that piece, moved pieces count", () => {
  const ans = "Here it is:\n```json\n" + JSON.stringify({ added: [
    { what: "a washstand", x: 56, y: 62, w: 5, h: 5, furniture: true, beside: "the wall pegs" },   /* beside the pegs: 1 x 0.8 squares, counts */
    { what: "a bucket", x: 40, y: 50, w: 2, h: 2, furniture: false },                               /* small and loose: minor */
    { what: "a pile of sacks", x: 30, y: 30, w: 5, h: 5, furniture: false },                       /* 1 x 0.8 = 0.8 of a square: counts */
    { what: "the bed again", x: 80, y: 73, w: 9, h: 8, furniture: true },                           /* over the model's bed: the same piece */
    { what: "junk", x: "a", y: 1, w: 1, h: 1 }], missing: [{ what: "a washstand", x: 85, y: 53 }, { what: "a dragon", x: 1, y: 1 }] }) + "\n```";
  const l = judgeLook(place, floor, ans);
  assert.equal(l.added.length, 4, "a malformed entry is dropped");
  assert.deepEqual(l.added.map(x => [x.what, x.zone, x.major]), [["a washstand", "bedroom", true], ["a bucket", "smithy", false], ["a pile of sacks", "smithy", true], ["the bed again", "bedroom", false]]);
  assert.ok(l.added[3].same);
  assert.deepEqual(l.missing.map(m => m.major), [true, false], "a missing piece counts only when it is one of the model's");
  assert.ok(l.missing[0].moved, "the washstand listed as added elsewhere and missing here is one moved piece");
  assert.equal(l.major, 2, "the moved washstand counts once");
  assert.match(judgeLook(place, floor, "I see nothing wrong.").error, /wasn't JSON/);
  assert.match(judgeLook(place, floor, '{"a": 1} and then {"b": 2}').error, /wasn't JSON/);
  /* short or empty words name nothing; coordinates that aren't numbers are dropped; one piece named twice counts once */
  const odd = judgeLook(place, floor, JSON.stringify({ added: [], missing: [{ what: "a ", x: 1, y: 1 }, { what: "bed", x: "?", y: 3 }, { what: "the bed", x: 84, y: 77 }, { what: "a bed", x: 84, y: 77 }, { what: "a", x: 2, y: 2 }] }));
  assert.deepEqual(odd.missing.map(m => [m.what, m.major]), [["a", false], ["the bed", true], ["a bed", false], ["a", false]]);
  assert.equal(odd.major, 1);
  assert.equal(pieceNamed(standing(floor), "washstands")?.id, "washstand"); assert.equal(pieceNamed(standing(floor), "the bedside table")?.id, "nightstand");
  assert.equal(pieceNamed(standing(floor), "a cabinet"), null);
  assert.equal(judgeLook(place, floor, "Sure:\n```json\n{\"added\": [], \"missing\": []}\n```\nThat's all {done}.").major, 0, "a fenced block is read even with braces around it");
  assert.equal(judgeLook(place, floor, '{"added": [], "missing": []}').major, 0);
  /* u-10 (0.4.2): an answer in thousandths is read as thousandths, the same as in percent; one off even that scale is unreadable */
  const k = JSON.parse(ans.split("```json\n")[1].split("\n```")[0]), x10 = o => ({ ...o, ...Object.fromEntries(["x", "y", "w", "h"].filter(q => Number.isFinite(o[q])).map(q => [q, o[q] * 10])) });
  const th = judgeLook(place, floor, JSON.stringify({ added: k.added.map(x10), missing: k.missing.map(x10) }));
  assert.ok(th.thousandths && !l.thousandths); assert.equal(th.major, l.major);
  assert.deepEqual(th.added.map(x => [x.what, x.zone, x.major, x.pct.x, x.pct.y]), l.added.map(x => [x.what, x.zone, x.major, x.pct.x, x.pct.y]));
  assert.match(judgeLook(place, floor, JSON.stringify({ added: [{ what: "a crate", x: 2040, y: 5430, w: 50, h: 50, furniture: true }], missing: [] })).error, /off the scale/);
  const edge = judgeLook(place, floor, JSON.stringify({ added: [{ what: "a crate", x: 90, y: 40, w: 25, h: 10, furniture: true }], missing: [] }));
  assert.ok(!edge.thousandths && edge.added[0].pct.x === 103, "a percent box running past the edge stays percent (review)");
  const u10 = judgeLook(place, floor, JSON.stringify({ added: [{ what: "a crate", x: 204, y: 543, w: 40, h: 40, furniture: true }], missing: [] }));
  assert.ok(u10.thousandths && !u10.error && u10.added[0].pct.x === 22 && u10.added[0].pct.y === 56, "the values seen in u-10 land inside the picture");
  const spots = lookSpots(place, floor, l);
  assert.equal(spots.length, 2); assert.match(spots[0].words, /a washstand beside the wall pegs in the bedroom, centred about 59% from the left and 65% from the top/);
  assert.ok(!fixPrompt(place, floor, { spots: [], missing: [{ what: "a washstand", pct: { x: 85, y: 53 }, zone: "bedroom" }] }).includes("Something was painted"), "no empty remove list when only a piece moved");
  const f = fixPrompt(place, floor, { spots, missing: [{ what: "a washstand", pct: { x: 85, y: 53 }, zone: "bedroom" }] });
  assert.match(f, /a washstand beside the wall pegs in the bedroom.*\(plain worn wooden planks\)/); assert.match(f, /not at their own places.*\n- a washstand, centred about 85% from the left and 53% from the top/);
  assert.equal(LOOK.major, 0.5);
});

t("ck-7 a listed piece the look names is that piece: a little off passes, far off is a copy or the piece moved, never 'not in the list'", () => {
  const ans = a => JSON.stringify(a);
  const near = judgeLook(place, floor, ans({ added: [{ what: "a coal bin", x: 17, y: 28, w: 4, h: 6, furniture: true }], missing: [] }));
  assert.ok(near.added[0].drift && near.added[0].same && !near.added[0].major, "the coal bin a square off its place is the coal bin"); assert.equal(near.major, 0);
  const copy = judgeLook(place, floor, ans({ added: [{ what: "a coal bin", x: 60, y: 60, w: 5, h: 7, furniture: true }], missing: [] }));
  assert.equal(copy.added[0].piece, "coal"); assert.ok(copy.added[0].major && !copy.added[0].moved); assert.equal(copy.major, 1);
  const [cs] = lookSpots(place, floor, copy);
  assert.match(cs.words, /is a second bin of coal: the list has one, centred about 14% from the left and 28% from the top; keep that one exactly where it is and remove only this copy/);
  assert.ok(!/not in the list/.test(cs.words) && !cs.moved);
  const moved = judgeLook(place, floor, ans({ added: [{ what: "a coal bin", x: 60, y: 60, w: 5, h: 7, furniture: true }], missing: [{ what: "a bin of coal", x: 14, y: 28 }] }));
  assert.ok(moved.added[0].moved && moved.missing[0].moved); assert.equal(moved.major, 1, "a moved piece counts once");
  const [ms] = lookSpots(place, floor, moved);
  assert.match(ms.words, /is a bin of coal away from its own place \(centred about 14% from the left and 28% from the top\): move it back there/); assert.ok(ms.moved); assert.equal(ms.piece, "coal");
  /* four chairs: "a chair" names no one piece, so an extra chair is an extra */
  const chair = judgeLook(place, floor, ans({ added: [{ what: "a chair", x: 40, y: 60, w: 3, h: 4, furniture: true }], missing: [] }));
  assert.equal(chair.added[0].piece, undefined); assert.match(lookSpots(place, floor, chair)[0].words, /is not in the list/);
  /* seen a little off and also listed missing: it is there, so neither counts */
  const both = judgeLook(place, floor, ans({ added: [{ what: "a coal bin", x: 17, y: 28, w: 4, h: 6, furniture: true }], missing: [{ what: "a bin of coal", x: 14, y: 28 }] }));
  assert.equal(both.major, 0); assert.ok(both.missing[0].drift && !both.missing[0].major);
  /* a piece of a kind the model has more than one of, however labelled, is no one piece: the water barrel beside the scrap barrels */
  const two = judgeLook(place, floor, ans({ added: [{ what: "a water barrel", x: 60, y: 60, w: 5, h: 7, furniture: true }], missing: [] }));
  assert.equal(two.added[0].piece, undefined, "three barrels");
  /* within reach but through a wall, in the next room: not drift */
  const wall = judgeLook(place, floor, ans({ added: [{ what: "a sideboard", x: 77, y: 51, w: 8, h: 4, furniture: true }], missing: [] }));
  assert.equal(wall.added[0].zone, "bedroom"); assert.ok(!wall.added[0].drift && wall.added[0].major);
  assert.equal(LOOK.near, 1.5);
});
t("ck-7 a pixel run beside a listed piece names it, keeps it, and asks it back if it is what stands there", () => {
  const zone = floor.rooms.find(r => r.id === "smithy") ? "smithy" : floor.rooms[0].id;
  const [s] = fixSpots(place, floor, [{ x: 4, y: 3, zone, run: true }, { x: 4, y: 4, zone, run: true }]);
  assert.deepEqual(s.near.sort(), ["bellows", "coal"]);
  assert.match(s.words, /a bin of coal \(its own place is centred about 14% from the left and 28% from the top\)/);
  assert.match(s.words, /belong right beside this spot: keep them, and if what stands on the spot is one of them painted off its place, move it back to its own place instead of removing it/);
  const [far] = fixSpots(place, floor, [{ x: 7, y: 6, zone, run: true }, { x: 7, y: 5, zone, run: true }]);
  assert.deepEqual(far.near, []); assert.ok(!/keep/.test(far.words));
  const [yard] = fixSpots(place, floor, [{ x: 19, y: 9, zone: "outside", run: true }, { x: 19, y: 10, zone: "outside", run: true }]);
  assert.deepEqual(yard.near, ["woodpile"], "outside, beside the stack of firewood");
});
t("ck-7 the repaint against the first painting: a listed piece wiped is found, the rest pass, a whole-picture shift is allowed for", () => {
  const W = place.cols * SAMPLE, H = place.rows * SAMPLE, mk = f => { const d = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = (y * W + x) * 4, v = f(x, y); d[k] = v; d[k + 1] = v; d[k + 2] = v; d[k + 3] = 255; } return { width: W, height: H, data: d }; };
  const a = mk((x, y) => 100 + (x * 7 + y * 3) % 20);
  const inCoal = (x, y) => x >= 2.2 * SAMPLE && x < 3.3 * SAMPLE && y >= 3.9 * SAMPLE && y < 5 * SAMPLE;
  const b = mk((x, y) => 103 + (x * 7 + y * 3) % 20 + (inCoal(x, y) ? 50 : 0));
  const c = changedPieces(place, floor, a, b);
  assert.equal(c.median, 3); assert.equal(c.limit, CHANGE.least);
  assert.deepEqual(c.pieces.filter(x => x.changed).map(x => x.id), ["coal"]);
  assert.ok(!c.pieces.some(x => x.id === "rug" || x.id === "pegs" || x.id === "anvil"), "flat, hung and on-top pieces aren't judged");
  /* the whole repaint lighter (median 17): the limit follows it, but never past CHANGE.most, so a wipe still shows */
  const shifted = changedPieces(place, floor, a, mk((x, y) => 117 + (x * 7 + y * 3) % 20 + (inCoal(x, y) ? 30 : 0)));
  assert.equal(shifted.limit, CHANGE.most); assert.deepEqual(shifted.pieces.filter(x => x.changed).map(x => x.id), ["coal"]);
  assert.throws(() => changedPieces(place, floor, a, { width: 10, height: 10, data: new Uint8ClampedArray(400) }), /differ in size/);
  assert.equal(CHANGE.lost, 8);
  assert.deepEqual(changedPieces(place, floor, a, a).pieces.filter(x => x.changed), []);
});

/* fu-1: the furnishing engine on the three fixed shells, over many layout numbers */
const SHELLS = { smithy: () => smithyShell(testSmithy()), house: houseShell, shop: shopShell };
t("fu-1 every shell is sound bare", () => { for (const [k, f] of Object.entries(SHELLS)) assert.deepEqual(problems(f()).filter(x => !/bare|corner/.test(x)), [], k); });
t("fu-1 every layout keeps every rule (seeds 1 to 12)", () => {
  for (const [k, f] of Object.entries(SHELLS)) for (let seed = 1; seed <= 12; seed++) {
    const p = furnish(f(), { seed }), fl = p.floors[0], at = `${k} seed ${seed}`;
    assert.deepEqual(furnishProblems(p), [], at);
    assert.deepEqual(p.furnished.missed, [], at); assert.deepEqual(p.furnished.skipped, [], at);
    for (const r of fl.rooms) assert.ok(reachable(fl, r, fl.pieces), `${at}: ${r.label} can't be crossed to every door and piece`);
    /* every room holds its whole list, every light has its fixture, ids are unique */
    for (const r of fl.rooms) for (const st of [...kitOf(r).anchor, ...kitOf(r).groups, ...kitOf(r).storage].filter(st => !st.optional)) assert.ok(fl.pieces.some(q => q.id === st.id), `${at}: ${st.label} in ${r.label}`);
    for (const l of fl.lights) assert.ok(fl.pieces.some(q => q.id === l.fixture), `${at}: light ${l.kind}`);
    assert.equal(new Set(fl.pieces.map(q => q.id)).size, fl.pieces.length, `${at}: ids`);
    for (const q of fl.pieces) assert.ok(KINDS[q.kind], `${at}: ${q.kind} isn't in the catalogue`);
  }
});
t("fu-1 the same seed gives the same layout, another seed may differ", () => {
  for (const f of Object.values(SHELLS)) assert.deepEqual(furnish(f(), { seed: 5 }), furnish(f(), { seed: 5 }));
  for (const f of Object.values(SHELLS)) { const shapes = new Set(); for (let seed = 1; seed <= 12; seed++) shapes.add(JSON.stringify(furnish(f(), { seed }).floors[0].pieces)); assert.ok(shapes.size > 1, "twelve layout numbers give more than one layout"); }
});
t("fu-2 pieces sit where that kind of room keeps them", () => {
  for (let seed = 1; seed <= 6; seed++) {
    const sm = furnish(SHELLS.smithy(), { seed }).floors[0], by = id => sm.pieces.find(q => q.id === id), gap = (a, b) => Math.hypot(Math.max(0, a.x - (b.x + b.w), b.x - (a.x + a.w)), Math.max(0, a.y - (b.y + b.h), b.y - (a.y + a.h)));
    assert.ok(sm.pieces.some(q => q.kind === "chimney" && q.id === "forge-chimney"), "the forge has its chimney");
    assert.ok(gap(by("stump"), by("forge")) < 2.5, "the anvil is a step from the forge");
    assert.ok(gap(by("bellows"), by("forge")) < 0.5, "the bellows are at the forge");
    const sh = furnish(SHELLS.shop(), { seed }).floors[0], c = sh.pieces.find(q => q.id === "counter"), front = sh.openings.find(o => o.front);
    assert.equal(front.a[1], front.b[1], "the shop's front door is in a top or bottom wall"); assert.notEqual(c.face, front.a[1] > c.y ? "n" : "s", "the counter doesn't turn its back on the front door");   /* (0.19.0: it stands before the door to the home, so it can face along the shop) */
    const behind = sh.pieces.find(q => q.id === "shop-shelves-1"); assert.ok(gap(behind, c) < 2.5, "shelves stand by the counter");
    for (const fl of [sm, sh]) for (const q of fl.pieces.filter(q => KINDS[q.kind]?.hung)) for (const o of fl.openings) {
      const ob = { x: Math.min(o.a[0], o.b[0]), y: Math.min(o.a[1], o.b[1]), w: Math.abs(o.b[0] - o.a[0]), h: Math.abs(o.b[1] - o.a[1]) };
      assert.ok(gap(q, ob) > 0.05, `${q.label} hangs across ${o.label ?? "a window"}`); }
    const hs = furnish(SHELLS.house(), { seed }).floors[0], bed = hs.pieces.find(q => q.id === "bed"), ns = hs.pieces.find(q => q.id === "nightstand");
    assert.ok(gap(bed, ns) < 0.5, "the bedside table is beside the bed");
    const br = hs.rooms.find(r => r.purpose === "bedroom"), z = useZones(bed)[0]; assert.ok(z.x >= br.x - 0.01 && z.x + z.w <= br.x + br.w + 0.01 && z.y >= br.y - 0.01 && z.y + z.h <= br.y + br.h + 0.01, "the bed's open side faces into the room");
  }
});
t("pg-1 the panel's stages follow the paint flag", () => {
  const now = { server: 1e6, local: 5e6 };
  assert.equal(stageOf(null, now), null);
  const w = stageOf({ state: "waiting", round: 1, at: 990000 }, now); assert.equal(w.kind, "active"); assert.equal(w.step, "paint"); assert.equal(w.clock, "server"); assert.equal(w.expect, EXPECT.paint);
  assert.equal(stageOf({ state: "waiting", round: 2, at: 1 }, now).step, "repaint");
  const c = stageOf({ state: "done", round: 1, done: 5e6 - 3000 }, now); assert.equal(c.step, "check"); assert.equal(c.clock, "local");
  assert.equal(stageOf({ state: "done", round: 1, done: 5e6 - 11 * 60e3 }, now).kind, "done");
  const c2 = stageOf({ state: "done", round: 1, done: 1, doneAt: 1e6 - 2000 }, now); assert.equal(c2.clock, "server"); assert.equal(c2.since, 1e6 - 2000);   /* 0.2.1: the server's clock wins */
  assert.equal(stageOf({ state: "waiting", round: 1, at: 1 }, now, { old: true }), null);   /* a stale ask isn't shown as painting */
  assert.match(doneWords({ error: "boom" }), /check failed \(boom\)/);   /* a check that never came isn't shown as running */
  assert.equal(stageOf({ state: "done", done: 5e6 }, now).kind, "done");   /* before 0.1.1: no round, no check */
  assert.match(stageOf({ state: "failed", reason: "No painter answered." }, now).text, /failed\. No painter answered\./);
  assert.match(stageOf({ state: "done", round: 1, check: { round: 1, runs: 0, allowed: 3, look: { major: 0 } } }, now).text, /matches the model/);
  assert.match(doneWords({ round: 2, kept: "first", runs: 4, look: { major: 1 } }), /first painting is kept/);
  assert.match(doneWords({ round: 2, kept: "this", runs: 4, look: { major: 1 } }), /repaint is kept \(4 doubtful/);
  assert.match(doneWords({ round: 1, runs: 9, allowed: 3, look: { major: 0 } }), /without a repaint/);
});

/* ---------- 0.3.0: the shell from a brief ---------- */
const BUILD_KINDS = Object.keys(BKINDS).filter(k => !BKINDS[k].crypt);   /* 0.7.0: the buildings (a crypt has its own tests, cr-*) */
/* whether a room is a home's (0.18.0: laid out as ranges) */
const homeOf = (p, r) => !!(p.buildings?.find(x => x.id === r.bld) ?? p).ranges;
const everyBrief = (seeds, f) => { for (const kind of Object.keys(BKINDS)) for (const size of Object.keys(BSIZES)) for (const means of Object.keys(BMEANS)) for (let seed = 1; seed <= seeds; seed++) f({ kind, size, means, condition: "kept", seed }); };
const deadOnly = b => /is bare\.$|are bare\.$/.test(b);
t("br-1 every brief makes a sound, furnished building (8 layout numbers each)", () => {
  let n = 0, dead = 0;
  everyBrief(8, b => {
    const p = placeFromBrief(b), f = p.floors[0], tag = JSON.stringify(b);
    /* 0.8.0: a bare corner or wall stretch is the furnishing's quality rule, not a fault (as fl-1): allowed in under 1% of the briefs */
    const fp = furnishProblems(p), real = fp.filter(x => !deadOnly(x.replace(/^(Ground|Upper|Top) floor: /, "")));
    if (real.length < fp.length) dead++;
    assert.deepEqual(real, [], tag); assert.deepEqual(briefProblems(p), [], tag);
    assert.equal(new Set(f.pieces.map(q => q.id)).size, f.pieces.length, `${tag}: piece ids are unique`);
    for (const l of f.lights) assert.ok(f.pieces.some(q => q.id === l.fixture), `${tag}: ${l.kind} has its fixture`);
    /* every room's anchor is there (the room is what it says) */
    for (const r of f.rooms) for (const st of (kitOf(r)?.anchor ?? []).filter(st => !st.optional && (!st.means || st.means.includes(b.means)))) assert.ok(f.pieces.some(q => q.kind === st.kind && q.x >= r.x - 0.01 && q.x + q.w <= r.x + r.w + 0.01 && q.y >= r.y - 0.01 && q.y + q.h <= r.y + r.h + 0.01), `${tag}: ${r.label} has ${st.label}`);
    if (BKINDS[b.kind].site) {   /* 0.8.0: a site is painted a frame per building (si-3), each with its own prompt, the ground first */
      const Rs = framesOf(p, f);
      assert.ok(surroundPrompt(p, yardOnly(f, Rs)).length <= 8000, `${tag}: the ground's prompt fits`);
      for (const R of Rs) { const v = framed(p, f, R); assert.ok(b.kind === "manor" && b.size === "large" ? R.w <= 36 && R.h <= 36 : R.w <= 30 && R.h <= 30, `${tag}: frame ${R.w} x ${R.h}`); assert.ok(paintPrompt(v.place, forPainter(v.floor)).length <= 8000, `${tag}: ${R.bld}'s prompt fits the bridge's 8,000 characters`); }
    } else if (BKINDS[b.kind].castle) {   /* 0.9.0: a castle is painted a picture a floor (frames: cs-3); a small fort about 36 by 32 (the design), up to 44 */
      /* castles part 2 (slice B): a medium or large castle is always painted building by building (its frames' prompts: cs-16), medium
         within 72 by 60, large within 84 by 84 */
      if (b.size === "small") assert.ok(p.floors.every(g => paintPrompt(p, forPainter(g)).length <= 8000), `${tag}: every floor's prompt fits the bridge's 8,000 characters`);
      else assert.ok(p.brief.frames, `${tag}: painted building by building`);
      const most = { small: 48, medium: 72, large: 88 }[b.size]; assert.ok(p.cols <= most && p.rows <= most, `${tag}: ${p.cols} x ${p.rows}`);
    } else {
      assert.ok(paintPrompt(p).length <= 8000, `${tag}: the prompt fits the bridge's 8,000 characters`);
      assert.ok(p.cols <= 30 && p.rows <= 30, `${tag}: ${p.cols} x ${p.rows}`);
    }
    n++;
  });
  assert.ok(dead <= Math.ceil(n * 0.01), `dead space in ${dead} of ${n} briefs`);
  assert.equal(n, Object.keys(BKINDS).length * 3 * 3 * 8);
});
t("br-2 the same brief gives the same building; another layout number another", () => {
  const b = { kind: "house", size: "medium", means: "comfortable", condition: "kept", seed: 4 };
  assert.equal(JSON.stringify(placeFromBrief(b)), JSON.stringify(placeFromBrief({ ...b })));
  const a = JSON.stringify(placeFromBrief(b).floors[0]), others = [5, 6, 7].map(seed => JSON.stringify(placeFromBrief({ ...b, seed }).floors[0]));
  assert.ok(others.some(o => o !== a), "another number changes something");
  assert.deepEqual(normalBrief({ kind: "fortress", size: "huge", seed: -3 }), { kind: "house", size: "medium", means: "humble", condition: "kept", seed: 1, upper: 0, cellar: false, country: "farmland", settlement: "village", road: false, household: "small", loft: true, floorsBy: "household" });   /* 0.12.0: and its surroundings */
  /* 0.9.0: a castle two floors up, no cellar; castles part 2 (slice B): every size is built, none falls back to the fort */
  assert.deepEqual(normalBrief({ kind: "castle", size: "large", seed: 2 }), { kind: "castle", size: "large", means: "humble", condition: "kept", seed: 2, upper: 2, cellar: false, frames: true, gate: "shut", country: "farmland", settlement: "alone", road: false, household: "large" });   /* slice C: a gatehouse's gate, shut by default */
  assert.equal(normalBrief({ kind: "castle", size: "small", seed: 2, onepicture: true }).frames, false, "one picture a floor when the tick asks (Fable review 21)");
  assert.equal(normalBrief({ kind: "castle", size: "medium", seed: 2, onepicture: true }).frames, true, "a medium castle always building by building (slice B)");
});
t("br-3 rooms by purpose: zones, doors by privacy, the back door, windows on outside walls", () => {
  everyBrief(4, b => {
    const p = placeFromBrief(b), f = ringSaid(p.floors[0]), tag = JSON.stringify(b), doors = f.openings.filter(o => o.kind === "door");   /* (0.16.0: a door through a solid ring is its room's) */
    const sq = o => (o.a[1] === o.b[1] ? [[Math.min(o.a[0], o.b[0]), o.a[1] - 1], [Math.min(o.a[0], o.b[0]), o.a[1]]] : [[o.a[0] - 1, Math.min(o.a[1], o.b[1])], [o.a[0], Math.min(o.a[1], o.b[1])]]);
    const roomsOf = o => sq(o).map(([x, y]) => f.rooms.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)).filter(Boolean);
    for (const r of f.rooms) {
      const inside = doors.filter(o => roomsOf(o).length === 2 && roomsOf(o).includes(r)), out = doors.filter(o => roomsOf(o).length === 1 && roomsOf(o)[0] === r);
      /* (castles part 2, slice B: in a castle each room keeps its own building's rules: the great hall's way in is the screens passage) */
      const def = p.castle ? ({ ...BKINDS, ...BHIDDEN })[p.buildings.find(x => x.id === r.bld)?.type] ?? {} : BKINDS[b.kind];
      /* (slice C: a wall tower's or the gatehouse's room is entered from the ward by a plain door; the gate's leaves are the gatehouse's front) */
      /* (castles part 4, slice G: the great castle's plain inner gate is an arch in the cross wall, no building's room: its leaves and its open end are its way through) */
      /* (0.18.0: a home, a miller's too, is entered by its main room: tested below) */
      if (r.zone === "public" && !def.entry && !homeOf(p, r) && !(p.castle && !r.bld && r.purpose === "gate")) assert.ok(BWORKS[p.buildings?.find(x => x.id === r.bld)?.type] ? out.length > 0 || r.purpose === "gate" : out.some(o => o.front) || f.openings.some(o => o.way && o.front && roomsOf(o).length === 1 && roomsOf(o)[0] === r) /* (0.21.0: a hay barn is open to the yard, with no door) */, `${tag}: ${r.label} has its own way in`);
      /* 0.8.0 (Fable review 1): a kind with one way in (inn, manor, temple, tower) has its front door on that room only */
      const entry = BKINDS[b.kind].entry, entryId = entry && (typeof entry === "string" ? entry : entry[b.size]);
      if (entryId && (!p.buildings || r.bld === p.buildings[0].id)) assert.equal(out.filter(o => o.front).length > 0, r.purpose === entryId, `${tag}: only the ${entryId} has a front door (${r.label})`);
      if (r.kit === "farmhands" && homeOf(p, r) && out.length) { assert.deepEqual([inside.length, out.length], [0, 1], `${tag}: the hands' own door`); continue; }   /* (0.18.0: hands who sleep under the farmhouse's roof come and go by the yard) */
      if (r.purpose === "bedroom") { assert.equal(inside.length, 1, `${tag}: ${r.label} is a dead end`); assert.equal(out.length, 0, `${tag}: no outside door into ${r.label}`);
        assert.ok(roomsOf(inside[0]).every(q => q === r || q.zone !== "private"), `${tag}: ${r.label} isn't reached through another bedroom`); }
      if (r.purpose === "store" && !(p.buildings && f.rooms.filter(q => q.bld === r.bld).length === 1)) assert.equal(inside.filter(o => !(/^ale(store|food)$/.test(r.kit ?? "") && /casks come in by/.test(o.label ?? ""))).length, 1, `${tag}: ${r.label} is a dead end`);   /* (0.20.0: an inn's ale store has its own door for the casks, off the covered walk) */   /* (0.9.0: a castle's storehouse is a building of one room, its door outside) */
    }
    /* a shop's or smithy's front door is a pair of leaves */
    for (const r of f.rooms.filter(r => r.purpose === "shop" || r.purpose === "smithy")) assert.equal(doors.filter(o => o.front && roomsOf(o)[0] === r).length, 2, `${tag}: ${r.label}'s double door`);
    /* windows: never at a room's corner square, never touching a door */
    for (const o of f.openings.filter(o => o.kind === "window")) {
      const r = roomsOf(o)[0], along = o.a[1] === o.b[1] ? [Math.min(o.a[0], o.b[0]) - r.x, r.w] : [Math.min(o.a[1], o.b[1]) - r.y, r.h];
      /* Fable review 4: a hallway's two-square end wall takes its window, corner or no */
      /* (the keep: nor has a corner tower's closet, two squares a side, any other place for its slit; 0.11.0: a great tower's window or slit has its own one-square
         recess through the thick wall, which it fills: no corner to sit at) */
      /* (0.18.0: nor has a home's room whose steps took its wall any other place for its one window; 0.19.0: seen first in a smith's kitchen) */
      if (!(r.purpose === "embrasure" && along[1] === 1) && !((r.purpose === "corridor" || (p.keep && o.slit)) && along[1] === 2) && !(homeOf(p, r) && p.stairs.length && f.openings.filter(q => q.kind === "window" && roomsOf(q)[0] === r).length === 1)) assert.ok(along[0] >= 1 && along[0] <= along[1] - 2, `${tag}: a window at ${o.a} sits at a corner of ${r.label}`);
      assert.ok(!doors.some(d => [d.a, d.b].some(p => [o.a, o.b].some(q => p[0] === q[0] && p[1] === q[1]))), `${tag}: a window at ${o.a} touches a door`);
    }
  });
});
t("br-4 the rule checks catch a broken shell", () => {
  const p = shellFromBrief({ kind: "house", size: "medium", means: "humble", seed: 2, settlement: "alone" }), f = p.floors[0];
  assert.deepEqual(briefProblems(p), []);
  /* a second inside door into a bedroom makes it a room walked through */
  const bed = f.rooms.find(r => r.purpose === "bedroom"), other = f.rooms.find(r => r !== bed && r.y === bed.y && (r.x === bed.x + bed.w || r.x + r.w === bed.x));
  const lx = other.x === bed.x + bed.w ? other.x : bed.x;
  const q = JSON.parse(JSON.stringify(p)); q.floors[0].openings.push({ kind: "door", a: [lx, bed.y + 2], b: [lx, bed.y + 3] });
  assert.match(briefProblems(q).join(" "), /walked through/);
  const nb = JSON.parse(JSON.stringify(p)); nb.floors[0].openings = nb.floors[0].openings.filter(o => !/back door/.test(o.label ?? ""));
  assert.match(briefProblems(nb).join(" "), /no back door/);
  /* walls: a shared edge is one inside run, the outline is outside */
  const ws = wallsOf([{ x: 0, y: 0, w: 3, h: 3 }, { x: 3, y: 0, w: 4, h: 3 }]);
  assert.deepEqual(ws.filter(w => w.kind === "inner"), [{ a: [3, 0], b: [3, 3], kind: "inner" }]);
  assert.equal(ws.filter(w => w.kind === "outer").reduce((a, w) => a + Math.hypot(w.b[0] - w.a[0], w.b[1] - w.a[1]), 0), 20);
});
t("br-10 an abandoned building has no fresh food: its labels and surfaces say the food has rotted, nothing is for sale", () => {
  const fresh = /for sale|\ba loaf\b|\ba cheese\b|(barrel|crate) of apples|sacks? of (grain|beans|flour|onions|turnips|potatoes)|board, onions|of (ale|salt fish|salted meat)\b/;
  for (const kind of ["house", "smithy", "shop"]) for (const seed of [1, 2, 3]) {
    const a = placeFromBrief({ kind, size: "large", means: "grand", condition: "abandoned", seed, upper: 1, cellar: true }), k = placeFromBrief({ kind, size: "large", means: "grand", condition: "kept", seed, upper: 1, cellar: true });
    for (const f of a.floors) { for (const q of f.pieces) for (const w of [q.label, q.surface]) if (w) assert.doesNotMatch(w, fresh, `${kind} ${seed}: ${w}`); assert.doesNotMatch(paintPrompt(a, f), / for sale|a barrel of apples|a loaf/); }
    /* a kept building keeps its food; the pieces and their kinds are the same */
    /* (0.21.0: but for what a day's work leaves on the floor, and a flower bed nobody tends) */
    assert.deepEqual(a.floors.flatMap(f => f.pieces.filter(q => !q.mess).map(q => q.kind)).filter(x => x !== "candle" && x !== "flowers"), k.floors.flatMap(f => f.pieces.filter(q => !q.mess).map(q => q.kind)).filter(x => x !== "candle" && x !== "flowers"));
  }
  const ab = placeFromBrief({ kind: "shop", size: "large", means: "comfortable", condition: "abandoned", seed: 1 });
  assert.doesNotMatch(ab.name + ab.kind, /well-kept/); assert.match(placeFromBrief({ kind: "shop", size: "large", means: "comfortable", seed: 1 }).name, /well-kept/);
  assert.equal(spoiled("open sacks of grain and beans for sale"), "open rat-gnawed sacks of mouldy grain and beans");
  assert.equal(spoiled("a loaf, bowls and mugs"), "a crust gone green, bowls and mugs");
  assert.equal(spoiled("crocks, jars of preserves and a cheese"), "crocks, jars of spoiled preserves and a mould-black rind");
  assert.equal(spoiled(spoiled("open sacks of grain and beans for sale")), "open rat-gnawed sacks of mouldy grain and beans", "twice is the same as once");
  for (const w of ["a wine rack", "a cheese press", "a flour mill", "wood grain"]) assert.equal(spoiled(w), w);
  assert.equal(spoiled("the wine cellar"), "the wine cellar"); assert.equal(spoiled("a grindstone on a wooden frame"), "a grindstone on a wooden frame");
});
t("br-5 an abandoned building is dark and cold", () => {
  const p = placeFromBrief({ kind: "smithy", size: "medium", means: "humble", condition: "abandoned", seed: 3 }), f = p.floors[0];
  assert.deepEqual(f.lights, []); assert.ok(!f.pieces.some(q => q.glow || q.kind === "candle")); assert.match(p.condition, /abandoned/);
  assert.deepEqual(problems(p), []); assert.match(paintPrompt(p), /abandoned/); assert.doesNotMatch(paintPrompt(p), /glowing coals/);
});
t("br-6 two rooms of one purpose keep their own piece names", () => {
  const p = placeFromBrief({ kind: "house", size: "large", means: "comfortable", seed: 1 }), f = p.floors[0];
  const beds = f.pieces.filter(q => q.kind === "bed"); assert.equal(beds.length, f.rooms.filter(r => r.purpose === "bedroom").length);
  for (const b of beds) { const ns = f.pieces.find(q => q.kind === "nightstand" && q.id.replace(/nightstand$/, "") === b.id.replace(/bed$/, "")); assert.ok(ns, `${b.id} has its own bedside table`); }
});
t("pl-8 a long piece list goes in the short form; one that fits keeps the long", () => {
  const big = placeFromBrief({ kind: "house", size: "large", means: "grand", seed: 11 }), sp = paintPrompt(big);
  assert.ok(sp.length <= 8000); assert.match(sp, /written \(across, down\)/); assert.match(sp, /\(\d+%, \d+%\)/);
  const small = paintPrompt(place); assert.match(small, /% across and \d+% down/); assert.doesNotMatch(small, /written \(across, down\)/);
});
/* 0.18.0: homes as ranges (scripts/ranges.mjs) */
const HOME_BRIEFS = function* (seeds = 2) { for (const kind of ["house", "farm"]) for (const size of Object.keys(BSIZES)) for (const means of Object.keys(BMEANS)) for (const household of ["small", "large"]) for (const settlement of kind === "farm" ? ["village"] : ["village", "city"]) for (let seed = 1; seed <= seeds; seed++) yield { kind, size, means, household, settlement, seed, condition: "kept", cellar: seed % 2 === 0 }; };
const homePart = p => { const b = p.buildings?.find(x => x.ranges) ?? p; return { ranges: b.ranges, mine: f => f.rooms.filter(r => !p.buildings || r.bld === b.id), own: q => !p.buildings || q.bld === b.id }; };
t("hm-1 a home is one or more ranges, each one room deep under its own roof, its rooms filling them; the front door into the main room, a way out behind, and no plan over 24 squares", () => {
  const forms = new Set();
  for (const b of HOME_BRIEFS()) { const p = placeFromBrief(b), g = p.floors.find(f => f.id === "ground"), H = homePart(p), rooms = H.mine(g), tag = JSON.stringify(b); forms.add(programmeOf(normalBrief(b)));
    assert.ok(H.ranges?.length, tag); for (const r of H.ranges) assert.ok(Math.min(r.w, r.h) <= 6, `${tag}: ${r.id} is ${r.w} by ${r.h}`);
    /* every room in one range, and the ranges full of rooms */
    for (const r of rooms) assert.equal(H.ranges.filter(q => r.x >= q.x && r.y >= q.y && r.x + r.w <= q.x + q.w && r.y + r.h <= q.y + q.h).length, 1, `${tag}: ${r.label}`);
    assert.equal(rooms.reduce((n, r) => n + r.w * r.h, 0), H.ranges.reduce((n, r) => n + r.w * r.h, 0), tag);
    const xs = H.ranges.flatMap(r => [r.x, r.x + r.w]), ys = H.ranges.flatMap(r => [r.y, r.y + r.h]); assert.ok(Math.max(...xs) - Math.min(...xs) <= (b.kind === "farm" ? 27 : LONGEST) && Math.max(...ys) - Math.min(...ys) <= LONGEST, tag);   /* (a farm's hands may have a chamber at the gable besides) */
    if (b.kind === "house") assert.ok(p.cols <= 30 && p.rows <= 30, `${tag}: ${p.cols} by ${p.rows}`);
    const living = rooms.find(r => r.purpose === "living"), front = g.openings.filter(o => o.front && H.own(o)); assert.equal(front.length, 1, tag);
    const d = front[0], side = p.turned && [living.x, living.x + living.w].includes(d.a[0]) && d.a[0] === d.b[0] && d.a[1] >= living.y && d.b[1] <= living.y + living.h;   /* (gable end to the road: by the passage at its side) */
    assert.ok(side || (!p.turned && d.a[1] === living.y + living.h && d.a[0] >= living.x && d.b[0] <= living.x + living.w), `${tag}: the front door opens into the main room`);
    if (p.turned) { const r = H.ranges.find(r => r.id === "main"); assert.ok(r.h > r.w, `${tag}: its gable on the road`); assert.ok(p.floors.filter(f => f.id !== "cellar").every(f => { const m = Math.max(...f.rooms.map(q => q.y + q.h)); return f.openings.some(o => o.kind === "window" && o.a[1] === m && o.b[1] === m) || g.pieces.some(q => q.kind === "hearth" && q.y + q.h > m - 1.2); }), `${tag}: a window on the road`); } }
  for (const settlement of ["smalltown", "city"]) for (const size of ["small", "medium"]) for (const means of ["humble", "comfortable"]) assert.ok(placeFromBrief({ kind: "house", size, means, settlement, seed: 3 }).turned, `${settlement} ${size} ${means}: end on to the street`);
  assert.deepEqual([...forms].sort(), ["cottage", "grown", "three", "town"]);
});
t("hm-2 a household's floors: a loft over a small country family, an upper floor for a large one or in a town, two in a city for a large one; each lower range shows its roof beside them, and the fires' one stack goes up through every floor", () => {
  const f = b => { const v = homeFloorsFor(normalBrief({ kind: "house", means: "comfortable", size: "medium", ...b })); return v.loft ? "loft" : v.upper; };
  assert.deepEqual([f({}), f({ household: "large" }), f({ settlement: "smalltown" }), f({ settlement: "city", household: "large" }), f({ means: "grand" }), f({ kind: "farm", settlement: "smalltown" })], ["loft", 1, 1, 2, 1, "loft"]);
  for (const b of HOME_BRIEFS()) { const p = placeFromBrief(b), H = homePart(p), tag = JSON.stringify(b), want = homeFloorsFor(p.brief), low = H.ranges.filter(r => r.id !== "main"), stack = p.floors.find(q => q.id === "ground").pieces.find(q => q.kind === "chimney" && q.between);
    assert.equal(p.brief.floorsBy, "household"); const above = p.floors.filter(q => (q.elev ?? 0) > 0 && H.mine(q).length); assert.equal(above.length, want.loft ? 1 : want.upper, tag);
    for (const u of above) { assert.deepEqual(u.roofs.filter(r => H.own(r) && r.range !== "main").map(r => r.range).sort(), low.map(r => r.id).sort(), `${tag} ${u.id}`);
      assert.equal(u.roofs.some(r => H.own(r) && r.range === "main"), !!want.loft, `${tag}: the roof beside a loft`);
      if (stack && !want.loft) assert.ok(u.pieces.some(q => q.kind === "chimney" && q.x === stack.x && q.y === stack.y), `${tag} ${u.id}: the stack`); }
    /* one floor's chambers: at most one is gone through to reach another, and never the best bed's or a corridor's */
    for (const u of above) for (const r of H.mine(u).filter(r => r.kit === "bestchamber" || r.kit === "servants")) assert.equal(u.openings.filter(o => o.kind === "door" && (o.a[0] === o.b[0] ? (o.a[0] === r.x || o.a[0] === r.x + r.w) && o.a[1] >= r.y && o.b[1] <= r.y + r.h : (o.a[1] === r.y || o.a[1] === r.y + r.h) && o.a[0] >= r.x && o.b[0] <= r.x + r.w)).length, 1, `${tag} ${u.id}: ${r.label}`); }
  assert.equal(floorsWords({ loft: true }), "a sleeping loft"); assert.equal(unusualFloors(normalBrief({ kind: "house" })), ""); assert.match(unusualFloors(normalBrief({ kind: "house", upper: 2 })), /^A small family in the country usually has a sleeping loft\. Built with two upper floors, as you picked\.$/); assert.equal(unusualFloors(normalBrief({ kind: "house", upper: 1, household: "large" })), "");
});
t("hm-3 everyone in the household has a bed, and the two fires stand back to back on one stack in the wall between their rooms", () => {
  for (const b of HOME_BRIEFS()) { const p = placeFromBrief(b), tag = JSON.stringify(b), need = householdOf(p.brief).need; assert.ok(sleepersOf(p, { doubles: true }) >= need, `${tag}: beds for ${sleepersOf(p, { doubles: true })} of ${need}`); }
  /* (live test 0.18.0: a town house of one floor, a GM's pick, had its chambers in the floor it lacks, so nobody a bed; a ruin's fell in) */
  for (const settlement of ["village", "city"]) for (const size of ["small", "medium", "large"]) for (const means of ["humble", "comfortable", "grand"]) for (const household of ["small", "large"]) for (const seed of [1, 2, 3]) { const b = { kind: "house", size, means, settlement, household, upper: 0, seed }; assert.ok(sleepersOf(placeFromBrief(b), { doubles: true }) >= 2, `${JSON.stringify(b)}: a bed on its one floor`); }
  const plan = homePlan(normalBrief({ kind: "house", size: "medium", means: "comfortable" }), () => 0.3), out = stackPieces(plan, new Map([[plan.first, "kitchen"], [plan.living, "living"]]), 3, 3);
  assert.deepEqual(out.map(q => q.kind), ["chimney", "hearth", "hearth"]); const [c, a, z] = out; assert.ok(Math.abs(c.x + c.w / 2 - 3 - plan.stack.x) < 0.01); assert.ok((a.x + a.w <= c.x + 0.01) !== (z.x + z.w <= c.x + 0.01), "one fire each side"); assert.match(c.between, /kitchen/);
  assert.deepEqual(stackPieces(homePlan(normalBrief({ kind: "house", size: "small", means: "humble" }), () => 0.3), new Map(), 0, 0), [], "a cottage's fire is at its gable");
});
t("hm-4 round a home's wings: every door outside has a path to it, the woodpile leans on a wall that isn't the front, the privy is behind, and nothing stands in a range", () => {
  for (const b of HOME_BRIEFS()) { if (b.kind === "farm") continue; const p = placeFromBrief(b), g = p.floors.find(f => f.id === "ground"), tag = JSON.stringify(b), main = p.ranges.find(r => r.id === "main"), inRoom = (x, y) => g.rooms.some(r => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h);
    for (const o of g.openings.filter(o => o.kind === "door")) { const h = o.a[1] === o.b[1], x = Math.min(o.a[0], o.b[0]), y = Math.min(o.a[1], o.b[1]), sides = (h ? [[x, y - 1], [x, y]] : [[x - 1, y], [x, y]]).filter(([i, j]) => !inRoom(i + 0.5, j + 0.5)); if (sides.length !== 1) continue; const [i, j] = sides[0];
      assert.ok(p.yard.paths.some(q => i + 0.5 > q.x && i + 0.5 < q.x + q.w && j + 0.5 > q.y && j + 0.5 < q.y + q.h), `${tag}: no path at ${o.label}`); }
    const pile = g.pieces.find(q => q.id === "yard-woodpile"), privy = g.pieces.find(q => q.id === "yard-privy"); assert.ok(pile, `${tag}: firewood`); assert.ok(pile.y < main.y + main.h, `${tag}: not before the front`); if (privy) assert.ok(privy.y + privy.h <= main.y + 0.01, `${tag}: the privy behind`); }
});
t("hm-5 what Fable's reviews asked of every home: a kitchen has a window and a way out (its own door, or its dairy's or store's), a wing's roof runs into the range it leans on, and no well stands by the privy", () => {
  for (const b of HOME_BRIEFS()) { const p = placeFromBrief(b), g = p.floors.find(f => f.id === "ground"), H = homePart(p), tag = JSON.stringify(b), rooms = H.mine(g);
    const at = o => { const h = o.a[1] === o.b[1], x = Math.min(o.a[0], o.b[0]), y = Math.min(o.a[1], o.b[1]); return (h ? [[x, y - 1], [x, y]] : [[x - 1, y], [x, y]]).map(([i, j]) => rooms.find(r => i >= r.x && i < r.x + r.w && j >= r.y && j < r.y + r.h)); };
    const k = rooms.find(r => r.purpose === "kitchen"), ways = r => g.openings.filter(o => at(o).includes(r)), out = r => ways(r).some(o => o.kind === "door" && at(o).filter(Boolean).length === 1);
    if (k) { assert.ok(ways(k).some(o => o.kind === "window"), `${tag}: a kitchen window`); assert.ok(out(k) || ways(k).flatMap(at).some(r => r && ["dairy", "store"].includes(r.purpose) && out(r)), `${tag}: a way out of the kitchen`); }
    for (const r of H.ranges.filter(r => /^wing/.test(r.id))) assert.equal(r.form, "gable", tag);
    /* (code review: windows cut into a loft's inner wall, onto the house's own roof; and workrooms with no door for their customers) */
    for (const f of p.floors) for (const o of f.openings.filter(o => o.kind === "window")) { const h = o.a[1] === o.b[1], x = Math.min(o.a[0], o.b[0]), y = Math.min(o.a[1], o.b[1]); for (const [i, j] of h ? [[x, y - 1], [x, y]] : [[x - 1, y], [x, y]]) assert.ok(!(f.roofs ?? []).some(r => r.range === "main" && i >= r.x && i < r.x + r.w && j >= r.y && j < r.y + r.h), `${tag}: a window onto its own roof on the ${f.id}`); }
    for (const r of rooms.filter(r => r.purpose !== "store")) assert.ok(ways(r).some(o => o.kind === "window"), `${tag}: a window in ${r.label}`);
    for (const r of rooms.filter(r => r.label === "the front workroom")) assert.ok(out(r), `${tag}: the workroom's own door`);
    if (b.kind === "house") { const w = g.pieces.find(q => q.id === "yard-well"), v = g.pieces.find(q => q.id === "yard-privy"); assert.ok(v, `${tag}: a privy`); assert.ok(p.yard.paths.some(r => r.x < v.x + v.w + 1 && v.x - 1 < r.x + r.w && r.y < v.y + v.h + 1 && v.y - 1 < r.y + r.h), `${tag}: a way to the privy`); if (w) assert.ok(Math.hypot(Math.max(0, w.x - v.x - v.w, v.x - w.x - w.w), Math.max(0, w.y - v.y - v.h, v.y - w.y - w.h)) >= 4.4, `${tag}: the well clear of the privy`); }
    for (const f of p.floors) for (const o of f.openings.filter(o => /drying loft/.test(o.label ?? ""))) assert.ok(at.call(null, o) && f.rooms.some(r => r.kit === "dryloft"), tag); }
});
t("hm-5b a poor cottage with a loft always has room for its cellar steps (code review: four layouts in ten were refused)", () => {
  for (const settlement of ["alone", "village"]) for (let seed = 1; seed <= 25; seed++) assert.ok(placeFromBrief({ kind: "house", size: "small", means: "humble", household: "small", settlement, upper: "", cellar: true, seed }).floors.some(f => f.id === "cellar")); });
/* 0.19.0: trades and the tavern as ranges (scripts/trades.mjs) */
const TRADE_BRIEFS = function* (kinds, seeds = 2) { const T = ["", "alone", "village", "smalltown", "city"]; let n = 0; for (const kind of kinds) for (const size of Object.keys(BSIZES)) for (const means of Object.keys(BMEANS)) for (const household of ["small", "large"]) for (const upper of ["", 0, 1, 2]) for (let seed = 1; seed <= seeds; seed++) yield { kind, size, means, household, upper, seed: ++n, settlement: T[n % 5], condition: "kept", cellar: n % 3 === 0 }; };
const groundOf = p => p.floors.find(f => f.id === "ground"), leaves = (g, r) => g.openings.filter(o => o.front && o.pair === `${r.id}-front`);
/** Whether a piece stands in the line of a pair of leaves, however far into the room. */
const inLine = (q, d) => { const i = d[0].a[1] === d[0].b[1] ? 0 : 1, lo = Math.min(...d.flatMap(o => [o.a[i], o.b[i]])), hi = Math.max(...d.flatMap(o => [o.a[i], o.b[i]])), [a, w] = i ? [q.y, q.h] : [q.x, q.w]; return a < hi - 0.01 && a + w > lo + 0.01; };
t("tr-1 a smithy, a shop and a tavern are ranges six deep at most, each under its own roof; the work range has its own wide door on the road and the home its own front door", () => {
  for (const b of TRADE_BRIEFS(["smithy", "shop", "tavern"])) { const p = placeFromBrief(b), g = groundOf(p), tag = JSON.stringify(b), r = g.rooms.find(r => ["smithy", "shop", "taproom"].includes(r.purpose)); assert.ok(r, tag);
    assert.ok(p.ranges.length, tag); for (const q of p.ranges) assert.ok(Math.min(q.w, q.h) <= 6, `${tag}: ${q.id} is ${q.w} by ${q.h}`);
    for (const q of g.rooms) assert.equal(p.ranges.filter(z => q.x >= z.x && q.y >= z.y && q.x + q.w <= z.x + z.w && q.y + q.h <= z.y + z.h).length, 1, `${tag}: ${q.label} in one range`);
    const W = p.ranges.map(q => [q.x + q.w, q.y + q.h]), X = Math.max(...W.map(q => q[0])) - Math.min(...p.ranges.map(q => q.x)), Y = Math.max(...W.map(q => q[1])) - Math.min(...p.ranges.map(q => q.y)); assert.ok(X <= LONGEST && Y <= LONGEST, `${tag}: ${X} by ${Y}`);
    if (b.kind === "tavern") { assert.ok(r.purpose === "taproom" && Math.min(r.w, r.h) >= 5, tag); assert.ok(!p.floors.some(f => f.rooms.some(q => /guest/.test(q.kit ?? "") || q.purpose === "stable")), `${tag}: no guest rooms, no stable`); continue; }
    const d = leaves(g, r); assert.equal(d.length, 2, `${tag}: a pair of leaves`); assert.ok(d.every(o => o.a[1] === r.y + r.h && o.b[1] === r.y + r.h), `${tag}: the wide door on the road`);
    assert.ok(g.openings.some(o => o.front && /^the home's/.test(o.label ?? "")), `${tag}: the home's own front door`); }
});
t("tr-2 a smithy works: a forge with its stack, bellows, anvil, tub and coal in every one; the forge and the anvils off the wide door's line, the tubs too but in a gable end six wide", () => {
  /* (code review: one smithy in ten had bellows and an anvil round no forge) */
  for (const b of [...TRADE_BRIEFS(["smithy"]), { kind: "smithy", size: "small", means: "comfortable", seed: 5043, settlement: "village", upper: 0 }, { kind: "smithy", size: "large", means: "grand", seed: 53, settlement: "largetown", upper: 1 }, { kind: "smithy", size: "small", means: "comfortable", seed: 217, settlement: "city", upper: "" }]) {
    const p = placeFromBrief(b), g = groundOf(p), tag = JSON.stringify(b), r = g.rooms.find(r => r.purpose === "smithy"), d = leaves(g, r), has = k => g.pieces.filter(q => q.kind === k && q.x + q.w / 2 > r.x && q.x + q.w / 2 < r.x + r.w && q.y + q.h / 2 > r.y && q.y + q.h / 2 < r.y + r.h);
    assert.deepEqual(p.furnished.missed, [], tag); for (const k of ["forge", "bellows", "stump", "coal"]) assert.ok(has(k).length, `${tag}: ${k}`); assert.ok(g.pieces.some(q => q.kind === "chimney" && /forge/.test(q.label)), `${tag}: the forge's stack`);
    assert.ok(!has("forge").some(q => inLine(q, d)), `${tag}: the forge in the door's line`);
    for (const q of g.pieces.filter(q => (r.w > 6 ? /anvil|slack tub|bucket of tongs/ : /anvil/).test(q.label ?? ""))) assert.ok(!inLine(q, d), `${tag}: ${q.label}`); }   /* (a gable end six wide: the tub, a low thing, may reach half a square into the line; 4 in 150) */
});
t("tr-3 a tavern serves: a bar with its casks within reach, six places to sit or more, none behind the bar, and a fifth of its squares wholly clear", () => {
  for (const b of TRADE_BRIEFS(["tavern"])) { const p = placeFromBrief(b), g = groundOf(p), tag = JSON.stringify(b), r = g.rooms.find(r => r.purpose === "taproom"), mine = g.pieces.filter(q => q.x + q.w / 2 > r.x && q.x + q.w / 2 < r.x + r.w && q.y + q.h / 2 > r.y && q.y + q.h / 2 < r.y + r.h), bar = mine.find(q => q.kind === "bar"), casks = mine.find(q => /-casks$/.test(q.id));
    assert.deepEqual(p.furnished.missed, [], tag); assert.ok(bar && casks, `${tag}: bar and casks`); const gap = Math.hypot(Math.max(0, bar.x - casks.x - casks.w, casks.x - bar.x - bar.w), Math.max(0, bar.y - casks.y - casks.h, casks.y - bar.y - bar.h)); assert.ok(gap <= 2, `${tag}: casks ${gap.toFixed(1)} off`);
    const seats = mine.filter(q => ["stool", "chair", "tablebench"].includes(q.kind)), n = seats.reduce((a, q) => a + (q.kind === "tablebench" ? 2 : 1), 0); assert.ok(n >= 6, `${tag}: ${n} places to sit`);
    const back = { s: q => q.y + q.h <= bar.y + 0.01, n: q => q.y >= bar.y + bar.h - 0.01, e: q => q.x + q.w <= bar.x + 0.01, w: q => q.x >= bar.x + bar.w - 0.01 }[bar.face], ns = "ns".includes(bar.face);
    for (const q of seats) assert.ok(!(back(q) && (ns ? q.x < bar.x + bar.w && q.x + q.w > bar.x : q.y < bar.y + bar.h && q.y + q.h > bar.y)), `${tag}: ${q.id} behind the bar`);
    let open = 0; for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) if (!mine.some(q => !["rug"].includes(q.kind) && x < q.x + q.w - 0.01 && x + 1 > q.x + 0.01 && y < q.y + q.h - 0.01 && y + 1 > q.y + 0.01)) open++; assert.ok(open >= r.w * r.h * 0.2, `${tag}: ${open} of ${r.w * r.h} squares wholly clear`); }
});
t("tr-4 a trade's household all has a bed where the floors are its own choice, its main room has daylight, and nineteen shops in twenty have shelves by the counter", () => {
  let shops = 0, near = 0;
  for (const b of [...TRADE_BRIEFS(["smithy", "shop", "tavern"]), { kind: "shop", size: "small", means: "grand", seed: 6, upper: 0, household: "large", settlement: "city" }]) { const p = placeFromBrief(b), g = groundOf(p), tag = JSON.stringify(b);
    if (b.upper === "") assert.ok(sleepersOf(p, { doubles: true }) >= householdOf(p.brief).need, `${tag}: beds for ${sleepersOf(p, { doubles: true })} of ${householdOf(p.brief).need}`);
    const r = g.rooms.find(r => r.purpose === "living"); if (r) assert.ok(g.openings.some(o => o.kind === "window" && [o.a, o.b].every(([x, y]) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h)), `${tag}: a window in ${r.label}`);
    if (b.kind === "shop") { shops++; if (g.pieces.some(q => /shelves.*by the counter/.test(q.label ?? ""))) near++; assert.ok(g.pieces.some(q => q.kind === "shelves"), `${tag}: shelves`); } }
  assert.ok(near >= shops * 0.95, `${near} of ${shops} shops have shelves by the counter`);
});
t("tr-5 a mill is one range: every way in walks to every other round the axle, and the hoist has its trap and its landing", () => {
  let n = 0; for (const size of Object.keys(BSIZES)) for (const means of Object.keys(BMEANS)) for (const power of ["water", "wind"]) for (const upper of [1, 2]) { const b = { kind: "mill", size, means, power, upper, seed: ++n, condition: "kept" }, p = placeFromBrief(b), g = groundOf(p), tag = JSON.stringify(b), r = g.rooms.find(r => r.purpose === "millroom");
    assert.ok(Math.min(r.w, r.h) <= 6 || power === "wind", `${tag}: ${r.w} by ${r.h}`); assert.ok(g.pieces.some(q => /sack-landing$/.test(q.id)), `${tag}: a landing`); for (const f of p.floors.filter(f => (f.elev ?? 0) > 0 && f.rooms.some(q => q.purpose === "stonefloor" || q.purpose === "binfloor"))) assert.ok(f.pieces.some(q => /sack-trap/.test(q.id)), `${tag} ${f.id}: a trap`);
    if (power === "water") assert.ok(g.pieces.some(q => q.kind === "axle"), `${tag}: the axle`); assert.deepEqual(briefProblems(p), [], tag); }
  const b = { kind: "mill", size: "large", means: "humble", condition: "kept", seed: 187, upper: 0, household: "large", settlement: "village", country: "stony", power: "water" }, g = groundOf(placeFromBrief(b)), r = g.rooms.find(r => r.purpose === "millroom");
  const st = g.pieces.filter(q => !["rug", "race", "spillway"].includes(q.kind)), shut = (x, y) => st.some(q => x < q.x + q.w - 0.01 && x + 0.5 > q.x + 0.01 && y < q.y + q.h - 0.01 && y + 0.5 > q.y + 0.01);
  const doors = g.openings.filter(o => o.kind === "door" && o.a[1] === o.b[1] && (o.a[1] === r.y || o.a[1] === r.y + r.h) && o.a[0] >= r.x && o.b[0] <= r.x + r.w).map(o => [o.a[0], o.a[1] === r.y ? r.y : r.y + r.h - 1]), seen = new Set([doors[0].join()]), todo = [doors[0]];
  while (todo.length) { const [x, y] = todo.pop(); for (const [i, j] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) { const X = x + i, Y = y + j; if (X < r.x || Y < r.y || X >= r.x + r.w || Y >= r.y + r.h || seen.has(`${X},${Y}`) || shut(X, Y)) continue; seen.add(`${X},${Y}`); todo.push([X, Y]); } }
  assert.ok(doors.length >= 3 && doors.every(d => seen.has(d.join())), "sacks and the axle leave a way from the front door to both stores");
});
/* 0.20.0: inns and manors as ranges (scripts/greathouses.mjs) */
const GREAT_BRIEFS = function* (conditions = ["kept"], seeds = 3) { for (const kind of ["inn", "manor"]) for (const size of Object.keys(BSIZES)) for (const means of Object.keys(BMEANS)) for (const condition of conditions) for (const upper of [1, 2]) for (let seed = 1; seed <= seeds; seed++) yield { kind, size, means, condition, upper, seed }; };
const mainOf = p => p.buildings.find(b => b.main) ?? p.buildings[0], within = (q, r) => q.x >= r.x - 0.01 && q.y >= r.y - 0.01 && q.x + q.w <= r.x + r.w + 0.01 && q.y + q.h <= r.y + r.h + 0.01;
/** The rooms each side of a wall's stretch. */
const sidesOf = (f, o) => f.rooms.filter(r => openingSquares(o).some(q => q.x + q.w / 2 > r.x && q.x + q.w / 2 < r.x + r.w && q.y + q.h / 2 > r.y && q.y + q.h / 2 < r.y + r.h));
t("gh-1 an inn and a manor are ranges, each one room deep under its own roof; the common room and the great hall have a range to themselves, open to its roof, with posts where they are over six wide; the front door opens where guests go in", () => {
  for (const b of GREAT_BRIEFS()) { const p = placeFromBrief(b), g = groundOf(p), B = mainOf(p), tag = JSON.stringify(b), rooms = g.rooms.filter(r => r.bld === B.id), big = rooms.find(r => r.purpose === (b.kind === "inn" ? "commonroom" : "greathall"));
    assert.ok(B.ranges.length >= 2 && B.roofRecords.length === B.ranges.length, tag); for (const r of rooms) assert.ok(B.ranges.some(q => within(r, q)) || r.purpose === "undergallery", `${tag}: ${r.label} in one range`);
    if (b.size !== "small" || b.kind === "manor") { const R = B.ranges.find(q => within(big, q)); assert.ok(rooms.every(r => r === big || r.purpose === "entrance" || !within(r, R)), `${tag}: the ${big.purpose}'s own range`);
      for (const f of p.floors.filter(f => (f.elev ?? 0) > 0)) assert.ok(!f.rooms.some(r => r.x < R.x + R.w && R.x < r.x + r.w && r.y < R.y + R.h && R.y < r.y + r.h), `${tag}: nothing over the ${big.purpose}`); }
    const across = Math.min(big.w, big.h), posts = g.pieces.filter(q => q.kind === "pillar" && !q.walk && within(q, big)); if (across > 8) assert.ok(posts.length >= 3, `${tag}: ${posts.length} posts in a room ${across} wide`);
    const front = g.openings.filter(o => o.kind === "door" && o.front && o.bld === B.id); assert.ok(front.length, `${tag}: a front door`); for (const o of front) assert.deepEqual(sidesOf(g, o).map(r => r.purpose), [b.kind === "inn" ? "commonroom" : "entrance"], tag); }
});
t("gh-2 an inn's covered walk: its open side has only thin posts, three or four squares apart and none in a door's squares, the kitchen's and the hallway's doors give on it, and a cart gate leads under the gate chamber to it", () => {
  let gates = 0, none = 0;
  /* (0.20.0: only a humble medium inn may go without a gate, about one in three: more seeds of that one) */
  const more = Array.from({ length: 16 }, (_, i) => ({ kind: "inn", size: "medium", means: "humble", condition: "kept", upper: 1, seed: i + 4 }));
  for (const b of [...GREAT_BRIEFS(), ...more]) { if (b.kind !== "inn" || b.size === "small") continue; const p = placeFromBrief(b), g = groundOf(p), tag = JSON.stringify(b), walk = g.rooms.find(r => r.purpose === "undergallery"), posts = g.pieces.filter(q => q.walk); assert.ok(walk && walk.cover === "open", tag); assert.ok(posts.length >= 4, tag);
    for (const q of posts) { const cx = q.x + q.w / 2, cy = q.y + q.h / 2; assert.ok(Math.abs(cx - Math.round(cx)) < 0.01 && Math.abs(cy - Math.round(cy)) < 0.01 && q.w <= 0.5, `${tag}: ${q.id} on a corner of the grid`); const near = Math.min(...posts.filter(z => z !== q).map(z => Math.hypot(z.x - q.x, z.y - q.y))); assert.ok(near <= 4.01 && near >= 1.9, `${tag}: ${q.id} ${near} from the next`); }
    for (const what of [/back door from the kitchen/, /yard door/]) assert.ok(g.openings.some(o => o.kind === "door" && what.test(o.label ?? "") && sidesOf(g, o).includes(walk)), `${tag}: ${what}`);
    const cart = g.rooms.find(r => r.purpose === "cartway"); if (cart) { gates++; assert.equal(g.openings.filter(o => /^the inn.s cart gate/.test(o.label ?? "")).length, 2, tag); assert.ok(g.openings.some(o => /walkers. door/.test(o.label ?? "")), `${tag}: a door for walkers beside the cart gate`); assert.ok(g.openings.some(o => o.kind === "gap" && sidesOf(g, o).includes(cart) && sidesOf(g, o).includes(walk)), tag); } else none++;
    assert.match(paintPrompt(p), /A covered walk has no wall on its open side: its floor meets the yard, with only \w+ square timber posts/); assert.doesNotMatch(paintPrompt(p), /a timber post of the covered walk/); }
  assert.ok(gates > none && none > 0, `${gates} with a cart gate, ${none} without`);
});
t("gh-3 a manor's hall: the high table at the end away from the screen, two ways through the screen, no door from the hall into the kitchen, and the family's and the servants' stairs in their own wings", () => {
  for (const b of GREAT_BRIEFS()) { if (b.kind !== "manor") continue; const p = placeFromBrief(b), g = groundOf(p), tag = JSON.stringify(b), hall = g.rooms.find(r => r.purpose === "greathall"), pass = g.rooms.find(r => r.purpose === "entrance"), high = g.pieces.find(q => /high table/.test(q.label ?? "") && !q.on);
    const ways = g.openings.filter(o => o.kind === "gap" && sidesOf(g, o).includes(hall) && sidesOf(g, o).includes(pass)); assert.equal(ways.length, 2, tag); assert.ok(high, `${tag}: a high table`);
    const far = Math.abs(high.x + high.w / 2 - pass.x - pass.w / 2); assert.ok(far > hall.w * 0.55, `${tag}: the high table ${far} from the screens in a hall ${hall.w} long`);
    assert.ok(!g.openings.some(o => sidesOf(g, o).includes(hall) && sidesOf(g, o).some(r => r.purpose === "kitchen")), `${tag}: the kitchen apart from the hall`);
    const flights = p.stairs.filter(s => s.lower === "ground" && s.upper === "upper"); assert.equal(flights.length, 2, tag); assert.ok(flights.some(s => s.x < hall.x) && flights.some(s => s.x >= hall.x + hall.w), `${tag}: a stair in each wing`); }
});
t("gh-4 everyone in a great house has a bed: the family and the servants of its size, and an inn's guest rooms a bed and a half each at least", () => {
  for (const b of GREAT_BRIEFS()) { const p = placeFromBrief(b), tag = JSON.stringify(b), beds = sleepersOf(p, { doubles: true }), need = householdOf(p.brief).need; assert.ok(beds >= need, `${tag}: beds for ${beds} of ${need}`); }
});
t("gh-5 the painter's words for the biggest great houses fit the bridge's length, kept or ruined, and lose no line of theirs", () => {
  let tight = 0;
  for (const b of GREAT_BRIEFS(["kept", "abandoned", "crumbling"], 2)) for (const p of [placeFromBrief({ ...b, cellar: true })]) for (const f of p.floors) { const t = paintPrompt(p, f), tag = `${JSON.stringify(b)} ${f.id}`; assert.ok(t.length <= PROMPT_MAX, `${tag}: ${t.length}`);
    if (/written \(across,down\)/.test(t)) { tight++; assert.doesNotMatch(t, /\d%, \d/, tag); for (const r of f.rooms.filter(r => r.purpose !== "corridor")) assert.ok(t.includes(r.label), `${tag}: ${r.label} is named`); assert.match(t, /^Light: /m, tag); assert.match(t, /^Style: /m, tag); } }
  assert.ok(tight > 20, `${tight} shortened`);
});
const inside7 = (q, r) => q.x >= r.x - 0.01 && q.y >= r.y - 0.01 && q.x + q.w <= r.x + r.w + 0.01 && q.y + q.h <= r.y + r.h + 0.01;
t("gh-7 a large manor's servants eat in a hall of their own and its steward has a room with a door to the yard; no upper window looks onto a lean-to's roof", () => {
  for (const b of [...GREAT_BRIEFS()].filter(b => b.kind === "manor")) { const p = placeFromBrief(b), g = p.floors[0], tag = JSON.stringify(b);
    if (b.size === "large") for (const [kit, kinds] of [["servantshall", ["hearth", "table"]], ["stewardroom", ["hearth", "bed", "chest"]]]) {
      const r = g.rooms.find(q => q.kit === kit); assert.ok(r, `${tag}: ${kit}`);
      for (const k of kinds) assert.ok(g.pieces.some(q => (q.kind === k || (k === "hearth" && /hearth|fireplace/.test(`${q.kind} ${q.label}`))) && inside7(q, r)), `${tag}: ${kit} has its ${k}`);
      assert.ok(g.openings.some(o => o.kind === "door" && /servants' hall|steward's own/.test(o.label ?? "") && [o.a, o.b].every(([x, y]) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h)), `${tag}: ${kit} has its own way out`); }
    for (const f of p.floors.slice(1)) for (const q of f.roofs?.filter(q => /lean-to/.test(q.label ?? "")) ?? []) for (const o of f.openings.filter(o => o.kind === "window")) {
      const v = o.a[0] === o.b[0], x = o.a[0], y = Math.min(o.a[1], o.b[1]), xx = Math.min(o.a[0], o.b[0]), yy = o.a[1];
      assert.ok(!(v ? (x === q.x || x === q.x + q.w) && y >= q.y && y < q.y + q.h : (yy === q.y || yy === q.y + q.h) && xx >= q.x && xx < q.x + q.w), `${tag}: ${f.id}'s window at ${o.a} is over the lean-to's roof`); } }
});
t("gh-8 an inn's stable and a manor's coach house: nine stalls in ten stand along the long walls, and a coach stands square behind its doors", () => {
  let all = 0, long = 0;
  for (const b of GREAT_BRIEFS()) { const p = placeFromBrief(b), g = p.floors[0], r = g.rooms.find(q => q.bld === "stable" || q.bld === "coachhouse"), tag = JSON.stringify(b); if (!r) continue;
    const up = r.h > r.w; for (const q of g.pieces.filter(q => q.kind === "stall" && inside7(q, r))) { all++; if (up ? q.x - r.x < 0.2 || r.x + r.w - q.x - q.w < 0.2 : q.y - r.y < 0.2 || r.y + r.h - q.y - q.h < 0.2) long++; }
    const c = g.pieces.find(q => q.id === "coachhouse-coach-cart"); if (!c) continue;
    const d = g.openings.filter(o => o.kind === "door" && o.bld === "coachhouse"), v = d[0].a[0] === d[0].b[0], at = d.flatMap(o => [o.a, o.b]).map(q => q[v ? 1 : 0]), mid = (Math.min(...at) + Math.max(...at)) / 2;
    assert.ok(Math.abs((v ? c.y + c.h / 2 : c.x + c.w / 2) - mid) < 0.3, `${tag}: the coach ${c.x},${c.y} behind the middle of its doors, ${mid}`); }
  assert.ok(all > 50 && long / all >= 0.9, `${long} of ${all} stalls along the long walls`);
});
t("ms-1b a building photographed by itself keeps its hay and clutter", () => {
  for (const kind of ["inn", "manor", "farm"]) { const p = placeFromBrief({ kind, size: "medium", means: "comfortable", condition: "kept", seed: 1 }), g = p.floors[0], mess = g.pieces.filter(q => q.mess).map(q => q.id), seen = new Set(framesOf(p, g).flatMap(R => framed(p, g, R).floor.pieces.map(q => q.id)));
    assert.ok(mess.length > 2, `${kind}: ${mess.length} pieces of mess`); assert.deepEqual(mess.filter(id => !seen.has(id)), [], kind); }
});
t("br-2b a name says its size once", () => {
  for (const kind of Object.keys(BKINDS)) for (const size of Object.keys(BSIZES)) for (const means of Object.keys(BMEANS)) {
    const nm = shellFromBrief({ kind, size, means, seed: 1 }).name.toLowerCase();
    assert.ok(!/\b(\w+) \1\b/.test(nm), nm);
  }
});
t("dc-1 the reading's prompt names every choice, and an answer fills only values the form has", () => {
  const sys = describeSystem();
  for (const k of [...Object.keys(BKINDS), ...Object.keys(BSIZES), ...Object.keys(BMEANS), "kept", "worn", "abandoned"]) assert.ok(sys.includes(`"${k}"`), k);
  assert.ok(sys.length < 30000);
  const ok = readAnswer({ kind: "Smithy", size: "small", means: "humble", condition: "worn", upper: 1, cellar: true, settlement: "City", road: true, notes: " A loft. " });
  assert.deepEqual(ok, { values: { kind: "smithy", size: "small", means: "humble", condition: "worn", upper: 1, cellar: true, settlement: "city", road: true }, notes: "A loft.", unread: ["household"] });   /* (0.19.0: a smith's household is asked too) */
  const part = readAnswer({ kind: "shop", size: "huge", means: "rich", condition: "kept", upper: 3, cellar: "yes" });
  assert.deepEqual(part.values, { kind: "shop", condition: "kept", settlement: "", road: false }); assert.deepEqual(part.unread, ["size", "means", "upper", "household", "cellar"]);
  assert.deepEqual(readAnswer({ kind: "inn", settlement: "the moon", road: "yes" }).unread.slice(-2), ["settlement", "road"]);   /* 0.12.0 */
  assert.ok(sys.includes("upper: 0, 1 or 2") && sys.includes("cellar: true or false"));
  assert.deepEqual(readAnswer({ kind: "house", upper: null, cellar: false }).unread.includes("upper"), true);   /* no reading is not "none" (review 7) */
  assert.equal(readAnswer({ kind: "house", upper: "2", cellar: true }).values.upper, 2);
  assert.match(readAnswer({ kind: "bathhouse", size: "small" }).error, /no building/);
  assert.match(readAnswer({ none: "That is a dragon." }).error, /dragon/);
  assert.ok(readAnswer(null).error && readAnswer("smithy").error && readAnswer([]).error);
  assert.equal(readAnswer({ kind: "fixed:smithy" }).error !== undefined, true);   /* the fixed test buildings are not the reading's to pick */
  assert.equal(readAnswer({ kind: "__proto__" }).error !== undefined, true);
});

t("dc-7 (0.14.0) the reading may say the country: every one is offered to it, one it names fills the form, none leaves the form as it was, and one the form hasn't is named", () => {
  const sys = describeSystem(); for (const c of Object.keys(COUNTRIES)) assert.ok(sys.includes(`"${c}"`), c);
  assert.equal(readAnswer({ kind: "house", country: "Forest" }).values.country, "forest");
  for (const none of ["", null, undefined]) { const r = readAnswer({ kind: "house", country: none }); assert.ok(!("country" in r.values)); assert.ok(!r.unread.includes("country")); }
  for (const odd of ["the moon", "__proto__", 3]) { const r = readAnswer({ kind: "house", country: odd }); assert.ok(!("country" in r.values)); assert.ok(r.unread.includes("country")); }
});

/* ---------- 0.4.0: floors (cellars and upper floors) ---------- */
const COMBOS = [[1, false], [0, true], [1, true], [2, true]];
/** The squares a flight in `place.stairs` stands on. */
const stairSquares = st => { const out = []; for (let x = st.x; x < st.x + st.w; x++) for (let y = st.y; y < st.y + st.h; y++) out.push(`${x},${y}`); return out; };
/** Asserts no window on either floor of a flight is against the flight's squares. */
function noWindowBehind(p, tag) {
  for (const st of p.stairs ?? []) { const on = new Set(stairSquares(st));
    for (const fid of [st.lower, st.upper]) for (const op of p.floors.find(f => f.id === fid).openings.filter(o => o.kind === "window"))
      assert.ok(!edgeSquares(op).some(k => on.has(k)), `${tag}: a window on ${fid} behind ${st.id}`); }
}
t("fl-9 a farmhouse's upper floor is not crossed by a passage: no farm leaves more beds out than 0.8.2 did (0.8.3 live test)", () => {
  /* a medium humble farm, layout 1, cut its farmhands' room into a 6-by-5 cell and left three cots and a child's bed out */
  const p = placeFromBrief({ kind: "farm", size: "medium", means: "humble", condition: "kept", seed: 1, upper: 1 });
  const up = p.floors.find(f => f.id === "upper");
  assert.ok(!up.rooms.some(r => /passage/.test(r.id)), up.rooms.map(r => r.id).join(" "));
  const hands = up.rooms.find(r => r.kit === "farmhands");
  /* 0.18.0: the hands have a chamber of their own, big enough for every one of them */
  assert.ok(hands && up.pieces.filter(q => q.kind === "bed" && q.x >= hands.x && q.x < hands.x + hands.w && q.y >= hands.y && q.y < hands.y + hands.h).length >= 2, JSON.stringify(hands));
  assert.ok(sleepersOf(p, { doubles: true }) >= householdOf(p.brief).need, "beds for the whole household; a cot past that is a bonus");
  for (const size of ["small", "medium", "large"]) for (const means of ["humble", "comfortable", "grand"]) for (const seed of [1, 2, 3]) for (const upper of [1, 2]) {
    const q = placeFromBrief({ kind: "farm", size, means, condition: "kept", seed, upper });
    for (const f of q.floors) assert.ok(!f.rooms.some(r => /passage/.test(r.id) && r.bld === "house"), `${size} ${means} ${seed} ${upper} ${f.id}`);
  }
});

t("fl-8 a four-floor house: its own garret on top, one children's room, the table sized to the household, a fire where the flue rises", () => {
  const words = n => ["four", "six", "eight", "ten", "twelve"].indexOf(n) * 2 + 4;
  let fires = 0;
  for (const size of ["small", "medium", "large"]) for (const means of ["humble", "comfortable", "grand"]) for (const seed of [1, 2, 3]) for (const farm of [false, true]) {
    const b = { kind: "house", size, means, seed, upper: 2, cellar: true, ...(farm ? { farm: true } : {}) }, tag = JSON.stringify(b), p = placeFromBrief(b);
    const top = p.floors.find(f => f.id === "top"), up = p.floors.find(f => f.id === "upper"), kits = f => f.rooms.map(r => r.kit ?? r.purpose);
    assert.ok(top && up, tag);
    /* the top floor is the garret: lofts, at most one garret bedroom and the maid's; never a second children's or farmhands' room */
    assert.ok(kits(top).some(k => ["garret", "dryloft", "lumber", "stairgarret"].includes(k)), `${tag} ${kits(top)}`);
    assert.ok(top.rooms.filter(r => /^the (second )?garret bedroom/.test(r.label)).length <= 1, `${tag} ${top.rooms.map(r => r.label)}`);
    const all = p.floors.flatMap(f => f.rooms);
    assert.ok(all.filter(r => r.kit === "children").length <= 1 && all.filter(r => r.kit === "farmhands").length <= 1, tag);
    /* the floor below leaves the garret's lofts to it */
    assert.ok(!kits(up).some(k => k === "garret" || k === "dryloft"), `${tag} ${kits(up)}`);
    assert.equal(new Set(top.rooms.map(r => r.id)).size, top.rooms.length, tag);
    /* where the household eats: the main room's table, or the parlour's in a house without one, seats everyone where it fits */
    const n = sleepersOf(p), t = p.floors[0].pieces.filter(q => q.kind === "table" && /(chairs|either side, for \w+)$/.test(q.label ?? "")).map(q => words(q.label.match(/with (\w+) chairs|for (\w+)$/)?.slice(1).find(Boolean)));
    assert.ok(t.length, `${tag}: no table with chairs`);
    if (size !== "large") assert.ok(Math.max(...t) >= Math.min(n, 12) || Math.max(...t) >= 8, `${tag}: ${n} sleep, the table seats ${t}`);
    fires += p.floors.filter(f => f.id !== "ground").flatMap(f => f.pieces).filter(q => /^(.*-)?flue-fire$/.test(q.id ?? "")).length;
  }
  assert.ok(fires > 0, "some bedroom over the hearth has its own small fire");
});
t("fl-1 every brief with floors is sound on every floor, or says in plain words why it can't be built", () => {
  let n = 0, built = 0, dead = 0;
  everyBrief(4, b => {
    if (BKINDS[b.kind].crypt || BKINDS[b.kind].site || BKINDS[b.kind].upper) return;   /* a crypt has no upper floors or cellar (cr-1); a site's floors are si-1's; a kind with its own floors is bk-1's */
    for (const [upper, cellar] of COMBOS) {
      const brief = { ...b, upper, cellar }, tag = JSON.stringify(brief); n++;
      let p; try { p = placeFromBrief(brief); } catch (e) {
        /* (0.19.0: a smithy's upper floors stand over its home's range, so nothing is refused any more) */
        assert.fail(`${tag}: ${e.message}`);
      }
      built++;
      assert.deepEqual(briefProblems(p), [], tag);
      const fp = furnishProblems(p), real = fp.filter(x => !deadOnly(x)); dead += fp.length - real.length;
      assert.deepEqual(real, [], tag);
      assert.equal(p.floors.length, 1 + upper + (cellar ? 1 : 0), tag);
      assert.deepEqual(floorsUp(p).map(f => f.elev), [...(cellar ? [-10] : []), 0, ...(upper ? [10] : []), ...(upper > 1 ? [20] : [])], tag);
      for (const f of p.floors) {
        assert.equal(f.name, FLOOR_NAMES[f.id], tag);
        assert.equal(new Set(f.pieces.map(q => q.id)).size, f.pieces.length, `${tag} ${f.id}: piece ids are unique`);
        for (const l of f.lights) assert.ok(f.pieces.some(q => q.id === l.fixture), `${tag}: ${l.kind} has its fixture`);
        assert.ok(paintPrompt(p, f).length <= 8000, `${tag} ${f.id}: the prompt fits`);
        assert.equal(f.outside, f.id === "ground" ? "yard" : f.id === "cellar" ? "earth" : "below", tag);
        if (f.id === "cellar") assert.equal(f.openings.filter(o => o.kind === "window").length, 0, `${tag}: a cellar has no windows`);
        if (f.id !== "ground") assert.ok(!f.openings.some(o => o.front), `${tag}: no front door off the ground floor`);
      }
      /* each flight: one stairs piece below and one stairwell above, on the same squares, three squares long, one wide */
      assert.equal(p.stairs.length, upper + (cellar ? 1 : 0), tag);
      for (const st of p.stairs) {
        const lo = p.floors.find(f => f.id === st.lower).pieces.find(q => q.stair === st.id), hi = p.floors.find(f => f.id === st.upper).pieces.find(q => q.stair === st.id);
        assert.equal(lo.kind, "stairs", tag); assert.equal(hi.kind, "stairwell", tag);
        assert.deepEqual([lo.x, lo.y, lo.w, lo.h], [hi.x, hi.y, hi.w, hi.h], `${tag}: ${st.id} lines up`);
        assert.deepEqual([Math.max(st.w, st.h), Math.min(st.w, st.h)], [FLIGHT, 1], tag);
      }
      /* the chimneys go up through every upper floor */
      const stacks = p.floors[0].pieces.filter(q => q.kind === "chimney");
      for (const f of p.floors.filter(x => x.elev > 0)) for (const c of stacks) assert.ok(f.pieces.some(q => q.kind === "chimney" && q.x === c.x && q.y === c.y), `${tag}: ${c.id} on ${f.id}`);
      /* no flight stands across a window, on either of its floors (Rhea, 2026-12-15) */
      noWindowBehind(p, tag);
      /* the ground floor's rooms, doors and windows are the same as the building without floors: only the stairs are added, and a window
         behind a flight is not made */
      const plain = placeFromBrief(b).floors[0], g = p.floors[0];
      const under = new Set(p.stairs.filter(st => st.lower === "ground" || st.upper === "ground").flatMap(st => stairSquares(st)));
      if (["house", "smithy", "shop", "tavern"].includes(b.kind)) continue;   /* 0.18.0: a home is planned with its floors (a stair needs its bay): hm-1; 0.19.0: a trade's home and a tavern too */
      assert.deepEqual(g.rooms, plain.rooms, tag);
      assert.deepEqual(g.openings, plain.openings.filter(op => op.kind !== "window" || !edgeSquares(op).some(k => under.has(k))), tag);
    }
  });
  /* dead space (a bare corner or wall stretch) is the furnishing's quality rule, not a fault: allowed in under 1% of the floors */
  assert.ok(dead <= Math.ceil(built * 0.01), `dead space on ${dead} floors of ${built} buildings`);
  assert.equal(n, 4 * 3 * 3 * 4 * COMBOS.length);
});
t("fl-2 floors are the same for the same brief, and say so in the name", () => {
  const b = { kind: "house", size: "medium", means: "comfortable", seed: 2, upper: 2, cellar: true };
  assert.equal(JSON.stringify(placeFromBrief(b)), JSON.stringify(placeFromBrief({ ...b })));
  const p = placeFromBrief(b);
  assert.match(p.name, /with a cellar and two upper floors \(layout 2\)$/);
  assert.equal(p.id, placeFromBrief({ ...b, upper: 0, cellar: false }).id);
  assert.match(paintPrompt(p, p.floors.find(f => f.id === "cellar")), /solid, dark packed earth/);
  assert.match(paintPrompt(p, p.floors.find(f => f.id === "top")), /Far below, two storeys down/);
  assert.match(paintPrompt(p, p.floors.find(f => f.id === "upper")), /An open stairwell is a hole in the floor/);
  /* a smithy's top floor sees the workshop roof two storeys down (review 6) */
  const sm = placeFromBrief({ kind: "smithy", size: "medium", means: "grand", seed: 1, upper: 2 });
  assert.deepEqual(sm.floors.filter(f => f.roofs).map(f => [f.id, f.roofs[0].below ?? 1]), [["upper", 1], ["top", 2]]);
  assert.match(paintPrompt(sm, sm.floors.find(f => f.id === "top")), /two storeys down\), (each )?roofed with small red-brown clay tiles/);
  assert.equal(normalBrief({ upper: 7, cellar: 1 }).upper, 2); assert.equal(normalBrief({ upper: -1 }).upper, 0); assert.equal(normalBrief({ cellar: "on" }).cellar, true); assert.equal(normalBrief({ cellar: 1 }).cellar, false);
});
t("fl-3 a cellar or an upper floor is reached by its stairs; a room cut off from them is a problem", () => {
  const p = placeFromBrief({ kind: "house", size: "medium", means: "humble", seed: 1, upper: 1, cellar: true });
  for (const f of p.floors) assert.deepEqual(problems(p, f), [], f.id);
  const up = structuredClone(p), f = up.floors.find(x => x.id === "upper");
  f.openings = f.openings.filter(o => o.kind !== "door");
  assert.ok(problems(up, f).some(b => /can't be reached from the stairs/.test(b)));
  const moved = structuredClone(p), m = moved.floors.find(x => x.id === "upper"), well = m.pieces.find(q => q.kind === "stairwell"); well.x += 1;
  assert.ok(problems(moved, m).some(b => /don't line up/.test(b)));
  const none = structuredClone(p), c = none.floors.find(x => x.id === "cellar"); c.pieces = c.pieces.filter(q => !q.stair);
  assert.ok(problems(none, c).some(b => /has no stairs to it|missing/.test(b)));
});
t("st-1 each flight's close-up turns it to run left to right, foot at the left, and comes back exactly", () => {
  const near = (a, b, msg) => { assert.ok(Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9, `${msg}: ${a} against ${b}`); };
  for (const [flight, footSq, headSq] of [
    [{ x: 11, y: 8, w: 3, h: 1, footFace: "w" }, [11.5, 8.5], [13.5, 8.5]], [{ x: 3, y: 8, w: 3, h: 1, footFace: "e" }, [5.5, 8.5], [3.5, 8.5]],
    [{ x: 7, y: 5, w: 1, h: 3, footFace: "s" }, [7.5, 7.5], [7.5, 5.5]], [{ x: 2, y: 2, w: 1, h: 3, footFace: "n" }, [2.5, 2.5], [2.5, 4.5]]]) {
    const cu = closeUp(flight), s = 56.9;
    for (const i of [0, 1]) {
      const T = toSheet(cu, s, i), r = placeholder(i);
      /* the lowest step's square lands in the placeholder's left square, the top step's in its right square, both in the middle row */
      near(apply(T, footSq[0] * s, footSq[1] * s), [r.x + SHEET.sq / 2, r.y + SHEET.sq / 2], `${flight.footFace} foot, panel ${i}`);
      near(apply(T, headSq[0] * s, headSq[1] * s), [r.x + r.w - SHEET.sq / 2, r.y + SHEET.sq / 2], `${flight.footFace} head, panel ${i}`);
      /* the whole box fills the panel, and the way back is exact */
      const corners = [[0, 0], [cu.box.w, 0], [0, cu.box.h], [cu.box.w, cu.box.h]].map(([u, v]) => apply(T, (cu.box.x + u) * s, (cu.box.y + v) * s));
      assert.deepEqual([Math.min(...corners.map(c => c[0])), Math.max(...corners.map(c => c[0]))].map(v => Math.round(v) + 0), [0, SHEET.w]);
      assert.deepEqual([Math.min(...corners.map(c => c[1])), Math.max(...corners.map(c => c[1]))].map(v => Math.round(v) + 0), [i * (SHEET.panelH + SHEET.gap), i * (SHEET.panelH + SHEET.gap) + SHEET.panelH]);
      near(apply(compose(T, invert(T)), 123.4, 567.8), [123.4, 567.8], "round trip");
    }
    /* only the flight and a thin margin are laid on, and that part lies inside the close-up (test build 3) */
    const pb = pasteBox(flight);
    const horiz = flight.w >= flight.h, mx = horiz ? END : MARGIN, my = horiz ? MARGIN : END;
    assert.deepEqual([pb.x, pb.y, pb.w, pb.h], [flight.x - mx, flight.y - my, flight.w + 2 * mx, flight.h + 2 * my]);
    assert.ok(MARGIN > 0 && MARGIN < 0.5 && END > 0 && END < MARGIN && pb.x > cu.box.x && pb.y > cu.box.y && pb.x + pb.w < cu.box.x + cu.box.w && pb.y + pb.h < cu.box.y + cu.box.h);
  }
  assert.throws(() => closeUp({ x: 1, y: 1, w: 3, h: 1, footFace: "n" }), /can't have its foot/);
  assert.equal(SHEET.w * 5, SHEET.h * 4); assert.equal(SHEET.panelH * 2 + SHEET.gap, SHEET.h);
});
t("st-7 the part of a stairs close-up laid on never covers a wall: each side stops at a wall's near face, crossing walls are cut out", () => {
  const T = { outer: 1.4 / SQ_FT, inner: 0.9 / SQ_FT }, near2 = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-9, `${m}: ${a} vs ${b}`);
  const inside = (r, x, y) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;
  /* a flight along an outer wall (its top side on the wall line), its head end against an inner wall */
  const flight = { x: 4, y: 2, w: 3, h: 1, footFace: "w" };
  const floor = { walls: [{ a: [2, 2], b: [12, 2], kind: "outer" }, { a: [7, 2], b: [7, 6], kind: "inner" }, { a: [0, 9], b: [12, 9], kind: "inner" }] };
  const { box, cuts } = pasteArea(flight, floor);
  near2(box.y, 2 + T.outer / 2, "top stops at the outer wall's inner face");
  near2(box.x + box.w, 7 - T.inner / 2, "head end stops at the inner wall's face");
  near2(box.x, 4 - END, "the foot end keeps its end margin");
  near2(box.y + box.h, 3 + MARGIN, "the open side keeps its margin");
  assert.equal(cuts.length, 0, "walls the sides stopped at need no cut, and the far wall is not cut");
  /* no point of the box is inside any wall band */
  for (let x = box.x + 0.01; x < box.x + box.w; x += 0.05) for (let y = box.y + 0.01; y < box.y + box.h; y += 0.05)
    for (const w of floor.walls) { const h = T[w.kind] / 2, r = { x: Math.min(w.a[0], w.b[0]) - h, y: Math.min(w.a[1], w.b[1]) - h, w: Math.abs(w.b[0] - w.a[0]) + 2 * h, h: Math.abs(w.b[1] - w.a[1]) + 2 * h };
      assert.ok(!inside(r, x, y) || cuts.some(c => inside(c, x, y)), `a point on a wall left uncut at ${x},${y}`); }
  /* a wall's stub poking into the margin from the side (a wall ending at the flight's corner) is cut out, not the whole side */
  const stub = { walls: [{ a: [5, 4], b: [5, 3], kind: "inner" }] }, a2 = pasteArea({ x: 2, y: 2, w: 1, h: 3, footFace: "n" }, stub);
  near2(a2.box.x + a2.box.w, 3 + MARGIN, "a wall past the margin changes nothing");
  const a3 = pasteArea({ x: 4, y: 2, w: 3, h: 1, footFace: "w" }, { walls: [{ a: [5, 3], b: [5, 6], kind: "inner" }] });
  near2(a3.box.y + a3.box.h, 3 + MARGIN, "a wall ending at the flight's side doesn't shrink the side");
  assert.equal(a3.cuts.length, 1, "its band is cut out instead");
  /* review: an outer wall starting at the head's corner and running away reaches only the end margin: cut out, the side stays */
  const a4 = pasteArea({ x: 2, y: 3, w: 4, h: 1, footFace: "w" }, { walls: [{ a: [6, 3], b: [10, 3], kind: "outer" }] });
  near2(a4.box.y, 3 - MARGIN, "the top side keeps its margin"); assert.equal(a4.cuts.length, 1);
  /* every flight of buildings from a brief, on both its floors: the part laid on keeps the flight's middle line and no point of it, cuts
     taken out, lies on a wall's band */
  let flights = 0, clipped = 0;
  for (const kind of ["house", "smithy", "shop"]) for (const size of ["small", "medium", "large"]) for (const seed of [1, 2, 3, 4]) {
    let p; try { p = placeFromBrief({ kind, size, means: "comfortable", seed, upper: size === "small" ? 1 : 2, cellar: true }); } catch (e) { continue; }
    for (const fl of p.stairs) for (const fid of [fl.lower, fl.upper]) {
      const floor = p.floors.find(q => q.id === fid), { box, cuts } = pasteArea(fl, floor); flights++;
      const pb = pasteBox(fl); if (box.w < pb.w - 1e-9 || box.h < pb.h - 1e-9 || cuts.length) clipped++;
      const mx = fl.x + fl.w / 2, my = fl.y + fl.h / 2;
      assert.ok(inside(box, mx, my), `${kind} ${size} ${seed} ${fl.id} on ${fid}: the flight's middle is laid on`);
      for (let x = box.x + 0.02; x < box.x + box.w; x += 0.06) for (let y = box.y + 0.02; y < box.y + box.h; y += 0.06) {
        if (cuts.some(c => inside(c, x, y))) continue;
        for (const w of floor.walls) { const h = T[w.kind] / 2, r = { x: Math.min(w.a[0], w.b[0]) - h, y: Math.min(w.a[1], w.b[1]) - h, w: Math.abs(w.b[0] - w.a[0]) + 2 * h, h: Math.abs(w.b[1] - w.a[1]) + 2 * h };
          assert.ok(!inside(r, x, y), `${kind} ${size} ${seed} ${fl.id} on ${fid}: laid on over a wall at ${x.toFixed(2)},${y.toFixed(2)}`); }
      }
    }
  }
  assert.ok(flights > 40 && clipped > 0, `${flights} flights, ${clipped} clipped`);
  /* every flight of the built buildings: the box covers the flight's squares away from walls and lies inside the close-up */
  for (const fl of [{ x: 4, y: 4, w: 1, h: 3, footFace: "s" }]) { const a = pasteArea(fl, { walls: [] }); near2(a.box.y, fl.y - END, "upright ends"); near2(a.box.x, fl.x - MARGIN, "upright sides"); }
});
t("st-10 the stairs' placeholder shows which way is up: every tread lighter than the last from the foot, dark at the foot of the stairwell, nothing drawn outside its rectangle", () => {
  for (const i of [0, 1]) { const k = treadTones(i); assert.equal(k.length, STEPS);
    for (let n = 1; n < STEPS; n++) assert.ok(k[n] > k[n - 1], `panel ${i} tread ${n}`);
    for (const sh of [SHEET, SHEET2]) { const r = placeholder(i, sh), got = [], g = { fillRect: (x, y, w, h) => got.push([x, y, w, h]) };
      for (const m of ["wood", "stone"]) drawPlaceholder(g, r, i, m);
      assert.ok(got.length > 2 * STEPS);
      for (const [x, y, w, h] of got) assert.ok(x >= r.x - 0.01 && y >= r.y - 0.01 && x + w <= r.x + r.w + 0.01 && y + h <= r.y + r.h + 0.01, `panel ${i}: inside`); } }
  assert.ok(treadTones(1)[0] < 0.3 && treadTones(0)[0] > 0.5);
  assert.match(stairsPrompt(), /shows which way the steps rise/);
});
t("st-6 a painted sheet that strays outside a placeholder is found, on the side it strays, and one that stays inside is not", () => {
  const w = SHEET.w / SPILL.k, h = SHEET.h / SPILL.k, k = 1 / SPILL.k, sent = new Uint8ClampedArray(w * h * 4).fill(120);
  const paint = (a, x0, y0, x1, y1, v) => { for (let y = Math.round(y0); y < Math.round(y1); y++) for (let x = Math.round(x0); x < Math.round(x1); x++) a.fill(v, (y * w + x) * 4, (y * w + x) * 4 + 3); return a; };
  assert.equal(spillOf(sent, sent.slice()).worst, 0);
  /* the staircase itself, repainted inside its placeholder and a railing's width round it: nothing strays */
  for (const i of [0, 1]) { const r = placeholder(i), m = 0.12 * SHEET.sq;
    assert.equal(spillOf(sent, paint(sent.slice(), (r.x - m) * k, (r.y - m) * k, (r.x + r.w + m) * k, (r.y + r.h + m) * k, 30)).worst, 0, `panel ${i}`); }
  /* the stairwell painted half a square too deep on the lower panel (test build 3's house): its bottom side says so, the others don't */
  const r = placeholder(1), deep = spillOf(sent, paint(sent.slice(), r.x * k, r.y * k, (r.x + r.w) * k, (r.y + r.h + 0.5 * SHEET.sq) * k, 30));
  assert.ok(deep.panels[1].bottom > SPILL.limit && deep.worst === deep.panels[1].bottom, JSON.stringify(deep));
  assert.equal(deep.panels[1].top, 0); assert.equal(deep.panels[0].bottom, 0);
  /* the same on each other side, and on the upper panel */
  const r0 = placeholder(0), wide = spillOf(sent, paint(sent.slice(), (r0.x - 0.5 * SHEET.sq) * k, r0.y * k, (r0.x + r0.w) * k, (r0.y + r0.h) * k, 30));
  assert.ok(wide.panels[0].left > SPILL.limit); assert.equal(wide.panels[0].right, 0); assert.equal(wide.panels[1].left, 0);
  /* a change far from the placeholders (the painter touching up the room's corner) is not the stairs straying */
  assert.equal(spillOf(sent, paint(sent.slice(), 0, 0, 20, 10, 30)).worst, 0);
  assert.ok(TRIES >= 2 && TRIES <= 4);
});

t("pg-1 a stairs ask shows as the stairs being painted, laid, then done", () => {
  assert.match(stageOf({ state: "waiting", stairs: "stair-upper", at: 900, attempt: 2 }, { server: 1000, epoch: 1000 }).text, /once more.*try 2/);
  const now = { server: 1000, local: 1000 };
  assert.match(stageOf({ state: "waiting", stairs: "stair-upper", at: 900 }, now).text, /stairs close up/);
  assert.match(stageOf({ state: "done", stairs: "stair-upper", at: 900, doneAt: 950 }, now).text, /Laying the painted stairs/);
  assert.equal(stageOf({ state: "done", stairs: "stair-upper", placed: [{}], at: 900 }, now).kind, "done");
});
t("st-2 the stairs prompt says the direction, the steps and the railing, and every flight of a built house has its close-up", () => {
  const w = stairsPrompt({ material: "wood", lowerName: "ground floor", upperName: "upper floor" });
  assert.match(w, /rises from left to right/); assert.match(w, new RegExp(`Exactly ${STEPS} steps`)); assert.match(w, /turned balusters/); assert.match(w, /it stays open, with no railing/);
  assert.match(w, /becomes plain floor/); assert.ok(w.length < 4000);
  assert.match(stairsPrompt({ material: "stone" }), /stone staircase/);
  assert.equal(materialOf({ label: "a flight of stone steps going up to the ground floor" }), "stone");
  /* the painter's floor has no stairs, so the floor painting can't stray them; its prompt says nothing of stairs; a floor with none is the same object */
  { const h = placeFromBrief({ kind: "house", size: "medium", means: "comfortable", seed: 2, upper: 2, cellar: true }), up = h.floors.find(f => f.id === "upper"), bare = forPainter(up);
    assert.ok(up.pieces.some(q => q.stair) && !bare.pieces.some(q => q.stair)); assert.doesNotMatch(paintPrompt(h, bare), /staircase|stairwell/i); assert.equal(forPainter(placeFromBrief({ kind: "house", size: "medium", means: "humble", seed: 1, upper: 0 }).floors[0]).pieces.length, placeFromBrief({ kind: "house", size: "medium", means: "humble", seed: 1, upper: 0 }).floors[0].pieces.length); } assert.equal(materialOf({ label: "a wooden staircase" }), "wood");
  for (const b of [{ kind: "house", size: "medium", means: "comfortable", seed: 2, upper: 2, cellar: true }, { kind: "smithy", size: "medium", means: "humble", seed: 1, upper: 1, cellar: true }, { kind: "shop", size: "large", means: "grand", seed: 3, upper: 2, cellar: true }]) {
    const p = placeFromBrief(b);
    for (const f of p.stairs) { const cu = closeUp(f); assert.ok(cu.box.x >= 0 && cu.box.y >= 0 && cu.box.x + cu.box.w <= p.cols && cu.box.y + cu.box.h <= p.rows, `${b.kind} ${f.id} close-up inside the map`); }
  }
});

/* 0.5.0, the clock (clock.mjs) */
t("cl-2 the sun: day length by latitude and season, darkness by hour", () => {
  const mid = sunTimes(0.5, 0), win = sunTimes(0, 0), north = sunTimes(0, 1150);
  assert.ok(mid.day > 14 && mid.day < 16.5, `midsummer day ${mid.day}`); assert.ok(win.day > 8 && win.day < 10, `midwinter day ${win.day}`);
  assert.ok(north.day < win.day, "further north, shorter winter days");
  assert.equal(darknessAt(12, win), 0); assert.equal(darknessAt(0, win), 0.95);
  const dusk = darknessAt(win.sunset, win); assert.ok(dusk > 0.4 && dusk < 0.55, `twilight at sunset ${dusk}`);
  assert.equal(warmthOf(0), 0); assert.equal(warmthOf(0.5), 1);
});
t("cl-3 the lights by the hour, season and lived-in", () => {
  const p = placeFromBrief(normalBrief({ kind: "house", size: "medium", means: "humble", condition: "kept", seed: 1 })), g = p.floors[0];
  const hearth = g.lights.find(l => l.kind === "hearth"), candles = g.lights.filter(l => l.kind === "candle");
  assert.ok(hearth && candles.length, "the test house has a hearth and candles");
  const at = (hour, dark, warmth) => ({ hour, dark, warmth });
  /* night: everyone abed, candles out, the hearth banked */
  assert.ok(candles.every(c => !lightNow(g, c, at(2, 0.95, 0.5)).on));
  const bank = lightNow(g, hearth, at(2, 0.95, 0.5)); assert.ok(bank.on && bank.bright === EMBERS.bright && bank.dim === EMBERS.dim);
  /* an evening: candles lit, the hearth full */
  assert.ok(candles.every(c => lightNow(g, c, at(20.5, 0.95, 0.5)).on));
  const eve = lightNow(g, hearth, at(20.5, 0.95, 0.5)); assert.equal(eve.dim, hearth.dim);
  /* a summer afternoon: no candle in a room with a window, the hearth kept low; a cold afternoon: the hearth full */
  for (const c of candles) { const r = lightNow(g, c, at(15, 0, 1)); if (roomHasWindow(g, g.rooms.find(q => c.x >= q.x && c.x < q.x + q.w && c.y >= q.y && c.y < q.y + q.h))) assert.ok(!r.on, r.why); }
  assert.equal(lightNow(g, hearth, at(15, 0, 1)).dim, EMBERS.dim); assert.equal(lightNow(g, hearth, at(15, 0, 0)).dim, hearth.dim);
  assert.equal(lightNow(g, hearth, at(12, 0, 1)).dim, hearth.dim, "the midday meal");
  /* a bedside candle never by day */
  const bed = candles.find(c => g.pieces.find(q => q.id === g.pieces.find(x => x.id === c.fixture)?.on)?.kind === "nightstand");
  if (bed) assert.ok(!lightNow(g, bed, at(15, 0, 0)).on);
  /* nobody lives there: everything out */
  assert.ok(g.lights.every(l => !lightNow(g, l, at(20, 0.95, 0), { lived: false }).on));
  /* a forge: working hours only, banked after */
  const forge = { kind: "forge", x: 1, y: 1, bright: 20, dim: 40 };
  assert.equal(lightNow(g, forge, at(10, 0, 0.5)).dim, 40); assert.equal(lightNow(g, forge, at(19, 0.9, 0.5)).dim, EMBERS.dim);
});
t("cl-4 a Foundry light finds its model light", () => {
  const g = placeFromBrief(normalBrief({ kind: "house", size: "medium", means: "humble", condition: "kept", seed: 1 })).floors[0];
  assert.equal(modelLightOf(g, 1, { x: 0, y: 0 }), g.lights[1]);
  const l = g.lights[0]; assert.equal(modelLightOf(g, undefined, { x: l.x + 0.1, y: l.y }), l);
  assert.equal(modelLightOf(g, undefined, { x: -9, y: -9 }), null);
  /* lights flag their index (place.mjs foundryLights) */
  const fl = foundryLights(g, { px: 100, ox: 0, oy: 0, scope: "mod", gen: "ground" }); assert.ok(fl.every((x, i) => x.flags.mod.light === i));
});

/* 0.5.1, the yard (yard.mjs); 0.8.0: an inn's hitching rail, a manor's flowers, a mill's sacks, a temple's stone bench; Fable review 1: or its bell post, a tower's water barrel */
const BY_DOOR = { house: ["seat", "barrel"], shop: "lanternpost", smithy: "trough", tavern: ["seat", "barrel"], inn: "rail", manor: "flowers", watermill: "sack", windmill: "sack", temple: ["seat", "bellpost"], tower: "barrel" };
t("yd-1 every brief's yard: something by the front door, planting, nothing on a path, before a door, in the building or off the map", () => {
  const ov = (a, b) => a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01;
  for (const kind of BUILD_KINDS.filter(k => !BKINDS[k].castle)) for (const size of Object.keys(BSIZES)) for (const means of Object.keys(BMEANS)) for (const condition of ["kept", "abandoned"]) for (let seed = 1; seed <= 4; seed++) {   /* (a castle's ward: cs-2) */
    const p = placeFromBrief({ kind, size, means, condition, seed }), g = p.floors[0], tag = `${kind} ${size} ${means} ${condition} ${seed}`;
    const yard = g.pieces.filter(q => q.id?.startsWith("yard-")), b = { x: Math.min(...g.rooms.map(r => r.x)), y: Math.min(...g.rooms.map(r => r.y)) };
    b.w = Math.max(...g.rooms.map(r => r.x + r.w)) - b.x; b.h = Math.max(...g.rooms.map(r => r.y + r.h)) - b.y;
    /* 0.8.0: a site's yard is its main building's (a farm's farmhouse), and nothing stands in any of its buildings */
    const boxes = p.keep ? g.rooms.filter(r => r.bld && r.purpose !== "gate") : p.site ? p.buildings.flatMap(standsOn) : p.ranges ?? [b], main = p.site ? p.buildings.find(x => x.main).kind.split(" ").pop().replace("farmhouse", "house").replace(p.keep ? /.+/ : /^$/, "house") : kind;
    assert.ok(yard.some(q => [BY_DOOR[main]].flat().includes(q.kind)), `${tag}: something by the front door (${main})`);
    assert.ok(yard.some(q => ["shrub", "garden", "flowers"].includes(q.kind)) || p.turned || kind === "house", `${tag}: planting at the edges`);   /* (0.18.0: a town house's plot, this one's, may be all court and grass) */
    for (const q of yard) {
      assert.ok(q.x >= 0 && q.y >= 0 && q.x + q.w <= p.cols && q.y + q.h <= p.rows, `${tag}: ${q.id} on the map`);
      for (const bx of boxes) assert.ok(!ov(q, bx), `${tag}: ${q.id} not in a building`);
      if (!["fence", "footbridge"].includes(q.kind)) for (const path of p.yard.paths) assert.ok(!ov(q, path), `${tag}: ${q.id} off the path`);
    }
    /* lit lanterns only by a kept shop, each with its fixture; an abandoned yard says so (Fable review 7: a hallway's own lanterns are not the yard's) */
    const lan = kind === "inn" ? [] : g.lights.filter(l => l.kind === "lantern" && !/(^|-)(hall|screens|gl|sh)-lantern/.test(l.fixture ?? ""));
    assert.equal(lan.length, condition !== "kept" ? 0 : ["shop", "tavern"].includes(kind) ? 2 : 0, `${tag}: lanterns`);   /* (0.20.0: an inn's own line below) */
    if (kind === "inn") assert.equal(g.lights.filter(l => /^yard-lantern/.test(l.fixture ?? "")).length, condition !== "kept" ? 0 : 1 + (g.pieces.some(q => q.id === "yard-lantern-2") ? 1 : 0), `${tag}: an inn's yard lanterns lit`);
    if (condition === "abandoned") assert.ok(yard.filter(q => q.kind !== "shrub").every(q => /broken|rotted|empty|overgrown|weed|rusted|split|dry|old|sunken|cracked|lichen|rotting/.test(q.label)), `${tag}: an abandoned yard`);
    assert.ok(paintPrompt(p).includes("in the yard, each once where the render shows it"), `${tag}: the prompt lists the yard`);
  }
});
t("yd-2 the season the painter is told", () => {
  assert.equal(seasonOf({ yearFrac: 0, warmth: 0 }), "snow"); assert.equal(seasonOf({ yearFrac: 0.5, warmth: 1 }), "summer");
  assert.equal(seasonOf({ yearFrac: 0.3, warmth: 0.5 }), "spring"); assert.equal(seasonOf({ yearFrac: 0.7, warmth: 0.5 }), "autumn");
  assert.equal(seasonOf({ yearFrac: 0.12, warmth: 0.2 }), "winter"); assert.equal(seasonOf({ yearFrac: 0.12, warmth: 0.2, y: 1150 }), "snow", "snow sooner up north");
  const p = placeFromBrief({ kind: "house", size: "small", means: "humble", seed: 1 }); p.yard.season = "autumn";
  assert.ok(paintPrompt(p).includes(SEASON_WORDS.autumn));
});

/* 0.5.2, where it stands: a made-up read of the land in Survey Sheet's shape (LAND_SCHEMA 1), the place's own size */
const TCODE = { fields: 0, rough: 1, woods: 2, old: 3, damp: 4, water: 5, hills: 6, bad: 7, crag: 8, snow: 9 };
function fakeLand(cols, rows, { main = "fields", trees = null, kinds = ["beech"], season = { yearFrac: 0.5, warmth: 1.1, rising: false, leaf: 1, autumn: 0, snow: 0, fresh: 0, dormant: 0 }, wet = () => false, young = false } = {}) {
  const n = cols * rows, terrain = new Array(n).fill(TCODE[main]), water = new Array(n).fill(0);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) if (wet(i, j)) { water[j * cols + i] = 1; terrain[j * cols + i] = TCODE.water; }
  const list = [];
  if (trees) for (let v = 4; v < rows * 5; v += trees) for (let u = 6 + ((v / trees) % 2) * trees / 2; u < cols * 5; u += trees) {
    const kind = kinds[list.length % kinds.length]; list.push({ at: [Math.floor(u / 5), Math.floor(v / 5)], u, v, crown: 7 + (list.length % 4) * 2, trunk: 1, kind, species: kind, young, dead: list.length % 11 === 5, evergreen: kind === "pine" || kind === "hemlock" }); }
  const species = {}; for (const t of list) if (!t.dead) species[t.species] = (species[t.species] ?? 0) + 1;
  return { schema: 1, cols, rows, sqFt: 5, world: { x: 1.5, y: -2.25 }, latitude: 44.95, elev: { centre: 400, min: 390, max: 410 }, slope: { rise: 4, down: "south" },
    ground: { main, mix: { [main]: 1 } }, canopy: 0, season, trees: list, species, water: { squares: water.filter(Boolean).length, share: 0, lines: [] },
    grids: { terrain, elev: new Array(n).fill(400), water, canopy: new Array(n).fill(0) }, from: "sheetid" };
}
t("yd-5 a yard on a spot: the land's ground, trees, edge planting and season; nothing on the building, a path, a door's clear squares or another piece", () => {
  const ov = (a, b, m = 0) => a.x < b.x + b.w - m && b.x < a.x + a.w - m && a.y < b.y + b.h - m && b.y < a.y + a.h - m;
  const lands = [["fields", {}], ["woods", { trees: 13, kinds: ["beech", "oak", "birch"] }], ["old", { trees: 11, kinds: ["pine", "hemlock"] }], ["damp", { trees: 17, kinds: ["willow"] }], ["hills", { trees: 30, kinds: ["oak"], young: true }]];
  let treesSeen = 0;
  for (const kind of BUILD_KINDS) for (const size of Object.keys(BSIZES)) for (const [main, o] of lands) for (const condition of ["kept", "abandoned"]) for (let seed = 1; seed <= 3; seed++) {
    const brief = { kind, size, means: "comfortable", condition, seed }, shell = footprintOf(brief), land = fakeLand(shell.cols, shell.rows, { main, ...o });
    const p = placeFromBrief(brief, { land }), g = p.floors[0], tag = `${kind} ${size} ${main} ${condition} ${seed}`;
    assert.equal(p.cols, shell.cols, `${tag}: the shell's size is the place's`);
    const yard = g.pieces.filter(q => q.id?.startsWith("yard-")), trees = yard.filter(q => q.kind === "tree"), rest = yard.filter(q => q.kind !== "tree");
    const b = { x: Math.min(...g.rooms.map(r => r.x)), y: Math.min(...g.rooms.map(r => r.y)) }; b.w = Math.max(...g.rooms.map(r => r.x + r.w)) - b.x; b.h = Math.max(...g.rooms.map(r => r.y + r.h)) - b.y;
    /* 0.8.0: a site's yard is its main building's; no crown over any of its buildings, the square before each building's doors kept */
    const boxes = p.keep ? g.rooms.filter(r => r.bld && r.purpose !== "gate") : p.site ? p.buildings.flatMap(standsOn) : p.ranges ?? [b], mk = p.site ? p.buildings.find(x => x.main).kind.split(" ").pop().replace("farmhouse", "house").replace(p.keep ? /.+/ : /^$/, "house") : kind;
    if (!p.castle) assert.ok(rest.some(q => [BY_DOOR[mk]].flat().includes(q.kind)), `${tag}: something by the front door (${mk})`);   /* a castle's ward pieces: cs-2 */
    assert.ok(trees.length <= MAX_TREES, `${tag}: at most ${MAX_TREES} trees`);
    if (!o.trees) assert.equal(trees.length, 0, `${tag}: no trees where the land has none`);
    treesSeen += trees.length;
    for (const q of trees) {
      const cx = q.x + q.w / 2, cy = q.y + q.h / 2, src = land.trees.find(t => Math.abs(t.u / 5 - cx) < 0.01 && Math.abs(t.v / 5 - cy) < 0.01);
      assert.ok(src, `${tag}: ${q.id} stands where the land has a tree`);
      assert.ok(q.label.includes(src.species), `${tag}: ${q.id} named by its kind`);
      assert.ok(q.w <= 3.001, `${tag}: a crown no wider than the yard`);
      for (const bx of boxes) assert.ok(!ov(q, bx), `${tag}: ${q.id} not over a building`);
      for (const path of p.yard.paths) assert.ok(!ov({ x: cx - 0.3, y: cy - 0.3, w: 0.6, h: 0.6 }, path), `${tag}: ${q.id}'s trunk off the path`);
      for (const r of rest) if (r.kind !== "fence") assert.ok(!ov(q, r, 0.01), `${tag}: ${q.id} clear of ${r.id}`);   /* a crown may hang over the low fence */
      if (src.dead) assert.ok(/dead/.test(q.label), `${tag}: a dead tree said so`);
    }
    for (const d of g.openings.filter(x => x.kind === "door")) { /* the squares before an outside door stay open */
      const b = p.site ? p.buildings.find(x => x.id === d.bld)?.box : boxes[0];
      if (!b) continue;   /* a castle's gate leaves: the road (cs-2) */
      const [x0, y0] = d.a, [x1, y1] = d.b, sq = y0 === y1 ? { x: Math.min(x0, x1), y: y0 === b.y ? y0 - 1 : y0 } : { x: x0 === b.x ? x0 - 1 : x0, y: Math.min(y0, y1) };
      if (sq.x >= b.x && sq.x < b.x + b.w && sq.y >= b.y && sq.y < b.y + b.h) continue;
      for (const q of trees) assert.ok(!ov(q, { x: sq.x, y: sq.y, w: 1, h: 1 }), `${tag}: ${q.id} off the square before a door`);
    }
    assert.deepEqual(briefProblems(p), [], `${tag}: the brief's rules`); assert.deepEqual(problems(p), [], `${tag}: the place's checks`);   /* review 0.5.2 #3 */
    const gr = groundOfLand(land, g), prompt = paintPrompt(p);
    assert.ok(prompt.includes(`Outside: ${gr.words}`), `${tag}: the prompt says the ground`);
    assert.equal(p.yard.ground, gr.tex); assert.equal(p.spot.x, 1.5); assert.equal(p.spot.from, "sheetid"); assert.equal(p.yard.season, "summer");
    /* the edge planting (a manor's clipped garden shrubs are its own) */
    for (const q of yard.filter(q => q.id.startsWith("yard-shrub-"))) assert.ok(q.label.startsWith(shrubOfLand(land, gr.main)), `${tag}: edge planting from the land`);
  }
  assert.ok(treesSeen > 200, `trees were placed (${treesSeen})`);
  /* conifers' needles, a woodland floor, juniper on hills, rushes on wet ground, a blackthorn in open fields */
  const L = (m, o) => fakeLand(30, 26, { main: m, ...o }), g0 = shellFromBrief({ kind: "house", size: "medium", seed: 1 }).floors[0];
  assert.match(groundOfLand(L("old", { trees: 11, kinds: ["pine", "hemlock"] }), g0).words, /needles/);
  assert.equal(groundOfLand(L("woods", { trees: 11 }), g0).words, GROUND.woods.words);
  assert.equal(shrubOfLand(L("hills"), "hills"), "a low juniper bush"); assert.equal(shrubOfLand(L("damp"), "damp"), "a clump of tall rushes");
  assert.equal(shrubOfLand(L("fields"), "fields"), "a blackthorn bush"); assert.equal(shrubOfLand(L("woods", { trees: 11 }), "woods"), "a young beech sapling");
});
t("yd-6 the season from the spot, water, and a read we don't know", () => {
  const S = (o) => ({ yearFrac: 0.5, warmth: 1, rising: false, leaf: 1, autumn: 0, snow: 0, fresh: 0, dormant: 0, ...o });
  assert.equal(seasonOfLand(S({ snow: 0.6, leaf: 0 })), "snow"); assert.equal(seasonOfLand(S({ leaf: 0.1, autumn: 1 })), "winter");
  assert.equal(seasonOfLand(S({ leaf: 0.8, autumn: 0.7 })), "autumn"); assert.equal(seasonOfLand(S({ rising: true, leaf: 0.6, fresh: 0.5 })), "spring");
  assert.equal(seasonOfLand(S({})), "summer"); assert.equal(seasonOfLand(S({}), "snow"), "snow", "a snowfield is snow all year");
  const brief = { kind: "house", size: "small", means: "humble", seed: 2 }, shell = shellFromBrief(brief), g = shell.floors[0];
  const bx = Math.min(...g.rooms.map(r => r.x)), by = Math.min(...g.rooms.map(r => r.y));
  assert.ok(landProblems(fakeLand(shell.cols, shell.rows, { wet: (i, j) => i >= bx && j >= by }), shell).stop, "a building in water is refused");
  const side = landProblems(fakeLand(shell.cols, shell.rows, { wet: i => i === 0 }), shell);
  assert.equal(side.stop, null); assert.match(side.warn[0], /Water runs through \d+ squares of the yard/);
  /* 0.8.2 (u-18): on a farm the open ground between the buildings is yard, not building: water there warns, it doesn't refuse */
  const farm = shellFromBrief({ kind: "farm", size: "medium", means: "humble", seed: 1 }), fg = farm.floors[0], inR = (i, j) => fg.rooms.some(r => i >= r.x && i < r.x + r.w && j >= r.y && j < r.y + r.h);
  const fx = fg.rooms.flatMap(r => [r.x, r.x + r.w]), fy = fg.rooms.flatMap(r => [r.y, r.y + r.h]), box = (i, j) => i >= Math.min(...fx) && i < Math.max(...fx) && j >= Math.min(...fy) && j < Math.max(...fy);
  const between = landProblems(fakeLand(farm.cols, farm.rows, { wet: (i, j) => box(i, j) && !inR(i, j) }), farm);
  assert.doesNotMatch(String(between.stop), /building would stand in water/, "water between a farm's buildings, or in the corner of a farmhouse's wing, is not under them"); assert.ok(between.warn.length);
  assert.ok(landProblems(fakeLand(farm.cols, farm.rows, { wet: (i, j) => inR(i, j) }), farm).stop, "a farm whose buildings stand in water is refused");
  const winter = placeFromBrief(brief, { land: fakeLand(shell.cols, shell.rows, { trees: 9, season: S({ leaf: 0.05, autumn: 1 }) }) });
  assert.equal(winter.yard.season, "winter"); assert.ok(winter.floors[0].pieces.filter(q => q.kind === "tree" && !q.dead).every(q => q.bare && /bare for the winter/.test(q.label)));
  assert.ok(paintPrompt(winter).includes(SEASON_WORDS.winter));
  /* 0.5.2 live: the bed's and the garden's own entries say bare in winter, and not in summer */
  const kept = { kind: "house", size: "medium", means: "comfortable", condition: "kept", seed: 1 }, ks = shellFromBrief(kept);
  const pw = paintPrompt(placeFromBrief(kept, { land: fakeLand(ks.cols, ks.rows, { season: S({ leaf: 0.05, autumn: 1 }) }) }));
  assert.match(pw, /flower bed along the front wall, bare for the winter/); assert.match(pw, /garden[^(]*, bare for the winter/);
  assert.doesNotMatch(paintPrompt(placeFromBrief(kept, { land: fakeLand(ks.cols, ks.rows, {}) })), /bare for the winter: dug earth/);
  assert.throws(() => placeFromBrief(brief, { land: { ...fakeLand(shell.cols, shell.rows), schema: 99 } }), /doesn't know/);
  assert.throws(() => placeFromBrief(brief, { land: fakeLand(shell.cols + 2, shell.rows) }), /was read for/);
  assert.deepEqual(LAND_SCHEMAS, [1]);
  /* no spot: the 0.5.1 yard, unchanged */
  const plain = placeFromBrief(brief); assert.equal(plain.spot, undefined); assert.equal(plain.yard.ground, "grass"); assert.ok(paintPrompt(plain).includes("Outside: grass"));
});

/* ---------- 0.6.0: furniture in a fight (fight.mjs) ---------- */
t("fi-1 every kind's part in a fight: tall pieces block, low pieces slow, small and flat things nothing", () => {
  for (const k of Object.keys(ROLES)) assert.ok(KINDS[k], `${k} is in the catalogue`);
  for (const [k, e] of Object.entries(KINDS)) {
    if (e.tall) assert.equal(ROLES[k], "block", `${k} is tall, so it blocks`);
    /* 0.8.0: a millrace lies flat, but its running water is difficult terrain; 0.21.2: so is a boggy hollow */
    if ((e.flat || e.hung || e.on || e.walk) && k !== "race" && k !== "spillway" && k !== "hollow") assert.equal(ROLES[k], undefined, `${k} gets nothing`);
  }
  for (const k of ["chair", "stool", "bucket", "candle", "rug", "pegs", "anvil", "stairs", "stairwell", "lanternpost", "garden", "flowers"]) assert.equal(fightOf({ kind: k, x: 0, y: 0, w: 1, h: 1 }).role, null, k);
  const sm = furnish(smithyShell(testSmithy()), { seed: 1 }), f = sm.floors[0];
  const wardrobe = fightOf({ kind: "wardrobe", x: 1, y: 1, w: 0.6, h: 1.5 }), rack = fightOf({ kind: "rack", x: 1, y: 1, w: 0.5, h: 3.2, face: "e" }), loose = fightOf({ kind: "rack", x: 1, y: 1, w: 0.4, h: 3.2 });
  assert.equal(wardrobe.moves, true); assert.equal(wardrobe.sight, "limited"); assert.equal(wardrobe.cover, "standard");
  assert.equal(rack.moves, false, "a rack half a square deep or less leaves its square usable"); assert.equal(rack.sight, "limited");
  assert.ok(Math.abs(rack.shape.w - THIN_RING) < 1e-9 && rack.shape.x === 1, "its ring stops short of the square's centre, from the wall behind it");
  const west = fightOf({ kind: "shelves", x: 1.5, y: 1, w: 0.5, h: 2, face: "w" }); assert.ok(Math.abs(west.shape.x - (2 - THIN_RING)) < 1e-9, "facing west: the wall is east");
  assert.equal(loose.moves, true, "a thin rack with no wall behind it (no use side) still blocks");
  assert.equal(fightOf({ kind: "mystery", x: 0, y: 0, w: 1, h: 1, z: 6 }).role, "block", "an unknown tall kind blocks");
  const table = fightOf({ kind: "table", x: 12.8, y: 4.3, w: 1.9, h: 1.3 }); assert.equal(table.role, "slow"); assert.equal(table.moves, false); assert.equal(table.cover, "standard");
  assert.equal(fightOf({ kind: "barrel", x: 0, y: 0, w: 0.55, h: 0.55 }).cover, "lesser", "under 3 ft across: lesser cover");
  assert.equal(fightOf({ kind: "shrub", x: 0, y: 0, w: 1, h: 1 }).cover, null, "a shrub slows and gives no cover");
  assert.ok(fightSummary(f).blocks >= 3 && fightSummary(f).slows >= 5, JSON.stringify(fightSummary(f)));
});
t("fi-2 the squares a low piece slows: square centres inside it, else the one it covers most; a fence the squares it runs through", () => {
  assert.deepEqual(slowSquares({ kind: "table", x: 12.8, y: 4.3, w: 1.9, h: 1.3 }), [[13, 4], [13, 5], [14, 4], [14, 5]]);
  assert.deepEqual(slowSquares({ kind: "bed", x: 15.9, y: 11.6, w: 2, h: 1.3 }), [[16, 12], [17, 12]]);
  assert.deepEqual(slowSquares({ kind: "barrel", x: 3.1, y: 3.1, w: 0.6, h: 0.6 }), [[3, 3]]);
  assert.deepEqual(slowSquares({ kind: "barrel", x: 3.6, y: 3.6, w: 0.6, h: 0.6 }), [], "a small piece across four squares, under a third of each, slows none");
  assert.equal(slowSquares({ kind: "shrub", x: 0, y: 0, w: 4, h: 4 }).length, 12, "a round piece: the corner squares' centres are outside it");
  assert.deepEqual(slowSquares({ kind: "fence", x: 2, y: 5.4, w: 3, h: 0.15 }), [[2, 5], [3, 5], [4, 5]]);
  assert.deepEqual(slowSquares({ kind: "table", x: -0.5, y: 0.2, w: 1.6, h: 1 }, { cols: 10, rows: 10 }), [[0, 0]], "nothing off the map");
  const rects = slowRects({ pieces: [{ kind: "table", x: 1, y: 1, w: 2, h: 2 }, { kind: "bench", x: 1, y: 3.1, w: 2, h: 0.8 }, { kind: "chest", x: 5, y: 1, w: 1, h: 1 }] });
  assert.deepEqual(rects, [{ x: 1, y: 1, w: 2, h: 3 }, { x: 5, y: 1, w: 1, h: 1 }]);
});
t("fi-3 Foundry walls and the region: tall rings stop movement and are seen into, not past; low rings stop nothing and carry Visioner's cover", () => {
  const f = { pieces: [{ id: "w", kind: "wardrobe", x: 1, y: 1, w: 0.6, h: 1.5 }, { id: "t", kind: "table", x: 3, y: 3, w: 2, h: 1 }, { id: "b", kind: "barrel", x: 6.2, y: 6.2, w: 0.55, h: 0.55 },
    { id: "c", kind: "chair", x: 3, y: 4, w: 0.5, h: 0.5 }, { id: "s", kind: "shrub", x: 8, y: 8, w: 1, h: 1 }] };
  const ws = furnitureWalls(f, { px: 100, ox: 50, oy: 50, S, scope: "mod", gen: "ground" });
  const by = id => ws.filter(w => w.flags.mod.piece === id);
  assert.equal(by("w").length, 4); assert.equal(by("t").length, 4); assert.equal(by("b").length, 8, "a round piece's ring has eight sides"); assert.equal(by("c").length + by("s").length, 0);
  for (const w of by("w")) { assert.equal(w.move, 20); assert.equal(w.sight, 10); assert.equal(w.light, 10); assert.equal(w.sound, 0); assert.equal(w.flags["pf2e-visioner"].coverOverride, "standard"); }
  for (const w of [...by("t"), ...by("b")]) { assert.equal(w.move, 0); assert.equal(w.sight, 0); assert.equal(w.light, 0); assert.equal(w.sound, 0); assert.equal(w.flags.mod.part, "furniture"); }
  assert.equal(by("t")[0].flags["pf2e-visioner"].coverOverride, "standard"); assert.equal(by("b")[0].flags["pf2e-visioner"].coverOverride, "lesser");
  assert.deepEqual(by("w")[0].c, [150, 150, 210, 150]);
  for (const w of ws) for (const v of w.c) assert.ok(Number.isInteger(v));
  const r = slowRegion(f, { px: 100, ox: 50, oy: 50, scope: "mod", gen: "upper", levels: ["L"], elevation: { bottom: 10, top: 20, topInclusive: false } });
  assert.deepEqual(r.levels, ["L"]); assert.equal(r.elevation.bottom, 10); assert.equal(r.behaviors[0].type, "modifyMovementCost");
  assert.equal(r.behaviors[0].system.difficulties.walk, 2); assert.equal(r.behaviors[0].system.difficulties.travel, 2, "PF2e tokens travel outside a fight");
  assert.deepEqual(r.shapes.map(q => [q.x, q.y, q.width, q.height]), [[350, 350, 200, 100], [650, 650, 100, 100], [850, 850, 100, 100]]);
  assert.equal(slowRegion({ pieces: [] }, { px: 100, ox: 0, oy: 0, scope: "mod", gen: "g" }), null);
  const one = slowRegion(f, { px: 100, ox: 0, oy: 0, scope: "mod", gen: "ground" }); assert.equal(one.levels, undefined, "a building of one floor keeps Foundry's own level");
});
t("fi-4 a tree's trunk by its size: none under 0.42 ft, seen into from there, solid from 1.6 ft; standard cover from 1.5 ft", () => {
  const tree = trunk => fightOf({ kind: "tree", x: 2, y: 2, w: 3, h: 3, trunk });
  assert.equal(tree(0.41).role, null); assert.equal(tree(0.42).sight, "limited"); assert.equal(tree(0.5).cover, "lesser"); assert.equal(tree(1).sight, "limited"); assert.equal(tree(1).cover, "lesser"); assert.equal(tree(1.5).cover, "standard"); assert.equal(tree(2).sight, "normal");
  const s = tree(1).shape; assert.ok(Math.abs(s.x + s.w / 2 - 3.5) < 1e-9 && Math.abs(s.w - 0.4) < 1e-9, "the ring is the trunk at the crown's centre, 2 ft across");
  assert.equal(tree(undefined).trunk, TRUNK.fallback, "a tree from before 0.6.0 gets a middling trunk");
  assert.equal(ring(tree(1).shape).length, 8);
});
/* a square's centre is in a piece's ring that stops movement */
const blockedAt = (f, x, y) => (f.pieces ?? []).some(p => { const q = fightOf(p); return q.moves && x > q.shape.x && x < q.shape.x + q.shape.w && y > q.shape.y && y < q.shape.y + q.shape.h; });
/* (0.11.0: not the way to a well that fills its own niche in a great tower's wall: it is drawn from, never walked in) */
const inNiche = (f, x, y) => f.pieces.some(q => q.niche && x + 0.5 > q.x && x + 0.5 < q.x + q.w && y + 0.5 > q.y && y + 0.5 < q.y + q.h);
const doorSquares = f => f.openings.filter(o => o.kind === "door" || o.kind === "gap").flatMap(o => { const mx = (o.a[0] + o.b[0]) / 2, my = (o.a[1] + o.b[1]) / 2, v = o.a[0] === o.b[0];
  return v ? [[Math.floor(mx - 0.5), Math.floor(my)], [Math.floor(mx + 0.5), Math.floor(my)]] : [[Math.floor(mx), Math.floor(my - 0.5)], [Math.floor(mx), Math.floor(my + 0.5)]]; });
t("fi-5 every brief, with floors: no door (or archway or breach, 0.7.0)'s squares slowed or blocked, every room square a token can stand on still reachable", () => {
  let n = 0;
  everyBrief(4, b => { for (const extra of [{}, { upper: 2, cellar: true }]) {
    let p; try { p = placeFromBrief({ ...b, ...extra }); } catch (e) { if (/no room for/.test(e.message)) continue; throw e; }
    for (const f of p.floors) {
      const tag = `${JSON.stringify({ ...b, ...extra })} ${f.id}`, slow = new Set(f.pieces.flatMap(q => slowSquares(q, p)).map(q => q.join(",")));
      const ways = doorSquares({ ...f, openings: f.openings.filter(o => !o.splay) });   /* (0.16.0: a window's recess is no way through: a desk may stand before it, but a token still gets in) */
      for (const [x, y] of ways) { if (inNiche(f, x, y)) continue; assert.ok(!slow.has(`${x},${y}`), `${tag}: door square ${x},${y} is slowed`); assert.ok(!blockedAt(f, x + 0.5, y + 0.5), `${tag}: door square ${x},${y} blocked`); }
      /* walk from the doors and stairs over square centres, never into a blocking ring, never across a wall or window (a ring is inside its square, so a
         step is stopped only by the target square) */
      const segs = segments(f).filter(s => !["door", "gap", "stub", "portcullis"].includes(s.type)), crosses = (ax, ay, bx, by) => segs.some(s => { const [x1, y1] = s.a, [x2, y2] = s.b;
        const d = (bx - ax) * (y2 - y1) - (by - ay) * (x2 - x1); if (Math.abs(d) < 1e-12) return false;
        const u = ((x1 - ax) * (y2 - y1) - (y1 - ay) * (x2 - x1)) / d, v = ((x1 - ax) * (by - ay) - (y1 - ay) * (bx - ax)) / d; return u > 0 && u < 1 && v >= 0 && v <= 1; });
      const inRoom = (x, y) => roomAt(f, x + 0.5, y + 0.5), start = [...ways, ...f.pieces.filter(q => kindOf(q).walk).flatMap(q => [[Math.floor(q.x + q.w / 2), Math.floor(q.y + q.h / 2)]])].filter(([x, y]) => inRoom(x, y));
      const seen = new Set(start.map(q => q.join(","))), queue = [...start];
      while (queue.length) { const [x, y] = queue.shift(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
        if (seen.has(k) || !inRoom(nx, ny) || blockedAt(f, nx + 0.5, ny + 0.5) || crosses(x + 0.5, y + 0.5, nx + 0.5, ny + 0.5)) continue; seen.add(k); queue.push([nx, ny]); } }
      for (const r of f.rooms.filter(r => !r.solid)) for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) if (!blockedAt(f, x + 0.5, y + 0.5)) assert.ok(seen.has(`${x},${y}`), `${tag}: square ${x},${y} (${r.purpose}) can't be reached`);
      n++;
    } } });
  assert.ok(n > 300, `${n} floors`);
});
t("pl-10 the prompt counts the chimneys, says where each stands and forbids any other; a cellar says nothing of chimneys", () => {
  let seen = 0;
  for (const kind of ["house", "shop", "smithy"]) for (let seed = 1; seed <= 4; seed++) {
    const p = placeFromBrief({ kind, size: "medium", means: "comfortable", seed, cellar: true, upper: 1 });
    for (const f of p.floors) {
      const pr = paintPrompt(p, f), n = f.pieces.filter(q => q.kind === "chimney").length;
      if (f.outside === "earth") { assert.doesNotMatch(pr, /- Chimneys:/, `${kind} ${seed} ${f.id}: a cellar names no chimney`); continue; }
      if (n) { seen++; const m = pr.match(/- Chimneys: exactly (\w+)(, each rising from the ground past this floor)?: (.*)\. No other chimney or stone stack anywhere\./);
        assert.ok(m, `${kind} ${seed} ${f.id}: the Chimneys line`); assert.equal(m[1], ["zero", "one", "two", "three"][n] ?? String(n));
        assert.equal(!!m[2], f.outside === "below", `${kind} ${seed} ${f.id}: an upper floor's stack rises past it`);
        assert.equal((m[3].match(/chimney \(\d+%/g) ?? []).length, n, `${kind} ${seed} ${f.id}: each chimney's place`);
        assert.equal((pr.match(/chimney/gi) ?? []).length, n + 2, `${kind} ${seed} ${f.id}: no chimney said anywhere else`); }
      else assert.match(pr, /- Chimneys: none; paint no chimney or stone stack\./);
    }
  }
  assert.ok(seen > 10, `floors with a chimney (${seen})`);
});

/* 0.7.0: ruins and crypts (design doc "Any kind of place"; Rhea's cards 2026-12-12) */
const scan = (fn) => { let n = 0; for (const kind of ["house", "shop", "smithy"]) for (const size of ["small", "medium", "large"]) for (const level of ["crumbling", "fallen"]) for (let seed = 1; seed <= 3; seed++) { fn(kind, size, level, seed, placeFromBrief({ kind, size, means: "humble", condition: level, seed, cellar: seed === 2 })); n++; } return n; };
t("ru-1 a ruin has no doors, no lights, no upper floors, a gap where each door was, and no problems", () => {
  const n = scan((kind, size, level, seed, p) => {
    const tag = `${kind} ${size} ${level} ${seed}`;
    assert.equal(p.ruin, level, tag); assert.equal(p.lived, false, tag);
    assert.ok(p.floors.every(f => f.elev <= 0), `${tag}: no upper floor`);
    for (const f of p.floors) { assert.equal(f.openings.filter(o => o.kind === "door").length, 0, `${tag} ${f.id}: no doors`); assert.equal((f.lights ?? []).length, 0, `${tag} ${f.id}: no lights`);
      assert.deepEqual(problems(p, f), [], `${tag} ${f.id}`); }
    assert.deepEqual(furnishProblems(p), [], tag);
    const g = p.floors.find(f => f.elev === 0);
    assert.ok(g.openings.some(o => o.kind === "gap" && o.was === "door"), `${tag}: the front door is a gap`);
    assert.ok(g.openings.some(o => o.kind === "gap" && o.broken), `${tag}: a breach`);
    assert.ok(g.pieces.some(q => q.kind === "rubble"), `${tag}: rubble`);
    if (level === "fallen") assert.ok(g.openings.some(o => o.kind === "stub"), `${tag}: low stubs`);
    assert.deepEqual(briefProblems(p), [], tag);
  });
  assert.equal(n, 54);
});
t("ru-2 fallen is more fallen than crumbling: fewer pieces kept, more stubs, more rubble", () => {
  let more = 0, total = 0;
  for (const kind of ["house", "shop", "smithy"]) for (let seed = 1; seed <= 4; seed++) {
    const c = ruinSummary(placeFromBrief({ kind, size: "medium", means: "humble", condition: "crumbling", seed }).floors[0]);
    const f = ruinSummary(placeFromBrief({ kind, size: "medium", means: "humble", condition: "fallen", seed }).floors[0]);
    total++; if (f.stubs > c.stubs && f.rubble > c.rubble && f.standing < c.standing) more++;
  }
  assert.equal(more, total, `${more} of ${total}`);
  assert.ok(RUIN.fallen.keep < RUIN.crumbling.keep);
});
t("ru-3 a gap is no Foundry wall; a stub stops nothing and gives standard cover through Visioner; its squares are difficult terrain", () => {
  const p = placeFromBrief({ kind: "house", size: "medium", means: "humble", condition: "fallen", seed: 1 }), g = p.floors[0];
  const ws = foundryWalls(g, { px: 100, ox: 0, oy: 0, S, scope: "mod", gen: "ground" });
  assert.equal(ws.filter(w => w.flags.mod.part === "gap").length, 0);
  const stubs = ws.filter(w => w.flags.mod.part === "stub"); assert.ok(stubs.length > 0);
  assert.ok(stubs.every(w => w.move === 0 && w.sight === 0 && w.light === 0 && w.sound === 0 && w.flags["pf2e-visioner"].coverOverride === "standard"));
  const sq = stubSquares(g), rect = slowRects(g), inRect = (x, y) => rect.some(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  assert.ok(sq.length > 0 && sq.every(([x, y]) => inRect(x, y)), "every stub square is in a slow rectangle");
  const rub = g.pieces.filter(q => q.kind === "rubble"); assert.ok(rub.length && rub.every(q => fightOf(q).cover === "lesser" && fightOf(q).role === "slow"));
});
t("ru-4 a ruin's paint prompt says no roof, no doors, empty window holes and the breaches; a kept building's says none of that", () => {
  const p = placeFromBrief({ kind: "smithy", size: "medium", means: "humble", condition: "crumbling", seed: 1 }), pr = paintPrompt(p, p.floors[0]);
  assert.match(pr, /ruin/i); assert.match(pr, /breach/i); assert.match(pr, /no glass/i); assert.doesNotMatch(pr, /- Doorways/);
  const k = placeFromBrief({ kind: "smithy", size: "medium", means: "humble", condition: "kept", seed: 1 }), kp = paintPrompt(k, k.floors[0]);
  assert.doesNotMatch(kp, /breach|ruin|low wall/i);
});
t("cr-1 every crypt builds clean: each size, means, state and way in", () => {
  let n = 0;
  for (const size of ["small", "medium", "large"]) for (const means of ["humble", "comfortable", "grand"]) for (const condition of ["tended", "abandoned", "defiled"]) for (const entrance of Object.keys(ENTRANCES)) for (let seed = 1; seed <= 2; seed++) {
    const p = placeFromBrief({ kind: "crypt", size, means, condition, entrance, seed }), tag = `${size} ${means} ${condition} ${entrance} ${seed}`;
    assert.equal(p.crypt, condition, tag); assert.equal(p.lived, condition !== "abandoned", tag);
    const c = p.floors.find(f => f.outside === "rock"); assert.ok(c, `${tag}: a crypt floor`);
    if (entrance === "house") { assert.equal(p.floors.length, 2, tag); assert.equal(c.elev, -10, tag); assert.ok(p.stairs?.some(s => s.lower === c.id), `${tag}: a stair down`); }
    else { assert.equal(p.floors.length, 1, tag); assert.equal(c.entry, "stairs", tag); assert.ok(c.pieces.some(q => q.entry), `${tag}: the steps to the surface`); }
    for (const f of p.floors) assert.deepEqual(problems(p, f), [], `${tag} ${f.id}`);
    assert.deepEqual(furnishProblems(p), [], tag); assert.deepEqual(briefProblems(p), [], tag);
    assert.ok(p.cols <= 30 && p.rows <= 30, `${tag}: ${p.cols} x ${p.rows}`);
    if (condition === "defiled") assert.ok(c.pieces.some(q => q.kind === "circle"), `${tag}: the ritual circle`);
    assert.ok(c.pieces.some(q => q.kind === "sarcophagus"), `${tag}: a sarcophagus`);
    n++;
  }
  assert.equal(n, 108);
});
/* 0.7.1 (Rhea, 2026-12-14: the steps "should depend on the layout of the first floor, and the general kind of crypt it is") */
t("cr-7 the steps down: chosen by the building and the crypt, lined up on both floors, the crypt starting at their foot", () => {
  const ways = new Map();
  for (const size of ["small", "medium", "large"]) for (const means of ["humble", "comfortable", "grand"]) for (const condition of ["tended", "abandoned", "defiled"]) for (let seed = 1; seed <= 4; seed++) {
    const p = placeFromBrief({ kind: "crypt", size, means, condition, entrance: "house", seed }), tag = `${size} ${means} ${condition} ${seed}`;
    const g = p.floors.find(f => f.id === "ground"), c = p.floors.find(f => f.outside === "rock"), st = p.stairs[0], room = g.rooms[0];
    ways.set(`${means}|${condition}|${p.way}`, true);
    /* a chapel's stair is two squares wide, a tomb house's one */
    assert.equal(st.h, means === "grand" ? 2 : 1, tag); assert.equal(st.w, FLIGHT, tag); assert.equal(st.footFace, "e", tag);
    /* the stairwell above and the steps below on the very same squares */
    const up = c.pieces.find(q => q.stair === st.id && q.kind === "stairs"), down = g.pieces.find(q => q.stair === st.id && q.kind === "stairwell");
    for (const q of [up, down]) assert.deepEqual([Math.floor(q.x), Math.floor(q.y), Math.round(q.w), Math.round(q.h)], [st.x, st.y, st.w, st.h], `${tag} ${q.id}`);
    /* the flight inside the building, its head square (west of it) inside and clear of every piece */
    assert.ok(st.x - 1 >= room.x && st.x + st.w <= room.x + room.w && st.y >= room.y && st.y + st.h <= room.y + room.h, `${tag}: inside`);
    for (let y = st.y; y < st.y + st.h; y++) assert.ok(!g.pieces.some(q => q !== down && q.x < st.x && q.x + q.w > st.x - 1 && q.y < y + 1 && q.y + q.h > y), `${tag}: head clear`);
    /* the door in the west wall, the altar or offering table east of the door */
    const doors = g.openings.filter(o => o.kind === "door");
    assert.ok(doors.length && doors.every(o => o.a[0] === room.x && o.b[0] === room.x), `${tag}: the door in the west wall`);
    /* below: the stairway, then the passage from its landing, by an archway as wide as the flight */
    const sw = c.rooms.find(r => r.id === "stairway"), pass = c.rooms.find(r => r.id === "passage");
    assert.deepEqual([sw.x, sw.y, sw.h], [st.x, st.y, st.h], tag); assert.equal(pass.x, sw.x + sw.w, tag);
    assert.equal(c.openings.filter(o => o.kind === "gap" && o.a[0] === pass.x && o.b[0] === pass.x && o.a[1] >= st.y && o.a[1] < st.y + st.h).length, st.h, `${tag}: the stairway's archway`);
    /* a chapel's pews stand in rows, a square apart, facing the altar */
    if (means === "grand") { const pews = g.pieces.filter(q => q.kind === "pew"); assert.ok(pews.length >= 4 && pews.every(q => q.face === "e"), tag);
      assert.ok(g.pieces.some(q => q.id === "chapel-altar"), `${tag}: the altar`); }
  }
  /* each kind gets its own ways: a humble tomb house straight on; a comfortable one either; a tended chapel down the side aisle; a
     defiled one at the back where it fits (a small crypt), else the side */
  for (const c of ["tended", "abandoned", "defiled"]) assert.ok(ways.has(`humble|${c}|straight`) && ![...ways.keys()].some(k => k.startsWith(`humble|${c}|side`)), c);
  assert.ok([...ways.keys()].some(k => /^comfortable\|.*\|straight$/.test(k)) && [...ways.keys()].some(k => /^comfortable\|.*\|side-/.test(k)));
  assert.ok(ways.has("grand|defiled|back") && !ways.has("grand|tended|back") && [...ways.keys()].some(k => /^grand\|tended\|side-/.test(k)));
  assert.deepEqual(wayDown({ entrance: "none", means: "grand" }, () => 0.5), { wide: 2, way: "edge" });
});
t("fr-1 a building in a big yard is painted in its frame: the frame, the place seen through it, the ground without it", () => {
  const p = placeFromBrief({ kind: "crypt", size: "medium", means: "grand", condition: "defiled", entrance: "house", seed: 1 }), g = p.floors.find(f => f.id === "ground");
  const R = frameOf(p, g), room = g.rooms[0];
  assert.ok(R && R.w * R.h <= FRAME_SHARE * p.cols * p.rows, "framed");
  assert.deepEqual([R.x, R.y, R.x + R.w, R.y + R.h], [Math.max(0, room.x - 3), Math.max(0, room.y - 3), Math.min(p.cols, room.x + room.w + 3), Math.min(p.rows, room.y + room.h + 3)]);
  /* the crypt below is framed with two squares of rock (0.7.1 live: Google painted a passage, then a room, out in the plain rock), and its
     surround is plain rock; no building from a brief is framed (each already fills its map) */
  for (const b of [p, placeFromBrief({ kind: "crypt", size: "small", means: "grand", condition: "defiled", entrance: "house", seed: 1 }), placeFromBrief({ kind: "crypt", size: "medium", means: "comfortable", condition: "tended", entrance: "house", seed: 2 })]) {
    const c = b.floors.find(f => f.outside === "rock"), Rc = frameOf(b, c); assert.ok(Rc, "the crypt is framed"); assert.equal(Rc.m, ROCK_MARGIN);
    const xs = c.rooms.map(r => [r.x, r.x + r.w]).flat(), ys = c.rooms.map(r => [r.y, r.y + r.h]).flat();
    assert.deepEqual([Rc.x, Rc.y, Rc.x + Rc.w, Rc.y + Rc.h], [Math.max(0, Math.min(...xs) - 2), Math.max(0, Math.min(...ys) - 2), Math.min(b.cols, Math.max(...xs) + 2), Math.min(b.rows, Math.max(...ys) + 2)]);
    assert.deepEqual(problems(framed(b, c, Rc).place, framed(b, c, Rc).floor), []);
    const sp = surroundPrompt(b, yardOnly(c, Rc)); assert.match(sp, /NOTHING built anywhere/); assert.doesNotMatch(sp, /grass|season/i);
  }
  for (const kind of ["house", "smithy", "shop"]) for (const size of ["small", "medium", "large"]) { const b = placeFromBrief({ kind, size, means: "comfortable", seed: 1 }); assert.equal(frameOf(b, b.floors.find(f => (f.elev ?? 0) === 0)), null, `${kind} ${size}`); }
  /* the place through the frame: moved, its own size, sound by every check */
  const v = framed(p, g, R);
  assert.deepEqual([v.place.cols, v.place.rows, v.floor.rooms[0].x, v.floor.rooms[0].y], [R.w, R.h, room.x - R.x, room.y - R.y]);
  assert.deepEqual(problems(v.place, v.floor), []);
  assert.ok(v.floor.pieces.every(q => q.x >= -0.5 && q.y >= -0.5 && q.x + q.w <= R.w + 0.5 && q.y + q.h <= R.h + 0.5));
  assert.equal(v.floor.pieces.length, g.pieces.filter(q => q.x + q.w / 2 >= R.x && q.x + q.w / 2 <= R.x + R.w && q.y + q.h / 2 >= R.y && q.y + q.h / 2 <= R.y + R.h).length);
  assert.equal(paintPrompt(v.place, v.floor).includes("the chapel"), true);
  /* the ground: no building, only the yard's own pieces outside the frame; the painter told so */
  const y = yardOnly(g, R); assert.deepEqual([y.rooms.length, y.walls.length, y.openings.length, y.lights.length], [0, 0, 0, 0]);
  assert.ok(y.pieces.every(q => !(q.x + q.w / 2 > R.x && q.x + q.w / 2 < R.x + R.w && q.y + q.h / 2 > R.y && q.y + q.h / 2 < R.y + R.h)));
  assert.match(surroundPrompt(p, y), /NO building anywhere/);
});
t("fr-3 the frame's tone is matched to the ground along its blended sides, not at the building or on the map's edge", () => {
  const W = 60, H = 40, s = 10, m = 20, F = new Uint8ClampedArray(W * H * 4), G = new Uint8ClampedArray(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; const vig = Math.min(x, y, W - 1 - x, H - 1 - y) < 8 ? 60 : 100; F.set([vig, vig + 20, vig - 20, 255], i); G.set([100, 120, 80, 255], i); }
  const gain = matchTone(F, G, W, H, m, s, { l: false, t: false, r: false, btm: false });
  assert.ok(gain[0] > 1.3 && gain[0] <= 1.6, `gain ${gain}`);
  const px = (x, y) => [...F.slice((y * W + x) * 4, (y * W + x) * 4 + 3)];
  assert.deepEqual(px(30, 20), [100, 120, 80], "the building's middle is untouched");
  assert.ok(Math.abs(px(0, 20)[0] - 100) <= 8 && Math.abs(px(30, 0)[1] - 120) <= 10, `the edge comes close to the ground: ${px(0, 20)} ${px(30, 0)}`);
  const F2 = new Uint8ClampedArray(W * H * 4).fill(90); assert.equal(matchTone(F2, G, W, H, m, s, { l: true, t: true, r: true, btm: true }), null, "no blended side, no change");
});
t("st-8 a flight two squares wide gets a taller close-up, still turned to run left to right and back exactly", () => {
  const near = (a, b, msg) => { assert.ok(Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9, `${msg}: ${a} against ${b}`); };
  for (const flight of [{ x: 3, y: 8, w: 3, h: 2, footFace: "e" }, { x: 11, y: 8, w: 3, h: 2, footFace: "w" }, { x: 7, y: 5, w: 2, h: 3, footFace: "s" }, { x: 2, y: 2, w: 2, h: 3, footFace: "n" }]) {
    const sh = sheetOf(flight), cu = closeUp(flight), s = 50; assert.equal(sh, SHEET2);
    for (const i of [0, 1]) {
      const T = toSheet(cu, s, i, sh), r = placeholder(i, sh);
      assert.equal(r.h, 2 * sh.sq);
      const corners = [[0, 0], [cu.box.w, 0], [0, cu.box.h], [cu.box.w, cu.box.h]].map(([u, v]) => apply(T, (cu.box.x + u) * s, (cu.box.y + v) * s));
      assert.deepEqual([Math.min(...corners.map(c => c[0])), Math.max(...corners.map(c => c[0]))].map(v => Math.round(v) + 0), [0, sh.w], `${flight.footFace} ${i}`);
      assert.deepEqual([Math.min(...corners.map(c => c[1])), Math.max(...corners.map(c => c[1]))].map(v => Math.round(v) + 0), [i * (sh.panelH + sh.gap), i * (sh.panelH + sh.gap) + sh.panelH], `${flight.footFace} ${i}`);
      /* the flight's own box lands exactly on the placeholder */
      const fc = [[0, 0], [flight.w, flight.h]].map(([u, v]) => apply(T, (flight.x + u) * s, (flight.y + v) * s));
      near([Math.min(fc[0][0], fc[1][0]), Math.min(fc[0][1], fc[1][1])], [r.x, r.y], `${flight.footFace} ${i} placeholder`);
    }
  }
  assert.equal(sheetOf({ w: 3, h: 1 }), SHEET); assert.equal(SHEET2.panelH * 2 + SHEET2.gap, SHEET2.h); assert.equal(SHEET2.panelH, 4 * SHEET2.sq);
  assert.ok(Math.abs(SHEET2.w / SHEET2.h - 9 / 16) < 0.002);
});
t("cr-2 tended: lights always burning; abandoned: dark; defiled: cold green-blue light, bones and a ritual circle", () => {
  const at = (cond) => placeFromBrief({ kind: "crypt", size: "medium", means: "comfortable", condition: cond, entrance: "none", seed: 1 }).floors[0];
  const t1 = at("tended"), a = at("abandoned"), d = at("defiled"), at2 = { hour: 12, dark: 0, warmth: 0.5 };
  assert.ok(t1.lights.length > 0 && t1.lights.every(l => l.always));
  assert.ok(t1.lights.every(l => lightNow(t1, l, at2).on), "a tended crypt's lights burn at noon too");
  assert.equal(a.lights.length, 0); assert.ok(!a.pieces.some(q => q.kind === "candle"));
  assert.ok(d.lights.length > 0 && d.lights.every(l => l.color === COLD_LIGHT));
  assert.ok(d.pieces.some(q => q.kind === "bones") && d.pieces.some(q => q.kind === "circle"));
  assert.ok(!t1.pieces.some(q => q.kind === "bones"));
});
t("cr-3 the crypt's paint prompt says carved rock with no outside and no windows; a crypt's conditions are only offered for a crypt", () => {
  const p = placeFromBrief({ kind: "crypt", size: "small", means: "humble", condition: "defiled", entrance: "none", seed: 1 }), pr = paintPrompt(p, p.floors[0]);
  assert.match(pr, /Outside the walls: solid, dark rock/); assert.doesNotMatch(pr, /garden|yard|daylight through|Windows \(/i);
  for (const [k, v] of Object.entries(BCONDS)) if (v.for === "crypt") assert.equal(normalBrief({ kind: "house", condition: k }).condition !== k, true, `${k} is not a house's`);
  assert.equal(normalBrief({ kind: "crypt", condition: "kept" }).condition, "tended");
  /* review MG-22: every crypt's paint prompt fits the bridge's 8,000 characters, as framed for painting, with its light and style lines */
  for (const size of ["small", "medium", "large"]) for (const means of ["humble", "comfortable", "grand"]) for (const condition of ["tended", "abandoned", "defiled"]) for (const entrance of ["house", "none"]) for (let seed = 1; seed <= 3; seed++) {
    const b = placeFromBrief({ kind: "crypt", size, means, condition, entrance, seed }), c = b.floors.find(f => f.outside === "rock"), Rc = frameOf(b, c), v = Rc ? framed(b, forPainter(c), Rc) : { place: b, floor: forPainter(c) };
    const t = paintPrompt(v.place, v.floor); assert.ok(t.length <= PROMPT_MAX, `${size} ${means} ${condition} ${entrance} ${seed}: ${t.length}`); assert.match(t, /\nStyle: rich painted textures/);
  }
  assert.equal(normalBrief({ kind: "house", condition: "fallen", upper: 2 }).upper, 0, "a ruin has no upper floors");
});
t("ck-12 the count: a piece painted on the square at a flight's foot or head is major, and the repaint is told to keep it clear", () => {
  const sp = placeFromBrief({ kind: "smithy", size: "medium", means: "comfortable", condition: "kept", seed: 1, upper: 1 }), fl = sp.floors.find(f => f.id === "ground");
  const st = sp.stairs.find(x => x.lower === "ground"); assert.ok(st && st.footFace, JSON.stringify(sp.stairs));
  const pad = padTo(sp), zones = countZones(sp, fl, pad);
  const box = q => [q.y, q.x, q.y + q.h, q.x + q.w].map((v, i) => Math.round(1000 * ((i % 2 ? pad.ox : pad.oy) + v) / (i % 2 ? pad.cols : pad.rows)));
  const fair = zones.map(z => ({ zone: z.n, pieces: z.pieces.map(q => ({ kind: q.kind, box_2d: box(q) })) }));
  const d = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[st.footFace];
  const foot = { x: (d[0] > 0 ? st.x + st.w : d[0] < 0 ? st.x - 1 : st.x) + 0.1, y: (d[1] > 0 ? st.y + st.h : d[1] < 0 ? st.y - 1 : st.y) + 0.1, w: 0.8, h: 0.8 };
  const zn = zones.find(z => z.room && foot.x >= z.room.x && foot.x < z.room.x + z.room.w && foot.y >= z.room.y && foot.y < z.room.y + z.room.h);
  assert.ok(zn, "the foot square is in a room");
  const j = judgeCount(sp, fl, JSON.stringify({ zones: fair.map(z => z.zone !== zn.n ? z : { ...z, pieces: [...z.pieces, { kind: "barrel", box_2d: box(foot) }] }), walls: [] }), pad);
  const hit = j.added.find(a => a.blocks); assert.ok(hit && hit.major, JSON.stringify(j.added));
  assert.ok(lookSpots(sp, fl, j, pad).some(x => /end of the stairs, which must be left clear/.test(x.words)));
  /* the same barrel two squares into the room is a small kind's extra: minor */
  const away = { ...foot, x: foot.x - (d[1] ? 3 : 0), y: foot.y + (d[0] ? 3 : 0) };
  const j2 = judgeCount(sp, fl, JSON.stringify({ zones: fair.map(z => z.zone !== zn.n ? z : { ...z, pieces: [...z.pieces, { kind: "barrel", box_2d: box(away) }] }), walls: [] }), pad);
  assert.ok(!j2.added.some(a => a.blocks), JSON.stringify(j2.added));
});

t("pl-12 the paint prompt says a thing hung on a wall hangs flat against it (Fable review 15: clothes painted lying on the floor)", () => {
  const hp = placeFromBrief({ kind: "house", size: "medium", means: "comfortable", condition: "kept", seed: 1, upper: 2, cellar: true });
  const t = hp.floors.map(f => paintPrompt(hp, f)).join("\n");
  assert.match(t, /pegs with [^,.;]+, hung flat against the wall at about/);
  for (const f of hp.floors) for (const line of roomInventory(f, padTo(hp)).map(r => r.line)) assert.ok(!/hung flat against the wall, hung flat/.test(line), line);
});

t("pl-13 an open archway is said to be an open gap seen from above, with nothing drawn across it (Fable review 15 and test build 4: a stone band painted across the landing's arch)", () => {
  const p = placeFromBrief({ kind: "temple", size: "medium", means: "comfortable", condition: "kept", seed: 1 });   /* (no home has a passage and its archway since 0.18.0) */
  assert.match(paintPrompt(p, p.floors[0]), /chancel arch[^.;]*the floor runs straight through it, with no stone, sill or beam drawn across it/);
});

t("fu-5 clothes pegs hang on a bare stretch of wall, and the drying loft's spinning wheel keeps away from its door (Fable review 17)", () => {
  const hits = (a, b) => a.x < b.x + b.w - 1e-6 && b.x < a.x + a.w - 1e-6 && a.y < b.y + b.h - 1e-6 && b.y < a.y + a.h - 1e-6;
  for (const seed of [1, 2, 3]) {
    const hp = placeFromBrief({ kind: "house", size: "medium", means: "comfortable", condition: "kept", seed, upper: 2, cellar: true });
    for (const f of hp.floors) for (const q of f.pieces.filter(q => q.label && /\bpegs\b/.test(q.label) && q.w + q.h > 1)) {
      const near = f.pieces.filter(z => z !== q && !z.on && !z.stair && !/-fill-\d+$/.test(z.id) && !/^yard-/.test(z.id) && !/\b(rug|mat|pegs|sconce|lantern|candle)\b/.test(z.label ?? "") && hits(z, { x: q.x - 0.4, y: q.y - 0.4, w: q.w + 0.8, h: q.h + 0.8 }));
      assert.deepEqual(near.map(z => z.label), [], `seed ${seed} ${f.id}: ${q.label}`);
    }
  }
  const top = placeFromBrief({ kind: "house", size: "medium", means: "comfortable", condition: "kept", seed: 1, upper: 2, cellar: true }).floors.find(f => f.id === "top");
  const w = top.pieces.find(q => q.id === "dl-wheel"), r = top.rooms.find(r => r.kit === "dryloft"); assert.ok(w && r);
  for (const o of top.openings.filter(o => o.kind === "door")) { const x = (o.a[0] + o.b[0]) / 2, y = (o.a[1] + o.b[1]) / 2;
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) assert.ok(!hits(w, { x: x - 1, y: y - 1, w: 2, h: 2 }), JSON.stringify([w, o])); }
});

t("fu-4 a second cellar holds what its name says: the wine cellar wine, a smithy's coal cellar coal (Fable review 15)", () => {
  for (const [kind, means, word, want] of [["house", "comfortable", "the wine cellar", /wine|bottles/], ["house", "grand", "the wine cellar", /wine|bottles/], ["smithy", "comfortable", "the coal cellar", /coal|charcoal/]]) {
    const cp = placeFromBrief({ kind, size: "large", means, condition: "kept", seed: 1, upper: 1, cellar: true }), c = cp.floors.find(f => f.id === "cellar");
    const r = c.rooms.find(q => q.label === word); if (!r) continue;
    const here = c.pieces.filter(q => q.x + q.w / 2 >= r.x && q.x + q.w / 2 < r.x + r.w && q.y + q.h / 2 >= r.y && q.y + q.h / 2 < r.y + r.h && !q.stair);
    assert.ok(here.length && here.every(q => want.test(q.label) || q.kind === "candle" || q.kind === "lantern"), `${kind} ${means}: ${here.map(q => q.label)}`);
  }
});

t("ck-10 the count: the prompt gives each room's outline and kinds, the answer is matched piece to piece", () => {
  const pad = padTo(place), zones = countZones(place, floor, pad), p = countPrompt(place, floor, pad);
  assert.equal(zones.length, floor.rooms.length + 1, "every room and outside");
  for (const z of zones.filter(z => z.box)) assert.ok(p.includes(`Zone ${z.n}, ${z.label}, inside the outline box_2d [`), z.id);
  assert.match(p, /box_2d/); assert.match(p, /Answer with JSON only/); assert.ok(p.length < 12000, String(p.length));
  const box = q => [q.y, q.x, q.y + q.h, q.x + q.w].map((v, i) => Math.round(1000 * ((i % 2 ? pad.ox : pad.oy) + v) / (i % 2 ? pad.cols : pad.rows)));
  const fair = zones.map(z => ({ zone: z.n, pieces: z.pieces.map(q => ({ kind: q.kind, box_2d: box(q) })) }));
  const ok = judgeCount(place, floor, JSON.stringify({ zones: fair, walls: [] }), pad);
  assert.equal(ok.major, 0, JSON.stringify(ok.added.concat(ok.missing))); assert.equal(ok.zones, zones.length);
  assert.equal(judgeLook(place, floor, JSON.stringify({ zones: fair, walls: [] }), pad).counted, true, "judgeLook reads a count's answer as a count");
  /* boxes a square off still pass (flash's boxes stray) */
  const shift = q => { const b = box(q); return [b[0] + Math.round(1000 / pad.rows), b[1] + Math.round(1000 / pad.cols), b[2] + Math.round(1000 / pad.rows), b[3] + Math.round(1000 / pad.cols)]; };
  assert.equal(judgeCount(place, floor, JSON.stringify({ zones: zones.map(z => ({ zone: z.n, pieces: z.pieces.map(q => ({ kind: q.kind, box_2d: shift(q) })) })) }), pad).major, 0);
  /* a second of a big kind far from its own, a piece missing, a small kind's second is minor */
  const room = zones.find(z => z.pieces.some(q => !COUNT.small.includes(q.kind)) && z.pieces.length > 1), big = room.pieces.find(q => !COUNT.small.includes(q.kind));
  const far = { ...big, x: room.room.x + room.room.w - big.w - (big.x > room.room.x + room.room.w / 2 ? room.room.w - big.w : 0), y: room.room.y + room.room.h / 2 - big.h / 2 };
  const two = fair.map(z => z.zone !== room.n ? z : { ...z, pieces: [...z.pieces, { kind: big.kind, box_2d: box(far) }] });
  const j2 = judgeCount(place, floor, JSON.stringify({ zones: two }), pad);
  assert.ok(j2.added.some(a => a.second && a.piece === (big.id ?? big.label) && a.major), JSON.stringify(j2.added));
  const gone = fair.map(z => z.zone !== room.n ? z : { ...z, pieces: z.pieces.filter(q => q.box_2d.join() !== box(big).join()) });
  const j3 = judgeCount(place, floor, JSON.stringify({ zones: gone }), pad);
  assert.ok(j3.missing.some(m => m.piece === (big.id ?? big.label) && m.major && !m.moved), JSON.stringify(j3.missing));
  /* a wall the plan lacks counts; one drawn over a listed piece (a stair flight called a partition) doesn't */
  const r = room.room, open = { y: r.y + r.h / 2 - 0.1, x: r.x + 0.5, h: 0.2, w: 1 }, onPiece = { ...big };
  const free = (q => !floor.pieces.some(p => !p.on && Math.max(0, Math.min(q.x + q.w, p.x + p.w) - Math.max(q.x, p.x)) * Math.max(0, Math.min(q.y + q.h, p.y + p.h) - Math.max(q.y, p.y)) > 0));
  const j4 = judgeCount(place, floor, JSON.stringify({ zones: fair, walls: [{ what: "a plank partition", box_2d: box(onPiece) }, ...(free(open) ? [{ what: "a screen", box_2d: box(open) }] : [])] }), pad);
  assert.ok(!j4.added.some(a => a.wall && a.what === "a plank partition"), "a wall over a listed piece is that piece");
  if (free(open)) assert.ok(j4.added.some(a => a.wall && a.major), JSON.stringify(j4.added));
});
t("ck-10 the count: a wall piece pulled out into the room is moved, a row seen as one box is all of it, a broken answer is mended", () => {
  const pad = padTo(place), zones = countZones(place, floor, pad);
  const box = q => [q.y, q.x, q.y + q.h, q.x + q.w].map((v, i) => Math.round(1000 * ((i % 2 ? pad.ox : pad.oy) + v) / (i % 2 ? pad.cols : pad.rows)));
  const edge = (b, r) => Math.min(b.x - r.x, b.y - r.y, r.x + r.w - (b.x + b.w), r.y + r.h - (b.y + b.h));
  const z = zones.find(z => z.room && z.room.w >= 6 && z.room.h >= 6 && z.pieces.some(q => edge(q, z.room) <= COUNT.wallOn && !COUNT.small.includes(q.kind)));
  const w = z.pieces.find(q => edge(q, z.room) <= COUNT.wallOn && !COUNT.small.includes(q.kind));
  /* two squares off its wall, toward the room's middle: near enough not to be "moved" by distance */
  const cx = z.room.x + z.room.w / 2, cy = z.room.y + z.room.h / 2, dx = Math.sign(cx - (w.x + w.w / 2)), dy = Math.sign(cy - (w.y + w.h / 2));
  const side = Math.min(w.x - z.room.x, z.room.x + z.room.w - w.x - w.w) <= Math.min(w.y - z.room.y, z.room.y + z.room.h - w.y - w.h);
  const out = { ...w, x: w.x + (side ? 2 * dx : 0), y: w.y + (side ? 0 : 2 * dy) };
  const fair = zones.map(q => ({ zone: q.n, pieces: q.pieces.map(p => ({ kind: p.kind, box_2d: box(p === w ? out : p) })) }));
  const j = judgeCount(place, floor, JSON.stringify({ zones: fair }), pad);
  if (edge(out, z.room) > COUNT.wallOff) {
    const a = j.added.find(a => a.moved && a.piece === (w.id ?? w.label)); assert.ok(a?.stray && a.major, JSON.stringify(j.added));
    const sp = lookSpots(place, floor, j, pad).find(s => s.piece === (w.id ?? w.label)); assert.match(sp.words, /pulled out into the room/); assert.match(sp.words, /against the wall/);
  }
  /* two like pieces seen in one box are both there */
  const pair = zones.flatMap(q => q.pieces.map(p => [q, p])).find(([q, p]) => q.pieces.filter(o => o.kind === p.kind).length >= 2);
  if (pair) { const [q, p] = pair, like = q.pieces.filter(o => o.kind === p.kind), x0 = Math.min(...like.map(o => o.x)), y0 = Math.min(...like.map(o => o.y));
    const one = { x: x0, y: y0, w: Math.max(...like.map(o => o.x + o.w)) - x0, h: Math.max(...like.map(o => o.y + o.h)) - y0 };
    const rows = zones.map(r => ({ zone: r.n, pieces: r === q ? [...r.pieces.filter(o => o.kind !== p.kind).map(o => ({ kind: o.kind, box_2d: box(o) })), { kind: p.kind, box_2d: box(one) }] : r.pieces.map(o => ({ kind: o.kind, box_2d: box(o) })) }));
    assert.ok(!judgeCount(place, floor, JSON.stringify({ zones: rows }), pad).missing.some(m => m.piece && like.some(o => (o.id ?? o.label) === m.piece)), "a row in one box"); }
  /* flash dropped the closing bracket of a box: the answer is still read */
  const broken = '{"zones": [{"zone": "1", "pieces": [{"kind": "bed", "box_2d": [100, 100, 200, 200}]}], "walls": []}';
  const m = countJson(broken); assert.ok(m && m.zones[0].pieces[0].box_2d.length === 4, JSON.stringify(m));
  assert.match(judgeCount(place, floor, "I see a bed.", pad).error, /wasn't JSON/);
  /* review of 0.8.3: keys in either order are read; a zone left out makes the count no count; a piece called by another word is seen;
     an answer in percent is off the scale; the model's own wall boxed a little off is no new wall */
  const flip = '{"zones": [{"zone": "1", "pieces": [{"box_2d": [100, 100, 200, 200], "kind": "bed"}, {"kind": "stool", "box_2d": [300, 300, 350, 350}]}], "walls": [{"box_2d": [1, 2, 3, 4], "what": "x"}]}';
  /* 0.8.3 live: walls inside each zone, a piece's opening dropped, "box" for "box_2d": every zone still read */
  const live = '{"zones": [{"zone": "1", "pieces": [], "walls": []}, {"zone": "2", "pieces": [{"kind": "chest", "box_2d": [1, 2, 3, 4]}, "nightstand", "box_2d": [5, 6, 7, 8]}], "walls": []}, {"zone": "3", "pieces": [{"kind": "bed", "box": [9, 9, 20, 20]}], "walls": []}]}';
  assert.deepEqual(countJson(live).zones.map(q => `${q.zone}:${q.pieces.map(p => p.kind).join("+")}`), ["1:", "2:chest+nightstand", "3:bed"]);
  const mf = countJson(flip); assert.deepEqual(mf.zones[0].pieces.map(q => q.kind), ["bed", "stool"]); assert.equal(mf.walls[0].what, "x");
  const all = zones.map(q => ({ zone: q.n, pieces: q.pieces.map(p => ({ kind: p.kind, box_2d: box(p) })) }));
  const part = judgeCount(place, floor, JSON.stringify({ zones: all.slice(1) }), pad); assert.match(part.error, /left out 1 of/); assert.equal(part.major, 0);
  const big = zones.flatMap(q => q.pieces.map(p => [q, p])).find(([q, p]) => !COUNT.small.includes(p.kind) && q.pieces.filter(o => o.kind === p.kind).length === 1);
  const other = all.map(q => q.zone !== big[0].n ? q : { ...q, pieces: q.pieces.map(t => t.box_2d.join() === box(big[1]).join() ? { kind: "other: a cupboard", box_2d: t.box_2d } : t) });
  const jo = judgeCount(place, floor, JSON.stringify({ zones: other }), pad); assert.equal(jo.major, 0, JSON.stringify([jo.added, jo.missing]));
  assert.match(judgeCount(place, floor, JSON.stringify({ zones: all.map(q => ({ ...q, pieces: q.pieces.map(t => ({ ...t, box_2d: t.box_2d.map(v => Math.round(v / 10)) })) })) }), pad).error, /off the scale/);
  const wl = floor.walls.find(w => Math.abs(w.a[1] - w.b[1]) < 0.01 && Math.abs(w.a[0] - w.b[0]) >= 3), wb = { x: Math.min(w0(wl), w1(wl)), y: wl.a[1] - 0.6, w: 3, h: 0.4 };
  function w0(w) { return Math.min(w.a[0], w.b[0]); } function w1(w) { return Math.min(w.a[0], w.b[0]); }
  assert.ok(!judgeCount(place, floor, JSON.stringify({ zones: all, walls: [{ what: "a wall", box_2d: box(wb) }] }), pad).added.some(a => a.wall), "the model's own wall, a little off");
  /* a wall's spot words ask for the floor back */
  const ws = lookSpots(place, floor, { added: [{ what: "a plank partition", zone: z.id, pct: { x: 50, y: 50 }, area: 1, major: true, wall: true }] }, pad);
  assert.match(ws[0].words, /wall or partition the plan doesn't have/);
});
t("ck-9 below ground: a passage painted into the rock is flagged in rock words; the rough cut edge by the walls is not; the stairway ends at its walls", () => {
  const p = placeFromBrief({ kind: "crypt", size: "small", means: "grand", condition: "defiled", entrance: "house", seed: 1 }), f = p.floors.find(x => x.id === "crypt");
  const sw = f.rooms.find(r => r.purpose === "stairway"); assert.ok(sw, "a stairway room");
  const W2 = p.cols * SAMPLE, H2 = p.rows * SAMPLE, inRoom = (x, y) => f.rooms.some(r => x >= r.x - 0.3 && x < r.x + r.w + 0.3 && y >= r.y - 0.3 && y < r.y + r.h + 0.3);
  const near = (x, y, m) => f.rooms.some(r => x >= r.x - m && x < r.x + r.w + m && y >= r.y - m && y < r.y + r.h + m);
  const pic = extra => { const data = new Uint8ClampedArray(W2 * H2 * 4); for (let j = 0; j < H2; j++) for (let i = 0; i < W2; i++) { const x = i / SAMPLE, y = j / SAMPLE, n = ((i * 7 + j * 13) % 5) - 2;
    const c = extra(x, y) ?? (inRoom(x, y) ? [120 + n * 3, 125 + n * 3, 118 + n * 3] : near(x, y, 1.6) ? [70 + n * 6, 55 + n * 6, 40 + n * 6] : [16 + n, 15 + n, 14 + n]);
    const k = (j * W2 + i) * 4; data[k] = c[0]; data[k + 1] = c[1]; data[k + 2] = c[2]; data[k + 3] = 255; } return { data, width: W2, height: H2 }; };
  const clean = judgePixels(p, f, pic(() => null)); assert.equal(clean.flagged.filter(q => q.zone === "outside").length, 0, "the cut edge and plain rock pass");
  const stretched = judgePixels(p, f, pic((x, y) => x >= sw.x - 6 && x < sw.x && y >= sw.y && y < sw.y + sw.h ? [110, 112, 108] : null));
  const out = stretched.flagged.filter(q => q.zone === "outside"); assert.ok(out.length >= 4, `the painted passage is flagged (${out.length})`); assert.equal(needsRepaint(stretched), true);
  assert.match(bareWords(p, f, out)[0], /solid rock outside the walls/); assert.doesNotMatch(bareWords(p, f, out).join(" "), /grass/);
  const pr = paintPrompt(p, forPainter(f)); assert.match(pr, /the stairway[^:]*: bare floor \(the steps down from above are added later[^]*no steps or passage run on past them/);
  assert.match(lookPrompt(p, f), /Outside the walls: solid rock, with nothing in it/); assert.doesNotMatch(lookPrompt(p, f), /Outside on the grass/);
});
t("cr-4 describe-it names crypts, ruins and the way in, and reads an entrance only for a crypt", () => {
  const sys = describeSystem();
  for (const w of ["\"crypt\"", "\"crumbling\"", "\"fallen\"", "\"tended\"", "\"defiled\"", "\"house\"", "\"none\"", "entrance"]) assert.ok(sys.includes(w), w);
  const c = readAnswer({ kind: "crypt", size: "small", means: "grand", condition: "defiled", entrance: "none", upper: 0, cellar: false });
  assert.equal(c.values.entrance, "none"); assert.equal(c.values.condition, "defiled");
  assert.ok(readAnswer({ kind: "crypt", size: "small", upper: 0, cellar: false }).unread.includes("entrance"));
  assert.equal(readAnswer({ kind: "house", entrance: "none", upper: 0, cellar: false }).values.entrance, undefined);
});
t("ru-7 (MG-24) a ruin's standing wall below 5 ft stops movement, is seen over and gives standard cover; a taller one blocks sight; a whole building has no low wall", () => {
  let low = 0, high = 0;
  for (const kind of ["house", "smithy", "shop"]) for (const condition of ["crumbling", "fallen"]) for (const seed of [1, 2, 3]) {
    const g = placeFromBrief({ kind, size: "medium", means: "humble", condition, seed }).floors[0];
    const ws = foundryWalls(g, { px: 100, ox: 0, oy: 0, S, scope: "mod", gen: "ground" }), segs = segments(g).filter(x => x.type !== "gap");
    assert.equal(ws.length, segs.length);
    segs.forEach((sg, i) => { if (sg.type !== "wall") return; const w = ws[i], h = wallHeight(g, sg);
      assert.ok(h <= WALL_H[sg.kind] && h >= WALL_H[sg.kind] * 0.5 - 1e-9);
      if (h < LOW_WALL_FT) { low++; assert.equal(w.flags.mod.part, "low"); assert.ok(w.move === 20 && w.sight === 0 && w.light === 0 && w.sound === 0); assert.equal(w.flags["pf2e-visioner"].coverOverride, "standard"); assert.equal(w.flags["pf2e-visioner"].provideCover, true); }
      else { high++; assert.equal(w.flags.mod.part, "wall"); assert.equal(w.sight, 20); } });
  }
  assert.ok(low > 0 && high > 0, `low ${low}, high ${high}`);
  const k = placeFromBrief({ kind: "house", size: "medium", means: "humble", condition: "kept", seed: 1 }).floors[0];
  assert.ok(foundryWalls(k, { px: 100, ox: 0, oy: 0, S, scope: "mod", gen: "ground" }).every(w => w.flags.mod.part !== "low"));
});
/* ---------- 0.8.0: sites (site.mjs) ---------- */
const farms = [];
for (const size of ["small", "medium", "large"]) for (const means of ["humble", "comfortable", "grand"]) for (const condition of ["kept", "abandoned", "crumbling", "fallen"]) for (const seed of [1, 2, 3])
  farms.push({ b: { kind: "farm", size, means, condition, seed, upper: seed === 2 ? 1 : 0, cellar: seed === 3 }, p: placeFromBrief({ kind: "farm", size, means, condition, seed, upper: seed === 2 ? 1 : 0, cellar: seed === 3 }) });
t("si-1 every farm (size, means, condition, layouts 1 to 3, with and without floors) has its buildings, apart, sound, reachable, and everything named for its building", () => {
  for (const { b, p } of farms) {
    const tag = `${b.size} ${b.means} ${b.condition} ${b.seed}`, bad = [...furnishProblems(p), ...briefProblems(p)];
    assert.deepEqual(bad, [], `${tag}: ${bad.join(" | ")}`);
    assert.equal(p.buildings.length, sitePartsOf(p.brief).length, tag);
    noWindowBehind(p, tag);
    for (const x of p.buildings) for (const y of p.buildings) if (x !== y) {
      const gx = Math.max(x.box.x - (y.box.x + y.box.w), y.box.x - (x.box.x + x.box.w)), gy = Math.max(x.box.y - (y.box.y + y.box.h), y.box.y - (x.box.y + x.box.h));
      assert.ok(Math.max(gx, gy) >= GAP, `${tag}: ${x.id} and ${y.id} only ${Math.max(gx, gy)} apart`);
    }
    for (const f of p.floors) {
      for (const k of ["rooms", "walls", "openings", "lights"]) assert.ok(f[k].every(e => p.buildings.some(x => x.id === e.bld)), `${tag} ${f.id} ${k} without a building`);
      const ids = f.pieces.map(q => q.id).filter(Boolean); assert.equal(new Set(ids).size, ids.length, `${tag} ${f.id}: two pieces share an id`);
    }
    /* a ruin has no loft (its upper floors fell in) */
    if (BCONDS[b.condition].ruin) assert.ok(p.floors.every(f => (f.elev ?? 0) <= 0), tag);
    /* the paths: one square wide runs inside the map, none on a building */
    for (const r of p.yard.paths) assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= p.cols && r.y + r.h <= p.rows && !p.buildings.flatMap(standsOn).some(q => r.x < q.x + q.w && q.x < r.x + r.w && r.y < q.y + q.h && q.y < r.y + r.h), `${tag}: a path on a building`);
    assert.ok(p.yard.paths.some(r => r.y + r.h === p.rows), `${tag}: no path to the approach`);
  }
});
t("si-2 a farm is what it grows: the table's buildings for each of the four, round a trodden yard; the house looks to the lane and its back door to the yard; names list the buildings", () => {
  const sets = new Set();
  for (const grows of ["mixed", "grain", "stock", "hay"]) for (const size of ["small", "medium", "large"]) for (const means of ["humble", "grand"]) { const p = placeFromBrief({ kind: "farm", grows, size, means, condition: "kept", seed: 1 }), g = p.floors[0], tag = `${grows} ${size} ${means}`, Y = p.farm.yard, box = id => p.buildings.find(x => x.id === id)?.box;
    assert.deepEqual(farmSet(p), [], tag); sets.add(`${size}|${p.buildings.map(x => x.is ?? x.id).sort()}`); assert.deepEqual(pathsLead(p), [], tag);
    assert.ok((p.yard.patches ?? []).some(q => q.worn && q.w === Y.w && q.h === Y.h), `${tag}: a trodden yard`); for (const k of ["well", "trough", "muck"]) assert.ok(g.pieces.some(q => q.id === `yard-${k}`), `${tag}: ${k}`);
    const h = box("house"), front = g.openings.find(o => o.bld === "house" && o.front); assert.ok(front.a[1] === h.y + h.h && Y.y + Y.h <= h.y + 1, `${tag}: the house between its yard and the lane`);
    /* every building but the house gives on the yard or stands by it, and no two are the farm's whole width apart */
    for (const x of p.buildings) if (x.id !== "house" && !/^cartshed/.test(x.id)) /* (the cart shed stands on the lane, open to it) */ { const d = Math.max(0, x.box.x - Y.x - Y.w, Y.x - x.box.x - x.box.w, x.box.y - Y.y - Y.h, Y.y - x.box.y - x.box.h); assert.ok(d <= 10, `${tag}: ${x.id} stands ${d} from the yard`); }
    assert.ok(!/undefined|null/.test(p.name + p.kind), p.name); }
  assert.ok(sets.size >= 11, `${sets.size} sets of buildings`);
  assert.equal(normalBrief({ kind: "farm" }).grows, "mixed"); assert.equal(normalBrief({ kind: "farm", grows: "gold" }).grows, "mixed");
});
t("fa-1 a threshing barn has its cart doors facing each other across a boarded floor, a clear way through, sheaves in its bays and no stalls; a cow house and a stable have real stalls in rows; a hay barn is open to the yard and a cart shed to the lane", () => {
  for (const size of ["medium", "large"]) for (const seed of [1, 2, 3]) { const p = placeFromBrief({ kind: "farm", grows: "mixed", size, means: "comfortable", condition: "kept", seed }), g = p.floors[0], tag = `${size} ${seed}`, of = id => { const b = p.buildings.find(x => x.id === id)?.box; return b && { b, pieces: g.pieces.filter(q => q.bld === id), gaps: g.openings.filter(o => o.bld === id && o.kind === "gap"), doors: g.openings.filter(o => o.bld === id && o.kind === "door") }; };
    const barn = of("barn"), pairs = [...new Set(barn.doors.filter(o => o.pair).map(o => o.pair))].map(id => barn.doors.filter(o => o.pair === id)); assert.equal(pairs.length, 2, tag);
    assert.deepEqual(...pairs.map(q => q.map(o => Math.min(o.a[0], o.b[0])).sort((a, b) => a - b)), `${tag}: the doors face each other`); assert.ok(!barn.pieces.some(q => q.kind === "stall" && q.x < barn.b.x + barn.b.w - 6), `${tag}: no stalls in the bays`);
    const x0 = Math.min(...pairs[0].map(o => Math.min(o.a[0], o.b[0]))); for (const q of barn.pieces) if (q.kind !== "boards" && !q.post && !kindOf(q).flat && !kindOf(q).hung && !q.on) assert.ok(q.x >= x0 + 2 - 0.01 || q.x + q.w <= x0 + 0.01, `${tag}: ${q.label} on the threshing floor`);
    for (const q of g.pieces.filter(q => q.kind === "stall")) assert.deepEqual([q.w, q.h].sort(), [1.25, 1.85], `${tag}: ${q.id}`);
    const hay = of("haybarn"), carts = of("cartshed"); if (hay) assert.ok(hay.gaps.length >= hay.b.w, tag); if (carts) assert.equal(carts.gaps.filter(o => o.a[1] === carts.b.y + carts.b.h).length, carts.b.w, tag); }
  for (const b of [{ kind: "inn", size: "medium" }, { kind: "manor", size: "large" }]) for (const means of ["humble", "comfortable", "grand"]) { const p = placeFromBrief({ ...b, means, seed: 1 }), g = p.floors.find(f => f.id === "ground"), st = g.pieces.filter(q => q.kind === "stall"), r = g.rooms.find(q => ["innstable", "coachhouse"].includes(q.kit)); assert.ok(r && Math.min(r.w, r.h) <= 6, JSON.stringify(b)); assert.ok(st.length >= 4 && new Set(st.map(q => q.x)).size === 1, `${JSON.stringify(b)} ${means}: one row`); }
});
t("fa-2 every picture a farm is painted from has words the bridge takes, and calls its yard the farmyard; its open sides are said once, with their posts", () => {
  for (const grows of ["mixed", "stock", "hay", "grain"]) for (const size of ["small", "large"]) for (const means of ["humble", "grand"]) { const p = placeFromBrief({ kind: "farm", grows, size, means, condition: "kept", seed: 1 }); for (const f of p.floors) for (const R of framesOf(p, f)) { if (R.roof) continue; const v = framed(p, forPainter(f), R), t = paintPrompt(v.place, v.floor), tag = `${grows} ${size} ${means} ${f.id} ${R.bld}`;
    assert.ok(t.length <= PROMPT_MAX, `${tag}: ${t.length}`); assert.doesNotMatch(t, /inn's yard|undefined/, tag); if (/^(haybarn|cartshed)/.test(R.bld)) assert.match(t, /The (big |small )?(open-sided )?(hay barn|cart shed) has no wall on its open sides?: its floor meets the yard, with only \w+ square timber posts/, tag); } }
});
t("fa-6 a farm shows what it does (the Opus review of 0.21.0): who ploughs has an ox or a horse to pull, cattle and sheep have a sheepfold, a hay barn's bays hold hay with a way in for the wagon and hay on its floor; a farm left for years holds nothing golden", () => {
  const lab = p => p.label ?? "", farm = b => placeFromBrief({ kind: "farm", means: "comfortable", seed: 1, ...b });
  for (const size of ["small", "medium", "large"]) for (const means of ["humble", "comfortable", "grand"]) {
    for (const grows of ["mixed", "grain"]) { const all = farm({ size, means, grows }).floors.flatMap(f => f.pieces); assert.ok(all.some(p => p.kind === "stall" && /\b(?:ox|horse)/.test(lab(p))), `${grows} ${size} ${means}: nothing to pull its plough`); }
    assert.ok(farm({ size, means, grows: "stock" }).floors[0].pieces.some(p => /sheepfold/.test(lab(p))), `${size} ${means}: no sheepfold`);
    const hay = farm({ size, means, grows: "hay" }), f = hay.floors[0], barns = f.rooms.filter(r => r.purpose === "haybarn"); assert.ok(barns.length, "a hay farm has no hay barn");
    for (const r of barns) { const own = f.pieces.filter(p => p.x >= r.x && p.y >= r.y && p.x < r.x + r.w && p.y < r.y + r.h), full = own.filter(p => p.kind === "hay").reduce((n, p) => n + p.w * p.h, 0) / (r.w * r.h);
      assert.ok(full >= 0.35 && full <= 0.7, `${size} ${means}: ${Math.round(full * 100)}% of the hay barn is hay`); assert.ok(own.some(p => p.mess), `${size} ${means}: a swept hay barn`); } }
  for (const grows of ["mixed", "grain", "stock", "hay"]) { const p = farm({ size: "large", grows, condition: "abandoned" }), hay = p.floors.flatMap(f => f.pieces).filter(q => ["hay", "bales", "haystack"].includes(q.kind));
    assert.ok(hay.length && hay.every(q => /rotted/.test(lab(q)) && namedPiece(q)?.key === "oldhay"), `${grows}: fresh hay on a farm nobody works`); }
});
t("fa-7 a farm's parts fit each other (Fable review 113): a dairy and a churn only where there are cows; muck by the beasts and water within reach of them; the cart off the line of the great doors; nothing but ground before a hay barn's open side; nothing bright or dry in a farmhouse left for years", () => {
  const at = p => [p.x + p.w / 2, p.y + p.h / 2], far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  for (const grows of ["mixed", "grain", "stock", "hay"]) for (const size of ["small", "medium", "large"]) for (const means of ["humble", "comfortable", "grand"]) for (const seed of [1, 2]) { const b = { kind: "farm", grows, size, means, seed }, p = placeFromBrief(b), g = p.floors[0], tag = JSON.stringify(b), get = id => g.pieces.find(q => q.id === id), all = p.floors.flatMap(f => f.pieces);
    const cows = grows === "mixed" || grows === "stock" || (grows === "hay" && size !== "small"), dairy = g.rooms.some(r => r.purpose === "dairy" && r.kit !== "scullery");
    if (!cows) assert.ok(!dairy && !all.some(q => /churn|milk pan/.test(q.label ?? "")), `${tag}: a dairy and no cow`); else if (size !== "small") assert.ok(dairy, `${tag}: cows and no dairy`);
    const stalls = g.pieces.filter(q => q.kind === "stall"), near = q => Math.min(...stalls.map(s => far(at(q), at(s)))); assert.ok(near(get("yard-muck")) <= 13, `${tag}: muck ${near(get("yard-muck")).toFixed(1)} from the nearest stall`);
    assert.ok(far(at(get("yard-well")), at(get("yard-trough"))) <= 13, `${tag}: the trough far from the well`);
    /* (Fable's second look, 114) the kitchen's things by the kitchen's own back door, nothing before great doors, wood on every farm, a cattle shelter that knows which way it faces, hay at the mouth of a good share of the stalls */
    const kd = g.openings.find(o => /back door from the kitchen/.test(o.label ?? "")) ?? g.openings.find(o => /back door/.test(o.label ?? "")), gap = (q, d) => Math.hypot(Math.max(0, q.x - Math.max(d.a[0], d.b[0]), Math.min(d.a[0], d.b[0]) - q.x - q.w), Math.max(0, q.y - Math.max(d.a[1], d.b[1]), Math.min(d.a[1], d.b[1]) - q.y - q.h));
    assert.ok(kd, `${tag}: no back door`); for (const id of ["yard-well", "yard-veg"]) { assert.ok(get(id), `${tag}: no ${id}`); assert.ok(gap(get(id), kd) <= 8, `${tag}: ${id} ${gap(get(id), kd).toFixed(1)} from the kitchen door`); }
    assert.ok(g.pieces.some(q => q.kind === "woodpile"), `${tag}: no firewood`); const sh = get("yard-shelter"); if (sh) assert.ok(sh.face, `${tag}: a shelter with no front`);
    const Y = p.farm.yard; for (const o of g.openings.filter(o => o.pair && o.bld !== "house")) { const x = Math.min(o.a[0], o.b[0]); for (const q of g.pieces.filter(q => /^yard-/.test(q.id ?? "") && !/fence|gate|tree|shrub/.test(q.kind) && q.x >= Y.x && q.x + q.w <= Y.x + Y.w && q.y >= Y.y && q.y + q.h <= Y.y + Y.h)) assert.ok(q.x >= x + 2 || q.x + q.w <= x - 1, `${tag}: ${q.id} before ${o.label}`); }
    const cart = get("yard-cart"); if (cart) for (const o of g.openings.filter(o => o.pair && o.bld !== "house")) { const x = Math.min(o.a[0], o.b[0]); assert.ok(Math.abs(at(cart)[0] - x - 0.5) >= 1.1, `${tag}: a cart in the line of ${o.label}`); }
    for (const r of g.rooms.filter(r => r.purpose === "haybarn")) assert.ok(!g.pieces.some(q => /^yard-/.test(q.id ?? "") && q.x < r.x + r.w && q.x + q.w > r.x && q.y >= r.y + r.h - 0.1 && q.y < r.y + r.h + 2), `${tag}: something before the hay barn`);
    if (seed === 1) { const old = placeFromBrief({ ...b, condition: "abandoned" }).floors.flatMap(f => f.pieces); for (const q of old) { if (q.kind === "rug") assert.match(q.label, /faded|rotted|dust/, tag); assert.doesNotMatch(q.label ?? "", /set with pewter|^a box of firewood|(?<!mouldy )threshed (?:mouldy )?grain/, tag); if (["shelter", "coop"].includes(q.kind)) assert.equal(namedPiece(q)?.key, "wreckshed", tag); } } }
  /* an inn's muck heap lies inside its yard's fence (it lay outside, and a slip in the mending left it there) */
  for (const size of ["medium", "large"]) for (const means of ["humble", "grand"]) assert.ok(placeFromBrief({ kind: "inn", size, means, seed: 1 }).floors[0].pieces.some(q => q.id === "yard-hay"), `inn ${size} ${means}: no hay stacked in the yard (bug check 115: the way kept to the doors had left it no place)`);
  for (const size of ["small", "medium", "large"]) for (const seed of [1, 3, 5]) { const g = placeFromBrief({ kind: "inn", size, means: "comfortable", seed }).floors[0], m = g.pieces.find(q => q.id === "yard-muck"), F = g.pieces.filter(q => /^yard-fence/.test(q.id ?? "")); assert.ok(m, `inn ${size} ${seed}: no muck heap`);
    if (F.length) assert.ok(m.x >= Math.min(...F.map(q => q.x)) && m.x + m.w <= Math.max(...F.map(q => q.x + q.w)) && m.y >= Math.min(...F.map(q => q.y)), `inn ${size} ${seed}: muck outside the fence`); }
});
t("fa-3 no room of a lived-in farm is left empty: a stable's hayloft has its hay (found by the desk check of 0.21.0)", () => {
  for (const grows of ["mixed", "grain", "stock", "hay"]) for (const size of ["small", "medium", "large"]) for (const f of placeFromBrief({ kind: "farm", grows, size, means: "comfortable", condition: "kept", seed: 2 }).floors)
    for (const r of f.rooms) assert.ok(f.pieces.some(q => !q.stair && q.kind !== "stairwell" && q.x + q.w / 2 > r.x && q.x + q.w / 2 < r.x + r.w && q.y + q.h / 2 > r.y && q.y + q.h / 2 < r.y + r.h), `${grows} ${size} ${f.id}: ${r.label} is empty`);
});
t("yd-20 a lone country house has five squares of yard behind it where the map has room; a rich one stands behind a stone wall with gateposts, and one in a village or a town doesn't", () => {
  let deep = 0, all = 0;
  for (const size of ["small", "medium", "large"]) for (const means of ["humble", "comfortable", "grand"]) for (const seed of [1, 2]) { const p = placeFromBrief({ kind: "house", settlement: "alone", size, means, seed }), g = p.floors.find(f => f.id === "ground"), behind = Math.max(Math.min(...g.rooms.map(r => r.y)), Math.min(...g.rooms.map(r => r.x)), p.cols - Math.max(...g.rooms.map(r => r.x + r.w))), tag = `${size} ${means} ${seed}`; all++; if (behind >= BACK_YARD || p.rows >= 30) deep++; assert.ok(p.rows <= 30 && p.cols <= 30, tag);
    const wall = g.pieces.filter(q => q.kind === "yardwall"), posts = g.pieces.filter(q => q.kind === "gatepost"); if (means === "grand") { assert.ok(wall.length > 2 && posts.length === 2, `${tag}: ${wall.length} lengths, ${posts.length} posts`); } else assert.ok(!wall.length && !posts.length, tag);
    assert.ok(!placeFromBrief({ kind: "house", settlement: "village", size, means, seed }).floors[0].pieces.some(q => q.kind === "yardwall"), tag); }
  assert.ok(deep >= all * 0.8, `${deep} of ${all}`);
});
t("si-3 a site's floor has one frame a building, none overlapping; each framed view holds only its building, in its own words; the ground keeps what no frame holds", () => {
  for (const { b, p } of farms.filter(x => x.b.condition === "kept" || x.b.condition === "fallen")) for (const f of p.floors) {
    const Rs = framesOf(p, f), tag = `${b.size} ${b.means} ${b.condition} ${b.seed} ${f.id}`;
    /* a frame a building with rooms on the floor; on an upper floor also a roof's frame for each building with no floor that high (0.8.0, Rhea 4:06 PM) */
    assert.equal(Rs.length, new Set([...f.rooms.map(r => r.bld), ...(f.outside === "below" ? (f.roofs ?? []).map(r => r.bld) : [])]).size, tag);
    for (const R of Rs) for (const Q of Rs) if (R !== Q) assert.ok(R.x + R.w <= Q.x || Q.x + Q.w <= R.x || R.y + R.h <= Q.y || Q.y + Q.h <= R.y, `${tag}: frames ${R.bld} and ${Q.bld} overlap`);
    for (const R of Rs) {
      const v = framed(p, f, R); assert.ok(v.floor.rooms.every(r => r.bld === R.bld) && v.floor.walls.every(w => w.bld === R.bld), tag);
      assert.equal(v.place.kind, p.buildings.find(x => x.id === R.bld).kind); if (!R.roof) { assert.deepEqual(problems(v.place, v.floor), [], `${tag} ${R.bld}`); assert.ok(paintPrompt(v.place, v.floor).includes(v.place.kind), tag); }   /* a roof's frame is painted by its words alone */
      /* review 0.8.0 R-1: a framed ruin's walls are pictured as high as they are written in play */
      const H = new Map(segments(f).filter(x => x.type === "wall").map(x => [`${x.a}|${x.b}`, wallHeight(f, x)])), r3t = n => Math.round(n * 1000) / 1000;
      for (const x of segments(v.floor).filter(x => x.type === "wall")) { const k = `${[r3t(x.a[0] + R.x), r3t(x.a[1] + R.y)]}|${[r3t(x.b[0] + R.x), r3t(x.b[1] + R.y)]}`; if (H.has(k)) assert.equal(wallHeight(v.floor, x), H.get(k), `${tag} ${R.bld}: ${k}`); }
    }
    const y = yardOnly(f, Rs), inAny = q => Rs.some(R => q.x + q.w / 2 >= R.x && q.x + q.w / 2 < R.x + R.w && q.y + q.h / 2 >= R.y && q.y + q.h / 2 < R.y + R.h);
    assert.ok(!y.rooms.length && !y.walls.length && !y.pieces.some(inAny), tag);
    /* every yard piece is painted once: in the ground or in exactly one frame */
    /* review 0.8.0 R-3, R-4: the trough and every other piece outside the rooms count, and none reaches over a frame's edge where it could stay whole */
    for (const q of f.pieces.filter(q => isYard(f, q))) assert.equal(Rs.filter(R => framed(p, f, R).floor.pieces.some(z => z.id === q.id)).length + (y.pieces.includes(q) ? 1 : 0), 1, `${tag}: ${q.id}`);
    if (f.id === "upper") { const rf = Rs.filter(R => R.roof); assert.ok(rf.length >= 1 && !y.roofs.length, tag); for (const R of rf) { const v = framed(p, f, R); assert.equal(v.floor.rooms.length, 0); assert.equal(v.floor.roofs.length, p.buildings.find(x => x.id === R.bld).ranges?.length ?? 1, `${tag} ${R.bld}: a home shows a roof a range`); assert.match(surroundPrompt(v.place, v.floor), /roof of/);
      /* 0.8.0 live: a roof frame's roof is never judged as bare grass (the repaint turned the stable's roof into lawn), and its words say it fills its outline, never as grass, and name no farm on another kind of site */
      const r0 = v.floor.roofs[0], sp = surroundPrompt(v.place, v.floor); assert.ok(!bareSquares(v.place, v.floor).some(q => q.x + 1 > r0.x - 1 && q.x < r0.x + r0.w + 1 && q.y + 1 > r0.y - 1 && q.y < r0.y + r0.h + 1), `${tag}: no bare square on the roof`);
      assert.match(sp, /fills exactly the shape the render shows, edge to edge: every slope, .*, and it is never grass/); assert.doesNotMatch(sp, /farmyard|of a farm/); } }
  }
});
t("si-4 frameAt: a 0.7.1 frame is frame 0 and the last; a site's list gives each frame over the last join", () => {
  const old = { frame: { R: { x: 1 }, photo: "a", pad: { aspect: "1:1" }, surround: "g" } };
  assert.deepEqual([frameAt(old, 0).R, frameAt(old, 0).last, frameAt(old, 0).surround, frameAt(old, 1)], [{ x: 1 }, true, "g", null]);
  const site = { frame: { R: { x: 1 }, photo: "a", pad: {}, surround: "g", base: "j1", list: [{ R: { x: 1 }, photo: "a", pad: {} }, { R: { x: 9 }, photo: "b", pad: {} }] } };
  assert.deepEqual([frameAt(site, 0).surround, frameAt(site, 0).last, frameAt(site, 1).R, frameAt(site, 1).photo, frameAt(site, 1).surround, frameAt(site, 1).last, frameAt(site, 1).count], ["g", false, { x: 9 }, "b", "j1", true, 2]);
  assert.equal(frameAt({}, 0), null);
});
t("si-5 a lone building keeps 0.7.1's frames: a chapel over a crypt framed once, a house from a brief not at all", () => {
  const c = placeFromBrief({ kind: "crypt", size: "medium", means: "grand", condition: "tended", entrance: "house", seed: 1 });
  assert.equal(framesOf(c, c.floors.find(f => f.id === "ground")).length, 1);
  const h = placeFromBrief({ kind: "house", size: "medium", means: "humble", seed: 1 }); assert.equal(framesOf(h, h.floors[0]).length, 0);
});
/* ---------- 0.8.0: the five new kinds (brief.mjs, floors.mjs openFloors, site.mjs) ---------- */
t("bk-1 a temple and a tower keep their own floors whatever the brief asks: sound on every floor, flights lined up, no window behind one, the tower's roof walled by a parapet seen over", () => {
  let n = 0;
  for (const kind of ["temple", "tower"]) for (const size of Object.keys(BSIZES)) for (const means of Object.keys(BMEANS)) for (const seed of [1, 2, 3, 4]) for (const [upper, cellar] of COMBOS) {
    const brief = { kind, size, means, condition: "kept", seed, upper, cellar }, tag = JSON.stringify(brief), p = placeFromBrief(brief); n++;
    assert.deepEqual(briefProblems(p), [], tag);
    assert.deepEqual(furnishProblems(p).filter(x => !deadOnly(x)), [], tag);
    const want = kind === "temple" ? ["ground"] : ["ground", "upper", "top"];
    assert.deepEqual(floorsUp(p).map(f => f.id), want, tag);
    assert.equal((p.stairs ?? []).length, want.length - 1, tag);
    for (const st of p.stairs ?? []) {
      const lo = p.floors.find(f => f.id === st.lower).pieces.find(q => q.stair === st.id), hi = p.floors.find(f => f.id === st.upper).pieces.find(q => q.stair === st.id);
      assert.deepEqual([lo.kind, hi.kind], ["stairs", "stairwell"], tag);
      assert.deepEqual([lo.x, lo.y, lo.w, lo.h], [hi.x, hi.y, hi.w, hi.h], `${tag}: ${st.id} lines up`);
    }
    noWindowBehind(p, tag);
    for (const f of p.floors) assert.ok(paintPrompt(p, f).length <= 8000, `${tag} ${f.id}: the prompt fits`);
    if (kind === "tower") {
      /* one room a floor above the guard room; the roof's walls are a parapet, low: movement stops, sight goes over, cover is given */
      /* 0.8.0 (Fable review 1): a large comfortable or grand tower's upper floor is the bunk room and the captain's room, a door between */
      for (const f of p.floors.filter(x => x.elev > 0)) {
        const cap = f.rooms.find(r => r.kit === "captain"), own = f.rooms.filter(r => !r.ring);   /* (0.16.0: the solid ring's squares are no rooms) */
        assert.equal(own.length, cap ? 2 : 1, `${tag} ${f.id}`);
        if (cap) { assert.equal(f.id, "upper", tag); assert.ok(f.rooms.some(r => r.purpose === "bunkroom" || /bunk/.test(r.label)), tag); assert.ok(cap.w * cap.h <= own.find(r => r !== cap).w * own.find(r => r !== cap).h, `${tag}: the bunk room is never the smaller room`); }
      }
      const top = p.floors.find(f => f.id === "top"), ws = foundryWalls(top, { px: 100, ox: 0, oy: 0, S, scope: "mod", gen: "top" });
      assert.ok(top.walls.length && top.walls.every(w => w.kind === "parapet"), tag);
      assert.ok(ws.filter(w => w.flags.mod.part === "low").length > 0 && ws.filter(w => w.flags.mod.part === "low").every(w => w.move !== 0 && w.sight === 0 && w.flags["pf2e-visioner"].coverOverride === "standard"), tag);
      assert.ok(wallHeight(top, top.walls[0]) < LOW_WALL_FT, tag);
    }
  }
  assert.equal(n, 2 * 3 * 3 * 4 * COMBOS.length);
});
t("bk-2 normalBrief holds each kind to its own floors and reads a mill's power and a temple's faith; the name says them", () => {
  assert.deepEqual([0, 1, 2].map(upper => normalBrief({ kind: "inn", upper }).upper), [1, 1, 2]);
  assert.deepEqual([0, 2].map(upper => normalBrief({ kind: "tower", upper, cellar: true })).map(b => [b.upper, b.cellar]), [[2, false], [2, false]]);
  assert.deepEqual(normalBrief({ kind: "temple", upper: 2, cellar: true }).upper, 0);
  assert.equal(normalBrief({ kind: "temple", cellar: true }).cellar, false);
  assert.equal(normalBrief({ kind: "manor", condition: "fallen", upper: 2 }).upper, 0);   /* a ruin's floors fell in */
  assert.deepEqual([normalBrief({ kind: "mill" }).power, normalBrief({ kind: "mill", power: "wind" }).power, normalBrief({ kind: "mill", power: "steam" }).power, normalBrief({ kind: "house", power: "wind" }).power], ["water", "wind", "water", undefined]);
  const f = normalBrief({ kind: "temple", faith: "x".repeat(200), faithName: "n".repeat(200), faithLook: "l".repeat(2000) });
  assert.deepEqual([f.faith.length, f.faithName.length, f.faithLook.length], [80, 80, 600]);
  assert.equal(normalBrief({ kind: "house", faith: "f1" }).faith, undefined);
  const t = placeFromBrief({ kind: "temple", size: "medium", means: "comfortable", seed: 1, upper: 1, faith: "f1", faithName: "the Lantern", faithLook: "green glass lamps on every pillar" });
  assert.match(t.name, /^Medium village temple of the Lantern \(layout 1\)$/);
  assert.match(paintPrompt(t, t.floors[0]), /green glass lamps on every pillar/);
  /* a large grand temple with the longest look still fits the bridge (review 0.8.0 R2-9) */
  const big = placeFromBrief({ kind: "temple", size: "large", means: "grand", seed: 1, faith: "f1", faithName: "n".repeat(80), faithLook: "word ".repeat(120) });
  assert.ok(paintPrompt(big, big.floors[0]).length <= PROMPT_MAX);
  /* no two rooms of a building share a label (a large manor's two servants' rooms, review 0.8.0 R2-12) */
  for (const k of ["inn", "manor", "temple", "tower", "mill"]) for (const size of Object.keys(BSIZES)) {
    const q = placeFromBrief({ kind: k, size, means: "grand", seed: 1, upper: 2 });
    for (const f of q.floors) { const L = f.rooms.filter(r => !r.ring).map(r => `${r.bld ?? ""}:${r.label}`); assert.equal(new Set(L).size, L.length, `${k} ${size} ${f.id}: ${L}`); }
  }
  assert.match(placeFromBrief({ kind: "mill", size: "small", means: "humble", seed: 1, power: "wind" }).name, /windmill/);
  assert.match(placeFromBrief({ kind: "mill", size: "small", means: "humble", seed: 1 }).name, /watermill/);
  assert.match(placeFromBrief({ kind: "tower", size: "small", means: "humble", seed: 1 }).name, /^Small [^(]*tower \(layout 1\)$/);   /* a fixed-floor kind's name doesn't count its floors */
});
const sites8 = [];
for (const kind of ["inn", "manor", "mill"]) for (const size of ["small", "medium", "large"]) for (const means of ["humble", "comfortable", "grand"]) for (const condition of ["kept", "abandoned", "crumbling"]) for (const seed of [1, 2])
  for (const power of kind === "mill" ? ["water", "wind"] : [undefined]) { const b = { kind, size, means, condition, seed, upper: seed === 2 ? 2 : 1, power }; sites8.push({ b, p: placeFromBrief(b) }); }
t("bk-3 every inn, manor and mill site has its buildings, apart, sound and named for its building; a watermill's race and wheel stand clear of the paths, a windmill has none", () => {
  for (const { b, p } of sites8) {
    const tag = JSON.stringify(b), bad = [...furnishProblems(p).filter(x => !deadOnly(x)), ...briefProblems(p)];
    assert.deepEqual(bad, [], `${tag}: ${bad.join(" | ")}`);
    assert.equal(p.buildings.length, SITES[b.kind][b.size].length, tag);
    noWindowBehind(p, tag);
    for (const x of p.buildings) for (const y of p.buildings) if (x !== y) {
      const gx = Math.max(x.box.x - (y.box.x + y.box.w), y.box.x - (x.box.x + x.box.w)), gy = Math.max(x.box.y - (y.box.y + y.box.h), y.box.y - (x.box.y + x.box.h));
      assert.ok(Math.max(gx, gy) >= GAP, `${tag}: ${x.id} and ${y.id} only ${Math.max(gx, gy)} apart`);
    }
    for (const f of p.floors) {
      for (const k of ["rooms", "walls", "openings", "lights"]) assert.ok(f[k].every(e => p.buildings.some(x => x.id === e.bld)), `${tag} ${f.id} ${k} without a building`);
      const ids = f.pieces.map(q => q.id).filter(Boolean); assert.equal(new Set(ids).size, ids.length, `${tag} ${f.id}: two pieces share an id`);
      /* a site is painted a building at a time (main.mjs's check of what the bridge takes) */
      for (const R of framesOf(p, f)) { const v = framed(p, f, R); assert.ok(paintPrompt(v.place, forPainter(v.floor)).length <= PROMPT_MAX, `${tag} ${f.id} ${R.bld ?? ""}: the prompt fits`); }
    }
    if (BCONDS[b.condition].ruin) assert.ok(p.floors.every(f => (f.elev ?? 0) <= 0), tag);
    for (const r of p.yard.paths) assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= p.cols && r.y + r.h <= p.rows && !p.buildings.flatMap(standsOn).some(q => r.x < q.x + q.w && q.x < r.x + r.w && r.y < q.y + q.h && q.y < r.y + r.h), `${tag}: a path on a building`);
    const g = p.floors[0], wheel = g.pieces.find(q => q.kind === "waterwheel"), race = g.pieces.find(q => q.kind === "race");
    if (b.kind === "mill" && b.power === "water") {
      assert.ok(p.race && wheel && race, tag);
      /* no path runs down the race; the wheel is against the mill's outer wall, in the race */
      for (const r of p.yard.paths) assert.ok(!(r.x < p.race.x + p.race.w && p.race.x < r.x + r.w && r.h > 1), `${tag}: a path down the race`);
      const mill = p.buildings.find(x => x.id === "mill").box;
      assert.ok(wheel.x + wheel.w === mill.x || wheel.x === mill.x + mill.w, `${tag}: the wheel stands against the mill`);
      assert.ok(wheel.x >= race.x - 1e-9 && wheel.x + wheel.w <= race.x + race.w + 1e-9, `${tag}: the wheel stands in the race`);
      /* no door of the mill opens onto the race (review 0.8.0 R2-5) */
      const wallX = p.race.west ? mill.x : mill.x + mill.w;
      assert.ok(!g.openings.some(o => o.bld === "mill" && o.kind === "door" && o.a[0] === wallX && o.b[0] === wallX), `${tag}: a door onto the race`);
    } else assert.ok(!p.race && !wheel && !race, tag);
  }
});
t("bk-4 an inn's stable and a manor's coach house can be entered; the inn sleeps its guests upstairs, the mill grinds on the floor above its gears", () => {
  const inn = placeFromBrief({ kind: "inn", size: "medium", means: "comfortable", seed: 1 }), g = inn.floors[0];
  assert.ok(g.openings.some(o => o.bld === "stable" && o.kind === "door"));
  assert.ok(g.rooms.some(r => r.purpose === "commonroom") && inn.floors.find(f => f.id === "upper").rooms.some(r => /guest room/.test(r.label)));
  const manor = placeFromBrief({ kind: "manor", size: "large", means: "grand", seed: 1 });
  assert.ok(manor.floors[0].openings.some(o => o.bld === "coachhouse" && o.kind === "door"));
  assert.ok(manor.floors[0].rooms.some(r => r.purpose === "greathall"));
  const mill = placeFromBrief({ kind: "mill", size: "medium", means: "comfortable", seed: 1, upper: 2 });
  /* the gears turn on the ground floor, the stones grind on the floor above, the grain waits in bins on top */
  assert.ok(mill.floors[0].pieces.some(q => q.kind === "gear" && q.bld === "mill"));
  const sf = mill.floors.find(f => f.id === "upper"); assert.ok(sf.rooms.some(r => r.purpose === "stonefloor") && sf.pieces.some(q => q.kind === "millstones") && sf.pieces.some(q => q.kind === "hopper"));
  assert.ok(mill.floors.find(f => f.id === "top").rooms.some(r => r.purpose === "binfloor"));
});
t("bk-5 the race and the wheel: the race slows and gives no cover, the wheel blocks", () => {
  assert.equal(ROLES.waterwheel, "block"); assert.equal(ROLES.race, "slow"); for (const kind of ["race", "spillway"]) assert.deepEqual([fightOf({ kind, x: 0, y: 0, w: 2, h: 3 }).role, fightOf({ kind, x: 0, y: 0, w: 2, h: 3 }).cover, slowSquares({ kind, x: 0, y: 0, w: 2, h: 3 }).length], ["slow", null, 6], `${kind}: slows in a fight, not only in the table`); assert.equal(ROLES.gear, "block");
  for (const k of ["bar", "bunk", "millstones", "gear", "hopper", "waterwheel", "race", "lectern", "font", "rail", "carriage"]) assert.ok(KINDS[k], k);
});
t("bk-6 describe reads a mill's power, and only for a mill", () => {
  assert.equal(readAnswer({ kind: "mill", size: "small", means: "humble", condition: "kept", upper: 1, cellar: false, power: "Wind" }).values.power, "wind");
  assert.ok(readAnswer({ kind: "mill", size: "small", means: "humble", condition: "kept", upper: 1, cellar: false }).unread.includes("power"));
  assert.ok(!readAnswer({ kind: "house", size: "small", means: "humble", condition: "kept", upper: 1, cellar: false }).unread.includes("power"));
  for (const k of ["inn", "manor", "temple", "tower", "mill"]) assert.match(describeSystem(), new RegExp(`\\b${k}\\b`));
});
t("bk-7 Fable review 1's rules: a temple's chancel arch, a tower's slits and full bunk room, no window touching a window, the kitchen serving its room, a site's well and privy, two of one filler, the mill's drive in one line", () => {
  const onLine = o => o.a[1] === o.b[1] ? ["h", o.a[1], Math.min(o.a[0], o.b[0]), Math.max(o.a[0], o.b[0])] : ["v", o.a[0], Math.min(o.a[1], o.b[1]), Math.max(o.a[1], o.b[1])];
  for (const kind of BUILD_KINDS) for (const size of Object.keys(BSIZES)) for (const means of Object.keys(BMEANS)) for (const seed of [1, 2, 3]) {
    const b = { kind, size, means, condition: "kept", seed }, p = placeFromBrief(b), tag = JSON.stringify(b), g = p.floors[0];
    for (const f of p.floors) {
      /* no window touching another window end to end on one wall (a shop's front pair excepted) */
      const ws = f.openings.filter(o => o.kind === "window" && !o.pair).map(onLine);
      if (kind !== "shop") for (const [i, x] of ws.entries()) for (const y of ws.slice(i + 1)) assert.ok(!(x[0] === y[0] && x[1] === y[1] && x[2] <= y[3] && y[2] <= x[3]), `${tag} ${f.id}: two windows touch at ${x}`);
      /* the fill cap: two of one filler in a room, three in a room of 60 squares or more */
      for (const r of f.rooms) { const fills = f.pieces.filter(q => q.id?.startsWith(`${r.id}-fill-`)), by = {}; for (const q of fills) by[q.label] = (by[q.label] ?? 0) + 1;
        for (const [l, c] of Object.entries(by)) assert.ok(c <= (r.w * r.h >= 60 ? 3 : 2), `${tag} ${f.id}: ${c} of ${l} in ${r.label}`); }
    }
    if (kind === "temple") {
      const nave = g.rooms.find(r => r.purpose === "nave"), san = g.rooms.find(r => r.purpose === "sanctuary");
      assert.ok(g.openings.filter(o => o.kind === "gap" && o.arch).length >= 2, `${tag}: the chancel arch`);
      assert.ok(nave && san && g.openings.some(o => o.kind === "gap" && o.arch && (o.a[1] === nave.y || o.a[1] === nave.y + nave.h) && (o.a[1] === san.y || o.a[1] === san.y + san.h)), `${tag}: the arch opens the nave to the sanctuary`);
      assert.ok(g.pieces.filter(q => q.kind === "pew").length >= 2, `${tag}: pews either side of the aisle`);
    }
    if (kind === "tower") {
      for (const f of p.floors.filter(x => x.id !== "top")) { const ws = f.openings.filter(o => o.kind === "window"); assert.ok(ws.length && ws.every(o => o.slit), `${tag} ${f.id}: arrow slits only`); }
      const bunk = p.floors.find(f => f.id === "upper").rooms.find(r => /bunk/.test(r.label)), up = p.floors.find(f => f.id === "upper");
      const beds = up.pieces.filter(q => q.kind === "bunk" || /two-tier/.test(q.label ?? "")).length;
      /* Rhea, 2026-12-16 ("only three beds?"): as many two-tier bunks as the floor takes; four or more once the flights and the square off each
         one's open end leave 56 squares (0.8.1: each bunk now brings its footlocker and keeps 0.9 off a flight, and a room gives up a bunk
         before its table or brazier, Fable review 2; so a 7 x 9 room crossed by two flights holds three with its table and brazier) */
      const flights = up.pieces.filter(q => q.stair).reduce((t, q) => t + Math.ceil(q.w) * Math.ceil(q.h) + 1, 0), free = bunk.w * bunk.h - flights;
      assert.ok(beds >= 3 && (free < 56 || beds >= 4), `${tag}: ${beds} bunks in a ${bunk.w} x ${bunk.h} bunk room (${free} squares past the flights)`);
    }
    if (kind === "inn" || kind === "manor") {
      const kit = g.rooms.find(r => r.purpose === "kitchen" && (!p.buildings || r.bld === p.buildings[0].id));
      const sv = BKINDS[kind].serve, svId = sv && (typeof sv === "string" ? sv : sv[size]), to = g.rooms.find(r => r.purpose === svId && (!p.buildings || r.bld === p.buildings[0].id));
      const touch = (a, c) => (a.x + a.w === c.x || c.x + c.w === a.x ? Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y) : a.y + a.h === c.y || c.y + c.h === a.y ? Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x) : 0) >= 2;
      /* where the two share a wall, a door through it (across a hallway the servants carry the dishes over) */
      if (kit && to && touch(kit, to)) assert.ok(g.openings.some(o => o.kind === "door" && o.serve), `${tag}: the kitchen's serving door`);
    }
    if (p.site) {
      /* a mill draws from its race; every other site has its well */
      if (kind !== "mill") assert.ok(g.pieces.some(q => q.id === "yard-well" || (p.keep && q.kind === "wellhead")), `${tag}: a well`);   /* (a grand keep's is inside the tower, where a siege can't cut it off) */
      const well = g.pieces.find(q => q.id === "yard-well"), privy = g.pieces.find(q => q.id === "yard-privy");
      if (privy && well) assert.ok(Math.hypot(privy.x + privy.w / 2 - well.x - well.w / 2, privy.y + privy.h / 2 - well.y - well.h / 2) >= 6 - 1e-6, `${tag}: the privy well away from the well`);
    }
    if (kind === "mill" && p.floors.length > 1) {
      const gear = g.pieces.find(q => q.kind === "gear"), up = p.floors.find(f => f.pieces.some(q => q.id === "stones-1"));
      if (gear && up) { const st = up.pieces.find(q => q.id === "stones-1"); assert.ok(Math.abs(st.x + st.w / 2 - (gear.x + gear.w / 2)) < 0.6 && Math.abs(st.y + st.h / 2 - (gear.y + gear.h / 2)) < 0.6, `${tag}: the stones stand over the gear`); }
    }
  }
});
t("bk-8 Fable review 2's rules: a privy for a tower and a priest's temple, the inn kitchen's own door, the manor's hall into the great hall, a fire in the master bedchamber, a farm's beasts, a farmhouse that fits its farm", () => {
  for (const kind of ["tower", "temple", "inn", "manor", "farm"]) for (const size of Object.keys(BSIZES)) for (const means of Object.keys(BMEANS)) for (const seed of [1, 2]) {
    const b = { kind, size, means, condition: "kept", seed }, p = placeFromBrief(b), tag = JSON.stringify(b), g = p.floors[0], has = id => g.pieces.some(q => q.id === id);
    const main = p.buildings ? g.rooms.filter(r => r.bld === p.buildings[0].id) : g.rooms;
    if (kind === "tower" || (kind === "temple" && g.rooms.some(r => r.purpose === "priestroom"))) assert.ok(has("yard-privy"), `${tag}: a privy`);
    if (kind === "tower") assert.ok(g.pieces.some(q => /cistern/.test(q.label ?? "")), `${tag}: the tower's cistern`);
    if (kind === "inn") { const k = main.find(r => r.purpose === "kitchen"); assert.ok(g.openings.some(o => o.kind === "door" && /back door from the kitchen/.test(o.label ?? "")), `${tag}: the kitchen's own door out`); }
    if (kind === "manor") {
      const hall = main.find(r => r.purpose === "entrance");
      if (hall) assert.ok(g.openings.some(o => o.kind === "gap" && /way through the carved screen between the great hall and the screens passage/.test(o.label ?? "")), `${tag}: the screens passage opens into the great hall`);
      const up = p.floors.find(f => f.id === "upper"); if (up) assert.ok(up.pieces.some(q => /master-(hearth|flue)$/.test(q.id)), `${tag}: a fire in the master bedchamber`);
    }
    if (kind === "farm") {
      assert.ok(g.pieces.filter(q => q.kind === "stall").length >= 3, `${tag}: stalls for the beasts`);
      assert.ok(has("yard-coop") || has("yard-sty"), `${tag}: hens or pigs`);
      const beds = p.floors.flatMap(f => f.rooms.filter(r => r.bld === "house" && r.purpose === "bedroom")).length;
      assert.ok(beds <= (means === "grand" ? 10 : 6), `${tag}: ${beds} bedrooms in the farmhouse`);
    }
  }
});
t("fv-3 Fable review 3's rules: the service doors, a large tower's watch, a windmill's sails, every farm's garden and muck heap and children's room, servants' and grooms' beds, mill windows, an abandoned tower's words, an inn's drink store, the temple's and the miller's privy", () => {
  const roomAt = (f, o) => f.rooms.filter(r => openingSquares(o).some(q => q.x + 0.5 >= r.x && q.x + 0.5 < r.x + r.w && q.y + 0.5 >= r.y && q.y + 0.5 < r.y + r.h));
  const bunks = {};
  for (const kind of ["tower", "temple", "inn", "manor", "farm", "mill"]) for (const size of Object.keys(BSIZES)) for (const means of Object.keys(BMEANS)) for (const seed of [1, 2]) {
    const b = { kind, size, means, condition: "kept", seed, ...(kind === "mill" ? { power: seed === 1 ? "water" : "wind" } : {}) }, p = placeFromBrief(b), tag = JSON.stringify(b), g = p.floors[0], has = id => g.pieces.some(q => q.id === id);
    const all = p.floors.flatMap(f => f.pieces), labels = all.map(q => q.label ?? "").join("\n");
    if (kind === "inn") {
      if (g.rooms.some(r => r.purpose === "corridor")) assert.ok(g.openings.some(o => /yard door at the end of the hallway/.test(o.label ?? "")), `${tag}: the hallway's yard door`);
      if (size === "large") assert.ok(g.rooms.some(r => r.kit === "alestore" || r.kit === "poorale"), `${tag}: the ale and wine store`);
      assert.ok(all.some(q => /groom/.test(q.label ?? "")), `${tag}: a groom's cot`);
    }
    if (kind === "manor") {
      const hall = g.rooms.find(r => r.purpose === "corridor"), din = g.rooms.find(r => r.purpose === "dining"), kit = g.rooms.find(r => r.purpose === "kitchen");
      if (hall && din) assert.ok(g.openings.some(o => o.kind === "door" && roomAt(g, o).includes(din) && (g.rooms.some(r => r.purpose === "corridor" && roomAt(g, o).includes(r)) || roomAt(g, o).includes(kit))), `${tag}: the dining room opens off the service side`);
      if (size === "small") assert.ok(p.floors.some(f => f.rooms.some(r => r.kit === "servants" || r.kit === "servantrow")), `${tag}: a servants' room`);
    }
    if (kind === "temple" && g.rooms.some(r => r.purpose === "priestroom")) assert.ok(g.openings.some(o => /priest's own door out/.test(o.label ?? "")), `${tag}: the priest's own door`);
    if (kind === "tower") { const k = `${size}|${means}`; bunks[k] = (bunks[k] ?? 0) + all.filter(q => q.kind === "bunk").length * 2 + (p.floors.some(f => f.rooms.some(r => r.kit === "captain")) ? 1 : 0); assert.ok(/pot of stew|kettle/.test(labels), `${tag}: something to cook with`); }
    if (kind === "farm") {
      assert.ok(has("yard-veg") && has("yard-muck"), `${tag}: a kitchen garden and a muck heap`);
      if (p.floors.some(f => f.elev > 0 && f.rooms.some(r => r.bld === "house" && r.purpose === "bedroom"))) assert.ok(p.floors.some(f => f.rooms.some(r => r.kit === "children" || /children|sleeping loft/.test(r.label))), `${tag}: a children's room`);
    }
    if (kind === "mill") {
      const mb = p.buildings[0].id;
      for (const f of p.floors) if (f.rooms.some(r => r.bld === mb)) assert.ok(f.openings.filter(o => o.kind === "window" && o.bld === mb).length >= 2, `${tag}: ${f.name} has two windows or more`);
      if (b.power === "wind") assert.ok(has("yard-sails"), `${tag}: the sails`);
      const home = p.buildings.find(x => x.id === "house")?.box, pv = g.pieces.find(q => q.id === "yard-privy");
      if (home && pv) { const d = x => Math.hypot(pv.x + 0.6 - (x.x + x.w / 2), pv.y + 0.6 - (x.y + x.h / 2)); assert.ok(d(home) < d(p.buildings[0].box), `${tag}: the privy by the miller's house`); }
    }
  }
  /* a large tower sleeps more than a medium one, over the seeds (one seed's stairs can take a bunk's wall) */
  for (const k of Object.keys(bunks)) if (k.startsWith("large|")) assert.ok(bunks[k] > bunks[k.replace("large", "medium")], `tower ${k}: ${bunks[k]} sleepers against the medium's ${bunks[k.replace("large", "medium")]}`);
  const ab = placeFromBrief({ kind: "tower", size: "large", means: "comfortable", condition: "abandoned", seed: 1 }), al = ab.floors.flatMap(f => f.pieces.map(q => q.label ?? "")).join("\n");
  assert.ok(!/coals for warmth, cold|maps of the roads pinned|^a stack of firewood$|^a strongbox for the watch's pay$/m.test(al), "the abandoned tower's words are aged");
});
t("bk-11 a barracks fills both long walls: the medium comfortable tower of Rhea's look sleeps six in two rows, foot facing foot; every medium or large one at least four", () => {
  /* 0.8.1 (Rhea, 2026-12-16, 11:28 PM, card "Is four bunks enough for the medium tower's bunk room?": "Fill both walls, about 7"; one or two heads may sit under an arrow slit) */
  const p = placeFromBrief({ kind: "tower", size: "medium", means: "comfortable", condition: "kept", seed: 1, upper: 2 }), bs = p.floors.flatMap(f => f.pieces).filter(q => q.kind === "bunk");
  assert.ok(bs.length >= 6, `${bs.length} bunks in the medium comfortable tower`);
  const rows = {}; for (const b of bs) (rows[b.x.toFixed(1)] ??= []).push(b.y); const ys = Object.values(rows);
  assert.equal(ys.length, 2, "two rows"); for (const y of ys) y.sort((a, b) => a - b);
  for (const y of ys) for (let i = 1; i < y.length; i++) assert.ok(Math.abs(y[i] - y[i - 1] - 2.5) < 0.05, `even spacing (${y})`);
  for (const size of ["medium", "large"]) for (const means of ["humble", "comfortable", "grand"]) for (const seed of [1, 2, 3]) for (const upper of [0, 2]) {
    const q = placeFromBrief({ kind: "tower", size, means, condition: "kept", seed, upper }); const n = q.floors.flatMap(f => f.pieces).filter(x => x.kind === "bunk").length;
    assert.ok(n >= 4, `${size}/${means}/${seed}/${upper}: ${n} bunks`); }
});
t("bk-10 a barracks' bunks lie in rows: one way round, heads to two facing walls, side by side at an even spacing, a gap past 1.6 only where a door, window, flight or other piece stands; a loose bunk only on the middle line of a room wide enough for aisles", () => {
  /* 0.8.1 (Rhea, 2026-12-16, 6:27 PM: "The beds in the guard tower are very oddly placed ... Placement is just as important as number") */
  for (const size of ["small", "medium", "large"]) for (const means of ["humble", "comfortable", "grand"]) for (const seed of [1, 2, 3]) {
    const p = placeFromBrief({ kind: "tower", size, means, condition: "kept", seed }), tag = `${size}/${means}/${seed}`;
    for (const f of p.floors) for (const r of f.rooms.filter(r => r.purpose === "bunkroom")) {
      const qs = f.pieces.filter(q => q.kind === "bunk" && q.x >= r.x - 0.01 && q.x + q.w <= r.x + r.w + 0.01 && q.y >= r.y - 0.01 && q.y + q.h <= r.y + r.h + 0.01);
      assert.ok(qs.length >= 3 && qs.length <= 8, `${tag}: ${qs.length} bunks (three to eight)`);
      /* Fable review 2 of the rows: a footlocker at every bunk's foot, a table and a brazier in every bunk room */
      const inR = q => q.x >= r.x - 0.01 && q.x + q.w <= r.x + r.w + 0.01 && q.y >= r.y - 0.01 && q.y + q.h <= r.y + r.h + 0.01;
      for (const b of qs) assert.ok(f.pieces.some(q => q.kind === "chest" && /footlocker/.test(q.label) && Math.hypot(Math.max(0, q.x - (b.x + b.w), b.x - (q.x + q.w)), Math.max(0, q.y - (b.y + b.h), b.y - (q.y + q.h))) < 0.2), `${tag}: ${b.id} has its footlocker`);
      assert.ok(f.pieces.some(q => q.kind === "table" && inR(q)), `${tag}: a table in the bunk room`);
      assert.ok(f.pieces.some(q => q.kind === "brazier" && inR(q)), `${tag}: a brazier in the bunk room`);
      /* Fable review 3 of the rows: heads kept off the arrow slits where the rows still hold four (at most two across a slit otherwise) */
      const ws = f.openings.filter(o => o.kind === "window"), overSlit = b => ws.some(o => o.a[1] === o.b[1] ? b.h > b.w && (Math.abs(b.y - o.a[1]) < 0.2 || Math.abs(b.y + b.h - o.a[1]) < 0.2) && Math.min(o.a[0], o.b[0]) < b.x + b.w - 0.25 && Math.max(o.a[0], o.b[0]) > b.x + 0.25
        : b.w > b.h && (Math.abs(b.x - o.a[0]) < 0.2 || Math.abs(b.x + b.w - o.a[0]) < 0.2) && Math.min(o.a[1], o.b[1]) < b.y + b.h - 0.25 && Math.max(o.a[1], o.b[1]) > b.y + 0.25);
      assert.ok(qs.filter(overSlit).length <= 2, `${tag}: ${qs.filter(overSlit).length} bunk heads across arrow slits`);
      assert.equal(new Set(qs.map(q => q.w > q.h)).size, 1, `${tag}: the bunks lie one way round`);
      const side = q => q.h > q.w ? (Math.abs(q.y - r.y) < 0.2 ? "n" : Math.abs(q.y + q.h - r.y - r.h) < 0.2 ? "s" : null) : (Math.abs(q.x - r.x) < 0.2 ? "w" : Math.abs(q.x + q.w - r.x - r.w) < 0.2 ? "e" : null);   /* by its head: a bunk long north-south stands against the north or south wall */
      const walls = new Set(qs.map(side).filter(Boolean)); assert.ok([...walls].every(k => ["n", "s"].includes(k)) || [...walls].every(k => ["w", "e"].includes(k)), `${tag}: heads to two facing walls (${[...walls]})`);
      const across = walls.has("w") || walls.has("e") ? r.w : r.h;
      for (const q of qs.filter(q => !side(q))) { assert.ok(across >= 10, `${tag}: a loose bunk in a room ${across} across`); const c = q.w > q.h ? q.x + q.w / 2 - (r.x + r.w / 2) : q.y + q.h / 2 - (r.y + r.h / 2); assert.ok(Math.abs(c) < 0.3, `${tag}: a loose bunk off the middle line`); }
      for (const k of walls) { const ns = k === "n" || k === "s", row = qs.filter(q => side(q) === k).sort((a, b) => ns ? a.x - b.x : a.y - b.y);
        for (let i = 1; i < row.length; i++) { const a = row[i - 1], b = row[i], lo = ns ? a.x + a.w : a.y + a.h, hi = ns ? b.x : b.y, g = hi - lo;
          assert.ok(g >= 1.35, `${tag}: two bunks ${g.toFixed(2)} apart on the ${k} wall`);
          if (g > 1.65) { const box = ns ? { x: lo, y: a.y, w: g, h: a.h } : { x: a.x, y: lo, w: a.w, h: g }, hit = (u, v) => u.x < v.x + v.w && v.x < u.x + u.w && u.y < v.y + v.h && v.y < u.y + u.h;
            const wallAt = { n: r.y, s: r.y + r.h, w: r.x, e: r.x + r.w }[k], opening = f.openings.some(o => { const on = ns ? o.a[1] === wallAt && o.b[1] === wallAt : o.a[0] === wallAt && o.b[0] === wallAt; if (!on) return false; const [u0, u1] = ns ? [Math.min(o.a[0], o.b[0]), Math.max(o.a[0], o.b[0])] : [Math.min(o.a[1], o.b[1]), Math.max(o.a[1], o.b[1])]; return u0 < hi + 1 && u1 > lo - 1; });
            const piece = f.pieces.some(q => q !== a && q !== b && !q.on && hit(q, { x: box.x - 0.5, y: box.y - 0.5, w: box.w + 1, h: box.h + 1 }));
            assert.ok(opening || piece, `${tag}: a ${g.toFixed(1)} gap between bunks on the ${k} wall with nothing in it`); } } }
    }
  }
});
t("fv-4 Fable review 4's rules: a windmill's sails on a face with no door, a guest bed and a half for every guest room, no two rooms of one name, a manor's privy off its garden door, a farm's hands and beasts, a temple privy off the sanctuary's axis, no well at a lone mill, warmth in every bunk room, a ruin's doorways named as doorways", () => {
  const wood = { n: 0, got: 0 };
  for (const kind of ["mill", "inn", "manor", "farm", "temple", "tower"]) for (const size of Object.keys(BSIZES)) for (const means of Object.keys(BMEANS)) for (const seed of [1, 2]) {
    const b = { kind, size, means, condition: "kept", seed, upper: kind === "inn" ? 2 : undefined, ...(kind === "mill" ? { power: seed === 1 ? "water" : "wind" } : {}) }, p = placeFromBrief(b), tag = JSON.stringify(b), g = p.floors[0];
    const all = p.floors.flatMap(f => f.pieces), names = p.floors.flatMap(f => f.rooms.filter(r => r.purpose !== "corridor" && !r.ring).map(r => `${r.bld ?? ""}|${r.label}`));
    assert.equal(new Set(names).size, names.length, `${tag}: two rooms of one name`);
    if (kind === "mill") {
      const sails = g.pieces.find(q => q.id === "yard-sails");
      if (sails) assert.ok(!g.openings.some(o => o.kind === "door" && o.bld === p.buildings[0].id && openingSquares(o).some(q => q.x < sails.x + sails.w + 0.5 && q.x + q.w > sails.x - 0.5 && q.y < sails.y + sails.h + 0.5 && q.y + q.h > sails.y - 0.5)), `${tag}: no door under the sails`);
      if (!p.buildings.some(x => x.id === "house")) assert.ok(!g.pieces.some(q => q.id === "yard-well"), `${tag}: no well at a lone mill`);
      else { wood.n++; if (g.pieces.some(q => /^yard-house-woodpile/.test(q.id))) wood.got++; }
    }
    if (kind === "inn") { const rooms = p.floors.flatMap(f => f.rooms.filter(r => r.kit === "guestroom")), beds = all.filter(q => q.kind === "bed" && /guest|companion|truckle/.test(q.label ?? "")).reduce((n, q) => n + (q.sleeps ?? 1), 0); /* (0.20.0: a wide bed sleeps two; a small inn's six by four rooms hold one bed or two, and a room that is paid for is slept in alone) */ assert.ok(beds >= rooms.length * (size === "small" || means !== "humble" ? 1 : 1.5), `${tag}: ${beds} beds for ${rooms.length} guest rooms`); }
    if (kind === "manor") { const pv = g.pieces.find(q => q.id === "yard-privy"); if (pv) for (const o of g.openings.filter(o => o.garden)) assert.ok(Math.hypot(pv.x + 0.6 - (o.a[0] + o.b[0]) / 2, pv.y + 0.6 - (o.a[1] + o.b[1]) / 2) >= 6, `${tag}: the privy off the garden door`); }
    if (kind === "farm" && size === "large") assert.ok(g.pieces.filter(q => q.kind === "stall").length >= 6, `${tag}: a large farm's beasts`);
    if (kind === "temple") { const sc = g.rooms.find(r => r.purpose === "sanctuary"), pv = g.pieces.find(q => q.id === "yard-privy"); if (sc && pv) assert.ok(Math.abs(pv.x + 0.6 - sc.x - sc.w / 2) >= 3, `${tag}: the privy off the altar's axis`); }
    if (kind === "tower") for (const f of p.floors) for (const r of f.rooms.filter(r => r.purpose === "bunkroom")) assert.ok(f.pieces.some(q => q.kind === "brazier" && q.x >= r.x && q.x <= r.x + r.w && q.y >= r.y && q.y <= r.y + r.h), `${tag}: a brazier in the bunk room`);
  }
  assert.ok(wood.got >= wood.n * 0.75, `the miller's firewood by his house in ${wood.got} of ${wood.n} mills (a tight back yard may have no room)`);
  const ru = placeFromBrief({ kind: "manor", size: "medium", means: "comfortable", condition: "crumbling", seed: 1 });
  assert.ok(ru.floors[0].openings.filter(o => o.kind === "gap" && o.was === "door" && o.label).every(o => /doorway/.test(o.label)), "a ruin's doorways are named so");
  assert.ok(ru.floors[0].openings.filter(o => (o.kind === "gap" || o.kind === "stub") && o.broken).every(o => /breach|broken stretch/.test(o.label ?? "")), "a ruin's breaches and stubs are named (Fable review 6)");
  assert.ok(!ru.floors[0].pieces.some(q => /wreck of .* with /.test(q.label ?? "")), "a wreck keeps no straw");
});
t("fv-6 Fable review 6's rules: a temple's privy clear of every window, every landing lit, a manor's privy away from the kitchen door and its well by it, no outbuilding in a manor's garden, no captain's room in a humble tower, mill windows on two walls, wells and privies off a windmill's sails", () => {
  const ctr = o => [(o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2], gapOf = (r, q) => Math.hypot(Math.max(0, Math.max(r.x, q.x) - Math.min(r.x + r.w, q.x + q.w)), Math.max(0, Math.max(r.y, q.y) - Math.min(r.y + r.h, q.y + q.h)));
  for (const kind of ["temple", "manor", "tower", "mill", "farm", "inn"]) for (const size of Object.keys(BSIZES)) for (const means of Object.keys(BMEANS)) for (const seed of [1, 2]) {
    const b = { kind, size, means, condition: "kept", seed, upper: kind === "temple" ? 0 : 1, ...(kind === "mill" ? { power: seed === 1 ? "water" : "wind", upper: seed === 1 ? 1 : 2 } : {}), ...(kind === "temple" ? { faith: "x", faithName: "f", faithLook: "l" } : {}) }, p = placeFromBrief(b), tag = JSON.stringify(b), g = p.floors[0];
    const pv = g.pieces.find(q => q.id === "yard-privy"), well = g.pieces.find(q => q.id === "yard-well");
    if (kind === "temple" && pv) assert.ok(g.openings.filter(o => o.kind === "window").every(o => Math.hypot(pv.x + 0.6 - ctr(o)[0], pv.y + 0.6 - ctr(o)[1]) >= 3), `${tag}: the privy three squares from every window`);
    for (const f of p.floors.filter(f => f.elev > 0)) for (const r of f.rooms.filter(r => r.purpose === "corridor"))
      { /* (0.20.0: or an open archway to a hallway that has one: an inn's landing has the guest range on one side and the common room's roof on the other) */
        const on = (o, q) => (q.bld == null || o.bld === q.bld) && [o.a, o.b].every(([x, y]) => x >= q.x && x <= q.x + q.w && y >= q.y && y <= q.y + q.h), lit = q => f.openings.some(o => o.kind === "window" && on(o, q));
        assert.ok(lit(r) || f.rooms.some(q => q !== r && q.purpose === "corridor" && lit(q) && f.openings.some(o => o.arch && on(o, r) && on(o, q)))
          /* (0.20.0: or, in a large manor, a lantern: its servants' landing has the hall's roof on one side and the lean-to's on the other) */
          || (kind === "manor" && size === "large" && f.lights.some(l => l.x > r.x && l.x < r.x + r.w && l.y > r.y && l.y < r.y + r.h)), `${tag}: ${f.id} ${r.label} has a window`); }
    if (kind === "manor") {
      const kd = g.openings.find(o => o.kind === "door" && o.bld === p.buildings[0].id && /back door from the kitchen/.test(o.label ?? ""));
      if (kd && pv && well) { const dp = Math.hypot(pv.x + pv.w / 2 - ctr(kd)[0], pv.y + 0.6 - ctr(kd)[1]), dw = Math.hypot(well.x + 0.7 - ctr(kd)[0], well.y + 0.7 - ctr(kd)[1]); assert.ok(dp >= 4 && dw <= 10, `${tag}: the privy four squares or more from the kitchen door, the well within ten`); }
      const gd = g.openings.find(o => o.garden && o.bld === p.buildings[0].id), m = p.buildings[0].box;
      if (gd) for (const x of p.buildings.slice(1)) assert.ok(!(x.box.y + x.box.h <= m.y && x.box.x < m.x + m.w && x.box.x + x.box.w > m.x), `${tag}: ${x.id} stands behind the house, in its garden`);
    }
    if (kind === "tower" && means === "humble") assert.ok(!p.floors.some(f => f.rooms.some(r => r.kit === "captain")), `${tag}: no captain's room`);
    if (kind === "mill") {
      const mb = p.buildings[0], sails = g.pieces.find(q => q.id === "yard-sails");
      for (const f of p.floors.filter(f => f.elev > 0)) { const w = f.openings.filter(o => o.kind === "window" && o.bld === mb.id); if (w.length >= 3) assert.ok(new Set(w.map(o => o.a[0] === o.b[0] ? `v${o.a[0]}` : `h${o.a[1]}`)).size >= 2, `${tag}: ${f.id} windows on two walls`); }
      if (sails) for (const q of [pv, well].filter(Boolean)) assert.ok(gapOf(q, sails) >= 1.4, `${tag}: ${q.id} clear of the sails`);
    }
  }
});
/* 0.8.2 */
t("st-9 no second flight whose way on the first flight and the walls box in (u-20); every tower's flights joined", () => {
  const U = { x: 0, y: 0, w: 6, h: 6 }, f1 = [[2, 5], [3, 5], [4, 5]];
  /* the second flight up the east wall: its foot at the north end is open; at the south end, the corner square the first flight's end and
     two walls shut in */
  assert.equal(flightCut(U, null, f1, [1, 5], [[5, 2], [5, 3], [5, 4]], [5, 1]), 1, "open, one corner square the stairs' own");
  assert.equal(flightCut(U, null, f1, [1, 5], [[5, 2], [5, 3], [5, 4]], [5, 5]), -1, "a foot boxed by the first flight and the walls");
  for (const size of Object.keys(BSIZES)) for (const means of Object.keys(BMEANS)) for (let seed = 1; seed <= 8; seed++) {
    const p = placeFromBrief({ kind: "tower", size, means, seed, condition: "kept" }), up = p.floors.find(f => f.id === "upper");
    for (const r of up.rooms) assert.ok(reachable(up, r, up.pieces.filter(q => q.stair)), `tower ${size} ${means} ${seed}: the flights alone split ${r.label}`);
  }
});
t("pa-14 the stairs' notice says which floor and by how much (u-22); a second try asks harder for the walls", () => {
  const w = spillWords({ worst: 17, limit: 12, tries: 3, kept: 2, side: 1 }, "the upper floor", "the top floor");
  assert.match(w, /on the top floor after 3 tries \(17 against a limit of 12\); try 2/);
  assert.equal(worstSide({ panels: [{ top: 3, bottom: 4, left: 2, right: 1 }, { top: 17, bottom: 2, left: 1, right: 1 }] }), 1);
  assert.ok(!/second try/.test(stairsPrompt({})) && /second try/.test(stairsPrompt({ attempt: 2 })));
  /* 0.9.0 (C3-2, C3-3): a roof hatch's trapdoor shown open; every flight's steps are flat treads */
  assert.ok(!/trapdoor/.test(stairsPrompt({})) && /trapdoor stands thrown open/.test(stairsPrompt({ hatch: true })) && /flat tread/.test(stairsPrompt({})));
});
t("pl-14 the big single pieces counted (a second anvil, 0.8.0 live); a roof's frame keeps its chimney (the miller's house)", () => {
  const sm = placeFromBrief({ kind: "smithy", size: "small", means: "humble", seed: 1, condition: "kept" });
  assert.match(paintPrompt2(sm, forPainter(sm.floors[0])), /Exactly one forge, one anvil/);
  const mill = placeFromBrief({ kind: "farm", grows: "stock", size: "medium", means: "comfortable", seed: 1, condition: "kept", upper: 0 }), up = mill.floors.find(f => f.id === "upper");
  const R = framesOf(mill, up).find(q => q.roof && q.bld === "house"), fr = framed(mill, forPainter(up), R);
  assert.equal(fr.floor.pieces.filter(q => q.kind === "chimney").length, 1); assert.match(surroundPrompt(fr.place, fr.floor), /Chimneys: exactly one: the top of the house's great stone chimney/);
  assert.ok(ONE_OF.includes("anvil"));
});
t("si-8 a lone building's upper floors are framed on the ground floor's yard (Rhea's card, 2026-12-17); its ground floor is not", () => {
  for (const kind of ["house", "shop", "smithy"]) for (let seed = 1; seed <= 3; seed++) {
    const p = placeFromBrief({ kind, size: "medium", means: "comfortable", seed, cellar: true, upper: kind === "smithy" ? 1 : 2, condition: "kept" }), g = p.floors[0];
    const bx0 = Math.min(...g.rooms.map(r => r.x)), bx1 = Math.max(...g.rooms.map(r => r.x + r.w)), by0 = Math.min(...g.rooms.map(r => r.y)), by1 = Math.max(...g.rooms.map(r => r.y + r.h));
    for (const f of p.floors) { const Rs = framesOf(p, f);
      if (f.outside !== "below") { assert.ok(Rs.every(R => !R.up), `${kind} ${seed} ${f.id}: no upper frame`); if (f.id === "ground") assert.equal(Rs.length, 0, `${kind} ${seed}: the ground floor not framed`); continue; }
      assert.equal(Rs.length, 1); const R = Rs[0];
      assert.ok(R.up && R.box.x === bx0 && R.box.w === bx1 - bx0 && R.box.y === by0 && R.box.h === by1 - by0, `${kind} ${seed} ${f.id}: the frame keeps the whole footprint`);
      assert.ok(R.x <= bx0 - 2 && R.x + R.w >= bx1 + 2 && R.y <= by0 - 2 && R.y + R.h >= by1 + 2);
      const fr = framed(p, forPainter(f), R); assert.equal(fr.floor.rooms.length, f.rooms.length, "every room in the frame"); assert.equal(fr.floor.walls.length, f.walls.length); }
  }
});
t("pl-15 a flight's squares and its two ends stay bare in the floor's painting (Fable review 10: a barrel, a pan stand); the look counts chimneys; barn sacks on a wall", () => {
  const sm = placeFromBrief({ kind: "smithy", size: "small", means: "humble", upper: 1, seed: 3, condition: "kept" });
  /* (0.19.0: a smithy's ground floor is long enough for the short wording of the same line) */
  for (const f of sm.floors) { const v = forPainter(f); assert.equal(v.later.length, 1, f.id); assert.match(paintPrompt2(sm, v), /Kept clear \(something is laid there later\): plain bare floor[^\n]*: \d+% to \d+% across, \d+% to \d+% down\.|Kept clear: plain bare floor, nothing on it: \d+-\d+%, \d+-\d+%\./); }
  const st = sm.floors[0].pieces.find(p => p.stair), v = forPainter(sm.floors[0]).later[0];
  assert.deepEqual([v.x, v.y, v.w, v.h], [st.x, st.y, st.w, st.h]);
  /* a site: each frame names only its own building's flights, in its own squares */
  const farm = placeFromBrief({ kind: "farm", grows: "stock", size: "medium", means: "comfortable", upper: 1, seed: 1, condition: "kept" }), g = farm.floors[0];
  const got = framesOf(farm, g).map(R => framed(farm, forPainter(g), R).floor.later?.length ?? 0).sort();
  assert.deepEqual(got.filter(Boolean), [1, 1], "the farmhouse's flight and the stable's");
  /* the look names the chimneys, and a stack painted far from the model's one counts */
  const lp = lookPrompt(farm, g); assert.match(lp, /Chimneys: the render has exactly one stone chimney stack \(listed above\)\. Count the stone stacks/);
  assert.match(lookPrompt(sm, sm.floors[0]), /exactly two stone chimney stacks/);
  const house = framesOf(farm, g).map(R => framed(farm, forPainter(g), R)).find(fr => fr.floor.pieces.some(p => p.kind === "chimney"));
  const pad = padTo(house.place), ch = house.floor.pieces.find(p => p.kind === "chimney");
  const far = { x: 100 * (pad.ox + ch.x) / pad.cols, y: 100 * (pad.oy + Math.max(0, ch.y - 7)) / pad.rows, w: 100 / pad.cols, h: 200 / pad.rows };
  const j = judgeLook(house.place, house.floor, JSON.stringify({ added: [{ what: "a stone chimney", ...far, furniture: true }], missing: [] }), pad);
  assert.ok(j.major >= 1, "a second stack counts");
  /* the check: a flight's end squares are judged (its sides are not), and one doubtful square there asks the repaint */
  const b0 = bareSquares(sm, sm.floors[0]), at = (x, y) => b0.some(q => q.x === x && q.y === y);
  /* 0.8.4 (V82-1, V82-9): only the end a token steps on (the foot below) is judged, not the far end */
  const e0 = stairEnd(st), far0 = stairEnd({ ...st, face: { n: "s", s: "n", e: "w", w: "e" }[st.face] });
  assert.ok(at(Math.round(e0.x), Math.round(e0.y)), "the foot judged"); assert.ok(!at(Math.round(far0.x), Math.round(far0.y)), "the far end is not");
  assert.ok(!at((st.x | 0) + 1, Math.round(st.y) + 1), "a side square is not");
  assert.ok(needsRepaint({ runs: 0, stairEnds: 1 }) && !needsRepaint({ runs: LIMITS.allowed, stairEnds: 0 }));
  /* barn: the grain sacks stand against a wall */
  for (const seed of [1, 2]) { const fm = placeFromBrief({ kind: "farm", size: "medium", means: "comfortable", seed, condition: "kept" }), f0 = fm.floors[0], R = f0.rooms.find(r => /barn/i.test(r.label));
    const sk = f0.pieces.find(p => /^sacks of (threshed )?grain$/.test(p.label) && p.x >= R.x - 0.1 && p.x < R.x + R.w && p.y >= R.y - 0.1 && p.y < R.y + R.h);
    assert.ok(sk && (sk.x - R.x < 0.5 || R.x + R.w - sk.x - sk.w < 0.5 || sk.y - R.y < 0.5 || R.y + R.h - sk.y - sk.h < 0.5), `seed ${seed}: sacks on a wall`); }
});
t("fu-12 a grand crypt's two pillars mirror each other across the axis running to the altar (Fable review 11)", () => {
  for (const size of ["small", "medium", "large"]) for (let seed = 1; seed <= 3; seed++) {
    const p = placeFromBrief({ kind: "crypt", size, means: "grand", seed, condition: "tended", entrance: "house" });
    for (const f of p.floors) { const ps = f.pieces.filter(q => /thick stone pillar/.test(q.label)), al = f.pieces.find(q => q.id === "altar"); if (ps.length < 2 || !al) continue;
      const ew = al.w < al.h, c = q => [q.x + q.w / 2, q.y + q.h / 2], [a, b] = ps.map(c), m = ew ? al.y + al.h / 2 : al.x + al.w / 2;
      const on = v => Math.abs((ew ? v[1] : v[0]) - m) < 0.6;   /* a pair mirrored across the axis, or both standing on it */
      assert.ok((Math.abs((ew ? a[1] + b[1] : a[0] + b[0]) / 2 - m) < 0.6 && Math.abs(ew ? a[0] - b[0] : a[1] - b[1]) < 0.6) || (on(a) && on(b)), `${size} ${seed}: pillars ${a} ${b}, axis ${m}`); }
  }
});
t("rv-1 the kept-clear box round a flight is its own squares and only the end walked onto, in its own room, where nothing stands (V82-1)", () => {
  let n1 = 0, gained = 0, kept = 0;
  const ov = (q, c) => Math.max(0, Math.min(q.x + q.w, c.x + c.w) - Math.max(q.x, c.x)) * Math.max(0, Math.min(q.y + q.h, c.y + c.h) - Math.max(q.y, c.y));
  for (const kind of ["house", "smithy", "shop", "inn", "manor", "farm", "mill"]) for (const size of ["small", "medium", "large"]) for (const seed of [1, 2]) for (const cellar of [false, true]) {
    if (["inn", "manor", "farm", "mill"].includes(kind) && cellar) continue;
    const p = placeFromBrief({ kind, size, means: "comfortable", upper: 1, cellar, seed, condition: "kept" });
    for (const f of p.floors) for (const st of f.pieces.filter(q => q.stair)) { const c = stairClear(st, f), e = stairEnd(st); n1++;
      assert.ok(e, `${st.id} has its face`);
      /* the foot below is the side away from the stairwell's head above: the stairs piece and the stairwell face opposite ways */
      const other = p.floors.flatMap(g => g.pieces).find(q => q.stair === st.stair && q !== st); if (other) assert.equal({ n: "s", s: "n", e: "w", w: "e" }[st.face], other.face, st.id);
      const own = roomAt(f, st.x + st.w / 2, st.y + st.h / 2), there = roomAt(f, e.x + e.w / 2, e.y + e.h / 2);
      const free = own && there === own && !f.pieces.some(q => !q.stair && !q.on && !kindOf(q).hung && ov(q, e) > 0.02);
      const want = free ? { x: Math.min(st.x, e.x), y: Math.min(st.y, e.y), w: Math.max(st.x + st.w, e.x + e.w) - Math.min(st.x, e.x), h: Math.max(st.y + st.h, e.y + e.h) - Math.min(st.y, e.y) } : { x: st.x, y: st.y, w: st.w, h: st.h };
      assert.deepEqual([c.x, c.y, c.w, c.h].map(v => +v.toFixed(3)), [want.x, want.y, want.w, want.h].map(v => +v.toFixed(3)), `${kind} ${size} ${seed} ${f.id} ${st.id}`);
      if (free) gained++; else kept++;
      for (const q of f.pieces.filter(q => !q.stair && !q.on && !kindOf(q).hung)) assert.ok(ov(q, c) - ov(q, st) <= 0.02, `${kind} ${size} ${seed} ${f.id}: ${q.label} on the kept-clear end of ${st.id}`); }
  }
  assert.ok(n1 > 50 && gained > n1 / 3, `${n1} flights, ${gained} with their end kept clear, ${kept} without`);
});
t("rv-3 a small shop's shopkeeper has a fire and a table (V82-3)", () => {
  for (const means of Object.keys(BMEANS)) for (let seed = 1; seed <= 4; seed++) for (const upper of [0, 1, 2]) {
    const p = placeFromBrief({ kind: "shop", size: "small", means, seed, upper, condition: "kept" }), g = p.floors.find(f => f.id === "ground"), m = g.rooms.find(r => /shopkeeper's main room/.test(r.label));
    assert.ok(m, `${means} ${seed} ${upper}: the main room`); const inM = q => q.x + q.w / 2 >= m.x && q.x + q.w / 2 <= m.x + m.w && q.y + q.h / 2 >= m.y && q.y + q.h / 2 <= m.y + m.h;
    assert.ok(g.pieces.some(q => q.kind === "hearth" && inM(q)), `${means} ${seed} ${upper}: its fire`); assert.ok(g.pieces.some(q => q.kind === "table" && inM(q)), `${means} ${seed} ${upper}: its table`); }
});
t("rv-4 every chimney on an upper floor has a stack under it on each floor below; a manor's master bedchamber has its one fire (V82-4)", () => {
  const ov = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  for (const kind of ["manor", "house", "inn", "smithy", "shop"]) for (const size of Object.keys(BSIZES)) for (const means of Object.keys(BMEANS)) for (let seed = 1; seed <= 3; seed++) for (const upper of [1, 2]) {
    let p; try { p = placeFromBrief({ kind, size, means, seed, upper, condition: "kept" }); } catch { continue; }
    for (const f of p.floors.filter(f => (f.elev ?? 0) > 0)) for (const c of f.pieces.filter(q => q.kind === "chimney"))
      for (const g of p.floors.filter(g => (g.elev ?? 0) >= 0 && (g.elev ?? 0) < f.elev)) assert.ok(g.pieces.some(q => q.kind === "chimney" && ov(q, c) > 0.05), `${kind} ${size} ${means} ${seed} ${upper}: ${c.id} on ${f.id} has no stack on ${g.id}`);
    if (kind === "manor") { const up = p.floors.find(f => f.id === "upper"), m = up.rooms.find(r => r.kit === "manormaster");
      assert.equal(up.pieces.filter(q => q.kind === "hearth" && q.x + q.w / 2 >= m.x && q.x + q.w / 2 <= m.x + m.w && q.y + q.h / 2 >= m.y && q.y + q.h / 2 <= m.y + m.h).length, 1, `${size} ${means} ${seed}: the master's one fire`); }
  }
});
/* ---------- 0.9.0: castles (castle.mjs) ---------- */
/* castles part 2, slice A: shared by cs-3 and cs-8 to cs-13 */
/** The 72 small forts (three means, kept, worn and abandoned, layouts 1 to 8), built once. */
/* (0.16.0: the rows of cells stand only in a large town's or a city's castle: `FORTS("largetown")`) */
const FORTS = (() => { const all = {}; return (settlement = "") => all[settlement] ??= Object.keys(BMEANS).flatMap(means => ["kept", "worn", "abandoned"].flatMap(condition => [1, 2, 3, 4, 5, 6, 7, 8].map(seed => { const brief = { kind: "castle", size: "small", means, condition, seed, ...(settlement ? { settlement } : {}) };
  return { tag: `${means} ${condition} ${seed}${settlement ? ` ${settlement}` : ""}`, brief, p: placeFromBrief(brief) }; }))); })();
/** Every square a token reaches on foot from outside the gate (the map's bottom edge in front of it), the gate's leaves open: through doors
    (locked ones too: a key opens them) and archways, up and down every flight and spiral (a stair's squares join its two levels). Off the
    ground a token stands only in a room. Returns a Set of "floor|x,y". */
function walkFrom(p) {
  const blocked = {}, roomAt2 = (f, x, y) => f.rooms.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  for (const f of p.floors) { const b = blocked[f.id] = new Set();
    for (const s of segments(f)) { if (["door", "gap", "stub"].includes(s.type) || (s.type === "portcullis" && s.opening?.open)) continue; const [x0, y0] = s.a, [x1, y1] = s.b;   /* (slice C: a raised portcullis passes) */
      if (Math.abs(y0 - y1) < 1e-6) for (let x = Math.min(x0, x1); x < Math.max(x0, x1) - 1e-6; x++) b.add(`h${Math.floor(x)},${y0}`);
      else for (let y = Math.min(y0, y1); y < Math.max(y0, y1) - 1e-6; y++) b.add(`v${x0},${Math.floor(y)}`); } }
  const ok = (f, x, y) => { if (x < 0 || y < 0 || x >= p.cols || y >= p.rows) return false; const r = roomAt2(f, x, y); return r ? !r.solid : (f.elev ?? 0) === 0; };
  const seen = new Set(), q = [], push = (f, x, y) => { const k = `${f.id}|${x},${y}`; if (!seen.has(k) && ok(f, x, y)) { seen.add(k); q.push([f, x, y]); } };
  push(p.floors.find(f => f.id === "ground"), p.castle.gate.x, p.rows - 1);
  while (q.length) {
    const [f, x, y] = q.pop(), b = blocked[f.id];
    for (const [dx, dy, e] of [[1, 0, `v${x + 1},${y}`], [-1, 0, `v${x},${y}`], [0, 1, `h${x},${y + 1}`], [0, -1, `h${x},${y}`]]) if (!b.has(e)) push(f, x + dx, y + dy);
    for (const st of p.stairs) if (x >= st.x && x < st.x + st.w && y >= st.y && y < st.y + st.h && (st.lower === f.id || st.upper === f.id)) {
      const to = p.floors.find(g => g.id === (st.lower === f.id ? st.upper : st.lower)); for (let i = st.x; i < st.x + st.w; i++) for (let j = st.y; j < st.y + st.h; j++) push(to, i, j); }
    /* (0.16.0: a hatch over a pit, a ladder let down through it) */
    for (const t of f.pieces.filter(t => t.over?.floor && inB({ x: Math.floor(t.x), y: Math.floor(t.y), w: 1, h: 1 }, x, y))) push(p.floors.find(g => g.id === t.over.floor), x, y);
  }
  return seen;
}
const keepOf = p => p.buildings.find(b => b.id === "keep");
t("cs-1 every small fort is sound: every floor passes the checks, every room but the wall's stone is reached, the walk is one ring with the stair's bay", () => {
  for (const means of Object.keys(BMEANS)) for (const condition of ["kept", "worn", "abandoned"]) for (let seed = 1; seed <= 8; seed++) {
    const p = placeFromBrief({ kind: "castle", size: "small", means, condition, seed }), tag = `${means} ${condition} ${seed}`;
    /* castles part 2 (slice A): five levels, the ground first (cs-8) */
    assert.equal(p.site, "castle", tag); assert.deepEqual(p.floors.map(f => f.id), ["ground", "upper", "top", "fourth"], tag);   /* (0.16.0: no cells under a castle out in the country) */
    for (const f of p.floors) assert.deepEqual(problems(p, f), [], `${tag} ${f.id}`);
    assert.deepEqual(furnishProblems(p), [], tag); assert.deepEqual(briefProblems(p), [], tag);
    const top = p.floors.find(f => f.id === "top"), walk = top.rooms.filter(r => r.purpose === "walk");
    assert.equal(walk.length, 5, `${tag}: four stretches and the stair's bay`);
    /* the walk's outer edge is a parapet all round; its inner edge drops (an edge wall), except where the keep's own parapet stands */
    const O = p.castle.outer; for (const w of top.walls.filter(w => !w.bld && [w.a, w.b].every(q => q[0] === O.x || q[0] === O.x + O.w || q[1] === O.y || q[1] === O.y + O.h))) assert.equal(w.kind, "parapet", tag);
    assert.ok(top.walls.some(w => w.kind === "edge"), tag);
    /* the curtain's stone: solid on the ground and the storey above, over the gate too above */
    assert.ok(p.floors[0].rooms.filter(r => r.solid).length >= 5 && p.floors.find(f => f.id === "upper").rooms.filter(r => r.solid && !r.ring).length === 4, tag);
  }
});
t("cs-2 the gate: a pair of leaves at the outer face, an open arch at the inner, the road out to the map's edge; no building's door onto the wall; the stair's foot clear of the passage", () => {
  for (let seed = 1; seed <= 12; seed++) {
    const p = placeFromBrief({ kind: "castle", size: "small", means: "comfortable", seed }), g = p.floors[0], G = p.castle.gate, O = p.castle.outer, I = p.castle.inner;
    const leaves = g.openings.filter(o => o.pair === "gate");
    assert.equal(leaves.length, 2, `${seed}`); for (const o of leaves) assert.ok(o.a[1] === O.y + O.h && o.b[1] === O.y + O.h && o.front, `${seed}`);
    assert.ok(g.openings.some(o => o.kind === "gap" && o.a[1] === I.y + I.h), `${seed}: the inner arch`);
    assert.ok(p.yard.paths.some(r => r.y === p.rows - 1 && r.x <= G.x && r.x + r.w >= G.x + 2), `${seed}: the road at the map's edge`);
    /* every building door opens into the ward, not into the curtain */
    for (const o of g.openings.filter(o => o.kind === "door" && o.bld)) for (const k of edgeSquares(o)) { const [x, y] = k.split(",").map(Number); assert.ok(!g.rooms.some(r => r.solid && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h), `${seed}: ${o.label}`); }
    const foot = g.pieces.find(q => q.stair === "wall-stair-1"), fx = foot.face === "w" ? foot.x - 1 : foot.x + foot.w;
    assert.ok(Math.min(Math.abs(fx - G.x), Math.abs(fx - (G.x + G.w - 1))) >= GATE_CLEAR, `${seed}: the stair's foot ${fx} by the gate ${G.x}`);
    /* no window or arrow slit looks into the wall's stone, on any floor */
    for (const f of p.floors) for (const o of f.openings.filter(o => o.kind === "window")) assert.ok(!(o.a[0] === o.b[0] ? [I.x, I.x + I.w].includes(o.a[0]) : [I.y, I.y + I.h].includes(o.a[1])), `${seed} ${f.id}: a window on the wall's face`);
    /* the well in the open ward */
    const well = g.pieces.find(q => q.kind === "well"); assert.ok(well && well.x > I.x && well.y > I.y && well.x + well.w < I.x + I.w && well.y + well.h < I.y + I.h, `${seed}: the well`);
  }
});
t("cs-3 a castle is painted building by building unless asked one picture a floor; its upper levels are framed a building at a time and never frame the wall; every building has its culling floors", () => {
  const one = placeFromBrief({ kind: "castle", size: "small", means: "grand", seed: 2, frames: false }), both = placeFromBrief({ kind: "castle", size: "small", means: "grand", seed: 2 });   /* building by building is the default (Fable review 21) */
  assert.equal(framesOf(one, one.floors[0]).length, 0); assert.equal(framesOf(both, both.floors[0]).length, one.buildings.length);
  const ups = one.floors.filter(f => (f.elev ?? 0) > 0);
  for (const f of ups) { const Rs = framesOf(one, f);
    /* Fable review 24 (A1-1): the tower tops are laid on the walk level's finished painting: only the keep's roof is framed there */
    if (f.on) { assert.equal(f.on, "top", f.id); assert.deepEqual(Rs.map(R => R.bld), ["keep"], f.id); assert.equal((f.roofs ?? []).length, 0, f.id); continue; }
    /* (castles part 3, run 2: the lean-tos' roofs are laid from the roof sheet, no frames: the keep and the gate's wall top) */
    assert.equal(Rs.length, one.buildings.length + 1 - sheetRoofs(one, f).length, f.id); assert.equal(sheetRoofs(one, f).length, one.buildings.length - 1, f.id); assert.ok(Rs.every(R => R.bld != null), f.id); assert.ok(Rs.some(R => R.bld === "gate" && R.flat && R.box), `${f.id}: the walk over the gate framed (C1-1)`); }
  assert.ok(paintCount(one).least < paintCount(both).least);
  const c = cullingFloors(one);
  for (const b of one.buildings) assert.ok(c.some(q => q.bld === b.id && q.elev === 10), b.id);
  assert.ok(c.some(q => q.bld === "keep" && q.elev === 20) && c.some(q => q.bld === "keep" && q.elev === 30) && !c.some(q => q.elev > 30));   /* castles part 2: the keep a storey above the curtain (cs-12) */
  assert.ok(c.some(q => q.bld === "gate" && q.elev === 10 && q.x === one.castle.gate.x), "the gate passage hidden from the walk (review R9)");
  /* review R6: a framed keep on an upper level is told it is the keep, not the whole wall walk */
  for (const f of ups) for (const R of framesOf(one, f).filter(R => R.bld === "keep")) { const v = framed(one, f, R); assert.ok(!/wall walk of|top of the solid curtain/.test(paintPrompt(v.place, forPainter(v.floor)).split("\n")[0]), f.id); }
  /* review R1: both mirror sides occur for each means */
  for (const means of Object.keys(BMEANS)) { const sides = new Set([1, 2, 3, 4, 5, 6, 7, 8].map(seed => { const q = placeFromBrief({ kind: "castle", size: "small", means, seed }); return q.buildings.find(b => b.id === "stable").box.x < q.cols / 2; })); assert.equal(sides.size, 2, means); }
  for (const f of one.floors) for (const R of framesOf(one, f)) { const v = framed(one, f, R); assert.ok(paintPrompt(v.place, forPainter(v.floor)).length <= 8000, `${f.id} ${R.bld}`); }
  assert.ok(paintPrompt(one, one.floors[0]).length <= 8000, "the whole ground floor's prompt");
  /* castles part 2 (slice A): every prompt of every level of the 72 forts (each frame's, and each whole floor's) within what the bridge takes */
  for (const fort of FORTS()) for (const f of fort.p.floors) {
    for (const R of framesOf(fort.p, f)) { const v = framed(fort.p, forPainter(f), R); assert.ok(paintPrompt(v.place, forPainter(v.floor)).length <= PROMPT_MAX, `${fort.tag} ${f.id} ${R.bld}`); }
    /* the whole ground is asked only with frames: false, and some grand forts' whole ground ran a few hundred over before slice A too (open item in castle.md): the other levels whole */
    if (f.id !== "ground") assert.ok(paintPrompt(fort.p, forPainter(f)).length <= PROMPT_MAX, `${fort.tag} ${f.id} whole`); }
  /* Fable review 22 (C3-4): the stable's trough whole inside one ground frame (a piece cut by a frame's edge went unpainted) */
  for (const means of Object.keys(BMEANS)) for (const seed of [1, 2, 3, 4]) { const q = placeFromBrief({ kind: "castle", size: "small", means, seed }), tr = q.floors[0].pieces.find(p => p.kind === "trough");
    assert.ok(tr && framesOf(q, q.floors[0]).some(R => tr.x >= R.x && tr.y >= R.y && tr.x + tr.w <= R.x + R.w && tr.y + tr.h <= R.y + R.h), `${means} ${seed}`); }
  /* (C3-6) the armoury's racks, stand and chest say which wall they stand against; (C3-1, C3-5) both slopes of a roof; the gate's top is the walk */
  const keepR = framesOf(both, both.floors[0]).find(R => R.bld === "keep"), kv = framed(both, both.floors[0], keepR), kp = paintPrompt(kv.place, forPainter(kv.floor));
  assert.match(kp, /a tall rack of spears and halberds, against the (left|right|top|bottom) wall/);
  const up = both.floors.find(f => f.id === "upper"), roofR = framesOf(both, up).find(R => R.roof && !R.flat), gateR = framesOf(both, up).find(R => R.flat);
  /* castles part 3, run 2: a castle's pitched roofs are laid from the roof sheet, so no frame of their own (cs-40); the gate's flat top still is one */
  const gv = framed(both, up, gateR);
  assert.equal(roofR, undefined, "no pitched roof frame on a castle"); assert.match(surroundPrompt(gv.place, forPainter(gv.floor)), /the very same walk/);
});
t("cs-4 (V82-2, MG-4) a painting refused by the hourly limit is asked again as it was: its building's frame and its edit kept", () => {
  const fixAsk = { src: "a.png", spots: [{ words: "x" }], missing: [] };
  const a = retryArgs({ floor: "upper", fi: 2, round: 2, first: { path: "p" }, fixAsk, size: "1K", queue: "q", seq: 1 });
  assert.equal(a.floor, "upper"); assert.equal(a.opts.fi, 2); assert.equal(a.opts.round, 2); assert.deepEqual(a.opts.fix, fixAsk); assert.equal(a.opts.queue, "q"); assert.deepEqual(a.opts.first, { path: "p" });
  const s = retryArgs({ stairs: "st", attempt: 2, size: "2K" }); assert.equal(s.stairs, "st"); assert.equal(s.opts.attempt, 2);
  assert.equal(retryArgs({ floor: "ground", size: "1K" }).opts.fi, 0);
});

/* ---------- castles part 2, slice A: the fifth level, spiral stairs, the keep a storey above the curtain, the cells ---------- */
t("cs-8 (castles part 2, A) every small fort has its levels named for the GM, the cells' too in a large town; every room on every level, the cells and the keep's roof too, is reached on foot from outside the gate", () => {
  for (const { tag, p, brief } of [...FORTS(), ...FORTS("largetown")]) { const cells = !!brief.settlement;
    assert.deepEqual(p.floors.map(f => [f.id, f.name, f.elev]), [["ground", "Ground", 0], ...(cells ? [["cellar", "Cells", -10]] : []), ["upper", "First storey", 10], ["top", "Wall walk", 20], ["fourth", "Tower tops", 30]], tag);
    assert.equal(p.floors[0].id, "ground", `${tag}: the ground first (castle.mjs reads it as floors[0])`);
    assert.deepEqual([...keepOf(p).floors].sort(), [...(cells ? ["cellar"] : []), "fourth", "ground", "top", "upper"], tag);
    const seen = walkFrom(p);
    for (const f of p.floors) for (const r of f.rooms.filter(r => !r.solid)) {
      let hit = false; for (let x = r.x; x < r.x + r.w && !hit; x++) for (let y = r.y; y < r.y + r.h && !hit; y++) hit = seen.has(`${f.id}|${x},${y}`);
      assert.ok(hit, `${tag}: ${r.label} on the ${f.name} isn't reached on foot from the gate`); }
    /* only the keep reaches below the ground and above the walk */
    for (const f of p.floors.filter(f => f.id === "cellar" || f.id === "fourth")) assert.ok(f.rooms.every(r => r.bld === "keep"), `${tag} ${f.id}`);
  }
});
t("cs-9 (castles part 2, A) the keep's one spiral stair: the same 2 by 2 squares on every level, one stair entry a storey, clear of every piece with the squares before its open side, no slit behind it, no close-up sheet", () => {
  for (const { tag, p, brief } of [...FORTS(), ...FORTS("largetown")]) { const cells = !!brief.settlement;
    const K = ((b, T) => ({ x: b.x + T, y: b.y + T, w: b.w - 2 * T, h: b.h - 2 * T }))(keepOf(p).box, keepOf(p).wall), mine = p.stairs.filter(s => s.bld === "keep");
    assert.equal(mine.length, cells ? 4 : 3, tag); assert.ok(mine.every(s => s.spiral && s.w === 2 && s.h === 2 && s.x === mine[0].x && s.y === mine[0].y), `${tag}: one block`);
    assert.deepEqual(mine.map(s => [s.lower, s.upper]), [...(cells ? [["cellar", "ground"]] : []), ["ground", "upper"], ["upper", "top"], ["top", "fourth"]], tag);
    const S = mine[0], corner = (S.x === K.x || S.x + 2 === K.x + K.w) && (S.y === K.y || S.y + 2 === K.y + K.h); assert.ok(corner, `${tag}: in a corner of the keep`);
    const front = stairEnd({ x: S.x, y: S.y, w: 2, h: 2, face: S.footFace }), zone = { x: Math.min(S.x, front.x), y: Math.min(S.y, front.y), w: Math.max(S.x + 2, front.x + front.w) - Math.min(S.x, front.x), h: Math.max(S.y + 2, front.y + front.h) - Math.min(S.y, front.y) };
    const hit = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.02 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.02;
    for (const f of p.floors) {
      const sp = f.pieces.filter(q => q.spiral); assert.equal(sp.length, 1, `${tag} ${f.id}: one spiral piece`);
      assert.ok(Math.abs(sp[0].x - S.x - 0.04) < 1e-6 && Math.abs(sp[0].y - S.y - 0.04) < 1e-6 && sp[0].face === S.footFace && sp[0].kind === "spiral", `${tag} ${f.id}: the same squares`);
      for (const q of standing(f).filter(q => !q.spiral)) assert.ok(!hit(q, zone), `${tag} ${f.id}: ${q.label} stands on the spiral or before its open side`);
      for (const o of f.openings.filter(o => o.kind === "window")) assert.ok(!edgeSquares(o).some(k => { const [x, y] = k.split(",").map(Number); return x >= S.x && x < S.x + 2 && y >= S.y && y < S.y + 2; }), `${tag} ${f.id}: a slit behind the spiral`);
      /* painted in its floor as a named piece: the painter's floor keeps it, and nothing is kept back for a sheet */
      assert.ok(forPainter(f).pieces.some(q => q.spiral), `${tag} ${f.id}`); assert.ok(!(forPainter(f).later ?? []).some(b => Math.abs(b.x - sp[0].x) < 0.1 && Math.abs(b.y - sp[0].y) < 0.1), `${tag} ${f.id}`);
    }
    assert.equal(p.floors.find(f => f.id === "fourth").pieces.find(q => q.spiral).label, "a small stone stair turret with a door, over the head of the spiral stair", tag);
    assert.equal(paintCount(p).flights, 2, `${tag}: only the wall stair's two flights get a close-up sheet`);
    assert.ok(!p.stairs.some(s => s.bld === "keep" && !s.spiral), `${tag}: no straight flight in the keep`);
  }
});
t("cs-10 (castles part 2, A) the keep a storey above the curtain: the first storey all bunks, the walk's level the watch room and the captain's room with a stout door onto the back wall's walk, the open roof at 30 ft", () => {
  for (const { tag, p } of FORTS()) {
    const lv = id => p.floors.find(f => f.id === id), mine = (f, x) => x.bld === "keep" && !x.ring;
    assert.deepEqual(lv("upper").rooms.filter(r => mine(0, r)).map(r => r.purpose), ["bunkroom"], tag);
    /* Fable review 24 (A1-3): the rows run the full length of both long walls: each long wall's row reaches within a pitch and a half of
       both its ends, or of the square before the spiral's open side */
    const bk = lv("upper").rooms.find(r => r.bld === "keep" && r.purpose === "bunkroom"), bunks = lv("upper").pieces.filter(q => q.bld === "keep" && q.kind === "bunk");
    assert.ok(bunks.length >= 9, `${tag}: ${bunks.length} bunks`);
    const ew = bunks[0].h < bunks[0].w, sp = lv("upper").pieces.find(q => q.spiral);
    for (const side of [0, 1]) { const row = bunks.filter(q => ew ? (side ? q.x > bk.x + bk.w / 2 : q.x < bk.x + bk.w / 2) : (side ? q.y > bk.y + bk.h / 2 : q.y < bk.y + bk.h / 2));
      assert.ok(row.length >= 4, `${tag}: a row of ${row.length}`);
      const lo = ew ? bk.y : bk.x, hi = ew ? bk.y + bk.h : bk.x + bk.w, a = Math.min(...row.map(q => ew ? q.y : q.x)), b = Math.max(...row.map(q => ew ? q.y + q.h : q.x + q.w));
      const spOn = sp && (ew ? Math.abs(sp.x + sp.w / 2 - (side ? bk.x + bk.w : bk.x)) < 2 : Math.abs(sp.y + sp.h / 2 - (side ? bk.y + bk.h : bk.y)) < 2), sLo = spOn ? (ew ? sp.y : sp.x) : hi, sHi = spOn ? (ew ? sp.y + sp.h : sp.x + sp.w) : lo;
      assert.ok(a - lo <= 3.75 || (spOn && a - sHi <= 4.75), `${tag}: a row starts ${a - lo} in`); assert.ok(hi - b <= 3.75 || (spOn && sLo - b <= 4.75), `${tag}: a row stops ${hi - b} short`); }
    const top = lv("top"), rs = top.rooms.filter(r => mine(0, r));
    assert.deepEqual(rs.map(r => r.kit).sort(), ["captain", "watchroom", "watchstore"], tag);
    /* Fable review 24 (A1-2): no corridor for a captain, no hall round a lone table: the captain's room five or more wide and seven deep at
       most where the keep is deeper; the watch room seats its watch at a table with benches and keeps its arms, bolts, brazier and cloaks */
    const cap = rs.find(r => r.kit === "captain"), wr = rs.find(r => r.kit === "watchroom");
    assert.ok(Math.min(cap.w, cap.h) >= 5 && Math.min(cap.w, cap.h) <= 6 && Math.max(cap.w, cap.h) <= 10, `${tag}: the captain's room ${cap.w} by ${cap.h}`);
    assert.ok(wr.w <= Math.ceil(keepOf(p).box.w / 2) + 2, `${tag}: the watch room ${wr.w} wide`);
    const inW = q => q.x + q.w / 2 > wr.x && q.x + q.w / 2 < wr.x + wr.w && q.y + q.h / 2 > wr.y && q.y + q.h / 2 < wr.y + wr.h, wp = top.pieces.filter(inW);
    assert.ok(wp.some(q => q.kind === "table") && wp.filter(q => q.kind === "bench" && q.part).length === 2, `${tag}: the watch's table and its benches`);
    for (const k of ["brazier", "rack", "barrel", "pegs"]) assert.ok(wp.some(q => q.kind === k), `${tag}: the watch room's ${k}`);
    assert.equal(wp.filter(q => q.kind === "rack").length >= 2, true, `${tag}: two racks of arms`);
    const out = top.openings.filter(o => o.bld === "keep" && o.walk); assert.equal(out.length, 1, tag);
    const sq = edgeSquares(out[0]).map(k => k.split(",").map(Number)), rAt = ([x, y]) => top.rooms.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
    assert.deepEqual(sq.map(rAt).map(r => r?.purpose).sort(), ["walk", "wallpass"], `${tag}: the watch room's door meets the walk by its passage through the wall`);
    assert.equal(out[0].a[1], keepOf(p).box.y, `${tag}: through the keep's back wall`); assert.equal(out[0].kind, "door");
    const f4 = lv("fourth"); assert.deepEqual(f4.rooms.filter(r => !r.ring).map(r => r.purpose), ["rooftop"], tag);
    /* Fable review 24 (A1-1, A1-4): the tower tops laid on the walk's painting; the keep's roof keeps its middle for the beacon, and stones
       and a second crate of bolts stand against the parapet facing the gate */
    assert.equal(f4.on, "top", tag); assert.equal((f4.roofs ?? []).length, 0, tag);
    const R4 = f4.rooms.find(r => r.purpose === "rooftop"), roofP = f4.pieces.filter(q => q.bld === "keep" && !q.spiral && q.kind !== "chimney");
    for (const id of ["roof-stones", "roof-bolts-2"]) { const q = roofP.find(x => x.id === `keep-${id}`); assert.ok(q && q.y + q.h >= R4.y + R4.h - 0.2, `${tag}: ${id} against the front parapet`); }
    for (const q of roofP.filter(x => x.id !== "keep-signal-brazier")) assert.ok(Math.min(q.x - R4.x, R4.x + R4.w - q.x - q.w, q.y - R4.y, R4.y + R4.h - q.y - q.h) < 0.3, `${tag}: ${q.label} stands in the roof's middle`); assert.ok(f4.walls.filter(w => w.bld === "keep").every(w => w.kind === "parapet"), tag);
    assert.ok(!top.rooms.some(r => r.purpose === "rooftop") && !lv("upper").rooms.some(r => r.kit === "captain"), `${tag}: the captain moved up, the roof up a storey`);
    /* the levels the GM sees on: the walk and the keep's storeys above the ward, never the cells */
    const up = floorsUp(p), seen = i => levelsSeen(up, i).map(g => g.id);
    assert.deepEqual(up.map((_, i) => seen(i)), [[], ["ground"], ["ground", "upper"], ["ground", "upper", "top"]], tag);
  }
});
t("cs-11 (castles part 2, A) the cells under the keep: a guard passage from the spiral, two barred cells of 2 by 2 each opening only onto it (locked, seen through), the strongroom at the far end behind a solid locked door, lit only by the guard's lantern", () => {
  const S = { EDGE_SENSE_TYPES: { NONE: 0, NORMAL: 20, LIMITED: 10 }, WALL_MOVEMENT_TYPES: { NONE: 0, NORMAL: 20 }, WALL_DOOR_TYPES: { NONE: 0, DOOR: 1 }, WALL_DOOR_STATES: { CLOSED: 0, OPEN: 1, LOCKED: 2 } };
  for (const { tag, p, brief } of FORTS("largetown")) {
    const c = p.floors.find(f => f.id === "cellar"), passage = c.rooms.find(r => r.kit === "cellguard"), cells = c.rooms.filter(r => r.purpose === "cell"), strong = c.rooms.find(r => r.kit === "strongroom");
    assert.equal(c.outside, "earth", tag); assert.ok(passage && strong, tag); assert.equal(cells.length, 2, tag); assert.equal(c.rooms.filter(r => !r.ring).length, 4, tag);
    const rAt = ([x, y]) => c.rooms.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
    for (const cell of cells) {
      assert.ok(cell.w === 2 && cell.h === 2, tag);
      const ds = c.openings.filter(o => o.kind === "door" && edgeSquares(o).map(k => rAt(k.split(",").map(Number))).includes(cell));
      assert.equal(ds.length, 1, `${tag}: ${cell.label} has one door`); assert.ok(ds[0].bars && !!ds[0].locked === (brief.condition !== "abandoned"), tag);   /* (0.11.1: nobody is left to keep a left castle's locked) */
      assert.ok(edgeSquares(ds[0]).map(k => rAt(k.split(",").map(Number))).includes(passage), `${tag}: ${cell.label} opens onto the passage, never through another cell`);
      const inC = q => q.x + q.w / 2 > cell.x && q.x + q.w / 2 < cell.x + cell.w && q.y + q.h / 2 > cell.y && q.y + q.h / 2 < cell.y + cell.h;
      for (const k of ["straw", "bucket", "ring"]) assert.ok(c.pieces.some(q => q.kind === k && inC(q)), `${tag}: ${cell.label} has its ${k}`);
      const w = foundryWalls(c, { px: 100, ox: 0, oy: 0, S, scope: "x", gen: "cellar" }).find(x => x.door && Math.abs(x.c[0] - ds[0].a[0] * 100) < 1 && Math.abs(x.c[1] - ds[0].a[1] * 100) < 1 || x.door && Math.abs(x.c[2] - ds[0].a[0] * 100) < 1 && Math.abs(x.c[3] - ds[0].a[1] * 100) < 1);
      assert.ok(w && w.ds === (brief.condition === "abandoned" ? 0 : 2) && w.sight === 0 && w.move === 20, `${tag}: a barred door is locked (shut only, in a castle left for years) and seen through`);
    }
    const sd = c.openings.filter(o => o.kind === "door" && edgeSquares(o).map(k => rAt(k.split(",").map(Number))).includes(strong));
    assert.equal(sd.length, 1, tag); assert.ok(!!sd[0].locked === (brief.condition !== "abandoned") && !sd[0].bars, tag);
    const sp = c.pieces.find(q => q.spiral), d = r => Math.hypot(r.x + r.w / 2 - sp.x - 1, r.y + r.h / 2 - sp.y - 1);
    assert.ok(cells.every(r => d(r) < d(strong)), `${tag}: the strongroom at the passage's far end from the stair`);
    assert.ok(sp.x >= passage.x && sp.x + sp.w <= passage.x + passage.w && sp.y >= passage.y && sp.y + sp.h <= passage.y + passage.h, `${tag}: the spiral comes down into the passage`);
    const lived = brief.condition !== "abandoned";
    assert.deepEqual(c.lights.map(l => c.pieces.find(q => q.id === l.fixture)?.label), lived ? ["the guard's lantern hung on an iron bracket on the wall"] : [], `${tag}: lit only by the guard's lantern`);
    assert.equal(c.pieces.find(q => q.id === "keep-cg-lantern")?.kind, "lantern", `${tag}: a lantern, not pegs (Fable review 24, A1-5)`);
    for (const k of ["table", "stool"]) assert.ok(c.pieces.some(q => q.kind === k && q.bld === "keep" && q.x >= passage.x && q.x < passage.x + passage.w && q.y >= passage.y && q.y < passage.y + passage.h), `${tag}: the guard's ${k}`);
    assert.ok(c.pieces.filter(q => q.kind === "chest" && q.x >= strong.x && q.x < strong.x + strong.w && q.y >= strong.y && q.y < strong.y + strong.h).length >= 2 && c.pieces.some(q => q.kind === "rack" && q.x >= strong.x && q.x < strong.x + strong.w), `${tag}: the strongroom's chests and arms`);
  }
});
t("cs-12 (castles part 2, A) the culling floors with the taller keep: the keep at 10, 20 and 30 feet (up to its open roof's own floor, never over it), each lean-to and the gate passage at 10, none higher", () => {
  for (const { tag, p } of FORTS()) {
    const c = cullingFloors(p), at = id => c.filter(q => q.bld === id).map(q => q.elev);
    assert.deepEqual(at("keep"), [10, 20, 30], tag);
    for (const b of p.buildings.filter(b => b.id !== "keep")) assert.deepEqual(at(b.id), [10], `${tag} ${b.id}`);
    assert.deepEqual(at("gate"), [10], tag); assert.ok(!c.some(q => q.elev > 30), tag);
    for (const q of c.filter(q => q.bld === "keep")) assert.deepEqual([q.x, q.y, q.w, q.h], [keepOf(p).box.x, keepOf(p).box.y, keepOf(p).box.w, keepOf(p).box.h], tag);
  }
});
t("cs-13 (castles part 2, A) the fifth level touches nothing else: every other kind's places byte for byte as before (a sample of the identity sweep's baseline; the whole sweep is tools/review/baseline.mjs check), and the small fort's ward in the same places (painted building by building, all but its trough and privy: castles part 3, run 3)", () => {
  const base = JSON.parse(readFileSync(new URL("../review/baseline-before-castles-a.json", import.meta.url), "utf8"));
  /* (0.9.2: a roof names its form and every prompt its setting and signs of use, by design, so the other kinds are held to a baseline
     written from 0.9.2; the sweep that joins the two found every place and frame the same as in 0.9.1 once `form` is left out; 0.10.0: from 0.10.0, which differs from it only in "a heap of hay" for "a stack of hay") */
  /* (0.11.1, bug check 10 and MG-21: a temple's, a tower's and a crypt's lights changed, so places are held to 0.11.1's; the painter's words to 0.10.0's still) */
  /* (0.14.0: what the walls, roofs and windows are of changed every place's words; the places themselves are still 0.11.1's, those facts aside; 0.15.0
     moved the places too: paths, pillars, pews, stacks and a spillway, so both were held to its own; 0.16.0: towers, castles and the yards of
     some keeps moved for their solid walls, the rest as 0.15.0 left it: held to 0.16.0's, the small fort's ward too, painted as one picture) */
  const was = JSON.parse(readFileSync(new URL("../review/baseline-0.21.0.json", import.meta.url), "utf8")), now = was;   /* (0.18.0: houses, farms and millers' houses are ranges now and hay stands in sheaves; every other kind was compared with 0.17.0 and is the same but for that word) */
  let same = 0, wards = 0;
  /* (castles part 2, slice B: the medium and large castles are built now, so only the small fort's ward is held to the baseline) */
  for (const b of idBriefs().filter(b => (b.kind === "castle" && b.size === "small") || (b.kind !== "castle" && b.kind !== "keep" && b.seed === 1 && ["kept", "tended"].includes(b.condition)))) {
    const k = JSON.stringify(b), o = base[k] || was[k], h = idHash(b); assert.ok(o, k);
    /* (castles part 3, run 3, ledger L28-2: on a ground painted building by building the trough and the privy stand where the frames lay
       them whole; the fort painted one picture a floor keeps the ward as it was, and the framed one differs from it in those two only) */
    if (b.kind === "castle") { const one = placeFromBrief({ ...b, frames: false }), two = placeFromBrief(b), moved = new Set(["yard-stable-trough", "yard-privy"]);
      assert.equal(idHash({ ...b, frames: false }).ward, was[k].one, `${k}: the fort's ward (lean-tos, gate, wall stair, dressing, paths) moved`);
      const strip = p => { const w = idWard(p); return JSON.stringify({ ...w, pieces: w.pieces.filter(q => !moved.has(q.id)) }); };
      assert.equal(strip(two), strip(one), `${k}: the framed fort's ward differs from the one-picture fort's in more than the trough and the privy`); wards++; continue; }
    assert.equal(h.prompts, was[k].prompts, `${k}: the painter's words changed`); assert.equal(h.place, now[k].place, `${k}: changed`); same++;
  }
  assert.ok(same > 150 && wards >= 18, `${same} places, ${wards} wards`);
});
/* ---------- castles part 2, slice B: the ward for medium and large ---------- */
/** The 144 medium and large castles (two sizes, three means, kept, worn and abandoned, layouts 1 to 8), built once. */
const inB = (B, x, y) => x >= B.x && x < B.x + B.w && y >= B.y && y < B.y + B.h;
const BIGS = (() => { let all = null; return () => all ??= ["medium", "large"].flatMap(size => Object.keys(BMEANS).flatMap(means => ["kept", "worn", "abandoned"].flatMap(condition => [1, 2, 3, 4, 5, 6, 7, 8].map(seed => ({ tag: `${size} ${means} ${condition} ${seed}`, size, brief: { kind: "castle", size, means, condition, seed }, p: placeFromBrief({ kind: "castle", size, means, condition, seed }) }))))); })();
/* (0.16.0: the ones with a row of cells stand in a large town) */
const JAILS = (() => { let all = null; return () => all ??= ["medium", "large"].flatMap(size => Object.keys(BMEANS).flatMap(means => ["kept", "abandoned"].flatMap(condition => [1, 2].map(seed => { const brief = { kind: "castle", size, means, condition, seed, settlement: "largetown" }; return { tag: `${size} ${means} ${condition} ${seed} largetown`, size, brief, p: placeFromBrief(brief) }; })))); })();
/* (0.16.0: a strong part's own box, its ring of solid stone left off) */
const insideOf = (b, size) => { const T = b.type === "walltower" ? WALLS.walltower : b.type === "gatehouse" ? WALLS.gatehouse : WALLS.keep[size], B = b.box; return { x: B.x + T, y: B.y + T, w: B.w - 2 * T, h: B.h - 2 * T }; };
const hitsB = (a, b, m = 0) => a.x < b.x + b.w + m - 1e-6 && b.x < a.x + a.w + m - 1e-6 && a.y < b.y + b.h + m - 1e-6 && b.y < a.y + a.h + m - 1e-6;
const gapB = (a, b) => Math.hypot(Math.max(0, b.x - a.x - a.w, a.x - b.x - b.w), Math.max(0, b.y - a.y - a.h, a.y - b.y - b.h));
t("cs-16 (castles part 2, B) every medium and large castle is sound: every floor passes the checks, five levels, every room on every level reached on foot from outside the gate, every frame's prompt within what the bridge takes, the map within its size", () => {
  for (const { tag, p, size } of BIGS()) {
    /* (0.16.0: a great castle has its pit under the strong room, a medium one out in the country nothing below ground) */
    assert.deepEqual(p.floors.map(f => f.id), ["ground", ...(size === "large" ? ["cellar"] : []), "upper", "top", "fourth"], tag);
    for (const f of p.floors) assert.deepEqual(problems(p, f), [], `${tag} ${f.id}`);
    assert.deepEqual(furnishProblems(p), [], tag); assert.deepEqual(briefProblems(p), [], tag);
    const seen = walkFrom(p);
    for (const f of p.floors) for (const r of f.rooms.filter(r => !r.solid)) {
      let hit = false; for (let x = r.x; x < r.x + r.w && !hit; x++) for (let y = r.y; y < r.y + r.h && !hit; y++) hit = seen.has(`${f.id}|${x},${y}`);
      assert.ok(hit, `${tag}: ${r.label} on the ${f.name} isn't reached on foot from the gate`); }
    for (const f of p.floors) for (const R of framesOf(p, f)) { const v = framed(p, forPainter(f), R); assert.ok(paintPrompt(v.place, forPainter(v.floor)).length <= PROMPT_MAX, `${tag} ${f.id} ${R.bld}`); }
    const most = { medium: [72, 66], large: [84, 88] }[size]; assert.ok(p.cols <= most[0] && p.rows <= most[1], `${tag}: ${p.cols} by ${p.rows}`);
    assert.ok(p.buildings.filter(b => b.type !== "walltower" && b.type !== "gatehouse").every(b => b.box.x >= p.castle.inner.x && b.box.x + b.box.w <= p.castle.inner.x + p.castle.inner.w), tag);
  }
  /* the dialog and "describe it" offer the castle's sizes; the hall and the outbuildings stay out of both */
  assert.ok(!("hall" in BKINDS) && !("barracks" in BKINDS), "hidden kinds"); assert.match(BKINDS.castle.label, /medium a castle, large a great castle/);
  assert.equal(normalBrief({ kind: "hall", size: "medium", seed: 1 }).kind, "hall", "a hidden kind builds alone for the castle");
});
t("cs-17 (castles part 2, B; part 4, slice C) the ward's layout: the kitchen opens onto the hall (at large through the screens passage), the smithy and the stable in different columns at large and at medium the service side in order down one side curtain (storehouse, smithy, stable toward the gate), every building door onto two clear squares of ward, the gate's ward face clear, the muster ground free, the wall stairs where they belong", () => {
  for (const { tag, p, size } of BIGS().filter(c => c.brief.condition !== "worn")) {
    const g = p.floors[0], I = p.castle.inner, G = p.castle.gate, box = id => p.buildings.find(b => b.id === id).box;
    /* the kitchen to the hall: one door at medium; at large kitchen, passage, screens passage, hall */
    const hr = g.rooms.filter(r => r.bld === "hall"), rIn = ([x, y]) => hr.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
    const links = g.openings.filter(o => o.bld === "hall" && o.kind !== "window").map(o => edgeSquares(o).map(k => rIn(k.split(",").map(Number)))).filter(([a, b]) => a && b && a !== b);
    const kitchen = hr.find(r => r.purpose === "kitchen"), hall = hr.find(r => r.purpose === "greathall"), steps = new Map([[kitchen, 0]]), q = [kitchen];
    while (q.length) { const r = q.shift(); for (const [a, b] of links) for (const [x, y] of [[a, b], [b, a]]) if (x === r && !steps.has(y) && (y === hall || y.purpose === "corridor")) { steps.set(y, steps.get(r) + 1); q.push(y); } }
    assert.equal(steps.get(hall), size === "medium" ? 1 : 3, `${tag}: the kitchen to the hall`);
    /* the smithy away from the stable's hay */
    const mid = I.x + I.w / 2, side = b => b.x + b.w / 2 < mid;
    if (size === "medium") { const sv = ["store", "smithy", "stable"].map(box), wall = b => b.x === I.x ? "w" : b.x + b.w === I.x + I.w ? "e" : null;   /* (part 4, slice C, L33-6) */
      assert.ok(sv[0].y < sv[1].y && sv[1].y < sv[2].y && wall(sv[0]) && sv.every(b => wall(b) === wall(sv[0])), `${tag}: the service side's order`); }
    /* (castles part 4, slice G: the great castle's two free columns are gone; its two wards are cs-50's) */
    else if (!p.castle.wards) assert.notEqual(side(box("smithy")), side(box("stable")), `${tag}: the smithy and the stable`);
    /* every building door: the two squares straight out are open ward (never the curtain, another building or a one-square gap) */
    for (const o of g.openings.filter(o => o.kind === "door" && o.bld && !["walltower", "gatehouse"].includes(p.buildings.find(b => b.id === o.bld)?.type))) {   /* (slice C: the works' doors in cs-26) */
      const B = box(o.bld), sq = edgeSquares(o).map(k => k.split(",").map(Number)).find(([x, y]) => !(x >= B.x && x < B.x + B.w && y >= B.y && y < B.y + B.h));
      if (!sq) continue;   /* (a door between two of its rooms) */
      const h = o.a[1] === o.b[1], d = h ? [0, sq[1] < B.y ? -1 : 1] : [sq[0] < B.x ? -1 : 1, 0];
      for (const k of [0, 1]) { const x = sq[0] + d[0] * k, y = sq[1] + d[1] * k;
        assert.ok(x >= I.x && x < I.x + I.w && y >= I.y && y < I.y + I.h && !p.buildings.some(b => x >= b.box.x && x < b.box.x + b.box.w && y >= b.box.y && y < b.box.y + b.box.h), `${tag}: ${o.label} (${o.bld}) faces ${x},${y}`); } }
    /* nothing but paths, the torches and the wall stair within three squares of the gate's ward face */
    const zone = { x: G.x - 3, y: G.y - 3, w: G.w + 6, h: 3 };
    assert.ok(!p.buildings.some(b => hitsB(b.box, zone)), tag);
    for (const x of standing(g).filter(x => !x.bld && hitsB(x, zone))) assert.ok(x.kind === "lanternpost" || x.stair, `${tag}: ${x.label} by the gate`);
    /* the muster ground: its size, clear of every building, stair and standing piece */
    const M = p.castle.muster; assert.ok(M, tag); assert.deepEqual([Math.max(M.w, M.h), Math.min(M.w, M.h)], size === "medium" ? [10, 8] : [14, 10], tag);
    assert.ok(M.x >= I.x && M.y >= I.y && M.x + M.w <= I.x + I.w && M.y + M.h <= I.y + I.h, tag);
    assert.ok(!p.buildings.some(b => hitsB(b.box, M)) && !g.rooms.some(r => r.solid && hitsB(r, M)) && !standing(g).some(x => hitsB(x, M)), `${tag}: the muster ground`);
    /* the wall stairs: one at medium on the barracks' side of the gate, one each side at large; their feet clear of the gate */
    const flights = p.stairs.filter(s => /^wall-stair/.test(s.id)); assert.equal(flights.length, size === "medium" ? 2 : 4, tag);
    const bases = g.rooms.filter(r => /^stair-base/.test(r.id)), gx = G.x + G.w / 2, bk = box("barracks");
    /* (castles part 4, slice B, Fable B-4: a court castle's barracks on one side of the gatehouse, the wall stair on the other) */
    if (size === "medium") assert.notEqual(bases[0].x < gx, bk.x + bk.w / 2 < gx, `${tag}: the stair on the gatehouse's other side from the barracks`);
    else assert.deepEqual(bases.map(r => r.x < gx).sort(), [false, true], tag);
    for (const r of bases) assert.ok(Math.min(Math.abs(r.x - G.x - G.w), Math.abs(G.x - r.x - r.w)) >= 3, tag);
  }
});
t("cs-18 (castles part 2, B) the garrison and the ward's dressing: the barracks' bunks in rows with an arms rack, the garrison's sleepers, the well off the line from the gate to the keep, the privy by the barracks, the trough by the stable, the large castle's drill yard", () => {
  const counts = {};
  for (const { tag, p, size } of BIGS().filter(c => c.brief.condition !== "worn")) {
    const g = p.floors[0], up = p.floors.find(f => f.id === "upper"), I = p.castle.inner, G = p.castle.gate, box = id => p.buildings.find(b => b.id === id).box;
    const bb = g.pieces.filter(q => q.bld === "barracks" && q.kind === "bunk").length, kb = up.pieces.filter(q => q.bld === "keep" && q.kind === "bunk").length;
    (counts[size] ??= new Set()).add(`${bb}+${kb}`);
    /* castles part 4, slice C (L33-5): a medium castle's garrison counted across the barracks, the keep's guard, the gatehouse and the wall
       towers (two to a two-tier bunk), at least eight soldiers */
    /* (castles part 4, slice G: a great castle of two wards counted as the medium one, at least sixteen) */
    if (size === "medium" || p.castle.wards) { const works = new Set(["barracks", "keep", ...p.buildings.filter(b => b.type === "walltower" || b.type === "gatehouse").map(b => b.id)]);
      const sleeps = p.floors.flatMap(f => f.pieces).filter(q => works.has(q.bld) && q.kind === "bunk").length * 2;
      assert.ok(bb >= 3 && sleeps >= (size === "medium" ? 8 : 16), `${tag}: the garrison sleeps ${sleeps} (${bb} bunks in the barracks)`); }
    else { assert.ok(bb >= 8 && bb <= 10, `${tag}: ${bb} bunks in the barracks`); assert.ok(2 * (bb + kb) >= 24, `${tag}: the garrison sleeps ${2 * (bb + kb)}`); }
    assert.ok(kb >= 3 && kb <= 6, `${tag}: ${kb} bunks for the lord's guard`);
    assert.ok(g.pieces.some(q => q.bld === "barracks" && q.kind === "rack"), `${tag}: the barracks' arms rack`);
    /* the well: three squares or more off the line from the gate's arch to the keep's front door, out of the muster ground */
    const well = g.pieces.find(q => q.kind === "well"), kd = g.openings.find(o => o.bld === "keep" && o.front && o.kind === "door"), kx = (kd.a[0] + kd.b[0]) / 2, ky = kd.a[1];
    const ax = G.x + G.w / 2, ay = G.y, cx = well.x + well.w / 2, cy = well.y + well.h / 2, L2 = (kx - ax) ** 2 + (ky - ay) ** 2, t0 = Math.max(0, Math.min(1, ((cx - ax) * (kx - ax) + (cy - ay) * (ky - ay)) / L2));
    assert.ok(Math.hypot(cx - ax - t0 * (kx - ax), cy - ay - t0 * (ky - ay)) >= 3, `${tag}: the well on the way to the keep`);
    assert.ok(!hitsB(well, p.castle.muster), tag);
    /* the ward privy against the curtain by the barracks */
    const privy = g.pieces.find(q => q.kind === "privy"); assert.ok(privy, `${tag}: the ward privy`);
    /* (castles part 4, slice C, L33-4: a court castle's privy against the curtain six squares or more from the well and the kitchen) */
    if (size === "medium" || p.castle.wards) { const kit = g.rooms.find(r => r.bld === "hall" && r.purpose === "kitchen");
      assert.ok(Math.min(privy.x - I.x, I.x + I.w - privy.x - privy.w, privy.y - I.y, I.y + I.h - privy.y - privy.h, ...p.buildings.filter(b => b.type === "walltower").map(b => gapB(privy, b.box))) < 0.3 && gapB(privy, well) >= 6 && gapB(privy, kit) >= 6, `${tag}: the privy ${gapB(privy, well)} from the well, ${gapB(privy, kit)} from the kitchen`); }
    else assert.ok(Math.min(privy.x - I.x, I.x + I.w - privy.x - privy.w, I.y + I.h - privy.y - privy.h) < 0.3 && gapB(privy, box("barracks")) <= 6, `${tag}: the privy ${gapB(privy, box("barracks"))} from the barracks`);
    const muck = g.pieces.find(q => q.kind === "muck"); assert.ok(g.pieces.some(q => q.kind === "trough") && muck, `${tag}: the stable's trough and muck heap`);
    assert.ok(Math.hypot(muck.x + muck.w / 2 - cx, muck.y + muck.h / 2 - cy) >= 6 && gapB(muck, box("stable")) <= 3, `${tag}: the muck heap by the stable, away from the well`);
    /* the drill yard: two butts against the curtain's inner face, a twelve-square lane before them clear of everything else, three pells in a row */
    const butts = g.pieces.filter(q => q.kind === "butt"), pells = g.pieces.filter(q => q.kind === "pell");
    if (size === "medium") { assert.equal(butts.length + pells.length, 0, tag); continue; }
    assert.equal(butts.length, 2, tag); assert.equal(pells.length, 3, tag);
    const lane = p.castle.drill.lane;
    /* (castles part 4, slice G: a great castle's butts at the lane's end by the mid-wall tower, the lane against the cross wall) */
    for (const b of butts) assert.ok(p.castle.wards ? Math.min(Math.abs(b.x - lane.x), Math.abs(lane.x + lane.w - b.x - b.w)) < 0.1 && lane.y === p.castle.cross.y + p.castle.cross.h : Math.min(b.x - I.x, I.x + I.w - b.x - b.w) < 0.1, `${tag}: a butt off the wall`); assert.ok(p.castle.wards ? [10, 11, 12].includes(Math.max(lane.w, lane.h)) : Math.max(lane.w, lane.h) === 12, `${tag}: a lane of ${Math.max(lane.w, lane.h)}`);   /* (0.16.0: up to twelve in the wider ward) */   /* (castles part 4, slice J, L39-1: the great castle's lane ten squares, so its ground stops short of the inner gate) */
    assert.ok(!standing(g).some(x => x.kind !== "butt" && hitsB(x, lane)) && !p.buildings.some(b => hitsB(b.box, lane)) && !p.yard.paths.some(r => hitsB(r, lane)), `${tag}: the lane clear`);
    assert.ok(new Set(pells.map(q => q.x)).size === 1 || new Set(pells.map(q => q.y)).size === 1, `${tag}: the pells in a row`);
  }
  console.log(`  bunks (barracks+keep): ${Object.entries(counts).map(([k, v]) => `${k} ${[...v].join(", ")}`).join("; ")}`);
});
t("cs-19 (castles part 2, B) the keep grown: medium about 10 by 10, its guardroom, armoury and store with the well, the hall-chamber and the guard above, the lord's chamber and the watch room at the walk; large a second store, a solar and the captain; a garderobe a storey on a face away from the front; the cells by size, never chained", () => {
  for (const { tag, p, size } of BIGS().filter(c => c.brief.seed <= 4)) {
    const K = insideOf(keepOf(p), size), kits = id => p.floors.find(f => f.id === id).rooms.filter(r => r.bld === "keep" && !r.ring).map(r => r.kit ?? r.purpose).sort();
    assert.ok(size === "medium" ? K.w >= 9 && K.w <= 12 && K.h >= 9 && K.h <= 12 : K.w >= 11 && K.w <= 14 && K.h >= 11 && K.h <= 14, `${tag}: the keep ${K.w} by ${K.h}`);
    assert.deepEqual(kits("ground"), size === "medium" ? ["armoury", "guardroom", "keepstore"] : ["armoury", "fortstore", "guardroom", "keepstore"], tag);
    assert.deepEqual(kits("upper"), size === "medium" ? ["hallchamber", "lordguard"] : ["hallchamber", "lordguard", "solar"], tag);
    assert.deepEqual(kits("top"), size === "medium" ? ["castlewatch", "linenstore", "lordchamber"] : ["castlecaptain", "castlewatch", "lordchamber"], tag);
    assert.ok(p.floors[0].pieces.some(q => q.bld === "keep" && q.kind === "wellhead"), `${tag}: the keep's well`);
    for (const id of ["upper", "top"]) { const gs = p.floors.find(f => f.id === id).pieces.filter(q => q.kind === "garderobe");
      assert.equal(gs.length, 1, `${tag} ${id}: a garderobe`);
      /* (0.16.0: a closet in the thickness of the wall, never the front's, its door from the room) */
      const q = gs[0], f = p.floors.find(f => f.id === id), G = f.rooms.find(r => r.purpose === "garderobe" && inB(r, q.x + q.w / 2, q.y + q.h / 2));
      /* (0.16.0: on the front only four squares or more from the door; a close stool in the room where no wall is clean to drop from) */
      if (/close stool/.test(q.label)) { assert.ok(inB(K, q.x, q.y), `${tag} ${id}: the close stool`); continue; }
      const fd = p.floors[0].openings.find(o => o.bld === "keep" && o.front && o.kind === "door"), W = p.floors[0].pieces.find(q => q.bld === "keep" && q.kind === "wellhead");
      assert.ok(G && G.inWall && !inB(K, G.x, G.y) && (G.y < K.y + K.h || Math.abs(q.x + 0.4 - (fd.a[0] + fd.b[0]) / 2) >= 4), `${tag} ${id}: the garderobe in the wall, not by the front door`);
      assert.ok(Math.hypot(q.x - W.x - 0.3, q.y - W.y - 0.3) >= 3.9, `${tag} ${id}: the garderobe by the well`);
      assert.equal(f.openings.filter(o => o.kind === "door" && edgeSquares(o).some(k => inB(G, ...k.split(",").map(Number)))).length, 1, `${tag} ${id}: its door`); }
  }
  for (const { tag, p, size } of JAILS()) {
    const c = p.floors.find(f => f.id === "cellar"), cells = c.rooms.filter(r => r.purpose === "cell"), rAt = ([x, y]) => c.rooms.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
    assert.equal(cells.length, size === "medium" ? 4 : 6, tag);
    for (const cell of cells) { const ds = c.openings.filter(o => o.kind === "door" && edgeSquares(o).map(k => rAt(k.split(",").map(Number))).includes(cell));
      assert.equal(ds.length, 1, `${tag}: ${cell.label}`); assert.ok(ds[0].bars && !!ds[0].locked === (p.brief.condition !== "abandoned"), tag);   /* (0.11.1: nobody is left to keep a left castle's locked) */
      assert.ok(edgeSquares(ds[0]).map(k => rAt(k.split(",").map(Number))).some(r => r && r.purpose !== "cell"), `${tag}: a cell opens through another`); }
  }
});
t("cs-22 (castles part 2, Fable review 25; part 4, slice C) the garrison chapel small, the pells beside the archery lane, the great ward's columns balanced, the cells' guard facing the cell doors, no fire's stack in a one-square gap, no hay, stall or bin within three squares of the forge", () => {
  for (const { tag, p, size } of [...BIGS().filter(c => c.brief.condition !== "worn"), ...JAILS()]) {
    const g = p.floors[0], box = id => p.buildings.find(b => b.id === id).box;
    /* B1-1: the chapel a garrison's: a nave six by seven with its pews, a sanctuary four or five deep, the whole at most six by twelve */
    const ch = box("chapel"), nave = g.rooms.find(r => r.bld === "chapel" && r.purpose === "nave"), pews = g.pieces.filter(q => q.bld === "chapel" && q.kind === "pew");
    assert.ok(ch.w <= 6 && ch.h <= 12 && nave.w === 6 && nave.h === 7, `${tag}: the chapel ${ch.w} by ${ch.h}`);
    assert.equal(pews.length, 2, tag); for (const q of pews) assert.ok(q.h >= 3 && q.h <= 4, `${tag}: pews ${q.h} deep`);
    /* B1-2: the pells in a row beside the lane, parallel to it, evenly spaced, two squares or more off its edge; the lane clear */
    if (size === "large") { const lane = p.castle.drill.lane, pells = g.pieces.filter(q => q.kind === "pell").sort((a, b) => a.x - b.x);
      assert.equal(new Set(pells.map(q => q.y)).size, 1, `${tag}: one row along the lane`);
      for (const q of pells) assert.ok(q.y >= lane.y + lane.h + 2 || q.y + q.h <= lane.y - 2, `${tag}: a pell ${q.y} by the lane ${lane.y}+${lane.h}`);
      assert.ok(Math.abs((pells[1].x - pells[0].x) - (pells[2].x - pells[1].x)) < 1e-6, `${tag}: evenly spaced`);
      assert.ok(pells.every(q => q.x >= lane.x && q.x + q.w <= lane.x + lane.w), `${tag}: beside the lane, not past its mouth`);
      /* B1-3: the great ward no deeper than its parts need */
      assert.ok(p.rows <= 86, `${tag}: ${p.rows} rows`); }
    /* B1-4: the guard's table opposite the cell passage's mouth, his stool between it and the gate */
    if (JAILS().some(j => j.p === p)) { const c = p.floors.find(f => f.id === "cellar"), pass = c.rooms.find(r => r.kit === "cellpassage"), tb = c.pieces.find(q => q.id === "keep-cg-table"), st = c.pieces.find(q => q.id === "keep-cg-stool");
    const gate = c.openings.filter(o => o.pair === "keep-cell-gate"), gy = gate[0].a[1], mid = pass.x + pass.w / 2;
    assert.ok(Math.abs(tb.x + tb.w / 2 - mid) < 0.05 && Math.abs(st.x + st.w / 2 - mid) < 0.05, `${tag}: the guard's seat opposite the passage`);
    assert.ok(Math.abs(st.y + st.h / 2 - gy) < Math.abs(tb.y + tb.h / 2 - gy), `${tag}: the stool between the table and the gate`); }
    /* B1-5: no fire's stack of a column building within a square of another building */
    for (const q of g.pieces.filter(q => q.kind === "chimney" && !["keep", "hall", "chapel"].includes(q.bld))) for (const b of p.buildings.filter(b => b.id !== q.bld)) assert.ok(gapB(q, b.box) >= 1.2, `${tag}: ${q.id} by the ${b.id}`);
    /* castles part 4, slice C (L33-3): the forge on the smithy's wall away from the stable: no hay, stall or bin within three squares */
    const forge = g.pieces.find(q => q.bld === "smithy" && q.kind === "forge");
    for (const q of g.pieces.filter(q => q.kind === "hay" || q.kind === "stall" || q.kind === "bin")) assert.ok(gapB(q, forge) >= 3, `${tag}: ${q.id} ${gapB(q, forge)} from the forge`);
  }
  /* B1-4 at small: the stool faces the row of cell doors, in its middle, between the table and the doors */
  for (const { tag, p } of FORTS("largetown").filter(c => c.brief.condition === "kept")) {
    const c = p.floors.find(f => f.id === "cellar"), tb = c.pieces.find(q => q.id === "keep-cg-table"), st = c.pieces.find(q => q.id === "keep-cg-stool"), doors = c.openings.filter(o => o.bars);
    assert.ok(tb && st, tag); const dy = doors[0].a[1], xs = doors.flatMap(o => [o.a[0], o.b[0]]);
    assert.ok(doors.every(o => o.a[1] === dy && o.b[1] === dy), tag);
    assert.ok(Math.abs(st.y + st.h / 2 - dy) < Math.abs(tb.y + tb.h / 2 - dy) && st.x + st.w / 2 > Math.min(...xs) - 1 && st.x + st.w / 2 < Math.max(...xs) + 1, `${tag}: the guard faces the cell doors`);
  }
});
/* ---------- castles part 2, slice C: the wall towers and the gatehouse ---------- */
/** Every castle of the sweep (all 216: three sizes, three means, kept, worn and abandoned, layouts 1 to 8; the forts' and the bigger
    castles' builds shared with the tests above), and the bigger castles with the gate open and barred (comfortable kept, layouts 1 to 3;
    every means at layout 1). */
const ALLC = () => [...FORTS().map(c => ({ ...c, size: "small" })), ...BIGS()];
const GATES = (() => { let all = null; return () => all ??= ["medium", "large"].flatMap(size => ["open", "barred"].flatMap(gate => [...[1, 2, 3].map(seed => ({ means: "comfortable", seed })), { means: "humble", seed: 1 }, { means: "grand", seed: 1 }]
  .map(({ means, seed }) => ({ tag: `${size} ${means} gate ${gate} ${seed}`, size, gate, brief: { kind: "castle", size, means, condition: "kept", seed, gate }, p: placeFromBrief({ kind: "castle", size, means, condition: "kept", seed, gate }) })))); })();
/* (castles part 4, slice H: the great castle's inner gate tower stands on the cross wall, not the curtain: not one of the curtain's works; cs-50 reads it) */
const worksOf = p => p.buildings.filter(b => (b.type === "walltower" || b.type === "gatehouse") && b.id !== "gatehouse-inner");
t("cs-23 (castles part 2, C) the bigger castles' towers and gatehouse: four towers at medium, six at large, five squares each, two out past the wall, its two, one into the ward; the gatehouse ten by five (Fable review 26; large twelve by six) over the gate; the map five open squares past them; every place sound and every room on every level, the cells, the tower tops and the platform too, reached on foot from outside the gate with the gate open", () => {
  for (const { tag, p, size } of [...BIGS(), ...GATES()]) {
    const O = p.castle.outer, I = p.castle.inner, towers = p.buildings.filter(b => b.type === "walltower"), gh = p.buildings.find(b => b.type === "gatehouse");
    assert.equal(towers.length, size === "medium" ? 4 : 6, tag); assert.ok(gh, tag);
    for (const b of towers) { assert.ok(b.box.w === TOWER && b.box.h === TOWER, tag);
      const outX = b.box.x < O.x ? O.x - b.box.x : b.box.x + b.box.w - O.x - O.w; assert.equal(outX, 3, `${tag}: ${b.id} three out`);
      assert.ok(b.box.x + b.box.w === I.x + 2 || b.box.x === I.x + I.w - 2, `${tag}: ${b.id} two into the ward`);
      assert.ok(Math.min(b.box.x, b.box.y, p.cols - b.box.x - b.box.w, p.rows - b.box.y - b.box.h) >= 5, `${tag}: ${b.id} five open squares to the map's edge`); }
    const D = GATEHOUSE[size]; assert.deepEqual([gh.box.w, gh.box.h], [D.w, D.h], tag);
    assert.ok(gh.box.y === I.y + I.h - D.into && gh.box.y + gh.box.h === O.y + O.h + D.out && p.rows - gh.box.y - gh.box.h >= 5, `${tag}: the gatehouse ${D.into} into the ward, ${D.out} out`);
    assert.equal(gh.box.x + D.flank, p.castle.gate.x, `${tag}: the passage in its middle`);
    for (const f of p.floors) assert.deepEqual(problems(p, f), [], `${tag} ${f.id}`);
    assert.deepEqual(furnishProblems(p), [], tag); assert.deepEqual(briefProblems(p), [], tag);
  }
  /* with the gate open: every room on every level reached on foot from outside it */
  for (const { tag, p, gate } of GATES().filter(c => c.gate === "open")) {
    const seen = walkFrom(p);
    for (const f of p.floors) for (const r of f.rooms.filter(r => !r.solid)) {
      let hit = false; for (let x = r.x; x < r.x + r.w && !hit; x++) for (let y = r.y; y < r.y + r.h && !hit; y++) hit = seen.has(`${f.id}|${x},${y}`);
      assert.ok(hit, `${tag}: ${r.label} on the ${f.name} isn't reached from outside the open gate`); }
  }
  /* barred, the ward is shut: from outside, nothing past the portcullis (the walk not reached either) */
  for (const { tag, p } of GATES().filter(c => c.gate === "barred")) { const seen = walkFrom(p), I = p.castle.inner;
    assert.ok(![...seen].some(k => { const [f, xy] = k.split("|"), [x, y] = xy.split(",").map(Number); return f === "ground" && inB(I, x, y) && !inB(p.castle.gatehouse, x, y); }), `${tag}: the ward reached past the barred portcullis`); }
});
t("cs-24 (castles part 2, C) the walk: no walk square under a tower or the gatehouse, the curtain's stone cut where they stand; one ring through every tower and across the gatehouse (every stretch of walk ends at a work at both ends, every work joins two stretches); every tower's and the keep's door at the walk's level meets a walk square; a brazier on the walk beside each tower's door against the parapet", () => {
  for (const { tag, p } of BIGS()) {
    const g = p.floors[0], u = p.floors.find(f => f.id === "upper"), t2 = p.floors.find(f => f.id === "top"), W = worksOf(p), O = p.castle.outer;
    for (const f of [g, u, t2]) for (const r of f.rooms.filter(r => r.bld == null && (r.purpose === "walk" || r.purpose === "curtain"))) for (const b of W) assert.ok(!hitsB(r, b.box), `${tag} ${f.id}: ${r.id} under the ${b.id}`);
    for (const f of [g, u, t2]) for (const w of f.walls.filter(w => w.bld == null)) for (const b of W) { const h = w.a[1] === w.b[1], l = h ? w.a[1] : w.a[0], t0 = Math.min(h ? w.a[0] : w.a[1], h ? w.b[0] : w.b[1]), t1 = Math.max(h ? w.a[0] : w.a[1], h ? w.b[0] : w.b[1]);
      const inside = h ? b.box.y < l && l < b.box.y + b.box.h && t0 < b.box.x + b.box.w && t1 > b.box.x : b.box.x < l && l < b.box.x + b.box.w && t0 < b.box.y + b.box.h && t1 > b.box.y;
      assert.ok(!inside, `${tag} ${f.id}: a wall line of the curtain runs through the ${b.id}`); }
    /* the ring: each stretch of walk on the wall (not a stair's bay) touches a work at both its ends; each work two stretches */
    const stretches = t2.rooms.filter(r => r.bld == null && r.purpose === "walk" && !/^walk-(stair|cross)/.test(r.id)), joins = new Map(W.map(b => [b.id, 0]));
    for (const r of stretches) { const horiz = r.w > r.h, ends = horiz ? [[r.x - 1, r.y], [r.x + r.w, r.y]] : [[r.x, r.y - 1], [r.x, r.y + r.h]];
      for (const [x, y] of ends) { const b = W.find(b => inB(b.box, x, y)); assert.ok(b, `${tag}: ${r.id} ends at ${x},${y} on no tower`); joins.set(b.id, joins.get(b.id) + 1); } }
    for (const [id, n] of joins) assert.equal(n, 2, `${tag}: the ${id} joins ${n} stretches of walk`);
    assert.equal(stretches.length, W.length, `${tag}: a ring of ${W.length} stretches`);
    /* (0.10.0, L37-3) the great castle's cross wall has its walk, its outer end (or both) open onto the curtain's */
    const cross = t2.rooms.filter(r => /^walk-cross/.test(r.id)); assert.equal(cross.length > 0, !!p.castle.wards, `${tag}: a walk on the cross wall of a castle of two wards`);
    for (const x of cross.length ? [Math.min(...cross.map(r => r.x)), Math.max(...cross.map(r => r.x + r.w))] : []) { const y = cross[0].y, west = x === Math.min(...cross.map(r => r.x));
      assert.ok(t2.rooms.some(r => r.bld == null && r.purpose === "walk" && !cross.includes(r) && inB(r, west ? x - 1 : x, y)), `${tag}: the cross walk meets the curtain's`);
      assert.ok(!t2.walls.some(w => w.a[0] === x && w.b[0] === x && Math.min(w.a[1], w.b[1]) < y + cross[0].h && Math.max(w.a[1], w.b[1]) > y), `${tag}: nothing across the cross walk's end`); }
    /* the walk crossed on foot from one stretch to every other, through the towers' rooms and the gatehouse */
    const walkRooms = t2.rooms.filter(r => !r.solid && r.purpose !== "embrasure").filter(r => (r.bld == null && r.purpose === "walk") || (W.some(b => b.id === r.bld))), seen = walkFrom(p);
    for (const r of walkRooms) assert.ok(seen.has(`top|${r.x},${r.y}`) || [...Array(r.w * r.h).keys()].some(i => seen.has(`top|${r.x + (i % r.w)},${r.y + Math.floor(i / r.w)}`)), `${tag}: ${r.label}`);
    /* the doors onto the walk */
    for (const o of t2.openings.filter(o => o.walk)) { const B = p.buildings.find(b => b.id === o.bld).box, sq = edgeSquares(o).map(k => k.split(",").map(Number)).find(([x, y]) => !inB(B, x, y));
      const r = t2.rooms.find(r => r.bld == null && r.purpose === "walk" && inB(r, ...sq)); assert.ok(r, `${tag}: ${o.label} (${o.bld}) opens onto no walk`); }
    for (const b of W.filter(b => b.type === "walltower")) assert.equal(t2.openings.filter(o => o.walk && o.bld === b.id).length, 2, `${tag}: ${b.id} two doors onto the walk`);
    /* the braziers by the towers' doors: on the walk's outer row, against the parapet, within a square of the tower */
    const braz = t2.pieces.filter(q => /^walk-brazier-tower/.test(q.id));
    assert.equal(braz.length, 2 * W.filter(b => b.type === "walltower").length, tag);
    for (const q of braz) { const b = W.find(b => q.id.startsWith(`walk-brazier-${b.id}-`)); assert.ok(gapB(q, b.box) <= 0.5, `${tag}: ${q.id} by its tower`);
      assert.ok(Math.min(q.x - O.x, q.y - O.y, O.x + O.w - q.x - q.w, O.y + O.h - q.y - q.h) < 0.2, `${tag}: ${q.id} against the parapet`);
      assert.equal(q.lit, p.lived, tag); assert.equal(t2.lights.some(l => l.fixture === q.id), p.lived, tag); }
  }
});
t("cs-25 (castles part 2, C) every work's spiral stair: the same 2 by 2 squares on every level it serves, one stair entry a storey, clear of every piece with the squares before its open side; a tower's in a corner beside its ward corner (a mid-wall tower's in an outer corner), the gatehouse's in its guardroom's outer corner away from the passage (large: one in each flank); a turret on the open top", () => {
  for (const { tag, p, size } of BIGS().filter(c => c.brief.condition !== "worn")) {
    for (const b of worksOf(p)) {
      const mine = p.stairs.filter(s => s.bld === b.id), blocks = [...new Set(mine.map(s => `${s.x},${s.y}`))];
      assert.equal(blocks.length, b.type === "gatehouse" && size === "large" ? 2 : 1, `${tag}: ${b.id} spirals`);
      for (const key of blocks) {
        const [sx, sy] = key.split(",").map(Number), st = mine.filter(s => s.x === sx && s.y === sy), ids = st.flatMap(s => [s.lower, s.upper]);
        assert.ok(st.every(s => s.spiral && s.w === 2 && s.h === 2), tag);
        assert.deepEqual(st.map(s => s.lower), b.floors.slice(0, -1).filter(f => f !== "cellar"), `${tag}: ${b.id} a stair entry a storey`);
        const S = st[0], front = stairEnd({ x: S.x, y: S.y, w: 2, h: 2, face: S.footFace }), zone = { x: Math.min(S.x, front.x), y: Math.min(S.y, front.y), w: Math.max(S.x + 2, front.x + front.w) - Math.min(S.x, front.x), h: Math.max(S.y + 2, front.y + front.h) - Math.min(S.y, front.y) };
        const hit = (a, c) => Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x) > 0.02 && Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y) > 0.02;
        for (const id of new Set(ids)) { const f = p.floors.find(q => q.id === id), sp = f.pieces.filter(q => q.spiral && q.bld === b.id && Math.abs(q.x - S.x - 0.04) < 1e-6 && Math.abs(q.y - S.y - 0.04) < 1e-6);
          assert.equal(sp.length, 1, `${tag} ${id}: ${b.id}'s spiral piece`);
          for (const q of standing(f).filter(q => !q.spiral)) assert.ok(!hit(q, zone), `${tag} ${id}: ${q.label} on ${b.id}'s spiral or before it`); }
        const B = insideOf(b, size), corner = (S.x === B.x || S.x + 2 === B.x + B.w) && (S.y === B.y || S.y + 2 === B.y + B.h); assert.ok(corner, `${tag}: ${b.id}'s spiral in a corner`);
        const top = p.floors.find(f => f.id === b.floors[b.floors.length - 1]).pieces.find(q => q.spiral && q.bld === b.id && Math.abs(q.x - S.x - 0.04) < 1e-6);
        assert.match(top.label, /turret/, `${tag}: ${b.id}'s turret`);
        if (b.type === "walltower") { const I = p.castle.inner, inner = { x: B.x < I.x ? B.x + B.w - 1 : B.x, y: B.y < I.y ? B.y + B.h - 1 : B.y + B.h > I.y + I.h ? B.y : null };
          const mid = !(B.y < I.y || B.y + B.h > I.y + I.h);
          if (mid) assert.ok(B.x < I.x ? S.x === B.x : S.x + 2 === B.x + B.w, `${tag}: ${b.id}'s spiral in an outer corner`);
          else assert.ok(Math.abs(S.x + 1 - inner.x - 0.5) + Math.abs(S.y + 1 - inner.y - 0.5) <= 4, `${tag}: ${b.id}'s spiral beside its ward corner`); }
        else { const P = p.castle.gate; assert.equal(S.y + 2, B.y + B.h, `${tag}: the gatehouse's spiral in an outer corner`); assert.ok(S.x === B.x || S.x + 2 === B.x + B.w, `${tag}: away from the passage`);
          const g = p.floors[0], r = g.rooms.find(r => r.bld === b.id && inB(r, S.x, S.y)); assert.ok(r && (r.purpose === "guardroom" || (size === "large" && r.kit === "gatearms")), `${tag}: the gatehouse's spiral in ${r?.label}`); }
      }
    }
    assert.equal(paintCount(p).flights, p.stairs.filter(s => !s.spiral).length, `${tag}: no sheet for a spiral`);
  }
});
t("cs-26 (castles part 2, C) the ward round the works: every tower's and the gatehouse's door onto two clear squares of ward; nothing within three squares of the gatehouse's ward face but paths, the torch posts either side of its arch and the wall stair; the paths start at its arch; the reserved corners and band kept for the towers; arrow slits only in rooms' outward walls, never against the curtain or behind a spiral, none in a tower's ground floor", () => {
  for (const { tag, p, size } of BIGS().filter(c => c.brief.condition !== "worn")) {
    const g = p.floors[0], I = p.castle.inner, GH = p.castle.gatehouse, G = p.castle.gate, W = worksOf(p);
    for (const o of g.openings.filter(o => o.kind === "door" && !o.front && W.some(b => b.id === o.bld))) {
      const B = p.buildings.find(b => b.id === o.bld).box, sq = edgeSquares(o).map(k => k.split(",").map(Number)).find(([x, y]) => !inB(B, x, y)); if (!sq) continue;
      const h = o.a[1] === o.b[1], d = h ? [0, sq[1] < B.y ? -1 : 1] : [sq[0] < B.x ? -1 : 1, 0];
      for (const k of [0, 1]) { const x = sq[0] + d[0] * k, y = sq[1] + d[1] * k;
        assert.ok(inB(I, x, y) && !p.buildings.some(b => inB(b.box, x, y)) && !g.pieces.some(q => !kindOf(q).flat && hitsB(q, { x, y, w: 1, h: 1 }, -0.05)), `${tag}: ${o.label} (${o.bld}) faces ${x},${y}`); } }
    const zone = { x: GH.x, y: GH.y - 3, w: GH.w, h: 3 };
    assert.ok(!p.buildings.some(b => hitsB(b.box, zone)), tag);
    for (const x of standing(g).filter(x => !x.bld && hitsB(x, zone))) assert.ok(x.kind === "lanternpost" || x.stair, `${tag}: ${x.label} before the gatehouse`);
    const torches = g.pieces.filter(q => q.kind === "lanternpost" && hitsB(q, zone)); assert.equal(torches.length, 2, `${tag}: the torches by the arch`);
    assert.ok(Math.abs((torches[0].x + torches[1].x + 0.35) / 2 - (G.x + G.w / 2)) < 0.01 && torches[0].y === torches[1].y, `${tag}: either side of the arch`);
    assert.ok(p.yard.paths.some(r => r.y === GH.y - 1 && r.x <= G.x && r.x + r.w >= G.x + G.w), `${tag}: the path starts at the arch`);
    for (const f of p.floors) for (const o of f.openings.filter(o => o.slit && W.some(b => b.id === o.bld))) {
      if (o.inner) continue;   /* (0.16.0: a slit is seen on both faces of its wall; the outer one is judged) */
      const B = p.buildings.find(b => b.id === o.bld).box, [ins, out] = (() => { const sq = edgeSquares(o).map(k => k.split(",").map(Number)); return inB(B, ...sq[0]) ? sq : [sq[1], sq[0]]; })();
      assert.ok(f.id !== "ground" || o.bld === "gatehouse", `${tag}: a slit in ${o.bld}'s ground floor`);   /* (0.16.0, Fable review 71: the gate rooms look down the approach) */
      assert.ok(f.rooms.some(r => r.bld === o.bld && inB(r, ...ins)), `${tag}: a slit not on a room`);
      assert.ok(!f.rooms.some(r => inB(r, ...out)), `${tag} ${f.id}: ${o.bld}'s slit at ${o.a} against ${f.rooms.find(r => inB(r, ...out))?.label}`);
      assert.ok(!inB(p.castle.outer, ...out), `${tag} ${f.id}: ${o.bld}'s slit faces into the wall or the ward`);
      const sp = p.stairs.filter(s => s.bld === o.bld); assert.ok(!sp.some(s => inB(s, ...ins)), `${tag}: a slit behind ${o.bld}'s spiral`); }
    for (const b of W.filter(b => b.type === "walltower")) for (const id of ["upper", "top"]) { const f = p.floors.find(q => q.id === id);
      assert.ok(f.openings.filter(o => o.slit && o.bld === b.id).length >= 2, `${tag}: ${b.id}'s ${id} slits`); }
  }
});
t("cs-27 (castles part 2, C) the gate: the leaves at the gatehouse's outer face, a portcullis a square behind them (large: a second a square before the ward's arch), each written as a door that stops movement and is seen through; open, the leaves and the portcullis open; shut, the leaves shut and the portcullis up; barred, both shut and locked; the murder holes over the passage, the winch over its outer end, slits in the front; the fort's gate open or barred too, shut as it was", () => {
  const S = { EDGE_SENSE_TYPES: { NONE: 0, LIMITED: 10, NORMAL: 20 }, WALL_MOVEMENT_TYPES: { NONE: 0, NORMAL: 20 }, WALL_DOOR_TYPES: { NONE: 0, DOOR: 1 }, WALL_DOOR_STATES: { CLOSED: 0, OPEN: 1, LOCKED: 2 } };
  const ws = f => foundryWalls(f, { px: 100, ox: 0, oy: 0, S, scope: "amg", gen: f.id });
  for (const { tag, p, size, brief } of [...BIGS().filter(c => c.brief.condition === "kept" && c.brief.seed <= 3), ...GATES()]) {
    const g = p.floors[0], GH = p.castle.gatehouse, G = p.castle.gate, yOut = GH.y + GH.h, state = brief.gate ?? "shut";
    const leaves = g.openings.filter(o => o.pair === "gatehouse-gate"), ports = g.openings.filter(o => o.kind === "portcullis" && o.bld !== "gatehouse-inner").sort((a, b) => b.a[1] - a.a[1]);
    /* (castles part 4, slice H: the inner gate tower's leaves and its portcullis at grand are cs-50's; counted here in the fight's numbers) */
    const inner = g.openings.filter(o => o.bld === "gatehouse-inner"), iPorts = inner.filter(o => o.kind === "portcullis").length, iGate = inner.some(o => o.pair) ? 1 : 0;
    assert.equal(leaves.length, 2, tag); assert.ok(leaves.every(o => o.a[1] === yOut && o.front), `${tag}: the leaves at the outer face`);
    assert.equal(ports.length, size === "large" ? 2 : 1, tag); assert.equal(ports[0].a[1], yOut - 1 - WALLS.gatehouse, `${tag}: a square behind the thickness of the wall`);
    if (size === "large") assert.equal(ports[1].a[1], GH.y + 1 + WALLS.gatehouse, `${tag}: the inner portcullis a square before the arch`);
    for (const o of ports) assert.ok(Math.min(o.a[0], o.b[0]) === G.x && Math.abs(o.a[0] - o.b[0]) === 2, `${tag}: across the passage`);
    const walls = ws(g), pw = walls.filter(w => w.flags.amg.part === "portcullis"), lw = walls.filter(w => w.flags.amg.part === "door" && leaves.some(o => Math.round(Math.min(o.a[0], o.b[0]) * 100) === Math.min(w.c[0], w.c[2]) && o.a[1] * 100 === w.c[1]));
    assert.equal(pw.length, ports.length + iPorts, tag); assert.equal(lw.length, 2, tag);
    for (const w of pw) { assert.ok(w.door === 1 && w.move === 20 && w.sight === 0 && w.light === 0, `${tag}: the portcullis stops movement, seen through`); assert.equal(w.ds, state === "barred" ? 2 : 1, `${tag}: the portcullis ${state}`); }
    for (const w of lw) assert.equal(w.ds, state === "open" ? 1 : state === "barred" ? 2 : 0, `${tag}: the leaves ${state}`);
    /* the numbers for the fight */
    const read = wallsInAFight(g), st = GATE_STATS[brief.means];
    assert.equal(read.gates.filter(x => x.kind === "portcullis").length, ports.length + iPorts, tag); assert.equal(read.gates.filter(x => x.kind === "gate").length, 1 + iGate, tag);
    for (const x of read.gates.filter(x => x.kind === "portcullis")) assert.ok(x.hardness === st.portcullis.hardness && x.hp === st.portcullis.hp && x.liftDC === (brief.means === "grand" ? 30 : 20) && x.climbDC === 10, tag);
    /* the winch room */
    const u = p.floors.find(f => f.id === "upper"), grates = u.pieces.filter(q => q.kind === "grate" && q.bld === "gatehouse"), winches = u.pieces.filter(q => q.kind === "winch");
    assert.equal(grates.length, 2, tag); assert.ok(grates.every(q => q.x >= G.x && q.x + q.w <= G.x + G.w && q.y >= (size === "large" ? ports[1].a[1] : GH.y) && q.y + q.h <= (size === "large" ? ports[0].a[1] : GH.y + GH.h)), `${tag}: the murder holes over the passage`);
    assert.equal(winches.length, size === "large" ? 2 : 1, tag); assert.ok(winches.some(q => q.y + q.h <= yOut - 1 - WALLS.gatehouse && q.y >= yOut - 2 - WALLS.gatehouse), `${tag}: the winch over the passage's outer end`);
    assert.ok(u.pieces.some(q => q.kind === "cauldron" && gapB(q, grates[0]) < 1.5), `${tag}: the cauldron by the murder holes`);
    assert.equal(wallsInAFight(u).grates.length, 2, tag); assert.ok(u.openings.some(o => o.slit && o.bld === "gatehouse" && o.a[1] === yOut), `${tag}: slits in the front`);
    /* the walk's level: the bell, two braziers (medium) and the bolts on the gatehouse; no fort-style pieces on the walk by it */
    const t2 = p.floors.find(f => f.id === "top"); assert.ok(t2.pieces.some(q => q.kind === "alarmbell" && q.bld === "gatehouse") && t2.pieces.filter(q => q.kind === "brazier" && q.bld === "gatehouse").length === (size === "medium" ? 2 : 1), tag);
    assert.ok(!t2.pieces.some(q => /^walk-(bell|bolts|brazier-[12])$/.test(q.id)), tag);
  }
  /* the fort: shut as it was; open and barred written on its leaves */
  for (const gate of ["open", "barred"]) { const f = placeFromBrief({ kind: "castle", size: "small", means: "comfortable", seed: 1, gate }), lv = f.floors[0].openings.filter(o => o.pair === "gate");
    assert.equal(lv.length, 2); assert.ok(lv.every(o => gate === "open" ? o.open && !o.locked : o.locked), gate); assert.equal(f.brief.gate, gate); }
  assert.ok(!("gate" in normalBrief({ kind: "castle", size: "small" })), "a fort's brief says nothing of a shut gate");
  assert.equal(normalBrief({ kind: "castle", size: "medium", gate: "nonsense" }).gate, "shut"); assert.ok(!("gate" in normalBrief({ kind: "house" })));
});
t("cs-28 (castles part 2, C) culling, frames and painting: every tower and the gatehouse culled at each floor up to its open top, never over it (the great gatehouse's tower tops room by room over its open platform); the levels seen unchanged; each work painted in a frame of its own holding the wall round it; a spiral no sheet; every frame's prompt within what the bridge takes", () => {
  for (const { tag, p, size } of BIGS().filter(c => c.brief.seed <= 3 && c.brief.condition !== "worn")) {
    const c = cullingFloors(p), at = id => c.filter(q => q.bld === id);
    for (const b of worksOf(p)) {
      const mine = at(b.id), elevs = [...new Set(mine.map(q => q.elev))];
      if (b.type === "walltower") { assert.deepEqual(elevs, [10, 20, 30], tag); assert.ok(mine.every(q => q.x === b.box.x && q.w === TOWER), tag); continue; }
      if (size === "medium") { assert.deepEqual(elevs, [10, 20], `${tag}: the gatehouse up to its platform`); assert.ok(mine.every(q => q.w === b.box.w && q.h === b.box.h), tag); continue; }
      assert.deepEqual(elevs, [10, 20, 30], tag);
      const top = mine.filter(q => q.elev === 30), P = p.castle.gate; assert.equal(top.length, 2, tag);
      assert.ok(top.every(q => q.x + q.w <= P.x || q.x >= P.x + P.w), `${tag}: no floor over the open platform`);
    }
    assert.ok(!c.some(q => q.bld === "gate"), `${tag}: the passage culled with the gatehouse`);
    const up = floorsUp(p); assert.deepEqual(levelsSeen(up, up.findIndex(f => f.id === "fourth")).map(g => g.id), ["ground", "upper", "top"], tag);
    for (const f of p.floors) for (const R of framesOf(p, f).filter(R => worksOf(p).some(b => b.id === R.bld))) {
      assert.ok(R.wall && R.box, `${tag} ${f.id}: ${R.bld}'s frame holds the wall`);
      const v = framed(p, forPainter(f), R);
      if (f.id === "top") assert.ok(v.floor.rooms.some(r => r.purpose === "walk"), `${tag}: ${R.bld}'s frame shows the walk`);
      const pr = paintPrompt(v.place, forPainter(v.floor)); assert.ok(pr.length <= PROMPT_MAX, `${tag} ${f.id} ${R.bld}`);
      if (f.id === "top") assert.doesNotMatch(pr, /the keep's/, `${tag}: ${R.bld}'s words are its own`);
      if (f.id === "ground" && R.bld === "gatehouse") assert.match(pr, /Portcullis/, tag);
    }
  }
});
t("cs-29 (castles part 2, C) slice C touches nothing else: every other kind's places and the small forts byte for byte as before it (a sample of the identity sweep's baseline from before slice C; the whole sweep is tools/review/baseline.mjs check)", () => {
  const base = JSON.parse(readFileSync(new URL("../review/baseline-before-castles-c.json", import.meta.url), "utf8"));
  const now = JSON.parse(readFileSync(new URL("../review/baseline-0.21.0.json", import.meta.url), "utf8"));   /* (0.15.0: see cs-13) */
  let same = 0, forts = 0;
  for (const b of idBriefs().filter(b => (b.kind === "castle" && b.size === "small") || (b.kind !== "castle" && b.kind !== "keep" && b.seed === 1 && ["kept", "tended"].includes(b.condition)))) {
    const k = JSON.stringify(b), o = base[k] || (b.kind === "tavern" && now[k]); assert.ok(o, k);   /* taverns are new since that baseline (0.19.0) */
    /* castles part 3, run 2 changed every castle's roofs (laid from the roof sheet) and so its place and prompts, by design: a small fort's ward and culling floors still as before slice C (the run's own sweep is against baseline-before-castles-f.json) */
    /* (castles part 3, run 3: held as the one-picture fort, which places its trough and privy as before; cs-13 holds the framed fort's ward
       to it but for those two) */
    if (b.kind === "castle") { const h = idHash({ ...b, frames: false }); assert.equal(h.culling, now[k].culling, `${k}: changed`); forts++; } else { assert.equal(idHash(b).place, now[k].place, `${k}: changed`); same++; }
  }
  assert.ok(same > 150 && forts >= 18, `${same} places, ${forts} forts`);
});
t("cs-31 (castles part 2, Fable review 26) the gate guardroom holds its watch at every size: a table with a bench, its rack, a barrel of bolts and the lantern, with the way from its ward door to the spiral clear; the medium gatehouse ten by five; the porter's lodge a small table; every tower's walk room (and each great gate tower's) a barrel of bolts off the line between its doors; the winch room's cauldron on a trivet over a brazier, no fire pit above the ground", () => {
  const blocked = (f, x, y) => standing(f).some(q => !kindOf(q).flat && !q.spiral && Math.min(q.x + q.w, x + 1) - Math.max(q.x, x) > 0.05 && Math.min(q.y + q.h, y + 1) - Math.max(q.y, y) > 0.05);
  for (const { tag, p, size } of BIGS()) {
    const g = p.floors[0], gh = p.buildings.find(b => b.type === "gatehouse"); assert.deepEqual([gh.box.w, gh.box.h], [GATEHOUSE[size].w, GATEHOUSE[size].h], tag);
    const room = g.rooms.find(r => r.bld === "gatehouse" && r.purpose === "guardroom"), inR = q => q.x >= room.x - 0.01 && q.y >= room.y - 0.01 && q.x + q.w <= room.x + room.w + 0.01 && q.y + q.h <= room.y + room.h + 0.01;
    const mine = g.pieces.filter(q => q.bld === "gatehouse" && inR(q)), has = (kind, re = /./) => mine.some(q => q.kind === kind && re.test(q.id));
    assert.ok(has("table", /gg-table$/), `${tag}: the guard's table`); assert.ok(mine.some(q => q.kind === "bench" || q.kind === "stool"), `${tag}: a seat at it`);
    assert.ok(has("rack") && has("barrel", /bolts/) && has("lantern"), `${tag}: the rack, the bolts and the lantern (${mine.map(q => q.kind)})`);
    /* the way: from the ward door's inside square to a square before the spiral's open side, round every standing piece */
    const way = g.openings.filter(o => o.bld === "gatehouse" && o.way), door = way.find(o => edgeSquares(o).some(k => inB(room, ...k.split(",").map(Number)))), start = edgeSquares(door).map(k => k.split(",").map(Number)).find(([x, y]) => inB(room, x, y));
    const S = p.stairs.find(s => s.bld === "gatehouse" && s.lower === "ground" && inB(room, s.x, s.y)), fr = stairEnd({ x: S.x, y: S.y, w: 2, h: 2, face: S.footFace });
    const goal = new Set(); for (let x = fr.x; x < fr.x + fr.w; x++) for (let y = fr.y; y < fr.y + fr.h; y++) goal.add(`${x},${y}`);
    const seen = new Set([start.join(",")]), todo = [start]; let reached = false;
    while (todo.length && !reached) { const [x, y] = todo.shift(); if (goal.has(`${x},${y}`)) { reached = true; break; }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, k = `${nx},${ny}`; if (seen.has(k) || !inB(room, nx, ny) || blocked(g, nx, ny) || p.stairs.some(s => inB(s, nx, ny))) continue; seen.add(k); todo.push([nx, ny]); } }
    assert.ok(reached, `${tag}: the way from the guardroom's door to its spiral is blocked`);
    const lodge = g.rooms.find(r => r.bld === "gatehouse" && r.purpose === "lodge"); assert.ok(g.pieces.some(q => (q.kind === "table" || q.kind === "desk") && /porter-table$/.test(q.id) && inB(lodge, q.x + q.w / 2, q.y + q.h / 2)), `${tag}: the porter's table`);
    /* the walk rooms' bolts */
    const t2 = p.floors.find(f => f.id === "top");
    for (const r of t2.rooms.filter(r => r.purpose === "towerwalk")) {
      const bolts = t2.pieces.filter(q => q.kind === "barrel" && /bolts$/.test(q.id) && inB(r, q.x + q.w / 2, q.y + q.h / 2)); assert.equal(bolts.length, 1, `${tag}: ${r.label}'s bolts`);
      const ins = t2.openings.filter(o => (o.way || o.kind === "door") && o.bld === r.bld).map(o => edgeSquares(o).map(k => k.split(",").map(Number)).find(([x, y]) => inB(r, x, y))).filter(Boolean);
      if (ins.length >= 2) { const [a, b] = ins, line = { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: Math.abs(a[0] - b[0]) + 1, h: Math.abs(a[1] - b[1]) + 1 }; assert.ok(!hitsB(bolts[0], line, -0.05), `${tag}: ${r.label}'s bolts on the way between its doors`); }
    }
    /* the cauldron, and no fire pit above the ground */
    const u = p.floors.find(f => f.id === "upper"), c = u.pieces.find(q => q.kind === "cauldron"); assert.match(c.label, /trivet over a (cold )?brazier/, tag);
    for (const f of p.floors.filter(f => (f.elev ?? 0) > 0)) assert.ok(!f.pieces.some(q => /fire pit/.test(q.label ?? "")), `${tag}: a fire pit on the ${f.id}`);
  }
});
/* ---------- 0.9.0 (cheaper painting): the store (store.mjs) ---------- */
const ta = async (name, f) => { if (skip(name)) return; newTest(); try { await f(); n++; } catch (e) { failOf(name, e); } };
await ta("rs-1 a store key is stable for equal inputs and changes with any one field; the sidecar's name", async () => {
  const base = { bytes: new Uint8Array([1, 2, 3, 4]), prompt: "paint it", look: "count it", aspect: "4:3", size: "1K", attempt: 1, sample: 1, practice: false };
  const k = await keyOf(base);
  assert.match(k, /^[0-9a-f]{64}$/);
  assert.equal(await keyOf({ ...base, bytes: new Uint8Array([1, 2, 3, 4]).buffer }), k, "an ArrayBuffer and a Uint8Array of the same bytes");
  assert.equal(await keyOf({ ...base }), k);
  const other = { bytes: new Uint8Array([1, 2, 3, 5]), prompt: "paint it again", look: "", aspect: "1:1", size: "2K", attempt: 2, sample: 2, practice: true };
  const keys = new Set([k]);
  for (const [f, v] of Object.entries(other)) { const k2 = await keyOf({ ...base, [f]: v }); assert.notEqual(k2, k, f); keys.add(k2); }
  assert.equal(keys.size, 1 + Object.keys(other).length, "each field gives its own key");
  assert.equal(storeName(k, false), `store-${k}.json`); assert.equal(storeName(k, true), `store-practice-${k}.json`);
  assert.match(storeName(k, true), /^[\w.-]+$/);
  assert.equal(STORE_REV, 1);
  const dir = "worlds/w/angel-map-generator/";
  assert.ok(validEntry({ v: 1, key: k, path: `${dir}a.png` }, k, "w"));
  assert.ok(!validEntry({ v: 1, key: k, path: `${dir}../x.png` }, k, "w"), "no climbing out of the folder");
  assert.ok(!validEntry({ v: 1, key: k, path: "worlds/other/angel-map-generator/a.png" }, k, "w"));
  assert.ok(!validEntry({ v: 2, key: k, path: `${dir}a.png` }, k, "w")); assert.ok(!validEntry({ v: 1, key: "x", path: `${dir}a.png` }, k, "w"));
  /* storePut uploads the sidecar under its name through the uploader it is given */
  let got = null; await storePut(entryOf({ key: k, practice: true, path: `${dir}a.png`, src: `${dir}p.jpg?v=1`, cost: 0.034, look: { text: "t", model: "m", cost: 0.01 } }, 5), async (blob, name) => { got = { name, body: JSON.parse(await blob.text()) }; return name; });
  assert.equal(got.name, `store-practice-${k}.json`); assert.equal(got.body.v, 1); assert.equal(got.body.src, `${dir}p.jpg`); assert.deepEqual(got.body.look, { text: "t", model: "m", cost: 0.01 }); assert.equal(got.body.at, 5);
  assert.equal(entryOf({ key: k, path: "p", look: { failed: "no" } }).look, null, "a failed look is stored as none");
});
t("rs-2 one fix, one frame: changing one building's indoor piece changes only that building's frame, never the ground or another frame", () => {
  /* as writer.mjs composes them: each frame's photograph is of `framed(place, forPainter(floor), R)`, its prompt `paintPrompt` (a roof's
     `surroundPrompt`) and look `countPrompt`; the ground's photograph is of `yardOnly(floor, Rs)` and its prompt `surroundPrompt` */
  const comp = q => { const f = q.floors[0], Rs = framesOf(q, f), G = yardOnly(f, q.site ? Rs : Rs[0]);
    return { Rs, ground: surroundPrompt(q, G) + JSON.stringify(G), frames: Rs.map(R => { const v = framed(q, forPainter(f), R), shown = forPainter(v.floor), pad = padTo(v.place);
      return JSON.stringify([v.place, v.floor, R.roof ? surroundPrompt(v.place, shown) : paintPrompt(v.place, shown, { pad }), R.roof ? "" : countPrompt(v.place, shown, pad)]); }) }; };
  for (const b of [{ kind: "farm", size: "medium", means: "humble", seed: 1 }, { kind: "inn", size: "medium", means: "comfortable", seed: 1 }, normalBrief({ kind: "castle", size: "small", seed: 1 })]) {
    const q0 = placeFromBrief(b), g = q0.floors[0], was = comp(q0);
    assert.ok(was.Rs.length >= 2, `${b.kind}: framed building by building`);
    for (const [i, R] of was.Rs.entries()) {
      const piece = g.pieces.find(p => p.bld === R.bld && !p.stair && g.rooms.some(r => r.bld === R.bld && p.x >= r.x && p.y >= r.y && p.x + p.w <= r.x + r.w && p.y + p.h <= r.y + r.h));
      assert.ok(piece, `${b.kind} ${R.bld}: an indoor piece`);
      for (const change of [p => { p.label += " (moved)"; }, p => { p.x += 0.25; }]) {
        const q = JSON.parse(JSON.stringify(q0)); change(q.floors[0].pieces.find(p => p.id === piece.id));
        const now = comp(q);
        assert.equal(now.ground, was.ground, `${b.kind} ${R.bld}: the ground`);
        now.frames.forEach((fr, j) => (j === i ? assert.notEqual : assert.equal)(fr, was.frames[j], `${b.kind}: ${R.bld}'s piece changed, frame ${was.Rs[j].bld}`));
      }
    }
  }
});
t("rs-3 the estimate starts from the starting rates and takes the world's own once there are enough; paintCount keeps least and most (a roof on several levels counted once)", () => {
  const count = { checked: 4, plain: 2, flights: 2, least: 8, most: 16 };
  const e0 = estimate(count, {}, "1K");
  assert.equal(e0.pictures, Math.round(4 * (1 + START.repaint) + 2 + 2 * START.tries)); assert.equal(e0.measured, false);
  assert.equal(e0.dollars, Math.round(e0.pictures * 0.045 * 100) / 100); assert.equal(estimate(count, null, "2K").price, 0.062);
  assert.equal(estimate(count, { ...STATS0, first: 19, repaints: 0, flights: 9, sheets: 9, pictures: 19, dollars: 0 }).pictures, e0.pictures, "too few: still the starting rates");
  const s = { first: 20, repaints: 2, flights: 10, sheets: 10, pictures: 40, dollars: 1.6 }, e = estimate(count, s, "1K");
  assert.equal(e.pictures, Math.round(4 * 1.1 + 2 + 2 * 1)); assert.equal(e.price, 0.04); assert.equal(e.measured, true); assert.equal(e.most, 16); assert.equal(e.mostDollars, 0.64);
  /* least and most as before 0.9.0: each floor's picture or its frames and ground, the flights; at most a repaint each and three tries a flight */
  const old = q => { let least = 0, most = 0; for (const f of q.floors) { const Rs = framesOf(q, f), ground = Rs.length && (f.outside ?? "yard") !== "below" ? 1 : 0, k = Rs.length || 1; least += k + ground; most += 2 * k + ground; }
    const st = (q.stairs ?? []).filter(s => !s.spiral && !s.fallen).length; return { least: least + st, most: most + 3 * st }; };   /* castles part 2: a spiral has no sheet */
  const house = placeFromBrief({ kind: "house", size: "medium", means: "humble", seed: 1, upper: 1 }), farm = placeFromBrief({ kind: "farm", size: "medium", means: "humble", seed: 1, upper: 1 }), fort = placeFromBrief(normalBrief({ kind: "castle", size: "small", seed: 1 }));
  assert.ok(house.stairs?.length, "the house has stairs");
  /* (castles part 2, slice D: a roof shown on several levels is counted once, `askOf`) */
  const repeats = q => { const seen = new Set(); let d = 0; for (const f of q.floors) for (const R of framesOf(q, f)) { const k = askOf(q, f, R); if (!k) continue; if (seen.has(k)) d++; else seen.add(k); } return d; };
  /* (castles part 3, run 2: a castle's roofs are no frames; its roof sheet one plain ask, `sheets`) */
  for (const q of [house, farm, fort]) { const c = paintCount(q), o = old(q), d = repeats(q), sh = c.sheets ?? 0; assert.equal(sh, q === fort ? 1 : 0, q.name);
    assert.equal(c.least, o.least - d + sh, q.name); assert.equal(c.most, o.most - 2 * d + sh, q.name);
    assert.equal(c.checked + c.plain + c.flights, c.least, `${q.name}: every first ask counted once`); assert.equal(c.flights, (q.stairs ?? []).filter(s => !s.spiral && !s.fallen).length); }
  assert.ok(paintCount(farm).plain >= 1, "a farm's ground is plain");
});
t("rs-4 a resend keeps the mode; the bridge is never handed a stored or practice ask; the tallies", () => {
  const a = retryArgs({ floor: "ground", size: "1K", fresh: true, sample: 2, practice: true, seq: 1 });
  assert.equal(a.opts.fresh, true); assert.equal(a.opts.sample, 2); assert.equal(a.opts.practice, true);
  const s = retryArgs({ stairs: "st", attempt: 2, size: "1K", practice: true }); assert.deepEqual([s.opts.fresh, s.opts.sample, s.opts.practice], [false, 1, true]);
  assert.deepEqual(modeOf({}), { fresh: false, sample: 1, practice: false, batch: false, bench: null }); assert.deepEqual(modeFields(modeOf({})), {}, "a plain paid ask carries no mode fields");
  assert.deepEqual(modeFields({ fresh: true, sample: 3, practice: true }), { fresh: true, sample: 3, practice: true });
  assert.ok(forBridge({}) && !forBridge({ from: "store" }) && !forBridge({ practice: true }));
  /* pending() on a fake page: the oldest waiting paint ask the bridge may take */
  const ask = (seq, x = {}) => ({ state: "waiting", seq, at: 1000 + seq, launch: "L", src: `s${seq}`, prompt: "p", ...x });
  const scene = (id, p) => ({ id, getFlag: (_, f) => (f === "paint" ? p : null) });
  const was = globalThis.game;
  globalThis.game = { world: { id: "w", lastPlayed: "L" }, time: { serverTime: 5000 }, settings: { get: () => ({}) },
    scenes: { contents: [scene("a", ask(1, { from: "store" })), scene("b", ask(2, { practice: true })), scene("c", ask(3)), scene("d", ask(0, { state: "done" }))] } };
  try { assert.equal(pending()?.sceneId, "c"); globalThis.game.scenes.contents.pop(); globalThis.game.scenes.contents.pop(); assert.equal(pending(), null); }
  finally { globalThis.game = was; }
  /* the scene's tally and the world's paid counts: one step an ask, reused and practice asks cost nothing and count in no rate */
  let tl = tallyAdd(null, { cost: 0.034, look: { text: "x", cost: 0.01 }, round: 1 });
  tl = tallyAdd(tl, { cost: 0, reused: { cost: 0.034 }, look: { text: "x", cost: 0 } }); tl = tallyAdd(tl, { cost: 0, practice: true });
  assert.deepEqual(tl, { paid: 1, reused: 1, practice: 1, looks: 1, dollars: 0.044 }); assert.equal(tallyWords(tl), "paid 1, reused 1, practice 1, about $0.04");
  let st = statsAdd(null, { look: "count", round: 1, cost: 0.034 });
  st = statsAdd(st, { look: "count", round: 2, cost: 0.034 }); st = statsAdd(st, { part: "surround", cost: 0.034 }); st = statsAdd(st, { stairs: "s1", cost: 0.034 }); st = statsAdd(st, { stairs: "s1", attempt: 2, cost: 0.034 });
  st = statsAdd(st, { look: "count", round: 1, reused: { cost: 1 } }); st = statsAdd(st, { look: "count", round: 1, practice: true });
  assert.deepEqual(st, { first: 1, repaints: 1, flights: 1, sheets: 2, pictures: 5, dollars: 0.17, sizes: { "1K": { pictures: 5, dollars: 0.17 } } });
  /* review A7: each size keeps its own price once it has 20 pictures; a size with too few starts from its starting price, not the other's */
  let big = null; for (let i = 0; i < 20; i++) big = statsAdd(big, { look: "count", round: 1, cost: 0.07, size: "2K" });
  assert.ok(Math.abs(estimate({ checked: 0, plain: 1, flights: 0, least: 1, most: 1 }, big, "2K").price - 0.07) < 1e-9); assert.equal(estimate({ checked: 0, plain: 1, flights: 0, least: 1, most: 1 }, big, "1K").price, START.price["1K"]);
});

/* ---------- 0.9.0 (cheaper painting): the painter benchmark (bench.mjs) ---------- */
/* each case's prompt and look hashed (SHA-256, first 16 hex) from the real requestPaint on a scene laid out as a painted build, and the
   stairs' words as requestStairs composed them, BEFORE the composer (writer.mjs `askWords`, stairs.mjs `stairsWords`) was taken out of them:
   the refactor must leave every byte as it was. From now on pb-gate guards them. (Castles part 3, run 3, ledger L28-2: fort-stable's frame
   grows round its trough, so its words' positions moved: re-pinned, with a waiver in tools/bench/waivers.json. Castles part 3, run 5: the fort keep's frame takes in the ward's garden beds and water butt beside it, so its frame grew and its positions moved: re-pinned, with a waiver. 0.9.2: every case's words name the setting and its signs of use and each roof's form: all nine re-pinned, a waiver each.) */
const PINNED = { "smithy-ground": ["61a8d31403ecaef6", "9994150b1170af46"], "house-upper": ["b56b48725adf9bf3", "1e0184fb11a68092"], "house-stairs": ["ab5e0ca807d224bc",null], "farm-ground": ["2a55a6191836d8d1",null], "fort-keep": ["181487b03f4c3bde", "51d8d2d2afe45576"], "fort-stable": ["f7083f9fea643386", "f20e2b02b5f5c023"], "fort-guardroom": ["2d7d23b693e22f73", "d8c5f14677cdf6d4"], "crypt": ["61a2af451bad631c", "a8f6c2432fe32836"], "inn-roof": ["c20297bbcaa64aba",null] };
const benchAsks = (() => { const m = new Map(); return id => { if (!m.has(id)) { const c = CASES.find(x => x.id === id), place = benchPlace(c.brief); m.set(id, { c, place, a: caseAsk(place, c) }); } return m.get(id); }; })();
await ta("pb-1 all nine cases resolve on today's code and compose an ask: a look exactly for the checked asks, none for the ground, a roof or a flight", async () => {
  assert.equal(CASES.length, 9); assert.equal(new Set(CASE_IDS).size, 9);
  const plainCase = new Set(["farm-ground", "inn-roof", "house-stairs"]);
  for (const id of CASE_IDS) { const { c, place, a } = benchAsks(id);
    assert.ok(a.prompt.length > 200, `${id}: a prompt`); assert.ok(a.prompt.length <= PROMPT_MAX, `${id}: inside what the bridge takes`);
    assert.equal(!!a.look, !plainCase.has(id), `${id}: the look`);
    assert.match(a.aspect, /^\d+:\d+$/);
    if (c.flight) assert.ok(place.stairs.some(f => f.id === a.flight)); else assert.ok(place.floors.some(f => f.id === a.floor), id);
    if (c.frame) { const R = framesOf(place, place.floors.find(f => f.id === a.floor))[a.fi]; assert.ok(R, id); assert.ok(c.frame(R, place, place.floors.find(f => f.id === a.floor)), id); }
    assert.equal(place.yard?.season ?? "summer", "summer", `${id}: the season fixed, not the game clock's`); }
  const fort = benchAsks("fort-keep"), keepR = framesOf(fort.place, fort.place.floors[0])[fort.a.fi];
  assert.equal(keepR.bld, "keep"); assert.equal(benchAsks("fort-stable").a.floor, "ground"); assert.notEqual(benchAsks("fort-stable").a.fi, fort.a.fi);
  /* the guardroom is on the keep's ground floor (fort-keep's frame), so its case is the keep's floor with the captain's room: since castles part 2, the top storey */
  assert.ok(fort.place.floors[0].rooms.some(r => r.purpose === "guardroom" && r.bld === "keep")); assert.equal(benchAsks("fort-guardroom").a.floor, "top");
  assert.equal(benchAsks("farm-ground").a.only, "surround"); assert.equal(benchAsks("smithy-ground").a.fi, null); assert.equal(benchAsks("house-stairs").a.flight, "stair-upper");
  assert.ok(framesOf(benchAsks("inn-roof").place, benchAsks("inn-roof").place.floors[1])[benchAsks("inn-roof").a.fi].roof);
  /* a layout that no longer has what a case names says so in words, never points at another building */
  const q = JSON.parse(JSON.stringify(fort.place)); q.buildings = q.buildings.filter(b => b.id !== "stable"); for (const f of q.floors) { f.rooms = f.rooms.filter(r => r.bld !== "stable"); f.pieces = f.pieces.filter(p => p.bld !== "stable"); }
  assert.throws(() => resolveCase(q, CASES.find(x => x.id === "fort-stable")), /fort-stable finds 0 frames on the ground floor.*layout changed/);
  assert.throws(() => resolveCase({ ...benchAsks("house-stairs").place, stairs: [] }, CASES.find(x => x.id === "house-stairs")), /finds 0 flights/);
});
await ta("pb-1 the composer gives every case's words byte for byte as before the refactor (the pinned hashes)", async () => {
  for (const id of CASE_IDS) { const { a } = benchAsks(id);
    assert.equal(await promptHash(a.prompt), PINNED[id][0], `${id}: the prompt`); assert.equal(a.look ? await promptHash(a.look) : null, PINNED[id][1], `${id}: the look`); }
  assert.equal(await promptHash("abc"), "ba7816bf8f01cfea", "SHA-256, the first 16 hex characters");
  assert.equal(askText({ prompt: "p" }), '["p",""]');
});
t("pb-2 summarise and score: hand-made samples with a failed, an unlabelled and a stairs one", () => {
  const look = (major, added = [], missing = []) => ({ major, added, missing });
  const S = [
    { case: "x", sample: 1, runs: 4, repaint: true, cost: 0.034, lookCost: 0.01, look: look(3, [{ major: true }, { major: true, second: true }, { major: true, moved: true }, { major: false }], [{ major: true, moved: true }, { major: true, moved: false }, { major: false }]) },
    { case: "x", sample: 2, runs: 0, repaint: false, cost: 0, lookCost: 0, reused: true, look: look(0) },
    { case: "x", sample: 3, runs: 1, repaint: false, cost: 0.034, lookCost: 0, look: { none: "the look failed" } },
    { case: "x", sample: 4, failed: "No painter answered in 15 minutes." }
  ];
  assert.deepEqual(lookKinds(S[0].look), { added: 1, doubled: 1, moved: 1, missing: 1 });
  const s = summarise(S);
  assert.deepEqual(s, { n: 4, failed: 1, repaint: 1, runsMean: 1.67, majorMean: 1.5, added: 1, doubled: 1, moved: 1, missing: 1, spillMean: null, spillOver: null, dollars: 0.078 });
  const st = summarise([{ case: "y", sample: 1, spill: { worst: 14, limit: 12, over: true }, cost: 0.034 }, { case: "y", sample: 2, spill: { worst: 6, limit: 12, over: false }, cost: 0.034 }]);
  assert.equal(st.spillOver, 1); assert.equal(st.spillMean, 10); assert.equal(st.repaint, null); assert.equal(st.added, null);
  assert.deepEqual(summarise([{ case: "g", sample: 1, plain: true, cost: 0.034 }]).repaint, null, "the ground has no pixel check");
  const labels = { "x/1": { bad: true, added: 1, doubled: 1, moved: 1, missing: 1 }, "x/2": { bad: false }, "x/3": { bad: true, swapped: true }, "x/4": { bad: true }, "y/1": { bad: true, spill: true }, "y/2": { bad: true, spill: true } };
  const sc = score(S, labels);
  assert.equal(sc.labelled, 3); assert.equal(sc.unlabelled, 0);
  assert.deepEqual(sc.pixel, { tp: 1, fp: 0, tn: 1, fn: 1 }); assert.deepEqual(sc.look, { tp: 1, fp: 0, tn: 1, fn: 0 }, "a sample with no look isn't the look's");
  assert.deepEqual(sc.truth, { bad: 0.67, spill: 0, added: 0.33, doubled: 0.33, moved: 0.33, missing: 0.33, swapped: 0.33 });
  const s2 = score([...S, { case: "x", sample: 5, runs: 9, repaint: true }], {}); assert.equal(s2.labelled, 0); assert.equal(s2.unlabelled, 4); assert.equal(s2.pixel, null); assert.equal(s2.truth, null);
  /* stairs: the spill over the limit is the pixel side's verdict */
  assert.deepEqual(score([{ case: "y", sample: 1, spill: { worst: 14, limit: 12, over: true } }, { case: "y", sample: 2, spill: { worst: 6, limit: 12, over: false } }], labels).pixel, { tp: 1, fp: 0, tn: 0, fn: 1 });
  /* the ledger line: every field ledger.py checks, in its type */
  const L = ledgerLine("fort-stable", S.map(x => ({ ...x, promptHash: "0123456789abcdef", model: "m" })), { date: "2026-12-18", build: "0.9.0", run: "r1", batch: true, labels });
  assert.deepEqual(Object.keys(L), ["date", "build", "run", "case", "prompt", "model", "thinking", "batch", "n", "failed", "repaint", "runsMean", "majorMean", "added", "doubled", "moved", "missing", "spillOver", "dollars", "labelled", "truth", "pixel", "look", "note"]);
  assert.equal(L.prompt, "0123456789abcdef"); assert.equal(L.labelled, 3); assert.deepEqual(Object.keys(L.truth), ["bad", "added", "doubled", "moved", "missing", "swapped", "spill"]); assert.equal(L.thinking, null);
  assert.equal(ledgerLine("fort-stable", S, { date: "d", build: "b", run: "r" }).truth, null);
  assert.equal(verdictWords(S[0]), "#1 · runs 4 REPAINT · look 3 major REPAINT"); assert.equal(verdictWords(S[3]), "#4 failed");
  assert.ok(sameModel({ a: 1, b: { c: [1, 2], d: undefined } }, { b: { c: [1, 2] }, a: 1 }) && !sameModel({ a: 1 }, { a: 2 }) && !sameModel(null, {}));
  assert.equal(stableJson({ b: 1, a: 2 }), '{"a":2,"b":1}');
});
await ta("pb-3 batch and bench ride every ask of a chain; a bench ask counts in no rate; a batch ask waits 45 minutes", async () => {
  const bench = { case: "fort-keep", run: "r1" };
  assert.deepEqual(modeOf({ batch: true, bench, sample: 3 }), { fresh: false, sample: 3, practice: false, batch: true, bench });
  assert.deepEqual(modeFields({ batch: true, bench }), { batch: true, bench }); assert.deepEqual(modeFields({ batch: false, bench: null }), {});
  const a = retryArgs({ floor: "ground", part: "frame", fi: 2, size: "1K", batch: true, bench, sample: 2, seq: 1 });
  assert.equal(a.opts.batch, true); assert.deepEqual(a.opts.bench, bench); assert.equal(a.opts.sample, 2); assert.equal(a.opts.only, "frame"); assert.equal(a.opts.fi, 2);
  assert.equal(retryArgs({ floor: "ground", part: "surround", bench }).opts.only, "surround"); assert.equal(retryArgs({ floor: "ground", part: "surround" }).opts.only, undefined, "a build's own resend asks as it always did");
  assert.deepEqual(retryArgs({ stairs: "s", batch: true, bench }).opts.bench, bench);
  assert.deepEqual(statsAdd(null, { look: "count", round: 1, cost: 0.034, bench }), STATS0, "a benchmark's sample is in no rate");
  assert.deepEqual(tallyAdd(null, { cost: 0.034, bench }).paid, 1, "but the scene's tally counts it");
  assert.equal(stageOf({ state: "done", bench, check: { bench: true } }, { server: 0, local: 0 }).text, "A painter benchmark sample, judged.", "the panel never calls a sample a build's checked painting");
  const was = globalThis.game;
  try {
    globalThis.game = { world: { lastPlayed: "L" }, time: { serverTime: 100 * 60e3 } };
    const at = m => 100 * 60e3 - m * 60e3;
    assert.equal(STALE_MS, 15 * 60e3); assert.equal(BATCH_STALE_MS, 45 * 60e3);
    assert.ok(!stale({ at: at(14), launch: "L" }) && stale({ at: at(16), launch: "L" }), "a plain ask: 15 minutes");
    assert.ok(!stale({ at: at(16), launch: "L", batch: true }) && !stale({ at: at(44), launch: "L", batch: true }) && stale({ at: at(46), launch: "L", batch: true }), "a batch ask: 45 minutes");
    assert.ok(stale({ at: at(1), launch: "other", batch: true }), "an earlier launch's ask is stale whatever it is");
    /* requestPaint on a fake fort laid out as a build: a bench ask asks one part alone, carrying bench and batch; a build's first ask is the ground */
    const { place } = benchAsks("fort-keep"), floors = {};
    for (const f of place.floors) { const Rs = framesOf(place, f); floors[f.id] = { photo: "p.jpg", pad: padTo(place) };
      if (Rs.length) { const list = Rs.map(R => ({ R, photo: `f-${R.bld}.jpg`, pad: padTo(framed(place, forPainter(f), R).place) })); floors[f.id].frame = { ...list[0], list, around: "a.jpg", aroundPad: padTo(place) }; } }
    const st = { model: place, floors }; let ask = null, writes = 0;
    const scene = { getFlag: (_, k) => (k === "place" ? st : null), update: async u => { writes++; ask = u["flags.angel-map-generator.paint"]; } };
    globalThis.game = { settings: { get: () => "paid" }, time: { serverTime: 1 }, world: { lastPlayed: "L", id: "w" }, user: { id: "u" } };
    const wf = globalThis.fetch, wfo = globalThis.foundry, ww = console.warn;
    globalThis.fetch = async () => { throw new Error("offline"); }; globalThis.foundry = { data: { operators: { ForcedReplacement: { create: v => v } } } }; console.warn = () => {};
    try {
      const stable = framesOf(place, place.floors[0]).findIndex(R => R.bld === "stable");
      await requestPaint(scene, "ground", { fi: stable, bench, batch: true, sample: 2 });
      assert.equal(ask.part, "frame"); assert.equal(ask.fi, stable); assert.equal(ask.src, "f-stable.jpg"); assert.deepEqual(ask.bench, bench); assert.equal(ask.batch, true); assert.equal(ask.sample, 2); assert.ok(ask.look);
      assert.equal(await promptHash(ask.prompt), PINNED["fort-stable"][0], "the live ask's words are the case's");
      await requestPaint(scene, "ground", { only: "surround", bench }); assert.equal(ask.part, "surround"); assert.equal(ask.src, "a.jpg"); assert.ok(!ask.look); assert.equal(ask.batch, undefined);
      await requestPaint(scene, "ground", { fi: 0 }); assert.equal(ask.part, "surround", "without bench, the build's order: the ground first"); assert.equal(ask.bench, undefined);
      await assert.rejects(requestPaint(scene, "ground", { fi: stable }), /aren't painted and joined yet/, "without bench, a later frame waits for the ones before it");
      await assert.rejects(requestPaint({ getFlag: (_, k) => (k === "place" ? { model: benchAsks("smithy-ground").place, floors: { ground: { photo: "p", pad: padTo(benchAsks("smithy-ground").place) } } } : null), update: async () => {} }, "ground", { only: "surround", bench }), /no frames/);
      assert.equal(writes, 3, "a bench ask writes only its ask (no ground taken over)");
    } finally { globalThis.fetch = wf; globalThis.foundry = wfo; console.warn = ww; }
  } finally { globalThis.game = was; }
});
t("pb-4 pending hands the bridge a batch ask's batch, and still withholds stored and practice asks", () => {
  const ask = (seq, x = {}) => ({ state: "waiting", seq, at: 1000 + seq, launch: "L", src: `s${seq}`, prompt: "p", ...x });
  const scene = (id, p) => ({ id, getFlag: (_, f) => (f === "paint" ? p : null) });
  const was = globalThis.game;
  globalThis.game = { world: { id: "w", lastPlayed: "L" }, time: { serverTime: 5000 }, settings: { get: () => ({}) },
    scenes: { contents: [scene("a", ask(1, { from: "store", batch: true })), scene("b", ask(2, { practice: true, batch: true })), scene("c", ask(3, { batch: true, bench: { case: "crypt", run: "r" } })), scene("d", ask(4))] } };
  try {
    const p = pending(); assert.equal(p.sceneId, "c"); assert.equal(p.batch, true); assert.equal(p.bench, undefined, "the bridge needs no bench");
    assert.equal(pending(["c|3"]).sceneId, "d"); assert.equal("batch" in pending(["c|3"]), false, "a plain ask carries no batch");
    globalThis.game.scenes.contents.splice(2); assert.equal(pending(), null, "stored and practice asks, batch or not, are never the bridge's");
  } finally { globalThis.game = was; }
});
t("pb-5 tools/bench/cases.json lists exactly the cases' ids", () => {
  assert.deepEqual(JSON.parse(readFileSync(new URL("../bench/cases.json", import.meta.url), "utf8")).cases, CASE_IDS);
});
await ta("pb-gate a benchmark case's words are the ones its latest benchmark line measured, or a waiver says why not", async () => {
  const lines = readFileSync(new URL("../ledger/painter.jsonl", import.meta.url), "utf8").split("\n").filter(l => l.trim()).map(l => JSON.parse(l));
  const waivers = JSON.parse(readFileSync(new URL("../bench/waivers.json", import.meta.url), "utf8"));
  if (!lines.length) { console.log("pb-gate: no benchmark lines yet, nothing to hold"); return; }
  for (const id of CASE_IDS) {
    const mine = lines.filter(l => l.case === id && !l.way && !l.asked); if (!mine.length) continue;   /* 0.9.0 (slice C): a fix run's lines measure fix words, not the case's; castles part 3, run 2: a run on a chosen model (`asked`) is no line of the bridge's own model */
    const now = await promptHash(askText(benchAsks(id).a)), last = mine[mine.length - 1];
    if (now === last.prompt) continue;
    const w = waivers.find(x => x.case === id && x.prompt === now && String(x.reason ?? "").trim());
    assert.ok(w, `The painter's words for ${id} changed since its last benchmark line: run the benchmark for that case (api.bench.run({ cases: ["${id}"] })) and add its line, or add a waiver with the reason. (Words now ${now}, last line ${last.prompt}.)`);
  }
});

/* ---------- 0.9.0 (cheaper painting, slice C): contained fixes (mask.mjs) ---------- */
t("mk-1 contain: outside the rectangles every pixel is the sent picture's, exactly; the feather lies inside the rectangles only", () => {
  const w = 40, h = 30, sent = new Uint8ClampedArray(w * h * 4), ans = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) { sent.set([(i * 7) % 256, (i * 13) % 256, (i * 31) % 256, 255], i * 4); ans.set([255 - (i % 256), (i * 3) % 256, 17, 255], i * 4); }
  const rects = [{ x: 5, y: 4, w: 12, h: 10 }, { x: 25, y: 15, w: 10, h: 12 }], inside = (x, y) => rects.some(r => x + 0.5 > r.x && x + 0.5 < r.x + r.w && y + 0.5 > r.y && y + 0.5 < r.y + r.h);
  for (const feather of [0, 1, 4]) {
    const out = containPixels(sent, ans, w, h, rects, feather);
    assert.equal(out.length, sent.length);
    let outsideSame = 0, insideChanged = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const k = (y * w + x) * 4;
      if (!inside(x, y)) { for (let c = 0; c < 4; c++) assert.equal(out[k + c], sent[k + c], `feather ${feather}: (${x}, ${y}) outside changed`); outsideSame++; }
      else if (out[k] !== sent[k] || out[k + 1] !== sent[k + 1] || out[k + 2] !== sent[k + 2]) insideChanged++; }
    assert.ok(outsideSame > 0 && insideChanged > 0, `feather ${feather}`);
    /* well inside: the answer itself; at the border with a feather: between the two */
    const k = (9 * w + 11) * 4; assert.deepEqual([...out.slice(k, k + 3)], [...ans.slice(k, k + 3)], `feather ${feather}: the middle is the answer`);
    if (feather >= 4) { const b = (4 * w + 11) * 4, wt = maskWeights(w, h, rects, feather)[4 * w + 11]; assert.ok(wt > 0 && wt < 1, "the border pixel is blended");
      assert.equal(out[b], Math.round(sent[b] * (1 - wt) + ans[b] * wt)); }
  }
  /* no rectangles: the sent picture, untouched */
  assert.deepEqual([...containPixels(sent, ans, w, h, [], 4)], [...sent]);
  /* the weights: 0 outside, rising inside over the feather, 1 past it */
  const wt = maskWeights(20, 20, [{ x: 4, y: 4, w: 12, h: 12 }], 4);
  assert.equal(wt[3 * 20 + 10], 0); assert.ok(wt[4 * 20 + 10] > 0 && wt[4 * 20 + 10] < 0.2); assert.equal(wt[10 * 20 + 10], 1);
  /* review C13: a side on the picture's own border is not feathered (the answer shows whole up to it); the inner sides still are */
  const edge = maskWeights(20, 20, [{ x: 0, y: 0, w: 12, h: 20 }], 4);
  assert.equal(edge[10 * 20 + 0], 1, "left side on the border: whole"); assert.equal(edge[0 * 20 + 5], 1, "top on the border: whole"); assert.equal(edge[19 * 20 + 5], 1, "bottom on the border: whole");
  assert.ok(edge[10 * 20 + 11] > 0 && edge[10 * 20 + 11] < 0.2, "the inner right side still feathered"); assert.equal(edge[10 * 20 + 12], 0);
  /* review C12: two overlapping rectangles are their union, not their bounding box; where they overlap the larger weight, no seam */
  const two = [{ x: 2, y: 2, w: 8, h: 4 }, { x: 6, y: 2, w: 4, h: 14 }], u = maskWeights(20, 20, two, 0);
  assert.equal(u[12 * 20 + 3], 0, "the bounding box's empty corner stays the sent picture"); assert.equal(u[3 * 20 + 3], 1); assert.equal(u[12 * 20 + 7], 1);
  const uf = maskWeights(20, 20, two, 1); assert.equal(uf[5 * 20 + 8], 1, "the first one's feathered border, inside the second: whole (no seam)");
});
t("mk-2 a fix's rectangles: each spot and asked piece grown by half a square, in the sent picture's pixels, clamped to it and merged where they meet", () => {
  /* review C12: kept apart (their union is the area), never merged into a bounding box */
  assert.deepEqual(clampRects([{ x: 8, y: 8, w: 10, h: 10 }, { x: 0, y: 0, w: 10, h: 10 }, { x: 40, y: 40, w: 5, h: 5 }]), [{ x: 0, y: 0, w: 10, h: 10 }, { x: 8, y: 8, w: 10, h: 10 }, { x: 40, y: 40, w: 5, h: 5 }], "overlapping kept apart, in order");
  assert.deepEqual(clampRects([{ x: -5, y: -3, w: 10, h: 10 }, { x: 95, y: 45, w: 20, h: 20 }, { x: 120, y: 0, w: 5, h: 5 }], 100, 50), [{ x: 0, y: 0, w: 5, h: 7 }, { x: 95, y: 45, w: 5, h: 5 }], "clamped to the picture, one wholly outside dropped");
  assert.deepEqual(clampRects([{ x: 0.4, y: 0.6, w: 2.2, h: 1 }]), [{ x: 0, y: 0, w: 3, h: 2 }], "whole pixels, never smaller");
  const pad = padTo(place), W = pad.cols * 64, H = pad.rows * 64, s = 64;
  const p0 = standing(floor)[0], p1 = standing(floor)[1];
  const spot = { zone: "x", box: { x: 2, y: 2, w: 1, h: 1 }, near: [], words: "w" };
  const r1 = rectsOfSpots(place, floor, { spots: [spot], missing: [] }, pad, W, H);
  assert.deepEqual(r1, [{ x: Math.floor((pad.ox + 2 - GROW) * s), y: Math.floor((pad.oy + 2 - GROW) * s), w: (1 + 2 * GROW) * s, h: (1 + 2 * GROW) * s }]);
  /* a moved piece's own place, a spot's near piece and a missing piece are each the fix's to change too */
  const r2 = rectsOfSpots(place, floor, { spots: [{ ...spot, piece: p0.id ?? p0.label, moved: true }], missing: [{ piece: p1.id ?? p1.label, pct: { x: 50, y: 50 } }] }, pad, W, H);
  const covers = (rs, p) => rs.some(r => r.x <= (pad.ox + p.x) * s && r.y <= (pad.oy + p.y) * s && r.x + r.w >= (pad.ox + p.x + p.w) * s && r.y + r.h >= (pad.oy + p.y + p.h) * s);
  assert.ok(covers(r2, p0) && covers(r2, p1) && covers(r2, spot.box), "the spot, the moved piece's place and the missing piece's");
  for (const r of r2) assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.w <= W && r.y + r.h <= H && Number.isInteger(r.x) && Number.isInteger(r.w));
  /* a missing piece the model doesn't have: its centre's square; a spot at the map's corner is clamped */
  const r3 = rectsOfSpots(place, floor, { spots: [{ box: { x: -pad.ox - 1, y: -pad.oy - 1, w: 1, h: 1 } }], missing: [{ piece: "nothing", pct: { x: 50, y: 50 } }] }, pad, W, H);
  assert.equal(r3.length, 2); assert.deepEqual(r3[0], { x: 0, y: 0, w: s / 2, h: s / 2 }); assert.ok(r3[1].x <= W / 2 && r3[1].x + r3[1].w >= W / 2);
  /* review C3: the spots the build makes carry their box in the map's squares (fixSpots from the pixel check's runs, lookSpots from a real
     look's answer), and the rectangles cover them in the sent picture's pixels */
  const jr = { flagged: [{ x: 3, y: 3, zone: floor.rooms[0].id, run: true }, { x: 4, y: 3, zone: floor.rooms[0].id, run: true }], runs: 2 };
  const look = judgeLook(place, floor, JSON.stringify({ added: [{ what: "a pile of sacks", x: 30, y: 30, w: 5, h: 5, furniture: false }], missing: [] }), pad);
  const fx = fixOf(place, floor, jr, look, true, pad);
  assert.equal(fx.spots.length, 2); for (const sp of fx.spots) assert.ok([sp.box.x, sp.box.y, sp.box.w, sp.box.h].every(Number.isFinite), JSON.stringify(sp));
  const rr = rectsOfSpots(place, floor, fx, pad, W, H);
  for (const sp of fx.spots) assert.ok(rr.some(r => r.x <= (pad.ox + sp.box.x) * s + 1 && r.x + r.w >= (pad.ox + sp.box.x + sp.box.w) * s - 1 && r.y <= (pad.oy + sp.box.y) * s + 1 && r.y + r.h >= (pad.oy + sp.box.y + sp.box.h) * s - 1), JSON.stringify(sp.box));
  const lsq = fx.spots[1].box; assert.ok(Math.abs((pad.ox + lsq.x) / pad.cols - 0.30) < 0.01, "a look spot's box: its left edge at 30% of the picture, in squares");
  assert.deepEqual(rectsOfSpots(place, floor, { spots: [], missing: [] }, pad, W, H), [], "no spots, no rectangles: nothing of the answer is laid");
});
t("mk-3 a sheet's rectangles: its two placeholders grown by a small margin, inside the sheet", () => {
  for (const sh of [SHEET, SHEET2]) {
    const r = rectsOfSheet({}, sh); assert.equal(r.length, 2, `${sh.aspect}: two apart`);
    for (const i of [0, 1]) { const q = placeholder(i, sh), m = SHEET_MARGIN * Math.min(q.w, q.h), R = r[i];
      assert.ok(R.x <= q.x - m + 1 && R.y <= q.y - m + 1 && R.x + R.w >= q.x + q.w + m - 1 && R.y + R.h >= q.y + q.h + m - 1, `${sh.aspect} ${i}: holds the placeholder and its margin`);
      assert.ok(R.x >= q.x - m - 1 && R.x + R.w <= q.x + q.w + m + 1, `${sh.aspect} ${i}: no more`);
      assert.ok(R.x >= 0 && R.y >= 0 && R.x + R.w <= sh.w && R.y + R.h <= sh.h); }
    /* the spill bands (0.25 to 0.6 of a square out) lie wholly outside: a contained sheet measures nothing there */
    const q = placeholder(0, sh); assert.ok(r[0].y + r[0].h <= q.y + q.h + SPILL.from * sh.sq, "the spill band is outside the rectangle");
  }
});
await ta("mk-4 the store's key: unchanged when no way is set (pinned before slice C), different per way, model and rectangles", async () => {
  const base = { bytes: new Uint8Array([1, 2, 3, 4]), prompt: "paint it", look: "count it", aspect: "4:3", size: "1K", attempt: 1, sample: 1, practice: false };
  /* keyOf of the code before slice C, on these inputs (rs-1's own) */
  assert.equal(await keyOf(base), "5c78ffdd9731c220a78522d52b7d26d9ed9365701c786174500b1f0344e8961e");
  assert.equal(await keyOf({ ...base, attempt: 2, sample: 3, practice: true, size: "2K" }), "0d281c3841135463dd5284c0cf8fcaecebb9d925dab5ae3e5ea582cf8f295d28");
  assert.equal(await keyOf({ ...base, model: null, way: null, rects: null }), await keyOf(base), "nothing set: the old key");
  /* review C6: contain sends Google what plain sends, so its key IS the plain key; only the mask way is another ask (model and rectangles) */
  const rects = [{ x: 1, y: 2, w: 3, h: 4 }], plainKey = await keyOf(base);
  for (const x of [{ way: "plain", rects }, { way: "contain", rects }, { way: "contain", rects: [{ x: 1, y: 2, w: 3, h: 5 }] }, { model: "another-model" }, { way: "contain" }]) assert.equal(await keyOf({ ...base, ...x }), plainKey, JSON.stringify(x));
  const keys = new Set([plainKey]);
  for (const x of [{ way: "mask", rects, model: MASK_MODEL }, { way: "mask", rects: [{ x: 1, y: 2, w: 3, h: 5 }], model: MASK_MODEL }, { way: "mask", rects, model: "another-model" }]) keys.add(await keyOf({ ...base, ...x }));
  assert.equal(keys.size, 4, "each mask's model and rectangles its own key");
  assert.equal(await keyOf({ ...base, way: "mask", rects, model: MASK_MODEL }), await keyOf({ ...base, way: "mask", rects: [{ x: 1, y: 2, w: 3, h: 4 }], model: MASK_MODEL }), "the same rectangles, the same key");
  /* review C4: askKey reads a masked ask's model from `maskModel` (set at send time), never `model` (the answer's): a done plain flag
     keys as its waiting ask did, and so does a done masked one */
  const was = globalThis.fetch; globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new Uint8Array([1, 2, 3, 4]).buffer });
  try {
    const waiting = { src: "s.jpg?v=1", prompt: "paint it", look: "count it", aspect: "4:3", size: "1K" }, k0 = await askKey(waiting);
    assert.equal(k0, await keyOf(base));
    assert.equal(await askKey({ ...waiting, state: "done", model: "gemini-image-x", path: "p.jpg", look: "count it" }), k0, "a done plain flag keys as its waiting ask");
    assert.equal(await askKey({ ...waiting, way: "contain", contain: { rects, w: 9, h: 9 } }), k0, "a contained ask: the plain key");
    const mw = { ...waiting, way: "mask", contain: { rects, w: 9, h: 9 }, maskModel: MASK_MODEL }, km = await askKey(mw);
    assert.notEqual(km, k0); assert.equal(km, await keyOf({ ...base, way: "mask", rects, model: MASK_MODEL }));
    assert.equal(await askKey({ ...mw, state: "done", model: "what the painter said" }), km, "a done masked flag keys as its waiting ask");
    assert.deepEqual(maskFields({ way: "mask" }), {}, "a mask way with no rectangles (asked plain) adds nothing");
  } finally { globalThis.fetch = was; }
});
await ta("mk-5 pending hands the bridge a masked ask's model and mask and never batches it; a contained ask goes as a plain one", async () => {
  const ask = (seq, x = {}) => ({ state: "waiting", seq, at: 1000 + seq, launch: "L", src: `s${seq}`, prompt: "p", ...x });
  const scene = (id, p) => ({ id, getFlag: (_, f) => (f === "paint" ? p : null) });
  const was = globalThis.game;
  globalThis.game = { world: { id: "w", lastPlayed: "L" }, time: { serverTime: 5000 }, settings: { get: () => ({}) },
    scenes: { contents: [scene("a", ask(1, { batch: true, way: "mask", maskModel: MASK_MODEL, mask: "worlds/w/angel-map-generator/m.png", contain: { rects: [], w: 1, h: 1 } })), scene("b", ask(2, { batch: true, way: "contain", contain: { rects: [], w: 1, h: 1 } })), scene("c", ask(3))] } };
  try {
    const p = pending(); assert.equal(p.sceneId, "a"); assert.equal(p.model, MASK_MODEL); assert.equal(p.mask, "worlds/w/angel-map-generator/m.png"); assert.equal("batch" in p, false, "a masked ask is never batched");
    const q = pending(["a|1"]); assert.equal(q.sceneId, "b"); assert.equal(q.batch, true); assert.equal("mask" in q || "model" in q || "contain" in q, false, "a contained ask goes as today's");
    const r = pending(["a|1", "b|2"]); assert.deepEqual(Object.keys(r).filter(k => ["model", "mask", "batch"].includes(k)), [], "a plain ask as before");
    assert.ok(!stale({ at: 5000 - 20 * 60e3, launch: "L", batch: true }) && stale({ at: 5000 - 20 * 60e3, launch: "L", batch: true, mask: "m.png" }), "a masked ask waits as an unbatched one");
  } finally { globalThis.game = was; }
});
t("mk-6 the repaint switch: with every kind on, the same decisions as before slice C; each kind can be turned off alone", () => {
  const j = runs => ({ runs, stairEnds: 0, flagged: [] }), lk = (added = [], missing = []) => ({ added, missing, major: added.filter(x => x.major).length + missing.filter(x => x.major && !x.moved).length });
  const cases = [[j(0), lk(), true], [j(3), lk(), true], [{ runs: 0, stairEnds: 1 }, lk(), true], [j(0), lk([{ major: true }]), true], [j(0), lk([{ major: true, moved: true }], [{ major: true, moved: true }]), true],
    [j(0), lk([], [{ major: true }]), true], [j(0), lk([{ major: false }], [{ major: false }]), true], [j(1), lk([{ major: true, second: true }]), false], [j(5), { added: [], missing: [], major: 0, error: "x" }, false], [j(2), null, false]];
  assert.deepEqual(REPAINT_FOR, { squares: true, added: true, moved: true, missing: true });
  for (const [jj, l, looked] of cases) { const major = looked ? l.major : 0;
    assert.equal(wantsRepaint(jj, l, looked), needsRepaint(jj) || major > 0, JSON.stringify([jj.runs, l?.major, looked])); }
  assert.equal(foundWords({ added: [{ what: "chest", major: true }, { what: "bed", major: true, moved: true }, { what: "cup" }], missing: [{ what: "bed", major: true, moved: true }, { what: "table", major: true }, { what: "stool" }] }), "chest, bed moved, table missing");
  const k = repaintKinds(lk([{ major: true }, { major: true, second: true }, { major: true, moved: true }, { major: false }], [{ major: true, moved: true }, { major: true }]));
  assert.deepEqual(k, { added: 2, moved: 1, missing: 1 });
  assert.equal(wantsRepaint(j(3), lk(), true, { ...REPAINT_FOR, squares: false }), false); assert.equal(wantsRepaint(j(0), lk([], [{ major: true }]), true, { ...REPAINT_FOR, missing: false }), false);
  assert.equal(wantsRepaint(j(0), lk([{ major: true, moved: true }]), true, { ...REPAINT_FOR, moved: false }), false); assert.equal(wantsRepaint(j(0), lk([{ major: true }]), true, { ...REPAINT_FOR, added: false }), false);
  /* the keep rule, taken out of afterPaint: the same answers as its inline form */
  const old = (first, now) => { const both = now.looked && first.looked, counted = both && now.counted, worse = counted ? 0 : CHANGE.lost * now.lost; return both ? first.score < now.score + worse : first.runs < now.runs + worse; };
  for (const first of [{ runs: 2, score: 6, looked: true }, { runs: 2, score: 6, looked: false }, { runs: 9, score: 30, looked: true }])
    for (const now of [{ runs: 1, score: 5, looked: true, counted: true, lost: 2 }, { runs: 1, score: 5, looked: true, counted: false, lost: 1 }, { runs: 3, score: 3, looked: false, counted: false, lost: 0 }, { runs: 0, score: 0, looked: true, counted: false, lost: 0 }])
      assert.equal(keepsFirst(first, now), old(first, now), JSON.stringify([first, now]));
  /* the fix's composition: pixel runs and look findings as spots, the asked pieces */
  const pad = padTo(place), fx = fixOf(place, floor, { flagged: [{ x: 3, y: 3, zone: floor.rooms[0].id, run: true }, { x: 4, y: 3, zone: floor.rooms[0].id, run: true }], runs: 2 }, lk(), true, pad);
  assert.equal(fx.spots.length, 1); assert.deepEqual(fx.missing, []); assert.deepEqual(fx.asked, [...new Set(fx.spots.flatMap(x => x.near ?? []))]);
});
await ta("mk-7 the way rides the chain: modeOf, modeFields, retryArgs and the queue keep it; a plain chain's fields are as before; a fix asked contained carries its rectangles", async () => {
  assert.deepEqual(modeOf({ way: "contain" }), { fresh: false, sample: 1, practice: false, batch: false, bench: null, way: "contain" });
  assert.deepEqual(modeOf({ way: "plain" }), modeOf({}), "plain is left out");
  assert.deepEqual(modeFields({ way: "mask" }), { way: "mask" }); assert.deepEqual(modeFields({ way: "plain" }), {}); assert.deepEqual(modeFields(modeOf({ way: "mask", batch: true })), { batch: true, way: "mask" });
  const fixBench = { case: "smithy-ground", run: "f1", fix: { of: 3, way: "mask" } };
  assert.deepEqual(modeFields({ bench: fixBench }).bench, fixBench, "a fix case's bench keeps which painting and which way");
  assert.equal(retryArgs({ floor: "ground", round: 2, way: "contain", seq: 1 }).opts.way, "contain"); assert.equal(retryArgs({ stairs: "s", way: "mask" }).opts.way, "mask");
  assert.equal(retryArgs({ floor: "ground" }).opts.way, undefined, "a plain resend as before");
  /* requestPaint on a fake smithy: a round-2 fix asked contained carries its rectangles in the first painting's pixels; plain carries none */
  const sm = benchAsks("smithy-ground").place, pad = padTo(sm), st = { model: sm, floors: { ground: { photo: "p.jpg", pad } } };
  let ask = null; const scene = { id: "S", getFlag: (_, k) => (k === "place" ? st : null), update: async u => { ask = u["flags.angel-map-generator.paint"]; } };
  const was = globalThis.game, wf = globalThis.fetch, wfo = globalThis.foundry, wi = globalThis.Image, ww = console.warn;
  globalThis.game = { settings: { get: () => "paid" }, time: { serverTime: 1 }, world: { lastPlayed: "L", id: "w" }, user: { id: "u" } };
  globalThis.fetch = async () => { throw new Error("offline"); }; globalThis.foundry = { data: { operators: { ForcedReplacement: { create: v => v } } } }; console.warn = () => {};
  globalThis.Image = class { set src(v) { this.naturalWidth = pad.cols * 50; this.naturalHeight = pad.rows * 50; setTimeout(() => this.onload(), 0); } };
  try {
    const spots = [{ zone: "x", box: { x: 3, y: 3, w: 2, h: 1 }, near: [], words: "the floor" }], fix = { src: "first.jpg", spots, missing: [] };
    await requestPaint(scene, "ground", { round: 2, fix, way: "contain" });
    assert.equal(ask.way, "contain"); assert.equal(ask.src, "first.jpg"); assert.deepEqual(ask.contain.rects, rectsOfSpots(sm, sm.floors[0], fix, pad, pad.cols * 50, pad.rows * 50));
    assert.equal(ask.contain.w, pad.cols * 50); assert.equal(ask.contain.feather, Math.round(0.25 * 50)); assert.equal(ask.model, undefined, "contain asks any model");
    const plainAsk = (await requestPaint(scene, "ground", { round: 2, fix }), ask); assert.equal(plainAsk.contain, undefined); assert.equal(plainAsk.way, undefined, "plain: the ask as before");
    await requestPaint(scene, "ground", { way: "contain" }); assert.equal(ask.contain, undefined, "a round-1 ask carries the way, not rectangles"); assert.equal(ask.way, "contain");
  } finally { globalThis.game = was; globalThis.fetch = wf; globalThis.foundry = wfo; globalThis.Image = wi; console.warn = ww; }
});
t("mk-8 the benchmark's fix cases: one ask a flagged sample a way, the flight's sheet once a way; the numbers by way; a line a way", () => {
  const rec = (sample, x = {}) => ({ case: "smithy-ground", run: "r1", sample, runs: 0, repaint: false, look: { major: 0, added: [], missing: [] }, ...x });
  const results = { "smithy-ground": [rec(1, { repaint: true, runs: 4 }), rec(2), rec(3, { look: { major: 1, added: [{ major: true, moved: true }], missing: [] } }), rec(4, { failed: "x" }), rec(5, { look: { none: "no look" } })],
    "farm-ground": [{ case: "farm-ground", sample: 1, plain: true }], "house-stairs": [{ case: "house-stairs", sample: 1, spill: { worst: 3, limit: 12, over: false } }], "inn-roof": [{ case: "inn-roof", sample: 1, plain: true }] };
  const jobs = fixJobs(results, WAYS);
  assert.deepEqual(jobs.filter(x => x.case === "smithy-ground").map(x => `${x.of}:${x.way}`), ["1:plain", "1:contain", "1:mask", "3:plain", "3:contain", "3:mask"], "the samples the build would repaint, each way");
  assert.deepEqual(jobs.filter(x => x.case === "house-stairs").map(x => `${x.of}:${x.way}`), ["1:plain", "1:contain", "1:mask"]);
  assert.equal(jobs.filter(x => x.case === "farm-ground" || x.case === "inn-roof").length, 0, "nothing judged, nothing fixed");
  assert.deepEqual(fixJobs(results, ["contain"]).map(x => x.way), ["contain", "contain", "contain"]);
  assert.ok(!recordWantsFix(rec(1, { repaint: true, way: "plain" })), "a fix record is never fixed again");
  assert.ok(!recordWantsFix(rec(3, { look: { major: 1, added: [{ major: true, moved: true }], missing: [] } }), { ...REPAINT_FOR, moved: false }), "REPAINT_FOR decides");
  const fx = (way, x) => ({ case: "smithy-ground", run: "f1", sample: 1, of: 1, way, runs: 1, cost: 0.034, lookCost: 0.01, before: { runs: 4, major: 2 }, look: { major: 1, added: [], missing: [] }, lost: 1, kept: "second", ...x });
  const recs = [fx("plain", { lost: 3, kept: "first" }), fx("plain", { of: 3, lost: 1 }), fx("contain", { lost: 0, look: { major: 0, added: [], missing: [] } }), fx("mask", { failed: "no", before: undefined })];
  const sum = fixSummary(recs);
  assert.deepEqual(Object.keys(sum), ["plain", "contain", "mask"]);
  assert.deepEqual(sum.plain, { n: 2, failed: 0, majorBefore: 2, majorAfter: 1, runsBefore: 4, runsAfter: 1, lost: 2, keptSecond: 0.5, spillMean: null, spillOver: null, spillRawMean: null, spillRawOver: null, dollars: 0.088 });
  /* review C14: a first painting with no look (major null) is left out of "major before", not counted as 0 */
  assert.equal(fixNumbers([fx("plain", { before: { runs: 4, major: null } }), fx("plain", { before: { runs: 2, major: 3 } })]).majorBefore, 3);
  assert.equal(fixNumbers([fx("plain", { before: { runs: 4, major: null } })]).majorBefore, null);
  /* review C7: a sheet's spill as it came back beside the contained one's */
  const sn = fixNumbers([{ way: "contain", spill: { worst: 0, over: false }, spillRaw: { worst: 20, over: true } }, { way: "contain", spill: { worst: 1, over: false }, spillRaw: { worst: 4, over: false } }]);
  assert.equal(sn.spillMean, 0.5); assert.equal(sn.spillRawMean, 12); assert.equal(sn.spillRawOver, 1);
  assert.equal(sum.contain.lost, 0); assert.equal(sum.contain.majorAfter, 0); assert.equal(sum.mask.failed, 1); assert.equal(sum.mask.keptSecond, null);
  assert.equal(fixNumbers([{ way: "mask", spill: { worst: 2, over: false }, cost: 0.03 }]).spillMean, 2);
  const L = ledgerLine("smithy-ground", recs.filter(r => r.way === "plain").map(r => ({ ...r, promptHash: "0123456789abcdef", model: "m" })), { date: "2026-12-18", build: "0.9.0", run: "f1", way: "plain" });
  assert.equal(L.way, "plain"); assert.equal(L.majorBefore, 2); assert.equal(L.lost, 2); assert.equal(L.keptSecond, 0.5);
  assert.equal("way" in ledgerLine("smithy-ground", [rec(1)], { date: "d", build: "b", run: "r" }), false, "a plain run's line as before");
  assert.equal(fixWords(fx("contain", { sample: 1 })), "runs 1 · look 1 major REPAINT · lost 1 · keeps second");
  /* the ledger takes a fix line and refuses a half one */
  const line = { ...L, model: "m", prompt: "0123456789abcdef" }, chk = o => execFileSync("python3", ["-c", `import sys, json; sys.path.insert(0, ${JSON.stringify(new URL("../ledger/", import.meta.url).pathname)}); import ledger; print(json.dumps(ledger.bench_problems([(1, json.loads(sys.argv[1]))])))`, JSON.stringify(o)], { encoding: "utf8" });
  assert.deepEqual(JSON.parse(chk(line)), []); assert.match(chk({ ...line, lost: undefined }), /missing/); assert.match(chk({ ...line, way: "sideways" }), /way/);
});
t("mk-9 the repaint switch on real looks: judgeLook's major is the sum of the kinds (free look and count), so every kind on decides as before", () => {
  const pad = padTo(place), ans = a => JSON.stringify(a);
  const box = q => [q.y, q.x, q.y + q.h, q.x + q.w].map((v, i) => Math.round(1000 * ((i % 2 ? pad.ox : pad.oy) + v) / (i % 2 ? pad.cols : pad.rows)));
  const zones = countZones(place, floor, pad), fair = zones.map(z => ({ zone: z.n, pieces: z.pieces.map(q => ({ kind: q.kind, box_2d: box(q) })) }));
  const room = zones.find(z => z.pieces.some(q => !COUNT.small.includes(q.kind)) && z.pieces.length > 1), big = room.pieces.find(q => !COUNT.small.includes(q.kind));
  const far = { ...big, x: room.room.x + room.room.w - big.w - (big.x > room.room.x + room.room.w / 2 ? room.room.w - big.w : 0), y: room.room.y + room.room.h / 2 - big.h / 2 };
  const looks = [
    judgeLook(place, floor, ans({ added: [{ what: "a washstand", x: 56, y: 62, w: 5, h: 5, furniture: true }, { what: "a bucket", x: 40, y: 50, w: 2, h: 2, furniture: false }, { what: "a pile of sacks", x: 30, y: 30, w: 5, h: 5 }], missing: [{ what: "a washstand", x: 85, y: 53 }] })),
    judgeLook(place, floor, ans({ added: [{ what: "a coal bin", x: 60, y: 60, w: 5, h: 7, furniture: true }], missing: [{ what: "a bin of coal", x: 14, y: 28 }] })),
    judgeLook(place, floor, ans({ added: [{ what: "a coal bin", x: 17, y: 28, w: 4, h: 6, furniture: true }], missing: [] })),
    judgeLook(place, floor, ans({ added: [], missing: [] })),
    judgeLook(place, floor, ans({ zones: fair, walls: [] }), pad),
    judgeLook(place, floor, ans({ zones: fair.map(z => z.zone !== room.n ? z : { ...z, pieces: [...z.pieces, { kind: big.kind, box_2d: box(far) }] }) }), pad),
    judgeLook(place, floor, ans({ zones: fair.map(z => z.zone !== room.n ? z : { ...z, pieces: z.pieces.filter(q => q.box_2d.join() !== box(big).join()) }) }), pad),
    judgeLook(place, floor, ans({ zones: fair.map(z => z.zone !== room.n ? z : { ...z, pieces: [...z.pieces.filter(q => q.box_2d.join() !== box(big).join()), { kind: big.kind, box_2d: box(far) }] }) }), pad),
    judgeLook(place, floor, "nothing to say")];
  assert.ok(looks.some(l => l.major > 0) && looks.some(l => !l.error && l.major === 0) && looks.some(l => l.error), "majors, a clean look and an unreadable one");
  for (const [i, l] of looks.entries()) {
    const looked = !l.error, k = repaintKinds(l, looked);
    if (looked) assert.equal(k.added + k.moved + k.missing, l.major, `look ${i}: the kinds sum to major`);
    for (const runs of [0, 5]) { const j = { runs, stairEnds: 0, flagged: [] };
      assert.equal(wantsRepaint(j, l, looked), needsRepaint(j) || (looked ? l.major : 0) > 0, `look ${i}, ${runs} runs`);
      /* with one kind off the rule still runs through the kinds, which agree with major when every kind is on */
      const anyKind = (k.added > 0 || k.moved > 0 || k.missing > 0); assert.equal(anyKind, looked && l.major > 0, `look ${i}`); }
  }
});
t("mk-10 a contained fix's look: this answer's findings inside the rectangles, the first painting's outside them, unplaced ones counted", () => {
  const W = 1000, H = 800, rects = [{ x: 100, y: 100, w: 200, h: 200 }];
  const now = { added: [{ what: "in", major: true, pct: { x: 20, y: 20 } }, { what: "out (raw only)", major: true, pct: { x: 80, y: 80 } }, { what: "no place", major: true }],
    missing: [{ what: "gone inside", major: true, moved: false, pct: { x: 15, y: 15 } }, { what: "gone outside (raw only)", major: true, moved: false, pct: { x: 70, y: 10 } }], counted: true, major: 5 };
  const first = { added: [{ what: "first, in (fixed away)", major: true, pct: { x: 25, y: 25 } }, { what: "first, out (kept)", major: true, pct: { x: 60, y: 60 } }, { what: "first, out, minor", major: false, pct: { x: 90, y: 5 } }],
    missing: [{ what: "first gone outside", major: true, moved: false, pct: { x: 50, y: 90 } }, { what: "first moved outside", major: true, moved: true, pct: { x: 52, y: 90 } }] };
  const h = heldLook(now, first, rects, W, H);
  assert.deepEqual(h.added.map(x => x.what), ["in", "no place", "first, out (kept)", "first, out, minor"]);
  assert.deepEqual(h.missing.map(x => x.what), ["gone inside", "first gone outside", "first moved outside"]);
  assert.equal(h.major, 5, "in, no place, first out, gone inside, first gone outside (a moved one counts once, with its addition)");
  assert.equal(h.counted, true); assert.deepEqual(h.held, { inside: 2, outside: 4, unplaced: 1, first: true });
  /* the first painting had no look: only this answer's inside (and unplaced) findings */
  assert.equal(heldLook(now, null, rects, W, H).major, 3);
  /* the flag decides: only a contained answer (not failed) is held; any other look is taken as it is */
  const p = { contain: { rects, w: W, h: H }, contained: { at: 1 }, raw: "r.jpg", first: { check: { look: first } } };
  assert.equal(lookOfHeld(p, now, true).major, 5); assert.equal(lookOfHeld({ ...p, contained: { error: "x" } }, now, true), now); assert.equal(lookOfHeld({ ...p, contain: undefined }, now, true), now);
  assert.equal(lookOfHeld(p, now, false), now); assert.equal(lookOfHeld({ ...p, first: { check: { look: { none: "no look" } } } }, now, true).major, 3);
});
await ta("mk-11 a contained ask's raw answer is never judged or laid before it is contained (afterPaint, afterStairs), and a fix with no rectangles goes plain", async () => {
  const was = globalThis.game, wf = globalThis.fetch, wfo = globalThis.foundry, wi = globalThis.Image, wl = console.info, ww = console.warn;
  const raw = { state: "done", seq: 7, by: "u", round: 2, floor: "ground", path: "raw.jpg", contain: { rects: [{ x: 0, y: 0, w: 5, h: 5 }], w: 9, h: 9 } };
  const flagged = (p, st = null) => ({ id: "S", getFlag: (_, k) => (k === "paint" ? p : k === "place" ? st : null) });
  globalThis.game = { user: { id: "u" }, settings: { get: () => "paid" }, time: { serverTime: 1 }, world: { lastPlayed: "L", id: "w" } };
  try {
    assert.equal(await afterPaint(flagged(raw)), null, "afterPaint leaves a raw contained answer alone");
    assert.equal(await afterStairs(flagged({ ...raw, stairs: "s1" })), null, "afterStairs leaves a raw contained sheet alone");
    /* review C3: a fix whose spots give no rectangles is asked plain: no contain, no mask, no model */
    const sm = benchAsks("smithy-ground").place, pad = padTo(sm), st = { model: sm, floors: { ground: { photo: "p.jpg", pad } } };
    let ask = null, notes = []; const scene = { id: "S", getFlag: (_, k) => (k === "place" ? st : null), update: async u => { ask = u["flags.angel-map-generator.paint"]; } };
    globalThis.fetch = async () => { throw new Error("offline"); }; globalThis.foundry = { data: { operators: { ForcedReplacement: { create: v => v } } } }; console.warn = () => {}; console.info = m => notes.push(m);
    globalThis.Image = class { set src(v) { this.naturalWidth = pad.cols * 50; this.naturalHeight = pad.rows * 50; setTimeout(() => this.onload(), 0); } };
    for (const way of ["contain", "mask"]) {
      await requestPaint(scene, "ground", { round: 2, fix: { src: "first.jpg", spots: [], missing: [] }, way });
      assert.equal(ask.contain, undefined, way); assert.equal(ask.mask, undefined, way); assert.equal(ask.maskModel, undefined, way); assert.equal(ask.model, undefined, way);
    }
    assert.equal(notes.length, 2); assert.match(notes[0], /no rectangles/);
    /* review C11: the way is checked (the API, a build, any ask) */
    assert.throws(() => checkWay("sideways"), /plain, contain, mask/); assert.equal(checkWay("mask"), "mask");
    await assert.rejects(requestPaint(scene, "ground", { way: "sideways" }), /plain, contain, mask/);
  } finally { globalThis.game = was; globalThis.fetch = wf; globalThis.foundry = wfo; globalThis.Image = wi; console.info = wl; console.warn = ww; }
});
/* ---------- castles part 2, slice D: the painting changes (a roof painted once, the walk's level, the count) ---------- */
await ta("cs-32 (castles part 2, D) a roof is painted once: every roof frame that shows on two or more levels sends the very same ask from each (the photograph's place, the words, the shape, so the store's key), paintCount counts it once, and it is laid a storey darker for each storey further down", async () => {
  const keyOfAsk = (q, f, R) => { const v = framed(q, forPainter(f), R), pad = padTo(v.place), w = askWords(q, f.id, { R, pad });
    return { view: JSON.stringify(v), prompt: w.prompt, look: w.look, pad, key: keyOf({ bytes: new TextEncoder().encode(JSON.stringify(v)), prompt: w.prompt, look: w.look ?? "", aspect: pad.aspect, size: "1K" }) }; };
  const cases = [{ kind: "castle", size: "medium", means: "comfortable", condition: "kept", seed: 1 }, { kind: "castle", size: "large", means: "grand", condition: "worn", seed: 2 }, { kind: "castle", size: "small", means: "humble", seed: 3 },
    { kind: "farm", size: "medium", means: "comfortable", seed: 1 }, { kind: "inn", size: "large", means: "comfortable", seed: 1 }];
  let shared = 0;
  for (const b of cases) {
    const p = placeFromBrief(b), groups = new Map();
    for (const f of p.floors) for (const R of framesOf(p, f)) { const k = askOf(p, f, R); if (!k) { assert.ok(!R.roof || R.flat, `${b.kind}: a roof frame with no ask of its own`); continue; } (groups.get(k) ?? groups.set(k, []).get(k)).push({ f, R }); }
    let dups = 0;
    for (const [k, L] of groups) {
      const asks = await Promise.all(L.map(async ({ f, R }) => { const a = keyOfAsk(p, f, R); return { ...a, key: await a.key, f, R }; }));
      for (const a of asks.slice(1)) { assert.equal(a.view, asks[0].view, `${b.kind} ${k}: the same photograph's place on the ${a.f.id}`); assert.equal(a.prompt, asks[0].prompt, `${b.kind} ${k}: the same words`); assert.equal(a.key, asks[0].key, `${b.kind} ${k}: the same key`); }
      assert.equal(asks[0].look, null, "a roof carries no look"); assert.doesNotMatch(asks[0].prompt, /storeys down/, `${b.kind} ${k}: no words of how far down`);
      /* the darkening: none on the level it is painted from, ROOF_DIM a storey further down */
      for (const a of asks) { const h = roofHome(p, a.f, a.R), here = a.f.roofs.find(r => r.bld === a.R.bld && !r.flat); assert.equal(h.storeys, (here.below ?? 1) - (h.roof.below ?? 1)); assert.ok(Math.abs(h.dim - Math.pow(ROOF_DIM, h.storeys)) < 1e-12); }
      assert.equal(roofHome(p, asks[0].f, asks[0].R).floor.id, [...asks].sort((x, y) => x.f.elev - y.f.elev)[0].f.id, `${b.kind} ${k}: painted from the lowest level it shows on`);
      dups += L.length - 1; if (L.length > 1) shared++;
    }
    /* counted once: the count before slice D, less each repeat */
    let least = 0, most = 0; for (const f of p.floors) { const Rs = framesOf(p, f), ground = Rs.length && (f.outside ?? "yard") !== "below" ? 1 : 0, k = Rs.length || 1; least += k + ground; most += 2 * k + ground; }
    const st = (p.stairs ?? []).filter(s => !s.spiral && !s.fallen).length, c = paintCount(p), sh = c.sheets ?? 0;
    assert.equal(c.least, least + st - dups + sh, `${b.kind} ${b.size}`); assert.equal(c.most, most + 3 * st - 2 * dups + sh, `${b.kind} ${b.size}`); assert.equal(c.checked + c.plain + c.flights, c.least);
    /* castles part 3, run 2: a castle's roofs are laid from its roof sheet: no roof frame, no repeat; one sheet */
    if (b.kind === "castle") { assert.equal(dups, 0, `${b.size}: no roof frame`); assert.equal(sh, 1); } else assert.equal(sh, 0);
  }
  /* castles part 3, run 2: only castles showed a roof on two levels, and their roofs now come from the sheet; no other kind or size of the identity
     sweep's briefs does (searched 2026-12-19), so no roof ask is shared today: the sharing above stays for a place that brings it back */
  assert.equal(shared, 0);
  /* a roof's frame is the roof alone: no yard piece, no other building's flight, never grown round a piece (castles part 3, run 2: an inn's,
     a castle's roofs having no frames) */
  const m = placeFromBrief(cases[4]), top = m.floors.find(f => framesOf(m, f).some(R => R.roof && !R.flat));
  assert.ok(top, "the inn has a roof frame");
  for (const R of framesOf(m, top).filter(R => R.roof)) { const v = framed(m, forPainter(top), R); assert.ok(v.floor.pieces.every(q => q.roofStack), R.bld); assert.deepEqual(v.floor.rooms, []); assert.ok(!(v.floor.later ?? []).length);
    const r = top.roofs.find(q => q.bld === R.bld); assert.ok(R.x === Math.max(0, r.x - R.m) && R.w === Math.min(m.cols, r.x + r.w + R.m) - R.x, `${R.bld}: the roof's box and the margin`); }
});
t("cs-33 (castles part 2, D) the walk's level is the ground painting's wall top: on it frames only where something stands (each tower's walk room, the keep's storey, the gatehouse's platform or gate towers, with the braziers by the tower doors inside the towers' frames) and the ward's roofs, answered from the store; the tower tops only the open tops", () => {
  for (const { tag, p, size } of BIGS().filter(c => c.brief.seed <= 3 && c.brief.condition !== "worn")) {
    const top = p.floors.find(f => f.id === "top"), four = p.floors.find(f => f.id === "fourth"), type = id => p.buildings.find(b => b.id === id)?.type;
    assert.ok(!top.on, `${tag}: the walk's level laid on the ground's painting`);
    const Rs = framesOf(p, top);
    for (const R of Rs) {
      if (R.roof) { const h = roofHome(p, top, R); assert.ok(h && h.floor.id === "upper" && h.storeys === 1, `${tag}: ${R.bld}'s roof painted for the first storey, from the store here`); continue; }
      assert.ok(R.bld === "keep" || ["walltower", "gatehouse"].includes(type(R.bld)), `${tag}: a frame on the walk's level for ${R.bld}`);
      assert.ok(top.rooms.some(r => r.bld === R.bld), `${tag}: ${R.bld} has a room on the walk's level`);
    }
    /* (castles part 3: a tower set is one frame, its other towers its copies) */
    assert.equal(Rs.filter(R => !R.roof).length, 1 + (size === "medium" ? 1 : 2) + 1, `${tag}: the keep, a frame a tower set and the gatehouse`);
    const all = Rs.flatMap(R => [R, ...(R.copies ?? []).map(c => ({ ...c.R, bld: c.bld, wall: true }))]);
    assert.equal(all.filter(R => type(R.bld) === "walltower").length, size === "medium" ? 4 : 6, `${tag}: every tower framed or laid as a copy`);
    assert.ok(!Rs.some(R => R.flat), `${tag}: no flat frame over a gatehouse's gate`);
    for (const q of top.pieces.filter(q => q.kind === "brazier" && q.bld == null)) assert.ok(all.some(R => R.wall && q.x >= R.x && q.y >= R.y && q.x + q.w <= R.x + R.w && q.y + q.h <= R.y + R.h), `${tag}: the walk brazier at ${q.x},${q.y} in a tower's frame`);
    for (const q of top.pieces.filter(q => q.bld == null && !q.stair && !q.spiral)) assert.ok(all.some(R => !R.roof && q.x + q.w / 2 >= R.x && q.y + q.h / 2 >= R.y && q.x + q.w / 2 < R.x + R.w && q.y + q.h / 2 < R.y + R.h), `${tag}: ${q.label} on the walk in no frame`);
    for (const R of framesOf(p, four)) assert.ok(!R.roof && four.rooms.some(r => r.bld === R.bld && r.purpose === "rooftop"), `${tag}: ${R.bld} framed on the tower tops without an open top`);
  }
});
t("cs-34 (castles part 2, D) the count before the build: least and most for each size (seed 1, comfortable, kept), the medium castle under 45 first paintings, the great castle under 65", () => {
  const c = Object.fromEntries(["small", "medium", "large"].map(size => [size, paintCount(placeFromBrief({ kind: "castle", size, means: "comfortable", condition: "kept", seed: 1 }))]));
  assert.ok(c.medium.least < 45, `medium ${c.medium.least}`); assert.ok(c.large.least < 65, `large ${c.large.least}`);
  assert.ok(c.small.least < c.medium.least && c.medium.least < c.large.least);
  for (const [k, v] of Object.entries(c)) { assert.equal(v.checked + v.plain + v.flights, v.least, k); assert.ok(v.most >= v.least && v.most <= 2 * v.least + 2 * v.flights, k); }
  assert.deepEqual(Object.fromEntries(Object.entries(c).map(([k, v]) => [k, [v.least, v.most]])), { small: [12, 24], medium: [21, 42], large: [35, 71] });   /* (0.16.0: no cells under a small fort or a medium castle standing alone, 14 to 27 and 23 to 45 before; castles part 4, slice H: the inner gate tower's ground and first storey at comfortable, large 33 to 67 before; castles part 3, run 2: the roofs from one sheet, one ask; castles part 3: small 15 to 30, medium 28 to 56, large 41 to 84; before, medium 40 to 80, large 57 to 116) */
});
await ta("pa-7 (castles part 2, D) the build's queue walks a medium castle's five levels to the end with the practice painter answering every ask at once (in Node, with Foundry, the canvas and the file store faked): every level painted, nothing left waiting or queued; castles part 3, run 2: the roof sheet asked once and every roof laid from it with its darkening", async () => {
  const keep = { game: globalThis.game, ui: globalThis.ui, foundry: globalThis.foundry, fetch: globalThis.fetch, Image: globalThis.Image, document: globalThis.document, warn: console.warn, info: console.info, error: console.error };
  const W = "worlds/w/angel-map-generator", files = new Map(), asks = [], notes = [], xforms = [], dims = [];
  class Del {} class Rep { constructor(v) { this.v = v; } }
  const plainObj = v => v && typeof v === "object" && !Array.isArray(v);
  const merge = (a, b) => { for (const [k, v] of Object.entries(b)) { if (plainObj(v) && plainObj(a[k])) merge(a[k], v); else a[k] = v === undefined ? v : JSON.parse(JSON.stringify(v)); } };
  const setPath = (o, path, v) => { const ks = path.split("."); let c = o; for (const k of ks.slice(0, -1)) c = plainObj(c[k]) ? c[k] : (c[k] = {});
    const last = ks.at(-1); if (v instanceof Del) delete c[last]; else if (v instanceof Rep) c[last] = JSON.parse(JSON.stringify(v.v)); else if (plainObj(v) && plainObj(c[last])) merge(c[last], v); else c[last] = v === undefined ? v : JSON.parse(JSON.stringify(v)); };
  /* the canvas and pictures: every drawing call is a no-op, every picture 320 by 256 of black */
  const any = new Proxy(function () {}, { get: () => any, apply: () => any });
  const canvas = () => { const c = { width: 1, height: 1, toBlob: cb => cb(new Blob([new Uint8Array(8)], { type: "image/jpeg" })), toDataURL: () => "data:," }, o = {};
    const g = new Proxy(o, { get: (t, k) => k === "setTransform" ? (...a) => { if (a.join() !== "1,0,0,1,0,0") xforms.push(a); } : k === "fillRect" && t.globalCompositeOperation === "multiply" ? (...a) => { dims.push({ style: t.fillStyle, r: a }); } : k === "getImageData" ? (x, y, w, h) => { const ww = Math.max(1, Math.round(w)), hh = Math.max(1, Math.round(h)); return { width: ww, height: hh, data: new Uint8ClampedArray(ww * hh * 4) }; } : k === "canvas" ? c : k in t ? t[k] : any, set: (t, k, v) => { t[k] = v; return true; } });
    c.getContext = () => g; return c; };
  let scene = null, stats = null, last = Date.now();
  try {
    globalThis.document = { createElement: () => canvas() };
    globalThis.Image = class { constructor() { this.width = this.naturalWidth = 320; this.height = this.naturalHeight = 256; } set src(v) { this._src = v; setTimeout(() => this.onload?.(), 0); } get src() { return this._src; } decode() { return Promise.resolve(); } };
    globalThis.fetch = async url => { const b = files.get(String(url).split("?")[0]); return b ? { ok: true, status: 200, arrayBuffer: async () => b.slice().buffer, json: async () => JSON.parse(new TextDecoder().decode(b)) } : { ok: false, status: 404 }; };
    globalThis.foundry = { data: { operators: { ForcedReplacement: { create: v => new Rep(v) }, ForcedDeletion: { create: () => new Del() } } },
      applications: { apps: { FilePicker: { implementation: { createDirectory: async () => {}, upload: async (src, dir, file) => { const path = `${dir}/${file.name}`; files.set(path, new Uint8Array(await file.arrayBuffer())); return { path }; } } } } } };
    globalThis.game = { user: { id: "gm", isGM: true }, users: { activeGM: { isSelf: true } }, scenes: { get: id => (id === "S" ? scene : undefined), get contents() { return [scene]; } }, world: { id: "w", lastPlayed: "L" }, time: { get serverTime() { return Date.now(); } },
      settings: { get: (m, k) => ({ paintMode: "practice", paintFix: "contain", paintStats: stats })[k] ?? null, set: async (m, k, v) => { if (k === "paintStats") stats = v; } } };
    globalThis.ui = { notifications: { info: m => notes.push(m), warn: m => notes.push(`WARN ${m}`), error: m => notes.push(`ERROR ${m}`) } };
    console.warn = console.info = () => {}; console.error = (...a) => notes.push(`CONSOLE ${a.map(String).join(" ")}`);
    /* the scene as writer.mjs `buildPlace` leaves it: a level a floor, the photographs (their bytes the place each shows, so two levels' roofs
       give the same bytes as two renders of the same place do) and every floor's frames */
    const p = placeFromBrief({ kind: "castle", size: "medium", means: "comfortable", condition: "kept", seed: 1 }), up = floorsUp(p), rev = Date.now().toString(36);
    const put = (path, data) => { files.set(path, new TextEncoder().encode(typeof data === "string" ? data : JSON.stringify(data))); return path; };
    const levels = new Map(up.map(f => [`L-${f.id}`, { id: `L-${f.id}`, background: { src: "" }, toObject() { return { background: { ...this.background } }; }, async update(u) { Object.assign(this.background, u.background ?? {}); } }]));
    const floors = {}, roofPhotos = new Map();
    for (const f of up) {
      floors[f.id] = { photo: put(`${W}/S-${f.id}-model.jpg`, { f: f.id, place: p.name }), mapPhoto: `${W}/S-${f.id}-model.jpg`, painted: null, pad: padTo(p), level: `L-${f.id}` };
      if (forPainter(f) !== f) floors[f.id].paintPhoto = put(`${W}/S-${f.id}-nostairs.jpg`, { f: f.id, bare: true });
      const Rs = framesOf(p, f); if (!Rs.length) continue;
      const list = Rs.map((R, i) => { const v = framed(p, forPainter(f), R), k = askOf(p, f, R);
        const photo = (k && roofPhotos.get(k)) ?? put(`${W}/S-${f.id}-frame-${i}.jpg`, v); if (k) roofPhotos.set(k, photo); return { R, photo, pad: padTo(v.place) }; });
      floors[f.id].frame = { ...list[0], list, around: put(`${W}/S-${f.id}-around.jpg`, yardOnly(f, Rs)), aroundPad: padTo(p) };
    }
    /* castles part 3, run 2: the roof sheet's swatch photographed once, as buildPlace keeps it */
    const sh = sheetOfPlace(p), sw = swatchPlace(sh), sheets = { [sh.id]: { photo: put(`${W}/S-roofsheet-${sh.id}.jpg`, sw), pad: padTo(sw), sheet: sh } };
    scene = { id: "S", name: "the walked castle", flags: { "angel-map-generator": { place: { schema: p.schema, model: p, rev, floors, sheets } } }, levels: { get: id => levels.get(id), contents: [...levels.values()] },
      walls: [], dimensions: { sceneWidth: p.cols * 100, sceneHeight: p.rows * 100, sceneX: 0, sceneY: 0 },
      async updateEmbeddedDocuments(type, ups) { if (type === "Level") for (const u of ups) await levels.get(u._id)?.update(u); return ups; },
      getFlag(scope, k) { return this.flags[scope]?.[k]; },
      async update(u) { const changed = {}; last = Date.now();
        for (const [k, v] of Object.entries(u)) { setPath(this, k, v); setPath(changed, k, v instanceof Rep ? v.v : v instanceof Del ? null : v); }
        const a = u["flags.angel-map-generator.paint"]; if (a instanceof Rep) asks.push({ floor: a.v.floor, part: a.v.part ?? null, fi: a.v.fi ?? null, round: a.v.round ?? null, stairs: a.v.stairs ?? null, from: a.v.from ?? null, practice: !!a.v.practice, fresh: !!a.v.fresh });
        setTimeout(() => noticePaint(this, changed), 0); return this; } };
    const order = ["ground", ...up.map(f => f.id).filter(id => id !== "ground")];
    await scene.update({ "flags.angel-map-generator.queue": { floors: order.slice(1), stairs: p.stairs.filter(s => !s.spiral).map(s => s.id), size: "1K", by: "gm", rev, ...modeFields({ practice: true, way: "contain" }) } });
    await requestPaint(scene, "ground", { size: "1K", queue: rev, practice: true, way: "contain" });
    /* wait until nothing has been written for a while (the queue is then over or stalled), at most four minutes */
    const t0 = Date.now(); while (Date.now() - last < 3000 && Date.now() - t0 < 240e3) await new Promise(r => setTimeout(r, 100));
    const st = scene.getFlag("angel-map-generator", "place"), now = scene.getFlag("angel-map-generator", "paint");
    assert.equal(scene.getFlag("angel-map-generator", "queue"), undefined, `the queue is left: ${JSON.stringify(scene.getFlag("angel-map-generator", "queue"))}; ${notes.filter(m => /WARN|ERROR|CONSOLE/.test(m)).slice(0, 4).join(" / ")}`);
    assert.notEqual(now?.state, "waiting", "an ask left waiting"); assert.equal(now.state, "done", `the last ask: ${now.state} ${now.reason ?? ""}`);
    for (const f of up) assert.ok(st.floors[f.id].painted, `the ${f.id} level is painted`);
    for (const f of up) assert.ok(levels.get(`L-${f.id}`).background.src, `the ${f.id} level shows a picture`);
    const wanted = p.stairs.filter(s => !s.spiral).map(s => s.id); assert.deepEqual([...new Set(asks.filter(a => a.stairs).map(a => a.stairs))], wanted, "each flight's close-up asked once in turn");
    assert.deepEqual([...new Set(asks.filter(a => !a.stairs).map(a => a.floor))], order, "the levels in the build's order");
    /* every frame of every level asked, and the walk's level's roofs taken from the store */
    for (const f of up) { const n = framesOf(p, f).length; if (n) assert.deepEqual([...new Set(asks.filter(a => a.floor === f.id && a.part === "frame").map(a => a.fi))].sort((x, y) => x - y), [...Array(n).keys()], `${f.id}: every frame`); }
    /* castles part 3, run 2: no roof frame anywhere; the roof sheet asked once (on the first storey, before its frames), in practice, never
       fresh; every roof of every level laid from it at the level's last join, darkened ROOF_DIM a storey below the swatch's one */
    for (const f of up) assert.ok(!framesOf(p, f).some(R => R.roof && !R.flat), `${f.id}: a roof frame`);
    const sheetAsks = asks.filter(a => a.part === "roofsheet");
    assert.equal(sheetAsks.length, 1, "the roof sheet asked once"); assert.equal(sheetAsks[0].floor, "upper"); assert.ok(sheetAsks[0].practice && !sheetAsks[0].fresh);
    assert.ok(asks.findIndex(a => a.part === "roofsheet") < asks.findIndex(a => a.floor === "upper" && a.part === "frame"), "the sheet before the first storey's frames");
    assert.ok(st.sheets[sh.id].painted, "the sheet's painting on the flag");
    const roofLevels = up.filter(f => sheetRoofs(p, f).length), laidN = roofLevels.reduce((m, f) => m + sheetRoofs(p, f).length, 0);
    assert.deepEqual(roofLevels.map(f => f.id), ["upper", "top"]); assert.ok(laidN >= 12, `${laidN} roofs`);
    for (const f of roofLevels) assert.equal(st.floors[f.id].check.sheetRoofs, sheetRoofs(p, f).length, `${f.id}: the check counts its roofs laid from the sheet`);
    const roofXf = xforms.filter(x => (x[0] === 1 && x[1] === 0 && x[2] === 0 && x[3] === 1) || (x[0] === 0 && x[1] === 1 && x[2] === -1 && x[3] === 0));
    assert.equal(roofXf.length, laidN, `each roof laid once a level (${roofXf.length} lays)`);
    assert.equal(roofXf.filter(x => x[1] === 1).length, roofLevels.reduce((m, f) => m + sheetRoofs(p, f).filter(r => r.ridge === "y").length, 0), "the roofs with their ridge along y laid turned a quarter");
    for (const f of roofLevels) for (const r of sheetRoofs(p, f)) {
      if (r.dim >= 1) continue; const v = Math.round(255 * Math.pow(ROOF_DIM, r.below - 1));
      assert.ok(dims.some(d => d.style === `rgb(${v},${v},${v})`), `${f.id}: ${r.bld}'s roof darkened to ${v}`); }
    assert.equal(dims.length, roofLevels.reduce((m, f) => m + sheetRoofs(p, f).filter(r => r.dim < 1).length, 0), "a darkening for each roof a storey further down, none for the others");
    const tally = st.tally; assert.ok(tally.practice > 0 && !tally.paid && tally.sheets === 1 && tally.sheetRoofs === laidN, JSON.stringify(tally));
    assert.match(tallyWords(tally), /the roof sheet asked once, \d+ roofs laid from the roof sheet at no cost/);
    /* castles part 3: the corner towers are one ask a level (the master's); the other three are laid from its kept painting, each through
       its own transform (frame.mjs copyTransform at the join's sharpness), counted in the tally as laid at no cost; nothing asked twice */
    const frameAsks = asks.filter(a => !a.stairs).map(a => `${a.floor}|${a.part}|${a.fi}|${a.round ?? 1}`);
    assert.equal(new Set(frameAsks).size, frameAsks.length, `an ask made twice: ${frameAsks.filter((k, i) => frameAsks.indexOf(k) !== i).join(", ")}`);
    const towerLevels = up.filter(f => framesOf(p, f).some(R => R.set));
    assert.equal(towerLevels.length, 4); assert.equal(tally.copied, 3 * towerLevels.length, `the tally's laid copies: ${JSON.stringify(tally)}`);
    for (const f of towerLevels) {
      const R = framesOf(p, f).find(R => R.set), s = Math.min(4096 / p.cols, Math.max(320 / p.cols, 320 / R.w));
      assert.equal(asks.filter(a => a.floor === f.id && a.part === "frame" && a.fi === framesOf(p, f).findIndex(Q => Q.set) && (a.round ?? 1) === 1).length, 1, `${f.id}: the corner towers asked once`);
      for (const c of R.copies) { const want = copyTransform(R, c.R, c.m, s);
        assert.ok(xforms.some(x => x.every((v, i) => Math.abs(v - want[i]) < 1e-9)), `${f.id}: ${c.bld} laid through [${c.m}] (${want.map(v => +v.toFixed(2))}); seen ${xforms.length}`); }
    }
    assert.deepEqual([...new Set(xforms.filter(x => !roofXf.includes(x) && x.slice(0, 4).every(v => [0, 1, -1].includes(v))).map(x => x.slice(0, 4).join()))].sort(), ["-1,0,0,1", "0,-1,-1,0", "0,-1,1,0"].sort(), "the three corner transforms (ne mirrored, sw a quarter turn, se the other diagonal)");
    assert.ok(!notes.some(m => /^ERROR|couldn't be sent|were waiting to be painted/.test(m)), notes.filter(m => /^ERROR|couldn't|waiting/.test(m)).slice(0, 3).join(" / "));
  } finally { Object.assign(globalThis, { game: keep.game, ui: keep.ui, foundry: keep.foundry, fetch: keep.fetch, Image: keep.Image, document: keep.document }); console.warn = keep.warn; console.info = keep.info; console.error = keep.error; }
});
/* ---------- castles part 3: one region a spiral; matching towers share one painting ---------- */
t("cs-35 (castles part 3) the towers of a set are exact images of their master on every level: everything in a copy's laid squares (rooms and walls cut to its frame, openings, pieces with their faces, lights, its spiral), mapped back by its transform, is the master's, and nothing else (a path, a ward piece, a tree, another building) reaches any tower's laid squares", () => {
  const inv = m => [m[0], m[2], m[1], m[3]];
  const hitR = (a, r) => a.x < r.x + r.w - 1e-6 && r.x < a.x + a.w - 1e-6 && a.y < r.y + r.h - 1e-6 && r.y < a.y + a.h - 1e-6;
  const segIn = (w, r) => { const x0 = Math.min(w.a[0], w.b[0]), x1 = Math.max(w.a[0], w.b[0]), y0 = Math.min(w.a[1], w.b[1]), y1 = Math.max(w.a[1], w.b[1]); return x0 <= r.x + r.w && r.x <= x1 && y0 <= r.y + r.h && r.y <= y1 && (x1 > r.x || x0 < r.x + r.w) && (y1 > r.y || y0 < r.y + r.h); };
  const inLaid = (laid, x) => laid.some(r => x.a ? segIn(x, r) : x.w != null ? hitR(x, r) : x.x >= r.x && x.x <= r.x + r.w && x.y >= r.y && x.y <= r.y + r.h);
  const cut = (R, r) => { const x0 = Math.max(r.x, R.x), y0 = Math.max(r.y, R.y), x1 = Math.min(r.x + r.w, R.x + R.w), y1 = Math.min(r.y + r.h, R.y + R.h); return x1 > x0 && y1 > y0 ? { ...r, x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null; };
  const cutSeg = (R, w) => { const h = w.a[1] === w.b[1], l = h ? w.a[1] : w.a[0], t0 = Math.min(h ? w.a[0] : w.a[1], h ? w.b[0] : w.b[1]), t1 = Math.max(h ? w.a[0] : w.a[1], h ? w.b[0] : w.b[1]);
    if (h ? l < R.y || l > R.y + R.h : l < R.x || l > R.x + R.w) return null; const a = Math.max(t0, h ? R.x : R.y), b = Math.min(t1, h ? R.x + R.w : R.y + R.h); if (!(b > a)) return null;
    return h ? { ...w, a: [a, l], b: [b, l] } : { ...w, a: [l, a], b: [l, b] }; };
  const flush = (c, t) => !c || (c.a[0] === c.b[0] ? (c.a[0] === t.x || c.a[0] === t.x + t.w) && c.a[1] >= t.y && c.b[1] <= t.y + t.h : (c.a[1] === t.y || c.a[1] === t.y + t.h) && c.a[0] >= t.x && c.b[0] <= t.x + t.w);
  let copies = 0, items = 0;
  for (const { tag, p } of BIGS()) {
    const T = new Map(p.castle.towers.map(t => [t.id, t])), ctr = t => [t.x + t.w / 2, t.y + t.h / 2];
    for (const t of p.castle.towers) assert.ok(TOWER_SETS[t.id] && t.set === TOWER_SETS[t.id].set && t.master === TOWER_SETS[t.id].master, `${tag}: ${t.id} in its set`);
    for (const f of p.floors) {
      const Rs = framesOf(p, f);
      for (const R of Rs.filter(R => R.set)) {
        const master = T.get(R.bld), others = p.castle.towers.filter(t => t.master === R.bld && t.id !== R.bld).map(t => t.id);
        assert.deepEqual(R.copies.map(c => c.bld).sort(), others.sort(), `${tag} ${f.id}: ${R.bld}'s copies`);
        /* what a tower's frame holds in its laid squares, in the master's squares and words, ids without the tower's name */
        const what = (t, Q, laid, m) => {
          const k = imagePointFn(t, master, m), own = x => x.bld === t.id, brz = x => x.bld == null && String(x.id ?? "").startsWith(`walk-brazier-${t.id}-`) || (x.bld == null && String(x.fixture ?? "").startsWith(`walk-brazier-${t.id}-`));
          const wallRoom = r => r.bld == null && r.zone === "wall" && (r.purpose === "curtain" || r.purpose === "walk"), wallSeg = w => w.bld == null && w.kind && w.a;
          const id = v => v == null ? v : String(v).replace(t.id, "T").replace(/^walk-brazier-T-\d+$/, "walk-brazier");
          const rect = r => { const a = k([r.x, r.y]), b = k([r.x + r.w, r.y + r.h]); return { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: +Math.abs(b[0] - a[0]).toFixed(3), h: +Math.abs(b[1] - a[1]).toFixed(3) }; };
          const seg = w => { const a = k(w.a), b = k(w.b); return [a, b].sort((u, v) => u[0] - v[0] || u[1] - v[1]); };
          const back = turn => x => Object.fromEntries(Object.entries(x).filter(([q]) => !["bld", "x", "y", "w", "h", "a", "b"].includes(q)).map(([q, v]) => [q, q === "id" || q === "stair" || q === "fixture" || q === "part" ? id(v) : q === "serves" ? v.map(id) : q === "face" || q === "head" || q === "footFace" || q === "headFace" ? turn(v) : q === "label" || q === "surface" ? turnWords(v, inv(m)) : v]));
          const tf = back(v => turnFace(v, inv(m)));
          const out = [
            /* (0.16.0: the ring's solid stone square by square: how its runs are cut up is nobody's business) */
            ...f.rooms.filter(r => own(r) && r.solid && r.ring).flatMap(r => laid.map(L => cut(L, r))).filter(Boolean).flatMap(r => Array.from({ length: 4 * r.w * r.h }, (_, i) => ({ stone: rect({ x: r.x + (i % (2 * r.w)) / 2, y: r.y + Math.floor(i / (2 * r.w)) / 2, w: 0.5, h: 0.5 }), label: r.label }))),
            ...f.rooms.filter(r => (own(r) && !(r.solid && r.ring)) || wallRoom(r)).flatMap(r => laid.map(L => cut(L, r))).filter(Boolean).map(r => ({ room: { ...tf({ ...r, id: own(r) ? r.id : null }), ...rect(r) } })),
            ...f.walls.filter(w => own(w) || wallSeg(w)).flatMap(w => laid.map(L => cutSeg(L, w))).filter(Boolean).map(w => ({ wall: { ...tf(w), at: seg(w) } })),
            ...f.openings.filter(own).filter(o => inLaid(laid, o)).map(o => ({ opening: { ...tf(o), at: seg(o) } })),
            ...f.pieces.filter(q => own(q) || brz(q)).filter(q => inLaid(laid, q)).map(q => ({ piece: { ...tf(q), ...rect(q) } })),
            ...(f.lights ?? []).filter(l => own(l) || brz(l)).filter(l => inLaid(laid, l)).map(l => ({ light: { ...tf(l), at: k([l.x, l.y]).map(v => +v.toFixed(3)) } })),
            ...(p.stairs ?? []).filter(s => s.bld === t.id && f.id === s.lower).map(s => ({ stair: { ...tf(s), ...rect(s) } }))];
          /* nothing else reaches the laid squares: they show the master's painting */
          const foreign = [...f.rooms.filter(r => !own(r) && !wallRoom(r)), ...f.walls.filter(w => !own(w) && !wallSeg(w)), ...f.openings.filter(o => !own(o)), ...f.pieces.filter(q => !own(q) && !brz(q)), ...(p.yard?.paths ?? []).map(q => ({ ...q, path: true }))]
            /* (a wall that meets a laid square at one point covers nothing; and a neighbour built flush against the tower has its wall on the tower's own outer line: the tower's stone is laid up to that line and
               covers nothing of it; the same wall a hair further in, or beside any laid square outside the tower's box, counts) */
            .filter(x => x.a ? laid.some(L => segIn(x, L) && !flush(cutSeg(L, x), t)) : inLaid(laid, x));
          assert.deepEqual(foreign.map(x => x.id ?? x.label ?? (x.path ? "a path" : JSON.stringify(x))), [], `${tag} ${f.id}: ${t.id}'s laid squares hold nothing but the tower's and the wall's`);
          return out.map(x => JSON.stringify(x)).sort();
        };
        const want = what(master, R, R.laid, [1, 0, 0, 1]);
        for (const c of R.copies) {
          const t = T.get(c.bld); assert.deepEqual(c.m, TOWER_SETS[c.bld].m, `${tag}: ${c.bld}'s transform`);
          assert.deepEqual([c.R.w, c.R.h], [R.w, R.h], `${tag} ${f.id}: ${c.bld}'s frame the master's size`);
          assert.deepEqual(c.laid.map(r => JSON.stringify(rectBack(r, t, master, c.m))).sort(), R.laid.map(r => JSON.stringify({ x: r.x, y: r.y, w: r.w, h: r.h })).sort(), `${tag} ${f.id}: ${c.bld}'s laid squares are the master's`);
          assert.deepEqual(what(t, c.R, c.laid, c.m), want, `${tag} ${f.id}: ${c.bld} is the image of ${R.bld}`);
          copies++; items += want.length;
        }
      }
      /* no copy has a frame (or an ask) of its own */
      for (const R of Rs) assert.ok(!(T.get(R.bld) && T.get(R.bld).master !== R.bld) || R.roof, `${tag} ${f.id}: ${R.bld} framed on its own`);
    }
  }
  assert.ok(copies >= 144 * 4 * 3 && items > copies * 4, `${copies} copies, ${items} items`);
});
/* (cs-35's helpers: a copy tower's point back in its master's squares, and a rectangle) */
function imagePointFn(t, master, m) { const inv = [m[0], m[2], m[1], m[3]], cc = [t.x + t.w / 2, t.y + t.h / 2], cm = [master.x + master.w / 2, master.y + master.h / 2];
  return p => { const u = p[0] - cc[0], v = p[1] - cc[1]; return [+(cm[0] + inv[0] * u + inv[1] * v).toFixed(3), +(cm[1] + inv[2] * u + inv[3] * v).toFixed(3)]; }; }
function rectBack(r, t, master, m) { const k = imagePointFn(t, master, m), a = k([r.x, r.y]), b = k([r.x + r.w, r.y + r.h]);
  return { x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: +Math.abs(b[0] - a[0]).toFixed(3), h: +Math.abs(b[1] - a[1]).toFixed(3) }; }
await ta("cs-36 (castles part 3) a tower set is one ask a level: the master's frame alone is asked, its copies none; its view, words, look and store key (through the real key code, a fake photograph of the view's bytes) hold nothing of the castle's size, layout or seed, so every castle of the same means and condition, medium or great, asks the very same corner towers and the great castle the same mid-wall towers", async () => {
  const keys = new Map(); let n = 0;
  const seen = (k, v, tag) => { const was = keys.get(k); if (was == null) keys.set(k, { v, tag }); else assert.equal(v, was.v, `${k}: ${tag} against ${was.tag}`); };
  for (const { tag, p, size, brief: b } of BIGS().filter(c => c.brief.seed <= 4 || c.brief.seed === 8)) {
    for (const f of p.floors) {
      if (!f.rooms.some(r => p.castle.towers.some(t => t.id === r.bld))) continue;   /* (the cells) */
      const Rs = framesOf(p, f), sets = Rs.filter(R => R.set);
      assert.deepEqual(sets.map(R => R.set).sort(), size === "large" ? ["corner", "mid"] : ["corner"], `${tag} ${f.id}: one frame a set`);
      for (const R of sets) {
        const v = framed(p, forPainter(f), R), pad = padTo(v.place), w = askWords(p, f.id, { R, pad }), view = JSON.stringify(v);
        assert.ok(w.look, `${tag}: a tower's frame is looked at`);
        assert.ok(!v.place.yard.paths.length && v.floor.pieces.every(q => q.bld === R.bld || String(q.id).startsWith(`walk-brazier-${R.bld}-`)), `${tag} ${f.id}: only the tower and its braziers`);
        const key = await keyOf({ bytes: new TextEncoder().encode(view), prompt: w.prompt, look: w.look, aspect: pad.aspect, size: "1K" });
        seen(`${b.means}|${b.condition}|${R.set}|${f.id}|view`, view, tag); seen(`${b.means}|${b.condition}|${R.set}|${f.id}|key`, key, tag); n++;
      }
    }
  }
  assert.ok(n >= 90 * 4, `${n} asks`);
});
t("cs-37 (castles part 3, ledger L27-1) one Change Level region a spiral: in a small fort, a medium and a great castle, every spiral stair at every level it serves stands in exactly one region of the written scene, which offers every level it serves; each straight flight's region as before", () => {
  for (const size of ["small", "medium", "large"]) {
    const p = placeFromBrief({ kind: "castle", size, means: "comfortable", condition: "kept", seed: 1 }), ids = Object.fromEntries(p.floors.map(f => [f.id, `L-${f.id}`])), at = { x: 50, y: 70, px: 100 };
    const regs = stairRegions(p, ids, at), elev = id => p.floors.find(f => f.id === id).elev ?? 0;
    const spirals = new Map(); for (const s of p.stairs.filter(s => s.spiral)) { const k = `${s.bld}|${s.x},${s.y}`; (spirals.get(k) ?? spirals.set(k, []).get(k)).push(s); }
    assert.ok(spirals.size >= (size === "small" ? 1 : size === "medium" ? 6 : 9), `${size}: ${spirals.size} spirals`);
    for (const [k, L] of spirals) {
      const served = [...new Set(L.flatMap(s => [s.lower, s.upper]))];
      for (const lv of served) {
        const sq = { x: at.x + L[0].x * at.px + 1, y: at.y + L[0].y * at.px + 1, x1: at.x + (L[0].x + L[0].w) * at.px - 1, y1: at.y + (L[0].y + L[0].h) * at.px - 1 }, e = elev(lv) + 1;
        const under = regs.filter(r => r.behaviors.some(b => b.type === "changeLevel") && r.levels.includes(ids[lv]) && r.elevation.bottom <= e && e < r.elevation.top
          && r.shapes.some(s => s.x <= sq.x && s.y <= sq.y && s.x + s.width >= sq.x1 && s.y + s.height >= sq.y1));
        assert.equal(under.length, 1, `${size} ${k} on the ${lv}: ${under.length} regions`);
        assert.deepEqual([...under[0].levels].sort(), served.map(id => ids[id]).sort(), `${size} ${k}: the region offers every level it serves`);
      }
    }
    /* each straight flight as 0.4.0 made it */
    for (const st of p.stairs.filter(s => !s.spiral)) {
      const lo = p.floors.find(f => f.id === st.lower), hi = p.floors.find(f => f.id === st.upper);
      assert.deepEqual(regs.filter(r => r.flags["angel-map-generator"].gen === st.id), [{ name: `Stairs: ${lo.name} and ${hi.name}`, color: "#c9a14a", levels: [ids[st.lower], ids[st.upper]],
        elevation: { bottom: lo.elev ?? 0, top: (hi.elev ?? 0) + (hi.height ?? 10), topInclusive: false },
        shapes: [{ type: "rectangle", x: at.x + st.x * at.px, y: at.y + st.y * at.px, width: st.w * at.px, height: st.h * at.px, rotation: 0, hole: false }],
        behaviors: [{ name: "Take the stairs", type: "changeLevel", system: {} }], visibility: 0, flags: { "angel-map-generator": { gen: st.id } } }], `${size} ${st.id}`);
    }
    /* (0.16.0: and one for a great castle's trapdoor over its pit) */
    const traps = p.floors.flatMap(f => f.pieces.filter(q => q.over)); assert.equal(traps.length, size === "large" ? 1 : 0); if (traps.length) assert.deepEqual(regs.find(r => r.name.startsWith("Trapdoor")).levels, [ids.cellar, ids.ground]);
    assert.equal(regs.length, p.stairs.filter(s => !s.spiral).length + spirals.size + traps.length, `${size}: a region a flight, one a spiral and one a trapdoor`);
  }
  /* a house's flights are untouched */
  const h = placeFromBrief({ kind: "house", size: "medium", means: "comfortable", seed: 1, upper: 2, cellar: true }), hid = Object.fromEntries(h.floors.map(f => [f.id, f.id]));
  assert.equal(stairRegions(h, hid, { x: 0, y: 0, px: 100 }).length, h.stairs.length);
});
/* ---------- castles part 3, run 2: the painter's model on an ask; castle roofs from one painted sheet ---------- */
await ta("rs-8 (castles part 3, run 2) a painter model chosen for an ask: no key made before changes (the pinned keys) while none is chosen; a chosen one is in the key (not a masked fix's), rides the chain (modeOf, modeFields, retryArgs, a resend, requestPaint, requestStairs) and goes to the bridge as `model` on a plain ask", async () => {
  const base = { bytes: new Uint8Array([1, 2, 3, 4]), prompt: "paint it", look: "count it", aspect: "4:3", size: "1K", attempt: 1, sample: 1, practice: false };
  assert.equal(await keyOf(base), "5c78ffdd9731c220a78522d52b7d26d9ed9365701c786174500b1f0344e8961e", "the key pinned before slice C");
  assert.equal(await keyOf({ ...base, pick: null }), await keyOf(base)); assert.equal(await keyOf({ ...base, pick: "" }), await keyOf(base));
  assert.equal(await keyOf({ ...base, attempt: 2, sample: 3, practice: true, size: "2K", pick: null }), "0d281c3841135463dd5284c0cf8fcaecebb9d925dab5ae3e5ea582cf8f295d28");
  const k3 = await keyOf({ ...base, pick: "gemini-nano-banana-3" }), kx = await keyOf({ ...base, pick: "gemini-nano-banana-2.1" });
  assert.notEqual(k3, await keyOf(base), "a chosen model is another key"); assert.notEqual(k3, kx, "each model its own key");
  const rects = [{ x: 1, y: 2, w: 3, h: 4 }];
  assert.equal(await keyOf({ ...base, way: "mask", rects, model: MASK_MODEL, pick: "other" }), await keyOf({ ...base, way: "mask", rects, model: MASK_MODEL }), "a masked fix is painted on its own model");
  assert.deepEqual(pickFields({ paintModel: "m3" }), { pick: "m3" }); assert.deepEqual(pickFields({}), {}); assert.deepEqual(pickFields({ paintModel: "m3", way: "mask", contain: { rects } }), {});
  assert.deepEqual(pickFields({ paintModel: "m3", way: "contain", contain: { rects } }), { pick: "m3" }, "a contained ask: the plain key with its model");
  const wf = globalThis.fetch; globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new Uint8Array([1, 2, 3, 4]).buffer });
  try {
    const waiting = { src: "s.jpg?v=1", prompt: "paint it", look: "count it", aspect: "4:3", size: "1K" };
    assert.equal(await askKey(waiting), await keyOf(base), "no model on the ask: the key as before");
    assert.equal(await askKey({ ...waiting, paintModel: "gemini-nano-banana-3" }), k3);
    assert.equal(await askKey({ ...waiting, paintModel: "gemini-nano-banana-3", state: "done", model: "gemini-nano-banana-3", path: "p.jpg" }), k3, "a done flag keys as its waiting ask (the answer's `model` is not read)");
    assert.equal(await askKey({ ...waiting, state: "done", model: "gemini-nano-banana-3", path: "p.jpg" }), await keyOf(base), "the painter's answering model alone is no choice");
  } finally { globalThis.fetch = wf; }
  /* the chain: the mode's fields carry it as `paintModel`, modeOf reads it back as `model`; none chosen, nothing on the ask */
  assert.deepEqual(modeFields({ model: "m3" }), { paintModel: "m3" }); assert.deepEqual(modeFields({ model: null }), {}); assert.deepEqual(modeFields({}), {});
  assert.deepEqual(modeOf({ paintModel: "m3", batch: true }), { fresh: false, sample: 1, practice: false, batch: true, bench: null, model: "m3" });
  assert.deepEqual(modeOf({ batch: true }), { fresh: false, sample: 1, practice: false, batch: true, bench: null }, "no model key when none was chosen");
  assert.equal(retryArgs({ floor: "upper", part: "frame", fi: 1, paintModel: "m3" }).opts.model, "m3"); assert.equal(retryArgs({ stairs: "s", paintModel: "m3" }).opts.model, "m3");
  assert.deepEqual(retryArgs({ floor: "upper", part: "roofsheet", sheet: "shingles-kept", size: "1K", paintModel: "m3" }), { sheet: "shingles-kept", opts: { floor: "upper", size: "1K", queue: null, fresh: false, sample: 1, practice: false, batch: false, bench: null, model: "m3" } });
  assert.equal("model" in retryArgs({ floor: "upper" }).opts, false);
  /* the bridge: a plain ask's chosen model as `model` (the field a masked ask names its model by); a masked ask's own model wins */
  const ask = (seq, x = {}) => ({ state: "waiting", seq, at: 1000 + seq, launch: "L", src: `s${seq}`, prompt: "p", ...x }), scene = (id, p) => ({ id, getFlag: (_, f) => (f === "paint" ? p : null) });
  const was = globalThis.game;
  try {
    globalThis.game = { world: { id: "w", lastPlayed: "L" }, time: { serverTime: 5000 }, settings: { get: () => ({}) }, scenes: { contents: [scene("a", ask(1, { paintModel: "gemini-nano-banana-3" })), scene("b", ask(2)), scene("c", ask(3, { paintModel: "x", mask: "m.png", maskModel: MASK_MODEL }))] } };
    assert.equal(pending().model, "gemini-nano-banana-3"); assert.equal("model" in pending(["a|1"]), false, "no model chosen: none sent (the bridge's own)"); assert.equal(pending(["a|1", "b|2"]).model, MASK_MODEL);
    /* the world setting is read once at a chain's start: "" is the bridge's own */
    globalThis.game.settings.get = (m, k) => (k === "paintModel" ? "  " : null); assert.equal(worldModel(), null);
    globalThis.game.settings.get = (m, k) => (k === "paintModel" ? "gemini-nano-banana-3" : null); assert.equal(worldModel(), "gemini-nano-banana-3");
    /* requestPaint and requestStairs put it on the ask */
    const { place } = benchAsks("fort-keep"), floors = {};
    for (const f of place.floors) floors[f.id] = { photo: "p.jpg", pad: padTo(place) };
    const st = { model: { ...place, roofs: undefined }, floors }; let got = null;
    const sc = { getFlag: (_, k) => (k === "place" ? st : null), update: async u => { got = u["flags.angel-map-generator.paint"]; } };
    globalThis.game = { settings: { get: () => "paid" }, time: { serverTime: 1 }, world: { lastPlayed: "L", id: "w" }, user: { id: "u" } };
    const wfe = globalThis.fetch, wfo = globalThis.foundry, ww = console.warn;
    globalThis.fetch = async () => { throw new Error("offline"); }; globalThis.foundry = { data: { operators: { ForcedReplacement: { create: v => v } } } }; console.warn = () => {};
    try {
      const smithy = benchAsks("smithy-ground").place, sst = { model: smithy, floors: { ground: { photo: "p.jpg", pad: padTo(smithy) } } };
      const ss = { getFlag: (_, k) => (k === "place" ? sst : null), update: async u => { got = u["flags.angel-map-generator.paint"]; } };
      await requestPaint(ss, "ground", { model: "gemini-nano-banana-3" }); assert.equal(got.paintModel, "gemini-nano-banana-3"); assert.equal(got.model, undefined, "the answer's field is left to the answer");
      await requestPaint(ss, "ground", {}); assert.equal(got.paintModel, undefined);
    } finally { globalThis.fetch = wfe; globalThis.foundry = wfo; console.warn = ww; }
  } finally { globalThis.game = was; }
  /* requestStairs passes it to the one sender (read from the code: the sheet is cut on a canvas the unit tests have no browser for) */
  const stairsSrc = readFileSync(new URL("stairs.mjs", dir), "utf8");
  assert.match(stairsSrc, /bench = null, way = "plain", model = null, link = null \} = \{\}\) \{/); assert.match(stairsSrc, /return sendAsk\(scene, ask, \{ fresh, sample, practice, draft, batch, bench, way, model, link \}\);/);   /* (0.9.1: the third mode, draft, in the list) */
});
await ta("pb-9 (castles part 3, run 2) a benchmark run on a chosen painter model: each sample and its line say so (`asked`), ledger.py takes the field, and pb-gate holds only the lines of the bridge's own model", async () => {
  const rec = (i, x = {}) => ({ case: "crypt", run: "r", sample: i, promptHash: "0123456789abcdef", model: "gemini-nano-banana-3", asked: "gemini-nano-banana-3", cost: 0.03, lookCost: 0.01, reused: false, runs: 2, repaint: false, look: { major: 0 }, ...x });
  const line = ledgerLine("crypt", [rec(1), rec(2)], { date: "2026-12-19", build: "0.9.0", run: "r" });
  assert.equal(line.asked, "gemini-nano-banana-3"); assert.equal(line.model, "gemini-nano-banana-3");
  assert.equal("asked" in ledgerLine("crypt", [rec(1, { asked: undefined, model: "gemini-nano-banana-2.1" })], { date: "2026-12-19", build: "0.9.0", run: "r" }), false, "the bridge's own model: no field, the line as before");
  const out = execFileSync("python3", ["-c", `import sys, json; sys.path.insert(0, "${new URL("../ledger/", import.meta.url).pathname}"); import ledger; print(json.dumps(ledger.bench_problems([(1, json.loads(sys.argv[1])), (2, dict(json.loads(sys.argv[1]), asked=""))])))`, JSON.stringify(line)], { encoding: "utf8" });
  assert.deepEqual(JSON.parse(out), ["painter.jsonl line 2: asked \"\" is not of its type"], "ledger.py takes a model's name, never an empty one");
  /* pb-gate's filter, as the test above applies it */
  const gateSrc = readFileSync(new URL(import.meta.url), "utf8"); assert.match(gateSrc, /lines\.filter\(l => l\.case === id && !l\.way && !l\.asked\)/);
  const benchSrc = readFileSync(new URL("bench.mjs", dir), "utf8");
  assert.match(benchSrc, /requestPaint\(scene, a\.floor, \{ size, fi: a\.fi \?\? 0, \.\.\.\(a\.only \? \{ only: a\.only \} : \{\}\), sample: i, bench, batch: R\.batch, model: R\.model \?\? null, \.\.\.benchDraft\(R\) \}\)/, "the run's model on each ask");   /* (0.9.1: and the third mode, draft) */
  assert.match(benchSrc, /\.\.\.\(p\.paintModel \? \{ asked: String\(p\.paintModel\) \} : \{\}\)/, "each sample's record keeps the asked model");
});
await ta("cs-39 (castles part 3, run 2) the roof sheet's photograph (its swatch place) and words are the same for every castle of the same means and condition, whatever its seed, layout or size (one key through the real key code, a fake photograph of the swatch's bytes): one sheet a condition look, shingles at every means", async () => {
  const keys = new Map(); let n = 0;
  for (const { tag, p, brief: b } of ALLC()) {
    const sh = sheetOfPlace(p); assert.ok(sh, `${tag}: a castle's roofs are a sheet's`); assert.equal(p.roofs, "sheet");
    assert.deepEqual(sh, sheetFor(b.means, b.condition)); assert.equal(sh.material, "shingles"); assert.equal(sh.look, b.condition);
    const sw = swatchPlace(sh), pad = padTo(sw), view = JSON.stringify(sw), prompt = sheetPrompt(sh);
    const key = await keyOf({ bytes: new TextEncoder().encode(view), prompt, look: "", aspect: pad.aspect, size: "1K" });
    const was = keys.get(sh.id); if (was) assert.equal(key, was.key, `${tag} against ${was.tag}`); else keys.set(sh.id, { key, tag }); n++;
    assert.ok(!/castle|fort|keep|stable|hall|chapel|seed|layout/i.test(view + prompt), `${tag}: nothing of the castle in the swatch`);
  }
  assert.equal(n, 216); assert.deepEqual([...keys.keys()].sort(), ["shingles-abandoned", "shingles-kept", "shingles-worn"]);
  /* the swatch: 12 along the ridge by 10 deep, ridge along x, two squares of ground round it; nothing on the roof */
  const sw = swatchPlace(sheetFor("comfortable", "kept")), r = sw.floors[0].roofs;
  assert.deepEqual([sw.cols, sw.rows], [16, 14]); assert.equal(r.length, 1); assert.deepEqual([r[0].x, r[0].y, r[0].w, r[0].h, r[0].ridge, r[0].below], [2, 2, 12, 10, "x", 1]);
  assert.deepEqual(sw.floors[0].pieces, []); assert.deepEqual(sw.floors[0].rooms, []); assert.deepEqual(sw.yard.paths, []);
  const words = sheetPrompt(sheetFor("comfortable", "kept"));
  assert.match(words, /ridge running left to right exactly along its middle/); assert.match(words, /no chimney, no dormer/); assert.match(words, /never grass, ground, a garden or a floor/);
  assert.ok(words.length < PROMPT_MAX); assert.equal(sheetFor("grand", "fallen").look, "abandoned"); assert.equal(sheetFor("humble", "kept").id, "shingles-kept");
  assert.deepEqual(new Set(Object.values(MATERIAL)), new Set(["shingles"])); assert.deepEqual(Object.keys(LOOKS).sort(), ["abandoned", "kept", "worn"]);
  /* no other kind's roofs are a sheet's */
  for (const b of [{ kind: "farm", size: "medium", means: "comfortable", seed: 1 }, { kind: "inn", size: "large", means: "grand", seed: 2 }, { kind: "house", size: "medium", means: "humble", seed: 1, upper: 2 }]) { const q = placeFromBrief(b); assert.equal(sheetOfPlace(q), null, b.kind); for (const f of q.floors) assert.deepEqual(sheetRoofs(q, f), [], b.kind); }
});
t("cs-40 (castles part 3, run 2) in all 216 castles (small, medium, large; three means; kept, worn, abandoned; layouts 1 to 8) every building's roof has its ridge along its longer side (along x when square) and is laid from the sheet, none asked: no roof frame on any level, a frame left on every level with roofs to lay them at, the wall top over the gate still a frame; paintCount one sheet and no roof", () => {
  let roofs = 0;
  const counts = {};
  for (const { tag, p, size } of ALLC()) {
    for (const f of p.floors) {
      const Rs = framesOf(p, f), list = sheetRoofs(p, f), pitched = (f.roofs ?? []).filter(r => !r.flat);
      assert.ok(!Rs.some(R => R.roof && !R.flat), `${tag} ${f.id}: a roof asked`);
      assert.equal(list.length, pitched.length, `${tag} ${f.id}: every roof laid`);
      for (const r of pitched) { assert.equal(r.ridge, r.w >= r.h ? "x" : "y", `${tag} ${f.id} ${r.bld}: the ridge along the longer side`); assert.equal(ridgeOf(r), r.ridge); roofs++; }
      for (const r of list) assert.ok(Math.abs(r.dim - Math.pow(ROOF_DIM, r.below - 1)) < 1e-12, `${tag}: ${r.bld}'s darkening`);
      if (list.length) assert.ok(Rs.length, `${tag} ${f.id}: a frame to lay the roofs at`);
      for (const r of (f.roofs ?? []).filter(r => r.flat)) assert.ok(Rs.some(R => R.flat && R.bld === r.bld), `${tag} ${f.id}: the wall top over the gate still painted`);
    }
    const c = paintCount(p); assert.equal(c.sheets, 1, tag); assert.equal(c.checked + c.plain + c.flights, c.least, tag);
    (counts[size] ??= new Set()).add(`${c.least}-${c.most}`);
  }
  assert.ok(roofs > 216 * 4, `${roofs} roofs`);
  /* the count at every means and condition, as cs-34 for one: small 12 to 24, medium 21 to 42 (0.16.0: no cells), large 33 to 67 (humble) and 35 to 71
     (comfortable and grand: the inner gate tower's two paintings, castles part 4, slice H) */
  assert.deepEqual(Object.fromEntries(Object.entries(counts).map(([k, v]) => [k, [...v].sort()])), { small: ["12-24"], medium: ["21-42"], large: ["33-67", "35-71"] });
});
t("fr-4 (castles part 3, run 2) the nine-slice of a roof from the sheet covers its whole rectangle once, with no gap and no stretch: on a synthetic sheet of coordinates at scale 1, every laid pixel comes from the right band (the gables at the ends, the eaves along the eaves, the ridge strip along the middle, each slope from its own field), tiled by wrapping from the roof's own offset; a roof whose ridge runs along y is the same slice turned a quarter", () => {
  const P = sheetParts(), k = 20, near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;
  const inBand = (v, b) => v >= b[0] * k - 1e-6 && v <= b[1] * k + 1e-6;
  for (const [W, D, tag] of [[14, 8, "a long hall"], [3, 2, "a small lean-to"], [6, 6, "a square roof"], [9, 5, "a roof turned (its ridge along y, laid along u)"], [12, 10, "the swatch's own size"], [40, 9.5, "a very long one"]]) {
    for (const seed of ["1,2,3,4", "9,9,9,9"]) {
      const cut = sliceOps(W, D, k, k, seed), got = new Array(cut.w * cut.h).fill(null);
      assert.equal(cut.w, Math.round(W * k)); assert.equal(cut.h, Math.round(D * k));
      for (const o of cut.ops) {
        assert.ok(near(o.sw, o.dw) && near(o.sh, o.dh), `${tag}: no stretch (${o.sw} for ${o.dw}, ${o.sh} for ${o.dh})`);
        assert.ok(Number.isInteger(o.dx) && Number.isInteger(o.dy) && Number.isInteger(o.dw) && Number.isInteger(o.dh), `${tag}: whole pixels`);
        assert.ok(o.sx >= -1e-6 && o.sy >= -1e-6 && o.sx + o.sw <= SWATCH.cols * k + 1e-6 && o.sy + o.sh <= SWATCH.rows * k + 1e-6, `${tag}: inside the sheet`);
        assert.ok(inBand(o.sx, P.u[o.u]) && inBand(o.sx + o.sw, P.u[o.u]) || (W < 2 * BANDS.G + 1 && o.u !== "field"), `${tag}: ${o.u} along the ridge from its band (${o.sx}..${o.sx + o.sw})`);
        assert.ok(inBand(o.sy, P.v[o.v]) && inBand(o.sy + o.sh, P.v[o.v]), `${tag}: ${o.v} across from its band (${o.sy}..${o.sy + o.sh})`);
        for (let j = 0; j < o.dh; j++) for (let i = 0; i < o.dw; i++) { const q = (o.dy + j) * cut.w + o.dx + i; assert.equal(got[q], null, `${tag}: a pixel laid twice at ${o.dx + i},${o.dy + j}`); got[q] = [o.sx + i, o.sy + j, o.u, o.v]; }
      }
      assert.ok(got.every(Boolean), `${tag}: a pixel left unlaid`);
      /* each pixel's band by where it lies on the roof (independently of the slicing): the ends within a gable or eave band's depth of an
         edge, the ridge strip within its half width of the middle, the slopes between */
      const g = Math.min(BANDS.G, W / 2), share = Math.min(1, D / (2 * BANDS.E + 2 * BANDS.R)), e = BANDS.E * share, r = BANDS.R * share;
      for (let y = 0; y < cut.h; y++) for (let x = 0; x < cut.w; x++) {
        const [sx, sy, u, v] = got[y * cut.w + x], cu = (x + 0.5) / k, cv = (y + 0.5) / k, m = 1.01 / k;
        const wantU = cu < g - m ? "gableA" : cu > W - g + m ? "gableB" : cu > g + m && cu < W - g - m ? "field" : null;
        const wantV = cv < e - m ? "eaveA" : cv > D - e + m ? "eaveB" : Math.abs(cv - D / 2) < r - m ? "ridge" : cv > e + m && cv < D / 2 - r - m ? "slopeA" : cv > D / 2 + r + m && cv < D - e - m ? "slopeB" : null;
        if (wantU && W >= 2 * BANDS.G) assert.equal(u, wantU, `${tag}: pixel ${x},${y} along`);
        if (wantV) assert.equal(v, wantV, `${tag}: pixel ${x},${y} across`);
        /* the ends at the roof's own edge come from the sheet roof's edge band's outer edge (the inset), so the eaves and gables line up */
        if (x === 0) assert.ok(near(sx, P.u.gableA[0] * k), `${tag}: the first gable column from the sheet's gable edge`);
        if (y === 0) assert.ok(near(sy, P.v.eaveA[0] * k), `${tag}: the first eave row from the sheet's eave edge`);
        if (y === cut.h - 1) assert.ok(near(sy + 1, P.v.eaveB[1] * k), `${tag}: the last eave row from the sheet's far eave edge`);
      }
    }
  }
  /* the inset: no band reaches the swatch roof's own edge, where a wandering painted edge may show grass */
  for (const b of [...Object.values(P.u), ...Object.values(P.v)]) assert.ok(b[0] >= Math.min(SWATCH.roof.x, SWATCH.roof.y) + BANDS.IN - 1e-9 && b[1] <= Math.max(SWATCH.roof.x + SWATCH.roof.w, SWATCH.roof.y + SWATCH.roof.h) - BANDS.IN + 1e-9);
  assert.ok(P.v.ridge[0] === SWATCH.roof.y + SWATCH.roof.h / 2 - BANDS.R, "the ridge strip about the swatch's ridge");
  /* neighbours tile from different offsets */
  const a = sliceOps(14, 8, k, k, "10,4,14,8").ops.find(o => o.u === "field" && o.v === "slopeA"), b = sliceOps(14, 8, k, k, "10,13,14,8").ops.find(o => o.u === "field" && o.v === "slopeA");
  assert.notEqual(`${a.sx},${a.sy}`, `${b.sx},${b.sy}`);
  /* placement: along x the slice is the box; along y it is turned a quarter counter-clockwise (u up, v from the left: the lit slope to the west), covering the box exactly */
  const s = 30, X = roofPlacement({ x: 2, y: 3, w: 7, h: 4, ridge: "x" }, s), Y = roofPlacement({ x: 2, y: 3, w: 4, h: 7, ridge: "y" }, s);
  assert.deepEqual([X.W, X.D, X.turned, X.transform], [7, 4, false, [1, 0, 0, 1, 60, 90]]);
  assert.deepEqual([Y.W, Y.D, Y.turned, Y.transform], [7, 4, true, [0, -1, 1, 0, 60, 300]]);
  const at = (T, u, v) => [T[0] * u + T[2] * v + T[4], T[1] * u + T[3] * v + T[5]];
  assert.deepEqual(at(Y.transform, 0, 0), [60, 300]); assert.deepEqual(at(Y.transform, 7 * s, 4 * s), [180, 90], "the turned slice fills the box from corner to corner");
  /* layRoofs draws each roof through its placement, clipped to the box, darkened only below the swatch's storey */
  const calls = []; const ctx = new Proxy({}, { get: (t, q) => (q in t ? t[q] : (...a) => calls.push([q, ...a])), set: (t, q, v) => { t[q] = v; calls.push([`=${q}`, v]); return true; } });
  const mk = (w, h) => ({ width: w, height: h, getContext: () => new Proxy({}, { get: (t, q) => (q in t ? t[q] : () => {}), set: (t, q, v) => { t[q] = v; return true; } }) });
  assert.equal(layRoofs(ctx, s, { width: 16 * 40 }, [{ x: 2, y: 3, w: 7, h: 4, ridge: "x", dim: 1 }, { x: 2, y: 3, w: 4, h: 7, ridge: "y", dim: 0.88 }], mk), 2);
  assert.deepEqual(calls.filter(c => c[0] === "setTransform" && c[1] !== 1 || (c[0] === "setTransform" && c[5] !== 0)).map(c => c.slice(1)), [[1, 0, 0, 1, 60, 90], [0, -1, 1, 0, 60, 300]]);
  assert.deepEqual(calls.filter(c => c[0] === "=fillStyle").map(c => c[1]), ["rgb(224,224,224)"], "one darkening, 0.88 for a roof a storey further down");
});
t("ph-1 (0.13.0) the light has one side, the upper left: the sun stands a little north-west of overhead, the scene is stamped with that side, and a roof laid from the sheet with its ridge north to south has the sheet's lit north slope on its west", () => {
  assert.ok(SUN.x < 0 && SUN.z < 0 && SUN.y > 10 * Math.hypot(SUN.x, SUN.z), "a little north-west of straight overhead"); assert.equal(lightSide(), "nw");
  assert.deepEqual([[3, 5], [-3, 5], [3, -5], [0, 5], [0, 0]].map(([x, z]) => lightSide({ x, z })), ["se", "sw", "ne", "s", ""]);
  const s = 30, Y = roofPlacement({ x: 2, y: 3, w: 4, h: 7, ridge: "y" }, s), T = Y.transform, mid = v => T[0] * 105 + T[2] * v + T[4];
  assert.ok(mid(30) < 120 && mid(90) > 120, "the slice's first (lit) slope west of the ridge, its second east");
  const O = roofPlacement({ x: 2, y: 3, w: 4, h: 7, ridge: "y" }, s, "se").transform, old = v => O[0] * 105 + O[2] * v + O[4]; assert.ok(old(30) > 120 && old(90) < 120, "in a scene built before, lit from the south-east, its lit slope stays east");
});
t("ph-2 (0.13.0) a gable's two slopes meet at the ridge whichever way the ridge runs; a hip's stop at the shorter half, a lean-to's runs the whole way", () => {
  for (const [La, Lb] of [[50, 30], [30, 50], [40, 40]]) { assert.equal(2 * slopeDepth("gable", La, Lb), Lb); assert.equal(2 * slopeDepth("hip", La, Lb), Math.min(La, Lb)); assert.equal(slopeDepth("leanto", La, Lb), Lb); }
});
/* ---------- castles part 3, run 3 (ledger L28-2): one owner for every outdoor piece, laid whole ---------- */
t("fr-5 (castles part 3, run 3, ledger L28-2) in all 216 castles every outdoor piece of every framed level has exactly one painting that draws it and is laid whole by it (frame.mjs yardOwners over the real framesOf, framed, yardOnly and the join's lay): a frame's piece in its solid zone with every other frame's lay clear of it, a ground piece clear of every frame's lay; every castle's trough whole in exactly one painting, the one that draws it (castles part 4, slice F, L36-2: a medium castle's trough stands off the stable's cobbles, by its door, and is the ground's in 48 of 72, whole there; the small fort's and the great castle's the stable frame's, in its solid zone); every privy the ground's", () => {
  let pieces = 0, troughs = 0, privies = 0, cuts = 0;
  for (const { tag, p, brief } of ALLC()) {
    for (const f of p.floors) for (const q of yardOwners(p, f)) { pieces++; assert.ok(q.whole, `${tag} ${f.id}: ${q.id} painted by ${q.by.join(" and ") || "nobody"}, not laid whole ${JSON.stringify(q.lay)}`); }
    const g = p.floors[0], own = yardOwners(p, g), tr = own.find(q => q.id === "yard-stable-trough"), pv = own.find(q => q.id === "yard-privy");
    assert.ok(tr, `${tag}: a trough by the stable`); assert.equal(tr.by.length, 1, `${tag}: the trough drawn by ${tr.by.join(" and ") || "nobody"}`); assert.ok(tr.whole, `${tag}: the trough whole in its painting`);
    if (brief.size !== "medium" && !p.castle.wards) assert.deepEqual(tr.by, ["stable"], `${tag}: the trough drawn by the stable's frame`); troughs++;
    if (pv) { assert.deepEqual(pv.by, ["ground"], `${tag}: the privy drawn by the ground`); privies++; }
    cuts += framesOf(p, g).reduce((n, R) => n + R.cut.length, 0);
  }
  assert.equal(troughs, 216); assert.ok(privies >= 200, `${privies} privies`); assert.ok(pieces > 216 * 6, `${pieces} pieces`); assert.ok(cuts > 0, "some frame's lay is cut round a ground piece");
});
/* ---------- castles part 3, run 5: a lived-in ward (the owner's look, ledger L31-1) ---------- */
/** The ward's working things of a castle: `yard-ward-<thing>` pieces, a thing's parts `~<part>`, by thing. */
const wardThings = p => { const m = new Map(); for (const q of p.floors[0].pieces.filter(q => q.id?.startsWith("yard-ward-"))) { const k = q.id.split("~")[0].slice(10); (m.get(k) ?? m.set(k, []).get(k)).push(q); } return m; };
const wardCount = p => [...wardThings(p)].filter(([, ps]) => ps.some(q => q.kind !== "fence")).length;
t("cs-41 (castles part 3, run 5, ledger L31-1) the lived-in ward's counts: a small fort its kitchen garden (and water butt while lived in); a medium ward 8 to 12 working things kept or worn, a great one 14 to 20; an abandoned ward fewer; no dovecote at humble, a second garden at grand", () => {
  const seen = {};
  for (const { tag, p, brief } of ALLC()) {
    const n = wardCount(p), th = wardThings(p), size = brief.size, c = brief.condition; (seen[`${size} ${c}`] ??= new Set()).add(n);
    if (size === "small") { assert.ok(th.has("garden"), `${tag}: the fort's garden`); assert.equal(th.has("butt"), c !== "abandoned", `${tag}: the butt`); assert.ok(n <= 2, `${tag}: ${n}`); continue; }
    if (c !== "abandoned") assert.ok(size === "medium" ? n >= 8 && n <= 12 : n >= 14 && n <= 20, `${tag}: ${n} working things`);
    else assert.ok(n <= (size === "medium" ? 8 : 13), `${tag}: an abandoned ward with ${n}`);
    assert.equal(th.has("dovecote"), size === "large" && brief.means !== "humble" && !!th.get("dovecote"), tag);
    if (brief.means === "humble") assert.ok(!th.has("dovecote"), `${tag}: a humble dovecote`);
    /* (castles part 4, slice D, L34-2: a court castle's garden only on a bare curtain stretch beside the chapel or the barracks; none fits) */
    /* (castles part 4, slice G: a grand great castle's one garden on its grass strip by the cross wall) */
    if (brief.means === "grand" && size === "large") assert.ok(p.castle.wards ? th.has("garden") && !th.has("garden-2") : th.has("garden-2"), `${tag}: the grand second garden`);
    if (c === "abandoned") for (const k of ["butt", "rail", "rack", "grindstone", "washing", "hens", "hounds"]) assert.ok(!th.has(k), `${tag}: ${k} in an abandoned ward`);
  }
  console.log(`  working things: ${Object.entries(seen).map(([k, v]) => `${k} ${Math.min(...v)}-${Math.max(...v)}`).join("; ")}`);
});
t("cs-42 (castles part 3, run 5) nothing of the lived-in ward in the reserved grounds: the muster ground, the drill yard, the gate's ward face, the inner corners, a path, the three squares before any building door, a wall stair (a court castle's undrawn ways excepted, slice D); nothing on another piece or a building", () => {
  for (const { tag, p, brief } of ALLC()) {
    const g = p.floors[0], I = p.castle.inner, G = p.castle.gate, GH = p.castle.gatehouse, ps = g.pieces.filter(q => q.id?.startsWith("yard-ward-"));
    const zones = [p.castle.muster, p.castle.drill?.ground, GH ? { x: GH.x, y: GH.y - 3, w: GH.w, h: 3 } : { x: G.x - 3, y: G.y - 3, w: G.w + 6, h: 3 },
      ...(brief.size !== "small" ? [[I.x, I.y], [I.x + I.w - 4, I.y], [I.x, I.y + I.h - 4], [I.x + I.w - 4, I.y + I.h - 4]].map(([x, y]) => ({ x, y, w: 4, h: 4 })) : []), ...p.yard.paths,
      ...g.rooms.filter(r => r.bld == null && /stair|landing/.test(r.id))].filter(Boolean).filter(z => !z.court);
    for (const o of g.openings.filter(o => o.kind === "door" && o.bld)) { const b = p.buildings.find(x => x.id === o.bld).box, v = o.a[0] === o.b[0], lo = v ? Math.min(o.a[1], o.b[1]) : Math.min(o.a[0], o.b[0]), len = v ? Math.abs(o.a[1] - o.b[1]) : Math.abs(o.a[0] - o.b[0]);
      const d = v ? (Math.abs(o.a[0] - b.x) < 0.01 ? -1 : 1) : (Math.abs(o.a[1] - b.y) < 0.01 ? -1 : 1);
      zones.push(v ? { x: d < 0 ? o.a[0] - 3 : o.a[0], y: lo, w: 3, h: len } : { x: lo, y: d < 0 ? o.a[1] - 3 : o.a[1], w: len, h: 3 }); }
    for (const q of ps) {
      assert.ok(q.x >= I.x && q.y >= I.y && q.x + q.w <= I.x + I.w && q.y + q.h <= I.y + I.h, `${tag}: ${q.id} outside the ward`);
      for (const z of zones) assert.ok(!hitsB(q, z), `${tag}: ${q.id} in ${JSON.stringify(z)}`);
      assert.ok(!p.buildings.some(b => hitsB(q, b.box)), `${tag}: ${q.id} in a building`);
      const thing = q.id.split("~")[0];
      assert.ok(!g.pieces.some(x => x !== q && !x.id?.startsWith(thing) && !p.buildings.some(b => x.x >= b.box.x && x.x + x.w <= b.box.x + b.box.w && x.y >= b.box.y && x.y + x.h <= b.box.y + b.box.h) && hitsB(q, x, 0.3)), `${tag}: ${q.id} on another piece`);
    }
    assert.deepEqual(problems(p), [], `${tag}: the ground's problems`);
  }
});
t("cs-43 (castles part 3, run 5) each working thing stands by what it serves: every piece within 3 squares of a building or the curtain's face; the garden and butt by the kitchen (great: within 12 of its door), the stores within 12 of the storehouse door, the cart within 14 of it or of the gate, the hay rick within 3 of the stable and never within 3.5 of a forge or a chimney (slice E, L35-1), the rail by the stable, the bars, charcoal and grindstone by the smithy, the rack by the barracks, the washing place 3 or more from the well", () => {
  for (const { tag, p } of ALLC()) {
    const g = p.floors[0], I = p.castle.inner, th = wardThings(p), box = id => p.buildings.find(b => b.id === id)?.box;
    const door = id => { const o = g.openings.find(o => o.kind === "door" && o.bld === id && /kitchen/.test(o.label ?? "")) ?? g.openings.find(o => o.kind === "door" && o.bld === id && o.front); return o && { x: (o.a[0] + o.b[0]) / 2, y: (o.a[1] + o.b[1]) / 2, w: 0, h: 0 }; };
    for (const [k, ps] of th) for (const q of ps) { const d = Math.min(...p.buildings.map(b => gapB(q, b.box)), ...(p.castle.cross ? [gapB(q, p.castle.cross)] : []), q.x - I.x, q.y - I.y, I.x + I.w - q.x - q.w, I.y + I.h - q.y - q.h); assert.ok(d <= 3, `${tag}: ${q.id} ${d.toFixed(1)} from any wall`); }
    const near = (k, at, max) => { for (const q of th.get(k) ?? []) assert.ok(gapB(q, at) <= max, `${tag}: ${q.id} ${gapB(q, at).toFixed(1)} from its place (at most ${max})`); };
    const kitchen = box("hall") ? "hall" : "keep";
    if (!p.castle.strip && !p.castle.grass) near("garden", door(kitchen), 12);   /* (a hall-side castle's garden on its grass strip, cs-48) */ near("butt", box(kitchen), 0.2); near("stores", door("store"), 12); for (const q of th.get("cart") ?? []) assert.ok(Math.min(gapB(q, door("store")), gapB(q, p.castle.gate)) <= 14, `${tag}: the cart by neither the storehouse nor the gate`);
    near("hayrick", box("stable"), 3); for (const q of th.get("hayrick") ?? []) for (const f of g.pieces.filter(f => f.kind === "forge" || f.kind === "chimney")) assert.ok(gapB(q, f) >= 3.5, `${tag}: the hay rick ${gapB(q, f).toFixed(1)} from ${f.id}`); near("rail", box("stable"), 0.5); near("smith", box("smithy"), 0.2); near("grindstone", box("smithy"), 0.3); near("rack", box("barracks"), 4); near("bench", box("barracks"), 0.2);
    near("woodpile", door(kitchen), 12); near("grain", door("granary"), 8); near("faggots", door("bakehouse"), 8); near("hounds", door("kennels"), 8);
    if (g.pieces.some(q => q.bld === "smithy" && q.kind === "grindstone")) assert.ok(!th.has("grindstone"), `${tag}: a second grindstone`);
    const well = g.pieces.find(q => q.id === "yard-well"); for (const q of th.get("washing") ?? []) assert.ok(gapB(q, well) >= 3, `${tag}: the washing place by the well`);
    const muck = g.pieces.find(q => q.id === "yard-stable-muck"), hr = th.get("hayrick")?.[0]; if (hr && muck) assert.ok(gapB(hr, muck) >= 1, `${tag}: the hay rick on the muck heap`);
  }
});
t("cs-44 (castles part 3, run 5) arrangement: each thing's parts in one row along its wall, one way round, evenly spaced (the garden's beds, the barrels), each long piece parallel to the wall it stands by", () => {
  for (const { tag, p } of ALLC()) {
    const I = p.castle.inner, th = wardThings(p);
    for (const [k, ps] of th) {
      const row = ps.filter(q => /^bed-|^barrel-/.test(q.id.split("~")[1] ?? "")); if (row.length >= 2) {
        const alongX = new Set(row.map(q => q.y)).size === 1, alongY = new Set(row.map(q => q.x)).size === 1; assert.ok(alongX || alongY, `${tag}: ${k}'s row not in line`);
        assert.equal(new Set(row.map(q => `${q.w}x${q.h}`)).size, 1, `${tag}: ${k}'s row one way round`);
        const s = row.map(q => (alongX ? q.x : q.y)).sort((a, b) => a - b), d = s.slice(1).map((v, i) => v - s[i]); assert.ok(Math.max(...d) - Math.min(...d) < 0.01, `${tag}: ${k}'s row unevenly spaced ${d}`); }
      /* (a garden's beds run out from the wall, side by side along it: the plot is the long thing) */
      for (const q of ps.filter(q => Math.max(q.w, q.h) >= 1.5 * Math.min(q.w, q.h) && q.kind !== "fence" && q.kind !== "garden")) {
        /* the nearest wall (a building's side or the curtain's face) runs along the piece's long side */
        const walls = [...p.buildings.flatMap(({ box: b }) => [{ h: true, d: Math.max(0, Math.max(q.y - b.y - b.h, b.y - q.y - q.h)), o: Math.max(0, Math.max(q.x - b.x - b.w, b.x - q.x - q.w)) }, { h: false, d: Math.max(0, Math.max(q.x - b.x - b.w, b.x - q.x - q.w)), o: Math.max(0, Math.max(q.y - b.y - b.h, b.y - q.y - q.h)) }]),
          { h: true, d: q.y - I.y, o: 0 }, { h: true, d: I.y + I.h - q.y - q.h, o: 0 }, { h: false, d: q.x - I.x, o: 0 }, { h: false, d: I.x + I.w - q.x - q.w, o: 0 },
          ...(p.castle.cross ? [{ h: true, d: Math.min(Math.abs(p.castle.cross.y - q.y - q.h), Math.abs(q.y - p.castle.cross.y - p.castle.cross.h)), o: 0 }] : [])].filter(w => w.o === 0).sort((a, b) => a.d - b.d);
        /* (in a corner, either wall it stands by) */
        assert.ok(walls.filter(w => w.d <= walls[0].d + 0.5).some(w => w.h === q.w > q.h), `${tag}: ${q.id} (${q.w} by ${q.h}) across its wall`);
      }
    }
  }
});
/* ---------- castles part 4, slice D: the critic's court castle rules (ledger L34-4), each on one failing fixture and one built castle ---------- */
const courtOf = (() => { let p = null; return () => structuredClone(p ??= placeFromBrief({ kind: "castle", size: "medium", means: "comfortable", condition: "kept", seed: 1 })); })();
t("cs-45 (castles part 4, slice D, L34-4) R-castle-on-curtain: a built court castle passes; a storehouse moved two squares off its curtain fails (no back on the curtain, a strip leading to no door)", () => {
  const p = courtOf(); assert.deepEqual(castleOnCurtain(p), [], "the built castle");
  const st = p.buildings.find(b => b.id === "store"), I = p.castle.inner; st.box.x += st.box.x === I.x ? 2 : -2;
  const hits = castleOnCurtain(p).map(h => h.said); assert.ok(hits.some(s => /store has no wall on the curtain/.test(s)), hits.join("; ")); assert.ok(hits.some(s => /strip 2 wide between store/.test(s)), hits.join("; "));
});
t("cs-46 (castles part 4, slice D, L34-4) R-hall-order: a built court castle passes; the hall range's kitchen and great hall swapped fails (the kitchen at the keep's end)", () => {
  const p = courtOf(); assert.deepEqual(hallOrder(p), [], "the built castle");
  const rs = p.floors[0].rooms.filter(r => r.bld === "hall"), gh = rs.find(r => r.purpose === "greathall"), kit = rs.find(r => r.purpose === "kitchen"); [gh.purpose, kit.purpose] = [kit.purpose, gh.purpose];
  assert.ok(hallOrder(p).some(h => /kitchen is not at the hall range's end away from the keep/.test(h.said)));
  const q = courtOf(); q.buildings.find(b => b.id === "hall").box.y += 3; assert.ok(hallOrder(q).some(h => /not both on the curtain opposite the gate/.test(h.said)));
});
t("cs-47 (castles part 4, slice D, L34-4) R-castle-court: a built court castle's open court is a quarter to two thirds of the ground inside the curtain; a keep grown over most of the court fails", () => {
  const p = courtOf(); assert.deepEqual(castleCourt(p), [], "the built castle");
  const k = p.buildings.find(b => b.id === "keep"), I = p.castle.inner; Object.assign(k.box, { x: I.x, y: I.y, w: I.w, h: Math.round(I.h * 0.8) });
  assert.ok(castleCourt(p).some(h => /open court is/.test(h.said)));
});
/* ---------- castles part 4, slice E: the hall-side castle, the medium castle's second layout family ---------- */
t("cs-48 (castles part 4, slice E) the hall-side castle: in the 72 medium castles the family by seed (1, 2, 7, 8 a court castle, 3, 4 a hall-side castle, 5, 6 a keep castle since slice F; a hall-side pair both mirrors, a court castle's mirror the draw's) and said in the name; a hall-side castle's chapel on the keep's flank curtain within 2 squares of the keep; that flank bare curtain for 10 squares or more below the chapel; the garden on the grass strip; exactly one privy, one well and one cart; a garrison of 8 or more at two a bunk", () => {
  const mirrors = {};
  for (const means of ["humble", "comfortable", "grand"]) for (const condition of ["kept", "worn", "abandoned"]) for (let seed = 1; seed <= 8; seed++) {
    const brief = { kind: "castle", size: "medium", means, condition, seed }, p = placeFromBrief(brief), tag = `${means} ${condition} ${seed}`, fam = castleFamily(brief);
    assert.equal(fam, [3, 4].includes(seed) ? "hallside" : [5, 6].includes(seed) ? "keep" : "court", tag); assert.ok(p.name.includes({ hallside: "a hall-side castle", keep: "a keep castle", court: "a court castle" }[fam]), `${tag}: ${p.name}`);
    assert.equal(p.castle.family, fam === "court" ? undefined : fam, `${tag}: place.castle.family`);
    const g = p.floors[0], I = p.castle.inner, box = id => p.buildings.find(b => b.id === id).box, K = box("keep"), C = box("chapel");
    if (fam === "hallside") {
      const west = C.x === I.x; assert.ok(west || C.x + C.w === I.x + I.w, `${tag}: the chapel's back on a side curtain`); (mirrors[`${means} ${condition} ${Math.ceil(seed / 2)}`] ??= new Set()).add(west);
      assert.ok(west ? K.x < I.x + I.w / 2 : K.x > I.x + I.w / 2, `${tag}: the chapel on the keep's flank`); assert.ok(gapB(C, K) <= 2, `${tag}: the chapel ${gapB(C, K)} from the keep`);
      const below = p.buildings.filter(b => b.id !== "chapel" && b.box.y >= C.y + C.h && (west ? b.box.x <= I.x + 4 : b.box.x + b.box.w >= I.x + I.w - 4) && b.type !== "walltower").map(b => b.box.y);
      const bare = Math.min(I.y + I.h, ...below) - (C.y + C.h); assert.ok(bare >= 10, `${tag}: ${bare} squares of bare curtain below the chapel`);
      const S = p.castle.strip; assert.ok(S && S.w === 4 && S.h >= 10 && (west ? S.x === I.x : S.x + S.w === I.x + I.w), `${tag}: the grass strip ${JSON.stringify(S)}`);
      assert.ok(p.yard.patches.some(q => q.tex === "grass" && q.x === S.x && q.y === S.y), `${tag}: the strip is grass`); assert.equal(p.yard.patches.filter(q => q.tex === "grass").length, 1, `${tag}: the only grass inside the walls`);
      const beds = g.pieces.filter(q => q.id.startsWith("yard-ward-garden~")); assert.ok(beds.length, `${tag}: a garden`);
      for (const q of beds) assert.ok(q.x >= S.x - 0.01 && q.y >= S.y - 0.01 && q.x + q.w <= S.x + S.w + 0.01 && q.y + q.h <= S.y + S.h + 0.01, `${tag}: ${q.id} off the strip`);
    }
    assert.equal(g.pieces.filter(q => q.id === "yard-privy").length, 1, `${tag}: one privy`); assert.equal(g.pieces.filter(q => q.id === "yard-well").length, 1, `${tag}: one well`);
    assert.equal(g.pieces.filter(q => q.id === "yard-ward-cart").length, 1, `${tag}: one cart`);
    const sleepers = p.floors.flatMap(f => f.pieces).filter(q => q.kind === "bunk").length * 2; assert.ok(sleepers >= 8, `${tag}: a garrison of ${sleepers}`);
  }
  for (const [k, v] of Object.entries(mirrors)) assert.equal(v.size, 2, `${k}: the pair's two mirrors`);
});
t("cs-49 (castles part 4, slice F) the keep castle: in the 72 medium castles seeds 5 and 6 (each pair both mirrors, and 11, 12 on) a keep castle, said in the name; its keep free in the middle of the ward's width and its back half, 3 squares of open court all round it (no building, no ward thing, the curtain no nearer), its front door in its face toward the gate; the hall range wall to wall along the far curtain, the chamber block (the lord's chamber, the range's whole depth), the great hall, the pantry and the kitchen in one row; the service range below the kitchen, the chapel on the other flank, the barracks by the gatehouse on the chapel's side; no grass inside the walls; exactly one privy, one well and one cart; a garrison of 8 or more at two a bunk; R-castle-on-curtain, R-hall-order and R-castle-court pass", () => {
  const mirrors = {}; let n = 0;
  for (const means of ["humble", "comfortable", "grand"]) for (const condition of ["kept", "worn", "abandoned"]) for (const seed of [5, 6, 11, 12]) {
    const brief = { kind: "castle", size: "medium", means, condition, seed }, tag = `${means} ${condition} ${seed}`;
    assert.equal(castleFamily(brief), "keep", tag); if (seed > 6) continue;
    const p = placeFromBrief(brief), g = p.floors[0], I = p.castle.inner, box = id => p.buildings.find(b => b.id === id).box, K = box("keep"), H = box("hall"); n++;
    assert.ok(p.name.includes("a keep castle"), `${tag}: ${p.name}`); assert.equal(p.castle.family, "keep", tag);
    const L = { x: K.x - 3, y: K.y - 3, w: K.w + 6, h: K.h + 6 };
    assert.ok(L.x >= I.x && L.y >= I.y && L.x + L.w <= I.x + I.w && L.y + L.h <= I.y + I.h, `${tag}: the keep's lane inside the ward`);
    for (const b of p.buildings.filter(b => b.id !== "keep")) assert.ok(!hitsB(L, b.box), `${tag}: ${b.id} in the keep's lane`);
    for (const q of g.pieces.filter(q => q.bld == null && !/torch/.test(q.id))) assert.ok(!hitsB(L, q), `${tag}: ${q.id} in the keep's lane`);
    assert.ok(Math.abs(K.x + K.w / 2 - (I.x + I.w / 2)) <= 3, `${tag}: the keep near the middle of the width`); assert.ok(K.y + K.h / 2 <= I.y + I.h / 2, `${tag}: the keep in the back half`);
    const kd = g.openings.find(o => o.bld === "keep" && o.kind === "door" && o.front); assert.ok(kd && kd.a[1] === kd.b[1] && kd.a[1] === K.y + K.h, `${tag}: the keep's door toward the gate`);
    assert.ok(H.y === I.y && Math.min(H.x - I.x, I.x + I.w - H.x - H.w) <= 2 && Math.max(H.x - I.x, I.x + I.w - H.x - H.w) <= 8, `${tag}: the hall range from the curtain to the service side`);
    const hr = g.rooms.filter(r => r.bld === "hall"), ch = hr.find(r => r.kit === "lordchamber"), gh = hr.find(r => r.purpose === "greathall"), kc = hr.find(r => r.purpose === "kitchen"), pn = hr.find(r => r.kit === "pantry");
    assert.ok(ch && gh && kc && pn && ch.h === H.h, `${tag}: the chamber block the range's depth`);
    const pns = hr.filter(r => r.purpose === "store"), order = [ch, gh, { x: Math.min(...pns.map(r => r.x)), w: Math.max(...pns.map(r => r.x + r.w)) - Math.min(...pns.map(r => r.x)) }, kc].map(r => r.x + r.w / 2);   /* (0.16.0: a wide hall range has a buttery beside its pantry) */
     assert.ok(order.every((v, i) => !i || v > order[i - 1]) || order.every((v, i) => !i || v < order[i - 1]) || Math.abs(order[2] - order[3]) < 0.01 && (order[0] - order[1]) * (order[1] - order[2]) > 0, `${tag}: chamber block, hall, pantry, kitchen in one row`);
    const kitE = kc.x + kc.w / 2 > I.x + I.w / 2, flank = id => { const b = box(id); return b.x === I.x ? "w" : b.x + b.w === I.x + I.w ? "e" : null; };
    for (const id of ["store", "smithy", "stable"]) assert.equal(flank(id), kitE ? "e" : "w", `${tag}: ${id} below the kitchen`);
    assert.equal(flank("chapel"), kitE ? "w" : "e", `${tag}: the chapel on the other flank`); const ba = box("barracks"); assert.equal(ba.x + ba.w / 2 < I.x + I.w / 2, kitE, `${tag}: the barracks on the chapel's side`);
    (mirrors[`${means} ${condition}`] ??= new Set()).add(kitE);
    assert.equal(p.yard.patches.filter(q => q.tex === "grass").length, 0, `${tag}: no grass inside the walls`);
    assert.equal(g.pieces.filter(q => q.id === "yard-privy").length, 1, `${tag}: one privy`); assert.equal(g.pieces.filter(q => q.id === "yard-well").length, 1, `${tag}: one well`);
    assert.equal(g.pieces.filter(q => q.id === "yard-ward-cart").length, 1, `${tag}: one cart`);
    const sleepers = p.floors.flatMap(f => f.pieces).filter(q => q.kind === "bunk").length * 2; assert.ok(sleepers >= 8, `${tag}: a garrison of ${sleepers}`);
    assert.deepEqual([...castleOnCurtain(p), ...hallOrder(p), ...castleCourt(p)], [], `${tag}: the court castle rules`);
  }
  for (const [k, v] of Object.entries(mirrors)) assert.equal(v.size, 2, `${k}: the pair's two mirrors`);
  assert.equal(n, 18);
  /* (the lane rule fails a keep with a thing in its lane) */
  const p = placeFromBrief({ kind: "castle", size: "medium", means: "comfortable", condition: "kept", seed: 5 }), K = p.buildings.find(b => b.id === "keep").box;
  const bad = { ...p, floors: [{ ...p.floors[0], pieces: [...p.floors[0].pieces, { id: "yard-ward-x", kind: "barrel", x: K.x + 1, y: K.y + K.h + 1, w: 0.7, h: 0.7 }] }, ...p.floors.slice(1)] };
  assert.ok(castleCourt(bad).some(o => /lane/.test(o.said)), "a thing in the keep's lane fails R-castle-court");
});
/* ---------- 0.16.0: solid walls (strong.mjs) ---------- */
/** Every strong part of a sample of towers and castles, its ring's thickness and its floors. */
const STRONGS = (() => { let all = null; return () => all ??= [...["small", "medium", "large"].flatMap(size => Object.keys(BMEANS).flatMap(means => [1, 2, 3, 5].flatMap(seed => [{ kind: "tower", size, means, condition: "kept", seed }, { kind: "castle", size, means, condition: seed === 2 ? "abandoned" : "kept", seed, ...(seed === 3 ? { settlement: "city" } : {}) }])))].flatMap(brief => { const p = placeFromBrief(brief), tag = `${brief.kind} ${brief.size} ${brief.means} ${brief.seed}`;
  return brief.kind === "tower" ? [{ p, tag, T: WALLS.tower, bld: null }] : p.buildings.filter(b => ["keep", "walltower", "gatehouse"].includes(b.id === "keep" ? "keep" : b.type) && !/inner/.test(b.id)).map(b => ({ p, tag: `${tag} ${b.id}`, T: b.id === "keep" ? WALLS.keep[brief.size] : WALLS[b.type], bld: b.id, box: b.box })); }); })();
t("sg-1 (0.16.0) every ring is whole: a strong part's outer band, as thick as its wall, is solid stone, a room cut into it or an open top's own floor on every level it has; its doors and windows go right through", () => {
  let n = 0; for (const { p, tag, T, bld, box } of STRONGS()) for (const f of p.floors) {
    const rs = f.rooms.filter(r => (r.bld ?? null) === bld); if (!rs.length) continue;
    const open = rs.some(r => OPEN_TOP.has(r.purpose)), O = box ?? { x: Math.min(...rs.map(r => r.x)), y: Math.min(...rs.map(r => r.y)), w: Math.max(...rs.map(r => r.x + r.w)) - Math.min(...rs.map(r => r.x)), h: Math.max(...rs.map(r => r.y + r.h)) - Math.min(...rs.map(r => r.y)) };
    if (open || rs.length === 1) continue; n++;   /* (a pit is dug in the ground: no ring) */
    for (let x = O.x; x < O.x + O.w; x++) for (let y = O.y; y < O.y + O.h; y++) { if (x >= O.x + T && x < O.x + O.w - T && y >= O.y + T && y < O.y + O.h - T) continue;
      const at = f.rooms.filter(r => inB(r, x, y)); assert.equal(at.length, 1, `${tag} ${f.id} ${x},${y}: ${at.length} rooms`); assert.ok(at[0].ring || at[0].purpose === "gate" || at[0].inWall, `${tag} ${f.id} ${x},${y}: ${at[0].label}`); }
  }
  assert.ok(n > 300, `${n} floors`);
});
t("sg-3 (0.16.0) posts: every timber floor over six squares across in a tower or a keep stands on them, none two squares or nearer to a wall or another, each over a post, a wall or solid ground", () => {
  let n = 0; for (const { p, tag, bld } of STRONGS()) { const up = p.floors.filter(f => (f.elev ?? 0) >= 0).sort((a, b) => (a.elev ?? 0) - (b.elev ?? 0)), mine = f => f.pieces.filter(q => q.post && (bld == null || q.bld === bld)), mid = q => [q.x + q.w / 2, q.y + q.h / 2];
    for (const [i, f] of up.entries()) { const ps = mine(f); n += ps.length;
      for (const r of f.rooms.filter(r => (r.bld ?? null) === bld && !r.solid && !r.inWall && !OPEN_TOP.has(r.purpose) && Math.min(r.w, r.h) > 6 && r.cover !== "vaulted")) assert.ok(ps.some(q => inB(r, ...mid(q))), `${tag} ${f.id}: ${r.label} ${r.w}x${r.h} on no post`);
      for (const q of ps) { const [x, y] = mid(q), r = f.rooms.find(r => !r.solid && x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h); assert.ok(r, `${tag} ${f.id}: a post in no room`);
        assert.ok(ps.every(o => o === q || Math.hypot(mid(o)[0] - x, mid(o)[1] - y) >= 1.9), `${tag} ${f.id}: two posts together`);
        if (i) { const g = up[i - 1], on = mine(g).some(o => Math.hypot(mid(o)[0] - x, mid(o)[1] - y) < 0.1), wall = g.walls.some(w => (w.a[1] === w.b[1] ? Math.abs(w.a[1] - y) < 0.1 && x >= Math.min(w.a[0], w.b[0]) - 0.1 && x <= Math.max(w.a[0], w.b[0]) + 0.1 : Math.abs(w.a[0] - x) < 0.1 && y >= Math.min(w.a[1], w.b[1]) - 0.1 && y <= Math.max(w.a[1], w.b[1]) + 0.1)); assert.ok(on || wall, `${tag} ${f.id}: a post at ${x},${y} on nothing`); } } } }
  assert.ok(n > 40, `${n} posts`);
});
t("sg-4 (0.16.0) somebody can stand at a slit: no barrel, chest, rack or fire on the square inside one but in a few rooms in a hundred", () => {
  let n = 0, bad = []; for (const { p, tag, T, bld, box } of STRONGS()) for (const f of p.floors) for (const o of f.openings.filter(o => o.kind === "window" && o.slit && o.inner && (o.bld ?? null) === bld)) {
    const h = o.a[1] === o.b[1], x = Math.min(o.a[0], o.b[0]), y = Math.min(o.a[1], o.b[1]), rs = (h ? [[x, y - 1], [x, y]] : [[x - 1, y], [x, y]]).flatMap(([u, v]) => { const r = f.rooms.find(r => inB(r, u, v)); return r && !r.ring && !r.solid ? [[u, v]] : []; }); if (!rs.length) continue; n++;
    for (const [u, v] of rs) if (f.pieces.some(q => !q.on && !q.post && ["barrel", "chest", "rack", "brazier", "sack", "shelves", "crate"].includes(q.kind) && q.x < u + 0.9 && u + 0.1 < q.x + q.w && q.y < v + 0.9 && v + 0.1 < q.y + q.h)) bad.push(`${tag} ${f.id} ${u},${v}`); }
  assert.ok(n > 100, `${n} slits`); assert.ok(bad.length <= n * 0.03, `${bad.length} of ${n}: ${bad.slice(0, 5).join("; ")}`);
});
t("sg-2 (0.16.0) no strong part's room is smaller than before its walls grew (0.11.1's geometry), but a small fort's watch room, six wide so its roof spans it in one, the rest its captain's", () => {
  const was = JSON.parse(readFileSync(new URL("../review/geometry-0.11.1.json", import.meta.url), "utf8")); let n = 0;
  for (const b of idBriefs().filter(b => ["tower", "castle"].includes(b.kind) && b.condition === "kept")) { const o = was[JSON.stringify(b)], now = geometryOf(b); assert.ok(o?.rooms, JSON.stringify(b));
    for (const [k, v] of Object.entries(o.rooms)) if ((b.kind === "tower" || /\/keep\//.test(k)) && now.rooms[k] !== undefined) { n++; if (b.size === "small" && /keep-top-watch$/.test(k)) continue; assert.ok(now.rooms[k] >= v, `${JSON.stringify(b)} ${k}: ${now.rooms[k]}, was ${v}`); } }
  assert.ok(n > 200, `${n} rooms`);
});
t("sg-5 (0.16.0) the prison: cells under a castle's keep only in a large town or a city, else a strong room with one locked door on the guardroom, at a great castle over a pit a ladder reaches; hay four squares off every room of hot work", () => {
  for (const size of ["small", "medium", "large"]) for (const settlement of [undefined, "village", "largetown", "city"]) { const p = placeFromBrief({ kind: "castle", size, means: "comfortable", condition: "kept", seed: 1, ...(settlement ? { settlement } : {}) }), tag = `${size} ${settlement}`, big = ["largetown", "city"].includes(settlement), g = p.floors[0], c = p.floors.find(f => f.id === "cellar");
    const lock = g.rooms.filter(r => r.purpose === "cell"); assert.equal(lock.length, big ? 0 : 1, tag); assert.equal(!!c, big || size === "large", tag);
    if (big) assert.ok(c.rooms.filter(r => r.purpose === "cell").length >= 2, tag); else { assert.equal(g.openings.filter(o => o.kind === "door" && o.locked && /strong room|lock-up/.test(o.label ?? "")).length, 1, `${tag}: its door`); if (size === "large") { const t = g.pieces.find(q => q.over); assert.equal(t.over.floor, "cellar"); assert.ok(inB(lock[0], t.x, t.y), `${tag}: the trapdoor in the strong room`); } } }
  /* (the critic's own check says the same, and tells a castle whose prison is another settlement's) */
  for (const size of ["small", "medium", "large"]) for (const settlement of ["alone", "city"]) { const p = placeFromBrief({ kind: "castle", size, means: "grand", condition: "kept", seed: 2, settlement }), q = structuredClone(p); assert.deepEqual(prisonFits(p), [], `${size} ${settlement}`); q.brief.settlement = settlement === "city" ? "alone" : "city"; assert.equal(prisonFits(q).length, 1, `${size} ${settlement}: the other prison told`); }
  assert.deepEqual([...HOT_WORK].sort(), Object.entries(BROOMS).filter(([, r]) => r.hotWork).map(([k]) => k).sort(), "HOT_WORK is the rooms' own list");
});
t("sg-7 (bug check 0.16.0, round 76) a castle of every size builds in every settlement with nothing standing wrong; every light lies out of the stone; a post stops and slows nobody; a fallen tower's wall is broken in two places or more, none by the door, and no breach is read as a passage", () => {
  const settled = [["small", "city", [1, 4, 9]], ["small", "largetown", [2, 9]], ["medium", "city", [1]], ["large", "largetown", [1]], ["medium", "village", [14]]];
  for (const [size, settlement, seeds] of settled) for (const means of size === "large" ? ["grand"] : ["humble", "grand"]) for (const seed of seeds) {
    const tag = `${size} ${means} ${seed} ${settlement}`, p = placeFromBrief({ kind: "castle", size, means, condition: "kept", seed, settlement }); assert.deepEqual(problems(p), [], tag);
    for (const f of p.floors) { const stone = f.rooms.filter(r => r.solid);
      for (const l of f.lights ?? []) assert.ok(!stone.some(r => l.x > r.x && l.x < r.x + r.w && l.y > r.y && l.y < r.y + r.h), `${tag}: ${f.id}: the light of ${l.fixture} is in the stone`);
      for (const q of f.pieces.filter(q => q.post)) { const r = fightOf(q); assert.ok(!r.moves && !r.sight && r.role !== "slow" && r.cover === "lesser", `${tag}: ${q.id}`); } } }
  for (const size of ["small", "medium", "large"]) for (let seed = 1; seed <= 5; seed++) { const p = placeFromBrief({ kind: "tower", size, means: "comfortable", condition: "fallen", seed }), g = p.floors[0];
    assert.ok(g.rooms.filter(r => r.breach).length >= 2, `${size} ${seed}: a fallen tower's breaches`); assert.ok(!(wallsInAFight(g).chokes?.ways ?? []).some(c => /breach/.test(c.label)), `${size} ${seed}: no breach is a passage`); }
  /* (Fable review 77: no breach within two squares of the door, on its side) */
  for (const condition of ["crumbling", "fallen"]) for (const size of ["small", "medium", "large"]) for (let seed = 1; seed <= 4; seed++) { const p = placeFromBrief({ kind: "tower", size, means: "humble", condition, seed }), g = p.floors[0], d = g.openings.find(o => o.front);
    for (const b of g.rooms.filter(r => r.breach && Math.abs(r.y + r.h - d.a[1]) < 0.01)) assert.ok(Math.max(b.x - Math.max(d.a[0], d.b[0]), Math.min(d.a[0], d.b[0]) - b.x - b.w) >= 2, `${size} ${condition} ${seed}: a breach by the door`); }
});
t("cs-50 (castles part 4, slice G) the great castle of two wards: in the 72 great castles (every means and condition, seeds 1 to 8) the name says so, both mirrors; the cross wall curtain to curtain, two squares thick, solid on the ground and the first storey, beside the mid-wall towers, with one inner gate two squares wide on the main gate's line (two leaves on its outer face, an arch on its inner), at comfortable and grand through a gate tower of two storeys standing on the cross wall and three squares proud of it into the outer ward (slice H; humble the plain arch); every building of each ward against the curtain or the cross wall; the hall range wall to wall in the inner ward (keep, great hall, pantry, kitchen in one row); the muster ground in the outer ward between the gates, clear; the drill yard in the outer ward; exactly one well (in the inner ward), one privy (in the outer), one cart; a garrison of 16 or more at two a bunk; every room reached through the inner gate; the inner ward 34 to 42 wide and 22 to 30 deep, the outer 22 to 28 deep; R-castle-on-curtain, R-hall-order and R-castle-court pass", () => {
  const mirrors = new Set(), sizes = new Set();
  for (const { tag, p, size, brief } of BIGS().filter(c => c.size === "large")) {
    const g = p.floors[0], up = p.floors.find(f => f.id === "upper"), I = p.castle.inner, X = p.castle.cross, W = p.castle.wards, G = p.castle.gate;
    assert.ok(/a great castle of two wards/.test(p.name) && p.castle.family === "great", `${tag}: named`);
    const k = p.buildings.find(b => b.id === "keep").box; mirrors.add(k.x < I.x + I.w / 2 ? "w" : "e");
    /* the cross wall and the inner gate */
    assert.ok(X && X.x === I.x && X.w === I.w && X.h === CURTAIN_T && X.gate === G.x, `${tag}: the cross wall curtain to curtain on the gate's line`);
    assert.ok(W.inner.y === I.y && W.inner.h === X.y - I.y && W.outer.y === X.y + X.h && W.outer.y + W.outer.h === I.y + I.h, `${tag}: the wards either side of it`);
    const solidAt = (f, x, y) => f.rooms.some(r => r.solid && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
    /* (castles part 4, slice H: at comfortable and grand the inner gate is a gate tower standing on the cross wall and proud of its outer
       face, two storeys, the cross wall stopping at its flanks; humble keeps the arch) */
    const XT = X.tower, gt = p.buildings.find(b => b.id === "gatehouse-inner"), inT = (x, y) => !!XT && x >= XT.x && x < XT.x + XT.w && y >= XT.y && y < XT.y + XT.h;
    assert.equal(!!gt, brief.means !== "humble", `${tag}: the inner gate tower at ${brief.means}`); assert.equal(!!XT, !!gt, tag);
    if (gt) { assert.deepEqual(gt.box, XT, tag); assert.deepEqual(gt.floors, ["ground", "upper"], `${tag}: two storeys`);
      const G1 = WALLS.innergate; assert.ok(XT.y === X.y - G1 && XT.h === X.h + 3 + 2 * G1 && XT.x < X.gate && XT.x + XT.w > X.gate + 2 && XT.w >= 5 && XT.w <= 7 + 2 * WALLS.innergate, `${tag}: the gate tower on the cross wall, proud into the outer ward`);
      assert.ok(up.rooms.some(r => r.bld === gt.id && r.x <= X.gate && r.x + r.w >= X.gate + 2 && r.y <= X.y && r.y + r.h >= XT.y + XT.h - G1), `${tag}: the guard chamber over the passage`);
      const pass = g.rooms.filter(r => r.bld === gt.id && r.purpose === "gate"); assert.ok(pass.length && pass.every(r => r.x === X.gate && r.w === 2) && Math.min(...pass.map(r => r.y)) === XT.y && pass.reduce((n, r) => n + r.h, 0) === XT.h, `${tag}: the passage through its middle`);
      assert.equal(g.openings.some(o => o.kind === "portcullis" && o.bld === gt.id), brief.means === "grand", `${tag}: a portcullis at grand`);
      assert.equal(p.floors.flatMap(f => f.pieces).filter(q => q.bld === gt.id && q.spiral).length, 2, `${tag}: its spiral`); }
    for (let x = X.x; x < X.x + X.w; x++) for (let y = X.y; y < X.y + X.h; y++) { if (inT(x, y)) continue; assert.equal(solidAt(g, x + 0.5, y + 0.5), x < X.gate || x >= X.gate + 2, `${tag}: the cross wall at ${x},${y}`); assert.ok(solidAt(up, x + 0.5, y + 0.5), `${tag}: the cross wall upstairs`); }
    const yL = XT ? XT.y + XT.h : X.y + X.h, leaves = g.openings.filter(o => /(^|-)inner-gate$/.test(o.pair ?? "")); assert.equal(leaves.length, 2, `${tag}: two leaves`); assert.ok(leaves.every(o => o.a[1] === yL && o.b[1] === yL), `${tag}: the leaves on the outer face`);
    assert.ok(g.openings.some(o => o.kind === "gap" && o.a[1] === (XT?.y ?? X.y) && o.b[1] === o.a[1] && Math.min(o.a[0], o.b[0]) === X.gate && Math.abs(o.a[0] - o.b[0]) === 2), `${tag}: the inner arch`);
    for (const t of p.castle.towers.filter(t => /^tower-[we]$/.test(t.id))) assert.equal(t.y, X.y + X.h, `${tag}: ${t.id} beside the cross wall`);
    /* every building against a wall of its ward */
    const inR = (b, R) => b.x >= R.x - 1e-6 && b.y >= R.y - 1e-6 && b.x + b.w <= R.x + R.w + 1e-6 && b.y + b.h <= R.y + R.h + 1e-6;
    for (const b of p.buildings.filter(b => b.type !== "walltower" && b.type !== "gatehouse")) { const R = inR(b.box, W.inner) ? W.inner : inR(b.box, W.outer) ? W.outer : null;
      assert.ok(R, `${tag}: ${b.id} in neither ward`); const B = b.box;
      assert.ok([B.y === R.y, B.y + B.h === R.y + R.h, B.x === R.x, B.x + B.w === R.x + R.w].some(Boolean), `${tag}: ${b.id} on no wall`); }
    for (const id of ["keep", "hall", "chapel", "bakehouse", "granary"]) assert.ok(inR(p.buildings.find(b => b.id === id).box, W.inner), `${tag}: ${id} in the inner ward`);
    for (const id of ["barracks", "smithy", "stable", "store", "kennels"]) assert.ok(inR(p.buildings.find(b => b.id === id).box, W.outer), `${tag}: ${id} in the outer ward`);
    const h = p.buildings.find(b => b.id === "hall").box; assert.ok(h.y === I.y && k.y === I.y && Math.min(h.x, k.x) - I.x <= 3 && I.x + I.w - Math.max(h.x + h.w, k.x + k.w) <= 3, `${tag}: the hall range wall to wall`);
    /* the muster ground, the drill yard, the well, the privy, the cart */
    const M = p.castle.muster; assert.ok(M && inR(M, W.outer) && M.x <= G.x && M.x + M.w >= G.x + G.w, `${tag}: the muster ground between the gates`);
    assert.ok(!p.buildings.some(b => hitsB(b.box, M)) && !standing(g).some(x => hitsB(x, M)), `${tag}: the muster ground clear`);
    assert.ok(inR(p.castle.drill.lane, W.outer) && inR(p.castle.drill.ground, W.outer), `${tag}: the drill yard in the outer ward`);
    /* (castles part 4, slice J, L39-1: the drill yard's ground, the butts and the archers' stand, a square or more clear of the inner gate
       tower and, at humble, of the inner gate's reserved approach) */
    { const D = p.castle.drill.ground, near = XT ?? { x: X.gate - 1, y: X.y - 3, w: 4, h: X.h + 6 }, pad = { x: near.x - 1, y: near.y - 1, w: near.w + 2, h: near.h + 2 };
      assert.ok(!hitsB(D, pad), `${tag}: the drill yard's ground ${D.x}+${D.w} within a square of the inner gate ${near.x}+${near.w}`);
      for (const q of g.pieces.filter(q => q.kind === "butt" || q.kind === "pell")) assert.ok(!hitsB(q, pad) && !p.buildings.some(b => hitsB(b.box, q)), `${tag}: ${q.id} not on open ground`); }
    const wells = g.pieces.filter(q => q.kind === "well" && !q.bld), privies = g.pieces.filter(q => q.kind === "privy"), carts = g.pieces.filter(q => /^yard-ward-cart/.test(q.id ?? ""));
    assert.equal(wells.length, 1, tag); assert.ok(inR(wells[0], W.inner), `${tag}: the well in the inner ward`); assert.equal(privies.length, 1, tag); assert.ok(inR(privies[0], W.outer), `${tag}: the privy in the outer ward`); assert.equal(carts.length, 1, tag);
    const works = new Set(["barracks", "keep", ...p.buildings.filter(b => b.type === "walltower" || b.type === "gatehouse").map(b => b.id)]);
    const sleeps = p.floors.flatMap(f => f.pieces).filter(q => works.has(q.bld) && q.kind === "bunk").length * 2; assert.ok(sleeps >= 16, `${tag}: the garrison sleeps ${sleeps}`);
    /* the sizes */
    assert.ok(I.w >= 34 && I.w <= 48 && W.inner.h >= 22 && W.inner.h <= 34 && W.outer.h >= 22 && W.outer.h <= 28, `${tag}: ${I.w} by ${W.inner.h} and ${W.outer.h}`); sizes.add(`${I.w}x${W.inner.h}+${W.outer.h}`);
    assert.deepEqual(problems(p), [], `${tag}: every room reached`);
    for (const fn of [castleOnCurtain, hallOrder, castleCourt]) assert.deepEqual(fn(p), [], `${tag}: ${fn.name}`);
  }
  assert.deepEqual([...mirrors].sort(), ["e", "w"]);
  console.log(`  great castles: ${[...sizes].join(", ")}`);
});
t("cs-51 (castles part 4, slice H, ledger L37-1) R-inner-gate-tower: in the 72 great castles the inner gate's passage lies inside a building with a room on the first storey over it at comfortable and grand (48 castles), the rule asks nothing of a humble one (24, the plain arch) nor of a medium castle; a great castle whose gate tower lost its first storey fails it; the gate tower's guard room and guard chamber are reached, and its door opens off the passage", () => {
  let n = 0;
  for (const { tag, p, brief } of BIGS()) { const r = innerGateTower(p); assert.deepEqual(r, [], `${tag}: ${r[0]?.said}`); if (brief.size !== "large" || brief.means === "humble") continue; n++;
    const gt = p.buildings.find(b => b.id === "gatehouse-inner"), g = p.floors[0], guard = g.rooms.find(r => r.bld === gt.id && r.kit === "innergate"), pass = g.rooms.find(r => r.bld === gt.id && r.purpose === "gate");
    const d = g.openings.find(o => o.kind === "door" && o.bld === gt.id && !o.pair); assert.ok(guard && d && d.a[0] === d.b[0] && (d.a[0] === pass.x || d.a[0] === pass.x + pass.w), `${tag}: the guard room's door off the passage`); }
  assert.equal(n, 48);
  const p = BIGS().find(c => c.tag === "large comfortable kept 1").p, bad = { ...p, floors: p.floors.map(f => f.id === "upper" ? { ...f, rooms: f.rooms.filter(r => r.bld !== "gatehouse-inner") } : f) };
  assert.ok(innerGateTower(bad).length === 1 && /no room/.test(innerGateTower(bad)[0].said), "a gate tower with no first storey fails");
  const bare = { ...p, buildings: p.buildings.filter(b => b.id !== "gatehouse-inner") }; assert.ok(/under no building/.test(innerGateTower(bare)[0]?.said ?? ""), "a bare arch fails at comfortable");
});
t("fr-9 (the first painted keep castle) no building's painting is laid over another building's squares, no frame's photograph holds another building's stack, and a wall tower's own stone is always laid", () => {
  for (const [size, seed] of [["small", 1], ["medium", 1], ["medium", 3], ["medium", 5], ["large", 1]]) {
    const p = placeFromBrief({ kind: "castle", size, means: "comfortable", condition: "kept", seed }), f = p.floors.find(x => x.id === "ground") ?? p.floors[0], Rs = framesOf(p, f).filter(R => !R.roof || R.flat), Ls = Rs.map(R => layOf(p, f, R));
    for (const R of Rs) assert.deepEqual(framed(p, f, R).floor.pieces.filter(q => q.kind === "chimney" && q.bld != null && q.bld !== R.bld && !R.copies?.some(c => c.bld === q.bld)).map(q => q.id), [], `${size} ${seed}: ${R.bld}'s photograph holds a neighbour's stack`);
    for (const b of p.buildings) { const i = Rs.findIndex(R => R.bld === b.id || R.copies?.some(c => c.bld === b.id)); if (i < 0) continue;
      let over = 0; for (const r of f.rooms.filter(q => q.bld === b.id)) for (let y = r.y + 0.125; y < r.y + r.h; y += 0.25) for (let x = r.x + 0.125; x < r.x + r.w; x += 0.25)
        if (Ls.some((L, k) => k > i && Math.max(...L.map(l => layAlpha(l, x, y))) > 0.2)) over++;
      assert.ok(over / 16 <= 0.25, `${size} ${seed}: ${over / 16} squares of the ${b.id} under a later painting`); }
    for (const R of Rs.filter(Q => Q.set)) for (const Q of [R, ...R.copies]) { const t = p.castle.towers.find(q => q.id === Q.bld);
      for (const x of [t.x + 0.6, t.x + t.w - 0.6]) for (const y of [t.y + 0.6, t.y + t.h - 0.6]) assert.ok(Q.laid.some(r => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h), `${size} ${seed}: a corner of ${Q.bld} isn't laid`); }
  }
});
t("fr-6 (castles part 3, run 3, ledger L28-2) the join's lay, read by the one-owner rule from the join's own numbers: the sharp rectangle LAY_IN inside each blended side (outside on the map's edge), half on the sharp edge, solid SOLID_IN in, clear at the frame's edge and nothing past it; a castle building's line a blur inside the curtain's face; a cut leaves its piece clear; the first paid fort (humble, kept, layout 1): the trough the stable's and solid, the privy clear of every frame; a piece set across two frames goes to the ground, is left out of both frames' views and cut out of each lay that reaches it", () => {
  const P = { cols: 40, rows: 30 }, R = { x: 10, y: 5, w: 12, h: 10, m: 2 }, sh = laySharp(P, R);
  assert.deepEqual([sh.x0, sh.y0, sh.x1, sh.y1], [10 + LAY_IN, 5 + LAY_IN, 22 - LAY_IN, 15 - LAY_IN]);
  const E = laySharp(P, { x: 0, y: 0, w: 12, h: 30 }); assert.deepEqual([E.x0, E.y0, E.y1], [-LAY_IN, -LAY_IN, 30 + LAY_IN], "the map's edge laid past");
  const [L] = layOf(P, { outside: "yard" }, R), at = (x, y) => layAlpha(L, x, y);
  assert.ok(Math.abs(at(10 + LAY_IN, 10) - 0.5) < 0.01, "half on the sharp edge"); assert.ok(at(10 + SOLID_IN, 10) >= SOLID_A, "solid SOLID_IN in");
  assert.ok(at(10.001, 10) <= 0.01 && at(9.99, 10) === 0, "clear at the frame's edge, nothing past it");
  assert.ok(Math.abs(SOLID_IN - 1.8) < 1e-9 && Math.abs(FACE_SOLID - 1.2) < 1e-9 && Math.abs(FRAME_REACH - 1.8) < 1e-9);
  const piece = { x: 12.5, y: 7, w: 1.5, h: 0.8 }, Lc = { ...L, cut: [piece] };
  assert.ok(layOver([Lc], piece).hi <= CLEAR_A, "a cut piece is clear of the lay"); assert.ok(layAlpha(Lc, 14 + CUT_PAD + 3 * CUT_BLUR, 10) >= SOLID_A, "and the lay whole just past the cut");
  /* the first paid fort */
  const fort = placeFromBrief({ kind: "castle", size: "small", means: "humble", condition: "kept", seed: 1 }), g = fort.floors[0], Rs = framesOf(fort, g), own = yardOwners(fort, g);
  const I = fort.castle.inner, keep = fort.buildings.find(b => b.id === "keep"); const ks = laySharp(fort, Rs.find(Q => Q.bld === "keep"));
  if (keep.box.y > I.y + 0.01) assert.ok(Math.abs(ks.y0 - Math.max(Rs.find(Q => Q.bld === "keep").y + LAY_IN, I.y + LAY_SIGMA)) < 1e-9, "the keep's line a blur inside the curtain's face");
  const st = Rs.find(Q => Q.bld === "stable"), tr = g.pieces.find(q => q.id === "yard-stable-trough"), pv = g.pieces.find(q => q.id === "yard-privy");
  assert.deepEqual(own.find(q => q.id === "yard-stable-trough").by, ["stable"]); assert.ok(st.own.includes(tr.id) && layOver(layOf(fort, g, st), tr).lo >= SOLID_A, "the trough in the stable's solid zone");
  assert.ok(Rs.every(Q => layOver(layOf(fort, g, Q), pv).hi <= CLEAR_A) && !Rs.some(Q => pv.x < Q.x + Q.w && Q.x < pv.x + pv.w && pv.y < Q.y + Q.h && Q.y < pv.y + pv.h), "the privy clear of every frame");
  assert.ok(framed(fort, g, st).floor.pieces.some(q => q.id === tr.id) && !yardOnly(g, Rs).pieces.some(q => q.id === tr.id), "the trough drawn by the stable's frame only");
  /* a privy across the storehouse's and the stable's frames, as on the first paid fort (rows 5 to 14 and 14 to 27) */
  const across = JSON.parse(JSON.stringify(fort)), ga = across.floors[0], st0 = framesOf(fort, g).find(Q => Q.bld === "store"), q = ga.pieces.find(x => x.id === "yard-privy");
  Object.assign(q, { x: st0.x + 2.1, y: st0.y + st0.h - 0.9 });
  const Ra = framesOf(across, ga), o = yardOwners(across, ga).find(x => x.id === "yard-privy"), two = Ra.filter(Q => q.x < Q.x + Q.w && Q.x < q.x + q.w && q.y < Q.y + Q.h && Q.y < q.y + q.h);
  assert.ok(two.length >= 2, "the privy across two frames"); assert.deepEqual(o.by, ["ground"]); assert.ok(o.whole);
  let cut = 0;
  for (const Q of two) { assert.ok(!framed(across, ga, Q).floor.pieces.some(x => x.id === q.id), `left out of ${Q.bld}'s view`);
    if (layOver(layOf(across, ga, { ...Q, cut: [] }), q).hi > CLEAR_A) { assert.ok(Q.cut.some(c => c.x === q.x && c.y === q.y), `cut out of ${Q.bld}'s lay`); cut++; } }
  assert.ok(cut >= 1, "cut out of the lay that reached it");
  assert.ok(yardOnly(ga, Ra).pieces.some(x => x.id === q.id), "drawn by the ground");
  /* run 4 (review R4-1): the cut is a feather: the box and a tenth of a square round it the owner's (corners too), half the lay back on the
     cut's own rectangle (CUT_PAD out), the lay whole again by about half a square out; overlapping cuts combine as the canvas lays them */
  const base = (x, y) => layAlpha(L, x, y), cutAt = (x, y) => layAlpha(Lc, x, y) / base(x, y);
  assert.ok(Math.abs(CUT_PAD - 0.4) < 1e-9 && Math.abs(CUT_BLUR - 0.15) < 1e-9);
  for (const [x, y] of [[piece.x - 0.1, piece.y - 0.1], [piece.x + piece.w + 0.1, piece.y + piece.h + 0.1], [piece.x + piece.w + 0.1, piece.y + 0.4]]) assert.ok(cutAt(x, y) <= 1 - SOLID_A, `the owner's a tenth of a square round its box (${x}, ${y}: ${cutAt(x, y)})`);
  assert.ok(Math.abs(cutAt(piece.x + piece.w + CUT_PAD, piece.y + 0.4) - 0.5) < 0.01, "half back on the cut's rectangle");
  assert.ok(cutAt(piece.x + piece.w + 0.65, piece.y + 0.4) >= SOLID_A && cutAt(piece.x + piece.w + 0.3, piece.y + 0.4) < 0.5, "a ramp of about half a square, not a hard edge");
  const pair = [piece, { x: 14.3, y: 7, w: 1, h: 0.8 }], L2 = { ...L, cut: pair }, b2 = (r, x, y) => { const P2 = z => { const t2 = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2), v = 1 - (((((1.061405429 * t2 - 1.453152027) * t2) + 1.421413741) * t2 - 0.284496736) * t2 + 0.254829592) * t2 * Math.exp(-z * z / 2); return z >= 0 ? (1 + v) / 2 : (1 - v) / 2; };
    const sg = CUT_BLUR, x0 = r.x - CUT_PAD, y0 = r.y - CUT_PAD, x1 = r.x + r.w + CUT_PAD, y1 = r.y + r.h + CUT_PAD; return (P2((x - x0) / sg) - P2((x - x1) / sg)) * (P2((y - y0) / sg) - P2((y - y1) / sg)); };
  for (const x of [14.1, 14.2, 14.5]) assert.ok(Math.abs(layAlpha(L2, x, 7.4) - base(x, 7.4) * (1 - b2(pair[0], x, 7.4)) * (1 - b2(pair[1], x, 7.4))) < 1e-12, "overlapping cuts: the lay times the product of what each leaves (source-over, as the canvas lays them)");
  /* run 4 (review R4-2): a frame's cut round a ground piece eats into a piece the frame owns: that piece goes to the ground and is cut too
     (the stable's trough, a long ground piece set 0.1 beside it reaching past the stable's frame toward the keep's, where it can't grow) */
  const eat = JSON.parse(JSON.stringify(fort)), ge = eat.floors[0];
  ge.pieces.push({ ...tr, id: "yard-test-heap", x: tr.x + tr.w + 0.1, w: 3 });
  const Re = framesOf(eat, ge), se = Re.find(Q => Q.bld === "stable"), tre = ge.pieces.find(x => x.id === tr.id);
  assert.ok(layOver(layOf(eat, ge, { ...se, cut: [] }), tre).lo >= SOLID_A, "the trough in the stable's solid zone before any cut");
  assert.ok(!se.own.includes(tr.id) && se.cut.some(c => c.x === tre.x && c.y === tre.y), "then eaten by the heap's cut: the ground's, cut out of the stable's lay");
  for (const id of [tr.id, "yard-test-heap"]) { const o2 = yardOwners(eat, ge).find(x => x.id === id); assert.deepEqual(o2.by, ["ground"], id); assert.ok(o2.whole, id); }
  /* run 4 (review R4-3): on a level laid on another's painting nothing is the ground's: a piece no frame owns goes to the frame whose lay
     covers most of it, and nothing is cut round a piece nobody paints */
  const up = JSON.parse(JSON.stringify(fort)), gu = up.floors[0]; gu.outside = "below";
  const pu = gu.pieces.find(x => x.id === "yard-privy"); Object.assign(pu, { x: 8, y: 24.6 });
  const Ru = framesOf(up, gu), su = Ru.find(Q => Q.bld === "stable");
  assert.ok(layOver(layOf(up, gu, { ...su, cut: [] }), pu).lo < SOLID_A, "the privy only partly in the stable's lay");
  assert.ok(su.own.includes(pu.id) && framed(up, gu, su).floor.pieces.some(x => x.id === pu.id), "the privy the stable's, drawn in its frame");
  const nobody = gu.pieces.filter(x => !Ru.some(Q => Q.own.includes(x.id)));
  assert.ok(nobody.some(x => x.id === tr.id) && layOver(layOf(up, gu, { ...su, cut: [] }), tr).hi > CLEAR_A, "the trough no frame's, though the stable's lay reaches it");
  for (const Q of Ru) for (const x of nobody) assert.ok(!Q.cut.some(c => c.x === x.x && c.y === x.y), `${x.id} not cut out of ${Q.bld}'s lay with nobody to paint it`);
});
/* castles part 3, run 4 (review R4-4): the join really cuts */
await ta("fr-8 (castles part 3, run 4, review R4-4) joinFrame really draws the cut: on a canvas mock, one cut mask with the blur CUT_BLUR at the join's scale and each rectangle of R.cut CUT_PAD round its box, laid destination-out on the master's layer after its lay mask and on every tower copy's layer after its own, before each layer is laid on the ground", async () => {
  const was = { d: globalThis.document, i: globalThis.Image, f: globalThis.foundry, g: globalThis.game }, canvases = [];
  const mkCtx = cv => new Proxy({ ops: cv.ops }, { get: (t, q) => (q in t ? t[q] : q === "getImageData" ? (x, y, w, h) => ({ data: new Uint8ClampedArray(Math.max(1, w * h) * 4) }) : (...a) => { cv.ops.push({ op: q, a, filter: t.filter ?? "none", gco: t.globalCompositeOperation ?? "source-over" }); }),
    set: (t, q, v) => { t[q] = v; return true; } });
  globalThis.document = { createElement: () => { const cv = { width: 0, height: 0, ops: [], toBlob: cb => cb(new Blob(["x"], { type: "image/jpeg" })) }; cv.ctx = mkCtx(cv); cv.getContext = () => cv.ctx; canvases.push(cv); return cv; } };
  globalThis.Image = class { set src(u) { this.u = u; this.width = 400; this.height = 300; setTimeout(() => this.onload(), 0); } };
  globalThis.foundry = { applications: { apps: { FilePicker: { implementation: { createDirectory: async () => {}, upload: async (s, d, f) => ({ path: `${d}/${f.name}` }) } } } } };
  globalThis.game = { world: { id: "w" } };
  try {
    const model = { cols: 40, rows: 30 }, s = 10, cut = [{ x: 12.5, y: 7, w: 1.5, h: 0.8 }, { x: 18, y: 11.2, w: 1, h: 1.1 }];
    const laid = [{ x: 11, y: 6, w: 10, h: 8 }], R = { x: 10, y: 5, w: 12, h: 10, m: 2, cut, laid, copies: [{ bld: "t2", R: { x: 26, y: 5, w: 12, h: 10 }, m: [0, -1, 1, 0], laid: [{ x: 27, y: 6, w: 10, h: 8 }] }, { bld: "t3", R: { x: 26, y: 17, w: 12, h: 10 }, m: [-1, 0, 0, -1], laid: [{ x: 27, y: 18, w: 10, h: 8 }] }] };
    await joinFrame({ name: "t" }, model, { R, surround: "ground.jpg" }, "inner.jpg", 1);
    const fills = cv => cv.ops.filter(o => o.op === "fillRect");
    const cutCv = canvases.filter(cv => fills(cv).length && fills(cv).every(o => o.filter === `blur(${CUT_BLUR * s}px)`));
    assert.equal(cutCv.length, 1, "one cut mask"); const C = cutCv[0], near = (a, b) => Math.abs(a - b) < 1e-9;
    assert.equal(fills(C).length, cut.length, "a rectangle for each cut");
    fills(C).forEach((o, i) => { const r = cut[i], want = [(r.x - CUT_PAD) * s, (r.y - CUT_PAD) * s, (r.w + 2 * CUT_PAD) * s, (r.h + 2 * CUT_PAD) * s]; assert.ok(o.a.every((v, k) => near(v, want[k])), `cut ${i} at ${o.a} not ${want}`); });
    const out = canvases.filter(cv => cv.ops.some(o => o.op === "drawImage" && o.a[0] === C));
    assert.equal(out.length, 1 + R.copies.length, "the cut laid on the master's layer and on each copy's");
    const ground = canvases[0];
    for (const L of out) {
      const i = L.ops.findIndex(o => o.op === "drawImage" && o.a[0] === C), o = L.ops[i];
      assert.equal(o.gco, "destination-out", "cut out"); assert.deepEqual(o.a.slice(1), [0, 0]);
      assert.ok(L.ops.slice(0, i).some(q => q.op === "drawImage" && q.gco === "destination-in"), "after the layer's own lay mask");
      assert.ok(ground.ops.some(q => q.op === "drawImage" && q.a[0] === L), "the cut layer laid on the ground");
    }
  } finally { Object.assign(globalThis, { document: was.d, Image: was.i, foundry: was.f, game: was.g }); }
});
/* ---------- 0.9.1 (the draft painter): the third mode, a free painter on the owner's PC through the bridge (draft.md) ---------- */
/* 0.9.2: every ask's facts also carry the place's setting script (kind, means, condition: bd-8 holds them); these tests hold the trainer's words */
const draftFacts = (...a) => { const { kind, means, condition, ...rest } = draftFactsOf(...a); assert.ok(kind && means && condition, "the setting script"); return rest; };
await ta("dp-u1 draftFacts over the fixed sample places: a smithy, a farm, a crypt, a fort, an inn roof, a stairs sheet", async () => {
  const facts = id => { const { place, a } = benchAsks(id), f = place.floors.find(x => x.id === (a.floor ?? "ground")), R = a.fi != null ? framesOf(place, f)[a.fi] : null;
    return { place, f, x: draftFacts(place, f, { part: a.only ?? (R ? "frame" : null), flight: a.flight ?? null, frame: R }) }; };
  /* the smithy's floor is planks, stone and earth with none at 60%: mixed, so neither walls nor floor (they go together or not at all) */
  assert.deepEqual(facts("smithy-ground").x, { setting: "indoor" });
  assert.equal(draftFloor(benchAsks("smithy-ground").place.floors[0].rooms), null);
  assert.deepEqual(facts("farm-ground").x, { setting: "yard" }, "the ground round a site's buildings");
  assert.deepEqual(facts("crypt").x, { setting: "under", walls: "stone", floor: "stone-crypt" }, "0.20.0: with its stone coffins");
  assert.deepEqual(facts("fort-keep").x, { setting: "indoor", walls: "stone", floor: "stone" });
  assert.deepEqual(facts("fort-stable").x, { setting: "indoor", walls: "stone", floor: "dirt" }, "a castle's stable: stone walls, an earth floor");
  assert.deepEqual(facts("fort-guardroom").x, { setting: "indoor", walls: "stone", floor: "wood" });
  assert.deepEqual(facts("inn-roof").x, { setting: "roof-thatch" }, "0.19.0: a roof's covering by name");
  for (const [country, means, want] of [["dry", "humble", "roof-earth"], ["forest", "comfortable", "roof"]]) { const p = placeFromBrief({ kind: "inn", size: "medium", means, condition: "kept", seed: 1, country }), f = p.floors.find(f => f.id === "upper"), R = framesOf(p, f).find(R => R.roof), x = draftFacts(p, f, { part: "frame", frame: R }); assert.equal(x.setting, want, `${f.roofs[0].cover}`);
    const old = { ...f, roofs: f.roofs.map(({ cover, ...r }) => r) }; assert.equal(draftFacts({ ...p, floors: [old] }, old, { part: "frame", frame: R }).setting, "roof", "a place from before the coverings"); }
  assert.deepEqual(facts("house-stairs").x, { setting: "indoor", stairs: true, walls: "timber", floor: "wood" });
  assert.deepEqual(facts("house-upper").x, { setting: "indoor", walls: "timber", floor: "wood" });
  /* the roof sheet, a cellar, a floor of open roof tops, the farm's barn by itself (its words say timber) */
  const fort = benchAsks("fort-keep").place, farm = benchAsks("farm-ground").place;
  assert.deepEqual(draftFacts(fort, "ground", { part: "roofsheet" }), { setting: "roof" });
  assert.deepEqual(draftFacts(placeFromBrief({ ...fort.brief, settlement: "largetown" }), "cellar"), { setting: "under", walls: "stone", floor: "stone" });
  const keepTop = framesOf(fort, fort.floors.find(f => f.id === "fourth")).find(R => R.bld === "keep");
  assert.deepEqual(draftFacts(fort, "fourth", { part: "frame", frame: keepTop }), { setting: "roof" }, "the keep's open roof");
  const barn = framesOf(farm, farm.floors[0]).find(R => R.bld === "barn");
  assert.deepEqual(draftFacts(farm, farm.floors[0], { part: "frame", frame: barn }), { setting: "indoor", walls: "timber", floor: "dirt" }, "0.21.0: the trodden farmyard before it, so it is not said to stand in grass");
  assert.deepEqual(draftFacts(farm, { id: "x", outside: "yard", rooms: [] }), { setting: "yard" }, "no building floor in it");
  /* review 1 (M3): a flight whose lower floor is underground is under, stone, with stairs (a house's cellar stair) */
  const cel = placeFromBrief({ kind: "house", size: "large", means: "comfortable", condition: "kept", seed: 1, upper: 1, cellar: true }), cf = cel.stairs.find(s => s.lower === "cellar");
  assert.deepEqual(draftFacts(cel, "cellar", { flight: cf }), { setting: "under", stairs: true, walls: "stone", floor: "stone" });
  assert.deepEqual(draftFacts(cel, "cellar", { flight: cf.id }), { setting: "under", stairs: true, walls: "stone", floor: "stone" }, "by its id too");
  assert.deepEqual(draftFacts(cel, "ground", { flight: cel.stairs.find(s => s.lower === "ground") }), { setting: "indoor", stairs: true, walls: "timber", floor: "wood" }, "the stair up as before");
  /* review 1 (M4): every kind of castle picture. A castle's whole floor (one picture a floor) is its open ward; its open stone steps up the
     curtain are the yard's, with stairs; a wall tower's fighting room on the walk (zone "wall") is indoor, its open top a roof; a
     gatehouse's fighting platform alone a roof; the flat walk over the gate a roof */
  const one = placeFromBrief({ kind: "castle", size: "small", means: "comfortable", condition: "kept", seed: 2, onepicture: true });
  assert.equal(framesOf(one, one.floors[0]).length, 0); assert.deepEqual(draftFacts(one, one.floors[0]), { setting: "yard" }, "the ward in one picture");
  assert.deepEqual(draftFacts(fort, "ground", { part: "surround" }), { setting: "yard" });
  for (const F of fort.stairs.filter(s => s.bld == null && !s.spiral)) assert.deepEqual(draftFacts(fort, F.lower, { flight: F }), { setting: "yard", stairs: true }, F.id);
  const flatGate = fort.floors.flatMap(f => framesOf(fort, f)).find(R => R.flat); assert.ok(flatGate, "the walk over the gate is framed");
  assert.deepEqual(draftFacts(fort, "top", { part: "frame", frame: flatGate }), { setting: "roof" });
  const court = courtOf(), at = id => court.floors.find(f => f.id === id), fr = (id, t) => framesOf(court, at(id)).find(R => court.buildings.find(b => b.id === R.bld)?.type === t);
  assert.ok(fr("top", "walltower")?.wall && fr("top", "gatehouse")?.wall, "the wall tower and gatehouse frames on the walk");
  assert.deepEqual(draftFacts(court, "top", { part: "frame", frame: fr("top", "walltower") }), { setting: "indoor", walls: "stone", floor: "stone" }, "the tower's fighting room on the walk");
  assert.deepEqual(draftFacts(court, "upper", { part: "frame", frame: fr("upper", "walltower") }), { setting: "indoor", walls: "stone", floor: "stone" });
  assert.deepEqual(draftFacts(court, "fourth", { part: "frame", frame: fr("fourth", "walltower") }), { setting: "roof" }, "the tower's open top");
  const gTop = fr("top", "gatehouse"), gRooms = at("top").rooms.filter(r => r.bld === gTop.bld);
  assert.deepEqual(draftFacts(court, "top", { part: "frame", frame: gTop }), gRooms.every(r => r.purpose === "gateplatform") ? { setting: "roof" } : { setting: "indoor", walls: "stone", floor: "stone" }, "the gatehouse on the walk");
  assert.deepEqual(draftFacts(court, "ground", { part: "frame", frame: fr("ground", "gatehouse") }), { setting: "indoor", walls: "stone", floor: "stone" });
  for (const F of court.stairs.filter(s => s.bld != null && s.lower === "top")) assert.equal("walls" in draftFacts(court, "top", { flight: F }), true, `${F.id}: the tower's walk room read`);
  /* every answer is only the fields the bridge passes, each a short word, walls and floor together or neither */
  const allowed = (x, id) => { assert.ok(Object.keys(x).every(k => ["setting", "walls", "floor", "stairs"].includes(k)), id); assert.ok(/^(indoor|yard(-(dry|rough|litter|wet|stony|rock))?|under|roof(-(thatch|reed|tile|sod|slabs|slate|board|earth))?)$/.test(x.setting), id);
    assert.equal("walls" in x, "floor" in x, `${id}: walls and floor together`); if (x.walls) assert.ok(["stone", "timber"].includes(x.walls) && /^(stone|wood|dirt)(-water|-grass|-dry|-litter|-rock)?$|^stone-crypt$/.test(x.floor), id); if ("stairs" in x) assert.ok(x.stairs === true && !/-(grass|dry|litter|rock|crypt|water)$/.test(x.floor ?? ""), id); };
  for (const P of [fort, court, one, cel, farm]) { for (const f of P.floors) { allowed(draftFacts(P, f), `${P.kind} ${f.id}`); allowed(draftFacts(P, f, { part: "surround" }), `${P.kind} ${f.id} surround`);
    for (const R of framesOf(P, f)) allowed(draftFacts(P, f, { part: "frame", frame: R }), `${P.kind} ${f.id} ${R.bld}`); }
    for (const F of P.stairs ?? []) allowed(draftFacts(P, F.lower, { flight: F }), `${P.kind} ${F.id}`); }
  for (const id of CASE_IDS) { const { x } = facts(id);
    assert.ok(Object.keys(x).every(k => ["setting", "walls", "floor", "stairs"].includes(k)), id); assert.ok(/^(indoor|yard(-(dry|rough|litter|wet|stony|rock))?|under|roof(-(thatch|reed|tile|sod|slabs|slate|board|earth))?)$/.test(x.setting), id);
    assert.equal("walls" in x, "floor" in x, `${id}: walls and floor together`); if (x.walls) assert.ok(["stone", "timber"].includes(x.walls) && /^(stone|wood|dirt)(-water|-grass|-dry|-litter|-rock)?$|^stone-crypt$/.test(x.floor), id); }
  /* 0.19.0: the yard by its ground, and a mill's running water beside the floor */
  const dry = placeFromBrief({ kind: "farm", size: "medium", means: "comfortable", condition: "kept", seed: 1, country: "dry" });
  assert.deepEqual(draftFacts(dry, "ground", { part: "surround" }), { setting: "yard-dry" });
  assert.deepEqual(draftFacts({ ...dry, yard: { ...dry.yard, ground: "litter", season: "snow" } }, "ground", { part: "surround" }), { setting: "yard-litter" }, "the ground, never the season");
  /* 0.21.0: and dry earth, fallen leaves or bare rock round a building's ground floor, in the helper's nine words; no others, never on a flight's sheet or an upper floor */
  { const h = placeFromBrief({ kind: "house", size: "medium", means: "comfortable", condition: "kept", seed: 1 }), on = (ground, floor = "ground", o = {}) => draftFacts({ ...h, yard: { ...h.yard, ground, patches: [] } }, floor, o).floor, plain = on("wet");
    assert.match(plain, /^(dirt|wood|stone)$/); for (const g of ["grass", "dry", "litter", "rock"]) assert.equal(on(g), `${plain}-${g}`); for (const g of ["rough", "stony", "wet"]) assert.equal(on(g), plain, "no tested words for it");
    assert.doesNotMatch(on("dry", "upper") ?? "", /-/); if (h.stairs.length) assert.doesNotMatch(on("dry", "ground", { flight: h.stairs[0].id }) ?? "", /-/); }
  for (const condition of ["kept", "abandoned"]) { const m = placeFromBrief({ kind: "mill", power: "water", size: "medium", means: "comfortable", condition, seed: 1 }), g = m.floors[0], fs = framesOf(m, g);
    const race = g.pieces.filter(p => p.kind === "race" || p.kind === "spillway"), by = R => race.some(p => p.x < R.x + R.w && p.x + p.w > R.x && p.y < R.y + R.h && p.y + p.h > R.y);
    assert.ok(fs.some(by) && fs.some(R => !by(R)), "one building by the race, one away from it");
    for (const R of fs) { const x = draftFacts(m, g, { part: "frame", frame: R }); if (x.floor) assert.equal(/-water$/.test(x.floor), condition === "kept" && by(R), `${condition} ${R.bld}: ${x.floor}`); } }
  assert.deepEqual([DRAFT_FLOORS.planks, DRAFT_FLOORS.boards, DRAFT_FLOORS.flagstones, DRAFT_FLOORS.cobbles, DRAFT_FLOORS.tiles, DRAFT_FLOORS.earth, DRAFT_FLOORS.straw, DRAFT_FLOORS.walltop], ["wood", "wood", "stone", "stone", "stone", "dirt", "dirt", undefined]);
});
t("dp-u9 staleAfter: a draft waits 45 minutes at least, and its draftWaitS and 12 minutes more; withheld (no draft bridge yet) 15; paid, batch and masked as before", () => {
  assert.equal(staleAfter({ draftMode: true }), BATCH_STALE_MS, "the bridge's own wait (420 s), the painting and a queue: 45 minutes");
  assert.equal(staleAfter({ draftMode: true, draftWaitS: 900 }), BATCH_STALE_MS);
  assert.equal(staleAfter({ draftMode: true, draftWaitS: 3600 }), (3600 + 720) * 1e3, "a long wait, the painting and five minutes more");
  assert.equal(staleAfter({ draftMode: true, draftWaitS: 3600 }, { known: false }), STALE_MS, "no draft-painting bridge has spoken: it fails soon, saying so");
  assert.equal(staleAfter({}), STALE_MS); assert.equal(staleAfter({}, { known: false }), STALE_MS); assert.equal(staleAfter({ batch: true }), BATCH_STALE_MS); assert.equal(staleAfter({ batch: true, mask: "m.png" }), STALE_MS);
  assert.equal(staleAfter({ draftMode: true, practice: true }), STALE_MS, "practice wins");
});
await ta("dp-u2 the store keys: paid and practice keys as before, a draft's another, by round; its sidecar's name; only a draft painted by its key's round is stored", async () => {
  const base = { bytes: new Uint8Array([1, 2, 3, 4]), prompt: "paint it", look: "count it", aspect: "4:3", size: "1K", attempt: 1, sample: 1, practice: false };
  assert.equal(await keyOf(base), "5c78ffdd9731c220a78522d52b7d26d9ed9365701c786174500b1f0344e8961e", "the paid key pinned before");
  assert.equal(await keyOf({ ...base, attempt: 2, sample: 3, practice: true, size: "2K" }), "0d281c3841135463dd5284c0cf8fcaecebb9d925dab5ae3e5ea582cf8f295d28", "the practice key pinned before");
  assert.equal(await keyOf({ ...base, draft: null }), await keyOf(base));
  const d7 = await keyOf({ ...base, draft: "7" }), d8 = await keyOf({ ...base, draft: "8" }), d0 = await keyOf({ ...base, draft: "" });
  assert.equal(new Set([await keyOf(base), await keyOf({ ...base, practice: true }), d7, d8, d0]).size, 5, "paid, practice and each round its own key");
  assert.equal(await keyOf({ ...base, practice: true, draft: "7" }), await keyOf({ ...base, practice: true }), "practice wins");
  assert.equal(storeName("k", false), "store-k.json"); assert.equal(storeName("k", true), "store-practice-k.json"); assert.equal(storeName("k", "draft"), "store-draft-k.json");
  assert.deepEqual([storeKind({}), storeKind({ practice: true }), storeKind({ draftMode: true }), storeKind({ draftMode: true, practice: true })], [false, true, "draft", true]);
  assert.equal(draftKey({ draftMode: true, draftRound: 7 }), "7"); assert.equal(draftKey({ draftMode: true }), ""); assert.equal(draftKey({}), null); assert.equal(draftKey({ draftMode: true, practice: true }), null);
  let got = null; const k = "a".repeat(64), dir = "worlds/w/angel-map-generator/";
  await storePut(entryOf({ key: k, draftMode: true, draft: { round: 7 }, path: `${dir}a.png`, src: `${dir}p.jpg`, model: "local-klein" }, 5), async (blob, name) => { got = { name, body: JSON.parse(await blob.text()) }; return name; });
  assert.equal(got.name, `store-draft-${k}.json`); assert.equal(got.body.draft, true); assert.equal(got.body.round, 7); assert.equal(got.body.practice, false);
  assert.equal("draft" in entryOf({ key: k, path: "p" }), false, "a paid entry as before");
  assert.ok(draftStorable({}) && draftStorable({ practice: true }), "any other ask as before");
  assert.ok(draftStorable({ draftMode: true, draftRound: 7, draft: { round: 7 } }) && draftStorable({ draftMode: true, draftRound: "r7", draft: { round: "r7" } }));
  assert.ok(!draftStorable({ draftMode: true, draftRound: 7, draft: { round: 8 } }), "painted by another round than its key's");
  assert.ok(!draftStorable({ draftMode: true, draftRound: null, draft: { round: 7 } }) && !draftStorable({ draftMode: true, draftRound: 7, draft: { round: { again: true } } }));
  assert.ok(!draftStorable({ draftMode: true, draftRound: 7, draft: { round: 7 }, standIn: { why: "x", state: "away" } }), "a stand-in is never stored");
  /* the mode rides the chain only when set; practice wins; the tally and the world's paid counts */
  assert.deepEqual(modeOf({ draftMode: true }), { fresh: false, sample: 1, practice: false, batch: false, bench: null, draft: true });
  assert.deepEqual(modeOf({ draftMode: true, practice: true }), modeOf({ practice: true })); assert.deepEqual(modeFields({ draft: true }), { draftMode: true }); assert.deepEqual(modeFields({ draft: true, practice: true }), { practice: true });
  assert.equal(retryArgs({ floor: "ground", draftMode: true, seq: 1 }).opts.draft, true); assert.equal(retryArgs({ stairs: "s", draftMode: true }).opts.draft, true); assert.equal(retryArgs({ floor: "ground" }).opts.draft, undefined);
  let tl = tallyAdd(null, { draftMode: true, draft: { round: 7 } }); tl = tallyAdd(tl, { draftMode: true, standIn: { state: "busy" } }); tl = tallyAdd(tl, { draftMode: true, reused: { cost: 0 } });
  assert.deepEqual(tl, { paid: 0, reused: 1, practice: 0, looks: 0, dollars: 0, draft: 1, draftRound: 7, standIn: 1, standInState: "busy" });
  assert.equal(tallyWords(tl), "paid 0, reused 1, 1 draft painting (free, round 7), 1 stand-in (the unpainted photograph: the PC's draft painter was busy), about $0.00");
  assert.deepEqual(statsAdd(null, { draftMode: true, look: "count", round: 1 }), STATS0, "a draft is in no rate");
  assert.equal(stageOf({ state: "waiting", draftMode: true, at: 0 }, { server: 0, local: 0 }).text.startsWith("The PC's draft painter is painting the map"), true);
  assert.match(doneWords({ draft: { round: 7 }, runs: 2 }), /^A draft painting \(free, round 7\); never repainted/);
});
await ta("dp-u3 sendAsk shapes a draft ask: the PC painter's model, the facts, the round seen, no look, no batch, no mask; never a repaint; practice wins; a paid chain is never a draft", async () => {
  const sm = benchAsks("smithy-ground").place, pad = padTo(sm), st = { model: sm, floors: { ground: { photo: "p.jpg", pad } } };
  let ask = null, writes = 0; const scene = { id: "S", getFlag: (_, k) => (k === "place" ? st : null), update: async u => { writes++; ask = u["flags.angel-map-generator.paint"]; } };
  const was = globalThis.game, wf = globalThis.fetch, wfo = globalThis.foundry, ww = console.warn;
  let mode = "draft";
  globalThis.game = { settings: { get: (m, k) => ({ paintMode: mode, draftSeen: { state: "ready", round: 7, at: "2026-12-20T10:00:00Z" }, draftWaitS: 900 })[k] ?? null }, time: { serverTime: 1 }, world: { lastPlayed: "L", id: "w" }, user: { id: "u" } };
  globalThis.fetch = async () => { throw new Error("offline"); }; globalThis.foundry = { data: { operators: { ForcedReplacement: { create: v => v } } } }; console.warn = () => {};
  try {
    await requestPaint(scene, "ground", { batch: true, way: "contain", model: "gemini-nano-banana-3" });
    assert.equal(ask.draftMode, true); assert.equal(ask.paintModel, DRAFT_MODEL); assert.equal(DRAFT_MODEL, "local-klein");
    assert.deepEqual(ask.draft, draftFactsOf(sm, sm.floors[0])); assert.equal(ask.draftRound, 7); assert.equal(ask.draftWaitS, 900);
    for (const k of ["look", "lookSrc", "batch", "mask", "contain", "maskModel", "practice"]) assert.equal(ask[k], undefined, k);
    assert.equal(ask.way, undefined, "a draft is asked plain"); assert.equal(ask.wouldLook, true, "a paid ask would have looked");
    assert.equal(staleAfter(ask), BATCH_STALE_MS, "a draft waits 45 minutes at least (review 1 M2: the bridge may queue it, and always answers it)");
    await assert.rejects(requestPaint(scene, "ground", { round: 2, fix: { src: "first.jpg", spots: [], missing: [] } }), /A draft is a first painting only/);
    await assert.rejects(sendAsk(scene, { floor: "ground", seq: 9, src: "s.jpg", prompt: "p", attempt: 2, stairs: "s" }, { draft: true }), /first painting only/, "never a second try");
    /* practice wins; a chain that says practice: false and nothing of draft is paid, whatever the setting */
    const wu = globalThis.ui; globalThis.ui = { notifications: { warn: () => {}, info: () => {} } };
    try { await requestPaint(scene, "ground", { practice: true, draft: true }); await new Promise(r => setTimeout(r, 50)); } finally { globalThis.ui = wu; }   /* (practice answers itself on the next turn: let it, on the fakes) */
    assert.equal(ask.practice, true); assert.equal(ask.draftMode, undefined); assert.equal(ask.draft, undefined); assert.ok(ask.look);
    await requestPaint(scene, "ground", { practice: false }); assert.equal(ask.draftMode, undefined); assert.ok(ask.look, "a paid chain's ask"); assert.equal(ask.paintModel, undefined);
    mode = "paid"; await requestPaint(scene, "ground", {}); assert.equal(ask.draftMode, undefined); assert.ok(ask.look);
    await requestPaint(scene, "ground", { draft: true, practice: false }); assert.equal(ask.draftMode, true, "a chain carrying draft");
    /* a stairs sheet's facts, a frame's, the roof sheet's */
    const h = benchAsks("house-stairs").place, hst = { model: h, floors: Object.fromEntries(h.floors.map(f => [f.id, { photo: "p.jpg", pad: padTo(h) }])) };
    assert.deepEqual(askFacts({ getFlag: (_, k) => (k === "place" ? hst : null) }, { floor: "ground", stairs: "stair-upper" }), { setting: "indoor", stairs: true, walls: "timber", floor: "wood", kind: "humble village house", means: "humble", condition: "kept" });
    assert.deepEqual(askFacts({ getFlag: (_, k) => (k === "place" ? hst : null) }, { floor: "upper", part: "roofsheet" }), { setting: "roof", kind: "humble village house", means: "humble", condition: "kept" });
  } finally { globalThis.game = was; globalThis.fetch = wf; globalThis.foundry = wfo; console.warn = ww; }
});
t("dp-u4 pending hands the bridge a draft ask's facts, its model and its wait; never a look, a batch or a mask; paid and practice asks as before", () => {
  const ask = (seq, x = {}) => ({ state: "waiting", seq, at: 1000 + seq, launch: "L", src: `s${seq}`, prompt: "p", ...x });
  const scene = (id, p) => ({ id, getFlag: (_, f) => (f === "paint" ? p : null) });
  const was = globalThis.game;
  let seen = { state: "away" };
  globalThis.game = { world: { id: "w", lastPlayed: "L" }, time: { serverTime: 5000 }, settings: { get: (m, k) => (k === "draftSeen" ? seen : ({})) },
    scenes: { contents: [scene("a", ask(1, { draftMode: true, paintModel: DRAFT_MODEL, draft: { setting: "indoor", walls: "stone", floor: "wood" }, draftRound: 7, draftWaitS: 900, look: "stray", batch: true, mask: "m.png" })), scene("b", ask(2, { draftMode: true, draft: { setting: "yard" } })), scene("c", ask(3, { look: "count", lookSrc: "s3" })), scene("d", ask(4, { practice: true, draftMode: true }))] } };
  try {
    const a = pending(["x|0"], { kinds: ["paint", "look"] });
    assert.equal(a.sceneId, "a"); assert.deepEqual(a.draft, { setting: "indoor", walls: "stone", floor: "wood" }); assert.equal(a.model, "local-klein"); assert.equal(a.draftWaitS, 900);
    for (const k of ["look", "lookSrc", "batch", "mask"]) assert.equal(k in a, false, k);
    const b = pending(["a|1"]); assert.equal(b.sceneId, "b"); assert.equal(b.model, "local-klein"); assert.equal("draftWaitS" in b, false, "the bridge's own wait");
    const c = pending(["a|1", "b|2"]); assert.equal(c.sceneId, "c"); assert.equal("draft" in c, false); assert.equal(c.look, "count"); assert.equal("model" in c, false, "a paid ask as before");
    assert.equal(pending(["a|1", "b|2", "c|3"]), null, "a practice ask is never the bridge's, draft or not");
    /* no bridge that paints drafts has ever said how the PC's painter stands: an older bridge would paint a draft on the paid painter, so none is handed out */
    seen = {}; assert.equal(pending().sceneId, "c", "drafts withheld, a paid ask as before"); assert.equal(pending(["c|3"]), null);
  } finally { globalThis.game = was; }
});
await ta("dp-u5 seen() keeps the PC painter's state only when its state or round changed; its words", async () => {
  const was = globalThis.game; let kept = {}, sets = 0;
  globalThis.game = { user: { isGM: true }, settings: { get: (m, k) => (k === "draftSeen" ? kept : null), set: async (m, k, v) => { sets++; kept = v; } } };
  try {
    assert.equal(draftWords(draftSeenNow()), "not seen yet");
    assert.equal((await draftSeenSet({ state: "ready", round: 7, at: "2026-12-20T10:00:00Z" })).written, true); assert.deepEqual(kept, { state: "ready", round: 7, at: "2026-12-20T10:00:00Z" });
    assert.equal((await draftSeenSet({ state: "ready", round: 7, at: "2026-12-20T10:01:00Z" })).written, false, "the same state a minute later"); assert.equal(sets, 1); assert.equal(kept.at, "2026-12-20T10:00:00Z");
    assert.equal((await draftSeenSet({ state: "ready", round: 8, at: "2026-12-20T10:02:00Z" })).written, true, "a new round"); assert.equal((await draftSeenSet({ state: "busy", round: 8, at: "2026-12-20T10:03:00Z" })).written, true, "a new state"); assert.equal(sets, 3);
    assert.equal(draftWords(kept), "busy"); assert.equal(draftWords({ state: "ready", round: 7 }), "ready (round 7)"); assert.equal(draftWords({ state: "paused" }), "paused"); assert.equal(draftWords({ state: "away", round: 3 }), "away");
    await assert.rejects(draftSeenSet({ state: "asleep" }), /one of ready, busy, paused, away/); await assert.rejects(draftSeenSet(null), /one of/);
    assert.deepEqual(draftSeenOf({ state: "ready", round: { x: 1 }, at: "nonsense", extra: 1 }), { state: "ready", round: null, at: null });
    assert.ok(!draftChanged({ state: "ready", round: 7 }, { state: "ready", round: "7" }), "a round said as a number or a string is the same round");
    globalThis.game.user.isGM = false; await assert.rejects(draftSeenSet({ state: "away", round: 8 }), /Only a GM page/); assert.equal((await draftSeenSet({ state: "busy", round: 8 })).written, false, "nothing to write needs no GM");
  } finally { globalThis.game = was; }
});
/* a whole build walked in Node, as pa-7 walks a castle, with the bridge's draft painter faked on the same page: it reads pending() and
   answers each ask through answer() by `policy`. The fake canvas reads every picture light with a dark block in its top-left corner, so the
   pixel check finds doubtful squares and a checked painting earns a repaint (the practice control below proves it does) */
async function draftWalk(brief, { mode = "draft", policy = () => null, seen = { state: "ready", round: 7 } } = {}) {
  const keep = { game: globalThis.game, ui: globalThis.ui, foundry: globalThis.foundry, fetch: globalThis.fetch, Image: globalThis.Image, document: globalThis.document, warn: console.warn, info: console.info, error: console.error };
  const W = "worlds/w/angel-map-generator", files = new Map(), asks = [], notes = [], handed = [], answered = [];
  class Del {} class Rep { constructor(v) { this.v = v; } }
  const plainObj = v => v && typeof v === "object" && !Array.isArray(v);
  const merge = (a, b) => { for (const [k, v] of Object.entries(b)) { if (plainObj(v) && plainObj(a[k])) merge(a[k], v); else a[k] = v === undefined ? v : JSON.parse(JSON.stringify(v)); } };
  const setPath = (o, path, v) => { const ks = path.split("."); let c = o; for (const k of ks.slice(0, -1)) c = plainObj(c[k]) ? c[k] : (c[k] = {});
    const last = ks.at(-1); if (v instanceof Del) delete c[last]; else if (v instanceof Rep) c[last] = JSON.parse(JSON.stringify(v.v)); else if (plainObj(v) && plainObj(c[last])) merge(c[last], v); else c[last] = v === undefined ? v : JSON.parse(JSON.stringify(v)); };
  const any = new Proxy(function () {}, { get: () => any, apply: () => any });
  const canvas = () => { const c = { width: 1, height: 1, toBlob: cb => cb(new Blob([new Uint8Array(8)], { type: "image/jpeg" })), toDataURL: () => "data:," }, o = {};
    const g = new Proxy(o, { get: (t, k) => k === "getImageData" ? (x, y, w, h) => { const ww = Math.max(1, Math.round(w)), hh = Math.max(1, Math.round(h)), d = new Uint8ClampedArray(ww * hh * 4);
      for (let j = 0; j < hh; j++) for (let i = 0; i < ww; i++) { const q = (j * ww + i) * 4, v = i < ww * 0.3 && j < hh * 0.3 ? 20 : 200; d[q] = d[q + 1] = d[q + 2] = v; d[q + 3] = 255; }
      return { width: ww, height: hh, data: d }; } : k === "canvas" ? c : k in t ? t[k] : any, set: (t, k, v) => { t[k] = v; return true; } });
    c.getContext = () => g; return c; };
  let scene = null, stats = null, last = Date.now(), n = 0;
  try {
    globalThis.document = { createElement: () => canvas() };
    globalThis.Image = class { constructor() { this.width = this.naturalWidth = 320; this.height = this.naturalHeight = 256; } set src(v) { this._src = v; setTimeout(() => this.onload?.(), 0); } get src() { return this._src; } decode() { return Promise.resolve(); } };
    globalThis.fetch = async (url, o = {}) => { const b = files.get(String(url).split("?")[0]); return b ? { ok: true, status: 200, arrayBuffer: async () => b.slice().buffer, json: async () => JSON.parse(new TextDecoder().decode(b)) } : { ok: false, status: 404 }; };
    globalThis.foundry = { data: { operators: { ForcedReplacement: { create: v => new Rep(v) }, ForcedDeletion: { create: () => new Del() } } }, utils: { escapeHTML: x => x },
      applications: { apps: { FilePicker: { implementation: { createDirectory: async () => {}, upload: async (src, dir, file) => { const path = `${dir}/${file.name}`; files.set(path, new Uint8Array(await file.arrayBuffer())); return { path }; } } } } } };
    globalThis.game = { user: { id: "gm", isGM: true }, users: { activeGM: { isSelf: true } }, scenes: { get: id => (id === "S" ? scene : undefined), get contents() { return [scene]; } }, world: { id: "w", lastPlayed: "L" }, time: { get serverTime() { return Date.now(); } },
      settings: { get: (m, k) => ({ paintMode: mode, paintFix: "contain", paintStats: stats, draftSeen: seen, draftWaitS: 0, paintGrant: {} })[k] ?? null, set: async (m, k, v) => { if (k === "paintStats") stats = v; } } };
    globalThis.ui = { notifications: { info: m => notes.push(m), warn: m => notes.push(`WARN ${m}`), error: m => notes.push(`ERROR ${m}`) } };
    console.warn = console.info = () => {}; console.error = (...a) => notes.push(`CONSOLE ${a.map(String).join(" ")}`);
    const p = placeFromBrief(brief), up = floorsUp(p), rev = Date.now().toString(36);
    const put = (path, data) => { files.set(path, new TextEncoder().encode(typeof data === "string" ? data : JSON.stringify(data))); return path; };
    const levels = new Map(up.map(f => [`L-${f.id}`, { id: `L-${f.id}`, background: { src: "" }, toObject() { return { background: { ...this.background } }; }, async update(u) { Object.assign(this.background, u.background ?? {}); } }]));
    const floors = {};
    for (const f of up) {
      floors[f.id] = { photo: put(`${W}/S-${f.id}-model.jpg`, { f: f.id, place: p.name }), mapPhoto: `${W}/S-${f.id}-model.jpg`, painted: null, pad: padTo(p), level: `L-${f.id}` };
      if (forPainter(f) !== f) floors[f.id].paintPhoto = put(`${W}/S-${f.id}-nostairs.jpg`, { f: f.id, bare: true });
      const Rs = framesOf(p, f); if (!Rs.length) continue;
      const list = Rs.map((R, i) => { const v = framed(p, forPainter(f), R); return { R, photo: put(`${W}/S-${f.id}-frame-${i}.jpg`, v), pad: padTo(v.place) }; });
      floors[f.id].frame = { ...list[0], list, around: put(`${W}/S-${f.id}-around.jpg`, yardOnly(f, Rs)), aroundPad: padTo(p) };
    }
    /* the bridge's draft painter on this page: the oldest ask it may take, answered by the policy (null: never answered) */
    const bridge = () => { const q = pending(handed.map(h => `${h.sceneId}|${h.seq}`), { kinds: ["paint", "look"] }); if (!q) return; handed.push(q);
      const r = policy(q, n++); if (!r) return; const res = r.path === true ? { ...r, path: put(`${W}/S-painted-${q.seq}-${n}.jpg`, { painted: q.seq }) } : r;
      answered.push(res); paintAnswer(q.sceneId, q.seq, res).catch(e => notes.push(`CONSOLE answer ${e.message}`)); };
    scene = { id: "S", name: "the walked place", flags: { "angel-map-generator": { place: { schema: p.schema, model: p, rev, floors } } }, levels: { get: id => levels.get(id), contents: [...levels.values()] },
      walls: [], dimensions: { sceneWidth: p.cols * 100, sceneHeight: p.rows * 100, sceneX: 0, sceneY: 0 },
      async updateEmbeddedDocuments(type, ups) { if (type === "Level") for (const u of ups) await levels.get(u._id)?.update(u); return ups; },
      getFlag(scope, k) { return this.flags[scope]?.[k]; },
      async update(u) { const changed = {}; last = Date.now();
        for (const [k, v] of Object.entries(u)) { setPath(this, k, v); setPath(changed, k, v instanceof Rep ? v.v : v instanceof Del ? null : v); }
        const a = u["flags.angel-map-generator.paint"]; if (a instanceof Rep) asks.push(JSON.parse(JSON.stringify(a.v)));
        setTimeout(() => { noticePaint(this, changed); if (a instanceof Rep) bridge(); }, 0); return this; } };
    const order = ["ground", ...up.map(f => f.id).filter(id => id !== "ground")], m = mode === "draft" ? { draft: true } : mode === "practice" ? { practice: true } : {};
    if (order.length > 1) await scene.update({ "flags.angel-map-generator.queue": { floors: order.slice(1), stairs: (p.stairs ?? []).filter(s => !s.spiral && !s.fallen).map(s => s.id), size: "1K", by: "gm", rev, ...modeFields(m) } });
    await requestPaint(scene, "ground", { size: "1K", queue: order.length > 1 ? rev : null, ...m });
    const t0 = Date.now(); while (Date.now() - last < 3000 && Date.now() - t0 < 240e3) await new Promise(r => setTimeout(r, 100));
    await storeIdle(); await tallyOf(scene); await new Promise(r => setTimeout(r, 200));
    return { p, up, asks, notes, handed, answered, files, scene, st: scene.getFlag("angel-map-generator", "place"), now: scene.getFlag("angel-map-generator", "paint"), queue: scene.getFlag("angel-map-generator", "queue"), levels };
  } finally { Object.assign(globalThis, { game: keep.game, ui: keep.ui, foundry: keep.foundry, fetch: keep.fetch, Image: keep.Image, document: keep.document }); console.warn = keep.warn; console.info = keep.info; console.error = keep.error; }
}
const HOUSE_BRIEF = { kind: "house", size: "small", means: "humble", condition: "kept", seed: 1, upper: 1 };
/* ---------- 0.9.3: voting in the draft painter (vote.mjs, draft.md) ---------- */
t("dp-u17 voteFacts: an indoor floor's rooms, pieces, walls in the way and lights in the photograph's own pixels; no vote for stairs, a yard, a roof, underground, a ruin, a full floor or too large a picture", () => {
  let voted = 0;
  const inside = (v, what) => { const box = b => b.every(Number.isInteger) && b[0] >= 0 && b[1] >= 0 && b[2] <= v.w && b[3] <= v.h && b[2] > b[0] && b[3] > b[1];
    assert.ok(v.rooms.length && v.rooms.length <= VOTE_MOST.rooms && v.rooms.every(b => b.length === 5 && box(b.slice(0, 4)) && b[4] >= 0 && b[4] <= 9), `${what}: rooms`);
    assert.ok([...v.pieces, ...v.keep].every(b => b.length === 4 && box(b)), `${what}: boxes`); assert.ok(v.lights.every(([x, y]) => x >= 0 && y >= 0 && x <= v.w && y <= v.h), `${what}: lights`); };
  for (const brief of [{ kind: "house", size: "small", means: "humble", condition: "kept", seed: 1, upper: 1 }, { kind: "smithy", size: "medium", means: "comfortable", condition: "kept", seed: 1 }, { kind: "castle", size: "medium", means: "grand", condition: "kept", seed: 2, frames: true }, { kind: "farm", size: "small", means: "humble", condition: "kept", seed: 1 }, { kind: "crypt", size: "medium", means: "grand", condition: "tended", entrance: "house", seed: 1 }]) {
    const p = placeFromBrief(brief);
    for (const f of p.floors) for (const R of [null, ...framesOf(p, f)]) {
      const facts = draftFactsOf(p, f, { part: R ? "frame" : null, frame: R }), v = voteFacts(p, f, { facts, frame: R }), what = `${brief.kind} ${f.id} ${R?.bld ?? ""}`;
      if (facts.setting !== "indoor") { assert.equal(v, null, `${what} is ${facts.setting}`); continue; }
      if (!v) continue; voted++; inside(v, what); assert.equal(v.v, VOTE_REV); assert.equal(v.s, 64);
      const view = R ? framed(p, forPainter(f), R) : { place: p, floor: forPainter(f) }, pad = padTo(view.place);
      assert.equal(v.w, Math.round(pad.cols * 64)); assert.equal(v.h, Math.round(pad.rows * 64)); assert.deepEqual(voteFacts(p, f.id, { facts, frame: R, pad }), v, "the floor by its id, the pad handed in");
      /* every piece the picture shows is covered by its box, and no room's box reaches into another room's */
      for (const q of view.floor.pieces) { const x = (q.x + q.w / 2 + pad.ox) * 64, y = (q.y + q.h / 2 + pad.oy) * 64; if (x > 1 && y > 1 && x < v.w - 1 && y < v.h - 1) assert.ok(v.pieces.some(b => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]), `${what}: ${q.id ?? q.kind}`); }
      v.rooms.forEach((a, i) => v.rooms.slice(i + 1).forEach(b => assert.ok(Math.min(a[2], b[2]) <= Math.max(a[0], b[0]) || Math.min(a[3], b[3]) <= Math.max(a[1], b[1]), `${what}: rooms apart`)));
    }
  }
  assert.ok(voted >= 6, `${voted} pictures voted on`);
  const h = placeFromBrief({ kind: "house", size: "small", means: "humble", condition: "kept", seed: 1, upper: 1 }), g = h.floors.find(f => f.id === "ground"), indoor = draftFactsOf(h, g);
  assert.ok(voteFacts(h, g, { facts: indoor })); assert.equal(voteFacts(h, g, { facts: { ...indoor, stairs: true } }), null); assert.equal(voteFacts(h, { ...g, ruin: { x: 1 } }, { facts: indoor }), null); assert.equal(voteFacts(h, "nowhere", { facts: indoor }), null);
  assert.equal(voteFacts(h, { ...g, pieces: g.rooms.map(r => ({ x: r.x, y: r.y, w: r.w, h: r.h })) }, { facts: indoor }), null, "no empty floor to vote on");
  const many = { ...g, rooms: Array.from({ length: 11 }, (_, i) => ({ ...g.rooms[0], x: g.rooms[0].x + i * 2, w: 2, floor: `kind${i}` })), pieces: [], walls: [] }; assert.equal(voteFacts(h, many, { facts: indoor, pad: { cols: 60, rows: 30, ox: 1, oy: 1 } }), null, "more floor materials than the bridge passes on"); assert.ok(voteFacts(h, { ...many, rooms: many.rooms.slice(0, 10) }, { facts: indoor, pad: { cols: 60, rows: 30, ox: 1, oy: 1 } }), "ten are fine");
  const pad = padTo(h); assert.equal(voteFacts(h, g, { facts: indoor, pad: { ...pad, cols: 130 } }), null, "a side over 8192"); assert.equal(voteFacts(h, g, { facts: indoor, pad: { ...pad, cols: 60, rows: 60 } }), null, "too many pixels");
  assert.deepEqual(freeFloor([[0, 0, 256, 256]], []), { squares: 16, share: 1 }); assert.ok(freeFloor([[0, 0, 256, 256]], [[0, 0, 128, 256]]).share < 0.5);
});
await ta("dp-u18 a vote is asked only while the PC's painter says it votes: then the ask carries the boxes and another key; without it every ask, state and key is as before; pending passes the boxes on", async () => {
  const sm = benchAsks("smithy-ground").place, st = { model: sm, floors: { ground: { photo: "p.jpg", pad: padTo(sm) } } }; let ask = null, seen = { state: "ready", round: 7 };
  const scene = { id: "S", getFlag: (_, k) => (k === "place" ? st : k === "paint" ? ask : null), update: async u => { ask = u["flags.angel-map-generator.paint"]; } };
  const was = globalThis.game, wf = globalThis.fetch, wfo = globalThis.foundry, ww = console.warn;
  globalThis.game = { settings: { get: (m, k) => ({ paintMode: "draft", draftSeen: seen })[k] ?? null }, time: { serverTime: 1 }, world: { lastPlayed: "L", id: "w" }, user: { id: "u" }, scenes: { get contents() { return [scene]; } } };
  globalThis.fetch = async u => (/store-/.test(u) ? { ok: false, status: 404 } : { ok: true, status: 200, arrayBuffer: async () => new Uint8Array([1, 2]).buffer }); globalThis.foundry = { data: { operators: { ForcedReplacement: { create: v => v } } } }; console.warn = () => {};
  try {
    await requestPaint(scene, "ground", {}); const plain = ask; assert.equal("vote" in plain.draft, false); assert.equal("draftVote" in plain, false); assert.equal(draftKey(plain), "7");
    seen = { state: "ready", round: 7, vote: true }; ask = null; await requestPaint(scene, "ground", {}); const v = ask;   /* (0.11.1: an ask still waiting is never replaced) */
    assert.equal(v.draftVote, VOTE_REV); assert.deepEqual(v.draft.vote, voteFacts(sm, "ground", { facts: plain.draft, pad: st.floors.ground.pad })); assert.equal(draftKey(v), "7:vote1"); assert.ok(plain.key && v.key && plain.key !== v.key, "a voted draft never answers a plain one");
    assert.equal(draftKey({ ...v, draft: { round: 7, votes: 3 } }), "7:vote1", "the answer written over `draft` changes no key"); assert.deepEqual(pending().draft.vote, v.draft.vote, "handed to the bridge");
    ask = null; await requestPaint(scene, "ground", { draft: false, practice: false }); assert.equal("draftVote" in ask, false, "a paid ask never votes");
    assert.deepEqual(draftSeenOf({ state: "ready", round: 7, vote: true }), { state: "ready", round: 7, at: null, vote: true }); assert.equal("vote" in draftSeenOf({ state: "ready", round: 7, vote: "yes" }), false);
    assert.ok(draftChanged({ state: "ready", round: 7 }, { state: "ready", round: 7, vote: true }) && draftChanged({ state: "ready", round: 7, vote: true }, { state: "ready", round: 7 }) && !draftChanged({ state: "ready", round: 7 }, { state: "ready", round: 7 }));
  } finally { globalThis.game = was; globalThis.fetch = wf; globalThis.foundry = wfo; console.warn = ww; }
});
t("dp-u19 how a draft was voted: read from the answer only when a vote was asked, kept, said, counted; stored only when voted or when there was no floor to vote on; a later plain draft's check clears it", () => {
  const P = { draftMode: true, draftRound: 7, draftVote: 1, src: "p.jpg" }, ans = d => draftResult(P, { path: "a.png", model: DRAFT_MODEL, cost: 0, draft: d });
  assert.deepEqual(ans({ round: 7, votes: 3 }).draft, { round: 7, votes: 3 }); assert.deepEqual(ans({ round: 7, unvoted: "slow" }).draft, { round: 7, unvoted: "slow" });
  assert.deepEqual(ans({ round: 7 }).draft, { round: 7, unvoted: "failed" }, "an older bridge says nothing"); assert.deepEqual(ans({ round: 7, unvoted: "constructor" }).draft, { round: 7, unvoted: "failed" }); assert.deepEqual(ans({ again: true }).draft, { round: { again: true } });
  assert.deepEqual(draftResult({ ...P, draftVote: undefined }, { path: "a.png", model: DRAFT_MODEL, draft: { round: 7, votes: 3 } }).draft, { round: 7 }, "never asked, never said");
  const done = d => ({ ...P, draft: d });
  assert.deepEqual([{ round: 7, votes: 3 }, { round: 7, unvoted: "nofloor" }, { round: 7, unvoted: "slow" }, { round: 7, unvoted: "failed" }, { round: 7, unvoted: "busy" }, { round: 7 }, { round: 8, votes: 3 }].map(d => draftStorable(done(d))), [true, true, false, false, false, false, false]);
  const e = entryOf({ ...done({ round: 7, votes: 3 }), key: "k", path: "a.png" }, 1); assert.equal(e.votes, 3); assert.equal(entryOf({ ...done({ round: 7, unvoted: "nofloor" }), key: "k", path: "a.png" }, 1).unvoted, "nofloor"); assert.equal("votes" in entryOf({ draftMode: true, draft: { round: 7 }, key: "k", path: "a" }, 1), false);
  assert.equal(voteWords({ votes: 3 }), ", voted, 3 paintings"); assert.equal(voteWords({ unvoted: "slow" }), ", one painting, not voted: the vote took too long"); assert.equal(voteWords({ round: 7 }), ""); assert.equal(voteWords(undefined), ""); assert.deepEqual(voteOf({ votes: 3 }), {}); assert.deepEqual(voteOf({ round: { again: true } }, true), {}, "handed in again: nothing says how it was made"); assert.equal(tallyAdd(null, done({ round: { again: true } })).unvoted, undefined);
  let tl = tallyAdd(null, done({ round: 7, votes: 3 })); tl = tallyAdd(tl, done({ round: 7, votes: 3 })); tl = tallyAdd(tl, done({ round: 7, unvoted: "slow" })); tl = tallyAdd(tl, { draftMode: true, draft: { round: 7 } });
  assert.equal(tallyWords(tl), "paid 0, reused 0, 4 draft paintings (free, round 7, 2 voted from 3 paintings, 1 not voted (one painting)), about $0.00");
  assert.match(doneWords({ draft: { round: 7, votes: 3 }, runs: 0 }), /^A draft painting \(free, round 7, voted, 3 paintings\); never repainted/);
  assert.match(stageOf({ state: "waiting", draftMode: true, draftVote: 1, at: 0 }, { server: 0, local: 0 }).text, /three paintings, then a vote/);
  assert.deepEqual(checkOver({ draft: { round: 7, votes: 3 } }, { draft: { round: 7 }, runs: 1 }), { draft: { round: 7, votes: null }, runs: 1 }); assert.deepEqual(checkOver({ draft: { round: 7, unvoted: "slow" } }, { draft: { round: 7, votes: 3 } }), { draft: { round: 7, votes: 3, unvoted: null } });
  const c = { draft: { round: 7 } }; assert.equal(checkOver({ draft: { round: 6 } }, c), c, "nothing to clear, the check itself");
});
await ta("dp-u20 the house walk with a PC painter that votes: the floors ask for a vote and are voted, the stairs sheet never, the check, the store and the tally say so", async () => {
  const w = await draftWalk(HOUSE_BRIEF, { seen: { state: "ready", round: 7, vote: true }, policy: q => ({ path: true, model: "local-klein", cost: 0, draft: { round: 7, ...(q.draft.vote ? { votes: 3 } : {}) } }) });
  assert.deepEqual(w.notes.filter(x => /^ERROR|CONSOLE/.test(x)), []); assert.equal(w.queue, undefined);
  const whole = w.asks.filter(a => !a.stairs && a.draft.setting === "indoor"); assert.ok(whole.length && whole.every(a => a.draftVote === 1 && a.draft.vote), "each floor asks"); assert.ok(w.asks.filter(a => a.stairs).every(a => !a.draftVote && !a.draft.vote), "a stairs sheet never");
  for (const a of whole) if (a.part !== "frame" || w.st.floors[a.floor].check) assert.equal(w.st.floors[a.floor].check.draft.votes, 3, a.floor);
  assert.equal(w.st.tally.voted, whole.length); assert.equal(w.st.tally.unvoted, undefined); assert.ok(w.notes.some(x => /draft painting \(free, round 7, voted, 3 paintings\)/.test(x)), w.notes.join(" / ").slice(0, 600));
  const side = [...w.files].filter(([k]) => /store-draft-/.test(k)).map(([, b]) => JSON.parse(new TextDecoder().decode(b))); assert.equal(side.filter(e => e.votes === 3).length, whole.length);
});
await ta("dp-u6 a draft build of a house with stairs, the PC's painter ready: every ask is a draft the bridge paints (no look, no batch, no mask), nothing is repainted or asked again although the check finds doubtful squares, the stairs are laid, the paintings are stored by round, and the tally counts drafts", async () => {
  /* the control: the same walk in practice, where the bright corner earns repaints, so the draft walk's none is the gate's doing */
  const ctl = await draftWalk(HOUSE_BRIEF, { mode: "practice" });
  assert.ok(ctl.asks.some(a => (a.round ?? 1) >= 2), `the practice control repaints: ${ctl.asks.map(a => `${a.floor}/${a.part ?? ""}/${a.round ?? ""}`).join(" ")}; ${ctl.notes.filter(x => /WARN|ERROR|CONSOLE/.test(x)).slice(0, 3).join(" / ")}`);
  const w = await draftWalk(HOUSE_BRIEF, { policy: q => ({ path: true, model: "local-klein", cost: 0, costFrom: "draft", seconds: 3, draft: { round: 7 },
    look: { text: '{"rooms":[]}', model: "x", cost: 0.01 } }) });   /* a look sent back anyway is dropped */
  const bad = w.notes.filter(x => /^ERROR|CONSOLE/.test(x)); assert.deepEqual(bad, [], "no error");
  assert.equal(w.queue, undefined, "the queue walked to its end"); assert.equal(w.now.state, "done");
  for (const f of w.up) assert.ok(w.st.floors[f.id].painted && w.levels.get(`L-${f.id}`).background.src, `the ${f.id} is painted and shown`);
  assert.ok(w.asks.length >= 3 && w.asks.every(a => a.draftMode && a.paintModel === "local-klein" && a.draft?.setting && a.draftRound === 7), "every ask a draft");
  assert.ok(w.asks.every(a => (a.round ?? 1) === 1 && !a.fixAsk && (a.attempt ?? 1) === 1), `nothing repainted or asked again: ${w.asks.map(a => `${a.floor}/${a.part ?? ""}/${a.round ?? ""}`).join(" ")}`);
  assert.ok(w.asks.every(a => !("look" in a) && !("batch" in a) && !("mask" in a) && !("contain" in a)));
  assert.ok(w.handed.every(q => q.model === "local-klein" && q.draft && !("look" in q) && !("batch" in q) && !("mask" in q)), "the bridge never sees a look, a batch or a mask");
  assert.ok(w.asks.some(a => a.stairs) && w.st.floors.ground.stairs && w.st.floors.upper.stairs, "the stairs laid on both floors");
  assert.ok(w.asks.find(a => a.stairs).draft.stairs, "the stairs sheet says stairs");
  const checks = w.up.map(f => w.st.floors[f.id].check); assert.ok(checks.every(c => c?.draft?.round === 7 && c.kept === "this"), JSON.stringify(checks));
  assert.ok(checks.some(c => c.runs > LIMITS.allowed), "the check found more doubtful squares than allowed (a paid painting would be repainted)");
  assert.ok(!checks.some(c => c.look && !c.look.none), "no look"); assert.ok(checks.every(c => /draft/.test(c.look.none)));
  const stored = [...w.files.keys()].filter(k => /store-/.test(k)); assert.ok(stored.length >= 3 && stored.every(k => /\/store-draft-[0-9a-f]{64}\.json$/.test(k)), stored.join(" "));
  const t = w.st.tally; assert.equal(t.paid, 0); assert.equal(t.draft, w.answered.length); assert.equal(t.draftRound, 7); assert.equal(t.dollars, 0); assert.equal(t.standIn, undefined);
  assert.ok(w.notes.some(x => /painting is finished: paid 0, reused 0, \d+ draft paintings \(free, round 7\)/.test(x)), w.notes.filter(x => /finished/.test(x)).join(" / "));
  assert.ok(!w.notes.some(x => /Asking the painter to fix|once more/.test(x)));
});
await ta("dp-u7 the PC's painter away: each picture is laid as its own photograph (a stand-in, never stored), the build goes on to the end, one notice for the build; a plain failure stops it as before", async () => {
  const w = await draftWalk(HOUSE_BRIEF, { seen: { state: "away" }, policy: q => ({ failed: "The PC is off.", model: "local-klein", seconds: 420, draft: { away: true, state: "away" } }) });
  assert.deepEqual(w.notes.filter(x => /^ERROR|CONSOLE/.test(x)), []);
  assert.equal(w.queue, undefined, "the build finished"); assert.equal(w.now.state, "done");
  assert.ok(w.asks.length >= 3 && w.asks.every(a => a.draftMode && (a.round ?? 1) === 1), "no repaint, no paid ask");
  assert.ok(w.asks.some(a => a.stairs), "the stairs were asked and laid");
  assert.equal(w.st.tally.standIn, w.handed.length); assert.equal(w.st.tally.standInState, "away"); assert.equal(w.st.tally.draft, undefined); assert.equal(w.st.tally.paid, 0);
  assert.deepEqual([...w.files.keys()].filter(k => /store-/.test(k)), [], "a stand-in is never stored");
  for (const f of w.up) assert.ok(w.st.floors[f.id].check?.standIn?.state === "away", `${f.id}: its check says stand-in`);
  const once = w.notes.filter(x => /the PC's draft painter is away: \d+ pictures show the unpainted photograph instead/.test(x)); assert.equal(once.length, 1, "one notice for the build");
  assert.match(once[0], new RegExp(`: ${w.handed.length} pictures show`));
  /* a failure without draft.away (the door off): the build stops as it always did, and nothing falls back to the paid painter */
  const f = await draftWalk(HOUSE_BRIEF, { policy: () => ({ failed: "The draft door is off." }) });
  assert.equal(f.asks.length, 1, "one ask, never asked again or of the paid painter"); assert.equal(f.now.state, "failed"); assert.equal(f.now.standIn, undefined);
  assert.ok(f.notes.some(x => /the painting failed\. The draft door is off\./.test(x)) && f.notes.some(x => /were waiting to be painted and are not sent/.test(x)));
});
t("dp-u8 a draft's answer as answer() takes it: no look, the round kept, away a stand-in of its own photograph, any other failure as it came; a draft benchmark sample is never fixed", () => {
  const p = { src: "worlds/w/angel-map-generator/S-ground-model.jpg?v=3" };
  assert.deepEqual(draftResult(p, { path: "a.png", model: "local-klein", cost: 0, costFrom: "draft", seconds: 2, draft: { round: 7 }, look: { text: "x" } }), { path: "a.png", model: "local-klein", cost: 0, costFrom: "draft", seconds: 2, draft: { round: 7 } });
  assert.deepEqual(draftResult(p, { path: "a.png", model: DRAFT_MODEL, draft: { round: { again: true } } }).draft, { round: { again: true } }); assert.deepEqual(draftResult(p, { path: "a.png", model: DRAFT_MODEL, cost: 0, costFrom: "draft", draft: { again: true } }).draft, { round: { again: true } }, "the bridge's own shape"); assert.deepEqual(draftResult(p, { path: "a.png", model: DRAFT_MODEL }).draft, { round: null });
  assert.deepEqual(draftResult(p, { failed: "The PC took too long.", model: "local-klein", seconds: 420, draft: { away: true, state: "busy" } }),
    { path: "worlds/w/angel-map-generator/S-ground-model.jpg", model: "stand-in (the photograph itself)", cost: 0, seconds: 420, standIn: { why: "The PC took too long.", state: "busy" } });
  assert.equal(draftResult(p, { failed: "x", draft: { away: true, state: "odd" } }).standIn.state, "away");
  assert.deepEqual(draftResult(p, { failed: "The draft door is off." }), { failed: "The draft door is off." }, "a plain failure as it came");
  assert.deepEqual(draftResult(p, { failed: "bad", draft: { away: false } }), { failed: "bad", draft: { away: false } });
  const rec = (sample, x = {}) => ({ case: "smithy-ground", run: "r1", sample, runs: 9, repaint: true, look: { none: "no look (a draft is never looked at)" }, ...x });
  assert.ok(recordWantsFix(rec(1)) && !recordWantsFix(rec(1, { draft: true, round: 7 })));
  assert.deepEqual(fixJobs({ "smithy-ground": [rec(1, { draft: true })], "house-stairs": [{ case: "house-stairs", sample: 1, draft: true, spill: { worst: 30 } }] }), [], "no fix job from a draft run");
});
/* the draft painter's independent review */
t("dp-u10 a draft ask a paid painter answered (draftPaid): kept as paid with its model and cost, counted and said as paid, never stored as a draft; a draft painter's, a store hit's and a stand-in's answer free", () => {
  const p = { src: "worlds/w/angel-map-generator/S-ground-model.jpg?v=3" };
  assert.deepEqual(draftResult(p, { path: "a.png", model: "gemini-image", cost: 0.039, costFrom: "google", seconds: 9, look: { text: "x", cost: 0.01 } }), { path: "a.png", model: "gemini-image", cost: 0.039, costFrom: "google", seconds: 9, draftPaid: true }, "another model: paid, the look still dropped");
  assert.equal(draftResult(p, { path: "a.png", model: DRAFT_MODEL, cost: 0.02, draft: { round: 7 } }).draftPaid, true, "the draft model at a cost");
  assert.equal(draftResult(p, { path: "a.png", draft: { round: 7 } }).draftPaid, true, "no model named: not the draft painter's");
  assert.equal(draftResult(p, { path: "a.png", model: DRAFT_MODEL, cost: 0, draft: { round: 7 } }).draftPaid, undefined, "the draft painter's: free");
  assert.equal(draftResult(p, { path: "a.png", model: DRAFT_MODEL, cost: 0, reused: { cost: 0, at: 1 }, draft: { round: 7 } }).draftPaid, undefined, "a store hit: free");
  assert.equal(draftResult(p, { path: "a.png", model: "old", cost: 0, reused: { cost: 0, at: 1 } }).draftPaid, undefined, "a store hit of any model: free");
  assert.equal(draftResult(p, { failed: "off", model: "gemini-image", cost: 0.04, draft: { away: true } }).standIn.state, "away", "a stand-in: free");
  const dp = { draftMode: true, draftPaid: true, model: "gemini-image", cost: 0.039, draftRound: 7 };
  assert.ok(freeDraft({ draftMode: true }) && !freeDraft(dp) && !freeDraft({ draftMode: true, practice: true }) && !freeDraft({}));
  const tl = tallyAdd(tallyAdd(null, { draftMode: true, draft: { round: 7 } }), dp);
  assert.deepEqual(tl, { paid: 1, reused: 0, practice: 0, looks: 0, dollars: 0.039, draft: 1, draftRound: 7, draftPaid: 1 });
  assert.match(tallyWords(tl), /^paid 1, reused 0, 1 of them a draft ask painted by the paid painter \(check the bridge\), 1 draft painting \(free, round 7\), about \$0\.04$/);
  assert.deepEqual(statsAdd(null, dp), { ...STATS0, pictures: 1, dollars: 0.039, sizes: { "1K": { pictures: 1, dollars: 0.039 } } }, "its dollars in the world's paid counts");
  assert.ok(!draftStorable({ ...dp, draft: { round: 7 } }), "never stored as a draft");
  assert.match(draftPaidWords("Inn", dp), /^Inn: a draft was painted by the PAID painter \(gemini-image, about \$0\.039\).*Check the bridge/);
  assert.match(doneWords({ draft: { round: null }, draftPaid: true, model: "gemini-image", cost: 0.039, runs: 2 }), /^Painted by the paid painter on a draft ask \(gemini-image, about \$0\.039; check the bridge\); never repainted/);
  assert.match(stageOf({ state: "done", part: "roofsheet", draftMode: true, draftPaid: true, model: "m", cost: 0.04 }, { server: 0, local: 0 }).text, /paid painter on a draft ask \(m, about \$0\.040/);
});
await ta("dp-u11 the walk with a paid painter answering the drafts: each answer kept as paid, a permanent warning each, nothing repainted, looked at or stored, the tally paid with its dollars", async () => {
  const w = await draftWalk(HOUSE_BRIEF, { policy: () => ({ path: true, model: "gemini-image", cost: 0.039, costFrom: "google", seconds: 9 }) });
  assert.deepEqual(w.notes.filter(x => /^ERROR|CONSOLE/.test(x)), []);
  assert.equal(w.queue, undefined, "the build finished"); assert.equal(w.now.state, "done"); assert.equal(w.now.draftPaid, true); assert.equal(w.now.model, "gemini-image"); assert.equal(w.now.cost, 0.039); assert.equal(w.now.costFrom, "google");
  assert.ok(w.asks.every(a => a.draftMode && (a.round ?? 1) === 1 && (a.attempt ?? 1) === 1 && !("look" in a)), "never repainted, asked again or looked at");
  assert.deepEqual([...w.files.keys()].filter(k => /store-/.test(k)), [], "never stored");
  const t = w.st.tally; assert.equal(t.paid, w.answered.length); assert.equal(t.draftPaid, w.answered.length); assert.equal(t.draft, undefined); assert.equal(t.dollars, Math.round(w.answered.length * 0.039 * 1e4) / 1e4);
  assert.equal(w.notes.filter(x => /^WARN .*a draft was painted by the PAID painter \(gemini-image/.test(x)).length, w.answered.length, "one permanent warning a picture");
  for (const f of w.up) assert.equal(w.st.floors[f.id].check?.draftPaid, true);
});
t("dp-u12 the panel: a draft held back for want of a draft-painting bridge says so; one whose painter isn't ready waits for it; a ready one is painting; an expired draft's words", () => {
  const now = { server: 0, local: 0 }, d = { state: "waiting", draftMode: true, at: 0 };
  assert.match(stageOf(d, now, { seen: {} }).text, /^A draft of the map waits for a bridge that paints drafts \(0\.16\.0 or later\)/);
  assert.match(stageOf({ ...d, stairs: "s" }, now, { seen: { state: "busy" } }).text, /^A draft of the stairs close up waits for the PC's painter \(busy;/);
  assert.match(stageOf(d, now, { seen: { state: "away" } }).text, /waits for the PC's painter \(away/);
  assert.match(stageOf(d, now, { seen: { state: "ready", round: 7 } }).text, /^The PC's draft painter is painting the map/);
  assert.match(stageOf({ state: "waiting", at: 0 }, now, { seen: {} }).text, /^Google is painting/, "a paid ask as before");
});
await ta("dp-u13 expireAsks: a draft a draft-painting bridge knew about but never answered says the bridge's draft painter didn't answer and nothing was paid; withheld and paid as before", async () => {
  const was = globalThis.game, writes = [];
  const sc = (id, p) => ({ id, getFlag: (m, k) => (k === "paint" ? p : null), update: async u => writes.push([id, u[`flags.angel-map-generator.paint`]?.reason]) });
  try {
    for (const [seen, ids] of [[{ state: "ready" }, ["d", "p"]], [{}, ["d"]]]) {
      writes.length = 0;
      globalThis.game = { user: { isGM: true }, users: { activeGM: { isSelf: true } }, world: { lastPlayed: "L" }, time: { serverTime: 10 * 3600e3 }, settings: { get: (m, k) => (k === "draftSeen" ? seen : null) },
        scenes: { contents: [sc("d", { state: "waiting", draftMode: true, at: 0, launch: "L" }), sc("p", { state: "waiting", at: 0, launch: "L" })].filter(x => ids.includes(x.id)) } };
      await expireAsks();
      if (seen.state) { assert.match(writes.find(w => w[0] === "d")[1], /^The bridge's draft painter didn't answer in 45 minutes\. Is the bridge running, and the helper on the owner's PC\? Nothing was paid\./);
        assert.match(writes.find(w => w[0] === "p")[1], /Is the Foundry bridge running, with the painter's key/); }
      else assert.match(writes[0][1], /^No bridge that paints drafts/);
    }
  } finally { globalThis.game = was; }
});
t("dp-u16 a paid check written over a draft's clears the draft's marks, and any other check is written as it is", () => {
  const paid = { round: 2, runs: 0, kept: "this" };
  assert.deepEqual(checkOver({ draft: { round: 7 }, runs: 3 }, paid), { ...paid, draft: null });
  assert.deepEqual(checkOver({ draft: { round: null }, standIn: { state: "away" }, draftPaid: { model: "x" } }, paid), { ...paid, draft: null, standIn: null, draftPaid: null });
  assert.equal(checkOver({ runs: 4 }, paid), paid);
  assert.equal(checkOver(undefined, paid), paid);
  const draft = { draft: { round: 8 }, runs: 1 };
  assert.equal(checkOver({ draft: { round: 7 } }, draft), draft);
  assert.deepEqual(checkOver({ draft: { round: 7 }, standIn: { state: "away" } }, draft), { ...draft, standIn: null });
});
t("dp-u14 a look is refused for any picture a draft's anywhere on the scene: the paint flag's (any floor, its raw answer) or a floor whose check is a draft's", () => {
  const st = { floors: { ground: { painted: "w/g.png", check: { draft: { round: 7 }, path: "w/g.png" } }, upper: { painted: "w/u.png", check: { round: 1 } } } };
  assert.ok(draftPicture(st, null, "w/g.png?v=3"), "a floor's draft, by its picture");
  assert.ok(draftPicture({ floors: {} }, { draftMode: true, floor: "upper", path: "w/x.png" }, "w/x.png"), "the paint flag's draft, any floor");
  assert.ok(draftPicture({ floors: {} }, { draftMode: true, raw: "w/raw.png", path: "w/x.png" }, "w/raw.png"));
  assert.ok(!draftPicture(st, { draftMode: true, practice: true, path: "w/u.png" }, "w/u.png"), "practice is no draft");
  assert.ok(!draftPicture(st, { path: "w/u.png" }, "w/u.png") && !draftPicture(st, null, "") && !draftPicture(null, null, "w/g.png"));
});
t("dp-u15 the benchmark: a stand-in sample is no painting: out of every number and the scores, counted apart (standIns), on the ledger line too", () => {
  const rec = (sample, x = {}) => ({ case: "smithy-ground", run: "r1", sample, model: "local-klein", draft: true, runs: 2, repaint: false, look: { none: "no look" }, promptHash: "0123456789abcdef", cost: 0, ...x });
  const si = { standIn: { why: "off", state: "away" }, model: "stand-in (the photograph itself)", runs: 30, repaint: true };
  const s = summarise([rec(1), rec(2, si), rec(3, si)]);
  assert.equal(s.n, 1); assert.equal(s.repaint, 0); assert.equal(s.runsMean, 2); assert.equal(s.standIns, 2);
  assert.equal(summarise([rec(1)]).standIns, undefined, "none: no field");
  const sc = score([rec(1), rec(2, si)], { "smithy-ground/1": { bad: false }, "smithy-ground/2": { bad: true } }); assert.equal(sc.labelled, 1); assert.equal(sc.unlabelled, 0);
  const L = ledgerLine("smithy-ground", [rec(1), rec(2, si)], { date: "2026-12-21", build: "0.9.1", run: "r1" });
  assert.equal(L.n, 1); assert.equal(L.standIns, 1); assert.equal(L.model, "local-klein"); assert.equal(L.repaint, 0);
});
/* ---------- 0.9.2 (what the builder shows): roofs with a form, goods from labels, the setting script (render.md, lived.md) ---------- */
/** Every kind, size, means and condition at layout 1, and a few worn ones, each with the asks the bridge would get, built once: { b, p, asks:
    [{ f, R, view, prompt, look, part }] }. */
const BD = (() => { let out = null; return () => out ??= [...idBriefs().filter(b => b.seed === 1), ...["house", "inn", "castle"].map(kind => ({ kind, size: "medium", means: "humble", condition: "worn", seed: 1 }))].flatMap(b => {
  let p; try { p = placeFromBrief(b); } catch (e) { assert.match(e.message, /has no room for two upper floors/); return []; }
  return [{ b, tag: `${b.kind}/${b.size}/${b.means}/${b.condition}/${b.upper ?? ""}`, p, asks: p.floors.flatMap(f => { const Rs = framesOf(p, f);
    const one = (R, part = null) => ({ f, R, part, view: part ? null : R ? framed(p, f, R) : { place: p, floor: f }, ...askWords(p, f.id, { R, Rs, part, stairsFree: true }) });
    return Rs.length ? [...(f.outside === "below" ? [] : [one(p.site ? null : Rs[0], "surround")]), ...Rs.map(R => one(R))] : [one(null)]; }) }]; }); })();
t("bd-1 goodsOf: what a piece's label says it holds, in the label's order, and its state (full, old, empty, a wreck)", () => {
  const g = (kind, label) => { const x = goodsOf({ kind, label }); return [x.what.join(" "), x.state, x.left]; };
  for (const [kind, label, what, state = "full", left = 99] of [
    ["rack", "a rack of spears and halberds", "spear halberd"], ["rack", "a rack of saddles, bridles and harness", "saddle strap"], ["rack", "a tall rack of tongs and hammers", "smith"], ["rack", "a rack of crossbows", "crossbow"],
    ["rack", "an empty rack that once held spears and halberds, cobwebbed", "spear halberd", "empty", 0], ["pegs", "wall pegs with cloaks", "cloak"], ["pegs", "round wooden shields hung on the wall", "shield"],
    ["rack", "an empty tack rack, a few cracked, mouldered straps still hanging", "strap", "empty", 2], ["shelves", "shelves of crocks and jars of preserves", "jar"], ["shelves", "shelves of crocks and jars of spoiled preserves", "jar", "old"],
    ["shelves", "tall storeroom shelves", "box"], ["shelves", "a small shelf of a few books and keepsakes", "book"], ["statue", "an armour stand with a mail shirt and helm", "armour"], ["rack", "the rotted, broken wreck of a tall rack of tongs and hammers", "smith", "wreck"],
    ["table", "a wooden table with four chairs", ""]]) assert.deepEqual(g(kind, label), [what, state, left], label);
  assert.equal(goodsOf({ kind: "rack", label: "a rack of finished tools: scythes, hoes and a pitchfork" }).what[0], "tool"); assert.deepEqual(goodsOf({ kind: "rack" }).what, [], "no label, no goods");
});
t("bd-2 every roof of every kind has a form from the known set that agrees with its flat mark; a building's own is never flat; a manor's and a grand site's hipped, a castle's gabled, a keep's yard buildings and forebuilding lean-tos against its walls", () => {
  const forms = {}; let n = 0;
  for (const { p, b, tag } of BD()) for (const f of p.floors) for (const r of f.roofs ?? []) { n++; const w = `${tag} ${f.id} ${r.label}`; forms[r.form] = (forms[r.form] ?? 0) + 1;
    assert.ok(["gable", "hip", "leanto", "flat"].includes(r.form), w); assert.equal(r.form === "flat", !!r.flat, w); if (p.buildings?.some(x => x.id === r.bld)) assert.notEqual(r.form, "flat", w);
    if (p.castle) assert.equal(r.form, r.flat ? "flat" : "gable", w); else if (p.keep) assert.equal(r.form === "leanto", ["stable", "byre", "brewhouse", "bakehouse"].includes(r.bld) || /^the forebuilding/.test(r.label), w); else if (p.site) assert.equal(r.form, p.buildings.find(x => x.id === r.bld)?.ranges?.find(q => q.id === r.range)?.form ?? (b.means === "grand" || p.buildings.find(x => x.id === r.bld)?.type === "manor" ? "hip" : "gable"), w); else assert.equal(r.form, p.ranges?.find(q => q.id === r.range)?.form ?? "leanto", w);
    assert.equal(!roofWords(r, f), !!r.flat, w); }
  assert.ok(n > 200 && Object.keys(forms).length === 4, JSON.stringify(forms));
});
t("bd-3 a lean-to's high side is where the floor's rooms stand against it, on every side and on every smithy; with nothing to lean on it is a gable; each form in the picture's own words", () => {
  const roof = { x: 10, y: 10, w: 6, h: 4, form: "leanto" }, by = { n: { x: 10, y: 5, w: 6, h: 5 }, s: { x: 10, y: 14, w: 6, h: 5 }, w: { x: 5, y: 10, w: 5, h: 4 }, e: { x: 16, y: 10, w: 5, h: 4 } }, edge = { n: "top", s: "bottom", w: "left", e: "right" };
  for (const k of "nswe") { const f = { rooms: [by[k]] }, sh = roofShape(roof, f); assert.deepEqual([sh.form, sh.high, sh.along], ["leanto", k, k === "n" || k === "s"]); assert.equal(roofWords(roof, f), `a lean-to roof, high against the wall along its ${edge[k]} edge and sloping down away from it`); }
  assert.equal(roofShape(roof, { rooms: [] }).form, "gable");
  assert.equal(roofWords({ x: 0, y: 0, w: 6, h: 4, form: "gable" }, null), "a gabled roof, its ridge running left to right"); assert.equal(roofWords({ x: 0, y: 0, w: 4, h: 6, form: "gable" }, null), "a gabled roof, its ridge running top to bottom");
  assert.equal(roofWords({ x: 0, y: 0, w: 6, h: 4, form: "gable", ridge: "y" }, null), "a gabled roof, its ridge running top to bottom", "the builder's ridge wins"); assert.equal(roofWords({ x: 0, y: 0, w: 4, h: 7, form: "hip" }, null), "a hipped roof, its short ridge running top to bottom");
  assert.equal(roofWords({ x: 0, y: 0, w: 5, h: 5, form: "hip" }, null), "a hipped roof, its four slopes meeting at a point"); assert.equal(roofWords({ x: 0, y: 0, w: 5, h: 5, flat: true, form: "flat" }, null), "");
  let seen = 0;
  for (const { p, asks, tag } of BD()) for (const a of asks) for (const r of a.view?.floor.roofs ?? []) { if (a.part || r.flat || (p.castle && !a.R?.roof)) continue; assert.ok(a.prompt.includes(roofWords(r, a.view.floor)), `${tag} ${a.f.id}: ${r.label}`); if (r.form === "leanto") { assert.ok(roofShape(r, a.view.floor).high, tag); seen++; } }
  assert.ok(seen > 20, `${seen} lean-tos`);
});
const wordsIn = SIGN => Object.values(SIGN ?? {}).flatMap(l => l.flatMap(([, w]) => (typeof w === "string" ? [w] : Object.values(w))));
t("bd-4 the setting script (R-setting-script): every room line's signs are lived.mjs's own for that room's group and the place's condition; no abandoned or ruined place says a lived-in sign, nor its own a fresh, polished or lit word", () => {
  const lived = wordsIn(SIGNS.lived), bad = new RegExp(`\\b(${JSON.parse(readFileSync(new URL("../ledger/rules.json", import.meta.url), "utf8")).rules.find(r => r.id === "R-condition-words").params.words.abandoned.join("|")})\\b`, "i"); let n = 0;
  for (const w of [...wordsIn(SIGNS.left), ...wordsIn(SIGNS.ruin), ...wordsIn(SIGNS.defiled)]) { assert.doesNotMatch(w, bad); assert.ok(!lived.includes(w), w); }
  for (const [g, l] of Object.entries(SIGNS.lived)) for (const [, w] of l) if (typeof w !== "string") assert.doesNotMatch(w.humble, /carved|polished|waxed|tapestr|china|pewter|\bfine\b/, g);
  for (const { p, asks, tag } of BD()) { const cond = p.brief.condition, tier = TIERS[cond]; assert.equal(tierOf(p), tier, tag);   /* (a ruined castle is built abandoned) */
    for (const a of asks) { if (tier !== "lived") for (const w of lived) assert.ok(!a.prompt.includes(w), `${tag} ${a.f.id}: "${w}"`);
      for (const line of a.prompt.split("\n")) { const m = line.match(/ Signs of (use|neglect): (.*)\.$/); if (!m) continue; n++;
        assert.equal(m[1], tier === "lived" ? "use" : "neglect", tag); const label = line.replace(/^- (\w+ alike: )?/, ""), rooms = a.view.floor.rooms.filter(r => label.startsWith(r.label)); assert.ok(rooms.length, line);
        for (const w of m[2].split("; ")) assert.ok(rooms.some(r => wordsIn({ g: SIGNS[cond]?.[groupOf(r)] ?? SIGNS[tier][groupOf(r)] ?? [] }).includes(w)), `${tag} ${a.f.id}: "${w}" on ${line.slice(0, 80)}`); } } }
  assert.ok(n > 3000, `${n} rooms with their signs`);
});
t("bd-5 the lived words cover every purpose: every room of a lived-in place has a clause but the excused ones (ways through, stairs, the curtain's stone), every kit a group; the same room says the same words", () => {
  for (const k of Object.keys(PURPOSES)) assert.ok(groupOf({ kit: k }) || EXCUSED.has(k), `the kit ${k}`);
  for (const g of Object.keys(SIGNS.lived)) assert.ok(SIGNS.left[g], `${g}: left`);
  for (const { p, tag } of BD()) for (const f of p.floors) for (const r of f.rooms) { const w = livedWords(r, f, p), ex = !groupOf(r) && EXCUSED.has(r.purpose);
    assert.ok(groupOf(r) || ex, `${tag}: ${r.purpose}/${r.kit}`); if (ex) assert.equal(w, ""); else if (tierOf(p) !== "ruin") assert.ok(w, `${tag} ${f.id} ${r.label}`);
    assert.equal(livedWords(r, f, p), w); assert.ok(w.length <= 160 && !/\.$/.test(w), w); }
});
t("bd-6 over the sweep no prompt passes the bridge's length, and the setting sentence stands exactly once in every floor's, frame's and open ground's prompt, with nothing left that says otherwise", () => {
  let n = 0;
  for (const { b, asks, tag } of BD()) for (const a of asks) { const w = `${tag} ${a.f.id} ${a.R?.bld ?? a.part ?? ""}`; assert.ok(a.prompt.length <= PROMPT_MAX, `${w}: ${a.prompt.length}`);
    const rock = a.part && ["rock", "earth"].includes(a.f.outside); assert.equal(a.prompt.split(SETTING_HEAD).length - 1, a.R?.roof || rock ? 0 : 1, w); if (a.R?.roof || rock) continue; n++;
    assert.doesNotMatch(a.prompt, /may lie only|Nothing lies on top/, w); assert.ok(a.prompt.includes({ humble: "of humble means", comfortable: "of comfortable means", grand: "of rich means" }[b.means]), w); if (!a.part) assert.match(a.prompt, b.kind === "keep" && a.f.id === "walk" ? /Nothing that stands on the walk, the roofs or the walls: / : /Nothing that stands on the floor or the ground, and no new, moved or missing furniture, door, window or stair\.|(?<=[^]{7000})Nothing new that stands on the floor or the ground\./, w); }   /* (0.20.0: a very long one says it shorter) (a keep's top is roofs and a walk in the open air) */
  assert.ok(n > 1500, `${n}`);
});
t("bd-7 the look and the count are told the same rule (small signs are no pieces, added furniture still is) and never list a room's signs as pieces; the answers' shapes as before", () => {
  const h = placeFromBrief({ kind: "house", size: "medium", means: "comfortable", seed: 1 }), look = lookPrompt(h), count = countPrompt(h);
  assert.match(paintPrompt(h), /Signs of use: /); for (const x of [look, count]) assert.doesNotMatch(x, /Signs of use|\brumpled/);   /* (0.21.0: "a crumpled cloth" is a piece of the model) */
  assert.match(look, /small signs of use or neglect on a floor or wall: soot, ash/); assert.match(look, /Added furniture, however small, still counts/); assert.match(look, /\{"added": \[\{"what": "a short name", "x": 0, "y": 0, "w": 0, "h": 0, "furniture": true, "beside"/);
  assert.match(count, /small signs of use or neglect on the floor or on a piece/); assert.match(count, /Apart from the seats round a table, a piece of furniture picture 1 does not have is always listed/); assert.match(count, /\{"zones": \[\{"zone": "1", "pieces": \[\{"kind": "bed", "box_2d": \[120, 80, 260, 150\]\}\]\}\]/);
});
t("bd-8 the flights' sheets say the setting once, on the staircase alone; the draft painter's facts carry the place's kind (a frame's own building's), means and condition", () => {
  const h = placeFromBrief({ kind: "house", size: "medium", means: "grand", condition: "abandoned", upper: 1, seed: 1 }), w = stairsWords(h, h.stairs[0]);
  assert.equal(w.split(SETTING_HEAD).length, 2); assert.match(w, /abandoned for years, once of rich means\. Small signs that fit it are welcome on the staircase itself: thick dust/); assert.match(w, /nothing changes outside the two rectangles/);
  const farm = benchAsks("farm-ground").place, g = farm.floors[0], R = framesOf(farm, g).find(x => x.bld === "barn"), x = draftFactsOf(farm, g, { part: "frame", frame: R });
  assert.equal(x.kind, kindShort({ kind: farm.buildings.find(b => b.id === "barn").kind })); assert.equal(x.means, farm.brief.means); assert.equal(x.condition, farm.brief.condition); assert.equal(draftFactsOf(farm, g, { part: "surround" }).kind, "humble farm");
  assert.deepEqual([draftFactsOf(h, "ground", { flight: h.stairs[0] }).means, draftFactsOf(h, "ground", { flight: h.stairs[0].id }).condition], ["grand", "abandoned"]);
});
t("bd-9 (review of 0.9.2) a sign is only said of what its piece holds, in every room of the sweep; broken crates and slack sacks lie flat; a left place's ground and a tended crypt's floor say nothing that contradicts them; no faith's words in the draft painter's facts", () => {
  let n = 0;
  for (const { p, tag } of BD()) for (const f of p.floors) for (const r of f.rooms) { const w = livedWords(r, f, p); if (!w) continue; n++;
    const has = (kinds, re) => f.pieces.some(x => kinds.includes(x.kind) && x.x + x.w / 2 >= r.x && x.x + x.w / 2 < r.x + r.w && x.y + x.h / 2 >= r.y && x.y + x.h / 2 < r.y + r.h && re.test(x.label)), at = `${tag} ${r.label}: ${w}`;
    if (/\bhay\b/.test(w)) assert.ok(has(["hay", "bales"], /./), at); if (/\bhay\b/.test(w) && groupOf(r) === "loft") assert.ok(has(["hay", "bales"], /\bhay\b/i), at);
    if (/spill of grain/.test(w)) assert.ok(has(["sack", "bin"], /grain|flour|wheat|barley|oats|meal/i), at); if (/\bjars\b|broken crock/.test(w)) assert.ok(has(["shelves"], /jar|crock|preserve/i), at);
    if (/the altar/.test(w)) assert.ok(has(["altar", "candle", "pegs"], /./), at); if (/on the altar|before the altar/.test(w)) assert.ok(has(["altar"], /./), at); if (/on (the|a) (scarred |scrubbed )?table/.test(w)) assert.ok(has(["table", "desk", "tablebench"], /table/i), at); if (/sacks/.test(w)) assert.ok(has(["sack"], /./), at); }
  assert.ok(n > 3000, `${n} rooms`);
  const h = (kind, label) => flatHeap({ kind, label });
  assert.deepEqual([h("crate", "the rotted, broken wreck of a crate of apples"), h("crate", "crates of crossbow bolts, the wood split and mouldy"), h("crate", "an empty, split crate"), h("bin", "the rotted, broken wreck of a feed bin"), h("barrel", "a rain barrel"), h("sack", "sacks of grain"), h("sack", "rotted, split sacks"), h("sack", "a pile of empty folded sacks"), h("sack", "a heap of loose straw"), h("table", "the rotted, broken wreck of a table")],
    ["boards", null, null, "boards", null, null, "slack", "folded", "straw", null]);
  const left = { kind: "house", brief: { condition: "abandoned" } }; assert.doesNotMatch(groundSetting(left), /trodden|mud/); assert.match(groundSetting({ kind: "house", brief: { condition: "kept" } }), /trodden patches, mud/);
  assert.doesNotMatch(settingWords({ kind: "crypt", crypt: "tended", brief: { condition: "tended" } }), /crumbs|scuffs/);
  assert.equal(kindShort({ kind: "small chapel, dressed for some faith and its signs (two rooms)" }), "small chapel");
});
t("bd-10 (review of 0.9.2) a repaint's long list of bare spots never pushes the words past the bridge's length", () => {
  const p = placeFromBrief({ kind: "crypt", size: "large", means: "grand", condition: "defiled", seed: 1 }), bare = Array.from({ length: 40 }, (_, i) => `the middle of the ${i}th stretch of empty floor by the wall`);
  for (const f of p.floors) assert.ok(paintPrompt(p, f, { bare }).length <= PROMPT_MAX, f.id);
});
/* 0.20.0: the mess of stables and barns (mess.mjs) */
const MESS_BRIEFS = [["inn", "medium"], ["inn", "large"], ["manor", "medium"], ["manor", "large"], ["farm", "small"], ["farm", "large"], ["castle", "medium"], ["keep", "small"]].flatMap(([kind, size]) => [1, 2].map(seed => ({ kind, size, means: ["humble", "comfortable", "grand"][seed], condition: "kept", seed })));
/* what lies in a place left for years (Fable review 113) */
const FALLEN = /^(?:dead leaves|splintered boards|a patch of fallen plaster|a broken chair|a smashed crock|a stove-in bucket)/;
t("ms-1 a lived-in stable or barn has hay before its stalls and something along a wall, none of it in a doorway, over a standing piece or out of its room, and it stops and slows nobody; a place left for years has only what fell in it", () => {
  const over = (a, b) => a.x < b.x + b.w - 0.01 && a.x + a.w > b.x + 0.01 && a.y < b.y + b.h - 0.01 && a.y + a.h > b.y + 0.01; let hay = 0, stalls = 0;
  for (const b of MESS_BRIEFS) { const p = placeFromBrief(b), tag = JSON.stringify(b), all = p.floors.flatMap(f => f.pieces.filter(q => q.mess)); assert.ok(all.some(q => q.kind === "spill") && all.some(q => q.kind === "clutter"), tag);
    for (const f of p.floors) { stalls += f.pieces.filter(q => q.kind === "stall").length;
      for (const m of f.pieces.filter(q => q.mess)) { hay += m.kind === "spill" && /stall/.test(m.label) ? 1 : 0; const r = f.rooms.find(q => `mess-${q.id}-` === m.id.replace(/\d+$/, "")); assert.ok(r && m.x >= r.x && m.y >= r.y && m.x + m.w <= r.x + r.w && m.y + m.h <= r.y + r.h, `${tag} ${m.id} in its room`);
        for (const o of f.openings) if (o.kind !== "window") for (const q of openingSquares(o)) assert.ok(!over(m, q), `${tag} ${m.id} in the way of ${o.label}`);
        for (const q of f.pieces) if (!q.mess && !q.on && !kindOf(q).hung && !kindOf(q).flat) assert.ok(!over(m, q), `${tag} ${m.id} (${m.label}) under ${q.label}`);
        const x = fightOf(m); assert.ok(!x.moves && x.cover == null && x.role !== "slow", `${tag} ${m.id} in a fight: ${x.role}`); }
      const with_ = paintPrompt(p, f); if (f.pieces.some(q => q.mess && q.kind === "spill" && /stall/.test(q.label))) assert.match(with_, /loose hay spilling out of some of the stalls/, tag); if (!["castle", "farm"].includes(b.kind)) assert.ok(with_.length <= PROMPT_MAX, `${tag} ${f.id}: ${with_.length}`);   /* (a castle is sent in frames: bd-6) */ } 
    const left = placeFromBrief({ ...b, condition: "abandoned" }).floors.flatMap(f => f.pieces.filter(q => q.mess)); assert.ok(left.every(q => FALLEN.test(q.label)) && !!left.length === (b.kind !== "castle"), `${tag} left for years`); }
  assert.ok(hay > stalls * 0.3 && hay < stalls * 0.65, `hay before ${hay} of ${stalls} stalls`);
});
t("ms-2 no two stalls spill alike, a brief gives the same mess twice, and nothing else is moved by it", () => {
  for (const b of MESS_BRIEFS.slice(0, 6)) { const p = placeFromBrief(b), of = q => q.floors.flatMap(f => f.pieces.filter(x => x.mess)); assert.deepEqual(of(placeFromBrief(b)), of(p));
    const fans = of(p).filter(q => q.kind === "spill").map(q => `${Math.max(q.w, q.h)},${Math.min(q.w, q.h)}`); assert.equal(new Set(fans).size, fans.length, JSON.stringify(b));
    /* (laid last: every mess piece stands after all the others of its floor) */
    for (const f of p.floors) { const i = f.pieces.findIndex(q => q.mess); if (i >= 0) assert.ok(f.pieces.slice(i).every(q => q.mess), `${JSON.stringify(b)} ${f.id}`); } }
});
/* 0.21.0 (named.mjs): two readers could not name 80 of 273 pieces from above, most because different things shared one drawing */
{ const strokes = p => { const ops = [], n = 64, g = new Proxy({}, { get: (_, k) => (...a) => { ops.push(`${String(k)}(${a.map(v => (typeof v === "number" ? v.toFixed(2) : v)).join()})`); }, set: (_, k, v) => { ops.push(`${String(k)}=${v}`); return true; } }); const done = drawNamed({ face: "s", ...p }, g, p.w * n, p.h * n, n, (() => { let q = 7; return () => (q = (q * 16807) % 2147483647) / 2147483647; })()); return done ? ops : null; };
  const every = new Map(); const gather = () => { if (every.size) return every; for (const kind of ["house", "smithy", "shop", "tavern", "mill", "tower", "keep", "castle", "inn", "manor", "farm"]) for (const size of ["small", "medium"]) for (const means of ["humble", "comfortable", "grand"]) for (const condition of ["kept", "worn"]) for (const farm of kind === "farm" ? ["mixed", "grain"] : [undefined]) {
    let pl; try { pl = placeFromBrief({ kind, size, means, condition, seed: 1, ...(farm ? { grows: farm } : {}) }); } catch { continue; } for (const f of pl.floors) for (const p of f.pieces) every.set(`${p.kind}|${p.label}`, p); } return every; };
  t("nm-1 every drawing of its own draws, stays finite, puts its canvas back, and no two of them are the same", () => {
    const seen = new Map(), used = new Set(); for (const p of gather().values()) { const it = namedPiece(p); if (!it) continue; used.add(it.key); const ops = strokes({ ...p, w: 1, h: 1 }); assert.ok(ops?.length > 8, `${p.label} draws nothing`); assert.ok(!ops.some(o => /NaN|Infinity|undefined/.test(o)), `${p.label}: a stroke that is no number`);
      assert.equal(ops.filter(o => o.startsWith("save(")).length, ops.filter(o => o.startsWith("restore(")).length, `${p.label} leaves the canvas turned`); const key = ops.join(";"), was = seen.get(key); assert.ok(!was || was === it.key, `${it.key} and ${was} share one drawing`); seen.set(key, it.key); }
    assert.ok(used.size >= 30, `only ${used.size} of ${NAMED_KEYS.length} drawings met in the places: ${NAMED_KEYS.filter(k => !used.has(k))}`); });
  t("nm-2 a pail, a crate, a sack, a wheel, a stump or a small house left with its kind's plain drawing is that very thing by its words", () => {
    const plain = { bucket: /bucket|pail/, crate: /crate|cradle/, sack: /sack/, wheel: /^$/, gear: /^$/, stump: /block|chopping stump|tree stump/, sty: /empty/, kennel: /empty/, coop: /empty/, privy: /rotted/, shelter: /^$/, garderobe: /^$/ }, bad = [];
    for (const p of gather().values()) if (plain[p.kind] && !namedPiece(p) && !plain[p.kind].test(p.label)) bad.push(`${p.kind}: ${p.label}`); assert.deepEqual(bad, []); });
  t("nm-3 a drawing holds only the beasts its words name", () => { const n = q => strokes({ w: 2, h: 2, z: 3, ...q }).length;
    assert.ok(n({ kind: "sty", label: "the hens' little fenced run, hens scratching in it" }) > n({ kind: "sty", label: "the hens' little fenced run" })); assert.ok(n({ kind: "kennel", label: "a dog pen of wooden rails, a hound asleep on the straw" }) > n({ kind: "kennel", label: "a dog pen of wooden rails, straw on its floor" }));
    assert.equal(namedPiece({ kind: "coop", label: "a small, empty timber hen coop, its door hanging and its hens long gone" })?.key, "wreckshed", "a coop left for years is no sound one with its hens gone"); assert.equal(namedPiece({ kind: "coop", label: "an empty, rotted hen coop, its roof caved in" })?.key, "wreckshed", "a rotted coop is a heap of boards"); }); }
t("ms-5 a building painted by itself keeps all of its mess: inn, manor, farm, castle", () => {
  for (const b of [{ kind: "inn", size: "medium" }, { kind: "manor", size: "medium" }, { kind: "farm", size: "large" }, { kind: "castle", size: "small" }]) {
    const p = placeFromBrief({ ...b, means: "comfortable", condition: "kept", seed: 1 }); let n = 0;
    for (const f of p.floors) { const Rs = framesOf(p, f); if (!Rs.length) continue; const seen = new Set(Rs.flatMap(R => framed(p, f, R).floor.pieces.map(q => q.id)));
      for (const q of f.pieces.filter(q => q.mess)) { n++; assert.ok(seen.has(q.id), `${b.kind} ${f.id}: ${q.id}`); } }
    assert.ok(n > 5, `${b.kind}: ${n}`); }
});
t("ms-4 0.21.0: every kind of lived-in room has mess that fits its work, off the doorways and clear of every piece; a grand room is oftener tidy than a poor one; in a place nobody lives in lies only what fell, off the doorways; one dog and one broom a building", () => {
  const over = (a, b) => a.x < b.x + b.w - 0.01 && a.x + a.w > b.x + 0.01 && a.y < b.y + b.h - 0.01 && a.y + a.h > b.y + 0.01, seen = new Set(), share = { humble: [0, 0], grand: [0, 0] }, words = new Set(Object.values(ROOM_CLUTTER).flat().map(q => q[0])), wash = /^(?:dairy|scullery)$/;
  for (const kind of ["house", "smithy", "shop", "tavern", "inn", "manor", "temple", "tower", "farm"]) for (const size of ["small", "large"]) for (const means of ["humble", "grand"]) { const b = { kind, size, means, condition: "kept", seed: 1 }, p = placeFromBrief(b), tag = JSON.stringify(b);
    for (const f of p.floors) for (const r of f.rooms) { const mine = f.pieces.filter(q => q.mess && q.id.replace(/\d+$/, "") === `mess-${r.id}-`), list = wash.test(r.kit ?? r.purpose) ? ROOM_CLUTTER.kitchen : ROOM_CLUTTER[groupOf(r)]; if (!list || f.pieces.some(q => q.kind === "stall" && over(q, r))) continue; share[means][1]++; if (mine.length) share[means][0]++;
      for (const m of mine) { if (!words.has(m.label)) continue; seen.add(groupOf(r)); assert.ok(list.some(q => q[0] === m.label), `${tag}: ${m.label} in ${r.label}`); assert.ok(m.x >= r.x && m.y >= r.y && m.x + m.w <= r.x + r.w && m.y + m.h <= r.y + r.h, `${tag} ${m.id}`);
        for (const o of f.openings) if (o.kind !== "window") for (const q of openingSquares(o)) assert.ok(!over(m, q), `${tag} ${m.label} in the way of ${o.label}`);
        for (const q of f.pieces) if (q !== m && !q.on && !kindOf(q).hung) assert.ok(!over(m, q), `${tag} ${m.label} over ${q.label}`);
        const x = fightOf(m); assert.ok(!x.moves && x.cover == null, tag); } } 
    const all = p.floors.flatMap(f => f.pieces.filter(q => q.mess)), many = (re, bld) => all.filter(q => re.test(q.label) && (bld === undefined || (q.bld ?? "") === bld)).length; assert.ok(many(/the dog's/) <= 1, `${tag}: two dogs`); for (const bld of new Set(all.map(q => q.bld ?? ""))) assert.ok(many(/^a broom/, bld) <= 1, `${tag}: brooms`);
    const old = placeFromBrief({ ...b, condition: "abandoned" }); let fell = 0; for (const f of old.floors) for (const m of f.pieces.filter(q => q.mess)) { fell++; assert.match(m.label, FALLEN, tag); for (const o of f.openings) if (o.kind !== "window") for (const q of openingSquares(o)) assert.ok(!over(m, q), `${tag} ${m.label} in the way of ${o.label}`);
      for (const q of f.pieces) if (q !== m && !q.on && !kindOf(q).hung && !kindOf(q).flat) assert.ok(!over(m, q), `${tag} ${m.label} over ${q.label}`); } assert.ok(fell > 1, `${tag}: a swept ruin`); }
  assert.ok(seen.size >= 14, [...seen].join(" ")); const of = k => share[k][0] / share[k][1]; assert.ok(of("humble") > of("grand") + 0.15 && of("humble") > 0.6, `${of("humble")} against ${of("grand")}`);
});
/* 0.20.1: the pieces two strangers could not name have a drawing each (things.mjs) */
let THINGS_SEEN = null;
const thingsSeen = () => (THINGS_SEEN ??= (() => { const by = new Map();
  for (const kind of ["house", "farm", "inn", "tavern", "shop", "smithy", "manor", "temple", "crypt", "keep", "castle", "tower"]) for (const size of ["small", "medium", "large"]) for (const means of ["humble", "comfortable", "grand"]) for (const seed of [1, 2]) {
    let pl; try { pl = placeFromBrief({ kind, size, means, condition: "kept", seed }); } catch { continue; }
    for (const f of pl.floors) for (const q of f.pieces) { const it = thingOf(q); if (it) { const a = by.get(it.key) ?? by.set(it.key, new Map()).get(it.key); if (!a.has(`${q.kind}|${q.label}`)) a.set(`${q.kind}|${q.label}`, { q, it, f, pl }); } } }
  return by; })());
const penOf = () => { const calls = []; return [calls, new Proxy({}, { get: (o, k) => (k in o ? o[k] : (...a) => { calls.push([k, ...a]); }), set: (o, k, v) => { o[k] = v; calls.push([`=${String(k)}`, v]); return true; } })]; };
const drawn = (q, it, dark = false) => { const b = thingBox(q, it, 0.1), [calls, g] = penOf(), n = 128; drawThing(b, it, g, Math.max(b.w, b.h) * n, Math.min(b.w, b.h) * n, n, () => 0.4, dark); return calls; };
t("th-1 every drawing of things.mjs is one a real place uses, draws something with sound numbers, and no two are the same drawing", () => {
  const by = thingsSeen(), shapes = new Map(); assert.deepEqual(THING_KEYS.filter(k => !by.has(k)), [], "drawings no built place uses");
  for (const [k, a] of by) for (const { q, it } of a.values()) { const c = drawn(q, it); assert.ok(c.filter(x => ["fill", "stroke", "fillRect"].includes(x[0])).length >= 5, `${k}: ${q.label}`);
    assert.ok(c.every(x => x.slice(1).every(v => typeof v !== "number" || Number.isFinite(v))) && !c.some(x => x.length > 1 && /NaN|undefined/.test(String(x[1]))), `${k}: ${q.label} has a number that is none`); }
  for (const [k, a] of by) { const { it } = [...a.values()][0], key = JSON.stringify(drawn({ kind: "x", label: "", x: 0, y: 0, w: 1, h: 1, z: 3 }, it)); assert.ok(!shapes.has(key), `${k} is drawn like ${shapes.get(key)}`); shapes.set(key, k); }
});
t("th-2 a wreck, a toppled piece and a suit of armour keep the drawings they had", () => {
  for (const q of [{ kind: "chair", label: "a broken chair" }, { kind: "statue", label: "a statue of a saint, its face smashed" }, { kind: "pegs", label: "bare pegs" }, { kind: "statue", label: "a suit of armour on a stand" }, { kind: "chair", label: "a chair", toppled: true }, { kind: "table", label: "a table" }]) assert.equal(thingOf(q), null, q.label);
  assert.equal(thingOf({ kind: "chair", label: "a chair" }).key, "chair"); assert.equal(thingOf({ kind: "pegs", label: "wall pegs with cloaks and a ring of keys" }).key, "keys");
});
t("th-3 a hung thing is drawn from its wall's face out into the room, no farther than half a square and a bit, whichever wall it hangs on", () => {
  let hung = 0; for (const a of thingsSeen().values()) for (const { q, it, f } of a.values()) if (it.hung && q.face) { hung++; const b = thingBox(q, it, 0.1), up = q.face === "n" || q.face === "s"; assert.ok(Math.abs((up ? b.h : b.w) - it.hung) < 1e-9 && it.hung <= 0.56, q.label);
    const back = { s: b.y - q.y, n: q.y + q.h - b.y - b.h, e: b.x - q.x, w: q.x + q.w - b.x - b.w }[q.face]; assert.ok(Math.abs(back - 0.1) < 1e-9, `${q.label} stands ${back} off its wall`);
    const cx = b.x + b.w / 2, cy = b.y + b.h / 2; assert.ok(f.rooms.some(r => cx > r.x - 0.01 && cx < r.x + r.w + 0.01 && cy > r.y - 0.01 && cy < r.y + r.h + 0.01), `${f.id} ${q.label} is drawn outside every room`); }
  assert.ok(hung > 15, `${hung} hung things`);
});
t("th-4 what things.mjs draws burning gives a light, and nothing burns where the fires are out", () => {
  const lit = c => c.some(x => x[0] === "=fillStyle" && x[1] === "#fff2b8");
  for (const a of thingsSeen().values()) for (const { q, it } of a.values()) { assert.ok(!lit(drawn(q, it, true)), `${q.label} burns in the dark`); if (it.key === "sconce" || it.key === "votive") assert.equal(lit(drawn(q, it)), burns(q), `${q.kind} ${q.label}`); }
});
t("th-7 a chair looks to its table or its fire", () => {
  const table = { kind: "table", x: 4, y: 0, w: 1.2, h: 8 }, at = (x, y, more) => ({ kind: "chair", label: "a chair", x, y, w: 0.6, h: 0.6, ...more });
  assert.deepEqual([at(3.2, 0.2), at(3.2, 7.2), at(5.4, 0.3), at(4.3, -0.8), at(4.3, 8.2)].map(c => chairFace(c, [table, c])), ["e", "e", "w", "s", "n"], "by the edge, a long table's end chairs too");
  assert.equal(chairFace(at(0, 0, { face: "n" }), [table]), "n", "far from any table: as placed"); assert.equal(chairFace(at(5.4, 3, { face: "e" }), [table]), "w", "at a table: to it");
  assert.equal(chairFace(at(8, 11, { part: "t" }), [{ kind: "nightstand", id: "t", x: 7.9, y: 10, w: 0.8, h: 0.8 }, { kind: "hearth", x: 11, y: 11, w: 1, h: 2 }]), "n", "to the small table it was set out with, not the fire");
  assert.equal(chairFace(at(8, 8), [{ kind: "hearth", x: 7.5, y: 10, w: 2, h: 1 }]), "s", "to its fire");
});
t("rn-6 every doorway has a floor to run through it", () => {
  const room = (id, x, y, w, h, floor, solid) => ({ id, x, y, w, h, floor, solid }), hall = room("hall", 0, 0, 6, 5, "planks"), kit = room("kit", 6, 0, 8, 5, "stone"), dairy = room("dairy", 6, 5, 4, 4, "stone"), rock = room("rock", 0, 5, 6, 4, "stone", true), F0 = { rooms: [hall, kit, dairy, rock] };
  const via = (a, b) => throughFloor(F0, { a, b })?.id ?? null;
  assert.equal(via([0, 2], [0, 3]), "hall", "an outer wall: the inside floor"); assert.equal(via([14, 2], [14, 3]), "kit"); assert.equal(via([6, 2], [6, 3]), "hall", "boards before stone, the larger room or not");
  assert.equal(via([7, 5], [8, 5]), "kit", "stone both: the larger"); assert.equal(via([2, 5], [3, 5]), "hall", "never solid masonry"); assert.equal(via([20, 2], [20, 3]), null);
  /* 0.21.2: flagstones leaving through a side wall run on a third of the doorway past it; boards, a front or back wall and stone beyond don't */
  const on = (a, b, id) => floorRunsOn(F0, { a, b }, F0.rooms.find(r => r.id === id)); assert.ok(Math.abs(on([14, 2], [14, 3], "kit") - 1 / 3) < 1e-9); assert.ok(Math.abs(on([6, 1], [6, 3], "kit") - 2 / 3) < 1e-9, "onto a boarded floor too");
  assert.equal(on([0, 2], [0, 3], "hall"), 0, "boards"); assert.equal(on([7, 0], [8, 0], "kit"), 0, "a back wall"); assert.equal(floorRunsOn({ rooms: [kit, { ...dairy, x: 14, y: 0 }] }, { a: [14, 2], b: [14, 3] }, kit), 0, "flagged on both sides");
  let n = 0; for (const [kind, size, condition] of [["house", "medium", "kept"], ["inn", "medium", "kept"], ["keep", "medium", "kept"], ["castle", "medium", "kept"], ["crypt", "small", "tended"]]) for (const f of placeFromBrief({ kind, size, means: "comfortable", condition, seed: 1, upper: 1 }).floors)
    for (const s of segments(f)) if (s.type === "door" && s.kind !== "barmkin") { n++; assert.ok(throughFloor(f, s), `${kind} ${f.id}: a doorway at ${s.a} with no floor`); }
  assert.ok(n > 60, `only ${n} doorways seen`);
});
t("th-5 the drawings change the picture only: no script but the photographer reads them", () => {
  for (const f of readdirSync(dir)) if (f.endsWith(".mjs") && f !== "render.mjs" && f !== "things.mjs") assert.ok(!/things\.mjs/.test(readFileSync(new URL(f, dir), "utf8")), f);
});
console.log(`unit: ${n} passed${SK > 1 ? ` of ${seen} (shard ${SI + 1} of ${SK})` : ""}`);
if (failed.length) { console.log(`unit: ${failed.length} failed: ${failed.join(" ")}`); process.exitCode = 1; }
