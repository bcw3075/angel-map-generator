/* Homes laid out as ranges (0.18.0, plan RP-5): a dwelling is one or more ranges, each one room deep under a roof of its own, never two strips of
   rooms under one roof. `homePlan` says which rooms, where they stand, which wall carries the fires' shared stack, where the stair or the loft's
   ladder runs and which doors are fixed; brief.mjs `shellFromBrief` turns it into walls, doors and windows as it does any building, and `homeFloors`
   lays the sleeping loft or the upper floors over the main range.
   Everything is planned with the first room at the west and the front to the south, then mirrored for half the layout numbers.
   Four programmes (`programmeOf`):
     cottage  main room with the fire at its gable, inner room; a loft over the inner end
     three    kitchen, main room, parlour with the best bed; from medium a store in a lean-to, when large a chamber to spare; a loft over the kitchen
     grown    those three under a full upper floor, the old folks' chamber in a wing, a dairy lean-to from medium, a store when large
     town     parlour and hall to the street, the kitchen in a wing behind, a store or scullery, a study when large; chambers off the stair's
              head. A poor family's has kitchen and main room to the street, and no parlour
   In the country a wing may stand before the house as well as behind it, by the layout number.
   Pure logic, no Foundry globals. The sizes are Angel's own, inside the ranges ROOMS gives. */
import { wallsOf } from "./brief.mjs";
import { FLOOR_NAMES, ELEV, flight, boxOf, stairPieces, clearWindows, upperWindows } from "./floors.mjs";

/** How deep a range is, wall to wall, in squares: a poor house's, and any other's (one of the two, by the layout number). A poor cottage was
    asked for at 4 to 5; five keeps a bed and a way past it. */
export const DEEP = { humble: [5], other: [5, 6], tall: [6] };
/** The longest a home's plan may be either way, so a house alone keeps to a map of 30 squares with its yard. */
export const LONGEST = 24;
export const TOWNS = new Set(["smalltown", "largetown", "city"]);

/* a farm by a small town still stands in its own fields */
const isFarm = b => b.farm === true || b.kind === "farm";
/** Which of the four programmes a home follows: a town's or a rich household's, a family of several generations', a poor small house's, any other. */
export const programmeOf = b => ((TOWNS.has(b.settlement) && !isFarm(b)) || b.means === "grand" ? "town" : b.household === "large" ? "grown" : b.means === "humble" && b.size === "small" ? "cottage" : "three");
/** The rectangles a building stands on: a home's ranges, or its one box. What the yard, the paths and the checks keep clear of. */
export const standsOn = b => b.ranges ?? [b.box];
/** The floors a household builds for itself: { upper, loft }. Two upper floors only where ground is dear. */
export function floorsFor(b) {
  switch (programmeOf(b)) {
    case "town": return { upper: b.household === "large" && (b.settlement === "city" || b.settlement === "largetown") ? 2 : 1, loft: false };
    case "grown": return { upper: 1, loft: false };
    default: return { upper: 0, loft: true };
  }
}

/** The floors a home has, in words: what the window says beside "By the household", and a notice. */
export const floorsWords = b => (b.loft ? "a sleeping loft" : ["one floor", "an upper floor", "two upper floors"][b.upper ?? 0]);
/** One line when the floors a GM picked for a home aren't what its household would build, or "". Nothing picked is changed. */
export function unusualFloors(b) {
  if (b.floorsBy !== "gm") return "";
  const f = floorsFor(b); if (f.upper === (b.upper ?? 0) || (f.loft && !b.upper)) return "";
  const who = `${b.household === "large" ? "A large" : "A small"} family ${TOWNS.has(b.settlement) && !isFarm(b) ? "in a town" : b.means === "grand" ? "of such means" : isFarm(b) ? "on a farm" : "in the country"}`;
  return `${who} usually has ${floorsWords(f)}. Built with ${b.upper ? floorsWords({ upper: b.upper }) : "no upper floor"}, as you picked.`;
}

