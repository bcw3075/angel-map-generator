/* The critic: checks generated places against the rules the reviews taught (tools/ledger/rules.json).
   One plain function a rule, a flat table, thresholds from rules.json. A `fail` rule broken by a place not in
   tools/ledger/exceptions.json stops the run; a `warn` rule is counted, and its count may not rise past
   tools/ledger/baseline.json. Usage:
     node tools/critic/critic.mjs            the gate's sweep
     node tools/critic/critic.mjs --full     seeds 1 to 4, every condition (before a review round)
     node tools/critic/critic.mjs --castles  only castles: 72 medium, 72 large, 18 small
     node tools/critic/critic.mjs --baseline write the warn counts as the new baseline
     node tools/critic/critic.mjs --json out.json   also write every hit */
import { readFileSync, writeFileSync } from "node:fs";
import { placeFromBrief, normalBrief, BUILDINGS, ROOMS } from "../../scripts/brief.mjs";
import { yardOwners } from "../../scripts/frame.mjs";
import { castleOnCurtain, hallOrder, castleCourt, innerGateTower } from "./castle-rules.mjs";
import * as real from "./real-places.mjs";
import * as holy from "./holy-places.mjs";
import { releasedHere, waitOf } from "./waits.mjs";

const ROOT = new URL("../../", import.meta.url).pathname;
const read = p => JSON.parse(readFileSync(ROOT + p, "utf8"));
const LEDGER = read("tools/ledger/rules.json"), OUT = releasedHere(LEDGER.releases);
const RULES = LEDGER.rules.filter(r => r.check?.by === "critic" && r.stage !== "retired");
const EXCEPT = read("tools/ledger/exceptions.json").exceptions;
const args = process.argv.slice(2), FULL = args.includes("--full"), BASE = args.includes("--baseline");
const JSON_OUT = args.includes("--json") ? args[args.indexOf("--json") + 1] : null;

