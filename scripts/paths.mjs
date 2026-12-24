/* The yard's trodden ways (0.15.0): the walk every path is laid by (the shortest, the fewest turns first among equals), and the spurs worn to
   the well and the privy once the yard is dressed. Pure logic, no Foundry globals. */
import { kindOf } from "./catalog.mjs";

const key = (x, y) => `${x},${y}`;
const DIRS = [[0, 1], [0, -1], [1, 0], [-1, 0]];
/** What a turn costs beside a step's 1: enough that a path goes round a chimney by moving the whole run out, never by a kink. */
const TURN = 0.6;
/** The longest spur worn, in squares walked: past that nobody goes that way (it is left out). A tower in its solid ring is that much further
    round, a thickness each way at every corner (0.16.0). */
const SPUR_MOST = 30, SPUR_RING = 8;

/** The way from one of `from` ([[x, y]…]) to the first square `done(x, y)` says yes to, over squares `clear(x, y)`: its squares, start and end
    included, or null. `toll(x, y)`: what a square costs beside a step's 1. */
export function walk({ from, clear, done, most = Infinity, toll = () => 0 }) {
  /* the open list by cost, then by the order it was reached, so one place always gets one path */
  const open = from.map(([x, y], n) => ({ x, y, d: -1, cost: 0, n, prev: null })), best = new Set(); let n = open.length;
  while (open.length) {
    let i = 0; for (let j = 1; j < open.length; j++) if (open[j].cost < open[i].cost || (open[j].cost === open[i].cost && open[j].n < open[i].n)) i = j;
    const c = open.splice(i, 1)[0], k = `${key(c.x, c.y)},${c.d}`; if (best.has(k)) continue; best.add(k);
    if (done(c.x, c.y)) { const out = []; for (let q = c; q; q = q.prev) out.push([q.x, q.y]); return out.reverse(); }
    for (const [d, [dx, dy]] of DIRS.entries()) {
      const x = c.x + dx, y = c.y + dy, cost = Math.round((c.cost + 1 + (c.d >= 0 && c.d !== d ? TURN : 0) + toll(x, y)) * 10) / 10;
      if (cost <= most && !best.has(`${key(x, y)},${d}`) && clear(x, y)) open.push({ x, y, d, cost, n: n++, prev: c });
    }
  }
  return null;
}
/** Path squares as runs: each row's squares merged left to right. */
export function runsOf(squares) {
  const byRow = {}; for (const s of squares) { const [x, y] = s.split(",").map(Number); (byRow[y] ??= []).push(x); }
  const runs = [];
  for (const [y, xs] of Object.entries(byRow)) { xs.sort((a, b) => a - b); let s0 = xs[0], prevX = xs[0];
    for (const x of [...xs.slice(1), Infinity]) { if (x === prevX + 1) { prevX = x; continue; } runs.push({ x: s0, y: +y, w: prevX - s0 + 1, h: 1 }); s0 = x; prevX = x; } }
  return runs;
}
const meetsBox = (r, q) => { const x = q.x + q.w / 2, y = q.y + q.h / 2; return x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h; };
const meets = (x, y, q, by = 0.001) => x + 1 > q.x + by && x < q.x + q.w - by && y + 1 > q.y + by && y < q.y + q.h - by;
/** The squares beside a piece (sharing an edge with one it stands on), the lowest first: where someone stands to use it. */
const beside = q => {
  const x0 = Math.floor(q.x + 0.05), y0 = Math.floor(q.y + 0.05), x1 = Math.ceil(q.x + q.w - 0.05), y1 = Math.ceil(q.y + q.h - 0.05), out = [];
  for (let x = x0; x < x1; x++) out.push([x, y1]);
  for (let y = y1 - 1; y >= y0; y--) out.push([x0 - 1, y], [x1, y]);
  for (let x = x0; x < x1; x++) out.push([x, y0 - 1]);
  return out;
};

/** The bit of trodden ground between a spur's first square and the piece it serves, where that stands short of a whole square. */
const reach = ([x, y], q) => {
  const gx = q.x > x + 1 ? { x: x + 1, w: q.x - x - 1 } : q.x + q.w < x ? { x: q.x + q.w, w: x - q.x - q.w } : null, gy = q.y > y + 1 ? { y: y + 1, h: q.y - y - 1 } : q.y + q.h < y ? { y: q.y + q.h, h: y - q.y - q.h } : null;
  const r = gx ? { ...gx, y, h: 1 } : gy ? { ...gy, x, w: 1 } : null; return r && !(gx && gy) && Math.max(r.w === 1 ? 0 : r.w, r.h === 1 ? 0 : r.h) > 0.1 ? [{ ...r, spur: q.kind }] : [];
};

/** The spurs of a dressed yard (0.15.0, plan S-12: "every yard path runs door to door, to a gate, the well, another path or the map's edge"): a
    way a square wide from the well, then the privy, to the nearest path, round everything that stands in the yard. One with no clear way within
    SPUR_MOST squares gets none; one a path already passes needs none. Adds them to `place.yard.paths`; in place. */
export function wearSpurs(place) {
  const g = place.floors.find(f => f.outside === "yard"), paths = place.yard?.paths; if (!g || !paths?.length || place.lived === false) return place;   /* (nobody walks to the well of a house left for years) */
  /* whatever stands out there, a barrel by the wall too (its kind is no yard kind) */
  const out = g.pieces.filter(q => !kindOf(q).walk && !g.rooms.some(r => meetsBox(r, q))), S = place.race?.spill, water = [place.race, ...(S ? [...S.runs, ...S.legs] : [])].filter(Boolean);
  const stop = [...g.rooms, ...out, ...water], on = (x, y) => paths.some(p => meets(x, y, p)) || (place.yard.patches ?? []).some(p => p.worn && meets(x, y, p));   /* (0.21.0: a farmyard is trodden all over) */
  /* the squares along the map's edge are walked only where that saves a long way round (Fable picture review 1: a privy's way went right round
     the house for a chopping stump behind it); a piece that only brushes a square (a twentieth of it) does not shut it */
  const clear = (x, y) => x >= 0 && y >= 0 && x < place.cols && y < place.rows && !stop.some(q => meets(x, y, q, 0.05)), toll = (x, y) => (x < 1 || y < 1 || x >= place.cols - 1 || y >= place.rows - 1 ? 0.5 : 0);
  for (const q of ["yard-well", "yard-privy"].map(id => g.pieces.find(p => p.id === id))) {
    if (!q) continue;
    /* (never from the far side of a hedge that stands between) */
    const barred = r => stop.some(o => o !== q && r.x + r.w > o.x + 0.05 && r.x < o.x + o.w - 0.05 && r.y + r.h > o.y + 0.05 && r.y < o.y + o.h - 0.05);
    const from = beside(q).filter(([x, y]) => clear(x, y) && !reach([x, y], q).some(barred)); if (from.some(([x, y]) => on(x, y))) continue;
    const way = walk({ from, clear, done: on, most: SPUR_MOST + SPUR_RING * (place.wall ?? 0), toll }); if (way) paths.push(...runsOf(way.slice(0, -1).map(([x, y]) => key(x, y))).map(r => ({ ...r, spur: q.kind })), ...reach(way[0], q));
  }
  return place;
}
