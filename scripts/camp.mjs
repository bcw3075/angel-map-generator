/* A camp in the open (0.21.1): the first kind of place with no building at all. Shelters round a trodden middle, a fire, beds, what its people
   carry, and the ground it was pitched on: a wood or a clearing, a bank of loose earth at its back, brambles on its flanks. `place.open` marks one:
   its one floor has no rooms, walls or doors, so what other parts of the module ask a building's rooms for, they ask here (`campProblems`,
   `campRead`, `campPrompt`). The drawings are campdraw.mjs's. A watched camp's traps are told to the GM alone (`place.traps`): they are neither
   drawn nor said to a painter. Pure: no Foundry globals, no import of the builder. */
import { landFits, landSpot, groundOfLand, seasonOfLand } from "./yard.mjs";
import { bankAt, rng, hashOf } from "./campdraw.mjs";
import { fightSummary, fightOf, slowRects } from "./fight.mjs";

const r3 = v => Math.round(v * 1000) / 1000, meets = (a, b, by = 0) => a.x < b.x + b.w + by && b.x < a.x + a.w + by && a.y < b.y + b.h + by && b.y < a.y + a.h + by;

/* ---------- what may be asked for ---------- */
/** The kinds of place with no building: kept apart from BUILDINGS (brief.mjs), since no rule for rooms, floors or roofs fits them. */
export const OPEN = { camp: { label: "Camp (in the open)", field: true, cls: "open", words: { humble: "rough brush camp", comfortable: "canvas camp", grand: "well-found canvas camp" } } };
/** How many sleep there, and the ground it takes: every map is four squares by three, a shape the painters paint whole. */
export const CAMPS = { small: { cols: 24, rows: 18, sleeps: 4, shelters: 2, words: "about four" }, medium: { cols: 36, rows: 27, sleeps: 10, shelters: 5, words: "about ten" }, large: { cols: 40, rows: 30, sleeps: 16, shelters: 7, words: "about sixteen" } };
export const SHELTERS = { humble: "Brush lean-tos and beds of leaves", comfortable: "Canvas tents", grand: "Canvas tents round a big one" };
export const FIRES = { lit: "Burning", cold: "Cold" };
export const BACKS = { none: "Open ground all round", bank: "A steep bank of loose earth behind it" };
export const WATCHES = { none: "Nobody on watch", watched: "Watched: lookouts' trees and traps" };
export const STATES = { kept: "In use", abandoned: "Left (weeks ago)" };
/** A camp's own part of a brief, each filled when it is not said. */
export function campBrief(b, out) {
  const pick = (v, table, dflt) => (Object.hasOwn(table, String(v)) ? String(v) : dflt), left = ["abandoned", "crumbling", "fallen", "defiled"].includes(out.condition);
  return { kind: "camp", size: out.size, means: out.means, condition: left ? "abandoned" : "kept", seed: out.seed, upper: 0, cellar: false, fire: left ? "cold" : pick(b.fire, FIRES, "lit"), back: pick(b.back, BACKS, "none"), watch: left ? "none" : pick(b.watch, WATCHES, "none"), woods: !(b.woods === false || b.woods === "false" || b.woods === "off") };
}

/* ---------- laying it out ---------- */
/* The trees of a wood when no land says: a mixed one, most of them broadleaved. */
const MIX = [["oak", 5], ["beech", 4], ["birch", 2], ["hemlock", 2]], EVER = new Set(["pine", "hemlock", "spruce"]);
const LEAF = { oak: "#5d6c33", beech: "#6e7a36", birch: "#8a9a45", willow: "#7d8e50", pine: "#425637", hemlock: "#34482f", spruce: "#3a5042" };
const BED_CLOTH = ["#6b5a43", "#56603f", "#74503c", "#4f5a63", "#7b6a4a"];

/* a camp in a wood lies on a wood's floor, whatever the country round it is: on wet ground a dark, soft one */
const floorOf = (brief, ground) => (!brief.woods || ["woods", "old"].includes(ground.main) || ground.main === "snow" ? ground : { ...ground, tex: "litter", words: ground.main === "damp" ? "a damp woodland floor: deep, dark leaf litter and moss, soft underfoot, with a few muddy patches" : "a woodland floor: deep leaf litter and moss, with twigs and a little thin grass" });
/* the first warm weeks, before any leaf: a building's yard still calls that winter (yard.mjs `seasonOfLand`); in a wood it is early spring, its trees bare and in bud */
const openSeason = land => { const s = seasonOfLand(land.season, land.ground?.main); return s === "winter" && land.season?.rising && (land.season.warmth ?? 0) >= 0.3 ? "spring" : s; };

/** A camp from its brief (`campBrief`): the whole place, laid out for its size, turned and shifted by its layout number. `land`: Survey Sheet's read of the
    spot, the camp's own size: its ground, season and the kinds of tree that grow there. */
