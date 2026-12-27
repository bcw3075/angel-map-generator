/* A farm's buildings and its yard (0.21.0, RP-8 "Farms"; Rhea, 2026-12-22, asked whether one barn fits every farm: "different barns for different
   poruses.  one barn can't fit all farms."). What the farm grows or keeps picks its buildings (surroundings.mjs FARM_BUILDINGS), each built for its
   own work: a threshing barn in bays with its cart doors facing each other in the long sides and no stalls, a cow house and a stable of real
   stalls, a hay barn that is a roof on posts, an open-fronted cart shed, a granary up on stones. They stand loosely round a yard, the house turned
   to the lane. site.mjs furnishes them and sets them down. docs/features/farm.md. Pure logic, no Foundry globals. */
import { FARM_BUILDINGS } from "./surroundings.mjs";
import { stairPieces, flight, boxOf, clearWindows, FLOOR_NAMES } from "./floors.mjs";
import { POST } from "./strong.mjs";
import { kindOf } from "./catalog.mjs";

const r3 = v => Math.round(v * 1000) / 1000;
const overlap = (a, b, m = 0) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;
const FACING = { n: "s", s: "n", w: "e", e: "w" };

/* ---------- which buildings ---------- */
/** The farm's own buildings, the table's by its words: the shell each is built by, and its id. */
const BUILDS = { "threshing barn": "barn", "cow house": "cowhouse", stable: "farmstable", "hay barn": "haybarn", granary: "granary", "cart shed": "cartshed" };
const IDS = { barn: "barn", cowhouse: "cowhouse", farmstable: "stable", haybarn: "haybarn", granary: "granary", cartshed: "cartshed" };
/** Every building of a farm: the house first, then the table's (`is`, its own word there), then what any farm of its size also has (`extra`): a tool shed,
    but where a cart shed does its work, and a granary on a large mixed farm, whose corn is threshed here. */
export function farmParts({ size = "medium", grows = "mixed" } = {}) {
  /* Fable review 2: a large farm's wealth is in its land and buildings; only a grand one keeps a large house (a humble one had ten bedrooms) */
  const out = [{ id: "house", kind: "house", size, ...(size === "large" ? { sizeBy: { humble: "medium", comfortable: "medium" } } : {}) }], n = {};
  const table = (FARM_BUILDINGS[grows] ?? FARM_BUILDINGS.mixed)[size];
  for (const b of table) { const type = BUILDS[b.is], k = (n[type] = (n[type] ?? 0) + 1);
    out.push({ id: `${IDS[type]}${k > 1 ? k : ""}`, out: type, size: b.small ? "small" : size, is: b.is, ...(b.leanTo ? { leanTo: b.leanTo } : {}), ...(grows === "mixed" && b.is === "cow house" && size === "medium" ? { team: true } : {}) }); }
  if (grows === "mixed" && size === "large") out.push({ id: "granary", out: "granary", size, is: "granary", extra: true });
  if (size !== "small" && !n.cartshed) out.push({ id: "shed", out: "shed", size, is: "tool shed", extra: true });
  return out;
}

/* ---------- the shells ---------- */
/* [short side, long side] by size, and the bays along the long one */
const DIMS = {
  barn: { small: [6, 8], medium: [8, 14], large: [9, 14] }, cowhouse: { small: [4, 8], medium: [4, 10], large: [6, 10] }, farmstable: { small: [5, 7], medium: [5, 9], large: [5, 11] },
  haybarn: { small: [5, 8], medium: [6, 9], large: [6, 9] }, cartshed: { small: [4, 8], medium: [4, 8], large: [4, 8] }, granary: { small: [4, 5], medium: [5, 5], large: [5, 6] }
};
const BAYS = { 8: [3, 2, 3], 9: [3, 3, 3], 14: [3, 3, 2, 3, 3] };
const WORDS = { barn: "the threshing barn", cowhouse: "the cow house", farmstable: "the stable", haybarn: "the hay barn", cartshed: "the cart shed", granary: "the granary" };
/** Whether farm.mjs builds this outbuilding type. */
export const isFarmShell = type => Object.hasOwn(DIMS, type);

