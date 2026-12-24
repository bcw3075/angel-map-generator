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
import { illegal } from "./furnish.mjs";
import { deadSpace } from "./place.mjs";

/** How thick each strong part's outer walls are, in squares: counted on the castle plans that carry a scale (design doc, "Real walls"). */
export const WALLS = { tower: 1, walltower: 1, gatehouse: 2, innergate: 1, keep: { small: 1, medium: 2, large: 3 } };
/** A timber post on its stone pad, squares across; the widest a timber floor spans without one. */
export const POST = 0.4;
export const CLEAR_SPAN = 6;
const E = 1e-6, k2 = (x, y) => `${x},${y}`, r3 = v => Math.round(v * 1000) / 1000;
const OUT = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] };
export const OPEN_TOP = new Set(["rooftop", "gateplatform"]);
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

/* (what an archer may shoot over or sit on, so it may stand under a slit: a bench, a table, a desk and what goes with them) */
const LOW_SEAT = new Set(["bench", "tablebench", "seat", "chair", "stool", "table", "desk", "nightstand"]);
/** What a chamber has where no closet can stand in its wall. */
export const CLOSE_STOOL = { label: "a close stool, a boxed wooden seat with a lid over a pot", color: "#7a5a3a", w: 0.8, h: 0.8, z: 2 };
/** What the closets and the slits took from a room's walls is made good: a basket in a corner left bare, a rail of pegs or a hanging on a bare
    stretch. The furnishing's own rules decide where (`illegal`), its own check whether anything is missing (`deadSpace`). */
export function mendBare(floor, rooms, pieces) {
  for (const r of rooms.filter(r => !r.inWall && !r.solid && r.zone !== "wall" && !OPEN_TOP.has(r.purpose))) {
    const bare = ps => deadSpace({ ...floor, rooms: [r], pieces: ps }).length, bed = pieces.some(p => p.kind === "bed" && inR(r, p.x + p.w / 2, p.y + p.h / 2)), bld = pieces.find(p => p.bld != null)?.bld;
    const at = (w, d) => [...Array.from({ length: 4 * r.w }, (_, i) => r.x + i / 4 + 0.1).flatMap(x => [{ x, y: r.y + 0.1, w, h: d, face: "s" }, { x, y: r.y + r.h - d - 0.1, w, h: d, face: "n" }]), ...Array.from({ length: 4 * r.h }, (_, i) => r.y + i / 4 + 0.1).flatMap(y => [{ x: r.x + 0.1, y, w: d, h: w, face: "e" }, { x: r.x + r.w - d - 0.1, y, w: d, h: w, face: "w" }])];
    const fills = [{ kind: "pegs", label: bed ? "a hanging tapestry" : "a rail of wall pegs hung with belts and straps", z: 5, color: "#4f5a3a", spots: at(1.6, 0.2) }, { kind: "basket", label: bed ? "a basket of mending" : "a basket of rags and grease", z: 2, color: "#a08a60", spots: at(0.6, 0.6) }];
    for (let round = 0, was = bare(pieces); was && round < 4; round++) {
      let best = null; for (const { spots, ...q } of fills) for (const s of spots) { const p = { id: `${r.id}-mend-${round + 1}`, ...q, ...(bld != null ? { bld } : {}), ...s, x: r3(s.x), y: r3(s.y) }; if (best || illegal(floor, r, p, pieces)) continue; if (bare([...pieces, p]) < was) best = p; }
      if (!best) break; pieces.push(best); was = bare(pieces); }
  }
}
/** Keeps the square inside every window of a furnished part clear, so somebody can stand at it (Fable review 72: bunks lay across the slits and
    barrels filled the embrasures' mouths). What stands there moves along its wall, up to two squares; a piece with no room to move (a bunk
    in its row) stays and, where `move` allows, the slit goes to the nearest clear square of the same room's wall instead. */
