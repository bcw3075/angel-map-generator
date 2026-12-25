/* The castle (0.9.0, "Castles"; design doc "Castles"): a site with a wall round it. Each building in the ward is built and furnished on its
   own, exactly as a site's are (site.mjs), then set down inside a curtain wall: two squares (10 ft) of solid stone between an outer and an
   inner face, two storeys high, its top a wall walk at the third level (20 ft) behind a parapet, with a gate through it and a stone stair
   up to the walk against its inner face. The small size is the fort: a keep (the large guard tower), a stable lean-to by the gate, a
   storehouse, a well in the open ward. Every element of a building carries `bld`, as on a site, so each is painted in its own frame on an
   upper level and checked on its own; the wall's rooms carry none (they are painted with the ground).
   Pure logic, no Foundry globals: the unit tests run it over every brief and many layout numbers. The same brief gives the same castle. */
import { furnish, HOT_WORK } from "./furnish.mjs";
import { carryChimneys, stairPieces, flight, boxOf, FLOOR_NAMES, SPIRAL, spiralSquares, spiralFront, spiralStair } from "./floors.mjs";
import { outbuildingShell, OUTBUILDINGS, moveInto, boxOf2, GAP, SITE_MARGIN } from "./site.mjs";
import { kindOf } from "./catalog.mjs";
import { useZones, openingSquares, problems as placeProblems } from "./place.mjs";
import { ridgeOf } from "./roofsheet.mjs";
import { SOLID_IN, FACE_SOLID, FRAME_REACH } from "./frame.mjs";
import { OPEN_TOP, WALLS, setPosts, wrapRing, mendBare, CLOSE_STOOL } from "./strong.mjs";
import { prisonOf } from "./surroundings.mjs";
import { landFits, landSpot, landTrees, groundOfLand, seasonOfLand } from "./yard.mjs";

/** The curtain wall's thickness in squares (10 ft: the design's stone castle). */
export const CURTAIN_T = 2;
/** Squares of open ground round the wall to the map's edge (the design: ground for attackers to stand on). */
export const OPEN = 5;
/** Squares kept between the gate passage and any stair foot or lean-to (the design's "no lean-to closer than three squares to the gate"). */
export const GATE_CLEAR = 3;
/** The large castle's drill yard (castles part 2, slice B): the archery lane's length from the butts at the wall, its width, and the slot it
    keeps in column B (Fable review 25, B1-2: the lane's five squares, two clear beside it and the pells' row; the column's gap gives the
    square either side). */
const DRILL_LANE = 12, DRILL_W = 5, DRILL_SLOT = 8;
const ELEV = { cellar: -10, ground: 0, upper: 10, top: 20, fourth: 30 };
/** What a castle calls its levels for the GM (castles part 2, slice A; design doc "A fifth level"): the cells under the keep, the ground,
    the first storey, the wall walk's level and the tower tops (the keep's roof, a storey above the walk). */
export const LEVEL_NAMES = { cellar: "Cells", ground: "Ground", upper: "First storey", top: "Wall walk", fourth: "Tower tops" };
/** What the painter calls a building's storey on a level (place.mjs `paintPrompt`: "the top storey of a keep", not "the wall walk of a keep"). */
const STOREY = { upper: "first storey", top: "top storey" };
/** The levels a castle's level at index `i` of `floors` (lowest first) shows from above (Foundry's `visibility.levels`, writer.mjs): every
    level below it down to the ground, never one under the ground (the cells would show from the ward: nothing culls a view down there). */
export const levelsSeen = (floors, i) => (floors[i]?.elev ?? 0) > 0 ? floors.slice(0, i).filter(g => (g.elev ?? 0) >= 0) : [];

function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
/* review R1: seeds 1 and 2 hashed one apart, and the generator's first draw barely moved, so every layout mirrored the same way: the
   hash is mixed (murmur3's finaliser) before it seeds the generator */
const fmix = h => { h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16; return h >>> 0; };
const hashOf = str => fmix([...String(str)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7));
const r3 = v => Math.round(v * 1000) / 1000;
const PRIVY_GAP = 6;
const edgeGap = (a, b) => Math.hypot(Math.max(0, b.x - a.x - a.w, a.x - b.x - b.w), Math.max(0, b.y - a.y - a.h, a.y - b.y - b.h));
const overlap = (a, b, m = 0) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;

/** The buildings of each castle size: `kind` a building kind from brief.mjs, `out` an outbuilding (site.mjs), `along` how an outbuilding
    lies, `at` where it stands in the ward: "keep" against the wall opposite the gate, "corner" in the far corner on the other side,
    "gate" against a side wall on the gate's side. The first is the keep. */
export const CASTLES = {
  small: [{ id: "keep", kind: "tower", size: "large", name: "keep", at: "keep", keep: true }, { id: "store", out: "storehouse", size: "small", along: "h", at: "corner" }, { id: "stable", out: "stable", size: "small", along: "v", at: "gate" }],
  /* castles part 2 (slice B; design doc "Castles, part 2", the ward): the back row (`at: "row"`, from the lean-tos' side: the chapel, the
     hall, the keep nearest the other side), side column A (`col: "A"`, the mirrored wall side, back to front) and side column B. The keep
     a bigger tower (`keep`: its size's storeys, brief.mjs `KEEPS`, floors.mjs `KEEP_TOP`) */
  /* castles part 4, slice A (real plans: ranges on the curtain, small inner wards): the medium castle's buildings are ranges, each with its
     back wall on the curtain's inner face and its doors to the court. `side`: "hall" the wall opposite the gate (the keep in the corner
     at the hall's upper end, the hall with its kitchen and services at the other end), "keepSide" the side wall below the keep (the chapel
     next to the keep, the barracks), "farSide" the other side wall (the smithy, the stable nearest the gate), "gate" the gate wall (the
     storehouse beside the gatehouse, on the side away from the wall stair) */
  medium: [{ id: "keep", kind: "tower", size: "medium", name: "keep", at: "keep", keep: "medium", side: "hall" }, { id: "chapel", kind: "temple", size: "small", name: "chapel", side: "keepSide" }, { id: "hall", kind: "hall", size: "medium", name: "hall", side: "hall" },
    /* castles part 4, slice B (Fable B-4): the barracks on the gate wall beside the gatehouse (guards live by the gate), the wall stair on
       the gatehouse's other side; the ranges a range's depth and their purpose's length (`dims`: depth, length) */
    { id: "barracks", out: "barracks", size: "medium", along: "h", side: "gate", dims: [6, 7] },
    /* castles part 4, slice B (Fable B-3): the service side from the hall's kitchen end toward the gate: the storehouse (it serves the
       kitchen), the smithy, the stable nearest the gate */
    { id: "store", out: "storehouse", size: "small", along: "v", side: "farSide" }, { id: "smithy", out: "smithy", size: "medium", along: "v", side: "farSide", dims: [6, 9] },
    { id: "stable", out: "stable", size: "medium", along: "v", side: "farSide", dims: [7, 8] }],
  /* castles part 4, slice G (real great castles are big by having two wards): the great castle's buildings are ranges in two wards parted
     by a cross wall at the mid-wall towers (`ward`: "in" the lord's inner ward behind it, "out" the garrison's outer ward by the gate).
     The inner ward a court castle in small: the hall range across the far wall, the chapel below the keep, the bakehouse below the
     kitchen, the granary against the cross wall's inner face (`crossIn`) on the kitchen's side. The outer ward: the smithy and the stable
     down the kitchen's flank (the stable by the gate), the storehouse and the kennels down the keep's flank below the drill yard, the
     barracks against the cross wall's outer face (`crossOut`) on the kitchen's side of the inner gate (the gate wall holds both wall stairs) */
  large: [{ id: "keep", kind: "tower", size: "large", name: "keep", at: "keep", keep: "large", side: "hall" }, { id: "chapel", kind: "temple", size: "small", name: "chapel", side: "keepSide", ward: "in" }, { id: "hall", kind: "hall", size: "large", name: "hall", side: "hall" },
    { id: "bakehouse", out: "bakehouse", size: "large", along: "v", side: "farSide", ward: "in" }, { id: "granary", out: "granary", size: "large", along: "h", side: "crossIn" },
    { id: "barracks", out: "barracks", size: "large", along: "h", side: "crossOut", dims: [6, 14] },
    { id: "smithy", out: "smithy", size: "medium", along: "v", side: "farSide", ward: "out", dims: [6, 9] }, { id: "stable", out: "stable", size: "medium", along: "v", side: "farSide", ward: "out", dims: [7, 8] },
    { id: "store", out: "storehouse", size: "medium", along: "v", side: "keepSide", ward: "out", dims: [6, 8] }, { id: "kennels", out: "kennels", size: "large", along: "v", side: "keepSide", ward: "out" }]
};
/** How each size lays its ward out (castles part 2, slice B: one routine for every size, the fort's numbers its own): squares between two
    buildings in a column (`colGap`) and in the back row (`rowGap`, and from column A to the row); a column's first building that many
    squares from the back corner (`corner`: clear of a corner tower's door, slice C); the open rows before the front wall (`front`); the
    keep's squares to its side wall (`keepSide`); open ground round the wall to the map's edge (`open`: at medium and large room for the
    corner towers two squares out, slice C); a band kept clear in the middle of each side wall for a tower there (`band`, large); the wall
    stairs: which side of the gate (`stair`: "away" from the gate-side lean-to, column "A"'s side, or "both") and how far from the gate's
    edge their foot stands (`off`: past a gatehouse's flank and three squares more, slice C). A bigger castle's ward is also kept wide
    enough for its stairs between the columns (`wide`). */
export const LAYOUT = {
  small: { colGap: GAP, rowGap: GAP, corner: 0, front: 6, keepSide: 4, open: OPEN, band: 0, stair: "away", off: GATE_CLEAR, wide: false },
  /* castles part 4, slice A: the medium castle's ranges (`ranges`): each range `corner` squares from a side curtain by a corner tower (the
     tower's two squares in the ward), the keep's rooms and the hall range `range` squares long together (0.16.0: the ward is as wide as its walls
     need, `gateNeed`; the hall range keeps its length), the wall stair's foot `off` squares
     from the gate's edge (against the gatehouse's flank) on the side away from the keep and the barracks (slice J, L39-5) */
  medium: { colGap: 1, rowGap: 2, corner: 2, front: 4, keepSide: 4, open: OPEN + 3, band: 0, stair: "A", off: 8, wide: true, keepGap: 2, muster: [10, 8], ranges: true, range: 30, keepRange: 36, court: 2, families: ["court", "hallside", "keep"], bare: 10, strip: 4, chamber: 7, lane: 3, kitchenCourt: 4 },
  /* castles part 4, slice G: the great castle of two wards (`wards`: 2): ranges as the medium court castle, the inner ward at least `inner` deep and the outer `outer`, the cross wall `T` thick between them;
     the wall stairs' feet against the gatehouse's flanks (`off`) */
  large: { colGap: 1, rowGap: 2, corner: 2, front: 4, keepSide: 4, open: OPEN + 3, band: 0, stair: "both", off: 9, wide: true, keepGap: 2, muster: [14, 10], drill: true, ranges: true, wards: 2, range: 36, court: 2, families: ["great"], inner: 22, outer: 22 }
};
/** Castles part 4, slice E: a medium castle's layout family, picked by the seed in pairs (a hall-side or keep pair its two mirrors; a court castle's mirror
    is the random draw's, so a court pair may hold one mirror twice: slice J, L39-2): seeds 1 and 2 the court
    castle (`court`: ranges round the court), 3 and 4 the hall-side castle (`hallside`: the hall range across the far wall, the chapel below
    the keep, the service range down the other flank and the keep's flank below the chapel bare curtain with a grass strip before it), 5 and 6
    court again and so on; null for a size with one layout. Castles part 4, slice F: 5 and 6 the keep castle (`keep`: the keep standing free
    in the ward's back half, the hall range wall to wall behind it with a chamber block at its high end), the pattern again from 7. */
export const castleFamily = brief => LAYOUT[brief?.size]?.ranges ? LAYOUT[brief.size].families[Math.floor(((brief.seed ?? 1) - 1) / 2) % LAYOUT[brief.size].families.length] : null;
/** The family's words in the castle's name. */
export const FAMILY_WORDS = { court: "a court castle", hallside: "a hall-side castle", keep: "a keep castle", great: "a great castle of two wards" };
/** What the castle's name and roofs call each building. */
export const castlePartName = part => part.name ?? (part.out ? OUTBUILDINGS[part.out].short : part.kind);
/** The words for the wall by means (the design: humble a timber fort, later; comfortable a stone castle; grand dressed stone). */
export const WALL_WORDS = { humble: "rough fieldstone", comfortable: "grey cut stone", grand: "pale dressed stone" };

/** Splits the run from t0 to t1 into the stretches no interval of `cuts` ([a, b] pairs) covers. */
function minus(t0, t1, cuts) {
  const out = []; let t = t0;
  for (const [a, b] of [...cuts].sort((p, q) => p[0] - q[0])) { if (b <= t || a >= t1) continue; if (a > t) out.push([t, a]); t = Math.max(t, b); }
  if (t < t1) out.push([t, t1]);
  return out;
}
/** A rectangle's four sides as wall runs of `kind`, each with the stretches that lie on another wall of the level left out (a building
    standing against the wall's inner face keeps its own wall there, `others`), and the stretches in `open` ({ o, l, t0, t1 }) left out too. */
function sides(R, kind, others = [], open = []) {
  const out = [], X1 = R.x + R.w, Y1 = R.y + R.h;
  const on = (o, l) => others.filter(w => (o === "h" ? w.a[1] === l && w.b[1] === l : w.a[0] === l && w.b[0] === l))
    .map(w => (o === "h" ? [Math.min(w.a[0], w.b[0]), Math.max(w.a[0], w.b[0])] : [Math.min(w.a[1], w.b[1]), Math.max(w.a[1], w.b[1])]))
    .concat(open.filter(g => g.o === o && g.l === l).map(g => [g.t0, g.t1]));
  for (const [o, l, t0, t1] of [["h", R.y, R.x, X1], ["v", X1, R.y, Y1], ["h", Y1, R.x, X1], ["v", R.x, R.y, Y1]])
    for (const [a, b] of minus(t0, t1, on(o, l))) out.push(o === "h" ? { a: [a, l], b: [b, l], kind } : { a: [l, a], b: [l, b], kind });
  return out;
}

/** A castle from a brief: each building built and furnished on its own (`buildOne(part)` gives a furnished place for a `kind` part, from
    brief.mjs), set down in the ward inside the curtain wall, and the floors joined level by level as a site's are. Returns the place before
    its ward is dressed (dressCastle) and before any abandoned pass (brief.mjs `placeFromBrief`). */
