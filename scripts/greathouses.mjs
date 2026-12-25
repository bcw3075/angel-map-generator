/* Inns and manors laid out as ranges (0.20.0, plan RP-7). `greatPlan` returns what ranges.mjs `homePlan` does (rooms, ranges, fixed doors) and, because
   a great house has more than one tall range, its upper floors room by room (`levels`), its flights, its outside doors and its fires' walls; brief.mjs
   `shellFromBrief` builds the ground floor from it and `greatFloors` the rest. A great house may have hallways (check C43 is for homes and trades).
   An inn, by its size:
     small    one range 6 deep: kitchen, common room, the keeper's room; the guest rooms over all of it off a hallway along the back
     court    medium and large: a guest range 6 deep running back from the road (dining room, stair hall, kitchen, stores), with a walk 2 wide along its yard
              side, open to the yard below and the guest rooms' hallway above; the common room a range of its own beside it, open to its roof; most have
              a gate bay on the road, the cart way in to the yard with a chamber over it; a large one has a back range too, round a kitchen court
   A manor: the hall range (hall and screens passage, open to the roof) between two cross wings, each two storeys or three about a stair hall 3 wide:
   the family's at the hall's high end (parlour behind, study before), the service wing past the screens (kitchen behind, pantry or dining room before; a large one's servants' hall beyond the kitchen, its larder
   and its steward's room under a lean-to along the wing).
   Plans are drawn with the front at the bottom and the yard, or the service wing, on the right, and mirrored by `flip`.
   Pure logic, no Foundry globals. The sizes are Angel's own, inside the study's. */
import { ELEV, FLOOR_NAMES, boxOf, clearWindows, flight, stairPieces, upperWindows } from "./floors.mjs";
import { POST } from "./strong.mjs";
import { wallsOf } from "./brief.mjs";

/** How deep a range is, wall to wall; how wide a hallway and the walk under it; how long a stair hall. */
export const RANGE = 6, HALLWAY = 2, STAIR = 3;
/** How two great rooms side by side join (the hall and the parlour, the common room and the dining room): `n` squares wide, a pair of doors, or an open
    archway with `kind: "gap"`. One place to change it: the owner has been asked (2026-12-24), and double doors stand until she answers. */
export const JOIN = { n: 2, kind: "door" };
/** The great rooms, [along the range, across it]. Real sizes: whether they may be larger is the owner's to say. */
export const COMMON = { small: { across: 6, along: [12, 14] }, medium: { deep: [9, 10], long: [12, 9] }, large: { long: [[12, 10], [13, 10]] } };
export const HALL = { small: { along: [9, 10], across: { humble: 6, comfortable: 6, grand: 7 } }, medium: { along: [11, 12], across: { humble: 6, comfortable: 6, grand: 8 } }, large: { along: { humble: [11, 11], comfortable: [12, 12], grand: [12, 12] }, across: { humble: 6, comfortable: 6, grand: 8 } } };   /* (first review: a poor one had the biggest hall; longer than 12 and the house is over one painting's 30 squares; second review: a row of posts down the middle of an 8 deep one stood among the seats, so only a great lord's, roofed in one span, is deeper than 6) */
const ORD = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth", "thirteenth", "fourteenth", "fifteenth", "sixteenth", "seventeenth", "eighteenth", "nineteenth", "twentieth"];

/** A plan being drawn: lists, and the calls that fill them. */
function drawing() {
  const p = { great: true, rooms: [], ranges: [], doors: [], outs: [], fires: [], pillars: [], flights: [], levels: [], stack: null, f: null, f2: null, loft: null, turned: null }, seen = {};
  const room = (purpose, x, y, w, h, more = {}) => { seen[purpose] = (seen[purpose] ?? 0) + 1; const r = { purpose, nth: seen[purpose], ...(purpose === "commonroom" || purpose === "greathall" ? { best: true } : {}), x, y, w, h, ...more }; p.rooms.push(r); return r; };
  /* a door between two rooms on the line `o`, `l`, from t; `join`: as two great rooms join */
  const door = (a, b, o, l, t, more = {}) => p.doors.push({ a, b, o, l, t, ...more });
  const join = (a, b, o, l, t, label) => door(a, b, o, l, t, JOIN.kind === "gap" ? { n: JOIN.n, kind: "gap", arch: true, label } : { n: JOIN.n, label });
  const out = (r, o, l, t, label, more = {}) => p.outs.push({ r, o, l, t, label, ...more });
  const fire = (r, o, l, t0, t1) => p.fires.push({ r, o, l, t0, t1 });
  const range = (id, x, y, w, h, ridge, form, label, more = {}) => p.ranges.push({ id, x, y, w, h, ...(form === "leanto" ? { high: ridge } : { ridge }), form, label, ...more });
  return { p, room, door, join, out, fire, range };
}

/** An upper floor being drawn. A room's door is on the line `o`, `l` at t. */
function storey(p, id) {
  const L = { id, rooms: [], doors: [] }; p.levels.push(L);
  const room = (key, purpose, kit, label, x, y, w, h) => { const r = { id: `${id}-${key}`, purpose, ...(kit ? { kit } : {}), zone: purpose === "corridor" ? "corridor" : purpose === "store" ? "service" : "private", label, x, y, w, h, floor: "planks" }; L.rooms.push(r); return r; };
  const door = (a, b, o, l, t) => L.doors.push({ kind: "door", o, l, t, n: 1, label: `the door between ${a.label} and ${b.label}` });
  const arch = (a, b, o, l, t, n) => L.doors.push({ kind: "gap", arch: true, o, l, t, n, pair: n > 1 ? `${a.id}-arch` : null, label: `the open archway between ${a.label} and ${b.label}` });
  return { L, room, door, arch };
}

