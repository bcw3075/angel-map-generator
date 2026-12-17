/* The check after painting (design doc, "A check after painting, before the picture is kept"): the painting is shrunk to the map's grid and
   every square the model says is bare floor is compared with the rest of that room's bare floor. A run of squares that came back much darker
   or much busier means the painter put something there. Doors and windows that came back looking like solid wall are reported too.
   The geometry is never read from the painting: this only judges it against the model. The pixel part is pure (it takes RGBA pixels), so
   the tests run it on real paintings; `loadCropped` is its browser part. */
import { roomAt, segments, whereIn, roomInventory, padTo, standing, stairClear } from "./place.mjs";
import { kindOf } from "./catalog.mjs";

export const SAMPLE = 16;          /* pixels a square the painting is shrunk to */
export const LIMITS = { dark: 0.72, busy: 2.2, busyFloor: 7, allowed: 2, soot: 2, bright: 1.35 };   /* set on the test building, 0.1.1 (the change record says how) */

const hit = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.02 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.02;

/** The squares the model says are bare: in a room, nothing standing on them, no rug; and bare grass away from the building and the paths.
    `[{ x, y, zone }]`, zone = the room's id or "outside". */
export function bareSquares(place, floor = place.floors[0]) {
  const keep = floor.pieces.filter(p => !p.on), out = [];   /* pegs and other hung things show from above too */
  /* 0.8.2: the square at either end of a flight is judged even though it touches the flight (a counter painted on the smithy's stair
     foot went unseen); its sides are not (a railing's shadow) */
  const endOf = (x, y) => floor.pieces.some(p => { if (!p.stair) return false; const c = stairClear(p), cx = x + 0.5, cy = y + 0.5;
    return cx > c.x && cx < c.x + c.w && cy > c.y && cy < c.y + c.h && !(cx > p.x && cx < p.x + p.w && cy > p.y && cy < p.y + p.h); });
  const near = (x, y, m) => keep.some(q => (!q.stair || !endOf(x, y)) && hit(q, { x: x - m, y: y - m, w: 1 + 2 * m, h: 1 + 2 * m }));
  const paths = place.yard?.paths ?? [];
  for (let x = 0; x < place.cols; x++) for (let y = 0; y < place.rows; y++) {
    const r = roomAt(floor, x + 0.5, y + 0.5);
    if (r) { if (!near(x, y, 0.1)) out.push({ x, y, zone: r.id }); continue; }
    /* outside: a square clear of every room by one square, of the paths and of every piece; below ground by two (0.7.1 live: the painted
       rock has a rough, lighter cut edge up to two squares out from the walls) */
    const m = floor.outside === "rock" || floor.outside === "earth" ? 2 : 1, sq = { x: x - m, y: y - m, w: 1 + 2 * m, h: 1 + 2 * m };
    if (floor.rooms.some(q => hit(q, sq)) || paths.some(p => hit(p, { x, y, w: 1, h: 1 })) || near(x, y, 0.5)) continue;
    /* 0.8.0 live: an upper floor's lower roofs (a stable's, a miller's house's) are shingles, not grass: judged against the grass round
       them they read as darker, and the repaint asked for "plain grass" there and turned the roof into lawn. So a roof and the square
       round its edge are never a bare square */
    if ((floor.roofs ?? []).some(r => hit(r, sq))) continue;
    out.push({ x, y, zone: "outside" });
  }
  return out;
}