export function castleShell(brief, { buildOne, words }) {
  const parts = CASTLES[brief.size] ?? CASTLES.small, rand = rng(hashOf(`castle|${brief.size}|${brief.means}|${brief.seed}`)), Lay = LAYOUT[brief.size] ?? LAYOUT.small;
  /* mirrored left to right by the layout number: the keep's side and the lean-tos' side swap */
  /* (castles part 4, slice E: a hall-side castle mirrored by its seed, so each pair of its seeds holds both mirrors (the keep castle
     and the great castle too); the draw is still made, and a court castle still takes its mirror from it, so a court pair may hold one mirror
     twice: slice J, L39-2, court castles left as they are) */
  const family = castleFamily(brief), draw0 = rand() < 0.5, mirror = family === "hallside" || family === "keep" || family === "great" ? (brief.seed ?? 1) % 2 === 0 : draw0, wallSide = mirror ? "e" : "w", otherSide = mirror ? "w" : "e";
  const colOf = part => part.col ?? (part.at === "corner" || part.at === "gate" ? "A" : null);
  const colA = parts.filter(p => colOf(p) === "A"), colB = parts.filter(p => colOf(p) === "B"), row = [...parts.filter(p => p.at === "row"), parts.find(p => p.at === "keep")];
  /* the faces each building has against the wall: no windows or slits there (brief.mjs `blind`) */
  /* castles part 4, slice A: a range is blind on its curtain face (the keep on both of its corner's) */
  /* (a second layout draw, medium only: the storehouse against the gate wall beside the gatehouse, or at the gate end of the far side range) */
  /* (castles part 4, slice B: no second draw, the storehouse always heads the service side, B-3; the hall blind on its party wall with the keep, B-1) */
  const RANGE_BLIND = { hall: ["n", wallSide], keepSide: [wallSide], farSide: [otherSide], gate: ["s", otherSide], crossIn: ["s"], crossOut: ["n"] };
  const blindOf = part => Lay.ranges ? (part.at === "keep" ? (family === "keep" ? [] : ["n", "w", "e"]) : RANGE_BLIND[part.side]) : part.at === "keep" || part.at === "row" ? ["n"] : colOf(part) === "A" ? (part === colA[0] && !Lay.corner ? ["n", wallSide] : [wallSide]) : [otherSide];
  const big = brief.size !== "small" && CASTLES[brief.size];
  /* Fable review 25 (B1-5: the smithy's forge chimney stood in the one-square gap against the barracks): a column building's ends that face a
     neighbour a square away take no fire's stack (furnish.mjs reads the room's `blind` for a chimney step); the drill yard's slot is open
     ground, no neighbour */
  const gapFaces = part => { if (Lay.ranges) return part.side === "keepSide" || part.side === "farSide" ? ["n", "s"] : []; const list = colOf(part) === "A" ? colA : colOf(part) === "B" ? colB.filter(p => !(Lay.drill && p === colB[colB.length - 1])) : [], i = list.indexOf(part);
    return i < 0 ? [] : [...(i > 0 ? ["n"] : []), ...(i < list.length - 1 ? ["s"] : [])]; };
  /* 0.16.0 (the owner's answer of 2026-12-22: "it depends on the castle and how often they are expected to be holding prisoners"): a row of cells only
     in a large town or city, else one strong room by the guards, a great castle's with a pit under it */
  const cells = prisonOf(brief) === "cells";
  /* 1. each building alone */
  const built = {};
  for (const [i, part] of parts.entries()) {
    /* castles part 2 (slice B): a bigger castle's hall has its kitchen at the keep's end; its chapel is dressed for the brief's faith; no
       fire's stack against the curtain (`fireBlind`) */
    const more = big ? { fireBlind: true, ...(part.kind === "hall" ? { lowEnd: otherSide, ...(Lay.ranges ? family === "keep" ? { span: Lay.keepRange - Lay.chamber, chamber: Lay.chamber } : { span: Lay.range - boxOf2(built[parts[0].id].floors.find(f => f.id === "ground")).w } : {}) } : {}), ...(part.kind === "temple" && brief.faith ? { faith: brief.faith, faithName: brief.faithName, faithLook: brief.faithLook } : {}), ...(part.kind === "temple" ? { chapel: true } : {}) } : {};   /* Fable review 25 (B1-1): a garrison chapel's size */
    /* castles part 4, slice B: a range keep has one court face for its door and its fires (blind on the curtain and its party walls), so on
       a draw that leaves a fire unplaced it is built again at the next draws (at most four more) until it is furnished whole */
    if (part.kind) for (let k = 0; k < (Lay.ranges && part.at === "keep" ? 8 : Lay.wards && part.kind === "hall" ? 12 : 1); k++) { built[part.id] = buildOne({ kind: part.kind, size: part.size, means: brief.means, condition: brief.condition, seed: brief.seed + i * 101 + k * 7919, upper: 2, cellar: false, alone: true, blind: blindOf(part), ...(part.keep ? { keep: part.keep, cells, ...(!cells && !big ? { lockup: true } : {}) } : {}), ...more });
      /* (castles part 4, slice G: a great castle's keep also built again while a wall of it is left bare) */
      /* (and its hall built again while a stack stands off an end of it within three squares of its back: the corner tower's door there) */
      const endStack = b => { const f0 = b.floors.find(f => f.id === "ground"), gb = boxOf2(f0); return f0.pieces.some(q => /chimney/.test(q.id ?? "") && (q.x >= gb.x + gb.w - 1e-6 || q.x + q.w <= gb.x + 1e-6) && q.y < gb.y + 3); };
      if (part.at === "keep" && big && !cells && !lockSpot(built[part.id])) continue;
      if (!(built[part.id].furnished?.missed ?? []).length && !(Lay.wards && part.at === "keep" && built[part.id].floors.some(f => placeProblems(built[part.id], f).some(x => /are bare/.test(x)))) && !(Lay.wards && part.kind === "hall" && endStack(built[part.id]))) break; }   /* castles part 2: the keep a storey above the curtain, its cells under it */
    else { const sh = outbuildingShell(part.out, part.size, brief.means, part.along, brief.seed + i * 101, { loft: false, blind: blindOf(part), ...(!Lay.ranges && part.out === "stable" ? { dims: [7, 9] } : {}) /* (0.21.0: an inn's stable is narrower now; a fort's keeps its size) */, ...(Lay.ranges ? { door: { keepSide: otherSide, farSide: wallSide, gate: "n", crossIn: "n", crossOut: "s" }[part.side], ...(part.dims ? { dims: part.dims } : {}), ...(part.out === "smithy" ? { windows: 0, doorEnd: "s" } : {}), ...(part.out === "stable" ? { courtDoor: true } : {}) } : colOf(part) && big ? { door: colOf(part) === "A" ? otherSide : wallSide } : {}) });
      if (big) for (const r of sh.floors[0].rooms) Object.defineProperty(r, "blind", { value: [...blindOf(part), ...gapFaces(part)], enumerable: false, configurable: true });
      /* 0.16.0 (Fable review 72: the barracks had no window: its one, in the middle, met the door): one each side of the door */
      if (part.out === "barracks" && Lay.ranges && !sh.floors[0].openings.some(o => o.kind === "window")) { const f = sh.floors[0], r = f.rooms[0], d = f.openings.find(o => o.kind === "door"), l = d.a[1];
        if (d.a[1] === d.b[1]) for (const t of [r.x + 1, r.x + r.w - 2]) if (Math.abs(t - Math.min(d.a[0], d.b[0])) > 1) f.openings.push({ kind: "window", ...unitOp("h", l, t) }); }
      /* 0.16.0: a stable over 6 wide on one row of posts behind the horses; hay at the end away from the smithy it stands against */
      if (part.out === "stable") { setPosts(sh, { back: blindOf(part)[0], label: "a stout oak post, holding up the stable's roof beams" });
        const col = parts.filter(p => p.side && p.side === part.side && p.ward === part.ward), i = col.indexOf(part), hot = p => p?.out === "smithy", end = hot(col[i - 1]) ? "n" : hot(col[i + 1]) ? "s" : null;
        if (end) for (const r of sh.floors[0].rooms) Object.defineProperty(r, "fires", { value: end, enumerable: false, configurable: true }); }
      /* (castles part 4, slice B, Fable B-5: a range's back is its curtain face; a stable's stalls stand in one row along it, furnish.mjs) */
      if (Lay.ranges) for (const r of sh.floors[0].rooms) Object.defineProperty(r, "back", { value: blindOf(part)[0], enumerable: false, configurable: true });
      built[part.id] = carryChimneys(furnish({ ...sh, id: `out-${part.out}-${part.size}-${brief.means}`, brief: { kind: part.out, means: brief.means, site: "castle" } }, { seed: brief.seed + i * 101 })); }
    /* a tower built as the keep is called the keep in its rooms' and pieces' words ("the keep's store", "the keep's stone chimney") */
    if (part.at === "keep") for (const f of built[part.id].floors) for (const x of [...f.rooms, ...f.pieces, ...(f.openings ?? [])]) if (typeof x.label === "string") x.label = x.label.replace(/\btower's\b/g, "keep's").replace(/\bthe tower\b/g, "the keep");
  }
  /* castles part 4, slice A: the keep in a hall wall corner keeps its front door at the hall's end of its court face: mirrored with the layout */
  if (Lay.ranges && mirror) { const kp = parts.find(p => p.at === "keep"), kb = boxOf2(built[kp.id].floors.find(f => f.id === "ground"));
    built[kp.id] = { ...built[kp.id], ...mirrorShell(built[kp.id], 2 * kb.x + kb.w) }; }
  /* (castles part 4, slice F: a keep castle's keep stands free of the curtain, so its watch room has no door out onto the walk) */
  if (family === "keep") { const kp = parts.find(p => p.at === "keep"); built[kp.id] = { ...built[kp.id], floors: built[kp.id].floors.map(f => ({ ...f, openings: (f.openings ?? []).filter(o => !o.walk) })) }; }
  /* (castles part 4, slice I, ledger round 38: a range keep's sleeping rooms get back the windows its blind faces and its court stacks took) */
  /* (castles part 4, slice J, ledger L39-3: a keep castle's keep stands free, its lane open all round, so it is blind on no face (`blindOf`):
     its windows and fires go where the keep's own rule puts them, and a sleeping room still left without takes a court window on any face) */
  if (Lay.ranges) keepLights(built[parts.find(p => p.at === "keep").id], wallSide, family === "keep" ? ["s", "n", "w", "e"] : null, true);
  /* (and its hall range's chamber, blind on the curtain and the side curtain, takes a court window if it has none: slice J, the critic's
     R-sleep-window found it once its label no longer named the hall) */
  if (family === "keep") keepLights(built[parts.find(p => p.kind === "hall").id], wallSide, ["s"]);
  /* (0.16.0, Fable review 74: a hall's walls are too thin for a closet, so its chamber has a boxed stool instead) */
  for (const f of built[parts.find(p => p.kind === "hall")?.id]?.floors ?? []) for (const q of f.pieces) if (q.kind === "garderobe") Object.assign(q, CLOSE_STOOL);
  if (family === "keep") for (const f of built[parts.find(p => p.kind === "hall").id].floors) mendBare(f, f.rooms, f.pieces);
  /* 0.16.0: the keep in its ring of solid stone, on every face and level (its upper storeys stand above the walk, so their wall comes up from
     the ground, against the curtain too) */
  /* (a range keep's garderobes drop down a free face: never against the curtain behind it, nor down the side the hall range stands against; a free keep's not before the hall's doors behind it, nor any on the front) */
  { const kp = parts.find(p => p.at === "keep"), T = WALLS.keep[brief.size], R0 = boxOf2(built[kp.id].floors.find(f => f.id === "ground")), hallP = parts.find(p => p.kind === "hall"), hallH = hallP ? boxOf2(built[hallP.id].floors.find(f => f.id === "ground")).h : 0, toHall = otherSide, fd = lineX(built[kp.id].floors.find(f => f.id === "ground").openings.find(o => o.front && o.kind === "door"));
    /* (and never within four squares of the keep's own well, and better six, Fable review 75) */
    const wl = built[kp.id].floors.find(f => f.id === "ground").pieces.find(q => q.kind === "wellhead"), foul = (d, t) => { if (!wl) return 0; const [x, y] = d === "n" ? [t, R0.y - 1] : d === "s" ? [t, R0.y + R0.h] : d === "w" ? [R0.x - 1, t] : [R0.x + R0.w, t]; const far = Math.hypot(x + 0.5 - wl.x - wl.w / 2, y + 0.5 - wl.y - wl.h / 2); return far < 4 ? 100 : Math.max(0, 6 - far) * 2; };
    const drop = (d, t) => foul(d, t) + (d === "s" ? (fd != null && Math.abs(t - fd) < 4 ? 100 : 10) : family === "keep" ? (d === "n" ? 10 : 0) : !Lay.ranges ? 0 : d === "n" || (d === toHall && t < R0.y - T + hallH) ? 100 : d !== toHall && t < R0.y - T + 8 ? 9 : 0);
    built[kp.id] = ringKeep(built[kp.id], T, { lock: !cells && big, pit: brief.size === "large", drop }); }
  const box = Object.fromEntries(parts.map(p => [p.id, boxOf2(built[p.id].floors.find(f => f.id === "ground"))]));
  /* 2. the ward: column A against one side wall, back to front (the fort's: the storehouse in the back corner, the stable by the gate,
     GAP between them); the back row against the back wall from column A's side, the keep with four squares to the other side wall;
     column B against that wall below the keep; open rows before the gate wall. The ward is as big as its parts need */
  const keepP = parts.find(p => p.at === "keep"), K = box[keepP.id], T = CURTAIN_T;
  const colW = list => Math.max(0, ...list.map(p => box[p.id].w)), cAW = colW(colA), cBW = colW(colB);
  const rowW = row.reduce((a, p) => a + box[p.id].w, 0) + (row.length - 1) * Lay.rowGap;
  let Wi = cAW + Lay.rowGap + rowW + Lay.keepSide;
  /* (a bigger castle: room between the columns for the gate, its stairs and their clearances) */
  if (Lay.wide) Wi = Math.max(Wi, 2 * (Math.max(cAW, cBW) + 2 + Lay.off + 9) + 2);
  /* the columns stacked from their tops, each building `colGap` below the last, none in the band kept for a mid-wall tower */
  /* castles part 2 (slice B): a bigger castle's column B stands from the front wall's open rows up, so its last building (the stable) is
     by the gate; at large the drill yard's slot (`DRILL_SLOT` squares, its lane's width) is kept above the stable */
  const listB = Lay.drill ? [...colB.slice(0, -1), { id: "drill", slot: DRILL_SLOT }, ...colB.slice(-1)] : colB, hOf = p => p.slot ?? box[p.id].h;
  const rowH = Math.max(...row.map(p => box[p.id].h)), topB = colB.length ? K.h + (Lay.wide ? Lay.keepGap : GAP) : 0;
  const bandOf = Hi => Lay.band ? { y0: Math.floor(Hi / 2) - Math.floor(Lay.band / 2), y1: Math.floor(Hi / 2) - Math.floor(Lay.band / 2) + Lay.band } : null;
  const stack = (list, y0, Hi) => { const band = bandOf(Hi), ys = []; let y = y0;
    for (const p of list) { const h = hOf(p); if (band && y < band.y1 && y + h > band.y0) y = band.y1; ys.push(y); y += h + Lay.colGap; }
    return { ys, end: list.length ? y - Lay.colGap : 0, band }; };
  const stackUp = (list, yEnd, Hi) => { const band = bandOf(Hi), ys = []; let y = yEnd;
    for (const p of [...list].reverse()) { let y0 = y - hOf(p); if (band && y0 < band.y1 && y > band.y0) y0 = band.y0 - hOf(p); ys.unshift(y0); y = y0 - Lay.colGap; }
    return { ys, top: ys.length ? ys[0] : Infinity }; };
  let Hi = Math.max(rowH, stack(colA, Lay.corner, 999).end, stack(listB, topB, 999).end) + Lay.front, sA, sB;
  for (;; Hi++) { sA = stack(colA, Lay.corner, Hi);
    if (Lay.wide) { sB = stackUp(listB, Hi - Lay.front, Hi); if (Math.max(rowH, sA.end) + Lay.front <= Hi && sB.top >= topB) break; }
    else { sB = stack(colB, topB, Hi); if (Math.max(rowH, sA.end, sB.end) + Lay.front <= Hi) break; } }
  /* 0.16.0: what the gate wall needs each side of the passage (unmirrored: `l` the keep's side, `r` the other): a corner tower and the square at
     its door, the wall stair and its bay or the gate range, the gatehouse's flank; a great castle's cross wall too: the mid-wall tower, the
     barracks and the inner gate tower on one side, the drill ground on the other. The gate stands in the middle, or as near it as these let it */
  const gateNeed = () => { const F = GATEHOUSE[brief.size].flank, end = TOWER_IN + 1, stair = end + 1 + Lay.off + 9 - 1, on = side => Math.max(0, ...parts.filter(p => p.side === side).map(p => box[p.id].w));
    /* (the wall stair's bay two squares off the corner tower: its open edge reached the tower's laid squares) */
    const l = Math.max(Lay.stair === "both" ? end + Lay.off + 9 : 0, end + (on("gate") ? 1 : 0) + F + on("gate"), Lay.wards ? MID_CLEAR + 12 + 2 : 0), r = Math.max(stair, Lay.wards ? MID_CLEAR + on("crossOut") + INNER_GATE.w - 3 : 0);
    return { l, r, w: l + 2 + r }; };
  /* castles part 4, slice A (real plans: ranges on the curtain, small inner wards): the medium ward is as wide as its walls need
     and as deep as the deeper side wall's ranges, each range against the curtain and its neighbours, `Lay.corner` clear of each corner tower */
  const R = Lay.ranges && !Lay.wards ? (() => { const on = side => parts.filter(p => p.side === side && p.at !== "keep"), len = list => list.reduce((a, p) => a + box[p.id].h, 0);
    const kS = on("keepSide"), fS = on("farSide"), hallP = on("hall")[0], gR = on("gate");
    /* (a building whose door is in its end, the chapel's west door and the stable's great doors, has a two-square gap before it, open to
       the court, when another range follows it along the wall) */
    const endDoor = p => p.kind === "temple" || p.out === "stable", gapAfter = (list, i) => endDoor(list[i]) && i < list.length - 1 ? 2 : 0;
    const hallD = box[hallP.id].h, ys = (list, y0) => { let y = y0; return list.map((p, i) => { const v = y; y += box[p.id].h + gapAfter(list, i); return v; }); };
    const run = list => list.reduce((a, p, i) => a + box[p.id].h + gapAfter(list, i), 0);
    /* castles part 4, slice B (Fable B-1): each side range starts `Lay.court` squares below the hall range's court face (the keep's on its
       side), so the keep's and the kitchen's doors, fires and chimneys stand on the court with two clear squares before them, never on a
       party wall; at the gate end a range stops one square short of the corner tower's ward square row (its door square, towerSpecs) */
    /* (castles part 4, slice F: a keep castle's chapel below the hall range's chamber block, as the service range below its kitchen) */
    /* (and its service range `Lay.kitchenCourt` squares further down, an open court before the kitchen for the well and the woodpile: the
       keep's lane takes the court's middle below the hall range) */
    const top = Lay.court ?? 0, kTop = (family === "keep" ? hallD : K.h) + top, fTop = hallD + top + (family === "keep" ? Lay.kitchenCourt : 0);
    /* castles part 4, slice E: a hall-side castle's chapel the court castle's two-square lane below the keep (one square left the keep's door and fire no clear court), and the keep's flank below it bare curtain for
       `Lay.bare` squares or more down to the barracks' row (the ward grown for it when the service flank is shorter) */
    const gD = Math.max(0, ...gR.map(p => box[p.id].h)), H0 = Math.max(kTop + run(kS) + gD + (family === "hallside" ? Lay.bare : kS.length && endDoor(kS.at(-1)) ? 2 : 1), fTop + run(fS) + TOWER_IN);
    /* castles part 4, slice F: a keep castle's keep stands free `Lay.lane` squares below the hall range, its middle in the ward's back half
       and the gatehouse's ward face `Lay.lane` squares and more past its front (the gate's court before its door) */
    const H = family === "keep" ? Math.max(H0, 2 * (hallD + Lay.lane) + K.h, hallD + Lay.lane + K.h + 1 + Lay.muster[1] + 3 + GATEHOUSE.medium.into)   /* (the muster ground lies between the keep's door and the gate) */ : H0;
    return { kS, fS, hallP, gR, W: Math.max(gateNeed().w, Lay.corner * 2 + (family === "keep" ? 0 : K.w) + box[hallP.id].w), H, hallD, kY: ys(kS, kTop), fY: ys(fS, fTop) }; })() : null;
  if (R) { Wi = R.W; Hi = R.H; }
  /* castles part 4, slice G (real great castles: two wards, every building against a wall, the open ground in the outer ward's middle): the
     inner ward deep enough for the keep's flank (the keep, two squares of court, the chapel and two clear squares before its end door) and
     the kitchen's (the hall range, the court, the bakehouse, two squares, the granary on the cross wall); the outer ward deep enough for
     each flank below the mid-wall tower's door (the drill yard's slot over the keep's flank, the barracks and two squares over the other),
     each flank's range a square short of the corner tower's row */
  const W2 = Lay.wards ? (() => { const on = (side, ward) => parts.filter(p => p.side === side && p.at !== "keep" && (ward == null || p.ward === ward));
    const hallP = on("hall")[0], hallD = box[hallP.id].h, top = Lay.court, endDoor = p => p.kind === "temple" || p.out === "stable";
    const gapAfter = (list, i) => endDoor(list[i]) && i < list.length - 1 ? 2 : 0, run = list => list.reduce((a, p, i) => a + box[p.id].h + gapAfter(list, i), 0);
    const ys = (list, y0) => { let y = y0; return list.map((p, i) => { const v = y; y += box[p.id].h + gapAfter(list, i); return v; }); };
    const kSi = on("keepSide", "in"), fSi = on("farSide", "in"), kSo = on("keepSide", "out"), fSo = on("farSide", "out"), cIn = on("crossIn"), cOut = on("crossOut");
    const kTop = K.h + top, fTop = hallD + top, gH = Math.max(0, ...cIn.map(p => box[p.id].h)), bH = Math.max(0, ...cOut.map(p => box[p.id].h));
    const Din = Math.max(Lay.inner, kTop + run(kSi) + (kSi.length && endDoor(kSi[kSi.length - 1]) ? 2 : 1), fTop + run(fSi) + 2 + gH);
    const oKTop = DRILL_SLOT + 1, oFTop = bH + 2, Dout = Math.max(Lay.outer, oKTop + run(kSo) + TOWER_IN, oFTop + run(fSo) + TOWER_IN);
    return { hallP, hallD, kSi, fSi, kSo, fSo, cIn, cOut, Din, Dout, W: Math.max(gateNeed().w, 2 * Lay.corner + K.w + box[hallP.id].w), H: Din + T + Dout,
      kYi: ys(kSi, kTop), fYi: ys(fSi, fTop), kYo: ys(kSo, oKTop), fYo: ys(fSo, oFTop) }; })() : null;
  if (W2) { Wi = W2.W; Hi = W2.H; }
  const X0 = Lay.open, Y0 = Lay.open, xi0 = X0 + T, yi0 = Y0 + T, xi1 = xi0 + Wi, yi1 = yi0 + Hi, X1 = xi1 + T, Y1 = yi1 + T;
  const cols = X1 + Lay.open, rows = Y1 + Math.max(Lay.open, big ? GATEHOUSE[brief.size].out + 5 : 0);
  /* (mirrored left to right by the layout number) */
  const mx = (x, w) => (mirror ? cols - x - w : x);
  const at = {};
  colA.forEach((p, i) => { at[p.id] = { x: mx(xi0, box[p.id].w), y: yi0 + sA.ys[i] }; });
  colB.forEach(p => { at[p.id] = { x: mx(xi1 - box[p.id].w, box[p.id].w), y: yi0 + sB.ys[listB.indexOf(p)] }; });
  /* (the drill yard's lane: five squares by twelve against column B's wall, its butts at the wall; paths kept off it and the pells' ground
     past its open end, sixteen squares from the wall) */
  const drillAt = Lay.drill ? sB.ys[listB.findIndex(p => p.slot)] : null;
  at[keepP.id] = { x: mx(xi1 - Lay.keepSide - K.w, K.w), y: yi0 };
  { let x = xi0 + cAW + Lay.rowGap; for (const p of row.filter(p => p !== keepP)) { at[p.id] = { x: mx(x, box[p.id].w), y: yi0 }; x += box[p.id].w + Lay.rowGap; } }
  /* the gate: two squares wide in the middle of the front wall (the bottom of the map, toward the approach) */
  /* (castles part 4, slice F, L36-1: a range castle's gate mirrored with the rest, so a mirrored layout is the exact image of its other
     mirror; on an odd ward the unmirrored gate sat a square nearer the west wall, and the wall stair's bay at its head reached the
     south-west tower's laid squares on the walk) */
  const gx = R || W2 ? mx(xi0 + Math.min(Math.max(Math.floor((Wi - 2) / 2), gateNeed().l), Wi - 2 - gateNeed().r), 2) : xi0 + Math.floor((Wi - 2) / 2);
  /* (the ranges, unmirrored: the keep in the hall wall's west corner, the hall beside it, the keep's side range down the west wall, the far
     side range down the east wall below the hall's kitchen end, the storehouse against the gate wall east of the gatehouse; then mirrored) */
  if (R) { at[keepP.id] = { x: mx(xi0 + Lay.corner, K.w), y: yi0 }; at[R.hallP.id] = { x: mx(xi0 + Lay.corner + K.w, box[R.hallP.id].w), y: yi0 };
    /* (castles part 4, slice F: a keep castle's hall range from corner to corner, the keep free below it: in the middle of the open court's
       width between the flank ranges, `Lay.lane` squares below the hall range) */
    if (family === "keep") { at[R.hallP.id] = { x: mx(xi0 + Lay.corner, box[R.hallP.id].w), y: yi0 };
      const wW = Math.max(0, ...R.kS.map(p => box[p.id].w)), wE = Math.max(0, ...R.fS.map(p => box[p.id].w)), x0 = xi0 + wW + Math.floor((Wi - wW - wE - K.w) / 2);
      at[keepP.id] = { x: mx(x0, K.w), y: yi0 + R.hallD + Lay.lane }; }
    R.kS.forEach((p, i) => { at[p.id] = { x: mx(xi0, box[p.id].w), y: yi0 + R.kY[i] }; });
    R.fS.forEach((p, i) => { at[p.id] = { x: mx(xi1 - box[p.id].w, box[p.id].w), y: yi0 + R.fY[i] }; });
    /* (the gate range on the keep's side of the gatehouse, against its flank) */
    for (const p of R.gR) at[p.id] = { x: mirror ? gx - GATEHOUSE.medium.flank + GATEHOUSE.medium.w : gx - GATEHOUSE.medium.flank - box[p.id].w, y: yi1 - box[p.id].h };
  }
  /* (castles part 4, slice G: the two wards, unmirrored: the keep in the far wall's west corner and the hall to the east corner; the chapel
     down the west curtain below the keep, the bakehouse down the east below the kitchen, the granary against the cross wall five squares from the east curtain; in the outer ward the barracks against the cross wall east of the inner gate, short of the mid-wall tower's door
     squares, the smithy and the stable down the east curtain, the storehouse and the kennels down the west below the drill yard) */
  const cy = W2 ? yi0 + W2.Din : null, oy0 = W2 ? cy + T : null;
  if (W2) { at[keepP.id] = { x: mx(xi0 + Lay.corner, K.w), y: yi0 }; at[W2.hallP.id] = { x: mx(xi0 + Lay.corner + K.w, box[W2.hallP.id].w), y: yi0 };
    W2.kSi.forEach((p, i) => { at[p.id] = { x: mx(xi0, box[p.id].w), y: yi0 + W2.kYi[i] }; });
    W2.fSi.forEach((p, i) => { at[p.id] = { x: mx(xi1 - box[p.id].w, box[p.id].w), y: yi0 + W2.fYi[i] }; });
    /* (the granary five squares off the side curtain, as the barracks, so the cross wall's faces by each mid-wall tower are bare: a tower set's
       master is painted once with what stands round it, cs-36) */
    for (const p of W2.cIn) at[p.id] = { x: mx(xi1 - MID_CLEAR - box[p.id].w, box[p.id].w), y: cy - box[p.id].h };
    for (const p of W2.cOut) at[p.id] = { x: mx(xi1 - MID_CLEAR - box[p.id].w, box[p.id].w), y: oy0 };
    W2.kSo.forEach((p, i) => { at[p.id] = { x: mx(xi0, box[p.id].w), y: oy0 + W2.kYo[i] }; });
    W2.fSo.forEach((p, i) => { at[p.id] = { x: mx(xi1 - box[p.id].w, box[p.id].w), y: oy0 + W2.fYo[i] }; }); }
  /* castles part 2 (slice C): a bigger castle's wall towers (the corners slice B kept, at large the middle of each side wall's band) and its
     gatehouse over the gate (its flanks either side of the passage, one or two squares out past the wall, two into the ward) */
  const GD = big ? GATEHOUSE[brief.size] : null, GH = GD ? { x: gx - GD.flank, y: yi1 - GD.into, w: GD.w, h: GD.h } : null;
  const tSpecs = big ? towerSpecs({ X0, Y0, X1, Y1, xi0, yi0, xi1, yi1, mid: W2 ? oy0 + 1 : Lay.band ? yi0 + bandOf(Hi).y0 + 1 : null }) : [];
  /* 3. each building set down; the floors joined level by level */
  const levels = {}, stairs = [], buildings = [], missed = [], skipped = [];
  for (const part of parts) {
    const b = built[part.id], bx = box[part.id], moved = moveInto(b, part.id, at[part.id].x - bx.x, at[part.id].y - bx.y);
    stairs.push(...moved.stairs);
    missed.push(...(b.furnished?.missed ?? []).map(m => `${m} (${part.id})`)); skipped.push(...(b.furnished?.skipped ?? []).map(m => `${m} (${part.id})`));
    for (const f of moved.floors) {
      const L = levels[f.id] ??= { id: f.id, name: LEVEL_NAMES[f.id] ?? FLOOR_NAMES[f.id] ?? f.name, ...(STOREY[f.id] ? { storey: STOREY[f.id] } : {}), elev: f.elev ?? ELEV[f.id], height: 10, outside: f.outside, rooms: [], walls: [], openings: [], pieces: [], lights: [], roofs: [] };
      L.rooms.push(...f.rooms); L.walls.push(...f.walls); L.openings.push(...f.openings); L.pieces.push(...f.pieces); L.lights.push(...f.lights); L.roofs.push(...(f.roofs ?? []));
    }
    const kindWords = part.kind ? `${b.kind.replace(/guard tower|watchtower/, "keep").replace(/^(plain stone |village |richly built )?temple/, (m, a) => `${a ?? ""}chapel`)}` : OUTBUILDINGS[part.out].words[brief.means];
    buildings.push({ id: part.id, type: part.kind ?? part.out, kind: kindWords, box: { ...at[part.id], w: bx.w, h: bx.h }, floors: b.floors.map(f => f.id), cls: b.cls ?? OUTBUILDINGS[part.out].cls, main: part === keepP, ...(part === keepP ? { wall: WALLS.keep[brief.size] } : {}) });
  }
  for (const id of ["upper", "top", "fourth"]) levels[id] ??= { id, name: LEVEL_NAMES[id], ...(STOREY[id] ? { storey: STOREY[id] } : {}), elev: ELEV[id], height: 10, outside: "below", rooms: [], walls: [], openings: [], pieces: [], lights: [], roofs: [] };
  levels.ground.outside = "yard"; if (levels.cellar && !cells) levels.cellar.name = "Pit";
  /* (castles part 4, slice H, ledger L37-2: the keep castle's hall range chamber is the steward's, at grand the guest's: its things say so) */
  for (const L of Object.values(levels)) for (const r of L.rooms.filter(r => r.kit === "lordchamber" && /^the (steward's|guest) chamber/.test(r.label ?? ""))) { const who = brief.means === "grand" ? "the guest's" : "the steward's";
    for (const q of L.pieces.filter(q => q.bld === r.bld && q.x >= r.x - 0.01 && q.y >= r.y - 0.01 && q.x + q.w <= r.x + r.w + 0.01 && q.y + q.h <= r.y + r.h + 0.01)) if (typeof q.label === "string") q.label = q.label.replace(/\bthe lord's\b/g, who); }
  /* 4. the curtain wall. Its stone is a room nobody enters (`solid`), on the ground and the storey above; the walk is its top */
  const ww = WALL_WORDS[brief.means];
  const solid = (id, R, label) => ({ id, purpose: "curtain", zone: "wall", solid: true, label, ...R, floor: "walltop" });
  const topWords = `the top of the curtain wall seen from above: a ${ww} wall walk ten feet wide, a crenellated parapet along its outer edge (the wall is solid stone below)`;
  const ring = [{ id: "n", R: { x: X0, y: Y0, w: X1 - X0, h: T } }, { id: "w", R: { x: X0, y: yi0, w: T, h: Hi } }, { id: "e", R: { x: xi1, y: yi0, w: T, h: Hi } }];
  const g = levels.ground, u = levels.upper, t = levels.top;
  const others = L => L.walls;   /* a building's own walls along the inner face stand in for the wall's face there */
  /* the ground: the ring, the front wall split by the gate passage */
  for (const s of ring) g.rooms.push(solid(`curtain-${s.id}`, s.R, topWords));
  const inner = { x: xi0, y: yi0, w: Wi, h: Hi }, outer = { x: X0, y: Y0, w: X1 - X0, h: Y1 - Y0 };
  /* castles part 2 (slice C): a bigger castle's front wall is whole here and cut below where its gatehouse and towers stand */
  if (big) { g.rooms.push(solid("curtain-s", { x: X0, y: yi1, w: X1 - X0, h: T }, topWords)); g.walls.push(...sides(outer, "curtain"), ...sides(inner, "curtain", others(g))); }
  else {
  g.rooms.push(solid("curtain-sw", { x: X0, y: yi1, w: gx - X0, h: T }, topWords), solid("curtain-se", { x: gx + 2, y: yi1, w: X1 - gx - 2, h: T }, topWords));
  g.rooms.push({ id: "gate", purpose: "gate", zone: "public", label: "the gate passage through the curtain wall, its oak drawbar upright in iron brackets by the leaves", x: gx, y: yi1, w: 2, h: T, floor: "stone" });
  const gWalls = [...sides(outer, "curtain"), ...sides(inner, "curtain", others(g)),
    { a: [gx, yi1], b: [gx, Y1], kind: "curtain" }, { a: [gx + 2, yi1], b: [gx + 2, Y1], kind: "curtain" }];
  g.walls.push(...gWalls);
  /* the gate's two leaves at the outer face, opening inward (place.mjs `foundryWalls`); an empty arch at the inner face */
  const leaf = brief.means === "humble" ? "a heavy timber gate leaf" : "an iron-bound oak gate leaf";
  /* (castles part 2, slice C: the brief's gate open or barred; shut, a fort is as it was) */
  const gs = brief.gate === "open" ? { open: true } : brief.gate === "barred" ? { locked: true } : {};
  for (const k of [0, 1]) g.openings.push({ kind: "door", a: [gx + k, Y1], b: [gx + k + 1, Y1], front: true, pair: "gate", label: "the fort's gateway through the curtain wall", leaf, ...gs });
  g.openings.push({ kind: "gap", a: [gx, yi1], b: [gx + 2, yi1], label: "the inner arch of the gate passage, open to the ward" });
  }
  /* the stair to the walk: two flights of stone steps against the front wall's inner face on the side away from the gate-side lean-to,
     GATE_CLEAR squares from the gate passage, the first to a landing a storey up, the second on to the walk */
  /* castles part 2 (slice B): a bigger castle's on column A's side (medium: the barracks'), or one each side of the gate (large), its foot
     `off` squares from the gate (clear of the gatehouse to come) */
  const gateP = R || W2 ? keepP : colA[colA.length - 1], away = (at[gateP.id].x + box[gateP.id].w / 2 < gx + 1) ? 1 : -1;
  /* (castles part 4, slice A: the medium stair on the gate wall on the side of the gatehouse away from the keep and the barracks, the storehouse's other side;
     slice J, L39-5: the words had the keep's side) */
  const sidesOfStair = R ? [mirror ? -1 : 1] : Lay.stair === "both" ? [-away, away] : Lay.stair === "A" ? [-away] : [away], c = yi1 - 1;
  const stairSpecs = sidesOfStair.map((s, i) => { const footX = s > 0 ? gx + 1 + Lay.off : gx - Lay.off, sfx = i ? `-${i + 1}` : "";
    return { s, footX, sfx, ids: i ? [`wall-stair-${2 * i + 1}`, `wall-stair-${2 * i + 2}`] : ["wall-stair-1", "wall-stair-2"], baseX: s > 0 ? footX + 4 : footX - 7, lx0: s > 0 ? footX + 1 : footX - 7, bx0: s > 0 ? footX + 5 : footX - 8 }; });
  const landings = [], bays = [];
  for (const { s, footX, sfx, ids, baseX, lx0, bx0 } of stairSpecs) {
    const fA = flight("h", c, s > 0 ? footX + 1 : footX - 3, s), fB = flight("h", c, s > 0 ? footX + 5 : footX - 7, s);
    const [aUp, aDown] = stairPieces(fA, ids[0], "ground", "upper", true), [bUp, bDown] = stairPieces(fB, ids[1], "upper", "top", true);
    aUp.label = "a flight of stone steps without a rail against the inner face of the curtain wall, going up to a landing"; aUp.outdoor = true;
    aDown.label = "the head of the stone steps up from the ward, against the wall"; bUp.label = "stone steps without a rail against the wall, going up from the landing to the wall walk";
    bDown.label = "the head of the stone steps down from the wall walk, against the wall";
    g.pieces.push(aUp); u.pieces.push(aDown, bUp); t.pieces.push(bDown);
    stairs.push({ id: ids[0], lower: "ground", upper: "upper", ...boxOf(fA) }, { id: ids[1], lower: "upper", upper: "top", ...boxOf(fB) });
    /* Fable review 20 (C1-4): the landing and the upper flight stand on a solid stone base against the wall, so nobody walks under them on the
       ground and the ground floor's picture shows the steps' stone there, as every level above does */
    const base = solid(`stair-base${sfx}`, { x: baseX, y: c, w: 4, h: 1 }, "the solid stone base of the steps against the wall, ten feet high: from above, its top is the stone landing and the upper flight of steps");
    g.rooms.push(base); g.walls.push(...sides(base, "outer", [], [{ o: "h", l: yi1, t0: baseX, t1: baseX + 4 }]));
    landings.push({ id: `landing${sfx}`, purpose: "landing", zone: "wall", label: `the stone landing of the steps against the wall, ten feet up, with no rail`, x: lx0, y: c, w: 7, h: 1, floor: "stone" });
    bays.push({ id: `walk-stair${sfx}`, purpose: "walk", zone: "wall", label: "the wall walk's bay at the head of the steps", x: bx0, y: c, w: 4, h: 1, floor: "stone" });
  }
  /* the upper storey: the wall solid all round (over the gate too); the landing a strip of stone against its face, edged where it drops */
  for (const s2 of ring) u.rooms.push(solid(`curtain-${s2.id}-up`, s2.R, topWords));
  u.rooms.push(solid("curtain-s-up", { x: X0, y: yi1, w: X1 - X0, h: T }, topWords), ...landings);
  u.walls.push(...sides(outer, "curtain"), ...sides(inner, "curtain", others(u)), ...landings.flatMap(landing => sides(landing, "edge", [], [{ o: "h", l: yi1, t0: landing.x, t1: landing.x + 7 }])));
  /* castles part 4, slice G: the great castle's cross wall from the west curtain to the east at the mid-wall towers' band (on their far
     side, so their doors open into the outer ward), as thick as the curtain and solid stone on the ground and the storey above, a walk along
     its top (0.10.0, ledger L37-3); in its middle on the main gate's line the inner gate, an arch two squares wide, its two leaves at its outer face, open to the inner
     ward at its inner face (open when the main gate is open, shut otherwise) */
  /* castles part 4, slice H (Fable, ledger L37-1: a gate through a defended wall has a tower over it): at comfortable and grand means the
     inner gate is a gate tower (`IG`) straddling the cross wall on the main gate's line, standing proud into the outer ward, two storeys: the passage
     through it, the guard room with the spiral on the barracks' side beyond a solid square of wall, the guard chamber over both; 0.16.0: all in
     its ring of solid stone, a square proud of the cross wall's inner face and four of its outer. The cross wall stops at its flanks. Humble keeps the arch */
  const IG = W2 && brief.means !== "humble" ? { x: mirror ? gx + 3 - INNER_GATE.w : gx - 1, y: cy - 1, w: INNER_GATE.w, h: INNER_GATE.h } : null;
  if (W2) { const cW = { x: xi0, y: cy, w: (IG ? IG.x : gx) - xi0, h: T }, cE = { x: IG ? IG.x + IG.w : gx + 2, y: cy, w: xi1 - (IG ? IG.x + IG.w : gx + 2), h: T }, cAll = { x: xi0, y: cy, w: Wi, h: T };
    const crossWords = `the top of the cross wall seen from above: a ${ww} wall ten feet thick and twenty feet high, parting the inner ward from the outer, a flagged walk along its top behind a parapet`;
    const ends = R2 => [{ o: "v", l: xi0, t0: cy, t1: cy + T }, { o: "v", l: xi1, t0: cy, t1: cy + T }, ...(IG ? [{ o: "v", l: IG.x, t0: cy, t1: cy + T }, { o: "v", l: IG.x + IG.w, t0: cy, t1: cy + T }] : [])].filter(e => e.l === R2.x || e.l === R2.x + R2.w);
    g.rooms.push(solid("cross-w", cW, crossWords), solid("cross-e", cE, crossWords));
    g.walls.push(...sides(cW, "curtain", others(g), ends(cW)), ...sides(cE, "curtain", others(g), ends(cE)));
    if (!IG) { g.rooms.push({ id: "inner-gate", purpose: "gate", zone: "public", label: "the inner gate's arch through the cross wall, from the outer ward into the inner ward", x: gx, y: cy, w: 2, h: T, floor: "stone" });
      g.walls.push({ a: [gx, cy], b: [gx + 2, cy], kind: "curtain" }, { a: [gx, cy + T], b: [gx + 2, cy + T], kind: "curtain" });
      const leaf = brief.means === "humble" ? "a heavy timber gate leaf" : "an iron-bound oak gate leaf";
      for (const k of [0, 1]) g.openings.push({ kind: "door", a: [gx + k, cy + T], b: [gx + k + 1, cy + T], pair: "inner-gate", label: "the inner gate's leaves, at the cross wall's outer face", leaf, ...(brief.gate === "open" ? { open: true } : {}) });
      g.openings.push({ kind: "gap", a: [gx, cy], b: [gx + 2, cy], label: "the inner gate's arch, open to the inner ward" });
      u.rooms.push(solid("cross-up", cAll, crossWords)); u.walls.push(...sides(cAll, "curtain", others(u), ends(cAll))); }
    else for (const [id, R2] of [["cross-up-w", { ...cW }], ["cross-up-e", { ...cE }]]) { u.rooms.push(solid(id, R2, crossWords)); u.walls.push(...sides(R2, "curtain", others(u), ends(R2))); } }
  /* the walk: the wall's top all round, a parapet on its outer edge and an edge where it drops into the ward (not where a building's own
     walls stand: the keep's parapet); the bay at the stair's head joins it */
  const walk = (id, R) => ({ id, purpose: "walk", zone: "wall", label: `the wall walk: ${ww} flags ten feet wide, a crenellated parapet along its outer edge, an open drop into the ward on its inner edge`, ...R, floor: "stone" });
  t.rooms.push(...ring.map(s2 => walk(`walk-${s2.id}`, s2.R)), walk("walk-s", { x: X0, y: yi1, w: X1 - X0, h: T }), ...bays);
  t.walls.push(...sides(outer, "parapet"), ...sides(inner, "edge", others(t), [...bays.map(bay => ({ o: "h", l: yi1, t0: bay.x, t1: bay.x + 4 })), ...(W2 ? [xi0, xi1].map(l => ({ o: "v", l, t0: cy, t1: cy + T })) : [])]), ...bays.flatMap(bay => sides(bay, "edge", [], [{ o: "h", l: yi1, t0: bay.x, t1: bay.x + 4 }])));
  /* the cross wall's walk (0.10.0, ledger L37-3), open to the curtain's at both ends: a parapet toward the outer ward, a drop on the inner
     side; it stops at the inner gate tower's roof, and at humble runs on over the arch */
  if (W2) for (const [i, R2] of (IG ? [{ x: xi0, w: IG.x - xi0 }, { x: IG.x + IG.w, w: xi1 - IG.x - IG.w }] : [{ x: xi0, w: Wi }]).entries()) {
    t.rooms.push({ ...walk(`walk-cross${i ? "-2" : ""}`, { x: R2.x, y: cy, w: R2.w, h: T }), label: `the walk on the cross wall: ${ww} flags ten feet wide, a crenellated parapet toward the outer ward, an open drop into the inner ward on its other edge` });
    t.walls.push({ a: [R2.x, cy], b: [R2.x + R2.w, cy], kind: "edge" }, { a: [R2.x, cy + T], b: [R2.x + R2.w, cy + T], kind: "parapet" });
    if (IG) { const l = i ? R2.x : R2.x + R2.w; t.walls.push({ a: [l, cy], b: [l, cy + T], kind: "edge" }); } }
  /* castles part 2 (slice C): the curtain cut where each tower and the gatehouse stand (its stone and faces on the ground and the storey
     above, its walk, parapet and edge on top: no walk square under a tower), then each work built, furnished alone and set in */
  if (big) {
    const boxes = [...tSpecs.map(s => s.ring), GH];
    for (const L of [g, u, t]) cutWorks(L, boxes);
    /* castles part 3: each tower set's master built and furnished once, at a seed of its set, means and condition alone; every other tower
       of the set is the furnished master laid through its transform about the tower's middle (`imageShell`), so the towers of a set are
       exact images of each other and share one painting (frame.mjs) */
    const masters = {};
    const towerOf = spec => { const M = masters[spec.master] ??= (() => { const ms = tSpecs.find(s => s.id === spec.master);
        return { box: ms.box, ...furnishWork(towerShell(ms, outer, brief), ms.box, `walltower-${ms.set}-${brief.means}`, "walltower", brief, towerSeed(ms.set, brief), { T: WALLS.walltower, the: "the wall tower" }) }; })();
      if (spec.id === spec.master) return { b: M.b, ox: M.ox, oy: M.oy };
      const cx = M.box.x - M.ox + TOWER_ROOM / 2, cy = M.box.y - M.oy + TOWER_ROOM / 2;
      return { b: imageShell(M.b, spec.m, cx, cy), ox: spec.box.x - (M.box.x - M.ox), oy: spec.box.y - (M.box.y - M.oy) }; };
    const works = [...tSpecs.map(spec => ({ id: spec.id, type: "walltower", box: spec.ring, wall: WALLS.walltower, spec })),
      { id: "gatehouse", type: "gatehouse", box: GH, wall: WALLS.gatehouse, ...gateRing(GH, brief.size, yi1), sh: gatehouseShell(shrink(GH, WALLS.gatehouse), gx, { size: brief.size, yi1, east: mirror }, brief) },
      ...(IG ? [{ id: "gatehouse-inner", type: "gatehouse", box: IG, wall: WALLS.innergate, ring: { T: WALLS.innergate, the: "the inner gate tower" }, sh: innerGateShell(shrink(IG, WALLS.innergate), gx, mirror, brief), fid: `gatetower-inner-${brief.means}`, kind: `inner gate tower of ${ww}` }] : [])];
    for (const [i, wk] of works.entries()) {
      const { b, ox, oy } = wk.spec ? towerOf(wk.spec) : furnishWork(wk.sh, shrink(wk.box, wk.wall), wk.fid ?? `${wk.type}-${brief.size}-${brief.means}`, wk.type, brief, brief.seed + 7001 + i * 31, wk.ring);
      const moved = moveInto(b, wk.id, ox, oy);
      stairs.push(...moved.stairs);
      missed.push(...(b.furnished?.missed ?? []).map(m => `${m} (${wk.id})`)); skipped.push(...(b.furnished?.skipped ?? []).map(m => `${m} (${wk.id})`));
      for (const f of moved.floors) { const L = levels[f.id]; L.rooms.push(...f.rooms); L.walls.push(...f.walls); L.openings.push(...f.openings); L.pieces.push(...f.pieces); L.lights.push(...f.lights); }
      buildings.push({ id: wk.id, type: wk.type, kind: wk.kind ?? `${wk.type === "walltower" ? "wall tower" : "gatehouse"} of ${ww}`, box: { ...wk.box }, floors: b.floors.map(f => f.id), cls: "strong", main: false, wall: wk.wall });
    }
  }
  /* 5. a building with no floor at a level shows there as its roof, a storey or two below */
  /* castles part 2 (slice A): the tower tops' level holds only the keep's roof. Fable review 24 (A1-1): everything else there is the wall
     walk's level seen a storey down, so the level is laid on that level's own finished painting (`on`: writer.mjs, as a site's upper floor
     is laid on the ground's), braziers, bell, bolts and the stair's head and all; no roof of its own is painted on it */
  const f4 = levels.fourth; f4.on = "top";
  for (const L of [u, t]) {
    for (const bd of buildings) if (!bd.floors.includes(L.id)) {
      const top = Math.max(...bd.floors.map(id => levels[id]?.elev ?? 0).filter(e => e < L.elev));
      /* castles part 3, run 2 (roofs from one sheet): the ridge along the roof's longer side (along x when square), by rule, never the painter's choice */
      /* (castles part 4, slice H: the inner gate tower's roof pitched and laid from the roof sheet as the ranges' are, so it asks no
         picture of its own: a flat top would be one more painting a castle) */
      if (bd.id === "gatehouse-inner") { L.roofs.push({ ...bd.box, label: "the roof of the inner gate tower", below: Math.max(1, Math.round((L.elev - top) / 10)), bld: bd.id, ridge: ridgeOf(bd.box), form: "gable" }); continue; }
      L.roofs.push({ ...bd.box, label: `the roof of the ${castlePartName(parts.find(p => p.id === bd.id))}`, below: Math.max(1, Math.round((L.elev - top) / 10)), bld: bd.id, ridge: ridgeOf(bd.box), form: "gable" });   /* (form: builder detail, slice 1; render.mjs models it) */
    }
    /* Fable review 20 (C1-1): the wall's top over the gate passage, framed on its own on the levels above, so their pictures show the walk
       running across it and not the ground floor's open passage */
    /* on the walk's own level the frame runs three squares either side, over the walk's braziers, bell and bolts by the gate, so they are painted */
    const wide = L === t ? 3 : 0;
    if (!big) L.roofs.push({ x: gx - wide, y: yi1, w: 2 + 2 * wide, h: T, label: wide ? `the wall walk over and beside the gate passage, its ${ww} flags running straight along the wall` : `the wall's top over the gate passage, its ${ww} flags running straight across from one side of the wall to the other`, below: 1, bld: "gate", flat: true, form: "flat" });
  }
  delete g.roofs;
  const place = { schema: 2, site: "castle", castle: { T, inner, outer, gate: GH ? { x: gx, y: GH.y, w: 2, h: GH.h } : { x: gx, y: yi1, w: 2, h: T }, ...(GH ? { gatehouse: { ...GH }, towers: tSpecs.map(s => ({ id: s.id, ...s.ring, set: s.set, master: s.master, m: s.m })) } : {}), stone: WALL_WORDS[brief.means] ?? WALL_WORDS.comfortable, ...(family === "keep" ? { family } : {}), ...(W2 ? { family, cross: { x: xi0, y: cy, w: Wi, h: T, gate: gx, ...(IG ? { tower: { ...IG } } : {}) }, wards: { inner: { x: xi0, y: yi0, w: Wi, h: W2.Din }, outer: { x: xi0, y: oy0, w: Wi, h: W2.Dout } },
    /* (a grand great castle's grass strip, three deep against the cross wall's inner face on the chapel's side, from the chapel's flank range
       to three squares short of the inner gate: the garden's) */
    ...(brief.means === "grand" ? { grass: (() => { const cw = Math.max(0, ...W2.kSi.map(p => box[p.id].w)), x0 = mirror ? gx + 2 + 3 : xi0 + cw, x1 = mirror ? xi1 - cw : gx - 3; return { x: x0, y: cy - 3, w: x1 - x0, h: 3 }; })() } : {}) } : {}), ...(family === "hallside" ? { family, strip: (() => { const c = at.chapel, cb = box.chapel, y0 = c.y + cb.h, y1 = yi1 - Math.max(0, ...R.gR.map(p => box[p.id].h));
    return { x: c.x === xi0 ? xi0 : xi1 - Lay.strip, y: y0, w: Lay.strip, h: y1 - y0 }; })() } : {}), leanTo: `the lean-tos' walls are ${{ humble: "timber", comfortable: "fieldstone", grand: "dressed stone" }[brief.means] ?? "fieldstone"}` }, id: `brief-castle-${brief.size}-${brief.means}-${brief.seed}`, name: words.name, kind: words.kind, condition: words.condition,
    cols, rows, brief, buildings, stairs, roofs: "sheet", yard: { ground: "grass", paths: [] }, floors: ["ground", "cellar", "upper", "top", "fourth"].filter(id => levels[id]).map(id => levels[id]), furnished: { seed: brief.seed, missed, skipped } };
  /* (Fable review 25, B1-2: the lane at the slot's top, the pells' row beside it at its bottom; the ground kept off paths runs two squares past
     the lane's open end, where the archers stand) */
  /* (castles part 4, slice G: the great castle's drill yard against the cross wall's outer face on the keep's side, the lane from past the
     mid-wall tower's door squares toward the inner gate, its butts at the tower's end; the pells' row below it) */
  /* (castles part 4, slice J, ledger L39-1: the ground runs from the mid-wall tower's door squares to one square short of the inner gate
     tower, or at humble of the inner gate's reserved approach (a square either side of the arch and one more on the far side); the lane
     whatever is left once the archers' two squares are kept, ten squares at every width so far) */
  if (W2) { const stop = mirror ? (IG ? IG.x + IG.w : gx + 3) + 1 : (IG ? IG.x : gx - 1) - 1, x0 = mirror ? stop : xi0 + MID_CLEAR, x1 = mirror ? xi1 - MID_CLEAR : stop, lw = x1 - x0 - 2;
    if (lw < 8) throw new Error(`The great castle's drill yard has no room for its lane (${lw} squares); try another layout number.`);
    place.castle.drill = { face: wallSide, lane: { x: mirror ? x1 - lw : x0, y: oy0, w: lw, h: DRILL_W }, ground: { x: x0, y: oy0, w: x1 - x0, h: DRILL_SLOT } }; }
  else if (drillAt != null) place.castle.drill = { face: otherSide, lane: { x: mx(xi1 - DRILL_LANE, DRILL_LANE), y: yi0 + drillAt, w: DRILL_LANE, h: DRILL_W }, ground: { x: mx(xi1 - DRILL_LANE - 2, DRILL_LANE + 2), y: yi0 + drillAt, w: DRILL_LANE + 2, h: DRILL_SLOT } };
  place.yard.paths = castlePaths(place);
  /* castles part 4, slice C (Fable C-2: a castle's court is trodden ground, not a lawn): a court castle's ground inside the curtain is beaten
     earth (`patches`, drawn under everything, render.mjs), cobbled before each building door and the gate's inner arch; the ward's paths are
     kept for the dressing to stand clear of, but not drawn there (`court`); outside the curtain the grass and the road as before */
  if (R || W2) { const P = place.yard.paths, inW = r => r.x >= xi0 && r.y >= yi0 && r.x + r.w <= xi1 && r.y + r.h <= yi1;
    for (const q of P) if (inW(q)) q.court = true;
    const boxes = buildings.map(b => b.box), aprons = [];
    const apron = (x, y, w, h) => { for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) {
      const sq = { x: xx, y: yy, w: 1, h: 1 }; if (inW(sq) && !boxes.some(b => overlap(sq, b)) && !g.rooms.some(r => r.solid && overlap(sq, r)) && !aprons.some(a => overlap(sq, a))) aprons.push({ ...sq, tex: "cobble" }); } };
    const works = new Set(buildings.filter(b => b.type === "walltower" || b.type === "gatehouse").map(b => b.id));
    for (const d of doorSquares(place).filter(d => !works.has(d.o.bld))) { const h = d.o.a[1] === d.o.b[1], [x, y] = d.sq;
      if (h) apron(x - 1, y < d.o.a[1] ? y - 1 : y, 3, 2); else apron(x < d.o.a[0] ? x - 1 : x, y - 1, 2, 3); }
    const G = place.castle.gate; apron(G.x - 1, G.y - 2, G.w + 2, 2);
    /* (castles part 4, slice G: cobbles through the inner gate and two squares either side of it) */
    if (W2) apron(gx - 1, (IG ? IG.y : cy) - 2, 4, (IG ? IG.h : T) + 4);
    /* (castles part 4, slice E: a hall-side castle's grass strip along its bare flank, the only grass inside the walls, under the cobbles) */
    place.yard.patches = [{ ...inner, tex: "earth" }, ...(place.castle.strip ? [{ ...place.castle.strip, tex: "grass" }] : []), ...(place.castle.grass ? [{ ...place.castle.grass, tex: "grass" }] : []), ...joinRows(aprons)]; }
  clearStacks(place);
  return place;
}
/** Unit squares (each { x, y, w: 1, h: 1, tex }) joined into runs along each row. */
function joinRows(sqs) {
  const out = [], by = new Map(); for (const q of sqs) (by.get(`${q.y}|${q.tex}`) ?? by.set(`${q.y}|${q.tex}`, []).get(`${q.y}|${q.tex}`)).push(q);
  for (const list of by.values()) { list.sort((a, b) => a.x - b.x); let cur = null;
    for (const q of list) { if (cur && q.x === cur.x + cur.w) cur.w++; else { cur = { ...q }; out.push(cur); } } }
  return out.sort((a, b) => a.y - b.y || a.x - b.x);
}

/** The squares just outside each building door in the ward, with the building. */
function doorSquares(place) {
  const g = place.floors[0], out = [], inRoom = (x, y) => g.rooms.some(r => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h);
  for (const o of g.openings.filter(o => o.kind === "door" && o.bld)) {
    const [x0, y0] = o.a, [x1, y1] = o.b, h = y0 === y1, cc = h ? [Math.min(x0, x1), y0] : [x0, Math.min(y0, y1)];
    const two = h ? [[cc[0], cc[1] - 1], [cc[0], cc[1]]] : [[cc[0] - 1, cc[1]], [cc[0], cc[1]]];
    const open = two.filter(q => !inRoom(q[0] + 0.5, q[1] + 0.5));
    if (open.length === 1) out.push({ o, sq: open[0] });
  }
  return out;
}
/** Dirt paths: the approach road from the map's bottom edge to the gate, through the passage, and from the gate's inner arch to every
    building's door by the shortest way round the buildings (never along a wall it doesn't lead to, never under the wall stair). Runs of
    one square high. */
export function castlePaths(place) {
  const { cols, rows } = place, k = (x, y) => `${x},${y}`, G = place.castle.gate, g = place.floors[0];
  const inB = (x, y) => place.buildings.some(b => x >= b.box.x && x < b.box.x + b.box.w && y >= b.box.y && y < b.box.y + b.box.h);
  const nearB = (x, y, except) => place.buildings.some(b => b.id !== except && x >= b.box.x - 1 && x < b.box.x + b.box.w + 1 && y >= b.box.y - 1 && y < b.box.y + b.box.h + 1);
  const I = place.castle.inner, X = place.castle.cross, inWard = (x, y) => x >= I.x && x < I.x + I.w && y >= I.y && y < I.y + I.h && !(X && y >= X.y && y < X.y + X.h && (x < X.gate || x >= X.gate + 2));
  /* (castles part 4, slice H: the paths run through the inner gate tower's passage and the square before each end of it) */
  const XT = X?.tower, pass = (x, y) => !!XT && x >= X.gate && x < X.gate + 2 && y >= XT.y - 1 && y <= XT.y + XT.h;
  const stairSq = new Set(); for (const r of g.rooms.filter(q => /^stair-base/.test(q.id))) for (let x = r.x; x < r.x + r.w; x++) stairSq.add(k(x, r.y));
  for (const p of g.pieces.filter(q => q.stair)) for (let x = Math.floor(p.x); x < p.x + p.w - 0.02; x++) stairSq.add(k(x, Math.floor(p.y)));
  const D = place.castle.drill?.ground; if (D) for (let y = D.y; y < D.y + D.h; y++) for (let x = D.x; x < D.x + D.w; x++) stairSq.add(k(x, y));
  const path = new Set();
  /* the road and the passage (castles part 2, slice C: through the gatehouse, from the square before its ward arch) */
  const GHo = place.castle.gatehouse, works = new Set(place.buildings.filter(b => b.type === "walltower" || b.type === "gatehouse").map(b => b.id));
  for (let y = GHo ? G.y - 1 : G.y; y < rows; y++) for (let x = G.x; x < G.x + G.w; x++) path.add(k(x, y));
  /* (a wall tower's door and the gatehouse's are by the wall, off the ward's paths) */
  for (const d of doorSquares(place).filter(d => !works.has(d.o.bld)).sort((a, b) => (b.o.front ? 1 : 0) - (a.o.front ? 1 : 0))) {
    if (d.o.pair && path.has(k(...d.sq))) continue;
    const prev = new Map([[k(...d.sq), null]]), q = [d.sq]; let end = null;
    while (q.length) {
      const [x, y] = q.shift();
      if (path.has(k(x, y))) { end = [x, y]; break; }
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const nx = x + dx, ny = y + dy, key = k(nx, ny); if (prev.has(key)) continue;
        if (!path.has(key) && (!inWard(nx, ny) || ((inB(nx, ny) || nearB(nx, ny, d.o.bld)) && !pass(nx, ny)) || stairSq.has(key))) continue;
        prev.set(key, [x, y]); q.push([nx, ny]);
      }
    }
    if (!end) continue;
    for (let cc = end; cc; cc = prev.get(k(...cc))) path.add(k(...cc));
  }
  const byRow = {}; for (const s of path) { const [x, y] = s.split(",").map(Number); (byRow[y] ??= []).push(x); }
  const runs = [];
  for (const [y, xs] of Object.entries(byRow)) { xs.sort((a, b) => a - b); let s0 = xs[0], px = xs[0];
    for (const x of [...xs.slice(1), Infinity]) { if (x === px + 1) { px = x; continue; } runs.push({ x: s0, y: +y, w: px - s0 + 1, h: 1 }); s0 = x; px = x; } }
  return runs;
}

/** Dresses the ward (the ground floor only): a well in the open ward, a trough and a muck heap by the stable, a pair of torches on posts
    inside the gate (lit when lived in). Each piece is kept clear of the buildings and a square round them, the wall and the square along
    its inner face, the paths, the stair and the squares before every door; a piece that fits nowhere is left out. */
export function dressCastle(place, land = null) {
  landFits(place, land);
  const g = place.floors[0], kept = place.lived ?? true, worn = (a, b) => (kept ? a : b), I = place.castle.inner, G = place.castle.gate;
  const framedGround = !!place.brief?.frames, rangesCastle0 = !!LAYOUT[place.brief?.size]?.ranges;   /* (castles part 3, run 3: the ground painted building by building, frame.mjs `framesOf`) */
  const boxes = place.buildings.map(b => b.box), doors = doorSquares(place).map(d => ({ x: d.sq[0] - 0.5, y: d.sq[1] - 0.5, w: 2, h: 2 }));
  /* castles part 2 (slice B): a bigger castle keeps ground out of the dressing: the muster ground, the drill yard's lane, the squares before
     the gate's ward face (the gatehouse to come) and the corners (its towers) */
  const Lay = LAYOUT[place.brief?.size] ?? LAYOUT.small, big = Lay !== LAYOUT.small, reserved = [];
  const fits = (r, m = 1, gate = false, court = false, own = null) => r.x >= I.x + m && r.y >= I.y + m && r.x + r.w <= I.x + I.w - m && r.y + r.h <= I.y + I.h - m && !boxes.some(b => overlap(r, b, b === own ? 0.05 : 0.6))
    && !place.yard.paths.some(p => !(court && p.court) && overlap(r, p, 0.1)) && !doors.some(d => overlap(r, d, 0)) && !g.pieces.some(p => overlap(r, p, 0.3))
    && g.pieces.every(p => useZones(p).every(z => !overlap(r, z, 0.05))) && useZones(r).every(z => !g.pieces.some(p => overlap(z, p, 0.05)))
    && reserved.every(z => (gate && z.gate) || (z.mid && r.kind === "privy") || !overlap(r, z, 0));
  if (big) dressBig(place, Lay, { g, I, G, boxes, doors, reserved, kept, worn });
  const put = (p, spots, court = false, own = null) => { for (const sp of spots) { const q = { ...p, x: r3(sp.x), y: r3(sp.y) }; if (fits(q, 1, false, court, own)) { g.pieces.push(q); return q; } } return null; };
  const grid = (w, h, cx, cy, R = 3) => { const out = []; for (let dy = -R; dy <= R; dy += 0.5) for (let dx = -R; dx <= R; dx += 0.5) out.push({ x: cx + dx - w / 2, y: cy + dy - h / 2, d: Math.hypot(dx, dy) }); return out.sort((a, b) => a.d - b.d); };
  /* the well: in the open ward, nearest its middle (between the buildings and the gate) */
  /* Fable review 20 (C1-13): off the line from the gate to the keep, a few squares to the side away from the wall stair */
  const sx0 = place.stairs.find(q => q.id === "wall-stair-1")?.x ?? 0, gcx = G.x + G.w / 2, away = sx0 > gcx ? -1 : 1;
  const cx = gcx + away * Math.min(3, I.w / 4), cy = I.y + I.h * 0.62;
  /* castles part 2 (slice B): a bigger castle's well three squares or more off the line from the gate's arch to the keep's door, beside its
     middle, on the side away from the stable, out of the muster ground */
  const wellSpots = () => { const kd = doorSquares(place).find(d => d.o.bld === "keep" && d.o.front) ?? doorSquares(place).find(d => d.o.bld === "keep");
    const ax = gcx, ay = G.y, bx = kd ? kd.sq[0] + 0.5 : gcx, by = kd ? kd.sq[1] + 0.5 : I.y + I.h / 2, L = Math.hypot(bx - ax, by - ay) || 1;
    /* (on the side away from the stable and its muck heap: it stood beside them, the heap two squares from the well) */
    const stb = place.buildings.find(b => b.id === "stable")?.box, off = stb ? (stb.x + stb.w / 2 < gcx ? 1 : -1) : away;
    let nx = -(by - ay) / L, ny = (bx - ax) / L; if (Math.sign(nx || 1) !== off) { nx = -nx; ny = -ny; }
    const segD = (x, y) => { const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / (L * L))); return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)); };
    /* castles part 4, slice C (Fable C-4; real plans: the well near the kitchen or the hall): a court castle's well in the court before the
       kitchen's end of the hall range, so the bare curtain by the barracks is left for the privy */
    const kr = LAYOUT[place.brief?.size]?.ranges && g.rooms.find(r => r.bld === "hall" && r.purpose === "kitchen");
    const c0 = kr ? [kr.x + kr.w / 2, kr.y + kr.h + 4] : [(ax + bx) / 2 + 4 * nx, (ay + by) / 2 + 4 * ny];
    return grid(1.4, 1.4, c0[0], c0[1], 10).filter(sp => segD(sp.x + 0.7, sp.y + 0.7) >= 3 + 0.7); };
  put({ id: "yard-well", kind: "well", label: big ? worn("the castle's stone well with a wooden winch and a bucket", "the castle's old stone well, its winch rotted away") : worn("the fort's stone well with a wooden winch and a bucket", "the fort's old stone well, its winch rotted away"), w: 1.4, h: 1.4, z: 3, color: "#8a847a" }, big ? wellSpots() : grid(1.4, 1.4, cx, cy, 6));
  const st = place.buildings.find(b => b.id === "stable")?.box;
  if (st) {
    const side = st.x + st.w / 2 < cx ? 1 : -1, sx = side > 0 ? st.x + st.w + 1.1 : st.x - 1.1;
    /* Fable review 22 (C3-4): whole inside the stable's own frame (SITE_MARGIN round it), or the join cut it and the painting lost it; beside
       the stable first, else along its front clear of the doors */
    const trough = { id: "yard-stable-trough", kind: "trough", label: worn("a long stone water trough brimming with water, standing on the ground in front of the stable", "a dry, cracked stone trough standing on the ground in front of the stable"), z: 2, color: "#6f6a62" };
    /* castles part 3, run 3 (ledger L28-2: the first paid fort's trough stood in the fading part of the frame's margin and was lost): along
       the stable's side it stands within the frame's solid zone (SOLID_IN inside its margin; frame.mjs grows the frame outward round it),
       and FACE_SOLID or more inside the curtain's inner face, where a building's painting is laid no further */
    const M = SITE_MARGIN - 0.02, inFrame = (sp, w, h) => sp.x >= st.x - M && sp.x + w <= st.x + st.w + M && sp.y >= st.y - M && sp.y + h <= st.y + st.h + M;
    const along = SITE_MARGIN - SOLID_IN, solid = (sp, w, h) => !framedGround || ((w < h ? sp.y >= st.y - along && sp.y + h <= st.y + st.h + along : sp.x >= st.x - along && sp.x + w <= st.x + st.w + along)
      && sp.x >= I.x + FACE_SOLID && sp.y >= I.y + FACE_SOLID && sp.x + w <= I.x + I.w - FACE_SOLID && sp.y + h <= I.y + I.h - FACE_SOLID);
    const beside = x => grid(0.8, 1.8, x, st.y + st.h - 2.5, 2.5).filter(sp => inFrame(sp, 0.8, 1.8)), front = (mxs, R = 1) => mxs.flatMap(mx => grid(1.8, 0.8, mx, st.y + st.h + 1, R)).filter(sp => inFrame(sp, 1.8, 0.8) || (R > 1 && sp.y + 0.8 <= st.y + st.h + M + 1));
    const near = [st.x + 1.4, st.x + st.w - 1.4], all = Array.from({ length: 2 * st.w - 3 }, (_, i) => st.x + 1.5 + i / 2), other = side > 0 ? st.x - 1.1 : st.x + st.w + 1.1;
    /* (beside the stable, before it near a corner, anywhere along its front and up to a square further out (its frame grows round it), beside
       its other side; where none is solid, where it stood) */
    const V = { ...trough, w: 0.8, h: 1.8 }, H = { ...trough, w: 1.8, h: 0.8 };
    /* (never in the three squares before the stable's doors, the critic's R-doors-clear) */
    const before = g.openings.filter(o => o.bld === "stable" && o.kind === "door").map(o => { const v = o.a[0] === o.b[0], lo = v ? Math.min(o.a[1], o.b[1]) : Math.min(o.a[0], o.b[0]), len = v ? Math.abs(o.a[1] - o.b[1]) : Math.abs(o.a[0] - o.b[0]);
      const d = v ? (Math.abs(o.a[0] - st.x) < 0.01 ? -1 : 1) : (Math.abs(o.a[1] - st.y) < 0.01 ? -1 : 1);
      return v ? { x: d < 0 ? o.a[0] - 3 : o.a[0], y: lo, w: 3, h: len } : { x: lo, y: d < 0 ? o.a[1] - 3 : o.a[1], w: len, h: 3 }; });
    const clearDoors = (sp, w, h) => before.every(z => !overlap({ x: sp.x, y: sp.y, w, h }, z, -0.05));
    /* castles part 4, slice E (Fable E-3, ledger L35-3: one court castle had no trough, its every spot on the court's undrawn way): a court
       castle's trough within two squares of a stable door, off the cobbles, along the door's wall, in the stable frame's solid zone (slice F,
       L36-2: or else whole in the ground's painting, clear of every frame's lay, the one-owner rule) */
    const cblT = (place.yard.patches ?? []).filter(q => q.tex === "cobble"), stD = g.openings.filter(o => o.bld === "stable" && o.kind === "door").map(o => ({ x: Math.min(o.a[0], o.b[0]), y: Math.min(o.a[1], o.b[1]), w: Math.abs(o.a[0] - o.b[0]), h: Math.abs(o.a[1] - o.b[1]) }));
    const gapT = (p, q) => Math.hypot(Math.max(0, q.x - p.x - p.w, p.x - q.x - q.w), Math.max(0, q.y - p.y - p.h, p.y - q.y - q.h));
    const byDoor = T => stD.flatMap(d => { const along = d.w === 0 ? T.h > T.w : T.w > T.h; if (!along) return [];
      const out = []; for (let k = -45; k <= 45; k++) { const t = k / 10; for (const off of [0.6, 1.1, 1.6]) out.push(d.w === 0 ? { x: Math.abs(d.x - st.x) < 0.01 ? d.x - off - T.w : d.x + off, y: d.y + d.h / 2 - T.h / 2 + t, d: Math.abs(t) + off / 10 } : { x: d.x + d.w / 2 - T.w / 2 + t, y: Math.abs(d.y - st.y) < 0.01 ? d.y - off - T.h : d.y + off, d: Math.abs(t) + off / 10 }); }
      return out.filter(sp => gapT({ ...sp, w: T.w, h: T.h }, d) <= 2 && place.buildings.every(b => b.id === "stable" || b.type === "walltower" || b.type === "gatehouse" || !overlap({ ...sp, w: T.w, h: T.h }, b.box, FRAME_REACH)) && !cblT.some(z => overlap({ ...sp, w: T.w, h: T.h }, z, -0.01)) && solid(sp, T.w, T.h) && clearDoors(sp, T.w, T.h)); }).sort((a, b) => a.d - b.d);
    (rangesCastle0 && (put(V, byDoor(V), true) || put(H, byDoor(H), true))) ||
    put(V, beside(sx).filter(sp => solid(sp, 0.8, 1.8))) || put(H, front(near).filter(sp => solid(sp, 1.8, 0.8))) || (framedGround && (put(H, front(all, 1.5).filter(sp => solid(sp, 1.8, 0.8) && clearDoors(sp, 1.8, 0.8))) || put(V, beside(other).filter(sp => solid(sp, 0.8, 1.8) && clearDoors(sp, 0.8, 1.8)))))
      || put(V, beside(sx)) || put(H, front(near));
    /* Fable review 21 (C2-4): the muck heap first in the open ground between the stable and the front wall, in its corner away from the doors,
       so that ground reads as the ward's (Google walled it into a stable yard when it was empty) */
    /* (the ground before each stable door, four squares out and a square past each side) */
    const stFront = g.openings.filter(o => o.bld === "stable" && o.kind === "door").map(o => { const v = o.a[0] === o.b[0], lo = v ? Math.min(o.a[1], o.b[1]) : Math.min(o.a[0], o.b[0]), len = v ? Math.abs(o.a[1] - o.b[1]) : Math.abs(o.a[0] - o.b[0]);
      const d = v ? (Math.abs(o.a[0] - st.x) < 0.01 ? -1 : 1) : (Math.abs(o.a[1] - st.y) < 0.01 ? -1 : 1);
      return v ? { x: d < 0 ? o.a[0] - 4 : o.a[0], y: lo - 1, w: 4, h: len + 2 } : { x: lo - 1, y: d < 0 ? o.a[1] - 4 : o.a[1], w: len + 2, h: 4 }; });
    const stDoors = g.openings.filter(o => o.bld === "stable" && o.kind === "door").map(o => ({ x: Math.min(o.a[0], o.b[0]), y: Math.min(o.a[1], o.b[1]), w: Math.abs(o.a[0] - o.b[0]) || 0.01, h: (Math.abs(o.a[1] - o.b[1]) || 0) + 8 }));
    /* castles part 2 (slice B): a bigger castle's muck heap along the whole front of the stable too, and six squares or more from the well
       (in the pictures one stood two squares from it) */
    const well0 = g.pieces.find(p => p.kind === "well"), farWell = sp => !big || !well0 || Math.hypot(sp.x + 0.8 - well0.x - 0.7, sp.y + 0.7 - well0.y - 0.7) >= 6;
    const muckFront = I.y + I.h - (st.y + st.h) >= 3 ? (big ? Array.from({ length: Math.max(1, st.w - 1) }, (_, i) => st.x + 1 + i) : [st.x + 1, st.x + st.w - 1]) : [];
    put({ id: "yard-stable-muck", kind: "muck", label: worn("a muck heap beside the stable", "an old, grassed-over muck heap beside the stable"), w: 1.6, h: 1.4, z: 1.5, color: "#5a4632" }, [...muckFront.flatMap(mx => grid(1.6, 1.4, mx, place.castle.strip ? st.y + st.h + 1.2 : I.y + I.h - 1.2, 1.5)).filter(sp => !stDoors.some(z => overlap({ x: sp.x, y: sp.y, w: 1.6, h: 1.4 }, z, 0.3))), ...grid(1.6, 1.4, sx + side * 0.6, st.y + 2, 2.5), ...(big ? Array.from({ length: st.h + 4 }, (_, i) => st.y - 2 + i).flatMap(y => grid(1.6, 1.4, sx + side * 0.6, y, 1)) : [])].filter(farWell)
      /* (castles part 4, slice F: a keep castle's heap never before the stable's doors, critic C06) */
      .filter(sp => place.castle.family !== "keep" || !stFront.some(z => overlap({ x: sp.x, y: sp.y, w: 1.6, h: 1.4 }, z, 0))));
  }
  if (!kept) { const gr = g.rooms.find(r => r.id === "gate"); if (gr) gr.label = "the gate passage through the curtain wall, its old drawbar lying rotted in the weeds by the leaves"; }   /* Fable review 21 (C2-16) */
  /* the torches: a post either side of the gate's inner arch, mirrored about the passage (Fable review 20, C1-13: one stood further out) */
  const torch = i => ({ id: `yard-gate-torch-${i}`, kind: "lanternpost", label: worn("a tall iron torch post just inside the gate, in the ward, its torch burning", "a rusted iron torch post just inside the gate, in the ward, its torch long burnt out"), w: 0.35, h: 0.35, z: 7, color: "#2e2e30", lit: kept });
  pair: for (const dy of [1.6, 1.2, 2, 2.5]) for (const dx of [0.85, 1.2, 1.6, 2]) {
    const a = { ...torch(1), x: r3(G.x - dx), y: r3(G.y - dy) }, b = { ...torch(2), x: r3(G.x + G.w + dx - 0.35), y: r3(G.y - dy) };
    if (!fits(a, 1, true)) continue; g.pieces.push(a); if (!fits(b, 1, true)) { g.pieces.pop(); continue; } g.pieces.push(b);
    if (kept) for (const q of [a, b]) g.lights.push({ kind: "lantern", fixture: q.id, x: r3(q.x + q.w / 2), y: r3(q.y + q.h / 2), bright: 20, dim: 40, color: "#ffb060" });
    break pair;
  }
  /* Fable review 20 (C1-2): the garrison's privy, a wooden garderobe hut against the curtain's inner face, in a back corner of the ward,
     six squares or more from the well and three from any window or door */
  const well = g.pieces.find(p => p.kind === "well");
  const wins = g.openings.filter(o => o.kind === "window").map(o => [(o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2]);
  const bk = big && place.buildings.find(b => b.id === "barracks")?.box;
  /* (0.16.0: by the barracks it may stand twelve feet from a door: the towers in real stone leave a narrower strip there) */
  const byBk = sp => !!bk && Math.hypot(Math.max(bk.x - sp.x - 1.2, 0, sp.x - bk.x - bk.w), Math.max(bk.y - sp.y - 1.2, 0, sp.y - bk.y - bk.h)) <= 6;
  const solids = g.rooms.filter(r => /^stair-base/.test(r.id));   /* 0.16.0: never on the stone of the wall stairs */
  const okPrivy = sp => !solids.some(r => overlap({ x: sp.x, y: sp.y, w: 1.2, h: 1.2 }, r, 0.3)) && (!well || Math.hypot(sp.x + 0.6 - well.x - 0.7, sp.y + 0.6 - well.y - 0.7) >= 6) && wins.every(([wx, wy]) => Math.hypot(sp.x + 0.6 - wx, sp.y + 0.6 - wy) >= 4)   /* Fable review 21 (C2-15): 3 or more from its nearest edge */
    && doors.every(d => Math.hypot(sp.x + 0.6 - d.x - 1, sp.y + 0.6 - d.y - 1) >= (byBk(sp) ? 2.4 : 3))
    /* castles part 4, slice C (Fable C-4): a court castle's privy six squares or more, edge to edge, from the well and the kitchen */
    && (!rangesCastle || [well, kitchenRoom].filter(Boolean).every(b => edgeGap({ x: sp.x, y: sp.y, w: 1.2, h: 1.2 }, b) >= PRIVY_GAP));
  const kitchenRoom = g.rooms.find(r => r.bld === "hall" && r.purpose === "kitchen"), rangesCastle = !!LAYOUT[place.brief?.size]?.ranges;
  const faceSpots = []; const m0 = 0.1;
  for (let x = I.x + m0; x + 1.2 <= I.x + I.w - m0; x += 0.5) faceSpots.push({ x, y: I.y + m0 });
  for (let y = I.y + m0; y + 1.2 <= I.y + I.h * 0.6; y += 0.5) faceSpots.push({ x: I.x + m0, y }, { x: I.x + I.w - 1.2 - m0, y });
  faceSpots.sort((a, b) => Math.min(a.x - I.x, I.x + I.w - a.x) + (a.y - I.y) - Math.min(b.x - I.x, I.x + I.w - b.x) - (b.y - I.y));
  /* castles part 2 (slice B): a bigger castle's ward privy against the curtain by the barracks (the design: "one ward privy by the
     barracks"), along either side wall or the front wall, nearest the barracks */
  if (bk) { faceSpots.length = 0; const gap = (sp) => Math.hypot(Math.max(bk.x - sp.x - 1.2, 0, sp.x - bk.x - bk.w), Math.max(bk.y - sp.y - 1.2, 0, sp.y - bk.y - bk.h));
    for (let y = I.y + m0; y + 1.2 <= I.y + I.h - m0; y += 0.5) faceSpots.push({ x: I.x + m0, y }, { x: I.x + I.w - 1.2 - m0, y });
    for (let x = I.x + m0; x + 1.2 <= I.x + I.w - m0; x += 0.5) faceSpots.push({ x, y: I.y + I.h - 1.2 - m0 });
    /* 0.16.0: against a wall tower's inner side too (the towers in real stone take the stretch of curtain beside the barracks) */
    for (const t of place.buildings) if (t.type === "walltower") for (let y = t.box.y + m0; y + 1.2 <= t.box.y + t.box.h; y += 0.5) faceSpots.push({ x: t.box.x - 1.2 - m0, y, own: t.box }, { x: t.box.x + t.box.w + m0, y, own: t.box });
    faceSpots.sort((a, b) => gap(a) - gap(b) || a.y - b.y || a.x - b.x);
    /* (castles part 4, slice G: a great castle's privy in its outer ward, the garrison's) */
    const OW = place.castle?.wards?.outer; if (OW) { const keep = faceSpots.filter(sp => sp.y >= OW.y && sp.y + 1.2 <= OW.y + OW.h); faceSpots.length = 0; faceSpots.push(...keep); }
    /* (castles part 4, slice E: a hall-side castle's privy in the corner of its bare stretch by the barracks, the strip's foot at the curtain) */
    const S = place.castle?.strip; if (S) { const cx0 = S.x === I.x ? I.x : I.x + I.w, at = sp => Math.hypot(sp.x + 0.6 - cx0, sp.y + 1.2 - S.y - S.h); faceSpots.sort((a, b) => at(a) - at(b)); } }
  /* (0.16.0: it says the wall it stands against, and the barracks only when it stands by them) */
  const huts = sp => { const where = `${sp.own ? "the wall tower" : "the curtain wall"}${byBk(sp) ? " by the barracks" : ""}`;
    return worn(`the garrison's wooden privy hut against ${where}, a crescent cut in its door`, `the garrison's rotted, leaning privy hut against ${where}`); };
  const privy = { id: "yard-privy", kind: "privy", w: 1.2, h: 1.2, z: 7, color: "#7a5636" };
  /* castles part 3, run 3 (ledger L28-2: the first paid fort's privy stood across the storehouse's and the stable's frames, and no painting
     held it whole): against the face, so never in a building's solid zone; on a ground painted building by building, first where no
     building's frame lays its painting (FRAME_REACH round its box), else where it was (frame.mjs then gives it to the ground painting and
     cuts the frames' lay round it) */
  const framedBox = place.buildings.filter(b => b.type !== "walltower" && b.type !== "gatehouse").map(b => b.box);
  const clearOf = sp => !framedGround || !framedBox.some(b => overlap({ x: sp.x, y: sp.y, w: 1.2, h: 1.2 }, b, FRAME_REACH));
  /* (0.16.0, Fable review 73: and six squares from the chapel's door where the ward has such a place, else as far as three) */
  const chapelDoor = g.openings.filter(o => o.bld === "chapel" && o.kind === "door").map(o => ({ x: Math.min(o.a[0], o.b[0]), y: Math.min(o.a[1], o.b[1]), w: Math.abs(o.a[0] - o.b[0]), h: Math.abs(o.a[1] - o.b[1]) }));
  const offChapel = d0 => sp => chapelDoor.every(d => edgeGap({ x: sp.x, y: sp.y, w: 1.2, h: 1.2 }, d) >= d0) && !place.buildings.some(b => b.type !== "walltower" && b.type !== "gatehouse" && b.box.y < sp.y + 1.2 && sp.y < b.box.y + b.box.h && Math.max(b.box.x - sp.x - 1.2, sp.x - b.box.x - b.box.w) < 2.5);   /* (nor in the lane between a building and the curtain) */
  const ok = faceSpots.filter(okPrivy), inTurn = list => [...list.filter(sp => clearOf(sp) && byBk(sp)), ...list.filter(sp => !clearOf(sp) && byBk(sp)), ...list.filter(clearOf), ...list.filter(sp => !clearOf(sp))];
  let placed = null;
  for (const sp of [...[PRIVY_GAP, 4, 3, 1.6].flatMap(d => inTurn(ok.filter(offChapel(d)))), ...inTurn(ok)]) { const q = { ...privy, label: huts(sp), x: r3(sp.x), y: r3(sp.y) }; if (fits(q, 0, false, false, sp.own)) { g.pieces.push(q); placed = q; break; } }
  /* castles part 4, slice D (Fable D-1, ledger L34-1: 12 of 72 court castles had none): a castle always has its privy. Failing every spot,
     the window distance relaxed to 2; failing that, a garderobe: a 1 by 1 privy in the corner of the bare curtain stretch nearest the
     barracks (where the stretch meets a building or a corner tower's square), still six squares from the well and the kitchen */
  if (!placed && rangesCastle) {
    const nearWin = (sp, s, d) => wins.every(([wx, wy]) => Math.hypot(sp.x + s / 2 - wx, sp.y + s / 2 - wy) >= d);
    const farWK = (sp, s) => [well, kitchenRoom].filter(Boolean).every(b => edgeGap({ x: sp.x, y: sp.y, w: s, h: s }, b) >= PRIVY_GAP);
    const ok2 = faceSpots.filter(sp => !solids.some(r => overlap({ x: sp.x, y: sp.y, w: 1.2, h: 1.2 }, r, 0.3)) && (!well || Math.hypot(sp.x + 0.6 - well.x - 0.7, sp.y + 0.6 - well.y - 0.7) >= 6) && nearWin(sp, 1.2, 2)
      && doors.every(d => Math.hypot(sp.x + 0.6 - d.x - 1, sp.y + 0.6 - d.y - 1) >= 3) && farWK(sp, 1.2));
    for (const sp of [...ok2.filter(clearOf), ...ok2.filter(sp => !clearOf(sp))]) { const q = { ...privy, label: huts(sp), x: r3(sp.x), y: r3(sp.y) }; if (fits(q, 0, false, false, sp.own)) { g.pieces.push(q); placed = q; break; } }
    if (!placed) {
      /* the bare stretches of the curtain's inner face: runs of face squares with no building on them */
      const sq = new Set(); for (const b of place.buildings) for (let y = b.box.y; y < b.box.y + b.box.h; y++) for (let x = b.box.x; x < b.box.x + b.box.w; x++) sq.add(`${x},${y}`);
      const corners = [];
      const run = (cells, inward) => { let s = null; cells.push(null); cells.forEach(c => { const bare = c && !sq.has(`${c[0]},${c[1]}`); if (bare && !s) s = [c, c]; else if (bare) s[1] = c; else if (s) { corners.push(s[0], s[1]); s = null; } }); };
      run(Array.from({ length: I.w }, (_, i) => [I.x + i, I.y])); run(Array.from({ length: I.w }, (_, i) => [I.x + i, I.y + I.h - 1]));
      run(Array.from({ length: I.h }, (_, i) => [I.x, I.y + i])); run(Array.from({ length: I.h }, (_, i) => [I.x + I.w - 1, I.y + i]));
      const bkd = place.buildings.find(b => b.id === "barracks")?.box, dB = c => bkd ? edgeGap({ x: c[0], y: c[1], w: 1, h: 1 }, bkd) : 0;
      const gar = { ...privy, label: worn("the garrison's garderobe, a little timber privy closet built into the corner against the curtain wall, a crescent cut in its door", "the garrison's rotted garderobe closet in the corner against the curtain wall"), w: 1, h: 1 };
      for (const c of [...new Map(corners.map(c => [`${c}`, c])).values()].sort((a, b) => dB(a) - dB(b))) {
        const q = { ...gar, x: c[0], y: c[1] };
        if (!farWK(q, 1) || !doors.every(d => !overlap(q, d, 0)) || place.yard.paths.some(pp => !pp.court && overlap(q, pp, 0.05)) || g.pieces.some(pp => overlap(q, pp, 0.05))) continue;
        g.pieces.push(q); placed = q; break;
      }
    }
  }
  /* castles part 3, run 5 (the owner's look, ledger L31-1: "it seems a bit sparse"): the working clutter of the ward's edges */
  /* (not on a small fort painted one picture a floor: its whole ground's words are at the bridge's 8,000 already, cs-3) */
  if (big || framedGround) dressWard(place, { g, I, G, boxes, doors, reserved, big, size: big ? place.brief.size : "small" });
  /* Fable review 20 (C1-10): the walk is kept ready: iron braziers either side of the gate, a crate of crossbow
     bolts, an alarm bell on its iron frame beside the walk over the gate */
  const t = place.floors.find(f => f.id === "top"), O = place.castle.outer, T = place.castle.T;
  /* castles part 2 (slice C): a bigger castle's walk pieces by the gate stand on its gatehouse (its shell's); a brazier on the walk beside
     each tower's door onto it, against the parapet (lit when lived in) */
  if (t && big) {
    const works = new Map(place.buildings.filter(b => b.type === "walltower" || b.type === "gatehouse").map(b => [b.id, b.box])), inR = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
    /* (castles part 3: numbered a tower at a time, so a tower's braziers are named the same in every castle: a piece's look is seeded by its id) */
    const nth = {};
    for (const o of t.openings.filter(o => o.walk && works.has(o.bld))) {
      const B = works.get(o.bld), h = o.a[1] === o.b[1], c = h ? Math.min(o.a[0], o.b[0]) : Math.min(o.a[1], o.b[1]);
      const [sx, sy] = (h ? [[c, o.a[1] - 1], [c, o.a[1]]] : [[o.a[0] - 1, c], [o.a[0], c]]).find(([x, y]) => !inR(B, x, y));
      const r = t.rooms.find(q => q.bld == null && q.purpose === "walk" && inR(q, sx, sy)); if (!r) continue;
      const pos = r.y === O.y ? { x: sx + 0.2, y: O.y + 0.1 } : r.y + r.h === O.y + O.h ? { x: sx + 0.2, y: O.y + O.h - 0.7 } : r.x === O.x ? { x: O.x + 0.1, y: sy + 0.2 } : r.x + r.w === O.x + O.w ? { x: O.x + O.w - 0.7, y: sy + 0.2 } : null;
      if (!pos) continue;
      const q = { id: `walk-brazier-${o.bld}-${(nth[o.bld] = (nth[o.bld] ?? 0) + 1)}`, kind: "brazier", label: worn("an iron brazier on the wall walk by the tower's door, burning", "a rusted iron brazier on the wall walk by the tower's door, cold and full of old ash"), x: r3(pos.x), y: r3(pos.y), w: 0.6, h: 0.6, z: 3, color: "#2e3033", lit: kept };
      if (t.pieces.some(p => overlap(q, p, 0.1))) continue;
      t.pieces.push(q); if (kept) t.lights.push({ kind: "brazier", fixture: q.id, x: r3(q.x + 0.3), y: r3(q.y + 0.3), bright: 20, dim: 40, color: "#ff9a40" });
    }
  }
  if (t && !big) {
    const bay = t.rooms.find(r => r.id === "walk-stair"), side = bay && bay.x > gcx ? 1 : -1;
    const add = (q, light) => { if (t.pieces.some(p => overlap(q, p, 0.2))) return; t.pieces.push(q); if (light && kept) t.lights.push({ kind: "brazier", fixture: q.id, x: r3(q.x + q.w / 2), y: r3(q.y + q.h / 2), bright: 20, dim: 40, color: "#ff9a40" }); };
    const braz = (id, x, y) => add({ id, kind: "brazier", label: worn("an iron brazier on the wall walk, burning", "a rusted iron brazier on the wall walk, cold and full of old ash"), x: r3(x), y: r3(y), w: 0.6, h: 0.6, z: 3, color: "#2e3033", lit: kept }, true);
    /* live 2026-12-18: the walk is painted only in the frame over the gate (castleShell), so everything on it stands there, by the gate */
    /* Fable review 21 (C2-8): against the parapet (the walk's outer edge), so a square along its inner edge stays clear past the gate */
    const yS = O.y + O.h - 0.75;
    braz("walk-brazier-1", G.x - 1.2, yS); braz("walk-brazier-2", G.x + G.w + 0.6, yS);
    add({ id: "walk-bolts", kind: "crate", label: worn("a lidded crate of crossbow bolts on the wall walk by the gate", "an empty, split crate on the wall walk"), x: r3(side > 0 ? G.x + G.w + 1.6 : G.x - 2.4), y: r3(yS + 0.05), w: 0.8, h: 0.6, z: 1.5, color: "#6b4e30" });
    add({ id: "walk-bell", kind: "alarmbell", label: worn("the fort's alarm bell, hung from a small iron frame on the wall walk beside the gate", "the fort's alarm bell, green with age, hung from a rusted iron frame on the wall walk beside the gate"), x: r3(side > 0 ? G.x - 2.2 : G.x + G.w + 1.6), y: r3(yS), w: 0.6, h: 0.6, z: 6, color: "#5a5048" });
  }
  /* tied to a spot (0.5.2's rule): the land's ground and season, and its trees outside the wall only (the ground before the wall is kept
     clear, as a fort's is, a square past the curtain; none on the road) */
  if (land) {
    const ground = groundOfLand(land, g), season = seasonOfLand(land.season, ground.main), O = place.castle.outer;
    const clear = { x: O.x - 1, y: O.y - 1, w: O.w + 2, h: O.h + 2 };
    const fitsTree = q => q.x >= 0.2 && q.y >= 0.2 && q.x + q.w <= place.cols - 0.2 && q.y + q.h <= place.rows - 0.2 && !overlap(q, clear, 0.05) && !place.buildings.some(b => overlap(q, b.box, 1))   /* (slice C: off the towers and the gatehouse) */
      && !place.yard.paths.some(p => overlap(q, p, 0.05)) && !g.pieces.some(p => overlap(q, p, 0.05));
    g.pieces.push(...landTrees(land, season, fitsTree));
    landSpot(place, land, ground, season);
  }
  return place;
}

