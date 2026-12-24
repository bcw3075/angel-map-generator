/* Smithies, shops and taverns laid out as ranges (0.19.0, plan RP-6), and the mill building as one. `tradePlan` returns what ranges.mjs `homePlan`
   does (rooms, ranges, stack, stair or ladder, fixed doors), so brief.mjs `shellFromBrief`, `homeFloors` and `turnHome` build it as they build a home.
   The place of work is a range of its own, 6 deep and longer than wide, with its own wide door; the home is a range beside or behind it, each under
   its own roof, a door between them. Never side by side under one roof.
   A smithy's and a shop's forms, one by the layout number from those that suit the size and the settlement:
     line    small: the home and the work in one line along the road. A shop as deep as its home shares its roof
     yard    the home stands back along a forecourt, the work a wing before its kitchen, gable and wide door to the road
     street  the same plan turned: the work runs along the street with its door and windows on it, the home runs back behind
     gable   a town shop: gable end to the street, the shop at the road, the main room and the kitchen in line behind it, chambers over all
   A tavern: kitchen, taproom and keeper's room in line under a loft; or, under a full upper floor, the keeper's room, the kitchen with the stair and
   the taproom, in a town gable end to the street with the taproom at the road.
   Pure logic, no Foundry globals. The sizes are Angel's own, inside the ranges ROOMS gives. */
import { DEEP, LONGEST, TOWNS, setDown } from "./ranges.mjs";

/** How deep a place of work is, wall to wall: one span. */
export const WORK_DEEP = 6;
/** How long a workshop or a shop floor is: [fewest, most] squares, by size. */
export const WORK_LONG = { smithy: { small: [8, 9], medium: [10, 11], large: [12, 13] }, shop: { small: [8, 9], medium: [10, 11], large: [12, 14] } };
/** How long a taproom is, for its tables; two more (13 at most) where the cellar steps go down from it. */
export const TAP_LONG = { small: [10, 10], medium: [11, 11], large: [13, 13] };
const WHO = { smithy: "smith", shop: "shopkeeper", tavern: "keeper" };