const median = a => { const s = [...a].sort((p, q) => p - q); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const lum = (d, i) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
/** Mean and spread of brightness over the middle of a square (its inner 60%, clear of walls and the next square). */
function stats(px, x, y, S) {
  let n = 0, s = 0, s2 = 0, r = 0, g = 0, b = 0;
  for (let j = Math.floor(y * S + S * 0.2); j < Math.ceil(y * S + S * 0.8); j++) for (let i = Math.floor(x * S + S * 0.2); i < Math.ceil(x * S + S * 0.8); i++) {
    const k = (j * px.width + i) * 4, l = lum(px.data, k); n++; s += l; s2 += l * l; r += px.data[k]; g += px.data[k + 1]; b += px.data[k + 2];
  }
  const m = s / n; return { lum: m, sd: Math.sqrt(Math.max(0, s2 / n - m * m)), rgb: [r / n, g / n, b / n] };
}
/** The mean colour of a strip of the picture (squares, in map units). */
function strip(px, a, S) {
  let n = 0, r = 0, g = 0, b = 0;
  for (let j = Math.max(0, Math.floor(a.y * S)); j < Math.min(px.height, Math.ceil((a.y + a.h) * S)); j++) for (let i = Math.max(0, Math.floor(a.x * S)); i < Math.min(px.width, Math.ceil((a.x + a.w) * S)); i++) {
    const k = (j * px.width + i) * 4; n++; r += px.data[k]; g += px.data[k + 1]; b += px.data[k + 2];
  }
  return n ? [r / n, g / n, b / n] : [0, 0, 0];
}
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);

/** Judges a painting's pixels (RGBA, the map only, `SAMPLE` pixels a square) against the model. Returns `{ flagged, runs, doors, windows }`:
    flagged = bare squares that came back much darker or busier than their room's bare floor; runs = how many of them touch another flagged
    square (a run is "something added", a lone square may be a knot or a stain); doors and windows = openings that look like the wall beside them. */
