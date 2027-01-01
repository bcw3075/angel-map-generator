/* The identity sweep (castles part 2, slice A): a stable hash of every place a brief gives, so a change meant for one kind can be shown to
   leave every other kind byte for byte the same. Builds each brief with brief.mjs `placeFromBrief` (the unit tests' own entry) over every
   kind, size, means, a lived-in, an abandoned and a ruined condition, seeds 1 and 2, a house's, smithy's and shop's floor choices, a mill's
   power and a crypt's ways in; hashes the place's JSON, each floor's painter prompt and frames, and the castle's culling floors.
   A castle gets a second hash, its ward: everything on the ground that is not the keep's (the lean-tos, the gate, the wall stair, the
   dressing, the paths), so the fort's ward is shown unchanged while its keep grows.
   baseline-0.22.0.json is the current one (0.22.0: crypts and temples laid out anew, chapels, shrines and burial grounds new; every other kind is 0.21.2's but for two words: a ruined timber post is "rotted", and a castle's chapel is "stone", not "village").
   baseline-0.21.0.json was the one before (0.21.0 lays farms out by what they grow or keep and puts fitting mess in every kind of room; with the mess taken out, temples, towers, crypts and keeps are 0.20.0's, and smithies, shops, mills and taverns differ in a few pieces).
   baseline-0.20.0.json was the one before (0.20.0 lays inns and manors out as ranges, messes up stables and barns, and gives a place left for years an empty sconce; with the mess taken out every other kind kept is 0.19.0's).
   baseline-0.19.0.json was the one before (0.19.0 lays smithies, shops and mills out as ranges, and has taverns).
   baseline-0.18.0.json was the one before (0.18.0 lays houses, farmhouses and millers' houses out as ranges, and says hay in sheaves; every other kind is 0.16.0's but for that word).
   baseline-0.16.0.json was the one before (0.16.0 moved every tower and castle, their walls solid stone, and the yards of some keeps, hay off the ovens; every other kind is 0.15.0's).
   baseline-0.15.0.json was the one before (0.15.0 moved places as well as words: worn paths, temple pillars and pews, a crypt's chapel, a mill's spillway, every fire's stack; houses, smithies, shops and castles are 0.14.0's but for the stacks a roof record names).
   baseline-0.14.0.json was the one before (0.14.0 changed every place's words: what its walls, roofs and windows are of); its places are 0.11.1's but for those facts, which `stripped` leaves out.
   baseline-0.11.1.json was the one before for every kind (0.10.0's still holds the words of every kept place but castles and keeps: only lights and places left for years changed since); the baseline-before-castles-* files stay as they were written, and still hold the
   small fort's ward and culling floors (0.9.2 gave roofs a form and every prompt its setting and signs of use, so their other hashes are old; 0.10.0 says "a heap of hay" for "a stack of hay").
     node tools/review/baseline.mjs write FILE   writes the hashes
     node tools/review/baseline.mjs check FILE   compares with FILE; prints each brief that differs, exits 1 when any does (0.12.0: a castle's
                                                 whole place and words too, not its ward alone: a keep and every other kind always were)
   The facts 0.12.0 put on the model (`FACTS`: the brief's surroundings, a part's class, a room's cover...) are left out of every hash but the
   words', so the older files still say whether anything else moved; the words are hashed from the whole place, facts and all.
   (a kind FILE has no brief of at all, a new kind of place, is counted apart as new, not as a difference: keeps, 2026-12)
*/
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { placeFromBrief, BUILDINGS, SIZES, MEANS } from "../../scripts/brief.mjs";
import { ENTRANCES } from "../../scripts/crypt.mjs";
import { paintPrompt, forPainter } from "../../scripts/place.mjs";
import { framesOf } from "../../scripts/frame.mjs";
import { cullingFloors } from "../../scripts/castle.mjs";
import { isMainThread } from "node:worker_threads";
import { pooled } from "./pool.mjs";