/* ---------- geometry ---------- */
const mid = q => [q.x + q.w / 2, q.y + q.h / 2];
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const boxGap = (p, q) => Math.hypot(Math.max(0, q.x - (p.x + p.w), p.x - (q.x + q.w)), Math.max(0, q.y - (p.y + p.h), p.y - (q.y + q.h)));
const opMid = o => [(o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2];
const inRoom = (q, r) => { const [x, y] = mid(q); return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h && (!q.bld || !r.bld || q.bld === r.bld); };
const onEdge = (o, r) => { const [x, y] = opMid(o), e = 0.01, inX = x >= r.x - e && x <= r.x + r.w + e, inY = y >= r.y - e && y <= r.y + r.h + e;
  return (inY && (Math.abs(x - r.x) < e || Math.abs(x - r.x - r.w) < e)) || (inX && (Math.abs(y - r.y) < e || Math.abs(y - r.y - r.h) < e)); };
const boxOf = (place, bld) => { const b = place.buildings?.find(x => x.id === bld)?.box; if (b) return b;
  /* a lone building: the rooms' bounds */
  const rs = place.floors[0].rooms; const x = Math.min(...rs.map(r => r.x)), y = Math.min(...rs.map(r => r.y));
  return { x, y, w: Math.max(...rs.map(r => r.x + r.w)) - x, h: Math.max(...rs.map(r => r.y + r.h)) - y }; };
const onBox = (pt, b) => { const e = 0.01, [x, y] = pt; return ((Math.abs(x - b.x) < e || Math.abs(x - b.x - b.w) < e) && y >= b.y - e && y <= b.y + b.h + e) || ((Math.abs(y - b.y) < e || Math.abs(y - b.y - b.h) < e) && x >= b.x - e && x <= b.x + b.w + e); };
/* a room's walls that face outside: those on its building's outer box */
const outerSides = (place, r) => { const b = boxOf(place, r.bld), e = 0.01, s = [];
  if (Math.abs(r.x - b.x) < e) s.push("w"); if (Math.abs(r.x + r.w - b.x - b.w) < e) s.push("e"); if (Math.abs(r.y - b.y) < e) s.push("n"); if (Math.abs(r.y + r.h - b.y - b.h) < e) s.push("s"); return s; };
/* (0.18.0: a home of several ranges has doors into the corner between two of them: outside is where one side has no room) */
const openSide = (f, o) => { const [x, y] = opMid(o), up = o.a[0] === o.b[0], at = s => f.rooms.some(r => { const px = up ? x + s : x, py = up ? y : y + s; return px > r.x && px < r.x + r.w && py > r.y && py < r.y + r.h; }); return at(-0.5) !== at(0.5); };
/* (0.20.0: a yard door under an inn's gallery, whose walk is open to the yard, is an outside door) */
const onWalk = (f, o) => /yard door|back door/.test(o.label ?? "") && f.rooms.some(r => r.cover === "open" && r.bld === o.bld && onEdge(o, r));
const outsideDoors = (place, f, bld) => f.openings.filter(o => o.kind === "door" && (!bld || o.bld === bld) && (onWalk(f, o) || onBox(opMid(o), boxOf(place, o.bld)) || ((place.buildings?.find(b => b.id === o.bld) ?? place).ranges && openSide(f, o))));
const yard = (f, kind) => f.pieces.filter(q => q.id?.startsWith("yard-") && q.kind === kind);
const ground = place => place.floors.find(f => (f.elev ?? 0) === 0) ?? place.floors[0];
const SLEEP = /\b(bedroom|guest|servant|bunk|dormitor|farmhand|children|priest|maid|groom)/;   /* (at a word's start: "the strongroom" is no groom's room) */
const sleeping = r => !/box room|hall|landing|store/.test(r.label ?? "") && (r.purpose === "bedroom" || SLEEP.test(r.label ?? ""));
const dwelling = place => (place.buildings ?? []).find(b => ["house", "inn", "manor", "temple", "tower", "millhouse", "home"].includes(b.id))?.id ?? place.buildings?.[0]?.id;

/* ---------- the rules: each returns [{ value, said }] for every break in one place ---------- */
const CHECKS = {
  /* C01: privy to well, between middles */
  C01: (place, P) => { const f = ground(place), out = [];
    for (const pv of yard(f, "privy")) for (const w of [...yard(f, "well")]) { const d = dist(mid(pv), mid(w)); if (d < P.min) out.push({ value: +d.toFixed(1), said: `privy ${d.toFixed(1)} from the well (at least ${P.min})` }); }
    return out; },
  /* C02: privy off every window (any building's), nearest edge to the window's middle */
  C02: (place, P) => { const f = ground(place), out = [];
    for (const pv of yard(f, "privy")) for (const o of f.openings.filter(o => o.kind === "window" && !o.inner)) { const d = dist(mid(pv), opMid(o));   /* middle to middle, as fv-6 */
      if (d < P.min) out.push({ value: +d.toFixed(1), said: `privy ${d.toFixed(1)} from a window of ${o.bld ?? "the building"} (at least ${P.min})` }); }
    return out; },
  /* C04: the well within reach of the dwelling's nearest outside door that isn't the front (a trade's home has its own front
     door on the yard, beside the shop's or the forge's: that one counts) */
  C04: (place, P) => { const f = ground(place), wells = yard(f, "well"); if (!wells.length) return [];
    const bld = dwelling(place); if (f.pieces.some(q => q.kind === "wellhead" && q.bld === bld)) return [];   /* castles part 2 (slice B): a keep draws its water from its own well */
    const all = outsideDoors(place, f, bld), shop = all.some(o => o.front && o.pair), doors = all.filter(o => !o.front || (shop && !o.pair)); const use = doors.length ? doors : outsideDoors(place, f, bld); if (!use.length) return [];
    const d = Math.min(...wells.flatMap(w => use.map(o => boxGap(w, { x: opMid(o)[0], y: opMid(o)[1], w: 0, h: 0 }))));
    return d > P.max ? [{ value: +d.toFixed(1), said: `the nearest well is ${d.toFixed(1)} from the house's back or side door (at most ${P.max})` }] : []; },
  /* C06: nothing but the path before an outbuilding's doors */
  C06: (place, P) => { const f = ground(place), out = [];
    for (const b of (place.buildings ?? []).filter(b => P.buildings.includes(b.kind) || P.buildings.some(k => b.id.includes(k)))) {
      for (const o of outsideDoors(place, f, b.id)) { const [x, y] = opMid(o), box = b.box, vert = o.a[0] === o.b[0];
        const dir = vert ? (Math.abs(x - box.x) < 0.01 ? -1 : 1) : (Math.abs(y - box.y) < 0.01 ? -1 : 1);
        const lo = vert ? Math.min(o.a[1], o.b[1]) : Math.min(o.a[0], o.b[0]), len = vert ? Math.abs(o.a[1] - o.b[1]) : Math.abs(o.a[0] - o.b[0]);
        const zone = vert ? { x: dir < 0 ? x - P.depth : x, y: lo, w: P.depth, h: len } : { x: lo, y: dir < 0 ? y - P.depth : y, w: len, h: P.depth };
        for (const q of f.pieces.filter(q => q.id?.startsWith("yard-") && !P.allowed.includes(q.kind))) if (boxGap(q, zone) === 0 && overlapArea(q, zone) > 0.05)
          out.push({ value: 0, said: `${q.label ?? q.kind} stands before ${o.label ?? "a door"} of the ${b.id}` }); } }
    return out; },
  /* C09: a household with a fire has a woodpile, near an outside door (warn) */
  C09: (place, P) => { if (!place.lived || P.skip.includes(place.brief?.kind)) return [];
    if (!place.floors.some(f => f.pieces.some(q => /fireplace|hearth|stove|range/.test(q.label ?? "")))) return [];   /* no fire, no firewood */ const f = ground(place), piles = f.pieces.filter(q => /wood/.test(q.kind) && (q.id?.startsWith("yard-") || f.rooms.some(r => r.cover === "open" && r.purpose !== "ward" && inRoom(q, r))));   /* (0.20.0: or stacked dry under an inn's gallery) */
    if (!piles.length) return [{ value: 99, said: "no woodpile in the yard" }];
    const doors = outsideDoors(place, f, dwelling(place)); if (!doors.length) return [];
    const d = Math.min(...piles.flatMap(w => doors.map(o => boxGap(w, { x: opMid(o)[0], y: opMid(o)[1], w: 0, h: 0 }))));
    return d > P.max ? [{ value: +d.toFixed(1), said: `the woodpile is ${d.toFixed(1)} from the house's nearest outside door (at most ${P.max})` }] : []; },
  /* C12: a sleeping room with an outside wall has a window */
  C12: (place) => { const out = []; for (const f of place.floors) { if ((f.elev ?? 0) < 0) continue;
      for (const r of f.rooms.filter(sleeping)) { if (!outerSides(place, r).length) continue;
        if (!f.openings.some(o => o.kind === "window" && onEdge(o, r))) out.push({ value: 0, said: `${r.label} (${f.id}) has outside wall but no window` }); } }
    return out; },
  /* C16: a lived-in sleeping room has a light */
  C16: (place) => { if (!place.lived) return []; const out = [];
    for (const f of place.floors) for (const r of f.rooms.filter(sleeping)) {
      const lit = (f.lights ?? []).some(l => { const x = l.x, y = l.y; return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h && (!l.bld || !r.bld || l.bld === r.bld); });
      if (!lit) out.push({ value: 0, said: `${r.label} (${f.id}) has no light` }); }
    return out; },
  /* C31: pieces laid in rows (a barracks' bunks) lie one way round, each against a wall or on the room's middle line, a whole square
     apart along their wall (0.8.1, Rhea: "Placement is just as important as number") */
  C31: (place, P) => { const out = [];
    for (const f of place.floors) for (const r of f.rooms) { const qs = f.pieces.filter(q => P.kinds.includes(q.kind) && inRoom(q, r)); if (qs.length < 3) continue;
      const turns = new Set(qs.map(q => q.w > q.h)); if (turns.size > 1) out.push({ value: turns.size, said: `${r.label} (${f.id}): its ${qs[0].kind}s lie both ways round` });
      const side = q => q.h > q.w ? (Math.abs(q.y - r.y) < 0.2 ? "n" : Math.abs(q.y + q.h - r.y - r.h) < 0.2 ? "s" : null) : (Math.abs(q.x - r.x) < 0.2 ? "w" : Math.abs(q.x + q.w - r.x - r.w) < 0.2 ? "e" : null);   /* by its head: a bunk long north-south stands against the north or south wall */
      for (const q of qs.filter(q => !side(q))) { const [x, y] = mid(q); if (Math.abs(q.w > q.h ? x - (r.x + r.w / 2) : y - (r.y + r.h / 2)) > 0.3) out.push({ value: 0, said: `${r.label} (${f.id}): a ${q.kind} stands loose, off the room's middle line` }); }
      for (const k of ["n", "s", "w", "e"]) { const row = qs.filter(q => side(q) === k).sort((a, b) => k === "n" || k === "s" ? a.x - b.x : a.y - b.y);
        for (let i = 1; i < row.length; i++) { const a = row[i - 1], b = row[i], g = k === "n" || k === "s" ? b.x - (a.x + a.w) : b.y - (a.y + a.h);
          if (g < P.minGap - 0.05) out.push({ value: +g.toFixed(2), said: `${r.label} (${f.id}): two ${a.kind}s ${g.toFixed(1)} apart along the ${k} wall` }); } } }
    return out; },
  /* C28: a label is a whole phrase */
  C28: (place, P) => { const out = [], seen = new Set();
    for (const f of place.floors) for (const q of f.pieces) { const t = q.label; if (!t || seen.has(t)) continue; seen.add(t);
      const why = !t.trim() ? "empty" : new RegExp(`\\b(${P.badEnds.join("|")})$`, "i").test(t.trim()) ? "ends mid-phrase"
        : /\ba [aeiou]/i.test(t) && !/\ba (one|uni|use|eu|ewe)/i.test(t) ? "'a' before a vowel" : /\ban [bcdfgjklmnpqrstvwxyz]/i.test(t) && !/\ban (hour|honest|heir)/i.test(t) ? "'an' before a consonant"
        : stemTwice(t) ? "a word stem twice running" : null;
      if (why) out.push({ value: 0, said: `"${t}": ${why}` }); }
    return out; },
  /* C29: words that can't stand in a place of this condition */
  C29: (place, P) => { const words = P.words[place.brief?.condition]; if (!words) return []; const out = [], re = new RegExp(`\\b(${words.join("|")})\\b`, "i"), seen = new Set();
    for (const f of place.floors) for (const q of f.pieces) { const t = q.label; if (!t || seen.has(t)) continue; seen.add(t); const m = t.match(re); if (m) out.push({ value: 0, said: `"${t}" in a ${place.brief.condition} place ("${m[0]}")` }); }
    return out; },
  /* C30: words that can't stand at this means (and kind) */
  C30: (place, P) => { const out = [], seen = new Set(), b = place.brief ?? {};
    for (const L of P.lists) { if (L.means && !L.means.includes(b.means)) continue; if (L.kinds && !L.kinds.includes(b.kind)) continue;
      const re = new RegExp(`\\b(${L.words.join("|")})`, "i");
      for (const f of place.floors) for (const r of f.rooms) { if (L.rooms && !(new RegExp(L.rooms).test(r.label ?? "") || L.rooms.includes(r.purpose))) continue; if (L.notRooms && new RegExp(L.notRooms).test(r.label ?? "")) continue;
        for (const q of f.pieces.filter(q => inRoom(q, r))) { const t = q.label; if (!t || seen.has(L.id + t)) continue; const m = t.match(re); if (m) { seen.add(L.id + t); out.push({ value: 0, said: `"${t}" in ${r.label} (${L.why})` }); } } } }
    return out; },
  /* C32: a building where anyone sleeps has a fire and a table to eat at (0.8.4, V82-3: every small shop had the shopkeeper's bed and
     neither); its sleepers' building only, a stable's groom excepted */
  C32: (place, P) => { if (!place.lived) return []; const out = [], blds = new Map();
    for (const f of place.floors) for (const r of f.rooms.filter(sleeping)) if (f.pieces.some(q => inRoom(q, r) && /\b(bed|cot|bunk)s?\b/.test(`${q.kind} ${q.label ?? ""}`))) blds.set(r.bld ?? "", r.label);
    for (const [bld, who] of blds) { const kind = place.buildings?.find(b => b.id === bld)?.kind ?? bld; if (P.skip.some(k => kind.includes(k) || bld.includes(k))) continue;
      const mine = place.floors.flatMap(f => f.pieces.filter(q => !bld || q.bld === bld)), words = q => `${q.kind} ${q.label ?? ""}`;
      if (!mine.some(q => new RegExp(P.fire, "i").test(words(q)))) out.push({ value: 0, said: `${bld || "the building"}: someone sleeps in ${who} and there is no fire` });
      if (!mine.some(q => /\btable\b/i.test(words(q)) && !new RegExp(P.notTable, "i").test(words(q)))) out.push({ value: 0, said: `${bld || "the building"}: someone sleeps in ${who} and there is no table` }); }
    return out; },
  /* C33: a chimney on an upper floor has a stack under it on every floor below, down to the ground (0.8.4, V82-4: the manor's master
     bedchamber stack started upstairs, over a door below) */
  C33: (place) => { const out = [], up = place.floors.filter(f => (f.elev ?? 0) > 0);
    for (const f of up) for (const c of f.pieces.filter(q => q.kind === "chimney")) for (const g of place.floors.filter(g => (g.elev ?? 0) >= 0 && (g.elev ?? 0) < (f.elev ?? 0))) {
      if (!g.pieces.some(q => q.kind === "chimney" && overlapArea(q, c) > 0.05)) out.push({ value: 0, said: `${c.label ?? c.id} (${f.id}) has no stack under it on ${g.id}` }); }
    return out; },
  /* C34: every outdoor piece of a framed level is painted by exactly one painting and laid whole (castles part 3, run 3, ledger L28-2: the
     first paid fort lost its trough in a frame's fading margin and its privy across two frames); frame.mjs `yardOwners`, the real code */
  C34: (place) => place.floors.flatMap(f => yardOwners(place, f).filter(q => !q.whole).map(q => ({ value: 0,
    said: `${f.id}: ${q.id} (${q.kind}) ${q.by.length === 1 ? `painted by ${q.by[0]} but not laid whole` : q.by.length ? `painted by ${q.by.join(" and ")}` : "painted by nobody"}` }))),
  /* C35: a bigger castle's ward is lived in (castles part 3, run 5, the owner's look: "it seems a bit sparse"): enough working things beyond
     the well, trough, privy, muck heap, butts and torches (each `yard-ward-<thing>`, its parts one thing, a fence no thing), each within
     reach of a building or the curtain's inner face */
  C35: (place, P) => { const min = P.min[place.brief?.size]; if (!min || !place.castle) return []; const f = ground(place), I = place.castle.inner, out = [];
    const ps = f.pieces.filter(q => q.id?.startsWith("yard-ward-") && q.kind !== "fence"), n = new Set(ps.map(q => q.id.split("~")[0])).size;
    if (n < min) out.push({ value: n, said: `the ward holds ${n} working things (at least ${min})` });
    /* (castles part 4, slice G: a great castle's cross wall is a wall as the curtain is) */
    for (const q of ps) { const d = Math.min(...place.buildings.map(b => boxGap(q, b.box)), ...(place.castle.cross ? [boxGap(q, place.castle.cross)] : []), q.x - I.x, q.y - I.y, I.x + I.w - q.x - q.w, I.y + I.h - q.y - q.h);
      if (d > P.reach) out.push({ value: +d.toFixed(1), said: `${q.id} stands ${d.toFixed(1)} from any building or the curtain (at most ${P.reach})` }); }
    return out; },
  /* C36 to C38: the court castle (castles part 4, slice D, ledger L34-4; castle-rules.mjs) */
  C36: (place, P) => castleOnCurtain(place, P),
  C37: (place) => hallOrder(place),
  C38: (place, P) => castleCourt(place, P),
  /* C39: the great castle's inner gate tower (castles part 4, slice H, ledger L37-1; castle-rules.mjs) */
  C39: (place, P) => innerGateTower(place, P),
  /* C40: every roof has a form that agrees with its marks, and no building's own roof is flat (0.9.2, ledger O40-1; a castle's walk over its
     gate is no building's) */
  C40: (place, P) => { const out = [];
    for (const f of place.floors) for (const r of f.roofs ?? []) { const flat = r.form === "flat", bad = !P.forms.includes(r.form) ? `has no known form (${r.form})`
        : flat !== !!r.flat ? `is said ${r.form} but ${r.flat ? "" : "not "}marked flat` : r.ridge && (flat || r.form === "leanto" || !["x", "y"].includes(r.ridge)) ? `has a ridge "${r.ridge}" its form ${r.form} has none for`
        : flat && (!r.bld || (place.buildings ?? []).some(b => b.id === r.bld)) ? "is a building's and flat" : null;
      if (bad) out.push({ value: 0, said: `${r.label} (${f.id}) ${bad}` }); }
    return out; },
  /* C41 to C59: real places (0.12.0; real-places.mjs). C48 asks the table once, after the sweep */
  C41: place => real.spans(place), C42: (place, P) => real.oneSpanDeep(place, P), C43: (place, P) => real.noHallway(place, P), C44: place => real.fireShows(place),
  C45: (place, P) => real.solidWalls(place, P), C46: place => real.glazed(place), C47: place => real.roofed(place), C48: place => real.prisonFits(place), C49: place => real.bedsForAll(place), C50: place => real.farmSet(place),
  C51: place => real.spillway(place), C52: (place, P) => real.pathsLead(place, P), C53: (place, P) => real.fireFromHay(place, P), C53K: place => real.kitchenApart(place, ROOMS), C54: place => real.factsKnown(place),
  /* C55 to C59: holy places and the dead (0.22.0) */
  C55: (place, P) => holy.gravesInOrder(place, P), C56: (place, P) => holy.deadFenced(place, P), C57: place => holy.rightHolyPlace(place), C58: (place, P) => holy.shrineFocus(place, P),
  C59: (place, P) => real.waysDown(place, P)
  /* (C48 also asks the whole table once: real.fitsTable) */
};
const overlapArea = (p, q) => Math.max(0, Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x)) * Math.max(0, Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y));
const stemTwice = t => { const w = t.toLowerCase().match(/[a-z]+/g) ?? []; for (let i = 1; i < w.length; i++) { const a = w[i - 1], b = w[i]; if (a.length > 3 && b.length > 3 && (a.startsWith(b.slice(0, 4)) && b.startsWith(a.slice(0, 4)))) return true; } return false; };

