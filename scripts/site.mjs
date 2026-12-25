/* The site (0.8.0, "More buildings"; Rhea, 2026-12-15, 9:47 AM, card "Decide how a farm's barn and other outbuildings are built": "One map,
   all of them enterable"): a place that holds several buildings in one yard, a farmhouse with its barn and sheds first. Each building is laid
   out, furnished and given its floors on its own, exactly as a lone building from a brief is (so everything 0.2.0 to 0.7.1 does for one
   building still holds for each), then set down on one map with at least GAP squares of yard between any two, and the place's floors are
   joined level by level: the site's ground floor holds every building's ground floor, its upper floor every building's upper floor, and a
   building with no floor at that height shows as its roof far below. Every room, wall, opening, piece, light and stair carries `bld`, the
   building it belongs to, so each is painted in its own frame (frame.mjs `framesOf`) and checked on its own.
   The yard (0.5.1) grows to hold them: a dirt path from every outside door, round the buildings, to the approach at the bottom of the map;
   each house's own yard pieces; and the working ground of the kind (a farm's well, cart, trough and haystack).
   Pure logic, no Foundry globals: the unit tests run it over every brief and many layout numbers. The same brief gives the same site. */
import { furnish } from "./furnish.mjs";
import { carryChimneys, stairPieces, flight, boxOf, clearWindows, FLOOR_NAMES } from "./floors.mjs";
import { yardPieces, landFits, landSpot } from "./yard.mjs";
import { walk, runsOf } from "./paths.mjs";
import { kindOf } from "./catalog.mjs";
import { useZones, openingSquares } from "./place.mjs";
import { householdOf } from "./surroundings.mjs";
import { standsOn } from "./ranges.mjs";

/** Squares of open yard kept between any two buildings of a site (the design's "at least 3 clear squares between buildings so a fight can
    move", plus one so each building's painting frame (SITE_MARGIN round it) never reaches its neighbour's). */
export const GAP = 4;
/** Squares of yard round each building in its painting frame on a site (frame.mjs). Half the gap: two frames never overlap. */
export const SITE_MARGIN = 2;
/** Squares of yard round the whole site, to the map's edge. */
export const EDGE = 3;
const ELEV = { cellar: -10, ground: 0, upper: 10, top: 20, fourth: 30 };   /* castles part 2: the fifth level (floors.mjs) */

function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const hashOf = str => [...String(str)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const r3 = v => Math.round(v * 1000) / 1000;
const overlap = (a, b, m = 0) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;

/* ---------- outbuildings: one big room each (a barn's hayloft above), laid out here, furnished by furnish.mjs's purposes ----------
   size: [short side, long side] in squares, by the site's size. `ends`: a pair of one-square leaves in the middle of each short (gable) end, so
   a cart drives through (a barn); else one door in the middle of a long side. `loft`: a hayloft over the whole floor, reached by a steep
   wooden stair (a barn of medium size and up). `windows`: one-square windows on the long sides. */
export const OUTBUILDINGS = {
  barn: { cls: "farmwork", label: "the barn", short: "barn", purpose: "barn", floor: "earth", sizes: { small: [7, 9], medium: [8, 10], large: [9, 12] }, ends: true, loft: { small: false, medium: true, large: true }, windows: 2,
    words: { humble: "barn", comfortable: "big barn", grand: "great barn" } },
  shed: { cls: "farmwork", label: "the shed", short: "tool shed", purpose: "shed", floor: "earth", sizes: { small: [4, 4], medium: [4, 5], large: [4, 5] }, windows: 1,
    /* Fable review 2: no cart in it and a one-square door, so not a cart shed (the farm cart stands in the yard) */
    words: { humble: "tool shed", comfortable: "tool shed", grand: "tool shed and workshop" } },
  granary: { cls: "farmwork", label: "the granary", short: "granary", purpose: "granary", floor: "planks", sizes: { small: [4, 5], medium: [5, 5], large: [5, 6] }, windows: 0,
    words: { humble: "small granary", comfortable: "granary", grand: "big granary" } },
  /* 0.8.0, the inn's stable and the manor's coach house: one room of stalls, a pair of doors in a gable end for a horse and cart */
  stable: { cls: "farmwork", label: "the stable", short: "stable", purpose: "stable", floor: "earth", sizes: { small: [7, 9], medium: [8, 10], large: [9, 12] }, ends: "front", windows: 2,
    words: { humble: "small stable", comfortable: "stable", grand: "long stable" } },
  /* 0.8.0: a seven-wide coach house, so the coach lies end-on to its doors with two stalls past it (6 wide left no room for both) */
  coachhouse: { cls: "farmwork", label: "the coach house", short: "coach house", purpose: "stable", kit: "coachhouse", floor: "earth", sizes: { small: [7, 9], medium: [8, 10], large: [9, 11] }, ends: "front", windows: 2,
    words: { humble: "coach house and stable", comfortable: "coach house and stable", grand: "fine coach house and stable" } },
  /* 0.9.0 (castle.mjs): a fort's storehouse against the curtain's inner face, its door to the ward; no windows (stores are kept dark and dry) */
  storehouse: { cls: "farmwork", label: "the storehouse", short: "storehouse", purpose: "store", kit: "fortstore", floor: "stone", sizes: { small: [5, 6], medium: [6, 8], large: [7, 10] }, windows: 0,
    words: { humble: "timber storehouse", comfortable: "stone storehouse", grand: "stone storehouse" } },
  /* castles part 2 (slice B; design doc "Castles, part 2", the ward): a bigger castle's smithy (the smithy kit: forge, bellows, anvil,
     quench trough, tool rack, coal bin, bar stock; `wide`: a pair of leaves), its barracks (0.8.1's rows: six bunks at medium, ten at
     large), and the great castle's bakehouse and kennels */
  smithy: { cls: "trade", label: "the smithy", short: "smithy", purpose: "smithy", floor: "earth", sizes: { medium: [7, 9], large: [8, 10] }, windows: 2, wide: true,
    words: { humble: "castle smithy", comfortable: "castle smithy", grand: "stone castle smithy" } },
  barracks: { cls: "great", label: "the barracks", short: "barracks", purpose: "bunkroom", kit: { medium: "barracks", large: "barracksl" }, floor: "planks", sizes: { medium: [7, 10], large: [8, 14] }, windows: 2,
    words: { humble: "timber barracks", comfortable: "stone barracks", grand: "long stone barracks" } },
  bakehouse: { cls: "trade", label: "the bakehouse", short: "bakehouse", purpose: "bakehouse", floor: "stone", sizes: { large: [6, 7] }, windows: 1,
    words: { humble: "bakehouse", comfortable: "stone bakehouse", grand: "stone bakehouse" } },
  kennels: { cls: "farmwork", label: "the kennels", short: "kennels", purpose: "kennels", floor: "earth", sizes: { large: [5, 7] }, windows: 1,
    words: { humble: "kennels", comfortable: "kennels", grand: "stone kennels" } }
};

/** One outbuilding as a shell of its own, its rooms YARD-style at (m, m): `along` "v" runs its long side up the map (its gable doors top and
    bottom), "h" across. Returns { cols, rows, floors, stairs }. */
export function outbuildingShell(type, size, means, along, seed, { m = 3, loft = true, blind = [], door = null, windows = null, dims = null, courtDoor = false, doorEnd = null, kit: ownKit = null } = {}) {
  /* (and a grand house's coach house a square longer, for its coach and more horses) */
  /* (castles part 4, slice B: a castle range may ask for its own `dims`, [depth, length], to fit its wall) */
  const T = OUTBUILDINGS[type], [s, l0] = dims ?? T.sizes[size] ?? T.sizes.medium ?? Object.values(T.sizes)[0], l = l0 + (type === "coachhouse" && means === "grand" ? 1 : 0), w = along === "v" ? s : l, h = along === "v" ? l : s;
  const kit = ownKit ?? (typeof T.kit === "object" ? T.kit[size] ?? Object.values(T.kit)[0] : T.kit);
  const room = { id: type, purpose: T.purpose, ...(kit ? { kit } : {}), zone: "public", label: T.label, x: m, y: m, w, h, floor: T.floor };
  const X0 = m, Y0 = m, X1 = m + w, Y1 = m + h, openings = [];
  const pair = (o, l0, t, id, label) => { const front = !/-back$/.test(id); for (const k of [0, 1]) openings.push(o === "h" ? { kind: "door", a: [t + k, l0], b: [t + k + 1, l0], front, pair: id, label } : { kind: "door", a: [l0, t + k], b: [l0, t + k + 1], front, pair: id, label }); };
  /* (castles part 4, slice B: a castle range's stable has its great doors in its long court face, `courtDoor`, not in a gable end on a
     neighbour or the gate row) */
  if (T.ends && !courtDoor) {
    /* the gable ends: the short sides */
    /* a stable's or coach house's one pair (`ends: "front"`), a barn's two */
    const both = T.ends !== "front";
    if (along === "v") { const t = X0 + Math.floor((w - 2) / 2); pair("h", doorEnd === "n" ? Y0 : Y1, t, `${type}-front`, `${T.label}'s great double doors`); if (both) pair("h", Y0, t, `${type}-back`, `${T.label}'s back double doors`); }
    else { const t = Y0 + Math.floor((h - 2) / 2); pair("v", X0, t, `${type}-front`, `${T.label}'s great double doors`); if (both) pair("v", X1, t, `${type}-back`, `${T.label}'s back double doors`); }
  } else {
    /* the door in the middle of the side facing down the map, toward the yard and the approach, whichever way the building lies (Fable
       review 1: a shed's door on its left side faced the map's edge) */
    const one = (o, l0, t) => openings.push(o === "h" ? { kind: "door", a: [t, l0], b: [t + 1, l0], front: true, label: `the door of ${T.label}` } : { kind: "door", a: [l0, t], b: [l0, t + 1], front: true, label: `the door of ${T.label}` });
    /* castles part 2 (slice B): in a castle's side column the door is in the middle of the long side facing the ward (`door`: "e" or "w"),
       never in an end facing the next building a square away; a smithy's a pair of leaves (`wide`) */
    /* (castles part 4, slice C, Fable C-3: a range smithy's door a square from its south end, `doorEnd` "s", so its forge, kept away from the
       door, stands at the end away from the stable below it) */
    if (door === "e" || door === "w") { const wide = T.wide || courtDoor, l0 = door === "e" ? X1 : X0, t = doorEnd === "s" ? Y1 - 1 - (wide ? 2 : 1) : Y0 + Math.floor((h - (wide ? 2 : 1)) / 2);
      if (wide) pair("v", l0, t, `${type}-front`, `${T.label}'s wide double doors`); else one("v", l0, t); }
    /* castles part 4 (slice A): a range on a castle's gate wall has its door in the side facing the court (`door`: "n") */
    else if (door === "n") { if (T.wide) pair("h", Y0, X0 + Math.floor((w - 2) / 2), `${type}-front`, `${T.label}'s wide double doors`); else one("h", Y0, X0 + Math.floor(w / 2)); }
    else if (T.wide) pair("h", Y1, X0 + Math.floor((w - 2) / 2), `${type}-front`, `${T.label}'s wide double doors`);
    else one("h", Y1, X0 + Math.floor(w / 2));
  }
  /* windows: on the long sides, away from the doors and the corners */
  const longSides = along === "v" ? [["v", X0, Y0, Y1], ["v", X1, Y0, Y1]] : [["h", Y0, X0, X1], ["h", Y1, X0, X1]];
  const used = new Set(openings.map(o => `${o.a}|${o.b}`)), near = (a, b) => openings.some(o => [o.a, o.b].some(p => (p[0] === a[0] && p[1] === a[1]) || (p[0] === b[0] && p[1] === b[1])));
  const rand = rng(hashOf(`${type}|${size}|${means}|${seed}`));
  /* (castles part 4, slice B: a castle range's smithy may ask for fewer windows, `windows`, so its forge keeps a wall of the one court face) */
  let wn = (windows ?? T.windows) * (means === "humble" ? 1 : means === "grand" ? 2 : 1.5);
  /* Fable review 9 (a grand coach house with fewer stalls than a humble one: twice the windows took the stalls' wall): a stable's windows
     stop at a comfortable one's; its horses need the walls */
  if (T.purpose === "stable") wn = Math.min(wn, T.windows * 1.5);
  /* 0.9.0 (castle.mjs): no windows in a side standing against a curtain wall (`blind`: "n", "s", "w", "e") */
  const isBlind = (o, l0) => blind.some(b => (b === "w" && o === "v" && l0 === X0) || (b === "e" && o === "v" && l0 === X1) || (b === "n" && o === "h" && l0 === Y0) || (b === "s" && o === "h" && l0 === Y1));
  for (const [o, l0, t0, t1] of longSides.filter(([o, l0]) => !isBlind(o, l0))) {
    const n = Math.min(Math.round(wn / 2 + rand() * 0.4), Math.floor((t1 - t0 - 2) / 3));
    for (let i = 1; i <= n; i++) { const t = t0 + Math.round(i * (t1 - t0) / (n + 1)) - (rand() < 0.5 ? 1 : 0); if (t <= t0 || t + 1 >= t1) continue;
      const u = o === "h" ? { a: [t, l0], b: [t + 1, l0] } : { a: [l0, t], b: [l0, t + 1] };
      if (used.has(`${u.a}|${u.b}`) || near(u.a, u.b)) continue; openings.push({ kind: "window", ...u }); used.add(`${u.a}|${u.b}`); }
  }
  const walls = [{ a: [X0, Y0], b: [X1, Y0], kind: "outer" }, { a: [X1, Y0], b: [X1, Y1], kind: "outer" }, { a: [X1, Y1], b: [X0, Y1], kind: "outer" }, { a: [X0, Y1], b: [X0, Y0], kind: "outer" }];
  const shell = { cols: X1 + m, rows: Y1 + m, stairs: [], floors: [{ id: "ground", name: FLOOR_NAMES.ground, elev: 0, height: 10, outside: "yard", rooms: [room], walls, openings, pieces: [], lights: [] }] };
  if (loft && T.loft?.[size]) {
    /* the hayloft: the whole floor again, reached by a steep wooden stair against a long wall near the back end, rising toward the back so
       its foot faces the barn's middle; a hay door (a window, one square) high in the front gable */
    const f = along === "v" ? flight("v", X0, Y0 + 1, -1) : flight("h", Y0, X1 - 4, 1);
    const [up, down] = stairPieces(f, `${type}-loft-stair`, "ground", "upper", false);
    up.label = "a steep wooden stair up to the hayloft"; down.label = "the open hatch of the steep stair down to the barn floor, with a railing";
    shell.floors[0].pieces.push(up); clearWindows(shell.floors[0], f);
    const loftRoom = { ...room, id: `${type}-loft`, purpose: "loft", zone: "private", label: "the hayloft", floor: "planks" };
    const hay = along === "v" ? { kind: "window", a: [X0 + Math.floor(w / 2), Y1], b: [X0 + Math.floor(w / 2) + 1, Y1], label: "the hay door" } : { kind: "window", a: [X0, Y0 + Math.floor(h / 2)], b: [X0, Y0 + Math.floor(h / 2) + 1], label: "the hay door" };
    shell.floors.push({ id: "upper", name: FLOOR_NAMES.upper, elev: ELEV.upper, height: 10, outside: "below", rooms: [loftRoom], walls: walls.map(x => ({ ...x })), openings: [hay], pieces: [down], lights: [] });
    shell.stairs.push({ id: `${type}-loft-stair`, lower: "ground", upper: "upper", ...boxOf(f) });
  }
  return shell;
}

/* ---------- the sites a brief can be: which buildings, by size ---------- */
/** The buildings of each site kind: `kind` a building kind from brief.mjs (laid out by its own strips), or `out` an outbuilding above. The
    first is the main building: it takes the brief's floors (upper, cellar) and stands at the front. */
export const SITES = {
  farm: {
    small: [{ id: "house", kind: "house", size: "small" }, { id: "barn", out: "barn", size: "small" }],
    medium: [{ id: "house", kind: "house", size: "medium" }, { id: "barn", out: "barn", size: "medium" }, { id: "shed", out: "shed", size: "medium" }],
    /* Fable review 2: a large farm's wealth is in its land and buildings; only a grand one keeps a large house (a humble one had ten bedrooms) */
    large: [{ id: "house", kind: "house", size: "large", sizeBy: { humble: "medium", comfortable: "medium" } }, { id: "barn", out: "barn", size: "large" }, { id: "shed", out: "shed", size: "large" }, { id: "granary", out: "granary", size: "large" }]
  },
  /* 0.8.0, "More buildings": `name` is what the site's name calls a building (the farm's house is its farmhouse) */
  inn: {
    small: [{ id: "inn", kind: "inn", size: "small" }, { id: "stable", out: "stable", size: "small" }],
    medium: [{ id: "inn", kind: "inn", size: "medium" }, { id: "stable", out: "stable", size: "medium" }],
    large: [{ id: "inn", kind: "inn", size: "large" }, { id: "stable", out: "stable", size: "large" }, { id: "shed", out: "shed", size: "large" }]
  },
  manor: {
    small: [{ id: "manor", kind: "manor", size: "small" }, { id: "coachhouse", out: "coachhouse", size: "small" }],
    medium: [{ id: "manor", kind: "manor", size: "medium" }, { id: "coachhouse", out: "coachhouse", size: "medium" }],
    large: [{ id: "manor", kind: "manor", size: "large" }, { id: "coachhouse", out: "coachhouse", size: "large" }, { id: "granary", out: "granary", size: "large" }]
  },
  mill: {
    small: [{ id: "mill", kind: "mill", size: "small" }],
    medium: [{ id: "mill", kind: "mill", size: "medium" }, { id: "house", kind: "house", size: "small", name: "miller's house" }],
    large: [{ id: "mill", kind: "mill", size: "large" }, { id: "house", kind: "house", size: "medium", name: "miller's house" }, { id: "shed", out: "shed", size: "medium" }]
  }
};
/** What a site's name and roofs call one of its buildings. */
export const partName = (site, part) => part.name ?? (part.out ? OUTBUILDINGS[part.out].short : site === "farm" && part.kind === "house" ? "farmhouse" : part.kind);
/** The words a farmhouse goes by (the house's own are a village house's). */
const FARMHOUSE = { humble: "humble farmhouse", comfortable: "comfortable farmhouse", grand: "grand farmhouse" };

/** Where each building stands: the main building at the front (the bottom of the map, its front door to the approach), the barn beside it
    across the farmyard, the smaller ones behind. Returns { at: { id: { x, y } }, cols, rows } for boxes `B` ({ id: { w, h } }). The layout
    number mirrors it left to right. */
function arrange(parts, B, rand, { top = EDGE, side: sideEdge = EDGE, backBySide = false, backByYard = false, yardOn = null } = {}) {
  const main = parts[0].id, side = parts[1]?.id, back = parts.slice(2).map(p => p.id);
  const yardW = GAP + 2;   /* the farmyard between the house and the barn: room for a well and a cart */
  const frontH = Math.max(B[main].h, side ? B[side].h : 0);
  const backW = back.reduce((a, id) => a + B[id].w, 0) + Math.max(0, back.length - 1) * GAP, backH = Math.max(0, ...back.map(id => B[id].h));
  /* 0.8.0: `top` more yard behind (a manor's garden), `side` more beside the main building (a watermill's race) */
  /* Fable review 6 (a large manor's granary stood in its formal garden, before the parlour's garden door): a manor's other outbuildings
     stand behind its coach house, at the service end, and the house's garden keeps the ground behind the house */
  const bx0 = backBySide && side ? B[main].w + yardW : 0;
  const frontW = B[main].w + (side ? yardW + B[side].w : 0), W = Math.max(frontW, bx0 + backW), y0 = top + (back.length ? backH + GAP : 0);
  const at = {};
  at[main] = { x: sideEdge, y: y0 + frontH - B[main].h };
  if (side) at[side] = { x: sideEdge + B[main].w + yardW, y: y0 + frontH - B[side].h };
  /* behind: spread over the width, the first behind the house */
  let x = sideEdge + (backByYard && side ? B[main].w + 1 : bx0); for (const id of back) { at[id] = { x, y: top + backH - B[id].h }; x += B[id].w + GAP; }
  const cols = W + sideEdge + EDGE, rows = y0 + frontH + EDGE;
  /* (0.20.0: `yardOn`, the side of the main building its yard is on, "e" or "w", from its own plan; the layout number's coin where it has none) */
  const coin = rand() < 0.5; if (yardOn ? yardOn === "w" : coin) for (const id of Object.keys(at)) at[id].x = cols - at[id].x - B[id].w;
  return { at, cols, rows };
}

/** Everything of a building moved by (dx, dy) and named as its own: ids get the building's id in front (so two buildings' "bed" or
    "stair-upper" never meet), and every element carries `bld`. */
export function moveInto(shell, bid, dx, dy) {
  const P = id => (id == null ? id : `${bid}-${id}`), pt = p => [r3(p[0] + dx), r3(p[1] + dy)];
  const floors = shell.floors.map(f => ({ ...f,
    rooms: f.rooms.map(r => ({ ...r, id: P(r.id), x: r.x + dx, y: r.y + dy, bld: bid })),
    walls: f.walls.map(w => ({ ...w, a: pt(w.a), b: pt(w.b), bld: bid })),
    openings: f.openings.map(o => ({ ...o, a: pt(o.a), b: pt(o.b), bld: bid, ...(o.pair ? { pair: P(o.pair) } : {}) })),
    pieces: f.pieces.map(p => ({ ...p, x: r3(p.x + dx), y: r3(p.y + dy), bld: bid, id: P(p.id), ...(p.on ? { on: P(p.on) } : {}), ...(p.part ? { part: P(p.part) } : {}), ...(p.group ? { group: P(p.group) } : {}), ...(p.stair ? { stair: P(p.stair) } : {}), ...(p.serves ? { serves: p.serves.map(P) } : {}), ...(p.stack ? { stack: P(p.stack) } : {}) })),
    lights: (f.lights ?? []).map(l => ({ ...l, x: r3(l.x + dx), y: r3(l.y + dy), bld: bid, fixture: P(l.fixture) })),
    ...(f.roofs ? { roofs: f.roofs.map(r => ({ ...r, x: r.x + dx, y: r.y + dy, bld: bid })) } : {}) }));
  const stairs = (shell.stairs ?? []).map(s => ({ ...s, id: P(s.id), x: s.x + dx, y: s.y + dy, bld: bid }));
  return { floors, stairs, ...(shell.ranges ? { ranges: shell.ranges.map(r => ({ ...r, x: r.x + dx, y: r.y + dy })) } : {}) };
}

/** The box a building's ground floor covers. */
export const boxOf2 = floor => { const xs = floor.rooms.flatMap(r => [r.x, r.x + r.w]), ys = floor.rooms.flatMap(r => [r.y, r.y + r.h]);
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) }; };