/** Castles part 3, run 5 (the owner's look, 2026-12-20, ledger L31-1: "it seems a bit sparse. Is that what castles really look like?"): the
    working clutter of a ward, each thing against the wall of the building it serves or against the curtain beside it, never in the muster
    ground, the drill yard, a path, the squares before a door or the gate, nor in the open middle. A thing is a group laid along its wall
    (`u` along it, `v` out from it, long pieces parallel to it, in one row), tried at every half square along each wall it may stand by, in
    the order of its rule, and kept at the first spot where all of it fits; one that fits nowhere is left out. Ids `yard-ward-<thing>`, a
    thing's parts `yard-ward-<thing>~<part>`. Small fort: the kitchen garden and its water butt by the keep only. Medium and great: the
    kitchen garden and butt, the woodpile and block, the storehouse's barrels and crates, a cart, the stable's hay rick and hitching rail,
    the smithy's bars and charcoal (a grindstone and a quench trough only when it has none inside), the barracks' bench and weapon rack; great adds the paddock, a
    dovecote, a washing place, a hen coop with its run, sacks by the granary, faggots by the bakehouse and the hounds' trough. Humble: fewer
    barrels and beds, no dovecote; grand a second
    garden plot at medium (the great castle has one: slice J, L39-4); abandoned (and a ruin): no butt, block, rail, rack, grindstone, washing place or hens, the rest decayed. */