export function judgePixels(place, floor, px, S = SAMPLE) {
  const bare = bareSquares(place, floor).map(q => ({ ...q, ...stats(px, q.x, q.y, S) }));
  const zones = {};
  for (const q of bare) (zones[q.zone] ??= []).push(q);
  const flagged = [];
  /* rooms with a fire (forge, hearth): Rhea allows soot there, and soot is dark but smooth, so darker counts only with some structure */
  const fire = new Set(floor.pieces.filter(p => p.glow).map(p => roomAt(floor, p.x + p.w / 2, p.y + p.h / 2)?.id).filter(Boolean));
  /* 0.7.1 live: below ground the rock round the walls is dark and plain, and Google painted a long stair passage into it, brighter than the
     rock; so there a square much brighter than the rock, or busier at any brightness, counts too */
  const under = floor.outside === "rock" || floor.outside === "earth";
  for (const [zone, qs] of Object.entries(zones)) {
    const ml = median(qs.map(q => q.lum)), ms = median(qs.map(q => q.sd)), rock = under && zone === "outside";
    for (const q of qs) {
      if (rock) {
        const bright = q.lum > Math.max(ml * LIMITS.bright, ml + 12), busy = q.sd > Math.max(ms * LIMITS.busy, ms + LIMITS.busyFloor);
        if (bright || busy) flagged.push({ x: q.x, y: q.y, zone, why: bright && busy ? "brighter and busier than the rock" : bright ? "brighter than the rock" : "busier than the rock", lum: Math.round(q.lum), sd: Math.round(q.sd), ref: [Math.round(ml), Math.round(ms)] });
        continue;
      }
      /* busier only counts when not brighter: daylight from a window is busy and bright, an added thing is busy and dark */
      const dark = q.lum < ml * LIMITS.dark && (!fire.has(zone) || q.sd > ms * LIMITS.soot), busy = q.sd > Math.max(ms * LIMITS.busy, ms + LIMITS.busyFloor) && q.lum < ml * 1.05;
      if (dark || busy) flagged.push({ x: q.x, y: q.y, zone, why: dark && busy ? "darker and busier" : dark ? "darker" : "busier", lum: Math.round(q.lum), sd: Math.round(q.sd), ref: [Math.round(ml), Math.round(ms)] });
    }
  }
  /* a run stays within one zone: two squares touching across a wall are two lone squares (review of the repaint's edit) */
  const at = new Set(flagged.map(q => `${q.zone}|${q.x},${q.y}`));
  const inRun = flagged.filter(q => [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]].some(([dx, dy]) => at.has(`${q.zone}|${q.x + dx},${q.y + dy}`)));
  for (const q of inRun) q.run = true;
  /* 0.8.2 (Fable review 10 and its repaint: a counter with dishes painted on the smithy's stair foot, two squares, under the run limit): the
     square at either end of a flight is where a token steps on and off, so one doubtful square there asks the repaint by itself */
  const ends = floor.pieces.filter(p => p.stair).map(p => ({ p, c: stairClear(p), room: roomAt(floor, p.x + p.w / 2, p.y + p.h / 2)?.id }));
  const onEnd = q => ends.some(({ p, c, room }) => q.zone === room && q.x + 0.5 > c.x && q.x + 0.5 < c.x + c.w && q.y + 0.5 > c.y && q.y + 0.5 < c.y + c.h && !(q.x + 0.5 > p.x && q.x + 0.5 < p.x + p.w && q.y + 0.5 > p.y && q.y + 0.5 < p.y + p.h));
  let stairEnds = 0;
  for (const q of flagged) if (onEnd(q)) { q.run = true; q.stairEnd = true; stairEnds++; }
  /* doors and windows: the opening's strip against the solid wall next to it on the same run */
  const segs = segments(floor), looks = [];
  for (const s of segs.filter(x => x.type === "door" || x.type === "window")) {   /* 0.7.0: not a ruin's breaches and stubs, nor a crypt's archways */
    const horiz = s.a[1] === s.b[1], x0 = Math.min(s.a[0], s.b[0]), y0 = Math.min(s.a[1], s.b[1]), t = 0.14;
    const box = horiz ? { x: x0 + 0.2, y: y0 - t, w: Math.abs(s.b[0] - s.a[0]) - 0.4, h: 2 * t } : { x: x0 - t, y: y0 + 0.2, w: 2 * t, h: Math.abs(s.b[1] - s.a[1]) - 0.4 };
    /* the solid wall touching this opening on the same run, sampled over its square next to the opening */
    const same = (p, q) => Math.abs(p[0] - q[0]) < 1e-6 && Math.abs(p[1] - q[1]) < 1e-6;
    let wall = null, end = null;
    for (const w of segs) if (w.type === "wall" && w.wall === s.wall) for (const e of [s.a, s.b]) if (!wall && (same(w.a, e) || same(w.b, e))) { wall = w; end = e; }
    if (!wall) continue;
    const far = same(wall.a, end) ? wall.b : wall.a, len = Math.hypot(far[0] - end[0], far[1] - end[1]), step = Math.min(1, len) / (len || 1);
    const o = [end[0] + (far[0] - end[0]) * step, end[1] + (far[1] - end[1]) * step], lo = [Math.min(end[0], o[0]), Math.min(end[1], o[1])], span = Math.min(1, len);
    if (span < 0.6) continue;
    const wbox = horiz ? { x: lo[0] + 0.2, y: lo[1] - t, w: span - 0.4, h: 2 * t } : { x: lo[0] - t, y: lo[1] + 0.2, w: 2 * t, h: span - 0.4 };
    const d = dist(strip(px, box, S), strip(px, wbox, S));
    looks.push({ type: s.type, a: s.a, b: s.b, diff: Math.round(d), likeWall: d < (s.type === "door" ? 18 : 12) });   /* set on 0.1.0's painting, where lost windows measured 8 to 15 */
  }
  return { flagged, runs: flagged.filter(q => q.run).length, stairEnds, doors: looks.filter(l => l.type === "door"), windows: looks.filter(l => l.type === "window"),
    likeWall: looks.filter(l => l.likeWall).length, squares: bare.length };
}

/** Whether a painting should be painted again (the one repaint): more than `LIMITS.allowed` flagged squares in runs, or any on a flight's end (0.8.2). */
export const needsRepaint = j => j.runs > LIMITS.allowed || (j.stairEnds ?? 0) > 0;

/* ---------- the repaint against the first painting (0.2.0 test build 3, live) ----------
   The repaint is an edit of the first painting, so everything it wasn't asked to touch should come back the same. Live it didn't: asked to
   clear a spot beside the bar trestle (painted a square off) and an extra coal bin, Google wiped the real coal bin, the trestle, the sideboard
   and the kitchen shelves, and the look on the repaint named only the trestle. Measured on those paintings at SAMPLE pixels a square, a piece
   left alone differs by 3 to 6 (the whole picture's median square is about 3), a wiped one by 20 to 54. So a listed piece counts as changed
   past `CHANGE.least`, or `CHANGE.times` the picture's median square when the whole repaint shifted, never past `CHANGE.most`.
   A change is not always a loss (the shop's repaint redrew a chair as a barrel; the house's took the goods off a crate), and judging the
   pieces' colour against the floor didn't tell them apart (wood on planks), so a changed piece the repaint wasn't asked to touch weighs
   `CHANGE.lost` in the repaint's score (two added pieces' worth): the smithy's repaint then loses to its first painting, the shop's still wins. */
