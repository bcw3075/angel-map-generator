/* The great tower: the medium keep (design doc "What real keeps show"; its floors planned square by square before this was written). One
   great square block, fourteen squares a side, its outer wall two squares thick, a turret on each corner standing a square proud, a spine
   wall across the middle splitting every floor into a long north room and a long south one. The way in is on the FIRST floor, up a stair
   along the east face: open steps at humble, inside a roofed forebuilding with a chapel over it at comfortable and grand. Two spiral stairs
   in opposite corners (one at humble), a well shaft in the spine with a niche on every floor but the lord's, two chimney stacks (the north rooms' fires,
   the south rooms'), and on top a walk two squares wide round twin roofs with a lead gutter between.
   It stands free in the middle of its yard, two squares or more clear all round, the lean-tos along the yard wall's north side.
   Pure logic, no Foundry globals. keep.mjs `keepShell` hands a medium brief here and does the rest as for a tower house: the yard wall and
   the lean-tos (`yardLevel`), the walls from the rooms (`wallsOf`), the yard's dressing, its turn, the ruin.
   Not built (written in docs/features/keep.md): the moat, the two-storey hall with its wall gallery, the altar recess. */
import { furnish } from "./furnish.mjs";
import { spiralStair, SPIRAL } from "./floors.mjs";
import { KEEP_EDGE, KEEP_WORDS, LEANTOS, decompose, yardLevel, wallsOf, keepPaths, asTheTwin, hearthWords, tablePieces, giveBuildings, IN_WALL } from "./keep.mjs";
import { entryFacts } from "./surroundings.mjs";

const r3 = v => Math.round(v * 1000) / 1000, k2 = (x, y) => `${x},${y}`;
const inR = (r, x, y) => x >= r[0] && x < r[0] + r[2] && y >= r[1] && y < r[1] + r[3];
const F = (id, kind, label, x, y, w, h, z, color, extra = {}) => ({ id, kind, label, x, y, w, h, z, color, ...extra });
const OAK = "#7a5434", DARK = "#5a3c22", BOARD = "#8a5e38", CHEST = "#5e3e22", STRAW = "#c8a85a", STONE = "#8a847a", WOOL = "#c9b892";
const pallet = (id, who, x, y, w = 1.9, h = 0.9) => F(id, "pallet", `${who} straw pallet with a wool blanket`, x, y, w, h, 0.6, STRAW);

/* ---------- the plan ----------
   Every number is a square in the tower's own frame, the block's top-left corner at (0, 0), the forebuilding along its east face.
   BLOCK the block; TURRETS its corners, three squares by three, a square proud. A, B the spirals: their top-left square, the lobby in the wall
   that leads to each (`open` the side it is entered from its room), the line and place of its door and the side it is stepped on from.
   NORTH and SOUTH the rooms' halves either side of the spine (the row SPINE). HN, HS the stretch the fires of each half share. */
const N = 14, BLOCK = [0, 0, N, N], TURRETS = [[-1, -1, 3, 3], [12, -1, 3, 3], [-1, 12, 3, 3], [12, 12, 3, 3]], SPINE = 7;
const A = { id: "a", x: 12, y: 0, face: "w", lobby: [11, 1], open: "s", door: ["v", 12, 1] }, B = { id: "b", x: 0, y: 12, face: "e", lobby: [2, 12], open: "n", door: ["v", 2, 12] };
const HN = [6.1, 7.9], HS = [9.1, 10.7], STACKS = [["", HN, -0.9], ["-south", HS, N - 0.1]];
const NORTH = [2, 2, 10, 5], SOUTH = [2, 8, 10, 4], SW = [2, 8, 5, 4], SE = [7, 8, 5, 4];
const R = (id, purpose, kit, rect, label, extra = {}) => ({ id, purpose, kit, rect, label, ...extra });
const board = (words, surface) => [F("hall-board", "table", `a long ${words}`, 5.2, 4.6, 4, 0.85, 2.5, BOARD, { surface }), F("hall-board-bench-1", "tablebench", "a long bench at the long table", 5.3, 4.12, 3.8, 0.42, 1.8, OAK, { part: "hall-board" }), F("hall-board-bench-2", "tablebench", "a long bench at the long table", 5.3, 5.5, 3.8, 0.42, 1.8, OAK, { part: "hall-board" }),
  F("hall-rushes", "rug", "rushes strewn on the stone floor", 4.8, 3.6, 5, 2.4, 0.05, "#9a8a50")];
const KITCHEN = [F("kitchen-table", "table", "a scrubbed kitchen work table", 8.05, 9.35, 1.8, 0.8, 2.5, BOARD, { surface: "a chopping board, kale, onions, a knife and a candle" }), F("kitchen-dresser", "shelves", "a tall dresser of pewter plates, pots and wooden bowls", 11.45, 8.1, 0.5, 1.8, 6, "#6a4a2e", { face: "w", surface: "pewter plates, pots and wooden bowls" })];