/** The plan of a home: { W, D, rooms, ranges, stack, flight, ladder, doors, form }. Squares from the building's own corner. */
export function homePlan(brief, rand) {
  const form = programmeOf(brief), up = brief.upper ?? 0, loft = !!brief.loft && !up, hands = brief.farm ? brief.hands ?? 0 : 0;
  /* (a house carried up two floors needs the depth for a second flight, whoever owns it) */
  const deep = up > 1 ? DEEP.tall : brief.means === "humble" ? DEEP.humble : DEEP.other, d = deep[Math.floor(rand() * deep.length)], big = { small: 0, medium: 1, large: 2 }[brief.size];
  const some = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1)), turn = rand(), side = rand();
  let flip = rand() < 0.5;
  const rooms = [], ranges = [], doors = [], seen = {};
  /* y is counted from the front range's back wall for now (what stands behind is above it, negative), and moved down at the end */
  const room = (purpose, x, y, w, h, more = {}) => { seen[purpose] = (seen[purpose] ?? 0) + 1; const r = { purpose, nth: seen[purpose], x, y, w, h, ...more }; rooms.push(r); return r; };
  const range = (id, x, y, w, h, ridge, roof, label) => { const r = { id, x, y, w, h, ...(roof === "leanto" ? { high: ridge } : { ridge }), form: roof, label };   /* (a lean-to has no ridge: `high`, the edge at the wall it leans on) */ ranges.push(r); return r; };
  const roof = brief.means === "grand" ? "hip" : "gable";

  /* ---- the front range ---- */
  /* the bay the stair or landing takes at the main room's near end, and what the chambers past it need */
  const bay = up > 1 ? 5 : 4, poor = brief.means === "humble", many = brief.household === "large", townhouse = TOWNS.has(brief.settlement) && !isFarm(brief), plain = poor ? { kit: "plainchamber" } : {};
  /* gable end to the street, its rooms in line behind and its front door in the passage at its side: a town house but a wide-fronted large or rich one,
     and some in a village by the layout number (`turnHome` lays it so once it is built) */
  const alone = !brief.farm && !brief.part, trade = rand(), line = townhouse && !poor && brief.means !== "grand" && big < 2, side2 = rand(), turned = alone && (line || (townhouse && poor) || (brief.settlement === "village" && brief.means !== "grand" && side2 < 0.3)) ? { mirror: rand() < 0.5 } : null;
  if (turned) flip = townhouse ? !poor : form === "cottage";   /* the parlour, or a poor family's main room, is the end on the road, and the kitchen the end by the back yard */
  /* a town house whose GM wants one floor sleeps its people on it (live test 0.18.0: the chambers were all over it, so nobody had a bed). A ruin keeps its plan: its chambers fell in */
  const lone = form === "town" && !up && !["crumbling", "fallen"].includes(brief.condition);
  let first, main, end = null;
  if (form === "cottage") {
    main = up ? bay + 5 : 8 + (turn < 0.5 ? 1 : 0);
    first = room("bedroom", 0, 0, 5, d, { label: "the inner room", kit: "innerroom" });
  } else if (form === "town" && !poor) {
    first = room("parlour", 0, 0, line && big ? 6 : 6 + Math.min(big, 1) + (d === 5 && turn < 0.5 ? 1 : 0), d, line && turned && !many && !lone && trade < 0.6 ? { kit: "craftroom", label: "the front workroom" } : line && many ? { kit: "parlourbed", label: "the parlour with the old folks' bed" } : up ? {} : { kit: "parlourbed", label: "the parlour with the best bed" });
    main = line && big ? (up > 1 ? 9 : 8) : up > 1 ? 10 : 9;
  } else {
    /* (a poor family in a town has its kitchen and its main room on the street, and no parlour) */
    first = room("kitchen", 0, 0, loft || big || up > 1 || brief.cellar ? 6 : 5, d, { kit: "homekitchen" });
    main = form === "town" ? (up > 1 ? 10 : 9) : form === "grown" ? 9 + (up > 1 || (big === 2 && !hands) ? 1 : 0) : up ? 8 + (up > 1 ? 1 : 0) + (big === 2 && !hands || brief.cellar ? 1 : 0) : 7 + (big || (d === 5 && !poor) ? 1 : 0) + (turn < 0.3 ? 1 : 0);
  }
  const kb = first.w;
  const living = room("living", kb, 0, main, d, { label: form === "cottage" ? "the main room (kitchen and hearth)" : form === "town" && !poor ? "the hall" : "the main room", kit: form === "cottage" ? "cottageroom" : poor ? "plainplace" : "houseplace" });
  let L = kb + main;
  if (form === "three" || form === "grown") {
    end = room("bedroom", L, 0, Math.min(6 + (form === "grown" ? 0 : (big === 2 ? 1 : 0) + (d === 5 && side < 0.4 ? 1 : 0)), LONGEST - L), d, { label: "the parlour with the best bed", kit: "parlourbed" }); L += end.w;
  } else if (line) {
    room("kitchen", L, 0, 6, d, { kit: "homekitchen" }); L += 6; if (big) { room("store", L, 0, 3, d); L += 3; }
  } else if (form === "town" && (many || (poor && lone))) { end = poor && turned && up ? room("parlour", L, 0, 5, d, { label: "the front workroom", kit: "plaincraft" }) : room("bedroom", L, 0, 5, d, { label: many ? "the old folks' chamber" : "the chamber", ...plain }); L += 5; }   /* (and so a third chamber over it) */
  const study = form === "town" && !poor && brief.size === "large", twoWings = study && (many || brief.means === "grand" || turn < 0.5);
  if (study && !twoWings) { end = room("study", L, 0, 5, d); L += 5; }
  range("main", 0, 0, L, d, "x", roof, "the roof of the house's front range");

  /* ---- behind it, or before it: wings and lean-tos, one more for each size up ---- */
  /* the stair stands against the back wall at the main room's near end: what is behind the main room begins past it */
  const past = kb + (up ? bay : 1), fore = !townhouse && rand() < 0.5;
  const wing = (x, w, parts, label, ahead = false) => { let y = ahead ? d : 0, h = 0; for (const [p, hh, more] of parts) { if (!ahead) y -= hh; h += hh; room(p, x, y, w, hh, more); if (ahead) y += hh; } range(ranges.some(r => r.id === "wing") ? "wing-2" : "wing", x, ahead ? d : y, w, h, "y", "gable", label); };   /* (a gable whoever owns it: a hipped end would slope down against the taller range it runs into) */
  const lean = (p, x, w, h, more, label) => { room(p, x, -h, w, h, more); range("leanto", x, -h, w, h, "s", "leanto", label); };
  /* a chamber wing: before the kitchen, or behind the main room where the stair leaves it four squares */
  const chamber = (label, more) => { const w = some(5, 6), room4 = L - past >= 5 && main - (up ? bay : 1) >= 4; if (fore || !room4) wing(0, kb, [["bedroom", some(5, 6), { label, ...more }]], "the lower roof of the wing in front", true); else wing(past, Math.min(w, L - past), [["bedroom", some(5, 6), { label, ...more }]], "the lower roof of the wing behind"); return fore || !room4; };
  if (form === "town") {
    const R = kb + main, w = Math.min(poor ? 5 : some(5, 6), R - past), x = Math.max(past, R - w), staff = brief.means === "grand";
    if (line) ;   /* (all in one range) */
    else if (poor) { if (big) lean("store", 0, kb, 3, {}, "the lean-to roof over the storeroom"); if (big === 2) wing(x, w, [["bedroom", 5, { label: "the lodger's chamber", ...plain }]], "the lower roof of the wing behind"); }
    else wing(x, w, [["kitchen", w === 5 ? some(6, 7) : 6, { kit: "homekitchen" }], ...(staff ? [["dairy", 4, brief.cows ? {} : { label: "the scullery", kit: "scullery" }]] : big ? [["store", 3 + Math.min(big, 1), {}]] : []), ...(staff && (big || hands) ? [["bedroom", hands > 2 ? 6 : 5, hands ? { label: "the farmhands' chamber", kit: "farmhands", own: true } : { label: "the servants' chamber", kit: "servants" }]] : [])], "the lower roof of the kitchen wing");
    if (twoWings) wing(0, Math.min(first.w, 6), [["study", 5, {}]], "the lower roof of the study's wing", fore && d - Math.min(...rooms.map(r => r.y)) + 5 <= LONGEST);
  } else if (form === "grown" || hands > 2) {
    const old = form === "grown";
    chamber(old ? "the old folks' chamber" : "the farmhands' chamber", old ? plain : { kit: "farmhands", own: true });
    /* (Fable review 113: a full dairy on a farm with no cow) */
    if (brief.farm && !brief.cows) lean("dairy", 0, kb, 4, { label: "the scullery", kit: "scullery" }, "the lean-to roof over the scullery"); else if (big || brief.farm) lean("dairy", 0, kb, 4, {}, "the lean-to roof over the dairy");
    if (old && hands) { room("bedroom", L, 0, 5, d, { label: "the farmhands' chamber", kit: "farmhands", own: true }); range("end", L, 0, 5, d, "x", "gable", "the lower roof of the farmhands' chamber"); }   /* (past the parlour, by a door of their own: the kitchen keeps its outside wall) */
    /* a store under a lean-to at the kitchen's gable, where the household has grown into every other corner */
    else if (old && big === 2 && L + 3 <= LONGEST) { room("store", -3, 0, 3, d); range("leanto-2", -3, 0, 3, d, flip ? "w" : "e", "leanto", "the lean-to roof over the storeroom"); }
  } else if (form === "three" && (big || brief.farm)) {
    /* the store under the slope of a lean-to: behind the kitchen, or behind the main room; and in a large house a chamber to spare */
    const spare = big === 2 && !poor, ahead = spare && chamber("the guest chamber", { kit: "guestroom" });
    const w = Math.min(6, Math.max(5, kb)), atMain = !up && (loft || side < 0.4) && main >= 7 && (!spare || ahead);
    if (brief.cows) lean("dairy", atMain ? kb + main - w : 0, atMain ? w : kb, 4, {}, "the lean-to roof over the dairy"); else lean("store", atMain ? kb + main - w : 0, atMain ? w : kb, 3, {}, "the lean-to roof over the storeroom");
  }

  /* ---- fires, stairs, fixed doors ---- */
  /* one stack between the two heated rooms, their fires back to back on it, clear of the back wall's stair and the door beside it */
  const stack = form === "cottage" ? null : { x: kb, y: up > 1 ? d - 2.05 : up || loft || turn < 0.5 ? d - 1.6 : 1.6, a: first, b: living };
  const nearBack = !stack || stack.y > d / 2, doorRow = nearBack ? 1 : d - 2;
  doors.push({ a: first, b: living, o: "v", l: kb, t: form === "cottage" && loft ? 0 : doorRow });
  let f = null, f2 = null, box = null;
  if (up) {
    f = { o: "h", c: 0, t0: kb + 1, dir: -1 };
    if (up > 1) f2 = { o: "h", c: d - 1, t0: kb + 1, dir: -1 };
  } else if (loft) {
    /* a ladder stair against the end wall of the room below: the kitchen's gable, or in a cottage the inner room's partition */
    const x = form === "cottage" ? kb : 0; f = { o: "v", c: x, t0: 1, dir: -1 };
    box = { x: 0, y: 0, w: form === "cottage" ? kb + 1 : kb, h: d };
  }

  return setDown({ form, d, rooms, ranges, stack, doors, bay, turned, fireAhead: line && big > 0, f, f2, loft: box, first, living, end, flip });
}