/* C23: across the sweep, counts never fall as size or means rise */
const counted = place => { const n = {}; for (const f of place.floors) for (const q of f.pieces) { if (q.mess || q.kind === "drain") continue; /* (hay "spilling out of the stalls" is no stall) */ const k = /bunk/.test(q.label ?? "") ? "bunks" : /\bcot\b|shared by two servants/.test(q.label ?? "") ? "cots" : /stall/.test(q.kind + " " + (q.label ?? "")) && !/market/.test(q.label ?? "") ? "stalls" : q.kind === "bed" || /\bbed\b(?! of)/.test(q.label ?? "") && !/bedside|foot of the bed|beside the bed|by the bed|bedding/.test(q.label ?? "") ? "beds" : null; if (k) n[k] = (n[k] ?? 0) + (k === "cots" ? q.sleeps ?? 1 : 1); } return n; };
function scaleCheck(placesByKey, P) { const out = [], SZ = ["small", "medium", "large"], MN = ["humble", "comfortable", "grand"];
  for (const kind of P.kinds) for (const means of MN) for (const seed of [1]) { const rows = SZ.map(size => placesByKey.get(`${kind}/${size}/${means}/kept/${seed}`)).filter(Boolean); if (rows.length < 2) continue;
    for (const what of P.what.filter(w => !(w === "beds" && P.byHousehold?.includes(kind)))) for (let i = 1; i < rows.length; i++) { const a = rows[i - 1].n[what] ?? 0, b = rows[i].n[what] ?? 0;
      if (b < a) out.push({ key: rows[i].key, value: b, said: `${what}: ${b} at ${rows[i].key.split("/")[1]}, fewer than ${a} one size down` }); } }
  return out; }

