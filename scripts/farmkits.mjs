/* The furniture of a farm's buildings (0.21.0, farm.mjs lays them out): a barn's sheaves and threshing tools, a cow house, a farm's stable, an open hay
   barn, a cart shed. The stalls, the drain, the threshing boards and the carts that need an exact spot are set by the shells themselves
   (farm.mjs, `keep`), so what stands here goes round them. The steps read as furnish.mjs PURPOSES' do. Pure data. */
const HAY = "#c8a85a", WOOD = "#7a5a3a", DARK = "#5b4129";
/** The groom's things of a stable of any kind. */
const bucket = label => ({ kind: "bucket", label, w: 0.6, h: 0.6, z: 2, color: "#7a6a50", at: "wall", once: true });

export const FARM_KITS = {
  /* corn in the straw piled in the end bays, the middle bay bare for the flail (`offLine: "only"`: never in the line of the cart doors) */
  barn: {
    anchor: [{ id: "barn-sheaves-1", kind: "hay", label: "sheaves of corn stacked high, waiting to be threshed", at: "corner", w: 2.6, h: 1.8, z: 7, color: HAY, offLine: "only", want: { door: "away" } }],
    groups: [
      { id: "barn-sheaves-2", kind: "hay", label: "sheaves of corn stacked high", at: "corner", w: 2.2, h: 1.6, z: 7, color: HAY, offLine: "only", want: { near: ["barn-sheaves-1", 3] }, minArea: 60 },
      { id: "barn-straw", kind: "bales", label: "threshed straw tied in rough bundles", at: "corner", w: 2, h: 1.4, z: 3, color: "#d0b46a", offLine: "only", want: { far: ["barn-sheaves-1", 6] } },
      { id: "barn-tools", kind: "pegs", label: "pegs with two flails, wooden rakes and a hay fork", at: "hung", w: 1.6, h: 0.25, z: 5.5, color: DARK, offLine: "only" },
      { id: "winnow", kind: "sack", label: "a heap of threshed grain beside a winnowing basket", at: "free", w: 1.3, h: 1, z: 1.5, color: "#cda85a", offLine: "only", want: { near: ["door", 2] }, optional: true }
    ],
    storage: [
      { id: "barn-sacks", kind: "sack", label: "sacks of threshed grain", at: "corner", w: 1.2, h: 0.8, z: 2, color: "#b09a70", offLine: "only", optional: true },
      { id: "barn-plough", kind: "plough", label: "a wooden plough with an iron share", at: "wall", w: 2.2, h: 0.9, z: 2.5, color: "#6a4a2c", offLine: "only", optional: true, minArea: 60 }
    ],
    fill: [
      { kind: "bin", label: "a chaff bin", w: 1.4, h: 0.8, z: 3, color: WOOD, at: "wall", offLine: "only", once: true },
      { kind: "sack", label: "empty grain sacks in a pile", w: 1, h: 0.8, z: 1.5, color: "#b09a70", offLine: "only" },
      { kind: "crate", label: "a crate of old harness", w: 0.8, h: 0.8, z: 2, color: "#8a6a44", offLine: "only", once: true },
      { kind: "bales", label: "a few loose sheaves", w: 1.2, h: 0.8, z: 3, color: HAY, offLine: "only" }
    ]
  },
  cowhouse: {
    anchor: [],
    groups: [
      { id: "cow-feed", kind: "bin", label: "a feed bin of bran and chopped turnip", at: "wall", w: 1.2, h: 0.7, z: 3, color: WOOD, want: { window: "away" }, optional: true },
      { id: "cow-hay", kind: "hay", label: "a heap of hay for the cattle", at: "corner", w: 1.1, h: 1, z: 4, color: HAY, optional: true }
    ],
    storage: [
      { id: "cow-pegs", kind: "pegs", label: "pegs with halters, a yoke and a hay fork", at: "hung", w: 1.1, h: 0.2, z: 5, color: DARK, optional: true }
    ],
    fill: [{ kind: "bucket", label: "a milking pail and a stool", w: 0.7, h: 0.6, z: 2, color: "#7a6a50", at: "wall" }]
  },
  farmstable: {
    anchor: [],
    groups: [
      { id: "stable-bin", kind: "bin", label: "a feed bin of oats", at: "wall", w: 1.2, h: 0.7, z: 3, color: WOOD, optional: true },
      { id: "stable-tack", kind: "rack", label: "a rack of collars, bridles and plough harness", at: "wall", w: 1.5, h: 0.4, z: 5.5, color: DARK, want: { window: "away" }, optional: true }
    ],
    storage: [{ id: "stable-hay", kind: "hay", label: "a heap of hay for the horses", at: "corner", w: 1.1, h: 1, z: 4, color: HAY, optional: true }],
    fill: [bucket("a water bucket"), { kind: "chest", label: "a chest of horse blankets", w: 1, h: 0.6, z: 2, color: "#5e3e22", at: "wall", once: true }]
  },
  haybarn: {
    anchor: [{ id: "haybarn-1", kind: "hay", label: "sheaves of hay stacked high under the roof", at: "wall", w: 3.4, h: 2.4, z: 8, color: HAY, want: { corner: true } }],
    groups: [
      { id: "haybarn-2", kind: "hay", label: "sheaves of hay stacked high under the roof", at: "wall", w: 2.4, h: 1.8, z: 7, color: HAY, want: { far: ["haybarn-1", 1.2], corner: true }, optional: true },
      { id: "haybarn-3", kind: "bales", label: "loose sheaves of hay thrown down from the stack", at: "free", w: 1.6, h: 1.1, z: 3, color: HAY, want: { near: ["haybarn-2", 0.8] }, optional: true },
      { id: "haybarn-4", kind: "hay", label: "sheaves of hay stacked in steps", at: "free", w: 2.4, h: 1.8, z: 6, color: HAY, optional: true },
      { id: "haybarn-5", kind: "hay", label: "sheaves of hay stacked under the roof", at: "wall", w: 2, h: 1.6, z: 7, color: HAY, optional: true }
    ],
    storage: [{ id: "haybarn-ladder", kind: "rack", label: "a rack of hay forks, rakes and a hay knife", at: "wall", w: 1.4, h: 0.4, z: 5, color: DARK, optional: true }],
    fill: [{ kind: "bales", label: "a few hay sheaves", w: 1.2, h: 0.8, z: 3, color: HAY }]
  },
  /* the hay over a stable (0.8.0) */
  loft: {
    anchor: [
      { id: "loft-hay-1", kind: "hay", label: "loose hay piled high", at: "wall", w: 3, h: 2, z: 7, color: "#c8a85a", want: { window: "away" } }
    ],
    groups: [
      { id: "loft-hay-2", kind: "hay", label: "loose hay piled high", at: "wall", w: 3, h: 2, z: 7, color: "#c8a85a", want: { far: ["loft-hay-1", 2], window: "away" }, optional: true }
    ],
    storage: [
      { id: "loft-bales", kind: "bales", label: "a row of hay sheaves", at: "wall", w: 2.4, h: 0.9, z: 3, color: "#c8a85a", want: { far: ["loft-hay-1", 1] } },
      { id: "loft-sacks", kind: "sack", label: "sacks of seed grain", at: "corner", w: 1.0, h: 0.8, z: 2, color: "#b09a70" }
    ],
    fill: [
      { kind: "bales", label: "a few hay sheaves", w: 1.2, h: 0.8, z: 3, color: "#c8a85a" },
      { kind: "sack", label: "sacks of seed grain", w: 1.0, h: 0.8, z: 2, color: "#b09a70" },
      { kind: "crate", label: "a crate of old harness", w: 0.8, h: 0.8, z: 2, color: "#8a6a44", once: true },
      { kind: "sack", label: "a heap of loose straw", w: 1.2, h: 1.0, z: 1.5, color: "#c8b070" },
      { kind: "rack", label: "a rack of hay rakes and forks", w: 1.4, h: 0.4, z: 5, color: "#5b4129", at: "wall", once: true }
    ]
  },
  cartshed: {
    anchor: [],
    groups: [],
    storage: [{ id: "cart-wheels", kind: "rack", label: "spare cart wheels leaning against the boards", at: "wall", w: 1.4, h: 0.4, z: 4.5, color: "#5e4630", optional: true }],
    fill: [
      { kind: "barrel", label: "a barrel of cart grease", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", at: "wall", once: true },
      { kind: "crate", label: "a crate of pins, straps and old harness", w: 0.8, h: 0.8, z: 2, color: "#8a6a44", at: "wall", once: true }
    ]
  }
};
