/* The identity sweep (castles part 2, slice A): a stable hash of every place a brief gives, so a change meant for one kind can be shown to
   leave every other kind byte for byte the same. Builds each brief with brief.mjs `placeFromBrief` (the unit tests' own entry) over every
   kind, size, means, a lived-in, an abandoned and a ruined condition, seeds 1 and 2, a house's, smithy's and shop's floor choices, a mill's
   power and a crypt's ways in; hashes the place's JSON, each floor's painter prompt and frames, and the castle's culling floors.
   A castle gets a second hash, its ward: everything on the ground that is not the keep's (the lean-tos, the gate, the wall stair, the
   dressing, the paths), so the fort's ward is shown unchanged while its keep grows.
   baseline-0.11.1.json is the current one for every kind (0.10.0's still holds the words of every kept place but castles and keeps: only lights and places left for years changed since); the baseline-before-castles-* files stay as they were written, and still hold the
   small fort's ward and culling floors (0.9.2 gave roofs a form and every prompt its setting and signs of use, so their other hashes are old; 0.10.0 says "a heap of hay" for "a stack of hay").
     node tools/review/baseline.mjs write FILE   writes the hashes
     node tools/review/baseline.mjs check FILE   compares with FILE; prints each brief that differs, exits 1 when any non-castle place does
   (a kind FILE has no brief of at all, a new kind of place, is counted apart as new, not as a difference: keeps, 2026-12)
*/
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { placeFromBrief, BUILDINGS, SIZES, MEANS } from "../../scripts/brief.mjs";
import { ENTRANCES } from "../../scripts/crypt.mjs";
import { paintPrompt, forPainter } from "../../scripts/place.mjs";
import { framesOf } from "../../scripts/frame.mjs";
import { cullingFloors } from "../../scripts/castle.mjs";

const sha = s => createHash("sha256").update(s).digest("hex").slice(0, 24);

/** Every brief of the sweep. */
export function briefs() {
  const out = [];
  for (const kind of Object.keys(BUILDINGS)) for (const size of Object.keys(SIZES)) for (const means of Object.keys(MEANS)) for (const seed of [1, 2]) {
    const conds = BUILDINGS[kind].crypt ? ["tended", "defiled", "abandoned"] : ["kept", "abandoned", "crumbling"];
    const floors = ["house", "smithy", "shop"].includes(kind) ? [{ upper: 0 }, { upper: 1, cellar: true }, { upper: 2, cellar: true }] : [{}];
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

/** One brief's hashes: { place, prompts, ward? } or { error }. */
export function hashOf(b) {
  let p;
  try { p = placeFromBrief(b); } catch (e) { return { error: String(e.message) }; }
  const prompts = p.floors.map(f => { try { const fr = framesOf(p, f); return `${paintPrompt(p, forPainter(f))}|${JSON.stringify(fr)}`; } catch (e) { return `error ${e.message}`; } }).join("\n");
  const out = { place: sha(JSON.stringify(p)), prompts: sha(prompts) };
  if (p.castle) { out.ward = sha(JSON.stringify(wardOf(p))); out.culling = sha(JSON.stringify(cullingFloors(p))); }
  return out;
}

const keyOf = b => JSON.stringify(b);
const [mode, file] = process.argv.slice(2);
if (mode === "write" || mode === "check") {
  const t0 = Date.now(), all = {};
  for (const b of briefs()) all[keyOf(b)] = hashOf(b);
  if (mode === "write") { writeFileSync(file, `${JSON.stringify(all, null, 0).replace(/\},"/g, "},\n\"")}\n`); console.log(`${Object.keys(all).length} briefs written in ${((Date.now() - t0) / 1000).toFixed(0)} s`); }
  else {
    const old = JSON.parse(readFileSync(file, "utf8")); let bad = 0, castles = 0, wards = 0, same = 0, fresh = 0;
    /* (a kind the old file never had, as a new kind of place, is new, not different: counted apart; a missing brief of an old kind still fails) */
    const oldKinds = new Set(Object.keys(old).map(k => JSON.parse(k).kind));
    for (const [k, h] of Object.entries(all)) {
      const o = old[k], b = JSON.parse(k);
      if (!o && !oldKinds.has(b.kind)) { fresh++; continue; }
      if (!o) { console.log(`new brief ${k}`); bad++; continue; }
      if (b.kind === "castle") { castles++; if (o.ward !== h.ward || o.error !== h.error) { wards++; console.log(`castle ward differs: ${k}`); } continue; }
      if (o.place !== h.place || o.prompts !== h.prompts || o.error !== h.error) { bad++; console.log(`differs: ${k}`); } else same++;
    }
    console.log(`${same} non-castle places identical, ${bad} differ; ${castles} castles, ${wards} wards differ; ${fresh} briefs of new kinds (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    process.exit(bad || wards ? 1 : 0);
  }
}
