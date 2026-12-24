/* Floors (0.4.0; design doc, "The shell from a brief" rule 2 and "Build order" 5): a cellar and upper floors for a building from a brief.
   Stairs first, the same squares on both floors they join: a straight flight one square wide and three long (fifteen feet for a ten-foot
   rise), against a wall of the room it leaves from, with its foot square clear below and the square you step off onto clear above.
   - Upper floors cover the whole building (a place built in ranges, homes since 0.18.0, trades and the tavern since 0.19.0, has its own:
     ranges.mjs). The stair comes up from the main room, the hallway, the parlour or the kitchen (never a bedroom or a store) into a landing two squares wide across the floor; bedrooms (and a storeroom in a big floor) open off the landing. A second upper floor (the top
     floor) is reached by a second flight from the same landing.
   - A cellar lies under the strip of the room its steps go down from (a store, the kitchen, the main room, the hallway, the shop floor, the
     parlour or the smithy's workshop, best first), the whole width of the building; a wide one is two rooms. No windows; solid earth beyond its walls.
   Chimneys run straight up through every upper floor (Rhea's rule above all: realism). Pure logic, no Foundry globals: the unit tests run it
   over every brief and many layout numbers. The same brief always gives the same floors. */
import { ROOMS, MEANS, wallsOf } from "./brief.mjs";

export const FLIGHT = 3;   /* squares a flight runs for one floor (ten feet up) */
/* castles part 2 (slice A): a fifth level, `fourth` at 30 ft, used only by a keep (`openFloors` with `keep`) */
export const FLOOR_NAMES = { cellar: "Cellar", ground: "Ground floor", upper: "Upper floor", top: "Top floor", fourth: "Fourth floor" };
export const ELEV = { cellar: -10, ground: 0, upper: 10, top: 20, fourth: 30 };
const UP_FROM = ["living", "corridor", "shop", "parlour"];   /* where an up stair may start, best first (0.8.0, Fable review 1: never a kitchen, a service room) */
const DOWN_FROM = ["store", "kitchen", "living", "corridor", "shop", "parlour", "smithy"];   /* where cellar steps may start, best first (a smithy's coal cellar may open from the workshop) */

const r3 = v => Math.round(v * 1000) / 1000;
const k2 = (x, y) => `${x},${y}`;
const inRect = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
const roomOf = (rooms, x, y) => rooms.find(r => inRect(r, x, y));
/** A square in a band's frame: `o` "h" runs along x (t = x, c = y), "v" along y. */
const sq = (o, t, c) => (o === "h" ? [t, c] : [c, t]);
/** A one-square opening on a wall line: "h" a horizontal line at y = l from x = t, "v" a vertical one. */
const unit = (o, l, t) => (o === "h" ? { a: [t, l], b: [t + 1, l] } : { a: [l, t], b: [l, t + 1] });
/** The squares on both sides of a one-square opening. */
export const doorSquares = op => (op.a[1] === op.b[1] ? [k2(Math.min(op.a[0], op.b[0]), op.a[1] - 1), k2(Math.min(op.a[0], op.b[0]), op.a[1])] : [k2(op.a[0] - 1, Math.min(op.a[1], op.b[1])), k2(op.a[0], Math.min(op.a[1], op.b[1]))]);

/** A flight's squares, its foot (where it starts, on the lower floor) and its head (where it is left, on the upper floor). `dir` +1 rises
    towards the larger t. */
export function flight(o, c, t0, dir) {
  const ts = [0, 1, 2].map(i => t0 + i), foot = dir > 0 ? t0 - 1 : t0 + FLIGHT, head = dir > 0 ? t0 + FLIGHT : t0 - 1;
  return { o, c, t0, dir, squares: ts.map(t => sq(o, t, c)), foot: sq(o, foot, c), head: sq(o, head, c) };
}
/** The flight's box in squares and the sides its two pieces face: the stairs face their foot, the stairwell above faces its head. */
export function boxOf(f) {
  const [x, y] = f.squares[0], w = f.o === "h" ? FLIGHT : 1, h = f.o === "h" ? 1 : FLIGHT;
  const lowSide = f.o === "h" ? "w" : "n", highSide = f.o === "h" ? "e" : "s";
  return { x, y, w, h, footFace: f.dir > 0 ? lowSide : highSide, headFace: f.dir > 0 ? highSide : lowSide };
}
/** The two pieces of a flight: the stairs on the floor below, and the open stairwell with its railing on the floor above. */
export function stairPieces(f, id, lower, upper, stone) {
  const b = boxOf(f), inset = 0.04, box = { x: b.x + inset, y: b.y + inset, w: b.w - 2 * inset, h: b.h - 2 * inset };
  const up = { cellar: "the ground floor", ground: "the upper floor", upper: "the top floor", top: "the fourth floor" }[lower];
  const down = { ground: "the cellar", upper: "the ground floor", top: "the upper floor", fourth: "the top floor" }[upper];
  return [
    { id: `${id}-up`, kind: "stairs", label: `${stone ? "a flight of stone steps" : "a wooden staircase"} going up to ${up}`, ...box, z: 9, color: stone ? "#8a847a" : "#7b5634", face: b.footFace, stair: id, floor: lower, keep: true },
    { id: `${id}-down`, kind: "stairwell", label: `the open stairwell of the ${stone ? "steps" : "stairs"} down to ${down}, with a railing`, ...box, z: 3, color: stone ? "#5d5850" : "#5a3c22", face: b.headFace, stair: id, floor: upper, keep: true }
  ];
}

/** The squares just inside floor `floor`'s windows. */
export function windowSquares(floor) {
  const out = new Set();
  for (const op of floor.openings) if (op.kind === "window") for (const s of doorSquares(op)) out.add(s);
  return out;
}
/** Takes off floor `floor` every window a flight's squares stand against: a flight is never built across a window (Rhea, 2026-12-15, on
    the sample farm: the farmhouse's stairs ran across a front window and looked wrong). Flights prefer a wall with no window
    (`upCandidates`); where none is left, the window behind the steps is not made. */
export function clearWindows(floor, f) {
  const on = new Set(f.squares.map(p => k2(...p)));
  floor.openings = floor.openings.filter(op => op.kind !== "window" || !doorSquares(op).some(s => on.has(s)));
}

/** Squares on the ground floor nothing new may cover: both sides of every door, and the hearth's reserved wall. Windows are not blocked
    (keeping stairs off windows outright left no room in a third of the houses): a flight along a window costs in `upCandidates`, and the
    window behind a chosen flight is taken off (`clearWindows`). */
export function blockedOn(floor, reserved = []) {
  const out = new Set();
  for (const op of floor.openings) if (op.kind !== "window") for (const s of doorSquares(op)) out.add(s);
  for (const z of reserved) for (let t = z.t0; t < z.t1; t++) for (const s of doorSquares(unit(z.o, z.l, t))) out.add(s);
  for (const p of floor.pieces ?? []) for (let x = Math.floor(p.x); x < p.x + p.w - 0.02; x++) for (let y = Math.floor(p.y); y < p.y + p.h - 0.02; y++) out.add(k2(x, y));
  return out;
}

/** Whether row (o "h") or column (o "v") c of room r is a shop floor's back wall, opposite its front door, where the counter and the
    shopkeeper's stool stand (the first test run put the stairs there in a fifth of the shops, and the stool found no place). */
function counterWall(ground, r, o, c) {
  if (r.purpose !== "shop") return false;
  const fd = ground.openings.find(op => op.kind === "door" && op.front && (op.a[1] === op.b[1] ? op.a[1] === r.y || op.a[1] === r.y + r.h : op.a[0] === r.x || op.a[0] === r.x + r.w)
    && (op.a[1] === op.b[1] ? Math.min(op.a[0], op.b[0]) >= r.x && Math.max(op.a[0], op.b[0]) <= r.x + r.w : Math.min(op.a[1], op.b[1]) >= r.y && Math.max(op.a[1], op.b[1]) <= r.y + r.h));
  if (!fd) return false;
  if (fd.a[1] === fd.b[1]) return o === "h" && c === (fd.a[1] === r.y ? r.y + r.h - 1 : r.y);
  return o === "v" && c === (fd.a[0] === r.x ? r.x + r.w - 1 : r.x);
}

/** The building's footprint on the ground floor: { x, y, w, h }. */
const footprintOf = floor => { const x0 = Math.min(...floor.rooms.map(r => r.x)), y0 = Math.min(...floor.rooms.map(r => r.y));
  return { x: x0, y: y0, w: Math.max(...floor.rooms.map(r => r.x + r.w)) - x0, h: Math.max(...floor.rooms.map(r => r.y + r.h)) - y0 }; };

/** Splits a side of the landing (`len` long, `depth` deep) into rooms each about a bedroom's size, never narrower than 4 nor more than twice
    as long as wide. Returns the widths, or null. */
function splitSide(len, depth, area = 30) {
  let best = null;
  for (let k = 1; k <= Math.floor(len / 3); k++) {
    const base = Math.floor(len / k), extra = len % k, ws = Array.from({ length: k }, (_, i) => base + (i < extra ? 1 : 0));
    if (ws.some(w => w < 3 || Math.max(w, depth) / Math.min(w, depth) > 2 + 1e-9)) continue;
    const s = ws.reduce((a, w) => a + Math.abs(w * depth - area) / area, 0) / k + (ws.some(w => w < 4) ? 1 : 0);
    if (!best || s < best.s) best = { s, ws };
  }
  return best?.ws ?? null;
}

/** Doors from the landing into each side room: one each, on the shared wall, its landing square and room square clear of every stair. */
function landingDoors(rooms, hall, o, blocked, rand, shared = { used: new Set(), ends: new Set() }) {
  const ops = [], { used, ends } = shared;
  for (const r of rooms) {
    if (r === hall) continue;
    /* the shared wall line and its run along t */
    const [rt0, rt1, rc0, rc1] = o === "h" ? [r.x, r.x + r.w, r.y, r.y + r.h] : [r.y, r.y + r.h, r.x, r.x + r.w];
    const hc0 = o === "h" ? hall.y : hall.x, hc1 = hc0 + 2, l = rc1 === hc0 ? hc0 : rc0 === hc1 ? hc1 : null;
    if (l == null) return null;
    const aim = rand() < 0.5 ? 0.2 : 0.8, tries = [];
    for (let t = rt0; t < rt1; t++) {
      /* a square from the corner where the wall is long enough, unless the stairs leave no other place */
      const corner = rt1 - rt0 >= 3 && (t === rt0 || t === rt1 - 1);
      const u = unit(o, l, t), sqs = doorSquares(u), [pa, pb] = [k2(...u.a), k2(...u.b)];
      if (sqs.some(s => blocked.has(s) || used.has(s)) || ends.has(pa) || ends.has(pb)) continue;
      tries.push({ t, u, sqs, s: Math.abs((t + 0.5 - rt0) / (rt1 - rt0) - aim) + rand() * 0.05 + (corner ? 10 : 0) });
    }
    tries.sort((a, b) => a.s - b.s); const pick = tries[0]; if (!pick) return null;
    ops.push({ kind: "door", ...pick.u, label: `the door between ${hall.label} and ${r.label}` });
    for (const s of pick.sqs) used.add(s); ends.add(k2(...pick.u.a)); ends.add(k2(...pick.u.b));
  }
  return ops;
}

/** Windows on an upper or top floor: one square each, outside walls only, by the room's class and the owner's means, never at an end square,
    never on a chimney's stretch (`reserved`). */
