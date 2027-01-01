/* The yard (0.5.1; Rhea, 2026-12-11, 12:13 PM, card: "Its own painted yard"): what stands round a building from a brief, by its kind,
   means and condition (rule 10 of the community maps: a path to the door, something by the door, planting at the edges), and the season
   the painter is told. Pure logic, no Foundry globals. Yard pieces get no walls yet (0.6.0: tall blocks, low slows). */
import { kindOf } from "./catalog.mjs";
import { useZones, openingSquares } from "./place.mjs";
import { wearSpurs } from "./paths.mjs";

const r3 = v => Math.round(v * 1000) / 1000;
const overlap = (a, b, m = 0) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;

/** The season the painter is told, from the time of year (`yearFrac` 0 the coldest day), the warmth (0 to 1) and how far north
    (world miles from the origin; snow comes sooner further north). */
export function seasonOf({ yearFrac, warmth, y = 0 }) {
  const north = Math.max(0, Math.min(1, y / 1150));
  if (warmth < 0.12 + 0.3 * north) return "snow";
  if (warmth < 0.35) return "winter";
  if (warmth > 0.75) return "summer";
  return yearFrac < 0.5 ? "spring" : "autumn";
}
/** The painter's words for the ground in each season (Rhea's rule above all: realism). */
export const SEASON_WORDS = {
  snow: "deep winter: a thin layer of snow over the yard and on the edges of the path, trodden to mud on the path itself; shrubs bare and frosted; the flower bed and any garden rows bare earth under the snow, nothing growing",
  winter: "winter: brown, frost-bitten grass, bare shrubs, mud on the path; the flower bed and any garden rows bare, dug earth, nothing growing",
  spring: "spring: fresh green grass, shrubs in new leaf, a few early flowers",
  summer: "summer: lush green grass, shrubs in full leaf, flowers in bloom",
  autumn: "autumn: grass going yellow, fallen orange and brown leaves scattered on it, shrubs turning red and gold"
};

/* ---------- 0.5.2: where it stands (Rhea, 2026-12-11, 12:13 PM: "Its own painted yard", matched to the spot's ground, plants and season) ----------
   `land` is Survey Sheet's read of the land round the spot (its api.readLand, LAND_SCHEMA 1), the same size as the place and centred on it,
   so a square of the read is the same square of the place. */
export const LAND_SCHEMAS = [1];
/** The season from Survey Sheet's season at the spot (its seasonState: the spot's own height and latitude). Snow lying (more than a quarter),
    leaves not out (bare), turning (autumn), coming out (spring), else summer; permanent snow ground is always snow. */
export function seasonOfLand(season, main = null) {
  if (main === "snow" || (season?.snow ?? 0) > 0.25) return "snow";
  const leaf = season?.leaf ?? 1, autumn = season?.autumn ?? 0, rising = !!season?.rising;
  if (leaf < 0.3) return "winter";
  if (!rising && autumn > 0.3) return "autumn";
  if (rising && (leaf < 0.95 || (season?.fresh ?? 0) > 0.3)) return "spring";
  return "summer";
}
/* the ground under the yard, by Survey Sheet's terrain: the painter's words and the photograph's ground colour (render.mjs COLORS) */
export const GROUND = {
  fields: { words: "meadow grass", tex: "grass" },
  rough: { words: "rough, tussocky grass with patches of bare stony earth", tex: "rough" },
  woods: { words: "a woodland floor: leaf litter and moss, with thin grass where the sun reaches", tex: "litter" },
  old: { words: "an old forest floor: deep leaf litter and moss, little grass", tex: "litter" },
  damp: { words: "wet, rushy grass with muddy, puddled patches", tex: "wet" },
  hills: { words: "short, close-cropped grass with stones showing through", tex: "stony" },
  bad: { words: "thin grass in patches over bare rock and gravel", tex: "rock" },
  crag: { words: "thin grass in patches over bare rock and gravel", tex: "rock" },
  snow: { words: "high, stony ground under old snow", tex: "rock" }
};
const NEEDLES = { words: "a conifer wood's floor: fallen needles and moss, little grass", tex: "litter" };
/** The yard's ground from the read: the terrain of most squares outside the building (water squares aside). */
export function groundOfLand(land, floor) {
  const b = bounds(floor), mix = {}; let n = 0;
  /* the read's own codes when it gives them (review 0.5.2 #10), else Survey Sheet's T of 0.15.0 */
  const names = land.terrainCodes ? Object.fromEntries(Object.entries(land.terrainCodes).map(([k, v]) => [v, k])) : TERRAIN_NAMES;
  for (let j = 0; j < land.rows; j++) for (let i = 0; i < land.cols; i++) {
    if (i >= b.x0 && i < b.x1 && j >= b.y0 && j < b.y1) continue;
    const k = names[land.grids.terrain[j * land.cols + i]] ?? "rough"; if (k === "water") continue; mix[k] = (mix[k] ?? 0) + 1; n++;
  }
  const main = Object.entries(mix).sort((a, c) => c[1] - a[1])[0]?.[0] ?? land.ground?.main ?? "fields";
  const live = land.trees.filter(t => !t.dead), ever = live.filter(t => t.evergreen).length;
  const g = (main === "woods" || main === "old") && live.length && ever > live.length / 2 ? NEEDLES : GROUND[main] ?? GROUND.fields;
  return { main, ...g };
}
/* Survey Sheet's terrain codes (its land.mjs T; the read's `grids.terrain`) */
const TERRAIN_NAMES = ["fields", "rough", "woods", "old", "damp", "water", "hills", "bad", "crag", "snow"];
/** What grows at the yard's edges by the land: a young tree of the wood's own kind in woods, rushes on wet ground, juniper on stony and high
    ground, a blackthorn in open country (blackthorn and juniper are Angel's best guess for the climate, not from the land). */
export function shrubOfLand(land, main) {
  const live = land.trees.filter(t => !t.dead), top = Object.entries(land.species ?? {}).sort((a, c) => c[1] - a[1])[0]?.[0];
  if (main === "damp") return "a clump of tall rushes";
  if (main === "hills" || main === "crag" || main === "bad" || main === "snow") return "a low juniper bush";
  if ((main === "woods" || main === "old") && top) return `a young ${top} sapling`;
  return live.length ? `a young ${top} sapling` : "a blackthorn bush";
}
const TREE_COLOR = { oak: "#56642f", beech: "#6e7a36", birch: "#8a9a45", willow: "#7d8e50", pine: "#3e5230", hemlock: "#2f4232", spruce: "#365043" };
/** The land's trees that stand in the yard: where the land has them, at their own spot, crowns kept off the building, the paths, the squares
    before every door and the yard's other pieces, and inside the map. A crown wider than the yard is drawn smaller (three squares across at
    most: the yard is three squares deep), and the painter is told its true size. Biggest first; at most MAX_TREES. */
