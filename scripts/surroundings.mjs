/* The surroundings (0.12.0): what a place stands in and who lives there, as facts and tables. Pure: no Foundry globals, and no import of the
   builder, so every file may read it.
   - `FIELDS`: the brief's five facts (country, settlement, road, household, grows) and how `normalBrief` fills them.
   - `FITS`: where each kind of building is usual, and `fitsOf` / `noticesOf` for a brief.
   - `householdOf`: who sleeps there. `FARM_BUILDINGS`: a farm's buildings by what it grows or keeps.
   - `CLASSES` and `stampFacts`: the class, cover and span each finished place carries, so a check never reads a kind's or a room's name.
   - 0.14.0: `materialsOf` and `GLAZING`: what walls and roofs are made of and what is in the windows, by the country, the means and the
     class; `countryOfLand`: the country read from the land a place stands on. `stampFacts` writes them on every place.
   Nothing here moves a wall, a door or a piece. */

/* ---------- the five facts ---------- */
export const COUNTRIES = { farmland: "Open farmland", forest: "Forest", stony: "Stony hills or rock", wet: "Wet ground (marsh, river side)", dry: "Dry country" };
export const SETTLEMENTS = { alone: "Alone in the wilds", village: "A hamlet or village", smalltown: "A small town", largetown: "A large town", city: "A city" };
export const HOUSEHOLDS = { small: "A small family", large: "A large family of several generations" };
export const GROWS = { mixed: "A bit of everything", grain: "Grain", stock: "Cattle and sheep", hay: "Hay" };
/** Where a kind stands when nothing is said: a place where it is usual (check C48). A grand house's words say town house. */
export const HOME = { house: "village", smithy: "village", shop: "village", mill: "village", farm: "village", manor: "village", tavern: "village", shrine: "village", burial: "village",
  inn: "smalltown", chapel: "smalltown", temple: "largetown", castle: "alone", keep: "alone", palace: "alone", tower: "alone", crypt: "alone", hall: "alone" };
const homeOf = b => (b.kind === "house" && b.means === "grand" ? "smalltown" : HOME[b.kind] ?? "village");
const yes = v => v === true || v === "true" || v === "on" || v === "yes";

/** The five facts of a brief, each filled: `b` as given, `out` the brief so far (its kind, size and means are read). `grows` is a farm's only. */
export function surroundingsOf(b, out) {
  const pick = (v, table, dflt) => (Object.hasOwn(table, String(v)) ? String(v) : dflt);
  return { country: pick(b.country, COUNTRIES, "farmland"), settlement: pick(b.settlement, SETTLEMENTS, homeOf(out)), road: yes(b.road),
    household: pick(b.household, HOUSEHOLDS, out.size === "large" ? "large" : "small"), ...(out.kind === "farm" ? { grows: pick(b.grows, GROWS, "mixed") } : {}) };
}

/* ---------- what fits where ----------
   Every kind has a row and every settlement a cell, in SETTLEMENTS' order: "yes" usual, "no" unusual, "road" usual only on a busy through road,
   "served" usual only when it serves a garrison, an estate or a burial ground (the brief can't say so yet, so it is told as unusual).
   The kinds later releases bring have their rows now, so none can ship without saying where it belongs. */
