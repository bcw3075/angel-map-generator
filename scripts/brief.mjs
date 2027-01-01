/* The shell from a brief (0.3.0; design doc, "The shell from a brief"): a GM's brief (what kind of building, how big, the owner's means,
   its condition, a layout number) becomes a whole place: the footprint, rooms by purpose in strips (public at the front, service and
   private behind, a hallway when there are more than three private rooms), doors by privacy so every room is reached and nobody walks
   through a bedroom, a back door for a building of three rooms or more, the hearth's or forge's wall kept free of windows, then windows by
   the room's class. The furnishing engine (furnish.mjs) then fills the rooms. Pure logic, no Foundry globals: the unit tests run it in plain
   Node over hundreds of layout numbers. The same brief always gives the same place; the layout number only breaks near-ties.
   Rhea's rule above all (2026-12-06, 11:43 AM): realism. A room is there because that kind of building, for those people, has it. */
import { furnish } from "./furnish.mjs";
import { addFloors, openFloors, carryChimneys, boxOf, flight, FLOOR_NAMES } from "./floors.mjs";
import { dressYard, holyHouse } from "./yard.mjs";
import { wearSpurs } from "./paths.mjs";
import { ruinPlace, RUIN } from "./ruin.mjs";
import { cryptFromBrief, cryptShell, dress, flankAltar, templeCrypt } from "./crypt.mjs";
import { siteShell, dressSite, sitePartsOf, OUTBUILDINGS, partName } from "./site.mjs";
import { castleShell, dressCastle, CASTLES, castlePartName, castleFamily, FAMILY_WORDS, LOCKUP, LOCKUP_DOOR } from "./castle.mjs";
import { keepShell, dressKeep, ruinKeep } from "./keep.mjs";
import { GREAT_WORDS } from "./greattower.mjs";
import { addPosts, bayLength, pillarSquares } from "./posts.mjs";
import { WALLS, ringTower, ruinRing, setPosts } from "./strong.mjs";
import { surroundingsOf, entryFacts, stampFacts } from "./surroundings.mjs";
import { homePlan, homeFloors, turnHome, homePaths, stackPieces, floorsFor, deepenYard } from "./ranges.mjs";
import { tradePlan, millLayout } from "./trades.mjs";
import { greatPlan, greatFloors, walkPosts } from "./greathouses.mjs";
import { messUp } from "./mess.mjs";
import { groundFromBrief, groundKind, shrineForm, boundOf, boundPieces, gravePlots, graveIn, gatepost, GRAVE, BURIAL_STATES } from "./holy.mjs";
import { formOf, burialOf, BESIDES } from "./faiths.mjs";
import { OPEN, campBrief, campPlace, campProblems } from "./camp.mjs";
import { POSTS, postBrief, postPlace, historyProblems } from "./roadpost.mjs";
/* a crypt's words by means, and its ways in (0.7.0; crypt.mjs re-exports them) */
export const CRYPT_WORDS = { humble: "family tomb", comfortable: "burial vault", grand: "noble family's crypt" };
export const ENTRANCES = { house: "A tomb house above it (a chapel when grand)", none: "Just the crypt: steps up to the surface" };


/* ---------- the room purposes a shell knows, as data ----------
   zone: who uses it (public: the way in; service: work and stores; private: sleeping; corridor: walking only).
   area: squares, the low and high end of the range. Larger than the community maps' measured rooms (bedroom 3x3 to 4x4, kitchen about 5x5,
   shop floor about 8x6), because a battle map keeps two fifths of each room clear for a fight and the furnishing still needs its pieces'
   clear floor (0.2.0's three fixed buildings, which Rhea judged, have bedrooms of 30 squares and main rooms of 60 to 90).
   min: the narrowest side. windows: per 100 squares (0 none). hearth: the width of the fire's wall kept free of windows and doors. fire: the same for a room whose fireplace may be left out (it doesn't move the room).
   long: the most a room may be longer than wide (2 when not given; a shop floor runs along the street, as 0.2.0's 16 x 6 shop does).
   dead: a dead end (one inside door only; a store may also have the back door).
   0.12.0 (surroundings.mjs): cover: roofed, vaulted, open or solid; span: the widest clear strip it may have, in squares; hotWork: a fire that
   works all day (a forge, an oven, a copper); cooks: a kitchen's fire; quiet: a room a kitchen never opens onto (a parlour, a chamber). */
export const ROOMS = {
  living:   { zone: "public",   area: [40, 64], min: 5, floor: "planks", windows: 6, hearth: 2, label: "the main room (kitchen and hearth)", cover: "roofed", span: 6 },
  parlour:  { zone: "public",   area: [36, 56], min: 5, floor: "planks", windows: 6, hearth: 2, label: "the parlour", cover: "roofed", span: 6, quiet: true },
  shop:     { zone: "public",   area: [54, 100], min: 6, long: 2.7, floor: "planks", windows: 4, label: "the shop floor", cover: "roofed", span: 6 },
  smithy:   { zone: "public",   area: [48, 96], min: 6, long: 2.7, floor: "earth",  windows: 4, hearth: 3, label: "the smithy (workshop)", cover: "roofed", span: 6, hotWork: true },
  kitchen:  { zone: "service",  area: [25, 40], min: 5, floor: "stone",  windows: 3, hearth: 2.2, label: "the kitchen", cover: "roofed", span: 6, cooks: true },
  /* 0.18.0 (homes as ranges, ranges.mjs): a dairy or scullery is walked through to the chamber beyond it; `chamber`: an upstairs bedroom the next one
     opens off (never the best bed's); the stair's furnished room where two flights meet; the loft under the roof */
  dairy:    { zone: "service",  area: [20, 30], min: 4, floor: "stone", windows: 3, label: "the dairy", cover: "roofed", span: 6 },
  chamber:  { zone: "private",  area: [25, 36], min: 4, floor: "planks", windows: 3, label: "the middle chamber", cover: "roofed", span: 6, quiet: true },
  stairroom:{ zone: "private",  area: [25, 30], min: 5, floor: "planks", windows: 3, label: "the stair chamber", cover: "roofed", span: 6 },
  sleeploft:{ zone: "private",  area: [25, 36], min: 5, floor: "planks", windows: 3, label: "the sleeping loft", cover: "roofed", span: 6 },
  store:    { zone: "service",  area: [16, 30], min: 4, floor: "stone",  windows: 0, dead: true, label: "the storeroom", cover: "roofed", span: 6 },
  bedroom:  { zone: "private",  area: [25, 36], min: 5, floor: "planks", windows: 3, dead: true, label: "the bedroom", cover: "roofed", span: 6, quiet: true },
  corridor: { zone: "corridor", floor: "planks", windows: 1, label: "the hallway", cover: "roofed", span: 6 },   /* Fable review 4: a long hallway has a window at its end where it reaches an outside wall */
  /* 0.4.0: under the building (floors.mjs); no windows, earth beyond its walls */
  cellar:   { zone: "service",  area: [16, 260], min: 3, floor: "stone", windows: 0, label: "the cellar", cover: "vaulted", span: 6 },
  /* 0.7.0: a crypt's rooms (crypt.mjs lays them out itself; these give the brief's checks their shapes) */
  passage:  { zone: "corridor", floor: "stone", windows: 0, long: 99, label: "the burial passage", cover: "vaulted", span: 6 },
  stairway: { zone: "corridor", floor: "stone", windows: 0, long: 99, label: "the stairway", cover: "vaulted", span: 6 },   /* 0.7.1: the steps down and their landing */
  tomb:     { zone: "private",  floor: "stone", windows: 0, long: 2.5, label: "a burial chamber", cover: "vaulted", span: 6 },
  crypthall:{ zone: "public",   floor: "stone", windows: 0, long: 3, label: "the hall of the dead", cover: "vaulted", span: 6 },
  tombhouse:{ zone: "public",   floor: "stone", windows: 0, label: "the tomb house", cover: "roofed", span: 6 },
  shrine:   { zone: "public",   floor: "stone", windows: 2, label: "the shrine", cover: "roofed", span: 6 },   /* 0.22.0: a shelter's floor or a one-room shrine's (holy.mjs lays it out) */
  chapel:   { zone: "public",   floor: "stone", windows: 4, label: "the chapel", cover: "roofed", span: 6 },
  /* 0.9.0: a castle's wall (castle.mjs lays it out; these give the brief's checks their shapes): the curtain's solid stone, the gate
     passage, the stair's landing and the wall walk */
  curtain:  { zone: "wall", floor: "walltop", windows: 0, label: "the curtain wall", cover: "solid", span: 6 },
  gate:     { zone: "public", floor: "stone", windows: 0, long: 99, small: true, label: "the gate passage", cover: "vaulted", span: 6 },   /* (castles part 2, slice C: two squares wide through a gatehouse) */
  landing:  { zone: "wall", floor: "stone", windows: 0, long: 99, label: "the stair's landing", cover: "open", span: 6 },
  walk:     { zone: "wall", floor: "stone", windows: 0, long: 99, label: "the wall walk", cover: "open", span: 6 },
  /* castles part 2 (slice C): a wall tower's fighting room on the walk (a way through, so its bench and rack stand off the line between its
     doors), the gatehouse's porter's lodge and winch room, and its open fighting platform over the gate (two squares wide between a great
     castle's gate towers: `small`) */
  towerwalk:    { zone: "wall", floor: "stone", windows: 0, long: 99, label: "the tower's fighting room", cover: "roofed", span: 6 },
  lodge:        { zone: "public", floor: "stone", windows: 0, long: 2, label: "the porter's lodge", cover: "roofed", span: 6 },
  /* castles part 4, slice H: the great castle's inner gate tower: its guard room two or three squares wide beside the passage, round its
     spiral, and the one-square solid flank on the passage's other side */
  gatenook:     { zone: "service", floor: "stone", windows: 0, long: 3, small: true, label: "the inner gate's guard room", cover: "roofed", span: 6 },
  wallstone:    { zone: "wall", floor: "walltop", windows: 0, long: 99, small: true, label: "solid stone", cover: "solid", span: 6 },
  winchroom:    { zone: "public", floor: "stone", windows: 0, long: 2.5, label: "the winch room", cover: "roofed", span: 6 },
  gateplatform: { zone: "wall", floor: "stone", windows: 0, long: 99, small: true, label: "the gatehouse's fighting platform", cover: "open", span: 6 },
  /* 0.8.0: a site's outbuildings (site.mjs lays them out itself; these give the brief's checks their shapes) */
  barn:     { zone: "public",   floor: "earth", windows: 0, label: "the barn", cover: "roofed", span: 6 },
  loft:     { zone: "private",  floor: "planks", windows: 0, long: 3, label: "the hayloft", cover: "roofed", span: 6 },
  shed:     { zone: "public",   floor: "earth", windows: 0, label: "the shed", cover: "roofed", span: 6 },
  granary:  { zone: "public",   floor: "planks", windows: 0, label: "the granary", cover: "roofed", span: 6 },
  stable:   { zone: "public",   floor: "earth", windows: 0, long: 3, label: "the stable", cover: "roofed", span: 6 },
  cowhouse: { zone: "public",   floor: "earth", windows: 0, long: 3, label: "the cow house", cover: "roofed", span: 6 },
  haybarn:  { zone: "public",   floor: "earth", windows: 0, label: "the hay barn", cover: "roofed", span: 6 },
  cartshed: { zone: "public",   floor: "earth", windows: 0, label: "the cart shed", cover: "roofed", span: 6 },
  /* 0.8.0, "More buildings": the inn, manor, temple, guard tower and mill (strips as a house's; the tower's and mill's upper floors are one
     open room each, floors.mjs `openFloors`) */
  taproom:    { zone: "public", area: [45, 72], min: 5, long: 2.7, floor: "planks", windows: 6, hearth: 2, label: "the taproom", cover: "roofed", span: 6 },   /* 0.19.0: a tavern's, for its own neighbours */
  commonroom: { zone: "public", area: [70, 120], min: 7, long: 2.6, floor: "planks", windows: 6, hearth: 2, label: "the common room", cover: "roofed", span: 6 },
  greathall:  { zone: "public", area: [70, 110], min: 7, long: 2, floor: "stone",  windows: 6, hearth: 2.5, label: "the great hall", cover: "roofed", span: 6 },
  dining:     { zone: "public", area: [36, 56],  min: 5, floor: "planks", windows: 5, fire: 1.6, label: "the dining room", cover: "roofed", span: 6 },
  study:      { zone: "private", area: [20, 30], min: 4, floor: "planks", windows: 4, fire: 1.6, dead: true, label: "the study", cover: "roofed", span: 6, quiet: true },
  nave:       { zone: "public", area: [60, 120], min: 6, long: 2.7, floor: "stone", windows: 6, label: "the nave", cover: "roofed", span: 6 },   /* Fable review 2: tall windows down both side walls */
  sanctuary:  { zone: "service", area: [20, 40], min: 4, long: 3, floor: "stone", windows: 3, label: "the sanctuary", cover: "roofed", span: 6 },   /* not a dead end: the vestry opens off it, as off a chancel */
  vestry:     { zone: "service", area: [12, 20], min: 3, floor: "stone", windows: 2, dead: true, label: "the vestry", cover: "roofed", span: 6 },
  sidechapel: { zone: "service", area: [20, 30], min: 4, floor: "stone", windows: 3, dead: true, label: "a side chapel", cover: "roofed", span: 6 },
  priestroom: { zone: "private", area: [20, 30], min: 4, floor: "planks", windows: 3, hearth: 1.6, dead: true, label: "the priest's room", cover: "roofed", span: 6, quiet: true },   /* a small fire of its own (Fable review 1) */
  guardroom:  { zone: "public", area: [30, 45], min: 5, long: 2.8, floor: "stone", windows: 2, hearth: 2, label: "the guardroom", cover: "roofed", span: 6 },
  bunkroom:   { zone: "private", floor: "planks", windows: 2, label: "the bunk room", cover: "roofed", span: 6 },
  rooftop:    { zone: "public", floor: "stone", windows: 0, label: "the open roof", cover: "open", span: 6 },
  /* castles part 2 (slice A): the keep's watch room at the wall walk's level, and a barred cell under it (two squares by two: `small`) */
  watchroom:  { zone: "public", floor: "planks", windows: 2, long: 2.5, label: "the watch room", cover: "roofed", span: 6 },
  cell:       { zone: "private", floor: "stone", windows: 0, small: true, dead: true, label: "a cell", cover: "vaulted", span: 6 },
  /* castles part 2 (slice B): a castle's bakehouse and kennels (site.mjs outbuildings) */
  bakehouse:  { zone: "public", floor: "stone", windows: 0, label: "the bakehouse", cover: "roofed", span: 6, hotWork: true },
  kennels:    { zone: "public", floor: "earth", windows: 0, label: "the kennels", cover: "roofed", span: 6 },
  millroom:   { zone: "public", area: [42, 64], min: 6, floor: "planks", windows: 3, minWindows: 3, label: "the meal floor", cover: "roofed", span: 6 },   /* Fable review 2: a mill works by daylight (no flame near flour dust): two or three windows a floor */
  stonefloor: { zone: "public", long: 2.8, floor: "planks", windows: 3, minWindows: 3, label: "the stone floor", cover: "roofed", span: 6 },
  binfloor:   { zone: "public", long: 2.8, floor: "planks", windows: 3, minWindows: 3, label: "the bin floor", cover: "roofed", span: 6 },
  /* 0.8.0 (Fable review 1): a manor's one way in, a hall in the middle of the front with the stairs in or beside it */
  /* 0.20.0 (greathouses.mjs): the walk under an inn's gallery, open to the yard, and the way in for carts under its gate chamber */
  undergallery: { zone: "corridor", floor: "stone", windows: 0, long: 99, small: true, label: "the covered walk", cover: "open", span: 6 },
  cartway:    { zone: "service", floor: "stone", windows: 0, long: 99, label: "the cart way", cover: "roofed", span: 6 },
  entrance:   { zone: "corridor", area: [15, 24], min: 3, long: 3, floor: "stone", windows: 0, label: "the entrance hall", cover: "roofed", span: 6 },
  /* keeps (keep.mjs lays them out itself; these give the brief's checks their shapes): the tower house's rooms in its thick wall (a window
     seat, the murder hole over the lobby, a passage into a wing, a garderobe, the lobby), its wing's and corner towers' closets, the pit
     prison, the wall walk and leads on top, the caphouse, the outside stair's landing; the yard's byre and brewhouse, the gate chamber */
  embrasure:  { zone: "wall", floor: "stone", windows: 0, long: 99, small: true, label: "a window seat", cover: "roofed", span: 6 },
  murderhole: { zone: "wall", floor: "stone", windows: 0, long: 99, small: true, label: "the murder hole", cover: "roofed", span: 6 },
  wallpass:   { zone: "corridor", floor: "stone", windows: 0, long: 99, small: true, label: "a passage through the wall", cover: "roofed", span: 6 },
  garderobe:  { zone: "private", floor: "stone", windows: 0, long: 99, small: true, dead: true, label: "the garderobe", cover: "roofed", span: 6 },
  lobby:      { zone: "public", floor: "stone", windows: 0, long: 99, small: true, label: "the entrance lobby", cover: "roofed", span: 6 },
  closet:     { zone: "private", floor: "planks", windows: 1, long: 99, small: true, label: "a closet", cover: "roofed", span: 6 },
  pit:        { zone: "private", floor: "earth", windows: 0, long: 99, small: true, dead: true, label: "the pit prison", cover: "vaulted", span: 6 },
  thwalk:     { zone: "wall", floor: "stone", windows: 0, long: 99, small: true, label: "the tower's wall walk", cover: "open", span: 6 },
  caphouse:   { zone: "wall", floor: "stone", windows: 0, long: 99, small: true, label: "the caphouse", cover: "roofed", span: 6 },
  stairhead:  { zone: "wall", floor: "planks", windows: 0, long: 99, small: true, label: "the stair's landing", cover: "open", span: 6 },
  byre:       { zone: "public", floor: "earth", windows: 0, label: "the byre", cover: "roofed", span: 6 },
  brewhouse:  { zone: "public", floor: "stone", windows: 0, long: 99, label: "the brewhouse", cover: "roofed", span: 6, hotWork: true },
  gatechamber:{ zone: "public", floor: "planks", windows: 0, long: 99, label: "the gate chamber", cover: "roofed", span: 6 }
};

/* ---------- the kinds of building, as data ----------
   Each size lists the front strip (along the approach, the front wall) and the back strip, left to right before any mirroring.
   An entry is a purpose, or { purpose, zone, label } where the room differs from its purpose's default (the smith's home has its own door).
   hall: a hallway between the strips even with three private rooms or fewer (a large shop's back rooms open off it, not off the shop).
   double: the front door is a pair of one-square leaves (a shop or a smithy). */