/* ---------- the sweep ---------- */
/* (while mending one kind: `--only inn,farm`; the counts then say nothing and no baseline is held against them) */
const ONLY = args.includes("--only") ? args[args.indexOf("--only") + 1].split(",") : null, KINDS = Object.keys(BUILDINGS).filter(k => !BUILDINGS[k].crypt && (!ONLY || ONLY.includes(k)));
const briefs = [];
for (const kind of KINDS) for (const size of ["small", "medium", "large"]) for (const means of ["humble", "comfortable", "grand"])
  for (const seed of FULL ? [1, 2, 3, 4] : [1, 2]) briefs.push({ kind, size, means, condition: "kept", seed, upper: 1 });
for (const kind of KINDS) for (const condition of FULL ? ["worn", "abandoned", "crumbling", "fallen"] : ["abandoned", "crumbling", "fallen"])
  for (const size of FULL ? ["small", "medium", "large"] : ["medium"]) briefs.push({ kind, size, means: "comfortable", condition, seed: 1, upper: 1 });
/* castles part 4, slice D: `--castles` sweeps only castles: the 72 medium (every means and condition, seeds 1 to 8) and 18 small and 18
   large (seeds 1 and 2); slice G: the 72 large too */
if (args.includes("--castles")) { briefs.length = 0; for (const size of ["small", "medium", "large"]) for (const means of ["humble", "comfortable", "grand"]) for (const condition of ["kept", "worn", "abandoned"])
  for (const seed of size !== "small" ? [1, 2, 3, 4, 5, 6, 7, 8] : [1, 2]) briefs.push({ kind: "castle", size, means, condition, seed }); }
