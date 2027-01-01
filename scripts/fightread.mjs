/* The fight read (0.17.0, RP-F): what a built place allows in a fight, level by level and room by room, for the GM and for other modules. Pure: no
   Foundry globals. It reads the model and moves nothing. docs/features/fight.md, "The fight read", says what each part means, which of it is
   Pathfinder's rule and which the GM's ruling, and what is only this module's reading.
   A creature's size is by whole squares: 1 Medium, 2 Large, 3 Huge, 4 Gargantuan. Its height is not looked at (the level's `height` is told). */
import { fightSummary, fightOf, slowRects } from "./fight.mjs";
import { campRead, campFightWords } from "./camp.mjs";
import { kindOf, burns, opensDown } from "./catalog.mjs";
import { lightNow } from "./clock.mjs";
import { useZones, SQ_FT } from "./place.mjs";
import { E, runOf, barriers, crossesWall, levelOf, eitherSide, spaceAt, seesAll } from "./fightgrid.mjs";

export const SIZES = ["none", "Medium", "Large", "Huge", "Gargantuan"];
const sizeOf = n => SIZES[Math.max(0, Math.min(4, Math.floor(n + E)))];
/** What each part of the read leans on: a rule with its page on Archives of Nethys (read 2026-12-23), or the GM's ruling where Pathfinder has none. */
export const BASIS = {
  size: { basis: "rule", page: "Rules 2359", said: "Large is 2 by 2 squares, Huge 3 by 3, Gargantuan 4 by 4 or more. No rule says what happens in a way narrower than that: the GM's call." },
  fall: { basis: "rule", page: "Rules 2352", said: "a fall of more than 5 feet deals half its distance in bludgeoning damage and lands you prone; deep water counts for up to 20 feet less." },
  current: { basis: "rule", page: "Rules 2771", said: "swimming against a current is difficult or greater difficult terrain, and it carries you along at the end of your turn. How fast is the GM's to say." },
  fire: { basis: "ruling", page: "Rules 2368 and 2769", said: "Pathfinder has hazardous terrain and a table of environmental damage, but no number for a hearth or a brazier: the GM sets it. Many are banked or out late at night (`later`)." },
  handy: { basis: "ruling", page: null, said: "Pathfinder has no rule for tipping a table, rolling a barrel, barring a door or ringing a bell: the GM says what it takes and what it does." },
  stairs: { basis: "rule", page: "Rules 2805", said: "stairs are difficult terrain going up." },
  bars: { basis: "rule", page: "Rules 2382", said: "a portcullis does not block line of effect: attacks and spells pass. A barred door is read the same way." },
  light: { basis: "rule", page: "Rules 2401 to 2419", said: "in dim light a creature is concealed, and in darkness hidden, from anyone without the sight for it." }
};
/** The two hours of night the light is told for: a household still up, and one abed (clock.mjs), at a mild time of year. */
export const NIGHTS = { evening: { hour: 20.5, dark: 0.95, warmth: 0.5 }, night: { hour: 1, dark: 0.95, warmth: 0.5 } };

/* a room this big in clear squares is asked whether one spot sees all of it */
const WIDE = 36;
const WAYS = new Set(["door", "gap", "portcullis", "stub"]);
/* the rooms in a wall's thickness that only lead through it, and those that are a recess off a room */
const THROUGH = new Set(["wallpass", "lobby"]), RECESS = new Set(["embrasure", "garderobe", "murderhole"]);
const openNow = o => o.kind === "gap" || o.kind === "stub" || !!o.open;
const lets = o => openNow(o) || o.kind === "portcullis" || !!o.bars;   /* sight and arrows pass */
const usable = w => !w.locked && !w.down;
const sameWay = o => (o.pair ? `pair ${o.pair}` : null);
const at = (L, x, y) => (x < 0 || y < 0 || x >= L.cols || y >= L.rows ? -1 : Math.floor(y) * L.cols + Math.floor(x));
const idOf = s => s.id ?? s.room?.id ?? (s.ward ? `ward ${s.cells[0]}` : "room");
/* a room's name without the words its photograph needed */
const named = label => String(label ?? "the room").split(/[,:]/)[0].trim();
const called = f => (f?.name ? `the ${named(f.name).replace(/^the /i, "").toLowerCase()}` : "the next floor");
const under = f => f.outside === "rock" || f.outside === "earth";
const whole = f => ({ ...f, rooms: f.rooms ?? [], walls: f.walls ?? [], openings: f.openings ?? [], pieces: f.pieces ?? [], lights: f.lights ?? [] });

/* every side of a square with another space beyond it: "k|i|at|t" to the opening in it, or null where a wall stands; a side not in it is bare */
function sides(f) {
  const out = new Map(), put = (s, v, over) => { const r = runOf(s); for (let t = Math.floor(r.lo + E); t < r.hi - E; t++) if (t + 0.5 > r.lo && t + 0.5 < r.hi) { const k = `${r.i}|${r.at}|${t}`; if (over || !out.has(k)) out.set(k, v); } };
  for (const w of f.walls) put(w, null, true);
  for (const o of f.openings) if (!WAYS.has(o.kind)) put(o, null, true);
  for (const o of f.openings) if (WAYS.has(o.kind)) put(o, o, true);
  return out;
}

/* what a way is, in words */
function whatOf(o, wide) {
  if (!o) return "open side";
  if (o.kind === "stub") return "low broken wall"; if (/\bbreach\b/.test(o.label ?? "")) return "breach";
  if (o.kind === "portcullis") return o.yett ? "iron grille" : "portcullis";
  if (o.kind === "gap") return o.was === "door" ? (wide > 1 ? "empty gateway" : "empty doorway") : o.arch ? "archway" : "open way";
  if (o.bars) return "barred door";
  return o.leaf ? "gate" : wide > 1 ? "double door" : "door";
}

/* a spiral's own turret on an open roof stands up like a tall piece; a well's or a hatch's hole gives nobody cover */
const turret = p => p.kind === "spiral" && /\bturret\b/.test(p.label ?? ""), opensHole = p => kindOf(p).hazard === "fall";
/* the squares a stair, its well or an open trapdoor takes are nobody's to stand and fight on, whatever the furnishing counts them as (its count, and
   the guard's, is "clear of furniture") */
