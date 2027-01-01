/* Furniture in a fight (0.6.0; Rhea, 2026-12-06, 11:44 AM: "Yes, tall blocks, low slows"). Pure: no Foundry globals.
   - Tall, solid pieces (a wardrobe, tall shelves, a rack, a forge, a hearth and its chimney, a tree's trunk) get a ring of walls round their
     footprint that stops movement and limits sight and light: a ring is seen into, not past (Foundry's "limited" sense: the first limited
     wall on a line passes, the second stops it). A thin tall piece against a wall (half a square deep or less) leaves its square usable
     (design doc, "Whole squares for a battle map"), so its ring stops no movement.
   - Low pieces (tables, beds, benches, chests, troughs, crates, barrels, counters...) stop nothing: the squares they stand on become
     difficult terrain (a goblin can jump on the table), and a ring that blocks no sense carries PF2e Visioner's wall flag `coverOverride`,
     so a line between two creatures' centres that crosses the piece gives cover.
   - Rugs, hung things, things on a surface and small clutter (a chair, a stool, a bucket, a candle) get nothing.
   Cover size, Rhea's rule for trunks (Survey Sheet 0.12.2, 2026-11-06): 3 ft across or more standard, less lesser. */
import { kindOf } from "./catalog.mjs";
import { SQ_FT } from "./place.mjs";

/* each kind's part in a fight: "block" (tall), "slow" (low), or none. Kinds not named here get nothing. */
export const ROLES = {
  shelter: "block", yardwall: "block", gatepost: "block",
  forge: "block", rack: "block", hearth: "block", chimney: "block", shelves: "block", wardrobe: "block", tree: "block",
  bellows: "slow", stump: "slow", trough: "slow", coal: "slow", bench: "slow", grindstone: "slow", crate: "slow", barrel: "slow",
  woodbox: "slow", table: "slow", sideboard: "slow", bed: "slow", chest: "slow", washstand: "slow", counter: "slow", desk: "slow",
  pallet: "slow", casks: "slow", woodpile: "slow", sack: "slow", wheel: "slow", seat: "slow", fence: "slow", shrub: "slow",
  /* 0.7.0: ruins and crypts */
  rubble: "slow", sarcophagus: "slow", altar: "slow", pew: "slow", statue: "block", pillar: "block", ossuary: "block",
  /* 0.8.0: a farm. A stall's sides and manger are chest high: climbed over, cover; hay piled high and a haystack block */
  stall: "slow", bales: "slow", plough: "slow", barrow: "slow", bin: "slow", well: "slow", cart: "slow", muck: "slow", hay: "block", haystack: "block",
  /* 0.8.0: the inn, manor, temple, guard tower and mill. A millrace is water: difficult terrain, no cover */
  bar: "slow", bunk: "slow", millstones: "slow", gear: "block", hopper: "slow", waterwheel: "block", race: "slow", spillway: "slow", font: "slow", rail: "slow", carriage: "slow",
  /* 0.8.0 (Fable review 1): a mill's drive, a site's privy, a temple's graves and bell post, a race's sluice */
  shaft: "block", axle: "slow", privy: "block", grave: "slow", bellpost: "block", alarmbell: "block", sluice: "slow",
  /* Fable review 2: a hen coop is a hut to climb round; a sty's low fence and mud are climbed through */
  coop: "block", sty: "slow",
  /* castles part 2 (slice B): a garderobe's closet, a bakehouse oven, a pell and an archery butt stand tall; a hall's bench, the keep's
     well and a dog pen's low wall are climbed over */
  garderobe: "block", oven: "block", pell: "block", butt: "block", tablebench: "slow", wellhead: "slow", kennel: "slow",
  /* castles part 2 (slice C): the portcullis winch's frame and the murder holes' cauldron are climbed round (a murder hole's grate is walked on) */
  winch: "slow", cauldron: "slow",
  /* castles part 3, run 5: a great ward's dovecote is a stone tower to go round */
  dovecote: "block",
  /* 0.11.1 (MG-26 and the bug check's finding 14): a brazier, a candle stand, an urn and a basket of coal are stepped round or knocked over;
     a broken flight's stump is climbed */
  brazier: "slow", urn: "slow", basket: "slow", stepstump: "slow",
  /* 0.22.0: holy ground. A low bound is crossed at a scramble, a dug grave and a pool are waded or climbed out of; a standing stone, a plinth and an
     old mound are gone round */
  hedge: "slow", lowwall: "slow", opengrave: "slow", graveheap: "slow", bier: "slow", spring: "slow", marker: "block", plinth: "block", tumulus: "block",
  /* 0.21.1: a camp in the open (camp.mjs). A brush lean-to and a tent are crept into: a tent hides whoever is in it and stops no shaft; brambles are
     heavy undergrowth; a fallen trunk and a boulder are clambered over */
  campfire: "slow", leanto: "slow", tent: "block", lootheap: "slow", thornline: "slow", thicket: "slow", log: "slow", boulder: "slow", brushpile: "slow", packs: "slow", skins: "slow",
  /* 0.21.2: an old road post's ruin: a heap of dug earth is clambered over, a wet hollow waded, a torn-up root plate gone round */
  spoil: "slow", hollow: "slow", rootplate: "block"
};
/* low pieces whose cover is lesser whatever their size: a loose heap of rubble (design doc, "Any kind of place", Angel's rules calls) */
const LESSER = new Set(["rubble", "leanto", "thornline", "lootheap", "packs", "graveheap"]);
/* low pieces that slow but give no cover: a shrub hides, it doesn't shield (Survey Sheet's undergrowth is difficult terrain only) */
const NO_COVER = new Set(["shrub", "muck", "race", "spillway", "campfire", "brushpile", "skins", "hollow", "opengrave", "spring"]);
/** The thinnest a tall piece may be and still stop movement: deeper than half a square (design doc, "Whole squares for a battle map"). */
export const THIN = 0.5;
/** How deep a thin tall piece's ring is drawn at most, from its wall: short of the square's centre. */
export const THIN_RING = 0.45;
/** A tree's trunk by its radius in feet (Survey Sheet's trunk walls, `upgrade/cards` of the overland map): under 0.42 ft (10 inches
    through; 0.12.1, as Survey Sheet itself draws them, its `TRUNK_THIN`: at 0.75 ft most trees of a young wood gave nothing) nothing; under
    1.6 ft a ring seen into, not past; from 1.6 ft a ring nothing sees through. Cover standard from 1.5 ft (3 ft across), else lesser. */