/** A plan set down with its corner at 0, 0, and mirrored left to right where it says `flip`: { ...plan, W, D }. In place. */
export function setDown(plan) {
  const { rooms, ranges, stack, doors, flip, loft: box } = plan;
  const x0 = Math.min(...rooms.map(r => r.x)), y0 = Math.min(...rooms.map(r => r.y)), W = Math.max(...rooms.map(r => r.x + r.w)) - x0, D = Math.max(...rooms.map(r => r.y + r.h)) - y0;
  const X = (x, w = 0) => (flip ? W - (x - x0) - w : x - x0), box2 = q => Object.assign(q, { x: X(q.x, q.w), y: q.y - y0 });
  for (const q of [...rooms, ...ranges, ...(box ? [box] : [])]) box2(q);
  for (const q of doors) { if (q.o === "v") { q.l = X(q.l); q.t -= y0; } else { q.l -= y0; q.t = X(q.t, 1); } }
  const lay = g => (g ? (g.o === "h" ? { o: "h", c: g.c - y0, t0: X(g.t0, 3), dir: flip ? -g.dir : g.dir } : { o: "v", c: X(g.c, 1), t0: g.t0 - y0, dir: g.dir }) : null);
  if (stack) { stack.x = X(stack.x); stack.y -= y0; }
  return { ...plan, W, D, f: lay(plan.f), f2: lay(plan.f2) };
}