function dressWard(place, { g, I, G, boxes, doors, reserved, big, size }) {
  const cond = place.brief?.condition ?? "kept", means = place.brief?.means ?? "comfortable", dead = !(place.lived ?? true), worn = cond === "worn";
  const L = (k, w, a) => (dead ? a : worn ? w : k), great = size === "large", humble = means === "humble", grand = means === "grand";
  /* castles part 4, slice D (critic C35 on the court castle: its ward held 4 or 5 things, every wall beside a door crossed by a way no one sees): a court castle's ways are not drawn (slice C), so its things may stand on them; the squares before every door stay clear */
  const courtWays = !!LAYOUT[size]?.ranges;
  const B = id => place.buildings.find(b => b.id === id), wins = g.openings.filter(o => o.kind === "window");
  /* the squares before every building door, three deep and a square past each side (the critic's R-doors-clear, wider) */
  /* (0.16.0, Fable review 73: ten deep before a corner tower's door down the side of the ward, the one way to it past a kitchen's end) */
  const before = g.openings.filter(o => o.kind === "door" && o.bld).map(o => { const b = B(o.bld)?.box; if (!b) return null; const deep = B(o.bld).type === "walltower" && o.a[1] === o.b[1] ? 10 : 3, v = o.a[0] === o.b[0];
    const lo = v ? Math.min(o.a[1], o.b[1]) : Math.min(o.a[0], o.b[0]), len = v ? Math.abs(o.a[1] - o.b[1]) : Math.abs(o.a[0] - o.b[0]);
    const d = v ? (Math.abs(o.a[0] - b.x) < 0.01 ? -1 : 1) : (Math.abs(o.a[1] - b.y) < 0.01 ? -1 : 1);
    return v ? { x: d < 0 ? o.a[0] - 3 : o.a[0], y: lo - 1, w: 3, h: len + 2 } : { x: lo - 1, y: d < 0 ? o.a[1] - deep : o.a[1], w: len + 2, h: deep }; }).filter(Boolean);
  /* (the pieces standing outside every building: a building's own furniture behind its wall is no neighbour) */
  const within = (p, b) => p.x >= b.x - 0.01 && p.y >= b.y - 0.01 && p.x + p.w <= b.x + b.w + 0.01 && p.y + p.h <= b.y + b.h + 0.01;
  let looseN = -1, looseL = []; const loose = () => looseN === g.pieces.length ? looseL : (looseN = g.pieces.length, looseL = g.pieces.filter(p => !boxes.some(b => within(p, b))));
  const gateZone = { x: G.x - 3, y: G.y - 3, w: G.w + 6, h: 3 }, free = g.rooms.filter(r => r.bld == null && !/^cross-|^inner-gate$/.test(r.id) && r.x >= I.x - 0.01 && r.x + r.w <= I.x + I.w + 0.01 && r.y >= I.y - 0.01 && r.y + r.h <= I.y + I.h + 0.01);
  /* (a piece against its own building's wall may stand 0.1 off it; every other building keeps 0.6, as the well and trough do) */
  const fitsW = (r, own, m) => r.x >= I.x + m - 1e-6 && r.y >= I.y + m - 1e-6 && r.x + r.w <= I.x + I.w - m + 1e-6 && r.y + r.h <= I.y + I.h - m + 1e-6
    && place.buildings.every(b => !overlap(r, b.box, b.id === own ? 0.1 : 0.6)) && !place.yard.paths.some(p => !(courtWays && p.court) && overlap(r, p, 0.1))
    && !doors.some(d => overlap(r, d, 0)) && !before.some(z => overlap(r, z, -0.02)) && !overlap(r, gateZone, 0) && !free.some(q => overlap(r, q, 1))
    && !loose().some(p => overlap(r, p, 0.3)) && loose().every(p => useZones(p).every(z => !overlap(r, z, 0.05))) && useZones(r).every(z => !loose().some(p => overlap(z, p, 0.05)) && !boxes.some(b => overlap(z, b, 0)))
    && reserved.every(z => !overlap(r, z, 0));
  /* the walls a thing may stand against: a building's four sides (its ward faces) and the curtain's four inner faces; `c` the line, `dir`
     the way out into the ward, `lo`/`hi` the stretch along it */
  const sidesOf = b => { const id = place.buildings.find(q => q.box === b)?.id; return sidesBox(b).map(W => ({ ...W, own: id })); };
  const sidesBox = b => [{ ax: "y", c: b.y + b.h, dir: 1, lo: b.x, hi: b.x + b.w, own: b.id, s: "s" }, { ax: "y", c: b.y, dir: -1, lo: b.x, hi: b.x + b.w, own: b.id, s: "n" },
    { ax: "x", c: b.x + b.w, dir: 1, lo: b.y, hi: b.y + b.h, own: b.id, s: "e" }, { ax: "x", c: b.x, dir: -1, lo: b.y, hi: b.y + b.h, own: b.id, s: "w" }];
  const curtain = [{ ax: "y", c: I.y, dir: 1, lo: I.x, hi: I.x + I.w, s: "s" }, { ax: "y", c: I.y + I.h, dir: -1, lo: I.x, hi: I.x + I.w, s: "n" },
    { ax: "x", c: I.x, dir: 1, lo: I.y, hi: I.y + I.h, s: "e" }, { ax: "x", c: I.x + I.w, dir: -1, lo: I.y, hi: I.y + I.h, s: "w" }];
  /* (castles part 4, slice G: a great castle's cross wall, its inner face and its outer, is a wall to stand against as the curtain's are) */
  const XW = place.castle?.cross; if (XW) curtain.push({ ax: "y", c: XW.y, dir: -1, lo: I.x, hi: I.x + I.w, s: "n", cross: "in" }, { ax: "y", c: XW.y + XW.h, dir: 1, lo: I.x, hi: I.x + I.w, s: "s", cross: "out" });
  /* a part { u, v, w, h } (w along the wall, h out from it) at `t` along wall `W`, `gap` off it; `face` "out" turns to the ward */
  const at = (W, t, gap, q) => { const o = W.c + W.dir * (gap + q.v), x0 = W.ax === "y" ? t + q.u : (W.dir > 0 ? o : o - q.h), y0 = W.ax === "y" ? (W.dir > 0 ? o : o - q.h) : t + q.u;
    const { u, v, out, ...rest } = q; return { ...rest, x: r3(x0), y: r3(y0), w: W.ax === "y" ? q.w : q.h, h: W.ax === "y" ? q.h : q.w, ...(out ? { face: W.s } : {}) }; };
  const span = parts => Math.max(...parts.map(q => q.u + q.w));
  const bbox = ps => { const x = Math.min(...ps.map(p => p.x)), y = Math.min(...ps.map(p => p.y)); return { x, y, w: Math.max(...ps.map(p => p.x + p.w)) - x, h: Math.max(...ps.map(p => p.y + p.h)) - y }; };
  /* no stacked thing against a window of its wall */
  /* (0.16.0, and nothing tall on the squares before any slit, whoever's: the gatehouses' and keeps' new ones look along the ward) */
  const winSquares = wins.flatMap(openingSquares), slitFree = ps => ps.every(p => !kindOf(p).tall || !winSquares.some(q => overlap(p, q, 0)));
  const winFree = (W, ps) => !slitFree(ps) ? false : !W.own || wins.every(o => { const [mx, my] = [(o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2];
    if (W.ax === "y" ? Math.abs(my - W.c) > 0.01 : Math.abs(mx - W.c) > 0.01) return true; const Bx = bbox(ps);
    /* (the window's whole span and a fifth of a square either side) */
    const lo = W.ax === "y" ? Math.min(o.a[0], o.b[0]) : Math.min(o.a[1], o.b[1]), hi = W.ax === "y" ? Math.max(o.a[0], o.b[0]) : Math.max(o.a[1], o.b[1]);
    return W.ax === "y" ? hi < Bx.x - 0.2 || lo > Bx.x + Bx.w + 0.2 : hi < Bx.y - 0.2 || lo > Bx.y + Bx.h + 0.2; });
  const added = [];
  /* lays a thing: `walls` in order of preference, `near` a point it should stand nearest (or `far` one it should stand furthest from);
     `gap` off the wall; `zone` true keeps its whole box clear (a fenced plot: nothing inside) */
  const lay = (thing, parts, walls, opts = {}) => layOn(thing, parts, walls, opts) || (courtWays && opts.wide !== false && thing !== "cart" ? layWide(thing, parts, walls, opts) || (opts.free === false ? null : layFree(thing, parts, walls, opts)) : null);
  /* (and failing that, standing free in the court within three squares of its building, nearest where it was wanted, as the cart) */
  const layFree = (thing, parts, walls, opts) => { const own = walls.find(W => W.own)?.own, at0 = opts.near ?? (own ? mid(B(own).box) : null); if (!at0 || !own) return null;
    /* (castles part 4, slice E, Fable E-2: either way round, a long piece along the wall nearest it, never across it) */
    const ways = [{ ax: "y", c: 0, dir: 1, lo: 0, hi: 99, s: "s" }, { ax: "x", c: 0, dir: 1, lo: 0, hi: 99, s: "e" }].map(W => parts.map(q => at(W, 0, 0, q))), cbl = (place.yard.patches ?? []).filter(q => q.tex === "cobble"), spots = [];
    for (const base of ways) { const bb = bbox(base); for (let dy = -8; dy <= 8; dy += 0.25) for (let dx = -8; dx <= 8; dx += 0.25) spots.push({ base, dx: at0[0] + dx - bb.w / 2 - bb.x, dy: at0[1] + dy - bb.h / 2 - bb.y, s: Math.hypot(dx, dy) }); }
    spots.sort((a, b) => a.s - b.s);
    for (const { base, dx, dy } of spots) { const ps = base.map(q => ({ ...q, x: r3(q.x + dx), y: r3(q.y + dy) })), bx = bbox(ps);
      if (gapOf(bx, B(own).box) > 2.5 || ps.some(p => Math.min(...place.buildings.map(b => gapOf(p, b.box)), p.x - I.x, p.y - I.y, I.x + I.w - p.x - p.w, I.y + I.h - p.y - p.h) > 2.9) || cbl.some(z => overlap(bx, z, 0.1)) || !fitsW(bx, null, 0.5) || !slitFree(ps) || !hayOk(ps) || !alongOk(ps) || !(opts.ok ?? (() => true))(ps)) continue;
      const out = ps.map((p, i) => ({ id: parts.length > 1 ? `yard-ward-${thing}~${parts[i].part ?? i + 1}` : `yard-ward-${thing}`, ...p }));
      for (const p of out) delete p.part;
      g.pieces.push(...out); added.push(...out); return out; }
    return null; };
  /* castles part 4, slice D (critic C35: a court castle's ward held 4 or 5 things, the ranges' own court faces taken by their doors'
     squares): failing its own walls, a thing stands against any range's court face or the curtain within twelve squares of where it was
     wanted (its building's middle when it had no point) */
  /* (a long piece's long side to the wall nearest it, a building's side or the curtain's face; in a corner either: the critic's arrangement, cs-44) */
  const alongOk = ps => ps.every(q => { if (q.kind === "fence" || q.kind === "garden" || Math.max(q.w, q.h) < 1.5 * Math.min(q.w, q.h)) return true;
    const sep = (a0, a1, b0, b1) => Math.max(0, a0 - b1, b0 - a1);
    const ws = [...place.buildings.flatMap(({ box: b }) => [{ h: true, d: sep(q.y, q.y + q.h, b.y, b.y + b.h), o: sep(q.x, q.x + q.w, b.x, b.x + b.w) }, { h: false, d: sep(q.x, q.x + q.w, b.x, b.x + b.w), o: sep(q.y, q.y + q.h, b.y, b.y + b.h) }]),
      { h: true, d: q.y - I.y, o: 0 }, { h: true, d: I.y + I.h - q.y - q.h, o: 0 }, { h: false, d: q.x - I.x, o: 0 }, { h: false, d: I.x + I.w - q.x - q.w, o: 0 },
      /* (castles part 4, slice G: the cross wall's faces) */
      ...(XW ? [{ h: true, d: Math.abs(XW.y - q.y - q.h) < Math.abs(q.y - XW.y - XW.h) ? Math.abs(XW.y - q.y - q.h) : Math.abs(q.y - XW.y - XW.h), o: 0 }] : [])].filter(w => w.o === 0).sort((a, b) => a.d - b.d);
    return ws.filter(w => w.d <= ws[0].d + 0.5).some(w => w.h === q.w > q.h); });
  const forges = g.pieces.filter(q => q.kind === "forge"), hayOk = ps => ps.every(p => !/hay|straw/.test(`${p.kind} ${p.label ?? ""}`) || forges.every(f => gapOf(p, f) >= 3.5));
  const layWide = (thing, parts, walls, opts) => { const own = walls.find(W => W.own)?.own, at0 = opts.near ?? (own ? mid(B(own).box) : null); if (!at0) return null;
    return layOn(thing, parts, [...place.buildings.filter(b => b.type !== "walltower" && b.type !== "gatehouse").flatMap(b => sidesOf(b.box)), ...curtain], { ...opts, far: null, near: at0, max: 12, ok: ps => (opts.ok ?? (() => true))(ps) && hayOk(ps) }); };
  const layOn = (thing, parts, walls, { near = null, far = null, gap = 0.1, m = 0.1, windows = true, ok = () => true, max = Infinity } = {}) => {
    const len = span(parts), spots = [];
    walls.forEach((W, wi) => { for (let t = W.lo; t + len <= W.hi + 1e-6; t += 0.25) {
      const ps = parts.map(q => at(W, t, gap, q)), bx = bbox(ps), mx = bx.x + bx.w / 2, my = bx.y + bx.h / 2;
      const score = near ? Math.hypot(mx - near[0], my - near[1]) : far ? -Math.hypot(mx - far[0], my - far[1]) : 0;
      if (near && score > max) continue;
      spots.push({ W, wi, ps, bx, score }); } });
    /* (nearest first, whatever wall: the walls only break ties) */
    spots.sort((a, b) => a.score - b.score || a.wi - b.wi);
    for (const { W, ps, bx } of spots) {
      /* (the whole group's box kept clear: nothing inside a fenced plot, a square between it and anything else) */
      if (!fitsW(bx, W.own, m) || !ps.every(p => fitsW(p, W.own, m)) || (windows && !winFree(W, ps)) || !ok(ps)) continue;
      const out = ps.map((p, i) => ({ id: parts.length > 1 ? `yard-ward-${thing}~${parts[i].part ?? i + 1}` : `yard-ward-${thing}`, ...p }));
      for (const p of out) delete p.part;
      g.pieces.push(...out); added.push(...out); return out;
    }
    return null;
  };
  const mid = b => [b.x + b.w / 2, b.y + b.h / 2], gapOf = (p, q) => Math.hypot(Math.max(0, q.x - p.x - p.w, p.x - q.x - q.w), Math.max(0, q.y - p.y - p.h, p.y - q.y - q.h));
  const doorOf = (id, re) => { const os = g.openings.filter(o => o.kind === "door" && o.bld === id); const o = (re ? os.find(q => re.test(q.label ?? "")) : null) ?? os.find(q => q.front) ?? os[0]; return o ? [(o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2] : null; };
  const curtainBy = b => curtain.slice().sort((p, q) => Math.abs((p.ax === "y" ? b.y + b.h / 2 : b.x + b.w / 2) - p.c) - Math.abs((q.ax === "y" ? b.y + b.h / 2 : b.x + b.w / 2) - q.c));
  const sidesAll = sidesOf, sd0 = () => doorOf("store");

  /* 1. the kitchen garden (planted beds in a row inside a low wattle fence with a gap) and a water butt at the kitchen's corner */
  const kitchen = B("hall") ?? B("keep"), kd = kitchen && (doorOf(kitchen.id, /kitchen/) ?? doorOf(kitchen.id));
  if (kitchen) {
    const [PL, PD] = great ? [4, 3] : size === "medium" ? [3, 2] : [3, 2], beds = great ? (humble ? 3 : 4) : 3;
    const wallsK = [...sidesAll(kitchen.box), ...curtainBy(kitchen.box).slice(0, 2)];
    /* (against the kitchen's own wall or the curtain beside it, nearest its door; never in the door's squares) */
    const gardenAt = k => { const pl = (n) => { const bw = (PL - 0.3) / n - 0.25, parts = [];
        for (let i = 0; i < n; i++) parts.push({ part: `bed-${i + 1}`, u: r3(0.15 + i * (bw + 0.25)), v: 0.15, w: r3(bw), h: r3(PD - 0.45), kind: "garden", z: 0.3, color: "#5e4630",
          label: L("a planted bed of the castle's kitchen garden, cabbages, leeks and herbs in rows", "a bed of the kitchen garden, half gone to weeds", "a weed-choked bed of the old kitchen garden") });
        const fence = L("the kitchen garden's low wattle fence", "the kitchen garden's sagging wattle fence", "the kitchen garden's broken wattle fence"), half = r3((PL - 1) / 2);
        parts.push({ part: "fence-1", u: 0, v: r3(PD - 0.15), w: half, h: 0.15, kind: "fence", z: 1, color: "#7a5a3a", label: fence },
          { part: "fence-2", u: r3(half + 1), v: r3(PD - 0.15), w: half, h: 0.15, kind: "fence", z: 1, color: "#7a5a3a", label: fence },
          { part: "fence-3", u: 0, v: 0, w: 0.15, h: r3(PD - 0.15), kind: "fence", z: 1, color: "#7a5a3a", label: fence },
          { part: "fence-4", u: r3(PL - 0.15), v: 0, w: 0.15, h: r3(PD - 0.15), kind: "fence", z: 1, color: "#7a5a3a", label: fence });
        return parts; };
      /* castles part 4, slice D (Fable D-2, ledger L34-2: a fenced garden stood in the trodden court before the great hall's door): a court
         castle's garden on a bare curtain stretch beside the chapel or the barracks, never in the squares before the hall range's doors nor
         within two squares of the gate road; where no stretch fits, none */
      if (LAYOUT[size]?.ranges) {
        const hallDoors = g.openings.filter(o => o.kind === "door" && (o.bld === "hall" || o.bld === "keep")).map(o => ({ x: Math.min(o.a[0], o.b[0]) - 2, y: Math.max(o.a[1], o.b[1]), w: Math.abs(o.a[0] - o.b[0]) + 4, h: 5 }));
        const hb = B("hall")?.box, road = { x: G.x - 2, y: hb ? hb.y + hb.h : I.y, w: G.w + 4, h: G.y - (hb ? hb.y + hb.h : I.y) };
        const st0 = place.castle?.strip, onStrip = bx => !st0 || (bx.x >= st0.x - 0.01 && bx.y >= st0.y - 0.01 && bx.x + bx.w <= st0.x + st0.w + 0.01 && bx.y + bx.h <= st0.y + st0.h + 0.01);
        const clear = ps => { const bx = bbox(ps); return !hallDoors.some(z => overlap(bx, z, 0)) && !overlap(bx, road, 0) && onStrip(bx); };
        /* (castles part 4, slice F: a keep castle's garden in the open court before the kitchen end, against the curtain or a range, within
           twelve squares of the kitchen door (cs-43), else none: its chapel's flank is a long way from the kitchen) */
        /* (castles part 4, slice G: a great castle's garden only on its grass strip, against the cross wall's inner face; none without one) */
        if (place.castle?.wards) { const gs = place.castle.grass; if (!gs || k !== "garden") return null;
          const inGs = bx => bx.x >= gs.x - 0.2 && bx.y >= gs.y - 0.2 && bx.x + bx.w <= gs.x + gs.w + 0.2 && bx.y + bx.h <= gs.y + gs.h + 0.2;
          return lay(k, pl(beds), curtain.filter(W => W.cross === "in"), { near: mid(gs), windows: false, ok: ps => inGs(bbox(ps)), wide: false }); }
        if (place.castle?.family === "keep") return kd ? lay(k, pl(beds), [...curtain, ...place.buildings.filter(b => b.type !== "walltower" && b.type !== "gatehouse" && b.id !== "keep").flatMap(b => sidesAll(b.box))], { near: kd, windows: false, max: 12, wide: false,
          ok: ps => clear(ps) && gapOf(bbox(ps), { x: kd[0], y: kd[1], w: 0, h: 0 }) <= 12 }) : null;
        for (const id of ["chapel", "barracks"]) { const b = B(id); if (!b) continue;
          const sideW = curtain.filter(W => W.ax === "x" && Math.abs(W.c - (W.dir > 0 ? b.box.x : b.box.x + b.box.w)) < 0.01);
          const r = lay(k, pl(beds), [...sideW, ...curtain.filter(W => !sideW.includes(W))], { near: mid(b.box), windows: false, max: Math.max(b.box.w, b.box.h) / 2 + PL + 2, ok: clear, wide: false });
          if (r) return r; }
        return null; }
      return lay(k, pl(beds), wallsK, { near: kd, windows: false }); };
    gardenAt("garden");
    if (grand && big) gardenAt("garden-2");
    /* castles part 4, slice E: a hall-side castle's grass strip holds, where room is left past the garden, a small paddock rail against the
       curtain (the pieces the ward already has) */
    const strip = place.castle?.strip;
    if (strip) { const rail = L("the paddock's rail fence", "the paddock's rail fence, a rail mended with rope", "the paddock's rail fence, one rail fallen"), PW = 4, PH = 3.4, h1 = 1.5;
      lay("paddock", [{ part: "rail-1", u: 0, v: r3(PH - 0.2), w: h1, h: 0.2, kind: "fence", z: 1.2, color: "#7a5a3a", label: rail }, { part: "rail-2", u: h1 + 1, v: r3(PH - 0.2), w: r3(PW - h1 - 1), h: 0.2, kind: "fence", z: 1.2, color: "#7a5a3a", label: rail },
        { part: "rail-3", u: 0, v: 0, w: 0.2, h: r3(PH - 0.2), kind: "fence", z: 1.2, color: "#7a5a3a", label: rail }, { part: "rail-4", u: r3(PW - 0.2), v: 0, w: 0.2, h: r3(PH - 0.2), kind: "fence", z: 1.2, color: "#7a5a3a", label: rail }],
        curtain.filter(W => W.ax === "x"), { near: mid(strip), windows: false, wide: false, ok: ps => (b => b.x >= strip.x - 0.01 && b.y >= strip.y - 0.01 && b.x + b.w <= strip.x + strip.w + 0.01 && b.y + b.h <= strip.y + strip.h + 0.01)(bbox(ps)) }); }
    const woodParts = [{ part: "pile", u: 0, v: 0, w: 3, h: 0.8, kind: "woodpile", z: 2, color: "#6e5034", label: L("a long stack of split firewood along the wall, for the kitchen's fires", "a low stack of split firewood along the wall", "a collapsed, rotting woodpile along the wall") },
      ...(dead ? [] : [{ part: "block", u: 1.2, v: 1.4, w: 0.6, h: 0.6, kind: "stump", z: 1, color: "#7a5a3a", label: L("a chopping block with an axe bitten into it", "a scarred chopping block, its axe left in it", "") }])];
    /* castles part 4, slice E (Fable E-4, ledger L35-4: the woodpile and its stump stood free in the court before the great hall): a court
       castle's woodpile stacked against a wall, the kitchen's court face first, else the storehouse's, else the curtain; its stump a square
       and a half off it; neither on the cobbles nor before a door */
    const cblW = (place.yard.patches ?? []).filter(q => q.tex === "cobble"), offCbl = ps => ps.every(p => !cblW.some(z => overlap(p, z, 0.05)));
    /* (castles part 4, slice G: a great castle's storehouse is in the outer ward, so its woodpile goes by the bakehouse, else the curtain
       within twelve squares of the kitchen door) */
    const kRoom = courtWays && g.rooms.find(r => r.bld === "hall" && r.purpose === "kitchen"), stW = place.castle?.wards ? B("bakehouse") : B("store");
    if (big && courtWays) { const pile = [woodParts[0]], wk = { near: kd, gap: 0.1, wide: false, windows: false };
      const got = lay("woodpile", pile, sidesAll(kitchen.box), { ...wk, ok: ps => offCbl(ps) && (!kRoom || (b => b.x >= kRoom.x - 0.5 && b.x + b.w <= kRoom.x + kRoom.w + 0.5)(bbox(ps))) })
        /* (0.16.0: a keep castle's kitchen front holds its door, its butt and its garden: a shorter stack beside them, never across the ward) */
        || (place.castle?.family === "keep" && [2.2, 1.4].reduce((g, w) => g || lay("woodpile", [{ ...pile[0], w, label: pile[0].label.replace("a long stack", "a stack") }], [...sidesAll(kitchen.box), ...curtain], { ...wk, ok: offCbl, max: 9 }), null))
        || (place.castle?.wards && lay("woodpile", pile, sidesAll(kitchen.box), { ...wk, ok: offCbl, max: 12 }))
        || (stW && lay("woodpile", pile, sidesAll(stW.box), { ...wk, near: place.castle?.wards ? kd : sd0(), ok: offCbl, ...(place.castle?.wards ? { max: 12 } : {}) })) || lay("woodpile", pile, curtain, { ...wk, ok: offCbl, ...(place.castle?.wards ? { max: 12 } : {}) });
      /* (the stump on its own, within two squares of the pile, off the cobbles) */
      if (got) { got[0].id = "yard-ward-woodpile~pile"; const P = got[0], blk = woodParts[1];
        if (blk) { const spots = []; for (let dy = -2.6; dy <= 2.6; dy += 0.25) for (let dx = -2.6; dx <= 2.6; dx += 0.25) spots.push({ x: r3(P.x + P.w / 2 + dx - 0.3), y: r3(P.y + P.h / 2 + dy - 0.3), s: Math.hypot(dx, dy) });
          spots.sort((a, b) => a.s - b.s);
          const sp = spots.find(q => { const r = { x: q.x, y: q.y, w: 0.6, h: 0.6 }; return gapOf(r, P) >= 0.3 && gapOf(r, P) <= 2 && offCbl([r]) && fitsW(r, null, 0.3); });
          if (sp) { const { u, v, part, ...rest } = blk, out = { id: "yard-ward-woodpile~block", ...rest, x: sp.x, y: sp.y }; g.pieces.push(out); added.push(out); } } } }
    if (!dead) lay("butt", [{ u: 0, v: 0, w: 0.7, h: 0.7, kind: "barrel", z: 2.5, color: "#6b5034", label: L(`a water butt ${big ? "against the hall range's wall" : "at the keep's corner"}, catching the rain off the roof`, `a water butt ${big ? "against the hall range's wall" : "at the keep's corner"}, its staves green with moss`, "") }],
      sidesAll(kitchen.box), { near: kd, gap: 0.1 });
  }
  if (!big) return added;
  /* 2. the woodpile along the kitchen's (great: the bakehouse's) wall and the chopping block a square off it */
  const fuel = [kitchen, B("bakehouse")].filter(Boolean);
  if (!courtWays) lay("woodpile", [{ part: "pile", u: 0, v: 0, w: 3, h: 0.8, kind: "woodpile", z: 2, color: "#6e5034", label: L("a long stack of split firewood along the wall, for the kitchen's fires", "a low stack of split firewood along the wall", "a collapsed, rotting woodpile along the wall") },
    ...(dead ? [] : [{ part: "block", u: 1.2, v: 1.4, w: 0.6, h: 0.6, kind: "stump", z: 1, color: "#7a5a3a", label: L("a chopping block with an axe bitten into it", "a scarred chopping block, its axe left in it", "") }])],
    /* (else the curtain or another building's blank wall near the kitchen door: a wall of windows takes none) */
    [...fuel.flatMap(b => sidesAll(b.box)), ...curtain, ...place.buildings.filter(b => b.type !== "walltower" && b.type !== "gatehouse" && !fuel.includes(b)).flatMap(b => sidesAll(b.box))], { near: kd, gap: 0.1, max: 12 });
  /* (castles part 4, slice E: a court castle's bar stock laid before the stores and the cart take the smithy's court face) */
  if (courtWays && B("smithy")) { const sm0 = B("smithy"), smd0 = doorOf("smithy");
    const bars0 = { part: "bars", u: 0, v: 0, w: 1.4, h: 0.5, kind: "barstock", z: 1.5, color: "#5d6064", label: L("a rack of iron bars under the smithy's eave", "a rack of rusting iron bars under the smithy's eave", "a few rusted iron bars under the old smithy's eave") },
      coal0 = { part: "charcoal", u: 1.6, v: 0, w: 1.2, h: 0.6, kind: "sack", z: 1.2, color: "#3a3430", label: L("sacks of charcoal for the forge", "sacks of charcoal for the forge", "rotted, split sacks of old charcoal") };
    if (!lay("smith", [bars0, coal0], [...sidesAll(sm0.box), ...curtainBy(sm0.box)], { near: smd0, wide: false, max: 12 })) { const b = lay("smith", [bars0], [...sidesAll(sm0.box), ...curtainBy(sm0.box)], { near: smd0, wide: false, max: 12 }); if (b) b[0].id = "yard-ward-smith~bars"; } }
  /* 3. the storehouse: barrels and a stack of crates against its wall beside the door; a two-wheeled cart parked along a wall near it */
  const store = B("store"), sd = store && doorOf("store");
  if (store) {
    const nb = humble ? 2 : 3, parts = Array.from({ length: nb }, (_, i) => ({ part: `barrel-${i + 1}`, u: i * 0.8, v: 0, w: 0.7, h: 0.7, kind: "barrel", z: 2.5, color: "#6b5034",
      label: L("a barrel of stores waiting by the storehouse door", "a barrel of stores by the storehouse door", "a broken, empty barrel by the old storehouse") }));
    /* (castles part 4, slice D: a court castle's cart first, by the door, then its stores, which may stand free) */
    const crate = { part: "crates", u: nb * 0.8 + 0.2, v: 0, w: 1.4, h: 0.8, kind: "crate", z: 2, color: "#7a5a3a", label: L("a stack of crates by the storehouse door", "a stack of crates by the storehouse door", "a heap of split, empty crates") };
    /* (slice F: failing the whole row against a wall, the barrels alone, then two barrels, then the crates alone) */
    const layStores = () => courtWays ? [[...parts, crate], parts, parts.slice(0, 2), [{ ...crate, u: 0 }]].some(ps => layStores1(ps, true)) : layStores1([...parts, crate], false);
    const layStores1 = (ps, court) => lay("stores", ps,
      /* (a column's storehouse has a path along its ward face: then against the curtain nearest its door) */
      /* (castles part 4, slice F, L36-3: the stores stood free in the court beside the well: they go against a range's court face or the
         curtain within twelve squares, two squares or more from the well, or are left out; never free in the court) */
      [...sidesAll(store.box), ...curtain], { near: sd, max: 12, ...(court ? { free: false, ok: ps => { const wl = g.pieces.find(p => p.id === "yard-well"); return !wl || ps.every(p => gapOf(p, wl) >= 2); } } : {}) });
    if (!courtWays) layStores();
    /* (by the storehouse, else against the front wall by the gate's inner side) */
    const cart = [{ u: 0, v: 0, w: 2.4, h: 1.2, kind: "cart", z: 3, color: "#7a5636", label: L("a two-wheeled cart parked against the wall, its shafts down", "a two-wheeled cart parked against the wall, its paint worn off", "a broken two-wheeled cart, one wheel off") }];
    lay("cart", cart, [...sidesAll(store.box), ...curtain], { near: sd, gap: 0.3, max: 10 }) || lay("cart", cart, curtain.filter(W => W.ax === "y" && W.dir < 0), { near: [G.x + G.w / 2, G.y], gap: 0.3, max: 14 })
      || (LAYOUT[size]?.ranges && courtCart(cart[0]));
    if (courtWays) layStores();
  }
  /* castles part 4, slice D (Fable D-3, ledger L34-3: no cart in any court castle; no wall near the storehouse's door had room): standing
     free in the court by the storehouse's or the stable's door (two squares or less from its wall first), off the cobbles before every door, clear of the ward's ways (its paths
     first; else only the drawn ones: a court's are not drawn) and of every other thing; nearest the door first, either way round */
  function courtCart(c) {
    const cbl = (place.yard.patches ?? []).filter(q => q.tex === "cobble"), spots = [];
    for (const id of ["store", "stable"]) { const d = doorOf(id); if (!d) continue;
      for (let dy = -5; dy <= 5; dy += 0.25) for (let dx = -5; dx <= 5; dx += 0.25) for (const [w, h] of [[c.w, c.h], [c.h, c.w]]) {
        const q = { x: r3(d[0] + dx - w / 2), y: r3(d[1] + dy - h / 2), w, h }; spots.push({ q, s: Math.hypot(dx, dy) + (id === "stable" ? 0.01 : 0), far: gapOf(q, B(id).box) > 2 }); } }
    spots.sort((a, b) => a.s - b.s);
    for (const [far, strict] of [[false, true], [false, false], [true, true], [true, false]]) for (const { q } of spots.filter(sp => sp.far === far)) {
      if (q.x < I.x + 0.5 || q.y < I.y + 0.5 || q.x + q.w > I.x + I.w - 0.5 || q.y + q.h > I.y + I.h - 0.5) continue;
      if (place.buildings.some(b => overlap(q, b.box, 0.4)) || cbl.some(z => overlap(q, z, 0.1)) || doors.some(d => overlap(q, d, 0)) || before.some(z => overlap(q, z, -0.02))) continue;
      if (place.yard.paths.some(p => (strict || !p.court) && overlap(q, p, 0.1)) || overlap(q, gateZone, 0) || free.some(z => overlap(q, z, 1)) || reserved.some(z => overlap(q, z, 0))) continue;
      if (loose().some(p => overlap(q, p, 0.4)) || loose().some(p => useZones(p).some(z => overlap(q, z, 0.05))) || !alongOk([q])) continue;
      const out = { id: "yard-ward-cart", ...c, ...q }; delete out.u; delete out.v; g.pieces.push(out); added.push(out); return [out];
    }
    return null;
  }
  {
  }
  /* 4. the stable: a hay rick on the side away from the muck heap, a hitching rail along its front clear of the doors; great: a small paddock
     against the curtain beside it */
  const st = B("stable"), muck = g.pieces.find(p => p.id === "yard-stable-muck");
  if (st) {
    lay("hayrick", [{ u: 0, v: 0, w: 2, h: 2, kind: "haystack", z: 7, color: "#c8a85a", label: L("a round hay rick for the horses, thatched against the rain", "a round hay rick, its thatch thin", "a rotted, blackened old hay rick") }],
      sidesAll(st.box), { far: muck ? mid(muck) : null, gap: 0.3, ok: ps => (!muck || gapOf(bbox(ps), muck) >= 1.2) && g.rooms.every(r => !HOT_WORK.has(r.purpose) || gapOf(bbox(ps), r) >= 4) });   /* (castles part 4, slice E: never on the muck heap, cs-43) */
    if (!dead) { const sdr = doorOf("stable"), front = sidesOf(st.box).filter(W => sdr && (W.ax === "y" ? Math.abs(sdr[1] - W.c) < 0.01 : Math.abs(sdr[0] - W.c) < 0.01));
      const rail = [{ u: 0, v: 0, w: 1.6, h: 0.3, kind: "rail", z: 3.5, color: "#7a5636", label: L("a hitching rail along the stable's front", "a hitching rail along the stable's front, worn smooth", "") }];
      /* (its front first; where the corner's ground, the doors' squares and the path leave no room, along its ward side) */
      lay("rail", rail, front, { near: sdr ? [sdr[0], sdr[1]] : null, gap: 0.4, windows: false }) || lay("rail", rail, sidesOf(st.box).filter(W => !front.some(F => F.s === W.s)), { near: sdr, gap: 0.4, windows: false }); }
    if (great) { const rail = L("the paddock's rail fence", "the paddock's rail fence, a rail mended with rope", "the empty paddock's rail fence, one rail fallen");
      const PW = 5, PH = 4, h1 = 2;
      lay("paddock", [{ part: "rail-1", u: 0, v: r3(PH - 0.2), w: h1, h: 0.2, kind: "fence", z: 1.2, color: "#7a5a3a", label: rail }, { part: "rail-2", u: h1 + 1, v: r3(PH - 0.2), w: PW - h1 - 1, h: 0.2, kind: "fence", z: 1.2, color: "#7a5a3a", label: rail },
        { part: "rail-3", u: 0, v: 0, w: 0.2, h: r3(PH - 0.2), kind: "fence", z: 1.2, color: "#7a5a3a", label: rail }, { part: "rail-4", u: PW - 0.2, v: 0, w: 0.2, h: r3(PH - 0.2), kind: "fence", z: 1.2, color: "#7a5a3a", label: rail }],
        curtainBy(st.box), { near: mid(st.box), windows: false, ok: ps => gapOf(bbox(ps), st.box) <= 3 }); }
  }
  /* 5. the smithy: a rack of iron bars and sacks of charcoal under its eave, a grindstone; a quench trough only when it has none inside */
  const sm = B("smithy"), smd = sm && doorOf("smithy");
  if (sm) {
    const bars = { part: "bars", u: 0, v: 0, w: 1.4, h: 0.5, kind: "barstock", z: 1.5, color: "#5d6064", label: L("a rack of iron bars under the smithy's eave", "a rack of rusting iron bars under the smithy's eave", "a few rusted iron bars under the old smithy's eave") },
      coal = { part: "charcoal", u: 1.6, v: 0, w: 1.2, h: 0.6, kind: "sack", z: 1.2, color: "#3a3430", label: L("sacks of charcoal for the forge", "sacks of charcoal for the forge", "rotted, split sacks of old charcoal") };
    /* castles part 4, slice E (Fable E-2, ledger L35-2: the bars stood free, across the smithy's wall): a court castle's bar stock along
       the smithy's court face (or the curtain), long side to the wall; where the bars and the sacks don't fit together, the bars there
       alone and the sacks on their own */
    if (!courtWays) lay("smith", [bars, coal], sidesAll(sm.box), { near: smd });
    else if (!added.some(p => p.id === "yard-ward-smith~charcoal")) { const c = lay("smith", [{ ...coal, u: 0 }], sidesAll(sm.box), { near: smd, wide: false }); if (c) c[0].id = "yard-ward-smith~charcoal"; }
    /* (only when the smithy has none inside: the painter is told a grindstone is the floor's one) */
    if (!dead && !g.pieces.some(p => p.bld === "smithy" && p.kind === "grindstone")) lay("grindstone", [{ u: 0, v: 0, w: 0.8, h: 0.8, kind: "grindstone", z: 2, color: "#8a847a", out: true, label: L("a grindstone on its wooden frame for sharpening blades", "a worn grindstone on its wooden frame", "") }], sidesAll(sm.box), { near: smd, gap: 0.2 });
    if (!g.pieces.some(p => p.bld === "smithy" && p.kind === "trough")) lay("quench", [{ u: 0, v: 0, w: 1.6, h: 0.7, kind: "trough", z: 2, color: "#6f6a62", out: true, label: L("the smith's quench trough of dark water", "the smith's quench trough", "the smith's dry, cracked quench trough") }], sidesAll(sm.box), { near: smd, gap: 0.2 });
  }
  /* 6. the barracks: a weapon rack against its wall (the drill yard's pells stay beside its lane) */
  const bk = B("barracks");
  if (bk) lay("bench", [{ u: 0, v: 0, w: 2, h: 0.5, kind: "seat", z: 1.5, color: "#7a5636", label: L("a long bench against the barracks wall where the garrison sits", "a worn bench against the barracks wall", "a rotted bench against the old barracks wall") }],
    sidesAll(bk.box), { near: doorOf("barracks"), gap: 0.1, windows: false });
  /* 0.16.0: the rack leaves the strip between the barracks and the curtain to the privy, and says the barracks' wall only when it stands there */
  if (bk && !dead) { const b = bk.box, pocket = { x: b.x + b.w / 2 < I.x + I.w / 2 ? I.x : b.x + b.w, y: b.y - 1, w: 0, h: b.h + 1 }; pocket.w = b.x + b.w / 2 < I.x + I.w / 2 ? b.x - I.x : I.x + I.w - pocket.x;
    const got = lay("rack", [{ u: 0, v: 0, w: 1.6, h: 0.4, kind: "rack", z: 6, color: "#5a4632", out: true, label: L("a rack of practice spears and wooden swords against the barracks wall", "a rack of practice spears against the barracks wall", "") }], sidesAll(bk.box), { near: doorOf("barracks"), gap: 0.1, ok: ps => ps.every(p => !overlap(p, pocket, 0)) });
    if (got && gapOf(got[0], b) > 0.5) got[0].label = got[0].label.replace("against the barracks wall", "for the garrison's drill"); }
  if (!great) return added;
  /* 3 and 2, great: sacks of grain by the granary door, a stack of faggots for the bakehouse ovens; the kennels' water trough */
  const gr = B("granary"), bh = B("bakehouse"), kn = B("kennels");
  if (gr) lay("grain", [{ u: 0, v: 0, w: 1.6, h: 0.6, kind: "sack", z: 1.2, color: "#b8a070", label: L("sacks of grain stacked by the granary door", "sacks of grain stacked by the granary door", "a few rotted, split grain sacks") }], [...sidesAll(gr.box), ...curtain], { near: doorOf("granary"), max: 8 });
  if (bh) lay("faggots", [{ u: 0, v: 0, w: 2, h: 0.7, kind: "woodpile", z: 1.5, color: "#7a6040", label: L("a stack of brushwood faggots for the bakehouse ovens", "a low stack of brushwood faggots for the ovens", "a heap of rotted old brushwood") }], [...sidesAll(bh.box), ...curtain], { near: doorOf("bakehouse"), max: 8 });
  if (kn && !dead) lay("hounds", [{ u: 0, v: 0, w: 1.2, h: 0.6, kind: "trough", z: 1.5, color: "#6f6a62", out: true, label: L("a low stone water trough for the hounds", "a low stone water trough for the hounds, chipped", "") }], [...sidesAll(kn.box), ...curtain], { near: doorOf("kennels"), max: 8, gap: 0.2 });
  /* 7. great castle: a stone dovecote in a quiet corner near the kitchen garden, a washing place near the well (3 or more from it), a hen coop
     with its run against the curtain far from the hall and the chapel */
  const gd = added.find(p => p.id.startsWith("yard-ward-garden~")), well = g.pieces.find(p => p.id === "yard-well");
  if (!humble) lay("dovecote", [{ u: 0, v: 0, w: 2, h: 2, kind: "dovecote", z: 9, color: "#9a948a", label: L("a round stone dovecote with a conical roof", "a round stone dovecote with a conical roof, its slates patched", "a round stone dovecote, its conical roof holed and empty of doves") }],
    [...curtain, ...(kitchen ? sidesAll(kitchen.box) : [])], { near: gd ? mid(gd) : kd, gap: 0.1 });
  if (!dead && well) lay("washing", [{ part: "trough", u: 0, v: 0, w: 2, h: 0.7, kind: "trough", z: 2, color: "#7a756c", out: true, label: L("a long stone washing trough", "a long stone washing trough, chipped at the rim", "") },
    /* (the bench beside the trough along the same wall, out of the trough's clear floor) */
    { part: "bench", u: 2.3, v: 0, w: 1.4, h: 0.4, kind: "seat", z: 1.5, color: "#7a5636", label: L("a wooden bench by the washing trough", "a worn wooden bench by the washing trough", "") }],
    [...curtain, ...place.buildings.filter(b => b.type !== "walltower" && b.type !== "gatehouse").flatMap(b => sidesAll(b.box))], { near: mid(well), gap: 0.1,
      ok: ps => ps.every(p => gapOf(p, well) >= 3) });
  /* (castles part 4, slice G: a great castle's hens by its granary, in the inner ward, against the curtain or the cross wall) */
  if (!dead) { const hall = B("hall")?.box, chap = B("chapel")?.box, far = place.castle?.wards ? null : hall && chap ? [(hall.x + chap.x) / 2, (hall.y + chap.y) / 2] : null, gr = place.castle?.wards && B("granary");
    lay("hens", [{ part: "coop", u: 0, v: 0, w: 1.2, h: 1.2, kind: "coop", z: 4, color: "#7a5636", label: L("a hen coop on short legs against the curtain wall", "a patched hen coop against the curtain wall", "") },
      { part: "run", u: 1.3, v: 0, w: 1.4, h: 1.4, kind: "sty", z: 2, color: "#7a5a3a", label: L("the hens' little fenced run, hens scratching in it", "the hens' little fenced run", "") }], curtain, { far, ...(gr ? { near: mid(gr.box) } : {}), gap: 0.1, windows: false }); }
  return added;
}

/** Castles part 2 (slice B): a bigger castle's ward ground kept out of the dressing and its drill yard. `reserved` gets the squares before the
    gate's ward face (three deep and three past each side: only paths, torches and the wall stair there; the gatehouse comes in slice C),
    four by four squares in each inner corner (the corner towers' doors), at large the band in the middle of each side wall (its tower),
    the drill yard's ground (large), and the muster ground (`Lay.muster`, a clear rectangle nearest the open ward's middle; paths may cross
    it, nothing stands in it). The drill yard (large, laid out by castleShell in column B's slot above the stable): two archery butts
    against the curtain's inner face at the head of a twelve-square lane, three pells in a row across the lane's far end. Records
    `place.castle.muster`. */
function dressBig(place, Lay, { g, I, G, boxes, doors, reserved, kept, worn }) {
  /* (castles part 2, slice C: the gatehouse's whole ward face) */
  const GH = place.castle.gatehouse; reserved.push(GH ? { x: GH.x, y: GH.y - 3, w: GH.w, h: 3, gate: true } : { x: G.x - 3, y: G.y - 3, w: G.w + 6, h: 3, gate: true });
  for (const [x, y] of [[I.x, I.y], [I.x + I.w - 4, I.y], [I.x, I.y + I.h - 4], [I.x + I.w - 4, I.y + I.h - 4]]) reserved.push({ x, y, w: 4, h: 4 });
  /* (castles part 4, slice F: a keep castle's free keep keeps its lane, `Lay.lane` squares of open court all round it) */
  if (place.castle.family === "keep") { const k = place.buildings.find(b => b.id === "keep").box; reserved.push({ x: k.x - Lay.lane, y: k.y - Lay.lane, w: k.w + 2 * Lay.lane, h: k.h + 2 * Lay.lane, lane: true }); }
  /* (castles part 4, slice G: nothing on the cross wall, nor within three squares of the inner gate either side, but its road) */
  const XW = place.castle.cross; if (XW) reserved.push({ ...XW }, { x: XW.gate - 1, y: (XW.tower ?? XW).y - 3, w: 4, h: (XW.tower ?? XW).h + 6, gate: true }, { x: I.x, y: XW.y + XW.h, w: 4, h: 8, mid: true }, { x: I.x + I.w - 4, y: XW.y + XW.h, w: 4, h: 8, mid: true });
  if (Lay.band) { const y0 = I.y + Math.floor(I.h / 2) - Math.floor(Lay.band / 2); reserved.push({ x: I.x, y: y0, w: 4, h: Lay.band }, { x: I.x + I.w - 4, y: y0, w: 4, h: Lay.band }); }
  const stairs = [...g.rooms.filter(r => /^stair-base/.test(r.id)), ...g.pieces.filter(q => q.stair)];
  const paths = place.yard.paths, inWard = r => r.x >= I.x && r.y >= I.y && r.x + r.w <= I.x + I.w && r.y + r.h <= I.y + I.h;
  const clear = (r, pathsToo, lane) => inWard(r) && !boxes.some(b => overlap(r, b, 1)) && !stairs.some(q => overlap(r, q, 1)) && !doors.some(d => overlap(r, d, 0))
    && !reserved.some(z => !(lane && z.lane) && overlap(r, z, 0)) && !g.pieces.some(q => overlap(r, q, 0.3)) && (!pathsToo || !paths.some(q => overlap(r, q, 0)));
  const gapTo = (r, q) => Math.hypot(Math.max(0, q.x - r.x - r.w, r.x - q.x - q.w), Math.max(0, q.y - r.y - r.h, r.y - q.y - q.h));
  const D = place.castle.drill;
  if (D) {
    const { lane, ground, face } = D, westward = face === "e";
    const butt = (i, y) => ({ id: `yard-butt-${i}`, kind: "butt", label: worn(`an archery butt of bound straw before ${XW ? "the wall tower's blank stone" : "the curtain wall"}, a painted target on its face`, `a rotted archery butt slumped before ${XW ? "the wall tower" : "the curtain wall"}`), x: r3(westward ? lane.x + lane.w - 0.75 : lane.x + 0.05), y: r3(y), w: 0.7, h: 1.4, z: 4, color: "#b49a5a", face: westward ? "w" : "e" });
    /* Fable review 25 (B1-2: the pells stood in a row across the lane's mouth, in the archers' line of fire): in a row beside the lane, parallel
       to it, 2.3 squares off its edge, three, six and nine squares out from the wall */
    const wallX = westward ? lane.x + lane.w : lane.x, pell = (i, d) => ({ id: `yard-pell-${i}`, kind: "pell", label: worn("a wooden pell, a stout post hacked by sword practice", "a weathered, split wooden pell"), x: r3(westward ? wallX - d - 0.2 : wallX + d - 0.2), y: r3(lane.y + lane.h + 2.3), w: 0.4, h: 0.4, z: 5, color: "#6b5034" });
    g.pieces.push(...(XW ? [butt(1, lane.y + 0.1), butt(2, lane.y + 1.55)] : [butt(1, lane.y + 0.6), butt(2, lane.y + lane.h - 2)]), ...[3, 6, 9].map((d, i) => pell(i + 1, d)));
    reserved.push({ ...ground });
  }
  /* the muster ground: nearest the middle of the ward's open ground */
  /* (castles part 4, slice G: a great castle's muster ground in its outer ward, nearest the middle of the road between the main gate and the
     inner gate) */
  const [MW, MH] = Lay.muster, OW = place.castle.wards?.outer, MI = OW ?? I; let sx = 0, sy = 0, n = 0;
  for (let y = I.y; y < I.y + I.h; y++) for (let x = I.x; x < I.x + I.w; x++) if (clear({ x, y, w: 1, h: 1 })) { sx += x + 0.5; sy += y + 0.5; n++; }
  const tx = OW ? G.x + G.w / 2 : n ? sx / n : I.x + I.w / 2, ty = OW ? (OW.y + (GH ? GH.y : OW.y + OW.h)) / 2 : n ? sy / n : I.y + I.h / 2; let mb = null;
  for (const [w, h] of [[MW, MH], [MH, MW]]) { for (let y = MI.y; y + h <= MI.y + MI.h; y++) for (let x = MI.x; x + w <= MI.x + MI.w; x++) {
    const r = { x, y, w, h }; if (!clear(r, false, true)) continue; const d = Math.hypot(x + w / 2 - tx, y + h / 2 - ty); if (!mb || d < mb.d - 1e-9) mb = { r, d }; }
    if (mb) break; }
  if (mb) { place.castle.muster = mb.r; reserved.push({ ...mb.r }); }
}

/** The floors that hide what is under a roof from a view above (0.9.0; the levels sight test of 2026-12-18, design doc "Levels"): one for
    each building at each ten feet above the ground up to its roof (a storey's floor, or its roof when it has none higher), never over an
    open roof (the keep's top, where defenders stand), and one over the gate passage. The writer makes each a Region with a `defineSurface` behaviour that culls but
    doesn't block sight. Returns [{ bld, x, y, w, h, elev }] in squares, up to the castle's highest level (a floor at the top level's own height hides a storey under the walk's feet). */
export function cullingFloors(place) {
  const top = Math.max(...place.floors.map(f => f.elev ?? 0)), out = [];
  /* 0.10.0: a keep is culled room by room at every level's own height (a Z-shaped tower's box holds open yard), its lean-tos under their
     roofs and its yard gate under the walk */
  if (place.keep) {
    for (const b of place.buildings) { const own = place.floors.filter(f => b.floors.includes(f.id));
      if (b.type !== "keep") { for (let e = 10; e <= Math.min(Math.max(...own.map(f => f.elev ?? 0)) + 10, top); e += 10) out.push({ bld: b.id, ...b.box, elev: e }); continue; }
      /* (each level's floor, and the roof where the next one up is smaller, lies over the rooms of the level below) */
      const up = [...own].sort((a, c) => (a.elev ?? 0) - (c.elev ?? 0));
      for (const [i, f] of up.entries()) if (i) for (const r of up[i - 1].rooms.filter(r => r.bld === b.id && r.purpose !== "stairhead")) out.push({ bld: b.id, x: r.x, y: r.y, w: r.w, h: r.h, elev: f.elev }); }
    for (const r of place.floors[0].rooms.filter(r => r.purpose === "gate" && r.bld == null)) if (top >= 10) out.push({ bld: "gate", x: r.x, y: r.y, w: r.w, h: r.h, elev: 10 });
    return out;
  }
  for (const b of place.buildings ?? []) {
    const own = place.floors.filter(f => b.floors.includes(f.id)), hi = Math.max(...own.map(f => f.elev ?? 0));
    /* (castles part 2, slice C: the gatehouse's platform is an open top too) */
    const open = own.find(f => (f.elev ?? 0) === hi)?.rooms.some(r => r.bld === b.id && (r.purpose === "rooftop" || r.purpose === "gateplatform"));
    const roof = open ? hi : hi + 10, work = b.type === "walltower" || b.type === "gatehouse";
    for (let e = 10; e <= Math.min(roof, top); e += 10) {
      /* a work's level that covers only part of its box (the great gatehouse's tower tops, either side of its open platform a storey down)
         is culled room by room, never over the open part */
      const rs = work ? (place.floors.find(f => (f.elev ?? 0) === e)?.rooms ?? []).filter(r => r.bld === b.id) : [];
      if (rs.length && rs.reduce((a, r) => a + r.w * r.h, 0) < b.box.w * b.box.h) { for (const r of rs) out.push({ bld: b.id, x: r.x, y: r.y, w: r.w, h: r.h, elev: e }); continue; }
      out.push({ bld: b.id, ...b.box, elev: e });
    }
  }
  /* review R9: the gate passage runs under the curtain's stone, so a token in it is hidden from the walk too (a gatehouse is culled as a
     building) */
  const G = place.castle?.gate; if (G && !place.castle.gatehouse) out.push({ bld: "gate", x: G.x, y: G.y, w: G.w, h: G.h, elev: 10 });
  return out;
}

/* ---------- castles part 2 (slice C; design doc "Castles, part 2", the wall): the wall towers and the gatehouse ---------- */
/** A wall tower's room in squares each way, and the tower's outside (0.16.0: a ring of solid stone round it): three squares out past the
    curtain's outer face, over its two, two into the ward (`TOWER_IN`); how far a building on the cross wall keeps from a side curtain by a mid-wall
    tower (`MID_CLEAR`: the tower and the squares before its door). */
const TOWER_ROOM = 5;
export const TOWER = TOWER_ROOM + 2 * WALLS.walltower;
const TOWER_IN = 2, MID_CLEAR = 5;
/** The gatehouse by size, outside (0.16.0: walls two squares thick all round, a square of solid stone each side of the passage): its width and
    depth, how far each side reaches from the passage (`flank`), its rooms each side (`room` wide), how far it stands into the ward and out past the
    curtain's outer face. */
export const GATEHOUSE = { medium: { w: 16, h: 9, flank: 7, room: 4, into: 4, out: 3 }, large: { w: 18, h: 10, flank: 8, room: 5, into: 4, out: 4 } };
/** The great castle's inner gate tower, outside: a ring of one, the passage's two, a square of stone, the guard room's three. */
export const INNER_GATE = { w: 8, h: 7 };
const shrink = (B, T) => ({ x: B.x + T, y: B.y + T, w: B.w - 2 * T, h: B.h - 2 * T });
/* the gatehouse's ring: its open platform (medium) meets the wall walk's two squares each side */
const gateRing = (GH, size, yWalk) => ({ ring: { T: WALLS.gatehouse, the: "the gatehouse", ...(size === "medium" ? { openEdges: { top: [GH.x, GH.x + GH.w].flatMap(l => Array.from({ length: CURTAIN_T }, (_, i) => ["v", l, yWalk + i])) } } : {}) } });
/** A castle's one strong room, where it has no row of cells (surroundings.mjs `prisonOf`): what it is called, and its door. */
export const LOCKUP = "the strong room, the castle's lock-up";
export const LOCKUP_DOOR = "the solid iron-bound door of the castle's lock-up, a bar on the guards' side, locked";
/* the column of a front door in a south face, or null */
const lineX = o => (o && o.a[1] === o.b[1] ? Math.min(o.a[0], o.b[0]) : null);
/** Where a bigger castle's lock-up lies in the thickness of its keep's wall: three squares in a row (`deep` 2: two rows) beside one end of the
    guardroom, its door in the middle one, the wall's outer square solid behind it; clear of the stair, of what stands in the guardroom and
    of a fire on that wall. { d, t, room } or null. */
function lockSpot(b) {
  const g = b.floors.find(f => f.id === "ground"), R = boxOf2(g), W = g.rooms.find(r => r.purpose === "guardroom"), sp = g.pieces.find(p => p.kind === "spiral"), out = [];
  for (const d of ["w", "e"]) { if ((d === "w" ? W.x : W.x + W.w) !== (d === "w" ? R.x : R.x + R.w)) continue; const x = d === "w" ? W.x : W.x + W.w - 1;
    if (g.pieces.some(p => p.kind === "chimney" && (d === "w" ? p.x < R.x : p.x + p.w > R.x + R.w))) continue;
    for (let t = W.y; t + 3 <= W.y + W.h; t++) { const sq = { x, y: t + 1, w: 1, h: 1 };
      if (g.pieces.some(p => !kindOf(p).flat && overlap(p, sq, -0.02)) || (sp && overlap(sp, { x, y: t, w: 1, h: 3 }, -0.02))) continue;
      out.push({ d, t, far: sp ? Math.hypot(sp.x + sp.w / 2 - x - 0.5, sp.y + sp.h / 2 - t - 1.5) : 0 }); } }
  return out.sort((a, b2) => b2.far - a.far)[0] ?? null;
}
/** A castle's keep, furnished, in its ring of solid stone. `lock`: a lock-up in the wall, `pit` with a pit under it. */
function ringKeep(b, T, { lock = false, pit = false, drop } = {}) {
  const R = boxOf2(b.floors.find(f => f.id === "ground")), at = lock ? lockSpot(b) : null;
  if (lock && !at) throw new Error("This keep's guardroom has no wall free for the lock-up; try another layout number.");
  if (!at) return { ...b, ...wrapRing(b, R, T, { the: "the keep", drop }) };
  const { d, t } = at, n = pit ? 2 : 1, x0 = d === "w" ? R.x - n : R.x + R.w, near = d === "w" ? R.x - 1 : R.x + R.w, far = d === "w" ? near - n + 1 : near + n - 1, P = (id, kind, label, x, y, w, h, z, color, more = {}) => ({ id, kind, label, x: r3(x), y: r3(y), w, h, z, color, keep: true, ...more });
  const wall = (w, m = 0.05) => (d === "w" ? x0 + m : x0 + n - m - w), pieces = [
    P("lockup-straw", "straw", "a straw pallet on the floor", wall(0.75), pit ? t + 1.75 : t + 0.05, 0.75, 1.2, 0.3, "#c8a85a"),
    P("lockup-bucket", "bucket", "a wooden slop bucket", d === "w" ? near + 0.4 : near + 0.1, t + 2.4, 0.5, 0.5, 1.5, "#6e5034"),
    P("lockup-ring", "ring", "an iron ring set in the wall, a short chain hanging from it", pit ? near + 0.3 : wall(0.2, 0), pit ? t : t + 1.35, pit ? 0.3 : 0.2, pit ? 0.2 : 0.3, 3, "#4a4a4e")];
  if (pit) pieces.push(P("lockup-trap", "trapdoor", "the trapdoor over the pit prison, an iron-bound hatch with a ring bolt", far + 0.05, t + 0.05, 0.9, 0.9, 0.1, "#5a3c22", { over: { floor: "cellar", room: "the pit prison" } }));
  const sh = wrapRing(b, R, T, { the: "the keep", drop, cells: { ground: [{ room: { id: "lockup", purpose: "cell", kit: "cell", zone: "private", label: LOCKUP }, squares: Array.from({ length: 3 * n }, (_, i) => [x0 + (i % n), t + Math.floor(i / n)]),
    door: { kind: "door", ...unitOp("v", d === "w" ? R.x : R.x + R.w, t + 1), locked: true, label: LOCKUP_DOOR }, pieces }] } });
  if (pit) { const Q = { x: x0, y: t, w: 2, h: 2 }, hx = far;
    sh.floors.push({ ...lvl("cellar", -10, [{ id: "pit", purpose: "pit", zone: "private", label: "the pit prison under the lock-up", ...Q, floor: "earth", inWall: true }], sides(Q, "outer"), [], "earth"), pieces: [
      P("pit-hatch", "trapdoor", "the hatch high overhead in the pit's vault, a ladder let down from it", hx + 0.05, t + 0.05, 0.9, 0.9, 0.1, "#3a3028", { entry: true }),
      P("pit-ladder", "ladder", "a stout wooden ladder of two rails and round rungs, leaning up to the room above", hx + 0.17, t + 0.3, 0.66, 1.6, 7, "#a9783f", { face: "s" }),
      P("pit-straw", "sack", "a heap of loose straw to lie on", near + 0.05, t + 0.1, 0.9, 1.7, 0.6, "#a08438")] }); }
  return { ...b, ...sh };
}
/** A portcullis and the gate's leaves by means, for the fight (Pathfinder's numbers for a door and a portcullis: lifting one is Athletics
    DC 20 of wood, 30 of iron, climbing its bars DC 10; wood Hardness 10 and 40 HP, a reinforced wooden gate Hardness 15 and 60 HP, iron
    Hardness 18 and 72 HP). A comfortable castle's are iron-bound oak, a grand one's iron. */
export const GATE_STATS = {
  humble: { leaf: "a heavy timber gate leaf", gate: { material: "timber", hardness: 10, hp: 40 }, portcullis: { material: "timber", hardness: 10, hp: 40, liftDC: 20, climbDC: 10 }, words: "a portcullis of heavy timber bars" },
  comfortable: { leaf: "an iron-bound oak gate leaf", gate: { material: "iron-bound oak", hardness: 15, hp: 60 }, portcullis: { material: "iron-bound oak", hardness: 15, hp: 60, liftDC: 20, climbDC: 10 }, words: "a portcullis of oak bars bound and shod with iron" },
  grand: { leaf: "an iron-plated oak gate leaf", gate: { material: "iron", hardness: 18, hp: 72 }, portcullis: { material: "iron", hardness: 18, hp: 72, liftDC: 30, climbDC: 10 }, words: "an iron portcullis" }
};
const k2c = (x, y) => `${x},${y}`;
const unitOp = (o, l, t) => (o === "h" ? { a: [t, l], b: [t + 1, l] } : { a: [l, t], b: [l, t + 1] });
const inBox = (B, x, y) => x >= B.x && x < B.x + B.w && y >= B.y && y < B.y + B.h;
/** The square just inside box B of a one-square opening on one of its sides (or on a line through it: the square on its low side). */
const insideSq = (op, B) => { const h = op.a[1] === op.b[1], t = h ? Math.min(op.a[0], op.b[0]) : Math.min(op.a[1], op.b[1]);
  return h ? (inBox(B, t, op.a[1]) ? [t, op.a[1]] : [t, op.a[1] - 1]) : (inBox(B, op.a[0], t) ? [op.a[0], t] : [op.a[0] - 1, t]); };
/** The stretches of box B's sides whose outside squares lie outside the curtain's outer face (rect O): { o, l, t0, t1 }. */
function outwardRuns(B, O) {
  const runs = [], out = (x, y) => !inBox(O, x, y);
  for (const [o, l, t0, t1, d] of [["h", B.y, B.x, B.x + B.w, -1], ["h", B.y + B.h, B.x, B.x + B.w, 0], ["v", B.x, B.y, B.y + B.h, -1], ["v", B.x + B.w, B.y, B.y + B.h, 0]]) {
    let run = null;
    for (let t = t0; t < t1; t++) { const [x, y] = o === "h" ? [t, l + d] : [l + d, t];
      if (!out(x, y)) { run = null; continue; } if (run && run.t1 === t) run.t1 = t + 1; else runs.push(run = { o, l, t0: t, t1: t + 1, B0: t0, B1: t1 }); }
  }
  return runs;
}
/** Castles part 4, slice I (ledger round 38, rule C12): a range keep (`shell`, laid out and mirrored as it will stand) is blind on its curtain
    faces and its party wall with the hall range, and its fires' stacks all rise up its court face, so a bunk room or a bedchamber above
    the ground could be left with no window. Each that has none gets one on a wall that is free at its level: a window onto the court in
    the court face (south) on any storey; at the walk's level (`top`, above the curtain's top) an arrow slit in the curtain faces (north,
    over the walk, and `wallSide`, over the strip beside the side curtain). Never in the hall's party wall (its roof stands against it).
    A square is taken only clear of the keep's corners, of every other opening in that wall by a square, of a chimney outside it and of
    the spiral or anything taller than a chair against it inside (a bed's or a bunk's head end only where no square is clear of one);
    nearest the middle of the room's stretch first. A room with no such
    square on any free wall is left without. (The first storey stands at the walk's own level, so a room there with no court wall takes an
    arrow slit in the north face, looking along the wall walk: the large keep's bunk room of the lord's guard.) With `faces` (slice J, L39-3) a
    room on any storey left without takes a window onto the court in one of those faces, never a slit: a keep castle's free keep (no walk
    against it, all four) and its hall range's chamber (the court face). 0.16.0 (Fable review 71): with `loops` every other room of the
    keep, the stair and the closets aside, then takes an arrow slit in each free wall that has no opening yet, the ground floor's too: a
    thick-walled keep was left all but blind, its armoury and store with none. */
function keepLights(shell, wallSide, faces = null, loops = false) {
  const B = boxOf2(shell.floors.find(f => f.id === "ground"));
  const FACE = { n: ["h", B.y, -1], s: ["h", B.y + B.h, 0], w: ["v", B.x, -1], e: ["v", B.x + B.w, 0] };
  const hit = (a, b) => a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01;
  for (const f of shell.floors) {
    const free = faces ? (f.id === "cellar" ? [] : faces.map(side => [side, false])) : f.id === "upper" ? [["s", false], [wallSide, true]] : f.id === "top" ? [["s", false], ["n", true], [wallSide, true]] : [];
    const light = (r, free, all) => {
      const edge = o => { const h = o.a[1] === o.b[1], l = h ? o.a[1] : o.a[0], t = h ? Math.min(o.a[0], o.b[0]) : Math.min(o.a[1], o.b[1]);
        return h ? (l === r.y || l === r.y + r.h) && t >= r.x && t < r.x + r.w : (l === r.x || l === r.x + r.w) && t >= r.y && t < r.y + r.h; };
      if (!all && f.openings.some(o => o.kind === "window" && edge(o))) return;
      for (const [side, slit] of free) {
        if (all && f.openings.some(x => x.kind === "window" && edge(x) && (x.a[1] === x.b[1] ? "h" : "v") === FACE[side][0] && (x.a[1] === x.b[1] ? x.a[1] : x.a[0]) === FACE[side][1])) continue;
        const [o, l, d] = FACE[side], [r0, r1] = o === "h" ? [r.x, r.x + r.w] : [r.y, r.y + r.h];
        if ((o === "h" ? (side === "n" ? r.y : r.y + r.h) : (side === "w" ? r.x : r.x + r.w)) !== l) continue;
        const [b0, b1] = o === "h" ? [B.x, B.x + B.w] : [B.y, B.y + B.h], mid = (r0 + r1) / 2, ts = [...Array(r1 - r0)].map((_, i) => r0 + i).filter(t => t > b0 && t < b1 - 1).sort((p, q) => Math.abs(p + 0.5 - mid) - Math.abs(q + 0.5 - mid) || p - q);
        const ok = (beds, clear) => t => {
          if (f.openings.some(x => { const h = x.a[1] === x.b[1]; return (h ? "h" : "v") === o && (h ? x.a[1] : x.a[0]) === l && Math.abs((h ? Math.min(x.a[0], x.b[0]) : Math.min(x.a[1], x.b[1])) - t) < 2; })) return false;
          const outS = o === "h" ? { x: t, y: l + d, w: 1, h: 1 } : { x: l + d, y: t, w: 1, h: 1 };
          const inS = o === "h" ? { x: t, y: d ? l : l - 0.6, w: 1, h: 0.6 } : { x: d ? l : l - 0.6, y: t, w: 0.6, h: 1 };
          /* (0.11.1, bug check 11: a garderobe on the wall round the corner reached into the window's square, and the build was refused) */
          const deep = o === "h" ? { x: t, y: d ? l : l - 1, w: 1, h: 1 } : { x: d ? l : l - 1, y: t, w: 1, h: 1 };
          if (clear && f.pieces.some(q => !kindOf(q).flat && !kindOf(q).hung && !q.on && hit(q, deep))) return false;
          return !f.pieces.some(q => (q.kind === "chimney" && hit(q, outS)) || (kindOf(q).tall && hit(q, deep)) || ((q.kind === "spiral" || ((q.z ?? 0) > 3 && !(beds && /^(bed|bunk)$/.test(q.kind)))) && hit(q, inS))); };
        const t = ts.find(ok(false, true)) ?? ts.find(ok(false)) ?? ts.find(ok(true));
        if (t === undefined) continue;
        f.openings.push({ kind: "window", ...unitOp(o, l, t), ...(slit ? { slit: true, label: "an arrow slit" } : { label: "a narrow window onto the court" }) });
        if (!all) return;
      }
    };
    const rooms = f.rooms.filter(r => !r.inWall && !OPEN_TOP.has(r.purpose));
    for (const r of rooms.filter(r => r.purpose === "bedroom" || r.purpose === "bunkroom")) light(r, free, false);
    if (!loops || f.id === "cellar") continue;
    /* (none on the ground toward the side curtain: it would look at the curtain's foot ten feet away, Fable review 72; from the first storey up it covers the walk) */
    const outer = (faces ?? (f.id === "top" ? ["s", "n", wallSide] : f.id === "upper" ? ["s", wallSide] : ["s"])).map(side => [side, true]);
    for (const r of rooms.filter(r => r.w * r.h >= 6 && !/^(stairway|corridor)$/.test(r.purpose))) light(r, outer, true);
  }
}
/** 0.11.1 (bug check, 11): a building's fires are placed before its neighbours stand, so a stack could reach a hair into the square before a
    wall tower's door, and the whole castle was refused. Such a stack moves along its wall, on every floor it rises through, just clear of the
    square; never so far (half its own width) that it leaves the fire behind it. */
function clearStacks(place) {
  const over = (a, b) => [Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)], doors = place.floors.map(f => f.openings.filter(o => o.kind === "door").flatMap(openingSquares));
  const same = (p, q) => p.kind === "chimney" && Math.abs(p.x - q.x) < 0.01 && Math.abs(p.y - q.y) < 0.01 && p.w === q.w && p.h === q.h;
  for (const f of place.floors) for (const c of f.pieces.filter(p => p.kind === "chimney")) {
    const at = { ...c }, stack = place.floors.map(g => g.pieces.filter(p => same(p, at))), along = c.w >= c.h ? "x" : "y", k = along === "x" ? 0 : 1, len = along === "x" ? c.w : c.h;
    for (const sq of doors.flatMap((ds, i) => (stack[i].length ? ds : []))) { const o = over(c, sq); if (o[0] <= 0.01 || o[1] <= 0.01 || o[k] > len / 2) continue;
      const by = (c[along] + len / 2 < sq[along] + sq[along === "x" ? "w" : "h"] / 2 ? -1 : 1) * (o[k] + 0.02); for (const p of stack.flat()) p[along] = Math.round((p[along] + by) * 1000) / 1000; }
  }
}
/** One arrow slit in a run of two squares or more: the square farthest from the box's corners, never one with a spiral stair's square
    behind it (`spiral`: a set of "x,y") or on `taken` ("o|l|t"). */
function slitIn(run, B, spiral, taken = new Set()) {
  if (run.t1 - run.t0 < 2) return null;
  let best = null;
  for (let t = run.t0; t < run.t1; t++) {
    const op = unitOp(run.o, run.l, t); if (spiral.has(k2c(...insideSq(op, B))) || taken.has(`${run.o}|${run.l}|${t}`)) continue;
    const s = Math.min(t - run.B0, run.B1 - t - 1) - Math.abs(t + 0.5 - (run.t0 + run.t1) / 2) * 0.01;
    if (!best || s > best.s + 1e-9) best = { s, op };
  }
  return best ? { kind: "window", slit: true, label: "an arrow slit", ...best.op } : null;
}
/** The four (large: six) wall towers: each one's box, the ward square it reaches into (its spiral goes in the corner nearest it), its door
    from the ward (a back corner's in its face to the ward's side, a front corner's in the face toward the gate, a mid-wall one's in the
    middle of its inner face) and its doors onto the walk (onto the walk's inner row or column of each stretch it joins). */
function towerSpecs({ X0, Y0, X1, Y1, xi0, yi0, xi1, yi1, mid }) {
  const L = [
    { id: "tower-nw", box: { x: X0 - 2, y: Y0 - 2 }, ward: [xi0, yi0], door: unitOp("h", yi0 + 1, xi0), walks: [unitOp("v", X0 + 3, Y0 + 1), unitOp("h", Y0 + 3, X0 + 1)] },
    { id: "tower-ne", box: { x: X1 - 3, y: Y0 - 2 }, ward: [xi1 - 1, yi0], door: unitOp("h", yi0 + 1, xi1 - 1), walks: [unitOp("v", X1 - 3, Y0 + 1), unitOp("h", Y0 + 3, X1 - 2)] },
    { id: "tower-sw", box: { x: X0 - 2, y: Y1 - 3 }, ward: [xi0, yi1 - 1], door: unitOp("v", xi0 + 1, yi1 - 1), walks: [unitOp("h", Y1 - 3, X0 + 1), unitOp("v", X0 + 3, Y1 - 2)] },
    { id: "tower-se", box: { x: X1 - 3, y: Y1 - 3 }, ward: [xi1 - 1, yi1 - 1], door: unitOp("v", xi1 - 1, yi1 - 1), walks: [unitOp("h", Y1 - 3, X1 - 2), unitOp("v", X1 - 3, Y1 - 2)] }];
  if (mid != null) L.push(
    { id: "tower-w", box: { x: X0 - 2, y: mid }, ward: [xi0, mid + 2], door: unitOp("v", xi0 + 1, mid + 2), walks: [unitOp("h", mid, X0 + 1), unitOp("h", mid + TOWER_ROOM, X0 + 1)], mid: true },
    { id: "tower-e", box: { x: X1 - 3, y: mid }, ward: [xi1 - 1, mid + 2], door: unitOp("v", xi1 - 1, mid + 2), walks: [unitOp("h", mid, X1 - 2), unitOp("h", mid + TOWER_ROOM, X1 - 2)], mid: true });
  for (const s of L) { Object.assign(s.box, { w: TOWER_ROOM, h: TOWER_ROOM }); s.ring = { x: s.box.x - WALLS.walltower, y: s.box.y - WALLS.walltower, w: TOWER, h: TOWER }; }
  /* castles part 3 (Rhea, 2026-12-19: "Yes, share one tower painting"): the towers of a set are exact images of its master (TOWER_SETS) */
  for (const s of L) Object.assign(s, TOWER_SETS[s.id]);
  return L;
}
/** Castles part 3 (Rhea's decision of 2026-12-19, "Yes, share one tower painting"; design doc "Fewer paintings: matching parts share one
    painting"): the wall towers come in sets whose towers are exact images of one master: the corner set (tower-nw the master; ne its
    mirror left to right; sw turned a quarter (x and y swapped about the tower's own diagonal, then mirrored top to bottom); se sw mirrored
    left to right) and, at large, the mid-wall set (tower-w the master, tower-e its mirror). `m` is the transform about the tower's middle,
    [a, b, c, d]: a point (u, v) from the middle goes to (a u + b v, c u + d v). The master is built and furnished once; every other tower of
    its set is the furnished master laid through `m` (`imageShell`), and painted with the master's painting laid the same way (frame.mjs). */
export const TOWER_SETS = {
  "tower-nw": { set: "corner", master: "tower-nw", m: [1, 0, 0, 1] }, "tower-ne": { set: "corner", master: "tower-nw", m: [-1, 0, 0, 1] },
  "tower-sw": { set: "corner", master: "tower-nw", m: [0, 1, -1, 0] }, "tower-se": { set: "corner", master: "tower-nw", m: [0, -1, -1, 0] },
  "tower-w": { set: "mid", master: "tower-w", m: [1, 0, 0, 1] }, "tower-e": { set: "mid", master: "tower-w", m: [-1, 0, 0, 1] } };
const DIRS = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] };
/** A direction ("n", "s", "w", "e") through the transform `m`. */
export const turnFace = (f, m) => { const d = DIRS[f]; if (!d) return f; const v = [m[0] * d[0] + m[1] * d[1], m[2] * d[0] + m[3] * d[1]]; return Object.keys(DIRS).find(k => DIRS[k][0] === v[0] && DIRS[k][1] === v[1]); };
const WORD_DIR = { north: "n", south: "s", west: "w", east: "e" }, DIR_WORD = { n: "north", s: "south", w: "west", e: "east" };
/** Words that name a side turned with the transform (the gatehouse's `mirrorShell` does west and east). */
export const turnWords = (t, m) => typeof t !== "string" ? t : t.replace(/\b(north|south|west|east)(ern)?\b/g, (w, d, ern) => `${DIR_WORD[turnFace(WORD_DIR[d], m)]}${ern ?? ""}`);
/** A point, a rectangle and a whole furnished shell through the transform `m` about (cx, cy): rooms, walls, openings, pieces (their w and h
    swapped by a quarter turn, their faces turned), lights, stairs with their foot and head faces, and every side's name in their words. */