const sha = s => createHash("sha256").update(s).digest("hex").slice(0, 24);

/** Every brief of the sweep. */
export function briefs() {
  const out = [];
  for (const kind of Object.keys(BUILDINGS)) for (const size of Object.keys(SIZES)) for (const means of Object.keys(MEANS)) for (const seed of [1, 2]) {
    const conds = BUILDINGS[kind].crypt ? ["tended", "defiled", "abandoned"] : ["kept", "abandoned", "crumbling"];
    const floors = ["house", "smithy", "shop", "tavern"].includes(kind) ? [{ upper: 0 }, { upper: 1, cellar: true }, { upper: 2, cellar: true }] : [{}];
    const extra = BUILDINGS[kind].power ? [{ power: "water" }, { power: "wind" }] : BUILDINGS[kind].crypt ? Object.keys(ENTRANCES).map(entrance => ({ entrance })) : [{}];
    for (const condition of conds) for (const fl of floors) for (const ex of extra) out.push({ kind, size, means, condition, seed, ...fl, ...ex });
  }
  return out;
}

/* (0.10.0: the small fort's water butt is named at the keep's corner, where it always stood, and hay is a heap: both read by their old names, so the older copies still
   hold the rest of the ward; the place's own hash holds the new one) */
const WAS = [["a water butt at the keep's corner", "a water butt at the kitchen's corner"], ["a heap of hay for the horses", "a stack of hay for the horses"]];
const asWas = q => WAS.reduce((p, [now, was]) => (String(p.label ?? "").startsWith(now) ? { ...p, label: p.label.replace(now, was) } : p), q);

/** The ward of a castle: the ground floor's rooms, walls, openings, pieces and lights that are not the keep's, the buildings' boxes but the
    keep's floors, and the paths. */
export function wardOf(p) {
  const g = p.floors.find(f => f.id === "ground"), notKeep = x => x.bld !== "keep";
  /* (castles part 3, run 5: the lived-in ward's dressing, `yard-ward-*`, is left out, so the older copies still hold the rest of the ward;
     the place's own hash still holds it) */
  return { rooms: g.rooms.filter(notKeep), walls: g.walls.filter(notKeep), openings: g.openings.filter(notKeep), pieces: g.pieces.filter(q => notKeep(q) && !String(q.id ?? "").startsWith("yard-ward-")).map(asWas), lights: g.lights.filter(notKeep),
    buildings: p.buildings.map(b => ({ id: b.id, box: b.box })), paths: p.yard.paths, castle: p.castle };
}

/** The fields 0.12.0 added, by where they stand. Named by place, so an older field of the same name elsewhere is still compared. */
export const FACTS = { brief: ["country", "settlement", "road", "household", "grows"], part: ["cls"], level: ["cls"], room: ["cls", "cover", "span", "best", "inWall", "hotWork", "axis"], piece: ["job", "hay", "bears", "sleeps"] };
/** The fields 0.14.0 added (what walls, roofs and windows are of), and the outbuildings' words it took the material out of, each read by its old name. */
const FACTS_14 = { part: ["materials", "roofRecords"], opening: ["glazing"], roof: ["cover"] };
const KIND_WAS = { barn: "timber barn", "big barn": "big timber barn on a stone footing", "great barn": "great stone-footed barn", "big granary": "stone granary", "small stable": "small timber stable", "long stable": "long stone stable", "fine coach house and stable": "stone coach house and stable" };
const WINDOW_WAS = { "a small leaded window": "a small window with wooden shutters", "a window of small leaded panes": "a half-glazed window with shutters", "a tall glazed window": "a glazed window with leaded panes" };
/** A copy of a place without those facts. */
export function stripped(place) {
  const p = JSON.parse(JSON.stringify(place)), off = (o, ks) => { if (o) for (const k of ks) delete o[k]; };
  off(p, FACTS_14.part); for (const b of p.buildings ?? []) { off(b, FACTS_14.part); b.kind = KIND_WAS[b.kind] ?? b.kind; } for (const f of p.floors) { for (const o of f.openings) { off(o, FACTS_14.opening); if (o.label) o.label = o.label.replace(/^(.*?)( at the end of the window seat)$/, (m, w, e) => (WINDOW_WAS[w] ?? w) + e); } for (const q of f.roofs ?? []) { off(q, FACTS_14.roof); if (q.label === "the one roof over the smithy and the room beside it") q.label = "the smithy's roof and the lower roof beside it"; } } if (p.race) delete p.race.wheel;
  off(p.brief, FACTS.brief); for (const b of p.buildings ?? []) off(b, FACTS.part);
  delete p.cls;   /* a lone building's own class */
  for (const f of p.floors) { off(f, FACTS.level); for (const r of f.rooms) off(r, FACTS.room); for (const q of f.pieces) off(q, FACTS.piece); }
  return p;
}

