/* Real walls (0.16.0; the owner's answer of 2026-12-22, asked whether castle walls should be drawn at their real thickness though the building
   grows: "Yes, there is no reason you can't make the size larger. Make the rooms the right size"): the solid stone ring of a strong part, a
   guard tower, a wall tower, a gatehouse or a castle's keep. Its rooms are laid out and furnished as before, inside walls drawn as lines; then
   `wrapRing` sets a ring of solid squares round them on every level, so no room gives up a square and nothing in it moves. What goes through
   the ring is cut into it: a door is a passage one square wide, a window or slit a splay with a recess before it where the wall is two or
   three thick, a gate's passage runs on two squares wide. Solid squares are rooms nobody enters (`solid`, purpose "wallstone"); squares cut
   into the ring are rooms marked `inWall`; both carry `ring`. A keep that is a place of its own (keep.mjs, greattower.mjs) plans its own
   walls. Pure logic, no Foundry globals. */
import { decompose } from "./keep.mjs";
import { kindOf } from "./catalog.mjs";

/** How thick each strong part's outer walls are, in squares: counted on the castle plans that carry a scale (design doc, "Real walls"). */
export const WALLS = { tower: 1, walltower: 1, gatehouse: 2, innergate: 1, keep: { small: 1, medium: 2, large: 3 } };
/** A timber post on its stone pad, squares across; the widest a timber floor spans without one. */
export const POST = 0.4;
export const CLEAR_SPAN = 6;
/* how far a loose piece may be set aside for a post */
const NUDGE = 0.7;
const E = 1e-6, k2 = (x, y) => `${x},${y}`, r3 = v => Math.round(v * 1000) / 1000;
const OUT = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] };
const OPEN_TOP = new Set(["rooftop", "gateplatform"]);
const inR = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
const squaresOf = r => { const out = []; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) out.push([x, y]); return out; };
const unit = (o, l, t, n = 1) => (o === "h" ? { a: [t, l], b: [t + n, l] } : { a: [l, t], b: [l, t + n] });
const grow = (R, T) => ({ x: R.x - T, y: R.y - T, w: R.w + 2 * T, h: R.h + 2 * T });
const lineOf = o => (o.a[1] === o.b[1] ? { o: "h", l: o.a[1], t: Math.min(o.a[0], o.b[0]), n: Math.abs(o.b[0] - o.a[0]) } : { o: "v", l: o.a[0], t: Math.min(o.a[1], o.b[1]), n: Math.abs(o.b[1] - o.a[1]) });
/* which side of box R an opening lies on, or null */
const sideOn = (R, q) => (q.o === "h" ? (q.t >= R.x && q.t + q.n <= R.x + R.w ? (q.l === R.y ? "n" : q.l === R.y + R.h ? "s" : null) : null)
  : q.t >= R.y && q.t + q.n <= R.y + R.h ? (q.l === R.x ? "w" : q.l === R.x + R.w ? "e" : null) : null);
/* square `i` of the ring (0 the one against the room) out from square t of side d */
const ringSq = (R, d, t, i) => (d === "n" ? [t, R.y - 1 - i] : d === "s" ? [t, R.y + R.h + i] : d === "w" ? [R.x - 1 - i, t] : [R.x + R.w + i, t]);
/* the grid line `i` squares out from side d of box R */
const lineAt = (R, d, i) => (d === "n" ? R.y - i : d === "s" ? R.y + R.h + i : d === "w" ? R.x - i : R.x + R.w + i);
const boxOf = sqs => { const xs = sqs.map(s => s[0]), ys = sqs.map(s => s[1]), x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x + 1, h: Math.max(...ys) - y + 1 }; };

/** Sets the ring round a furnished part. `sh` { floors, ... } with its rooms inside the box `R` on every level; `T` squares thick; `the` what it
    is called ("the keep"). `openEdges` { floor id: ["o|l|t"] }: edges of an open top left without a parapet (a platform open to the walk).
    `cells` (`lockUp`): rooms cut into the ring's inner squares, { floor id: [{ room, squares, door, pieces }] }. A window whose recess would run
    into a flue, a passage or such a room is left out (`dropped`). Returns the part with new floors; its box is then `R` grown by T. */