export function imagePoint(p, m, cx, cy) { const u = p[0] - cx, v = p[1] - cy; return [r3(cx + m[0] * u + m[1] * v), r3(cy + m[2] * u + m[3] * v)]; }
export function imageRect(r, m, cx, cy) { const a = imagePoint([r.x, r.y], m, cx, cy), b = imagePoint([r.x + r.w, r.y + r.h], m, cx, cy);
  return { ...r, x: Math.min(a[0], b[0]), y: Math.min(a[1], b[1]), w: r3(Math.abs(b[0] - a[0])), h: r3(Math.abs(b[1] - a[1])) }; }
export function imageShell(sh, m, cx, cy) {
  const P = p => imagePoint(p, m, cx, cy), R = r => imageRect(r, m, cx, cy), F = f => turnFace(f, m), Wd = t => turnWords(t, m);
  const words = x => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, k === "label" || k === "surface" ? Wd(v) : v]));
  return { ...sh, stairs: (sh.stairs ?? []).map(s => ({ ...R(s), footFace: F(s.footFace), headFace: F(s.headFace) })),
    floors: sh.floors.map(f => ({ ...f, rooms: f.rooms.map(r => words(R(r))), walls: f.walls.map(w => ({ ...w, a: P(w.a), b: P(w.b) })),
      openings: f.openings.map(o => words({ ...o, a: P(o.a), b: P(o.b) })),
      pieces: f.pieces.map(p => words({ ...R(p), ...(p.face ? { face: F(p.face) } : {}), ...(p.head ? { head: F(p.head) } : {}) })),
      lights: (f.lights ?? []).map(l => { const [x, y] = P([l.x, l.y]); return { ...l, x, y }; }), ...(f.roofs ? { roofs: f.roofs.map(R) } : {}) })) };
}
/** The fixed furnishing seed of a tower set's master (castles part 3): by its set, the means and the condition only, so a tower looks the
    same in every castle of that means and condition (not the brief's seed, the layout number or the size). */