export function upperWindows(rooms, means, reserved, doors, avoid = new Set()) {   /* avoid: squares a flight stands on (Fable review 7) */
  const out = [];
  const inAny = (x, y) => rooms.some(r => inRect(r, x, y));
  const doorEnds = new Set(doors.flatMap(d => [k2(...d.a), k2(...d.b)]));
  const res = (o, l, t) => reserved.some(z => z.o === o && z.l === l && t >= z.t0 && t < z.t1);
  for (const r of rooms) {
    /* an upstairs storeroom gets a window too (a loft under the eaves is lit, and a smithy's upper floor may be all storerooms) */
    const rate = ROOMS[r.purpose]?.windows || (r.purpose === "store" ? 1 : 0); if (!rate) continue;
    let want = Math.max(1, ROOMS[r.purpose]?.minWindows ?? 0, Math.round(rate * (MEANS[means]?.windows ?? 1) * r.w * r.h / 100));
    const want0 = want;
    const walls = [
      { o: "h", l: r.y, t0: r.x, t1: r.x + r.w, out: t => !inAny(t, r.y - 1) },
      { o: "h", l: r.y + r.h, t0: r.x, t1: r.x + r.w, out: t => !inAny(t, r.y + r.h) },
      { o: "v", l: r.x, t0: r.y, t1: r.y + r.h, out: t => !inAny(r.x - 1, t) },
      { o: "v", l: r.x + r.w, t0: r.y, t1: r.y + r.h, out: t => !inAny(r.x + r.w, t) }
    ].map(s => ({ ...s, free: [...Array(s.t1 - s.t0)].map((_, i) => s.t0 + i).filter(t => (t > s.t0 && t < s.t1 - 1 || (r.purpose === "corridor" && s.t1 - s.t0 === 2)) && s.out(t) && !res(s.o, s.l, t) && !doorSquares(unit(s.o, s.l, t)).some(k => avoid.has(k))) }));
    const sides = walls.filter(s => s.free.length);   /* Fable review 5: a landing's light is its end window */
    sides.sort((a, b) => b.free.length - a.free.length);
    /* Fable review 6 (a long landing's one window went on its long wall, where the flight then stood, and was taken off): a landing's end walls
       first, where no flight runs */
    if (r.purpose === "corridor") sides.sort((a, b) => (a.t1 - a.t0) - (b.t1 - b.t0));
    const lit = new Set();
    for (const [pass, s] of [...sides.map(x => [0, x]), ...sides.map(x => [1, x])]) {
      if (want <= 0) break;
      /* Fable review 6 (a mill floor's three windows all in one row on one wall): three or more are spread, at most half on a wall at
         first, then any still wanted wherever there is wall */
      if (pass === 1 && lit.has(s)) continue;
      const k = Math.min(want, Math.max(1, Math.ceil(s.free.length / 3)), pass === 0 && want0 >= 3 ? Math.ceil(want0 / 2) : want);
      for (let i = 1; i <= k && want > 0; i++) {
        const t = s.free[Math.floor(i * s.free.length / (k + 1))], u = unit(s.o, s.l, t);
        /* never touching another window end to end (Fable review 1: two windows side by side read as one wide one) */
        if (doorEnds.has(k2(...u.a)) || doorEnds.has(k2(...u.b)) || out.some(w => [w.a, w.b].some(e => [u.a, u.b].some(f => k2(...e) === k2(...f))))) continue;
        out.push({ kind: "window", ...u }); want--; lit.add(s);
      }
    }
    /* Fable review 9 (a guest room over the dining room's fire wall left with no window): a room with none takes one at an end of a fire
       wall's kept stretch, clear of the chimney in its middle, at the room's corner if need be */
    if (want === want0) for (const s of walls) {
      const ends = [...Array(s.t1 - s.t0)].map((_, i) => s.t0 + i).filter(t => s.out(t) && reserved.some(z => z.o === s.o && z.l === s.l && (t === z.t0 || t === z.t1 - 1))
        && !doorSquares(unit(s.o, s.l, t)).some(k => avoid.has(k)));
      const t = ends.find(t => { const u = unit(s.o, s.l, t); return !doorEnds.has(k2(...u.a)) && !doorEnds.has(k2(...u.b)) && !out.some(w => [w.a, w.b].some(e => [u.a, u.b].some(f => k2(...e) === k2(...f)))); });
      if (t !== undefined) { out.push({ kind: "window", ...unit(s.o, s.l, t) }); break; }
    }
  }
  return out;
}

/** Lays out one upper floor on footprint U with its landing band (o, c0) and the stairs that arrive (`arrive`) and leave (`leave`). */
/** The kinds of upstairs store, each once in a building (0.8.3, Fable review 10: a top floor that copied the upper one's box rooms, its shelves,
    rolled rugs and broken chairs again): the linen store first, then the garret's lofts. */
const STORE_KITS = { below: ["linenstore", "lumber"], upper: ["linenstore", "lumber", "garret", "dryloft"], top: ["garret", "dryloft", "lumber", "linenstore"] };
const STORE_WORDS = { garret: "the garret", dryloft: "the drying loft", lumber: "the lumber room" };

/** Whether room r's outside wall carries a chimney's stretch from the ground floor (`reserved`: the hearth walls, brief.mjs): the stack
    rises past it, so it is the room the flue warms (0.8.3, Fable review 10). */
export function onFlue(r, reserved, rooms) {
  const inAny = (x, y) => rooms.some(q => q !== r && inRect(q, x, y));
  return reserved.some(z => {
    const lines = z.o === "h" ? [[r.y, r.x, r.x + r.w, t => !inAny(t, r.y - 1)], [r.y + r.h, r.x, r.x + r.w, t => !inAny(t, r.y + r.h)]]
      : [[r.x, r.y, r.y + r.h, t => !inAny(r.x - 1, t)], [r.x + r.w, r.y, r.y + r.h, t => !inAny(r.x + r.w, t)]];
    return lines.some(([l, t0, t1, out]) => l === z.l && Math.max(t0, z.t0) < Math.min(t1, z.t1) && out(Math.max(t0, z.t0)));
  });
}

/** 0.8.3 (Fable review 10: a side of the landing twelve squares deep cut into rooms as big as a room and a box room behind each): a side ten
    squares deep or more is crossed by a passage off the landing, square to it and two wide, open to it by a two-square archway, its rooms
    either side of it. Returns { passage, rooms, arches } or null when no place for it keeps clear of the stairs. */
function crossPassage(id, o, a0, a1, s0, s1, onLanding, blocked, area, rect) {
  const L = a1 - a0, best = [];
  for (let p0 = a0 + 4; p0 + 2 <= a1 - 4; p0++) {
    /* the archway: on the landing's side wall line, at t p0 and p0 + 1; its squares both sides clear of the stairs */
    const l = onLanding, side = l === s0 ? 1 : -1;
    const sqs = [p0, p0 + 1].flatMap(t => (o === "h" ? [[t, l - (side > 0 ? 1 : 0)], [t, l - (side > 0 ? 0 : 1)]] : [[l - (side > 0 ? 1 : 0), t], [l - (side > 0 ? 0 : 1), t]]));
    if (sqs.some(q => blocked.has(k2(...q)))) continue;
    best.push({ p0, s: Math.abs(p0 + 1 - (a0 + a1) / 2) });
  }
  best.sort((a, b) => a.s - b.s);
  const o2 = o === "h" ? "v" : "h";
  for (const { p0 } of best) {
    const rooms = [];
    let ok = true;
    for (const [ta, tb] of [[a0, p0], [p0 + 2, a1]]) {
      const ws = splitSide(s1 - s0, tb - ta, area); if (!ws) { ok = false; break; }
      let sa = s0; for (const w of ws) { rooms.push(rect(ta, tb, sa, sa + w)); sa += w; }
    }
    if (!ok) continue;
    const passage = { id: id === "top" ? "top-passage" : "passage", purpose: "corridor", zone: "corridor", label: id === "top" ? "the top passage" : "the passage", ...rect(p0, p0 + 2, s0, s1), floor: "planks" };
    const unitL = (t) => (o === "h" ? { a: [t, onLanding], b: [t + 1, onLanding] } : { a: [onLanding, t], b: [onLanding, t + 1] });
    const arches = [p0, p0 + 1].map(t => ({ kind: "gap", ...unitL(t), arch: true, pair: `${passage.id}-arch`, label: `the open archway between ${id === "top" ? "the top landing" : "the landing"} and ${passage.label}` }));
    return { passage, rooms, arches, o2, L };
  }
  return null;
}

