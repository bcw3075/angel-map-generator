/* The place model: one built place as plain data, in grid squares (5 ft each), with the map's top-left corner at (0, 0).
   Pure logic, no Foundry globals: the unit tests run it in plain Node. Everything Foundry gets (walls, doors, windows,
   lights) and everything the picture shows comes from this model; the painting is only ever judged against it (check.mjs), never read for geometry. */
import { SEASON_WORDS } from "./yard.mjs";
import { kindOf, clearShare } from "./catalog.mjs";
import { asLevel, livedWords, settingWords, tierOf } from "./lived.mjs";
import { roofStacks, roofWords, coveringOf, COVER_SHORT, COVER_OLD } from "./roofsheet.mjs";
import { WALLS, WALLS_ABOVE } from "./surroundings.mjs";
import { messWords } from "./mess.mjs";
import { groundPrompt } from "./holy.mjs";
import { campProblems, campPrompt } from "./camp.mjs";
import { postPrompt } from "./roadpost.mjs";

export const SCHEMA = 2;   /* 2 (0.1.1): pieces carry kind, id and face; doors are leaves; lights name their fixture */
export const SQ_FT = 5;
/** Wall thickness in feet, by kind (render.mjs builds them so; stairs.mjs keeps its laid-on close-ups off them, 0.4.2). */
export const WALL_T = { outer: 1.4, inner: 0.9, parapet: 1.2, curtain: 1.4, edge: 0.25, barmkin: 2 };   /* 0.9.0: a curtain wall's two faces (castle.mjs); a wall walk's open inner edge, a lip */   /* 0.8.0: a parapet is stone, a little thinner than the tower wall (review 0.8.0 R2-2) */
/** Wall height in feet, by kind (render.mjs draws them so). */
export const WALL_H = { outer: 9, inner: 8, parapet: 3.5, curtain: 18, edge: 0.4, barmkin: 8 };   /* 0.9.0: a curtain wall two storeys high (its photograph's shadow); the walk's inner edge a lip */   /* 0.8.0: a tower's parapet, chest high, seen over (as a low ruin wall, MG-24) */
/** 0.8.0 (MG-24; Rhea, 2026-12-15, 9:47 AM, "See over the low ones"): a ruin's standing wall drawn lower than this (feet) stops movement
    but is seen over and gives cover; a taller one blocks sight. */
export const LOW_WALL_FT = 5;