export const TRUNK = { none: 0.42, solid: 1.6, standard: 1.5, fallback: 1 };
/** A square is slowed when its centre is in the piece, or when no centre is and the piece covers this much of the one it covers most. */
export const SLOW_SHARE = 0.3;

/** A piece's part in a fight: { role: "block"|"slow"|null, cover: "standard"|"lesser"|null, moves: does it stop movement,
    sight: "limited"|"normal"|null, shape: { round, x, y, w, h } in squares (a tree: its trunk) }. */
export function fightOf(p) {
  const k = kindOf(p), role = ROLES[p.kind] ?? (k.tall ? "block" : null);   /* an unknown tall kind blocks (review 0.6.0 #to-check) */
  /* 0.15.0: water lies flat and still slows (a flat kind is in ROLES only for that): until then a millrace was in the table and slowed nobody */
  if (!role || (k.flat && ROLES[p.kind] !== "slow") || k.hung || k.on || k.walk) return { role: null };
  /* 0.16.0: a timber post on a crossing of the grid (strong.mjs `setPosts`), two feet across: nobody is stopped or slowed, not on a diagonal
     either, and it hides nobody; whoever stands behind it has what a thin trunk gives */
  if (p.post) return { role: "post", moves: false, sight: null, cover: "lesser", shape: { x: p.x, y: p.y, w: p.w, h: p.h } };
  if (p.kind === "tree") {
    const r = Number.isFinite(p.trunk) ? p.trunk : TRUNK.fallback;   /* a tree from before 0.6.0 has no trunk size */
    if (r < TRUNK.none) return { role: null, trunk: r };
    const R = r / SQ_FT, cx = p.x + p.w / 2, cy = p.y + p.h / 2;
    return { role: "block", moves: true, sight: r >= TRUNK.solid ? "normal" : "limited", cover: r >= TRUNK.standard ? "standard" : "lesser",
      shape: { round: true, x: cx - R, y: cy - R, w: 2 * R, h: 2 * R }, trunk: r };
  }
  const shape = { round: !!k.round, x: p.x, y: p.y, w: p.w, h: p.h }, across = Math.max(p.w, p.h) * SQ_FT;
  /* a thin tall piece with its back to a wall (it has a use side, `face`, and the wall is behind it) stops no movement, so a token stands at it.
     Its ring is drawn no deeper than THIN_RING from the wall, so its front never runs through the square's centre (review 0.6.0 #4) */
  if (p.kind === "tent") return { role, moves: false, sight: "limited", cover: "lesser", shape };   /* canvas: hides, and shields next to nothing */
  if (role === "block") {
    const thin = Math.min(p.w, p.h) <= THIN && "nesw".includes(p.face ?? "x") && (/[ns]/.test(p.face) ? p.h <= p.w : p.w <= p.h);
    if (thin) { const d = THIN_RING;
      if (p.face === "n") { shape.y = p.y + p.h - Math.min(p.h, d); shape.h = Math.min(p.h, d); } else if (p.face === "s") shape.h = Math.min(p.h, d);
      else if (p.face === "w") { shape.x = p.x + p.w - Math.min(p.w, d); shape.w = Math.min(p.w, d); } else shape.w = Math.min(p.w, d); }
    return { role, moves: !thin, sight: "limited", cover: "standard", shape };
  }
  return { role, moves: false, sight: null, cover: NO_COVER.has(p.kind) ? null : LESSER.has(p.kind) ? "lesser" : across >= 3 ? "standard" : "lesser", shape };
}