/* 0.12.0: crypts, for the rules that say `crypts` (the older ones were written for buildings over ground) */
else for (const kind of Object.keys(BUILDINGS).filter(k => BUILDINGS[k].crypt)) for (const size of ["small", "medium", "large"]) for (const means of ["humble", "comfortable", "grand"])
  for (const seed of FULL ? [1, 2, 3, 4] : [1, 2]) briefs.push({ kind, size, means, condition: "tended", seed, crypt: true });
/* 0.22.0: what a holy place is asked beside its size: the crypt under a temple, whom a chapel serves, what a shrine stands beside */
if (!args.includes("--castles")) for (const [i, means] of ["humble", "comfortable", "grand"].entries()) for (const b of [{ kind: "temple", size: "large", beneath: "crypt", cryptState: ["tended", "abandoned", "defiled"][i], tag: "over a crypt" },
  ...["small", "medium", "large"].map(size => ({ kind: "chapel", size, serves: "burial", tag: "burial" })), ...["path", "gate", "graves", "spring", "well"].map(beside => ({ kind: "shrine", size: "medium", beside, tag: beside }))]) if (KINDS.includes(b.kind)) briefs.push({ means, condition: "kept", seed: i + 1, ...b });
const keyOf = b => `${b.kind}/${b.size}/${b.means}/${b.condition}/${b.seed}${b.tag ? `/${b.tag}` : ""}`;
const ruleOf = id => RULES.find(r => r.check.id === id);
const applies = (r, b) => { const a = r.applies ?? {}; return (!b.crypt || a.crypts) && (!a.kinds || a.kinds.includes(b.kind)) && (!a.sizes || a.sizes.includes(b.size)) && (!a.means || a.means.includes(b.means)) && (!a.conditions || a.conditions.includes(b.condition)); };

