/* Crypts (0.7.0; Rhea, 2026-12-12: "Ruins and crypts together"; "Pick it in the dialog" for the way in; "Tended, abandoned, defiled"
   for its states). The first underground place: a burial passage with chambers off both sides and a hall at its far end, all stone, solid
   rock beyond the walls, no windows. The way in is a flight of stone steps at the passage's near end: up to the surface (the crypt alone),
   or up into a small stone tomb house (a chapel for a grand crypt) built as the ground floor above it.
   - Size: small two chambers, medium four, large six (half on each side of the passage). Means: humble (a family tomb), comfortable (a
     village catacomb), grand (a noble family's crypt; the hall gets pillars, the building above is a chapel).
   - Archways (empty, a square wide) into most chambers; one or two sealed chambers have an iron-bound door; the hall opens off the passage
     by an archway two squares wide. Crypts have few doors (the community maps: 0 to 1.1 per 100 squares).
   - States: tended (swept, candles and braziers lit, warm), abandoned (dark, dust and cobwebs), defiled (cultists or the risen dead: a cold
     green-blue glow, lids shoved off, bones on the floor, a ritual circle in the hall).
   Pure logic, no Foundry globals. The same brief always gives the same crypt. */
/* CRYPT_WORDS and ENTRANCES live in brief.mjs, which reads them as it loads: defined here, a load of this file first would hit them
   before they exist through the import cycle (review 0.7.0) */
import { wallsOf, YARD, CRYPT_WORDS, ENTRANCES } from "./brief.mjs";
export { CRYPT_WORDS, ENTRANCES };
import { furnish } from "./furnish.mjs";
import { FLIGHT } from "./floors.mjs";
import { kindOf } from "./catalog.mjs";

/* chambers in each row, and rows of chambers, by size (a large crypt has three rows off two passages, not a longer passage: the longest
   would have been 38 squares, past the 30 a painting holds sharp, brief.mjs YARD); a chamber's width and depth, the hall's width, by means */
const PER_SIDE = { small: 1, medium: 2, large: 2 };
const TIERS = { small: 2, medium: 2, large: 3 };
const MAX_SIDE = 30;
const CHAMBER = { humble: { w: 4, d: 5 }, comfortable: { w: 5, d: 5 }, grand: { w: 5, d: 6 } };
const HALL_W = { humble: 6, comfortable: 7, grand: 9 };
const SEALED = { small: 1, medium: 1, large: 2 };
/* the tomb house: humble and comfortable a small stone tomb house, grand a chapel; its inside size */
const HOUSE = { humble: { w: 5, h: 5 }, comfortable: { w: 6, h: 6 }, grand: { w: 8, h: 10 } };
const ROCK = 2;   /* squares of solid rock round a crypt alone */
const ENTRY = 4;  /* the passage's near end, where the steps come down: no chambers off it */
export const COLD_LIGHT = "#5fe0c8";   /* a defiled crypt's light: cold green-blue */
const ORD = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"];