function withoutStairs(L) {
  const { cols } = L, on = L.f.pieces.filter(p => ["stairs", "stairwell", "spiral"].includes(p.kind) || (p.kind === "trapdoor" && opensDown(p))), clear = L.clear.slice();
  for (const p of on) for (let y = Math.floor(p.y + E); y < p.y + p.h - E; y++) for (let x = Math.floor(p.x + E); x < p.x + p.w - E; x++) if (x + 0.5 > p.x && x + 0.5 < p.x + p.w && y + 0.5 > p.y && y + 0.5 < p.y + p.h) clear[y * cols + x] = 0;
  return { ...L, clear, tall: [...L.tall, ...on.filter(turret).map(p => ({ x: p.x, y: p.y, w: p.w, h: p.h }))], spaces: L.spaces.map(s => ({ ...s, clear: s.clear.filter(k => clear[k]) })) };
}

/* one place drawn as several rooms (a wall walk's sides and corners, a gate passage's lengths) is one space: neighbours of one name with nothing shut between */
function merged(L, S) {
  const root = L.spaces.map((_, i) => i), find = i => { while (root[i] !== i) i = root[i]; return i; }, { cols, rows } = L;
  const look = (k, n, i, line, t) => { const a = L.of[k], b = L.of[n]; if (a < 0 || b < 0 || a === b || !L.spaces[a].room || !L.spaces[a].label || L.spaces[a].label !== L.spaces[b].label) return; const side = S.get(`${i}|${line}|${t}`); if (side === undefined || (side && openNow(side))) root[find(Math.max(a, b))] = find(Math.min(a, b)); };
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const k = y * cols + x; if (x + 1 < cols) look(k, k + 1, 1, x + 1, y); if (y + 1 < rows) look(k, k + cols, 0, y + 1, x); }
  const order = [...new Set(root.map((_, i) => find(i)))], to = root.map((_, i) => order.indexOf(find(i)));
  const spaces = order.map(i => { const mine = L.spaces.filter((_, j) => find(j) === i); return mine.length === 1 ? mine[0] : { ...L.spaces[i], many: mine.map(s => s.room), cells: mine.flatMap(s => s.cells), clear: mine.flatMap(s => s.clear) }; });
  /* two rooms of one id (a medium castle's pantry and buttery, 0.16.0) are told apart, or one would take the other's place */
  const ids = new Map(); for (const s of spaces) { if (!s.room) continue; const n = (ids.get(s.room.id) ?? 0) + 1; ids.set(s.room.id, n); if (n > 1) s.id = `${s.room.id}-${n}`; }
  return { ...L, spaces, of: L.of.map(v => (v < 0 ? v : to[v])) };
}
/* the box round a space, in squares */
function boxOf(L, s) {
  if (s.room && !s.many) return { x: s.room.x, y: s.room.y, w: s.room.w, h: s.room.h };
  const xs = s.cells.map(k => k % L.cols), ys = s.cells.map(k => Math.floor(k / L.cols)), x = Math.min(...xs), y = Math.min(...ys); return { x, y, w: Math.max(...xs) - x + 1, h: Math.max(...ys) - y + 1 };
}

/* the ways between two spaces of a level that touch: [{ a, b, wide, what, ... }]; -1 is the ground outside, and nothing where there is none */
function touching(L, f, S) {
  const by = new Map(), ground = f.outside === "yard", { cols, rows } = L;
  const look = (k, x, y, i) => { const a = L.of[k], b = x < cols && y < rows ? L.of[y * cols + x] : -1; if (a === b) return;
    const other = x < cols && y < rows ? y * cols + x : -1; if (L.solid[k] || (other >= 0 && L.solid[other])) return;
    const line = i ? x : y, t = i ? y : x, side = S.get(`${i}|${line}|${t}`); if (side === null) return;
    if ((a < 0 || b < 0) && !ground) return;   /* (no floor made has an edge to fall off: a bare side up there is a stair's) */
    const lo = Math.min(a, b), hi = Math.max(a, b), key = `${lo} ${hi} ${side ? sameWay(side) ?? `o${f.openings.indexOf(side)}` : `bare ${i}|${line}`}`;
    if (!by.has(key)) by.set(key, { a: lo, b: hi, o: side ?? null, i, line, ts: [] }); by.get(key).ts.push(t); };
  /* each square's east and south side, and the map's west and north edge */
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const k = y * cols + x; if (x + 1 < cols) look(k, x + 1, y, 1); if (y + 1 < rows) look(k, x, y + 1, 0); }
  const ways = [];
  for (const w of by.values()) { const ts = [...w.ts].sort((p, q) => p - q), runs = []; for (const t of ts) { const r = runs.at(-1); if (r && t === r[1]) r[1]++; else runs.push([t, t + 1]); }
    /* an opening's pair is one way, told by its widest run; bare sides are one way a run */
    const each = w.o ? [runs.reduce((m, r) => (r[1] - r[0] > m[1] - m[0] ? r : m))] : runs;
    for (const [lo, hi] of each) { const o = w.o, wide = hi - lo, m = (lo + hi) / 2; ways.push({ a: w.a, b: w.b, wide, what: whatOf(o, wide), at: w.i ? [w.line, m] : [m, w.line], ...(o?.label ? { label: o.label } : {}), open: !o || openNow(o), sees: !o || lets(o),
      ...(o?.locked ? { locked: true } : {}), ...(o?.kind === "portcullis" && !o.open ? { down: true } : {}), ...(o && !openNow(o) && (o.bars || o.kind === "portcullis") ? { bars: true } : {}), ...(o?.front ? { front: true } : {}), ...(o && !o.was && (o.kind === "gap" || o.kind === "stub") ? { run: [w.i, w.line, lo, hi] } : {}) }); } }
  /* a hole in a wall drawn square by square is one way, as wide as it is */
  ways.sort((p, q) => (p.run && q.run ? p.run[2] - q.run[2] : 0)); const one = [];
  for (const w of ways) { const m = w.run && one.find(q => q.run && q.a === w.a && q.b === w.b && q.what === w.what && q.run[0] === w.run[0] && q.run[1] === w.run[1] && q.run[3] === w.run[2]); if (!m) { one.push(w); continue; }
    m.run[3] = w.run[3]; m.wide = m.run[3] - m.run[2]; const mid = (m.run[2] + m.run[3]) / 2; m.at = m.run[0] ? [m.run[1], mid] : [mid, m.run[1]]; }
  return one.map(({ run, ...w }) => w);
}

/* the side of the biggest square block of these squares of a space, up to 4: of its clear squares, the most it holds; of all of them, the most that passes */
function blockOf(L, s, cells, segs) {
  const mine = new Set(cells); let best = cells.length ? 1 : 0;
  const step = (k, n) => !(s.ward || s.many) || !crossesWall([k % L.cols + 0.5, Math.floor(k / L.cols) + 0.5], [n % L.cols + 0.5, Math.floor(n / L.cols) + 0.5], segs);
  for (const k of cells) for (let n = best + 1; n <= 4; n++) { let ok = k % L.cols + n <= L.cols;
    for (let y = 0; ok && y < n; y++) for (let x = 0; ok && x < n; x++) { const c = k + y * L.cols + x; ok = mine.has(c) && (!x || step(c - 1, c)) && (!y || step(c - L.cols, c)); }
    if (!ok) break; best = n; }
  return best;
}