export function greatPlan(brief, rand) {
  const some = ([lo, hi]) => lo + Math.floor(rand() * (hi - lo + 1)), pick = list => list[Math.floor(rand() * list.length)];
  const plan = brief.kind === "manor" ? manorPlan(brief, rand, some) : brief.size === "small" ? smallInn(brief, rand, some) : courtInn(brief, rand, pick);
  return settle(plan);
}

/* what an upper floor is called in a room's name, and the guest rooms counted on from floor to floor */
const levelsOf = brief => ["upper", "top"].slice(0, Math.max(1, Math.min(2, brief.upper || 1)));   /* (a ruin keeps the plan its floors fell from: `greatFloors` leaves them out) */
const guests = () => { let n = 0; return () => `the ${ORD[n++] ?? `number ${n}`} guest room`; };

/* ---------- the inns ---------- */
function smallInn(brief, rand, some) {
  const { p, room, door, out, fire, range } = drawing(), d = RANGE, k = 6, end = 5, poor = brief.means === "humble";
  const long = some(COMMON.small.along), L = k + long + end;
  const common = room("commonroom", k, 0, long, d, { kit: "innroom" }), kitchen = room("kitchen", 0, 0, k, d, { kit: "greatkitchen" }), keeper = room("bedroom", k + long, 0, end, d, { label: "the innkeeper's bedroom", kit: "innkeeper" });
  const store = room("store", 0, -3, 5, 3, { kit: "alefood", label: "the ale and food store" });
  /* one stack between the kitchen and the common room, the fires back to back, the way through to the bar beside them */
  p.stack = { x: k, y: d - 1.6, a: kitchen, b: common };
  door(kitchen, common, "v", k, 1, { serve: true }); door(common, keeper, "v", k + long, d - 2); door(kitchen, store, "h", 0, 2);
  /* the flight against the back wall of the common room, under the hallway above; the next one in the same line, over the kitchen */
  p.flights.push({ id: "stair-upper", lower: "ground", upper: "upper", o: "h", c: 0, t0: k + 3, dir: -1 });   /* (seventh review: its foot came down behind the bar) */
  out(common, "h", d, k + (rand() < 0.5 ? 3 : 4) + 1, "the front door", { front: true });
  out(common, "h", 0, k + long - 2, "the yard door from the common room");
  out(kitchen, "v", 0, 1, "the back door from the kitchen");
  p.outs.push({ r: store, o: "h", l: -3, t: 1, kind: "window" });   /* (seventh review: neither window nor light) */
  range("main", 0, 0, L, d, "x", brief.means === "grand" ? "hip" : "gable", "the roof of the inn", { tall: true });
  range("leanto", 0, -3, 5, 3, "s", "leanto", "the lean-to roof over the ale store");
  const next = guests();
  for (const id of levelsOf(brief)) {
    const S = storey(p, id), last = id === "top" || brief.upper !== 2, hall = S.room("landing", "corridor", null, id === "top" ? "the top hallway" : "the upstairs hallway", 0, 0, L, HALLWAY);
    if (id === "top") p.flights.push({ id: "stair-top", lower: "upper", upper: "top", o: "h", c: 0, t0: k - 4, dir: -1 });
    /* the maids over the kitchen on the topmost floor, then the guest rooms, each the width of its bed and its door */
    const rest = L - k, n = Math.floor(rest / 5), ws = Array.from({ length: n }, (_, i) => Math.floor(rest / n) + (i >= n - (rest % n) ? 1 : 0)); let x = 0;
    for (const [i, w] of [k, ...ws].entries()) {
      const r = !i && last ? S.room("maids", "bedroom", "servantrow", "the maids' room", x, HALLWAY, w, d - HALLWAY) : S.room(`guest-room-${i + 1}`, "bedroom", "guestroom", next(), x, HALLWAY, w, d - HALLWAY);
      S.door(hall, r, "h", HALLWAY, i % 2 ? x + 1 : x + w - 2); x += w; }
  }
  p.flip = rand() < 0.5; p.yard = "n"; p.form = "small";
  if (poor) for (const r of p.ranges) r.form = r.form === "leanto" ? r.form : "gable";
  return p;
}