const ground = means => ({ id: "ground", name: "The basement: the vaults", spine: [10], well: "n", spirals: [A],
  rooms: [R("vaultn", "cellar", "gtstore", NORTH, "the north vault, the household's great store"), ...(means === "grand" ? [R("prison", "closet", "cell", [2, 8, 3, 4], "the prison cell", { floor: "stone", cover: "vaulted" }), R("vaults", "cellar", "gtcellar", [5, 8, 7, 4], "the south vault, the ale and wine cellar")] : [R("vaults", "cellar", "gtcellar", SOUTH, "the south vault, the ale and wine cellar")])],
  doors: means === "grand" ? [["v", 5, 9, "the iron-bound door of the prison cell"]] : [], wins: [["slit", "n", 4], ["slit", "n", 9], ["slit", "w", 4], ["slit", "w", 10], ["slit", "s", 7]],
  fit: means === "grand" ? [F("cell-straw", "straw", "a straw pallet on the floor", 2.1, 11.15, 1.5, 0.75, 0.3, STRAW), F("cell-ring", "ring", "an iron ring set in the wall, a short chain hanging from it", 2, 11.3, 0.2, 0.3, 3, "#4a4a4e", { face: "e" }), F("cell-bucket", "bucket", "a wooden slop bucket", 4.4, 11.4, 0.5, 0.5, 1.5, "#6e5034"), F("cell-bench", "bench", "a stone bench along the wall, polished by those who waited on it", 2.05, 8.05, 1.9, 0.45, 1.5, STONE, { face: "s" })] : [] });
const guard = { id: "upper", name: "First floor: the guard hall", spine: [4], well: "n", spirals: [A, B], entry: true,
  rooms: [R("guard", "guardroom", "gtguard", NORTH, "the guard hall", { hearth: "n" }), R("barracks", "closet", "gtbarracks", [2, 8, 7, 4], "the garrison's sleeping room"), R("armoury", "closet", "armoury", [9, 8, 3, 4], "the armoury", { floor: "stone" })],
  doors: [["v", 9, 9, "the armoury's iron-bound door"]], gards: [["w", 8, "barracks"]], wins: [["loop", "n", 4], ["loop", "n", 9], ["loop", "w", 4], ["loop", "w", 10], ["loop", "s", 6]],
  fit: [F("guard-table", "table", "a heavy guardroom table with dice, mugs and a candle", 5.4, 4.6, 3, 0.85, 2.5, BOARD, { surface: "dice, mugs and a candle" }), F("guard-bench-1", "tablebench", "a bench at the guards' table", 5.5, 4.12, 2.8, 0.42, 1.8, OAK, { part: "guard-table" }), F("guard-bench-2", "tablebench", "a bench at the guards' table", 5.5, 5.5, 2.8, 0.42, 1.8, OAK, { part: "guard-table" }),
    ...[[5.05, 8.05], [7, 8.05], [7.05, 10.05], [7.05, 11.02], [3.05, 11.02]].map(([x, y], i) => pallet(`garrison-pallet-${i + 1}`, "a man-at-arms's", x, y))] };
const hall = (id, means) => ({ id, name: means === "humble" ? "First floor: the hall" : "Second floor: the hall", spine: means === "humble" ? [10] : [4, 10], well: "s", spirals: means === "humble" ? [A] : [A, B], ...(means === "humble" ? { entry: true } : { chapel: true }),
  rooms: [R("hall", "greathall", "thhall", NORTH, "the hall", { hearth: "n", span: 8, best: true }), means === "humble" ? R("men", "closet", "gtmen", SW, "the serving men's room behind the dais") : R("solar", "bedroom", "gtsolar", SW, "the withdrawing chamber behind the dais"), R("kitchen", "kitchen", "thkitchen", SE, "the kitchen", { hearth: "s", kitchen: true })],
  doors: means === "humble" ? [["v", 7, 9, "the door between the kitchen and the serving men's room"]] : [], gards: [["w", 6, "hall"]], wins: [["seat", "n", 3], ["seat", "n", 9], ["seat", "w", 10], ...(means === "humble" ? [["loop", "s", 4]] : [["seat", "s", 6]]), ["loop", "s", 8]],
  table: { x: 3.1, y: 3.05, w: 0.85, h: 2.7, chairs: "w" }, fit: [...board(...{ humble: ["board on trestles down the hall, wooden trenchers and horn cups on it", "wooden trenchers, horn cups and a loaf"], comfortable: ["trestle table down the hall, laid with pewter and bread", "pewter plates, cups and a loaf"], grand: ["oak table down the hall, laid with pewter and bread", "pewter plates, cups and a loaf"] }[means]), ...(means === "grand" ? [F("hall-hanging", "pegs", "a tapestry of a hunting scene hung on the wall behind the high table", 2.02, 3.2, 0.2, 2.4, 7, "#6a4a5a", { face: "e" }), F("hall-servery", "sideboard", "a plain oak servery at the hall's low end, platters and jugs waiting on it", 11.4, 5.2, 0.55, 1.7, 3, OAK, { face: "w", surface: "platters, jugs and a stack of trenchers" })] : []), ...KITCHEN, ...(means === "humble" ? [] : [F("solar-brazier", "brazier", "an iron brazier of glowing coals, the room's only fire", 6.3, 8.15, 0.6, 0.6, 2.5, "#3a3a3e"), F("solar-settle", "tablebench", "a cushioned settle along the wall", 6.35, 9.1, 0.55, 1.6, 3, OAK), F("solar-table", "table", "a small table with a gaming board and cups", 3.95, 9.65, 1.1, 0.8, 2.5, OAK, { surface: "a gaming board, a jug and two cups" }), ...[9.08, 10.5].map((y, i) => F(`solar-table-chair-${i + 1}`, "chair", "a chair", 4.22, y, 0.55, 0.55, 3, OAK, { part: "solar-table", face: i ? "n" : "s" }))])] });