/* each square's light with these lights burning: 2 bright, 1 dim. Walls, shut doors and windows' walls as Foundry's: a window lets light through */
function lightOn(L, f, now, lived) {
  const out = new Uint8Array(L.cols * L.rows), segs = barriers(f, o => o.kind === "window" || lets(o));
  for (const l of f.lights) { const n = lightNow(f, l, now, { lived }); if (!n.on) continue; const far = Math.max(n.bright, n.dim) / SQ_FT, near = n.bright / SQ_FT;
    const mine = segs.filter(s => (s.i ? Math.abs(s.at - l.x) < far && s.lo < l.y + far && s.hi > l.y - far : Math.abs(s.at - l.y) < far && s.lo < l.x + far && s.hi > l.x - far));
    for (let y = Math.max(0, Math.floor(l.y - far)); y < Math.min(L.rows, l.y + far); y++) for (let x = Math.max(0, Math.floor(l.x - far)); x < Math.min(L.cols, l.x + far); x++) {
      const k = y * L.cols + x, d = Math.hypot(x + 0.5 - l.x, y + 0.5 - l.y), v = d <= near + E ? 2 : d <= far + E ? 1 : 0; if (v <= out[k] || crossesWall([l.x, l.y], [x + 0.5, y + 0.5], mine)) continue; out[k] = v; } }
  return out;
}
/* a room's light: its squares by bright, dim and dark, and the word for most of it */
function lightOf(map, cells) {
  const n = [0, 0, 0]; for (const k of cells) n[map[k]]++; const [dark, dim, bright] = n, all = cells.length || 1;
  const word = !dark && !dim ? "bright" : !dark && !bright ? "dim" : !dim && !bright ? "dark" : bright / all >= 0.5 ? "mostly bright" : dark / all > 0.5 ? "mostly dark" : dim / all > 0.5 ? "mostly dim" : "part bright, part dim, part dark";
  return { word, bright, dim, dark };
}

/* the rooms' names on a level; two of one name are told apart by the side of the map they lie on */
function sided(L, places) {
  const names = L.spaces.map(s => named(s.label)), by = new Map(); for (const i of places) { if (!by.has(names[i])) by.set(names[i], []); by.get(names[i]).push(i); }
  for (const [n, same] of by) { if (same.length < 2) continue; const mid = same.map(i => { const c = L.spaces[i].cells; return [c.reduce((m, k) => m + k % L.cols, 0) / c.length, c.reduce((m, k) => m + Math.floor(k / L.cols), 0) / c.length]; }), cx = mid.reduce((m, p) => m + p[0], 0) / mid.length, cy = mid.reduce((m, p) => m + p[1], 0) / mid.length, used = new Map();
    same.forEach((i, j) => { const [dx, dy] = [mid[j][0] - cx, mid[j][1] - cy], big = Math.max(Math.abs(dx), Math.abs(dy)) * 0.4, side = `${dy < -big ? "north" : dy > big ? "south" : ""}${dx < -big ? " west" : dx > big ? " east" : ""}`.trim().replace(" ", "-") || "middle", k = (used.get(side) ?? 0) + 1; used.set(side, k); names[i] = `${n} (${side}${k > 1 ? ` ${k}` : ""})`; }); }
  return names;
}

/* what a piece can do to somebody, by its state; null for nothing. `below`: the floor under this one */
function hazardOf(place, f, p, below) {
  if (p.kind === "stairwell" && /rail\w* broken/.test(p.label ?? "")) return { kind: "fall", id: p.id, piece: p.kind, what: "the open stairwell, its railing broken", ...(below ? { feet: (f.elev ?? 0) - (below.elev ?? 0) } : {}) };
  const h = kindOf(p).hazard; if (!h || h === "none") return null; const lived = place.lived !== false, say = { kind: h, id: p.id, piece: p.kind, what: p.label ?? p.kind };
  if (h === "fire") { const light = f.lights.find(l => l.fixture === p.id); return burns(p, !lived) && light?.kind !== "candle" && !/candle/.test(p.label ?? "") ? { ...say, ...(/cold .*flame/.test(p.label ?? "") ? { cold: true } : {}) } : null; }
  if (h === "fall") return !opensDown(p) ? null : p.kind === "trapdoor" ? { ...say, ...(below ? { feet: (f.elev ?? 0) - (below.elev ?? 0) } : {}) } : say;   /* (a well's depth isn't in the model) */
  return lived ? say : null;   /* a silted channel stands still */
}
/* what a piece is good for, if it is still good for it */
function handyOf(place, p, near) {
  const say = kindOf(p).handy; if (!say || say === "none") return null; const lived = place.lived !== false;
  if (p.kind === "cauldron" && !(burns(p, !lived) && near.some(q => q.kind === "grate"))) return null;
  /* (a kind stands for more than its name: a mash tun is no barrel to roll, nor a bench or a stone slab a table to tip) */
  if ((p.kind === "winch" && !lived) || /\bcracked\b/.test(p.label ?? "")) return null;
  if (p.kind === "barrel" && (!lived || !/\b(barrel|cask|keg)\b/.test(p.label ?? "barrel"))) return null;
  if (p.kind === "table" && !/^(?!.*\b(stone|marble|slab|broken|collapsed)\b).*\btable\b/.test(p.label ?? "table")) return null;
  return say;
}