/** The pieces of a stack between two rooms: the chimney through the wall between them and a fire each side, back to back. `X0`, `Y0`: where the
    building stands. */
export function stackPieces(plan, ids, X0, Y0) {
  const S = plan.stack; if (!S) return [];
  const x = X0 + S.x, cy = Y0 + S.y, r3 = v => Math.round(v * 1000) / 1000, out = [{ id: "house-stack", kind: "chimney", label: "the house's great stone chimney", x: r3(x - 0.45), y: r3(cy - 0.7), w: 0.9, h: 1.4, z: 18, color: "#6b5a50", keep: true, onWall: true, between: [S.a, S.b].filter(Boolean).map(r => r.label ?? (r.purpose === "kitchen" ? "the kitchen" : "the parlour")).join(" and ") }];
  for (const r of [S.a, S.b].filter(Boolean)) {   /* (a two-room home's stack against its shop has the one fire, `cook`: furnish.mjs knows a lone fire as "hearth", and lit a second beside it) */
    const west = r.x < S.x, cook = r.purpose === "kitchen" || !!S.cook, len = cook ? 2.2 : 2, deep = 0.8;
    out.push({ id: S.cook ? "hearth" : `${ids.get(r)}-hearth`, kind: "hearth", label: cook ? "a wide cooking hearth with a pot on its hook" : r.purpose === "parlour" ? "a stone fireplace with a log fire burning" : "a broad stone fireplace with a log fire burning", x: r3(west ? x - 0.5 - deep : x + 0.5), y: r3(cy - len / 2), w: deep, h: len, z: 4, color: "#7d776e",
      face: west ? "w" : "e", glow: "#ff8a20", keep: true, stack: "house-stack" });
  }
  return out;
}