export function tradePlan(brief, rand) {
  const up = brief.upper ?? 0, loft = !!brief.loft && !up, poor = brief.means === "humble", grand = brief.means === "grand", many = brief.household === "large", big = { small: 0, medium: 1, large: 2 }[brief.size], town = TOWNS.has(brief.settlement), who = WHO[brief.kind];
  const some = ([lo, hi]) => lo + Math.floor(rand() * (hi - lo + 1)), pick = list => list[Math.floor(rand() * list.length)];
  /* a GM who wants one floor sleeps the family on it, in chambers of their own behind; a ruin keeps its plan, its chambers fallen in */
  const lone = !up && !loft && !["crumbling", "fallen"].includes(brief.condition);
  let bay = up > 1 ? 5 : 4;
  const rooms = [], ranges = [], doors = [], seen = {}, plain = poor ? { kit: "plainchamber" } : {};
  const room = (purpose, x, y, w, h, more = {}) => { seen[purpose] = (seen[purpose] ?? 0) + 1; const r = { purpose, nth: seen[purpose], x, y, w, h, ...more }; rooms.push(r); return r; };
  const range = (id, x, y, w, h, ridge, form, label) => ranges.push({ id, x, y, w, h, ...(form === "leanto" ? { high: ridge } : { ridge }), form, label });
  const lean = (purpose, x, w, more, what) => { room(purpose, x, -3, w, 3, more); range("leanto", x, -3, w, 3, "s", "leanto", `the lean-to roof over ${what}`); };
  const chamber = (x, w, more, id = "wing") => { room("bedroom", x, -5, w, 5, more); range(id, x, -5, w, 5, "y", "gable", "the lower roof of the chamber behind"); };
  const children = { kit: many ? "children" : "fewchildren", label: "the children's chamber" }, best = { purpose: "bedroom", kit: poor ? "plainchamber" : "bestchamber", label: "the best chamber" };
  /* the servants of a house carried up two floors sleep at its top, and nobody who pays for a bed */
  const garret = { a: { purpose: "store", kit: "garret", label: "the garret store" }, b: { purpose: "bedroom", kit: "servants", label: "the servants' chamber" } };

  if (brief.kind === "tavern") {
    const d = WORK_DEEP, tapLong = Math.min(13, some(TAP_LONG[brief.size]) + (brief.cellar ? 2 : 0)), side = rand(), turned = up && (town || side < 0.3) ? { mirror: rand() < 0.5 } : null, flip = turned ? false : rand() < 0.5;
    const keeper = { label: "the keeper's room", kit: poor ? "plainchamber" : "parlourbed" };
    let first, living, stack, f, f2 = null, box = null, L;
    if (up) {
      /* the kitchen between, its stair against the back wall; its fire and the taproom's back to back, the way through to the bar beside them */
      const kitchen = 7, kb = Math.min(6, LONGEST - kitchen - tapLong);
      const tap = room("taproom", kb + kitchen, 0, tapLong, d); first = room("bedroom", 0, 0, kb, d, keeper); living = room("kitchen", kb, 0, kitchen, d, { kit: "homekitchen" }); L = kb + kitchen + tapLong;
      stack = { x: kb + kitchen, y: up > 1 ? d - 2.05 : d - 1.6, a: living, b: tap }; bay = kitchen;   /* (upstairs a wall stands on the stack's line too: it rose through the middle of a chamber) */
      doors.push({ a: living, b: first, o: "v", l: kb, t: d - 2 }, { a: living, b: tap, o: "v", l: kb + kitchen, t: 1, serve: true });
      f = { o: "h", c: 0, t0: kb + 1, dir: -1 }; if (up > 1) f2 = { o: "h", c: d - 1, t0: kb + 1, dir: -1 };
      if (big) lean("store", kb + kitchen - 3, 5, { kit: "alestore", label: "the ale store" }, "the ale store");
    } else {
      const end = Math.min(6, LONGEST - 6 - tapLong), tap = room("taproom", 6, 0, tapLong, d); first = room("kitchen", 0, 0, 6, d, { kit: "homekitchen" }); living = tap; room("bedroom", 6 + tapLong, 0, end, d, keeper); L = 6 + tapLong + end;
      stack = { x: 6, y: d - 1.6, a: first, b: tap }; doors.push({ a: first, b: tap, o: "v", l: 6, t: 1, serve: true });
      if (loft) { f = { o: "v", c: 0, t0: 1, dir: -1 }; box = { x: 0, y: 0, w: 6, h: d }; }
      if (lone && many) chamber(0, 6, { label: "the old folks' chamber", ...plain }, "wing-2"); else if (big) lean("store", 0, 6, { kit: "alestore", label: "the ale store" }, "the ale store");
      if (lone) chamber(6 + tapLong - 6, 6, children);
    }
    ranges.unshift({ id: "main", x: 0, y: 0, w: L, h: d, ridge: "x", form: grand && !turned ? "hip" : "gable", label: "the roof of the tavern" });
    const thru = L - first.w - bay >= 9, great = { ...best, label: poor ? "the front chamber" : "the great chamber" };   /* (the keeper's own best bed is below) */
    return setDown({ trade: true, form: "tavern", d, rooms, ranges, stack, doors, bay, turned, road: turned ? "e" : "s", f: f ?? null, f2, loft: box, first, living, end: null, flip,
      over: { upper: { a: { ...children, purpose: "bedroom" }, b: thru ? { label: many ? "the married son's chamber" : "the old folks' chamber", kit: poor ? "plainchamber" : "sonchamber" } : { ...great, ...(poor ? {} : { kit: "tavchamber" }) }, c: great }, top: garret } });
  }

  /* ---- a smithy or a shop ---- */
  const smith = brief.kind === "smithy", work = { double: true }, forms = ["street"];
  if (!big && !lone && !many && up < 2 && !town) forms.push("line");
  if (smith || !town) forms.push("yard");
  if (!smith && town && up === 1 && !many) forms.push("gable", "gable", "gable");   /* (a town plot is narrow: most stand end on) */
  const form = pick(forms), inOne = !smith && (form === "gable" || (form === "line" && !poor)), d = up > 1 || inOne ? 6 : poor ? DEEP.humble[0] : pick(DEEP.other);
  const main = { label: `the ${who}'s main room`, kit: poor ? "plainplace" : "houseplace" }, cook = { kit: "homekitchen" };
  let first, living, end = null, stack, f = null, f2 = null, box = null, L, kb, over, wk;
  if (form === "line" && !up) {
    /* two rooms and a loft, the one fire on the wall between the main room and the work */
    kb = 5; const m = 8 + (inOne ? 1 : 0); wk = room(brief.kind, kb + m, d - WORK_DEEP, 10, WORK_DEEP, work);
    first = room("bedroom", 0, 0, 5, d, { label: "the inner room", kit: "innerroom" }); living = room("living", kb, 0, m, d, { label: `the ${who}'s main room (kitchen and hearth)`, kit: "cottageroom" }); L = kb + m;
    stack = { x: L, y: d - 1.6, a: living, b: null, cook: true };
    doors.push({ a: first, b: living, o: "v", l: kb, t: loft ? 0 : 1 }, { a: living, b: wk, o: "v", l: L, t: 1 });
    if (loft) { f = { o: "v", c: kb, t0: 1, dir: -1 }; box = { x: 0, y: 0, w: kb + 1, h: d }; }
  } else {
    /* the store belongs to the work, a door straight in: at the workshop's far end under its roof along a street, else a lean-to against its side */
    const shed = !big || (lone && many) ? 0 : lone ? 3 : 4;
    kb = 6; const inLine = form === "line" || form === "gable", m = up > 1 ? 10 + (rand() < 0.5 ? 1 : 0) : up ? 8 + (big && !inLine ? 1 : 0) : 7 + (big ? 1 : 0) + (rand() < 0.4 ? 1 : 0), long = Math.min(some(WORK_LONG[brief.kind][brief.size]), inLine ? LONGEST - kb - m : 99, LONGEST - d - (lone ? 5 : 0) - (form === "street" ? shed : 0));
    wk = inLine ? room(brief.kind, kb + m, d - WORK_DEEP, long, WORK_DEEP, work) : room(brief.kind, 0, d, WORK_DEEP, long, work);
    first = room("kitchen", 0, 0, kb, d, cook); living = room("living", kb, 0, m, d, main); L = kb + m;
    stack = { x: kb, y: up > 1 ? d - 2.05 : d - 1.6, a: first, b: living }; doors.push({ a: first, b: living, o: "v", l: kb, t: 1 });
    if (inLine) doors.push({ a: living, b: wk, o: "v", l: L, t: d - 2, serve: true });
    else {
      const ew = shed && form === "yard" && L + 9 > LONGEST ? 5 : 6;
      end = grand && up && !many ? room("parlour", L, 0, ew, d) : room("bedroom", L, 0, ew, d, { label: many ? "the parlour with the old folks' bed" : "the parlour with the best bed", kit: "parlourbed" }); L += ew;
      doors.push({ a: first, b: wk, o: "h", l: d, t: 1 + Math.floor(rand() * 2), serve: true });
      range("work", 0, d, WORK_DEEP, long + (form === "street" ? shed : 0), "y", "gable", `the roof of the ${smith ? "smithy" : "shop"}`);
    }
    if (up) { f = { o: "h", c: 0, t0: kb + 1, dir: -1 }; if (up > 1) f2 = { o: "h", c: d - 1, t0: kb + 1, dir: -1 }; }
    else if (loft) { f = { o: "v", c: 0, t0: 1, dir: -1 }; box = { x: 0, y: 0, w: kb, h: d }; }
    if (lone && many) chamber(0, 6, { label: "the young couple's chamber", ...plain }, "wing-2");
    const kept = smith ? { kit: "fuelstore", label: "the fuel and iron store" } : { kit: "stockroom", label: "the stockroom" };
    if (shed && form === "street") room("store", 0, d + long, WORK_DEEP, shed, kept);
    else if (shed && form === "yard" && L + 3 <= LONGEST) { room("store", -3, d + 1, 3, 5, kept); ranges.push({ id: "leanto", x: -3, y: d + 1, w: 3, h: 5, high: "E", form: "leanto", label: `the lean-to roof over ${kept.label}` }); }
    else if (shed) lean("store", inLine ? wk.x : 0, inLine ? 5 : kb, kept, kept.label);
    if (lone) { const off = 1 + (rand() < 0.5 ? 1 : 0); chamber(Math.min(L - 6, kb + (many ? 0 : off)), 6, children); }   /* (Fable review 8: against the young couple's, no dead strip of grass between two wings) */
  }
  const workEnd = L; if (wk.x >= L && L < wk.x + wk.w) L = inOne ? wk.x + wk.w : L;
  if (form === "line" && !inOne) range("work", workEnd, d - WORK_DEEP, wk.w, WORK_DEEP, "x", "gable", `the roof of the ${smith ? "smithy" : "shop"}`);
  ranges.unshift({ id: "main", x: 0, y: 0, w: L, h: d, ridge: "x", form: grand && !inOne && form !== "line" ? "hip" : "gable", label: "the roof of the house" });
  /* over a shop end on to the road: the best chamber by the stack, the drying loft by the stair, the children's at the street end */
  if (inOne && up) over = { upper: { a: best, b: { purpose: "store", kit: "dryloft", label: "the drying loft" }, c: { ...children, purpose: "bedroom" } }, top: garret };
  else if (form === "line") over = { upper: { a: best, b: { ...children, purpose: "bedroom" } }, top: garret };
  else if (big === 2 && !poor) over = { upper: { a: many ? { label: "the young couple's chamber" } : best, b: { kit: "apprentices", label: "the apprentices' chamber" }, c: { ...children, purpose: "bedroom" } }, top: garret };   /* (the family has the chamber with the fire, and nobody walks through the children's) */
  else over = { upper: big === 2 ? { a: { purpose: "bedroom", kit: "apprentices", label: "the apprentices' chamber" } } : grand && !many ? { a: best } : {}, top: garret };
  const turned = form === "street" || form === "gable" ? { mirror: rand() < 0.5 } : null, coin = rand() < 0.5, flip = form === "street" ? true : form === "gable" ? false : coin;
  for (const r of ranges) if (r.high === "E") r.high = flip ? "w" : "e";
  return setDown({ trade: true, form, d, rooms: [wk, ...rooms.filter(r => r !== wk)], ranges, stack, doors, bay, turned, road: turned ? "e" : "s", f, f2, loft: box, first, living, end, flip, over });
}