/** Lays out one upper floor on footprint U with its landing band (o, c0) and the stairs that arrive (`arrive`) and leave (`leave`). */
export function upperFloor(id, U, o, c0, arrive, leave, { means, purposes, rand, reserved, upWord, upKit, master, farm, staff, from = 0, frontAt, had = new Set() }) {
  const [a0, a1, u0, u1] = o === "h" ? [U.x, U.x + U.w, U.y, U.y + U.h] : [U.y, U.y + U.h, U.x, U.x + U.w];
  const rect = (t0, t1, s0, s1) => (o === "h" ? { x: t0, y: s0, w: t1 - t0, h: s1 - s0 } : { x: s0, y: t0, w: s1 - s0, h: t1 - t0 });
  const hall = { id: id === "top" ? "top-landing" : "landing", purpose: "corridor", zone: "corridor", label: id === "top" ? "the top landing" : "the landing", ...rect(a0, a1, c0, c0 + 2), floor: "planks" };
  const rooms = [hall], word = id === "top" ? "top-floor" : "upstairs";
  /* 0.8.3: a family's own house (not an inn's guest rooms, a manor's chambers) */
  const family = !upWord && !master && !(upKit && upKit !== "bedroom"), garret = family && id === "top";
  /* the stairs' squares: none may hold a door's or an archway's square */
  const blocked = new Set([...arrive.squares, arrive.head, ...(leave ? [...leave.squares, leave.foot] : [])].map(p => k2(...p)));
  const sideRooms = [], crosses = [];
  for (const [s0, s1] of [[u0, c0], [c0 + 2, u1]]) {
    const d = s1 - s0; if (d <= 0) continue;
    /* a manor's rooms upstairs are fewer and larger (Fable review 1: "8 to 10 identical cells") */
    const area = master ? 42 : 30;
    /* not a farmhouse's: it sleeps its hands in one long room off the landing (Fable review 4), which a passage would cut into cells too
       small for their cots (0.8.3 live test: a medium humble farm left three cots and a child's bed out) */
    const x = d >= 10 && a1 - a0 >= 10 && !farm ? crossPassage(id, o, a0, a1, s0, s1, s0 === c0 + 2 ? s0 : s1, blocked, area, rect) : null;
    /* a second passage on the same floor (both sides deep) is its own room: its own id, words and archway pair (review of 0.8.3) */
    if (x && crosses.length) { const was = x.passage.id; x.passage.id = `${was}-2`; x.passage.label = x.passage.label.replace(/^the /, "the second ");
      for (const g of x.arches) { g.pair = `${x.passage.id}-arch`; g.label = g.label.replace(/ and the (top )?passage$/, ` and ${x.passage.label}`); } }
    if (x) { crosses.push(x); rooms.push(x.passage); sideRooms.push(...x.rooms); continue; }
    const ws = splitSide(a1 - a0, d, area); if (!ws) return null;
    let t = a0; for (const w of ws) { sideRooms.push(rect(t, t + w, s0, s1)); t += w; }
  }
  const flue = r => family && onFlue(r, reserved, [hall, ...sideRooms, ...crosses.map(x => x.passage)]);
  /* purposes: a storeroom where a room is too small for a bed, and one storeroom in a floor of four rooms or more; the rest are bedrooms */
  /* a room a bed, the chest at its foot and their clear floor can't fit (a 3-wide room was tried: the chest found no place; so a smithy's
     narrow upper floor over its house end is a loft of storerooms) */
  const small = r => r.w * r.h < 20 || Math.min(r.w, r.h) < 4;
  const order = [...sideRooms].sort((p, q) => p.w * p.h - q.w * q.h);
  const storeAt = new Set(sideRooms.filter(small));
  /* Fable review 8 (a large manor's lumber room in the middle of the front, over the hall): of the smallest rooms, the one farthest from
     the front door below, on the back row */
  /* 0.8.3 (Fable review 10: the chimney warmed a box room and no bedroom had a fire): never the room the flue rises past, where another will do */
  const away = r => (frontAt ? Math.hypot(r.x + r.w / 2 - frontAt[0], r.y + r.h / 2 - frontAt[1]) : 0) - (flue(r) ? 100 : 0);
  if (sideRooms.length >= 4 && !storeAt.size && !garret) storeAt.add(order.filter(r => r.w * r.h <= order[0].w * order[0].h * 1.25).sort((p, q) => away(q) - away(p))[0]);
  if (purposes === "shop" && !storeAt.size && sideRooms.length >= 2) storeAt.add(order[0]);   /* the shop's stock upstairs */
  /* 0.8.3 (Fable review 10: a top floor that copied the upper one, a second children's room and four box rooms): a family's top floor is its
     garret under the roof, lofts for what the house keeps; a household of comfortable means or better with no servants' room below gives
     one of them, the one the flue warms where it can, to the maid */
  let maidAt = null;
  if (garret) {
    for (const r of sideRooms) storeAt.add(r);
    if (means !== "humble" && !had.has("servants") && !farm) {
      maidAt = [...sideRooms].filter(r => !small(r)).sort((p, q) => (flue(q) ? 1 : 0) - (flue(p) ? 1 : 0) || p.w * p.h - q.w * q.h)[0] ?? null;
      if (maidAt) storeAt.delete(maidAt);
    }
  }
  let nb = from, ns = 0;   /* Fable review 4: a second floor of guest rooms numbers on from the first's (no two "first guest rooms") */
  const nb0 = sideRooms.filter(r => !storeAt.has(r)).length;
  const ORD = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth", "nineteenth", "twentieth"];
  /* 0.8.0 (Fable review 1): a manor's biggest bedroom on its first upper floor is the master bedchamber */
  /* 0.8.4 (V82-4: the master's fireplace brought its own stack, starting upstairs with nothing under it): the biggest bedroom a ground-floor
     stack rises past, where there is one, so its fireplace shares that flue (furnish.mjs masterbed); else the biggest */
  const onStackHere = r => onFlue(r, reserved, [hall, ...sideRooms, ...crosses.map(x => x.passage)]);
  const masterAt = master && id === "upper" ? [...sideRooms].filter(r => !storeAt.has(r) && r !== maidAt).sort((p, q) => (onStackHere(q) ? 1 : 0) - (onStackHere(p) ? 1 : 0) || q.w * q.h - p.w * p.h)[0] : null;
  /* Fable review 2 (a farmhouse's two 60-by-35-foot bedrooms, one bed each): a family's first big upstairs room is the children's room */
  /* a farm family has children, whatever the rooms' size; Fable review 4 (a 60-by-35-foot room for four small beds): a farmhouse's is the
     biggest bedroom of 45 squares or less, else its smallest */
  /* 0.8.3: one children's room and one farmhands' room in a house, whatever its floors */
  const kidsOk = r => !storeAt.has(r) && r !== masterAt && r !== maidAt, area = r => r.w * r.h;
  const kidsAt = upWord || (upKit && upKit !== "bedroom") || had.has("children") ? null : farm
    ? ([...sideRooms].filter(r => kidsOk(r) && area(r) >= 20 && area(r) <= 45).sort((p, q) => area(q) - area(p))[0] ?? [...sideRooms].filter(r => kidsOk(r) && area(r) >= 20).sort((p, q) => area(p) - area(q))[0] ?? null)
    : [...sideRooms].sort((p, q) => area(q) - area(p)).find(r => kidsOk(r) && area(r) >= (crosses.length ? 30 : 60)) ?? null;
  /* Fable review 3: a farmhouse's second big upstairs room sleeps the farmhands */
  /* Fable review 4: and in a farmhouse of four bedrooms or more upstairs the biggest of the rest, whatever its size (a large farm's hands) */
  const handsAt = farm && kidsAt && !had.has("farmhands") ? [...sideRooms].sort((p, q) => q.w * q.h - p.w * p.h).find(r => !storeAt.has(r) && r !== masterAt && r !== kidsAt && r !== maidAt && (r.w * r.h >= (crosses.length ? 30 : 60) || nb0 >= 4)) : null;
  /* Fable review 7 (a one-cow farm's upstairs of three furnished bedrooms and a children's room): a humble farmhouse sleeps its family in one
     bedroom upstairs besides the children's; the other rooms are its lofts for apples, wool and seed (storerooms) */
  /* (0.8.3: the bedroom it keeps is the one the flue warms, where it can) */
  if (farm && means === "humble") for (const r of sideRooms.filter(q => !storeAt.has(q) && q !== kidsAt && q !== handsAt && q !== masterAt).sort((p, q) => (flue(q) ? 1 : 0) - (flue(p) ? 1 : 0) || area(q) - area(p)).slice(1)) storeAt.add(r);
  const ns0 = storeAt.size, nb1 = sideRooms.filter(r => !storeAt.has(r)).length - (masterAt ? 1 : 0) - (kidsAt ? 1 : 0) - (handsAt ? 1 : 0) - (maidAt ? 1 : 0);
  /* a floor with a garret above leaves the garret's lofts to it: its own stores are the linen store and the lumber room, then more linen
     stores (0.8.3 sweep: a large humble farm's upper floor took all four kinds and its garret was seven bedrooms) */
  const kitsUsed = new Set(had), below = id !== "top" && !!leave, storeKit = () => { const k = (below ? STORE_KITS.below : STORE_KITS[id === "top" ? "top" : "upper"]).find(x => !kitsUsed.has(x)) ?? (below ? "linenstore" : STORE_KITS.top[(again++) % STORE_KITS.top.length]); kitsUsed.add(k); return k; };
  let again = 0;
  for (const r of sideRooms) {
    if (r === maidAt) { rooms.push({ id: `${id}-maid`, purpose: "bedroom", kit: "maid", zone: "private", label: "the maid's garret", ...r, floor: "planks" }); continue; }
    if (r === handsAt) { rooms.push({ id: `${id}-hands`, purpose: "bedroom", kit: "farmhands", zone: "private", label: "the farmhands' room", ...r, floor: "planks" }); continue; }
    if (r === kidsAt) { rooms.push({ id: `${id}-children`, purpose: "bedroom", kit: "children", zone: "private", label: "the children's room", ...r, floor: "planks" }); continue; }
    if (r === masterAt) { rooms.push({ id: `${id}-master`, purpose: "bedroom", kit: "masterbed", zone: "private", label: "the master bedchamber", ...r, floor: "planks" }); continue; }
    /* 0.8.3: a garret with more rooms than the house has kinds of loft sleeps someone in the rest (an older child, a grandparent) */
    /* one garret bedroom at most: more lofts after it, each kind again in turn (a large house's top floor of nine rooms) */
    if (garret && storeAt.has(r) && !STORE_KITS.top.some(k => !kitsUsed.has(k)) && !small(r) && !rooms.some(q => q.id === `${id}-garret-bedroom`)) { rooms.push({ id: `${id}-garret-bedroom`, purpose: "bedroom", garret: true, zone: "private", label: "the garret bedroom", ...r, floor: "planks" }); nb++; continue; }
    const store = storeAt.has(r), n = store ? ns++ : nb++, many = store ? ns0 > 1 : nb1 + from > 1;
    /* an inn's bedrooms upstairs are its guest rooms (0.8.0, `upWord`) */
    const what = store ? "storeroom" : upWord ?? "bedroom";
    let label = `the ${many ? `${ORD[n] ?? `number ${n + 1}`} ` : ""}${upWord && !store ? "" : `${word} `}${what}`;
    /* an upstairs storeroom holds linen and trunks, not the kitchen's food (Fable review 1); a shop's is its stock */
    /* Fable review 2 (an inn of 18 guest rooms and one staff bed): an inn's top storeroom is the maids' room */
    /* Fable review 3: a small manor with no servants' room below gives them its upstairs storeroom */
    if (store && staff && id === "upper" && !rooms.some(q => q.kit === "servants")) { rooms.push({ id: `${id}-servants`, purpose: "bedroom", kit: "servants", zone: "private", label: "the servants' room", ...r, floor: "planks" }); continue; }
    if (store && upWord && (id === "top" || !leave) && !rooms.some(q => q.kit === "servants")) { rooms.push({ id: `${id}-maids`, purpose: "bedroom", kit: "servants", zone: "private", label: "the maids' room", ...r, floor: "planks" }); continue; }
    /* 0.8.3: a family's stores each a different kind, once in the house (the linen store, then the garret's lofts) */
    const kit = store ? (purposes === "shop" ? null : family ? storeKit() : "linenstore") : upKit && upKit !== "bedroom" ? upKit : null;
    if (store && STORE_WORDS[kit]) label = STORE_WORDS[kit];
    let rid = `${id}-${STORE_WORDS[kit] ? kit : what.replace(/ /g, "-")}${many && !STORE_WORDS[kit] ? `-${n + 1}` : ""}`;
    if (rooms.some(q => q.id === rid)) { rid = `${rid}-${n + 1}`; if (STORE_WORDS[kit]) label = `${label} at the ${["back", "far end", "side"][n % 3]}`; }
    rooms.push({ id: rid, purpose: store ? "store" : "bedroom", ...(kit ? { kit } : {}), zone: store ? "service" : "private", label, ...r, floor: "planks" });
  }
  /* doors: each room off the landing opens onto it, each room off a passage onto that passage; the archways' squares are kept clear */
  const shared = { used: new Set(), ends: new Set() };
  for (const x of crosses) for (const g of x.arches) { for (const q of doorSquares(g)) shared.used.add(q); shared.ends.add(k2(...g.a)); shared.ends.add(k2(...g.b)); }
  const inSide = (r, x) => x.rooms.some(q => q.x === r.x && q.y === r.y && q.w === r.w && q.h === r.h);
  const offHall = rooms.filter(r => r !== hall && !crosses.some(x => r === x.passage || inSide(r, x)));
  const doors = landingDoors([hall, ...offHall], hall, o, blocked, rand, shared); if (!doors) return null;
  for (const x of crosses) {
    const mine = rooms.filter(r => inSide(r, x)), dx = landingDoors([x.passage, ...mine], x.passage, x.o2, blocked, rand, shared); if (!dx) return null;
    doors.push(...dx, ...x.arches);
  }
  /* Fable review 7 (a farmhouse's 60-by-30-foot children's room off a landing at the wall): a bedroom ten squares deep or more keeps the
     near part (about 45 squares) and its far end is a box room, reached through it */
  /* 0.8.3 (Fable review 10: box rooms as big as the children's room): the box room is the small part, three or four squares deep */
  for (const r of rooms.filter(q => q.purpose === "bedroom" && !q.garret && !["farmhands", "servants", "masterbed", "maid"].includes(q.kit) && offHall.includes(q))) {
    const [t0, t1, s0, s1] = o === "h" ? [r.x, r.x + r.w, r.y, r.y + r.h] : [r.y, r.y + r.h, r.x, r.x + r.w], d = s1 - s0, w = t1 - t0;
    if (d < 10 || d * w <= 50) continue;
    const dn = d - Math.min(4, Math.max(3, Math.floor(d / 3))), after = s0 === c0 + 2, l = after ? s0 + dn : s1 - dn;
    const near = after ? rect(t0, t1, s0, l) : rect(t0, t1, l, s1), far = after ? rect(t0, t1, l, s1) : rect(t0, t1, s0, l);
    Object.assign(r, near);
    const bk = family ? storeKit() : "linenstore";
    rooms.push({ id: `${r.id}-box`, purpose: "store", kit: bk, zone: "service", label: `the box room off ${r.label}`, ...far, floor: "planks" });
    doors.push({ kind: "door", ...unit(o, l, Math.floor((t0 + t1) / 2)), label: `the door between ${r.label} and its box room` });
  }
  const windows = upperWindows(rooms, means, reserved, doors);
  return { id, name: FLOOR_NAMES[id], elev: ELEV[id], height: 10, outside: "below", rooms, walls: wallsOf(rooms), openings: [...doors, ...windows], pieces: [], lights: [] };
}