export const towerSeed = (set, brief) => hashOf(`walltower|${set}|${brief.means}|${brief.condition}`);
/** A tower's spiral: the corner nearest its ward square whose squares and open side are clear of every door's inside square (a corner
    tower's own ward corner holds its door, so the stair takes a corner beside it; a mid-wall tower's ward corners hold its walk doors, so
    an outer corner). */
function towerSpiral(B, ward, doors) {
  const blocked = new Set(doors.map(o => k2c(...insideSq(o, B)))), cands = [];
  for (const [cx, cy] of [[B.x, B.y], [B.x + B.w - SPIRAL, B.y], [B.x, B.y + B.h - SPIRAL], [B.x + B.w - SPIRAL, B.y + B.h - SPIRAL]])
    for (const face of [cy === B.y ? "s" : "n", cx === B.x ? "e" : "w"]) {
      const S = { x: cx, y: cy, face };
      if ([...spiralSquares(S), ...spiralFront(S)].some(p => blocked.has(k2c(...p)))) continue;
      cands.push({ S, d: Math.hypot(cx + 1 - ward[0] - 0.5, cy + 1 - ward[1] - 0.5) });
    }
  return cands.sort((a, b) => a.d - b.d)[0]?.S ?? null;
}
/** A fighting room's bench and weapon rack against its walls, clear of the line between its two doors (the squares between their inside
    squares), of its spiral and the squares before it, and (the rack, tall) of its slits; each as far from the doors as it goes. Placed by
    the shell (`keep`), so the furnishing takes them as its own steps. */
