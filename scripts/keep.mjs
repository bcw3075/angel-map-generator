/* The keep (design doc "What real keeps show" and "The tower house's layout, settled from the second reading"): a tower house in the
   corner of its walled yard (the barmkin), the yard's lean-tos against the yard wall. Small only for now: a medium or large brief is built
   as the small tower house of its means (`keepShell`, the one TODO note).
   The tower by means: humble a plain rectangle, nine squares by seven outside; comfortable the same block with a wing on one corner (an
   L); grand a bigger block with a square tower on each of two opposite corners (a Z). Its outer wall is one solid square thick on every
   level, a ring of solid stone as the curtain's; that thickness holds the window seats (a window through it, stone seats either side), the
   garderobes, the passages to a wing or corner tower, the entrance lobby with its yett and, on top, the wall walk. One spiral stair in a
   corner of the main block (beside the wing for an L or Z) serves every level, the same squares on each. The hearths all stand on the
   north wall, one over the other, so one chimney stack rises up the outside of that wall to the top.
   Levels: the vaulted ground floor (stores, and below an L or Z the kitchen with its great hearth; the pit prison under a hatch); the
   hall on the first floor; the lord's chamber on the second; at comfortable and grand two more chambers on the third; the wall walk round
   the top on the wall's thickness, the caphouse over the stair and the tower's own gabled roof inside the walk.
   Pure logic, no Foundry globals: the tests run it over every means, condition and many layout numbers. The same brief gives the same
   keep: every choice comes from a generator seeded by the brief. */
import { furnish } from "./furnish.mjs";
import { openingSquares, useZones } from "./place.mjs";
import { flight, stairPieces, boxOf, spiralStair, spiralSquares, spiralFront, SPIRAL, SPIRAL_WORDS } from "./floors.mjs";
import { landFits, landSpot, landTrees, groundOfLand, seasonOfLand, shrubOfLand } from "./yard.mjs";
import { kindOf } from "./catalog.mjs";

function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const fmix = h => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h >>> 0; };
const hashOf = str => fmix([...String(str)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7));
const r3 = v => Math.round(v * 1000) / 1000;
const k2 = (x, y) => `${x},${y}`;
const inR = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
const overlap = (a, b, m = 0) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;
const DIRS = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] };

/** Squares of open ground round the yard wall to the map's edge. */
export const KEEP_EDGE = 3;
/** The levels a keep can have, bottom up, and their heights. */
const ELEV = { ground: 0, upper: 10, top: 20, fourth: 30, fifth: 40 };
/** The tower's levels by name, as the GM's level list shows them. */
export const KEEP_LEVELS = { ground: "Ground floor: the vaults", upper: "First floor: the hall", top: "Second floor: the lord's chamber", fourth: "Third floor: the chambers", walk: "The roof and the wall walk" };

/* ---------- the words by means ---------- */
/** The tower's stone, its yard wall and its lean-tos' walls, by means (design: rough stone and rushes when humble, dressed stone and
    tapestries when grand). */
export const KEEP_WORDS = {
  humble: { tower: "rough stone tower house", stone: "rough fieldstone", wall: "a low wall of rough fieldstone round the yard, head high, with no walk on it", roof: "thatch", leanTo: "timber" },
  comfortable: { tower: "grey stone tower house", stone: "grey cut stone", wall: "the yard wall of grey cut stone, ten feet high", roof: "stone slabs", leanTo: "fieldstone" },
  grand: { tower: "dressed stone tower house", stone: "pale dressed stone", wall: "the yard wall of pale dressed stone, ten feet high", roof: "grey slate", leanTo: "dressed stone" }
};

/* ---------- the three towers ----------
   Every number is a square in the tower's own frame, the main block's top-left corner at (0, 0), the north wall along y = 0 (on the yard
   wall's line: the tower stands in the yard's north-west corner, its north and west faces on the circuit, before any mirroring).
   boxes: the block and its wing or corner towers (each a ring of solid wall round its inside). S: the spiral (its top-left square and the
   side it is stepped onto from). lobby: the one square of the wall the way in passes through (`out` the side the door faces; humble's on
   the first floor, reached by the outside timber stair `stair`). passes: one-square passages through the wall into a wing (from a square of
   the block to a square of the wing). hearth: the hall's and chambers' fires along the north wall (x from, to); kitchen: the kitchen's.
   table: the high table across the hall's high end, its chairs on the side `chairs`. levels: the rooms of each level by name. */
const PLANS = {
  humble: {
    boxes: [{ id: "block", x: 0, y: 0, w: 9, h: 7 }], S: { x: 1, y: 1, face: "s" },
    lobby: { at: [2, 6], out: "s", level: "upper" }, stair: { f: ["h", 7, 3, -1], landing: [2, 7] }, passes: [], murder: null,
    hearth: [3.0, 5.2], table: { x: 6.3, y: 2.8, w: 1, h: 2.2, chairs: "e" },
    bar: { w: 18, h: 16, gate: 9 },
    leanTos: [{ id: "stable", rect: [12, 1, 5, 5], door: "w" }, { id: "byre", rect: [1, 11, 6, 4], door: "n" }],
    levels: [
      { id: "ground", rooms: [{ id: "vault", purpose: "cellar", kit: "thvault", rect: [1, 1, 7, 5], label: "the vaulted ground floor, the household's store" }], slits: { vault: 3 } },
      { id: "upper", rooms: [{ id: "hall", purpose: "greathall", kit: "thhall", rect: [1, 1, 7, 5], hearth: true, label: "the hall" }], seats: { hall: 2 }, garderobe: ["hall"] },
      { id: "top", rooms: [{ id: "chamber", purpose: "bedroom", kit: "thlord", rect: [1, 1, 7, 5], hearth: true, label: "the lord's chamber" }], seats: { chamber: 2 }, garderobe: ["chamber"] },
      { id: "fourth", walk: { cap: [1, 1, 2, 3], roof: [3, 1, 5, 5], leads: [[1, 4, 2, 2]], small: [] } }
    ]
  },
  comfortable: {
    boxes: [{ id: "block", x: 0, y: 0, w: 10, h: 7 }, { id: "wing", x: 9, y: 0, w: 4, h: 5 }], S: { x: 7, y: 1, face: "s" },
    lobby: { at: [9, 5], out: "e", level: "ground" }, passes: [{ at: [9, 3], from: [8, 3], to: [10, 3], levels: ["upper", "top", "fourth"] }], murder: [9, 5],
    hearth: [4.0, 6.0], kitchen: [1.5, 4.0], table: { x: 2.0, y: 2.8, w: 1, h: 2.2, chairs: "w" },
    bar: { w: 20, h: 17, gate: 10, walk: "s", flight: 13 },
    leanTos: [{ id: "stable", rect: [14, 1, 5, 7], door: "w" }, { id: "brewhouse", rect: [15, 8, 4, 3], door: "w" }, { id: "byre", rect: [1, 11, 7, 5], door: "n" }, { id: "bakehouse", rect: [15, 11, 4, 5], door: "w" }],
    levels: [
      { id: "ground", rooms: [{ id: "kitchen", purpose: "kitchen", kit: "thkitchen", rect: [1, 1, 4, 5], kitchen: true, label: "the vaulted kitchen" },
        { id: "vault", purpose: "cellar", kit: "thvault", rect: [5, 1, 4, 5], label: "the vaulted store at the stair's foot" },
        { id: "pit", purpose: "pit", rect: [10, 1, 2, 3], label: "the pit prison, a dark stone pit under a hatch" }],
        doors: [["v", 5, 2, "the door between the store and the kitchen"]], slits: { kitchen: 2, vault: 1 } },
      { id: "upper", rooms: [{ id: "hall", purpose: "greathall", kit: "thhall", rect: [1, 1, 8, 5], hearth: true, label: "the hall" },
        { id: "closet", purpose: "closet", kit: "thwithdraw", rect: [10, 1, 2, 3], label: "the withdrawing closet in the wing" }], seats: { hall: 2 }, garderobe: ["hall"], loops: { closet: 1 } },
      { id: "top", rooms: [{ id: "chamber", purpose: "bedroom", kit: "thlord", rect: [1, 1, 8, 5], hearth: true, label: "the lord's chamber" },
        { id: "closet", purpose: "closet", kit: "thlady", rect: [10, 1, 2, 3], label: "the lady's closet in the wing" }], seats: { chamber: 2 }, garderobe: ["chamber"], loops: { closet: 1 } },
      { id: "fourth", rooms: [{ id: "west", purpose: "bedroom", kit: "thchild", rect: [1, 1, 4, 5], hearth: [1.6, 3.6], label: "the children's chamber" },
        { id: "east", purpose: "bedroom", kit: "thguest", rect: [5, 1, 4, 5], label: "the guest chamber" },
        { id: "closet", purpose: "closet", kit: "thcloset", rect: [10, 1, 2, 3], label: "the closet in the wing, a press for the chambers' linen" }],
        doors: [["v", 5, 1, "the door between the guest chamber and the children's chamber"]], seats: { west: 1, east: 1 }, loops: { closet: 1 } },
      { id: "fifth", walk: { cap: [7, 1, 2, 3], roof: [1, 1, 6, 5], leads: [[7, 4, 2, 2]], small: [[10, 1, 2, 3]] } }
    ]
  },
  grand: {
    boxes: [{ id: "block", x: 0, y: 0, w: 10, h: 8 }, { id: "towera", x: -3, y: -1, w: 4, h: 4 }, { id: "towerb", x: 9, y: 5, w: 4, h: 4 }], S: { x: 7, y: 4, face: "s" },
    lobby: { at: [7, 7], out: "s", level: "ground" }, murder: [7, 7],
    passes: [{ at: [0, 1], from: [1, 1], to: [-1, 1], levels: ["upper", "top", "fourth"] }, { at: [9, 6], from: [8, 6], to: [10, 6], levels: ["ground", "upper", "top", "fourth"] }],
    hearth: [4.2, 7.0], bed: { x: 6.9, y: 1.1, w: 2, h: 2.3, head: "n", face: "w" }, kitchen: [1.6, 4.4], table: { x: 2.0, y: 2.6, w: 1, h: 3, chairs: "w" },
    bar: { w: 22, h: 18, gate: 10, walk: "all", flight: 15, gateTower: true },
    leanTos: [{ id: "bakehouse", rect: [11, 1, 5, 3], door: "s" }, { id: "stable", rect: [16, 1, 5, 9], door: "w" }, { id: "brewhouse", rect: [1, 8, 4, 3], door: "e" },
      { id: "smithy", rect: [16, 11, 5, 4], door: "n" }, { id: "byre", rect: [1, 11, 9, 5], door: "n" }],
    levels: [
      { id: "ground", rooms: [{ id: "kitchen", purpose: "kitchen", kit: "thkitchen", rect: [1, 1, 4, 6], kitchen: true, label: "the vaulted kitchen" },
        { id: "vault", purpose: "cellar", kit: "thwell", rect: [5, 1, 4, 3], label: "the vaulted store with the tower's well" },
        { id: "stairs", purpose: "corridor", rect: [5, 4, 4, 3], label: "the stair hall at the foot of the spiral" },
        { id: "pit", purpose: "pit", rect: [-2, 0, 2, 2], label: "the pit prison, a dark stone pit under a hatch" },
        { id: "porter", purpose: "closet", kit: "thporter", rect: [10, 6, 2, 2], label: "the porter's closet" }],
        doors: [["v", 5, 5, "the door between the stair hall and the kitchen"], ["h", 4, 6, "the door between the stair hall and the store"]], slits: { kitchen: 2, vault: 1, porter: 1 } },
      { id: "upper", rooms: [{ id: "hall", purpose: "greathall", kit: "thhall", rect: [1, 1, 8, 6], hearth: true, label: "the hall" },
        { id: "closeta", purpose: "closet", kit: "thwithdraw", rect: [-2, 0, 2, 2], label: "the withdrawing closet in the corner tower" },
        { id: "closetb", purpose: "closet", kit: "thsteward", rect: [10, 6, 2, 2], label: "the steward's closet in the corner tower" }], seats: { hall: 3 }, garderobe: ["hall"], loops: { closeta: 1, closetb: 1 } },
      { id: "top", rooms: [{ id: "chamber", purpose: "bedroom", kit: "thlord", rect: [1, 1, 8, 6], hearth: [2.0, 4.6], label: "the lord's chamber" },
        { id: "closeta", purpose: "closet", kit: "thlady", rect: [-2, 0, 2, 2], label: "the lady's closet in the corner tower" },
        { id: "closetb", purpose: "closet", kit: "thstrong", rect: [10, 6, 2, 2], label: "the strongroom in the corner tower" }], seats: { chamber: 2 }, garderobe: ["chamber"], loops: { closeta: 1 } },
      { id: "fourth", rooms: [{ id: "west", purpose: "bedroom", kit: "thchild", rect: [1, 1, 4, 6], hearth: [2.1, 4.6], label: "the children's chamber" },
        { id: "east", purpose: "bedroom", kit: "thguest", rect: [5, 1, 4, 6], label: "the guest chamber" },
        { id: "closeta", purpose: "closet", kit: "thcloset", rect: [-2, 0, 2, 2], label: "the closet in the corner tower by the chambers" },
        { id: "closetb", purpose: "closet", kit: "thcloset", rect: [10, 6, 2, 2], label: "the closet in the other corner tower, a press for linen" }],
        doors: [["v", 5, 5, "the door between the children's chamber and the guest chamber"]], seats: { west: 1, east: 1 }, loops: { closeta: 1, closetb: 1 } },
      { id: "fifth", walk: { cap: [7, 4, 2, 3], roof: [1, 1, 6, 6], leads: [[7, 1, 2, 3]], small: [[-2, 0, 2, 2], [10, 6, 2, 2]] } }
    ]
  }
};