/** One wall of a room as a line to set things along: `o` its way, `l` where it stands, `t0` to `t1`; `box(t, along, deep, off)` the box `off` squares off it. */
function wallOf(r, side) {
  const h = side === "n" || side === "s", l = side === "n" ? r.y : side === "s" ? r.y + r.h : side === "w" ? r.x : r.x + r.w, far = side === "s" || side === "e";
  return { o: h ? "h" : "v", l, t0: h ? r.x : r.y, t1: h ? r.x + r.w : r.y + r.h, box: (t, along, deep, off = 0) => { const c = far ? l - off - deep : l + off; return h ? { x: r3(t), y: r3(c), w: along, h: deep } : { x: r3(c), y: r3(t), w: deep, h: along }; } };
}
const unit = (o, l, t) => (o === "h" ? { a: [t, l], b: [t + 1, l] } : { a: [l, t], b: [l, t + 1] });
const around = r => [[r.x, r.y, r.x + r.w, r.y], [r.x + r.w, r.y, r.x + r.w, r.y + r.h], [r.x + r.w, r.y + r.h, r.x, r.y + r.h], [r.x, r.y + r.h, r.x, r.y]].map(([a, b, c, d]) => ({ a: [a, b], b: [c, d], kind: "outer" }));
const post = (id, x, y, label, open = false) => ({ id, kind: "pillar", bears: true, post: true, ...(open ? { walk: true } : {}), label, x: r3(x - POST / 2), y: r3(y - POST / 2), w: POST, h: POST, z: 10, color: "#6f4a2a", keep: true });
const lines = bays => bays.slice(0, -1).reduce((o, b) => [...o, (o.at(-1) ?? 0) + b], []);
const STALL = { along: 1.25, deep: 1.85 };
const BEASTS = { cow: "a cow stall with straw, a tether rail and a hay rack", horse: "a horse stall with straw and a manger", ox: "an ox stall with straw and a manger" };
/** A row of `n` stalls down one wall, the first `from` squares along it; each open to the middle of the room. */
function stalls(r, side, from, n, beast, id) {
  const W = wallOf(r, side);
  return Array.from({ length: n }, (_, i) => ({ id: `${id}-${i + 1}`, kind: "stall", label: BEASTS[typeof beast === "function" ? beast(i) : beast], ...W.box(W.t0 + from + i * STALL.along, STALL.along, STALL.deep, 0.05), z: 4.5, color: "#7b5634", face: FACING[side], keep: true }));
}
/** The drain behind a row of stalls, along its open ends. */
function drain(r, side, from, n, id) { const W = wallOf(r, side); return { id, kind: "drain", label: "a shallow stone drain along the stalls", ...W.box(W.t0 + from, r3(n * STALL.along), 0.3, STALL.deep + 0.2), z: 0.03, color: "#6d6a62", keep: true }; }

/** 0.21.0: the horses of an inn's stable or a manor's coach house: one row of real stalls (about half as many as an inn has guest beds, at least four) down the
    room's `back`, from its end away from the doors, the drain behind them. */
const HORSES = { stable: { small: [4, 5, 5], medium: [5, 6, 7], large: [7, 8, 9] }, coachhouse: { small: [3, 4, 4], medium: [4, 5, 6], large: [5, 6, 7] } };
export function stallRow(r, type, size, means, { back, doorEnd = "s" }) {
  const n = HORSES[type][size][["humble", "comfortable", "grand"].indexOf(means)] ?? 4, from = doorEnd === "n" ? r3(r.h - 0.15 - n * STALL.along) : 0.15;
  return [...stalls(r, back, from, n, "horse", "stall"), drain(r, back, from, n, `${type}-drain`)];
}

/** One farm building as a shell of its own at (m, m), its rooms furnished later. `lie`: "h" along the map or "v" up it; `yard`: the side the yard lies on; `back`: for
    one that lies "v", the long side away from the yard's middle (its stalls stand there); `loft`: false in a ruin. */