/** Every way to set the landing and the up stair on ground floor `ground` for footprint U, best first. */
export function upCandidates(ground, U, blocked, fromRooms, rand) {
  const out = [], wins = windowSquares(ground);
  for (const o of ["h", "v"]) {
    const [a0, a1, u0, u1] = o === "h" ? [U.x, U.x + U.w, U.y, U.y + U.h] : [U.y, U.y + U.h, U.x, U.x + U.w];
    for (let c0 = u0; c0 + 2 <= u1; c0++) {
      const dA = c0 - u0, dB = u1 - (c0 + 2);
      if ((dA && dA < 3) || (dB && dB < 3) || (!dA && !dB)) continue;
      for (const c of [c0, c0 + 1]) for (let t0 = a0; t0 + FLIGHT <= a1; t0++) for (const dir of [1, -1]) {
        const f = flight(o, c, t0, dir), [hx, hy] = f.head;
        if (!(o === "h" ? hx >= a0 && hx < a1 : hy >= a0 && hy < a1)) continue;
        const below = [...f.squares, f.foot], r = roomOf(ground.rooms, ...f.foot);
        if (!r || !fromRooms.includes(r.purpose) || counterWall(ground, r, o, c) || !below.every(p => roomOf(ground.rooms, ...p) === r) || below.some(p => blocked.has(k2(...p)))) continue;
        /* against a wall of that room: its row (or column) is the room's first or last */
        const edge = o === "h" ? (c === r.y || c === r.y + r.h - 1) : (c === r.x || c === r.x + r.w - 1); if (!edge) continue;
        const depthPen = [dA, dB].reduce((a, d) => a + (d === 3 ? 2 : d > 7 ? d - 7 : 0), 0);
        const t = o === "h" ? [r.x, r.x + r.w] : [r.y, r.y + r.h], corner = Math.min(t0 - t[0], t[1] - (t0 + FLIGHT));
        const winPen = f.squares.some(p => wins.has(k2(...p))) ? 2.5 : 0;
        out.push({ o, c0, f, room: r, s: fromRooms.indexOf(r.purpose) * 3 + depthPen + winPen + Math.min(corner, 3) * 0.3 + rand() * 0.5 });
      }
    }
  }
  return out.sort((a, b) => a.s - b.s);
}

/** Adds the floors a brief asks for (`upper` 0 to 2, `cellar`) to a shell from a brief; returns the shell, or throws in plain words when
    the building has no room for them. `reserved`: the ground floor's hearth and forge walls (brief.mjs), kept free of windows above too. */
export function addFloors(shell, brief, { reserved = [], rand, upWord, upFrom, upKit, master }) {
  const ground = shell.floors[0], up = Math.max(0, Math.min(2, Math.round(Number(brief.upper) || 0))), stone = true;
  shell.stairs ??= [];
  const blocked = blockedOn(ground, reserved);
  if (up > 0) {
    const from = upFrom ?? UP_FROM, outer = reserved.filter(z => z.room), U = footprintOf(ground);
    let made = null;
    for (const cand of upCandidates(ground, U, blocked, from, rand).slice(0, 200)) {
      const { o, c0, f } = cand, floors = [];
      /* the second flight, to the top floor: in the landing's same row, clear of the first's squares and head */
      let f2 = null;
      if (up > 1) {
        const [a0, a1] = o === "h" ? [U.x, U.x + U.w] : [U.y, U.y + U.h], taken = new Set([...f.squares, f.head].map(p => k2(...p)));
        const opts = [];
        for (let t0 = a0; t0 + FLIGHT <= a1; t0++) for (const dir of [1, -1]) {
          const g = flight(o, f.c, t0, dir), [hx, hy] = g.head, [fx, fy] = g.foot, inA = v => v >= a0 && v < a1;
          if (!(o === "h" ? inA(hx) && inA(fx) : inA(hy) && inA(fy)) || [...g.squares, g.foot, g.head].some(p => taken.has(k2(...p)))) continue;
          /* near the first, so the two flights read as one stairway (Fable review 1: a three-storey inn's two flights stood at opposite ends) */
          opts.push({ g, s: Math.abs(t0 - f.t0) + rand() * 0.2 });
        }
        f2 = opts.sort((a, b) => a.s - b.s)[0]?.g; if (!f2) continue;
      }
      const ctx = { means: brief.means, purposes: brief.kind, rand, reserved: outer, upWord, upKit, master, farm: brief.farm, staff: master && !ground.rooms.some(r => r.kit === "servants"), had: new Set(ground.rooms.map(r => r.kit).filter(Boolean)), frontAt: (fd0 => fd0 && [(fd0.a[0] + fd0.b[0]) / 2, (fd0.a[1] + fd0.b[1]) / 2])(ground.openings.find(op => op.kind === "door" && op.front)) };
      const u1 = upperFloor("upper", U, o, c0, f, f2, ctx); if (!u1) continue;
      floors.push(u1);
      if (f2) { const t = upperFloor("top", U, o, c0, f2, null, { ...ctx, from: upWord ? u1.rooms.filter(r => r.purpose === "bedroom" && r.kit !== "servants").length : 0,
        /* 0.8.3: the kinds of room a house has once, already on the floor below */
        had: new Set([...ground.rooms, ...u1.rooms].map(r => r.kit ?? (r.purpose === "store" && u1.rooms.includes(r) ? "linenstore" : null)).filter(Boolean)) }); if (!t) continue; floors.push(t); }
      made = { cand, f, f2, floors }; break;
    }
    if (!made) throw new Error(`This ${brief.size} building has no room for ${up > 1 ? "two upper floors" : "an upper floor"} and its stairs; try another layout number${up > 1 ? " or one upper floor" : ""}.`);
    const s1 = stairPieces(made.f, "stair-upper", "ground", "upper", false);
    ground.pieces.push(s1[0]); made.floors[0].pieces.push(s1[1]);
    clearWindows(ground, made.f); clearWindows(made.floors[0], made.f);
    if (made.f2) { clearWindows(made.floors[0], made.f2); clearWindows(made.floors[1], made.f2); }
    shell.stairs.push({ id: "stair-upper", lower: "ground", upper: "upper", ...boxOf(made.f) });
    if (made.f2) { const s2 = stairPieces(made.f2, "stair-top", "upper", "top", false); made.floors[0].pieces.push(s2[0]); made.floors[1].pieces.push(s2[1]);
      shell.stairs.push({ id: "stair-top", lower: "upper", upper: "top", ...boxOf(made.f2) }); }
    shell.floors.push(...made.floors);
    for (const p of made.f ? [...made.f.squares, made.f.foot] : []) blocked.add(k2(...p));
  }
  if (brief.cellar) {
    const c = cellarFor(ground, blocked, brief, rand, shell);
    if (!c) throw new Error(`This ${brief.size} building has no room for cellar steps; try another layout number.`);
    const s = stairPieces(c.f, "stair-cellar", "cellar", "ground", stone);
    c.floor.pieces.push(s[0]); ground.pieces.push(s[1]); clearWindows(ground, c.f);
    shell.stairs.push({ id: "stair-cellar", lower: "cellar", upper: "ground", ...boxOf(c.f) });
    shell.floors.push(c.floor);
  }
  return shell;
}

/** The cellar: the steps down along a wall of the best room for them (`DOWN_FROM`), and the cellar under that room's whole strip. */
function cellarFor(ground, blocked, brief, rand, shell) {
  /* 0.18.0: a kitchen that holds the loft's ladder has no floor left for cellar steps as well; a cottage's one room may not either, so its inner room is the last resort */
  const from = !shell?.ranges ? DOWN_FROM : brief.loft ? ["taproom", "living", "dairy", "kitchen", "store", "bedroom"] : ["taproom", "kitchen", "dairy", "living", "store", "parlour"];   /* (0.19.0: a tavern's casks go down by the bar) */
  /* 0.19.0: a taproom's cellar steps at the kitchen's end, by the bar they serve */
  const serve = ground.openings.find(o => o.serve), offBar = f => (serve ? Math.min(...f.squares.map(([x, y]) => Math.hypot(x + 0.5 - (serve.a[0] + serve.b[0]) / 2, y + 0.5 - (serve.a[1] + serve.b[1]) / 2))) * 0.8 : 0);
  const F = footprintOf(ground), cands = [];
  for (const r of ground.rooms.filter(q => from.includes(q.purpose))) {
    for (const o of ["h", "v"]) {
      const [t0r, t1r] = o === "h" ? [r.x, r.x + r.w] : [r.y, r.y + r.h], edges = o === "h" ? [r.y, r.y + r.h - 1] : [r.x, r.x + r.w - 1];
      for (const c of new Set(edges)) for (let t0 = t0r; t0 + FLIGHT <= t1r; t0++) for (const dir of [1, -1]) {
        /* the flight rises from the cellar towards its head, the square of the room above where the steps come out */
        const f = flight(o, c, t0, dir), above = [...f.squares, f.head];
        if (counterWall(ground, r, o, c) || !above.every(p => roomOf(ground.rooms, ...p) === r) || above.some(p => blocked.has(k2(...p)))) continue;
        /* the cellar: the room's strip across the whole building */
        /* 0.18.0: a home's outside walls are its range's (`ranges`) */
        const R = (shell?.ranges ?? []).find(q => r.x >= q.x && r.y >= q.y && r.x + r.w <= q.x + q.w && r.y + r.h <= q.y + q.h) ?? F;
        /* (and one room, under the end the steps go down from: Fable review 1, a small family's cellar as wide as its house) */
        const C = shell?.ranges ? { x: r.x, y: r.y, w: r.w, h: r.h } : o === "h" ? { x: R.x, y: r.y, w: R.w, h: r.h } : { x: r.x, y: R.y, w: r.w, h: R.h };
        if (Math.min(C.w, C.h) < 3) continue;
        const [fx, fy] = f.foot; if (!inRect(C, fx, fy)) continue;
        const outerWall = o === "h" ? (c === F.y || c === F.y + F.h - 1) : (c === F.x || c === F.x + F.w - 1);
        const t = Math.min(t0 - t0r, t1r - (t0 + FLIGHT)), fd = shell?.ranges && ground.openings.find(op => op.kind === "door" && op.front), nearDoor = fd && f.squares.some(([x, y]) => Math.hypot(x + 0.5 - (fd.a[0] + fd.b[0]) / 2, y + 0.5 - (fd.a[1] + fd.b[1]) / 2) < 2.3);
        cands.push({ f, C, s: from.indexOf(r.purpose) * 3 + (shell?.ranges && C.w * C.h < 25 ? 20 : 0) - (outerWall ? 1 : 0) + (nearDoor ? 4 : 0) + (r.purpose === "taproom" ? offBar(f) : 0) + Math.min(t, 3) * 0.3 + rand() * 0.5 });
      }
    }
  }
  cands.sort((a, b) => a.s - b.s);
  for (const { f, C } of cands.slice(0, 40)) {
    const floor = cellarFloor(C, f, brief, rand, !!shell?.ranges);
    if (floor) return { f, floor };
  }
  return null;
}

