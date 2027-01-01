/* The place's setting script, as words (0.9.2). The builder's model is the ground truth of what is there; the painter makes it feel real, and
   what it adds on its own must fit the place: its kind, its means and its condition. This file holds what that is for each kind of room:
   the small signs of daily use of a lived-in place (soot over a hearth, flour on a kitchen table, a rumpled blanket), or of the years on
   one left empty (cold ash, a cup on its side under the dust). Every sign is a stain, wear, litter lying flat, or a small thing on top of a
   piece the room has: never a thing standing on the floor, and never a piece, door, window or stair. place.mjs `promptText` puts a room's
   clause on its line and `settingWords` once in every prompt; frame.mjs (the ground) and stairs.mjs (a flight's sheet) say the same setting.
   Pure, no imports: the unit tests hold every room of the sweep to this table. */

/** The condition's tier: `lived` (someone lives or works there), `left` (abandoned, or a defiled crypt), `ruin` (roofless). */
export const TIERS = { kept: "lived", worn: "lived", tended: "lived", abandoned: "left", defiled: "left", crumbling: "ruin", fallen: "ruin" };
/** The condition a place is in, from its brief, else (the built-in sample, a hand-made place) from its flags. */
/** A place as one of its levels is: the crypt under a temple (0.22.0) is a crypt in a crypt's own state, whatever the temple above it is; any other
    level is the place's. Every painter's words about a level start here. */
export const asLevel = (place, floor) => { const b = floor?.outside === "rock" && place?.beneath; if (!b) return place; const { beneath, ruin, ...rest } = place;
  return { ...rest, kind: b.kind, condition: b.condition, crypt: b.state, lived: b.state !== "abandoned", brief: { ...place.brief, condition: b.state } }; };
export const conditionOf = place => (Object.hasOwn(TIERS, place?.brief?.condition ?? "") ? place.brief.condition : place?.ruin ?? place?.crypt ?? (place?.lived === false ? "abandoned" : "kept"));
export const tierOf = place => TIERS[conditionOf(place)] ?? "lived";
export const meansOf = place => (["humble", "comfortable", "grand"].includes(place?.brief?.means) ? place.brief.means : "comfortable");

/** The room's group, by its kit (furnish.mjs PURPOSES), else its purpose. */
const IN = {
  smithy: "smithy", kitchen: "greatkitchen kitchen living cottageroom homekitchen castlekitchen thkitchen", bakehouse: "bakehouse thbake", hall: "manorhall innroom houseplace plainplace commonroom taproom greathall castlehall hallchamber inndining manordining servantshall dining thhall", parlour: "manorparlour settleparlour parlour solar thwithdraw thlady gtsolar",
  entrance: "entrance", study: "manorstudy stewardroom study", bed: "innkeeper familychamber bedroom chamber innerroom parlourbed bestchamber sonchamber tavchamber masterbed manormaster lordchamber captain castlecaptain priestroom keeperroom thlord gtbower", guest: "guestroom thguest gtguest gtbarracks",
  plainbed: "dormitory servantrow upperservants sleepingroom nursery plainchamber apprentices sleeploft maidcloset servants farmhands maid children porter lodge fewchildren thchild thnurse thmaid thporter gtante gtmen", bunks: "bunkroom lordguard barracks barracksl garrison",
  guard: "guardroom gateguard innergate gatenook towerguard watchroom castlewatch cellguard thgate gtguard", arms: "armoury gatearms watchstore towerwalk gatewalkw gatewalke wtstore strongroom thstrong",
  store: "dairy scullery store fortstore keepstore towerstore mealstore sackstore alestore alefood stockroom pantry greatlarder poorale buttery cellar homecellar tavcellar winecellar granary binfloor thvault thwell gtstore gtcellar thlarder", loft: "loft dryloft", attic: "stairroom stairgarret garret lumber linenstore plaincloset thpress",
  coal: "coalcellar fuelstore", stable: "stable innstable coachhouse barn byre cowhouse farmstable haybarn thstable thbyre", brew: "innbrew brewhouse thbrew", kennels: "kennels", shop: "shop", shed: "shed cartshed", craft: "craftroom plaincraft", mill: "millroom stonefloor",
  chapel: "chapel nave sanctuary chapelnave chapelsanctuary sidechapel tombhouse gtchapel", vestry: "vestry recordroom", tomb: "tomb crypthall undercroft passage", cell: "cell", winch: "winchroom winchrooml",
  top: "rooftop keeproof towertop gateplatform gateplatforml", gate: "gate cartway"
};
const GROUP = new Map(Object.entries(IN).flatMap(([g, ks]) => ks.split(" ").map(k => [k, g])));
/** Rooms with no clause on purpose: ways through and stairs (their wear is the setting sentence's), and the curtain's own stone. */
export const EXCUSED = new Set(["screens", "undergallery", "backwalk", "corridor", "cellpassage", "stairway", "landing", "curtain", "walk", "wallstone",
  "lobby", "pit", "garderobe", "embrasure", "stairhead", "caphouse", "thwalk", "wallpass", "murderhole", "shrine"]);   /* (a shrine's one room has its words in holy.mjs `groundPrompt`) */   /* (and a tower house's wall-rooms and wall walk) */