/** One brief's hashes: { place, prompts, ward? } or { error }. */
export function hashOf(b) {
  let p;
  try { p = placeFromBrief(b); } catch (e) { return { error: String(e.message) }; }
  const prompts = p.floors.map(f => { try { const fr = framesOf(p, f); return `${paintPrompt(p, forPainter(f))}|${JSON.stringify(fr)}`; } catch (e) { return `error ${e.message}`; } }).join("\n");
  p = stripped(p);
  const out = { place: sha(JSON.stringify(p)), prompts: sha(prompts) };
  if (p.castle) { out.ward = sha(JSON.stringify(wardOf(p))); out.culling = sha(JSON.stringify(cullingFloors(p))); }
  if (p.castle && b.size === "small" && b.frames === undefined) out.one = sha(JSON.stringify(wardOf(stripped(placeFromBrief({ ...b, frames: false })))));   /* (the fort painted one picture a floor: its trough and privy stand elsewhere, castles part 3, run 3) */
  return out;
}

const keyOf = b => JSON.stringify(b);
const [mode, file] = process.argv.slice(2);
if (isMainThread && process.argv[1]?.endsWith("baseline.mjs") && (mode === "write" || mode === "check")) {
  const t0 = Date.now(), all = {}, list = briefs(), hashes = await pooled(import.meta.url, "hashOf", list), took = () => ((Date.now() - t0) / 1000).toFixed(0);
  list.forEach((b, i) => { all[keyOf(b)] = hashes[i]; });
  if (mode === "write") { writeFileSync(file, `${JSON.stringify(all, null, 0).replace(/\},"/g, "},\n\"")}\n`); console.log(`${Object.keys(all).length} briefs written in ${took()} s`); }
  else {
    const old = JSON.parse(readFileSync(file, "utf8")), n = {}; let bad = 0, fresh = 0;
    /* (a kind the old file never had, as a new kind of place, is new, not different: counted apart; a missing brief of an old kind still fails) */
    const oldKinds = new Set(Object.keys(old).map(k => JSON.parse(k).kind));
    for (const [k, h] of Object.entries(all)) {
      const o = old[k], b = JSON.parse(k);
      if (!o && !oldKinds.has(b.kind)) { fresh++; continue; }
      if (!o) { console.log(`new brief ${k}`); bad++; continue; }
      const what = ["place", "prompts", "ward", "culling", "error"].filter(x => o[x] !== h[x]);
      if (what.length) { bad++; console.log(`differs (${what.join(", ")}): ${k}`); } else n[b.kind] = (n[b.kind] ?? 0) + 1;
    }
    console.log(`${Object.values(n).reduce((a, x) => a + x, 0)} places identical (${Object.entries(n).map(([k, v]) => `${k} ${v}`).join(", ")}), ${bad} differ; ${fresh} briefs of new kinds (${took()} s)`);
    process.exit(bad ? 1 : 0);
  }
}