/* a hit as counted: one that waits for a later release (waits.mjs), or for a fact one brings, is a warning under a count of its own */
function asCounted(r, h) {
  const { keys = [], missing, ...rest } = h, w = missing ? (r.facts ? { key: `${keys.find(k => k) ?? "all"} (no fact)`, for: r.facts } : null) : waitOf(r, [...keys, "all"]), waits = w && !OUT.has(w.for);
  return { rule: waits ? `${r.id}/${w.key}` : r.id, of: r.id, check: r.check.id, level: waits ? "warn" : r.level, ...(waits ? { waits: w.for } : {}), ...rest, taught: r.taught?.[0] };
}
const t0 = Date.now(), hits = [], byKey = new Map();
for (const b of briefs) { const { crypt, tag, ...said } = b; let place; try { place = placeFromBrief(said); } catch (e) { hits.push({ rule: "build", level: "fail", key: keyOf(b), value: 0, said: `no layout: ${e.message}` }); continue; }
  if (!crypt) byKey.set(keyOf(b), { key: keyOf(b), n: counted(place) });
  for (const r of RULES) { const fn = CHECKS[r.check.id]; if (!fn || !applies(r, b)) continue;
    for (const h of fn(place, r.params ?? {})) hits.push({ ...asCounted(r, h), key: keyOf(b) }); } }