/** The lean-tos of the yard by id: the room's purpose and kit, its words by means, and its label. */
const LEANTOS = {
  stable: { purpose: "stable", kit: "thstable", label: "the stable", words: { humble: "timber stable lean-to", comfortable: "stone stable lean-to", grand: "stone stable lean-to" } },
  byre: { purpose: "byre", kit: "thbyre", label: "the byre", words: { humble: "timber byre lean-to", comfortable: "stone byre lean-to", grand: "stone byre lean-to" } },
  brewhouse: { purpose: "brewhouse", kit: "thbrew", label: "the brewhouse", words: { humble: "brewhouse lean-to", comfortable: "stone brewhouse lean-to", grand: "stone brewhouse lean-to" } },
  bakehouse: { purpose: "bakehouse", kit: "thbake", label: "the bakehouse", words: { humble: "bakehouse lean-to", comfortable: "stone bakehouse lean-to", grand: "stone bakehouse lean-to" } },
  smithy: { purpose: "smithy", kit: "thsmith", label: "the smithy shed", words: { humble: "smithy shed", comfortable: "smithy shed", grand: "stone smithy shed" } }
};

/* ---------- the shell ---------- */
/** A keep from a brief: the tower, its yard wall and gate, its lean-tos, every level laid out with walls and openings, the pieces the
    layout places by hand (the spiral, the hearths and the stack, the high table, the window seats, the garderobes), then furnished.
    `words`: { name, kind, condition } from brief.mjs. Returns the place before its yard is dressed. */