function courtInn(brief, rand, pick) {
  const { p, room, door, join, out, fire, range } = drawing(), g = RANGE, large = brief.size === "large", tallForm = brief.means === "grand" ? "hip" : "gable";
  /* the guest range from the road back, by where each room ends: dining room, stair hall, kitchen, then the stores and the keeper's room or, in a large
     inn, the larder, the passage through to the back court and the brewhouse */
  const D = large ? 26 : 25, din = 5, bay = D - din - STAIR, kt = bay - (large ? 7 : 8);
  const coin = rand() < 0.5, gable = !large && coin && brief.means !== "grand", [cw, ch] = large ? pick(COMMON.large.long) : gable ? COMMON.medium.deep : COMMON.medium.long, c1 = gable || large ? D : D - 1, c0 = c1 - ch;
  const open1 = rand() >= 0.65, gate = large || brief.means !== "humble" || !open1, /* (sixth review: a rich inn without a gate had a poorer yard than a comfortable one with) */ gw = 4, B = g + HALLWAY, len = D - (gate ? g : 0);   /* the gate bay past the walk */
  const dining = room("dining", 0, D - din, g, din, { label: "the private dining room", zone: "service", kit: "inndining" }), hall = room("corridor", 0, bay, g, STAIR, { label: "the stair hall", floor: "stone" });
  const kitchen = room("kitchen", 0, kt, g, bay - kt, { partOut: true, kit: "greatkitchen" }), common = room("commonroom", -cw, c0, cw, ch, { kit: "innroom" }), walk = room("undergallery", g, 0, HALLWAY, D, { label: "the covered walk" });
  let keeper, ale;
  if (large) {
    const larder = room("store", 0, 8, g, kt - 8, { label: "the larder", kit: "greatlarder" }), pass = room("corridor", 0, 6, g, HALLWAY, { label: "the passage to the back court", floor: "stone" }), brew = room("brewhouse", 0, 0, g, 6, { kit: "innbrew" });
    const back = room("undergallery", -cw, 6, cw, HALLWAY, { label: "the covered walk round the back court", kit: "backwalk" });
    /* (first review: the ale lay past the keeper's bed, the farthest room from the bar) */
    keeper = room("bedroom", -cw, 0, cw - 6, 6, { label: "the innkeeper's bedroom", kit: "innkeeper" }); ale = room("store", -6, 0, 6, 6, { kit: brief.means === "humble" ? "poorale" : "alestore", label: brief.means === "humble" ? "the ale store" : "the ale and wine store" });
    door(kitchen, larder, "h", kt, 3); door(pass, brew, "h", 6, 4); door(back, keeper, "h", 6, -cw + 1); door(back, ale, "h", 6, -4);
    p.doors.push({ a: pass, b: back, o: "v", l: 0, t: 6, n: 2, kind: "gap", arch: true, label: "the open archway between the passage and the back court's walk" }, { a: pass, b: walk, o: "v", l: g, t: 6, n: 2, kind: "gap", arch: true, label: "the open archway between the passage and the walk" });
    open(back, "h", 8, -cw, 0);   /* (sixth review: its outer end is walled, so the court is closed) */ fire(brew, "h", 0, 0, 4); fire(keeper, "h", 0, -cw + 2, -cw + 5);
    /* the short way for ale and a second way out of the common room; and daylight for whoever cooks and brews */
    out(common, "h", c0, -9, "the door from the common room to the back court", { court: true });   /* (fourth review: it opened behind the bar) */
    for (const [r, o, l, t] of [[kitchen, "v", 0, kt + 4], [larder, "v", 0, 9], [brew, "h", 0, 4], [ale, "h", 0, -3]]) p.outs.push({ r, o, l, t, kind: "window" });
    range("back", -cw, 0, cw, 8, "x", "gable", "the roof of the back range", { tall: true });
  } else {
    ale = room("store", 0, 5, g, kt - 5, { kit: "alefood", label: "the ale and food store" }); keeper = room("bedroom", 0, 0, g, 5, { label: "the innkeeper's bedroom", kit: "innkeeper" });
    door(kitchen, ale, "h", kt, 3); door(walk, keeper, "v", g, 2); door(walk, ale, "v", g, 6, { label: "the door the casks come in by, off the covered walk" });
  }
  /* the low end of the common room: the bar by the kitchen's door, the stair hall, and the dining room by a pair of doors */
  join(common, dining, "v", 0, D - din + 1, "the double doors between the common room and the private dining room");
  door(common, hall, "v", 0, bay + 1); door(common, kitchen, "v", 0, large ? Math.max(c0, bay - 1) : Math.max(c0 + 1, bay - 3), { serve: true });   /* (Fable, third look: hard up against the garden door, the two read as one wide way; a large inn's a square on from the kitchen's window) */
  door(hall, kitchen, "h", bay, 4); door(hall, dining, "h", bay + STAIR, 4);
  door(hall, walk, "v", g, bay + 1, { label: "the yard door at the end of the hallway" });
  door(kitchen, walk, "v", g, kt + 1, { label: "the back door from the kitchen" });
  p.flights.push({ id: "stair-upper", lower: "ground", upper: "upper", o: "h", c: bay, t0: 1, dir: 1 });
  /* second review (a floor of guest rooms with one stair is a queue in a fight): the outside stair galleried inns have, from the far end of the walk up to the
     far end of the hallway */
  p.flights.push({ id: "stair-yard", lower: "ground", upper: "upper", o: "v", c: g + 1, t0: 2, dir: -1 });
  fire(kitchen, "v", 0, kt, kt + 4); fire(dining, "h", D, 1, 4); fire(common, "v", -cw, c0 + Math.floor(ch / 2) - 2, c0 + Math.floor(ch / 2) + 2);
  /* (fifth review: the cook worked by firelight): a window by the garden door, and one in the store */
  if (!large) p.outs.push({ r: kitchen, o: "v", l: 0, t: c0 - 3, kind: "window" }, { r: ale, o: "v", l: 0, t: 6, kind: "window" });
  if (!large) out(kitchen, "v", 0, c0 - 1, "the garden door from the kitchen", { court: true });   /* (fourth review: no door reached the kitchen garden) */
  /* the front door toward the high end of a long room, clear of the row of posts in a gable end */
  out(common, "h", c1, gable ? pick([-cw + 1, -2]) : -cw + 2 + Math.floor(rand() * (cw - 7)), "the front door", { front: true });
  function open(r, o, l, t0, t1) { for (let t = t0; t < t1; t++) p.outs.push({ r, o, l, t, kind: "gap", way: true, label: `the open side of ${r.label}` });
    const n = Math.ceil((t1 - t0) / 3); for (let i = 0; i <= n; i++) { const t = Math.round(t0 + i * (t1 - t0) / n), q = o === "v" ? { x: l, y: t } : { x: t, y: l }; if (!p.pillars.some(z => z.x === q.x && z.y === q.y)) p.pillars.push(q); } }
  open(walk, "v", B, 5, len);   /* (its far end is walled, behind the outside stair and where the yard's back fence meets it) */
  range("main", 0, 0, B, D, "y", tallForm, "the roof of the guest range", { tall: true });
  range("common", -cw, c0, cw, ch, "x", "gable", "the high roof of the common room");   /* (ninth review: a ridge along the road ran its rain into the tall range's wall) */
  if (gate) {
    const cart = room("cartway", B, D - g, gw, g);
    p.doors.push({ a: cart, b: walk, o: "v", l: B, t: D - g + 1, n: 1, kind: "gap", arch: true, label: "the open archway between the cart way and the covered walk" });
    p.outs.push({ r: cart, o: "h", l: D, t: B + 1, n: 2, label: "the inn's cart gate, a pair of tall plank leaves", gate: true }, { r: walk, o: "h", l: D, t: g, n: 1, label: "the walkers' door beside the cart gate" }, ...[0, 1, 2, 3].map(i => ({ r: cart, o: "h", l: D - g, t: B + i, kind: "gap", way: true, label: "the open inner end of the cart way" })));
    range("gate", B, D - g, gw, g, "x", "gable", "the roof of the gate bay", { tall: true });
  }
  const next = guests();
  for (const id of levelsOf(brief)) {
    const S = storey(p, id), top = id === "top", last = top || brief.upper !== 2, word = top ? "top " : "";
    if (top) p.flights.push({ id: "stair-top", lower: "upper", upper: "top", o: "h", c: bay + 2, t0: 1, dir: -1 });
    const way = S.room("hallway", "corridor", null, top ? "the top hallway" : "the guest rooms' hallway", g, 0, HALLWAY, D), land = S.room("landing", "corridor", null, `the ${word}landing`, 0, bay, g, STAIR);
    S.arch(land, way, "v", g, bay, 2);
    const guest = (key, x, y, w, h) => S.room(key, "bedroom", "guestroom", next(), x, y, w, h), off = (r, t) => S.door(way, r, "v", g, t);
    off(guest("guest-room-1", 0, D - din, g, din), D - din + 1);
    if (gate) S.door(way, S.room("gate-room", "bedroom", "guestroom", `the ${top ? "upper " : ""}chamber over the gate`, B, D - g, gw, g), "v", B, D - 3);
    /* (second review: a poor inn let as many rooms of two beds as a rich one: most of its guests share a long room of plain beds) */
    const poor = brief.means === "humble", sleepers = (key, x, y, w, h) => S.room(key, "bedroom", "sleepingroom", top ? "the upper common sleeping room" : "the common sleeping room", x, y, w, h);
    const y0 = large ? 8 : 0, run = bay - y0, n = Math.round(run / (large ? 5 : 4.25)); let hs = Array.from({ length: n }, (_, i) => Math.floor(run / n) + (i < run % n ? 1 : 0)), y = y0; const shared = poor && !large && n > 2 ? n - 2 : -1; if (shared > 0) hs = [...hs.slice(0, shared), hs[shared] + hs[shared + 1]];
    for (const [i, h] of hs.entries()) { const maids = !large && last && !i, r = maids ? S.room("maids", "bedroom", "servantrow", "the maids' room", 0, y, g, h) : i === shared ? sleepers("sleeping-room", 0, y, g, h) : guest(`guest-room-${i + 2}`, 0, y, g, h); off(r, y + (i % 2 ? 1 : h - 2)); y += h; }
    if (large) {
      const cross = S.room("cross", "corridor", null, `the ${word}back hallway`, -cw, 6, cw + g, HALLWAY); S.arch(cross, way, "v", g, 6, 2);
      const corner = last ? S.room("maids", "bedroom", "dormitory", "the maids' room", 0, 0, g, 6) : guest("guest-room-6", 0, 0, g, 6); S.door(cross, corner, "h", 6, 1);
      const ws = poor ? [cw - 4, 4] : cw === 13 ? [4, 4, 5] : [4, 4, 4]; let x = -cw; for (const [i, w] of ws.entries()) { S.door(cross, poor && !i ? sleepers("sleeping-room", x, 0, w, 6) : guest(`back-room-${i + 1}`, x, 0, w, 6), "h", 6, x + (i % 2 ? 1 : w - 2)); x += w; }
    }
  }
  p.flip = rand() < 0.5; p.yard = "e"; p.form = "court"; p.gate = gate;
  return p;
}