function clearSlits(f, R, pieces, openings, move) {
  const hit = (a, b, m = 0.1) => a.x < b.x + b.w - m && b.x < a.x + a.w - m && a.y < b.y + b.h - m && b.y < a.y + a.h - m, wins = openings.filter(o => o.kind === "window" && !o.cut && sideOn(R, lineOf(o)));
  const floor = { ...f, openings }, sqAt = (d, t) => { const [x, y] = ringSq(R, d, t, -1); return { x, y, w: 1, h: 1 }; }, side = o => sideOn(R, lineOf(o));
  const inWay = sq => pieces.filter(p => !kindOf(p).flat && !kindOf(p).hung && !p.on && !p.post && !LOW_SEAT.has(p.kind) && hit(p, sq));
  for (const o of wins) { const q = lineOf(o), d = side(o), sq = sqAt(d, q.t), r = f.rooms.find(r => !r.inWall && !r.solid && !OPEN_TOP.has(r.purpose) && inR(r, sq.x, sq.y)); if (!r) continue;
    for (const p of inWay(sq)) { if (/^(bunk|spiral|chimney|hearth|forge|oven|grate|winch)$/.test(p.kind) || p.stair || p.part) continue;
      const mates = pieces.filter(x => x.on === p.id || x.part === p.id), spots = [], bare = q => deadSpace({ ...floor, rooms: [r], pieces: pieces.map(x => (x === p ? q : x)) }).length, bare0 = bare(p);
      for (let k = -8; k <= 8; k++) for (const [dx, dy] of q.o === "h" ? [[k / 4, 0]] : [[0, k / 4]]) spots.push([dx, dy]);
      /* (failing its own wall, a small thing goes to another wall of the room) */
      const wallwise = p.w <= 1 && p.h <= 1 ? [[0.1, null], [r.w - p.w - 0.1, null], [null, 0.1], [null, r.h - p.h - 0.1]].flatMap(([u, v]) => Array.from({ length: 4 * (u == null ? r.w : r.h) }, (_, i) => [u == null ? r.x + i / 4 + 0.1 - p.x : r.x + u - p.x, v == null ? r.y + i / 4 + 0.1 - p.y : r.y + v - p.y])).sort((a, b) => Math.hypot(...a) - Math.hypot(...b)) : [];
      const spot = [...spots.sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1])), ...wallwise].find(([dx, dy]) => { const at = { ...p, x: r3(p.x + dx), y: r3(p.y + dy) }; return !hit(at, sq) && !wins.some(w => hit(at, sqAt(side(w), lineOf(w).t))) && !illegal(floor, r, at, pieces.filter(x => x !== p && !mates.includes(x))) && bare(at) <= bare0; });
      if (spot) for (const x of [p, ...mates, ...(f.lights ?? []).filter(l => l.fixture === p.id)]) { x.x = r3(x.x + spot[0]); x.y = r3(x.y + spot[1]);
        if (x.fixture === p.id && !(x.x > r.x && x.x < r.x + r.w && x.y > r.y && x.y < r.y + r.h)) { x.x = r3(p.x + p.w / 2); x.y = r3(p.y + p.h / 2); }   /* (its light, a step before it, never in the stone) */ } }
    if (!move || !inWay(sq).length) continue;
    const run = q.o === "h" ? [r.x, r.x + r.w] : [r.y, r.y + r.h], tall = s => pieces.some(p => (kindOf(p).tall || p.kind === "spiral") && hit(p, s, 0.02));
    const t = Array.from({ length: run[1] - run[0] }, (_, i) => run[0] + i).sort((a, b) => Math.abs(a - q.t) - Math.abs(b - q.t)).find(t => { const s = sqAt(d, t), [ox, oy] = ringSq(R, d, t, 0), out = { x: ox, y: oy, w: 1, h: 1 };
      return t !== q.t && !inWay(s).length && !tall(s) && !pieces.some(p => (p.kind === "chimney" || kindOf(p).tall) && hit(p, out, 0.02)) && !openings.some(x => x !== o && lineOf(x).o === q.o && lineOf(x).l === q.l && Math.abs(lineOf(x).t - t) < 2)
        && !pieces.some(p => kindOf(p).hung && hit({ x: p.x - 0.1, y: p.y - 0.1, w: p.w + 0.2, h: p.h + 0.2 }, s, 0)); });
    if (t !== undefined) Object.assign(o, unit(q.o, q.l, t)); }
}

/** Sets the ring round a furnished part. `sh` { floors, ... } with its rooms inside the box `R` on every level; `T` squares thick; `the` what it
    is called ("the keep"). `openEdges` { floor id: ["o|l|t"] }: edges of an open top left without a parapet (a platform open to the walk).
    `moveSlits` false: a slit stays where it was put (a wall tower's looks past the curtain). `drop(d, t)`: how bad square t of a face is
    to drop a garderobe down (100 where the curtain or the hall stands against it). `cells` (`lockUp`): rooms cut into the ring's inner squares, { floor id: [{ room, squares, door, pieces }] }. A window whose recess would run
    into a flue, a passage or such a room is left out (`dropped`). Returns the part with new floors; its box is then `R` grown by T. */