/** The loft or the upper floors of a home, over its front range only: the lower ranges show their roofs beside it. */
export function homeFloors(shell, brief, plan, { reserved, rand, X0, Y0 }) {
  const up = brief.upper ?? 0; shell.stairs ??= []; if (!up && !plan.loft) return shell;
  const ground = shell.floors[0], M = plan.ranges.find(r => r.id === "main"), at = q => ({ x: X0 + q.x, y: Y0 + q.y, w: q.w, h: q.h }), m = at(M);
  const fl = g => flight(g.o, (g.o === "h" ? Y0 : X0) + g.c, (g.o === "h" ? X0 : Y0) + g.t0, g.dir), f = fl(plan.f), f2 = plan.f2 ? fl(plan.f2) : null;
  const low = plan.ranges.filter(r => r !== M), roofsOf = below => low.map(r => ({ ...at(r), form: r.form, ...(r.ridge ? { ridge: r.ridge } : {}), ...(r.high ? { high: r.high } : {}), label: r.label, range: r.id, ...(below > 1 ? { below } : {}) }));
  /* no window looks into a lower roof, nor stands behind a flight */
  const under = new Set(); for (const r of low.map(at)) for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) under.add(`${x},${y}`);
  /* (0.19.0: nor behind the stack, which would take it away again: a middle chamber was left with none) */
  if (plan.trade && plan.stack) for (const x of [-1, 0]) for (let y = Math.floor(plan.stack.y - 0.75); y < plan.stack.y + 0.75; y++) under.add(`${X0 + plan.stack.x + x},${Y0 + y}`);
  const floor = (id, name, rooms, openings, roofs, flights) => {
    const avoid = new Set([...under, ...flights.flatMap(g => g.squares.map(p => p.join(",")))]);
    const windows = upperWindows(rooms, brief.means, reserved, openings, avoid);
    /* the flights take the stair's outside walls, all but the squares at their feet and heads: a small window over one of those lights the stair */
    const S = rooms.find(r => /-(?:landing|stair)$/.test(r.id)), lit = S && windows.some(o => o.a[1] === o.b[1] && [S.y, S.y + S.h].includes(o.a[1]) && [m.y, m.y + m.h].includes(o.a[1]) && o.a[0] >= S.x && o.b[0] <= S.x + S.w);
    /* (or, where every one of those is taken, a stair window over the flight going down) */
    const over = flights.slice(0, 1).flatMap(g => g.squares.map(p => p[0])).sort((p, q) => p - q);
    if (S && !lit) for (const [l, y] of [[m.y, m.y], [m.y + m.h, m.y + m.h - 1]].filter(([l]) => l === S.y || l === S.y + S.h)) { const out = l === m.y ? y - 1 : y + 1, x = [...[S.x, S.x + S.w - 1].filter(x => !avoid.has(`${x},${y}`)), ...over].find(x => x >= S.x && x < S.x + S.w && !avoid.has(`${x},${out}`) && !windows.some(o => o.a[1] === l && o.b[1] === l && o.a[0] <= x + 1 && o.b[0] >= x)); if (x !== undefined) { windows.push({ kind: "window", a: [x, l], b: [x + 1, l] }); break; } }
    return { id, name, elev: ELEV[id], height: 10, outside: "below", rooms, walls: wallsOf(rooms), openings: [...openings, ...windows], pieces: [], lights: [], roofs };
  };
  const door = (o, l, t, a, b) => ({ kind: "door", ...(o === "h" ? { a: [t, l], b: [t + 1, l] } : { a: [l, t], b: [l, t + 1] }), label: `the door between ${a} and ${b}` });
  const name = (g, id, lower, upper, words) => { const s = stairPieces(g, id, lower, upper, false); if (words) { s[0].label = words[0]; s[1].label = words[1]; } return s; };
  if (!up) {
    const b = at(plan.loft), rest = b.x === m.x ? { x: b.x + b.w, y: m.y, w: m.w - b.w, h: m.h } : { x: m.x, y: m.y, w: m.w - b.w, h: m.h };
    const rooms = [{ id: "upper-loft", purpose: "sleeploft", kit: "sleeploft", zone: "private", label: "the sleeping loft", ...b, floor: "planks" }];
    const u = floor("upper", "Sleeping loft", rooms, [], [{ ...rest, form: M.form, ridge: "x", label: "the roof over the rest of the house", range: "main", level: true }, ...roofsOf(1)], [f]);
    const s = name(f, "stair-upper", "ground", "upper", ["a steep wooden ladder stair going up to the sleeping loft", "the open well of the ladder stair down to the ground floor, with a rail"]);
    ground.pieces.push(s[0]); u.pieces.push(s[1]); clearWindows(ground, f);
    shell.stairs.push({ id: "stair-upper", lower: "ground", upper: "upper", ...boxOf(f) }); shell.floors.push(u); return shell;
  }
  /* the stair's bay, on the main room's side of the partition, and the chambers either side of it */
  const kb = X0 + (plan.flip ? plan.living.x + plan.living.w : plan.living.x), dir = plan.flip ? -1 : 1, cols = (from, n) => (dir > 0 ? { x: kb + from, w: n } : { x: kb - from - n, w: n });
  const A = plan.first.w, rest = m.w - A - plan.bay, split = rest >= 9 && rest > m.h ? Math.floor(rest / 2) : 0;
  const poor = brief.means === "humble", large = brief.household === "large", town = plan.form === "town", farm = brief.farm && (brief.hands ?? 0) > 0 && !plan.rooms.some(r => r.kit === "farmhands"), maid = brief.farm || plan.over ? brief.means === "grand" : brief.means !== "humble";   /* (a rich farm has its dairymaid, a rich trade its maid) */
  const open = rand();
  const lay = (id, below) => {
    /* (0.19.0: `plan.over` names a trade's chambers for who sleeps there: { upper: { a, b, c }, top }, each { purpose, kit, label }) */
    const top = id === "top", R = (key, purpose0, kit0, label0, c, y = m.y, h = m.h) => { const { purpose = purpose0, kit = kit0, label = label0 } = plan.over?.[id]?.[key.replace("chamber-", "")] ?? {}; return { id: `${id}-${key}`, purpose, ...(kit ? { kit } : {}), zone: purpose === "corridor" ? "corridor" : purpose === "store" ? "service" : "private", label, ...c, y, h, floor: "planks" }; };
    const rooms = [], ops = [], vx = n => (dir > 0 ? kb + n : kb - n), row = m.y + 1;
    /* the best bed is in the parlour below, or in the chamber over it: never in a room walked through */
    const a = top ? (maid ? R("chamber-a", "bedroom", "servants", "the servants' garret", cols(-A, A)) : R("chamber-a", "store", "garret", "the garret store", cols(-A, A))) : town ? R("chamber-a", "bedroom", poor ? "plainchamber" : "bestchamber", "the best chamber", cols(-A, A)) : R("chamber-a", "bedroom", farm ? "farmhands" : poor ? "plainchamber" : null, farm ? "the farmhands' chamber" : "the chamber over the kitchen", cols(-A, A));
    const thru = split > 0, b = top ? R("chamber-b", thru ? "chamber" : "bedroom", large ? (poor ? "plainchamber" : null) : "guestroom", large ? "the married son's chamber" : "the guest chamber", cols(plan.bay, thru ? split : rest)) : R("chamber-b", thru ? "chamber" : "bedroom", large ? "children" : "fewchildren", "the children's chamber", cols(plan.bay, thru ? split : rest));
    rooms.push(a);
    if (f2) {
      const s = R("stair", "stairroom", top ? "stairgarret" : "stairroom", top ? "the garret at the stair's head" : "the stair chamber", cols(0, plan.bay)); rooms.push(s);
      ops.push(door("v", vx(0), row, s.label, a.label), door("v", vx(plan.bay), row, s.label, top && thru ? "the drying loft" : b.label));
    } else if (plan.bay >= 6 || (!maid && open < 0.5)) {   /* (0.19.0: over a tavern's wide kitchen a landing seven long was a hallway: a chamber) */   /* (no closet: the stair comes up in a chamber of its own, used for what the household stores) */
      const s = R("stair", "stairroom", "stairroom", "the stair chamber", cols(0, plan.bay)); rooms.push(s);
      ops.push(door("v", vx(0), row, s.label, a.label), door("v", vx(plan.bay), row, s.label, b.label));
    } else {
      const s = R("landing", "corridor", null, "the landing", cols(0, plan.bay), m.y, 2), c = R("closet", "store", maid ? "maidcloset" : poor ? "plaincloset" : "linenstore", maid ? "the maid's closet" : poor ? "the store closet" : "the linen closet", cols(0, plan.bay), m.y + 2, m.h - 2); rooms.push(s, c);
      const k = rand() < 0.5 ? 1 : 2;
      ops.push(door("v", vx(0), row, s.label, a.label), door("v", vx(plan.bay), row, s.label, b.label), door("h", m.y + 2, dir > 0 ? kb + k : kb - k - 1, s.label, c.label));
    }
    rooms.push(b);
    if (thru) { const c = R("chamber-c", "bedroom", top ? null : large ? (poor ? "plainchamber" : null) : "guestroom", top ? "the end chamber" : large ? "the young couple's chamber" : "the guest chamber", cols(plan.bay + split, rest - split)); if (top) { Object.assign(c, { purpose: b.purpose === "chamber" ? "bedroom" : b.purpose, kit: b.kit, label: b.label }); if (!c.kit) delete c.kit; Object.assign(b, { purpose: "store", kit: "dryloft", zone: "service", label: "the drying loft" }); }   /* (the washing by the stair, the chamber at the end: nobody carries it through a bedroom) */
      rooms.push(c);
      ops.push(door("v", vx(plan.bay + split), m.y + (rand() < 0.5 ? 1 : m.h - 2), b.label, c.label)); }
    const made = floor(id, FLOOR_NAMES[id], rooms, ops, roofsOf(below), [f, ...(f2 ? [f2] : [])].filter(g => !(top && g === f)));
    /* one chamber has a fire of its own, on the great stack that rises past it: never a poor house's, never the garret's, nor a chamber too small for bed and fire */
    const S = plan.stack, by = [a, ...(plan.over ? [b] : [])].find(r => S && r.w >= 5 + (r === a) && [r.x, r.x + r.w].includes(X0 + S.x)); if (!top && by && brief.means !== "humble") { const x = X0 + S.x, west = by.x < x;
      made.pieces.push({ id: "upper-flue-fire", kind: "hearth", label: "a small fireplace in the wall, a few coals in its grate", x: Math.round((west ? x - 1.1 : x + 0.5) * 1000) / 1000, y: Math.round((Y0 + S.y - 0.6) * 1000) / 1000, w: 0.6, h: 1.2, z: 3.5, color: "#7d776e",
        face: west ? "w" : "e", glow: "#ff8a20", keep: true, stack: "house-stack" });
      made.lights.push({ kind: "hearth", fixture: "upper-flue-fire", x: west ? x - 1.3 : x + 1.3, y: Y0 + S.y, bright: 5, dim: 15, color: "#ff8a20" }); }
    return made;
  };
  const u = lay("upper", 1), s1 = name(f, "stair-upper", "ground", "upper"); ground.pieces.push(s1[0]); u.pieces.push(s1[1]); clearWindows(ground, f); shell.floors.push(u);
  shell.stairs.push({ id: "stair-upper", lower: "ground", upper: "upper", ...boxOf(f) });
  if (f2) { const t = lay("top", 2), s2 = name(f2, "stair-top", "upper", "top"); u.pieces.push(s2[0]); t.pieces.push(s2[1]); shell.floors.push(t); shell.stairs.push({ id: "stair-top", lower: "upper", upper: "top", ...boxOf(f2) }); }
  return shell;
}

