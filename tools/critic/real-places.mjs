/* The critic's real-places checks (0.12.0, C41 to C54; the owner's answers of 2026-12-22): spans, ranges, hallways, stacks, walls, windows, roofs,
   beds, farm buildings, mill water, paths and fire. Each reads the place's own facts (class, cover, span, job, bears, axis...), never a kind's
   or a room's name. Each returns [{ value, said, keys, missing? }]: `keys` say which of the rule's waits the hit falls under (waits.mjs);
   `missing` is a fact a later release adds, counted apart so a check that can't look yet never reads as a pass. */
import { kindOf } from "../../scripts/catalog.mjs";
import { floorsFor } from "../../scripts/ranges.mjs";
import { classOf, householdOf, farmBuildingsOf, fitsOf, prisonOf, FITS, SETTLEMENTS, materialsOf, glazingOf, litRoom, hutOf } from "../../scripts/surroundings.mjs";
import { sleepersOf } from "../../scripts/furnish.mjs";

const E = 0.01, mid = q => [q.x + q.w / 2, q.y + q.h / 2];
const boxGap = (p, q) => Math.hypot(Math.max(0, q.x - (p.x + p.w), p.x - (q.x + q.w)), Math.max(0, q.y - (p.y + p.h), p.y - (q.y + q.h)));
/* one stands on the other: they share floor, or the post takes no square and stands within it */
const meets = (p, q) => (p.w * p.h && q.w * q.h ? overlap(p, q) > 0 : boxGap(p, q) < E);
const overlap = (p, q) => Math.max(0, Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x)) * Math.max(0, Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y));
const holds = (r, q) => { const [x, y] = mid(q); return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h && (!q.bld || !r.bld || q.bld === r.bld); };
const opMid = o => [(o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2];
/* which side of a room an opening is on, or null */
const sideOf = (o, r) => { const [x, y] = opMid(o); if (o.bld && r.bld && o.bld !== r.bld) return null;
  if (y > r.y - E && y < r.y + r.h + E) { if (Math.abs(x - r.x) < E) return "w"; if (Math.abs(x - r.x - r.w) < E) return "e"; }
  if (x > r.x - E && x < r.x + r.w + E) { if (Math.abs(y - r.y) < E) return "n"; if (Math.abs(y - r.y - r.h) < E) return "s"; } return null; };
const ways = (f, r) => f.openings.filter(o => (o.kind === "door" || o.kind === "gap") && sideOf(o, r));
const inside = r => !r.solid && !r.inWall && (r.cover === "roofed" || r.cover === "vaulted");
/* which waits a hit in a room or part of this class falls under: a castle's whole, else the class */
const keysOf = (place, cls) => [place.castle ? "castle" : null, cls];
const partName = (place, bld) => bld ?? place.brief?.kind ?? "the place";
/* every building part of a place: [{ bld, cls, floors: [{ f, rooms }] }], its walled-in and open rooms left out */
export function partsOf(place) {
  const m = new Map();
  for (const f of place.floors) for (const r of f.rooms) { if (!inside(r)) continue; const cls = classOf(place, f, r), k = `${r.bld ?? ""}|${cls}`;
    if (!m.has(k)) m.set(k, { bld: r.bld ?? null, cls, floors: new Map() }); const p = m.get(k); if (!p.floors.has(f)) p.floors.set(f, []); p.floors.get(f).push(r); }
  return [...m.values()].map(p => ({ ...p, floors: [...p.floors].map(([f, rooms]) => ({ f, rooms })) }));
}

/* ---------- C41: spans ---------- */
const BAY = 3, VAULT = 8;
/** The rows of posts and pillars that part a room across its short side: [{ lo, hi }], each its row's faces, measured from the room's near wall. A row
    is three or more in line, no more than a bay apart and from the end walls (two in a room 7 to 9 each way). */
export function rowsOf(f, r) {
  const wide = r.w <= r.h, along = q => (wide ? q.y : q.x), len = q => (wide ? q.h : q.w), across = q => (wide ? q.x - r.x : q.y - r.y), thick = q => (wide ? q.w : q.h);
  const long = Math.max(r.w, r.h), a0 = wide ? r.y : r.x, least = [r.w, r.h].every(n => n >= 7 && n <= 9) ? 2 : 3, lines = [];
  for (const q of f.pieces.filter(q => (q.bears ?? kindOf(q).bears) && holds(r, q))) { const c = across(q) + thick(q) / 2, l = lines.find(l => Math.abs(l.c - c) < 0.3); if (l) l.qs.push(q); else lines.push({ c, qs: [q] }); }
  return lines.filter(({ qs }) => { if (qs.length < least) return false; const s = qs.map(q => [along(q) - a0, along(q) - a0 + len(q)]).sort((x, y) => x[0] - y[0]);
    return s[0][0] <= BAY + 0.6 && long - s.at(-1)[1] <= BAY + 0.6 && s.every((x, i) => !i || x[0] - s[i - 1][1] <= BAY + E); })
    .map(({ qs }) => ({ lo: Math.min(...qs.map(across)), hi: Math.max(...qs.map(q => across(q) + thick(q))) })).sort((x, y) => x.lo - y.lo);
}
export function spans(place) {
  const out = [];
  for (const f of place.floors) for (const r of f.rooms.filter(inside)) { const cls = classOf(place, f, r), limit = r.cover === "vaulted" ? Math.max(VAULT, r.span ?? 0) : r.span, keys = keysOf(place, cls);
    const rows = rowsOf(f, r), at = [0, ...rows.flatMap(x => [x.lo, x.hi]), Math.min(r.w, r.h)], strips = []; for (let i = 0; i < at.length; i += 2) strips.push(at[i + 1] - at[i]);
    const worst = Math.max(...strips); if (worst > limit + E) out.push({ value: +worst.toFixed(2), keys, said: `${r.label} (${f.id}) spans ${+worst.toFixed(1)} clear (at most ${limit})` });
    /* the posts themselves: something under each, none on the axis or between two doors that face each other */
    const posts = f.pieces.filter(q => (q.bears ?? kindOf(q).bears) && holds(r, q)); if (!posts.length) continue;
    const below = place.floors.filter(g => (g.elev ?? 0) < (f.elev ?? 0) && g.rooms.some(x => x.bld === r.bld)).sort((a, b) => (b.elev ?? 0) - (a.elev ?? 0))[0];
    const ds = f.openings.filter(o => o.kind === "door" || o.kind === "gap").map(o => ({ o, s: sideOf(o, r) })).filter(d => d.s), ends = (o, i) => [Math.min(o.a[i], o.b[i]), Math.max(o.a[i], o.b[i])];
    for (const q of posts) { const [x, y] = mid(q);
      /* (0.16.0: where nothing is dug under it, as beside a pit prison, it stands on the ground) */
      const dug = below && !((below.elev ?? 0) < 0 && !below.rooms.some(g => x > g.x - E && x < g.x + g.w + E && y > g.y - E && y < g.y + g.h + E));
      if (dug && !below.pieces.some(p => (p.bears ?? kindOf(p).bears) && meets(p, q)) && !below.rooms.some(g => g.solid && x > g.x && x < g.x + g.w && y > g.y && y < g.y + g.h)
        && !below.walls.some(w => { const [x0, x1] = [w.a[0], w.b[0]].sort((a, b) => a - b), [y0, y1] = [w.a[1], w.b[1]].sort((a, b) => a - b); return x > x0 - q.w / 2 - E && x < x1 + q.w / 2 + E && y > y0 - q.h / 2 - E && y < y1 + q.h / 2 + E; }))
        out.push({ value: 0, keys, said: `${q.id} (${f.id}) carries weight with nothing under it on ${below.id}` });
      if (r.axis) { const [[ax, ay], [bx, by]] = r.axis; if (boxGap(q, { x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(bx - ax), h: Math.abs(by - ay) }) < E) out.push({ value: 0, keys, said: `${q.id} (${f.id}) stands on ${r.label}'s middle line` }); }
      for (const [p, s] of [["n", "s"], ["w", "e"]]) for (const a of ds.filter(d => d.s === p)) for (const b of ds.filter(d => d.s === s)) { const i = p === "n" ? 0 : 1, [a0, a1] = ends(a.o, i), [b0, b1] = ends(b.o, i), lo = Math.max(a0, b0), hi = Math.min(a1, b1);
        /* (0.16.0: a post on the grid's crossing at the edge of the doors' line leaves the way open: it takes half its own width, a fifth of a square) */
        const into = Math.min(hi, i ? q.y + q.h : q.x + q.w) - Math.max(lo, i ? q.y : q.x);
        if (into > (q.post ? q.w / 2 : 0) + E) out.push({ value: 0, keys, said: `${q.id} (${f.id}) stands between two facing doors of ${r.label}` }); } } }
  return out;
}

/* ---------- C42: one span deep ---------- */
const cellsOf = r => { const c = []; for (let x = Math.floor(r.x + E); x < r.x + r.w - E; x++) for (let y = Math.floor(r.y + E); y < r.y + r.h - E; y++) c.push(`${x},${y}`); return c; };
/** The side of the largest square that fits in a set of cells. */
export function largestSquare(cells) {
  const S = new Set(cells), D = new Map(); let best = 0;
  for (const [x, y] of [...S].map(k => k.split(",").map(Number)).sort((a, b) => a[1] - b[1] || a[0] - b[0])) { const n = 1 + Math.min(D.get(`${x - 1},${y}`) ?? 0, D.get(`${x},${y - 1}`) ?? 0, D.get(`${x - 1},${y - 1}`) ?? 0); D.set(`${x},${y}`, n); if (n > best) best = n; }
  return best;
}
/* a shape cut along every inner wall that runs its whole length: the shapes left */
function cutByWalls(f, blds, cells) {
  const P = cells.map(k => k.split(",").map(Number)), x0 = Math.min(...P.map(p => p[0])), x1 = Math.max(...P.map(p => p[0])) + 1, y0 = Math.min(...P.map(p => p[1])), y1 = Math.max(...P.map(p => p[1])) + 1;
  const S = new Set(cells), full = (v, i) => { let need = 0, got = 0; const segs = f.walls.filter(w => (!w.bld || blds.has(w.bld)) && Math.abs(w.a[i] - v) < E && Math.abs(w.b[i] - v) < E).map(w => [Math.min(w.a[1 - i], w.b[1 - i]), Math.max(w.a[1 - i], w.b[1 - i])]);
    for (let t = i ? x0 : y0; t < (i ? x1 : y1); t++) { const [a, b] = i ? [`${t},${v - 1}`, `${t},${v}`] : [`${v - 1},${t}`, `${v},${t}`]; if (!S.has(a) || !S.has(b)) continue; need++; if (segs.some(s => s[0] < t + 0.5 && s[1] > t + 0.5)) got++; }
    return need > 0 && got === need; };
  const vs = [], hs = []; for (let v = x0 + 1; v < x1; v++) if (full(v, 0)) vs.push(v); for (let v = y0 + 1; v < y1; v++) if (full(v, 1)) hs.push(v);
  const cut = (at, i) => { const g = new Map(); for (const p of P) { const k = at.filter(v => p[i] >= v).length; if (!g.has(k)) g.set(k, []); g.get(k).push(`${p[0]},${p[1]}`); } return [...g.values()]; };
  return [vs.length ? cut(vs, 0) : null, hs.length ? cut(hs, 1) : null].filter(Boolean);
}
export function oneSpanDeep(place, P = { max: 6, hallway: 2, shared: 3 }) {
  const out = [], heavy = c => c === "great" || c === "strong";
  for (const f of place.floors) { const parts = new Map();
    for (const r of f.rooms.filter(r => inside(r) && r.cover === "roofed")) { const cls = classOf(place, f, r); if (cls === "under") continue; const k = r.bld ?? ""; if (!parts.has(k)) parts.set(k, { blds: new Set([k]), cls: new Set([cls]), rooms: [] }); parts.get(k).rooms.push(r); }
    /* two parts that share a wall for 3 squares or more are one shape, unless both are great or strong */
    const list = [...parts.values()], touch = (a, b) => a.rooms.some(p => b.rooms.some(q => { const ox = Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x), oy = Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y); return (Math.abs(ox) < E && oy >= P.shared - E) || (Math.abs(oy) < E && ox >= P.shared - E); }));
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (!([...list[i].cls].every(heavy) && [...list[j].cls].every(heavy)) && touch(list[i], list[j])) {
      for (const b of list[j].blds) list[i].blds.add(b); for (const c of list[j].cls) list[i].cls.add(c); list[i].rooms.push(...list[j].rooms); list.splice(j, 1); j = i; }
    for (const { blds, cls, rooms } of list) { const C = [...cls][0], cells = [], limit = Math.max(P.max, ...rooms.map(r => r.span ?? 0)), aisled = r => !["dwelling", "trade"].includes(classOf(place, f, r));
      const all = new Set(rooms.flatMap(cellsOf));
      for (const r of rooms) {
        /* a great house's hallway on the outer side of its rooms is no second room deep */
        if (cls.has("great") && Math.min(r.w, r.h) <= P.hallway && Math.max(r.w, r.h) > 2 * Math.min(r.w, r.h)) { const v = r.w < r.h, free = d => { let n = 0; for (let t = 0; t < Math.max(r.w, r.h); t++) if (!all.has(v ? `${d < 0 ? r.x - 1 : r.x + r.w},${r.y + t}` : `${r.x + t},${d < 0 ? r.y - 1 : r.y + r.h}`)) n++; return n / Math.max(r.w, r.h); };
          if (free(-1) > 0.8 || free(1) > 0.8) continue;
          /* 0.20.0: a hallway that a second range joins: only the lengths with a room on both sides count */
          cells.push(...cellsOf(r).filter(k => { const [x, y] = k.split(",").map(Number); return v ? all.has(`${r.x - 1},${y}`) && all.has(`${r.x + r.w},${y}`) : all.has(`${x},${r.y - 1}`) && all.has(`${x},${r.y + r.h}`); })); continue; }
        const rows = aisled(r) ? rowsOf(f, r) : []; if (!rows.length) { cells.push(...cellsOf(r)); continue; }
        /* an aisled room counts by its widest strip */
        const at = [0, ...rows.flatMap(x => [x.lo, x.hi]), Math.min(r.w, r.h)], s = []; for (let i = 0; i < at.length; i += 2) s.push([at[i], at[i + 1]]); const w = s.reduce((a, b) => (b[1] - b[0] > a[1] - a[0] + E ? b : a));
        cells.push(...cellsOf(r).filter(k => { const [x, y] = k.split(",").map(Number), t = r.w <= r.h ? x + 0.5 - r.x : y + 0.5 - r.y; return t > w[0] && t < w[1]; })); }
      const n = largestSquare(cells); if (n <= limit) continue;
      const cuts = [...cls].every(heavy) ? cutByWalls(f, blds, cells) : [], own = s => { const S = new Set(s); return { n: largestSquare(s), max: Math.max(P.max, ...rooms.filter(r => cellsOf(r).some(k => S.has(k))).map(r => r.span ?? 0)) }; },
        ok = s => { const o = own(s); return o.n <= o.max; },
        /* (0.16.0: a strong part's strip parted again by a wall across its whole width: the beams of each room rest on walls) */
        fits = cuts.some(c => c.every(s => ok(s) || (C === "strong" && cutByWalls(f, blds, s).some(d => d.every(ok))))), name = [...blds].map(b => b || partName(place)).join(" and "), keys = keysOf(place, C);
      /* walled into strips, what is told is the worst strip, by its own limit */
      const worst = fits ? null : cuts.map(c => c.map(own).filter(o => o.n > o.max).sort((a, b) => b.n - a.n)).sort((a, b) => a[0].n - b[0].n)[0]?.[0] ?? { n, max: limit };
      if (fits && C === "strong") continue;   /* a spine wall */
      const roofs = [...blds].flatMap(b => roofsOf(place, b || null) ?? []).length;
      if (fits && roofs >= Math.ceil(n / limit - E)) continue;   /* 0.14.0: ranges side by side, each under its own roof */
      out.push(fits ? { value: n, keys, said: `${name} (${f.id}) is ${n} deep in ranges side by side under ${roofs === 1 ? "one roof" : `${roofs} roofs`}` } : { value: worst.n, keys, said: `${name} (${f.id}) is ${worst.n} by ${worst.n} under one roof (one span deep: at most ${worst.max})` }); } }
  return out;
}