/* ---------- the manors ---------- */
function manorPlan(brief, rand, some) {
  const { p, room, door, join, out, fire, range } = drawing(), g = RANGE, poor = brief.means === "humble", grand = brief.means === "grand", big = { small: 0, medium: 1, large: 2 }[brief.size];
  const H = HALL[brief.size], d = H.across[brief.means] ?? H.across, hl = some(H.along[brief.means] ?? H.along), b = Math.floor((d - STAIR + 1) / 2), PASS = 2;
  /* how far each wing runs back past the stair hall and forward of it: unlike where the money grew by and by, alike in a grand house, whose front is
     mirrored about its middle */
  const parlour = [6, 7, 8][big], study = grand ? [5, 6, 7][big] : [poor ? 0 : 5, poor ? 5 : 6, 6][big], kit = [6, 7, 8][big], fore = grand ? study : [5, 6, 7][big], larder = [0, 3, 4][big], loft = big === 2, SERVANTS = 5;   /* (a medium manor's larder is a lean-to behind the kitchen) */
  const E0 = hl + PASS, hall = room("greathall", 0, 0, hl, d, { kit: "manorhall", ...(grand && d > RANGE ? { span: 8 } : {}) }), pass = room("entrance", hl, 0, PASS, d, { label: "the screens passage", kit: "screens" });
  /* the high end: the parlour behind, over the garden; the stair hall; the study before */
  const par = room("parlour", -g, b - parlour, g, parlour, { zone: "private", kit: poor && !big ? "settleparlour" : "manorparlour" }), hs = room("corridor", -g, b, g, STAIR, { label: "the family's stair hall" });
  join(hall, par, "v", 0, b - 2, "the double doors between the great hall and the parlour"); door(hall, hs, "v", 0, b + 1); door(hs, par, "h", b, -5);
  if (study) { const st = room("study", -g, b + STAIR, g, study, { kit: "manorstudy" }); door(hs, st, "h", b + STAIR, -5); fire(st, "v", -g, b + STAIR + 1, b + STAIR + 4); }
  /* the low end: the screen with its two ways, the service stair hall, the kitchen behind, the dining room or the pantry before */
  p.doors.push(...[1, d - 2].map((t, i) => ({ a: hall, b: pass, o: "v", l: hl, t, n: 1, kind: "gap", arch: true, label: `the ${i ? "front" : "back"} way through the carved screen between the great hall and the screens passage` })));
  const ss = room("corridor", E0, b, g, STAIR, { label: "the service stair hall" }), kitchen = room("kitchen", E0, b - kit, g, kit, { kit: "greatkitchen", ...(loft ? { partOut: true } : {}) });
  door(pass, ss, "v", E0, b + 1); door(ss, kitchen, "h", b, E0 + 4);
  const eat = big ? room("dining", E0, b + STAIR, g, fore, { kit: "manordining" }) : room("store", E0, b + STAIR, g, fore, { kit: "greatlarder", label: "the pantry" }); door(ss, eat, "h", b + STAIR, E0 + 4);
  if (!big) p.outs.push({ r: eat, o: "h", l: b + STAIR + fore, t: E0 + 2, kind: "window" });   /* (third review: a blank room on the show front) */
  /* (second review: the family went in to dinner past the foot of the servants' stair: where the passage reaches it, a door of its own) */
  if (big && b + STAIR < d) door(pass, eat, "v", E0, b + STAIR, { label: "the door between the screens passage and the dining room" });
  /* (Fable, first look at the finished set: a household this size and nowhere for its servants to eat, nor for the steward to do the accounts): the servants' hall
     behind the kitchen, with a door of its own to the yard; under a lean-to along the wing the larder, by the kitchen's door, and the steward's room off the
     service stair hall, where the tenants come in by his own door and not through the hall */
  if (loft) {
    const sh = room("dining", E0, b - kit - SERVANTS, g, SERVANTS, { kit: "servantshall", zone: "service", label: "the servants' hall", floor: "stone" }), l = room("store", E0 + g, b - 4, 4, 4, { kit: "greatlarder", label: "the larder" }), st = room("study", E0 + g, b, 4, 5, { kit: "stewardroom", label: "the steward's room" });
    door(kitchen, sh, "h", b - kit, E0 + 1); door(kitchen, l, "v", E0 + g, b - 2); door(ss, st, "v", E0 + g, b + 1); fire(sh, "h", b - kit - SERVANTS, E0 + 1, E0 + 5); fire(st, "v", E0 + g + 4, b, b + 3);
    out(sh, "v", E0 + g, b - kit - 2, "the back door from the servants' hall"); out(st, "h", b + 5, E0 + g + 2, "the steward's own door"); p.outs.push({ r: l, o: "v", l: E0 + g + 4, t: b - 3, kind: "window" });
    range("outshot", E0 + g, b - 4, 4, 9, "w", "leanto", "the lean-to roof over the larder and the steward's room");
  } else if (larder) { const l = room("store", E0, b - kit - larder, g, larder, { kit: "greatlarder", label: "the larder" }); door(kitchen, l, "h", b - kit, E0 + 1); p.outs.push({ r: l, o: "h", l: b - kit - larder, t: E0 + 2, kind: "window" }); range("leanto", E0, b - kit - larder, g, larder, "s", "leanto", "the lean-to roof over the larder"); }
  p.flights.push({ id: "stair-upper", lower: "ground", upper: "upper", o: "h", c: b, t0: -4, dir: -1 }, { id: "stair-service", lower: "ground", upper: "upper", o: "h", c: b, t0: E0 + 1, dir: 1 });
  out(pass, "h", d, big && d === 6 ? hl : hl + 1, "the front door", { front: true });   /* (six deep: clear of the dining room's own door) */
  out(pass, "h", 0, hl + 1, "the back door from the screens passage");
  if (loft) out(kitchen, "v", E0, b - kit + 1, "the back door from the kitchen"); else out(kitchen, "v", E0 + g, b - 2, "the back door from the kitchen");
  out(par, "h", b - parlour, -3, "the garden door from the parlour", { garden: true });
  fire(par, "v", -g, b - parlour + 1, b - parlour + 5); fire(hall, "h", 0, Math.floor(hl / 2) - 2, Math.floor(hl / 2) + 2);
  fire(kitchen, "v", E0 + g, b - kit, b - kit + 4); if (big) fire(eat, "v", E0 + g, b + STAIR + 2, b + STAIR + 5);   /* (seventh review: hard by the door the dishes come in at) */
  const wf = "hip"; range("main", -g, b - parlour, g, parlour + STAIR + study, "y", wf, "the roof of the family's wing", { tall: true });
  range("service", E0, b - kit - (loft ? SERVANTS : 0), g, (loft ? SERVANTS : 0) + kit + STAIR + fore, "y", wf, "the roof of the service wing", { tall: true });
  range("hall", 0, 0, E0, d, "x", "gable", "the high roof of the great hall");
  for (const id of levelsOf(brief)) {
    const S = storey(p, id), top = id === "top", word = top ? "top " : "";
    if (top) p.flights.push({ id: "stair-top", lower: "upper", upper: "top", o: "h", c: b + 2, t0: -4, dir: 1 }, { id: "stair-service-top", lower: "upper", upper: "top", o: "h", c: b + 2, t0: E0 + 1, dir: -1 });
    const L1 = S.room("landing", "corridor", null, `the family's ${word}landing`, -g, b, g, STAIR), L2 = S.room("service-landing", "corridor", null, `the servants' ${word}landing`, E0, b, g, STAIR);
    const m = top ? S.room("guest", "bedroom", "familychamber", poor ? "the guest chamber" : "the best guest chamber", -g, b - parlour, g, parlour) : S.room("master", "bedroom", "manormaster", "the great chamber", -g, b - parlour, g, parlour); S.door(L1, m, "h", b, -6);
    /* (seventh review: no bed for a guest in any manor of one upper floor): over the study, on the family's own
       landing, the children across the hall over the dining room's fire. (A small poor one keeps a settle bed in its parlour.) */
    const host = !top && brief.upper !== 2 && !(poor && !big);
    if (study && host) { const r = S.room("guest", "bedroom", "familychamber", poor ? "the guest chamber" : "the best guest chamber", -g, b + STAIR, g, study); S.door(L1, r, "h", b + STAIR, -6); }
    else if (study) { const r = top && !poor ? S.room("maid", "bedroom", big ? "upperservants" : "maid", big ? "the upper servants' chamber" : "the lady's maid's chamber", -g, b + STAIR, g, study) : S.room("family", "bedroom", top ? "familychamber" : "nursery", top ? "the grandparents' chamber" : "the children's chamber", -g, b + STAIR, g, study); S.door(L1, r, "h", b + STAIR, -6); }
    const many = big && grand && !top;   /* (eighth review: every floor more was filled with more servants, a poor lord's as a rich one's) */ const spare = top && !grand;   /* (first review: a poor large manor kept as many servants as a rich one) */
    const v = S.room("servants", "bedroom", many ? "dormitory" : "servantrow", top ? "the kitchen maids' garret" : "the servants' chamber", E0, b - kit, g, kit); S.door(L2, v, "h", b, E0 + 5);
    /* (third review: a poor small manor slept six servants: the front room is the children's, or its lumber) */
    if (fore >= 4 && (spare || (poor && !big))) { const r = top ? S.room("lumber", "store", "lumber", "the lumber room", E0, b + STAIR, g, fore) : S.room("family", "bedroom", "nursery", "the children's chamber", E0, b + STAIR, g, fore); S.door(L2, r, "h", b + STAIR, E0 + 5); }
    else if (host) { const r = S.room("family", "bedroom", "nursery", "the children's chamber", E0, b + STAIR, g, fore); S.door(L2, r, "h", b + STAIR, E0 + 5); }
    else if (fore >= 4) { const r = S.room("servants-2", "bedroom", many ? "dormitory" : "servantrow", top ? "the footmen's garret" : "the maids' chamber", E0, b + STAIR, g, fore); S.door(L2, r, "h", b + STAIR, E0 + 5); }
    if (loft) { const r = top || poor ? S.room("linen", "store", top ? "linenstore" : "lumber", top ? "the linen room" : "the box room", E0, b - kit - SERVANTS, g, SERVANTS) : S.room("servants-3", "bedroom", "servantrow", "the scullions' chamber", E0, b - kit - SERVANTS, g, SERVANTS); S.door(v, r, "h", b - kit, E0 + 2); }
  }
  p.flip = rand() < 0.5; p.yard = "e"; p.form = "manor"; p.wide = grand && d > RANGE ? hall : null;
  return p;
}