const row = (...c) => Object.fromEntries(Object.keys(SETTLEMENTS).map((s, i) => [s, c[i]]));
export const FITS = {
  house: row("yes", "yes", "yes", "yes", "yes"), smithy: row("yes", "yes", "yes", "yes", "yes"), shop: row("no", "yes", "yes", "yes", "yes"),
  inn: row("road", "road", "yes", "yes", "yes"), manor: row("yes", "yes", "yes", "yes", "yes"), temple: row("no", "no", "yes", "yes", "yes"),
  tower: row("yes", "yes", "yes", "yes", "yes"), mill: row("yes", "yes", "yes", "yes", "yes"), farm: row("yes", "yes", "yes", "no", "no"),
  castle: row("yes", "yes", "yes", "yes", "yes"), keep: row("yes", "yes", "yes", "yes", "yes"), crypt: row("yes", "no", "no", "yes", "yes"),
  tavern: row("road", "yes", "yes", "yes", "yes"), shrine: row("yes", "yes", "yes", "yes", "yes"), chapel: row("yes", "served", "yes", "yes", "yes"),
  burial: row("yes", "yes", "yes", "yes", "yes"), palace: row("yes", "yes", "yes", "yes", "yes")
};
/* why a cell is unusual and what would be usual there: one sentence each, for the GM */
const WHY = {
  inn: { alone: "Away from a busy through road an inn has too few travellers to live on.", village: "A village keeps a tavern for its own people; an inn stands where a busy road brings travellers." },
  tavern: { alone: "A tavern lives on its neighbours, or on a busy road." },
  temple: { alone: "A staffed temple needs a town's people and money; out here a shrine would be usual.", village: "A village usually keeps a shrine; a staffed temple belongs to a town." },
  chapel: { village: "A village usually keeps a shrine; a chapel there serves a garrison, an estate or a burial ground." },
  crypt: { village: "A village buries its dead in a burial ground; a crypt belongs to a big temple, a city, or an old forgotten place.", smalltown: "A small town buries its dead in a burial ground; a crypt belongs to a big temple, a city, or an old forgotten place." },
  shop: { alone: "A shop needs neighbours to sell to." },
  farm: { largetown: "A farm stands outside a large town, with its fields round it.", city: "A farm stands outside a city, with its fields round it." }
};
/* the usual thing there instead: the dialog offers it once it is a kind that can be built (a tavern since 0.19.0) */
const USUAL = { inn: "tavern", temple: "shrine", chapel: "shrine", crypt: "burial" };

/** Which prison a castle's settlement gives it: a dungeon of cells where many arrests pass through, else one strong room beside the guard (a
    great castle's with a pit under a trapdoor in it). */
export const prisonOf = b => (["largetown", "city"].includes(b.settlement) ? "cells" : b.size === "large" ? "strong room and pit" : "strong room");
/** Whether a brief's kind is usual where it stands: { usual, cell, why, instead, prison? }. `instead`: the kind that would be usual. */
export function fitsOf(b) {
  const r = b.kind, cell = FITS[r]?.[b.settlement], usual = cell === "yes" || (cell === "served" && !!b.serves && b.serves !== "households") || (cell === "road" && !!b.road);
  return { usual, cell: cell ?? null, why: usual ? "" : WHY[r]?.[b.settlement] ?? "", instead: usual ? null : USUAL[r] ?? null, ...(b.kind === "castle" ? { prison: prisonOf(b) } : {}) };
}
/** The dialog's lines about a brief: one for an unusual cell, one for the prison a castle's settlement gives it. Nothing the
    GM picked is changed. */
export function noticesOf(b) {
  const out = [], f = fitsOf(b), r = b.kind, name = `${/^[aeiou]/.test(r) ? "An" : "A"} ${r}`, where = { alone: "alone in the wilds", village: "in a hamlet or village", smalltown: "in a small town", largetown: "in a large town", city: "in a city" }[b.settlement];
  if (!f.usual && f.cell) out.push(`${name} is unusual ${where}. ${f.why} Built as you ask.`);
  if (b.kind === "castle") out.push(f.prison === "cells" ? "Built with a row of cells under its keep, for a big town's arrests." : `Built with just a strong room by the guard${b.size === "large" ? " and a pit under it" : ""}, as it rarely holds anyone. For a row of cells under its keep, pick a large town or a city.`);
  return out;
}

/* ---------- who sleeps here ----------
   Every number is Angel's own, not measured: RP-5 sets them against the study's inventories before they become a limit. [fewest, most]. */