export function keepShell(brief, { words }) {
  /* TODO (design doc, "keeps": medium and large are a later job): a medium or large keep is built as the small tower house of its means */
  const P = PLANS[brief.means] ?? PLANS.comfortable, W = KEEP_WORDS[brief.means] ?? KEEP_WORDS.comfortable;
  const rand = rng(hashOf(`keep|${brief.means}|${brief.seed}`)), ruin = ["crumbling", "fallen"].includes(brief.condition);
  /* where the tower's frame sits on the map: the yard wall's corner KEEP_EDGE squares in, past whatever stands out north or west of it (a
     corner tower, the chimney stack) */
  const west = Math.max(0, ...P.boxes.map(b => -b.x)), north = Math.max(1, ...P.boxes.map(b => -b.y)), south = P.bar.gateTower ? 1 : 0;
  const ox = KEEP_EDGE + west, oy = KEEP_EDGE + north, cols = ox + P.bar.w + KEEP_EDGE, rows = oy + P.bar.h + south + KEEP_EDGE;
  const T = (x, y) => [x + ox, y + oy], TR = (x, y, w, h) => ({ x: x + ox, y: y + oy, w, h });
  /* the tower's squares: the outline, the insides (each box less its ring), and the ring (the outline less the insides) */
  const outline = new Set(), inside = new Set();
  for (const b of P.boxes) for (let x = b.x; x < b.x + b.w; x++) for (let y = b.y; y < b.y + b.h; y++) { outline.add(k2(x, y)); if (x > b.x && x < b.x + b.w - 1 && y > b.y && y < b.y + b.h - 1) inside.add(k2(x, y)); }
  const ring = [...outline].filter(k => !inside.has(k)).map(k => k.split(",").map(Number));
  const S = P.S, spiralAt = new Set(spiralSquares(S).map(p => k2(...p))), frontAt = new Set(spiralFront(S).map(p => k2(...p)));
  const levels = ruin ? [P.levels[0]] : P.levels, ids = levels.map(L => L.id), top = levels[levels.length - 1];
  /* the stack: over every hearth on the north wall, outside it, as wide as the fires' common stretch allows */
  const spans = [P.hearth, ...(P.kitchen ? [P.kitchen] : []), ...P.levels.flatMap(L => (L.rooms ?? []).filter(r => Array.isArray(r.hearth)).map(r => r.hearth))];
  const c0 = Math.max(...spans.map(s => s[0])), c1 = Math.min(...spans.map(s => s[1])), cm = (c0 + c1) / 2, cw = Math.max(1.2, Math.min(1.8, c1 - c0));
  const stackBox = { x: r3(cm - cw / 2), y: -0.9, w: r3(cw), h: 1 };
  const stackCols = new Set([...Array(9)].map((_, i) => Math.floor(stackBox.x) - 1 + i).filter(x => x + 1 > stackBox.x - 0.4 && x < stackBox.x + stackBox.w + 0.4));
  const floors = [], stairs = [];
  /* the yard wall's frame on the map: its outside corner at the tower's (0, 0) */
  const BAR = { x: 0, y: 0, w: P.bar.w, h: P.bar.h }, inBar = (x, y) => inR(BAR, x, y), yardIn = (x, y) => x > 0 && y > 0 && x < BAR.w - 1 && y < BAR.h - 1 && !outline.has(k2(x, y));
  const gx = P.bar.gate, gateBox = P.bar.gateTower ? { x: gx - 1, y: BAR.h - 2, w: 4, h: 3 } : null;
  const leanTos = P.leanTos.map(l => ({ ...l, ...LEANTOS[l.id], R: { x: l.rect[0], y: l.rect[1], w: l.rect[2], h: l.rect[3] } }));

  for (const [li, L] of levels.entries()) {
    const elev = ELEV[L.id], ground = elev === 0, rooms = [], openings = [], pieces = [], roofs = [];
    const name = L.walk ? KEEP_LEVELS.walk : KEEP_LEVELS[L.id] ?? L.id;
    const room = (id, purpose, R, label, extra = {}) => { const q = { id: `tower-${id}`, purpose, zone: ZONE[purpose] ?? "private", label, ...R, floor: FLOOR[purpose] ?? "stone", bld: "tower", ...extra }; rooms.push(q); return q; };
    const op = (kind, o, l, t, extra = {}) => openings.push({ kind, ...(o === "h" ? { a: T(t, l), b: T(t + 1, l) } : { a: T(l, t), b: T(l, t + 1) }), ...extra });
    /* a one-square opening on side `d` of square (x, y) */
    const face = (kind, x, y, d, extra = {}) => d === "n" ? op(kind, "h", y, x, extra) : d === "s" ? op(kind, "h", y + 1, x, extra) : d === "w" ? op(kind, "v", x, y, extra) : op(kind, "v", x + 1, y, extra);
    const used = new Set(), taken = new Set(), loopSq = new Set();   /* ring squares made into something, and inside squares a feature opens into */
    if (L.walk) {
      /* ---- the top: the walk on the wall's thickness all round, the caphouse over the stair, the roof inside the walk ---- */
      const cap = { x: L.walk.cap[0], y: L.walk.cap[1], w: L.walk.cap[2], h: L.walk.cap[3] }, roofR = { x: L.walk.roof[0], y: L.walk.roof[1], w: L.walk.roof[2], h: L.walk.roof[3] };
      for (const R of decompose(ring.map(p => k2(...p)))) room(`walk-${R.x}-${R.y}`, "thwalk", TR(R.x, R.y, R.w, R.h), `the wall walk round the top of the tower: ${W.stone} flags on the wall's thickness behind a crenellated parapet`, { open: true });
      for (const [i, l] of L.walk.leads.entries()) room(`leads-${i + 1}`, "thwalk", TR(...l), `the leads: a flat stretch of ${W.stone} flags inside the walk, beside the caphouse`, { open: true });
      room("caphouse", "caphouse", TR(cap.x, cap.y, cap.w, cap.h), `the caphouse: a little stone room with its own roof over the head of the spiral stair`);
      /* the caphouse door: onto the leads or the walk, from a square before the stair, never into the roof */
      const doorOf = (() => { for (const [x, y] of spiralFront(S)) for (const d of ["s", "w", "e", "n"]) { const [dx, dy] = DIRS[d], nx = x + dx, ny = y + dy;
        if (inR(cap, nx, ny) || inR(roofR, nx, ny)) continue; if (ring.some(p => p[0] === nx && p[1] === ny) || L.walk.leads.some(l => inR({ x: l[0], y: l[1], w: l[2], h: l[3] }, nx, ny))) return [x, y, d]; } })();
      face("door", ...doorOf, { label: "the caphouse's stout door out onto the leads and the wall walk" });
      roofs.push({ ...TR(roofR.x, roofR.y, roofR.w, roofR.h), label: `the tower's own steep gabled roof of ${W.roof}, inside the wall walk, its ridge along the tower`, below: 0, bld: "tower", form: "gable", ridge: roofR.w >= roofR.h ? "x" : "y", own: true });
      for (const s of L.walk.small) roofs.push({ ...TR(...s), label: `the little ${s[2] === s[3] ? "pyramid" : "gabled"} roof of ${W.roof} over the ${s[0] < 0 || s[0] > 8 ? "corner tower" : "wing"}, inside the walk`, below: 0, bld: "tower", form: s[2] === s[3] ? "hip" : "gable", own: true });
      pieces.push({ id: `tower-stack-${L.id}`, kind: "chimney", label: "the head of the tower's chimney stack, rising above the parapet", ...TR(stackBox.x, stackBox.y, stackBox.w, stackBox.h), z: 14, color: "#6b5a50", keep: true });
    } else {
      /* ---- an enclosed level: its rooms inside, the ring's features, then the ring's solid stone ---- */
      for (const r of L.rooms) room(r.id, r.purpose, TR(...r.rect), r.label, r.kit ? { kit: r.kit } : {});
      for (const [o, l, t, label] of L.doors ?? []) op("door", o, l, t, { label, bld: "tower" });
      const roomAt = (x, y) => L.rooms.find(r => inR({ x: r.rect[0], y: r.rect[1], w: r.rect[2], h: r.rect[3] }, x, y));
      /* the way in: the lobby, its door out and the yett in */
      if (P.lobby.level === L.id || (ruin && P.lobby.level === "ground")) {
        const [x, y] = P.lobby.at, d = P.lobby.out, back = { n: "s", s: "n", w: "e", e: "w" }[d];
        room("lobby", "lobby", TR(x, y, 1, 1), "the entrance lobby in the thickness of the wall, between the outer door and the yett");
        face("door", x, y, d, { front: true, label: brief.means === "humble" ? "the tower's one door, heavy oak boarded with iron, at the head of the timber stair" : brief.means === "grand" ? "the tower's door, studded oak under a carved stone lintel, in the angle of the corner tower" : "the tower's iron-studded oak door in the angle of the wing", bld: "tower" });
        face("portcullis", x, y, back, { label: "the yett: a hinged grille of wrought-iron bars just inside the door, swung back against the wall", bld: "tower", yett: true, open: true });
        used.add(k2(x, y)); taken.add(k2(x + DIRS[back][0], y + DIRS[back][1]));
      }
      if (P.murder && L.id === "upper") {
        const [x, y] = P.murder, back = { n: "s", s: "n", w: "e", e: "w" }[P.lobby.out];
        room("murder", "murderhole", TR(x, y, 1, 1), "the murder hole: a recess in the wall over the entrance lobby");
        face("door", x, y, back, { label: "a low door into the murder hole's recess", bld: "tower" });
        pieces.push({ id: "tower-murder-grate", kind: "grate", label: "the murder hole: an iron grate in the floor over the entrance lobby below", ...TR(x + 0.15, y + 0.15, 0.7, 0.7), z: 0.1, color: "#3a3a3c", keep: true });
        used.add(k2(x, y)); taken.add(k2(x + DIRS[back][0], y + DIRS[back][1]));
      }
      for (const ps of P.passes.filter(q => q.levels.includes(L.id))) {
        const [x, y] = ps.at, toBlock = sideTo(ps.at, ps.from), toWing = sideTo(ps.at, ps.to), wr = roomAt(...ps.to);
        room(`pass-${x}-${y}`, "wallpass", TR(x, y, 1, 1), "a short passage through the thickness of the wall");
        face("gap", x, y, toBlock, { label: "the open end of the passage through the wall", bld: "tower" });
        face("door", x, y, toWing, { label: `the door into ${wr?.label ?? "the wing"}`, bld: "tower" });
        used.add(k2(x, y)); taken.add(k2(...ps.from)); taken.add(k2(...ps.to));
      }
      /* the hatch over the pit, and the pit's own hatch seen from below */
      const pit = L.rooms.find(r => r.purpose === "pit");
      /* (a ruin's floors above are gone: the pit lies open, its rope rotted, and stays as it is through the wreck) */
      if (pit) pieces.push({ id: "tower-pit-hatch", kind: "trapdoor", label: ruin ? "the pit's mouth high overhead, open to the sky where the floor above has fallen" : "the hatch high overhead in the pit's vault, a knotted rope hanging from it", ...TR(pit.rect[0] + 0.25, pit.rect[1] + 0.25, 1.5, 1.5), z: 0.1, color: "#3a3028", keep: true, entry: true, ...(ruin ? { fallen: true } : {}) });
      if (L.id === "upper" && P.levels[0].rooms.some(r => r.purpose === "pit")) { const p0 = P.levels[0].rooms.find(r => r.purpose === "pit");
        pieces.push({ id: "tower-pit-trap", kind: "trapdoor", label: "the trapdoor over the pit prison, an iron-bound hatch with a ring bolt", ...TR(p0.rect[0] + 0.25, p0.rect[1] + 0.25, 1.5, 1.5), z: 0.1, color: "#5a3c22", keep: true }); }
      /* the hearths, one over the other on the north wall, each with its stack below and above (the stack on every level) */
      for (const r of L.rooms.filter(q => q.hearth || q.kitchen)) {
        const [h0, h1] = r.kitchen ? P.kitchen : Array.isArray(r.hearth) ? r.hearth : P.hearth, R = TR(h0, r.rect[1], h1 - h0, 0.85), big = r.kitchen || r.purpose === "greathall";
        pieces.push({ id: `${r.kit}-hearth`, kind: "hearth", label: hearthWords(r, brief.means), ...R, z: big ? 5 : 4, color: "#8a847a", face: "s", glow: "#ff8a20", keep: true });
        taken.add(k2(Math.floor(h0), r.rect[1])); taken.add(k2(Math.ceil(h1) - 1, r.rect[1]));
      }
      pieces.push({ id: `tower-stack-${L.id}`, kind: "chimney", label: ground ? "the foot of the tower's chimney stack, built up against the outside of the north wall" : "the tower's chimney stack, built up the outside of the north wall", ...TR(stackBox.x, stackBox.y, stackBox.w, stackBox.h), z: 12 + elev, color: "#6b5a50", keep: true });
      /* the grand lord's great bed: its place planned, in the corner by the north wall away from the stair's mouth, so the window seats
         and the garderobe keep off its walls (left to the furnisher among them it was walled into a pocket one seed in four) */
      const lord = L.rooms.find(r => r.kit === "thlord");
      if (lord && P.bed) { const b = P.bed;
        pieces.push({ id: "lord-bed", kind: "bed", label: "the lord's great curtained bed hung with embroidered hangings", ...TR(b.x, b.y, b.w, b.h), z: 6, color: "#8a3b30", head: b.head, headAt: b.head, face: b.face, group: "sleep", keep: true });
        for (let x = Math.floor(b.x) - 1; x < b.x + b.w + 1; x++) for (let y = Math.floor(b.y) - 1; y < b.y + b.h + 1; y++) taken.add(k2(x, y)); }
      /* the high table across the hall's high end, the lord's chair behind it */
      const hall = L.rooms.find(r => r.purpose === "greathall");
      if (hall) { const t = P.table, cx = t.chairs === "e" ? t.x + t.w + 0.05 : t.x - 0.7;
        pieces.push({ id: "dais", kind: "dais", label: brief.means === "humble" ? "a low step of boards across the high end of the hall" : `the dais across the high end of the hall, a step up of ${brief.means === "grand" ? "dressed" : "worn"} stone`, ...TR(t.chairs === "e" ? t.x - 0.3 : hall.rect[0], t.y - 0.4, t.chairs === "e" ? hall.rect[0] + hall.rect[2] - t.x + 0.3 : t.x + t.w + 0.3 - hall.rect[0], t.h + 0.8), z: 0.5, color: "#8a847a", keep: true });
        pieces.push({ id: "high-table", kind: "table", label: TABLE_WORDS[brief.means], ...TR(t.x, t.y, t.w, t.h), z: 3, color: "#7a5434", face: t.chairs === "e" ? "w" : "e", keep: true });
        const n = brief.means === "humble" ? 1 : Math.max(2, Math.floor(t.h / 0.75));
        /* (a humble hall has no room for a board down its middle: the household sits on a bench behind the high table, beside the lord's chair) */
        if (brief.means === "humble") pieces.push({ id: "high-bench", kind: "tablebench", label: "a plain bench behind the high table for the household", ...TR(cx + 0.05, t.y + 0.85, 0.5, t.h - 0.95), z: 1.8, color: "#7a5434", part: "high-table", keep: true });
        for (let i = 0; i < n; i++) pieces.push({ id: `high-chair-${i + 1}`, kind: "chair", label: i === Math.floor((n - 1) / 2) ? (brief.means === "grand" ? "the lord's great carved chair at the high table" : brief.means === "humble" ? "the lord's plain oak chair at the high table" : "the lord's high-backed chair at the high table") : brief.means === "humble" ? "a stool at the high table" : "a chair at the high table", ...TR(cx, t.y + 0.1 + i * (t.h - 0.2) / n, 0.6, Math.min(0.6, (t.h - 0.2) / n - 0.05)), z: 3, color: "#6a3e2a", part: "high-table", face: t.chairs === "e" ? "w" : "e", keep: true });
        /* (the squares the table and its chairs stand on, and the floor kept clear before it, take no window seat's opening) */
        const band = t.chairs === "e" ? { x: t.x - 1, y: t.y, w: 1, h: t.h } : { x: t.x + t.w, y: t.y, w: 1, h: t.h };
        for (const p of [...pieces.filter(q => q.part === "high-table" || q.id === "high-table").map(q => ({ x: q.x - ox, y: q.y - oy, w: q.w, h: q.h })), band])
          for (let x = Math.floor(p.x); x < p.x + p.w - 0.05; x++) for (let y = Math.floor(p.y); y < p.y + p.h - 0.05; y++) taken.add(k2(x, y));
      }
      for (const k of [...spiralAt, ...frontAt]) taken.add(k);
      /* the ring's features: window seats, the garderobe, the wings' and towers' small windows, the ground's slits */
      const outerOf = (x, y) => { for (const d of ["n", "s", "w", "e"]) { const [dx, dy] = DIRS[d], ix = x - dx, iy = y - dy;
          if (inside.has(k2(ix, iy)) && !outline.has(k2(x + dx, y + dy))) return { d, s: [ix, iy] }; } return null; };
      const fires = (L.rooms ?? []).filter(r => r.hearth || r.kitchen).map(r => r.kitchen ? P.kitchen : Array.isArray(r.hearth) ? r.hearth : P.hearth);   /* (nor beside this level's fires: a tall hearth keeps off windows) */
      const blocked = (x, y, d) => (d === "n" && (stackCols.has(x) || fires.some(([h0, h1]) => x + 1 > h0 - 1 && x < h1 + 1))) || (P.stair && !ground && y === P.stair.f[1] - 1 && d === "s" && x >= P.stair.f[2] && x <= P.stair.f[2] + 2);   /* (no window over the outside stair) */
      const near = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => used.has(k2(x + dx, y + dy)));
      const cands = (rid, strict = true, wide = false) => ring.filter(([x, y]) => { const o = outerOf(x, y); if (!o || used.has(k2(x, y)) || near(x, y) || blocked(x, y, o.d)) return false;
          const r = roomAt(...o.s); if (!r || r.id !== rid || taken.has(k2(...o.s))) return false;
          if (strict) { const R = { x: r.rect[0], y: r.rect[1], w: r.rect[2], h: r.rect[3] }, along = o.d === "n" || o.d === "s" ? x - R.x : y - R.y, len = o.d === "n" || o.d === "s" ? R.w : R.h; if (len > 2 && (along < 1 || along > len - 2)) return false;
            if (wide && len > 4 && (along < 2 || along > len - 3)) return false; }   /* (a window seat's recess keeps out of the room's corners, which stay for its furniture) */
          return true; }).map(([x, y]) => ({ x, y, ...outerOf(x, y), r: rand() }));
      const pick = list => list.sort((a, b) => a.score - b.score || a.r - b.r)[0];
      const yardSide = d => d === "s" || d === "e";   /* the faces toward the yard (before mirroring): a garderobe's chute keeps off them */
      for (const rid of L.garderobe ?? []) {
        const pairs = cands(rid, false).flatMap(c => { const along = c.d === "n" || c.d === "s" ? [1, 0] : [0, 1];
          return [1, -1].map(sg => ({ ...c, x2: c.x + sg * along[0], y2: c.y + sg * along[1] })).filter(q => { const o2 = outerOf(q.x2, q.y2); return o2 && o2.d === c.d && !used.has(k2(q.x2, q.y2)) && !near(q.x2, q.y2) && !blocked(q.x2, q.y2, c.d); })
            .map(q => ({ ...q, score: (yardSide(c.d) ? 2 : 0) + (taken.has(k2(...outerOf(q.x2, q.y2).s)) ? 0 : 0) })); });
        const g = pick(pairs); if (!g) continue;
        const R = { x: Math.min(g.x, g.x2), y: Math.min(g.y, g.y2), w: Math.abs(g.x - g.x2) + 1, h: Math.abs(g.y - g.y2) + 1 };
        room(`garderobe-${rid}`, "garderobe", TR(R.x, R.y, R.w, R.h), `the garderobe: a privy closet in the thickness of the wall, off ${roomLabel(L, rid)}`);
        face("door", g.x, g.y, { n: "s", s: "n", w: "e", e: "w" }[g.d], { label: `the door of the garderobe off ${roomLabel(L, rid)}`, bld: "tower" });
        const [dx, dy] = [g.x2 - g.x, g.y2 - g.y];
        pieces.push({ id: `tower-garderobe-${rid}`, kind: "garderobe", label: brief.means === "grand" ? "a garderobe: a stone seat with a carved oak lid over a chute through the wall" : "a garderobe: a stone seat with a wooden lid over a chute through the wall", ...TR(g.x2 + 0.1, g.y2 + 0.1, 0.8, 0.8), z: 3, color: "#8a847a", face: dx > 0 ? "w" : dx < 0 ? "e" : dy > 0 ? "n" : "s", keep: true });
        for (const k of [k2(g.x, g.y), k2(g.x2, g.y2)]) used.add(k); taken.add(k2(...g.s));
      }
      const seatNo = { n: 0 };
      for (const [rid, n] of Object.entries(L.seats ?? {})) for (let i = 0; i < n; i++) {
        const c = pick([...cands(rid, true, true), ...cands(rid, true).map(q => ({ ...q, worse: 2 })), ...cands(rid, false).map(q => ({ ...q, worse: 4 }))].map(q => ({ ...q, score: (q.worse ?? 0) + (q.d === "n" ? 1 : 0) + (rid === "hall" && P.table && Math.abs(q.x - (P.table.x + 0.5)) < 3 ? -0.5 : 0) }))); if (!c) break;
        const id = `seat-${c.x}-${c.y}`; seatNo.n++;
        room(id, "embrasure", TR(c.x, c.y, 1, 1), `a window seat in the thickness of the wall, off ${roomLabel(L, rid)}`);
        face("gap", c.x, c.y, { n: "s", s: "n", w: "e", e: "w" }[c.d], { label: "the open side of the window seat's recess", bld: "tower" });
        face("window", c.x, c.y, c.d, { label: brief.means === "humble" ? "a small window with wooden shutters at the end of the window seat" : brief.means === "grand" ? "a glazed window with leaded panes at the end of the window seat" : "a half-glazed window with shutters at the end of the window seat", bld: "tower" });
        const ns = c.d === "n" || c.d === "s";
        for (const [k, sd] of [[1, 0], [2, 1]]) pieces.push({ id: `tower-${id}-${k}`, kind: "windowseat", label: brief.means === "humble" ? "a plain stone bench along the side of the window recess" : "a stone window seat with a cushion along the side of the recess", ...TR(ns ? c.x + (sd ? 0.68 : 0.04) : c.x + 0.1, ns ? c.y + 0.1 : c.y + (sd ? 0.68 : 0.04), ns ? 0.28 : 0.8, ns ? 0.8 : 0.28), z: 1.5, color: "#8a847a", keep: true });
        used.add(k2(c.x, c.y)); taken.add(k2(...c.s));
      }
      /* a closet's small window straight through the wall; the ground's arrow slits the same, narrow */
      /* (each takes a run of three wall squares along its face for itself, the window mid-run, so no corner of the wall's runs holds it) */
      const runOf = new Set(), loopRuns = [];
      const doorEnds = () => new Set(openings.filter(q => q.kind === "door" || q.kind === "portcullis").flatMap(q => [q.a, q.b].map(p => k2(p[0] - ox, p[1] - oy))));
      const touches = (c, ends) => [[c.x, c.y], [c.x + 1, c.y], [c.x, c.y + 1], [c.x + 1, c.y + 1]].some(p => ends.has(k2(...p)));   /* (both faces' ends are the square's corners) */
      const ringSet = new Set(ring.map(p => k2(...p))), sides = c => (c.d === "n" || c.d === "s" ? [[c.x - 1, c.y], [c.x + 1, c.y]] : [[c.x, c.y - 1], [c.x, c.y + 1]]).map(p => k2(...p));
      /* (nor into a room two squares or less across on its south or east face: the inner window would stand at the room's corner) */
      const narrowIn = q => (q.d === "s" || q.d === "e") && roomAt(...q.s).rect[q.d === "s" ? 2 : 3] <= 2;
      const loop = (rid, slit) => { const ends = doorEnds(), c = pick(cands(rid).filter(q => !touches(q, ends) && !narrowIn(q) && sides(q).every(k => ringSet.has(k) && !used.has(k) && !runOf.has(k))).map(q => ({ ...q, score: 0 }))); if (!c) return;
        const run = [k2(c.x, c.y), ...sides(c)]; for (const k of run) runOf.add(k); loopRuns.push(boxOfSet(new Set(run)));
        const back = { n: "s", s: "n", w: "e", e: "w" }[c.d], extra = slit ? { slit: true, label: "a narrow slit window splayed through the thick wall", bld: "tower" } : { label: "a small window deep in the thick wall", bld: "tower" };
        /* (the square it runs through stays in the wall's solid run, so both its faces are walls and each window sits mid-run) */
        face("window", c.x, c.y, c.d, extra); face("window", c.x, c.y, back, { ...extra, inner: true }); used.add(k2(c.x, c.y)); loopSq.add(k2(c.x, c.y)); taken.add(k2(...c.s)); };
      for (const [rid, n] of Object.entries(L.loops ?? {})) for (let i = 0; i < n; i++) loop(rid, false);
      for (const [rid, n] of Object.entries(L.slits ?? {})) for (let i = 0; i < n; i++) loop(rid, true);
      /* the ring's solid stone: what is left of it */
      for (const R of [...loopRuns, ...decompose(ring.map(p => k2(...p)).filter(k => !used.has(k) && !runOf.has(k)))]) room(`wall-${R.x}-${R.y}`, "wallstone", TR(R.x, R.y, R.w, R.h), `the tower's ${W.stone} wall, five feet thick, solid stone`, { solid: true, floor: "walltop" });
      /* a ruin: one square of the wall breached to the footing, so the vault can be walked into */
      if (ruin) breach(rooms, openings, rand, ox, oy, outline, inside, (x, y) => yardIn(x, y) && !leanTos.some(l => inR(l.R, x, y)) && !(gateBox && inR(gateBox, x, y)), new Set([...spiralAt, ...frontAt]), loopSq);
    }
    /* ---- the yard wall, its gate and its walk; the lean-tos; the humble tower's timber stair ---- */
    yardLevel({ L, li, elev, ground, rooms, openings, pieces, roofs, P, W, brief, BAR, inBar, yardIn, outline, gx, gateBox, leanTos, TR, T, ox, oy, stairs, levels, ruin });
    floors.push({ id: L.id, name, elev, height: 10, outside: ground ? "yard" : "below", rooms, walls: wallsOf(rooms, { outline, BAR, ox, oy, pieces }), openings, pieces, lights: [], ...(roofs.length ? { roofs } : {}) });
  }
  /* the spiral: the same squares on every level, its foot in the vault and its head in the caphouse; a ruin's is a stump */
  if (!ruin) {
    const sp = spiralStair({ x: S.x + ox, y: S.y + oy, face: S.face }, ids, { id: "stair-spiral" });
    stairs.push(...sp.stairs.map(s => ({ ...s, bld: "tower" })));
    for (const f of floors) { const q = { ...sp.pieces[f.id], bld: "tower" };
      if (f.id === top.id) q.label = "the head of the spiral stair inside the caphouse, a low stone kerb round its well";
      if (f.id === "ground" && P.lobby.level !== "ground") q.entry = true;   /* humble: the store is reached only down the spiral */
      f.pieces.push(q); }
  } else floors[0].pieces.push({ id: "stair-spiral-stump", kind: "spiral", label: "the stump of the stone spiral stair, its upper turns fallen into the vault", x: S.x + ox + 0.04, y: S.y + oy + 0.04, w: SPIRAL - 0.08, h: SPIRAL - 0.08, z: 2, color: "#8a847a", face: S.face, spiral: true, fallen: true, keep: true, bld: "tower" });
  const tbox = boxOfSet(outline);
  const buildings = [{ id: "tower", type: "keep", kind: W.tower, box: TR(tbox.x, tbox.y, tbox.w, tbox.h), floors: floors.filter(f => f.rooms.some(r => r.bld === "tower")).map(f => f.id), main: true },
    ...(gateBox ? [{ id: "gate", type: "gatehouse", kind: `small gate tower of ${W.stone}`, box: TR(gateBox.x, gateBox.y, gateBox.w, gateBox.h), floors: floors.filter(f => f.rooms.some(r => r.bld === "gate")).map(f => f.id), main: false }] : []),
    ...leanTos.map(l => ({ id: l.id, type: l.id, kind: l.words[brief.means], box: TR(l.R.x, l.R.y, l.R.w, l.R.h), floors: ["ground"], main: false }))];
  const shell = { schema: 2, site: "keep", keep: { bar: TR(0, 0, BAR.w, BAR.h), yard: TR(1, 1, BAR.w - 2, BAR.h - 2), tower: buildings[0].box, stone: W.stone, mirrored: false },
    id: `brief-keep-small-${brief.means}-${brief.seed}`, name: words.name, kind: words.kind, condition: words.condition, cols, rows, brief, buildings, stairs,
    yard: { ground: "grass", paths: [] }, floors };
  /* furnished whole (each room's kit; the shell's own pieces stand for their steps), then every piece and light given its building */
  /* (furnished as the small one's id, so a medium or large keep, the small tower house for now, is the same layout; then its own id) */
  const place = furnish(shell, { seed: brief.seed }); place.id = `brief-keep-${brief.size}-${brief.means}-${brief.seed}`;
  for (const f of place.floors) {
    const bldAt = p => { const cx = p.x + (p.w ?? 0) / 2, cy = p.y + (p.h ?? 0) / 2; return f.rooms.find(r => r.bld && cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h)?.bld; };
    for (const p of f.pieces) if (p.bld == null) { const b = p.kind === "chimney" ? "tower" : bldAt(p); if (b) p.bld = b; }
    for (const l of f.lights) { const p = f.pieces.find(q => q.id === l.fixture); if (p?.bld) l.bld = p.bld; }
  }
  /* mirrored left to right on even layout numbers: the tower in the yard's north-east corner */
  if (brief.seed % 2 === 0) mirrorPlace(place);
  place.yard.paths = keepPaths(place);
  return place;
}