const table = ruleOf("C48"); if (table) for (const h of real.fitsTable(Object.keys(BUILDINGS), Object.keys(BUILDINGS).flatMap(kind => ["small", "medium", "large"].map(size => normalBrief({ kind, size }))))) hits.push({ ...asCounted(table, h), key: "the table" });
const sc = ruleOf("C23"); if (sc) for (const h of scaleCheck(byKey, sc.params)) hits.push({ rule: sc.id, check: "C23", level: sc.level, ...h, taught: sc.taught?.[0] });

/* exceptions pass while no worse than the value accepted */
const excused = h => EXCEPT.some(x => x.rule === (h.of ?? h.rule) && x.place === h.key && (x.match ? h.said.includes(x.match) : true) && (x.value === undefined || h.value <= x.value || x.value === 0));
const fails = hits.filter(h => h.level === "fail" && !excused(h)), warns = hits.filter(h => h.level === "warn" && !excused(h));
const counts = {}; for (const h of warns) counts[h.rule] = (counts[h.rule] ?? 0) + 1;
const line = h => `${h.check ?? h.rule} ${h.level} ${h.key}: ${h.said}${h.taught ? `, see ${h.taught}` : ""}`;
if (JSON_OUT) writeFileSync(JSON_OUT, JSON.stringify({ when: new Date().toISOString(), places: briefs.length, hits }, null, 1));
if (BASE) { writeFileSync(ROOT + "tools/ledger/baseline.json", JSON.stringify({ note: "warn counts per rule on the gate's sweep; the critic fails if one rises", sweep: FULL ? "full" : "gate", counts }, null, 1) + "\n"); console.log("baseline written", counts); }
const base = BASE ? counts : (() => { try { return read("tools/ledger/baseline.json").counts; } catch { return {}; } })();
const rose = Object.entries(counts).filter(([k, v]) => v > (base[k] ?? 0) && !FULL && !ONLY && !args.includes("--castles"));
for (const h of fails) console.log(line(h));
for (const [k, v] of rose) { console.log(`${k} warnings rose: ${v}, baseline ${base[k] ?? 0}`); for (const h of warns.filter(h => h.rule === k)) console.log("  " + line(h)); }
console.log(`critic: ${briefs.length} places, ${RULES.length} rules, ${fails.length} failing, ${warns.length} warnings (${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(", ") || "none"}) in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
process.exit(fails.length || rose.length ? 1 : 0);