function rngOf(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const hashStr = str => [...String(str)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
/** A wall segment's drawn height in feet: full on a whole building; a ruin's standing wall broken off at its own seeded height
    (0.7.0: fallen 0.5 to 0.85 of full, crumbling 0.6 to 0.95). The one number the photograph and the writer share (MG-24). */
const r3w = v => Math.round(v * 1000) / 1000;
export function wallHeight(floor, s) {
  const full = WALL_H[s.kind] ?? 8;
  if (!floor.ruin) return full;
  /* seeded by the wall's ends on the map: a framed view (frame.mjs) is moved by `at`, added back so its picture and the walls agree (review 0.8.0 R-1) */
  const [ax, ay] = floor.at ?? [0, 0], k = p => `${r3w(p[0] + ax)},${r3w(p[1] + ay)}`;
  return full * ((floor.ruin === "fallen" ? 0.5 : 0.6) + rngOf(hashStr(`${k(s.a)}|${k(s.b)}`))() * 0.35);
}

const r2 = v => Math.round(v * 1000) / 1000;
const key = (x, y) => `${r2(x)},${r2(y)}`;

/* ---------- the fixed test building: a village smithy with the smith's home beside it ----------
   20 x 16 squares in all (5:4, an aspect the image model paints), the building 16 x 12 squares with a two-square yard round it.
   0.1.1 (the honest photograph): every piece has a catalogue kind, a face and an id; the front door is two one-square leaves; every
   light has a fixture piece and Pathfinder's sizes; the pieces keep their clear floor and the dead space is filled (design doc,
   "Enhancements from the full review"). Rhea's rule above all: realism, things are there because they make sense for a village smithy. */
export function testSmithy() {
  const X0 = 2, Y0 = 2, X1 = 18, Y1 = 14, MID = 11, SPLIT = 8;
  const rooms = [
    { id: "smithy", purpose: "smithy", label: "the smithy (workshop)", x: X0, y: Y0, w: MID - X0, h: Y1 - Y0, floor: "earth" },
    { id: "living", purpose: "living", label: "the living room and kitchen", x: MID, y: Y0, w: X1 - MID, h: SPLIT - Y0, floor: "planks" },
    { id: "bedroom", purpose: "bedroom", label: "the bedroom", x: MID, y: SPLIT, w: X1 - MID, h: Y1 - SPLIT, floor: "planks" }
  ];
  /* wall runs on grid lines; openings are cut from them below */
  const walls = [
    { a: [X0, Y0], b: [X1, Y0], kind: "outer" }, { a: [X1, Y0], b: [X1, Y1], kind: "outer" },
    { a: [X1, Y1], b: [X0, Y1], kind: "outer" }, { a: [X0, Y1], b: [X0, Y0], kind: "outer" },
    { a: [MID, Y0], b: [MID, Y1], kind: "inner" }, { a: [MID, SPLIT], b: [X1, SPLIT], kind: "inner" }
  ];
  const openings = [
    /* doors are one square each; the smithy's wide front door is a pair of leaves (the 38 community maps: 406 of 407 door walls one square) */
    { kind: "door", a: [5, Y1], b: [6, Y1], front: true, pair: "smithy-front", label: "the smithy's double front door" },
    { kind: "door", a: [6, Y1], b: [7, Y1], front: true, pair: "smithy-front", label: "the smithy's double front door" },
    { kind: "door", a: [14, Y0], b: [15, Y0], front: true, label: "the home's front door" },
    { kind: "door", a: [MID, 5], b: [MID, 6], label: "the door between the smithy and the living room" },
    { kind: "door", a: [14, SPLIT], b: [15, SPLIT], label: "the bedroom door" },
    /* windows: one square each, outside walls only, mirrored where the room allows */
    { kind: "window", a: [4, Y0], b: [5, Y0] }, { kind: "window", a: [8, Y0], b: [9, Y0] },
    { kind: "window", a: [3, Y1], b: [4, Y1] }, { kind: "window", a: [8, Y1], b: [9, Y1] },
    { kind: "window", a: [X0, 3], b: [X0, 4] }, { kind: "window", a: [X0, 11], b: [X0, 12] },
    { kind: "window", a: [12, Y0], b: [13, Y0] }, { kind: "window", a: [16, Y0], b: [17, Y0] },
    { kind: "window", a: [X1, 10], b: [X1, 11] },
    { kind: "window", a: [12, Y1], b: [13, Y1] }, { kind: "window", a: [16, Y1], b: [17, Y1] }
  ];
  /* pieces: x, y, w, h in squares (top-left corner), z = height in feet; `face`: the side used (n e s w, n = up the map);
     `group`: pieces that work together and may stand in each other's clear floor; `on`: the piece it sits on; `part`: named with that piece;
     `surface`: the small things the painter may lay on top (Rhea, 2026-12-06, 11:43 AM: surfaces only, and they must fit the place) */
  const pieces = [
    /* the smithy: the forge on the outside wall with its chimney, the bellows beside it, the anvil on its stump before the forge's mouth,
       the quench trough within reach, the coal bin, the workbench under the windows, the tool rack on the inside wall */
    { id: "forge", kind: "forge", label: "a brick forge with glowing coals", x: 2.15, y: 6, w: 1.7, h: 3, z: 3.5, color: "#7a3b2a", face: "e", group: "smith", glow: "#ff5a10" },
    { id: "forge-chimney", kind: "chimney", label: "the forge's stone chimney", x: 1.2, y: 6.6, w: 0.95, h: 1.8, z: 16, color: "#6b5a50" },
    { id: "bellows", kind: "bellows", label: "a pair of leather bellows", x: 2.2, y: 5.1, w: 1.2, h: 0.8, z: 2.5, color: "#5a3a22", group: "smith" },
    { id: "stump", kind: "stump", label: "an iron anvil on a tree stump", x: 4.65, y: 7.15, w: 0.9, h: 0.9, z: 2, color: "#6a4a2c", group: "smith" },
    { id: "anvil", kind: "anvil", label: "an iron anvil", x: 4.75, y: 7.4, w: 0.7, h: 0.4, z: 2.9, color: "#2e3033", on: "stump", group: "smith" },
    { id: "trough", kind: "trough", label: "a quench trough of water", x: 2.2, y: 9.2, w: 0.8, h: 1.8, z: 2.5, color: "#4a3a28", face: "e", water: true, group: "smith" },
    { id: "broom", kind: "bucket", label: "a bucket and a broom", x: 2.2, y: 2.2, w: 0.6, h: 0.6, z: 2.5, color: "#7a6a50" },
    { id: "coal", kind: "coal", label: "a bin of coal", x: 2.2, y: 3.9, w: 1.1, h: 1.1, z: 2, color: "#1c1c1c", face: "e", group: "smith" },
    { id: "bench", kind: "bench", label: "a long workbench", x: 6, y: 2.2, w: 3.6, h: 0.9, z: 3, color: "#7b5634", face: "s", surface: "hammers, tongs, files, punches and a few horseshoes" },
    { id: "rack", kind: "rack", label: "a tall rack of tongs and hammers", x: 10.45, y: 8.6, w: 0.4, h: 3.2, z: 6.5, color: "#5b4129", face: "w" },
    { id: "barstock", kind: "barstock", label: "a low rack of iron bars", x: 2.2, y: 12.7, w: 1.0, h: 1.1, z: 2, color: "#4b4038" },
    { id: "grindstone", kind: "grindstone", label: "a grindstone on a wooden frame", x: 3.5, y: 12.65, w: 0.9, h: 0.7, z: 2.5, color: "#8b8378", face: "n" },
    { id: "crate", kind: "crate", label: "a crate of nails and horseshoes", x: 10.0, y: 2.2, w: 0.8, h: 0.8, z: 2, color: "#8a6a44" },
    { id: "barrel-1", kind: "barrel", label: "a barrel of scrap iron", plural: "barrels of scrap iron", x: 10.0, y: 12.0, w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" },
    { id: "barrel-2", kind: "barrel", label: "a barrel of scrap iron", plural: "barrels of scrap iron", x: 10.0, y: 12.95, w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" },
    /* the living room and kitchen: the hearth (the cooking fire) on the outside wall, its wood box, a rug before it, the table with four
       chairs, the kitchen shelves, a sideboard for the crockery, a water barrel */
    { id: "hearth", kind: "hearth", label: "a stone fireplace with a cooking fire", x: 17.1, y: 4, w: 0.75, h: 2, z: 4, color: "#7d776e", face: "w", glow: "#ff8a20" },
    { id: "house-chimney", kind: "chimney", label: "the house's stone chimney", x: 18.05, y: 4.3, w: 0.9, h: 1.4, z: 18, color: "#6b5a50" },
    { id: "woodbox", kind: "woodbox", label: "a box of firewood", x: 17.15, y: 3.1, w: 0.7, h: 0.75, z: 2, color: "#6e5034", face: "w" },
    { id: "rug", kind: "rug", label: "a rug before the fire", x: 15.3, y: 3.8, w: 1.7, h: 2.4, z: 0.05, color: "#8a3b30" },
    { id: "table", kind: "table", label: "a wooden table with four chairs", x: 12.8, y: 4.3, w: 1.9, h: 1.3, z: 2.5, color: "#8a5e38", surface: "a loaf, bowls and mugs" },
    { id: "chair-1", kind: "chair", label: "a chair", x: 13.0, y: 3.65, w: 0.55, h: 0.55, z: 3, color: "#6e4a2c", part: "table" },
    { id: "chair-2", kind: "chair", label: "a chair", x: 14.0, y: 3.65, w: 0.55, h: 0.55, z: 3, color: "#6e4a2c", part: "table" },
    { id: "chair-3", kind: "chair", label: "a chair", x: 13.0, y: 5.7, w: 0.55, h: 0.55, z: 3, color: "#6e4a2c", part: "table" },
    { id: "chair-4", kind: "chair", label: "a chair", x: 14.0, y: 5.7, w: 0.55, h: 0.55, z: 3, color: "#6e4a2c", part: "table" },
    { id: "candle-table", kind: "candle", label: "a candle", x: 13.65, y: 4.85, w: 0.2, h: 0.2, z: 3.1, color: "#efe6cf", on: "table" },
    { id: "shelves", kind: "shelves", label: "tall kitchen shelves", x: 11.15, y: 2.3, w: 0.5, h: 2.2, z: 6, color: "#6a4a2e", face: "e", surface: "pots, jars and a pan" },
    { id: "sideboard", kind: "sideboard", label: "a low sideboard", x: 15.3, y: 7.15, w: 1.8, h: 0.7, z: 3, color: "#74502f", face: "n", surface: "plates, a jug and a crock" },
    { id: "water-barrel", kind: "barrel", label: "a water barrel", x: 11.2, y: 7.0, w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" },
    /* the bedroom: the bed with its head to the outside wall, a small table at its head with a candle, a chest at its foot, the wardrobe
       in a corner, a washstand, pegs with cloaks on the wall */
    { id: "bed", kind: "bed", label: "a bed", x: 15.9, y: 11.6, w: 2, h: 1.3, z: 2, color: "#c9b892", face: "n", head: "e" },
    { id: "nightstand", kind: "nightstand", label: "a small bedside table", x: 17.25, y: 12.95, w: 0.6, h: 0.6, z: 2.3, color: "#6e4a2c" },
    { id: "candle-bed", kind: "candle", label: "a candle", x: 17.45, y: 13.15, w: 0.2, h: 0.2, z: 2.9, color: "#efe6cf", on: "nightstand" },
    { id: "chest", kind: "chest", label: "a wooden chest at the foot of the bed", x: 15.0, y: 11.75, w: 0.65, h: 1.0, z: 2, color: "#5e3e22", face: "w" },
    { id: "wardrobe", kind: "wardrobe", label: "a wardrobe", x: 11.15, y: 12.2, w: 0.6, h: 1.5, z: 6.5, color: "#5a3c22", face: "e" },
    { id: "washstand", kind: "washstand", label: "a washstand", x: 16.6, y: 8.15, w: 0.9, h: 0.6, z: 3, color: "#7a5a3a", face: "s", surface: "a basin and a jug" },
    { id: "pegs", kind: "pegs", label: "wall pegs with cloaks", x: 11.15, y: 8.4, w: 0.2, h: 1.4, z: 5, color: "#4f5a3a" },
    /* outside */
    { id: "woodpile", kind: "woodpile", label: "a stack of firewood", x: 18.3, y: 6.3, w: 1.0, h: 2.4, z: 3, color: "#7a5a3a" }
  ];
  /* lights by Pathfinder's rules (Rhea, 2026-12-06, 11:44 AM): a candle dim 10 ft; the forge and the hearth as torches (bright 20, dim 40),
     redder. Every light has its fixture piece. A humble home: the fires and a candle in each used room. */
  const lights = [
    { kind: "forge", fixture: "forge", x: 3.6, y: 7.5, bright: 20, dim: 40, color: "#ff6a10" },
    { kind: "hearth", fixture: "hearth", x: 17.0, y: 5, bright: 20, dim: 40, color: "#ff8a20" },
    { kind: "candle", fixture: "candle-table", x: 13.75, y: 4.95, bright: 0, dim: 10, color: "#ffb95d" },
    { kind: "candle", fixture: "candle-bed", x: 17.55, y: 13.25, bright: 0, dim: 10, color: "#ffb95d" }
  ];
  const yard = { ground: "grass", paths: [{ x: 5, y: Y1, w: 2, h: 16 - Y1 }, { x: 14, y: 0, w: 1, h: Y0 }] };
  return { schema: SCHEMA, id: "test-smithy", name: "Smithy and home (test building)", kind: "village smithy with the smith's home",
    condition: "kept and lived in", cols: 20, rows: 16, yard, floors: [{ id: "ground", name: "Ground floor", elev: 0, height: 10, rooms, walls, openings, pieces, lights }] };
}

/* ---------- derived geometry ---------- */
const onSeg = (p, a, b) => {
  const cross = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  if (Math.abs(cross) > 1e-6) return false;
  const t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2);
  return t > -1e-6 && t < 1 + 1e-6;
};
const tOf = (p, a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return Math.hypot(p[0] - a[0], p[1] - a[1]) / L; };

/** Openings a token walks through: a door, an empty doorway or breach (`gap`, 0.7.0: a ruin's doorways, a crypt's archways) and a wall
    fallen to a low stub (`stub`, 0.7.0: a ruin's; difficult terrain with cover, fight.mjs). A window stops movement. */
export const PASSABLE = new Set(["door", "gap", "stub", "portcullis"]);   /* castles part 2 (slice C): a portcullis is a door of bars, two squares wide */
/** Openings that are a way in or through, whose squares stay clear: a door or an empty doorway (not a stub, which runs along a wall). */
export const WAY = new Set(["door", "gap", "portcullis"]);
/** The wall an opening sits on, or -1. */
export function wallOf(floor, o) { return floor.walls.findIndex(w => onSeg(o.a, w.a, w.b) && onSeg(o.b, w.a, w.b)); }

/** Every wall run cut into pieces: { a, b, type: "wall" | "door" | "window" | "gap" | "stub" (0.7.0), kind, wall (its run's index), opening? }, in squares. */
export function segments(floor) {
  const out = [];
  floor.walls.forEach((w, wi) => {
    const cuts = floor.openings.filter(o => wallOf(floor, o) === wi)
      .map(o => { const ta = tOf(o.a, w.a, w.b), tb = tOf(o.b, w.a, w.b); return { t0: Math.min(ta, tb), t1: Math.max(ta, tb), o }; })
      .sort((p, q) => p.t0 - q.t0);
    const at = t => [r2(w.a[0] + (w.b[0] - w.a[0]) * t), r2(w.a[1] + (w.b[1] - w.a[1]) * t)];
    let t = 0;
    for (const c of cuts) {
      if (c.t0 > t + 1e-6) out.push({ a: at(t), b: at(c.t0), type: "wall", kind: w.kind, wall: wi });
      out.push({ a: at(c.t0), b: at(c.t1), type: c.o.kind, kind: w.kind, wall: wi, opening: c.o });
      t = c.t1;
    }
    if (t < 1 - 1e-6) out.push({ a: at(t), b: at(1), type: "wall", kind: w.kind, wall: wi });
  });
  return out;
}

/** Problems with a floor, in plain words (empty when it is sound). Checked before anything is written. */
/* `quality`: with the dead space too, bare corners and walls a filler should have taken: a matter of looks the tests and the bench read.
   The writer leaves it out (0.11.1, the bug check's finding 1: nearly half the three-storey mills were refused for four bare squares of wall) */
export function problems(place, floor = place.floors[0], { quality = true } = {}) {
  if (place.open) return campProblems(place);
  const bad = [];
  for (const o of floor.openings) if (wallOf(floor, o) < 0) bad.push(`An opening at ${o.a}-${o.b} isn't on any wall.`);
  for (const o of floor.openings) if (o.kind === "window" && floor.walls[wallOf(floor, o)]?.kind !== "outer") bad.push(`A window at ${o.a}-${o.b} is on an inside wall.`);
  /* every room reachable from a front door: walk the squares, crossing only doors */
  const blocked = new Set();   /* edges between squares that a wall or window closes */
  for (const s of segments(floor)) {
    if (PASSABLE.has(s.type)) continue;
    const [x0, y0] = s.a, [x1, y1] = s.b;
    if (y0 === y1) for (let x = Math.min(x0, x1); x < Math.max(x0, x1) - 1e-6; x++) blocked.add(`h${Math.floor(x)},${y0}`);
    else for (let y = Math.min(y0, y1); y < Math.max(y0, y1) - 1e-6; y++) blocked.add(`v${x0},${Math.floor(y)}`);
  }
  /* 0.4.0: the ground floor is entered from outside by a front door; a cellar or an upper floor by its stairs. 0.7.0: a ruin's front
     doorway may stand empty (a gap); a crypt with nothing above it (`entry: "stairs"`) is entered by its steps from the surface */
  const ground = (floor.elev ?? 0) === 0 && floor.entry !== "stairs", fronts = floor.openings.filter(o => WAY.has(o.kind) && o.front);
  if (ground && !fronts.length && floor.rooms.length) bad.push("The floor has no front door.");
  const roomAt = (x, y) => floor.rooms.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  const seen = new Set(), queue = [];
  /* start outside: every square of the map not in a room is outside, and outside is one open space */
  if (ground) { for (let x = 0; x < place.cols; x++) for (let y = 0; y < place.rows; y++) if (!roomAt(x, y)) { seen.add(key(x, y)); queue.push([x, y]); } }
  /* (a keep's ground store is reached only down its spiral, a pit prison only through its hatch: a ground piece marked `entry` is a way in too) */
  for (const p of floor.pieces.filter(q => ground ? q.entry : q.stair || q.entry)) for (let x = Math.floor(p.x); x < p.x + p.w - 0.02; x++) for (let y = Math.floor(p.y); y < p.y + p.h - 0.02; y++) { seen.add(key(x, y)); queue.push([x, y]); }
  if (!ground && !queue.length) bad.push(`${floor.name ?? "This floor"} has no stairs to it.`);
  while (queue.length) {
    const [x, y] = queue.pop();
    for (const [dx, dy, edge] of [[1, 0, `v${x + 1},${y}`], [-1, 0, `v${x},${y}`], [0, 1, `h${x},${y + 1}`], [0, -1, `h${x},${y}`]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= place.cols || ny >= place.rows) continue;
      if (blocked.has(edge) || seen.has(key(nx, ny))) continue;
      seen.add(key(nx, ny)); queue.push([nx, ny]);
    }
  }
  for (const r of floor.rooms) if (!r.solid && !seen.has(key(r.x, r.y))) bad.push(`${r.label} can't be reached from ${ground ? "outside" : "the stairs"}.`);
  /* a flight's two pieces stand on the same squares, its foot and head clear and inside a room (0.4.0) */
  for (const st of place.stairs ?? []) if (st.lower === floor.id || st.upper === floor.id) {
    const mine = floor.pieces.find(p => p.stair === st.id || p.serves?.includes(st.id));   /* (a spiral's one piece a floor serves the storey below and the one above) */
    if (!mine) { bad.push(`The ${st.id} stairs are missing on ${floor.name}.`); continue; }
    if (Math.abs(mine.x - st.x) > 0.1 || Math.abs(mine.y - st.y) > 0.1 || Math.abs(mine.w - st.w) > 0.2 || Math.abs(mine.h - st.h) > 0.2) bad.push(`The ${st.id} stairs don't line up on ${floor.name}.`);
    for (const z of useZones(mine)) if (!roomAt(z.x + z.w / 2, z.y + z.h / 2) && !(mine.outdoor && ground)) bad.push(`The ${st.id} stairs open onto no room on ${floor.name}.`);
  }
  for (const o of floor.openings) if (o.kind === "door" && Math.abs(Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]) - 1) > 1e-6) bad.push(`A door at ${o.a}-${o.b} isn't one square wide (a wide door is two leaves).`);
  for (const l of floor.lights ?? []) if (!floor.pieces.some(p => p.id && p.id === l.fixture)) bad.push(`A ${l.kind} light at ${l.x},${l.y} has no fixture piece.`);
  return [...bad, ...placementProblems(place, floor, { quality })];
}

/* ---------- placement: clear floor, doors, windows, room to fight, dead space ---------- */
const EPS = 0.02;
const overlap = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const hits = (a, b) => overlap(a, b) > EPS * EPS && Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > EPS && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > EPS;
/** The room a point is in, or undefined. */
export const roomAt = (floor, x, y) => floor.rooms.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
/** Pieces that stand on the floor and take up room (not rugs, things hung on a wall, or things sitting on another piece). */
export const standing = floor => floor.pieces.filter(p => { const k = kindOf(p); return (!k.flat || p.kind === "ladder") && !k.hung && !p.on; });   /* (0.11.0: a ladder is walked over but must be in the painting: it is the only way in) */

/** The clear floor a piece's use needs, as rectangles in squares (the catalogue's `use` and `clear`, on the piece's `face`). */
export function useZones(p) {
  const k = kindOf(p), c = k.clear ?? 0; if (!k.use || !c) return [];
  if (k.use === "all") return [{ x: p.x - c, y: p.y - c, w: p.w + 2 * c, h: c }, { x: p.x - c, y: p.y + p.h, w: p.w + 2 * c, h: c },
    { x: p.x - c, y: p.y, w: c, h: p.h }, { x: p.x + p.w, y: p.y, w: c, h: p.h }];
  const f = p.face ?? "s";
  return [f === "n" ? { x: p.x, y: p.y - c, w: p.w, h: c } : f === "s" ? { x: p.x, y: p.y + p.h, w: p.w, h: c }
    : f === "w" ? { x: p.x - c, y: p.y, w: c, h: p.h } : { x: p.x + p.w, y: p.y, w: c, h: p.h }];
}
/** The squares on both sides of a one-square opening. */
export function openingSquares(o) {
  const [x0, y0] = o.a, [x1, y1] = o.b;
  if (y0 === y1) { const x = Math.min(x0, x1); return [{ x, y: y0 - 1, w: 1, h: 1 }, { x, y: y0, w: 1, h: 1 }]; }
  const y = Math.min(y0, y1); return [{ x: x0 - 1, y, w: 1, h: 1 }, { x: x0, y, w: 1, h: 1 }];
}
const sameGroup = (a, b) => (a.group && a.group === b.group) || a.part === b.id || b.part === a.id || (a.part && a.part === b.part);

/** What is wrong with where the pieces stand, in plain words (design doc, "Furnishing: placement that makes sense"). */
export function placementProblems(place, floor = place.floors[0], { quality = true } = {}) {
  const bad = [], stand = standing(floor), name = p => `${p.label} (${p.id ?? p.kind})`;
  /* (0.16.0: a splay's open side stands for its window: a low piece may stand before it, never a tall one) */
  const doors = floor.openings.filter(o => WAY.has(o.kind) && !o.splay), windows = floor.openings.filter(o => o.kind === "window" || o.splay);
  for (const p of floor.pieces) {
    const k = kindOf(p);
    if (p.on && !floor.pieces.some(q => q.id === p.on)) bad.push(`${name(p)} sits on a piece that isn't there.`);
    if (p.on || k.hung || p.walk) continue;   /* (0.20.0: a covered walk's posts stand on its open edge, where four squares meet) */
    /* inside one room, or outside every room */
    const inside = floor.rooms.filter(r => hits(p, r));
    /* an outside piece may touch the wall's thickness (a chimney), no more (0.16.0: a strong part's flue runs in its solid ring, its stack
       stands on that wall's top) */
    if (k.outside) { if (!p.niche && !((p.grown || p.cause) && place.ruin)) for (const r of inside) if (!(p.kind === "gateleaf" && r.purpose === "gate") && !(p.kind === "chimney" && (r.ring || p.onWall)) && Math.min(Math.min(p.x + p.w, r.x + r.w) - Math.max(p.x, r.x), Math.min(p.y + p.h, r.y + r.h) - Math.max(p.y, r.y)) > 0.25) bad.push(`${name(p)} reaches into ${r.label}.`); }
    else if (inside.length > 1 || (inside.length === 1 && (p.x < inside[0].x - EPS || p.y < inside[0].y - EPS || p.x + p.w > inside[0].x + inside[0].w + EPS || p.y + p.h > inside[0].y + inside[0].h + EPS)))
      bad.push(`${name(p)} crosses a wall.`);
  }
  /* nothing standing in another piece's clear floor, in a door's squares, or (when tall) against a window (a keep's spiral, `walled`, stands
     behind its own two walls, stepped onto through its own door, `spiral`; a great tower's well fills its own `niche`, and the way in at a stair's `foot` opens on its first step) */
  /* (an outside piece, as a chimney stack, stands only where it reaches past the wall's thickness into a room: 0.8.1) */
  const onFloor = q => { if (!kindOf(q).outside) return [q];
    const inR = floor.rooms.filter(r => hits(q, r)); if (!inR.length) return [q];   /* out in the yard: the whole stack */
    return inR.map(r => ({ x: Math.max(q.x, r.x + 0.25), y: Math.max(q.y, r.y + 0.25), x1: Math.min(q.x + q.w, r.x + r.w - 0.25), y1: Math.min(q.y + q.h, r.y + r.h - 0.25) })).filter(b => b.x1 - b.x > EPS && b.y1 - b.y > EPS).map(b => ({ x: b.x, y: b.y, w: b.x1 - b.x, h: b.y1 - b.y })); };
  /* (an indoor piece's clear floor ends at its room's walls) */
  const roomOf = p => floor.rooms.find(r => p.x >= r.x - EPS && p.y >= r.y - EPS && p.x + p.w <= r.x + r.w + EPS && p.y + p.h <= r.y + r.h + EPS);
  const clipTo = (z, r) => { if (!r) return z; const x0 = Math.max(z.x, r.x), y0 = Math.max(z.y, r.y), x1 = Math.min(z.x + z.w, r.x + r.w), y1 = Math.min(z.y + z.h, r.y + r.h); return x1 - x0 > EPS && y1 - y0 > EPS ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null; };
  for (const p of stand) { const pr = kindOf(p).outside ? null : roomOf(p);
    for (const z0 of useZones(p)) { const z = clipTo(z0, pr); if (!z) continue;
      for (const q of stand) if (q !== p && !q.walled && !q.post && !sameGroup(p, q) && onFloor(q).some(qf => hits(qf, z))) bad.push(`${name(q)} stands in the clear floor ${name(p)} needs.`); } }
  for (const o of doors) for (const sq of openingSquares(o)) for (const q of stand) if (hits(q, sq) && !q.walk && !q.edge && !(q.walled && o.spiral) && !q.niche && !(o.foot && q.stair)) bad.push(`${name(q)} stands in front of ${o.label ?? "a door"}.`);
  for (const o of windows) for (const sq of openingSquares(o)) for (const q of stand) if (kindOf(q).tall && hits(q, sq)) bad.push(`${name(q)} is tall and stands against a window at ${o.a}.`);
  /* room to fight: at least two fifths of a room's squares fully clear (a third in store rooms); a post on a crossing of the grid (strong.mjs) takes no square */
  for (const r of floor.rooms) {
    if (r.solid) continue;   /* (solid stone: nobody fights in it) */
    let clear = 0;
    for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) if (!stand.some(q => !kindOf(q).walk && !q.niche && !q.post && hits(q, { x, y, w: 1, h: 1 }))) clear++;
    const need = clearShare(r) * r.w * r.h;
    if (clear < need) bad.push(`${r.label} has only ${clear} clear squares of ${r.w * r.h}.`);
  }
  return quality ? [...bad, ...deadSpace(floor)] : bad;
}

/** Dead space the generator should have filled: an inside corner with nothing within a square and a half of it, and a stretch of more
    than 3 squares of wall with no door, window or piece within a square of it (Rhea, 2026-12-06, 10:09 AM: fill it with sensible pieces). */
export function deadSpace(floor) {
  /* 0.7.0: a ruin (its furniture mostly gone) and a crypt (bare stone chambers) are sparse by nature: no dead space to fill */
  if (floor.sparse) return [];
  /* (a keep's yett, an iron grille standing open inside its door, is a doorway too: the corner beside it is the way in) */
  const bad = [], any = floor.pieces.filter(p => !kindOf(p).flat && !p.on), doors = floor.openings.filter(o => o.kind === "door" || o.kind === "portcullis" || o.way);
  for (const r of floor.rooms) {
    if (r.purpose === "cell") continue;   /* (a lock-up's walls are bare: a pallet, a bucket and a ring are all a prisoner gets) */
    if (r.purpose === "corridor") continue;   /* a hallway is for walking (0.3.0): its bare walls are not dead space */
    /* (0.20.0: nor a covered walk, a cart way or the two squares of a screens passage) */
    if (r.purpose === "undergallery" || r.purpose === "cartway" || (r.purpose === "entrance" && Math.min(r.w, r.h) <= 2)) continue;
    if (r.purpose === "rooftop") continue;   /* an open fighting roof: the parapet is where the defenders stand (0.8.0) */
    if (r.zone === "wall" || r.purpose === "gate") continue;   /* 0.9.0: a castle's wall (its stone, its walk, the stair's landing) and gate passage are kept clear to move and fight on */
    /* a room already as full as its fighting floor allows (a stable of stalls): what is bare is the floor kept to fight on (0.8.0) */
    let clear = 0;
    for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) if (!any.some(q => !kindOf(q).walk && !q.post && hits(q, { x, y, w: 1, h: 1 }))) clear++;
    if (clear < clearShare(r) * r.w * r.h + 4) continue;   /* a filler can straddle four squares */
    const corners = [["top-left", r.x, r.y, 1, 1], ["top-right", r.x + r.w, r.y, -1, 1], ["bottom-left", r.x, r.y + r.h, 1, -1], ["bottom-right", r.x + r.w, r.y + r.h, -1, -1]];
    for (const [word, cx, cy, dx, dy] of corners) {
      const zone = { x: dx > 0 ? cx : cx - 1.5, y: dy > 0 ? cy : cy - 1.5, w: 1.5, h: 1.5 };
      const doorNear = doors.some(o => [o.a, o.b].some(([x, y]) => x >= zone.x - EPS && x <= zone.x + zone.w + EPS && y >= zone.y - EPS && y <= zone.y + zone.h + EPS));
      /* as on the walls: a corner in another piece's clear floor (the lane round a table) is in use (0.8.0) */
      if (!doorNear && !any.some(q => hits(q, zone) || useZones(q).some(z => hits(z, zone)))) bad.push(`The ${word} corner of ${r.label} is bare.`);
    }
    /* the four sides, a square at a time */
    /* (0.19.0: the strip behind a shop's counter is where the shopkeeper stands: in use) */
    const keeps = any.filter(q => q.kind === "counter" && q.face).map(q => q.face === "n" ? { x: q.x, y: q.y + q.h, w: q.w, h: 2 } : q.face === "s" ? { x: q.x, y: q.y - 2, w: q.w, h: 2 } : q.face === "w" ? { x: q.x + q.w, y: q.y, w: 2, h: q.h } : { x: q.x - 2, y: q.y, w: 2, h: q.h });
    const sides = [["top", k => ({ x: r.x + k, y: r.y, w: 1, h: 1 }), r.w, (o, k) => o.a[1] === r.y && o.b[1] === r.y && Math.min(o.a[0], o.b[0]) <= r.x + k && Math.max(o.a[0], o.b[0]) >= r.x + k + 1],
      ["bottom", k => ({ x: r.x + k, y: r.y + r.h - 1, w: 1, h: 1 }), r.w, (o, k) => o.a[1] === r.y + r.h && o.b[1] === r.y + r.h && Math.min(o.a[0], o.b[0]) <= r.x + k && Math.max(o.a[0], o.b[0]) >= r.x + k + 1],
      ["left", k => ({ x: r.x, y: r.y + k, w: 1, h: 1 }), r.h, (o, k) => o.a[0] === r.x && o.b[0] === r.x && Math.min(o.a[1], o.b[1]) <= r.y + k && Math.max(o.a[1], o.b[1]) >= r.y + k + 1],
      ["right", k => ({ x: r.x + r.w - 1, y: r.y + k, w: 1, h: 1 }), r.h, (o, k) => o.a[0] === r.x + r.w && o.b[0] === r.x + r.w && Math.min(o.a[1], o.b[1]) <= r.y + k && Math.max(o.a[1], o.b[1]) >= r.y + k + 1]];
    for (const [word, sq, n, onIt] of sides) {
      let run = 0, worst = 0;
      for (let k = 0; k < n; k++) {
        /* a wall square in another piece's clear floor (the lane round a table) is in use: no filler could take it (0.3.0) */
        const used = floor.openings.some(o => onIt(o, k)) || any.some(q => hits(q, sq(k))) || any.some(q => useZones(q).some(z => hits(z, sq(k)))) || keeps.some(z => hits(z, sq(k)));
        run = used ? 0 : run + 1; worst = Math.max(worst, run);
      }
      if (worst > 3) bad.push(`${worst} squares of the ${word} wall of ${r.label} are bare.`);
    }
  }
  return bad;
}