/** The ring round a shape as wall runs in squares: a rectangle's four sides, or eight sides round a round piece. */
export function ring(s) {
  if (!s.round) { const a = [s.x, s.y], b = [s.x + s.w, s.y], c = [s.x + s.w, s.y + s.h], d = [s.x, s.y + s.h]; return [[a, b], [b, c], [c, d], [d, a]]; }
  const cx = s.x + s.w / 2, cy = s.y + s.h / 2, rx = s.w / 2, ry = s.h / 2;
  const pts = Array.from({ length: 8 }, (_, i) => { const t = (i / 8) * Math.PI * 2 + Math.PI / 8; return [cx + Math.cos(t) * rx, cy + Math.sin(t) * ry]; });
  return pts.map((q, i) => [q, pts[(i + 1) % 8]]);
}

/** The squares a slowing piece makes difficult terrain: [x, y] in whole squares. */
export function slowSquares(p, { cols = Infinity, rows = Infinity } = {}) {
  const f = fightOf(p); if (f.role !== "slow") return [];
  /* 0.21.1: a barrier of cut thorns runs slantwise, so it closes every square its middle line crosses: by its box alone it had holes on the grid that the picture hasn't */
  if (p.kind === "thornline") { const L = p.size?.[0] ?? p.w, t = p.turn ?? 0, set = new Map(); for (let k = 0; k <= L * 20; k++) { const q = k / 20 - L / 2, x = Math.floor(p.x + p.w / 2 + Math.cos(t) * q), y = Math.floor(p.y + p.h / 2 + Math.sin(t) * q); if (x >= 0 && y >= 0 && x < cols && y < rows) set.set(`${x},${y}`, [x, y]); } return [...set.values()]; }
  const s = f.shape, out = [], cover = [];
  for (let x = Math.floor(s.x); x < Math.ceil(s.x + s.w); x++) for (let y = Math.floor(s.y); y < Math.ceil(s.y + s.h); y++) {
    if (x < 0 || y < 0 || x >= cols || y >= rows) continue;
    const ox = Math.max(0, Math.min(x + 1, s.x + s.w) - Math.max(x, s.x)), oy = Math.max(0, Math.min(y + 1, s.y + s.h) - Math.max(y, s.y));
    /* a round piece: the centre inside its ellipse (review 0.6.0 #6) */
    const centre = s.round ? ((x + 0.5 - s.x - s.w / 2) / (s.w / 2)) ** 2 + ((y + 0.5 - s.y - s.h / 2) / (s.h / 2)) ** 2 < 1
      : x + 0.5 > s.x && x + 0.5 < s.x + s.w && y + 0.5 > s.y && y + 0.5 < s.y + s.h;
    /* a thin piece (a fence) slows the squares it runs half a square or more through */
    const thin = Math.min(s.w, s.h) <= 0.3 && Math.max(ox, oy) >= 0.5 && Math.min(ox, oy) > 0;
    if (centre || thin) out.push([x, y]); else cover.push({ x, y, a: ox * oy });
  }
  if (!out.length) { const best = cover.sort((a, b) => b.a - a.a)[0]; if (best && best.a >= SLOW_SHARE) out.push([best.x, best.y]); }
  return out;
}