/** A home laid gable end to the road (`plan.turned`): the whole shell with across and down swapped, so its front looks east, or west when mirrored too, and
    its first or last room is on the road; and a deeper yard behind, as far as a map of 30 squares allows. In place. */
export function turnHome(shell, plan) {
  if (!plan.turned) return shell;
  const town = TOWNS.has(shell.brief.settlement), extra = Math.max(0, Math.min(town ? 5 : 2, 30 - shell.cols)), cols = shell.rows, m = plan.turned.mirror;
  const pt = ([x, y]) => [m ? cols - y : y, x + extra], side = v => ({ n: m ? "e" : "w", s: m ? "w" : "e", w: "n", e: "s" }[v] ?? v), r3 = v => Math.round(v * 1000) / 1000;
  const box = q => { const [x, y] = pt([q.x, q.y]); Object.assign(q, { x: r3(m ? x - q.h : x), y: r3(y), w: q.h, h: q.w }); if (q.ridge) q.ridge = q.ridge === "y" ? "x" : "y"; if (q.high) q.high = side(q.high); };
  for (const f of shell.floors) {
    f.rooms.forEach(box); (f.roofs ?? []).forEach(box); f.pieces.forEach(p => { box(p); for (const k of ["face", "head", "headAt"]) if (p[k]) p[k] = side(p[k]); });
    for (const w of [...f.walls, ...f.openings]) { const a = pt(w.a), b = pt(w.b), far = a[0] > b[0] || a[1] > b[1]; w.a = far ? b : a; w.b = far ? a : b; }
    for (const l of f.lights) [l.x, l.y] = pt([l.x, l.y]);
  }
  for (const s of shell.stairs) { box(s); s.footFace = side(s.footFace); s.headFace = side(s.headFace); }
  shell.ranges.forEach(box); shell.rows = shell.cols + extra; shell.cols = cols;
  /* the gable on the road looks out on it: a window near each corner on every floor, where the side walls had them all */
  const M = shell.ranges.find(r => r.id === "main"), y = M.y + M.h;
  for (const f of shell.floors.filter(f => f.id !== "cellar")) {
    const r = f.rooms.find(q => q.y + q.h === y && q.x === M.x); if (!r || (plan.form === "cottage" && r.purpose === "living")) continue;   /* (a loft stands at the back, short of that gable; a cottage's fire stands in it) */
    const ends = [r.x + 1, r.x + r.w - 2], on = o => o.a[1] === y && o.b[1] === y, unit = x => ({ a: [x, y], b: [x + 1, y] });
    if (r.label === "the front workroom") {   /* (the customers' own way in from the street, beside its window) */
      f.openings = f.openings.filter(o => !on(o)); f.openings.push({ kind: "door", ...unit(ends[0]), label: "the workroom's door to the street" }, { kind: "window", ...unit(ends[1]) }); continue; }
    if (!f.openings.some(on)) for (const x of ends) f.openings.push({ kind: "window", ...unit(x) }); }
  return shell;
}