export function wrapRing(sh, R, T, { the = "the tower", openEdges = {}, cells = {} } = {}) {
  const O = grow(R, T), dropped = [];
  const floors = sh.floors.map(f => {
    const rooms = f.rooms.map(r => ({ ...r })), openings = f.openings.map(o => ({ ...o })), pieces = f.pieces.map(p => ({ ...p })), added = [], taken = new Set(), under = (f.elev ?? 0) < 0;
    /* (what stands by the parapet goes out with it, `rim` the way out) */
    const lights = (f.lights ?? []).map(l => ({ ...l })); for (const p of pieces.filter(p => p.rim)) { const [dx, dy] = OUT[p.rim]; for (const q of [p, ...lights.filter(l => l.fixture === p.id)]) { q.x = r3(q.x + dx * T); q.y = r3(q.y + dy * T); } delete p.rim; }
    const take = sqs => { for (const [x, y] of sqs) taken.add(k2(x, y)); };
    const add = (id, purpose, sqs, label, more = {}) => { added.push({ id: `ring-${id}`, purpose, zone: "wall", label, ...boxOf(sqs), floor: "stone", inWall: true, ring: true, ...more }); take(sqs); return added.at(-1); };
    /* an open top grows to the wall's outer face, its parapet there; its flag's pole with it */
    const tops = rooms.filter(r => OPEN_TOP.has(r.purpose));
    for (const r of tops) { const x0 = r.x === R.x ? O.x : r.x, y0 = r.y === R.y ? O.y : r.y, x1 = r.x + r.w === R.x + R.w ? O.x + O.w : r.x + r.w, y1 = r.y + r.h === R.y + R.h ? O.y + O.h : r.y + r.h;
      for (const p of pieces.filter(p => /flagpole/.test(p.label ?? "") && inR(r, p.x + p.w / 2, p.y + p.h / 2))) { p.x = r3(p.x + (p.x + p.w / 2 < r.x + r.w / 2 ? x0 - r.x : x1 - r.x - r.w)); p.y = r3(p.y + (p.y + p.h / 2 < r.y + r.h / 2 ? y0 - r.y : y1 - r.y - r.h)); }
      Object.assign(r, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }); take(squaresOf(r).filter(([x, y]) => !inR(R, x, y))); }
    /* a flue in the wall behind its fire: on a closed level a dark shaft in the stone, its stack only where the wall's top is open */
    const flue = new Set();
    for (const p of pieces.filter(p => p.kind === "chimney")) for (const [x, y] of squaresOf({ x: Math.floor(p.x + E), y: Math.floor(p.y + E), w: Math.ceil(p.x + p.w - E) - Math.floor(p.x + E), h: Math.ceil(p.y + p.h - E) - Math.floor(p.y + E) })) if (!inR(R, x, y) && inR(O, x, y) && !taken.has(k2(x, y))) { flue.add(k2(x, y)); p.inWall = true; }
    /* the gate's passage runs on through the wall, two squares wide */
    for (const r of rooms.filter(r => r.purpose === "gate")) for (const d of ["n", "s"]) { if ((d === "n" ? r.y : r.y + r.h) !== (d === "n" ? R.y : R.y + R.h)) continue;
      const sqs = squaresOf(r).filter(([, y]) => y === r.y).flatMap(([x]) => Array.from({ length: T }, (_, i) => ringSq(R, d, x, i)));
      added.push({ ...r, ...boxOf(sqs), id: `ring-${r.id}-${d}`, inWall: true, ring: true, gateEnd: true }); take(sqs);
      for (const o of openings) { const q = lineOf(o); if (o.kind !== "portcullis" && sideOn(R, q) === d && q.t >= r.x && q.t + q.n <= r.x + r.w) Object.assign(o, unit(q.o, lineAt(R, d, T), q.t, q.n), { cut: true }); } }
    /* the rooms in the wall itself (a lock-up), then the doors, then the windows */
    for (const c of cells[f.id] ?? []) { added.push({ zone: "wall", floor: "stone", ...c.room, ...boxOf(c.squares), inWall: true, ring: true }); take(c.squares); if (c.door) openings.push({ ...c.door, cut: true }); pieces.push(...(c.pieces ?? [])); }
    const free = sqs => sqs.every(([x, y]) => inR(O, x, y) && !taken.has(k2(x, y)) && !flue.has(k2(x, y)));
    for (const o of [...openings]) { const q = lineOf(o), d = o.cut || o.kind !== "door" ? null : sideOn(R, q); if (!d) continue;
      const sqs = Array.from({ length: T }, (_, i) => ringSq(R, d, q.t, i));
      if (!free(sqs)) throw new Error(`${o.label ?? "A door"} has no way through the wall of ${the}; try another layout number.`);
      add(`way-${sqs[0].map((v, i) => v - [R.x, R.y][i]).join("_")}`, "wallpass", sqs, `the passage through the thickness of the wall at ${(o.label ?? "the door").replace(/^(a|an|the) /, "the ")}`);
      const at = { a: o.a, b: o.b }; Object.assign(o, unit(q.o, lineAt(R, d, T), q.t), { cut: true });
      openings.push({ kind: "gap", ...at, ...(o.bld != null ? { bld: o.bld } : {}), way: true, label: "the open inner end of the passage through the wall", cut: true }); }
    const lone = [];
    for (const o of openings.filter(o => o.kind === "window" && !o.cut)) { const q = lineOf(o), d = sideOn(R, q); if (!d) continue;
      const sqs = Array.from({ length: T }, (_, i) => ringSq(R, d, q.t, i)), last = sqs.at(-1), side = [-1, 1].map(s => ringSq(R, d, q.t + s, T - 1)).filter(p => free([p]));
      if (!free(sqs)) { dropped.push(`${f.id}: ${o.label ?? "a window"}`); o.gone = true; continue; }
      if (T > 1) { add(`splay-${sqs[0].map((v, i) => v - [R.x, R.y][i]).join("_")}`, "embrasure", sqs.slice(0, -1), o.slit ? "the embrasure of an arrow slit" : "the deep window recess");
        openings.push({ kind: "gap", a: o.a, b: o.b, ...(o.bld != null ? { bld: o.bld } : {}), splay: true, label: o.slit ? "the open side of the arrow slit's embrasure" : "the open side of the window's recess", cut: true }); }
      /* (the square the splay narrows through stays solid, in one piece with the wall square each side of it, a window on both its faces) */
      const run = boxOf([last, ...side]); lone.push(run); take(squaresOf(run));
      openings.push({ ...o, ...unit(q.o, lineAt(R, d, T - 1), q.t), inner: true, cut: true });
      Object.assign(o, unit(q.o, lineAt(R, d, T), q.t), { cut: true }); }
    /* what is left of the ring is stone */
    const open4 = rooms.length > 0 && rooms.every(r => OPEN_TOP.has(r.purpose));   /* (only open tops here: what they leave is the open air over a lower part) */
    const rest = open4 ? [] : squaresOf(O).filter(([x, y]) => !inR(R, x, y) && !taken.has(k2(x, y))).map(p => k2(...p));
    for (const q of [...lone, ...decompose(rest)]) added.push({ id: `ring-${q.x - R.x}_${q.y - R.y}`, purpose: "wallstone", zone: "wall", solid: true, ring: true, label: under ? `the foundation of ${the}'s wall, solid stone` : `the thickness of ${the}'s wall cut through: solid masonry, dressed faces and a rubble core`, ...q, floor: "walltop" });
    /* the wall lines: those inside the box as they were, but for the box's own outline; the ring's from the rooms either side */
    const outline = w => { const q = lineOf(w); return !!sideOn(R, q); }, bld = f.walls.find(w => w.bld != null)?.bld, open = new Set(openEdges[f.id] ?? []);
    const all = [...rooms, ...added], at = new Map(); for (const r of all) for (const [x, y] of squaresOf(r)) if (!at.has(k2(x, y)) || r.ring) at.set(k2(x, y), r);
    const kindOf = (A, B) => { if (!A && !B) return null; if (A === B || (A?.solid && B?.solid)) return null; if (A?.purpose === "gate" && B?.purpose === "gate") return null;
      const oa = A && OPEN_TOP.has(A.purpose), ob = B && OPEN_TOP.has(B.purpose); if (oa && ob) return null; if ((oa && !B) || (ob && !A)) return "parapet"; return "outer"; };
    const edges = [];
    for (const o of ["h", "v"]) { const [l0, l1, t0, t1] = o === "h" ? [O.y, O.y + O.h, O.x, O.x + O.w] : [O.x, O.x + O.w, O.y, O.y + O.h];
      for (let l = l0; l <= l1; l++) for (let t = t0; t < t1; t++) { const [p, q] = o === "h" ? [[t, l - 1], [t, l]] : [[l - 1, t], [l, t]]; if ((!inR(O, ...p) || inR(R, ...p)) && (!inR(O, ...q) || inR(R, ...q))) continue;   /* (no ring square on either side) */
        const inO = s => (inR(O, ...s) ? at.get(k2(...s)) : null), kind = kindOf(inO(p), inO(q)); if (!kind || open.has(`${o}|${l}|${t}`)) continue;
        const e = edges.at(-1); if (e && e.o === o && e.l === l && e.kind === kind && e.t1 === t) e.t1 = t + 1; else edges.push({ o, l, kind, t0: t, t1: t + 1 }); } }
    const walls = [...f.walls.filter(w => !outline(w)), ...edges.map(e => ({ ...unit(e.o, e.l, e.t0, e.t1 - e.t0), kind: e.kind, ...(bld != null ? { bld } : {}) }))];
    for (const o of openings) delete o.cut;
    return { ...f, rooms: [...rooms, ...added], walls, openings: openings.filter(o => !o.gone), pieces, lights };
  });
  return { ...sh, floors, ...(dropped.length ? { dropped } : {}) };
}

