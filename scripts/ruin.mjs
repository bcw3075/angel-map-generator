/* Ruins (0.7.0; Rhea, 2026-12-12: "Ruins and crypts together", and a ruin's two levels picked in the dialog): any building from a brief,
   left to fall down. Run on the whole furnished place (brief.mjs `placeFromBrief`), after the abandoned pass has put every light out and
   spoiled the food.
   - crumbling: the roof gone, most walls standing with ragged tops, a breach (a gap to the footing) every eight squares or so of outside
     wall and some inside walls, a few short stretches fallen to low stubs; a quarter of the furniture left, wrecked; some rubble.
   - fallen: most walls down to low stubs, a few stretches standing (the corners last longest), some breaches; a tenth of the furniture
     left; rubble everywhere.
   Every door is gone (its doorway an empty gap). Masonry stays (hearths, forges, chimneys, the cellar's steps). A stub is no Foundry wall:
   its squares are difficult terrain and it gives standard cover (place.mjs foundryWalls, fight.mjs stubSquares); a breach is nothing at
   all; rubble is a low piece, difficult terrain with lesser cover. Upper floors fell in (brief.mjs builds none for a ruin); a cellar stays.
   Pure logic, no Foundry globals. The same brief always gives the same ruin. */
import { kindOf, clearShare } from "./catalog.mjs";
import { segments, wallOf, useZones } from "./place.mjs";

export const RUIN = {
  crumbling: { label: "Crumbling ruin", keep: 0.3, breachEvery: 8, stubEvery: 10, innerBreach: 0.45, innerStub: 0.3, rubbleEvery: 22,
    words: "a crumbling ruin, abandoned for generations: the roof long gone and open to the sky, the walls standing but broken at the top and breached, weeds and grass growing through the floor" },
  fallen: { label: "Fallen ruin", keep: 0.12, stand: 0.25, innerStand: 0.1, breach: 0.15, rubbleEvery: 11,
    words: "a fallen ruin, abandoned for generations: the roof and most of the walls fallen, only low stubs of wall and a few standing corners left, grass and weeds over most of the floor" }
};
/* masonry outlasts the timber: these stay (cold), and the wall behind them stands */
const MASONRY = new Set(["hearth", "forge", "chimney"]);
/* gone without a trace after generations: cloth, candles, anything small left on top of something */
const ROTTED = new Set(["rug", "candle", "pegs", "flowers", "garden"]);

