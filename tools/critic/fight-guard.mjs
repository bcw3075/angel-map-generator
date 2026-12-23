/* The fight guard (0.12.0, F-1): how well each kind of place would play in a fight, measured from the model and fight.mjs's read, so a change that
   makes the places truer can't quietly make them worse to fight in. It measures and builds nothing. Per kind and size:
   - clear: the middle room's clear squares (rooms 3 wide or more both ways, wards too)      - loop: the share of levels with a way round
   - big: how many rooms have 64 clear squares or more                                       - wideDoors: the share of door openings 2 squares wide
   - oneWay: the share of rooms of 36 squares or more with one way in at most                - seeAll: the share of rooms of 36 clear squares or
     more where one square sees every other                                                  - longLine: the longest open line, the middle place's
   - foothold: the share of ways in from outside with a piece of standard cover within 5 moves inside.
   The numbers' exact words are in docs/features/surroundings.md (the fight guard). A number that worsens against fight-baseline.json fails unless the
   change record has a line `- fight-guard: <which number, why>`.
     node tools/critic/fight-guard.mjs             the gate's check
     node tools/critic/fight-guard.mjs --baseline  write the baseline      --report  the table, where the longest lines lie, thin footholds */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { isMainThread } from "node:worker_threads";
import { fileURLToPath } from "node:url";
import { placeFromBrief, BUILDINGS, ENTRANCES } from "../../scripts/brief.mjs";
import { fightOf, slowRects } from "../../scripts/fight.mjs";
import { pooled } from "../review/pool.mjs";

const ROOT = new URL("../../", import.meta.url).pathname, E = 1e-6;
export const BIG_FLOOR = 36, BIG_CLEAR = 64, REACH = 5;
/** Which way each number gets worse. */
export const WORSE = { clear: "falls", loop: "falls", big: "falls", wideDoors: "falls", oneWay: "rises", seeAll: "rises", longLine: "rises", foothold: "falls" };
const STAIRS = ["stairs", "stairwell", "spiral", "ladder"];

/* ---------- one level on the grid ---------- */
const covers = (a, b, i) => [Math.min(a[i], b[i]), Math.max(a[i], b[i])];
const runOf = s => { const i = Math.abs(s.a[1] - s.b[1]) < E ? 0 : 1; return { i, at: s.a[1 - i], lo: Math.min(s.a[i], s.b[i]), hi: Math.max(s.a[i], s.b[i]) }; };   /* i 0: runs west to east */
/** Wall runs with the openings `through` lets pass cut out of them, and the openings it stops kept as wall: [{ i, at, lo, hi }]. */
export function barriers(f, through) {
  const segs = f.walls.map(runOf), holes = f.openings.filter(through).map(runOf);
  const cut = segs.flatMap(s => { let parts = [[s.lo, s.hi]]; for (const h of holes) if (h.i === s.i && Math.abs(h.at - s.at) < E) parts = parts.flatMap(([a, b]) => (h.hi <= a + E || h.lo >= b - E ? [[a, b]] : [[a, h.lo], [h.hi, b]].filter(([p, q]) => q - p > E))); return parts.map(([lo, hi]) => ({ ...s, lo, hi })); });
  return [...cut, ...f.openings.filter(o => !through(o)).map(runOf)];
}
/* what a line of sight, and a step, pass */
const sees = o => ["gap", "window"].includes(o.kind) || !!o.slit || ((o.kind === "door" || o.kind === "portcullis") && !!o.open);
const walks = o => ["gap", "door"].includes(o.kind) || (o.kind === "portcullis" && !!o.open);
const joins = o => o.kind === "gap" || ((o.kind === "door" || o.kind === "portcullis") && !!o.open);

/** Whether the line between two points crosses a wall run. One that only touches a wall's end passes, but where walls meet it on both its sides it
    is stopped, as it would be by the corner they make. */