/* the rooms' zones and floors by purpose (brief.mjs ROOMS holds the same, for its checks) */
const ZONE = { greathall: "public", kitchen: "service", cellar: "service", corridor: "corridor", bedroom: "private", closet: "private", pit: "private", wallstone: "wall", embrasure: "wall", murderhole: "wall", wallpass: "corridor", garderobe: "private", lobby: "public", thwalk: "wall", caphouse: "wall", stairhead: "wall", gate: "public", gatechamber: "public", walk: "wall", stable: "public", byre: "public", brewhouse: "public", bakehouse: "public", smithy: "public" };
const FLOOR = { greathall: "stone", kitchen: "stone", cellar: "stone", corridor: "stone", bedroom: "planks", closet: "planks", pit: "earth", wallstone: "walltop", stairhead: "planks", gatechamber: "planks", stable: "earth", byre: "earth", brewhouse: "stone", bakehouse: "stone", smithy: "earth" };
const TABLE_WORDS = { humble: "the high table: a board on trestles across the high end, a pewter cup and a candlestick on it", comfortable: "the high table across the high end, laid with a linen cloth, pewter cups and a candlestick", grand: "the high table across the high end, laid with a white cloth, silver cups and candlesticks" };
function hearthWords(r, means) {
  if (r.kitchen) return means === "grand" ? "the kitchen's great arched fireplace with a spit, a crane and a great pot on its hook" : "the kitchen's great fireplace with a spit and a pot on its hook";
  if (r.purpose === "greathall") return means === "humble" ? "a great plain stone fireplace in the north wall with a log fire" : means === "grand" ? "a great carved stone fireplace in the north wall with a log fire" : "a great stone fireplace with a moulded lintel in the north wall, a log fire in it";
  return means === "grand" ? "a carved stone fireplace in the north wall with a log fire" : "a stone fireplace in the north wall with a small log fire";
}
/* (a recess off a bedchamber says only "the chamber": the critic reads "guest" or "children" in a room's name as a room slept in) */
const roomLabel = (L, rid) => { const l = L.rooms.find(r => r.id === rid)?.label ?? "the room"; return /guest|children/.test(l) ? "the chamber" : l; };
const sideTo = ([x, y], [tx, ty]) => (tx > x ? "e" : tx < x ? "w" : ty > y ? "s" : "n");
/** A set of squares ("x,y") as rectangles: rows of two or more first, what is left in columns. */
function decompose(keys) {
  const left = new Set(keys), out = [], pts = [...left].map(k => k.split(",").map(Number)).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  for (const [x, y] of pts) { if (!left.has(k2(x, y)) || left.has(k2(x - 1, y))) continue; let w = 1; while (left.has(k2(x + w, y))) w++; if (w < 2) continue; for (let i = 0; i < w; i++) left.delete(k2(x + i, y)); out.push({ x, y, w, h: 1 }); }
  for (const [x, y] of pts) { if (!left.has(k2(x, y)) || left.has(k2(x, y - 1))) continue; let h = 1; while (left.has(k2(x, y + h))) h++; for (let i = 0; i < h; i++) left.delete(k2(x, y + i)); out.push({ x, y, w: 1, h }); }
  return out;
}
const boxOfSet = set => { const ps = [...set].map(k => k.split(",").map(Number)), xs = ps.map(p => p[0]), ys = ps.map(p => p[1]);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1 }; };