/** Squares of yard behind a house that stands alone in its ground (0.21.0: three were too few for what a household keeps out there). */
export const BACK_YARD = 5;
/** A lone house's ground made BACK_YARD deep on the side its back door opens to (behind it, where it has none), as long as the map stays within the 30
    squares a painting holds sharp; a town's plot keeps its own depth. In place. */
export function deepenYard(shell) {
  if (TOWNS.has(shell.brief.settlement)) return shell;
  const g = shell.floors[0], inRoom = (x, y) => g.rooms.some(r => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h), M = shell.ranges.find(r => r.id === "main");
  const sideOf = o => { const h = o.a[1] === o.b[1], x = (o.a[0] + o.b[0]) / 2, y = (o.a[1] + o.b[1]) / 2, a = h ? inRoom(x, y - 0.5) : inRoom(x - 0.5, y), b = h ? inRoom(x, y + 0.5) : inRoom(x + 0.5, y); return a === b ? null : h ? (b ? "n" : "s") : b ? "w" : "e"; };
  const backs = g.openings.filter(o => o.kind === "door" && !o.front && sideOf(o)), door = backs.find(o => /back door|kitchen/.test(o.label ?? "")) ?? backs[0];
  /* (a door in the front wall is no way to a back yard) */
  let side = door ? sideOf(door) : "n"; if (side === "s" && Math.max(door.a[1], door.b[1]) >= M.y + M.h) side = "n";
  const x0 = Math.min(...g.rooms.map(r => r.x)), y0 = Math.min(...g.rooms.map(r => r.y)), x1 = Math.max(...g.rooms.map(r => r.x + r.w)), y1 = Math.max(...g.rooms.map(r => r.y + r.h));
  const now = { n: y0, w: x0, s: shell.rows - y1, e: shell.cols - x1 }[side], flat = side === "n" || side === "s", more = Math.max(0, Math.min(BACK_YARD - now, 30 - (flat ? shell.rows : shell.cols)));
  if (!more) return shell;
  if (flat) shell.rows += more; else shell.cols += more;
  const dx = side === "w" ? more : 0, dy = side === "n" ? more : 0; if (!dx && !dy) return shell;
  const r3 = v => Math.round(v * 1000) / 1000, box = q => { q.x = r3(q.x + dx); q.y = r3(q.y + dy); }, pt = p => [r3(p[0] + dx), r3(p[1] + dy)];
  for (const f of shell.floors) { f.rooms.forEach(box); (f.roofs ?? []).forEach(box); f.pieces.forEach(box); (f.lights ?? []).forEach(box); for (const w of [...f.walls, ...f.openings]) { w.a = pt(w.a); w.b = pt(w.b); } }
  (shell.stairs ?? []).forEach(box); shell.ranges.forEach(box); return shell;
}