export function crossesWall(p, q, segs) {
  const dx = q[0] - p[0], dy = q[1] - p[1], ends = new Map();
  for (const s of segs) { const d = s.i ? dx : dy, e = s.i ? dy : dx; if (Math.abs(d) < E) continue;   /* along it */
    const t = (s.at - (s.i ? p[0] : p[1])) / d; if (t <= E || t >= 1 - E) continue;
    const u = (s.i ? p[1] : p[0]) + t * e; if (u < s.lo - E || u > s.hi + E) continue;
    if (u > s.lo + E && u < s.hi - E) return true;
    /* at its end: which side of the line the rest of it lies on */
    const far = u < s.lo + E ? 1 : -1, side = Math.sign(s.i ? dx * far : -dy * far), k = `${t.toFixed(4)}`; const was = ends.get(k); if (was && was !== side) return true; ends.set(k, side); }
  return false;
}
/** Whether the line passes through the inside of a shape. */
export function throughShape(p, q, s) {
  const dx = q[0] - p[0], dy = q[1] - p[1];
  if (s.round) { const rx = s.w / 2, ry = s.h / 2, ax = (p[0] - s.x - rx) / rx, ay = (p[1] - s.y - ry) / ry, bx = dx / rx, by = dy / ry, A = bx * bx + by * by, B = 2 * (ax * bx + ay * by), C = ax * ax + ay * ay - 1, D = B * B - 4 * A * C;
    if (D <= E) return false; const r = Math.sqrt(D), t0 = Math.max(0, (-B - r) / 2 / A), t1 = Math.min(1, (-B + r) / 2 / A); return t1 - t0 > E; }
  let t0 = 0, t1 = 1; for (const [o, d, lo, hi] of [[p[0], dx, s.x, s.x + s.w], [p[1], dy, s.y, s.y + s.h]]) { if (Math.abs(d) < E) { if (o <= lo + E || o >= hi - E) return false; continue; } const a = (lo - o) / d, b = (hi - o) / d; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b)); }
  return t1 - t0 > E;
}
/* a tall piece is seen into, not past: one that holds either end of the line (a thin shelf over a square a token may stand in) stops nothing */
const stops = (p, q, s) => !insideShape(...p, s) && !insideShape(...q, s) && throughShape(p, q, s);
const insideShape = (x, y, s) => (s.round ? ((x - s.x - s.w / 2) / (s.w / 2)) ** 2 + ((y - s.y - s.h / 2) / (s.h / 2)) ** 2 < 1 - E : x > s.x + E && x < s.x + s.w - E && y > s.y + E && y < s.y + s.h - E);

/** A level read as squares: `spaces` (its rooms that aren't solid stone, and at a castle or keep its wards on the ground), `of` each square's space,
    `clear` whether a token stands there freely. */
export function levelOf(place, f) {
  const { cols, rows } = place, N = cols * rows, of = new Int16Array(N).fill(-1), solid = new Uint8Array(N), spaces = [];
  for (const r of f.rooms) { const id = r.solid ? -1 : spaces.length; if (!r.solid) spaces.push({ label: r.label, w: r.w, h: r.h, cells: [], room: r });
    for (let y = Math.max(0, Math.round(r.y)); y < Math.min(rows, r.y + r.h); y++) for (let x = Math.max(0, Math.round(r.x)); x < Math.min(cols, r.x + r.w); x++) { const k = y * cols + x; if (r.solid) solid[k] = 1; else if (of[k] < 0) { of[k] = id; spaces[id].cells.push(k); } } }
  const ward = f.outside === "yard" ? place.castle?.inner ?? place.keep?.yard : null;
  if (ward) { const free = (x, y) => x >= ward.x && x < ward.x + ward.w && y >= ward.y && y < ward.y + ward.h && of[y * cols + x] < 0 && !solid[y * cols + x], segs = barriers(f, () => false);
    for (let y = ward.y; y < ward.y + ward.h; y++) for (let x = ward.x; x < ward.x + ward.w; x++) { if (!free(x, y)) continue; const id = spaces.length, cells = [y * cols + x]; of[cells[0]] = id;
      for (let i = 0; i < cells.length; i++) { const cx = cells[i] % cols, cy = (cells[i] - cx) / cols; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (free(cx + a, cy + b) && !crossesWall([cx + 0.5, cy + 0.5], [cx + a + 0.5, cy + b + 0.5], segs)) { const k = (cy + b) * cols + cx + a; of[k] = id; cells.push(k); } }
      spaces.push({ label: place.castle ? "the ward" : "the yard", ward: true, w: ward.w, h: ward.h, cells }); } }
  const tall = [], block = []; for (const p of f.pieces) { const g = fightOf(p); if (g.moves) block.push(g.shape); if (g.sight === "limited" || g.sight === "normal") tall.push(g.shape); }
  const clear = new Uint8Array(N); for (const s of spaces) for (const k of s.cells) { const x = k % cols, y = (k - x) / cols; clear[k] = block.some(b => insideShape(x + 0.5, y + 0.5, b)) ? 0 : 1; }
  for (const r of slowRects(f, { cols, rows })) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) clear[y * cols + x] = 0;
  for (const s of spaces) s.clear = s.cells.filter(k => clear[k]);
  return { f, cols, rows, of, solid, clear, spaces, tall, block };
}
/* the two squares either side of an opening's middle: [cell, cell], -1 off the map */
const eitherSide = (L, o) => { const r = runOf(o), m = (r.lo + r.hi) / 2 - (Number.isInteger((r.lo + r.hi) / 2) ? 0.5 : 0), at = (x, y) => (x < 0 || y < 0 || x >= L.cols || y >= L.rows ? -1 : Math.floor(y) * L.cols + Math.floor(x));
  return r.i ? [at(r.at - 0.5, m), at(r.at + 0.5, m)] : [at(m, r.at - 0.5), at(m, r.at + 0.5)]; };