/** The cellar's rooms: one, or two for a long or grand cellar, split across its length away from the steps, with a door between. */
function cellarFloor(C, f, brief, rand, home = false) {
  const long = C.w >= C.h ? "x" : "y", L = long === "x" ? C.w : C.h, stairSq = new Set([...f.squares, f.foot].map(p => k2(...p)));
  const humble = brief.means === "humble", kind = brief.kind;
  const second = kind === "smithy" ? "the coal cellar" : humble ? "the root cellar" : "the wine cellar";
  const rooms = [], openings = [];
  const split = !home && (L >= 12 || (brief.means === "grand" && L >= 8));
  if (!split) rooms.push({ id: "cellar", purpose: "cellar", ...(home ? { kit: kind === "tavern" ? "tavcellar" : "homecellar" } : {}), zone: "service", label: "the cellar", ...C, floor: "stone" });
  else {
    const tries = [];
    for (let s = 4; s <= L - 4; s++) tries.push({ s, d: Math.abs(s - L / 2) + rand() * 0.3 });
    tries.sort((a, b) => a.d - b.d);
    let ok = false;
    for (const { s } of tries) {
      const A = long === "x" ? { x: C.x, y: C.y, w: s, h: C.h } : { x: C.x, y: C.y, w: C.w, h: s };
      const B = long === "x" ? { x: C.x + s, y: C.y, w: C.w - s, h: C.h } : { x: C.x, y: C.y + s, w: C.w, h: C.h - s };
      /* the steps and their foot in one room */
      const inA = [...stairSq].every(k => inRect(A, ...k.split(",").map(Number))), inB = [...stairSq].every(k => inRect(B, ...k.split(",").map(Number)));
      if (!inA && !inB) continue;
      /* the door between, in the middle of the split wall, its squares off the steps */
      const o = long === "x" ? "v" : "h", l = long === "x" ? C.x + s : C.y + s, [w0, w1] = long === "x" ? [C.y, C.y + C.h] : [C.x, C.x + C.w];
      const ts = [...Array(w1 - w0)].map((_, i) => w0 + i).filter(t => (w1 - w0 < 3 || (t > w0 && t < w1 - 1)) && !doorSquares(unit(o, l, t)).some(q => stairSq.has(q)))
        .sort((p, q) => Math.abs(p + 0.5 - (w0 + w1) / 2) - Math.abs(q + 0.5 - (w0 + w1) / 2));
      if (!ts.length) continue;
      const main = inA ? A : B, other = inA ? B : A;
      rooms.push({ id: "cellar", purpose: "cellar", zone: "service", label: "the cellar", ...main, floor: "stone" },
        { id: "cellar-2", purpose: "cellar", ...(kind === "smithy" ? { kit: "coalcellar" } : humble ? {} : { kit: "winecellar" }), zone: "service", label: second, ...other, floor: "stone" });
      openings.push({ kind: "door", ...unit(o, l, ts[0]), label: `the door between the cellar and ${second}` });
      ok = true; break;
    }
    if (!ok) rooms.push({ id: "cellar", purpose: "cellar", zone: "service", label: "the cellar", ...C, floor: "stone" });
  }
  return { id: "cellar", name: FLOOR_NAMES.cellar, elev: ELEV.cellar, height: 10, outside: "earth", rooms, walls: wallsOf(rooms), openings, pieces: [], lights: [] };
}

/** The floors of a place from the lowest up (the order of Foundry's levels). */
export const floorsUp = place => [...place.floors].sort((a, b) => (a.elev ?? 0) - (b.elev ?? 0));
/** 0.8.0, "More buildings": a guard tower's and a mill's upper floors, each one open room over the whole building (`open`: { upper, top,
    from }: the purposes of the upper and top floors, and the ground rooms the first flight may leave from). The flights run along the
    outside walls where one is free, as a tower's stair does (else along a wall between two rooms): the first from a `from` room, the second (to the top floor) along another wall of the upper floor,
    clear of the first's squares and of the square you step off it onto. A rooftop (a tower's top) is walled by a parapet, a low wall you see
    over (WALL_H.parapet, place.mjs; the same rule as MG-24's low ruin walls). Throws in plain words when no flight fits. */