/** A site from a brief: each building built and furnished on its own (`buildOne(part)` gives a furnished place for a `kind` part, from
    brief.mjs, so this file needs none of the strips), then set down and joined. Returns the place before its yard is dressed and before
    any abandoned or ruin pass (brief.mjs `placeFromBrief` runs those over the whole site, as over one building). */
export function siteShell(brief, { buildOne, words, ruin = false }) {
  const parts = SITES[brief.kind][brief.size], rand = rng(hashOf(`${brief.kind}|${brief.size}|${brief.means}|${brief.seed}|site`));
  /* 1. each building alone. The barn runs up the map, its great doors facing the approach */
  const built = {};
  for (const [i, part] of parts.entries()) {
    if (part.kind) built[part.id] = buildOne({ kind: part.kind, size: part.sizeBy?.[brief.means] ?? part.size, means: brief.means, condition: brief.condition, seed: brief.seed + i * 101, upper: i === 0 ? brief.upper : 0, cellar: i === 0 ? brief.cellar : false, power: brief.power, alone: true, farm: brief.kind === "farm",
      /* 0.18.0: a home is planned for who lives in it and where it stands; the farmhouse takes the farm's own choice of floors, any other house its household's */
      household: brief.household, settlement: brief.settlement, country: brief.country, ...(brief.kind === "farm" ? { hands: householdOf(brief).hands, floorsBy: brief.floorsBy } : part.kind === "house" ? { floorsBy: "household", part: true } : {}) });
    /* a stable's or coach house's great doors face the approach too (Fable review 1: lying across the map, its gable doors faced the map's
       edge); a shed or granary may lie either way, its door facing down the map */
    else { const along = part.out === "barn" || part.out === "stable" || part.out === "coachhouse" ? (rand(), "v") : rand() < 0.5 ? "h" : "v";
      const sh = outbuildingShell(part.out, part.size, brief.means, along, brief.seed + i * 101, { loft: !ruin,
        /* (0.20.0: an inn's own stable, its stalls in rows, a castle's as it was; Fable, second look: four stalls at a busy coaching inn, as at a small one: two squares longer) */
        ...(part.out === "stable" && brief.kind === "inn" ? { kit: "innstable", ...(part.size === "medium" ? { dims: [8, 12] } : {}) } : {}),
        /* 0.20.0 (first review: a cart let in at the gate found no way into the stable): with a gate, its doors are at the yard end */
        ...(part.out === "stable" && built[parts[0].id].floors[0].rooms.some(r => r.purpose === "cartway") ? { doorEnd: "n" }
          /* (sixth review: a stable with its back to its own yard): in an open yard its doors are in the side facing the inn */
          : part.out === "stable" && brief.kind === "inn" && brief.size !== "small" ? { courtDoor: true, door: built[parts[0].id].yardOn === "w" ? "e" : "w" } : {}) });   /* a ruin's loft fell in, as its upper floors do */
      built[part.id] = carryChimneys(furnish({ ...sh, id: `out-${part.out}-${part.size}-${brief.means}`, brief: { kind: part.out, means: brief.means, site: brief.kind } }, { seed: brief.seed + i * 101 })); }
  }
  const boxes = Object.fromEntries(parts.map(p => [p.id, boxOf2(built[p.id].floors.find(f => f.id === "ground"))]));
  const water = brief.kind === "mill" && brief.power !== "wind";
  const { at, cols, rows } = arrange(parts, Object.fromEntries(Object.entries(boxes).map(([k, b]) => [k, { w: b.w, h: b.h }])), rand, { top: brief.kind === "manor" ? EDGE + 6 : brief.kind === "inn" && brief.size === "small" ? EDGE + 5 : EDGE, yardOn: built[parts[0].id].yardOn, backBySide: brief.kind === "manor", backByYard: brief.kind === "inn", side: water ? EDGE + 1 + SPILL_W : brief.kind === "inn" ? EDGE + 2 : EDGE });   /* Fable review 6: an inn's kitchen yard on its outer side (the well was round the corner) */
  /* 2. set each down and join the floors level by level */
  const levels = {}, stairs = [], buildings = [], missed = [], skipped = [];
  for (const [i, part] of parts.entries()) {
    const b = built[part.id], bx = boxes[part.id], dx = at[part.id].x - bx.x, dy = at[part.id].y - bx.y, moved = moveInto(b, part.id, dx, dy);
    stairs.push(...moved.stairs);
    missed.push(...(b.furnished?.missed ?? []).map(m => `${m} (${part.id})`)); skipped.push(...(b.furnished?.skipped ?? []).map(m => `${m} (${part.id})`));
    for (const f of moved.floors) {
      const L = levels[f.id] ??= { id: f.id, name: f.name, elev: f.elev, height: f.height ?? 10, outside: f.outside, rooms: [], walls: [], openings: [], pieces: [], lights: [], roofs: [] };
      L.rooms.push(...f.rooms); L.walls.push(...f.walls); L.openings.push(...f.openings); L.pieces.push(...f.pieces); L.lights.push(...f.lights); L.roofs.push(...(f.roofs ?? []));
    }
    const kindWords = part.kind ? (part.kind === "house" && brief.kind === "farm" ? FARMHOUSE[brief.means] : part.name ? `${b.kind.replace(/ ?(village|town|country) house/, "")} ${part.name}`.trim() : b.kind) : OUTBUILDINGS[part.out].words[brief.means];
    buildings.push({ id: part.id, kind: kindWords, box: { x: at[part.id].x, y: at[part.id].y, w: bx.w, h: bx.h }, floors: b.floors.map(f => f.id), cls: b.cls ?? OUTBUILDINGS[part.out].cls, main: i === 0 || (brief.kind === "mill" && part.kind === "house"), ...(moved.ranges ? { ranges: moved.ranges } : {}) });   /* Fable review 4: the miller's house has its own yard (firewood, bench) */
  }
  /* 3. a building with no floor at a level shows there as its roof, a storey (or two) below */
  for (const L of Object.values(levels)) {
    if ((L.elev ?? 0) <= 0) { delete L.roofs; continue; }
    for (const bd of buildings) if (!bd.floors.includes(L.id)) {
      const top = Math.max(...bd.floors.map(id => levels[id]?.elev ?? 0).filter(e => e < L.elev));
      /* builder detail, slice 1: the roof's form (render.mjs models it): a manor's, and every building of a grand household's, hipped;
         every other a gable along its longer side */
      const part = parts.find(p => p.id === bd.id), form = part.kind === "manor" || brief.means === "grand" ? "hip" : "gable";
      /* 0.18.0: a home shows a roof over each of its ranges, not one over the box they stand in */
      if (bd.ranges) { L.roofs.push(...bd.ranges.map(r => ({ x: r.x, y: r.y, w: r.w, h: r.h, form: r.form, ...(r.ridge ? { ridge: r.ridge } : {}), ...(r.high ? { high: r.high } : {}), range: r.id, label: r.id === "main" ? `the roof of the ${partName(brief.kind, part)}` : `${r.label}, at the ${partName(brief.kind, part)}`, below: Math.max(1, Math.round((L.elev - (r.id === "main" || r.tall ? top : 0)) / 10)), bld: bd.id }))); continue; }
      L.roofs.push({ ...bd.box, label: `the roof of the ${partName(brief.kind, part)}`, below: Math.max(1, Math.round((L.elev - top) / 10)), bld: bd.id, form });
    }
    if (!L.roofs.length) delete L.roofs;
  }
  const order = ["ground", "cellar", "upper", "top", "fourth"].filter(id => levels[id]);
  const place = { schema: 2, site: brief.kind, id: `brief-${brief.kind}-${brief.size}-${brief.means}-${brief.seed}${brief.power ? `-${brief.power}` : ""}`, name: words.name, kind: words.kind, condition: words.condition,
    cols, rows, brief, buildings, stairs, yard: { ground: "grass", paths: [] }, floors: order.map(id => levels[id]), furnished: { seed: brief.seed, missed, skipped } };
  if (water) place.race = raceBox(place);
  if (brief.kind === "mill" && !water) place.sails = sailBox(place);
  place.yard.paths = sitePaths(place);
  return place;
}
/** A watermill's race (0.8.0): from the map's edge to the mill's outer wall (the side nearer the edge), the map's whole height. */
/** A watermill race's width in squares. */
export const RACE_W = 2;
/** 0.15.0: the ground its spillway takes beyond the race: a strip of grass a square wide and the side channel, a square wide too. */
export const SPILL_W = 2;
export function raceBox(place) {
  const mill = place.buildings[0].box, left = mill.x, right = place.cols - mill.x - mill.w;
  /* the side nearer the map's edge, or for a mill standing alone the side with the more ground (0.15.0: `arrange` left it for the water) */
  const west = place.buildings.length > 1 ? left < right : left > right;
  /* two squares wide against the mill's outer wall (test build 3: a race 3.7 squares wide to the map's edge came back from Google as a thin
     stream with grass where the model had water, so the slow ground and the picture disagreed) */
  const x0 = west ? mill.x - RACE_W : mill.x + mill.w, x1 = x0 + RACE_W;
  return { x: r3(x0), y: 0, w: r3(x1 - x0), h: place.rows, west };
}
/** A windmill's sails (0.19.0): the tower's outer side wall, away from the miller's house, and a long thin box in front of it wider than the tower. */
function sailBox(place) {
  const T = towerOf(place), home = place.buildings.find(b => b.id === "house")?.box, right = home ? home.x + home.w / 2 < T.x + T.w / 2 : T.x + T.w / 2 > place.cols / 2;
  return { face: right ? "e" : "w", x: r3(right ? T.x + T.w + 0.3 : T.x - 0.9), y: T.y - 2, w: 0.6, h: T.h + 4 };
}
/** A windmill's tower, without its low store. */
const towerOf = place => place.buildings[0].ranges?.find(r => r.id === "main") ?? place.buildings[0].box;