export function campPlace(brief, land = null, season0 = null) {
  const S = CAMPS[brief.size], { cols, rows } = S, R = rng(hashOf(`camp|${brief.size}|${brief.means}|${brief.seed}`)), left = brief.condition === "abandoned", big = brief.size !== "small", between = (a, b) => a + (b - a) * R(), rough = brief.means === "humble";
  const name = `${{ small: "small", medium: "", large: "large" }[brief.size]} ${left ? "abandoned " : ""}${OPEN.camp.words[brief.means]}`.trim().replace(/\s+/g, " ");
  const place = { schema: 2, id: `brief-camp-${brief.size}-${brief.means}-${brief.seed}`, name: `${name[0].toUpperCase()}${name.slice(1)} ${brief.seed}`, kind: name, condition: left ? "left weeks ago" : "in use", brief, cls: "open", cols, rows, open: "camp", lived: !left,
    yard: { ground: brief.woods ? "litter" : "grass", paths: [], patches: [] }, floors: [{ id: "ground", name: "Ground", elev: 0, height: 10, outside: "yard", sparse: true, rooms: [], walls: [], openings: [], pieces: [], lights: [], zones: [] }] };
  landFits(place, land); const g = place.floors[0], P = g.pieces;
  if (land) landSpot(place, land, floorOf(brief, groundOfLand(land, { rooms: [{ x: -1, y: -1, w: 0, h: 0 }] })), openSeason(land)); else place.yard.season = season0 ?? "summer";
  const flip = R() < 0.5 ? -1 : 1;

  /* the bank: its lip bowed round the camp, about three squares of loose slope below it */
  let bank = null; const cx = cols / 2 + between(-2, 2);
  if (brief.back === "bank") { const top = rows * 0.17, bow = rows * 0.08, a = R() * 6, deep = big ? 3 : 2.5;
    /* it has let go in places: bowls bitten back into the lip, each with its fan of dirt spilled out at the foot below it */
    const bowls = []; for (let x = -1 - R() * 2; x < cols + 2;) { const w = between(3.6, 7.2); bowls.push([x + w / 2, w / 2, between(0.15, 1.7)]); x += w; }
    const bowl = x => { for (const [m, r, k] of bowls) if (Math.abs(x - m) <= r) return k * (1 - ((x - m) / r) ** 2); return 0; };
    const lip = [], foot = []; for (let x = 0; x <= cols; x++) { const u = (x - cx) / (cols / 2), b = bowl(x), w = Math.sin(x * 0.42 + a) * 0.18, y = top + bow * u * u + w; lip.push(r3(Math.max(1.1, y - b * 0.75))); foot.push(r3(y + deep * 0.72 + b * 1.05 + Math.sin(x * 0.8 + a * 3) * 0.2)); }
    bank = { lip, foot, feet: 15 }; }
  const cy = bank ? Math.max(...bank.foot.slice(Math.floor(cx) - 3, Math.floor(cx) + 4)) + (big ? 5.4 : 4) : rows * 0.46, rx = brief.size === "large" ? 7.4 : big ? 6.4 : 4.4, ry = brief.size === "large" ? 4.8 : big ? 4.1 : 3.1;
  const front = cy + ry + (big ? between(1.5, 2.4) : 1.3), gapX = cx + flip * between(0, big ? 6.2 : 2.6), way = [[gapX + flip * between(-3, 2.4), rows + 1.5], [gapX + flip * between(0.2, 1), rows - (rows - front) * 0.35], [gapX - flip * between(0.3, 0.8), front + 1.5], [gapX, front], [gapX - flip * 0.3, front - 1.4], [cx + flip * between(-0.8, 0.8), cy + 0.8]].map(q => q.map(r3));
  place.camp = { x: r3(cx), y: r3(cy), rx, ry, way, ...(bank ? { bank } : {}) };
  const wayAt = y => { for (let i = 1; i < way.length; i++) if (y <= way[i - 1][1] && y >= way[i][1]) { const t = (way[i - 1][1] - y) / (way[i - 1][1] - way[i][1]); return way[i - 1][0] + (way[i][0] - way[i - 1][0]) * t; } return cx; };

  const taken = [], put = p => { const q = { ...p, x: r3(p.x), y: r3(p.y), w: r3(p.w), h: r3(p.h) }; P.push(q); return q; };
  const at = (id, kind, draw, label, x, y, w, h, z, more = {}) => ({ id, kind, draw, label, x: x - w / 2, y: y - h / 2, w, h, z, color: "#7a5f40", ...more });
  const inside = p => p.x >= 0.15 && p.y >= 0.15 && p.x + p.w <= cols - 0.15 && p.y + p.h <= rows - 0.15;
  const free = (p, by = 0.15) => inside(p) && !taken.some(q => !(p.kind === "thicket" && q.kind === "thicket") && meets(p, q, by)), lay = (p, by) => (free(p, by) ? (taken.push(p), put(p)) : null);
  /* the first spot of a ring round (x, y) that is free, trying outward */
  const near = (make, x, y, far = 2.5, by = 0.15) => { for (let d = 0; d <= far; d += 0.3) for (let i = 0; i < (d ? 10 : 1); i++) { const a = i * 0.628 + brief.seed, p = lay(make(x + Math.cos(a) * d, y + Math.sin(a) * d), by); if (p) return p; } return null; };

  /* the fire in the middle of the trodden ground, a clear square all round it */
  const lit = brief.fire === "lit" && !left, F = big ? 1.5 : 1.3, fx = cx + between(-1.7, 1.7), fy = cy + between(-0.7, 0.7);
  const fire = lay(at("fire", "campfire", "campfire", lit ? "a campfire burning in a ring of stones" : left ? "a cold, scattered ring of fire stones with old wet ash" : "a cold ring of fire stones with old ash and charred ends in it, no fire", fx, fy, F, F, 0.8, { color: "#6b655c", ...(lit ? { glow: "#ff8a30" } : { lit: false }) }), 0);
  if (!left) put(at("pot", "cookpot", "cookpot", `a battered iron cooking pot standing ${lit ? "at the fire's edge" : "on the cold ash"}`, fx + F * 0.2, fy - F * 0.13, F * 0.4, F * 0.4, 1.5, { on: "fire", color: "#4b4844" }));
  if (lit) g.lights.push({ kind: "hearth", fixture: "fire", x: r3(fx), y: r3(fy), bright: 20, dim: 40, color: "#ff9a4a", why: "the camp's fire" });
  taken.push({ x: fire.x - 0.9, y: fire.y - 0.9, w: F + 1.8, h: F + 1.8 });
  /* the way in stays open */
  for (let y = front - 1.2; y < rows; y += 0.6) taken.push({ x: wayAt(y) - 0.9, y, w: 1.8, h: 0.6 });

  /* the lookout above the bank has a scrambled way down to the camp, its foot kept clear */
  if (bank && brief.watch === "watched") { const x = cx + between(0.2, 1) * (R() < 0.5 ? -1 : 1) * rx * 0.95, i = Math.floor(x), m = l => l[i] + (l[i + 1] - l[i]) * (x - i); place.camp.climb = { x: r3(x), top: r3(m(bank.lip)), foot: r3(m(bank.foot)) }; taken.push({ x: x - 1.1, y: place.camp.climb.foot - 0.6, w: 2.2, h: 2.8 }); }
  /* a narrow lane comes in through each flank, below the shelters, never at the same height */
  const highs = [between(0.28, 0.46), between(0.6, 0.85)], laneAt = s => Math.floor(cy + ry * highs[(s < 0) === (flip < 0) ? 0 : 1]) + 0.5;   /* the middle of a row of squares */
  if (brief.woods) for (const s of [-1, 1]) taken.push({ x: s < 0 ? 0 : cx + rx * 0.72, y: laneAt(s) - 0.55, w: cx - rx * 0.72, h: 1.1, mouth: true });
  /* the shelters, round the back and the sides of the middle, each open toward the fire, with its beds at its mouth */
  const n = S.shelters, spread = big ? 2.5 : 1.7, beds = [], main = brief.means === "grand" ? Math.floor(n / 2) : -1, back = -Math.PI / 2;
  const bed = (x, y, turn, k) => { const id = `bed-${beds.length + 1}`, hide = left ? null : (k * 7 + brief.seed) % 3 === 0 ? 0.2 : null, p = rough ? { id, kind: "straw", draw: "leafbed", label: left ? "a sodden, flattened heap of old leaves" : `a bed of heaped dead leaves${hide ? " with a hide thrown over it" : ""}`, plural: "beds of heaped dead leaves", size: [1.05, 1.5], turn: r3(turn), x: x - 0.5, y: y - 0.6, w: 1, h: 1.2, z: 0.4, color: "#a8813f", ...(hide ? { hide } : {}) }
    : { id, kind: "straw", draw: "bedroll", label: left ? "a rotted, muddy bedroll" : "a bedroll", plural: "bedrolls", size: [0.8, 1.7], turn: r3(turn), x: x - 0.5, y: y - 0.7, w: 1, h: 1.4, z: 0.4, color: BED_CLOTH[k % BED_CLOTH.length] }; beds.push(p); return p; };
  const crowd = rough && n > 3 ? 1 + Math.floor(R() * (n - 2)) : -1, away = rough && n > 3 ? Math.floor(R() * n) : -1, slump = Math.floor(R() * n); for (let i = 0; i < n; i++) { const a = (i === crowd ? 0.3 * (i < n / 2 ? -1 : 1) : 0) + back + (n > 1 ? (i / (n - 1) - 0.5) * 2 * spread * 0.62 : 0) * (big ? 1 : 0.9) + between(-0.17, 0.17), M = i === main, size = rough ? (i === slump ? [between(1.9, 2.2), between(1.45, 1.6)] : [between(2.2, 3.1), between(1.5, 2)]) : M ? [3.6, 4.2] : [2.1, 2.7], far = (rough ? 1.16 : 1.2) + (rough ? between(-0.16, 0.1) : 0);
    let x = cx + Math.cos(a) * rx * far, y = cy + Math.sin(a) * ry * far * (rough ? 1.02 : 1.12); if (bank) y = Math.max(y, bank.foot[Math.max(0, Math.min(cols, Math.round(x)))] + size[1] * 0.5 + 0.15);
    const turn = Math.atan2(cy - y, cx - x) - Math.PI / 2 + (i === away ? between(0.7, 1) * (R() < 0.5 ? -1 : 1) : between(-0.45, 0.45) * (rough ? 1 : 0.5)), box = Math.abs(Math.sin(turn)) > 0.7 ? [size[1], size[0]] : size, fallen = left && (i + brief.seed) % 2 === 0;
    const label = rough ? (fallen ? "a fallen, collapsed lean-to of dead brush" : left ? "a sagging lean-to of dead brush" : "a rough lean-to of cut brush on a few poles") : M ? (left ? "a big canvas tent, slack and torn" : "a big ridge tent of good canvas") : left ? (fallen ? "a fallen tent, its canvas flat and mildewed" : "a small canvas tent, sagging and mildewed") : "a small ridge tent of patched canvas";
    const p = near((u, v) => ({ id: `shelter-${i + 1}`, kind: rough ? "leanto" : "tent", draw: rough ? "leanto" : "tent", label, x: u - box[0] / 2, y: v - box[1] / 2, w: box[0], h: box[1], z: rough ? 4.2 : M ? 8 : 5, plural: rough ? (left ? "sagging, half-fallen lean-tos of dead brush" : "rough lean-tos of cut brush on a few poles, no two alike") : left ? "canvas tents, sagging and mildewed" : "ridge tents of canvas", size: size.map(r3), turn: r3(turn), color: M ? "#d6caa8" : ["#c4b592", "#b8ab8a", "#cbbd9c"][i % 3], ...(left ? { fresh: false } : {}), ...(rough && i === slump ? { slump: true } : {}), ...(rough && i % 2 ? { hide: r3(between(0.3, 0.7)) } : {}), ...(!rough && i % 3 === 1 ? { patched: true } : {}) }), x, y, 4.5, 0.05);
    if (!p) continue; const px = p.x + p.w / 2, py = p.y + p.h / 2, out = size[1] / 2 + (rough ? -0.12 : 0.9), dx = -Math.sin(turn), dy = Math.cos(turn), sx = Math.cos(turn), sy = Math.sin(turn);
    for (const s of rough ? (beds.length + 2 <= S.sleeps ? [-size[0] * 0.23, size[0] * 0.23] : []) : []) { const b = bed(px + dx * out + sx * s, py + dy * out + sy * s, turn + between(-0.2, 0.2), beds.length); taken.push(b); put(b); } }
  /* whoever has no roof lies in the open, near it */
  const want = rough ? S.sleeps : Math.max(1, Math.round(S.sleeps * 0.2));
  for (let i = 0, k = 0; beds.length < want && i < 60; i++) { const a = R() * Math.PI * 2, x = cx + Math.cos(a) * rx * between(0.62, 0.98), y = cy + Math.sin(a) * ry * between(0.62, 0.95), b = bed(x, y, between(-0.8, 0.8), k++); if (free(b, 0.25)) { taken.push(b); put(b); } else beds.pop(); }

  /* (the barrier's own ground is kept before anything is set down) */
  const guarded = brief.watch === "watched" && brief.woods, band = { x: 0, y: front - 1.9, w: cols, h: 2.6 }; if (guarded) taken.push(band);
  /* what they have: in a heap at the back where the leader can watch it, the food by it, the rest to hand */
  const side = R() < 0.5 ? 1 : -1, hx = cx + side * rx * 0.52, hy = cy - ry * 0.34;
  if (!left) {
    if (rough) near((x, y) => at("loot", "lootheap", "lootheap", "a careless heap of carried-off goods: coils of rope, a spade, an axe, a hammer, straps and clay oil jars", x, y, big ? 2.5 : 2.1, big ? 1.9 : 1.6, 1.6, { color: "#7a6242" }), hx, hy, 6);
    near((x, y) => at("sacks", "sack", "sacks", "three part-full grain sacks", x, y, 1.4, 1.3, 1.8, { count: 3, color: "#b49b6c" }), hx + side * 1.9, hy + 0.4, 6.5);
    near((x, y) => at("skins", "skins", "skins", "four full leather water skins with stoppers and straps, lying in a huddle", x, y, 1.5, 0.9, 1, { color: "#6d4a30" }), cx - side * rx * 0.55, cy + ry * 0.55, 6.5);
    near((x, y) => at("firewood", "brushpile", "brushpile", "a pile of gathered dead branches", x, y, 1.5, 1.1, 1.6), cx + flip * 2.9, cy + ry * 0.62, 6.5);
    if (big) near((x, y) => at("torches", "torches", "torches", "three unlit torches with charred rag heads, lying together", x, y, 1.3, 0.75, 0.4), hx - side * 1.9, hy - 0.4, 6);
    if (rough && brief.watch === "watched") { near((x, y) => at("stakes", "stakes", "stakes", "a tied bundle of fresh-cut poles", x, y, 1.6, 0.75, 0.8), cx - side * 2.6, cy + ry * 0.8, 6.5); near((x, y) => at("bark", "barkslab", "barkslab", "a slab of dark bark with a rough map scratched pale into it", x, y, 0.75, 0.55, 0.3), hx - side * 0.4, hy + 1.4, 6.5); }
    if (!rough) near((x, y) => at("stores", "packs", "packs", "a stack of bundled travelling stores", x, y, 2, 1, 1.8), hx, hy, 6);
    if (!rough) near((x, y) => at("packs", "packs", "packs", "travellers' packs set down together", x, y, 1.6, 0.8, 1.6), cx - side * rx * 0.5, cy - ry * 0.4, 6.5);
  }

  /* the flanks: brambles in a thick band on both sides, one narrow lane through each */
  const season = place.yard.season ?? null, leaf = { winter: 0.14, snow: 0.05, spring: 0.1, summer: 1, autumn: 0.5 }[season] ?? 0.7, lanes = [];
  if (guarded) taken.splice(taken.indexOf(band), 1); if (brief.woods) for (const s of [-1, 1]) { const edge = cx + s * (rx + (big ? 4.4 : 3)), lane = laneAt(s), y0 = bank ? bank.foot[Math.max(0, Math.min(cols, Math.round(edge)))] + 0.4 : cy - ry - 0.5, y1 = front + (big ? 1.6 : 0.6); let k = 0;
    lanes.push({ x: s < 0 ? 0 : Math.floor(edge - 1.5), y: Math.floor(lane), w: Math.ceil(cols / 2 - rx - 1.5), h: 1, edge: r3(edge), side: s < 0 ? "west" : "east" }); taken.push({ x: Math.min(edge - 2.4, edge + 2.4) - 4, y: lane - 0.8, w: 12, h: 1.6, lane: true });
    /* built out from the lane, up to the bank and down past the barrier, so the lane is the only way through */
    for (const dir of [-1, 1]) for (let y = lane + 0.1 + dir * 0.55; dir < 0 ? y > y0 : y < y1;) { const h = between(1.8, 2.4); y += dir * h / 2; const wander = Math.sin(y * 0.55 + brief.seed + s) * 0.75; for (const out of [0, 2.1, 4.2]) { if (out > 3 && R() < 0.5) continue; const w = between(2.1, 3.5), x = edge + s * (out + wander + between(-0.45, 0.45)), v = between(-0.35, 0.35), b = { x: x - w / 2, y: y - h / 2, w, h }; if (P.some(q => (q.kind === "leanto" || q.kind === "tent") && meets(q, b, 0.7))) continue; lay({ id: `bramble-${s < 0 ? "w" : "e"}${++k}`, kind: "thicket", draw: "thicket", label: "a dense mound of thorny brambles", plural: "dense mounds of thorny brambles", x: x - w / 2, y: y - h / 2 + (Math.abs(y - lane) > 2 ? v : 0), w, h, z: 4, leaf, color: "#5f5a36" }, -0.3); } y += dir * h * 0.3; } }
  for (const t of taken) if (t.lane) { t.y += 0.3; t.h = 1; }

  /* what bars the way: cut thorn dragged across the front, open where the way comes in, each end run into the brambles */
  if (guarded) { const gap = wayAt(front), reach = rx + (big ? 3.4 : 2.2); let k = 0; for (const s of [-1, 1]) for (let x = 1.15; x < cols; x += 2.2) { const w = 2.3, px = gap + s * (x + w / 2), py = front + 0.1 - Math.min(1.2, ((px - cx) / reach) ** 2 * 1.5) + Math.sin(px * 0.42 + brief.seed) * 0.5, turn = r3(Math.cos(px * 0.42 + brief.seed) * 0.21 - (Math.abs(px - cx) < reach * 0.9 ? (px - cx) / reach ** 2 * 3 : 0)), p = { id: `thorn-${++k}`, kind: "thornline", draw: "thornline", label: "a low barrier of cut thorn branches", plural: "lengths of a low barrier of cut thorn branches", size: [w, 0.84], turn, x: px - w / 2, y: py - 0.42, w, h: 0.84, z: 2.5, color: "#6b4f35" }, end = P.some(q => q.kind === "thicket" && meets(p, q, -0.7)); if (!inside(p)) break; taken.push(p); put(p); if (end) break; } }


  /* the lookouts' trees: two before the camp, wide apart, and one behind it, above */
  const kinds = woodOf(land), trunkOf = () => { const v = R(); return v < 0.5 ? between(0.45, 0.8) : v < 0.86 ? between(0.8, 1.3) : between(1.2, 1.45); };
  const bare = ["winter", "snow"].includes(season), tree = (x, y, sp, trunk, D, more = {}) => { const evergreen = EVER.has(sp), dead = !!more.dead, spring = season === "spring", b = !evergreen && (bare || spring || dead); return { id: `tree-${P.filter(q => q.kind === "tree").length + 1}`, kind: "tree", draw: "tree", label: dead ? `a dead ${sp} tree, bare and grey` : `${/^[aeiou]/.test(sp) ? "an" : "a"} ${sp} tree${b ? (spring ? ", its branches bare, just in bud" : ", bare for the winter") : ""}`, species: sp, trunk: r3(trunk), evergreen, dead, bare: b, x: x - D / 2, y: y - D / 2, w: D, h: D, z: 30, color: LEAF[sp] ?? "#56642f", ...more }; };
  const trunks = [], stands = (x, y, gap) => { const t = { x: x - 0.45, y: y - 0.45, w: 0.9, h: 0.9 }; return x > 0.7 && y > 0.7 && x < cols - 0.7 && y < rows - 0.7 && !trunks.some(q => Math.hypot(q[0] - x, q[1] - y) < gap) && !taken.some(q => meets(t, q, 0.1)) && !(bank && bankAt(bank, x, y) > -0.16 && bankAt(bank, x, y) < 1.12); };
  /* (its crown stays on the map, and an evergreen's or a leafy one's off the trodden middle, or nobody would see the camp) */
  const barrier = P.filter(p => p.kind === "thornline"), roofs = P.filter(p => p.kind === "tent" || p.kind === "leanto"), off = (p, x, y) => Math.hypot(Math.max(p.x - x, 0, x - p.x - p.w), Math.max(p.y - y, 0, y - p.y - p.h));
  const plant = (x, y, sp, trunk, more) => { if (barrier.some(p => off(p, x, y) < (more?.lookout ? 1.2 : 2))) return null; const airy = !EVER.has(sp) && (bare || season === "spring"), room = 2 * Math.min(x, y, cols - x, rows - y) - 0.2, D = Math.min(room, (airy ? 3 : 2.1) + trunk * (airy ? 2.1 : 1.2)); if (D < 2 || roofs.some(p => off(p, x, y) < (more?.lookout && airy ? 1 : D * (airy ? 0.28 : 0.45)))) return null; trunk = Math.min(trunk, Math.max(0.4, airy ? (D - 2) / 2.1 : (D - 1.4) / 1.2)); if (!airy && Math.hypot((x - cx) / (rx + D * 0.55), (y - cy) / (ry + D * 0.55)) < 1) return null; trunks.push([x, y]); return put(tree(r3(x), r3(y), sp, trunk, r3(D), more)); };
  const strong = kinds.find(k => !EVER.has(k[0]))?.[0] ?? kinds[0][0];
  if (brief.watch === "watched") { const posts = [[cx - rx * between(0.8, 1.35), front + between(1.7, 3.6), "front left"], [cx + rx * between(0.8, 1.35), front + between(1.7, 3.6), "front right"], [place.camp.climb ? place.camp.climb.x + between(1.5, 2.3) * (R() < 0.5 ? -1 : 1) : cx + between(-3, 3), bank ? place.camp.climb.top - 1.7 : cy - ry - 3, bank ? "behind, above the bank" : "behind"]];
    for (const [x0, y0, where] of posts) for (let d = 0, done = false; d < 6 && !done; d += 0.4) for (let i = 0; i < 8 && !done; i++) { const x = x0 + Math.cos(i * 0.785) * d, y = y0 + Math.sin(i * 0.785) * d * 0.6; if (!stands(x, y, 2) || (where.startsWith("front") ? y < front + 0.8 : y > cy - ry - 0.8 || y < 1.9)) continue; done = !!plant(x, y, strong, between(2, 2.3), { lookout: where, label: `a stout ${strong} tree with a lookout's perch of lashed poles in its fork and a knotted rope hanging down it` }); } }
  /* the wood, thicker behind and to the sides than before the camp */
  if (brief.woods) { const m = cols * rows, tries = m * 1.6; for (let i = 0; i < tries; i++) { const x = between(0.8, cols - 0.8), y = between(0.8, rows - 0.8), e = Math.hypot((x - cx) / (rx + 1.6), (y - cy) / (ry + 1.8)); if (e < 1.12) continue; const gap = y < cy - ry ? 2.7 : y > front ? 3.5 : 3; if (!stands(x, y, gap + (R() < 0.25 ? 1 : 0))) continue; const dead = R() < 0.06; plant(x, y, pickOf(kinds, R()), dead ? between(0.6, 1.1) : trunkOf(), dead ? { dead } : {}); } }
  else for (let i = 0; i < 4; i++) for (let t = 0; t < 20; t++) { const x = between(1.5, cols - 1.5), y = between(1.5, rows - 1.5); if (Math.hypot((x - cx) / (rx + 3), (y - cy) / (ry + 3)) < 1.2 || !stands(x, y, 6)) continue; if (plant(x, y, pickOf(kinds, R()), between(0.7, 1.4))) break; }
  for (const t of trunks) taken.push({ x: t[0] - 0.4, y: t[1] - 0.4, w: 0.8, h: 0.8 });

  if (!left) { place.camp.posts = P.filter(p => p.lookout).map(p => [r3(p.x + p.w / 2), r3(p.y + p.h / 2)]); const bend = (x, y, x1, y1, w) => Array.from({ length: 7 }, (_, i) => [r3(x + (x1 - x) * i / 6 + (Math.abs(y1 - y) > Math.abs(x1 - x) ? Math.sin(i * 1.7 + brief.seed) * w : 0)), r3(y + (y1 - y) * i / 6 + (Math.abs(y1 - y) > Math.abs(x1 - x) ? 0 : Math.sin(i * 1.7 + brief.seed) * w))]);
    place.camp.lanes = brief.woods ? lanes.flatMap(l => { const s = l.side === "west" ? -1 : 1, y = l.y + 0.5, e = cx + s * (rx + (big ? 4.4 : 3)); return [bend(cx + s * (cols / 2 + 1.5), y + between(-1.2, 1.2), e, y, 0.3), bend(e, y, cx + s * rx * 0.6, cy + (y - cy) * 0.7, 0.28)]; }) : [];
    if (brief.woods) for (const p of P.filter(q => q.lookout?.startsWith("front"))) place.camp.lanes.push(bend(gapX, front + 1.2, p.x + p.w / 2, p.y + p.h / 2, 0.3)); if (place.camp.climb) place.camp.lanes.push(bend(place.camp.climb.x, place.camp.climb.foot, cx + (place.camp.climb.x - cx) * 0.5, cy - ry * 0.4, 0.3)); }
  /* things to creep behind: fallen trunks, stones and low bushes, the most of them before the camp */
  const logs = brief.woods ? (big ? 3 : 1) : 0, scatter = (make, k, y0, y1) => { for (let i = 0, t = 0; i < k && t < 200; t++) { const x = between(1.8, cols - 1.8), y = between(y0, y1); if (Math.hypot((x - cx) / (rx + 1), (y - cy) / (ry + 1)) < 1.15 || (bank && bankAt(bank, x, y) > -0.3 && bankAt(bank, x, y) < 1.05)) continue; if (lay(make(x, y, i), 0.35)) i++; } };
  scatter((x, y, i) => { const L = between(2.8, 4.2), up = i % 3 === 2, turn = (up ? Math.PI / 2 : 0) + between(-0.2, 0.2); return { id: `log-${i + 1}`, kind: "log", draw: "log", label: "a fallen, mossy tree trunk", plural: "fallen, mossy tree trunks", size: [r3(L), 0.8], turn: r3(turn), x: x - (up ? 0.45 : L / 2), y: y - (up ? L / 2 : 0.45), w: up ? 0.9 : L, h: up ? L : 0.9, z: 2.5, color: "#7c6347" }; }, logs, front + 1.6, rows - 1);
  scatter((x, y, i) => { const w = between(0.9, 1.7), h = w * between(0.75, 1); return { id: `stone-${i + 1}`, kind: "boulder", draw: "boulder", label: "a grey boulder", plural: "grey boulders", x: x - w / 2, y: y - h / 2, w, h, z: 2.6, color: "#837e73" }; }, big ? 5 : 3, bank ? cy : 1, rows - 1);
  scatter((x, y, i) => { const w = between(1, 1.6), h = w * between(0.8, 1); return { id: `bush-${i + 1}`, kind: "shrub", draw: "bush", label: "a low, twiggy bush", plural: "low, twiggy bushes", x: x - w / 2, y: y - h / 2, w, h, z: 2.5, leaf: leaf * 0.9, color: "#6b6a3e" }; }, big ? 9 : 4, 1, rows - 1);

  /* the loose slope: slow going, twice over */
  if (bank) { const steep = []; for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const d = bankAt(bank, x + 0.5, y + 0.5); if (d > 0 && d < 1) steep.push([x, y]); } g.steep = steep; }
  if (brief.watch === "watched") { const lay2 = pick => (place.traps = trapsOf({ brief, cx, cy, rx, ry, front, rows, cols, wayAt, lanes, bank, flip, floor: g }, pick));
    /* the barrier's two ends may not lie on one row: the narrowest line that does shut the gap */
    const shutGap = () => { for (let k = 0; k < 6; k++) { lay2(k); const line = freeLine(place); if (!line?.some(q => { const [x, y] = q.split(",").map(Number); return Math.abs(y - front) < 1.5 && Math.abs(x + 0.5 - wayAt(y + 0.5)) < 4.5; })) { /* and no longer than it must be */ const t = place.traps[0]; for (const left of [true, false]) while (!line && t.w > 2) { const was = { ...t }; if (left) t.x++; t.w--; if (freeLine(place)) { Object.assign(t, was); break; } } return; } } lay2(0); }; if (bank && brief.woods) shutGap(); else lay2(0);
    /* a bank behind and brambles on both flanks: nobody walks in past every trap. A hole left between two mounds, or between the last one and the bank or the barrier, gets a mound of its own */
    if (bank && brief.woods) for (let k = 1; k <= 8; k++) { const line = freeLine(place); if (!line) break; const shut = closedSquares(g, place), open = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && !shut.has(`${x},${y}`) && !g.steep.some(q => q[0] === x && q[1] === y), run = (x, y, dx, dy) => { let n = 1; for (const d of [-1, 1]) for (let i = 1; open(x + d * i * dx, y + d * i * dy); i++) n++; return n; };
      const spots = line.map(q => q.split(",").map(Number)).filter(([x, y]) => (y > front - 2.2 || Math.hypot((x + 0.5 - cx) / (rx + 0.8), (y + 0.5 - cy) / (ry + 0.8)) > 1) && !lanes.some(l => Math.abs(y - l.y) <= 1 && (l.side === "west") === (x < cx)) && Math.abs(x + 0.5 - wayAt(y + 0.5)) > 1.6 && !P.some(q => ["leanto", "tent"].includes(q.kind) && meets(q, { x: x - 0.3, y: y - 0.3, w: 1.6, h: 1.6 }, 0.2)))
        .map(([x, y]) => ({ x, y, n: Math.min(run(x, y, 1, 0), run(x, y, 0, 1)) })).sort((a, b) => a.n - b.n), at = spots[0]; if (!at) break;
      put({ id: `bramble-f${k}`, kind: "thicket", draw: "thicket", label: "a dense mound of thorny brambles", plural: "dense mounds of thorny brambles", x: Math.max(0, Math.min(cols - 2.2, at.x - 0.6)), y: Math.max(0, Math.min(rows - 2.2, at.y - 0.6)), w: 2.2, h: 2.2, z: 4, leaf, color: "#5f5a36" }); shutGap(); } }
  zonesOf(place, { cx, cy, rx, ry, front, bank, lanes });
  return place;
}
const pickOf = (list, v) => { let n = v * list.reduce((m, q) => m + q[1], 0); for (const [k, w] of list) if ((n -= w) <= 0) return k; return list[0][0]; };
/* the kinds of tree of a wood, with how common each is */
function woodOf(land) {
  const by = Object.entries(land?.species ?? {}).filter(([k, v]) => LEAF[k] && v > 0).sort((a, b) => b[1] - a[1]); if (by.length) return by;
  const n = {}; for (const t of land?.trees ?? []) if (!t.dead && LEAF[t.species]) n[t.species] = (n[t.species] ?? 0) + 1; const own = Object.entries(n).sort((a, b) => b[1] - a[1]); return own.length ? own : MIX;
}