/* ---------- what Foundry gets ---------- */
/** Foundry wall data for a floor, in scene pixels. `px` = pixels per square, (ox, oy) = the scene's top-left inside its padding.
    `S` = Foundry's constants (CONST), passed in so this stays pure; `scope` = the module's id (the flags' scope), `gen` = the floor's id. */
/** The leaf Foundry draws in every doorway: one of Foundry's own door pictures (core files, so nothing is shipped), drawn on the wall line. */
/** Two points the same, to rounding (segments' points are rounded to hundredths). */
export const same = (p, q) => Math.abs(p[0] - q[0]) < 0.01 && Math.abs(p[1] - q[1]) < 0.01;

export const DOOR_TEXTURE = "canvas/doors/small/Door_Wood_Walnut_H_1x1.webp";

export function foundryWalls(floor, { px, ox, oy, S, scope, gen, visioner = "pf2e-visioner" }) {
  const P = p => [Math.round(ox + p[0] * px), Math.round(oy + p[1] * px)];
  const E = S.EDGE_SENSE_TYPES, M = S.WALL_MOVEMENT_TYPES, D = S.WALL_DOOR_TYPES, DS = S.WALL_DOOR_STATES;
  const doors = floor.openings.filter(o => o.kind === "door");
  /* 0.7.0: an empty doorway or breach (`gap`) is no wall at all; a wall fallen to a low stub (`stub`) stops nothing and gives standard
     cover through Visioner's `coverOverride` (as a low piece's ring, fight.mjs; Pathfinder has no rule for crossing a low wall, so it is
     difficult terrain instead, design doc "Any kind of place") */
  return segments(floor).filter(s => s.type !== "gap").map(s => {
    let c = [...P(s.a), ...P(s.b)];
    const f = { flags: { [scope]: { gen, part: s.type } } };
    /* castles part 2 (slice C): a portcullis is a door Foundry draws no leaf for (the painting shows its bars or its slot): it stops
       movement when down and is seen, lit and heard through (as a cell's barred door); raised it is an open door, barred it is locked */
    if (s.type === "portcullis") { const o = s.opening; return { c, move: M.NORMAL, sight: E.NONE, light: E.NONE, sound: E.NONE, door: D.DOOR, ds: o?.locked ? DS.LOCKED : o?.open ? DS.OPEN : DS.CLOSED, ...f }; }
    if (s.type === "stub") return { c, move: M.NONE, sight: E.NONE, light: E.NONE, sound: E.NONE, flags: { [scope]: { gen, part: "stub" }, [visioner]: { coverOverride: "standard" } } };
    if (s.type === "door") {
      /* 0.3.1: Foundry draws the door, not the painting (Rhea's card, 2026-12-08: Google painted the smithy's pair outside the wall and the
         house's doors as gaps, even with a clear leaf and a direct instruction). A swing door pivots on its wall's first point, so a leaf of a
         pair starts at its outer jamb (the end it doesn't share with its partner): the two leaves meet in the middle and swing apart. */
      const o = s.opening, mate = o?.pair ? doors.find(d => d !== o && d.pair === o.pair) : null;
      const [a, b] = mate && [mate.a, mate.b].some(q => same(q, s.a)) ? [s.b, s.a] : [s.a, s.b];
      c = [...P(a), ...P(b)];
      /* Which way it opens: direction 1 swings the leaf's free end toward (-dy, dx) of the wall's run from a to b (seen live, 14.371).
         An outside door opens into the building, as real ones do; an inside door keeps 1. So a pair, its leaves run opposite ways, opens
         the same side. */
      const dx = b[0] - a[0], dy = b[1] - a[1], mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      /* 0.10.0 (independent review R3): a gate in a bare yard wall has no room on either side: `inward` names the side it opens to */
      const IN = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[o?.inward];
      /* (0.20.0, code review: with a room on both sides each leaf found one on its own side, and the two of an inside pair swung apart): both to the south or the east */
      const both = mate && !IN && roomAt(floor, mid[0] - dy * 0.5, mid[1] + dx * 0.5) && roomAt(floor, mid[0] + dy * 0.5, mid[1] - dx * 0.5);
      const direction = (both ? dx - dy > 0 : IN ? -dy * IN[0] + dx * IN[1] > 0 : roomAt(floor, mid[0] - dy * 0.5, mid[1] + dx * 0.5)) ? 1 : -1;
      /* castles part 2 (slice A): a cell's barred door is seen through (sight and light cross it); a locked door is written locked */
      const seen = o?.bars ? { sight: E.NONE, light: E.NONE, sound: E.NONE } : { sight: E.NORMAL, light: E.NORMAL, sound: E.NORMAL };
      return { c, move: M.NORMAL, ...seen, door: D.DOOR, ds: o?.locked ? DS.LOCKED : o?.open ? DS.OPEN : DS.CLOSED,   /* (castles part 2, slice C: a gate left open) */
        animation: { type: "swing", texture: DOOR_TEXTURE, direction }, ...f };
    }
    /* a window blocks movement and sound but not sight. It stops light too (0.5.0): a hearth's 40 ft of dim light shone out of the windows
       as long pale beams across the yard at night (0.4.2's night sample); Foundry's global light, the daylight, ignores walls anyway */
    if (s.type === "window") return { c, move: M.NORMAL, sight: E.NONE, light: E.NORMAL, sound: E.LIMITED, ...f };
    /* 0.9.0 (castle.mjs): a wall walk's or a landing's open edge over the drop: a drag stops there, sight and light cross it, no cover (a
       jump or a Shove off the wall is the GM's move) */
    if (s.kind === "edge") return { c, move: M.NORMAL, sight: E.NONE, light: E.NONE, sound: E.NONE, flags: { [scope]: { gen, part: "edge" } } };
    /* 0.8.0 (MG-24): a ruin's standing wall broken off below LOW_WALL_FT stops movement, is seen over and gives standard cover (Visioner's
       coverOverride with provideCover: a wall that blocks only movement gives no cover without it) */
    if (s.type === "wall" && wallHeight(floor, s) < LOW_WALL_FT) return { c, move: M.NORMAL, sight: E.NONE, light: E.NONE, sound: E.NONE,
      flags: { [scope]: { gen, part: "low" }, [visioner]: { coverOverride: "standard", provideCover: true } } };
    return { c, move: M.NORMAL, sight: E.NORMAL, light: E.NORMAL, sound: E.NORMAL, ...f };
  });
}

/** How strong each light's colour is (Foundry's `alpha`). 0.14.0: Foundry adds the colours of lights that overlap, so two braziers a few squares
    apart in one room bleached a pale crypt floor and the tokens on it: lights whose bright parts overlap in a room share the strength of one,
    by how far they overlap. */
export function lightStrength(floor) {
  const L = floor.lights ?? [], at = L.map(l => roomAt(floor, l.x, l.y));
  return L.map((l, i) => { const near = L.reduce((m, o, j) => { if (j === i || !at[i] || at[j] !== at[i]) return m; const reach = ((l.bright ?? 0) + (o.bright ?? 0)) / 5; return reach > 0 ? m + Math.max(0, 1 - Math.hypot(o.x - l.x, o.y - l.y) / reach) : m; }, 0);
    return Math.round(((l.kind === "lamp" ? 0.3 : 0.45) / (1 + near)) * 100) / 100; });
}

/** Foundry light data for a floor (lit: the place is lived in). */
export function foundryLights(floor, { px, ox, oy, scope, gen }) {
  const anim = { forge: { type: "torch", speed: 3, intensity: 4 }, hearth: { type: "torch", speed: 2, intensity: 3 }, candle: { type: "torch", speed: 2, intensity: 2 } };
  /* `light`: the light's index in the floor's list, so the clock (lighting.mjs) knows which of the model's lights it is (0.5.0) */
  const strength = lightStrength(floor);
  return (floor.lights ?? []).map((l, i) => ({ x: Math.round(ox + l.x * px), y: Math.round(oy + l.y * px),
    config: { bright: l.bright, dim: l.dim, color: l.color, alpha: strength[i], ...(anim[l.kind] ? { animation: anim[l.kind] } : {}) },
    flags: { [scope]: { gen, part: l.kind, light: i } } }));
}