export function wrapRing(sh, R, T, { the = "the tower", openEdges = {}, cells = {}, moveSlits = true, drop = () => 0 } = {}) {
  const O = grow(R, T), dropped = [];
  const floors = sh.floors.map(f => {
    const rooms = f.rooms.map(r => ({ ...r })), openings = f.openings.map(o => ({ ...o })), pieces = f.pieces.map(p => ({ ...p })), added = [], taken = new Set(), under = (f.elev ?? 0) < 0;
    const lights0 = (f.lights ?? []).map(l => ({ ...l })); clearSlits({ ...f, lights: lights0 }, R, pieces, openings, moveSlits);
    /* (what stands by the parapet goes out with it, `rim` the way out) */
    const lights = lights0, out0 = new Set(pieces.filter(p => p.rim)); for (const p of out0) { const [dx, dy] = OUT[p.rim]; for (const q of [p, ...lights.filter(l => l.fixture === p.id)]) { q.x = r3(q.x + dx * T); q.y = r3(q.y + dy * T); } delete p.rim; }
    /* (and what an open top keeps against its parapet: crates, stones, a rack; never the stair's turret, a stack or a flag's pole) */
    const FIXED = new Set(["spiral", "chimney", "grate", "trapdoor", "ladder", "stairs", "stairwell"]), meets = (a, b) => a.x < b.x + b.w - 0.02 && b.x < a.x + a.w - 0.02 && a.y < b.y + b.h - 0.02 && b.y < a.y + a.h - 0.02;
    for (const r of rooms.filter(r => OPEN_TOP.has(r.purpose))) for (const p of pieces.filter(p => !p.on && !p.part && !out0.has(p) && !FIXED.has(p.kind) && !/flagpole/.test(p.label ?? "") && inR(r, p.x + p.w / 2, p.y + p.h / 2))) {
      const dx = p.x - R.x < 0.3 && r.x === R.x ? -T : R.x + R.w - p.x - p.w < 0.3 && r.x + r.w === R.x + R.w ? T : 0, dy = p.y - R.y < 0.3 && r.y === R.y ? -T : R.y + R.h - p.y - p.h < 0.3 && r.y + r.h === R.y + R.h ? T : 0; if (!dx && !dy) continue;
      const at = { x: r3(p.x + dx), y: r3(p.y + dy), w: p.w, h: p.h }; if (pieces.some(q => q !== p && q.on !== p.id && !kindOf(q).flat && meets(at, q))) continue;
      for (const q of [...pieces.filter(q => q.on === p.id || q.part === p.id), ...lights.filter(l => l.fixture === p.id), p]) { q.x = r3(q.x + dx); q.y = r3(q.y + dy); } }
    const take = sqs => { for (const [x, y] of sqs) taken.add(k2(x, y)); };
    const add = (id, purpose, sqs, label, more = {}) => { added.push({ id: `ring-${id}`, purpose, zone: "wall", label, ...boxOf(sqs), floor: "stone", inWall: true, ring: true, ...more }); take(sqs); return added.at(-1); };
    /* an open top grows to the wall's outer face, its parapet there; its flag's pole with it */
    const tops = rooms.filter(r => OPEN_TOP.has(r.purpose));
    for (const r of tops) { const x0 = r.x === R.x ? O.x : r.x, y0 = r.y === R.y ? O.y : r.y, x1 = r.x + r.w === R.x + R.w ? O.x + O.w : r.x + r.w, y1 = r.y + r.h === R.y + R.h ? O.y + O.h : r.y + r.h;
      for (const p of pieces.filter(p => /flagpole/.test(p.label ?? "") && inR(r, p.x + p.w / 2, p.y + p.h / 2))) { p.x = r3(p.x + (p.x + p.w / 2 < r.x + r.w / 2 ? x0 - r.x : x1 - r.x - r.w)); p.y = r3(p.y + (p.y + p.h / 2 < r.y + r.h / 2 ? y0 - r.y : y1 - r.y - r.h)); }
      Object.assign(r, { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }); for (const p of pieces.filter(p => p.kind === "chimney" && !inR(R, p.x + p.w / 2, p.y + p.h / 2) && inR(r, p.x + p.w / 2, p.y + p.h / 2))) p.onWall = true; take(squaresOf(r).filter(([x, y]) => !inR(R, x, y))); }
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
    /* a garderobe against the wall goes into it where the wall is two squares or more thick: a doorway, and the seat round the turn */
    const winSqs = new Set(openings.filter(o => o.kind === "window" && !o.cut).flatMap(o => { const q = lineOf(o), d = sideOn(R, q); return d ? [-1, 0, 1].map(s => k2(...ringSq(R, d, q.t + s, 0))) : []; }));
    const hit = (q, [u, v]) => q.x < u + 0.98 && u + 0.02 < q.x + q.w && q.y < v + 0.98 && v + 0.02 < q.y + q.h;
    if (T > 1) for (const p of pieces.filter(p => p.kind === "garderobe")) { const x = Math.floor(p.x + p.w / 2), y = Math.floor(p.y + p.h / 2), ways = [];
      const room = rooms.find(r => inR(r, x, y)); if (!room) continue;
      for (const d of ["n", "w", "e", "s"]) { const ns = d === "n" || d === "s", t = ns ? x : y, own = String(ringSq(R, d, t, -1)) === `${x},${y}`;
        if (!own && !(d === "n" ? room.y === R.y : d === "w" ? room.x === R.x : d === "e" ? room.x + room.w === R.x + R.w : room.y + room.h === R.y + R.h)) continue;
        const span = room && (ns ? [room.x, room.x + room.w] : [room.y, room.y + room.h]), [a, b] = ns ? [R.x, R.w] : [R.y, R.h]; if (!span) continue;
        const busy = u => pieces.some(q => q !== p && !q.on && q.kind !== "pegs" && hit(q, ringSq(R, d, u, -1)));   /* (a hanging or a rail of pegs makes way for the closet's door) */
        const used = u => busy(u) || openings.some(o => { const q = lineOf(o); return sideOn(R, q) === d && q.t === u; });
        /* (where the door leaves the least bare wall in the room; at the seat's old place first, on another wall or further along only for a better drop) */
        for (const u of [t, ...Array.from({ length: span[1] - span[0] }, (_, i) => span[0] + i).filter(u => u !== t).sort((m, n) => Math.abs(m - t) - Math.abs(n - t))]) { const away = own ? Math.max(0, Math.abs(u - t) - 1) : 4 + Math.abs(u - t); if (u < span[0] || u >= span[1] || ((!own || u !== t) && busy(u))) continue;
          let run = 0, worst = 0; for (let k = span[0]; k < span[1]; k++) { run = k === u || used(k) ? 0 : run + 1; worst = Math.max(worst, run); }
          for (const s of [1, -1]) { const sqs = [ringSq(R, d, u, 0), ringSq(R, d, u + s, 0)]; if (u + s >= a && u + s < a + b && free(sqs) && !sqs.some(q => winSqs.has(k2(...q)))) ways.push({ d, t: u, s, sqs, worst: Math.max(worst, 3) + away + drop(d, u + s), foul: drop(d, u + s) >= 100 }); } } }
      /* (no clean drop anywhere: the room keeps a close stool instead) */
      if (ways.every(w => w.foul)) { Object.assign(p, { ...CLOSE_STOOL, x: r3(x + 0.1), y: r3(y + 0.1) }); continue; }
      const { d, t, s, sqs } = ways.sort((a, b) => a.worst - b.worst)[0], ns = d === "n" || d === "s", seat = sqs[1];
      for (const q of pieces.filter(q => q.kind === "pegs" && !q.on && hit(q, ringSq(R, d, t, -1)))) pieces.splice(pieces.indexOf(q), 1);
      /* (cloaks and gowns were hung by a garderobe: pegs on each wall of the room by the seat's old place that its moving left bare; a second bare stretch gets a hanging) */
      const Q = rooms.find(r => inR(r, x, y));
      for (const w of ["n", "s", "w", "e"]) { const h = w === "n" || w === "s"; if (!inR(Q, x, y) || (w === "n" ? y - Q.y : w === "s" ? Q.y + Q.h - 1 - y : w === "w" ? x - Q.x : Q.x + Q.w - 1 - x) > 1) continue;
        const l = lineAt(Q, w, 0), taken = k => (w === d && k === t) || openings.some(o => { const q = lineOf(o); return q.o === (h ? "h" : "v") && q.l === l && k >= q.t && k < q.t + q.n; }) || pieces.some(q => q !== p && !q.on && !kindOf(q).flat && hit(q, ringSq(Q, w, k, -1)));
        for (let hung = 0; hung < 3; hung++) {
          let run = [], best = []; for (let k = h ? Q.x : Q.y; k < (h ? Q.x + Q.w : Q.y + Q.h); k++) { run = taken(k) ? [] : [...run, k]; if (run.length > best.length) best = run; }
          if (best.length < 4) break;
          const m = (best[0] + best.at(-1) + 1) / 2, [ex, ey] = ringSq(Q, w, best[0], -1), L = 1.4, D = 0.2; pieces.push({ id: `${p.id}-pegs-${w}${hung || ""}`, kind: "pegs", label: hung ? "a hanging tapestry" : "a rail of wall pegs hung with cloaks and gowns by the garderobe", z: 5, color: "#4f5a3a", ...(p.bld != null ? { bld: p.bld } : {}),
          face: { n: "s", s: "n", w: "e", e: "w" }[w], ...(h ? { x: r3(m - L / 2), y: r3(w === "n" ? ey + 0.1 : ey + 0.9 - D), w: L, h: D } : { x: r3(w === "w" ? ex + 0.1 : ex + 0.9 - D), y: r3(m - L / 2), w: D, h: L }) }); } }
      add(`garderobe-${sqs[0].map((v, i) => v - [R.x, R.y][i]).join("_")}`, "garderobe", sqs, "the garderobe, a closet in the thickness of the wall");
      openings.push({ kind: "door", ...unit(ns ? "h" : "v", lineAt(R, d, 0), t), ...(f.walls.find(w => w.bld != null) ? { bld: f.walls.find(w => w.bld != null).bld } : {}), label: "the door of the garderobe", cut: true });
      Object.assign(p, { x: seat[0] + 0.1, y: seat[1] + 0.1, w: 0.8, h: 0.8, z: 3, keep: true, label: "a garderobe: a stone seat with a wooden lid over a chute through the wall", face: ns ? (s > 0 ? "w" : "e") : (s > 0 ? "n" : "s") }); }
    mendBare({ ...f, openings }, rooms, pieces);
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
    /* (0.16.0, Fable review 71: under the ground, what the rooms leave inside the footings is their stone too, not a dark gap) */
    if (under && rooms.length) rest.push(...squaresOf(R).filter(([x, y]) => !rooms.some(r => inR(r, x, y))).map(p => k2(...p)));
    for (const q of [...lone, ...decompose(rest)]) added.push({ id: `ring-${q.x - R.x}_${q.y - R.y}`, purpose: "wallstone", zone: "wall", solid: true, ring: true, label: under ? `the foundation of ${the}'s wall, solid stone` : `the thickness of ${the}'s wall cut through: solid masonry, dressed faces and a rubble core`, ...q, floor: "walltop" });
    /* the wall lines: those inside the box as they were, but for the box's own outline; the ring's from the rooms either side */
    const outline = w => { const q = lineOf(w); return !!sideOn(R, q); }, bld = f.walls.find(w => w.bld != null)?.bld, open = new Set(openEdges[f.id] ?? []);
    const all = [...rooms, ...added], at = new Map(); for (const r of all) for (const [x, y] of squaresOf(r)) if (!at.has(k2(x, y)) || r.ring) at.set(k2(x, y), r);
    const edgeKind = (A, B) => { if (!A && !B) return null; if (A === B || (A?.solid && B?.solid)) return null; if (A?.purpose === "gate" && B?.purpose === "gate") return null;
      const oa = A && OPEN_TOP.has(A.purpose), ob = B && OPEN_TOP.has(B.purpose); if (oa && ob) return null; if ((oa && !B) || (ob && !A)) return "parapet"; return "outer"; };
    const edges = [];
    for (const o of ["h", "v"]) { const [l0, l1, t0, t1] = o === "h" ? [O.y, O.y + O.h, O.x, O.x + O.w] : [O.x, O.x + O.w, O.y, O.y + O.h];
      for (let l = l0; l <= l1; l++) for (let t = t0; t < t1; t++) { const [p, q] = o === "h" ? [[t, l - 1], [t, l]] : [[l - 1, t], [l, t]]; if ((!inR(O, ...p) || inR(R, ...p)) && (!inR(O, ...q) || inR(R, ...q))) continue;   /* (no ring square on either side) */
        const inO = s => (inR(O, ...s) ? at.get(k2(...s)) : null), kind = edgeKind(inO(p), inO(q)); if (!kind || open.has(`${o}|${l}|${t}`)) continue;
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
/** Timber posts in a part laid out but not yet furnished, in every roofed room whose short side is over 6 (a vault carries itself, an open top has
    nothing over it): a row along the room, each post on a crossing of the grid, so it takes no square, and each standing on a post, a wall or
    solid stone on every level below. The rows of all its rooms are picked together, so the fewest posts carry them all; the furnishing then
    goes round them. `skip(room)` leaves a room out; `back` (a stable: the side its stalls stand along) keeps the row three squares or more off
    that wall, clear of the horses' heels. Adds the pieces to `sh.floors`; in place. Returns how many. */
export function setPosts(sh, { spans = CLEAR_SPAN, skip = () => false, two = () => false, back = null, label = "a stout oak post on a stone pad, holding up the beams" } = {}) {
  const floors = [...sh.floors].sort((a, b) => (a.elev ?? 0) - (b.elev ?? 0)), H = POST / 2;
  const near = (x, y, r, m) => x > r.x - m && x < r.x + r.w + m && y > r.y - m && y < r.y + r.h + m;
  const onWall = floors.map(f => (x, y) => f.rooms.some(r => r.solid && near(x, y, r, 0)) || f.walls.some(w => near(x, y, { x: Math.min(w.a[0], w.b[0]), y: Math.min(w.a[1], w.b[1]), w: Math.abs(w.a[0] - w.b[0]), h: Math.abs(w.a[1] - w.b[1]) }, E)));
  /* (under a post where no cellar room is dug there is only ground, solid stone once the ring is set: it stands on that) */
  const undug = (f, x, y) => (f.elev ?? 0) < 0 && !f.rooms.some(r => near(x, y, r, E));
  /* the squares inside each door and at a flight's ends: a post at their corner is a last choice */
  const kept = floors.map(f => [...f.openings.filter(o => o.kind === "door" || o.kind === "gap").flatMap(o => { const q = lineOf(o); return [q.o === "h" ? { x: q.t, y: q.l - 1, w: q.n, h: 2 } : { x: q.l - 1, y: q.t, w: 2, h: q.n }]; }),
    ...f.pieces.filter(p => ["stairs", "stairwell", "spiral", "ladder"].includes(p.kind)).map(p => { const long = ["stairs", "stairwell"].includes(p.kind) && p.w !== p.h, i = long && p.h > p.w ? 0 : 1, j = long && p.w > p.h ? 0 : 1;   /* (a flight's ends, a spiral all round) */
      return { x: Math.floor(p.x + E) - i, y: Math.floor(p.y + E) - j, w: Math.ceil(p.w) + 2 * i, h: Math.ceil(p.h) + 2 * j }; })]);
  /* (never at the corner of a door's own square: it would stand in the door) */
  const inWay = (f, x, y) => f.pieces.some(p => !p.on && !kindOf(p).hung && near(x, y, p, H + 0.02)) || f.openings.some(o => { if (o.kind !== "door") return false; const q = lineOf(o); return near(x, y, q.o === "h" ? { x: q.t, y: q.l - 1, w: q.n, h: 2 } : { x: q.l - 1, y: q.t, w: 2, h: q.n }, E); });
  const rooms = floors.flatMap((f, i) => f.rooms.filter(r => !r.solid && !r.inWall && !OPEN_TOP.has(r.purpose) && !skip(r, f) && Math.min(r.w, r.h) > spans).map(r => ({ f, i, r })));
  if (!rooms.length) return 0;
  const options = rooms.map(({ f, i, r }) => {
    const wide = r.w <= r.h, S = Math.min(r.w, r.h), L = Math.max(r.w, r.h), least = [r.w, r.h].every(v => v >= 7 && v <= 9) ? 2 : 3, at = (c, t) => (wide ? [r.x + c, r.y + t] : [r.x + t, r.y + c]);
    const facing = new Set(); { const ds = f.openings.filter(o => o.kind === "door" || o.kind === "gap").map(o => ({ q: lineOf(o), s: sideOn(r, lineOf(o)) })).filter(d => d.s);
      for (const a of ds) for (const b of ds) if (a.s + b.s === "ns" || a.s + b.s === "we") { const lo = Math.max(a.q.t, b.q.t), hi = Math.min(a.q.t + a.q.n, b.q.t + b.q.n); if (hi > lo) for (let t = lo; t <= hi; t++) facing.add(`${a.s + b.s === "ns" ? "x" : "y"}${t}`); } }
    const tries = [];
    /* one row, or two where the room is over two spans across */
    const lines = []; for (let c = 1; c < S; c++) if (S <= 2 * spans && !two(r)) { if (S > 3 && (c < 2 || S - c < 2)) continue;   /* (Fable review 73: a post a step off a wall holds nothing) */ if (c <= spans && S - c <= spans) lines.push([c]); } else for (let c2 = c + 2; c2 < S; c2++) if ((!two(r) || c >= 3) && c <= spans && c2 - c <= spans && S - c2 <= spans) lines.push([c, c2]);
    const off = c => { const far = wide ? back === "e" : back === "s", mine = back && (wide ? "we" : "ns").includes(back); return !mine || (far ? S - c : c) >= 3; };
    for (const cs of lines.filter(cs => cs.every(off))) for (const row of rowsFor(L, least)) {
      let ok = true, cost = cs.reduce((m, c, j) => m + Math.abs(c - (j + 1) * S / (cs.length + 1)) * 0.6, 0) + row.reduce((m, t, j) => m + Math.abs(t - (j + 1) * L / (row.length + 1)) * 0.2, 0) + row.filter((t, j) => j && t - row[j - 1] < 3).length * 0.5 /* (a whole bay between two posts takes a table) */; const posts = new Set();
      for (const [x, y] of cs.flatMap(c => row.map(t => at(c, t)))) { if (facing.has(`x${x}`) || facing.has(`y${y}`)) { ok = false; break; }
        for (let j = i; j >= 0; j--) { if (!floors[j].rooms.length) continue; if (j < i && (onWall[j](x, y) || undug(floors[j], x, y))) break; if (inWay(floors[j], x, y)) { ok = false; break; } posts.add(`${j}|${x}|${y}`); }
        if (!ok) break; }
      if (ok) tries.push({ cost, posts }); }
    if (!tries.length) throw new Error(`No row of posts stands clear in ${r.label}; try another layout number.`);
    return tries.sort((a, b) => a.cost + a.posts.size - b.cost - b.posts.size).slice(0, 40); });
  /* the cheapest set of rows together: a post for each crossing, more for one at a door or a stair */
  const price = k => { const [j, x, y] = k.split("|").map(Number); return 1.5 + (kept[j].some(q => near(x, y, q, E)) ? 3 : 0); };
  /* (Fable review 71: two rows a square apart read as a thicket: every two posts of a level stand two squares apart or more) */
  const at3 = new Map(), parts3 = k => at3.get(k) ?? at3.set(k, k.split("|").map(Number)).get(k), crowds = (k, set) => { const [j, x, y] = parts3(k); for (const q of set) { const [i, u, v] = parts3(q); if (i === j && Math.hypot(u - x, v - y) < 1.9) return true; } return false; };
  /* (Fable review 77: the posts that carry an upper room's row down through a room stood staggered in it, like stumps: every line of posts in one
     room past what its width wants costs) */
  const all = floors.map(f => f.rooms.filter(r => !r.solid && !r.inWall)), strays = set => { const by = new Map(); for (const k of set) { const [j, x, y] = parts3(k), i = all[j].findIndex(r => near(x, y, r, -E)); if (i < 0) continue; const q = `${j}|${i}`; (by.get(q) ?? by.set(q, []).get(q)).push([x, y]); }
    let c = 0; for (const [q, ps] of by) { const [j, i] = q.split("|").map(Number), r = all[j][i], n = Math.min(new Set(ps.map(p => p[0])).size, new Set(ps.map(p => p[1])).size); c += 2 * Math.max(0, n - (Math.min(r.w, r.h) > 2 * spans ? 2 : 1)); } return c; };
  let best = null; const go = (n, set, cost) => { if (best && cost >= best.cost) return; if (n === options.length) { const c = cost + strays(set); if (!best || c < best.cost) best = { set, cost: c }; return; }
    for (const o of options[n]) { const more = [...o.posts].filter(k => !set.has(k)); if (more.some(k => crowds(k, set))) continue; go(n + 1, new Set([...set, ...more]), cost + o.cost + more.reduce((a, k) => a + price(k), 0)); } };
  go(0, new Set(), 0);
  if (!best) throw new Error("No set of posts stands clear of one another; try another layout number.");
  for (const [n, k] of [...best.set].entries()) { const [j, x, y] = k.split("|").map(Number); floors[j].pieces.push({ id: `${floors[j].id}-post-${n + 1}`, kind: "pillar", bears: true, post: true, label, x: r3(x - H), y: r3(y - H), w: POST, h: POST, z: 10, color: "#6f4a2a", keep: true }); }
  return best.set.size;
}

/** Everything of a place moved by d squares both ways, names as they were. */
function moved(sh, d) {
  const pt = p => [r3(p[0] + d), r3(p[1] + d)], q = r => ({ ...r, x: r3(r.x + d), y: r3(r.y + d) });
  return { ...sh, stairs: (sh.stairs ?? []).map(q), floors: sh.floors.map(f => ({ ...f, rooms: f.rooms.map(q), walls: f.walls.map(w => ({ ...w, a: pt(w.a), b: pt(w.b) })), openings: f.openings.map(o => ({ ...o, a: pt(o.a), b: pt(o.b) })), pieces: f.pieces.map(q), lights: (f.lights ?? []).map(q) })) };
}
/** A lone guard tower, furnished, inside its solid ring: the map grows by the ring, the path starts at the door's new place in its outer face. */
export function ringTower(place, T = WALLS.tower) {
  const g = place.floors.find(f => (f.elev ?? 0) === 0), R = boxOf(g.rooms.flatMap(squaresOf));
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
  /* where it can fall: first two or three squares wide with stone each side and both its faces clear, then burying what stands there, then one square */
  /* (Fable review 77: never within two squares of the way in, where the pier between would not stand and nobody gains a way in) */
  const ways = f.openings.filter(o => (o.kind === "door" || o.front) && sideOn(O, lineOf(o))).map(o => ({ o, q: lineOf(o), s: sideOn(O, lineOf(o)) })), byDoor = (d, t, n) => ways.some(w => w.s === d && t < w.q.t + w.q.n + 2 && w.q.t < t + n + 2);
  const spotsOf = (lo, bury) => { const out = []; for (const d of ["n", "s", "w", "e"]) for (let n = Math.max(lo, 1); n <= (lo > 1 ? F.wide[1] : 1); n++) { const [a, L] = d === "n" || d === "s" ? [R.x, R.w] : [R.y, R.h];
    for (let t = a + 1; t + n < a + L; t++) { if (byDoor(d, t, n)) continue; const run = Array.from({ length: n }, (_, i) => t + i), sqs = run.flatMap(u => Array.from({ length: T }, (_, i) => ringSq(R, d, u, i))), ends = [t - 1, t + n].flatMap(u => Array.from({ length: T }, (_, i) => ringSq(R, d, u, i)));
      const inn = run.map(u => ringSq(R, d, u, -1)), face = run.map(u => ringSq(R, d, u, T)), full = [...inn, ...face];
      if (![...sqs, ...ends].every(s => solid(...s)) || sqs.some(s => held.has(k2(...s)) || onSq(...s)) || full.some(s => (bury ? fixed(...s) : onSq(...s)))) continue;
      if (new Set(inn.map(s => f.rooms.findIndex(r => inR(r, ...s)))).size === 1) out.push({ d, t, n, sqs, full }); } } return out; };
  /* (each next choice only while the wall has fallen in fewer places than it should) */
  const got = []; for (const a of [[F.wide[0]], [F.wide[0], true], [1], [1, true]]) { const spots = got.length < F.n ? spotsOf(...a) : []; while (got.length < F.n) { const left = spots.filter(s => !got.some(g => g.d === s.d && s.t < g.t + g.n + 2 && g.t < s.t + s.n + 2)); if (!left.length) break;
    /* (on a side of its own, and not straight across from another: twins on one row read as doorways) */
    const fresh = left.filter(s => !got.some(g => g.d === s.d)), sides = fresh.length ? fresh : left, odd = sides.filter(s => !got.some(g => "ns".includes(g.d) === "ns".includes(s.d) && s.t < g.t + g.n && g.t < s.t + s.n)), from = odd.length ? odd : sides; got.push(from[Math.floor(rand() * from.length)]); } }
  if (!got.length) throw new Error("No stretch of this tower's wall can fall clear; try another layout number.");
  f.pieces = f.pieces.filter(p => !(stands(p) || p.kind === "rubble") || !got.some(g => g.full.some(q => over(p, ...q))));
  const down = new Set(got.flatMap(g => g.sqs.map(s => k2(...s)))), loose = f.rooms.filter(r => r.solid && !squaresOf(r).some(s => held.has(k2(...s)))), proto = loose[0];
  f.rooms = [...f.rooms.filter(r => !loose.includes(r)), ...decompose(loose.flatMap(squaresOf).map(s => k2(...s)).filter(k => !down.has(k))).map(q => ({ ...proto, ...q, id: `ring-${q.x - R.x}_${q.y - R.y}` }))];
  for (const [i, g] of got.entries()) { const b = boxOf(g.sqs), ns = g.d === "n" || g.d === "s", say = "a breach in the tower's wall, its stones fallen to the footing";
    f.rooms.push({ id: `ring-breach-${i + 1}`, purpose: "wallpass", zone: "wall", label: "a breach broken through the tower's wall to the footing, heaped with fallen stone", ...b, floor: "earth", inWall: true, ring: true, breach: true, cover: "open", span: 6, cls: proto.cls });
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