/* ---------- C43: no hallway in a dwelling or a trade ---------- */
export function noHallway(place, P = { over: 4, stairRoom: 6 }) {
  const out = []; if (["crumbling", "fallen"].includes(place.brief?.condition)) return out;   /* (0.19.0: a ruin's storeroom, its shelves long gone, is no hallway; the same plan is looked at furnished) */
  for (const f of place.floors) for (const r of f.rooms.filter(inside)) { const cls = classOf(place, f, r); if ((cls !== "dwelling" && cls !== "trade") || r.w * r.h <= P.over) continue;
    const n = ways(f, r).length; if (n < 2) continue; const mine = f.pieces.filter(q => holds(r, q));
    if (mine.some(q => ["work", "rest", "store"].includes(kindOf(q).job) && !kindOf(q).hung)) continue;
    const climb = mine.filter(q => ["stairs", "stairwell", "spiral", "ladder"].includes(q.kind)); if (climb.length && r.w * r.h - climb.reduce((s, q) => s + q.w * q.h, 0) <= P.stairRoom + E) continue;
    out.push({ value: r.w * r.h, keys: keysOf(place, cls), said: `${r.label} (${f.id}), ${r.w} by ${r.h}, has ${n} doors and nothing anyone does there` }); }
  return out;
}

/* ---------- C44: a fire shows on every floor above it, and on the roof ---------- */
const FIRES = ["hearth", "forge", "oven"];
export function fireShows(place) {
  const out = [], noRoof = new Set();
  for (const f of place.floors) for (const q of f.pieces.filter(q => FIRES.includes(q.kind) && !q.id?.startsWith("yard-"))) { const r = f.rooms.find(r => inside(r) && holds(r, q)); if (!r) continue; const keys = keysOf(place, classOf(place, f, r)), [x, y] = mid(q);
    /* its breast may stand on the wall's outer face, beside it: past the whole thickness of a keep's wall */
    const own = [q, ...f.pieces.filter(c => c.kind === "chimney" && boxGap(c, q) < (place.keep ? 2.2 : 0.3))];
    for (const g of place.floors.filter(g => (g.elev ?? 0) > (f.elev ?? 0) && g.rooms.some(s => s.bld === r.bld && x >= s.x && x <= s.x + s.w && y >= s.y && y <= s.y + s.h)))
      if (!g.pieces.some(c => (c.kind === "chimney" || FIRES.includes(c.kind)) && own.some(o => overlap(c, o) > 0.05))) out.push({ value: 0, keys, said: `${q.label ?? q.id} (${f.id}) has no stack over it on ${g.id}` });
    const stacks = roofsOf(place, r.bld); if (!stacks) noRoof.add(r.bld ?? ""); else if (!stacks.some(s => (s.stacks ?? []).some(c => own.some(o => overlap(c, o) > 0.05)))) out.push({ value: 0, keys, said: `${q.label ?? q.id} (${f.id}) has no stack or vent on its roof` }); }
  for (const b of noRoof) out.push({ value: 0, missing: true, keys: [], said: `${b || partName(place)} has a fire and no roof record to show its stack` });
  return out;
}
/* a part's roof records ({ box, form, cover, stacks }), or null where it has none yet */
const roofsOf = (place, bld) => { const r = (place.buildings?.find(b => b.id === bld) ?? place).roofRecords; return Array.isArray(r) && r.length ? r : null; };
const aboveGround = place => partsOf(place).filter(p => p.cls !== "under" && p.floors.some(({ f }) => (f.elev ?? 0) >= 0));

