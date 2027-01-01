/* An old road post (0.21.2, "Real ruins"): the first place built whole and then ruined by its own history. A walled changing station on an old
   road: a gate with a porter's lodge, a hall with its kitchen and the keeper's room, three rooms for travellers, a stable with a cart bay and a
   farrier's corner, and one level of cellars shared by them all. Rhea, 2026-12-30: a ruin is "a group of buildings above and below ground", "a
   place that is interesting to explore", and "figure out what the place was first then make them into ruins so you have a guide to follow".
   So: `wholePost` builds it as it stood; `ruinPost` runs its events over it in order (`EVENTS`), and every wall that is down, every heap, pit and
   missing thing carries the event that did it (`cause`). `historyProblems` checks both ways: nothing broken without an event, no event without a mark.
   Coordinates here are the yard wall's own: its north-west corner is 0, 0, and OX, OY put it on the map. Pure logic, no Foundry globals. */
import { kindOf } from "./catalog.mjs";
import { segments, WAY, openingSquares } from "./place.mjs";
import { stampFacts } from "./surroundings.mjs";
import { landFits, landSpot, landTrees, groundOfLand, seasonOfLand } from "./yard.mjs";

const r3 = v => Math.round(v * 1000) / 1000;
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const hashOf = str => [...String(str)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const meets = (a, b, m = 0) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;

/** The kinds of place with one plan of their own: kept apart from BUILDINGS (brief.mjs), since they are laid out by hand, not by strips of rooms. */
export const POSTS = { roadpost: { label: "Old road post (hall, stable, gate, cellars below)", post: true, cls: "strong", words: { comfortable: "old road post" } } };
export const POST_STATES = { kept: "Kept: the road still in use", abandoned: "Shut up and left", crumbling: "A ruin, much of it standing", fallen: "A ruin, its stone carted off" };
/** Its own part of a brief: one size, one set of means, no floors to pick; its cellars are always there. */
export function postBrief(out) { const c = { worn: "kept", tended: "kept", defiled: "abandoned" }[out.condition] ?? out.condition; return { kind: "roadpost", size: "medium", means: "comfortable", condition: c, seed: out.seed, upper: 0, cellar: false }; }

const OX = 4, OY = 4, W = 24, H = 20;
export const POST = { cols: W + 8, rows: OY + H + 6, wall: { x: OX, y: OY, w: W, h: H } };

/** What happened to it, in order. `did`: for the GM, what each left behind; `far`: only in a ruin that has fallen further. */
export const EVENTS = [
  { id: "left", title: "Shut up and left in good order", did: "The road stopped paying and the post was closed. They took the beds, the tools, the horses and the gate's two leaves with them, so there is nothing of use lying about, and no sign of a fight." },
  { id: "roofs", title: "The roofs went", did: "With nobody to mend them the slates slid, the timbers rotted and the roofs came down inside the walls. Slate lies in heaps in the rooms. The stable's thin walls, laid in clay, slumped to knee height once the rain got in. Where a roof fell outward it took the top of a wall with it, and trees have seeded in the hall." },
  { id: "stack", title: "The kitchen chimney fell", did: "The tall kitchen stack came down across the kitchen and straight through the floor, where the old hatch had left it weak. It left a hole and a steep slope of rubble into the store below: a second way down." },
  { id: "tree", title: "A great tree came down on the corner", did: "A storm threw a big old tree across the corner of the yard wall by the stable. Its trunk still lies over the fallen stones, with its torn-up roots outside: the easy way in, but not a quiet one." },
  { id: "water", title: "Water and frost", did: "The covered drain choked, and its covers cracked and sank. The yard sank into a wet hollow over it, and frost split the back wall, leaving a cleft one person wide behind the wood yard, east of the keeper's room. The drain's own channel lies open under the front wall: a Small creature can crawl through it." },
  { id: "diggers", title: "Relic hunters dug here", did: "Within living memory somebody dug two square pits, three feet deep. One went down beside the gate and brought its pier over; the other stopped on the stone vault of the cool room. Below, they hacked open the locked recess in the cool room and forced the strongbox in it. It was empty: the takings had left with the keeper." },
  { id: "carted", title: "The good stone was carted off", far: true, did: "People who needed stone came with carts and took the walls down to knee height, and here and there to the footings, wherever a cart could reach. They took the squared stones, the good slates, the trough and the mounting block, and left the corners standing." }
];

const room = (id, purpose, zone, label, x, y, w, h, floor, bld) => ({ id, purpose, zone, label, x, y, w, h, floor, bld });
const wall = (x0, y0, x1, y1, kind, bld, more = {}) => ({ a: [x0, y0], b: [x1, y1], kind, ...(bld ? { bld } : {}), ...more });
const op = (kind, x0, y0, x1, y1, label, more = {}) => ({ kind, a: [x0, y0], b: [x1, y1], label, ...more });
const thing = (id, kind, label, x, y, w, h, z, color, more = {}) => ({ id, kind, label, x, y, w, h, z, color, ...more });
const OAK = "#7a5434", DARK = "#5a3c22", STONE = "#8a847a", IRONGREY = "#6b6a66";

/* ---------- as it stood ---------- */
function groundFloor() {
  const f = { id: "ground", name: "Ground floor", elev: 0, height: 10, outside: "yard", rooms: [], walls: [], openings: [], pieces: [], lights: [], roofs: [] }, R = f.rooms, O = f.openings, P = f.pieces;
  R.push(room("kitchen", "kitchen", "service", "the kitchen", 0, 0, 4, 5, "stone", "hall"), room("hall", "greathall", "public", "the travellers' hall", 4, 0, 10, 5, "stone", "hall"), room("keeper", "bedroom", "private", "the keeper's room", 14, 0, 4, 5, "planks", "hall"));
  for (const [i, y] of [5, 9, 13].entries()) R.push(room(`guest-${i + 1}`, "bedroom", "private", ["the first travellers' room", "the second travellers' room", "the guards' room"][i], 20, y, 4, 4, "planks", "rooms"));
  R.push(room("lodge", "lodge", "public", "the porter's lodge", 13, 16, 4, 4, "stone", "lodge"));
  R.push(room("stable", "stable", "public", "the stable", 0, 6, 4, 5, "earth", "stable"), room("cartbay", "cartshed", "public", "the cart bay", 0, 11, 4, 2, "earth", "stable"), room("farrier", "shed", "public", "the farrier's corner", 0, 13, 4, 3, "earth", "stable"));
  f.walls.push(wall(0, 0, W, 0, "barmkin"), wall(0, H, W, H, "barmkin"), wall(0, 0, 0, H, "barmkin"), wall(W, 0, W, H, "barmkin"),
    wall(0, 5, 18, 5, "outer", "hall"), wall(18, 0, 18, 5, "outer", "hall"), wall(4, 0, 4, 5, "inner", "hall"), wall(14, 0, 14, 5, "inner", "hall"),
    wall(20, 5, W, 5, "outer", "rooms"), wall(20, 5, 20, 17, "outer", "rooms"), wall(20, 17, W, 17, "outer", "rooms"), wall(20, 9, W, 9, "inner", "rooms"), wall(20, 13, W, 13, "inner", "rooms"),
    wall(13, 16, 17, 16, "outer", "lodge"), wall(13, 16, 13, H, "outer", "lodge"), wall(17, 16, 17, H, "outer", "lodge"),
    wall(0, 6, 4, 6, "outer", "stable", { timber: true }), wall(4, 6, 4, 16, "outer", "stable", { timber: true }), wall(0, 16, 4, 16, "outer", "stable"), wall(0, 11, 4, 11, "inner", "stable", { timber: true }), wall(0, 13, 4, 13, "inner", "stable"));
  /* ways */
  O.push(op("door", 11, H, 12, H, "the yard gate, a pair of heavy oak leaves", { front: true, pair: "yard-gate" }), op("door", 12, H, 13, H, "the yard gate, a pair of heavy oak leaves", { front: true, pair: "yard-gate" }));
  O.push(op("door", 8, 5, 9, 5, "the hall's double door to the yard", { bld: "hall", pair: "hall-door" }), op("door", 9, 5, 10, 5, "the hall's double door to the yard", { bld: "hall", pair: "hall-door" }),
    op("door", 4, 3, 4, 4, "the door between the hall and the kitchen", { bld: "hall" }), op("door", 2, 5, 3, 5, "the kitchen's door to the yard", { bld: "hall" }), op("door", 14, 1, 14, 2, "the door of the keeper's room", { bld: "hall" }));
  for (const [i, y] of [5, 9, 13].entries()) O.push(op("door", 20, y + 1, 20, y + 2, `the door of ${R.find(r => r.id === `guest-${i + 1}`).label}`, { bld: "rooms" }), op("window", 20, y + 2, 20, y + 3, "a small shuttered window", { bld: "rooms" }));
  O.push(op("door", 13, 17, 13, 18, "the lodge's door, facing the gate way", { bld: "lodge" }), op("window", 13, 18, 13, 19, "the porter's window on the gate", { bld: "lodge" }), op("window", 14, 16, 15, 16, "a window on the yard", { bld: "lodge" }));
  for (const y of [7, 8, 9]) O.push(op("gap", 4, y, 4, y + 1, "the stable's open front", { bld: "stable", way: true }));
  for (const y of [11, 12]) O.push(op("gap", 4, y, 4, y + 1, "the cart bay's open front", { bld: "stable", way: true }));
  O.push(op("gap", 4, 14, 4, 15, "the farrier's open front", { bld: "stable", way: true }));
  for (const [x, y, x1, y1] of [[0, 5, 1, 5], [5, 5, 6, 5], [6, 5, 7, 5], [11, 5, 12, 5], [12, 5, 13, 5], [15, 5, 16, 5], [18, 2, 18, 3]]) O.push(op("window", x, y, x1, y1, "a shuttered window", { bld: "hall" }));
  /* the kitchen: the hearth in the gable under its tall stack, the oven beside it, the hatch to the store below */
  P.push(thing("kitchen-hearth", "hearth", "the kitchen's wide fireplace with a spit and a pot on its hook", 0.1, 1.05, 0.85, 1.85, 5, STONE, { face: "e", glow: "#ff8a20" }), thing("kitchen-stack", "chimney", "the kitchen's tall chimney stack, built against the outside of the wall", -0.95, 1.1, 1, 1.75, 14, "#85837d"),
    thing("kitchen-oven", "oven", "a domed stone bread oven", 1.1, 0.15, 1.3, 0.85, 4, "#7a6a5a", { face: "s" }), thing("kitchen-sink", "trough", "a shallow stone sink", 2.6, 0.2, 1.2, 0.6, 2.5, STONE, { face: "s" }),
    thing("kitchen-table", "table", "a scrubbed kitchen work table", 0.2, 4.05, 1.6, 0.8, 2.5, OAK, { surface: "a chopping board, kale, onions and a knife" }), thing("kitchen-quern", "stump", "a stone hand quern on a block", 3.2, 4.2, 0.65, 0.65, 2, STONE, { round: true, draw: "quern" }),
    thing("kitchen-hatch", "trapdoor", "a plank hatch in the floor, open, a ladder down to the kitchen store", 2.05, 2.05, 0.9, 0.9, 0.1, "#3a3028", { over: { floor: "cellar", room: "the kitchen store" } }));
  /* the hall: long tables, a wall hearth, and the road's stopping places cut in stone by the keeper's door */
  P.push(thing("hall-hearth", "hearth", "the hall's stone fireplace, a log fire burning", 8.1, 0.1, 1.8, 0.85, 5, STONE, { face: "s", glow: "#ff8a20" }), thing("hall-stack", "chimney", "the hall's chimney stack, built against the outside of the wall", 8.2, -0.95, 1.6, 1, 12, "#85837d"),
    thing("hall-list", "roadlist", "a tall stone slab set in the wall, the road's stopping places cut into it in rows", 13.72, 2.4, 0.24, 1.9, 6, "#a9a69c", { face: "w", draw: "roadlist" }));
  for (const [i, x, w] of [[1, 5.05, 2.9], [2, 10.05, 2.85]]) P.push(thing(`hall-table-${i}`, "table", "a long oak table for travellers", x, 2.52, w, 0.86, 2.5, OAK, { surface: "wooden bowls, a jug and a loaf" }), thing(`hall-bench-${i}a`, "tablebench", "a long bench", x + 0.1, 2.05, w - 0.2, 0.42, 1.5, DARK, { part: `hall-table-${i}` }), thing(`hall-bench-${i}b`, "tablebench", "a long bench", x + 0.1, 3.43, w - 0.2, 0.42, 1.5, DARK, { part: `hall-table-${i}` }));
  P.push(thing("hall-casks", "casks", "a rack of ale casks", 10.95, 0.08, 1.9, 0.9, 3.5, "#6b4a2b", { face: "s" }), thing("hall-sideboard", "sideboard", "a sideboard", 4.9, 0.15, 1.9, 0.6, 3, OAK, { face: "s", surface: "jugs and bowls" }));
  /* the keeper's room, the stair down in it under the keeper's eye */
  P.push(thing("keeper-bed", "bed", "the keeper's bed with a wool blanket", 16, 3.75, 1.95, 1.2, 2, "#7a5a3a", { face: "n" }), thing("keeper-desk", "desk", "the keeper's writing desk", 14.2, 2.9, 0.75, 1.5, 2.5, OAK, { face: "e", surface: "a ledger, an ink pot and a candle" }), thing("keeper-chest", "chest", "an iron-bound strongbox", 17.3, 1.4, 0.6, 1, 2, DARK, { face: "w" }));
  for (const [i, y] of [5, 9, 13].entries()) { const n = `guest-${i + 1}`; P.push(thing(`${n}-bed-1`, "bed", "a plain bed with a wool blanket", 22, y + 0.03, 1.95, 0.95, 2, "#7a5a3a", { face: "s" }), thing(`${n}-bed-2`, "bed", "a plain bed with a wool blanket", 22, y + 3.02, 1.95, 0.95, 2, "#7a5a3a", { face: "n" }),
    thing(`${n}-chest`, "chest", i === 2 ? "the guards' chest" : "a travellers' chest", 20.1, y + 3.3, 0.88, 0.6, 2, DARK, { face: "n" }), thing(`${n}-pegs`, "pegs", "pegs with a cloak and a bag", 20.1, y + 0.05, 1.2, 0.2, 5, "#5b4129")); }
  P.push(thing("guest-1-names", "roadlist", "wall stones scratched over with travellers' names and dates", 23.73, 6.15, 0.24, 1.7, 5, "#a09b8e", { face: "w", draw: "roadlist" }), thing("guards-board", "gamestone", "a flagstone of the lodge floor with a gaming board cut into it", 13.65, 17.5, 0.8, 0.8, 0.1, "#9a968c", { draw: "gamestone" }));
  P.push(thing("lodge-bed", "bed", "the porter's bed", 14.85, 18.7, 2, 1.15, 2, "#7a5a3a", { face: "n" }), thing("lodge-table", "desk", "the porter's table", 15.3, 16.15, 1.5, 0.75, 2.5, OAK, { face: "s", surface: "the gate book and a candle" }), thing("lodge-brazier", "brazier", "an iron brazier of coals for warmth", 13.25, 19.2, 0.6, 0.6, 2.5, IRONGREY, { round: true, glow: "#ff8a20" }));
  /* the stable, its cart bay and the farrier at the far end, away from the hay */
  for (let i = 0; i < 4; i++) P.push(thing(`stall-${i + 1}`, "stall", "a horse stall with straw and a manger", 0.1, 6.08 + i * 1.22, 1.85, 1.18, 4.5, "#7b5634", { face: "e" }));
  P.push(thing("stable-hay", "hay", "a heap of hay with the oat sacks behind it", 3, 6.1, 0.9, 0.85, 4, "#c8a85a"), thing("stable-rack", "rack", "a rack of saddles and harness", 3, 10.5, 0.95, 0.42, 5, "#5b4129", { face: "n" }), thing("bay-cart", "carriage", "a light two-wheeled cart", 0.15, 11.25, 1.8, 1.5, 3, "#7a5a3a"),
    thing("farrier-forge", "forge", "a small brick forge with glowing coals", 0.2, 15.05, 1.6, 0.9, 3, "#7a4a3a", { face: "n", glow: "#ff7a20", group: "forge" }), thing("farrier-bellows", "bellows", "a pair of leather bellows", 1.85, 15.25, 0.9, 0.6, 2, "#6a4a2e", { group: "forge" }), thing("farrier-stump", "stump", "an anvil on a block", 2.1, 14.15, 0.75, 0.75, 2.5, DARK, { round: true, group: "forge" }), thing("farrier-anvil", "anvil", "an iron anvil", 2.2, 14.38, 0.55, 0.3, 3.2, "#4b4a48", { on: "farrier-stump", group: "forge" }), thing("farrier-stack", "chimney", "the forge's short chimney", 0.4, 15.95, 1, 0.8, 10, "#85837d"));
  /* the yard */
  P.push(thing("yard-well", "well", "the yard's stone well with a wooden windlass and a bucket", 13.2, 8.3, 1.4, 1.4, 3, STONE), thing("yard-trough", "trough", "a long stone water trough for the horses", 15.1, 8.6, 2.2, 0.8, 2, STONE, { face: "s" }), thing("yard-block", "seat", "a stone mounting block by the hall door", 10.45, 5.3, 1.1, 0.6, 2, STONE),
    thing("yard-drain-1", "drain", "a covered drain's line of flagstones", 17.45, 8.75, 1.45, 0.5, 0.1, "#7f7b72", { draw: "drainflags" }), thing("yard-drain-2", "drain", "a covered drain's line of flagstones", 18.4, 9.3, 0.5, 10.45, 0.1, "#7f7b72", { draw: "drainflags" }), thing("yard-drain-3", "drain", "the drain's mouth outside the wall", 18.4, 20.25, 0.5, 1.2, 0.1, "#6b675e"),
    thing("yard-privy", "privy", "a timber privy", 22.6, 0.25, 1.15, 1.25, 7, "#7a5a3a", { face: "s" }), thing("yard-wood", "woodpile", "a long stack of split firewood", 20.7, 4.05, 3, 0.75, 3, "#7a5a3a"), thing("yard-ash", "muck", "an ash heap from the hearths", 18.35, 0.35, 1.3, 1.1, 1.3, "#77716a"),
    thing("great-oak", "tree", "a great old oak by the corner of the wall", -3.75, 15.7, 3.6, 3.6, 30, "#4e6b34", { trunk: 1.8, outside: true }), thing("yard-garden", "garden", "a small bed of kale, onions and herbs for the kitchen", 20.4, 17.4, 3.2, 2.2, 0.5, "#5a4632"), thing("yard-cart", "cart", "a travellers' cart, its shafts resting on the ground", 0.45, 17, 1.4, 2.5, 2.5, "#7a5a3a"), thing("yard-muck", "muck", "the stable's muck heap", 2.4, 18.3, 1.4, 1.3, 1.5, "#5a4632"));
  return f;
}
function cellarFloor() {
  const f = { id: "cellar", name: "The cellars", elev: -10, height: 10, outside: "earth", rooms: [], walls: [], openings: [], pieces: [], lights: [], roofs: [] }, P = f.pieces;
  const cel = (id, label, x, y, w, h) => ({ ...room(id, "cellar", "service", label, x, y, w, h, "stone", "under"), cover: "vaulted" });
  f.rooms.push(cel("stairfoot", "the stair room", 13, 0, 5, 4), cel("stores", "the long store", 5, 1, 8, 4), cel("cool", "the cool room", 9, 5, 3, 4), { ...cel("niche", "the locked recess", 12, 6, 2, 1), purpose: "closet", zone: "private" }, cel("kitchenstore", "the kitchen store", 0, 1, 4, 4), { ...cel("squeeze", "the low passage", 4, 2, 1, 1), purpose: "corridor", zone: "corridor" });
  f.walls.push(...[[13, 0, 18, 0], [18, 0, 18, 4], [13, 4, 18, 4], [13, 0, 13, 5], [5, 1, 13, 1], [5, 5, 13, 5], [5, 1, 5, 5], [9, 5, 9, 9], [9, 9, 12, 9], [12, 5, 12, 9], [12, 6, 14, 6], [12, 7, 14, 7], [14, 6, 14, 7], [0, 1, 4, 1], [0, 5, 4, 5], [0, 1, 0, 5], [4, 1, 4, 5], [4, 2, 5, 2], [4, 3, 5, 3]].map(q => wall(...q, "outer", "under")));
  f.openings.push(op("gap", 13, 2, 13, 3, "a stone archway", { bld: "under", arch: true }), op("door", 10, 5, 11, 5, "the cool room's door", { bld: "under" }), op("door", 12, 6, 12, 7, "a small iron-bound door", { bld: "under", locked: true }), op("gap", 4, 2, 4, 3, "a low stone opening", { bld: "under", way: true }), op("gap", 5, 2, 5, 3, "a low stone opening", { bld: "under", way: true }));
  P.push(thing("stores-stillage", "casks", "ale casks lying on their sides along a low stone bench", 5.2, 4.02, 4.2, 0.9, 3.5, "#6b4a2b", { face: "n" }), thing("stores-shelf", "shelves", "deep stone shelves of crocks and jars", 6.4, 1.1, 3.4, 0.6, 5, "#7d7a72", { face: "s" }), thing("stores-crates", "crate", "crates of lamp oil and candles", 11.3, 1.15, 1.5, 0.8, 2.5, OAK), thing("stores-sacks", "sack", "sacks of flour and dried peas", 11.5, 4, 1.3, 0.85, 2, "#a48a5e"),
    thing("foot-crates", "crate", "crates and lashed bundles left for the next cart", 16.3, 2.9, 1.5, 0.9, 2.5, OAK), thing("foot-barrel", "barrel", "a water barrel", 13.2, 3.1, 0.75, 0.75, 3, "#6b4a2b", { round: true }), thing("foot-rack", "rack", "a rack of spades and picks for mending the road", 17.45, 1.1, 0.45, 1.5, 5, "#5b4129", { face: "w" }),
    thing("cool-shelf", "shelves", "a stone shelf of cheeses and butter crocks", 9.1, 6.3, 0.55, 2.3, 4, "#7d7a72", { face: "e" }), thing("cool-meat", "pegs", "hams and a side of bacon on hooks", 10.1, 8.75, 1.6, 0.2, 6, "#7a4a3a", { face: "n" }), thing("niche-chest", "chest", "an iron strongbox holding the road's takings", 13.25, 6.2, 0.55, 0.6, 2, "#4b4a48"),
    thing("kstore-ladder", "ladder", "a stout ladder up to the kitchen hatch", 2.17, 2.05, 0.66, 0.9, 7, "#a9783f", { entry: true, face: "s" }), thing("kstore-bins", "bin", "flour and meal bins", 0.15, 1.15, 1.6, 0.75, 3, "#8a6a44", { face: "s" }), thing("kstore-sacks", "sack", "sacks of beans and onions", 0.15, 4.05, 1.6, 0.8, 2, "#a48a5e"), thing("kstore-barrel", "barrel", "a barrel of salted beef", 3.1, 4.1, 0.75, 0.75, 3, "#6b4a2b", { round: true }));
  return f;
}
const lightAt = (f, id, kind, dx, dy, bright = 20, dim = 40, color = "#ff8a20") => { const p = f.pieces.find(q => q.id === id); f.lights.push({ kind, fixture: id, x: r3(p.x + p.w / 2 + dx), y: r3(p.y + p.h / 2 + dy), bright, dim, color }); };
/** The post as it stood, furnished and lit. */
export function wholePost(brief) {
  const g = groundFloor(), c = cellarFloor(), box = { x: 14.04, y: 0.04, w: 2.92, h: 0.92 };
  c.pieces.push({ ...thing("cellar-stair-up", "stairs", "a flight of stone steps going up to the keeper's room", box.x, box.y, box.w, box.h, 9, STONE, { face: "w", stair: "cellar-stair", floor: "cellar" }) });
  g.pieces.push({ ...thing("cellar-stair-down", "stairwell", "the open stairwell of the stone steps down to the cellars, with a railing", box.x, box.y, box.w, box.h, 3, "#5d5850", { face: "e", stair: "cellar-stair", floor: "ground" }) });
  lightAt(g, "kitchen-hearth", "hearth", 0.7, 0); lightAt(g, "hall-hearth", "hearth", 0, 0.7); lightAt(g, "lodge-brazier", "brazier", 0, 0); lightAt(g, "farrier-forge", "forge", 0, -0.7);
  const b = (id, type, cls, kind, x, y, w, h, floors, main) => ({ id, type, cls, kind, box: { x, y, w, h }, floors, main });
  return { schema: 2, id: `brief-roadpost-${brief.seed}`, name: "", kind: "", condition: "", cols: POST.cols, rows: POST.rows, brief, post: { wall: { x: 0, y: 0, w: W, h: H } },
    buildings: [b("hall", "hall", "great", "stone hall range with its kitchen and the keeper's room", 0, 0, 18, 5, ["ground"], true), b("rooms", "lodging", "dwelling", "stone row of three travellers' rooms", 20, 5, 4, 12, ["ground"], false), b("lodge", "lodge", "strong", "stone porter's lodge", 13, 16, 4, 4, ["ground"], false), b("stable", "stable", "trade", "stable of thin stone walls laid in clay, with a cart bay and a farrier's corner", 0, 6, 4, 10, ["ground"], false), b("under", "cellars", "under", "stone-vaulted cellars", 0, 0, 18, 9, ["cellar"], false)],
    stairs: [{ id: "cellar-stair", lower: "cellar", upper: "ground", x: 14, y: 0, w: 3, h: 1, footFace: "w", headFace: "e", bld: "hall" }],
    yard: { ground: "grass", paths: [], patches: [{ x: 4, y: 5, w: 16, h: 15, tex: "earth", worn: true }, { x: 11, y: 20, w: 2, h: 2.6, tex: "earth", worn: true }, { x: 18, y: 0, w: 6, h: 5, tex: "earth", worn: true }, { x: 0, y: 16, w: 4, h: 4, tex: "earth", worn: true }, { x: -OX, y: 22, w: POST.cols, h: 2.2, tex: "earth", worn: true }] }, floors: [g, c] };
}

/* ---------- what happened to it ---------- */
const ofUnits = (x0, y0, x1, y1) => { const h = y0 === y1, n = h ? x1 - x0 : y1 - y0; return Array.from({ length: n }, (_, i) => (h ? [[x0 + i, y0], [x0 + i + 1, y0]] : [[x0, y0 + i], [x0, y0 + i + 1]])); };
const sameAt = (p, q) => p[0] === q[0] && p[1] === q[1];
/** Takes down a stretch of wall, square by square: `gap` to the footing, `stub` to a low broken wall. What was in it (a window) falls with it; a doorway stays one. */
function fell(f, kind, [x0, y0, x1, y1], cause, label) {
  for (const [a, b] of ofUnits(x0, y0, x1, y1)) {
    const i = f.openings.findIndex(o => (sameAt(o.a, a) && sameAt(o.b, b)) || (sameAt(o.a, b) && sameAt(o.b, a))), was = f.openings[i];
    if (was && WAY.has(was.kind) && was.kind !== "window") continue;
    if (was) f.openings.splice(i, 1);
    const w = f.walls.find(w => (w.a[0] === w.b[0] ? a[0] === w.a[0] && b[0] === w.a[0] && a[1] >= Math.min(w.a[1], w.b[1]) && b[1] <= Math.max(w.a[1], w.b[1]) : a[1] === w.a[1] && b[1] === w.a[1] && a[0] >= Math.min(w.a[0], w.b[0]) && b[0] <= Math.max(w.a[0], w.b[0])));
    f.openings.push({ kind, a, b, broken: true, cause, label: label ?? (kind === "gap" ? "a breach in the wall, its stones fallen to the footing" : "a low broken stretch of wall, waist high, rubble at its foot"), ...(was ? { was: was.kind } : {}), ...(w?.bld ? { bld: w.bld } : {}) });
  }
}
/* what is of stone and stays; all else was carried off when the post was shut, or has rotted since */
const STAYS = { "kitchen-hearth": "the stump of the kitchen fireplace, cold, its chimney gone", "kitchen-oven": "a domed stone bread oven, its dome fallen in", "kitchen-sink": "a cracked, shallow stone sink", "kitchen-quern": "half a stone hand quern", "hall-hearth": "the hall's stone fireplace, cold, cracked and weathered", "hall-stack": "the hall's broken chimney stack, against the outside of the wall",
  "guest-1-names": "wall stones scratched over with travellers' names and dates, worn but readable", "guards-board": "a flagstone of the lodge floor with a gaming board cut into it, a round pebble still on it",
  "hall-list": "a tall stone slab set in the wall, rows of worn letters cut into it", "yard-trough": "a long, cracked stone trough, choked with dead leaves", "yard-block": "a mossy stone mounting block", "yard-well": "an old stone well, its windlass rotted away", "farrier-forge": "the cold stone base of a small forge, broken", "cellar-stair-up": "a flight of worn stone steps going up to the ruined house, no rail left", "cellar-stair-down": "worn stone steps going down into the dark, no rail left",
  "stores-shelf": "a deep stone shelf, bare but for a few broken crocks", "cool-shelf": "a bare stone shelf", "stores-stillage": "a low stone bench where casks once lay, black stains and rusted hoops on it", "niche-chest": "a rusted iron strongbox, its lid wrenched off, empty", "yard-drain-1": "a line of cracked, sunken drain covers, half under the grass", "yard-drain-2": "a line of cracked, sunken drain covers, half under the grass", "yard-drain-3": "the drain's open mouth under the wall, two feet wide" };
const heap = (id, cause, label, x, y, w, h, z = 2, color = "#7a7268", more = {}) => thing(id, "rubble", label, x, y, w, h, z, color, { cause, ...(/^slate-/.test(id) ? { draw: "slates" } : {}), ...more });
/** The ruin of a whole post: its history run over it in order. `level`: "crumbling", or "fallen" for one the carters have been at. In place. */
export function ruinPost(place, level) {
  const [g, c] = place.floors, brief = place.brief, rand = rng(hashOf(`roadpost|${brief.seed}|${level}`)), P = g.pieces, slate = "a heap of fallen slates and grey roof stones", SL = "#6f7276";
  g.sparse = c.sparse = true; g.ruin = level; place.ruin = level; place.lived = false; g.lights = []; c.lights = [];
  /* left: carried off in good order. The leaves of every door that was worth the carting are gone too, or have rotted since */
  for (const f of place.floors) { f.pieces = f.pieces.filter(p => STAYS[p.id]).map(p => { const q = { ...p, label: STAYS[p.id], ...(/shelf|stillage/.test(p.id) ? { draw: "ledge" } : /^yard-drain-[12]/.test(p.id) ? { draw: "drainruin" } : p.id === "niche-chest" ? { draw: "forcedbox" } : p.id === "hall-stack" ? { draw: "brokenstack", z: 9 } : {}), cause: p.id === "niche-chest" ? "diggers" : p.id === "kitchen-hearth" ? "stack" : /^yard-drain/.test(p.id) ? "water" : p.id === "farrier-forge" ? "roofs" : "left" }; delete q.glow; delete q.surface; return q; });
    for (const o of f.openings) { if (o.kind === "door") { o.kind = "gap"; o.was = "door"; o.cause = "left"; o.label = o.pair === "yard-gate" ? "the empty gateway, its leaves long gone" : o.locked ? "the recess's broken doorway, its lock hacked out of the stone" : `${o.label.replace(/\bdouble door\b/, "wide doorway").replace(/\bdoor\b/, "doorway")}, its door long gone`; if (o.locked) { o.cause = "diggers"; delete o.locked; } }
      else if (o.kind === "window") { o.label = "an empty window hole, its shutters long gone"; o.cause = "roofs"; } } }
  let G = g.pieces; const C = c.pieces;
  for (const q of g.rooms) if (q.floor === "planks") q.floor = "earth";   /* the boards rotted away: the dirt they were laid over */
  /* roofs: the timber stable down to its footing, slates in heaps, a few wall tops pushed out */
  for (const w of g.walls.filter(w => w.timber)) { fell(g, "stub", [Math.min(w.a[0], w.b[0]), Math.min(w.a[1], w.b[1]), Math.max(w.a[0], w.b[0]), Math.max(w.a[1], w.b[1])], "roofs", "the stable's clay-laid wall, slumped to knee height"); }
  for (const o of g.openings.filter(o => o.bld === "stable" && o.kind === "gap" && !o.broken)) { o.cause = "roofs"; o.label = "a gap in the stable's low wall where its front stood open"; }
  fell(g, "stub", [1, 16, 4, 16], "roofs"); fell(g, "stub", [1, 13, 3, 13], "roofs");
  fell(g, "stub", [5, 5, 8, 5], "roofs", "a low broken stretch of wall, pushed out when the hall roof fell"); fell(g, "stub", [18, 2, 18, 4], "roofs");
  fell(g, "stub", [21, 9, 23, 9], "roofs"); fell(g, "gap", [22, 13, 23, 13], "roofs"); fell(g, "stub", [20, 15, 20, 17], "roofs"); fell(g, "stub", [20, 11, 20, 12], "roofs"); fell(g, "stub", [15, 16, 17, 16], "roofs"); fell(g, "stub", [17, 16, 17, 18], "roofs");
  G.push(heap("slate-hall-1", "roofs", slate, 4.3, 0.3, 1.5, 1.3, 1.8, SL), heap("slate-hall-2", "roofs", slate, 11, 0.4, 1.9, 1.5, 2.2, SL), heap("slate-hall-3", "roofs", slate, 10.9, 3.5, 1.7, 1.1, 1.8, SL), heap("slate-keeper", "roofs", slate, 15.7, 2.8, 1.9, 1.7, 2.4, SL), heap("slate-guest-1", "roofs", slate, 22.1, 5.4, 1.7, 1.2, 1.8, SL), heap("slate-guest-2", "roofs", slate, 22.4, 9.9, 1.4, 1.9, 2.4, SL), heap("slate-guest-3", "roofs", slate, 21.2, 15.3, 2.3, 1.4, 2.2, SL), heap("slate-lodge", "roofs", slate, 14.6, 17.9, 1.9, 1.5, 2.2, SL), heap("slate-stable", "roofs", "a low heap of slates sunk in the grass", 0.4, 7.6, 1.5, 2.1, 1.4, SL), heap("slate-bay", "roofs", "a low heap of slates sunk in the grass", 1.2, 11.4, 1.6, 1.1, 1.3, SL),
    thing("hall-tree", "tree", "a young ash grown up through the hall floor", 5.2, 1.7, 2.7, 2.7, 22, "#5c7a3a", { trunk: 1, grown: true, cause: "roofs" }));
  for (const [i, x, y, k] of [[1, 5.1, 10.4, 2.4], [2, 18.4, 2.1, 1.9], [3, 20.8, 17.4, 2.3]]) G.push(thing(`seedling-${i}`, "tree", "a young birch grown up in the ruin", x, y, k, k, 18, ["#6b8440", "#738b46", "#5c7a3a"][i - 1], { trunk: 0.6, grown: true, cause: "roofs" }));
  /* stack: across the kitchen and through its floor */
  const hole = { x: 1, y: 2, w: 2, h: 2 }; place.stairs.push({ id: "kitchen-fall", lower: "cellar", upper: "ground", ...hole, footFace: "w", headFace: "e", bld: "hall", fallen: true });
  G.push(thing("kitchen-hole", "cavein", "a ragged hole broken through the kitchen floor, rubble sloping down into the dark", hole.x + 0.04, hole.y + 0.04, 1.92, 1.92, 0.1, "#2a2620", { face: "e", draw: "cavein", stair: "kitchen-fall", cause: "stack", floor: "ground" }), heap("stack-1", "stack", "a heap of fallen chimney stones", 0.15, 4.05, 1.7, 0.85, 2.6), heap("stack-2", "stack", "the fallen stump of the kitchen chimney, outside its wall", -1.35, 0.9, 1.3, 1.9, 2.4));
  C.push(thing("kitchen-slope", "screeslope", "a steep slope of chimney rubble up to the broken kitchen floor, daylight above it", hole.x + 0.04, hole.y + 0.04, 1.92, 1.92, 6, "#7a7268", { face: "w", spill: 0.85, draw: "screeslope", stair: "kitchen-fall", cause: "stack", floor: "cellar" }), heap("stack-3", "stack", "chimney stones rolled down off the slope", 3.05, 4.05, 0.85, 0.85, 1.6));
  /* (review: with the kitchen gable and the east side low too, the named ways in were no choice at all: the yard wall stands but where something broke it) */
  fell(g, "stub", [3, 5, 4, 5], "stack"); fell(g, "stub", [0, 5, 1, 5], "stack");
  /* tree: over the corner by the stable */
  fell(g, "gap", [0, 16, 0, 17], "tree"); fell(g, "stub", [0, 17, 0, 18], "tree", "a low broken stretch of wall under the fallen trunk"); fell(g, "gap", [0, 18, 0, 19], "tree"); fell(g, "stub", [0, 19, 0, 20], "tree"); fell(g, "stub", [0, 20, 3, 20], "tree");
  G.push(thing("fallen-tree", "log", "the trunk of a great fallen tree, barkless and mossy, lying over the broken wall", -2.1, 17.06, 7.6, 0.88, 2.6, "#7c6347", { draw: "log", lift: 3.7, taper: 0.62, cause: "tree" }), thing("fallen-roots", "rootplate", "the fallen tree's torn-up root plate, a wall of earth and roots", -3, 16.4, 0.95, 2.2, 7, "#5a4632", { draw: "rootplate", cause: "tree" }), heap("tree-stones-1", "tree", "stones of the yard wall, knocked inward", 1.3, 18.3, 1.5, 1.2, 1.8), heap("tree-stones-2", "tree", "stones of the yard wall, sunk in the grass", -2.7, 19.3, 1.3, 1, 1.4));
  /* water: the back wall split, the yard sunk over the choked drain */
  fell(g, "gap", [21, 0, 22, 0], "water", "a cleft in the back wall, one person wide"); 
  G.push(heap("cleft-stones", "water", "frost-split stones from the back wall", 22.3, 0.5, 1.4, 1.1, 1.8), thing("yard-hollow", "hollow", "a sunken, boggy hollow over the choked drain, shallow dark water with rushes at its edge", 16.6, 10.2, 2.9, 2.6, 0.1, "#4d5a38", { draw: "hollow", cause: "water" }));
  /* diggers: a pit by the gate and one over the cool room, and the recess below */
  G.push(thing("pit-gate", "digpit", "an old square pit beside the gate, three feet deep, its sides slumped", 9.05, 17.1, 1.9, 1.9, 0.1, "#4a3826", { draw: "digpit", cause: "diggers" }), thing("pit-gate-spoil", "spoil", "a grassed-over heap of dug earth", 7.2, 17.3, 1.6, 1.6, 2.2, "#6d5a3c", { draw: "spoil", cause: "diggers" }), thing("pit-vault", "digpit", "an old square pit in the yard, three feet deep, the dressed stones of a vault showing at the bottom", 10.05, 7.05, 1.9, 1.9, 0.1, "#4a3826", { draw: "digpit", cause: "diggers" }), thing("pit-vault-spoil", "spoil", "a grassed-over heap of dug earth", 8.1, 7.1, 1.7, 1.7, 2.2, "#6d5a3c", { draw: "spoil", cause: "diggers" }), heap("gate-pier", "diggers", "the toppled gate pier's great squared stones, slid to the lip of the pit", 9.2, 19.02, 1.7, 0.9, 2.4));
  C.push(heap("niche-chips", "diggers", "chips of stone hacked from the wall", 11.1, 5.1, 0.8, 0.75, 1), thing("root-fall", "weeds", "tree roots grown in through the cracked wall and vault, a spill of earth under them", 5.05, 1.05, 1.3, 1.4, 0.2, "#6d5a3c", { draw: "rootfall", grown: true, cause: "roofs" }), heap("vault-fall", "water", "stones fallen from the vault, wet with seepage", 16.4, 2.75, 1.5, 1.1, 2), thing("cool-pool", "hollow", "a shallow pool of seeped water on the stone floor", 9.7, 7.3, 1.9, 1.5, 0.1, "#3c4a42", { draw: "pool", cause: "water" }));
  fell(g, "stub", [9, 20, 11, 20], "diggers", "the fallen gate pier's footing, knee high");
  /* carted: the fallen one, down to the corners */
  if (level === "fallen") for (const w of g.walls) { const h = w.a[1] === w.b[1], L = Math.abs(h ? w.b[0] - w.a[0] : w.b[1] - w.a[1]), x0 = Math.min(w.a[0], w.b[0]), y0 = Math.min(w.a[1], w.b[1]);
    for (let i = 0; i < L; i++) { const u = h ? [x0 + i, y0, x0 + i + 1, y0] : [x0, y0 + i, x0, y0 + i + 1], mid = [(u[0] + u[2]) / 2, (u[1] + u[3]) / 2];
      if (g.openings.some(o => o.broken && o.kind === "stub" && w.kind !== "barmkin" && sameAt(o.a, [u[0], u[1]]) && sameAt(o.b, [u[2], u[3]]) && rand() < 0.4 && !G.some(p => !kindOf(p).flat && meets(p, { x: u[0] - 1.1, y: u[1] - 1.1, w: u[2] - u[0] + 2.2, h: u[3] - u[1] + 2.2 })) && ((o.kind = "gap"), (o.cause = "carted"), (o.label = "a robbed stretch of wall, down to its footing"), true))) continue;
      if (i < 1 || i >= L - 1 || g.openings.some(o => o.broken && sameAt(o.a, [u[0], u[1]]) && sameAt(o.b, [u[2], u[3]])) || G.some(p => ["hearth", "roadlist", "oven"].includes(p.kind) && meets(p, { x: mid[0] - 0.7, y: mid[1] - 0.7, w: 1.4, h: 1.4 })) || rand() < 0.16) continue;
      fell(g, "stub", u, "carted"); } }
  if (level === "fallen") { const took = new Set(["yard-trough", "yard-block", "gate-pier", "slate-hall-1", "slate-keeper", "slate-guest-1", "slate-guest-2", "slate-lodge", "slate-stable"]); g.pieces = G.filter(p => !took.has(p.id)); for (const p of g.pieces) if (/^slate-/.test(p.id)) { p.label = "a scatter of broken slates nobody wanted"; p.z = 0.9; } G = g.pieces; }
  place.history = EVENTS.filter(e => !e.far || level === "fallen").map(({ id, title, did }) => ({ id, title, did }));
  g.steep = ["pit-gate", "pit-vault"].flatMap(id => { const p = G.find(q => q.id === id); return squares(p); }); c.steep = squares({ x: 0, y: 2, w: 3, h: 2 });
  place.yard = { ...place.yard, paths: [], patches: [{ x: -OX, y: 22, w: POST.cols, h: 2.2, tex: "earth", worn: true }, { x: 11, y: 13.5, w: 2, h: 8.8, tex: "earth", worn: true }] };
  /* what grows: rank weeds in the yard and through the floors, never where they would hide a way */
  const ways = g.openings.filter(o => WAY.has(o.kind)).flatMap(openingSquares), lie = [];
  for (let i = 0, n = 0; i < 400 && n < 30; i++) { const w = 0.9 + rand() * 1.3, h = 0.7 + rand() * 1, q = { x: r3(0.2 + rand() * (W - w - 0.4)), y: r3(0.2 + rand() * (H - h - 0.4)), w: r3(w), h: r3(h) };
    if (g.walls.some(l => meets(q, { x: Math.min(l.a[0], l.b[0]) - 0.15, y: Math.min(l.a[1], l.b[1]) - 0.15, w: Math.abs(l.a[0] - l.b[0]) + 0.3, h: Math.abs(l.a[1] - l.b[1]) + 0.3 })) || [...G.filter(p => p.kind !== "tree"), ...lie, ...ways].some(t => meets(q, t, 0.05))) continue;
    lie.push(q); G.push({ id: `weeds-${++n}`, kind: "weeds", label: "rank weeds and nettles", ...q, z: 0.6, color: "#5d7038", grown: true, cause: "roofs" }); }
  /* and turf and moss creeping over every floor open to the sky, thickest by the walls */
  const mat = []; for (const q of g.rooms) for (let n = 0, i = 0; i < 60 && n < q.w * q.h / 5; i++) { const w = Math.min(q.w - 0.3, 1.1 + rand() * 1.7), h = Math.min(q.h - 0.3, 0.9 + rand() * 1.1), side = Math.floor(rand() * 4), t = { x: r3(side === 0 ? q.x + 0.15 : side === 1 ? q.x + q.w - w - 0.15 : q.x + 0.15 + rand() * (q.w - w - 0.3)), y: r3(side === 2 ? q.y + 0.15 : side === 3 ? q.y + q.h - h - 0.15 : q.y + 0.15 + rand() * (q.h - h - 0.3)), w: r3(w), h: r3(h) };
    if ([...G.filter(p => ["stairwell", "cavein", "hearth", "oven"].includes(p.kind)), ...mat].some(p => meets(t, p, -0.15))) continue; mat.push(t); n++; }
  /* the old yard's packed dirt shows through where the grass is thin, and drifts of leaves lie in the lee of the walls */
  const drift = (kind, label, n, minW, more, minH, moreH, spot) => { const out = []; for (let i = 0; i < 200 && out.length < n; i++) { const w = minW + rand() * more, h = minH + rand() * moreH, [x, y] = spot(w, h), q = { x: r3(x), y: r3(y), w: r3(w), h: r3(h) }; if (g.rooms.some(r => meets(q, r, 0.1)) || out.some(o => meets(q, o, -0.4)) || G.some(p => ["well", "trough", "digpit", "hollow"].includes(p.kind) && meets(q, p, -0.2))) continue; out.push(q); } return out.map((q, i) => ({ id: `${kind}-${i + 1}`, kind: "weeds", label, ...q, z: 0.1, color: "#6e6a40", draw: kind, grown: true, cause: "left" })); };
  const inYard = (w, h) => [4.2 + rand() * (15.6 - w), 5.2 + rand() * (14.4 - h)], byWall = (w, h) => { const s = Math.floor(rand() * 3); return s === 0 ? [rand() * (W - w), H + 0.2] : s === 1 ? [4.2 + rand() * (15.6 - w), rand() < 0.5 ? 5.15 : H - h - 0.15] : [rand() < 0.5 ? 4.1 : 19.9 - w, 5.2 + rand() * (14 - h)]; };
  const worn = [...drift("oldyard", "the old yard's packed earth showing through the grass", 9, 2, 2.6, 1.6, 2, inYard), ...drift("litter", "a drift of dead leaves and rough grass", 9, 1.8, 2.4, 0.9, 0.9, byWall)];
  G.unshift(...worn, ...mat.map((t, i) => ({ id: `turf-${i + 1}`, kind: "weeds", label: "grass and moss over the old floor", ...t, z: 0.2, color: "#5d7038", draw: "turf", grown: true, cause: "roofs" })));
  return place;
}
const squares = p => { const out = []; for (let x = Math.floor(p.x); x < p.x + p.w - 0.02; x++) for (let y = Math.floor(p.y); y < p.y + p.h - 0.02; y++) out.push([x, y]); return out; };

/* ---------- on the map ---------- */
/** Every box, line, side and light moved by (dx, dy), then mirrored left to right when asked. */
function settle(place, dx, dy, mirror) {
  const C = place.cols, box = r => { r.x = r3(r.x + dx); r.y = r3(r.y + dy); if (mirror) r.x = r3(C - r.x - r.w); }, pt = p => [r3(mirror ? C - p[0] - dx : p[0] + dx), r3(p[1] + dy)], side = s => (mirror ? { e: "w", w: "e" }[s] ?? s : s);
  for (const f of place.floors) { f.rooms.forEach(box); for (const w of [...f.walls, ...f.openings]) { w.a = pt(w.a); w.b = pt(w.b); } for (const p of f.pieces) { box(p); if (p.face) p.face = side(p.face); if (p.kind === "log" && mirror) p.turn = Math.PI; }
    for (const l of f.lights) [l.x, l.y] = pt([l.x, l.y]); if (f.steep) f.steep = f.steep.map(([x, y]) => { const q = { x, y, w: 1, h: 1 }; box(q); return [q.x, q.y]; }); }
  for (const s of place.stairs) { box(s); s.footFace = side(s.footFace); s.headFace = side(s.headFace); }
  for (const b of place.buildings) box(b.box); for (const p of [...place.yard.paths, ...place.yard.patches]) box(p); box(place.post.wall);
}
/** The wood it stands in: the land's own trees on a spot, else a wood of its own; the road, the ways in and the yard kept open. */
function plant(place, land) {
  const g = place.floors[0], { cols, rows } = place, wall = place.post.wall, R = rng(hashOf(`roadpost|wood|${place.brief.seed}`)), road = place.yard.patches.find(p => p.w >= cols), plants = [];
  const ways = g.openings.filter(o => WAY.has(o.kind) && !o.bld).map(o => ({ x: Math.min(o.a[0], o.b[0]) - 2, y: Math.min(o.a[1], o.b[1]) - 3, w: 4, h: 6 })), clear = q => q.x >= 0.1 && q.y >= 0.1 && q.x + q.w <= cols - 0.1 && q.y + q.h <= rows - 0.1 && !meets(q, wall, 0.2) && !meets(q, road, -0.3) && ![...ways, ...g.pieces.filter(p => !kindOf(p).flat), ...plants].some(t => meets(q, t, -0.2));
  if (land) for (const t of landTrees(land, seasonOfLand(land.season, groundOfLand(land, g).main), clear)) plants.push(t);
  else { for (let i = 0, n = 0; i < 500 && n < 16; i++) { const s = 2.2 + R() * 1.3, q = { x: r3(R() * (cols - s)), y: r3(R() * (rows - s)), w: r3(s), h: r3(s) }; if (!clear(q)) continue; plants.push({ id: `wood-${++n}`, kind: "tree", label: ["an oak", "an ash", "a birch"][n % 3], ...q, z: 24, color: ["#4e6b34", "#5c7a3a", "#6b8440"][n % 3], trunk: r3(0.7 + R() * 1.1) }); }
    for (let i = 0, n = 0; i < 200 && n < 8; i++) { const q = { x: r3(R() * (cols - 1)), y: r3(R() * (rows - 1)), w: 1, h: 1 }; if (clear(q)) plants.push({ id: `bush-${++n}`, kind: "shrub", label: "a wild bramble bush", ...q, z: 3, color: "#4e6b34" }); } }
  /* years of leaves under each tree of a place nobody sweeps */
  if (place.ruin) g.pieces.unshift(...[...new Set([...plants, ...g.pieces])].filter(p => p.kind === "tree").map((p, i) => ({ id: `leaves-${i + 1}`, kind: "weeds", label: "dead leaves and rough grass under a tree", x: r3(Math.max(0, p.x - 0.5)), y: r3(Math.max(0, p.y - 0.4)), w: r3(Math.min(p.w + 1.1, cols - Math.max(0, p.x - 0.5))), h: r3(Math.min(p.h + 1.1, rows - Math.max(0, p.y - 0.4))), z: 0.1, color: "#6e6a40", draw: "litter", outside: true, grown: true, cause: "left" })));
  g.pieces.push(...plants);
}
const KIND_WORDS = "old road post (a walled changing station: a hall with its kitchen and the keeper's room, a row of three travellers' rooms, a porter's lodge at the gate and a stable, round a yard, over shared cellars)";
/** A road post from its brief; a ruin by its history. `rooms`: brief.mjs `ROOMS`, what each purpose is. */
export function postPlace(brief, { land = null, rooms = {} } = {}) {
  const place = wholePost(brief), ruin = ["crumbling", "fallen"].includes(brief.condition) ? brief.condition : null, left = brief.condition === "abandoned", what = ruin ? "ruined old road post" : KIND_WORDS;
  place.lived = !left && !ruin; place.cls = "strong"; stampFacts(place, rooms);
  if (ruin) ruinPost(place, ruin); else if (left) shutPost(place);
  Object.assign(place, { name: `${{ kept: "Old road post", abandoned: "Shut-up old road post", crumbling: "Crumbling old road post", fallen: "Fallen old road post" }[brief.condition]} (layout ${brief.seed})`, kind: what,
    condition: ruin ? "roofless for generations, weeds and grass growing through the floors" : left ? "shut up and empty for some years, dusty, grass in the yard" : "in daily use, worn and tidy" });
  const turned = brief.seed % 2 === 0; settle(place, OX, OY, turned);
  /* the history is written of the plan as it is drawn: turned round, its east is west */
  if (turned) for (const e of place.history ?? []) e.did = e.did.replace(/\b(east|west)\b/g, w => (w === "east" ? "west" : "east"));
  landFits(place, land); plant(place, land); if (land) { const ground = groundOfLand(land, place.floors[0]); landSpot(place, land, ground, seasonOfLand(land.season, ground.main));
    if (["winter", "snow"].includes(place.yard.season)) for (const p of place.floors[0].pieces) if (p.kind === "tree" && !p.evergreen && !p.bare) { p.bare = true; p.label += ", bare for the winter"; } }
  return place;
}
/* shut up and left in good order: what could be carried is gone, the doors are shut, the fires cold */
function shutPost(place) {
  const GONE = new Set(["garden", "chest", "sack", "crate", "pegs", "barrel", "carriage", "cart", "bellows", "hay", "brazier", "desk", "bed"]);
  for (const f of place.floors) { f.lights = []; f.sparse = true; f.pieces = f.pieces.filter(p => !GONE.has(p.kind) && !/^farrier-(stump|anvil)$/.test(p.id)); for (const p of f.pieces) { delete p.glow; delete p.surface; if (["hearth", "forge", "oven"].includes(p.kind)) p.label = `${p.label.replace(/,? (?:with|a log fire).*$/, "")}, cold`; else if (p.kind === "stall") p.label = "an empty horse stall, a little old straw on its floor"; else if (p.kind === "woodpile") p.label = `${p.label}, grey with age`; else if (["casks", "shelves", "bin", "rack"].includes(p.kind)) p.label = `${p.label.replace(/ of (?!ale casks|split firewood|spades|saddles).*$/, "").replace(/ of (?:spades|saddles).*$/, "")}, empty and dusty`; } }
}

/* ---------- its checks ---------- */
const MARKS = new Set(["rubble", "cavein", "screeslope", "digpit", "spoil", "hollow", "rootplate", "log", "weeds"]);
/** What doesn't hold in a ruin's history, in plain words: a break without an event, an event without a mark, or a place that is no fun to explore (fewer
    than two ways in or down, no way round through both). Empty when it is sound, and for a post still whole. */
export function historyProblems(place) {
  if (!place.post || !place.ruin) return [];
  const bad = [], ids = new Set((place.history ?? []).map(e => e.id)), seen = new Set(), g = place.floors[0];
  for (const f of place.floors) { for (const o of f.openings) if (o.broken || o.was) { if (!ids.has(o.cause)) bad.push(`${o.label} at ${o.a}-${o.b} has no event behind it.`); else seen.add(o.cause); }
    for (const p of f.pieces) if (MARKS.has(p.kind) || p.cause) { if (!ids.has(p.cause)) bad.push(`${p.label} (${p.id}) has no event behind it.`); else seen.add(p.cause); }
    for (const p of f.pieces) if (/\b(oak|timber|wooden|plank|cloth|blanket|straw|book|paper|ledger)\b/.test(p.label ?? "") && !["tree", "log"].includes(p.kind)) bad.push(`${p.label} (${p.id}) would have rotted long ago.`); }
  for (const id of ids) if (!seen.has(id)) bad.push(`The event "${id}" left no mark.`);
  const inn = waysIn(place), down = place.stairs.filter(s => s.lower === "cellar").length;
  if (inn.length < 3) bad.push(`Only ${inn.length} ways in through the yard wall.`); if (down < 2) bad.push(`Only ${down} way down.`);
  if (!roundTrip(place)) bad.push("The two ways down don't join below, or not above: no way round.");
  return bad;
}
/** The ways in through the yard wall: runs of open squares in it. */
export function waysIn(place) {
  const f = place.floors[0], open = segments(f).filter(s => s.kind === "barmkin" && WAY.has(s.type)).map(s => [...[s.a, s.b].sort((p, q) => p[0] - q[0] || p[1] - q[1]), s.opening]), out = []; open.sort((p, q) => p[0][0] - q[0][0] || p[0][1] - q[0][1]);
  for (const [a, b, o] of open) { const last = out.find(r => sameAt(r.b, a)); if (last) { last.b = b; last.wide++; } else out.push({ a, b, wide: 1, label: o.label, cause: o.cause }); }
  return out;
}
/* a floor's squares a Medium creature walks to from (x, y), over open ways and low walls' gaps alone (a stub is climbed, so it doesn't count) */
function walk(place, f, x, y) {
  const shut = new Set(); for (const s of segments(f)) if (!WAY.has(s.type)) { const h = s.a[1] === s.b[1], [p, q] = h ? [Math.min(s.a[0], s.b[0]), Math.max(s.a[0], s.b[0])] : [Math.min(s.a[1], s.b[1]), Math.max(s.a[1], s.b[1])]; for (let k = p; k < q; k++) shut.add(h ? `h${k},${s.a[1]}` : `v${s.a[0]},${k}`); }
  const under = (f.elev ?? 0) < 0, inR = (i, j) => f.rooms.some(r => i >= r.x && i < r.x + r.w && j >= r.y && j < r.y + r.h), seen = new Set([`${x},${y}`]), q = [[x, y]];
  while (q.length) { const [i, j] = q.pop(); for (const [dx, dy, e] of [[1, 0, `v${i + 1},${j}`], [-1, 0, `v${i},${j}`], [0, 1, `h${i},${j + 1}`], [0, -1, `h${i},${j}`]]) { const n = [i + dx, j + dy], k = n.join(); if (n[0] < 0 || n[1] < 0 || n[0] >= place.cols || n[1] >= place.rows || shut.has(e) || seen.has(k) || (under && !inR(...n))) continue; seen.add(k); q.push(n); } }
  return seen;
}
/** Whether the ways down make a loop: every one reached from the road, and each from the others below. */
export function roundTrip(place) {
  const D = place.stairs.filter(s => s.lower === "cellar"), [g, c] = place.floors, up = walk(place, g, 0, place.rows - 1), at = s => `${Math.floor(s.x)},${Math.floor(s.y)}`, low = walk(place, c, Math.floor(D[0].x), Math.floor(D[0].y));
  return D.length > 1 && D.every(s => up.has(at(s)) && low.has(at(s)));
}
/* ---------- the painter's words ---------- */
/* the land's season, for a yard with no flower bed to name (a word for a thing paints the thing) */
const SEASONS = { snow: "deep winter, a thin broken cover of snow with brown grass showing through", winter: "winter, the grass brown and frost-bitten, the bushes bare", spring: "spring, the grass fresh and green, the bushes in new leaf", summer: "summer, everything in full leaf", autumn: "autumn, the grass going yellow, orange and brown leaves lying on it" };
const NUM = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"], say = n => NUM[n] ?? String(n);
/** What the painter is told of one floor: the whole map in one picture, each thing once with its place in percent. Growth and trees are said as
    kinds, never one by one, so the whole stays well inside the bridge's 8,000 characters. */
export function postPrompt(place, floor, { pad }) {
  const under = (floor.elev ?? 0) < 0, ruin = !!place.ruin, at = p => `${Math.round(100 * (pad.ox + p.x + p.w / 2) / pad.cols)}%, ${Math.round(100 * (pad.oy + p.y + p.h / 2) / pad.rows)}%`, mid = o => at({ x: (o.a[0] + o.b[0]) / 2, y: (o.a[1] + o.b[1]) / 2, w: 0, h: 0 });
  const inside = (r, p) => p.x + p.w / 2 >= r.x && p.x + p.w / 2 < r.x + r.w && p.y + p.h / 2 >= r.y && p.y + p.h / 2 < r.y + r.h, listed = floor.pieces.filter(p => !p.on && (p.draw === "rootfall" || !["weeds", "tree", "shrub"].includes(p.kind)));
  const group = list => { const by = new Map(); for (const p of list) { const k = `${p.label}${p.surface ? ` with ${p.surface} on it` : ""}`; by.set(k, [...(by.get(k) ?? []), p]); } return [...by].map(([k, l]) => (l.length > 1 ? `${say(l.length)} times ${k} (${l.map(at).join("; ")})` : `${k} (${at(l[0])})`)).join("; "); };
  const rooms = floor.rooms.map(r => { const g = group(listed.filter(p => inside(r, p))); return `- ${r.label}, floor of ${{ stone: "flagstones", planks: "boards", earth: "packed earth" }[r.floor]}: ${g || "bare floor"}.`; }), out = group(listed.filter(p => !floor.rooms.some(r => inside(r, p))));
  const gaps = floor.openings.filter(o => o.kind === "gap" && o.broken), trees = floor.pieces.filter(p => p.kind === "tree"), grown = trees.filter(p => p.grown), bare = trees.filter(p => p.bare).length, leafy = trees.length - bare, season = place.yard.season, some = (n, one, many) => `${say(n)} ${n === 1 ? one : many}`;
  const what = under ? `the stone-vaulted cellars under ${/^[aeiou]/.test(place.kind) ? "an" : "a"} ${place.kind.replace(/ \(.*$/, "")}, seen with the vaults taken off` : `${/^[aeiou]/.test(place.kind) ? "an" : "a"} ${place.kind.replace(/ \(.*$/, "")}${ruin ? `, roofless for generations${trees.length - grown.length >= 8 ? ", standing in a wood" : ""}` : ", seen with the roofs taken off"}: a walled yard with stone buildings along the inside of its wall, beside an old road`;
  return [
    `Repaint this top-down render of ${what}. Make it a finished, realistic, richly painted fantasy battle map by a master painter, seen straight from above with no perspective and no tilt.`,
    `Keep the exact layout: every wall, gap, doorway and thing stays exactly where the render shows it, at the same size and shape. Every wall keeps the render's own thickness.`,
    `Places below are percent of the picture, from the left and from the top.`,
    under ? `All walls are cut grey stone${ruin ? ", damp, stained, with moss at their feet" : ""}. Outside the walls is solid dark earth, nothing else.`
      : `All walls are old grey fieldstone and cut stone.${ruin ? ` The standing ones are broken off ragged at the top, mossy, with ivy. Where the render shows a thin, ragged, broken line of stones the wall has fallen to a low stub, knee to waist high: paint it that low, with stones and grass at its foot. ${gaps.length > 1 ? `In ${say(gaps.length)} places` : "In one place"} the wall is down to the ground (${gaps.map(mid).join("; ")}): grass and a few stones run through the gap.` : ""}`,
    ruin ? "Every doorway is an empty opening with the floor running straight through it." : "Every doorway is an open gap with the floor running straight through it; the game draws the doors.",
    `The rooms, and each thing in them once, over its shape in the render:`, ...rooms,
    ...(out ? [`${under ? "Elsewhere" : "In the yard and outside the wall"}, each once: ${out}.`] : []),
    ...(under ? [] : [`The ground: ${place.yard.groundWords ?? (ruin ? "rough wild grass of many greens, with moss, dead leaves and worn earth showing through" : "short grass")}. ${ruin ? "The yard is grown over; tufts of rank weeds stand where the render shows them. The old road along the bottom is a sunken strip of packed earth, half lost under grass." : place.lived ? "The yard is trodden earth, and the road along the bottom is packed earth with wheel ruts." : "The yard is trodden earth with grass creeping back over it, and so is the old road along the bottom."}`,
      ...(SEASONS[season] ? [`The season: ${SEASONS[season]}.`] : []),
      ...(trees.length ? [`Trees, each where the render shows it${grown.length ? `, ${say(grown.length)} of them young trees grown up inside the ruin` : ""}: ${[leafy ? `${some(leafy, "round leafy crown", "round leafy crowns")}, painted as deep layered foliage, dark at the rim and lit in the middle` : "", bare ? `${some(bare, "bare tree", "bare trees")} without a leaf, a round trunk with grey-brown branches spreading from it and the ground showing between them` : ""].filter(Boolean).join("; ")}.`] : [])]),
    ...(!under && ruin ? ["Turf, moss and dead leaves creep over the old floors, thickest along the walls."] : []),
    ...(floor.pieces.some(p => p.kind === "digpit") ? ["The two square pits are real holes with depth: smooth sides of bare earth slope down into shade, with a little loose earth on the grass beside them."] : []),
    ...(floor.pieces.some(p => p.kind === "cavein") ? [`The hole in the kitchen floor breaks straight off the flagstones, black and deep on its ${floor.pieces.find(p => p.kind === "cavein").face === "e" ? "left" : "right"} side; from its other side, level with the floor, broken slabs and rubble slope down into it.`] : []),
    ...(floor.pieces.some(p => p.kind === "screeslope") ? [`The rubble slope is loose stone, low and dim at its ${floor.pieces.find(p => p.kind === "screeslope").face === "w" ? "left" : "right"} side, rising to its other side where pale daylight falls on it.`] : []),
    ruin ? "Everything of wood, cloth and paper rotted away long ago: what is left is stone, rubble, rusted iron and what has grown since. Bare floor stays bare, with wear, cracks and stains." : place.lived ? "It is in daily use: small signs of it lie on tables and floors, scuffs, soot by the fires, a little straw. Bare floor stays bare." : "It stands empty: dust, dead leaves and cobwebs. Bare floor stays bare.",
    under ? "Light: soft and even from above, a little dim." : "Light: soft, even daylight from above, with short soft shadows.",
    "Style: rich painted textures; edges are made by colour and shadow, as in a gouache or oil painting, with no drawn lines and no black ink outlines. No grid lines, no text, no labels, no border, no frame."
  ].join("\n");
}

/** The post's history for the GM, in order, and what the ground is: what happened, what each left, and how to get in and down. */
export function postNotes(place) {
  if (!place.post) return [];
  if (!place.ruin) return [place.brief.condition === "kept" ? "It is in use: a gate, a yard, a hall and the cellars below it all." : "It was shut up and left in good order. Its walls, roofs and floors are sound, its fires are out and nobody is here. What could be carried is gone: the recess in the cool room is still locked, with nothing in it."];
  return [...place.history.map((e, i) => `${i + 1}. ${e.title}. ${e.did}`),
place.ruin === "fallen" ? "Ways in: the wall is knee high along most of its length, so anyone can step over it nearly anywhere (slow ground); the corners and the trees are what hides a watcher. The drain under the front wall takes a Small creature: move the token yourself." : "Ways in: the gate, over the fallen tree at the corner, the cleft in the back wall behind the wood yard, and the drain under the front wall (Small only: move the token yourself, the wall stands above it). Beside the gate the wall is down to the toppled pier's footing, knee high (slow ground). Everywhere else the yard wall still stands higher than a head: it has to be climbed.", "Ways down: the steps in the keeper's room, and the rubble slope through the kitchen floor. They join below, so there is a way round.",
    "Underfoot: short grass and old packed dirt in the yard; the wet hollow squelches; slate heaps shift and clatter; the pits and the rubble slope are steep, loose ground (greater difficult terrain).", "Things to find: the road's stopping places cut in the hall's slab, travellers' names in the first room, a gaming board cut in the lodge floor, rust stains on the cask bench, the ash tree's roots grown in through the wall of the long store, and the emptied strongbox."];
}
