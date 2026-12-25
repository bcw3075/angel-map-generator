/* 0.21.0: and in every other kind of room, what fits its work (`ROOM_CLUTTER`).
   0.20.0 (Rhea, 2026-12-24: "Barns are not usually very clean ... some hay spilling out of the stalls"): the lived-in mess of a stable or a barn
   that needs its own spot: hay fanned out of each stall, a different one each time, and a thing or two dropped or leant along the walls. All of it
   lies flat: it stops, slows and covers nobody, and none of it lies in a doorway. Runs last, on its own rolls, so no other piece moves.
   docs/features/mess.md. Pure data, no Foundry globals. */
import { openingSquares, stairEnd } from "./place.mjs";
import { kindOf } from "./catalog.mjs";
import { groupOf } from "./lived.mjs";
import { imageRect, turnFace, turnWords } from "./castle.mjs";

const r3 = v => Math.round(v * 1000) / 1000;
const hits = (a, b, gap = 0) => a.x < b.x + b.w + gap && a.x + a.w > b.x - gap && a.y < b.y + b.h + gap && a.y + a.h > b.y - gap;
const inRoom = (p, r) => { const x = p.x + p.w / 2, y = p.y + p.h / 2; return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; };
/** The room purposes and kits that are a stable or a barn. */
const MESSY = /^(?:th|castle|great|inn|farm)?(?:stable|coachhouse|barn|byre|cowhouse|haybarn)$/;
/** What lies about, along a wall (no coil of rope: the free painter made a clay pot of it in 9 of 12, 2026-12-24): [label, along it, off it, the words that say the room has one already]. */
export const CLUTTER = [["a pitchfork leant against the wall", 1.3, 0.35, /fork/], ["a few empty sacks dropped in a heap", 0.9, 0.6, /\bsacks?\b/],
  ["a tipped-over wooden bucket", 0.6, 0.45, /bucket/], ["a stable broom leant against the wall", 1.2, 0.3, /broom/], ["a folded horse blanket", 0.7, 0.55, /blanket/]];
const BROOM = ["a broom leant against the wall", 1.2, 0.3, /broom/], SACKS = CLUTTER[1], BUCKET = CLUTTER[2], KINDLING = ["split kindling dropped by the fire", 0.8, 0.5, /kindling/, "hearth oven"],
  BOOTS = ["a pair of muddy boots", 0.6, 0.55, /boots/], SHIRT = ["a shirt dropped on the floor", 0.7, 0.55, /shirt/, "bed bunk chest"], CLOAK = ["a cloak slipped from its peg", 0.8, 0.6, /cloak/], STRAW = ["loose straw scattered on the floor", 1, 0.7, /straw/];
/** What lies about in every other kind of room, by its group (lived.mjs): as CLUTTER, and the kinds of piece it lies beside, where it has one. A room named in neither has nothing
    (a cloister of a passage, a stair). */