function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const hashOf = str => [...String(str)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const EPS = 0.02;
const hits = (a, b) => Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > EPS && Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > EPS;
const standsUp = p => { const k = kindOf(p); return !k.flat && !k.hung && !p.on; };
const r3 = v => Math.round(v * 1000) / 1000;

/** A run's unit squares: the run from a to b cut into one-square steps, each with its opening points and the squares on both sides. */
function units(w) {
  const horiz = w.a[1] === w.b[1], L = Math.round(Math.abs(horiz ? w.b[0] - w.a[0] : w.b[1] - w.a[1])), d = Math.sign(horiz ? w.b[0] - w.a[0] : w.b[1] - w.a[1]);
  return Array.from({ length: L }, (_, i) => {
    const a = horiz ? [w.a[0] + d * i, w.a[1]] : [w.a[0], w.a[1] + d * i], b = horiz ? [a[0] + d, a[1]] : [a[0], a[1] + d];
    const lo = horiz ? Math.min(a[0], b[0]) : Math.min(a[1], b[1]);
    const sq = horiz ? [{ x: lo, y: a[1] - 1, w: 1, h: 1 }, { x: lo, y: a[1], w: 1, h: 1 }] : [{ x: a[0] - 1, y: lo, w: 1, h: 1 }, { x: a[0], y: lo, w: 1, h: 1 }];
    return { i, a, b, sq };
  });
}
const sameUnit = (o, u) => { const k = p => `${p[0]},${p[1]}`; return (k(o.a) === k(u.a) && k(o.b) === k(u.b)) || (k(o.a) === k(u.b) && k(o.b) === k(u.a)); };

/** The ruin of a furnished place (from a brief): `level` "crumbling" or "fallen". Changes and returns the place. */
export function ruinPlace(place, level, seed = 1) {
  const R = RUIN[level]; if (!R) return place;
  const rand = rng(hashOf(`${place.id}|ruin|${level}|${seed}`));
  for (const f of place.floors) {
    /* every door is gone: its doorway stands empty (a pair of leaves, two empty squares side by side) */
    /* Fable review 4: named as the empty doorway it is ("the front door" read as a door still standing) */
    for (const o of f.openings) if (o.kind === "window" && !o.label) o.label = `an empty window hole, its frame and ${(place.trade || ["shrine", "chapel"].includes(place.brief?.kind)) && place.brief?.means === "humble" ? "shutters" : "glass"} long gone`;   /* Fable review 5 */
    for (const o of f.openings) if (o.kind === "door") { o.kind = "gap"; o.was = "door"; if (o.label) o.label = /cart gate, a pair/.test(o.label) ? "the inn's cart gateway, its leaves long gone" : `${o.label.replace(/, weathered grey, (?:its|their) iron rusted$/, "").replace(/\b(double )?doors\b/, "doorway").replace(/\bdoor\b/, "doorway")}, its door long gone`; }
    wreck(f, R, rand);
    if ((f.elev ?? 0) === 0) breakWalls(f, R, level, rand, place);
    if ((f.elev ?? 0) === 0) rubble(f, R, level, rand, place);
    /* a cellar stays a cellar (its walls whole, no sky, no weeds): only the ground floor is the ruin (review 0.7.0) */
    f.sparse = true; f.lights = []; if ((f.elev ?? 0) === 0) f.ruin = level;
  }
  place.ruin = level;
  return place;
}

/** Breaches and stubs in the ground floor's walls. */
function breakWalls(f, R, level, rand, place) {
  const tall = f.pieces.filter(p => MASONRY.has(p.kind));
  /* a breach needs both its squares walkable: no standing piece in either (a token must pass) */
  /* (a yard's piece outside, or a flight of stairs, counts too: nothing may stand in a doorway's squares, place.mjs placementProblems) */
  const blocked = u => u.sq.some(q => f.pieces.some(p => standsUp(p) && hits(p, q)));
  const behindMasonry = u => u.sq.some(q => tall.some(p => hits(p, { x: q.x - 0.3, y: q.y - 0.3, w: 1.6, h: 1.6 })));
  const add = [];
  f.walls.forEach((w, wi) => {
    const us = units(w), L = us.length, used = us.map(u => f.openings.find(o => wallOf(f, o) === wi && sameUnit(o, u)) ?? null);
    /* what each unit becomes: null stands, "gap", "stub" */
    const fate = us.map(() => null), free = i => i >= 0 && i < L && !used[i] && !behindMasonry(us[i]);
    if (level === "crumbling") {
      const outer = w.kind === "outer" || w.kind === "barmkin";   /* (a keep's yard wall) */
      const breaches = outer ? Math.max(0, Math.round(L / R.breachEvery * (0.6 + rand() * 0.6))) : rand() < R.innerBreach ? 1 : 0;
      const stubs = outer ? Math.max(0, Math.round(L / R.stubEvery * (0.5 + rand()))) : rand() < R.innerStub ? 1 : 0;
      const put = (kind, n) => {
        for (let k = 0; k < n; k++) {
          const len = kind === "gap" ? (rand() < 0.7 ? 1 : 2) : 1 + Math.floor(rand() * 3), tries = [];
          /* never the end squares (the corners stand), never beside another opening or another break */
          for (let i = 1; i + len <= L - 1; i++) {
            let ok = true;
            for (let j = i - 1; j <= i + len; j++) if (j >= 0 && j < L && (used[j] || fate[j])) ok = false;
            for (let j = i; j < i + len && ok; j++) if (!free(j) || (kind === "gap" && blocked(us[j]))) ok = false;
            if (ok) tries.push(i);
          }
          if (!tries.length) return;
          const i = tries[Math.floor(rand() * tries.length)];
          for (let j = i; j < i + len; j++) fate[j] = kind;
        }
      };
      put("gap", breaches); put("stub", stubs);
    } else {
      /* fallen: everything is a stub but the corners (most of the time) and a few standing stretches; some stubs are down to the footing */
      const tiny = place.ground && L < 7;   /* (Fable review 116: a wayside shrine five squares across kept two corners and a stretch of every wall, and so stood whole) */
      const standShare = tiny ? 0 : w.kind === "outer" || w.kind === "barmkin" ? R.stand : R.innerStand;
      for (let i = 0; i < L; i++) if (free(i)) fate[i] = "stub";
      for (const end of [0, L - 1]) if (rand() < 0.7) { const n = tiny ? 1 : 1 + Math.floor(rand() * 2); for (let j = 0; j < n; j++) { const i = end === 0 ? j : L - 1 - j; if (i >= 0 && i < L && fate[i]) fate[i] = null; } }
      let want = Math.round(L * standShare * (0.6 + rand() * 0.8));
      for (let guard = 0; want > 0 && guard < 20; guard++) {
        const n = 2 + Math.floor(rand() * 2), i = Math.floor(rand() * Math.max(1, L - n));
        for (let j = i; j < i + n && j < L; j++) if (fate[j]) { fate[j] = null; want--; }
      }
      for (let i = 0; i < L; i++) if (fate[i] === "stub" && rand() < R.breach && !blocked(us[i])) fate[i] = "gap";
      /* a window with fallen wall beside it fell with it */
      for (let i = 0; i < L; i++) if (used[i]?.kind === "window" && (fate[i - 1] || fate[i + 1])) { used[i].kind = "stub"; used[i].was = "window"; }
    }
    /* consecutive units of one fate are one opening */
    for (let i = 0; i < L; i++) if (fate[i]) {
      let j = i; while (j + 1 < L && fate[j + 1] === fate[i]) j++;
      /* the lower end first, whichever way the wall runs (Fable review 1: a breach in a wall drawn right to left read 36,24-35,24) */
      const [ea, eb] = [us[i].a, us[j].b].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
      /* Fable review 6: a breach and a stub say what they are, as a doorway and a window hole do */
      const said = fate[i] === "gap" ? "a breach in the wall, its stones fallen to the footing" : "a low broken stretch of wall, waist high, rubble at its foot";
      add.push({ kind: fate[i], a: ea, b: eb, broken: true, label: said, ...(w.bld != null ? { bld: w.bld } : {}), _units: us.slice(i, j + 1), _outer: w.kind === "outer" || w.kind === "barmkin" });   /* 0.8.0: a site's building */
      i = j;
    }
  });
  /* a fallen ruin always has a breach somewhere: when chance left none, one walkable square of an outside stub goes to the footing
     (Fable review 9 kept a ruin's yard trough, which moved the stream of numbers and left a small smithy with none) */
  if (!add.some(o => o.kind === "gap")) for (const o of add.filter(o => o.kind === "stub" && o._outer)) {
    const u = o._units.find(u => !blocked(u)); if (!u) continue;
    const [ea, eb] = [u.a, u.b].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    add.push({ kind: "gap", a: ea, b: eb, broken: true, label: "a breach in the wall, its stones fallen to the footing", ...(o.bld != null ? { bld: o.bld } : {}) });
    const k = o._units.indexOf(u), rest = [o._units.slice(0, k), o._units.slice(k + 1)].filter(x => x.length);
    add.splice(add.indexOf(o), 1, ...rest.map(r => { const [a, b] = [r[0].a, r[r.length - 1].b].sort((p, q) => p[0] - q[0] || p[1] - q[1]); return { ...o, a, b }; }));
    break;
  }
  for (const o of add) { delete o._units; delete o._outer; }
  f.openings.push(...add);
}

/* 0.11.1 (bug check, 13: "the rotted, broken wreck of" a stone altar, an iron candlestick, a heap of coal): what each thing is made of says how
   it goes. All say "broken", which is what draws them wrecked (render.mjs goodsOf) */
const STONE = new Set(["altar", "font", "statue", "urn", "millstones", "sarcophagus", "pillar", "marker", "plinth", "token"]), IRON = new Set(["brazier", "anvil", "cauldron", "barstock"]);
const ruined = p => { const L = p.label ?? ""; return p.kind === "coal" || p.kind === "basket" ? "the broken, rain-washed remains of" : (STONE.has(p.kind) && !/armour|\bwood|timber/.test(L)) || /stone cistern|stone sink|slate shelves|^an? stone bench/.test(L) ? "the broken, weathered remains of"
  : IRON.has(p.kind) || /^an iron ring|^an? (?:rusted )?iron (?:bracket|wall sconce)/.test(L) || (p.kind === "stump" && /anvil|swage/.test(L)) ? "the broken, rusted remains of" : "the rotted, broken wreck of"; };

/* 0.19.0 (Fable review: nothing in a ruined tavern said tavern): the bar and its casks, or a shop's counter, are too heavy to vanish */
const SIGN = new Set(["bar", "casks", "counter"]);

/** What is left of the furniture: masonry and stairs stay, cloth and candles rot away, a share of the rest survives as wrecks. */
function wreck(f, R, rand) {
  const keep = new Set(), out = [];
  for (const p of f.pieces) {
    /* 0.8.0 (Fable review 1): a fallen staircase's stump stays as it is (brief.mjs), and the yard's beds stay too, overgrown (dressYard
       and dressSite already made every yard piece broken and overgrown), not vanished */
    if (p.stair || p.kind === "stairs" || p.kind === "stairwell" || MASONRY.has(p.kind) || p.fallen) { keep.add(p); continue; }
    if (kindOf(p).outside || p.focus || p.kind === "token") { keep.add(p); continue; }   /* (0.22.0: a shrine's holy thing outlasts its walls) */
    /* Fable review 9 (a ruined manor's yard lost its stone trough): a yard's trough outlasts the walls */
    if (p.kind === "trough" && /^yard-/.test(p.id ?? "")) { keep.add(p); continue; }
    if (ROTTED.has(p.kind) || p.on || p.part) continue;
    if (rand() < R.keep || (SIGN.has(p.kind) && /^(taproom|shop)-/.test(p.id ?? "")) || p.kind === "pillar" && /holding up the roof/.test(p.label)) keep.add(p);   /* 0.15.0: a hall's pillars are its strongest stone: they stand, broken off, in every ruin of it */
  }
  const WOODEN_YARD = new Set(["privy", "coop", "seat", "cart", "rail", "sty", "bench"]);
  for (const p of f.pieces) {
    if (!keep.has(p)) continue;
    const q = { ...p };
    delete q.surface; delete q.glow;
    /* Fable review 8 (a ruined manor's trough read "the rotted, broken wreck of a dry"): a stone trough stays a trough, dry and choked */
    if (q.kind === "pillar" && /holding up the roof/.test(q.label ?? "")) q.label = "a broken-off stone pillar, its top fallen";
    else if (q.kind === "trough") q.label = "a dry, cracked stone trough, choked with leaves and rubble";
    else if (q.kind === "drain") q.label = "a shallow stone drain, choked with dirt and rubble";
    /* Fable review 9 ("the rotted, broken wreck of a tall vase of dried flowers"): a vase or an urn breaks, it doesn't rot */
    else if (q.kind === "urn" && !/stone/.test(q.label ?? "")) q.label = "the shards of a broken vase among the rubble";
    else if (MASONRY.has(q.kind)) q.label = `${(q.label ?? q.kind).replace(/ with .*$/, "").replace(/, cold.*$/, "")}, cold, cracked and weathered`;
    else if (!q.stair && q.kind !== "stairs" && q.kind !== "stairwell" && !kindOf(q).outside && !q.fallen) q.label = `${ruined(q)} ${(q.label ?? q.kind).replace(/^a rusted iron (?=bracket|wall sconce)/, "an iron ").replace(/^(a bucket) of tongs.*$/, "$1").replace(/\b(dried-out|dry|cracked|broken|empty|rotted|old),? /g, "").replace(/, polished/, "").replace(/^(a|the) (rotted )?wreck of /, "").replace(/ set with silver$/, "").replace(/^the (?!family's|inn's|innkeeper's)/, "a ").replace(/\b(spare|new|fresh|clean) /, "").replace(/ with .*$/, "").replace(/, .*$/, "").replace(/^an ([^aeiou])/, "a $1").replace(/^a ([aeiou])/, "an $1")}`;   /* Fable review 3: no "wreck of a spare chair"; review 4: nor its straw */
    else if (kindOf(q).outside && WOODEN_YARD.has(q.kind) && !/stone/.test(q.label ?? "")) { const base = (q.label ?? q.kind).replace(/^(an?|the) /, "").replace(/,? ?\b(rotted|rotting|leaning|broken|empty|old)\b[, ]+/g, " ").trim().replace(/, .*$/, ""); q.label = `the collapsed, rotted remains of ${/^[aeiou]/.test(base) ? "an" : "a"} ${base}`; }   /* review 4: no wooden privy left standing in a ruin */
    out.push(q);
  }
  f.pieces = out;
}

/** Heaps of fallen stone and timber in the rooms, near the breaches and stubs first; never in a doorway's squares or a stair's, and each
    room keeps its share of clear fighting floor. */
function rubble(f, R, level, rand, place) {
  const ways = f.openings.filter(o => o.kind === "gap" || o.kind === "stub" || o.kind === "door");
  const wayQ = f.openings.filter(o => o.kind === "gap" || o.kind === "door").flatMap(o => units({ a: o.a, b: o.b }).flatMap(u => u.sq));
  const stairZ = f.pieces.filter(p => p.stair || p.entry || p.kind === "stairs" || p.kind === "stairwell").flatMap(p => [p, ...useZones(p)]);
  const near = (x, y) => ways.some(o => units({ a: o.a, b: o.b }).some(u => u.sq.some(q => Math.abs(q.x - x) <= 1 && Math.abs(q.y - y) <= 1)));
  let n = 0;
  for (const r of f.rooms) {
    const want = Math.max(1, Math.round(r.w * r.h / R.rubbleEvery));
    const clearOf = list => { let c = 0; for (let x = r.x; x < r.x + r.w; x++) for (let y = r.y; y < r.y + r.h; y++) if (!list.some(p => standsUp(p) && !kindOf(p).walk && !p.post && hits(p, { x, y, w: 1, h: 1 }))) c++; return c; };
    for (let k = 0; k < want; k++) {
      const big = rand() < 0.4, w = big ? 1.7 : 0.9, h = 0.9, tries = [];
      for (let x = r.x; x + w <= r.x + r.w + EPS; x++) for (let y = r.y; y + h <= r.y + r.h + EPS; y++) {
        const box = { x: x + 0.05, y: y + 0.05, w, h };
        if (f.pieces.some(p => standsUp(p) && hits(p, { x: box.x - 0.1, y: box.y - 0.1, w: box.w + 0.2, h: box.h + 0.2 }))) continue;
        /* nor in what is left of a piece's clear floor (its use side) */
        if (f.pieces.some(p => standsUp(p) && useZones(p).some(z => hits(z, box)))) continue;
        if (wayQ.some(q => hits(q, box)) || stairZ.some(z => hits(z, box))) continue;
        const edge = x === r.x || y === r.y || x + Math.ceil(w) === r.x + r.w || y + 1 === r.y + r.h;
        tries.push({ box, s: (near(x, y) ? 3 : 0) + (edge ? 1 : 0) + rand() * 2 });
      }
      tries.sort((a, b) => b.s - a.s);
      for (const { box } of tries) {
        const p = { id: `rubble-${++n}`, ...(r.bld != null ? { bld: r.bld } : {}), kind: "rubble", label: big ? "a heap of fallen stones and rotted beams" : "a heap of fallen stones", x: r3(box.x), y: r3(box.y), w: box.w, h: box.h, z: big ? 2.5 : 1.8, color: "#7a7268" };
        if (clearOf([...f.pieces, p]) < clearShare(r) * r.w * r.h) continue;
        f.pieces.push(p); break;
      }
    }
  }
}

/** How a ruin's walls stand, for the GM's line and the tests: lengths in squares of standing wall, stubs and breaches. */
export function ruinSummary(floor) {
  const len = s => Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]), segs = segments(floor), sum = t => Math.round(segs.filter(s => s.type === t).reduce((m, s) => m + len(s), 0));
  return { standing: sum("wall"), stubs: sum("stub"), breaches: sum("gap"), windows: sum("window"), rubble: floor.pieces.filter(p => p.kind === "rubble").length };
}
