/* The framed painting (0.7.1). A building that stands in a big stretch of open ground (a chapel or tomb house over a crypt that runs on
   under its yard) came back from Google about twice its size: the image model fills the picture with its subject, so the painted walls
   missed the walls in play (Rhea, 2026-12-14, 10:42 PM, on the 0.7.0 chapel). So such a floor is painted in two asks:
   - the ground round it (the surround): the whole floor photographed with no building on it, painted as open ground;
   - the building in its frame: the building and YARD squares of its yard round it, cut out as a place of its own and painted as any
     building is (the size every other building is painted at, which holds its walls), then checked as any building is;
   and the frame's painting is laid on the surround's at its exact squares, its outer edge blended over the yard.
   Below ground (a crypt's level) the same: the rooms and ROCK_MARGIN squares of rock in the frame, and plain rock round it.
   Pure: the unit tests run it. */
import { YARD } from "./brief.mjs";
import { kindOf } from "./catalog.mjs";
import { SEASON_WORDS } from "./yard.mjs";
import { agedRoofs, raceBelow, hasCloseUp } from "./place.mjs";
import { SITE_MARGIN } from "./site.mjs";
import { STONY_WALLS } from "./surroundings.mjs";
import { sheetOfPlace, roofStacks, roofShape, roofWords, coveringOf, COVERING, COVER_OLD } from "./roofsheet.mjs";
import { asLevel, groundSetting, kindShort, conditionOf, meansOf } from "./lived.mjs";

/** The share of the map a building's frame may cover and still be painted whole in one ask. */
export const FRAME_SHARE = 0.6;
/** How far in from the frame's edge (squares) its painting is blended into the surround's. */
export const BLEND = 0.8;

/** Squares of rock kept round an underground floor's rooms in its frame (0.7.1 live: given a crypt in a wide field of plain rock, Google
    painted a long stair passage, then a whole room, out in the rock; two squares hold the painted cut edge and leave it no room). */
export const ROCK_MARGIN = 2;

/** The frame round a floor's building (squares, whole): its rooms and YARD squares round them, inside the map; or null when the floor
    needs no frame (not a ground floor in its yard, or the frame would cover most of the map anyway). */
export function frameOf(place, floor) {
  const out = floor.outside ?? "yard", under = out === "rock" || out === "earth";
  if (!(under || (out === "yard" && (floor.elev ?? 0) === 0)) || !floor.rooms?.length) return null;
  const m = under ? ROCK_MARGIN : YARD;
  const x0 = Math.max(0, Math.min(...floor.rooms.map(r => r.x)) - m), y0 = Math.max(0, Math.min(...floor.rooms.map(r => r.y)) - m);
  const x1 = Math.min(place.cols, Math.max(...floor.rooms.map(r => r.x + r.w)) + m), y1 = Math.min(place.rows, Math.max(...floor.rooms.map(r => r.y + r.h)) + m);
  const R = { x: Math.floor(x0), y: Math.floor(y0), w: Math.ceil(x1) - Math.floor(x0), h: Math.ceil(y1) - Math.floor(y0), m };
  /* below ground the frame is always used when it leaves any rock out (the rock round it is plain, so nothing is lost) */
  return R.w * R.h <= (under ? 0.98 : FRAME_SHARE) * place.cols * place.rows ? R : null;
}

/** 0.8.2 (Rhea, 2026-12-17, card "Keep the ground floor's yard on a lone building's upper floors?": "Yes, same yard on every floor"): a lone
    building's upper floor is painted as a site's is, in a frame round the whole building (its ground floor's footprint, so a roof below
    an upper floor is in it too) and SITE_MARGIN squares round, laid on the ground floor's own finished painting; `up` marks it, `box` is the
    footprint the join keeps from the frame's painting (half a square round it). Null for any other floor. */
export function upperFrameOf(place, floor) {
  const g = place.floors[0];
  if ((floor.outside ?? "yard") !== "below" || !floor.rooms?.length || !g?.rooms?.length) return null;
  const m = SITE_MARGIN, bx0 = Math.min(...g.rooms.map(r => r.x)), by0 = Math.min(...g.rooms.map(r => r.y)), bx1 = Math.max(...g.rooms.map(r => r.x + r.w)), by1 = Math.max(...g.rooms.map(r => r.y + r.h));
  const x0 = Math.floor(Math.max(0, bx0 - m)), y0 = Math.floor(Math.max(0, by0 - m)), x1 = Math.ceil(Math.min(place.cols, bx1 + m)), y1 = Math.ceil(Math.min(place.rows, by1 + m));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, m, up: true, box: { x: bx0, y: by0, w: bx1 - bx0, h: by1 - by0 } };
}

/** 0.8.0: the frames of a floor, one a building: on a site (site.mjs) every building with rooms on the floor, its rooms and SITE_MARGIN
    squares round them (half the gap between buildings, so two frames never overlap), each carrying `bld`; on a lone building the one frame
    `frameOf` gives, or none. Painted in this order, each laid on the last. */
export function framesOf(place, floor) {
  if (place.ground) return [];   /* 0.22.0: open ground is one picture, whatever small room stands on it */
  if (place.open || place.post) return [];   /* 0.21.1: a camp is painted whole; 0.21.2: and an old road post */
  if (!place.site) { const R = frameOf(place, floor) ?? upperFrameOf(place, floor); return R ? [R] : []; }
  const out = floor.outside ?? "yard", m = out === "rock" || out === "earth" ? ROCK_MARGIN : SITE_MARGIN;
  /* 0.9.0 (Rhea, 2026-12-17, 11:46 AM, "Woun't the castle be done by floor?"): a castle's ground floor is one picture unless the brief asks
     for building by building (`frames`, for the comparison on the sample fort); its upper levels are framed on it, as a site's */
  if (place.castle && (floor.elev ?? 0) === 0 && !place.brief?.frames) return [];
  /* (the curtain wall's rooms belong to no building: painted with the ground, never framed) */
  const Rs = [...new Set(floor.rooms.map(r => r.bld))].filter(b => b != null).map(b => {
    /* (0.18.0: and a home's lower ranges, whose roofs its upper floor looks down on) */
    /* (a great tower's forebuilding is lower than the tower: its lean-to roof is in the picture of the floors above it) */
    const rs = [...floor.rooms.filter(r => r.bld === b), ...(out === "below" && (place.keep?.great || place.buildings.find(q => q.id === b)?.ranges) ? (floor.roofs ?? []).filter(r => r.bld === b) : [])];
    const x0 = Math.max(0, Math.min(...rs.map(r => r.x)) - m), y0 = Math.max(0, Math.min(...rs.map(r => r.y)) - m);
    const x1 = Math.min(place.cols, Math.max(...rs.map(r => r.x + r.w)) + m), y1 = Math.min(place.rows, Math.max(...rs.map(r => r.y + r.h)) + m);
    return { x: Math.floor(x0), y: Math.floor(y0), w: Math.ceil(x1) - Math.floor(x0), h: Math.ceil(y1) - Math.floor(y0), m, bld: b };
  });
  /* (a keep's landing at the head of an outside stair stands past its building's box: laid whole on the levels above too) */
  if (place.keep && out === "below") for (const R of Rs) { const rs = floor.rooms.filter(r => r.bld === R.bld), B = place.buildings.find(b => b.id === R.bld)?.box; if (!B) continue;
    const x = Math.min(B.x, ...rs.map(r => r.x)), y = Math.min(B.y, ...rs.map(r => r.y)), x1 = Math.max(B.x + B.w, ...rs.map(r => r.x + r.w)), y1 = Math.max(B.y + B.h, ...rs.map(r => r.y + r.h)); if (x < B.x || y < B.y || x1 > B.x + B.w || y1 > B.y + B.h) R.box = { x, y, w: x1 - x, h: y1 - y }; }
  /* 0.8.0 (Rhea, 2026-12-15, 4:06 PM, on the sample farm: "the ground is completely different between the two"): an upper floor keeps the
     ground floor's own painted yard, so a building with no floor this high gets a frame of its own in which only its roof is painted */
  /* (0.18.0: a home of several ranges with no floor this high: one frame round all its roofs) */
  const alone = new Map(); if (out === "below") for (const r of (floor.roofs ?? []).filter(r => r.bld != null && !Rs.some(R => R.bld === r.bld))) { const at = r.range ? r.bld : Symbol(), q = alone.get(at); if (!q) { alone.set(at, { ...r }); continue; }
    const x = Math.min(q.x, r.x), y = Math.min(q.y, r.y); Object.assign(q, { w: Math.max(q.x + q.w, r.x + r.w) - x, h: Math.max(q.y + q.h, r.y + r.h) - y, x, y }); }
  for (const r of alone.values()) {
    const x0 = Math.max(0, r.x - m), y0 = Math.max(0, r.y - m), x1 = Math.min(place.cols, r.x + r.w + m), y1 = Math.min(place.rows, r.y + r.h + m);
    Rs.push({ x: Math.floor(x0), y: Math.floor(y0), w: Math.ceil(x1) - Math.floor(x0), h: Math.ceil(y1) - Math.floor(y0), m, bld: r.bld, roof: true, ...(r.flat ? { flat: true, box: { x: r.x, y: r.y, w: r.w, h: r.h } } : {}) });
  }
  /* review 0.8.0 R-4: a yard piece reaching over a frame's edge would be cut there by the join, so the frame it reaches into grows to hold
     it whole (with half a square to spare), as long as it stays on the map and clear of the other frames; a few passes, as growing can
     reach the next piece */
  const hits = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  /* (a watermill's race runs the map's height like a path: ground, painted across every frame, never grown round) */
  /* (castles part 2, slice D: a roof's frame is the roof alone, never grown: its ask must be the same on every level it shows on) */
  for (let pass = 0; pass < 3; pass++) for (const p of floor.pieces.filter(q => isYard(floor, q) && q.kind !== "race")) {
    const i = Rs.findIndex(R => insideH(R, p.x + p.w / 2, p.y + p.h / 2)), j = i >= 0 ? i : Rs.findIndex(R => hits(R, p)), R = Rs[j];
    if (!R || (R.roof && !R.flat) || (p.x >= R.x && p.y >= R.y && p.x + p.w <= R.x + R.w && p.y + p.h <= R.y + R.h)) continue;
    const x0 = Math.max(0, Math.min(R.x, Math.floor(p.x - 0.5))), y0 = Math.max(0, Math.min(R.y, Math.floor(p.y - 0.5)));
    const x1 = Math.min(place.cols, Math.max(R.x + R.w, Math.ceil(p.x + p.w + 0.5))), y1 = Math.min(place.rows, Math.max(R.y + R.h, Math.ceil(p.y + p.h + 0.5)));
    const G = { ...R, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    if ((place.site === "inn" || place.site === "manor") && Math.max(G.w, G.h) > Math.max(30, R.w, R.h)) continue;   /* (0.20.0: as below, past 30 squares the piece is the ground's) */
    if (!Rs.some((Q, k) => k !== j && hits(G, Q))) Rs[j] = G;
  }
  /* castles part 2 (slice C): a wall tower or the gatehouse stands in the curtain, so its frame holds the wall round it (the curtain's
     stone, its walk with the braziers by the tower's doors, its parapet), its painting laid over the whole frame (`wall`; `box` the frame) */
  if (place.castle) for (const R of Rs) { const t = place.buildings?.find(b => b.id === R.bld)?.type; if (!R.roof && (t === "walltower" || t === "gatehouse")) { R.wall = true; R.box = { x: R.x, y: R.y, w: R.w, h: R.h }; } }
  /* castles part 3, run 3 (ledger L28-2): a castle's frame grows round an outdoor piece it would paint until the piece stands in its solid
     zone (SOLID_IN inside a blended side), as long as it stays on the map, reaches no other frame it didn't and the piece is then solid
     (the curtain's inner face may still cut it); what isn't is the ground painting's (`ownYard`) */
  const whole = place.castle || place.keep || place.site === "inn" || place.site === "manor";   /* (0.20.0: a great house's yard is painted again whole, so it takes the castles' rule) */
  if (whole) for (const p of floor.pieces.filter(q => outdoor(floor, q) && q.kind !== "race")) {
    const j = Rs.findIndex(R => paintsYard(place, R) && insideH(R, p.x + p.w / 2, p.y + p.h / 2)), R = Rs[j]; if (!R) continue;
    if (layOver(layOf(place, floor, { ...R, cut: [] }), p).lo >= SOLID_A) continue;
    const x0 = Math.max(0, Math.min(R.x, Math.floor(p.x - SOLID_IN))), y0 = Math.max(0, Math.min(R.y, Math.floor(p.y - SOLID_IN)));
    const x1 = Math.min(place.cols, Math.max(R.x + R.w, Math.ceil(p.x + p.w + SOLID_IN))), y1 = Math.min(place.rows, Math.max(R.y + R.h, Math.ceil(p.y + p.h + SOLID_IN)));
    const G = { ...R, x: x0, y: y0, w: x1 - x0, h: y1 - y0, ...(R.wall ? { box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } } : {}) };
    if (place.site && !place.castle && !place.keep && Math.max(G.w, G.h) > Math.max(30, R.w, R.h)) continue;   /* (30 squares are all one painting holds sharp: past that the piece is the ground's) */
    /* (no frame it didn't reach before: a castle's frames may already overlap at the corners, a wall tower's on the stable's) */
    if (!Rs.some((Q, k) => k !== j && hits(G, Q) && !hits(R, Q)) && layOver(layOf(place, floor, G), p).lo >= SOLID_A) Rs[j] = G;
  }
  /* castles part 3, run 2 (castle roofs from one painted sheet): a place whose roofs are laid from a sheet (`place.roofs`, a castle's) asks
     no roof frame: each pitched roof is laid by the module from the sheet (`sheetRoofs`, paint.mjs `joinFrame`); its flat wall top over the
     gate stays a frame. Taken out only here, after the frames grew, so every other frame is as it was */
  const sheet = sheetOfPlace(place);
  const list = shareTowers(place, floor, sheet ? Rs.filter(R => !R.roof || R.flat) : Rs, m);
  if (whole) ownYard(place, floor, list);   /* (0.10.0, the first painted tower house: its well and its muck heap half gone at a frame's edge) */
  return list;
}
/* whether a frame's own painting may hold a yard piece: not a pitched roof's (the roof alone) and not a tower set's (the tower alone) */
const paintsYard = (place, R) => !(R.roof && !R.flat) && !R.set && !(place.castle?.towers ?? []).some(t => t.set && t.id === R.bld);
/** Castles part 3, run 3 (ledger L28-2): the one owner of each outdoor piece of a castle's floor. A piece wholly in the solid zone of the
    frame its middle is in is that frame's (`R.own`, its ids: `framed` draws it, `yardOnly` leaves it out); any other is the ground
    painting's (drawn in the ground's photograph and words, left out of every frame's). Every frame's lay is then cut round each piece it
    doesn't own that it would cover (`R.cut`, the pieces' boxes: paint.mjs `joinFrame` cuts CUT_PAD round them), so each is laid whole by
    its one painting. Run 4 (review R4-2): the owners are checked again with the cuts applied (a cut round a ground piece may reach into a
    piece the same frame owns); a piece no longer laid whole by its owner goes to the ground and is cut too, until nothing changes (a few
    passes; each pass only takes owners away, so it ends). Run 4 (review R4-3): on a level laid on another's painting (`outside` "below")
    no ground painting draws anything, so a piece no frame owns goes to the frame whose lay covers most of it and is never cut, and an
    owned piece is never taken away. Sets `own` and `cut` on every frame of the list. Pure. */