export function openFloors(shell, brief, open, { reserved = [], rand, keep = false, cells = true }) {
  const ground = shell.floors[0], up = Math.max(1, Math.min(2, brief.upper)), xs = ground.rooms.flatMap(r => [r.x, r.x + r.w]), ys = ground.rooms.flatMap(r => [r.y, r.y + r.h]);
  const U = { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
  /* 0.19.0: a windmill's upper floors stand over its tower alone, its low store's roof beside them */
  const M = shell.ranges?.find(r => r.id === "main"), low = M ? shell.ranges.filter(r => r !== M) : []; if (M) Object.assign(U, { x: M.x, y: M.y, w: M.w, h: M.h });
  const inU = ([x, y]) => inRect(U, x, y), blocked = blockedOn(ground, reserved), wheelWalls = brief.kind === "mill" && brief.power !== "wind";
  /* castles part 2 (slice A): a castle's keep is a storey taller, with cells under it and one spiral stair the whole height */
  if (keep) return keepFloors(shell, brief, open, U, { reserved, rand, blocked, keep: typeof keep === "string" ? keep : "small", cells });
  /* every flight along an outside wall of the area `room` (a ground room, or U itself), its squares and foot in that room and unblocked */
  const along = (room, avoid, wins) => {
    const out = [];
    for (const o of ["h", "v"]) {
      const [a0, a1, c0, c1] = o === "h" ? [room.x, room.x + room.w, room.y, room.y + room.h] : [room.y, room.y + room.h, room.x, room.x + room.w];
      for (const c of [c0, c1 - 1]) {
        /* an outside wall first (a tower's stair climbs its outer wall); a wall between two rooms where no outside one is free */
        const outside = o === "h" ? (c === U.y || c === U.y + U.h - 1) : (c === U.x || c === U.x + U.w - 1);
        for (let t0 = a0; t0 + FLIGHT <= a1; t0++) for (const dir of [1, -1]) {
          const f = flight(o, c, t0, dir), below = [...f.squares, f.foot];
          if (!below.every(p => inRect(room, ...p)) || !inU(f.head) || below.some(p => avoid.has(k2(...p)))) continue;
          /* Fable review 2: a watermill's wheel turns on its west or east wall (site.mjs `raceBox`), its axle coming in to the gear: no flight
             stands against either of those walls unless no other place takes one */
          const onWheel = wheelWalls && [...f.squares, f.foot, f.head].some(([x]) => x <= U.x || x >= U.x + U.w - 1);
          const corner = Math.min(t0 - a0, a1 - (t0 + FLIGHT));
          out.push({ f, s: (onWheel ? 6 : 0) + (outside ? 0 : 1.5) + (f.squares.some(p => wins.has(k2(...p))) ? 2.5 : 0) + Math.min(corner, 2) * 0.4 + rand() * 0.3 });
        }
      }
    }
    return out.sort((a, b) => a.s - b.s);
  };
  const from = ground.rooms.filter(r => open.from.includes(r.purpose));
  const f1 = from.flatMap(r => along(r, blocked, windowSquares(ground)))[0]?.f;
  if (!f1) throw new Error(`This ${brief.size} building has no room for its stairs; try another layout number.`);
  const room = (id, purpose) => ({ id, purpose, zone: ROOMS[purpose].zone, label: ROOMS[purpose].label, ...U, floor: ROOMS[purpose].floor });
  const level = (id, purpose) => {
    const r = room(`${id}-${purpose}`, purpose), walls = wallsOf([r]);
    if (purpose === "rooftop") for (const w of walls) w.kind = "parapet";
    return { id, name: FLOOR_NAMES[id], elev: ELEV[id], height: 10, outside: "below", rooms: [r], walls, openings: [], pieces: [], lights: [], ...(low.length ? { roofs: low.map(q => ({ x: q.x, y: q.y, w: q.w, h: q.h, form: q.form, ridge: q.ridge, label: q.label, range: q.id, ...(id === "top" ? { below: 2 } : {}) })) } : {}) };
  };
  const u1 = level("upper", open.upper);
  const floors = [u1];
  let f2 = null;
  /* a large comfortable or grand tower's captain's room (Fable review 1; review 6: a humble watchtower's sergeant sleeps with his men): its end of the upper floor kept clear before the second flight is laid */
  const capEnd = brief.kind === "tower" && brief.size === "large" && brief.means !== "humble" ? captainEnd(U, [...f1.squares, f1.head]) : null;
  if (up > 1) {
    const taken = new Set([...blocked, ...[...f1.squares, f1.head].map(p => k2(...p))]);   /* and the fire walls kept below (review 0.8.0 R2-11) */
    if (capEnd) for (let x = capEnd.C.x - 1; x <= capEnd.C.x + capEnd.C.w; x++) for (let y = capEnd.C.y - 1; y <= capEnd.C.y + capEnd.C.h; y++) taken.add(k2(x, y));
    /* not on the first flight's wall stretch if another wall fits: a flight above the one below reads as one long stair */
    /* 0.8.2 (u-20): never a second flight whose foot the first flight and the walls box in (large grand towers, seeds 3 and 7): the way
       off the first flight and the way onto the second must join round both flights (a corner square the two shut off is only the stairs' own, as before) */
    const C = capEnd?.C, cut = c => flightCut(U, C, [...f1.squares], f1.head, [...c.f.squares], c.f.foot);
    f2 = along(U, taken, new Set()).map(c => ({ ...c, cut: cut(c) })).filter(c => c.cut >= 0)
      .sort((a, b) => (a.f.o === f1.o && a.f.c === f1.c) - (b.f.o === f1.o && b.f.c === f1.c) || a.s - b.s)[0]?.f;
    if (!f2) throw new Error(`This ${brief.size} building has no room for its second flight of stairs; try another layout number.`);
    floors.push(level("top", open.top));
  }
  /* windows on the enclosed upper floors: as an upper floor's, never behind a flight; a guard tower's are arrow slits (Fable review 1):
     one in each face, two in a face seven squares or longer */
  const outer = reserved.filter(z => z.room), slits = brief.kind === "tower";
  /* Fable review 7 (a windmill's stone floor left two windows when a flight took its third): windows are chosen clear of the flights */
  const flightSq = new Set([...f1.squares, f1.head, ...(f2 ? [...f2.squares, f2.foot, f2.head] : [])].map(p => k2(...p)));
  for (const q of low) for (let x = q.x; x < q.x + q.w; x++) for (let y = q.y; y < q.y + q.h; y++) flightSq.add(k2(x, y));   /* (nor looking into the store's roof) */
  for (const L of floors) if (L.rooms[0].purpose !== "rooftop") L.openings = slits ? slitsOf(U, outer) : upperWindows(L.rooms, brief.means, outer, [], flightSq);
  /* 0.8.0 (Fable review 1): a large tower's captain sleeps upstairs, in a room walled off one end of the bunk room */
  if (capEnd) captainRoom(u1, U, [...f1.squares, f1.head, ...(f2 ? [...f2.squares, f2.foot, f2.head] : [])]);
  shell.stairs = [];
  const s1 = stairPieces(f1, "stair-upper", "ground", "upper", brief.kind === "tower");
  ground.pieces.push(s1[0]); u1.pieces.push(s1[1]); shell.stairs.push({ id: "stair-upper", lower: "ground", upper: "upper", ...boxOf(f1) });
  clearWindows(ground, f1); clearWindows(u1, f1);
  if (f2) { const s2 = stairPieces(f2, "stair-top", "upper", "top", false); u1.pieces.push(s2[0]); floors[1].pieces.push(s2[1]);
    /* the roof's way down is a hatch, not an open hole (Fable review 1) */
    if (open.top === "rooftop") { s2[0].label = "a steep wooden stair up to the roof hatch"; s2[1].label = "the roof hatch, its heavy trapdoor thrown open over the steep stair down, with a low rail round it"; }
    shell.stairs.push({ id: "stair-top", lower: "upper", upper: "top", ...boxOf(f2) }); clearWindows(u1, f2); clearWindows(floors[1], f2); }   /* and the top floor's (round 2: three windows a mill floor found it) */
  shell.floors.push(...floors);
  if (brief.kind === "mill") millLine(shell, ground, floors, brief, [f1, f2].filter(Boolean), blocked);
  return shell;
}

/* ---------- castles part 2 (slice A): spiral stairs and the keep a storey above its curtain ---------- */
/** A spiral stair's block: SPIRAL by SPIRAL squares in a corner of a tower or keep, the same squares on every floor it serves. */
export const SPIRAL = 2;
/** What a spiral stair is called on each floor (the design's words): its foot, a floor it passes, its head, and the turret on an open roof. */
export const SPIRAL_WORDS = {
  foot: "the foot of a stone spiral stair, wedge steps round a centre post",
  mid: "a stone spiral stair, wedge steps round a centre post",
  head: "the head of the spiral stair, a low stone kerb round its well",
  turret: "a small stone stair turret with a door, over the head of the spiral stair"
};
/** The squares of a spiral `S` ({ x, y }: its top-left square). */
export const spiralSquares = S => [[S.x, S.y], [S.x + 1, S.y], [S.x, S.y + 1], [S.x + 1, S.y + 1]];
/** The two squares before a spiral's open side (`S.face`), where a token steps on and off: kept clear on every floor. */
export const spiralFront = ({ x, y, face }) => face === "e" ? [[x + 2, y], [x + 2, y + 1]] : face === "w" ? [[x - 1, y], [x - 1, y + 1]] : face === "s" ? [[x, y + 2], [x + 1, y + 2]] : [[x, y - 1], [x + 1, y - 1]];
/** A spiral stair through the floors `ids` (lowest first): one stair entry a storey (`lower`, `upper`, its squares, `spiral: true`), as a
    flight has, so each gets its Change Level region; and one piece a floor, `spiral: true`, `stair` the first entry it serves and `serves`
    all of them (place.mjs `problems` lines each entry up with it). No close-up sheet: it is a named piece in its floor's own painting. */
export function spiralStair(S, ids, { id = "stair-spiral", turret = false } = {}) {
  const stairs = [], pieces = {}, inset = 0.04, last = ids.length - 1;
  for (let i = 0; i < last; i++) stairs.push({ id: `${id}-${ids[i]}`, lower: ids[i], upper: ids[i + 1], x: S.x, y: S.y, w: SPIRAL, h: SPIRAL, footFace: S.face, headFace: S.face, spiral: true });
  ids.forEach((f, i) => {
    const serves = stairs.filter(s => s.lower === f || s.upper === f).map(s => s.id), roof = i === last && turret;
    pieces[f] = { id: `${id}-${f}`, kind: "spiral", label: i === 0 ? SPIRAL_WORDS.foot : i === last ? (turret ? SPIRAL_WORDS.turret : SPIRAL_WORDS.head) : SPIRAL_WORDS.mid,
      x: S.x + inset, y: S.y + inset, w: SPIRAL - 2 * inset, h: SPIRAL - 2 * inset, z: roof ? 7 : 0.6, color: "#8a847a", face: S.face, stair: serves[0], serves, spiral: true, floor: f, keep: true };
  });
  return { stairs, pieces };
}

/** The keep's floors (castles part 2, slice A; design doc "Castles, part 2", the keep, small): the ground as a large tower's; the first
    storey all bunks; at the walk's level (`top`, 20 ft) the watch room on the stair's side, with a stout door through the back (north)
    wall onto the wall walk, and the captain's room beside it; the open roof at 30 ft (`fourth`); the cells below (`cellar`). One spiral
    stair in a corner of the guardroom serves them all, the same squares on every floor; no slit in the two wall stretches it stands
    against. Throws in plain words when no corner takes the stair. */
function keepFloors(shell, brief, open, U, { reserved, rand, blocked, keep = "small", cells = true }) {
  const ground = shell.floors[0], from = ground.rooms.filter(r => open.from.includes(r.purpose)), wins = windowSquares(ground);
  /* the stair: a corner of a room it may leave from, its squares and the two before its open side clear of doors and the hearth's wall;
     a corner with no slit behind it first */
  const cands = [];
  for (const [cx, cy] of [[U.x, U.y], [U.x + U.w - SPIRAL, U.y], [U.x, U.y + U.h - SPIRAL], [U.x + U.w - SPIRAL, U.y + U.h - SPIRAL]]) {
    const sq = spiralSquares({ x: cx, y: cy }), room = from.find(r => sq.every(p => inRect(r, ...p)));
    if (!room || sq.some(p => blocked.has(k2(...p)))) continue;
    for (const face of [cy === U.y ? "s" : "n", cx === U.x ? "e" : "w"]) {
      const S = { x: cx, y: cy, face }, fr = spiralFront(S);
      if (!fr.every(p => inRect(room, ...p)) || fr.some(p => blocked.has(k2(...p)))) continue;
      cands.push({ S, s: sq.filter(p => wins.has(k2(...p))).length * 2.5 + rand() * 0.3 });
    }
  }
  const S = cands.sort((a, b) => a.s - b.s)[0]?.S;
  if (!S) throw new Error(`This ${brief.size} keep has no corner for its spiral stair; try another layout number.`);
  const room = (id, purpose, R, extra = {}) => ({ id, purpose, zone: ROOMS[purpose].zone, label: ROOMS[purpose].label, ...R, floor: ROOMS[purpose].floor, ...extra });
  const level = (id, rooms) => ({ id, name: FLOOR_NAMES[id], elev: ELEV[id], height: 10, outside: "below", rooms, walls: wallsOf(rooms), openings: [], pieces: [], lights: [] });
  /* castles part 2 (slice B): a bigger castle's keep (`keep` "medium" or "large"): its first storey the lord's hall-chamber on the stair's
     side with his guard's bunk room (and the great castle's solar) beside it; at the walk's level the watch room with the lord's chamber
     (and the captain's room) beside it; more cells below */
  const big = KEEP_TOP[keep] && keep !== "small";
  const u1 = big ? sideFloor("upper", U, S, room, level, KEEP_UP[keep](U)) : level("upper", [room("upper-bunkroom", "bunkroom", U, { kit: "garrison" })]);
  const t1 = big ? sideFloor("top", U, S, room, level, { main: { ...WATCH, kit: "castlewatch" }, side: KEEP_TOP[keep], widths: keep === "large" ? [U.w - 7, U.w - 6, U.w - 8] : [U.w - 6, U.w - 5, U.w - 7], walk: true }) : watchFloor(U, S, room, level, KEEP_TOP.small, !cells);
  const f4 = level("fourth", [room("fourth-rooftop", "rooftop", U, { kit: "keeproof" })]);
  for (const w of f4.walls) w.kind = "parapet";
  /* arrow slits on the enclosed storeys (a tower's), none against the stair or on a door's edge */
  const on = new Set(spiralSquares(S).map(p => k2(...p))), behind = o => o.kind === "window" && doorSquares(o).some(k => on.has(k));
  for (const L of [u1, t1]) { const doors = L.openings.map(o => `${o.a}|${o.b}`); L.openings.push(...slitsOf(U, reserved.filter(z => z.room)).filter(o => !doors.includes(`${o.a}|${o.b}`))); }
  for (const L of [ground, u1, t1]) L.openings = L.openings.filter(o => !behind(o));
  /* (0.16.0: no cells under a castle that stands alone or in a small place, surroundings.mjs `prisonOf`) */
  const cellar = !cells ? [] : [big ? cellBlock(U, S, keep === "large" ? 6 : 4) : cellsFloor(U, S)];
  const { stairs, pieces } = spiralStair(S, [...cellar.map(() => "cellar"), "ground", "upper", "top", "fourth"], { turret: true });
  for (const L of [...cellar, ground, u1, t1, f4]) L.pieces.push(pieces[L.id]);
  shell.stairs = stairs;
  shell.floors.push(u1, t1, f4, ...cellar);
  return shell;
}

/** The keep's storey at the walk's level: the watch room on the spiral's side, the whole depth (so it reaches the back wall, where its door
    opens onto the walk), and on the other side the rooms of `side` from the front (the ward's side) back, each opening into the watch room;
    the last takes the rest of the depth. Fable review 24 (A1-2): the side is at least five squares wide and the watch room no wider than
    it needs (about half the keep), and a room asks for its depth (`d`: the captain's room seven squares, the watch's arms store behind it),
    so no room is a corridor. `side`: [{ id, purpose, kit, label, d }]. */
function watchFloor(U, S, room, level, side = KEEP_TOP.small, lean = false) {
  /* (0.16.0: a small fort's keep two squares wider for its lock-up: the watch room and the captain's one span across, so no posts stand in them) */
  if (lean) try { return sideFloor("top", U, S, room, level, { main: WATCH, side: side.map(e => (e.d ? { ...e, d: 6 } : e)), widths: [6], walk: true }); } catch { /* as before */ }
  return sideFloor("top", U, S, room, level, { main: WATCH, side, walk: true });
}
/** The watch room (watchFloor's main room). */
const WATCH = { id: "top-watch", purpose: "watchroom", kit: "watchroom" };
/** A keep's storey split as watchFloor's (castles part 2, slice B: the first storey of a bigger keep too): the `main` room ({ id, purpose,
    kit, label }) on the spiral's side the whole depth, its width the first of `widths` that fits (half the keep first, then a square either
    way, the side at least five, when none is given); the rooms of `side` beside it from the front back, each opening into it; with `walk`
    the main room's stout door through the back wall onto the wall walk. */
function sideFloor(id, U, S, room, level, { main, side, widths, walk = false }) {
  const west = S.x === U.x, clear = new Set([...spiralSquares(S), ...spiralFront(S)].map(p => k2(...p)));
  const near = m => (p, q) => Math.abs(p + 0.5 - m) - Math.abs(q + 0.5 - m) || p - q;
  /* the watch room's width: half the keep first, then a square either way; the side at least five */
  const half = Math.ceil(U.w / 2), tries = widths ?? [half, half - 1, half + 1, half - 2, half + 2].filter(w => w >= 5 && U.w - w >= 5);
  for (const Ww of tries) {
    const d = U.w - Ww, Wr = west ? { x: U.x, y: U.y, w: Ww, h: U.h } : { x: U.x + d, y: U.y, w: Ww, h: U.h }, sx = west ? U.x + Ww : U.x, l = west ? sx : sx + d;
    if (Ww < 4 || d < 5 || Math.max(Wr.w, Wr.h) / Math.min(Wr.w, Wr.h) > (ROOMS[main.purpose].long ?? 2) + 1e-9) continue;
    /* the side's rooms from the front (the bottom) back; one that would leave the next under three deep takes the rest */
    const rs = []; let y1 = U.y + U.h;
    for (const [k, e] of side.entries()) {
      const last = k === side.length - 1 || y1 - (e.d ?? 99) - U.y < 3, h = last ? y1 - U.y : e.d;
      rs.push({ ...e, x: sx, y: y1 - h, w: d, h }); y1 -= h; if (last) break;
    }
    if (rs.some(r => r.purpose !== "store" && Math.max(r.w, r.h) / Math.min(r.w, r.h) > (r.kit === "captain" ? 2.75 : Math.max(2.75, ROOMS[r.purpose].long ?? 2)))) continue;
    const doors = rs.map(r => [...Array(r.h)].map((_, i) => r.y + i).filter(t => (r.h < 3 || (t > r.y && t < r.y + r.h - 1)) && !doorSquares(unit("v", l, t)).some(k => clear.has(k))).sort(near(r.y + r.h / 2)));
    const ns = [...Array(Wr.w - 2)].map((_, i) => Wr.x + 1 + i).filter(t => !doorSquares(unit("h", U.y, t)).some(k => clear.has(k))).sort(near(Wr.x + Wr.w / 2));
    if (doors.some(ts => !ts.length) || (walk && !ns.length)) continue;
    const mainR = room(main.id, main.purpose, Wr, { ...(main.kit ? { kit: main.kit } : {}), ...(main.label ? { label: main.label } : {}) }), mainWord = (main.label ?? ROOMS[main.purpose].label).replace(/^the /, "");
    const L = level(id, [mainR, ...rs.map(r => ({ id: r.id, purpose: r.purpose, ...(r.kit ? { kit: r.kit } : {}), zone: ROOMS[r.purpose].zone, label: r.label, x: r.x, y: r.y, w: r.w, h: r.h, floor: "planks" }))]);
    rs.forEach((r, k) => L.openings.push({ kind: "door", ...unit("v", l, doors[k][0]), label: `the door between the ${mainWord} and ${r.label}` }));
    if (walk) L.openings.push({ kind: "door", ...unit("h", U.y, ns[0]), walk: true, label: "the watch room's stout iron-bound door out onto the wall walk" });
    return L;
  }
  throw new Error(`This keep is too narrow for ${main.label ?? ROOMS[main.purpose].label} and the rooms beside it; try another layout number.`);
}
/** The rooms beside the watch room at the walk's level, from the front back (watchFloor `side`). */
export const KEEP_TOP = {
  small: [{ id: "top-captain", purpose: "bedroom", kit: "captain", label: "the captain's room", d: 7 }, { id: "top-armstore", purpose: "store", kit: "watchstore", label: "the watch's arms store" }],
  /* castles part 2 (slice B): the lord's chamber at the front; at medium his wardrobe behind it, at large the captain's room */
  medium: [{ id: "top-lord", purpose: "bedroom", kit: "lordchamber", label: "the lord's chamber", d: 7 }, { id: "top-wardrobe", purpose: "store", kit: "linenstore", label: "the lord's wardrobe" }],
  large: [{ id: "top-lord", purpose: "bedroom", kit: "lordchamber", label: "the lord's chamber", d: 7 }, { id: "top-captain", purpose: "bedroom", kit: "castlecaptain", label: "the captain's room" }]
};
/** A bigger keep's first storey (castles part 2, slice B): the lord's hall-chamber on the stair's side, half the keep; beside it the bunk
    room of the lord's guard (at large, the solar in front of it). */
const HALLCHAMBER = { id: "upper-hallchamber", purpose: "greathall", kit: "hallchamber", label: "the lord's hall-chamber" };
const GUARD = { id: "upper-guard", purpose: "bunkroom", kit: "lordguard", label: "the bunk room of the lord's guard" };
export const KEEP_UP = {
  medium: U => ({ main: HALLCHAMBER, side: [GUARD], widths: [Math.ceil(U.w / 2), Math.floor(U.w / 2), Math.ceil(U.w / 2) + 1] }),
  large: U => ({ main: HALLCHAMBER, side: [{ id: "upper-solar", purpose: "parlour", kit: "solar", label: "the solar", d: Math.floor(U.h / 2) - 2 }, GUARD], widths: [Math.ceil(U.w / 2), Math.floor(U.w / 2), Math.ceil(U.w / 2) + 1] })
};

/** The cells under the keep (design doc "Castles, part 2", the cells): the spiral comes down into a guard passage along the wall its corner
    stands on; two barred cells, two squares by two, open off the passage's inner side, each by its own barred door (locked: never a cell
    reached through another); the strongroom at the passage's far end from the stair, behind a solid locked door. Earth everywhere else. */
export const CELLS = 2;
function cellsFloor(U, S, n = CELLS) {
  const west = S.x === U.x, south = S.y !== U.y, L = U.w, PD = 3, SW = 4, SD = 4;
  /* local squares: u along the wall from the stair's corner, v in from that wall */
  const R = (u, v, w, h) => ({ x: west ? U.x + u : U.x + U.w - u - w, y: south ? U.y + U.h - v - h : U.y + v, w, h });
  const lineH = (v, u) => unit("h", south ? U.y + U.h - v : U.y + v, west ? U.x + u : U.x + U.w - u - 1);
  const lineV = (u, v) => unit("v", west ? U.x + u : U.x + U.w - u, south ? U.y + U.h - v - 1 : U.y + v);
  const gap = SPIRAL + 1 + 3 * n - 1 <= L - SW ? 1 : 0, u0 = SPIRAL + gap;
  if (u0 + (2 + gap) * n - gap > L - SW || U.h < PD + 2 + 1) throw new Error("This keep is too small for its cells; try another layout number.");
  const ORD = ["first", "second", "third", "fourth", "fifth", "sixth"];
  const rooms = [{ id: "cellar-passage", purpose: "corridor", kit: "cellguard", zone: "corridor", label: "the guard passage", ...R(0, 0, L - SW, PD), floor: "stone" }], openings = [];
  for (let i = 0; i < n; i++) {
    const u = u0 + i * (2 + gap);
    rooms.push({ id: `cellar-cell-${i + 1}`, purpose: "cell", kit: "cell", zone: "private", label: `the ${ORD[i]} cell`, ...R(u, PD, 2, 2), floor: "stone" });
    openings.push({ kind: "door", ...lineH(PD, u), bars: true, locked: true, label: `the barred iron door of the ${ORD[i]} cell, locked` });
  }
  rooms.push({ id: "cellar-strongroom", purpose: "cellar", kit: "strongroom", zone: "service", label: "the strongroom", ...R(L - SW, 0, SW, SD), floor: "stone" });
  openings.push({ kind: "door", ...lineV(L - SW, 1), locked: true, label: "the strongroom's solid iron-bound door, locked" });
  /* Fable review 25 (B1-4): the guard sits facing the cell doors: his table against the passage's outer wall in the middle of the row of
     doors, his stool between it and them, clear of the spiral's open side and the strongroom's door */
  const uc = u0 + ((2 + gap) * (n - 1) + 1) / 2, lo = (S.face === "e" || S.face === "w" ? SPIRAL + 1 : SPIRAL) + 0.65, ut = Math.max(uc, lo);
  const pieces = ut + 0.65 <= L - SW - 1 ? guardSeat(R, ut, 0) : [];
  return { id: "cellar", name: FLOOR_NAMES.cellar, elev: ELEV.cellar, height: 10, outside: "earth", rooms, walls: wallsOf(rooms), openings, pieces, lights: [] };
}
/** The cells' guard's table and stool (Fable review 25, B1-4), placed by the cells floor (`keep`: they stand for the cellguard kit's steps of
    those ids): the table against the wall at local `v0` centred on `u`, the stool between it and what he watches. `R` maps local squares. */
function guardSeat(R, u, v0) {
  return [{ id: "cg-table", kind: "table", label: "the guard's small table", ...R(u - 0.6, v0 + 0.1, 1.2, 0.8), z: 2.5, color: "#8a5e38", surface: "a ledger of the prisoners and a mug", keep: true },
    { id: "cg-stool", kind: "stool", label: "the guard's stool, facing the cell doors", ...R(u - 0.25, v0 + 1.15, 0.5, 0.5), z: 1.5, color: "#6e4a2c", part: "cg-table", keep: true }];
}

/** The cells under a bigger castle's keep (castles part 2, slice B; design doc "Castles, part 2", the cells: four at medium, six at large,
    in two facing rows, never chained): the spiral comes down into the guard room across the keep's front (the guard's table, lantern and
    keys); from it a barred gate, kept locked, opens into the cell passage down the middle, two squares wide, the cells facing each other
    across it, each by its own barred door; the strongroom at the passage's far end behind a solid locked door. The guard at the gate sees
    every cell door down the passage. Earth everywhere else. */
function cellBlock(U, S, n) {
  const west = S.x === U.x, south = S.y !== U.y, L = U.w, GD = 3, k = Math.ceil(n / 2), SD = Math.min(4, U.h - GD - 2 * k), c = Math.floor(L / 2) - 1;
  if (SD < 3 || c < 2) throw new Error("This keep is too small for its cells; try another layout number.");
  const R = (u, v, w, h) => ({ x: west ? U.x + u : U.x + U.w - u - w, y: south ? U.y + U.h - v - h : U.y + v, w, h });
  const lineH = (v, u) => unit("h", south ? U.y + U.h - v : U.y + v, west ? U.x + u : U.x + U.w - u - 1);
  const lineV = (u, v) => unit("v", west ? U.x + u : U.x + U.w - u, south ? U.y + U.h - v - 1 : U.y + v);
  const ORD = ["first", "second", "third", "fourth", "fifth", "sixth"];
  const rooms = [{ id: "cellar-guard", purpose: "corridor", kit: "cellguard", zone: "corridor", label: "the guard room at the foot of the stair", ...R(0, 0, L, GD), floor: "stone" },
    { id: "cellar-passage", purpose: "corridor", kit: "cellpassage", zone: "corridor", label: "the cell passage", ...R(c, GD, 2, 2 * k), floor: "stone" }], openings = [];
  for (const kk of [0, 1]) openings.push({ kind: "door", ...lineH(GD, c + kk), bars: true, locked: true, pair: "cell-gate", label: "the barred iron gate of the cell passage, locked" });
  for (let i = 0; i < n; i++) {
    const row = i % 2, j = Math.floor(i / 2), v = GD + 2 * j, u = row ? c + 2 : c - 2;
    rooms.push({ id: `cellar-cell-${i + 1}`, purpose: "cell", kit: "cell", zone: "private", label: `the ${ORD[i]} cell`, ...R(u, v, 2, 2), floor: "stone" });
    /* (the first row's doors a square in from the gate, the rest at their cells' near square: no two doors open into one square) */
    openings.push({ kind: "door", ...lineV(row ? c + 2 : c, v + (j === 0 ? 1 : 0)), bars: true, locked: true, label: `the barred iron door of the ${ORD[i]} cell, locked` });
  }
  rooms.push({ id: "cellar-strongroom", purpose: "cellar", kit: "strongroom", zone: "service", label: "the strongroom", ...R(c - 1, GD + 2 * k, 4, SD), floor: "stone" });
  openings.push({ kind: "door", ...lineH(GD + 2 * k, c), locked: true, label: "the strongroom's solid iron-bound door, locked" });
  /* Fable review 25 (B1-4: the guard's table at one end of the guard room, where he couldn't see down the passage): his table against the
     guard room's far wall opposite the passage's mouth, his stool between it and the gate, so he looks down the passage at every door */
  return { id: "cellar", name: FLOOR_NAMES.cellar, elev: ELEV.cellar, height: 10, outside: "earth", rooms, walls: wallsOf(rooms), openings, pieces: guardSeat(R, c + 1, 0), lights: [] };
}

/** 0.8.2 (u-20): on an upper floor crossed by two flights, -1 when the way off the first (its head) and the way onto the second (its foot)
    don't join round the flights, else how many squares of the floor (outside the captain's end C) the flights alone shut off. */
export function flightCut(U, C, sq1, head, sq2, foot) {
  const shut = new Set([...sq1, ...sq2].map(p => k2(...p))), open = (x, y) => inRect(U, x, y) && !(C && inRect(C, x, y)) && !shut.has(k2(x, y));
  if (!open(...head) || !open(...foot)) return -1;
  const seen = new Set([k2(...head)]), q = [head];
  while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, k = k2(nx, ny); if (!seen.has(k) && open(nx, ny)) { seen.add(k); q.push([nx, ny]); } } }
  if (!seen.has(k2(...foot))) return -1;
  let all = 0; for (let x = U.x; x < U.x + U.w; x++) for (let y = U.y; y < U.y + U.h; y++) if (open(x, y)) all++;
  return all - seen.size;
}