const bed = { humble: "a plain box bed with wool blankets, the lord's", comfortable: "the lord's bed with woollen curtains", grand: "the lord's great curtained bed hung with embroidered hangings" };
const LORDFIT = means => [F("lord-bed", "bed", bed[means], 2.05, 5.03, 1.95, 1.92, means === "humble" ? 3 : 6, means === "humble" ? "#a89a72" : means === "grand" ? "#8a3b30" : "#8a5a3a", { head: "w", headAt: "w", face: "n", group: "sleep" }), F("lord-chest", "chest", "an iron-bound chest of the lord's clothes", 4.05, 2.05, 1.3, 0.6, 2, CHEST, { face: "s" }), F("lord-table", "nightstand", "a small table by the fire with a jug and a cup", 5.1, 4.1, 0.85, 0.75, 2.5, OAK, { surface: "a jug and a cup" })];
const lords = (id, means) => ({ id, name: "Third floor: the lord's chambers", spine: [4, 10], well: null, spirals: [A, B],
  rooms: [R("lord", "bedroom", "thlord", [2, 2, 6, 5], "the lord's chamber", { hearth: "n" }), R("ante", "closet", "gtante", [8, 2, 4, 5], "the outer chamber, where the chamberlain waits"), R("bower", "bedroom", "gtbower", SW, "the lady's bower"), R("guest", "bedroom", "gtguest", SE, "the guest chamber", { hearth: "s" })],
  doors: [["v", 8, 4, "the door of the lord's chamber"]], gards: [["w", 2, "lord"], ["w", 11, "bower"]], wins: [["seat", "n", 3], ["seat", "n", 9], ["seat", "w", 4], ["seat", "w", 8], ["seat", "s", 6], ["seat", "s", 8]],
  fit: [...LORDFIT(means), pallet("ante-pallet", "the chamberlain's", 8.05, 5.95), F("bower-bed", "bed", "the lady's bed with a woollen coverlet", 5.02, 8.05, 1.93, 1.35, 3, WOOL, { head: "e", headAt: "e", face: "n" }), F("bower-brazier", "brazier", "an iron brazier of glowing coals, the room's only fire", 2.1, 9.7, 0.6, 0.6, 2.5, "#3a3a3e"), F("bower-chest", "chest", "a chest of linen and gowns", 3.1, 11.35, 1.2, 0.6, 2, CHEST, { face: "n" }), F("bower-frame", "desk", "an embroidery frame by the window's light", 6.4, 9.6, 0.55, 1.2, 3, OAK, { face: "w", surface: "a half-worked cloth, coloured wools and a candle" }), F("bower-stool", "stool", "a low stool at the embroidery frame", 5.8, 9.95, 0.5, 0.5, 1.5, OAK, { part: "bower-frame" }), F("bower-spindle", "bucket", "a basket of wool and a spindle", 4.55, 11.35, 0.6, 0.6, 2, "#a08a60"), F("guest-bed", "bed", "a guest's bed with a wool coverlet", 7.05, 8.05, 0.95, 1.9, 2, WOOL, { head: "n", headAt: "n", face: "e", group: "sleep" })] });
const oldLord = { id: "top", name: "Second floor: the lord's chamber", spine: [4, 10], well: null, spirals: [A],
  rooms: [R("lord", "bedroom", "thlord", NORTH, "the lord's chamber", { hearth: "n" }), R("shut", "closet", "lumber", SW, "the shut chamber, full of lumber"), R("chamber", "bedroom", "thchild", SE, "the family's chamber", { hearth: "s" })],
  doors: [], gards: [["w", 2, "lord"]], wins: [["seat", "n", 3], ["seat", "n", 9], ["seat", "w", 4], ["loop", "w", 10], ["loop", "s", 4], ["loop", "s", 8]],
  fit: [...LORDFIT("humble"), F("child-bed-1", "bed", "a plain bed for the children", 7.05, 8.05, 0.95, 1.9, 2, WOOL, { head: "n", headAt: "n", face: "e" }), pallet("family-pallet", "the maid's", 11.05, 8.05, 0.9, 1.9)] };
const walk = spirals => ({ id: "walk", name: "The roofs and the wall walk", walk: true, spirals });

/** Each means' tower: `fore` the stair to the first floor (`w` its width inside, the box one square wider for its wall; humble's stands open), its
    levels bottom up, the yard's size and where the tower's block stands in it, and the ways the yard is laid out (its gate, its lean-tos). */
const yards = (w, own) => [{ gate: 19 }, { gate: 9 }, { gate: 14 }].map((y, i) => ({ ...y, leanTos: own.map(([id, at, W]) => { const x = i === 1 ? w - at - W : at; return { id, rect: [x, 0, W, 4], door: "s", at: x + (W > 5 ? 3 : id === "stable" || id === "byre" ? 2 : 1) }; }) }));
const TOWERS = {
  humble: { fore: null, levels: [ground("humble"), hall("upper", "humble"), oldLord, walk([A])], bar: { w: 25, h: 27 }, yards: yards(25, [["byre", 0, 5], ["stable", 20, 5]]) },
  comfortable: { fore: 2, levels: [ground("comfortable"), guard, hall("top", "comfortable"), lords("fourth", "comfortable"), walk([A, B])], bar: { w: 27, h: 27 }, yards: yards(27, [["byre", 0, 6], ["brewhouse", 8, 4], ["bakehouse", 12, 5], ["stable", 21, 6]]) },
  grand: { fore: 3, levels: [ground("grand"), guard, hall("top", "grand"), lords("fourth", "grand"), walk([A, B])], bar: { w: 28, h: 27 }, yards: yards(28, [["byre", 0, 6], ["brewhouse", 8, 4], ["bakehouse", 12, 5], ["stable", 21, 7]]) }
};
/** Where the block's corner stands in the yard wall's frame: three clear squares to the west turrets, three between the lean-tos and the north ones. */
const AT = [4, 8];
/** The great tower's names by means. */
export const GREAT_WORDS = { humble: "rough stone great tower", comfortable: "grey stone great tower with a forebuilding", grand: "dressed stone great tower with a forebuilding" };