/** The squares of a camp that brambles or the barrier close, as "x,y": what is left between them is a way in. */
export const closedSquares = (floor, { cols, rows }) => new Set(slowRects({ ...floor, pieces: floor.pieces.filter(p => p.kind === "thicket" || p.kind === "thornline") }, { cols, rows }).flatMap(r => Array.from({ length: r.w * r.h }, (_, i) => `${r.x + i % r.w},${r.y + Math.floor(i / r.w)}`)));
/** A line of squares from the edge of the map to the camp's middle that meets no brambles, no barrier, no slope and no trap, corner to corner allowed, or null: the way a
    party would find past every trap. */
export function freeLine(place) {
  const f = place.floors[0], C = place.camp, { cols, rows } = place, no = closedSquares(f, place), from = new Map(), Q = []; for (const q of f.steep ?? []) no.add(q.join());
  for (const t of place.traps ?? []) for (let y = t.y; y < t.y + t.h; y++) for (let x = t.x; x < t.x + t.w; x++) no.add(`${x},${y}`);
  const go = (x, y, by) => { const k = `${x},${y}`; if (x < 0 || y < 0 || x >= cols || y >= rows || no.has(k) || from.has(k)) return; from.set(k, by); Q.push([x, y]); };
  for (let y = 0; y < rows; y++) { go(0, y, null); go(cols - 1, y, null); } for (let x = 0; x < cols; x++) go(x, rows - 1, null);
  for (let i = 0; i < Q.length; i++) { const [x, y] = Q[i]; if (Math.hypot(x + 0.5 - C.x, y + 0.5 - C.y) < 2) { const line = []; for (let k = `${x},${y}`; k; k = from.get(k)) line.push(k); return line.reverse(); } for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) go(x + a, y + b, `${x},${y}`); }
  return null;
}
/** The traps of a watched camp, as squares and words for the GM alone. Every way in is closed from thorns to thorns: the gap in the barrier by a trip-line with
    a pit behind it, each side lane by a rattle, a snag and one worse thing. The lanes are left open on purpose, as bait. A camp with a bank has the newest on top of it. */