/** A ruin's breach: one square of the tower's wall on a yard face, walkable from the yard to the vault, made a gap at both faces. */
function breach(rooms, openings, rand, ox, oy, outline, inside, open, stairSq, loopSq) {
  /* (through plain wall only, not a square a window runs through, and out onto open yard, not into a lean-to or the yard wall) */
  const solid = rooms.filter(r => r.solid && r.bld === "tower"), cands = [];
  for (const r of solid) for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) {
    const lx = x - ox, ly = y - oy;
    for (const d of ["s", "e"]) { const [dx, dy] = DIRS[d]; if (inside.has(k2(lx - dx, ly - dy)) && !outline.has(k2(lx + dx, ly + dy)) && open(lx + dx, ly + dy) && !stairSq.has(k2(lx - dx, ly - dy)) && !loopSq.has(k2(lx, ly)) && !rooms.some(q => !q.solid && inR(q, x - dx, y - dy) && q.purpose === "pit")) cands.push({ r, x, y, d, s: rand() + (rooms.some(q => !q.solid && inR(q, x - dx, y - dy) && q.kit === "thvault") ? 1 : 0) }); }   /* (the store's walls kept for its cask rack where another room will do) */
  }
  /* (not beside another opening: the lobby's or a slit's squares) */
  const nearOp = c => openings.some(o => [o.a, o.b].some(p => Math.abs(p[0] - c.x - 0.5) <= 1.6 && Math.abs(p[1] - c.y - 0.5) <= 1.6));
  const c = cands.map(q => ({ ...q, s: q.s + (nearOp(q) ? 0.5 : 0) })).sort((a, b) => a.s - b.s)[0]; if (!c) return;
  /* the square leaves its run: the run split round it */
  const R = c.r, i = rooms.indexOf(R); rooms.splice(i, 1);
  const parts = R.w > 1 ? [{ ...R, w: c.x - R.x }, { ...R, x: c.x + 1, w: R.x + R.w - c.x - 1 }] : [{ ...R, h: c.y - R.y }, { ...R, y: c.y + 1, h: R.y + R.h - c.y - 1 }];
  for (const p of parts.filter(p => p.w > 0 && p.h > 0)) rooms.push({ ...p, id: `tower-wall-${p.x - ox}-${p.y - oy}` });
  rooms.push({ id: "tower-breach", purpose: "wallpass", zone: "corridor", label: "a breach broken through the tower's wall to the footing, heaped with fallen stone", x: c.x, y: c.y, w: 1, h: 1, floor: "stone", bld: "tower" });
  const [dx, dy] = DIRS[c.d], back = { s: "n", e: "w" }[c.d];
  const line = (x, y, d) => d === "s" ? { a: [x, y + 1], b: [x + 1, y + 1] } : d === "n" ? { a: [x, y], b: [x + 1, y] } : d === "e" ? { a: [x + 1, y], b: [x + 1, y + 1] } : { a: [x, y], b: [x, y + 1] };
  openings.push({ kind: "gap", ...line(c.x, c.y, c.d), broken: true, label: "a breach in the tower's wall, its stones fallen to the footing", bld: "tower", keepBreach: true });
  openings.push({ kind: "gap", ...line(c.x, c.y, back), broken: true, label: "a breach in the tower's wall, its stones fallen to the footing", bld: "tower", keepBreach: true });
  void dx; void dy;
}

