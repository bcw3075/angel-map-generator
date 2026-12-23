/* A level of a place read as squares, for the fight read (fightread.mjs) and the fight guard (tools/critic/fight-guard.mjs): its spaces, which
   squares are clear, and what stands between two squares. Moved here from the guard in 0.17.0, unchanged. Pure: no Foundry globals.
   A clear square lies in a space that isn't solid stone, no piece that stops movement stands on its centre and no low piece slows it. */
import { fightOf, slowRects } from "./fight.mjs";

export const E = 1e-6;
const covers = (a, b, i) => [Math.min(a[i], b[i]), Math.max(a[i], b[i])];
export const runOf = s => { const i = Math.abs(s.a[1] - s.b[1]) < E ? 0 : 1; return { i, at: s.a[1 - i], lo: Math.min(s.a[i], s.b[i]), hi: Math.max(s.a[i], s.b[i]) }; };   /* i 0: runs west to east */
/** Wall runs with the openings `through` lets pass cut out of them, and the openings it stops kept as wall: [{ i, at, lo, hi }]. */
export function barriers(f, through) {
  const segs = f.walls.map(runOf), holes = f.openings.filter(through).map(runOf);
  const cut = segs.flatMap(s => { let parts = [[s.lo, s.hi]]; for (const h of holes) if (h.i === s.i && Math.abs(h.at - s.at) < E) parts = parts.flatMap(([a, b]) => (h.hi <= a + E || h.lo >= b - E ? [[a, b]] : [[a, h.lo], [h.hi, b]].filter(([p, q]) => q - p > E))); return parts.map(([lo, hi]) => ({ ...s, lo, hi })); });
  return [...cut, ...f.openings.filter(o => !through(o)).map(runOf)];
}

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
export const stops = (p, q, s) => !insideShape(...p, s) && !insideShape(...q, s) && throughShape(p, q, s);
export const insideShape = (x, y, s) => (s.round ? ((x - s.x - s.w / 2) / (s.w / 2)) ** 2 + ((y - s.y - s.h / 2) / (s.h / 2)) ** 2 < 1 - E : x > s.x + E && x < s.x + s.w - E && y > s.y + E && y < s.y + s.h - E);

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
export const eitherSide = (L, o) => { const r = runOf(o), m = (r.lo + r.hi) / 2 - (Number.isInteger((r.lo + r.hi) / 2) ? 0.5 : 0), at = (x, y) => (x < 0 || y < 0 || x >= L.cols || y >= L.rows ? -1 : Math.floor(y) * L.cols + Math.floor(x));
  return r.i ? [at(r.at - 0.5, m), at(r.at + 0.5, m)] : [at(m, r.at - 0.5), at(m, r.at + 0.5)]; };
export const spaceAt = (L, k) => (k < 0 ? -1 : L.of[k]);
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