function trapsOf({ brief, cx, cy, rx, front, rows, cols, wayAt, lanes, bank, flip, floor }, pick = 0) {
  const out = [], sq = (x, y, w, h) => ({ x: Math.max(0, Math.floor(x)), y: Math.max(0, Math.min(rows - 1, Math.floor(y))), w, h }), big = brief.size !== "small", trip = Math.min(rows - 3, front + (rows - front) * 0.36);
  const add = (kind, label, does, box) => out.push({ id: `trap-${out.length + 1}`, kind, label, does, ...box });
  const shut = closedSquares(floor, { cols, rows }), steep = new Set((floor.steep ?? []).map(q => q.join())), open = (x, y) => x >= 0 && y >= 0 && x < cols && y < rows && !shut.has(`${x},${y}`) && !steep.has(`${x},${y}`);
  /* the open squares in one line through (x, y), from what closes it on one side to what closes it on the other */
  const span = (x, y, dx, dy) => { if (!open(x, y)) return null; let a = 0, b = 0; while (open(x - (a + 1) * dx, y - (a + 1) * dy)) a++; while (open(x + (b + 1) * dx, y + (b + 1) * dy)) b++; return { x: x - a * dx, y: y - a * dy, w: dx ? a + b + 1 : 1, h: dy ? a + b + 1 : 1 }; };
  /* the gap: its narrowest line, shut from one end of the barrier to the other, and the pit a step behind it */
  const gaps = []; if (brief.woods) for (let y = Math.floor(front) + 3; y >= Math.floor(front) - 2; y--) { const g = span(Math.floor(wayAt(y + 0.5)), y, 1, 0); if (g && g.w <= 9) gaps.push(g); } gaps.sort((a, b) => a.w - b.w); const gap = gaps[pick] ?? null;
  const clear = b => (gap && meets(gap, b) ? { ...b, y: Math.min(rows - 1, gap.y + 2) } : b);   /* a string of its own, not one laid on the trip-line */
  add("tripline", "a trip-line across the way in", "falls prone, and whoever trips it is heard", gap ?? sq(wayAt(trip) - 2, trip, 4, 1));
  add("rattle", "a string of bones and scrap", "rattles: the whole camp is warned", clear(sq(cx - flip * (rx * 0.72) - 2, front + 1.7, 4, 1)));
  if (big) add("rattle", "a warning string low in the brush", "shakes a rattle by the shelters: the camp is warned", clear(sq(cx + flip * (rx * 0.98) - 1, front + 1.2, 4, 1)));
  add("stakes", "a covered pit of sharpened stakes", "a fall onto the points", gap ? { x: Math.floor(wayAt(gap.y - 0.5)), y: gap.y - 1, w: 1, h: 1 } : sq(wayAt(front + 0.9) - 0.5 + flip, front + 0.9, 1, 1));
  for (const l of lanes) { const s = l.side === "west" ? -1 : 1, edge = l.edge, at = x => { for (const y of [l.y, l.y - 1, l.y + 1]) { const q = span(x, y, 0, 1); if (q && q.h <= 5) return q; } return null; };
    /* the snag where the lane is narrowest, so that a string can hang a step before it and the last thing wait a step behind */
    let best = null; for (let k = -1; k <= 4; k++) { const x = Math.floor(edge + s * k), q = at(x), before = at(x + s), after = at(x - s); if (q && (!best || q.h + (before?.h ?? 6) < best.q.h + (best.before?.h ?? 6))) best = { q, before, after, x }; }
    const q = best?.q ?? { x: Math.max(0, Math.min(cols - 1, Math.floor(edge))), y: l.y, w: 1, h: 1 }, side = `${l.side}ern lane`, a = best?.after, y0 = a ? Math.max(a.y, q.y) : q.y, y1 = a ? Math.min(a.y + a.h, q.y + q.h) : q.y + q.h, worst = { x: q.x - s, y: y1 > y0 ? y0 : q.y, w: 1, h: y1 > y0 ? y1 - y0 : q.h };
    add("rattle", `a rattle string across the ${side}`, "rattles: the whole camp is warned", best?.before ?? { ...q, x: q.x + s });
    add("snag", `a thorn snag across the ${side}`, "catches and holds, and cuts whoever pulls free", q);
    if (s < 0) add("stakes", `a covered stake pit just past the snag in the ${side}`, "a fall onto the points", worst); else add("deadfall", `a log hung over the snag in the ${side}`, "swings down at whoever stops to pull free", worst); }
  if (bank) { const lip = x => bank.lip[Math.max(0, Math.min(cols, Math.round(x)))]; add("deadfall", "a new-set deadfall log above the bank", "a log swings down out of the branches", sq(cx - flip * 4.6, lip(cx - flip * 4.6) - 1.9, 2, 1)); add("loose", "a stretch of the lip dug loose", "the edge gives way: a slide to the bottom, and the noise of it", sq(cx + flip * 3.2, lip(cx + flip * 3.2) - 0.7, 3, 1)); }
  return out;
}
/** The parts of a camp's ground by name, as boxes of whole squares, smallest first: what stands for rooms to the fight read and to whoever places creatures. */
function zonesOf(place, { cx, cy, rx, ry, front, bank, lanes }) {
  const { cols, rows } = place, z = place.floors[0].zones, box = (id, name, x0, y0, x1, y1) => { const x = Math.max(0, Math.floor(x0)), y = Math.max(0, Math.floor(y0)); z.push({ id, name, x, y, w: Math.min(cols, Math.ceil(x1)) - x, h: Math.min(rows, Math.ceil(y1)) - y }); };
  const foot = bank ? Math.round(bank.foot[Math.round(cx)]) : 0, lip = bank ? Math.floor(bank.lip[Math.round(cx)]) : 0;
  box("middle", "the middle of the camp", cx - rx - 1, Math.max(foot, cy - ry - 1.4), cx + rx + 1, front);
  if (bank) { box("top", "the top of the bank", 0, 0, cols, lip); box("slope", "the loose slope", 0, lip, cols, foot); }
  if (lanes.length) { box("westside", bank || place.brief.woods ? "the brambles on the west side" : "the west side", 0, foot, cx - rx - 1, front); box("eastside", bank || place.brief.woods ? "the brambles on the east side" : "the east side", cx + rx + 1, foot, cols, front); }
}