export const CHANGE = { least: 12, times: 4, most: 20, lost: 8 };

/** The model's standing pieces (not flat, not hung, not on another) whose pixels changed between two paintings of the same floor
    (RGBA at SAMPLE pixels a square, the map only). `{ median, limit, pieces: [{ id, label, diff, changed }] }`. */
export function changedPieces(place, floor, a, b, S = SAMPLE) {
  if (a.width !== b.width || a.height !== b.height) throw new Error(`the two paintings' pixels differ in size (${a.width} x ${a.height} against ${b.width} x ${b.height})`);
  const d = (x, y) => { const k = (y * a.width + x) * 4; return (Math.abs(a.data[k] - b.data[k]) + Math.abs(a.data[k + 1] - b.data[k + 1]) + Math.abs(a.data[k + 2] - b.data[k + 2])) / 3; };
  const mean = (x0, y0, x1, y1) => {
    let n = 0, s = 0;
    for (let y = Math.max(0, Math.floor(y0)); y < Math.min(a.height, b.height, Math.ceil(y1)); y++) for (let x = Math.max(0, Math.floor(x0)); x < Math.min(a.width, b.width, Math.ceil(x1)); x++) { n++; s += d(x, y); }
    return n ? s / n : 0;
  };
  const squares = [];
  for (let y = 0; y < place.rows; y++) for (let x = 0; x < place.cols; x++) squares.push(mean(x * S, y * S, (x + 1) * S, (y + 1) * S));
  const med = median(squares), limit = Math.min(CHANGE.most, Math.max(CHANGE.least, CHANGE.times * med));
  const pieces = standing(floor).map(p => {
    const diff = mean(p.x * S, p.y * S, (p.x + p.w) * S, (p.y + p.h) * S);
    return { id: p.id ?? p.label, label: p.label, diff: Math.round(diff * 10) / 10, changed: diff > limit };
  });
  return { median: Math.round(med * 10) / 10, limit: Math.round(limit * 10) / 10, pieces };
}

/** The flagged squares in runs as spots for the repaint's edit, one a run (squares touching, 8 ways, in one zone):
    `[{ zone, words }]`. The words name the room's part and where in the whole picture (by `pad`, as `padTo` gives), so the painter can
    tell a spot against a wall from the piece the model has elsewhere on that wall. */
export function fixSpots(place, floor, flagged, pad = null) {
  const left = flagged.filter(q => q.run), out = [];
  const cols = pad?.cols ?? place.cols, rows = pad?.rows ?? place.rows, ox = pad?.ox ?? 0, oy = pad?.oy ?? 0;
  while (left.length) {
    const run = [left.shift()];
    for (let i = 0; i < run.length; i++) for (let k = left.length - 1; k >= 0; k--) {
      const q = left[k]; if (q.zone === run[i].zone && Math.abs(q.x - run[i].x) <= 1 && Math.abs(q.y - run[i].y) <= 1) run.push(...left.splice(k, 1));
    }
    const x0 = Math.min(...run.map(q => q.x)), y0 = Math.min(...run.map(q => q.y)), x1 = Math.max(...run.map(q => q.x)) + 1, y1 = Math.max(...run.map(q => q.y)) + 1;
    const box = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    const [w] = bareWords(place, floor, [{ x: Math.floor((x0 + x1 - 1) / 2), y: Math.floor((y0 + y1 - 1) / 2), zone: run[0].zone }]);
    const pct = (v, n) => Math.round(100 * v / n);
    /* 0.2.0 live: a run is often a listed piece painted a square off its place, and "remove it" wiped the bar trestle. So a listed piece
       within a square of the run is named, kept, and asked back to its place if that is what stands on the spot */
    const near = standing(floor).filter(p => (roomAt(floor, p.x + p.w / 2, p.y + p.h / 2)?.id ?? "outside") === run[0].zone && hit(p, { x: box.x - 1, y: box.y - 1, w: box.w + 2, h: box.h + 2 }));
    const keep = near.length ? `; ${near.map(p => `${p.label} (its own place is centred about ${pct(ox + p.x + p.w / 2, cols)}% from the left and ${pct(oy + p.y + p.h / 2, rows)}% from the top)`).join(" and ")} belong${near.length > 1 ? "" : "s"} right beside this spot: keep ${near.length > 1 ? "them" : "it"}, and if what stands on the spot is ${near.length > 1 ? "one of them" : "it"} painted off its place, move it back to its own place instead of removing it` : "";
    out.push({ zone: run[0].zone, squares: run.length, box, near: near.map(p => p.id ?? p.label),
      words: `${w}, ${run.length > 1 ? `an area about ${box.w} by ${box.h} squares` : "one square"}, centred about ${pct(ox + (x0 + x1) / 2, cols)}% from the left and ${pct(oy + (y0 + y1) / 2, rows)}% from the top of the picture${keep}` });
  }
  return out;
}