/** The squares on both sides of a ruin's low wall stubs (0.7.0): the fallen stone lies both ways, so crossing a stub costs as rubble does.
    [x, y] in whole squares, inside the map. */
export function stubSquares(floor, { cols = Infinity, rows = Infinity } = {}) {
  const out = [];
  for (const o of floor.openings ?? []) if (o.kind === "stub") {
    const horiz = o.a[1] === o.b[1], t0 = Math.min(horiz ? o.a[0] : o.a[1], horiz ? o.b[0] : o.b[1]), t1 = Math.max(horiz ? o.a[0] : o.a[1], horiz ? o.b[0] : o.b[1]);
    for (let t = Math.floor(t0); t < t1 - 1e-6; t++) for (const [x, y] of horiz ? [[t, o.a[1] - 1], [t, o.a[1]]] : [[o.a[0] - 1, t], [o.a[0], t]])
      if (x >= 0 && y >= 0 && x < cols && y < rows) out.push([x, y]);
  }
  return out;
}

/** Every square of a floor its low pieces make difficult terrain, once each, as rectangles merged along rows: [{ x, y, w, h }] in squares.
    0.7.0: with a ruin's stub squares (`stubSquares`). */
export function slowRects(floor, bounds = {}) {
  const set = new Set();
  for (const p of floor.pieces ?? []) for (const [x, y] of slowSquares(p, bounds)) set.add(`${x},${y}`);
  for (const [x, y] of stubSquares(floor, bounds)) set.add(`${x},${y}`);
  for (const [x, y] of floor.steep ?? []) set.delete(`${x},${y}`);   /* 0.21.1: a steep square has its own, dearer region: never both */
  const sq = [...set].map(k => k.split(",").map(Number)).sort((a, b) => a[1] - b[1] || a[0] - b[0]), runs = [];
  for (const [x, y] of sq) { const last = runs[runs.length - 1]; if (last && last.y === y && last.x + last.w === x) last.w++; else runs.push({ x, y, w: 1, h: 1 }); }
  /* a run with the same span as the run straight above it joins it */
  const out = [];
  for (const r of runs) { const up = out.find(o => o.x === r.x && o.w === r.w && o.y + o.h === r.y); if (up) up.h++; else out.push({ ...r }); }
  return out;
}

/** 0.11.1 (bug check, 14): a tall piece's end lying exactly on the middle line of a square stood its wall on the very point a token steps to, so
    a square half free (the garret's by the end of its shelves, a tower's corner beside a wardrobe) could not be entered: that end's wall is
    drawn in by a twentieth of a square. The piece itself stays where it is. */
function offCentre(s) {
  if (s.round) return s;
  const half = v => Math.abs(v - Math.floor(v) - 0.5) < 0.01, x0 = half(s.x) ? 0.05 : 0, y0 = half(s.y) ? 0.05 : 0;
  return { ...s, x: s.x + x0, y: s.y + y0, w: s.w - x0 - (half(s.x + s.w) ? 0.05 : 0), h: s.h - y0 - (half(s.y + s.h) ? 0.05 : 0) };
}