/* ---------- what the rest of the module asks ---------- */
/** What is wrong with a camp, in plain words. */
export function campProblems(place) {
  const g = place.floors[0], bad = [], C = place.camp;
  for (const p of g.pieces) if (p.x < -0.01 || p.y < -0.01 || p.x + p.w > place.cols + 0.01 || p.y + p.h > place.rows + 0.01) bad.push(`${p.label} (${p.id}) runs off the map.`);
  for (const l of g.lights) if (!g.pieces.some(p => p.id === l.fixture)) bad.push(`A ${l.kind} light at ${l.x},${l.y} has no fixture piece.`);
  const solid = g.pieces.filter(p => !p.on && p.kind !== "tree" && fightOf(p).role); for (const [i, a] of solid.entries()) for (const b of solid.slice(i + 1)) if (a.kind !== "thicket" && b.kind !== "thicket" && meets(a, b, -0.12)) bad.push(`${a.label} (${a.id}) and ${b.label} (${b.id}) stand on each other.`);
  if (C && !g.pieces.some(p => p.kind === "campfire")) bad.push("The camp has no fire ring.");
  return bad;
}

const COUNT = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"], count = n => COUNT[n] ?? String(n);
/* the painter's words for a wood's or a field's floor in each season */
const SEASONS = { snow: "Deep winter: a thin, broken cover of snow with brown leaves showing through, trodden to mud in the middle of the camp.", winter: "Winter: no green on the broadleaved trees, brown wet leaves, a little moss.", spring: "Early spring: the broadleaved trees are still bare, just in bud; last year's brown leaves lie everywhere, with moss and a few thin tufts of new grass.", summer: "Summer: trees and brambles in full leaf, moss and green plants among the old leaves.", autumn: "Autumn: leaves turning and falling, orange and brown on the ground." };
/** The words a painter gets for a camp: what the photograph shows, each thing where it lies. A watched camp's traps are left out on purpose. */
export function campPrompt(place, floor, { pad }) {
  const g = floor, at = p => `${Math.round(100 * (pad.ox + p.x + p.w / 2) / pad.cols)}% across, ${Math.round(100 * (pad.oy + p.y + p.h / 2) / pad.rows)}% down`, by = new Map(), left = place.lived === false, rough = place.brief.means === "humble", C = place.camp, woods = place.brief.woods, season = SEASONS[place.yard.season] ?? null;
  for (const p of g.pieces) { if (["tree", "thicket", "shrub"].includes(p.kind)) continue; const k = p.plural ?? p.label; if (!by.has(k)) by.set(k, []); by.get(k).push(p); }
  const things = [...by].map(([k, l]) => (l.length === 1 ? `${l[0].label} (${at(l[0])})` : `${count(l.length)} ${k} (${l.map(at).join("; ")})`)).map(s => s.replace(" on the cold ash", " on the cold ash in that ring"));
  const posts = g.pieces.filter(p => p.lookout), trees = g.pieces.filter(p => p.kind === "tree"), bare = trees.filter(p => p.bare && !p.dead).length, dead = trees.filter(p => p.dead).length, ever = trees.filter(p => p.evergreen && !p.dead).length, leafy = trees.length - bare - dead - ever, some = (n, one, many) => ` ${count(n)[0].toUpperCase()}${count(n).slice(1)} ${n > 1 ? many : one}`;
  return [
    `The picture is a soft, blurred plan of a ${place.kind}${woods ? " hidden in a wild wood" : " in open country"}. Paint the real place it stands for: a finished, richly painted, realistic fantasy battle map by a master painter, seen straight from above with no perspective and no tilt.`,
    /* 0.21.1: sent sharp, and told to repaint a render, Google handed a camp's drawing back almost as it was; out of focus, it paints (camp.md) */
    `The plan decides where things are, never how they look. Every tree trunk, shelter, bed, stone, log and thicket, and the edges of every kind of ground, stay exactly where the plan shows them, at the same size. The plan is out of focus on purpose: paint every surface sharp, fresh and full of fine natural detail. The ground is real and uneven, layer on layer, light and dark in soft broad patches.${C.bank ? " The bank is real crumbling earth with depth, gullies and shadow." : ""}${bare || dead ? " Bare trees are real wood with rough bark, thick limbs tapering into fine twigs, and soft shadows on the ground." : ""}${leafy || ever ? " Crowns are deep, layered foliage, dark at the rim and lit in the middle." : ""}${g.pieces.some(p => p.kind === "thicket") ? " Brambles are a deep, dark, tangled mass." : ""} ${rough ? "The lean-tos' roofs are real branches, bark and dead bracken, heavy, with deep shadow under them." : "The tents are real heavy canvas, creased and sagging, with shadow under them."}`,
    `The place: ${rough ? "a mean, hurried hiding place, thrown together in a few days" : "a travellers' camp"}${left ? ", empty for weeks and falling in" : ""}. In its middle the ground is trodden to bare, scuffed brown earth, its edges ragged and fading into ${woods ? "the leaf litter" : "the grass"}${C.way ? `; a faint trodden way leads out of it to the bottom edge` : ""}.`,
    ...(C.bank ? [`Across the whole top of the picture runs a steep bank of loose bare earth, exactly where the plan shows it: ${woods ? "the wood's floor" : "the grass"} goes on along its top, ends at a ragged, crumbling lip with torn roots hanging out of it, and below the lip the loose brown dirt slides steeply down toward the camp, streaked with rills, with clods and stones rolled to its foot. It must read at a glance as a slope that drops toward the bottom of the picture: dark just under the lip, paler where the dirt has spread out at the foot.${C.climb ? ` One scrambled way goes up it, toe-holes kicked in the dirt and a knotted rope hanging down the slope, ${Math.round(100 * (pad.ox + C.climb.x) / pad.cols)}% across.` : ""}`] : []),
    `The ground everywhere else: ${place.yard.groundWords ?? (woods ? "a woodland floor: deep leaf litter and moss, with twigs and a little thin grass" : "rough meadow grass")}.${season ? ` ${season}` : ""}`,
    ...(trees.length ? [`Trees, seen from straight above: ${count(trees.length)}, each trunk where the plan shows it.${bare ? ` The broadleaved ones are bare: from above each is a round trunk with grey-brown branches spreading out from it like spokes, forking finer and finer, with the ground plainly visible between the branches and their thin shadows on it.` : ""}${leafy ? " The broadleaved ones in leaf are round, full crowns that hide their trunks." : ""}${dead ? `${some(dead, "is", "are")} dead: grey, with a few bare broken limbs.` : ""}${ever ? `${some(ever, "is", "are")} evergreen: a dense dark green crown of needled boughs.` : ""}${posts.length ? ` ${count(posts.length)[0].toUpperCase()}${count(posts.length).slice(1)} ${posts.length > 1 ? "are lookouts' trees" : "is a lookout's tree"} (${posts.map(at).join("; ")}): a small rough platform of lashed poles built round the trunk${posts[0].bare ? ", with the living tree's thick limbs rising past it and spreading wide over and around it" : " in a gap cut through its crown"}, a knotted rope hanging from it to the ground.` : ""}`] : []),
    ...(g.pieces.some(p => p.kind === "thicket") ? [`At the left and right sides stand thick masses of living, thorny brambles, tangled arching canes, dense and hard to push through${["spring", "winter", "snow"].includes(place.yard.season) ? ", grey-brown and nearly leafless" : ""}, with one narrow trodden gap through each. Low twiggy bushes stand here and there.`] : []),
    `The things of the camp, each once, where the plan shows it: ${things.join("; ")}.`,
    ...(rough ? [`Each lean-to is a low, crooked, sloping roof of dead brown boughs, sticks and slabs of bark thrown over a few poles, open and dark on the side toward the fire ring; no green leaves on it, no cloth, no neat thatch, no planks${g.pieces.some(p => p.kind === "leanto" && p.hide) ? "; an old brown hide is thrown over one or two" : ""}. Each bed is only a heap of dry brown leaves pressed into a hollow, half under the roof's edge.`] : ["Each tent is a plain canvas ridge tent: two sloping sides meeting at a ridge line, one side lighter than the other, guy ropes and pegs."]),
    ...(place.brief.fire === "cold" || left ? ["No fire burns and there is no smoke, no flame and no glow anywhere: the fire ring is cold grey ash."] : ["The one fire is small, with no wide pool of light painted round it."]),
    `There are no people, creatures or animals, no buildings, no walls, ${g.pieces.some(p => p.kind === "thornline") ? "no fence but the thorn barrier" : "no fences"}, no roads, no water. Bare ground stays bare: add nothing large. Small signs of use are welcome on the trodden ground: scuffs, a gnawed bone, scraps of rind, trampled leaves.`,
    "Light: soft, even daylight from above, a little from the upper left; every shadow short and soft, falling to the lower right.",
    "Style: rich painted textures; edges are made by colour and shadow, as in a gouache or oil painting, with no drawn lines and no black ink outlines. No grid lines, no text, no labels, no border, no frame."
  ].join("\n");
}

