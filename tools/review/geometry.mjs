/* The geometry of every place of the identity sweep (tools/review/baseline.mjs `briefs`), apart from its words, looks and facts: one hash
   of its walls, doors, windows and pieces' places, and every room's floor area. geometry-0.11.1.json was written from the 0.11.1 release
   before "Real places" began, so a later release can prove "no wall, door or piece moves" (materials and shutters) and "no strong room is
   smaller" (real walls) against it, where the whole place's hash can only say that something differs.
     node tools/review/geometry.mjs write FILE   writes it
     node tools/review/geometry.mjs check FILE   says which places' geometry differs (exit 1 when any does) and which rooms are smaller */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { isMainThread } from "node:worker_threads";
import { placeFromBrief } from "../../scripts/brief.mjs";
import { briefs } from "./baseline.mjs";
import { pooled } from "./pool.mjs";

const sha = s => createHash("sha256").update(s).digest("hex").slice(0, 16);

/** One brief's geometry: { g: hash, rooms: { "floor/building/room": squares } } (solid stone is no room), or { error }. */
export function geometryOf(b) {
  let p; try { p = placeFromBrief(b); } catch (e) { return { error: String(e.message) }; }
  const g = p.floors.map(f => [f.id, f.walls.map(w => [w.a, w.b, w.kind]), f.openings.map(o => [o.kind, o.a, o.b]), f.pieces.map(q => [q.kind, q.x, q.y, q.w, q.h])]), rooms = {};
  for (const f of p.floors) for (const r of f.rooms) if (!r.solid) { const k = `${f.id}/${r.bld ?? ""}/${r.id}`; rooms[k] = (rooms[k] ?? 0) + r.w * r.h; }
  return { g: sha(JSON.stringify(g)), rooms };
}

const [mode, file] = process.argv.slice(2);
if (isMainThread && process.argv[1]?.endsWith("geometry.mjs") && (mode === "write" || mode === "check")) {
  const list = briefs(), t0 = Date.now(), now = await pooled(import.meta.url, "geometryOf", list), key = b => JSON.stringify(b);
  if (mode === "write") { writeFileSync(file, `{\n${list.map((b, i) => `${JSON.stringify(key(b))}:${JSON.stringify(now[i])}`).join(",\n")}\n}\n`); console.log(`${list.length} places written in ${((Date.now() - t0) / 1000).toFixed(0)} s`); }
  else {
    const old = JSON.parse(readFileSync(file, "utf8")); let bad = 0, fresh = 0, small = 0;
    list.forEach((b, i) => { const o = old[key(b)], n = now[i]; if (!o) { fresh++; return; }
      if (o.g !== n.g || o.error !== n.error) { bad++; console.log(`geometry differs: ${key(b)}`); }
      for (const [k, a] of Object.entries(o.rooms ?? {})) if ((n.rooms?.[k] ?? Infinity) < a) { small++; console.log(`smaller: ${key(b)} ${k}: ${n.rooms[k]}, was ${a}`); } });
    console.log(`${list.length - bad - fresh} places' geometry the same, ${bad} differ, ${fresh} new briefs; ${small} rooms smaller (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
    process.exit(bad ? 1 : 0);
  }
}