/** Foundry wall data for a floor's furniture: each tall piece's ring, and each low piece's cover ring (blocks nothing; Visioner's
    `coverOverride` gives the cover). Flagged in `scope` with the floor (`gen`), `part: "furniture"` and the piece's id. */
export function furnitureWalls(floor, { px, ox, oy, S, scope, gen, visioner = "pf2e-visioner" }) {
  const P = p => [Math.round(ox + p[0] * px), Math.round(oy + p[1] * px)];
  const E = S.EDGE_SENSE_TYPES, M = S.WALL_MOVEMENT_TYPES, out = [];
  for (const p of floor.pieces ?? []) {
    const f = fightOf(p); if (!f.role || (f.role === "slow" && !f.cover)) continue;
    const sight = f.sight === "normal" ? E.NORMAL : f.sight === "limited" ? E.LIMITED : E.NONE;
    for (const [a, b] of ring(offCentre(f.shape))) {
      const c = [...P(a), ...P(b)]; if (c[0] === c[2] && c[1] === c[3]) continue;   /* too small to be a wall at this scale */
      out.push({ c, move: f.moves ? M.NORMAL : M.NONE, sight, light: sight, sound: E.NONE,
        flags: { [scope]: { gen, part: "furniture", piece: p.id, role: f.role }, ...(f.cover ? { [visioner]: { coverOverride: f.cover } } : {}) } });
    }
  }
  return out;
}

/** The difficult terrain region of a floor's low pieces (PF2e's `modifyMovementCost`, walk and travel: PF2e tokens travel outside a fight),
    or null when nothing slows. `levels`/`elevation` are the floor's (a building of one floor passes none). */
export function slowRegion(floor, { px, ox, oy, scope, gen, cols, rows, levels = null, elevation = null }) {
  const rects = slowRects(floor, { cols, rows }); if (!rects.length) return null;
  const name = "Difficult terrain";
  return { name, color: "#8a6a44", visibility: 0, ...(levels ? { levels } : {}), ...(elevation ? { elevation } : {}),
    shapes: rects.map(r => ({ type: "rectangle", x: Math.round(ox + r.x * px), y: Math.round(oy + r.y * px), width: r.w * px, height: r.h * px, rotation: 0, hole: false })),
    behaviors: [{ name, type: "modifyMovementCost", system: { difficulties: { walk: 2, travel: 2, fly: 1, swim: 1, burrow: 1, deploy: 1 } } }],
    flags: { [scope]: { gen, part: "furniture" } } };
}

/** 0.21.1: a camp's bank of loose earth (`floor.steep`, whole squares) as greater difficult terrain, or null: up it or down it, each square costs three. */
export function steepRegion(floor, { px, ox, oy, scope, gen }) {
  const sq = [...(floor.steep ?? [])].sort((a, b) => a[1] - b[1] || a[0] - b[0]), rects = []; if (!sq.length) return null;
  for (const [x, y] of sq) { const last = rects[rects.length - 1]; if (last && last.y === y && last.x + last.w === x) last.w++; else rects.push({ x, y, w: 1, h: 1 }); }
  return { name: "Steep loose slope (greater difficult terrain)", color: "#7a4a20", visibility: 0,
    shapes: rects.map(r => ({ type: "rectangle", x: Math.round(ox + r.x * px), y: Math.round(oy + r.y * px), width: r.w * px, height: r.h * px, rotation: 0, hole: false })),
    behaviors: [{ name: "Greater difficult terrain", type: "modifyMovementCost", system: { difficulties: { walk: 3, travel: 3, fly: 1, swim: 1, burrow: 1, deploy: 1 } } }], flags: { [scope]: { gen, part: "steep" } } };
}