/* ---------- the yard wall, the gate, the lean-tos ---------- */
function yardLevel(o) {
  const { L, elev, ground, rooms, openings, pieces, roofs, P, W, brief, BAR, outline, gx, gateBox, leanTos, TR, T, stairs, levels, ruin } = o;
  const walkAll = P.bar.walk === "all", walkS = P.bar.walk === "s" || walkAll;
  /* the wall's squares: the yard's outer ring, less the tower's own squares (and the gate) */
  const ringSq = [];
  for (let x = 0; x < BAR.w; x++) for (let y = 0; y < BAR.h; y++) if ((x === 0 || y === 0 || x === BAR.w - 1 || y === BAR.h - 1) && !outline.has(k2(x, y))) ringSq.push([x, y]);
  const isGate = (x, y) => y === BAR.h - 1 && x >= gx && x < gx + 2, inGateBox = (x, y) => gateBox && inR(gateBox, x, y);
  if (ground) {
    for (const R of decompose(ringSq.filter(([x, y]) => !isGate(x, y) && !inGateBox(x, y)).map(p => k2(...p))))
      rooms.push({ id: `yardwall-${R.x}-${R.y}`, purpose: "wallstone", zone: "wall", solid: true, label: W.wall, ...TR(R.x, R.y, R.w, R.h), floor: "walltop" });
    /* the gate: humble plain leaves in the wall, comfortable an arch with the walk over it, grand a small gate tower */
    const leaf = brief.means === "humble" ? "a heavy timber gate leaf" : "an iron-bound oak gate leaf";
    if (gateBox) {
      rooms.push({ id: "gate-passage", purpose: "gate", zone: "public", label: "the gate passage through the gate tower", ...TR(gx, gateBox.y, 2, gateBox.h), floor: "stone", bld: "gate" });
      for (const x of [gateBox.x, gateBox.x + 3]) rooms.push({ id: `gate-flank-${x}`, purpose: "wallstone", zone: "wall", solid: true, label: `the gate tower's wall of ${W.stone}, solid stone`, ...TR(x, gateBox.y, 1, gateBox.h), floor: "walltop", bld: "gate" });
      for (const k of [0, 1]) openings.push({ kind: "door", a: T(gx + k, gateBox.y + gateBox.h), b: T(gx + k + 1, gateBox.y + gateBox.h), front: true, pair: "yard-gate", label: "the gateway of the gate tower", leaf, bld: "gate" });
      openings.push({ kind: "gap", a: T(gx, gateBox.y), b: T(gx + 2, gateBox.y), label: "the inner arch of the gate passage, open to the yard", bld: "gate" });
    } else {
      rooms.push({ id: "yard-gate", purpose: "gate", zone: "public", label: brief.means === "humble" ? "the yard gate: an opening in the wall closed by two timber leaves" : "the yard gate: an arched passage through the wall, the walk running over it", ...TR(gx, BAR.h - 1, 2, 1), floor: "stone" });
      for (const k of [0, 1]) openings.push({ kind: "door", a: T(gx + k, BAR.h), b: T(gx + k + 1, BAR.h), front: true, pair: "yard-gate", label: "the yard gate's two leaves", leaf });
      openings.push({ kind: "gap", a: T(gx, BAR.h - 1), b: T(gx + 2, BAR.h - 1), label: "the inner side of the yard gate, open to the yard" });
    }
    /* the lean-tos against the wall's inner face: one room each, a door to the yard */
    for (const l of leanTos) {
      rooms.push({ id: l.id, purpose: l.purpose, kit: l.kit, zone: "public", label: l.label, ...TR(l.R.x, l.R.y, l.R.w, l.R.h), floor: FLOOR[l.purpose] ?? "earth", bld: l.id,
        ...(l.id === "stable" || l.id === "byre" ? { back: { n: "s", s: "n", w: "e", e: "w" }[l.door] } : {}) });   /* (the stalls along the back wall, the yard wall's, facing the door) */
      const R = l.R, d = l.door, t = d === "n" || d === "s" ? R.x + Math.floor((R.w - 1) / 2) : R.y + Math.floor((R.h - 1) / 2);
      const line = d === "n" ? { a: T(t, R.y), b: T(t + 1, R.y) } : d === "s" ? { a: T(t, R.y + R.h), b: T(t + 1, R.y + R.h) } : d === "w" ? { a: T(R.x, t), b: T(R.x, t + 1) } : { a: T(R.x + R.w, t), b: T(R.x + R.w, t + 1) };
      /* (the smithy shed's a pair of leaves, wide enough to lead a horse in to be shod) */
      if (l.id === "smithy") { const two = (u, i) => d === "n" || d === "s" ? { a: [u.a[0] + i, u.a[1]], b: [u.b[0] + i, u.b[1]] } : { a: [u.a[0], u.a[1] + i], b: [u.b[0], u.b[1] + i] };
        for (const i of [0, 1]) openings.push({ kind: "door", ...two(line, i), front: true, label: `one of the pair of doors of ${l.label}`, bld: l.id }); }
      else openings.push({ kind: "door", ...line, front: true, label: `the door of ${l.label}`, bld: l.id });
      /* a window in the yard face beside the door, unless it is the byre's or the face is too short */
      const len = d === "n" || d === "s" ? R.w : R.h;
      /* (two squares off the door either side, never at the wall's end square) */
      const lo = d === "n" || d === "s" ? R.x : R.y, tw = [t + 2, t - 2].find(v => v - lo >= 1 && v - lo <= len - 2);
      if (l.id !== "byre" && tw != null) {
        openings.push({ kind: "window", ...(d === "n" ? { a: T(tw, R.y), b: T(tw + 1, R.y) } : d === "s" ? { a: T(tw, R.y + R.h), b: T(tw + 1, R.y + R.h) } : d === "w" ? { a: T(R.x, tw), b: T(R.x, tw + 1) } : { a: T(R.x + R.w, tw), b: T(R.x + R.w, tw + 1) }), label: "a small shuttered window", bld: l.id }); }
    }
    /* the humble tower's timber stair up its south wall to the first-floor door */
    if (P.stair && !ruin) { const f = flight(...P.stair.f), [up] = stairPieces({ ...f, squares: f.squares.map(p => T(...p)), foot: T(...f.foot), head: T(...f.head) }, "tower-stair", "ground", "upper", false);
      up.label = "a steep outside stair of timber against the tower's wall, up to the door on the first floor"; up.outdoor = true; up.bld = "tower";
      pieces.push(up); stairs.push({ id: "tower-stair", lower: "ground", upper: "upper", ...boxOfT(f, T), bld: "tower" }); }
    /* the yard wall's walk: a flight of stone steps up from the yard */
    if (walkS && !ruin) { const f = flight("v", P.bar.flight, BAR.h - 4, 1), Tf = { ...f, squares: f.squares.map(p => T(...p)), foot: T(...f.foot), head: T(...f.head) }, [up] = stairPieces(Tf, "yard-walk-stair", "ground", "upper", true);
      up.label = `a flight of ${["kept", "worn"].includes(brief.condition) ? "" : "cracked "}stone steps without a rail, up from the yard to the walk on the yard wall`; up.outdoor = true;
      pieces.push(up); stairs.push({ id: "yard-walk-stair", lower: "ground", upper: "upper", ...boxOfT(f, T) }); }
    return;
  }
  /* ---- above the ground ---- */
  if (L.id === "upper") {
    /* the humble tower's landing at the head of its timber stair, before the door */
    if (P.stair) { const [x, y] = P.stair.landing, f = flight(...P.stair.f), [, down] = stairPieces({ ...f, squares: f.squares.map(p => T(...p)), foot: T(...f.foot), head: T(...f.head) }, "tower-stair", "ground", "upper", false);
      rooms.push({ id: "tower-landing", purpose: "stairhead", zone: "wall", label: "the timber landing at the head of the outside stair, before the tower's door", ...TR(x, y, 1, 1), floor: "planks", bld: "tower", open: true });
      down.label = "the head of the outside timber stair, open to the yard below"; down.bld = "tower"; pieces.push(down); }
    /* the walk on the yard wall: on the gate side (comfortable) or right round (grand) */
    if (walkS) {
      const walkSq = ringSq.filter(([x, y]) => (walkAll || y === BAR.h - 1) && !inGateBox(x, y));
      for (const R of decompose(walkSq.map(p => k2(...p)))) rooms.push({ id: `yardwalk-${R.x}-${R.y}`, purpose: "walk", zone: "wall", label: `the walk along the top of the yard wall: ${W.stone} flags behind a parapet, open to the yard on its inner side`, ...TR(R.x, R.y, R.w, R.h), floor: "stone", open: true });
      const f = flight("v", P.bar.flight, BAR.h - 4, 1), [, down] = stairPieces({ ...f, squares: f.squares.map(p => T(...p)), foot: T(...f.foot), head: T(...f.head) }, "yard-walk-stair", "ground", "upper", true);
      down.label = "the head of the stone steps down from the walk into the yard"; pieces.push(down);
      /* (its squares a landing of the walk's own, so the walk is entered from them) */
      { const B = boxOfSet(new Set(f.squares.map(p => k2(...p)))); rooms.push({ id: "yardwalk-stairhead", purpose: "walk", zone: "wall", label: "the head of the steps up from the yard, at the inner side of the walk", ...TR(B.x, B.y, B.w, B.h), floor: "stone", open: true }); }
      if (gateBox) {
        rooms.push({ id: "gate-chamber", purpose: "gatechamber", kit: "thgate", zone: "public", label: "the gate chamber over the passage", ...TR(gateBox.x, gateBox.y, gateBox.w, gateBox.h), floor: "planks", bld: "gate" });
        for (const [x, d] of [[gateBox.x, "w"], [gateBox.x + gateBox.w, "e"]]) openings.push({ kind: "door", a: T(x, BAR.h - 1), b: T(x, BAR.h), label: `the gate chamber's door out onto the walk`, bld: "gate", side: d });
        pieces.push({ id: "gate-murder-grate", kind: "grate", label: "a murder hole: an iron grate in the floor over the gate passage", ...TR(gx + 0.6, gateBox.y + 0.6, 0.8, 1.6), z: 0.1, color: "#3a3a3c", keep: true, bld: "gate" });
      }
    }
  } else if (gateBox && walkS) roofs.push({ ...TR(gateBox.x, gateBox.y, gateBox.w, gateBox.h), label: `the gate tower's pyramid roof of ${W.roof}`, below: Math.max(1, Math.round((elev - 10) / 10)), bld: "gate", form: "hip" });
  /* every level above the ground: the lean-tos as their roofs, a storey or more below */
  for (const l of leanTos) roofs.push({ ...TR(l.R.x, l.R.y, l.R.w, l.R.h), label: `the lean-to roof of ${l.label.replace(/^the /, "the ")}, of ${brief.means === "humble" ? "thatch" : brief.means === "grand" ? "slate" : "stone slabs"}, sloping down from the yard wall`, below: Math.round(elev / 10), bld: l.id, form: "leanto", high: l.door === "w" ? "e" : l.door === "e" ? "w" : l.door === "n" ? "s" : "n" });
  void levels;
}
const boxOfT = (f, T) => { const b = boxOf(f), [x, y] = T(b.x, b.y); return { ...b, x, y }; };