/** The tower's squares on a level: the block and its turrets, and the forebuilding while it stands (its stair and vestibule, its chapel). */
function outlineOf(P, i) {
  const out = new Set(), add = ([x, y, w, h]) => { for (let a = x; a < x + w; a++) for (let b = y; b < y + h; b++) out.add(k2(a, b)); };
  add(BLOCK); TURRETS.forEach(add);
  if (P.fore && i < 3) add([N, 2, P.fore + 1, 10]); else if (!P.fore && i === 0) add([N, 3, 1, 2]);   /* (humble: the masonry under the landing) */
  return out;
}

/** A great tower from a brief: as keep.mjs `keepShell`, which calls it; the place furnished, before its yard is dressed. */
export function greatTowerShell(brief, { words }) {
  const P = TOWERS[brief.means] ?? TOWERS.comfortable, W0 = KEEP_WORDS[brief.means] ?? KEEP_WORDS.comfortable, W = brief.means === "humble" ? { ...W0, roof: "oak shingles" } : W0, ruin = ["crumbling", "fallen"].includes(brief.condition), kept = !ruin;
  const yardNo = (Math.max(1, brief.seed) - 1) % P.yards.length, Yd = P.yards[yardNo], BAR = { x: 0, y: 0, ...P.bar };
  const ox = KEEP_EDGE, oy = KEEP_EDGE, cols = BAR.w + 2 * KEEP_EDGE, rows = BAR.h + 2 * KEEP_EDGE;
  /* T, TR: the tower's frame to the map; YT, YTR: the yard wall's */
  const T = (x, y) => [r3(x + ox + AT[0]), r3(y + oy + AT[1])], TR = (x, y, w, h) => ({ x: r3(x + ox + AT[0]), y: r3(y + oy + AT[1]), w, h });
  const YT = (x, y) => [x + ox, y + oy], YTR = (x, y, w, h) => ({ x: x + ox, y: y + oy, w, h });
  const levels = ruin ? [P.levels[0]] : P.levels, ids = levels.map(L => L.id), floors = [], stairs = [], STACK = { humble: "#80776a", comfortable: "#85837d", grand: "#9a9284" }[brief.means];
  const leanTos = Yd.leanTos.map(l => ({ ...l, ...LEANTOS[l.id], R: { x: l.rect[0], y: l.rect[1], w: l.rect[2], h: l.rect[3] } }));
  const fw = P.fore, wallWords = `the great tower's wall of ${W.stone}, ten feet thick, solid stone`;

  for (const [i, L] of levels.entries()) {
    const elev = 10 * i, rooms = [], openings = [], pieces = [], roofs = [], outline = outlineOf(P, i), used = new Set();
    const room = (id, purpose, rect, label, extra = {}) => { rooms.push({ id: `tower-${id}`, purpose, zone: ZONE[purpose] ?? "private", label, ...TR(...rect), floor: FLOOR[purpose] ?? "stone", bld: "tower", ...(purpose === "stairway" ? { cover: "roofed" } : IN_WALL.has(purpose) ? { inWall: true } : {}), ...extra }); for (let x = rect[0]; x < rect[0] + rect[2]; x++) for (let y = rect[1]; y < rect[1] + rect[3]; y++) used.add(k2(x, y)); };
    const op = (kind, o, l, t, extra = {}) => openings.push({ kind, ...(o === "h" ? { a: T(t, l), b: T(t + 1, l) } : { a: T(l, t), b: T(l, t + 1) }), bld: "tower", ...extra });
    const face = (kind, x, y, d, extra) => d === "n" ? op(kind, "h", y, x, extra) : d === "s" ? op(kind, "h", y + 1, x, extra) : d === "w" ? op(kind, "v", x, y, extra) : op(kind, "v", x + 1, y, extra);
    const lines = [];   /* (runs of solid wall kept in one piece: a small window's three squares) */
    /* the spirals: each in its corner, a turret room of its own behind a stout door */
    for (const s of L.spirals) {
      room(`stair-${s.id}`, L.walk ? "caphouse" : "stairway", [s.x, s.y, SPIRAL, SPIRAL], L.walk ? "the caphouse: a little stone room with its own roof over the head of the spiral stair" : `the ${s.id === "a" ? "great" : "lord's own"} spiral stair in the corner turret`);
      op("door", ...s.door, { label: L.walk ? "the caphouse's stout door out onto the wall walk" : "the door of the spiral stair", spiral: true });
      if (L.walk) continue;
      room(`lobby-${s.id}`, "wallpass", [...s.lobby, 1, 1], "the lobby of the spiral stair, in the thickness of the wall"); face("gap", ...s.lobby, s.open, { label: "the open mouth of the stair's lobby" });
    }
    for (const [sid, [h0, h1], y] of STACKS) pieces.push({ id: `tower-stack${sid}-${L.id}`, kind: "chimney", ...(i < (P.levels.findIndex(q => q.rooms?.some(r => r.hearth === (sid ? "s" : "n")))) ? { solid: true } : {}), label: L.walk ? "the head of one of the tower's chimney stacks, rising above the parapet" : i ? `the ${sid ? "south" : "north"} chimney stack, built up the outside of the tower's wall` : `the foot of the ${sid ? "south" : "north"} chimney stack, built up against the outside of the tower's wall`, ...TR(h0, y, r3(h1 - h0), 1), z: L.walk ? 14 : 12 + elev, color: STACK, keep: true });
    if (L.walk) roofLevel({ P, L, W, room, roofs, TR, brief });
    else {
      for (const r of L.rooms) room(r.id, r.purpose, r.rect, r.label, { kit: r.kit, ...(r.floor ? { floor: r.floor } : {}), ...entryFacts(r, brief.means) });
      for (const [o, l, t, label] of L.doors) op("door", o, l, t, { label });
      const nameOf = id => L.rooms.find(r => r.id === id).label, at = (x, y) => L.rooms.find(r => inR(r.rect, x, y));
      /* the spine: its doorways, and the well's niche */
      for (const x of L.spine) { room(`spine-${x}`, "wallpass", [x, SPINE, 1, 1], "a doorway through the spine wall"); face("door", x, SPINE, "n", { label: `the door through the spine wall into ${at(x, SPINE + 1).label.replace(/,.*/, "")}` }); face("gap", x, SPINE, "s", { label: "the open side of the doorway through the spine wall" }); }
      if (L.well) { room("well", "wallpass", [7, SPINE, 1, 1], "the well's niche in the spine wall"); face("gap", 7, SPINE, L.well, { label: "the arch of the well's niche" });
      pieces.push({ id: "vault-well", kind: "wellhead", label: i ? "the well shaft's stone mouth in the spine wall, a windlass over it" : "the tower's own well: a stone ring in a niche of the spine wall, with a windlass and a bucket", ...TR(7.08, SPINE + 0.08, 0.84, 0.84), z: 3, color: STONE, face: L.well, niche: true, keep: true }); }   /* (none on the lord's own floors: nobody draws water through his chamber) */
      /* the wall's two squares: garderobes (the door square, the seat's behind it), window seats two squares deep, loops and slits at the back of a splayed recess */
      const BACK = { n: "s", s: "n", w: "e", e: "w" }, cells = (d, p) => ({ n: [[p, 1], [p, 0]], s: [[p, 12], [p, 13]], w: [[1, p], [0, p]] })[d], both = (d, p) => ({ n: [p, 0, 1, 2], s: [p, 12, 1, 2], w: [0, p, 2, 1] })[d];
      for (const [d, p, off] of L.gards ?? []) { const [door, seat] = cells(d, p), what = /guest|children/.test(nameOf(off)) ? "the chamber" : nameOf(off);
        room(`garderobe-${off}`, "garderobe", both(d, p), `the garderobe off ${what}`); face("door", ...door, BACK[d], { label: `the door of the garderobe off ${what}` });
        pieces.push({ id: `tower-garderobe-${off}`, kind: "garderobe", label: "a garderobe: a stone seat with a wooden lid over a chute through the wall", ...TR(seat[0] + 0.1, seat[1] + 0.1, 0.8, 0.8), z: 3, color: STONE, face: BACK[d], keep: true }); }
      for (const [kind, d, p] of L.wins) { const [inner, outer] = cells(d, p), off = at(...{ n: [p, 2], s: [p, 11], w: [2, p] }[d]), what = !off || /guest|children/.test(off.label) ? "the chamber" : off.label.replace(/,.*/, "");
        if (ruin && d === "s") continue;   /* (the breach took that wall) */
        if (kind === "seat") { const id = `seat-${d}-${p}`, ns = d !== "w", q = both(d, p);
          room(id, "embrasure", q, `the window seat off ${what}`); face("gap", ...inner, BACK[d], { label: "the open side of the window seat's recess" });
          face("window", ...outer, d, { label: brief.means === "humble" ? "a small leaded window with wooden shutters at the end of the window seat" : brief.means === "grand" ? "a glazed window with leaded panes at the end of the window seat" : "a half-glazed window with shutters at the end of the window seat" });
          for (const k of [0, 1]) pieces.push({ id: `tower-${id}-${k + 1}`, kind: "windowseat", label: brief.means === "humble" ? "a plain stone bench along the side of the window recess" : "a stone window seat with a cushion along the side of the recess", ...TR(ns ? q[0] + (k ? 0.68 : 0.04) : q[0] + 0.15, ns ? q[1] + 0.15 : q[1] + (k ? 0.68 : 0.04), ns ? 0.28 : 1.7, ns ? 1.7 : 0.28), z: 1.5, color: STONE, keep: true });
          continue; }
        room(`recess-${d}-${p}`, "embrasure", [...inner, 1, 1], `the splayed recess of a ${kind === "slit" ? "narrow slit" : "small window"} off ${what}`); face("gap", ...inner, BACK[d], { label: "the open side of the window's recess" });
        const extra = kind === "slit" ? { slit: true, label: "a narrow slit window at the back of its splayed recess" } : { label: "a small window at the back of its recess in the thick wall" };
        face("window", ...outer, d, extra); face("window", ...outer, BACK[d], { ...extra, inner: true });
        lines.push(d === "w" ? [0, p - 1, 1, 3] : [p - 1, outer[1], 3, 1]); }
      /* the fires, each half's over one another */
      for (const r of L.rooms.filter(q => q.hearth)) { const [h0, h1] = r.hearth === "n" ? HN : HS, y = r.hearth === "n" ? r.rect[1] : r.rect[1] + r.rect[3] - 0.85, big = r.kitchen || r.purpose === "greathall";
        pieces.push({ id: `${r.kit}-hearth`, kind: "hearth", label: r.purpose === "guardroom" ? "a wide plain stone fireplace with a log fire" : hearthWords(r, brief.means), ...TR(h0, y, r3(h1 - h0), 0.85), z: big ? 5 : 4, color: STONE, face: r.hearth === "n" ? "s" : "n", glow: "#ff8a20", keep: true }); }
      if (kept) for (const q of L.fit ?? []) pieces.push({ ...q, ...TR(q.x, q.y, q.w, q.h), keep: true });
      if (L.table) pieces.push(...tablePieces(L.table, { rect: NORTH }, brief.means, TR));
      if (ruin) { room("breach", "wallpass", [5, 12, 3, 2], "a breach broken through the tower's wall to the footing, heaped with fallen stone", { floor: "earth" }); for (let x = 5; x < 8; x++) for (const [y, d] of [[13, "s"], [12, "n"]]) face("gap", x, y, d, { broken: true, label: "a breach in the tower's wall, its stones fallen to the footing", keepBreach: true }); }
      wayIn({ i, L, fw, ruin, brief, W, room, op, face, pieces, stairs, TR, T, rooms, lines });
    }
    /* the solid stone: all of the tower's squares nothing was made in */
    const left = [...outline].filter(k => !used.has(k)), inWalk = L.walk, run = new Set();
    for (const l of lines) for (let x = l[0]; x < l[0] + l[2]; x++) for (let y = l[1]; y < l[1] + l[3]; y++) { if (used.has(k2(x, y)) || !outline.has(k2(x, y)) || run.has(k2(x, y))) throw new Error(`A great tower's window at ${l} on ${L.id} has no wall of its own.`); run.add(k2(x, y)); }
    if (!inWalk) for (const q of [...lines.map(l => ({ x: l[0], y: l[1], w: l[2], h: l[3] })), ...decompose(left.filter(k => !run.has(k)))]) room(`wall-${q.x}-${q.y}`, "wallstone", [q.x, q.y, q.w, q.h], wallWords, { solid: true, floor: "walltop" });
    if (fw && i >= 3) roofs.push({ ...TR(N, 2, fw + 1, 10), label: `the forebuilding's lean-to roof of ${W.roof}, sloping down from the tower's wall`, below: i - 2, bld: "tower", form: "leanto", high: "w" });
    const yo = new Set([...outline].map(k => { const [x, y] = k.split(",").map(Number); return k2(x + AT[0], y + AT[1]); }));
    yardLevel({ L, elev, ground: !i, rooms, openings, pieces, roofs, P: { bar: BAR, stair: null }, W, brief, BAR, outline: yo, gx: Yd.gate, gateBox: null, leanTos, TR: YTR, T: YT, stairs, ruin });
    floors.push({ id: L.id, name: L.name, elev, height: 10, outside: i ? "below" : "yard", rooms, walls: wallsOf(rooms, { outline: yo, BAR, ox, oy, pieces, thin: i ? "" : "nwes" }), openings, pieces, lights: [], ...(roofs.length ? { roofs } : {}) });
  }
  /* the spirals, the same squares on every level each serves; a ruin's are stumps */
  for (const s of [A, B]) {
    const on = ids.filter(id => levels.find(L => L.id === id).spirals.some(q => q.id === s.id)), [x, y] = T(s.x, s.y); if (!on.length) continue;
    if (ruin) { floors[0].pieces.push({ id: `stair-spiral-${s.id}-stump`, kind: "spiral", label: "the stump of the stone spiral stair, its upper turns fallen in", x: x + 0.04, y: y + 0.04, w: SPIRAL - 0.08, h: SPIRAL - 0.08, z: 2, color: STONE, face: s.face, spiral: true, walled: true, fallen: true, keep: true, bld: "tower" }); continue; }
    const sp = spiralStair({ x, y, face: s.face }, on, { id: `stair-spiral-${s.id}` });
    stairs.push(...sp.stairs.map(q => ({ ...q, bld: "tower" })));
    for (const f of floors) if (sp.pieces[f.id]) { const q = { ...sp.pieces[f.id], bld: "tower", walled: true }; if (f.id === "walk") q.label = "the head of the spiral stair inside the caphouse, a low stone kerb round its well"; if (f.id === "ground") q.entry = true; f.pieces.push(q); }   /* (the basement is reached only down the spiral) */
  }
  const bx = [-1, -1, N + (fw ? fw + 2 : 2), N + 2];
  const buildings = [{ id: "tower", type: "keep", cls: "strong", kind: GREAT_WORDS[brief.means], box: TR(...bx), floors: ids, main: true }, ...leanTos.map(l => ({ id: l.id, type: l.id, cls: l.cls, kind: l.words[brief.means], box: YTR(l.R.x, l.R.y, l.R.w, l.R.h), floors: ["ground"], main: false }))];
  const shell = { schema: 2, site: "keep", keep: { great: true, chutes: levels.flatMap(L => (L.gards ?? []).map(([, p]) => TR(-2, p - 1, 2, 3))), bar: YTR(0, 0, BAR.w, BAR.h), yard: YTR(0, 0, BAR.w, BAR.h), tower: { ...buildings[0].box }, stone: W.stone, layout: { yard: yardNo, turn: "" } },
    id: `brief-keep-medium-${brief.means}-${brief.seed}`, name: words.name, kind: words.kind, condition: words.condition, cols, rows, brief, buildings, stairs, yard: { ground: "grass", paths: [] }, floors };
  const own = new Set(floors[0].pieces.map(p => p.id)), place = furnish(shell, { seed: brief.seed });
  if (ruin) { asTheTwin(place, own, TR(5, 12, 3, 2));
    /* its floors and roof came down into the vaults: drifts of stone and great broken beams along the walls, what stood there buried, clear of the doors, the well and the breach */
    const g = place.floors[0], drifts = [[5, 2.05, 3.2, 1.5], [2.05, 5.1, 1.5, 1.8], [8.1, 8.05, 1.7, 1.1]].map((r, n) => ({ id: `fallen-floors-${n + 1}`, kind: "rubble", label: "a drift of fallen stone and great broken beams, all that is left of the floors above", ...TR(...r), z: 2.5, color: "#7a7268", keep: true, fallen: true, bld: "tower" }));
    const gone = new Set(g.pieces.filter(p => !own.has(p.id) && drifts.some(d => p.x < d.x + d.w && p.x + p.w > d.x && p.y < d.y + d.h && p.y + p.h > d.y)).map(p => p.id));
    g.pieces = [...g.pieces.filter(p => !gone.has(p.id) && !gone.has(p.on)), ...drifts]; g.lights = g.lights.filter(l => !gone.has(l.fixture));
    for (const p of place.floors[0].pieces) { if (p.kind === "oven") p.fallen = true; if (p.kind === "wellhead") { p.fallen = true; p.label = "the tower's old well, its stone ring cracked and half choked with fallen stone"; } } }
  giveBuildings(place);
  place.yard.paths = keepPaths(place);
  return place;
}

