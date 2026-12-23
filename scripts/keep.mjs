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
import { openingSquares, useZones, wallOf } from "./place.mjs";
import { flight, stairPieces, boxOf, spiralStair, SPIRAL } from "./floors.mjs";
import { landFits, landSpot, landTrees, groundOfLand, seasonOfLand, shrubOfLand } from "./yard.mjs";
import { kindOf } from "./catalog.mjs";
import { greatTowerShell } from "./greattower.mjs";
import { entryFacts } from "./surroundings.mjs";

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
/** The levels a keep can have, bottom up, and their heights (its top, `walk`, a storey over whichever is under it). */
const ELEV = { ground: 0, upper: 10, top: 20, fourth: 30 };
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
   Every number is a square in the tower's own frame, the main block's top-left corner at (0, 0), the wall of the fires along y = 0 (on the
   yard wall's line: the tower stands in the yard's north-west corner, its north and west faces on the circuit; the whole place is turned
   and mirrored by the layout number afterwards, `turnPlace`).
   boxes: the block and its wing or corner towers (each a ring of solid wall round its inside). S: the spiral (its top-left square, the side
   it is stepped onto from, and `door`, the square its door on that side opens from). lobby: the one square of the wall the way in passes
   through (`out` the side the door faces; humble's on the first floor, reached by the outside timber stair `stair`). passes: one-square
   passages through the wall into a wing (from a square of the block to a square of the wing). hearth, kitchen: the fires, all centred under
   the one stack. table: the high table across the hall's high end, its chairs on the side `chairs`. breach: a ruin's hole in the long wall
   of the block toward the yard ([x, y, squares]). yards: the ways the yard is laid out, one picked by the layout number (its gate, the
   flight up to the walk, the lean-tos, each { id, rect, door side, `at` the door's square along it }; the byre always with a stretch of yard
   wall by its door for the muck heap, well off the tower, its windows and the gate, and a cart's way two squares wide to it). levels: the rooms of each level by
   name; doors; `gards` the garderobes (the wall square its door opens into and the wall square of its seat: no two seats of a tower share
   a square, so no chute falls through another's closet, and no slit stands under one); `seats` the window seats' wall squares; `loops` and
   `slits` the small windows straight through the wall; `fit` the furniture whose place is planned, for the rest the furnisher finds room. */
const F = (id, kind, label, x, y, w, h, z, color, extra = {}) => ({ id, kind, label, x, y, w, h, z, color, ...extra });
const OAK = "#7a5434", DARK = "#5a3c22", BOARD = "#8a5e38", CHEST = "#5e3e22", STRAW = "#c8a85a";
const pallet = (id, who, x, y, w = 1.9, h = 0.9) => F(id, "pallet", `${who}'s straw pallet with a wool blanket`, x, y, w, h, 0.6, STRAW);
const benches = (x, y, w, h, words) => (w >= h ? [[x + 0.1, y - 0.5, w - 0.2, 0.42], [x + 0.1, y + h + 0.08, w - 0.2, 0.42]] : [[x - 0.5, y + 0.1, 0.42, h - 0.2], [x + w + 0.08, y + 0.1, 0.42, h - 0.2]])
  .map(([a, b, c, d], i) => F(`hall-board-bench-${i + 1}`, "tablebench", words, a, b, c, d, 1.8, OAK, { part: "hall-board" }));
const chairs = (id, words, x, y, w, h) => [F(`${id}-chair-1`, "chair", words, x - 0.65, y + h / 2 - 0.3, 0.6, 0.6, 3, "#6a3e2a", { part: id }), F(`${id}-chair-2`, "chair", words, x + w + 0.05, y + h / 2 - 0.3, 0.6, 0.6, 3, "#6a3e2a", { part: id })];

const PLANS = {
  humble: {
    boxes: [{ id: "block", x: 0, y: 0, w: 9, h: 7 }], S: { x: 1, y: 1, face: "s", door: 2 },
    lobby: { at: [2, 6], out: "s", level: "upper" }, stair: { f: ["h", 7, 3, -1], landing: [2, 7] }, passes: [], murder: null,
    hearth: [3.1, 5.1], table: { x: 6.45, y: 3, w: 0.75, h: 1.9, chairs: "e" }, breach: [3, 6, 3],
    bar: { w: 16, h: 14 },
    yards: [
      { gate: 8, leanTos: [{ id: "stable", rect: [12, 0, 4, 5], door: "w", at: 2 }, { id: "byre", rect: [12, 5, 4, 5], door: "w", at: 8 }] },
      { gate: 9, leanTos: [{ id: "stable", rect: [12, 0, 4, 5], door: "w", at: 2 }, { id: "byre", rect: [2, 10, 5, 4], door: "n", at: 4 }] },
      { gate: 7, leanTos: [{ id: "byre", rect: [12, 0, 4, 5], door: "s", at: 13 }, { id: "stable", rect: [0, 10, 5, 4], door: "n", at: 2 }] }
    ],
    levels: [
      { id: "ground", rooms: [{ id: "vault", purpose: "cellar", kit: "thvault", rect: [1, 1, 7, 5], label: "the vaulted ground floor, the household's store" }], slits: [[8, 3], [6, 0]] },
      { id: "upper", rooms: [{ id: "hall", purpose: "greathall", kit: "thhall", span: 8, best: true, rect: [1, 1, 7, 5], hearth: true, label: "the hall" }], gards: [{ door: [0, 3], seat: [0, 2] }], seats: [[6, 6]], loops: [[8, 2]],
        fit: [
          F("hall-board", "table", "a long board on trestles down the hall, wooden trenchers and horn cups on it", 3.05, 3.55, 3, 0.75, 2.5, BOARD, { surface: "wooden trenchers, horn cups and a loaf"}), ...benches(3.05, 3.55, 3, 0.75, "a plain bench at the long board"),
          F("hall-rushes", "rug", "rushes strewn on the stone floor", 3, 2.05, 3.4, 3.7, 0.05, "#9a8a50"),
          F("hall-settle", "tablebench", "a high-backed settle beside the fire", 5.35, 1.08, 1.55, 0.55, 3, OAK),
          F("hall-water", "barrel", "a water barrel with a dipper", 7.15, 1.1, 0.8, 0.8, 3, "#6b4a2b"),
          F("hall-cupboard", "sideboard", "a plain oak cupboard with the household's pewter", 1.05, 4.35, 0.6, 1.55, 3.5, DARK, { face: "e", surface: "pewter cups and a jug" }),
          F("hall-chest", "chest", "a kist: a long oak chest for the hall's linen and candles", 3.9, 5.42, 1.3, 0.53, 2.5, CHEST, { face: "n" })
        ] },
      { id: "top", rooms: [{ id: "chamber", purpose: "bedroom", kit: "thlord", rect: [1, 1, 7, 5], hearth: true, label: "the lord's chamber" }], gards: [{ door: [0, 4], seat: [0, 5] }], seats: [[4, 6], [8, 3]] },
      { id: "walk", walk: { cap: [1, 1, 2, 2], roof: [3, 1, 5, 5], leads: [[1, 3, 2, 3]], small: [] } }
    ]
  },
  comfortable: {
    boxes: [{ id: "block", x: 0, y: 0, w: 10, h: 7 }, { id: "wing", x: 9, y: 0, w: 4, h: 5 }], S: { x: 7, y: 1, face: "s", door: 8 },
    lobby: { at: [9, 5], out: "e", level: "ground" }, passes: [{ at: [9, 3], from: [8, 3], to: [10, 3], levels: ["upper", "top", "fourth"] }], murder: [9, 5],
    hearth: [2.8, 4.8], kitchen: [2.5, 4.95], table: { x: 1.75, y: 3, w: 0.85, h: 1.9, chairs: "w" }, breach: [2, 6, 3],
    bar: { w: 18, h: 16, walk: "s" },
    yards: [
      { gate: 10, flight: 8, leanTos: [{ id: "bakehouse", rect: [13, 0, 5, 5], door: "s", at: 13 }, { id: "stable", rect: [14, 5, 4, 6], door: "w", at: 8 }, { id: "brewhouse", rect: [14, 11, 4, 4], door: "w", at: 13 }, { id: "byre", rect: [0, 11, 6, 4], door: "n", at: 3 }] },
      { gate: 11, flight: 8, leanTos: [{ id: "bakehouse", rect: [13, 0, 5, 5], door: "s", at: 13 }, { id: "brewhouse", rect: [14, 5, 4, 4], door: "w", at: 7 }, { id: "stable", rect: [14, 9, 4, 6], door: "w", at: 12 }, { id: "byre", rect: [0, 11, 6, 4], door: "n", at: 3 }] },
      { gate: 11, flight: 9, leanTos: [{ id: "bakehouse", rect: [13, 0, 5, 5], door: "s", at: 13 }, { id: "stable", rect: [14, 5, 4, 6], door: "w", at: 8 }, { id: "brewhouse", rect: [14, 11, 4, 4], door: "w", at: 13 }, { id: "byre", rect: [0, 10, 4, 5], door: "e", at: 12 }] }
    ],
    levels: [
      { id: "ground", rooms: [{ id: "kitchen", purpose: "kitchen", cover: "vaulted", kit: "thkitchen", rect: [1, 1, 4, 5], kitchen: true, label: "the vaulted kitchen" },
        { id: "vault", purpose: "cellar", kit: "thvault", rect: [5, 1, 4, 5], label: "the vaulted store at the stair's foot" },
        { id: "pit", purpose: "pit", rect: [10, 1, 2, 3], hatch: [10.05, 1.2], label: "the pit prison, a dark pit sunk between the solid walls" }],
        doors: [["v", 5, 3, "the door between the store and the kitchen"]], slits: [[0, 2], [2, 6], [6, 6]],
        fit: [
          F("kitchen-table", "table", "a scrubbed kitchen work table", 2.3, 3, 1.6, 0.8, 2.5, BOARD, { surface: "a chopping board, kale, onions, a knife and a candle" }),
          F("kitchen-pallet", "pallet", "the cook's straw pallet with a wool blanket, near the fire", 1.05, 5.08, 1.85, 0.85, 0.6, STRAW),
          F("kitchen-dresser", "shelves", "a tall dresser of pewter plates, pots and wooden bowls", 3.2, 5.45, 1.6, 0.5, 6, "#6a4a2e", { face: "n", surface: "pewter plates, pots and wooden bowls" })
        ] },
      { id: "upper", rooms: [{ id: "hall", purpose: "greathall", kit: "thhall", span: 8, best: true, rect: [1, 1, 8, 5], hearth: true, label: "the hall" },
        { id: "closet", purpose: "closet", kit: "thporter", rect: [10, 1, 2, 3], hatch: [10.05, 1.2], label: "the porter's closet in the wing, over the pit prison" }], gards: [{ door: [0, 5], seat: [0, 4] }], seats: [[4, 6], [6, 6]], loops: [[12, 2]],
        fit: [
          F("hall-board", "table", "a long trestle table down the hall, laid with pewter and bread", 3.65, 3.5, 3, 0.8, 2.5, BOARD, { surface: "pewter plates, cups and a loaf" }), ...benches(3.65, 3.5, 3, 0.8, "a long bench at the trestle table"),
          F("hall-rushes", "rug", "rushes and sweet herbs strewn on the flagstones", 2.9, 2.1, 5.4, 3.7, 0.05, "#9a8a50"),
          F("hall-settle", "tablebench", "a high-backed settle beside the fire, a cushion on it", 5.05, 1.08, 1.75, 0.55, 3, OAK),
          F("hall-cupboard", "sideboard", "a plain oak cupboard with the household's pewter", 1.05, 1.05, 1.6, 0.55, 3.5, DARK, { face: "s", surface: "pewter cups and a jug" })
        ] },
      { id: "top", rooms: [{ id: "chamber", purpose: "bedroom", kit: "thlord", rect: [1, 1, 8, 5], hearth: true, label: "the lord's chamber" },
        { id: "closet", purpose: "closet", kit: "thlady", rect: [10, 1, 2, 3], label: "the lady's closet in the wing" }], gards: [{ door: [0, 4], seat: [0, 5] }], seats: [[3, 6], [5, 6]], loops: [[12, 2]],
        fit: [
          F("lord-bed", "bed", "the lord's bed with woollen curtains", 6.75, 4.2, 2.2, 1.75, 5, "#8a5a3a", { head: "e", headAt: "e", face: "n", group: "sleep" }),
          F("lord-nightstand", "nightstand", "a small table by the bed", 6.1, 5.35, 0.55, 0.55, 2.3, "#6e4a2c", { group: "sleep" }),
          F("lord-table", "nightstand", "a small oak table by the fire, a jug and two cups on it", 3.45, 3.1, 0.9, 0.8, 2.5, OAK, { surface: "a jug and two pewter cups" }), ...chairs("lord-table", "a chair drawn up to the fireside table", 3.45, 3.1, 0.9, 0.8),
          F("lord-rug", "rug", "a woven wool rug before the fire", 2.7, 2.9, 2.4, 1.5, 0.05, "#7a3b30"),
          F("lord-press", "wardrobe", "a tall oak press for clothes", 1.05, 5.35, 1.5, 0.6, 6.5, DARK, { face: "n" }),
          F("lord-desk", "desk", "a writing desk with a chair", 1.05, 1.2, 0.65, 1.3, 2.5, OAK, { face: "e", surface: "letters, a seal and an inkwell" }), F("lord-desk-chair-1", "chair", "a chair at the desk", 1.75, 1.6, 0.55, 0.55, 3, "#6a3e2a", { part: "lord-desk" }),
          F("lord-chest", "chest", "the lord's iron-bound chest", 5.2, 1.05, 1.4, 0.6, 2, CHEST, { face: "s" })
        ] },
      { id: "fourth", rooms: [{ id: "west", purpose: "bedroom", kit: "thchild", rect: [1, 1, 4, 5], hearth: true, label: "the children's chamber" },
        { id: "passage", purpose: "corridor", rect: [5, 3, 4, 1], floor: "planks", label: "the boarded passage from the stair to the chambers" },
        { id: "east", purpose: "closet", kit: "thguest", rect: [5, 4, 4, 2], label: "the guest chamber" },
        { id: "press", purpose: "closet", kit: "thpress", rect: [5, 1, 2, 2], label: "the wardrobe off the passage, the chambers' linen press and the way to the garderobe" },
        { id: "closet", purpose: "closet", kit: "thmaid", rect: [10, 1, 2, 3], label: "the maid's closet in the wing" }],
        doors: [["v", 5, 3, "the door between the passage and the children's chamber"], ["h", 4, 7, "the door between the passage and the guest chamber"], ["h", 3, 6, "the door between the passage and the wardrobe"]],
        gards: [{ door: [5, 0], seat: [6, 0] }], seats: [[2, 6], [6, 6]], loops: [[12, 2]],
        fit: [
          F("child-bed-1", "bed", "a small bed for the children", 1.05, 1.05, 1.35, 0.95, 2, "#c9b892", { head: "w", headAt: "w", face: "s" }),
          F("child-bed-2", "bed", "a second small bed for the children", 1.05, 3.02, 1.35, 0.92, 2, "#c9b892", { head: "w", headAt: "w", face: "n" }),
          F("nurse-bed", "bed", "the nurse's bed with a plain wool blanket", 3.1, 5.05, 1.85, 0.9, 2, "#c9b892", { head: "e", headAt: "e", face: "n" }),
          F("child-table", "nightstand", "a little table with a horn book and a wooden horse", 1.05, 4.2, 0.65, 0.65, 2, "#6e4a2c"),
          F("press-shelves", "shelves", "shelves of folded linen, sheets and blankets", 6.03, 1.05, 0.93, 0.45, 6, "#6a4a2e", { face: "s" }),
          F("press-chest", "chest", "a cedar chest of winter coverlets", 5.05, 2.42, 0.85, 0.5, 2, CHEST, { face: "n" }),
          F("child-chest", "chest", "a chest of the children's clothes and toys", 1.05, 5.05, 0.55, 0.85, 2, CHEST, { face: "e" }),
          F("guest-bed", "bed", "a guest's bed with a wool coverlet", 5.05, 4.05, 1.85, 0.92, 2, "#c9b892", { head: "w", headAt: "w", face: "s", group: "sleep" }),
          F("guest-chest", "chest", "a chest for a guest's things", 8.4, 4.1, 0.55, 0.85, 2, CHEST, { face: "w" }),
          F("guest-brazier", "brazier", "an iron brazier of coals for warmth", 8.25, 5.25, 0.6, 0.6, 3, "#2e3033", { glow: "#ff8a20" })
        ] },
      { id: "walk", walk: { cap: [7, 1, 2, 2], roof: [1, 1, 6, 5], leads: [[7, 3, 2, 3]], small: [[10, 1, 2, 3]] } }
    ]
  },
  grand: {
    boxes: [{ id: "block", x: 0, y: 0, w: 10, h: 8 }, { id: "towera", x: -3, y: -1, w: 4, h: 4 }, { id: "towerb", x: 9, y: 5, w: 4, h: 5 }], S: { x: 7, y: 4, face: "s", door: 7 },
    lobby: { at: [8, 7], out: "s", level: "ground" }, murder: [8, 7],
    passes: [{ at: [0, 1], from: [1, 1], to: [-1, 1], levels: ["ground", "upper", "top", "fourth"] }, { at: [9, 6], from: [8, 6], to: [10, 6], levels: ["upper", "top", "fourth"] }],
    hearth: [2.4, 4.8], kitchen: [2.3, 4.9], table: { x: 1.9, y: 2.95, w: 0.85, h: 2.7, chairs: "w" }, breach: [2, 7, 3],
    bar: { w: 19, h: 15, walk: "s", gateTower: true },
    yards: [
      { gate: 10, flight: 6, leanTos: [{ id: "byre", rect: [15, 0, 4, 6], door: "w", at: 3 }, { id: "brewhouse", rect: [15, 6, 4, 4], door: "w", at: 7 }, { id: "bakehouse", rect: [15, 10, 4, 4], door: "w", at: 11 }, { id: "stable", rect: [0, 10, 6, 4], door: "n", at: 3 }] },
      { gate: 8, flight: 6, leanTos: [{ id: "byre", rect: [15, 0, 4, 6], door: "w", at: 3 }, { id: "bakehouse", rect: [15, 6, 4, 4], door: "w", at: 7 }, { id: "brewhouse", rect: [15, 10, 4, 4], door: "w", at: 12 }, { id: "stable", rect: [0, 10, 6, 4], door: "n", at: 3 }] },
      { gate: 9, flight: 6, leanTos: [{ id: "byre", rect: [15, 0, 4, 6], door: "w", at: 2 }, { id: "brewhouse", rect: [15, 6, 4, 4], door: "w", at: 8 }, { id: "bakehouse", rect: [15, 10, 4, 4], door: "w", at: 11 }, { id: "stable", rect: [0, 10, 6, 4], door: "n", at: 2 }] }
    ],
    levels: [
      { id: "ground", rooms: [{ id: "kitchen", purpose: "kitchen", cover: "vaulted", kit: "thkitchen", rect: [1, 1, 4, 6], kitchen: true, label: "the vaulted kitchen" },
        { id: "vault", purpose: "cellar", kit: "thwell", rect: [5, 1, 4, 3], label: "the vaulted store with the tower's well" },
        { id: "stairs", purpose: "corridor", cover: "vaulted", rect: [5, 4, 4, 3], label: "the stair hall at the foot of the spiral" },
        { id: "larder", purpose: "closet", cover: "vaulted", kit: "thlarder", rect: [-2, 0, 2, 2], floor: "stone", label: "the larder in the corner tower, off the kitchen" },
        { id: "pit", purpose: "pit", rect: [10, 6, 2, 3], hatch: [10.05, 7.15], label: "the pit prison, a dark pit sunk between the solid walls" }],
        doors: [["v", 5, 5, "the door between the stair hall and the kitchen"], ["h", 4, 6, "the door between the stair hall and the store"]], slits: [[-3, 1], [3, 7], [9, 2]],
        fit: [
          F("kitchen-table", "table", "a scrubbed kitchen work table", 2.95, 3.4, 1.6, 0.85, 2.5, BOARD, { surface: "a chopping board, kale, onions, a knife and a candle" }),
          F("kitchen-pallet", "pallet", "the cook's straw pallet with a wool blanket, near the fire", 1.05, 2.3, 0.85, 1.85, 0.6, STRAW),
          F("kitchen-dresser", "shelves", "a tall dresser of pewter plates, pots and wooden bowls", 1.05, 6.45, 1.7, 0.5, 6, "#6a4a2e", { face: "n", surface: "pewter plates, pots and wooden bowls" })
        ] },
      { id: "upper", rooms: [{ id: "hall", purpose: "greathall", kit: "thhall", span: 8, best: true, rect: [1, 1, 8, 6], hearth: true, label: "the hall" },
        { id: "closeta", purpose: "closet", kit: "thwithdraw", rect: [-2, 0, 2, 2], label: "the withdrawing closet in the corner tower, off the high end of the hall" },
        { id: "closetb", purpose: "closet", kit: "thporter", rect: [10, 6, 2, 3], hatch: [10.05, 7.15], label: "the porter's closet in the corner tower, over the pit prison" }], gards: [{ door: [0, 6], seat: [0, 5] }], seats: [[3, 7], [5, 7], [9, 2]], loops: [[-3, 1], [9, 8]],
        fit: [
          F("hall-board", "table", "a long trestle table down the hall, laid with pewter and bread", 3.75, 3.75, 3, 0.85, 2.5, BOARD, { surface: "pewter plates, cups and a loaf" }), ...benches(3.75, 3.75, 3, 0.85, "a long bench at the trestle table"),
          F("hall-rushes", "rug", "a woven rug laid on the flagstones under the long table", 3.5, 3, 3.45, 2.4, 0.05, "#8a3b30"),
          F("hall-cupboard", "sideboard", "a carved oak cupboard with the household's silver", 7.05, 1.05, 1.7, 0.55, 3.5, DARK, { face: "s", surface: "silver cups, a ewer and a salt" }),
          F("hall-settle", "tablebench", "a high-backed carved settle beside the fire, a cushion on it", 5.05, 1.08, 1.75, 0.55, 3, OAK),
          F("hall-hanging", "pegs", "a tapestry of a hunting scene hung on the wall behind the high table", 1.02, 3, 0.2, 2.4, 7, "#6a4a5a", { face: "e" })
        ] },
      { id: "top", rooms: [{ id: "chamber", purpose: "bedroom", kit: "thlord", rect: [1, 1, 8, 6], hearth: true, label: "the lord's chamber" },
        { id: "closeta", purpose: "closet", kit: "thlady", rect: [-2, 0, 2, 2], label: "the lady's closet in the corner tower" },
        { id: "closetb", purpose: "closet", kit: "thstrong", rect: [10, 6, 2, 3], label: "the strongroom in the corner tower" }], gards: [{ door: [0, 4], seat: [0, 3] }], seats: [[3, 7], [6, 7]], loops: [[-3, 1], [12, 7]],
        fit: [
          F("lord-bed", "bed", "the lord's great curtained bed hung with embroidered hangings", 6.9, 1.1, 2, 2.3, 6, "#8a3b30", { head: "n", headAt: "n", face: "w", group: "sleep" }),
          F("lord-nightstand", "nightstand", "a small table by the bed", 6.2, 1.1, 0.6, 0.6, 2.3, "#6e4a2c", { group: "sleep" }),
          F("lord-table", "nightstand", "a carved table by the fire, a silver jug and two cups on it", 3.5, 3.2, 0.95, 0.9, 2.5, OAK, { surface: "a silver jug and two cups" }), ...chairs("lord-table", "a carved chair with a cushion at the fireside table", 3.5, 3.2, 0.95, 0.9),
          F("lord-rug", "rug", "a thick woven rug before the fire", 2.55, 2.95, 2.9, 1.8, 0.05, "#8a3b30"),
          F("lord-press", "wardrobe", "a tall carved oak press for clothes", 4.1, 6.35, 1.7, 0.6, 6.5, DARK, { face: "n" }),
          F("lord-desk", "desk", "a writing desk with a chair", 1.05, 5.1, 0.7, 1.4, 2.5, OAK, { face: "e", surface: "letters, a seal and an inkwell" }), F("lord-desk-chair-1", "chair", "a chair at the desk", 1.8, 5.5, 0.6, 0.6, 3, "#6a3e2a", { part: "lord-desk" }),
          F("lord-chest", "chest", "the lord's iron-bound chest", 1.05, 2.15, 0.6, 1.4, 2, CHEST, { face: "e" }),
          F("lord-hanging", "pegs", "a tapestry hung on the wall", 6.78, 4.1, 0.2, 1.8, 6, "#6a4a5a", { face: "w" })
        ] },
      { id: "fourth", rooms: [{ id: "west", purpose: "bedroom", kit: "thchild", rect: [1, 1, 4, 6], hearth: true, label: "the children's chamber" },
        { id: "passage", purpose: "corridor", rect: [5, 6, 4, 1], floor: "planks", label: "the boarded passage from the stair to the chambers" },
        { id: "east", purpose: "bedroom", kit: "thguest", rect: [5, 1, 4, 5], label: "the guest chamber" },
        { id: "closeta", purpose: "closet", kit: "thnurse", rect: [-2, 0, 2, 2], label: "the nurse's closet in the corner tower, off the children's chamber" },
        { id: "closetb", purpose: "closet", kit: "thmaid", rect: [10, 6, 2, 3], label: "the maid's closet in the other corner tower" }],
        doors: [["v", 5, 6, "the door between the passage and the children's chamber"], ["h", 6, 6, "the door between the passage and the guest chamber"]],
        gards: [{ door: [7, 0], seat: [8, 0] }], seats: [[2, 7], [9, 3]], loops: [[-3, 1], [12, 7]],
        fit: [
          F("child-bed-1", "bed", "a small bed for the children", 1.05, 2.9, 1.9, 1, 2, "#c9b892", { head: "w", headAt: "w", face: "s" }),
          F("child-bed-2", "bed", "a second small bed for the children", 1.05, 4.95, 1.9, 1, 2, "#c9b892", { head: "w", headAt: "w", face: "n" }),
          F("child-table", "nightstand", "a little table with a horn book and a wooden horse", 4.25, 3.1, 0.7, 0.7, 2, "#6e4a2c"),
          F("child-chest", "chest", "a chest of the children's clothes and toys", 4.4, 4.1, 0.55, 0.85, 2, CHEST, { face: "w" }),
          F("guest-bed", "bed", "a guest's bed with a wool coverlet", 5.05, 1.05, 1.3, 2, 2, "#c9b892", { head: "n", headAt: "n", face: "e", group: "sleep" }),
          F("guest-nightstand", "nightstand", "a small table by the bed", 6.4, 1.05, 0.55, 0.55, 2.3, "#6e4a2c", { group: "sleep" }),
          F("guest-press", "wardrobe", "a plain oak press for clothes", 8.35, 1.05, 0.6, 1.4, 6, DARK, { face: "w" }),
          F("guest-chest", "chest", "a chest for a guest's things", 5.05, 3.7, 0.55, 0.95, 2, CHEST, { face: "e" }),
          F("guest-brazier", "brazier", "an iron brazier of coals for warmth", 5.15, 5.2, 0.6, 0.6, 3, "#2e3033", { glow: "#ff8a20" })
        ] },
      { id: "walk", walk: { cap: [7, 4, 2, 2], roof: [1, 1, 6, 6], leads: [[7, 1, 2, 3], [7, 6, 2, 1]], small: [[-2, 0, 2, 2], [10, 6, 2, 3]] } }
    ]
  }
};

/** The lean-tos of the yard by id: the room's purpose and kit, its words by means, and its label. */
export const LEANTOS = {
  stable: { cls: "farmwork", purpose: "stable", kit: "thstable", label: "the stable", words: { humble: "timber stable lean-to", comfortable: "stone stable lean-to", grand: "stone stable lean-to" } },
  byre: { cls: "farmwork", purpose: "byre", kit: "thbyre", label: "the byre", words: { humble: "timber byre lean-to", comfortable: "stone byre lean-to", grand: "stone byre lean-to" } },
  brewhouse: { cls: "trade", purpose: "brewhouse", kit: "thbrew", label: "the brewhouse", words: { humble: "brewhouse lean-to", comfortable: "stone brewhouse lean-to", grand: "stone brewhouse lean-to" } },
  bakehouse: { cls: "trade", purpose: "bakehouse", kit: "thbake", label: "the bakehouse", words: { humble: "bakehouse lean-to", comfortable: "stone bakehouse lean-to", grand: "stone bakehouse lean-to" } }
};

/* ---------- the shell ---------- */
/** A keep from a brief: the tower, its yard wall and gate, its lean-tos, every level laid out with walls and openings, the pieces the
    layout places by hand (the spiral, the hearths and the stack, the high table, the window seats, the garderobes), then furnished.
    `words`: { name, kind, condition } from brief.mjs. Returns the place before its yard is dressed. */
export function keepShell(brief, { words }) {
  if (brief.size === "medium") return greatTowerShell(brief, { words });
  /* TODO (design doc, "keeps": the palace keep is a later job): a large keep is built as the small tower house of its means */
  const P = PLANS[brief.means] ?? PLANS.comfortable, W = KEEP_WORDS[brief.means] ?? KEEP_WORDS.comfortable;
  const yardNo = (Math.max(1, brief.seed) - 1) % P.yards.length, Yd = P.yards[yardNo], ruin = ["crumbling", "fallen"].includes(brief.condition);
  /* where the tower's frame sits on the map: the yard wall's corner KEEP_EDGE squares in, past whatever stands out north or west of it (a
     corner tower, the chimney stack) */
  const west = Math.max(0, ...P.boxes.map(b => -b.x)), north = Math.max(1, ...P.boxes.map(b => -b.y)), south = P.bar.gateTower ? 1 : 0;
  const ox = KEEP_EDGE + west, oy = KEEP_EDGE + north, cols = ox + P.bar.w + KEEP_EDGE, rows = oy + P.bar.h + south + KEEP_EDGE;
  const T = (x, y) => [x + ox, y + oy], TR = (x, y, w, h) => ({ x: x + ox, y: y + oy, w, h });
  /* the tower's squares: the outline, the insides (each box less its ring), and the ring (the outline less the insides) */
  const outline = new Set(), inside = new Set();
  for (const b of P.boxes) for (let x = b.x; x < b.x + b.w; x++) for (let y = b.y; y < b.y + b.h; y++) { outline.add(k2(x, y)); if (x > b.x && x < b.x + b.w - 1 && y > b.y && y < b.y + b.h - 1) inside.add(k2(x, y)); }
  const ring = [...outline].filter(k => !inside.has(k)).map(k => k.split(",").map(Number));
  const S = P.S;
  const levels = ruin ? [P.levels[0]] : P.levels, ids = levels.map(L => L.id), top = levels[levels.length - 1];
  /* the stack: over every hearth on the north wall, outside it, as wide as the fires' common stretch allows */
  const spans = [P.hearth, ...(P.kitchen ? [P.kitchen] : [])];
  const c0 = Math.max(...spans.map(s => s[0])), c1 = Math.min(...spans.map(s => s[1])), cm = (c0 + c1) / 2, cw = Math.max(1.2, Math.min(2.2, c1 - c0));
  const stackBox = { x: r3(cm - cw / 2), y: -0.9, w: r3(cw), h: 1 };
  const floors = [], stairs = [];
  /* the yard wall's frame on the map: its outside corner at the tower's (0, 0) */
  const BAR = { x: 0, y: 0, w: P.bar.w, h: P.bar.h };
  const gx = Yd.gate, gateBox = P.bar.gateTower ? { x: gx - 1, y: BAR.h - 2, w: 4, h: 3 } : null;
  const leanTos = Yd.leanTos.map(l => ({ ...l, ...LEANTOS[l.id], R: { x: l.rect[0], y: l.rect[1], w: l.rect[2], h: l.rect[3] } }));

  for (const L of levels) {
    const elev = ELEV[L.id] ?? 10 * levels.indexOf(L), ground = elev === 0, rooms = [], openings = [], pieces = [], roofs = [];
    const name = L.walk ? KEEP_LEVELS.walk : KEEP_LEVELS[L.id] ?? L.id;
    const room = (id, purpose, R, label, extra = {}) => { const q = { id: `tower-${id}`, purpose, zone: ZONE[purpose] ?? "private", label, ...R, floor: FLOOR[purpose] ?? "stone", bld: "tower", ...(IN_WALL.has(purpose) ? { inWall: true } : {}), ...extra }; rooms.push(q); return q; };
    const op = (kind, o, l, t, extra = {}) => openings.push({ kind, ...(o === "h" ? { a: T(t, l), b: T(t + 1, l) } : { a: T(l, t), b: T(l, t + 1) }), ...extra });
    /* a one-square opening on side `d` of square (x, y) */
    const face = (kind, x, y, d, extra = {}) => d === "n" ? op(kind, "h", y, x, extra) : d === "s" ? op(kind, "h", y + 1, x, extra) : d === "w" ? op(kind, "v", x, y, extra) : op(kind, "v", x + 1, y, extra);
    const used = new Set();   /* ring squares made into something */
    if (L.walk) {
      /* ---- the top: the walk on the wall's thickness all round, the caphouse over the stair, the roof inside the walk ---- */
      const cap = { x: L.walk.cap[0], y: L.walk.cap[1], w: L.walk.cap[2], h: L.walk.cap[3] }, roofR = { x: L.walk.roof[0], y: L.walk.roof[1], w: L.walk.roof[2], h: L.walk.roof[3] };
      for (const R of decompose(ring.map(p => k2(...p)))) room(`walk-${R.x}-${R.y}`, "thwalk", TR(R.x, R.y, R.w, R.h), `the wall walk round the top of the tower: ${W.stone} flags on the wall's thickness behind a crenellated parapet`, { open: true });
      for (const [i, l] of L.walk.leads.entries()) room(`leads-${i + 1}`, "thwalk", TR(...l), `the leads: a flat stretch of ${W.stone} flags inside the walk, beside the caphouse`, { open: true });
      room("caphouse", "caphouse", TR(cap.x, cap.y, cap.w, cap.h), `the caphouse: a little stone room with its own roof over the head of the spiral stair`);
      op("door", "h", S.y + SPIRAL, S.door, { label: "the caphouse's stout door out onto the leads and the wall walk", bld: "tower", spiral: true });
      roofs.push({ ...TR(roofR.x, roofR.y, roofR.w, roofR.h), label: `the tower's own steep gabled roof of ${W.roof}, inside the wall walk, its ridge along the tower`, below: 0, bld: "tower", form: "gable", ridge: roofR.w >= roofR.h ? "x" : "y", own: true });
      /* (Fable on the first painted tower house: two squares wide, a gable's two flat strips read as a pair of cellar hatches; four slopes read as a roof) */
      for (const s of L.walk.small) roofs.push({ ...TR(...s), label: `the little hipped roof of ${W.roof} over the ${brief.means === "grand" ? "corner tower" : "wing"}, inside the walk`, below: 0, bld: "tower", form: "hip", own: true });
      pieces.push({ id: `tower-stack-${L.id}`, kind: "chimney", label: "the head of the tower's chimney stack, rising above the parapet", ...TR(stackBox.x, stackBox.y, stackBox.w, stackBox.h), z: 14, color: STACK[brief.means], keep: true });
    } else {
      /* ---- an enclosed level: its rooms inside, the ring's features, then the ring's solid stone ---- */
      for (const r of L.rooms) room(r.id, r.purpose, TR(...r.rect), r.label, { ...(r.kit ? { kit: r.kit } : {}), ...(r.floor ? { floor: r.floor } : {}), ...entryFacts(r, brief.means) });
      for (const [o, l, t, label] of L.doors ?? []) op("door", o, l, t, { label, bld: "tower" });
      /* the spiral's own walls and its door on every level (the stair is a closed turret within the block; wallsOf lays the walls) */
      op("door", "h", S.y + SPIRAL, S.door, { label: "the door of the spiral stair", bld: "tower", spiral: true });
      const roomAt = (x, y) => L.rooms.find(r => inR({ x: r.rect[0], y: r.rect[1], w: r.rect[2], h: r.rect[3] }, x, y));
      /* the way in: the lobby, its door out and the yett in */
      if (P.lobby.level === L.id || (ruin && P.lobby.level === "ground")) {
        const [x, y] = P.lobby.at, d = P.lobby.out, back = { n: "s", s: "n", w: "e", e: "w" }[d];
        room("lobby", "lobby", TR(x, y, 1, 1), "the entrance lobby in the thickness of the wall");
        face("door", x, y, d, { front: true, label: brief.means === "humble" ? "the tower's one door, heavy oak boarded with iron, at the head of the timber stair" : brief.means === "grand" ? "the tower's door, studded oak under a carved stone lintel, in the angle of the corner tower" : "the tower's iron-studded oak door in the angle of the wing", bld: "tower" });
        face("portcullis", x, y, back, { label: "the yett: a hinged iron grille swung back against the wall", bld: "tower", yett: true, open: true });
        used.add(k2(x, y));
      }
      if (P.murder && L.id === "upper") {
        const [x, y] = P.murder, back = { n: "s", s: "n", w: "e", e: "w" }[P.lobby.out];
        room("murder", "murderhole", TR(x, y, 1, 1), "the murder hole: a recess in the wall over the entrance lobby");
        face("door", x, y, back, { label: "a low door into the murder hole's recess", bld: "tower" });
        pieces.push({ id: "tower-murder-grate", kind: "grate", label: "the murder hole: an iron grate in the floor over the entrance lobby below", ...TR(x + 0.15, y + 0.15, 0.7, 0.7), z: 0.1, color: "#3a3a3c", keep: true });
        used.add(k2(x, y));
      }
      for (const ps of P.passes.filter(q => q.levels.includes(L.id))) {
        const [x, y] = ps.at, toBlock = sideTo(ps.at, ps.from), toWing = sideTo(ps.at, ps.to), wr = roomAt(...ps.to);
        room(`pass-${x}-${y}`, "wallpass", TR(x, y, 1, 1), "the passage through the wall");
        face("gap", x, y, toBlock, { label: "the open end of the passage through the wall", bld: "tower" });
        face("door", x, y, toWing, { label: `the door into ${wr?.label ?? "the wing"}`, bld: "tower" });
        used.add(k2(x, y));
      }
      /* the hatch over the pit, and the pit's own hatch seen from below */
      const pit = L.rooms.find(r => r.purpose === "pit");
      /* (a ruin's floors above are gone: the pit lies open, its rope rotted, and stays as it is through the wreck) */
      /* (0.11.1, review 10: a ruin's open mouth was drawn as a hatch's slab lying on the pit's floor) */
      if (pit && !ruin) pieces.push({ id: "tower-pit-hatch", kind: "trapdoor", label: "the hatch high overhead in the pit's vault, a ladder let down from it", ...TR(...pit.hatch, 0.9, 0.9), z: 0.1, color: "#3a3028", keep: true, entry: true });
      /* (the same look: an empty pit read as an unfinished hole) a prisoner's straw at the end away from the hatch */
      if (pit && !ruin) { const [x, y, w, h] = pit.rect, low = pit.hatch[1] < y + h / 2, sy = low ? y + h - 0.95 : y + 0.05;
        pieces.push({ id: "tower-pit-straw", kind: "sack", label: "a heap of loose straw to lie on", ...TR(x + 0.1, sy, 1.7, 0.9), z: 0.6, color: "#a08438", keep: true });
        /* (Rhea, 2026-12-22: "There is a room completely blocked in with no way of accessing it": the picture must say how one gets in) the
           ladder let down from the hatch, from under it along the free wall, clear of the straw */
        pieces.push({ id: "tower-pit-ladder", kind: "ladder", label: "a stout wooden ladder of two rails and round rungs, leaning up to the room above", ...TR(pit.hatch[0] + 0.17, low ? y + 0.12 : y + 1.28, 0.66, 1.6), z: 7, face: pit.hatch[1] + 0.45 < (low ? y + 0.92 : y + 2.08) ? "s" : "n", color: "#a9783f", keep: true }); }
      const over = L.rooms.find(r => r.kit === "thporter" && r.hatch);
      if (over) pieces.push({ id: "tower-pit-trap", kind: "trapdoor", label: "the trapdoor over the pit prison, an iron-bound hatch with a ring bolt", ...TR(...over.hatch, 0.9, 0.9), z: 0.1, color: "#5a3c22", keep: true, over: { floor: "ground", room: "the pit prison" } });
      /* the hearths, one over the other on the north wall, each with its stack below and above (the stack on every level) */
      for (const r of L.rooms.filter(q => q.hearth || q.kitchen)) {
        const [h0, h1] = r.kitchen ? P.kitchen : P.hearth, R = TR(h0, r.rect[1], h1 - h0, 0.85), big = r.kitchen || r.purpose === "greathall";
        pieces.push({ id: `${r.kit}-hearth`, kind: "hearth", label: hearthWords(r, brief.means), ...R, z: big ? 5 : 4, color: "#8a847a", face: "s", glow: "#ff8a20", keep: true });
      }
      pieces.push({ id: `tower-stack-${L.id}`, kind: "chimney", label: ground ? "the foot of the tower's chimney stack, built up against the outside of the north wall" : "the tower's chimney stack, built up the outside of the north wall", ...TR(stackBox.x, stackBox.y, stackBox.w, stackBox.h), z: 12 + elev, color: STACK[brief.means], keep: true });
      /* the furniture whose place is planned */
      if (!ruin) for (const q of L.fit ?? []) pieces.push({ ...q, ...TR(q.x, q.y, q.w, q.h), keep: true, ...(/^hall-(board|chest)/.test(q.id) && brief.means === "humble" ? { group: "board" } : {}) });
      /* the high table across the hall's high end, the lord's chair behind it */
      const hall = L.rooms.find(r => r.purpose === "greathall"); if (hall) pieces.push(...tablePieces(P.table, hall, brief.means, TR));
      /* the ring's features, each on its planned wall square: garderobes, window seats, the small windows and the ground's slits */
      const outerOf = (x, y) => { for (const d of ["n", "s", "w", "e"]) { const [dx, dy] = DIRS[d], ix = x - dx, iy = y - dy;
          if (inside.has(k2(ix, iy)) && !outline.has(k2(x + dx, y + dy))) return { d, s: [ix, iy] }; } return null; };
      const BACK = { n: "s", s: "n", w: "e", e: "w" };
      for (const { door: [x, y], seat: [x2, y2] } of L.gards ?? []) {
        const { d, s } = outerOf(x, y), rid = roomAt(...s).id, R = { x: Math.min(x, x2), y: Math.min(y, y2), w: Math.abs(x - x2) + 1, h: Math.abs(y - y2) + 1 };
        room(`garderobe-${rid}`, "garderobe", TR(R.x, R.y, R.w, R.h), `the garderobe off ${roomLabel(L, rid)}`);
        face("door", x, y, BACK[d], { label: `the door of the garderobe off ${roomLabel(L, rid)}`, bld: "tower" });
        const [dx, dy] = [x2 - x, y2 - y];
        pieces.push({ id: `tower-garderobe-${rid}`, kind: "garderobe", label: brief.means === "grand" ? "a garderobe: a stone seat with a carved oak lid over a chute through the wall" : "a garderobe: a stone seat with a wooden lid over a chute through the wall", ...TR(x2 + 0.1, y2 + 0.1, 0.8, 0.8), z: 3, color: "#8a847a", face: dx > 0 ? "w" : dx < 0 ? "e" : dy > 0 ? "n" : "s", keep: true });
        used.add(k2(x, y)); used.add(k2(x2, y2));
      }
      for (const [x, y] of L.seats ?? []) {
        const { d, s } = outerOf(x, y), rid = roomAt(...s).id, id = `seat-${x}-${y}`;
        room(id, "embrasure", TR(x, y, 1, 1), `the window seat off ${roomLabel(L, rid)}`);
        face("gap", x, y, BACK[d], { label: "the open side of the window seat's recess", bld: "tower" });
        face("window", x, y, d, { label: brief.means === "humble" ? "a small leaded window with wooden shutters at the end of the window seat" : brief.means === "grand" ? "a glazed window with leaded panes at the end of the window seat" : "a half-glazed window with shutters at the end of the window seat", bld: "tower" });
        const ns = d === "n" || d === "s";
        for (const [k, sd] of [[1, 0], [2, 1]]) pieces.push({ id: `tower-${id}-${k}`, kind: "windowseat", label: brief.means === "humble" ? "a plain stone bench along the side of the window recess" : "a stone window seat with a cushion along the side of the recess", ...TR(ns ? x + (sd ? 0.68 : 0.04) : x + 0.1, ns ? y + 0.1 : y + (sd ? 0.68 : 0.04), ns ? 0.28 : 0.8, ns ? 0.8 : 0.28), z: 1.5, color: "#8a847a", keep: true });
        used.add(k2(x, y));
      }
      /* a ruin: two or three squares of the block's long wall toward the yard fallen to the footing, the way in */
      if (ruin) { const [bx, by, n] = P.breach, line = "a breach in the tower's wall, its stones fallen to the footing";
        room("breach", "wallpass", TR(bx, by, n, 1), "a breach broken through the tower's wall to the footing, heaped with fallen stone", { floor: "earth" });
        for (let i = 0; i < n; i++) { for (const d of ["s", "n"]) face("gap", bx + i, by, d, { broken: true, label: line, bld: "tower", keepBreach: true }); used.add(k2(bx + i, by)); }
        /* 0.11.1 (bug check, 6: a ruin's pit was still a room with no way in, its ladder rotted and its hatch gone with the floor above): where
           the door over it goes through the wall, the wall between it and the next room has fallen through */
        for (const ps of P.passes) { const pt = L.rooms.find(r => r.purpose === "pit"), [x, y] = ps.at; if (!pt || roomAt(...ps.to) !== pt) continue;
          room("pitgap", "wallpass", TR(x, y, 1, 1), "a gap fallen through the thick wall into the pit prison, heaped with fallen stone", { floor: "earth" });
          for (const to of [ps.from, ps.to]) face("gap", x, y, sideTo(ps.at, to), { broken: true, label: "a gap fallen through the wall into the pit prison, its stones on the ground", bld: "tower", keepBreach: true });
          used.add(k2(x, y)); } }
      /* a closet's small window straight through the wall; the ground's arrow slits the same, narrow (each takes the run of three wall squares
         along its face, the window mid-run: the square it runs through stays in the wall's solid run, so both its faces are walls) */
      const runOf = new Set(), loopRuns = [];
      for (const [x, y, slit] of [...(L.loops ?? []).map(p => [...p, false]), ...(L.slits ?? []).map(p => [...p, true])]) {
        const { d } = outerOf(x, y), run = d === "n" || d === "s" ? [[x - 1, y], [x, y], [x + 1, y]] : [[x, y - 1], [x, y], [x, y + 1]], ks = run.map(p => k2(...p));
        if (ks.some(k => used.has(k))) { if (!ruin) throw new Error(`A keep's window at ${x},${y} has no wall of its own.`); continue; }   /* (a ruin's breach took its wall) */
        for (const k of ks) runOf.add(k); loopRuns.push(boxOfSet(new Set(ks)));
        const extra = slit ? { slit: true, label: "a narrow slit window splayed through the thick wall", bld: "tower" } : { label: "a small window deep in the thick wall", bld: "tower" };
        face("window", x, y, d, extra); face("window", x, y, BACK[d], { ...extra, inner: true });
      }
      /* the ring's solid stone: what is left of it */
      for (const R of [...loopRuns, ...decompose(ring.map(p => k2(...p)).filter(k => !used.has(k) && !runOf.has(k)))]) room(`wall-${R.x}-${R.y}`, "wallstone", TR(R.x, R.y, R.w, R.h), `the tower's ${W.stone} wall, five feet thick, solid stone`, { solid: true, floor: "walltop" });
    }
    /* ---- the yard wall, its gate and its walk; the lean-tos; the humble tower's timber stair ---- */
    yardLevel({ L, elev, ground, rooms, openings, pieces, roofs, P, W, brief, BAR, outline, gx, gateBox, leanTos, TR, T, stairs, ruin, flightX: Yd.flight });
    floors.push({ id: L.id, name, elev, height: 10, outside: ground ? "yard" : "below", rooms, walls: wallsOf(rooms, { outline, BAR, ox, oy, pieces, spiral: L.walk ? null : S, thin: ground ? (P.bar.walk ? "nwe" : "nwes") : "" }), openings, pieces, lights: [], ...(roofs.length ? { roofs } : {}) });
  }
  /* the spiral: the same squares on every level, its foot in the vault and its head in the caphouse; a ruin's is a stump */
  if (!ruin) {
    const sp = spiralStair({ x: S.x + ox, y: S.y + oy, face: S.face }, ids, { id: "stair-spiral" });
    stairs.push(...sp.stairs.map(s => ({ ...s, bld: "tower" })));
    for (const f of floors) { const q = { ...sp.pieces[f.id], bld: "tower", walled: true };
      if (f.id === top.id) q.label = "the head of the spiral stair inside the caphouse, a low stone kerb round its well";
      if (f.id === "ground" && P.lobby.level !== "ground") q.entry = true;   /* humble: the store is reached only down the spiral */
      f.pieces.push(q); }
  } else floors[0].pieces.push({ id: "stair-spiral-stump", kind: "spiral", label: "the stump of the stone spiral stair, its upper turns fallen into the vault", x: S.x + ox + 0.04, y: S.y + oy + 0.04, w: SPIRAL - 0.08, h: SPIRAL - 0.08, z: 2, color: "#8a847a", face: S.face, spiral: true, walled: true, fallen: true, keep: true, bld: "tower" });
  const tbox = boxOfSet(outline);
  const buildings = [{ id: "tower", type: "keep", cls: "strong", kind: W.tower, box: TR(tbox.x, tbox.y, tbox.w, tbox.h), floors: floors.filter(f => f.rooms.some(r => r.bld === "tower")).map(f => f.id), main: true },
    ...(gateBox ? [{ id: "gate", type: "gatehouse", cls: "strong", kind: `small gate tower of ${W.stone}`, box: TR(gateBox.x, gateBox.y, gateBox.w, gateBox.h), floors: floors.filter(f => f.rooms.some(r => r.bld === "gate")).map(f => f.id), main: false }] : []),
    ...leanTos.map(l => ({ id: l.id, type: l.id, cls: l.cls, kind: l.words[brief.means], box: TR(l.R.x, l.R.y, l.R.w, l.R.h), floors: ["ground"], main: false }))];
  const shell = { schema: 2, site: "keep", keep: { bar: TR(0, 0, BAR.w, BAR.h), yard: TR(0, 0, BAR.w, BAR.h - (P.bar.walk ? 1 : 0)), tower: buildings[0].box, stone: W.stone, layout: { yard: yardNo, turn: "" } },
    id: `brief-keep-small-${brief.means}-${brief.seed}`, name: words.name, kind: words.kind, condition: words.condition, cols, rows, brief, buildings, stairs,
    yard: { ground: "grass", paths: [] }, floors };
  /* furnished whole (each room's kit; the shell's own pieces stand for their steps), then every piece and light given its building */
  /* (furnished as the small one's id, so a medium or large keep, the small tower house for now, is the same layout; then its own id) */
  const own = new Set(floors[0].pieces.map(p => p.id));
  const place = furnish(shell, { seed: brief.seed }); place.id = `brief-keep-${brief.size}-${brief.means}-${brief.seed}`;
  /* (the tower's well outlasts the tower) */
  if (ruin) asTheTwin(place, own, [TR(P.breach[0], P.breach[1], P.breach[2], 1), ...place.floors[0].rooms.filter(r => r.id === "tower-pitgap")]);
  if (ruin) for (const p of place.floors[0].pieces.filter(q => q.kind === "oven")) p.fallen = true;   /* (stone outlasts the bakehouse: ruinKeep gives it its words) */
  if (ruin) for (const p of place.floors[0].pieces.filter(q => q.kind === "wellhead")) { p.fallen = true; p.label = "the tower's old well, its stone ring cracked and half choked with fallen stone"; }
  giveBuildings(place);
  place.yard.paths = keepPaths(place);
  return place;
}

/** Every piece and light given the building it stands in. */
export function giveBuildings(place) {
  for (const f of place.floors) {
    const bldAt = p => { const cx = p.x + (p.w ?? 0) / 2, cy = p.y + (p.h ?? 0) / 2; return f.rooms.find(r => r.bld && cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h)?.bld; };
    for (const p of f.pieces) if (p.bld == null) { const b = p.kind === "chimney" ? "tower" : bldAt(p); if (b) p.bld = b; }
    for (const l of f.lights) { const p = f.pieces.find(q => q.id === l.fixture); if (p?.bld) l.bld = p.bld; }
  }
}

/* the rooms' zones and floors by purpose (brief.mjs ROOMS holds the same, for its checks) */
/* 0.12.0: the rooms cut into a thick wall: each carries `inWall`, so the wall round it still counts as whole */
export const IN_WALL = new Set(["embrasure", "murderhole", "wallpass", "garderobe", "lobby"]);
const ZONE = { greathall: "public", kitchen: "service", cellar: "service", corridor: "corridor", bedroom: "private", closet: "private", pit: "private", wallstone: "wall", embrasure: "wall", murderhole: "wall", wallpass: "corridor", garderobe: "private", lobby: "public", thwalk: "wall", caphouse: "wall", stairhead: "wall", gate: "public", gatechamber: "public", walk: "wall", stable: "public", byre: "public", brewhouse: "public", bakehouse: "public", smithy: "public" };
const FLOOR = { greathall: "stone", kitchen: "stone", cellar: "stone", corridor: "stone", bedroom: "planks", closet: "planks", pit: "earth", wallstone: "walltop", stairhead: "planks", gatechamber: "planks", stable: "earth", byre: "earth", brewhouse: "stone", bakehouse: "stone", smithy: "earth" };
const STACK = { humble: "#80776a", comfortable: "#85837d", grand: "#9a9284" };   /* (the chimney stack, of the tower's stone) */
const TABLE_WORDS = { humble: "the high table: a board on trestles across the high end, a pewter cup and a candlestick on it", comfortable: "the high table across the high end, laid with a linen cloth, pewter cups and a candlestick", grand: "the high table across the high end, laid with a white cloth, silver cups and candlesticks" };
/** The hall's high end: the dais, the high table `t` across it and the lord's chair behind it, in the hall `hall` ({ rect }). */
export function tablePieces(t, hall, means, TR) {
  const out = [], cx = t.chairs === "e" ? t.x + t.w + 0.05 : t.x - 0.7;
    out.push({ id: "dais", kind: "dais", label: means === "humble" ? "a low step of boards across the high end of the hall" : `the dais across the high end of the hall, a step up of ${means === "grand" ? "dressed" : "worn"} stone`, ...TR(t.chairs === "e" ? t.x - 0.3 : hall.rect[0], t.y - 0.4, t.chairs === "e" ? hall.rect[0] + hall.rect[2] - t.x + 0.3 : t.x + t.w + 0.3 - hall.rect[0], t.h + 0.8), z: 0.5, color: "#8a847a", keep: true });
    out.push({ id: "high-table", kind: "table", label: TABLE_WORDS[means], ...TR(t.x, t.y, t.w, t.h), z: 3, color: "#7a5434", face: t.chairs === "e" ? "w" : "e", keep: true, ...(means === "humble" ? { group: "board" } : {}) });
    const n = means === "humble" ? 1 : Math.max(2, Math.floor(t.h / 0.75));
    if (means === "humble") out.push({ id: "high-bench", kind: "tablebench", label: "a plain bench behind the high table", ...TR(cx + 0.05, t.y + 0.85, 0.5, t.h - 0.95), z: 1.8, color: "#7a5434", part: "high-table", group: "board", keep: true });
    for (let i = 0; i < n; i++) out.push({ id: `high-chair-${i + 1}`, kind: "chair", label: i === Math.floor((n - 1) / 2) ? (means === "grand" ? "the lord's great carved chair at the high table" : means === "humble" ? "the lord's plain oak chair at the high table" : "the lord's high-backed chair at the high table") : means === "humble" ? "a stool at the high table" : "a chair at the high table", ...TR(cx, t.y + 0.1 + i * (t.h - 0.2) / n, 0.6, Math.min(0.6, (t.h - 0.2) / n - 0.05)), z: 3, color: "#6a3e2a", part: "high-table", face: t.chairs === "e" ? "w" : "e", keep: true, ...(means === "humble" ? { group: "board" } : {}) });
  return out;
}
export function hearthWords(r, means) {
  if (r.kitchen) return means === "grand" ? "the kitchen's great arched fireplace with a spit, a crane and a great pot on its hook" : "the kitchen's great fireplace with a spit and a pot on its hook";
  if (r.purpose === "greathall") return means === "humble" ? "a great plain stone fireplace with a log fire, an iron pot hung over it on a crane" : means === "grand" ? "a great carved stone fireplace with a log fire" : "a great stone fireplace with a moulded lintel, a log fire in it";
  return means === "grand" ? "a carved stone fireplace with a log fire" : "a stone fireplace with a small log fire";
}
/* (a recess off a bedchamber says only "the chamber": the critic reads "guest" or "children" in a room's name as a room slept in) */
const roomLabel = (L, rid) => { const l = L.rooms.find(r => r.id === rid)?.label ?? "the room"; return /guest|children/.test(l) ? "the chamber" : l; };
const sideTo = ([x, y], [tx, ty]) => (tx > x ? "e" : tx < x ? "w" : ty > y ? "s" : "n");
/** A set of squares ("x,y") as rectangles: rows of two or more first, what is left in columns. */
export function decompose(keys) {
  const left = new Set(keys), out = [], pts = [...left].map(k => k.split(",").map(Number)).sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  for (const [x, y] of pts) { if (!left.has(k2(x, y)) || left.has(k2(x - 1, y))) continue; let w = 1; while (left.has(k2(x + w, y))) w++; if (w < 2) continue; for (let i = 0; i < w; i++) left.delete(k2(x + i, y)); out.push({ x, y, w, h: 1 }); }
  for (const [x, y] of pts) { if (!left.has(k2(x, y)) || left.has(k2(x, y - 1))) continue; let h = 1; while (left.has(k2(x, y + h))) h++; for (let i = 0; i < h; i++) left.delete(k2(x, y + i)); out.push({ x, y, w: 1, h }); }
  return out;
}
const boxOfSet = set => { const ps = [...set].map(k => k.split(",").map(Number)), xs = ps.map(p => p[0]), ys = ps.map(p => p[1]);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs) + 1, h: Math.max(...ys) - Math.min(...ys) + 1 }; };

/* ---------- the yard wall, the gate, the lean-tos ---------- */
export function yardLevel(o) {
  const { L, elev, ground, rooms, openings, pieces, roofs, P, W, brief, BAR, outline, gx, gateBox, leanTos, TR, T, stairs, ruin, flightX } = o;
  const walkS = !!P.bar.walk, thick = walkS ? BAR.h - 1 : null;
  /* the yard wall: a thin rough wall on the map's lines (wallsOf lays it, kind `barmkin`), and where a walk runs along it, on the gate side, a
     wall a square thick */
  const ringSq = thick == null ? [] : Array.from({ length: BAR.w }, (_, x) => [x, thick]);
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
    } else if (thick == null) {
      for (const k of [0, 1]) openings.push({ kind: "door", a: T(gx + k, BAR.h), b: T(gx + k + 1, BAR.h), front: true, pair: "yard-gate", label: "the yard gate's two leaves", leaf, inward: "n" });
    } else {
      rooms.push({ id: "yard-gate", purpose: "gate", zone: "public", label: "the arched passage of the yard gate", ...TR(gx, BAR.h - 1, 2, 1), floor: "stone" });
      for (const k of [0, 1]) openings.push({ kind: "door", a: T(gx + k, BAR.h), b: T(gx + k + 1, BAR.h), front: true, pair: "yard-gate", label: "the yard gate's two leaves", leaf });
      openings.push({ kind: "gap", a: T(gx, BAR.h - 1), b: T(gx + 2, BAR.h - 1), label: "the inner side of the yard gate, open to the yard" });
    }
    /* the lean-tos against the wall's inner face: one room each, a door to the yard */
    for (const l of leanTos) {
      rooms.push({ id: l.id, purpose: l.purpose, kit: l.kit, zone: "public", label: l.label, ...TR(l.R.x, l.R.y, l.R.w, l.R.h), floor: FLOOR[l.purpose] ?? "earth", bld: l.id,
        ...(l.id === "stable" || l.id === "byre" ? { back: { n: "s", s: "n", w: "e", e: "w" }[l.door] } : {}) });   /* (the stalls along the back wall, the yard wall's, facing the door) */
      const R = l.R, d = l.door, t = l.at;
      /* (a bakehouse four squares each way holds its oven and its kneading table only one way: the table by the wall away from the door) */
      if (l.id === "bakehouse" && R.w * R.h < 20) pieces.push({ id: "bake-table", kind: "table", label: "a floured kneading table with loaves waiting on it", ...TR(R.x + 1.35, R.y + 3.2, 1.5, 0.7), z: 2.5, color: "#8a5e38", face: "n", surface: "round loaves of dough and a scraper", keep: true, bld: l.id });
      const line = d === "n" ? { a: T(t, R.y), b: T(t + 1, R.y) } : d === "s" ? { a: T(t, R.y + R.h), b: T(t + 1, R.y + R.h) } : d === "w" ? { a: T(R.x, t), b: T(R.x, t + 1) } : { a: T(R.x + R.w, t), b: T(R.x + R.w, t + 1) };
      openings.push({ kind: "door", ...line, front: true, label: `the door of ${l.label}`, bld: l.id });
      /* a window in the yard face beside the door, unless it is the byre's or the face is too short */
      const len = d === "n" || d === "s" ? R.w : R.h;
      /* (two squares off the door either side, never at the wall's end square) */
      const lo = d === "n" || d === "s" ? R.x : R.y, tw = [t + 2, t - 2].find(v => v - lo >= 1 && v - lo <= len - 2);
      const face0 = d === "n" ? [tw, R.y - 1] : d === "s" ? [tw, R.y + R.h] : d === "w" ? [R.x - 1, tw] : [R.x + R.w, tw];
      if (l.id !== "byre" && tw != null && !leanTos.some(q => inR(q.R, ...face0))) {
        openings.push({ kind: "window", ...(d === "n" ? { a: T(tw, R.y), b: T(tw + 1, R.y) } : d === "s" ? { a: T(tw, R.y + R.h), b: T(tw + 1, R.y + R.h) } : d === "w" ? { a: T(R.x, tw), b: T(R.x, tw + 1) } : { a: T(R.x + R.w, tw), b: T(R.x + R.w, tw + 1) }), label: "a small shuttered window", bld: l.id }); }
    }
    /* the humble tower's timber stair up its south wall to the first-floor door */
    if (P.stair && !ruin) { const f = flight(...P.stair.f), [up] = stairPieces({ ...f, squares: f.squares.map(p => T(...p)), foot: T(...f.foot), head: T(...f.head) }, "tower-stair", "ground", "upper", false);
      up.label = "a steep outside stair of timber against the tower's wall, up to the door on the first floor"; up.outdoor = true; up.bld = "tower";
      pieces.push(up); stairs.push({ id: "tower-stair", lower: "ground", upper: "upper", ...boxOfT(f, T), bld: "tower" }); }
    /* the yard wall's walk: a flight of stone steps up from the yard */
    if (walkS && ruin) { const f = flight("v", flightX, BAR.h - 4, 1), [up] = stairPieces({ ...f, squares: f.squares.map(p => T(...p)), foot: T(...f.foot), head: T(...f.head) }, "yard-walk-stair", "ground", "upper", true);
      pieces.push({ id: "yard-stepstump", kind: "stepstump", label: "the broken stump of the stone steps to the wall walk, its upper treads fallen in a heap", x: up.x, y: up.y, w: up.w, h: up.h, z: 3, color: "#8a847a", face: up.face, outdoor: true, fallen: true, keep: true }); }
    if (walkS && !ruin) { const f = flight("v", flightX, BAR.h - 4, 1), Tf = { ...f, squares: f.squares.map(p => T(...p)), foot: T(...f.foot), head: T(...f.head) }, [up] = stairPieces(Tf, "yard-walk-stair", "ground", "upper", true);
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
    /* the walk on the yard wall, on the gate side only */
    if (walkS) {
      const walkSq = ringSq.filter(([x, y]) => !inGateBox(x, y));
      for (const R of decompose(walkSq.map(p => k2(...p)))) rooms.push({ id: `yardwalk-${R.x}-${R.y}`, purpose: "walk", zone: "wall", label: `the walk along the top of the yard wall: ${W.stone} flags behind a parapet, open to the yard on its inner side`, ...TR(R.x, R.y, R.w, R.h), floor: "stone", open: true });
      const f = flight("v", flightX, BAR.h - 4, 1), [, down] = stairPieces({ ...f, squares: f.squares.map(p => T(...p)), foot: T(...f.foot), head: T(...f.head) }, "yard-walk-stair", "ground", "upper", true);
      down.label = "the head of the stone steps down from the walk into the yard"; pieces.push(down);
      /* (its squares a landing of the walk's own, so the walk is entered from them) */
      { const B = boxOfSet(new Set(f.squares.map(p => k2(...p)))); rooms.push({ id: "yardwalk-stairhead", purpose: "walk", zone: "wall", label: "the head of the steps up from the yard, at the inner side of the walk", ...TR(B.x, B.y, B.w, B.h), floor: "stone", open: true }); }
      if (gateBox) {
        rooms.push({ id: "gate-chamber", purpose: "gatechamber", kit: "thgate", zone: "public", label: "the gate chamber over the passage", ...TR(gateBox.x, gateBox.y, gateBox.w, gateBox.h), floor: "planks", bld: "gate" });
        for (const [x, d] of [[gateBox.x, "w"], [gateBox.x + gateBox.w, "e"]]) openings.push({ kind: "door", a: T(x, BAR.h - 1), b: T(x, BAR.h), label: `the gate chamber's door out onto the walk`, bld: "gate", side: d });
        pieces.push({ id: "gate-murder-grate", kind: "grate", label: "a murder hole: an iron grate in the floor over the gate passage", ...TR(gx + 0.5, gateBox.y + 1.15, 1, 1), z: 0.1, color: "#3a3a3c", keep: true, bld: "gate" });
      }
    }
  } else if (gateBox && walkS) roofs.push({ ...TR(gateBox.x, gateBox.y, gateBox.w, gateBox.h), label: `the gate tower's pyramid roof of ${W.roof}`, below: Math.max(1, Math.round((elev - 10) / 10)), bld: "gate", form: "hip" });
  /* every level above the ground: the lean-tos as their roofs, a storey or more below */
  for (const l of leanTos) roofs.push({ ...TR(l.R.x, l.R.y, l.R.w, l.R.h), label: `the lean-to roof of ${l.label.replace(/^the /, "the ")}, of ${brief.means === "humble" ? "thatch" : brief.means === "grand" ? "slate" : "stone slabs"}, sloping down from the yard wall`, below: Math.round(elev / 10), bld: l.id, form: "leanto", high: l.door === "w" ? "e" : l.door === "e" ? "w" : l.door === "n" ? "s" : "n" });
}
const boxOfT = (f, T) => { const b = boxOf(f), [x, y] = T(b.x, b.y); return { ...b, x, y }; };

/** Walls from the rooms of a level: a wall on every edge between two different rooms or a room and nothing, none between two solid
    squares (one mass of stone) or two open walks; an outside face `outer`, a partition `inner`; a walk's outer edge a parapet, its inner
    edge (a drop to the yard or onto the roof) a low edge. Touching edges of one kind and building on one line join into one run. */
export function wallsOf(rooms, { outline, BAR, ox, oy, pieces = [], spiral = null, thin = "" }) {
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
  /* (independent review R2: the humble tower's outside stair has no room of its own on the first floor, so its free sides get the landing's
     rail: without it a token walked off the steps into the air over the yard) */
  for (const k of head) { if (at.has(k)) continue; const [x, y] = k.split(",").map(Number);
    for (const [d, [dx, dy]] of Object.entries(DIRS)) { if (at.has(k2(x + dx, y + dy)) || head.has(k2(x + dx, y + dy))) continue;
      const key = d === "n" ? `h,${y},${x}` : d === "s" ? `h,${y + 1},${x}` : d === "w" ? `v,${x},${y}` : `v,${x + 1},${y}`; if (!edges.has(key)) edges.set(key, { kind: "edge", bld: "tower" }); } }
  /* the spiral's own two walls to the room it stands in (the other two sides are the tower's wall) */
  if (spiral) { const X = spiral.x + ox, Y = spiral.y + oy, east = spiral.x > 1 ? X : X + SPIRAL;
    for (let i = 0; i < SPIRAL; i++) for (const key of [`h,${Y + SPIRAL},${X + i}`, `v,${east},${Y + i}`, ...(spiral.y > 1 ? [`h,${Y},${X + i}`] : [])]) if (!edges.has(key)) edges.set(key, { kind: "inner", bld: "tower" }); }
  /* the thin yard wall along the yard's own edge, the lean-tos' backs its inner face; the tower's outside face closes the rest */
  const inBar = (x, y) => x >= 0 && y >= 0 && x < BAR.w && y < BAR.h, H = thin.includes("s") ? BAR.h : BAR.h - 1;
  if (thin) { for (let x = 0; x < BAR.w; x++) for (const [sd, y, l] of [["n", 0, 0], ["s", BAR.h - 1, BAR.h]]) if (thin.includes(sd) && inBar(x, y) && !outline.has(k2(x, y))) edges.set(`h,${l + oy},${x + ox}`, { kind: "barmkin" });
    for (let y = 0; y < H; y++) for (const [sd, x, l] of [["w", 0, 0], ["e", BAR.w - 1, BAR.w]]) if (thin.includes(sd) && !outline.has(k2(x, y))) edges.set(`v,${l + ox},${y + oy}`, { kind: "barmkin" }); }
  const list = [...edges].map(([k, v]) => { const [o, l, t] = k.split(","); return { o, l: +l, t: +t, ...v }; }).sort((a, b) => a.o.localeCompare(b.o) || a.l - b.l || (a.kind + (a.bld ?? "")).localeCompare(b.kind + (b.bld ?? "")) || a.t - b.t);
  const runs = [];
  for (const e of list) { const last = runs[runs.length - 1];
    if (last && last.o === e.o && last.l === e.l && last.kind === e.kind && last.bld === e.bld && last.t1 === e.t) last.t1 = e.t + 1; else runs.push({ o: e.o, l: e.l, t0: e.t, t1: e.t + 1, kind: e.kind, bld: e.bld }); }
  return runs.map(r => ({ a: r.o === "h" ? [r.t0, r.l] : [r.l, r.t0], b: r.o === "h" ? [r.t1, r.l] : [r.l, r.t1], kind: r.kind, ...(r.bld != null ? { bld: r.bld } : {}) }));
}

/** The ways round a keep may lie, by its layout number: "m" mirrored left to right, "s" its across and down swapped (a quarter turn and a
    mirror), done in order: the tower in any corner of the yard, the gate in any wall. */
export const TURNS = ["", "sm", "msms", "m", "s", "sms", "ms", "msm"];
/** Every box, line, side and light of a place handed to `box`, `pt` and `side` to be changed: one walk over the model for both turns. */
function eachOf(place, { box, pt, side }) {
  for (const f of place.floors) {
    for (const r of f.rooms) { box(r); if (r.back) r.back = side(r.back); }
    for (const w of [...f.walls, ...f.openings]) { w.a = pt(w.a); w.b = pt(w.b); if (w.side) w.side = side(w.side); if (w.inward) w.inward = side(w.inward); }
    for (const p of f.pieces) { box(p); for (const k of ["face", "head", "headAt", "_wall"]) if (p[k]) p[k] = side(p[k]); }
    for (const l of f.lights) [l.x, l.y] = pt([l.x, l.y]);
    for (const r of f.roofs ?? []) { box(r); if (r.high) r.high = side(r.high); }
  }
  for (const s of place.stairs) { box(s); s.footFace = side(s.footFace); s.headFace = side(s.headFace); }
  for (const b of place.buildings) box(b.box);
  for (const p of place.yard.paths) box(p);
  for (const k of ["bar", "yard", "tower"]) box(place.keep[k]);
  for (const c of place.keep.chutes ?? []) box(c);
}
/** The whole place mirrored left to right. */
function mirrorPlace(place) {
  const C = place.cols;
  eachOf(place, { box: r => { r.x = r3(C - r.x - r.w); }, pt: p => [r3(C - p[0]), p[1]], side: f => ({ e: "w", w: "e" }[f] ?? f) });
}
/** The whole place with across and down swapped (the north side becomes the west). */
function swapPlace(place) {
  eachOf(place, { box: r => { [r.x, r.y, r.w, r.h] = [r.y, r.x, r.h, r.w]; }, pt: p => [p[1], p[0]], side: f => ({ n: "w", w: "n", s: "e", e: "s" }[f] ?? f) });
  for (const f of place.floors) for (const r of f.roofs ?? []) if (r.ridge) r.ridge = r.ridge === "y" ? "x" : "y";
  [place.cols, place.rows] = [place.rows, place.cols];
}

/* ---------- paths and the yard's dressing ---------- */
/** The squares just outside each outside door of the ground floor (a lean-to's, the tower's, the gate's both sides), and the humble
    tower's stair foot. */
export function doorSquaresOut(place) {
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
  const gate = g.rooms.filter(r => r.purpose === "gate"), path = new Set(), B = place.keep.bar;
  /* (the yard wall is crossed at the gate alone) */
  const leaves = g.openings.filter(o => o.pair === "yard-gate"), gxs = new Set(leaves.map(o => Math.min(o.a[0], o.b[0]))), outerY = leaves[0].a[1];
  const walled = (x, y, nx, ny) => inR(B, x, y) !== inR(B, nx, ny) && !(x === nx && gxs.has(x) && Math.max(y, ny) === outerY);
  for (const r of gate) for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) path.add(k2(x, y));
  const bfs = (start, done) => { const prev = new Map([[k2(...start), null]]), q = [start];
    while (q.length) { const [x, y] = q.shift(); if (done(x, y)) { const out = []; for (let c = [x, y]; c; c = prev.get(k2(...c))) out.push(c); return out; }
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || prev.has(k2(nx, ny)) || walled(x, y, nx, ny) || (block.has(k2(nx, ny)) && !path.has(k2(nx, ny)))) continue; prev.set(k2(nx, ny), [x, y]); q.push([nx, ny]); } }
    return []; };
  /* a trodden way: the shortest from a door to the gate, a path already trodden counting for a little over half its length, so ways join where they run
     together but nobody walks round by the tower's door to reach the stable (0.10.0, second drafts) */
  const foul = (x, y) => (place.keep.chutes ?? []).some(c => inR(c, x, y));   /* (nobody treads a way under the privy chutes) */
  const trod = (start, done) => { const cost = new Map([[k2(...start), 0]]), prev = new Map([[k2(...start), null]]), open = [start], shut = new Set();
    while (open.length) { let i = 0; for (let j = 1; j < open.length; j++) if (cost.get(k2(...open[j])) < cost.get(k2(...open[i]))) i = j; const [x, y] = open.splice(i, 1)[0], k = k2(x, y); if (shut.has(k)) continue; shut.add(k);
      if (done(x, y)) { const out = []; for (let c = [x, y]; c; c = prev.get(k2(...c))) out.push(c); return out; }
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const nx = x + dx, ny = y + dy, m = k2(nx, ny); if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || shut.has(m) || walled(x, y, nx, ny) || (block.has(m) && !path.has(m))) continue;
        const from = prev.get(k), q = cost.get(k) + (path.has(m) ? 6 : 10) + (foul(nx, ny) ? 40 : 0) + (from && (from[0] - x !== x - nx || from[1] - y !== y - ny) ? 1 : 0); if (q < (cost.get(m) ?? Infinity)) { cost.set(m, q); prev.set(m, [x, y]); open.push([nx, ny]); } } }
    return []; };
  /* from the gate's outer square down to the edge */
  for (const x of gxs) for (const c of bfs([x, outerY], (cx, y) => y === rows - 1)) path.add(k2(...c));
  const inYard = (x, y) => inR(place.keep.yard, x, y);
  const starts = doorSquaresOut(place).filter(d => !d.o || (d.o.bld && d.o.bld !== "gate")).filter(d => inYard(...d.sq));
  /* the tower's door first, so the lean-tos' paths join it */
  starts.sort((a, b) => ((b.o?.bld === "tower" || b.stair) ? 1 : 0) - ((a.o?.bld === "tower" || a.stair) ? 1 : 0));
  for (const d of starts) for (const c of trod(d.sq, (x, y) => y === outerY - 1 && gxs.has(x))) path.add(k2(...c));
  for (const r of gate) for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) path.delete(k2(x, y));
  const byRow = {}; for (const s of path) { const [x, y] = s.split(",").map(Number); (byRow[y] ??= []).push(x); }
  const runs = [];
  for (const [y, xs] of Object.entries(byRow)) { xs.sort((a, b) => a - b); let s0 = xs[0], px = xs[0];
    for (const x of [...xs.slice(1), Infinity]) { if (x === px + 1) { px = x; continue; } runs.push({ x: s0, y: +y, w: px - s0 + 1, h: 1 }); s0 = x; px = x; } }
  return runs.sort((a, b) => a.y - b.y || a.x - b.x);
}