const spaceAt = (L, k) => (k < 0 ? -1 : L.of[k]);

/* the ways between spaces: [{ a, b, os }], a pair of leaves one way, -1 outside */
function waysOf(L) {
  const out = [], by = new Map();
  for (const o of L.f.openings.filter(walks)) { const [p, q] = eitherSide(L, o), a = spaceAt(L, p), b = spaceAt(L, q); if (a === b) continue; const k = o.pair ? `pair ${o.pair} ${Math.min(a, b)} ${Math.max(a, b)}` : null, was = k && by.get(k);
    if (was) was.os.push(o); else { const w = { a, b, os: [o] }; out.push(w); if (k) by.set(k, w); } }
  return out;
}

/* ---------- the numbers of one level ---------- */
const middle = v => { const s = [...v].sort((a, b) => a - b), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : null; };
/** Whether some clear square of a space sees every other. */
export function seesAll(L, space, segs) {
  const C = space.clear.map(k => [k % L.cols + 0.5, Math.floor(k / L.cols) + 0.5]); let hint = null;
  const blocked = (p, q) => crossesWall(p, q, segs) || L.tall.some(s => stops(p, q, s));
  /* the squares nearest the middle first: they are the likeliest to see all; and the last square found hidden is asked first */
  const mx = C.reduce((a, c) => a + c[0], 0) / C.length, my = C.reduce((a, c) => a + c[1], 0) / C.length;
  for (const p of [...C].sort((a, b) => Math.hypot(a[0] - mx, a[1] - my) - Math.hypot(b[0] - mx, b[1] - my))) { if (hint && hint !== p && blocked(p, hint)) continue; let all = true;
    for (const q of C) if (q !== p && blocked(p, q)) { hint = q; all = false; break; } if (all) return true; }
  return false;
}
/* the longest unbroken run of clear squares from a square beside a wall, in the eight directions: { n, at } */
function longest(L, segs) {
  let best = { n: 0, at: null }; const step = new Map(), { cols, rows } = L, wall = barriers(L.f, () => false);
  const open = (x, y, dx, dy) => { const k = `${x},${y},${dx},${dy}`; if (!step.has(k)) { const p = [x + 0.5, y + 0.5], q = [x + dx + 0.5, y + dy + 0.5]; step.set(k, !crossesWall(p, q, segs)); } return step.get(k); };
  const beside = (x, y) => wall.some(s => (s.i ? (s.at === x || s.at === x + 1) && s.lo < y + 0.5 && s.hi > y + 0.5 : (s.at === y || s.at === y + 1) && s.lo < x + 0.5 && s.hi > x + 0.5));
  for (const s of L.spaces) for (const k of s.clear) { const x0 = k % cols, y0 = Math.floor(k / cols); if (!beside(x0, y0)) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { let x = x0, y = y0, n = 1;
      while (x + dx >= 0 && y + dy >= 0 && x + dx < cols && y + dy < rows && L.clear[(y + dy) * cols + x + dx] && open(x, y, dx, dy) && !L.tall.some(s => stops([x0 + 0.5, y0 + 0.5], [x + dx + 0.5, y + dy + 0.5], s))) { x += dx; y += dy; n++; }
      if (n > best.n) best = { n, at: s.label }; } }
  return best;
}
/* the ways in from the ground outside, each with whether there is a foothold inside: [{ label, at, foot, thin }] */
function footholds(L, ways) {
  const { cols, rows, f } = L, all = barriers(f, () => false), out = [];
  /* the ground outside: reached from the map's edge over squares in no room, walls and doors shut */
  const reach = new Uint8Array(cols * rows), q = []; const free = k => L.of[k] < 0 && !L.solid[k];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) if ((!x || !y || x === cols - 1 || y === rows - 1) && free(y * cols + x)) { reach[y * cols + x] = 1; q.push(y * cols + x); }
  for (let i = 0; i < q.length; i++) { const x = q[i] % cols, y = Math.floor(q[i] / cols); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b, k = Y * cols + X; if (X < 0 || Y < 0 || X >= cols || Y >= rows || reach[k] || !free(k) || crossesWall([x + 0.5, y + 0.5], [X + 0.5, Y + 0.5], all)) continue; reach[k] = 1; q.push(k); } }
  /* spaces joined by an open way are one */
  const root = L.spaces.map((_, i) => i), find = i => (root[i] === i ? i : (root[i] = find(root[i]))); for (const w of ways) if (w.a >= 0 && w.b >= 0 && w.os.some(joins)) root[find(w.a)] = find(w.b);
  /* standard cover: each clear square beside a piece that gives it, thin wall pieces apart */
  const cover = new Map(), moves = barriers(f, walks); for (const p of f.pieces) { const g = fightOf(p); if (g.cover !== "standard") continue; const s = g.shape, thin = g.role === "block" && !g.moves;
    for (let y = Math.floor(s.y + 0.02); y < s.y + s.h - 0.02; y++) for (let x = Math.floor(s.x + 0.02); x < s.x + s.w - 0.02; x++) for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + a, Y = y + b, k = Y * cols + X; if (X < 0 || Y < 0 || X >= cols || Y >= rows || !L.clear[k]) continue;
      if ((a || b) && crossesWall([x + 0.5, y + 0.5], [X + 0.5, Y + 0.5], all)) continue; cover.set(k, { solid: cover.get(k)?.solid || !thin }); } }
  for (const w of ways) { const o = w.os[0], S = w.os.flatMap(o => { const [p, q] = eitherSide(L, o), r = runOf(o), cells = []; const outer = p >= 0 && reach[p] ? p : q >= 0 && reach[q] ? q : -1; if (outer < 0) return []; const inner = outer === p ? q : p; if (spaceAt(L, inner) < 0) return [];
      for (let t = r.lo; t < r.hi - E; t++) cells.push(r.i ? Math.floor(t) * cols + inner % cols : Math.floor(inner / cols) * cols + Math.floor(t)); return cells; });
    if (!S.length) continue; const home = find(L.of[S[0]]), seen = new Map(), queue = []; for (const k of S) if (L.clear[k]) { seen.set(k, 0); queue.push(k); }
    if (!queue.length) for (const k of S) { seen.set(k, 0); queue.push(k); }   /* a doorway whose own squares are slowed: from there */
    let foot = false, thin = true;
    for (let i = 0; i < queue.length; i++) { const k = queue[i], d = seen.get(k), x = k % cols, y = Math.floor(k / cols); if (!S.includes(k) && cover.has(k)) { foot = true; if (cover.get(k).solid) thin = false; } if (d >= REACH) continue;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const X = x + a, Y = y + b, n = Y * cols + X; if ((!a && !b) || X < 0 || Y < 0 || X >= cols || Y >= rows || seen.has(n) || !L.clear[n] || L.of[n] < 0 || find(L.of[n]) !== home || crossesWall([x + 0.5, y + 0.5], [X + 0.5, Y + 0.5], moves)) continue; seen.set(n, d + 1); queue.push(n); } }
    out.push({ label: o.label ?? o.kind, foot, thin: foot && thin }); }
  return out;
}