export const FAMILY = { small: [4, 5], large: [8, 10] };   /* two adults and two or three children; three generations */
const BY_SIZE = { hands: { small: 0, medium: 2, large: 4 }, innStaff: { small: 2, medium: 4, large: 6 }, manorStaff: { small: 4, medium: 8, large: 12 } };
const HOUSE_STAFF = { humble: 0, comfortable: 1, grand: 3 };
/** Who sleeps in a brief's place besides its guests: { family: [lo, hi], servants, hands, priest, need }, `need` the fewest beds (a double one
    is two), or null where nobody's household is known (a garrison's beds are as built; a crypt's people need none). */
export function householdOf(b) {
  const who = (family, more = {}) => { const o = { family, servants: 0, hands: 0, priest: 0, ...more }; return { ...o, need: o.family[0] + o.servants + o.hands + o.priest }; };
  const F = FAMILY[b.household] ?? FAMILY.small;
  switch (b.kind) {
    case "house": return who(F, { servants: HOUSE_STAFF[b.means] ?? 0 });
    case "smithy": case "shop": case "tavern": return who(F);
    case "mill": return b.size === "small" ? who([0, 0]) : who(F);   /* a small mill stands alone: the miller lives in the village */
    case "farm": return who(F, { hands: BY_SIZE.hands[b.size] });
    case "inn": return who([3, 4], { servants: BY_SIZE.innStaff[b.size] });
    /* (0.20.0: a poor lord keeps fewer servants: eight in a large house, two in a small one: Angel's pick) */
    case "manor": return who([4, 6], { servants: b.means !== "humble" ? BY_SIZE.manorStaff[b.size] : { small: 2, medium: 6, large: 8 }[b.size] });
    case "temple": return who([0, 0], { priest: b.size === "small" ? 0 : 1 });   /* (a small temple's priest lives in the town) */
    case "chapel": return who([0, 0], { priest: b.size === "large" ? 1 : 0 });   /* (its keeper lives nearby but at a large one) */
    default: return null;
  }
}

/* ---------- a farm's buildings by what it grows or keeps ----------
   Only the threshing barn is measured in the study; the rest is Angel's. `bays`: a barn's length. Nothing builds from it until RP-8. */
const barn = (bays, extra = {}) => ({ is: "threshing barn", bays, ...extra }), cow = { is: "cow house" }, stable = { is: "stable" }, hayBarn = { is: "hay barn" }, granary = { is: "granary" };
export const FARM_BUILDINGS = {
  mixed: { small: [barn(3, { leanTo: "cow house" })], medium: [barn(5), cow], large: [barn(5), cow, stable, hayBarn] },
  grain: { small: [barn(3, { leanTo: "ox house" })], medium: [barn(5), granary, stable], large: [barn(5), granary, { is: "cart shed" }, stable] },
  stock: { small: [cow], medium: [cow, stable], large: [cow, stable, hayBarn] },
  hay: { small: [hayBarn, { is: "stable", small: true }], medium: [hayBarn, cow], large: [hayBarn, hayBarn, cow, stable] }
};
/** Whether a farm keeps cows: its house has a dairy then, and only then (Fable review 113). */
export const keepsCows = b => (farmBuildingsOf(b) ?? []).some(p => /cow house/.test(`${p.is} ${p.leanTo ?? ""}`));
export const farmBuildingsOf = b => (b.kind === "farm" ? FARM_BUILDINGS[b.grows]?.[b.size] ?? null : null);

/* ---------- the facts a finished place carries ----------
   `cls` stands on each building of a site or castle, on a level that differs from the building over it (a cellar), and on the place itself (a
   lone building, or a castle's own walls). A room's `cover`: roofed (a timber floor or roof over it), vaulted (a stone vault), open (to the
   sky) or solid (stone nobody enters); its `span`: the widest clear strip it may have. */