/** Dresses the keep's yard, each thing by the door it serves (ledger K5): the bench and the woodpile by the tower's door, the muck heap by
    the byre's against the yard wall (well off the well and every window), the trough by the stable's, the well mid-yard near the tower's door
    (none where the tower has its own), the kale yard, a hay rick, a hen coop and a cart where the yard would lie empty. Laid in the shell's
    own frame, then the whole place is turned by its layout number, and only then the land outside the wall is planted. Lived in it is whole;
    left, the trough is dry, the garden weeds, the gate's leaves lie fallen, the trodden paths are gone and pieces indoors lie toppled. */
export function dressKeep(place, land = null, { spotsOnly = false } = {}) {
  const g = place.floors[0], brief = place.brief, kept = place.lived ?? true, worn = (k, a) => (kept ? k : a);
  const K = place.keep, Y = K.yard, M = 0.24, inYard = r => r.x >= Y.x + M && r.y >= Y.y + M && r.x + r.w <= Y.x + Y.w - M && r.y + r.h <= Y.y + Y.h - M;
  const doors = doorSquaresOut(place), built = (x, y) => g.rooms.some(r => inR(r, x, y)), solidAt = (x, y) => built(x, y) || !inR(Y, x, y);
  /* a ruin's yard is the same yard its kept twin had: the well, the kale beds and the rest lie where they stood, and what stood where the breach came down is gone (its
     trodden paths are long grown over) */
  const twin = !spotsOnly && ["crumbling", "fallen"].includes(brief.condition) ? yardOf(brief) : null;
  const taken = [...(twin ? [] : place.yard.paths), ...place.buildings.map(b => ({ ...b.box })), ...g.rooms.map(r => ({ x: r.x, y: r.y, w: r.w, h: r.h })),
    ...g.pieces.map(p => ({ x: p.x, y: p.y, w: p.w, h: p.h })), ...g.pieces.filter(p => p.stair).map(p => p.h > p.w ? { x: p.x, y: p.y - 1, w: p.w, h: p.h + 2 } : { x: p.x - 1, y: p.y, w: p.w + 2, h: p.h }),   /* (a flight's foot and head kept clear) */
    ...doors.map(d => ({ x: d.sq[0], y: d.sq[1], w: 1, h: 1 })), ...(K.chutes ?? []).map(c => ({ ...c }))];   /* (nothing is kept under the privy chutes) */
  if (brief.means === "grand") taken.splice(taken.findIndex(t => t.x === K.tower.x && t.y === K.tower.y && t.w === K.tower.w && t.h === K.tower.h), 1);   /* (a Z's box holds yard in its angle: its rooms are taken already) */
  /* (three squares clear before the stable's and the byre's doors: nothing but the path there, critic C06) */
  for (const d of doors.filter(d => ["stable", "byre"].includes(d.o?.bld))) { const o = d.o, v = o.a[0] === o.b[0], [sx, sy] = d.sq, dir = v ? Math.sign(sx + 0.5 - o.a[0]) : Math.sign(sy + 0.5 - o.a[1]);
    taken.push(v ? { x: dir > 0 ? o.a[0] : o.a[0] - 3, y: sy, w: 3, h: 1 } : { x: sx, y: dir > 0 ? o.a[1] : o.a[1] - 3, w: 1, h: 3 }); }
  /* (the gate's way in, and the squares a window looks out over: nothing stands there) */
  const gws = g.openings.filter(o => o.pair === "yard-gate"), gwx = Math.min(...gws.map(o => o.a[0])), gwy = Math.min(gws[0].a[1], ...g.rooms.filter(r => r.purpose === "gate").map(r => r.y));
  taken.push({ x: gwx - 0.2, y: gwy - 3, w: 2.4, h: 3 }, ...g.openings.filter(o => o.kind === "window").flatMap(o => openingSquares(o)));
  const pieces = [], mid = q => [q.x + q.w / 2, q.y + q.h / 2], away = (q, p, d) => !p || Math.hypot(mid(q)[0] - mid(p)[0], mid(q)[1] - mid(p)[1]) >= d;
  const fits = r => inYard(r) && !taken.some(t => overlap(r, t, -0.01));
  /* (a piece's clear floor, a trough's or a well's side it is used from, kept free both ways) */
  const solidAll = () => [...g.pieces, ...pieces].filter(q => standsUp(q) || q.stair);
  const put = (p, spots) => { for (const at of twin ? (twin[p.id] ? [twin[p.id]] : []) : spots) { const q = { ...p, ...at };
    if (fits(q) && !useZones(q).some(z => solidAll().some(o => overlap(z, o, -0.01))) && waysLeft(q)) { pieces.push(q); taken.push(q, ...useZones(q)); return q; } } return null; };
  /* (once the muck heap and the cart have their places, nothing is put in the way to them) */
  const waysLeft = q => { pieces.push(q); const ok = cut.every(p => cartWay(p)); pieces.pop(); return ok; };
  /* spots near a point, nearest first, on a half-square grid */
  const near = (cx, cy, w, h, R = 6) => { const out = []; for (let dx = -R; dx <= R; dx += 0.5) for (let dy = -R; dy <= R; dy += 0.5) out.push({ x: r3(cx + dx - w / 2), y: r3(cy + dy - h / 2), w, h, d: Math.hypot(dx, dy) }); return out.sort((a, b) => a.d - b.d || a.x - b.x || a.y - b.y).map(({ d, ...s }) => (void d, s)); };
  /* spots with the back flat against a wall (the yard wall's inner face or a building's side; `on` tells which wall squares will do), nearest
     the point first: the piece's long side along the wall, its face away from it */
  const against = (cx, cy, L, D, on = () => true) => { const out = [];
    for (let x = Y.x; x < Y.x + Y.w; x++) for (let y = Y.y; y < Y.y + Y.h; y++) if (!built(x, y)) for (const [side, [dx, dy]] of Object.entries(DIRS)) for (const o of [0.1, 0.5]) {
      const ns = side === "n" || side === "s", n = Math.ceil(o + L - 0.02); let ok = true;
      for (let i = 0; i < n && ok; i++) { const [sx, sy] = ns ? [x + i, y] : [x, y + i]; ok = solidAt(sx + dx, sy + dy) && !built(sx, sy) && on(sx + dx, sy + dy); }
      if (!ok) continue;
      const q = ns ? { x: r3(x + o), y: r3(side === "n" ? y + 0.25 : y + 0.75 - D + 0), w: L, h: D } : { x: r3(side === "w" ? x + 0.25 : x + 0.75 - D), y: r3(y + o), w: D, h: L };
      out.push({ ...q, face: { n: "s", s: "n", w: "e", e: "w" }[side], d: Math.hypot(q.x + q.w / 2 - cx, q.y + q.h / 2 - cy) }); }
    return out.sort((a, b) => a.d - b.d || a.x - b.x || a.y - b.y).map(({ d, ...s }) => (void d, s)); };
  const outer = (x, y) => !inR(Y, x, y) && (!built(x, y) || g.rooms.some(r => /^yardwall/.test(r.id) && inR(r, x, y))), bldOf = id => (x, y) => g.rooms.some(r => r.bld === id && inR(r, x, y)), doorOf = id => { const d = doors.find(q => q.o?.bld === id); return d ? [d.sq[0] + 0.5, d.sq[1] + 0.5] : null; };
  const towerDoor = doors.find(d => d.stair && d.o == null && d.stair.bld === "tower") ?? doors.find(d => d.o?.bld === "tower"), td = towerDoor ? [towerDoor.sq[0] + 0.5, towerDoor.sq[1] + 0.5] : [K.tower.x + 3, K.tower.y + K.tower.h + 1];
  const humble = brief.means === "humble", wood = humble ? "the hall's fire" : "the kitchen's fire";
  /* the windows a smell would come in by: the tower's on the ground and the hall's floor, the lean-tos' */
  const windows = place.floors.filter(f => (f.elev ?? 0) <= 10).flatMap(f => f.openings.filter(o => o.kind === "window" && !o.inner)).map(o => ({ x: (o.a[0] + o.b[0]) / 2, y: (o.a[1] + o.b[1]) / 2, w: 0, h: 0 }));
  /* a cart's way: from inside the gate to within reach of a piece, two squares wide all along (half-square steps), past the buildings, the
     stairs and all that stands in the yard */
  const cut = [], Q = Y.w * 2, V = Y.h * 2, mark = (set, r, m = 0.1) => { for (let x = Math.max(0, Math.floor((r.x + m - Y.x) * 2)); x < Math.min(Q, (r.x + r.w - m - Y.x) * 2); x++) for (let y = Math.max(0, Math.floor((r.y + m - Y.y) * 2)); y < Math.min(V, (r.y + r.h - m - Y.y) * 2); y++) set.add(y * Q + x); };
  const still = new Set(); for (const r of [...g.rooms, ...g.pieces.filter(p => p.stair)]) mark(still, r);
  const cartWay = p => { const no = new Set(still); for (const q of pieces) if (q !== p) mark(no, q); mark(no, p);
    const free = (x, y) => { if (x < 0 || y < 0 || x + 4 > Q || y + 4 > V) return false; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) if (no.has((y + j) * Q + x + i)) return false; return true; };
    const s0 = [(gwx - Y.x) * 2, (gwy - Y.y) * 2 - 4], seen = new Set([s0.join()]), q = free(...s0) ? [s0] : [];
    while (q.length) { const [x, y] = q.pop(), b = { x: Y.x + x / 2, y: Y.y + y / 2, w: 2, h: 2 }; if (overlap(b, p, 0.45)) return true;
      for (const [dx, dy] of Object.values(DIRS)) { const n = [x + dx, y + dy]; if (!seen.has(n.join()) && free(...n)) { seen.add(n.join()); q.push(n); } } }
    return false; };
  /* the muck heap first, it has the fewest places it may lie: on the yard wall by the byre's door, a square or more off the tower, three off
     any window, four off the gate, with a cart's way to it */
  const bd = doorOf("byre"), M0 = { id: "yard-muck", kind: "muck", label: worn("the muck heap from the byre against the yard wall, steaming in the cold", "an old muck heap by the yard wall, a mound of nettles"), z: 1.5, color: "#5a4632" };
  const gap = (a, b) => Math.hypot(Math.max(0, b.x - a.x - a.w, a.x - b.x - b.w), Math.max(0, b.y - a.y - a.h, a.y - b.y - b.h)), gateBoxIn = { x: gwx, y: gwy, w: 2, h: Math.max(1, gws[0].a[1] - gwy) };
  const muck = !bd ? null : put(M0, [[1.6, 1.4], [1.3, 1.2]].flatMap(([w, h]) => against(bd[0], bd[1], w, h, outer)).filter(q => gap(q, gateBoxIn) >= 4 && windows.every(o => away(q, o, 3)) && g.rooms.every(r => r.bld !== "tower" || gap(q, r) >= 1) && cartWay(q)));
  if (muck) cut.push(muck);
  if (muck) delete muck.face;
  /* the well, unless a tower house has its own (a great tower's own well is for a siege; its brewhouse, trough and bakehouse draw from the yard's): mid-yard near the tower's door, six squares or more from the muck heap */
  if (K.great || !place.floors[0].pieces.some(p => p.kind === "wellhead")) { const W0 = { id: "yard-well", kind: "well", label: worn("the yard's stone well with a wooden windlass and a bucket", "an old stone well, its windlass rotted away"), z: 3, color: "#8a847a" };
    const open = s => away(s, muck, 6) && [[-1, 0], [1, 0], [0, -1], [0, 1]].every(([dx, dy]) => !solidAt(Math.floor(s.x + 0.7 + dx * 1.3), Math.floor(s.y + 0.7 + dy * 1.3)));
    const S = near(td[0] + 1, td[1] + 1.5, 1.4, 1.4, 9); put(W0, [...S.filter(open), ...S.filter(s => away(s, muck, 6)), ...S]); }
  /* the cart by the gate, along a wall or backed up to one, where it can be drawn straight out */
  /* (well off the muck heap; in a yard with no such place it stands by the heap it carts to the fields, broadside to the wall, and the two
     squares before it stay open) */
  const gt = [gwx + 1, gwy - 1.5], C0 = { id: "yard-cart", kind: "cart", label: worn("a two-wheeled farm cart, its shafts resting on the ground", "a broken cart, one wheel gone, its boards rotted"), z: 2.5, color: "#7a5a3a" };
  const byGate = L => L.filter(cartWay).map(q => [q, Math.hypot(q.x + q.w / 2 - gt[0], q.y + q.h / 2 - gt[1])]).sort((a, b) => a[1] - b[1]).map(q => q[0]), flatOn = against(...gt, 2.4, 1.3);
  let cart = put(C0, byGate([...flatOn, ...against(...gt, 1.3, 2.4)]).filter(q => !muck || gap(q, muck) >= 1.4));
  const before = q => ({ n: { x: q.x, y: q.y - 1.9, w: q.w, h: 1.9 }, s: { x: q.x, y: q.y + q.h, w: q.w, h: 1.9 }, w: { x: q.x - 1.9, y: q.y, w: 1.9, h: q.h }, e: { x: q.x + q.w, y: q.y, w: 1.9, h: q.h } })[q.face];
  if (!cart && (cart = put(C0, byGate(flatOn).filter(q => ![...g.rooms, ...g.pieces, ...pieces].some(t => overlap(before(q), t, -0.01)))))) { taken.push(before(cart)); if (kept && !spotsOnly) cart.label = "a two-wheeled muck cart by the heap, its shafts resting on the ground"; }
  if (cart) cut.push(cart);
  const sd = doorOf("stable"), T0 = { id: "yard-trough", kind: "trough", label: worn("a stone water trough for the horses", "a dry, cracked stone trough, dead leaves in it"), z: 2, color: "#8a847a" };
  if (sd) put(T0, [...against(sd[0], sd[1], 1.6, 0.7, bldOf("stable")), ...near(sd[0], sd[1], 1.6, 0.7, 8).map(s => ({ ...s, face: "s" }))]);
  const bench = put({ id: "yard-bench", kind: "seat", label: worn(humble ? "a rough stone bench along the tower's wall" : "a stone bench along the tower's wall by the door", "a cracked stone bench along the tower's wall, grown with lichen"), z: 1.5, color: "#8a8478" }, against(td[0], td[1], 1.6, 0.5, bldOf("tower")));
  if (bench && !twin) taken.push(({ n: { x: bench.x, y: bench.y - 0.8, w: bench.w, h: 0.8 }, s: { x: bench.x, y: bench.y + bench.h, w: bench.w, h: 0.8 }, w: { x: bench.x - 0.8, y: bench.y, w: 0.8, h: bench.h }, e: { x: bench.x + bench.w, y: bench.y, w: 0.8, h: bench.h } })[bench.face]);   /* (room for the legs) */
  /* the kale yard against the yard wall in the sun, off the stable's side */
  const garden = { id: "yard-garden", kind: "garden", label: worn("the kale yard: dug beds of kale, leeks and onions", "an overgrown kale yard choked with weeds"), z: 0.4, color: "#5e4630" };
  const gs = [[4, 2.5], [3, 2], [2, 2]].flatMap(([a, b]) => against(td[0], td[1] + 4, a, b, outer)); (put(garden, gs) ?? put(garden, [[3, 2], [2, 3], [2, 2], [1.6, 1.6], [2.4, 1.1], [1.1, 2.4]].flatMap(([a, b]) => near(td[0], td[1] + 3, a, b, 12))));   /* (none in a yard so full that a bed would shut in the cart: that household's kale grows outside the wall) */
  put({ id: "yard-woodpile", kind: "woodpile", label: worn(`a stack of split firewood for ${wood}`, "a rotted heap of old firewood"), z: 3, color: "#7a5a3a" }, [[2, 0.9], [1.75, 0.75]].flatMap(([L, D]) => [...against(td[0], td[1], L, D, bldOf("tower")), ...against(td[0], td[1], L, D)]).filter(q => !muck || gap(q, muck) >= 1));   /* (never against the muck) */
  for (const p of pieces.filter(p => ["seat", "woodpile", "garden"].includes(p.kind))) delete p.face;
  /* what fills the yard's empty corners: the hay rick by the byre or the stable, the hens' coop against a wall */
  const beast = bd ?? sd ?? td;
  const rick = put({ id: "yard-rick", kind: "haystack", label: worn("a thatched hay rick for the beasts", "a slumped hay rick, rotted black"), z: 6, color: "#b89a50" }, [2, 1.7].flatMap(s => near(...beast, s, s, 9)).filter(s => [[0, 0], [1, 0], [0, 1], [1, 1]].some(([i, j]) => solidAt(Math.floor(s.x + i * s.w + (i ? 0.7 : -0.7)), Math.floor(s.y + j * s.h + (j ? 0.7 : -0.7))))).filter(s => g.rooms.every(r => r.bld !== "tower" || gap(s, r) >= 2) && (!K.great || ((!muck || gap(s, muck) >= 3) && g.rooms.every(r => !["brewhouse", "bakehouse"].includes(r.bld) || gap(s, r) >= 3)))));   /* (a great tower's yard has room to keep it off the muck; hay well off the tower: a fire at its foot) */ void rick;
  put({ id: "yard-coop", kind: "coop", label: worn("a small timber hen coop", "a small, empty timber hen coop, its door hanging and its hens long gone"), z: 3.5, color: "#7a5a3a" }, against(td[0], td[1] + 5, 1.3, 1));
  for (const p of pieces.filter(p => ["cart", "coop"].includes(p.kind))) delete p.face;
  if (spotsOnly) return Object.fromEntries(pieces.map(({ id, x, y, w, h, face }) => [id, { x, y, w, h, ...(face ? { face } : {}) }]));
  if (!kept) leftKeep(place, pieces, taken, fits);
  g.pieces.push(...pieces);
  /* turned to its layout number's way round; from here every square is the map's own */
  const turn = TURNS[(Math.max(1, brief.seed) - 1) % TURNS.length]; for (const c of turn) (c === "m" ? mirrorPlace : swapPlace)(place); K.layout.turn = turn;
  const cols = place.cols, rows = place.rows;
  landFits(place, land);
  const ground = land ? groundOfLand(land, g) : null, season = land ? seasonOfLand(land.season, ground.main) : null, plants = [];
  /* (the way in at the gate stays open, though a left place has no path to say so) */
  const ways = g.openings.filter(o => o.pair === "yard-gate").map(o => { const v = o.a[0] === o.b[0], x = Math.min(o.a[0], o.b[0]), y = Math.min(o.a[1], o.b[1]); return v ? { x: x - 3, y, w: 6, h: 1 } : { x, y: y - 3, w: 1, h: 6 }; });
  const out = q => q.x >= 0.2 && q.y >= 0.2 && q.x + q.w <= cols - 0.2 && q.y + q.h <= rows - 0.2 && !overlap(q, K.bar, 0.3) && ![...place.yard.paths, ...ways, ...g.rooms, ...g.pieces.filter(p => !kindOf(p).flat || kindOf(p).outside), ...plants].some(t => overlap(q, t, 0));
  /* planting at the map's corners, outside the wall; the land's trees outside the wall */
  [[0.5, 0.5], [cols - 1.5, 0.5], [0.5, rows - 1.5], [cols - 1.5, rows - 1.5]].forEach(([x, y], i) => {
    const q = { id: `yard-shrub-${i + 1}`, kind: "shrub", label: worn(land ? shrubOfLand(land, ground.main) : "a gorse bush", land ? `${shrubOfLand(land, ground.main)}, wild and overgrown` : "a wild, overgrown gorse bush"), w: 1, h: 1, z: 3, color: "#4e6b34" };
    const o = (i * 7 + (brief.seed ?? 1) * 3) % 4, near = (dx, dy) => ({ x: x + (x < 1 ? 1 : -1) * dx, y: y + (y < 1 ? 1 : -1) * dy });   /* (one bush at each exact corner read as planted: each a little way along from it) */
    const at = [near([0.4, 1.7, 0.2, 2.6][o], [1.5, 0.3, 2.4, 0.5][o]), near(0, 0), near(1, 0), near(0, 1)].find(s => out({ ...q, ...s })); if (at) plants.push({ ...q, ...at }); });
  if (land) for (const t of landTrees(land, season, q => out(q))) plants.push(t);
  g.pieces.push(...plants);
  if (land) landSpot(place, land, ground, season);
  return place;
}