/** One level's fight read: `fightSummary`'s counts and what stands in the walls, with `rooms`, `joins`, `outside` and `height` added. */
function readLevel(place, f, floors) {
  const S = sides(f), L = merged(withoutStairs(levelOf(place, f)), S), ways = touching(L, f, S), all = barriers(f, () => false), within = barriers(f, openNow), lived = place.lived !== false;
  /* a spiral stair's own shaft is part of the stair: walked through like a passage in the wall */
  const shaft = new Set(f.pieces.filter(p => p.kind === "spiral").map(p => at(L, p.x + p.w / 2, p.y + p.h / 2)).filter(k => k >= 0 && L.of[k] >= 0 && L.spaces[L.of[k]].cells.length <= 9).map(k => L.of[k]));
  /* and a passage in the wall that leads nowhere is a recess (the niche a keep's well stands in) */
  const blind = new Set(L.spaces.map((_, i) => i).filter(i => !shaft.has(i) && L.spaces[i].room?.inWall && THROUGH.has(L.spaces[i].room.purpose) && new Set(ways.filter(w => w.a === i || w.b === i).map(w => (w.a === i ? w.b : w.a))).size < 2 && !(place.stairs ?? []).some(st => [st.lower, st.upper].includes(f.id) && L.spaces[i].cells.some(k => k % L.cols + 1 > st.x - 0.6 && k % L.cols < st.x + st.w + 0.6 && Math.floor(k / L.cols) + 1 > st.y - 0.6 && Math.floor(k / L.cols) < st.y + st.h + 0.6))));
  const kindAt = i => (i < 0 ? null : L.spaces[i].room?.purpose), through = i => shaft.has(i) || (i >= 0 && !blind.has(i) && !!L.spaces[i].room?.inWall && THROUGH.has(kindAt(i))), recess = i => i >= 0 && !!L.spaces[i].room?.inWall && (RECESS.has(kindAt(i)) || blind.has(i));
  const spaceOf = (x, y) => { const k = at(L, x, y); return k < 0 ? -1 : L.of[k]; }, name = i => (i < 0 ? "outside" : names[i]);
  const names = sided(L, L.spaces.map((_, i) => i).filter(i => !through(i) && !recess(i)));
  const lower = p => [...floors].filter(g => (g.elev ?? 0) < (f.elev ?? 0) && g.rooms.some(r => !r.solid && p.x + p.w / 2 > r.x && p.x + p.w / 2 < r.x + r.w && p.y + p.h / 2 > r.y && p.y + p.h / 2 < r.y + r.h)).sort((a, b) => (b.elev ?? 0) - (a.elev ?? 0))[0] ?? null;
  /* a ladder and the trapdoor over it are one way, by the trapdoor's own name from either end */
  const near = (p, q) => Math.abs(q.x + q.w / 2 - p.x - p.w / 2) < 1.5 && Math.abs(q.y + q.h / 2 - p.y - p.h / 2) < 1.5, hatch = (g, p) => g.pieces.find(q => q.kind === "trapdoor" && !q.entry && near(p, q));
  const over = p => [...floors].filter(g => (g.elev ?? 0) > (f.elev ?? 0)).sort((a, b) => (a.elev ?? 0) - (b.elev ?? 0)).find(g => hatch(g, p)) ?? null, hatchId = (g, t) => `hatch ${g.id} ${t.id ?? `${t.x} ${t.y}`}`;

  /* the ways to another floor: { space, way } */
  const climbs = [], rope = p => p.kind === "trapdoor" && /\brope\b/.test(p.label ?? "") && /\boverhead\b/.test(p.label);   /* (a pit's hatch seen from below, a rope down from it) */
  for (const st of place.stairs ?? []) { const up = st.lower === f.id; if (!up && st.upper !== f.id) continue; const p = f.pieces.find(q => q.stair === st.id || q.serves?.includes(st.id)); if (!p) continue;
    const to = floors.find(g => g.id === (up ? st.upper : st.lower)), spiral = !!st.spiral, wide = spiral ? 1 : Math.max(1, Math.round(Math.min(st.w, st.h))), stands = spaceOf(p.x + p.w / 2, p.y + p.h / 2);
    /* where it opens: a spiral by its door, a flight by the square before its foot or its head */
    let s = shaft.has(stands) ? stands : null, shut = false; const box = { x0: st.x - 0.6, y0: st.y - 0.6, x1: st.x + st.w + 0.6, y1: st.y + st.h + 0.6 };
    if (spiral) for (const o of f.openings) if (o.spiral && s == null) { const r = runOf(o), m = (r.lo + r.hi) / 2, q = r.i ? [[r.at - 0.5, m], [r.at + 0.5, m]] : [[m, r.at - 0.5], [m, r.at + 0.5]], inside = ([x, y]) => x > box.x0 && x < box.x1 && y > box.y0 && y < box.y1;
      /* (its room's side is the one farther from the stair's middle) */
      const off = ([x, y]) => Math.hypot(x - st.x - st.w / 2, y - st.y - st.h / 2); if (inside(q[0]) || inside(q[1])) { const c = spaceOf(...(off(q[0]) < off(q[1]) ? q[1] : q[0])); if (c >= 0 || f.outside === "yard") { s = c; shut = o.kind === "door" && !o.open; } } }
    if (s == null) for (const z of useZones({ ...p, ...(p.kind === "spiral" ? {} : { face: up ? st.footFace ?? p.face : st.headFace ?? p.face }) })) { const c = spaceOf(z.x + z.w / 2, z.y + z.h / 2); if (c >= 0 || (p.outdoor && f.outside === "yard")) { s = c; break; } }
    if (s == null || (through(s) && stands >= 0)) s = stands;
    climbs.push({ space: s, way: { stair: st.id, to: to?.id ?? null, toName: `${up ? "up" : "down"} to ${called(to)}`, what: spiral ? "spiral stair" : st.id === "kitchen-fall" ? "rubble slope" : "stair", up, wide, at: [st.x + st.w / 2, st.y + st.h / 2], floor: true, open: !shut, sees: false } }); }
  for (const p of f.pieces) { const c = spaceOf(p.x + p.w / 2, p.y + p.h / 2);
    if ((p.kind === "ladder" && !p.stair) || rope(p)) { const g = over(p); if (g) climbs.push({ space: c, way: { stair: hatchId(g, hatch(g, p)), to: g.id, toName: `up to ${called(g)}`, what: rope(p) ? "rope and trapdoor" : "ladder and trapdoor", up: true, wide: 1, at: [p.x + p.w / 2, p.y + p.h / 2], floor: true, open: false, sees: false } }); }
    if (p.kind === "trapdoor" && !p.entry && !rope(p)) { const g = lower(p), by = g?.pieces.find(q => (q.kind === "ladder" || rope(q)) && near(p, q)); if (by) climbs.push({ space: c, way: { stair: hatchId(f, p), to: g.id, toName: `down to ${called(g)}`, what: rope(by) ? "trapdoor and rope" : "trapdoor and ladder", up: false, wide: 1, at: [p.x + p.w / 2, p.y + p.h / 2], floor: true, open: opensDown(p), sees: false } }); } }

  /* from a space, each way with the passages in the wall walked through to what lies past them */
  const from = i => { const out = [];
    const walk = (s, got, seen) => { for (const w of ways) { if (w.a !== s && w.b !== s) continue; const to = w.a === s ? w.b : w.a; if (seen.has(to) || recess(to)) continue;
        const next = got ? join(got, w) : { ...w }; if (through(to)) walk(to, { ...next, via: next.via ?? name(to), ...(next.hole || holes(to) ? { hole: true } : {}) }, new Set([...seen, to])); else out.push({ ...next, to }); }
      if (got) for (const c of climbs) if (c.space === s) out.push({ ...join(got, c.way), what: c.way.what, to: c.way.to, toName: c.way.toName, up: c.way.up, stair: c.way.stair, floor: true, at: got.at }); };
    walk(i, null, new Set([i])); for (const c of climbs) if (c.space === i) out.push({ ...c.way }); return out; };
  const join = (p, q) => ({ ...p, wide: Math.min(p.wide, q.wide), open: p.open && q.open, sees: p.sees && q.sees, also: undefined, locked: p.locked || q.locked, down: p.down || q.down, bars: p.bars || q.bars, front: p.front || q.front,
    ...worse(p, q) });
  const told = w => ({ to: w.floor ? w.to : w.to < 0 ? "outside" : idOf(L.spaces[w.to]), toName: w.floor ? w.toName : name(w.to), what: w.what, wide: w.wide, takes: sizeOf(w.wide), at: w.at,
    ...(w.floor ? { floor: true, up: w.up, stair: w.stair } : {}), ...(w.via && !w.floor ? { via: w.via } : {}), ...(w.open ? { open: true } : {}), ...(w.locked ? { locked: true } : {}), ...(w.down ? { down: true } : {}), ...(w.bars ? { bars: true } : {}), ...(w.also ? { also: w.also } : {}), ...(w.hole ? { hole: true } : {}) });

  /* light, and what stands where */
  const maps = Object.fromEntries(Object.entries(NIGHTS).map(([k, now]) => [k, lightOn(L, f, now, lived)])), noon = under(f) ? lightOn(L, f, { hour: 12, dark: 0, warmth: 0.5 }, lived) : null;
  const lit = new Set(); for (const o of f.openings) if (o.kind === "window" || openNow(o)) { const q = eitherSide(L, o).map(k => spaceAt(L, k)); if (o.kind === "window" || q.some(i => i < 0 || L.spaces[i].ward)) for (const i of q) if (i >= 0) lit.add(i); }
  const windowless = i => !under(f) && !!L.spaces[i].room && (!f.ruin || L.spaces[i].room.cover === "vaulted") && L.spaces[i].room.cover !== "open" && !lit.has(i) && !ways.some(w => (w.a === i && lit.has(w.b) && (through(w.b) || recess(w.b))) || (w.b === i && lit.has(w.a) && (through(w.a) || recess(w.a))));
  const light = cells => ({ day: noon ? lightOf(noon, cells) : { word: "bright", bright: cells.length, dim: 0, dark: 0 }, evening: lightOf(maps.evening, cells), night: lightOf(maps.night, cells) });
  const roomOf = s => (recess(s) ? ways.filter(w => w.a === s || w.b === s).map(w => (w.a === s ? w.b : w.a)).find(i => i >= 0 && !recess(i)) ?? s : s);   /* (what stands in a recess is the room's it opens off) */
  /* (a slit through a thick wall has an outer and an inner opening: only the inner one touches the room) */
  const slitsIn = new Map(); for (const o of f.openings) if (o.slit) { const q = eitherSide(L, o).map(k => spaceAt(L, k)), c = roomOf(q.find(recess) ?? q.find(i => i >= 0 && L.spaces[i].room && L.spaces[i].room.cover !== "open") ?? -1); if (c >= 0) slitsIn.set(c, (slitsIn.get(c) ?? 0) + 1); }
  const above = [...floors].filter(g => (g.elev ?? 0) > (f.elev ?? 0)).sort((a, b) => (a.elev ?? 0) - (b.elev ?? 0))[0], holes = i => (above?.pieces ?? []).filter(p => p.kind === "grate" && roomOf(spaceOf(p.x + p.w / 2, p.y + p.h / 2)) === i).length;
  const parapet = new Set(); for (const w of f.walls) if (w.kind === "parapet") { const q = runOf(w); for (let t = Math.floor(q.lo + E); t < q.hi - E; t++) for (const d of [-0.5, 0.5]) { const c = q.i ? spaceOf(q.at + d, t + 0.5) : spaceOf(t + 0.5, q.at + d); if (c >= 0) parapet.add(c); } }
  const home = new Map(); for (const p of f.pieces) { const s = roomOf(spaceOf(p.x + p.w / 2, p.y + p.h / 2)); if (!home.has(s)) home.set(s, []); home.get(s).push(p); }
  const gatesIn = i => { const seen = new Set(); return f.openings.filter(o => o.kind === "portcullis" || (o.kind === "door" && o.leaf)).filter(o => { const r = runOf(o), m = r.lo + 0.5, q = r.i ? [spaceOf(r.at - 0.5, m), spaceOf(r.at + 0.5, m)] : [spaceOf(m, r.at - 0.5), spaceOf(m, r.at + 0.5)]; if (!q.includes(i)) return false; const k = o.pair ?? o; if (seen.has(k)) return false; seen.add(k); return true; }); };
  const later = l => { if (!l) return {}; const n = lightNow(f, l, NIGHTS.night, { lived }); return !n.on ? { later: "out" } : n.bright < l.bright ? { later: "banked" } : {}; };
  const things = i => { const here = home.get(i) ?? [], hazards = [], by = new Map(), hold = [];
    for (const p of here) { const h = hazardOf(place, f, p, lower(p)); if (h) hazards.push({ ...h, basis: BASIS[h.kind].basis, ...(h.kind === "fire" ? later(f.lights.find(l => l.fixture === p.id)) : {}) }); const y = handyOf(place, p, here); if (y) { if (!by.has(p.kind)) by.set(p.kind, { kind: p.kind, count: 0, ids: [], what: p.label ?? p.kind, do: y, basis: "ruling" }); const b = by.get(p.kind); b.count++; b.ids.push(p.id); }
      if ((p.kind === "bellpost" || p.kind === "alarmbell") && !/\bcracked\b/.test(p.label ?? "")) hold.push({ what: "the bell", at: [p.x + p.w / 2, p.y + p.h / 2] }); }
    const handy = [...by.values()], winch = floors.flatMap(g => g.pieces).find(p => p.kind === "winch" && /portcullis/.test(p.label ?? ""));
    for (const o of gatesIn(i)) { const kind = o.yett ? "yett" : o.kind, y = o.kind === "portcullis" ? (o.open && lived ? (o.yett ? "to swing shut" : winch && !here.includes(winch) ? "to drop from the winch room" : "to drop") : null) : lived ? (o.open ? "to shut and bar" : "to bar") : null; if (y) handy.push({ kind, count: 1, ids: [], what: o.label ?? o.kind, do: y, basis: "ruling" }); }
    /* an edge with nothing along it is told by the room's own words, the only place the model has it */
    if (i >= 0 && (f.elev ?? 0) > 5 && /\bopen drop\b|\bno rail\b|open to the yard on its inner side|head of the steps/.test((L.spaces[i].many ?? [L.spaces[i].room]).map(q => q?.label).join(" "))) hazards.push({ kind: "fall", what: parapet.has(i) ? "the open inner edge" : "the open edge", feet: f.elev, basis: "rule" });
    /* what there is to stand behind: tall pieces that hide a creature (a thin rack against the wall hides nobody), and low ones that give standard cover */
    const tall = new Map(); let low = 0; for (const p of here) { const g = fightOf(p), c = at(L, p.x + p.w / 2, p.y + p.h / 2);
      if (c < 0 || L.solid[c] || recess(L.of[c]) || p.kind === "garderobe" || p.kind === "bellpost" || p.kind === "alarmbell" || opensHole(p) || (kindOf(p).hazard === "fire" && (g.role === "slow" || Math.min(p.w, p.h) < 0.8))) continue;   /* (in a wall, in a closet of its own, or no place to crouch at; a hearth built into the wall hides nobody) */
      if (turret(p)) tall.set(p.kind, { kind: p.kind, count: 1, what: "the stair's turret" }); else if (g.role === "block" && g.moves) tall.set(p.kind, { kind: p.kind, count: (tall.get(p.kind)?.count ?? 0) + 1, what: p.label ?? p.kind }); else if (g.role === "slow" && g.cover === "standard") low++; }
    const rubble = here.filter(p => p.kind === "rubble").length, still = !lived && here.some(p => kindOf(p).hazard === "current"); return { hazards, handy, hold, ...(still ? { silted: true } : {}), ...(rubble ? { rubble } : {}), cover: { tall: [...tall.values()], low } }; };

  const lines = s => (s.many ? within : all), rooms = [], places = L.spaces.map((_, i) => i).filter(i => !through(i) && !recess(i));
  for (const i of places) { const s = L.spaces[i], w = from(i), t = things(i), fits = blockOf(L, s, s.clear, lines(s)), good = w.filter(usable);
    for (const x of w) if (x.floor && !x.up) t.hold.unshift({ what: /trapdoor/.test(x.what) ? "the trapdoor" : x.what === "rubble slope" ? "the top of the rubble slope" : "the head of the stair", at: x.at });
    rooms.push({ id: idOf(s), ...(s.many ? { ids: s.many.map(q => q.id) } : {}), label: s.label, name: name(i), ...(s.room?.bld ? { bld: s.room.bld } : {}), box: boxOf(L, s), ...(s.room?.cover === "open" || !s.room || (f.ruin && s.room.cover !== "vaulted") ? { open: true } : {}), passes: Math.max(blockOf(L, s, s.cells, lines(s)), s.cells.length <= 4 && s.room && Math.min(s.room.w, s.room.h) === 1 ? w.reduce((m, x) => Math.max(m, x.floor ? 1 : x.wide), 0) : 0), squares: s.cells.length, clear: s.clear.length,
      ways: w.map(told), secondWay: good.length > 1, holds: sizeOf(fits),
      recesses: new Set(ways.filter(x => (x.a === i && recess(x.b)) || (x.b === i && recess(x.a))).map(x => (x.a === i ? x.b : x.a))).size, ...(slitsIn.get(i) ? { slits: slitsIn.get(i) } : {}), ...(holes(i) ? { overhead: holes(i) } : {}), ...((home.get(i) ?? []).some(p => p.kind === "grate") ? { grates: home.get(i).filter(p => p.kind === "grate").length } : {}), ...(parapet.has(i) ? { parapet: true } : {}), ...(windowless(i) ? { windowless: true } : {}), ...t, ...(s.clear.length >= WIDE && seesAll(L, s, lines(s)) ? { oneSpot: true } : {}), light: light(s.cells) }); }
  /* the rooms a fight spreads through: an open way, or one seen and shot through, between them */
  const root = new Map([-1, ...places].map(i => [i, i])), find = i => { while (root.get(i) !== i) i = root.get(i); return i; };
  for (const i of places) for (const w of from(i)) if (!w.floor && (w.to >= 0 || f.outside === "yard") && (w.open || w.sees)) root.set(find(i), find(w.to));
  const sets = new Map(); for (const i of [-1, ...places]) { const r = find(i); if (!sets.has(r)) sets.set(r, []); sets.get(r).push(i); }
  const joins = [...sets.values()].filter(v => v.length > 1).map(g => [g.filter(i => i >= 0), g.includes(-1)]).map(([v, out]) => ({ rooms: v.map(i => idOf(L.spaces[i])), names: v.map(name), clear: v.reduce((m, i) => m + L.spaces[i].clear.length, 0), ...(out ? { outside: true } : {}) }));
  const out = things(-1), ground = [...L.of.keys()].filter(k => L.of[k] < 0 && !L.solid[k]), outside = f.outside === "yard" ? { ways: from(-1).map(told), ...out, light: light(ground) } : null;
  if (outside && !L.spaces.length) { const slow = new Set(slowRects(f).flatMap(r => Array.from({ length: r.w * r.h }, (_, i) => (r.y + Math.floor(i / r.w)) * L.cols + r.x + (i % r.w)))); Object.assign(outside, { open: true, clear: ground.filter(k => !slow.has(k)).length, squares: L.of.length }); }   /* 0.22.0: a ground place, nothing roofed on it */
  return { ...fightSummary(f, { cols: place.cols, rows: place.rows }), ...(f.height ? { height: f.height } : {}), under: under(f), ...(f.ruin ? { roofless: true, ...(f.pieces.some(p => /\bstump\b.*\bstair/.test(p.label ?? "")) ? { stump: true } : {}), emptyWindows: f.openings.filter(o => o.kind === "window" && !o.slit && !o.inner).length } : {}), rooms, joins, ...(outside ? { outside } : {}) };
}
/* two ways walked through one after the other: the one that is shut, or stops the most, names them both, and an open grille or portcullis beside it is told */
const RANK = ["open side", "open way", "archway", "breach", "low broken wall", "empty doorway", "empty gateway", "spiral stair", "stair", "rubble slope", "iron grille", "portcullis", "door", "double door", "gate", "barred door"], rank = w => RANK.indexOf(w.what) + (w.open ? 0 : 100);
function worse(p, q) { const [a, b] = rank(p) >= rank(q) ? [p, q] : [q, p], grille = [b.also, a.also, ["iron grille", "portcullis"].includes(b.what) ? `${b.open ? "open" : "shut"} ${b.what}` : null].find(Boolean); return { what: a.what, label: a.label ?? b.label, ...(grille ? { also: grille } : {}) }; }

