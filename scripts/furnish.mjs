/* Furnishing (0.2.0; design doc, "Furnishing: placement that makes sense"): fills a shell's rooms with pieces by the room's purpose, in six
   passes (the anchor on its wall, the use groups, storage along the walls left, dead space, a big room's open-floor pieces, fixtures and lights), each piece put where it
   scores best among the legal spots. Legal: inside its room, no piece in another's clear floor (shared clear floor is fine), nothing in a
   door's squares, nothing tall against a window, and every door, every piece's use side and the room's middle still reachable by a token
   one square wide. The seed only breaks ties, so the same shell and seed always give the same rooms. Pure logic, no Foundry globals.
   Rhea's rule above all (2026-12-06, 11:43 AM): realism. Every room's list is what that kind of room in a village of that means would hold. */
import { kindOf, clearShare } from "./catalog.mjs";
import { problems, placementProblems, roomAt } from "./place.mjs";

/* ---------- what each kind of room holds, as data ----------
   A step: { kind, label, at: "wall" | "corner" | "free" | "near" | "on" | "hung", w, h (along the wall x into the room, squares), z (feet),
   color, id, want: scoring wishes, count, group, glow, surface, light, part (chairs of a table), water, head (a bed's head: "wall") }.
   want: outside (an outside wall), window ("under" | "away"), near: [id, at most squares], far: [id, at least], door: "away" | "near",
   middle (towards the room's middle), long (the room's longer walls), opposite: id (the wall across from that piece's). */