/** Words for the flagged spots, room by room ("the floor against the right wall of the bedroom"). */
export function bareWords(place, floor, flagged) {
  const out = new Map();
  for (const q of flagged) {
    const r = floor.rooms.find(x => x.id === q.zone), w = r ? whereIn({ x: q.x, y: q.y, w: 1, h: 1 }, r) : "";
    const where = !r ? (floor.outside === "rock" || floor.outside === "earth" ? "the solid rock outside the walls" : "the grass outside") : w.startsWith("free-standing") ? `the floor ${w.replace("free-standing in the ", "in the ").replace(" of the room", " part")} of ${r.label}` : `the floor ${w} of ${r.label}`;
    out.set(where, (out.get(where) ?? 0) + 1);
  }
  return [...out.keys()];
}

/* ---------- in the browser ---------- */
/** Loads a picture, crops it to the map by `pad` (squares, as `padTo` gives) and returns `{ canvas, px }`: the crop at full size and its
    pixels shrunk to `SAMPLE` a square. */
export async function loadCropped(src, place, pad, doc = globalThis.document) {
  const img = new Image(); img.crossOrigin = "anonymous"; img.src = src; await img.decode();
  const fx = img.naturalWidth / (pad?.cols ?? place.cols), fy = img.naturalHeight / (pad?.rows ?? place.rows);
  const sx = (pad?.ox ?? 0) * fx, sy = (pad?.oy ?? 0) * fy, sw = place.cols * fx, sh = place.rows * fy;
  const full = doc.createElement("canvas"); full.width = Math.round(sw); full.height = Math.round(sh);
  full.getContext("2d").drawImage(img, sx, sy, sw, sh, 0, 0, full.width, full.height);
  const small = doc.createElement("canvas"); small.width = place.cols * SAMPLE; small.height = place.rows * SAMPLE;
  const g = small.getContext("2d", { willReadFrequently: true }); g.drawImage(full, 0, 0, small.width, small.height);
  return { canvas: full, px: g.getImageData(0, 0, small.width, small.height), cropped: !!(pad && (pad.ox || pad.oy)) };
}

/* ---------- the look (0.2.0, bridge 0.8.0): a vision model compares the painting with its photograph ----------
   The pixel check above sees only bare floor, so a piece Google adds right beside a listed one, or a listed piece it paints a second
   time, passes it (u-7, 0.1.1 live: a second washstand by the pegs, a second bedside table by the bed). The bridge sends the photograph
   and the painting with `lookPrompt` to a cheap vision model (about a cent); `judgeLook` reads its answer against the model. Rhea, 2026-12-06,
   1:05 PM: "a small amout of extra, as long it's minor should be ok": so only furniture, or anything of half a square or more, counts. */
export const LOOK = { major: 0.5, inside: 0.6, near: 1.5, overPct: 110 };