/** The mill building. A watermill is one range 6 squares wide standing end on to the road, so a race runs down its long side with the wheel in line
    with the gear; the meal floor at the front with its wide door, the store (a big mill's two, a light wall between them) in line behind. A windmill
    is a square stone tower, 6 by 6, that carries the upper floors, the cap and the sails, its store a low range of its own against the back. Calls
    `mk(entry, x, y, w, h)` for each room; returns { W, D } and, for a windmill, its `ranges`. */
export function millLayout(R, mk, X0, Y0, wind = false) {
  const W = WORK_DEEP, [room] = R.front, stores = R.back.flat(), deep = stores.length > 1 ? 5 : 4, long = wind ? W : Math.max(7, Math.min(10, Math.round(room.area / W)));
  if (stores.length > 1) stores.forEach((r, i) => mk(r, X0 + i * 3, Y0, 3, deep)); else mk(stores[0], X0, Y0, W, deep);
  mk(room, X0, Y0 + deep, W, long);
  return { W, D: deep + long, ...(wind ? { ranges: [{ id: "main", x: X0, y: Y0 + deep, w: W, h: W, ridge: "x", form: "hip", label: "the windmill's cap" }, { id: "store", x: X0, y: Y0, w: W, h: deep, ridge: "y", form: "gable", label: "the low roof of the store against the tower's foot" }] } : {}) };
}