export const ROOM_CLUTTER = {
  smithy: [["black cinders and coal dust round the forge", 1.3, 0.7, /cinders/, "forge"], ["scraps of iron on the floor", 0.9, 0.6, /scraps? of iron/], ["a pair of tongs dropped by the anvil", 0.7, 0.3, /tongs/, "anvil stump"], ["a heap of old horseshoes", 0.6, 0.5, /horseshoe/], BROOM],
  kitchen: [KINDLING, BROOM, ["a few onions and cabbage leaves on the floor", 0.7, 0.5, /onion/, "table shelves sack"], BUCKET, ["a crumpled cloth on the floor", 0.55, 0.45, /cloth/, "table washstand trough"]],
  bakehouse: [["flour spilt on the floor", 1, 0.7, /flour spilt/, "trough table bin"], KINDLING, BROOM, SACKS],
  hall: [KINDLING, ["an old blanket by the fire with a gnawed bone, the dog's", 0.9, 0.7, /dog/, "hearth"], CLOAK, BROOM],
  parlour: [["a basket of wool tipped over, its balls rolled out", 0.8, 0.55, /wool/], KINDLING, ["a crumpled shawl on the floor", 0.7, 0.5, /shawl/, "chair bench"]],
  entrance: [BOOTS, BROOM, CLOAK],
  study: [["a few papers fallen to the floor", 0.8, 0.6, /papers/, "desk table shelves"], ["an open book lying on the floor", 0.5, 0.4, /open book/, "desk chair shelves"], KINDLING],
  bed: [["a pair of boots by the bed", 0.6, 0.55, /boots/, "bed"], SHIRT, ["a crumpled stocking and a slipper", 0.6, 0.55, /stocking/, "bed chair"]],
  guest: [["a traveller's pack, half unpacked", 0.7, 0.6, /pack\b/, "bed chest"], ["a pair of boots by the bed", 0.6, 0.55, /boots/, "bed"], SHIRT],
  plainbed: [["a pair of worn boots by a bed", 0.6, 0.55, /boots/, "bed"], SHIRT, ["a bundle of mending", 0.6, 0.5, /mending/]],
  bunks: [["a pair of boots by a bunk", 0.6, 0.55, /boots/, "bunk"], ["a blanket slid off a bunk", 0.8, 0.6, /blanket/, "bunk"], SHIRT],
  guard: [BOOTS, CLOAK, ["a few logs for the brazier", 0.8, 0.5, /logs/, "brazier hearth"]],
  arms: [["a few arrows loose on the floor", 0.9, 0.5, /loose on the floor/], ["an oily rag and a whetstone", 0.5, 0.4, /whetstone/, "rack bench"], ["broken straps and a buckle", 0.5, 0.4, /straps/, "rack chest"]],
  store: [["a spill of grain", 0.9, 0.6, /spill of grain/, "sack bin"], SACKS, BROOM, ["wisps of packing straw", 0.9, 0.6, /straw/, "crate barrel"]],
  loft: [["loose hay strewn over the boards", 1.2, 0.8, /strewn/, "hay bales"], CLUTTER[0]],
  attic: [["a heap of old cloth", 0.8, 0.6, /old cloth/], ["a basket on its side", 0.6, 0.5, /basket/]],
  coal: [["loose coal and black dust spilt on the floor", 1.1, 0.7, /spilt/]],
  brew: [["spent grain spilt on the floor", 0.9, 0.6, /spent grain/, "cauldron casks barrel"], BUCKET, SACKS],
  kennels: [["a few gnawed bones", 0.6, 0.45, /bone/], STRAW],
  shop: [["wisps of packing straw", 0.9, 0.6, /straw/, "crate barrel shelves"], BROOM, ["a ball of twine rolled across the floor", 0.5, 0.4, /twine/, "counter"]],
  craft: [["snips of cloth and loose thread", 0.9, 0.6, /snips/, "table chair"], ["a basket of wool tipped over, its balls rolled out", 0.8, 0.55, /wool/]],
  shed: [["wood shavings under the bench", 0.9, 0.6, /shavings/, "bench table"], ["a spade leant against the wall", 1.2, 0.3, /spade/], SACKS, BUCKET],
  mill: [["meal spilt by the sacks", 0.9, 0.6, /meal spilt/, "sack millstones"], SACKS, BROOM],
  chapel: [["candle ends and drips of wax on the floor", 0.6, 0.45, /candle ends/, "altar candle"], ["a few fallen petals", 0.6, 0.5, /petals/, "altar"]],
  vestry: [["candle ends and drips of wax on the floor", 0.6, 0.45, /candle ends/, "chest desk"], BROOM],
  tomb: [["withered flowers laid on the flags", 0.6, 0.5, /flowers/, "sarcophagus altar"]],
  cell: [STRAW], winch: [["greasy rags on the floor", 0.55, 0.45, /rags/, "winch"]], top: [["a few arrows loose on the floor", 0.9, 0.5, /loose on the floor/]], gate: [STRAW]
};
/** A dairy's or a scullery's own: a wet stone floor, no sacks and no packing straw on it (Fable review 113). */
const WASHROOM = [BUCKET, ["a crumpled cloth on the floor", 0.55, 0.45, /cloth/, "table washstand trough"], BROOM];
/** What fell in a place left for years and nobody swept (Fable review 113: an abandoned farm with not one fallen thing in it): [label, along, deep]. `HOME` where people lived,
    `WORK` in a barn, a stable, a shed or a store. A crock breaks where there were crocks, a chair where there were chairs. */