function ownYard(place, floor, Rs) {
  const lays = Rs.map(R => layOf(place, floor, { ...R, cut: [] })), below = floor.outside === "below";
  const ps = floor.pieces.filter(p => outdoor(floor, p)), mine = new Map(), box = p => ({ x: r3f(p.x), y: r3f(p.y), w: r3f(p.w), h: r3f(p.h) });
  for (const p of ps) { const i = Rs.findIndex((R, k) => paintsYard(place, R) && insideH(R, p.x + p.w / 2, p.y + p.h / 2) && layOver(lays[k], p).lo >= SOLID_A); if (i >= 0) mine.set(p, i); }
  if (below) for (const p of ps) if (!mine.has(p)) {
    let best = -1, most = CLEAR_A; Rs.forEach((R, k) => { if (!paintsYard(place, R)) return; const a = layMean(lays[k], p); if (a > most) { most = a; best = k; } });
    if (best >= 0) mine.set(p, best);
  }
  for (let pass = 0; ; pass++) {
    Rs.forEach((R, i) => { R.cut = ps.filter(p => mine.get(p) !== i && (mine.has(p) || !below) && layOver(lays[i], p).hi > CLEAR_A).map(box); });
    const lost = below || pass >= 8 ? [] : [...mine].filter(([p, i]) => layOver(layOf(place, floor, Rs[i]), p).lo < SOLID_A).map(([p]) => p);
    if (!lost.length) break;
    for (const p of lost) mine.delete(p);
  }
  Rs.forEach((R, i) => { R.own = ps.filter(p => mine.get(p) === i).map(p => p.id); });
}

/** Castles part 3, run 2: the roofs of a floor laid from the place's roof sheet (roofsheet.mjs), each { x, y, w, h, bld, ridge, dim }: every
    pitched roof (not a flat wall top) of a place whose roofs are a sheet's; `dim` the darkening for the storeys it lies further down than
    the swatch's one (`ROOF_DIM` a storey), as a roof painted for the level a storey above it was laid. Empty for any other place. Pure. */
export function sheetRoofs(place, floor) {
  if (!sheetOfPlace(place)) return [];
  return (floor.roofs ?? []).filter(r => !r.flat).map(r => ({ x: r.x, y: r.y, w: r.w, h: r.h, bld: r.bld, ridge: r.ridge ?? (r.w >= r.h ? "x" : "y"), dim: Math.pow(ROOF_DIM, Math.max(0, (r.below ?? 1) - 1)), below: r.below ?? 1 }));
}

/** Castles part 3 (Rhea, 2026-12-19: "Yes, share one tower painting"): how far round a laid rectangle its painting reaches (squares): the
    half of a wall's band that stands outside the line it is drawn on. */
export const LAID_PAD = 0.5;
/** Castles part 3: the squares of a wall tower's frame its painting is laid on, the same under its set's transform for every tower of the
    set: its own box, the curtain's stone and walk in the frame, and its walk braziers, each LAID_PAD round, inside the frame. Anything else
    in the frame (the ward's ground, a privy, a path, trees) stays the ground painting's. */
export function laidOf(floor, R, t, I = null) {
  /* (no pad on a side along the curtain's inner face `I`: the ward beside it may hold another building's wall, which differs from tower to
     tower; the ground painting's own wall top shows that half band) */
  const pad = (r, inner = false) => { const no = k => inner && I && k, L = no(Math.abs(r.x - I.x - I.w) < 1e-6) ? 0 : LAID_PAD, Rt = no(Math.abs(r.x + r.w - I.x) < 1e-6) ? 0 : LAID_PAD,
      T = no(Math.abs(r.y - I.y - I.h) < 1e-6) ? 0 : LAID_PAD, B = no(Math.abs(r.y + r.h - I.y) < 1e-6) ? 0 : LAID_PAD;
    return clip({ x: 0, y: 0, w: R.w, h: R.h }, { x: r.x - R.x - L, y: r.y - R.y - T, w: r.w + L + Rt, h: r.h + T + B }); };
  const wall = floor.rooms.filter(r => r.bld == null && r.zone === "wall" && (r.purpose === "curtain" || r.purpose === "walk")).map(r => clip(R, r)).filter(Boolean).map(r => ({ ...r, x: r.x + R.x, y: r.y + R.y }));
  const braz = floor.pieces.filter(p => p.bld == null && String(p.id ?? "").startsWith(`walk-brazier-${t.id}-`));
  return [pad({ x: t.x, y: t.y, w: t.w, h: t.h }), ...wall.map(r => pad(r, true)), ...braz.map(r => pad(r))].filter(Boolean).map(r => ({ x: r3f(r.x + R.x), y: r3f(r.y + R.y), w: r3f(r.w), h: r3f(r.h) }));
}
const r3f = v => Math.round(v * 1000) / 1000;
/** Castles part 3: the towers of a set (castle.mjs `TOWER_SETS`) share one painting. On a floor, every tower's frame is its box and the
    margin round it (never grown round a yard piece, so the frames of a set are the same size), with the squares its painting is laid on
    (`laid`); the master's frame (`set`) is the one ask and carries every other tower of its set as a copy ({ bld, R, m, laid }), which is
    no ask and no frame of its own: the join lays the master's kept painting on each copy through its transform (paint.mjs `joinFrame`).
    Every other frame as it was. Pure. */