export const CLASSES = ["dwelling", "trade", "great", "strong", "holy", "farmwork", "under"];
export const COVERS = ["roofed", "vaulted", "open", "solid"];
/** The facts a kind's own room entry may carry over its purpose's: `span` may be a number or one by means (a grand manor's hall). */
export function entryFacts(e, means) {
  const span = e.span && typeof e.span === "object" ? e.span[means] : e.span;
  return { ...(e.cover ? { cover: e.cover } : {}), ...(span ? { span } : {}), ...(e.best ? { best: true } : {}), ...(e.hotWork ? { hotWork: true } : {}) };
}
/* ---------- 0.14.0: what it is built of ----------
   The owner (2026-12-22): "I would honestly use whatever materials is most common in the area". The country gives what is at hand, the means
   how well it is used. Dry country is thin: one study picture and no measured plans, so it is never read from a spot. [walls, roof] each. */
const WALLS_FRAME = "a timber frame filled with pale clay daub";
export const WALLS = {
  frame: WALLS_FRAME, footed: "a timber frame filled with pale clay daub, set on low stonework no wider than itself", log: "squared logs laid one on another", framestone: "timber framing over a lower wall of stone, both of one width",
  fieldstone: "rough fieldstone", mortared: "mortared fieldstone", dressed: "dressed stone", mudbrick: "sun-dried mud brick", limewashed: "limewashed mud brick"
};
/** The same walls from an upper floor, where the stonework at their foot is out of sight (place.mjs says these there). */
export const WALLS_ABOVE = { footed: WALLS_FRAME, framestone: WALLS_FRAME };
/** Which walls read as stone to the painters (the rest as timber): frame.mjs `draftWalls`. */
export const STONY_WALLS = ["fieldstone", "mortared", "dressed", "mudbrick", "limewashed"];
export const MATERIALS = {
  farmland: { humble: ["frame", "thatch"], comfortable: ["footed", "thatch"], grand: ["footed", "tile"] },
  forest: { humble: ["log", "board"], comfortable: ["frame", "shingles"], grand: ["framestone", "shingles"] },
  stony: { humble: ["fieldstone", "sod"], comfortable: ["mortared", "slabs"], grand: ["dressed", "slate"] },
  wet: { humble: ["frame", "reed"], comfortable: ["footed", "reed"], grand: ["footed", "tile"] },
  dry: { humble: ["mudbrick", "earth"], comfortable: ["limewashed", "earth"], grand: ["limewashed", "earth"] }
};
const STONE_BY = { humble: "fieldstone", comfortable: "mortared", grand: "dressed" }, THATCHES = ["thatch", "reed"];
/* a house in a town is never under thatch or turf, for fear of fire: a poor one's cover, any other's (0.18.0; 0.19.0: a smithy's, a shop's and a
   tavern's too) */
const TOWN_ROOFS = { thatch: ["board", "tile"], reed: ["board", "tile"], sod: ["board", "slabs"] }, TOWN_KINDS = ["house", "smithy", "shop", "tavern"];
/** What one part is built of: { walls, roof }. A strong or a holy part keeps its stone walls, a holy one takes the rich household's roof, and
    no fire that works all day burns under thatch. */
export function materialsOf({ country, means, kind, settlement }, { cls = null, hotWork = false } = {}) {
  const T = MATERIALS[country] ?? MATERIALS.farmland, [w, r] = T[means] ?? T.humble, stone = cls === "strong" || cls === "holy", roof = stone ? T.grand[1] : r;
  const town = !stone && !hotWork && TOWN_KINDS.includes(kind) && ["smalltown", "largetown", "city"].includes(settlement) && TOWN_ROOFS[roof];
  return { walls: stone ? STONE_BY[means] ?? STONE_BY.humble : w, roof: hotWork && THATCHES.includes(roof) ? "shingles" : town ? town[means === "humble" ? 0 : 1] : roof };
}