/** A watermill's spillway (0.15.0; the owner's answer of 2026-12-22: "yes" to a side channel that takes the extra water round the wheel): on whole
    squares, so the slow ground is what the picture shows. From the top: the channel's mouth out of the race, a square clear, the race's own sluice
    (`gate`: the line it stands on, two squares above the wheel's), the wheel, and the channel's way back in, a square below the wheel where the
    footbridge leaves the room for it. `runs`: the channel's two lengths, parted by the plank (`plank`) that leads over to the strip between it and
    the race, where the sluice is worked from; `legs`: the mouth and the way back, each across that strip. Pure. */
export function spillBox(R, wheel, bridgeY) {
  const top = Math.floor(wheel.y), foot = Math.ceil(wheel.y + wheel.h), gate = Math.max(3, top - 2), mouth = gate - 2, back = foot + 2.5 <= bridgeY ? foot + 1 : foot;
  const strip = R.west ? R.x - 1 : R.x + R.w, x = R.west ? R.x - SPILL_W : R.x + R.w + 1;
  return { gate, plank: { x, y: gate, w: 1, h: 1 }, runs: [{ x, y: mouth, w: 1, h: gate - mouth }, { x, y: gate + 1, w: 1, h: back - gate }], legs: [mouth, back].map(y => ({ x: strip, y, w: 1, h: 1 })) };
}

/* ---------- the yard of a site ---------- */
/** The squares just outside each outside door of the site's ground floor, with the building it belongs to. */
function outsideDoors(place) {
  const g = place.floors.find(f => f.id === "ground"), out = [];
  for (const o of g.openings.filter(o => o.kind === "door")) {
    /* the outside square is the side with no room (an inside door has rooms both sides and is left out; review 0.8.0 R-7) */
    const [x0, y0] = o.a, [x1, y1] = o.b, inRoom = (x, y) => g.rooms.some(r => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h);
    const h = y0 === y1, c = h ? [Math.min(x0, x1), y0] : [x0, Math.min(y0, y1)];
    const sides = h ? [[[c[0], c[1] - 1], "n"], [[c[0], c[1]], "s"]] : [[[c[0] - 1, c[1]], "w"], [[c[0], c[1]], "e"]];
    const open = sides.filter(([q]) => !inRoom(q[0] + 0.5, q[1] + 0.5));
    if (open.length === 1) out.push({ o, sq: open[0][0], side: open[0][1] });
    /* 0.20.0: an inn's yard door and its kitchen's open under the gallery's covered walk, which is open to the yard: the square is the first one past the walk */
    else if (!open.length && /yard door|back door/.test(o.label ?? "")) for (const [q, side] of sides) {
      const w = g.rooms.find(r => r.purpose === "undergallery" && q[0] >= r.x && q[0] < r.x + r.w && q[1] >= r.y && q[1] < r.y + r.h); if (!w) continue;
      const sq = side === "w" ? [w.x - 1, q[1]] : side === "e" ? [w.x + w.w, q[1]] : side === "n" ? [q[0], w.y - 1] : [q[0], w.y + w.h];
      if (!inRoom(sq[0] + 0.5, sq[1] + 0.5)) out.push({ o, sq, side }); break; }
  }
  return out;
}
/** The two squares a cart needs clear past an inn's cart way, on its yard side (0.20.0). */
function cartEnds(g) {
  return g.rooms.filter(r => r.purpose === "cartway").map(r => ({ x: r.x, y: r.y - 2, w: r.w, h: 2 }));
}
/** The lines a gated inn's yard fence runs along (0.20.0), [o, l, t0, t1], the ground inside it, and where things are; null with no gate. */
function yardFence(place) {
  const g = place.floors.find(f => f.id === "ground"), inn = place.buildings[0].box, st = place.buildings.find(b => b.id === "stable")?.box, walk = g.rooms.find(r => r.purpose === "undergallery" && r.kit !== "backwalk"), gate = g.rooms.find(r => r.purpose === "cartway");
  if (place.site !== "inn" || !walk || !st) return null;
  const west = st.x < walk.x, inner = west ? walk.x : walk.x + walk.w, outer = west ? st.x : st.x + st.w, front = (gate ? gate.y + gate.h : walk.y + walk.h) - 1, from = gate && (west ? gate.x : gate.x + gate.w), near = west ? st.x + st.w : st.x;
  return { gate, west, inner, outer, st, box: { x: Math.min(inner, outer), y: inn.y, w: Math.abs(outer - inner), h: (gate ? gate.y : front) - inn.y },
    lines: gate ? [["h", front, Math.min(from, near), Math.max(from, near)], ["v", west ? outer : outer - 0.2, inn.y, st.y], ["h", inn.y, Math.min(inner, outer), Math.max(inner, outer)]] : [] };
}
/** Dirt paths: from every outside door, the shortest way round the buildings (never within a square of a wall it doesn't lead to) to the
    approach along the bottom edge of the map, joining paths already laid where it meets them. Returned as one-square-high or -wide runs. */
export function sitePaths(place) {
  const cols = place.cols, rows = place.rows, k = (x, y) => `${x},${y}`;
  /* (0.18.0: a home is its ranges: a door may open into the corner between two of them) */
  const near = (q, x, y, m) => x >= q.x - m && x < q.x + q.w + m && y >= q.y - m && y < q.y + q.h + m;
  const nearBld = (x, y, except) => place.buildings.some(b => b.id !== except && standsOn(b).some(q => near(q, x, y, 1)));
  const inBld = (x, y) => place.buildings.some(b => standsOn(b).some(q => near(q, x, y, 0)));
  const path = new Set(), R = place.race, inRace = (x, y) => !!R && x + 1 > R.x && x < R.x + R.w;   /* never along a watermill's race */
  const S = place.sails, underSails = (x, y) => !!S && y + 1 > S.y && y < S.y + S.h && (S.face === "w" ? x < S.x + S.w : x + 1 > S.x);   /* 0.19.0: nobody walks through the sails' sweep, nor beyond it */
  const stacks = place.floors.find(f => f.id === "ground").pieces.filter(p => p.kind === "chimney"), underStack = (x, y) => stacks.some(q => overlap({ x, y, w: 1, h: 1 }, q, -0.05));   /* 0.15.0: nor through a chimney's foot */
  /* the main building's front door first, so the others join its path */
  const m0 = place.buildings[0].id, rank = d => (d.o.bld === m0 ? 1 : 0) + (d.o.front && d.o.bld === m0 ? 2 : 0);
  const doors = outsideDoors(place).sort((a, b) => rank(b) - rank(a));   /* the farmhouse's front door first, then its others (review 0.8.0 R-8) */
  let drive = null;
  const seenPair = new Set(), great = place.site === "inn" || place.site === "manor";
  /* 0.20.0: the wheel ruts from an inn's cart way in to the yard, as far as the kitchen's door; the yard's own paths join them */
  const cw = place.site === "inn" && place.floors.find(f => f.id === "ground").rooms.find(r => r.purpose === "cartway"), kd = cw && doors.find(d => d.o.bld === m0 && /back door from the kitchen/.test(d.o.label ?? ""));
  if (cw) for (let y = cw.y - 1; y >= Math.max(1, kd ? kd.sq[1] : cw.y - 4); y--) for (const x of [cw.x + 1, cw.x + 2]) if (!inBld(x, y)) path.add(k(x, y));
  /* (second review: the stable's own track ran in through an open square beside the gate): nobody walks through the yard's fence along the road or down its side */
  const F = yardFence(place), shutBy = new Set((F?.lines ?? []).slice(0, 2).flatMap(([o, l, t0, t1]) => Array.from({ length: t1 - t0 }, (_, i) => (o === "h" ? k(t0 + i, l) : k(Math.floor(l), t0 + i)))));
  /* (sixth review: no track from the road into an open yard) */
  if (F && !F.gate) { const lo = F.west ? F.st.x + F.st.w : F.inner, hi = F.west ? F.inner : F.st.x, mid = Math.floor((lo + hi) / 2) - 1; for (let y = rows - 1; y >= F.box.y + Math.floor(F.box.h * 0.6); y--) for (const x of [mid, mid + 1]) if (!inBld(x, y)) path.add(k(x, y)); }
  for (const d of doors) {
    if (d.o.court) continue;   /* 0.20.0: into an inn's closed back court */
    const wide = place.site === "inn" && d.o.pair && (/cart gate/.test(d.o.label ?? "") || (d.o.bld === "stable" && !F));   /* (fifth review: a cart's way one square wide) */
    if (d.o.pair) { if (seenPair.has(d.o.pair)) { path.add(k(...d.sq)); continue; } seenPair.add(d.o.pair); }
    /* 0.15.0 (plan S-12): the fewest turns among the shortest (it was breadth first, which ran a path under the chimney beside it) */
    const clear = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && !inBld(x, y) && !nearBld(x, y, d.o.bld) && !inRace(x, y) && !underSails(x, y) && !underStack(x, y) && !shutBy.has(k(x, y));
    /* 0.20.0 (first review: the coach house, the kitchen and the front door each with a track of its own to the road): in the grounds of an inn or a manor every
       way joins the first one */
    /* (fourth review: an inn's front path ran round its back to the yard): its street doors go straight to the road */
    const street = place.site === "inn" && d.side === "s" && (d.o.front || /cart gate|walkers/.test(d.o.label ?? ""));
    const way = (great && !street && path.size && walk({ from: [d.sq], clear, done: (x, y) => path.has(k(x, y)) })) || walk({ from: [d.sq], clear, done: (x, y) => y === rows - 1 || path.has(k(x, y)) });
    for (const [x, y] of way ?? []) path.add(k(x, y));
    if (wide) { const mate = doors.find(q => q !== d && q.o.pair === d.o.pair), dx = mate ? mate.sq[0] - d.sq[0] : 0, dy = mate ? mate.sq[1] - d.sq[1] : 0;
      for (const [x, y] of way ?? []) for (const q of [[x + dx, y + dy], [x, y + 1], [x, y - 1]].slice(0, y === d.sq[1] || x === d.sq[0] ? 1 : 2)) if (clear(...q)) path.add(k(...q)); }
    /* a manor's drive is wide enough for a coach */
    if (place.site === "manor" && d.o.front && d.o.bld === m0) { const side = d.sq[0] + 0.5 < cols / 2 ? 1 : -1; for (const [x, y] of way ?? []) { const q = [side, -side].map(s => [x + s, y]).find(([a, b]) => clear(a, b)); if (q) path.add(k(...q)); } }
    if (place.site === "manor" && d.o.front && d.o.bld === m0) drive = new Set(path);
    /* (second review: a coach's way one square wide): the coach house's own way, two wide as far as the drive */
    if (drive && d.o.bld === "coachhouse") { const on = way && walk({ from: [d.sq], clear, done: (x, y) => drive.has(k(x, y)) }) || [];
      for (const [i, [x, y]] of on.entries()) { path.add(k(x, y)); const [px, py] = on[i + 1] ?? on[i - 1] ?? [x + 1, y], q = (px === x ? [[x + 1, y], [x - 1, y]] : [[x, y + 1], [x, y - 1]]).find(([a, b]) => clear(a, b) && b < rows); if (q) path.add(k(...q)); }
      /* (ninth review: a coach out of a mirrored one drove on grass): under both leaves to the road, where the drive goes there beside them */
      const leaf = doors.find(q => q !== d && q.o.pair && q.o.pair === d.o.pair);
      if (leaf && d.side === "s") for (let y = d.sq[1] + 1; y < rows; y++) { const [a, b] = [d.sq[0], leaf.sq[0]]; if ([a, b, a - 1, a + 1, b - 1, b + 1].some(x => path.has(k(x, y))) && clear(a, y) && clear(b, y)) { path.add(k(a, y)); path.add(k(b, y)); } } }
  }
  /* 0.20.0 (seventh review: nothing joined a small inn and its stable but the road): the ostler's own way from the stable's doors to the inn's path */
  if (place.site === "inn" && place.brief.size === "small") { const sd = doors.find(d => d.o.bld === "stable"); if (sd) { const clear = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows - 1 && !inBld(x, y) && !underStack(x, y);
    for (const [x, y] of walk({ from: [sd.sq], clear, done: (x, y) => path.has(k(x, y)) && Math.abs(x - sd.sq[0]) > 3 }) ?? []) path.add(k(x, y)); } }
  /* 0.19.0 (Fable review: a footbridge that joined no path): the lane goes over the race by it, from the nearest path to the map's edge beyond */
  if (R) { const y = rows - 2, west = R.x < cols / 2, on = [...path].map(q => q.split(",").map(Number)).filter(q => q[1] === y).map(q => q[0]).sort((a, b) => (west ? a - b : b - a))[0];
    if (on != null) for (let x = on; x >= 0 && x < cols; x += west ? -1 : 1) if (!inRace(x, y)) path.add(k(x, y)); }
  return runsOf(path);
}

/* 0.20.0 (ninth review: neither coach nor wagon could be hitched where it stood): the ground a team stands on, three squares before a carriage's or a wagon's pole */
const hitches = g => g.pieces.filter(q => q.kind === "carriage" || q.id === "yard-wagon").map(q => (q.face === "n" ? { x: q.x, y: q.y - 3, w: q.w, h: 3 } : q.face === "e" ? { x: q.x + q.w, y: q.y, w: 3, h: q.h } : q.face === "w" ? { x: q.x - 3, y: q.y, w: 3, h: q.h } : { x: q.x, y: q.y + q.h, w: q.w, h: 3 }));
/** Dresses a site's yard (ground floor only): each house's own yard pieces as a lone house's (yard.mjs, kept off the other buildings), then
    the working ground of a farm. `kept`: lived in (the pieces whole), else broken and overgrown. */
