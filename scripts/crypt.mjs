/* Crypts (0.7.0; Rhea, 2026-12-12: "Ruins and crypts together"; "Pick it in the dialog" for the way in; "Tended, abandoned, defiled"
   for its states). The first underground place: a burial passage with chambers off both sides and a hall at its far end, all stone, solid
   rock beyond the walls, no windows. The way in is a flight of stone steps at the passage's near end: up to the surface (the crypt alone),
   or up into a small stone tomb house (a chapel for a grand crypt) built as the ground floor above it.
   - Size: small two chambers, medium four (half on each side of the passage), large seven (three rows off two passages, the last under the hall). Means: humble (a family tomb), comfortable (a
     burial vault), grand (a noble family's crypt; a hall wider than a vault spans has piers, the building above is a chapel).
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
import { openingSquares } from "./place.mjs";
import { addPiers } from "./posts.mjs";

/* chambers in each row, and rows of chambers, by size (a large crypt has three rows off two passages, not a longer passage: the longest
   would have been 38 squares, past the 30 a painting holds sharp, brief.mjs YARD); a chamber's width and depth, the hall's width, by means */
const PER_SIDE = { small: 1, medium: 2, large: 2 };
const TIERS = { small: 2, medium: 2, large: 3 };
const MAX_SIDE = 30;
const CHAMBER = { humble: { w: 4, d: 5 }, comfortable: { w: 5, d: 5 }, grand: { w: 5, d: 6 } };
const HALL_W = { humble: 6, comfortable: 7, grand: 9 };
const SEALED = { small: 1, medium: 1, large: 2 };
/* the tomb house: humble and comfortable a small stone tomb house, grand a chapel; its inside size */
/* 0.7.1: the chapel's nave runs east and west, from its door to its altar (was 8 by 10, its door in a long wall) */
const HOUSE = { humble: { w: 6, h: 5 }, comfortable: { w: 6, h: 6 }, grand: { w: 12, h: 6 } };   /* 0.15.0: six wide, what one roof spans, and longer (was 10 by 8); 0.22.0: a humble one a square longer, for a flight two wide */
const ROCK = 2;   /* squares of solid rock round a crypt alone */
const ENTRY = 4;  /* 0.7.1: the stairway: the flight (FLIGHT, 3) and the landing at its foot */
const r3 = v => Math.round(v * 1000) / 1000;
export const COLD_LIGHT = "#5fe0c8";   /* a defiled crypt's light: cold green-blue */
const ORD = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth"];