/** The paths of a home: from its front door down to the road, round whatever stands between; from any other door out to the nearest edge behind or beside
    it, clear of the walls it passes; and the trodden yard before its back door (across the whole plot behind a town house). */
export function homePaths(shell) {
  const g = shell.floors[0], { cols, rows } = shell, town = TOWNS.has(shell.brief.settlement), out = [];
  const inRoom = (x, y) => g.rooms.some(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h), clear = (q, by = 0) => q.x >= 0 && q.y >= 0 && q.x + q.w <= cols && q.y + q.h <= rows && !g.rooms.some(r => q.x < r.x + r.w + by && r.x < q.x + q.w + by && q.y < r.y + r.h + by && r.y < q.y + q.h + by);
  const doors = g.openings.filter(o => o.kind === "door" || o.kind === "gap").map(o => { const h = o.a[1] === o.b[1], x = Math.min(o.a[0], o.b[0]), y = Math.min(o.a[1], o.b[1]), two = h ? [[x, y - 1, 0, -1], [x, y, 0, 1]] : [[x - 1, y, -1, 0], [x, y, 1, 0]]; const q = two.filter(([i, j]) => !inRoom(i, j)); return q.length === 1 ? { o, x: q[0][0], y: q[0][1], dx: q[0][2], dy: q[0][3] } : null; }).filter(Boolean);
  const down = (x, y) => ({ x, y, w: 1, h: rows - y }), up = (x, y) => ({ x, y: 0, w: 1, h: y + 1 }), across = (x, y, dx) => (dx < 0 ? { x: 0, y, w: x + 1, h: 1 } : { x, y, w: cols - x, h: 1 });
  for (const { o, x, y, dx, dy } of doors) {
    if (o.front) { let i = x; while (dx && !clear(down(i, y)) && i > 0 && i < cols - 1) i += dx; if (i !== x) out.push({ x: Math.min(x, i), y, w: Math.abs(i - x) + 1, h: 1 }); out.push(down(i, y)); continue; }
    if (dy) { out.push(dy > 0 ? down(x, y) : up(x, y)); continue; }
    const straight = across(x, y, dx), beyond = { ...straight, ...(dx < 0 ? { w: x } : { x: x + 1, w: cols - x - 1 }) }, back = up(x, y);
    out.push(!(town && clear(back)) && clear(beyond, 1) || !clear(back) ? straight : back);
  }
  /* (0.19.0: a trade along the street keeps its yard behind the work, where its home's own door opens) */
  const street = shell.trade === "street", b = doors.find(d => (street ? d.o.front && /^the home's/.test(d.o.label ?? "") : !d.o.front && /back door/.test(d.o.label ?? ""))); if (!b) return out;
  const top = Math.min(...g.rooms.map(r => r.y));
  if (town && shell.turned && !street && top >= 4) { const deep = top > 5, k = (shell.brief.seed ?? 1) % 3, cut = !deep ? 5 : k === 0 ? 2 : k === 1 ? 5 : 6, h = deep && k !== 1 ? 3 : 2; out.push({ x: cut === 2 || b.x < cols / 2 ? 1 : cut - 1, y: top - h, w: cols - cut, h }); return out; }   /* (leaving the far end of the yard, or in a short one its far corner, to the privy) */
  if (town && !shell.turned) {   /* (a broad town house's court: the ground behind its front range, up to its wings, that its back door opens on) */
    const m = shell.ranges.find(r => r.id === "main"), h = Math.min(6, m.y - 1); let best = null;
    for (let x = 1; x < cols - 1; x++) for (let w = 3; x + w <= cols - 1; w++) for (let k = 3; k <= h; k++) { const q = { x, y: m.y - k, w, h: k }; if (clear(q) && b.x >= x && b.x < x + w && b.y >= q.y && b.y < m.y && (!best || w * k > best.w * best.h)) best = q; }
    if (best) return [...out, best]; }
  { const q = b.dy ? { x: b.x - 1, y: b.dy < 0 ? b.y - 1 : b.y, w: 3, h: 2 } : { x: b.dx < 0 ? b.x - 1 : b.x, y: b.y - 1, w: 2, h: 3 }; if (clear(q)) out.push(q); }
  return out;
}
