/* The yard (0.5.1; Rhea, 2026-12-11, 12:13 PM, card: "Its own painted yard"): what stands round a building from a brief, by its kind,
   means and condition (rule 10 of the community maps: a path to the door, something by the door, planting at the edges), and the season
   the painter is told. Pure logic, no Foundry globals. Yard pieces get no walls yet (0.6.0: tall blocks, low slows). */
import { kindOf } from "./catalog.mjs";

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

/** Lays out the yard of a place from a brief (ground floor only): returns { pieces, lights } to add. `brief` gives kind, means and
    condition. Each piece is checked against the paths, the squares in front of every door, the building, the chimneys and the map's edge;
    a piece that fits nowhere is left out. */
export function yardPieces(place, floor, brief) {
  const b = bounds(floor), cols = place.cols, rows = place.rows, kept = brief.condition !== "abandoned";
  const taken = [...(place.yard?.paths ?? []).map(p => ({ ...p })), ...floor.pieces.filter(p => kindOf(p).outside).map(p => ({ x: p.x, y: p.y, w: p.w, h: p.h }))];
  const doors = floor.openings.filter(o => o.kind === "door").map(o => ({ o, ...doorSide(o, b) })).filter(d => d.sq.x < b.x0 || d.sq.x >= b.x1 || d.sq.y < b.y0 || d.sq.y >= b.y1);
  for (const d of doors) taken.push({ x: d.sq.x - 0.5, y: d.sq.y - 0.5, w: 2, h: 2 });   /* a square and a half clear before every outside door */
  const house = { x: b.x0, y: b.y0, w: b.x1 - b.x0, h: b.y1 - b.y0 };
  const fits = r => r.x >= 0.2 && r.y >= 0.2 && r.x + r.w <= cols - 0.2 && r.y + r.h <= rows - 0.2 && !overlap(r, house, -0.05) && !taken.some(t => overlap(r, t, 0.05));
  const pieces = [], lights = [];
  const put = (p, opts = []) => { for (const at of [p, ...opts]) { const q = { ...p, ...at, x: r3(at.x ?? p.x), y: r3(at.y ?? p.y) }; if (fits(q)) { pieces.push(q); taken.push(q); return q; } } return null; };
  /* along a wall of the building, just outside it, beside a door: `off` squares from the door's square, toward + or - along the wall */
  /* a piece that would reach past the end of that wall is no place (review 0.5.1 #12): it goes off the map, so `fits` refuses it */
  const beside = (d, w, h, off, gap = 0.12) => {
    const { side, sq } = d, along = side === "n" || side === "s";
    const r = along ? { x: sq.x + 0.5 + off - w / 2, y: side === "s" ? b.y1 + gap : b.y0 - gap - h, w, h } : { x: side === "e" ? b.x1 + gap : b.x0 - gap - w, y: sq.y + 0.5 + off - h / 2, w, h };
    const past = along ? r.x < b.x0 - 0.01 || r.x + r.w > b.x1 + 0.01 : r.y < b.y0 - 0.01 || r.y + r.h > b.y1 + 0.01;
    return past ? { ...r, x: -99 } : r;
  };
  /* a long piece lies along the wall it stands by (review 0.5.1 #2) */
  const lie = (side, w, h) => (side === "n" || side === "s" ? { w, h } : { w: h, h: w });
  /* a double doorway is two leaves: things stand beside the pair, measured from its middle */
  const lead = doors.find(d => d.o.front) ?? doors[0], leaves = lead?.o.pair ? doors.filter(d => d.o.pair === lead.o.pair) : lead ? [lead] : [];
  const front = lead && { ...lead, sq: { x: leaves.reduce((a, d) => a + d.sq.x, 0) / leaves.length, y: leaves.reduce((a, d) => a + d.sq.y, 0) / leaves.length }, half: (leaves.length - 1) / 2 };
  const backs = doors.filter(d => !leaves.includes(d) && !(lead?.o.pair && d.o.pair === lead.o.pair));
  const worn = (k, a) => kept ? k : a;
  if (front) {
    if (brief.kind === "house") {
      const bench = { id: "yard-bench", kind: "seat", label: worn("a wooden bench against the wall beside the front door", "a broken bench against the wall beside the front door"), ...lie(front.side, 1.6, 0.5), z: 1.5, color: "#7a5636", face: front.side };
      for (const off of [1.8, -1.8, 2.6, -2.6]) { const at = beside(front, bench.w, bench.h, off); if (put({ ...bench, ...at })) break; }
      const barrel = { id: "yard-rain-barrel", kind: "barrel", label: worn("a rain barrel", "a rotted, empty rain barrel"), w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" };
      const corners = [[b.x0 - 0.92, b.y1 - 0.8], [b.x1 + 0.12, b.y1 - 0.8], [b.x0 - 0.92, b.y0], [b.x1 + 0.12, b.y0]].sort((p, q) => Math.hypot(p[0] - front.sq.x, p[1] - front.sq.y) - Math.hypot(q[0] - front.sq.x, q[1] - front.sq.y));
      put({ ...barrel, x: corners[0][0], y: corners[0][1] }, corners.slice(1).map(([x, y]) => ({ x, y })));
    }
    if (brief.kind === "shop") {
      for (const [i, sgn] of [[1, 1], [2, -1]]) {
        const post = { id: `yard-lantern-${i}`, kind: "lanternpost", label: worn("a lantern on an iron post beside the front door", "a rusted post with a broken, empty lantern beside the front door"), w: 0.35, h: 0.35, z: 7, color: "#2e2e30", lit: kept };   /* lit: drawn with a warm lamp (review 0.5.1 #5) */
        const tries = [1.4, 1.9, 2.4].map(o => sgn * (o + front.half)), first = beside(front, 0.35, 0.35, tries[0], 0.35);
        const q = put({ ...post, ...first }, tries.slice(1).flatMap(o => [beside(front, 0.35, 0.35, o, 0.35), beside(front, 0.35, 0.35, o, 0.15)]));
        /* a hooded lantern's light by Pathfinder's rules (bright 30 ft, dim 60): lit after dark by the clock (no room, clock.mjs) */
        if (q && kept) lights.push({ kind: "lantern", fixture: q.id, x: r3(q.x + q.w / 2), y: r3(q.y + q.h / 2), bright: 30, dim: 60, color: "#ffc070" });
      }
      const goods = [{ id: "yard-crate-1", kind: "crate", label: worn("a crate of goods for sale", "an empty, split crate"), w: 0.8, h: 0.8, z: 2, color: "#8a6a44" },
        { id: "yard-barrel-1", kind: "barrel", label: worn("a barrel of goods", "an empty barrel on its side"), w: 0.8, h: 0.8, z: 3, color: "#6b4a2b" }];
      let off = 2.4; for (const g of goods) { for (const o of [off, -off, off + 1, -off - 1]) if (put({ ...g, ...beside(front, g.w, g.h, o) })) break; off += 1; }
    }
    if (brief.kind === "smithy") {
      const trough = { id: "yard-trough", kind: "trough", label: worn("a water trough for horses", "a dry, cracked water trough"), ...lie(front.side, 1.6, 0.7), z: 2, color: "#6f6a62", face: front.side };
      for (const off of [2, -2, 3, -3]) if (put({ ...trough, ...beside(front, trough.w, trough.h, off, 0.6) })) break;
      const wheel = { id: "yard-wheel", kind: "wheel", label: worn("a cart wheel waiting for its iron rim", "a broken cart wheel"), w: 1.0, h: 1.0, z: 0.6, color: "#7a5a3a" };
      for (const off of [-2.2, 2.2, -3.2, 3.2]) if (put({ ...wheel, ...beside(front, 1, 1, off, 0.4) })) break;
    }
  }
  /* by a back door of a house or smithy: the woodpile and the chopping stump (the fire's fuel, near the kitchen) */
  if (backs.length && brief.kind !== "shop") {
    const d = backs[0], pile = { id: "yard-woodpile", kind: "woodpile", label: worn("a stack of split firewood", "a rotted heap of old firewood"), w: 2, h: 0.9, z: 3, color: "#7a5a3a" };
    const along = d.side === "n" || d.side === "s", pw = along ? 2 : 0.9, ph = along ? 0.9 : 2;
    for (const off of [1.8, -1.8, 2.8, -2.8]) if (put({ ...pile, w: pw, h: ph, ...beside(d, pw, ph, off) })) break;
    const stump = { id: "yard-stump", kind: "stump", label: worn("a chopping stump with an axe in it", "an old chopping stump, split and mossy"), w: 0.8, h: 0.8, z: 1.5, color: "#7a5a3a" };
    for (const off of [-1.8, 1.8, -2.8, 2.8]) if (put({ ...stump, ...beside(d, 0.8, 0.8, off, 1.2) })) break;
  }
  /* a kitchen garden behind a house of humble or comfortable means: rows of greens in a dug plot, in the back yard */
  if (brief.kind === "house" && brief.means !== "grand") {
    const g = { id: "yard-garden", kind: "garden", label: worn("a kitchen garden of a few dug rows of vegetables", "an overgrown, weed-choked garden plot"), w: 3, h: 2, z: 0.4, color: "#5e4630" };
    const y = Math.max(0.4, b.y0 - 0.6 - g.h);
    put({ ...g, x: b.x0 + 0.6, y }, [{ x: b.x1 - 0.6 - g.w, y }, { x: (b.x0 + b.x1) / 2 - g.w / 2, y }]);
  }
  /* planting at the edges: a shrub at each of the map's corners, a flower bed along the front of a kept house or shop */
  [[0.5, 0.5], [cols - 1.5, 0.5], [0.5, rows - 1.5], [cols - 1.5, rows - 1.5]].forEach(([x, y], i) =>
    put({ id: `yard-shrub-${i + 1}`, kind: "shrub", label: worn("a shrub", "a wild, overgrown shrub"), x, y, w: 1, h: 1, z: 3, color: "#4e6b34" }, [{ x: x + (x < 1 ? 1 : -1), y }, { x, y: y + (y < 1 ? 1 : -1) }]));
  if (front && (brief.kind === "house" || brief.kind === "shop")) {   /* review 0.5.1 #3 */
    const bed = { id: "yard-flowers", kind: "flowers", label: worn("a flower bed along the front wall", "a bed of weeds along the front wall"), w: 2, h: 0.7, z: 0.5, color: "#5e4630" };
    const along = front.side === "n" || front.side === "s", bw = along ? 2 : 0.7, bh = along ? 0.7 : 2;
    for (const off of [-2.2, 2.2, -3.4, 3.4, -4.6, 4.6]) if (put({ ...bed, w: bw, h: bh, ...beside(front, bw, bh, off) })) break;
  }
  /* a low fence along the front of a comfortable or grand house, with a gap for each path (its gate) */
  if (brief.kind === "house" && brief.means !== "humble" && front?.side === "s") {
    const y = rows - 0.45, gaps = (place.yard?.paths ?? []).filter(p => p.y + p.h >= rows - 0.01).map(p => [p.x - 0.1, p.x + p.w + 0.1]).sort((p, q) => p[0] - q[0]);
    let x = 0.3, n = 0;
    for (const [g0, g1] of [...gaps, [cols - 0.3, cols]]) {
      if (g0 - x >= 1) { const f = { id: `yard-fence-${++n}`, kind: "fence", label: worn("a low wooden picket fence along the front, with a gate on the path", "a broken, leaning picket fence along the front"), x: r3(x), y: r3(y), w: r3(g0 - x), h: 0.15, z: 3, color: "#8a6a44" };
        if (!taken.some(t => t.kind !== "fence" && overlap(f, t, 0))) { pieces.push(f); } }
      x = Math.max(x, g1);   /* review 0.5.1 #10 */
    }
  }
  return { pieces, lights };
}

/** Adds the yard to a place from a brief, in place, and returns it. */
export function dressYard(place) {
  const g = place.floors.find(f => f.id === "ground"), brief = place.brief; if (!g || !brief) return place;
  const { pieces, lights } = yardPieces(place, g, brief);
  g.pieces.push(...pieces); g.lights.push(...lights);
  return place;
}