function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const hashOf = str => [...String(str)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const unitH = (x, y) => ({ a: [x, y], b: [x + 1, y] }), unitV = (x, y) => ({ a: [x, y], b: [x, y + 1] });

/** 0.7.1 (Rhea, 2026-12-14, 10:42 PM: "the staira are poorly placed ... the orentqation makes no since"; 10:46 PM: "this should not be a
    fixed thing but should depend on the layout of the first floor, and the general kind of crypt it is"): where the steps go down, chosen
    from the building above and the crypt. Every building over a crypt has its door in its west wall and its altar or offering table at the
    east end; the steps always go down eastward, so the crypt below starts at their foot and runs on east, under the floor and the yard.
    The flight is two squares wide everywhere (0.22.0: a queue on a narrow stair was the whole fight, and a coffin has bearers either side).
    - a humble tomb house: straight on from the door, down the middle;
    - a comfortable tomb house: straight on from the door, or along its north or south wall (by the layout number);
    - a chapel. Tended: down the side aisle, along the north or south wall, past the pews, so
      mourners can come and go; defiled: at the back, behind the altar, hidden from the nave; abandoned: either.
    - the crypt alone: straight down from the surface.
    Returns the room's size, the flight's place in it (`fx`, `fy`: its west end and top row, in squares from the room's top-left), its
    width, the way chosen, the door rows, and the pieces the way needs placed by hand (the chapel's pews, the altar in front of back steps). */
export function wayDown(brief, rand, { maxFx = 99 } = {}) {
  const house = brief.entrance === "house", chapel = house && brief.means === "grand", wide = 2;
  if (!house) return { wide, way: "edge" };
  const H = HOUSE[brief.means], W = H.w, D = H.h, mid = Math.floor((D - wide) / 2);
  if (!chapel) {
    const side = brief.means === "comfortable" && rand() < 0.5, north = rand() < 0.5;
    /* straight on: the door, one clear square, then the head of the steps; along a wall: the steps run by the north or south wall from
       the room's second square, the door in the middle of the west wall */
    return side ? { W, D, wide, way: north ? "side-north" : "side-south", fx: 2, fy: north ? 0 : D - wide, door: [Math.floor(D / 2)] }
      : { W, D, wide, way: "straight", fx: 1, fy: mid, door: [mid] };
  }
  /* back steps put the crypt's start at the chapel's east end: where the crypt is too long for that (past the 30 squares a painting holds),
     the side aisle */
  const back = W - 3 <= maxFx && (brief.condition === "defiled" || (brief.condition !== "tended" && rand() < 0.5)), north = rand() < 0.5, door = [2, 3];
  const altar = (x, y, h) => ({ id: "chapel-altar", kind: "altar", label: "the chapel's stone altar", x, y, w: 0.9, h, z: 3.2, color: "#8f8a80", face: "w", surface: "candles, a holy book and a silver bowl" });
  let pews = 0;
  const pew = (x, y) => ({ id: `pew-${++pews}`, kind: "pew", label: "a wooden pew", x, y, w: 0.7, h: 1.7, z: 2.5, color: "#6e4a2c", face: "e" });
  if (back) {
    /* behind the altar: the steps against the east wall, the altar standing free in front of their head, two squares long so the ways
       round it stay clear; the pews in two blocks either side of the aisle from the door */
    return { W, D, wide, way: "back", fx: W - 3, fy: 2, door, place: [altar(W - 4.95, 2, 2), ...[3.1, 4.8].flatMap(x => [pew(x, 0.25), pew(x, 4.05)])] };
  }
  /* down the side aisle: the steps along the north (or south) wall from the fourth square, the altar against the east wall facing the door,
     the pews on the far side of the aisle, two rows, a way through and two more (none on the steps' own side: two there would take the room something big needs to turn in) */
  const fy = north ? 0 : D - 2, py = north ? 4.05 : 0.25;
  return { W, D, wide, way: north ? "side-north" : "side-south", fx: 4, fy, door, place: [altar(W - 1.05, 1.8, 2.4), ...[3.1, 4.8, 7.1, 8.8].map(x => pew(x, py))] };
}

/** A crypt from a normal brief (`kind` "crypt"; brief.mjs `normalBrief` fills `entrance` and keeps `condition` to a crypt's state): a shell
    with its floors, rooms, walls and openings, its steps' pieces, and no furniture yet. */
export function cryptShell(brief) {
  const rand = rng(hashOf(`crypt|${brief.size}|${brief.means}|${brief.seed}`)), house = brief.entrance === "house";
  const n = PER_SIDE[brief.size], C = CHAMBER[brief.means], d = C.d, poor = brief.means === "humble", hw = HALL_W[brief.means] + (brief.size === "large" && !poor ? 1 : 0);
  /* chamber widths: the means' width, one wider or narrower by the layout number (never under 4) */
  const ws = () => Array.from({ length: n }, () => Math.max(4, C.w + (rand() < 0.3 ? 1 : rand() < 0.2 ? -1 : 0)));
  const tiers = Array.from({ length: TIERS[brief.size] }, ws);
  /* 0.7.1: the way down first (wayDown): the crypt's steps lie under the building's stairwell, so the building's place sets the crypt's.
     X0 is the flight's west end, Ys its top row; the building stands YARD squares in from the map's edge */
  const way = wayDown(brief, rand, { maxFx: MAX_SIDE - (YARD + ENTRY + 4 * n + Math.max(6, d + 1) + ROCK) }), wide = way.wide, H = HOUSE[brief.means];
  const X0 = house ? YARD + way.fx : ROCK + 1, Y0 = house ? Math.max(ROCK, YARD + way.fy - d) : ROCK;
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
    ? { id: "passage", purpose: "passage", zone: "corridor", label: passY.length > 1 ? "the upper burial passage" : "the burial passage", x: X0 + ENTRY, y: py, w: run, h: 2, floor: "stone" }
    : { id: `passage-${i + 1}`, purpose: "passage", zone: "corridor", label: "the lower burial passage", x: X0 + ENTRY, y: py, w: run + hallW, h: 2, floor: "stone" }));
  let k = 0;
  tiers.forEach((row, ti) => { let x = X0 + ENTRY;
    row.forEach((w, col) => { rooms.push({ id: `tomb-${k + 1}`, purpose: "tomb", zone: "private", label: `the ${ORD[k]} burial chamber`, x, y: tierY[ti], w, h: d, floor: "stone", tier: ti, col }); x += w; k++; }); });
  /* 0.7.1: the steps come down in their own stairway, as wide as the flight, with a landing square at their foot, which opens by an archway
     straight into the passage's west end (ENTRY is the flight and its landing) */
  rooms.push({ id: "stairway", purpose: "stairway", zone: "corridor", label: "the stairway", x: X0, y: Ys, w: ENTRY, h: wide, floor: "stone" });
  const hallLabel = { humble: "the family's burial hall", comfortable: "the hall of the dead", grand: "the great hall of the crypt" }[brief.means];
  rooms.push({ id: "hall", purpose: "crypthall", zone: "public", label: hallLabel, x: xEnd, ...(!poor ? { y: Y0, h: hallH } : tiers.length > 2 ? { y: Ys, h: hallH - d } : { y: Ys - 2, h: 6 }), w: hallW, floor: "stone" });   /* (Fable review 116: a poor family's was as great as a rich one's: a small one about the passage's end, down to the lower passage where there is one) */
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
  for (let yy = Ys; yy < Ys + wide; yy++) openings.push({ kind: "gap", ...unitV(X0 + ENTRY, yy), arch: true, pair: "stair-foot", label: "the archway at the foot of the steps" });
  /* a large crypt's hall opens down onto the lower passage too, by a second archway two squares wide in the middle of its bottom wall */
  if (passY.length > 1) { const ax = xEnd + Math.floor(hallW / 2) - 1;
    for (const xx of [ax, ax + 1]) openings.push({ kind: "gap", ...unitH(xx, Y0 + hallH), arch: true, pair: "hall-arch-2", label: `the lower archway into ${hallLabel}` }); }
  for (const r of chambers) { delete r.tier; delete r.col; }
  /* the steps: the stairway's flight, rising westward (its foot at the passage) */
  const box = { x: X0 + 0.04, y: Ys + 0.04, w: FLIGHT - 0.08, h: wide - 0.08 };
  const crypt = { id: "crypt", name: "Crypt", elev: house ? -10 : 0, height: 10, outside: "rock", rooms, walls: wallsOf(rooms), openings, pieces: [], lights: [], sparse: true,
    ...(house ? {} : { entry: "stairs" }) };
  /* a hall too narrow for the vault's piers has four pillars, two each side of its middle, clear of the way in (or one square sees all of it);
     a poor one, small enough to be seen across anyway, has none */
  const hall = rooms.find(r => r.id === "hall");
  if (!addPiers(crypt, hall).length && !poor) for (const [i, [px, py]] of [[1, 3], [hallW - 2, 3], [1, hallH - 4], [hallW - 2, hallH - 4]].entries())
    crypt.pieces.push({ id: `pillar-${i + 1}`, kind: "pillar", bears: true, label: "a thick stone pillar", x: hall.x + px, y: hall.y + py, w: 1, h: 1, z: 10, color: "#7d786f", keep: true });
  const place = { schema: 2, cols: 0, rows: 0, crypt: brief.condition, floors: [crypt] };
  const stoneUp = house ? `worn stone steps going up to the ${brief.means === "grand" ? "chapel" : "tomb house"}` : "worn stone steps going up to the surface";
  crypt.pieces.push({ id: house ? "stair-crypt-up" : "steps-up", kind: "stairs", label: stoneUp, ...box, z: 9, color: "#8a847a", face: "e", keep: true, ...(house ? { stair: "stair-crypt" } : { entry: true }) });
  let cols = xEnd + hallW + ROCK, rows = bottom + ROCK;
  if (house) {
    /* the building above, placed so its stairwell (wayDown) lies over the stairway; its door in the west wall, in line with the nave;
       a yard of YARD squares round it (the crypt runs on under the yard) */
    const hx = X0 - way.fx, hy = Ys - way.fy, chapel = brief.means === "grand";
    const room = { id: chapel ? "chapel" : "tombhouse", purpose: chapel ? "chapel" : "tombhouse", zone: "public", label: chapel ? "the chapel" : "the tomb house", x: hx, y: hy, w: H.w, h: H.h, floor: "stone" };
    const ops = [];
    for (const r of way.door) ops.push(chapel ? { kind: "door", ...unitV(hx, hy + r), front: true, pair: "chapel-front", label: "the chapel's double front door" }
      : { kind: "door", ...unitV(hx, hy + r), front: true, label: "the tomb house's iron-bound door" });
    /* windows in the long walls: none in a humble tomb house, one each side in a comfortable one, two each side in a chapel */
    const winXs = chapel ? [hx + 2, hx + H.w - 3] : brief.means === "comfortable" ? [hx + Math.floor(H.w / 2)] : [];
    for (const wx of winXs) ops.push({ kind: "window", ...unitH(wx, hy) }, { kind: "window", ...unitH(wx, hy + H.h) });
    const ground = { id: "ground", name: "Ground floor", elev: 0, height: 10, outside: "yard", cls: "holy", rooms: [room], walls: wallsOf([room]), openings: ops, pieces: [], lights: [], sparse: true };
    for (const q of way.place ?? []) ground.pieces.push({ ...q, x: hx + q.x, y: hy + q.y, keep: true });
    ground.pieces.push({ id: "stair-crypt-down", kind: "stairwell", label: "the open stairwell of the stone steps down to the crypt, with an iron railing", ...box, z: 3, color: "#5d5850", face: "w", stair: "stair-crypt", floor: "ground", keep: true });
    crypt.pieces[0].floor = "crypt";
    place.floors.unshift(ground);
    place.stairs = [{ id: "stair-crypt", lower: "crypt", upper: "ground", x: X0, y: Ys, w: FLIGHT, h: wide, footFace: "e", headFace: "w" }];
    place.way = way.way;
    rows = Math.max(rows, hy + H.h + YARD); cols = Math.max(cols, hx + H.w + YARD);
    place.yard = { ground: "grass", paths: [{ x: 0, y: hy + way.door[0], w: hx, h: way.door.length }] };
  }
  place.cols = cols; place.rows = rows;
  return place;
}