/* what stands in a window: plain board shutters and no glass, small leaded panes, or glass. By class and means: [everywhere, the best room]. */
const same = g => [g, g];
export const GLAZING = {
  dwelling: { humble: same("shutters"), comfortable: same("small"), grand: same("glass") },
  trade: { humble: ["shutters", "small"], comfortable: same("small"), grand: same("glass") },
  great: { humble: ["shutters", "small"], comfortable: same("small"), grand: same("glass") },
  holy: { humble: ["shutters", "small"], comfortable: same("glass"), grand: same("glass") },
  farmwork: { humble: same("shutters"), comfortable: same("shutters"), grand: same("shutters") },
  strong: { humble: same("small"), comfortable: same("small"), grand: ["small", "glass"] }
};
/** What is in a window of a class of building: "shutters", "small" or "glass", null where none belongs (under the ground). A strong place's best
    rooms are its halls and chambers, and the window seats off them; every other class's the one its kind marks `best`. A room whose fire works
    all day (a forge, a bakehouse) has shutters whatever the means: it wants the air more than the light. */
export const glazingOf = (cls, means, room = null) => { const g = (GLAZING[cls] ?? {})[means]; if (!g) return null; if (room?.hotWork) return "shutters";
  return g[room?.best || (cls === "holy" && ["nave", "sanctuary"].includes(room?.purpose) && !/^chapel/.test(room.kit ?? "")) || (cls === "strong" && (["public", "private"].includes(room?.zone) || (room?.purpose === "embrasure" && !/^the splayed recess/.test(room.label ?? "")))) ? 1 : 0]; };

/* Survey Sheet's terrain codes (its land.mjs T; the read's `grids.terrain`) */
const TERRAIN = ["fields", "rough", "woods", "old", "damp", "water", "hills", "bad", "crag", "snow"];
const COUNTRY_OF = { fields: "farmland", rough: "farmland", woods: "forest", old: "forest", damp: "wet", hills: "stony", bad: "stony", crag: "stony", snow: "stony" };
/** The country a read of the land lies in: what most of it is, over the whole read (water aside: a river runs through any country). The
    commonest country, not the commonest terrain, so woods and old woods count together. */
export function countryOfLand(land) {
  const names = land?.terrainCodes ? Object.fromEntries(Object.entries(land.terrainCodes).map(([k, v]) => [v, k])) : TERRAIN, mix = {};
  for (const t of land?.grids?.terrain ?? []) { const c = COUNTRY_OF[names[t] ?? "rough"] ?? (names[t] === "water" ? null : "farmland"); if (c) mix[c] = (mix[c] ?? 0) + 1; }
  return Object.entries(mix).sort((a, b) => b[1] - a[1])[0]?.[0] ?? COUNTRY_OF[land?.ground?.main] ?? "farmland";
}

/** The ground of dry country: `tex` and words as yard.mjs `GROUND`'s. */
export const DRY_GROUND = { ground: "dry", groundWords: "bare, pale, sun-baked earth with small stones and a few thin tufts of dry yellow grass" };

/** The class of a room: its level's own, else its building's, else the place's. */
export const classOf = (place, floor, room) => floor.cls ?? (room.bld != null ? place.buildings?.find(b => b.id === room.bld)?.cls : undefined) ?? place.cls ?? null;

/** Writes the facts on a finished place, before any ruin breaks it (a ruin is judged as the building it was). `rooms`: brief.mjs's ROOMS.
    A layout that has an axis marks its room `axis: "<the kind of piece it runs to>"`; here it becomes the line down the room, from the middle of
    the end wall away from that piece to the piece's middle. */