/* ---------- C45: a strong part's walls are solid ---------- */
export function solidWalls(place, P = {}) {
  const out = [];
  for (const p of partsOf(place).filter(p => p.cls === "strong" && !(P.standing ?? []).some(x => place[x.place] && p.bld === x.bld))) { const keys = keysOf(place, "strong"), T = (place.buildings?.find(b => b.id === p.bld) ?? place).wall;
    if (!(T > 0)) { out.push({ value: 0, missing: true, keys, said: `${partName(place, p.bld)} doesn't say how thick its walls are` }); continue; }
    for (const { f, rooms } of p.floors) { /* (its outer wall is its outline's: a gatehouse's open platform between its two gate rooms is inside it) */
      const foot = new Set(f.rooms.filter(r => (r.bld ?? null) === p.bld).flatMap(cellsOf)); let n = 0;
      for (const k of rooms.flatMap(cellsOf)) { const [x, y] = k.split(",").map(Number); let near = false; for (let i = -T; i <= T && !near; i++) for (let j = -T; j <= T && !near; j++) if (!foot.has(`${x + i},${y + j}`)) near = true; if (near) n++; }
      if (n) out.push({ value: n, keys, said: `${partName(place, p.bld)} (${f.id}): ${n} squares of its rooms lie within its outer wall's ${T}` }); } }
  return out;
}