const LEAVES = ["dead leaves blown in and lying in a drift", 1.1, 0.8], BOARDS = ["splintered boards fallen from above", 1.3, 0.9],
  FELL = { HOME: [LEAVES, ["a patch of fallen plaster and split laths", 1.2, 0.9], ["a broken chair lying on its side", 0.9, 0.8, "chair"], ["a smashed crock, its shards scattered", 0.8, 0.6, "shelves sideboard table"]], WORK: [LEAVES, BOARDS, ["a stove-in bucket, its staves split", 0.6, 0.45]] };
const WORKS = new Set(["smithy", "store", "loft", "coal", "stable", "shed", "mill", "brew", "kennels"]), BARE = new Set(["tomb", "cell", "winch", "top", "gate"]);
/** What grain or meal is spilt from (a sack of charcoal spills none: the Opus review of 0.21.0). */
const CORN = /grain|flour|meal|oat|barley|wheat|corn|malt|seed|bran|beans|peas/;
/** How many of a hundred rooms are found tidy, by the owner's means. */
const TIDY = { humble: 10, comfortable: 25, grand: 55 };
/** The rooms a rich owner's servants work in are in use like anybody's (Fable review 114: a grand inn with a spotless kitchen, brewhouse and stores): none is tidier than a middling one. */
const BUSY = new Set(["smithy", "kitchen", "bakehouse", "store", "loft", "coal", "brew", "kennels", "shed", "mill", "craft"]);
/** The odds a room is found tidy, of a hundred. */
const tidyOdds = (r, means) => { const t = TIDY[means] ?? 25; return BUSY.has(groupOf(r)) ? Math.min(t, 12) : t; };

function rolls(text) { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5 | 0; const t = Math.imul(h ^ (h >>> 13), 3266489909); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; }; }

/** The fan of hay before the open side of `s` (its `face`), or null where nothing can lie. */
function fanOf(s, r, stand, ways, roll) {
  const face = s.spill ?? s.face ?? "s", ns = face === "n" || face === "s", L = ns ? s.w : s.h, len = L * (s.kind === "stall" ? 0.25 + 0.7 * roll() : 0.45 + 0.5 * roll()), off = (L - len) * roll();
  for (const deep of [s.kind === "stall" ? 0.3 + 1.1 * roll() * roll() + 0.15 * roll() : 0.45 + 0.85 * roll(), 0.4]) {
    const q = ns ? { x: s.x + off, y: face === "s" ? s.y + s.h : s.y - deep, w: len, h: deep } : { x: face === "e" ? s.x + s.w : s.x - deep, y: s.y + off, w: deep, h: len };
    if (q.x < r.x || q.y < r.y || q.x + q.w > r.x + r.w || q.y + q.h > r.y + r.h || ways.some(w => hits(q, w)) || stand.some(p => p !== s && hits(q, p))) continue;
    return { ...q, face };
  }
  return null;
}

/** The square a token steps on at each end of a flight: nothing is dropped there. */
const feet = f => f.pieces.filter(p => p.stair && p.face).flatMap(p => [p.face, { n: "s", s: "n", e: "w", w: "e" }[p.face]].map(face => { const e = stairEnd({ ...p, face }); return { x: e.x, y: e.y, w: e.w ?? 1, h: e.h ?? 1 }; }));

/** A room of any other kind: one to three things that fit its work, each beside the piece it goes with, else along a wall, all off the doorways and the
    ways before them, clear of every piece and of the ground a piece is used from. */