/** What a floor's furniture does in a fight, for the GM's line and for other modules: counts and each piece's part. */
export function fightSummary(floor, bounds = {}) {
  const pieces = (floor.pieces ?? []).map(p => ({ id: p.id, kind: p.kind, label: p.label, ...fightOf(p) })).filter(p => p.role);
  return { blocks: pieces.filter(p => p.role === "block").length, slows: pieces.filter(p => p.role === "slow").length,
    squares: slowRects(floor, bounds).reduce((m, r) => m + r.w * r.h, 0), ...(floor.steep?.length ? { steep: floor.steep.length } : {}), pieces: pieces.map(({ shape, ...q }) => q), ...wallsInAFight(floor) };
}
/** What a window is in a fight, by what is in it (surroundings.mjs `glazing`). */
export const WINDOWS = {
  shutters: { shots: "when open", said: "shutters, no pane: an arrow or a spell passes when they stand open" },
  small: { shots: "no", said: "small panes: stop an arrow and a spell, sight passes" },
  glass: { shots: "no", said: "glass panes: stop an arrow and a spell, sight passes" }
};
/** Castles part 2 (slice C): a castle's ways in a fight, on a floor that has them (nothing is added on one that hasn't): the gate's leaves
    and each portcullis with its state and numbers (`gates`: Hardness and HP; a portcullis's Athletics DC to lift it and DC to climb its
    bars), the murder holes' grates (`grates`, named: walked on, seen and struck through from the winch room) and the arrow slits
    (`slits`: where each is; greater cover for a creature shooting through one, Pathfinder's arrow slit). */
export function wallsInAFight(floor) {
  const out = {}, at = o => [(o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2];
  const ways = (floor.openings ?? []).filter(o => o.kind === "portcullis" || (o.stats && o.kind === "door"));
  const seen = new Set();
  const gates = ways.filter(o => !o.pair || (!seen.has(o.pair) && seen.add(o.pair))).map(o => ({ kind: o.kind === "portcullis" ? "portcullis" : "gate", label: o.label, at: at(o),
    state: o.locked ? "locked" : o.open ? "open" : "shut", ...(o.stats ?? {}) }));
  if (gates.length) out.gates = gates;
  const grates = (floor.pieces ?? []).filter(p => p.kind === "grate").map(p => ({ id: p.id, label: p.label, at: [p.x + p.w / 2, p.y + p.h / 2] }));
  if (grates.length) out.grates = grates;
  /* (0.17.0: a lone tower's too, which carry no building; until then its read told nobody it had any) */
  const slits = (floor.openings ?? []).filter(o => o.slit && !o.inner).map(o => ({ ...(o.bld ? { bld: o.bld } : {}), at: at(o), cover: "greater" }));
  if (slits.length) out.slits = slits;
  /* 0.16.0: the ways through a wall of solid stone, one square wide on purpose (a gate's passage stays two), and the recesses its windows and
     slits stand in, for the GM: who fits, and what a defender has there. The module's own reading (docs/features/fight.md) */
  const ring = (floor.rooms ?? []).filter(r => r.ring), thick = r => Math.max(r.w, r.h);
  const chokes = ring.filter(r => r.purpose === "wallpass" && !r.breach).map(r => ({ ...(r.bld ? { bld: r.bld } : {}), label: r.label, at: [r.x + r.w / 2, r.y + r.h / 2], long: thick(r) }));
  if (chokes.length) out.chokes = { ways: chokes, wide: 1, said: "a passage one square wide through a solid stone wall: one fights there at a time, and nothing Large or bigger gets through" };
  const nooks = ring.filter(r => r.purpose === "embrasure").length; if (nooks) out.recesses = { count: nooks, said: "a window's or a slit's recess in the thick wall: one square wide, stone on both sides, a defender's place" };
  /* 0.14.0: what is in each window, and what that means to an arrow or a spell. The module's own reading, for the GM (docs/features/fight.md):
     the walls Foundry gets are the same for every kind */
  if (!floor.ruin) { const n = {}; for (const o of floor.openings ?? []) if (o.kind === "window" && !o.inner && WINDOWS[o.glazing]) n[o.glazing] = (n[o.glazing] ?? 0) + 1;
    const list = Object.entries(n).map(([glazing, count]) => ({ glazing, count, ...WINDOWS[glazing] })); if (list.length) out.windows = list; }
  return out;
}
