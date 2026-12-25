/* 0.20.0 (Rhea, 2026-12-24: "Barns are not usually very clean ... some hay spilling out of the stalls"): the lived-in mess of a stable or a barn
   that needs its own spot: hay fanned out of each stall, a different one each time, and a thing or two dropped or leant along the walls. All of it
   lies flat: it stops, slows and covers nobody, and none of it lies in a doorway. Runs last, on its own rolls, so no other piece moves.
   docs/features/mess.md. Pure data, no Foundry globals. */
import { openingSquares } from "./place.mjs";
import { kindOf } from "./catalog.mjs";

const r3 = v => Math.round(v * 1000) / 1000;
const hits = (a, b, gap = 0) => a.x < b.x + b.w + gap && a.x + a.w > b.x - gap && a.y < b.y + b.h + gap && a.y + a.h > b.y - gap;
const inRoom = (p, r) => { const x = p.x + p.w / 2, y = p.y + p.h / 2; return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; };
/** The room purposes and kits that are a stable or a barn. */
const MESSY = /^(?:th|castle|great|inn|farm)?(?:stable|coachhouse|barn|byre)$/;
/** What lies about, along a wall: [label, along it, off it, the words that say the room has one already]. */
export const CLUTTER = [["a pitchfork leant against the wall", 1.3, 0.35, /fork/], ["a coil of rope", 0.55, 0.55, /rope/], ["a few empty sacks dropped in a heap", 0.9, 0.6, /\bsacks?\b/],
  ["a tipped-over wooden bucket", 0.6, 0.45, /bucket/], ["a stable broom leant against the wall", 1.2, 0.3, /broom/], ["a folded horse blanket", 0.7, 0.55, /blanket/]];

function rolls(text) { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x6d2b79f5 | 0; const t = Math.imul(h ^ (h >>> 13), 3266489909); return ((t ^ (t >>> 16)) >>> 0) / 4294967296; }; }

/** The fan of hay before the open side of `s` (its `face`), or null where nothing can lie. */
function fanOf(s, r, stand, ways, roll) {
  const face = s.face ?? "s", ns = face === "n" || face === "s", L = ns ? s.w : s.h, len = L * (0.45 + 0.5 * roll()), off = (L - len) * roll();
  for (const deep of [0.45 + 0.85 * roll(), 0.4]) {
    const q = ns ? { x: s.x + off, y: face === "s" ? s.y + s.h : s.y - deep, w: len, h: deep } : { x: face === "e" ? s.x + s.w : s.x - deep, y: s.y + off, w: deep, h: len };
    if (q.x < r.x || q.y < r.y || q.x + q.w > r.x + r.w || q.y + q.h > r.y + r.h || ways.some(w => hits(q, w)) || stand.some(p => p !== s && hits(q, p))) continue;
    return { ...q, face };
  }
  return null;
}

/** Lays the mess on a finished place's stables and barns. In place; a place not lived in keeps its own years of neglect. */
export function messUp(place) {
  if (!place?.lived) return place;
  for (const f of place.floors) for (const r of f.rooms.filter(q => MESSY.test(q.kit ?? "") || MESSY.test(q.purpose ?? "") || f.pieces.some(p => p.kind === "stall" && inRoom(p, q)))) {
    const roll = rolls(`${place.brief?.kind}|${place.brief?.size}|${place.brief?.seed}|${f.id}|${r.id}`), here = f.pieces.filter(p => inRoom(p, r)), stand = f.pieces.filter(p => !p.on && !kindOf(p).hung && hits(p, r));
    /* the doorway's own squares and the one before it, on both sides */
    const ways = f.openings.filter(o => o.kind !== "window").flatMap(o => openingSquares(o)), out = [];
    for (const s of here.filter(p => p.kind === "stall" || p.kind === "hay" || p.kind === "bales")) {
      if (s.kind === "stall" && roll() < 0.12) continue;   /* (one stall in eight was swept this morning) */
      const q = fanOf(s, r, stand, [...ways, ...out], roll); if (q) out.push({ kind: "spill", label: s.kind === "stall" ? "loose hay and straw spilling out of the stall" : "loose hay fallen from the stack", ...q, z: 0.05, color: "#c9ad62", ...(r.bld != null ? { bld: r.bld } : {}) });
    }
    const had = here.map(p => `${p.label ?? ""} ${p.surface ?? ""}`).join(" "), many = Math.max(1, Math.min(4, Math.round((r.w * r.h) / 28)));
    const left = CLUTTER.filter(c => !c[3].test(had)).map(c => [roll(), c]).sort((a, b) => a[0] - b[0]).map(q => q[1]); let n = 0;
    for (const [label, along, deep] of left) { if (n >= many) break; const at = [];
      for (let t = 0.15; t + along <= r.w - 0.15; t += 0.25) at.push({ x: r.x + t, y: r.y + 0.12, w: along, h: deep, face: "s" }, { x: r.x + t, y: r.y + r.h - deep - 0.12, w: along, h: deep, face: "n" });
      for (let t = 0.15; t + along <= r.h - 0.15; t += 0.25) at.push({ x: r.x + 0.12, y: r.y + t, w: deep, h: along, face: "e" }, { x: r.x + r.w - deep - 0.12, y: r.y + t, w: deep, h: along, face: "w" });
      const ok = at.filter(q => !ways.some(w => hits(q, w, 0.1)) && !stand.some(p => hits(q, p, 0.08)) && !out.some(p => hits(q, p, p.kind === "clutter" ? 2.5 : 0.05)) && (!/leant/.test(label) || !f.pieces.some(p => kindOf(p).hung && hits(q, p, 0.1))));
      if (ok.length) { out.push({ kind: "clutter", label, ...ok[Math.floor(roll() * ok.length)], z: 0.12, color: "#7a5a38", ...(r.bld != null ? { bld: r.bld } : {}) }); n++; } }
    for (const [i, p] of out.entries()) f.pieces.push({ id: `mess-${r.id}-${i + 1}`, ...p, x: r3(p.x), y: r3(p.y), w: r3(p.w), h: r3(p.h), mess: true });
  }
  return place;
}

/** A room's mess in the painter's words, said once and not piece by piece ("; loose hay and straw spilling out of the stalls, a coil of rope ..."); "" with none. */
export function messWords(floor, r) {
  const mine = floor.pieces.filter(p => p.mess && inRoom(p, r)); if (!mine.length) return "";
  const hay = mine.filter(p => p.kind === "spill"), things = mine.filter(p => p.kind === "clutter").map(p => p.label.replace(/ (?:leant against the wall|dropped in a heap)$/, ""));
  return `; lying flat: ${[...(hay.length ? [`loose hay spilling ${hay.some(p => /stall/.test(p.label)) ? "out of the stalls" : "from the stack"}`] : []), ...things].join(", ")}`;
}