/* the biggest creature that gets from outside into each room and has clear squares to stand in there (`comesIn`), and the biggest that gets there at
   all (`through`: a gate's arch a square deep lets by what cannot stop in it): the widest line of ways to it, over
   every level, by ways that can be used as they stand (a barred gate's is told as shut). A place with no way in from outside gets it by its widest way */
function comingIn(read) {
  const wide = new Map(), rooms = new Map(), key = (f, r) => `${f}/${r}`, queue = [], reach = (k, n) => { if (n > (wide.get(k) ?? 0)) { wide.set(k, n); queue.push(k); } };
  for (const [id, l] of Object.entries(read)) for (const r of l.rooms) rooms.set(key(id, r.id), { id, r });
  const ends = (id, w) => (w.floor ? [...rooms].filter(([, x]) => x.id === w.to && x.r.ways.some(v => v.floor && v.stair === w.stair)).map(([k]) => k) : [key(id, w.to)]);
  for (const [id, l] of Object.entries(read)) for (const w of l.outside?.ways ?? []) if (usable(w)) for (const k of ends(id, w)) reach(k, w.wide);
  if (!Object.values(read).some(l => l.outside?.ways.length)) for (const [k, { r }] of rooms) wide.set(k, r.ways.filter(usable).reduce((m, w) => Math.max(m, w.wide), 0));
  while (queue.length) { const k = queue.shift(), { id, r } = rooms.get(k) ?? {}; if (!r) continue; const n = Math.min(wide.get(k), r.passes); for (const w of r.ways) if (usable(w) && w.to !== "outside") for (const q of ends(id, w)) reach(q, Math.min(n, w.wide)); }
  for (const [k, { r }] of rooms) { r.comesIn = sizeOf(Math.min(wide.get(k) ?? 0, SIZES.indexOf(r.holds))); r.through = sizeOf(Math.min(wide.get(k) ?? 0, r.passes)); delete r.passes; }
}