/* ---------- the paint prompt ---------- */
/* 0.14.0: what is in a window, in the painter's words (surroundings.mjs `glazing`) */
const PANES = { shutters: "a plain wooden frame with a post up its middle and no glass, its two plain board shutters folded back flat against the outside of the wall, one on each side of the opening", small: "a wooden frame with many small panes of glass held in dark lead", glass: "a wooden frame with glass" };
/* (a keep's longest lists hardly fit the bridge's length) */
const PANES_SHORT = { shutters: "board shutters folded back outside", small: "small leaded panes", glass: "framed glass" };
/* and after years with nobody there */
const PANES_OLD = { shutters: "the boards grey, some hanging crooked and a few gone", small: "dirty, a few panes broken", glass: "dirty, the glass cracked or gone in places" };
const GLAZED = { shutters: "board shutters", small: "small panes", glass: "clear glass" };
/* what the walls are of: a site's as one (every building of it is built alike), or each stone and timber part named; before 0.14.0, the old words */
const wallsSaid = (place, up = false) => { const of = [...new Set((place.materials ? [place] : place.buildings ?? []).map(b => b.materials?.walls).filter(w => WALLS[w]))]; return of.length ? [...new Set(of.map(w => (up && WALLS_ABOVE[w]) || WALLS[w]))].join(", and in part ") : "fieldstone with timber"; };
/** Whether a place's roofs show years with nobody there (a castle's and a keep's say it in their own words). */
export const agedRoofs = place => place.lived === false && !place.castle && !place.keep && !!(place.materials || place.buildings?.some(b => b.materials));   /* (one stored before 0.14.0 was photographed with neat ones) */
/** A watermill's race seen from a floor above, in the painter's words: "" where the view holds none of it, or the place was
    stored before 0.14.0 (`wheel` is not on its race, and its photograph shows grass there). */
