/* The castle (0.9.0, "Castles"; design doc "Castles"): a site with a wall round it. Each building in the ward is built and furnished on its
   own, exactly as a site's are (site.mjs), then set down inside a curtain wall: two squares (10 ft) of solid stone between an outer and an
   inner face, two storeys high, its top a wall walk at the third level (20 ft) behind a parapet, with a gate through it and a stone stair
   up to the walk against its inner face. The small size is the fort: a keep (the large guard tower), a stable lean-to by the gate, a
   storehouse, a well in the open ward. Every element of a building carries `bld`, as on a site, so each is painted in its own frame on an
   upper level and checked on its own; the wall's rooms carry none (they are painted with the ground).
   Pure logic, no Foundry globals: the unit tests run it over every brief and many layout numbers. The same brief gives the same castle. */
import { furnish } from "./furnish.mjs";
import { carryChimneys, stairPieces, flight, boxOf, FLOOR_NAMES } from "./floors.mjs";
import { outbuildingShell, OUTBUILDINGS, moveInto, boxOf2, GAP, SITE_MARGIN } from "./site.mjs";
import { kindOf } from "./catalog.mjs";
import { useZones } from "./place.mjs";
import { landFits, landSpot, landTrees, groundOfLand, seasonOfLand } from "./yard.mjs";

/** The curtain wall's thickness in squares (10 ft: the design's stone castle). */
export const CURTAIN_T = 2;
/** Squares of open ground round the wall to the map's edge (the design: ground for attackers to stand on). */
export const OPEN = 5;
/** Squares kept between the gate passage and any stair foot or lean-to (the design's "no lean-to closer than three squares to the gate"). */
export const GATE_CLEAR = 3;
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
const overlap = (a, b, m = 0) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;

/** The buildings of each castle size: `kind` a building kind from brief.mjs, `out` an outbuilding (site.mjs), `along` how an outbuilding
    lies, `at` where it stands in the ward: "keep" against the wall opposite the gate, "corner" in the far corner on the other side,
    "gate" against a side wall on the gate's side. The first is the keep. */
