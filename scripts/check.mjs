/* The check after painting (design doc, "A check after painting, before the picture is kept"): the painting is shrunk to the map's grid and
   every square the model says is bare floor is compared with the rest of that room's bare floor. A run of squares that came back much darker
   or much busier means the painter put something there. Doors and windows that came back looking like solid wall are reported too.
   The geometry is never read from the painting: this only judges it against the model. The pixel part is pure (it takes RGBA pixels), so
   the tests run it on real paintings; `loadCropped` is its browser part. */
import { raceBelow, roomAt, segments, whereIn, roomInventory, padTo, standing, stairClear, groundAt, isFall } from "./place.mjs";
import { asLevel } from "./lived.mjs";
import { kindOf } from "./catalog.mjs";
import { roofStacks } from "./roofsheet.mjs";

export const SAMPLE = 16;          /* pixels a square the painting is shrunk to */
export const LIMITS = { dark: 0.72, busy: 2.2, busyFloor: 7, allowed: 2, soot: 2, bright: 1.35 };   /* set on the test building, 0.1.1 (the change record says how) */

const hit = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.02 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.02;

/** The squares the model says are bare: in a room, nothing standing on them, no rug; and bare grass away from the building and the paths.
    `[{ x, y, zone }]`, zone = the room's id or "outside". */