/* ---------- C46, C47: windows and roofs carry their records ---------- */
/* what the table gives a part, asked by class and means and never read off the place's own `materials` */
const tableOf = (place, p) => materialsOf(place.brief ?? {}, { cls: hutOf(place, p.floors) ? null : p.cls, hotWork: p.floors.some(({ rooms }) => rooms.some(r => r.hotWork)) });
/** Every window says what is in it, and says what the table gives it (a labelled window seat of a keep too); one said shut for
    good, as over a mill's wheel, has shutters whatever the table gives. */
export function glazed(place) {
  const n = new Map(), wrong = new Map(), means = place.brief?.means, add = (m, k) => m.set(k, (m.get(k) ?? 0) + 1);
  for (const f of place.floors) for (const o of f.openings) { if (o.kind !== "window") continue; const b = o.bld ?? ""; if (!o.glazing) { add(n, b); continue; }
    const r = litRoom(f, o), want = o.slit ? "slit" : /shutters closed/.test(o.label ?? "") ? "shutters" : r && means ? glazingOf(classOf(place, f, r), means, r) ?? "shutters" : null; if (want && o.glazing !== want) add(wrong, `${b}|${o.glazing}|${want}`); }
  return [...[...n].map(([b, k]) => ({ value: k, keys: [], said: `${b || partName(place)}: ${k} windows don't say what is in them` })),
    ...[...wrong].map(([w, k]) => { const [b, has, want] = w.split("|"); return { value: k, keys: [], said: `${b || partName(place)}: ${k} windows are "${has}" where the table gives "${want}"` }; })];
}
/** Every part above ground has a record a range, and outside a castle and a keep each is covered with what the table gives, no fire that works all
    day under thatch, and every roof a floor shows says the same cover. */