export const raceBelow = place => (place.race && "wheel" in place.race ? `, and the stone-edged millrace, a straight band of ${place.lived === false ? "dark, still, weedy" : "fast blue"} water two squares wide exactly where the render shows it${place.race.wheel ? `, with the top of the mill's ${place.lived === false ? "broken" : "great"} wooden water wheel standing in it against the wall` : ""}${place.race.spill ? ", and beside it past a strip of grass its spillway, a narrow stone-edged side channel one square wide that leaves the race above the wheel and comes back into it below" : ""}` : "");
const FLOOR_WORDS = { earth: "packed earth", planks: "worn wooden planks", stone: "flagstones" };
const COUNT = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
const count = n => COUNT[n] ?? String(n);
/** A place's kind with its article: "an open-fronted cart shed", "a cow house". */
const aKind = place => `${/^[aeiou]/i.test(place.kind) && !/^(?:one|uni|use)/i.test(place.kind) ? "an" : "a"} ${place.kind}`;
/* the picture's own words for the map's sides: the image model sees a picture, not a compass */
const SIDE = { top: "top", bottom: "bottom", left: "left", right: "right" };

/** Where a piece stands in its room, in the picture's words: a corner, against a wall, or free-standing in part of the room. */
export function whereIn(p, r) {
  const near = 0.6, s = [];
  if (p.y - r.y < near) s.push("top"); if (r.y + r.h - (p.y + p.h) < near) s.push("bottom");
  if (p.x - r.x < near) s.push("left"); if (r.x + r.w - (p.x + p.w) < near) s.push("right");
  const v = s.find(x => x === "top" || x === "bottom"), h = s.find(x => x === "left" || x === "right");
  if (v && h) return `in the ${v}-${h} corner`;
  if (v || h) return `against the ${SIDE[v ?? h]} wall`;
  const cx = (p.x + p.w / 2 - r.x) / r.w, cy = (p.y + p.h / 2 - r.y) / r.h;
  const hv = cy < 1 / 3 ? "upper " : cy > 2 / 3 ? "lower " : "", hh = cx < 1 / 3 ? "left" : cx > 2 / 3 ? "right" : "middle";
  return `free-standing in the ${hv}${hh} of the room`;
}

/** Which side of a room (or of the building, for an outside piece) a wall opening sits on, in the picture's words. */
function sideOf(o, r) {
  if (o.a[1] === o.b[1]) return o.a[1] === r.y ? "top" : "bottom";
  return o.a[0] === r.x ? "left" : "right";
}
const roomsOf = (floor, o) => floor.rooms.filter(r => {
  const horiz = o.a[1] === o.b[1], lo = Math.min(horiz ? o.a[0] : o.a[1], horiz ? o.b[0] : o.b[1]);
  return horiz ? (o.a[1] === r.y || o.a[1] === r.y + r.h) && lo >= r.x && lo < r.x + r.w : (o.a[0] === r.x || o.a[0] === r.x + r.w) && lo >= r.y && lo < r.y + r.h;
});

/** The words sent with a floor's photograph to the image model (design doc, "The paint prompt"): every piece, room by room with where it
    stands; the doors and windows by count and wall; that bare floor stays bare; where small things may lie (Rhea, 2026-12-06, 11:43 AM:
    on surfaces only); and the style, with no outlines said as what to do. `bare`: spots the check after a painting found filled, to
    name as bare floor in the one repaint. */
/** One line a room: what stands in it, each piece once with the centre of where the render shows it in percent of the whole picture
    (by `pad`, as `padTo` gives). Numbers, not words: told "free-standing in the middle of the room", Google painted a second anvil in the
    middle beside the render's own (0.1.1 live); with the percent it painted each piece once, in place. `{ id, line }` per room. */
/* 0.16.0: a ring's stone, ways, recesses and gate ends (strong.mjs) are the wall, not rooms to list; a lock-up or a pit in it is a room */
const ringBare = r => !!r.ring && (r.solid || r.gateEnd || r.purpose === "wallpass" || r.purpose === "embrasure");
/** A floor as its words speak of it (0.16.0): without the ring's bare squares, each opening through the ring said where it meets the room behind
    it, once (a slit's inner face, a passage's open end and a recess's open side are the same opening). The same floor where it has no ring. */
export function ringSaid(floor) {
  if (!floor.rooms.some(ringBare)) return floor;
  const bare = floor.rooms.filter(ringBare), rooms = floor.rooms.filter(r => !ringBare(r)), on = (rs, x, y) => rs.some(r => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h), seen = new Set();
  const openings = floor.openings.filter(o => !(o.kind === "window" && o.inner) && !o.way && !o.splay).map(o => {
    const h = o.a[1] === o.b[1], t = h ? (o.a[0] + o.b[0]) / 2 : (o.a[1] + o.b[1]) / 2, l = h ? o.a[1] : o.a[0], is = (rs, l0) => (h ? on(rs, t, l0) : on(rs, l0, t));
    if (is(rooms, l - 0.5) || is(rooms, l + 0.5)) return o;
    for (const d of [-1, 1]) { let n = 0; while (n < 5 && is(bare, l + d * (n + 0.5))) n++; if (n && is(rooms, l + d * (n + 0.5))) return { ...o, a: h ? [o.a[0], l + d * n] : [l + d * n, o.a[1]], b: h ? [o.b[0], l + d * n] : [l + d * n, o.b[1]] }; }
    return o; }).filter(o => { const k = `${o.kind}|${o.a}|${o.b}`; return !seen.has(k) && seen.add(k); });
  return { ...floor, rooms, openings, pieces: floor.pieces.filter(p => !(p.kind === "chimney" && p.inWall && on(bare, p.x + p.w / 2, p.y + p.h / 2))), ringed: true };
}
/** A ring's walls and flues, for the painter: how thick, and that they are stone right through. */
function ringWords(place, floor, bw, at) {
  const T = floor.rooms.some(r => r.ring && r.solid) ? (place.buildings ?? []).filter(b => b.wall && floor.rooms.some(r => r.ring && r.solid && r.bld === b.id)).map(b => b.wall) : [], ts = [...new Set(T.length ? T : place.wall ? [place.wall] : [])].sort((a, b) => a - b);
  if (!ts.length) return "";
  const lit = floor.pieces.filter(p => p.kind === "chimney" && p.inWall && floor.rooms.some(r => r.ring && r.solid && roomAt({ ...floor, rooms: [r] }, p.x + p.w / 2, p.y + p.h / 2)));
  const who = place.castle ? (ts.length > 1 || bw === "keep" && (place.buildings ?? []).filter(b => b.wall).length > 1 ? "the keep, the gatehouse and the towers" : `the ${bw}`) : "the tower";
  return ` The outer wall of ${who} is SOLID STONE ${ts.map(t => count(t * 5)).join(" to ")} feet thick, the broad band of cut masonry round the rooms: paint it as one solid mass of stone, never as a corridor, a floor, a ledge or a row of flagstones, open only where the render shows it.${lit.length ? ` In that stone ${lit.length > 1 ? `${count(lit.length)} small dark square flue shafts show` : "one small dark square flue shaft shows"}, a chimney running up inside the wall (${lit.map(at).join("; ")}): a hole, no stack on it.` : ""}`;
}
export function roomInventory(floor, pad, { short = false } = {}) {
  const byId = new Map(floor.pieces.filter(p => p.id).map(p => [p.id, p]));
  const shown = floor.pieces.filter(p => !p.part && !p.walk && !p.mess && !(p.on && kindOf(p).shape === "anvil") && !(p.kind === "chimney" && p.between));   /* (a stack between two rooms is said in the prompt's Chimneys line) */
  const host = p => (p.on ? byId.get(p.on) : p);
  const pc = p => [Math.round(100 * (pad.ox + p.x + p.w / 2) / pad.cols), Math.round(100 * (pad.oy + p.y + p.h / 2) / pad.rows)];
  /* short (0.3.0): a big building's list in "(34%, 56%)" so its prompt stays under the bridge's 8,000 characters; the prompt says what it means */
  const at = p => { const [x, y] = pc(p); return short ? ` (${x}%, ${y}%)` : ` at about ${x}% across and ${y}% down`; };
  /* short (0.4.0): the commonest floor is said once in the prompt (`mainFloor`), so an upper floor of eight bedrooms still fits */
  const main = short ? mainFloor(floor) : null;
  /* 0.8.3 (Fable review 15: an apron and a dress, and smocks with hats, painted lying loose on the floor): a thing hung on a wall is said so */
  const lab0 = p => !short && kindOf(p).shape === "pegs" && !/\b(on|against) the wall\b|\bhung\b/.test(p.label) ? `${p.label}, hung flat against the wall` : p.label;
  /* 0.9.0 (Fable review 22, C3-6: the armoury's spear rack painted free-standing and its armour stand a square and a half off its place):
     a rack, a stand or a chest with its back to a wall says which wall */
  const lab = p => { const l = lab0(p), r = !short && (p.kind === "rack" || p.kind === "statue" || p.kind === "chest") && !/\bagainst\b/.test(l) ? roomAt(floor, p.x + p.w / 2, p.y + p.h / 2) : null;
    if (!r) return l;
    const near = { left: Math.abs(p.x - r.x), right: Math.abs(r.x + r.w - p.x - p.w), top: Math.abs(p.y - r.y), bottom: Math.abs(r.y + r.h - p.y - p.h) };
    const back = { w: "right", e: "left", n: "bottom", s: "top" }[p.face], side = back && near[back] < 0.35 ? back : Object.keys(near).find(k => near[k] < 0.35);
    return side ? `${l}, against the ${side} wall` : l; };
  return floor.rooms.filter(r => !ringBare(r)).map(r => {
    const here = shown.filter(p => { const h = host(p); return h && roomAt(floor, h.x + h.w / 2, h.y + h.h / 2) === r; });
    let items = here.map(p => p.on ? `${p.label} on ${(byId.get(p.on)?.label ?? "a table").replace(/^an? /, "the ").replace(/ with .*/, "")}` : `${lab(p)}${at(p)}`);
    /* short (0.7.1, review MG-22): a large defiled crypt's list was still over the bridge's 8,000 characters, and the bridge cut the light and
       style lines; so in the short list a label said several times in one room is said once with all its places */
    /* 0.15.0: a hall's pillars said once, counted by their rows, long list or short: a row is what the painter drops one of */
    const posts = here.filter(p => p.kind === "pillar" && /holding up the (roof|beams|stable's roof beams)|^a broken-off (stone pillar|oak post)/.test(p.label) && !p.on), rows = posts.length > 1 ? postRows(posts) : null;
    const seats = rows ? here.filter(p => p.kind === "pew" && !p.on) : [], once = (ps, how) => `${ps[0].label}, ${count(ps.length)} of them${how ? ` ${how}` : ""} ${ps.map((p, i) => { const [x, y] = pc(p); return short || i ? `(${x}%, ${y}%)` : `at (${x}% across, ${y}% down)`; }).join(" ")}`;
    if (rows) { const kept = here.map((p, i) => [p, items[i]]).filter(([p]) => !posts.includes(p) && !seats.includes(p));
      items = [once(posts, rows), ...(seats.length ? [once(seats, "")] : []), ...kept.map(([, l]) => l)]; here.splice(0, here.length, ...kept.map(([p]) => p)); }
    if (short) { const g = new Map(), rest = [], first = items.splice(0, rows ? items.length - here.length : 0);
      for (const p of here) { if (p.on) { rest.push(items[here.indexOf(p)]); continue; } const e = g.get(lab(p)) ?? []; e.push(at(p).trim()); g.set(lab(p), e); }
      items = [...[...g].map(([l, a]) => a.length > 1 ? `${l}, ${count(a.length)} of them ${a.join(" ")}` : `${l} ${a[0]}`), ...rest]; items.unshift(...first); }
    /* 0.7.1 live: the stairway's steps are laid on after the painting, so its render shows bare floor, and Google painted a flight twice
       its length running out through the end wall into the rock; so the line says what the room is and that it ends at its walls */
    const empty = r.purpose === "stairway" ? "bare floor (the steps down from above are added later, on this floor only); the room ends at its own walls, with solid rock beyond: no steps or passage run on past them" : r.purpose === "pit" ? "nothing at all: a sunk floor of bare, damp, dark earth, lower and darker than the rooms beside it, shut in by the solid wall on every side, with no doorway on this floor" : "nothing: bare floor";
    /* (0.16.0: a wall's or a stair base's solid top is no floor: its label says it all) */
    if (short && r.solid && !items.length) return { id: r.id, line: `- ${r.label}.` };
    return { id: r.id, line: `- ${r.label}${r.floor === main ? "" : ` (floor of ${FLOOR_WORDS[r.floor] ?? r.floor})`}: ${items.join("; ") || empty}${messWords(floor, r)}.` };
  });
}

/** The well and the privy the yard's trodden ways lead to (0.15.0), each only where it stands in this picture, or "". */
const spursTo = (place, floor) => { const to = [["well", "the well"], ["privy", "the privy"]].filter(([k]) => place.yard?.paths?.some(p => p.spur === k) && floor.pieces?.some(p => p.id === `yard-${k}`)).map(([, w]) => w); return to.length ? ` and a narrow one to ${to.join(" and ")}` : ""; };
/** How a hall's pillars stand, in words: "in two rows of three", its rows along the way that has the more in a line; "" where they make none. */
function postRows(ps) {
  const lines = k => { const m = new Map(); for (const p of ps) { const v = (p[k] + (k === "x" ? p.w : p.h) / 2).toFixed(1); m.set(v, (m.get(v) ?? 0) + 1); } return [...m.values()]; };
  const best = [lines("x"), lines("y")].filter(l => l.every(n => n === l[0] && n > 1)).sort((a, b) => a.length - b.length)[0];
  return best ? (best.length > 1 ? `in ${count(best.length)} rows of ${count(best[0])}` : "in one row") : "";
}

/** The floor most of a floor's rooms have. */
/* (`solid`: a castle's words count its solid stone too, as they did when its pictures were painted) */
const mainFloor = floor => { const n = {}; for (const r of floor.rooms) if (!r.solid) n[r.floor] = (n[r.floor] ?? 0) + r.w * r.h; return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0]; };
/** A floor as the painter sees it (0.4.1): without its stairs and stairwells, which are painted afterwards in close-ups (stairs.mjs), so the
    floor painting has no stairs of its own to stray off their squares (the 0.4.1 test house: a flight's ghost left a square beside its well). */
/* 0.8.2 (Fable review 10, findings 3, 4 and 6): with its flights taken out the painter saw bare floor there and filled it (a barrel on the
   smithy's stair foot, a pan stand on the house's); `later` keeps where each flight goes, so the prompt keeps it and its ends clear */
/* castles part 2 (slice A): a spiral stair has no close-up; it stays in its floor's own painting as a named piece */
/* 0.21.2: so does a way down that is no staircase, a floor broken through and its rubble slope (a ruin's `fallen` flight): live, its close-up
   sheet asked for "a wooden staircase" and laid one over the rubble */
export const hasCloseUp = flight => !flight.spiral && !flight.fallen;
/** A piece of such a fall: the broken floor above, the slope below. */
export const isFall = p => p.kind === "cavein" || p.kind === "screeslope";
const paintedLater = p => p.stair && !p.spiral && !isFall(p);
const pitHatch = p => p.kind === "trapdoor" && p.entry && !p.fallen;
export const forPainter = floor => floor.pieces.some(pitHatch) ? forPainter({ ...floor, pieces: floor.pieces.filter(p => !pitHatch(p)) })   /* 0.10.0: the pit's hatch is high overhead in its vault: nothing of it is on this floor to paint */
  : floor.pieces.some(paintedLater) ? { ...floor, pieces: floor.pieces.filter(p => !paintedLater(p)),
  later: floor.pieces.filter(paintedLater).map(({ x, y, w, h, face }) => ({ x, y, w, h, face })) } : floor;
/** What the floor's painting keeps bare round a flight: its own squares, and the one square at the end a token steps on or off on this
    floor (the stairs' foot below, the stairwell's head above: the piece's `face`), only where that square is in the flight's own room
    and the model has nothing on it. 0.8.4 (V82-1): a square at both ends whatever was there ordered one spot bare and furnished at
    once, through walls and onto listed pieces (80 of 216 buildings with stairs). Without `floor` only the end is added. */
const STEP = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
export function stairEnd({ x, y, w, h, face }) {
  const d = STEP[face]; if (!d) return null;
  return d[0] < 0 ? { x: x - 1, y, w: 1, h } : d[0] > 0 ? { x: x + w, y, w: 1, h } : d[1] < 0 ? { x, y: y - 1, w, h: 1 } : { x, y: y + h, w, h: 1 };
}
export function stairClear(p, floor) {
  const { x, y, w, h } = p, end = stairEnd(p);
  if (!end) return w >= h ? { x: x - 1, y, w: w + 2, h } : { x, y: y - 1, w, h: h + 2 };   /* no `face` (none made today): both ends, as before 0.8.4 */
  if (floor) {
    const own = roomAt(floor, x + w / 2, y + h / 2), there = roomAt(floor, end.x + end.w / 2, end.y + end.h / 2);
    if (!own || there !== own) return { x, y, w, h };
    const ov = q => Math.max(0, Math.min(q.x + q.w, end.x + end.w) - Math.max(q.x, end.x)) * Math.max(0, Math.min(q.y + q.h, end.y + end.h) - Math.max(q.y, end.y));
    if (floor.pieces.some(q => !q.stair && !q.on && !kindOf(q).hung && ov(q) > 0.02)) return { x, y, w, h };
  }
  return { x: Math.min(x, end.x), y: Math.min(y, end.y), w: Math.max(x + w, end.x + end.w) - Math.min(x, end.x), h: Math.max(y + h, end.y + end.h) - Math.min(y, end.y) };
}
export const PROMPT_MAX = 8000;   /* the bridge cuts a prompt at 8,000 characters */
/** A list's identical lines said once, with how many (0.9.0: a castle's five stretches of wall top were five equal lines). */
function sameOnce(lines) {
  const n = new Map(); for (const l of lines) n.set(l, (n.get(l) ?? 0) + 1);
  return [...n.entries()].map(([l, k]) => (k > 1 && l.startsWith("- ") ? `- ${count(k)} alike: ${l.slice(2)}` : l));
}
/* 0.9.2: the rooms' own small signs (lived.mjs) only take what room is left, so they are the first to go when the words run long, then the
   long lists (`short`), last (`tops` false: a great defiled crypt's, 8,040 characters without it) what lies on which top and, where the floor
   has no stairwell, the words on one, and a keep's second sentence on its chimneys and its low walls; the setting sentence always stays */
const SIGN_ROOM = PROMPT_MAX - 200;
/* (0.16.0: a small abandoned castle's whole ground floor again, 8,158 characters with its solid keep and its posts: what the words say a second time) */
const SAID_TWICE = [[" Nothing in or around a doorway: no door leaf, open or shut, and no porch, step or awning; the path outside runs right up to the threshold.", " No porch, step or awning at a doorway."],
  [", the broad band of cut masonry round the rooms: paint it as", ": paint it as"], [" folded back flat against the outside of the wall, one on each side of the opening,", " folded back flat against the outside of the wall,"],
  [" Each is an empty gap exactly as wide as the render shows, from post to post; the floor runs through it.", ""], [", from post to post: the two timber posts in the render mark its ends and the wall runs right up to them.", ": the two timber posts in the render mark its ends."], [" (the wall is solid stone below)", ""]];
/* 0.20.0 (inns and manors only: a castle this long is painted building by building): a great house's ground floor, its yard's whole list with it, is still past the bridge's length: its places without their percent signs
   (the list says what they are), the candles on a room's tables counted, its fires not named a second and a third time, the longest things
   standing in it by their first words */
/* long labels and their short twins, for a list of pieces that would run past the bridge's length: the piece is still named */
const TIGHT_WORDS = [
  [", in the outside walls only)", ")"], [" of glowing coals on three legs", " on three legs"], ["a chamber pot under a cloth", "a chamber pot"], ["in a brass sconce on the wall", "in a brass sconce"],
  ["a lantern hung on an iron bracket on the wall", "a lantern on a wall bracket"], ["a rusted iron bracket on the wall", "a rusted wall bracket"], [" (from above an open gap in the wall: the floor runs straight through it, with no stone, sill or beam drawn across it)", ""],
  ["a small fireplace in the wall", "a small fireplace"], ["a wooden staircase going up to the", "a wooden stair up to the"], [" on a stone pad, holding up the beams", " on a stone pad"], ["split firewood stacked dry against the wall", "a stack of split firewood"],
  ["Each rusted iron bracket on the wall", "Each rusted wall bracket"], ["Never paint a doorway wider. ", ""], [", and nowhere else. Windows with", ". Windows with"], [", thick with dust", ""], ["an upturned barrel to stand a mug on", "an upturned barrel"], ["a wide woven rug before the fire", "a woven rug"], [" lying on their sides", ""], [" by the kitchen garden", ""], ["a painted cloth of a hunt along the wall", "a painted wall cloth of a hunt"], ["a small square table", "a small table"],
  ["Windows with clear glass", "Glass windows"], ["the bar, a long wooden counter", "the bar"], ["a glass-fronted china cabinet", "a china cabinet"], ["a painting in a gilt frame", "a gilt-framed painting"],
  [" with a bench either side", " with two benches"], [" with a stool either side", " with two stools"], ["scrubbed kitchen work table", "kitchen work table"], ["a wide wooden mash tun", "a wooden mash tun"],
  ["a carrier's big four-wheeled wagon", "a carrier's wagon"], ["a stack of a carrier's crates", "a stack of crates"], ["a hand pump on a small stone well-head", "a hand pump on a stone foot"], ["a small iron brazier of glowing coals", "a small iron brazier"],
  ["wall pegs with cloaks and a ring of keys", "wall pegs with cloaks and keys"], ["a crate of clay jugs and tankards", "a crate of tankards"], ["a stout oak post", "an oak post"],
  [" (the lighter treads in the render are the higher ones)", ""], [", seen straight from above with no perspective and no tilt", ", seen straight from above, no tilt"],
  ["tall shelves of bread, cheeses and crocks", "tall shelves of food"], ["a shelf of bread, cheeses and crocks", "a shelf of food"], ["sacks of dried peas and beans", "sacks of beans"], [" Straight things stay straight.", ""],
  ["an empty, dried-out water barrel", "a dried-out water barrel"], ["a broken, leaning plank fence, half its boards gone", "a broken, leaning plank fence"], ["a wild, overgrown shrub", "an overgrown shrub"], ["a seized, rusted hand pump on a cracked well-head", "a rusted hand pump"],
  ["a rotted heap of old firewood", "a heap of rotted firewood"], ["an overgrown, weed-choked garden bed", "a weed-choked garden bed"], ["an old, grassed-over muck heap", "a grassed-over muck heap"], ["a long stack of split firewood", "a stack of split firewood"],
  ["an empty horse stall, its straw rotted black, the manger split", "an empty horse stall, its straw rotted black"], ["a feed bin, empty but for mouse droppings, its lid split", "an empty feed bin, its lid split"], ["a shallow wooden cooling trough for the wort", "a shallow wooden cooling trough"],
  ["a kitchen garden bed of cabbages, leeks and herbs", "a kitchen garden bed of cabbages"], ["a small plank gate in the back court's fence, standing open", "a small open plank gate"], ["a plank gate in the yard's back fence, standing open", "an open plank gate"],
  ["servant's cot, a clothes box under it", "servant's cot"], ["a second run of shelves, of cheeses and cold meats", "a second run of shelves"], ["two casks of ale on a low stand by the bar, one tapped", "two casks of ale by the bar"], ["hooks hung with hams and strings of onions", "hooks hung with hams"], ["a brass wall lantern, lit", "a lit brass lantern"], ["a high-backed settle", "a settle"],
  ["a long wooden privy of four seats", "a privy of four seats"], ["a trestle table with two benches", "a table with two benches"], ["a long trestle table", "a trestle table"], ["a stone water trough for horses", "a stone water trough"], ["a travelling coach, its pole down, waiting for fresh horses", "a travelling coach, its pole down"], ["a plain small table", "a small table"], ["a wooden trestle table", "a trestle table"], ["a rack of saddles and bridles", "a rack of saddles"], ["a barrel just unloaded", "a barrel"], ["a barrel of lamp oil", "a barrel of oil"], ["a rack of soured wine bottles and glasses behind the bar", "a rack of soured wine behind the bar"], ["wall pegs, bare but for a mouldered rag", "bare wall pegs"], ["tall shelves of mouldy bread, mould-black cheeses and crocks", "tall shelves of mouldy food"], ["hooks hung with gnawed ham bones and strings of rotted onions", "hooks hung with gnawed ham bones"], ["a tarnished brass wall lantern, dark for years", "a tarnished brass lantern, dark"], ["a rack of wine bottles and glasses behind the bar", "a rack of wine behind the bar"], ["a painted cloth of a hunt along the wall", "a painted cloth of a hunt"], ["a tall dresser of polished pewter", "a dresser of pewter"], ["a carved sideboard set with silver", "a carved sideboard"], ["an upholstered armchair by the warmth", "an upholstered armchair"], ["a rack with an axe and a rope", "a rack with an axe"], ["a ladle and a wooden bucket", "a wooden bucket"], ["a chopping stump with an axe in it", "a chopping stump with an axe"], ["a stone well with a wooden winch and a bucket", "a stone well with a winch"], ["a crate of horseshoes and nails", "a crate of horseshoes"], ["hay sheaves stacked by the stable door", "hay sheaves by the stable door"], ["a bench against the wall under the gallery", "a bench against the wall"], ["a stout plank fence closing the inn's yard", "a stout plank fence"],
];
/* what lies on a floor, in its room's words, and all that is left of it in a picture with too much to say: the hay */
const LYING = /; lying flat: (loose hay[^,.;]*)?[^.;]*(?=[.;])/g, lyingLess = (_, hay) => (hay ? `; lying flat: ${hay}` : "");
function tightly(text) {
  let t = text.replace(/(\d+)%, (\d+)%/g, "$1,$2").replace("written (across, down)", "written (across,down)")
    .replace(/soot near the .+?, and small things/, "soot near the fires, and small things").replace(/(straight above\. )The [^.]+? shows? coals and flame/, "$1The fires show coals and flame")
    .replaceAll("(floor of worn wooden planks)", "(plank floor)").replaceAll("(floor of packed earth)", "(earth floor)").replace(" None stands against any other stretch of outside wall, whichever room it is.", "")
    .replace(" Paint each piece once, over its shape in the render, and nowhere else:", " Paint each once, over its shape in the render, and nowhere else:");
  t = t.split("\n").map(l => { if (!l.startsWith("- ")) return l; const lit = l.match(/; a candle on the [^;.]+/g) ?? []; return lit.length > 1 ? `${lit.reduce((s, c) => s.replace(c, ""), l).replace(/\.$/, "")}; ${count(lit.length)} candles, on its tables.` : l; }).join("\n");
  /* (0.21.0: what lies about on the floors is drawn, so its words are the first to go, but for the hay at the stalls) */
  if (t.length > PROMPT_MAX) t = t.replace(LYING, lyingLess);
  /* (a long fence by where the render shows it, not length by length) */
  if (t.length > PROMPT_MAX) t = t.replace(/ \(in (?:four|five|six|seven|eight|nine|ten|\d+) lengths: [^)]+\)/g, " (all along its line in the render)");
  /* (the great houses' commonest labels in fewer words, one after another, only as many as must) */
  for (const [a, b] of TIGHT_WORDS) { if (t.length <= PROMPT_MAX) break; t = t.replaceAll(a, b); }
  /* (a ruin's wrecks in fewer words, and its breaches and stubs by where the render shows them, not wall by wall) */
  if (t.length > PROMPT_MAX) t = t.replaceAll("the rotted, broken wreck of", "the rotted wreck of").replace(/(broken footing) \([^)]+\)/, "$1 (each where the render shows a gap with its fan of stones)").replace(/^Low broken walls \([^)]+\): where/m, "Low broken walls: where");
  /* (the trimmings of the longest labels go last, longest first, only as many as must) */
  const trims = [...new Set([...t.split("\n").filter(l => l.startsWith("- ") && !l.startsWith("- Chimneys")).join("\n").matchAll(/[:;,] (?:an?|the) [^;:(,]{11,}?(, [^;:(]{8,}| (?:with|for|against|under|set in) [^;:(]{8,})(?= \()/g)].map(m => m[1]))].filter(w => !/ of them|holding up/.test(w)).sort((a, b) => b.length - a.length);
  for (const w of trims) { if (t.length <= PROMPT_MAX) break; t = t.split("\n").map(l => (l.startsWith("- ") ? l.split(`${w} (`).join(" (") : l)).join("\n"); }
  /* (code review: on wooded land a large inn's ran over still): the trees and shrubs by where the render shows them; then phrases said shorter; the places of
     other things said many times (firewood, garden beds) only when nothing else is left */
  const cut = list => { for (const [a, b] of list) { if (t.length <= PROMPT_MAX) return; t = t.replaceAll(a, b); } };
  const shown = green => { const many = [...t.matchAll(/([^,;:()]+(?: \(its crown [^)]*\))?) \(([a-z]+|\d+) of them: \d+,\d+(?:; \d+,\d+)+\)/g)].filter(m => /\b(?:tree|sapling|shrub|bush)\b/.test(m[1]) === green).sort((a, b) => b[0].length - a[0].length);
    for (const m of many) { if (t.length <= PROMPT_MAX) break; t = t.replace(m[0], `${m[1]} (${m[2]} of them, where the render shows them)`); } };
  shown(true);
  cut([[/ \(its crown about [\w.]+ squares? across(?:, overhanging the edge of the yard)?\)/g, ""], [/((?:tree|sapling|shrub|bush)) \(((?:[a-z]+|\d+) of them), where the render shows them\)/g, "$1 ($2)"], [/The season is (\w+): [^.]+\./g, "The season is $1."],
    [/ \((?:few, fine|solid, everyday|plain, home-made) things\)/g, ""], ["each with the centre of where the render already shows it", "each with its centre in the render"], ["percent of the picture from the left edge and from the top edge, written (across,down)", "percent from the left and from the top edge, (across,down)"], ["No grid lines, no text, no labels, no border, no frame.", "No grid, text, labels, border or frame."],
    ["The only shadows are the small soft ones right under the listed pieces.", "Only small soft shadows, right under the listed pieces."], ["its two plain board shutters folded back flat against the outside of the wall", "its two board shutters folded flat on the wall outside"], ["; lying flat: loose hay", "; loose hay"], [/is an empty gap exactly one floor square wide \(a double doorway two\): the two timber posts in the render mark its ends/g, "is an empty gap one square wide (a double one two) between the timber posts in the render"],
    ["Do not thicken any wall and let no footing, ledge or skirting stick out inside or outside it;", "No footing, ledge or skirting sticks out of it;"], ["with no drawn lines and no black ink outlines", "with no drawn or black ink outlines"], [", painted inside that band only", ""],
    ["Small signs that fit it are welcome: stains, wear, scuffs, crumbs, soot near the fires, and small things", "Welcome: stains, wear, scuffs, crumbs, soot near the fires, small things"], ["The setting, for anything small you add: ", "The setting: "],
    [" Nothing that stands on the floor or the ground, and no new, moved or missing furniture, door, window or stair.", " Nothing new that stands on the floor or the ground."]]);
  shown(false);
  return t;
}
export function paintPrompt(place, floor = place.floors[0], opts = {}) {
  place = asLevel(place, floor);
  let o = opts, t = promptText(place, floor, o);
  if (t.length > SIGN_ROOM) { o = { ...opts, short: true }; t = promptText(place, floor, o); }
  if (t.length > PROMPT_MAX) {
    /* past even that, a repaint's list of bare spots is cut from its end */
    /* (0.11.1, bug check 14: a small abandoned castle's whole ground floor, 8,121 characters with none of either: its doorways not said one by one) */
    const few = promptText(place, floor, { ...o, tops: false, bare: [] }).length > PROMPT_MAX;
    for (let bare = opts.bare ?? []; ; bare = bare.slice(0, -1)) { t = promptText(place, floor, { ...o, tops: false, few, bare }); if (few) for (const [a, b] of SAID_TWICE) t = t.replace(a, b); if (t.length <= PROMPT_MAX || !bare.length) return t.length > PROMPT_MAX && (place.site === "inn" || place.site === "manor" || place.great) ? tightly(t) : t.length > PROMPT_MAX ? t.replace(LYING, lyingLess) : t; }
  }
  const room = SIGN_ROOM - t.length - 45;   /* (the setting sentence's own words about named signs) */
  return room > 0 ? promptText(place, floor, { ...o, signs: room }) : t;
}
/** A keep's walls, for the painter: the tower's thick solid stone, the thin rough yard wall. */
function keepWallWords(place, floor) {
  const top = floor.rooms.some(r => r.purpose === "thwalk"), tower = floor.rooms.some(r => r.solid && r.bld === "tower"), broken = floor.ruin;
  return `WALL THICKNESS IS FIXED: every wall stays exactly as thick or as thin as the render shows it. ${tower ? `The tower's wall is SOLID STONE ${place.keep.great ? "ten" : "five"} feet thick, the broad band of cut masonry round its rooms: paint it as one solid mass of ${place.keep.stone} seen from above, never as a corridor, a floor, a ledge or a row of flagstones; the only openings through it are the ones the render shows. ` : ""}${top ? "A crenellated parapet runs along the outer edge of the wall walk, painted inside its band only. " : ""}The walls between rooms are thin, inside their own bands. The yard wall is much thinner and rougher than the tower's: uneven fieldstones with a row of coping stones, exactly as narrow as the render shows. Nothing stands on top of a wall: a sconce or lantern hangs on its inner face.${broken ? " Every standing wall is broken off at the top, ragged, with moss and creepers." : ""}`;
}
/* each room's clause that fits in `room` characters, the biggest rooms first: room id to words */
function signsWithin(place, floor, room) {
  const out = new Map(), of = tierOf(place) === "lived" ? "use" : "neglect";
  for (const r of [...floor.rooms].sort((a, b) => b.w * b.h - a.w * a.h)) { const w = livedWords(r, floor, place), s = w && ` Signs of ${of}: ${w}.`; if (s && s.length <= room) { out.set(r.id, s); room -= s.length; } }
  return out;
}
function promptText(place, floor, { bare = [], pad = padTo(place), short = false, signs = 0, tops = true, few = false } = {}) {
  /* 0.22.0: open ground has words of its own (holy.mjs): no walls, rooms or doors to speak of but a shrine's one small room */
  if (place.ground) { const season = place.yard?.season, wins = floor.openings.filter(o => o.kind === "window"), at = p => [Math.round(100 * (pad.ox + p.x + p.w / 2) / pad.cols), Math.round(100 * (pad.oy + p.y + p.h / 2) / pad.rows)];
    return groundPrompt(place, floor, { at, count, bare, season: season ? (place.yard.ground !== "grass" ? SEASON_WORDS[season].replace(/\bgrass\b/g, "growth") : SEASON_WORDS[season]) : null, walls: wallsSaid(place),
      openings: `One doorway in its front wall, an empty gap a square wide with no door leaf painted${wins.length ? `; ${count(wins.length)} windows, ${PANES[wins[0].glazing] ?? PANES.glass}, each exactly where the render shows it` : ""}.` }); }
  if (place.open) return campPrompt(place, floor, { pad });   /* 0.21.1: open ground has words of its own */
  if (place.post) return postPrompt(place, floor, { pad });   /* 0.21.2 */
  const whole0 = floor; floor = ringSaid(floor);   /* 0.16.0 */
  const byId = new Map(floor.pieces.filter(p => p.id).map(p => [p.id, p]));
  const label = p => p.on ? `${p.label} on ${(byId.get(p.on)?.label ?? "a table").replace(/^an? /, "the ").replace(/ with .*/, "")}` : p.label;
  /* 0.9.2: each room's small signs of use (or of the years empty), here and not in `roomInventory`: the look and the repaint read that as the
     list of pieces */
  const said = signsWithin(place, floor, signs), named = said.size > 0;
  /* (a keep's solid stone and its bare passages are said in the walls' words, not one by one) */
  /* (a great tower's many window seats are said once together: a chamber floor of six went past the bridge's length) */
  const most = place.keep?.great || few ? 2 : 6;   /* (how many doorways or windows are said one by one) */
  const seats = short && place.keep?.great ? floor.rooms.filter(r => r.purpose === "embrasure" && floor.pieces.some(p => p.kind === "windowseat" && roomAt(floor, p.x + p.w / 2, p.y + p.h / 2) === r)) : [];
  let roomLines = roomInventory(place.keep ? { ...floor, rooms: floor.rooms.filter(r => !seats.includes(r)).filter(r => !r.solid && (r.purpose === "pit" && !floor.ruin) || !r.solid && floor.pieces.some(p => roomAt(floor, p.x + p.w / 2, p.y + p.h / 2) === r)) } : floor, pad, { short }).map(r => r.line + (said.get(r.id) ?? ""));
  if (seats.length) roomLines.push(`- ${count(seats.length)} window seats in the thickness of the tower's wall, each exactly where the render shows it: a recess two squares deep, flagged with stone, ${floor.pieces.find(p => p.kind === "windowseat").label.replace(/^an? (.*) along the side of the .*/, "a $1")} along both its sides and a window at its end.`);
  /* short (0.7.1, review MG-22): a long label said in three rooms or more ("a carved stone sarcophagus, its lid shoved aside and its body
     gone") is said whole once, in a line of its own, and by its first words in the rooms */
  const tails = [];
  if (short) { const seen = new Map(); for (const p of floor.pieces) if (!p.on && p.label.includes(", ")) { const rs = seen.get(p.label) ?? new Set(); const r = roomAt(floor, p.x + p.w / 2, p.y + p.h / 2); if (r) rs.add(r.id); seen.set(p.label, rs); }
    for (const [label, rs] of seen) if (rs.size >= 3) { const head = label.slice(0, label.indexOf(", ")); if (roomLines.some(l => l.includes(head) && !l.includes(label))) continue; roomLines = roomLines.map(l => l.split(label).join(head)); tails.push(`${head.replace(/^(a|an) /i, "Each ")}: ${label.slice(label.indexOf(", ") + 2)}.`); } }
  /* doorways: a pair of leaves is one doorway, two squares wide */
  const doors = floor.openings.filter(o => o.kind === "door"), seenPair = new Set(), doorWords = [];
  for (const o of doors) {
    if (o.pair && seenPair.has(o.pair)) continue; if (o.pair) seenPair.add(o.pair);
    const leaves = o.pair ? doors.filter(d => d.pair === o.pair).length : 1, rs = roomsOf(floor, o), r = rs[0];
    const at = r ? `in the ${sideOf(o, r)} wall of ${r.label}` : o.spiral ? "in the little turret walled round it" : "in the yard wall";   /* (a keep's yard gate, in a wall no room stands against) */
    doorWords.push(`${(o.label ?? "a door").replace(/\bdoors?\b/gi, "doorway")} ${at}${leaves > 1 ? `, ${count(leaves)} squares wide` : ""}`);
  }
  /* 0.7.0: empty doorways (a ruin's, whose doors rotted away), a crypt's stone archways, a ruin's breaches and its low broken walls */
  const walkSide = o => /^the open side of the (?:covered walk|hay barn|cart shed)/.test(o.label ?? "");   /* (0.20.0: said once, below, with its posts; 0.21.0: a hay barn's and a cart shed's too) */
  const walks = floor.openings.some(walkSide) ? floor.pieces.filter(p => p.walk) : [];
  const gaps = floor.openings.filter(o => o.kind === "gap" && !walkSide(o)), seenGap = new Set(), gapWords = [], breachBy = {};
  for (const o of gaps) {
    const r = roomsOf(floor, o)[0]; if (!r) continue;
    if (o.broken) { const k = `${r.label}|${sideOf(o, r)}`; breachBy[k] = (breachBy[k] ?? 0) + 1; continue; }
    if (o.pair && seenGap.has(o.pair)) continue; if (o.pair) seenGap.add(o.pair);
    const n = o.pair ? gaps.filter(d => d.pair === o.pair).length : 1;
    /* 0.8.3 (Fable review 15, and again on test build 4: a grey stone band painted across the landing's open archway, read as a wall):
       seen from straight above, an archway's stone is the band over the gap, so the words say the floor runs through with nothing over it */
    gapWords.push(`${o.arch ? (o.label ?? "an archway").replace(/^the archway/, "an open stone archway") : (o.label ?? "a doorway").replace(/\bdoors?\b/gi, "doorway").replace(/^the /, "the empty ")} in the ${sideOf(o, r)} wall of ${r.label}${n > 1 ? `, ${count(n)} squares wide` : ""}${o.arch ? " (from above an open gap in the wall: the floor runs straight through it, with no stone, sill or beam drawn across it)" : ""}`);
  }
  const breachWords = Object.entries(breachBy).map(([k, n]) => { const [room, side] = k.split("|"); return `${count(n)} in the ${side} wall of ${room}`; });
  /* castles part 2 (slice C): a gatehouse's portcullis, two squares wide across its passage: Foundry draws no leaf for it, so the painting
     shows it, its bars when it is down, only its slot when it is raised */
  const portWords = floor.openings.filter(o => o.kind === "portcullis").map(o => { const r = roomAt(floor, (o.a[0] + o.b[0]) / 2 + (o.a[1] === o.b[1] ? 0 : 0.5), (o.a[1] + o.b[1]) / 2 + (o.a[1] === o.b[1] ? 0.5 : 0));
    return `${o.label} across ${r?.label ?? "the passage"}: ${o.open ? "raised, so only its narrow iron-shod slot shows, a dark line across the floor and into both side walls exactly where the render shows it, the floor running straight through" : "down, a grille of heavy bars across the whole width of the passage exactly where the render shows it"}`; });
  const stubWords = [...new Set(floor.openings.filter(o => o.kind === "stub").map(o => { const r = roomsOf(floor, o)[0]; return r ? `the ${sideOf(o, r)} wall of ${r.label}` : null; }).filter(Boolean))];
  /* 0.9.0: a castle's ground floor has both: the keep's arrow slits and the lean-tos' windows, each said as what it is */
  const wordsOf = list => floor.rooms.filter(r => !(place.keep && r.solid) && !seats.includes(r)).map(r => {
    const by = {}; for (const o of list) if (roomsOf(floor, o)[0] === r) by[sideOf(o, r)] = (by[sideOf(o, r)] ?? 0) + 1;
    const parts = Object.entries(by).map(([side, n]) => `${count(n)} in the ${side} wall`); return parts.length ? `${r.label}: ${parts.join(", ")}` : "";
  }).filter(Boolean);
  /* (a window through a keep's five-foot wall is two openings, its inner and its outer face: said and counted once, by the room it lights) */
  const allWins = floor.openings.filter(o => o.kind === "window" && !(place.keep && roomsOf(floor, o).every(r => r.solid))), mixed = allWins.some(o => o.slit) && allWins.some(o => !o.slit);
  /* (a window seat is said with the room it opens off, so the windows at the seats' ends are only counted here) */
  const inSeats = list => { const n = list.filter(o => seats.includes(roomsOf(floor, o)[0])).length; return n && n < list.length ? (short ? `; ${count(n)} at window seats` : `; and ${count(n)} at the end${n > 1 ? "s" : ""} of the window seat${n > 1 ? "s" : ""}`) : ""; };
  const slitsOnly = mixed ? allWins.filter(o => o.slit) : [], wins = mixed ? allWins.filter(o => !o.slit) : allWins, winWords = wordsOf(wins);
  /* outside: the pieces outside every room, by the building's side they stand at */
  const bx0 = Math.min(...whole0.rooms.map(r => r.x)), by0 = Math.min(...whole0.rooms.map(r => r.y)), bx1 = Math.max(...whole0.rooms.map(r => r.x + r.w)), by1 = Math.max(...whole0.rooms.map(r => r.y + r.h));
  /* 0.5.1: the yard's pieces (yard.mjs) are said with where the render shows them, like the rooms' (several of one label as one entry);
     a chimney or woodpile hard against the building still by its wall */
  const pcOut = p => [Math.round(100 * (pad.ox + p.x + p.w / 2) / pad.cols), Math.round(100 * (pad.oy + p.y + p.h / 2) / pad.rows)];
  const outs = floor.pieces.filter(p => !p.on && !p.part && !p.walk && !p.mess && p.kind !== "scree" && (p.between || !floor.rooms.some(r => roomAt(floor, p.x + p.w / 2, p.y + p.h / 2) === r))), grouped = new Map(), chimneys = [];
  /* 0.5.2 live: told only in the season line that the flower bed is bare, Google still painted it in bloom in winter; so the bed's and the
     garden's own entry says it too */
  const wintry = place.yard?.season === "winter" || place.yard?.season === "snow";
  const yardLabel = p => wintry && (p.kind === "flowers" || p.kind === "garden") ? `${p.label}, bare for the winter: dug earth, nothing growing and no flowers` : p.label;
  const up0 = floor.outside === "below", turret = [];   /* (a keep's spiral on a floor of partitioned rooms stands in no room, but it is no outdoor piece) */
  for (const p0 of outs) { if (place.keep && p0.spiral && !p0.fallen) { const [x, y] = pcOut(p0); turret.push(`- the spiral stair's closed turret inside the tower: ${p0.label}, all of stone, at ${short ? `${x}%, ${y}%` : `about ${x}% across and ${y}% down`}.`); continue; }
    const p = { ...p0, label: yardLabel(p0) }, cx = p.x + p.w / 2, cy = p.y + p.h / 2, side = cx <= bx0 + 0.3 ? "left" : cx >= bx1 - 0.3 ? "right" : cy <= by0 + 0.3 ? "top" : "bottom";
    const [x, y] = pcOut(p), at = short ? `${x}%, ${y}%` : `${x}% across, ${y}% down`;
    /* 0.6.1: a chimney said only by its wall let Google paint a second stack on that wall (Rhea, 2026-12-11, 10:47 PM: "I definitely don't like
       that 2nd chimney"): each is said once, with its place, in the prompt's own Chimneys line (not in the yard's list, which on an upper floor
       is "far below"; review 0.6.1 #1), and by its wall only when it stands against one of this floor's walls (#2) */
    if (p.kind === "chimney" && p.between) { chimneys.push(`${p.label} (${at}, inside the building in the wall between ${up0 ? "two of its rooms" : p.between})`); continue; }
    if (p.kind === "chimney") { const wall = cx <= bx0 + 0.3 || cx >= bx1 - 0.3 || cy <= by0 + 0.3 || cy >= by1 - 0.3; chimneys.push(`${p.label} (${at}${wall ? `, against the outside of the ${side} wall` : ""})`); continue; }
    if (!p.id?.startsWith("yard-") && !place.castle) { grouped.set(Symbol(), `${p.label} against the outside of the building's ${side} wall`); continue; }   /* (a castle's ward pieces, its wall stair, by where they stand) */
    const g = grouped.get(p.label) ?? { kind: p, at: [] }; g.at.push(short ? `${x}%, ${y}%` : `${x}% across, ${y}% down`); grouped.set(p.label, g); }
  const laterLine = (floor.later ?? []).length ? `${short ? "Kept clear: plain bare floor, nothing on it" : "Kept clear (something is laid there later): plain bare floor with nothing at all standing or lying on it, no barrel, crate, sack, pot, stand or furniture"}: ${floor.later.map(b => stairClear(b, floor)).map(b => { const a = [Math.round(100 * (pad.ox + b.x) / pad.cols), Math.round(100 * (pad.oy + b.y) / pad.rows), Math.round(100 * (pad.ox + b.x + b.w) / pad.cols), Math.round(100 * (pad.oy + b.y + b.h) / pad.rows)]; return short ? `${a[0]}-${a[2]}%, ${a[1]}-${a[3]}%` : `${a[0]}% to ${a[2]}% across, ${a[1]}% to ${a[3]}% down`; }).join("; ")}.` : null;
  const outside = [...grouped.entries()].map(([k, v]) => typeof k === "symbol" ? v
    : v.at.length === 1 ? `${k} (${v.at[0]})` : `${k} (${v.kind.kind === "fence" ? `in ${count(v.at.length)} lengths` : `${count(v.at.length)} of them`}: ${v.at.join("; ")})`);   /* review 0.5.1 #1 */
  /* 0.5.2: on ground that isn't grass (a woodland floor, rock) the season's words speak of what grows there, not of grass (review 0.5.2 #4) */
  const season = place.yard?.season ? (place.yard.groundWords && place.yard.ground !== "grass" ? SEASON_WORDS[place.yard.season].replace(/\bgrass\b/g, "growth") : SEASON_WORDS[place.yard.season]) : null;
  /* each kind of surface once (0.4.0: an upper floor of eight bedrooms said "on the washstand: a basin and a jug" eight times) */
  const surfaces = [...new Set(floor.pieces.filter(p => p.surface).map(p => `on ${label(p).replace(/^an? /, "the ").replace(/ with .*/, "")}: ${p.surface}`))];
  const fires = floor.pieces.filter(p => p.glow).map(p => p.label.replace(/^an? /, "the ").replace(/ with .*/, ""));
  /* 0.4.0: which floor this is, and what lies outside its walls (render.mjs draws the same: the yard, the yard far below with the lower
     roofs, or solid earth) */
  const out = floor.outside ?? "yard", up = out === "below", rock = out === "rock", under = out === "earth" || rock, ruin = floor.ruin, storeys = Math.max(1, Math.round((floor.elev ?? 10) / 10));
  /* 0.14.0: by what is in them (a ruin's are all holes; a model from before says nothing: glass) */
  const glazings = ruin ? [["glass", wins]] : ["shutters", "small", "glass"].map(g => [g, wins.filter(o => (PANES[o.glazing] ? o.glazing : "glass") === g)]).filter(([, l]) => l.length);
  /* 0.8.0 (Fable review 1): a guard tower's top is its open roof, walled by a crenellated parapet, not a floor with the roof taken off */
  const roofTop = floor.rooms.some(r => r.purpose === "rooftop");
  /* 0.9.0: a castle's floors above the ground are the curtain wall's top with the keep's storey or roof, not one building's */
  const whole = place.castle && floor.rooms.some(r => r.purpose === "walk" || r.solid && !r.ring);   /* (a framed keep's view holds only the keep: review R6) */
  const walkHere = floor.rooms.some(r => r.purpose === "walk");
  /* castles part 2 (slice C): a wall tower's or the gatehouse's frame holds the wall round it, so its words are the work's, not the keep's */
  const bw = place.castle && place.buildings?.length === 1 ? ({ walltower: "tower", gatehouse: "gatehouse" }[place.buildings[0].type] ?? "keep") : "keep";
  const plat = floor.rooms.some(r => r.purpose === "gateplatform");
  const ownTop = bw === "keep" ? (roofTop ? "the keep's open roof walled by its own crenellated parapet" : "the keep's top storey with its roof taken off")
    : plat ? `the gatehouse's open fighting platform behind its own crenellated parapet${floor.rooms.some(r => r.purpose === "towerwalk") ? ", between its two gate towers' top storeys with their roofs taken off" : ""}`
    : roofTop ? `the ${bw}'s open roof walled by its own crenellated parapet` : `the ${bw}'s top storey with its roof taken off`;
  const which = whole && up ? (roofTop || walkHere ? `the wall walk of ${/^[aeiou]/i.test(place.kind) ? "an" : "a"} ${place.kind}, ${storeys * 10} feet up, seen from above: the walk's stone flags along the top of the curtain wall, a crenellated parapet on its outer edge and an open drop into the ward on its inner edge, and ${ownTop}` : `${/^[aeiou]/i.test(place.kind) ? "an" : "a"} ${place.kind} ${storeys * 10} feet up, seen from above: the ${bw}'s ${(floor.storey ?? floor.name ?? "upper floor").toLowerCase()} with its roof taken off, and the top of the solid curtain wall`)
    : roofTop ? `the open flat roof of ${aKind(place)}, seen from above: stone flags walled all round by a crenellated stone parapet, chest high, its merlons and gaps along every edge`
    : up && place.keep && floor.rooms.some(r => r.purpose === "thwalk") ? `the roofs and the wall walk of ${aKind(place)}, the very top of the tower in the open air, seen from straight above: its roofs whole, a stone-flagged walk round them and a crenellated parapet, pale merlons with the parapet dropping to a low sill of the same stone between them, along the outer edge, and only the little caphouse shown with its own roof off`
    : up ? `the ${(floor.storey ?? floor.name ?? "upper floor").toLowerCase()} of ${aKind(place)}, seen from above with the roof taken off`
    : rock ? `${aKind(place)}: the crypt itself, underground, cut into solid rock and seen from above with the rock and earth above it taken off`
    : under ? `the cellar of ${aKind(place)}, seen from above with the floor above taken off` : ruin ? `the ruin of ${aKind(place)}, seen from above` : `${aKind(place)}`;
  /* 0.14.0: what the roofs are covered with, said once when they are all alike (a keep's labels say it themselves) */
  const coverSaid = c => `${COVER_SHORT[c]}${agedRoofs(place) ? `, ${COVER_OLD[c]}` : ""}`;
  const covers = [...new Set((floor.roofs ?? []).filter(r => !r.flat).map(coveringOf))], mixedRoofs = !place.keep && covers.length > 1, sameRoofs = place.keep && covers[0] !== "shingles" ? "" : covers.length === 1 ? `, ${(floor.roofs ?? []).filter(r => !r.flat).length > 1 ? "each " : ""}${coverSaid(covers[0])}` : place.keep ? "" : null;
  const roofs = (floor.roofs ?? []).filter(r => !r.flat).map(r => `${r.label}, ${roofWords(r, floor)}${mixedRoofs ? `, ${coverSaid(coveringOf(r))}` : ""}${(r.below ?? 1) > 1 ? ` (${count(r.below)} storeys down)` : ""}`);
  const outsideLine = rock ? "- Outside the walls: solid, dark rock (this floor is underground): no grass, no paths, no light, nothing else."
    : under ? "- Outside the walls: solid, dark packed earth (this floor is underground): no grass, no paths, no light, nothing else."
    : up ? `- Outside: open air. Far below, ${storeys > 1 ? `${count(storeys)} storeys` : "one storey"} down and a little darker, the yard's ${place.yard?.groundWords ? `ground (${place.yard.groundWords})` : "grass"}${place.keep ? `${place.lived === false ? " grown rank" : " and dirt paths"}, the yard wall and the things in the yard, each where the render shows it` : " and dirt paths"}${raceBelow(place)}${roofs.length ? `; below this floor, ${roofs.join(" and ")}${sameRoofs ?? ""}` : ""}${outside.length ? `; ${outside.join(", ")}` : ""}.`
    : `- Outside: ${place.yard?.groundWords ?? "grass"}, ${place.keep && place.lived === false ? "grown rank, with no path trodden to any doorway" : `a dirt path to each outside doorway${spursTo(place, floor)}`}${place.yard?.patches?.length ? (place.castle ? `; inside the curtain wall the court is beaten earth, trodden hard, with cobbles before the doors and the gate passage${place.castle?.strip ? ", and a strip of short grass along one side wall" : ""}` : `; ${place.farm || place.site === "farm" ? "the farmyard" : "the inn's yard"}, between its buildings, is bare trodden earth, no lawn, ${place.lived === false ? "weeds coming through it" : "rutted by carts"}`) : ""}${outside.length ? `; in the yard, each once where the render shows it: ${outside.join(", ")}` : ""}.${season ? ` The season is ${season}.` : ""}`;
  /* 0.6.1: the chimneys counted, each with its place, and no others (a cellar's prompt names none) */
  /* 0.15.0: and those on the lower roofs this floor looks down on, each said with its roof */
  const onRoofs = under ? [] : roofStacks(floor).map(p => { const [x, y] = pcOut(p); return `${p.label} (${short ? `${x}%, ${y}%` : `${x}% across, ${y}% down, standing up out of ${String(p.over).split(",")[0]}`})`; });   /* (short: "on the roof below" says it) */
  const past = up ? (onRoofs.length ? (chimneys.length ? `, the last ${onRoofs.length > 1 ? `${count(onRoofs.length)} on the roofs` : "on the roof"} below` : ", on the roofs below") : ", each rising from the ground past this floor") : ""; chimneys.push(...onRoofs);
  const chimneyLine = under ? null : chimneys.length ? `- Chimneys: exactly ${count(chimneys.length)}${past}: ${chimneys.join("; ")}. No other chimney or stone stack anywhere.${up || (place.keep && !tops) ? "" : " None stands against any other stretch of outside wall, whichever room it is."}` : "- Chimneys: none; paint no chimney or stone stack.";
  const stairs = floor.pieces.some(p => kindOf(p).shape === "stairs" || kindOf(p).shape === "stairwell");
  /* 0.8.2 (0.8.0 live: a second anvil painted in a small smithy): the big single pieces Google is apt to paint twice are counted */
  const ones = ONE_OF.filter(k => floor.pieces.filter(p => p.kind === k && !p.part).length === 1).map(k => `one ${ONE_WORD[k] ?? k}`);
  const onesLine = ones.length ? `Exactly ${ones.length > 1 ? `${ones.slice(0, -1).join(", ")} and ${ones.at(-1)}` : ones[0]} on this floor: paint no second one anywhere, inside or outside.` : null;
  const ringSay = place.keep ? "" : ringWords(place, whole0, bw, p => { const [x, y] = pcOut(p); return `${x}%, ${y}%`; });
  return [
    `Repaint this top-down render of ${which} (${place.condition ?? "lived in"}) as a finished, realistic painted fantasy battle map, seen straight from above with no perspective and no tilt.`,
    "Keep the exact layout: every wall, doorway, window and piece stays exactly where it is, at the same size and shape. Straight things stay straight. Stone stays stone and wood stays wood.",
    place.keep ? keepWallWords(place, floor) : `WALL THICKNESS IS FIXED: every wall stays exactly as ${ringSay ? "thick or as thin as the render shows it" : "thin as the light grey band in the render"}. Do not thicken any wall and ${!up && /low stonework|lower wall of stone/.test(wallsSaid(place)) && !ruin && !place.castle ? "let no footing, ledge or skirting stick out inside or outside it" : "add no stone footing, ledge or skirting inside or outside it"}; the floor runs right up to the wall's band. ${rock ? "Walls are dressed grey stone blocks, old and cold, painted inside that band only." : ruin ? "Walls are weathered fieldstone, their timber long rotted away, painted inside that band only; the standing walls are broken off at the top, ragged, with moss and creepers." : roofTop ? "The parapet is dressed grey stone, crenellated, painted inside that band only." : place.castle ? `The curtain wall and the ${bw}'s walls are ${place.castle.stone ?? "grey cut stone"}; ${bw === "keep" ? `${place.castle.leanTo ?? "the lean-tos' walls are fieldstone"}; ` : ""}each painted inside its band only.` : `Walls are ${wallsSaid(place, up)}, painted inside that band only.`}${ringSay}`,
    /* 0.8.0: a big floor's long lists said by where the render shows them, in the short prompt (a great manor's top floor of nine bedrooms
       went past the bridge's 8,000 characters) */
    ...(doorWords.length ? [`Doorways (${count(doorWords.length)}): ${short && doorWords.length > most ? "each exactly where the render shows a pair of timber posts in a wall" : doorWords.join("; ")}.`] : []),
    ...(gapWords.length ? [`${ruin ? "Empty doorways, their doors rotted away" : "Open archways, with no door"} (${count(gapWords.length)}): ${short && gapWords.length > 3 ? "each exactly where the render shows a gap in a wall" : gapWords.join("; ")}. Each is an empty gap exactly as wide as the render shows, from post to post${rock ? " (the stone jambs in the render)" : ""}; the floor runs through it.`] : []),
    ...(walks.length ? [walkWords(floor.openings.filter(walkSide), walks.length)] : []),
    ...(breachWords.length ? [`Breaches, where the wall has fallen down to its broken footing (${place.keep && short ? "in the tower and in the yard wall, each where the render shows a gap with its fan of stones" : breachWords.join("; ")}): a gap over a low line of broken stones exactly where the render shows it, with a few fallen stones beside it; the floor and the ground run through.`] : []),
    ...(portWords.length && place.keep ? ["The tower's yett, an iron grille, is folded back out of sight: all that shows of it is the thin dark iron sill across the floor just inside the tower's doorway, where the render shows it."] : []),
    ...(portWords.length && !place.keep ? [`Portcullises (${count(portWords.length)}): ${portWords.join("; ")}.`] : []),
    ...(stubWords.length ? [`Low broken walls (on ${place.keep && short ? "the yard wall and the lean-tos" : stubWords.join("; ")}): where the render shows a wall only knee to waist high, it has fallen to a ragged stub of stones ${place.keep && !tops ? "with weeds along both sides, exactly as low as the render shows" : "with its top broken and fallen stones and weeds along both sides. Paint it exactly as low as the render shows, along the same line"}.`] : []),
    /* 0.3.1: Google painted a smithy's pair of doors outside its wall and a house's doors as gaps, even when told how (Rhea, 2026-12-08); so the
       game draws every door itself, on the wall line, and the painting shows only the doorway (Rhea's card "Foundry draws the doors"). */
    doorWords.length ? `The game draws its own door leaf in every doorway, so paint NO door anywhere: each doorway is an empty gap exactly one floor square wide (a double doorway two), from post to post: the two timber posts in the render mark its ends and the wall runs right up to them. Never paint a doorway wider. A worn stone threshold crosses the wall's thickness and the floor runs through it. Nothing in or around a doorway: no door leaf, open or shut${up || under ? "." : ", and no porch, step or awning; the path outside runs right up to the threshold."}`
      : "There are no doors anywhere: paint no door leaf, open or shut, in any doorway, archway or breach.",
    /* 0.8.0 (Fable review 1): a guard tower's are arrow slits, not windows */
    ...(slitsOnly.length ? [`Arrow slits (${count(slitsOnly.length)}, each a narrow vertical slit through the thick stone wall, splayed wider on the inside, no frame and no glass): ${short && place.keep?.great ? "each exactly where the render shows one in the tower's wall" : few ? "each exactly where the render shows one in an outside wall" : wordsOf(slitsOnly).join("; ")}.`] : []),
    wins.length && wins.every(o => o.slit) ? `Arrow slits (${count(wins.length)}, each a narrow vertical slit through the thick stone wall, splayed wider on the inside, no frame and no glass; no windows anywhere): ${short && winWords.length > most ? "each exactly where the render shows one in an outside wall" : winWords.join("; ")}.`
    : wins.length ? glazings.map(([g, list]) => { const words = wordsOf(list); return `${ruin || glazings.length < 2 ? "Windows" : `Windows with ${GLAZED[g]}`} (${count(list.length)}, each one square wide, ${ruin ? "an empty hole in the wall with no frame and no glass left" : `${short && place.keep ? PANES_SHORT[g] : PANES[g]}${agedRoofs(place) ? `, ${PANES_OLD[g]}` : ""}`}${short && place.keep ? "" : ", in the outside walls only"}): ${short && (words.length > most || !words.length) ? `each exactly where the render shows ${glazings.length < 2 ? "a window frame" : { shutters: "a window with shutters", small: "a window of small leaded panes", glass: "a window of clear glass" }[g]} in an outside wall, and nowhere else` : words.join("; ")}${inSeats(list)}${list.some(o => o.glazing && /shutters closed/.test(o.label ?? "")) ? "; the one over the water wheel has its shutters closed" : ""}.`; }).join(" ") : roofTop ? "Windows: none; the parapet has only its crenels (the gaps between merlons)." : "Windows: none on this floor; paint none.",
    /* 0.8.0 (Fable review 1): an upper floor laid on the ground floor's painting kept the ground floor's door gaps in its walls */
    ...(up && !roofTop ? ["The walls on this floor are solid and unbroken everywhere except at the doorways and windows listed here: the floor below's outside doorways are not on this floor, so paint no gap, door or threshold in an outside wall where none is listed."] : []),
    `The rooms and everything standing in them, each with the centre of where the render already shows it (percent of the picture from the left edge and from the top edge${short ? ", written (across, down)" : ""}). ${short ? `Every floor is ${FLOOR_WORDS[mainFloor(floor)] ?? mainFloor(floor)} unless a room says otherwise. ` : ""}This is the whole list of pieces. Paint each piece once, over its shape in the render, and nowhere else:`,
    ...sameOnce(roomLines),
    ...turret,
    ...tails,
    outsideLine,
    /* 0.9.0 (Fable review 20, C1-5, C1-6, C1-9): a castle's ward is a garrison's trodden ground; the wall's top is level; nothing is built
       on in the ward */
    ...(place.castle && whole && !up ? [`- The ward inside the curtain wall: ${place.lived === false ? "rank grass and weeds grown over old trodden earth" : "trampled bare earth and worn, patchy grass, packed hard where the garrison walks"}, with no shrubs, bushes, flowers or trees anywhere inside the wall. Every building stands exactly inside its own walls as the render shows them: no lean-to, shed, fence, low wall, dirt floor or tack added in the ward.`] : []),
    ...(place.castle && whole ? ["- The curtain wall's top is level stone flags all round, with no steps, stairs or ramp painted on it anywhere: the only steps are the flight the render shows against the wall's inner face."] : []),
    ...(chimneyLine ? [chimneyLine] : []),
    ...(onesLine ? [onesLine] : []),
    ...(laterLine ? [laterLine] : []),
    ...(stairs ? [`Stairs: a staircase is painted as steps rising from its foot, each tread higher than the last (the lighter treads in the render are the higher ones).${tops || floor.pieces.some(p => kindOf(p).shape === "stairwell") ? " An open stairwell is a hole in the floor showing the steps going down into shadow, with a wooden railing round it except on the side where you step off." : ""}`] : []),
    `Bare floor in the render is bare floor, and bare ${under ? "earth is bare earth" : place.yard?.ground === "dry" ? "ground is bare ground" : "grass is bare grass"}, but for wear and stains: no extra furniture, cabinets, crates, barrels or sacks. The only shadows are the small soft ones right under the listed pieces.`,
    ...(bare.length ? [`Last time something was painted on bare floor. These spots are bare floor with nothing on them: ${bare.join("; ")}.`] : []),
    /* 0.7.0: a ruin's floor is overgrown and littered (flat ground cover only); a crypt's state shows on its floor */
    ...(ruin ? [`Ground cover, flat on the floor only: ${place.brief?.country === "dry" ? "blown sand and dust drifted over the floor, deepest along the walls" : ruin === "fallen" ? "grass and weeds over most of the floor, the old floor showing through in broken patches" : "weeds, grass and moss growing through cracks in the floor, thickest along the walls"}; dead leaves, dirt and a few small stones drift against the walls. Nothing that stands up: no bushes, no trees, no extra rubble heaps.`] : []),
    ...(place.crypt === "abandoned" && under ? ["The floor and everything on it lie under thick dust, with cobwebs in the corners and across the niches."] : place.crypt === "defiled" && under ? ["The floor is filthy: old stains, scattered grave dirt and torn grave cloths, but nothing standing that is not in the list."] : place.crypt === "tended" && under ? ["The floor is swept clean and the stone well kept."] : []),
    /* 0.9.2: one sentence says what the painter may add of its own, whatever the floor (before: small things only on the listed tops, or
       nothing on any piece): small signs that fit the place, never a piece */
    settingWords(place, { open: !!place.keep && floor.rooms.some(r => r.purpose === "thwalk") && !floor.pieces.some(p => p.kind === "brazier"), named, tops: tops ? surfaces : [], fires }),
    `Light: ${rock ? `soft, even light from straight above, ${place.crypt === "abandoned" ? "dim and grey (nothing burns here; a crypt has no daylight and no windows, but the floor stays readable)" : "as if lit by the crypt's own flames (a crypt has no daylight and no windows)"}${place.crypt === "defiled" ? ", with a faint cold green-blue tint" : ""}` : under ? "soft, even light from straight above, as if lamplit (a cellar has no daylight and no windows)" : ruin ? "soft, even daylight from straight above, falling into every room (the roof is gone)" : "soft, even daylight from straight above"}. ${fires.length ? `${(t => t[0].toUpperCase() + t.slice(1))(fires.join(" and "))} show${fires.length > 1 ? "" : "s"} coals and flame, with no wide glow across the floor.` : ""}`,
    "Style: rich painted textures; edges are made by colour and shadow, as in a gouache or oil painting, with no drawn lines and no black ink outlines. No grid lines, no text, no labels, no border, no frame."
  ].join("\n");
}

/** 0.8.2: the big pieces a floor's prompt counts when there is only one (a second anvil was painted in a small smithy, 0.8.0 live). */
export const ONE_OF = ["forge", "anvil", "hearth", "altar", "font", "well", "millstones", "waterwheel", "grindstone"];
const ONE_WORD = { hearth: "fireplace", millstones: "pair of millstones", waterwheel: "water wheel" };

/** The image model's ratio for a map and the padding that makes the photograph that shape: `{ aspect, cols, rows, ox, oy }`, all in squares,
    where (ox, oy) is the map's top-left inside the padded picture. The painting is cropped back to the map afterwards (check.mjs). */
/** The sides with no wall (0.20.0 an inn's covered walk; 0.21.0 a hay barn and a cart shed too), said once, with the posts that stand along them. */
function walkWords(open, posts) {
  const names = [...new Set(open.map(o => o.label.replace(/^the open side of the (covered walk)?.*?/, (_, walk) => walk ?? "").replace(/^covered walk.*/, "covered walk")))], many = names.length > 1, sides = new Set(open.filter(o => names.length === 1).map(o => (o.a[0] === o.b[0] ? `v${o.a[0]}` : `h${o.a[1]}`))).size > 1 && names[0] !== "covered walk";
  const who = names.map((n, i) => (n === "covered walk" ? `${i ? "a" : "A"} ${n}` : `${i ? "the" : "The"} ${n}`)).join(" and ");
  return `${who} ${many ? "have" : "has"} no wall on ${many ? "their open sides" : sides ? "its open sides" : "its open side"}: ${many ? "their" : "its"} floor meets the yard, with only ${count(posts)} square timber post${posts > 1 ? "s, each" : ","} exactly where the render shows it.`;
}
/** What lies outside the rooms at a square (0.11.1, code review MG-6: "grass" on every upper floor and in a castle's beaten court): rock round
    a crypt, earth round a cellar, the yard far below an upper floor, else the yard's own ground there. */
export function groundAt(place, floor, x = -1, y = -1) {
  if (floor.outside === "rock") return "solid rock"; if (floor.outside === "earth") return "packed earth"; if (floor.outside === "below") return "yard far below";
  const patch = (place.yard?.patches ?? []).filter(q => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h).at(-1);
  return patch ? { earth: "beaten earth", cobble: "cobbles", grass: "short grass", path: "trodden earth" }[patch.tex] ?? "ground" : place.yard?.groundWords ?? "grass";
}
/** The repaint's prompt (0.1.1): an edit of the first painting, not a new one. Only the named spots change; the rooms they are in are
    listed again so a piece the painter moved goes back to its place rather than vanishing. `spots` = [{ zone, words }]. */
export function fixPrompt(place, floor = place.floors[0], { spots = [], missing = [], pad = padTo(place) } = {}) {
  place = asLevel(place, floor);
  const inv = roomInventory(floor, pad), rooms = [...new Set([...spots.map(s => s.zone), ...missing.map(m => m.zone)].filter(Boolean))];
  /* review MG-23: below ground what lies outside the rooms is rock or earth, never grass */
  const floorOf = s => { const r = floor.rooms.find(x => x.id === s.zone); return r ? (FLOOR_WORDS[r.floor] ?? r.floor) : s.ground ?? groundAt(place, floor); };
  const words = spots;
  return [
    `This is a painted top-down battle map of ${aKind(place)}. Edit it: change only the spots named below and leave everything else exactly as it is, the same picture, style, light and colours.`,
    ...(words.length ? ["Something was painted at each of these spots that does not belong there. Remove it and paint the plain floor there, matching the floor around it:",
      ...words.map(s => `- ${s.words} (plain ${floorOf(s)})`)] : []),
    /* 0.2.0: pieces the look found missing from their own places (painted elsewhere, or not at all) */
    ...(missing.length ? ["These pieces of the list are not at their own places. Paint each one there, once, as the list says, and nowhere else:", ...missing.map(m => `- ${m.what}, centred about ${m.pct.x}% from the left and ${m.pct.y}% from the top`)] : []),
    ...(rooms.some(id => inv.some(r => r.id === id)) ? ["What these rooms hold, and where. Leave each of these where it is in the picture; if one of them is what stood on a named spot, put it back at its own place listed here:", ...inv.filter(r => rooms.includes(r.id)).map(r => r.line)] : []),
    "Do not move, add or remove anything else. Every wall, doorway and window stays exactly as it is, and no door is painted in any doorway. No drawn lines, no text, no grid."
  ].join("\n");
}

export function padTo(place) {
  const aspect = aspectOf(place), [a, b] = aspect.split(":").map(Number), want = a / b, have = place.cols / place.rows;
  const cols = have < want ? place.rows * want : place.cols, rows = have < want ? place.rows : place.cols / want;
  return { aspect, cols: r2(cols), rows: r2(rows), ox: r2((cols - place.cols) / 2), oy: r2((rows - place.rows) / 2) };
}

/** The aspect the image model is asked for: the map's own when it is one Gemini offers, else the nearest (the photograph is padded to it, `padTo`). */
export function aspectOf(place) {
  const ratios = ["1:1", "5:4", "4:5", "4:3", "3:4", "3:2", "2:3", "16:9", "9:16", "21:9"];
  const want = place.cols / place.rows;
  return ratios.reduce((best, r) => { const [a, b] = r.split(":").map(Number); return Math.abs(Math.log(a / b / want)) < Math.abs(Math.log(best.v / want)) ? { r, v: a / b } : best; }, { r: "1:1", v: 1 }).r;
}