/** The whole measure of one brief's place: plain data, a line a level's worth. */
export function measure(brief) {
  const place = placeFromBrief(brief), m = { kind: brief.kind, size: brief.size, rooms: [], levels: 0, loops: 0, doors: 0, wide: 0, bigFloor: 0, oneWay: 0, big64: 0, bigClear: 0, seeAll: 0, line: 0, lineAt: "", ins: 0, foot: 0, thin: 0 };
  for (const f of place.floors) { const L = levelOf(place, f), ways = waysOf(L), segs = barriers(f, sees); m.levels++;
    for (const s of L.spaces) if (s.ward ? s.cells.length >= 9 : Math.min(s.w, s.h) >= 3) m.rooms.push(s.clear.length);
    /* a way round: two doors between the same two spaces are one */
    const pairs = new Set(ways.map(w => `${Math.min(w.a, w.b)},${Math.max(w.a, w.b)}`)), root = new Map(), find = i => { while (root.get(i) !== i) i = root.get(i); return i; }; let loop = false;
    for (const i of [-1, ...L.spaces.keys()]) root.set(i, i); for (const k of pairs) { const [a, b] = k.split(",").map(Number), p = find(a), q = find(b); if (p === q) loop = true; else root.set(p, q); } if (loop) m.loops++;
    const doors = new Map(); for (const o of f.openings.filter(o => o.kind === "door")) { const r = runOf(o), k = o.pair ?? doors.size + ":"; doors.set(k, (doors.get(k) ?? 0) + r.hi - r.lo); } for (const w of doors.values()) { m.doors++; if (w > 1.5) m.wide++; }
    /* (a window seat or a closet in the wall leads nowhere: it is no way in) */
    const recess = k => k >= 0 && !!L.spaces[k].room?.inWall && ways.filter(w => w.a === k || w.b === k).length === 1;
    L.spaces.forEach((s, i) => { if (s.cells.length < BIG_FLOOR) return; m.bigFloor++; const climbs = f.pieces.filter(p => STAIRS.includes(p.kind) && spaceAt(L, Math.floor(p.y + p.h / 2) * L.cols + Math.floor(p.x + p.w / 2)) === i).length; if (ways.filter(w => (w.a === i || w.b === i) && !recess(w.a === i ? w.b : w.a)).length + climbs <= 1) m.oneWay++; });
    m.big64 += L.spaces.filter(s => s.clear.length >= BIG_CLEAR).length;
    for (const s of L.spaces) if (s.clear.length >= BIG_FLOOR) { m.bigClear++; if (seesAll(L, s, segs)) m.seeAll++; }
    const l = longest(L, segs); if (l.n > m.line) { m.line = l.n; m.lineAt = `${l.at} (${f.id})`; }
    if (f.outside === "yard") for (const w of footholds(L, ways)) { m.ins++; if (w.foot) m.foot++; if (w.thin) m.thin++; } }
  return m;
}
const share = (n, of) => (of ? +(n / of).toFixed(3) : null);
/** A list of measures as the guard's numbers. */
export function summed(ms) {
  const t = k => ms.reduce((a, m) => a + (m[k] ?? 0), 0);
  return { places: ms.length, clear: middle(ms.flatMap(m => m.rooms)), loop: share(t("loops"), t("levels")), big: t("big64"), wideDoors: share(t("wide"), t("doors")), oneWay: share(t("oneWay"), t("bigFloor")), seeAll: share(t("seeAll"), t("bigClear")), longLine: middle(ms.map(m => m.line)), foothold: share(t("foot"), t("ins")) };
}
/** The sample: the critic's kept places, and every crypt, tended, at each of its entrances. */
export function sample() {
  const out = [];
  for (const kind of Object.keys(BUILDINGS)) for (const size of ["small", "medium", "large"]) for (const means of ["humble", "comfortable", "grand"]) for (const seed of [1, 2])
    for (const entry of BUILDINGS[kind].crypt ? Object.keys(ENTRANCES) : [null]) out.push({ kind, size, means, seed, ...(entry ? { condition: "tended", entrance: entry } : { condition: "kept", upper: 1 }) });
  return out;
}
/** What got worse: [{ key, name, was, now }]. A number neither side can give is no change; one that appears or goes is told when it was guarded. */
export const worse = (was, now) => Object.entries(was).flatMap(([key, w]) => Object.entries(WORSE).filter(([n, way]) => { const a = w[n], b = now[key]?.[n]; if (a == null) return false; if (b == null) return way === "falls"; return way === "falls" ? b < a - E : b > a + E; }).map(([name]) => ({ key, name, was: w[name], now: now[key]?.[name] ?? null })));
/** The numbers a change record owns up to. */
export const owned = text => [...text.replace(/<!--[\s\S]*?-->/g, "").matchAll(/^- fight-guard: (.+)$/gm)].flatMap(m => Object.keys(WORSE).filter(n => new RegExp(`\\b${n}\\b`).test(m[1])));