/** Arrow slits round footprint U (0.8.0): one in the middle of each face, two in a face seven squares or longer, never on a chimney's
    stretch. */
function slitsOf(U, reserved) {
  const out = [], res = (o, l, t) => reserved.some(z => z.o === o && z.l === l && t >= z.t0 && t < z.t1);
  for (const [o, l, t0, t1] of [["h", U.y, U.x, U.x + U.w], ["h", U.y + U.h, U.x, U.x + U.w], ["v", U.x, U.y, U.y + U.h], ["v", U.x + U.w, U.y, U.y + U.h]]) {
    const L = t1 - t0, n = L >= 7 ? 2 : 1;
    const mine = [];
    for (let i = 1; i <= n; i++) { const aim = t0 + Math.floor(i * L / (n + 1)), t = [aim, aim - 1, aim + 1, aim - 2, aim + 2].find(q => q > t0 && q < t1 - 1 && !res(o, l, q) && mine.every(m => Math.abs(m - q) >= 2)); if (t == null) continue;
      mine.push(t); out.push({ kind: "window", slit: true, label: "an arrow slit", ...unit(o, l, t) }); }
  }
  return out;
}

/** (Fable review 6: up to 2.75 long, so a four-deep room across an eleven-square floor leaves the bunk room the bigger share)
    The end of a tower's upper floor the captain's room takes: the first of 5 or 4 squares deep at the n, s, w or e end that holds none of
    `stairSqs` and leaves a bunk room at least five squares each way. */
