/* Furnishing (0.2.0; design doc, "Furnishing: placement that makes sense"): fills a shell's rooms with pieces by the room's purpose, in six
   passes (the anchor on its wall, the use groups, storage along the walls left, dead space, a big room's open-floor pieces, fixtures and lights), each piece put where it
   scores best among the legal spots. Legal: inside its room, no piece in another's clear floor (shared clear floor is fine), nothing in a
   door's squares, nothing tall against a window, and every door, every piece's use side and the room's middle still reachable by a token
   one square wide. The seed only breaks ties, so the same shell and seed always give the same rooms. Pure logic, no Foundry globals.
   Rhea's rule above all (2026-12-06, 11:43 AM): realism. Every room's list is what that kind of room in a village of that means would hold. */
import { fightOf } from "./fight.mjs";
import { FARM_KITS } from "./farmkits.mjs";
import { kindOf, clearShare } from "./catalog.mjs";
import { problems, placementProblems, roomAt } from "./place.mjs";
/** 0.8.1: the gap between two bunks side by side in a barracks row (a bunk's long side is its way in: 1.4 leaves a whole square on the half-square grid a token stands on between two bunks 1.1 wide) */
const BUNK_GAP = 1.4;
/** a barracks bunk in the row after bunk n-1, and the footlocker at its foot */
const BUNK = (n, optional) => ({ id: `bunk-${n}`, yields: n > 3, kind: "bunk", label: "a two-tier wooden bunk", at: "wall", w: 1.1, h: 2, z: 5, color: "#7b5634", head: "wall", inset: 0.05, clearOf: [[["stair", "stairs", "stairwell"], 0.9, "flush"], [["brazier"], 1], [["table"], 0.9]], want: { row: [`bunk-${n - 1}`, BUNK_GAP], axis: "bunk-1" }, footlocker: FOOTLOCKER, ...(optional ? { optional: true } : {}) });
const FOOTLOCKER = { label: "a soldier's footlocker", w: 1.0, h: 0.5, z: 2, color: "#5e3e22" };

/* ---------- what each kind of room holds, as data ----------
   A step: { kind, label, at: "wall" | "corner" | "free" | "near" | "on" | "hung", w, h (along the wall x into the room, squares), z (feet),
   color, id, want: scoring wishes, count, group, glow, surface, light, part (chairs of a table), water, head (a bed's head: "wall") }.
   want: outside (an outside wall), window ("under" | "away"), near: [id, at most squares], far: [id, at least], door: "away" | "near",
   middle (towards the room's middle), long (the room's longer walls), opposite: id (the wall across from that piece's), mirror: [id, wall piece] (0.8.2: across the axis running to that wall piece). */
/** The rooms whose fire works all day (brief.mjs `hotWork`): hay keeps four squares off them. */
export const HOT_WORK = new Set(["smithy", "bakehouse", "brewhouse"]);
const C = { wood: "#7b5634", dark: "#5a3c22", mid: "#6e4a2c", iron: "#2e3033", stone: "#7d776e", brick: "#7a3b2a", cloth: "#8a3b30" };
/* 0.8.3 (Fable review 10: the house's chimney rose past a box room and no bedroom had a fire): a bedroom upstairs that the ground floor's stack
   rises past has a small fire on that stack, in a house of comfortable means or better (`flue`: only against the stack, no stack of its own) */
/** 0.20.0 (third review: a grate beside its stack): a fire on the stack that rises past the room, square before it where the wall allows, else as near as it goes */
const ON_STACK = q => [{ ...q, centreFlue: true }, { ...q, unless: q.id }];
const FLUE = { id: "flue-fire", kind: "hearth", label: "a small fireplace in the wall, a few coals in its grate", at: "wall", w: 1.2, h: 0.6, z: 3.5, color: "#7d776e", flue: true, optional: true, means: ["comfortable", "grand"], kinds: ["house", "smithy", "shop", "tavern"], glow: "#ff8a20",
  light: { kind: "hearth", bright: 5, dim: 15, color: "#ff8a20", at: "mouth" } };
/* 0.20.0 (first review: the lord and lady with nothing at night, the privy thirty squares off): a manor's best chambers have a close stool */
const MASTER_FLUE = { id: "master-flue", kind: "hearth", label: "a carved stone fireplace, a fire laid in the grate", at: "wall", w: 1.8, h: 0.7, z: 4.5, color: C.stone, want: { outside: true, window: "away", door: "away" }, glow: "#ff8a20", flue: true, optional: true,
  light: { kind: "hearth", bright: 10, dim: 20, color: "#ff8a20", at: "mouth" } };
const INN_POT = id => ({ id, kind: "bucket", label: "a chamber pot under a cloth", at: "wall", w: 0.5, h: 0.5, z: 1, color: "#7a6a50", want: { near: [id === "sv-pot" ? "cot-1" : "bed", 0.5] }, clearOf: [["hearth", "brazier"], 1], optional: true, kinds: id === "sv-pot" ? ["inn", "manor"] : ["inn"] });
const INN_WASH = (id, label) => ({ id, kind: "washstand", label, at: "wall", w: 0.9, h: 0.6, z: 3, color: "#7a5a3a", want: { window: "under" }, surface: "a basin, a jug and a towel", clearOf: [["hearth", "brazier"], 0.8], optional: true, kinds: ["inn"] });
const CLOSE_STOOL = { id: "close-stool", kind: "stool", label: "a close stool, a lidded box seat over a chamber pot", at: "corner", w: 0.6, h: 0.6, z: 1.8, color: "#5e3e22", kinds: ["manor"], optional: true };
/* 0.8.3 (Fable review 10: twelve beds and one table for four): the main room's table seats the household; `seats` is the range of sleepers
   in the house it is for (the house's beds and cots, guests' not counted); the longest that fits, biggest first, each smaller one only
   when no longer one found room (`unless`) */
const TABLES = [
  { id: "table", kind: "table", label: "a long trestle table with twelve chairs", at: "free", w: 5, h: 1.3, z: 2.5, color: "#8a5e38", want: { middle: true, far: ["hearth", 1.5] }, surface: "two loaves, a pot of stew, bowls and mugs", chairs: 12, candle: true, seats: [11, 99], optional: true, unless: "table" },
  { id: "table", kind: "table", label: "a long trestle table with ten chairs", at: "free", w: 4.2, h: 1.3, z: 2.5, color: "#8a5e38", want: { middle: true, far: ["hearth", 1.5] }, surface: "two loaves, a pot of stew, bowls and mugs", chairs: 10, candle: true, seats: [9, 99], optional: true, unless: "table" },
  { id: "table", kind: "table", label: "a long table with eight chairs", at: "free", w: 3.4, h: 1.3, z: 2.5, color: "#8a5e38", want: { middle: true, far: ["hearth", 1.5] }, surface: "a loaf, a pot of stew, bowls and mugs", chairs: 8, candle: true, seats: [7, 99], optional: true, unless: "table" },
  { id: "table", kind: "table", label: "a long table with six chairs", at: "free", w: 2.6, h: 1.3, z: 2.5, color: "#8a5e38", want: { middle: true, far: ["hearth", 1.5] }, surface: "a loaf, bowls, mugs and a jug", chairs: 6, candle: true, seats: [5, 99], optional: true, unless: "table" },
  { id: "table", kind: "table", label: "a wooden table with four chairs", at: "free", w: 1.9, h: 1.3, z: 2.5, color: "#8a5e38", want: { middle: true, far: ["hearth", 1.5] }, surface: "a loaf, bowls and mugs", chairs: 4, candle: true, seats: [0, 99], unless: "table" }
];
/* 0.8.3: a house with no main room (a kitchen and a parlour) dines in its parlour: the same tables in polished words, sized to the household
   only there (`dine`), so a house with both rooms keeps its parlour's table for four */
const DINING = TABLES.map(t => ({ ...t, label: t.chairs === 4 ? "a polished table with four chairs" : t.label.replace(/^a (long trestle|long) table/, "a polished dining table"), surface: "a cloth, a jug, cups and a candle",
  want: { middle: true, far: ["hearth", 2] }, dine: t.seats, seats: undefined, optional: true }));
export const PURPOSES = {
  smithy: {
    anchor: [
      { id: "forge", kind: "forge", label: "a brick forge with glowing coals", at: "wall", offLine: true, w: 3, h: 1.7, z: 3.5, color: C.brick, want: { outside: true, window: "away", door: "away" }, group: "smith", glow: "#ff5a10",
        chimney: { label: "the forge's stone chimney", w: 1.8, h: 0.95, z: 16, color: "#6b5a50" }, light: { kind: "forge", bright: 20, dim: 40, color: "#ff6a10", at: "mouth" } }
    ],
    groups: [
      { id: "bellows", kind: "bellows", label: "a pair of leather bellows", at: "wall", w: 1.2, h: 0.8, z: 2.5, color: "#5a3a22", group: "smith", want: { near: ["forge", 0.3] } },
      { id: "stump", kind: "stump", label: "an iron anvil on a tree stump", at: "free", offLine: true, w: 0.9, h: 0.9, z: 2, color: "#6a4a2c", group: "smith", want: { mouth: ["forge", 1.2, 2.2] },
        top: { id: "anvil", kind: "anvil", label: "an iron anvil", w: 0.7, h: 0.4, z: 2.9, color: C.iron } },
      { id: "trough", kind: "trough", label: "a quench trough of water", at: "wall", w: 1.8, h: 0.8, z: 2.5, color: "#4a3a28", water: true, group: "smith", want: { near: ["stump", 2.2], window: "away" } },
      { id: "coal", kind: "coal", label: "a bin of coal", at: "wall", w: 1.1, h: 1.1, z: 2, color: "#1c1c1c", group: "smith", want: { near: ["forge", 0.4] } },
      { id: "bench", kind: "bench", label: "a long workbench", at: "wall", w: 3.6, h: 0.9, z: 3, color: C.wood, want: { window: "under", far: ["forge", 2] }, surface: "hammers, tongs, files, punches and a few horseshoes", optional: true },
      { id: "bench", kind: "bench", label: "a workbench", at: "wall", w: 2.4, h: 0.9, z: 3, color: C.wood, want: { window: "under", far: ["forge", 2] }, surface: "hammers, tongs, files, punches and a few horseshoes", unless: "bench", optional: true },
      { id: "bench", kind: "bench", label: "a short workbench", at: "wall", w: 1.6, h: 0.9, z: 3, color: C.wood, want: { window: "under", far: ["forge", 2] }, surface: "hammers, tongs, files, punches and a few horseshoes", unless: "bench" },
      /* optional (0.3.0): a small smithy from a brief may have no wall left for it, and is still a smithy without it (a note, not a miss) */
      { id: "rack", kind: "rack", label: "a tall rack of tongs and hammers", at: "wall", w: 3.2, h: 0.4, z: 6.5, color: "#5b4129", want: { near: ["stump", 4], window: "away" }, optional: true }
    ],
    storage: [
      { id: "barstock", kind: "barstock", label: "a low rack of iron bars", at: "wall", w: 1.1, h: 1.0, z: 2, color: "#4b4038" },
      { id: "grindstone", kind: "grindstone", label: "a grindstone on a wooden frame", at: "wall", w: 0.9, h: 0.7, z: 2.5, color: "#8b8378", want: { window: "under" } },
      { id: "crate", kind: "crate", label: "a crate of nails and horseshoes", at: "corner", w: 0.8, h: 0.8, z: 2, color: "#8a6a44", want: { near: ["bench", 1.5] } }
    ],
    /* the open floor of a big room: a second place to work, kept off the lanes (Rhea, 4:09 PM: "some rooms look a little sparse for their size") */
    middle: [
      { id: "slack-tub", kind: "barrel", label: "a slack tub of water for quick quenching", at: "free", offLine: true, w: 0.8, h: 0.8, z: 2.5, color: "#5a4a38", water: true, want: { near: ["stump", 0.6] }, minArea: 40 },
      { id: "tool-tub", kind: "bucket", label: "a bucket of tongs and punches", at: "free", offLine: true, w: 0.6, h: 0.6, z: 2.5, color: "#4b4038", want: { near: ["stump", 0.5], far: ["slack-tub", 0.3] }, minArea: 50 },
      { id: "vise-bench", kind: "bench", label: "a heavy bench with a leg vise", at: "free", offWay: 5, w: 2, h: 0.9, z: 3, color: C.wood, want: { far: ["forge", 3], near: ["bench", 4] }, surface: "a leg vise, files, a rasp and a half-made hinge", minArea: 60 },
      { id: "second-stump", kind: "stump", label: "a second, smaller anvil on a stump for the striker", at: "free", offWay: 3, offLine: "only", w: 0.8, h: 0.8, z: 2, color: "#6a4a2c", want: { near: ["vise-bench", 1.5] }, minArea: 70 },
      { id: "bar-trestle", kind: "barstock", label: "lengths of iron bar laid across a pair of trestles", at: "free", offWay: 3, w: 2, h: 0.8, z: 2.5, color: "#4b4038", want: { far: ["forge", 3], near: ["vise-bench", 3] }, minArea: 90 },
      { id: "wheel", kind: "wheel", label: "a cart wheel waiting for its iron tyre", at: "free", offWay: 3, w: 1.3, h: 1.3, z: 0.6, color: "#6a4a2c", want: { far: ["forge", 2.5] }, minArea: 80 }
    ],
    fill: [
      { kind: "barrel", label: "a barrel of scrap iron", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" },
      { kind: "bucket", label: "a bucket and a broom", w: 0.6, h: 0.6, z: 2.5, color: "#7a6a50" },
      { kind: "crate", label: "a crate of charcoal", w: 0.8, h: 0.8, z: 2, color: "#5a4a38" },
      { kind: "rack", label: "a rack of finished tools: scythes, hoes and a pitchfork", w: 1.6, h: 0.4, z: 5.5, color: "#5b4129", at: "wall" },
      { kind: "sack", label: "sacks of charcoal", w: 1.0, h: 0.8, z: 2, color: "#3a332c" }
    ]
  },
  living: {
    anchor: [
      { id: "hearth", kind: "hearth", label: "a stone fireplace with a cooking fire", at: "wall", w: 2, h: 0.75, z: 4, color: C.stone, want: { outside: true, window: "away", door: "away", centred: true }, glow: "#ff8a20",
        chimney: { label: "the house's stone chimney", w: 1.4, h: 0.9, z: 18, color: "#6b5a50" }, light: { kind: "hearth", bright: 20, dim: 40, color: "#ff8a20", at: "mouth" } }
    ],
    groups: [
      { id: "woodbox", kind: "woodbox", label: "a box of firewood", at: "wall", w: 0.75, h: 0.7, z: 2, color: "#6e5034", want: { near: ["hearth", 0.4] } },
      { id: "rug", kind: "rug", label: "a rug before the fire", at: "front", of: "hearth", w: 2.4, h: 1.5, z: 0.05, color: C.cloth },
      ...TABLES
    ],
    storage: [
      { id: "shelves", kind: "shelves", label: "tall kitchen shelves", at: "wall", w: 2.2, h: 0.5, z: 6, color: "#6a4a2e", want: { window: "away", near: ["hearth", 5] }, surface: "pots, jars and a pan" },
      { id: "sideboard", kind: "sideboard", label: "a low sideboard", at: "wall", w: 1.8, h: 0.7, z: 3, color: "#74502f", want: { near: ["table", 3] }, surface: "plates, a jug and a crock" },
      { id: "water-barrel", kind: "barrel", label: "a water barrel", at: "corner", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", want: { near: ["shelves", 2.5] } }
    ],
    middle: [
      { id: "fireside-chair", kind: "chair", label: "a chair by the fire", at: "free", w: 0.6, h: 0.6, z: 3, color: C.mid, want: { near: ["hearth", 1.2] }, minArea: 30 },
      { id: "work-table", kind: "desk", label: "a work table for preparing food", at: "wall", w: 1.6, h: 0.8, z: 2.5, color: "#8a5e38", want: { near: ["shelves", 2], window: "under" }, surface: "a chopping board, onions, a knife and a crock", minArea: 45 },
      { id: "spinning-wheel", kind: "wheel", label: "a spinning wheel with its stool", at: "free", w: 1.0, h: 0.8, z: 3, color: "#6a4a2c", want: { far: ["table", 1.5], near: ["hearth", 4] }, minArea: 60 },
      { id: "churn", kind: "bucket", label: "a butter churn", at: "free", w: 0.6, h: 0.6, z: 3, color: "#7a5a3a", want: { near: ["work-table", 0.8] }, minArea: 50 },
      { id: "door-bench", kind: "bench", label: "a bench by the door for boots", at: "wall", w: 1.6, h: 0.6, z: 2, color: C.wood, want: { near: ["frontdoor", 1.5] }, minArea: 55 },
    ],
    fill: [
      { kind: "barrel", label: "a barrel of flour", w: 0.8, h: 0.8, z: 3, color: "#7a5a3a" },
      { kind: "chest", label: "a wooden chest of linen", w: 1.0, h: 0.65, z: 2, color: "#5e3e22", at: "wall" },
      { kind: "bucket", label: "a bucket and a broom", w: 0.6, h: 0.6, z: 2.5, color: "#7a6a50" }
    ]
  },
  bedroom: {
    anchor: [
      { id: "bed", kind: "bed", sleeps: 2, label: "a bed", at: "wall", w: 1.3, h: 2, z: 2, color: "#c9b892", head: "wall", group: "sleep", want: { window: "away", door: "away" } }
    ],
    groups: [
      { id: "nightstand", kind: "nightstand", label: "a small bedside table", at: "wall", w: 0.6, h: 0.6, z: 2.3, color: C.mid, group: "sleep", want: { beside: ["bed", "head"] }, candle: true },
      { id: "chest", kind: "chest", label: "a wooden chest at the foot of the bed", at: "foot", of: "bed", w: 1.0, h: 0.65, z: 2, color: "#5e3e22", group: "sleep" },
      FLUE
    ],
    storage: [
      { id: "wardrobe", kind: "wardrobe", label: "a wardrobe", at: "wall", w: 1.5, h: 0.6, z: 6.5, color: C.dark, want: { window: "away", far: ["bed", 0.5] } },
      { id: "washstand", kind: "washstand", label: "a washstand", at: "wall", w: 0.9, h: 0.6, z: 3, color: "#7a5a3a", want: { window: "under" }, surface: "a basin and a jug" },
      { id: "pegs", kind: "pegs", label: "wall pegs with cloaks", at: "hung", w: 1.4, h: 0.2, z: 5, color: "#4f5a3a", want: { near: ["door", 2] } },
      CLOSE_STOOL
    ],
    middle: [
      { id: "bedside-rug", kind: "rug", label: "a rag rug beside the bed", at: "free", w: 1.6, h: 1.0, z: 0.05, color: "#7a6a50", want: { mouth: ["bed", 0.3, 1] }, minArea: 20 },
      { id: "writing-table", kind: "desk", label: "a small table with a chair", at: "wall", w: 1.2, h: 0.7, z: 2.5, color: "#8a5e38", chairs: 1, want: { window: "under", far: ["bed", 1] }, surface: "a candle stub, a mending basket and a cup", minArea: 30 }
    ],
    fill: [
      { kind: "chest", label: "a small chest", w: 0.8, h: 0.6, z: 2, color: "#5e3e22", at: "wall", once: true },
      /* Fable review 6 (four chairs and two stools in one bedroom): one of each, and a bench and a shelf for the rest of the wall */
      { kind: "stool", label: "a stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid, once: true },
      { kind: "bucket", label: "a basket of laundry", w: 0.7, h: 0.7, z: 2, color: "#a08a60", once: true },
      { kind: "chair", label: "a chair", w: 0.6, h: 0.6, z: 2.5, color: C.mid, once: true },
      { kind: "bench", label: "a low bench along the wall", w: 1.4, h: 0.5, z: 1.5, color: C.mid, at: "wall", once: true },
      { kind: "shelves", label: "a small shelf of a few books and keepsakes", w: 1.2, h: 0.4, z: 5, color: "#5e3e22", at: "wall", once: true }
    ]
  },
  shop: {
    anchor: [
      /* the counter splits the shopkeeper's side from the customers' (the community's rule 2): across the room from the front door, before the
         door to the home, one end closed off by a wall (0.19.0, Fable review: it stood an island far from that door) */
      { id: "counter", kind: "counter", label: "a long shop counter", at: "wall", group: "counter", w: 3, h: 0.8, z: 3.2, color: C.wood, inset: 1.2, want: { near: ["servedoor", 1.5], corner: true, faceDoor: true },
        surface: "a set of scales, a ledger, a few coins and a candle", candle: true }
    ],
    groups: [
      { id: "stool", kind: "stool", label: "the shopkeeper's stool", at: "behind", of: "counter", group: "counter", w: 0.5, h: 0.5, z: 2, color: C.mid, optional: true },   /* (0.19.0: where the way through to the kitchen opens behind the counter, the shopkeeper stands) */
      { id: "display-1", kind: "table", label: "a display table of goods", at: "free", w: 1.6, h: 1.0, z: 2.5, color: "#8a5e38", want: { middle: true, near: ["frontdoor", 4] }, surface: "folded cloth, pots and tin cups" },
      { id: "display-2", kind: "table", label: "a display table of goods", at: "free", w: 1.6, h: 1.0, z: 2.5, color: "#8a5e38", want: { middle: true, far: ["display-1", 2] }, surface: "boots, belts and a few knives" }
    ],
    storage: [
      /* (0.19.0: the way through to the home takes the wall behind the counter: beside it) */
      { id: "shop-shelves-1", kind: "shelves", label: "tall shelves of jars and bottles by the counter", at: "wall", group: "counter", w: 2.4, h: 0.5, z: 6.5, color: "#6a4a2e", want: { near: ["counter", 1.5], window: "away" }, within: ["counter", 2.6], surface: "jars, bottles, rope and lamp oil", optional: true },
      { id: "shop-shelves-1", kind: "shelves", label: "tall, narrow shelves of jars and bottles by the counter", at: "wall", group: "counter", w: 1.4, h: 0.5, z: 6.5, color: "#6a4a2e", want: { near: ["counter", 1.5], window: "away" }, within: ["counter", 2.6], surface: "jars, bottles, rope and lamp oil", unless: "shop-shelves-1", optional: true },
      { id: "shop-shelves-1", kind: "shelves", label: "tall shelves of jars and bottles", at: "wall", w: 2.4, h: 0.5, z: 6.5, color: "#6a4a2e", want: { near: ["counter", 1.5], window: "away" }, surface: "jars, bottles, rope and lamp oil", unless: "shop-shelves-1" },
      { id: "shop-shelves-2", kind: "shelves", label: "tall shelves of goods", at: "wall", w: 2.4, h: 0.5, z: 6.5, color: "#6a4a2e", want: { window: "away", far: ["counter", 1] }, surface: "baskets, candles and blankets" },
      { id: "shop-shelves-3", kind: "shelves", label: "tall shelves of crockery and tin ware", at: "wall", w: 2.2, h: 0.5, z: 6.5, color: "#6a4a2e", want: { window: "away", far: ["shop-shelves-2", 1] }, surface: "plates, jugs, mugs and pans", optional: true },
      { id: "shop-shelves-4", kind: "shelves", label: "tall shelves of bolts of cloth", at: "wall", w: 2, h: 0.5, z: 6.5, color: "#6a4a2e", want: { window: "away", far: ["shop-shelves-3", 1] }, surface: "bolts of wool, linen and sacking", minArea: 60, optional: true },
      { id: "shop-barrels", kind: "barrel", label: "a barrel of apples", at: "corner", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", want: { near: ["frontdoor", 4] } }
    ],
    middle: [
      { id: "display-3", kind: "table", label: "a display table of goods", at: "free", w: 1.6, h: 1.0, z: 2.5, color: "#8a5e38", want: { far: ["display-1", 2], near: ["counter", 5] }, surface: "candles, soap, a coil of rope and a few lamps", minArea: 70 },
      { id: "onion-crate", kind: "crate", label: "an open crate of onions and turnips", at: "free", w: 0.8, h: 0.8, z: 2, color: "#8a6a44", want: { near: ["frontdoor", 3] }, minArea: 60 },
      { id: "broom-barrel", kind: "barrel", label: "a barrel of brooms and walking sticks", at: "free", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", want: { near: ["display-2", 1.5] }, minArea: 70 },
      { id: "grain-sacks", kind: "sack", label: "open sacks of grain and beans for sale", at: "free", w: 1.4, h: 0.8, z: 2, color: "#b49a6a", want: { near: ["counter", 2] }, minArea: 70 },
      { id: "customer-bench", kind: "bench", label: "a bench for waiting customers", at: "wall", w: 1.8, h: 0.6, z: 2, color: C.wood, want: { near: ["frontdoor", 2.5] }, minArea: 80 },
    ],
    fill: [
      { kind: "barrel", label: "a barrel of salt fish", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" },
      { kind: "sack", label: "sacks of grain", w: 1.0, h: 0.8, z: 2, color: "#b49a6a" },
      { kind: "crate", label: "a crate of goods", w: 0.8, h: 0.8, z: 2, color: "#8a6a44" },
      /* 0.8.0: the fill cap (two of one thing a room) needs more kinds of thing to fill a shop's walls */
      { kind: "bucket", label: "a basket of apples", w: 0.7, h: 0.7, z: 1.5, color: "#a07a48" },
      { kind: "rack", label: "a rack of brooms, rakes and buckets for sale", w: 1.2, h: 0.4, z: 5, color: "#5b4129", at: "wall" },
      { kind: "bench", label: "a bench for waiting customers", w: 1.4, h: 0.5, z: 2, color: C.wood, at: "wall", once: true },
      { kind: "shelves", label: "a low set of shelves of baskets and brushes", w: 1.6, h: 0.5, z: 3.5, color: "#6a4a2e", at: "wall", once: true },
      { kind: "rack", label: "a stand of rolled matting and hides for sale", w: 1.4, h: 0.5, z: 4, color: "#7a5a3a", at: "wall", once: true },
      { kind: "chest", label: "an open chest of ribbons and buttons", w: 1.1, h: 0.6, z: 2, color: "#5e3e22", at: "wall", once: true },
      { kind: "pegs", label: "a row of pegs hung with harness, straps and hats for sale", w: 1.6, h: 0.2, z: 5, color: "#6b4a2b", at: "hung", once: true },
      { kind: "crate", label: "a coil of rope and a crate of lamp oil", w: 0.8, h: 0.8, z: 2, color: "#8a6a44" }
    ]
  },
  /* 0.3.0 (the shell from a brief): a comfortable or grand house's own kitchen and parlour */
  kitchen: {
    anchor: [
      { id: "hearth", kind: "hearth", label: "a wide cooking hearth with a pot on its hook", at: "wall", w: 2.2, h: 0.8, z: 4, color: C.stone, want: { outside: true, window: "away", door: "away", centred: true }, glow: "#ff8a20",
        chimney: { label: "the kitchen's stone chimney", w: 1.5, h: 0.9, z: 18, color: "#6b5a50" }, light: { kind: "hearth", bright: 20, dim: 40, color: "#ff8a20", at: "mouth" } }
    ],
    groups: [
      { id: "woodbox", kind: "woodbox", label: "a box of firewood", at: "wall", w: 0.75, h: 0.7, z: 2, color: "#6e5034", want: { near: ["hearth", 0.4] } },
      { id: "work-table", kind: "table", label: "a scrubbed kitchen work table", at: "free", w: 2, h: 1, z: 2.5, color: "#8a5e38", want: { middle: true, far: ["hearth", 1.2] }, surface: "a chopping board, onions, a knife, a crock and a candle", candle: true }
    ],
    storage: [
      { id: "shelves", kind: "shelves", label: "tall kitchen shelves", at: "wall", w: 2.2, h: 0.5, z: 6, color: "#6a4a2e", want: { window: "away", near: ["hearth", 5] }, surface: "pots, jars, a pan and a pestle" },
      { id: "water-barrel", kind: "barrel", label: "a water barrel", at: "corner", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", want: { near: ["backdoor", 3] } },
      { id: "dresser", kind: "sideboard", label: "a low dresser", at: "wall", w: 1.8, h: 0.7, z: 3, color: "#74502f", want: { window: "under", far: ["hearth", 1] }, surface: "plates, a jug and a bread crock" }
    ],
    middle: [
      { id: "churn", kind: "bucket", label: "a butter churn", at: "free", w: 0.6, h: 0.6, z: 3, color: "#7a5a3a", want: { near: ["work-table", 0.8] }, minArea: 25 },
      { id: "stool", kind: "stool", label: "a stool by the hearth", at: "free", w: 0.5, h: 0.5, z: 1.5, color: C.mid, want: { near: ["hearth", 1.2] }, minArea: 25 }
    ],
    fill: [
      { kind: "barrel", label: "a barrel of flour", w: 0.8, h: 0.8, z: 3, color: "#7a5a3a", once: true },
      { kind: "sack", label: "sacks of turnips and onions", w: 1.0, h: 0.8, z: 2, color: "#b49a6a" },
      { kind: "bucket", label: "a bucket and a broom", w: 0.6, h: 0.6, z: 2.5, color: "#7a6a50" }
    ]
  },
  parlour: {
    anchor: [
      { id: "hearth", kind: "hearth", label: "a stone fireplace", at: "wall", w: 2, h: 0.75, z: 4, color: C.stone, want: { outside: true, window: "away", door: "away", centred: true }, glow: "#ff8a20",
        chimney: { label: "the parlour's stone chimney", w: 1.4, h: 0.9, z: 18, color: "#6b5a50" }, light: { kind: "hearth", bright: 20, dim: 40, color: "#ff8a20", at: "mouth" } }
    ],
    groups: [
      { id: "rug", kind: "rug", label: "a woven rug before the fire", at: "front", of: "hearth", w: 2.6, h: 1.6, z: 0.05, color: C.cloth },
      { id: "settle", kind: "bench", label: "a high-backed settle facing the fire", at: "free", w: 1.8, h: 0.6, z: 3, color: C.wood, want: { mouth: ["hearth", 2, 2.8] } },
      ...DINING
    ],
    storage: [
      { id: "cabinet", kind: "shelves", label: "a tall glass-fronted cabinet", at: "wall", w: 1.6, h: 0.5, z: 6.5, color: C.dark, want: { window: "away", far: ["hearth", 1] }, surface: "pewter plates, a candlestick and a few books" , means: ["comfortable", "grand"] },
      /* Fable review 6: a humble parlour's is a plain dresser (glass is for comfortable means up) */
      { id: "cabinet", kind: "shelves", label: "a plain oak dresser", at: "wall", w: 1.6, h: 0.5, z: 6.5, color: C.dark, want: { window: "away", far: ["hearth", 1] }, surface: "pewter plates, a candlestick and a few books", means: ["humble"] },
      { id: "sideboard", kind: "sideboard", label: "a low sideboard", at: "wall", w: 1.8, h: 0.7, z: 3, color: "#74502f", want: { near: ["table", 3] }, surface: "a decanter, cups and a lamp" }
    ],
    middle: [
      { id: "armchair", kind: "chair", label: "a cushioned chair by the fire", at: "free", w: 0.7, h: 0.7, z: 3, color: "#7a4a3a", want: { near: ["hearth", 1.4] }, minArea: 30 },
      { id: "writing-desk", kind: "desk", label: "a writing desk with a chair", at: "wall", w: 1.4, h: 0.7, z: 2.5, color: "#7a5434", chairs: 1, want: { window: "under", far: ["hearth", 2] }, surface: "an inkwell, a quill, a ledger and a candle stub", minArea: 40 }
    ],
    fill: [
      { kind: "chest", label: "a carved chest", w: 1.0, h: 0.65, z: 2, color: "#5e3e22", at: "wall" },
      { kind: "stool", label: "a footstool", w: 0.5, h: 0.5, z: 1.2, color: "#7a4a3a" },
      { kind: "pegs", label: "a hanging tapestry", w: 1.6, h: 0.2, z: 6, color: "#6a4a5a", at: "hung" }
    ]
  },
  store: {
    anchor: [
      { id: "store-shelves", kind: "shelves", label: "tall storeroom shelves", at: "wall", w: 2.4, h: 0.5, z: 6.5, color: "#6a4a2e", want: { window: "away", door: "away" }, surface: "boxes, bolts of cloth and crocks" }
    ],
    groups: [],
    storage: [
      { id: "store-crates", kind: "crate", label: "a stack of crates", at: "corner", w: 1.0, h: 1.0, z: 3, color: "#8a6a44" },
      { id: "store-sacks", kind: "sack", label: "sacks of flour and grain", at: "wall", w: 1.6, h: 0.8, z: 2, color: "#b49a6a" }
    ],
    fill: [
      { kind: "barrel", label: "a barrel of ale", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" },
      { kind: "crate", label: "a crate of goods", w: 0.8, h: 0.8, z: 2, color: "#8a6a44" },
      { kind: "sack", label: "a sack of beans", w: 0.8, h: 0.7, z: 2, color: "#b49a6a" }
    ]
  },
  /* 0.4.0: a cellar under the house: casks on their racks, shelves of preserves, sacks of roots, kept cool and dark (no lamp: the steps
     bring light down from above, and a cellar is dark at the table too) */
  cellar: {
    anchor: [
      { id: "cellar-casks", kind: "casks", label: "a rack of casks lying on their sides", at: "wall", w: 3, h: 1.1, z: 3.5, color: "#6b4a2b", want: { door: "away" } }
    ],
    groups: [],
    storage: [
      { id: "cellar-shelves", kind: "shelves", label: "shelves of crocks and jars of preserves", at: "wall", w: 2.4, h: 0.5, z: 6, color: "#5a3c22", surface: "crocks, jars of preserves and a cheese" },
      { id: "cellar-roots", kind: "sack", label: "sacks of turnips and potatoes", at: "corner", w: 1.6, h: 0.8, z: 2, color: "#9a8460" }
    ],
    fill: [
      { kind: "barrel", label: "a barrel of salted meat", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" },
      { kind: "crate", label: "a crate of apples", w: 0.8, h: 0.8, z: 2, color: "#8a6a44" },
      { kind: "barrel", label: "a cask of ale", w: 0.8, h: 0.8, z: 3, color: "#5e4026" },
      { kind: "sack", label: "a sack of onions", w: 0.8, h: 0.7, z: 2, color: "#a88f62" }
    ]
  },
  /* 0.8.3 (Fable review 14: "the wine cellar holds the same three pieces as the cellar and nothing for wine"): the second cellar keeps what
     its name says; a smithy's is its coal cellar */
  winecellar: {
    anchor: [
      { id: "wc-casks", kind: "casks", label: "a rack of wine casks lying on their sides", at: "wall", w: 3, h: 1.1, z: 3.5, color: "#5e3a26", want: { door: "away" } }
    ],
    groups: [],
    storage: [
      { id: "wc-rack", kind: "rack", label: "a wine rack of dusty bottles", at: "wall", w: 1.4, h: 0.5, z: 5, color: "#5b4129" },
      /* 0.8.4: a second tall rack where the wall holds one (a small shop's wine cellar under its main room left four squares bare) */
      { id: "wc-rack-2", kind: "rack", label: "a tall wine rack, its bottles laid in rows", at: "wall", w: 1.8, h: 0.5, z: 5, color: "#5b4129", optional: true, minArea: 16 }
    ],
    fill: [
      { kind: "barrel", label: "a small cask of wine", w: 0.7, h: 0.7, z: 2.5, color: "#5e3a26" },
      { kind: "crate", label: "a crate of bottles packed in straw", w: 0.8, h: 0.8, z: 2, color: "#8a6a44" },
      /* its walls lined with racks, not left bare (the dead-space rule) */
      { kind: "rack", label: "a wine rack of dusty bottles", w: 1.4, h: 0.5, z: 5, color: "#5b4129", at: "wall" }
    ]
  },
  coalcellar: {
    anchor: [
      { id: "cc-heap", kind: "coal", label: "a heap of coal against the wall", at: "wall", w: 2, h: 1.2, z: 1.2, color: "#1e1c1a", want: { door: "away" } }
    ],
    groups: [],
    storage: [
      { id: "cc-bin", kind: "bin", label: "a bin of charcoal", at: "wall", w: 1.1, h: 1.1, z: 2, color: "#2b2622" }
    ],
    fill: [
      { kind: "sack", label: "a sack of charcoal", w: 0.8, h: 0.7, z: 2, color: "#4a4038" },
      { kind: "basket", label: "a basket of coal", w: 0.7, h: 0.7, z: 1.5, color: "#3a3028" },
      { kind: "coal", label: "a heap of coal against the wall", w: 1.6, h: 1, z: 1.2, color: "#1e1c1a", at: "wall" }
    ]
  },
  /* 0.7.0, crypts (crypt.mjs): stone rooms of the dead. The state's words (tended, abandoned, defiled) are laid on afterwards by crypt.mjs
     `dress`; the lists here are the tended crypt's. Crypts are sparse by nature: no fillers (their floors skip the dead-space check). */
  tomb: {
    anchor: [
      { id: "sarcophagus", kind: "sarcophagus", label: "a carved stone sarcophagus", at: "free", w: 1.1, h: 2.2, z: 3.2, color: "#8f8a80", want: { middle: true }, candle: true }
    ],
    groups: [
      { id: "tomb-niches", kind: "niches", label: "burial niches cut into the wall, each holding wrapped bones", at: "hung", w: 2.6, h: 0.3, z: 5, color: "#5d5850", want: { door: "away" } }
    ],
    storage: [
      { id: "tomb-niches-2", kind: "niches", label: "burial niches cut into the wall, each holding wrapped bones", at: "hung", w: 2.6, h: 0.3, z: 5, color: "#5d5850", want: { far: ["tomb-niches", 1] } },
      { id: "tomb-urn", kind: "urn", label: "a stone funeral urn", at: "corner", w: 0.6, h: 0.6, z: 2.5, color: "#7a6e60" }
    ],
    middle: [
      { id: "sarcophagus-2", kind: "sarcophagus", label: "a plainer stone sarcophagus", at: "free", w: 1.1, h: 2.2, z: 3, color: "#878278", want: { far: ["sarcophagus", 0.6] }, minArea: 24 }
    ],
    fill: []
  },
  passage: {
    anchor: [],
    groups: [
      /* optional: a large crypt's lower passage is all archways on both sides, with no wall left for them */
      { id: "passage-niches-1", kind: "niches", label: "burial niches cut into the passage wall", at: "hung", w: 3, h: 0.3, z: 5, color: "#5d5850", want: { door: "away" }, optional: true },
      { id: "passage-niches-2", kind: "niches", label: "burial niches cut into the passage wall", at: "hung", w: 3, h: 0.3, z: 5, color: "#5d5850", want: { far: ["passage-niches-1", 2] }, optional: true }
    ],
    storage: [
      { id: "passage-urn", kind: "urn", label: "a stone funeral urn", at: "corner", w: 0.6, h: 0.6, z: 2.5, color: "#7a6e60", optional: true }
    ],
    fill: []
  },
  crypthall: {
    anchor: [
      { id: "altar", kind: "altar", label: "a stone altar", at: "wall", w: 2.2, h: 1, z: 3.2, color: "#8f8a80", want: { door: "away", centred: true }, surface: "candles, a bowl of offerings and dried flowers", candle: true }
    ],
    groups: [
      { id: "brazier-1", kind: "brazier", label: "an iron brazier", at: "free", w: 0.7, h: 0.7, z: 3.5, color: "#2e3033", want: { near: ["altar", 1] }, light: { kind: "brazier", bright: 20, dim: 40, color: "#ff9a40", at: "mouth" } },
      { id: "brazier-2", means: ["comfortable", "grand"], kind: "brazier", label: "an iron brazier", at: "free", w: 0.7, h: 0.7, z: 3.5, color: "#2e3033", want: { mirror: ["brazier-1", "altar"] }, light: { kind: "brazier", bright: 20, dim: 40, color: "#ff9a40", at: "mouth" } },
      { id: "hall-sarcophagus", means: ["comfortable", "grand"], kind: "sarcophagus", label: "the great carved sarcophagus of the founder", at: "free", w: 1.3, h: 2.4, z: 3.5, color: "#958f84", want: { middle: true, far: ["altar", 1.5] } },
      { id: "hall-sarcophagus", means: ["humble"], kind: "sarcophagus", label: "a plain stone sarcophagus, the family's oldest", at: "free", w: 1.3, h: 2.4, z: 3.5, color: "#958f84", want: { middle: true, far: ["altar", 1.5] } }
    ],
    storage: [
      { id: "hall-niches", kind: "niches", label: "rows of burial niches cut into the wall", at: "hung", w: 3, h: 0.3, z: 5, color: "#5d5850", want: { far: ["altar", 1] } },
      { id: "statue-1", means: ["comfortable", "grand"], kind: "statue", clearOf: [["niches"], 0.1], label: "a stone statue of a robed mourner", at: "corner", w: 0.9, h: 0.9, z: 7, color: "#8a857c", want: { near: ["altar", 3] }, optional: true },
      { id: "statue-2", means: ["comfortable", "grand"], kind: "statue", clearOf: [["niches"], 0.1], label: "a stone statue of a robed mourner", at: "corner", w: 0.9, h: 0.9, z: 7, color: "#8a857c", want: { near: ["altar", 3], far: ["statue-1", 2] }, optional: true }
    ],
    /* (its pillars are the shell's own, crypt.mjs) */
    fill: []
  },
  /* 0.22.0: the crypt under a great temple: its tombs, piers and braziers are the shell's own (crypt.mjs `templeCrypt`) */
  undercroft: {
    anchor: [{ id: "crypt-altar", kind: "altar", label: "a small stone altar", at: "wall", w: 1.8, h: 0.9, z: 3.2, color: "#8f8a80", want: { door: "away", centred: true }, surface: "candles, a bowl of offerings and dried flowers", candle: true }],
    groups: [], storage: [], fill: []
  },
  /* the building over a crypt (crypt.mjs, Rhea 2026-12-12: "Pick it in the dialog"): a small stone tomb house, or a chapel for a grand crypt */
  tombhouse: {
    anchor: [
      { id: "offering", kind: "altar", label: "a stone offering table", at: "wall", w: 1.6, h: 0.8, z: 3, color: "#8f8a80", want: { door: "away", centred: true }, surface: "candles, dried flowers and a few coins", candle: true }
    ],
    groups: [
      { id: "mourners-bench", kind: "bench", label: "a stone bench for mourners", at: "wall", w: 1.8, h: 0.7, z: 1.5, color: "#8a857c", want: { far: ["offering", 1] } }
    ],
    storage: [
      { id: "house-urn", kind: "urn", label: "a stone funeral urn", at: "corner", w: 0.6, h: 0.6, z: 2.5, color: "#7a6e60", optional: true }
    ],
    fill: []
  },
  chapel: {
    anchor: [
      { id: "chapel-altar", kind: "altar", label: "the chapel's stone altar", at: "wall", w: 2.4, h: 1, z: 3.2, color: "#8f8a80", want: { door: "away", centred: true }, surface: "candles, a holy book and a silver bowl", candle: true }
    ],
    /* 0.7.1: the pews stand in rows facing the altar, placed with the steps by crypt.mjs (wayDown) */
    groups: [],
    storage: [
      { id: "chapel-statue", kind: "statue", label: "a stone statue of a saint", at: "corner", w: 0.9, h: 0.9, z: 7, color: "#8a857c", want: { near: ["chapel-altar", 3] }, optional: true },
      { id: "chapel-urn", kind: "urn", label: "a tall stone urn", at: "corner", w: 0.6, h: 0.6, z: 3, color: "#7a6e60", optional: true }
    ],
    fill: []
  },
  /* ---------- 0.8.0: a farm's outbuildings (site.mjs); 0.21.0: its barn, cow house, stable, hay barn and cart shed (farmkits.mjs) ---------- */
  ...FARM_KITS,
  shed: {
    anchor: [
      { id: "shed-bench", kind: "bench", label: "a workbench", at: "wall", w: 2, h: 0.8, z: 3, color: "#7b5634", want: { window: "under" }, surface: "a saw, a mallet, nails and a whetstone" }
    ],
    groups: [
      { id: "shed-rack", kind: "rack", label: "a rack of spades, hoes and a scythe", at: "wall", w: 1.6, h: 0.4, z: 5.5, color: "#5b4129", want: { window: "away" }, optional: true, sites: ["farm"] },
      /* Fable review 7 (an inn's and a mill's shed full of farm tools): an inn's holds the yard's and the coaches' spares, a mill's the millwright's */
      { id: "shed-rack", kind: "rack", label: "a rack with an axe, a saw, a pitchfork and spare harness", at: "wall", w: 1.6, h: 0.4, z: 5.5, color: "#5b4129", want: { window: "away" }, optional: true, sites: ["inn"] },
      { id: "shed-rack", kind: "rack", label: "a rack of mill picks, spare wooden cogs and sack hooks", at: "wall", w: 1.6, h: 0.4, z: 5.5, color: "#5b4129", want: { window: "away" }, optional: true, sites: ["mill"] }
    ],
    storage: [
      { id: "shed-barrow", kind: "barrow", label: "a wheelbarrow", at: "corner", w: 0.8, h: 1.4, z: 2, color: "#6a4a2c" }
    ],
    fill: [
      { kind: "barrel", label: "a barrel of lamp oil", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" },
      { kind: "sack", label: "sacks of seed", w: 1.0, h: 0.8, z: 2, color: "#b09a70", sites: ["farm"] },
      { kind: "sack", label: "a spare cart wheel and a coil of tarred rope", w: 1.0, h: 0.8, z: 2, color: "#7a5a3a", sites: ["inn"] },
      { kind: "sack", label: "empty flour sacks in a bundle", w: 1.0, h: 0.8, z: 2, color: "#b09a70", sites: ["mill"] },
      { kind: "crate", label: "a crate of tools", w: 0.8, h: 0.8, z: 2, color: "#8a6a44" },
      { kind: "bucket", label: "a bucket and a coil of rope", w: 0.6, h: 0.6, z: 2, color: "#7a6a50" }
    ]
  },
  /* ---------- 0.8.0, "More buildings": the inn, manor, temple, guard tower and mill ---------- */
  /* 0.21.0: a horse's stall is 6 by 9 feet (real-places, "Stable"; they stood 10 by 11), in one row down the long wall away from the doors, a passage behind them (site.mjs sets `back`) */
  stable: {
    anchor: [
      { id: "stall-1", kind: "stall", label: "a horse stall with straw and a manger", at: "wall", w: 1.25, h: 1.85, z: 4.5, color: "#7b5634", want: { door: "away", corner: true } }
    ],
    groups: [
      { id: "stall-2", kind: "stall", label: "a horse stall with straw and a manger", at: "wall", w: 1.25, h: 1.85, z: 4.5, color: "#7b5634", want: { near: ["stall-1", 0.1] } },
      { id: "stall-3", kind: "stall", label: "a horse stall with straw and a manger", at: "wall", w: 1.25, h: 1.85, z: 4.5, color: "#7b5634", want: { near: ["stall-2", 0.1] }, optional: true },
      /* Fable review 3: the groom and the feed before the extra stalls take the walls */
      /* Fable review 2: the groom who keeps the horses sleeps by them */
      { id: "stable-groom-cot", kind: "bed", label: "a groom's cot with a horse blanket", at: "corner", w: 1, h: 2, z: 1.8, color: "#bfb08a", head: "wall", want: { door: "away" }, optional: true },
      { id: "stable-bin", kind: "bin", label: "a feed bin of oats", at: "wall", w: 1.4, h: 0.8, z: 3, color: "#7a5a3a", want: { near: ["stall-1", 2] }, optional: true },
      /* Fable review 6 (three stables with no hay, one with no tack): the tack and hay before the extra stalls take the walls */
      { id: "stable-tack", kind: "rack", label: "a rack of saddles, bridles and harness", at: "wall", w: 1.6, h: 0.4, z: 5.5, color: "#5b4129", want: { window: "away" } },
      { id: "stable-hay", kind: "hay", label: "a heap of hay for the horses", at: "corner", w: 1.2, h: 1.2, z: 5, color: "#c8a85a", optional: true },
      /* 0.8.0 (Fable review 1): an inn's stable holds about half as many horses as it has guest beds, at least four; as many stalls as
         the walls take */
      { id: "stall-4", kind: "stall", label: "a horse stall with straw and a manger", at: "wall", w: 1.25, h: 1.85, z: 4.5, color: "#7b5634", want: { near: ["stall-3", 0.1] }, optional: true },
      { id: "stall-5", kind: "stall", label: "a horse stall with straw and a manger", at: "wall", w: 1.25, h: 1.85, z: 4.5, color: "#7b5634", want: { near: ["stall-4", 0.1] }, optional: true },
      { id: "stall-6", kind: "stall", label: "a horse stall with straw and a manger", at: "wall", w: 1.25, h: 1.85, z: 4.5, color: "#7b5634", want: { near: ["stall-5", 0.1] }, optional: true },
      { id: "stall-7", kind: "stall", label: "a horse stall with straw and a manger", at: "wall", w: 1.25, h: 1.85, z: 4.5, color: "#7b5634", want: { near: ["stall-6", 0.1] }, optional: true },
      { id: "stall-8", kind: "stall", label: "a horse stall with straw and a manger", at: "wall", w: 1.25, h: 1.85, z: 4.5, color: "#7b5634", want: { near: ["stall-7", 0.1] }, optional: true },
      { id: "stall-9", kind: "stall", label: "a horse stall with straw and a manger", at: "wall", w: 1.25, h: 1.85, z: 4.5, color: "#7b5634", want: { near: ["stall-8", 0.1] }, optional: true },
      { id: "stall-10", kind: "stall", label: "a horse stall with straw and a manger", at: "wall", w: 1.25, h: 1.85, z: 4.5, color: "#7b5634", want: { near: ["stall-9", 0.1] }, optional: true }
    ],
    storage: [],
    middle: [
      { id: "stable-cart", kind: "carriage", label: "a covered cart, its shafts down", at: "free", pointAt: "frontdoor", w: 1.4, h: 2.6, z: 4, color: "#7a5636", want: { far: ["stall-1", 1.5] }, minArea: 48 }
    ],
    fill: [
      { kind: "crate", label: "a crate of horseshoes and nails", w: 0.8, h: 0.8, z: 2, color: "#8a6a44" },
      { kind: "sack", label: "sacks of oats", w: 1.0, h: 0.8, z: 2, color: "#b09a70" },
      { kind: "chest", label: "a chest of horse blankets", w: 1.0, h: 0.6, z: 2, color: "#5e3e22", at: "wall" },
      { kind: "bales", label: "a few hay sheaves", w: 1.2, h: 0.8, z: 3, color: "#c8a85a" },
      { kind: "bucket", label: "a water bucket", w: 0.6, h: 0.6, z: 2, color: "#7a6a50" },
      { kind: "barrel", label: "a water barrel", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" }
    ]
  },
  /* 0.8.0 (Fable review 1): a manor's coach house holds the family's coach, not a farm cart */
  coachhouse: {
    anchor: [
      { id: "coach-cart", kind: "carriage", label: "the family's coach, polished, its pole down", at: "free", pointAt: "frontdoor", w: 1.8, h: 3.4, z: 4, color: "#7a5636", want: { near: ["frontdoor", 3], inDoor: true } }
    ],
    groups: [
      /* Fable review 3: the groom and the feed before the extra stalls take the walls */
      /* Fable review 2: the groom who keeps the horses sleeps by them */
      { id: "coach-groom-cot", kind: "bed", label: "a groom's cot with a horse blanket", at: "corner", w: 1, h: 2, z: 1.8, color: "#bfb08a", head: "wall", want: { door: "away" }, optional: true },
      /* Fable review 7 (coach houses with no feed, hay or harness): those before the extra stalls take the walls, as a stable's */
      { id: "coach-tack", kind: "rack", label: "a rack of saddles, bridles and harness", at: "wall", w: 1.6, h: 0.4, z: 5.5, color: "#5b4129", want: { window: "away" } },
      { id: "coach-bin", kind: "bin", label: "a feed bin of oats", at: "wall", w: 1.4, h: 0.8, z: 3, color: "#7a5a3a", want: { near: ["stall-1", 2] } },
      /* Fable review 8 (a small manor's coach house with no hay: the groom's cot and the coach took the corners): against any wall */
      { id: "coach-hay", kind: "hay", label: "a heap of hay for the horses", at: "wall", w: 1.2, h: 1.2, z: 5, color: "#c8a85a", optional: true }
      /* 0.21.0: its stalls are laid first, in one row (site.mjs, `stallRow`) */
    ],
    storage: [
    ],
    fill: [
      { kind: "crate", label: "a crate of horseshoes and nails", w: 0.8, h: 0.8, z: 2, color: "#8a6a44" },
      { kind: "sack", label: "sacks of oats", w: 1.0, h: 0.8, z: 2, color: "#b09a70" },
      { kind: "chest", label: "a chest of horse blankets", w: 1.0, h: 0.6, z: 2, color: "#5e3e22", at: "wall" },
      { kind: "bales", label: "a few hay sheaves", w: 1.2, h: 0.8, z: 3, color: "#c8a85a" },
      { kind: "bucket", label: "a water bucket", w: 0.6, h: 0.6, z: 2, color: "#7a6a50" },
      { kind: "barrel", label: "a water barrel", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" }
    ]
  },
  commonroom: {
    anchor: [
      { id: "hearth", kind: "hearth", label: "a big stone fireplace, a log fire burning", at: "wall", w: 2.4, h: 0.8, z: 4, color: C.stone, want: { outside: true, window: "away", door: "away", centred: true }, glow: "#ff8a20",
        chimney: { label: "the inn's stone chimney", w: 1.6, h: 0.9, z: 20, color: "#6b5a50" }, light: { kind: "hearth", bright: 20, dim: 40, color: "#ff8a20", at: "mouth" } }
    ],
    groups: [
      { id: "bar", kind: "bar", label: "the bar, a long wooden counter", at: "wall", w: 3.4, h: 0.9, z: 3.5, color: "#6e4a2c", want: { far: ["hearth", 2], near: ["servedoor", 3] }, surface: "tankards, a jug and a wiped cloth" },
      { id: "bar-casks", kind: "casks", label: "casks of ale on a rack behind the bar", at: "wall", w: 2.4, h: 0.8, z: 3.5, color: "#6b4a2b", want: { near: ["bar", 1.6] } },
      { id: "table-1", kind: "table", label: "a long trestle table with benches", at: "free", w: 2.4, h: 1.2, z: 2.5, color: "#8a5e38", want: { middle: true }, surface: "tankards, a platter of bread and cheese, a candle", candle: true },
      { id: "table-2", kind: "table", label: "a round table with three stools", at: "free", w: 1.4, h: 1.4, z: 2.5, color: "#8a5e38", want: { far: ["table-1", 1.2] }, surface: "a game of dice and three mugs", optional: true },
      { id: "table-3", kind: "table", label: "a table with four chairs", at: "free", w: 1.6, h: 1.2, z: 2.5, color: "#8a5e38", want: { far: ["table-1", 1.2], near: ["hearth", 5] }, surface: "bowls of stew and a candle", candle: true, chairs: 4, optional: true }
    ],
    storage: [
      { id: "settle", kind: "bench", label: "a high-backed settle by the fire", at: "wall", w: 1.8, h: 0.6, z: 3, color: C.wood, want: { near: ["hearth", 2.5] } },
      { id: "door-pegs", kind: "pegs", label: "wall pegs with travellers' cloaks", at: "hung", w: 1.6, h: 0.2, z: 5, color: "#4f5a3a", want: { near: ["frontdoor", 2.5] } }
    ],
    middle: [
      { id: "table-4", kind: "table", label: "a long trestle table with benches", at: "free", w: 2.4, h: 1.2, z: 2.5, color: "#8a5e38", want: { far: ["table-1", 1.2] }, surface: "tankards and a candle", candle: true, minArea: 70 },
      { id: "wall-bench", kind: "bench", label: "a bench along the wall", at: "wall", w: 2, h: 0.6, z: 2, color: C.wood, want: { window: "under" }, minArea: 80 },
      /* tables by the floor's size (Fable review 1): a big common room seats more */
      { id: "table-5", kind: "table", label: "a round table with three stools", at: "free", w: 1.4, h: 1.4, z: 2.5, color: "#8a5e38", want: { far: ["table-2", 1.2] }, surface: "mugs and a candle", candle: true, minArea: 88 },
      { id: "table-6", kind: "table", label: "a table with four chairs", at: "free", w: 1.6, h: 1.2, z: 2.5, color: "#8a5e38", want: { far: ["table-4", 1.2] }, surface: "a supper of bread and stew", chairs: 4, minArea: 98 },
      { id: "table-7", kind: "table", label: "a table with four chairs", at: "free", w: 1.6, h: 1.2, z: 2.5, color: "#8a5e38", want: { far: ["table-6", 1.2] }, surface: "a lute, a mug and a candle", chairs: 4, candle: true, minArea: 118 }
    ],
    fill: [
      { kind: "barrel", label: "a barrel of ale", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" },
      { kind: "stool", label: "a stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid },
      { kind: "crate", label: "a crate of empty bottles", w: 0.8, h: 0.8, z: 2, color: "#8a6a44" },
      { kind: "woodbox", label: "a box of firewood", w: 0.75, h: 0.7, z: 2, color: "#6e5034", at: "wall" },
      { kind: "chest", label: "a chest of spare blankets", w: 1.0, h: 0.6, z: 2, color: "#5e3e22", at: "wall" },
      { kind: "bucket", label: "a mop and bucket", w: 0.6, h: 0.6, z: 2, color: "#7a6a50" }
    ]
  },
  greathall: {
    anchor: [
      { id: "hearth", kind: "hearth", label: "a great carved stone fireplace", at: "wall", w: 3, h: 0.9, z: 5, color: C.stone, want: { outside: true, window: "away", door: "away", centred: true }, means: ["comfortable", "grand"], glow: "#ff8a20",
        chimney: { label: "the hall's great stone chimney", w: 1.8, h: 1, z: 22, color: "#6b5a50" }, light: { kind: "hearth", bright: 20, dim: 40, color: "#ff8a20", at: "mouth" } },
      /* Fable review 8: a humble hall's fire is plain stone, uncarved */
      { id: "hearth", kind: "hearth", label: "a great plain stone fireplace", at: "wall", w: 3, h: 0.9, z: 5, color: C.stone, want: { outside: true, window: "away", door: "away", centred: true }, means: ["humble"], glow: "#ff8a20",
        chimney: { label: "the hall's great stone chimney", w: 1.8, h: 1, z: 22, color: "#6b5a50" }, light: { kind: "hearth", bright: 20, dim: 40, color: "#ff8a20", at: "mouth" } }
    ],
    groups: [
      { id: "rug", kind: "rug", label: "a great woven rug before the fire", at: "front", of: "hearth", w: 3.2, h: 2, z: 0.05, color: C.cloth },
      { id: "high-table", kind: "table", label: "a long oak feasting table with carved chairs", at: "free", w: 5, h: 1.6, z: 2.5, color: "#7a5434", want: { middle: true, far: ["hearth", 2] }, surface: "silver candlesticks, a cloth and a bowl of fruit", chairs: 10, candle: true , means: ["comfortable", "grand"] },
      { id: "high-table", kind: "table", label: "a long oak table with plain chairs", at: "free", w: 5, h: 1.6, z: 2.5, color: "#7a5434", want: { middle: true, far: ["hearth", 2] }, surface: "silver candlesticks, a cloth and a bowl of fruit", chairs: 10, candle: true , means: ["humble"] },
      { id: "armchair", kind: "chair", label: "a high-backed chair by the fire", at: "free", w: 0.8, h: 0.8, z: 3.5, color: "#7a4a3a", want: { near: ["hearth", 1.4] } }
    ],
    storage: [
      { id: "dresser", kind: "shelves", label: "a tall oak dresser with pewter", at: "wall", w: 2, h: 0.6, z: 6.5, color: C.dark, want: { window: "away", far: ["hearth", 2] }, surface: "pewter plates and jugs" },
      { id: "banner", kind: "pegs", label: "a hanging banner of the family's arms", at: "hung", w: 1.8, h: 0.2, z: 7, color: "#6a3a3a", want: { far: ["dresser", 2] } }
    ],
    middle: [
      { id: "suit", kind: "statue", label: "a suit of armour on a stand", at: "corner", w: 0.8, h: 0.8, z: 6, color: "#7d7f84", minArea: 80, means: ["comfortable", "grand"] },   /* Fable review 8: not in a humble hall */
      { id: "chest", kind: "chest", label: "a great iron-bound chest", at: "wall", w: 1.4, h: 0.8, z: 2.5, color: "#5e3e22", minArea: 70 }
    ],
    fill: [
      { kind: "chair", label: "a carved chair", w: 0.7, h: 0.7, z: 3, color: "#7a4a3a", means: ["comfortable", "grand"] },
      { kind: "chair", label: "a plain oak chair", w: 0.7, h: 0.7, z: 3, color: "#7a4a3a", means: ["humble"] },
      { kind: "pegs", label: "a hanging tapestry", w: 1.6, h: 0.2, z: 6, color: "#6a4a5a", at: "hung" }
    ]
  },
  dining: {
    anchor: [
      { id: "dining-table", kind: "table", label: "a long dining table with chairs", at: "free", w: 3, h: 1.4, z: 2.5, color: "#7a5434", want: { middle: true }, surface: "a white cloth, plates, glasses and candlesticks", chairs: 6, candle: true }
    ],
    groups: [
      /* Fable review 7 (no fire in a manor's dining room or study, nor an inn's private dining room): a fireplace on an outside wall where one is free */
      { id: "hearth", kind: "hearth", label: "a carved stone fireplace", at: "wall", w: 1.6, h: 0.7, z: 4, color: C.stone, want: { outside: true, window: "away", door: "away", centred: true }, glow: "#ff8a20", optional: true, means: ["comfortable", "grand"],
        chimney: { label: "the dining room's chimney", w: 1.2, h: 0.8, z: 16, color: "#6b5a50" }, light: { kind: "hearth", bright: 10, dim: 20, color: "#ff8a20", at: "mouth" } },
      { id: "hearth", kind: "hearth", label: "a plain stone fireplace", at: "wall", w: 1.6, h: 0.7, z: 4, color: C.stone, want: { outside: true, window: "away", door: "away", centred: true }, glow: "#ff8a20", optional: true, means: ["humble"],
        chimney: { label: "the dining room's chimney", w: 1.2, h: 0.8, z: 16, color: "#6b5a50" }, light: { kind: "hearth", bright: 10, dim: 20, color: "#ff8a20", at: "mouth" } }
    ],
    storage: [
      { id: "sideboard", kind: "sideboard", label: "a sideboard", at: "wall", w: 2, h: 0.7, z: 3, color: "#74502f", want: { near: ["dining-table", 3] }, surface: "a decanter, a fruit bowl and silver" },
      { id: "cabinet", kind: "shelves", label: "a glass-fronted china cabinet", at: "wall", w: 1.6, h: 0.5, z: 6.5, color: C.dark, want: { window: "away" }, surface: "fine plates and cups", means: ["comfortable", "grand"] },
      { id: "cabinet", kind: "shelves", label: "a plain dresser of pewter plates", at: "wall", w: 1.6, h: 0.5, z: 6.5, color: C.dark, want: { window: "away" }, surface: "pewter plates and mugs", means: ["humble"] }
    ],
    fill: [
      { kind: "chair", label: "a spare chair", w: 0.6, h: 0.6, z: 3, color: C.mid },
      { kind: "pegs", label: "a painting in a gilt frame", w: 1.4, h: 0.2, z: 6, color: "#8a6a3a", at: "hung", means: ["comfortable", "grand"], once: true },
      { kind: "pegs", label: "a plain woven hanging", w: 1.4, h: 0.2, z: 6, color: "#6a5a4a", at: "hung", means: ["humble"] },
      /* Fable review 5: one painting, and other things along the walls */
      { kind: "pegs", label: "a pair of brass candle sconces", w: 1.2, h: 0.2, z: 6, color: "#8a6a3a", at: "hung", once: true },
      { kind: "chest", label: "a low cupboard of table linen", w: 1.2, h: 0.5, z: 2.5, color: C.dark, at: "wall", once: true },
      { kind: "barrel", label: "a small cask of wine on a stand", w: 0.7, h: 0.7, z: 2.5, color: "#5e3a26", once: true }
    ]
  },
  study: {
    anchor: [
      { id: "study-desk", kind: "desk", label: "a writing desk with a chair", at: "wall", w: 1.6, h: 0.8, z: 2.5, color: "#7a5434", chairs: 1, want: { window: "under" }, surface: "an inkwell, quills, letters and a candle", candle: true }
    ],
    groups: [
      { id: "hearth", kind: "hearth", label: "a small stone fireplace", at: "wall", w: 1.6, h: 0.7, z: 4, color: C.stone, want: { outside: true, window: "away", door: "away", centred: true }, glow: "#ff8a20", optional: true,
        chimney: { label: "the study's chimney", w: 1.2, h: 0.8, z: 16, color: "#6b5a50" }, light: { kind: "hearth", bright: 10, dim: 20, color: "#ff8a20", at: "mouth" } }
    ],
    storage: [
      { id: "bookcase", kind: "shelves", label: "a tall bookcase full of books", at: "wall", w: 2.2, h: 0.5, z: 7, color: C.dark, want: { window: "away" }, surface: "books, scrolls and a globe" },
      { id: "study-chest", kind: "chest", label: "a locked document chest", at: "wall", w: 1, h: 0.65, z: 2, color: "#5e3e22" }
    ],
    middle: [
      { id: "study-chair", kind: "chair", label: "a reading chair", at: "free", w: 0.7, h: 0.7, z: 3, color: "#7a4a3a", minArea: 20 }
    ],
    fill: [
      { kind: "shelves", label: "a low shelf of ledgers", w: 1.4, h: 0.5, z: 3, color: C.dark, at: "wall" },
      { kind: "chest", label: "a small strongbox", w: 0.7, h: 0.5, z: 1.5, color: "#5e3e22" },
      { kind: "urn", label: "a globe on a stand", w: 0.6, h: 0.6, z: 3.5, color: "#8a6a3a" },
      { kind: "stool", label: "a footstool", w: 0.5, h: 0.5, z: 1.2, color: "#7a4a3a" }
    ]
  },
  nave: {
    /* rows of pews facing the sanctuary: two blocks either side of the middle aisle from the door to the altar, set by the shell (brief.mjs
       `templePews`, Fable review 1), which stand for these steps */
    anchor: [
      { id: "pews-1", kind: "pew", label: "rows of wooden pews facing the sanctuary", at: "free", w: 2.4, h: 2.4, z: 2.5, color: C.wood, want: { middle: true } }
    ],
    groups: [
      { id: "pews-2", kind: "pew", label: "rows of wooden pews facing the sanctuary", at: "free", w: 2.4, h: 2.4, z: 2.5, color: C.wood, want: { near: ["pews-1", 1.5], far: ["pews-1", 1] } }
    ],
    storage: [
      { id: "font", kind: "font", label: "a stone basin of holy water", at: "wall", w: 0.8, h: 0.8, z: 3, color: "#8a857c", want: { near: ["frontdoor", 3] } },
      { id: "nave-statue", kind: "statue", label: "a stone statue of the faith's saint", at: "corner", w: 0.9, h: 0.9, z: 7, color: "#8a857c", optional: true }
    ],
    fill: [
      { kind: "brazier", label: "a standing iron candle stand", w: 0.6, h: 0.6, z: 5, color: "#2e3033" },
      { kind: "urn", label: "a stone urn", w: 0.6, h: 0.6, z: 3, color: "#7a6e60" },
      { kind: "statue", label: "a small statue on a plinth", w: 0.7, h: 0.6, z: 5, color: "#8a857c", at: "wall", once: true },
      { kind: "bench", label: "a stone bench along the wall", w: 1.6, h: 0.5, z: 1.5, color: "#8a847a", at: "wall" },
      { kind: "chest", label: "an iron-bound alms box", w: 0.5, h: 0.4, z: 2, color: "#5e3e22", at: "corner" },
      /* hung on the side walls, so a side aisle stays clear to walk (0.8.0) */
      { kind: "pegs", label: "a painted hanging of the faith's holy symbol", w: 1.4, h: 0.2, z: 7, color: "#6a4a5a", at: "hung" },
      { kind: "pegs", label: "a row of votive lamps on an iron wall bracket", w: 1.2, h: 0.2, z: 5, color: "#2e3033", at: "hung" }
    ]
  },
  sanctuary: {
    anchor: [
      { id: "altar", kind: "altar", label: "the altar, draped and carved", at: "wall", w: 2.4, h: 1, z: 3.2, color: "#8f8a80", want: { door: "away", centred: true }, surface: "candles, the holy symbol and an offering bowl", candle: true }
    ],
    groups: [
      { id: "lectern", kind: "lectern", label: "a lectern with the holy book", at: "free", w: 0.7, h: 0.7, z: 3.5, color: "#6e4a2c", want: { near: ["altar", 2.2] }, surface: "a great holy book" }
    ],
    storage: [
      { id: "sanct-brazier", kind: "brazier", label: "a standing brazier", at: "corner", w: 0.7, h: 0.7, z: 4, color: "#2e3033", optional: true }
    ],
    fill: [
      { kind: "urn", label: "a tall urn of incense", w: 0.6, h: 0.6, z: 3, color: "#7a6e60", once: true },
      { kind: "brazier", label: "a tall iron candlestick", w: 0.6, h: 0.6, z: 5, color: "#2e3033" },
      { kind: "statue", label: "a statue of the faith's saint", w: 0.8, h: 0.6, z: 6, color: "#8a857c", at: "wall", once: true }
    ]
  },
  vestry: {
    anchor: [
      { id: "vestment-press", kind: "wardrobe", label: "a press of vestments", at: "wall", w: 1.5, h: 0.6, z: 6.5, color: C.dark, want: { window: "away" } }
    ],
    groups: [],
    storage: [
      { id: "vestry-chest", kind: "chest", label: "a chest of altar cloths and candles", at: "wall", w: 1, h: 0.65, z: 2, color: "#5e3e22" },
      { id: "vestry-table", kind: "desk", label: "a small table with a chair", at: "wall", w: 1.2, h: 0.7, z: 2.5, color: "#8a5e38", chairs: 1, want: { window: "under" }, surface: "a ledger and a censer" }
    ],
    fill: [
      { kind: "shelves", label: "a shelf of candles and incense", w: 1.2, h: 0.4, z: 5, color: C.dark, at: "wall" },
      { kind: "chest", label: "a small chest of offerings", w: 0.8, h: 0.6, z: 2, color: "#5e3e22", at: "wall" },
      { kind: "urn", label: "a jar of lamp oil", w: 0.5, h: 0.5, z: 2.5, color: "#7a6e60" }
    ]
  },
  sidechapel: {
    anchor: [
      { id: "side-altar", kind: "altar", label: "a small side altar", at: "wall", w: 1.6, h: 0.8, z: 3, color: "#8f8a80", want: { door: "away", centred: true }, surface: "candles and a small offering bowl", candle: true }
    ],
    groups: [
      /* a kneeling bench along a side wall, not a pew across the floor: a pew left no way past it in a four-square-wide chapel */
      { id: "side-kneeler", kind: "bench", label: "a kneeling bench", at: "wall", w: 1.4, h: 0.5, z: 1.5, color: C.wood, want: { near: ["side-altar", 2] }, optional: true }
    ],
    storage: [
      { id: "side-stand", kind: "brazier", label: "a stand of votive candles", at: "corner", w: 0.6, h: 0.6, z: 4, color: "#2e3033", optional: true }
    ],
    fill: [
      { kind: "urn", label: "a stone urn", w: 0.6, h: 0.6, z: 3, color: "#7a6e60" },
      { kind: "statue", label: "a small statue in a niche", w: 0.7, h: 0.5, z: 5, color: "#8a857c", at: "wall" },
      { kind: "chest", label: "an offering box", w: 0.6, h: 0.5, z: 2, color: "#5e3e22", at: "wall" },
      { kind: "bench", label: "a kneeling bench along the wall", w: 1.4, h: 0.5, z: 1.5, color: C.wood, at: "wall" },
      { kind: "brazier", label: "a stand of votive candles", w: 0.6, h: 0.6, z: 4, color: "#2e3033" }
    ]
  },
  priestroom: {
    anchor: [
      { id: "hearth", kind: "hearth", label: "a small stone fireplace", at: "wall", w: 1.6, h: 0.7, z: 4, color: C.stone, want: { outside: true, window: "away", door: "away", centred: true }, glow: "#ff8a20",
        chimney: { label: "the priest's room's chimney", w: 1.2, h: 0.8, z: 16, color: "#6b5a50" }, light: { kind: "hearth", bright: 10, dim: 20, color: "#ff8a20", at: "mouth" } },
      { id: "bed", kind: "bed", label: "a plain narrow bed", at: "wall", w: 1.1, h: 2, z: 2, color: "#bfb08a", head: "wall", group: "sleep", want: { window: "away", door: "away" } }
    ],
    groups: [
      { id: "chest", kind: "chest", label: "a plain chest at the foot of the bed", at: "foot", of: "bed", w: 1.0, h: 0.65, z: 2, color: "#5e3e22", group: "sleep", optional: true }
    ],
    storage: [
      { id: "priest-desk", kind: "desk", label: "a writing table with a chair", at: "wall", w: 1.2, h: 0.7, z: 2.5, color: "#8a5e38", chairs: 1, want: { window: "under", far: ["bed", 1] }, surface: "a holy book, a candle and letters", candle: true },
      { id: "priest-shelf", kind: "shelves", label: "a shelf of books", at: "wall", w: 1.4, h: 0.4, z: 6, color: C.dark, want: { far: ["bed", 0.5] } }
    ],
    fill: [
      { kind: "stool", label: "a kneeling stool", w: 0.5, h: 0.5, z: 1.2, color: C.mid }
    ]
  },
  /* ---------- 0.22.0: a chapel's rooms, plainer than a temple's ---------- */
  chapelnave: {
    anchor: [{ id: "pews-1", kind: "pew", label: "rows of wooden pews facing the sanctuary", at: "free", w: 2.4, h: 2.4, z: 2.5, color: C.wood, want: { middle: true } }],
    groups: [{ id: "pews-2", kind: "pew", label: "rows of wooden pews facing the sanctuary", at: "free", w: 2.4, h: 2.4, z: 2.5, color: C.wood, want: { near: ["pews-1", 1.5], far: ["pews-1", 1] } }],
    storage: [
      { id: "nave-statue", kind: "statue", label: "a tall carved figure on a plinth", at: "corner", w: 0.8, h: 0.8, z: 7, color: "#8a857c", want: { door: "away" } },
      { id: "font", kind: "font", label: "a stone basin of holy water", at: "wall", w: 0.7, h: 0.7, z: 3, color: "#8a857c", want: { near: ["frontdoor", 3] }, optional: true },
      { id: "nave-lamp", kind: "lantern", label: "a lantern hung on an iron bracket on the wall", at: "hung", clearOf: [["statue", "font", "pew"], 0.3], w: 0.4, h: 0.2, z: 6.5, color: "#2e2e30", optional: true, light: { kind: "lantern", bright: 15, dim: 30, color: "#ffc070", at: "mouth" } },
      /* whom it serves shows in it (Fable review 116); an estate's family has its own seats, brief.mjs `templePews` */
      { id: "nave-arms", serves: "garrison", kind: "rack", label: "a rack of spears left at the door for the length of the prayers", at: "wall", w: 1.6, h: 0.5, z: 6, color: "#5b4129", want: { window: "away", near: ["frontdoor", 3] }, optional: true },
      { id: "nave-alms", kind: "chest", label: "an iron-bound alms box", at: "wall", w: 0.5, h: 0.4, z: 2, color: "#5e3e22", want: { near: ["frontdoor", 3] }, optional: true },
      { id: "nave-banner", serves: "garrison", kind: "pegs", label: "the garrison's banner on its rod", at: "hung", clearOf: [["font", "statue", "pew"], 0.3], w: 1.4, h: 0.2, z: 7, color: "#7a2224", optional: true },
      { id: "nave-arms-of", serves: "estate", kind: "pegs", label: "a banner with the family's arms on its rod", at: "hung", clearOf: [["font", "statue", "pew"], 0.3], w: 1.4, h: 0.2, z: 7, color: "#24406a", optional: true }
    ],
    fill: [
            { kind: "pegs", label: "a painted hanging of the faith's holy symbol", w: 1.4, h: 0.2, z: 7, color: "#6a4a5a", at: "hung" },
      { kind: "pegs", label: "a row of votive lamps on an iron wall bracket", w: 1.2, h: 0.2, z: 5, color: "#2e3033", at: "hung" }
    ]
  },
  chapelsanctuary: {
    anchor: [{ id: "altar", kind: "altar", label: "the chapel's stone altar", at: "wall", w: 1.8, h: 0.9, z: 3.2, color: "#8f8a80", want: { door: "away", centred: true }, surface: "candles and an offering bowl", candle: true }],
    groups: [
      /* a pair, one either side of the altar (crypt.mjs `flankAltar`; Fable review 130: one stood alone in a corner) */
      { id: "altar-stick-1", kind: "brazier", label: "a tall iron candlestick", at: "free", w: 0.6, h: 0.6, z: 5, color: "#2e3033", want: { near: ["altar", 0.6] } },
      { id: "altar-stick-2", kind: "brazier", label: "a tall iron candlestick", at: "free", w: 0.6, h: 0.6, z: 5, color: "#2e3033", want: { mirror: ["altar-stick-1", "altar"] } },
      { id: "lectern", kind: "lectern", label: "a lectern with the holy book", at: "free", w: 0.7, h: 0.7, z: 3.5, color: "#6e4a2c", want: { near: ["altar", 2.2] }, surface: "a great holy book" }
    ],
    storage: [],
    fill: [
      { kind: "urn", label: "a tall urn of incense", w: 0.6, h: 0.6, z: 3, color: "#7a6e60", once: true },
      { kind: "chest", label: "a low chest of altar cloths", w: 0.6, h: 0.5, z: 2, color: "#5e3e22", once: true },
      { kind: "stool", label: "a kneeling stool", w: 0.5, h: 0.5, z: 1.2, color: C.mid },
      { kind: "bench", label: "a kneeling bench along the wall", w: 1.2, h: 0.45, z: 1.5, color: C.wood, at: "wall", once: true }
    ]
  },
  recordroom: {
    anchor: [{ id: "record-chest", kind: "chest", label: "an iron-bound chest of births, marriages and burials written down", at: "wall", w: 1.2, h: 0.65, z: 2.2, color: "#5e3e22", want: { window: "away" } }],
    groups: [],
    storage: [
      { id: "record-desk", kind: "desk", label: "a small writing desk with a stool", at: "wall", w: 1.2, h: 0.7, z: 2.5, color: "#8a5e38", chairs: 1, want: { window: "under" }, surface: "an open record book, an inkwell and a quill" },
      { id: "vestry-robes", kind: "pegs", label: "the keeper's robe on its pegs", at: "hung", w: 1, h: 0.2, z: 5, color: "#6a4a5a", optional: true },
      { id: "vestry-lamp", kind: "lantern", label: "a lantern hung on an iron bracket on the wall", at: "hung", w: 0.4, h: 0.2, z: 6.5, color: "#2e2e30", optional: true, light: { kind: "lantern", bright: 15, dim: 30, color: "#ffc070", at: "mouth" } }
    ],
    fill: [
      { kind: "shelves", label: "a shelf of candles and incense", w: 1.2, h: 0.4, z: 5, color: C.dark, at: "wall", once: true },
      { kind: "urn", label: "a jar of lamp oil", w: 0.5, h: 0.5, z: 2.5, color: "#7a6e60", once: true }
    ]
  },
  keeperroom: {
    anchor: [
      { id: "hearth", kind: "hearth", label: "a small stone fireplace", at: "wall", w: 1.6, h: 0.7, z: 4, color: C.stone, want: { outside: true, window: "away", door: "away", centred: true }, glow: "#ff8a20",
        chimney: { label: "the keeper's room's chimney", w: 1.2, h: 0.8, z: 16, color: "#6b5a50" }, light: { kind: "hearth", bright: 10, dim: 20, color: "#ff8a20", at: "mouth" } },
      { id: "bed", kind: "bed", label: "a plain narrow bed", at: "wall", w: 1.1, h: 2, z: 2, color: "#bfb08a", head: "wall", group: "sleep", want: { window: "away", door: "away" } }
    ],
    groups: [
      /* (before the second chest: left for last it found no wall in most rooms, Fable review 130) */
      { id: "keeper-table", kind: "table", label: "a small table with a stool", at: "wall", w: 1.2, h: 0.7, z: 2.5, color: "#8a5e38", chairs: 1, want: { window: "under" }, surface: "a jug, a bowl and a candle", candle: true, optional: true },
      { id: "keeper-table", unless: "keeper-table", kind: "table", label: "a small table with a stool", at: "wall", w: 0.9, h: 0.6, z: 2.5, color: "#8a5e38", chairs: 1, surface: "a jug, a bowl and a candle", candle: true, optional: true },
      { id: "keeper-board", unless: "keeper-table", kind: "table", label: "a narrow table against the wall", at: "wall", w: 0.7, h: 0.4, z: 2.5, color: "#8a5e38", surface: "a jug, a bowl and a candle", candle: true, optional: true },
      { id: "keeper-seat", unless: "keeper-table", kind: "stool", label: "a wooden stool by the table", at: "free", w: 0.5, h: 0.5, z: 2, color: C.mid, want: { near: ["keeper-board", 0.3] }, optional: true },
      { id: "chest", kind: "chest", label: "a plain chest at the foot of the bed", at: "foot", of: "bed", w: 1.0, h: 0.65, z: 2, color: "#5e3e22", group: "sleep", optional: true },
      { id: "keeper-chest", unless: "chest", kind: "chest", label: "a plain chest", at: "wall", w: 1.0, h: 0.6, z: 2, color: "#5e3e22" }],
    storage: [],
    fill: [
      { kind: "shelves", label: "a shelf of crocks and a loaf", w: 1.2, h: 0.4, z: 5, color: C.dark, at: "wall", once: true },
      { kind: "stool", label: "a kneeling stool", w: 0.5, h: 0.5, z: 1.2, color: C.mid }
    ]
  },
  guardroom: {
    anchor: [
      { id: "hearth", kind: "hearth", label: "a stone fireplace with a kettle and a pot of stew on its hook", at: "wall", w: 2, h: 0.75, z: 4, color: C.stone, want: { outside: true, window: "away", door: "away", centred: true }, glow: "#ff8a20",
        chimney: { label: "the tower's stone chimney", w: 1.4, h: 0.9, z: 34, color: "#6b5a50" }, light: { kind: "hearth", bright: 20, dim: 40, color: "#ff8a20", at: "mouth" } }
    ],
    groups: [
      { id: "guard-table", kind: "table", label: "a plain table with benches", at: "free", w: 1.9, h: 1.2, z: 2.5, color: "#8a5e38", want: { middle: true, far: ["hearth", 1.5] }, surface: "dice, a lantern, mugs and a half-eaten loaf", candle: true },
      /* Fable review 7 (a big guardroom with one table and a stool): a second table where the floor is big enough for a whole watch */
      { id: "guard-table-2", kind: "table", label: "a second table with benches", at: "free", w: 1.9, h: 1.2, z: 2.5, color: "#8a5e38", want: { far: ["guard-table", 1.2], door: "away" }, surface: "a cleaning rag, a whetstone and a jug", minArea: 70, optional: true }
    ],
    storage: [
      { id: "weapon-rack", kind: "rack", label: "a rack of spears and crossbows", at: "wall", w: 1.8, h: 0.5, z: 6, color: "#5b4129", want: { window: "away" } },
      { id: "guard-chest", kind: "chest", label: "a chest of bolts and spare gear", at: "wall", w: 1, h: 0.65, z: 2, color: "#5e3e22" }
    ],
    fill: [
      { kind: "barrel", label: "a water barrel", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", once: true },
      { kind: "stool", label: "a stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid, once: true },
      /* Fable review 4: a guardroom's walls hold the watch's kit, not three water barrels */
      { kind: "bench", label: "a plain bench along the wall", w: 1.6, h: 0.5, z: 1.8, color: "#8a5e38", at: "wall" },
      { kind: "rack", label: "a rack of round wooden shields", w: 1.4, h: 0.4, z: 5, color: "#5b4129", at: "wall" },
      { kind: "crate", label: "a crate of torches and lantern oil", w: 0.8, h: 0.8, z: 2, color: "#8a6a44" }
    ]
  },
  bunkroom: {
    anchor: [
      /* 0.8.1 (Rhea, 2026-12-16, 6:27 PM, on the 0.8.0 tower: "The beds in the guard tower are very oddly placed ... Placement is just as
         important as number"): a barracks lays its bunks in rows, heads to a long wall, side by side at an even spacing, all one way round;
         the first starts in a corner of a long wall */
      { id: "bunk-1", kind: "bunk", label: "a two-tier wooden bunk", at: "wall", w: 1.1, h: 2, z: 5, color: "#7b5634", head: "wall", inset: 0.05, clearOf: [[["stair", "stairs", "stairwell"], 0.9, "flush"], [["brazier"], 1], [["table"], 0.9]], want: { window: "away", long: true, corner: true }, footlocker: FOOTLOCKER, bothWays: true }
    ],
    groups: [
      /* each next bunk in the row beside the last (`row`: on the same wall, BUNK_GAP apart), turned as the first (`axis`: its wall or the
         one facing it); when a wall is full the row goes on from a corner of the facing wall. A barracks sleeps a watch (Rhea, 2026-12-16,
         12:07 AM: "a bunk room for a barracks would have quite a bit more"): as many as fit with the fighting floor kept, at most eight
         (Fable review 2 of the rows: eleven bunks left no open floor). Each bunk's footlocker is laid with it, at its foot (Fable review 2:
         lockers laid last lost their spots to the table and brazier) */
      ...[2, 3, 4, 5, 6, 7, 8].map(n => BUNK(n, n > 2)),
      /* after the rows (Fable review 3: laid before the later bunks they left holes in the rows); a room that then finds no table or brazier
         gives up its last bunk and tries again (Fable review 2: no table in 8 of 18 rooms); where the aisle is too narrow for it, a smaller
         one against a wall, in a bunk's slot */
      { id: "bunk-table", need: true, kind: "table", label: "a plain table with benches", at: "free", optional: true, w: 1.8, h: 1.1, z: 2.5, color: "#8a5e38", want: { middle: true, byRow: true }, clearOf: [[["bunk", "stair", "stairs", "stairwell", "brazier"], 0.9], [["chimney"], 1.5]], surface: "a lantern, dice and a jug", candle: true },
      { id: "bunk-table-end", need: true, kind: "table", label: "a small table with two stools", at: "wall", optional: true, unless: "bunk-table", w: 1.2, h: 0.9, z: 2.5, color: "#8a5e38", want: { window: "away" }, clearOf: [[["bunk", "stair", "stairs", "stairwell", "brazier"], 0.9]], surface: "a lantern, dice and a jug", candle: true },
      /* (and where neither table finds room, a narrow trestle against a wall, half a square clear of the bunks) */
      { id: "bunk-table-trestle", need: true, kind: "table", label: "a narrow trestle table with a bench", at: "wall", optional: true, unless: ["bunk-table", "bunk-table-end"], w: 0.9, h: 0.5, z: 2.5, color: "#8a5e38", want: { window: "away" }, clearOf: [[["bunk", "stair", "stairs", "stairwell", "brazier"], 0.5]], surface: "a lantern, dice and a jug", candle: true },
      /* Fable review 4 (a bunk room with no brazier); 0.8.1 (Fable reviews 1 and 2 of the rows): after the rows and the table; a square clear of the bunks, the table and the stairs, so it never sits wedged in a gap */
      { id: "bunk-brazier", need: true, kind: "brazier", label: "an iron brazier of coals for warmth", at: "free", optional: true, w: 0.8, h: 0.8, z: 3, color: "#2e3033", want: { middle: true, door: "away" }, clearOf: [[["bunk", "table", "stair", "stairs", "stairwell"], 1], [["chest"], 0.6]], glow: "#ff8a20", light: { kind: "hearth", bright: 5, dim: 15, color: "#ff8a20", at: "mouth" } },
      /* (after the tables: where no open floor is a square clear of every bunk, the brazier stands against the stone of a wall, still a square clear) */
      { id: "bunk-brazier-wall", need: true, kind: "brazier", label: "an iron brazier of coals for warmth, on the flagstones by the wall", at: "wall", optional: true, unless: "bunk-brazier", w: 0.8, h: 0.8, z: 3, color: "#2e3033", want: { window: "away" }, clearOf: [[["bunk", "table", "stair", "stairs", "stairwell"], 1], [["chest"], 0.6]], glow: "#ff8a20", light: { kind: "hearth", bright: 5, dim: 15, color: "#ff8a20", at: "mouth" } },
      /* (no middle row standing free: Fable review 2 of the rows found it read as loose bunks, split by the table and brazier; the middle line
         keeps the table, the brazier and the open floor) */
    ],
    storage: [
      /* (never hung over a bunk's head: Fable review 7 saw mail shirts drawn on a bunk in four rooms) */
      { id: "armour-pegs", kind: "pegs", label: "pegs hung with mail shirts and cloaks", at: "hung", w: 1.6, h: 0.2, z: 5, color: "#4f5a3a", clearOf: [["bunk"], 0.3] }
    ],
    fill: [
      { kind: "stool", label: "a stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid },
      { kind: "bucket", label: "a wash bucket", w: 0.6, h: 0.6, z: 2, color: "#7a6a50" }
    ]
  },
  rooftop: {
    anchor: [
      { id: "signal-brazier", kind: "brazier", label: "a big iron signal brazier stacked with wood", at: "free", w: 1, h: 1, z: 4, color: "#2e3033", want: { middle: true } }
    ],
    groups: [],
    storage: [
      { id: "roof-crate", kind: "crate", label: "a crate of crossbow bolts", at: "corner", w: 0.8, h: 0.8, z: 2, color: "#8a6a44" },
      { id: "roof-barrel", kind: "barrel", label: "a barrel of water against fire", at: "corner", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" },
      { id: "roof-flag", kind: "pillar", label: "a flagpole flying the watch's banner", at: "corner", w: 0.35, h: 0.35, z: 14, color: "#5b4129", optional: true }
    ],
    /* the roof is kept clear for the watch to fight from (Fable review 1: nine water barrels): nothing more */
    fill: []
  },
  millroom: {
    /* the meal floor: the great spur gear turned by the wheel's shaft (or the sails' upright shaft), meal spouts into sacks */
    anchor: [
      { id: "gear", kind: "gear", label: "the great wooden spur gear on its upright shaft", at: "free", w: 2, h: 2, z: 8, color: "#6e4a2c", want: { middle: true } }
    ],
    groups: [
      { id: "meal-bin", kind: "bin", label: "the meal bin under the spouts", at: "wall", walls: ["n", "s"], w: 2, h: 1, z: 3, color: "#7a5a3a", want: { near: ["gear", 4] }, optional: true },
      { id: "meal-sacks", kind: "sack", label: "filled sacks of flour", at: "wall", walls: ["n", "s"], w: 1.6, h: 0.8, z: 2, color: "#d8cfb8", want: { near: ["meal-bin", 1.5] }, optional: true },
      { id: "meal-sacks", kind: "sack", label: "filled sacks of flour", at: "wall", w: 1.6, h: 0.8, z: 2, color: "#d8cfb8", want: { near: ["meal-bin", 1.5] }, unless: "meal-sacks" }
    ],
    storage: [
      { id: "sack-hoist", kind: "rack", label: "a rack of sack hooks, a broom and a grain shovel", at: "wall", w: 1.4, h: 0.4, z: 6, color: "#5b4129", want: { window: "away" }, optional: true }
    ],
    fill: [
      { kind: "sack", label: "sacks of grain", w: 1.0, h: 0.8, z: 2, color: "#b09a70" },
      { kind: "barrel", label: "a barrel", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" }
    ]
  },
  stonefloor: {
    anchor: [
      { id: "stones-1", kind: "millstones", label: "a pair of millstones in their wooden casing", at: "free", w: 2, h: 2, z: 3, color: "#8a847a", want: { middle: true } }
    ],
    groups: [
      { id: "hopper-1", kind: "hopper", label: "a grain hopper and its feed shoe", at: "free", w: 1, h: 1, z: 4, color: "#7a5a3a", want: { near: ["stones-1", 1.2] }, optional: true }
    ],
    storage: [
      { id: "spare-stone", kind: "millstones", label: "a spare millstone leaning on the wall", at: "wall", w: 1.8, h: 0.5, z: 5, color: "#8a847a", blind: true, optional: true },
      { id: "stone-tools", kind: "rack", label: "a rack of mill bills and picks for dressing the stones", at: "wall", w: 1.4, h: 0.4, z: 5, color: "#5b4129", optional: true }
    ],
    fill: [
      { kind: "sack", label: "sacks of grain", w: 1.0, h: 0.8, z: 2, color: "#b09a70" },
      { kind: "sack", label: "a stack of empty flour sacks", w: 0.9, h: 0.7, z: 1.2, color: "#c8b48a" },
      { kind: "barrel", label: "a tun of grain waiting to be tipped into the hopper", w: 0.9, h: 0.9, z: 3, color: "#6b4a2b" },   /* Fable review 3: the meal tub belongs below, at the spout */
      { kind: "crate", label: "a sack barrow", w: 0.7, h: 1.1, z: 2, color: "#6b4a2b", at: "wall" },
      { kind: "bucket", label: "a scoop and a bushel measure", w: 0.6, h: 0.6, z: 1.5, color: "#7a6a50" },
      { kind: "sack", label: "a row of full grain sacks waiting their turn", w: 1.4, h: 0.8, z: 2, color: "#b09a70", at: "wall" },
      { kind: "pegs", label: "pegs with the miller's dusty smock and a coil of rope", w: 1.2, h: 0.2, z: 5, color: "#4f5a3a", at: "hung" },
      { kind: "crate", label: "a box of spare cogs and wooden pegs for the gearing", w: 0.8, h: 0.7, z: 2, color: "#8a6a44" }
    ]
  },
  binfloor: {
    anchor: [
      { id: "grain-bin-1", kind: "bin", label: "a big grain bin feeding the hopper below", at: "wall", w: 2.4, h: 1.2, z: 4, color: "#7a5a3a" }
    ],
    groups: [
      { id: "grain-bin-2", kind: "bin", label: "a second grain bin", at: "wall", w: 2.4, h: 1.2, z: 4, color: "#7a5a3a", want: { far: ["grain-bin-1", 1] }, optional: true }
    ],
    storage: [
      { id: "bin-sacks", kind: "sack", label: "sacks of grain waiting to be tipped", at: "corner", w: 1.0, h: 0.8, z: 2, color: "#b09a70" }
    ],
    fill: [
      { kind: "sack", label: "sacks of grain", w: 1.0, h: 0.8, z: 2, color: "#b09a70" },
      { kind: "sack", label: "a row of full grain sacks along the wall", w: 1.8, h: 0.8, z: 2, color: "#b09a70", at: "wall", once: true },
      { kind: "sack", label: "a stack of empty sacks", w: 1.2, h: 0.7, z: 1.2, color: "#c8b48a", at: "wall", once: true },
      { kind: "crate", label: "a sack barrow", w: 0.7, h: 1.1, z: 2, color: "#6b4a2b", at: "wall", once: true },
      { kind: "bucket", label: "a wooden shovel and a bushel measure", w: 0.7, h: 0.6, z: 1.5, color: "#7a6a50", at: "wall", once: true },
      { kind: "pegs", label: "a coil of hoist rope and a spare hook on pegs", w: 1.2, h: 0.2, z: 5, color: "#8a7450", at: "hung", once: true }
    ]
  },
  /* ---------- 0.8.0 (Fable review 1): rooms of one purpose furnished for what they are (`kit` on the room, brief.mjs and floors.mjs) ---------- */
  armoury: {
    anchor: [
      { id: "arm-rack", kind: "rack", label: "a tall rack of spears and halberds", at: "wall", w: 2.4, h: 0.5, z: 7, color: "#5b4129", want: { window: "away", door: "away" } }
    ],
    groups: [
      { id: "arm-stand", kind: "statue", label: "a stand with a mail shirt and a helm", at: "corner", w: 0.8, h: 0.8, z: 6, color: "#7d7f84" }
    ],
    storage: [
      { id: "arm-bows", kind: "rack", label: "a rack of crossbows", at: "wall", w: 1.8, h: 0.5, z: 5, color: "#5b4129", want: { far: ["arm-rack", 0.5] } },
      { id: "arm-chest", kind: "chest", label: "a chest of bolts and bowstrings", at: "wall", w: 1, h: 0.65, z: 2, color: "#5e3e22" }
    ],
    fill: [
      { kind: "pegs", label: "a row of painted shields on pegs", w: 1.6, h: 0.2, z: 5, color: "#6a3a3a", at: "hung" },
      { kind: "barrel", label: "a barrel of arrows", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" },
      { kind: "statue", label: "a stand with a padded jack and a helm", w: 0.8, h: 0.8, z: 6, color: "#7d7f84" },
      { kind: "grindstone", label: "a whetstone on a frame", w: 1, h: 0.7, z: 3, color: "#8a847a", at: "wall" }
    ]
  },
  towerstore: {
    anchor: [
      { id: "ts-shelves", kind: "shelves", label: "shelves of salt meat, hard bread and cheese", at: "wall", w: 2.4, h: 0.5, z: 6.5, color: "#6a4a2e", want: { window: "away", door: "away" }, surface: "wrapped cheeses, salt meat and loaves" }
    ],
    groups: [],
    storage: [
      /* Fable review 2: the tower's water, kept inside against a siege */
      { id: "ts-water", kind: "bin", label: "a stone cistern of rainwater fed from the roof, a bucket on its lid", at: "corner", w: 1.2, h: 1.2, z: 3.5, color: "#8a847a" },
      { id: "ts-wood", kind: "woodbox", label: "a stack of firewood", at: "wall", w: 1.6, h: 0.7, z: 3, color: "#6e5034" },
      { id: "ts-sacks", kind: "sack", label: "sacks of oats and dried peas", at: "wall", w: 1.6, h: 0.8, z: 2, color: "#b49a6a" }
    ],
    fill: [
      { kind: "crate", label: "a crate of lamp oil and candles", w: 0.8, h: 0.8, z: 2, color: "#8a6a44" },
      { kind: "barrel", label: "a barrel of water", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" },
      { kind: "chest", label: "a chest of spare boots and blankets", w: 1.0, h: 0.6, z: 2, color: "#5e3e22", at: "wall" },
      { kind: "bucket", label: "a bucket of sand against fire", w: 0.6, h: 0.6, z: 2, color: "#7a6a50" }
    ]
  },
  /* 0.9.0 (Fable review 20, C1-7): a fort's storehouse in the ward holds the garrison's bulk stores and the stable's fodder; the water is the
     keep's cistern and the well, not a second cistern in a lean-to */
  fortstore: {
    anchor: [
      { id: "fs-casks", kind: "casks", label: "a rack of ale casks lying on their sides", at: "wall", w: 3, h: 1.1, z: 3.5, color: "#6b4a2b", want: { door: "away" } }
    ],
    groups: [],
    storage: [
      { id: "fs-sacks", kind: "sack", label: "a stack of sacks of flour and oats", at: "wall", w: 1.8, h: 0.9, z: 2.5, color: "#b49a6a" },
      { id: "fs-pitch", kind: "barrel", label: "barrels of pitch and lamp oil", at: "corner", w: 1.2, h: 1.2, z: 3.5, color: "#3e3428" },
      { id: "fs-timber", kind: "woodbox", label: "spare timber, planks and a ladder against the wall", at: "wall", w: 2.4, h: 0.6, z: 2.5, color: "#7a5a38" }
    ],
    fill: [
      { kind: "crate", label: "a crate of spare arrows and crossbow bolts", w: 0.9, h: 0.8, z: 2.5, color: "#8a6a44" },
      { kind: "chest", label: "a chest of tools: mallets, saws and spare horseshoes", w: 1.0, h: 0.6, z: 2, color: "#5e3e22", at: "wall" },
      { kind: "barrel", label: "a barrel of salted pork", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" }
    ]
  },
  /* castles part 2 (slice A; design doc "Castles, part 2"): the keep's watch room at the wall walk's level, and under the keep the guard
     passage, the cells and the strongroom. The cells' level is lit only by the guard's lantern */
  /* Fable review 24 (A1-2): a room men stand watch in: the table with its benches in the middle, the brazier by it, the arms, the bolts and
     the cloaks against the walls, the way from the spiral to the walk door clear */
  watchroom: {
    anchor: [
      { id: "watch-table", kind: "table", label: "a table with the watch's log, a horn and a jug, a bench either side", at: "free", w: 1.9, h: 1, z: 2.5, color: "#8a5e38", benches: true, want: { middle: true, door: "away" }, surface: "the watch's log, a signal horn and a jug", candle: true }
    ],
    groups: [
      { id: "watch-brazier", kind: "brazier", label: "an iron brazier of coals for the watch's hands", at: "free", w: 0.8, h: 0.8, z: 3, color: "#2e3033", want: { near: ["watch-table", 2.4] }, clearOf: [[["table", "bench", "rack"], 0.6]], glow: "#ff8a20", light: { kind: "hearth", bright: 5, dim: 15, color: "#ff8a20", at: "mouth" } }
    ],
    storage: [
      { id: "watch-rack", kind: "rack", label: "a rack of crossbows", at: "wall", w: 1.6, h: 0.5, z: 5, color: "#5b4129", want: { window: "away" } },
      { id: "watch-rack-2", kind: "rack", label: "a rack of spears and halberds", at: "wall", w: 1.6, h: 0.5, z: 6, color: "#5b4129", want: { window: "away", near: ["watch-rack", 2.5] } },
      { id: "watch-bolts", kind: "barrel", label: "a barrel of crossbow bolts", at: "corner", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", want: { near: ["watch-rack", 2.5] } },
      { id: "watch-chest", kind: "chest", label: "a chest of bolts", at: "wall", w: 1, h: 0.65, z: 2, color: "#5e3e22", optional: true },
      { id: "watch-pegs", kind: "pegs", label: "pegs hung with the watch's cloaks", at: "hung", w: 1.6, h: 0.2, z: 5, color: "#4f5a3a" }
    ],
    fill: [
      { kind: "bench", label: "a plain bench along the wall", w: 1.6, h: 0.5, z: 1.8, color: "#8a5e38", at: "wall" },
      { kind: "rack", label: "a rack of round wooden shields", w: 1.4, h: 0.4, z: 5, color: "#5b4129", at: "wall", once: true },
      { kind: "crate", label: "a crate of torches and lantern oil", w: 0.8, h: 0.8, z: 2, color: "#8a6a44", once: true }
    ]
  },
  /* Fable review 24 (A1-2): behind the captain's room at the walk's level, the watch's spare arms and what is thrown down from the wall */
  watchstore: {
    anchor: [
      { id: "ws-rack", kind: "rack", label: "a rack of spare crossbows and spears", at: "wall", w: 1.8, h: 0.5, z: 6, color: "#5b4129", want: { door: "away" } }
    ],
    groups: [],
    storage: [
      { id: "ws-bolts", kind: "crate", label: "crates of crossbow bolts", at: "corner", w: 1, h: 0.9, z: 2.5, color: "#8a6a44" },
      { id: "ws-stones", kind: "rubble", label: "a stack of round stones for throwing down from the wall", at: "wall", w: 1.4, h: 0.9, z: 1.5, color: "#8a847a", want: { far: ["ws-rack", 0.5] } }
    ],
    fill: [
      { kind: "barrel", label: "a barrel of pitch", w: 0.8, h: 0.8, z: 3, color: "#3e3428", once: true },
      { kind: "rack", label: "a rack of round wooden shields", w: 1.4, h: 0.4, z: 5, color: "#5b4129", at: "wall", once: true },
      { kind: "sack", label: "sacks of sand against fire", w: 1.4, h: 0.7, z: 2, color: "#b49a6a", at: "wall", once: true },
      { kind: "woodbox", label: "bundles of spare spear shafts", w: 1.6, h: 0.6, z: 2, color: "#7a5a38", at: "wall", once: true },
      { kind: "chest", label: "a chest of bowstrings and spare gear", w: 1.0, h: 0.6, z: 2, color: "#5e3e22", at: "wall", once: true }
    ]
  },
  /* Fable review 24 (A1-4): the keep's open roof: the beacon brazier alone in the middle; the stores against the parapet, the stones and a
     second crate of bolts on the side facing the gate */
  keeproof: {
    anchor: [
      { id: "signal-brazier", kind: "brazier", label: "a big iron beacon brazier stacked with wood", at: "free", w: 1, h: 1, z: 4, color: "#2e3033", want: { middle: true } }
    ],
    groups: [],
    storage: [
      { id: "roof-stones", kind: "rubble", label: "a stack of round stones for throwing down, against the parapet", at: "wall", walls: ["s"], w: 1.4, h: 0.9, z: 1.5, color: "#8a847a" },
      { id: "roof-bolts-2", kind: "crate", label: "a second crate of crossbow bolts, against the parapet", at: "wall", walls: ["s"], w: 0.8, h: 0.8, z: 2, color: "#8a6a44", want: { near: ["roof-stones", 2] } },
      { id: "roof-crate", kind: "crate", label: "a crate of crossbow bolts", at: "corner", w: 0.8, h: 0.8, z: 2, color: "#8a6a44" },
      { id: "roof-barrel", kind: "barrel", label: "a barrel of water against fire", at: "corner", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" },
      { id: "roof-flag", kind: "pillar", label: "a flagpole flying the watch's banner", at: "corner", w: 0.35, h: 0.35, z: 14, color: "#5b4129", optional: true }
    ],
    fill: []
  },
  /* ---------- castles part 2 (slice B; design doc "Castles, part 2"): the hall, the keep's bigger storeys, the ward's outbuildings ---------- */
  /* the great hall: the fire on its front wall (the back is the curtain), the dais, high table and long tables placed by the shell
     (brief.mjs `hallPieces`), a sideboard by the dais, the lord's banner over it, torches in wall sconces down the room */
  castlehall: {
    anchor: [
      { id: "hall-hearth", kind: "hearth", label: "a great carved stone fireplace with a log fire", at: "wall", walls: ["s"], w: 3, h: 0.9, z: 5, color: C.stone, want: { outside: true, window: "away", door: "away", centred: true }, means: ["comfortable", "grand"], glow: "#ff8a20",
        chimney: { label: "the hall's great stone chimney", w: 1.8, h: 1, z: 22, color: "#6b5a50" }, light: { kind: "hearth", bright: 20, dim: 40, color: "#ff8a20", at: "mouth" } },
      { id: "hall-hearth", kind: "hearth", label: "a great plain stone fireplace with a log fire", at: "wall", walls: ["s"], w: 3, h: 0.9, z: 5, color: C.stone, want: { outside: true, window: "away", door: "away", centred: true }, means: ["humble"], glow: "#ff8a20",
        chimney: { label: "the hall's great stone chimney", w: 1.8, h: 1, z: 22, color: "#6b5a50" }, light: { kind: "hearth", bright: 20, dim: 40, color: "#ff8a20", at: "mouth" } }
    ],
    groups: [
      { id: "dais", kind: "dais", label: "the dais", at: "free", w: 2, h: 5, z: 0.6, color: "#8a847a" },
      { id: "high-table", kind: "table", label: "the high table", at: "free", w: 1.1, h: 3, z: 3, color: "#7a5434", candle: true },
      { id: "long-table-1", kind: "table", label: "a long trestle table down the hall", at: "free", w: 5, h: 1.1, z: 2.5, color: "#8a5e38", candle: true },
      { id: "long-table-2", kind: "table", label: "a long trestle table down the hall", at: "free", w: 5, h: 1.1, z: 2.5, color: "#8a5e38", candle: true }
    ],
    storage: [
      { id: "hall-sideboard", kind: "sideboard", label: "a carved sideboard with the hall's plate", at: "wall", w: 2, h: 0.7, z: 3, color: C.dark, want: { near: ["dais", 2.5], window: "away" }, surface: "jugs, platters and a ewer", means: ["comfortable", "grand"] },
      { id: "hall-sideboard", kind: "sideboard", label: "a plain sideboard with the hall's pewter", at: "wall", w: 2, h: 0.7, z: 3, color: C.dark, want: { near: ["dais", 2.5], window: "away" }, surface: "pewter jugs and platters", means: ["humble"] },
      { id: "hall-banner", kind: "pegs", label: "the lord's banner hung on the wall over the dais", at: "hung", w: 1.8, h: 0.2, z: 8, color: "#6a3a3a", want: { near: ["dais", 0.6] } },
      ...[1, 2, 3, 4].map(i => ({ id: `hall-sconce-${i}`, kind: "lantern", label: "an iron wall sconce with a burning torch", at: "hung", w: 0.4, h: 0.2, z: 6.5, color: "#2e2e30", want: i === 1 ? { door: "away" } : { far: [`hall-sconce-${i - 1}`, 3.5] }, optional: true,
        light: { kind: "lantern", bright: 10, dim: 20, color: "#ffa040", at: "mouth" } }))
    ],
    fill: [
      { kind: "chest", label: "a great iron-bound chest", w: 1.4, h: 0.8, z: 2.5, color: "#5e3e22", at: "wall", once: true },
      { kind: "pegs", label: "a hanging tapestry", w: 1.6, h: 0.2, z: 6, color: "#6a4a5a", at: "hung" },
      { kind: "bench", label: "a plain bench along the wall", w: 1.6, h: 0.5, z: 1.8, color: "#8a5e38", at: "wall" }
    ]
  },
  /* the hall's kitchen: its fire on its end wall, its door to the ward in its front */
  castlekitchen: {
    anchor: [
      { id: "hearth", kind: "hearth", label: "a wide cooking hearth with a spit and a great pot on its hook", at: "wall", walls: ["w", "e"], w: 2.2, h: 0.8, z: 4, color: C.stone, want: { outside: true, window: "away", door: "away", centred: true }, glow: "#ff8a20",
        chimney: { label: "the kitchen's stone chimney", w: 1.5, h: 0.9, z: 18, color: "#6b5a50" }, light: { kind: "hearth", bright: 20, dim: 40, color: "#ff8a20", at: "mouth" } }
    ],
    groups: [
      { id: "woodbox", kind: "woodbox", label: "a box of firewood", at: "wall", w: 0.75, h: 0.7, z: 2, color: "#6e5034", want: { near: ["hearth", 0.4] } },
      { id: "work-table", kind: "table", label: "a scrubbed kitchen work table", at: "free", w: 2, h: 1, z: 2.5, color: "#8a5e38", want: { middle: true, far: ["hearth", 1.2] }, surface: "a chopping board, onions, a knife, a crock and a candle", candle: true }
    ],
    storage: [
      { id: "shelves", kind: "shelves", label: "tall kitchen shelves", at: "wall", w: 2.2, h: 0.5, z: 6, color: "#6a4a2e", want: { window: "away", near: ["hearth", 5] }, surface: "pots, jars, a pan and a pestle" },
      { id: "water-barrel", kind: "barrel", label: "a water barrel", at: "corner", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", want: { near: ["backdoor", 3] } },
      { id: "dresser", kind: "sideboard", label: "a low dresser", at: "wall", w: 1.8, h: 0.7, z: 3, color: "#74502f", want: { far: ["hearth", 1] }, surface: "plates, a jug and a bread crock" }
    ],
    middle: [
      { id: "work-table-2", kind: "table", label: "a long scrubbed table for the hall's dishes", at: "free", w: 2.4, h: 1, z: 2.5, color: "#8a5e38", want: { far: ["work-table", 1] }, surface: "trenchers, platters and a pile of bread", minArea: 40 },
      { id: "stool", kind: "stool", label: "a stool by the hearth", at: "free", w: 0.5, h: 0.5, z: 1.5, color: C.mid, want: { near: ["hearth", 1.2] }, minArea: 25 }
    ],
    fill: [
      { kind: "barrel", label: "a barrel of flour", w: 0.8, h: 0.8, z: 3, color: "#7a5a3a", once: true },
      { kind: "sack", label: "sacks of turnips and onions", w: 1.0, h: 0.8, z: 2, color: "#b49a6a" },
      { kind: "bucket", label: "a bucket and a broom", w: 0.6, h: 0.6, z: 2.5, color: "#7a6a50" }
    ]
  },
  pantry: {
    anchor: [
      { id: "pantry-shelves", kind: "shelves", label: "tall shelves of bread, cheeses and crocks", at: "wall", w: 2.2, h: 0.5, z: 6.5, color: "#6a4a2e", want: { door: "away" }, surface: "loaves, wrapped cheeses, crocks of butter and jars of preserves" }
    ],
    groups: [],
    storage: [
      { id: "pantry-flour", kind: "barrel", label: "a barrel of flour", at: "corner", w: 0.8, h: 0.8, z: 3, color: "#7a5a3a" },
      { id: "pantry-sacks", kind: "sack", label: "sacks of dried peas and beans", at: "wall", w: 1.4, h: 0.8, z: 2, color: "#b49a6a" }
    ],
    fill: [
      { kind: "crate", label: "a crate of apples", w: 0.8, h: 0.8, z: 2, color: "#8a6a44", once: true },
      { kind: "pegs", label: "hooks hung with hams and strings of onions", w: 1.4, h: 0.2, z: 6, color: "#8a5a3a", at: "hung" },
      { kind: "barrel", label: "a barrel of salted pork", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", once: true }
    ]
  },
  buttery: {
    anchor: [
      { id: "buttery-casks", kind: "casks", label: "a rack of ale and wine casks lying on their sides", at: "wall", w: 2.4, h: 1, z: 3.5, color: "#6b4a2b", want: { door: "away" } }
    ],
    groups: [],
    storage: [
      { id: "buttery-shelves", kind: "shelves", label: "shelves of jugs, cups and flagons", at: "wall", w: 1.6, h: 0.5, z: 6, color: "#6a4a2e", surface: "jugs, cups and flagons" }
    ],
    fill: [
      { kind: "barrel", label: "a barrel of small beer", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", once: true },
      { kind: "crate", label: "a crate of candles", w: 0.8, h: 0.8, z: 2, color: "#8a6a44", once: true }
    ]
  },
  /* the keep's store with the keep's own well (a siege's water) */
  keepstore: {
    anchor: [
      { id: "keep-well", kind: "wellhead", label: "the keep's well, a stone ring in the floor with a winch and a bucket", at: "corner", w: 1.4, h: 1.4, z: 3, color: "#8a847a", want: { door: "away" } }
    ],
    groups: [],
    storage: [
      { id: "ks-shelves", kind: "shelves", label: "shelves of salt meat, hard bread and cheese", at: "wall", w: 2.2, h: 0.5, z: 6.5, color: "#6a4a2e", want: { door: "away" }, surface: "wrapped cheeses, salt meat and loaves" },
      { id: "ks-sacks", kind: "sack", label: "sacks of oats and dried peas", at: "wall", w: 1.6, h: 0.8, z: 2, color: "#b49a6a" }
    ],
    fill: [
      { kind: "barrel", label: "a barrel of water drawn from the well", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", once: true },
      { kind: "woodbox", label: "a stack of firewood", w: 1.6, h: 0.7, z: 3, color: "#6e5034", at: "wall" },
      { kind: "crate", label: "a crate of lamp oil and candles", w: 0.8, h: 0.8, z: 2, color: "#8a6a44", once: true },
      { kind: "chest", label: "a chest of spare boots and blankets", w: 1.0, h: 0.6, z: 2, color: "#5e3e22", at: "wall", once: true },
      { kind: "barrel", label: "a barrel of salted pork", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", once: true },
      { kind: "sack", label: "sacks of oats", w: 1.2, h: 0.8, z: 2, color: "#b49a6a", at: "wall" }
    ]
  },
  /* the keep's first storey: the lord's hall-chamber (his table, his fire on the stack or a brazier, his garderobe) */
  hallchamber: {
    anchor: [
      /* (the garderobe first: laid after the fire and the bed it found no outside wall free) */
      { id: "hc-garderobe", kind: "garderobe", label: "a garderobe: a stone seat in a closet in the thickness of the wall, its chute through the outer face", at: "wall", walls: ["n", "w", "e"], outer: true, w: 1, h: 1, z: 7, color: "#7d776e", want: { door: "away" } },
      { id: "hc-flue", kind: "hearth", label: "a carved stone fireplace, a fire laid in the grate", at: "wall", w: 1.8, h: 0.7, z: 4.5, color: C.stone, want: { outside: true, window: "away", door: "away" }, glow: "#ff8a20", flue: true, optional: true,
        light: { kind: "hearth", bright: 10, dim: 20, color: "#ff8a20", at: "mouth" } },
      { id: "hc-table", kind: "table", label: "the lord's oak table with carved chairs", at: "free", w: 2.6, h: 1.2, z: 2.5, color: "#7a5434", chairs: 6, want: { middle: true }, surface: "a cloth, a candlestick, a jug and cups", candle: true }
    ],
    groups: [
      { id: "hc-brazier", unless: "hc-flue", kind: "brazier", label: "a tall iron brazier of coals", at: "free", w: 0.8, h: 0.8, z: 3.5, color: "#2e3033", want: { door: "away" }, clearOf: [[["table", "chair"], 0.8]], glow: "#ff8a20", optional: true, light: { kind: "hearth", bright: 5, dim: 15, color: "#ff8a20", at: "mouth" } },
    ],
    storage: [
      { id: "hc-sideboard", kind: "sideboard", label: "a carved sideboard", at: "wall", w: 1.8, h: 0.7, z: 3, color: C.dark, want: { window: "away" }, surface: "a silver ewer, cups and a bowl" },
      { id: "hc-banner", kind: "pegs", label: "a hanging of the lord's arms", at: "hung", w: 1.6, h: 0.2, z: 7, color: "#6a3a3a" }
    ],
    fill: [
      { kind: "chest", label: "a carved chest", w: 1.2, h: 0.6, z: 2, color: "#5e3e22", at: "wall", once: true },
      { kind: "chair", label: "a high-backed chair", w: 0.7, h: 0.7, z: 3.5, color: "#7a4a3a", once: true },
      { kind: "pegs", label: "a hanging tapestry", w: 1.6, h: 0.2, z: 6, color: "#6a4a5a", at: "hung" }
    ]
  },
  /* the lord's chamber at the walk's level: the great bed, chests, a desk, the fire on the stack or a brazier, the garderobe */
  lordchamber: {
    anchor: [
      /* (the garderobe first: laid after the fire and the bed it found no outside wall free) */
      { id: "lc-garderobe", kind: "garderobe", label: "a garderobe: a stone seat in a closet in the thickness of the wall, its chute through the outer face", at: "wall", walls: ["n", "w", "e"], outer: true, w: 1, h: 1, z: 7, color: "#7d776e", want: { door: "away" } },
      { id: "lc-flue", kind: "hearth", label: "a carved stone fireplace, a fire laid in the grate", at: "wall", w: 1.8, h: 0.7, z: 4.5, color: C.stone, want: { outside: true, window: "away", door: "away" }, glow: "#ff8a20", flue: true, optional: true,
        light: { kind: "hearth", bright: 10, dim: 20, color: "#ff8a20", at: "mouth" } },
      { id: "bed", kind: "bed", sleeps: 2, label: "the lord's great curtained bed", at: "wall", w: 2, h: 2.3, z: 6, color: "#8a3b30", head: "wall", group: "sleep", want: { window: "away", door: "away" } }
    ],
    groups: [
      { id: "nightstand", kind: "nightstand", label: "a carved bedside table", at: "wall", w: 0.6, h: 0.6, z: 2.3, color: C.mid, group: "sleep", want: { beside: ["bed", "head"] }, candle: true },
      { id: "chest", kind: "chest", label: "an iron-bound chest at the foot of the bed", at: "foot", of: "bed", w: 1.3, h: 0.7, z: 2, color: "#5e3e22", group: "sleep", optional: true },
      { id: "lc-brazier", unless: "lc-flue", kind: "brazier", label: "an iron brazier of coals", at: "free", w: 0.7, h: 0.7, z: 3, color: "#2e3033", want: { door: "away", far: ["bed", 1] }, clearOf: [[["bed", "chest", "desk"], 0.8]], glow: "#ff8a20", optional: true, light: { kind: "hearth", bright: 5, dim: 15, color: "#ff8a20", at: "mouth" } },
    ],
    storage: [
      { id: "lc-desk", kind: "desk", label: "a writing desk with a chair", at: "wall", w: 1.4, h: 0.8, z: 2.5, color: "#7a5434", chairs: 1, want: { window: "under", far: ["bed", 1] }, surface: "letters, a seal, an inkwell and a candle" },
      { id: "lc-chest-2", kind: "chest", label: "a chest of the lord's clothes", at: "wall", w: 1.2, h: 0.6, z: 2, color: "#5e3e22" }
    ],
    fill: [
      { kind: "pegs", label: "a hanging tapestry", w: 1.6, h: 0.2, z: 6, color: "#6a4a5a", at: "hung" },
      { kind: "chair", label: "a cushioned chair", w: 0.7, h: 0.7, z: 3, color: C.mid, once: true },
      { kind: "chest", label: "a small strongbox", w: 0.7, h: 0.5, z: 1.5, color: "#5e3e22", at: "wall", once: true }
    ]
  },
  /* the great castle's solar, beside the hall-chamber: the lady's or the lord's quiet room, lit by its window */
  solar: {
    anchor: [
      { id: "solar-table", kind: "table", label: "a small table with two cushioned chairs", at: "free", w: 1.4, h: 1, z: 2.5, color: "#7a5434", chairs: 2, want: { middle: true }, surface: "a chessboard, a book and a candle", candle: true }
    ],
    groups: [
      { id: "solar-frame", kind: "bench", label: "an embroidery frame with a stool", at: "wall", w: 1.4, h: 0.7, z: 3, color: "#8a5e38", want: { window: "under" }, surface: "a half-finished tapestry" },
      { id: "solar-brazier", kind: "brazier", label: "a bronze brazier of coals", at: "free", w: 0.7, h: 0.7, z: 3, color: "#5a4a30", want: { door: "away" }, clearOf: [[["table", "chair"], 0.8]], glow: "#ff8a20", optional: true, light: { kind: "hearth", bright: 5, dim: 15, color: "#ff8a20", at: "mouth" } }
    ],
    storage: [
      { id: "solar-shelves", kind: "shelves", label: "a shelf of books and scrolls", at: "wall", w: 1.6, h: 0.4, z: 6, color: "#6e4e30", surface: "books, scrolls and a lute" },
      { id: "solar-chest", kind: "chest", label: "a carved chest of linen", at: "wall", w: 1.2, h: 0.6, z: 2, color: "#5e3e22" }
    ],
    fill: [
      { kind: "pegs", label: "a hanging tapestry", w: 1.6, h: 0.2, z: 6, color: "#6a4a5a", at: "hung" },
      { kind: "chair", label: "a cushioned chair", w: 0.7, h: 0.7, z: 3, color: C.mid, once: true }
    ]
  },
  /* the ward's smithy is the smithy kit (forge and bellows, anvil, quench trough, tool rack, coal bin, bar stock); the bakehouse and the
     kennels (the great castle's) */
  bakehouse: {
    anchor: [
      { id: "oven-1", kind: "oven", label: "a domed brick bread oven, its fire glowing", at: "wall", w: 1.8, h: 1.6, z: 5, color: C.brick, want: { outside: true, door: "away" }, glow: "#ff6a10",
        chimney: { label: "the bakehouse's chimney", w: 1.2, h: 0.8, z: 14, color: "#6b5a50" }, light: { kind: "hearth", bright: 10, dim: 20, color: "#ff8a20", at: "mouth" } },
      { id: "oven-2", kind: "oven", label: "a second domed brick bread oven", at: "wall", w: 1.8, h: 1.6, z: 5, color: C.brick, want: { near: ["oven-1", 0.4] }, glow: "#ff6a10",
        light: { kind: "hearth", bright: 10, dim: 20, color: "#ff8a20", at: "mouth" } }
    ],
    groups: [
      { id: "kneading", kind: "trough", label: "a long wooden kneading trough", at: "wall", w: 2, h: 0.8, z: 3, color: "#8a5e38", want: { far: ["oven-1", 1.5] } },
      { id: "peel-rack", kind: "rack", label: "a rack of long wooden bread peels", at: "wall", w: 1.4, h: 0.4, z: 6, color: "#5b4129", want: { near: ["oven-1", 2.5] } }
    ],
    storage: [
      { id: "flour-bin", kind: "bin", label: "a lidded flour bin", at: "wall", w: 1.2, h: 0.8, z: 3, color: "#8a6a44" },
      { id: "bread-rack", kind: "shelves", label: "racks of cooling loaves", at: "wall", w: 2, h: 0.5, z: 6, color: "#6a4a2e", surface: "rows of round loaves" }
    ],
    fill: [
      { kind: "sack", label: "sacks of flour", w: 1.0, h: 0.8, z: 2, color: "#d8d0b8" },
      { kind: "woodbox", label: "a stack of faggots for the ovens", w: 1.4, h: 0.6, z: 2.5, color: "#6e5034", at: "wall", once: true }
    ]
  },
  /* ---------- keeps (keep.mjs): the tower house's rooms and its yard's lean-tos. The hearths, the high table and the dais are placed by
     the shell (`keep`) and stand for the steps of their ids here, so each fire gets its light and the table its candle ---------- */
  /* the vaulted ground floor's store: casks, meal and salt meat, no lamp (light comes down the spiral) */
  thvault: {
    anchor: [
      { id: "vault-casks", kind: "casks", label: "a rack of ale casks lying on their sides", at: "wall", w: 2.4, h: 1, z: 3.5, color: "#6b4a2b", want: { door: "away" }, means: ["humble"] },
      { id: "vault-casks", kind: "casks", label: "a rack of ale and wine casks lying on their sides", at: "wall", w: 1.9, h: 0.95, z: 3.5, color: "#6b4a2b", want: { door: "away" }, means: ["comfortable", "grand"] }
    ],
    groups: [
      { id: "vault-casks-2", kind: "casks", label: "a second rack of casks, a tapped one with a jug under it", at: "wall", w: 1.8, h: 0.95, z: 3.5, color: "#6b4a2b", want: { near: ["vault-casks", 2.5] }, optional: true }
    ],
    storage: [
      { id: "vault-meal", kind: "sack", label: "sacks of oatmeal and barley stacked on boards", at: "wall", w: 1.6, h: 0.8, z: 2, color: "#b49a6a" },
      { id: "vault-chest", kind: "chest", label: "a great meal chest with a heavy lid", at: "wall", w: 1.3, h: 0.7, z: 2.5, color: "#5e3e22" },
      { id: "vault-salt", kind: "barrel", label: "a salting tub of beef under a lid", at: "corner", w: 0.9, h: 0.9, z: 2.5, color: "#5e4026", optional: true },
      { id: "vault-peat", kind: "crate", label: "a heap of peats for the fires against the wall", at: "corner", w: 1.2, h: 0.8, z: 2, color: "#4a3a2a", optional: true }
    ],
    fill: [
      { kind: "barrel", label: "a barrel of salted beef", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", at: "wall" },
      { kind: "sack", label: "a sack of dried peas", w: 0.8, h: 0.7, z: 2, color: "#a88f62", at: "wall" },
      { kind: "crate", label: "a crate of turnips", w: 0.8, h: 0.8, z: 2, color: "#8a6a44", at: "wall" },
      { kind: "barrel", label: "a barrel of salt herring", w: 0.8, h: 0.8, z: 3, color: "#5e4026", at: "wall" }
    ]
  },
  /* the grand tower's store with its own well: water through a siege */
  thwell: {
    anchor: [
      { id: "vault-well", kind: "wellhead", label: "the tower's own well: a stone ring in the vault floor with a windlass and a bucket", at: "corner", w: 1.4, h: 1.4, z: 3, color: "#8a847a", want: { door: "away" } }
    ],
    groups: [],
    storage: [
      { id: "vault-casks", kind: "casks", label: "a rack of wine casks lying on their sides", at: "wall", w: 2.4, h: 1.1, z: 3.5, color: "#6b4a2b" },
      { id: "vault-meal", kind: "sack", label: "sacks of oatmeal and barley stacked on boards", at: "wall", w: 1.6, h: 0.8, z: 2, color: "#b49a6a", optional: true }
    ],
    fill: [
      { kind: "barrel", label: "a barrel of salted beef", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" },
      { kind: "crate", label: "a crate of turnips", w: 0.8, h: 0.8, z: 2, color: "#8a6a44" },
      { kind: "barrel", label: "a cask of ale", w: 0.8, h: 0.8, z: 3, color: "#5e4026" }
    ]
  },
  /* the great tower's rooms (greattower.mjs): the shell places its fires, tables, beds and pallets by the ids here */
  gtstore: {
    anchor: [{ id: "store-meal", kind: "sack", label: "sacks of oatmeal and barley stacked on boards", at: "wall", w: 2, h: 0.9, z: 2.5, color: "#b49a6a" }],
    groups: [
      { id: "store-chest", kind: "chest", label: "a great meal chest with a heavy lid", at: "wall", w: 1.5, h: 0.75, z: 2.5, color: "#5e3e22" },
      { id: "store-barrels", kind: "casks", label: "a row of barrels of salted beef and herring on a stillage", at: "wall", w: 2.2, h: 0.95, z: 3.5, color: "#5e4026" }
    ],
    storage: [
      { id: "store-shelves", kind: "shelves", label: "shelves of cheeses, crocks and tallow candles", at: "wall", w: 2, h: 0.5, z: 6, color: "#6a4a2e" },
      { id: "store-salt", kind: "barrel", label: "a salting tub of beef under a lid", at: "corner", w: 0.9, h: 0.9, z: 2.5, color: "#5e4026" },
      { id: "store-peat", kind: "crate", label: "a heap of peats for the fires against the wall", at: "corner", w: 1.4, h: 0.9, z: 2, color: "#4a3a2a" },
      { id: "store-rope", kind: "crate", label: "a crate of rope, tar and spare iron", at: "wall", w: 1, h: 0.8, z: 2, color: "#8a6a44", optional: true }
    ],
    fill: [
      { kind: "barrel", label: "a barrel of salted beef", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", at: "wall" },
      { kind: "sack", label: "a sack of dried peas", w: 0.8, h: 0.7, z: 2, color: "#a88f62", at: "wall" },
      { kind: "crate", label: "a crate of turnips", w: 0.8, h: 0.8, z: 2, color: "#8a6a44", at: "wall" },
      { kind: "sack", label: "a sack of onions", w: 0.7, h: 0.7, z: 2, color: "#b49a6a", at: "wall" }
    ]
  },
  gtcellar: {
    anchor: [{ id: "vault-casks", kind: "casks", label: "a rack of ale casks lying on their sides", at: "wall", w: 2.4, h: 1, z: 3.5, color: "#6b4a2b", want: { door: "away" } }],
    groups: [
      { id: "vault-casks-2", kind: "casks", label: "a second rack of casks, a tapped one with a jug under it", at: "wall", w: 2.2, h: 1, z: 3.5, color: "#6b4a2b" },
      { id: "vault-casks-3", kind: "casks", label: "a rack of wine casks lying on their sides", at: "wall", w: 1.9, h: 0.95, z: 3.5, color: "#5e4026", optional: true }
    ],
    storage: [
      { id: "vault-bench", kind: "table", label: "a tapping bench with jugs, a funnel and a mallet", at: "wall", w: 1.4, h: 0.6, z: 2.5, color: "#7a5434", surface: "jugs, a funnel, a mallet and a candle", candle: true },
      { id: "vault-jars", kind: "shelves", label: "a rack of stone bottles and jars", at: "wall", w: 1.5, h: 0.45, z: 5, color: "#6a4a2e", optional: true }
    ],
    fill: [
      { kind: "barrel", label: "a barrel of small ale", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", at: "wall" },
      { kind: "barrel", label: "an empty cask stood on end", w: 0.8, h: 0.8, z: 3, color: "#7a5a3a", at: "wall" },
      { kind: "crate", label: "a crate of empty jugs in straw", w: 0.8, h: 0.7, z: 2, color: "#8a6a44", at: "wall" }
    ]
  },
  gtguard: {
    anchor: [
      { id: "gtguard-hearth", kind: "hearth", label: "a wide plain stone fireplace", at: "wall", w: 1.8, h: 0.85, z: 4, color: C.stone, glow: "#ff8a20", light: { kind: "hearth", bright: 20, dim: 40, color: "#ff8a20", at: "mouth" } },
      { id: "guard-table", kind: "table", label: "a heavy guardroom table with dice, mugs and a candle", at: "free", w: 3, h: 0.85, z: 2.5, color: "#8a5e38", benches: true, benchKind: "tablebench", want: { middle: true }, surface: "dice, mugs and a candle", candle: true }
    ],
    groups: [
      { id: "guard-rack", kind: "rack", label: "a rack of spears and a crossbow by the door", at: "wall", w: 1.8, h: 0.45, z: 6, color: "#5b4129" },
      { id: "guard-shields", kind: "pegs", label: "round shields and swords hung on the wall", at: "hung", w: 1.6, h: 0.2, z: 6, color: "#7a4a3a", optional: true }
    ],
    storage: [
      { id: "guard-cask", kind: "barrel", label: "a cask of small ale on a stand with a dipper", at: "corner", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" },
      { id: "guard-woodbox", kind: "woodbox", label: "a box of firewood by the fire", at: "wall", w: 0.8, h: 0.7, z: 2, color: "#6e5034", want: { near: ["gtguard-hearth", 1] }, optional: true },
      { id: "guard-settle", kind: "tablebench", label: "a settle by the fire", at: "wall", w: 1.6, h: 0.6, z: 3, color: "#7a5434", want: { near: ["gtguard-hearth", 1.5] }, optional: true },
      { id: "guard-chest", kind: "chest", label: "the watch's iron-bound chest", at: "wall", w: 1.2, h: 0.6, z: 2, color: "#5e3e22", optional: true }
    ],
    fill: [
      { kind: "pegs", label: "wall pegs with cloaks and a horn", w: 1.2, h: 0.2, z: 5, color: "#4f5a3a", at: "hung", once: true },
      { kind: "bench", label: "a plain bench along the wall", w: 1.4, h: 0.5, z: 1.8, color: "#8a5e38", at: "wall", once: true }
    ]
  },
  gtbarracks: {
    anchor: [{ id: "garrison-pallet-1", kind: "pallet", label: "a man-at-arms's straw pallet with a wool blanket", at: "wall", w: 1.9, h: 0.9, z: 0.6, color: "#c8a85a" }],
    groups: [
      { id: "garrison-brazier", kind: "brazier", label: "an iron brazier of coals for warmth", at: "free", w: 0.6, h: 0.6, z: 3, color: "#2e3033", want: { far: ["garrison-pallet-1", 0.8] }, glow: "#ff8a20", light: { kind: "hearth", bright: 5, dim: 15, color: "#ff8a20", at: "mouth" } },
      { id: "garrison-chest", kind: "chest", label: "a long chest of the garrison's gear", at: "wall", w: 1.3, h: 0.6, z: 2, color: "#5e3e22", candle: true, optional: true }
    ],
    storage: [{ id: "garrison-pegs", kind: "pegs", label: "wall pegs with cloaks, belts and helmets", at: "hung", w: 1.6, h: 0.2, z: 5, color: "#4f5a3a", optional: true }],
    fill: [{ kind: "stool", label: "a stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid, once: true }]
  },
  gtante: {
    anchor: [{ id: "ante-pallet", kind: "pallet", label: "the chamberlain's straw pallet with a wool blanket", at: "wall", w: 1.9, h: 0.9, z: 0.6, color: "#c8a85a" }],
    groups: [
      { id: "ante-desk", kind: "desk", label: "the steward's desk with a stool, the household's accounts on it", at: "wall", w: 1.3, h: 0.7, z: 2.5, color: "#7a5434", chairs: 1, surface: "a ledger, tally sticks, an inkwell and a candle", candle: true },
      { id: "ante-brazier", kind: "brazier", label: "an iron brazier of coals for warmth", at: "free", w: 0.6, h: 0.6, z: 3, color: "#2e3033", want: { far: ["ante-pallet", 0.8] }, glow: "#ff8a20", light: { kind: "hearth", bright: 5, dim: 15, color: "#ff8a20", at: "mouth" }, optional: true }
    ],
    storage: [{ id: "ante-press", kind: "wardrobe", label: "a tall oak press for the household's linen", at: "wall", w: 1.4, h: 0.6, z: 6.5, color: C.dark, optional: true }],
    fill: [{ kind: "bench", label: "a bench where callers wait", w: 1.4, h: 0.5, z: 1.8, color: "#8a5e38", at: "wall", once: true }]
  },
  gtbower: {
    anchor: [{ id: "bower-bed", kind: "bed", sleeps: 2, label: "the lady's bed with a woollen coverlet", at: "wall", w: 1.35, h: 2, z: 3, color: "#c9b892", head: "wall" }],
    groups: [
      { id: "bower-frame", kind: "desk", label: "an embroidery frame with a stool, by the window's light", at: "wall", w: 1.2, h: 0.6, z: 3, color: "#7a5434", chairs: 1, surface: "a half-worked cloth, coloured wools and a candle", candle: true },
      { id: "bower-brazier", kind: "brazier", label: "an iron brazier of coals for warmth", at: "free", w: 0.6, h: 0.6, z: 3, color: "#2e3033", want: { far: ["bower-bed", 0.8] }, glow: "#ff8a20", light: { kind: "hearth", bright: 5, dim: 15, color: "#ff8a20", at: "mouth" }, optional: true },
      { id: "bower-chest", kind: "chest", label: "a chest of linen and gowns", at: "wall", w: 1.2, h: 0.6, z: 2, color: "#5e3e22" }
    ],
    storage: [{ id: "bower-spindle", kind: "bucket", label: "a basket of wool and a spindle", at: "corner", w: 0.6, h: 0.6, z: 2, color: "#a08a60", optional: true }],
    fill: [{ kind: "chair", label: "a low cushioned chair", w: 0.6, h: 0.6, z: 2.5, color: C.mid, once: true }]
  },
  gtguest: {
    anchor: [
      { id: "gtguest-hearth", kind: "hearth", label: "the chamber's fireplace", at: "wall", w: 1.6, h: 0.85, z: 4, color: C.stone, glow: "#ff8a20", light: { kind: "hearth", bright: 15, dim: 30, color: "#ff8a20", at: "mouth" } },
      { id: "guest-bed", kind: "bed", label: "a guest's bed with a wool coverlet", at: "wall", w: 0.95, h: 1.9, z: 2, color: "#c9b892", head: "wall", group: "sleep" }
    ],
    groups: [
      { id: "guest-nightstand", kind: "nightstand", label: "a small table by the bed", at: "wall", w: 0.6, h: 0.6, z: 2.3, color: C.mid, group: "sleep", want: { beside: ["guest-bed", "head"] }, candle: true, optional: true },
      { id: "guest-table", kind: "desk", label: "a small writing table with a chair", at: "wall", w: 1.2, h: 0.65, z: 2.5, color: "#7a5434", chairs: 1, optional: true },
      { id: "guest-chest", kind: "chest", label: "a chest for a guest's things", at: "wall", w: 1, h: 0.6, z: 2, color: "#5e3e22", optional: true }
    ],
    storage: [],
    fill: [{ kind: "pegs", label: "wall pegs with a cloak", w: 1, h: 0.2, z: 5, color: "#4f5a3a", at: "hung", once: true }]
  },
  gtsolar: {
    anchor: [{ id: "solar-chair", kind: "chair", label: "the lord's high-backed chair with a cushion", at: "wall", w: 0.75, h: 0.75, z: 3.5, color: "#7a4a3a" }],
    groups: [
      { id: "solar-table", kind: "table", label: "a small round-edged table with a gaming board and cups", at: "free", w: 1.1, h: 0.8, z: 2.5, color: "#7a5434", chairs: 2, want: { middle: true }, surface: "a gaming board, a jug and two cups", candle: true },
      { id: "solar-brazier", kind: "brazier", label: "an iron brazier of coals for warmth", at: "free", w: 0.6, h: 0.6, z: 3, color: "#2e3033", glow: "#ff8a20", light: { kind: "hearth", bright: 5, dim: 15, color: "#ff8a20", at: "mouth" }, optional: true }
    ],
    storage: [
      { id: "solar-cupboard", kind: "sideboard", label: "an oak cupboard with a ewer and a basin", at: "wall", w: 1.4, h: 0.6, z: 3.5, color: C.dark, surface: "a pewter ewer and a basin" },
      { id: "solar-settle", kind: "tablebench", label: "a cushioned settle along the wall", at: "wall", w: 1.5, h: 0.6, z: 3, color: "#7a5434", optional: true },
      { id: "solar-hanging", kind: "pegs", label: "a painted cloth hung on the wall", at: "hung", w: 1.6, h: 0.2, z: 7, color: "#6a4a5a", optional: true }
    ],
    fill: [{ kind: "chest", label: "a chest of letters and deeds", w: 1, h: 0.6, z: 2, color: "#5e3e22", at: "wall", once: true }, { kind: "bench", label: "a plain bench along the wall", w: 1.4, h: 0.5, z: 1.8, color: "#8a5e38", at: "wall", once: true }]
  },
  gtmen: {
    anchor: [{ id: "men-pallet-1", kind: "pallet", label: "a serving man's straw pallet with a wool blanket", at: "wall", w: 1.9, h: 0.9, z: 0.6, color: "#c8a85a" }],
    groups: [
      { id: "men-pallet-2", kind: "pallet", label: "a second serving man's straw pallet", at: "wall", w: 1.9, h: 0.9, z: 0.6, color: "#c8a85a" },
      { id: "men-pallet-3", kind: "pallet", label: "the kitchen boy's straw pallet", at: "wall", w: 1.7, h: 0.8, z: 0.6, color: "#c8a85a", optional: true },
      { id: "gtmen-light", kind: "pegs", label: "a tallow candle in a tin sconce on the wall", at: "hung", w: 0.3, h: 0.2, z: 5, color: "#8a8a80", light: { kind: "candle", bright: 0, dim: 10, color: "#ffb95d", at: "mouth" } }
    ],
    storage: [{ id: "men-chest", kind: "chest", label: "a plain chest the men share", at: "wall", w: 1.1, h: 0.6, z: 2, color: "#5e3e22", optional: true }],
    fill: [{ kind: "pegs", label: "wall pegs with patched cloaks", w: 1, h: 0.2, z: 5, color: "#4f5a3a", at: "hung", once: true }, { kind: "stool", label: "a stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid, once: true }]
  },
  gtchapel: {
    anchor: [{ id: "chapel-altar", kind: "altar", label: "a small stone altar", at: "wall", w: 1.6, h: 0.75, z: 3.2, color: "#b0a898", candle: true }],
    groups: [
      { id: "chapel-bench-1", kind: "bench", label: "a plain bench facing the altar", at: "free", w: 1.4, h: 0.45, z: 1.8, color: "#8a5e38", want: { near: ["chapel-altar", 3] }, optional: true },
      { id: "chapel-stool", kind: "stool", label: "a kneeling stool before the altar", at: "free", w: 0.7, h: 0.4, z: 0.8, color: "#7a5434", want: { near: ["chapel-altar", 1] }, optional: true }
    ],
    storage: [{ id: "chapel-chest", kind: "chest", label: "a locked chest for the vestments and the cup", at: "corner", w: 0.9, h: 0.5, z: 2, color: "#5e3e22", optional: true }],
    fill: []
  },
  /* the second vault: the kitchen, its great fire on the north wall under the stack */
  thkitchen: {
    anchor: [
      { id: "thkitchen-hearth", kind: "hearth", label: "the kitchen's great fireplace", at: "wall", w: 2.6, h: 0.85, z: 5, color: C.stone, glow: "#ff8a20", light: { kind: "hearth", bright: 20, dim: 40, color: "#ff8a20", at: "mouth" } }
    ],
    groups: [
      { id: "kitchen-table", kind: "table", label: "a scrubbed kitchen work table", at: "free", w: 1.6, h: 0.8, z: 2.5, color: "#8a5e38", want: { middle: true, far: ["thkitchen-hearth", 0.9] }, surface: "a chopping board, kale, onions, a knife and a candle", candle: true }
    ],
    storage: [
      { id: "kitchen-dresser", kind: "shelves", label: "a tall dresser of pewter plates, pots and wooden bowls", at: "wall", w: 1.6, h: 0.5, z: 6, color: "#6a4a2e", surface: "pewter plates, pots and wooden bowls" },
      { id: "kitchen-pallet", kind: "pallet", label: "the cook's straw pallet with a wool blanket, near the fire", at: "wall", w: 1.85, h: 0.85, z: 0.6, color: "#c8a85a", want: { near: ["thkitchen-hearth", 4] } },
      { id: "kitchen-side-table", kind: "table", label: "a narrow side table for plucking and pastry", at: "wall", w: 1.3, h: 0.6, z: 2.5, color: "#8a5e38", surface: "a plucked hen, a rolling pin and a bowl of flour", optional: true },
      { id: "kitchen-salting", kind: "trough", label: "a long wooden salting trough of beef in brine", at: "wall", w: 1.4, h: 0.6, z: 2.5, color: "#7a5a3a", optional: true },
      { id: "kitchen-game", kind: "pegs", label: "hams, a brace of pheasants and a hare hung from hooks in the vault", at: "hung", w: 1.2, h: 0.2, z: 7, color: "#7a4a3a", want: { far: ["kitchen-pallet", 1] }, optional: true },
      { id: "kitchen-water", kind: "barrel", label: "a water barrel", at: "corner", w: 0.75, h: 0.75, z: 3, color: "#6b4a2b", optional: true },
      { id: "kitchen-woodbox", kind: "woodbox", label: "a box of firewood by the fire", at: "wall", w: 0.75, h: 0.7, z: 2, color: "#6e5034", want: { near: ["thkitchen-hearth", 0.6] }, optional: true }
    ],
    fill: [
      { kind: "sack", label: "a basket of kale and onions", w: 0.8, h: 0.7, z: 2, color: "#7a8a50", at: "wall" },
      { kind: "bucket", label: "a bucket and a besom broom", w: 0.6, h: 0.6, z: 2.5, color: "#7a6a50", at: "wall" }
    ]
  },
  /* the hall: the fire on the north wall, the high table across the high end on its step (both placed by the shell), a long board on
     trestles down the room with its benches, the cupboard for the cups */
  thhall: {
    anchor: [
      { id: "thhall-hearth", kind: "hearth", label: "the hall's great fireplace", at: "wall", w: 2.6, h: 0.85, z: 5, color: C.stone, glow: "#ff8a20", light: { kind: "hearth", bright: 20, dim: 40, color: "#ff8a20", at: "mouth" } },
      { id: "high-table", kind: "table", label: "the high table", at: "free", w: 1, h: 2.2, z: 3, color: "#7a5434", candle: true }
    ],
    groups: [
      { id: "hall-board", kind: "table", label: "a long board on trestles down the hall, with benches either side", at: "free", w: 2.2, h: 0.8, z: 2.5, color: "#8a5e38", benches: true, benchKind: "tablebench", want: { middle: true, far: ["high-table", 1.2] }, surface: "wooden trenchers, horn cups and a loaf", means: ["humble"], optional: true },
      { id: "hall-board", kind: "table", label: "a long trestle table down the hall, with benches either side", at: "free", w: 2.6, h: 0.8, z: 2.5, color: "#8a5e38", benches: true, benchKind: "tablebench", want: { middle: true, far: ["high-table", 1.2] }, surface: "pewter plates, cups and a loaf", means: ["comfortable", "grand"], optional: true },
      { id: "hall-rushes", kind: "rug", label: "rushes strewn on the stone floor", at: "free", w: 2.6, h: 1.8, z: 0.05, color: "#9a8a50", want: { middle: true }, means: ["humble"] },
      { id: "hall-rushes", kind: "rug", label: "rushes and sweet herbs strewn on the flagstones", at: "free", w: 2.6, h: 1.8, z: 0.05, color: "#9a8a50", want: { middle: true }, means: ["comfortable"] },
      { id: "hall-rushes", kind: "rug", label: "a woven rug laid on the flagstones", at: "free", w: 2.6, h: 1.8, z: 0.05, color: C.cloth, want: { middle: true }, means: ["grand"] }
    ],
    storage: [
      { id: "hall-cupboard", kind: "sideboard", label: "a plain oak cupboard with the household's pewter", at: "wall", w: 1.6, h: 0.6, z: 3.5, color: C.dark, want: { near: ["high-table", 3] }, surface: "pewter cups and a jug", means: ["humble", "comfortable"] },
      { id: "hall-cupboard", kind: "sideboard", label: "a carved oak cupboard with the household's silver", at: "wall", w: 1.8, h: 0.6, z: 3.5, color: C.dark, want: { near: ["high-table", 3] }, surface: "silver cups, a ewer and a salt", means: ["grand"] },
      { id: "hall-hanging", kind: "pegs", label: "a tapestry of a hunting scene hung on the wall", at: "hung", w: 2, h: 0.2, z: 7, color: "#6a4a5a", means: ["grand"] },
      /* (the hall's low end: a chest and a settle against its corners, where the household sits when the boards are down) */
      { id: "hall-chest", kind: "chest", label: "a long oak chest for the hall's linen and candles", at: "corner", w: 1.2, h: 0.6, z: 2.5, color: "#5e3e22", want: { far: ["high-table", 3] }, optional: true },
      { id: "hall-settle", kind: "tablebench", label: "a high-backed settle by the fire", at: "wall", w: 1.6, h: 0.6, z: 3, color: "#7a5434", want: { near: ["thhall-hearth", 1.5] }, optional: true },
      { id: "hall-pallet", kind: "pallet", label: "a serving man's straw pallet, rolled out by the wall for the night", at: "wall", w: 1.85, h: 0.85, z: 0.6, color: "#c8a85a", want: { far: ["high-table", 2.5] }, optional: true }
    ],
    fill: [
      { kind: "bench", label: "a plain bench along the wall", w: 1.4, h: 0.5, z: 1.8, color: "#8a5e38", at: "wall", once: true },
      { kind: "chest", label: "an iron-bound chest", w: 1.2, h: 0.7, z: 2.5, color: "#5e3e22", at: "wall", once: true },
      { kind: "stool", label: "a three-legged stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid, means: ["humble"] },
      { kind: "chair", label: "a carved chair", w: 0.7, h: 0.7, z: 3, color: "#7a4a3a", means: ["grand"], once: true }
    ]
  },
  /* the lord's chamber: his bed, his chest, his fire on the stack, his desk; the garderobe is the shell's, in the wall */
  thlord: {
    anchor: [
      { id: "thlord-hearth", kind: "hearth", label: "the chamber's fireplace", at: "wall", w: 2.6, h: 0.85, z: 4, color: C.stone, glow: "#ff8a20", light: { kind: "hearth", bright: 15, dim: 30, color: "#ff8a20", at: "mouth" } },
      { id: "lord-bed", kind: "bed", sleeps: 2, label: "a plain box bed with wool blankets", at: "wall", w: 1.6, h: 2.2, z: 3, color: "#a89a72", head: "wall", group: "sleep", want: { door: "away" }, means: ["humble"] },
      { id: "lord-bed", kind: "bed", sleeps: 2, label: "the lord's bed with woollen curtains", at: "wall", w: 1.8, h: 2.2, z: 5, color: "#8a5a3a", head: "wall", group: "sleep", want: { door: "away" }, means: ["comfortable"] },
      { id: "lord-bed", kind: "bed", sleeps: 2, label: "the lord's great curtained bed hung with embroidered hangings", at: "wall", w: 2, h: 2.3, z: 6, color: "#8a3b30", head: "wall", group: "sleep", want: { door: "away" }, means: ["grand"] }
    ],
    groups: [
      { id: "lord-nightstand", kind: "nightstand", label: "a small table by the bed", at: "wall", w: 0.6, h: 0.6, z: 2.3, color: C.mid, group: "sleep", want: { beside: ["lord-bed", "head"] }, candle: true, optional: true },
      { id: "lord-table", kind: "nightstand", label: "a small table by the fire with a jug and a cup", at: "free", w: 0.8, h: 0.7, z: 2.5, color: "#7a5434", chairs: 1, want: { near: ["thlord-hearth", 1.5] }, surface: "a jug and a cup", candle: true, optional: true },
      { id: "lord-chest", kind: "chest", label: "an iron-bound chest at the foot of the bed", at: "foot", of: "lord-bed", w: 1.2, h: 0.65, z: 2, color: "#5e3e22", group: "sleep", optional: true }
    ],
    storage: [
      { id: "lord-desk", kind: "desk", label: "a writing desk with a stool", at: "wall", w: 1.3, h: 0.7, z: 2.5, color: "#7a5434", chairs: 1, want: { far: ["lord-bed", 1] }, surface: "letters, a seal, an inkwell and a candle", means: ["humble"] },
      { id: "lord-desk", kind: "desk", label: "a writing desk with a chair", at: "wall", w: 1.4, h: 0.8, z: 2.5, color: "#7a5434", chairs: 1, want: { far: ["lord-bed", 1] }, surface: "letters, a seal, an inkwell and a candle", means: ["comfortable", "grand"] },
      { id: "lord-press", kind: "wardrobe", label: "a tall oak press for clothes", at: "wall", w: 1.4, h: 0.6, z: 6.5, color: C.dark, optional: true }
    ],
    fill: [
      { kind: "chest", label: "a chest of the lord's clothes", w: 1.1, h: 0.6, z: 2, color: "#5e3e22", at: "wall", once: true },
      { kind: "chair", label: "a chair with a cushion", w: 0.7, h: 0.7, z: 3, color: C.mid, once: true },
      { kind: "pegs", label: "wall pegs with cloaks", w: 1.2, h: 0.2, z: 5, color: "#4f5a3a", at: "hung", means: ["humble", "comfortable"] }
    ]
  },
  /* the third floor: the children's chamber (on the stack: its own fire) and the guest chamber (a brazier) */
  thchild: {
    anchor: [
      { id: "thchild-hearth", kind: "hearth", label: "the chamber's fireplace", at: "wall", w: 2.6, h: 0.85, z: 4, color: C.stone, glow: "#ff8a20", light: { kind: "hearth", bright: 15, dim: 30, color: "#ff8a20", at: "mouth" } },
      { id: "child-bed-1", kind: "bed", sleeps: 2, label: "a small bed for the children", at: "wall", w: 1.2, h: 2, z: 2, color: "#c9b892", head: "wall", want: { door: "away" } }
    ],
    groups: [
      { id: "child-bed-2", kind: "bed", sleeps: 2, label: "a second small bed for the children", at: "wall", w: 1.2, h: 2, z: 2, color: "#c9b892", head: "wall", want: { near: ["child-bed-1", 0.8] }, optional: true, minArea: 18 },
      { id: "child-chest", kind: "chest", label: "a chest of the children's clothes and toys", at: "wall", w: 0.9, h: 0.55, z: 2, color: "#5e3e22", optional: true },
      { id: "child-table", kind: "nightstand", label: "a little table with a horn book and a wooden horse", at: "wall", w: 0.7, h: 0.7, z: 2, color: C.mid, candle: true },
      { id: "child-tub", kind: "bucket", label: "a wooden wash tub and a jug", at: "wall", w: 0.8, h: 0.8, z: 1.8, color: "#7a6a50", optional: true }
    ],
    storage: [],
    fill: [
      { kind: "stool", label: "a stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid, once: true },
      { kind: "chest", label: "a small chest", w: 0.8, h: 0.6, z: 2, color: "#5e3e22", at: "wall", once: true },
      { kind: "bucket", label: "a basket of mending", w: 0.7, h: 0.7, z: 2, color: "#a08a60", once: true }
    ]
  },
  thguest: {
    anchor: [
      { id: "guest-bed", kind: "bed", label: "a guest's bed with a wool coverlet", at: "wall", w: 1.3, h: 1.9, z: 2, color: "#c9b892", head: "wall", group: "sleep", want: { door: "away" } }
    ],
    groups: [
      { id: "guest-nightstand", kind: "nightstand", label: "a small table by the bed", at: "wall", w: 0.6, h: 0.6, z: 2.3, color: C.mid, group: "sleep", want: { beside: ["guest-bed", "head"] }, candle: true, optional: true },
      { id: "guest-brazier", kind: "brazier", label: "an iron brazier of coals for warmth", at: "free", w: 0.6, h: 0.6, z: 3, color: "#2e3033", want: { far: ["guest-bed", 1] }, glow: "#ff8a20", light: { kind: "hearth", bright: 5, dim: 15, color: "#ff8a20", at: "mouth" } }
    ],
    storage: [
      { id: "guest-chest", kind: "chest", label: "a chest for a guest's things", at: "wall", w: 1, h: 0.6, z: 2, color: "#5e3e22", candle: true, optional: true },
      { id: "guest-table", kind: "desk", label: "a small writing table with a chair", at: "wall", w: 1.2, h: 0.65, z: 2.5, color: "#7a5434", chairs: 1, minArea: 18, optional: true },
      { id: "guest-press", kind: "wardrobe", label: "a plain oak press for clothes", at: "wall", w: 1.3, h: 0.6, z: 6, color: C.dark, minArea: 18, optional: true }
    ],
    fill: [
      { kind: "stool", label: "a stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid, once: true },
      { kind: "pegs", label: "wall pegs with a cloak", w: 1, h: 0.2, z: 5, color: "#4f5a3a", at: "hung", once: true }
    ]
  },
  /* the wing's and corner towers' little rooms, two squares across */
  thwithdraw: {
    anchor: [{ id: "withdraw-chair", kind: "chair", label: "a high-backed chair with a cushion", at: "corner", w: 0.7, h: 0.7, z: 3.5, color: "#7a4a3a" }],
    groups: [{ id: "withdraw-table", kind: "nightstand", label: "a little table with a candle and a book", at: "wall", w: 0.6, h: 0.6, z: 2.3, color: C.mid, candle: true, optional: true }], storage: [], fill: []
  },
  thlady: {
    anchor: [{ id: "lady-chest", kind: "chest", label: "a chest of linen and gowns", at: "wall", w: 1, h: 0.6, z: 2, color: "#5e3e22" }],
    groups: [{ id: "lady-chair", kind: "chair", label: "a low cushioned chair by an embroidery basket", at: "corner", w: 0.6, h: 0.6, z: 2, color: C.mid, optional: true }], storage: [], fill: []
  },
  thlarder: {
    anchor: [{ id: "larder-shelves", kind: "shelves", label: "slate shelves of cheeses, butter crocks and pies", at: "wall", w: 1.5, h: 0.45, z: 6, color: "#6a4a2e" }],
    groups: [{ id: "larder-hams", kind: "pegs", label: "hams and strings of onions hung on hooks", at: "hung", w: 1, h: 0.2, z: 7, color: "#7a4a3a", optional: true }], storage: [], fill: []
  },
  thnurse: {
    anchor: [{ id: "nurse-bed", kind: "bed", label: "the nurse's narrow bed with a plain wool blanket", at: "wall", w: 0.9, h: 1.9, z: 2, color: "#c9b892", head: "wall" }],
    groups: [{ id: "thnurse-light", kind: "pegs", label: "a night candle in a tin sconce on the wall", at: "hung", w: 0.3, h: 0.2, z: 5, color: "#8a8a80", light: { kind: "candle", bright: 0, dim: 10, color: "#ffb95d", at: "mouth" } }, { id: "nurse-pegs", kind: "pegs", label: "a peg with the nurse's cloak", at: "hung", w: 0.7, h: 0.2, z: 5, color: "#4f5a3a", optional: true }], storage: [], fill: []
  },
  thpress: {
    anchor: [{ id: "press-shelves", kind: "shelves", label: "shelves of folded linen, sheets and blankets", at: "wall", w: 1.5, h: 0.45, z: 6, color: "#6a4a2e" }],
    groups: [{ id: "press-chest", kind: "chest", label: "a cedar chest of winter coverlets", at: "wall", w: 0.9, h: 0.5, z: 2, color: "#5e3e22", optional: true }], storage: [], fill: []
  },
  thmaid: {
    anchor: [{ id: "maid-pallet", kind: "pallet", label: "the maid's straw pallet with a wool blanket", at: "wall", w: 1.9, h: 0.9, z: 0.6, color: "#c8a85a" }],
    groups: [{ id: "thmaid-light", kind: "pegs", label: "a tallow candle in a tin sconce on the wall", at: "hung", w: 0.3, h: 0.2, z: 5, color: "#8a8a80", light: { kind: "candle", bright: 0, dim: 10, color: "#ffb95d", at: "mouth" } }, { id: "maid-chest", kind: "chest", label: "the maid's little chest", at: "corner", w: 0.7, h: 0.5, z: 2, color: "#5e3e22", optional: true }, { id: "maid-pegs", kind: "pegs", label: "a peg with an apron and a cloak", at: "hung", w: 0.7, h: 0.2, z: 5, color: "#4f5a3a", optional: true }], storage: [], fill: []
  },
  thstrong: {
    anchor: [{ id: "strong-box", kind: "chest", label: "an iron strongbox, chained to a ring in the wall", at: "wall", w: 1, h: 0.6, z: 2, color: "#3a3a3c" }],
    groups: [{ id: "strong-chest", kind: "chest", label: "an iron-bound chest of the household's plate", at: "corner", w: 0.8, h: 0.6, z: 2, color: "#5e3e22", optional: true }], storage: [], fill: []
  },
  thporter: {
    anchor: [{ id: "porter-pallet", kind: "pallet", label: "the porter's straw pallet with a wool blanket", at: "wall", w: 1.9, h: 0.9, z: 0.6, color: "#c8a85a", clearOf: [["trapdoor"], 0.07] /* (never over the pit's hatch) */ }],
    groups: [{ id: "thporter-light", kind: "pegs", label: "a tallow candle in a tin sconce on the wall", at: "hung", w: 0.3, h: 0.2, z: 5, color: "#8a8a80", light: { kind: "candle", bright: 0, dim: 10, color: "#ffb95d", at: "mouth" } }, { id: "porter-stool", kind: "stool", label: "the porter's stool", at: "corner", clearOf: [["trapdoor"], 0.07], w: 0.45, h: 0.45, z: 1.5, color: C.mid, optional: true }], storage: [], fill: []
  },
  /* the grand gate tower's chamber over its passage */
  thgate: {
    anchor: [{ id: "gate-rack", kind: "rack", label: "a rack of spears and a crossbow", at: "wall", w: 1.4, h: 0.4, z: 6, color: "#5b4129" }],
    groups: [{ id: "gate-pallet", kind: "pallet", label: "the watchman's straw pallet with a wool blanket", at: "wall", w: 1.9, h: 0.9, z: 0.6, color: "#c8a85a" },
      { id: "gate-bench", kind: "bench", label: "a bench for the watch", at: "wall", w: 1.4, h: 0.5, z: 1.8, color: "#8a5e38", optional: true },
      { id: "gate-brazier", kind: "brazier", label: "an iron brazier of coals", at: "free", w: 0.7, h: 0.7, z: 3, color: "#2e3033", glow: "#ff8a20", optional: true, light: { kind: "hearth", bright: 5, dim: 15, color: "#ff8a20", at: "mouth" } }],
    storage: [], fill: [{ kind: "barrel", label: "a barrel of water against fire", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", once: true }]
  },
  /* the yard's lean-tos: the stable and the byre (two, three or four stalls by means), the brewhouse, the bakehouse */
  thstable: {
    anchor: [{ id: "stall-1", kind: "stall", label: "a horse stall with straw and a manger", at: "wall", w: 1.25, h: 1.85, z: 4.5, color: "#7b5634", want: { door: "away", corner: true } }],
    groups: [
      { id: "stall-2", kind: "stall", label: "a horse stall with straw and a manger", at: "wall", w: 1.25, h: 1.85, z: 4.5, color: "#7b5634", want: { near: ["stall-1", 0.1] } },
      { id: "stall-3", kind: "stall", label: "a horse stall with straw and a manger", at: "wall", w: 1.25, h: 1.85, z: 4.5, color: "#7b5634", want: { near: ["stall-2", 0.1] }, means: ["comfortable", "grand"] },
      { id: "stall-4", kind: "stall", label: "a horse stall with straw and a manger", at: "wall", w: 1.25, h: 1.85, z: 4.5, color: "#7b5634", want: { near: ["stall-3", 0.1] }, means: ["grand"] }
    ],
    storage: [
      { id: "groom-pallet", kind: "pallet", label: "the groom's straw pallet with a wool blanket", at: "wall", w: 1.9, h: 0.9, z: 0.6, color: "#c8a85a" },
      { id: "stable-tack", kind: "pegs", label: "pegs hung with saddles, bridles and harness", at: "hung", w: 1.2, h: 0.2, z: 5.5, color: "#5b4129", optional: true },
      { id: "stable-bin", kind: "bin", label: "a feed bin of oats", at: "wall", w: 1, h: 0.7, z: 3, color: "#7a5a3a", optional: true },
      { id: "stable-hay", kind: "hay", label: "a heap of hay", at: "corner", w: 1, h: 0.9, z: 3, color: "#c8a85a", optional: true }
    ],
    fill: [{ kind: "bucket", label: "a water bucket", w: 0.6, h: 0.6, z: 2, color: "#7a6a50", at: "wall" }]
  },
  thbyre: {
    anchor: [{ id: "byre-stall-1", kind: "stall", label: "a cow stall with straw, a tether rail and a hay rack", at: "wall", w: 1.25, h: 1.85, z: 4, color: "#7b5634", want: { door: "away", corner: true } }],
    groups: [
      { id: "byre-stall-2", kind: "stall", label: "a cow stall with straw, a tether rail and a hay rack", at: "wall", w: 1.25, h: 1.85, z: 4, color: "#7b5634", want: { near: ["byre-stall-1", 0.1] } },
      { id: "byre-stall-3", kind: "stall", label: "a cow stall with straw, a tether rail and a hay rack", at: "wall", w: 1.25, h: 1.85, z: 4, color: "#7b5634", want: { near: ["byre-stall-2", 0.1] }, means: ["comfortable", "grand"] },
      { id: "byre-stall-4", kind: "stall", label: "a cow stall with straw, a tether rail and a hay rack", at: "wall", w: 1.25, h: 1.85, z: 4, color: "#7b5634", want: { near: ["byre-stall-3", 0.1] }, means: ["grand"] }
    ],
    storage: [
      { id: "byre-hay", kind: "hay", label: "a heap of hay for the cattle", at: "corner", w: 1, h: 0.9, z: 4, color: "#c8a85a", optional: true },
      { id: "byre-bin", kind: "bin", label: "a feed bin of bran and chopped turnip", at: "wall", w: 1, h: 0.7, z: 3, color: "#7a5a3a", optional: true },
      { id: "byre-pegs", kind: "pegs", label: "pegs with halters, a yoke and a hay fork", at: "hung", w: 1.1, h: 0.2, z: 5, color: "#5b4129", optional: true }
    ],
    fill: [{ kind: "bucket", label: "a milking pail and a stool", w: 0.7, h: 0.6, z: 2, color: "#7a6a50", at: "wall" }]
  },
  thbrew: {
    anchor: [{ id: "brew-copper", kind: "cauldron", label: "a great copper pan of steaming wort for brewing, set in a square brick furnace with a small stoke hole", at: "wall", w: 1.3, h: 1.3, z: 3.5, color: "#8a5a30", want: { door: "away" } }],
    groups: [{ id: "brew-tun", kind: "barrel", label: "a wide wooden mash tun", at: "wall", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", want: { near: ["brew-copper", 0.5] }, optional: true }],
    storage: [
      { id: "brew-casks", kind: "casks", label: "a rack of ale casks", at: "wall", w: 1.3, h: 0.8, z: 3.5, color: "#6b4a2b", optional: true },
      { id: "brew-cooler", kind: "trough", label: "a shallow wooden cooling trough for the wort", at: "wall", w: 1.5, h: 0.65, z: 2.2, color: "#7a5a3a", optional: true }
    ],
    fill: [{ kind: "sack", label: "a sack of malted barley", w: 0.8, h: 0.7, z: 2, color: "#b49a6a", at: "wall" }, { kind: "bucket", label: "a ladle and a wooden bucket", w: 0.6, h: 0.6, z: 2, color: "#7a6a50", at: "wall", once: true }]
  },
  thbake: {
    anchor: [{ id: "bake-oven", kind: "oven", label: "a domed stone bread oven, its fire glowing", at: "wall", w: 1.8, h: 1.4, z: 5, color: C.brick, want: { door: "away", corner: true }, glow: "#ff6a10", light: { kind: "hearth", bright: 10, dim: 20, color: "#ff8a20", at: "mouth" } }],
    /* (out on the floor of the comfortable keep's big bakehouse, five squares each way; along a wall of the grand one's, four) */
    groups: [{ id: "bake-table", kind: "table", label: "a floured kneading table with loaves waiting on it", at: "free", w: 1.8, h: 0.9, z: 2.5, color: "#8a5e38", surface: "round loaves of dough and a scraper", means: ["comfortable"] },
      { id: "bake-table", kind: "table", label: "a floured kneading table with loaves waiting on it", at: "wall", w: 1.5, h: 0.7, z: 2.5, color: "#8a5e38", surface: "round loaves of dough and a scraper", means: ["grand"] }],
    storage: [
      { id: "bake-bin", kind: "bin", label: "an open flour bin", at: "wall", w: 1, h: 0.65, z: 3, color: "#8a6a44", optional: true },
      { id: "bake-shelves", kind: "shelves", label: "a rack of cooling loaves", at: "wall", w: 1.3, h: 0.45, z: 6, color: "#6a4a2e", optional: true },
      { id: "bake-faggots", kind: "woodbox", label: "a stack of faggots for the oven", at: "wall", w: 1, h: 0.6, z: 2.5, color: "#6e5034", optional: true }
    ],
    fill: [{ kind: "sack", label: "sacks of flour", w: 0.9, h: 0.7, z: 2, color: "#d8d0b8", at: "wall" }]
  },
  kennels: {
    anchor: [
      { id: "pen-1", kind: "kennel", label: "a dog pen of wooden rails, straw on its floor, two hounds in it", at: "wall", w: 2, h: 1.6, z: 3, color: "#7a5a38", want: { door: "away" } }
    ],
    groups: [
      { id: "pen-2", kind: "kennel", label: "a dog pen of wooden rails, a hound asleep on the straw", at: "wall", w: 2, h: 1.6, z: 3, color: "#7a5a38", want: { near: ["pen-1", 0.4] } },
      { id: "pen-3", kind: "kennel", label: "a dog pen of wooden rails, straw on its floor", at: "wall", w: 2, h: 1.6, z: 3, color: "#7a5a38", want: { near: ["pen-2", 0.4] }, optional: true }
    ],
    storage: [
      { id: "kennel-straw", kind: "hay", label: "a heap of clean straw", at: "corner", w: 1.2, h: 1.2, z: 3, color: "#c8b070" },
      { id: "kennel-feed", kind: "bin", label: "a feed bin of oats and scraps", at: "wall", w: 1.2, h: 0.8, z: 3, color: "#8a6a44" },
      { id: "kennel-pegs", kind: "pegs", label: "pegs hung with leashes and collars", at: "hung", w: 1.2, h: 0.2, z: 5, color: "#4f3a2a" }
    ],
    fill: [
      { kind: "bucket", label: "a water bucket", w: 0.6, h: 0.6, z: 2, color: "#7a6a50" }
    ]
  },
  cellguard: {
    anchor: [
      { id: "cg-table", kind: "table", label: "the guard's small table", at: "wall", w: 1.2, h: 0.8, z: 2.5, color: "#8a5e38", want: { door: "away" }, surface: "a ledger of the prisoners and a mug" }
    ],
    groups: [
      { id: "cg-lantern", kind: "lantern", label: "the guard's lantern hung on an iron bracket on the wall", at: "hung", w: 0.4, h: 0.2, z: 6.5, color: "#2e2e30", want: { near: ["cg-table", 1.5] }, light: { kind: "lantern", bright: 15, dim: 30, color: "#ffc070", at: "mouth" } }
    ],
    storage: [
      { id: "cg-keys", kind: "pegs", label: "a ring of keys on an iron hook", at: "hung", w: 0.4, h: 0.2, z: 5, color: "#4a4a4e", want: { far: ["cg-lantern", 1] } },
      { id: "cg-stool", kind: "stool", label: "the guard's stool", at: "free", w: 0.5, h: 0.5, z: 1.5, color: C.mid, want: { near: ["cg-table", 1] } }
    ],
    fill: [
      { kind: "bucket", label: "a bucket of water and a ladle", w: 0.6, h: 0.6, z: 2, color: "#7a6a50", once: true }
    ]
  },
  cell: {
    anchor: [
      { id: "cell-straw", kind: "straw", label: "a straw pallet on the floor", at: "wall", w: 1.4, h: 0.7, z: 0.3, color: "#c8a85a", want: { door: "away" } }
    ],
    groups: [],
    storage: [
      { id: "cell-ring", kind: "ring", label: "an iron ring set in the wall, a short chain hanging from it", at: "hung", w: 0.3, h: 0.2, z: 3, color: "#4a4a4e" },
      { id: "cell-bucket", kind: "bucket", label: "a wooden slop bucket", at: "corner", w: 0.5, h: 0.5, z: 1.5, color: "#6e5034", want: { far: ["cell-straw", 0.3] } }
    ],
    fill: []
  },
  strongroom: {
    anchor: [
      { id: "sr-chest", kind: "chest", label: "an iron-bound chest, padlocked", at: "wall", w: 1.1, h: 0.7, z: 2, color: "#4e3a26", want: { door: "away" } }
    ],
    groups: [
      { id: "sr-chest-2", kind: "chest", label: "a second iron-bound chest, padlocked", at: "wall", w: 1.1, h: 0.7, z: 2, color: "#4e3a26", want: { near: ["sr-chest", 1.5] } }
    ],
    storage: [
      { id: "sr-arms", kind: "rack", label: "a rack of spare arms: swords, spears and crossbows", at: "wall", w: 1.8, h: 0.5, z: 6, color: "#5b4129", want: { far: ["sr-chest", 0.5] } }
    ],
    fill: [
      { kind: "chest", label: "a strongbox of the garrison's pay", w: 0.7, h: 0.5, z: 1.5, color: "#4e3a26", at: "wall", once: true },
      { kind: "crate", label: "a crate of spare mail shirts", w: 0.9, h: 0.8, z: 2.5, color: "#8a6a44", once: true },
      { kind: "barrel", label: "a barrel of crossbow bolts", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", once: true }
    ]
  },
  /* Fable review 3: an inn's second store keeps its drink (casks of ale, a rack of wine) */
  alestore: {
    anchor: [
      { id: "as-casks", kind: "casks", label: "a rack of ale casks lying on their sides, one tapped", at: "wall", w: 3, h: 1.1, z: 3.5, color: "#6b4a2b", want: { door: "away", window: "away" }, optional: true },
      { id: "as-casks-2", kind: "casks", label: "two ale casks lying on their sides on a rack, one tapped", at: "wall", w: 2, h: 1, z: 3.5, color: "#6b4a2b", want: { door: "away", window: "away" }, unless: "as-casks" }
    ],
    groups: [],
    storage: [
      { id: "as-wine", kind: "rack", label: "a wine rack of dusty bottles", at: "wall", w: 1.4, h: 0.5, z: 5, color: "#5b4129", optional: true }
    ],
    fill: [
      { kind: "barrel", label: "a barrel of ale", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" },
      { kind: "barrel", label: "a small cask of wine", w: 0.7, h: 0.7, z: 2.5, color: "#5e3a26" },
      { kind: "crate", label: "a crate of clay jugs and tankards", w: 0.8, h: 0.8, z: 2, color: "#8a6a44" }
    ]
  },
  mealstore: {
    anchor: [
      { id: "ms-bin", kind: "bin", label: "a big bin of ground meal", at: "wall", w: 2.4, h: 1, z: 3.5, color: "#7a5a3a", want: { door: "away" } }
    ],
    groups: [],
    storage: [
      { id: "ms-sacks", kind: "sack", label: "filled sacks of flour, tied and stacked", at: "wall", w: 1.8, h: 0.9, z: 2.5, color: "#d8cfb8" },
      { id: "ms-scales", kind: "rack", label: "a beam scale with its weights", at: "wall", w: 1.2, h: 0.5, z: 5, color: "#5b4129" }
    ],
    fill: [
      { kind: "sack", label: "sacks of flour", w: 1.0, h: 0.8, z: 2, color: "#d8cfb8" },
      { kind: "sack", label: "a pile of empty folded sacks", w: 1.0, h: 0.8, z: 1, color: "#b49a6a" },
      { kind: "barrel", label: "a barrel of bran", w: 0.8, h: 0.8, z: 3, color: "#7a5a3a" },
      { kind: "crate", label: "a crate of sack ties and twine", w: 0.8, h: 0.8, z: 2, color: "#8a6a44" }
    ]
  },
  sackstore: {
    anchor: [
      { id: "ss-sacks", kind: "sack", label: "sacks of grain waiting to be ground, stacked high", at: "wall", w: 2.4, h: 1, z: 3, color: "#b09a70", want: { door: "away" } }
    ],
    groups: [],
    storage: [
      { id: "ss-empty", kind: "sack", label: "bundles of empty sacks", at: "wall", w: 1.4, h: 0.8, z: 1.5, color: "#b49a6a" },
      { id: "ss-barrow", kind: "barrow", label: "a sack barrow", at: "wall", w: 0.8, h: 1.4, z: 2.5, color: "#7a5a3a" }
    ],
    fill: [
      { kind: "sack", label: "sacks of grain", w: 1.0, h: 0.8, z: 2, color: "#b09a70" },
      { kind: "crate", label: "a crate of sack ties and twine", w: 0.8, h: 0.8, z: 2, color: "#8a6a44" }
    ]
  },
  linenstore: {
    anchor: [
      { id: "ls-shelves", kind: "shelves", label: "shelves stacked with sheets and blankets", at: "wall", w: 2.2, h: 0.5, z: 6.5, color: "#6a4a2e", want: { window: "away", door: "away" }, surface: "folded sheets, blankets and pillows" }
    ],
    groups: [],
    storage: [
      { id: "ls-trunk", kind: "chest", label: "an old travelling trunk", at: "wall", w: 1.2, h: 0.7, z: 2.2, color: "#5e3e22" }
    ],
    fill: [
      { kind: "chest", label: "a chest of linens", w: 1.0, h: 0.6, z: 2, color: "#5e3e22", at: "wall" },
      { kind: "rug", label: "a rolled-up rug", w: 1.6, h: 0.5, z: 0.6, color: "#7a4a3a", at: "wall" },
      { kind: "chair", label: "a broken chair put away", w: 0.6, h: 0.6, z: 2.5, color: C.mid },
      { kind: "crate", label: "a crate of old things", w: 0.8, h: 0.8, z: 2, color: "#8a6a44" }
    ]
  },
  /* 0.8.3 (Fable review 10: a top floor that copied the upper one's box rooms): a family's garret lofts, each a kind of its own and each
     thing in it once */
  garret: {
    anchor: [
      { id: "gr-racks", kind: "shelves", label: "slatted racks of apples and pears laid out to keep", at: "wall", w: 2.4, h: 0.7, z: 4, color: "#7a5a36", want: { window: "away", door: "away" }, surface: "rows of apples and pears" }
    ],
    groups: [],
    storage: [
      { id: "gr-seed", kind: "sack", label: "sacks of seed corn and beans for next year", at: "wall", w: 1.6, h: 0.8, z: 2, color: "#b49a6a" },
      { id: "gr-bin", kind: "bin", label: "a lidded bin of oatmeal, safe from mice", at: "wall", w: 1.2, h: 0.7, z: 2.5, color: "#7a5a3a", optional: true }
    ],
    fill: [
      { kind: "crate", label: "a crate of onions", w: 0.8, h: 0.8, z: 2, color: "#8a6a44", once: true },
      { kind: "barrel", label: "a barrel of salted beans", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", once: true },
      { kind: "bucket", label: "a basket of walnuts", w: 0.7, h: 0.7, z: 1.5, color: "#a08a60", once: true },
      /* 0.8.3 sweep: a big garret's walls stood bare; more of what a garret keeps along them */
      { kind: "shelves", label: "a slatted rack of keeping apples", w: 1.6, h: 0.6, z: 3.5, color: "#7a5a36", at: "wall" }
    ]
  },
  dryloft: {
    anchor: [
      { id: "dl-rack", kind: "rack", label: "a drying rack strung with bunches of herbs, hops and onions", at: "wall", w: 2.2, h: 0.6, z: 5, color: "#6a5a3a", want: { window: "away" } }
    ],
    groups: [],
    storage: [
      { id: "dl-wool", kind: "bales", label: "bundles of fleece waiting to be carded", at: "wall", w: 1.4, h: 0.9, z: 2.5, color: "#d8cfb8" },
      { id: "dl-wheel", kind: "wheel", label: "a spare spinning wheel put up for the summer", at: "wall", w: 1.0, h: 0.8, z: 3, color: "#6a4a2c", optional: true, want: { door: "away" } }   /* 0.8.3 (Fable review 17: put by the door, it was painted across the door square) */
    ],
    fill: [
      { kind: "chest", label: "a chest of carded wool", w: 1.0, h: 0.6, z: 2, color: "#5e3e22", at: "wall", once: true },
      { kind: "bucket", label: "a basket of dried peas", w: 0.7, h: 0.7, z: 1.5, color: "#a08a60", once: true },
      { kind: "rack", label: "a line of drying hops and herbs on a pole frame", w: 1.6, h: 0.5, z: 4.5, color: "#6a5a3a", at: "wall" }
    ]
  },
  lumber: {
    anchor: [
      { id: "lb-trunks", kind: "chest", label: "a stack of old travelling trunks", at: "wall", w: 1.4, h: 0.8, z: 3, color: "#5e3e22", want: { door: "away" } }
    ],
    groups: [],
    storage: [
      { id: "lb-bedstead", kind: "rack", label: "a spare bedstead taken apart and leaned against the wall", at: "wall", w: 2, h: 0.4, z: 3, color: "#7a5a3a", optional: true },
      { id: "lb-cradle", kind: "crate", label: "an old wooden cradle with a folded blanket in it", at: "wall", w: 1.0, h: 0.7, z: 2, color: "#7a5636", optional: true }
    ],
    fill: [
      { kind: "chair", label: "a broken chair put away", w: 0.6, h: 0.6, z: 2.5, color: C.mid, once: true },
      { kind: "crate", label: "a crate of old things", w: 0.8, h: 0.8, z: 2, color: "#8a6a44", once: true },
      { kind: "rug", label: "a rolled-up rug", w: 1.6, h: 0.5, z: 0.6, color: "#7a4a3a", at: "wall", once: true },
      { kind: "chest", label: "old boxes and a trunk stacked against the wall", w: 1.2, h: 0.7, z: 2.5, color: "#5e3e22", at: "wall" }
    ]
  },
  /* 0.8.3: a comfortable house's maid sleeps in its garret, one cot (two in a grand house) */
  maid: {
    anchor: [
      { id: "maid-cot", kind: "bed", label: "a narrow cot with a wool blanket", at: "wall", w: 1, h: 2, z: 1.8, color: "#bfb08a", head: "wall", want: { window: "away", door: "away" } }
    ],
    groups: [
      { id: "maid-cot-2", kind: "bed", label: "a second narrow cot", at: "wall", w: 1, h: 2, z: 1.8, color: "#bfb08a", head: "wall", want: { far: ["maid-cot", 0.6] }, optional: true, means: ["grand"] },
      FLUE
    ],
    storage: [
      { id: "maid-light", kind: "pegs", label: "a tallow candle in a tin sconce on the wall", at: "hung", w: 0.3, h: 0.2, z: 5, color: "#8a8a80", light: { kind: "candle", bright: 0, dim: 10, color: "#ffb95d", at: "mouth" } },
      { id: "maid-box", kind: "chest", label: "a small box of the maid's own things", at: "wall", w: 0.9, h: 0.55, z: 2, color: "#5e3e22" },
      { id: "maid-pegs", kind: "pegs", label: "pegs with an apron and a work dress", at: "hung", w: 1.0, h: 0.2, z: 5, color: "#4f5a3a" },
      { id: "maid-wash", kind: "washstand", label: "a plain washstand", at: "wall", w: 0.8, h: 0.6, z: 3, color: "#7a5a3a", want: { window: "under" }, surface: "a chipped basin and a jug", optional: true }
    ],
    fill: [
      { kind: "stool", label: "a stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid, once: true },
      { kind: "crate", label: "a crate of apples put up for the winter", w: 0.8, h: 0.8, z: 2, color: "#8a6a44", once: true, kinds: ["house", "farm", "mill", "smithy", "shop", "tavern", "temple"] },
      { kind: "sack", label: "a bundle of the house's spare linen", w: 0.9, h: 0.7, z: 1.5, color: "#d8cfb8", at: "wall" },
      { kind: "pegs", label: "a row of plain wooden pegs with a shawl on one", at: "hung", w: 1.4, h: 0.2, z: 5, color: "#5b4a34", kinds: ["manor"] }
    ]
  },
  /* Fable review 2: a family's big upstairs room sleeps the children, three or four small beds */
  children: {
    anchor: [
      { id: "kid-bed-1", kind: "bed", sleeps: 2, label: "a small bed with a patched quilt", at: "wall", w: 1, h: 1.8, z: 2, color: "#a8865a", head: "wall", want: { window: "away", door: "away" } }
    ],
    groups: [
      { id: "kid-bed-2", kind: "bed", sleeps: 2, label: "a small bed with a patched quilt", at: "wall", w: 1, h: 1.8, z: 2, color: "#a8865a", head: "wall", want: { far: ["kid-bed-1", 0.6] } },
      { id: "kid-bed-3", kind: "bed", sleeps: 2, label: "a small bed with a patched quilt", at: "wall", w: 1, h: 1.8, z: 2, color: "#a8865a", head: "wall", want: { far: ["kid-bed-2", 0.6] }, optional: true },
      { id: "kid-bed-4", kind: "bed", sleeps: 2, label: "a small bed with a patched quilt", at: "wall", w: 1, h: 1.8, z: 2, color: "#a8865a", head: "wall", want: { far: ["kid-bed-3", 0.6] }, optional: true },
      FLUE
    ],
    storage: [
      /* Fable review 9, review 10 (the candle went with a washstand or toy chest that didn't fit): a candle in a tin sconce on the wall, first */
      { id: "kid-light", kind: "pegs", label: "a night candle in a tin sconce, high on the wall", at: "hung", w: 0.3, h: 0.2, z: 5, color: "#8a8a80", light: { kind: "candle", bright: 0, dim: 10, color: "#ffb95d", at: "mouth" } },
      { id: "kid-toys", kind: "chest", label: "a toy chest, a wooden horse and a rag doll on its lid", at: "wall", w: 1, h: 0.6, z: 2, color: "#7a5636" },
      { id: "kid-wash", kind: "table", label: "a washstand with a jug and basin", at: "wall", w: 0.8, h: 0.5, z: 3, color: "#7a5636", optional: true },
      { id: "kid-pegs", kind: "pegs", label: "wall pegs with small coats and caps", at: "hung", w: 1.2, h: 0.2, z: 4, color: "#4f5a3a", optional: true }
    ],
    fill: [
      { kind: "stool", label: "a stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid },
      { kind: "rug", label: "a braided rag rug", w: 1.4, h: 1, z: 0.1, color: "#8a6a5a" }
    ]
  },
  servants: {
    anchor: [
      { id: "cot-1", kind: "bed", label: "a narrow servant's cot", at: "wall", w: 1, h: 2, z: 1.8, color: "#bfb08a", head: "wall", want: { window: "away", door: "away" } }
    ],
    groups: [
      { id: "cot-2", kind: "bed", label: "a narrow servant's cot", at: "wall", w: 1, h: 2, z: 1.8, color: "#bfb08a", head: "wall", want: { far: ["cot-1", 0.6] } },
      { id: "cot-3", kind: "bed", label: "a narrow servant's cot", at: "wall", w: 1, h: 2, z: 1.8, color: "#bfb08a", head: "wall", want: { far: ["cot-2", 0.6] }, optional: true },
      /* Fable review 2 (a grand house of eight bedrooms kept by three servants): as many cots as the room takes */
      { id: "cot-4", kind: "bed", label: "a narrow servant's cot", at: "wall", w: 1, h: 2, z: 1.8, color: "#bfb08a", head: "wall", want: { far: ["cot-3", 0.6] }, optional: true },
      { id: "cot-5", kind: "bed", label: "a narrow servant's cot", at: "wall", w: 1, h: 2, z: 1.8, color: "#bfb08a", head: "wall", want: { far: ["cot-4", 0.6] }, optional: true },
      { id: "cot-6", kind: "bed", label: "a narrow servant's cot", at: "wall", w: 1, h: 2, z: 1.8, color: "#bfb08a", head: "wall", want: { far: ["cot-5", 0.6] }, optional: true }
    ],
    storage: [
      /* Fable review 9, review 10 (the candle went with a washstand or toy chest that didn't fit): a candle in a tin sconce on the wall, first */
      { id: "sv-light", kind: "pegs", label: "a tallow candle in a tin sconce on the wall", at: "hung", w: 0.3, h: 0.2, z: 5, color: "#8a8a80", light: { kind: "candle", bright: 0, dim: 10, color: "#ffb95d", at: "mouth" } },
      { id: "sv-chest", kind: "chest", label: "a shared chest of plain clothes", at: "wall", w: 1, h: 0.6, z: 2, color: "#5e3e22" },
      { id: "sv-pegs", kind: "pegs", label: "pegs with aprons and livery coats", at: "hung", w: 1.4, h: 0.2, z: 5, color: "#4f5a3a", means: ["comfortable", "grand"], kinds: ["manor", "house"] },
      /* Fable review 8: an inn's maids wear aprons and caps, not a manor's livery */
      { id: "sv-pegs", kind: "pegs", label: "pegs with aprons, caps and work dresses", at: "hung", w: 1.4, h: 0.2, z: 5, color: "#4f5a3a", means: ["comfortable", "grand"], kinds: ["inn"] },
      /* Fable review 7: no livery at a humble roadside inn */
      { id: "sv-pegs", kind: "pegs", label: "pegs with aprons and plain work dresses", at: "hung", w: 1.4, h: 0.2, z: 5, color: "#4f5a3a", means: ["humble"] },
      { id: "sv-wash", kind: "washstand", label: "a plain washstand", at: "wall", w: 0.8, h: 0.6, z: 3, color: "#7a5a3a", want: { window: "under" }, surface: "a chipped basin and a jug" }
    ],
    fill: [
      /* Fable review 7 (three stools in a farmhands' room): one stool, a bench and a shelf */
      { kind: "stool", label: "a stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid, once: true },
      { kind: "bucket", label: "a basket of mending", w: 0.7, h: 0.7, z: 2, color: "#a08a60", once: true },
      { kind: "bench", label: "a plain bench along the wall", w: 1.4, h: 0.5, z: 1.5, color: C.mid, at: "wall", once: true },
      { kind: "shelves", label: "a plain shelf of a few belongings", w: 1.2, h: 0.4, z: 5, color: "#5e3e22", at: "wall", once: true },
      /* 0.20.0: a manor's long servants' room keeps no bare wall */
      { kind: "pegs", label: "a row of plain wooden pegs with a cloak or two", at: "hung", w: 1.4, h: 0.2, z: 5, color: "#5b4a34", kinds: ["manor"] }
    ]
  },
  captain: {
    anchor: [
      { id: "bed", kind: "bed", sleeps: 2, label: "a sturdy bed with a wool blanket", at: "wall", w: 1.3, h: 2, z: 2, color: "#a89a72", head: "wall", group: "sleep", want: { window: "away", door: "away" } }
    ],
    groups: [
      { id: "chest", kind: "chest", label: "an iron-bound chest at the foot of the bed", at: "foot", of: "bed", w: 1.0, h: 0.65, z: 2, color: "#5e3e22", group: "sleep" },
      /* Fable review 4: the captain's room has its own warmth */
      /* 0.8.1 (Fable review 2 of the bunk rows: a large grand tower slept no more than a medium one, its bunk room's walls taken by the
         flights): a grand garrison's sergeants sleep by their captain, in a two-tier bunk of their own */
      { id: "cap-sergeants", kind: "bunk", label: "the sergeants' two-tier bunk", at: "wall", optional: true, means: ["grand"], w: 1.1, h: 2, z: 5, color: "#7b5634", head: "wall", inset: 0.05, footlocker: FOOTLOCKER, want: { window: "away", far: ["bed", 1.5] } },
      { id: "cap-brazier", kind: "brazier", label: "a small iron brazier of coals", at: "free", optional: true, clearOf: [["bunk", "chest"], 1], w: 0.7, h: 0.7, z: 3, color: "#2e3033", want: { door: "away", far: ["bed", 1] }, glow: "#ff8a20" }
    ],
    storage: [
      { id: "cap-desk", kind: "desk", label: "a desk with a chair, maps of the roads pinned over it", at: "wall", w: 1.4, h: 0.8, z: 2.5, color: "#7a5434", chairs: 1, want: { window: "under", far: ["bed", 1] }, surface: "a map, the watch roster, an inkwell and a candle", candle: true },
      { id: "cap-stand", kind: "statue", label: "a stand with the captain's armour", at: "corner", w: 0.8, h: 0.8, z: 6, color: "#7d7f84" },
      { id: "cap-rack", kind: "rack", label: "a rack with a sword and a crossbow", at: "wall", w: 1.2, h: 0.4, z: 5, color: "#5b4129", optional: true }
    ],
    fill: [
      { kind: "chest", label: "a strongbox for the watch's pay", w: 0.7, h: 0.5, z: 1.5, color: "#5e3e22", at: "wall", once: true },
      { kind: "stool", label: "a stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid },
      { kind: "pegs", label: "wall pegs with the captain's cloak and a spare belt", w: 1.2, h: 0.2, z: 5, color: "#4f5a3a", at: "hung" },
      { kind: "chest", label: "a small chest of the captain's own things", w: 0.8, h: 0.5, z: 1.5, color: "#5e3e22", at: "wall", once: true },
      { kind: "shelves", label: "a shelf of ledgers and the watch's orders", w: 1.2, h: 0.4, z: 5, color: "#6e4e30", at: "wall", once: true }
    ]
  },
  guestroom: {
    anchor: [
      ...ON_STACK({ ...FLUE, id: "guest-fire", kinds: ["inn"] }),   /* 0.20.0: a rich inn's best rooms are heated, each over a fire below */
      { id: "bed", kind: "bed", label: "a guest bed with a straw mattress and a wool blanket", at: "wall", w: 1.3, h: 2, z: 2, color: "#c9b892", head: "wall", group: "sleep", want: { window: "away", door: "away" }, means: ["humble", "comfortable"] },
      { id: "bed", kind: "bed", label: "a wide guest bed with a feather mattress and a quilt", at: "wall", w: 1.6, h: 2, z: 2, color: "#c9b892", head: "wall", group: "sleep", want: { window: "away", door: "away" }, means: ["grand"] }
    ],
    groups: [
      { id: "nightstand", kind: "nightstand", label: "a small bedside table", at: "wall", w: 0.6, h: 0.6, z: 2.3, color: C.mid, group: "sleep", want: { beside: ["bed", "head"] }, candle: true },
      /* (fourth review: the pot and the washstand missing at random): first of all a sleeper needs, at an inn */
      INN_POT("g-pot"), INN_WASH("washstand", "a washstand"),
      /* 0.20.0 (second review: a rich inn's rooms were cold, and furnished as a poor one's): a brazier where no stack rises, an armchair and a rug */
      { id: "g-brazier", kind: "brazier", label: "a small iron brazier of glowing coals on three legs", at: "free", unless: "guest-fire", optional: true, kinds: ["inn"], means: ["comfortable", "grand"], clearOf: [["bed", "chest"], 0.9], w: 0.7, h: 0.7, z: 3, color: "#2e3033", want: { door: "away", far: ["bed", 1] }, glow: "#ff8a20" },
      /* (fifth review: it stood by the door, the fire alone in the floor): drawn up to the warmth */
      ...["guest-fire", "g-brazier"].map((id, i) => ({ id: "g-armchair", kind: "chair", label: "an upholstered armchair by the warmth", at: "free", w: 0.8, h: 0.8, z: 3.5, color: "#7a4a3a", want: { near: [id, 1] }, within: [id, 1.1], offDoors: true, optional: true, kinds: ["inn"], means: ["grand"], ...(i ? { unless: "g-armchair" } : {}) })),
      { id: "g-armchair", unless: "g-armchair", kind: "chair", label: "an upholstered armchair", at: "wall", w: 0.8, h: 0.8, z: 3.5, color: "#7a4a3a", want: { window: "under", far: ["bed", 0.8] }, offDoors: true, optional: true, kinds: ["inn"], means: ["grand"] }
    ],
    storage: [
      /* Fable review 4 (a busier inn slept fewer guests than a roadside one): a second bed in every guest room it fits, at every means */
      { id: "g-bed-2", kind: "bed", label: "a second narrow bed for a travelling companion", at: "wall", w: 1, h: 2, z: 2, color: "#c9b892", head: "wall", want: { far: ["bed", 0.6] }, optional: true, means: ["humble", "comfortable"] },
      { id: "g-bed-2", kind: "bed", label: "a narrow truckle bed for a servant or companion", at: "wall", w: 1, h: 2, z: 2, color: "#c9b892", head: "wall", want: { far: ["bed", 0.6] }, optional: true, means: ["grand"] },
      { id: "g-rug", kind: "rug", label: "a woven rug beside the bed", at: "free", w: 1.6, h: 1, z: 0.05, color: "#7a3b34", want: { mouth: ["bed", 0.3, 1] }, clearOf: [[["hearth", "brazier"], 0.9], [["bed"], 0.1]], optional: true, kinds: ["inn"], means: ["grand"] },   /* (fifth review: under the second bed) */
      { id: "washstand", kind: "washstand", label: "a washstand", at: "wall", w: 0.9, h: 0.6, z: 3, color: "#7a5a3a", want: { window: "under" }, surface: "a basin, a jug and a towel", unless: "washstand" },
      { id: "luggage", kind: "chest", label: "a luggage rack with a traveller's pack", at: "wall", w: 1, h: 0.6, z: 2, color: "#5e3e22", want: { near: ["door", 2.5] } },
      { id: "pegs", kind: "pegs", label: "wall pegs for cloaks", at: "hung", w: 1.2, h: 0.2, z: 5, color: "#4f5a3a", want: { near: ["door", 2] }, clearOf: [["brazier", "hearth"], 1] },
      { id: "g-light", kind: "pegs", label: "a tallow candle in a tin sconce on the wall", at: "hung", w: 0.3, h: 0.2, z: 5, color: "#8a8a80", light: { kind: "candle", bright: 0, dim: 10, color: "#ffb95d", at: "mouth" }, ifDark: true, kinds: ["inn"], clearOf: [["hearth", "nightstand"], 0.8], means: ["humble", "comfortable"] },
      { id: "g-light", kind: "pegs", label: "a wax candle in a brass sconce on the wall", at: "hung", w: 0.3, h: 0.2, z: 5, color: "#b08a3a", light: { kind: "candle", bright: 0, dim: 10, color: "#ffb95d", at: "mouth" }, ifDark: true, kinds: ["inn"], clearOf: [["hearth", "nightstand"], 0.8], means: ["grand"] },
    ],
    fill: [
      { kind: "chair", label: "a chair", w: 0.6, h: 0.6, z: 2.5, color: C.mid, once: true },
      { kind: "stool", label: "a stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid, once: true },   /* Fable review 7: not a room of stools */
      { kind: "bucket", label: "a chamber pot under a cloth", w: 0.5, h: 0.5, z: 1, color: "#7a6a50", once: true, kinds: ["house", "manor", "farm", "mill", "smithy", "shop", "tavern", "temple", "castle", "keep"] },
      { kind: "chest", label: "a small wooden trunk for a guest's things", w: 1.0, h: 0.5, z: 2, color: C.mid, at: "wall" }
    ]
  },
  masterbed: {
    anchor: [
      { ...MASTER_FLUE, centreFlue: true, kinds: ["manor"] },   /* 0.20.0 (fourth review: the fire stood beside its stack) */
      /* Fable review 2 (no fire on any manor's upper floor): the master bedchamber's own fireplace, its chimney through the roof */
      /* 0.8.4 (V82-4: its own stack started upstairs with nothing under it, in 53 of 108 manors right over a door or window below): on the
         stack a ground-floor fire already sends up past the room (floors.mjs picks the master bedchamber over one where it can), sharing
         that flue; its own stack only where no stack rises past the room */
      { ...MASTER_FLUE, unless: "master-flue" },
      { id: "master-hearth", unless: "master-flue", kind: "hearth", label: "a carved stone fireplace, a fire laid in the grate", at: "wall", w: 1.8, h: 0.7, z: 4.5, color: C.stone, want: { outside: true, window: "away", door: "away", centred: true }, glow: "#ff8a20",
        chimney: { label: "the master bedchamber's chimney", w: 1.2, h: 0.8, z: 16, color: "#6b5a50" }, light: { kind: "hearth", bright: 10, dim: 20, color: "#ff8a20", at: "mouth" } },
      { id: "bed", kind: "bed", sleeps: 2, label: "a great curtained four-poster bed", at: "wall", w: 2, h: 2.3, z: 6, color: "#8a3b30", head: "wall", group: "sleep", want: { window: "away", door: "away" } }
    ],
    groups: [
      { id: "nightstand", kind: "nightstand", label: "a carved bedside table", at: "wall", w: 0.6, h: 0.6, z: 2.3, color: C.mid, group: "sleep", want: { beside: ["bed", "head"] }, candle: true },
      { id: "chest", kind: "chest", label: "a carved chest at the foot of the bed", at: "foot", of: "bed", w: 1.3, h: 0.7, z: 2, color: "#5e3e22", group: "sleep", optional: true },
      CLOSE_STOOL   /* (fourth review: only some great chambers had one): before the wardrobe */
    ],
    storage: [
      { id: "wardrobe", kind: "wardrobe", label: "a tall carved wardrobe", at: "wall", w: 1.8, h: 0.7, z: 7, color: C.dark, want: { window: "away", far: ["bed", 0.5] } },
      { id: "master-wash", kind: "washstand", label: "a carved washstand with a jug and basin", at: "wall", w: 0.9, h: 0.6, z: 3, color: "#7a5434", want: { far: ["bed", 0.5] }, surface: "a basin, a jug and a towel", optional: true, kinds: ["manor"] },
      { id: "dressing", kind: "desk", label: "a dressing table with a mirror and a stool", at: "wall", w: 1.4, h: 0.6, z: 2.5, color: "#7a5434", chairs: 1, want: { window: "under", far: ["bed", 1] }, surface: "a mirror, combs, scent bottles and a candle" }
    ],
    middle: [
      { id: "master-rug", kind: "rug", label: "a thick woven rug beside the bed", at: "free", w: 2.2, h: 1.4, z: 0.05, color: C.cloth, want: { mouth: ["bed", 0.3, 1] }, minArea: 30 },
      { id: "master-chair", kind: "chair", label: "an upholstered armchair", at: "free", w: 0.8, h: 0.8, z: 3.5, color: "#7a4a3a", minArea: 36 }
    ],
    fill: [
      { kind: "chest", label: "a small jewel chest", w: 0.6, h: 0.5, z: 1.5, color: "#5e3e22", at: "wall", once: true },
      { kind: "chest", label: "a blanket chest of spare linen", w: 1.0, h: 0.55, z: 1.8, color: "#5e3e22", at: "wall", once: true },
      { kind: "chair", label: "a cushioned chair", w: 0.7, h: 0.7, z: 3, color: C.mid },
      { kind: "pegs", label: "a hanging tapestry", w: 1.6, h: 0.2, z: 6, color: "#6a4a5a", at: "hung" }
    ]
  },
  /* 0.20.0: where a great household's servants sleep, two to a bed as they did */
  dormitory: {
    anchor: [
      { id: "cot-1", kind: "bed", sleeps: 2, label: "a plain wide bed shared by two servants", at: "wall", w: 1.4, h: 2, z: 1.8, color: "#bfb08a", head: "wall", want: { long: true, corner: true, door: "away" } }
    ],
    groups: [
      { id: "cot-2", kind: "bed", sleeps: 2, label: "a plain wide bed shared by two servants", at: "wall", w: 1.4, h: 2, z: 1.8, color: "#bfb08a", head: "wall", want: { row: ["cot-1", 0.8], axis: "cot-1" } },
      { id: "cot-3", kind: "bed", sleeps: 2, label: "a plain wide bed shared by two servants", at: "wall", w: 1.4, h: 2, z: 1.8, color: "#bfb08a", head: "wall", want: { row: ["cot-2", 0.8], axis: "cot-1" }, optional: true }
    ],
    storage: [
      INN_POT("sv-pot"),
      { id: "sv-light", kind: "pegs", label: "a tallow candle in a tin sconce on the wall", at: "hung", w: 0.3, h: 0.2, z: 5, color: "#8a8a80", light: { kind: "candle", bright: 0, dim: 10, color: "#ffb95d", at: "mouth" } },
      { id: "sv-chest", kind: "chest", label: "a shared chest of plain clothes", at: "wall", w: 1, h: 0.6, z: 2, color: "#5e3e22" },
      { id: "sv-pegs", kind: "pegs", label: "pegs with aprons and work clothes", at: "hung", w: 1.4, h: 0.2, z: 5, color: "#4f5a3a" },
      { id: "sv-wash", kind: "washstand", label: "a plain washstand", at: "wall", w: 0.8, h: 0.6, z: 3, color: "#7a5a3a", want: { window: "under" }, surface: "a chipped basin and a jug" }
    ],
    fill: [
      { kind: "stool", label: "a stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid, once: true },
      { kind: "bucket", label: "a basket of mending", w: 0.7, h: 0.7, z: 2, color: "#a08a60", once: true },
      { kind: "bench", label: "a plain bench along the wall", w: 1.4, h: 0.5, z: 1.5, color: C.mid, at: "wall", once: true },
      { kind: "pegs", label: "a row of plain wooden pegs with a cloak or two", at: "hung", w: 1.4, h: 0.2, z: 5, color: "#5b4a34" }
    ]
  },
  /* 0.20.0: the innkeeper's own room: the household's bed, a child's bed or two, the strongbox */
  innkeeper: {
    anchor: [
      { id: "bed", kind: "bed", sleeps: 2, label: "the innkeeper's wide bed", at: "wall", w: 1.5, h: 2, z: 2, color: "#c9b892", head: "wall", group: "sleep", want: { window: "away", door: "away" } }
    ],
    groups: [
      { id: "keeper-brazier", kind: "brazier", label: "a small iron brazier of glowing coals", at: "free", optional: true, kinds: ["inn"], clearOf: [["bed"], 0.9], w: 0.7, h: 0.7, z: 3, color: "#2e3033", want: { door: "away" }, glow: "#ff8a20" },
      { id: "nightstand", kind: "nightstand", label: "a small bedside table", at: "wall", w: 0.6, h: 0.6, z: 2.3, color: C.mid, group: "sleep", want: { beside: ["bed", "head"] }, candle: true },
      { id: "kid-bed-1", kind: "bed", label: "a small bed with a patched quilt", at: "wall", w: 1, h: 1.8, z: 2, color: "#a8865a", head: "wall", want: { window: "away", far: ["bed", 0.6] } },
      INN_POT("keeper-pot"), { id: "strongbox", kind: "chest", label: "the inn's iron-bound strongbox", at: "wall", w: 1, h: 0.6, z: 2, color: "#4a3a2a", want: { near: ["bed", 0.6] }, optional: true }, INN_WASH("keeper-wash", "a plain washstand"),
      { id: "kid-bed-2", kind: "bed", label: "a small bed with a patched quilt", at: "wall", w: 1, h: 1.8, z: 2, color: "#a8865a", head: "wall", want: { window: "away", far: ["kid-bed-1", 0.6] }, optional: true }
    ],
    storage: [
      { id: "strongbox", kind: "chest", label: "the inn's small iron-bound strongbox", at: "wall", w: 0.7, h: 0.5, z: 2, color: "#4a3a2a", unless: "strongbox" },
      { id: "wardrobe", kind: "wardrobe", label: "a wardrobe", at: "wall", w: 1.5, h: 0.6, z: 6.5, color: C.dark, want: { window: "away" }, optional: true },
      { id: "writing-table", kind: "desk", label: "a small table with the inn's account book and a chair", at: "wall", w: 1.2, h: 0.7, z: 2.5, color: "#8a5e38", chairs: 1, want: { window: "under" }, surface: "an account book, an ink pot and a stack of coins", optional: true },
      { id: "pegs", kind: "pegs", label: "wall pegs with cloaks and a ring of keys", at: "hung", w: 1.4, h: 0.2, z: 5, color: "#4f5a3a", want: { near: ["door", 2] } }
    ],
    fill: [
      { kind: "stool", label: "a stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid, once: true },
      { kind: "bucket", label: "a basket of mending", w: 0.7, h: 0.7, z: 2, color: "#a08a60", once: true }
    ]
  },
  /* 0.20.0 (greathouses.mjs): the walk under an inn's gallery: firewood kept dry by the kitchen's door, somewhere to sit out of the rain */
  undergallery: {
    anchor: [],
    groups: [
      { id: "walk-wood", kind: "woodbox", label: "split firewood stacked dry against the wall", at: "wall", w: 1.9, h: 0.7, z: 3, color: "#6e5034", want: { near: ["kitchendoor", 1] }, optional: true },
      { id: "walk-bench", kind: "bench", label: "a bench against the wall under the gallery", at: "wall", w: 1.8, h: 0.5, z: 2, color: C.wood, want: { near: ["yarddoor", 1.5], far: ["walk-wood", 3] }, optional: true }
    ],
    storage: [{ id: "walk-barrel", kind: "barrel", label: "a water barrel for the kitchen", at: "wall", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", want: { near: ["kitchendoor", 3] }, optional: true },
      /* (second review: the way to the privy and the stable lay in the dark) */
      { id: "walk-lantern", kind: "lantern", label: "a lantern hung on an iron bracket on the wall", at: "hung", w: 0.4, h: 0.2, z: 6.5, color: "#2e2e30", want: { near: ["yarddoor", 1.5] }, optional: true, light: { kind: "lantern", bright: 15, dim: 30, color: "#ffc070", at: "mouth" } },
      { id: "walk-lantern-2", kind: "lantern", label: "a lantern hung on an iron bracket on the wall", at: "hung", w: 0.4, h: 0.2, z: 6.5, color: "#2e2e30", want: { far: ["walk-lantern", 9] }, optional: true, light: { kind: "lantern", bright: 15, dim: 30, color: "#ffc070", at: "mouth" } }],
    fill: []
  },
  backwalk: { anchor: [], groups: [{ id: "back-bench", kind: "bench", label: "a bench against the wall by the kitchen garden", at: "wall", w: 1.8, h: 0.5, z: 2, color: C.wood, optional: true }], storage: [
    { id: "back-lantern", kind: "lantern", label: "a lantern hung on an iron bracket on the wall", at: "hung", w: 0.4, h: 0.2, z: 6.5, color: "#2e2e30", want: { middle: true }, optional: true, light: { kind: "lantern", bright: 15, dim: 30, color: "#ffc070", at: "mouth" } }], fill: [] },
  cartway: { anchor: [], groups: [], storage: [{ id: "gate-pegs", kind: "pegs", label: "a coil of rope, a horn lantern and a whip on hooks", at: "hung", w: 1.2, h: 0.2, z: 5, color: "#4f5a3a", optional: true }, { id: "gate-lantern", kind: "lantern", label: "a lantern hung on an iron bracket on the wall", at: "hung", w: 0.4, h: 0.2, z: 6.5, color: "#2e2e30", optional: true, light: { kind: "lantern", bright: 15, dim: 30, color: "#ffc070", at: "mouth" } }], fill: [] },
  /* 0.20.0: a large inn's own brewhouse */
  innbrew: {
    anchor: [{ id: "brew-copper", kind: "hearth", label: "a great copper for brewing set in a brick furnace, its fire glowing below", at: "wall", w: 1.8, h: 1.2, z: 4, color: "#8a5a30", want: { outside: true, window: "away", door: "away" }, glow: "#ff8a20",
      chimney: { label: "the brewhouse's brick chimney", w: 1.4, h: 0.9, z: 18, color: "#6b5a50" }, light: { kind: "hearth", bright: 15, dim: 30, color: "#ff8a20", at: "mouth" } }],
    groups: [
      { id: "brew-tun", kind: "barrel", label: "a wide wooden mash tun with a stirring oar", at: "wall", w: 1.2, h: 1.2, z: 3.5, color: "#6b4a2b", want: { near: ["brew-copper", 1.2] } },
      { id: "brew-water", kind: "barrel", label: "a water barrel for the brewing", at: "wall", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", want: { near: ["brew-copper", 1.5] }, clearOf: [["hearth"], 0.5], optional: true },   /* (eighth review: it stood by the innkeeper's door, seventeen squares off) */
      { id: "brew-cooler", kind: "trough", label: "a shallow wooden cooling trough for the wort", at: "wall", w: 1.8, h: 0.8, z: 2.2, color: "#7a5a3a" }
    ],
    storage: [{ id: "brew-casks", kind: "casks", label: "a rack of ale casks", at: "wall", w: 2, h: 0.8, z: 3.5, color: "#6b4a2b" }],
    fill: [{ kind: "sack", label: "a sack of malted barley", w: 0.8, h: 0.7, z: 2, color: "#b49a6a", at: "wall" }, { kind: "bucket", label: "a ladle and a wooden bucket", w: 0.6, h: 0.6, z: 2, color: "#7a6a50", at: "wall", once: true }]
  },
  /* 0.20.0 (greathouses.mjs): the passage between a manor's outside doors: a way through, with only what hangs on its walls */
  screens: {
    anchor: [],
    groups: [],
    storage: [{ id: "hall-pegs", kind: "pegs", label: "a row of pegs with cloaks and a hunting horn", at: "hung", w: 1.4, h: 0.2, z: 5, color: "#4f5a3a", want: { near: ["frontdoor", 2] } }, { id: "screens-lantern", kind: "lantern", label: "a lantern hung on an iron bracket on the wall", at: "hung", w: 0.4, h: 0.2, z: 6.5, color: "#2e2e30", light: { kind: "lantern", bright: 15, dim: 30, color: "#ffc070", at: "mouth" } }],
    fill: []
  },
  /* 0.20.0: a manor's hall: the high table across its high end, the long tables down its length, the fire on a long wall */
  manorhall: {
    anchor: [
      { id: "hearth", kind: "hearth", label: "a great carved stone fireplace", at: "wall", w: 3, h: 0.9, z: 5, color: C.stone, want: { outside: true, window: "away", door: "away", centred: true }, means: ["comfortable", "grand"], glow: "#ff8a20",
        chimney: { label: "the hall's great stone chimney", w: 1.8, h: 1, z: 22, color: "#6b5a50" }, light: { kind: "hearth", bright: 20, dim: 40, color: "#ff8a20", at: "mouth" } },
      { id: "hearth", kind: "hearth", label: "a great plain stone fireplace", at: "wall", w: 3, h: 0.9, z: 5, color: C.stone, want: { outside: true, window: "away", door: "away", centred: true }, means: ["humble"], glow: "#ff8a20",
        chimney: { label: "the hall's great stone chimney", w: 1.8, h: 1, z: 22, color: "#6b5a50" }, light: { kind: "hearth", bright: 20, dim: 40, color: "#ff8a20", at: "mouth" } }
    ],
    groups: [
      /* (first review: the family sat round it with half their backs to the hall, a roof post among the chairs, and the long tables' benches were
         only words): all on the wall side, the lord's chair in the middle, looking down the hall; `roomy`: no post close to it */
      ...[[4, 5, 90], [3, 3, 0]].flatMap(([w, seats, minArea], i) => [["the family's high table, carved oak", "silver candlesticks, a cloth and a bowl of fruit", ["comfortable", "grand"]], ["the family's high table, plain oak", "pewter candlesticks and a bowl of apples", ["humble"]]].map(([label, surface, means]) => ({ id: "high-table", kind: "table", label, at: "free", w, h: 1, z: 2.5, color: "#7a5434",
        want: { high: 1.35 }, surface, highSeats: seats, roomy: 0.4, candle: true, means, ...(minArea ? { minArea } : {}), ...(i ? { unless: "high-table" } : { optional: true }) }))),
      ...[4, 3].map((w, i) => ({ id: "long-table", ...(i ? {} : { minArea: 66 }), kind: "table", label: "a long oak trestle table with a bench either side", at: "free", w, h: 1, z: 2.5, color: "#8a5e38", want: { lane: 1.4, far: ["hearth", 0.8] }, surface: "jugs, trenchers and a candle", benches: true, benchKind: "tablebench", candle: true, ...(i ? { unless: "long-table" } : { optional: true }) })),
      ...[4, 3].map((w, i) => ({ id: "long-table-2", kind: "table", label: "a second long oak trestle table with a bench either side", at: "free", w, h: 1, z: 2.5, color: "#8a5e38", want: { lane: 1.4, level: "long-table" }, surface: "a loaf, jugs and a candle", benches: true, benchKind: "tablebench", candle: true, minArea: 85, optional: true, ...(i ? { unless: "long-table-2" } : {}) })),
      { id: "armchair", kind: "chair", label: "a high-backed chair by the fire", at: "free", w: 0.8, h: 0.8, z: 3.5, color: "#7a4a3a", want: { near: ["hearth", 1.4] } }
    ],
    storage: [
      /* (seventh review: the arms half hidden behind the dresser, and a great lord's plate no richer than a poor one's) */
      { id: "banner", kind: "pegs", label: "a hanging banner of the family's arms", at: "hung", w: 1.8, h: 0.2, z: 7, color: "#6a3a3a", want: { over: "high-table" } },
      ...[["a tall oak dresser with pewter", "pewter plates and jugs", ["humble", "comfortable"]], ["a tall carved dresser set with silver plate", "silver plates, cups and ewers", ["grand"]]].map(([label, surface, means]) => ({ id: "dresser", kind: "shelves", label, at: "wall", w: 2, h: 0.6, z: 6.5, color: C.dark, want: { window: "away", far: ["high-table", 2.4] }, surface, means, clearOf: [["pegs"], 0.2] })),
      { id: "hall-tapestry", kind: "pegs", label: "a great hanging tapestry", at: "hung", w: 2, h: 0.2, z: 6, color: "#6a4a5a", want: { far: ["hearth", 1] }, clearOf: [["shelves", "pegs", "hearth"], 0.3], means: ["grand"], optional: true },
      /* (second review: a great hall lit by three candles) */
      ...[1, 2].map(i => ({ id: `hall-sconce-${i}`, kind: "lantern", label: "an iron wall sconce with a burning torch", at: "hung", w: 0.4, h: 0.2, z: 6.5, color: "#2e2e30", clearOf: [[["hearth"], 1.5], [["shelves"], 0.4]], want: i === 1 ? { far: ["hearth", 3], door: "away" } : { far: ["hall-sconce-1", 7], door: "away" }, optional: true, ...(i === 2 ? { means: ["comfortable", "grand"] } : {}), light: { kind: "torch", bright: 20, dim: 40, color: "#ffb060", at: "mouth" } }))
    ],
    middle: [
      { id: "suit", kind: "statue", label: "a suit of armour on a stand", at: "corner", w: 0.8, h: 0.8, z: 6, color: "#7d7f84", minArea: 60, clearOf: [["lantern", "pegs"], 0.6], means: ["comfortable", "grand"] },
      { id: "chest", kind: "chest", label: "a great iron-bound chest", at: "wall", w: 1.4, h: 0.8, z: 2.5, color: "#5e3e22", minArea: 60 }
    ],
    fill: [
      { kind: "bench", label: "a bench along the wall", w: 1.8, h: 0.6, z: 2, color: C.wood, at: "wall" },
      { kind: "stool", label: "a stack of joint stools", w: 0.7, h: 0.7, z: 3, color: C.wood, at: "wall" },
      { kind: "pegs", label: "a hanging tapestry", w: 1.6, h: 0.2, z: 6, color: "#6a4a5a", at: "hung", means: ["comfortable", "grand"] },
      { kind: "pegs", label: "a plain woven hanging", w: 1.4, h: 0.2, z: 6, color: "#6a5a4a", at: "hung", means: ["humble"] }
    ]
  },
  entrance: {
    anchor: [
      { id: "hall-table", kind: "sideboard", label: "a narrow hall table", at: "wall", w: 1.4, h: 0.5, z: 3, color: "#74502f", want: { door: "away" }, surface: "a bowl for calling cards and a candlestick", candle: true }
    ],
    groups: [],
    storage: [
      { id: "hall-pegs", kind: "pegs", label: "a coat rail with cloaks", at: "hung", w: 1.4, h: 0.2, z: 5, color: "#4f5a3a", want: { near: ["frontdoor", 2] } }
    ],
    fill: [
      { kind: "chair", label: "a carved hall chair", w: 0.7, h: 0.7, z: 3, color: "#7a4a3a" },
      { kind: "urn", label: "a tall vase of dried flowers", w: 0.6, h: 0.6, z: 3.5, color: "#8a6a3a" }
    ]
  },
  granary: {
    anchor: [
      { id: "bin-1", kind: "bin", label: "a wooden grain bin full of wheat", at: "wall", w: 2.4, h: 1, z: 4, color: "#7a5a3a" }
    ],
    groups: [
      { id: "bin-2", kind: "bin", label: "a wooden grain bin full of barley", at: "wall", w: 2.4, h: 1, z: 4, color: "#7a5a3a", want: { far: ["bin-1", 1] }, optional: true }
    ],
    storage: [
      { id: "granary-sacks", kind: "sack", label: "sacks of grain", at: "corner", w: 1.0, h: 0.8, z: 2, color: "#b09a70" }
    ],
    fill: [
      { kind: "sack", label: "sacks of grain", w: 1.0, h: 0.8, z: 2, color: "#b09a70" },
      { kind: "barrel", label: "a barrel of seed", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" },
      { kind: "bucket", label: "a grain shovel and a wooden measure", w: 0.6, h: 0.6, z: 2, color: "#7a6a50" }
    ]
  }
};
/** 0.21.0: an inn's stable: the stable's things without its stalls, which are laid first, in one row (site.mjs). */
PURPOSES.innstable = { ...PURPOSES.stable, anchor: [], groups: PURPOSES.stable.groups.filter(q => q.kind !== "stall"), middle: PURPOSES.stable.middle.map(q => ({ ...q, want: { ...q.want, inDoor: false } })) };   /* (0.20.0: the covered cart out of the doors' way) */

/** A room's furnishing list: its own kit where it has one (0.8.0), else its purpose's. */
/* Fable review 4: a farm's hands sleep as servants do, but hang smocks and work coats, not livery */
/* 0.18.0 (homes as ranges, ranges.mjs): the main room of a house with a kitchen of its own (its fire warms, the kitchen's cooks); a cottage's inner room,
   bed and strong-room in one; the parlour that holds the best bed and the company chairs; the dairy at the cool end; a town house's scullery; the loft
   under the roof; the stair chamber and the garret over it. What each holds is from the inventories in the architecture study; the sizes are Angel's. */
const CANDLE_WALL = id => ({ id, kind: "pegs", label: "a tallow candle in a tin sconce on the wall", at: "hung", w: 0.3, h: 0.2, z: 5, color: "#8a8a80", light: { kind: "candle", bright: 0, dim: 10, color: "#ffb95d", at: "mouth" } });
PURPOSES.houseplace = {
  anchor: [{ ...PURPOSES.living.anchor[0], label: "a broad stone fireplace with a log fire burning" }],
  groups: PURPOSES.living.groups,
  storage: [
    { id: "cupboard", kind: "sideboard", label: "a court cupboard set with pewter", at: "wall", w: 1.8, h: 0.7, z: 5, color: "#74502f", want: { window: "away", far: ["hearth", 1] }, surface: "pewter plates, a jug and a salt" },
    { id: "hall-chest", kind: "chest", label: "a long oak chest", at: "wall", w: 1.4, h: 0.65, z: 2, color: "#5e3e22", want: { window: "under" } },
    { id: "hall-pegs", kind: "pegs", label: "wall pegs with cloaks and hats", at: "hung", w: 1.4, h: 0.2, z: 5, color: "#4f5a3a", want: { near: ["door", 2] } }
  ],
  middle: [
    { id: "settle", kind: "bench", label: "a high-backed settle by the fire", at: "free", w: 1.8, h: 0.6, z: 3, color: C.wood, want: { near: ["hearth", 1.2] }, minArea: 35 },
    { id: "spinning-wheel", kind: "wheel", label: "a spinning wheel with its stool", at: "free", w: 1.0, h: 0.8, z: 3, color: "#6a4a2c", want: { far: ["table", 1], near: ["hearth", 4] }, minArea: 40 },
    { id: "door-bench", kind: "bench", label: "a bench by the door for boots", at: "wall", w: 1.6, h: 0.6, z: 2, color: C.wood, want: { near: ["frontdoor", 1.5] }, minArea: 40 }
  ],
  fill: [
    { kind: "chair", label: "a rush-seated chair against the wall", w: 0.6, h: 0.6, z: 3, color: C.mid, at: "wall", once: true },
    { kind: "bench", label: "a form along the wall", w: 1.4, h: 0.5, z: 1.5, color: C.mid, at: "wall", once: true },
    { kind: "bucket", label: "a basket of wool", w: 0.7, h: 0.7, z: 2, color: "#a08a60", once: true },
    { kind: "stool", label: "a stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid }
  ]
};
/* 0.18.0 (Fable review 1: a poor home held a rich one's rugs, wardrobes and chairs): a poor household's board on trestles with benches, its kist, no rug,
   no wardrobe and no bedside table */
const PLAIN_TABLES = TABLES.map(({ chairs, ...t }) => ({ ...t, label: `a board on trestles with a bench either side, for ${{ 12: "twelve", 10: "ten", 8: "eight", 6: "six", 4: "four" }[chairs]}`, surface: "wooden bowls, a loaf and a jug", benches: true, benchKind: "tablebench", h: 0.9 }));
const plainHearth = [...PURPOSES.living.groups.filter(s => s.kind === "woodbox"), ...PLAIN_TABLES];
PURPOSES.plainplace = { ...PURPOSES.houseplace, groups: plainHearth,
  storage: [{ id: "cupboard", kind: "shelves", label: "a plain shelf of wooden bowls and crocks", at: "wall", w: 1.6, h: 0.4, z: 5, color: "#6a4a2e", want: { window: "away", far: ["hearth", 1] }, surface: "wooden bowls, crocks and a jug" }, ...PURPOSES.houseplace.storage.slice(1).map(s => (s.kind === "chest" ? { ...s, label: "a plain plank chest" } : s))],
  fill: PURPOSES.houseplace.fill.filter(s => s.kind !== "chair") };
PURPOSES.cottageroom = { ...PURPOSES.living, groups: plainHearth, storage: PURPOSES.living.storage.map(s => (s.kind === "sideboard" ? { id: "cottage-chest", kind: "chest", label: "a plank chest with a folded blanket on it", at: "wall", w: 1.2, h: 0.65, z: 2, color: "#5e3e22" } : s)),
  middle: PURPOSES.living.middle.map(s => (s.id === "fireside-chair" ? { ...s, kind: "stool", label: "a stool by the fire", w: 0.5, h: 0.5, z: 1.5 } : s)) };
/* a poor home's closet at the stair's head: what is kept dry, and no linen to speak of */
PURPOSES.plaincloset = {
  anchor: [{ id: "closet-sacks", kind: "sack", label: "sacks of meal and dried beans", at: "wall", w: 1.4, h: 0.8, z: 2, color: "#b49a6a" }],
  storage: [
    { id: "closet-shelf", kind: "shelves", label: "a rough shelf of crocks and onions", at: "wall", w: 1.4, h: 0.4, z: 5, color: "#6a4a2e", want: { window: "away" }, surface: "crocks, strings of onions and a coil of rope" },
    { id: "closet-chest", kind: "chest", label: "a plank chest of winter blankets", at: "wall", w: 1.1, h: 0.6, z: 2, color: "#5e3e22", optional: true }
  ]
};
/* a small family's children: two beds */
PURPOSES.fewchildren = { ...PURPOSES.children, groups: PURPOSES.children.groups.filter(s => !["kid-bed-3", "kid-bed-4"].includes(s.id)) };
/* a home's kitchen, whose walls the loft's ladder, the lean-to's door and the stack take: a narrow shelf where the tall ones find no wall */
PURPOSES.homekitchen = { ...PURPOSES.kitchen, storage: [...PURPOSES.kitchen.storage, { id: "pot-shelf", kind: "shelves", label: "a narrow shelf of pots and crocks", at: "wall", w: 1.2, h: 0.4, z: 5, color: "#6a4a2e", want: { window: "away" }, surface: "pots and crocks", unless: ["shelves", "dresser"], optional: true },
  /* (Fable review 114: four kitchens in seventeen with nowhere to keep a plate): with no wall left to stand one at, a board on the wall over the work */
  { id: "pot-rail", kind: "pegs", label: "a board on the wall hung with pots, pans and ladles", at: "hung", w: 1.4, h: 0.2, z: 5, color: "#6a4a2e", want: { window: "away" }, unless: ["shelves", "dresser", "pot-shelf"], optional: true }] };
/* a small town household that works at home: the room on the street is where the cloth is cut and the wool spun, by the light of its windows */
PURPOSES.craftroom = {
  anchor: [{ ...PURPOSES.parlour.anchor[0], label: "a stone fireplace with a log fire burning" }],
  groups: [
    { id: "craft-table", kind: "table", label: "a broad cutting table", at: "free", w: 2.6, h: 1.1, z: 2.8, color: "#8a5e38", want: { far: ["hearth", 1.5] }, surface: "folded wool cloth, shears, chalk and pins" },
    { id: "craft-stool", kind: "stool", label: "a stool at the cutting table", at: "free", w: 0.5, h: 0.5, z: 1.5, color: C.mid, want: { near: ["craft-table", 0.7] } }
  ],
  storage: [
    { id: "craft-cloth", kind: "shelves", label: "tall shelves of folded cloth and spools", at: "wall", w: 2, h: 0.5, z: 6.5, color: "#6a4a2e", want: { window: "away", far: ["hearth", 1] }, surface: "bolts of cloth and spools of thread" },
    { id: "craft-chest", kind: "chest", label: "a chest of finished cloaks", at: "wall", w: 1.3, h: 0.65, z: 2, color: "#5e3e22", want: { far: ["hearth", 1] } },
    { id: "craft-pegs", kind: "pegs", label: "half-made coats on wall pegs", at: "hung", w: 1.4, h: 0.2, z: 5, color: "#5a4a6a" }
  ],
  middle: [{ id: "craft-wheel", kind: "wheel", label: "a spinning wheel with its stool", at: "free", w: 1, h: 0.8, z: 3, color: "#6a4a2c", want: { near: ["hearth", 3], far: ["craft-table", 1] } }],
  fill: [{ kind: "bucket", label: "a basket of wool", w: 0.7, h: 0.7, z: 2, color: "#a08a60", once: true }, { kind: "chair", label: "a rush-seated chair for a customer", w: 0.6, h: 0.6, z: 3, color: C.mid, at: "wall", once: true }, { kind: "sack", label: "a sack of raw wool", w: 0.9, h: 0.7, z: 2, color: "#c8bfa6", once: true }]
};
/* the same in a poor family's house: no fire of its own, and the finished work hung or carried off */
PURPOSES.plaincraft = {
  groups: PURPOSES.craftroom.groups.map(g => ({ ...g, ...(g.kind === "table" ? { label: "a plank cutting table on trestles", want: undefined, surface: "homespun cloth, shears and chalk" } : {}) })),
  storage: PURPOSES.craftroom.storage.filter(q => q.id !== "craft-chest").map(q => (q.kind === "shelves" ? { ...q, label: "rough shelves of homespun and yarn", w: 1.7, want: { window: "away" }, surface: "rolls of homespun and hanks of yarn" } : { ...q, label: "mended coats on wall pegs" })),
  middle: [{ ...PURPOSES.craftroom.middle[0], want: { far: ["craft-table", 1] } }],
  fill: PURPOSES.craftroom.fill.filter(q => q.kind !== "chair")
};
PURPOSES.innerroom = {
  anchor: [{ ...PURPOSES.bedroom.anchor[0], label: "a low bed with a straw mattress and a patched blanket" }],
  groups: [{ ...PURPOSES.bedroom.groups[1] }],
  storage: [
    { id: "inner-sacks", kind: "sack", label: "sacks of flour and dried peas", at: "wall", w: 1.4, h: 0.8, z: 2, color: "#b49a6a", want: { far: ["bed", 1] } },
    { id: "inner-shelf", kind: "shelves", label: "a rough shelf of crocks and cheeses", at: "wall", w: 1.4, h: 0.4, z: 5, color: "#6a4a2e", want: { window: "away" }, surface: "crocks, cheeses and a coil of rope" },
    CANDLE_WALL("inner-light"),
    { id: "inner-pegs", kind: "pegs", label: "wall pegs with cloaks", at: "hung", w: 1.2, h: 0.2, z: 5, color: "#4f5a3a" }
  ],
  fill: [
    { kind: "stool", label: "a stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid, once: true },
    { kind: "bucket", label: "a basket of mending", w: 0.7, h: 0.7, z: 2, color: "#a08a60", once: true },
    { kind: "barrel", label: "a small barrel of salt pork", w: 0.7, h: 0.7, z: 2.5, color: "#6b4a2b", once: true }
  ]
};
PURPOSES.homecellar = { ...PURPOSES.cellar, groups: [...(PURPOSES.cellar.groups ?? []), /* (eighth review: the bigger the manor, the emptier its cellar) */
    { ...PURPOSES.cellar.anchor[0], id: "cellar-casks-2", label: "a second rack of ale casks lying on their sides", w: 2.2, h: 1, kinds: ["manor"], optional: true, minArea: 40 },
    { id: "cellar-meat", kind: "barrel", label: "a barrel of salted beef", at: "wall", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", kinds: ["manor"], optional: true, minArea: 40 },
    { id: "cellar-bin", kind: "crate", label: "a slatted bin of apples", at: "wall", w: 1.2, h: 0.8, z: 2.5, color: "#8a6a44", kinds: ["manor"], optional: true, minArea: 46 }], anchor: [{ ...PURPOSES.cellar.anchor[0], label: "a rack of ale casks lying on their sides", w: 2.2, h: 1 }],
  storage: [...PURPOSES.cellar.storage, { id: "cellar-wine", kind: "shelves", label: "a small rack of wine bottles", at: "wall", w: 1.4, h: 0.5, z: 5, color: "#5a3c22", optional: true, means: ["grand"] }] };
/* 0.19.0: a tavern lives by its cellar: racks of casks down the walls before anything else */
PURPOSES.tavcellar = { ...PURPOSES.cellar, anchor: [{ ...PURPOSES.cellar.anchor[0], label: "a rack of ale casks lying on their sides, one tapped" }],
  groups: [2, 3].map(n => ({ ...PURPOSES.cellar.anchor[0], id: `cellar-casks-${n}`, label: n === 2 ? "a second rack of ale casks lying on their sides" : "a rack of small ale casks, some empty", w: n === 2 ? 3 : 2, h: 1, optional: true })),
  storage: [...PURPOSES.cellar.storage, { id: "cellar-wine", kind: "shelves", label: "a small rack of wine bottles", at: "wall", w: 1.4, h: 0.5, z: 5, color: "#5a3c22", optional: true, means: ["grand"] }] };
PURPOSES.plainchamber = { ...PURPOSES.innerroom, groups: PURPOSES.innerroom.groups.map(s => (s.id === "chest" ? { ...s, optional: true } : s)), storage: [{ id: "plain-kist", kind: "chest", label: "a plank chest of the household's clothes", at: "wall", w: 1.1, h: 0.6, z: 2, color: "#5e3e22", want: { far: ["bed", 1] } }, { id: "plain-shelf", kind: "shelves", label: "a rough shelf of folded blankets and a few pots", at: "wall", w: 1.3, h: 0.4, z: 5, color: "#6a4a2e", want: { window: "away", far: ["bed", 0.5] }, surface: "folded blankets and a few pots" }, ...PURPOSES.innerroom.storage.filter(s => s.id !== "inner-sacks" && s.id !== "inner-shelf")],
  middle: [
    { id: "plain-table", kind: "desk", label: "a rough table under the window with a stool", at: "wall", w: 1.3, h: 0.7, z: 2.5, color: "#8a5e38", chairs: 1, want: { window: "under", far: ["bed", 1] }, surface: "mending, a wooden bowl and a candle stub", minArea: 24, optional: true },
    { id: "plain-wheel", kind: "wheel", label: "a spinning wheel with its stool", at: "free", w: 1, h: 0.8, z: 3, color: "#6a4a2c", want: { far: ["bed", 1] }, minArea: 26, optional: true },
    { id: "plain-pallet", kind: "sack", label: "a rolled straw pallet and a heap of blankets", at: "wall", w: 1.4, h: 0.7, z: 1.5, color: "#c0b080", want: { far: ["bed", 1] }, minArea: 29, optional: true }
  ],
  fill: [PURPOSES.innerroom.fill[0], PURPOSES.innerroom.fill[1], { kind: "bench", label: "a low bench along the wall", w: 1.4, h: 0.5, z: 1.5, color: C.mid, at: "wall", once: true }, { kind: "sack", label: "a sack of wool", w: 0.9, h: 0.7, z: 2, color: "#c8bfa6", once: true }] };
const RICHER = ["comfortable", "grand"];
PURPOSES.parlourbed = {
  anchor: [
    { ...PURPOSES.bedroom.anchor[0], w: 1.6, label: "the best bed, with a feather mattress and a wool coverlet", means: ["humble"] },
    { ...PURPOSES.bedroom.anchor[0], w: 1.5, h: 1.8, z: 5.5, color: "#8a5a40", label: "the best bed, curtained in wool", means: ["comfortable", "grand"] }
  ],
  groups: PURPOSES.bedroom.groups.slice(0, 2).map(s => (s.kind === "nightstand" ? { ...s, means: RICHER } : s)),
  storage: [
    { id: "parlour-settle", kind: "bench", label: "a cushioned settle for company", at: "wall", w: 1.6, h: 0.6, z: 3, color: C.wood, want: { far: ["bed", 0.8] }, means: RICHER },
    { id: "parlour-settle", kind: "bench", label: "a plain settle against the wall", at: "wall", w: 1.5, h: 0.6, z: 3, color: C.mid, want: { far: ["bed", 0.8] }, means: ["humble"] },
    { id: "press", kind: "wardrobe", label: "a linen press", at: "wall", w: 1.5, h: 0.6, z: 6.5, color: C.dark, want: { window: "away", far: ["bed", 0.5] }, means: RICHER },
    { id: "press", kind: "chest", label: "a long plank chest of linen", at: "wall", w: 1.4, h: 0.65, z: 2, color: "#5e3e22", want: { far: ["bed", 0.5] }, means: ["humble"] },
    { ...CANDLE_WALL("parlour-light"), means: ["humble"] },
    { id: "parlour-table", kind: "table", label: "a small round table", at: "wall", w: 1, h: 0.9, z: 2.5, color: "#8a5e38", want: { window: "under", far: ["bed", 1] }, chairs: 1, surface: "a jug, two cups and a candle", candle: true, means: RICHER },
    { id: "pegs", kind: "pegs", label: "a painted cloth hung on the wall", at: "hung", w: 1.6, h: 0.2, z: 6, color: "#6a4a5a" }
  ],
  middle: [{ id: "bedside-rug", kind: "rug", label: "a rag rug beside the bed", at: "free", w: 1.6, h: 1.0, z: 0.05, color: "#7a6a50", want: { mouth: ["bed", 0.3, 1] }, minArea: 20, means: RICHER }],
  fill: [
    { kind: "chair", label: "a carved chair kept for company", w: 0.7, h: 0.6, z: 3, color: C.mid, at: "wall", means: RICHER },
    { kind: "bench", label: "a plain bench against the wall", w: 1.4, h: 0.5, z: 1.5, color: C.mid, at: "wall", once: true, means: ["humble"] },
    { kind: "wheel", label: "a spinning wheel", w: 1, h: 0.8, z: 3, color: "#6a4a2c", once: true, means: ["humble"] },
    { kind: "chest", label: "a small chest of the family's papers", w: 0.8, h: 0.6, z: 2, color: "#5e3e22", at: "wall", once: true },
    { kind: "stool", label: "a footstool", w: 0.5, h: 0.5, z: 1.2, color: "#7a4a3a", once: true }
  ]
};
PURPOSES.dairy = {
  anchor: [{ id: "dairy-slab", kind: "table", label: "a stone-topped bench of wide milk pans", at: "wall", w: 2.2, h: 0.7, z: 3, color: "#8a847a", want: { window: "under" }, surface: "wide shallow milk pans, a skimmer and a crock of cream" }],
  storage: [
    { id: "dairy-shelves", kind: "shelves", label: "slatted shelves of ripening cheeses", at: "wall", w: 1.8, h: 0.5, z: 6.5, color: "#6a4a2e", want: { window: "away", door: "away" }, surface: "round cheeses and butter crocks" },
    { id: "dairy-churn", kind: "bucket", label: "a butter churn", at: "corner", w: 0.7, h: 0.7, z: 3, color: "#7a5a3a" },
    { id: "dairy-press", kind: "crate", label: "a wooden cheese press", at: "wall", w: 0.9, h: 0.8, z: 4, color: "#7a5636" }
  ],
  fill: [
    { kind: "bucket", label: "a pair of milk pails and a yoke", w: 0.9, h: 0.6, z: 2, color: "#8a6a44", once: true },
    { kind: "barrel", label: "a brewing tub", w: 0.9, h: 0.9, z: 2.5, color: "#6b4a2b", once: true },
    { kind: "stool", label: "a milking stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid, once: true }
  ]
};
PURPOSES.scullery = {
  anchor: [{ id: "scullery-sink", kind: "table", label: "a shallow stone sink on a bench", at: "wall", w: 1.8, h: 0.7, z: 3, color: "#8a847a", want: { window: "under" }, surface: "a stack of dirty dishes, sand and a scrubbing cloth" }],
  storage: [
    { id: "scullery-shelves", kind: "shelves", label: "shelves of pots and brass pans", at: "wall", w: 2, h: 0.5, z: 6.5, color: "#6a4a2e", want: { window: "away", door: "away" }, surface: "pots, brass pans and crocks" },
    { id: "scullery-water", kind: "barrel", label: "a water barrel", at: "corner", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" },
    { id: "scullery-tub", kind: "bucket", label: "a wash tub and a paddle", at: "wall", w: 0.9, h: 0.9, z: 2.5, color: "#7a6a50" }
  ],
  fill: [
    { kind: "sack", label: "sacks of flour", w: 0.9, h: 0.7, z: 2, color: "#b49a6a", once: true },
    { kind: "crate", label: "a crate of candles and soap", w: 0.7, h: 0.6, z: 2, color: "#8a6a44", once: true },
    { kind: "bucket", label: "a bucket and a broom", w: 0.6, h: 0.6, z: 2.5, color: "#7a6a50", once: true }
  ]
};
const LOFT_BED = (n, more) => ({ id: `loft-bed-${n}`, kind: "bed", sleeps: 2, label: ["a low bed for two with a patched quilt", "a straw mattress on a rope frame, its blanket thrown back", "a wide pallet heaped with sheepskins"][(n - 1) % 3], at: "wall", w: 1.2, h: 1.9, z: 1.8, color: ["#a8865a", "#9a8a5e", "#b8ab8c"][(n - 1) % 3], head: "wall", ...more });
PURPOSES.sleeploft = {
  anchor: [LOFT_BED(1, { want: { window: "away", door: "away" } })],
  groups: [LOFT_BED(2, { want: { far: ["loft-bed-1", 0.6] } }), LOFT_BED(3, { want: { far: ["loft-bed-2", 0.6] }, optional: true })],
  storage: [CANDLE_WALL("loft-light"), { id: "loft-chest", kind: "chest", label: "a chest of the children's clothes", at: "wall", w: 1, h: 0.6, z: 2, color: "#5e3e22" }, { id: "loft-onions", kind: "rack", label: "strings of onions and herbs hung to dry", at: "wall", w: 1.4, h: 0.4, z: 5, color: "#6a5a3a", want: { window: "away" } }],
  fill: [
    { kind: "sack", label: "a sack of wool", w: 0.9, h: 0.7, z: 2, color: "#c8bfa6", once: true },
    { kind: "stool", label: "a stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid, once: true },
    { kind: "crate", label: "a basket of apples in straw", w: 0.7, h: 0.6, z: 2, color: "#8a6a44", once: true }
  ]
};
PURPOSES.maidcloset = {
  anchor: [{ ...PURPOSES.maid.anchor[0], w: 0.9, h: 1.8 }],
  storage: [CANDLE_WALL("closet-light"), { id: "closet-shelves", kind: "shelves", label: "a shelf of folded sheets and blankets", at: "wall", w: 1.2, h: 0.4, z: 5, color: "#6a4a2e", want: { window: "away", door: "away" }, surface: "folded sheets and blankets" }],
  fill: [{ kind: "stool", label: "a stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid, once: true }]
};
PURPOSES.stairroom = {
  anchor: [{ id: "stair-chest", kind: "chest", label: "a long chest of blankets", at: "wall", w: 1.3, h: 0.6, z: 2, color: "#5e3e22" }],
  groups: [{ id: "stair-cot", kind: "bed", label: "a narrow cot with a wool blanket", at: "wall", w: 1, h: 2, z: 1.8, color: "#bfb08a", head: "wall", want: { door: "away" }, optional: true }],
  storage: [CANDLE_WALL("stair-light"), { id: "stair-press", kind: "wardrobe", label: "a tall linen press", at: "wall", w: 1.6, h: 0.6, z: 6.5, color: C.dark, want: { window: "away", door: "away" } }],
  fill: [{ kind: "stool", label: "a stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid, once: true }, { kind: "bucket", label: "a basket of laundry", w: 0.7, h: 0.7, z: 2, color: "#a08a60", once: true }]
};
PURPOSES.stairgarret = {
  anchor: [{ id: "garret-trunks", kind: "chest", label: "a stack of old travelling trunks", at: "wall", w: 1.4, h: 0.8, z: 3, color: "#5e3e22", want: { door: "away" } }],
  storage: [CANDLE_WALL("garret-light"), { id: "garret-rack", kind: "shelves", label: "slatted racks of apples and pears laid out to keep", at: "wall", w: 2, h: 0.6, z: 4, color: "#7a5a36", want: { window: "away", door: "away" }, surface: "rows of apples and pears" }],
  fill: [{ kind: "wheel", label: "an old spinning wheel", w: 1, h: 0.8, z: 3, color: "#6a4a2c", once: true }, { kind: "crate", label: "a broken chair and a crate of odds and ends", w: 0.9, h: 0.7, z: 2, color: "#8a6a44", once: true }]
};
/* 0.20.0 (second review: a great house's servants' beds lay about at all angles): in rows, heads to the wall, side by side and facing across the room */
/* (seventh review: three servants and nowhere for their clothes): each cot's own box under it, where a chest finds no floor */
const ROWS = (step, n) => ({ ...step, id: `cot-${n}`, label: step.label.replace(/servant's cot$/, "servant's cot, a clothes box under it"), want: n > 1 ? { row: [`cot-${n - 1}`, 0.8], axis: "cot-1" } : { long: true, corner: true, door: "away" }, ...(n > 2 ? { optional: true } : {}) });
PURPOSES.servantrow = { ...PURPOSES.servants, anchor: [ROWS(PURPOSES.servants.anchor[0], 1)], groups: [2, 3, 4, 5, 6].map(n => ({ ...ROWS(PURPOSES.servants.anchor[0], n), ...(n > 4 ? { means: ["comfortable", "grand"] } : {}) })),
  storage: [{ id: "sv-pot", kind: "bucket", label: "a chamber pot under a cloth", at: "wall", w: 0.5, h: 0.5, z: 1, color: "#7a6a50", want: { near: ["cot-1", 0.5] }, optional: true },
    { id: "sv-wash", kind: "washstand", label: "a plain washstand", at: "wall", w: 0.8, h: 0.6, z: 3, color: "#7a5a3a", want: { window: "under" }, surface: "a chipped basin and a jug", optional: true }, { id: "sv-wash", kind: "washstand", label: "a small washstand", at: "wall", w: 0.6, h: 0.5, z: 3, color: "#7a5a3a", surface: "a chipped basin and a jug", unless: "sv-wash", optional: true }, ...PURPOSES.servants.storage.map(q => (q.id === "sv-wash" ? { ...q, unless: "sv-wash" } : q))] };
/* a manor's topmost servants, the lady's maid, the governess and the valet, in cots of their own */
PURPOSES.upperservants = { ...PURPOSES.servantrow, anchor: PURPOSES.servantrow.anchor.map(q => ({ ...q, label: "an upper servant's bed" })), groups: PURPOSES.servantrow.groups.slice(0, 3).map(q => ({ ...q, label: "an upper servant's bed" })) };
/* a poor inn's long room: plain beds in rows, a pack at the foot of the wall, one candle */
const COMMON_BED = { kind: "bed", sleeps: 2, label: "a plain bed with a straw mattress, shared by two guests", at: "wall", w: 1.3, h: 2, z: 1.8, color: "#bfb08a", head: "wall" };
PURPOSES.sleepingroom = {
  anchor: [ROWS(COMMON_BED, 1)], groups: [2, 3, 4, 5, 6, 7, 8].map(n => ROWS(COMMON_BED, n)),
  storage: [CANDLE_WALL("sleep-light"), { ...CANDLE_WALL("sleep-light-2"), want: { far: ["sleep-light", 4] }, optional: true }, INN_POT("sleep-pot"),
    { id: "sleep-pegs", kind: "pegs", label: "a long row of pegs with travellers' cloaks", at: "hung", w: 1.6, h: 0.2, z: 5, color: "#4f5a3a", want: { near: ["door", 2] } },
    { id: "sleep-wash", kind: "washstand", label: "a plain shared washstand", at: "wall", w: 0.8, h: 0.6, z: 3, color: "#7a5a3a", want: { window: "under" }, surface: "a chipped basin and a jug", optional: true }],
  fill: [
    { kind: "chest", label: "a luggage rack with travellers' packs", w: 1, h: 0.6, z: 2, color: "#5e3e22", at: "wall", once: true },
    { kind: "bench", label: "a plain bench along the wall", w: 1.4, h: 0.5, z: 1.5, color: C.mid, at: "wall", once: true },
    { kind: "stool", label: "a stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid, once: true },
    { kind: "pegs", label: "a row of plain wooden pegs with a cloak or two", at: "hung", w: 1.4, h: 0.2, z: 5, color: "#5b4a34" }]
};
/* a manor's children: beds of their own, a nurse's cot, a fire on the stack that rises past the room */
const MANOR_FIRE = id => [...ON_STACK({ ...FLUE, id, kinds: ["manor"] }), ...ON_STACK({ ...FLUE, id, kinds: ["manor"], means: ["humble"], label: "a small plain grate in the wall, a few coals in it" })];
/* (fourth review: the beds pointed every way): in a row, the nurse's cot by the door */
const KID_ROW = (q, i) => ({ ...q, want: i ? { row: [`kid-bed-${i}`, 0.7], axis: "kid-bed-1" } : { long: true, corner: true, door: "away" } });
/* (fifth review: a pot and a basin for the children too, and warmth where no stack rises) */
const KID_POT = { id: "kid-pot", kind: "bucket", label: "a chamber pot under a cloth", at: "wall", w: 0.5, h: 0.5, z: 1, color: "#7a6a50", want: { near: ["kid-bed-1", 0.6] }, clearOf: [["hearth"], 0.6], optional: true };
PURPOSES.nursery = { ...PURPOSES.children, storage: [PURPOSES.children.storage[0], { id: "kid-pot", kind: "bucket", label: "a chamber pot under a cloth", at: "wall", w: 0.5, h: 0.5, z: 1, color: "#7a6a50", clearOf: [["hearth"], 0.6], unless: "kid-pot", optional: true }, ...PURPOSES.children.storage.slice(1).filter(q => q.id !== "kid-wash").flatMap(q => (q.id === "kid-toys" ? [{ ...q, label: "a toy chest", optional: true }, { ...q, label: "a small toy chest", w: 0.7, h: 0.5, unless: "kid-toys", optional: true }] : [q]))],
  middle: PURPOSES.children.middle ?? [],
  anchor: [...MANOR_FIRE("kid-fire"), ...PURPOSES.children.anchor.map(q => KID_ROW(q, 0))], /* (a rich child's floor has a woven rug, not one braided from rags) */
  fill: PURPOSES.children.fill.flatMap(q => (q.kind === "rug" ? [{ ...q, once: true, means: ["humble"] }, { ...q, label: "a woven rug", color: "#7a4a3a", once: true, means: ["comfortable", "grand"] }] : [q])),
  /* (third review: three small children and nobody within call): the nurse before the third bed */
  groups: [KID_ROW(PURPOSES.children.groups.find(q => q.id === "kid-bed-2"), 1), { ...KID_ROW(PURPOSES.children.groups.find(q => q.id === "kid-bed-3"), 2), minArea: 40 },   /* (seventh review: three beds and a nurse left no floor for a pot, a basin or a toy) */
    { id: "kid-nurse", kind: "bed", label: "the nurse's narrow cot", at: "wall", w: 1, h: 2, z: 1.8, color: "#bfb08a", head: "wall", want: { near: ["door", 3] }, optional: true },
    { id: "kid-brazier", kind: "brazier", label: "a small iron brazier of glowing coals behind a guard", at: "free", unless: "kid-fire", optional: true, clearOf: [["bed", "chest", "rug"], 0.9], w: 0.7, h: 0.7, z: 3, color: "#2e3033", want: { door: "away" }, glow: "#ff8a20" },   /* (eighth review: dropped from the middle, two nurseries were left cold) */
    KID_POT, { ...PURPOSES.children.storage.find(q => q.id === "kid-wash"), kind: "washstand", surface: "a basin and a jug" }, { id: "kid-wash", kind: "washstand", label: "a small washstand with a jug and basin", at: "wall", w: 0.6, h: 0.5, z: 3, color: "#7a5636", surface: "a basin and a jug", unless: "kid-wash", optional: true }] };
PURPOSES.chamber = PURPOSES.bedroom;
PURPOSES.bestchamber = { ...PURPOSES.bedroom, anchor: [
  { ...PURPOSES.bedroom.anchor[0], w: 1.5, h: 1.8, z: 5.5, color: "#8a5a40", label: "a curtained bed with a feather mattress", means: ["comfortable"] },
  { ...PURPOSES.masterbed.anchor.find(s => s.id === "bed"), w: 1.7, h: 2, means: ["grand"] }
] };
/* Fable review 7: farmhands sleep on farmhands' cots (not a "servant's"), and wear smocks whatever the means (one pegs line) */
PURPOSES.farmhands = Object.fromEntries(Object.entries(PURPOSES.servants).map(([k, v]) => [k, Array.isArray(v) ? v.filter(st => !(st.id === "sv-pegs" && st.means?.includes("humble"))).map(st => (st.id === "sv-pegs" ? { ...st, label: "pegs with smocks, hats and work coats", means: undefined } : /^cot-/.test(st.id ?? "") ? { ...st, label: "a farmhand's narrow cot" } : st)) : v]));
/* 0.19.0 (trades and the tavern, trades.mjs): the taproom of a tavern, its neighbours' room and nobody's lodging: tables by the floor's length, the bar
   by the kitchen door with the casks behind it; what a smithy keeps under its lean-to, what a shop keeps behind; an apprentice's cot. What a smith
   works with is from the study (hearth at waist height, bellows beside it, anvil close to the fire, water, coal and bar iron to hand); no source gives a
   size, so every size here is Angel's. */
/* a table for every twelve to fifteen squares; a rich house's have chairs, the rest stools and benches */
const TAP_TABLES = (() => {
  const wood = { kind: "table", at: "free", z: 2.5, color: "#8a5e38" }, out = [], add = (id, minArea, far, list) => { for (const [i, s] of list.entries()) out.push({ id, ...wood, outOf: "bar", want: { hug: true, ...(far ? { far: [far, 0.8] } : {}) }, ...(minArea ? { minArea } : {}), ...(i ? { unless: id } : {}), ...(id === "table-1" ? {} : { optional: true }), ...s }); };
  const long = surface => ({ label: "a long trestle table with a bench either side", w: 2.4, h: 1, benches: true, benchKind: "tablebench", surface, candle: /candle/.test(surface) });
  const four = surface => [{ label: "a polished table with four chairs", w: 1.5, h: 1, chairs: 4, surface, candle: /candle/.test(surface), means: ["grand"] }, { label: "a table with four stools", w: 1.5, h: 1, chairs: 4, seat: "stool", surface, candle: /candle/.test(surface) }];
  const two = surface => ({ label: "a small square table with a stool either side", w: 0.9, h: 0.9, chairs: 2, seat: "stool", surface, candle: /candle/.test(surface) });
  const wall = surface => ({ label: "a small table against the wall with a stool", at: "wall", w: 0.9, h: 0.7, chairs: 1, seat: "stool", surface, want: { window: "under" } });
  const side = { kind: "nightstand", label: "a small polished side table with a chair drawn up to it", w: 0.8, h: 0.8, chairs: 1, surface: undefined, offWay: true, means: ["grand"] };
  const cask = { offWay: true, means: ["humble", "comfortable"], kind: "barrel", label: "an upturned cask for a table, a stool drawn up to it", w: 0.8, h: 0.8, z: 2.8, color: "#6b4a2b", chairs: 1, seat: "stool", surface: undefined };   /* (where no table goes: a narrow end of the room) */
  add("table-1", 0, null, [long("tankards, a jug of ale and a candle")]);
  add("table-2", 0, "table-1", [...four("a game of dice and three mugs"), two("a game of dice and two mugs"), wall("a mug and a crust"), side, cask]);
  add("table-3", 0, "table-2", [...four("bowls of stew and a candle"), two("a jug, two mugs and a candle"), wall("a jug and a mug"), side, cask]);
  add("table-4", 60, "table-3", [two("two mugs and a heel of bread"), wall("a bowl and a spoon"), side, cask]);
  add("table-5", 64, "table-1", [long("mugs and a platter of bread and cheese"), two("two mugs and a hand of cards"), wall("a mug and a pipe"), side, cask]);
  add("table-6", 70, "table-4", [two("a jug and two mugs"), wall("a mug and a plate"), side, cask]);
  return out;
})();
/* a grown son and his wife over a tavern: the chamber's own things, the chest by a wall where the way through takes the bed's foot */
PURPOSES.sonchamber = { ...PURPOSES.chamber, groups: PURPOSES.chamber.groups.flatMap(q => (q.id === "chest" ? [{ ...q, optional: true }, { id: "chest", kind: "chest", label: "a wooden chest of clothes and linen", at: "wall", w: 1, h: 0.65, z: 2, color: "#5e3e22", unless: "chest" }] : [q])) };
/* the best chamber over a tavern: the way through and the fire can take the bed's foot, so its chest may stand by a wall */
PURPOSES.tavchamber = { ...PURPOSES.bestchamber, groups: PURPOSES.sonchamber.groups };
PURPOSES.taproom = {
  anchor: [{ id: "hearth", kind: "hearth", label: "a broad stone fireplace with a log fire burning", at: "wall", w: 2, h: 0.8, z: 4, color: C.stone, want: { outside: true, window: "away", door: "away" }, glow: "#ff8a20",
    chimney: { label: "the tavern's stone chimney", w: 1.4, h: 0.9, z: 18, color: "#6b5a50" }, light: { kind: "hearth", bright: 20, dim: 40, color: "#ff8a20", at: "mouth" } }],
  groups: [
    { id: "bar", kind: "bar", label: "the bar, a long wooden counter", at: "wall", group: "bar", w: 3.4, h: 0.8, z: 3.5, color: "#6e4a2c", inset: 2, want: { far: ["hearth", 0.8], near: ["servedoor", 2.5] }, surface: "tankards, two jugs, a wiped cloth and a bowl of coins", minArea: 70, optional: true },
    { id: "bar", kind: "bar", label: "the bar, a long wooden counter", at: "wall", group: "bar", unless: "bar", w: 2.6, h: 0.8, z: 3.5, color: "#6e4a2c", inset: 2, want: { far: ["hearth", 0.8], near: ["servedoor", 2.5] }, surface: "tankards, a jug and a wiped cloth" },
    { id: "bar-casks", kind: "casks", label: "casks of ale on a rack behind the bar, one tapped", at: "wall", group: "bar", w: 2.4, h: 0.7, z: 3.5, color: "#6b4a2b", want: { behind: "bar", only: true }, blind: true, optional: true },
    /* (the cellar steps can take the wall behind it) */
    ...[2.4, 1.6].map(w => ({ id: "bar-casks", kind: "casks", label: "casks of ale on a rack against the wall by the bar, one tapped", at: "wall", group: "bar", w, h: 0.7, z: 3.5, color: "#6b4a2b", want: { near: ["bar", 1.6] }, within: ["bar", 1.6], blind: true, unless: "bar-casks", optional: true })),
    { id: "bar-casks", kind: "casks", label: "a cask of ale on a low stand by the bar, tapped", at: "wall", group: "bar", w: 0.9, h: 0.7, z: 3.5, color: "#6b4a2b", want: { near: ["bar", 1.6] }, within: ["bar", 1.6], unless: "bar-casks", optional: true },
    { id: "bar-casks", kind: "casks", label: "casks of ale on a rack against the wall by the bar, one tapped", at: "wall", group: "bar", w: 2.4, h: 0.7, z: 3.5, color: "#6b4a2b", want: { near: ["bar", 1.6], window: "away" }, unless: "bar-casks" },
    ...TAP_TABLES
  ],
  storage: [
    { id: "settle", kind: "bench", label: "a high-backed settle", at: "wall", w: 1.6, h: 0.6, z: 3, color: C.wood, want: { near: ["hearth", 2.5], far: ["bar-casks", 2.5] }, blind: true, outOf: "bar", offWay: true },
    { id: "tap-pegs", kind: "pegs", label: "wall pegs with cloaks and hats", at: "hung", w: 1.4, h: 0.2, z: 5, color: "#4f5a3a", want: { near: ["frontdoor", 2.5] } }
  ],
  middle: [{ id: "tap-bench", kind: "bench", label: "a bench along the wall", at: "wall", w: 1.8, h: 0.6, z: 2, color: C.wood, want: { window: "under" }, outOf: "bar", minArea: 50 }],
  fill: [
    { kind: "barrel", label: "an upturned barrel to stand a mug on", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", once: true },
    { kind: "stool", label: "a stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid, outOf: "bar" },
    { kind: "woodbox", label: "a box of firewood", w: 0.75, h: 0.7, z: 2, color: "#6e5034", at: "wall", once: true },
    { kind: "bench", label: "a low bench along the wall", w: 1.4, h: 0.5, z: 1.5, color: C.mid, at: "wall", outOf: "bar", once: true },
    { kind: "crate", label: "a crate of empty jugs", w: 0.8, h: 0.8, z: 2, color: "#8a6a44", once: true },
    { kind: "barrel", label: "an empty keg waiting for the brewer", w: 0.6, h: 0.6, z: 2.5, color: "#6b4a2b", once: true },
    { kind: "pegs", label: "a rail of pewter tankards on hooks", w: 1.4, h: 0.2, z: 5, color: "#7a6a58", at: "hung", once: true }
  ]
};
/* 0.20.0 (first review of the great houses): an inn's common room is a tavern's taproom made for travellers: the bar with room behind it, its casks at the
   server's back, tables with their stools and benches drawn, more of them the bigger the floor */
/* a rich inn's guests sit on chairs */
const RICH_SEATS = q => (q.seat === "stool" && q.chairs && !q.means ? [{ ...q, means: ["humble", "comfortable"] }, { ...q, seat: undefined, label: q.label.replace(/stool/g, "chair"), means: ["grand"] }] : [q]).map(s => (s.kind === "table" ? { ...s, clearOf: [["rug"], 1.1], roomy: s.benches ? 1.05 : 0.55, ...(s.benches ? { offWay: 3 } : {}) } : s.id?.startsWith("table") ? { ...s, roomy: 0.55 } : s));
PURPOSES.innroom = {
  ...PURPOSES.taproom,
  anchor: [{ ...PURPOSES.commonroom.anchor[0] }],
  /* (second review: the tapped casks on the guests' side of the bar: a shorter rack still goes at the keeper's back, and one beside it on his side) */
  /* (seventh review: one bar for five guest rooms or fifteen) */
  groups: [{ ...PURPOSES.taproom.groups[0], w: 4.6, minArea: 115, offHall: true }, ...PURPOSES.taproom.groups.filter(q => q.id === "bar").map(q => ({ ...q, offHall: true, optional: true, unless: "bar" })),
    /* (fourth review: the rug lay under the tables, and no seat by a big inn's fire): the hearth's own things before the tables */
    { id: "inn-rug", kind: "rug", label: "a wide woven rug before the fire", at: "front", of: "hearth", gap: 0.45, w: 2.6, h: 1.4, z: 0.05, color: C.cloth, means: ["grand"], optional: true },
    /* (ninth review: the biggest rich inn had neither, its walls all taken) */
    { id: "inn-hanging", kind: "pegs", label: "a painted cloth of a hunt along the wall", at: "hung", w: 2, h: 0.2, z: 6, color: "#6a4a5a", want: { far: ["hearth", 1.5] }, clearOf: [[["hearth", "shelves"], 0.4], [["bar", "casks"], 2.6]], means: ["grand"], optional: true },   /* (Fable, second look: behind the casks that come after it) */
    { id: "inn-pewter", kind: "shelves", label: "a tall dresser of polished pewter", at: "wall", w: 1.8, h: 0.5, z: 6.5, color: C.dark, want: { window: "away", near: ["bar", 3] }, outOf: "bar", surface: "pewter plates, jugs and candlesticks", clearOf: [["pegs"], 0.2], means: ["grand"], optional: true },
    { ...PURPOSES.taproom.storage[0], want: { near: ["hearth", 1.2], far: ["bar", 2.5] }, optional: true, minArea: 90 },
    ...PURPOSES.taproom.groups.flatMap(q => (q.id === "bar" ? [{ ...q, unless: "bar" }] : q.id !== "bar-casks" ? RICH_SEATS(q) : q.want.only ? [q, ...[1.6, 0.9].map(w => ({ ...q, w, unless: "bar-casks", ...(w < 1 ? { label: "a cask of ale on a low stand behind the bar, tapped" } : {}) }))] : q.w === 0.9 ? [1.6, 0.9].map(w => ({ ...q, w, ...(w > 1 ? { label: "two casks of ale on a low stand by the bar, one tapped" } : {}), want: { near: ["bar", 2.2], keeper: "bar" }, within: ["bar", 2.2], keeperOnly: "bar", unless: "bar-casks" })) : [])),   /* (none on the guests' side at all: the ale store is next door) */
    ...[["table-7", 82, "table-5", "long"], ["table-8", 96, "table-6", "four"], ["table-9", 110, "table-7", "four"]].map(([id, minArea, far, form]) => ({ id, kind: "table", at: "free", z: 2.5, color: "#8a5e38", outOf: "bar", optional: true, minArea, clearOf: [["rug"], 1.1], want: { hug: true, far: [far, 0.8] },
      ...(form === "long" ? { label: "a long trestle table with a bench either side", w: 2.4, h: 1, benches: true, benchKind: "tablebench", roomy: 1.05, surface: "bowls of stew, a loaf and a candle", offWay: 3, candle: true } : { label: "a table with four stools", w: 1.5, h: 1, chairs: 4, seat: "stool", roomy: 0.55, surface: "a jug, mugs and a candle", candle: true }) })).flatMap(q => (q.chairs ? [{ ...q, means: ["humble", "comfortable"] }, { ...q, means: ["grand"], seat: undefined, label: "a polished table with four chairs" }] : [q]))],
  storage: [
    /* (third review: a rich inn's common room was a poor one's) */
    /* (eighth review: the richest bar showed the least drink) */
    { id: "inn-wine", kind: "shelves", label: "a rack of wine bottles and glasses behind the bar", at: "wall", w: 1.4, h: 0.4, z: 6, color: "#5a3c22", want: { near: ["bar", 1.2], window: "away" }, within: ["bar", 2.2], keeperOnly: "bar", means: ["grand"], optional: true },
    ...[1, 2].map(i => ({ id: `inn-sconce-${i}`, kind: "lantern", label: "a brass wall lantern, lit", at: "hung", w: 0.4, h: 0.2, z: 6.5, color: "#b08a3a", clearOf: [["hearth"], 1.5], want: i === 1 ? { door: "away" } : { far: ["inn-sconce-1", 6], door: "away" }, optional: true, means: ["comfortable", "grand"], light: { kind: "lantern", bright: 15, dim: 30, color: "#ffc070", at: "mouth" } })),
    { ...PURPOSES.taproom.storage[0], unless: "settle" }, { id: "door-pegs", kind: "pegs", label: "wall pegs with travellers' cloaks", at: "hung", w: 1.2, h: 0.2, z: 5, color: "#4f5a3a", want: { near: ["frontdoor", 2.5] } }]
};
/* (sixth review: the great chamber was one room at every means): the lord's by his purse */
const LORD = { bed: { humble: ["a plain oak bed with wool curtains", "#5a6a4a"], comfortable: ["a great curtained four-poster bed", "#8a3b30"], grand: ["a great four-poster bed hung with embroidered velvet", "#6a2438"] },
  "master-rug": { humble: ["a rag rug beside the bed", "#7a6a50"], comfortable: ["a thick woven rug beside the bed", "#7a3b34"], grand: ["a wide patterned carpet beside the bed", "#6a2f3a"] }, "master-chair": { humble: ["a high-backed wooden chair", "#6e4a2c"], comfortable: ["an upholstered armchair", "#7a4a3a"], grand: ["an upholstered armchair", "#7a4a3a"] } };
const byPurse = q => (LORD[q.id] ? Object.entries(LORD[q.id]).map(([m, [label, color]]) => ({ ...q, label, color, means: [m], ...(q.id === "master-rug" && m !== "comfortable" ? (m === "grand" ? { w: 3, h: 1.8 } : { w: 1.6, h: 1 }) : {}), ...(q.id === "master-chair" ? { want: { near: ["master-flue", 1] } } : {}) })) : /jewel/.test(q.label ?? "") ? [{ ...q, means: ["comfortable", "grand"] }] : /tapestry/.test(q.label ?? "") ? [{ ...q, means: ["comfortable", "grand"] }] : [q]);
PURPOSES.manormaster = Object.fromEntries(Object.entries(PURPOSES.masterbed).map(([k, v]) => [k, Array.isArray(v) ? v.flatMap(byPurse) : v]));
PURPOSES.manormaster.storage = [{ id: "master-jewels", kind: "chest", label: "a small jewel chest", at: "wall", w: 0.6, h: 0.5, z: 1.5, color: "#5e3e22", want: { near: ["bed", 1.5] }, means: ["grand"], optional: true }, { id: "master-hanging", kind: "pegs", label: "a hanging tapestry", at: "hung", w: 1.6, h: 0.2, z: 6, color: "#6a4a5a", want: { far: ["master-flue", 1.5] }, means: ["grand"], optional: true }, ...PURPOSES.manormaster.storage];
/* (seventh review: the great bed pushed into a corner, one side to the wall; a tapestry behind the wardrobe) */
PURPOSES.manormaster.anchor = PURPOSES.manormaster.anchor.map(q => (q.id === "bed" ? { ...q, want: { ...q.want, centred: true, sides: 1 } } : q));
PURPOSES.manormaster.groups = PURPOSES.manormaster.groups.flatMap(q => (q.id === "nightstand" ? [q, { ...q, id: "nightstand-2", label: "a second carved bedside table", candle: false, clearOf: [["nightstand"], 1.9], within: ["bed", 0.5], means: ["comfortable", "grand"], optional: true }] : [q]));
{ const st = PURPOSES.manormaster.storage, h = st.find(q => q.id === "master-hanging"); PURPOSES.manormaster.storage = [...st.filter(q => q !== h), { ...h, clearOf: [["wardrobe", "nightstand", "chest", "stool", "desk", "washstand"], 0.1] }]; }
PURPOSES.manormaster.fill = PURPOSES.manormaster.fill.map(q => (/jewel/.test(q.label) ? { ...q, means: ["comfortable"] } : q));
/* a manor's parlour: its settle square to the fire */
const PARLOUR_RUG = { ...PURPOSES.parlour.groups.find(q => q.id === "rug"), gap: 0.45 };
PURPOSES.manorparlour = { ...PURPOSES.parlour, groups: PURPOSES.parlour.groups.flatMap(q => (q.id === "settle" ? [{ ...q, want: { ...q.want, square: "hearth" }, means: ["comfortable", "grand"] }, { ...q, want: { ...q.want, square: "hearth" }, means: ["humble"] }] : q.id !== "rug" ? [q]
  /* (fifth review: a poor lord's parlour had the rich one's rug) */
    : [{ ...PARLOUR_RUG, means: ["humble"], label: "a plaited rush mat before the fire", w: 2, h: 1.2, color: "#a8925e" }, { ...PARLOUR_RUG, means: ["comfortable"] }, { ...PARLOUR_RUG, means: ["grand"], label: "a great patterned carpet before the fire", w: 3.4, h: 1.8, color: "#6a2f3a" }])),
  fill: PURPOSES.parlour.fill.map(q => (q.label === "a footstool" ? { ...q, label: "a joint stool" } : q)),
  /* (seventh review: seats for three and nothing to do) */
  middle: [...PURPOSES.parlour.middle.map(q => (q.id === "writing-desk" ? { ...q, minArea: 30 } : { ...q, want: { near: ["hearth", 0.8], far: ["settle", 0.6] } })),
    ],
  storage: [{ id: "parlour-music", kind: "desk", label: "a spinet with its stool", at: "wall", w: 1.5, h: 0.6, z: 3, color: "#6a3e22", chairs: 1, seat: "stool", surface: "a sheet of music", want: { far: ["hearth", 1.5], window: "away" }, means: ["grand"], optional: true },
    { id: "parlour-cards", kind: "table", label: "a small table with a chair drawn up to it", at: "wall", w: 0.9, h: 0.8, z: 2.5, color: "#7a5434", chairs: 1, surface: "a chessboard, a cup and a candle", candle: true, want: { window: "under", far: ["hearth", 1.5] }, means: ["comfortable", "grand"], optional: true },
    ...PURPOSES.parlour.storage].map(q => (q.id === "sideboard" ? { ...q, surface: "a decanter, cups and a branched candlestick", candle: true } : q)) };   /* (third review: the evening room had no light but its fire) */
/* (eighth review: only the small poor manor has no guest chamber) */
PURPOSES.settleparlour = { ...PURPOSES.manorparlour, groups: PURPOSES.manorparlour.groups.map(q => (q.id === "settle" ? { ...q, label: "a high-backed settle that opens into a guest's bed" } : q)) };
/* a manor's dining room: the richer, the longer its table */
/* (ninth review: the longer table left the rich dining room no wall for its fire; and nothing in it told a rich table from a plain one) */
const RICH_TABLE = q => [{ ...q, means: ["humble"], surface: "a jug, pewter plates and two candlesticks" }, { ...q, means: ["comfortable"] }, { ...q, means: ["grand"], label: "a long dining table with cushioned chairs", color: "#6a3a22" }], RICH_BOARD = q => (q.id === "sideboard" ? [{ ...q, means: ["humble"], surface: "a jug, a stack of wooden trenchers and a candlestick" }, { ...q, means: ["comfortable"] }, { ...q, means: ["grand"], label: "a carved sideboard set with silver" }] : [q]);
PURPOSES.manordining = { ...PURPOSES.dining, groups: [], anchor: [...PURPOSES.dining.groups, { ...RICH_TABLE(PURPOSES.dining.anchor[0])[2], w: 3.8, chairs: 8, optional: true }, ...RICH_TABLE(PURPOSES.dining.anchor[0]).map(q => ({ ...q, unless: "dining-table" }))],
  /* (fifth review: brass sconces in the poor house alone, and never lit) */
  storage: [...PURPOSES.dining.storage.flatMap(RICH_BOARD), { id: "dining-sconces", kind: "lantern", label: "a pair of brass candle sconces", at: "hung", w: 0.8, h: 0.2, z: 6, color: "#b08a3a", means: ["comfortable", "grand"], clearOf: [["hearth", "shelves"], 0.4], optional: true, light: { kind: "candle", bright: 5, dim: 10, color: "#ffb95d", at: "mouth" } }], fill: PURPOSES.dining.fill.filter(q => !/sconces/.test(q.label)) };
/* (seventh review: dusty bottles in a poor roadside inn) */
PURPOSES.poorale = { ...PURPOSES.alestore, storage: [], fill: PURPOSES.alestore.fill.map(q => (/wine/.test(q.label) ? { ...q, label: "a small cask of cider" } : q)) };
/* what a smaller inn keeps by its kitchen: the ale, and the household's food on one shelf */
/* (fifth review: the casks took the food's walls): the shelf and the flour first */
PURPOSES.alefood = { ...PURPOSES.alestore, storage: PURPOSES.alestore.storage.map(q => (q.id === "as-wine" ? { ...q, means: ["comfortable", "grand"] } : q)), anchor: [{ id: "af-shelf", kind: "shelves", label: "a shelf of bread, cheeses and crocks", at: "wall", w: 1.4, h: 0.5, z: 6, color: "#6a4a2e", want: { window: "away" }, surface: "loaves, cheeses and crocks", optional: true }, { id: "af-flour", kind: "barrel", label: "a barrel of flour", at: "corner", w: 0.8, h: 0.8, z: 3, color: "#7a5a3a", optional: true }, ...PURPOSES.alestore.anchor.map((q, i) => ({ ...q, optional: true, ...(i ? {} : { minArea: 18 }) })), { ...PURPOSES.alestore.anchor[1], label: "a cask of ale on a low stand, tapped", w: 0.8, h: 0.7, unless: ["as-casks", "as-casks-2"] }], fill: [{ kind: "sack", label: "sacks of dried peas and beans", minArea: 18, w: 1, h: 0.8, z: 2, color: "#b49a6a", at: "wall", once: true }, ...PURPOSES.alestore.fill] };
/* (seventh review: thirty people's larder held one shelf, and no great house a drop of ale above its cellar): the household's food by the floor's length,
   its ale, a rich one's wine, and a lantern for the cook */
PURPOSES.greatlarder = { ...PURPOSES.pantry,
  storage: [{ id: "gl-ale", kind: "casks", label: "two ale casks lying on their sides on a rack, one tapped", at: "wall", w: 2, h: 1, z: 3.5, color: "#6b4a2b", want: { door: "away", window: "away" }, kinds: ["manor"], optional: true },
    { id: "gl-ale", kind: "barrel", label: "a barrel of ale", at: "wall", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", kinds: ["manor"], unless: "gl-ale", optional: true },
    ...PURPOSES.pantry.storage,
    { id: "gl-wine", kind: "rack", label: "a wine rack of dusty bottles", at: "wall", w: 1.4, h: 0.5, z: 5, color: "#5b4129", kinds: ["manor"], means: ["grand"], optional: true },
    { id: "gl-shelves", kind: "shelves", label: "a second run of shelves, of cheeses and cold meats", at: "wall", w: 1.6, h: 0.5, z: 6.5, color: "#6a4a2e", want: { far: ["pantry-shelves", 0.3] }, clearOf: [["pegs"], 0.1], surface: "cheeses, cold meats and pies", optional: true },
    { id: "gl-hams", kind: "pegs", label: "hooks hung with hams and strings of onions", at: "hung", w: 1.4, h: 0.2, z: 6, color: "#8a5a3a", clearOf: [["shelves", "rack", "casks"], 0.1], optional: true },
    { id: "gl-lantern", kind: "lantern", label: "a lantern hung on an iron bracket on the wall", at: "hung", w: 0.4, h: 0.2, z: 6.5, color: "#2e2e30", clearOf: [["shelves", "rack", "pegs", "casks"], 0.2], optional: true, light: { kind: "lantern", bright: 15, dim: 30, color: "#ffc070", at: "mouth" } }],
  middle: [{ id: "gl-slab", kind: "table", label: "a stone-topped table for cold meats", at: "free", w: 1.6, h: 0.8, z: 2.8, color: "#8a847a", surface: "a ham, a knife and a covered dish", minArea: 22, optional: true }, ...(PURPOSES.pantry.middle ?? [])],
  fill: PURPOSES.pantry.fill.filter(q => q.kind !== "pegs") };
/* a manor's study: the reading chair by its fire */
PURPOSES.manorstudy = { ...PURPOSES.study, fill: PURPOSES.study.fill.map(q => (q.label === "a small strongbox" ? { ...q, once: true } : q)), middle: PURPOSES.study.middle.map(q => ({ ...q, want: { near: ["hearth", 1.2] } })) };
/* a large manor's servants' hall: one long table with benches, a fire, their crockery, coats and boots; and the steward's room: his desk, the rents in a strongbox, his bed */
PURPOSES.servantshall = {
  anchor: [{ ...PURPOSES.dining.groups[1], label: "a wide plain hearth with a kettle over it", means: undefined, chimney: { ...PURPOSES.dining.groups[1].chimney, label: "the servants' hall's chimney" } },
    { id: "sh-table", kind: "table", label: "the servants' long scrubbed table with benches", at: "free", w: 3, h: 1, z: 2.5, color: "#a07a4e", benches: true, benchKind: "tablebench", want: { middle: true }, surface: "wooden bowls, a loaf, a jug of small ale and a candle", candle: true }],
  groups: [],
  storage: [{ id: "sh-dresser", kind: "shelves", label: "a plain dresser of crockery and wooden bowls", at: "wall", w: 1.6, h: 0.5, z: 6.5, color: C.dark, want: { window: "away" }, surface: "crockery and wooden bowls" },
    { id: "sh-pegs", kind: "pegs", label: "pegs with the servants' coats and aprons", at: "hung", w: 1.6, h: 0.2, z: 5, color: "#5b4a34", want: { near: ["door", 2] }, clearOf: [["shelves", "hearth"], 0.2], optional: true },
    { id: "sh-lantern", kind: "lantern", label: "a lantern hung on an iron bracket on the wall", at: "hung", w: 0.4, h: 0.2, z: 6.5, color: "#2e2e30", clearOf: [["shelves", "pegs"], 0.2], optional: true, light: { kind: "lantern", bright: 15, dim: 30, color: "#ffc070", at: "mouth" } }],
  fill: [{ kind: "basket", label: "a basket of mending", w: 0.6, h: 0.5, z: 1.5, color: "#9a7a4a", once: true }, { kind: "bench", label: "a boot bench with a row of muddy boots under it", w: 1.4, h: 0.5, z: 1.8, color: "#8a5e38", at: "wall", once: true }, { kind: "stool", label: "a stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid, once: true }]
};
PURPOSES.stewardroom = {
  anchor: [{ ...PURPOSES.study.groups[0], w: 1.3, label: "a small stone fireplace", want: { ...PURPOSES.study.groups[0].want }, chimney: { ...PURPOSES.study.groups[0].chimney, label: "the steward's chimney", w: 1 } },
    { id: "steward-bed", kind: "bed", label: "the steward's narrow bed with a wool blanket", at: "wall", w: 1, h: 2, z: 2, color: "#8a8a66", head: "wall", want: { corner: true, door: "away" } },
    { id: "steward-desk", kind: "desk", label: "the steward's desk with a chair, the household's accounts on it", at: "wall", w: 1.4, h: 0.7, z: 2.5, color: "#7a5434", chairs: 1, want: { window: "under", far: ["steward-bed", 0.6] }, surface: "a ledger, tally sticks, an inkwell and a candle", candle: true }],
  groups: [{ id: "steward-box", kind: "chest", label: "the iron-bound strongbox for the rents", at: "wall", w: 0.8, h: 0.6, z: 2, color: "#4a3a2c", want: { near: ["steward-bed", 0.6], door: "away" } }],
  storage: [{ id: "steward-shelf", kind: "shelves", label: "a shelf of rent rolls and ledgers", at: "wall", w: 0.9, h: 0.4, z: 6, color: C.dark, want: { window: "away" }, surface: "rent rolls, ledgers and a ring of keys", optional: true }],
  fill: [{ kind: "stool", label: "a stool for a tenant", w: 0.5, h: 0.5, z: 1.5, color: C.mid, once: true }]
};
/* a manor's good bedchambers: the fire on the stack from the room below has its wall before the bed does */
PURPOSES.familychamber = { ...PURPOSES.bedroom, middle: PURPOSES.bedroom.middle.map(q => (q.kind === "rug" ? { ...q, clearOf: [[["brazier", "hearth"], 0.6], [["bed", "chest"], 0.1]] } : q)), storage: [CLOSE_STOOL, ...PURPOSES.bedroom.storage.filter(q => q !== CLOSE_STOOL)], anchor: [...MANOR_FIRE("flue-fire"), /* (seventh review: the best guest's bed was narrower than two maids') */ ...[["a plain oak bed with a wool coverlet", "#8a8a66", ["humble"]], ["a curtained bed with a feather mattress", "#8a5a40", ["comfortable"]], ["a four-poster bed with silk curtains", "#5a3a5a", ["grand"]]].map(([label, color, means]) => ({ ...PURPOSES.bedroom.anchor[0], label, color, means, w: 1.7, z: 5.5 }))], groups: PURPOSES.bedroom.groups.flatMap(q => (q.id === "flue-fire" ? [{ id: "fam-brazier", kind: "brazier", label: "a small iron brazier of glowing coals", at: "free", unless: "flue-fire", optional: true, clearOf: [["bed", "chest", "rug"], 0.9], w: 0.7, h: 0.7, z: 3, color: "#2e3033", want: { door: "away" }, glow: "#ff8a20" }] : q.id === "chest" ? [{ ...q, optional: true }, { id: "chest", kind: "chest", label: "a wooden chest of clothes and linen", at: "wall", w: 1, h: 0.65, z: 2, color: "#5e3e22", unless: "chest", optional: true }] : [q])) };
/* the kitchen of a great household or a busy inn: a bread oven by the hearth, a stone sink, a second table to plate up on */
/* 0.20.0 (second review: half the inns' private dining rooms, six squares by five, had no fire): the fireplace takes its wall first, the table what is left */
PURPOSES.inndining = { ...PURPOSES.dining, anchor: [...PURPOSES.dining.groups, ...PURPOSES.dining.anchor.flatMap(RICH_TABLE)], groups: [], storage: PURPOSES.dining.storage.flatMap(RICH_BOARD) };
/* (third review: the "stool by the hearth" stood four squares from it, the churn out in the floor) */
const KITCHEN_STOOL = q => (q.id === "stool" ? { ...q, label: "a kitchen stool" } : q.id === "churn" ? { ...q, at: "wall", want: {} } : q);
PURPOSES.greatkitchen = { ...PURPOSES.kitchen,
  /* (the oven opens beside the hearth, both under one wide stack that goes up through the floors above) */
  anchor: PURPOSES.kitchen.anchor.map(q => ({ ...q, want: { outside: true, window: "away", corner: true }, chimney: { ...q.chimney, label: "the great kitchen's wide stone chimney", w: 2.4 } }))
    /* (sixth review: half the small manors had no oven): in the wing's long outside wall, where the oven goes beside it, never its short back one */
    .flatMap(q => [{ ...q, walls: ["w", "e"], kinds: ["manor"], optional: true }, { ...q, unless: q.id }]),
  groups: [
    { id: "bread-oven", kind: "oven", label: "a domed brick bread oven, its fire glowing", at: "wall", w: 1.35, h: 1.3, z: 5, color: C.brick, within: ["hearth", 0.25], want: { near: ["hearth", 0.1], door: "away", window: "away" }, glow: "#ff6a10", optional: true },
    /* (fifth review: a large manor's kitchen worked at one small table) */
    ...PURPOSES.kitchen.groups.map(KITCHEN_STOOL).flatMap(q => (q.id === "work-table" ? [{ ...q, label: "a long scrubbed kitchen work table", w: 3, kinds: ["manor"], minArea: 44, optional: true }, { ...q, unless: "work-table" }] : [q])),
    { id: "side-table", kind: "table", label: "a long side table for plating up", at: "wall", w: 1.8, h: 0.7, z: 2.5, color: "#8a5e38", want: { far: ["hearth", 1.5] }, surface: "stacked trenchers, a ladle and a covered dish", optional: true }],
  storage: [{ id: "sink", kind: "washstand", label: "a stone sink with a wooden pail", at: "wall", w: 1.1, h: 0.6, z: 3, color: "#7d776e", want: { window: "under", near: ["backdoor", 4] }, surface: "dirty pots and a scrubbing brush", optional: true }, ...["water-barrel", "shelves", "dresser"].map(id => PURPOSES.kitchen.storage.find(q => q.id === id))], middle:   /* (fourth review: a cellar stair pushed out the water, not the churn) */
     PURPOSES.kitchen.middle?.map(KITCHEN_STOOL) };
PURPOSES.fuelstore = {
  anchor: [{ id: "fuel-coal", kind: "coal", label: "a deep bin of charcoal", at: "wall", w: 1.8, h: 1, z: 2.5, color: "#1c1c1c" }],
  storage: [
    { id: "fuel-iron", kind: "barstock", label: "a rack of iron bars", at: "wall", w: 1.6, h: 0.8, z: 2.5, color: "#4b4038" },
    { id: "fuel-sacks", kind: "sack", label: "sacks of charcoal", at: "wall", w: 1.2, h: 0.8, z: 2, color: "#3a332c" }
  ],
  fill: [{ kind: "barrel", label: "a barrel of scrap iron", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", once: true }, { kind: "crate", label: "a crate of worn horseshoes", w: 0.8, h: 0.8, z: 2, color: "#8a6a44", once: true }, { kind: "bucket", label: "a coal shovel and a scuttle", w: 0.6, h: 0.6, z: 2, color: "#4b4038", once: true }]
};
PURPOSES.stockroom = {
  anchor: [{ id: "stock-shelves", kind: "shelves", label: "tall shelves of stock: bolts of cloth, crocks and boxes", at: "wall", w: 2.4, h: 0.5, z: 6.5, color: "#6a4a2e", want: { window: "away", door: "away" }, surface: "bolts of cloth, crocks and boxes" }],
  storage: [
    { id: "stock-crates", kind: "crate", label: "a stack of packing crates", at: "corner", w: 1, h: 1, z: 3, color: "#8a6a44" },
    { id: "stock-sacks", kind: "sack", label: "sacks of flour and dried beans", at: "wall", w: 1.6, h: 0.8, z: 2, color: "#b49a6a" },
    { id: "stock-chest", kind: "chest", label: "a long chest of better goods, corded shut", at: "wall", w: 1.3, h: 0.65, z: 2, color: "#5e3e22", minArea: 24 }
  ],
  fill: [{ kind: "barrel", label: "a barrel of nails", w: 0.7, h: 0.7, z: 2.5, color: "#6b4a2b", once: true }, { kind: "crate", label: "a crate of candles in straw", w: 0.8, h: 0.8, z: 2, color: "#8a6a44", once: true }, { kind: "sack", label: "a coil of new rope and a bale of sacking", w: 1, h: 0.8, z: 2, color: "#a08a60", once: true }]
};
PURPOSES.apprentices = Object.fromEntries(Object.entries(PURPOSES.farmhands).map(([k, v]) => [k, Array.isArray(v) ? v.map(st => (st.id === "sv-pegs" ? { ...st, label: "pegs with leather aprons and work shirts" } : /^cot-/.test(st.id ?? "") ? { ...st, label: "an apprentice's narrow cot" } : st)) : v]));
/* Fable review 7 (a manor's 25-square hallway and an inn's landing bare and dark): a lantern hung on the wall, lit after dark (no floor) */
PURPOSES.cellpassage = { storage: [] };   /* castles part 2 (slice B): the cell passage, lit only by the guard's lantern at its gate */
PURPOSES.corridor = { storage: [
  { id: "hall-lantern", kind: "pegs", label: "a lantern hung on an iron bracket on the wall", at: "hung", w: 0.4, h: 0.2, z: 6.5, color: "#2e2e30", optional: true, light: { kind: "lantern", bright: 15, dim: 30, color: "#ffc070", at: "mouth" } },
  { id: "hall-lantern-2", kind: "pegs", label: "a lantern hung on an iron bracket on the wall", at: "hung", w: 0.4, h: 0.2, z: 6.5, color: "#2e2e30", optional: true, minArea: 30, want: { far: ["hall-lantern", 8] }, light: { kind: "lantern", bright: 15, dim: 30, color: "#ffc070", at: "mouth" } }
] };
/* Fable review 24 (A1-3; the owner's rule: rows run the full length of both long walls, a head or two may sit under an arrow slit): a
   castle's garrison bunk room, the barracks' rows with as many bunks as both walls hold (bunkroom's eight is a lone tower's watch) */
/* castles part 2 (slice B): the lord's guard in the keep (four to six bunks), and the ward's barracks (an arms rack by the door; six
   bunks at medium, ten at large), each 0.8.1's rows */
PURPOSES.lordguard = { ...PURPOSES.bunkroom, groups: [...[2, 3, 4, 5, 6].map(n => BUNK(n, n > 2)), ...PURPOSES.bunkroom.groups.filter(s => s.kind !== "bunk")] };
const ARMS = { id: "barracks-arms", kind: "rack", label: "a rack of spears, crossbows and shields by the door", at: "wall", w: 2, h: 0.5, z: 6, color: "#5b4129", want: { near: ["door", 2], door: "near" } };
/* (the rack laid first, before the rows: laid after them it found no wall by the door) */
PURPOSES.barracks = { ...PURPOSES.bunkroom, anchor: [ARMS, ...PURPOSES.bunkroom.anchor], groups: [...[2, 3, 4, 5, 6].map(n => BUNK(n, n > 2)), ...PURPOSES.bunkroom.groups.filter(s => s.kind !== "bunk")] };
PURPOSES.barracksl = { ...PURPOSES.bunkroom, anchor: [ARMS, ...PURPOSES.bunkroom.anchor], groups: [...[2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => BUNK(n, n > 2)), ...PURPOSES.bunkroom.groups.filter(s => s.kind !== "bunk")] };
PURPOSES.garrison = { ...PURPOSES.bunkroom, groups: [...Array.from({ length: 23 }, (_, i) => BUNK(i + 2, i + 2 > 2)), ...PURPOSES.bunkroom.groups.filter(s => s.kind !== "bunk")] };
/* castles part 2 (slice B): a bigger keep's watch room, longer and narrower than the fort's: round shields hung along its walls (a long
   wall between two doors stood bare, its aisle past the table too narrow for anything standing) */
PURPOSES.castlewatch = { ...PURPOSES.watchroom, fill: [...PURPOSES.watchroom.fill, { kind: "pegs", label: "round wooden shields hung on the wall", w: 1.6, h: 0.2, z: 5, color: "#5b4129", at: "hung" }] };
/* castles part 2 (slice B): a great castle's captain; his sergeants sleep in the barracks, so his desk and its candle keep their wall (the
   fort's grand captain lost it to their bunk, and his room its light) */
PURPOSES.castlecaptain = { ...PURPOSES.captain, groups: PURPOSES.captain.groups.filter(s => s.id !== "cap-sergeants") };
/* ---------- castles part 2 (slice C; design doc "Castles, part 2", the wall): the wall towers and the gatehouse ---------- */
const TW_RACK = { id: "tw-rack", kind: "rack", label: "a rack of spears and crossbows", at: "wall", w: 1.4, h: 0.4, z: 6, color: "#5b4129", want: { window: "away" } };
const TW_BENCH = { id: "tw-bench", kind: "bench", label: "a plain bench along the wall for the watch", at: "wall", w: 1.6, h: 0.5, z: 1.8, color: "#8a5e38" };
const SCONCE = { kind: "lantern", label: "a lantern hung on an iron bracket on the wall", at: "hung", w: 0.4, h: 0.2, z: 6.5, color: "#2e2e30", light: { kind: "lantern", bright: 10, dim: 20, color: "#ffc070", at: "mouth" } };
/* a wall tower's ground floor: the wall's stores (no slits, a door to the ward) */
PURPOSES.wtstore = {
  anchor: [{ id: "tst-pitch", kind: "barrel", label: "barrels of pitch and lamp oil", at: "corner", w: 1.2, h: 1.2, z: 3.5, color: "#3e3428", want: { door: "away" } }],
  groups: [],
  storage: [
    { id: "tst-bolts", kind: "crate", label: "crates of crossbow bolts", at: "corner", w: 1, h: 0.9, z: 2.5, color: "#8a6a44" },
    { id: "tst-stones", kind: "rubble", label: "a heap of round stones for throwing down from the walls", at: "wall", w: 1.4, h: 0.9, z: 1.5, color: "#8a847a" },
    { id: "tst-spears", kind: "rack", label: "a rack of spare spears", at: "wall", w: 1.4, h: 0.4, z: 6, color: "#5b4129", optional: true }
  ],
  fill: [
    { kind: "sack", label: "sacks of sand against fire", w: 1.2, h: 0.7, z: 2, color: "#b49a6a", at: "wall", once: true },
    { kind: "barrel", label: "a barrel of water against fire", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", once: true },
    { kind: "woodbox", label: "bundles of spare spear shafts", w: 1.4, h: 0.5, z: 2, color: "#7a5a38", at: "wall", once: true }
  ]
};
/* its guardroom a storey up, a slit in every outward face: the brazier the watch warms its hands at, a rack of crossbows, a bench, a
   barrel of bolts */
PURPOSES.towerguard = {
  anchor: [{ id: "tg-brazier", kind: "brazier", label: "an iron brazier of coals", at: "free", w: 0.8, h: 0.8, z: 3, color: "#2e3033", want: { middle: true }, glow: "#ff8a20", light: { kind: "hearth", bright: 5, dim: 15, color: "#ff8a20", at: "mouth" } }],
  groups: [],
  storage: [
    { id: "tg-rack", kind: "rack", label: "a rack of crossbows", at: "wall", w: 1.4, h: 0.4, z: 5, color: "#5b4129", want: { window: "away" } },
    { id: "tg-bench", kind: "bench", label: "a plain bench along the wall", at: "wall", w: 1.6, h: 0.5, z: 1.8, color: "#8a5e38" },
    { id: "tg-bolts", kind: "barrel", label: "a barrel of crossbow bolts", at: "corner", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" }
  ],
  fill: [{ kind: "pegs", label: "pegs hung with the watch's cloaks", w: 1.4, h: 0.2, z: 5, color: "#4f5a3a", at: "hung", once: true }, { kind: "crate", label: "a crate of torches and lantern oil", w: 0.8, h: 0.8, z: 2, color: "#8a6a44", once: true }]
};
/* the fighting room at the walk's level, a way through between its doors onto the walk: its bench and rack placed by the shell
   (castle.mjs `wayPieces`), clear of the line between the doors */
/* (Fable review 26, C1-2: and a barrel of bolts, placed by the shell too) */
const TW_BOLTS = { id: "tw-bolts", kind: "barrel", label: "a barrel of crossbow bolts", at: "wall", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" };
PURPOSES.towerwalk = { anchor: [TW_BENCH], groups: [], storage: [TW_RACK, TW_BOLTS], fill: [] };
PURPOSES.gatewalkw = { anchor: [{ ...TW_BENCH, id: "gw-w-bench" }], groups: [], storage: [{ ...TW_RACK, id: "gw-w-rack" }, { ...TW_BOLTS, id: "gw-w-bolts" }], fill: [] };
PURPOSES.gatewalke = { anchor: [{ ...TW_BENCH, id: "gw-e-bench" }], groups: [], storage: [{ ...TW_RACK, id: "gw-e-rack" }, { ...TW_BOLTS, id: "gw-e-bolts" }], fill: [] };
/* its open roof behind the parapet: a brazier (lit when lived in), a crate of bolts against the parapet, the stair's turret */
PURPOSES.towertop = {
  anchor: [{ id: "tt-brazier", kind: "brazier", label: "an iron brazier on the tower's roof", at: "free", w: 0.8, h: 0.8, z: 3, color: "#2e3033", want: { middle: true }, glow: "#ff8a20", light: { kind: "hearth", bright: 10, dim: 20, color: "#ff9a40", at: "mouth" } }],
  groups: [],
  storage: [{ id: "tt-bolts", kind: "crate", label: "a crate of crossbow bolts against the parapet", at: "wall", w: 0.8, h: 0.8, z: 2, color: "#8a6a44" }],
  fill: []
};
/* the gatehouse: its guardroom on the ground (the gate's watch: a rack of spears, its table with a bench, a barrel of bolts, a lantern), the
   porter's lodge (his cot, his table and stool, a chest, the gate's keys on a peg), the great castle's arms store behind the lodge */
PURPOSES.gateguard = {
  /* Fable review 26 (C1-1): the table with its bench, the rack and the bolts are placed by the shell (castle.mjs `guardPieces`) clear of the
     way from the ward door to the spiral; required at every size; nothing else stands on the floor (a filler could block that way) */
  anchor: [{ id: "gg-rack", kind: "rack", label: "a rack of spears and halberds", at: "wall", w: 1.4, h: 0.4, z: 6, color: "#5b4129", want: { door: "away" } }],
  groups: [{ id: "gg-lantern", ...SCONCE, label: "the gate watch's lantern hung on an iron bracket on the wall", want: { door: "near" } }],
  storage: [
    { id: "gg-table", kind: "table", label: "the gate watch's table", at: "wall", w: 1.3, h: 0.8, z: 2.5, color: "#8a5e38" },
    { id: "gg-bench", kind: "bench", label: "a bench at the gate watch's table", at: "wall", w: 1.2, h: 0.45, z: 1.8, color: "#8a5e38" },
    { id: "gg-bolts", kind: "barrel", label: "a barrel of crossbow bolts", at: "corner", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" },
    { id: "gg-pegs", kind: "pegs", label: "pegs hung with the watch's cloaks and a horn", at: "hung", w: 1.4, h: 0.2, z: 5, color: "#4f5a3a", optional: true }
  ],
  fill: []
};
PURPOSES.porter = {
  anchor: [{ id: "porter-cot", kind: "bed", label: "the porter's narrow cot with a wool blanket", at: "wall", w: 1, h: 2, z: 1.8, color: "#bfb08a", head: "wall", want: { door: "away" } }],
  groups: [{ id: "porter-keys", kind: "pegs", label: "the gate's great keys hung on a peg by the door, with the porter's cloak", at: "hung", w: 1, h: 0.2, z: 5, color: "#4f5a3a", want: { near: ["door", 1.5] } },
    { id: "porter-lantern", ...SCONCE, label: "the porter's lantern hung on an iron bracket on the wall", optional: true },
    /* Fable review 26 (C1-1): his small table (his stool goes by it) */
    { id: "porter-table", kind: "desk", label: "the porter's small table with a candle stub and his tally sticks", at: "wall", w: 1, h: 0.7, z: 2.5, color: "#8a5e38" }],
  storage: [
    { id: "porter-chest", kind: "chest", label: "the porter's chest", at: "wall", w: 1, h: 0.6, z: 2, color: "#5e3e22" },
    { id: "porter-stool", kind: "stool", label: "the porter's stool", at: "wall", w: 0.5, h: 0.5, z: 1.5, color: "#6e4a2c", want: { near: ["porter-table", 1] } }
  ],
  fill: [{ kind: "barrel", label: "a water barrel", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", once: true }, { kind: "bench", label: "a bench by the wall for those waiting at the gate", w: 1.4, h: 0.5, z: 1.8, color: "#8a5e38", at: "wall", once: true },
    { kind: "crate", label: "a crate of torches and lantern oil", w: 0.8, h: 0.8, z: 2, color: "#8a6a44", once: true }]
};
/* castles part 4, slice H: the great castle's inner gate tower's guard room, two or three squares wide beside the passage round its spiral:
   the gate's keys on a peg by the door, the watch's lantern, a small table and a stool (no cot: the porter sleeps at the main gate) */
PURPOSES.innergate = {
  anchor: [{ id: "ig-keys", kind: "pegs", label: "the inner gate's keys hung on a peg by the door, with a horn", at: "hung", w: 1, h: 0.2, z: 5, color: "#4f5a3a", want: { near: ["door", 1.5] } }],
  groups: [{ id: "ig-lantern", ...SCONCE, label: "the gate watch's lantern hung on an iron bracket on the wall", optional: true },
    { id: "ig-table", kind: "desk", label: "the gate watch's small table with a candle stub and a dice cup", at: "wall", w: 1, h: 0.7, z: 2.5, color: "#8a5e38" }],
  storage: [{ id: "ig-stool", kind: "stool", label: "the gate watch's stool", at: "wall", w: 0.5, h: 0.5, z: 1.5, color: "#6e4a2c", want: { near: ["ig-table", 1] } }],
  fill: [{ kind: "bench", label: "a narrow bench along the wall for the watch", w: 1.2, h: 0.45, z: 1.8, color: "#8a5e38", at: "wall", once: true }, { kind: "barrel", label: "a water barrel", w: 0.7, h: 0.7, z: 3, color: "#6b4a2b", once: true }]
};
PURPOSES.gatearms = {
  anchor: [{ id: "ga-rack", kind: "rack", label: "a rack of spare spears and crossbows", at: "wall", w: 1.6, h: 0.5, z: 6, color: "#5b4129", want: { door: "away" } }],
  groups: [],
  storage: [
    { id: "ga-bolts", kind: "crate", label: "crates of crossbow bolts", at: "corner", w: 1, h: 0.9, z: 2.5, color: "#8a6a44" },
    { id: "ga-pitch", kind: "barrel", label: "barrels of pitch for the murder holes", at: "corner", w: 1.2, h: 1.2, z: 3.5, color: "#3e3428" }
  ],
  fill: [{ kind: "sack", label: "sacks of sand against fire", w: 1.2, h: 0.7, z: 2, color: "#b49a6a", at: "wall", once: true }, { kind: "woodbox", label: "a stack of spare shields", w: 1.4, h: 0.5, z: 2, color: "#5b4129", at: "wall", once: true }]
};
/* the winch room over the passage: the winch, the murder holes, the cauldron by them and the stones, all placed by the shell; a rack of
   spears and a crate of bolts against its walls */
const WINCH = { kind: "winch", label: "the portcullis winch", at: "free", w: 2.6, h: 0.8, z: 4, color: "#6e4a2c" };
const GRATE = { kind: "grate", label: "a murder hole", at: "free", w: 1.8, h: 0.8, z: 0.1, color: "#3a3a3c" };
PURPOSES.winchroom = {
  anchor: [{ id: "winch", ...WINCH }],
  groups: [{ id: "grate-1", ...GRATE }, { id: "grate-2", ...GRATE }, { id: "cauldron", kind: "cauldron", label: "an iron cauldron", at: "free", w: 0.9, h: 0.9, z: 3, color: "#2e3033" }, { id: "stones", kind: "rubble", label: "a pile of round stones", at: "free", w: 1, h: 0.9, z: 1.5, color: "#8a847a" }],
  storage: [{ id: "wr-spears", kind: "rack", label: "a rack of spears", at: "wall", w: 1.6, h: 0.5, z: 6, color: "#5b4129", want: { window: "away" } }],
  fill: [{ kind: "crate", label: "a crate of crossbow bolts", w: 0.8, h: 0.8, z: 2, color: "#8a6a44", once: true }, { kind: "barrel", label: "a barrel of water against fire", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", once: true },
    { kind: "sack", label: "sacks of sand against fire", w: 1.2, h: 0.7, z: 2, color: "#b49a6a", at: "wall", once: true }, { kind: "bench", label: "a plain bench along the wall", w: 1.6, h: 0.5, z: 1.8, color: "#8a5e38", at: "wall", once: true },
    { kind: "woodbox", label: "a stack of firewood for the cauldron", w: 1.2, h: 0.6, z: 2, color: "#6e5034", at: "wall", once: true }, { kind: "rack", label: "a rack of crossbows", w: 1.4, h: 0.4, z: 5, color: "#5b4129", at: "wall", once: true },
    { kind: "chest", label: "a chest of spare chain and iron fittings for the portcullis", w: 1, h: 0.6, z: 2, color: "#5e3e22", at: "wall", once: true }, { kind: "barrel", label: "a barrel of pitch for the cauldron", w: 0.8, h: 0.8, z: 3, color: "#3e3428", once: true }]
};
PURPOSES.winchroomL = { ...PURPOSES.winchroom, anchor: [{ id: "winch", ...WINCH }, { id: "winch-2", ...WINCH }] };
/* the open platform over the gate: everything on it placed by the shell (the braziers, the bell, the bolts) */
const PLAT = [{ id: "bell", kind: "alarmbell", label: "the alarm bell", at: "free", w: 0.6, h: 0.6, z: 6, color: "#5a5048" }, { id: "brazier-1", kind: "brazier", label: "a brazier", at: "free", w: 0.6, h: 0.6, z: 3, color: "#2e3033" }, { id: "bolts", kind: "crate", label: "a crate of bolts", at: "free", w: 0.8, h: 0.6, z: 1.5, color: "#6b4e30" }];
PURPOSES.gateplatform = { anchor: PLAT, groups: [{ id: "brazier-2", kind: "brazier", label: "a brazier", at: "free", w: 0.6, h: 0.6, z: 3, color: "#2e3033" }], storage: [], fill: [] };
PURPOSES.gateplatformL = { anchor: PLAT, groups: [], storage: [], fill: [] };
export const kitOf = r => PURPOSES[r.kit] ?? PURPOSES[r.purpose];

/* ---------- geometry ---------- */
const EPS = 0.02;
const overlapArea = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const hits = (a, b, m = 0) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > EPS - m && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > EPS - m;
const centre = p => [p.x + p.w / 2, p.y + p.h / 2];
const dist = (a, b) => { const [ax, ay] = centre(a), [bx, by] = centre(b); return Math.hypot(ax - bx, ay - by); };
/** Distance between two boxes' edges (0 when touching or overlapping). */
const gap = (a, b) => Math.hypot(Math.max(0, a.x - (b.x + b.w), b.x - (a.x + a.w)), Math.max(0, a.y - (b.y + b.h), b.y - (a.y + a.h)));
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const hashOf = str => [...String(str)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const r3 = v => Math.round(v * 1000) / 1000;
const FACE = { n: "s", s: "n", e: "w", w: "e" };   /* a piece against the north wall faces south, into the room */

/** 0.20.0: whether the stretch of room r's wall behind box p is an outside wall, where only part of that side is (a kitchen half behind the common
    room): asked only for a room that says so (`partOut`, greathouses.mjs). */
function outBehind(floor, r, side, p) {
  if (!r.partOut) return false; const ns = side === "n" || side === "s", l = side === "n" ? r.y : side === "s" ? r.y + r.h : side === "w" ? r.x : r.x + r.w, t0 = (ns ? p.x : p.y) - 0.4, t1 = (ns ? p.x + p.w : p.y + p.h) + 0.4;
  return !floor.rooms.some(q => q !== r && ({ n: q.y + q.h, s: q.y, w: q.x + q.w, e: q.x })[side] === l && (ns ? q.x < t1 && q.x + q.w > t0 : q.y < t1 && q.y + q.h > t0));
}
/** The room's four walls as sides: which wall line, which way into the room, and whether it is an outside wall. */
function sides(floor, r) {
  const outer = (a, b) => floor.walls.some(w => w.kind === "outer" && [a, b].every(p => {
    const cross = (w.b[0] - w.a[0]) * (p[1] - w.a[1]) - (w.b[1] - w.a[1]) * (p[0] - w.a[0]); if (Math.abs(cross) > 1e-6) return false;
    const t = ((p[0] - w.a[0]) * (w.b[0] - w.a[0]) + (p[1] - w.a[1]) * (w.b[1] - w.a[1])) / ((w.b[0] - w.a[0]) ** 2 + (w.b[1] - w.a[1]) ** 2); return t > -1e-6 && t < 1 + 1e-6; }));
  return [
    { side: "n", len: r.w, outside: outer([r.x, r.y], [r.x + r.w, r.y]) },
    { side: "s", len: r.w, outside: outer([r.x, r.y + r.h], [r.x + r.w, r.y + r.h]) },
    { side: "w", len: r.h, outside: outer([r.x, r.y], [r.x, r.y + r.h]) },
    { side: "e", len: r.h, outside: outer([r.x + r.w, r.y], [r.x + r.w, r.y + r.h]) }
  ];
}
/** A box against side `s` of room `r`, `along` squares along it, `w` along the wall and `h` deep, `inset` off the wall. */
function onSide(r, s, along, w, h, inset = 0.1) {
  if (s === "n") return { x: r.x + along, y: r.y + inset, w, h };
  if (s === "s") return { x: r.x + along, y: r.y + r.h - inset - h, w, h };
  if (s === "w") return { x: r.x + inset, y: r.y + along, w: h, h: w };
  return { x: r.x + r.w - inset - h, y: r.y + along, w: h, h: w };
}
/** The openings on a side of a room, as [from, to] along it. */
function openingsOn(floor, r, s, kind) {
  return floor.openings.filter(o => o.kind === kind).flatMap(o => {
    const [x0, y0] = o.a, [x1, y1] = o.b;
    if ((s === "n" || s === "s") && y0 === y1 && y0 === (s === "n" ? r.y : r.y + r.h) && Math.max(x0, x1) > r.x && Math.min(x0, x1) < r.x + r.w) return [[Math.min(x0, x1) - r.x, Math.max(x0, x1) - r.x]];
    if ((s === "w" || s === "e") && x0 === x1 && x0 === (s === "w" ? r.x : r.x + r.w) && Math.max(y0, y1) > r.y && Math.min(y0, y1) < r.y + r.h) return [[Math.min(y0, y1) - r.y, Math.max(y0, y1) - r.y]];
    return [];
  });
}
/* 0.7.0: an empty doorway or archway (`gap`: a crypt's) is a way in like a door; a keep's yett (an iron grille, a `portcullis` standing open
   inside its door) too */
const doorsOf = (floor, r) => floor.openings.filter(o => (o.kind === "door" || o.kind === "gap" || o.kind === "portcullis") &&
  (() => { const [x0, y0] = o.a, [x1, y1] = o.b; return y0 === y1 ? (y0 === r.y || y0 === r.y + r.h) && Math.min(x0, x1) >= r.x - EPS && Math.max(x0, x1) <= r.x + r.w + EPS : (x0 === r.x || x0 === r.x + r.w) && Math.min(y0, y1) >= r.y - EPS && Math.max(y0, y1) <= r.y + r.h + EPS; })());
/** The square just inside a room at a door. */
function doorSquare(o, r) {
  const [x0, y0] = o.a, [x1, y1] = o.b;
  if (y0 === y1) { const x = Math.min(x0, x1); return { x, y: y0 === r.y ? r.y : r.y + r.h - 1, w: 1, h: 1 }; }
  const y = Math.min(y0, y1); return { x: x0 === r.x ? r.x : r.x + r.w - 1, y, w: 1, h: 1 };
}

/* ---------- the rule check for one candidate ---------- */
/** The clear floor a piece needs (the catalogue's use side on its face). */
function useZone(p) {
  const k = kindOf(p), c = k.clear ?? 0; if (!k.use || !c) return [];
  if (k.use === "all") return [{ x: p.x - c, y: p.y - c, w: p.w + 2 * c, h: c }, { x: p.x - c, y: p.y + p.h, w: p.w + 2 * c, h: c }, { x: p.x - c, y: p.y, w: c, h: p.h }, { x: p.x + p.w, y: p.y, w: c, h: p.h }];
  const f = p.face ?? "s";
  return [f === "n" ? { x: p.x, y: p.y - c, w: p.w, h: c } : f === "s" ? { x: p.x, y: p.y + p.h, w: p.w, h: c } : f === "w" ? { x: p.x - c, y: p.y, w: c, h: p.h } : { x: p.x + p.w, y: p.y, w: c, h: p.h }];
}
const sameGroup = (a, b) => (a.group && a.group === b.group) || a.part === b.id || b.part === a.id || (a.part && a.part === b.part);
const pegs = p => kindOf(p).hung && /\bpegs\b/.test(p.label ?? "");
const stands = p => { const k = kindOf(p); return !k.flat && !k.hung && !p.on; };   /* as place.mjs standing: an outside piece counts where it reaches in */

/** Whether a token one square wide can still reach every door of the room, and every standing piece's use side.
    Works on half squares: a token stands where a 2 x 2 block of half squares is free of every standing piece. */
export function reachable(floor, r, pieces) {
  const H = 2, W = r.w * H, Ht = r.h * H, free = [];
  /* 0.4.0: stairs and a stairwell are walked on, not round: they block nothing, and a room on a cellar or an upper floor is entered by them */
  /* 0.8.1 (Fable review 2 of the bunk rows): a flight is walked onto only at the end it faces (the stairs' foot, the stairwell's head: a
     railed hole or a climb along the rest), so it blocks like a piece and its way in is the square off that end */
  const stairs = pieces.filter(p => p.stair && hits(p, r)), block = pieces.filter(p => !p.post && ((stands(p) && !kindOf(p).walk) || p.stair) && hits(p, r));   /* (0.16.0: a post on a crossing of the grid shuts no square) */
  const mouth = p => { const f = p.face, cx = Math.floor(p.x + p.w / 2), cy = Math.floor(p.y + p.h / 2);
    return f === "e" ? { x: Math.round(p.x + p.w), y: cy, w: 1, h: 1 } : f === "w" ? { x: Math.round(p.x) - 1, y: cy, w: 1, h: 1 } : f === "s" ? { x: cx, y: Math.round(p.y + p.h), w: 1, h: 1 } : f === "n" ? { x: cx, y: Math.round(p.y) - 1, w: 1, h: 1 } : { x: Math.floor(p.x), y: Math.floor(p.y), w: 1, h: 1 }; };
  for (let i = 0; i < W; i++) { free[i] = []; for (let j = 0; j < Ht; j++) { const c = { x: r.x + i / H + 0.05, y: r.y + j / H + 0.05, w: 1 / H - 0.1, h: 1 / H - 0.1 }; free[i][j] = !block.some(p => hits(p, c)); } }
  const ok = (i, j) => i >= 0 && j >= 0 && i + 1 < W && j + 1 < Ht && free[i][j] && free[i + 1][j] && free[i][j + 1] && free[i + 1][j + 1];
  /* a stair with no `face` has no way in of its own (0.8.1 code review) */
  const doors = [...doorsOf(floor, r).map(o => doorSquare(o, r)), ...stairs.filter(p => p.face).map(mouth).filter(m => m.x >= r.x && m.y >= r.y && m.x < r.x + r.w && m.y < r.y + r.h)];
  /* a room with no way in at all (its flight opens outside it) has nothing to walk to */
  if (!doors.length) return true;
  const start = doors.map(d => [Math.round((d.x - r.x) * H), Math.round((d.y - r.y) * H)]).filter(([i, j]) => ok(i, j));
  if (start.length < doors.length || !start.length) return false;
  const flood = (from, okf) => { const seen = new Set(from.map(([i, j]) => `${i},${j}`)), q = [...from];
    while (q.length) { const [i, j] = q.pop(); for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${i + di},${j + dj}`; if (!seen.has(k) && okf(i + di, j + dj)) { seen.add(k); q.push([i + di, j + dj]); } } }
    return seen; };
  /* from one way in, so every other door and flight's end must join it (0.8.1, Fable review 4 of the bunk rows: a flight's end boxed in
     by a bunk counted as reached because the walk started there too); 0.8.2 (u-20): no part the flights alone cut off is excused any
     more, since the stair placer no longer makes one (floors.mjs flightCut) */
  const seeds = [start[0]];
  const seen = flood(seeds, ok);
  if (!start.every(([i, j]) => seen.has(`${i},${j}`))) return false;
  const at = b => { for (const k of seen) { const [i, j] = k.split(",").map(Number); if (hits({ x: r.x + i / H, y: r.y + j / H, w: 1, h: 1 }, b, 0.01)) return true; } return false; };
  if (!doors.every(at)) return false;
  for (const p of block) for (const z of useZone(p)) { const zr = clip(z, r); if (zr && !at(zr)) return false; }
  /* round 2 of Fable's review (unit check fl-*): no bare square shut in a pocket (a corner between a fireplace and a wardrobe) */
  /* (as the check walks it: square to square by their middles, a square shut when a piece covers its middle) */
  /* (0.8.1: a square only the flights shut in, as the corner between two flights, is the stair's own, not a pocket the furniture made) */
  const walk = only => { const shut = (x, y) => only.some(p => hits(p, { x: x + 0.45, y: y + 0.45, w: 0.1, h: 0.1 }));
    const sq0 = doors.map(d => [Math.floor(d.x + 0.5), Math.floor(d.y + 0.5)]).filter(([x, y]) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h && !shut(x, y));
    const met = new Set(sq0.map(q => q.join(","))), sq = [...sq0];
    while (sq.length) { const [x, y] = sq.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
      if (!met.has(k) && nx >= r.x && ny >= r.y && nx < r.x + r.w && ny < r.y + r.h && !shut(nx, ny)) { met.add(k); sq.push([nx, ny]); } } }
    return { shut, met }; };
  const all = walk(block), bare = walk(stairs);
  for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) if (!all.shut(x, y) && !all.met.has(`${x},${y}`) && bare.met.has(`${x},${y}`)) return false;
  /* 0.20.0 (inns and manors): and none behind a low piece either, a stool in a corner a token could stand on and never get to */
  if (WARM.has(floor)) { const hard = walk(block.filter(p => p.stair || fightOf(p).moves));
    for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) if (!hard.shut(x, y) && !hard.met.has(`${x},${y}`) && bare.met.has(`${x},${y}`)) return false; }
  return true;
}
const clip = (z, r) => { const x0 = Math.max(z.x, r.x), y0 = Math.max(z.y, r.y), x1 = Math.min(z.x + z.w, r.x + r.w), y1 = Math.min(z.y + z.h, r.y + r.h); return x1 - x0 > EPS && y1 - y0 > EPS ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null; };

/** Why a piece may not stand there, or "" when it may. */
export function illegal(floor, r, p, pieces) {
  if (p.x < r.x - EPS || p.y < r.y - EPS || p.x + p.w > r.x + r.w + EPS || p.y + p.h > r.y + r.h + EPS) return "outside its room";
  const mine = stands(p);
  for (const q of pieces) {
    if (kindOf(q).flat || kindOf(p).flat) { if (kindOf(q).flat && kindOf(p).flat && hits(p, q)) return "rug on rug"; continue; }
    if (q.on || p.on) continue;
    /* 0.8.3 (Fable review 17): clothes pegs hang on a bare stretch of wall: hung over a cot, a table, a washstand or a wardrobe, the painter
       moved them, or laid the clothes on the floor. Sconces, hangings and pictures may hang over furniture */
    if (pegs(p) && stands(q) && hits(q, { x: p.x - 0.4, y: p.y - 0.4, w: p.w + 0.8, h: p.h + 0.8 })) return `pegs over ${q.id}`;
    /* (a piece of the room's own placed after them, in a later pass, keeps off them too; a filler on a bare stretch may stand there) */
    if (pegs(q) && mine && !/-fill-\d+$/.test(p.id ?? "") && hits(p, { x: q.x - 0.4, y: q.y - 0.4, w: q.w + 0.8, h: q.h + 0.8 })) return `in front of ${q.id}`;
    if (kindOf(q).hung !== kindOf(p).hung) continue;
    if (hits(p, q)) return `overlaps ${q.id}`;
    /* 0.16.0 (Fable review 72): no coals against an oak post */
    if (q.post && p.kind === "brazier" && hits({ x: p.x - 0.5, y: p.y - 0.5, w: p.w + 1, h: p.h + 1 }, q)) return `coals against ${q.id}`;
    if (!mine || !stands(q) || sameGroup(p, q)) continue;
    if (useZone(q).some(z => hits(p, z))) return `in ${q.id}'s clear floor`;
    /* (an outside piece only where it reaches past the wall's thickness into the room, as the check counts it) */
    const qf = !kindOf(q).outside ? q : (() => { const b = { x: Math.max(q.x, r.x + 0.25), y: Math.max(q.y, r.y + 0.25), x1: Math.min(q.x + q.w, r.x + r.w - 0.25), y1: Math.min(q.y + q.h, r.y + r.h - 0.25) }; return b.x1 - b.x > EPS && b.y1 - b.y > EPS ? { x: b.x, y: b.y, w: b.x1 - b.x, h: b.y1 - b.y } : null; })();
    if (qf && !q.post && useZone(p).some(z => hits(qf, z))) return `its clear floor holds ${q.id}`;
  }
  /* a hung piece (pegs) never hangs across a door or a window */
  /* 0.8.1 (Fable review 5 of the bunk rows): nothing hung over a flight, where no one can reach it */
  if (kindOf(p).hung && pieces.some(q => q.stair && hits({ x: p.x - 0.5, y: p.y - 0.5, w: p.w + 1, h: p.h + 1 }, q))) return "hung over a flight";
  if (kindOf(p).hung) { for (const o of floor.openings) { const [x0, y0] = o.a, [x1, y1] = o.b, ob = { x: Math.min(x0, x1) - 0.1, y: Math.min(y0, y1) - 0.1, w: Math.abs(x1 - x0) + 0.2, h: Math.abs(y1 - y0) + 0.2 }; if (hits(p, ob)) return "hung across an opening"; } return ""; }
  if (!mine && !kindOf(p).flat) return "";
  /* doors: nothing standing in the squares on either side; a rug lies flat and may */
  for (const o of floor.openings.filter(o => o.kind === "door" || o.kind === "gap" || o.kind === "portcullis")) {   /* (a keep's yett too) */
    const [x0, y0] = o.a, [x1, y1] = o.b, sq = y0 === y1 ? [{ x: Math.min(x0, x1), y: y0 - 1, w: 1, h: 1 }, { x: Math.min(x0, x1), y: y0, w: 1, h: 1 }] : [{ x: x0 - 1, y: Math.min(y0, y1), w: 1, h: 1 }, { x: x0, y: Math.min(y0, y1), w: 1, h: 1 }];
    if (mine && sq.some(s => hits(p, s))) return "in a door's square";
  }
  if (mine && kindOf(p).tall) for (const o of floor.openings.filter(o => o.kind === "window")) {
    const [x0, y0] = o.a, [x1, y1] = o.b, sq = y0 === y1 ? [{ x: Math.min(x0, x1), y: y0 - 1, w: 1, h: 1 }, { x: Math.min(x0, x1), y: y0, w: 1, h: 1 }] : [{ x: x0 - 1, y: Math.min(y0, y1), w: 1, h: 1 }, { x: x0, y: Math.min(y0, y1), w: 1, h: 1 }];
    if (sq.some(s => hits(p, s))) return "tall against a window";
  }
  return "";
}

/* ---------- candidates and scores ---------- */
/** 0.8.1: an upper floor's chimney stacks, carried up from the ground floor after furnishing (carryChimneys): a piece kept clear of
    "chimney" keeps clear of them too, before they are laid */
/** whether a piece's middle is in room r */
const inside = (q, r) => { const cx = q.x + q.w / 2, cy = q.y + q.h / 2; return cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h; };
const STACKS = new WeakMap();
/** 0.20.0: the floors of an inn or a manor, whose bedding and wardrobes keep off the fire (`warmGap`) */
const WARM = new WeakSet();
const AFLAME = new Set(["hearth", "brazier"]);
/** how far apart a piece of kind a and one of kind b stand, one of them a fire: bedding a square, anything else that burns half of one */
const warmGap = (a, b) => { const q = AFLAME.has(a) ? b : AFLAME.has(b) ? a : null; return !q || AFLAME.has(q) ? 0 : q === "bed" ? 0.9 : ["wardrobe", "desk", "chest", "chair", "shelves"].includes(q) ? 0.45 : q === "rug" ? 0.3 : 0; };
/** 0.8.1 (Fable review 3 of the bunk rows): rooms whose bunk rows keep every head off a window (bestWay sets it where the rows still hold
    four bunks, or as many as they would without it) */
const SLITS = new WeakMap();
function candidates(floor, r, step, placed) {
  /* 0.8.1: a row's turn is a rule, not a wish: a bunk lies as the row's first, or not at all; a middle row stands on the room's middle line */
  const want = step.want ?? {}, ax = want.axis && placed.find(p => p.id === want.axis), mr = want.midRow && placed.find(p => p.id === want.midRow);
  let out = candidates0(floor, r, step, placed);
  if (ax?._wall || mr?._wall) out = out.filter(c => ax?._wall ? !c.wall || c.wall === ax._wall || c.wall === FACE[ax._wall]
    : (mr._wall === "w" || mr._wall === "e" ? c.w > c.h && Math.abs(c.x + c.w / 2 - (r.x + r.w / 2)) < 0.3 : c.h > c.w && Math.abs(c.y + c.h / 2 - (r.y + r.h / 2)) < 0.3));
  /* 0.19.0 (Fable reviews): `blind` keeps a piece off every window; `offWay` keeps it out of the way in: two squares deep (or as many as it says) before the front door and
     the door the household serves by; `outOf: id` keeps guests from behind a bar; `within: [id, d]` holds it to d squares of a piece */
  if (step.blind) out = out.filter(c => !c.wall || !openingsOn(floor, r, c.wall, "window").some(([a, b]) => a < c.along + (c.wall === "n" || c.wall === "s" ? c.w : c.h) - 0.05 && b > c.along + 0.05));
  if (step.offWay || step.offDoors) { const ways = doorsOf(floor, r).filter(o => step.offDoors || o.front || o.serve).map(o => { const q = doorSquare(o, r), ns = o.a[1] === o.b[1], n = step.offDoors || step.offWay === true ? 2 : step.offWay; return ns ? { x: q.x, y: q.y - (q.y > r.y + r.h / 2 ? n - 1 : 0), w: 1, h: n } : { x: q.x - (q.x > r.x + r.w / 2 ? n - 1 : 0), y: q.y, w: n, h: 1 }; }); out = out.filter(c => !ways.some(w => hits(w, c))); }
  /* `offLine`: the forge and its anvil stand clear of the wide door's line, however deep the room, and of the two squares inside the door from the home, wherever they can: those
     places are marked and tried first, the others after (code review: dropped here, one smithy in ten had no forge, because none of the first would hold it) */
  /* (fourth review: a child's bed against the open fire, a wardrobe a foot from one) */
  if (WARM.has(floor) && r.purpose !== "greathall" && r.purpose !== "commonroom" && !step.square) { const near = placed.filter(p => inside(p, r) && warmGap(step.kind, p.kind)); if (near.length) out = out.filter(c => near.every(p => Math.hypot(Math.max(0, p.x - (c.x + c.w), c.x - (p.x + p.w)), Math.max(0, p.y - (c.y + c.h), c.y - (p.y + p.h))) >= warmGap(step.kind, p.kind))); }
  /* (code review: a chest hard against a hall's open fire, a tapestry and a night candle hung over the flames) */
  if (WARM.has(floor) && r.purpose === "greathall" && step.kind === "chest") out = out.filter(c => !placed.some(p => p.kind === "hearth" && hits(p, { x: c.x - 0.45, y: c.y - 0.45, w: c.w + 0.9, h: c.h + 0.9 })));
  if (WARM.has(floor) && step.at === "hung") { const off = out.filter(c => !placed.some(p => p.kind === "hearth" && hits(p, { x: c.x - 0.1, y: c.y - 0.1, w: c.w + 0.2, h: c.h + 0.2 }))); if (off.length || step.kind !== "lantern") out = off; }
  if (step.offLine) { const serve = doorsOf(floor, r).filter(o => o.serve).map(o => { const q = doorSquare(o, r); return o.a[1] === o.b[1] ? { x: q.x, y: q.y - (q.y > r.y + r.h / 2 ? 1 : 0), w: 1, h: 2 } : { x: q.x - (q.x > r.x + r.w / 2 ? 1 : 0), y: q.y, w: 2, h: 1 }; });
    const wide = doorsOf(floor, r).filter(o => o.front && o.pair), ns = o => o.a[1] === o.b[1];
    const off = out.filter(c => !serve.some(w => hits(w, c)) && !wide.some(o => ns(o) ? c.x < Math.max(o.a[0], o.b[0]) && c.x + c.w > Math.min(o.a[0], o.b[0]) : c.y < Math.max(o.a[1], o.b[1]) && c.y + c.h > Math.min(o.a[1], o.b[1]))); for (const c of off) c.off = 1; if (step.offLine === "only") out = off; }
  if (step.outOf) { const q = placed.find(p => p.id === step.outOf); if (q) {   /* (at the end by the way through to the kitchen the strip runs on to the wall) */
    const ns = q.face === "s" || q.face === "n", way = doorsOf(floor, r).find(o => o.serve), w = way && doorSquare(way, r), lo = ns ? q.x : q.y, len = ns ? q.w : q.h, r0 = ns ? r.x : r.y, r1 = r0 + (ns ? r.w : r.h), t = w ? (ns ? w.x : w.y) + 0.5 : null;
    /* (and a square past its casks where they stand beyond its end, or on to the wall when only a corner is left there) */
    const k = placed.find(p => p.id === `${step.outOf}-casks`), k0 = k ? (ns ? k.x : k.y) : lo, k1 = k ? k0 + (ns ? k.w : k.h) : lo + len, past0 = k0 < lo ? (k0 - r0 < 4 ? r0 : k0 - 1) : lo - 1.2, past1 = k1 > lo + len ? (r1 - k1 < 4 ? r1 : k1 + 1) : lo + len + 1.2;
    const a = t != null && t < lo + len / 2 ? r0 : Math.min(lo - 1.2, past0), b = t != null && t >= lo + len / 2 ? r1 : Math.max(lo + len + 1.2, past1);
    const box = q.face === "s" ? { x: a, y: r.y, w: b - a, h: q.y + q.h - r.y } : q.face === "n" ? { x: a, y: q.y, w: b - a, h: r.y + r.h - q.y } : q.face === "e" ? { x: r.x, y: a, w: q.x + q.w - r.x, h: b - a } : { x: q.x, y: a, w: r.x + r.w - q.x, h: b - a };
    out = out.filter(c => !hits(c, box)); } }
  /* 0.20.0 (third review: the inn's only way to the stairs ran behind the bar): a bar whose own strip, from its front to the wall, holds the stair hall's door is left */
  if (step.offHall) { const halls = doorsOf(floor, r).filter(o => /stair hall/.test(o.label ?? "")).map(o => doorSquare(o, r)); if (halls.length) out = out.filter(c => { const s = c.wall === "n" ? { x: c.x, y: r.y, w: c.w, h: c.y + c.h - r.y } : c.wall === "s" ? { x: c.x, y: c.y, w: c.w, h: r.y + r.h - c.y } : c.wall === "w" ? { x: r.x, y: c.y, w: c.x + c.w - r.x, h: c.h } : { x: c.x, y: c.y, w: r.x + r.w - c.x, h: c.h }; return !halls.some(q => hits(s, { x: q.x, y: q.y, w: 1, h: 1 })); }); }
  if (step.within) { const q = placed.find(p => p.id === step.within[0]); out = q ? out.filter(c => Math.hypot(Math.max(0, q.x - c.x - c.w, c.x - q.x - q.w), Math.max(0, q.y - c.y - c.h, c.y - q.y - q.h)) <= step.within[1]) : []; }
  if (step.keeperOnly) { const q = placed.find(p => p.id === step.keeperOnly || p.id?.endsWith(`-${step.keeperOnly}`)); if (q) out = out.filter(c => (q.face === "s" ? c.y + c.h <= q.y + q.h : q.face === "n" ? c.y >= q.y : q.face === "e" ? c.x + c.w <= q.x + q.w : c.x >= q.x)); }
  /* 0.19.0 (Fable review: flour sacks under the hoist): nothing stands on a mill's sack traps, or where the sacks come down */
  const hoist = floor.pieces?.filter(p => /sack-(trap|landing)/.test(p.id ?? "") && inside(p, r)) ?? []; if (hoist.length) out = out.filter(c => !hoist.some(p => hits(p, c)));
  /* 0.8.1 (Fable review 1 of the bunk rows): `clearOf: [[kinds], d]` keeps a piece d squares clear of every placed piece of those kinds
     (a brazier off the bunks and the stairs, a bunk a square off a flight); `slitsClear`: no bunk's head across a window, so the watch
     can reach its slits */
  /* (a list of such pairs gives each kind its own distance) */
  /* ("flush" as a third item: hard against it is fine too, never a gap a token can't use; Fable review 2: a bunk 0.35 off a stair's end) */
  if (step.clearOf) for (const [kinds, d, flush] of Array.isArray(step.clearOf[0][0]) ? step.clearOf : [step.clearOf]) {
    const them = [...placed.filter(p => inside(p, r)), ...(kinds.includes("chimney") ? STACKS.get(floor) ?? [] : [])].filter(p => kinds.includes(p.kind) || (kinds.includes("stair") && p.stair));   /* (this room's own: not through a wall) */
    out = out.filter(c => them.every(p => { const g = Math.hypot(Math.max(0, p.x - (c.x + c.w), c.x - (p.x + p.w)), Math.max(0, p.y - (c.y + c.h), c.y - (p.y + p.h))); return g >= d - 0.05 || (flush && g <= 0.15); })); }
  if (step.slitsClear || (step.kind === "bunk" && step.at === "wall" && SLITS.get(r))) out = out.filter(c => !c.wall || !openingsOn(floor, r, c.wall, "window").some(([a, b]) => { const span = c.wall === "n" || c.wall === "s" ? c.w : c.h; return a < c.along + span - 0.15 && b > c.along + 0.15;   /* (a bunk's edge a tenth over a slit's jamb leaves the slit clear) */ }));
  /* and never nearer than the row's gap to a like piece on the same wall (a row restarted from a corner ran up close to the first row's end) */
  /* 0.19.0: `behind` with `only`: along the bar's own back, or not at all */
  if (want.only) { const q = placed.find(p => p.id === want.behind); if (q) out = out.filter(c => c.wall && FACE[c.wall] === q.face && (q.face === "s" || q.face === "n" ? Math.min(c.x + c.w, q.x + q.w) - Math.max(c.x, q.x) : Math.min(c.y + c.h, q.y + q.h) - Math.max(c.y, q.y)) >= Math.min(1.2, c.wall === "n" || c.wall === "s" ? c.w : c.h)); }
  if (want.row && step.at === "wall") { const g = want.row[1], like = placed.filter(p => p.kind === step.kind && p._wall && inside(p, r));
    out = out.filter(c => !like.some(p => { if (p._wall !== c.wall) return false; const ns = c.wall === "n" || c.wall === "s", d = ns ? Math.max(c.x - (p.x + p.w), p.x - (c.x + c.w)) : Math.max(c.y - (p.y + p.h), p.y - (c.y + c.h)); return d < g - 0.05; })); }
  /* a middle row's bunks the same gap apart (Fable review 1's sheet: two stood touching) */
  if (want.row && step.at === "free") { const g = want.row[1], like = placed.filter(p => p.kind === step.kind && !p._wall && inside(p, r));
    out = out.filter(c => !like.some(p => Math.hypot(Math.max(0, p.x - (c.x + c.w), c.x - (p.x + p.w)), Math.max(0, p.y - (c.y + c.h), c.y - (p.y + p.h))) < g - 0.05)); }
  return out;
}
function candidates0(floor, r, step, placed) {
  const out = [], STEP = 0.25, w = step.w, h = step.h, inset = step.inset ?? (kindOf(step).hung ? 0 : 0.1);
  const byId = id => placed.find(p => p.id === id);
  if (step.at === "wall" || step.at === "corner" || step.at === "hung") {
    /* `walls`: only those sides (a watermill's meal bin keeps off the west and east walls, where the wheel's axle may come in: Fable review 2) */
    /* castles part 2 (slice B): a fire whose stack would rise against a curtain wall's stone never takes that wall (a castle's building
       marks those faces `blind`, not kept with the place: castle.mjs) */
    /* (`outer`: an outside wall only, a garderobe's chute through the outer face) */
    for (const s of sides(floor, r).filter(x => (!step.walls || step.walls.includes(x.side)) && !(step.chimney && r.blind?.includes(x.side)) && (!step.outer || x.outside) && !(step.kind === "stall" && r.back && x.side !== r.back))) for (let a = 0.1; a <= s.len - w - 0.1 + 1e-6; a += STEP) {   /* a tenth of a square off the side walls too */
      if (step.at === "corner" && !(a < 0.3 || a > s.len - w - 0.3)) continue;
      const box = onSide(r, s.side, a, w, h, inset); out.push({ ...box, face: FACE[s.side], wall: s.side, outside: s.outside || outBehind(floor, r, s.side, box), along: a, len: s.len, room: r });
    }
  } else if (step.at === "free") {
    /* 0.8.0 (Fable review 2 prep): a piece that rolls out of a door (a coach) lies end-on to it, its long side square to that wall */
    const onEdge = o => o.a[1] === o.b[1] ? (o.a[1] === r.y || o.a[1] === r.y + r.h) && Math.min(o.a[0], o.b[0]) >= r.x && Math.max(o.a[0], o.b[0]) <= r.x + r.w
      : (o.a[0] === r.x || o.a[0] === r.x + r.w) && Math.min(o.a[1], o.b[1]) >= r.y && Math.max(o.a[1], o.b[1]) <= r.y + r.h;
    const fd = step.pointAt && floor.openings.find(o => o.kind === "door" && o.front && onEdge(o)), across = fd && fd.a[1] === fd.b[1];
    const turns = w === h ? [[w, h]] : fd ? [across ? [Math.min(w, h), Math.max(w, h)] : [Math.max(w, h), Math.min(w, h)]] : [[w, h], [h, w]];
    /* 0.20.0 (Fable, second look: every manor's coach half behind the jamb of its own doors): `inDoor` true stands square behind the middle of both leaves, false out of
       their way; the middle is a spot of its own, off the half-square grid */
    const leaves = fd && step.want?.inDoor != null ? floor.openings.filter(o => o.kind === "door" && o.front && onEdge(o)).flatMap(o => [o.a, o.b]).map(q => q[across ? 0 : 1]) : null, span = leaves && [Math.min(...leaves), Math.max(...leaves)];
    if (span && step.want.inDoor) for (const [ww, hh] of turns) for (let d = 0.5; d <= (across ? r.h - hh : r.w - ww) - 0.5 + 1e-6; d += STEP) { const mid = (span[0] + span[1]) / 2; out.push({ x: across ? mid - ww / 2 : r.x + d, y: across ? r.y + d : mid - hh / 2, w: ww, h: hh, face: across ? (fd.a[1] === r.y ? "n" : "s") : fd.a[0] === r.x ? "w" : "e", inDoor: "middle" }); }
    for (const [ww, hh] of turns) for (let x = r.x + 0.5; x <= r.x + r.w - ww - 0.5 + 1e-6; x += STEP) for (let y = r.y + 0.5; y <= r.y + r.h - hh - 0.5 + 1e-6; y += STEP) out.push({ x, y, w: ww, h: hh, ...(fd ? { face: across ? (fd.a[1] === r.y ? "n" : "s") : fd.a[0] === r.x ? "w" : "e" } : {}), ...(span ? { inDoor: across ? x < span[1] && x + ww > span[0] : y < span[1] && y + hh > span[0] } : {}) });
  } else if (step.at === "front" || step.at === "foot" || step.at === "behind") {
    const host = byId(step.of); if (!host) return [];
    const f = host.face ?? "s", g = step.gap ?? 0.1;   /* (`gap`: a manor's rug, a strip of bare floor off the hearthstone, where the free paintings scorched it) */
    let box;
    if (step.at === "front") box = f === "s" ? { x: host.x + host.w / 2 - w / 2, y: host.y + host.h + g, w, h } : f === "n" ? { x: host.x + host.w / 2 - w / 2, y: host.y - g - h, w, h } : f === "e" ? { x: host.x + host.w + g, y: host.y + host.h / 2 - w / 2, w: h, h: w } : { x: host.x - g - h, y: host.y + host.h / 2 - w / 2, w: h, h: w };
    else if (step.at === "behind") box = f === "s" ? { x: host.x + host.w / 2 - w / 2, y: host.y - g - h, w, h } : f === "n" ? { x: host.x + host.w / 2 - w / 2, y: host.y + host.h + g, w, h } : f === "e" ? { x: host.x - g - h, y: host.y + host.h / 2 - w / 2, w: h, h: w } : { x: host.x + host.w + g, y: host.y + host.h / 2 - w / 2, w: h, h: w };
    else { /* the foot of a bed: the end away from its head */
      const head = host.headAt; box = head === "n" ? { x: host.x + host.w / 2 - w / 2, y: host.y + host.h + g, w, h } : head === "s" ? { x: host.x + host.w / 2 - w / 2, y: host.y - g - h, w, h } : head === "w" ? { x: host.x + host.w + g, y: host.y + host.h / 2 - w / 2, w: h, h: w } : { x: host.x - g - h, y: host.y + host.h / 2 - w / 2, w: h, h: w };
      box.face = FACE[head]; }
    if (box) { box.x = Math.min(Math.max(box.x, r.x + 0.05), r.x + r.w - box.w - 0.05); box.y = Math.min(Math.max(box.y, r.y + 0.05), r.y + r.h - box.h - 0.05); out.push({ ...box, face: box.face ?? f }); }
  }
  /* 0.16.0 (C53, the owner's rule of fire and hay): in a castle or a keep no hay within four squares of a room that does hot work, whether it
     stands on the same floor plan or against this building's end (`fires`, castle.mjs) */
  if (kindOf(step).hay) { const hot = [...floor.rooms.filter(q => q !== r && HOT_WORK.has(q.purpose)), ...(r.fires === "n" ? [{ x: r.x, y: r.y, w: r.w, h: 0 }] : r.fires === "s" ? [{ x: r.x, y: r.y + r.h, w: r.w, h: 0 }] : [])];
    return out.filter(c => hot.every(q => gap(c, q) >= 4)); }
  return out;
}

function score(floor, r, step, c, placed, rand) {
  const want = step.want ?? {}, byId = id => id === "door" ? null : placed.find(p => p.id === id);
  let s = rand() * 0.6;   /* the layout number: sways near-equal spots, never past a real wish */
  const doors = doorsOf(floor, r).map(o => ({ o, sq: doorSquare(o, r) }));
  if (want.outside) s += c.outside ? 10 : -10;
  const wins = c.wall ? openingsOn(floor, r, c.wall, "window") : [];
  const span = c.wall ? [c.along, c.along + (c.wall === "n" || c.wall === "s" ? c.w : c.h)] : null;
  const underWin = span ? wins.some(([a, b]) => a < span[1] - 0.2 && b > span[0] + 0.2) : false;
  if (want.window === "under") s += underWin ? 4 : 0;
  if (want.window === "away") s -= underWin ? 4 : 0;
  if (want.door === "away") s += Math.min(6, Math.min(...doors.map(d => gap(c, d.sq)), 6));
  if (want.inDoor != null) s += want.inDoor ? (c.inDoor === "middle" ? 8 : 0) : c.inDoor ? -12 : 0;
  if (want.door === "far-front") { const front = doors.filter(d => d.o.front); if (front.length) s += Math.min(...front.map(d => gap(c, d.sq))) * 1.5; }
  /* a shop counter looks at the way in: its working side turned towards the front door */
  if (want.faceDoor && c.face) { const fd = doors.find(d => d.o.front); if (fd) { const [cx, cy] = centre(c), [dx, dy] = centre(fd.sq), l = Math.hypot(dx - cx, dy - cy) || 1, v = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[c.face]; s += 8 * ((dx - cx) * v[0] + (dy - cy) * v[1]) / l; } }
  /* 0.8.2 (Fable reviews 8 and 9 of the bunk rows: a small tower's table stood free mid-floor beside one row of bunks): where every bunk
     of the room lies on one wall, the table stands against the wall facing them, not in the middle */
  const row1 = want.byRow ? [...new Set(placed.filter(p => p.kind === "bunk" && p._wall && inside(p, r)).map(p => p._wall))] : [];
  if (row1.length === 1) { const w = FACE[row1[0]], d = w === "n" ? c.y - r.y : w === "s" ? r.y + r.h - (c.y + c.h) : w === "w" ? c.x - r.x : r.x + r.w - (c.x + c.w); s -= d * 4; s += Math.min(3, ...doors.map(x => gap(c, x.sq)), 3); }   /* (and off a door in that wall: code review) */
  else if (want.middle) s -= dist(c, { x: r.x + r.w / 2, y: r.y + r.h / 2, w: 0, h: 0 }) * 1.5;
  if (want.near) { const [id, d] = want.near, q = id === "door" ? doors.map(d => d.sq).sort((a, b) => gap(c, a) - gap(c, b))[0] : id === "frontdoor" ? doors.find(x => x.o.front)?.sq : id === "backdoor" ? doors.find(x => !x.o.front)?.sq : id === "kitchendoor" ? doors.find(x => /kitchen/.test(x.o.label ?? ""))?.sq : id === "yarddoor" ? doors.find(x => /yard door/.test(x.o.label ?? ""))?.sq : id === "servedoor" ? doors.find(x => x.o.serve)?.sq ?? doors.find(x => !x.o.front)?.sq : byId(id);
    if (q) { const g = gap(c, q); s += g <= d ? 5 - g : -(g - d) * 2; } }
  /* 0.8.1: rows of like pieces (a barracks' bunks). `long`: against a long side of the room; `corner`: from a corner of its wall; `axis`:
     on the same wall as that piece or the one facing it, so every piece lies the same way round; `row`: side by side with that piece on
     its wall, `g` squares apart; `midRow`: standing free, turned as that piece and on the room's middle line across its rows */
  if (want.long != null && c.wall) s += (c.len >= Math.max(r.w, r.h) - 1e-6) === !!want.long ? 6 : -6;   /* false: the short walls (bothWays) */
  if (want.corner && c.wall) { const along = c.wall === "n" || c.wall === "s" ? c.w : c.h; s -= Math.min(c.along, c.len - c.along - along) * 1.5; }
  if (want.axis && c.wall) { const q = byId(want.axis); if (q?._wall) s += c.wall === q._wall || c.wall === FACE[q._wall] ? 4 : -12; }
  if (want.row) { const [id, g] = want.row, onWall = c.wall ? placed.filter(p => p.kind === step.kind && p._wall === c.wall && inside(p, r)) : [];
    /* the row goes on from the nearest like piece on this wall (Fable review 1: not only the step before, which may have been left out) */
    const q = c.wall ? onWall.sort((a, b) => gap(c, a) - gap(c, b))[0] : byId(id);
    if (!q && c.wall) { const opp = placed.filter(p => p.kind === step.kind && p._wall === FACE[c.wall] && inside(p, r)), ns = c.wall === "n" || c.wall === "s";
      /* a fresh wall: in line across the aisle with a bunk on the facing wall */
      if (opp.some(p => Math.abs((ns ? p.x : p.y) - (ns ? c.x : c.y)) < 0.05)) s += 3; }
    if (q && (c.wall ? q._wall === c.wall : true)) { const ns = c.wall ? c.wall === "n" || c.wall === "s" : q.w > q.h === c.w > c.h ? q.w < q.h : true;
      const d = ns ? Math.max(c.x - (q.x + q.w), q.x - (c.x + c.w)) : Math.max(c.y - (q.y + q.h), q.y - (c.y + c.h));
      const lined = ns ? Math.abs(c.y - q.y) < 0.05 : Math.abs(c.x - q.x) < 0.05;
      s += lined && d >= g - 0.05 ? 10 - Math.abs(d - g) * 4 : -4; }
    else if (c.wall) { const along = c.wall === "n" || c.wall === "s" ? c.w : c.h; s -= Math.min(c.along, c.len - c.along - along) * 1.5; } }
  /* 0.8.1 (Fable review 2 of the rows: rows half a square out across the aisle): every bunk of a barracks on one pitch, counted from the
     first bunk (its width and the row's gap), so foot faces foot across the aisle and the middle row lines up with the wall rows */
  if ((want.row || want.midRow) && step.kind === "bunk") { const o = byId(want.axis ?? want.midRow) ?? placed.find(p => p.kind === step.kind && p._wall && inside(p, r));
    if (o) { const P = Math.min(o.w, o.h) + BUNK_GAP, across = o.w > o.h, d = (((across ? c.y - o.y : c.x - o.x) % P) + P) % P, off = Math.min(d, P - d);
      s += off < 0.1 ? 5 : -off * 5; } }
  if (want.midRow) { const q = byId(want.midRow); if (q?._wall) { const ew = q._wall === "w" || q._wall === "e";
    s += (ew ? c.w > c.h : c.h > c.w) ? 0 : -20; s -= (ew ? Math.abs(c.x + c.w / 2 - (r.x + r.w / 2)) : Math.abs(c.y + c.h / 2 - (r.y + r.h / 2))) * 8; } }
  /* 0.19.0: `hug`: along a wall or in a corner, the middle left to walk (a taproom's tables) */
  if (want.hug) { const gx = Math.min(c.x - r.x, r.x + r.w - c.x - c.w), gy = Math.min(c.y - r.y, r.y + r.h - c.y - c.h); s -= Math.min(gx, gy) * 2 + Math.max(gx, gy) * 0.4; }
  /* 0.20.0: a hall's axis runs from the screen at its low end (greathouses.mjs) to its high end. `high`: across the high end, that many squares off its
     wall; `lane`: long side along the axis, that many squares off the middle line */
  if (want.high != null || want.lane != null) { const scr = floor.openings.find(o => /carved screen/.test(o.label ?? "") && onRoom(o, r));
    if (scr) { const ew = scr.a[0] === scr.b[0], lowAt = ew ? scr.a[0] : scr.a[1], a0 = ew ? r.x : r.y, a1 = ew ? r.x + r.w : r.y + r.h, c0 = ew ? c.x : c.y, c1 = c0 + (ew ? c.w : c.h), mid = ew ? c.y + c.h / 2 - r.y - r.h / 2 : c.x + c.w / 2 - r.x - r.w / 2, off = lowAt === a0 ? a1 - c1 : c0 - a0;
      if (want.high != null) s += ((c.w > c.h) === ew ? -20 : 0) - Math.abs(off - want.high) * 5 - Math.abs(mid) * 2;
      else s += ((c.w > c.h) === ew ? 0 : -20) - Math.abs(Math.abs(mid) - want.lane) * 4 - Math.abs(off - (a1 - a0) * 0.62) * 0.6 - Math.max(0, 2 - (lowAt === a0 ? c0 - a0 : a1 - c1)) * 4;   /* (seventh review: a table's end one square inside the screen's opening) */
      /* `level`: side by side with another table, both ends in line */
      const q = want.level && byId(want.level); if (q) { const q0 = ew ? q.x : q.y; s -= Math.min(Math.abs(q0 - c0), Math.abs(q0 + (ew ? q.w : q.h) - c1)) * 6; } } }
  /* 0.20.0: `over`: on the wall a table's sitters have at their backs, behind its middle; `square`: long side to a fire's mouth, not end on */
  if (want.over && c.wall) { const q = byId(want.over); if (q) { const ns = q.w > q.h, back = ns ? (q.y - r.y < r.y + r.h - q.y - q.h ? "n" : "s") : q.x - r.x < r.x + r.w - q.x - q.w ? "w" : "e";
    s += (c.wall === back ? 10 : -4) - (c.wall === back ? Math.abs(ns ? c.x + c.w / 2 - q.x - q.w / 2 : c.y + c.h / 2 - q.y - q.h / 2) * 3 : 0); } }
  /* `keeper`: not past the line of a bar's front, on its customers' side */
  if (want.keeper) { const q = byId(want.keeper), [cx, cy] = centre(c); if (q && (q.face === "s" ? cy > q.y + q.h : q.face === "n" ? cy < q.y : q.face === "e" ? cx > q.x + q.w : cx < q.x)) s -= 12; }
  if (want.square) { const q = byId(want.square); if (q?._wall) s += (q._wall === "n" || q._wall === "s") === c.w > c.h ? 3 : -8; }
  if (want.far) { const [id, d] = want.far, q = byId(id); if (q) { const g = gap(c, q); s += g >= d ? 1 : -(d - g) * 3; } }
  /* 0.8.2 (Fable review 11: a grand crypt's pillars at 19,6 and 20,14 while all else mirrors on the hall's axis): a pair mirrors its
     partner across the axis that runs to a wall piece (the altar): the line through its middle, square to its wall */
  if (want.mirror) { const [id, to] = want.mirror, q = byId(id), a = byId(to); if (q && a?._wall) { const ew = a._wall === "e" || a._wall === "w";
    const ax = a.x + a.w / 2, ay = a.y + a.h / 2, tx = ew ? q.x : 2 * ax - q.x - c.w, ty = ew ? 2 * ay - q.y - c.h : q.y;
    s += 8 - Math.hypot(c.x - tx, c.y - ty) * 3; } }
  if (want.mouth) { const [id, lo, hi] = want.mouth, q = byId(id); if (q) { const m = mouthPoint(q, (lo + hi) / 2), [cx, cy] = centre(c); s += 6 - Math.hypot(cx - m[0], cy - m[1]) * 3; } }
  if (want.beside) { const [id] = want.beside, q = byId(id); if (q) { const hp = headPoint(q), [cx, cy] = centre(c); s += 6 - Math.hypot(cx - hp[0], cy - hp[1]) * 4; } }
  /* 0.20.0: so many squares clear on both sides of it (a great bed is got into from either) */
  if (want.sides && c.wall) { const along = c.wall === "n" || c.wall === "s" ? c.w : c.h; s -= Math.max(0, want.sides - Math.min(c.along, c.len - c.along - along)) * 8; }
  if (want.centred && c.wall) { const along = c.wall === "n" || c.wall === "s" ? c.w : c.h; s -= Math.abs(c.along + along / 2 - c.len / 2) * 1.2; }
  if (want.behind) { const q = byId(want.behind); if (q && c.wall && FACE[c.wall] === q.face) { const span = q.face === "s" || q.face === "n" ? Math.min(c.x + c.w, q.x + q.w) - Math.max(c.x, q.x) : Math.min(c.y + c.h, q.y + q.h) - Math.max(c.y, q.y); s += 4 - gap(c, q) + 3 * Math.max(0, span); } }
  /* storage keeps off the middle of a wall run opposite the door, so lanes stay open: a small pull to corners */
  if (step.pass === "storage" && c.wall && step.at !== "hung") s += Math.max(0, 1 - Math.min(c.along, c.len - c.along - (c.wall === "n" || c.wall === "s" ? c.w : c.h)) / 3) * 0.5;
  return s;
}
/** Whether an opening lies on one of room r's walls. */
function onRoom(o, r) { const v = o.a[0] === o.b[0], t = Math.min(v ? o.a[1] : o.a[0], v ? o.b[1] : o.b[0]); return v ? (o.a[0] === r.x || o.a[0] === r.x + r.w) && t >= r.y && t < r.y + r.h : (o.a[1] === r.y || o.a[1] === r.y + r.h) && t >= r.x && t < r.x + r.w; }
/** A point in front of a piece's working side, `d` squares out. */
function mouthPoint(p, d) { const [cx, cy] = centre(p), f = p.face ?? "s"; return f === "e" ? [p.x + p.w + d, cy] : f === "w" ? [p.x - d, cy] : f === "n" ? [cx, p.y - d] : [cx, p.y + p.h + d]; }
/** Beside a bed's head, on its open side. */
function headPoint(b) {
  const h = b.headAt ?? "n", f = b.face, side = f === "w" ? b.x - 0.4 : f === "e" ? b.x + b.w + 0.4 : f === "n" ? b.y - 0.4 : b.y + b.h + 0.4;
  return h === "n" ? [side, b.y + 0.35] : h === "s" ? [side, b.y + b.h - 0.35] : h === "w" ? [b.x + 0.35, side] : [b.x + b.w - 0.35, side];
}

/** How many grid squares the pieces touch. */
function spoiled(ps) {
  const seen = new Set();
  for (const p of ps) for (let x = Math.floor(p.x + EPS); x < p.x + p.w - EPS; x++) for (let y = Math.floor(p.y + EPS); y < p.y + p.h - EPS; y++) seen.add(`${x},${y}`);
  return seen.size;
}
/** 0.19.0 (code review: sacks and the axle shut a mill's front door off from its stores): a watermill's axle comes in after the furnishing, from the
    west or the east wall to the gear, so the room is kept walkable with it on either side, where the bare room is. */
function axleWays(floor, r, placed) {
  const gear = r.purpose === "millroom" && placed.find(p => p.kind === "gear" && /water wheel/.test(p.label)); if (!gear) return [];
  const y = gear.y + gear.h / 2 - 0.2, east = gear.x + gear.w, bare = placed.filter(p => p.stair || p.kind === "gear");
  return [{ x: r.x, w: gear.x - r.x }, { x: east, w: r.x + r.w - east }].map((q, i) => ({ id: `axle-${i}`, kind: "axle", y, h: 0.4, z: 3.5, ...q })).filter(a => a.w > 0.3 && reachable(floor, r, [...bare, a]));
}
/** Places one step in its room: the best legal candidate that keeps the room reachable, or null. */
function place1(floor, r, step, placed, rand, only = () => true) {
  /* each square a piece (with its chairs) spoils for fighting costs a little, so pieces sit square to the grid where they can */
  const cands = candidates(floor, r, step, placed).filter(only).map(c => { const p = piece(step, c); return { c, s: score(floor, r, step, c, placed, rand) - 0.6 * spoiled([p, ...companions(step, p, r)].filter(stands)) }; }).sort((a, b) => (b.c.off ?? 0) - (a.c.off ?? 0) || b.s - a.s);
  const axles = axleWays(floor, r, placed);
  for (const { c } of cands) {
    const p = piece(step, c);
    if (axles.length && stands(p) && axles.some(q => hits(p, q))) continue;   /* (nor anything in the axle's own way) */
    /* (an upper floor's chimney stacks count already: they are laid after the furnishing, where they stand below) */
    const env = [...placed, ...(STACKS.get(floor) ?? [])];
    if (illegal(floor, r, p, env)) continue;
    /* 0.20.0: no roof post among the seats of a high table */
    if (step.roomy && placed.some(q => q.bears && hits({ x: p.x - step.roomy, y: p.y - step.roomy, w: p.w + 2 * step.roomy, h: p.h + 2 * step.roomy }, q))) continue;
    const extra = companions(step, p, r);
    if (extra.some(e => illegal(floor, r, e, [...env, p]))) continue;
    if (stands(p) && (!reachable(floor, r, [...placed, p, ...extra]) || axles.some(a => !reachable(floor, r, [...placed, p, ...extra, a])))) continue;
    if (step.chimney && !chimneyFits(floor, r, p, step, placed)) continue;
    if (step.centreFlue && !(STACKS.get(floor) ?? []).some(st => Math.min(Math.abs(st.x + st.w / 2 - p.x - p.w / 2), Math.abs(st.y + st.h / 2 - p.y - p.h / 2)) <= 0.3 && hits(chimneyFor(p, { chimney: { w: 0.8, h: 0.5 } }), st))) continue;   /* (its own stack: another across the house lined up too) */
    if (step.flue && !(STACKS.get(floor) ?? []).some(st => hits(chimneyFor(p, { chimney: { w: 0.8, h: 0.5 } }), st))) continue;
    return [p, ...extra];
  }
  return null;
}
function piece(step, c) {
  const p = { id: step.id, kind: step.kind, label: step.label, x: r3(c.x), y: r3(c.y), w: r3(c.w), h: r3(c.h), z: step.z, color: step.color };
  for (const k of ["group", "glow", "surface", "water", "plural", "bears", "sleeps", "roomy"]) if (step[k] != null) p[k] = step[k];
  if (kindOf(p).use || c.face) p.face = c.face ?? "s";
  if (step.head === "wall" && c.wall) { p.head = c.wall; p.headAt = c.wall; p.face = longSide(p, c.wall, c.room); }
  if (c.wall) p._wall = c.wall;
  return p;
}
/** A bed against a wall by its head: its use side is the long side away from the nearer side wall. */
function longSide(p, head, r) {
  if (head === "n" || head === "s") return p.x - r.x <= r.x + r.w - (p.x + p.w) ? "e" : "w";
  return p.y - r.y <= r.y + r.h - (p.y + p.h) ? "s" : "n";
}
/** Pieces that come with a step: chairs round a table, the anvil on its stump. */
function companions(step, p, r) {
  const out = [];
  /* 0.20.0: a high table's seats, all on the side by the wall, the lord's great chair in the middle */
  if (step.highSeats) { const long = p.w >= p.h, n = step.highSeats, near = long ? p.y - r.y < r.y + r.h - p.y - p.h : p.x - r.x < r.x + r.w - p.x - p.w;
    for (let i = 0; i < n; i++) { const mid = i === (n - 1) / 2, cw = mid ? 0.7 : 0.55, t = (i + 0.5) / n, a = (long ? p.x + p.w * t : p.y + p.h * t) - cw / 2, o = near ? (long ? p.y : p.x) - cw - 0.1 : (long ? p.y + p.h : p.x + p.w) + 0.1;
      out.push({ id: `${p.id}-chair-${i + 1}`, kind: "chair", label: mid ? "the lord's high-backed chair" : "a chair at the high table", x: r3(long ? a : o), y: r3(long ? o : a), w: cw, h: cw, z: mid ? 4 : 3, color: mid ? "#7a4a3a" : "#6e4a2c", part: p.id }); } }
  /* 0.8.1 (Fable review 2 of the bunk rows): a barracks bunk brings its footlocker at its foot, so a bunk stands only where its locker can */
  if (step.footlocker) { const L = step.footlocker, g = 0.1, hd = p.headAt ?? (p.w > p.h ? "w" : "n"), along = hd === "n" || hd === "s";
    const box = hd === "n" ? { x: p.x + p.w / 2 - L.w / 2, y: p.y + p.h + g } : hd === "s" ? { x: p.x + p.w / 2 - L.w / 2, y: p.y - g - L.h } : hd === "w" ? { x: p.x + p.w + g, y: p.y + p.h / 2 - L.w / 2 } : { x: p.x - g - L.h, y: p.y + p.h / 2 - L.w / 2 };
    out.push({ id: /bunk-\d+$/.test(p.id) ? p.id.replace(/bunk-(\d+)$/, "locker-$1") : `${p.id}-locker`, kind: "chest", label: L.label, x: r3(box.x), y: r3(box.y), w: along ? L.w : L.h, h: along ? L.h : L.w, z: L.z, color: L.color, face: FACE[hd], part: p.id }); }
  if (step.top) out.push({ id: step.top.id, kind: step.top.kind, label: step.top.label, x: r3(p.x + (p.w - step.top.w) / 2), y: r3(p.y + (p.h - step.top.h) / 2 + 0.05), w: step.top.w, h: step.top.h, z: step.top.z, color: step.top.color, on: p.id, group: p.group });
  /* Fable review 24 (A1-2): a table's benches, one along each long side (`benches`) */
  if (step.benches) { const long = p.w >= p.h, bh = 0.45, g = 0.1;
    for (const side of [0, 1]) { const b = long ? { x: p.x + 0.1, y: side ? p.y + p.h + g : p.y - g - bh, w: p.w - 0.2, h: bh } : { x: side ? p.x + p.w + g : p.x - g - bh, y: p.y + 0.1, w: bh, h: p.h - 0.2 };
      out.push({ id: `${p.id}-bench-${side + 1}`, kind: step.benchKind ?? "bench", label: "a bench at the table", x: r3(b.x), y: r3(b.y), w: r3(b.w), h: r3(b.h), z: 1.8, color: "#7a5434", part: p.id }); } }
  const seat = step.seat === "stool" ? { kind: "stool", label: "a stool at the table" } : { kind: "chair", label: "a chair" }, seatZ = step.seat === "stool" ? 2 : 3;
  if (step.chairs === 1) {   /* one chair, on the side the table is used from */
    const cw = 0.55, f = p.face ?? "s", cx = p.x + p.w / 2 - cw / 2, cy = p.y + p.h / 2 - cw / 2;
    const c = f === "n" ? { x: cx, y: p.y - cw - 0.1 } : f === "s" ? { x: cx, y: p.y + p.h + 0.1 } : f === "w" ? { x: p.x - cw - 0.1, y: cy } : { x: p.x + p.w + 0.1, y: cy };
    out.push({ id: `${p.id}-chair-1`, ...seat, x: r3(c.x), y: r3(c.y), w: cw, h: cw, z: seatZ, color: "#6e4a2c", part: p.id });
  } else if (step.chairs) {
    const long = p.w >= p.h, n = step.chairs / 2, cw = 0.55;
    for (let i = 0; i < n; i++) for (const side of [0, 1]) {
      const t = (i + 0.5) / n;
      const c = long ? { x: p.x + p.w * t - cw / 2, y: side ? p.y + p.h + 0.1 : p.y - cw - 0.1 } : { x: side ? p.x + p.w + 0.1 : p.x - cw - 0.1, y: p.y + p.h * t - cw / 2 };
      out.push({ id: `${p.id}-chair-${i * 2 + side + 1}`, ...seat, x: r3(c.x), y: r3(c.y), w: cw, h: cw, z: seatZ, color: "#6e4a2c", part: p.id });
    }
  }
  return out;
}
/** A hearth or forge needs its chimney outside the wall behind it, clear of every other outside piece and inside the map. */
function chimneyFits(floor, r, p, step, placed = []) {
  const ch = chimneyFor(p, step), place = floor._place; if (!ch) return false;
  if (!sides(floor, r).find(s => s.side === p._wall)?.outside && !outBehind(floor, r, p._wall, p)) return false;                       /* only through an outside wall */
  if (ch.x < 0 || ch.y < 0 || (place && (ch.x + ch.w > place.cols || ch.y + ch.h > place.rows))) return false;
  if (floor.rooms.some(q => overlapArea(ch, q) > 0.01)) return false;                                /* never into another room */
  if (placed.some(q => kindOf(q).outside && hits(ch, q))) return false;                               /* clear of the woodpile and other chimneys */
  for (const o of floor.openings) { const [x0, y0] = o.a, [x1, y1] = o.b, sq = y0 === y1 ? { x: Math.min(x0, x1), y: y0 - 1, w: 1, h: 2 } : { x: x0 - 1, y: Math.min(y0, y1), w: 2, h: 1 }; if (hits(ch, sq)) return false; }
  return true;
}
/** 0.8.3: whether a ground-floor stack rises past one of room r's walls on this upper floor (outside it, against its wall). */
function onStack(floor, r) {
  return (STACKS.get(floor) ?? []).some(st => hits(st, { x: r.x - 1.2, y: r.y - 1.2, w: r.w + 2.4, h: r.h + 2.4 }) && !hits(st, { x: r.x + 0.3, y: r.y + 0.3, w: r.w - 0.6, h: r.h - 0.6 })
    && !floor.rooms.some(q => q !== r && hits(st, { x: q.x + 0.3, y: q.y + 0.3, w: q.w - 0.6, h: q.h - 0.6 })));
}
function chimneyFor(p, step) {
  const c = step.chimney, s = p._wall; if (!c || !s) return null;
  const [cx, cy] = centre(p), t = 0.06;
  if (s === "n") return { x: cx - c.w / 2, y: p.y - 0.1 - t - c.h, w: c.w, h: c.h };
  if (s === "s") return { x: cx - c.w / 2, y: p.y + p.h + 0.1 + t, w: c.w, h: c.h };
  if (s === "w") return { x: p.x - 0.1 - t - c.h, y: cy - c.w / 2, w: c.h, h: c.w };
  return { x: p.x + p.w + 0.1 + t, y: cy - c.w / 2, w: c.h, h: c.w };
}

/* ---------- the five passes ---------- */
/** Furnishes every room of a shell's floor (rooms with a `purpose` in PURPOSES) and returns the place with pieces and lights.
    `seed` sways near-equal choices only. A piece that can't be placed is named in `furnished.missed` (furnishProblems reports it). */
export function furnish(shell, { seed = 1 } = {}) {
  const all = (seats, dine = 4) => { const place = JSON.parse(JSON.stringify(shell)), missed = [], skipped = [];
    /* castles part 2 (slice B): a room's `blind` faces (no fire's stack there) are not kept with the place, so carried past the copy here */
    /* (castles part 4, slice B, Fable B-5: and a castle range's `back`, its curtain side: a stable's stalls stand in one row along it) */
    shell.floors.forEach((f, i) => f.rooms.forEach((r, j) => { for (const k of ["blind", "back", "fires"]) if (r[k]) Object.defineProperty(place.floors[i].rooms[j], k, { value: r[k], enumerable: false, configurable: true }); }));
    /* 0.4.0: every floor, the ground floor first with the stream of numbers it always had (so a building's ground floor is furnished the same
       with or without floors); each other floor has its own */
    for (const floor of place.floors) furnishFloor(place, floor, rng(hashOf((floor.elev ?? 0) === 0 ? `${place.id}|${seed}` : `${place.id}|${seed}|${floor.id}`)), missed, skipped, seats, dine);
    return { place, missed, skipped }; };
  /* 0.8.3 (Fable review 10: twelve beds and one table for four): furnished once to count the household's beds, then again with the main
     room's table for that many when it is more than four */
  let { place, missed, skipped } = all(4, 4);
  /* (0.18.0: a home's main room, a houseplace, is where the whole household eats: a double bed counts its two) */
  const home = place.floors.some(f => f.rooms.some(r => [PURPOSES.houseplace, PURPOSES.plainplace, PURPOSES.cottageroom].includes(kitOf(r)))), n = sleepersOf(place, { doubles: home });
  const living = home || place.floors.some(f => f.rooms.some(r => kitOf(r) === PURPOSES.living)), parlour = place.floors.some(f => f.rooms.some(r => kitOf(r) === PURPOSES.parlour))
    && !place.floors.some(f => f.rooms.some(r => ["dining", "greathall", "taproom"].some(k => PURPOSES[k] && kitOf(r) === PURPOSES[k])));   /* a manor dines in its dining room or great hall */
  if (n > 4 && (living || parlour)) ({ place, missed, skipped } = all(living ? n : 4, living ? 4 : n));
  /* Fable review 9 (a humble manor's master bedchamber with a curtained four-poster, carved chairs and chests, a polished coach): a manor of
     humble means is a squire's plain house; its carved and polished words go plain */
  if (place.brief?.means === "humble" && (place.brief?.kind === "manor" || place.brief?.site === "manor"))
    { for (const f of place.floors) for (const p of f.pieces) if (p.label) p.label = plainWords(p.label); }
  /* Fable review 10 (a comfortable or grand manor's family bedrooms in cottage words: a rag rug, wall pegs with cloaks): its family rooms
     read as a gentleman's house; the servants' room keeps its plain words */
  else if ((place.brief?.kind === "manor" || place.brief?.site === "manor") && place.brief?.means && place.brief.means !== "humble")
    for (const f of place.floors) for (const r of f.rooms ?? []) if (r.purpose === "bedroom" && !/servant/.test(r.label ?? ""))
      for (const p of f.pieces) if (p.label && (!p.bld || p.bld === r.bld) && p.x + p.w / 2 >= r.x && p.x + p.w / 2 <= r.x + r.w && p.y + p.h / 2 >= r.y && p.y + p.h / 2 <= r.y + r.h) p.label = fineWords(p.label);
  place.furnished = { seed, missed, skipped };
  return place;
}
/** A humble manor's words (Fable review 9): no carving, no polish, no four-poster. Pure. */
export function plainWords(t) {
  return String(t).replace("a great curtained four-poster bed", "a sturdy oak bed with wool hangings").replace(/\ba carved\b/g, "a plain").replace(/\ban? tall carved\b/g, "a tall plain")
    .replace(/\bcarved /g, "").replace(/, polished/g, "").replace(/\ba polished\b/g, "a plain").replace("a hanging tapestry", "a plain woven hanging")
    .replace("the family's coach", "the family's old travelling coach").replace("aprons and plain work dresses", "aprons and plain work clothes");
}
export function fineWords(t) {
  return String(t).replace("a rag rug beside the bed", "a wool rug by the bed").replace("wall pegs with cloaks", "carved pegs with cloaks")
    .replace(/^a bed$/, "a canopied bed").replace("a basket of laundry", "a covered linen hamper").replace(/^a washstand$/, "a marble washstand");
}
/** 0.8.3: how many sleep in a building: its beds and cots, two to a bunk, a guest room's not counted. 0.12.0: `doubles`, a double bed (its kit
    step says `sleeps: 2`) counts two (who is housed; the table's seats still count beds). Pure. */
export function sleepersOf(place, { doubles = false } = {}) {
  let n = 0;
  for (const f of place.floors) for (const r of f.rooms ?? []) { if (kitOf(r) === PURPOSES.guestroom) continue;
    for (const p of f.pieces) if ((p.kind === "bed" || p.kind === "bunk") && inside(p, r) && (!p.bld || !r.bld || p.bld === r.bld)) n += p.kind === "bunk" ? 2 : doubles ? p.sleeps ?? 1 : 1; }
  return n;
}
/* 0.20.0 (eighth review: a cold nursery with the study's chimney on its own wall): a great house's upper window that lies behind a stack gives its place to the
   fire that goes there, before the furnishing, and moves along its wall where there is room */
function offStacks(floor) {
  const stacks = (STACKS.get(floor) ?? []).filter(s => !s.onWall), key = o => `${o.a}|${o.b}`, box = o => (o.a[1] === o.b[1] ? { x: Math.min(o.a[0], o.b[0]), y: o.a[1] - 1, w: 1, h: 2 } : { x: o.a[0] - 1, y: Math.min(o.a[1], o.b[1]), w: 2, h: 1 });
  const behind = o => stacks.some(s => hits(box(o), { x: s.x - 0.15, y: s.y - 0.15, w: s.w + 0.3, h: s.h + 0.3 }));
  for (const o of floor.openings.filter(o => o.kind === "window" && behind(o))) {
    const h = o.a[1] === o.b[1], i = h ? 0 : 1, t0 = Math.min(o.a[i], o.b[i]), l = o.a[1 - i], r = floor.rooms.find(r => hits(box(o), r)), rest = floor.openings.filter(q => q !== o);
    const spot = r && [1, -1, 2, -2, 3, -3, 4, -4].map(d => t0 + d).filter(t => t >= (h ? r.x : r.y) && t + 1 <= (h ? r.x + r.w : r.y + r.h)).map(t => (h ? { ...o, a: [t, l], b: [t + 1, l] } : { ...o, a: [l, t], b: [l, t + 1] }))
      .find(q => !behind(q) && !rest.some(z => [z.a, z.b].some(p => [q.a, q.b].some(e => e[0] === p[0] && e[1] === p[1]))));
    floor.openings = floor.openings.flatMap(q => (q !== o ? [q] : spot ? [spot] : []));
  }
}
function furnishFloor(place, floor, rand, missed, skipped, seats = 4, dine = 4) {
  if ((floor.elev ?? 0) > 0) STACKS.set(floor, ((place.floors.find(f => (f.elev ?? 0) === 0) ?? place.floors[0]).pieces ?? []).filter(p => p.kind === "chimney"));
  if (["inn", "manor"].includes(place.brief?.kind)) { WARM.add(floor); if ((floor.elev ?? 0) > 0) offStacks(floor); }
  Object.defineProperty(floor, "_place", { value: { cols: place.cols, rows: place.rows }, enumerable: false, configurable: true });
  const placed = [...(floor.pieces ?? []).filter(p => p.keep)], lights = [];
  const add = (r, step) => {
    /* a big room's open-floor extras are a bonus: one that doesn't fit is left out without a note */
    const extra = step.pass === "middle";
    /* a storage piece (or one marked optional) that finds no spot is left out with a note (furnished.skipped), as a piece that would crowd the fighting floor is:
       the room is whole without it. An anchor or a use group that finds none is a real miss (furnishProblems). 0.3.0: a room from a brief
       is not hand-sized for its list, as 0.2.0's three fixed shells were. */
    /* 0.7.1: a piece the shell placed by hand (keep) under a step's id stands for that step (a chapel's altar in front of its back steps) */
    const had = placed.find(q => q.id === step.id); if (had) return had;
    /* a row laid out by bestWay keeps the trial's spots where they are still free */
    const was = plan.get(`${r.id}|${step.id}`);
    if (!was && planned.has(r.id) && step.kind === "bunk" && step.at === "wall") return null;
    const same = c => Math.abs(c.x - was.x) < 0.02 && Math.abs(c.y - was.y) < 0.02;
    const got = (was && place1(floor, r, step, placed, rand, c => same(piece(step, c)))) || place1(floor, r, step, placed, rand); if (!got) { if (!extra) (step.pass === "storage" || step.optional ? skipped : missed).push(`${step.label} in ${r.label}${place.floors.length > 1 ? ` (${(floor.name ?? floor.id).toLowerCase()})` : ""}`); return null; }
    /* past the anchor, a piece that would leave less than the room's fighting floor is left out (said in furnished.skipped) */
    /* (0.18.0: a stack rising through the room's own wall takes its floor too) */
    if (step.pass !== "anchor" && !roomToFight(r, [...placed, ...got, ...(STACKS.get(floor) ?? []).filter(q => q.onWall)], 0)) { if (!extra) skipped.push(`${step.label} in ${r.label}`); return null; }
    placed.push(...got); return got[0]; };
  /* 0.8.0 (Fable review 1): a room's own kit (`kit`: an armoury, a meal store, a servants' room) before its purpose's, and a step may be
     for some means only (`means`: a humble dining room has no china cabinet) */
  const means = place.brief?.means, rooms = floor.rooms.filter(r => kitOf(r)), stepsOf0 = renamer(rooms), forMeans = s => (!s.means || !means || s.means.includes(means)) && (!s.sites || s.sites.includes(place.brief?.site ?? "farm")) && (!s.kinds || s.kinds.includes(place.brief?.kind)) && (!s.serves || s.serves === place.brief?.serves) && (!s.seats || (seats >= s.seats[0] && seats <= s.seats[1])) && (!s.dine || (dine >= s.dine[0] && dine <= s.dine[1]));   /* Fable review 7: a shed by its site */
  const stepsOf = (r, pass) => stepsOf0(r, pass).filter(forMeans);
  /* 1. the anchors, 2. the use groups, 3. storage along the walls left: room by room within each pass, so every room's anchor goes first */
  /* 0.8.3 (Fable review 17): clothes pegs are hung after the room's own pieces stand (`late`), on a stretch they left bare */
  const late = st => st.at === "hung" && /\bpegs\b/.test(st.label ?? "");
  const passes = (list, which = st => !late(st)) => { for (const pass of list) for (const r of rooms) for (const step of stepsOf(r, pass).filter(which)) {
    if (step.minArea && r.w * r.h < step.minArea) continue;   /* the open floor of a big room only */
    if (step.ifDark && placed.some(p => (p.candle || p.light || /^candle-/.test(p.id ?? "")) && inside(p, r))) continue;   /* 0.20.0: only where nothing else gives light */
    /* 0.8.1: a middle row only where the room is wide enough across the rows of `minAcross[0]` (`minAcross[1]` squares) */
    if (step.minAcross) { const q = placed.find(p => p.id === step.minAcross[0]), across = q?._wall === "w" || q?._wall === "e" ? r.w : r.h; if (!q || across < step.minAcross[1]) continue; }
    if (step.maxArea && r.w * r.h > step.maxArea) continue;
    if (step.flue && !onStack(floor, r)) continue;   /* 0.8.3: a flue fire only in a room the ground floor's stack rises past */   /* Fable review 6: a small room's own order (a small barn's hay and plough before its cows) */
    /* 0.8.1: `unless`: only when that step found no spot */
    if (step.unless && placed.some(p => [step.unless].flat().includes(p.id))) continue;
    const p = add(r, { ...(step.bothWays ? bestWay(r, step) : step), pass }); if (!p) continue;
    if (step.chimney && !p.stack) { const ch = chimneyFor(p, step); placed.push({ id: `${p.id}-chimney`, kind: "chimney", label: step.chimney.label, ...Object.fromEntries(Object.entries(ch).map(([k, v]) => [k, r3(v)])), z: step.chimney.z, color: step.chimney.color }); }
  } };
  /* 0.8.1: a row's first piece marked `bothWays` (a barracks' first bunk) is tried heads to the long walls and heads to the short walls, each
     row laid out on a copy of the floor; the way that holds more of the row's pieces wins, the long walls on a tie (a 6 x 9 bunk room with
     two flights held three bunks heads to its long walls, four to its short ones) */
  const plan = new Map(), planned = new Set();
  const bestWay = (r, step) => {
    const row = ["anchor", "groups", "storage"].flatMap(pass => stepsOf(r, pass)).filter(s => s.id !== step.id && s.kind === step.kind && s.at === "wall");
    const lay = (long, k) => { const trial = [...placed], tr = rng(hashOf(`${r.id}|${long}|${k}`)), first = { ...step, want: { ...step.want, long, corner: k % 2 === 0 } }, got = [];
      const g1 = place1(floor, r, { ...first, pass: "anchor" }, trial, tr); if (!g1) return { long, got }; trial.push(...g1); got.push(g1[0]);
      for (const s of row) { const g = place1(floor, r, { ...s, pass: "groups" }, trial, tr); if (g && roomToFight(r, [...trial, ...g], 0)) { trial.push(...g); got.push(g[0]); } }
      return { long, got }; };
    const onSlit = q => { if (!q._wall) return false; const ns = q._wall === "n" || q._wall === "s", a = ns ? q.x - r.x : q.y - r.y, span = ns ? q.w : q.h;
      return openingsOn(floor, r, q._wall, "window").some(([lo, hi]) => lo < a + span - 0.25 && hi > a + 0.25); };
    /* every layout, each way round, from eight starts, with every head kept off the windows and without: the one that holds most bunks,
       the first two heads across a slit free (Rhea, 2026-12-16, 11:28 PM: "Fill both walls, about 7"), each past two a bunk and a half lost, never fewer than four the rows would otherwise hold (a bunk's head
       across a slit keeps the watch from it: Fable review 3; a large tower still sleeps more than a medium one) */
    /* 0.8.1 (Fable review 6 of the rows: each wall's row laid on its own came out of step with the facing one, unevenly spaced, a wall
       left half empty): both rows laid together on one set of slots, the same distances along both facing walls, one pitch apart (a
       bunk's width and the square beside it to climb in), so every bunk faces one across the aisle where both slots are free; a slot a
       flight or a door takes is left empty and the row goes on past it */
    const P = Math.min(step.w, step.h) + BUNK_GAP, steps = [{ ...step, pass: "anchor" }, ...row.map(s => ({ ...s, pass: "groups" }))];
    const slotted = (long, j) => { const walls = sides(floor, r).filter(s => (s.len >= Math.max(r.w, r.h) - 1e-6) === long), got = [], trial = [...placed], tr = rng(hashOf(`${r.id}|slots|${long}|${j}`));
      if (walls.length !== 2 && !(walls.length === 4 && long)) return { long, got, n: {} };
      const pair = walls.length === 4 ? walls.filter(s => s.side === "w" || s.side === "e") : walls, n = {};
      let i = 0;
      /* (slot by slot, each on both walls in turn, so a room with fewer bunks than slots still fills both rows evenly: code review) */
      for (let a = 0.1 + 0.25 * j; a + Math.min(step.w, step.h) <= pair[0].len - 0.1 + 1e-6 && i < steps.length; a += P) for (const s of pair) { if (i >= steps.length) break;
        const g = place1(floor, r, steps[i], trial, tr, c => c.wall === s.side && Math.abs(c.along - a) < 0.01);
        if (g && roomToFight(r, [...trial, ...g], 0)) { g.step = steps[i]; trial.push(...g); got.push(g); n[s.side] = (n[s.side] ?? 0) + 1; i++; } }
      /* and the room's table and brazier must still find room after them (Fable review 6: a trial counted bunks the room then gave up
         for its table, leaving a wall half empty): the trial gives up its last bunk until they do, as the room itself will */
      const needs = ["groups"].flatMap(pass => stepsOf(r, pass)).filter(s => s.need), kinds = new Set(needs.map(s => s.kind));
      /* (`strict`: the plain table with benches, not the small wall table or the trestle: a room of five or more gives up one bunk for it rather than keep a token one;
         Fable review 7) */
      const fits = (base = trial, strict = false) => { const t2 = [...base]; for (const s of needs) { if (strict && s.kind === "table" && s.id !== "bunk-table") continue; if (s.unless && t2.some(q => [s.unless].flat().includes(q.id))) continue;
        const g = place1(floor, r, { ...s, pass: "groups" }, t2, tr); if (g && roomToFight(r, [...t2, ...g], 0)) t2.push(...g); } return [...kinds].every(k => t2.some(q => q.kind === k && inside(q, r))) ? t2 : null; };
      /* (the bunk given up is one whose slot lets them in, not merely the last laid: Fable review 7, a table set in the aisle beside one
         freed slot cost a second bunk) */
      const drop = g => { got.splice(got.indexOf(g), 1); for (const q of g) trial.splice(trial.indexOf(q), 1); n[g[0]._wall]--; };
      /* (and only where the table then stands in the slot it cost, level with it: Fable review 9, a table left mid-aisle beside the freed
         slot pinched the aisle and left a bare stretch of wall) */
      const level = (g, t2) => { const b = g[0], tb = t2?.find(q => q.id === "bunk-table"); if (!tb) return false; const ew = b._wall === "w" || b._wall === "e";
        return Math.abs((ew ? tb.y + tb.h / 2 : tb.x + tb.w / 2) - (ew ? b.y + b.h / 2 : b.x + b.w / 2)) < 1; };
      /* (only a bunk the room may give up: past the third, never the first, which the others turn by; code review) */
      const may = () => [...got].reverse().filter(g => g.step.yields);
      if (got.length > 4 && !fits(trial, true)) { const one = may().find(g => level(g, fits(trial.filter(q => !g.includes(q)), true))); if (one) drop(one); }
      while (!fits() && may().length) { const one = may().find(g => fits(trial.filter(q => !g.includes(q)))); drop(one ?? may()[0]); }
      /* the table and brazier the trial found go into the plan with the bunks, so the room lays them where the trial counted on them */
      const kit = (fits() ?? []).filter(q => needs.some(s => s.id === q.id));
      return { long, got: got.map(g => g[0]), n, kit }; };
    const all = [];
    SLITS.set(r, false);
    for (const long of [true, false]) for (let j = 0; j * 0.25 < P - 1e-6; j++) { const t = slotted(long, j); t.slots = true; t.on = t.got.filter(onSlit).length; const v = Object.values(t.n).filter(Boolean); t.lop = v.length === 2 ? Math.abs(v[0] - v[1]) : t.got.length; all.push(t); }
    if (!all.some(t => t.got.length >= 3)) for (const slits of [false, true]) { SLITS.set(r, slits); for (const long of [true, false]) for (let k = 0; k < 8; k++) { const t = lay(long, k); t.slits = slits; t.on = t.got.filter(onSlit).length; t.lop = 0; all.push(t); } }
    const n0 = Math.max(0, ...all.map(t => t.got.length)), floor4 = Math.min(n0, 4), worth = t => t.got.length - 1.5 * Math.max(0, t.on - 2) - 0.1 * t.on - 0.3 * t.lop + (t.long ? 0.2 : 0);
    const best = all.filter(t => t.got.length >= floor4).sort((x, y) => worth(y) - worth(x) || (y.slits ? 1 : 0) - (x.slits ? 1 : 0))[0];
    SLITS.set(r, !!best?.slits);
    for (const q of [...(best?.got ?? []), ...(best?.kit ?? [])]) plan.set(`${r.id}|${q.id}`, q);
    /* a slotted room lays only its planned bunks: a bunk step the trial gave up or never reached is not squeezed in off its slots (code review) */
    if (best?.slots) planned.add(r.id);
    return best && !best.long ? { ...step, want: { ...step.want, long: false } } : step; };
  passes(["anchor", "groups", "storage"]);
  passes(["anchor", "groups", "storage"], late);
  /* 0.8.1 (Fable review 2 of the rows: no table in 8 of 18 bunk rooms): a room whose `need` pieces (a barracks' table and brazier) found no
     room gives up its last `yields` piece (a bunk past the third, with its footlocker) and tries them again, until they stand or nothing
     more can yield */
  for (const r of rooms) {
    /* (a piece is the room's when its middle is in it: one flush with the far side of a shared wall is the next room's; code review) */
    const all = ["anchor", "groups", "storage"].flatMap(pass => stepsOf(r, pass)), needs = all.filter(st => st.need), inR = q => inside(q, r);
    const kinds = [...new Set(needs.map(st => st.kind))], yields = new Set(all.filter(st => st.yields).map(st => st.id));
    const lackOf = () => kinds.filter(k => !placed.some(q => q.kind === k && inR(q)));
    if (!lackOf().length) continue;
    const before = [...placed], notes = skipped.length, gaveUp = [];
    while (lackOf().length) {
      const lack = lackOf(), last = placed.filter(q => yields.has(q.id) && inR(q)).at(-1); if (!last) break;
      for (let i = placed.length - 1; i >= 0; i--) if (placed[i] === last || placed[i].part === last.id) placed.splice(i, 1);
      gaveUp.push(last);
      for (const st of needs.filter(st => lack.includes(st.kind))) { if (placed.some(q => q.kind === st.kind && inR(q))) continue; add(r, { ...st, pass: "groups" }); }
    }
    /* nothing gained: the room keeps its bunks; otherwise one note for each bunk given up, and none for what now stands */
    if (lackOf().length === kinds.filter(k => !before.some(q => q.kind === k && inR(q))).length) { placed.splice(0, placed.length, ...before); skipped.splice(notes); continue; }
    skipped.splice(notes);
    for (const st of needs) if (placed.some(q => q.kind === st.kind && inR(q))) for (let i = skipped.length - 1; i >= 0; i--) if (skipped[i] === `${st.label} in ${r.label}` || skipped[i].startsWith(`${st.label} in ${r.label} (`)) skipped.splice(i, 1);
    for (const q of gaveUp) skipped.push(`${q.label} in ${r.label}${place.floors.length > 1 ? ` (${(floor.name ?? floor.id).toLowerCase()})` : ""}, for its ${kinds.join(" and ")}`);
  }
  /* 4. dead space: bare corners first, then bare wall stretches, from the room's own filler list (Rhea, 10:09 AM: fill it as the painter did) */
  for (const r of rooms) {
    const fills = (kitOf(r).fill ?? []).filter(forMeans); let k = 0;
    /* no more than two of one filler in a room, three in a room of 60 squares or more (Fable review 1: nine water barrels on a tower's roof, seven sacks in a store) */
    const inR = q => { const [cx, cy] = centre(q); return cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h; };
    const many = f => placed.filter(q => q.label === f.label && inR(q)).length >= (f.once ? 1 : r.w * r.h >= 60 ? 3 : 2);   /* three in a big hall; Fable review 4: `once` for what a room has one of (a strongbox, a jewel chest) */
    for (let round = 0; round < 24; round++) {   /* 24 (0.3.0): a big shop floor from a brief has more holes than 0.2.0's rooms */
      const breast = (STACKS.get(floor) ?? []).filter(q => q.onWall), holes = bareSpots(floor, r, [...placed, ...breast]); if (!holes.length || !roomToFight(r, [...placed, ...breast])) break;
      let done = false;
      for (const h of holes) {
        for (let i = 0; i < fills.length && !done; i++) {
          const f = fills[(k + i) % fills.length]; if (many(f)) continue;
          const step = { ...f, id: `${r.id}-fill-${round + 1}`, at: f.at ?? (h.corner ? "corner" : "wall") };
          const got = place1(floor, r, { ...step, pass: "fill" }, placed, rand, c => hits(c, h.box));
          if (got && roomToFight(r, [...placed, ...got, ...breast])) { placed.push(...got); done = true; k++; }
        }
        if (done) break;
      }
      if (!done) break;
    }
  }
  /* 4b. free pieces on a big room's open floor, after the walls are dressed (the walls first, then a few pieces in the middle with lanes kept) */
  passes(["middle"]);
  /* 5. fixtures and lights: each light has its fixture (Pathfinder's sizes, Rhea 11:44 AM): the fires as torches, a candle on each table and
     bedside table that the room's list asks for */
  const lit = new Set();   /* 0.8.3: a piece once, though several steps share its id (the main room's tables by the household's size) */
  for (const r of rooms) for (const step of ["anchor", "groups", "storage", "middle"].flatMap(pass => stepsOf(r, pass))) {
    const p = placed.find(q => q.id === step.id); if (!p || lit.has(p.id) || (step.label && p.label && step.label !== p.label && step.kind === p.kind && step.unless)) continue; lit.add(p.id);
    /* 0.11.1 (bug check, 9): a brazier hard by a wall had its light in the stone or the next room: then it lies over its own coals */
    if (step.light) { let [mx, my] = mouthPoint(p, 0.2).map(r3); if (mx <= r.x || my <= r.y || mx >= r.x + r.w || my >= r.y + r.h) [mx, my] = centre(p); lights.push({ kind: step.light.kind, fixture: p.id, x: r3(mx), y: r3(my), bright: step.light.bright, dim: step.light.dim, color: step.light.color }); }
    if (step.candle) { const cid = `candle-${p.id}`, [cx, cy] = centre(p);
      placed.push({ id: cid, kind: "candle", label: "a candle", x: r3(cx - 0.1), y: r3(cy - 0.1), w: 0.2, h: 0.2, z: (p.z ?? 2.5) + 0.6, color: "#efe6cf", on: p.id });
      lights.push({ kind: "candle", fixture: cid, x: r3(cx), y: r3(cy), bright: 0, dim: 10, color: "#ffb95d" }); }
  }
  /* 0.11.1 (bug check, 3 and 10): the shell's own lights stay with their fixtures (a new list dropped them: a gatehouse platform's braziers were
     dark), and whatever is drawn burning gives its light: a bowl of coals, a cauldron over coals, a stand of candles (a copper's fire is shut in its furnace) */
  for (const l of floor.lights ?? []) if (l.fixture && placed.some(p => p.id === l.fixture) && !lights.some(q => q.fixture === l.fixture)) lights.push(l);
  for (const p of placed) if (["brazier", "cauldron"].includes(p.kind) && !lights.some(l => l.fixture === p.id) && p.lit !== false && !/\bcold\b|stacked with wood/.test(p.label ?? "") && (p.kind === "brazier" || /coals/.test(p.label ?? ""))) {
    const [cx, cy] = centre(p), few = /candle/.test(p.label ?? ""), small = /\bsmall\b/.test(p.label ?? "") || p.kind === "cauldron";
    lights.push({ kind: few ? "candle" : "brazier", fixture: p.id, x: r3(cx), y: r3(cy), ...(few ? { bright: 0, dim: 10, color: "#ffb95d" } : { bright: small ? 10 : 20, dim: small ? 20 : 40, color: "#ff9a40" }) }); }
  for (const p of placed) { delete p._wall; delete p.headAt; delete p.keep; }
  floor.pieces = placed; floor.lights = lights;
}
/** The steps of a room's pass. When two rooms would use the same piece id (two bedrooms, or a kitchen's and a parlour's hearth, from a
    brief: 0.3.0), each such room's piece ids, and the ids its wishes name, get the room's id in front, so "the bed" of one bedroom is never
    found in the other. A room whose ids clash with no other keeps its plain ids (the 0.2.0 fixed buildings). */
function renamer(rooms) {
  const idsOf = r => new Set(Object.values(kitOf(r)).flat().flatMap(s => [s.id, s.top?.id]).filter(Boolean));
  /* a room's ids clash when another room on the floor uses one of them (two bedrooms; a kitchen's and a parlour's hearth) */
  const clash = new Set(rooms.filter(r => rooms.some(q => q !== r && [...idsOf(r)].some(id => idsOf(q).has(id)))).map(r => r.id));
  return (r, pass) => {
    const list = kitOf(r)[pass] ?? []; if (!clash.has(r.id)) return list;
    const ids = idsOf(r);
    const ren = id => (ids.has(id) ? `${r.id}-${id}` : id);
    return list.map(s => {
      const c = { ...s, id: s.id && ren(s.id) }; if (s.of) c.of = ren(s.of); if (s.outOf) c.outOf = ren(s.outOf); if (s.within) c.within = [ren(s.within[0]), s.within[1]]; if (s.unless) c.unless = [s.unless].flat().map(ren); if (s.top) c.top = { ...s.top, id: ren(s.top.id) };
      if (s.want) { c.want = { ...s.want }; for (const k of ["near", "far", "mouth", "beside"]) if (Array.isArray(s.want[k])) c.want[k] = [ren(s.want[k][0]), ...s.want[k].slice(1)];
        if (s.want.behind) c.want.behind = ren(s.want.behind); if (s.want.opposite) c.want.opposite = ren(s.want.opposite);
        /* (0.20.0: a settle turned its end to the fire in every manor whose hall has a hearth of the same name; a castle's bunk rows keep theirs) */
        for (const k of ["square", "over", "level", "keeper"]) if (s.want[k]) c.want[k] = ren(s.want[k]);
        if (s.kind === "bed") { if (s.want.row) c.want.row = [ren(s.want.row[0]), s.want.row[1]]; if (s.want.axis) c.want.axis = ren(s.want.axis); } }
      return c; });
  };
}
const roomToFight = (r, pieces, margin = 1) => {
  /* a flight of stairs is walked on (0.4.0): it takes nothing from the fighting floor */
  let clear = 0; for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) if (!pieces.some(q => stands(q) && !kindOf(q).walk && !q.post && hits(q, { x, y, w: 1, h: 1 }))) clear++;
  return clear >= clearShare(r) * r.w * r.h + margin;
};
/** Bare corners and bare wall stretches (place.mjs `deadSpace`'s own measure), as boxes a filler should touch. */
function bareSpots(floor, r, pieces) {
  const any = pieces.filter(p => !kindOf(p).flat && !p.on), doors = floor.openings.filter(o => o.kind === "door"), out = [];
  for (const [cx, cy, dx, dy] of [[r.x, r.y, 1, 1], [r.x + r.w, r.y, -1, 1], [r.x, r.y + r.h, 1, -1], [r.x + r.w, r.y + r.h, -1, -1]]) {
    const zone = { x: dx > 0 ? cx : cx - 1.5, y: dy > 0 ? cy : cy - 1.5, w: 1.5, h: 1.5 };
    const doorNear = doors.some(o => [o.a, o.b].some(([x, y]) => x >= zone.x - EPS && x <= zone.x + zone.w + EPS && y >= zone.y - EPS && y <= zone.y + zone.h + EPS));
    if (!doorNear && !any.some(q => hits(q, zone))) out.push({ corner: true, box: { x: dx > 0 ? cx : cx - 1, y: dy > 0 ? cy : cy - 1, w: 1, h: 1 } });
  }
  for (const s of ["n", "s", "w", "e"]) {
    const n = s === "n" || s === "s" ? r.w : r.h, opens = [...openingsOn(floor, r, s, "door"), ...openingsOn(floor, r, s, "window")];
    let run = 0;
    for (let k = 0; k <= n; k++) {
      const sq = s === "n" ? { x: r.x + k, y: r.y, w: 1, h: 1 } : s === "s" ? { x: r.x + k, y: r.y + r.h - 1, w: 1, h: 1 } : s === "w" ? { x: r.x, y: r.y + k, w: 1, h: 1 } : { x: r.x + r.w - 1, y: r.y + k, w: 1, h: 1 };
      /* as place.mjs deadSpace (0.3.0): a wall square in a piece's clear floor is in use, so a hole is never aimed into a lane */
      const used = k === n || opens.some(([a, b]) => a <= k && b >= k + 1) || any.some(q => hits(q, sq)) || any.some(q => useZone(q).some(z => hits(z, sq)));
      if (!used) run++;
      else { if (run >= 3) { const mid = k - Math.ceil(run / 2); out.push({ corner: false, box: s === "n" ? { x: r.x + mid, y: r.y, w: 1, h: 1 } : s === "s" ? { x: r.x + mid, y: r.y + r.h - 1, w: 1, h: 1 } : s === "w" ? { x: r.x, y: r.y + mid, w: 1, h: 1 } : { x: r.x + r.w - 1, y: r.y + mid, w: 1, h: 1 } }); } run = 0; }
    }
  }
  return out;
}

/** What a furnished place still breaks, in plain words (place.mjs `problems`, with the rooms the engine couldn't finish). */
export function furnishProblems(place) {
  /* 0.4.0: every floor, each problem named with its floor when there are several */
  const many = place.floors.length > 1;
  return [...(place.furnished?.missed ?? []).map(m => `Couldn't place ${m}.`), ...place.floors.flatMap(f => problems(place, f).map(b => (many ? `${f.name}: ${b}` : b)))];
}

/* ---------- the three fixed shells (Rhea, 2026-12-06, 11:42 AM: "Furniture first", on a smithy, a house and a shop) ---------- */
const box = (X0, Y0, X1, Y1) => [{ a: [X0, Y0], b: [X1, Y0], kind: "outer" }, { a: [X1, Y0], b: [X1, Y1], kind: "outer" }, { a: [X1, Y1], b: [X0, Y1], kind: "outer" }, { a: [X0, Y1], b: [X0, Y0], kind: "outer" }];
const win = (a, b) => ({ kind: "window", a, b });
/** The 0.1.1 smithy's walls, doors and windows with no pieces: the engine furnishes it. */
export function smithyShell(smithy) {
  const p = JSON.parse(JSON.stringify(smithy)); p.id = "smithy-shell"; p.name = "Smithy and home (furnished)";
  p.floors[0].pieces = (p.floors[0].pieces ?? []).filter(q => q.kind === "woodpile").map(q => ({ ...q, keep: true })); p.floors[0].lights = [];
  return p;
}
/** A humble village house: one main room with the hearth (cooking and living), a bedroom, a pantry, a back door. 20 x 16 (5:4). */
export function houseShell() {
  const X0 = 3, Y0 = 2, X1 = 17, Y1 = 13, MID = 11, SPLIT = 8;
  return { schema: 2, id: "test-house", name: "Village house (furnished)", kind: "humble village house", condition: "kept and lived in", cols: 20, rows: 16,
    yard: { ground: "grass", paths: [{ x: 6, y: Y1, w: 1, h: 16 - Y1 }, { x: 13, y: 0, w: 1, h: Y0 }] },
    floors: [{ id: "ground", name: "Ground floor", elev: 0, height: 10,
      rooms: [
        { id: "main", purpose: "living", label: "the main room (kitchen and hearth)", x: X0, y: Y0, w: MID - X0, h: Y1 - Y0, floor: "planks" },
        { id: "bedroom", purpose: "bedroom", label: "the bedroom", x: MID, y: SPLIT, w: X1 - MID, h: Y1 - SPLIT, floor: "planks" },
        { id: "pantry", purpose: "store", label: "the pantry", x: MID, y: Y0, w: X1 - MID, h: SPLIT - Y0, floor: "stone" }
      ],
      walls: [...box(X0, Y0, X1, Y1), { a: [MID, Y0], b: [MID, Y1], kind: "inner" }, { a: [MID, SPLIT], b: [X1, SPLIT], kind: "inner" }],
      openings: [
        { kind: "door", a: [6, Y1], b: [7, Y1], front: true, label: "the front door" },
        { kind: "door", a: [13, Y0], b: [14, Y0], label: "the back door from the pantry" },
        { kind: "door", a: [MID, 4], b: [MID, 5], label: "the door between the main room and the pantry" },
        { kind: "door", a: [MID, 11], b: [MID, 12], label: "the bedroom door" },
        win([4, Y1], [5, Y1]), win([8, Y1], [9, Y1]), win([X0, 4], [X0, 5]), win([X0, 10], [X0, 11]), win([5, Y0], [6, Y0]),
        win([X1, 10], [X1, 11]), win([14, Y1], [15, Y1])
      ],
      pieces: [], lights: [] }] };
}
/** A village general shop: the shop floor at the front with the counter, a storeroom and the shopkeeper's bedroom behind, a back door. */
export function shopShell() {
  const X0 = 2, Y0 = 2, X1 = 18, Y1 = 14, SPLIT = 8, MID = 10;
  return { schema: 2, id: "test-shop", name: "Village shop (furnished)", kind: "village general goods shop with the shopkeeper's rooms", condition: "kept and lived in", cols: 20, rows: 16,
    yard: { ground: "grass", paths: [{ x: 9, y: Y1, w: 2, h: 16 - Y1 }, { x: 5, y: 0, w: 1, h: Y0 }] },
    floors: [{ id: "ground", name: "Ground floor", elev: 0, height: 10,
      rooms: [
        { id: "shop", purpose: "shop", label: "the shop floor", x: X0, y: SPLIT, w: X1 - X0, h: Y1 - SPLIT, floor: "planks" },
        { id: "store", purpose: "store", label: "the storeroom", x: X0, y: Y0, w: MID - X0, h: SPLIT - Y0, floor: "stone" },
        { id: "bedroom", purpose: "bedroom", label: "the shopkeeper's bedroom", x: MID, y: Y0, w: X1 - MID, h: SPLIT - Y0, floor: "planks" }
      ],
      walls: [...box(X0, Y0, X1, Y1), { a: [X0, SPLIT], b: [X1, SPLIT], kind: "inner" }, { a: [MID, Y0], b: [MID, SPLIT], kind: "inner" }],
      openings: [
        { kind: "door", a: [9, Y1], b: [10, Y1], front: true, pair: "shop-front", label: "the shop's double front door" },
        { kind: "door", a: [10, Y1], b: [11, Y1], front: true, pair: "shop-front", label: "the shop's double front door" },
        { kind: "door", a: [5, Y0], b: [6, Y0], label: "the back door from the storeroom" },
        { kind: "door", a: [4, SPLIT], b: [5, SPLIT], label: "the door from the shop to the storeroom" },
        { kind: "door", a: [15, SPLIT], b: [16, SPLIT], label: "the door from the shop to the bedroom" },
        /* shop windows on both sides of the door, as the community's best do (rule 9) */
        win([5, Y1], [6, Y1]), win([6, Y1], [7, Y1]), win([13, Y1], [14, Y1]), win([14, Y1], [15, Y1]),
        win([X0, 10], [X0, 11]), win([X1, 10], [X1, 11]), win([13, Y0], [14, Y0]), win([X1, 4], [X1, 5])
      ],
      pieces: [], lights: [] }] };
}