/** What the model holds, in the render's own words, for the look: each room's pieces with the centre of where the render shows them. */
function lookInventory(place, floor, pad) {
  const lines = roomInventory(floor, pad).map(r => r.line);
  const at = p => `${Math.round(100 * (pad.ox + p.x + p.w / 2) / pad.cols)}% across and ${Math.round(100 * (pad.oy + p.y + p.h / 2) / pad.rows)}% down`;
  const out = floor.pieces.filter(p => !p.on && !p.part && !roomAt(floor, p.x + p.w / 2, p.y + p.h / 2)).map(p => `${p.label} at about ${at(p)}`);
  const under = floor.outside === "rock" || floor.outside === "earth";
  return [...lines, under ? `- Outside the walls: solid rock, with nothing in it: no passage, steps or room.` : `- Outside on the grass: ${out.length ? out.join("; ") : "nothing but the paths"}.`];
}

/** The look's chimney count: how many stone stacks the render has, and that any other is added furniture. */
export function chimneyLookLine(floor) {
  const n = floor.pieces.filter(p => p.kind === "chimney").length, words = ["no", "exactly one", "exactly two", "exactly three", "exactly four"][n] ?? `exactly ${n}`;
  return `Chimneys: the render has ${words} stone chimney stack${n === 1 ? "" : "s"}${n ? " (listed above)" : ""}. Count the stone stacks in the painting, inside and outside the walls: every other chimney or stone stack is an added piece, with furniture true.`;
}

/** The words the bridge sends to the vision model with the photograph (picture 1) and the painting (picture 2). */
export function lookPrompt(place, floor = place.floors[0], pad = padTo(place)) {
  return [
    `You are checking a painted top-down battle map of a ${place.kind} against the plain 3D render it was painted from. Picture 1 is the render: it shows exactly what should stand where. Picture 2 is the painting.`,
    "The render holds these rooms and pieces, each with the centre of where picture 1 shows it, in percent of the picture from the left edge and from the top edge:",
    ...lookInventory(place, floor, pad),
    /* 0.8.2 (Fable review 10, finding 2): a second chimney stack painted against the farmhouse's wall passed the look, which never counted
       them; each is named, and any other stack is an added piece (furniture, so a repaint is asked) */
    chimneyLookLine(floor),
    "Look at picture 2 closely, room by room, against picture 1. List every piece of furniture or other object standing on the floor or the ground in the painting that the render does not have at that place: an extra piece, a second copy of a listed piece, or a listed piece painted somewhere else than where the render shows it. Count it even when it stands right beside a listed piece or against a wall.",
    "Do not count: small things lying on top of a table, bench, counter, shelf or other listed piece (tools, plates, mugs, candles, a jug); cloaks or tools hung on wall pegs; soot, scorch marks, stains, scuffs, straw, cracks or other wear; a listed piece drawn in another style or colour, a little bigger or a little off its place; walls, doors and windows.",
    "Also list each listed piece that the painting does not show at its own place (missing, or painted elsewhere).",
    "Answer with JSON only, no other words, in this shape:",
    '{"added": [{"what": "a short name", "x": 0, "y": 0, "w": 0, "h": 0, "furniture": true, "beside": "the listed piece it stands next to, or none"}], "missing": [{"what": "the listed piece, in the list\'s words", "x": 0, "y": 0}]}',
    "For an added thing, x and y are its top-left corner and w and h its width and height, all in percent of picture 2. For a missing piece, x and y are the centre where picture 1 shows it. `furniture` is true for anything a person would call furniture or a fitting (a table, washstand, bedside table, cabinet, wardrobe, chest, shelves, rack, bench, stool, chair, barrel, crate, trough); false for a small loose thing on the floor (a bucket, a sack, a pot, a tool, a little pile of scrap or firewood).",
    'If nothing was added and nothing is missing, answer {"added": [], "missing": []}.'
  ].join("\n");
}

/** The vision model's answer read against the model: `{ added, missing, major, error? }`. Each added thing has its box in squares, its area,
    its room (zone) and whether it counts (`major`: furniture, or at least LOOK.major of a square); a box mostly inside a listed standing piece
    is the model's own piece seen twice and is dropped (`same`). Missing pieces count when they name a standing piece of the model. */