/* ---------- the gate's check ---------- */
if (isMainThread && process.argv[1] === fileURLToPath(import.meta.url)) {
  const t0 = Date.now(), args = process.argv.slice(2), FILE = ROOT + "tools/ledger/fight-baseline.json", list = sample();
  /* the slow places first, so no core is left with a castle at the end */
  const order = list.map((b, i) => [b, i]).sort((a, b) => ["keep", "castle"].indexOf(b[0].kind) - ["keep", "castle"].indexOf(a[0].kind)), got = await pooled(import.meta.url, "measure", order.map(x => x[0])), ms = []; order.forEach(([, i], j) => (ms[i] = got[j]));
  const by = new Map(); for (const m of ms) { const k = `${m.kind}/${m.size}`; if (!by.has(k)) by.set(k, []); by.get(k).push(m); }
  const now = Object.fromEntries([...by].map(([k, v]) => [k, summed(v)])), secs = ((Date.now() - t0) / 1000).toFixed(0);
  if (args.includes("--report")) { const names = Object.keys(WORSE), row = (k, n) => console.log([k.padEnd(16), ...names.map(x => String(n[x] ?? "none").padStart(9))].join(" ")); console.log([" ".repeat(16), ...names.map(x => x.padStart(9))].join(" "));
    for (const [k, n] of Object.entries(now)) row(k, n); for (const kind of Object.keys(BUILDINGS)) row(`${kind}, all`, summed(ms.filter(m => m.kind === kind))); row("all", summed(ms));
    for (const kind of Object.keys(BUILDINGS)) { const mine = ms.filter(m => m.kind === kind), top = mine.reduce((a, m) => (m.line > a.line ? m : a)), at = {}; for (const m of mine) at[m.lineAt] = (at[m.lineAt] ?? 0) + 1;
      console.log(`${kind}: longest line ${top.line}, ${top.lineAt}; most often ${Object.entries(at).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k} ${n}`).join(", ")}; ways in ${mine.reduce((a, m) => a + m.ins, 0)}, footholds ${mine.reduce((a, m) => a + m.foot, 0)}, of them a thin wall piece ${mine.reduce((a, m) => a + m.thin, 0)}; places with no way in from outside ${mine.filter(m => !m.ins).length}`); } }
  if (args.includes("--baseline")) { writeFileSync(FILE, JSON.stringify({ note: "the fight guard's numbers per kind and size (tools/critic/fight-guard.mjs); one that worsens needs a `- fight-guard:` line in the change record", numbers: now }, null, 1) + "\n"); console.log("fight baseline written"); }
  else { const was = JSON.parse(readFileSync(FILE, "utf8")).numbers, version = JSON.parse(readFileSync(ROOT + "module.json", "utf8")).version, notes = readdirSync(ROOT + "docs/changes").filter(f => f.endsWith(".md")).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).at(-1), said = new Set(owned(readFileSync(ROOT + "docs/changes/" + notes, "utf8")));
    const bad = worse(was, now), left = bad.filter(w => !said.has(w.name)); for (const w of bad) console.log(`${said.has(w.name) ? "owned" : "WORSE"}: ${w.key} ${w.name} ${w.was} to ${w.now ?? "none"}`);
    const fresh = Object.keys(now).filter(k => !was[k]); if (fresh.length) console.log(`no baseline yet for ${fresh.join(", ")}: run with --baseline`);
    console.log(`fight guard: ${list.length} places, ${Object.keys(now).length} kinds and sizes, ${bad.length} numbers worse, ${left.length} not in ${notes} (${version}) in ${secs} s`); process.exitCode = left.length || fresh.length ? 1 : 0; }
}