/** A ruin's furniture indoors stands where it stood in the same keep while it was whole: the furnisher's own choices for the ruin give way to
    the kept twin's, all but what stood in the breach's fall, on the stair's stump or where the ruin has something of its own (`own`: the
    ids of the shell's pieces). What the years then rot, break or bury is the ruin pass's. */
export function asTheTwin(place, own, breach) {
  const { brief } = place, g = place.floors[0], twin = keepShell({ ...brief, condition: "kept" }, { words: { id: "twin", name: "twin", kind: "twin", condition: "", brief } }).floors[0];
  const mine = g.pieces.filter(p => own.has(p.id)), falls = [breach].flat().map(b => { const [ax, ay] = b.w === b.h ? [1, 1] : b.w > b.h ? [0.1, 1] : [1, 0.1]; return { x: b.x - ax, y: b.y - ay, w: b.w + 2 * ax, h: b.h + 2 * ay }; });   /* (and the square before it, on either side: the way in over the stones) */
  const stood = twin.pieces.filter(p => !own.has(p.id) && !p.stair && !p.spiral && p.kind !== "trapdoor" && !falls.some(q => overlap(p, q)) && !mine.some(q => overlap(p, q, -0.02)));
  const ids = new Set([...mine, ...stood].map(p => p.id));
  g.pieces = [...mine, ...stood.filter(p => !p.on || ids.has(p.on))];
  const left = new Set(g.pieces.map(p => p.id)); g.lights = g.lights.filter(l => !l.fixture || left.has(l.fixture));
}