export function farmShell(part, means, { lie = "h", yard = "s", back = lie === "h" ? FACING[yard] : "e", loft = true, m = 3 } = {}) {
  const type = part.out, size = part.size, [s, l] = DIMS[type][size], w = lie === "h" ? l : s, h = lie === "h" ? s : l, label = WORDS[type], humble = means === "humble";
  const r = { id: type, purpose: type === "farmstable" ? "stable" : type, ...(type === "farmstable" ? { kit: "farmstable" } : {}), zone: "public", label, x: m, y: m, w, h, floor: type === "granary" ? "planks" : "earth" };
  const rooms = [r], openings = [], pieces = [], walls = around(r), at = side => wallOf(r, side), opp = FACING[back];
  const door = (side, t, extra = {}) => { const W = at(side); openings.push({ kind: "door", ...unit(W.o, W.l, W.t0 + t), front: true, label: `the door of ${label}`, ...extra }); };
  const pair = (side, t, id, words, front) => { for (const k of [0, 1]) door(side, t + k, { front, pair: id, label: words }); };
  const window = (side, t) => { const W = at(side), u = unit(W.o, W.l, W.t0 + t); if (t < 1 || W.t0 + t + 2 > W.t1) return; if (!openings.some(o => [o.a, o.b].some(p => [u.a, u.b].some(q => p[0] === q[0] && p[1] === q[1])))) openings.push({ kind: "window", ...u }); };
  const open = (side, front = side === yard) => { const W = at(side); for (let t = W.t0; t < W.t1; t++) openings.push({ kind: "gap", way: true, ...(front && t === W.t0 + Math.floor((W.t1 - W.t0) / 2) ? { front: true } : {}), label: `the open side of ${label}`, ...unit(W.o, W.l, t) }); };
  const xy = (t, d) => (lie === "h" ? [m + t, m + d] : [m + d, m + t]);   /* a spot `t` along the long side and `d` in from the top or the left */
  let ranges = null, stair = null, w0 = w;
  if (type === "barn") {
    /* bays 3 squares long and the middle one 2, the cart doors of both long sides facing each other across it. Over 6 wide: a row of posts each side, two
       squares in, one at every bay (they part the nave from its aisles).
       No window: sheaves stand against its walls, and the cart doors give the light to thresh by */
    const bays = BAYS[l], cut = lines(bays), mid = cut[(cut.length - 2) / 2] ?? cut[0];
    pair(yard, mid, "barn-front", "the barn's great cart doors", true); pair(FACING[yard], mid, "barn-back", "the barn's back cart doors, onto the fields", false);
    if (s > 6) for (const [i, t] of cut.entries()) for (const [j, d] of [2, s - 2].entries()) pieces.push(post(`barn-post-${i * 2 + j + 1}`, ...xy(t, d), "a stout oak post on a stone pad, holding up the barn's roof"));
    /* the corn in the straw stacked high between the posts, a stack each side of the threshing floor: a real barn is packed with it, and no one spot sees the
       whole room (the fight guard: one square in the middle saw all of it) */
    if (s > 6) for (const [i, t] of [cut[0], cut.at(-2)].entries()) { const [x, y] = xy(t + 0.45, 2.45), a = cut[1] - cut[0] - 0.9, b = s - 4.9; pieces.push({ id: `barn-mow-${i + 1}`, kind: "hay", label: "sheaves of corn stacked high between the posts", x: r3(x), y: r3(y), ...(lie === "h" ? { w: a, h: b } : { w: b, h: a }), z: 8, color: "#c8a85a", keep: true }); }
    pieces.push({ id: "barn-floor", kind: "boards", label: "a threshing floor of worn boards from door to door, dusted with chaff", ...(lie === "h" ? { x: m + mid + 0.05, y: m + 0.1, w: 1.9, h: s - 0.2 } : { x: m + 0.1, y: m + mid + 0.05, w: s - 0.2, h: 1.9 }), z: 0.04, color: "#a98a5c", keep: true });
    if (part.leanTo) {
      /* a small mixed farm's pair of plough oxen and few cows, a small grain farm's oxen (the Opus review: ploughs, and nothing to pull them): a lean-to against the barn's gable, with its own door to the yard and one through to the hay */
      const west = back === "w", C = { id: "leanto", purpose: "cowhouse", zone: "public", label: `the lean-to ${part.leanTo}`, x: west ? m : m + w, y: m, w: 4, h, floor: "earth" };
      if (west) { for (const o of [...openings]) { o.a = [o.a[0] + 4, o.a[1]]; o.b = [o.b[0] + 4, o.b[1]]; } for (const p of pieces) p.x = r3(p.x + 4); r.x += 4; }
      w0 = w + 4; rooms.push(C); walls.splice(0, walls.length, ...around({ x: m, y: m, w: w0, h }), { a: [west ? m + 4 : m + w, m], b: [west ? m + 4 : m + w, m + h], kind: "inner" });
      const n = 4 - (humble ? 1 : 0), side = west ? "w" : "e", aisle = west ? C.x + 2 : C.x + 1; pieces.push(...stalls(C, side, 0.15, n, i => (part.leanTo === "ox house" || i < 2 ? "ox" : "cow"), "stall"), drain(C, side, 0.15, n, "cow-drain"));
      openings.push({ kind: "door", ...unit("h", yard === "s" ? m + h : m, aisle), front: true, label: `the door of the lean-to ${part.leanTo}` }, { kind: "door", ...unit("v", west ? m + 4 : m + w, m + h - 2), label: `the door between the barn and the ${part.leanTo}` });
      ranges = [{ id: "main", x: r.x, y: m, w, h, ridge: "x", form: "gable", label: "the roof of the threshing barn" }, { id: "leanto", x: C.x, y: m, w: 4, h, high: west ? "e" : "w", form: "leanto", label: `the lean-to roof of the ${part.leanTo}` }];
    }
  } else if (type === "cowhouse") {
    /* one row of stalls along the back, or a row down each long side where it is wide enough, a drain behind them and a way down the middle */
    const both = s >= 6, n = Math.floor((l - 2) / STALL.along) - (humble ? 1 : 0), from = lie === "v" && yard === "s" ? 0.15 : l - 0.15 - n * STALL.along;
    for (const [i, side] of (both ? [back, opp] : [back]).entries()) {
      /* (lying along the yard, its door is in the long side: no stall stands there) */
      const k = both && lie === "h" && side === yard ? n - 2 : n, f0 = lie === "h" && side === yard ? l - 0.15 - k * STALL.along : from;
      pieces.push(...stalls(r, side, f0, k, j => (part.team && !i && j < 2 ? "ox" : "cow"), `stall-${"ab"[i]}`), drain(r, side, f0, k, `cow-drain-${i + 1}`)); }
    if (lie === "h") { door(yard, 1); if (both) door("e", 2, { front: false, label: "the far door of the cow house" }); }
    else { const t = both ? 2 : back === "e" ? 0 : s - 1; door(yard, t); if (both) door(FACING[yard], t + 1, { front: false, label: "the far door of the cow house" }); }
    if (!both) for (let i = 1; i <= (humble ? 1 : 2); i++) window(opp, Math.round(i * l / (humble ? 2 : 3)));
  } else if (type === "farmstable") {
    /* stalls down the back, the harness and the feed at the yard end, a hayloft over it from a medium farm up (its stair on the front wall) */
    const n = Math.min({ small: 3, medium: 5, large: 7 }[size], Math.floor((l - 2) / STALL.along)) - (humble && size !== "small" ? 1 : 0), end = lie === "v" && yard === "s", from = end ? 0.15 : l - 0.15 - n * STALL.along;
    /* Fable review 9 (a poor smallholding with two horses and one cow): a humble farm keeps oxen for its plough */
    pieces.push(...stalls(r, back, from, n, i => (humble && i < 2 ? "ox" : humble && i > 2 ? "cow" : "horse"), "stall"));
    if (lie === "h") door(yard, 1); else { const t = back === "e" ? 1 : s - 2; door(yard, t); if (size === "large") door(FACING[yard], t, { front: false, label: "the far door of the stable" }); }
    window(opp, end ? l - 3 : 2); if (size === "large" && !humble) window(opp, end ? 2 : l - 3);
    if (loft && size !== "small") stair = { side: opp, t: end ? 3 : l - 6, dir: end ? -1 : 1 };
  } else if (type === "haybarn") {
    /* boarded on three sides against the rain, open on posts to the yard the whole way along (open at its ends too, the stacks stood in the way in) */
    open(opp);
    const cut = [0, ...lines(BAYS[l]), l], far = back === "n" || back === "w" ? s : 0;
    for (const [i, t] of cut.entries()) pieces.push(post(`haybarn-post-${i + 1}`, ...xy(t, far), "a timber post of the hay barn's open side", true));
    /* the hay fills its bays from the boarded side, one nearly to the front, one part used, the middle bay left for the wagon (the Opus review: two thirds of the floor stood bare) */
    const from = back === "n" || back === "w", mow = (i, t, along, deep) => { const [x, y] = xy(t, from ? 0.12 : s - 0.12 - deep); pieces.push({ id: `haybarn-mow-${i}`, kind: "hay", label: i === 1 ? "sheaves of hay stacked high under the roof" : "sheaves of hay stacked under the roof, half of them used", x: r3(x), y: r3(y), ...(lie === "h" ? { w: along, h: deep } : { w: deep, h: along }), z: i === 1 ? 8 : 5, color: "#c8a85a", keep: true, spill: lie === "h" ? (t < l / 2 ? "e" : "w") : t < l / 2 ? "s" : "n" }); };
    const used = /2$/.test(part.id ?? ""), a = BAYS[l][0] - 0.3; mow(1, used ? l - 0.15 - a : 0.15, a, r3(s - (used ? 1.7 : 1.3))); mow(2, used ? 0.15 : l - 0.15 - a, a, r3(s * (used ? 0.55 : 0.5)));
  } else if (type === "cartshed") {
    open(yard); const cut = lines(BAYS[l]), d = yard === "s" || yard === "e" ? s : 0, Y = yard === "s" ? m + 0.25 : m + s - 2.85;
    for (const [i, t] of cut.entries()) pieces.push(post(`cartshed-post-${i + 1}`, ...xy(t, d), "a timber post between the cart shed's bays", true));
    if (lie === "h") pieces.push({ id: "shed-wagon", kind: "carriage", label: "a farm wagon backed into its bay, its pole down", x: m + 0.65, y: Y, w: 1.7, h: 2.6, z: 4, color: "#7a5636", face: yard, keep: true },
      { id: "shed-cart", kind: "carriage", label: "a two-wheeled farm cart backed into its bay, its shafts down", x: m + 5.8, y: Y, w: 1.4, h: 2.5, z: 4, color: "#7a5636", face: yard, keep: true },
      { id: "shed-plough", kind: "plough", label: "a wooden plough with an iron share", x: m + 3.55, y: Y, w: 0.9, h: 2.2, z: 2.5, color: "#6a4a2c", keep: true });
  } else if (type === "granary") {
    /* up on stones out of the reach of rats, two steps to its door, no window */
    const t = Math.floor((lie === "h" ? w : h) / 2), side = lie === "h" ? yard : opp, W = at(side); door(side, t, { label: "the door of the granary, up two stone steps" });
    const u = W.t0 + t, off = 0.62; pieces.push({ id: "granary-steps", kind: "doorstep", label: "two stone steps up to the granary's floor, which stands on squat stones clear of the ground", ...(W.o === "h" ? { x: u + 0.02, y: side === "s" ? W.l + 0.12 : W.l - 0.12 - off, w: 0.96, h: off } : { x: side === "e" ? W.l + 0.12 : W.l - 0.12 - off, y: u + 0.02, w: off, h: 0.96 }), z: 0.6, color: "#8d877b", keep: true });
  }
  const floor = { id: "ground", name: FLOOR_NAMES.ground, elev: 0, height: 10, outside: "yard", rooms, walls, openings, pieces, lights: [] };
  const shell = { cols: w0 + 2 * m, rows: h + 2 * m, stairs: [], floors: [floor], cls: "farmwork", ...(ranges ? { ranges } : {}) };
  if (stair) {
    const v = lie === "v", c = stair.side === "n" ? m : stair.side === "w" ? m : stair.side === "s" ? m + h - 1 : m + w - 1, f = flight(v ? "v" : "h", c, m + stair.t, stair.dir), [up, down] = stairPieces(f, "stable-loft-stair", "ground", "upper", false);
    up.label = "a steep wooden stair up to the hayloft"; down.label = "the open hatch of the steep stair down to the stable, with a railing"; pieces.push(up); clearWindows(floor, f);
    const hs = v ? yard : back, W = at(hs), hay = { kind: "window", ...unit(W.o, W.l, W.t0 + Math.floor((W.t1 - W.t0) / 2)), label: "the hay door" };
    shell.floors.push({ id: "upper", name: FLOOR_NAMES.upper, elev: 10, height: 10, outside: "below", rooms: [{ id: "stable-loft", purpose: "loft", zone: "private", label: "the hayloft", x: m, y: m, w, h, floor: "planks" }], walls: walls.map(x => ({ ...x })), openings: [hay], pieces: [down], lights: [] });
    shell.stairs.push({ id: "stable-loft-stair", lower: "ground", upper: "upper", ...boxOf(f) });
  }
  return shell;
}

