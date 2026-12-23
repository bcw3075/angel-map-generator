/* The surroundings (0.12.0): what a place stands in and who lives there, as facts and tables. Pure: no Foundry globals, and no import of the
   builder, so every file may read it.
   - `FIELDS`: the brief's five facts (country, settlement, road, household, grows) and how `normalBrief` fills them.
   - `FITS`: where each kind of building is usual, and `fitsOf` / `noticesOf` for a brief.
   - `householdOf`: who sleeps there. `FARM_BUILDINGS`: a farm's buildings by what it grows or keeps.
   - `CLASSES` and `stampFacts`: the class, cover and span each finished place carries, so a check never reads a kind's or a room's name.
   Nothing here changes what is built: later releases read these tables. */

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
/* the usual thing a later release builds instead: the dialog offers it from then on */
const USUAL = { inn: "tavern", temple: "shrine", chapel: "shrine", crypt: "burial" };

/** The row a brief reads: a small temple is the wayside chapel its own words call it. */
const fitsRow = b => (b.kind === "temple" && b.size === "small" ? "chapel" : b.kind);
/** Which prison a castle's settlement gives it: a dungeon of cells where many arrests pass through, else one strong room beside the guard (a
    great castle's with a pit under a trapdoor in it). */
export const prisonOf = b => (["largetown", "city"].includes(b.settlement) ? "cells" : b.size === "large" ? "strong room and pit" : "strong room");
/** Whether a brief's kind is usual where it stands: { usual, cell, why, instead, prison? }. `instead`: the kind that would be usual. */
export function fitsOf(b) {
  const r = fitsRow(b), cell = FITS[r]?.[b.settlement], usual = cell === "yes" || (cell === "road" && !!b.road);
  return { usual, cell: cell ?? null, why: usual ? "" : WHY[r]?.[b.settlement] ?? "", instead: usual ? null : USUAL[r] ?? null, ...(b.kind === "castle" ? { prison: prisonOf(b) } : {}) };
}
/** The dialog's lines about a brief: one for an unusual cell, one for a castle whose built cells its settlement would not give it. Nothing the
    GM picked is changed. */
export function noticesOf(b) {
  const out = [], f = fitsOf(b), r = fitsRow(b), name = `${/^[aeiou]/.test(r) ? "An" : "A"} ${r}`, where = { alone: "alone in the wilds", village: "in a hamlet or village", smalltown: "in a small town", largetown: "in a large town", city: "in a city" }[b.settlement];
  if (!f.usual && f.cell) out.push(`${name} is unusual ${where}. ${f.why} It is built as you ask.`);
  if (b.kind === "castle" && b.size !== "small" && f.prison !== "cells") out.push(`This castle has a row of cells under its keep. A castle ${where} usually has ${b.size === "large" ? "one strong room and a pit" : "one strong room by the guard"}, because few prisoners pass through; cells belong to a castle in a large town or a city. For now it is built with its cells.`);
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
    case "manor": return who([4, 6], { servants: BY_SIZE.manorStaff[b.size] });
    case "temple": return who([0, 0], { priest: b.size === "small" ? 0 : 1 });   /* a wayside chapel's keeper lives elsewhere */
    default: return null;
  }
}

/* ---------- a farm's buildings by what it grows or keeps ----------
   Only the threshing barn is measured in the study; the rest is Angel's. `bays`: a barn's length. Nothing builds from it until RP-8. */
const barn = (bays, extra = {}) => ({ is: "threshing barn", bays, ...extra }), cow = { is: "cow house" }, stable = { is: "stable" }, hayBarn = { is: "hay barn" }, granary = { is: "granary" };
export const FARM_BUILDINGS = {
  mixed: { small: [barn(3, { leanTo: "cow house" })], medium: [barn(5), cow], large: [barn(5), cow, stable, hayBarn] },
  grain: { small: [barn(3)], medium: [barn(5), granary], large: [barn(5), granary, { is: "cart shed" }] },
  stock: { small: [cow], medium: [cow, stable], large: [cow, stable, hayBarn] },
  hay: { small: [hayBarn, { is: "stable", small: true }], medium: [hayBarn, cow], large: [hayBarn, hayBarn, cow, stable] }
};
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
  return place;
}