export const BUILDINGS = {
  house: {
    label: "House", cls: "dwelling", layout: "ranges", entry: "living", words: { humble: "humble village house", comfortable: "comfortable village house", grand: "grand town house" },
    sizes: {
      small: { front: ["living"], back: ["bedroom", "store"] },
      medium: { front: ["living"], back: ["bedroom", "store", "bedroom"] },
      large: { front: ["store", "kitchen", "parlour"], back: ["bedroom", "bedroom", "bedroom", "bedroom"] }
    }
  },
  /* 0.19.0: a smithy, a shop and a tavern are ranges one room deep, as a home is (trades.mjs `tradePlan`); `rooms` says what each size holds */
  smithy: {
    label: "Smithy with the smith's home", cls: "trade", layout: "ranges", words: { humble: "village smithy with the smith's home", comfortable: "busy village smithy with the smith's home", grand: "prosperous town smithy with the smith's home" },
    double: ["smithy"],
    rooms: { small: "a workshop with a forge and its own wide door, the smith's main room and a bedroom", medium: "a workshop with a forge and its own wide door, a fuel and iron store, the smith's kitchen, main room and parlour bedroom", large: "a long workshop with a forge and its own wide door, a fuel and iron store, the smith's kitchen, main room and parlour bedroom, chambers for the family and the apprentices upstairs" }
  },
  shop: {
    label: "Shop with the shopkeeper's home", cls: "trade", layout: "ranges", words: { humble: "village general goods shop with the shopkeeper's home", comfortable: "well-kept village general goods shop with the shopkeeper's home", grand: "prosperous town general goods shop with the shopkeeper's home" },
    double: ["shop"],
    rooms: { small: "a walk-in shop, the shopkeeper's main room and a bedroom", medium: "a walk-in shop, a stockroom, the shopkeeper's kitchen, main room and parlour bedroom", large: "a long walk-in shop, a stockroom, the shopkeeper's kitchen, main room and parlour bedroom, chambers for the family and the apprentices upstairs" }
  },
  tavern: {
    label: "Tavern (taproom, kitchen, the keeper's home; no guest rooms)", cls: "dwelling", layout: "ranges", entry: "taproom", serve: "taproom", words: { humble: "humble village tavern", comfortable: "cosy village tavern", grand: "fine town tavern" },
    rooms: { small: "a taproom with a bar and a few tables, a kitchen and the keeper's room", medium: "a taproom with a bar, a kitchen, an ale store and the keeper's room", large: "a long taproom with a bar, a kitchen, an ale store, the keeper's room and the family's chambers upstairs" }
  },
  /* 0.8.0, "More buildings". `upper`: [fewest, most] upper floors (an inn's guest rooms are upstairs; a guard tower always stands three
     storeys, its top an open roof behind a parapet); `cellar`: false where none is built; `open`: the purposes of the upper and top floors
     when each is one open room (floors.mjs `openFloors`) and the ground rooms its stairs may leave from; `upWord`: what an upper floor's
     bedrooms are called; `faith`: the dialog's Faith list dresses it (Rhea, 2026-12-15, 9:48 AM: from her faiths' own pages, never typed
     into this repo) */
  inn: {
    label: "Inn (common room, guest rooms, stable)", cls: "great", layout: "ranges", site: true, upper: [1, 2], upWord: "guest room", upKit: "guestroom",
    /* Fable review 1: one front door, into the common room; the kitchen opens straight into it by the bar; the stairs go up from the common
       room or the hallway, never from a kitchen or a store */
    entry: "commonroom", serve: "commonroom", upFrom: ["corridor", "commonroom"],
    words: { humble: "roadside inn", comfortable: "busy coaching inn", grand: "grand town inn" },
    rooms: { small: "a small inn in one long range (common room, kitchen, ale store, the keeper's room, guest rooms off a hallway upstairs) and a stable", medium: "an inn in two ranges round a yard: a great common room, a private dining room, a kitchen and a covered walk under the guest rooms' hallway, often a cart gate, and a stable", large: "a coaching inn in three ranges round a yard and a back court: a great common room, a private dining room, a brewhouse, a cart gate with a chamber over it, many guest rooms and a big stable" },
    sizes: {
      /* Fable review 2: the stores at the kitchen's end (left to right as the front: the kitchen is the front's right end), the keeper's room
         over the common room */
      small: { front: [{ purpose: "commonroom", best: true }, "kitchen"], back: [{ purpose: "bedroom", label: "the innkeeper's bedroom" }, "store"] },
      medium: { front: [{ purpose: "commonroom", best: true }, "kitchen"], hall: true, back: [{ purpose: "bedroom", label: "the innkeeper's bedroom" }, { purpose: "dining", zone: "service", label: "the private dining room" }, "store"] },
      large: { front: [{ purpose: "commonroom", best: true }, "kitchen"], hall: true, back: [{ purpose: "bedroom", label: "the innkeeper's bedroom" }, { purpose: "dining", zone: "service", label: "the private dining room" }, "store", { purpose: "store", kit: "alestore", label: "the ale and wine store" }] }   /* Fable review 3: two plain stores read as one too many */
    }
  },
  manor: {
    label: "Manor (hall, parlour, kitchen wing, stable, garden)", cls: "great", layout: "ranges", site: true, upper: [1, 2], upKit: "bedroom", master: true,
    words: { humble: "modest country manor", comfortable: "country manor", grand: "stately manor house" },
    rooms: { small: "a small manor: a great hall open to its roof between two wings, a screens passage, a parlour, a kitchen and pantry, chambers upstairs, and a coach house", medium: "a manor: a great hall open to its roof between a family wing and a service wing, a dining room, a study, a great chamber and bedrooms upstairs, a coach house and a hedged garden", large: "a great manor: a great hall with its rows of posts between a family wing and a service wing, a dining room, a study, a great chamber, bedrooms and the servants' rooms upstairs, a coach house, a granary and a hedged garden" },
    /* Fable review 1: one principal entrance (the great hall's door in a small manor, an entrance hall in the middle of the front in a bigger
       one), every front room off the hall, the kitchen behind the dining room across the hallway (or off the great hall), the parlour at
       the back over the garden, the stairs by the entrance */
    entry: "entrance", garden: ["parlour", "study", "greathall"], serve: { small: "greathall", medium: "dining", large: "dining" }, upFrom: ["entrance", "greathall"],
    sizes: {
      small: { front: [{ purpose: "greathall", best: true, span: { grand: 8 } }, "parlour"], back: ["kitchen", "store", "study"] },
      medium: { front: ["dining", "entrance", { purpose: "greathall", best: true, span: { grand: 8 } }], hall: true, back: ["kitchen", "store", { purpose: "bedroom", kit: "servants", label: "the servants' room", area: [32, 44] }, "study", { purpose: "parlour", zone: "private" }] },
      /* Fable review 4 (a great manor no bigger than a medium one, three servants' cots everywhere): bigger rooms throughout (a bigger
         house above), and a bigger servants' room */
      large: { front: [{ purpose: "dining", area: [52, 64] }, { purpose: "entrance", area: [24, 32] }, { purpose: "greathall", area: [100, 126], best: true, span: { grand: 8 } }], hall: true, back: [{ purpose: "kitchen", area: [38, 50] }, "store", { purpose: "bedroom", kit: "servants", label: "the servants' room", area: [36, 48] }, { purpose: "study", area: [30, 40] }, { purpose: "parlour", zone: "private", area: [52, 64] }] }
    }
  },
  temple: {
    label: "Temple", cls: "holy", upper: [0, 0], cellar: false, faith: true, beneath: ["large"], layout: "temple", double: ["nave"], entry: "nave",
    words: { humble: "plain stone temple", comfortable: "stone temple", grand: "richly built temple" },
    rooms: { small: "a small temple: a nave and a sanctuary", medium: "a temple: a nave, a sanctuary, a vestry and the priest's room", large: "a great temple: a nave with two side chapels, a sanctuary, a vestry and the priest's room" },
    sizes: {
      small: { front: ["nave"], back: ["sanctuary"] },
      medium: { front: [{ purpose: "nave", area: [90, 130] }], back: ["vestry", "sanctuary", "priestroom"] },   /* Fable review 6: never a smaller nave than a small one's */
      large: { front: ["sidechapel", { purpose: "nave", area: [128, 160] }, "sidechapel"], back: ["vestry", "sanctuary", "priestroom"] }   /* Fable review 7: the longest nave, not the shortest */
    }
  },
  /* 0.22.0: the temple's plan at a small size, six wide at every size (one roof's span); `deep`: how long its nave is; the keeper sleeps only in a large one */
  chapel: {
    label: "Chapel (a small formal holy place with a keeper)", cls: "holy", upper: [0, 0], cellar: false, faith: true, serves: true, layout: "temple", double: ["nave"], entry: "nave", backDoor: false,
    words: { humble: "plain stone chapel", comfortable: "stone chapel", grand: "finely built chapel" },
    rooms: { small: "a nave and a sanctuary; its keeper lives nearby", medium: "a nave, a sanctuary and a vestry for the records", large: "a nave, a sanctuary, a vestry and the keeper's room" },
    sizes: {
      small: { deep: 8, double: [], front: [{ purpose: "nave", kit: "chapelnave", area: [48, 48] }], back: [{ purpose: "sanctuary", kit: "chapelsanctuary", area: [24, 24] }] },
      medium: { deep: 10, front: [{ purpose: "nave", kit: "chapelnave", area: [60, 60] }], back: [{ purpose: "vestry", kit: "recordroom", area: [16, 16] }, { purpose: "sanctuary", kit: "chapelsanctuary", area: [24, 24] }] },
      large: { deep: 12, front: [{ purpose: "nave", kit: "chapelnave", area: [72, 72] }], back: [{ purpose: "vestry", kit: "recordroom", area: [20, 20] }, { purpose: "sanctuary", kit: "chapelsanctuary", area: [30, 30] }, { purpose: "priestroom", kit: "keeperroom", label: "the keeper's room", area: [30, 30] }] }
    }
  },
  /* 0.22.0 (holy.mjs): open ground laid out whole, with no building or one small room; `ground` marks them, `states` whose conditions they take */
  shrine: {
    label: "Shrine (a small holy place, often with no priest)", cls: "holy", ground: true, faith: true, form: true, upper: [0, 0], cellar: false,
    words: { humble: "plain wayside shrine", comfortable: "well-kept shrine", grand: "fine carved shrine" },
    rooms: { small: "a standing stone or post with a niche, and offerings", medium: "a small roofed shelter open at the front, a bench", large: "a one-room shrine with an offering table and benches, in its own small walled plot" }
  },
  burial: {
    label: "Burial ground (marked graves, no building)", cls: "holy", ground: true, faith: true, states: "crypt", upper: [0, 0], cellar: false,
    words: { humble: "plain burial ground", comfortable: "well-kept burial ground", grand: "walled burial ground" },
    rooms: { small: "about ten marked graves in a fenced plot", medium: "about twenty graves, a standing stone, a bench and a gate", large: "thirty or more graves in rows, a standing stone, a bench, a gate and a stile" }
  },
  tower: {
    label: "Guard tower", cls: "strong", solidWall: true, upper: [2, 2], cellar: false, open: { upper: "bunkroom", top: "rooftop", from: ["guardroom"] },
    /* Fable review 1: one door only, no windows, arrow slits in every face of every floor; the large tower's captain sleeps upstairs */
    entry: "guardroom", backDoor: false, slits: true,
    words: { humble: "timber-floored stone watchtower", comfortable: "stone guard tower", grand: "strong stone guard tower" },
    rooms: { small: "a guard tower: a guardroom and store below, a bunk room above, an open roof with a parapet", medium: "a guard tower with an armoury and a store behind the guardroom", large: "a big guard tower with an armoury and a store behind the guardroom, and (unless humble) the captain's room beside the bunk room" },
    sizes: {
      small: { front: ["guardroom"], back: [{ purpose: "store", kit: "towerstore", label: "the tower's store" }] },
      medium: { front: ["guardroom"], back: [{ purpose: "store", kit: "armoury", label: "the armoury" }, { purpose: "store", kit: "towerstore", label: "the tower's store" }] },
      /* Fable review 3 (a large tower no bigger than a medium one, sleeping fewer once the captain's room is walled off): a bigger guardroom
         and stores, so a bigger tower above */
      large: { front: [{ purpose: "guardroom", area: [90, 110] }]   /* Fable review 6: bigger again, so the captain's room doesn't leave a large tower sleeping no more than a medium one */
        , back: [{ purpose: "store", kit: "armoury", label: "the armoury", area: [24, 30] }, { purpose: "store", kit: "towerstore", label: "the tower's store", area: [24, 30] }], captain: true }
    }
  },
  mill: {
    label: "Mill (water or wind)", cls: "trade", site: true, upper: [1, 2], cellar: false, power: true, layout: "mill", double: ["millroom"], open: { upper: "stonefloor", top: "binfloor", from: ["millroom"] },
    words: { humble: "humble village mill", comfortable: "village mill", grand: "great mill" },
    rooms: { small: "a mill: the meal floor and its store, the stone floor above (a bin floor with two upper floors)", medium: "a mill and the miller's house", large: "a big mill and the miller's house" },
    sizes: {
      small: { front: ["millroom"], back: [{ purpose: "store", kit: "mealstore", label: "the meal store" }] },
      medium: { front: ["millroom"], back: [{ purpose: "store", kit: "mealstore", label: "the meal store" }] },
      large: { front: ["millroom"], back: [{ purpose: "store", kit: "mealstore", label: "the meal store" }, { purpose: "store", kit: "sackstore", label: "the sack store" }] }
    }
  },
  /* 0.8.0 (site.mjs): several buildings in one yard, each laid out as its own kind; `site` marks it; `rooms` says what each size holds, for
     "describe it" */
  farm: {
    label: "Farm (farmhouse, barn and yard)", cls: "dwelling", site: true, words: { humble: "humble farm", comfortable: "prosperous farm", grand: "wealthy farmstead" },
    rooms: { small: "a small farmhouse and a barn", medium: "a farmhouse, a barn with a hayloft and a tool shed", large: "a large farmhouse, a big barn with a hayloft, a tool shed and a granary" }
  },
  /* 0.9.0 (castle.mjs): a site inside a curtain wall with a gate and a wall walk; `castle` marks it. A ruined castle waits for its
     breaches (built as abandoned) */
  /* castles part 2 (slice B): the medium castle and the great castle, laid out by the same routine as the fort (castle.mjs) */
  castle: {
    label: "Castle (keep, curtain wall, gate, wall walk; small a fort, medium a castle, large a great castle)", cls: "strong", castle: true, faith: true, upper: [2, 2], cellar: false,
    words: { humble: "rough stone border fort", comfortable: "stone fort", grand: "strong stone fort of dressed stone" },
    /* (the medium and large words: `CASTLE_WORDS`, a castle of that size is no fort) */
    rooms: { small: "a fort: a keep, a stable and a storehouse in a walled ward with a gate, a well, and a wall walk reached by stone steps",
      medium: "a castle: a keep (guardroom, armoury, store and well; the lord's hall-chamber, guard and chamber above; cells below), a great hall with its kitchen, a chapel, a barracks, a smithy, a storehouse and a stable in a walled ward with a gate, a well, and a wall walk reached by stone steps",
      large: "a great castle: a bigger keep (two stores, a solar, the captain's room, six cells), a great hall with its screens passage, buttery, pantry and kitchen, a chapel, a big barracks, a smithy, a storehouse, a granary, a bakehouse, kennels, a stable and a drill yard in two walled wards parted by a cross wall with a gate, a well, and a wall walk reached by two stone stairs; unless humble, the inner gate a gate tower (its guard room below, the guard chamber over the passage)" }
  },
  /* keeps (keep.mjs): a tower house in the corner of its walled yard, its lean-tos against the yard wall; `keep` marks it. Its own levels
     (four at humble, five above), so no upper floors or cellar to pick; one way in, the lobby. Small only for now: medium and large are
     built as the small one (keep.mjs) */
  keep: {
    label: "Keep (a tower house or a great tower in its walled yard)", cls: "strong", site: true, keep: true, upper: [0, 0], cellar: false, backDoor: false, entry: "lobby",
    words: { humble: "rough stone tower house", comfortable: "stone tower house with a wing", grand: "tower house with two corner towers" },
    rooms: { small: "a tower house in the corner of its walled yard: the vaulted store (and the kitchen, unless humble), the hall, the lord's chamber, two more chambers unless humble, a wall walk round its roof, one spiral stair; a byre and a stable in the yard, a brewhouse and a bakehouse unless humble",
      medium: "a great tower standing free in its walled yard: the vaulted basement with the well, the guard hall with barracks and armoury (not humble), the hall with its kitchen, the lord's chambers, a wall walk round twin roofs, its door on the first floor up a stair (inside a forebuilding with a chapel over it, not humble); a byre and a stable in the yard, a brewhouse and a bakehouse unless humble", large: "as small for now (built as the small tower house)" }
  },
  /* 0.7.0 (crypt.mjs): underground; its own layout, not strips. `crypt` marks it; `rooms` says what each size holds, for "describe it" */
  crypt: {
    label: "Crypt", cls: "under", crypt: true, words: CRYPT_WORDS,
    rooms: { small: "a burial passage, two burial chambers and a burial hall", medium: "a burial passage, four burial chambers and a burial hall", large: "two burial passages, seven burial chambers (one under the hall) and a great burial hall" }
  }
};
/* castles part 2 (slice B): kinds a castle builds that a GM never picks alone (kept out of the dialog and "describe it"): the hall, laid out
   on one axis by `hallLayout`, its kitchen at the low end. `entry`, `serve` and the strips' rooms as a building kind's */
export const HIDDEN = {
  hall: {
    label: "Hall (a castle's great hall)", cls: "great", hidden: true, upper: [0, 0], cellar: false, layout: "hall", entry: { medium: "greathall", large: "corridor" }, serve: "greathall",
    /* the hall's fire on its long front wall (its back is the curtain's), the kitchen's on its end wall (its front holds its door to the ward) */
    fireSide: { greathall: ["s"], kitchen: ["w", "e"] }, backFrom: ["s"],
    words: { humble: "castle hall of rough stone", comfortable: "castle's great hall", grand: "castle's great hall of dressed stone" },
    sizes: {
      medium: { front: [{ purpose: "greathall", kit: "castlehall", span: 8, best: true, area: [72, 88] }, { purpose: "kitchen", kit: "castlekitchen", area: [25, 30] }], back: [{ purpose: "store", kit: "pantry", label: "the pantry", area: [14, 16] }] },
      large: { front: [{ purpose: "greathall", kit: "castlehall", span: 8, best: true, area: [88, 104] }, { purpose: "corridor", label: "the screens passage", area: [16, 16] }, { purpose: "corridor", label: "the passage to the kitchen", area: [8, 8] }, { purpose: "kitchen", kit: "castlekitchen", area: [44, 52] }],
        back: [{ purpose: "store", kit: "buttery", label: "the buttery", area: [12, 12] }, { purpose: "store", kit: "pantry", label: "the pantry", area: [12, 12] }] }
    }
  }
};
/* castles part 2 (slice C): the works a bigger castle builds in its curtain wall (castle.mjs builds them itself; never built alone): a wall
   tower and the gatehouse, each with one way in from the ward, so no back door */
export const WORKS = { walltower: { label: "Wall tower", cls: "strong", hidden: true, backDoor: false }, gatehouse: { label: "Gatehouse", cls: "strong", hidden: true, backDoor: false } };
/** A kind's table entry, a hidden one's too. */
export const kindDef = k => BUILDINGS[k] ?? HIDDEN[k] ?? WORKS[k] ?? OPEN[k] ?? POSTS[k];
/** A castle's name words by size (castles part 2, slice B): the small one is the fort. */
export const CASTLE_WORDS = { small: null, medium: { humble: "rough stone castle", comfortable: "stone castle", grand: "strong castle of dressed stone" }, large: { humble: "great rough stone castle", comfortable: "great stone castle", grand: "great castle of dressed stone" } };
/* the keep of a bigger castle (castles part 2, slice B; design doc "Castles, part 2", the keep): about 10 by 10 at medium, 12 by 12 at
   large: the guardroom across the front (its one door), the armoury and the keep's store with its well behind; the great castle's keep a
   second store. The small fort's keep is the large guard tower, as it was */
export const KEEPS = {
  medium: { front: [{ purpose: "guardroom", area: [48, 54] }], back: [{ purpose: "store", kit: "armoury", label: "the armoury", area: [23, 27] }, { purpose: "store", kit: "keepstore", label: "the keep's store", area: [23, 27] }] },
  large: { front: [{ purpose: "guardroom", area: [68, 76] }], back: [{ purpose: "store", kit: "armoury", label: "the armoury", area: [22, 26] }, { purpose: "store", kit: "keepstore", label: "the keep's store", area: [22, 26] }, { purpose: "store", kit: "fortstore", label: "the keep's second store", area: [22, 26] }] }
};
export const SIZES = { small: "Small", medium: "Medium", large: "Large" };
/* means: where in each room's size range it falls, and how many windows (a glazed window costs money) */
export const MEANS = { humble: { label: "Humble", area: [0.05, 0.4], windows: 0.8 }, comfortable: { label: "Comfortable", area: [0.35, 0.7], windows: 1 }, grand: { label: "Grand", area: [0.65, 1], windows: 1.3 } };
/* condition: kept and worn places are lived in (lights lit); an abandoned one is dark and cold. 0.7.0: a ruin, crumbling or fallen (ruin.mjs),
   for every building; a crypt's own states, tended and defiled (crypt.mjs), with abandoned shared. `for`: which kinds it fits. */
export const CONDITIONS = { kept: { label: "Kept and lived in", words: "kept and lived in", lived: true, for: "building" },
  worn: { label: "Worn but lived in", words: "worn, patched and lived in", lived: true, for: "building" },
  abandoned: { label: "Abandoned", words: "abandoned for years: dust, cobwebs, cold hearths and no lamps lit", lived: false, for: "both" },
  crumbling: { label: "Crumbling ruin (roof gone, walls breached)", words: RUIN.crumbling.words, lived: false, ruin: "crumbling", for: "building" },
  fallen: { label: "Fallen ruin (low broken walls)", words: RUIN.fallen.words, lived: false, ruin: "fallen", for: "building" },
  tended: { label: "Tended (a crypt: candles lit)", words: "tended: swept clean, candles and braziers lit", lived: true, for: "crypt" },
  defiled: { label: "Defiled (a crypt: cultists or the risen dead)", words: "defiled: tombs broken open, bones scattered, lit by a cold green-blue flame", lived: true, for: "crypt" } };