export function bareSquares(place, floor = place.floors[0]) {
  if (place.open) return [];   /* 0.21.1: a wood's floor is bare nowhere: leaves, moss and twigs would each count as something added */
  const keep = [...floor.pieces.filter(p => !p.on), ...roofStacks(floor)], out = [];   /* pegs and other hung things show from above too */
  /* 0.8.2: the square at either end of a flight is judged even though it touches the flight (a counter painted on the smithy's stair
     foot went unseen); its sides are not (a railing's shadow) */
  const endOf = (x, y) => floor.pieces.some(p => { if (!p.stair) return false; const c = stairClear(p, floor), cx = x + 0.5, cy = y + 0.5;
    return cx > c.x && cx < c.x + c.w && cy > c.y && cy < c.y + c.h && !(cx > p.x && cx < p.x + p.w && cy > p.y && cy < p.y + p.h); });
  const near = (x, y, m) => keep.some(q => (!q.stair || !endOf(x, y)) && hit(q, { x: x - m, y: y - m, w: 1 + 2 * m, h: 1 + 2 * m }));
  const paths = place.yard?.paths ?? [];
  for (let x = 0; x < place.cols; x++) for (let y = 0; y < place.rows; y++) {
    const r = roomAt(floor, x + 0.5, y + 0.5);
    if (r) { if (!r.solid && !near(x, y, 0.1)) out.push({ x, y, zone: r.id }); continue; }   /* 0.9.0: a curtain wall's stone is no floor */
    /* outside: a square clear of every room by one square, of the paths and of every piece; below ground by two (0.7.1 live: the painted
       rock has a rough, lighter cut edge up to two squares out from the walls) */
    const m = floor.outside === "rock" || floor.outside === "earth" ? 2 : 1, sq = { x: x - m, y: y - m, w: 1 + 2 * m, h: 1 + 2 * m };
    if (floor.rooms.some(q => hit(q, sq)) || paths.some(p => hit(p, { x, y, w: 1, h: 1 })) || near(x, y, 0.5)) continue;
    /* 0.8.0 live: an upper floor's lower roofs (a stable's, a miller's house's) are shingles, not grass: judged against the grass round
       them they read as darker, and the repaint asked for "plain grass" there and turned the roof into lawn. So a roof and the square
       round its edge are never a bare square */
    if ((floor.roofs ?? []).some(r => hit(r, sq))) continue;
    if (floor.outside === "below" && place.race && [place.race, ...(place.race.spill?.runs ?? []), ...(place.race.spill?.legs ?? [])].some(r => hit(r, sq))) continue;   /* 0.14.0: nor is a watermill's race, drawn far below: "plain yard" there would paint the water out */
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
  const ends = floor.pieces.filter(p => p.stair).map(p => ({ p, c: stairClear(p, floor), room: roomAt(floor, p.x + p.w / 2, p.y + p.h / 2)?.id }));
  const onEnd = q => ends.some(({ p, c, room }) => q.zone === room && q.x + 0.5 > c.x && q.x + 0.5 < c.x + c.w && q.y + 0.5 > c.y && q.y + 0.5 < c.y + c.h && !(q.x + 0.5 > p.x && q.x + 0.5 < p.x + p.w && q.y + 0.5 > p.y && q.y + 0.5 < p.y + p.h));
  let stairEnds = 0;
  for (const q of flagged) if (onEnd(q)) { q.run = true; q.stairEnd = true; stairEnds++; }
  /* doors and windows: the opening's strip against the solid wall next to it on the same run */
  const segs = segments(floor), looks = [];
  /* 0.16.0 (live, a guard tower): never an arrow slit. It is a hand's breadth of dark in a stone face, so its strip measures like the wall on a perfect picture too */
  for (const s of segs.filter(x => x.type === "door" || (x.type === "window" && !x.opening?.slit))) {   /* 0.7.0: not a ruin's breaches and stubs, nor a crypt's archways */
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
    out.push({ zone: run[0].zone, ...(run[0].zone === "outside" ? { ground: groundAt(place, floor, Math.floor((x0 + x1 - 1) / 2), Math.floor((y0 + y1 - 1) / 2)) } : {}), squares: run.length, box, near: near.map(p => p.id ?? p.label),
      words: `${w}, ${run.length > 1 ? `an area about ${box.w} by ${box.h} squares` : "one square"}, centred about ${pct(ox + (x0 + x1) / 2, cols)}% from the left and ${pct(oy + (y0 + y1) / 2, rows)}% from the top of the picture${keep}` });
  }
  return out;
}

/** Words for the flagged spots, room by room ("the floor against the right wall of the bedroom"). */
export function bareWords(place, floor, flagged) {
  const out = new Map();
  for (const q of flagged) {
    const r = floor.rooms.find(x => x.id === q.zone), w = r ? whereIn({ x: q.x, y: q.y, w: 1, h: 1 }, r) : "";
    const where = !r ? `the ${groundAt(place, floor, q.x, q.y)} outside${floor.outside === "rock" || floor.outside === "earth" || floor.outside === "below" ? " the walls" : ""}` : w.startsWith("free-standing") ? `the floor ${w.replace("free-standing in the ", "in the ").replace(" of the room", " part")} of ${r.label}` : `the floor ${w} of ${r.label}`;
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
  const out = [...floor.pieces.filter(p => !p.on && !p.part && !roomAt(floor, p.x + p.w / 2, p.y + p.h / 2)), ...roofStacks(floor)].map(p => `${p.label} at about ${at(p)}`);
  const under = floor.outside === "rock" || floor.outside === "earth";
  return [...lines, under ? `- Outside the walls: ${groundAt(place, floor)}, with nothing in it: no passage, steps or room.` : `- Outside on the ${place.yard?.ground === "dry" ? "bare earth" : "grass"}: ${out.length ? out.join("; ") + (floor.outside === "below" ? raceBelow(place) : "") : `nothing but the paths${floor.outside === "below" ? raceBelow(place) : ""}`}.`];
}

/** The look's chimney count: how many stone stacks the render has, and that any other is added furniture. */
export function chimneyLookLine(floor) {
  const n = floor.pieces.filter(p => p.kind === "chimney").length + roofStacks(floor).length, words = ["no", "exactly one", "exactly two", "exactly three", "exactly four"][n] ?? `exactly ${n}`;
  return `Chimneys: the render has ${words} stone chimney stack${n === 1 ? "" : "s"}${n ? " (listed above)" : ""}. Count the stone stacks in the painting, inside and outside the walls: every other chimney or stone stack is an added piece, with furniture true.`;
}

/** The words the bridge sends to the vision model with the photograph (picture 1) and the painting (picture 2). */
export function lookPrompt(place, floor = place.floors[0], pad = padTo(place)) {
  return [
    `You are checking a painted top-down battle map of a ${asLevel(place, floor).kind} against the plain 3D render it was painted from. Picture 1 is the render: it shows exactly what should stand where. Picture 2 is the painting.`,
    "The render holds these rooms and pieces, each with the centre of where picture 1 shows it, in percent of the picture from the left edge and from the top edge:",
    ...lookInventory(place, floor, pad),
    /* 0.8.2 (Fable review 10, finding 2): a second chimney stack painted against the farmhouse's wall passed the look, which never counted
       them; each is named, and any other stack is an added piece (furniture, so a repaint is asked) */
    chimneyLookLine(floor),
    "Look at picture 2 closely, room by room, against picture 1. List every piece of furniture or other object standing on the floor or the ground in the painting that the render does not have at that place: an extra piece, a second copy of a listed piece, or a listed piece painted somewhere else than where the render shows it. Count it even when it stands right beside a listed piece or against a wall.",
    /* 0.9.2: the painter is asked for small signs of the place's life (lived.mjs), so the look is told the same rule */
    "Do not count: small things lying on top of a table, bench, counter, shelf, bed or other listed piece (tools, plates, mugs, candles, a jug, a cloak); cloaks or tools hung on wall pegs; small signs of use or neglect on a floor or wall: soot, ash, scorch marks, stains, scuffs, crumbs, spilled grain, straw, dust, dead leaves, cracks or other wear. Added furniture, however small, still counts. Do not count either a listed piece drawn in another style or colour, a little bigger or a little off its place; walls, doors and windows.",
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
  /* 0.8.3: the count's answer (zones) is judged piece by piece; the free look's (added, missing) as before */
  if (/"zones"\s*:/.test(String(text ?? ""))) return judgeCount(place, floor, text, pad);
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
const lookWords = w => String(w ?? "").toLowerCase().replace(/[^a-z ]/g, " ").split(/\s+/).filter(x => x && !["a", "an", "the", "of", "with", "and", "on"].includes(x)).map(one);
/* a plural to its one (0.11.1, code review MG-10: "tables" was cut to "tabl", "beds" not at all): shelves, boxes, benches, berries, tables */
const one = w => (w.length < 4 || /ss$/.test(w) ? w : w.replace(/ves$/, "f").replace(/ies$/, "y").replace(/(s|x|z|ch|sh)es$/, "$1").replace(/s$/, ""));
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
    const ground = r ? null : groundAt(place, floor, Math.floor(x.pct.x / 100 * pad.cols - pad.ox), Math.floor(x.pct.y / 100 * pad.rows - pad.oy));
    const where = `${x.what}${x.beside && !/^none$/i.test(x.beside) ? ` beside ${x.beside}` : ""} ${r ? `in ${r.label}` : floor.outside === "rock" || floor.outside === "earth" ? `in the ${ground} outside the walls` : floor.outside === "below" ? "outside the walls, over the yard far below" : `on the ${ground} outside`}, centred about ${x.pct.x}% from the left and ${x.pct.y}% from the top of the picture`;
    /* a listed piece's second copy, or the piece itself away from its place: never "not in the list", which wiped the real one live */
    const words = x.wall ? `${where}, is a wall or partition the plan doesn't have: paint ${r ? "the room's own floor" : "the open ground"} there, open as in the list`
      : p && x.stray ? `${where}, is ${p.label} pulled out into the room: it stands against the wall at its own place (${own}); put it back there, against the wall`
      : p ? (x.moved ? `${where}, is ${p.label} away from its own place (${own}): move it back there` : `${where}, is a second ${p.label.replace(/^(a|an|the) /i, "")}: the list has one, ${own}; keep that one exactly where it is and remove only this copy`)
      : `${where}, is not in the list`;
    const said = x.blocks ? `${words}; it stands on the square at the end of the stairs, which must be left clear` : words;
    return { zone: x.zone, ...(ground ? { ground } : {}), squares: Math.max(1, Math.round(x.area)), box: x.box, look: true, ...(p ? { piece: x.piece, moved: !!x.moved } : {}), words: said };
  });
}

/* ---------- the count (0.8.3): the look room by room, every piece counted against the model ----------
   Fable reviews 10 to 12 (0.8.2) found Google's added, doubled and moved pieces that the free look let through: a privy and a hen coop
   painted twice, a plank partition reading as an inner wall, a bed and chest mid-room, a rack of tongs mid-floor, a grindstone a square and
   a half off, a third sarcophagus for two. The free look was handed the model's list with each piece's place and asked what differed; it
   mostly agreed. The count asks it only what it sees: for each room, by its outline and the kinds of piece the room may hold, every piece
   standing in it with its box. The comparison is ours: each kind matched piece to piece by nearness, so a second copy, a piece that
   wandered, a missing one and a thing of no listed kind are named exactly. */
/* near: squares a seen piece may sit from its own and still be it; moved: how far off its own (box edge to box edge) a seen piece must be
   to be called moved (0.8.3 measuring on the kept farm: flash's boxes stray one to one and a half squares from where the piece is
   painted; a privy or coop really moved shows two and a half or more); small: kinds whose second or missing one is polish, not a repaint
   (a third barrel in a store; a stool) unless painted bigger than three squares; wallOn, wallOff: a piece the model stands within half a
   square of a wall, seen more than two squares from every wall of its room, has been pulled out into the room, however near
   its own place (the kept smithy's tongs rack, painted two squares out on the floor) */
export const COUNT = { near: 1.5, moved: 2.5, big: 3, wallOn: 0.5, wallOff: 2, small: ["bucket", "sack", "barrel", "stool", "chair", "crate", "basket", "pegs", "candle", "lantern", "urn", "bin", "stump"] };
const pctOf = (v, n, o) => Math.round(1000 * (o + v) / n) / 10;
/** The zones the count asks about: each room, and outside (the yard; on an upper floor only its chimney stacks). Pure. */
export function countZones(place, floor, pad = padTo(place)) {
  const pieces = standing(floor).filter(p => (!p.stair || isFall(p)) && !p.part && !p.fallen);   /* (0.21.2: a fall of rubble is painted with its floor, so the count knows it) */
  const zones = floor.rooms.map((r, i) => ({ n: String(i + 1), id: r.id, label: r.label, room: r, box: { x0: pctOf(r.x, pad.cols, pad.ox), y0: pctOf(r.y, pad.rows, pad.oy), x1: pctOf(r.x + r.w, pad.cols, pad.ox), y1: pctOf(r.y + r.h, pad.rows, pad.oy) },
    pieces: pieces.filter(p => roomAt(floor, p.x + p.w / 2, p.y + p.h / 2) === r) }));
  const out = pieces.filter(p => !roomAt(floor, p.x + p.w / 2, p.y + p.h / 2) && (floor.outside === "yard" || p.kind === "chimney")).concat(roofStacks(floor));
  if (floor.outside !== "rock" && floor.outside !== "earth") zones.push({ n: "0", id: "outside", label: floor.outside === "yard" ? (floor.rooms.length ? "outside on the ground round the building" : "the open ground") : "outside the walls", box: null, pieces: out, upper: floor.outside !== "yard" });
  return zones;
}
const short = l => String(l ?? "").replace(/^(a|an|the) /i, "").replace(/(,| with | against | beside | by the | on the | in the ).*$/, "").slice(0, 40);
/** The words for the count. Pure. */
export function countPrompt(place, floor = place.floors[0], pad = padTo(place)) {
  const zones = countZones(place, floor, pad);
  const zl = zones.map(z => { const kinds = new Map(); for (const p of z.pieces) { const e = kinds.get(p.kind) ?? new Set(); e.add(short(p.label)); kinds.set(p.kind, e); }
    const vocab = [...kinds].map(([k, ls]) => `${k} (${[...ls].slice(0, 3).join("; ")})`).join(", ");
    const k = v => Math.round(v * 10), where = z.box ? `inside the outline box_2d [${k(z.box.y0)}, ${k(z.box.x0)}, ${k(z.box.y1)}, ${k(z.box.x1)}]` : !floor.rooms.length ? "the whole picture" : z.upper ? "outside the building's walls (the yard far below is not part of this floor: list only chimney stacks there)" : "outside the building's walls";
    return `Zone ${z.n}, ${z.label}, ${where}: kinds here ${vocab || "none (it should be empty)"}.`; });
  return [
    `You are counting the furniture in a painted top-down battle map of a ${asLevel(place, floor).kind}. Picture 1 is a plain 3D render, for reference only; picture 2 is the painting. Count only what picture 2 shows.`,
    "The map is cut into zones; each room's outline is a box_2d [ymin, xmin, ymax, xmax] on a 0 to 1000 scale of picture 2:",
    ...zl,
    "For each zone, list every piece of furniture or fitting standing on the floor or the ground inside it in picture 2, one entry a piece: give it the kind word from that zone's kinds that names it, or \"other: \" and a few words when none fits; and its box_2d. List two of a kind as two entries, even side by side. A piece standing on the line between two zones goes in the zone that holds its middle.",
    "Do not list: chairs, stools or benches drawn round a table (they go with the table); rugs; things on top of a table, shelf or other piece; things hung on walls; stairs, steps and stairwells; doors, windows, walls; small signs of use or neglect on the floor or on a piece (soot, ash, stains, wear, crumbs, spilled grain, straw, dust, dead leaves, a cloak or blanket on a bed). Apart from the seats round a table, a piece of furniture picture 1 does not have is always listed.",
    "Also list, under walls, any wall, partition, screen or fence painted inside a zone that picture 1 does not have.",
    "Answer with JSON only, no other words, in this shape:",
    '{"zones": [{"zone": "1", "pieces": [{"kind": "bed", "box_2d": [120, 80, 260, 150]}]}], "walls": [{"what": "a plank partition", "box_2d": [300, 400, 500, 420]}]}',
    "Every box_2d is [ymin, xmin, ymax, xmax] on a 0 to 1000 scale of picture 2. List every zone, an empty one with no pieces."
  ].join("\n");
}
/** The count's answer read against the model, in the look's own shape (`added`, `missing`, `major`), so the repaint and the GM's words work
    as before: a second copy, a moved piece (`moved`, listed as added at its new place and missing from its own), a missing piece, a thing of
    no listed kind, a painted partition. Pure. */
/** The count's JSON, mended: the vision model (gemini-3.8-flash, 0.8.3's measuring) drops a box's closing bracket now and then
    (`[601, 130, 626, 159}]`), which no parser takes; so a box missing it gets it back, and when the whole still won't parse, each zone's
    pieces and each wall are read one by one from the words. Pure. */
export function countJson(text) {
  const s = String(text ?? "").replace(/("box_2d"\s*:\s*\[\s*-?[\d.]+\s*,\s*-?[\d.]+\s*,\s*-?[\d.]+\s*,\s*-?[\d.]+)\s*\}/g, "$1]}");
  const j = lookJson(s); if (j && Array.isArray(j.zones)) return j;
  /* read piece by piece, each box with the words just before it (review of 0.8.3: a fixed "kind then box" order dropped a zone's pieces;
     0.8.3 live: flash put "walls": [] inside every zone, dropped a piece's opening `{"kind":` and once wrote "box" for "box_2d"; cutting
     the answer at the first "walls" had left out four of seven rooms) */
  const num = '\\s*(-?[\\d.]+)\\s*', BOX = `"box(?:_2d)?"\\s*:\\s*\\[${num},${num},${num},${num}`;
  const parts = s.split(/"zone"\s*:\s*"?/).slice(1); if (!parts.length) return null;
  const zones = [], walls = [];
  for (const part of parts) {
    const n = part.match(/^(?:zone\s*)?(\w+)/i)?.[1], pieces = []; let got = 0;
    const take = (k, w, b) => { got++; if (k === "what") walls.push({ what: w, box_2d: b }); else pieces.push({ kind: w, box_2d: b }); };
    /* the words before the box, or (the box first) after it */
    for (const m of part.matchAll(new RegExp(`(?:"(kind|what)"\\s*:\\s*)?"([^"]*)"\\s*,\\s*${BOX}\\s*\\]`, "g"))) take(m[1], m[2], m.slice(3, 7).map(Number));
    for (const m of part.matchAll(new RegExp(`\\{\\s*${BOX}\\s*\\]\\s*,\\s*"(kind|what)"\\s*:\\s*"([^"]*)"`, "g"))) take(m[5], m[6], m.slice(1, 5).map(Number));
    /* a zone whose boxes didn't all read is left out (not looked at), never read as short */
    if (n && got >= (part.match(/"box(?:_2d)?"\s*:/g) ?? []).length) zones.push({ zone: n, pieces });
  }
  return { zones, walls, mended: true };
}
export function judgeCount(place, floor, text, pad = padTo(place)) {
  const j = countJson(text);
  if (!j || typeof j !== "object" || !Array.isArray(j.zones)) return { added: [], missing: [], major: 0, error: "The count's answer wasn't JSON in the asked shape.", counted: true };
  /* boxes as Gemini's vision models are trained to give them (box_2d: ymin, xmin, ymax, xmax on 0 to 1000): asked in percent (x, y, w, h)
     on the first try the answer slid between scales and shapes within one reply */
  const zones = countZones(place, floor, pad), byN = new Map(zones.map(z => [z.n, z])), small = new Set(COUNT.small);
  /* an answer whose every number sits under 100 on a map whose rooms run past 150 (thousandths) was given in percent: unreadable, as a
     failed look is (review: else everything reads missing in the top-left corner and a big repaint is bought) */
  const nums = [...j.zones.flatMap(z => Array.isArray(z?.pieces) ? z.pieces : []), ...(Array.isArray(j.walls) ? j.walls : [])].flatMap(t => Array.isArray(t?.box_2d) ? t.box_2d.map(Number) : []).filter(Number.isFinite);
  const far = Math.max(0, ...zones.filter(z => z.box).flatMap(z => [z.box.x1, z.box.y1])) * 10;
  if (nums.length >= 8 && Math.max(...nums) <= 100 && far > 150) return { added: [], missing: [], major: 0, error: "The count's answer was off the scale (every box under 100).", counted: true };
  const boxOf = t => { const b = Array.isArray(t?.box_2d) ? t.box_2d.map(Number) : null; if (!b || b.length !== 4 || !b.every(v => Number.isFinite(v) && v >= -5 && v <= 1005)) return null;
    const [y0, x0, y1, x1] = b.map(v => v / 10), w = x1 - x0, h = y1 - y0; if (w <= 0 || h <= 0) return null;
    return { x: x0 / 100 * pad.cols - pad.ox, y: y0 / 100 * pad.rows - pad.oy, w: w / 100 * pad.cols, h: h / 100 * pad.rows, pct: { x: Math.round(x0 + w / 2), y: Math.round(y0 + h / 2) } }; };
  const mid = b => [b.x + b.w / 2, b.y + b.h / 2], d2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const gapOf = (a, b) => Math.hypot(Math.max(0, a.x - (b.x + b.w), b.x - (a.x + a.w)), Math.max(0, a.y - (b.y + b.h), b.y - (a.y + a.h)));
  const overlap = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const edge = (b, r) => Math.min(b.x - r.x, b.y - r.y, r.x + r.w - (b.x + b.w), r.y + r.h - (b.y + b.h));
  const at = p => ({ x: Math.round(100 * (pad.ox + p.x + p.w / 2) / pad.cols), y: Math.round(100 * (pad.oy + p.y + p.h / 2) / pad.rows) });
  /* "other: a stool" is as small as a stool */
  const isSmall = s => small.has(s.kind) || (/^other\b/.test(s.kind) && COUNT.small.some(k => new RegExp(`\\b${k}`).test(s.words.toLowerCase())));
  const added = [], missing = [], seenZones = new Set(), listed = new Set(zones.flatMap(z => z.pieces));
  const others = floor.pieces.filter(p => !p.on && !listed.has(p));
  const free = new Set(), loose = [];   /* the model's pieces nobody saw, and seen boxes nothing took, over all the zones looked at */
  for (const z of j.zones) {
    const zone = byN.get(String(z?.zone ?? "").replace(/^zone\s*/i, "")); if (!zone || seenZones.has(zone.n)) continue; seenZones.add(zone.n);
    const seen = (Array.isArray(z.pieces) ? z.pieces : []).map(t => ({ kind: String(t?.kind ?? "other").toLowerCase().trim(), box: boxOf(t), words: String(t?.kind ?? "").slice(0, 80), zone })).filter(s => s.box);
    /* each kind matched piece to piece: a seen box over the piece's own is it, whatever their middles (a long fence seen in two
       lengths, a bench seen at one end); else the nearest. 0.8.3 measuring: by middles alone the farm's one front fence, painted in two
       lengths, read as a fence moved and a second fence */
    const mine = new Set(zone.pieces), pairs = [];
    for (const s of seen) for (const p of zone.pieces) if (p.kind === s.kind) { const g = gapOf(s.box, p); pairs.push({ s, p, d: d2(mid(s.box), mid(p)), g, c: g === 0 ? d2(mid(s.box), mid(p)) / 10 : g + 1 }); }
    pairs.sort((a, b) => a.c - b.c);
    const used = new Set();
    for (const { s, p, d, g } of pairs) { if (used.has(s) || !mine.has(p)) continue; used.add(s); mine.delete(p);
      /* one seen box drawn round a row of like pieces (four stalls seen as one long stall) is all of them; only a box clearly longer
         than the piece it took (review: a loose box over one bed swallowed the next) */
      if (Math.max(s.box.w, s.box.h) >= 1.5 * Math.max(p.w, p.h)) for (const q of [...mine]) if (q.kind === s.kind && overlap(s.box, q) >= LOOK.inside * q.w * q.h) mine.delete(q);
      const stray = zone.room && edge(p, zone.room) <= COUNT.wallOn && edge(s.box, zone.room) > COUNT.wallOff;
      if ((g > COUNT.moved && d > COUNT.near) || stray) { added.push({ ...(stray ? { stray: true } : {}), what: short(p.label), beside: "none", box: s.box, area: Math.round(s.box.w * s.box.h * 100) / 100, zone: zone.id, furniture: true, same: false, piece: p.id ?? p.label, moved: true, major: !small.has(p.kind), pct: s.box.pct, off: Math.round(d * 10) / 10 });
        missing.push({ what: p.label, pct: at(p), piece: p.id ?? p.label, major: true, moved: true }); } }
    for (const s of seen) { if (used.has(s)) continue;
      const area = s.box.w * s.box.h, over = p => overlap(s.box, p) / Math.max(area, 0.01);
      /* more of a piece already seen (its other length), or a listed piece called by another word (a wardrobe called a cupboard): that
         piece, seen; review of 0.8.3: it was dropped as added but left missing, a false repaint */
      const covers = zone.pieces.filter(p => (over(p) >= LOOK.inside || overlap(s.box, p) >= LOOK.inside * p.w * p.h) && (p.kind === s.kind || !zone.pieces.some(q => q.kind === s.kind)));
      if (covers.length) { for (const p of covers) mine.delete(p); continue; }
      /* a piece the count doesn't list but the model has (a stair flight seen as a ladder, a kitchen garden, a rug): not added.
         0.8.3 measuring: the farm's barn stair read as shelves and a ladder, its kitchen garden as an added vegetable patch */
      if (others.some(p => overlap(s.box, p) >= 0.5 * Math.min(area, p.w * p.h))) continue;
      loose.push(s); }
    for (const p of mine) free.add(p);
  }
  /* a box whose middle fell over the line into the next room is that room's piece, seen (review of 0.8.3: a piece by a shared wall read
     missing in its room and added in the next) */
  const zoneOf = new Map(zones.flatMap(z => z.pieces.map(p => [p, z])));
  for (const s of [...loose]) { const p = [...free].filter(q => q.kind === s.kind && zoneOf.get(q) !== s.zone && gapOf(s.box, q) <= COUNT.near).sort((a, b) => gapOf(s.box, a) - gapOf(s.box, b))[0];
    if (p) { free.delete(p); loose.splice(loose.indexOf(s), 1); } }
  for (const s of loose) { const area = s.box.w * s.box.h, zone = s.zone;
    const twin = zone.pieces.filter(p => p.kind === s.kind).sort((a, b) => d2(mid(a), mid(s.box)) - d2(mid(b), mid(s.box)))[0];
    const major = !isSmall(s) || area >= COUNT.big;
    added.push({ what: twin ? short(twin.label) : s.words.replace(/^other:?\s*/i, "") || "something", beside: "none", box: s.box, area: Math.round(area * 100) / 100, zone: zone.id, furniture: !isSmall(s), same: false,
      ...(twin ? { piece: twin.id ?? twin.label, second: true } : {}), major, pct: s.box.pct }); }
  for (const p of free) missing.push({ what: p.label, pct: at(p), piece: p.id ?? p.label, major: !small.has(p.kind), moved: false });
  /* a wall or partition the render lacks */
  const near = (b, w) => { const hz = Math.abs(w.a[1] - w.b[1]) < 0.01, vt = Math.abs(w.a[0] - w.b[0]) < 0.01;
    if (hz && b.w >= b.h) { const lo = Math.min(w.a[0], w.b[0]), hi = Math.max(w.a[0], w.b[0]); return Math.abs(b.y + b.h / 2 - w.a[1]) <= 0.75 && Math.min(hi, b.x + b.w) - Math.max(lo, b.x) >= 0.5 * b.w; }
    if (vt && b.h >= b.w) { const lo = Math.min(w.a[1], w.b[1]), hi = Math.max(w.a[1], w.b[1]); return Math.abs(b.x + b.w / 2 - w.a[0]) <= 0.75 && Math.min(hi, b.y + b.h) - Math.max(lo, b.y) >= 0.5 * b.h; }
    return false; };
  for (const t of Array.isArray(j.walls) ? j.walls : []) { const b = boxOf(t); if (!b) continue;
    /* a stair flight or another piece the model has, called a partition (the kept smithy's stair "and partition"): not a wall */
    if (floor.pieces.some(p => !p.on && overlap(b, p) >= 0.5 * Math.min(b.w * b.h, p.w * p.h))) continue;
    /* the model's own wall, boxed a little off (flash's boxes stray a square): not a new one (review of 0.8.3) */
    if ((floor.walls ?? []).some(w => near(b, w))) continue;
    const r = roomAt(floor, b.x + b.w / 2, b.y + b.h / 2);
    added.push({ what: String(t.what ?? "a partition wall").slice(0, 60), beside: "none", box: b, area: Math.round(b.w * b.h * 100) / 100, zone: r?.id ?? "outside", furniture: true, same: false, wall: true, major: true, pct: b.pct }); }
  /* a piece painted on the square at a flight's foot or head blocks the only way up or down, whatever its size (Fable review 15 of 0.8.3:
     a barrel at the smithy stair's foot) */
  const ends = [];
  for (const st of place.stairs ?? []) { const step = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };
    const endSq = face => { const [dx, dy] = step[face] ?? [0, 0]; if (!dx && !dy) return null;
      const x = dx > 0 ? st.x + st.w : dx < 0 ? st.x - 1 : st.x, y = dy > 0 ? st.y + st.h : dy < 0 ? st.y - 1 : st.y;
      return { x, y, w: dx ? 1 : st.w, h: dy ? 1 : st.h }; };
    if (st.lower === floor.id && st.footFace) ends.push(endSq(st.footFace));
    if (st.upper === floor.id && st.headFace) ends.push(endSq(st.headFace)); }
  for (const x of added) if (!x.wall && x.box && ends.some(e => e && overlap(x.box, e) >= 0.25)) { x.major = true; x.blocks = true; }
  /* a zone the answer left out was not looked at: the count is no count, as a failed look is (review of 0.8.3: a partial answer passed
     every room it skipped) */
  if (seenZones.size < zones.length) return { added, missing, major: 0, error: `The count's answer left out ${zones.length - seenZones.size} of ${zones.length} zones.`, counted: true, zones: seenZones.size, of: zones.length };
  return { added, missing, major: added.filter(x => x.major).length + missing.filter(x => x.major && !x.moved).length, counted: true, zones: seenZones.size, of: zones.length };
}