export const MAX_TREES = 8;
export function landTrees(land, season, fitsTree) {
  const out = [];
  for (const t of [...land.trees].sort((a, c) => c.crown - a.crown)) {
    if (out.length >= MAX_TREES) break;
    const sq = land.sqFt ?? 5, bare = !t.evergreen && (season === "winter" || season === "snow"), cx = t.u / sq, cy = t.v / sq, true_ = Math.round(t.crown * 2 / sq);
    const D = (t.crown * 2) / sq, sizes = [...new Set([Math.min(3, D), 2.4, 1.8].filter(d => d <= Math.min(3, D) + 0.01))];
    for (const d of sizes) {
      const q = { id: `yard-tree-${out.length + 1}`, kind: "tree", x: +(cx - d / 2).toFixed(3), y: +(cy - d / 2).toFixed(3), w: +d.toFixed(3), h: +d.toFixed(3), z: 6,
        species: t.species, ...(Number.isFinite(t.trunk) ? { trunk: t.trunk } : {}), evergreen: !!t.evergreen, dead: !!t.dead, bare: bare || !!t.dead, color: t.dead ? "#7c7468" : TREE_COLOR[t.species] ?? "#56642f",
        label: t.dead ? `a dead ${t.species} tree, bare and grey` : `${t.young ? "a young" : /^[aeiou]/.test(t.species) ? "an" : "a"} ${t.species} tree${bare ? ", bare for the winter" : ""}${true_ > d + 0.5 ? ` (its crown about ${true_} squares across, overhanging the edge of the yard)` : ""}` };
      if (fitsTree(q)) { out.push(q); break; }
    }
  }
  return out;
}

/** The building's box in squares and the yard round it. */
function bounds(floor) {
  const xs = floor.rooms.flatMap(r => [r.x, r.x + r.w]), ys = floor.rooms.flatMap(r => [r.y, r.y + r.h]);
  return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
}
/** Which side of the building an outside door is on, and the square just outside it. */
function doorSide(o, b) {
  const [x0, y0] = o.a, [x1, y1] = o.b;
  if (y0 === y1) return y0 === b.y0 ? { side: "n", sq: { x: Math.min(x0, x1), y: y0 - 1 } } : { side: "s", sq: { x: Math.min(x0, x1), y: y0 } };
  return x0 === b.x0 ? { side: "w", sq: { x: x0 - 1, y: Math.min(y0, y1) } } : { side: "e", sq: { x: x0, y: Math.min(y0, y1) } };
}

/** 0.18.0: the same for a home of several ranges (ranges.mjs), whose doors may open into a corner between two of them: the side is the one with no
    room. `wall`: the range the door is in, whose wall it stands on. Null for a door between two rooms. */
function doorOfRanges(o, floor, ranges) {
  const [x0, y0] = o.a, [x1, y1] = o.b, x = Math.min(x0, x1), y = Math.min(y0, y1), h = y0 === y1, inside = (q, px, py) => px > q.x && px < q.x + q.w && py > q.y && py < q.y + q.h;
  const at = (dx, dy) => floor.rooms.some(r => inside(r, x + 0.5 + dx, y + 0.5 + dy)), a = h ? at(0, -1) : at(-1, 0), b = at(0, 0); if (a === b) return null;
  const sq = b ? (h ? { x, y: y - 1 } : { x: x - 1, y }) : { x, y }, own = b ? { x, y } : h ? { x, y: y - 1 } : { x: x - 1, y };
  return { side: h ? (b ? "n" : "s") : b ? "w" : "e", sq, wall: ranges.find(r => inside(r, own.x + 0.5, own.y + 0.5)) };
}

export const holyHouse = kind => kind === "temple" || kind === "chapel";   /* 0.22.0 */
/** Lays out the yard of a place from a brief (ground floor only): returns { pieces, lights } to add. `brief` gives kind, means and
    condition. Each piece is checked against the paths, the squares in front of every door, the building, the chimneys and the map's edge;
    a piece that fits nowhere is left out. */