function shareTowers(place, floor, Rs, m) {
  const T = new Map((place.castle?.towers ?? []).filter(t => t.set).map(t => [t.id, t])); if (!T.size) return Rs;
  for (const R of Rs) { const t = T.get(R.bld); if (!t || R.roof) continue;
    Object.assign(R, { x: t.x - m, y: t.y - m, w: t.w + 2 * m, h: t.h + 2 * m, box: { x: t.x - m, y: t.y - m, w: t.w + 2 * m, h: t.h + 2 * m } }); R.laid = laidOf(floor, R, t, place.castle.inner); }
  const tower = R => (R.roof ? null : T.get(R.bld));
  /* the laid squares are the same for every tower of the set: on a grid of half squares, what every tower's own laid squares leave clear of
     anything not its own (another building and the half square round it, a ward piece, a path), seen from the master through each one's
     transform; each tower's laid squares are that, laid through its own transform. A tower's own stone is always laid (the first painted keep
     castle: the half square round the hall took the inner corner off all four towers, and the ward's ground showed through the masonry) */
  for (const R of Rs) { const t = tower(R); if (!t || t.master !== R.bld) continue;
    const set = Rs.filter(Q => tower(Q)?.master === R.bld), N = Math.round(R.w * 2), H = Math.round(R.h * 2), keep = new Uint8Array(N * H).fill(1);
    for (const Q of set) { const q = tower(Q), bad = foreignOf(place, floor, q), cc = [q.x + q.w / 2, q.y + q.h / 2], cm = [t.x + t.w / 2, t.y + t.h / 2];
      for (let j = 0; j < H; j++) for (let i = 0; i < N; i++) { const u = R.x + (i + 0.5) / 2 - cm[0], v = R.y + (j + 0.5) / 2 - cm[1], x = cc[0] + q.m[0] * u + q.m[1] * v, y = cc[1] + q.m[2] * u + q.m[3] * v;
        if (!Q.laid.some(r => inRect(r, x, y)) || (!inRect(q, x, y) && bad.some(r => inRect(r, x, y)))) keep[j * N + i] = 0; } }
    const common = cellsToRects(keep, N, H, R.x, R.y);
    for (const Q of set) { const q = tower(Q), cm = [t.x + t.w / 2, t.y + t.h / 2], cc = [q.x + q.w / 2, q.y + q.h / 2];
      Q.laid = common.map(r => { const a = [cc[0] + q.m[0] * (r.x - cm[0]) + q.m[1] * (r.y - cm[1]), cc[1] + q.m[2] * (r.x - cm[0]) + q.m[3] * (r.y - cm[1])], b = [cc[0] + q.m[0] * (r.x + r.w - cm[0]) + q.m[1] * (r.y + r.h - cm[1]), cc[1] + q.m[2] * (r.x + r.w - cm[0]) + q.m[3] * (r.y + r.h - cm[1])];
        return { x: r3f(Math.min(a[0], b[0])), y: r3f(Math.min(a[1], b[1])), w: r3f(Math.abs(b[0] - a[0])), h: r3f(Math.abs(b[1] - a[1])) }; }); } }
  for (const R of Rs) { const t = tower(R); if (!t || t.master !== R.bld) continue;
    R.set = t.set; R.copies = Rs.filter(Q => Q !== R && tower(Q)?.master === R.bld).map(Q => ({ bld: Q.bld, R: { x: Q.x, y: Q.y, w: Q.w, h: Q.h }, m: tower(Q).m, laid: Q.laid })); }
  return Rs.filter(R => { const t = tower(R); return !t || t.master === R.bld || !Rs.some(Q => Q.bld === t.master); });
}
const inRect = (r, x, y) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h;
/** Castles part 3: what in a tower's frame is not the tower's or the wall's: every other building's rooms and roofs with the half square
    round them (their walls' bands), the ward's pieces (any piece of no building but the tower's own walk braziers) and the paths. */
function foreignOf(place, floor, t) {
  const pad = (r, k) => ({ x: r.x - k, y: r.y - k, w: r.w + 2 * k, h: r.h + 2 * k });
  return [...floor.rooms.filter(r => r.bld != null && r.bld !== t.id).map(r => pad(r, LAID_PAD)), ...(floor.roofs ?? []).filter(r => r.bld !== t.id).map(r => pad(r, LAID_PAD)),
    ...floor.pieces.filter(p => p.bld == null && !String(p.id ?? "").startsWith(`walk-brazier-${t.id}-`)).map(p => pad(p, 0.1)), ...(floor.outside === "below" ? [] : place.yard?.paths ?? [])];
}
/** Half-square cells (row by row, `N` across, `H` down, from x0, y0) as rectangles: each row's runs, joined down while they match. */
function cellsToRects(keep, N, H, x0, y0) {
  const out = [], open = new Map();
  for (let j = 0; j <= H; j++) {
    const runs = []; if (j < H) for (let i = 0; i < N; i++) if (keep[j * N + i] && (i === 0 || !keep[j * N + i - 1])) { let e = i; while (e + 1 < N && keep[j * N + e + 1]) e++; runs.push(`${i},${e}`); }
    for (const [k, r] of [...open]) if (!runs.includes(k)) { out.push(r); open.delete(k); }
    for (const k of runs) if (open.has(k)) open.get(k).h += 0.5; else { const [i, e] = k.split(",").map(Number); open.set(k, { x: x0 + i / 2, y: y0 + j / 2, w: (e - i + 1) / 2, h: 0.5 }); }
  }
  return out.sort((a, b) => a.y - b.y || a.x - b.x);
}
/** Castles part 3: a copy's transform as a canvas transform `[a, b, c, d, e, f]` (`setTransform`) that draws the master's frame `Rm` (in
    the map's squares times `s` pixels) onto the copy's frame `Rc` turned by `m` about their middles. Pure. */
export function copyTransform(Rm, Rc, m, s) {
  const cm = [Rm.x + Rm.w / 2, Rm.y + Rm.h / 2], cc = [Rc.x + Rc.w / 2, Rc.y + Rc.h / 2];
  return [m[0], m[2], m[1], m[3], s * (cc[0] - (m[0] * cm[0] + m[1] * cm[1])), s * (cc[1] - (m[2] * cm[0] + m[3] * cm[1]))];
}

/* ---------- castles part 3, run 3 (ledger L28-2): what a frame's join lays, and which painting paints each outdoor piece ----------
   On the first paid fort the stable's trough (in the fading part of the stable frame's margin) and the privy (across the storehouse's and
   the stable's frames) were in no laid picture: each frame's painting held them, but the join faded them out, and the ground painting
   (rightly) leaves out a piece inside a frame. The join's mask, as paint.mjs `joinFrame` draws it: the frame's rectangle with a sharp
   rectangle LAY_IN inside each blended side (none along the map's edge), cut to the building and half a square on a site's upper floor,
   to a blur's half-width inside the curtain's inner face in a castle, blurred by LAY_SIGMA; a tower set's laid squares blurred by
   LAID_BLUR; and (castles) the boxes of the pieces it must leave to another painting cut out, CUT_PAD round, blurred by CUT_BLUR. */
/** The blur's half-width (standard deviation, squares) on a frame's laid edge. */
export const LAY_SIGMA = BLEND / 2;
/** How far inside a blended side the join's sharp rectangle stands (squares): the mask has faded to nothing at the frame's own edge. */
export const LAY_IN = 2.5 * LAY_SIGMA;
/** Castles part 3: the half-width of the blur on the edge of a tower set's laid squares (squares). */
export const LAID_BLUR = 0.12;
/** Castles part 3, run 3: a piece another painting paints is cut out of a frame's lay: a rectangle CUT_PAD round its box, blurred by
    CUT_BLUR. Run 4 (review R4-1: at 0.3 and 0.1 the hole was nearly hard-edged, an off-tone rectangle of the other painting's ground round
    the privy): a feather. The box and a tenth of a square round it stay the owner's (the cut 0.95 or more there, corners too), and the lay
    comes back over about half a square (the cut 0.05 or less from 0.65 out). */
export const CUT_PAD = 0.4, CUT_BLUR = 0.15;
/** The laid share at or above which a point is in a frame's solid zone, and at or below which no frame's painting covers it. */
export const SOLID_A = 0.95, CLEAR_A = 0.05;
/** How far inside a blended side of a frame its solid zone begins (squares): the sharp rectangle and two blur widths. */
export const SOLID_IN = LAY_IN + 2 * LAY_SIGMA;
/** How far inside the curtain's inner face a castle building's solid zone begins (squares): its lay's line a blur's half-width in, and
    two blur widths. */
export const FACE_SOLID = 3 * LAY_SIGMA;
/** How far round a site building's box its frame's lay reaches (squares) while the frame isn't grown: SITE_MARGIN, less LAY_IN, and two
    blur widths past the sharp rectangle, where the lay is under CLEAR_A. */
export const FRAME_REACH = SITE_MARGIN - LAY_IN + 2 * LAY_SIGMA;

/** 0.10.0 (the first painted tower house: a keep's buildings stand wall to wall, so each one's painting faded grass over the edge of the
    next, and the byre's over the yard wall): the squares a keep's frame never lays on, `off` (every other building's own, a wall's half
    thickness round them, and the yard wall's stone) less `own` (the building's own squares). Cut hard: the line falls on the wall the two
    share. A yard piece's cut (`R.cut`) stops at the building's own wall too: a bench against the tower took a bite out of it; within the
    wall's outer half only the piece itself and PIECE_PAD round it are cut. The second painting: where two buildings' strips met at a corner
    each frame was cut for the other and the bare ground showed as a pale chip, so inside a building's own strip only the next one's
    squares themselves are cut; and the yard wall fills its squares, so it takes no strip (a pale line ran along its foot). A castle's
    buildings too, where one stands in another's frame (the first painted keep castle: the gatehouse's margin faded grass over the barracks'
    end wall and a bed, the smithy's over the storehouse; every medium and great castle lost 6 to 10 squares of a building so). Null for any
    other place, and for a castle's building with no neighbour in its frame. Pure. */
export const OFF_PAD = 0.17, PIECE_PAD = 0.1;
export function keepOff(place, floor, R) {
  if (!(place.keep || place.castle) || R.bld == null) return null;
  const g = place.keep ? place.keepGround ?? place.floors?.[0] ?? floor : floor, rooms = [...g.rooms, ...(floor === g ? [] : floor.rooms)], at = r => ({ x: r.x, y: r.y, w: r.w, h: r.h });
  const own = [...rooms.filter(r => r.bld === R.bld), ...(floor.roofs ?? []).filter(r => r.bld === R.bld)].map(at);
  const off = [...rooms.filter(r => (r.bld != null && r.bld !== R.bld) || (place.keep && r.bld == null && r.solid)), ...(floor.roofs ?? []).filter(r => r.bld != null && r.bld !== R.bld)].map(r => ({ ...at(r), pad: r.bld == null ? 0 : OFF_PAD }))
    .filter(r => r.x - OFF_PAD < R.x + R.w && R.x < r.x + r.w + OFF_PAD && r.y - OFF_PAD < R.y + R.h && R.y < r.y + r.h + OFF_PAD);
  /* a castle's building with no neighbour in its frame is joined as it always was */
  return place.keep || off.length ? { off, own } : null;
}
/** The sharp rectangle (squares, { x0, y0, x1, y1 }) of a frame's lay before the blur, exactly as paint.mjs `joinFrame` draws it. `tight`:
    a site's (or a lone building's) upper floor, where only the building and half a square round it are laid. Pure. */