const C = { wood: "#7b5634", dark: "#5a3c22", mid: "#6e4a2c", iron: "#2e3033", stone: "#7d776e", brick: "#7a3b2a", cloth: "#8a3b30" };
export const PURPOSES = {
  smithy: {
    anchor: [
      { id: "forge", kind: "forge", label: "a brick forge with glowing coals", at: "wall", w: 3, h: 1.7, z: 3.5, color: C.brick, want: { outside: true, window: "away", door: "away" }, group: "smith", glow: "#ff5a10",
        chimney: { label: "the forge's stone chimney", w: 1.8, h: 0.95, z: 16, color: "#6b5a50" }, light: { kind: "forge", bright: 20, dim: 40, color: "#ff6a10", at: "mouth" } }
    ],
    groups: [
      { id: "bellows", kind: "bellows", label: "a pair of leather bellows", at: "wall", w: 1.2, h: 0.8, z: 2.5, color: "#5a3a22", group: "smith", want: { near: ["forge", 0.3] } },
      { id: "stump", kind: "stump", label: "an iron anvil on a tree stump", at: "free", w: 0.9, h: 0.9, z: 2, color: "#6a4a2c", group: "smith", want: { mouth: ["forge", 1.2, 2.2] },
        top: { id: "anvil", kind: "anvil", label: "an iron anvil", w: 0.7, h: 0.4, z: 2.9, color: C.iron } },
      { id: "trough", kind: "trough", label: "a quench trough of water", at: "wall", w: 1.8, h: 0.8, z: 2.5, color: "#4a3a28", water: true, group: "smith", want: { near: ["stump", 2.2], window: "away" } },
      { id: "coal", kind: "coal", label: "a bin of coal", at: "wall", w: 1.1, h: 1.1, z: 2, color: "#1c1c1c", group: "smith", want: { near: ["forge", 0.4] } },
      { id: "bench", kind: "bench", label: "a long workbench", at: "wall", w: 3.6, h: 0.9, z: 3, color: C.wood, want: { window: "under", far: ["forge", 2] }, surface: "hammers, tongs, files, punches and a few horseshoes" },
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
      { id: "slack-tub", kind: "barrel", label: "a slack tub of water for quick quenching", at: "free", w: 0.8, h: 0.8, z: 2.5, color: "#5a4a38", water: true, want: { near: ["stump", 0.6] }, minArea: 40 },
      { id: "tool-tub", kind: "bucket", label: "a bucket of tongs and punches beside the anvil", at: "free", w: 0.6, h: 0.6, z: 2.5, color: "#4b4038", want: { near: ["stump", 0.5], far: ["slack-tub", 0.3] }, minArea: 50 },
      { id: "vise-bench", kind: "bench", label: "a heavy bench with a leg vise", at: "free", w: 2, h: 0.9, z: 3, color: C.wood, want: { far: ["forge", 3], near: ["bench", 4] }, surface: "a leg vise, files, a rasp and a half-made hinge", minArea: 60 },
      { id: "second-stump", kind: "stump", label: "a small swage block on a stump", at: "free", w: 0.8, h: 0.8, z: 2, color: "#6a4a2c", want: { near: ["vise-bench", 1.5] }, minArea: 90 },
      { id: "bar-trestle", kind: "barstock", label: "lengths of iron bar laid across a pair of trestles", at: "free", w: 2, h: 0.8, z: 2.5, color: "#4b4038", want: { far: ["forge", 3], near: ["vise-bench", 3] }, minArea: 90 },
      { id: "wheel", kind: "wheel", label: "a cart wheel waiting for its iron tyre", at: "free", w: 1.3, h: 1.3, z: 0.6, color: "#6a4a2c", want: { far: ["forge", 2.5] }, minArea: 80 }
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
      { id: "table", kind: "table", label: "a wooden table with four chairs", at: "free", w: 1.9, h: 1.3, z: 2.5, color: "#8a5e38", want: { middle: true, far: ["hearth", 1.5] }, surface: "a loaf, bowls and mugs",
        chairs: 4, candle: true }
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
      { id: "bed", kind: "bed", label: "a bed", at: "wall", w: 1.3, h: 2, z: 2, color: "#c9b892", head: "wall", group: "sleep", want: { window: "away", door: "away" } }
    ],
    groups: [
      { id: "nightstand", kind: "nightstand", label: "a small bedside table", at: "wall", w: 0.6, h: 0.6, z: 2.3, color: C.mid, group: "sleep", want: { beside: ["bed", "head"] }, candle: true },
      { id: "chest", kind: "chest", label: "a wooden chest at the foot of the bed", at: "foot", of: "bed", w: 1.0, h: 0.65, z: 2, color: "#5e3e22", group: "sleep" }
    ],
    storage: [
      { id: "wardrobe", kind: "wardrobe", label: "a wardrobe", at: "wall", w: 1.5, h: 0.6, z: 6.5, color: C.dark, want: { window: "away", far: ["bed", 0.5] } },
      { id: "washstand", kind: "washstand", label: "a washstand", at: "wall", w: 0.9, h: 0.6, z: 3, color: "#7a5a3a", want: { window: "under" }, surface: "a basin and a jug" },
      { id: "pegs", kind: "pegs", label: "wall pegs with cloaks", at: "hung", w: 1.4, h: 0.2, z: 5, color: "#4f5a3a", want: { near: ["door", 2] } }
    ],
    middle: [
      { id: "bedside-rug", kind: "rug", label: "a rag rug beside the bed", at: "free", w: 1.6, h: 1.0, z: 0.05, color: "#7a6a50", want: { mouth: ["bed", 0.3, 1] }, minArea: 20 },
      { id: "writing-table", kind: "desk", label: "a small table with a chair", at: "wall", w: 1.2, h: 0.7, z: 2.5, color: "#8a5e38", chairs: 1, want: { window: "under", far: ["bed", 1] }, surface: "a candle stub, a mending basket and a cup", minArea: 30 }
    ],
    fill: [
      { kind: "chest", label: "a small chest", w: 0.8, h: 0.6, z: 2, color: "#5e3e22", at: "wall" },
      { kind: "stool", label: "a stool", w: 0.5, h: 0.5, z: 1.5, color: C.mid },
      { kind: "bucket", label: "a basket of laundry", w: 0.7, h: 0.7, z: 2, color: "#a08a60" },
      { kind: "chair", label: "a chair", w: 0.6, h: 0.6, z: 2.5, color: C.mid }
    ]
  },
  shop: {
    anchor: [
      /* the counter splits the shopkeeper's side from the customers' (the community's rule 2): across the room from the front door, near the
         door to the back */
      { id: "counter", kind: "counter", label: "a long shop counter", at: "wall", group: "counter", w: 3, h: 0.8, z: 3.2, color: C.wood, inset: 1.2, want: { faceDoor: true, centred: true },
        surface: "a set of scales, a ledger, a few coins and a candle", candle: true }
    ],
    groups: [
      { id: "stool", kind: "stool", label: "the shopkeeper's stool", at: "behind", of: "counter", group: "counter", w: 0.5, h: 0.5, z: 2, color: C.mid },
      { id: "display-1", kind: "table", label: "a display table of goods", at: "free", w: 1.6, h: 1.0, z: 2.5, color: "#8a5e38", want: { middle: true, near: ["frontdoor", 4] }, surface: "folded cloth, pots and tin cups" },
      { id: "display-2", kind: "table", label: "a display table of goods", at: "free", w: 1.6, h: 1.0, z: 2.5, color: "#8a5e38", want: { middle: true, far: ["display-1", 2] }, surface: "boots, belts and a few knives" }
    ],
    storage: [
      { id: "shop-shelves-1", kind: "shelves", label: "tall shelves of goods behind the counter", at: "wall", group: "counter", w: 2.4, h: 0.5, z: 6.5, color: "#6a4a2e", want: { behind: "counter", window: "away" }, surface: "jars, bottles, rope and lamp oil" },
      { id: "shop-shelves-2", kind: "shelves", label: "tall shelves of goods", at: "wall", w: 2.4, h: 0.5, z: 6.5, color: "#6a4a2e", want: { window: "away", far: ["counter", 1] }, surface: "baskets, candles and blankets" },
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
      { kind: "crate", label: "a crate of goods", w: 0.8, h: 0.8, z: 2, color: "#8a6a44" }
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
      { kind: "barrel", label: "a barrel of flour", w: 0.8, h: 0.8, z: 3, color: "#7a5a3a" },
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
      { id: "table", kind: "table", label: "a polished table with four chairs", at: "free", w: 1.9, h: 1.3, z: 2.5, color: "#8a5e38", want: { middle: true, far: ["hearth", 2] }, surface: "a cloth, a jug, cups and a candle", chairs: 4, candle: true }
    ],
    storage: [
      { id: "cabinet", kind: "shelves", label: "a tall glass-fronted cabinet", at: "wall", w: 1.6, h: 0.5, z: 6.5, color: C.dark, want: { window: "away", far: ["hearth", 1] }, surface: "pewter plates, a candlestick and a few books" },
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
      { id: "brazier-2", kind: "brazier", label: "an iron brazier", at: "free", w: 0.7, h: 0.7, z: 3.5, color: "#2e3033", want: { near: ["altar", 1], far: ["brazier-1", 1.5] }, light: { kind: "brazier", bright: 20, dim: 40, color: "#ff9a40", at: "mouth" } },
      { id: "hall-sarcophagus", kind: "sarcophagus", label: "the great carved sarcophagus of the founder", at: "free", w: 1.3, h: 2.4, z: 3.5, color: "#958f84", want: { middle: true, far: ["altar", 1.5] } }
    ],
    storage: [
      { id: "hall-niches", kind: "niches", label: "rows of burial niches cut into the wall", at: "hung", w: 3, h: 0.3, z: 5, color: "#5d5850", want: { far: ["altar", 1] } },
      { id: "statue-1", kind: "statue", label: "a stone statue of a robed mourner", at: "corner", w: 0.9, h: 0.9, z: 7, color: "#8a857c", want: { near: ["altar", 3] }, optional: true },
      { id: "statue-2", kind: "statue", label: "a stone statue of a robed mourner", at: "corner", w: 0.9, h: 0.9, z: 7, color: "#8a857c", want: { near: ["altar", 3], far: ["statue-1", 2] }, optional: true }
    ],
    middle: [
      { id: "pillar-1", kind: "pillar", label: "a thick stone pillar", at: "free", w: 1, h: 1, z: 10, color: "#7d786f", want: { far: ["altar", 2] }, minArea: 70 },
      { id: "pillar-2", kind: "pillar", label: "a thick stone pillar", at: "free", w: 1, h: 1, z: 10, color: "#7d786f", want: { far: ["pillar-1", 3] }, minArea: 70 }
    ],
    fill: []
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
  /* ---------- 0.8.0: a farm's outbuildings (site.mjs) ---------- */
  barn: {
    /* the stalls in a row down one wall, away from the great doors, so the threshing floor between the doors stays open */
    anchor: [
      { id: "stall-1", kind: "stall", label: "a horse stall with straw and a manger", at: "wall", w: 2, h: 2.2, z: 4.5, color: "#7b5634", want: { door: "away" } }
    ],
    groups: [
      { id: "stall-2", kind: "stall", label: "a horse stall with straw and a manger", at: "wall", w: 2, h: 2.2, z: 4.5, color: "#7b5634", want: { near: ["stall-1", 0.1] } },
      { id: "stall-3", kind: "stall", label: "a cow stall with straw and a manger", at: "wall", w: 2, h: 2.2, z: 4.5, color: "#7b5634", want: { near: ["stall-2", 0.1], far: ["stall-1", 1] }, optional: true }
    ],
    storage: [
      { id: "barn-hay", kind: "hay", label: "a stack of hay bales piled high", at: "corner", w: 2, h: 1.6, z: 7, color: "#c8a85a", want: { far: ["stall-1", 1], window: "away" } },
      { id: "feed-bin", kind: "bin", label: "a feed bin of oats", at: "wall", w: 1.4, h: 0.8, z: 3, color: "#7a5a3a", want: { near: ["stall-1", 2] } },
      { id: "tack", kind: "rack", label: "a rack of harness, halters and tack", at: "wall", w: 1.6, h: 0.4, z: 5.5, color: "#5b4129", want: { near: ["stall-2", 3], window: "away" }, optional: true }
    ],
    middle: [
      { id: "plough", kind: "plough", label: "a wooden plough with an iron share", at: "free", w: 2.2, h: 0.9, z: 2.5, color: "#6a4a2c", want: { far: ["stall-1", 2] }, minArea: 56 },
      { id: "grain-sacks", kind: "sack", label: "sacks of grain", at: "free", w: 1.0, h: 0.8, z: 2, color: "#b09a70", want: { near: ["feed-bin", 2] }, minArea: 70 }
    ],
    fill: [
      { kind: "bales", label: "a few hay bales", w: 1.2, h: 0.8, z: 3, color: "#c8a85a" },
      { kind: "barrel", label: "a water barrel", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" },
      { kind: "rack", label: "a rack of pitchforks, rakes and scythes", w: 1.6, h: 0.4, z: 5.5, color: "#5b4129", at: "wall" },
      { kind: "bucket", label: "a milking pail and stool", w: 0.6, h: 0.6, z: 2.5, color: "#7a6a50" },
      { kind: "sack", label: "sacks of feed", w: 1.0, h: 0.8, z: 2, color: "#b09a70" }
    ]
  },
  loft: {
    anchor: [
      { id: "loft-hay-1", kind: "hay", label: "loose hay piled high", at: "wall", w: 3, h: 2, z: 7, color: "#c8a85a", want: { window: "away" } }
    ],
    groups: [
      { id: "loft-hay-2", kind: "hay", label: "loose hay piled high", at: "wall", w: 3, h: 2, z: 7, color: "#c8a85a", want: { far: ["loft-hay-1", 2], window: "away" }, optional: true }
    ],
    storage: [
      { id: "loft-bales", kind: "bales", label: "a row of hay bales", at: "wall", w: 2.4, h: 0.9, z: 3, color: "#c8a85a", want: { far: ["loft-hay-1", 1] } },
      { id: "loft-sacks", kind: "sack", label: "sacks of seed grain", at: "corner", w: 1.0, h: 0.8, z: 2, color: "#b09a70" }
    ],
    fill: [
      { kind: "bales", label: "a few hay bales", w: 1.2, h: 0.8, z: 3, color: "#c8a85a" },
      { kind: "sack", label: "sacks of seed grain", w: 1.0, h: 0.8, z: 2, color: "#b09a70" },
      { kind: "crate", label: "a crate of old harness", w: 0.8, h: 0.8, z: 2, color: "#8a6a44" }
    ]
  },
  shed: {
    anchor: [
      { id: "shed-bench", kind: "bench", label: "a workbench", at: "wall", w: 2, h: 0.8, z: 3, color: "#7b5634", want: { window: "under" }, surface: "a saw, a mallet, nails and a whetstone" }
    ],
    groups: [
      { id: "shed-rack", kind: "rack", label: "a rack of spades, hoes and a scythe", at: "wall", w: 1.6, h: 0.4, z: 5.5, color: "#5b4129", want: { window: "away" }, optional: true }
    ],
    storage: [
      { id: "shed-barrow", kind: "barrow", label: "a wheelbarrow", at: "corner", w: 0.8, h: 1.4, z: 2, color: "#6a4a2c" }
    ],
    fill: [
      { kind: "barrel", label: "a barrel of lamp oil", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" },
      { kind: "sack", label: "sacks of seed", w: 1.0, h: 0.8, z: 2, color: "#b09a70" },
      { kind: "crate", label: "a crate of tools", w: 0.8, h: 0.8, z: 2, color: "#8a6a44" },
      { kind: "bucket", label: "a bucket and a coil of rope", w: 0.6, h: 0.6, z: 2, color: "#7a6a50" }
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
/* 0.7.0: an empty doorway or archway (`gap`: a crypt's) is a way in like a door */
const doorsOf = (floor, r) => floor.openings.filter(o => (o.kind === "door" || o.kind === "gap") &&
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
const stands = p => { const k = kindOf(p); return !k.flat && !k.hung && !p.on; };   /* as place.mjs standing: an outside piece counts where it reaches in */

/** Whether a token one square wide can still reach every door of the room, and every standing piece's use side.
    Works on half squares: a token stands where a 2 x 2 block of half squares is free of every standing piece. */
export function reachable(floor, r, pieces) {
  const H = 2, W = r.w * H, Ht = r.h * H, free = [];
  /* 0.4.0: stairs and a stairwell are walked on, not round: they block nothing, and a room on a cellar or an upper floor is entered by them */
  const block = pieces.filter(p => stands(p) && !kindOf(p).walk && hits(p, r)), stairs = pieces.filter(p => p.stair && hits(p, r));
  for (let i = 0; i < W; i++) { free[i] = []; for (let j = 0; j < Ht; j++) { const c = { x: r.x + i / H + 0.05, y: r.y + j / H + 0.05, w: 1 / H - 0.1, h: 1 / H - 0.1 }; free[i][j] = !block.some(p => hits(p, c)); } }
  const ok = (i, j) => i >= 0 && j >= 0 && i + 1 < W && j + 1 < Ht && free[i][j] && free[i + 1][j] && free[i][j + 1] && free[i + 1][j + 1];
  const doors = [...doorsOf(floor, r).map(o => doorSquare(o, r)), ...stairs.map(p => ({ x: Math.floor(p.x), y: Math.floor(p.y), w: 1, h: 1 }))];
  const start = doors.map(d => [Math.round((d.x - r.x) * H), Math.round((d.y - r.y) * H)]).filter(([i, j]) => ok(i, j));
  if (start.length < doors.length || !start.length) return false;
  const seen = new Set(start.map(([i, j]) => `${i},${j}`)), q = [...start];
  while (q.length) { const [i, j] = q.pop(); for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${i + di},${j + dj}`; if (!seen.has(k) && ok(i + di, j + dj)) { seen.add(k); q.push([i + di, j + dj]); } } }
  const at = b => { for (const k of seen) { const [i, j] = k.split(",").map(Number); if (hits({ x: r.x + i / H, y: r.y + j / H, w: 1, h: 1 }, b, 0.01)) return true; } return false; };
  if (!doors.every(at)) return false;
  for (const p of [...block, ...stairs]) for (const z of useZone(p)) { const zr = clip(z, r); if (zr && !at(zr)) return false; }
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
    if (kindOf(q).hung !== kindOf(p).hung) continue;
    if (hits(p, q)) return `overlaps ${q.id}`;
    if (!mine || !stands(q) || sameGroup(p, q)) continue;
    if (useZone(q).some(z => hits(p, z))) return `in ${q.id}'s clear floor`;
    if (useZone(p).some(z => hits(q, z))) return `its clear floor holds ${q.id}`;
  }
  /* a hung piece (pegs) never hangs across a door or a window */
  if (kindOf(p).hung) { for (const o of floor.openings) { const [x0, y0] = o.a, [x1, y1] = o.b, ob = { x: Math.min(x0, x1) - 0.1, y: Math.min(y0, y1) - 0.1, w: Math.abs(x1 - x0) + 0.2, h: Math.abs(y1 - y0) + 0.2 }; if (hits(p, ob)) return "hung across an opening"; } return ""; }
  if (!mine && !kindOf(p).flat) return "";
  /* doors: nothing standing in the squares on either side; a rug lies flat and may */
  for (const o of floor.openings.filter(o => o.kind === "door" || o.kind === "gap")) {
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
function candidates(floor, r, step, placed) {
  const out = [], STEP = 0.25, w = step.w, h = step.h, inset = step.inset ?? (kindOf(step).hung ? 0 : 0.1);
  const byId = id => placed.find(p => p.id === id);
  if (step.at === "wall" || step.at === "corner" || step.at === "hung") {
    for (const s of sides(floor, r)) for (let a = 0.1; a <= s.len - w - 0.1 + 1e-6; a += STEP) {   /* a tenth of a square off the side walls too */
      if (step.at === "corner" && !(a < 0.3 || a > s.len - w - 0.3)) continue;
      out.push({ ...onSide(r, s.side, a, w, h, inset), face: FACE[s.side], wall: s.side, outside: s.outside, along: a, len: s.len, room: r });
    }
  } else if (step.at === "free") {
    for (const [ww, hh] of w === h ? [[w, h]] : [[w, h], [h, w]]) for (let x = r.x + 0.5; x <= r.x + r.w - ww - 0.5 + 1e-6; x += STEP) for (let y = r.y + 0.5; y <= r.y + r.h - hh - 0.5 + 1e-6; y += STEP) out.push({ x, y, w: ww, h: hh });
  } else if (step.at === "front" || step.at === "foot" || step.at === "behind") {
    const host = byId(step.of); if (!host) return [];
    const f = host.face ?? "s", g = 0.1;
    let box;
    if (step.at === "front") box = f === "s" ? { x: host.x + host.w / 2 - w / 2, y: host.y + host.h + g, w, h } : f === "n" ? { x: host.x + host.w / 2 - w / 2, y: host.y - g - h, w, h } : f === "e" ? { x: host.x + host.w + g, y: host.y + host.h / 2 - w / 2, w: h, h: w } : { x: host.x - g - h, y: host.y + host.h / 2 - w / 2, w: h, h: w };
    else if (step.at === "behind") box = f === "s" ? { x: host.x + host.w / 2 - w / 2, y: host.y - g - h, w, h } : f === "n" ? { x: host.x + host.w / 2 - w / 2, y: host.y + host.h + g, w, h } : f === "e" ? { x: host.x - g - h, y: host.y + host.h / 2 - w / 2, w: h, h: w } : { x: host.x + host.w + g, y: host.y + host.h / 2 - w / 2, w: h, h: w };
    else { /* the foot of a bed: the end away from its head */
      const head = host.headAt; box = head === "n" ? { x: host.x + host.w / 2 - w / 2, y: host.y + host.h + g, w, h } : head === "s" ? { x: host.x + host.w / 2 - w / 2, y: host.y - g - h, w, h } : head === "w" ? { x: host.x + host.w + g, y: host.y + host.h / 2 - w / 2, w: h, h: w } : { x: host.x - g - h, y: host.y + host.h / 2 - w / 2, w: h, h: w };
      box.face = FACE[head]; }
    if (box) { box.x = Math.min(Math.max(box.x, r.x + 0.05), r.x + r.w - box.w - 0.05); box.y = Math.min(Math.max(box.y, r.y + 0.05), r.y + r.h - box.h - 0.05); out.push({ ...box, face: box.face ?? f }); }
  }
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
  if (want.door === "far-front") { const front = doors.filter(d => d.o.front); if (front.length) s += Math.min(...front.map(d => gap(c, d.sq))) * 1.5; }
  /* a shop counter looks at the way in: its working side turned towards the front door */
  if (want.faceDoor && c.face) { const fd = doors.find(d => d.o.front); if (fd) { const [cx, cy] = centre(c), [dx, dy] = centre(fd.sq), l = Math.hypot(dx - cx, dy - cy) || 1, v = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[c.face]; s += 8 * ((dx - cx) * v[0] + (dy - cy) * v[1]) / l; } }
  if (want.middle) s -= dist(c, { x: r.x + r.w / 2, y: r.y + r.h / 2, w: 0, h: 0 }) * 1.5;
  if (want.near) { const [id, d] = want.near, q = id === "door" ? doors.map(d => d.sq).sort((a, b) => gap(c, a) - gap(c, b))[0] : id === "frontdoor" ? doors.find(x => x.o.front)?.sq : id === "backdoor" ? doors.find(x => !x.o.front)?.sq : byId(id);
    if (q) { const g = gap(c, q); s += g <= d ? 5 - g : -(g - d) * 2; } }
  if (want.far) { const [id, d] = want.far, q = byId(id); if (q) { const g = gap(c, q); s += g >= d ? 1 : -(d - g) * 3; } }
  if (want.mouth) { const [id, lo, hi] = want.mouth, q = byId(id); if (q) { const m = mouthPoint(q, (lo + hi) / 2), [cx, cy] = centre(c); s += 6 - Math.hypot(cx - m[0], cy - m[1]) * 3; } }
  if (want.beside) { const [id] = want.beside, q = byId(id); if (q) { const hp = headPoint(q), [cx, cy] = centre(c); s += 6 - Math.hypot(cx - hp[0], cy - hp[1]) * 4; } }
  if (want.centred && c.wall) { const along = c.wall === "n" || c.wall === "s" ? c.w : c.h; s -= Math.abs(c.along + along / 2 - c.len / 2) * 1.2; }
  if (want.behind) { const q = byId(want.behind); if (q && c.wall && FACE[c.wall] === q.face) { const span = q.face === "s" || q.face === "n" ? Math.min(c.x + c.w, q.x + q.w) - Math.max(c.x, q.x) : Math.min(c.y + c.h, q.y + q.h) - Math.max(c.y, q.y); s += 4 - gap(c, q) + 3 * Math.max(0, span); } }
  /* storage keeps off the middle of a wall run opposite the door, so lanes stay open: a small pull to corners */
  if (step.pass === "storage" && c.wall && step.at !== "hung") s += Math.max(0, 1 - Math.min(c.along, c.len - c.along - (c.wall === "n" || c.wall === "s" ? c.w : c.h)) / 3) * 0.5;
  return s;
}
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
/** Places one step in its room: the best legal candidate that keeps the room reachable, or null. */
function place1(floor, r, step, placed, rand, only = () => true) {
  /* each square a piece (with its chairs) spoils for fighting costs a little, so pieces sit square to the grid where they can */
  const cands = candidates(floor, r, step, placed).filter(only).map(c => { const p = piece(step, c); return { c, s: score(floor, r, step, c, placed, rand) - 0.6 * spoiled([p, ...companions(step, p)].filter(stands)) }; }).sort((a, b) => b.s - a.s);
  for (const { c } of cands) {
    const p = piece(step, c);
    if (illegal(floor, r, p, placed)) continue;
    const extra = companions(step, p);
    if (extra.some(e => illegal(floor, r, e, [...placed, p]))) continue;
    if (stands(p) && !reachable(floor, r, [...placed, p, ...extra])) continue;
    if (step.chimney && !chimneyFits(floor, r, p, step, placed)) continue;
    return [p, ...extra];
  }
  return null;
}
function piece(step, c) {
  const p = { id: step.id, kind: step.kind, label: step.label, x: r3(c.x), y: r3(c.y), w: r3(c.w), h: r3(c.h), z: step.z, color: step.color };
  for (const k of ["group", "glow", "surface", "water", "plural"]) if (step[k] != null) p[k] = step[k];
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
function companions(step, p) {
  const out = [];
  if (step.top) out.push({ id: step.top.id, kind: step.top.kind, label: step.top.label, x: r3(p.x + (p.w - step.top.w) / 2), y: r3(p.y + (p.h - step.top.h) / 2 + 0.05), w: step.top.w, h: step.top.h, z: step.top.z, color: step.top.color, on: p.id, group: p.group });
  if (step.chairs === 1) {   /* one chair, on the side the table is used from */
    const cw = 0.55, f = p.face ?? "s", cx = p.x + p.w / 2 - cw / 2, cy = p.y + p.h / 2 - cw / 2;
    const c = f === "n" ? { x: cx, y: p.y - cw - 0.1 } : f === "s" ? { x: cx, y: p.y + p.h + 0.1 } : f === "w" ? { x: p.x - cw - 0.1, y: cy } : { x: p.x + p.w + 0.1, y: cy };
    out.push({ id: `${p.id}-chair-1`, kind: "chair", label: "a chair", x: r3(c.x), y: r3(c.y), w: cw, h: cw, z: 3, color: "#6e4a2c", part: p.id });
  } else if (step.chairs) {
    const long = p.w >= p.h, n = step.chairs / 2, cw = 0.55;
    for (let i = 0; i < n; i++) for (const side of [0, 1]) {
      const t = (i + 0.5) / n;
      const c = long ? { x: p.x + p.w * t - cw / 2, y: side ? p.y + p.h + 0.1 : p.y - cw - 0.1 } : { x: side ? p.x + p.w + 0.1 : p.x - cw - 0.1, y: p.y + p.h * t - cw / 2 };
      out.push({ id: `${p.id}-chair-${i * 2 + side + 1}`, kind: "chair", label: "a chair", x: r3(c.x), y: r3(c.y), w: cw, h: cw, z: 3, color: "#6e4a2c", part: p.id });
    }
  }
  return out;
}
/** A hearth or forge needs its chimney outside the wall behind it, clear of every other outside piece and inside the map. */
function chimneyFits(floor, r, p, step, placed = []) {
  const ch = chimneyFor(p, step), place = floor._place; if (!ch) return false;
  if (!sides(floor, r).find(s => s.side === p._wall)?.outside) return false;                       /* only through an outside wall */
  if (ch.x < 0 || ch.y < 0 || (place && (ch.x + ch.w > place.cols || ch.y + ch.h > place.rows))) return false;
  if (floor.rooms.some(q => overlapArea(ch, q) > 0.01)) return false;                                /* never into another room */
  if (placed.some(q => kindOf(q).outside && hits(ch, q))) return false;                               /* clear of the woodpile and other chimneys */
  for (const o of floor.openings) { const [x0, y0] = o.a, [x1, y1] = o.b, sq = y0 === y1 ? { x: Math.min(x0, x1), y: y0 - 1, w: 1, h: 2 } : { x: x0 - 1, y: Math.min(y0, y1), w: 2, h: 1 }; if (hits(ch, sq)) return false; }
  return true;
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
  const place = JSON.parse(JSON.stringify(shell)), missed = [], skipped = [];
  /* 0.4.0: every floor, the ground floor first with the stream of numbers it always had (so a building's ground floor is furnished the same
     with or without floors); each other floor has its own */
  for (const floor of place.floors) furnishFloor(place, floor, rng(hashOf((floor.elev ?? 0) === 0 ? `${place.id}|${seed}` : `${place.id}|${seed}|${floor.id}`)), missed, skipped);
  place.furnished = { seed, missed, skipped };
  return place;
}
function furnishFloor(place, floor, rand, missed, skipped) {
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
    const got = place1(floor, r, step, placed, rand); if (!got) { if (!extra) (step.pass === "storage" || step.optional ? skipped : missed).push(`${step.label} in ${r.label}${place.floors.length > 1 ? ` (${(floor.name ?? floor.id).toLowerCase()})` : ""}`); return null; }
    /* past the anchor, a piece that would leave less than the room's fighting floor is left out (said in furnished.skipped) */
    if (step.pass !== "anchor" && !roomToFight(r, [...placed, ...got], 0)) { if (!extra) skipped.push(`${step.label} in ${r.label}`); return null; }
    placed.push(...got); return got[0]; };
  const rooms = floor.rooms.filter(r => PURPOSES[r.purpose]), stepsOf = renamer(rooms);
  /* 1. the anchors, 2. the use groups, 3. storage along the walls left: room by room within each pass, so every room's anchor goes first */
  const passes = list => { for (const pass of list) for (const r of rooms) for (const step of stepsOf(r, pass)) {
    if (step.minArea && r.w * r.h < step.minArea) continue;   /* the open floor of a big room only */
    const p = add(r, { ...step, pass }); if (!p) continue;
    if (step.chimney) { const ch = chimneyFor(p, step); placed.push({ id: `${p.id}-chimney`, kind: "chimney", label: step.chimney.label, ...Object.fromEntries(Object.entries(ch).map(([k, v]) => [k, r3(v)])), z: step.chimney.z, color: step.chimney.color }); }
  } };
  passes(["anchor", "groups", "storage"]);
  /* 4. dead space: bare corners first, then bare wall stretches, from the room's own filler list (Rhea, 10:09 AM: fill it as the painter did) */
  for (const r of rooms) {
    const fills = PURPOSES[r.purpose].fill; let k = 0;
    for (let round = 0; round < 24; round++) {   /* 24 (0.3.0): a big shop floor from a brief has more holes than 0.2.0's rooms */
      const holes = bareSpots(floor, r, placed); if (!holes.length || !roomToFight(r, [...placed])) break;
      let done = false;
      for (const h of holes) {
        for (let i = 0; i < fills.length && !done; i++) {
          const f = fills[(k + i) % fills.length], step = { ...f, id: `${r.id}-fill-${round + 1}`, at: f.at ?? (h.corner ? "corner" : "wall") };
          const got = place1(floor, r, { ...step, pass: "fill" }, placed, rand, c => hits(c, h.box));
          if (got && roomToFight(r, [...placed, ...got])) { placed.push(...got); done = true; k++; }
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
  for (const r of rooms) for (const step of ["anchor", "groups", "storage", "middle"].flatMap(pass => stepsOf(r, pass))) {
    const p = placed.find(q => q.id === step.id); if (!p) continue;
    if (step.light) { const [mx, my] = mouthPoint(p, 0.2); lights.push({ kind: step.light.kind, fixture: p.id, x: r3(mx), y: r3(my), bright: step.light.bright, dim: step.light.dim, color: step.light.color }); }
    if (step.candle) { const cid = `candle-${p.id}`, [cx, cy] = centre(p);
      placed.push({ id: cid, kind: "candle", label: "a candle", x: r3(cx - 0.1), y: r3(cy - 0.1), w: 0.2, h: 0.2, z: (p.z ?? 2.5) + 0.6, color: "#efe6cf", on: p.id });
      lights.push({ kind: "candle", fixture: cid, x: r3(cx), y: r3(cy), bright: 0, dim: 10, color: "#ffb95d" }); }
  }
  for (const p of placed) { delete p._wall; delete p.headAt; delete p.keep; }
  floor.pieces = placed; floor.lights = lights;
}
/** The steps of a room's pass. When two rooms would use the same piece id (two bedrooms, or a kitchen's and a parlour's hearth, from a
    brief: 0.3.0), each such room's piece ids, and the ids its wishes name, get the room's id in front, so "the bed" of one bedroom is never
    found in the other. A room whose ids clash with no other keeps its plain ids (the 0.2.0 fixed buildings). */
function renamer(rooms) {
  const idsOf = purpose => new Set(Object.values(PURPOSES[purpose]).flat().flatMap(s => [s.id, s.top?.id]).filter(Boolean));
  /* a room's ids clash when another room on the floor uses one of them (two bedrooms; a kitchen's and a parlour's hearth) */
  const clash = new Set(rooms.filter(r => rooms.some(q => q !== r && [...idsOf(r.purpose)].some(id => idsOf(q.purpose).has(id)))).map(r => r.id));
  return (r, pass) => {
    const list = PURPOSES[r.purpose][pass] ?? []; if (!clash.has(r.id)) return list;
    const ids = idsOf(r.purpose);
    const ren = id => (ids.has(id) ? `${r.id}-${id}` : id);
    return list.map(s => {
      const c = { ...s, id: s.id && ren(s.id) }; if (s.of) c.of = ren(s.of); if (s.top) c.top = { ...s.top, id: ren(s.top.id) };
      if (s.want) { c.want = { ...s.want }; for (const k of ["near", "far", "mouth", "beside"]) if (Array.isArray(s.want[k])) c.want[k] = [ren(s.want[k][0]), ...s.want[k].slice(1)];
        if (s.want.behind) c.want.behind = ren(s.want.behind); if (s.want.opposite) c.want.opposite = ren(s.want.opposite); }
      return c; });
  };
}
const roomToFight = (r, pieces, margin = 1) => {
  /* a flight of stairs is walked on (0.4.0): it takes nothing from the fighting floor */
  let clear = 0; for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) if (!pieces.some(q => stands(q) && !kindOf(q).walk && hits(q, { x, y, w: 1, h: 1 }))) clear++;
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