/* ---------- where they stand ---------- */
/** Squares of open yard between the two rows, by the farm's size: a cart turns in it, and the well, the muck heap and the trough stand clear of every door. */
export const YARD_DEEP = { small: 7, medium: 8, large: 9 };
/** Squares behind the far row, for the ricks. */
export const RICKS = 2;
/** The farm set round its yard: a far row whose doors face down into it (the barn, the cow house closing one side, the hay barn) and a near row on the
    lane (the house, its front door to the lane and its back to the yard; the stable beside it; the cart shed open to the lane). What may stand in
    either row goes where the map comes out smallest. `house` its box ({ w, h }); `flip` mirrors it left to right. Returns { at, lay: { id: farmShell's
    options }, cols, rows, yard }. Pure. */
export function farmPlan(parts, house, { rand, size, gap, edge, flip }) {
  const has = out => parts.find(p => p.out === out), side = s => (flip && (s === "e" || s === "w") ? FACING[s] : s), box = {}, lay = {};
  for (const p of parts) { if (p.kind) { box[p.id] = house; continue; }
    const v = p.out === "farmstable" || (p.out === "cowhouse" && has("barn")), [s, l] = DIMS[p.out]?.[p.size] ?? (p.size === "small" ? [4, 4] : [4, 5]);
    lay[p.id] = { lie: v ? "v" : "h", yard: p.out === "farmstable" ? "n" : "s", back: v || p.leanTo ? side("e") : "n" };
    box[p.id] = v ? { w: s, h: l } : { w: l + (p.leanTo ? 4 : 0), h: s }; }
  const far = [], near = [["house"]], loose = [];
  for (const p of parts.filter(p => p.out)) (p.out === "farmstable" || p.out === "cartshed" ? near.push([p.id]) : p.out === "granary" || p.out === "shed" || p.id === "haybarn2" ? loose.push(p) : far.push([p.id]));
  const D = YARD_DEEP[size], wide = c => Math.max(...c.map(id => box[id].w)), deep = c => c.reduce((a, id) => a + box[id].h, 0) + (c.length - 1) * gap, across = R => R.reduce((a, c) => a + wide(c), 0) + (R.length - 1) * gap, H = R => Math.max(...R.map(deep));
  let best = null;
  /* (a stacked building stands behind the one nearer the yard; nothing stands before the hay barn's open side or the cow house's door (Fable review 113: a granary did, and the muck heap lay far from the beasts), nor behind the barn, the house or the cart shed) */
  const go = (i, F, N) => {
    if (i === loose.length) { const cols = Math.max(across(F), across(N)) + 2 * edge, rows = edge + RICKS + H(F) + D + H(N) + edge, cost = cols * rows + 6 * Math.abs(cols - rows) + Math.max(0, cols - 46) * 40; if (!best || cost < best.cost - 1e-6) best = { cost, F, N }; return; }
    const id = loose[i].id; go(i + 1, [...F, [id]], N); if (loose[i].out !== "haybarn") go(i + 1, F, [...N, [id]]);
    F.forEach((c, j) => { if (c[0] !== "barn" && !/^(?:haybarn|cowhouse)/.test(c[0]) && c.length < 2) go(i + 1, F.map((q, k) => (k === j ? [id, ...q] : q)), N); });
    N.forEach((c, j) => { if (/^stable/.test(c[0]) && c.length < 2 && box[c[0]].h + gap <= 10) /* (a tool shed past a long stable stood fifteen squares from its yard) */ go(i + 1, F, N.map((q, k) => (k === j ? [...q, id] : q))); }); };
  go(0, far, near);
  const { F, N } = best, W = Math.max(across(F), across(N)), cols = W + 2 * edge, yt = edge + RICKS + H(F), yb = yt + D, bottom = yb + H(N), at = {};
  /* the shorter row spread along the other, never quite evenly */
  const spread = R => { let left = W - across(R), x = edge; const xs = []; for (const [i, c] of R.entries()) { const open = R.length - i, d = R.length === 1 ? Math.round(left * (0.25 + 0.5 * rand())) : i ? Math.round(left / open) : Math.round(Math.min(left, 3) * rand()); x += d; left -= d; xs.push(x); x += wide(c) + gap; } return xs; };
  for (const [R, top] of [[F, true], [N, false]]) spread(R).forEach((x, i) => { const c = R[i]; let y = top ? yt : yb;
    for (const [j, id] of (top ? [...c].entries() : c.entries())) { const b = box[id];
      if (top) { y -= b.h; at[id] = { x, y }; y -= gap; }
      else if (id === "house" || /^cartshed/.test(id)) at[id] = { x, y: bottom - b.h };
      else { at[id] = { x, y }; y += b.h + gap; if (!/^stable/.test(id)) lay[id].yard = j ? "s" : "n"; } } });
  if (flip) for (const id of Object.keys(at)) at[id].x = cols - at[id].x - box[id].w;
  return { at, lay, cols, rows: bottom + edge, yard: { x: edge, y: yt, w: W, h: D } };
}