export const groupOf = r => GROUP.get(String(r?.kit ?? "").toLowerCase()) ?? GROUP.get(String(r?.purpose ?? "").toLowerCase()) ?? null;

/* A sign: [the piece kinds it needs in the room (any of them; "" none), its words, one string or one a means, and where the kind alone
   doesn't say enough what that piece's label must hold (a loft's fleeces are bales, but no hay)]. A room says its first sign
   whose piece it has and one more, picked by the room's id, so eight bedrooms aren't all untidy the same way. */
const FIRE = ["hearth oven", "soot on the stone above the fire and ash on the hearthstone"];
/** The signs by tier (or, where one condition differs, by the condition) and group. */
export const SIGNS = {
  lived: {
    smithy: [["anvil stump", "black scale and cinders round the anvil"], ["forge", "scorch marks and coal dust on the floor before the forge"], ["trough", "a splashed wet patch by the trough"], ["bench", "iron filings along the workbench"]],
    kitchen: [["table desk", { humble: "flour and vegetable peelings on the scarred table", comfortable: "flour and vegetable peelings on the table", grand: "a dusting of flour and a few herb stalks on the scrubbed table" }, /table/i], FIRE,
      ["hearth oven", "the floor greasy and darkened before the fire"], ["", "the floor worn pale from the door to the fire"]],
    bakehouse: [["trough", "flour caked on the kneading trough and dusted over the floor"], FIRE],
    hall: [["table tablebench", { humble: "a few wooden cups and crusts left on the smoke-darkened tables", comfortable: "a few cups and trenchers left on the tables", grand: "a few pewter cups and a dish of fruit left on the waxed tables" }],
      ["", { humble: "the floor worn pale and uneven from the door to the tables", comfortable: "the floor worn pale from the door to the tables", grand: "clean strewn rushes trodden flat between door and tables" }], FIRE, ["bar casks", "wet rings and a dribble of ale by the casks"]],
    parlour: [["table desk", { humble: "mending and a spool of thread left on the table", comfortable: "a book left open and a cup on the table", grand: "a book left open and a small vase of dried flowers on the table" }, /table/i], ["desk", "a half-written letter and a quill on the desk", /desk/i], ["sideboard", "a cup and a few crumbs on the sideboard"], FIRE, ["rug", "the rug worn thin in the middle"], ["bench chair", "a creased cushion on a seat"]],
    entrance: [["", "a little dried mud on the floor and a path worn pale down the middle"]],
    study: [["desk", { humble: "ink spots and loose papers on the desk", comfortable: "ink spots, a quill and loose papers on the desk", grand: "ink spots, a quill, a wax seal and loose papers on the desk" }], ["shelves", "a gap and a leaning book on the shelves"], FIRE],
    bed: [["bed", { humble: "patched blankets a little rumpled", comfortable: "the blankets a little rumpled", grand: "the fine coverlet turned back and a little creased" }], ["bed", "a cloak thrown across the foot of the bed"], ["washstand", "a damp cloth and water drops on the washstand"], ["nightstand", "drips of candle wax on the bedside table"], ["", "the floor worn smooth between bed and door"], FIRE],
    guest: [["bed", "the bedding a little rumpled"], ["bed", "a traveller's cloak thrown across a bed"], ["bed", "a satchel lying on a bed"], ["washstand", "a damp cloth and water drops on the washstand"], ["", "boot scuffs across the floor"]],
    plainbed: [["bed", "patched blankets a little rumpled"], ["bed", "a folded smock on a bed"], ["chest", "a comb and a candle stub on a chest"], ["", "the bare floor scuffed between bed and door"]],
    bunks: [["bunk", "blankets rumpled on some bunks and folded on others"], ["table", "dice and a mug left on the table"], ["bunk", "a cloak thrown over the end of a bunk"], ["", "boot scuffs down the middle of the floor"]],
    guard: [["table desk", "a helm and a few dice left on the table", /table/i], ["rack", "a whetstone and oil stains by the rack"], ["brazier", "ash and small burns round the brazier"], ["", "boot scuffs from the door across the floor"], FIRE],
    arms: [["rack", "oil stains and metal dust under the rack"], ["bench", "an oily rag and a whetstone on the bench"], ["chest crate barrel", "scuffs where the stores are dragged out"], ["", "the floor scuffed by boots"]],
    store: [["sack bin", "a thin spill of grain on the floor", /grain|flour|wheat|barley|oats|meal/i], ["barrel casks", "scuffed tracks where casks are rolled"], ["sack", "drag marks where the sacks are pulled out"], ["shelves", "clean rings on the shelves where jars have been taken down", /jar|crock|preserve/i], ["", "scuffs from the door to the stores"]],
    loft: [["hay bales", "loose wisps of hay over the boards", /\bhay\b/i], ["", "dust and chaff between the boards"]],
    attic: [["chest shelves crate", "finger marks in the light dust on the lids and shelves"], ["", "a path worn through the light dust on the floor"]],
    coal: [["", "coal dust trodden across the floor and black hand marks on the wall"]],
    stable: [["stall", "trodden straw and droppings in the stalls"], ["hay bales", "wisps of hay strewn on the floor"], ["trough", "a wet patch by the trough"], ["", "hoof scrapes from the door to the stalls"]],
    brew: [["cauldron", "soot on the stones round the copper"], ["barrel casks", "wet rings and a dribble of ale by the casks"], ["", "spent grain trodden into the wet floor"]],
    kennels: [["kennel", "flattened straw and a gnawed bone in the kennels"], ["", "claw scratches on the floor"]],
    shop: [["counter", { humble: "the floor worn hollow before the counter", comfortable: "the floor worn pale before the counter", grand: "the clean-swept floor worn smooth before the counter" }], ["counter", "a few coins and a ball of twine on the counter"], ["table", "goods turned over on the tables by many hands"]],
    craft: [["table", "snips of cloth and loose thread on the cutting table", /cutting/i], ["", "threads and scraps of wool on the floor"], ["chair", "a half-sewn sleeve over the back of a chair"], FIRE],
    shed: [["bench", "wood shavings and sawdust under the workbench"], ["", "dried mud trodden in from the yard"]],
    mill: [["", "a film of pale flour over everything, with footprints through it"], ["sack", "small spills of meal by the sacks"], ["millstones", "a ring of meal round the millstones"]],
    chapel: [["candle altar pegs", "wax drips under the candles", /candle/i], ["altar", { humble: "the flags worn hollow before the altar", comfortable: "the flags worn hollow before the altar", grand: "a sprig of evergreen on the altar and the flags worn hollow before it" }], ["pew bench", "the seats worn smooth"], ["", "the floor worn pale from the door"]],
    vestry: [["desk chest wardrobe", "a folded stole and candle ends on the desk or chest"], ["", "a scuffed path from the door"]],
    tomb: [["candle brazier", "wax drips and a little soot by the flames"], ["sarcophagus altar", "a few dried flower petals on the stone"], ["", "the flags worn down the middle by mourners"]],
    cell: [["straw", "flattened straw and scratched tally marks low on the wall"]],
    winch: [["winch", "grease stains round the winch"], ["cauldron", "drips of pitch below the cauldron"]],
    top: [["brazier", "ash and scorched flags round the brazier"], ["", "the flags worn along the parapet where the watch walks"]],
    gate: [["", "cart ruts worn into the stone and mud trodden through"]]
  },
  /* what the prompt says already for an abandoned place is general (dust, cobwebs, cold hearths, no lamps); these are the room's own */
  left: {
    smithy: [["forge", "dead cinders and rust stains round the forge"], ["bench", "rusted scraps on the workbench"]],
    kitchen: [["hearth oven", "cold grey ash spilled on the hearthstone"], ["table desk", "a cracked bowl on its side on the table", /table/i], ["", "mouse droppings along the walls"]],
    bakehouse: [["hearth oven", "cold grey ash spilled before the ovens"], ["", "mouse droppings along the walls"]],
    hall: [["table tablebench", "a cup on its side and a cracked trencher under the dust on a table"], ["hearth", "cold grey ash spilled on the hearthstone"], ["", "a few dead leaves blown across the floor"]],
    parlour: [["hearth", "cold grey ash spilled on the hearthstone"], ["rug", "the rug moth-eaten to holes"], ["", "water stains on the floor"]],
    entrance: [["", "a few dead leaves blown across the floor"]],
    study: [["desk", "yellowed papers and a dried-out inkwell on the desk"], ["shelves", "mildewed books slumped on the shelves"]],
    bed: [["bed", "moth holes and mouse nests in what is left of the bedding"], ["washstand", "dust and a dead moth in the washstand's basin"], ["", "water stains on the floor"]],
    guest: [["bed", "mouse nests in what is left of the bedding"], ["", "water stains on the floor"]],
    plainbed: [["bed", "mouse nests in what is left of the bedding"], ["", "damp stains on the floor"]],
    bunks: [["bunk", "torn straw ticking spilling over the bunks"], ["table", "a cracked mug under the dust on the table"]],
    guard: [["table desk", "a dented, rusty helm under the dust on the table", /table/i], ["hearth brazier", "cold ash spilled round the dead fire"], ["", "dead leaves in the corners"]],
    arms: [["rack", "rust stains on the floor under the rack"], ["", "damp stains down the walls"]],
    store: [["sack", "gnawed holes and mouse droppings by the sacks"], ["barrel casks", "old dark stains under the casks"], ["shelves", "a broken crock on the shelves", /jar|crock|preserve/i], ["", "damp stains on the floor"]],
    loft: [["hay bales", "the hay grey and matted, bird droppings over it", /\bhay\b/i], ["", "bird droppings on the boards"]],
    attic: [["", "bird droppings and water stains on the boards"]],
    coal: [["", "damp black stains creeping over the floor"]],
    stable: [["stall", "old straw rotted to black mats in the stalls"], ["", "dead leaves blown across the floor"]],
    brew: [["cauldron", "old ash and dead leaves under the copper"], ["", "damp stains on the floor"]],
    kennels: [["", "rotted straw and old bones in the kennels"]],
    shop: [["counter", "a broken pair of scales under the dust on the counter"], ["shelves", "gaps and rat droppings on the shelves"]],
    craft: [["table", "a rusted pair of shears under the dust on the cutting table", /cutting/i], ["", "moth-eaten scraps of cloth on the floor"]],
    shed: [["", "dead leaves and rust stains on the floor"]],
    mill: [["", "caked, mouldy meal in the cracks of the floor"]],
    chapel: [["altar", "stubs of long-dead wax on the altar"], ["", "damp stains spreading over the flags"]],
    vestry: [["chest wardrobe desk", "scraps of rotted cloth on the chest or desk"]],
    tomb: [["niches", "crumbs of old mortar below the niches"], ["sarcophagus", "carved letters worn half away on the stone"], ["", "damp stains down the walls"]],
    cell: [["straw", "black mildew in the straw and on the wall behind it"]],
    winch: [["winch", "rust stains and frayed rope ends on the winch"]],
    top: [["", "moss between the flags and bird droppings along the parapet"]],
    gate: [["", "weeds and dead leaves in the old cart ruts"]]
  },
  /* a defiled crypt: someone has been here lately, and not to mourn (its groups not named here say the left ones) */
  defiled: {
    tomb: [["sarcophagus", "scrape marks on the stone where a lid was dragged"], ["niches", "crumbs of broken mortar below the niches"], ["", "muddy footprints across the flags"]],
    chapel: [["altar", "dark stains run down the altar"], ["", "muddy footprints across the flags"]]
  },
  /* a ruin's prompt says its weeds, moss, leaves and fallen stones; only what a room's old use still shows is added */
  ruin: {
    smithy: [["", "old cinders and rust stains trodden into the ground"]], kitchen: [["hearth", "old soot stains on the hearth's cracked stones"], ["", "shards of crockery lying flat among the weeds"]],
    hall: [["hearth", "old soot stains on the hearth's cracked stones"], ["", "shards of crockery lying flat among the weeds"]], stable: [["", "rusted nails and rotted straw trodden into the ground"]],
    store: [["", "rusted hoop iron lying flat among the weeds"]], chapel: [["", "moss filling the hollow worn in the flags"]], shop: [["", "shards of crockery lying flat among the weeds"]], mill: [["", "rotted grain husks in the cracks of the floor"]]
  }
};