/** The way in on one level: humble's open stone stair up the east face to a landing; the forebuilding's door, stair and vestibule; on the
    entrance floor the passage through the wall with its two doors; over the vestibule the chapel. */
function wayIn({ i, L, fw, ruin, brief, W, room, op, face, pieces, stairs, TR, T, rooms, lines }) {
  const wd = fw ?? 1, treads = fw ? [N, 5, fw, 6] : [N, 5, 1, 5], [fx, fy] = T(treads[0], treads[1]), foot = `${fw ? "the forebuilding's" : "the open"} stair`;
  const box = { x: fx + 0.04, y: fy + 0.04, w: treads[2] - 0.08, h: treads[3] - 0.08 };
  if (i === 0) {
    if (fw) { room("fore", "stairway", treads, "the stair inside the forebuilding, up to the tower's first floor"); room("fore-door", "lobby", [N + 1, 11, 1, 1], "the doorway of the forebuilding");
      op(ruin ? "gap" : "door", "h", 12, N + 1, { front: true, label: ruin ? "the forebuilding's empty doorway" : brief.means === "grand" ? "the forebuilding's door, studded oak under a carved stone lintel" : "the forebuilding's iron-studded oak door" }); op("gap", "h", 11, N + 1, { label: "the inner side of the forebuilding's doorway, at the foot of the stair", foot: true }); }
    if (ruin) { pieces.push({ id: "fore-stump", kind: "stepstump", label: "the broken stump of the stair to the first floor, its upper steps fallen in a heap", ...box, z: 3, color: STONE, face: "s", ...(fw ? {} : { outdoor: true }), fallen: true, ...(fw ? { niche: true } : {}), keep: true, bld: "tower" }); return; }
    pieces.push({ id: "tower-stair-up", kind: "stairs", label: fw ? "a broad flight of stone steps going up inside the forebuilding to the tower's door on the first floor" : "a steep outside stair of stone against the tower's wall, up to the door on the first floor", ...box, z: 9, color: STONE, face: "s", landing: 1, stair: "tower-stair", floor: "ground", keep: true, bld: "tower", ...(fw ? {} : { outdoor: true }) });
    stairs.push({ id: "tower-stair", lower: "ground", upper: "upper", x: fx, y: fy, w: treads[2], h: treads[3], footFace: "s", headFace: "n", bld: "tower" }); return;
  }
  if (i > 2 || (!fw && i > 1)) return;
  if (i === 1) {
    room("lobby", "lobby", [12, 4, 2, 1], "the entrance passage through the thickness of the wall");
    face("door", 13, 4, "e", { front: true, label: "the tower's one door, heavy oak boarded with iron, on the first floor" }); face("portcullis", 12, 4, "w", { label: "the yett: a hinged iron grille swung back against the wall", yett: true, open: true });
    if (fw) room("vestibule", "stairway", [N, 3, wd, 8], "the forebuilding's vestibule, a stone landing before the tower's door at the head of the stair");
    if (fw > 2) pieces.push({ id: "vestibule-bench", kind: "bench", label: "a stone bench where visitors wait", ...TR(N + 0.9, 3.05, 1.9, 0.45), z: 1.5, color: STONE, face: "s", keep: true });
    if (!fw) rooms.push({ id: "tower-landing", purpose: "stairhead", zone: "wall", label: "the stone landing at the head of the outside stair, before the tower's door", ...TR(N, 3, 1, 2), floor: "stone", bld: "tower", open: true });
    pieces.push({ id: "tower-stair-down", kind: "stairwell", label: fw ? "the open well of the stone steps down inside the forebuilding" : "the head of the outside stone stair, open to the yard below", ...box, z: 3, color: "#5d5850", face: "n", landing: 1, stair: "tower-stair", floor: "upper", keep: true, bld: "tower" });
  } else if (L.chapel) {
    room("chapel-pass", "wallpass", [12, 4, 2, 1], "the passage through the wall to the chapel"); face("door", 12, 4, "w", { label: "the chapel's door off the hall" }); face("gap", 13, 4, "e", { label: "the open end of the chapel's passage" });
    room("chapel", "closet", [N, 3, wd, 8], "the chapel over the forebuilding's stair", { kit: "gtchapel", floor: "stone" });
    pieces.push({ id: "chapel-altar", kind: "altar", label: `a small stone altar with ${brief.means === "grand" ? "an embroidered" : "a linen"} cloth and two candles`, ...TR(N + 0.2, 10.15, wd - 0.4, 0.75), z: 3.2, color: "#b0a898", face: "n", keep: true });
    pieces.push({ id: "chapel-chest", kind: "chest", label: "a locked chest for the vestments and the cup", ...TR(N + 0.05, 3.05, wd - 0.9, 0.5), z: 2, color: CHEST, face: "s", keep: true });
    for (const [n, y] of (wd > 2 ? [6.05, 8.05] : [7.05]).entries()) pieces.push({ id: `chapel-bench-${n + 1}`, kind: "bench", label: "a plain bench facing the altar", ...TR(N + 0.05, y, wd > 2 ? 1.9 : 1.1, 0.42), z: 1.8, color: BOARD, face: "s", keep: true });
    /* its east windows, small, through the forebuilding's one square of wall */
    for (const y of [4, 8]) { const extra = { label: "a small round-headed chapel window" }; face("window", N + wd, y, "e", extra); face("window", N + wd, y, "w", { ...extra, inner: true }); lines.push([N + wd, y - 1, 1, 3]); }
  }
  void rooms; void W;
}