/** Walls from the rooms of a level: a wall on every edge between two different rooms or a room and nothing, none between two solid
    squares (one mass of stone) or two open walks; an outside face `outer`, a partition `inner`; a walk's outer edge a parapet, its inner
    edge (a drop to the yard or onto the roof) a low edge. Touching edges of one kind and building on one line join into one run. */
function wallsOf(rooms, { outline, BAR, ox, oy, pieces = [] }) {
  /* (no edge where a flight from below comes up onto a walk or a landing: the steps' head square is open to it) */
  const head = new Set(pieces.filter(q => q.stair && q.kind === "stairwell").flatMap(q => { const out = []; for (let x = Math.floor(q.x); x < q.x + q.w - 0.05; x++) for (let y = Math.floor(q.y); y < q.y + q.h - 0.05; y++) out.push(k2(x, y)); return out; }));
  const at = new Map(); for (const r of rooms) for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) at.set(k2(x, y), r);
  const beyond = (r, x, y) => r.bld === "tower" ? !outline.has(k2(x - ox, y - oy)) : !inR({ x: BAR.x + ox, y: BAR.y + oy, w: BAR.w, h: BAR.h }, x, y) || outline.has(k2(x - ox, y - oy));
  const kindOfEdge = (A, B, bx, by) => {
    if (B && A.id === B.id) return null;
    if (B && A.solid && B.solid) return null;
    if (B && A.open && B.open) return null;
    if (!B && A.open && head.has(k2(bx, by))) return null;
    if (!B && A.open) return A.purpose !== "stairhead" && beyond(A, bx, by) ? "parapet" : "edge";   /* (the timber landing has a rail, no parapet) */
    if (!B) return "outer";
    if (A.solid || B.solid || A.open || B.open || A.bld !== B.bld) return "outer";
    return "inner";
  };
  const edges = new Map();
  for (const [k, A] of at) { const [x, y] = k.split(",").map(Number);
    for (const [d, [dx, dy]] of Object.entries(DIRS)) { const B = at.get(k2(x + dx, y + dy)), kind = kindOfEdge(A, B, x + dx, y + dy); if (!kind) continue;
      const key = d === "n" ? `h,${y},${x}` : d === "s" ? `h,${y + 1},${x}` : d === "w" ? `v,${x},${y}` : `v,${x + 1},${y}`;
      const bld = [A, B].filter(Boolean).find(r => !r.solid && r.bld)?.bld ?? [A, B].filter(Boolean).find(r => r.bld)?.bld;
      if (!edges.has(key)) edges.set(key, { kind, bld }); } }
  const list = [...edges].map(([k, v]) => { const [o, l, t] = k.split(","); return { o, l: +l, t: +t, ...v }; }).sort((a, b) => a.o.localeCompare(b.o) || a.l - b.l || (a.kind + (a.bld ?? "")).localeCompare(b.kind + (b.bld ?? "")) || a.t - b.t);
  const runs = [];
  for (const e of list) { const last = runs[runs.length - 1];
    if (last && last.o === e.o && last.l === e.l && last.kind === e.kind && last.bld === e.bld && last.t1 === e.t) last.t1 = e.t + 1; else runs.push({ o: e.o, l: e.l, t0: e.t, t1: e.t + 1, kind: e.kind, bld: e.bld }); }
  return runs.map(r => ({ a: r.o === "h" ? [r.t0, r.l] : [r.l, r.t0], b: r.o === "h" ? [r.t1, r.l] : [r.l, r.t1], kind: r.kind, ...(r.bld != null ? { bld: r.bld } : {}) }));
}

/** The whole place mirrored left to right (an even layout number): every room, wall, opening, piece, light, roof and stair. */
function mirrorPlace(place) {
  const C = place.cols, fx = (x, w = 0) => r3(C - x - w), ff = f => ({ e: "w", w: "e" }[f] ?? f), fp = p => [r3(C - p[0]), p[1]];
  for (const f of place.floors) {
    for (const r of f.rooms) r.x = fx(r.x, r.w);
    for (const w of f.walls) { w.a = fp(w.a); w.b = fp(w.b); }
    for (const o of f.openings) { o.a = fp(o.a); o.b = fp(o.b); }
    for (const p of f.pieces) { p.x = fx(p.x, p.w); for (const k of ["face", "head", "headAt", "_wall"]) if (p[k]) p[k] = ff(p[k]); }
    for (const r of f.rooms) if (r.back) r.back = ff(r.back);
    for (const o of f.openings) if (o.side) o.side = ff(o.side);
    for (const l of f.lights) l.x = fx(l.x);
    for (const r of f.roofs ?? []) { r.x = fx(r.x, r.w); if (r.high) r.high = ff(r.high); }
  }
  for (const s of place.stairs) { s.x = fx(s.x, s.w); s.footFace = ff(s.footFace); s.headFace = ff(s.headFace); }
  for (const b of place.buildings) b.box.x = fx(b.box.x, b.box.w);
  for (const k of ["bar", "yard", "tower"]) place.keep[k].x = fx(place.keep[k].x, place.keep[k].w);
  place.keep.mirrored = true;
}

/* ---------- paths and the yard's dressing ---------- */
/** The squares just outside each outside door of the ground floor (a lean-to's, the tower's, the gate's both sides), and the humble
    tower's stair foot. */
function doorSquaresOut(place) {
  const g = place.floors[0], roomAt = (x, y) => g.rooms.find(r => inR(r, x, y)), out = [];
  for (const o of g.openings.filter(o => o.kind === "door" || o.kind === "gap")) {
    const h = o.a[1] === o.b[1], c = h ? [Math.min(o.a[0], o.b[0]), o.a[1]] : [o.a[0], Math.min(o.a[1], o.b[1])];
    const sides = h ? [[c[0], c[1] - 1], [c[0], c[1]]] : [[c[0] - 1, c[1]], [c[0], c[1]]];
    for (const q of sides) if (!roomAt(...q)) out.push({ o, sq: q });
  }
  for (const p of g.pieces.filter(p => p.stair && p.outdoor)) { const st = place.stairs.find(s => s.id === p.stair), b = st; if (!b) continue;
    const foot = b.footFace === "e" ? [b.x + b.w, b.y] : b.footFace === "w" ? [b.x - 1, b.y] : b.footFace === "s" ? [b.x, b.y + b.h] : [b.x, b.y - 1]; out.push({ o: null, sq: foot, stair: p }); }
  return out;
}
/** Dirt paths: from each door and stair foot in the yard to the gate, and from the gate down to the map's bottom edge; round the
    buildings and the wall, never across a stair. Runs of one square high. */
export function keepPaths(place) {
  const g = place.floors[0], cols = place.cols, rows = place.rows;
  const block = new Set(); for (const r of g.rooms) for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) if (!(r.purpose === "gate")) block.add(k2(x, y));
  for (const p of g.pieces.filter(p => p.stair)) for (let x = Math.floor(p.x); x < p.x + p.w; x++) for (let y = Math.floor(p.y); y < p.y + p.h; y++) block.add(k2(x, y));
  const gate = g.rooms.filter(r => r.purpose === "gate"), path = new Set();
  for (const r of gate) for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) path.add(k2(x, y));
  const bfs = (start, done) => { const prev = new Map([[k2(...start), null]]), q = [start];
    while (q.length) { const [x, y] = q.shift(); if (done(x, y)) { const out = []; for (let c = [x, y]; c; c = prev.get(k2(...c))) out.push(c); return out; }
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || prev.has(k2(nx, ny)) || (block.has(k2(nx, ny)) && !path.has(k2(nx, ny)))) continue; prev.set(k2(nx, ny), [x, y]); q.push([nx, ny]); } }
    return []; };
  /* from the gate's outer square down to the edge */
  const G = gate[0], outerY = Math.max(...gate.map(r => r.y + r.h));
  for (const c of bfs([G.x, outerY], (x, y) => y === rows - 1)) path.add(k2(...c));
  for (const c of bfs([G.x + 1, outerY], (x, y) => y === rows - 1)) path.add(k2(...c));
  const inYard = (x, y) => inR(place.keep.yard, x, y);
  const starts = doorSquaresOut(place).filter(d => !d.o || (d.o.bld && d.o.bld !== "gate")).filter(d => inYard(...d.sq));
  /* the tower's door first, so the lean-tos' paths join it */
  starts.sort((a, b) => ((b.o?.bld === "tower" || b.stair) ? 1 : 0) - ((a.o?.bld === "tower" || a.stair) ? 1 : 0));
  for (const d of starts) for (const c of bfs(d.sq, (x, y) => path.has(k2(x, y)) && !(x === d.sq[0] && y === d.sq[1]))) path.add(k2(...c));
  for (const r of gate) for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) path.delete(k2(x, y));
  const byRow = {}; for (const s of path) { const [x, y] = s.split(",").map(Number); (byRow[y] ??= []).push(x); }
  const runs = [];
  for (const [y, xs] of Object.entries(byRow)) { xs.sort((a, b) => a - b); let s0 = xs[0], px = xs[0];
    for (const x of [...xs.slice(1), Infinity]) { if (x === px + 1) { px = x; continue; } runs.push({ x: s0, y: +y, w: px - s0 + 1, h: 1 }); s0 = x; px = x; } }
  return runs.sort((a, b) => a.y - b.y || a.x - b.x);
}