export function roofed(place) {
  const out = [], own = !!(place.castle || place.keep), seen = new Set();
  for (const p of aboveGround(place)) { const name = partName(place, p.bld); if (seen.has(p.bld)) continue; seen.add(p.bld);
    const recs = roofsOf(place, p.bld); if (!recs) { out.push({ value: 0, keys: [], said: `${name} has no roof record` }); continue; }
    for (const r of recs) if (!r.box || !r.form || !r.cover || !Array.isArray(r.stacks)) out.push({ value: 0, keys: [], said: `${name} has a roof record without its box, form, cover or stacks` });
    if (own || !place.brief) continue; const want = tableOf(place, p).roof;
    for (const r of recs) if (r.form !== "open" && r.cover !== want) out.push({ value: 0, keys: [], said: `${name} is roofed with ${r.cover} where the table gives ${want}` });
    for (const f of place.floors) for (const r of f.roofs ?? []) if ((r.bld ?? null) === p.bld && !r.flat && r.cover !== want) out.push({ value: 0, keys: [], said: `${name}'s roof on ${f.id} says ${r.cover ?? "nothing"} where the table gives ${want}` }); }
  return out;
}

/* ---------- C48: the right kind for the settlement (the table, asked once) ---------- */
/** `kinds`: every kind the builder offers; `defaults`: a normal brief of each with nothing said. */
export function fitsTable(kinds, defaults) {
  const out = [], cells = ["yes", "no", "road", "served"];
  for (const k of kinds) if (!FITS[k]) out.push({ value: 0, keys: [], said: `${k} has no row in the table of what fits where` });
  for (const [k, row] of Object.entries(FITS)) for (const s of Object.keys(SETTLEMENTS)) if (!cells.includes(row[s])) out.push({ value: 0, keys: [], said: `${k} doesn't say whether it is usual at "${s}"` });
  for (const b of defaults) { const f = fitsOf(b); if (!f.usual) out.push({ value: 0, keys: [], said: `a ${b.size} ${b.kind} stands "${b.settlement}" by default, where it is unusual` }); }
  return out;
}

