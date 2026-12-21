/* The critic's court castle rules (castles part 4, slice D, ledger L34-4): a castle whose buildings are ranges on the curtain
   (`LAYOUT[size].ranges`, the medium castle). Each returns [{ value, said }] for every break in one place; critic.mjs puts them in its
   table, the unit tests (cs-43 to cs-45) call them on a failing fixture and a built castle. */
import { LAYOUT } from "../../scripts/castle.mjs";

const courtCastle = place => !!(place.castle && LAYOUT[place.brief?.size]?.ranges);
const works = b => b.type === "walltower" || b.type === "gatehouse";
const overlapArea = (p, q) => Math.max(0, Math.min(p.x + p.w, q.x + q.w) - Math.max(p.x, q.x)) * Math.max(0, Math.min(p.y + p.h, q.y + q.h) - Math.max(p.y, q.y));
const E = 0.01;
const opMid = o => [(o.a[0] + o.b[0]) / 2, (o.a[1] + o.b[1]) / 2];
const inRect = ([x, y], r) => x >= r.x - E && x <= r.x + r.w + E && y >= r.y - E && y <= r.y + r.h + E;

/** C36 R-castle-on-curtain: every ward building but a chapel has its back on the curtain's inner face; a strip of ground 1 to
    `P.strip` squares wide between a building and the curtain fails unless a door opens on it (a lane to a corner tower's door). */
export function castleOnCurtain(place, P = { strip: 3 }) {
  if (!courtCastle(place)) return [];
  const I = place.castle.inner, g = place.floors[0], out = [], doors = g.openings.filter(o => o.kind === "door").map(opMid);
  const blds = place.buildings.filter(b => !works(b));
  for (const b of blds.filter(b => b.type !== "temple" && b.id !== "chapel")) { const B = b.box;
    const backs = [Math.abs(B.y - I.y) < E, Math.abs(B.y + B.h - I.y - I.h) < E, Math.abs(B.x - I.x) < E, Math.abs(B.x + B.w - I.x - I.w) < E];
    if (!backs.some(Boolean)) out.push({ value: 0, said: `${b.id} has no wall on the curtain's inner face` });
    /* the strips: between each face of the building and the curtain parallel to it */
    const strips = [{ x: I.x, y: B.y, w: B.x - I.x, h: B.h, d: B.x - I.x }, { x: B.x + B.w, y: B.y, w: I.x + I.w - B.x - B.w, h: B.h, d: I.x + I.w - B.x - B.w },
      { x: B.x, y: I.y, w: B.w, h: B.y - I.y, d: B.y - I.y }, { x: B.x, y: B.y + B.h, w: B.w, h: I.y + I.h - B.y - B.h, d: I.y + I.h - B.y - B.h }];
    for (const s of strips) {
      if (s.d < 1 - E || s.d > P.strip + E) continue;
      if (blds.some(o => o !== b && overlapArea(s, o.box) > E)) continue;   /* (another building stands in it: no strip) */
      if (doors.some(m => inRect(m, s))) continue;
      out.push({ value: +s.d.toFixed(1), said: `a strip ${s.d} wide between ${b.id} and the curtain leads to no door` });
    }
  }
  return out;
}

/** C37 R-hall-order: the kitchen, the pantry, the great hall and the keep block touch in one row along the curtain opposite the gate,
    the kitchen and the pantry at the end away from the keep. */
export function hallOrder(place) {
  if (!courtCastle(place)) return [];
  const I = place.castle.inner, G = place.castle.gate, g = place.floors[0], out = [];
  const keep = place.buildings.find(b => b.id === "keep")?.box, hall = place.buildings.find(b => b.id === "hall")?.box;
  if (!keep || !hall) return [{ value: 0, said: "no keep or no hall range" }];
  /* the curtain opposite the gate: the gate stands in one face of the inner ward */
  const gm = [G.x + G.w / 2, G.y + G.h / 2], face = Math.abs(gm[1] - I.y - I.h) <= G.h ? "n" : Math.abs(gm[1] - I.y) <= G.h ? "s" : Math.abs(gm[0] - I.x) <= G.w ? "e" : "w";
  const onFace = B => face === "n" ? Math.abs(B.y - I.y) < E : face === "s" ? Math.abs(B.y + B.h - I.y - I.h) < E : face === "w" ? Math.abs(B.x - I.x) < E : Math.abs(B.x + B.w - I.x - I.w) < E;
  if (!onFace(keep) || !onFace(hall)) out.push({ value: 0, said: `the keep and the hall range are not both on the curtain opposite the gate` });
  const across = face === "n" || face === "s", touch = across ? (Math.abs(hall.x - keep.x - keep.w) < E || Math.abs(keep.x - hall.x - hall.w) < E) : (Math.abs(hall.y - keep.y - keep.h) < E || Math.abs(keep.y - hall.y - hall.h) < E);
  if (!touch) out.push({ value: 0, said: "the hall range does not touch the keep block" });
  const rooms = g.rooms.filter(r => r.bld === "hall"), at = r => across ? r.x + r.w / 2 : r.y + r.h / 2, km = across ? keep.x + keep.w / 2 : keep.y + keep.h / 2;
  const gh = rooms.find(r => r.purpose === "greathall"), kit = rooms.find(r => r.purpose === "kitchen"), pan = rooms.find(r => r.purpose === "store" || r.purpose === "pantry");
  if (!gh || !kit || !pan) out.push({ value: 0, said: "the hall range lacks its great hall, kitchen or pantry" });
  else for (const r of [kit, pan]) if (Math.abs(at(r) - km) <= Math.abs(at(gh) - km)) out.push({ value: 0, said: `the ${r.purpose === "kitchen" ? "kitchen" : "pantry"} is not at the hall range's end away from the keep` });
  return out;
}

/** C38 R-castle-court: the open court (the ground inside the curtain no building stands on) is between `P.min` and `P.max` of it (a hall-side castle's `max` at least three quarters). */
export function castleCourt(place, P0 = { min: 0.25, max: 2 / 3 }) {
  if (!courtCastle(place)) return [];
  /* (castles part 4, slice E: a hall-side castle, one flank bare curtain with open ground before it, may leave up to three quarters open) */
  const P = place.castle.family === "hallside" ? { ...P0, max: Math.max(P0.max, 3 / 4) } : P0;
  const I = place.castle.inner, all = I.w * I.h, built = place.buildings.reduce((s, b) => s + overlapArea(b.box, I), 0), f = (all - built) / all;
  return f < P.min - 1e-9 || f > P.max + 1e-9 ? [{ value: +f.toFixed(3), said: `the open court is ${(f * 100).toFixed(0)}% of the ground inside the curtain (${(P.min * 100).toFixed(0)}% to ${(P.max * 100).toFixed(0)}%)` }] : [];
}