/* ---------- setting a plan down ---------- */
/** A plan with its corner at 0, 0, mirrored left to right where it says `flip`, its upper floors, flights, posts and fires with it. In place. */
function settle(p) {
  const x0 = Math.min(...p.rooms.map(r => r.x)), y0 = Math.min(...p.rooms.map(r => r.y)), W = Math.max(...p.rooms.map(r => r.x + r.w)) - x0, D = Math.max(...p.rooms.map(r => r.y + r.h)) - y0, flip = p.flip;
  const X = (x, w = 0) => (flip ? W - (x - x0) - w : x - x0), box = q => Object.assign(q, { x: X(q.x, q.w), y: q.y - y0 }), other = s => (flip ? { w: "e", e: "w" }[s] ?? s : s);
  for (const q of [...p.rooms, ...p.ranges, ...p.levels.flatMap(l => l.rooms)]) { box(q); if (q.high) q.high = other(q.high); }
  for (const q of [...p.doors, ...p.outs, ...p.levels.flatMap(l => l.doors)]) { if (q.o === "v") { q.l = X(q.l); q.t -= y0; } else { q.l -= y0; q.t = X(q.t, q.n ?? 1); } }
  for (const q of p.fires) { if (q.o === "v") { q.l = X(q.l); q.t0 -= y0; q.t1 -= y0; } else { q.l -= y0; [q.t0, q.t1] = [X(q.t0, q.t1 - q.t0), X(q.t0, q.t1 - q.t0) + q.t1 - q.t0]; } }
  for (const q of p.pillars) { q.x = X(q.x); q.y -= y0; }
  for (const q of p.flights) { if (q.o === "v") { q.c = X(q.c, 1); q.t0 -= y0; } else { q.c -= y0; q.t0 = X(q.t0, 3); if (flip) q.dir = -q.dir; } }
  if (p.stack) { p.stack.x = X(p.stack.x); p.stack.y -= y0; }
  p.yard = other(p.yard);
  return Object.assign(p, { W, D });
}