export function judgeLook(place, floor, text, pad = padTo(place)) {
  const j = lookJson(text);
  if (!j || typeof j !== "object" || (!Array.isArray(j.added) && !Array.isArray(j.missing))) return { added: [], missing: [], major: 0, error: "The look's answer wasn't JSON in the asked shape." };
  /* 0.4.2 (u-10, code review MG-5): the look once answered x 204, y 543 for percent. Gemini's vision models are trained to give boxes in
     thousandths (0 to 1000), so an answer with any position past 110 is read whole as thousandths; one still off the scale after that is
     unreadable: no look, as a failed look is (a repaint is never bought on it) */
  /* positions only: a percent box may run a little past the edge (x 90, w 25), which must not turn the whole answer into thousandths (review) */
  const vals = [...(Array.isArray(j.added) ? j.added : []), ...(Array.isArray(j.missing) ? j.missing : [])].flatMap(t => [+t?.x, +t?.y]).filter(Number.isFinite);
  const top = vals.length ? Math.max(...vals) : 0, scale = top > LOOK.overPct ? 10 : 1;
  if (top > LOOK.overPct * scale || Math.min(0, ...vals) < -LOOK.overPct / 10 * scale) return { added: [], missing: [], major: 0, error: `The look's answer was off the scale (a position of ${Math.round(top)}).` };
  const num = v => Number.isFinite(+v) ? +v / scale : NaN, sq = (v, n, o) => v / 100 * n - o;
  const stand = standing(floor);
  const added = [];
  for (const t of Array.isArray(j?.added) ? j.added : []) {
    const x = num(t?.x), y = num(t?.y), w = num(t?.w), h = num(t?.h);
    if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) continue;
    const box = { x: sq(x, pad.cols, pad.ox), y: sq(y, pad.rows, pad.oy), w: w / 100 * pad.cols, h: h / 100 * pad.rows }, area = box.w * box.h;
    const covered = stand.reduce((m, p) => m + Math.max(0, Math.min(box.x + box.w, p.x + p.w) - Math.max(box.x, p.x)) * Math.max(0, Math.min(box.y + box.h, p.y + p.h) - Math.max(box.y, p.y)), 0);
    const zone = roomAt(floor, box.x + box.w / 2, box.y + box.h / 2)?.id ?? "outside", same = covered >= LOOK.inside * area;
    const furniture = t.furniture === true || t.furniture === "true", what = String(t.what ?? "something").slice(0, 80);
    /* 0.2.0 live: the look named "a coal bin" as added and the repaint's "remove it" wiped the model's own coal bin too. A thing whose words
       name a piece the model has only one of is that piece: within LOOK.near squares of its place it is the piece a little off (passes,
       as the look's own rules say); farther, it is a second copy or the piece moved, and the repaint is told which one to keep */
    /* only when the words also hold the piece's kind: "a chair" names "a wooden table with four chairs" by its label, but is no table */
    const named = pieceNamed(stand, what), said = lookWords(what), kindSaid = named && lookWords(named.kind).length && lookWords(named.kind).every(k => said.includes(k));
    const one = named && kindSaid && stand.filter(p => p.kind === named.kind).length === 1 ? named : null;
    const off = one ? Math.hypot(box.x + box.w / 2 - (one.x + one.w / 2), box.y + box.h / 2 - (one.y + one.h / 2)) : Infinity;
    const drift = !same && off <= LOOK.near && zone === (roomAt(floor, one.x + one.w / 2, one.y + one.h / 2)?.id ?? "outside");
    added.push({ what, beside: String(t.beside ?? "").slice(0, 80), box, area: Math.round(area * 100) / 100, zone, furniture, same: same || drift, ...(drift ? { drift: one.id ?? one.label } : {}),
      ...(one && !drift ? { piece: one.id ?? one.label } : {}),
      major: !same && !drift && (furniture || area >= LOOK.major), pct: { x: Math.round(x + w / 2), y: Math.round(y + h / 2) } });
  }
  /* a missing piece counts when its words name one of the model's standing pieces, each piece once; one the look also lists as added
     elsewhere (moved) counts once, with the addition */
  const seen = new Set(), missing = [];
  for (const t of Array.isArray(j?.missing) ? j.missing : []) {
    const x = num(t?.x), y = num(t?.y), what = String(t?.what ?? "").trim().slice(0, 80);
    if (!what || !Number.isFinite(x) || !Number.isFinite(y)) continue;
    /* a piece the look also saw a little off its place (drift) is there: not missing */
    const piece = pieceNamed(stand, what), drifted = !!piece && added.some(a => a.drift === (piece.id ?? piece.label)), counted = !!piece && !drifted && !seen.has(piece.id ?? piece.label);
    if (piece) seen.add(piece.id ?? piece.label);
    const mover = counted ? added.find(a => a.major && (a.piece ? a.piece === (piece.id ?? piece.label) : pieceNamed([piece], a.what))) : null, moved = !!mover;
    if (mover?.piece) mover.moved = true;
    missing.push({ what, pct: { x: Math.round(x), y: Math.round(y) }, piece: piece ? (piece.id ?? piece.label) : null, major: counted, moved, ...(drifted ? { drift: true } : {}) });
  }
  return { added, missing, major: added.filter(x => x.major).length + missing.filter(x => x.major && !x.moved).length, ...(scale !== 1 ? { thousandths: true } : {}) };
}