export function dressSite(place, land = null) {
  const g = place.floors.find(f => f.id === "ground"), brief = place.brief, kept = place.lived ?? true;
  landFits(place, land);
  const boxes = place.buildings.map(b => ({ ...b.box, bld: b.id }));
  for (const [i, bd] of place.buildings.entries()) {
    if (!bd.main) continue;   /* the main building is a house of a kind brief.mjs knows */
    const own = { ...g, rooms: g.rooms.filter(r => r.bld === bd.id), openings: g.openings.filter(o => o.bld === bd.id), ...(bd.ranges ? { ranges: bd.ranges } : {}) };
    const kind = place.brief.kind === "farm" || i > 0 ? "house" : place.brief.kind;
    const { pieces, lights, ground, season } = yardPieces(place, own, { ...brief, kind }, land, { avoid: [...boxes.filter(b => b.bld !== bd.id), ...(place.race ? [{ x: place.race.x - (place.race.west ? SPILL_W : 0), y: 0, w: place.race.w + SPILL_W, h: place.rows }] : []), ...outsideDoors(place).filter(d => d.o.bld !== bd.id).map(d => ({ x: d.sq[0], y: d.sq[1], w: 1, h: 1 }))], corners: i === 0 });   /* and the squares before the other buildings' doors (review 0.8.0 R-14), and a watermill's race */
    /* review 0.8.0 R-4: the house's fence runs along its own front only (not across the barn's), and a yard piece that would lie across a
       building's frame edge (where the join cuts) is left out */
    const F = b => ({ x: b.x - SITE_MARGIN, y: b.y - SITE_MARGIN, w: b.w + 2 * SITE_MARGIN, h: b.h + 2 * SITE_MARGIN }), Fs = boxes.map(F), mine = F(bd.box);
    const across = r => Fs.some(Q => overlap(r, Q, 0) && !(r.x >= Q.x && r.y >= Q.y && r.x + r.w <= Q.x + Q.w && r.y + r.h <= Q.y + Q.h));
    const ours = pieces.map(p => {
      if (p.kind !== "fence") return p;
      const h = p.w >= p.h, a0 = h ? Math.max(p.x, mine.x) : Math.max(p.y, mine.y), a1 = h ? Math.min(p.x + p.w, mine.x + mine.w) : Math.min(p.y + p.h, mine.y + mine.h);
      /* 0.8.0 live: told only "along the front", Google ran the farmhouse's fence across the whole farm's front; the words say whose it is */
      const label = p.label.replace("along the front", `along the front of the ${partName(place.site, SITES[place.site][brief.size][i])} only (none before the other buildings)`);
      return a1 - a0 < 1 ? null : h ? { ...p, label, x: r3(a0), w: r3(a1 - a0) } : { ...p, label, y: r3(a0), h: r3(a1 - a0) };
    }).filter(p => p && !across(p) && !g.pieces.some(q => useZones(q).some(z => overlap(p, z, 0.05))));   /* nor in a piece's clear floor reaching out through a wall (a manor's parlour table, 0.8.0) */
    /* a second building's yard pieces get their own ids (the miller's house beside the mill) */
    const rid = id => (i > 0 && typeof id === "string" ? id.replace(/^yard-/, `yard-${bd.id}-`) : id);
    g.pieces.push(...ours.map(p => ({ ...p, id: rid(p.id), bld: bd.id }))); g.lights.push(...lights.filter(l => ours.some(p => p.id === l.fixture)).map(l => ({ ...l, ...(l.fixture ? { fixture: rid(l.fixture) } : {}), ...(l.id ? { id: rid(l.id) } : {}), bld: bd.id })));
    landSpot(place, land, ground, season);
  }
  if (place.site === "farm") farmYard(place, g, kept, boxes);
  else if (place.site === "inn") innYard(place, g, kept, boxes);
  else if (place.site === "manor") manorYard(place, g, kept, boxes);
  else if (place.site === "mill") millYard(place, g, kept, boxes);
  wellAndPrivy(place, g, kept, boxes);
  /* 0.20.0 (code review: a wood's tree stood on a manor's forecourt, another where the coach's horses stand): no trunk on a great house's way in or its team's ground */
  if (place.site === "inn" || place.site === "manor") { const clear = [...(place.yard.paths ?? []), ...hitches(g)]; g.pieces = g.pieces.filter(p => p.kind !== "tree" || !clear.some(q => overlap(trunkOf(p), q, 0))); }
  return place;
}

/** Every site's water and its privy (0.8.0, Fable review 1: "no well or privy anywhere"): a well in the yard near the main building's
    back door (a farm has its own in the farmyard), and a privy behind the main building, at least six squares from the well. */
