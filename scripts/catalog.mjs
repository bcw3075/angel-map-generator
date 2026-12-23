/* The catalogue of pieces, as data: what each kind of piece is, how tall, which side is used and how much clear floor that side
   needs, what the painter may lay on top of it, and how the photographer shapes it. Pure data, no Foundry globals.
   Clear floor (design doc, "Furnishing: placement that makes sense"): may be shared by two pieces, never filled by one.
   `use`: "front" (the piece's `face` side), "long" (one long side, the `face` one), "all" (every side), or none.
   `job` (0.12.0): what a person does at it: work, rest, store, or none (hung things, rugs, statues, stairs, plants); a kind not named here is none.
   `hay` (0.12.0): it is hay or straw, so no fire's work should stand near it.
   `tall`: over about 3 ft and solid (stops movement and the view behind it: fight.mjs `ROLES`, 0.6.0); low pieces may stand under a window. */
export const KINDS = {
  forge:     { tall: true, job: "work",  use: "front", clear: 2, shape: "forge",    plural: "forges" },
  bellows:   { tall: false, job: "work", shape: "bellows" },
  stump:     { tall: false, job: "work", shape: "stump",    round: true },
  anvil:     { tall: false, job: "work", shape: "anvil",    on: true },
  trough:    { tall: false, job: "work", use: "front", clear: 1, shape: "trough" },
  coal:      { tall: false, job: "work", use: "front", clear: 1, shape: "coal" },
  basket:    { tall: false, job: "store", shape: "basket",   round: true, plural: "baskets" },   /* 0.11.1: a coal cellar's, no kind of the catalogue's until then */
  bench:     { tall: false, job: "work", use: "front", clear: 1, shape: "bench",    surface: true },
  rack:      { tall: true, job: "work",  use: "front", clear: 1, shape: "rack" },
  barstock:  { tall: false, job: "store", shape: "barstock" },
  grindstone:{ tall: false, job: "work", use: "front", clear: 1, shape: "grindstone" },
  bucket:    { tall: false, job: "store", shape: "bucket",   round: true },
  crate:     { tall: false, job: "store", shape: "crate",    plural: "crates" },
  barrel:    { tall: false, job: "store", shape: "barrel",   round: true, plural: "barrels" },
  hearth:    { tall: true, job: "work",  use: "front", clear: 1, shape: "hearth" },
  chimney:   { tall: true, job: "work",  shape: "chimney",  outside: true },
  woodbox:   { tall: false, job: "store", use: "front", clear: 1, shape: "woodbox" },
  rug:       { tall: false, job: "none", flat: true, shape: "rug" },
  table:     { tall: false, job: "work", use: "all", clear: 1, shape: "table", surface: true },
  chair:     { tall: false, job: "rest", shape: "chair",    plural: "chairs" },
  shelves:   { tall: true, job: "store",  use: "front", clear: 1, shape: "shelves", surface: true },
  sideboard: { tall: false, job: "store", use: "front", clear: 1, shape: "sideboard", surface: true },
  bed:       { tall: false, job: "rest", use: "long", clear: 1, shape: "bed" },
  nightstand:{ tall: false, job: "rest", shape: "nightstand", surface: true },
  chest:     { tall: false, job: "store", use: "front", clear: 1, shape: "chest" },
  wardrobe:  { tall: true, job: "store",  use: "front", clear: 1, shape: "wardrobe" },
  washstand: { tall: false, job: "work", use: "front", clear: 1, shape: "washstand", surface: true },
  pegs:      { tall: false, job: "none", hung: true, shape: "pegs" },
  candle:    { tall: false, job: "none", on: true, shape: "candle", plural: "candles" },
  woodpile:  { tall: false, job: "store", shape: "woodpile", outside: true },
  counter:   { tall: false, job: "work", use: "front", clear: 1, shape: "counter",  surface: true },
  stool:     { tall: false, job: "rest", shape: "stool",    round: true },
  sack:      { tall: false, job: "store", shape: "sack",     plural: "sacks" },
  wheel:     { tall: false, job: "store", shape: "stump",    round: true, plural: "wheels" },
  desk:      { tall: false, job: "work", use: "front", clear: 1, shape: "table", surface: true },
  /* 0.4.0, floors: a flight of stairs on the floor it leaves (its face: the foot, kept clear), and its open stairwell with a railing on the floor
     above (its face: the head, where you step off, kept clear). `walk`: a token may stand on it, so it takes nothing from a room's fighting floor */
  stairs:    { tall: false, job: "none", use: "front", clear: 1, shape: "stairs", walk: true, plural: "flights of stairs" },
  stairwell: { tall: false, job: "none", use: "front", clear: 1, shape: "stairwell", walk: true },
  roof:      { tall: false, job: "none", shape: "roof", flat: true },   /* drawn only: the roof of a room below no upper floor covers (render.mjs) */
  casks:     { tall: false, job: "store", use: "front", clear: 1, shape: "casks", plural: "cask racks" },
  /* 0.5.1, the yard (yard.mjs): outside pieces (their part in a fight: fight.mjs, 0.6.0) */
  seat:      { tall: false, job: "rest", shape: "seat",     outside: true, plural: "benches" },
  lanternpost:{ tall: false, job: "none", shape: "lanternpost", round: true, outside: true, plural: "lantern posts" },
  garden:    { tall: false, job: "none", shape: "garden",   flat: true, outside: true },
  flowers:   { tall: false, job: "none", shape: "flowers",  flat: true, outside: true, plural: "flower beds" },
  shrub:     { tall: false, job: "none", shape: "shrub",    round: true, outside: true, plural: "shrubs" },
  fence:     { tall: false, job: "none", shape: "fence",    outside: true },
  /* 0.5.2: a tree of the land round the spot (yard.mjs, from Survey Sheet's read); since 0.6.0 its `trunk` (radius in feet) is a ring of walls (fight.mjs) */
  tree:      { tall: false, job: "none", shape: "tree",     round: true, outside: true, plural: "trees" },
  /* 0.7.0, ruins (ruin.mjs): a heap of fallen stone and timber, difficult terrain with lesser cover (fight.mjs) */
  rubble:    { tall: false, job: "none", shape: "rubble",   plural: "heaps of rubble" },
  /* 0.7.0, crypts (crypt.mjs): the dead's furniture. A sarcophagus is used from its long sides (lid, carvings), niches are cut into a wall */
  sarcophagus:{ tall: false, job: "store", use: "long", clear: 1, shape: "sarcophagus", plural: "sarcophagi" },
  niches:    { tall: false, job: "none", hung: true, shape: "niches" },
  altar:     { tall: false, job: "work", use: "front", clear: 1, shape: "altar", surface: true },
  statue:    { tall: true, job: "none",  shape: "statue",   plural: "statues" },
  pillar:    { tall: true, job: "none",  shape: "pillar",   round: true, plural: "pillars" },
  urn:       { tall: false, job: "store", shape: "urn",      round: true, plural: "urns" },
  bones:     { tall: false, job: "store", flat: true, shape: "bones" },
  brazier:   { tall: false, job: "work", shape: "brazier",  round: true, plural: "braziers" },
  pew:       { tall: false, job: "rest", use: "front", clear: 1, shape: "pew", plural: "pews" },
  ossuary:   { tall: true, job: "store",  use: "front", clear: 1, shape: "ossuary", surface: true },
  circle:    { tall: false, job: "work", flat: true, shape: "circle" },
  /* 0.8.0, a farm (site.mjs, furnish.mjs): a stall's low plank sides and manger; hay piled high (blocks) and bales (low); the yard's well,
     cart, haystack and muck heap */
  stall:     { tall: false, job: "work", use: "front", clear: 1, shape: "stall",    plural: "stalls" },
  hay:       { tall: true, job: "store", hay: true,  shape: "hay",      plural: "stacks of hay" },
  bales:     { tall: false, job: "store", hay: true, shape: "bales",    plural: "rows of hay bales" },
  plough:    { tall: false, job: "work", shape: "plough",   plural: "ploughs" },
  barrow:    { tall: false, job: "work", shape: "barrow",   plural: "wheelbarrows" },
  bin:       { tall: false, job: "store", use: "front", clear: 1, shape: "bin", plural: "grain bins" },
  well:      { tall: false, job: "work", shape: "well",     round: true, outside: true, plural: "wells" },
  cart:      { tall: false, job: "store", shape: "cart",     outside: true, plural: "carts" },
  haystack:  { tall: true, job: "store", hay: true,  shape: "haystack", round: true, outside: true, plural: "haystacks" },
  muck:      { tall: false, job: "work", shape: "muck",     outside: true },
  /* 0.8.0, the inn, manor, temple, guard tower and mill (brief.mjs, furnish.mjs): new kinds drawn with the shapes above */
  bar:       { tall: false, job: "work", use: "front", clear: 1, shape: "counter", surface: true, plural: "bars" },
  bunk:      { tall: false, job: "rest", use: "long", clear: 1, shape: "bed", plural: "bunks" },
  millstones:{ tall: false, job: "work", use: "all", clear: 1, shape: "grindstone", plural: "pairs of millstones" },
  gear:      { tall: true, job: "work",  shape: "stump", round: true, plural: "great gears" },
  hopper:    { tall: false, job: "work", use: "front", clear: 1, shape: "bin", plural: "hoppers" },
  waterwheel:{ tall: true, job: "work",  shape: "waterwheel", outside: true, plural: "water wheels" },
  race:      { tall: false, job: "work", flat: true, shape: "trough", outside: true },
  lectern:   { tall: false, job: "work", use: "front", clear: 1, shape: "nightstand", surface: true, plural: "lecterns" },
  font:      { tall: false, job: "work", shape: "urn", round: true, plural: "fonts" },
  rail:      { tall: false, job: "none", shape: "fence", outside: true, plural: "hitching rails" },
  carriage:  { tall: false, job: "store", shape: "cart", plural: "carts" },
  /* 0.8.0 (Fable review 1): a mill's upright shaft and its sack traps */
  shaft:     { tall: true, job: "work",  shape: "pillar", round: true, plural: "shafts" },
  trapdoor:  { tall: false, job: "none", flat: true, walk: true, shape: "rug", plural: "trapdoors" },
  /* 0.11.0: a ladder let down through a hatch (its foot is climbed onto, never bumped into) */
  ladder:    { tall: false, job: "none", flat: true, walk: true, shape: "ladder", plural: "ladders" },
  axle:      { tall: false, job: "work", shape: "barstock", plural: "axles" },
  privy:     { tall: true, job: "rest",  shape: "privy",    outside: true, plural: "privies" },
  /* Fable review 2: a farm's beasts beyond the barn: hens in a coop, pigs in a sty */
  /* Fable review 3: a windmill's sails, high overhead (seen edge-on from above) */
  sails:     { tall: false, job: "work", shape: "sails",    outside: true, flat: true, plural: "sails" },
  coop:      { tall: false, job: "rest", shape: "privy",    outside: true, plural: "hen coops" },
  sty:       { tall: false, job: "rest", shape: "pen",      outside: true, plural: "pigsties" },
  grave:     { tall: false, job: "store", shape: "grave",    outside: true, plural: "graves" },
  bellpost:  { tall: true, job: "work",  shape: "pillar",   round: true, outside: true, plural: "bell posts" },
  alarmbell: { tall: true, job: "work",  shape: "pillar",   round: true, plural: "alarm bells" },
  spillway:  { tall: false, job: "work", flat: true, shape: "channel", outside: true, plural: "spillways" },   /* 0.15.0: a mill's side channel */
  sluice:    { tall: false, job: "work", shape: "fence",    outside: true, plural: "sluice gates" },
  footbridge:{ tall: false, job: "none", flat: true, walk: true, shape: "bridge", outside: true, plural: "footbridges" },
  /* castles part 2 (slice A): a spiral stair in a tower's or keep's corner (its face: the open side, kept clear; a token stands on it to
     change level); a cell's straw pallet and the iron ring in its wall */
  spiral:    { tall: false, job: "none", use: "front", clear: 1, shape: "spiral", walk: true, plural: "spiral stairs" },
  straw:     { tall: false, job: "rest", hay: true, flat: true, shape: "straw", plural: "straw pallets" },
  ring:      { tall: false, job: "none", hung: true, shape: "ring", plural: "wall rings" },
  /* Fable review 24 (A1-5): a lantern hung on an iron bracket on the wall (the guard's in the cells), drawn as one, not as clothes pegs */
  lantern:   { tall: false, job: "none", hung: true, shape: "lantern", plural: "hanging lanterns" },
  /* castles part 2 (slice B): a hall's dais (a step up a token stands on), the keep's well and garderobes, a bakehouse's ovens, the kennels'
     pens, and the great castle's drill yard: pells and archery butts */
  tablebench:{ tall: false, job: "rest", shape: "bench", plural: "benches" },   /* a long bench at a hall's table: sat on from its ends and its outer side, no floor of its own kept */
  dais:      { tall: false, job: "rest", flat: true, walk: true, shape: "dais", plural: "daises" },
  wellhead:  { tall: false, job: "work", shape: "well", round: true, plural: "wells" },
  garderobe: { tall: true, job: "rest",  use: "front", clear: 1, shape: "privy", plural: "garderobes" },
  oven:      { tall: true, job: "work",  use: "front", clear: 1, shape: "hearth", plural: "ovens" },
  kennel:    { tall: false, job: "rest", use: "front", clear: 1, shape: "pen", plural: "dog pens" },
  pell:      { tall: true, job: "work",  shape: "pillar", round: true, outside: true, plural: "pells" },
  butt:      { tall: true, job: "work",  use: "front", clear: 1, shape: "hay", outside: true, plural: "archery butts" },
  /* castles part 3, run 5 (the lived-in ward): a great castle's round stone dovecote under its conical roof */
  dovecote:  { tall: true, job: "store",  shape: "pillar", round: true, outside: true, plural: "dovecotes" },
  /* castles part 2 (slice C): the gatehouse's winch room: a murder hole's iron grate in the floor (walked over), the portcullis winch and the
     cauldron by the murder holes */
  grate:     { tall: false, job: "none", flat: true, walk: true, shape: "grate", plural: "murder-hole grates" },
  /* keeps: a stone seat along the side of a window's recess in a tower's thick wall (flat and walked over: the recess is the way to the window) */
  windowseat:{ tall: false, job: "rest", flat: true, walk: true, shape: "bench", plural: "window seats" },
  /* keeps: a household's straw pallet on the floor; what the years leave in the yard: rank weeds, the gate's fallen leaves, scree fanned from a
     fallen wall (flat, walked over) */
  pallet:    { tall: false, job: "rest", shape: "straw", plural: "straw pallets" },
  weeds:     { tall: false, job: "none", flat: true, walk: true, shape: "weeds", outside: true, plural: "patches of weeds" },
  gateleaf:  { tall: false, job: "none", flat: true, walk: true, shape: "gateleaf", outside: true, plural: "fallen gate leaves" },
  stepstump: { tall: false, job: "none", shape: "stepstump", outside: true, plural: "stumps of stone steps" },
  scree:     { tall: false, job: "none", flat: true, walk: true, shape: "rubble", plural: "spreads of fallen stone" },
  winch:     { tall: false, job: "work", shape: "winch", plural: "winches" },
  cauldron:  { tall: false, job: "work", shape: "cauldron", round: true, plural: "cauldrons" }
};

/** The catalogue entry of a piece (an unknown kind is a plain low box). */
export const kindOf = p => KINDS[p.kind] ?? { tall: (p.z ?? 0) > 3, shape: "box" };

/** The share of a room's squares kept fully clear for a fight: two fifths (Rhea, 2026-12-06, 4:19 PM, card "Two-fifths clear"), a third in store rooms. */
export const clearShare = r => /store|pantry|cellar|shed|granary|stable|byre|vestry|sidechapel/.test(r.purpose) || r.purpose === "tomb" ? 1 / 3 : 2 / 5;   /* a cellar is a store (0.4.0); 0.8.0: a shed and a granary are too; a keep's byre a stable */