/* ---------- the yard ---------- */
/** A farm's working ground, set round the yard its buildings stand on: the well by the house's back door, the trough and the muck heap by the beasts',
    ricks behind the barn, the cattle's shelter, a cart, pigs, hens and the kitchen garden. `kit` and `doors` as site.mjs has them; a piece that fits nowhere
    is left out. */
export function farmYard(place, g, { put, grid, worn, cols, rows }, doors) {
  const { yard: Y } = place.farm, { grows, size } = place.brief, B = id => place.buildings.find(b => b.id === id)?.box, house = place.buildings[0].box, barn = B("barn"), beasts = B("cowhouse") ?? B("stable") ?? barn;
  place.yard.patches = [...(place.yard.patches ?? []), { ...Y, tex: "path", worn: true }];
  const mid = q => [q.x + q.w / 2, q.y + q.h / 2], far = (a, b) => Math.hypot(Math.max(0, Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w)), Math.max(0, Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h)));
  const scan = (w, h, cx, cy, ok = () => true) => { const out = []; for (let y = 0.5; y + h <= rows - 0.3; y += 0.5) for (let x = 0.5; x + w <= cols - 0.3; x += 0.5) out.push({ x, y, w, h, d: Math.hypot(x + w / 2 - cx, y + h / 2 - cy) }); return out.filter(ok).sort((a, b) => a.d - b.d); };
  const inYard = q => q.x >= Y.x - 0.01 && q.x + q.w <= Y.x + Y.w + 0.01 && q.y >= Y.y - 0.01 && q.y + q.h <= Y.y + Y.h + 0.01;
  /* three squares of way kept clear before every pair of cart doors, on the yard and on the fields (Fable reviews 9 and 10: a muck heap, then a pigsty, there) */
  /* (0.21.0, the critic's C06: a garden before the stable's far door, a sty before the cow house's): and before every other door of a farm building */
  const carts = g.openings.filter(o => o.kind === "door" && (o.pair || (o.bld !== "house" && !o.inner))).map(o => { const h = o.a[1] === o.b[1], x = Math.min(o.a[0], o.b[0]), y = Math.min(o.a[1], o.b[1]); return h ? { x: x - 0.4, y: y - 3, w: 1.8, h: 6 } : { x: x - 3, y: y - 0.4, w: 6, h: 1.8 }; });
  const lane = B("cartshed") ? [{ x: B("cartshed").x, y: B("cartshed").y + B("cartshed").h, w: B("cartshed").w, h: 9 }] : [], hayFront = place.buildings.filter(b => /^haybarn/.test(b.id)).map(b => ({ x: b.box.x, y: b.box.y + b.box.h, w: b.box.w, h: 2 }));
  /* half a square between two things of the yard (Fable review 6: a cart against the coop) */
  const loose = q => ![...carts, ...lane, ...hayFront].some(c => overlap(q, c, 0)) && !g.pieces.some(p => kindOf(p).outside && p.id && overlap(q, p, 0.5));
  const add = (p, spots) => put(p, spots.map(s => ({ ...s, w: p.w, h: p.h })).filter(loose));
  const get = id => g.pieces.find(p => p.id === id), off = (id, d) => q => { const p = get(id); return !p || far(q, p) >= d; }, all = (...fs) => q => fs.every(f => f(q));
  const back = doors.find(d => d.o.bld === "house" && /back door from the kitchen/.test(d.o.label ?? "")) /* (review 114: a big farmhouse has other back doors, 20 squares from its kitchen) */ ?? doors.find(d => d.o.bld === "house" && !d.o.front) ?? doors.find(d => d.o.bld === "house"), door = id => doors.find(d => d.o.bld === id && d.o.front), bx = back.sq[0] + 0.5, by = back.sq[1] + 0.5;
  const bd = beasts && (doors.find(d => beasts === barn && d.o.bld === "barn" && /lean-to/.test(d.o.label ?? "")) /* (a small farm's beasts are in the lean-to, not behind the great doors) */ ?? door(place.buildings.find(b => b.box === beasts).id) ?? null), [sx, sy] = bd ? [bd.sq[0] + 0.5, bd.sq[1] + 0.5] : mid(Y);
  const spots = (w, h, cx, cy, ok) => scan(w, h, cx, cy, all(inYard, ok));
  /* (Fable's second look, review 114): `gates` the great doors' own strip of the yard, `offGate` clear of it, `offHay` clear of a hay barn's open side, where the wagon draws up */
  const gates = g.openings.filter(o => o.pair && o.bld !== "house").map(o => Math.min(o.a[0], o.b[0])), offGate = q => !inYard(q) || !gates.some(x => q.x < x + 2.2 && q.x + q.w > x - 1.2), offHay = q => !hayFront.some(c => overlap(q, { ...c, h: 6 }, 0));
  /* the firewood: a stack and its stump before the great doors goes back to the house's wall, and a house with none gets one (review 114; the critic's C09) */
  const wood = g.pieces.filter(p => /^yard-(?:woodpile|stump)/.test(p.id ?? ""));
  if (!wood.some(p => p.kind === "woodpile") || wood.some(p => !offGate(p) || carts.some(c => overlap(p, c, 0)))) {
    g.pieces = g.pieces.filter(p => !wood.includes(p));
    const panes = g.openings.filter(o => o.kind === "window" && o.bld === "house").map(o => ({ x: Math.min(o.a[0], o.b[0]) - 0.6, y: Math.min(o.a[1], o.b[1]) - 0.6, w: Math.abs(o.a[0] - o.b[0]) + 1.2, h: Math.abs(o.a[1] - o.b[1]) + 1.2 }));
    const at = [[2, 0.9], [0.9, 2]].flatMap(([w, h]) => scan(w, h, bx, by, all(offGate, offHay, q => q.d < 14 && !panes.some(w0 => overlap(q, w0, 0))))).map(q => ({ ...q, d: q.d + 3 * Math.min(4, Math.max(0, far(q, house) - 0.7)) })).sort((a, b) => a.d - b.d);
    let pile = null; for (const q of at.filter(loose)) if ((pile = put({ id: "yard-woodpile", kind: "woodpile", label: worn("a stack of split firewood", "a rotted heap of old firewood"), w: q.w, h: q.h, z: 3, color: "#7a5a3a" }, [q]))) break;
    if (pile) add({ id: "yard-stump", kind: "stump", label: worn("a chopping stump with an axe in it", "an old chopping stump, split and mossy"), w: 0.8, h: 0.8, z: 1.5, color: "#7a5a3a" }, scan(0.8, 0.8, ...mid(pile), all(offGate, q => q.d < 4)));
  }
  /* a few steps out from the kitchen door toward the yard, not in the yard's middle however far (review 114: water carried 20 squares to the kitchen of a big farm) */
  add({ id: "yard-well", kind: "well", label: worn("a stone well with a wooden winch and a bucket", "an old stone well, its winch rotted away"), w: 1.4, h: 1.4, z: 3, color: "#8a847a" },
    [...scan(1.4, 1.4, bx, by, all(offGate, offHay, q => q.d >= 2.4)).map(q => ({ ...q, d: q.d + 0.25 * Math.hypot(q.x + 0.7 - sx, q.y + 0.7 - sy) })).sort((a, b) => a.d - b.d), ...scan(1.4, 1.4, bx, by, offGate), ...scan(1.4, 1.4, bx, by)]);
  /* the kitchen garden as near the kitchen door as it will go, beside the yard sooner than in it; laid before the beasts' things, which keep a square and a half off
     (Fable reviews 6 and 114: one 26 squares from the kitchen, one a square from the cattle) */
  const veg = (w, h, words, old) => ({ id: "yard-veg", kind: "garden", label: worn(words, old), w, h, z: 0.3, color: "#4f6a34" });
  const rowsOf = "a kitchen garden, rows of cabbages, beans and onions", gone = "an overgrown kitchen garden, gone to seed and weeds";
  const strip = ["a narrow kitchen garden, a strip of cabbages, beans and onions", "a narrow, overgrown kitchen garden gone to weeds"], tries = [[3, 2, rowsOf, gone], [2, 3, rowsOf, gone], [3, 1.1, ...strip], [1.1, 3, ...strip]];
  const beds = tries.flatMap(([w, h, ...t], i) => scan(w, h, bx, by, all(offGate, offHay)).map(q => ({ ...q, t, d: q.d + (overlap(q, Y, 0) ? 4 : 0) + (i > 1 ? 3 : 0) + 0.5 * far(q, house) }))).sort((a, b) => a.d - b.d);
  for (const q of beds.filter(loose)) if (put(veg(q.w, q.h, ...q.t), [q])) break;
  const plot = off("yard-veg", 1.5);
  const well = all(off("yard-well", 4), plot);
  /* by the beasts' door; where that is far from the well, by the well: they are led out to drink (Fable review 113: 43 squares to carry each bucket) */
  const W0 = get("yard-well"), [tx, ty] = W0 && Math.hypot(W0.x + 0.7 - sx, W0.y + 0.7 - sy) > 8 ? [W0.x + 0.7 + Math.sign(sx - W0.x) * 2.4, W0.y + 0.7] : [sx, sy];
  add({ id: "yard-trough", kind: "trough", label: worn("a long stone water trough for the beasts", "a dry, cracked stone trough"), w: 1.8, h: 0.8, z: 2, color: "#6f6a62", face: "s" }, [...(tx !== sx ? scan : spots)(1.8, 0.8, tx, ty, all(plot, offGate, offHay, q => tx !== sx || q.d >= 1.8)).map(q => ({ ...q, d: q.d + (W0 ? 0.6 * far(q, W0) : 0) })).sort((a, b) => a.d - b.d), ...scan(1.8, 0.8, tx, ty, all(offGate, offHay)), ...scan(1.8, 0.8, tx, ty)]);
  const muck = { id: "yard-muck", kind: "muck", label: worn("a steaming muck heap", "an old, grassed-over muck heap"), w: size === "small" ? 1.8 : 2.4, h: size === "small" ? 1.5 : 1.8, z: 1.5, color: "#5a4632" }, clean = q => Math.hypot(q.x + 0.8 - bx, q.y + 0.7 - by) >= (size === "small" ? 3.5 : 5);
  /* (nearest the door they are mucked out by, in the yard or round the corner of it: Fable review 113) */
  add(muck, scan(muck.w, muck.h, sx, sy, all(well, clean, q => q.d <= 10)).map(q => ({ ...q, d: q.d + (inYard(q) ? 0 : 1.5) + (offGate(q) ? 0 : 9) + (offHay(q) ? 0 : 9) })).sort((a, b) => a.d - b.d)) || add({ ...muck, w: 1.6, h: 1.4 }, [...spots(1.6, 1.4, sx, sy, all(well, clean)), ...scan(1.6, 1.4, sx, sy, all(well, clean)), ...scan(1.6, 1.4, sx, sy, off("yard-well", 3))]);
  /* the ricks behind the barn, where the wagons come in from the fields: corn on a farm that grows it, else hay */
  const corn = grows === "grain", n = size === "small" ? 1 : grows === "stock" && size === "medium" ? 3 : 2, rick = size === "small" ? 2 : 2.4, R = barn ?? B("haybarn") ?? beasts;
  for (let i = 0; i < n; i++) add({ id: i ? `yard-haystack-${i + 1}` : "yard-haystack", kind: "haystack", label: corn || (grows === "mixed" && i) ? worn("a round rick of corn, its top combed to a point", "a rotted, blackened heap of old straw") : worn("a tall stack of hay", "a rotted, blackened heap of old hay"), w: rick, h: rick, z: 7, color: "#c8a85a" },
    scan(rick, rick, R.x + [0.8, 0.2, 0.5][i] * R.w, 1.6, all(off("yard-muck", 4), q => !inYard(q) && far(q, house) >= 4)));
  /* (Fable review 113: the shelter stood two squares before the hay barn's open side, where the wagon draws up, and the cart in the line of the barn's great doors) */
  /* its back to the yard's edge and its open front to the yard (review 114: one stood with its back to it) */
  if ((grows === "stock" || grows === "mixed") && size !== "small") { const [mx, my] = mid(Y), back0 = { s: q => q.y - Y.y, n: q => Y.y + Y.h - q.y - q.h, e: q => q.x - Y.x, w: q => Y.x + Y.w - q.x - q.w };
    const at = Object.entries(back0).flatMap(([face, edge]) => { const [w, h] = face === "s" || face === "n" ? [3, 1.6] : [1.6, 3]; return spots(w, h, sx, sy, all(well, offHay, offGate)).map(q => ({ ...q, face, d: q.d + 6 * edge(q) + ({ s: q.y > my, n: q.y + h < my, e: q.x > mx, w: q.x + w < mx }[face] ? 6 : 0) })); }).sort((a, b) => a.d - b.d);
    for (const q of at.filter(loose)) if (put({ id: "yard-shelter", kind: "shelter", label: worn("a low roofed shelter for the cattle, its front open to the yard", "a broken cattle shelter, its roof fallen in"), w: q.w, h: q.h, z: 6, color: "#8a7448", face: q.face }, [q])) break; }
  if (!B("cartshed")) { const [cx, cy] = barn ? [barn.x + barn.w / 2 + (sx < barn.x + barn.w / 2 ? 3.5 : -3.5), Y.y + 1.9] : mid(Y); add({ id: "yard-cart", kind: "cart", label: worn("a farm cart, its shafts down", "a broken farm cart, one wheel off"), w: 1.2, h: 2.4, z: 3, color: "#7a5636" }, [...spots(1.2, 2.4, cx, cy, all(offGate, offHay)), ...scan(1.2, 2.4, cx, cy, all(offGate, offHay))]); }
  /* Fable review 2 ("almost no livestock"): pigs by the muck, three squares or more from the hay (review 6), and hens by the house */
  if (grows !== "hay") { const sty = { id: "yard-sty", kind: "sty", label: worn("a pigsty, two pigs rooting in the mud behind a low rail fence", "an empty pigsty, its rails fallen, weeds in the dried mud"), w: 2.4, h: 2, z: 3, color: "#7a5a3a" }, m = get("yard-muck") ?? beasts, dry = d => q => g.pieces.filter(p => p.kind === "haystack").every(p => far(q, p) >= d), sweet = q => far(q, house) >= 3;
    /* against a building or the yard's edge, never out in the middle (Fable review 113) */
    const boxes = place.buildings.map(b => b.box), edge = q => Math.min(...boxes.map(b => far(q, b)), inYard(q) ? Math.min(q.y - Y.y, Y.y + Y.h - q.y - q.h, q.x - Y.x, Y.x + Y.w - q.x - q.w) : 9);
    const near = d => scan(2.4, 2, ...mid(m), all(well, dry(d), sweet, offGate, offHay, q => q.d < 18)).map(q => ({ ...q, d: q.d + 9 * Math.max(0, edge(q) - 0.7) })).sort((a, b) => a.d - b.d); add(sty, near(3)) || add(sty, near(2)); }
  /* a farm of cattle and sheep pens its sheep by the beasts' own buildings (the Opus review: no sign of a sheep) */
  if (grows === "stock") { const [w, h] = size === "small" ? [2.6, 2] : [3.4, 2.6]; add({ id: "yard-fold", kind: "sty", label: worn("a sheepfold of woven hurdles, sheep standing in the straw", "an empty sheepfold, its hurdles fallen, weeds in the straw"), w, h, z: 3, color: "#8a6e48" }, scan(w, h, sx, sy, all(well, off("yard-muck", 1), offGate, offHay, q => far(q, house) >= 3 && q.d < 22))); }
  add({ id: "yard-coop", kind: "coop", label: worn("a hen coop on short legs, hens scratching round it", "an empty, rotted hen coop, its roof caved in"), w: 1.2, h: 1, z: 4, color: "#7a5636" }, scan(1.2, 1, bx, by - 1.5, all(q => far(q, house) < 7, offGate, offHay, off("yard-well", 2.5))));
  return g;
}