function roomMess(f, r, place, roll, seen) {
  const list = /^(?:dairy|scullery)$/.test(r.kit ?? r.purpose ?? "") ? WASHROOM : ROOM_CLUTTER[groupOf(r)]; if (!list || roll() * 100 < tidyOdds(r, place.brief?.means)) return [];
  const here = f.pieces.filter(p => inRoom(p, r)), stand = f.pieces.filter(p => !p.on && !kindOf(p).hung && hits(p, r)), hung = f.pieces.filter(p => kindOf(p).hung), out = [];
  const ways = f.openings.filter(o => o.kind !== "window").flatMap(o => openingSquares(o)).concat(feet(f)), had = here.map(p => `${p.label ?? ""} ${p.surface ?? ""}`).join(" ");
  const many = Math.max(1, Math.min(3, Math.round((r.w * r.h) / 24))), inside = q => q.x >= r.x + 0.1 && q.y >= r.y + 0.1 && q.x + q.w <= r.x + r.w - 0.1 && q.y + q.h <= r.y + r.h - 0.1;
  const left = list.filter(c => !c[3].test(had) && !seen.has(once(c[0], r))).map(c => [roll() + told(seen, c[0]), c]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
  for (const [label, along, deep, , by] of left) { if (out.length >= many) break; const at = [];
    if (by) for (const p of here.filter(q => by.split(" ").includes(q.kind) && (!/\b(?:grain|meal)\b/.test(label) || /spent/.test(label) || CORN.test(q.label ?? "") || q.kind === "millstones"))) for (const [w, h] of [[along, deep], [deep, along]]) {
      for (let x = p.x - w; x <= p.x + p.w; x += 0.25) at.push({ x, y: p.y + p.h + 0.1, w, h, face: "n" }, { x, y: p.y - h - 0.1, w, h, face: "s" });
      for (let y = p.y; y <= p.y + p.h - h * 0.5; y += 0.25) at.push({ x: p.x + p.w + 0.1, y, w, h, face: "w" }, { x: p.x - w - 0.1, y, w, h, face: "e" }); }
    else { for (let t = 0.15; t + along <= r.w - 0.15; t += 0.25) at.push({ x: r.x + t, y: r.y + 0.12, w: along, h: deep, face: "s" }, { x: r.x + t, y: r.y + r.h - deep - 0.12, w: along, h: deep, face: "n" });
      for (let t = 0.15; t + along <= r.h - 0.15; t += 0.25) at.push({ x: r.x + 0.12, y: r.y + t, w: deep, h: along, face: "e" }, { x: r.x + r.w - deep - 0.12, y: r.y + t, w: deep, h: along, face: "w" }); }
    const ok = at.filter(q => inside(q) && !ways.some(w => hits(q, w, 0.1)) && !stand.some(p => hits(q, p, 0.05)) && !out.some(p => hits(q, p, 1.5)) && (!/leant/.test(label) || !hung.some(p => hits(q, p, 0.1))));
    if (ok.length) { const o = once(label, r); if (o) seen.add(o); tell(seen, label); out.push({ kind: "clutter", label, ...ok[Math.floor(roll() * ok.length)], z: 0.12, color: "#7a5a38" }); } }
  return out;
}

/** What a place has one of (its dog's blanket), and a building one of (a broom left out): Fable review 113, two dogs' blankets in one inn, three brooms in a cottage. */
const once = (label, r) => (/the dog's/.test(label) ? "dog" : /broom/.test(label) ? `broom ${r.bld ?? ""}` : null);

/** How often a place has a thing already: what it has least of comes first (Fable review 114: the same tipped bucket and the same boots in room after room). */
const told = (seen, label) => seen.told?.get(label) ?? 0, tell = (seen, label) => (seen.told ??= new Map()).set(label, told(seen, label) + 1);

/** The rooms of a place left for years: one to three fallen things each, anywhere nothing stands, off the doorways. In place. */
function fallenIn(place, lay) { const seen = {};
  for (const f of place.floors) for (const r of f.rooms) { const g = groupOf(r), work = MESSY.test(r.kit ?? "") || MESSY.test(r.purpose ?? "") || WORKS.has(g); if (r.solid || (!g && !work) || BARE.has(g)) continue;
    const roll = rolls(`${place.brief.kind}|${place.brief.size}|${place.brief.seed}|${f.id}|${r.id}|left`), here = f.pieces.filter(p => inRoom(p, r)), stand = f.pieces.filter(p => !p.on && !kindOf(p).hung && p.kind !== "drain" && p.kind !== "boards" && hits(p, r)), ways = f.openings.filter(o => o.kind !== "window").flatMap(o => openingSquares(o)).concat(feet(f)), out = [];
    const list = FELL[work ? "WORK" : "HOME"].filter(c => !c[3] || here.some(p => c[3].split(" ").includes(p.kind))).map(c => [roll() + told(seen, c[0]) * 0.5, c]).sort((a, b) => a[0] - b[0]).map(q => q[1]), many = Math.max(1, Math.min(3, Math.round((r.w * r.h) / 20)));
    for (const [label, w, h] of list) { if (out.length >= many) break; const ok = [];
      for (const [a, b] of [[w, h], [h, w]]) for (let y = r.y + 0.15; y + b <= r.y + r.h - 0.15; y += 0.25) for (let x = r.x + 0.15; x + a <= r.x + r.w - 0.15; x += 0.25) { const q = { x, y, w: a, h: b }; if (!ways.some(p => hits(q, p, 0.1)) && !stand.some(p => hits(q, p, 0.05)) && !out.some(p => hits(q, p, 1.5))) ok.push(q); }
      if (ok.length) { tell(seen, label); out.push({ kind: "clutter", label, ...ok[Math.floor(roll() * ok.length)], face: "s", z: 0.12, color: "#6b5d48" }); } }
    lay(f, r, out); }
}

/** Lays the mess on a finished place's rooms. In place; a place not lived in keeps its own years of neglect. */
export function messUp(place) {
  if (!place?.lived && (place?.brief?.condition !== "abandoned" || place.castle)) return place;
  /* (a castle's towers have rooms of the same id on a floor: each room's own prefix) */
  /* (a room of a building hands its building on: a building painted by itself keeps only its own pieces, and lost its mess without it) */
  const lay = (f, r, out) => { const twin = f.rooms.filter(q => q.id === r.id), pre = twin.length > 1 && twin[0] !== r ? `mess-${r.bld ?? twin.indexOf(r)}-${r.id}` : `mess-${r.id}`;
    for (const [i, p] of out.entries()) f.pieces.push({ id: `${pre}-${i + 1}`, ...p, x: r3(p.x), y: r3(p.y), w: r3(p.w), h: r3(p.h), mess: true, ...(r.bld != null ? { bld: r.bld } : {}) }); };
  if (!place.lived) { fallenIn(place, lay); return place; }
  const seen = new Set(), towers = place.castle?.towers ?? [], copies = towers.filter(t => t.master !== t.id && towers.some(M => M.id === t.master)), copied = r => copies.some(t => t.id === r.bld);
  for (const f of place.floors) for (const r of f.rooms) {
    if (r.solid || copied(r) || MESSY.test(r.kit ?? "") || MESSY.test(r.purpose ?? "") || f.pieces.some(p => p.kind === "stall" && inRoom(p, r))) continue;
    /* (a set's painting is shared by every castle of the same means and condition, so its mess hangs on neither the castle's size nor its layout number) */
    const M = towers.find(t => t.id === r.bld && t.set); lay(f, r, roomMess(f, r, place, rolls(M ? `${M.set}|${f.id}|${r.purpose}|room` : `${place.brief?.kind}|${place.brief?.size}|${place.brief?.seed}|${f.id}|${r.id}|room`), M ? new Set() : seen)); }
  for (const f of place.floors) for (const r of f.rooms.filter(q => MESSY.test(q.kit ?? "") || MESSY.test(q.purpose ?? "") || f.pieces.some(p => p.kind === "stall" && inRoom(p, q)))) {
    const roll = rolls(`${place.brief?.kind}|${place.brief?.size}|${place.brief?.seed}|${f.id}|${r.id}`), here = f.pieces.filter(p => inRoom(p, r)), stand = f.pieces.filter(p => !p.on && !kindOf(p).hung && p.kind !== "drain" && p.kind !== "boards" && hits(p, r)), cows = /cowhouse|haybarn/.test(`${r.kit} ${r.purpose}`);   /* (hay falls over a drain and a threshing floor) */
    /* the doorway's own squares and the one before it, on both sides */
    const ways = f.openings.filter(o => o.kind !== "window").flatMap(o => openingSquares(o)).concat(feet(f)), out = [];
    /* about half the stalls are swept, never all and never none (Fable reviews 113 and 114: every one spilling alike read as a pattern; left to a toss each, one row of seven had six and another none) */
    const rowOf = here.filter(p => p.kind === "stall").map(p => [roll(), p]).sort((a, b) => a[0] - b[0]).map(q => q[1]), most = Math.max(1, Math.round(rowOf.length * (0.4 + 0.2 * roll()))); let spilt = 0;
    for (const s of [...rowOf, ...here.filter(p => p.kind === "hay" || p.kind === "bales")]) {
      if (s.kind === "stall" && spilt >= most) continue;
      const q = fanOf(s, r, stand, [...ways, ...out], roll); if (q && s.kind === "stall") spilt++; if (q) out.push({ kind: "spill", label: s.kind === "stall" ? "loose hay and straw spilling out of the stall" : /corn|straw/.test(s.label ?? "") ? "loose straw fallen from the sheaves" : "loose hay fallen from the stack", ...q, z: 0.05, color: "#c9ad62" });
    }
    const had = here.map(p => `${p.label ?? ""} ${p.surface ?? ""}`).join(" "), many = Math.max(1, Math.min(4, Math.round((r.w * r.h) / 28)));
    const left = CLUTTER.filter(c => !c[3].test(had) && !seen.has(once(c[0], r)) && !(cows && /horse/.test(c[0]))).map(c => [roll() + told(seen, c[0]), c]).sort((a, b) => a[0] - b[0]).map(q => q[1]); let n = 0;
    for (const [label, along, deep] of left) { if (n >= many) break; const at = [];
      for (let t = 0.15; t + along <= r.w - 0.15; t += 0.25) at.push({ x: r.x + t, y: r.y + 0.12, w: along, h: deep, face: "s" }, { x: r.x + t, y: r.y + r.h - deep - 0.12, w: along, h: deep, face: "n" });
      for (let t = 0.15; t + along <= r.h - 0.15; t += 0.25) at.push({ x: r.x + 0.12, y: r.y + t, w: deep, h: along, face: "e" }, { x: r.x + r.w - deep - 0.12, y: r.y + t, w: deep, h: along, face: "w" });
      /* (a small hay barn is mostly hay: what isn't leant lies beside a stack) */
      if (!/leant/.test(label)) for (const p of here.filter(q => q.kind === "hay" && /haybarn/.test(r.purpose))) for (const [w, h] of [[along, deep], [deep, along]]) for (let t = 0; t <= 1; t += 0.25) for (const q of [{ x: p.x + t * (p.w - w), y: p.y + p.h + 0.1, face: "n" }, { x: p.x + t * (p.w - w), y: p.y - h - 0.1, face: "s" }, { x: p.x + p.w + 0.1, y: p.y + t * (p.h - h), face: "w" }, { x: p.x - w - 0.1, y: p.y + t * (p.h - h), face: "e" }]) if (q.x >= r.x + 0.1 && q.y >= r.y + 0.1 && q.x + w <= r.x + r.w - 0.1 && q.y + h <= r.y + r.h - 0.1) at.push({ ...q, w, h });
      const ok = at.filter(q => !ways.some(w => hits(q, w, 0.1)) && !stand.some(p => hits(q, p, 0.08)) && !out.some(p => hits(q, p, p.kind === "clutter" ? 2.5 : 0.05)) && (!/leant/.test(label) || !f.pieces.some(p => kindOf(p).hung && hits(q, p, 0.1))));
      if (ok.length) { out.push({ kind: "clutter", label, ...ok[Math.floor(roll() * ok.length)], z: 0.12, color: "#7a5a38" }); n++; tell(seen, label); const o = once(label, r); if (o) seen.add(o); } }
    lay(f, r, out);
  }
  /* a castle's towers of one set share their master's painting, so its mess lies in each of them the same way round */
  for (const t of copies) { const M = towers.find(q => q.id === t.master), [cx, cy] = [t.x + t.w / 2, t.y + t.h / 2], dx = cx - M.x - M.w / 2, dy = cy - M.y - M.h / 2;
    for (const f of place.floors) for (const p of f.pieces.filter(q => q.mess && q.bld === M.id)) { const at = imageRect({ ...p, x: p.x + dx, y: p.y + dy }, t.m, cx, cy);
      f.pieces.push({ ...at, id: p.id.replace(M.id, t.id), bld: t.id, label: turnWords(p.label, t.m), ...(p.face ? { face: turnFace(p.face, t.m) } : {}) }); } }
  return place;
}

/** A room's mess in the painter's words, said once and not piece by piece ("; loose hay and straw spilling out of the stalls, a coil of rope ..."); "" with none. */
export function messWords(floor, r) {
  const mine = floor.pieces.filter(p => p.mess && inRoom(p, r)); if (!mine.length) return "";
  const hay = mine.filter(p => p.kind === "spill"), things = mine.filter(p => p.kind === "clutter").map(p => p.label.replace(/ (?:leant against the wall|dropped in a heap|on the floor)$/, ""));
  return `; lying flat: ${[...(hay.length ? [`loose ${hay.every(p => /from the sheaves/.test(p.label)) ? "straw" : "hay"} spilling ${hay.some(p => /stall/.test(p.label)) ? "out of some of the stalls" : /sheaves/.test(hay[0].label) ? "from the sheaves" : "from the stack"}`] : []), ...things].join(", ")}`;
}