/* a crypt's words for abandoned: no hearths in a tomb */
const CRYPT_ABANDONED = "abandoned for years: thick dust, cobwebs, cold braziers and no light at all";
export const YARD = 3;   /* squares of yard round the building (0.5.1: was 2; 4 made the widest building 32 squares, past the 30 a 2K painting holds sharp): chimneys, the paths and the yard's pieces stand there (yard.mjs), and a fight can step outside */

function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const hashOf = str => [...String(str)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const ORD = ["", "", "second ", "third ", "fourth ", "fifth "];

/** The faith a brief is of, copied onto it whole and cut: its id, name and look, a shrine's form and what it stands beside, how a burial ground marks its
    graves. In place. */
function faithOn(out, b) {
  if (b.faith) { out.faith = String(b.faith).slice(0, 80); out.faithName = String(b.faithName ?? "").slice(0, 80); out.faithLook = String(b.faithLook ?? "").slice(0, 600); }
  if (out.kind === "shrine") { const f = formOf(b.shrine); if (f) out.shrine = f; if (BESIDES.includes(b.beside) && b.beside !== "none") out.beside = b.beside; }
  if (out.kind === "burial") { const f = burialOf(b.faithBurial); if (f) out.faithBurial = f; }
}
/** A brief with every field filled and checked: `{ kind, size, means, condition, seed }`. An unknown value falls back to the first choice
    (a medium size). */
export function normalBrief(b = {}) {
  const pick = (v, table, dflt = Object.keys(table)[0]) => (Object.hasOwn(table, v) ? v : dflt);
  const out = { kind: pick(b.kind, { ...BUILDINGS, ...HIDDEN, ...OPEN, ...POSTS }, Object.keys(BUILDINGS)[0]), size: pick(b.size, SIZES, "medium"), means: pick(b.means, MEANS), condition: pick(b.condition, CONDITIONS),
    seed: Math.max(1, Math.round(Number(b.seed) || 1)),
    /* 0.4.0: floors above the ground floor (0 to 2) and a cellar */
    upper: Math.max(0, Math.min(2, Math.round(Number(b.upper) || 0))), cellar: b.cellar === true || b.cellar === "true" || b.cellar === "on",
    /* Fable review 3: a site's farmhouse knows it is one (its second big upstairs room sleeps the farmhands) */
    ...(b.farm === true ? { farm: true, hands: Math.max(0, Math.min(6, Math.round(Number(b.hands) || 0))), ...(b.cows === true ? { cows: true } : {}) } : {}), ...(b.part === true ? { part: true } : {}) };   /* (`part`, 0.18.0: one building of a site, which lays it out itself) */
  /* 0.7.0: a crypt takes a crypt's state (kept or worn is tended, a ruin abandoned), the way in, and no floors of a building; a building
     takes a building's condition (tended is kept, defiled abandoned); a ruin's upper floors fell in */
  if (OPEN[out.kind]) return campBrief(b, out);   /* 0.21.1: no floors, household or settlement of its own (camp.mjs) */
  if (POSTS[out.kind]) return postBrief(out);   /* 0.21.2: one plan of its own, with its cellars (roadpost.mjs) */
  if (kindDef(out.kind).states === "crypt") {
    if (CONDITIONS[out.condition].for === "building") out.condition = CONDITIONS[out.condition].lived ? "tended" : "abandoned";
    out.upper = 0; out.cellar = false; faithOn(out, b);
  } else if (kindDef(out.kind).crypt) {
    if (CONDITIONS[out.condition].for === "building") out.condition = CONDITIONS[out.condition].lived ? "tended" : "abandoned";
    out.entrance = Object.hasOwn(ENTRANCES, b.entrance) ? b.entrance : "house"; out.upper = 0; out.cellar = false;
  } else {
    if (CONDITIONS[out.condition].for === "crypt") out.condition = out.condition === "tended" ? "kept" : "abandoned";
    /* 0.8.0: each kind's own floors (an inn's guest rooms upstairs, a tower's three storeys, no cellar under a temple: its crypt is the
       crypt kind's), then a ruin's upper floors fell in */
    const K = kindDef(out.kind);
    if (K.upper) out.upper = Math.max(K.upper[0], Math.min(K.upper[1], out.upper));
    if (K.cellar === false) out.cellar = false;
    if (CONDITIONS[out.condition].ruin) out.upper = 0;
    /* castles part 2 (slice C): the gate's state, from the dialog: open (leaves open, portcullis up), shut (leaves shut, portcullis up) or
       barred (both shut and locked); a fort's brief says it only when it isn't shut, so a fort is as it was */
    if (K.castle) { const gate = ["open", "shut", "barred"].includes(b.gate) ? b.gate : "shut"; if (out.size !== "small" || gate !== "shut") out.gate = gate; }
    if (K.castle) { out.upper = 2; if (CONDITIONS[out.condition].ruin) out.condition = "abandoned"; out.frames = out.size !== "small" || !(b.frames === false || b.frames === "false" || b.frames === "off" || b.onepicture === true || b.onepicture === "on"); }   /* Fable review 21: building by building unless one picture a floor is asked; castles part 2 (slice B): a medium or large castle always (its whole ground's words run to 11,000 to 13,500 characters, past the bridge's 8,000) */
    if (K.power) out.power = b.power === "wind" ? "wind" : "water";
    /* the temple's faith: an id and its look, read in the dialog from the world's Faith list (never stored in this repo) */
    if (K.faith) faithOn(out, b);
    /* 0.22.0: a crypt under a great temple, and its state: where nobody keeps the temple, nobody tends the dead */
    if (K.beneath?.includes(out.size) && b.beneath === "crypt") { const own = ["tended", "abandoned", "defiled"].includes(b.cryptState) ? b.cryptState : "tended", lived = CONDITIONS[out.condition].lived;
      out.beneath = "crypt"; out.cryptState = own === "tended" && !lived ? "abandoned" : own; }
    if (K.serves) out.serves = Object.hasOwn(SERVES, b.serves) ? b.serves : "households";
  }
  /* 0.12.0: what it stands in and who lives there (surroundings.mjs), each filled when not said; nothing builds from them yet */
  Object.assign(out, surroundingsOf(b, out));
  /* 0.18.0: a home's floors, by its household unless a number was picked: { upper, loft, floorsBy }. A brief already read once keeps who chose. */
  if (HOMES.has(out.kind)) {
    const own = b.floorsBy === "household" || b.upper == null || String(b.upper).trim() === "" || !Number.isFinite(Number(b.upper));
    if (own) Object.assign(out, floorsFor(out));
    out.floorsBy = own ? "household" : "gm";
    if (CONDITIONS[out.condition].ruin) Object.assign(out, { upper: 0, loft: false });
    if (!out.loft) delete out.loft;
  }
  return out;
}
/** The kinds whose floors go by the household: a house, a farm (its farmhouse), and from 0.19.0 a trade's home and a tavern. */
export const HOMES = new Set(["house", "farm", "smithy", "shop", "tavern"]);
/** What a house is called where it stands: a village house, a town house, or a country house out on its own. */
const houseWords = (w, brief) => w.replace(/(village|town) house$/, `${{ alone: "country", village: "village" }[brief.settlement] ?? "town"} house`);
/** The same for a trade and a tavern (0.19.0): a village, a town or, out on its own, a roadside smithy. */
const tradeWords = (w, brief) => w.replace(/\b(village|town) (?=smithy|general|tavern|mill)/, `${{ alone: brief.kind === "mill" ? "country" : "roadside", village: "village" }[brief.settlement] ?? "town"} `);
const TRADES = new Set(["smithy", "shop", "tavern"]);
/** 0.20.0: the great houses laid out as ranges (greathouses.mjs). */
const GREAT = new Set(["inn", "manor"]);
/** A kind's words for a brief: a mill says water or wind. */
export const kindWordsOf = brief => { const w0 = (CASTLE_WORDS[brief.size] && kindDef(brief.kind).castle ? CASTLE_WORDS[brief.size] : kindDef(brief.kind).keep && brief.size === "medium" ? GREAT_WORDS : kindDef(brief.kind).words)[brief.means]; const w = !brief.settlement ? w0 : brief.kind === "house" ? houseWords(w0, brief) : TRADES.has(brief.kind) || brief.kind === "mill" ? tradeWords(w0, brief) : w0; return brief.power ? w.replace(/mill$/, brief.power === "wind" ? "windmill" : "watermill") : w; };

/* 0.22.0: where a holy place or the dead's stands is said in the name the GM reads, and only there: no painter is told a settlement (it paints one) */
const STANDS_IN = { alone: "lonely", village: "village", smalltown: "town", largetown: "town", city: "city" }, PLACED = new Set(["temple", "chapel", "crypt", "shrine", "burial"]);
/** A name's words with where it stands: "large richly built town temple", "small lonely family tomb". */
export function placed(brief, words) {
  const at = PLACED.has(brief.kind) && !brief.part && STANDS_IN[brief.settlement]; if (!at) return words;
  const kind = kindWordsOf(brief), said = at === "lonely" || brief.kind === "crypt" ? `${at} ${kind}` : kind.replace(/(burial ground|\S+)$/, `${at} $1`);
  return words.replace(kind, said);
}

/* ---------- 1. the rooms' sizes and the strips ---------- */
/** The room list of a brief, each with its purpose, zone, label, wanted area and strip. */
function roomList(brief, rand, keep) {
  const kind = kindDef(brief.kind), plan = (typeof keep === "string" && KEEPS[keep]) || kind.sizes[brief.size], [lo, hi] = MEANS[brief.means].area, seen = {};
  const make = (e, strip) => {
    const d = typeof e === "string" ? { purpose: e } : e, R = ROOMS[d.purpose], t = lo + (hi - lo) * rand();
    seen[d.purpose] = (seen[d.purpose] ?? 0) + 1;
    return { purpose: d.purpose, kit: d.kit, zone: d.zone ?? R.zone, label: d.label ?? R.label, nth: seen[d.purpose], area: (d.area ?? R.area)[0] + ((d.area ?? R.area)[1] - (d.area ?? R.area)[0]) * t, min: R.min, range: d.area ?? R.area, strip, facts: entryFacts(d, brief.means),
      double: (plan.double ?? kind.double ?? []).includes(d.purpose) && strip === "front" };
  };
  /* grouped: the back strip is given per front room ([[behind the first], [behind the second]]), so the rooms behind the workshop are the
     workshop's (its store) and the rooms behind the home are the home's (its bedrooms), and every back room shares a wall with its own front room */
  const grouped = Array.isArray(plan.back[0]);
  const front = plan.front.map(e => make(e, "front")), back = grouped ? plan.back.map(g => g.map(e => make(e, "back"))) : plan.back.map(e => make(e, "back"));
  /* the second bedroom and on are named so: "the second bedroom" */
  /* (only a room with its purpose's own label: "the armoury" beside "the tower's store" isn't "the second tower's store", 0.8.0) */
  for (const r of [...front, ...back.flat()]) if (r.nth > 1 && r.label === ROOMS[r.purpose].label) r.label = r.label.replace(/^the /, `the ${ORD[r.nth] ?? `${r.nth}th `}`);
  /* and two rooms given the same label by the kind (a large manor's two servants' rooms) are told apart the same way (review 0.8.0 R2-12) */
  const named = new Map();
  for (const r of [...front, ...back.flat()]) { const k = named.get(r.label) ?? 0; named.set(r.label, k + 1); if (k) r.label = r.label.replace(/^(the|an?) /, (m, w) => `${w === "the" ? "the" : "a"} ${ORD[k + 1] ?? `${k + 1}th `}`); }
  /* the layout number may mirror the building left to right; a grand front is set symmetric with the main room in the middle */
  if (rand() < 0.5) { front.reverse(); back.reverse(); if (grouped) for (const g of back) g.reverse(); }
  /* a room with a fire sits at an end of its strip, so it has a side wall for the hearth and its chimney, not only the front or back */
  for (const strip of grouped ? [front] : [front, back]) if (strip.length > 2) {
    const fire = strip.filter(r => ROOMS[r.purpose].hearth), rest = strip.filter(r => !ROOMS[r.purpose].hearth);
    if (fire.length === 1) { const at = strip.indexOf(fire[0]) < strip.length / 2 ? 0 : 1; strip.splice(0, strip.length, ...(at ? [...rest, fire[0]] : [fire[0], ...rest])); }
    else if (fire.length === 2) strip.splice(0, strip.length, fire[0], ...rest, fire[1]);
  }
  /* (never a room with a fire: in the middle it would have only the street wall for its hearth; review, 2026-12-08) */
  if (!grouped && !kind.entry && brief.means === "grand" && front.length === 3) { const pub = front.findIndex(r => r.zone === "public" && !ROOMS[r.purpose].hearth); if (pub >= 0 && pub !== 1) front.splice(1, 0, front.splice(pub, 1)[0]); }
  return { front, back, grouped, hall: !!plan.hall || back.flat().filter(r => r.zone === "private").length > 3 };
}

/** Whole-square widths for a strip `W` wide and `d` deep, close to each room's wanted area, none under its narrowest side. */
function widths(strip, W, d) {
  const ws = strip.map(r => Math.max(r.min, Math.round(r.area / d)));
  let diff = W - ws.reduce((a, b) => a + b, 0);
  for (let guard = 0; diff !== 0 && guard < 200; guard++) {
    /* grow the room furthest under its area, or shrink the one furthest over (never under its narrowest side) */
    const order = strip.map((r, i) => ({ i, off: (ws[i] * d - r.area) / r.area })).sort((a, b) => (diff > 0 ? a.off - b.off : b.off - a.off));
    const j = order.find(o => diff > 0 || ws[o.i] - 1 >= strip[o.i].min); if (!j) return null;
    ws[j.i] += Math.sign(diff); diff -= Math.sign(diff);
  }
  return diff === 0 ? ws : null;
}
/* a room may come out a little bigger than its range, never much smaller: the furnishing needs the floor */
const fits = (r, w, d) => aspectOk(r, w, d) && (r.purpose === "corridor" || (w * d >= (r.range ?? ROOMS[r.purpose].area)[0] * 0.9 && w * d <= (r.range ?? ROOMS[r.purpose].area)[1] * 1.6));   /* a brief's own size for the room wins */
const aspectOk = (r, w, d) => r.purpose === "store" || r.purpose === "corridor" || r.purpose === "cellar" || Math.max(w, d) / Math.min(w, d) <= (r.kit === "captain" ? 2.75 : ROOMS[r.purpose].long ?? 2) + 1e-9;   /* Fable review 3: a captain's room across a tower's end may be 2.5 long */

/** The best footprint: the width W and the two strips' depths, scored by how close each room comes to its area and shape. */
function footprint(rooms, rand) {
  const { front, back, grouped } = rooms, Af = front.reduce((a, r) => a + r.area, 0), Ab = back.flat().reduce((a, r) => a + r.area, 0);
  const minW = Math.max(front.reduce((a, r) => a + r.min, 0), grouped ? 0 : back.reduce((a, r) => a + r.min, 0));
  let best = null;
  for (let W = minW; W <= 26; W++) {
    const m1 = Math.max(...front.map(r => r.min)), m2 = Math.max(...back.flat().map(r => r.min));
    for (let d1 = Math.max(m1, Math.floor(Af / W)); d1 <= Math.max(m1, Math.ceil(Af / W)) + 2; d1++) for (let d2 = Math.max(m2, Math.floor(Ab / W)); d2 <= Math.max(m2, Math.ceil(Ab / W)) + 2; d2++) {
      const w1 = widths(front, W, d1); if (!w1) continue;
      /* the back strip: one run across the whole width, or (grouped) a run behind each front room, as wide as that room */
      const w2 = grouped ? back.map((g, i) => widths(g, w1[i], d2)) : [widths(back, W, d2)];
      if (w2.some(x => !x)) continue;
      let s = 0, bad = 0;
      front.forEach((r, i) => { s += Math.abs(w1[i] * d1 - r.area) / r.area; if (!fits(r, w1[i], d1)) bad++; });
      (grouped ? back : [back]).forEach((g, gi) => g.forEach((r, i) => { s += Math.abs(w2[gi][i] * d2 - r.area) / r.area; if (!fits(r, w2[gi][i], d2)) bad++; }));
      const D = d1 + d2 + (rooms.hall ? 2 : 0), shape = W / D;
      s += Math.max(0, shape - 2) + Math.max(0, 1 / shape - 1.2) + bad * 10 + rand() * 0.05;
      if (!best || s < best.s) best = { s, W, d1, d2, w1, w2: grouped ? w2 : w2[0], bad };
    }
  }
  return best && !best.bad ? best : null;
}

/** Whom a chapel serves (0.22.0): said in its name and to `fitsOf`; one for a burial ground has the graves beside it. */
export const SERVES = { households: "the households nearby", garrison: "a garrison", estate: "an estate", burial: "a burial ground" };
/** A chapel's burial plot against its nave's side wall: seven squares inside (a clear lane by the wall, three graves abreast), its bound, a gap a square
    wide and the path from it to the chapel's own. `east`: which side; `front`: the squares before the front door. */
const PLOT = 8;
function chapelPlot(n, east, brief, rows, beside = 0) {
  const kept = !!CONDITIONS[brief.condition].lived, B = boundOf(brief, kept), x0 = n.x + n.w, y0 = n.y, y1 = n.y + n.h, px = x0 + 1, gate = px + 1, down = Math.floor((n.h - 2) / GRAVE.down);
  const runs = [{ x: x0 + PLOT - 1, y: y0, n: n.h, dir: "v" }, { x: x0 + beside, y: y0, n: PLOT - 1 - beside, dir: "h" }, { x: x0, y: y1 - 1, n: gate - x0 - 0.4, dir: "h" }, { x: gate + 1.4, y: y1 - 1, n: x0 + PLOT - 2.4 - gate, dir: "h" }];   /* `beside`: how far the vestry's own wall bounds it (Fable review 130: a low wall ran along it) */
  const posts = [gate - 0.4, gate + 1].map((x, i) => ({ ...gatepost(`plot-post-${i + 1}`, 0, 0, brief, kept), x: r3b(x), y: r3b(y1 - 0.8), w: 0.4, h: 0.6, z: 5 }));
  const cells = gravePlots([px, px + 2, px + 4], y0 + 1, down), used = cells.slice(0, cells.length - brief.seed % 3), old = brief.seed % 3;
  const graves = used.map((c, i) => graveIn(c, brief, `plot-grave-${i + 1}`, { state: i === old ? "old" : kept ? "kept" : "left", fresh: kept && i === used.length - 1, i }));
  const lane = Math.min(rows - 1, y1 + 1), middle = n.x + n.w / 2, gaps = [{ x: gate, y: y1 - 1, w: 1, h: 1, gate: true }], paths = [{ x: gate, y: y1 - 1, w: 1, h: lane - y1 + 2 }, { x: middle + 1, y: lane, w: gate - middle - 1, h: 1 }];
  const pieces = [...boundPieces(B, runs, "plot-bound"), ...posts, ...graves]; if (!east) for (const q of [...pieces, ...gaps, ...paths]) q.x = r3b(2 * middle - q.x - q.w);
  return { pieces, gaps, paths };
}
/** A temple laid out on one axis (0.8.0, Fable review 1: "the sanctuary should open to the nave by an arch; the nave long along the
    door-to-altar axis, on one centreline"): the nave runs from the front door at the bottom to the sanctuary at the top, longer than it is
    wide and an even number of squares wide so its two-square middle aisle is on the centreline; the sanctuary, as wide as the nave, opens
    to it by a chancel arch (all but a square of wall at each end); the vestry and the priest's room stand either side of the sanctuary
    (a T), and a great temple's side chapels either side of the nave's top end, each open to the nave by an arch two squares wide. Calls
    `mk(entry, x, y, w, h)` for each room; returns { W, D, nave, arches } or null. */
function templeLayout(R, brief, rand, mk, X0, Y0, chapel = false) {
  const all = [...R.front, ...R.back.flat()], by = p => all.filter(r => r.purpose === p);
  const nave = by("nave")[0], sanct = by("sanctuary")[0], vestry = by("vestry")[0], priest = by("priestroom")[0], chapels = by("sidechapel");
  if (!nave || !sanct) return null;
  /* the nave (0.15.0): one roof spans six squares, so up to 96 squares it is six wide with nothing in it, and a bigger one is ten wide with a
     row of pillars down each side (posts.mjs `addPosts`: an aisle of two, a pillar, a middle of four), its length one the pillars divide evenly.
     Fable review 2 (a large nave shorter than a small one): at least 11 squares long (medium), or 15 (large) */
  const wide = !chapel && nave.area > 96;
  let Wn = wide ? 10 : 6, Dn = wide ? bayLength(nave.area / Wn, brief.size === "large" ? 15 : 0) : Math.max(9, brief.size === "medium" ? 11 : 0, Math.min(Math.floor(Wn * ROOMS.nave.long), Math.round(nave.area / Wn)));
  /* Fable review 25 (B1-1, a castle's chapel 6 by 20, longer than the keep is wide): a castle's garrison chapel (`chapel`, castle.mjs) is a
     small room: the nave six by seven (three or four rows of pews each side of the aisle), the sanctuary four or five deep */
  if (chapel) { Wn = 6; Dn = 7; }
  const deep = kindDef(brief.kind).sizes?.[brief.size]?.deep; if (deep) { Wn = 6; Dn = deep; }   /* 0.22.0: a chapel */
  /* the sanctuary: as wide as the nave, 4 to 6 deep (5 when a room with a fire stands beside it, so the fire's wall fits) */
  const Ds = chapel ? Math.max(4, Math.min(5, Math.round(sanct.area / Wn))) : Math.max(priest ? 5 : 4, Math.min(deep ? 5 : 6, Math.round(sanct.area / Wn)));
  const vw = vestry && deep ? 4 : vestry ? Math.max(ROOMS.vestry.min, Math.min(5, Math.round(vestry.area / Ds))) : 0;
  const pw = priest ? Math.max(5, Math.min(6, Math.round(priest.area / Ds))) : 0;   /* five wide: the bed, its chest and the fire (Fable review 1) */
  /* Fable review 2: the chapels leave six squares of the nave's side walls below them for its windows */
  const cw = chapels.length ? 4 : 0, cd = chapels.length ? Math.max(5, Math.min(Dn - 6, Math.round(chapels[0].area / cw))) : 0;
  /* left and right of the axis, mirrored by the layout number */
  const plot = brief.serves === "burial" ? PLOT : 0, east = brief.seed % 2 === 1, roll = rand() < 0.5, flip = plot ? east : roll, [L, Rr] = flip ? [priest, vestry] : [vestry, priest], [lw, rw] = flip ? [pw, vw] : [vw, pw];
  const left = Math.max(lw, cw, east ? 0 : plot), right = Math.max(rw, cw, east ? plot : 0), xn = X0 + left, yn = Y0 + Ds;
  const naveR = mk(nave, xn, yn, Wn, Dn), sR = mk(sanct, xn, Y0, Wn, Ds);
  if (L) mk(L, xn - lw, Y0, lw, Ds); if (Rr) mk(Rr, xn + Wn, Y0, rw, Ds);
  const arches = [];
  /* the chancel arch: the whole shared wall but a square at each end; between two rows of pillars, one as wide as the middle, and a narrow one
     at the head of each aisle, so each row ends against a pier of the wall */
  arches.push({ o: "h", l: yn, t: xn + (wide ? 3 : 1), n: wide ? 4 : Wn - 2, room: sR, pair: "chancel-arch", label: "the chancel arch, open from the nave into the sanctuary" });
  if (wide && !brief.beneath) for (const [t, k] of [[xn + 1, "w"], [xn + Wn - 2, "e"]]) arches.push({ o: "h", l: yn, t, n: 1, room: sR, pair: `aisle-arch-${k}`, label: "a narrow arch from the side aisle into the sanctuary" });
  chapels.forEach((c, i) => {
    const west = i === 0, x = west ? xn - cw : xn + Wn, cr = mk(c, x, yn, cw, cd);
    /* the arch in the middle of the chapel's side, or as near it as falls between two pillars */
    const pil = wide ? pillarSquares(Dn) : [], free = brief.beneath ? [1] : Array.from({ length: cd - 3 }, (_, t) => t + 1).filter(t => !pil.includes(t) && !pil.includes(t + 1)), mid = Math.floor((cd - 2) / 2);   /* (0.22.0: before the stairs down in the aisles) */
    arches.push({ o: "v", l: west ? xn : xn + Wn, t: yn + free.reduce((a, b) => (Math.abs(b - mid) < Math.abs(a - mid) ? b : a), free[0] ?? mid), n: 2, room: cr, pair: `${cr.id}-arch`, label: `the archway into ${c.label}` });
  });
  if (wide) naveR.posts = { aisle: 2 };
  naveR.axis = "altar";   /* 0.12.0: the line from the door to the altar (surroundings.mjs) */
  return { W: left + Wn + right, D: Ds + Dn, nave: naveR, sanctuary: sR, arches, chapel, short: chapel || !!deep, ...(plot ? { plot: { east } } : {}) };
}
/** A nave's pews (0.8.0): either side of the two-square middle aisle, clear of the two rows before the chancel and the three by the door; placed
    by the shell (`keep`), standing for the furnishing's pews. 0.15.0: a nave is fought in, so nobody is shut in by its seats. In a narrow nave
    each side is blocks of up to three rows with a clear row between; in one with `pillars` a pew stands before and behind each pair of pillars, in
    their line, and the row midway between two pairs is left clear from aisle to aisle. */
function templePews(n, chapel = false, pillars = [], short = chapel, family = false) {
  /* (a castle's chapel, Fable review 25, B1-1: a square and a half clear before the chancel and two by the door, so its short nave keeps
     three or four rows a side) */
  const cx = n.x + n.w / 2, side = n.w >= 8 ? 1 : 0.3, y0 = n.y + (short ? 1.5 : 2), y1 = n.y + n.h - (short ? 2 : 3), out = [];
  const pew = (x, y, w, h, label, group) => out.push({ id: `pews-${out.length + 1}`, kind: "pew", label, x: r3b(x), y: r3b(y), w: r3b(w), h: r3b(h), z: 2.5, color: "#7b5634", face: "n", keep: true, ...(group ? { group } : {}) });
  if (pillars.length) {
    const xs = [...new Set(pillars.map(p => p.x))].sort((a, b) => a - b), ys = new Set(pillars.map(p => p.y));
    /* a block of three rows a bay, open floor in the pillars' own rows (Fable picture review 1: with two a bay a great temple seated fewer than a village
       chapel). A side's pews and its pillars are one group: a pillar stands in the clear floor of the pews by it, as in any aisled church */
    for (const p of pillars) p.group = `${n.id}-side-${p.x === xs[0] ? 1 : 2}`;
    const rows = [...ys].sort((a, b) => a - b);
    for (const [k, py] of rows.entries()) { const y = py + 1, h = Math.min(rows[k + 1] ?? Infinity, y1) - y; if (h >= 1) for (const [i, x] of [xs[0] + 0.05, cx + 1].entries()) pew(x, y, 1.95, h, `a block of ${["", "one wooden pew", "two wooden pews", "three wooden pews"][h] ?? "wooden pews"} one behind the other, facing the sanctuary`, `${n.id}-side-${i + 1}`); }
    return out;
  }
  const bw = cx - 1 - (n.x + side), long = y1 - y0, blocks = chapel ? 1 : Math.ceil((long + 1) / 4); let left = long - (blocks - 1), y = y0;
  if (bw < 1 || long < 2) return [];
  for (let i = blocks; i > 0; i--) { const h = i > 1 ? Math.ceil(left / i) : left; for (const x of [n.x + side, cx + 1]) pew(x, y, bw, h, family && i === blocks ? "rows of wooden pews facing the sanctuary, the front one the family's own, with red cushions" : "rows of wooden pews facing the sanctuary"); left -= h; y += h + 1; }
  return out;
}
const r3b = v => Math.round(v * 1000) / 1000;

/** A castle's hall on one axis (castles part 2, slice B; design doc "Castles, part 2", the hall): the great hall along the back wall, its
    high end away from the door and its low end toward `lowEnd` ("e" or "w"); the great door in the front wall at the low end. Medium: the
    kitchen at the low end, opening straight into the hall (the `serve` rule), the pantry behind it. Large: a screens passage across the
    low end (the door comes into it, and two doorways in the screen into the hall), then the buttery and the pantry either side of the
    passage to the kitchen, and the kitchen wing at the end. Each room its depth or width by the means. Calls `mk(entry, x, y, w, h)` for
    each room; returns { W, D, great, arches, door, low }. */
function hallLayout(R, brief, mk, X0, Y0, lowEnd, span, chamber = 0) {
  const all = [...R.front, ...R.back.flat()], by = (p, kit) => all.filter(r => r.purpose === p && (!kit || r.kit === kit));
  const great = by("greathall")[0], kitchen = by("kitchen")[0], pantry = by("store", "pantry")[0], buttery = by("store", "buttery")[0];
  const screens = by("corridor").find(r => /screens/.test(r.label)), passage = by("corridor").find(r => !/screens/.test(r.label));
  const D = 8, Wh = ({ humble: 0, comfortable: 1, grand: 2 }[brief.means] ?? 1) + (brief.size === "large" ? 11 : 9);
  /* the parts from the high end to the low end, each { r, w, rows: [[entry, y, h]] } */
  const parts = brief.size === "large"
    ? [{ w: Wh, rows: [[great, 0, D]] }, { w: 2, rows: [[screens, 0, D]] }, { w: 4, rows: [[pantry, 0, 3], [passage, 3, 2], [buttery, 5, 3]] }, { w: 6, rows: [[kitchen, 0, D]] }]
    : [{ w: Wh, rows: [[great, 0, D]] }, { w: 5, rows: [[pantry, 0, 3], [kitchen, 3, 5]] }];
  /* castles part 4, slice C (Fable C-1: the hall range runs the whole width between the side curtains): a medium range hall `span` squares
     long in all, the squares past its own length shared between the kitchen's end (the larger half) and the great hall */
  if (span && brief.size !== "large" && span > Wh + 5) { const extra = span - Wh - 5, k = chamber ? Math.min(5, Math.ceil(extra / 2)) : Math.ceil(extra / 2); parts[1].w += k; parts[0].w += extra - k;
    /* (0.16.0: a keep castle's range runs the ward's whole width between its thicker towers: over nine squares of kitchen the pantry parts into a pantry and a buttery, the buttery by the hall) */
    if (chamber && parts[1].w > 9) { const w = parts[1].w, b = Math.floor(w / 2), low = lowEnd === "e"; parts[1].rows = [[pantry, 0, 3, low ? b : 0, w - b], [{ purpose: "store", kit: "buttery", zone: "service", label: "the buttery" }, 0, 3, low ? 0 : w - b, b], [kitchen, 3, 5]]; } }
  /* (castles part 4, slice G: a great castle's hall range wall to wall in its inner ward, the squares past its own length the great hall's) */
  if (span && brief.size === "large" && span > Wh + 12) parts[0].w += span - Wh - 12;
  /* castles part 4, slice F (the keep castle): a chamber block `chamber` squares long at the high end, the hall range's whole depth, the
     lord's chamber on the ground, entered from the great hall's high end (the keep's kit `lordchamber`) */
  /* (castles part 4, slice H, ledger L37-2: the keep holds the lord's chamber, so this one is the steward's, at grand the guest chamber; slice J, L39-6:
     the label short, as door labels reuse it; where it stands is the plan's to show) */
  if (chamber) parts.unshift({ w: chamber, rows: [[{ purpose: "bedroom", kit: "lordchamber", zone: "private", label: brief.means === "grand" ? "the guest chamber" : "the steward's chamber" }, 0, D]] });
  const W = parts.reduce((a, q) => a + q.w, 0), made = new Map();
  let x = lowEnd === "e" ? X0 : X0 + W;
  for (const q of parts) { const x0 = lowEnd === "e" ? x : x - q.w; for (const [e, y, h, dx = 0, w = q.w] of q.rows) made.set(e, mk(e, x0 + dx, Y0 + y, w, h)); x = lowEnd === "e" ? x + q.w : x - q.w; }
  const G = made.get(great), arches = [], lowX = lowEnd === "e" ? G.x + G.w : G.x;
  let door;
  if (screens) {
    const S = made.get(screens), P = made.get(passage), across = lowEnd === "e" ? S.x + S.w : S.x;
    for (const t of [Y0 + 2, Y0 + 5]) arches.push({ o: "v", l: lowX, t, n: 1, room: G, pair: `screen-${t - Y0}`, label: "a doorway in the carved wooden screen, open into the great hall" });
    arches.push({ o: "v", l: across, t: P.y, n: 2, room: P, pair: "kitchen-passage-arch", label: "the archway from the screens passage into the passage to the kitchen" });
    door = { l: Y0 + D, t: S.x + (lowEnd === "e" ? 0 : 1), room: S, label: "the hall's great door, into the screens passage" };
  } else door = { l: Y0 + D, t: lowEnd === "e" ? G.x + G.w - 2 : G.x + 1, room: G, label: "the hall's great door, at the low end of the hall" };
  G.axis = "dais";   /* 0.12.0: the line down the hall to the dais (surroundings.mjs) */
  return { W, D, great: G, arches, door, low: lowEnd };
}
/** The great hall's own pieces (castles part 2, slice B), placed by the shell (`keep`), standing for the furnishing's steps of those ids: the
    dais across the high end with the high table on it, its chairs behind it facing down the hall; two long tables down the room, a
    bench along each side, clear of the hearth's floor on the front wall. */
function hallPieces(hall, brief) {
  const G = hall.great, hi = hall.low === "e" ? "w" : "e", grand = brief.means === "grand", out = [];
  const X = (dx, w) => r3b(hi === "w" ? G.x + dx : G.x + G.w - dx - w);
  const P = (id, kind, label, dx, y, w, h, z, color, extra = {}) => out.push({ id, kind, label, x: X(dx, w), y: r3b(G.y + y), w: r3b(w), h: r3b(h), z, color, keep: true, ...extra });
  /* (the chairs start half a square in from the table's end, so a token stands behind it there) */
  const n = brief.size === "large" ? 5 : 3, th = n + 1, a = Math.round((G.h - th) / 2);   /* (a chair a square, so no square behind the table is shut in between two chairs) */
  P("dais", "dais", `the dais across the high end of the hall, a step up of ${grand && !["abandoned", "crumbling", "fallen"].includes(brief.condition) ? "polished" : "worn"} stone`, 0, 1, 2.2, G.h - 2, 0.6, "#8a847a");
  P("high-table", "table", `the high table on the dais, ${grand ? "laid with a white cloth, silver cups and candlesticks" : "laid with pewter cups and a candlestick"}, its carved chairs behind it facing down the hall`, 1, a, 1, th, 3, "#7a5434", { surface: grand ? "a white cloth, silver cups and candlesticks" : "pewter cups and a candlestick", face: hi === "w" ? "e" : "w" });
  for (let i = 0; i < n; i++) P(`high-chair-${i + 1}`, "chair", i === Math.floor(n / 2) ? "the lord's great carved chair at the high table" : "a carved chair at the high table", 0.15, a + 1.175 + i, 0.65, 0.65, 3.5, "#6a3e2a", { part: "high-table", face: hi === "w" ? "e" : "w" });
  /* (the front strip's bench ends a square short of the hearth's floor, so a token reaches the fire along the front wall) */
  const len = G.w - 5, x0 = 3.2;
  for (const [k, ty] of [[1, 1.7], [2, 4.35]]) {
    P(`long-table-${k}`, "table", "a long trestle table down the hall", x0, ty, len, 1.1, 2.5, "#8a5e38", { surface: k === 1 ? "trenchers, a loaf and mugs" : "a jug, mugs and a platter" });
    P(`long-table-${k}-bench-1`, "tablebench", "a long bench at the table", x0 + 0.2, ty - 0.55, len - 0.4, 0.45, 1.8, "#8a5e38", { part: `long-table-${k}` });
    P(`long-table-${k}-bench-2`, "tablebench", "a long bench at the table", x0 + 0.2, ty + 1.2, len - 0.4, 0.45, 1.8, "#8a5e38", { part: `long-table-${k}` });   /* (ends at 6.0: the fire's floor is the row below) */
  }
  return out;
}

/* ---------- 2. walls from the rooms ---------- */
/** Every room edge as wall runs: a unit edge between two rooms is inside wall, a room's edge with nothing beyond is outside wall;
    touching edges of one kind on one line are joined into one run. */
export function wallsOf(rooms) {
  const at = (x, y) => rooms.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  const edges = new Map();   /* "h,y,x" or "v,x,y" -> kind */
  for (const r of rooms) {
    for (let x = r.x; x < r.x + r.w; x++) for (const [y, oy] of [[r.y, r.y - 1], [r.y + r.h, r.y + r.h]]) edges.set(`h,${y},${x}`, at(x, oy) ? "inner" : "outer");
    for (let y = r.y; y < r.y + r.h; y++) for (const [x, ox] of [[r.x, r.x - 1], [r.x + r.w, r.x + r.w]]) edges.set(`v,${x},${y}`, at(ox, y) ? "inner" : "outer");
  }
  const runs = [], keys = [...edges.keys()].map(k => k.split(",")).map(([o, l, t]) => ({ o, l: +l, t: +t, kind: edges.get(`${o},${l},${t}`) }))
    .sort((a, b) => a.o.localeCompare(b.o) || a.l - b.l || a.t - b.t);
  for (const e of keys) {
    const last = runs[runs.length - 1];
    if (last && last.o === e.o && last.l === e.l && last.kind === e.kind && last.t1 === e.t) last.t1 = e.t + 1;
    else runs.push({ o: e.o, l: e.l, t0: e.t, t1: e.t + 1, kind: e.kind });
  }
  return runs.map(r => (r.o === "h" ? { a: [r.t0, r.l], b: [r.t1, r.l], kind: r.kind } : { a: [r.l, r.t0], b: [r.l, r.t1], kind: r.kind }));
}

/* ---------- 3. doors and windows ---------- */
/** The squares on both sides of a one-square opening from `a` to `b`. */
const sqOf = o => (o.a[1] === o.b[1] ? [`${Math.min(o.a[0], o.b[0])},${o.a[1] - 1}`, `${Math.min(o.a[0], o.b[0])},${o.a[1]}`] : [`${o.a[0] - 1},${Math.min(o.a[1], o.b[1])}`, `${o.a[0]},${Math.min(o.a[1], o.b[1])}`]);
const ptKey = p => `${p[0]},${p[1]}`;
/** One square of opening on a line: horizontal (`h`, at y = l, from x = t) or vertical. */
const unit = (o, l, t) => (o === "h" ? { a: [t, l], b: [t + 1, l] } : { a: [l, t], b: [l, t + 1] });

/** A room's four sides as lines: { side, o, l, t0, t1, outside } (n s w e; n is up the map, the back; s is the front). */
function sidesOf(r, rooms) {
  const out = (o, l, t0, t1, beyond) => { for (let t = t0; t < t1; t++) if (rooms.some(q => q !== r && beyond(t, q))) return false; return true; };
  const inR = (q, x, y) => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h;
  const whole = [
    { side: "n", o: "h", l: r.y, t0: r.x, t1: r.x + r.w, outside: out("h", r.y, r.x, r.x + r.w, (t, q) => inR(q, t, r.y - 1)), at: (t, q) => inR(q, t, r.y - 1) },
    { side: "s", o: "h", l: r.y + r.h, t0: r.x, t1: r.x + r.w, outside: out("h", r.y + r.h, r.x, r.x + r.w, (t, q) => inR(q, t, r.y + r.h)), at: (t, q) => inR(q, t, r.y + r.h) },
    { side: "w", o: "v", l: r.x, t0: r.y, t1: r.y + r.h, outside: out("v", r.x, r.y, r.y + r.h, (t, q) => inR(q, r.x - 1, t)), at: (t, q) => inR(q, r.x - 1, t) },
    { side: "e", o: "v", l: r.x + r.w, t0: r.y, t1: r.y + r.h, outside: out("v", r.x + r.w, r.y, r.y + r.h, (t, q) => inR(q, r.x + r.w, t)), at: (t, q) => inR(q, r.x + r.w, t) }
  ];
  /* Fable review 2 (a large nave's side walls past its chapels had no windows): a side partly against another room also gives its outside
     runs of three squares or more, each as an outside side of its own */
  const runs = [];
  for (const s of whole.filter(x => !x.outside)) {
    let t0 = null;
    for (let t = s.t0; t <= s.t1; t++) {
      const free = t < s.t1 && !rooms.some(q => q !== r && s.at(t, q));
      if (free && t0 == null) t0 = t;
      if (!free && t0 != null) { if (t - t0 >= 3) runs.push({ side: s.side, o: s.o, l: s.l, t0, t1: t, outside: true, part: true }); t0 = null; }
    }
  }
  return [...whole.map(({ at, ...x }) => x), ...runs];
}
/** The stretch of wall two rooms share: { o, l, t0, t1 } or null. */
function shared(a, b) {
  for (const [p, q] of [[a, b], [b, a]]) {
    if (p.y + p.h === q.y) { const t0 = Math.max(p.x, q.x), t1 = Math.min(p.x + p.w, q.x + q.w); if (t1 - t0 >= 1) return { o: "h", l: q.y, t0, t1 }; }
    if (p.x + p.w === q.x) { const t0 = Math.max(p.y, q.y), t1 = Math.min(p.y + p.h, q.y + q.h); if (t1 - t0 >= 1) return { o: "v", l: q.x, t0, t1 }; }
  }
  return null;
}

class Openings {
  constructor() { this.list = []; this.squares = new Set(); this.ends = new Map(); this.reserved = []; }
  /** Whether `n` leaves from t on a line are free: no square shared with another door's, no touching another door end to end, not reserved. */
  free(o, l, t, n, kind) {
    for (let k = 0; k < n; k++) {
      const u = unit(o, l, t + k);
      if (kind === "door" && sqOf(u).some(s => this.squares.has(s))) return false;
      if (this.list.some(x => ptKey(x.a) === ptKey(u.a) && ptKey(x.b) === ptKey(u.b))) return false;
      if (this.reserved.some(z => z.o === o && z.l === l && t + k + 1 > z.t0 && t + k < z.t1)) return false;
    }
    /* doors keep a gap from every other opening on the line; a window may stand next to a window (a shop front), never next to a door */
    const a = ptKey(unit(o, l, t).a), b = ptKey(unit(o, l, t + n - 1).b);
    /* 0.8.0 (Fable review 1): nor a window against a window, except a shop front's (`pairOk`): a square of wall between any two */
    for (const p of [a, b]) { const ks = this.ends.get(p) ?? []; if (ks.includes("door") || (kind === "door" && ks.length) || (kind === "window" && ks.includes("window") && !this.pairOk)) return false; }
    return true;
  }
  add(o, l, t, n, props) {
    for (let k = 0; k < n; k++) {
      const u = unit(o, l, t + k), op = { kind: props.kind, ...u, ...props }; this.list.push(op);
      if (props.kind === "door") for (const s of sqOf(u)) this.squares.add(s);
      for (const p of [u.a, u.b]) { const ks = this.ends.get(ptKey(p)) ?? []; ks.push(props.kind); this.ends.set(ptKey(p), ks); }
    }
  }
}

/** The best free place for `n` leaves on a stretch [t0, t1): at least one square from each end where it can be, nearest to `aim` (0 the start,
    0.5 the middle, 1 the end of the stretch). Returns t or null. */
function spot(ops, o, l, t0, t1, n, aim, kind, rand) {
  const tries = [];
  for (let t = t0; t + n <= t1; t++) {
    const fromEnd = Math.min(t - t0, t1 - (t + n));
    if (fromEnd < 1 && t1 - t0 >= n + 2) continue;   /* a square from the corner where the wall is long enough */
    if (!ops.free(o, l, t, n, kind)) continue;
    tries.push({ t, s: Math.abs(t + n / 2 - (t0 + (t1 - t0) * aim)) + rand() * 0.3 });
  }
  tries.sort((a, b) => a.s - b.s);
  return tries.length ? tries[0].t : null;
}

/* who may open into whom: a room's way in comes from one of these zones, best first (design: "Doors by privacy") */
const PARENTS = { corridor: ["public", "corridor"], public: ["corridor", "public"], service: ["corridor", "service", "public"], private: ["corridor", "service", "public"] };

/** Lays out a brief as a shell: { schema, id, name, kind, condition, cols, rows, yard, brief, floors: [one floor with rooms, walls,
    openings, no pieces yet] }. Throws in plain words when no layout fits (never expected: the unit tests try every brief). */
export function shellFromBrief(input) {
  const brief = normalBrief(input);
  if (OPEN[brief.kind]) return campPlace(brief);
  if (POSTS[brief.kind]) return postPlace(brief, { rooms: ROOMS });
  if (kindDef(brief.kind).crypt) return Object.assign(cryptShell(brief), cryptNames(brief));
  /* 0.8.0: a site: each building laid out and furnished on its own (as a lone building is), then set down in one yard (site.mjs) */
  /* 0.9.0: a castle: its buildings built as a site's, set down inside the curtain wall (castle.mjs) */
  /* keeps: the tower house and its yard (keep.mjs), furnished there */
  if (kindDef(brief.kind).ground) return groundFromBrief(brief, groundNames(brief));
  if (kindDef(brief.kind).keep) return keepShell(brief, { words: keepNames(brief) });
  if (kindDef(brief.kind).castle) return castleShell(brief, { words: castleNames(brief),
    buildOne: b => carryChimneys(furnish(shellFromBrief({ ...b, inSite: true }), { seed: b.seed })) });
  if (kindDef(brief.kind).site && !input.alone) return siteShell(brief, { words: siteNames(brief), ruin: !!CONDITIONS[brief.condition].ruin,
    buildOne: b => { const one = carryChimneys(furnish(shellFromBrief({ ...b, inSite: true }), { seed: b.seed })); return one; } });
  const rand = rng(hashOf(`${brief.kind}|${brief.size}|${brief.means}|${brief.seed}`));
  const B0 = kindDef(brief.kind), per = v => (v && typeof v === "object" && !Array.isArray(v) ? v[brief.size] : v);
  const R = B0.layout === "ranges" ? null : roomList(brief, rand, input.keep), X0 = YARD, Y0 = YARD;
  const rooms = [], ids = {};
  const mk = (r, x, y, w, h) => { const id = `${r.purpose}${r.nth > 1 ? `-${r.nth}` : ""}`; ids[id] = true;
    const q = { id, purpose: r.purpose, ...(r.kit ? { kit: r.kit } : {}), zone: r.zone, label: r.label, x, y, w, h, floor: ROOMS[r.purpose].floor, double: r.double, ...r.facts }; rooms.push(q); return q; };
  let W, D, temple = null, hall = null, home = null, millRanges = null;
  if (B0.layout === "ranges") {
    /* 0.18.0: a home as ranges one room deep: see ranges.mjs `homePlan` */
    home = GREAT.has(brief.kind) ? greatPlan(brief, rand) : TRADES.has(brief.kind) ? tradePlan(brief, rand) : homePlan(brief, rand); W = home.W; D = home.D; home.room = new Map();
    for (const r of home.rooms) { const Q = ROOMS[r.purpose];
      home.room.set(r, mk({ purpose: r.purpose, kit: r.kit, nth: r.nth, zone: r.zone ?? Q.zone, label: r.label ?? Q.label.replace(/^the /, `the ${r.nth > 1 ? ORD[r.nth] : ""}`), facts: { ...(r.best ? { best: true } : {}), ...(r.partOut ? { partOut: true } : {}), ...(r.span ? { span: r.span } : {}), ...(r.floor ? { floor: r.floor } : {}) }, ...(r.double ? { double: true } : {}) }, X0 + r.x, Y0 + r.y, r.w, r.h)); }
  } else if (B0.layout === "temple") {
    /* 0.8.0 (Fable review 1): a temple on one axis, not strips: see `templeLayout` */
    temple = templeLayout(R, brief, rand, mk, X0, Y0, !!input.chapel); if (!temple) throw new Error(`No layout fits a ${brief.size} ${B0.words[brief.means]}.`);
    W = temple.W; D = temple.D;
  } else if (B0.layout === "hall") {
    /* castles part 2 (slice B): a castle's hall on one axis, its kitchen at the low end: see `hallLayout` */
    hall = hallLayout(R, brief, mk, X0, Y0, input.lowEnd === "w" ? "w" : "e", input.span, input.chamber); W = hall.W; D = hall.D;
  } else if (B0.layout === "mill") {
    /* 0.19.0: a watermill as one range end on to the road, a windmill as a tower with its store beside it */
    ({ W, D, ranges: millRanges } = millLayout(R, mk, X0, Y0, brief.power === "wind"));
  } else {
    const fp = footprint(R, rand);
    if (!fp) throw new Error(`No layout fits a ${brief.size} ${B0.words[brief.means]}.`);
    const hallD = R.hall ? 2 : 0; W = fp.W; D = fp.d1 + fp.d2 + hallD;
    /* the back strip at the top of the map, the hallway, the front strip along the bottom (the approach) */
    const put = (list, ws, y, d, x = X0) => { list.forEach((r, i) => { mk(r, x, y, ws[i], d); x += ws[i]; }); };
    if (R.grouped) { let x = X0; R.back.forEach((g, i) => { put(g, fp.w2[i], Y0, fp.d2, x); x += fp.w1[i]; }); } else put(R.back, fp.w2, Y0, fp.d2);
    if (R.hall) rooms.push({ id: "hallway", purpose: "corridor", zone: "corridor", label: ROOMS.corridor.label, x: X0, y: Y0 + fp.d2, w: fp.W, h: 2, floor: "planks" });
    put(R.front, fp.w1, Y0 + fp.d2 + hallD, fp.d1);
    /* 0.16.0: a small fort's keep (castle.mjs, `lockup`): its strong room two squares wide between the two stores, the keep wider by as much */
    if (input.lockup) { const [a, b] = rooms.filter(r => r.y === Y0), guard = rooms.find(r => r.y !== Y0), q = mk({ purpose: "cell", kit: "cell", nth: 1, zone: ROOMS.cell.zone, label: LOCKUP }, b.x, Y0, 2, b.h);
      q.id = "lockup"; b.x += 2; guard.w += 2; W += 2; }
  }
  const walls = wallsOf(rooms), ops = new Openings();
  const sides = new Map(rooms.map(r => [r, sidesOf(r, rooms)]));
  const outer = r => sides.get(r).filter(s => s.outside);

  /* the fire's wall first (design: hearth, forge or oven walls before windows): an outside wall, the back or a side before the front, its
     middle kept clear of windows and doors so the furnishing finds it free */
  /* Fable review 3: a kitchen in an inn's or manor's front strip (its back and one side walled by other rooms) has its hearth on the front
     wall, leaving the side wall for its door out to the yard */
  /* 0.18.0: a home's shared stack, its stair and its ladder keep their walls clear, and the doors its plan fixed go in first */
  const heated = new Set();
  if (home) {
    if (home.stack) { const y = Y0 + home.stack.y; ops.reserved.push({ o: "v", l: X0 + home.stack.x, t0: Math.floor(y - 1.3), t1: Math.ceil(y + 1.3) }); for (const r of [home.stack.a, home.stack.b].filter(Boolean)) heated.add(home.room.get(r));
      /* and the front and back walls beside the fires: no window behind a chimney breast, no door before one */
      const M = home.ranges[0]; for (const l of [M.y, M.y + M.h]) if (Math.abs(l - home.stack.y) < 3) ops.reserved.push({ o: "h", l: Y0 + l, t0: X0 + home.stack.x - 2, t1: X0 + home.stack.x + 2 }); }
    const f = home.f; if (f) { const c = (f.o === "h" ? Y0 : X0) + f.c, t = (f.o === "h" ? X0 : Y0) + f.t0; for (const l of [c, c + 1]) ops.reserved.push({ o: f.o, l, t0: t - (f.dir > 0 ? 1 : 0), t1: t + 3 + (f.dir < 0 ? 1 : 0) }); }
  }
  if (home?.great) for (const z of home.fires) ops.reserved.push({ o: z.o, l: (z.o === "h" ? Y0 : X0) + z.l, t0: (z.o === "h" ? X0 : Y0) + z.t0, t1: (z.o === "h" ? X0 : Y0) + z.t1, room: home.room.get(z.r).id });
  const road = home?.road ?? "s";   /* (0.19.0: the side of a plan that ends up on the road once it is turned) */
  const front = r => r.purpose === "kitchen" && B0.entry && !outer(r).some(x => x.side === "n") && outer(r).some(x => x.side === "s");
  for (const r of rooms) {
    /* Fable review 8 (a grand inn's private dining room with every outside square a window, and no fireplace): `fire`, a fire's wall kept
       free like `hearth`'s, without moving the room in its strip */
    const hw = ROOMS[r.purpose].hearth ?? ROOMS[r.purpose].fire; if (!hw || heated.has(r) || home?.great) continue;
    /* one number drawn per side before sorting, so the sort takes the same numbers from the layout's stream in every browser (review) */
    const need = Math.ceil(hw) + (front(r) ? 1 : 2), cand = outer(r).filter(s => s.t1 - s.t0 >= need + 1).map(s => ({ ...s, tie: rand() }))
      .sort((a, b) => (front(r) ? (b.side === "s") - (a.side === "s") : (a.side === road) - (b.side === road)) || (b.t1 - b.t0) - (a.t1 - a.t0) || a.tie - b.tie);
    /* Fable review 9 (a small manor's study with its fire on the garden wall, and no garden door): a garden room's fire off its north wall */
    if (!ROOMS[r.purpose].hearth && B0.garden?.includes(r.purpose)) cand.sort((a, b) => (a.side === "n") - (b.side === "n"));
    /* castles part 2 (slice B): a kind that says which wall a room's fire takes (a castle hall's: its front, never the curtain's) */
    /* 0.18.0: a two-room cottage's fire and its stack stand at its gable end */
    const want = home?.form === "cottage" ? ["w", "e"] : home?.fireAhead && r.purpose === "kitchen" ? ["n"]   /* (a store at its end: the fire on the far side leaves the front passage's to its own door, one passage for both) */
      : B0.fireSide?.[r.purpose], s = (want ? cand.filter(x => want.includes(x.side)) : cand)[0]; if (!s) continue;
    const mid = home?.trade && r.purpose === "smithy" && s.t1 - s.t0 === 8 ? s.t1 - need / 2 - 0.5 : (s.t0 + s.t1) / 2, t0 = Math.floor(mid - need / 2);   /* (0.19.0: in a front of eight the wide door takes the first squares, the forge the last) */
    ops.reserved.push({ o: s.o, l: s.l, t0, t1: t0 + need, room: r.id });
  }

  /* front doors: each public room opens to the outside, on the front wall where it has one; a shop or smithy by a pair of leaves.
     0.8.0 (Fable review 1): a kind with one principal entrance (`entry`: an inn's common room, a manor's great hall or entrance hall, a
     temple's nave, a tower's guardroom) has that one front door only; its other rooms open off it or the hallway */
  const entry = per(B0.entry);
  /* 0.20.0: a great house's plan says where each of its outside doors stands */
  if (home?.great) { for (const r of rooms) r.reached = true;
    for (const { r, o, l, t, n = 1, kind = "door", label, gate, ...more } of home.outs) ops.add(o, (o === "v" ? X0 : Y0) + l, (o === "v" ? Y0 : X0) + t, n, { kind, label, ...more, ...(gate ? { gate: true } : {}), ...(n > 1 ? { pair: `${home.room.get(r).id}-gate` } : {}) }); }
  /* castles part 2 (slice B): a hall's great door where `hallLayout` puts it, at the low end of the front */
  if (hall) { ops.add("h", hall.door.l, hall.door.t, 1, { kind: "door", front: true, label: hall.door.label }); hall.door.room.reached = true; }
  /* (0.19.0: a trade's home has its one front door, at the main room: a rich parlour opened on the yard by a second, four squares from the first) */
  const endOn = home?.form === "gable", aside = r => home?.trade && r.purpose === "smithy";
  const parlour = q => home?.trade && q.purpose === "parlour" && rooms.some(o => o.purpose === "living" && o.zone === "public");
  for (const r of rooms.filter(q => (entry ? q.purpose === entry : q.zone === "public") && !parlour(q) && !q.reached)) {
    const n = r.double ? 2 : 1, cand = outer(r).sort((a, b) => (b.side === road) - (a.side === road) || (b.side === "s") - (a.side === "s") || (b.t1 - b.t0) - (a.t1 - a.t0));
    for (const s of cand) {
      const t = spot(ops, s.o, s.l, s.t0, s.t1, n, r.double ? (endOn || (r.purpose === "shop" && s.t1 - s.t0 <= 6) || (aside(r) && s.t1 - s.t0 > 6) ? 0.2 : 0.5) : 0.3 + rand() * 0.4, "door", rand); if (t == null) continue;   /* (a gable end six wide: the leaves to one side, a window beside them; a smithy's too, so the forge at the middle of the back wall stands clear of the door's line) */
      const home = r.purpose === "living" && rooms.some(q => q.purpose !== "living" && q.zone === "public");
      const label = r.double ? `the ${r.purpose === "shop" ? "shop" : r.purpose === "nave" ? (brief.kind === "chapel" ? "chapel" : "temple") : r.purpose === "millroom" ? "mill" : "smithy"}'s double front door` : home ? "the home's front door" : "the front door";
      ops.add(s.o, s.l, t, n, { kind: "door", front: true, label, ...(n > 1 ? { pair: `${r.id}-front` } : {}) });
      r.reached = true; break;
    }
  }
  /* inside doors: each room not yet reached opens off the best reached room its zone allows (never off a dead end), widest shared wall first */
  const door = (a, b) => {
    const sh = shared(a, b); if (!sh) return false;
    const deadEnd = ROOMS[b.purpose].dead || ROOMS[a.purpose].dead;
    /* off a shop floor, the door to the back keeps to the end away from the floor's middle, where the counter and the shopkeeper's stool
       stand against the back wall; into a dead end, near one end so the bed or the shelves get the long wall */
    const shopFloor = [a, b].find(q => q.purpose === "shop"), mid = shopFloor && (sh.o === "h" ? shopFloor.x + shopFloor.w / 2 : shopFloor.y + shopFloor.h / 2);
    const aim = shopFloor ? ((sh.t0 + sh.t1) / 2 < mid ? 0 : 1) : deadEnd ? (rand() < 0.5 ? 0.15 : 0.85) : 0.5;
    const t = spot(ops, sh.o, sh.l, sh.t0, sh.t1, 1, aim, "door", rand); if (t == null) return false;
    ops.add(sh.o, sh.l, t, 1, { kind: "door", label: `the door between ${a.label.replace(/ \(.*\)$/, "")} and ${b.label.replace(/ \(.*\)$/, "")}` });
    linked.add(`${a.id}|${b.id}`); linked.add(`${b.id}|${a.id}`);
    return true;
  };
  const linked = new Set();
  /* 0.18.0: hands who sleep under the farmhouse's roof have a door of their own to the yard */
  if (home) for (const q of home.rooms.filter(q => q.own)) { const r = home.room.get(q); for (const s of outer(r).filter(s => s.side !== "s")) { const t = spot(ops, s.o, s.l, s.t0, s.t1, 1, 0.5, "door", rand); if (t == null) continue; ops.add(s.o, s.l, t, 1, { kind: "door", label: "the farmhands' own door" }); r.reached = true; break; } }
  if (home) for (const q of home.doors) { const a = home.room.get(q.a), b = home.room.get(q.b), bare = r => r.label.replace(/ \(.*\)$/, "");
    ops.add(q.o, (q.o === "v" ? X0 : Y0) + q.l, (q.o === "v" ? Y0 : X0) + q.t, q.n ?? 1, { kind: q.kind ?? "door", ...(q.arch ? { arch: true } : {}), ...(q.n > 1 ? { pair: `${a.id}-${b.id}` } : {}), label: q.label ?? `the door between ${bare(a)} and ${bare(b)}`, ...(q.serve ? { serve: true } : {}) });
    linked.add(`${a.id}|${b.id}`); linked.add(`${b.id}|${a.id}`); a.reached = b.reached = true; }
  /* 0.8.0: a temple's chancel arch and its side chapels' arches, open to the nave (`templeLayout`) */
  for (const a of [...(temple?.arches ?? []), ...(hall?.arches ?? [])]) { ops.add(a.o, a.l, a.t, a.n, { kind: "gap", arch: true, pair: a.pair, label: a.label }); a.room.reached = true; }
  /* Fable review 2 (guests sent through the service hallway): an entrance hall opens straight into each public room beside it (the great
     hall, the dining room) */
  const hallIn = !home?.great && rooms.find(q => q.purpose === "entrance");
  if (hallIn) for (const q of rooms.filter(q => q.zone === "public" && shared(hallIn, q))) if (door(hallIn, q)) q.reached = true;
  /* 0.8.0 (Fable review 1): the kitchen opens straight into the room it serves (an inn's common room, by the bar; a manor's dining room
     or great hall), marked `serve` so the furnishing sets the bar beside it */
  const serveTo = !home?.great && rooms.find(q => q.purpose === per(B0.serve)), kitchen = rooms.find(q => q.purpose === "kitchen");
  if (serveTo && kitchen && shared(serveTo, kitchen) && door(serveTo, kitchen)) { ops.list[ops.list.length - 1].serve = true; kitchen.reached = true; }
  for (let round = 0; round < rooms.length + 2; round++) {
    let moved = false;
    for (const zone of ["corridor", "public", "service", "private"]) for (const r of rooms.filter(q => q.zone === zone && !q.reached)) {
      const from = rooms.filter(q => q.reached && !ROOMS[q.purpose].dead && shared(q, r))
        .sort((a, b) => PARENTS[zone].indexOf(a.zone) - PARENTS[zone].indexOf(b.zone) || (shared(b, r).t1 - shared(b, r).t0) - (shared(a, r).t1 - shared(a, r).t0));
      for (const q of from) if (PARENTS[zone].includes(q.zone) && door(q, r)) { r.reached = true; moved = true; break; }
    }
    if (!moved) break;
  }
  /* two public rooms side by side (the smithy and the smith's home) also share a door, as the 0.1.1 smithy does */
  const pubs = home?.great ? [] : rooms.filter(q => q.zone === "public");
  for (let i = 0; i < pubs.length; i++) for (let j = i + 1; j < pubs.length; j++) if (shared(pubs[i], pubs[j]) && !linked.has(`${pubs[i].id}|${pubs[j].id}`)) door(pubs[i], pubs[j]);
  /* Fable review 3: the service ways. A dining room not beside the kitchen opens off the service hallway (the food doesn't go round through
     the halls); a kitchen opens onto the hallway too, where its stores open; an inn's hallway has a yard door at an end (to the stable and
     the privy); the priest has his own door out (to his well and privy) */
  const hallway = home?.great ? null : rooms.find(q => q.purpose === "corridor");
  for (const [a, b] of [[rooms.find(q => q.purpose === "dining" && !shared(q, kitchen ?? {})), hallway], [kitchen, hallway]])
    if (a && b && shared(a, b) && !linked.has(`${a.id}|${b.id}`)) door(b, a);
  /* Fable review 5 (the priest's door in the middle of his only free wall left no room for a window): toward one end of the wall */
  const outDoor = (r, label, ends, aim = 0.5) => { for (const sd of outer(r).filter(x => (ends ? x.side === "w" || x.side === "e" : x.side !== "s"))) {
    const t = spot(ops, sd.o, sd.l, sd.t0, sd.t1, 1, aim, "door", rand); if (t == null) continue; ops.add(sd.o, sd.l, t, 1, { kind: "door", label }); return true; } return false; };
  if (B0.site && brief.kind === "inn" && hallway) outDoor(hallway, "the yard door at the end of the hallway", true);
  /* Fable review 7 (a small inn has no hallway: its guests went out through the kitchen or round the back): a yard door in the common
     room's side wall */
  else if (!home && B0.site && brief.kind === "inn") { const cr = rooms.find(q => q.purpose === "commonroom"); if (cr) outDoor(cr, "the yard door from the common room", true, 0.25); }
  const priest = rooms.find(q => q.purpose === "priestroom"); if (priest) outDoor(priest, `the ${brief.kind === "chapel" ? "keeper" : "priest"}'s own door out`, false, 0.15);
  if (brief.kind === "chapel") { const v = rooms.find(q => q.purpose === "vestry"); if (v) outDoor(v, "the vestry's own door out", false, 0.2); }
  for (const o of ops.list.filter(o => o.kind === "door" && (o.label ?? "").includes(LOCKUP))) Object.assign(o, { locked: true, label: LOCKUP_DOOR });
  /* a second way in for three rooms or more (design rule 5): the back door from a store or kitchen to the yard, on the back or a side wall */
  /* 0.8.0 (Fable review 1): from the kitchen first (the cook's door to the woodpile and the well), and none from a guard tower (one door) */
  const real = rooms.filter(r => r.purpose !== "corridor" && r.purpose !== "entrance");
  if ((real.length >= 3 || home) && B0.backDoor !== false && !home?.great) {
    /* (0.18.0: a home whose wing and lean-to stand round its kitchen goes out behind from the main room, across from the front door. 0.19.0: a trade's goes out through its lean-to store
       first: its main room has its own door to the yard already, and two stood side by side) */
    const pref = home?.trade ? ["kitchen", "store", "living", "smithy", "shop"] : home ? ["kitchen", "living", "dairy", "store"] : ["kitchen", "dairy", "store", "living", "corridor", "vestry", "priestroom"], cands = rooms.filter(r => pref.includes(r.purpose) && (home || r.zone !== "public")).sort((a, b) => pref.indexOf(a.purpose) - pref.indexOf(b.purpose));
    let done = false;
    /* Fable review 2: a kitchen with no back or side wall free (an inn's, in the front strip) has its door at the far end of the front wall,
       a side door to the yard, before any store's */
    const doorSides = r => home?.turned ? outer(r).filter(s => home.trade ? s.side !== home.road : s.side !== "s" || home.fireAhead).sort((a, b) => ("we".includes(b.side) - "we".includes(a.side)) || (b.side === "s") - (a.side === "s"))   /* (an end-on home: out of its back gable, else into the passage its front door has) */
      : B0.backFrom ? outer(r).filter(s => B0.backFrom.includes(s.side)) : [...outer(r).filter(s => s.side !== "s").sort((a, b) => (b.side === "n") - (a.side === "n")), ...(r.purpose === "kitchen" && B0.entry && !home ? outer(r).filter(s => s.side === "s") : [])];
    for (const r of cands) { for (const s of doorSides(r)) {
      /* (0.19.0, Fable review 8: the main room's back door a square from the home's front door, in one wall: the workshop's yard door instead) */
      if (home?.trade && r.purpose === "living" && ops.list.some(o => o.front && !o.pair && (s.o === "h" ? o.a[1] === s.l && o.b[1] === s.l && o.a[0] >= s.t0 && o.b[0] <= s.t1 : o.a[0] === s.l && o.b[0] === s.l && o.a[1] >= s.t0 && o.b[1] <= s.t1))) continue;
      /* a kitchen's back door keeps to one end of its wall, leaving the middle to the cooking hearth */
      const t = spot(ops, s.o, s.l, s.t0, s.t1, 1, r.purpose === "kitchen" ? 0.15 : 0.5, "door", rand); if (t == null) continue;
      ops.add(s.o, s.l, t, 1, { kind: "door", label: `the back door from ${r.label.replace(/ \(.*\)$/, "")}` }); done = true; break; } if (done) break; }
  }
  /* 0.18.0: a home's kitchen shut in by its loft's ladder and its dairy goes out through that, or through its lean-to store */
  if (home && !home.great) { const k = rooms.find(q => q.purpose === "kitchen"), dy = rooms.find(q => ["dairy", "store"].includes(q.purpose) && k && shared(q, k)), out = q => ops.list.some(o => o.kind === "door" && outer(q).some(s => s.o === (o.a[1] === o.b[1] ? "h" : "v") && s.l === (s.o === "h" ? o.a[1] : o.a[0]) && Math.min(...(s.o === "h" ? [o.a[0], o.b[0]] : [o.a[1], o.b[1]])) >= s.t0 && Math.max(...(s.o === "h" ? [o.a[0], o.b[0]] : [o.a[1], o.b[1]])) <= s.t1));
    if (dy && !out(k) && !out(dy)) outDoor(dy, `${dy.label.replace(/ \(.*\)$/, "")}'s door to the yard`, false, 0.85); }
  /* 0.8.0 (Fable review 1): a manor's garden door, from the parlour (or the study, or the hall) out to the garden behind */
  if (B0.garden && !home?.great) for (const r of B0.garden.map(p => rooms.find(q => q.purpose === p)).filter(Boolean)) {
    const s = outer(r).find(x => x.side === "n"); if (!s) continue;
    const t = spot(ops, s.o, s.l, s.t0, s.t1, 1, 0.5, "door", rand); if (t == null) continue;
    ops.add(s.o, s.l, t, 1, { kind: "door", garden: true, label: `the garden door from ${r.label}` }); break;
  }
  /* windows last: one square each, outside walls only, never at a corner or a wall junction (the side's end squares), never in the fire's
     stretch or beside a door; spread evenly over the room's outside walls. A shop front gets two each side of its door. */
  const mul = MEANS[brief.means].windows;
  for (const r of rooms) {
    const rate = ROOMS[r.purpose].windows; if (!rate) continue;
    const area = r.w * r.h; let want = Math.max(home && area >= 40 && brief.means !== "humble" ? 3 : home && area >= 40 ? 2 : 0, rate >= 4 ? 2 : 1, ROOMS[r.purpose].minWindows ?? 0, Math.round(rate * mul * area / 100));   /* Fable review 3: a mill floor at least 3 */
    const ss = outer(r).filter(s => s.t1 - s.t0 >= 3);
    /* Fable review 4: a hallway's light is the window in its end wall (two squares wide, so the corner rule gives way) */
    if (r.purpose === "corridor" && !home?.great) { for (const s of outer(r).filter(s => s.t1 - s.t0 === 2)) for (const t of [s.t0, s.t0 + 1]) if (want > 0 && ops.free(s.o, s.l, t, 1, "window")) { ops.add(s.o, s.l, t, 1, { kind: "window" }); want--; } continue; }
    if (r.purpose === "shop") {   /* the shop front: windows on both sides of the double door */
      const s = ss.find(x => x.side === road);
      if (s) { const i = s.o === "h" ? 0 : 1, dt = ops.list.filter(o => o.front && o.pair === `${r.id}-front` && o.a[1 - i] === s.l && o.b[1 - i] === s.l).map(o => Math.min(o.a[i], o.b[i]));
        if (dt.length) { const lo = Math.min(...dt), hi = Math.max(...dt) + 1; ops.pairOk = true;
          for (const t of [lo - 3, lo - 2, hi + 1, hi + 2]) if (t > s.t0 && t + 1 < s.t1 && ops.free(s.o, s.l, t, 1, "window")) { ops.add(s.o, s.l, t, 1, { kind: "window" }); want--; }
          ops.pairOk = false; } }
    }
    const total = ss.reduce((a, s) => a + s.t1 - s.t0, 0);
    for (const s of ss.sort((a, b) => (b.t1 - b.t0) - (a.t1 - a.t0))) {
      if (want <= 0) break;
      let k = Math.min(want, Math.max(1, Math.round(want * (s.t1 - s.t0) / total)));
      const L = s.t1 - s.t0;
      for (let i = 1; i <= k && want > 0; i++) {
        const aim = s.t0 + Math.floor(i * L / (k + 1));
        /* the nearest free square to the even spot, inside the side's end squares */
        const order = [0, -1, 1, -2, 2].map(d => aim + d).filter(t => t > s.t0 && t + 1 < s.t1);
        const t = order.find(t => ops.free(s.o, s.l, t, 1, "window")); if (t == null) continue;
        ops.add(s.o, s.l, t, 1, { kind: "window" }); want--;
      }
    }
    /* still short (a side was mostly the fire's): the free square furthest from the other windows on any outside wall */
    for (let guard = 0; want > 0 && guard < 8; guard++) {
      const wins = ops.list.filter(o => o.kind === "window"), cands = [];
      for (const s of ss) for (let t = s.t0 + 1; t + 1 < s.t1; t++) if (ops.free(s.o, s.l, t, 1, "window")) {
        const u = unit(s.o, s.l, t), d = Math.min(99, ...wins.map(o => Math.hypot(o.a[0] - u.a[0], o.a[1] - u.a[1])));
        cands.push({ s, t, d });
      }
      const c = cands.sort((a, b) => b.d - a.d)[0]; if (!c || c.d < 2) break;
      ops.add(c.s.o, c.s.l, c.t, 1, { kind: "window" }); want--;
    }
    /* 0.19.0 (code review: a trade's main room with its fire, its front door and its back door on one short outside wall had no daylight): beside the fire, then */
    if (home?.trade && r.purpose === "living" && !ss.some(s => ops.list.some(o => o.kind === "window" && (s.o === "h" ? o.a[1] === s.l && o.b[1] === s.l && Math.min(o.a[0], o.b[0]) >= s.t0 && Math.max(o.a[0], o.b[0]) <= s.t1 : o.a[0] === s.l && o.b[0] === s.l && Math.min(o.a[1], o.b[1]) >= s.t0 && Math.max(o.a[1], o.b[1]) <= s.t1)))) {
      const kept = ops.reserved; ops.reserved = [];
      for (const s of ss) { const t = [...Array(s.t1 - s.t0 - 2)].map((_, i) => s.t0 + 1 + i).find(t => ops.free(s.o, s.l, t, 1, "window")); if (t != null) { ops.add(s.o, s.l, t, 1, { kind: "window" }); break; } }
      ops.reserved = kept; }
  }
  /* 0.8.0 (Fable review 1): a guard tower has no windows, only arrow slits, one in every face of every room that has an outside wall */
  if (B0.slits) { ops.list = ops.list.filter(o => o.kind !== "window"); for (const r of rooms) for (const s of outer(r)) {
    const t = spot(ops, s.o, s.l, s.t0, s.t1, 1, 0.5, "window", rand); if (t != null) ops.add(s.o, s.l, t, 1, { kind: "window", slit: true, label: "an arrow slit" }); } }
  /* a temple's pews either side of its middle aisle (`templeLayout`) */
  const pieces0 = hall ? hallPieces(hall, brief) : home ? [...stackPieces(home, new Map([...home.room].map(([r, q]) => [r, q.id])), X0, Y0), ...(home.great ? walkPosts(home, X0, Y0) : [])] : [], pillars = addPosts({ rooms, pieces: pieces0 });
  if (temple) pieces0.push(...templePews(temple.nave, temple.chapel, pillars, temple.short, brief.serves === "estate"));
  if (brief.kind === "chapel") { const n = temple.nave, v = rooms.find(q => q.purpose === "vestry"), west = v ? v.x < n.x : brief.seed % 4 < 2;   /* its one tall thing, beside the chancel arch */
    pieces0.push({ id: "nave-statue", kind: "statue", label: "a tall carved figure on a plinth", x: r3b(west ? n.x + 0.1 : n.x + n.w - 0.9), y: r3b(n.y + 0.1), w: 0.8, h: 0.8, z: 7, color: "#8a857c", face: "s", keep: true, group: "nave-side" }); for (const q of pieces0) if (q.kind === "pew" && q.x < n.x + 3 === west) q.group = "nave-side"; }
  for (const r of rooms) { delete r.reached; delete r.double; }
  const B = kindDef(brief.kind), cols = W + 2 * YARD, rows = D + 2 * YARD;
  /* the yard: a dirt path from each outside door straight to the map's edge */
  const inRoom = (x, y) => rooms.some(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  const paths = ops.list.filter(o => o.kind === "door").flatMap(o => {
    const [p, q] = sqOf(o).map(s => s.split(",").map(Number)); if (inRoom(...p) === inRoom(...q)) return [];
    const [x, y] = inRoom(...p) ? q : p, h = o.a[1] === o.b[1];   /* the square outside, and which way it faces */
    if (h) return [inRoom(...p) ? { x, y, w: 1, h: rows - y } : { x, y: 0, w: 1, h: y + 1 }];
    const west = inRoom(...q); let end = x; while (end > 0 && end < cols - 1 && !inRoom(end + (west ? -1 : 1), y)) end += west ? -1 : 1;
    if (end === 0 || end === cols - 1) return [west ? { x: 0, y, w: x + 1, h: 1 } : { x, y, w: cols - x, h: 1 }];
    return [{ x, y: 0, w: 1, h: y + 1 }];   /* a door in the court between two wings: out along the wall, to the back */
  });
  /* 0.22.0: a chapel's burial plot, and its way to the front path */
  const plot = temple?.plot ? chapelPlot(temple.nave, temple.plot.east, brief, rows, rooms.find(q => q.purpose === "vestry")?.w ?? 0) : null; if (plot) { pieces0.push(...plot.pieces); paths.push(...plot.paths); }
  /* the name says abandoned, so a kept and an abandoned building from one brief are told apart in the scene list (the id stays the brief's,
     so both are furnished alike) */
  /* the size word only once: a grand shop's words already start "large town..." (test build 2 named one "large large town") */
  /* 0.4.2: a place left for years isn't "well-kept" (seen live: "Abandoned large well-kept general goods shop"), in its name or in the painter's words */
  /* 0.7.0: a ruin is named so ("crumbling ruin of a small village house") */
  const C = CONDITIONS[brief.condition], size = SIZES[brief.size].toLowerCase(), kindWords = !C.lived ? kindWordsOf(brief).replace(/^well-kept /, "") : kindWordsOf(brief);
  const core = `${kindWords.startsWith(`${size} `) ? "" : `${size} `}${kindWords}`;
  const words = placed(brief, C.ruin ? `${C.ruin} ruin of a ${core}` : `${brief.condition === "abandoned" ? "abandoned " : ""}${core}`);
  /* 0.4.0: the floors are said in the name ("with a cellar and two upper floors") */
  const fl = [brief.cellar ? "a cellar" : "", brief.upper === 1 ? "an upper floor" : brief.upper === 2 ? "two upper floors" : brief.loft ? "a sleeping loft" : ""].filter(Boolean).join(" and ");
  /* 0.8.0: a temple says whose it is, and the painter gets that faith's look (from her own pages, through the world's Faith list) */
  const of = `${brief.faithName ? ` of ${brief.faithName}` : ""}`, forWhom = brief.serves && brief.serves !== "households" ? ` serving ${SERVES[brief.serves]}` : "", look = brief.faithLook ? `, dressed for its faith: ${brief.faithLook}` : "";
  /* a kind whose floors are its own (an inn's guest rooms, a tower's three storeys) doesn't say them in its name */
  const flSay = brief.beneath ? "a crypt beneath it" : B.upper && B.upper[0] === B.upper[1] ? "" : fl;
  const shell = { schema: 2, id: `brief-${brief.kind}-${brief.size}-${brief.means}-${brief.seed}${brief.power ? `-${brief.power}` : ""}${forWhom ? `-${brief.serves}` : ""}${brief.beneath ? `-over-${brief.cryptState}` : ""}`, name: `${words[0].toUpperCase()}${words.slice(1)}${of}${forWhom}${flSay ? ` with ${flSay}` : ""} (layout ${brief.seed})`,
    kind: `${kindWords}${of}${look}`, condition: CONDITIONS[brief.condition].words, cols, rows, brief,
    ...(plot ? { gaps: plot.gaps } : {}), yard: { ground: "grass", paths }, floors: [{ id: "ground", name: FLOOR_NAMES.ground, elev: 0, height: 10, outside: "yard", rooms, walls, openings: ops.list, pieces: pieces0, lights: [] }] };
  if (brief.beneath) templeCrypt(shell, temple.nave, temple.sanctuary);
  /* the floors' own stream of numbers, so a building's ground floor is laid out the same with or without them */
  const frand = rng(hashOf(`${brief.kind}|${brief.size}|${brief.means}|${brief.seed}|floors`));
  if (home) { shell.ranges = home.ranges.map(r => ({ ...r, x: X0 + r.x, y: Y0 + r.y })); (home.great ? greatFloors : homeFloors)(shell, brief, home, { reserved: ops.reserved.filter(z => z.room), rand: frand, X0, Y0 });
    if (brief.cellar) {
      /* the cellar steps keep out of the clear floor before the two fires too */
      const S = home.stack, y = S && Y0 + S.y, fires = S ? [-2, -1, 1, 2].map(k => ({ o: "v", l: X0 + S.x + k, t0: Math.floor(y - 1.3), t1: Math.ceil(y + 1.3) })) : [];
      addFloors(shell, { ...brief, upper: 0 }, { reserved: [...ops.reserved, ...fires], rand: frand }); }
    /* a room whose cellar steps took its window's wall has another beside them */
    for (const r of rooms.filter(q => q.purpose !== "store" && !(home.great && !ROOMS[q.purpose].windows))) { const g = shell.floors[0];
      if (g.openings.some(o => o.kind === "window" && sqOf(o).some(k => { const [x, y] = k.split(",").map(Number); return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h; }))) continue;
      const steps = new Set(shell.stairs.filter(s => s.lower === "ground" || s.upper === "ground").flatMap(s => { const q = []; for (let x = s.x; x < s.x + s.w; x++) for (let y = s.y; y < s.y + s.h; y++) q.push(`${x},${y}`); return q; }));
      let got = null; for (const s of outer(r)) for (let t = s.t0 + 1; t + 1 < s.t1 && !got; t++) { const u = unit(s.o, s.l, t); if (!ops.free(s.o, s.l, t, 1, "window") || sqOf(u).some(k => steps.has(k))) continue; got = u; }
      /* (or in the corner beside the hearth, where that is all the wall there is) */
      if (!got) for (const s of outer(r)) for (const t of [s.t0, s.t1 - 1]) { const u = unit(s.o, s.l, t); if (!got && ops.free(s.o, s.l, t, 1, "window") && !sqOf(u).some(k => steps.has(k))) got = u; }
      if (got) g.openings.push({ kind: "window", ...got }); }
    turnHome(shell, home); shell.turned = !!home.turned; if (home.trade) shell.trade = home.form; if (home.great && "we".includes(home.yard)) shell.yardOn = home.yard;
    if (brief.kind === "house" && !input.inSite) deepenYard(shell);
    shell.yard.paths = homePaths(shell); }
  else if (millRanges) shell.ranges = millRanges;
  if (!home && B.open && brief.upper) openFloors(shell, brief, B.open, { reserved: ops.reserved, rand: frand, keep: input.keep ? (typeof input.keep === "string" ? input.keep : "small") : false, cells: input.cells !== false });   /* castles part 2: a castle's keep (castle.mjs) */
  else if (!home && (brief.upper || brief.cellar)) addFloors(shell, brief, { reserved: ops.reserved, rand: frand, upWord: B.upWord, upFrom: B.upFrom, upKit: B.upKit, master: B.master });
  /* 0.8.0 (Fable review 1): a ruin of a kind that always stands two storeys or more keeps the stump of its fallen staircase where the stairs
     went up (its upper floors fell in, so the stairs went with them) */
  /* 0.20.0 (first review: the one fallen stair lay in the great hall, none in the stair halls): a great house's lie where its own flights went up */
  if (CONDITIONS[brief.condition].ruin && home?.great) {
    for (const [i, q] of home.flights.filter(q => q.lower === "ground").entries()) { const st = boxOf(flight(q.o, Y0 + q.c, X0 + q.t0, q.dir));
      shell.floors[0].pieces.push({ id: i ? `fallen-stair-${i + 1}` : "fallen-stair", kind: "rubble", label: "the stump of a collapsed staircase, its upper steps fallen into a heap of broken treads and stone", x: st.x, y: st.y, w: st.w, h: st.h, z: 2, color: "#7d776e", fallen: true, keep: true }); }
  } else if (CONDITIONS[brief.condition].ruin && B.upper?.[0] > 0) {
    try {
      const ghost = JSON.parse(JSON.stringify(shell)), gb = { ...brief, upper: B.upper[0] }, gr = rng(hashOf(`${brief.kind}|${brief.size}|${brief.means}|${brief.seed}|floors`));
      if (B.open) openFloors(ghost, gb, B.open, { reserved: ops.reserved, rand: gr }); else addFloors(ghost, gb, { reserved: ops.reserved, rand: gr, upFrom: B.upFrom });
      const st = ghost.floors[0].pieces.find(p => p.id === "stair-upper-up");
      if (st) shell.floors[0].pieces.push({ id: "fallen-stair", kind: "rubble", label: "the stump of a collapsed staircase, its upper steps fallen into a heap of broken treads and stone", x: st.x, y: st.y, w: st.w, h: st.h, z: 2, color: "#7d776e", fallen: true, keep: true });
    } catch { /* no flight fits: nothing to show */ }
  }
  /* 0.9.0 (castle.mjs): a building standing against a curtain wall (`blind`: the faces "n", "s", "w", "e" that touch it) has no window or
     arrow slit in those faces, on any floor: it would look into solid stone. Taken off before furnishing, so the walls are furnished */
  if (input.blind?.length) { const X1 = X0 + W, Y1 = Y0 + D, on = { n: o => o.a[1] === Y0 && o.b[1] === Y0, s: o => o.a[1] === Y1 && o.b[1] === Y1, w: o => o.a[0] === X0 && o.b[0] === X0, e: o => o.a[0] === X1 && o.b[0] === X1 };
    for (const f of shell.floors) f.openings = f.openings.filter(o => o.kind !== "window" || !input.blind.some(b => on[b]?.(o)));
    /* castles part 2 (slice B): and no fire's stack against those faces (furnish.mjs reads `blind` on the room; not kept with the place, so
       the small fort, which never asks it, is unchanged) */
    if (input.fireBlind) for (const f of shell.floors) for (const r of f.rooms) { const bl = input.blind.filter(b => (b === "n" && r.y === Y0) || (b === "s" && r.y + r.h === Y1) || (b === "w" && r.x === X0) || (b === "e" && r.x + r.w === X1));
      if (bl.length) Object.defineProperty(r, "blind", { value: bl, enumerable: false, configurable: true }); } }
  if (home?.great) setPosts(shell, { skip: r => home.wide && r.id === home.room.get(home.wide).id, two: r => Math.min(r.w, r.h) >= 10 });   /* 0.20.0: a wide common room's or hall's rows of posts; a great lord's hall spans its 8 clear */
  if (B0.solidWall) setPosts(shell);   /* 0.16.0: a guard tower's or a castle's keep's posts, before the furnishing goes round them */
  shell.cls = B0.cls;   /* 0.12.0: what class of building it is (surroundings.mjs); a site or castle keeps it on the part */
  return shell;
}

/** A site's name and the painter's words (0.8.0): "Medium prosperous farm: farmhouse, barn and tool shed (layout 1)". */
function siteNames(brief) {
  const B = BUILDINGS[brief.kind], C = CONDITIONS[brief.condition], size = SIZES[brief.size].toLowerCase();
  const P = sitePartsOf(brief), parts = P.map(p => partName(brief.kind, p));
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}` : parts[0];
  const kw = kindWordsOf(brief), core = `${size} ${kw}`, words = C.ruin ? `${C.ruin} ruin of a ${core}` : `${brief.condition === "abandoned" ? "abandoned " : ""}${core}`;
  const fl = [brief.cellar ? "a cellar" : "", brief.upper === 1 ? "an upper floor" : brief.upper === 2 ? "two upper floors" : brief.loft ? "a sleeping loft" : ""].filter(Boolean).join(" and ");
  /* the floors are the main building's: said in the name unless the kind always has them; a one-building site lists no parts */
  const own = B.upper && B.upper[0] === B.upper[1], main = P[0].kind === "house" && brief.kind === "farm" ? "farmhouse" : parts[0];
  return { name: `${words[0].toUpperCase()}${words.slice(1)}${P.length > 1 ? `: ${list}` : ""}${fl && !own ? ` (the ${main} with ${fl})` : ""} (layout ${brief.seed})`, kind: `${kw}${P.length > 1 ? ` (${list})` : ""}`, condition: C.words };
}

/** A castle's name and the painter's words (0.9.0): "Small stone fort: keep, storehouse and stable inside a curtain wall (layout 1)". */
function castleNames(brief) {
  const C = CONDITIONS[brief.condition], parts = (CASTLES[brief.size] ?? CASTLES.small).map(castlePartName);
  const list = `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`, kw = kindWordsOf(brief), words = `${brief.condition === "abandoned" ? "abandoned " : ""}${SIZES[brief.size].toLowerCase()} ${kw}`;
  /* castles part 2 (slice C): a bigger castle's wall has its towers and its gatehouse (castles part 4, slice H: a great castle's inner gate tower
     said after its family, unless humble) */
  const towers = { medium: "four wall towers", large: "six wall towers" }[brief.size];
  return { name: `${words[0].toUpperCase()}${words.slice(1)}: ${list} inside a curtain wall${towers ? ` with ${towers} and a gatehouse` : ""}${castleFamily(brief) ? `, ${FAMILY_WORDS[castleFamily(brief)]}${castleFamily(brief) === "great" && brief.means !== "humble" ? " with an inner gate tower" : ""}` : ""}${brief.frames === false ? ", painted one picture a floor" : ""} (layout ${brief.seed})`,
    kind: `${kw} (${list} in a walled ward with ${towers ? `${towers}, a gatehouse` : "a gate"} and a wall walk)`, condition: C.words };
}

/** A keep's name and the painter's words: "Small grey stone tower house in its walled yard: byre, stable, brewhouse and bakehouse (layout 1)". */
function keepNames(brief) {
  const C = CONDITIONS[brief.condition], kw = kindWordsOf(brief), size = SIZES[brief.size].toLowerCase();
  const leans = { humble: ["a byre", "a stable"], comfortable: ["a byre", "a stable", "a brewhouse", "a bakehouse"], grand: ["a byre", "a stable", "a brewhouse", "a bakehouse"] }[brief.means] ?? ["a byre", "a stable"];
  const list = `${leans.slice(0, -1).join(", ")} and ${leans[leans.length - 1]}`, core = `${size} ${kw}`, words = C.ruin ? `${C.ruin} ruin of a ${core}` : `${brief.condition === "abandoned" ? "abandoned " : ""}${core}`;
  const later = brief.size === "large" ? ", laid out as the small one for now" : "", great = brief.size === "medium";
  return { name: `${words[0].toUpperCase()}${words.slice(1)} in its walled yard with ${list}${later} (layout ${brief.seed})`,
    kind: `${kw} (${great ? "a great square tower with a turret on each corner standing free in the middle of its walled yard" : "a tower house standing in the corner of its walled yard, the barmkin"}, with ${list} as lean-tos against the yard wall)`, condition: C.words };
}

/** A crypt's name and the painter's words (0.7.0). */
function cryptNames(brief) {
  const what = `${SIZES[brief.size].toLowerCase()} ${CRYPT_WORDS[brief.means]}`, state = brief.condition === "abandoned" ? "abandoned" : brief.condition;
  const above = brief.entrance === "house" ? (brief.means === "grand" ? " under its chapel" : " under its tomb house") : "";
  return { id: `brief-crypt-${brief.size}-${brief.means}-${brief.seed}-${brief.entrance}`, name: `${state[0].toUpperCase()}${state.slice(1)} ${placed(brief, what)}${above} (layout ${brief.seed})`,
    kind: `${what}${above}`, condition: brief.condition === "abandoned" ? CRYPT_ABANDONED : CONDITIONS[brief.condition].words, brief };
}

/** What a place of open ground is called: where it stands in the GM's name only. */
function groundNames(brief) {
  const C = CONDITIONS[brief.condition], state = { abandoned: brief.kind === "burial" ? "overgrown " : "abandoned ", defiled: "disturbed " }[brief.condition] ?? "", said = placed(brief, kindWordsOf(brief)), w = C.lived && !state ? said : said.replace(/^(lonely )?well-kept /, "$1");
  const name = `${state}${SIZES[brief.size].toLowerCase()} ${C.ruin ? `${C.ruin} ` : ""}${w}${brief.faithName ? (brief.kind === "burial" ? `, by the rites of ${brief.faithName}` : ` of ${brief.faithName}`) : ""}`, F = brief.kind === "shrine" ? shrineForm(brief) : null;
  const words = brief.kind === "burial" ? BURIAL_STATES[brief.condition] : { kept: "kept, with fresh offerings", worn: "worn but still visited", abandoned: "forgotten for years: moss, dead leaves and brambles, nothing left before it", crumbling: "a crumbling ruin, long forgotten", fallen: "fallen and long forgotten" }[brief.condition];
  return { id: `brief-${brief.kind}-${brief.size}-${brief.means}-${brief.seed}${F ? `-${F.body}-${F.beside}` : ""}`, name: `${name[0].toUpperCase()}${name.slice(1)} (layout ${brief.seed})`, kind: groundKind(brief), condition: words };
}

/** The place's size and rooms before its yard, for reading the land it will stand on: a keep is turned to its layout number's way round only
    once its yard is laid, so its own is the finished place. */
export const footprintOf = brief => {
  if (OPEN[brief.kind]) return campPlace(normalBrief(brief));
  if (POSTS[brief.kind]) return postPlace(normalBrief(brief), { rooms: ROOMS });
  const K = kindDef(brief.kind); if (K.keep || K.ground) return placeFromBrief(brief); const sh = shellFromBrief(brief);
  return K.solidWall && !K.site && !K.castle ? { ...sh, cols: sh.cols + 2 * WALLS.tower, rows: sh.rows + 2 * WALLS.tower } : sh;   /* (0.16.0: a guard tower's map grows by its ring) */
};

/** (0.20.0, code review: cold meats, a ham, coins and dry firewood in a house left for years) what the great houses' own kits hold, turned. In place. */
function deadHouse(p) {
  const turn = t => t.replace(/\bcheeses and cold meats\b/, "mould-black cheeses and dried-up meat").replace(/\ba stone-topped table for cold meats\b/, "a stone-topped table, stained and bare").replace(/\bsplit firewood stacked dry\b/, "a rotted stack of old firewood")
    .replace(/(?<!spoiled )\bsalted beef\b/, "spoiled salted beef").replace(/(?<!mouldy )\boats\b/, "mouldy oats").replace(/ by the warmth\b/, "").replace(/, (cheeses and crocks)\b/, ", mould-black $1").replace(/, tapped\b/, ", long dry");
  p.label = turn(p.label ?? "");
  if (p.surface) p.surface = /cold meats|\bham\b/.test(p.surface) ? "gnawed bones and mouse droppings" : turn(p.surface).replace(/,? (?:and )?a stack of coins\b/, "");
}
/** A whole place from a brief: the shell, furnished, and dark and cold when abandoned (no lights, no glowing fires). 0.7.0: a ruin's walls
    broken and its furniture wrecked (ruin.mjs); a crypt by its own engine (crypt.mjs), its tomb house's yard dressed as any. */
export function placeFromBrief(input, { land = null, season = null } = {}) {
  const brief = normalBrief(input);
  if (OPEN[brief.kind]) return campPlace(brief, land, season);
  if (POSTS[brief.kind]) return postPlace(brief, { land, rooms: ROOMS });
  if (kindDef(brief.kind).crypt) {
    const place = cryptFromBrief(brief, cryptNames(brief));
    place.cls = kindDef(brief.kind).cls;
    return stampFacts(place.yard ? wearSpurs(dressYard(place, land)) : place, ROOMS);
  }
  /* 0.22.0: open ground, laid out whole (holy.mjs); a ruin breaks only a shrine that has walls */
  if (kindDef(brief.kind).ground) {
    const place = groundFromBrief(brief, groundNames(brief), land), ruin = CONDITIONS[brief.condition].ruin, walled = place.floors[0].rooms.length > 0;
    if (walled) place.cls = kindDef(brief.kind).cls;
    stampFacts(place, ROOMS); return ruin && walled ? ruinPlace(place, ruin, brief.seed) : place;
  }
  /* keeps: furnished in keep.mjs; dark and cold when not lived in, as any; its own yard; a ruin's breaches kept out of solid stone */
  if (kindDef(brief.kind).keep) {
    const place = shellFromBrief(brief); place.lived = CONDITIONS[brief.condition].lived;
    if (!place.lived) leftAlone(place);
    dressKeep(place, land); place.cls = kindDef(brief.kind).cls; stampFacts(messUp(place), ROOMS);   /* 0.12.0: before a ruin breaks it */
    if (!CONDITIONS[brief.condition].ruin) return place;
    /* (ruined as the small one, so a large keep, the small tower house for now, falls the same way) */
    const id = place.id; if (brief.size === "large") place.id = `brief-keep-small-${brief.means}-${brief.seed}`;
    ruinKeep(ruinPlace(place, CONDITIONS[brief.condition].ruin, brief.seed)); place.id = id; return place;
  }
  /* 0.8.0: a site comes furnished from site.mjs, each building on its own */
  const site = !!kindDef(brief.kind).site || !!kindDef(brief.kind).castle, one = site ? null : carryChimneys(furnish(shellFromBrief(brief), { seed: brief.seed }));
  /* 0.16.0: a guard tower's walls are solid stone round the same rooms */
  if (brief.kind === "chapel") flankAltar(one.floors[0], "sanctuary", /altar-stick-[12]$/);
  const place = site ? shellFromBrief(brief) : kindDef(brief.kind).solidWall ? ringTower(one) : one;
  place.lived = CONDITIONS[brief.condition].lived;
  /* 0.22.0: the crypt under a temple has its own state, whatever has become of the temple: it goes back under it when that is done */
  const below = brief.beneath ? place.floors.splice(place.floors.findIndex(f => f.id === "crypt"), 1) : [];
  const whole = () => { if (below.length) {
    place.beneath = { state: brief.cryptState, kind: `crypt under a ${kindDef("temple").words[brief.means]}${brief.faithName ? ` of ${brief.faithName}` : ""}${brief.faithLook ? `, dressed for its faith: ${brief.faithLook}` : ""}`, condition: CONDITIONS[brief.cryptState].words }; stampFacts(dress({ brief, floors: below, lived: brief.cryptState !== "abandoned" }, brief.cryptState, brief.seed), ROOMS); place.floors.push(...below); } return place; };
  if (!CONDITIONS[brief.condition].lived) leftAlone(place);
  /* 0.20.0 (first review: tallow candles and a traveller's pack in an inn left for years) */
  if (!place.lived && GREAT.has(place.site)) for (const f of place.floors) for (const p of f.pieces) { deadHouse(p); if (p.kind === "pegs" && /^a tallow candle/.test(p.label)) p.label = "a rusted tin sconce on the wall, empty"; else if (/^a luggage rack with/.test(p.label)) p.label = "an empty luggage rack, thick with dust"; else if (/^a close stool/.test(p.label)) p.label = "an old close stool, its lid cracked"; }
  /* 0.5.1: the yard round it (an abandoned one's pieces broken and overgrown, its lanterns dark); 0.5.2: tied to a spot, it matches
     Survey Sheet's read of the land there (`land`, the place's own size, centred on it) */
  if (place.castle) dressCastle(place, land); else wearSpurs(site ? dressSite(place, land) : dressYard(place, land));
  place.cls ??= kindDef(brief.kind).cls;
  stampFacts(messUp(place), ROOMS);   /* 0.12.0: before a ruin breaks it */
  const ruin = CONDITIONS[brief.condition].ruin; if (!ruin) return whole();
  ruinPlace(place, ruin, brief.seed); whole();
  return place.wall ? ruinRing(place, ruin, rng(hashOf(`${place.id}|ring|${brief.seed}`))) : place;
}

/* 0.11.1 (bug check, 7): a fire's words after a comma, cut as those after " with " are (every abandoned inn said "a log fire burning, cold") */
const FIRE = /, (?:a log fire burning|a fire laid in the grate|a few coals in its grate|a few coals in it|its fire glowing below|its fire glowing)\b/g;
/* 0.11.1 (bug check, 8): what lies on a table or a shelf after years: food rotted (spoiled), a table still laid for a meal turned to dust */
const LAID = /white cloth|a jug, (?:pewter plates|a stack of wooden trenchers) and (?:a|two) candlesticks?|\bsilver\b|decanter|glasses|pewter cups|tankards|a cloth, a|platter|fresh|\bstew\b|(?<!mouldy )\bbread\b(?! crock)|\bloa(?:f|ves)\b/;
const stale = s => { const t = spoiled(s); return LAID.test(t) ? "dust, a cracked bowl and mouse droppings" : t; };

/** A place left for years (not lived in): its lights out, its fires cold, its food rotted, its front door weathered. In place. */
function leftAlone(place) {
  for (const f of place.floors) {
    f.lights = [];
    for (const p of f.pieces) if (p.glow) { delete p.glow; p.label = `${p.label.replace(/ with .*$/, "").replace(FIRE, "")}, cold`; }
    f.pieces = f.pieces.filter(p => p.kind !== "candle");
    /* no candle left on a surface either (review, 2026-12-08) */
    for (const p of f.pieces) if (p.surface) p.surface = p.surface.replace(/,? (and )?a few coins\b/g, "").replace(/,? (and )?a candle( stub)?\b/g, "").replace(/^a candle( stub)?, /, "");
    /* 0.4.2: no fresh food in a place left for years (the 0.3.0 abandoned shop's prompt still asked for "a barrel of apples" and "open sacks
       of grain and beans for sale"): the words the painter gets say it has rotted */
    for (const p of f.pieces) { p.label = aged(spoiled(p.label), p.kind); if (OLD_HAY.has(p.kind)) p.color = "#6a614c"; if (p.surface) p.surface = stale(p.surface); if (["lantern", "brazier", "cauldron"].includes(p.kind)) p.lit = false; if (holyHouse(place.brief?.kind)) Object.assign(p, strippedHoly(p)); }   /* (Fable review 24, A1-5: its bracket only) */
    /* Fable review 7: the front door aged too, not left as new */
    /* (review 11) nobody is left to keep a cell or a strongroom locked */
    for (const o of f.openings ?? []) if (o.kind === "door" && o.locked && /, locked$/.test(o.label ?? "")) { delete o.locked; o.label = o.label.replace(/, locked$/, /strongroom/.test(o.label) ? ", its lock forced long ago" : ", unlocked, its iron rusted"); }
    for (const o of f.openings ?? []) if (o.kind === "door" && o.front && o.label && !/weathered/.test(o.label)) o.label = `${o.label}, weathered grey, ${/doors\b|leaves\b|gateway/.test(o.label) ? "their" : "its"} iron rusted`;
  }
}

/** What is left of a holy house's own things once nobody comes: whatever could be carried is gone. A label's words, or null for any other piece. */
function strippedHoly(p) {
  const t = p.label ?? "";
  if (/iron candlestick/.test(t)) return { label: "a toppled iron candlestick, red with rust", lit: false, z: 0.6 };   /* (left where it fell: taken away, the sanctuary's corners stood bare) */
  if (/votive lamps/.test(t)) return { label: "an empty iron wall bracket, rusted" };
  if (p.kind === "lectern") return { label: "an empty old lectern, grey with dust", surface: "dust" };
  if (p.kind === "altar") return { surface: "dust and dead leaves" };
  if (p.kind === "pew") return { label: `${t.replace(/, the front one .*$/, "").replace(/^a block of (.*) one behind the other, facing the sanctuary$/, "$1")}, dusty, some toppled and split` };
  if (/of incense$/.test(t) && p.kind === "urn") return { label: "a cracked, empty urn" };
  if (/robes? on/.test(t)) return { label: "bare wooden pegs" };
  if (/holy symbol|\bbanner\b/.test(t)) return { label: "a faded hanging, torn and hung with cobwebs" };
  if (/alms box/.test(t)) return { label: "an old alms box, its lid broken off and nothing left inside" };
  if (/births, marriages/.test(t)) return { label: "an iron-bound chest, its lid hanging open, a few mouldered pages inside" };
  if (/candles and incense/.test(t)) return { label: "a bare, dusty shelf" };
  if (p.kind === "desk") return { label: "a bare old desk and a stool, grey with dust", surface: "dust" };   /* (its ink and its papers are long gone) */
  if (/record book|holy book/.test(p.surface ?? "")) return { surface: "dust and a few mouldered pages" };
  return null;
}

/** What years left alone do to a piece beyond its food (0.8.0, Fable review 1: an abandoned tower's bunks, racks and barrels read as
    if left yesterday): bedding mouldered, weapons rusted, water barrels dry, braziers cold. Pure. */
/** 0.21.0 (the Opus review: an abandoned barn stood full of golden corn): the kinds of hay and straw, grey once the place is left. */
const OLD_HAY = new Set(["hay", "bales", "haystack"]);
export function aged(label, kind) { return years(String(label ?? "").replace(/\b(?:polished|scrubbed) (?!by )/g, ""), kind).replace(/,\s*,/g, ","); }
function years(t, kind) {
  /* (0.20.0: the great houses' own lights and braziers) */
  if (kind === "brazier") t = t.replace(/ of glowing coals\b/, "");
  if (t === "a brass wall lantern, lit") return "a tarnished brass wall lantern, dark for years";
  if (/^a (?:wax|night) candle in a (?:brass|tin) sconce(?:, high)? on the wall$/.test(t)) return "a tarnished sconce on the wall, empty";
  /* Fable review 3: "an iron brazier of coals for warmth, cold" read both ways; an empty brazier says only that it is cold */
  if (kind === "brazier" && !/candle/.test(t)) return /, cold and /.test(t) ? t : `${t.replace(/, cold$/, "").replace(/ (stacked with wood|of coals for warmth|of coals)/, "")}, cold and empty`.replace(/, cold and empty, cold and empty$/, ", cold and empty");
  if (/mouldered|rusted|dried-out|cold and empty|rotted|broken|cracked|, cold$/.test(t)) return t;
  /* Fable review 3: an abandoned tower's stores and papers look left years ago, not kept */
  /* 0.11.1 (bug check, 7, 8 and 13): what still said it was in use: a table laid, a chest locked, water standing, straw clean, stone split as wood */
  /* (review 8 and 11: two live hounds in a castle left for years; its keys still on their hook, its straw pallet as slept on) */
  if (kind === "kennel") return "an empty dog pen, its rails fallen, its straw rotted black";
  if (kind === "pegs" && /leashes/.test(t)) return "bare pegs, one cracked leash still hanging";
  if (kind === "pegs" && /\bkeys\b/.test(t)) return "a bare iron hook where the keys once hung";
  if (/^a bucket of tongs/.test(t)) return t.replace(/of tongs/, "of rusted tongs");
  if (/^a straw pallet/.test(t)) return "an old straw pallet, burst and rotted";
  if (kind === "table" && /laid with/.test(t)) return `${t.replace(/,? laid with .*?(?=, (?:its|the) |$)/, "")}, bare and thick with dust`;
  if (kind === "chest") t = t.replace(/\blocked /, "").replace(/, (?:pad)?locked\b/, "");
  if (/holy water/.test(t)) return `${t.replace(/ of holy water/, "")}, dry and stained`;
  if (kind === "bench" && /\bstone\b/.test(t)) return `${t.replace(/, polished by .*$/, "")}, furred with moss and dust`;
  if (OLD_HAY.has(kind)) return `a slumped heap of old ${/corn|straw/.test(t) ? "straw" : "hay"}, rotted grey and black`;
  /* (Fable review 113: a left farmhouse still had its bright rugs, its dry logs and its pewter) */
  if (kind === "rug") return /rush/.test(t) ? "old rushes gone to grey dust" : /rolled/.test(t) ? "a rolled-up rug, rotted through" : `${t.replace(/^a great woven rug/, "a great rug")}, faded grey and gnawed to holes`;
  if (kind === "woodbox" && /^a box of firewood/.test(t)) return "a broken box, a few grey, rotten logs left in it";
  if (kind === "sideboard" && /pewter|silver/.test(t)) return `${t.replace(/ (?:set|laid) with .*$/, "")}, its doors hanging open, nothing left in it`;
  if (/^a basket of (?:mending|wool)/.test(t)) return `${t.replace(/^a basket of/, "an old basket of moth-eaten")}, grey with dust`;
  if (/wash tub/.test(t)) return `${t.replace(/ and a jug$/, "")}, dry and split`;
  if (kind === "plough") return "an old wooden plough, its beam split and its share rusted through";
  if (/heap of (?:clean |loose )?straw/.test(t)) return "a heap of old loose straw, rotted grey and black";
  if (/\b(?:cow|ox|calf) stall/.test(t)) return `an empty ${/\b(cow|ox|calf) stall/.exec(t)[1]} stall, its straw rotted black, the manger split`;
  if (kind === "bin" && /(?:flour|meal|grain) bin$/.test(t)) return `${t}, empty but for mouse droppings`;
  if (/great keys hung on a peg/.test(t)) return "a bare iron peg by the door where the gate's great keys once hung";
  if (kind === "bucket" && /\bwater\b/.test(t)) return t.replace(/^a (?:bucket of water|water bucket)/, "an empty, split bucket");
  if (kind === "trough" && /of water|kneading|brine/.test(t)) return `${t.replace(/ of water| of beef in brine/, "")}, dry and split`;
  if (/strongbox/.test(t)) return `${t}, its lid forced and nothing inside`;
  /* 0.9.0 (Fable review 20, C1-8): an abandoned stable's straw, oats, tack and hay left years ago */
  if (/horse stall/.test(t)) return "an empty horse stall, its straw rotted black, the manger split";
  if (/feed bin/.test(t)) return `${t.replace(/ of oats/, "")}, empty but for mouse droppings, its lid split`;
  if (kind === "crate" && /harness/.test(t)) return "a crate of mouldered old harness";
  if (/saddles|harness/.test(t)) return "an empty tack rack, a few cracked, mouldered straps still hanging";
  if (kind === "pegs" && /flails|halters/.test(t)) return "a row of pegs, a broken hay rake and a rusted fork still hanging";
  if (/(stack|heap) of hay|hay for\b/.test(t)) return "a heap of old hay, rotted grey and black";
  if (/groom's cot/.test(t)) return "a groom's cot, its blanket mouldered away";
  if (/casks/.test(t)) return `${t.replace(/, one tapped/, "")}, dry, their hoops rusted`;
  if (/maps? of the roads pinned/.test(t)) return t.replace(/maps? of the roads pinned over it/, "rotted scraps of old road maps still pinned over it");
  if (/stack of firewood/.test(t)) return `${t.replace(/stack of firewood/, "stack of old firewood")}, grey and rotten`;
  if (/footlockers/.test(t)) return `${t}, their lids hanging open, empty`;
  if (/cistern/.test(t)) return "a stone cistern, its water gone green and stagnant, the bucket rotted to staves";
  if (/\bchest of (bolts|arrows|tools|nails)/.test(t)) return `${t.replace(/chest of /, "chest of rusted ")}, its lid hanging open`;
  if (/\bchest of the\b/.test(t)) return `${t}, its lid hanging open, a few mouldered rags inside`;   /* Fable review 5: no "chest of mouldered the captain's things" */
  if (/\bchest of (?!drawers)/.test(t)) return `${t.replace(/chest of /, "chest of mouldered ")}, its lid hanging open`;
  if (/chest of drawers/.test(t)) return `${t}, its drawers hanging open`;
  if (/\bchest\b/.test(t)) return `${t}, its lid hanging open, nothing left inside`;
  /* Fable review 4: "a sturdy bed with a wool blanket, its bedding mouldered away" said both; an abandoned post was looted of its arms */
  if (kind === "bed" || kind === "bunk") return `${t.replace(/ with (a|an|the) [^,]*(blanket|quilt|mattress|cover)[^,]*/, "")}, its bedding mouldered away`;
  /* Fable review 5: each looted rack says what it held (four alike read as one piece copied) */
  if (kind === "rack" && /spears|halberds|crossbows|sword|weapons|bills|shields/.test(t)) return `${/^an? (tall )?rack (of|with) /.test(t) ? t.replace(/^an? (tall )?rack (of|with) /, "an empty rack that once held ") : t.replace(/^an? /, "an empty ")}, cobwebbed`;
  if (kind === "statue" && /mail|armour|jack/.test(t)) return "an empty armour stand, cobwebbed";
  if ((kind === "stool" || kind === "chair") && !/,/.test(t)) return `${t}, grey with dust`;
  /* Fable review 5: the guardroom's newer fillers left too */
  if (kind === "bench" && !/,/.test(t)) return `${t}, grey with dust, one leg split`;
  if (kind === "crate" && /torches|lantern oil/.test(t)) return `${t.replace(/torches and lantern oil/, "burnt-out torch stubs and dried lamp oil")}, the wood split`;
  if (kind === "pegs" && /mail/.test(t)) return "bare wall pegs, one rotted cloak still hanging";   /* Fable review 4: the mail was taken (review 6: before the cloak rule, which garbled it) */
  if (kind === "pegs" && /cloak|belt/.test(t)) return `${t.replace(/ with .*$/, "").replace(/^pegs hung$/, "wall pegs")}, bare but for a mouldered rag`;
  /* Fable review 6: a looted post's bolts and oil were taken with its arms; its wooden stair and roof hatch rotted */
  if (kind === "crate" && /bolts|arrows|lamp oil/.test(t)) return `${t.replace(/^an? crate of /, "an empty crate that once held ")}, the wood split and mouldy`;
  if (/steep wooden stair/.test(t)) return `${t}, its treads grey and rotten`;
  if (/lantern hung on an iron bracket/.test(t)) return "a rusted iron bracket on the wall, its lantern long gone";
  if (/wall sconce/.test(t)) return "a rusted iron wall sconce, its torch long burnt out";   /* castles part 2 (slice B): the hall's */   /* Fable review 7: a hallway's lanterns */
  if (/roof hatch, its heavy trapdoor thrown open/.test(t)) return t.replace(/its heavy trapdoor thrown open/, "its trapdoor rotted and hanging open");
  if (kind === "rack" && /spears|halberds|crossbows|sword|weapons|bills/.test(t)) return `${t}, rusted and cobwebbed`;
  if (kind === "pegs" && /cloaks|coats|aprons/.test(t)) return `${t}, the cloth rotted`;
  if (kind === "barrel" && /water against fire/.test(t)) return "an empty, dried-out fire barrel";   /* Fable review 5: no "empty barrel of water" */
  if (kind === "barrel" && / of water/.test(t)) t = t.replace(/ of water\b.*$/, "").replace(/^barrel/, "a barrel");   /* 0.11.1: no "dried-out tub of water" */
  if (kind === "barrel" && /water|slack tub|^an? barrel$/.test(t)) return /^(an?|the) /.test(t) ? t.replace(/^an? /, "an empty, dried-out ").replace(/^the /, "the empty, dried-out ") : `empty, dried-out ${t}`;
  if (kind === "statue" && /mail|armour|jack/.test(t)) return `${t}, rusted and cobwebbed`;
  /* Fable review 2: an abandoned tower's banner, its shields and stores; a coach no longer polished */
  if (/flagpole/.test(t)) return "a leaning flagpole, a grey rag of the old banner hanging from it";   /* Fable review 6: not "bare" and hung */
  if (kind === "carriage") return `${t.replace(/, polished/, "")}, its paint peeling and its leather cracked`;
  /* Fable review 7 (an abandoned armoury still hung with its shields): looted, a split one left */
  if (/painted shields/.test(t)) return "a row of bare pegs where shields once hung, one split shield left on them";
  /* Fable review 7: the stairwell's railing aged with the rest */
  if (kind === "stairwell") return t.replace(/, with a railing$/, ", its railing broken and hanging");
  if (kind === "crate" && /bolts|arrows|candles|lamp oil/.test(t)) return `${t}, the wood split and mouldy`;
  if (kind === "table" && !/candle/.test(t)) return `${t}, thick with dust`;
  return t;
}
/** Food words turned to what years of neglect leave (0.4.2): rotted roots and fruit, mouldy grain, spoiled meat and fish, a crust gone green,
    rat-gnawed sacks, nothing for sale. Pure; words with no food in them come back as they were. */
export function spoiled(text) {
  return String(text ?? "")
    .replace(/ for sale\b/g, "")
    .replace(/(?<!rat-gnawed )\b(sacks?) of\b/g, "rat-gnawed $1 of")
    .replace(/(?<!rotted |(?:apples|onions|turnips|potatoes|roots) and )\b(apples|onions|turnips|potatoes|roots)( and (?:apples|onions|turnips|potatoes|roots))?\b/g, "rotted $1$2")
    /* 0.11.1 (bug check, 13): the grain is mouldy, not the bin ("a wooden mouldy grain bin"), and before how it was put up ("salted mouldy beans") */
    .replace(/\b(grain|flour|meal) bin full of (?!mouldy)/g, "bin of mouldy ").replace(/(?<!mouldy )\b(?:salted|dried) (beans|peas)\b/g, "mouldy $&").replace(/\boatmeal, safe from mice\b/g, "mouldy oatmeal, fouled by mice")
    .replace(/(?<!mouldy |mouldy seed |mouldy threshed |mouldy salted |mouldy dried |wood |(?:grain|beans|flour) and )\b(grain|beans|flour)( and (?:grain|beans|flour))?\b(?! mill| bin| hopper| shovel| sacks)/g, "mouldy $1$2").replace(/\b(seed|threshed) mouldy grain\b/g, "mouldy $1 grain")
    .replace(/(?<!spoiled )\b(salt fish|salted meat|salt meat)\b/g, "spoiled $1")
    .replace(/\bhard bread and cheese\b/g, "bread and cheese long gone to mould").replace(/\bwrapped cheeses\b/g, "mould-black cheeses").replace(/\bbread, cheeses\b/g, "mouldy bread, mould-black cheeses")
    .replace(/\bjars of preserves\b/g, "jars of spoiled preserves")
    .replace(/(?<!soured )\b(ale|cider|wine)\b(?! cellar| rack|-house)/g, "soured $1")
    .replace(/\ba (?:half-eaten )?loaf\b/g, "a crust gone green")
    /* 0.11.1 (bug check, 8): the rest of the larder */
    .replace(/\b(?:(?:two|round|cooling|fresh) )*loaves(?: of dough)?\b/g, "crusts gone green").replace(/\ba platter of bread and cheese\b/g, "a platter furred with mould").replace(/\ba pile of bread\b/g, "a few crusts gone green")
    .replace(/\b(a pot|bowls) of stew\b/g, "$1 crusted black").replace(/\ba fruit bowl\b|\ba bowl of fruit\b/g, "a bowl of black, shrivelled fruit").replace(/\b(crocks? of) butter\b/g, "$1 rancid butter").replace(/\b(?:hung with )hams\b/g, "hung with gnawed ham bones")
    .replace(/\ba cheese\b(?! press)/g, "a mould-black rind").replace(/\b(?:round|ripening) cheeses\b/g, "mould-black cheeses").replace(/\bcrocks( and|,) cheeses\b/g, "crocks$1 mould-black cheeses").replace(/\bcheeses and butter crocks\b/g, "cheeses and crocks of rancid butter")
    .replace(/\ba bread crock\b/g, "an empty bread crock");
}

/** What a shell from a brief breaks beyond place.mjs `problems`, in plain words: the brief's own rules (design, "The shell from a brief"). */
export function briefProblems(place) {
  if (place.open) return campProblems(place);
  if (place.post) return historyProblems(place);
  /* 0.8.0: a site's buildings each keep their own rules (a back door for three rooms or more is the farmhouse's, not the farm's) */
  const split = f => (place.site ? (place.buildings ?? []).map(b => ({ ...f, noBack: kindDef(b.type ?? b.kind)?.backDoor === false, rooms: f.rooms.filter(r => r.bld === b.id), openings: f.openings.filter(o => o.bld === b.id), _b: b.id })).filter(x => x.rooms.length) : [{ ...f, noBack: kindDef(place.brief?.kind)?.backDoor === false }]);
  return place.floors.flatMap(f => split(f).flatMap(x => floorProblems(x).map(b => `${place.floors.length > 1 ? `${f.name}: ` : ""}${x._b ? `${x._b}: ` : ""}${b}`)));
}
function floorProblems(f) {
  const bad = [], rooms = f.rooms, doors = f.openings.filter(o => o.kind === "door"), ground = (f.elev ?? 0) === 0 && f.entry !== "stairs";
  const roomsAt = o => rooms.filter(r => sqOf(o).some(s => { const [x, y] = s.split(",").map(Number); return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h; }));
  for (const r of rooms) {
    if (ROOMS[r.purpose]?.zone !== "corridor" && !ROOMS[r.purpose]?.small && Math.min(r.w, r.h) < 3) bad.push(`${r.label} is narrower than 3 squares.`);
    if (r.inWall) continue;   /* (0.16.0: a strong room built in the wall's thickness is as narrow as the wall) */
    if ((r.bld === "barracks" || r.purpose === "cell") && Math.max(r.w, r.h) <= 2.5 * Math.min(r.w, r.h)) continue;   /* (0.16.0: a castle's barracks is a range against the wall, one roof deep; a strong room is a slot beside the guards) */
    /* (a great hall up to two and a half times: seven measured halls run 1.2 to 2.5, a wide keep castle's 2.4) */
    if (!aspectOk(r, r.w, r.h) && !(r.purpose === "entrance" && Math.min(r.w, r.h) <= 2) && !(r.purpose === "greathall" && Math.max(r.w, r.h) <= 2.5 * Math.min(r.w, r.h))) bad.push(`${r.label} is more than twice as long as it is wide.`);
    /* (a door into a closet reached only through this room, its box room since Fable review 7, is not a way through) */
    const inside = doors.filter(o => !o.spiral && roomsAt(o).length === 2 && roomsAt(o).includes(r)).filter(o => { const q = roomsAt(o).find(x => x !== r);
      return doors.filter(d => d !== o && roomsAt(d).includes(q)).length > 0; });
    /* (0.20.0: an inn's ale store takes its casks in from the covered walk and hands them out to the kitchen) */
    if (ROOMS[r.purpose]?.dead && inside.length > 1 && !(/^ale(store|food)$/.test(r.kit ?? "") && inside.some(o => roomsAt(o).some(q => q.purpose === "undergallery")))) bad.push(`${r.label} is walked through (${inside.length} inside doors); it should be a dead end.`);
  }
  /* 0.7.0: a ruin's doorways are empty gaps, so its back doorway is a gap */
  const ways = f.openings.filter(o => o.kind === "door" || (o.kind === "gap" && o.was === "door"));
  /* a guard tower keeps one door on purpose (Fable review 1) */
  if (ground && !f.noBack && rooms.filter(r => r.purpose !== "corridor").length >= 3 && !ways.some(o => !o.front && (roomsAt(o).length === 1 || roomsAt(o).some(r => r.purpose === "undergallery")))) bad.push("A building of three rooms or more has no back door.");
  const seen = new Map();
  for (const o of doors) for (const s of sqOf(o)) { if (seen.has(s) && seen.get(s) !== (o.pair ?? o)) bad.push(`Two doors open into the square ${s}.`); seen.set(s, o.pair ?? o); }
  return bad;
}