/* who keeps a tended crypt's lights burning, by whose dead lie in it (0.11.1, MG-21: a villagers' vault had servants; 0.22.0: a
   vault's by where it stands) */
const TENDERS = { humble: "kept lit by the family", grand: "kept lit by the family's servants", temple: "kept lit by the temple's priests" };
const VAULT_TENDERS = { village: "kept lit by the villagers", alone: "kept lit by whoever still comes" };
const tendersOf = b => (b?.kind === "temple" ? TENDERS.temple : TENDERS[b?.means] ?? VAULT_TENDERS[b?.settlement] ?? "kept lit by the families whose dead lie here");

/** The crypt under a great temple (0.22.0): a hall under the sanctuary and the head of the nave, as wide as the nave, two rows of piers down it in line with
    the nave's pillars, and a flight of steps at each end of its open side, coming down from the two side aisles, so people go down one and up the other.
    Adds the level, the stairs and their pieces to the temple's shell. */
export function templeCrypt(shell, nave, sanctuary) {
  const x = nave.x, y0 = sanctuary.y, foot = nave.y + 3, right = x + nave.w, cx = x + nave.w / 2, h = foot - y0, r3 = v => Math.round(v * 1000) / 1000;
  const hall = { id: "crypthall", purpose: "crypthall", kit: "undercroft", zone: "public", label: "the crypt under the sanctuary", x, y: y0, w: nave.w, h, floor: "stone" };
  const flights = [["west", x], ["east", right - 2]].map(([side, sx]) => ({ side, x: sx, y: foot + 1, w: 2, h: FLIGHT, id: `stair-crypt-${side}` }));
  const rooms = [hall, ...flights.map(f => ({ id: `stairway-${f.side}`, purpose: "stairway", zone: "corridor", label: `the ${f.side} stairway`, x: f.x, y: foot, w: f.w, h: ENTRY, floor: "stone" }))];   /* (a landing at the foot, as every crypt's) */
  const piece = (id, kind, label, px, py, w, ph, z, color, more = {}) => ({ id, kind, label, x: r3(px), y: r3(py), w, h: ph, z, color, keep: true, ...more }), pieces = [], ground = shell.floors[0];
  /* piers under the nave's own pillars, under the ends of the chancel arch, and on at the same three squares */
  for (const px of [x + 2, right - 3]) for (let py = foot - 1; py > y0; py -= 3) pieces.push(piece(`crypt-pier-${pieces.length + 1}`, "pillar", "a thick stone pier holding up the vault", px, py, 1, 1, 10, "#7d786f", { bears: true }));
  pieces.push(piece("founder", "sarcophagus", "the great carved sarcophagus of the temple's founder", cx - 0.65, y0 + 2.6, 1.3, 2.4, 3.5, "#958f84"));
  /* the dead of the temple along the outer walls, clear of the steps' feet */
  for (const [i, sx] of [x + 0.05, right - 1].entries()) for (const [j, sy] of [y0 + 0.4, y0 + 3.9].entries()) pieces.push(piece(`crypt-tomb-${2 * i + j + 1}`, "sarcophagus", "a plain stone sarcophagus against the wall", sx, sy, 0.95, 2.1, 3, "#878278"));
  for (const [i, nx] of [x + 0.4, right - 3.4].entries()) pieces.push(piece(`crypt-niches-${i + 1}`, "niches", "rows of burial niches cut into the wall", nx, y0, 3, 0.3, 5, "#5d5850", { face: "s" }));
  for (const [i, bx] of [x + 3.15, right - 3.85].entries()) pieces.push(piece(`crypt-brazier-${i + 1}`, "brazier", "an iron brazier", bx, foot - 0.85, 0.7, 0.7, 3.5, "#2e3033"));
  const openings = flights.flatMap(f => [f.x, f.x + 1].map(ox => ({ kind: "gap", ...unitH(ox, foot), arch: true, pair: `stair-foot-${f.side}`, label: `the archway at the foot of the ${f.side} steps` })));
  shell.stairs = [...(shell.stairs ?? [])];
  for (const f of flights) { const box = { x: f.x + 0.04, y: f.y + 0.04, w: f.w - 0.08, h: f.h - 0.08 };
    pieces.push({ id: `${f.id}-up`, kind: "stairs", label: `worn stone steps going up to the temple's ${f.side} aisle`, ...box, z: 9, color: "#8a847a", face: "n", stair: f.id, floor: "crypt", keep: true });
    ground.pieces.push({ id: `${f.id}-down`, kind: "stairwell", label: "the open stairwell of the stone steps down to the crypt, with an iron railing", ...box, z: 3, color: "#5d5850", face: "s", stair: f.id, floor: ground.id, keep: true });
    shell.stairs.push({ id: f.id, lower: "crypt", upper: ground.id, x: f.x, y: f.y, w: f.w, h: f.h, footFace: "n", headFace: "s" }); }
  shell.floors.push({ id: "crypt", name: "Crypt", elev: -10, height: 10, outside: "rock", rooms, walls: wallsOf(rooms), openings, pieces, lights: [], sparse: true });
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
        if (p.kind === "brazier") { p.label = "a cold, rusted iron brazier"; p.lit = false; }   /* (lit: 0.11.1, MG-25, drawn burning until then) */
        if (p.surface) p.surface = "thick dust, a toppled candlestick and dead leaves";
      }
      continue;
    }
    for (const l of f.lights) { l.always = true; l.why = state === "defiled" ? "a cold flame that never goes out" : tendersOf(place.brief); }
    if (state === "defiled") {
      for (const l of f.lights) l.color = COLD_LIGHT;
      for (const p of f.pieces) {
        if (p.kind === "brazier" || p.kind === "candle") p.flame = COLD_LIGHT;   /* 0.11.1 (MG-25): the picture's flame is the words' */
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

/** A moved brazier's light back over its own coals when the move left it in the wall's stone or the next room (bug check, 0.22.0; furnish.mjs does the same when it lights one). */
function intoRoom(f, p) {
  const cx = p.x + p.w / 2, cy = p.y + p.h / 2, r = f.rooms.find(q => cx > q.x && cx < q.x + q.w && cy > q.y && cy < q.y + q.h); if (!r) return;
  for (const l of f.lights) if (l.fixture === p.id && (l.x <= r.x || l.y <= r.y || l.x >= r.x + r.w || l.y >= r.y + r.h)) { l.x = r3(cx); l.y = r3(cy); }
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

/** Two tombs of one chamber side by side, their heads level, a square between them, about the middle of the room (Fable review 116: they lay staggered,
    nearly touching). What stands on one goes with it; where they don't fit so, they stay. In place. */
export function tombsInLine(f) {
  const stands = p => { const k = kindOf(p); return !k.flat && !k.hung && !p.on; }, meets = (a, b) => a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01;
  const ways = f.openings.filter(o => o.kind !== "window").flatMap(openingSquares), r3 = v => Math.round(v * 1000) / 1000;
  for (const r of f.rooms.filter(r => r.purpose === "tomb")) {
    const two = f.pieces.filter(p => p.kind === "sarcophagus" && p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h).sort((a, b) => a.x - b.x); if (two.length !== 2) continue;
    const w = Math.min(two[0].w, two[0].h), h = Math.max(two[0].w, two[0].h), rest = f.pieces.filter(p => !two.includes(p) && stands(p)), mid = r.x + r.w / 2, y0 = r.y + (r.h - h) / 2;
    for (const dy of [0, 0.3, -0.3, 0.6, -0.6]) {
      const at = [mid - 0.5 - w, mid + 0.5].map(x => ({ x: r3(x), y: r3(y0 + dy), w, h })); if (at.some(q => q.y < r.y + 0.1 || q.y + h > r.y + r.h - 0.1 || q.x < r.x + 0.1 || [...rest, ...ways].some(b => meets(q, b)))) continue;
      two.forEach((p, i) => { const dx = at[i].x + w / 2 - p.x - p.w / 2, dyy = at[i].y + h / 2 - p.y - p.h / 2; for (const q of [...f.pieces.filter(q => q.on === p.id), ...f.lights.filter(l => f.pieces.some(q => q.on === p.id && q.id === l.fixture) || l.fixture === p.id)]) { q.x = r3(q.x + dx); q.y = r3(q.y + dyy); } Object.assign(p, at[i]); intoRoom(f, p); });
      break;
    }
  }
}

/** 0.22.0: the hall's two braziers stand a pair, one either side of its altar at the same distance (each alone found a place of its own). */
export function flankAltar(f, purpose = "crypthall", ids = /^brazier-[12]$|-brazier-[12]$/) {
  const stands = p => { const k = kindOf(p); return !k.flat && !k.hung && !p.on; }, near = (a, b, m) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m, r3 = v => Math.round(v * 1000) / 1000;
  const ways = f.openings.filter(o => o.kind !== "window").flatMap(openingSquares);
  for (const r of f.rooms.filter(r => r.purpose === purpose)) {
    const has = p => p.x >= r.x && p.x < r.x + r.w && p.y >= r.y && p.y < r.y + r.h, altar = f.pieces.find(p => p.kind === "altar" && has(p)), two = f.pieces.filter(p => ids.test(p.id ?? "") && has(p)); if (!altar || two.length !== 2) continue;
    const ns = altar.face ? "ns".includes(altar.face) : altar.w >= altar.h, far = ns ? altar.y > r.y + r.h / 2 : altar.x > r.x + r.w / 2, { w, h } = two[0], rest = f.pieces.filter(p => !two.includes(p) && stands(p));
    spots: for (const out of [0.3, 0.6, 1, 1.4]) for (const deep of [0.15, 0.6, 1, 1.5]) {
      const at = [-1, 1].map(s => ns ? { x: r3(altar.x + altar.w / 2 + s * (altar.w / 2 + out + w / 2) - w / 2), y: r3(far ? r.y + r.h - deep - h : r.y + deep), w, h } : { x: r3(far ? r.x + r.w - deep - w : r.x + deep), y: r3(altar.y + altar.h / 2 + s * (altar.h / 2 + out + h / 2) - h / 2), w, h });
      if (at.some(q => q.x < r.x + 0.1 || q.y < r.y + 0.1 || q.x + w > r.x + r.w - 0.1 || q.y + h > r.y + r.h - 0.1 || rest.some(b => near(q, b, 0.15)) || ways.some(b => near(q, b, 0)))) continue;
      two.forEach((p, i) => { for (const l of f.lights.filter(l => l.fixture === p.id)) { l.x = r3(l.x + at[i].x - p.x); l.y = r3(l.y + at[i].y - p.y); } Object.assign(p, at[i]); intoRoom(f, p); }); break spots;
    }
  }
}

/** A whole crypt from a normal brief: the shell, furnished, its state laid on, its name and words. */
export function cryptFromBrief(brief, words) {
  const shell = cryptShell(brief);
  Object.assign(shell, words);
  const place = furnish(shell, { seed: brief.seed });
  tombsInLine(place.floors.at(-1)); flankAltar(place.floors.at(-1));
  dress(place, brief.condition, brief.seed);
  place.lived = brief.condition !== "abandoned";
  return place;
}