/** Where a keep's yard pieces stood while it was kept, in the shell's own frame, by id (a ruin of the same brief looks them up). */
function yardOf(brief) { const twin = keepShell({ ...brief, condition: "kept" }, { words: { id: "twin", name: "twin", kind: "twin", condition: "", brief } }); twin.brief = { ...brief, condition: "kept" }; twin.lived = true; return dressKeep(twin, null, { spotsOnly: true }); }

/* what food, fire and drink come to in a place left for years, where a piece's own words would still have them fresh */
const LEFT_WORDS = [[/dresser of pewter/, "a tall dresser, its plates gone, one shelf fallen and a few broken bowls left"], [/bread oven/, "a domed stone bread oven, cold and choked with ash"], [/salting trough/, "a long wooden salting trough, dry and white with old salt"], [/\bhams\b|ham bones/, "bare iron hooks, nothing left on them"],
  [/shelves of cheeses/, "bare slate shelves, a broken crock on them"], [/faggots/, "a rotted heap of old faggots"], [/flour bin/, "an empty flour bin, its boards sprung"], [/sacks? of/, "slack, rotted sacks, gnawed open, their grain gone to dust"], [/cooling loaves|racks? of crusts/, "a bare rack, grey with cobwebs"], [/kneading table/, "a kneading table, bare and warped"], [/great copper/, "a great brewing copper, green with verdigris, over a dead fire pit"], [/cooling trough/, "a shallow wooden cooling trough, dry and split"],
  [/second rack of casks/, "a second rack of casks, dry, their hoops rusted"], [/heap of hay|stack of hay/, "a heap of old hay, rotted grey and black"], [/water barrel/, "an empty water barrel, its staves sprung"],
  [/^a long (oak |trestle )?(table|board).* down the hall/, "a long table down the hall, bare and thick with dust"], [/^the high table/, "the high table, bare and grey with dust, its cloth rotted to rags"], [/^a long bench at the long table/, "a long bench at the long table, grey with dust"], [/stone altar/, "a small stone altar, bare, its cloth rotted away"], [/table with dice/, "a heavy guardroom table, thick with dust, a few dice left on it"], [/steward's desk/, "the steward's desk with a stool, its papers mouldered"],
  [/writing (desk|table)/, "a writing table with a chair, thick with dust"], [/table by the fire/, "a small table by the fire, thick with dust"], [/shields and swords/, "bare wall hooks, one split shield left on them"], [/tapping bench/, "a tapping bench, thick with dust, a cracked jug on it"], [/row of barrels/, "a row of barrels on a stillage, dry, their hoops rusted"], [/barrels? of|cask of small/, "a barrel, dry, its hoops rusted"], [/salting tub/, "a salting tub, dry and white with old salt"],
  [/cupboard with (the|a)/, "an oak cupboard, its doors hanging open, bare"], [/tapestry|painted cloth/, "a rotted hanging, half fallen from the wall"], [/garderobe: /, "a garderobe: a stone seat, its lid rotted away, over a chute through the wall"], [/window seat with a cushion/, "a bare stone window seat along the side of the recess"], [/box of firewood/, "a box of rotted firewood"], [/iron brazier/, "a rusted iron brazier, a hole burnt through its bowl"], [/embroidery frame by/, "a broken embroidery frame, its cloth rotted"]];
/** What the years do to a keep left empty (dressKeep, before it is turned): the gate's leaves off their hinges and lying in the yard, the
    paths grown over with weeds, the stalls empty, small pieces indoors toppled. */
function leftKeep(place, pieces, taken, fits) {
  const g = place.floors[0], ruined = ["crumbling", "fallen"].includes(place.brief.condition), rand = rng(hashOf(`keep|left|${place.brief.means}|${place.brief.seed}`));
  const leaves = g.openings.filter(o => o.pair === "yard-gate");
  for (const o of leaves) { o.kind = "gap"; o.was = "door"; o.label = ruined ? "the yard's gateway, its leaves long gone" : "the yard's gateway, its leaves fallen from their hinges"; delete o.leaf; }
  /* the two leaves lie side by side in the gateway where they fell inward, one a little askew of the other; in a ruin they rotted away long since */
  const gx = Math.min(...leaves.map(o => o.a[0])), gy = leaves[0].a[1], pass = g.rooms.find(r => r.purpose === "gate"), y0 = pass && pass.h < 2.5 ? pass.y : gy;   /* (a passage too short to hold them: at its mouth) */
  if (!ruined) for (const k of [0, 1]) pieces.push({ id: `yard-gateleaf-${k + 1}`, kind: "gateleaf", label: "a leaf of the yard gate fallen flat, its boards split, its iron rusted", x: r3(gx + 0.06 + k * 0.98), y: r3(y0 - 2.06 - k * 0.22), w: 0.9, h: 1.95, z: 0.3, color: "#6a5644" });
  let down = 0;
  for (const [i, f] of place.floors.entries()) for (const p of i ? f.pieces : [...f.pieces, ...pieces]) {
    if (/^(?:a|an empty) cow stall/.test(p.label)) p.label = "an empty cow stall, its straw rotted black, the hay rack bare";
    if (p.id === "byre-pegs") p.label = "pegs with a cracked yoke and a rusted fork";
    if (p.kind === "pallet") p.label = p.label.replace(/ with .*$/, "").replace(/'s straw pallet/, "'s old straw pallet") + ", burst and rotted";
    if (p.surface && /kale|onion|loaf|loaves|crust|dough|hen,|flour|pewter|trencher|silver|jug|dice|letters|ledger|wools/.test(p.surface)) p.surface = "dust, a cracked bowl and mouse droppings";
    for (const [re, w] of LEFT_WORDS) if (re.test(p.label)) p.label = w;
    if (["cauldron", "brazier"].includes(p.kind)) p.lit = false;
    if (/^hall-rushes$/.test(p.id)) p.label = "old rushes on the floor, rotted grey and trodden to chaff";
    if (p.kind === "haystack") p.color = "#6b5a36"; if (p.kind === "hay") p.color = "#7a6a42"; if (p.kind === "woodpile") p.color = "#5c4a36"; if (p.kind === "muck") p.color = "#4e4a30";
    if (p.id === "tower-stair-up" || p.id === "tower-stair-down") p.label += place.keep.great ? ", moss and blown leaves on its treads" : ", its treads grey and rotten but holding";
    if (["chair", "stool", "bucket", "tablebench"].includes(p.kind) && (rand() < 0.6 || down < 2)) { down++; p.toppled = true; p.label = `${p.label.replace(/,.*$/, "")}, toppled on its side`; }
  }
  const doorsteps = g.openings.filter(o => ["door", "gap"].includes(o.kind) && o.pair !== "yard-gate").map(o => { const v = o.a[0] === o.b[0], x = Math.min(o.a[0], o.b[0]), y = Math.min(o.a[1], o.b[1]); return v ? { x: x - 3, y, w: 6, h: Math.abs(o.b[1] - o.a[1]) } : { x, y: y - 3, w: Math.abs(o.b[0] - o.a[0]), h: 6 }; });
  /* weeds over the trodden ground: along the old paths first, then anywhere open */
  const old = place.yard.paths.flatMap(r => Array.from({ length: r.w * r.h }, (_, i) => [r.x + (i % r.w), r.y + Math.floor(i / r.w)])).filter(([x, y]) => inR(place.keep.yard, x, y)); let n = 0;
  for (let k = 0; k < 260 && n < 9; k++) { const s = (k < 60 ? 1 : 0.8) + rand() * (k < 60 ? 0.8 : 0.3), at = k < 24 && old.length ? old[Math.floor(rand() * old.length)] : [place.keep.yard.x + rand() * place.keep.yard.w, place.keep.yard.y + rand() * place.keep.yard.h];
    const q = { x: r3(at[0] - 0.2), y: r3(at[1] - 0.2), w: r3(s), h: r3(s * 0.85) }, Y = place.keep.yard;
    if (doorsteps.some(d => overlap(q, d, 0))) continue;
    if (q.x < Y.x + 0.3 || q.y < Y.y + 0.3 || q.x + q.w > Y.x + Y.w - 0.3 || q.y + q.h > Y.y + Y.h - 0.3 || [...g.rooms, ...g.pieces, ...pieces].some(t => overlap(q, t, 0))) continue;
    pieces.push({ id: `yard-weeds-${++n}`, kind: "weeds", label: "a patch of rank weeds and nettles", ...q, z: 0.1, color: "#5f7038" }); }
  void taken; void fits;
  place.yard.paths = [];
}

/** After a ruin's pass (ruin.mjs, over the whole place): a breach or stub broken into one face of solid stone (the tower's) stands again (a
    hole into solid stone is no way anywhere); the keep's own breach stays, and nothing breaks across the gateway. Then a fan of fallen stone on both sides of every break in the
    yard wall, and out from the tower's breach into the yard. */
export function ruinKeep(place) {
  for (const f of place.floors) {
    const solidAt = (x, y) => f.rooms.some(r => r.solid && inR(r, x, y));
    f.openings = f.openings.filter(o => { if (!o.broken || o.keepBreach) return true;
      const h = o.a[1] === o.b[1], x0 = Math.min(o.a[0], o.b[0]), y0 = Math.min(o.a[1], o.b[1]), L = Math.round(h ? Math.abs(o.b[0] - o.a[0]) : Math.abs(o.b[1] - o.a[1]));
      for (let i = 0; i < L; i++) { const sides = h ? [[x0 + i, y0 - 1], [x0 + i, y0]] : [[x0 - 1, y0 + i], [x0, y0 + i]]; if (sides.some(q => solidAt(...q) || f.rooms.some(r => r.purpose === "gate" && inR(r, ...q)))) return false; }
      return true; });
    /* what rots away in a few generations is gone: firewood, hay, sacks, bedding; stone and copper outlast it, broken */
    f.pieces = f.pieces.filter(p => !["woodpile", "haystack", "hay", "sack", "pallet", "woodbox"].includes(p.kind));
    for (const p of f.pieces) if (p.kind === "oven") p.label = "a domed stone bread oven, its dome fallen in, cold and choked with rubble"; else if (p.kind === "cauldron") p.label = "a great brewing copper, split and green with verdigris, over a dead fire pit";
    /* the rubble's heaps stay off the wall's solid stone, and out of the way through the yett */
    const yett = f.openings.filter(o => o.kind === "portcullis").flatMap(o => openingSquares(o));
    /* the yett's iron was carried off for the smith long ago; a shutter rots before its wall */
    for (const o of f.openings) { if (o.yett) { o.kind = "gap"; o.was = "portcullis"; o.label = "the inner doorway where the yett hung, its iron carried off long ago"; delete o.open; } if (/shuttered/.test(o.label ?? "")) o.label = o.kind === "window" ? "an empty window hole, its shutters long gone" : "a low broken stretch of wall where a window was, rubble at its foot"; }
    f.pieces = f.pieces.filter(p => p.kind !== "rubble" || (!f.rooms.some(r => r.solid && overlap(p, r, -0.05)) && !yett.some(q => overlap(p, q, -0.01))));
    /* the fans: flat scree, walked over, each kept out of the rooms beside it (one in a room lies in that room alone) */
    const lineOf = o => { const h = o.a[1] === o.b[1]; return h ? { h, x: Math.min(o.a[0], o.b[0]), y: o.a[1], n: Math.abs(o.b[0] - o.a[0]) } : { h, x: o.a[0], y: Math.min(o.a[1], o.b[1]), n: Math.abs(o.b[1] - o.a[1]) }; };
    const fan = (id, box, words, face) => { const c = [Math.floor(box.x + box.w / 2), Math.floor(box.y + box.h / 2)], r = f.rooms.find(q => inR(q, ...c)); let b = box;
      const cut = q => { const x0 = Math.max(b.x, q.x), y0 = Math.max(b.y, q.y), x1 = Math.min(b.x + b.w, q.x + q.w), y1 = Math.min(b.y + b.h, q.y + q.h); b = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }; };
      if (r) { if (r.solid) return; cut({ x: r.x + 0.1, y: r.y + 0.1, w: r.w - 0.2, h: r.h - 0.2 }); } else { cut({ x: 0.2, y: 0.2, w: place.cols - 0.4, h: place.rows - 0.4 }); if (f.rooms.some(q => overlap(b, q, 0))) return; }
      if (b.w < 0.5 || b.h < 0.5) return;
      f.pieces.push({ id, kind: "scree", label: words, x: r3(b.x), y: r3(b.y), w: r3(b.w), h: r3(b.h), z: 0.1, color: "#857d70", face, ...(r?.bld ? { bld: r.bld } : {}) }); };
    /* (a wall falls unevenly: beside each fallen square a spread of its own, near or far, some squares with hardly any) */
    const rand = rng(hashOf(`keep|fans|${place.brief.means}|${place.brief.condition}|${place.brief.seed}`));
    f.openings.filter(o => o.broken && !o.keepBreach && f.walls[wallOf(f, o)]?.kind === "barmkin").forEach((o, i) => { const L = lineOf(o), t0 = L.h ? L.x : L.y, c = L.h ? L.y : L.x;
      for (const s of [0, 1]) { let n = 0; for (let t = t0 - 0.4 * rand(); t < t0 + L.n - 0.2;) { const w = 0.8 + rand() * 1.5, d = 0.55 + rand() * rand() * 2.1, skip = rand() < (n ? 0.3 : 0.08), a = Math.max(t, t0 - 0.35), b = Math.min(t + w, t0 + L.n + 0.45); t += w * (0.8 + rand() * 0.6);
          if (skip || b - a < 0.6) continue; const p0 = s ? c + 0.15 : c - 0.15 - d;
          fan(`scree-${i + 1}-${s + 1}-${++n}`, L.h ? { x: a, y: p0, w: b - a, h: d } : { x: p0, y: a, w: d, h: b - a }, "fallen stones of the yard wall spread in a fan", L.h ? (s ? "s" : "n") : s ? "e" : "w"); } } });
    const br = f.rooms.find(r => r.id === "tower-breach");
    const hole = f.rooms.find(r => r.id === "tower-pitgap");   /* 0.11.1: the pit's gap, its stones spilled to both sides */
    if (hole) { const o = f.openings.find(o => o.keepBreach && /pit prison/.test(o.label ?? "")), h = o.a[1] === o.b[1]; fan("scree-pit", { ...hole }, "broken stones in the gap into the pit", h ? "s" : "e");
      for (const s of [-1, 1]) fan(`scree-pit-${s < 0 ? 1 : 2}`, h ? { x: hole.x - 0.35, y: s < 0 ? hole.y - 1.35 : hole.y + 1.1, w: 1.7, h: 1.25 } : { x: s < 0 ? hole.x - 1.35 : hole.x + 1.1, y: hole.y - 0.35, w: 1.25, h: 1.7 }, "fallen stones of the wall spread before the gap into the pit", h ? (s < 0 ? "n" : "s") : s < 0 ? "w" : "e"); }
    if (br) { fan("scree-breach", { ...br }, "broken stones over the breach's footing", br.w > br.h ? "s" : "e");
      for (const [dx, dy] of Object.values(DIRS)) for (const [k, d] of [[0.1, 1.5], [0.7, 1.4]].entries()) { const [g0, sp] = d, L = k ? 1.5 : 0, ns = dy !== 0; if (ns !== (br.w > br.h)) continue;
        const box = ns ? { x: br.x - g0, y: dy > 0 ? br.y + br.h + 0.1 + L : br.y - 0.1 - L - sp, w: br.w + 2 * g0, h: sp } : { x: dx > 0 ? br.x + br.w + 0.1 + L : br.x - 0.1 - L - sp, y: br.y - g0, w: sp, h: br.h + 2 * g0 };
        fan(`scree-breach-${ns ? (dy > 0 ? "s" : "n") : dx > 0 ? "e" : "w"}-${k + 1}`, box, "the tower's fallen stones spread in a fan from the breach", ns ? (dy > 0 ? "s" : "n") : dx > 0 ? "e" : "w"); } }
  }
  return place;
}

/** Whether a piece's kind is one the keep's checks count as standing (re-exported for the tests). */
export const standsUp = p => { const k = kindOf(p); return !k.flat && !k.hung && !p.on; };