/* ---------- posts under a wide timber floor ---------- */
/* every row of posts that parts a room `L` long: whole squares from its end, no bay over 3, none under 2 */
function rowsFor(L, least) {
  const out = [], go = at => { const last = at.at(-1) ?? 0; if (at.length && L - last <= 3) { if (at.length >= least) out.push(at); } for (let p = last + 2; p <= Math.min(last + 3, L - 2); p++) go([...at, p]); };
  go([]); return out;
}
/** Timber posts in a furnished part, in every roofed room whose short side is over 6 (a vault carries itself, an open top has nothing over it): a row
    along the room, each post on a crossing of the grid, so it takes no square, and each standing on a post, a wall or solid stone on every level
    below. Nothing already in the rooms moves. `skip(room)` leaves a room out. Adds the pieces to `sh.floors`; in place. Returns how many. */
export function setPosts(sh, { spans = CLEAR_SPAN, skip = () => false, label = "a stout oak post on a stone pad, holding up the beams" } = {}) {
  const floors = [...sh.floors].sort((a, b) => (a.elev ?? 0) - (b.elev ?? 0)), H = POST / 2, had = new Map(floors.map(f => [f, new Set()]));
  const near = (x, y, r, m) => x > r.x - m && x < r.x + r.w + m && y > r.y - m && y < r.y + r.h + m;
  const carried = (f, x, y) => had.get(f).has(k2(x, y)) || f.rooms.some(r => r.solid && near(x, y, r, 0))
    || f.walls.some(w => near(x, y, { x: Math.min(w.a[0], w.b[0]), y: Math.min(w.a[1], w.b[1]), w: Math.abs(w.a[0] - w.b[0]), h: Math.abs(w.a[1] - w.b[1]) }, E));
  /* the squares inside each door, and before each flight: a post at their corner is a last choice */
  const kept = new Map(floors.map(f => [f, [...f.openings.filter(o => o.kind === "door" || o.kind === "gap").flatMap(o => { const q = lineOf(o); return [q.o === "h" ? { x: q.t, y: q.l - 1, w: q.n, h: 2 } : { x: q.l - 1, y: q.t, w: 2, h: q.n }]; }),
    ...f.pieces.filter(p => ["stairs", "stairwell", "spiral", "ladder"].includes(p.kind)).map(p => ({ x: Math.floor(p.x + E) - 1, y: Math.floor(p.y + E) - 1, w: Math.ceil(p.w) + 2, h: Math.ceil(p.h) + 2 }))]]));
  const stands = p => !p.on && !kindOf(p).hung, inWay = (f, x, y) => f.pieces.filter(p => stands(p) && near(x, y, p, H + 0.02));
  const meet = (a, b, m = 0) => a.x < b.x + b.w + m - E && b.x < a.x + a.w + m - E && a.y < b.y + b.h + m - E && b.y < a.y + a.h + m - E;
  /* a table or a chest a hand's breadth in a post's way is set beside it: the least step, up to NUDGE, along a wall or in the open, into no other
     piece, no door's squares and no other post; what lies on it and its light go with it. Its new corner, or null */
  const aside = (f, p, x, y) => { if (p.keep || p.part || p.bears || f.pieces.some(q => q.part === p.id)) return null; const r = f.rooms.find(r => p.x + p.w / 2 > r.x && p.x + p.w / 2 < r.x + r.w && p.y + p.h / 2 > r.y && p.y + p.h / 2 < r.y + r.h); if (!r) return null; const m = H + 0.03;
    const back = { x: p.x - r.x < 0.3 || r.x + r.w - p.x - p.w < 0.3, y: p.y - r.y < 0.3 || r.y + r.h - p.y - p.h < 0.3 };
    return [[x - m - p.w - p.x, 0], [x + m - p.x, 0], [0, y - m - p.h - p.y], [0, y + m - p.y]].filter(([dx, dy]) => Math.abs(dx) + Math.abs(dy) <= NUDGE && !(dx && back.x) && !(dy && back.y)).sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]))
      .find(([dx, dy]) => { const q = { x: p.x + dx, y: p.y + dy, w: p.w, h: p.h }; return q.x > r.x && q.y > r.y && q.x + q.w < r.x + r.w && q.y + q.h < r.y + r.h && !kept.get(f).some(k => meet(k, q)) && !f.pieces.some(o => o !== p && stands(o) && meet(o, q, 0.02)); }) ?? null; };
  let n = 0;
  for (const [i, f] of floors.entries()) for (const r of f.rooms.filter(r => !r.solid && !r.inWall && !OPEN_TOP.has(r.purpose) && !skip(r, f) && Math.min(r.w, r.h) > spans)) {
    const wide = r.w <= r.h, S = Math.min(r.w, r.h), L = Math.max(r.w, r.h), least = [r.w, r.h].every(v => v >= 7 && v <= 9) ? 2 : 3, at = (c, t) => (wide ? [r.x + c, r.y + t] : [r.x + t, r.y + c]);
    const facing = new Set(); { const ds = f.openings.filter(o => o.kind === "door" || o.kind === "gap").map(o => ({ q: lineOf(o), s: sideOn(r, lineOf(o)) })).filter(d => d.s);
      for (const a of ds) for (const b of ds) if (a.s + b.s === "ns" || a.s + b.s === "we") for (let t = Math.max(a.q.t, b.q.t); t <= Math.min(a.q.t + a.q.n, b.q.t + b.q.n); t++) if (Math.min(a.q.t + a.q.n, b.q.t + b.q.n) > Math.max(a.q.t, b.q.t)) facing.add(`${a.s + b.s === "ns" ? "x" : "y"}${t}`); }
    const tries = [];
    for (let c = S - spans; c <= spans; c++) for (const row of rowsFor(L, least)) {
      let cost = row.length + Math.abs(c - S / 2) * 0.6 + row.reduce((m, t, j) => m + Math.abs(t - (j + 1) * L / (row.length + 1)) * 0.2, 0), ok = true; const pts = [];
      for (const t of row) { const [x, y] = at(c, t); if (facing.has(`x${x}`) || facing.has(`y${y}`)) { ok = false; break; }
        for (let j = i; j >= 0 && ok; j--) { const g = floors[j]; if (!g.rooms.length || had.get(g).has(k2(x, y))) continue; if (j < i) { if (carried(g, x, y)) break; cost += 1.5; }
          const b = inWay(g, x, y); if (b.length) { if (b.length > 1 || !aside(g, b[0], x, y)) { ok = false; break; } cost += 2; }
          pts.push([g, x, y]); if (kept.get(g).some(k => near(x, y, k, E))) cost += 3; }
        if (!ok) break; }
      if (ok) tries.push({ cost, pts }); }
    /* the cheapest that still stands once each piece in its way has been set aside in turn */
    const done = tries.sort((a, b) => a.cost - b.cost).some(({ pts }) => { const was = new Map(), put = [];
      for (const [g, x, y] of pts) { for (const p of inWay(g, x, y)) { const d = aside(g, p, x, y); if (!d) { for (const [q, o] of was) Object.assign(q, o); for (const [h, q] of put) h.pieces.splice(h.pieces.indexOf(q), 1); return false; }
          for (const q of [p, ...g.pieces.filter(q => q.on === p.id), ...(g.lights ?? []).filter(l => l.fixture === p.id || g.pieces.some(q => q.on === p.id && q.id === l.fixture))]) { if (!was.has(q)) was.set(q, { x: q.x, y: q.y }); q.x = r3(q.x + d[0]); q.y = r3(q.y + d[1]); } }
        const q = { id: `${g.id}-post-${x}_${y}`, kind: "pillar", bears: true, post: true, label, x: r3(x - H), y: r3(y - H), w: POST, h: POST, z: 10, color: "#6f4a2a", keep: true, ...(r.bld != null ? { bld: r.bld } : {}) }; g.pieces.push(q); put.push([g, q]); }
      for (const [g, q] of put) { const m = g.pieces.filter(p => p.post).length; had.get(g).add(k2(r3(q.x + H), r3(q.y + H))); q.id = `${g.id}-post-${m}-${n + 1}`; n++; } return true; });
    if (!done) throw new Error(`No row of posts stands clear in ${r.label}; try another layout number.`); }
  return n;
}