/** A castle's prison is the one its settlement gives it (0.16.0): rows of barred cells only in a large town or a city. */
export function prisonFits(place) {
  if (!place.castle || !place.brief) return []; const cells = place.floors.flatMap(f => f.rooms).filter(r => r.purpose === "cell" && r.id !== "keep-lockup").length, pit = place.floors.some(f => f.rooms.some(r => r.purpose === "pit")), lock = place.floors.some(f => f.rooms.some(r => r.id === "keep-lockup")), want = prisonOf(place.brief);
  const has = cells ? "cells" : lock && pit ? "strong room and pit" : lock ? "strong room" : "nothing"; return has === want ? [] : [{ value: cells, keys: ["castle"], said: `a castle at "${place.brief.settlement}" has ${has} for a prison, where its settlement gives it ${want}` }];
}

/* ---------- C49: a bed for everyone ---------- */
export function bedsForAll(place) {
  if (!place.lived) return []; const h = householdOf(place.brief); if (!h) return []; const n = sleepersOf(place, { doubles: true });
  /* 0.18.0: and its floors within what the household builds, unless the GM picked them */
  const b = place.brief, limit = b.floorsBy === "household" ? floorsFor(b).upper : null, up = place.floors.filter(f => (f.elev ?? 0) > 0 && !f.rooms.some(r => r.purpose === "sleeploft")).length;
  const floors = place.cls !== "dwelling" ? [] : !b.floorsBy ? [{ value: 0, missing: true, keys: [], said: "the brief doesn't say who chose its floors" }] : limit != null && up > limit ? [{ value: up, keys: ["dwelling"], said: `${up} upper floors where its household builds ${limit}` }] : [];
  return n < h.need ? [...floors, { value: n, keys: [place.cls], said: `beds for ${n} of a household of ${h.need} (family ${h.family.join(" to ")}, servants ${h.servants}, hands ${h.hands}, priest ${h.priest})` }] : floors;
}

