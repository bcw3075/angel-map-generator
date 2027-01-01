/* The catalogue of pieces, as data: what each kind of piece is, how tall, which side is used and how much clear floor that side
   needs, what the painter may lay on top of it, and how the photographer shapes it. Pure data, no Foundry globals.
   Clear floor (design doc, "Furnishing: placement that makes sense"): may be shared by two pieces, never filled by one.
   `use`: "front" (the piece's `face` side), "long" (one long side, the `face` one), "all" (every side), or none.
   `job` (0.12.0): what a person does at it: work, rest, store, or none (hung things, rugs, statues, stairs, plants); a kind not named here is none.
   `hay` (0.12.0): it is hay or straw, so no fire's work should stand near it.
   `hazard` (0.17.0): what it can do to somebody forced into it: fire (only while it burns: `burns`), fall (only while it is open: `opensDown`),
   current (only while the water runs), or none. `handy` (0.17.0): what somebody in a fight could do with it, in a few words, or none. What
   is Pathfinder's rule in these and what the GM's ruling is held once, in fightread.mjs `BASIS` (docs/features/fight.md, "The fight read").
   `tall`: over about 3 ft and solid (stops movement and the view behind it: fight.mjs `ROLES`, 0.6.0); low pieces may stand under a window. */
export const KINDS = {
  forge:     { hazard: "fire", handy: "none", tall: true, job: "work",  use: "front", clear: 2, shape: "forge",    plural: "forges" },
  bellows:   { hazard: "none", handy: "none", tall: false, job: "work", shape: "bellows" },
  stump:     { hazard: "none", handy: "none", tall: false, job: "work", shape: "stump",    round: true },
  anvil:     { hazard: "none", handy: "none", tall: false, job: "work", shape: "anvil",    on: true },
  trough:    { hazard: "none", handy: "none", tall: false, job: "work", use: "front", clear: 1, shape: "trough" },
  coal:      { hazard: "none", handy: "none", tall: false, job: "work", use: "front", clear: 1, shape: "coal" },
  basket:    { hazard: "none", handy: "none", tall: false, job: "store", shape: "basket",   round: true, plural: "baskets" },   /* 0.11.1: a coal cellar's, no kind of the catalogue's until then */
  bench:     { hazard: "none", handy: "none", tall: false, job: "work", use: "front", clear: 1, shape: "bench",    surface: true },
  rack:      { hazard: "none", handy: "none", tall: true, job: "work",  use: "front", clear: 1, shape: "rack" },
  barstock:  { hazard: "none", handy: "none", tall: false, job: "store", shape: "barstock" },
  grindstone:{ hazard: "none", handy: "none", tall: false, job: "work", use: "front", clear: 1, shape: "grindstone" },
  bucket:    { hazard: "none", handy: "none", tall: false, job: "store", shape: "bucket",   round: true },
  crate:     { hazard: "none", handy: "none", tall: false, job: "store", shape: "crate",    plural: "crates" },
  barrel:    { hazard: "none", handy: "to roll or tip over", tall: false, job: "store", shape: "barrel",   round: true, plural: "barrels" },
  hearth:    { hazard: "fire", handy: "none", tall: true, job: "work",  use: "front", clear: 1, shape: "hearth" },
  chimney:   { hazard: "none", handy: "none", tall: true, job: "work",  shape: "chimney",  outside: true },
  woodbox:   { hazard: "none", handy: "none", tall: false, job: "store", use: "front", clear: 1, shape: "woodbox" },
  /* 0.20.0, a stable's or a barn's mess (mess.mjs): lies flat, stops, slows and covers nobody */
  spill:     { hazard: "none", handy: "none", tall: false, job: "none", flat: true, walk: true, shape: "spill", plural: "spills of hay" },
  clutter:   { hazard: "none", handy: "none", tall: false, job: "none", flat: true, walk: true, shape: "clutter", plural: "odds and ends" },
  rug:       { hazard: "none", handy: "none", tall: false, job: "none", flat: true, shape: "rug" },
  table:     { hazard: "none", handy: "to tip over for cover", tall: false, job: "work", use: "all", clear: 1, shape: "table", surface: true },
  chair:     { hazard: "none", handy: "none", tall: false, job: "rest", shape: "chair",    plural: "chairs" },
  shelves:   { hazard: "none", handy: "none", tall: true, job: "store",  use: "front", clear: 1, shape: "shelves", surface: true },
  sideboard: { hazard: "none", handy: "none", tall: false, job: "store", use: "front", clear: 1, shape: "sideboard", surface: true },
  bed:       { hazard: "none", handy: "none", tall: false, job: "rest", use: "long", clear: 1, shape: "bed" },
  nightstand:{ hazard: "none", handy: "none", tall: false, job: "rest", shape: "nightstand", surface: true },
  chest:     { hazard: "none", handy: "none", tall: false, job: "store", use: "front", clear: 1, shape: "chest" },
  wardrobe:  { hazard: "none", handy: "none", tall: true, job: "store",  use: "front", clear: 1, shape: "wardrobe" },
  washstand: { hazard: "none", handy: "none", tall: false, job: "work", use: "front", clear: 1, shape: "washstand", surface: true },
  pegs:      { hazard: "none", handy: "none", tall: false, job: "none", hung: true, shape: "pegs" },
  candle:    { hazard: "none", handy: "none", tall: false, job: "none", on: true, shape: "candle", plural: "candles" },
  woodpile:  { hazard: "none", handy: "none", tall: false, job: "store", shape: "woodpile", outside: true },
  counter:   { hazard: "none", handy: "none", tall: false, job: "work", use: "front", clear: 1, shape: "counter",  surface: true },
  stool:     { hazard: "none", handy: "none", tall: false, job: "rest", shape: "stool",    round: true },
  sack:      { hazard: "none", handy: "none", tall: false, job: "store", shape: "sack",     plural: "sacks" },
  wheel:     { hazard: "none", handy: "none", tall: false, job: "store", shape: "stump",    round: true, plural: "wheels" },
  desk:      { hazard: "none", handy: "none", tall: false, job: "work", use: "front", clear: 1, shape: "table", surface: true },
  /* 0.4.0, floors: a flight of stairs on the floor it leaves (its face: the foot, kept clear), and its open stairwell with a railing on the floor
     above (its face: the head, where you step off, kept clear). `walk`: a token may stand on it, so it takes nothing from a room's fighting floor */
  stairs:    { hazard: "none", handy: "none", tall: false, job: "none", use: "front", clear: 1, shape: "stairs", walk: true, plural: "flights of stairs" },
  stairwell: { hazard: "none", handy: "none", tall: false, job: "none", use: "front", clear: 1, shape: "stairwell", walk: true },
  roof:      { hazard: "none", handy: "none", tall: false, job: "none", shape: "roof", flat: true },   /* drawn only: the roof of a room below no upper floor covers (render.mjs) */
  casks:     { hazard: "none", handy: "none", tall: false, job: "store", use: "front", clear: 1, shape: "casks", plural: "cask racks" },
  /* 0.5.1, the yard (yard.mjs): outside pieces (their part in a fight: fight.mjs, 0.6.0) */
  seat:      { hazard: "none", handy: "none", tall: false, job: "rest", shape: "seat",     outside: true, plural: "benches" },
  lanternpost:{ hazard: "none", handy: "none", tall: false, job: "none", shape: "lanternpost", round: true, outside: true, plural: "lantern posts" },
  garden:    { hazard: "none", handy: "none", tall: false, job: "none", shape: "garden",   flat: true, outside: true },
  flowers:   { hazard: "none", handy: "none", tall: false, job: "none", shape: "flowers",  flat: true, outside: true, plural: "flower beds" },
  shrub:     { hazard: "none", handy: "none", tall: false, job: "none", shape: "shrub",    round: true, outside: true, plural: "shrubs" },
  fence:     { hazard: "none", handy: "none", tall: false, job: "none", shape: "fence",    outside: true },
  /* 0.5.2: a tree of the land round the spot (yard.mjs, from Survey Sheet's read); since 0.6.0 its `trunk` (radius in feet) is a ring of walls (fight.mjs) */
  tree:      { hazard: "none", handy: "none", tall: false, job: "none", shape: "tree",     round: true, outside: true, plural: "trees" },
  /* 0.7.0, ruins (ruin.mjs): a heap of fallen stone and timber, difficult terrain with lesser cover (fight.mjs) */
  rubble:    { hazard: "none", handy: "none", tall: false, job: "none", shape: "rubble",   plural: "heaps of rubble" },
  /* 0.7.0, crypts (crypt.mjs): the dead's furniture. A sarcophagus is used from its long sides (lid, carvings), niches are cut into a wall */
  sarcophagus:{ hazard: "none", handy: "none", tall: false, job: "store", use: "long", clear: 1, shape: "sarcophagus", plural: "sarcophagi" },
  niches:    { hazard: "none", handy: "none", tall: false, job: "none", hung: true, shape: "niches" },
  altar:     { hazard: "none", handy: "none", tall: false, job: "work", use: "front", clear: 1, shape: "altar", surface: true },
  statue:    { hazard: "none", handy: "none", tall: true, job: "none",  shape: "statue",   plural: "statues" },
  pillar:    { hazard: "none", handy: "none", tall: true, job: "none",  shape: "pillar",   round: true, plural: "pillars" },
  urn:       { hazard: "none", handy: "none", tall: false, job: "store", shape: "urn",      round: true, plural: "urns" },
  bones:     { hazard: "none", handy: "none", tall: false, job: "store", flat: true, shape: "bones" },
  brazier:   { hazard: "fire", handy: "none", tall: false, job: "work", shape: "brazier",  round: true, plural: "braziers" },
  pew:       { hazard: "none", handy: "none", tall: false, job: "rest", use: "front", clear: 1, shape: "pew", plural: "pews" },
  ossuary:   { hazard: "none", handy: "none", tall: true, job: "store",  use: "front", clear: 1, shape: "ossuary", surface: true },
  circle:    { hazard: "none", handy: "none", tall: false, job: "work", flat: true, shape: "circle" },
  /* 0.8.0, a farm (site.mjs, furnish.mjs): a stall's low plank sides and manger; hay piled high (blocks) and sheaves (low); the yard's well,
     cart, haystack and muck heap */
  stall:     { hazard: "none", handy: "none", tall: false, job: "work", use: "front", clear: 1, shape: "stall",    plural: "stalls" },
  hay:       { hazard: "none", handy: "none", tall: true, job: "store", hay: true,  shape: "hay",      plural: "stacks of hay" },
  bales:     { hazard: "none", handy: "none", tall: false, job: "store", hay: true, shape: "bales",    plural: "rows of hay sheaves" },
  plough:    { hazard: "none", handy: "none", tall: false, job: "work", shape: "plough",   plural: "ploughs" },
  barrow:    { hazard: "none", handy: "none", tall: false, job: "work", shape: "barrow",   plural: "wheelbarrows" },
  bin:       { hazard: "none", handy: "none", tall: false, job: "store", use: "front", clear: 1, shape: "bin", plural: "grain bins" },
  well:      { hazard: "fall", handy: "none", tall: false, job: "work", shape: "well",     round: true, outside: true, plural: "wells" },
  cart:      { hazard: "none", handy: "none", tall: false, job: "store", shape: "cart",     outside: true, plural: "carts" },
  haystack:  { hazard: "none", handy: "none", tall: true, job: "store", hay: true,  shape: "haystack", round: true, outside: true, plural: "haystacks" },
  /* 0.21.0, a farm's own floors and yard (farm.mjs): the threshing boards between a barn's cart doors and the drain behind a cow house's stalls (flat, walked over),
     the steps up to a granary on its stones, and the cattle's open-fronted shelter */
  boards:    { hazard: "none", handy: "none", tall: false, job: "work", flat: true, walk: true, shape: "boards", plural: "threshing floors" },
  drain:     { hazard: "none", handy: "none", tall: false, job: "none", flat: true, walk: true, shape: "drain", plural: "drains" },
  doorstep:  { hazard: "none", handy: "none", tall: false, job: "none", flat: true, walk: true, shape: "dais", outside: true, plural: "steps" },
  shelter:   { hazard: "none", handy: "none", tall: true, job: "rest",  shape: "privy",    outside: true, plural: "cattle shelters" },
  muck:      { hazard: "none", handy: "none", tall: false, job: "work", shape: "muck",     outside: true },
  /* 0.8.0, the inn, manor, temple, guard tower and mill (brief.mjs, furnish.mjs): new kinds drawn with the shapes above */
  bar:       { hazard: "none", handy: "none", tall: false, job: "work", use: "front", clear: 1, shape: "counter", surface: true, plural: "bars" },
  bunk:      { hazard: "none", handy: "none", tall: false, job: "rest", use: "long", clear: 1, shape: "bed", plural: "bunks" },
  millstones:{ hazard: "none", handy: "none", tall: false, job: "work", use: "all", clear: 1, shape: "grindstone", plural: "pairs of millstones" },
  gear:      { hazard: "none", handy: "none", tall: true, job: "work",  shape: "stump", round: true, plural: "great gears" },
  hopper:    { hazard: "none", handy: "none", tall: false, job: "work", use: "front", clear: 1, shape: "bin", plural: "hoppers" },
  waterwheel:{ hazard: "none", handy: "none", tall: true, job: "work",  shape: "waterwheel", outside: true, plural: "water wheels" },
  race:      { hazard: "current", handy: "none", tall: false, job: "work", flat: true, shape: "trough", outside: true },
  lectern:   { hazard: "none", handy: "none", tall: false, job: "work", use: "front", clear: 1, shape: "nightstand", surface: true, plural: "lecterns" },
  font:      { hazard: "none", handy: "none", tall: false, job: "work", shape: "urn", round: true, plural: "fonts" },
  yardwall:  { hazard: "none", handy: "none", tall: true, job: "none", shape: "yardwall", outside: true, plural: "lengths of garden wall" },   /* 0.21.0: round a rich house alone in the wilds */
  gatepost:  { hazard: "none", handy: "none", tall: true, job: "none", shape: "yardwall", outside: true, plural: "stone gateposts" },
  rail:      { hazard: "none", handy: "none", tall: false, job: "none", shape: "fence", outside: true, plural: "hitching rails" },
  carriage:  { hazard: "none", handy: "none", tall: false, job: "store", shape: "cart", plural: "carts" },
  /* 0.8.0 (Fable review 1): a mill's upright shaft and its sack traps */
  shaft:     { hazard: "none", handy: "none", tall: true, job: "work",  shape: "pillar", round: true, plural: "shafts" },
  trapdoor:  { hazard: "fall", handy: "none", tall: false, job: "none", flat: true, walk: true, shape: "rug", plural: "trapdoors" },
  /* 0.11.0: a ladder let down through a hatch (its foot is climbed onto, never bumped into) */
  ladder:    { hazard: "none", handy: "to pull up or throw down", tall: false, job: "none", flat: true, walk: true, shape: "ladder", plural: "ladders" },
  axle:      { hazard: "none", handy: "none", tall: false, job: "work", shape: "barstock", plural: "axles" },
  privy:     { hazard: "none", handy: "none", tall: true, job: "rest",  shape: "privy",    outside: true, plural: "privies" },
  /* Fable review 2: a farm's beasts beyond the barn: hens in a coop, pigs in a sty */
  /* Fable review 3: a windmill's sails, high overhead (seen edge-on from above) */
  sails:     { hazard: "none", handy: "none", tall: false, job: "work", shape: "sails",    outside: true, flat: true, plural: "sails" },
  coop:      { hazard: "none", handy: "none", tall: false, job: "rest", shape: "privy",    outside: true, plural: "hen coops" },
  sty:       { hazard: "none", handy: "none", tall: false, job: "rest", shape: "pen",      outside: true, plural: "pigsties" },
  grave:     { hazard: "none", handy: "none", tall: false, job: "store", shape: "grave",    outside: true, plural: "graves" },
  /* 0.22.0, holy ground (holy.mjs): what marks a plot off, a hole dug for the next and its spoil, a grave whose marker is gone, the earth out of a burst one, a bier,
     an old mound of the dead (an open grave is five feet deep: too shallow a fall to hurt); a shrine's standing stone, plinth, figure and offerings, its pool and the stream from it */
  hedge:     { hazard: "none", handy: "none", tall: false, job: "none", shape: "hedge", outside: true, plural: "lengths of hedge" },
  lowwall:   { hazard: "none", handy: "none", tall: false, job: "none", shape: "yardwall", outside: true, plural: "lengths of low wall" },
  opengrave: { hazard: "none", handy: "none", tall: false, job: "store", shape: "pit", outside: true, plural: "empty graves" },
  graveheap: { hazard: "none", handy: "none", tall: false, job: "store", shape: "spoil", outside: true, plural: "heaps of dug earth" },
  oldgrave:  { hazard: "none", handy: "none", tall: false, job: "store", flat: true, walk: true, shape: "oldgrave", outside: true, plural: "sunken old graves" },
  thrown:    { hazard: "none", handy: "none", tall: false, job: "none", flat: true, walk: true, shape: "thrown", outside: true, plural: "spreads of thrown earth" },
  bier:      { hazard: "none", handy: "none", tall: false, job: "work", shape: "bier", outside: true, plural: "biers" },
  tumulus:   { hazard: "none", handy: "none", tall: true, job: "store", shape: "tumulus", round: true, outside: true, plural: "old burial mounds" },
  marker:    { hazard: "none", handy: "none", tall: true, job: "none", shape: "marker", outside: true, plural: "standing stones" },
  plinth:    { hazard: "none", handy: "none", tall: true, job: "none", shape: "marker", plural: "plinths" },
  token:     { hazard: "none", handy: "none", tall: false, job: "none", on: true, shape: "token", plural: "small figures" },
  offerings: { hazard: "none", handy: "none", tall: false, job: "none", flat: true, walk: true, shape: "offerings", plural: "offerings" },
  spring:    { hazard: "none", handy: "none", tall: false, job: "none", shape: "pool", outside: true, plural: "pools" },
  rill:      { hazard: "none", handy: "none", tall: false, job: "none", flat: true, walk: true, shape: "rill", outside: true, plural: "thin streams" },
  bellpost:  { hazard: "none", handy: "to ring for an alarm", tall: true, job: "work",  shape: "pillar",   round: true, outside: true, plural: "bell posts" },
  alarmbell: { hazard: "none", handy: "to ring for an alarm", tall: true, job: "work",  shape: "pillar",   round: true, plural: "alarm bells" },
  spillway:  { hazard: "current", handy: "none", tall: false, job: "work", flat: true, shape: "channel", outside: true, plural: "spillways" },   /* 0.15.0: a mill's side channel */
  sluice:    { hazard: "none", handy: "none", tall: false, job: "work", shape: "fence",    outside: true, plural: "sluice gates" },
  footbridge:{ hazard: "none", handy: "none", tall: false, job: "none", flat: true, walk: true, shape: "bridge", outside: true, plural: "footbridges" },
  /* castles part 2 (slice A): a spiral stair in a tower's or keep's corner (its face: the open side, kept clear; a token stands on it to
     change level); a cell's straw pallet and the iron ring in its wall */
  spiral:    { hazard: "none", handy: "none", tall: false, job: "none", use: "front", clear: 1, shape: "spiral", walk: true, plural: "spiral stairs" },
  straw:     { hazard: "none", handy: "none", tall: false, job: "rest", hay: true, flat: true, shape: "straw", plural: "straw pallets" },
  ring:      { hazard: "none", handy: "none", tall: false, job: "none", hung: true, shape: "ring", plural: "wall rings" },
  /* Fable review 24 (A1-5): a lantern hung on an iron bracket on the wall (the guard's in the cells), drawn as one, not as clothes pegs */
  lantern:   { hazard: "none", handy: "none", tall: false, job: "none", hung: true, shape: "lantern", plural: "hanging lanterns" },
  /* castles part 2 (slice B): a hall's dais (a step up a token stands on), the keep's well and garderobes, a bakehouse's ovens, the kennels'
     pens, and the great castle's drill yard: pells and archery butts */
  tablebench:{ hazard: "none", handy: "none", tall: false, job: "rest", shape: "bench", plural: "benches" },   /* a long bench at a hall's table: sat on from its ends and its outer side, no floor of its own kept */
  dais:      { hazard: "none", handy: "none", tall: false, job: "rest", flat: true, walk: true, shape: "dais", plural: "daises" },
  wellhead:  { hazard: "fall", handy: "none", tall: false, job: "work", shape: "well", round: true, plural: "wells" },
  garderobe: { hazard: "none", handy: "none", tall: true, job: "rest",  use: "front", clear: 1, shape: "privy", plural: "garderobes" },
  oven:      { hazard: "fire", handy: "none", tall: true, job: "work",  use: "front", clear: 1, shape: "hearth", plural: "ovens" },
  kennel:    { hazard: "none", handy: "none", tall: false, job: "rest", use: "front", clear: 1, shape: "pen", plural: "dog pens" },
  pell:      { hazard: "none", handy: "none", tall: true, job: "work",  shape: "pillar", round: true, outside: true, plural: "pells" },
  butt:      { hazard: "none", handy: "none", tall: true, job: "work",  use: "front", clear: 1, shape: "hay", outside: true, plural: "archery butts" },
  /* castles part 3, run 5 (the lived-in ward): a great castle's round stone dovecote under its conical roof */
  dovecote:  { hazard: "none", handy: "none", tall: true, job: "store",  shape: "pillar", round: true, outside: true, plural: "dovecotes" },
  /* castles part 2 (slice C): the gatehouse's winch room: a murder hole's iron grate in the floor (walked over), the portcullis winch and the
     cauldron by the murder holes */
  grate:     { hazard: "none", handy: "none", tall: false, job: "none", flat: true, walk: true, shape: "grate", plural: "murder-hole grates" },
  /* keeps: a stone seat along the side of a window's recess in a tower's thick wall (flat and walked over: the recess is the way to the window) */
  windowseat:{ hazard: "none", handy: "none", tall: false, job: "rest", flat: true, walk: true, shape: "bench", plural: "window seats" },
  /* keeps: a household's straw pallet on the floor; what the years leave in the yard: rank weeds, the gate's fallen leaves, scree fanned from a
     fallen wall (flat, walked over) */
  pallet:    { hazard: "none", handy: "none", tall: false, job: "rest", shape: "straw", plural: "straw pallets" },
  weeds:     { hazard: "none", handy: "none", tall: false, job: "none", flat: true, walk: true, shape: "weeds", outside: true, plural: "patches of weeds" },
  gateleaf:  { hazard: "none", handy: "none", tall: false, job: "none", flat: true, walk: true, shape: "gateleaf", outside: true, plural: "fallen gate leaves" },
  stepstump: { hazard: "none", handy: "none", tall: false, job: "none", shape: "stepstump", outside: true, plural: "stumps of stone steps" },
  scree:     { hazard: "none", handy: "none", tall: false, job: "none", flat: true, walk: true, shape: "rubble", plural: "spreads of fallen stone" },
  winch:     { hazard: "none", handy: "to drop the portcullis, or wind it up", tall: false, job: "work", shape: "winch", plural: "winches" },
  cauldron:  { hazard: "fire", handy: "to tip through the murder holes", tall: false, job: "work", shape: "cauldron", round: true, plural: "cauldrons" },
  /* 0.21.1, a camp in the open (camp.mjs; drawn by campdraw.mjs, whatever the shape here says) */
  campfire:  { hazard: "fire", handy: "none", tall: false, job: "work", shape: "brazier", round: true, outside: true, plural: "campfires" },
  cookpot:   { hazard: "none", handy: "none", tall: false, job: "work", on: true, shape: "bucket", round: true, outside: true, plural: "cooking pots" },
  leanto:    { hazard: "none", handy: "none", tall: false, job: "rest", shape: "box", outside: true, plural: "lean-tos" },
  tent:      { hazard: "none", handy: "to bring down on whoever is in it", tall: true, job: "rest", shape: "box", outside: true, plural: "tents" },
  lootheap:  { hazard: "none", handy: "none", tall: false, job: "store", shape: "box", outside: true, plural: "heaps of goods" },
  packs:     { hazard: "none", handy: "none", tall: false, job: "store", shape: "box", outside: true, plural: "packs" },
  thornline: { hazard: "none", handy: "none", tall: false, job: "none", shape: "fence", outside: true, plural: "thorn barriers" },
  thicket:   { hazard: "none", handy: "none", tall: false, job: "none", shape: "shrub", round: true, outside: true, plural: "thickets" },
  log:       { hazard: "none", handy: "none", tall: false, job: "none", shape: "box", outside: true, plural: "fallen trunks" },
  boulder:   { hazard: "none", handy: "none", tall: false, job: "none", shape: "box", round: true, outside: true, plural: "boulders" },
  brushpile: { hazard: "none", handy: "none", tall: false, job: "store", shape: "box", outside: true, plural: "piles of branches" },
  skins:     { hazard: "none", handy: "none", tall: false, job: "store", shape: "box", outside: true, plural: "water skins" },
  stakes:    { hazard: "none", handy: "none", tall: false, job: "store", flat: true, walk: true, shape: "box", outside: true, plural: "bundles of cut poles" },
  torches:   { hazard: "none", handy: "none", tall: false, job: "store", flat: true, walk: true, shape: "box", outside: true, plural: "torches" },
  barkslab:  { hazard: "none", handy: "none", tall: false, job: "none", flat: true, walk: true, shape: "box", outside: true, plural: "slabs of bark" },
  /* 0.21.2, an old road post and its ruin (roadpost.mjs; the ruin's are drawn by campdraw.mjs) */
  roadlist:  { hazard: "none", handy: "none", tall: false, job: "none", hung: true, shape: "box", plural: "carved stone slabs" },
  gamestone: { hazard: "none", handy: "none", tall: false, job: "none", flat: true, walk: true, shape: "box", plural: "carved flagstones" },
  cavein:    { hazard: "fall", handy: "none", tall: false, job: "none", use: "front", clear: 1, flat: true, walk: true, shape: "box", plural: "holes in the floor" },
  screeslope:{ hazard: "none", handy: "none", tall: false, job: "none", use: "front", clear: 1, walk: true, shape: "box", plural: "slopes of rubble" },
  digpit:    { hazard: "fall", handy: "none", tall: false, job: "none", flat: true, walk: true, shape: "box", outside: true, plural: "old dug pits" },
  spoil:     { hazard: "none", handy: "none", tall: false, job: "none", shape: "box", outside: true, plural: "heaps of dug earth" },
  hollow:    { hazard: "none", handy: "none", tall: false, job: "none", flat: true, walk: true, shape: "box", outside: true, plural: "boggy hollows" },
  rootplate: { hazard: "none", handy: "none", tall: true, job: "none", shape: "box", outside: true, plural: "torn-up root plates" }
};