export function stampFacts(place, rooms) {
  for (const f of place.floors) {
    if ((f.elev ?? 0) < 0 && !f.cls) f.cls = "under";
    for (const r of f.rooms) {
      const R = rooms[r.purpose] ?? {};
      r.cover ??= R.cover; r.span ??= R.span; if (R.hotWork) r.hotWork = true;
      if (f.cls === "under" && r.cover === "roofed") r.cover = "vaulted";   /* what stands under the ground carries the ground */
      if (typeof r.axis === "string") {
        const q = f.pieces.filter(p => p.kind === r.axis && p.bld === r.bld).sort((a, b) => b.w * b.h - a.w * a.h)[0];
        if (!q) { delete r.axis; continue; }
        const [tx, ty] = [q.x + q.w / 2, q.y + q.h / 2], mx = r.x + r.w / 2, my = r.y + r.h / 2;
        r.axis = Math.abs(tx - mx) > Math.abs(ty - my) ? [[tx > mx ? r.x : r.x + r.w, my], [tx, my]] : [[mx, ty > my ? r.y : r.y + r.h], [mx, ty]];
      }
    }
  }
  stampWindows(place); stampRoofs(place);
  /* dry country's own ground, as its walls and roofs are its own; every other place's ground is a spot's, read from the land, or grass */
  if (place.brief?.country === "dry" && !place.castle && !place.keep && place.yard && !place.yard.groundWords) place.yard = { ...place.yard, ...DRY_GROUND };
  /* (0.21.0: nor does grass grow through a dry ruin's floor) */
  if (place.brief?.country === "dry" && place.condition) place.condition = place.condition.replace("weeds and grass growing through the floor", "blown sand and dust drifted over the floor").replace("grass and weeds over most of the floor", "blown sand and dust over most of the floor");
  return place;
}

/* the rooms an opening is cut into, and the one it lights */
const roomsAt = (f, o) => { const h = o.a[1] === o.b[1], x = (o.a[0] + o.b[0]) / 2, y = (o.a[1] + o.b[1]) / 2; return (h ? [[x, y - 0.5], [x, y + 0.5]] : [[x - 0.5, y], [x + 0.5, y]]).map(([px, py]) => f.rooms.find(r => px > r.x && px < r.x + r.w && py > r.y && py < r.y + r.h)).filter(Boolean); };
export const litRoom = (f, o) => { const rs = roomsAt(f, o); return rs.find(r => !r.solid && r.cover !== "solid" && (o.bld == null || r.bld === o.bld)) ?? rs.find(r => !r.solid && r.cover !== "solid") ?? null; };
/** Writes on every window what is in it (`glazing`): "slit" for an arrow slit, else the table's. A window through a keep's thick wall is two
    openings: the outer face, which lights no room itself, takes what its inner face has. */