/** Everything of a place moved by d squares both ways, names as they were. */
function moved(sh, d) {
  const pt = p => [r3(p[0] + d), r3(p[1] + d)], q = r => ({ ...r, x: r3(r.x + d), y: r3(r.y + d) });
  return { ...sh, stairs: (sh.stairs ?? []).map(q), floors: sh.floors.map(f => ({ ...f, rooms: f.rooms.map(q), walls: f.walls.map(w => ({ ...w, a: pt(w.a), b: pt(w.b) })), openings: f.openings.map(o => ({ ...o, a: pt(o.a), b: pt(o.b) })), pieces: f.pieces.map(q), lights: (f.lights ?? []).map(q) })) };
}
/** A lone guard tower, furnished, inside its solid ring: the map grows by the ring, the path starts at the door's new place in its outer face. */
export function ringTower(place, T = WALLS.tower) {
  const g = place.floors.find(f => (f.elev ?? 0) === 0), R = boxOf(g.rooms.flatMap(squaresOf)); setPosts(place);
  const out = moved(wrapRing(place, R, T, { the: "the tower" }), T), door = lineOf(g.openings.find(o => o.front)), s = door.l === R.y + R.h;
  if (!s) throw new Error("A guard tower's door is on its near side.");
  return { ...out, cols: place.cols + 2 * T, rows: place.rows + 2 * T, wall: T, yard: { ...place.yard, paths: (place.yard?.paths ?? []).map(p => ({ ...p, x: p.x + T, y: p.y + 2 * T })) } };
}