/** The whole place's fight read: { [floor id]: level }. */
export function fightRead(place) {
  if (place.open) return campRead(place);   /* 0.21.1 */
  const floors = (place.floors ?? []).map(whole), read = Object.fromEntries(floors.map(f => [f.id, readLevel(place, f, floors)])); comingIn(read); return read;
}

/* ---------- in words ---------- */
const list = a => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a.at(-1)}`), count = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`, cap = s => s.charAt(0).toUpperCase() + s.slice(1);
/* the same thing said more than once is said once, with how many */
const tally = (a, many) => { const n = new Map(); for (const x of a) n.set(x, (n.get(x) ?? 0) + 1); return [...n].map(([x, k]) => (k > 1 ? many(x, k) : x)); };
/* the commonest of a list, when it holds for three at least and more than a third */
const usual = a => { const n = new Map(); for (const x of a) n.set(x, (n.get(x) ?? 0) + 1); const [x, k] = [...n].sort((p, q) => q[1] - p[1])[0] ?? []; return k >= 3 && k * 3 > a.length ? x : null; };
/* a label's first words, without what the photograph needed said */
const NAMED = { race: "the millrace", spillway: "the mill's side channel", portcullis: "the portcullis", yett: "the yett" }, MANY = { bench: "benches", shelves: "sets of shelves", bellpost: "bells", alarmbell: "bells", ossuary: "ossuaries", hay: "heaps of hay", statue: "statues or stands", privy: "privies" };
const short = h => NAMED[h.piece ?? h.kind] ?? (s => s.match(/^.{9,}?(?=,|:| with | hung from | on an? | over | burning)/)?.[0] ?? s)(String(h.what).replace(/\b(collapsed|rotted), (?=rotted|broken|leaning)/, "$1 and ")).trim(), several = (n, kind) => `${n} ${MANY[kind] ?? `${kind}s`}`;
const wayWords = (w, into, k = 1) => `${w.locked ? "locked " : ""}${w.down ? "lowered " : ""}${w.what === "gate" && !w.open ? "shut " : ""}${w.what}${k > 1 ? (w.what === "breach" ? "es" : "s") : ""}${w.also ? ` and ${w.also}` : ""}${w.what === "spiral stair" && !w.open ? " behind a door" : ""} ${w.floor ? w.toName : w.to === "outside" ? "to the outside" : `${into} ${w.toName}`}${w.wide > 1 ? ` (${w.wide} squares wide${["double door", "gate"].includes(w.what) && !w.open ? ", two leaves" : ""})` : ""}${w.via ? " by a passage in the wall" : ""}${w.hole ? " (a murder hole over it)" : ""}`;
const waysWords = (ways, into = "to") => { const by = new Map(); for (const w of ways) { const s = wayWords(w, into); if (!by.has(s)) by.set(s, []); by.get(s).push(w); } return list([...by].map(([s, v]) => (v.length > 1 ? `${v.length} ${wayWords(v[0], into, v.length)}` : s))); };
const lightWords = l => `${l.day.word === "bright" ? "" : `by day ${l.day.word}, `}${l.evening.word === l.night.word ? `by night ${l.night.word}` : `in the evening ${l.evening.word}, in the dead of night ${l.night.word}`}`;
function extras(x) {
  const hurts = tally(x.hazards.map(h => `${short(h)} (${h.kind === "fall" ? `a fall${h.feet ? ` of ${h.feet} ft` : ""}` : `${h.cold ? "a cold flame" : h.kind}${h.later ? `, ${h.later} late at night` : ""}`})`), (s, k) => (/^the /.test(s) ? s : `${s}, ${k} of them`)), hold = tally(x.hold.map(h => h.what), (s, k) => `${s}, ${k} of them`);
  const handy = x.handy.map(h => `${h.count > 1 ? several(h.count, h.kind) : short(h)} ${h.do}`), tall = x.cover.tall.map(h => (h.count > 1 ? several(h.count, h.kind) : short(h)));
  const behind = [...(tall.length ? [`${list(tall)} (tall: blocks sight past it)`] : []), ...(x.cover.low ? [count(x.cover.low, "low piece")] : [])];
  return `${hurts.length ? ` Hurts: ${list(hurts)}.` : ""}${handy.length ? ` Handy: ${list(handy)}.` : ""}${behind.length ? ` Cover: ${list(behind)}.` : ""}${x.oneSpot ? " One spot sees all of it." : ""}${x.silted ? " The silted channel of still water and mud is slow ground." : ""}${x.rubble ? ` ${cap(count(x.rubble, "heap"))} of rubble.` : ""}${hold.length ? ` Spots to hold: ${list(hold)}.` : ""}${x.slits ? ` ${cap(count(x.slits, "arrow slit"))}.` : ""}${x.grates ? ` ${cap(count(x.grates, "murder hole"))} in its floor.` : ""}${x.parapet ? " A parapet along the outer edge to stand behind." : ""}${x.overhead ? ` ${cap(count(x.overhead, "murder hole"))} overhead.` : ""}${x.recesses ? ` ${cap(count(x.recesses, "recess", "recesses"))} in the wall.` : ""}`;
}
/** The read as plain sentences for a GM: [{ id, name, lines }], the ground floor first, then up, then down. A level's own lines come first, with what
    holds for most of its rooms said once; then a line a room, which tells the light and the size only where they differ. */