function wayPieces(B, ins, S, slits, prefix) {
  const bad = new Set([...spiralSquares(S), ...spiralFront(S)].map(p => k2c(...p))), spiral = spiralSquares(S).map(([x, y]) => ({ x, y, w: 1, h: 1 }));
  const [a, b] = ins; for (let x = Math.min(a[0], b[0]); x <= Math.max(a[0], b[0]); x++) for (let y = Math.min(a[1], b[1]); y <= Math.max(a[1], b[1]); y++) bad.add(k2c(x, y));
  const wins = new Set(slits.map(o => k2c(...insideSq(o, B)))), out = [];
  const hit = (p, q, m = 0) => p.x < q.x + q.w + m && q.x < p.x + p.w + m && p.y < q.y + q.h + m && q.y < p.y + p.h + m;
  const squares = p => { const s = []; for (let x = Math.floor(p.x); x < p.x + p.w - 1e-6; x++) for (let y = Math.floor(p.y); y < p.y + p.h - 1e-6; y++) s.push(k2c(x, y)); return s; };
  const put = (step, tall) => {
    let best = null;
    for (const side of ["n", "s", "w", "e"]) {
      const along = side === "n" || side === "s", L = along ? B.w : B.h;
      for (let t = 0.1; t + step.w <= L - 0.1 + 1e-9; t += 0.5) {
        const p = along ? { x: B.x + t, y: side === "n" ? B.y + 0.05 : B.y + B.h - 0.05 - step.h, w: step.w, h: step.h } : { x: side === "w" ? B.x + 0.05 : B.x + B.w - 0.05 - step.h, y: B.y + t, w: step.h, h: step.w };
        const face = { n: "s", s: "n", w: "e", e: "w" }[side], zone = face === "s" ? { x: p.x, y: p.y + p.h, w: p.w, h: 1 } : face === "n" ? { x: p.x, y: p.y - 1, w: p.w, h: 1 } : face === "e" ? { x: p.x + p.w, y: p.y, w: 1, h: p.h } : { x: p.x - 1, y: p.y, w: 1, h: p.h };
        if (squares(p).some(k => bad.has(k) || (tall && wins.has(k)))) continue;
        if (out.some(q => hit(p, q, 0.1) || hit(zone, q) || hit(q.zone, p)) || spiral.some(q => hit(zone, q))) continue;
        const d = Math.min(...ins.map(([x, y]) => Math.hypot(p.x + p.w / 2 - x - 0.5, p.y + p.h / 2 - y - 0.5)));
        if (!best || d > best.d + 1e-9) best = { d, p: { ...p, face }, zone };
      }
    }
    if (best) out.push({ ...step, x: r3(best.p.x), y: r3(best.p.y), w: best.p.w, h: best.p.h, face: best.p.face, keep: true, zone: best.zone });
  };
  put({ id: `${prefix}-rack`, kind: "rack", label: "a rack of spears and crossbows", w: 1.4, h: 0.4, z: 6, color: "#5b4129" }, true);
  put({ id: `${prefix}-bench`, kind: "bench", label: "a plain bench along the wall for the watch", w: 1.6, h: 0.5, z: 1.8, color: "#8a5e38" }, false);
  /* Fable review 26 (C1-2): the bolts for the crossbows the room fights with, against a wall clear of the way through */
  put({ id: `${prefix}-bolts`, kind: "barrel", label: "a barrel of crossbow bolts", w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" }, false);
  return out.map(({ zone, ...p }) => p);
}
/** Fable review 26 (C1-1: the medium gate guardroom held no table and no seat, its guards had nowhere to sit): the gate guardroom's
    pieces, placed by the shell so the way from its ward door (its north-west square) down to the spiral in its south-west corner stays clear
    (the guardroom laid out on the west of the passage; `mirrorShell` turns it): the watch's table against the passage wall with its bench
    beside it, the rack of spears against the ward wall beside the door, the barrel of bolts in the corner by the passage wall. `W` the
    guardroom's box. The kit's steps of the same ids stand for them (furnish.mjs `gateguard`). */
function guardPieces(W, lived) {
  const ex = W.x + W.w;
  return [
    { id: "gg-table", kind: "table", label: lived ? "the gate watch's table with a dice cup and a jug, against the passage wall" : "the gate watch's table, grey with dust, against the passage wall", x: r3(ex - 0.85), y: r3(W.y + 1.6), w: 0.8, h: 1.3, z: 2.5, color: "#8a5e38", face: "w", keep: true },
    { id: "gg-bench", kind: "bench", label: "a bench at the gate watch's table", x: r3(ex - 1.45), y: r3(W.y + 1.65), w: 0.45, h: 1.2, z: 1.8, color: "#8a5e38", face: "e", part: "gg-table", keep: true },
    { id: "gg-rack", kind: "rack", label: "a rack of spears and halberds", x: r3(W.x + 1.1), y: r3(W.y + 0.05), w: 1.4, h: 0.4, z: 6, color: "#5b4129", face: "s", keep: true },
    { id: "gg-bolts", kind: "barrel", label: "a barrel of crossbow bolts", x: r3(ex - 0.85), y: r3(W.y + W.h - 0.85), w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", keep: true }
  ];
}
/** A shell moved by whole squares (to build in a frame of its own and furnish it there). */
const shiftShell = (sh, dx, dy) => ({ ...sh, stairs: sh.stairs.map(s => ({ ...s, x: s.x + dx, y: s.y + dy })), floors: sh.floors.map(f => ({ ...f,
  rooms: f.rooms.map(r => ({ ...r, x: r.x + dx, y: r.y + dy })), walls: f.walls.map(w => ({ ...w, a: [w.a[0] + dx, w.a[1] + dy], b: [w.b[0] + dx, w.b[1] + dy] })),
  openings: f.openings.map(o => ({ ...o, a: [o.a[0] + dx, o.a[1] + dy], b: [o.b[0] + dx, o.b[1] + dy] })), pieces: f.pieces.map(p => ({ ...p, x: r3(p.x + dx), y: r3(p.y + dy) })),
  lights: f.lights.map(l => ({ ...l, x: r3(l.x + dx), y: r3(l.y + dy) })) })) });
/** A work's shell (built in the map's squares, `B` the box of its rooms) furnished in a frame of its own three squares round it, then set in its ring
    of solid stone (strong.mjs `wrapRing`: `T` squares thick, `openEdges` as [o, l, t] in the map's squares), and set back: { b, ox, oy }. */
function furnishWork(sh, B, id, kind, brief, seed, { T, the, openEdges = {} }) {
  const ox = B.x - 3, oy = B.y - 3, local = shiftShell({ ...sh, cols: B.w + 6, rows: B.h + 6 }, -ox, -oy);
  const f = furnish({ ...local, id, brief: { kind, means: brief.means, site: "castle" } }, { seed });
  const edges = Object.fromEntries(Object.entries(openEdges).map(([k, es]) => [k, es.map(([o, l, t]) => `${o}|${l - (o === "h" ? oy : ox)}|${t - (o === "h" ? ox : oy)}`)]));
  return { b: { ...f, ...wrapRing(f, { x: 3, y: 3, w: B.w, h: B.h }, T, { the, openEdges: edges, moveSlits: false }) }, ox, oy };
}
/* a square of solid stone between a gate's passage and the rooms beside it (0.16.0), `x` its column in box B, open one square through at row `y`:
   { rooms, walls, openings }: the leaf on its line `leaf`, an open arch on the other */
function spineOf(id, B, x, y, leaf, door, the) {
  const st = (n, y0, h) => (h > 0 ? [{ id: `${id}${n}`, purpose: "wallstone", zone: "wall", solid: true, ring: true, label: `the solid stone of ${the}'s wall beside the passage`, x, y: y0, w: 1, h, floor: "walltop" }] : []);
  const walls = [{ a: [x, B.y], b: [x, B.y + B.h], kind: "outer" }, { a: [x + 1, B.y], b: [x + 1, B.y + B.h], kind: "outer" }]; if (y == null) return { rooms: st("", B.y, B.h), walls, openings: [] };
  return { rooms: [...st("", B.y, y - B.y), ...st("-2", y + 1, B.y + B.h - y - 1), { id: `${id}-way`, purpose: "wallpass", zone: "wall", inWall: true, ring: true, label: `the passage through the thickness of the wall at ${door.label}`, x, y, w: 1, h: 1, floor: "stone" }],
    walls: [...walls, ...[y, y + 1].filter(l => l > B.y && l < B.y + B.h).map(l => ({ a: [x, l], b: [x + 1, l], kind: "outer" }))],
    openings: [{ kind: "door", ...unitOp("v", leaf, y), ...door }, { kind: "gap", ...unitOp("v", leaf === x ? x + 1 : x, y), way: true, label: "the open inner end of the passage through the wall" }] };
}
const lvl = (id, elev, rooms, walls, openings, outside) => ({ id, name: LEVEL_NAMES[id], elev, height: 10, outside, rooms, walls, openings, pieces: [], lights: [] });
/** A wall tower (design doc "Castles, part 2", the wall): a five-square tower, one room a floor round a spiral stair: its store on the
    ground (a door to the ward, no slits), the guardroom above with a slit in every outward face, the fighting room at the walk's level
    with a stout door onto each stretch of walk it joins and slits outward, its open roof behind a parapet with the stair's turret. */
function towerShell(spec, O, brief) {
  const B = spec.box, S = towerSpiral(B, spec.ward, [spec.door, ...spec.walks]);
  if (!S) throw new Error(`The ${spec.id.replace("-", " ")} has no corner for its spiral stair; try another layout number.`);
  const sp = new Set(spiralSquares(S).map(p => k2c(...p))), slits = outwardRuns(B, O).map(r => slitIn(r, B, sp)).filter(Boolean);
  const room = (id, purpose, kit, zone, label) => ({ id, purpose, kit, zone, label, ...B, floor: "stone" });
  const g = lvl("ground", 0, [room("store", "store", "wtstore", "service", "the wall tower's store")], sides(B, "outer"), [{ kind: "door", ...spec.door, front: true, label: "the wall tower's door from the ward" }], "yard");
  const u = lvl("upper", 10, [room("upper-guard", "guardroom", "towerguard", "public", "the wall tower's guardroom")], sides(B, "outer"), slits.map(o => ({ ...o })), "below");
  const t = lvl("top", 20, [room("top-walk", "towerwalk", "towerwalk", "wall", "the wall tower's fighting room on the walk")], sides(B, "outer"),
    [...spec.walks.map(o => ({ kind: "door", ...o, walk: true, label: "the tower's stout iron-bound door onto the wall walk" })), ...slits.map(o => ({ ...o }))], "below");
  const f4 = lvl("fourth", 30, [room("fourth-roof", "rooftop", "towertop", "public", "the wall tower's open roof")], sides(B, "parapet"), [], "below");
  t.pieces.push(...wayPieces(B, spec.walks.map(o => insideSq(o, B)), S, slits, "tw"));
  const { stairs, pieces } = spiralStair(S, ["ground", "upper", "top", "fourth"], { turret: true });
  for (const L of [g, u, t, f4]) L.pieces.push(pieces[L.id]);
  return { stairs, floors: [g, u, t, f4] };
}
/** The gatehouse (design doc "Castles, part 2", the gatehouse), laid out with the guardroom on the west and mirrored when it stands on the
    east (`east`, column A's side): the passage two squares wide through the middle, the leaves at its outer face, a portcullis a square
    behind them (large: a second a square before the ward's arch), the guardroom with its spiral in its outer corner away from the passage
    and the porter's lodge (large: with the arms store behind it and a second spiral), each with a door to the ward in its inner face; over
    them the winch room the whole gatehouse, its winch over the passage's outer end and two murder holes; at the walk's level the open
    fighting platform behind a parapet, open to the walk both sides (large: a walk room in each gate tower, doors onto the walk and onto the
    platform between them, their open tops a storey up). `GH` its box, `gx` the passage's west edge. */
function gatehouseShell(GH, gx, { size, yi1, east }, brief) {
  const D = GATEHOUSE[size], large = size === "large", yOut = GH.y + GH.h, st = GATE_STATS[brief.means] ?? GATE_STATS.comfortable, lived = brief.condition !== "abandoned";
  const state = brief.gate ?? "shut", W = { x: GH.x, y: GH.y, w: D.room, h: GH.h }, P = { x: gx, y: GH.y, w: 2, h: GH.h }, E = { x: gx + 3, y: GH.y, w: D.room, h: GH.h };
  const T2 = WALLS.gatehouse, spines = (id, y = null, door = null) => [spineOf(`${id}-w`, GH, gx - 1, y, gx, door, "the gatehouse"), spineOf(`${id}-e`, GH, gx + 2, y, gx + 2, door, "the gatehouse")];
  const S1 = { x: GH.x, y: yOut - 2, face: "n" }, S2 = large ? { x: GH.x + GH.w - 2, y: yOut - 2, face: "n" } : null;
  const sp = new Set([S1, S2].filter(Boolean).flatMap(S => spiralSquares(S).map(p => k2c(...p))));
  const room = (id, purpose, kit, zone, label, R, floor = "stone") => ({ id, purpose, ...(kit ? { kit } : {}), zone, label, ...R, floor });
  /* the ground */
  const gRooms = [room("guard", "guardroom", "gateguard", "public", "the gate guardroom", W), room("passage", "gate", null, "public", `the gate passage through the gatehouse, the murder holes dark in its vaulted roof`, P)];
  if (large) gRooms.push(room("lodge", "lodge", "porter", "public", "the porter's lodge", { ...E, h: 3 }), room("arms", "store", "gatearms", "service", "the gatehouse's arms store", { ...E, y: GH.y + 3, h: 3 }));
  else gRooms.push(room("lodge", "lodge", "porter", "public", "the porter's lodge", E));
  const gs = spines("spine"); gRooms.push(...gs.flatMap(q => q.rooms));
  const pLines = [yOut - 1, ...(large ? [GH.y + 1] : [])];
  const gWalls = [...sides(GH, "outer"), ...gs.flatMap(q => q.walls), ...pLines.map(l => ({ a: [gx, l], b: [gx + 2, l], kind: "inner" })),
    ...(large ? [{ a: [E.x, GH.y + 3], b: [E.x + E.w, GH.y + 3], kind: "inner" }] : [])];
  const leafState = state === "open" ? { open: true } : state === "barred" ? { locked: true } : {}, upState = state === "barred" ? { locked: true } : { open: true };
  const gOpen = [...[0, 1].map(k => ({ kind: "door", a: [gx + k, yOut], b: [gx + k + 1, yOut], front: true, pair: "gate", label: "the castle's gateway through the gatehouse", leaf: st.leaf, stats: { ...st.gate }, ...leafState })),
    { kind: "gap", a: [gx, GH.y], b: [gx + 2, GH.y], label: "the inner arch of the gate passage, open to the ward" },
    ...pLines.map((l, i) => ({ kind: "portcullis", a: [gx, l], b: [gx + 2, l], label: `${st.words}${i ? ", the inner one before the ward's arch" : ""}, ${state === "barred" ? "down and locked" : "raised in its slot"}`, stats: { ...st.portcullis }, ...upState })),
    { kind: "door", ...unitOp("h", GH.y, GH.x), label: "the door of the gate guardroom, from the ward" },
    { kind: "door", ...unitOp("h", GH.y, GH.x + GH.w - 1), label: "the door of the porter's lodge, from the ward" },
    ...(large ? [{ kind: "door", ...unitOp("h", GH.y + 3, E.x + 1), label: "the door between the porter's lodge and the arms store" }] : [])];
  /* 0.16.0 (Fable review 71): a slit from each gate room down the approach, and from the towers' outward sides, so the watch sees who stands at the gate */
  const stubs = outwardRuns(GH, { x: -1e4, y: -1e4, w: 2e4, h: yOut - D.out + T2 + 1e4 }).filter(r => r.o === "v").map(r => slitIn(r, GH, sp)).filter(Boolean);
  gOpen.push(...[W, E].map(F => slitIn({ o: "h", l: yOut, t0: F.x, t1: F.x + F.w, B0: F.x, B1: F.x + F.w }, GH, sp)).filter(Boolean), ...stubs.map(o => ({ ...o })));
  const g = lvl("ground", 0, gRooms, gWalls, gOpen, "yard");
  g.pieces.push(...guardPieces(W, lived));
  /* the first storey: the winch room, slits in the front face (none with a spiral behind it), at large in the gate towers' outward sides */
  /* (Fable review 26: and one over the passage itself, so the winch room shoots down on whoever stands at the leaves; the ten-wide medium
     winch room's front wall was bare for four squares without it) */
  const front = [W, P, E].map(F => slitIn({ o: "h", l: yOut, t0: F.x, t1: F.x + F.w, B0: F.x, B1: F.x + F.w }, GH, sp)).filter(Boolean);
  const u = lvl("upper", 10, [room("upper-winch", "winchroom", large ? "winchroomL" : "winchroom", "public", "the winch room over the gate passage", GH)], sides(GH, "outer"), [...front, ...stubs].map(o => ({ ...o })), "below");
  const winch = (id, y, which) => ({ id, kind: "winch", label: `the portcullis winch${which}: a great wooden drum on a frame, its chains running down through a slot in the floor`, x: gx - 0.3, y: r3(y), w: 2.6, h: 0.8, z: 4, color: "#6e4a2c", keep: true });
  const rowA = GH.y + (large ? 2 : 1), rowB = large ? rowA + 1 : yOut - 1;   /* (0.16.0: medium's second hole over the trap between the leaves and the portcullis) */
  u.pieces.push(winch("winch", yOut - 1.95, large ? " of the outer portcullis" : ""), ...(large ? [winch("winch-2", GH.y + 0.1, " of the inner portcullis")] : []),
    ...[0, 1].map(i => ({ id: `grate-${i + 1}`, kind: "grate", label: "a murder hole: an iron grate in the floor over the gate passage", x: gx + 0.1, y: [rowA, rowB][i] + 0.1, w: 1.8, h: 0.8, z: 0.1, color: "#3a3a3c", keep: true })),
    { id: "cauldron", kind: "cauldron", label: lived ? "an iron cauldron on an iron trivet over a brazier of glowing coals, for boiling water or pitch to pour down the murder holes" : "a rusted iron cauldron on an iron trivet over a cold brazier, by the murder holes", x: gx - 0.95, y: rowA + 0.5, w: 0.9, h: 0.9, z: 3, color: "#2e3033", lit: lived, keep: true },
    { id: "stones", kind: "rubble", label: "a pile of round stones to drop through the murder holes", x: gx + 2.1, y: rowA + 0.5, w: 1.0, h: 0.9, z: 1.5, color: "#8a847a", keep: true });
  /* the walk's level */
  const braz = (id, x, y) => ({ id, kind: "brazier", label: lived ? "an iron brazier on the gatehouse's platform, burning" : "a rusted iron brazier on the gatehouse's platform, cold and full of old ash", x: r3(x), y: r3(y), w: 0.6, h: 0.6, z: 3, color: "#2e3033", lit: lived, keep: true, rim: "s" });
  const bell = (x, y) => ({ id: "bell", kind: "alarmbell", label: lived ? "the castle's alarm bell, hung from a small iron frame on the gatehouse's platform" : "the castle's alarm bell, green with age, hung from a rusted iron frame on the gatehouse's platform", x: r3(x), y: r3(y), w: 0.6, h: 0.6, z: 6, color: "#5a5048", keep: true, rim: "n" });
  const bolts = (x, y) => ({ id: "bolts", kind: "crate", label: lived ? "a lidded crate of crossbow bolts by the parapet" : "an empty, split crate by the parapet", x: r3(x), y: r3(y), w: 0.8, h: 0.6, z: 1.5, color: "#6b4e30", keep: true, rim: "s" });
  let t, f4 = null; const yWalk = yi1;
  if (!large) {
    /* (open onto the walk on both sides along the walk's rows: `gateRing`) */
    t = lvl("top", 20, [room("top-platform", "gateplatform", "gateplatform", "wall", "the gatehouse's fighting platform over the gate, behind its parapet", GH)], sides(GH, "parapet"), [], "below");
    t.pieces.push(braz("brazier-1", gx - 0.8, yOut - 0.75), braz("brazier-2", gx + 2.2, yOut - 0.75), bolts(gx + 3.1, yOut - 0.7), bell(gx + 0.7, GH.y + 0.2));
  } else {
    const TW = { ...W }, TE = { ...E }, ts = spines("top-spine", yWalk, { label: "the gate tower's door onto the platform over the gate" });
    t = lvl("top", 20, [room("top-walk-w", "towerwalk", "gatewalkw", "wall", "the west gate tower's fighting room", TW), room("top-walk-e", "towerwalk", "gatewalke", "wall", "the east gate tower's fighting room", TE),
      room("top-platform", "gateplatform", "gateplatformL", "wall", "the gatehouse's fighting platform over the gate, between its towers", P), ...ts.flatMap(q => q.rooms)],
      [...sides({ ...TW, w: TW.w + 1 }, "outer").filter(w => w.a[0] === TW.x || w.b[0] === TW.x), ...sides({ ...TE, x: TE.x - 1, w: TE.w + 1 }, "outer").filter(w => Math.max(w.a[0], w.b[0]) === TE.x + TE.w), ...ts.flatMap(q => q.walls), { a: [gx, GH.y], b: [gx + 2, GH.y], kind: "parapet" }, { a: [gx, yOut], b: [gx + 2, yOut], kind: "parapet" }],
      [{ kind: "door", ...unitOp("v", GH.x, yWalk), walk: true, label: "the gate tower's stout iron-bound door onto the wall walk" }, { kind: "door", ...unitOp("v", GH.x + GH.w, yWalk), walk: true, label: "the gate tower's stout iron-bound door onto the wall walk" },
        ...ts.flatMap(q => q.openings),
        ...[TW, TE].map(F => slitIn({ o: "h", l: yOut, t0: F.x, t1: F.x + F.w, B0: F.x, B1: F.x + F.w }, GH, sp)).filter(Boolean)], "below");
    const wins = t.openings.filter(o => o.slit);
    t.pieces.push(...wayPieces(TW, [[GH.x, yWalk], [gx - 2, yWalk]], S1, wins, "gw-w"), ...wayPieces(TE, [[gx + 3, yWalk], [GH.x + GH.w - 1, yWalk]], S2, wins, "gw-e"),
      braz("brazier-1", gx + 0.2, yOut - 0.8), bolts(gx + 1.0, yOut - 0.75), bell(gx + 0.7, GH.y + 0.2));
    Object.assign(TW, { w: TW.w + 1 }); Object.assign(TE, { x: TE.x - 1, w: TE.w + 1 });   /* (the open tops lie over the passage's side walls too) */
    f4 = lvl("fourth", 30, [room("fourth-roof-w", "rooftop", "towertop", "public", "the west gate tower's open roof", TW), room("fourth-roof-e", "rooftop", "towertop", "public", "the east gate tower's open roof", TE)], [...sides(TW, "parapet"), ...sides(TE, "parapet")], [], "below");
  }
  for (const p of t.pieces.filter(q => q.kind === "brazier" && lived)) t.lights.push({ kind: "brazier", fixture: p.id, x: r3(p.x + p.w / 2), y: r3(p.y + p.h / 2), bright: 20, dim: 40, color: "#ff9a40" });
  const floors = [g, u, t, ...(f4 ? [f4] : [])], ids = floors.map(f => f.id), stairs = [];
  for (const [i, S] of [S1, S2].filter(Boolean).entries()) { const s = spiralStair(S, ids, { id: i ? "stair-spiral-2" : "stair-spiral", turret: true }); stairs.push(...s.stairs); for (const L of floors) L.pieces.push(s.pieces[L.id]); }
  const sh = { stairs, floors };
  return east ? mirrorShell(sh, 2 * GH.x + GH.w) : sh;
}
/** Castles part 4, slice H (Fable, ledger L37-1): the great castle's inner gate tower, `IG` its box straddling the cross wall (its north
    face the cross wall's inner face, three squares proud of its outer face), laid out with the solid flank on the west and mirrored when
    `mirror`: a one-square solid flank, the passage two squares wide (its two leaves at the outer face, a portcullis a square behind them at
    grand, an open arch at the inner face), the guard room on the east with the spiral in its outer corner against the far wall and its door
    from the passage at the inner end; over them the guard chamber, the whole tower (the wall tower's guardroom kit), slits in its outward
    face and its flank. Its top is a flat roof (castle.mjs's roofs). */
function innerGateShell(IG, gx, mirror, brief) {
  const st = GATE_STATS[brief.means] ?? GATE_STATS.comfortable, px = IG.x, yS = IG.y + IG.h, G = { x: px + 3, y: IG.y, w: IG.x + IG.w - px - 3, h: IG.h };
  const sw = spineOf("spine", IG, px + 2, IG.y, px + 2, { label: "the door of the inner gate's guard room, from the passage" }, "the inner gate tower");
  const S = { x: G.x + G.w - SPIRAL, y: yS - SPIRAL, face: "n" }, sp = new Set(spiralSquares(S).map(p => k2c(...p))), state = brief.gate ?? "shut";
  const room = (id, purpose, kit, zone, label, R, floor = "stone") => ({ id, purpose, ...(kit ? { kit } : {}), zone, label, ...R, floor });
  const g = lvl("ground", 0, [...sw.rooms, room("passage", "gate", null, "public", "the inner gate's passage through the gate tower, its vault dark overhead", { x: px, y: IG.y, w: 2, h: IG.h }), room("guard", "gatenook", "innergate", "service", "the inner gate's guard room", G)],
    [...sides(IG, "outer"), ...sw.walls, ...(brief.means === "grand" ? [{ a: [px, yS - 1], b: [px + 2, yS - 1], kind: "inner" }] : [])],
    [...[0, 1].map(k => ({ kind: "door", a: [px + k, yS], b: [px + k + 1, yS], pair: "inner-gate", label: "the inner gate's leaves, at the gate tower's outer face", leaf: st.leaf, stats: { ...st.gate }, ...(state === "open" ? { open: true } : {}) })),
      { kind: "gap", a: [px, IG.y], b: [px + 2, IG.y], label: "the inner gate tower's arch, open to the inner ward" },
      ...(brief.means === "grand" ? [{ kind: "portcullis", a: [px, yS - 1], b: [px + 2, yS - 1], label: `${st.words}, ${state === "barred" ? "down and locked" : "raised in its slot"}`, stats: { ...st.portcullis }, ...(state === "barred" ? { locked: true } : { open: true }) }] : []),
      ...sw.openings], "yard");
  const slits = [slitIn({ o: "h", l: yS, t0: px, t1: px + 2, B0: IG.x, B1: IG.x + IG.w }, IG, sp), slitIn({ o: "v", l: IG.x, t0: IG.y + CURTAIN_T, t1: yS, B0: IG.y, B1: yS }, IG, sp)].filter(Boolean);
  const u = lvl("upper", 10, [room("upper-guard", "guardroom", "towerguard", "public", "the inner gate tower's guard chamber over the passage", IG)], sides(IG, "outer"), slits, "below");
  const floors = [g, u], s = spiralStair(S, ["ground", "upper"], { id: "stair-spiral" });
  for (const L of floors) L.pieces.push(s.pieces[L.id]);
  const sh = { stairs: s.stairs, floors };
  return mirror ? mirrorShell(sh, 2 * IG.x + IG.w) : sh;
}
/** A shell mirrored left to right about x = c2 / 2. */
function mirrorShell(sh, c2) {
  const fx = { e: "w", w: "e" }, F = v => fx[v] ?? v, R = r => ({ ...r, x: r3(c2 - r.x - r.w) }), Pt = p => [c2 - p[0], p[1]];
  const side = t => t.replace(/\b(west|east)\b/g, m => (m === "west" ? "east" : "west"));
  return { stairs: sh.stairs.map(s => ({ ...R(s), footFace: F(s.footFace), headFace: F(s.headFace) })), floors: sh.floors.map(f => ({ ...f, rooms: f.rooms.map(r => ({ ...R(r), label: side(r.label) })),
    walls: f.walls.map(w => ({ ...w, a: Pt(w.a), b: Pt(w.b) })), openings: f.openings.map(o => ({ ...o, a: Pt(o.a), b: Pt(o.b) })),
    pieces: f.pieces.map(p => ({ ...R(p), ...(p.face ? { face: F(p.face) } : {}) })), lights: f.lights.map(l => ({ ...l, x: r3(c2 - l.x) })) })) };
}
/** A rectangle less a box: up to four rectangles (the parts left, right, above and below it). */
function rectMinus(r, b) {
  if (!(r.x < b.x + b.w && b.x < r.x + r.w && r.y < b.y + b.h && b.y < r.y + r.h)) return [r];
  const out = [], x0 = Math.max(r.x, b.x), x1 = Math.min(r.x + r.w, b.x + b.w);
  if (b.x > r.x) out.push({ x: r.x, y: r.y, w: b.x - r.x, h: r.h });
  if (b.x + b.w < r.x + r.w) out.push({ x: b.x + b.w, y: r.y, w: r.x + r.w - b.x - b.w, h: r.h });
  if (b.y > r.y) out.push({ x: x0, y: r.y, w: x1 - x0, h: b.y - r.y });
  if (b.y + b.h < r.y + r.h) out.push({ x: x0, y: b.y + b.h, w: x1 - x0, h: r.y + r.h - b.y - b.h });
  return out;
}
/** The curtain cut where a tower or the gatehouse stands (slice C): its solid stone and walk rooms less each box (a cut room keeps its id,
    its other parts `-2`, `-3`), and its wall lines less every stretch inside a box. Only the wall's own rooms and walls (no `bld`). */
function cutWorks(L, boxes) {
  L.rooms = L.rooms.flatMap(r => { if (r.bld != null || !(r.purpose === "curtain" || r.purpose === "walk")) return [r];
    let parts = [r]; for (const b of boxes) parts = parts.flatMap(q => rectMinus(q, b));
    return parts.map((q, i) => ({ ...r, x: q.x, y: q.y, w: q.w, h: q.h, id: i ? `${r.id}-${i + 1}` : r.id })); });
  L.walls = L.walls.flatMap(w => { if (w.bld != null) return [w];
    const h = w.a[1] === w.b[1], l = h ? w.a[1] : w.a[0], t0 = Math.min(h ? w.a[0] : w.a[1], h ? w.b[0] : w.b[1]), t1 = Math.max(h ? w.a[0] : w.a[1], h ? w.b[0] : w.b[1]);
    const cuts = boxes.filter(b => (h ? b.y < l && l < b.y + b.h : b.x < l && l < b.x + b.w)).map(b => (h ? [b.x, b.x + b.w] : [b.y, b.y + b.h]));
    return cuts.length ? minus(t0, t1, cuts).map(([a, b]) => (h ? { ...w, a: [a, l], b: [b, l] } : { ...w, a: [l, a], b: [l, b] })) : [w]; });
}