/** The top: the walk two squares wide on the wall's thickness, the caphouses over the stairs, little roofs on the other turrets, the twin
    roofs inside the walk and the lead gutter between them that joins its two sides. */
function roofLevel({ P, L, W, room, roofs, TR }) {
  const has = q => L.spirals.some(s => q[0] === s.x && q[1] === s.y), caps = [];
  for (const [x, y, sx, sy] of [[-1, -1, -1, -1], [13, -1, 12, 0], [-1, 13, 0, 12], [13, 13, 13, 13]]) if (!has([sx, sy])) caps.push([x, y, 2, 2]);
  const taken = new Set([...caps, ...L.spirals.map(s => [s.x, s.y, 2, 2]), [2, 2, 10, 5], [2, 8, 10, 4]].flatMap(([x, y, w, h]) => Array.from({ length: w * h }, (_, i) => k2(x + (i % w), y + Math.floor(i / w)))));
  /* (a caphouse's turret: the squares round it on the outer side are its own thick wall) */
  const skin = L.spirals.flatMap(s => (s.id === "a" ? [[12, -1], [13, -1], [14, -1], [14, 0], [14, 1]] : [[-1, 12], [-1, 13], [-1, 14], [0, 14], [1, 14]]));
  for (const q of decompose(skin.map(p => k2(...p)))) room(`cap-${q.x}-${q.y}`, "wallstone", [q.x, q.y, q.w, q.h], `the caphouse's thick wall of ${W.stone}`, { solid: true, floor: "walltop" });
  const free = [...outlineOf(P, 9)].filter(k => !taken.has(k) && !skin.some(p => k2(...p) === k) && !/^\d+,7$/.test(k) || (/^(\d+),7$/.test(k) && [0, 1, 12, 13].includes(+k.split(",")[0])));
  for (const q of decompose(free)) room(`walk-${q.x}-${q.y}`, "thwalk", [q.x, q.y, q.w, q.h], `the wall walk round the top of the tower: ${W.stone} flags on the wall's thickness behind a crenellated parapet`, { open: true });
  room("gutter", "thwalk", [2, SPINE, 10, 1], "the wide lead gutter between the tower's two roofs, sheets of dull blue-grey lead with raised seams, a way across from walk to walk", { open: true, floor: "lead" });
  for (const [y, h, w] of [[2, 5, "north"], [8, 4, "south"]]) roofs.push({ ...TR(2, y, 10, h), label: `the tower's ${w} steep gabled roof of ${W.roof}, inside the wall walk`, below: 0, bld: "tower", form: "gable", ridge: "x", own: true });
  for (const c of caps) roofs.push({ ...TR(...c), label: `the little pyramid roof of ${W.roof} on a corner turret`, below: 0, bld: "tower", form: "hip", own: true });
}

const ZONE = { greathall: "public", guardroom: "public", kitchen: "service", cellar: "service", bedroom: "private", closet: "private", wallstone: "wall", embrasure: "wall", wallpass: "corridor", garderobe: "private", lobby: "public", stairway: "corridor", thwalk: "wall", caphouse: "wall" };
const FLOOR = { bedroom: "planks", closet: "planks", wallstone: "walltop" };