const hashOf = str => [...String(str)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
const own = (r, p) => { const x = p.x + p.w / 2, y = p.y + p.h / 2; return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h; };
/** A room's clause, no full stop: up to two signs of its group and the place's tier whose pieces the room holds, in the place's means; ""
    for a room in no group, an excused one, or a tier that has nothing to add. The same room always gives the same words. Pure. */
export function livedWords(room, floor, place) {
  const g = groupOf(room), list = SIGNS[conditionOf(place)]?.[g] ?? SIGNS[tierOf(place)][g]; if (!list) return "";
  const pieces = (floor?.pieces ?? []).filter(p => own(room, p)), means = meansOf(place);
  const fit = list.filter(([need, , holds]) => !need || pieces.some(p => need.split(" ").includes(p.kind) && (!holds || holds.test(p.label ?? "")))).map(([, w]) => (typeof w === "string" ? w : w[means])); if (!fit.length) return "";
  const rest = fit.slice(1); return [fit[0], ...(rest.length ? [rest[hashOf(room.id) % rest.length]] : [])].join("; ");
}

/* the setting script in a few words: how the place's means and condition show in anything small the painter adds */
const MEANS_WORDS = { humble: ["of humble means", "plain, home-made things"], comfortable: ["of comfortable means", "solid, everyday things"], grand: ["of rich means", "few, fine things"] };
const STATE = { kept: "kept and lived in", worn: "worn, patched and lived in", tended: "tended and swept", abandoned: "abandoned for years", defiled: "broken open and defiled", crumbling: "a ruin for generations", fallen: "a ruin for generations" };
/** A place's kind without whom it is dressed for (a campaign's own names stay out of what else is told). Pure. */
/* (0.9.2: nobody is busy in a place left empty: "a busy smithy, a ruin for generations" read as a contradiction) */
export const kindShort = place => { const k = String(place?.kind ?? "place").replace(/, dressed for .*$/, "").replace(/ \(.*$/, ""); return tierOf(place) === "lived" ? k : k.replace(/\bbusy /, ""); };
/** What the place is, for the painter's own touches: its kind, condition and means. Pure. */
export function settingOf(place) {
  const c = conditionOf(place), k = kindShort(place), [m, things] = MEANS_WORDS[meansOf(place)], lived = TIERS[c] === "lived";   /* (a tomb holds no household's things) */
  return `${/kennels$/.test(k) ? "the" : /^[aeiou]/i.test(k) ? "an" : "a"} ${k}, ${STATE[c]}, ${lived ? "" : "once "}${m}${lived && !place?.crypt ? ` (${things})` : ""}`;
}
/** How the setting sentence begins, once in every prompt that has one (the unit tests count it). */
export const SETTING_HEAD = "The setting, for anything small you add:";
/** The one standing sentence about what the painter may add to a floor. `named` whether the rooms' lines carry their own signs; `tops`
    what the model says lies on which piece; `fires` the pieces with a fire. A ruin's furniture is wrecks: nothing is laid on them. Pure. */
export function settingWords(place, { named = false, tops = [], fires = [], open = false } = {}) {
  const tier = tierOf(place), wear = conditionOf(place) === "tended" ? "wear, wax drips, smooth-worn stone" : { lived: "stains, wear, scuffs, crumbs", left: "dust, stains, cracks, litter lying flat", ruin: "stains, cracks, moss, litter lying flat" }[tier];
  if (open) return `${SETTING_HEAD} ${settingOf(place)}. Small signs that fit it are welcome, lying flat: ${tier === "lived" ? "weather stains, a little moss and lichen in the joints, worn flags" : "stains, moss, cracks, dead leaves"}. Nothing that stands on the walk, the roofs or the walls: no pot, lamp, lantern, barrel or brazier, and no new door, window or stair.`;   /* 0.10.0: a tower's top in the open air (its drafts had pots and lamps on the leads) */
  return `${SETTING_HEAD} ${settingOf(place)}. ${named ? "Paint the signs named with the rooms; other small ones" : "Small signs"} that fit it are welcome: ${wear}${fires.length && tier === "lived" ? `, soot near ${fires.join(" and ")}` : ""}${tier === "ruin" ? "" : `, and small things lying on top of tables, benches, shelves and beds${tops.length ? ` (${tops.join("; ")})` : ""}`}. Nothing that stands on the floor or the ground, and no new, moved or missing furniture, door, window or stair.`;
}
/** The same for the open ground round a place (frame.mjs `surroundPrompt`). Pure. */
export const groundSetting = place => `${SETTING_HEAD} the ground round ${settingOf(place)}. Small signs that fit it are welcome: ${tierOf(place) === "lived" ? "trodden patches, mud, a few scattered leaves or wisps of straw" : "weeds creeping over the old paths, dead leaves, no ground kept clear by use"}. Nothing that stands up, and no new building, fence, door or stair.`;
/** The same for a flight's close-up sheet (stairs.mjs `stairsPrompt`): only the staircase itself is painted there. Pure. */
export const stairSetting = place => `${SETTING_HEAD} ${settingOf(place)}. Small signs that fit it are welcome on the staircase itself: ${tierOf(place) === "lived" ? "treads worn in the middle, scuffs, a little dust in the corners" : "thick dust, stains and cracked nosings"}. Nothing lies or stands on it, and nothing changes outside the two rectangles.`;