export function fightWords(place, read = fightRead(place)) {
  if (place.open) return campFightWords(place);
  const out = [], order = [...(place.floors ?? [])].sort((a, b) => ((a.elev ?? 0) < 0) - ((b.elev ?? 0) < 0) || Math.abs(a.elev ?? 0) - Math.abs(b.elev ?? 0));
  for (const f of order) { const r = read[f.id], lines = []; if (!r) continue; const size = usual(r.rooms.map(x => x.comesIn)), light = usual(r.rooms.map(x => lightWords(x.light)));
    const most = [...(size && size !== "none" ? [`the biggest creature that gets in is ${size}`] : []), ...(light ? [`the light is ${light}`] : []), ...(r.height && r.rooms.some(x => !x.open) ? [`indoors the ceiling is ${r.height} ft up`] : [])];
    if (most.length) lines.push(`Where a room says nothing else, ${list(most)}.`);
    if (r.roofless) lines.push(`The roof is gone: open to the sky${r.rooms.some(x => !x.open) ? ", but for the vaulted rooms" : ""}. A low broken wall is slow ground to cross and gives cover; rubble is slow ground with lesser cover.${r.stump ? " The stairs up end in the air: the floors above are gone." : ""}`);
    if (r.emptyWindows) lines.push(`${cap(count(r.emptyWindows, "empty window hole"))}: attacks pass, nothing stands in ${r.emptyWindows > 1 ? "them" : "it"}.`);
    if (r.outside) lines.push(`${r.outside.open ? `Open ground, no walls to hold: ${count(r.outside.clear, "clear square")} of ${r.outside.squares}` : `Outside: ${r.outside.ways.length ? waysWords(r.outside.ways, "into") : "no way in"}`}.${extras({ ...r.outside, handy: r.outside.handy.filter(h => h.ids.length) })} Light: ${lightWords(r.outside.light)}.`);   /* (its gate's leaves are told in the room behind them) */
    for (const g of r.gates ?? []) lines.push(`${cap(named(g.label ?? g.kind))}: ${g.kind === "portcullis" && g.state === "open" && !/yett/.test(g.label ?? "") ? "raised" : g.state}${g.hardness ? `; Hardness ${g.hardness}, ${g.hp} HP` : ""}${g.liftDC ? `; Athletics DC ${g.liftDC} to lift it, DC ${g.climbDC} to climb it; attacks pass it when it is down` : ""}.`);
    if (r.slits) lines.push(`${cap(count(r.slits.length, "arrow slit"))}: greater cover for whoever shoots through one; attacks pass, people don't.`);
    if (r.grates) lines.push(`${cap(count(r.grates.length, "murder hole"))} in the floor: whoever stands over one strikes at those below; attacks pass, people don't.`);
    for (const w of r.windows ?? []) lines.push(`${cap(count(w.count, "window"))} with ${w.said}.`);
    { const none = r.rooms.filter(x => x.windowless), told = tally(none.map(x => x.name.replace(/ \([^)]*\)$/, "")), (n, k) => `${n} (${k} of them)`); if (none.length) lines.push(`No window, though the map lights ${none.length > 1 ? "them" : "it"} by day: ${list(told)}.`); }
    for (const j of r.joins) lines.push(`One fight, for nothing shuts between them: ${list([...j.names, ...(j.outside ? ["the ground outside"] : [])])} (${count(j.clear, "clear square")}${j.outside ? " in the rooms" : " together"}).`);
    const rooms = r.rooms.map(x => { const said = lightWords(x.light), gets = x.holds === "none" ? " Nobody stands clear of the furniture and the stairs." : x.comesIn === "none" ? " Shut off: nothing gets in from outside until a door is opened." : `${x.comesIn === size ? "" : ` The biggest that gets in is ${x.comesIn}.`}${SIZES.indexOf(x.through) > SIZES.indexOf(x.comesIn) ? ` A ${x.through} one can pass, but has no clear room to stop.` : ""}`;
      return [x.name, `${count(x.clear, "clear square")} of ${x.squares}. ${!x.ways.length ? "No way in" : `${x.ways.length === 1 ? "One way in" : "Ways in"}: ${waysWords(x.ways)}`}.${gets}${extras(x)}${said === light ? "" : ` Light: ${said}.`}`]; });
    /* rooms alike in everything but their side of the map (a castle's four wall towers) are told once */
    const same = new Map(); for (const [n, s] of rooms) { const k = `${n.replace(/ \([^)]*\)$/, "")}|${s}`; if (!same.has(k)) same.set(k, []); same.get(k).push(n); }
    for (const [k, n] of same) lines.push(`${cap(n.length > 1 ? `${k.split("|")[0]}, ${n.length} of them alike` : n[0])}: ${k.slice(k.indexOf("|") + 1)}`);
    out.push({ id: f.id, name: f.name ?? f.id, lines }); }
  return out;
}
/** The Build notice's line: where there is most room, the biggest creature that gets in anywhere, how many rooms have one way in, and what burns. */
export function fightLine(read) {
  const rooms = Object.values(read).flatMap(l => l.rooms), open = Object.values(read).find(l => l.outside?.open)?.outside;
  if (!rooms.length) return open ? `In a fight: open ground, ${count(open.clear, "clear square")} of ${open.squares}, no walls to hold.` : "";
  const most = rooms.reduce((a, b) => (b.clear > a.clear ? b : a)), one = rooms.filter(r => !r.secondWay).length, big = rooms.reduce((m, r) => Math.max(m, SIZES.indexOf(r.comesIn)), 0), fires = Object.values(read).flatMap(l => [...l.rooms, ...(l.outside ? [l.outside] : [])]).flatMap(r => r.hazards).filter(h => h.kind === "fire" && !h.cold).length;
  return `In a fight: most room in ${most.name} (${count(most.clear, "clear square")}); the biggest creature that gets in and has room is ${SIZES[big]}; ${one ? `${one} of ${count(rooms.length, "room")} ${one === 1 ? "has" : "have"} no second way in` : "every room has a second way in"}${fires ? `; ${count(fires, "fire")} by day` : ""}.`;
}