export function laySharp(place, R, { tight = false } = {}) {
  const edge = { l: R.x <= 0, t: R.y <= 0, r: R.x + R.w >= place.cols, btm: R.y + R.h >= place.rows };
  let x0 = R.x + (edge.l ? -LAY_IN : LAY_IN), y0 = R.y + (edge.t ? -LAY_IN : LAY_IN), x1 = R.x + R.w - (edge.r ? -LAY_IN : LAY_IN), y1 = R.y + R.h - (edge.btm ? -LAY_IN : LAY_IN);
  const B = tight ? R.box ?? place.buildings?.find(x => x.id === R.bld)?.box : null;
  if (B) { x0 = Math.max(x0, B.x - 0.5); y0 = Math.max(y0, B.y - 0.5); x1 = Math.min(x1, B.x + B.w + 0.5); y1 = Math.min(y1, B.y + B.h + 0.5);
    /* (a keep's building laid whole up to the wall it shares with the next: that side isn't drawn in, `keepOff` cuts it at the wall) */
    if (place.keep) for (const Q of place.buildings.filter(q => q.id !== R.bld).map(q => q.box)) {
      const ys = Q.y < B.y + B.h && B.y < Q.y + Q.h, xs = Q.x < B.x + B.w && B.x < Q.x + Q.w;
      if (ys && Math.abs(Q.x + Q.w - B.x) < 0.01) x0 = R.x + LAY_IN; if (ys && Math.abs(Q.x - B.x - B.w) < 0.01) x1 = R.x + R.w - LAY_IN;
      if (xs && Math.abs(Q.y + Q.h - B.y) < 0.01) y0 = R.y + LAY_IN; if (xs && Math.abs(Q.y - B.y - B.h) < 0.01) y1 = R.y + R.h - LAY_IN; } }
  /* 0.9.0 (Fable review 23, C4-3): in a castle a building's painting is laid only inside the curtain's inner face (a blur's half-width in from
     it), or to the building's own outer side where it stands in the wall; a wall tower's or the gatehouse's frame is laid whole */
  const I = place.castle?.inner, CB = I && !R.flat && !R.wall ? place.buildings?.find(x => x.id === R.bld)?.box : null;
  if (CB) { x0 = Math.max(x0, CB.x <= I.x + 0.01 ? CB.x : I.x + LAY_SIGMA); y0 = Math.max(y0, CB.y <= I.y + 0.01 ? CB.y : I.y + LAY_SIGMA);
    x1 = Math.min(x1, CB.x + CB.w >= I.x + I.w - 0.01 ? CB.x + CB.w : I.x + I.w - LAY_SIGMA); y1 = Math.min(y1, CB.y + CB.h >= I.y + I.h - 0.01 ? CB.y + CB.h : I.y + I.h - LAY_SIGMA); }
  return { x0, y0, x1, y1, edge };
}
/** What a frame's join lays on `floor`: one layer for its own painting and one for each tower that copies it (castles part 3), each
    { F (the frame's squares: nothing is laid outside them), sharp, laid (rectangles, or null), cut (rectangles) }. Pure. */
export function layOf(place, floor, R) {
  const tight = (!!place.site || !!R.up) && floor.outside === "below", cut = R.cut ?? [];
  const own = { F: { x: R.x, y: R.y, w: R.w, h: R.h }, sharp: laySharp(place, R, { tight }), laid: R.laid ?? null, cut, off: keepOff(place, floor, R) };
  return [own, ...(R.copies ?? []).map(cp => { const Q = cp.R, e = { l: Q.x <= 0, t: Q.y <= 0, r: Q.x + Q.w >= place.cols, btm: Q.y + Q.h >= place.rows };
    return { F: Q, sharp: { x0: Q.x + (e.l ? -LAY_IN : LAY_IN), y0: Q.y + (e.t ? -LAY_IN : LAY_IN), x1: Q.x + Q.w - (e.r ? -LAY_IN : LAY_IN), y1: Q.y + Q.h - (e.btm ? -LAY_IN : LAY_IN), edge: e }, laid: cp.laid ?? null, cut }; })];
}
/* the normal distribution's integral (Abramowitz and Stegun 7.1.26, within 1.5e-7), and a blurred rectangle's value at a point */
const Phi = z => { const t = 1 / (1 + 0.3275911 * Math.abs(z) / Math.SQRT2), y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z / 2); return z >= 0 ? (1 + y) / 2 : (1 - y) / 2; };
const blurred = (x0, y0, x1, y1, sg, x, y) => (x1 <= x0 || y1 <= y0 ? 0 : (Phi((x - x0) / sg) - Phi((x - x1) / sg)) * (Phi((y - y0) / sg) - Phi((y - y1) / sg)));
/** The share of a frame's painting a layer of `layOf` lays at the point (x, y), 0 to 1: the blurred sharp rectangle, times the blurred laid
    squares, less the blurred cuts. Run 4 (review R4-2): the cuts combine as the canvas lays them: joinFrame draws each cut's rectangle on
    one mask with the blur filter on, and a canvas filters each draw by itself and lays it over the last (source-over), so the mask is 1
    less the product of (1 less each blurred cut), and `destination-out` leaves the lay times that product; exact, not a bound. Pure. */
export function layAlpha(L, x, y) {
  if (x < L.F.x || x > L.F.x + L.F.w || y < L.F.y || y > L.F.y + L.F.h) return 0;
  const by = (r, p) => x > r.x - p && x < r.x + r.w + p && y > r.y - p && y < r.y + r.h + p;
  if (L.off && !L.off.own.some(r => by(r, 0)) && L.off.off.some(r => by(r, L.off.own.some(q => by(q, OFF_PAD)) ? 0 : r.pad))) return 0;
  let a = blurred(L.sharp.x0, L.sharp.y0, L.sharp.x1, L.sharp.y1, LAY_SIGMA, x, y);
  if (L.laid) a *= Math.min(1, L.laid.reduce((s, r) => s + blurred(r.x, r.y, r.x + r.w, r.y + r.h, LAID_BLUR, x, y), 0));
  if (L.off?.own.some(r => by(r, 0))) return a;
  if (L.off?.own.some(r => by(r, OFF_PAD))) return L.cut.some(r => by(r, PIECE_PAD)) ? 0 : a;
  for (const r of L.cut) a *= 1 - Math.min(1, blurred(r.x - CUT_PAD, r.y - CUT_PAD, r.x + r.w + CUT_PAD, r.y + r.h + CUT_PAD, CUT_BLUR, x, y));
  return a;
}
/* points over a piece's box (a 6 by 6 grid, a hair inside its edges) */
const samplesOf = p => { const out = [], e = 0.02; for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) out.push([p.x + e + (p.w - 2 * e) * i / 5, p.y + e + (p.h - 2 * e) * j / 5]); return out; };
/** The least and most share a frame's lay gives over a piece's box (any of its layers, at each point the most). Pure. */
export function layOver(Ls, p) {
  let lo = 1, hi = 0; for (const [x, y] of samplesOf(p)) { const a = Math.max(...Ls.map(L => layAlpha(L, x, y))); lo = Math.min(lo, a); hi = Math.max(hi, a); }
  return { lo, hi };
}
/* the mean share a frame's lay gives over a piece's box (run 4, R4-3: which frame covers most of a piece on an upper level) */
const layMean = (Ls, p) => { const xs = samplesOf(p); return xs.reduce((s, [x, y]) => s + Math.max(...Ls.map(L => layAlpha(L, x, y))), 0) / xs.length; };
/** An outdoor piece, for the one-owner rule: a yard piece (`isYard`) that belongs to no building (the ward's or the yard's dressing: a
    trough, a privy, a well). A building's own pieces outside its rooms (its chimney stacks, a lone house's too) are painted with it. */
export const outdoor = (floor, p) => p.bld == null && p.kind !== "chimney" && isYard(floor, p);
const frameName = R => `${R.bld ?? "frame"}${R.roof ? " roof" : ""}${R.set ? ` (set ${R.set})` : ""}`;
/** Castles part 3, run 3 (ledger L28-2): the one rule: every outdoor piece (`outdoor`: a yard piece of no building) of a framed floor is painted by exactly one painting and
    laid whole. For each: the paintings whose words and photograph hold it (`by`: each frame `framed` keeps it in, and "ground" when the
    ground painting's `yardOnly` keeps it), and `whole`: its one painter's lay covers all of it (a frame: at least SOLID_A over its box;
    every other frame at most CLEAR_A over it, as they are laid on it after; the ground: every frame at most CLEAR_A). A floor with no frame
    gives none; on an upper level (laid on a lower level's finished painting) the ground paints nothing. The real code, not a copy:
    `framesOf`, `framed`, `yardOnly`, and `layOf` from the join's own numbers. Pure. */
export function yardOwners(place, floor) {
  const Rs = framesOf(place, floor); if (!Rs.length) return [];
  const ground = (floor.outside ?? "yard") !== "below" ? new Set(yardOnly(floor, place.site ? Rs : Rs[0]).pieces.map(p => p.id)) : new Set();
  const views = Rs.map(R => new Set(framed(place, floor, R).floor.pieces.map(p => p.id))), lays = Rs.map(R => layOf(place, floor, R));
  return floor.pieces.filter(p => outdoor(floor, p)).map(p => {
    const fs = Rs.map((R, i) => (views[i].has(p.id) ? i : -1)).filter(i => i >= 0), g = ground.has(p.id), by = [...fs.map(i => frameName(Rs[i])), ...(g ? ["ground"] : [])];
    const over = lays.map(Ls => layOver(Ls, p)), mine = by.length === 1 ? (g ? -1 : fs[0]) : null;
    const whole = mine != null && (mine < 0 || over[mine].lo >= SOLID_A) && over.every((o, i) => i === mine || o.hi <= CLEAR_A);
    return { id: p.id, kind: p.kind, box: { x: p.x, y: p.y, w: p.w, h: p.h }, by, whole, ...(whole ? {} : { lay: Object.fromEntries(over.map((o, i) => [frameName(Rs[i]), [+o.lo.toFixed(3), +o.hi.toFixed(3)]]).filter(([, v]) => v[1] > 0.001)) }) };
  });
}

/** 0.8.0: a piece of the yard (anything outside every room: an outside kind, or the trough or bench a yard puts down), painted by the frame
    its middle is in or else by the ground (review 0.8.0 R-3) */
export const isYard = (floor, p) => kindOf(p).outside || !floor.rooms.some(r => p.x < r.x + r.w && r.x < p.x + p.w && p.y < r.y + r.h && r.y < p.y + p.h);
/* half-open, so a middle on the line two site frames share is in one of them only (review 0.8.0 R-6) */
const insideH = (R, x, y) => x >= R.x && x < R.x + R.w && y >= R.y && y < R.y + R.h;