/** The posts along a covered walk's open side: thin, where four squares meet, taking no square. */
export function walkPosts(plan, X0, Y0) {
  const r3 = v => Math.round(v * 1000) / 1000;
  return plan.pillars.map((q, i) => ({ id: `walk-post-${i + 1}`, kind: "pillar", bears: true, post: true, walk: true, label: "a timber post of the covered walk", x: r3(X0 + q.x - POST / 2), y: r3(Y0 + q.y - POST / 2), w: POST, h: POST, z: 10, color: "#6f4a2a", keep: true }));
}

/* first review (a hallway twenty-five squares long over the yard with one window): a window every four squares down a long hallway's open side */
function longWindows(rooms, openings, avoid, reserved = []) {
  const shut = s => reserved.some(z => z.o === s.o && z.l === s.l && s.t >= z.t0 && s.t < z.t1 && s.t < z.t1 - 1);
  const inAny = (x, y) => rooms.some(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h); let out = [...openings];
  for (const r of rooms.filter(r => r.purpose === "corridor" && Math.max(r.w, r.h) >= 10)) {
    const v = r.h > r.w, t0 = v ? r.y : r.x, n = v ? r.h : r.w;
    for (const [l, d] of v ? [[r.x, -1], [r.x + r.w, 0]] : [[r.y, -1], [r.y + r.h, 0]]) for (let t = t0 + 2; t < t0 + n - 1; t += 4) for (const k of [t, t + 1]) {
      const a = v ? [l, k] : [k, l], b = v ? [l, k + 1] : [k + 1, l], q = v ? [l + d, k] : [k, l + d];
      if (k >= t0 + n - 1 || inAny(...q) || avoid.has(q.join(",")) || avoid.has((v ? [l + d ? r.x + r.w - 1 : r.x, k] : [k, d ? r.y : r.y + r.h - 1]).join(",")) || out.some(o => [o.a, o.b].some(e => [a, b].some(f => e[0] === f[0] && e[1] === f[1])))) continue;
      out.push({ kind: "window", a, b }); break; } }
  /* (second review: the guest room beside the great stack had no window at all): any chamber left without one gets the first free square of its outside wall */
  for (const r of rooms.filter(r => r.purpose === "bedroom")) {
    const sides = [["h", r.y, r.x, r.w, -1], ["h", r.y + r.h, r.x, r.w, 0], ["v", r.x, r.y, r.h, -1], ["v", r.x + r.w, r.y, r.h, 0]].map(([o, l, t0, n, d]) => ({ o, l, d, ts: Array.from({ length: n }, (_, i) => t0 + i) }));
    const seg = (o, l, t) => (o === "v" ? { a: [l, t], b: [l, t + 1] } : { a: [t, l], b: [t + 1, l] }), same = (p, q) => p.a[0] === q.a[0] && p.a[1] === q.a[1] && p.b[0] === q.b[0] && p.b[1] === q.b[1];
    /* (a window behind the stack is taken out when the stack goes up: third review, a medium inn's room over the kitchen still had none) */
    const mine = sides.flatMap(s => s.ts.map(t => ({ ...s, t }))).flatMap(s => out.filter(o => o.kind === "window" && same(o, seg(s.o, s.l, s.t))).map(o => ({ o, s })));
    if (mine.some(m => !shut(m.s))) continue;
    out = out.filter(o => !mine.some(m => m.o === o));
    const spot = sides.flatMap(s => s.ts.map(t => ({ ...s, t, q: s.o === "v" ? [s.l + s.d, t] : [t, s.l + s.d], i: s.o === "v" ? [s.d ? s.l : s.l - 1, t] : [t, s.d ? s.l : s.l - 1] }))).find(s => !inAny(...s.q) && !avoid.has(s.q.join(",")) && !avoid.has(s.i.join(",")) && !shut(s));
    if (spot) out.push({ kind: "window", ...seg(spot.o, spot.l, spot.t) }); }
  /* (sixth review: no window over the gate, nor in the gables of a rich manor's wings): every chamber and hallway end on the street front looks out on it */
  const street = Math.max(...rooms.map(r => r.y + r.h));
  for (const r of rooms.filter(r => (r.purpose === "bedroom" || r.purpose === "corridor" || r.kit === "lumber") && r.y + r.h === street)) {
    const l = street, ts = Array.from({ length: r.w }, (_, i) => r.x + i).sort((p, q) => Math.abs(p + 0.5 - r.x - r.w / 2) - Math.abs(q + 0.5 - r.x - r.w / 2));
    const mine = out.filter(o => o.kind === "window" && o.a[1] === l && o.b[1] === l && Math.min(o.a[0], o.b[0]) >= r.x && Math.max(o.a[0], o.b[0]) <= r.x + r.w && !shut({ o: "h", l, t: Math.min(o.a[0], o.b[0]) }));
    if (mine.length && r.w < 6) continue;
    const ok = ts.filter(t => !avoid.has(`${t},${l - 1}`) && !avoid.has(`${t},${l}`) && !shut({ o: "h", l, t }));
    /* (a wide gable has one either side, so one is left where a stack goes up its middle) */
    out = out.filter(o => !mine.includes(o));
    for (const t of r.w >= 6 ? ok.filter(t => t === r.x + 1 || t === r.x + r.w - 2) : ok.slice(0, 1)) out.push({ kind: "window", a: [t, l], b: [t + 1, l] }); }
  /* (fourth review: the great chamber looked only at the other wing): a big chamber lit from one side gets a window in another outside wall, near its middle */
  for (const r of rooms.filter(r => r.purpose === "bedroom" && r.w * r.h >= 36)) {
    const sides = [["h", r.y, r.x, r.w, -1], ["h", r.y + r.h, r.x, r.w, 0], ["v", r.x, r.y, r.h, -1], ["v", r.x + r.w, r.y, r.h, 0]].map(([o, l, t0, n, d]) => ({ o, l, d, ts: Array.from({ length: n }, (_, i) => t0 + i).sort((p, q) => Math.abs(p + 0.5 - t0 - n / 2) - Math.abs(q + 0.5 - t0 - n / 2)) }));
    const at = (s, t) => out.some(w => w.kind === "window" && w.a.join() === (s.o === "v" ? [s.l, t] : [t, s.l]).join() && w.b.join() === (s.o === "v" ? [s.l, t + 1] : [t + 1, s.l]).join()), lit = sides.filter(s => s.ts.some(t => at(s, t))); if (lit.length !== 1) continue;
    const spot = sides.filter(s => s !== lit[0]).flatMap(s => s.ts.map(t => ({ ...s, t, q: s.o === "v" ? [s.l + s.d, t] : [t, s.l + s.d], i: s.o === "v" ? [s.d ? s.l : s.l - 1, t] : [t, s.d ? s.l : s.l - 1] }))).find(s => !inAny(...s.q) && !avoid.has(s.q.join(",")) && !avoid.has(s.i.join(",")) && !shut(s));
    /* (fifth review: ten sleepers by one small window): a common sleeping room with one outside wall gets its second window in that wall, about two squares off the first */
    const first = lit[0].ts.find(t => at(lit[0], t)), again = spot || r.kit !== "sleepingroom" ? null : lit[0].ts.filter(t => Math.abs(t - first) >= 2).sort((p, q) => Math.abs(Math.abs(p - first) - 3) - Math.abs(Math.abs(q - first) - 3)).map(t => ({ ...lit[0], t })).find(s => { const q = s.o === "v" ? [s.l + s.d, s.t] : [s.t, s.l + s.d], i = s.o === "v" ? [s.d ? s.l : s.l - 1, s.t] : [s.t, s.d ? s.l : s.l - 1]; return !inAny(...q) && !avoid.has(q.join(",")) && !avoid.has(i.join(",")) && !shut(s); }), one = spot ?? again;
    if (one) out.push({ kind: "window", a: one.o === "v" ? [one.l, one.t] : [one.t, one.l], b: one.o === "v" ? [one.l, one.t + 1] : [one.t + 1, one.l] }); }
  return out;
}