/** Dresses the keep's yard (ground floor only), each thing by the door it serves (ledger K5): the well, the bench and the woodpile by the
    tower's door, the kale yard on the kitchen's side, the muck heap by the byre, the trough by the stable; planting and the land's trees
    outside the wall. `kept`: lived in (whole), else broken and overgrown. */
export function dressKeep(place, land = null) {
  const g = place.floors[0], brief = place.brief, kept = place.lived ?? true, worn = (k, a) => (kept ? k : a), cols = place.cols, rows = place.rows;
  landFits(place, land);
  const ground = land ? groundOfLand(land, g) : null, season = land ? seasonOfLand(land.season, ground.main) : null;
  const K = place.keep, Y = K.yard, inYard = r => r.x >= Y.x + 0.1 && r.y >= Y.y + 0.1 && r.x + r.w <= Y.x + Y.w - 0.1 && r.y + r.h <= Y.y + Y.h - 0.1;
  const doors = doorSquaresOut(place);
  const taken = [...place.yard.paths, ...place.buildings.map(b => ({ ...b.box })), ...g.rooms.map(r => ({ x: r.x, y: r.y, w: r.w, h: r.h })),
    ...g.pieces.map(p => ({ x: p.x, y: p.y, w: p.w, h: p.h })), ...g.pieces.filter(p => p.stair).map(p => p.h > p.w ? { x: p.x, y: p.y - 1, w: p.w, h: p.h + 2 } : { x: p.x - 1, y: p.y, w: p.w + 2, h: p.h }),   /* (a flight's foot and head kept clear) */
    ...doors.map(d => ({ x: d.sq[0] - 0.5, y: d.sq[1] - 0.5, w: 2, h: 2 }))];
  /* (three squares clear before the stable's doors: nothing but the path there, critic C06) */
  for (const d of doors.filter(d => d.o?.bld === "stable")) { const o = d.o, v = o.a[0] === o.b[0], [sx, sy] = d.sq, dir = v ? Math.sign(sx + 0.5 - o.a[0]) : Math.sign(sy + 0.5 - o.a[1]);
    taken.push(v ? { x: dir > 0 ? o.a[0] : o.a[0] - 3, y: sy - 0.5, w: 3, h: 2 } : { x: sx - 0.5, y: dir > 0 ? o.a[1] : o.a[1] - 3, w: 2, h: 3 }); }
  const pieces = [];
  const fits = (r, yard = true) => r.x >= 0.2 && r.y >= 0.2 && r.x + r.w <= cols - 0.2 && r.y + r.h <= rows - 0.2 && (yard ? inYard(r) : !overlap(r, K.bar, 0.3)) && !taken.some(t => overlap(r, t, -0.01));
  /* (a piece's clear floor, a trough's or a well's side it is used from, kept free both ways) */
  const solidAll = () => [...g.pieces, ...pieces].filter(q => standsUp(q) || q.stair);
  const put = (p, spots, yard = true) => { for (const at of spots) { const q = { ...p, x: r3(at.x), y: r3(at.y) };
    if (fits(q, yard) && !useZones(q).some(z => solidAll().some(o => overlap(z, o, -0.01)))) { pieces.push(q); taken.push(q, ...useZones(q)); return q; } } return null; };
  /* spots near a point, nearest first, on a quarter-square grid */
  const near = (cx, cy, w, h, R = 6) => { const out = []; for (let dx = -R; dx <= R; dx += 0.5) for (let dy = -R; dy <= R; dy += 0.5) out.push({ x: cx + dx - w / 2, y: cy + dy - h / 2, d: Math.hypot(dx, dy) }); return out.sort((a, b) => a.d - b.d || a.x - b.x || a.y - b.y); };
  const towerDoor = doors.find(d => d.o?.bld === "tower" && d.o.front) ?? doors.find(d => d.stair), td = towerDoor ? [towerDoor.sq[0] + 0.5, towerDoor.sq[1] + 0.5] : [K.tower.x + K.tower.w / 2, K.tower.y + K.tower.h + 1];
  const tb = K.tower, alongTower = (w, h) => near(td[0], td[1], w, h, 5).filter(s => Math.abs(s.y - (tb.y + tb.h + 0.1)) < 0.01 || Math.abs(s.x - (tb.x + tb.w + 0.1)) < 0.01 || Math.abs(s.x + w - (tb.x - 0.1)) < 0.01);
  /* by the tower's door: a stone bench against its wall, the woodpile for the kitchen's fire, the well */
  put({ id: "yard-bench", kind: "seat", label: worn(brief.means === "humble" ? "a rough stone bench against the tower's wall by the foot of the stair" : "a stone bench against the tower's wall beside the door", "a cracked stone bench against the tower's wall, grown with lichen"), w: 1.6, h: 0.5, z: 1.5, color: "#8a8478" }, [...alongTower(1.6, 0.5), ...near(td[0], td[1], 1.6, 0.5, 6)]);
  put({ id: "yard-woodpile", kind: "woodpile", label: worn("a stack of split firewood for the kitchen's fire, against the wall", "a rotted heap of old firewood"), w: 2, h: 0.9, z: 3, color: "#7a5a3a" }, [...alongTower(2, 0.9), ...near(td[0], td[1], 2, 0.9, 10)]);
  /* the muck heap by the byre's door, the trough by the stable's (beside the door, never before it) */
  for (const [bid, p] of [["byre", { id: "yard-muck", kind: "muck", label: worn("the muck heap from the byre, steaming in the cold", "an old muck heap, overgrown with nettles"), w: 1.6, h: 1.4, z: 1.5, color: "#5a4632" }],
    ["stable", { id: "yard-trough", kind: "trough", label: worn("a stone water trough for the horses", "a dry, cracked stone trough"), w: 1.6, h: 0.7, z: 2, color: "#8a847a" }]]) {
    const d = doors.find(q => q.o?.bld === bid); if (!d) continue; put(p, near(d.sq[0] + 0.5, d.sq[1] + 0.5, p.w, p.h, 8));
  }
  /* the kale yard on the kitchen's side of the tower, by its door */
  const garden = { id: "yard-garden", kind: "garden", label: worn("the kale yard: dug beds of kale, leeks and onions", "an overgrown kale yard choked with weeds"), w: 3, h: 2, z: 0.4, color: "#5e4630" };
  put(garden, near(td[0], td[1] + 3, 3, 2, 9)) ?? put({ ...garden, w: 2, h: 3 }, near(td[0], td[1] + 3, 2, 3, 12)) ?? put({ ...garden, w: 2, h: 2 }, near(td[0], td[1] + 3, 2, 2, 16));   /* (turned end-on where the yard is narrow) */
  /* the well near the tower's door, well away from the muck heap */
  const muck = pieces.find(q => q.id === "yard-muck"), clean = s => !muck || Math.hypot(s.x + 0.7 - muck.x - muck.w / 2, s.y + 0.7 - muck.y - muck.h / 2) >= 6;
  put({ id: "yard-well", kind: "well", label: worn("the yard's stone well with a wooden windlass and a bucket", "an old stone well, its windlass rotted away"), w: 1.4, h: 1.4, z: 3, color: "#8a847a" }, [...near(td[0] + 2, td[1] + 3, 1.4, 1.4, 10), ...near(td[0], td[1], 1.4, 1.4, 16)].filter(clean));
  /* planting at the map's corners, outside the wall; the land's trees outside the wall */
  [[0.5, 0.5], [cols - 1.5, 0.5], [0.5, rows - 1.5], [cols - 1.5, rows - 1.5]].forEach(([x, y], i) =>
    put({ id: `yard-shrub-${i + 1}`, kind: "shrub", label: worn(land ? shrubOfLand(land, ground.main) : "a gorse bush", land ? `${shrubOfLand(land, ground.main)}, wild and overgrown` : "a wild, overgrown gorse bush"), w: 1, h: 1, z: 3, color: "#4e6b34" }, [{ x, y }, { x: x + (x < 1 ? 1 : -1), y }, { x, y: y + (y < 1 ? 1 : -1) }], false));
  if (land) for (const t of landTrees(land, season, q => fits(q, false) && !pieces.some(p => overlap(q, p, 0.01)))) { pieces.push(t); taken.push(t); }
  /* the abandoned words: none of the kept words left */
  if (!kept) for (const p of pieces) p.label = p.label.replace(/, steaming in the cold/, "");
  g.pieces.push(...pieces);
  if (land) landSpot(place, land, ground, season);
  return place;
}

/** After a ruin's pass (ruin.mjs, over the whole place): a breach or stub broken into one face of solid stone (the tower's or the yard
    wall's) stands again (a hole into solid stone is no way anywhere); the keep's own breach stays. */
export function ruinKeep(place) {
  for (const f of place.floors) {
    const solidAt = (x, y) => f.rooms.some(r => r.solid && inR(r, x, y));
    f.openings = f.openings.filter(o => { if (!o.broken || o.keepBreach) return true;
      const h = o.a[1] === o.b[1], x0 = Math.min(o.a[0], o.b[0]), y0 = Math.min(o.a[1], o.b[1]), L = Math.round(h ? Math.abs(o.b[0] - o.a[0]) : Math.abs(o.b[1] - o.a[1]));
      for (let i = 0; i < L; i++) { const sides = h ? [[x0 + i, y0 - 1], [x0 + i, y0]] : [[x0 - 1, y0 + i], [x0, y0 + i]]; if (sides.some(q => solidAt(...q))) return false; }
      return true; });
    /* the rubble's heaps stay off the wall's solid stone, and out of the way through the yett */
    const yett = f.openings.filter(o => o.kind === "portcullis").flatMap(o => openingSquares(o));
    f.pieces = f.pieces.filter(p => p.kind !== "rubble" || (!f.rooms.some(r => r.solid && overlap(p, r, -0.05)) && !yett.some(q => overlap(p, q, -0.01))));
  }
  return place;
}

/** Whether a piece's kind is one the keep's checks count as standing (re-exported for the tests). */
export const standsUp = p => { const k = kindOf(p); return !k.flat && !k.hung && !p.on; };