const inside = (R, x, y) => x >= R.x && x <= R.x + R.w && y >= R.y && y <= R.y + R.h;
const pt = (R, [x, y]) => [x - R.x, y - R.y];
/** The part of wall `w` that lies on an edge of room `r`, or null. */
function partOnEdge(w, r) {
  const h = w.a[1] === w.b[1], c = h ? w.a[1] : w.a[0], lo = Math.min(h ? w.a[0] : w.a[1], h ? w.b[0] : w.b[1]), hi = Math.max(h ? w.a[0] : w.a[1], h ? w.b[0] : w.b[1]), e = h ? [r.y, r.y + r.h] : [r.x, r.x + r.w], s = h ? [r.x, r.x + r.w] : [r.y, r.y + r.h];
  const a = Math.max(lo, s[0]), b = Math.min(hi, s[1]); if (!e.includes(c) || !(b > a)) return null;
  return { ...w, a: h ? [a, c] : [c, a], b: h ? [b, c] : [c, b] };
}
/** A path or other rectangle clipped to the frame and moved into its squares, or null when none of it is inside. */
function clip(R, r) {
  const x0 = Math.max(r.x, R.x), y0 = Math.max(r.y, R.y), x1 = Math.min(r.x + r.w, R.x + R.w), y1 = Math.min(r.y + r.h, R.y + R.h);
  return x1 > x0 && y1 > y0 ? { ...r, x: x0 - R.x, y: y0 - R.y, w: x1 - x0, h: y1 - y0 } : null;
}

/** A watermill's race through the frame, its wheel moved with it, or null when none of it is inside. */
function raceIn(R, race) {
  const c = clip(R, race), { wheel: q, ...rest } = c ?? {}; if (!c) return null;
  if (rest.spill) { const [runs, legs] = [rest.spill.runs, rest.spill.legs].map(l => l.map(p => clip(R, p)).filter(Boolean)); if (runs.length) rest.spill = { runs, legs }; else delete rest.spill; }   /* (0.15.0) */
  return q && inside(R, q.x + q.w / 2, q.y + q.h / 2) ? { ...rest, wheel: { ...q, x: q.x - R.x, y: q.y - R.y } } : "wheel" in race ? { ...rest, wheel: null } : rest;
}
/** The place and floor seen through the frame `R`: a place of its own, `R.w` by `R.h` squares, with only this floor, everything moved by
    (-R.x, -R.y), and only the pieces and lights whose middle is inside. Every check, prompt and photograph works on it unchanged. */
export function framed(place, floor, R) {
  if (R?.set) return sharedView(place, floor, R);
  /* castles part 2, slice D (a roof painted once): a roof's frame is seen from the lowest level its roof shows on, whichever level asks, so
     its photograph and its words are the same on every level and the store answers the second and third free (`roofHome`) */
  const home = roofHome(place, floor, R); if (home) floor = home.floor;
  const f = JSON.parse(JSON.stringify(floor));
  f.at = [(floor.at?.[0] ?? 0) + R.x, (floor.at?.[1] ?? 0) + R.y];   /* where its squares sit on the map (place.mjs `wallHeight`) */
  /* 0.8.0: a site's frame holds its own building only (the others are painted in theirs): its rooms, walls, openings, pieces, lights and
     stairs, and the yard's pieces whose middle is in the frame; the painter's words are that building's (a farmhouse, a barn) */
  const B = R.bld != null ? place.buildings?.find(b => b.id === R.bld) : null;
  if (R.bld != null) {
    /* 0.9.0 (Fable review 20, C1-1): a castle's walk over the gate is a flat stone top framed on its own; its frame keeps the wall's own
       rooms and walls round it, so the photograph shows the wall top there and not open ground */
    const own = x => x.bld === R.bld, wallToo = x => own(x) || (R.flat && (x.zone === "wall" || (x.bld == null && x.kind && x.a))) || (R.wall && x.bld == null && (x.zone === "wall" || (x.kind && x.a))) || (place.keep && !home && x.bld == null && (x.solid || x.kind === "barmkin"));   /* (a keep's lean-to backs onto the yard wall) */
    /* 0.10.0: and shares its end wall with the next lean-to, which holds it: drawn in both frames (the stable and the brewhouse were photographed open to the grass) */
    const shared = place.keep && !home ? f.walls.filter(w => w.bld != null && !own(w)).flatMap(w => f.rooms.filter(r => own(r) && !r.solid).map(r => partOnEdge(w, r)).filter(Boolean)).map(w => ({ ...w, bld: R.bld })) : [];
    f.rooms = f.rooms.filter(wallToo); f.walls = [...f.walls.filter(wallToo), ...shared]; f.openings = f.openings.filter(own); f.lights = (f.lights ?? []).filter(own);
    /* a yard piece goes with the frame its middle is in, whoever's it is (frames never overlap, so it is painted once) */
    /* (the first painted keep castle: a stack goes with its own building: the smithy's stood in the corner of the storehouse's photograph, and the storehouse was painted with a chimney) */
    /* castles part 3, run 3 (ledger L28-2): in a castle an outdoor piece is drawn by the frame that owns it (`ownYard`), else by the ground */
    f.pieces = f.pieces.filter(p => R.own && outdoor(floor, p) ? !home && R.own.includes(p.id) : isYard(floor, p) || ((R.flat || R.wall) && p.bld == null) ? !home && !(p.kind === "chimney" && p.bld != null && !own(p)) && insideH(R, p.x + p.w / 2, p.y + p.h / 2) : own(p));   /* (a roof's frame: the roof alone) */
    if (f.roofs) f.roofs = f.roofs.filter(own);
    /* 0.8.2 (0.8.0 live: the miller's house's chimney didn't show on its roof from the mill's upper floor): a roof's frame keeps the stacks
       of its building, rising through the roof as they do on the ground floor */
    /* (0.15.0: the roof's own list of them; a place from before has none, and its ground floor's chimneys stand in) */
    if (R.roof) { const own1 = roofStacks(f); f.pieces.push(...(own1.length ? own1.map(({ over, ...p }) => ({ ...p, bld: R.bld })) : (place.floors[0]?.pieces ?? []).filter(p => p.kind === "chimney" && own(p))).map(p => ({ ...JSON.parse(JSON.stringify(p)), id: `${f.id}-${p.id}`, roofStack: true }))); }
    for (const r of f.roofs ?? []) delete r.stacks;
  }
  for (const r of f.rooms) { r.x -= R.x; r.y -= R.y; }
  for (const w of f.walls ?? []) { w.a = pt(R, w.a); w.b = pt(R, w.b); }
  for (const o of f.openings ?? []) { o.a = pt(R, o.a); o.b = pt(R, o.b); }
  f.pieces = f.pieces.filter(p => inside(R, p.x + p.w / 2, p.y + p.h / 2)).map(p => ({ ...p, x: p.x - R.x, y: p.y - R.y }));
  f.lights = (f.lights ?? []).filter(l => inside(R, l.x, l.y)).map(l => ({ ...l, x: l.x - R.x, y: l.y - R.y }));
  /* 0.8.2: a flight's place kept bare for its close-up (place.mjs `forPainter`), in the frame's own squares, only the frame's own flights */
  if (f.later) f.later = home ? [] : f.later.filter(b => inside(R, b.x + b.w / 2, b.y + b.h / 2)).map(b => ({ ...b, x: b.x - R.x, y: b.y - R.y }));
  if (f.roofs) f.roofs = f.roofs.map(r => { const c = clip(R, r); if (c?.stacks) c.stacks = c.stacks.filter(s => inside(R, s.x + s.w / 2, s.y + s.h / 2)).map(s => ({ ...s, x: s.x - R.x, y: s.y - R.y })); return c; }).filter(Boolean);
  const yard = place.yard ? { ...place.yard, paths: (place.yard.paths ?? []).map(p => clip(R, p)).filter(Boolean), ...(place.yard.patches ? { patches: place.yard.patches.map(p => clip(R, p)).filter(Boolean) } : {}) } : place.yard;
  const stairs = (place.stairs ?? []).filter(s => R.bld == null || s.bld === R.bld).map(s => ({ ...s, x: s.x - R.x, y: s.y - R.y }));
  const words = B ? { kind: B.kind, site: null, buildings: [B], ...(place.site === "inn" || place.site === "manor" ? { great: true } : {}) } : {};   /* (`great`: its words may be said shorter, place.mjs `tightly`) */
  /* (a keep's upper levels are seen over its yard: the ground goes with the view, in the map's own squares) */
  if (place.keep && f.outside === "below") words.keepGround = JSON.parse(JSON.stringify(place.keepGround ?? place.floors[0]));
  return { place: { ...JSON.parse(JSON.stringify({ ...place, floors: [] })), cols: R.w, rows: R.h, floors: [f], yard, stairs, ...(place.race ? { race: raceIn(R, place.race) } : {}), ...words }, floor: f };
}

/** A wall segment clipped to the frame and moved into its squares, or null when none of it is inside (castles part 3). */
function clipSeg(R, w) {
  const h = w.a[1] === w.b[1], l = h ? w.a[1] : w.a[0], t0 = Math.min(h ? w.a[0] : w.a[1], h ? w.b[0] : w.b[1]), t1 = Math.max(h ? w.a[0] : w.a[1], h ? w.b[0] : w.b[1]);
  if (h ? l < R.y || l > R.y + R.h : l < R.x || l > R.x + R.w) return null;
  const a = Math.max(t0, h ? R.x : R.y), b = Math.min(t1, h ? R.x + R.w : R.y + R.h); if (!(b > a)) return null;
  return h ? { ...w, a: [a - R.x, l - R.y], b: [b - R.x, l - R.y] } : { ...w, a: [l - R.x, a - R.y], b: [l - R.x, b - R.y] };
}
/** Castles part 3 (a tower set's one painting): the master tower's frame seen alone, so its photograph, words and look are the same in
    every castle of the same means and condition (and land ground and season): the tower's own rooms, walls, openings, pieces, lights and
    spiral, the curtain's stone and walk cut to the frame, its own walk braziers, bare ground round it (no path, ward piece, tree or other
    building), and a place that holds nothing of the castle's size, layout or seed. Sorted, so the same tower gives the same JSON. Pure. */