function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const hashOf = str => [...String(str)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const unitH = (x, y) => ({ a: [x, y], b: [x + 1, y] }), unitV = (x, y) => ({ a: [x, y], b: [x, y + 1] });

/** A crypt from a normal brief (`kind` "crypt"; brief.mjs `normalBrief` fills `entrance` and keeps `condition` to a crypt's state): a shell
    with its floors, rooms, walls and openings, its steps' pieces, and no furniture yet. */
export function cryptShell(brief) {
  const rand = rng(hashOf(`crypt|${brief.size}|${brief.means}|${brief.seed}`)), house = brief.entrance === "house";
  const n = PER_SIDE[brief.size], C = CHAMBER[brief.means], d = C.d, hw = HALL_W[brief.means] + (brief.size === "large" ? 1 : 0);
  /* chamber widths: the means' width, one wider or narrower by the layout number (never under 4) */
  const ws = () => Array.from({ length: n }, () => Math.max(4, C.w + (rand() < 0.3 ? 1 : rand() < 0.2 ? -1 : 0)));
  const tiers = Array.from({ length: TIERS[brief.size] }, ws);
  const H = HOUSE[brief.means], X0 = house ? YARD + 2 : ROCK + 1, Y0 = ROCK;
  let run = Math.max(...tiers.map(r => r.reduce((a, b) => a + b, 0))), hallW = hw;
  /* fit the painting: narrow the hall (never under half its length, the room-shape rule), then the chambers (never under 4) */
  const hallMin = Math.max(6, d + 1);
  while (X0 + ENTRY + run + hallW + ROCK > MAX_SIDE && hallW > hallMin) hallW--;
  while (X0 + ENTRY + run + hallW + ROCK > MAX_SIDE && run > 4 * n) run--;
  /* every row of chambers fills the passage's length: the widest chamber gives way, or the last takes the rest */
  const fill = row => { for (;;) { const s = row.reduce((a, b) => a + b, 0); if (s === run) return row; if (s < run) { row[row.length - 1] += run - s; return row; }
    const i = row.indexOf(Math.max(...row)); row[i]--; } };
  tiers.forEach(fill);
  /* rows from the top: chambers, a passage, chambers. A large crypt adds a lower passage under them, running on under the hall (the hall
     stays two rows of chambers tall, or it would be more than twice as long as it is wide), and a third row of chambers below it, the
     last of them under the hall. */
  const passY = tiers.slice(1).map((_, i) => Y0 + d + i * (d + 2)), tierY = tiers.map((_, i) => Y0 + i * (d + 2));
  const Ys = passY[0], xEnd = X0 + ENTRY + run, bottom = tierY[tierY.length - 1] + d, hallH = 2 * d + 2, rooms = [];
  if (tiers.length > 2) tiers[2].push(hallW);
  passY.forEach((py, i) => rooms.push(i === 0
    ? { id: "passage", purpose: "passage", zone: "corridor", label: passY.length > 1 ? "the upper burial passage" : "the burial passage", x: X0, y: py, w: ENTRY + run, h: 2, floor: "stone" }
    : { id: `passage-${i + 1}`, purpose: "passage", zone: "corridor", label: "the lower burial passage", x: X0 + ENTRY, y: py, w: run + hallW, h: 2, floor: "stone" }));
  let k = 0;
  tiers.forEach((row, ti) => { let x = X0 + ENTRY;
    row.forEach((w, col) => { rooms.push({ id: `tomb-${k + 1}`, purpose: "tomb", zone: "private", label: `the ${ORD[k]} burial chamber`, x, y: tierY[ti], w, h: d, floor: "stone", tier: ti, col }); x += w; k++; }); });
  const hallLabel = { humble: "the family's burial hall", comfortable: "the hall of the dead", grand: "the great hall of the crypt" }[brief.means];
  rooms.push({ id: "hall", purpose: "crypthall", zone: "public", label: hallLabel, x: xEnd, y: Y0, w: hallW, h: hallH, floor: "stone" });
  /* the ways through: an archway into each chamber (the sealed ones a door), the hall's archway two squares wide */
  const chambers = rooms.filter(r => r.purpose === "tomb"), sealed = new Set();
  const order = [...chambers].map(r => ({ r, s: rand() })).sort((a, b) => a.s - b.s);
  for (let i = 0; i < SEALED[brief.size] + (brief.means === "grand" ? 1 : 0) && i < order.length; i++) sealed.add(order[i].r.id);
  const openings = [];
  for (const r of chambers) {
    /* the top row opens down onto the first passage, the bottom row up onto the last; a middle row's chambers take turns */
    const ti = r.tier, last = tiers.length - 1, down = ti === 0 || (ti < last && r.col % 2 === 1), ly = down ? r.y + d : r.y, t = r.x + Math.floor((r.w - 1) / 2) + (r.w % 2 ? 0 : rand() < 0.5 ? 0 : 1);
    openings.push(sealed.has(r.id) ? { kind: "door", ...unitH(t, ly), label: `the iron-bound door of ${r.label}` } : { kind: "gap", ...unitH(t, ly), arch: true, label: `the archway into ${r.label}` });
    if (sealed.has(r.id)) r.label = r.label.replace(/^the /, "the sealed ");
  }
  for (const yy of [Ys, Ys + 1]) openings.push({ kind: "gap", ...unitV(xEnd, yy), arch: true, pair: "hall-arch", label: `the archway into ${hallLabel}` });
  /* a large crypt's hall opens down onto the lower passage too, by a second archway two squares wide in the middle of its bottom wall */
  if (passY.length > 1) { const ax = xEnd + Math.floor(hallW / 2) - 1;
    for (const xx of [ax, ax + 1]) openings.push({ kind: "gap", ...unitH(xx, Y0 + hallH), arch: true, pair: "hall-arch-2", label: `the lower archway into ${hallLabel}` }); }
  for (const r of chambers) { delete r.tier; delete r.col; }
  /* the steps: a flight along the passage's top wall at its near end, rising toward the near end (foot inside the passage) */
  const box = { x: X0 + 0.04, y: Ys + 0.04, w: FLIGHT - 0.08, h: 0.92 };
  const crypt = { id: "crypt", name: "Crypt", elev: house ? -10 : 0, height: 10, outside: "rock", rooms, walls: wallsOf(rooms), openings, pieces: [], lights: [], sparse: true,
    ...(house ? {} : { entry: "stairs" }) };
  const place = { schema: 2, cols: 0, rows: 0, crypt: brief.condition, floors: [crypt] };
  const stoneUp = house ? `worn stone steps going up to the ${brief.means === "grand" ? "chapel" : "tomb house"}` : "worn stone steps going up to the surface";
  crypt.pieces.push({ id: house ? "stair-crypt-up" : "steps-up", kind: "stairs", label: stoneUp, ...box, z: 9, color: "#8a847a", face: "e", keep: true, ...(house ? { stair: "stair-crypt" } : { entry: true }) });
  let cols = xEnd + hallW + ROCK, rows = bottom + ROCK;
  if (house) {
    /* the building above: its top-left room square one left of the steps' head, its top wall the steps' wall, so the stairwell stands against
       it; the front door in its bottom wall; a yard of YARD squares round it (the crypt runs on under the yard) */
    const hx = X0 - 2, hy = Ys, chapel = brief.means === "grand";
    const room = { id: chapel ? "chapel" : "tombhouse", purpose: chapel ? "chapel" : "tombhouse", zone: "public", label: chapel ? "the chapel" : "the tomb house", x: hx, y: hy, w: H.w, h: H.h, floor: "stone" };
    const ops = [];
    const fx = hx + Math.floor(H.w / 2) - (chapel ? 1 : 0);
    if (chapel) ops.push({ kind: "door", ...unitH(fx, hy + H.h), front: true, pair: "chapel-front", label: "the chapel's double front door" }, { kind: "door", ...unitH(fx + 1, hy + H.h), front: true, pair: "chapel-front", label: "the chapel's double front door" });
    else ops.push({ kind: "door", ...unitH(fx, hy + H.h), front: true, label: "the tomb house's iron-bound door" });
    /* windows: none in a humble tomb house, two narrow ones in a comfortable one, four in a chapel's side walls */
    const winYs = chapel ? [hy + 3, hy + H.h - 3] : brief.means === "comfortable" ? [hy + Math.floor(H.h / 2)] : [];
    for (const wy of winYs) ops.push({ kind: "window", ...unitV(hx, wy) }, { kind: "window", ...unitV(hx + H.w, wy) });
    const ground = { id: "ground", name: "Ground floor", elev: 0, height: 10, outside: "yard", rooms: [room], walls: wallsOf([room]), openings: ops, pieces: [], lights: [], sparse: true };
    ground.pieces.push({ id: "stair-crypt-down", kind: "stairwell", label: "the open stairwell of the stone steps down to the crypt, with an iron railing", ...box, z: 3, color: "#5d5850", face: "w", stair: "stair-crypt", floor: "ground", keep: true });
    crypt.pieces[0].floor = "crypt";
    place.floors.unshift(ground);
    place.stairs = [{ id: "stair-crypt", lower: "crypt", upper: "ground", x: X0, y: Ys, w: FLIGHT, h: 1, footFace: "e", headFace: "w" }];
    rows = Math.max(rows, hy + H.h + YARD); cols = Math.max(cols, hx + H.w + YARD);
    place.yard = { ground: "grass", paths: [{ x: fx, y: hy + H.h, w: chapel ? 2 : 1, h: rows - (hy + H.h) }] };
  }
  place.cols = cols; place.rows = rows;
  return place;
}

/** A crypt's state laid over its furniture: tended (lit, warm), abandoned (dark, cold, dust), defiled (cold green-blue, opened tombs,
    bones, a ritual circle). Changes and returns the place. */
export function dress(place, state, seed = 1) {
  const rand = rng(hashOf(`crypt-dress|${state}|${seed}`));
  for (const f of place.floors) {
    if (state === "abandoned") {
      f.lights = [];
      f.pieces = f.pieces.filter(p => p.kind !== "candle");
      for (const p of f.pieces) {
        if (p.kind === "brazier") p.label = "a cold, rusted iron brazier";
        if (p.surface) p.surface = "thick dust, a toppled candlestick and dead leaves";
      }
      continue;
    }
    for (const l of f.lights) { l.always = true; l.why = state === "defiled" ? "a cold flame that never goes out" : "kept lit by the family's servants"; }
    if (state === "defiled") {
      for (const l of f.lights) l.color = COLD_LIGHT;
      for (const p of f.pieces) {
        if (p.kind === "brazier") p.label = "an iron brazier burning with a cold green-blue flame";
        if (p.kind === "candle") p.label = "a black candle burning with a cold green flame";
        if (p.kind === "sarcophagus") p.label = `${p.label}, its lid shoved aside and its body gone`;
        if (p.kind === "altar") p.surface = "black candles, a bloodied knife and a skull";
        if (p.kind === "niches") p.label = `${p.label}, many of them torn open`;
      }
      /* bones on the floor of every room below ground, and the cult's circle in the hall */
      for (const r of f.rooms) {
        if (f.outside !== "rock") continue;
        /* the circle as big as the hall's clear floor allows: three squares across, else smaller */
        if (r.purpose === "crypthall") [3, 2.5, 2, 1.5].some(c => flat(f, r, { id: `circle-${r.id}`, kind: "circle", label: "a ritual circle chalked and daubed on the floor", w: c, h: c, color: "#7a2a2a" }, rand, true));
        flat(f, r, { id: `bones-${r.id}`, kind: "bones", label: "scattered bones and a cracked skull", w: 1.2, h: 0.8, color: "#d8cfb8" }, rand, false);
      }
    } else for (const p of f.pieces) if (p.kind === "brazier") p.label = "an iron brazier with a warm, steady fire";
  }
  return place;
}

/** Lays a flat piece (bones, a circle) on bare floor in a room: in the middle when `middle`, else anywhere clear of standing pieces. True if laid. */
function flat(f, r, piece, rand, middle) {
  const stand = f.pieces.filter(p => { const k = kindOf(p); return !k.flat && !k.hung && !p.on; });
  const hits = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.02 && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.02;
  const tries = [];
  for (let x = r.x + 0.1; x + piece.w <= r.x + r.w - 0.1; x += 0.5) for (let y = r.y + 0.1; y + piece.h <= r.y + r.h - 0.1; y += 0.5) {
    const box = { x, y, w: piece.w, h: piece.h };
    if (stand.some(p => hits(p, box)) || f.pieces.some(p => kindOf(p).flat && hits(p, box))) continue;
    const dm = Math.hypot(x + piece.w / 2 - (r.x + r.w / 2), y + piece.h / 2 - (r.y + r.h / 2));
    tries.push({ box, s: middle ? -dm + rand() * 0.1 : rand() });
  }
  tries.sort((a, b) => b.s - a.s);
  if (tries[0]) f.pieces.push({ ...piece, x: Math.round(tries[0].box.x * 1000) / 1000, y: Math.round(tries[0].box.y * 1000) / 1000, z: 0.05 });
  return !!tries[0];
}

/** A whole crypt from a normal brief: the shell, furnished, its state laid on, its name and words. */
export function cryptFromBrief(brief, words) {
  const shell = cryptShell(brief);
  Object.assign(shell, words);
  const place = furnish(shell, { seed: brief.seed });
  dress(place, brief.condition, brief.seed);
  place.lived = brief.condition !== "abandoned";
  return place;
}