/* ---------- a ringed tower left to fall ---------- */
const FALLS = { crumbling: { n: 1, wide: [2, 2] }, fallen: { n: 3, wide: [2, 3] } };
/** A ruined guard tower's ring (after ruin.mjs broke its thin walls): what broke in solid stone stands again, and one length of the ring, three in a
    fallen tower, is down to its footing right through, where nothing stands in the way, its stones spread both sides. In place. */
export function ruinRing(place, level, rand) {
  const F = FALLS[level], f = place.floors.find(f => (f.elev ?? 0) === 0), solid = (x, y) => f.rooms.some(r => r.solid && inR(r, x, y));
  const beside = o => { const q = lineOf(o); return Array.from({ length: q.n }, (_, i) => (q.o === "h" ? [[q.t + i, q.l - 1], [q.t + i, q.l]] : [[q.l - 1, q.t + i], [q.l, q.t + i]])).flat().some(s => solid(...s)); };
  for (const o of f.openings) if (o.was === "window" && beside(o)) { o.kind = "window"; delete o.was; }   /* (ruin.mjs took a slit down with the thin wall beside it) */
  f.openings = f.openings.filter(o => !o.broken || !beside(o));
  f.pieces = f.pieces.filter(p => p.kind !== "rubble" || !f.rooms.some(r => r.solid && p.x < r.x + r.w && r.x < p.x + p.w && p.y < r.y + r.h && r.y < p.y + p.h));
  const T = place.wall, O = boxOf(f.rooms.flatMap(squaresOf)), R = grow(O, -T), held = new Set(f.rooms.filter(r => r.solid && f.openings.some(o => o.kind === "window" && sideOn(r, lineOf(o)))).flatMap(squaresOf).map(s => k2(...s)));
  const stands = p => { const k = kindOf(p); return !k.flat && !k.hung && !p.on && p.kind !== "rubble"; }, over = (p, x, y) => p.x < x + 1 && x < p.x + p.w && p.y < y + 1 && y < p.y + p.h, onSq = (x, y) => f.pieces.some(p => stands(p) && over(p, x, y));
  const fixed = (x, y) => f.pieces.some(p => stands(p) && over(p, x, y) && (p.keep || ["hearth", "chimney", "forge", "tree"].includes(p.kind)));
  /* where it can fall: first two or three squares wide with stone each side and both its faces clear, then one, then with what stands there buried */
  const spotsOf = (lo, bury) => { const out = []; for (const d of ["n", "s", "w", "e"]) for (let n = Math.max(lo, 1); n <= (lo > 1 ? F.wide[1] : 1); n++) { const [a, L] = d === "n" || d === "s" ? [R.x, R.w] : [R.y, R.h];
    for (let t = a + 1; t + n < a + L; t++) { const run = Array.from({ length: n }, (_, i) => t + i), sqs = run.flatMap(u => Array.from({ length: T }, (_, i) => ringSq(R, d, u, i))), ends = [t - 1, t + n].flatMap(u => Array.from({ length: T }, (_, i) => ringSq(R, d, u, i)));
      const inn = run.map(u => ringSq(R, d, u, -1)), face = run.map(u => ringSq(R, d, u, T)), full = [...inn, ...face];
      if (![...sqs, ...ends].every(s => solid(...s)) || sqs.some(s => held.has(k2(...s)) || onSq(...s)) || full.some(s => (bury ? fixed(...s) : onSq(...s)))) continue;
      if (new Set(inn.map(s => f.rooms.findIndex(r => inR(r, ...s)))).size === 1) out.push({ d, t, n, sqs, full }); } } return out; };
  const spots = [[F.wide[0]], [1], [F.wide[0], true], [1, true]].map(a => spotsOf(...a)).find(l => l.length) ?? [];
  const got = []; while (got.length < F.n) { const left = spots.filter(s => !got.some(g => g.d === s.d && s.t < g.t + g.n + 2 && g.t < s.t + s.n + 2)); if (!left.length) break;
    const fresh = left.filter(s => !got.some(g => g.d === s.d)), from = fresh.length ? fresh : left; got.push(from[Math.floor(rand() * from.length)]); }
  if (!got.length) throw new Error("No stretch of this tower's wall can fall clear; try another layout number.");
  f.pieces = f.pieces.filter(p => !(stands(p) || p.kind === "rubble") || !got.some(g => g.full.some(q => over(p, ...q))));
  const down = new Set(got.flatMap(g => g.sqs.map(s => k2(...s)))), loose = f.rooms.filter(r => r.solid && !squaresOf(r).some(s => held.has(k2(...s)))), proto = loose[0];
  f.rooms = [...f.rooms.filter(r => !loose.includes(r)), ...decompose(loose.flatMap(squaresOf).map(s => k2(...s)).filter(k => !down.has(k))).map(q => ({ ...proto, ...q, id: `ring-${q.x - R.x}_${q.y - R.y}` }))];
  for (const [i, g] of got.entries()) { const b = boxOf(g.sqs), ns = g.d === "n" || g.d === "s", say = "a breach in the tower's wall, its stones fallen to the footing";
    f.rooms.push({ id: `ring-breach-${i + 1}`, purpose: "wallpass", zone: "wall", label: "a breach broken through the tower's wall to the footing, heaped with fallen stone", ...b, floor: "earth", inWall: true, ring: true, cover: "open", span: 6, cls: proto.cls });
    for (const l of [0, T]) f.openings.push({ kind: "gap", ...unit(ns ? "h" : "v", lineAt(R, g.d, l), g.t, g.n), broken: true, keepBreach: true, label: say });
    for (const u of [g.t, g.t + g.n]) f.walls.push({ ...(ns ? unit("v", u, b.y, b.h) : unit("h", u, b.x, b.w)), kind: "outer" });
    const fan = (id, q, face) => { if (q.w > 0.4 && q.h > 0.4) f.pieces.push({ id, kind: "scree", label: "the tower's fallen stones spread in a fan from the breach", x: r3(q.x), y: r3(q.y), w: r3(q.w), h: r3(q.h), z: 0.1, color: "#857d70", face }); };
    const e = 0.5, face = ns ? "s" : "e"; fan(`scree-breach-${i + 1}`, { x: b.x + 0.08, y: b.y + 0.08, w: b.w - 0.16, h: b.h - 0.16 }, face);
    const room = f.rooms.find(r => inR(r, ...ringSq(R, g.d, g.t, -1))), cut = q => { const x0 = Math.max(q.x, room.x + 0.1), y0 = Math.max(q.y, room.y + 0.1); return { x: x0, y: y0, w: Math.min(q.x + q.w, room.x + room.w - 0.1) - x0, h: Math.min(q.y + q.h, room.y + room.h - 0.1) - y0 }; };
    for (const [k, far] of [1.5, 2.6].entries()) { const near = k ? 1.4 : 0.1, L = far - near, s = k ? 0.1 : e;
      const box = (side) => { const lo = side === "in" ? (g.d === "n" || g.d === "w" ? 1 : -1) : g.d === "n" || g.d === "w" ? -1 : 1, base = side === "in" ? lineAt(R, g.d, 0) : lineAt(R, g.d, T), p = lo > 0 ? base + near : base - near - L; return ns ? { x: g.t - s, y: p, w: g.n + 2 * s, h: L } : { x: p, y: g.t - s, w: L, h: g.n + 2 * s }; };
      fan(`scree-out-${i + 1}-${k + 1}`, box("out"), g.d); if (room && !k) fan(`scree-in-${i + 1}`, cut(box("in")), { n: "s", s: "n", w: "e", e: "w" }[g.d]); } }
  return place;
}