function sharedView(place, floor, R) {
  const f = JSON.parse(JSON.stringify(floor)), own = x => x.bld === R.bld, B = place.buildings.find(b => b.id === R.bld);
  const mv = r => ({ ...r, x: r3f(r.x - R.x), y: r3f(r.y - R.y) }), mp = p => [r3f(p[0] - R.x), r3f(p[1] - R.y)];
  const byPos = (a, b) => a.y - b.y || a.x - b.x || a.w - b.w || a.h - b.h, segKey = w => [Math.min(w.a[0], w.b[0]), Math.min(w.a[1], w.b[1]), Math.max(w.a[0], w.b[0]), Math.max(w.a[1], w.b[1]), w.kind].join();
  const wallRooms = f.rooms.filter(r => r.bld == null && r.zone === "wall" && (r.purpose === "curtain" || r.purpose === "walk")).map(r => clip(R, r)).filter(Boolean).sort(byPos).map((r, i) => ({ ...r, id: `wall-${i + 1}` }));
  /* the curtain's inner face drawn whole along the wall's stone in the frame: a building standing against it (its own wall standing in for
     the face there) is another castle's, and outside the squares this painting is laid on */
  const I = place.castle.inner, near = (a, b) => Math.abs(a - b) < 1e-6;
  const onI = w => (w.a[0] === w.b[0] && (near(w.a[0], I.x) || near(w.a[0], I.x + I.w))) || (w.a[1] === w.b[1] && (near(w.a[1], I.y) || near(w.a[1], I.y + I.h)));
  const innerKind = f.walls.find(w => w.bld == null && w.kind && w.a && onI(w))?.kind ?? "curtain";
  const faces = wallRooms.flatMap(r => { const x0 = r.x + R.x, y0 = r.y + R.y, x1 = x0 + r.w, y1 = y0 + r.h;
    return [[[x0, y0], [x1, y0]], [[x0, y1], [x1, y1]], [[x0, y0], [x0, y1]], [[x1, y0], [x1, y1]]].map(([a, b]) => ({ a, b, kind: innerKind })).filter(onI); });
  const wallSegs = [...f.walls.filter(w => w.bld == null && w.kind && w.a && !onI(w)), ...faces].map(w => clipSeg(R, w)).filter(Boolean).sort((a, b) => (segKey(a) < segKey(b) ? -1 : segKey(a) > segKey(b) ? 1 : 0));
  f.rooms = [...f.rooms.filter(own).map(mv), ...wallRooms];
  f.walls = [...f.walls.filter(own).map(w => ({ ...w, a: mp(w.a), b: mp(w.b) })), ...wallSegs];
  f.openings = f.openings.filter(own).map(o => ({ ...o, a: mp(o.a), b: mp(o.b) }));
  const braz = p => p.bld == null && String(p.id ?? "").startsWith(`walk-brazier-${R.bld}-`);
  f.pieces = f.pieces.filter(p => (own(p) || braz(p)) && inside(R, p.x + p.w / 2, p.y + p.h / 2)).map(mv);
  f.lights = (f.lights ?? []).filter(own).map(l => ({ ...l, x: r3f(l.x - R.x), y: r3f(l.y - R.y) }));
  if (f.later) f.later = f.later.filter(b => inside(R, b.x + b.w / 2, b.y + b.h / 2)).map(mv);
  if (f.roofs) f.roofs = [];
  delete f.at;
  const yard = { ground: place.yard?.ground ?? "grass", paths: [], ...(place.yard?.groundWords ? { groundWords: place.yard.groundWords } : {}), ...(place.yard?.season ? { season: place.yard.season } : {}) };
  const view = { schema: place.schema, site: place.site, castle: { T: place.castle.T, stone: place.castle.stone, leanTo: place.castle.leanTo }, id: `walltower-${R.set}`, name: B.kind, kind: B.kind,
    condition: place.condition, lived: place.lived, cols: R.w, rows: R.h, brief: { kind: "castle", means: place.brief?.means, condition: place.brief?.condition },
    buildings: [{ ...B, box: mv(B.box), roofRecords: undefined }], stairs: (place.stairs ?? []).filter(own).map(mv), yard, floors: [f] };
  return { place: JSON.parse(JSON.stringify(view)), floor: view.floors[0] };
}

/** Castles part 2, slice D (design doc "Painting changes that belong to this part": a roof painted once): how much darker a roof is laid for
    each storey further down it lies than on the level it was painted for (the darkening the painter was told in words before, "two storeys
    down", now laid by the module: paint.mjs `joinFrame`). */
export const ROOF_DIM = 0.88;
/** The roof a roof frame `R` (`roof`, not a flat wall top) paints on `floor`, and the level it is painted from: the lowest level the same
    roof (same building, same box) shows on. { roof, here, floor, storeys, dim } (`here` the roof on `floor`): `storeys` how many storeys further down it lies on `floor`
    than on that level, `dim` the factor its painting is laid at there. Null for any other frame. Pure. */
export function roofHome(place, floor, R) {
  if (!R?.roof || R.flat) return null;
  const same = (a, b) => a.bld === b.bld && !a.flat && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
  const here = (floor.roofs ?? []).find(r => r.bld === R.bld && !r.flat); if (!here) return null;
  const up = [...place.floors].filter(f => (f.elev ?? 0) > 0).sort((a, b) => (a.elev ?? 0) - (b.elev ?? 0));
  const L = up.find(f => (f.roofs ?? []).some(r => same(r, here))) ?? floor, roof = (L.roofs ?? []).find(r => same(r, here)) ?? here;
  const storeys = Math.max(0, (here.below ?? 1) - (roof.below ?? 1));
  return { roof, here, floor: place.floors.find(f => f.id === L.id) ?? L, storeys, dim: Math.pow(ROOF_DIM, storeys) };
}
/** Which ask a frame is, for counting: a roof's frame is one ask whatever level shows it (`roofHome`); every other frame its own. Pure. */
export const askOf = (place, floor, R) => { const h = roofHome(place, floor, R); return h ? `roof|${R.bld}|${h.floor.id}|${h.roof.x},${h.roof.y},${h.roof.w},${h.roof.h}` : null; };

/** The floor with no building: only the yard's own pieces outside the frame (each painted once by the surround; inside the frame the
    building's painting covers them). Its walls, rooms, doors, lights and everything inside the frame are gone. */
export function yardOnly(floor, R) {
  /* 0.8.0: `R` may be a list of frames (a site): the ground keeps what lies outside every one of them, and on an upper floor the roofs of
     the buildings with no floor at that height (none of them is in a frame) */
  /* castles part 3: a tower set's frames take only their laid squares from the ground (the master's and each copy's); the rest of such a
     frame is the ground's own, its ward pieces painted by the ground */
  const Rs = (Array.isArray(R) ? R : [R]).flatMap(q => (q.laid ? [...q.laid, ...(q.copies ?? []).flatMap(c => c.laid)] : [q])), out = (x, y) => !Rs.some(q => (Array.isArray(R) ? insideH : inside)(q, x, y));
  /* castles part 3, run 3 (ledger L28-2): where the frames carry their owners (a castle's, `ownYard`), the ground paints every outdoor piece
     no frame owns */
  const owned = (Array.isArray(R) ? R : [R]).some(q => q.own) ? new Set((Array.isArray(R) ? R : [R]).flatMap(q => q.own ?? [])) : null;
  const ours = p => (owned && outdoor(floor, p) ? !owned.has(p.id) : out(p.x + p.w / 2, p.y + p.h / 2));
  /* 0.9.0 live (the fort painted building by building): a castle's curtain, gate passage and stair base belong to no building, so the
     ground's own painting keeps them (they were left out, and the ward painted with no wall round it) */
  const wall = floor.rooms.some(r => r.zone === "wall" && !r.bld) || floor.walls.some(w => w.kind === "barmkin");   /* (or a keep's thin yard wall) */
  return { ...floor, rooms: wall ? floor.rooms.filter(r => !r.bld) : [], walls: wall ? floor.walls.filter(w => !w.bld) : [], openings: wall ? floor.openings.filter(o => !o.bld) : [], lights: [], roofs: (floor.roofs ?? []).filter(r => Array.isArray(R) && out(r.x + r.w / 2, r.y + r.h / 2)),
    pieces: floor.pieces.filter(p => isYard(floor, p) && ours(p)) };
}

/** A keep's yard wall and what stands in the yard, for the painter of the ground round its buildings: on the ground, and from a level above. */
function keepYardWords(place, floor) {
  const g = place.keepGround ?? place.floors[0], means = place.brief?.means, left = place.lived === false, thick = g.rooms.some(r => r.solid && !r.bld), broken = !!floor.ruin;
  const wall = `the yard wall round it, ${means === "humble" ? "low, rough fieldstone" : means === "grand" ? "rough stone, paler than the ground" : "rough grey stone"}, seen from straight above as the narrow uneven band of stones the render shows, a row of coping stones along it${broken ? ", broken down in the gaps the render shows with its stones fanned out beside them" : ""}${thick ? ", and thicker on the gate's side, where a walk of flags runs along its top" : ""}, never wider or straighter than the render shows`;
  /* (0.10.0, the first painted tower house: a roof's words named the whole yard's things, so the painter set small troughs and crates round it: only what its picture shows) */
  const [ax, ay] = floor.at ?? [0, 0], seen = p => !floor.at || (p.x + p.w / 2 > ax && p.x + p.w / 2 < ax + place.cols && p.y + p.h / 2 > ay && p.y + p.h / 2 < ay + place.rows);
  const here = g.pieces.filter(p => !p.on && p.kind !== "chimney" && isYard(g, p) && !p.stair && seen(p)), names = [...new Set(here.filter(p => p.kind !== "shrub" && p.kind !== "tree" && p.kind !== "scree").map(p => p.label.replace(/:.*| with .*|,.*/, "")))];
  return { left, ground: `And ${wall}${g.pieces.some(p => String(p.id).startsWith("yard-walk-stair")) && !broken ? "; a flight of stone steps climbs to that walk against the wall's inner side, solid stone from the ground up, its steps darkest at the foot and palest at the small flat landing by the wall, once and exactly where the render shows it" : ""}; the gate is the gap in it${left ? ", its leaves lying where the render shows them" : " (the game draws its leaves: paint no gate, door or boards across it, only the flags of its passage)"}. There is NO other building in this picture: where the render shows plain ground, inside or outside the wall, paint plain ground: no other walls, no roof, no floor, no shed and no foundations.`,
    above: `Down there too, each once and exactly where the render shows it, small and a little darker with the depth: ${wall}${names.length ? `; and in the yard ${names.join(", ")}` : ""}. There is NO other building in this picture: no other walls, no rooms and no furniture. Paint nothing else where the render shows plain ground.` };
}