/* ---------- C50, C51: a farm's buildings, a mill's water ---------- */
export function farmSet(place) {
  const want = farmBuildingsOf(place.brief ?? {}); if (!want) return []; const have = (place.buildings ?? []).filter(b => b.cls === "farmwork" && !b.extra);   /* (0.21.0: what any farm of its size also has isn't the table's) */
  if (!have.length || have.some(b => !b.is)) return [{ value: 0, missing: true, keys: [], said: "its farm buildings don't say which of the table's they are" }];
  const a = want.map(x => x.is).sort(), b = have.map(x => x.is).sort(); return a.join() === b.join() ? [] : [{ value: b.length, keys: [], said: `its farm buildings are ${b.join(", ")}, the table's ${a.join(", ")}` }];
}
/** A race has a side channel round the wheel: it leaves the race above the wheel and comes back below it, water all the way but for a plank over it, and
    has a gate of its own at its mouth. */
export function spillway(place) {
  const g = place.floors.flatMap(f => f.pieces), race = g.filter(q => q.kind === "race"), wheel = g.find(q => q.kind === "waterwheel"), spill = g.filter(q => q.kind === "spillway"), no = said => [{ value: 0, keys: [], said }];
  if (!race.length) return []; if (!spill.length) return no("the race has no spillway round the wheel"); if (!wheel) return [];
  const legs = spill.filter(q => race.some(r => boxGap(q, r) < E)), up = legs.filter(q => q.y + q.h <= wheel.y + E), down = legs.filter(q => q.y >= wheel.y + wheel.h - E);
  if (!up.length || !down.length) return no(`the spillway doesn't ${up.length ? "come back into the race below" : "leave the race above"} the wheel`);
  const wet = [up[0]], over = [...spill, ...g.filter(q => q.kind === "footbridge")]; for (let i = 0; i < wet.length; i++) for (const q of over) if (!wet.includes(q) && !race.some(r => boxGap(q, r) < E && q.kind === "footbridge") && boxGap(q, wet[i]) < E) wet.push(q);
  if (!down.some(q => wet.includes(q))) return no("the spillway is broken off between its mouth and its way back");
  return up.some(q => g.some(s => s.kind === "sluice" && boxGap(s, q) < E && !race.some(r => boxGap(s, { ...r, x: r.x + 0.3, w: r.w - 0.6 }) < E))) ? [] : no("the spillway has no gate at its mouth");
}

/* ---------- C52: every path leads somewhere ---------- */
/** The ends of a yard's paths: [{ cells, dir }], each the last squares of a run up to 3 wide with path behind it and none before it. */
export function pathEnds(paths) {
  const S = new Set(paths.flatMap(cellsOf)), has = (x, y) => S.has(`${x},${y}`), out = [];
  for (const [dir, dx, dy] of [["n", 0, -1], ["s", 0, 1], ["w", -1, 0], ["e", 1, 0]]) { const px = dy ? 1 : 0, py = dx ? 1 : 0;
    for (const k of S) { const [x, y] = k.split(",").map(Number); if (has(x - px, y - py)) continue; const run = []; for (let i = 0; has(x + i * px, y + i * py); i++) run.push([x + i * px, y + i * py]);
      if (run.length <= 3 && run.every(([a, b]) => !has(a + dx, b + dy) && has(a - dx, b - dy))) out.push({ cells: run, dir }); } }
  return out;
}
export function pathsLead(place, P = { ends: ["well", "wellhead", "privy", "footbridge", "stairs", "spiral", "seat", "garden"] }) {
  const f = place.floors.find(f => f.outside === "yard"), paths = place.yard?.paths ?? []; if (!f || !paths.length) return []; const out = [];
  const doors = f.openings.filter(o => ["door", "gap", "portcullis"].includes(o.kind)).map(o => ({ at: opMid(o), flat: Math.abs(o.a[1] - o.b[1]) < E })), goals = [...f.pieces.filter(q => P.ends.includes(q.kind)), ...(place.gaps ?? []).filter(g => g.gate), ...(place.ground ? f.pieces.filter(q => /grave$/.test(q.kind)) : [])];   /* (0.22.0: a gate in a bound is where a way was going, and in a burial ground the newest grave) */
  for (const e of pathEnds(paths)) { const box = { x: e.cells[0][0], y: e.cells[0][1], w: e.cells.at(-1)[0] - e.cells[0][0] + 1, h: e.cells.at(-1)[1] - e.cells[0][1] + 1 };
    if (box.x < 1 || box.y < 1 || box.x + box.w > place.cols - 1 || box.y + box.h > place.rows - 1) continue;
    /* (the side edge of the paving before a door, along its wall, is no run's end) */
    const side = e.dir === "w" || e.dir === "e", back = i => ({ ...box, x: box.x - i * (e.dir === "e" ? 1 : e.dir === "w" ? -1 : 0), y: box.y - i * (e.dir === "s" ? 1 : e.dir === "n" ? -1 : 0) });
    if (doors.some(({ at: [x, y], flat }) => [0, 1, 2].some(i => (!i || flat === side) && boxGap(back(i), { x, y, w: 0, h: 0 }) < 0.6)) || goals.some(q => boxGap(box, q) < 1)) continue;
    /* (0.21.0: a farmyard is trodden all over, `worn`: a way that runs into it has arrived) */
    if ((place.yard?.patches ?? []).some(q => q.worn && boxGap(box, q) < 0.01)) continue;
    out.push({ value: 0, keys: [], said: `a path ends in open ground at ${box.x},${box.y}` }); }
  return out;
}