/** The upper floors of a great house, over its tall ranges only: the hall, the common room and the lean-tos show their roofs beside them. */
export function greatFloors(shell, brief, plan, { reserved, X0, Y0 }) {
  const ground = shell.floors[0], up = brief.upper ?? 0; shell.stairs ??= [];
  const fl = g => (g.o === "v" ? flight("v", X0 + g.c, Y0 + g.t0, g.dir) : flight("h", Y0 + g.c, X0 + g.t0, g.dir)), at = q => ({ ...q, x: X0 + q.x, y: Y0 + q.y });
  const low = plan.ranges.filter(r => !r.tall).map(at), under = new Set(); for (const r of low) for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) under.add(`${x},${y}`);
  /* (nor a window behind the great stack) */
  if (plan.stack) for (const x of [-1, 0]) for (let y = Math.floor(plan.stack.y - 0.75); y < plan.stack.y + 0.75; y++) under.add(`${X0 + plan.stack.x + x},${Y0 + y}`);
  const made = plan.levels.slice(0, up).map((L, i) => {
    const rooms = L.rooms.map(at), flights = plan.flights.filter(g => g.lower === L.id || g.upper === L.id).filter(g => g.upper !== "top" || up > 1).map(fl), avoid = new Set([...under, ...flights.flatMap(g => g.squares.map(q => q.join(",")))]);
    const openings = L.doors.flatMap(q => Array.from({ length: q.n }, (_, k) => { const t = (q.o === "h" ? X0 : Y0) + q.t + k, l = (q.o === "h" ? Y0 : X0) + q.l; return { kind: q.kind, ...(q.arch ? { arch: true } : {}), ...(q.pair ? { pair: q.pair } : {}), ...(q.o === "h" ? { a: [t, l], b: [t + 1, l] } : { a: [l, t], b: [l, t + 1] }), label: q.label }; }));
    return { id: L.id, name: FLOOR_NAMES[L.id], elev: ELEV[L.id], height: 10, outside: "below", rooms, walls: wallsOf(rooms), openings: longWindows(rooms, [...openings, ...upperWindows(rooms, brief.means, reserved, openings, avoid)], avoid, reserved), pieces: [], lights: [],
      roofs: low.map(({ id, tall, ...r }) => ({ ...r, range: id, ...(i ? { below: i + 1 } : {}) })) };
  });
  const by = { ground, ...Object.fromEntries(made.map(f => [f.id, f])) };
  for (const g of plan.flights.filter(g => by[g.lower] && by[g.upper])) {
    const f = fl(g), s = stairPieces(f, g.id, g.lower, g.upper, false); by[g.lower].pieces.push(s[0]); by[g.upper].pieces.push(s[1]); clearWindows(by[g.lower], f); clearWindows(by[g.upper], f);
    shell.stairs.push({ id: g.id, lower: g.lower, upper: g.upper, ...boxOf(f) });
  }
  shell.floors.push(...made);
  return shell;
}