function captainEnd(U, stairSqs) {
  const st = stairSqs.map(p => k2(...p));
  for (const d of [4, 5]) for (const end of ["n", "s", "w", "e"]) {
    const C = end === "n" ? { x: U.x, y: U.y, w: U.w, h: d } : end === "s" ? { x: U.x, y: U.y + U.h - d, w: U.w, h: d } : end === "w" ? { x: U.x, y: U.y, w: d, h: U.h } : { x: U.x + U.w - d, y: U.y, w: d, h: U.h };
    if ((end === "n" || end === "s" ? U.h : U.w) - d < 5 || Math.max(C.w, C.h) / Math.min(C.w, C.h) > 2.75 || st.some(k => inRect(C, ...k.split(",").map(Number)))) continue;
    return { C, end, d };
  }
  return null;
}
/** Walls the captain's room off one end of a tower's upper floor (0.8.0): four squares deep (five only when four won't do: the bunk room is the bigger room) across the floor, clear of every stair
    square, with a door from the bunk room in the middle of the new wall. Leaves the floor whole when no end is clear. */
function captainRoom(L, U, stairSqs) {
  const st = new Set(stairSqs.map(p => k2(...p)));
  for (const d of [4, 5]) for (const end of ["n", "s", "w", "e"]) {
    const C = end === "n" ? { x: U.x, y: U.y, w: U.w, h: d } : end === "s" ? { x: U.x, y: U.y + U.h - d, w: U.w, h: d } : end === "w" ? { x: U.x, y: U.y, w: d, h: U.h } : { x: U.x + U.w - d, y: U.y, w: d, h: U.h };
    const Bk = end === "n" ? { ...U, y: U.y + d, h: U.h - d } : end === "s" ? { ...U, h: U.h - d } : end === "w" ? { ...U, x: U.x + d, w: U.w - d } : { ...U, w: U.w - d };
    if (Math.min(Bk.w, Bk.h) < 5 || [...st].some(k => inRect(C, ...k.split(",").map(Number)))) continue;
    if (Math.max(C.w, C.h) / Math.min(C.w, C.h) > 2.75) continue;
    /* the door: on the shared wall, its two squares clear of the stairs */
    const o = end === "n" || end === "s" ? "h" : "v", l = end === "n" ? U.y + d : end === "s" ? U.y + U.h - d : end === "w" ? U.x + d : U.x + U.w - d;
    const [t0, t1] = o === "h" ? [U.x, U.x + U.w] : [U.y, U.y + U.h], mid = (t0 + t1) / 2;
    const ts = [...Array(t1 - t0 - 2)].map((_, i) => t0 + 1 + i).filter(t => !doorSquares(unit(o, l, t)).some(k => st.has(k))).sort((a, b) => Math.abs(a + 0.5 - mid) - Math.abs(b + 0.5 - mid));
    if (!ts.length) continue;
    const bunk = { ...L.rooms[0], ...Bk }, cap = { id: "upper-captain", purpose: "bedroom", kit: "captain", zone: "private", label: "the captain's room", ...C, floor: "planks" };
    L.rooms = [bunk, cap]; L.walls = wallsOf(L.rooms);
    L.openings = [...L.openings, { kind: "door", ...unit(o, l, ts[0]), label: "the door between the bunk room and the captain's room" }];
    return true;
  }
  return false;
}

/** A mill's drive on one line (0.8.0, Fable review 1: "wheel, axle, pit wheel, gear and stones should share one line"; a windmill's
    upright shaft on the same square on every floor): the great spur gear in the meal floor, the millstones straight above it on the stone
    floor, and on the bin floor the upright shaft (a windmill's, from the sails' cap) or the hoist's drive over them; the sack traps one
    above another by a wall, under the hoist. Placed by the shell (`keep`), standing for the furnishing's pieces of those ids. The
    watermill's wheel is set in line with the gear by the site (site.mjs `millYard`). */
function millLine(shell, ground, floors, brief, flights, blocked) {
  const room = ground.rooms.find(r => r.purpose === "millroom"); if (!room) return;
  const busy = new Set([...blocked, ...flights.flatMap(f => [...f.squares, f.foot, f.head]).map(p => k2(...p))]);
  const free = (x, y, w, h) => { for (let i = x; i < x + w; i++) for (let j = y; j < y + h; j++) if (busy.has(k2(i, j)) || !inRect(room, i, j)) return false; return true; };
  const cx = room.x + room.w / 2, cy = room.y + room.h / 2, spots = [];
  /* Fable review 2: a watermill's axle runs from the gear to the west or east wall (whichever the race is on, chosen later): a spot whose
     row is clear of the flights to both walls comes first */
  const lane = (x, y) => (brief.power === "wind" ? 0 : (free(room.x, y, x - room.x, 2) ? 0 : 4) + (free(x + 2, y, room.x + room.w - x - 2, 2) ? 0 : 4));
  for (let x = room.x + 1; x + 2 <= room.x + room.w - 1; x++) for (let y = room.y + 1; y + 2 <= room.y + room.h - 1; y++) if (free(x, y, 2, 2)) spots.push({ x, y, d: Math.hypot(x + 1 - cx, y + 1 - cy) + lane(x, y) });
  const g = spots.sort((a, b) => a.d - b.d)[0]; if (!g) return;
  const wind = brief.power === "wind", box = { x: g.x + 0.1, y: g.y + 0.1, w: 1.8, h: 1.8 };
  ground.pieces.push({ id: "gear", kind: "gear", label: wind ? "the great spur wheel on the upright shaft coming down from the sails" : "the pit wheel on the water wheel's axle, meshing with the great spur wheel on its upright shaft", ...box, z: 8, color: "#6e4a2c", keep: true });
  /* 0.19.0 (Fable review: the bin stood four squares off): the meal bin right beside the gear, under the stones' spout; upstairs the hopper over the stones */
  const beside = (L, s) => {
    /* the bin's own square and the one before it, clear; above or below the gear, or in a windmill (no axle) on either side of it */
    const ways = [["n", 0, -1, 2, 1, 0, -2], ["s", 0, 2, 2, 1, 0, 3], ...(wind ? [["w", -1, 0, 1, 2, -2, 0], ["e", 2, 0, 1, 2, 3, 0]] : [])];
    const way = ways.find(([, x, y, w, h, fx, fy]) => free(g.x + x, g.y + y, w, h) && free(g.x + fx, g.y + fy, w, h)); if (!way) return;
    const face = way[0], flat = face === "n" || face === "s", w = flat ? s.w : s.h, h = flat ? s.h : s.w;
    L.pieces.push({ ...s, w, h, x: r3(face === "w" ? g.x + 0.05 - w : face === "e" ? g.x + 1.95 : g.x + 1 - w / 2), y: r3(face === "n" ? g.y + 0.05 - h : face === "s" ? g.y + 1.95 : g.y + 1 - h / 2), face, keep: true });
  };
  beside(ground, { id: "meal-bin", kind: "bin", label: "the meal bin under the spout from the stones above", w: 1.8, h: 0.8, z: 3, color: "#7a5a3a" });
  const [u, t] = floors;
  if (u) u.pieces.push({ id: "hopper-1", kind: "hopper", label: "a square grain hopper standing over the stones, its feed shoe under it", x: r3(g.x + 0.55), y: r3(g.y + 0.55), w: 0.9, h: 0.9, z: 5, color: "#a07a4a", on: "stones-1", keep: true });
  if (u) u.pieces.push({ id: "stones-1", kind: "millstones", label: "a pair of millstones in their wooden casing, the upright shaft rising beside them", ...box, z: 3, color: "#8a847a", keep: true });
  if (t) t.pieces.push({ id: "shaft", kind: "shaft", label: wind ? "the great upright shaft rising to the sails' cap" : "the upright shaft and the crown wheel that drives the sack hoist", x: g.x + 0.6, y: g.y + 0.6, w: 0.8, h: 0.8, z: 10, color: "#6e4a2c", keep: true });
  /* the sack traps: a square by the front wall, clear on every floor */
  /* (0.19.0, code review: by the back wall where the front has no square free: the hoist's hooks hung there with no trap) */
  const along = y => [...Array(room.w - 2)].map((_, i) => room.x + 1 + i).filter(x => !busy.has(k2(x, y)) && (Math.abs(y - g.y) >= 3 || Math.abs(x - g.x) > 2)).sort((a, b) => Math.abs(a - cx) - Math.abs(b - cx))[0];
  const fy = [room.y + room.h - 1, room.y].find(y => along(y) != null), tx = along(fy);
  if (tx == null) return;
  ground.pieces.push({ id: "sack-landing", kind: "rug", label: "a mat of old sacking under the hoist chain that comes down from the trap above", x: tx + 0.1, y: fy + 0.1, w: 0.8, h: 0.8, z: 0.05, color: "#a08a60", keep: true });
  for (const [i, L] of floors.entries()) L.pieces.push({ id: `sack-trap-${i + 1}`, kind: "trapdoor", label: "the sack trap: two wooden flaps in the floor, open, the hoist chain hanging through", x: tx + 0.1, y: fy + 0.1, w: 0.8, h: 0.8, z: 0.1, color: "#5a3c22", keep: true });
}

/** Chimneys run straight up: every upper floor gets the ground floor's chimney stacks, standing where they stand below (outside the walls,
    or rising past the workshop's roof). */
export function carryChimneys(place) {
  const stacks = place.floors[0].pieces.filter(p => p.kind === "chimney");
  const hit = (a, b) => a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01;
  const sqBox = k => { const [x, y] = k.split(",").map(Number); return { x, y, w: 1, h: 1 }; };
  for (const f of place.floors) if ((f.elev ?? 0) > 0) for (const c of stacks) {
    f.pieces.push({ ...c, id: `${f.id}-${c.id}` });
    /* the stack goes up the outside of the wall: a window upstairs it would cover is not made (the furnishing picks the hearth's wall after
       the upper floors are laid out, so their windows can't keep off it beforehand) */
    f.openings = f.openings.filter(o => o.kind !== "window" || !doorSquares(o).some(k => hit(sqBox(k), c)));
  }
  return place;
}