/** The painter's words for the surround: open ground only, in the same look and season as the building's painting. */
export function surroundPrompt(place, floor) {
  if (floor.outside === "rock" || floor.outside === "earth") return [
    `Repaint this top-down render of solid underground ${floor.outside === "rock" ? "rock" : "packed earth"} as a finished, realistic painted fantasy battle map texture, seen straight from above with no perspective and no tilt.`,
    `It is only ${floor.outside === "rock" ? "dark, solid rock: rough natural stone with cracks and a few seams of earth" : "dark, solid packed earth with a few stones"}, the same all over, as the ground deep below a building.`,
    "There is NOTHING built anywhere in this picture: no walls, no floor, no room, no passage, no tunnel, no steps or stairs, no door, no pillar, no bones, no light and no glow. Paint only the plain rock, even and dark.",
    "Light: dim and even, as deep underground.",
    "Style: rich painted textures; edges are made by colour and shadow, as in a gouache or oil painting, with no drawn lines and no black ink outlines. No grid lines, no text, no labels, no border, no frame."
  ].join("\n");
  const K = place.keep ? keepYardWords(place, floor) : null;
  /* 0.8.0: an upper floor of a site: the farmyard seen from a storey up, with the roofs of the buildings that have no floor this high */
  if (floor.outside === "below") {
    /* 0.9.0 (C1-1): a castle's walk over its gate, painted as the wall's top, not as a roof */
    const flat = (floor.roofs ?? []).filter(r => r.flat);
    if (flat.length && flat.length === (floor.roofs ?? []).length) return [
      "Repaint this top-down render as a finished, realistic painted fantasy battle map, seen straight from above with no perspective and no tilt.",
      `It is the top of a stone curtain wall, seen from straight above: ${flat.map(r => r.label).join("; ")}. The wall top runs on unbroken from edge to edge of the render where it shows the wall's grey stone: level flagstones, the crenellated parapet along its outer edge exactly where the render shows it, and no steps, gap, hole, opening or passage anywhere on it.`,
      `Beside the wall, far below and a little darker, the ground: ${place.yard?.groundWords ?? "grass"} and dirt paths exactly where the render shows them.`,
      ...(() => { const on = floor.pieces.filter(p => !p.stair && p.kind !== "stairwell"); return on.length ? [`On the wall top, each once and exactly where the render shows it: ${on.map(p => p.label).join("; ")}.`] : []; })(),
      /* 0.9.0 (Fable review 22, C3-5: the top over the gate came out a dark patch of cobbles and moss, its merlons smaller than the walk's) */
      "The wall top over the gate is the very same walk as on either side of it: the same pale grey flagstones, the same size, colour and light, and the same merlons, with no cobbles, moss, darker patch or seam where it meets them.",
      "There is NO other building, roof, furniture or door anywhere in this picture.",
      "Light: soft, even daylight from straight above.",
      "Style: rich painted textures; edges are made by colour and shadow, as in a gouache or oil painting, with no drawn lines and no black ink outlines. No grid lines, no text, no labels, no border, no frame."
    ].join("\n");
    const roofs = (floor.roofs ?? []).map(r => `${r.label}${roofWords(r, floor) ? `, ${roofWords(r, floor)},` : ""} exactly where the render shows it${(r.below ?? 1) > 1 ? ` (${r.below} storeys down)` : ""}`);
    const stacks = floor.pieces.filter(p => p.kind === "chimney" && p.roofStack), cover = roofs.length ? coveringOf(floor.roofs[0]) : "shingles";   /* (a frame's roofs are one building's) */
    return [
      "Repaint this top-down render as a finished, realistic painted fantasy battle map, seen straight from above with no perspective and no tilt.",
      `It is the open air outside an upper floor, looking straight down a storey or two onto the yard: ${place.yard?.groundWords ?? "grass"} ${K?.left ? "grown rank, with no paths," : "and dirt paths exactly where the render shows them,"} a little darker and softer than ground close by${raceBelow(place)}${roofs.length ? `, and ${roofs.join("; ")}` : ""}.`,
      /* 0.8.0 live: the inn's stable roof and the miller's house roof came out as lawn: the roof is named as the main thing, filling its outline */
      /* 0.8.2: a roof's chimney, counted, where the render shows its stack */
      ...(stacks.length ? [`Chimneys: exactly ${["one", "two", "three", "four"][stacks.length - 1] ?? stacks.length}: ${stacks.map(p => `${p.label.replace(/^the /, "the top of the ")}, rising through the roof exactly where the render shows a stone stack, with its capped top and a little soot`).join("; ")}. No other chimney or stack anywhere.`] : []),
      /* 0.9.0 (Fable review 22, C3-1: the stable's shaded slope came out as turf): both slopes said as shingles */
      ...(roofs.length ? [`${roofs.length > 1 ? "Each roof" : "The roof"} is of ${COVERING[cover][0]}, keeps the form named and shown in the render, and fills exactly the shape the render shows, edge to edge: ${cover === "earth" ? `it is ${COVERING[cover][1]} all over, level from rim to rim` : `every slope, the sunlit and the shaded, darker ones, is ${COVERING[cover][1]} from its top to its eaves`}, and it is never ${cover === "sod" ? "a lawn or open ground: its straight eaves, its ridge and its two slopes stand clear of the grass below" : "grass, ground, a garden or a floor"}, and no bigger or smaller than the render shows.${agedRoofs(place) ? ` Nobody has kept it up for years: ${COVER_OLD[cover]}.` : ""}`] : []),
      K ? K.above : `There is NO other building anywhere in this picture: no walls, no floor, no rooms and no furniture${stacks.length ? "" : " and no chimney"}. Paint nothing${roofs.length ? " else" : ""} where the render shows plain ground.`,
      "Light: soft, even daylight from straight above.",
      "Style: rich painted textures; edges are made by colour and shadow, as in a gouache or oil painting, with no drawn lines and no black ink outlines. No grid lines, no text, no labels, no border, no frame."
    ].join("\n");
  }
  const counts = new Map(); for (const p of floor.pieces.filter(q => kindOf(q).outside)) counts.set(p.label, (counts.get(p.label) ?? 0) + 1);
  const outside = [...counts].map(([label, n]) => (n > 1 ? `${label} (${n} of them)` : label));
  const sw = place.yard?.season ? (place.yard.groundWords && place.yard.ground !== "grass" ? SEASON_WORDS[place.yard.season].replace(/\bgrass\b/g, "growth") : SEASON_WORDS[place.yard.season]) : null;
  const season = sw ? ` The season is ${sw}.` : "";
  return [
    `Repaint this top-down render of open ground${place.castle ? " round a walled fort" : ""} as a finished, realistic painted fantasy battle map, seen straight from above with no perspective and no tilt.`,
    `It is only the ground: ${place.yard?.groundWords ?? "grass"}, ${K?.left ? "grown rank and long, the old paths lost under it" : "with the dirt paths exactly where the render shows them"}${place.yard?.patches?.length ? (place.castle ? `; inside the curtain wall the court is beaten earth, trodden hard, with cobbles before the doors and the gate passage${place.castle?.strip ? ", and a strip of short grass along one side wall" : ""} exactly where the render shows them` : `; ${place.farm || place.site === "farm" ? "the farmyard" : "the inn's yard"}, between its buildings, is bare trodden earth, no lawn, ${place.lived === false ? "weeds coming through it" : "rutted by carts"}, exactly where the render shows it`) : ""}${outside.length ? `, and ${outside.join(", ")}, each once where the render shows it${place.castle ? " and exactly the size it shows" : ""}` : ""}.${season}`,
    ...(place.castle && floor.rooms.some(r => r.zone === "wall") ? [
      `And the fort's curtain wall round the ward, ${place.castle.stone}, seen from straight above as its top: level flagstones with a crenellated parapet along its outer edge, filling exactly the grey band the render shows, never wider or narrower, with no steps on it; the gate passage through it where the render shows the gap, its floor worn flagstones (the game draws the gate's leaves: paint no gate or door); and the flight of stone steps against the wall's inner face, on its solid stone base, exactly where the render shows them.`,
      `Inside the wall the ward is ${place.lived === false ? "rank grass and weeds over old trodden earth" : "trampled bare earth and worn, patchy grass"}, with no shrubs, bushes or trees. There is NO other building in this picture: where the render shows plain ground, inside or outside the wall, paint plain ground: no other walls, no roof, no floor, no shed, no fence and no foundations.`] : K ? [K.ground] : [
    "There is NO building anywhere in this picture: no walls, no floor, no roof, no ruins, no foundations, no fence and no stones in a line. Where the render shows plain grass, paint plain grass, with only small natural changes: a few wildflowers, a worn patch, a stone or two.".replace(/plain grass/g, place.yard?.ground === "dry" ? "plain dry earth" : "plain grass").replace("a few wildflowers", place.yard?.ground === "dry" ? "a dry tuft" : "a few wildflowers")]),
    groundSetting(place),   /* 0.9.2: the setting script (lived.mjs), as every floor's prompt says it */
    "Light: soft, even daylight from straight above.",
    "Style: rich painted textures; edges are made by colour and shadow, as in a gouache or oil painting, with no drawn lines and no black ink outlines. No grid lines, no text, no labels, no border, no frame."
  ].join("\n");
}

/** 0.7.1 live: Google darkens the edges of a frame's painting (a vignette), so the joined yard showed a darker band round the building.
    The frame's colour along its blended sides is matched to the ground's there: a gain per channel from the means of a ring 0.6 squares
    deep, none within `m` pixels of the building's side of the frame and rising smoothly to the full gain at its edge. F and G are the frame's
    and the ground's RGBA pixels over the frame (W by H); F is changed in place. `edge` names the sides on the map's own edge (not blended). */
export function matchTone(F, G, W, H, m, s, edge) {
  const sides = ["l", "t", "r", "btm"].filter(k => !edge[k]); if (!sides.length) return null;
  const ring = Math.max(2, 0.6 * s), side = (x, y) => Math.min(...sides.map(k => k === "l" ? x : k === "t" ? y : k === "r" ? W - 1 - x : H - 1 - y));
  const sf = [0, 0, 0], sg = [0, 0, 0]; let n = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (side(x, y) >= ring) continue; const i = (y * W + x) * 4; for (let c = 0; c < 3; c++) { sf[c] += F[i + c]; sg[c] += G[i + c]; } n++; }
  if (!n) return null;
  const gain = sf.map((v, c) => Math.min(1.6, Math.max(0.6, (sg[c] + n) / (v + n))));
  const ix0 = edge.l ? -1e9 : m, iy0 = edge.t ? -1e9 : m, ix1 = edge.r ? 1e9 : W - m, iy1 = edge.btm ? 1e9 : H - m, span = Math.max(1, m - ring / 2);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.max(ix0 - x, x - ix1, iy0 - y, y - iy1, 0); if (!d) continue;
    const t0 = Math.min(1, d / span), t = t0 * t0 * (3 - 2 * t0), i = (y * W + x) * 4;
    for (let c = 0; c < 3; c++) F[i + c] = Math.min(255, F[i + c] * (1 + (gain[c] - 1) * t));
  }
  return gain;
}

/** 0.8.0: frame `fi` of a floor's paint record (`floors.<id>` of the place flag), ready to paint and join: its own R, photo and pad over
    the floor's shared ground; `surround` is the picture it is laid on (the painted ground for the first frame, the last join for the next),
    `last` whether it is the floor's last. A 0.7.1 scene's one frame (no `list`) is frame 0. Null when there is no such frame. */
export function frameAt(fl, fi = 0) {
  const f = fl?.frame; if (!f) return null;
  const L = Array.isArray(f.list) && f.list.length ? f.list : [{ R: f.R, photo: f.photo, pad: f.pad }], e = L[fi];
  if (!e) return null;
  return { ...f, ...e, fi, count: L.length, last: fi === L.length - 1, surround: fi === 0 ? f.surround : f.base };
}