/** A camp's fight read, in the shape a building's has (fightread.mjs): its named parts stand for rooms, all open to each other. */
export function campRead(place) {
  const g = place.floors[0], lit = g.pieces.find(p => p.kind === "campfire" && p.lit !== false), slow = new Set((g.steep ?? []).map(([x, y]) => y * place.cols + x)), solid = new Set();
  for (const p of g.pieces) { const f = fightOf(p); if (!f.role || p.on || (f.role === "block" && !f.moves)) continue; const s = f.shape; for (let y = Math.floor(s.y); y < s.y + s.h; y++) for (let x = Math.floor(s.x); x < s.x + s.w; x++) if (x + 0.5 > s.x && x + 0.5 < s.x + s.w && y + 0.5 > s.y && y + 0.5 < s.y + s.h) (f.moves ? solid : slow).add(y * place.cols + x); }
  const has = (z, p) => p.x + p.w / 2 >= z.x && p.x + p.w / 2 < z.x + z.w && p.y + p.h / 2 >= z.y && p.y + p.h / 2 < z.y + z.h, own = p => g.zones.find(z => has(z, p)) ?? null, day = n => ({ word: "bright", bright: n, dim: 0, dark: 0 });
  const things = z => { const here = g.pieces.filter(p => !p.on && own(p) === z), tall = here.filter(p => fightOf(p).role === "block" && fightOf(p).cover === "standard"), low = here.filter(p => fightOf(p).role === "slow" && fightOf(p).cover === "standard").length, name = z?.id === "slope";
    return { hazards: [...(lit && has(z ?? { x: 0, y: 0, w: 0, h: 0 }, lit) ? [{ kind: "fire", id: lit.id, piece: "campfire", what: lit.label, basis: "ruling" }] : []), ...(name ? [{ kind: "fall", what: "the bank's crumbling lip", feet: place.camp.bank.feet, basis: "ruling" }] : [])], handy: [], hold: z?.id === "top" ? [{ what: "the lip of the bank", at: [place.camp.x, place.camp.bank.lip[Math.round(place.camp.x)] - 0.5] }] : [], cover: { tall: tall.length ? [{ kind: "tree", count: tall.length, what: "a thick trunk" }] : [], low } }; };
  const near = z => { const n = { bright: 0, dim: 0, dark: 0 }; for (let y = z.y; y < z.y + z.h; y++) for (let x = z.x; x < z.x + z.w; x++) { if (solid.has(y * place.cols + x)) continue; const d = lit ? Math.hypot(x + 0.5 - lit.x - lit.w / 2, y + 0.5 - lit.y - lit.h / 2) : 99; n[d <= 4 ? "bright" : d <= 8 ? "dim" : "dark"]++; } const on = ["bright", "dim", "dark"].filter(k => n[k]); return { word: on.length > 1 ? on.map(k => `part ${k}`).join(", ") : on[0] ?? "dark", ...n }; };
  const light = (n, z = null) => ({ day: day(n), evening: lit && z ? near(z) : { word: "dark", bright: 0, dim: 0, dark: n }, night: { word: "dark", bright: 0, dim: 0, dark: n } });
  const rooms = g.zones.map(z => { let squares = 0, clear = 0; for (let y = z.y; y < z.y + z.h; y++) for (let x = z.x; x < z.x + z.w; x++) { const k = y * place.cols + x; if (solid.has(k)) continue; squares++; if (!slow.has(k)) clear++; } return { id: z.id, label: z.name, name: z.name, box: { x: z.x, y: z.y, w: z.w, h: z.h }, open: true, squares, clear, ways: [], secondWay: true, holds: "Gargantuan", comesIn: "Gargantuan", through: "Gargantuan", recesses: 0, ...things(z), light: light(squares, z) }; });
  const all = { cols: place.cols, rows: place.rows };
  return { [g.id]: { ...fightSummary(g, all), under: false, rooms, joins: [{ rooms: rooms.map(r => r.id), names: rooms.map(r => r.name), clear: rooms.reduce((m, r) => m + r.clear, 0), outside: true }], outside: { ways: [], ...things(null), light: light(1) }, ...(place.traps ? { traps: place.traps } : {}) } };
}
/** The same in sentences for the GM. */
export function campFightWords(place) {
  const L = campRead(place).ground, mid = L.rooms.find(r => r.id === "middle"), out = [`The middle of the camp has ${mid.clear} clear squares; every side of it is open ground.`];
  if (place.camp.bank) out.push(`Behind it a bank of loose earth rises about ${place.camp.bank.feet} feet: every square of the slope costs three.`);
  if (place.floors[0].pieces.some(p => p.kind === "thicket")) out.push(`The brambles on both sides are slow going and give cover; one narrow lane runs through each${place.traps ? ", left open on purpose: it is trapped from thorns to thorns" : ""}.`);
  if (place.traps) out.push(`${count(place.traps.length)[0].toUpperCase()}${count(place.traps.length).slice(1)} traps, marked on the scene for the GM alone: ${place.traps.map(t => t.label).join("; ")}.`);
  return out;
}
export const campFightLine = place => { const L = campRead(place).ground, mid = L.rooms.find(r => r.id === "middle"); return `In a fight: ${mid.clear} clear squares in the middle of the camp, open on every side${place.traps ? `, ${place.traps.length} traps marked for you alone` : ""}.`; };