function wellAndPrivy(place, g, kept, boxes) {
  const { put, grid, worn, cols } = kit(place, g, kept, boxes); let m = place.buildings[0].box;
  /* Fable review 4 (a manor's privy stood in its formal garden by the parlour's garden door): the service door out, never the garden door */
  const outs = outsideDoors(place).filter(d => d.o.bld === place.buildings[0].id && !d.o.front), gardenDoors = outs.filter(d => d.o.garden);
  const back = outs.find(d => /kitchen/.test(d.o.label ?? "")) ?? outs.find(d => !d.o.garden) ?? outs[0];
  const staff = outs.find(d => /servants' hall/.test(d.o.label ?? ""));   /* (Fable, second look: a large manor's privy by the hedged garden, thirty squares from the servants' own door): its band runs from that door */
  let bx = back ? back.sq[0] + 0.5 : m.x + m.w / 2, by = back ? back.sq[1] + 0.5 : m.y - 2;
  /* Fable review 2: never across a watermill's race from the mill and its house (the well stood on the far bank) */
  /* Fable review 6 (a windmill's well at the tip of its sails): a square and a half clear of the sails' sweep */
  const sails = g.pieces.find(p => p.id === "yard-sails"), offSails = sp => !sails || !overlap({ x: sp.x, y: sp.y, w: 1.4, h: 1.4 }, sails, 1.5);
  const R = place.race, ourSide = sp => !R || (R.west ? sp.x >= R.x + R.w + 0.3 : sp.x + 1.4 <= R.x - 0.3);
  /* Fable review 3: a mill's privy is the miller's household's, behind his house, not the mill; review 5: and so is its well */
  const home = place.brief?.kind === "mill" && place.buildings.find(b => b.id === "house");
  if (home) { m = home.box; const hb = outsideDoors(place).find(d => d.o.bld === home.id && !d.o.front); bx = hb ? hb.sq[0] + 0.5 : m.x + m.w / 2; by = hb ? hb.sq[1] + 0.5 : m.y - 2; }
  let well = g.pieces.find(p => p.kind === "well");
  /* A household's well (a manor's, a miller's house's) goes first, by the kitchen or back door, and its privy six to twelve squares from
     that door (Fable review 6, a manor's privy two squares out of its kitchen door; review 7, a miller's the same); where that leaves the
     privy only far off or nearer the mill, the privy goes first and the well six squares from it (`privySpots` below). Review 4 had put
     a manor's privy first, when the well took the only free ground by the door; the band of distances now keeps that ground for both. */
  const manor = place.brief?.kind === "manor" || !!home;
  /* the strips just inside the building's frame, behind and at the sides (a well 1.4 squares fits there only at the frame's own edge) */
  const bands = []; for (let x = m.x - SITE_MARGIN; x + 1.4 <= m.x + m.w + SITE_MARGIN; x += 0.5) bands.push({ x, y: m.y - SITE_MARGIN });
  for (let y = m.y; y + 1.4 <= m.y + m.h; y += 0.5) bands.push({ x: m.x - SITE_MARGIN, y }, { x: m.x + m.w + SITE_MARGIN - 1.4, y });
  /* Fable review 9 (a manor's well four squares from the coach house's muck heap): six squares from any muck heap */
  const mucks = g.pieces.filter(q => q.kind === "muck"), offMuck = sp => mucks.every(m => Math.hypot(sp.x + 0.7 - m.x - m.w / 2, sp.y + 0.7 - m.y - m.h / 2) >= 6);
  const stumps = place.site === "inn" || place.site === "manor" ? g.pieces.filter(q => q.kind === "stump") : [], offStump = sp => stumps.every(q => !overlap({ x: sp.x, y: sp.y, w: 1.4, h: 1.4 }, q, 1.5));   /* (Fable, second look: an axe swung half a square from the well's lip) */
  const placeWell = (ok = () => true) => put({ id: "yard-well", kind: "well", label: worn("a stone well with a wooden winch and a bucket", "an old stone well, its winch rotted away"), w: 1.4, h: 1.4, z: 3, color: "#8a847a" },
    [...grid(1.4, 1.4, bx + (bx < m.x + m.w / 2 ? -2.5 : 2.5), by + (back && back.side === "n" ? -2.5 : 0), 3),
      /* Fable review 5 (a well thirty squares round the house from the kitchen door): anywhere within nine squares of that door next */
      ...[...grid(1.4, 1.4, bx, by, 9), ...bands].filter(sp => Math.hypot(sp.x + 0.7 - bx, sp.y + 0.7 - by) >= 2).sort((p, q) => Math.hypot(p.x + 0.7 - bx, p.y + 0.7 - by) - Math.hypot(q.x + 0.7 - bx, q.y + 0.7 - by)), ...grid(1.4, 1.4, m.x + m.w + 3, m.y + m.h / 2, 4), ...grid(1.4, 1.4, m.x - 3, m.y + m.h / 2, 4),
      ...place.buildings.slice(1).flatMap(x => grid(1.4, 1.4, x.box.x + x.box.w / 2, x.box.y - 2, 4))].filter(ourSide).filter(offSails).filter(offMuck).filter(offStump).filter(ok));
  /* Fable review 4: a mill with no miller's house has no well (no household to draw for; a watermill has its race) */
  const noWell = place.brief?.kind === "mill" && !place.buildings.some(b => b.id === "house");
  if (!well && !noWell) well = placeWell();
  /* Fable review 3: never inside a manor's hedged garden */
  const hedges = g.pieces.filter(p => /^yard-hedge-/.test(p.id)), gb = hedges.length >= 2 && { x0: Math.min(...hedges.map(h => h.x)), x1: Math.max(...hedges.map(h => h.x + h.w)), y1: Math.max(...hedges.map(h => h.y + h.h)) };
  const outGarden = sp => (!gb || sp.x + 2 < gb.x0 || sp.x > gb.x1 || sp.y > gb.y1) && gardenDoors.every(d => Math.hypot(sp.x + 0.6 - d.sq[0] - 0.5, sp.y + 0.6 - d.sq[1] - 0.5) >= 7);
  /* Fable review 4: never against another building's door (the granary's), nor beside a kitchen garden or a well-head */
  const otherDoors = outsideDoors(place).filter(d => d.o.bld !== (home ? home.id : back?.o.bld ?? place.buildings[0].id));   /* a mill's: the miller's house is its own */
  const veg = g.pieces.filter(p => p.kind === "garden");
  /* Fable review 5: never right under a window (a bedroom's, the vestry's), nor by the sluice or the wheel upstream of the mill */
  const wins = g.openings.filter(o => o.kind === "window").map(o => [(o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2]), water = g.pieces.filter(p => /sluice|waterwheel|millrace|spill/.test(p.id ?? ""));
  const clearOf = sp => wins.every(([wx, wy]) => Math.hypot(sp.x + 0.6 - wx, sp.y + 0.6 - wy) >= 3) && water.every(w => !overlap({ x: sp.x, y: sp.y, w: 1.2, h: 1.2 }, w, 2)) && otherDoors.every(d => Math.hypot(sp.x + 0.6 - d.sq[0] - 0.5, sp.y + 0.6 - d.sq[1] - 0.5) >= 3) && veg.every(v => !overlap({ x: sp.x, y: sp.y, w: 1.2, h: 1.2 }, v, 3))   /* 0.8.2 (0.8.0 look: a farm privy a square off the kitchen garden): three squares */;
  const pw0 = place.brief?.size !== "small" && (place.brief?.kind === "inn" || place.brief?.kind === "manor") ? (place.brief.size === "large" ? 2.8 : 1.8) : 1.2;   /* a two-seat privy is wider */
  const far = s => !well || Math.hypot(s.x + pw0 / 2 - (well.x + 0.7), s.y + 0.6 - (well.y + 0.7)) >= 6;
  /* behind the main building, toward the corner away from the well */
  const corner = well && well.x + 0.7 < m.x + m.w / 2 ? m.x + m.w + 1.5 : m.x - 1.5;
  /* Fable review 2 (an inn's privy 180 feet off in the map's corner): first right behind the main building, inside its own frame, a few
     steps from the back door; a big inn's or manor's has two seats */
  const big = place.brief?.size !== "small" && (place.brief?.kind === "inn" || place.brief?.kind === "manor")   /* Fable review 5: a medium inn's or manor's too */, pw = pw0, near = [];
  for (let x = m.x; x + pw <= m.x + m.w; x += 0.5) near.push({ x, y: m.y - SITE_MARGIN + 0.1, d: Math.abs(x + 0.6 - bx) }, { x, y: m.y - SITE_MARGIN - 1.25, d: Math.abs(x + 0.6 - bx) + 3 });
  for (let y = m.y; y + 1.2 <= m.y + m.h / 2; y += 0.5) for (const x of [m.x - SITE_MARGIN + 0.1, m.x + m.w + SITE_MARGIN - pw - 0.1]) near.push({ x, y, d: Math.hypot(x + 0.6 - bx, y + 0.6 - by) + 2 });
  /* Fable review 6 (an inn's privy twenty squares round from the guests' yard door): an inn's first, a few steps out from that door */
  const yd = place.brief?.kind === "inn" && outs.find(d => /yard door/.test(d.o.label ?? "")), dir = yd && { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[yd.side];
  /* (second review: it stood where a coach turns in from the gate, one for thirty beds): in a closed yard anywhere against the fence, off the way in */
  const Y = yardFence(place), turn = Y && (Y.gate ? { x: Y.gate.x - 1.5, y: Y.gate.y - 9, w: Y.gate.w + 3, h: 9 } : { x: Y.box.x, y: Y.box.y + Y.box.h - 12, w: Y.box.w, h: 13 });   /* (sixth review: in an open yard it stood in the way in from the road) */
  const byFence = Y && yd ? grid(pw, 1.2, Y.box.x + Y.box.w / 2, Y.box.y + Y.box.h / 2, 9).filter(sp => sp.x > Y.box.x + 0.4 && sp.x + pw < Y.box.x + Y.box.w - 0.4 && sp.y > Y.box.y + 0.4 && sp.y + 1.2 < Y.box.y + Y.box.h) : [];
  const inY = sp => sp.x > Y.box.x && sp.x + pw < Y.box.x + Y.box.w && sp.y > Y.box.y && sp.y + 1.2 < Y.box.y + Y.box.h;
  const offFence = sp => (Y ? !inY(sp) ? 12 : Math.min(sp.y - Y.box.y, Y.west ? sp.x - Y.box.x : Y.box.x + Y.box.w - sp.x - pw) * 0.8 + (overlap({ x: sp.x, y: sp.y, w: pw, h: 1.2 }, turn, 0) ? 20 : 0) : 0);
  const byYard = yd ? grid(pw, 1.2, yd.sq[0] + 0.5 + dir[0] * 3, yd.sq[1] + 0.5 + dir[1] * 3, 3).filter(sp => { const d = Math.hypot(sp.x + pw / 2 - yd.sq[0] - 0.5, sp.y + 0.6 - yd.sq[1] - 0.5); return d >= 2.5 && d <= 6; }) : [];
  /* (a manor's: six to twelve squares from the kitchen door first, then four to six, then farther, the nearest last) */
  const px = staff ? staff.sq[0] + 0.5 : bx, py = staff ? staff.sq[1] + 0.5 : by;
  const band = sp => { const d = Math.hypot(sp.x + pw / 2 - px, sp.y + 0.6 - py); return d >= 6 && d <= 12 ? 0 : d >= 4 && d < 6 ? 1 : d > 12 ? 2 : 3; };
  const privy = { id: "yard-privy", kind: "privy", label: pw > 2 ? worn("a long wooden privy of four seats, a crescent cut in each door", "a rotted, leaning wooden privy of four seats") : big ? worn("a wooden two-seat privy with a crescent cut in its door", "a rotted, leaning two-seat privy") : worn("a little wooden privy with a crescent cut in its door", "a rotted, leaning wooden privy"), w: pw, h: 1.2, z: 7, color: "#7a5636" };
  /* Fable review 7 (a privy hard against a bedroom wall, a hedge, a woodpile): a square of ground round it first, where there is any */
  const roomy = sp => { const r = { x: sp.x, y: sp.y, w: pw, h: 1.2 };
    return !boxes.some(b => overlap(r, b, 1)) && !g.pieces.some(q => (/^yard-hedge-|woodpile|stump/.test(q.id ?? "") || q.kind === "woodpile") && overlap(r, q, 1)); };
  /* (the miller's household's privy nearer his house than the mill first, then the band, then the square of ground round it) */
  const millSide = sp => home && Math.hypot(sp.x + 0.6 - home.box.x - home.box.w / 2, sp.y + 0.6 - home.box.y - home.box.h / 2) >= Math.hypot(sp.x + 0.6 - place.buildings[0].box.x - place.buildings[0].box.w / 2, sp.y + 0.6 - place.buildings[0].box.y - place.buildings[0].box.h / 2);
  /* Fable review 8 (a farm's privy in the map's far corner, fifteen squares from the house: round 7's square of ground had outranked the
     nearness): anywhere's privy within twelve squares of its back door first, roomy or not (an inn's nearest the guests' yard door, three squares nearer outranking a square of ground) */
  const key = sp => (millSide(sp) ? 100 : 0) + (manor ? 2 * band(sp) : (yd ? Math.hypot(sp.x + pw / 2 - yd.sq[0] - 0.5, sp.y + 0.6 - yd.sq[1] - 0.5) / 3 : Math.hypot(sp.x + pw / 2 - bx, sp.y + 0.6 - by) > 12 ? 2 : 0)) + offFence(sp) + (roomy(sp) ? 0 : 1) + (touching(sp) ? 1.5 : 0) + foul(sp);
  /* 0.20.0 (fourth review: the muck heap before the privy's door, and the privy before the larder's window) */
  const heaps = place.site === "inn" || place.site === "manor" ? g.pieces.filter(q => q.kind === "muck") : [], stores = heaps.length ? g.openings.filter(o => o.kind === "window" && g.rooms.some(r => (r.purpose === "store" || r.purpose === "kitchen") && [0, 1].every(i => o.a[i] >= (i ? r.y : r.x) - 0.01 && o.a[i] <= (i ? r.y + r.h : r.x + r.w) + 0.01))).map(o => [(o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2]) : [];
  /* (fifth review: two squares from the larder's wall): a manor's stands four squares or more off any room food is in */
  const food = place.site === "manor" ? g.rooms.filter(r => r.bld === place.buildings[0].id && (r.purpose === "kitchen" || /pantry|larder/.test(r.label ?? ""))) : [];
  const teams = heaps.length ? hitches(g) : [];
  const foul = sp => (teams.some(q => overlap({ x: sp.x, y: sp.y, w: pw, h: 1.2 }, q, 0)) ? 20 : 0) + (food.some(r => overlap({ x: sp.x, y: sp.y, w: pw, h: 1.2 }, r, 4)) ? 12 : 0) + (heaps.some(q => overlap({ x: sp.x, y: sp.y, w: pw, h: 3.2 }, q, 0.3)) ? 30 : 0) + (stores.some(([x, y]) => Math.hypot(sp.x + pw / 2 - x, sp.y + 0.6 - y) < 5) ? 12 : 0);
  const touching = sp => g.pieces.some(q => (/^yard-hedge-|woodpile|stump/.test(q.id ?? "") || q.kind === "woodpile") && overlap({ x: sp.x, y: sp.y, w: pw, h: 1.2 }, q, 0.5));
  const privySpots = () =>
    [...(staff ? grid(pw, 1.2, px, py, 12) : []), ...byFence, ...byYard, ...near.filter(sp => sp.d >= 2.5).sort((p, q) => p.d - q.d), ...grid(1.2, 1.2, corner, m.y - 1.5, 3), ...grid(1.2, 1.2, corner, m.y + 1.5, 4), ...grid(1.2, 1.2, cols - 2, 2, 3), ...grid(1.2, 1.2, 2, 2, 3),
      /* Fable review 2: a tight map (a windmill and its house) still finds a corner for it, behind any of its buildings or at the map's edge */
      ...place.buildings.slice(1).flatMap(x => [...grid(1.2, 1.2, x.box.x - 1.5, x.box.y - 1.5, 3), ...grid(1.2, 1.2, x.box.x + x.box.w + 1.5, x.box.y - 1.5, 3)]),
      ...grid(1.2, 1.2, cols - 2, place.rows - 2, 3), ...grid(1.2, 1.2, 2, place.rows - 2, 3)].filter(far).filter(ourSide).filter(offSails).filter(outGarden).filter(clearOf)
      /* Fable review 6 (a manor's privy two squares out of the kitchen door, nearer than the well): a manor's six squares or more from that
         door, where there is ground for it; the well then goes by the door */
      .sort((p, q) => key(p) - key(q));
  let pv = put(privy, privySpots());
  /* (a manor whose well by the kitchen door left its privy only far off, past twelve squares: the privy first after all, then the well) */
  const fromDoor = q => q && Math.hypot(q.x + q.w / 2 - px, q.y + 0.6 - py);
  const nearMill = q => home && q && Math.hypot(q.x + 0.6 - home.box.x - home.box.w / 2, q.y + 0.6 - home.box.y - home.box.h / 2) >= Math.hypot(q.x + 0.6 - place.buildings[0].box.x - place.buildings[0].box.w / 2, q.y + 0.6 - place.buildings[0].box.y - place.buildings[0].box.h / 2);
  if (manor && well && (!pv || fromDoor(pv) > 12 || nearMill(pv))) {
    g.pieces = g.pieces.filter(q => q !== pv && q !== well); well = null;
    pv = put(privy, privySpots()); well = placeWell(sp => !pv || Math.hypot(sp.x + 0.7 - pv.x - pv.w / 2, sp.y + 0.7 - pv.y - 0.6) >= 6);
  }
  /* Fable review 9 (the only well across the whole site from the horses, 20 to 28 squares round the house): a stable or coach house far
     from the well has its own pump over a well-head beside its trough */
  for (const t of g.pieces.filter(q => /^yard-(stable|coach)-trough$/.test(q.id ?? ""))) {
    if (well && Math.hypot(well.x + 0.7 - t.x - t.w / 2, well.y + 0.7 - t.y - t.h / 2) <= (place.brief?.kind === "inn" ? 6 : 10)) continue;
    const pump = { id: `${t.id.replace(/-trough$/, "")}-pump`, kind: "well", label: worn("a hand pump on a small stone well-head, its spout over the trough", "a seized, rusted hand pump on a cracked well-head"), w: 0.9, h: 0.9, z: 3, color: "#7d7f84" };
    put(pump, [...grid(0.9, 0.9, t.x + t.w / 2, t.y - 0.6, 2), ...grid(0.9, 0.9, t.x + t.w / 2, t.y + t.h + 0.6, 2), ...grid(0.9, 0.9, t.x + t.w / 2, t.y + t.h / 2, 3)].filter(offMuck).filter(sp => !pv || Math.hypot(sp.x + 0.45 - pv.x - pv.w / 2, sp.y + 0.45 - pv.y - 0.6) >= 6));
  }
}

/** The working ground's shared tools: `put(piece, spots)` sets a piece at the first spot it fits (clear of the buildings and a square round
    them, the paths, the squares before every door, the pieces there and their clear floor, and never across a frame's edge unless
    `crossing`), `grid` the spots round a point, nearest first. */
function kit(place, g, kept, boxes) {
  const cols = place.cols, rows = place.rows, worn = (a, b) => (kept ? a : b);
  const doors = [...outsideDoors(place).map(d => ({ x: d.sq[0] - 0.5, y: d.sq[1] - 0.5, w: 2, h: 2 })), ...cartEnds(g)];
  const taken = () => [...place.yard.paths, ...doors, ...g.pieces.filter(p => kindOf(p).outside || !g.rooms.some(r => overlap(p, r, -0.05)))];
  const across = r => boxes.some(b => { const F = { x: b.x - SITE_MARGIN, y: b.y - SITE_MARGIN, w: b.w + 2 * SITE_MARGIN, h: b.h + 2 * SITE_MARGIN };
    return overlap(r, F, 0) && !(r.x >= F.x && r.y >= F.y && r.x + r.w <= F.x + F.w && r.y + r.h <= F.y + F.h); });
  const winSq = g.openings.filter(o => o.kind === "window").flatMap(openingSquares);
  /* (0.20.0: an inn or a manor is its ranges: the corners between them are yard) */
  const solid = place.site === "inn" || place.site === "manor" ? place.buildings.flatMap(b => standsOn(b)) : boxes;
  const fits = r => !across(r) && !(kindOf(r).tall && winSq.some(q => overlap(r, q, 0))) && r.x >= 0.3 && r.y >= 0.3 && r.x + r.w <= cols - 0.3 && r.y + r.h <= rows - 0.3 && !solid.some(b => overlap(r, b, 0.6)) && !taken().some(t => overlap(r, t, 0.1))
    && g.pieces.every(p => useZones(p).every(z => !overlap(r, z, 0.05))) && useZones(r).every(z => !g.pieces.some(p => overlap(z, p, 0.05)));
  const put = (p, spots) => { for (const s of spots) { const q = { ...p, x: r3(s.x), y: r3(s.y) }; if (fits(q)) { g.pieces.push(q); return q; } } return null; };
  const grid = (w, h, cx, cy, R = 3) => { const out = []; for (let dy = -R; dy <= R; dy += 0.5) for (let dx = -R; dx <= R; dx += 0.5) out.push({ x: cx + dx - w / 2, y: cy + dy - h / 2, d: Math.hypot(dx, dy) }); return out.sort((a, b) => a.d - b.d); };
  return { put, grid, worn, cols, rows };
}

/** A tree's own foot: its crown is over what stands and walks below it. */
const trunkOf = q => ({ x: q.x + q.w / 2 - 0.3, y: q.y + q.h / 2 - 0.3, w: 0.6, h: 0.6 });
/** A fence or a hedge along `lines` ([o, l, t0, t1], whole squares), 0.20.0: in lengths, open where a path goes through, round what stands in its line,
    parted at a building's frame edge (where the join would cut it); `broken`: a square gone in every four. */
function barrier(place, g, boxes, lines, { id, thick, broken = false, join = 0, ...p }) {
  /* (code review: a trunk on the line left a closed yard's fence open by two squares): a great house felled it when the fence was built */
  if (place.site === "inn" || place.site === "manor") g.pieces = g.pieces.filter(q => q.kind !== "tree" || !lines.some(([o, l, t0, t1]) => overlap(trunkOf(q), o === "h" ? { x: t0, y: l, w: t1 - t0, h: thick } : { x: l, y: t0, w: thick, h: t1 - t0 }, 0.3)));
  const solid = place.buildings.flatMap(standsOn), cuts = o => new Set(boxes.flatMap(b => (o === "h" ? [b.x - SITE_MARGIN, b.x + b.w + SITE_MARGIN] : [b.y - SITE_MARGIN, b.y + b.h + SITE_MARGIN])));
  const stand = g.pieces.filter(q => kindOf(q).outside || !g.rooms.some(r => overlap(q, r, -0.05))).map(q => (q.kind === "tree" ? { ...q, ...trunkOf(q) } : q)), ends = cartEnds(g); let n = 0;
  for (const [o, l, t0, t1] of lines) { const at = (t, len) => (o === "h" ? { x: t, y: l, w: len, h: thick } : { x: l, y: t, w: thick, h: len }), cut = cuts(o); let from = null;
    const shut = t => { const q = at(t, 1); return q.x < 0.2 || q.y < 0.2 || q.x + q.w > place.cols - 0.2 || q.y + q.h > place.rows - 0.2 || solid.some(b => overlap(q, b, -0.02)) || place.yard.paths.some(r => overlap(q, r, -0.02)) || ends.some(r => overlap(q, r, -0.02)) || stand.some(r => overlap(q, r, 0.05) || useZones(r).some(z => overlap(q, z, -0.02))) || (broken && (t - t0) % 4 === 2); };
    /* (`join`: a line down starts hard under the line across it, one corner) */
    const end = t => { if (from != null && t > from) { const up = o === "v" && from === t0 ? join : 0, q = at(from + 0.05 - up, t - from - 0.1 + up); g.pieces.push({ id: `${id}-${++n}`, ...p, x: r3(q.x), y: r3(q.y), w: r3(q.w), h: r3(q.h) }); } from = null; };
    for (let t = t0; t < t1; t++) { if (cut.has(t)) end(t); if (shut(t)) end(t); else from ??= t; }
    end(t1); }
  return n;
}

/** An inn's yard (0.8.0): a hitching rail and a water trough before the inn, a mounting block, and a trough by the stable's doors. */
function innYard(place, g, kept, boxes) {
  const { put, grid, worn } = kit(place, g, kept, boxes), inn = place.buildings[0].box, st = place.buildings.find(b => b.id === "stable")?.box;
  const front = inn.y + inn.h + 1.6;
  const fdoor = outsideDoors(place).find(d => d.o.bld === place.buildings[0].id && d.o.front);
  put({ id: "yard-rail", kind: "rail", label: worn("a hitching rail for travellers' horses", "a broken, leaning hitching rail"), w: 2.6, h: 0.2, z: 3.5, color: "#7a5636" },
    /* (first review: nine to sixteen squares from the door) */
    [...(fdoor ? [...grid(2.6, 0.2, fdoor.sq[0] - 2.6, front, 1.5), ...grid(2.6, 0.2, fdoor.sq[0] + 4, front, 1.5)] : []), ...grid(2.6, 0.2, inn.x + inn.w * 0.25, front, 2), ...grid(2.6, 0.2, inn.x + inn.w * 0.75, front, 2)]);
  put({ id: "yard-inn-trough", kind: "trough", label: worn("a stone water trough for horses", "a dry, cracked stone trough"), w: 1.6, h: 0.7, z: 2, color: "#6f6a62", face: "s" },
    /* (fifth review: under the dining room's window, six squares from the rail): beside the rail, no window behind it */
    [...(g.pieces.some(q => q.id === "yard-rail") ? (r => [...grid(1.6, 0.7, r.x + 4.2, front + 0.3, 1.2), ...grid(1.6, 0.7, r.x - 1.6, front + 0.3, 1.2), ...grid(1.6, 0.7, r.x + 1.3, front + 1.3, 1)])(g.pieces.find(q => q.id === "yard-rail")).filter(q => !g.openings.some(o => o.kind === "window" && o.a[1] === inn.y + inn.h && o.b[1] === inn.y + inn.h && Math.abs((o.a[0] + o.b[0]) / 2 - q.x - 0.8) < 1.4)) : []), ...grid(1.6, 0.7, inn.x + inn.w * 0.25, front + 1.2, 2), ...grid(1.6, 0.7, inn.x + inn.w * 0.75, front + 1.2, 2)]);
  if (st) put({ id: "yard-stable-trough", kind: "trough", label: worn("a long water trough by the stable", "a dry, cracked trough by the stable"), w: 0.8, h: 1.8, z: 2, color: "#6f6a62" },
    /* Fable review 7: on the stable's side toward the inn and its well (it stood on the far side, forty squares from water) */
    /* (third review: at a small inn with no yard it stood along a wall with no door): by the corner nearest the stable's doors */
    [...(place.brief.size === "small" ? grid(0.8, 1.8, st.x < inn.x ? st.x + st.w + 1.2 : st.x - 1.2, st.y + st.h - 1, 1) : []), ...(st.x < inn.x ? [...grid(0.8, 1.8, st.x + st.w + 1.2, st.y + st.h / 2), ...grid(0.8, 1.8, st.x - 1.2, st.y + st.h / 2)] : [...grid(0.8, 1.8, st.x - 1.2, st.y + st.h / 2), ...grid(0.8, 1.8, st.x + st.w + 1.2, st.y + st.h / 2)])]);
  put({ id: "yard-lantern", kind: "lanternpost", label: worn("a lantern on a tall post by the inn's door, lit", "a rusted post with a broken, empty lantern"), w: 0.35, h: 0.35, z: 7, color: "#2e2e30", lit: kept },
    /* Fable review 6 (the lantern "by the inn's door" three to six squares from it): beside the front door itself */
    [...(fdoor ? [...grid(0.35, 0.35, fdoor.sq[0] + 2.2, inn.y + inn.h + 0.6, 1), ...grid(0.35, 0.35, fdoor.sq[0] - 1.2, inn.y + inn.h + 0.6, 1),
      ...grid(0.35, 0.35, fdoor.sq[0] + 0.5, fdoor.sq[1] + 0.8, 3).filter(q => Math.hypot(q.x - fdoor.sq[0] - 0.3, q.y - fdoor.sq[1]) <= 3.2)] : []), ...grid(0.35, 0.35, inn.x + inn.w / 2 + 2, inn.y + inn.h + 0.8, 2)]);
  /* 0.20.0: a large inn's back court is its kitchen garden */
  const court = g.rooms.find(r => r.kit === "backwalk");
  /* (fourth review: a bed stood on the way from the back door): the way out of a closed court's door first, the beds either side of it */
  for (const d of outsideDoors(place).filter(d => d.o.court)) { const [sx, sy] = d.sq, [ux, uy] = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[d.side], n = court ? Math.max(1, sy - court.y - court.h + 1) : 2; place.yard.paths.push(ux ? { x: Math.min(sx, sx + ux * (n - 1)), y: sy, w: n, h: 1 } : { x: sx, y: Math.min(sy, sy + uy * (n - 1)), w: 1, h: n }); }
  const gdoor = !court && outsideDoors(place).find(d => d.o.court);
  /* (sixth review: the back court stood open to the fields beside a gated, fenced yard): a fence across its open side, a small gate in the middle */
  const room = court && g.rooms.find(r => r.purpose === "commonroom");
  if (court && room) { const y0 = court.y + court.h, y1 = room.y, west = st && st.x < court.x, x = west ? court.x + court.w : court.x - 0.2, m = Math.floor((y0 + y1) / 2);
    barrier(place, g, boxes, [["v", x, y0, m], ["v", x, m + 1, y1]], { id: "yard-court-fence", edge: true, kind: "fence", label: worn("a plank fence closing the back court", "a broken, leaning plank fence, half its boards gone"), thick: 0.2, z: 5, color: "#7a5636", broken: !kept });
    if (kept) g.pieces.push({ id: "yard-court-gate", kind: "fence", label: "a small plank gate in the back court's fence, standing open", x: r3(west ? x - 0.98 : x + 0.23), y: r3(m + 0.03), w: 0.95, h: 0.14, z: 5, color: "#7a5636" }); }
  if (court) for (const [i, dx] of [[1, -2.6], [2, 2.6]]) put({ id: `yard-garden-${i}`, kind: "garden", label: worn("a kitchen garden bed of cabbages, leeks and herbs", "an overgrown, weed-choked garden bed"), w: 3, h: 2, z: 0.4, color: "#5e4630" }, grid(3, 2, court.x + court.w / 2 + dx, court.y + court.h + 3.5, 2.5));
  /* (third review: the smaller inns grew nothing, with a lawn by the kitchen) */
  else { const c = g.rooms.find(r => r.purpose === "commonroom"), kr = g.rooms.find(r => r.purpose === "kitchen"); if (c && kr) put({ id: "yard-garden-1", kind: "garden", label: worn("a kitchen garden bed of cabbages, leeks and herbs", "an overgrown, weed-choked garden bed"), w: 3, h: 2, z: 0.4, color: "#5e4630" }, gdoor ? grid(3, 2, gdoor.sq[0] + (gdoor.side === "w" ? -3 : 4), gdoor.sq[1] - 1.5, 3) : grid(3, 2, (c.x + c.w / 2 + kr.x + kr.w / 2) / 2, c.y - 3.5, 3)); }
  /* (eighth review: no way led to the kitchen garden): from the nearest path to the bed's edge */
  if (!court) for (const bed of g.pieces.filter(q => q.id === "yard-garden-1")) { const on = new Set(place.yard.paths.flatMap(q => Array.from({ length: q.w * q.h }, (_, i) => `${q.x + (i % q.w)},${q.y + Math.floor(i / q.w)}`)));
    const clear = (x, y) => x >= 1 && y >= 1 && x < place.cols - 1 && y < place.rows - 1 && !overlap(bed, { x, y, w: 1, h: 1 }, 0) && !place.buildings.some(b => standsOn(b).some(z => overlap(z, { x, y, w: 1, h: 1 }, 0))) && !g.pieces.some(q => q.kind !== "path" && overlap(q, { x, y, w: 1, h: 1 }, 0));
    const beside = [[bed.x + bed.w / 2, bed.y + bed.h + 0.5], [bed.x + bed.w + 0.5, bed.y + bed.h / 2], [bed.x - 0.5, bed.y + bed.h / 2]].map(q => q.map(Math.floor)).filter(q => clear(...q));
    const way = beside.map(q => walk({ from: [q], clear: (x, y) => on.has(`${x},${y}`) || clear(x, y), done: (x, y) => on.has(`${x},${y}`) })).filter(Boolean).sort((p, q) => p.length - q.length)[0];
    if (way && way.length <= 14) place.yard.paths.push(...way.filter(q => !on.has(q.join(","))).map(([x, y]) => ({ x, y, w: 1, h: 1 }))); }
  /* 0.20.0: the yard is trodden earth, and where there is a gate a plank fence closes it, from the gate bay to the stable, up the stable's far side and
     across the back, so the way in is the cart gate (first review: one side of it stood open) */
  const F = yardFence(place);
  if (!F && st) put({ id: "yard-muck", kind: "muck", label: worn("a muck heap by the stable, a fork stuck in it", "an old, grassed-over muck heap by the stable"), w: 1.3, h: 1.8, z: 1.5, color: "#5a4632" }, [1.5, 2, 2.5, 3, 3.5, 4].map(d => ({ x: st.x < inn.x ? st.x - 1.95 : st.x + st.w + 0.65, y: st.y + st.h - d - 0.9 })))
    || put({ id: "yard-muck", kind: "muck", label: worn("a muck heap by the stable, a fork stuck in it", "an old, grassed-over muck heap by the stable"), w: 1.6, h: 1.4, z: 1.5, color: "#5a4632" }, [...grid(1.6, 1.4, st.x < inn.x ? st.x - 1.5 : st.x + st.w + 1.5, st.y + st.h - 1.2, 1), ...grid(1.6, 1.4, st.x < inn.x ? st.x + st.w + 1.5 : st.x - 1.5, st.y + st.h - 3.6, 1.2), ...grid(1.6, 1.4, st.x < inn.x ? st.x + 1.2 : st.x + st.w - 1.2, st.y - 1.6, 2)]);   /* (fourth review: horses and no muck heap) */
  if (F) {
    place.yard.patches = [...(place.yard.patches ?? []), { ...F.box, tex: "earth" }];
    if (F.gate) place.yard.patches.push({ x: F.lines[0][2], y: F.gate.y, w: F.lines[0][3] - F.lines[0][2], h: F.lines[0][1] - F.gate.y, tex: "earth" });   /* (the strip between the stable and the gate, inside the fence) */
    if (F.gate) barrier(place, g, boxes, F.lines, { id: "yard-fence", kind: "fence", label: worn("a stout plank fence closing the inn's yard", "a broken, leaning plank fence, half its boards gone"), thick: 0.2, z: 5, color: "#7a5636", broken: !kept });
    /* (third review: a path through a hole in the fence): a plank gate there, standing open against the yard side */
    if (F.gate && kept) { const y = F.box.y, on = (x, yy) => place.yard.paths.some(q => x >= q.x && x < q.x + q.w && yy >= q.y && yy < q.y + q.h); const x = Array.from({ length: F.box.w }, (_, i) => F.box.x + i).find(x => on(x, y) && on(x, y - 1));
      if (x != null) g.pieces.push({ id: "yard-gate", kind: "fence", label: "a plank gate in the yard's back fence, standing open", x: r3(x + 0.03), y: r3(y + 0.2), w: 0.14, h: 0.95, z: 5, color: "#7a5636" }); }
    /* second review (a bare earth rectangle with a well in it: unfinished, and archers in the walk own a field with no cover): what a working yard holds, clear
       of the way in from the gate: a carrier's wagon being unloaded, its goods beside it, the stable's muck and a lantern by its doors */
    const { box: B, west, st: S } = F, away = west ? B.x + 3 : B.x + B.w - 3, sd = outsideDoors(place).find(d => d.o.bld === "stable");
    const wagon = put({ id: "yard-wagon", kind: "cart", label: worn("a carrier's big four-wheeled wagon with a canvas cover, half unloaded", "a broken wagon, a wheel gone and its boards rotted"), w: 1.8, h: 3.4, z: 5, color: "#7a5636" }, grid(1.8, 3.4, B.x + B.w / 2, B.y + B.h * 0.42, 5));
    if (wagon && kept) { put({ id: "yard-goods-1", kind: "crate", label: "a stack of a carrier's crates", w: 1.6, h: 0.9, z: 3.5, color: "#8a6a44" }, [...grid(1.6, 0.9, wagon.x + 0.9, wagon.y - 1.2, 1.5).filter(s => s.y + 0.9 < wagon.y - 0.3), ...grid(1.6, 0.9, wagon.x + 0.9, wagon.y + 1.5, 4).filter(s => s.x + 1.6 < wagon.x - 0.3 || s.x > wagon.x + 2.1)]);   /* (eighth review: before the shafts, where the team is hitched) */
      put({ id: "yard-goods-2", kind: "barrel", label: "a barrel just unloaded", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" }, grid(0.8, 0.8, wagon.x + (west ? 3 : -1.2), wagon.y + 1.7, 2.5)); }
    /* (sixth review: eleven fires and no woodpile): the kitchen's split wood stacked at the yard's edge, more of it for more fires */
    const kb = outsideDoors(place).find(d => d.o.bld === place.buildings[0].id && /back door from the kitchen/.test(d.o.label ?? "")), wy = kb ? kb.sq[1] : B.y + B.h * 0.4, wx = F.inner + (west ? -2.1 : 2.1);
    for (const i of place.brief.size === "large" ? [1, 2] : [1]) { const pile = put({ id: `yard-woodpile-${i}`, kind: "woodpile", label: worn("a long stack of split firewood", "a rotted heap of old firewood"), w: 0.9, h: 2.4, z: 3, color: "#7a5a3a" }, grid(0.9, 2.4, wx, wy, 7).filter(q => Math.abs(q.x + 0.45 - F.inner) >= 1.6).sort((p, q) => Math.abs(p.x + 0.45 - wx) * 2 + Math.abs(p.y + 1.2 - wy) - Math.abs(q.x + 0.45 - wx) * 2 - Math.abs(q.y + 1.2 - wy)));
      if (pile && i === 1) put({ id: "yard-stump", kind: "stump", label: worn("a chopping stump with an axe in it", "an old chopping stump, split and mossy"), w: 0.8, h: 0.8, z: 1.5, color: "#7a5a3a" }, grid(0.8, 0.8, pile.x + (west ? -0.9 : 1.8), pile.y + 1.2, 2)); }
    /* (third review: a busy coaching inn with no coach) */
    if (place.brief.means !== "humble" && F.gate) put({ id: "yard-cart", kind: "carriage", label: worn("a travelling coach, its pole down, waiting for fresh horses", "the rotted wreck of a coach, its wheels gone"), w: 1.6, h: 3.2, z: 6, color: "#6a3a2a" }, grid(1.6, 3.2, away, B.y + 3, 4));
    else put({ id: "yard-cart", kind: "cart", label: worn("a guest's two-wheeled cart, its shafts resting on the ground", "a broken cart, one wheel gone"), w: 1.2, h: 2.4, z: 3, color: "#7a5636" }, grid(1.2, 2.4, away, B.y + 2.6, 4));
    if (sd) { put({ id: "yard-muck", kind: "muck", label: worn("a muck heap by the stable, a fork stuck in it", "an old, grassed-over muck heap by the stable"), w: 1.6, h: 1.4, z: 1.5, color: "#5a4632" }, grid(1.6, 1.4, west ? S.x + 1.4 : S.x + S.w - 1.4, S.y - 1.6, 3));
      put({ id: "yard-hay", kind: "bales", label: worn("hay sheaves stacked by the stable door", "a few rotted hay sheaves"), w: 1.8, h: 0.9, z: 3, color: "#c8a85a" }, grid(1.8, 0.9, sd.sq[0] + (west ? 3.5 : -2.5), sd.sq[1] + 0.4, 2.5).sort((p, q) => q.y - p.y || p.d - q.d).filter(s => !hitches(g).some(q => overlap({ ...s, w: 1.8, h: 0.9 }, q, 0))));
      const lamp2 = put({ id: "yard-lantern-2", kind: "lanternpost", label: worn("a lantern on a tall post by the stable doors, lit", "a rusted post with a broken, empty lantern"), w: 0.35, h: 0.35, z: 7, color: "#2e2e30", lit: kept }, grid(0.35, 0.35, sd.sq[0] + (west ? -1.6 : 2.6), sd.sq[1], 1.5));
      if (lamp2 && kept) g.lights.push({ kind: "lantern", fixture: lamp2.id, x: r3(lamp2.x + 0.175), y: r3(lamp2.y + 0.175), bright: 30, dim: 60, color: "#ffc070", bld: place.buildings[0].id }); }
  }
  const lamp = g.pieces.find(p => p.id === "yard-lantern");
  if (lamp && kept) g.lights.push({ kind: "lantern", fixture: lamp.id, x: r3(lamp.x + lamp.w / 2), y: r3(lamp.y + lamp.h / 2), bright: 30, dim: 60, color: "#ffc070", bld: place.buildings[0].id });
  return g;
}

/** A manor's grounds (0.8.0): a walled garden beside the house (beds, clipped shrubs, a bench and a low wall), and a mounting block. */
function manorYard(place, g, kept, boxes) {
  const { put, grid, worn, cols } = kit(place, g, kept, boxes), m = place.buildings[0].box;
  /* the garden behind the house (the site leaves six more rows of yard there, `arrange`'s top): two beds either side of a middle walk, a
     bench at its end, clipped shrubs along the back */
  /* Fable review 5 (the garden door opened beside the hedged garden, not into it): the garden's middle walk starts at that door */
  const gd = outsideDoors(place).find(d => d.o.bld === place.buildings[0].id && d.o.garden);
  const top = gd?.side === "n" ? gd.sq[1] + 1 : m.y;   /* (0.20.0: by the parlour's own back wall, not the longest wing's) */
  /* first review: beds, bench and clipped shrubs floated on open lawn, the same at every size and means, and no path went in: a walk from the garden door between
     the beds to the bench, a hedge down both sides and across the end with a gap in one side, the garden wider for a bigger house and plainer for a poorer one */
  const { size, means } = place.brief, poor = means === "humble", axis = gd ? gd.sq[0] : Math.floor(m.x + m.w / 2), gx = axis + 0.5, half = Math.min({ small: 4, medium: 5, large: 6 }[size], axis - 1, cols - 2 - axis), back = Math.max(1, Math.round(top - 6));
  if (gd?.side === "n") place.yard.paths.push(...runsOf(Array.from({ length: Math.max(0, Math.round(top - 1) - (back + 2)) }, (_, i) => `${gd.sq[0]},${back + 2 + i}`).filter(q => !place.yard.paths.some(p => overlap({ x: +q.split(",")[0], y: +q.split(",")[1], w: 1, h: 1 }, p, -0.05)))));
  const bed = poor ? worn("a plain garden bed of herbs and a few flowers", "an overgrown, weed-choked garden bed") : worn("a neat garden bed of herbs and flowers edged with box", "an overgrown, weed-choked garden bed");
  put({ id: "yard-garden-bench", kind: "seat", label: poor ? worn("a plain garden bench", "an old, rotted garden bench") : worn("a stone garden bench", "an old, cracked stone bench gone green with moss"), w: 1.6, h: 0.5, z: 1.5, color: poor ? "#7a5636" : "#8a847a" }, grid(1.6, 0.5, gx, back + 1.4, 1));
  const wide = half - 1.4;
  for (const [i, d] of [[1, -1], [2, 1]]) put({ id: `yard-garden-${i}`, kind: "garden", label: bed, w: r3(Math.min(wide, 4)), h: 2, z: 0.4, color: "#5e4630" }, grid(Math.min(wide, 4), 2, gx + d * (0.7 + Math.min(wide, 4) / 2), back + 3.4, 1.5));
  if (!poor) for (const i of means === "grand" ? [1, 2, 3, 4] : [1, 4]) put({ id: `yard-topiary-${i}`, kind: "shrub", label: worn("a clipped round shrub", "a wild, overgrown shrub"), w: 1, h: 1, z: 3, color: "#4e6b34" }, grid(1, 1, gx + (i - 2.5) * (half - 0.7) / 1.5, back + 1.5, 1));
  const L = Math.max(1, axis - half), Rr = Math.min(cols - 1, axis + 1 + half), y1 = Math.round(top) - 1;
  barrier(place, g, boxes, [["h", back, L, Rr], ["v", L, back + 1, y1 - 1], ["v", Rr - 0.4, back + 1, y1 - 1]],   /* (both sides stop a square short of the house: a way through at each) */
    poor ? { id: "yard-hedge", kind: "fence", label: worn("a low wattle fence round the garden", "a low wattle fence round the garden, fallen and rotting"), thick: 0.3, join: 0.72, z: 2.5, color: "#7a6242", broken: !kept } : { id: "yard-hedge", kind: "fence", label: worn("a low clipped box hedge round the garden", "a wild, overgrown hedge round the garden"), thick: 0.4, join: 0.62, z: 2.5, color: "#3f5a2c", broken: !kept });
  /* (second review: a rich house had flowers and no vegetables): the kitchen's own bed by the kitchen's door */
  const kdoor = outsideDoors(place).find(d => d.o.bld === place.buildings[0].id && /back door from the kitchen/.test(d.o.label ?? ""));
  /* and a forecourt before the front door: the path widened to a gravel sweep where a coach draws up */
  const fd = outsideDoors(place).find(d => d.o.bld === place.buildings[0].id && d.o.front);
  /* (first review: two squares by two, too small to turn in: the whole ground between the wings, up to six by four) */
  if (fd && fd.side === "s") { const solid = place.buildings.flatMap(standsOn), free = (x, y) => y < place.rows && x >= 0 && x < cols && !solid.some(q => x + 1 > q.x && x < q.x + q.w && y + 1 > q.y && y < q.y + q.h);
    const want = { small: 5, medium: 6, large: 7 }[size]; let lo = 0, hi = cols; for (let y = fd.sq[1]; y < fd.sq[1] + 4; y++) {
      let x0 = fd.sq[0], x1 = x0 + 1; for (let k = 0; k < want && x1 - x0 < want; k++) { if (x0 > lo && free(x0 - 1, y)) x0--; if (x1 - x0 < want && x1 < hi && free(x1, y)) x1++; } lo = x0; hi = x1;   /* (no row wider than the one nearer the door: one sweep, no steps in its side) */
      if (free(fd.sq[0], y)) place.yard.paths.push({ x: x0, y, w: x1 - x0, h: 1, forecourt: true }); } }
  /* Fable review 7 (no trough or muck heap at a manor with horses): a trough beside the coach house, its muck heap behind it */
  const ch = place.buildings.find(b => b.id === "coachhouse")?.box;
  if (ch) {
    const outer = ch.x + ch.w / 2 < m.x + m.w / 2 ? -1 : 1, sx = outer < 0 ? ch.x - 1.2 : ch.x + ch.w + 1.2, ix = outer < 0 ? ch.x + ch.w + 1.2 : ch.x - 1.2;
    put({ id: "yard-coach-trough", kind: "trough", label: worn("a long water trough by the coach house", "a dry, cracked trough by the coach house"), w: 0.8, h: 1.8, z: 2, color: "#6f6a62" },
      /* (second review: both stood at walls with no door): at the corner by its doors */
      [...grid(0.8, 1.8, ix, ch.y + ch.h - 1.2, 1.5), ...grid(0.8, 1.8, sx, ch.y + ch.h - 1.2, 1.5), ...grid(0.8, 1.8, ix, ch.y + ch.h - 2), ...grid(0.8, 1.8, sx, ch.y + ch.h - 2)]);
    const muck = { id: "yard-coach-muck", kind: "muck", label: worn("a muck heap beside the coach house", "an old, grassed-over muck heap beside the coach house"), z: 1.5, color: "#5a4632" }, side = outer < 0 ? ch.x - 1.3 : ch.x + ch.w + 1.3;
    /* (fifth review: twenty squares by barrow from the only doors, and four from the well): on the outer side, by the corner nearest the doors */
    if (!put({ ...muck, w: 1.3, h: 1.8 }, [1.5, 2, 2.5, 3, 3.5, 4, 5, 6].map(d => ({ x: side - 0.65, y: ch.y + ch.h - d - 0.9 })))) put({ ...muck, w: 1.6, h: 1.4 },
      /* (third review: behind the coach house's blind wall, every barrow round the whole house) */
      /* (fourth review: between the coach house and the dining room's window): at the back corner by the yard, clear of the house */
      [...grid(1.6, 1.4, outer < 0 ? ch.x + ch.w - 1 : ch.x + 1, ch.y - 1.5, 1.5), ...grid(1.6, 1.4, sx, ch.y + ch.h - 1.5, 3), ...grid(1.6, 1.4, ix - 0.3 * outer, ch.y + ch.h - 4.5, 2), ...grid(1.6, 1.4, ch.x + ch.w / 2, ch.y - 1.4), ...grid(1.6, 1.4, sx, ch.y + 1.5)]);
  }
  /* 0.20.0: a manor whose kitchen walls are all doors, windows, chimney and paths stacks its firewood out in the kitchen yard, never before the hall */
  const kd = outsideDoors(place).find(d => d.o.bld === place.buildings[0].id && /back door from the kitchen/.test(d.o.label ?? ""));
  if (kd && !g.pieces.some(p => p.id === "yard-woodpile")) {
    const pile = put({ id: "yard-woodpile", kind: "woodpile", label: worn("a long stack of split firewood for the kitchen", "a rotted heap of old firewood"), w: 2, h: 0.9, z: 3, color: "#7a5a3a" }, grid(2, 0.9, kd.sq[0] + 0.5, kd.sq[1] - 2, 7).filter(s => s.y < kd.sq[1] + 3)
      /* (Fable, second look: it stood out in the open): along a wall of the house, as near the door as may be */
      .map(s => ({ ...s, d: s.d + 2 * Math.min(3, ...standsOn(place.buildings[0]).map(b => Math.hypot(Math.max(0, b.x - s.x - 2, s.x - b.x - b.w), Math.max(0, b.y - s.y - 0.9, s.y - b.y - b.h)))) })).sort((p, q) => p.d - q.d));
    if (pile) put({ id: "yard-stump", kind: "stump", label: worn("a chopping stump with an axe in it", "an old chopping stump, split and mossy"), w: 0.8, h: 0.8, z: 1.5, color: "#7a5a3a" }, grid(0.8, 0.8, pile.x + 1, pile.y + 1.8, 2)); }
  /* (sixth review: one bed and one stack whether three or thirty eat and nine fires burn) */
  const more = { small: 0, medium: 1, large: 2 }[size], stack = g.pieces.find(p => p.id === "yard-woodpile");
  if (stack) for (let i = 1; i <= more; i++) put({ id: `yard-woodpile-${i + 1}`, kind: "woodpile", label: stack.label, w: stack.w, h: stack.h, z: 3, color: "#7a5a3a" }, grid(stack.w, stack.h, stack.x + stack.w / 2, stack.y + stack.h / 2, 6));
  for (let i = 0; kdoor && i <= more; i++) put({ id: `yard-garden-${3 + i}`, kind: "garden", label: worn("a kitchen garden bed of cabbages, leeks and herbs", "an overgrown, weed-choked garden bed"), w: 3, h: 2, z: 0.4, color: "#5e4630" }, grid(3, 2, kdoor.sq[0] + 0.5, kdoor.sq[1] - 5, 6).filter(s => Math.hypot(s.x + 1.5 - kdoor.sq[0], s.y + 1 - kdoor.sq[1]) >= 4));
  /* (first review: a bed "along the front" six squares off the wall): hard under the hall's front windows, or a wing's */
  const M = place.buildings[0], fronts = (M.ranges ?? [M.box]).map(q => ({ ...q, hall: q.id === "hall" })).sort((p, q) => q.hall - p.hall);
  const bedsAt = fronts.flatMap(q => [0.3, 0.7, 0.5].flatMap(t => [-1, -0.5, 0, 0.5, 1].map(d => ({ x: q.x + q.w * t + d - 1.2, y: q.y + q.h + 0.65 }))));
  const first = put({ id: "yard-manor-flowers", kind: "flowers", label: worn("a flower bed along the front", "a bed of weeds along the front"), w: 2.4, h: 0.7, z: 0.5, color: "#5e4630" }, bedsAt);
  if (first && !poor) put({ ...first, id: "yard-manor-flowers-2" }, bedsAt.filter(q => Math.abs(q.x - first.x) >= 3.4).sort((p, q) => Math.abs(p.y - first.y) - Math.abs(q.y - first.y)));   /* (sixth review: one bed on one side) */
  return g;
}

/** A mill's working ground (0.8.0): a watermill's wheel against its outer side wall in a stone-lined millrace that runs the length of the
    map (water: difficult terrain, no cover), between the mill and the map's edge; sacks and a cart by the door. A windmill's
    sails turn above the roof, out of the map's view. */
function millYard(place, g, kept, boxes) {
  const { put, grid, worn } = kit(place, g, kept, boxes), mill = place.buildings[0].box, cols = place.cols, rows = place.rows;
  if (place.brief.power !== "wind") {
    /* the outer side: the one nearer the map's edge */
    /* the race runs from the map's edge to the wall (raceBox, kept clear of paths); the wheel stands in it against the wall */
    const R = place.race ?? raceBox(place), west = R.west;
    /* the race, split where the approach crosses it on a plank footbridge at the bottom of the map (Fable review 1: no crossing) */
    const bridgeY = rows - 2.5, raceWords = worn("a stone-lined millrace exactly two squares wide, brimming with fast blue water, running straight past the mill", "a silted, weedy millrace two squares wide, stagnant water and mud, running past the mill");
    g.pieces.push({ id: "yard-millrace", kind: "race", label: `${raceWords} from the top edge of the map down to the footbridge`, x: R.x, y: 0, w: R.w, h: r3(bridgeY), z: 0.3, color: "#3d6f86" });
    g.pieces.push({ id: "yard-millrace-2", kind: "race", label: `${raceWords} from the footbridge on to the bottom edge of the map`, x: R.x, y: r3(bridgeY + 1.5), w: R.w, h: r3(rows - bridgeY - 1.5), z: 0.3, color: "#3d6f86" });
    g.pieces.push({ id: "yard-footbridge", kind: "footbridge", label: worn("a plank footbridge across the race, where the lane crosses it", "a rotting plank footbridge across the race, a plank missing"), x: r3(R.x - 0.3), y: r3(bridgeY), w: r3(R.w + 0.6), h: 1.5, z: 0.8, color: "#7a5636" });
    /* the wheel in line with the drive inside: the gear's axle comes through the wall at the wheel's hub (floors.mjs `millLine`) */
    const gear = g.pieces.find(p => p.bld === place.buildings[0].id && p.kind === "gear"), gy = gear ? gear.y + gear.h / 2 : mill.y + mill.h / 2;
    const wy = Math.max(mill.y + 0.5, Math.min(mill.y + mill.h - 3.5, gy - 1.5));
    const wheel = { id: "yard-waterwheel", kind: "waterwheel", label: worn("the great wooden water wheel, turning in the race, its axle running into the mill", "the mill's water wheel, broken paddles, still"), x: r3(west ? mill.x - 1 : mill.x + mill.w), y: r3(wy), w: 1, h: 3, z: 12, color: "#6e4a2c" };
    g.pieces.push(wheel); if (place.race) place.race.wheel = { x: wheel.x, y: wheel.y, w: wheel.w, h: wheel.h, z: wheel.z };   /* (0.14.0: seen from the floors above too) */
    /* no window where the wheel turns against the wall: the wheel would hide it (and a tall piece may not stand at a window) */
    const wx = west ? mill.x : mill.x + mill.w;
    /* the ground floor: no window where the wheel turns against the wall: the wheel would hide it (and a tall piece may not stand at one).
       Fable review 4: an upper floor's window over the wheel is kept (the room is furnished round it) but shuttered against the spray */
    const mid = place.buildings[0].id, band = o => o.kind === "window" && o.bld === mid && o.a[0] === wx && o.b[0] === wx && Math.max(o.a[1], o.b[1]) > wheel.y - 1 && Math.min(o.a[1], o.b[1]) < wheel.y + wheel.h + 1;
    for (const f of place.floors) {
      if (f.id === "ground") f.openings = f.openings.filter(o => !band(o));
      else for (const o of f.openings) if (band(o)) o.label = "a small window over the water wheel, its shutters closed against the spray";
    }
    if (gear) {
      const ax = west ? { x: mill.x + 0.05, w: gear.x - mill.x - 0.05 } : { x: gear.x + gear.w, w: mill.x + mill.w - 0.05 - gear.x - gear.w }, axle = { id: "mill-axle", kind: "axle", label: "the water wheel's great axle, through the wall to the pit wheel", ...ax, y: r3(gy - 0.2), h: 0.4, z: 3.5, color: "#5a3c22", bld: place.buildings[0].id };
      /* Fable review 2 (the axle so often missing): the wall's filler pieces (a barrel, a crate) give way to the axle; a real piece still stops it */
      if (axle.w > 0.3) g.pieces = g.pieces.filter(p => !(p.bld === axle.bld && /-fill-\d+$/.test(p.id) && overlap(p, axle, -0.02)));
      if (axle.w > 0.3 && !g.pieces.some(p => p !== gear && p.bld === axle.bld && !kindOf(p).flat && overlap(p, axle, -0.02))) g.pieces.push({ ...axle, x: r3(axle.x), w: r3(axle.w) });
    }
    /* 0.15.0: the spillway round the wheel, its small gate across its mouth, and the plank over it */
    const S = spillBox(R, wheel, bridgeY), wet = "#3d6f86"; if (place.race) place.race.spill = { runs: S.runs, legs: S.legs };
    S.runs.forEach((q, i) => g.pieces.push({ id: `yard-spillway${i ? "-2" : ""}`, kind: "spillway", label: worn("the mill's spillway, a narrow stone-lined side channel one square wide, taking spare water round the wheel", "a silted side channel one square wide, the mill's old spillway, weedy mud and standing water"), ...q, z: 0.3, color: wet, open: i ? "n" : "s" }));
    S.legs.forEach((q, i) => g.pieces.push({ id: `yard-spillway-${i ? "back" : "mouth"}`, kind: "spillway", part: "yard-spillway", label: `${worn("the side channel's", "the old, silted side channel's")} ${i ? "way back into the race below the wheel" : "mouth out of the race above the wheel"}`, x: r3(q.x - 0.18), y: q.y, w: 1.36, h: 1, z: 0.36, color: wet, open: "we" }));
    g.pieces.push({ id: "yard-spill-gate", kind: "sluice", label: worn("a small wooden gate across the side channel's mouth", "a small broken gate hanging in the mouth of the side channel"), x: r3(S.legs[0].x + 0.25), y: r3(S.legs[0].y - 0.3), w: 0.5, h: 1.6, z: 3, color: "#6e4a2c" });
    g.pieces.push({ id: "yard-spill-plank", kind: "footbridge", label: worn("a short plank over the side channel", "a short rotting plank over the side channel"), x: r3(S.plank.x - 0.25), y: S.plank.y, w: 1.5, h: 1, z: 0.8, color: "#7a5636" });
    /* the sluice gate across the race upstream of the mill (it stands in the race, so it is set there, not fitted round it) */
    g.pieces.push({ id: "yard-sluice", kind: "sluice", label: worn("a wooden sluice gate across the race above the mill, its paddle raised", "a broken sluice gate across the race, its paddle jammed"), x: r3(R.x + (west ? -0.2 : 0.12)), y: r3(S.gate - 0.2), w: r3(R.w + 0.08), h: 0.4, z: 3, color: "#6e4a2c" });
    /* reeds on the race's outer bank, top, middle and bottom */
    for (const [i, y] of [[1, 0.6], [2, rows - 1.6], [3, rows / 2 + 3]]) put({ id: `yard-reeds-${i}`, kind: "shrub", label: worn("a clump of reeds on the millrace's bank", "a tangle of dead reeds on the millrace's bank"), w: 1, h: 1, z: 2, color: "#5d6e3a" }, grid(1, 1, west ? R.x - (i === 3 ? SPILL_W : 0) - 0.6 : R.x + R.w + (i === 3 ? SPILL_W : 0) + 0.6, y, 1));
    /* no path crosses the race: it lies between the mill and the map's edge, with nothing beyond it (`sitePaths` keeps out of it) */
  }
  const door = mill.y + mill.h + 1.4;
  put({ id: "yard-mill-sacks", kind: "sack", label: worn("sacks of grain waiting by the door", "rotted, split sacks"), w: 1.2, h: 0.8, z: 2, color: "#b09a70" }, [...grid(1.2, 0.8, mill.x + mill.w * 0.7, door, 2), ...grid(1.2, 0.8, mill.x + mill.w * 0.3, door, 2), ...grid(1.2, 0.8, mill.x + mill.w / 2, door + 0.5, Math.max(3, mill.w / 2))]);
  put({ id: "yard-mill-cart", kind: "cart", label: worn("a farmer's cart loaded with grain sacks", "a broken cart, one wheel off"), w: 1.2, h: 2.4, z: 3, color: "#7a5636" }, grid(1.2, 2.4, mill.x + mill.w * 0.3, door + 1.5, 2.5));
  /* Fable review 3 (a windmill with no sails): the four sails on the back face, seen from above edge-on as a long lattice of stocks and
     canvas frames reaching past the walls either side; high overhead, so they stand in no one's way */
  if (place.brief.power === "wind") {
    /* Fable reviews 4 and 5: off every door and away from the miller's house (`sailBox`); anything standing loose in their sweep is moved off (a sail's
       tip comes down near the ground) */
    const sail = place.sails ?? sailBox(place), words = { w: "west", e: "east" }[sail.face];
    g.pieces.push({ id: "yard-sails", kind: "sails", label: worn(`the windmill's four great sails on the ${words} face, canvas spread on their lattice frames, turning slowly`, `the windmill's broken sails on the ${words} face, the canvas rotted away, two stocks snapped`), x: r3(sail.x), y: r3(sail.y), w: r3(sail.w), h: r3(sail.h), z: 30, color: "#d8d0b8" });
    const sweep = { x: sail.x - 0.5, y: sail.y - 0.5, w: sail.w + 1, h: sail.h + 1 };
    for (let i = g.pieces.length - 2; i >= 0; i--) { const p = g.pieces[i]; if (/^yard-/.test(p.id) && !kindOf(p).flat && overlap(p, sweep, 0)) g.pieces.splice(i, 1); }
  }
  return g;
}

/** A farm's working ground: a well in the farmyard between the house and the barn, a water trough by the barn's great doors, a cart, a
    haystack beside the barn, a muck heap behind it. Each is checked against the buildings (and a square round them), the paths, the
    squares before every door and the pieces already there; a piece that fits nowhere is left out. */
function farmYard(place, g, kept, boxes) {
  const cols = place.cols, rows = place.rows, worn = (a, b) => (kept ? a : b);
  const doors = [...outsideDoors(place).map(d => ({ x: d.sq[0] - 0.5, y: d.sq[1] - 0.5, w: 2, h: 2 })), ...cartEnds(g)];
  const taken = () => [...place.yard.paths, ...doors, ...g.pieces.filter(p => kindOf(p).outside || !g.rooms.some(r => overlap(p, r, -0.05)))];
  /* review 0.8.0 R-4: wholly in a building's frame (its box and SITE_MARGIN round it) or wholly out of every one, never across the edge where
     the join would cut it */
  const across = r => boxes.some(b => { const F = { x: b.x - SITE_MARGIN, y: b.y - SITE_MARGIN, w: b.w + 2 * SITE_MARGIN, h: b.h + 2 * SITE_MARGIN };
    return overlap(r, F, 0) && !(r.x >= F.x && r.y >= F.y && r.x + r.w <= F.x + F.w && r.y + r.h <= F.y + F.h); });
  const winSq = g.openings.filter(o => o.kind === "window").flatMap(openingSquares);
  const fits = r => !across(r) && !(kindOf(r).tall && winSq.some(q => overlap(r, q, 0))) && r.x >= 0.3 && r.y >= 0.3 && r.x + r.w <= cols - 0.3 && r.y + r.h <= rows - 0.3 && !boxes.some(b => overlap(r, b, 0.6)) && !taken().some(t => overlap(r, t, kindOf(t).outside && t.id ? 0.5 : 0.1))   /* Fable review 6: yard things half a square apart (a cart against the coop) */
    && g.pieces.every(p => useZones(p).every(z => !overlap(r, z, 0.05))) && useZones(r).every(z => !g.pieces.some(p => overlap(z, p, 0.05)));   /* its own clear floor too (a tree's crown in a trough's) */
  const put = (p, spots) => { for (const s of spots) { const q = { ...p, x: r3(s.x), y: r3(s.y) }; if (fits(q)) { g.pieces.push(q); return q; } } return null; };
  const barn = place.buildings.find(b => b.id === "barn")?.box, house = place.buildings[0].box;
  /* the farmyard: between the house and the barn, along the front */
  const yx0 = barn ? Math.min(house.x + house.w, barn.x + barn.w) : house.x + house.w, yx1 = barn ? Math.max(house.x, barn.x) : yx0 + 4;
  const lo = Math.min(yx0, yx1), hi = Math.max(yx0, yx1), midY = house.y + house.h / 2;
  const grid = (w, h, cx, cy) => { const out = []; for (let dy = -3; dy <= 3; dy += 0.5) for (let dx = -3; dx <= 3; dx += 0.5) out.push({ x: cx + dx - w / 2, y: cy + dy - h / 2, d: Math.hypot(dx, dy) }); return out.sort((a, b) => a.d - b.d); };
  /* Fable review 3 (a large farm had no muck heap and no kitchen garden): the last spots anywhere on the map, nearest first */
  const scan = (w, h, cx, cy) => { const out = []; for (let y = 0.5; y + h <= rows - 0.3; y += 0.5) for (let x = 0.5; x + w <= cols - 0.3; x += 0.5) out.push({ x, y, d: Math.hypot(x + w / 2 - cx, y + h / 2 - cy) }); return out.sort((a, b) => a.d - b.d); };
  put({ id: "yard-well", kind: "well", label: worn("a stone well with a wooden winch and a bucket", "an old stone well, its winch rotted away"), w: 1.4, h: 1.4, z: 3, color: "#8a847a" }, grid(1.4, 1.4, (lo + hi) / 2, midY));
  if (barn) {
    const front = { x: barn.x + barn.w / 2, y: barn.y + barn.h };
    put({ id: "yard-trough", kind: "trough", label: worn("a long stone water trough for the beasts", "a dry, cracked stone trough"), w: 0.8, h: 1.8, z: 2, color: "#6f6a62", face: barn.x > house.x ? "w" : "e" },
      grid(0.8, 1.8, barn.x > house.x ? barn.x - 1.2 : barn.x + barn.w + 1.2, barn.y + barn.h - 2.5));
    /* Fable review 9 (the muck heap dead centre before the barn's cart-wide back doors): to one side of them, three squares of way kept
       clear; review 10 (a pigsty and a hay stack there too): the cart, the hay and the sty as well */
    const bdoors = g.openings.filter(o => o.kind === "door" && o.bld === "barn"), offDoors = (w, h) => sp => bdoors.every(o => {
      const x0 = Math.min(o.a[0], o.b[0]) - 0.6, x1 = Math.max(o.a[0], o.b[0]) + 0.6, y0 = Math.min(o.a[1], o.b[1]) - 0.6, y1 = Math.max(o.a[1], o.b[1]) + 0.6, hz = o.a[1] === o.b[1];
      return !overlap({ x: sp.x, y: sp.y, w, h }, hz ? { x: x0, y: y0 - 3, w: x1 - x0, h: y1 - y0 + 6 } : { x: x0 - 3, y: y0, w: x1 - x0 + 6, h: y1 - y0 }, 0); });
    put({ id: "yard-cart", kind: "cart", label: worn("a farm cart, its shafts down", "a broken farm cart, one wheel off"), w: 1.2, h: 2.4, z: 3, color: "#7a5636" }, [...grid(1.2, 2.4, (lo + hi) / 2, front.y - 4), ...grid(1.2, 2.4, barn.x > house.x ? barn.x + barn.w + 1.2 : barn.x - 1.2, barn.y + barn.h / 2),
      ...scan(1.2, 2.4, barn.x + barn.w / 2, barn.y + barn.h / 2).filter(sp => sp.d <= Math.max(barn.w, barn.h) / 2 + 6)].filter(offDoors(1.2, 2.4)));   /* Fable review 5: a large farm had no cart */
    put({ id: "yard-haystack", kind: "haystack", label: worn("a tall stack of hay", "a rotted, blackened heap of old hay"), w: 1.4, h: 1.4, z: 7, color: "#c8a85a" },
      [...grid(1.4, 1.4, barn.x > house.x ? barn.x + barn.w + 1.3 : barn.x - 1.3, barn.y + 2), ...grid(1.4, 1.4, barn.x + barn.w / 2, barn.y - 1.3), ...grid(1.4, 1.4, barn.x > house.x ? barn.x - 1.3 : barn.x + barn.w + 1.3, barn.y + 2)].filter(offDoors(1.4, 1.4)));
    /* the muck heap behind the barn, well away from the hay (Fable review 2: the two stood side by side) */
    const well = g.pieces.find(p => p.id === "yard-well"), nearWell = (sp, w, h) => well && Math.hypot(sp.x + w / 2 - well.x - 0.7, sp.y + h / 2 - well.y - 0.7) < 5;
    const hay = g.pieces.find(p => p.id === "yard-haystack"), offHay = sp => !hay || Math.hypot(sp.x + 0.8 - hay.x - 0.7, sp.y + 0.7 - hay.y - 0.7) >= 4;
    const muck = put({ id: "yard-muck", kind: "muck", label: worn("a steaming muck heap", "an old, grassed-over muck heap"), w: 1.6, h: 1.4, z: 1.5, color: "#5a4632" },
      [...grid(1.6, 1.4, barn.x + barn.w / 2, barn.y - 1.4), ...grid(1.6, 1.4, barn.x > house.x ? barn.x + barn.w + 1.4 : barn.x - 1.4, barn.y + barn.h - 2),
        ...scan(1.6, 1.4, barn.x + barn.w / 2, barn.y + barn.h / 2).filter(sp => sp.d <= Math.max(barn.w, barn.h) / 2 + 5 && !nearWell(sp, 1.6, 1.4))].filter(offHay).filter(offDoors(1.6, 1.4)));
    /* Fable review 2 ("almost no livestock"): pigs in a sty by the muck heap, hens in a coop near the house */
    /* Fable review 4: pigs away from the hay; review 6: three squares clear edge to edge (four between middles still left them two apart) */
    const hayGap = sp => Math.hypot(Math.max(0, Math.max(sp.x, hay.x) - Math.min(sp.x + 2.4, hay.x + hay.w)), Math.max(0, Math.max(sp.y, hay.y) - Math.min(sp.y + 2, hay.y + hay.h)));
    const styAt = [...(muck ? grid(2.4, 2, muck.x + 0.8 + (barn.x > house.x ? 2.4 : -2.4), muck.y + 0.7) : []), ...grid(2.4, 2, barn.x + barn.w / 2, barn.y - 2.2), ...grid(2.4, 2, barn.x > house.x ? barn.x + barn.w + 2 : barn.x - 2, barn.y + barn.h / 2),
      ...scan(2.4, 2, barn.x + barn.w / 2, barn.y + barn.h / 2).filter(sp => sp.d <= Math.max(barn.w, barn.h) / 2 + 7 && !nearWell(sp, 2.4, 2))];   /* (review 6: then anywhere near the barn) */
    /* (a tight small farm: two squares clear, as before) */
    const offHay2 = sp => !hay || hayGap(sp) >= 3, offHay2b = sp => !hay || hayGap(sp) >= 2;
    const sty = { id: "yard-sty", kind: "sty", label: worn("a pigsty, two pigs rooting in the mud behind a low rail fence", "an empty pigsty, its rails fallen, weeds in the dried mud"), w: 2.4, h: 2, z: 3, color: "#7a5a3a" };
    put(sty, styAt.filter(offHay2).filter(offDoors(2.4, 2))) || put(sty, styAt.filter(offHay2b).filter(offDoors(2.4, 2)));
  }
  put({ id: "yard-coop", kind: "coop", label: worn("a hen coop on short legs, hens scratching round it", "an empty, rotted hen coop, its roof caved in"), w: 1.2, h: 1, z: 4, color: "#7a5636" },
    [...grid(1.2, 1, house.x > (barn?.x ?? 0) ? house.x - 1.5 : house.x + house.w + 1.5, house.y + 1.5), ...grid(1.2, 1, house.x + house.w / 2, house.y - 1.5)]);
  /* the kitchen garden behind the house: rows of cabbages, beans and onions */
  const veg = { id: "yard-veg", kind: "garden", label: worn("a kitchen garden, rows of cabbages, beans and onions", "an overgrown kitchen garden, gone to seed and weeds"), w: 3, h: 2, z: 0.3, color: "#4f6a34" };
  /* Fable review 3: on a tight small farm a narrower strip of garden along the back or side of the house */
  const smallVeg = (w, h) => ({ ...veg, label: worn("a narrow kitchen garden, a strip of cabbages, beans and onions", "a narrow, overgrown kitchen garden gone to weeds"), w, h });
  /* Fable review 6 (the garden under a square from the pigsty, beside the muck heap): a square and a half clear of the beasts and the muck */
  const beasts = g.pieces.filter(p => p.id === "yard-sty" || p.id === "yard-muck"), gapOf = (r, q) => Math.hypot(Math.max(0, Math.max(r.x, q.x) - Math.min(r.x + r.w, q.x + q.w)), Math.max(0, Math.max(r.y, q.y) - Math.min(r.y + r.h, q.y + q.h)));
  const putVeg = (p, spots) => put(p, spots.filter(sp => beasts.every(q => gapOf({ ...sp, w: p.w, h: p.h }, q) >= 1.5)));
  putVeg(veg,
    [...grid(3, 2, house.x + house.w / 2, house.y - 1.8), ...grid(3, 2, house.x > (barn?.x ?? 0) ? house.x + house.w + 2.2 : house.x - 2.2, house.y + house.h / 2),
      ...scan(3, 2, house.x + house.w / 2, house.y + house.h / 2).filter(sp => sp.d <= Math.max(house.w, house.h) / 2 + 9)]);
  if (!g.pieces.some(p => p.id === "yard-veg")) putVeg(smallVeg(3, 1.1), scan(3, 1.1, house.x + house.w / 2, house.y - 1).filter(sp => sp.d <= Math.max(house.w, house.h) / 2 + 4))
    || putVeg(smallVeg(1.1, 3), scan(1.1, 3, house.x + house.w / 2, house.y + house.h / 2).filter(sp => sp.d <= Math.max(house.w, house.h) / 2 + 4));
  if (barn) {
  }
  return g;
}