/** 0.9.0 (the castles design: "the Build dialog says before it starts how many paintings the place needs"): the paintings a build asks
    for, { least, most }: each floor's one picture, or its ground (on a framed ground floor) and one a frame; each flight's close-ups; at
    most one repaint of each floor or frame and three tries of a flight. */
export function paintCount(place) {
  /* 0.9.0 (cheaper painting): split as the estimate needs it (store.mjs `estimate`): `checked` the asks that carry the look and may be
     repainted, `plain` the ground round the frames and a roof's frame (no look), `flights` the stairs; `least` and `most` as before */
  let least = 0, most = 0, checked = 0, plain = 0;
  /* castles part 2, slice D: a roof shown on several levels is one ask, answered from the store after its first (`askOf`) */
  const once = new Set();
  for (const f of place.floors) {
    const all = framesOf(place, f), Rs = all.filter(R => { const k = askOf(place, f, R); if (!k) return true; if (once.has(k)) return false; once.add(k); return true; });
    const ground = all.length && (f.outside ?? "yard") !== "below" ? 1 : 0;
    const n = Rs.length || (all.length ? 0 : 1), roofs = Rs.filter(R => R.roof).length; least += n + ground; most += 2 * n + ground;
    checked += n - roofs; plain += roofs + ground;
  }
  if (place.open) return { checked: 0, plain: 1, flights: 0, least: 1, most: 1 };   /* (never looked at piece by piece, so never painted twice) */
  const st = (place.stairs ?? []).filter(hasCloseUp).length; least += st; most += 3 * st;   /* (castles part 2: a spiral stair is painted in its floor, no sheet) */
  /* castles part 3, run 2: a castle's roofs count nothing; its roof sheet one plain ask (it may well come from the store: the estimate counts it) */
  const sheets = place.floors.some(f => sheetRoofs(place, f).length) ? 1 : 0; least += sheets; most += sheets; plain += sheets;
  return { checked, plain, flights: st, least, most, ...(sheets ? { sheets } : {}) };
}

/* ---------- 0.9.1 (the draft painter): what the PC's free painter is told about a picture (draft.md) ---------- */
/** A room floor's word for the draft painter: planks and boards are wood; flagstones, cobbles and tiles stone; packed earth, straw and
    dirt dirt; anything else (a wall top) unknown. */
export const DRAFT_FLOORS = { planks: "wood", boards: "wood", wood: "wood", stone: "stone", flagstones: "stone", cobbles: "stone", tiles: "stone", earth: "dirt", dirt: "dirt", straw: "dirt" };
/** The share of a view's room area one floor word must cover to be its main floor; below it the floor is mixed and neither is said. */
export const DRAFT_MAIN = 0.6;
/** The walls the draft painter is told for a view of `floor` (`R` its frame, if any): "stone" underground, in a ruin, in a castle, or when
    the building's own words say stone; "timber" when they say timber, and for the plain fieldstone-and-timber building every prompt
    paints (place.mjs `paintPrompt`). Pure. */
export function draftWalls(place, floor, R = null) {
  const out = floor?.outside ?? "yard", B = R?.bld != null ? place.buildings?.find(b => b.id === R.bld) : null, words = String(B?.kind ?? place.kind ?? "");
  if (out === "rock" || out === "earth" || floor?.ruin || place.castle) return "stone";
  /* 0.14.0: what the part is built of says it (a site seen whole goes by its main building) */
  const M = (B ?? place).materials ?? (B ? null : place.buildings?.[0]?.materials); if (M) return STONY_WALLS.includes(M.walls) ? "stone" : "timber";
  return /\bstone\b/i.test(words) && !/\btimber\b/i.test(words) ? "stone" : "timber";
}
/** The main floor of some rooms for the draft painter ("stone", "wood" or "dirt"): the word covering DRAFT_MAIN of their area, or null
    when mixed or unknown. Pure. */
export function draftFloor(rooms = []) {
  const by = new Map(); let all = 0;
  for (const r of rooms) { const a = (r.w ?? 0) * (r.h ?? 0), k = DRAFT_FLOORS[r.floor] ?? null; all += a; if (k) by.set(k, (by.get(k) ?? 0) + a); }
  const [best, a] = [...by.entries()].sort((x, y) => y[1] - x[1])[0] ?? [null, 0];
  return all > 0 && a / all >= DRAFT_MAIN ? best : null;
}
/** Rooms whose tops are open to the sky, seen from above (a tower's roof, a gatehouse's fighting platform): a view of only these is a roof. */
export const OPEN_TOPS = new Set(["rooftop", "gateplatform"]);
/** The facts a draft ask carries for the bridge (bridge 0.16.0 passes `setting`, `walls`, `floor`, `stairs` and drops the rest): `floor`
    the floor (or its id), `part` the ask's ("surround", "frame", "roofsheet", or none for a whole floor), `flight` a stairs sheet's flight
    (or its id), `frame` the frame's R. A flight's sheet has stairs: under (stone) when its lower floor is underground, the yard for a
    castle's open stair against the curtain (no building), indoor otherwise; a roof frame (pitched or flat) or the roof sheet a roof (so is
    a view of open tops only: a tower's roof, a gatehouse's platform); a crypt or any underground level stone under; the ground round the
    frames, a castle's whole floor (its open ward) or a view with no building floor in it, the yard; a building's floor indoor. A building's
    frame (`bld`, a castle's wall tower and gatehouse too) reads all its own rooms but solid ones (a tower's fighting room on the walk is
    zone "wall" and still indoor); a view of no one building reads the floor's rooms off the curtain (zone "wall") and its solid stone.
    `walls` and `floor` go together or not at all (the painter's trainer's rule). Table: draft.md. 0.9.2: every ask's facts also carry the
    place's setting script (lived.mjs) as `kind` (the frame's own building's, else the place's), `means` and `condition`: a bridge that knows
    them can tell the painter, one that doesn't drops them. Pure. */
export function draftFacts(place, floor, opts = {}) {
  place = asLevel(place, floor);
  const bld = opts.frame?.bld ?? (typeof opts.flight === "string" ? place?.stairs?.find(s => s.id === opts.flight) : opts.flight)?.bld, B = bld != null ? place?.buildings?.find(b => b.id === bld) : null;
  return { ...pictureFacts(place, floor, opts), kind: kindShort(B ? { ...place, kind: B.kind ?? place.kind } : { ...place, kind: place?.kind ?? "building" }), means: meansOf(place), condition: conditionOf(place) };
}
const DRAFT_COVERS = new Set(["thatch", "reed", "tile", "sod", "slabs", "slate", "board", "earth"]), DRAFT_GROUNDS = new Set(["dry", "rough", "litter", "wet", "stony", "rock"]), DRAFT_GRASSED = new Set(["dirt", "wood", "stone"]), DRAFT_ROUND = new Set(["grass", "dry", "litter", "rock"]);   /* 0.21.0: dry earth, fallen leaves and bare rock too: ground right 42 of 42 against 13 (draft.md) */
/* what the picture shows, in the trainer's words */
function pictureFacts(place, floor, { part = null, flight = null, frame = null } = {}) {
  const fl = typeof floor === "string" ? place?.floors?.find(f => f.id === floor) : floor;
  const known = (f, rooms, R = null) => { const w = draftWalls(place, f, R), m = draftFloor(rooms); return w && m ? { walls: w, floor: m } : {}; };
  const under = f => f?.outside === "rock" || f?.outside === "earth";
  const roomsOf = (f, bld) => (f?.rooms ?? []).filter(r => !r.solid && (bld != null ? r.bld === bld : r.zone !== "wall"));
  /* 0.19.0: the yard by its ground, where the photograph draws one the trainer has a word for (a plain "yard" is painted as green grass). The
     season is not said: the photograph shows none */
  const yard = { setting: DRAFT_GROUNDS.has(place?.yard?.ground) ? `yard-${place.yard.ground}` : "yard" };
  if (flight) {
    const F = typeof flight === "string" ? place?.stairs?.find(s => s.id === flight) : flight, low = place?.floors?.find(f => f.id === F?.lower) ?? fl;
    if (under(low)) return { setting: "under", stairs: true, walls: "stone", floor: "stone" };
    if (place?.castle && F?.bld == null) return { setting: "yard", stairs: true };   /* a castle's stone steps up the curtain's inner face, in the open ward */
    return { setting: "indoor", stairs: true, ...(low ? known(low, roomsOf(low, F?.bld), F?.bld != null ? { bld: F.bld } : null) : {}) };
  }
  if (part === "roofsheet") return { setting: "roof" };
  /* 0.19.0: a roof's covering by name, where its record says one the trainer has a word for (it paints a plain "roof" as shingles) */
  if (frame?.roof) { const c = place?.castle ? null : fl?.roofs?.find(r => r.bld === frame.bld && r.cover)?.cover; return { setting: DRAFT_COVERS.has(c) ? `roof-${c}` : "roof" }; }
  const sees = p => !frame || (p.x < frame.x + frame.w && p.x + p.w > frame.x && p.y < frame.y + frame.h && p.y + p.h > frame.y);
  /* 0.20.0: and a crypt's coffins and altar (Rhea's yes, 2026-12-24) */
  if (under(fl)) return { setting: "under", walls: "stone", floor: fl.pieces?.some(p => (p.kind === "sarcophagus" || p.kind === "altar") && sees(p)) ? "stone-crypt" : "stone" };
  if (part === "surround" || (place?.castle && !frame)) return yard;
  const rooms = roomsOf(fl, frame?.bld);
  if (!rooms.length) return yard;
  if (rooms.every(r => OPEN_TOPS.has(r.purpose)) || (place?.keep && fl?.id === "walk")) return { setting: "roof" };   /* (0.10.0: and a keep's top, roofs and a walk in the open air round a caphouse: never voted on) */
  const facts = { setting: "indoor", ...known(fl, rooms, frame) };
  /* 0.19.0: and the water of a mill's race or spillway in the picture (left unsaid it was painted as a road or a ditch); an abandoned mill's is mud */
  if (facts.floor && fl?.pieces?.some(p => (p.kind === "race" || p.kind === "spillway") && !/silted/.test(p.label ?? "") && sees(p))) facts.floor += "-water";
  /* 0.20.0: and the ground round a building's ground floor (plain grass: Rhea's yes, 2026-12-24; three more since 0.21.0); not where trodden earth is in the picture, nor with the stairs' own words */
  else if (DRAFT_GRASSED.has(facts.floor) && !place?.castle && !place?.keep && (fl?.outside ?? "yard") === "yard" && !(fl?.elev > 0) && DRAFT_ROUND.has(place?.yard?.ground ?? "grass") && place?.yard && !(place.yard.patches ?? []).some(sees) && !fl?.pieces?.some(p => (p.kind === "race" || p.kind === "spillway") && sees(p))) facts.floor += `-${place.yard.ground ?? "grass"}`;
  return facts;
}