/** The JSON in a look's answer: a fenced block first, else the widest {...}; null when there is none. */
export function lookJson(text) {
  const s = String(text ?? ""), fenced = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
  for (const c of [fenced?.[1], s.slice(s.indexOf("{"), s.lastIndexOf("}") + 1)]) { if (!c) continue; try { return JSON.parse(c); } catch {} }
  return null;
}

/** The model's piece a look's words name, or null: whole words, articles and plurals aside ("washstands" names "a washstand";
    "bed" doesn't name "a small bedside table"). Words under three letters name nothing. */
const lookWords = w => String(w ?? "").toLowerCase().replace(/[^a-z ]/g, " ").split(/\s+/).filter(x => x && !["a", "an", "the", "of", "with", "and", "on"].includes(x)).map(x => x.replace(/(es|s)$/, (m, g, i, str) => str.length > 4 ? "" : m));
export function pieceNamed(pieces, words) {
  const norm = lookWords;
  const want = norm(words); if (!want.join("").length || want.join("").length < 3) return null;
  let best = null, bestN = 0;
  for (const p of pieces) {
    const have = norm(p.label ?? p.kind), kind = norm(p.kind);
    /* every word the look used is in the piece's label, or the look's words hold the piece's kind */
    const n = want.every(w => have.includes(w)) ? want.length + 1 : kind.length && kind.every(k => want.includes(k)) ? 1 : 0;
    if (n > bestN) { best = p; bestN = n; }
  }
  return best;
}

/** The look's findings as spots for the repaint's edit (as `fixSpots` makes from the pixel check): one a counted added thing. */
export function lookSpots(place, floor, look, pad = padTo(place)) {
  const stand = standing(floor);
  return (look?.added ?? []).filter(x => x.major).map(x => {
    const r = floor.rooms.find(q => q.id === x.zone);   /* x.pct is the box's centre in percent of picture 2 */
    const p = x.piece ? stand.find(q => (q.id ?? q.label) === x.piece) : null;
    const own = p ? `centred about ${Math.round(100 * (pad.ox + p.x + p.w / 2) / pad.cols)}% from the left and ${Math.round(100 * (pad.oy + p.y + p.h / 2) / pad.rows)}% from the top` : "";
    const where = `${x.what}${x.beside && !/^none$/i.test(x.beside) ? ` beside ${x.beside}` : ""} ${r ? `in ${r.label}` : floor.outside === "rock" || floor.outside === "earth" ? "in the solid rock outside the walls" : "on the grass outside"}, centred about ${x.pct.x}% from the left and ${x.pct.y}% from the top of the picture`;
    /* a listed piece's second copy, or the piece itself away from its place: never "not in the list", which wiped the real one live */
    const words = p ? (x.moved ? `${where}, is ${p.label} away from its own place (${own}): move it back there` : `${where}, is a second ${p.label.replace(/^(a|an|the) /i, "")}: the list has one, ${own}; keep that one exactly where it is and remove only this copy`)
      : `${where}, is not in the list`;
    return { zone: x.zone, squares: Math.max(1, Math.round(x.area)), box: x.box, look: true, ...(p ? { piece: x.piece, moved: !!x.moved } : {}), words };
  });
}