export function yardPieces(place, floor, brief, land = null, { avoid = [], corners = true } = {}) {
  /* (a home's own walls: its ranges, and its front range for what stands at the front) */
  const ranges = floor.ranges ?? (place.site ? null : place.ranges) ?? null, main = ranges?.find(r => r.id === "main");
  const b = bounds(floor), cols = place.cols, rows = place.rows, kept = place.crypt ? place.crypt === "tended" : place.lived ?? brief.condition !== "abandoned";   /* 0.7.0: a ruin isn't lived in either (place.lived); only a tended crypt's yard is kept (a defiled one's is neglected, review 0.7.0) */
  const taken = [...(place.yard?.paths ?? []).map(p => ({ ...p, path: true })), ...floor.pieces.filter(p => kindOf(p).outside).map(p => ({ x: p.x, y: p.y, w: p.w, h: p.h }))];
  const doors = floor.openings.filter(o => o.kind === "door").map(o => { const d = ranges ? doorOfRanges(o, floor, ranges) : doorSide(o, b); return d && { o, ...d }; }).filter(d => d && (ranges || d.sq.x < b.x0 || d.sq.x >= b.x1 || d.sq.y < b.y0 || d.sq.y >= b.y1));
  for (const d of doors) taken.push({ x: d.sq.x - 0.5, y: d.sq.y - 0.5, w: 2, h: 2 });   /* a square and a half clear before every outside door */
  /* 0.8.0: on a site, the other buildings and a square round them (site.mjs) */
  for (const a of avoid) taken.push({ x: a.x - 1, y: a.y - 1, w: a.w + 2, h: a.h + 2 });
  const house = { x: b.x0, y: b.y0, w: b.x1 - b.x0, h: b.y1 - b.y0 }, walls = ranges ?? [house];
  const fits = r => r.x >= 0.2 && r.y >= 0.2 && r.x + r.w <= cols - 0.2 && r.y + r.h <= rows - 0.2 && !walls.some(q => overlap(r, q, -0.05)) && !taken.some(t => overlap(r, t, 0.05));
  const pieces = [], lights = [];
  const ground = land ? groundOfLand(land, floor) : null, season = land ? seasonOfLand(land.season, ground.main) : null;
  const put = (p, opts = []) => { for (const at of [p, ...opts]) { const q = { ...p, ...at, x: r3(at.x ?? p.x), y: r3(at.y ?? p.y) }; if (fits(q)) { pieces.push(q); taken.push(q); return q; } } return null; };
  /* along a wall of the building, just outside it, beside a door: `off` squares from the door's square, toward + or - along the wall */
  /* a piece that would reach past the end of that wall is no place (review 0.5.1 #12): it goes off the map, so `fits` refuses it */
  const beside = (d, w, h, off, gap = 0.12) => {
    const { side, sq } = d, along = side === "n" || side === "s", b = d.wall ? { x0: d.wall.x, y0: d.wall.y, x1: d.wall.x + d.wall.w, y1: d.wall.y + d.wall.h } : { x0: house.x, y0: house.y, x1: house.x + house.w, y1: house.y + house.h };
    const r = along ? { x: sq.x + 0.5 + off - w / 2, y: side === "s" ? b.y1 + gap : b.y0 - gap - h, w, h } : { x: side === "e" ? b.x1 + gap : b.x0 - gap - w, y: sq.y + 0.5 + off - h / 2, w, h };
    const past = along ? r.x < b.x0 - 0.01 || r.x + r.w > b.x1 + 0.01 : r.y < b.y0 - 0.01 || r.y + r.h > b.y1 + 0.01;
    return past ? { ...r, x: -99 } : r;
  };
  /* a long piece lies along the wall it stands by (review 0.5.1 #2) */
  const lie = (side, w, h) => (side === "n" || side === "s" ? { w, h } : { w: h, h: w });
  /* a double doorway is two leaves: things stand beside the pair, measured from its middle */
  const lead = doors.find(d => d.o.front) ?? doors[0], leaves = lead?.o.pair ? doors.filter(d => d.o.pair === lead.o.pair) : lead ? [lead] : [];
  const front = lead && { ...lead, sq: { x: leaves.reduce((a, d) => a + d.sq.x, 0) / leaves.length, y: leaves.reduce((a, d) => a + d.sq.y, 0) / leaves.length }, half: (leaves.length - 1) / 2 };
  /* (never another front door: a manor's second front door once took the woodpile onto the front lawn, Fable review 1) */
  const backs = doors.filter(d => !leaves.includes(d) && !(lead?.o.pair && d.o.pair === lead.o.pair) && !d.o.front);
  const worn = (k, a) => kept ? k : a;
  /* 0.18.0 (Fable review 1: "one house over and over"): what a home has by its door, on which side of it, and which corners have a tree, by the layout number */
  const lot = Math.imul((Number(brief.seed) || 0) + 1, 0x9e3779b1) >>> 0, pick = (k, n) => (main ? (lot >>> (k * 4)) % n : 0), hand = pick(0, 2) ? -1 : 1, row = main && !place.site, townhome = row && ["smalltown", "largetown", "city"].includes(brief.settlement);
  if (front) {
    if (brief.kind === "house") {
      const bench = { id: "yard-bench", kind: "seat", label: worn("a wooden bench against the wall beside the front door", "a broken bench against the wall beside the front door"), ...lie(front.side, 1.6, 0.5), z: 1.5, color: "#7a5636", face: front.side };
      if (!row || pick(1, 4) !== 1) for (const off of [1.8, -1.8, 2.6, -2.6].map(o => o * hand)) { const at = beside(front, bench.w, bench.h, off); if (put({ ...bench, ...at })) break; }
      const barrel = { id: "yard-rain-barrel", kind: "barrel", label: worn("a rain barrel", "a rotted, empty rain barrel"), w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" };
      const f = main ? { x0: main.x, y0: main.y, x1: main.x + main.w, y1: main.y + main.h } : b;
      const corners = [[f.x0 - 0.92, f.y1 - 0.8], [f.x1 + 0.12, f.y1 - 0.8], [f.x0 - 0.92, f.y0], [f.x1 + 0.12, f.y0]].sort((p, q) => Math.hypot(p[0] - front.sq.x, p[1] - front.sq.y) - Math.hypot(q[0] - front.sq.x, q[1] - front.sq.y));
      put({ ...barrel, x: corners[0][0], y: corners[0][1] }, corners.slice(1).map(([x, y]) => ({ x, y })));
    }
    /* 0.8.0: a temple has a stone bench by its door for those who wait; a tower a water barrel for the watch */
    if (holyHouse(brief.kind)) {
      const bench = { id: "yard-bench", kind: "seat", label: worn(`a worn stone bench beside the ${brief.kind} door`, `a cracked stone bench beside the ${brief.kind} door, overgrown with weeds`), ...lie(front.side, 1.6, 0.5), z: 1.5, color: "#8a8478", face: front.side };
      for (const off of [1.8, -1.8, 2.6, -2.6]) { const at = beside(front, bench.w, bench.h, off); if (put({ ...bench, ...at })) break; }
      /* Fable review 1 ("the yard is sparse"): a bell on its post by the door, and the graves of the faithful in rows beside the temple */
      const bell = { id: "yard-bell", kind: "bellpost", label: worn("a bronze bell hung from a timber post", "a cracked bell on a leaning, rotted post"), w: 0.6, h: 0.6, z: 9, color: "#5b4129" };
      const winBox = floor.openings.filter(o => o.kind === "window").flatMap(openingSquares);
      for (const off of [-2.2, 2.2, -3, 3, -3.8, 3.8, -4.6, 4.6]) { const at = beside(front, 0.6, 0.6, off, 0.9); if (winBox.some(w => overlap({ ...at, w: 0.6, h: 0.6 }, w, 0))) continue; if (put({ ...bell, ...at })) break; }
      let n = 0;
      /* Fable review 8: the graves on the side away from the priest's room first, leaving his side for his privy */
      const prr = floor.rooms.find(r => r.purpose === "priestroom"), sides = prr && prr.x + prr.w / 2 < (b.x0 + b.x1) / 2 ? [b.x1 + 1.1, b.x0 - 2.7] : [b.x0 - 2.7, b.x1 + 1.1], dead = { small: 3, medium: 5, large: 7 }[brief.size];
      if (brief.kind === "temple") for (const side of sides) for (let y = b.y0 + 0.5; y + 0.8 < b.y1 && n < dead; y += 1.8) {   /* 0.22.0 (Fable review 116: one file head to toe under the windows): side by side, their heads to the west, a clear square between them and from the wall */
        if (put({ id: `yard-grave-${n + 1}`, kind: "grave", label: worn("a grave with a weathered headstone", "a sunken grave, its headstone tilted and lichened"), x: side, y, w: 1.6, h: 0.8, z: 2.5, color: "#8a857c" })) n++;
      }
    }
    if (brief.kind === "tower") {
      const barrel = { id: "yard-water-barrel", kind: "barrel", label: worn("a water barrel for the watch beside the tower door", "a rotted, empty water barrel beside the tower door"), w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" };
      for (const off of [1.5, -1.5, 2.2, -2.2]) { const at = beside(front, 0.8, 0.8, off); if (put({ ...barrel, ...at })) break; }
    }
    /* 0.19.0: a tavern's bench by its door, for a mug in the sun, and its empty casks waiting for the brewer */
    if (brief.kind === "tavern") {
      const bench = { id: "yard-bench", kind: "seat", label: worn("a long wooden bench against the wall beside the tavern door", "a broken bench against the wall beside the tavern door"), ...lie(front.side, 1.8, 0.5), z: 1.5, color: "#7a5636", face: front.side };
      for (const off of [2.6, -2.6, 3.4, -3.4, 1.9, -1.9].map(o => o * hand)) if (put({ ...bench, ...beside(front, bench.w, bench.h, off) })) break;
      const cask = { kind: "barrel", label: worn("an empty ale cask stood on its end", "a rotted ale cask, its hoops sprung"), w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" }, d = backs.find(x => /kitchen|store/.test(x.o.label ?? ""));
      let off = 1.5; for (const i of [1, 2]) { for (const o of d ? [off, -off, off + 1, -off - 1] : []) if (put({ id: `yard-cask-${i}`, ...cask, ...beside(d, 0.8, 0.8, o) })) break; off += 0.95; }
    }
    if (brief.kind === "shop" || brief.kind === "tavern") {
      for (const [i, sgn] of [[1, 1], [2, -1]]) {
        const post = { id: `yard-lantern-${i}`, kind: "lanternpost", label: worn("a lantern on an iron post beside the front door", "a rusted post with a broken, empty lantern beside the front door"), w: 0.35, h: 0.35, z: 7, color: "#2e2e30", lit: kept };   /* lit: drawn with a warm lamp (review 0.5.1 #5) */
        const tries = [1.4, 1.9, 2.4, 1.25].map(o => sgn * (o + front.half)), first = beside(front, 0.35, 0.35, tries[0], 0.35);
        const q = put({ ...post, ...first }, tries.slice(1).flatMap(o => [beside(front, 0.35, 0.35, o, 0.35), beside(front, 0.35, 0.35, o, 0.15)]));
        /* a hooded lantern's light by Pathfinder's rules (bright 30 ft, dim 60): lit after dark by the clock (no room, clock.mjs) */
        if (q && kept) lights.push({ kind: "lantern", fixture: q.id, x: r3(q.x + q.w / 2), y: r3(q.y + q.h / 2), bright: 30, dim: 60, color: "#ffc070" });
      }
      const goods = brief.kind !== "shop" ? [] : [{ id: "yard-crate-1", kind: "crate", label: worn("a crate of goods for sale", "an empty, split crate"), w: 0.8, h: 0.8, z: 2, color: "#8a6a44" },
        { id: "yard-barrel-1", kind: "barrel", label: worn("a barrel of goods", "an empty barrel on its side"), w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" }];
      let off = 2.4; for (const g of goods) { for (const o of [off, -off, off + 1, -off - 1]) if (put({ ...g, ...beside(front, g.w, g.h, o) })) break; off += 1; }
    }
    if (brief.kind === "smithy") {
      const trough = { id: "yard-trough", kind: "trough", label: worn("a water trough for horses", "a dry, cracked water trough"), ...lie(front.side, 1.6, 0.7), z: 2, color: "#6f6a62", face: front.side };
      /* (0.19.0: a workshop six wide has two squares of wall either side of its leaves: the trough then stands end on to it) */
      const [out, along] = [1.6, 0.7], end = front.side === "n" || front.side === "s" ? { w: along, h: out } : { w: out, h: along };
      if (![2, -2, 3, -3].some(off => put({ ...trough, ...beside(front, trough.w, trough.h, off, 0.6) }))) [2.2, -2.2, 2.6, -2.6].some(off => put({ ...trough, ...end, ...beside(front, end.w, end.h, off, 0.15) }));
      const wheel = { id: "yard-wheel", kind: "wheel", label: worn("a cart wheel waiting for its iron rim", "a broken cart wheel"), w: 1.0, h: 1.0, z: 0.6, color: "#7a5a3a" };
      for (const off of [-2.2, 2.2, -3.2, 3.2]) if (put({ ...wheel, ...beside(front, 1, 1, off, 0.4) })) break;
    }
  }
  /* Fable review 2: a tower's watch and a temple's priest need a privy, out behind, and a temple with a priest its well; a tower draws
     its water from the cistern in its store (furnish.mjs `towerstore`), safe in a siege */
  const lives = brief.kind === "tower" || (holyHouse(brief.kind) && floor.rooms.some(r => r.purpose === "priestroom"));
  if (front && lives) {
    const away = { n: "s", s: "n", e: "w", w: "e" }[front.side], mid = away === "n" || away === "s" ? (b.x0 + b.x1) / 2 : (b.y0 + b.y1) / 2;
    const behind = (w, h, gap) => [0, 1.5, -1.5, 3, -3, 4.5, -4.5, 6, -6].map(off => away === "n" || away === "s"
      ? { x: mid + off - w / 2, y: away === "s" ? b.y1 + gap : b.y0 - gap - h } : { x: away === "e" ? b.x1 + gap : b.x0 - gap - w, y: mid + off - h / 2 });
    /* Fable review 7: a watch of a medium or large tower shares a two-seat privy */
    const two = brief.kind === "tower" && brief.size !== "small";
    const privy = { id: "yard-privy", kind: "privy", label: worn(two ? "a two-seat wooden privy with a crescent cut in its door" : "a little wooden privy with a crescent cut in its door", "a rotted, leaning wooden privy"), w: 1.2, h: 1.2, z: 7, color: "#7a5636" };
    /* behind, then round either side toward the back */
    const side = (w, h, gap) => (away === "n" || away === "s" ? [b.x0 - gap - w, b.x1 + gap].flatMap(x => [0, 1.5, 3].map(k => ({ x, y: away === "n" ? b.y0 + k : b.y1 - h - k })))
      : [b.y0 - gap - h, b.y1 + gap].flatMap(y => [0, 1.5, 3].map(k => ({ y, x: away === "w" ? b.x0 + k : b.x1 - w - k }))));
    let ps = [...behind(1.2, 1.2, 2), ...behind(1.2, 1.2, 1.2), ...side(1.2, 1.2, 1.2)], pv = null;
    /* Fable review 3: a temple's privy never behind the altar window on the nave's axis: off to the priest's end, by his own door */
    const pr = holyHouse(brief.kind) && floor.rooms.find(r => r.purpose === "priestroom");
    /* Fable review 4: the axis is the sanctuary's (its altar window), not the building's middle, and three squares either side of it */
    const sc = floor.rooms.find(r => r.purpose === "sanctuary"), ax = sc ? (away === "n" || away === "s" ? sc.x + sc.w / 2 : sc.y + sc.h / 2) : mid;
    if (pr) {
      /* Fable review 6 (the privy at the priest's only window; at a large temple by the vestry window, the far end from him): the whole back
         strip and the sides' back halves too, nearest his own door out first, clear of every window */
      const pd = floor.openings.find(o => o.kind === "door" && /(?:priest|keeper)'s own door/.test(o.label ?? "")), pdx = pd ? (pd.a[0] + pd.b[0]) / 2 : pr.x + pr.w / 2, pdy = pd ? (pd.a[1] + pd.b[1]) / 2 : pr.y + pr.h / 2;
      const strip = [];
      for (const gap of [1.2, 1.6, 2, 0.8]) {
        if (away === "n" || away === "s") for (let x = 0.4; x + 1.2 <= cols - 0.4; x += 0.5) strip.push({ x, y: away === "n" ? b.y0 - gap - 1.2 : b.y1 + gap });
        else for (let y = 0.4; y + 1.2 <= rows - 0.4; y += 0.5) strip.push({ y, x: away === "w" ? b.x0 - gap - 1.2 : b.x1 + gap });
      }
      ps = [...ps, ...strip];
      const px = pdx, py = pdy, onAxis = at => (away === "n" || away === "s" ? Math.abs(at.x + 0.6 - ax) : Math.abs(at.y + 0.6 - ax)) < 3.2;
      const wins = floor.openings.filter(o => o.kind === "window").map(o => [(o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2]);   /* Fable review 5: not under the vestry's window */
      const near = (p, q) => Math.hypot(p.x + 0.6 - px, p.y + 0.6 - py) - Math.hypot(q.x + 0.6 - px, q.y + 0.6 - py), off = ps.filter(at => !onAxis(at)).sort(near);
      ps = [...off.filter(at => wins.every(([wx, wy]) => Math.hypot(at.x + 0.6 - wx, at.y + 0.6 - wy) >= 3)), ...off]; }
    /* Fable review 8 (a temple's privy at the head of the grave rows): three squares clear of every grave first */
    const graves = pieces.filter(q => q.kind === "grave"), byGraves = at => graves.every(g => !overlap({ x: at.x, y: at.y, w: 1.2, h: 1.2 }, g, 3));
    ps = [...ps.filter(byGraves), ...ps.filter(at => !byGraves(at))];
    for (const at of ps) if ((pv = put({ ...privy, ...at }))) break;
    if (holyHouse(brief.kind)) {
      const well = { id: "yard-well", kind: "well", label: worn("a stone well with a wooden winch and a bucket", "an old stone well, its winch rotted away"), w: 1.4, h: 1.4, z: 3, color: "#8a847a" };
      /* Fable review 10 (a temple's well behind the sanctuary, ten squares round from the priest's door): nearest his door first */
      const pdw = floor.openings.find(o => o.kind === "door" && /(?:priest|keeper)'s own door/.test(o.label ?? "")), toPd = at => (pdw ? Math.hypot(at.x + 0.7 - (pdw.a[0] + pdw.b[0]) / 2, at.y + 0.7 - (pdw.a[1] + pdw.b[1]) / 2) : 0);
      for (const at of [...behind(1.4, 1.4, 1.2), ...side(1.4, 1.4, 1.2)].sort((p, q) => toPd(p) - toPd(q))) if ((!pv || Math.hypot(at.x + 0.7 - pv.x - 0.6, at.y + 0.7 - pv.y - 0.6) >= 6) && put({ ...well, ...at })) break;
    }
  }
  /* by a back door of a house, a smithy or a tavern: the woodpile and the chopping stump (the fire's fuel, near the kitchen) */
  const dry = floor.rooms.some(r => r.purpose === "undergallery");   /* 0.20.0: an inn's firewood is stacked dry under its gallery (furnish.mjs) */
  if (!dry && (backs.length || main) && (row || (brief.kind !== "shop" && brief.kind !== "mill" && (brief.kind !== "chapel" || floor.rooms.some(r => r.hearth || r.purpose === "priestroom"))))) {   /* Fable review 4: a mill keeps no fire (flour dust); its firewood is the miller's house's */
    /* Fable review 6 (an inn's firewood at its guests' yard door, the far end from the kitchen): by the kitchen's door when there is one */
    const pile = { id: "yard-woodpile", kind: "woodpile", label: worn("a stack of split firewood", "a rotted heap of old firewood"), w: 2, h: 0.9, z: 3, color: "#7a5a3a" };
    /* never stacked up under a window (Fable review 1) */
    const wins = floor.openings.filter(o => o.kind === "window").map(o => { const [x0, y0] = o.a, [x1, y1] = o.b; return { x: Math.min(x0, x1) - 0.5, y: Math.min(y0, y1) - 0.5, w: Math.abs(x1 - x0) + 1, h: Math.abs(y1 - y0) + 1 }; });
    const stump = { id: "yard-stump", kind: "stump", label: worn("a chopping stump with an axe in it", "an old chopping stump, split and mossy"), w: 0.8, h: 0.8, z: 1.5, color: "#7a5a3a" };
    /* Fable review 7 (a temple's firewood stacked against its privy): a square clear of it */
    const pvq = pieces.find(q => q.id === "yard-privy"), wlq = pieces.find(q => q.id === "yard-well"), putClear = (q, opts) => (pvq && overlap(q, pvq, 1) || wlq && overlap(q, wlq, 0.6) ? null : put(q, opts));   /* review 10: and the well's (a temple's winch hemmed in) */
    /* Fable review 10 (a temple's firewood past the priest's room's corner, in open grass): a stack against a wall runs along a room's wall its
       whole length */
    const inRoom = (x, y) => floor.rooms.some(r => x >= r.x - 1.2 && x <= r.x + r.w + 1.2 && y >= r.y - 1.2 && y <= r.y + r.h + 1.2 && (x >= r.x - 0.05 && x <= r.x + r.w + 0.05 || y >= r.y - 0.05 && y <= r.y + r.h + 0.05));
    const alongWall = at => (at.w < at.h ? [[at.x + at.w / 2, at.y + 0.1], [at.x + at.w / 2, at.y + at.h - 0.1]] : [[at.x + 0.1, at.y + at.h / 2], [at.x + at.w - 0.1, at.y + at.h / 2]]).every(([x, y]) => inRoom(x, y));
    for (const d of [...backs.filter(x => /kitchen/.test(x.o.label ?? "")), ...backs.filter(x => !/kitchen/.test(x.o.label ?? ""))].filter(d => !main || d.side !== "s").filter(d => place.site !== "manor" || /kitchen/.test(d.o.label ?? ""))) {   /* (a home's kitchen door may be on the front: not there) */
      const along = d.side === "n" || d.side === "s", pw = along ? 2 : 0.9, ph = along ? 0.9 : 2;
      let got = null;
      for (const off of [1.8, -1.8, 2.8, -2.8, 3.8, -3.8, 4.8, -4.8]) { const at = beside(d, pw, ph, off); if (wins.some(w => overlap({ ...at, w: pw, h: ph }, w, 0)) || !alongWall({ ...at, w: pw, h: ph })) continue; got = putClear({ ...pile, w: pw, h: ph, ...at }); if (got) { got.off = off; break; } }
      /* (a kitchen wall all windows, or a path along it: stacked a step out in the yard beside the door, clear of the panes and beyond the
         path, a square deep, inside its frame on a site: SITE_MARGIN; Fable review 6, no manor had firewood) */
      const qw = along ? 2 : 0.8, qh = along ? 0.8 : 2;
      if (!got && !main && /kitchen|priest|keeper/.test(d.o.label ?? "")) for (const gap of [1.0, 1.15]) { for (const off of [2, -2, 3, -3]) { got = putClear({ ...pile, w: qw, h: qh, ...beside(d, qw, qh, off, gap) }); if (got) { got.off = off; break; } } if (got) break; }
      /* Fable review 8 (a humble miller's house with no firewood: its short back wall a window and a path): against a side wall without a
         window, nearest the back */
      if (!got && !main && d === backs[backs.length - 1] && !pieces.some(q => q.id === "yard-woodpile")) {
        const back = d.side, spots = [];
        for (const x of [b.x0 - 0.12 - 0.9, b.x1 + 0.12]) for (let k = 0.3; k + 2 <= b.y1 - b.y0 - 0.3; k += 0.5) spots.push({ x, y: back === "s" ? b.y1 - 2 - k : b.y0 + k, w: 0.9, h: 2 });
        for (const y of [b.y0 - 0.12 - 0.9, b.y1 + 0.12]) for (let k = 0.3; k + 2 <= b.x1 - b.x0 - 0.3; k += 0.5) spots.push({ y, x: back === "e" ? b.x1 - 2 - k : b.x0 + k, w: 2, h: 0.9 });
        for (const at of spots.filter(at => !wins.some(w => overlap(at, w, 0.3)) && alongWall(at))) { got = putClear({ ...pile, ...at }); if (got) break; }
        if (got) { for (const [dx, dy] of [[0, -1.1], [0, 2.3], [-1.1, 0], [got.w + 0.3, 0], [1.2, -1.1], [0, got.h + 0.3]]) if (putClear({ ...stump, x: got.x + dx, y: got.y + dy })) break; break; }
      }
      /* the stump goes with the woodpile, out from the wall beside it (never alone) */
      if (got) { const o = got.off; delete got.off; for (const off of [o, o + Math.sign(o), o - Math.sign(o) * 0.6]) if (putClear({ ...stump, ...beside(d, 0.8, 0.8, off, 1.1) })) break; break; }   /* (1.1 out: inside its frame on a site) */
    }
    /* 0.18.0: a home of several ranges, or one with a front door only: against any wall of it but the front one, the nearest to its back door */
    if (main && !pieces.some(q => q.id === "yard-woodpile")) {
      const d = backs.find(x => /kitchen/.test(x.o.label ?? "")) ?? backs[0] ?? front, spots = [];
      for (const r of ranges) {
        for (const x of [r.x - 1, r.x + r.w + 0.1]) for (let k = 0.3; k + 2 <= r.h - 0.3; k += 0.5) spots.push({ x, y: r.y + k, w: 0.9, h: 2 });
        for (const y of r === main ? [r.y - 1] : [r.y - 1, r.y + r.h + 0.1].filter(y => y < main.y + main.h)) for (let k = 0.3; k + 2 <= r.w - 0.3; k += 0.5) spots.push({ x: r.x + k, y, w: 2, h: 0.9 });
      }
      const hearths = place.site === "manor" ? floor.rooms.filter(r => r.purpose === "kitchen" || r.purpose === "store") : null;   /* 0.20.0: never on the front of a manor's hall */
      const far = q => Math.hypot(q.x + q.w / 2 - d.sq.x - 0.5, q.y + q.h / 2 - d.sq.y - 0.5); let got = null;
      for (const at of spots.filter(at => !wins.some(w => overlap(at, w, 0.1)) && alongWall(at)).sort((p, q) => far(p) - far(q)).filter(at => !hearths || hearths.some(r => overlap(at, r, 0.3)))) { got = putClear({ ...pile, ...at }); if (got) break; }
      if (got) for (const [dx, dy] of [[0, -1.1], [0, got.h + 0.3], [-1.1, 0], [got.w + 0.3, 0], [1.2, -1.1]]) if (putClear({ ...stump, x: got.x + dx, y: got.y + dy })) break;
    }
  }
  /* a kitchen garden behind a house of humble or comfortable means: rows of greens in a dug plot, in the back yard */
  const plot = (w, h) => ({ id: "yard-garden", kind: "garden", label: worn("a kitchen garden of a few dug rows of vegetables", "an overgrown, weed-choked garden plot"), w, h, z: 0.4, color: "#5e4630" });
  if (brief.kind === "house" && brief.means !== "grand" && !main) {
    const g = plot(3, 2), y = Math.max(0.4, b.y0 - 0.6 - g.h);
    put({ ...g, x: b.x0 + 0.6, y }, [{ x: b.x1 - 0.6 - g.w, y }, { x: (b.x0 + b.x1) / 2 - g.w / 2, y }]);
  }
  /* 0.18.0 (Fable review 1): what a home alone in its yard keeps out behind, each at the spot that suits it nearest the back door: the privy four
     to nine squares off, clear of windows and of every other room's wall; a well, but in a village, which shares its own; a garden for the household */
  const back = backs.find(x => /kitchen/.test(x.o.label ?? "")) ?? backs[0] ?? front;
  if (row && !place.crypt && back) {
    const wins = floor.openings.filter(o => o.kind === "window").map(o => [(o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2]), gap = (p, q) => Math.hypot(Math.max(0, p.x - q.x - q.w, q.x - p.x - p.w), Math.max(0, p.y - q.y - q.h, q.y - p.y - p.h));
    const seek = (p, cost, least) => { const spots = []; for (let x = 0.8; x + p.w <= cols - 0.8; x += 0.5) for (let y = 0.8; y + p.h <= main.y; y += 0.5) { const at = { ...p, x, y }, c = cost(at); if (c < 90 && fits(at)) spots.push([c, at]); }
      spots.sort((m, n) => m[0] - n[0]); return spots.length ? put(spots[0][1]) : least?.length ? seek(least[0], cost, least.slice(1)) : null; };
    /* how far each spot is on foot from the back door, round the walls and what already stands there */
    /* (0.19.0: a trade's household goes out by its own front door too, onto the yard beside the shop or forge) */
    const from = [back, ...doors.filter(d => d !== back && !leaves.includes(d) && d.o.front)].map(d => [d.sq.x, d.sq.y]), steps = new Map(from.map(([x, y]) => [`${x},${y}`, 0])), line = [...from], shut = (x, y) => x < 0 || y < 0 || x >= cols || y >= rows || [...walls, ...pieces].some(w => overlap({ x, y, w: 1, h: 1 }, w, -0.05));
    for (const [x, y] of line) for (const [i, j] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) { const k = `${x + i},${y + j}`; if (!steps.has(k) && !shut(x + i, y + j)) { steps.set(k, steps.get(`${x},${y}`) + 1); line.push([x + i, y + j]); } }
    const off = p => Math.min(...[[p.x, p.y], [p.x + p.w, p.y], [p.x, p.y + p.h], [p.x + p.w, p.y + p.h], [p.x + p.w / 2, p.y + p.h / 2]].map(([x, y]) => steps.get(`${Math.floor(x)},${Math.floor(y)}`) ?? 99));
    const pane = p => Math.min(9, ...wins.map(([x, y]) => gap(p, { x, y, w: 0, h: 0 }))), wall = p => Math.min(9, ...walls.map(q => gap(p, q)));
    const pv = seek({ id: "yard-privy", kind: "privy", label: worn("a little wooden privy with a crescent cut in its door", "a rotted, leaning wooden privy"), w: 1.2, h: 1.2, z: 7, color: "#7a5636" },
      p => { const d = off(p); return (d < 4 ? (4 - d) * 4 : d > 6 ? d - 6 : 0) + Math.max(0, 3 - pane(p)) * 5 + Math.max(0, 3 - wall(p)) * 2; });
    /* the way to the privy, then to the well, is kept clear of all that follows (a coop shut a privy in): both are worn once the yard is dressed */
    const keepWays = () => { const trial = { cols, rows, race: place.race, wall: place.wall, yard: { paths: [...place.yard.paths] }, floors: [{ outside: "yard", rooms: floor.rooms, pieces: [...floor.pieces, ...pieces] }] };
      const ways = wearSpurs(trial).yard.paths.slice(place.yard.paths.length), near = p => place.yard.paths.some(r => overlap(r, { x: p.x - 1, y: p.y - 1, w: p.w + 2, h: p.h + 2 })); taken.push(...ways.map(({ x, y, w, h }) => ({ x, y, w, h }))); return !pv || near(pv) || ways.some(r => r.spur === "privy"); };
    /* (a short town plot: the chopping stump, then the woodpile, gives way to the way out to the privy) */
    for (const id of ["yard-stump", "yard-woodpile"]) { if (keepWays()) break; const i = pieces.findIndex(p => p.id === id); if (i < 0) continue; const [p] = pieces.splice(i, 1); taken.splice(taken.indexOf(p), 1); }
    if (brief.means === "grand" || (townhome && brief.means !== "humble") || brief.settlement === "alone") seek({ id: "yard-well", kind: "well", label: worn("a stone well with a wooden winch and a bucket", "an old stone well, its winch rotted away"), w: 1.4, h: 1.4, z: 3, color: "#8a847a" },
      p => off(p) + Math.max(0, 1 - wall(p)) * 9 + (pv ? gap(p, pv) < 4.5 ? 99 : Math.max(0, 6 - gap(p, pv)) * 6 : 0));   /* (never close by the privy: a short town plot then draws from the street's) */
    keepWays();
    if (brief.means === "grand" && !townhome) {
      const n = [...[1, 2].map(i => ({ ...plot(3, 2), id: `yard-garden-${i}`, label: worn("a neat garden bed of herbs and flowers edged with box", "an overgrown, weed-choked garden bed") }))].filter(q => seek(q, p => 6 + Math.abs(off(p) - 7) * 0.5 + (wall(p) < 1 ? 9 : 0) - (pieces.some(o => o.id === "yard-garden-1") ? 6 / (1 + gap(p, pieces.find(o => o.id === "yard-garden-1"))) : 0))).length;
      if (n) seek({ id: "yard-garden-bench", kind: "seat", label: worn("a stone garden bench", "an old, cracked stone bench gone green with moss"), w: 1.6, h: 0.5, z: 1.5, color: "#8a847a" }, p => gap(p, pieces.find(o => o.id === "yard-garden-1")) + (wall(p) < 0.5 ? 9 : 0));
    } else if (!townhome) { const big = brief.household === "large", sizes = [...(big ? [[6, 3], [3, 6], [5, 3], [4, 3], [3, 4]] : [[4, 2], [3, 3]]), [3, 2], [2, 3]].map(([w, h]) => plot(w, h)); seek(sizes[0], p => off(p) + (pv && gap(p, pv) < 1 ? 9 : 0) + (wall(p) < 0.5 ? 9 : 0), sizes.slice(1)); }
    /* what a household keeps of its own: hens, a heap, a rick out in the country, a few fruit trees */
    if (brief.means !== "grand" && (!townhome || pick(3, 2))) seek({ id: "yard-coop", kind: "coop", label: worn("a small timber hen coop", "a small, empty timber hen coop, its door hanging and its hens long gone"), w: 1.3, h: 1, z: 3.5, color: "#7a5a3a" }, p => Math.abs(off(p) - 6) + (wall(p) < 0.6 ? 9 : 0) + (gap(p, pv ?? p) < 1 ? 5 : 0));
    if (brief.means !== "grand" && !townhome && pick(4, 3)) seek({ id: "yard-muck", kind: "muck", label: worn("a household midden heap", "an old midden heap, grassed over"), w: 1.4, h: 1.2, z: 1.5, color: "#5a4632" }, p => Math.abs(off(p) - 9) + Math.max(0, 3 - pane(p)) * 5 + pieces.filter(q => q.kind === "well").reduce((a, q) => a + Math.max(0, 5 - gap(p, q)) * 4, 0));
    if (brief.settlement === "alone" && brief.means !== "grand") seek({ id: "yard-rick", kind: "haystack", label: worn("a thatched hay rick", "a slumped hay rick, rotted black"), w: 1.8, h: 1.8, z: 6, color: "#b89a50" }, p => Math.abs(off(p) - 10) + Math.max(0, 3 - pane(p)) * 5 + (wall(p) < 2 ? 9 : 0));
    if (!townhome) for (let i = 1, n = 1 + pick(5, 4); i <= n; i++) { const a = (lot >>> (i * 3)) % 97 / 97, tx = 1 + a * (cols - 4), ty = 1 + (((lot >>> (i * 5)) % 89) / 89) * (rows - 4), q = { id: `yard-fruit-${i}`, kind: "shrub", label: worn("a small apple tree", "an apple tree run wild"), w: 1.4, h: 1.4, z: 8, color: "#5a7a38" };
      let best = null; for (let x = 0.8; x + 1.4 <= cols - 0.8; x += 0.5) for (let y = 0.8; y + 1.4 <= rows - 0.8; y += 0.5) { const p = { ...q, x, y }; if (wall(p) < 1.2 || pane(p) < 1.5 || pieces.some(o => o.kind === "shrub" && gap(o, p) < 2) || !fits(p)) continue; const d = Math.hypot(x - tx, y - ty); if (!best || d < best.d) best = { d, x, y }; }
      if (best) put({ ...q, x: best.x, y: best.y }); }
  }
  /* 0.5.2: the land's trees, at their own spots, after what stands by the doors and behind (those belong to the household) and before the
     edge planting. A crown may overhang a path or the map's edge (it is above them), never the building or a door's clear squares; its trunk stands on open yard. */
  if (land && corners) {   /* Fable review 4: the land's trees once, with the first building's yard (a miller's house has its own yard too) */
    const paths = taken.filter(t => t.path);
    const fitsTree = q => { const tx = q.x + q.w / 2, ty = q.y + q.h / 2, trunk = { x: tx - 0.3, y: ty - 0.3, w: 0.6, h: 0.6 };
      if (tx < 0.4 || ty < 0.4 || tx > cols - 0.4 || ty > rows - 0.4) return false;
      if (walls.some(w => overlap(q, w, 0.15))) return false;
      if (paths.some(p => overlap(trunk, p, 0.1))) return false;
      if (taken.some(t => !t.path && overlap(q, t, 0.05))) return false;
      /* (0.20.0: nor over the way out from under an inn's gallery or its cart way) */
      if (floor.rooms.some(r => (r.purpose === "undergallery" || r.purpose === "cartway") && overlap(q, { x: r.x - 1, y: r.y - 1, w: r.w + 2, h: r.h + 2 }))) return false;
      /* nor over the clear floor another piece needs (a trough's front, a bench's seat): place.mjs `problems` refuses it (review 0.5.2 #3) */
      return [...pieces, ...floor.pieces].every(p => useZones(p).every(z => !overlap(q, z, 0.05))); };
    for (const q of landTrees(land, season, fitsTree)) { pieces.push(q); taken.push(q); }
  }
  /* planting at the edges: a shrub at each of the map's corners, a flower bed along the front of a kept house or shop */
  const fenced = row ? 0.6 + pick(6, 5) * 0.4 : 0;   /* (inside the plot's fence) */
  if (corners) [[0.5, 0.5], [cols - 1.5, 0.5], [0.5, rows - 1.5], [cols - 1.5, rows - 1.5]].map(([x, y]) => [x + (x < 1 ? fenced : -fenced), y + (y < 1 ? fenced : -fenced)]).forEach(([x, y], i) => row && (lot >>> (12 + i * 3)) % (townhome ? 4 : 2) ? null :
    put({ id: `yard-shrub-${i + 1}`, kind: "shrub", label: worn(land ? shrubOfLand(land, ground.main) : "a shrub", land ? `${shrubOfLand(land, ground.main)}, wild and overgrown` : "a wild, overgrown shrub"), x, y, w: 1, h: 1, z: 3, color: "#4e6b34" }, [{ x: x + (x < 1 ? 1 : -1), y }, { x, y: y + (y < 1 ? 1 : -1) }]));
  /* (0.21.0: none in a dry country's yard, nor one left for years) */
  if (front && kept && brief.country !== "dry" && (brief.kind === "shop" || (brief.kind === "tavern" && brief.means !== "humble") || (brief.kind === "house" && pick(2, 3) !== 1))) {   /* review 0.5.1 #3 */
    const bed = { id: "yard-flowers", kind: "flowers", label: worn("a flower bed along the front wall", "a bed of weeds along the front wall"), w: 2, h: 0.7, z: 0.5, color: "#5e4630" };
    const along = front.side === "n" || front.side === "s", bw = along ? 2 : 0.7, bh = along ? 0.7 : 2;
    for (const off of [-2.2, 2.2, -3.4, 3.4, -4.6, 4.6].map(o => o * hand)) if (put({ ...bed, w: bw, h: bh, ...beside(front, bw, bh, off) })) break;
  }
  /* a low fence along the front of a comfortable or grand house, with a gap for each path (its gate). 0.18.0: right round a home that stands
     alone in its yard, whoever owns it: hurdles, pickets, or a town plot's boards at the sides and back. 0.19.0: a trade's and a tavern's at the
     sides and back only, their front open to whoever comes by road */
  const open = row && brief.kind !== "house";
  /* 0.21.0: a rich house alone in the wilds has a wall no one sees over, and a gate on its way to the road; its gaps for other paths are plain ways through */
  const walled = row && brief.kind === "house" && brief.means === "grand" && brief.settlement === "alone", T = walled ? 0.4 : 0.15;
  if ((open || brief.kind === "house") && (row || brief.means !== "humble") && (row || front?.side === "s")) {
    const words = side => (walled ? ["a stone wall round the grounds, higher than a man", "an old stone wall round the grounds, higher than a man, ivy over it"] : row && brief.means === "grand" ? ["a low stone wall round the grounds", "a low, broken stone wall round the grounds"] : side === "s" && brief.means !== "humble" ? ["a low wooden picket fence along the front, with a gate on the path", "a broken, leaning picket fence along the front"]
      : townhome && side !== "s" ? ["a fence of close boards along the edge of the plot", "a broken fence of boards, half its planks gone"] : brief.means === "humble" ? ["a low fence of woven hurdles", "a rotted, fallen hurdle fence"] : ["a low wooden picket fence round the plot", "a broken, leaning picket fence"]);
    let n = 0;
    for (const side of open ? ["n", "w", "e"] : row ? ["s", "n", "w", "e"] : ["s"]) {
      const flat = side === "s" || side === "n", len = flat ? cols : rows, line = side === "s" ? rows - 0.3 - T : side === "e" ? cols - 0.3 - T : 0.3, ps = place.yard?.paths ?? [];
      const gaps = ps.filter(p => (flat ? p.y < line + 0.15 && p.y + p.h > line : p.x < line + 0.15 && p.x + p.w > line)).map(p => (flat ? [p.x - 0.1, p.x + p.w + 0.1] : [p.y - 0.1, p.y + p.h + 0.1])).sort((p, q) => p[0] - q[0]);
      let x = 0.3;
      for (const [g0, g1] of [...gaps, [len - 0.3, len]]) {
        if (g0 - x >= 1) { const f = { id: `yard-fence-${++n}`, kind: walled ? "yardwall" : "fence", label: worn(...words(side)), ...(flat ? { x: r3(x), y: r3(line), w: r3(g0 - x), h: T } : { x: r3(line), y: r3(x), w: T, h: r3(g0 - x) }), z: walled ? 7 : 3, color: row && brief.means === "grand" ? "#8f897e" : "#8a6a44" };
          if (!taken.some(t => t.kind !== "fence" && t.kind !== "tree" && overlap(f, t, 0))) { pieces.push(f); } }   /* a crown is above the fence (review 0.5.2 #2) */
        x = Math.max(x, g1);   /* review 0.5.1 #10 */
      }
      /* the gate: a stone post each side of the front path, its leaves standing open */
      if (walled && side === "s") { const g = gaps.find(([a, b]) => front && a < front.sq.x + 0.5 && b > front.sq.x + 0.5) ?? gaps[0]; if (g) for (const [i, at] of [g[0] - 0.55, g[1] - 0.05].entries()) pieces.push({ id: `yard-gatepost-${i + 1}`, kind: "gatepost", label: worn("a tall stone gatepost, its iron gate standing open", "a leaning stone gatepost, its gate long gone"), x: r3(at), y: r3(line - 0.1), w: 0.6, h: 0.6, z: 8, color: "#9a948a" }); }
    }
  }
  return { pieces, lights, ground, season };
}

/** Adds the yard to a place from a brief, in place, and returns it. */
export function dressYard(place, land = null) {
  const g = place.floors.find(f => f.id === "ground"), brief = place.brief; if (!g || !brief) return place;
  landFits(place, land);
  const { pieces, lights, ground, season } = yardPieces(place, g, brief, land);
  g.pieces.push(...pieces); g.lights.push(...lights);
  landSpot(place, land, ground, season);
  return place;
}

/** Refuses a read of the land this version doesn't know, or one read for another size (0.8.0: shared with site.mjs `dressSite`). */
export function landFits(place, land) {
  if (land && !LAND_SCHEMAS.includes(land.schema)) throw new Error(`Survey Sheet's read of the land is a version this Map Generator doesn't know (${land.schema}); update the Map Generator.`);
  if (land && (land.cols !== place.cols || land.rows !== place.rows)) throw new Error(`The land was read for ${land.cols} by ${land.rows} squares, the place is ${place.cols} by ${place.rows}.`);
}

/** 0.5.2: the spot, its ground and its season (the season read once, at the build: writer.mjs keeps one already set). 0.8.0: shared with
    site.mjs `dressSite`. */
export function landSpot(place, land, ground, season) {
  if (!land) return;
  place.spot = { x: land.world.x, y: land.world.y, from: land.from ?? null, latitude: land.latitude, elev: land.elev.centre, ground: ground.main, slope: land.slope, water: land.water.squares };
  place.yard = { ...place.yard, ground: ground.tex, groundWords: ground.words, season };
}

/** What the land puts in the GM's way, in plain words: a spot mostly under water is no place for a building; water in the yard isn't drawn yet. */
export function landProblems(land, place) {
  const g = place.floors.find(f => f.id === "ground"); if (!g || !land) return { stop: null, warn: [] };
  /* 0.8.2 (u-18): a building's own squares are its rooms', not the box round them: on a site (a farm) the open ground between the
     buildings is yard */
  let wet = 0, yard = 0, under = 0, inside = 0;
  const C = place.open ? place.camp : null, inRoom = (i, j) => (C ? Math.hypot((i + 0.5 - C.x) / (C.rx + 2), (j + 0.5 - C.y) / (C.ry + 2)) < 1 : false) || g.rooms.some(r => i >= r.x && i < r.x + r.w && j >= r.y && j < r.y + r.h);
  for (let j = 0; j < land.rows; j++) for (let i = 0; i < land.cols; i++) {
    const w = (land.grids.water[j * land.cols + i] ?? 0) >= 0.5, inHouse = inRoom(i, j);
    if (inHouse) { inside++; if (w) under++; } else { yard++; if (w) wet++; }
  }
  const stop = under > inside * 0.25 ? `The ${C ? "camp" : "building"} would stand in water there: pick dry ground a little away.`
    : wet > yard * 0.5 ? `Most of the ${C ? "ground round it" : "yard"} there is water: pick drier ground a little away.` : null;   /* review 0.5.2 #13 */
  const warn = wet ? [`Water runs through ${wet} square${wet > 1 ? "s" : ""} of the ${C ? "map" : "yard"} there; the ${C ? "camp" : "yard"} doesn't draw water yet, so it is drawn as dry ground.`] : [];
  return { stop, warn };
}