/** Whether a piece that can hold a fire is drawn burning: never in a place left empty (`dark`), nor one put out (`lit` false) or only laid ready.
    (0.17.0: here from render.mjs, so the fight read asks the same one.) */
export function burns(p, dark = false) { return !dark && p.lit !== false && !/\bcold\b(?! green)|stacked with wood/.test(p.label ?? ""); }
/** Whether a well or a trapdoor is a hole somebody could go down: a hand pump's head is closed over its shaft, a hatch may be shut, and one marked
    `entry` is the hole in the ceiling, seen from below. */
export const opensDown = p => !p.entry && (p.kind === "trapdoor" ? /\bopen\b/.test(p.label ?? "") : !/\bpump\b/.test(p.label ?? ""));

/** The catalogue entry of a piece (an unknown kind is a plain low box). */
export const kindOf = p => KINDS[p.kind] ?? { tall: (p.z ?? 0) > 3, shape: "box" };

/** The share of a room's squares kept fully clear for a fight: two fifths (Rhea, 2026-12-06, 4:19 PM, card "Two-fifths clear"), a third in store rooms. */
export const clearShare = r => r.purpose === "cartshed" ? 1 / 4 /* (0.21.0: open down one side, and what it is for is carts) */ : /store|pantry|cellar|shed|granary|stable|byre|cowhouse|haybarn|vestry|sidechapel/.test(r.purpose) || r.purpose === "tomb" ? 1 / 3 : 2 / 5;   /* a cellar is a store (0.4.0); 0.8.0: a shed and a granary are too; a keep's byre a stable */