function stampWindows(place) {
  const means = place.brief?.means ?? "humble";
  for (const f of place.floors) {
    const wins = f.openings.filter(o => o.kind === "window"), mid = o => [(o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2], blind = [];
    for (const o of wins) { const r = o.slit ? null : litRoom(f, o); if (o.slit) o.glazing = "slit"; else if (/shutters closed/.test(o.label ?? "")) o.glazing = "shutters";   /* (a mill's, over its wheel) */
      else if (!r) blind.push(o); else o.glazing = glazingOf(classOf(place, f, r), means, r) ?? "shutters"; }
    for (const o of blind) { const [x, y] = mid(o), near = wins.filter(q => !blind.includes(q) && !q.slit).map(q => { const [a, b] = mid(q); return { q, d: Math.hypot(a - x, b - y) }; }).filter(e => e.d < 1.6).sort((a, b) => a.d - b.d)[0];
      const cls = place.buildings?.find(b => b.id === o.bld)?.cls ?? place.cls; o.glazing = near?.q.glazing ?? glazingOf(cls, means) ?? "shutters"; }
  }
}

/* the pieces that burn all day and need a way out for their smoke, and how far a fire's own chimney may stand from it: through its wall, a thick one's too */
const FIRES = new Set(["hearth", "forge", "oven"]), FLUE_REACH = 0.3, FLUE_REACH_THICK = 2.2;
/* what an old castle or keep label says its roof is of (roofsheet.mjs `coveringOf` reads the same words) */
const saidCover = r => (/thatch/.test(r.label ?? "") ? "thatch" : /slate/.test(r.label ?? "") ? "slate" : /stone slab/.test(r.label ?? "") ? "slabs" : "shingles");
/** 0.22.0: a poor shrine under a roof on posts is a hut of the country's own stuff, not a stone holy house. */
export const hutOf = (place, floors) => !!place.ground && place.brief?.means === "humble" && floors.reduce((s, e) => s + e.rooms.reduce((a, r) => a + r.w * r.h, 0), 0) < 10;
/** Writes what each part above ground is built of and how it is roofed: `materials` { walls, roof } and `roofRecords`, one a range: { box, form,
    cover, stacks }, on each building of a site (on the place itself when it is one building), whether or not a picture shows the roof. Every roof a
    floor shows gets the same `cover`. A castle's and a keep's keep the roofs their own builders gave them, and their own stone. `form` "open": a
    platform walled by its parapet; "flat": an earth roof. */
function stampRoofs(place) {
  const own = !!(place.castle || place.keep), brief = place.brief ?? {}, up = place.floors.filter(f => (f.elev ?? 0) >= 0), parts = place.buildings?.length ? place.buildings : [null];
  const boxOf = q => ({ x: q.x, y: q.y, w: q.w, h: q.h }), k = b => [b.x, b.y, b.w, b.h].map(v => Math.round(v * 100)).join(), once = list => [...new Map(list.map(b => [k(b), b])).values()];
  for (const B of parts) {
    const mine = q => (B ? q.bld === B.id : true), home = B ?? place, floors = up.map(f => ({ f, rooms: f.rooms.filter(r => mine(r) && !r.solid) })).filter(e => e.rooms.length); if (!floors.length) continue;
    const top = floors.at(0) && floors.reduce((a, b) => ((b.f.elev ?? 0) > (a.f.elev ?? 0) ? b : a)), ground = floors.reduce((a, b) => ((b.f.elev ?? 0) < (a.f.elev ?? 0) ? b : a));
    const cls = B?.cls ?? ground.f.cls ?? place.cls, stacks = once(up.flatMap(f => f.pieces.filter(p => p.kind === "chimney" && mine(p)).map(boxOf)));
    const shown = up.flatMap(f => (f.roofs ?? []).filter(r => !r.flat && mine(r))), open = top.rooms.every(r => r.cover === "open");
    const M = materialsOf(brief, { cls: hutOf(place, floors) ? null : cls, hotWork: floors.some(e => e.rooms.some(r => r.hotWork)) }), cover = own ? null : M.roof, earth = cover === "earth";
    if (!own) home.materials = M;
    for (const r of shown) { r.cover = own ? saidCover(r) : cover; if (earth) r.form = "flat"; }
    const x0 = Math.min(...top.rooms.map(r => r.x)), y0 = Math.min(...top.rooms.map(r => r.y)), x1 = Math.max(...top.rooms.map(r => r.x + r.w)), y1 = Math.max(...top.rooms.map(r => r.y + r.h));
    /* 0.18.0: a home's ranges are its roofs, each its own record */
    const records = home.ranges ? home.ranges.map(r => ({ range: r.id, box: boxOf(r), form: earth ? "flat" : r.form, cover })) : once(shown.map(boxOf)).map(b => { const r = shown.find(q => k(q) === k(b)); return { box: b, form: r.form ?? "gable", cover: r.cover }; });
    /* the range over its own top floor, where no roof seen from another floor is that one (a building alone, a workshop's lean-to beside it) */
    if (!home.ranges && !records.some(r => r.box.x <= x0 + 0.01 && r.box.y <= y0 + 0.01 && r.box.x + r.box.w >= x1 - 0.01 && r.box.y + r.box.h >= y1 - 0.01) && !(own && records.length && !open))
      records.unshift({ box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, form: open ? "open" : earth ? "flat" : !own && (brief.means === "grand" || brief.kind === "manor") ? "hip" : "gable", cover: open ? "flags" : own ? "shingles" : cover });
    const hit = (a, b) => a.x < b.x + b.w + 0.3 && b.x < a.x + a.w + 0.3 && a.y < b.y + b.h + 0.3 && b.y < a.y + a.h + 0.3;
    /* 0.15.0: each stack on the range it stands at or, on a thick wall's far side, the nearest; and a fire with no chimney of its own (a lean-to's
       bread oven, a second oven) has a small stack up through the roof right over it */
    const gap = (a, b) => Math.max(0, a.x - b.x - b.w, b.x - a.x - a.w) + Math.max(0, a.y - b.y - b.h, b.y - a.y - a.h), nearest = s => records.reduce((a, r) => (gap(s, r.box) < gap(s, a.box) ? r : a));
    const pieces = floors.flatMap(e => e.f.pieces.filter(p => mine(p))), over = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    const tops = once(pieces.filter(p => p.kind === "chimney").map(p => ({ ...boxOf(p), z: p.z, label: p.label, color: p.color, id: p.id })));
    for (const q of pieces.filter(p => FIRES.has(p.kind) && !p.id?.startsWith("yard-") && !p.fallen)) if (!stacks.some(s => gap(s, q) < (place.keep ? FLUE_REACH_THICK : FLUE_REACH))) {
      const w = Math.min(1, q.w), h = Math.min(1, q.h), said = ground.f.rooms.find(r => mine(r) && over(r, q))?.label ?? "the room";
      tops.push({ x: Math.round((q.x + (q.w - w) / 2) * 1000) / 1000, y: Math.round((q.y + (q.h - h) / 2) * 1000) / 1000, w, h, z: 16, label: `the ${q.kind === "hearth" ? "fire" : q.kind}'s stone chimney over ${said}`, color: place.keep ? "#85837d" : "#6b5a50", id: `${q.id}-flue`, flue: true }); }
    /* (a home's stack stands on one of its ranges: the one it is most in, else the nearest) */
    const share = (s, b) => Math.max(0, Math.min(s.x + s.w, b.x + b.w) - Math.max(s.x, b.x)) * Math.max(0, Math.min(s.y + s.h, b.y + b.h) - Math.max(s.y, b.y));
    const stands = s => records.reduce((a, r) => (share(s, r.box) > share(s, a.box) + 0.01 || (share(s, a.box) < 0.01 && gap(s, r.box) < gap(s, a.box)) ? r : a));
    if (home.ranges) home.roofRecords = records.map(r => ({ ...r, stacks: tops.filter(s => stands(s) === r).map(boxOf) }));
    else home.roofRecords = records.map(r => ({ ...r, stacks: tops.filter(s => hit(s, r.box) || (nearest(s) === r && !records.some(q => hit(s, q.box)))).map(boxOf) }));
    /* and what a picture of a floor above shows of them: the stacks of every lower roof it sees, but for those this floor carries itself (0.16.0: a castle's ward buildings too) */
    for (const f of up) for (const r of f.roofs ?? []) if (!r.flat && mine(r)) { const rec = home.roofRecords.find(q => (r.range ? q.range === r.range : k(q.box) === k(boxOf(r))));
      const seen = tops.filter(s => (rec?.stacks ?? []).some(b => k(b) === k(s)) && (s.flue || !place.keep) && !f.pieces.some(p => p.kind === "chimney" && over(p, s))); if (seen.length) r.stacks = seen.map(({ flue, ...s }) => s); }
  }
  /* a castle's own walls, in no building: open to the sky */
  if (own && place.buildings?.length) { const r = up.flatMap(f => f.rooms.filter(r => r.bld == null)); if (r.length) { const x = Math.min(...r.map(q => q.x)), y = Math.min(...r.map(q => q.y));
    place.roofRecords = [{ box: { x, y, w: Math.max(...r.map(q => q.x + q.w)) - x, h: Math.max(...r.map(q => q.y + q.h)) - y }, form: "open", cover: "flags", stacks: [] }]; } }
}