/* ---------- C53: fire kept from hay, and a kitchen from the best rooms ---------- */
export function fireFromHay(place, P = { min: 4 }) {
  const hot = [], hay = [], out = [];
  for (const f of place.floors) { for (const r of f.rooms) if (r.hotWork) hot.push({ r, f });
    for (const q of f.pieces.filter(q => q.hay ?? kindOf(q).hay)) { const loft = (f.elev ?? 0) > 0 && f.rooms.find(r => holds(r, q)); hay.push({ box: loft || q, q, f }); } }
  for (const { r, f } of hot) { const near = hay.map(h => ({ ...h, d: boxGap(r, h.box) })).sort((a, b) => a.d - b.d)[0]; if (near && near.d < P.min - E)
    out.push({ value: +near.d.toFixed(1), keys: [place.castle ? "castle" : null, place.keep ? "keep" : null, place.brief?.kind === "farm" ? "farmwork" : null, place.cls === "great" ? "great" : null, classOf(place, f, r)], said: `${near.q.label ?? near.q.kind} (${near.f.id}) lies ${+near.d.toFixed(1)} from ${r.label}'s fire (at least ${P.min})` }); }
  return out;
}
export function kitchenApart(place, rooms) {
  const out = [];
  for (const f of place.floors) for (const r of f.rooms) { const cls = classOf(place, f, r); if (!rooms[r.purpose]?.cooks || (cls !== "great" && !place.castle)) continue;
    for (const o of ways(f, r)) for (const s of f.rooms.filter(s => s !== r && !s.solid && sideOf(o, s))) if (rooms[s.purpose]?.quiet || s.zone === "private") out.push({ value: 0, keys: keysOf(place, cls), said: `${r.label} (${f.id}) opens onto ${s.label}` }); }
  return out;
}

/* ---------- C54: every room of a built place knows what it is ---------- */
export function factsKnown(place) {
  const out = [];
  for (const f of place.floors) for (const r of f.rooms) { const miss = [!classOf(place, f, r) && "class", !r.cover && "cover", !(r.span > 0) && "span"].filter(Boolean); if (miss.length) out.push({ value: 0, keys: [], said: `${r.label} (${f.id}) has no ${miss.join(" or ")}` }); }
  return out;
}

/* ---------- C59: the ways down to the dead (0.22.0) ---------- */
export function waysDown(place, P = { wide: 2 }) {
  const out = [], no = (value, said) => out.push({ value, keys: ["under"], said });
  for (const f of place.floors.filter(f => f.rooms.some(r => r.purpose === "crypthall"))) {
    const steps = f.pieces.filter(q => q.kind === "stairs" && !q.fallen), want = place.crypt ? 1 : 2;
    if (steps.length !== want) no(steps.length, `${f.id} has ${steps.length} ways down (${want})`);
    for (const q of steps) { const across = q.face === "e" || q.face === "w" ? q.h : q.w; if (across < P.wide - 0.2) no(+across.toFixed(1), `${q.id} (${f.id}) is ${across.toFixed(1)} wide (at least ${P.wide})`);
      if (q.stair && !place.floors.some(g => g !== f && g.pieces.some(s => s.stair === q.stair && s.kind === "stairwell" && Math.abs(s.x - q.x) < 0.1 && Math.abs(s.y - q.y) < 0.1))) no(0, `${q.id} (${f.id}) has no stairwell over it on the same squares`); }
  }
  return out;
}