export const CASTLES = {
  small: [{ id: "keep", kind: "tower", size: "large", name: "keep", at: "keep", keep: true }, { id: "store", out: "storehouse", size: "small", along: "h", at: "corner" }, { id: "stable", out: "stable", size: "small", along: "v", at: "gate" }]
};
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
  const parts = CASTLES[brief.size] ?? CASTLES.small, rand = rng(hashOf(`castle|${brief.size}|${brief.means}|${brief.seed}`));
  /* mirrored left to right by the layout number: the keep's side and the lean-tos' side swap */
  const mirror = rand() < 0.5, wallSide = mirror ? "e" : "w";
  /* the faces each building has against the wall: no windows or slits there (brief.mjs `blind`) */
  const blindOf = part => part.at === "keep" ? ["n"] : part.at === "corner" ? ["n", wallSide] : [wallSide];
  /* 1. each building alone */
  const built = {};
  for (const [i, part] of parts.entries()) {
    if (part.kind) built[part.id] = buildOne({ kind: part.kind, size: part.size, means: brief.means, condition: brief.condition, seed: brief.seed + i * 101, upper: 2, cellar: false, alone: true, blind: blindOf(part), ...(part.keep ? { keep: true } : {}) });   /* castles part 2: the keep a storey above the curtain, its cells under it */
    else { const sh = outbuildingShell(part.out, part.size, brief.means, part.along, brief.seed + i * 101, { loft: false, blind: blindOf(part) });
      built[part.id] = carryChimneys(furnish({ ...sh, id: `out-${part.out}-${part.size}-${brief.means}`, brief: { kind: part.out, means: brief.means, site: "castle" } }, { seed: brief.seed + i * 101 })); }
    /* a tower built as the keep is called the keep in its rooms' and pieces' words ("the keep's store", "the keep's stone chimney") */
    if (part.at === "keep") for (const f of built[part.id].floors) for (const x of [...f.rooms, ...f.pieces, ...(f.openings ?? [])]) if (typeof x.label === "string") x.label = x.label.replace(/\btower's\b/g, "keep's").replace(/\bthe tower\b/g, "the keep");
  }
  const box = Object.fromEntries(parts.map(p => [p.id, boxOf2(built[p.id].floors.find(f => f.id === "ground"))]));
  /* 2. the ward: the corner building and the gate-side lean-to in a column against one side wall (GAP between them), the keep against the
     back wall on the other side with four squares to its side wall, and six rows of open ward before the gate wall */
  const keepP = parts.find(p => p.at === "keep"), cornerP = parts.find(p => p.at === "corner"), gateP = parts.find(p => p.at === "gate");
  const K = box[keepP.id], C = box[cornerP.id], G = box[gateP.id], T = CURTAIN_T;
  const colW = Math.max(C.w, G.w), Wi = colW + GAP + K.w + 4, Hi = Math.max(K.h, C.h + GAP + G.h) + 6;
  const X0 = OPEN, Y0 = OPEN, xi0 = X0 + T, yi0 = Y0 + T, xi1 = xi0 + Wi, yi1 = yi0 + Hi, X1 = xi1 + T, Y1 = yi1 + T;
  const cols = X1 + OPEN, rows = Y1 + OPEN;
  /* (mirrored left to right by the layout number) */
  const mx = (x, w) => (mirror ? cols - x - w : x);
  const at = { [cornerP.id]: { x: mx(xi0, C.w), y: yi0 }, [gateP.id]: { x: mx(xi0, G.w), y: yi0 + C.h + GAP }, [keepP.id]: { x: mx(xi1 - 4 - K.w, K.w), y: yi0 } };
  /* the gate: two squares wide in the middle of the front wall (the bottom of the map, toward the approach) */
  const gx = xi0 + Math.floor((Wi - 2) / 2);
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
    const kindWords = part.kind ? `${b.kind.replace(/guard tower|watchtower/, "keep")}` : OUTBUILDINGS[part.out].words[brief.means];
    buildings.push({ id: part.id, type: part.kind ?? part.out, kind: kindWords, box: { ...at[part.id], w: bx.w, h: bx.h }, floors: b.floors.map(f => f.id), main: part === keepP });
  }
  for (const id of ["upper", "top", "fourth"]) levels[id] ??= { id, name: LEVEL_NAMES[id], ...(STOREY[id] ? { storey: STOREY[id] } : {}), elev: ELEV[id], height: 10, outside: "below", rooms: [], walls: [], openings: [], pieces: [], lights: [], roofs: [] };
  levels.ground.outside = "yard";
  /* 4. the curtain wall. Its stone is a room nobody enters (`solid`), on the ground and the storey above; the walk is its top */
  const ww = WALL_WORDS[brief.means];
  const solid = (id, R, label) => ({ id, purpose: "curtain", zone: "wall", solid: true, label, ...R, floor: "walltop" });
  const topWords = `the top of the curtain wall seen from above: a ${ww} wall walk ten feet wide, a crenellated parapet along its outer edge (the wall is solid stone below)`;
  const ring = [{ id: "n", R: { x: X0, y: Y0, w: X1 - X0, h: T } }, { id: "w", R: { x: X0, y: yi0, w: T, h: Hi } }, { id: "e", R: { x: xi1, y: yi0, w: T, h: Hi } }];
  const g = levels.ground, u = levels.upper, t = levels.top;
  const others = L => L.walls;   /* a building's own walls along the inner face stand in for the wall's face there */
  /* the ground: the ring, the front wall split by the gate passage */
  for (const s of ring) g.rooms.push(solid(`curtain-${s.id}`, s.R, topWords));
  g.rooms.push(solid("curtain-sw", { x: X0, y: yi1, w: gx - X0, h: T }, topWords), solid("curtain-se", { x: gx + 2, y: yi1, w: X1 - gx - 2, h: T }, topWords));
  g.rooms.push({ id: "gate", purpose: "gate", zone: "public", label: "the gate passage through the curtain wall, its oak drawbar upright in iron brackets by the leaves", x: gx, y: yi1, w: 2, h: T, floor: "stone" });
  const inner = { x: xi0, y: yi0, w: Wi, h: Hi }, outer = { x: X0, y: Y0, w: X1 - X0, h: Y1 - Y0 };
  const gWalls = [...sides(outer, "curtain"), ...sides(inner, "curtain", others(g)),
    { a: [gx, yi1], b: [gx, Y1], kind: "curtain" }, { a: [gx + 2, yi1], b: [gx + 2, Y1], kind: "curtain" }];
  g.walls.push(...gWalls);
  /* the gate's two leaves at the outer face, opening inward (place.mjs `foundryWalls`); an empty arch at the inner face */
  const leaf = brief.means === "humble" ? "a heavy timber gate leaf" : "an iron-bound oak gate leaf";
  for (const k of [0, 1]) g.openings.push({ kind: "door", a: [gx + k, Y1], b: [gx + k + 1, Y1], front: true, pair: "gate", label: "the fort's gateway through the curtain wall", leaf });
  g.openings.push({ kind: "gap", a: [gx, yi1], b: [gx + 2, yi1], label: "the inner arch of the gate passage, open to the ward" });
  /* the stair to the walk: two flights of stone steps against the front wall's inner face on the side away from the gate-side lean-to,
     GATE_CLEAR squares from the gate passage, the first to a landing a storey up, the second on to the walk */
  const s = (at[gateP.id].x + G.w / 2 < gx + 1) ? 1 : -1, footX = s > 0 ? gx + 1 + GATE_CLEAR : gx - GATE_CLEAR, c = yi1 - 1;
  const fA = flight("h", c, s > 0 ? footX + 1 : footX - 3, s), fB = flight("h", c, s > 0 ? footX + 5 : footX - 7, s);
  const [aUp, aDown] = stairPieces(fA, "wall-stair-1", "ground", "upper", true), [bUp, bDown] = stairPieces(fB, "wall-stair-2", "upper", "top", true);
  aUp.label = "a flight of stone steps without a rail against the inner face of the curtain wall, going up to a landing"; aUp.outdoor = true;
  aDown.label = "the head of the stone steps up from the ward, against the wall"; bUp.label = "stone steps without a rail against the wall, going up from the landing to the wall walk";
  bDown.label = "the head of the stone steps down from the wall walk, against the wall";
  g.pieces.push(aUp); u.pieces.push(aDown, bUp); t.pieces.push(bDown);
  stairs.push({ id: "wall-stair-1", lower: "ground", upper: "upper", ...boxOf(fA) }, { id: "wall-stair-2", lower: "upper", upper: "top", ...boxOf(fB) });
  /* Fable review 20 (C1-4): the landing and the upper flight stand on a solid stone base against the wall, so nobody walks under them on the
     ground and the ground floor's picture shows the steps' stone there, as every level above does */
  const baseX = s > 0 ? footX + 4 : footX - 7, base = solid("stair-base", { x: baseX, y: c, w: 4, h: 1 }, "the solid stone base of the steps against the wall, ten feet high: from above, its top is the stone landing and the upper flight of steps");
  g.rooms.push(base); g.walls.push(...sides(base, "outer", [], [{ o: "h", l: yi1, t0: baseX, t1: baseX + 4 }]));
  /* the upper storey: the wall solid all round (over the gate too); the landing a strip of stone against its face, edged where it drops */
  const lx0 = s > 0 ? footX + 1 : footX - 7, landing = { id: "landing", purpose: "landing", zone: "wall", label: `the stone landing of the steps against the wall, ten feet up, with no rail`, x: lx0, y: c, w: 7, h: 1, floor: "stone" };
  for (const s2 of ring) u.rooms.push(solid(`curtain-${s2.id}-up`, s2.R, topWords));
  u.rooms.push(solid("curtain-s-up", { x: X0, y: yi1, w: X1 - X0, h: T }, topWords), landing);
  u.walls.push(...sides(outer, "curtain"), ...sides(inner, "curtain", others(u)), ...sides(landing, "edge", [], [{ o: "h", l: yi1, t0: lx0, t1: lx0 + 7 }]));
  /* the walk: the wall's top all round, a parapet on its outer edge and an edge where it drops into the ward (not where a building's own
     walls stand: the keep's parapet); the bay at the stair's head joins it */
  const bx0 = s > 0 ? footX + 5 : footX - 8, bay = { id: "walk-stair", purpose: "walk", zone: "wall", label: "the wall walk's bay at the head of the steps", x: bx0, y: c, w: 4, h: 1, floor: "stone" };
  const walk = (id, R) => ({ id, purpose: "walk", zone: "wall", label: `the wall walk: ${ww} flags ten feet wide, a crenellated parapet along its outer edge, an open drop into the ward on its inner edge`, ...R, floor: "stone" });
  t.rooms.push(...ring.map(s2 => walk(`walk-${s2.id}`, s2.R)), walk("walk-s", { x: X0, y: yi1, w: X1 - X0, h: T }), bay);
  t.walls.push(...sides(outer, "parapet"), ...sides(inner, "edge", others(t), [{ o: "h", l: yi1, t0: bx0, t1: bx0 + 4 }]), ...sides(bay, "edge", [], [{ o: "h", l: yi1, t0: bx0, t1: bx0 + 4 }]));
  /* 5. a building with no floor at a level shows there as its roof, a storey or two below */
  /* castles part 2 (slice A): the tower tops' level holds only the keep's roof; the wall and its walk show there a storey down, as wall top */
  const f4 = levels.fourth;
  for (const s2 of [...ring, { id: "sw", R: { x: X0, y: yi1, w: gx - X0, h: T } }, { id: "se", R: { x: gx + 2, y: yi1, w: X1 - gx - 2, h: T } }])
    f4.roofs.push({ ...s2.R, label: `the wall walk ten feet below: ${ww} flags along the top of the curtain wall, a crenellated parapet on its outer edge`, below: 1, flat: true, wall: true });
  for (const L of [u, t, f4]) {
    for (const bd of buildings) if (!bd.floors.includes(L.id)) {
      const top = Math.max(...bd.floors.map(id => levels[id]?.elev ?? 0).filter(e => e < L.elev));
      L.roofs.push({ ...bd.box, label: `the roof of the ${castlePartName(parts.find(p => p.id === bd.id))}`, below: Math.max(1, Math.round((L.elev - top) / 10)), bld: bd.id });
    }
    /* Fable review 20 (C1-1): the wall's top over the gate passage, framed on its own on the levels above, so their pictures show the walk
       running across it and not the ground floor's open passage */
    /* on the walk's own level the frame runs three squares either side, over the walk's braziers, bell and bolts by the gate, so they are painted */
    const wide = L === t ? 3 : 0;
    L.roofs.push({ x: gx - wide, y: yi1, w: 2 + 2 * wide, h: T, label: wide ? `the wall walk over and beside the gate passage, its ${ww} flags running straight along the wall` : `the wall's top over the gate passage, its ${ww} flags running straight across from one side of the wall to the other`, below: 1, bld: "gate", flat: true });
  }
  delete g.roofs;
  const place = { schema: 2, site: "castle", castle: { T, inner, outer, gate: { x: gx, y: yi1, w: 2, h: T }, stone: WALL_WORDS[brief.means] ?? WALL_WORDS.comfortable, leanTo: `the lean-tos' walls are ${{ humble: "timber", comfortable: "fieldstone", grand: "dressed stone" }[brief.means] ?? "fieldstone"}` }, id: `brief-castle-${brief.size}-${brief.means}-${brief.seed}`, name: words.name, kind: words.kind, condition: words.condition,
    cols, rows, brief, buildings, stairs, yard: { ground: "grass", paths: [] }, floors: ["ground", "cellar", "upper", "top", "fourth"].filter(id => levels[id]).map(id => levels[id]), furnished: { seed: brief.seed, missed, skipped } };
  place.yard.paths = castlePaths(place);
  return place;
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
  const I = place.castle.inner, inWard = (x, y) => x >= I.x && x < I.x + I.w && y >= I.y && y < I.y + I.h;
  const stairSq = new Set(); for (const r of g.rooms.filter(q => q.id === "stair-base")) for (let x = r.x; x < r.x + r.w; x++) stairSq.add(k(x, r.y));
  for (const p of g.pieces.filter(q => q.stair)) for (let x = Math.floor(p.x); x < p.x + p.w - 0.02; x++) stairSq.add(k(x, Math.floor(p.y)));
  const path = new Set();
  /* the road and the passage */
  for (let y = G.y; y < rows; y++) for (let x = G.x; x < G.x + G.w; x++) path.add(k(x, y));
  for (const d of doorSquares(place).sort((a, b) => (b.o.front ? 1 : 0) - (a.o.front ? 1 : 0))) {
    if (d.o.pair && path.has(k(...d.sq))) continue;
    const prev = new Map([[k(...d.sq), null]]), q = [d.sq]; let end = null;
    while (q.length) {
      const [x, y] = q.shift();
      if (path.has(k(x, y))) { end = [x, y]; break; }
      for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        const nx = x + dx, ny = y + dy, key = k(nx, ny); if (prev.has(key)) continue;
        if (!path.has(key) && (!inWard(nx, ny) || inB(nx, ny) || nearB(nx, ny, d.o.bld) || stairSq.has(key))) continue;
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
  const boxes = place.buildings.map(b => b.box), doors = doorSquares(place).map(d => ({ x: d.sq[0] - 0.5, y: d.sq[1] - 0.5, w: 2, h: 2 }));
  const fits = (r, m = 1) => r.x >= I.x + m && r.y >= I.y + m && r.x + r.w <= I.x + I.w - m && r.y + r.h <= I.y + I.h - m && !boxes.some(b => overlap(r, b, 0.6))
    && !place.yard.paths.some(p => overlap(r, p, 0.1)) && !doors.some(d => overlap(r, d, 0)) && !g.pieces.some(p => overlap(r, p, 0.3))
    && g.pieces.every(p => useZones(p).every(z => !overlap(r, z, 0.05))) && useZones(r).every(z => !g.pieces.some(p => overlap(z, p, 0.05)));
  const put = (p, spots) => { for (const sp of spots) { const q = { ...p, x: r3(sp.x), y: r3(sp.y) }; if (fits(q)) { g.pieces.push(q); return q; } } return null; };
  const grid = (w, h, cx, cy, R = 3) => { const out = []; for (let dy = -R; dy <= R; dy += 0.5) for (let dx = -R; dx <= R; dx += 0.5) out.push({ x: cx + dx - w / 2, y: cy + dy - h / 2, d: Math.hypot(dx, dy) }); return out.sort((a, b) => a.d - b.d); };
  /* the well: in the open ward, nearest its middle (between the buildings and the gate) */
  /* Fable review 20 (C1-13): off the line from the gate to the keep, a few squares to the side away from the wall stair */
  const sx0 = place.stairs.find(q => q.id === "wall-stair-1")?.x ?? 0, gcx = G.x + G.w / 2, away = sx0 > gcx ? -1 : 1;
  const cx = gcx + away * Math.min(3, I.w / 4), cy = I.y + I.h * 0.62;
  put({ id: "yard-well", kind: "well", label: worn("the fort's stone well with a wooden winch and a bucket", "the fort's old stone well, its winch rotted away"), w: 1.4, h: 1.4, z: 3, color: "#8a847a" }, grid(1.4, 1.4, cx, cy, 6));
  const st = place.buildings.find(b => b.id === "stable")?.box;
  if (st) {
    const side = st.x + st.w / 2 < cx ? 1 : -1, sx = side > 0 ? st.x + st.w + 1.1 : st.x - 1.1;
    /* Fable review 22 (C3-4): whole inside the stable's own frame (SITE_MARGIN round it), or the join cut it and the painting lost it; beside
       the stable first, else along its front clear of the doors */
    const trough = { id: "yard-stable-trough", kind: "trough", label: worn("a long stone water trough brimming with water, standing on the ground in front of the stable", "a dry, cracked stone trough standing on the ground in front of the stable"), z: 2, color: "#6f6a62" };
    const M = SITE_MARGIN - 0.02, inFrame = (sp, w, h) => sp.x >= st.x - M && sp.x + w <= st.x + st.w + M && sp.y >= st.y - M && sp.y + h <= st.y + st.h + M;
    if (!put({ ...trough, w: 0.8, h: 1.8 }, grid(0.8, 1.8, sx, st.y + st.h - 2.5, 2.5).filter(sp => inFrame(sp, 0.8, 1.8))))
      put({ ...trough, w: 1.8, h: 0.8 }, [st.x + 1.4, st.x + st.w - 1.4].flatMap(mx => grid(1.8, 0.8, mx, st.y + st.h + 1, 1)).filter(sp => inFrame(sp, 1.8, 0.8)));
    /* Fable review 21 (C2-4): the muck heap first in the open ground between the stable and the front wall, in its corner away from the doors,
       so that ground reads as the ward's (Google walled it into a stable yard when it was empty) */
    const stDoors = g.openings.filter(o => o.bld === "stable" && o.kind === "door").map(o => ({ x: Math.min(o.a[0], o.b[0]), y: Math.min(o.a[1], o.b[1]), w: Math.abs(o.a[0] - o.b[0]) || 0.01, h: (Math.abs(o.a[1] - o.b[1]) || 0) + 8 }));
    put({ id: "yard-stable-muck", kind: "muck", label: worn("a muck heap beside the stable", "an old, grassed-over muck heap beside the stable"), w: 1.6, h: 1.4, z: 1.5, color: "#5a4632" }, [...(I.y + I.h - (st.y + st.h) >= 3 ? [st.x + 1, st.x + st.w - 1].flatMap(mx => grid(1.6, 1.4, mx, I.y + I.h - 1.2, 1.5)).filter(sp => !stDoors.some(z => overlap({ x: sp.x, y: sp.y, w: 1.6, h: 1.4 }, z, 0.3))) : []), ...grid(1.6, 1.4, sx + side * 0.6, st.y + 2, 2.5)]);
  }
  if (!kept) { const gr = g.rooms.find(r => r.id === "gate"); if (gr) gr.label = "the gate passage through the curtain wall, its old drawbar lying rotted in the weeds by the leaves"; }   /* Fable review 21 (C2-16) */
  /* the torches: a post either side of the gate's inner arch, mirrored about the passage (Fable review 20, C1-13: one stood further out) */
  const torch = i => ({ id: `yard-gate-torch-${i}`, kind: "lanternpost", label: worn("a tall iron torch post just inside the gate, in the ward, its torch burning", "a rusted iron torch post just inside the gate, in the ward, its torch long burnt out"), w: 0.35, h: 0.35, z: 7, color: "#2e2e30", lit: kept });
  pair: for (const dy of [1.6, 1.2, 2, 2.5]) for (const dx of [0.85, 1.2, 1.6, 2]) {
    const a = { ...torch(1), x: r3(G.x - dx), y: r3(G.y - dy) }, b = { ...torch(2), x: r3(G.x + G.w + dx - 0.35), y: r3(G.y - dy) };
    if (!fits(a)) continue; g.pieces.push(a); if (!fits(b)) { g.pieces.pop(); continue; } g.pieces.push(b);
    if (kept) for (const q of [a, b]) g.lights.push({ kind: "lantern", fixture: q.id, x: r3(q.x + q.w / 2), y: r3(q.y + q.h / 2), bright: 20, dim: 40, color: "#ffb060" });
    break pair;
  }
  /* Fable review 20 (C1-2): the garrison's privy, a wooden garderobe hut against the curtain's inner face, in a back corner of the ward,
     six squares or more from the well and three from any window or door */
  const well = g.pieces.find(p => p.kind === "well");
  const wins = g.openings.filter(o => o.kind === "window").map(o => [(o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2]);
  const okPrivy = sp => (!well || Math.hypot(sp.x + 0.6 - well.x - 0.7, sp.y + 0.6 - well.y - 0.7) >= 6) && wins.every(([wx, wy]) => Math.hypot(sp.x + 0.6 - wx, sp.y + 0.6 - wy) >= 4)   /* Fable review 21 (C2-15): 3 or more from its nearest edge */
    && doors.every(d => Math.hypot(sp.x + 0.6 - d.x - 1, sp.y + 0.6 - d.y - 1) >= 3);
  const faceSpots = []; const m0 = 0.1;
  for (let x = I.x + m0; x + 1.2 <= I.x + I.w - m0; x += 0.5) faceSpots.push({ x, y: I.y + m0 });
  for (let y = I.y + m0; y + 1.2 <= I.y + I.h * 0.6; y += 0.5) faceSpots.push({ x: I.x + m0, y }, { x: I.x + I.w - 1.2 - m0, y });
  faceSpots.sort((a, b) => Math.min(a.x - I.x, I.x + I.w - a.x) + (a.y - I.y) - Math.min(b.x - I.x, I.x + I.w - b.x) - (b.y - I.y));
  const privy = { id: "yard-privy", kind: "privy", label: worn("the garrison's wooden privy hut against the curtain wall, a crescent cut in its door", "the garrison's rotted, leaning privy hut against the curtain wall"), w: 1.2, h: 1.2, z: 7, color: "#7a5636" };
  for (const sp of faceSpots.filter(okPrivy)) { const q = { ...privy, x: r3(sp.x), y: r3(sp.y) }; if (fits(q, 0)) { g.pieces.push(q); break; } }
  /* Fable review 20 (C1-10): the walk is kept ready: iron braziers either side of the gate, a crate of crossbow
     bolts, an alarm bell on its iron frame beside the walk over the gate */
  const t = place.floors.find(f => f.id === "top"), O = place.castle.outer, T = place.castle.T;
  if (t) {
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
    const fitsTree = q => q.x >= 0.2 && q.y >= 0.2 && q.x + q.w <= place.cols - 0.2 && q.y + q.h <= place.rows - 0.2 && !overlap(q, clear, 0.05)
      && !place.yard.paths.some(p => overlap(q, p, 0.05)) && !g.pieces.some(p => overlap(q, p, 0.05));
    g.pieces.push(...landTrees(land, season, fitsTree));
    landSpot(place, land, ground, season);
  }
  return place;
}

/** The floors that hide what is under a roof from a view above (0.9.0; the levels sight test of 2026-12-18, design doc "Levels"): one for
    each building at each ten feet above the ground up to its roof (a storey's floor, or its roof when it has none higher), never over an
    open roof (the keep's top, where defenders stand), and one over the gate passage. The writer makes each a Region with a `defineSurface` behaviour that culls but
    doesn't block sight. Returns [{ bld, x, y, w, h, elev }] in squares, up to the castle's highest level (a floor at the top level's own height hides a storey under the walk's feet). */
export function cullingFloors(place) {
  const top = Math.max(...place.floors.map(f => f.elev ?? 0)), out = [];
  for (const b of place.buildings ?? []) {
    const own = place.floors.filter(f => b.floors.includes(f.id)), hi = Math.max(...own.map(f => f.elev ?? 0));
    const open = own.find(f => (f.elev ?? 0) === hi)?.rooms.some(r => r.bld === b.id && r.purpose === "rooftop");
    const roof = open ? hi : hi + 10;
    for (let e = 10; e <= Math.min(roof, top); e += 10) out.push({ bld: b.id, ...b.box, elev: e });
  }
  /* review R9: the gate passage runs under the curtain's stone, so a token in it is hidden from the walk too */
  const G = place.castle?.gate; if (G) out.push({ bld: "gate", x: G.x, y: G.y, w: G.w, h: G.h, elev: 10 });
  return out;
}
