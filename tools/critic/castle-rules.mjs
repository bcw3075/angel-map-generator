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
/* (castles part 4, slice G: a great castle of two wards is read ward by ward: the cross wall's faces are a ward's walls as the curtain's are) */
const wardOf = (place, B) => { const W = place.castle.wards; if (!W) return place.castle.inner; const c = [B.x + B.w / 2, B.y + B.h / 2]; return inRect(c, W.inner) ? W.inner : W.outer; };

/** C36 R-castle-on-curtain: every ward building but a chapel has its back on the curtain's inner face; a strip of ground 1 to
    `P.strip` squares wide between a building and the curtain fails unless a door opens on it (a lane to a corner tower's door). */
export function castleOnCurtain(place, P = { strip: 3 }) {
  if (!courtCastle(place)) return [];
  const I = place.castle.inner, g = place.floors[0], out = [], doors = g.openings.filter(o => o.kind === "door").map(opMid);
  const blds = place.buildings.filter(b => !works(b));
  /* (castles part 4, slice F: a keep castle's keep stands free, on no curtain: R-castle-court asks its lane) */
  const freeKeep = b => place.castle.family === "keep" && b.id === "keep";
  for (const b of blds.filter(b => b.type !== "temple" && b.id !== "chapel" && !freeKeep(b))) { const B = b.box, I = wardOf(place, B);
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
    the kitchen and the pantry at the end away from the keep. A keep castle (castles part 4, slice F): the kitchen, the pantry, the great
    hall and the chamber block (the hall range's lord's chamber) in one row, the range wall to wall along the curtain opposite the gate,
    the chamber block its whole depth, the kitchen and pantry at the end away from it. */
export function hallOrder(place) {
  if (!courtCastle(place)) return [];
  /* (castles part 4, slice G: a great castle's hall range in its inner ward, opposite the inner gate) */
  const X = place.castle.cross, I = place.castle.wards?.inner ?? place.castle.inner, G = X ? { x: X.gate, y: X.y, w: 2, h: X.h } : place.castle.gate, g = place.floors[0], out = [];
  const hall0 = place.buildings.find(b => b.id === "hall")?.box;
  if (place.castle.family === "keep") {
    /* (the hall range less its chamber block, cut off at whichever end it stands) */
    const rest = (B, c) => Math.abs(c.x - B.x) < E && c.w < B.w ? { ...B, x: c.x + c.w, w: B.w - c.w } : Math.abs(c.x + c.w - B.x - B.w) < E && c.w < B.w ? { ...B, w: B.w - c.w }
      : Math.abs(c.y - B.y) < E && c.h < B.h ? { ...B, y: c.y + c.h, h: B.h - c.h } : { ...B, h: B.h - c.h };
    const ch = g.rooms.find(r => r.bld === "hall" && r.kit === "lordchamber");
    if (!hall0 || !ch) return [{ value: 0, said: "no hall range or no chamber block in it" }];
    if (Math.abs(ch.h - hall0.h) > E || Math.abs(ch.y - hall0.y) > E) out.push({ value: 0, said: "the chamber block is not the hall range's whole depth" });
    const gm = [G.x + G.w / 2, G.y + G.h / 2], across = Math.abs(gm[1] - I.y - I.h) <= G.h || Math.abs(gm[1] - I.y) <= G.h;
    const span = across ? [I.x, I.x + I.w] : [I.y, I.y + I.h], hs = across ? [hall0.x, hall0.x + hall0.w] : [hall0.y, hall0.y + hall0.h];
    /* (0.16.0: the corner towers, a square thicker, have their doors down the side of the ward: two squares each end stay open for them) */
    if (hs[0] - span[0] > 2 + E || span[1] - hs[1] > 2 + E) out.push({ value: 0, said: "the keep castle's hall range does not run wall to wall" });
    return [...out, ...hallOrder({ ...place, castle: { ...place.castle, family: null }, buildings: place.buildings.map(b => b.id === "keep" ? { ...b, box: { x: ch.x, y: ch.y, w: ch.w, h: ch.h } } : b.id === "hall" ? { ...b, box: rest(b.box, ch) } : b),
      floors: [{ ...g, rooms: g.rooms.map(r => r === ch ? { ...r, bld: "keep-block" } : r) }, ...place.floors.slice(1)] }).map(o => ({ ...o, said: o.said.replace(/keep block|keep/g, "chamber block") }))];
  }
  const keep = place.buildings.find(b => b.id === "keep")?.box, hall = hall0;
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

/** C38 R-castle-court: the open court (the ground inside the curtain no building stands on) is between `P.min` and `P.max` of it (a hall-side castle's `max` at least three quarters). A keep castle's free keep (castles part 4, slice F) has `P.lane` squares of open court all round it: no building, no thing of the ward (the gate's torches aside), the curtain no nearer. A great castle's drill yard ground stands a square or more clear of the inner gate tower or, at humble, of the inner gate's approach (slice J). */
export function castleCourt(place, P0 = { min: 0.25, max: 2 / 3, lane: 3 }) {
  if (!courtCastle(place)) return [];
  const lane = [];
  if (place.castle.family === "keep") { const k = place.buildings.find(b => b.id === "keep")?.box, I0 = place.castle.inner, n = P0.lane ?? 3;
    const L = k && { x: k.x - n, y: k.y - n, w: k.w + 2 * n, h: k.h + 2 * n };
    if (!L) lane.push({ value: 0, said: "a keep castle with no keep" });
    else { if (L.x < I0.x - E || L.y < I0.y - E || L.x + L.w > I0.x + I0.w + E || L.y + L.h > I0.y + I0.h + E) lane.push({ value: 0, said: `the free keep is nearer the curtain than ${n} squares` });
      for (const b of place.buildings.filter(b => b.id !== "keep" && overlapArea(b.box, L) > E)) lane.push({ value: 0, said: `${b.id} stands in the free keep's ${n}-square lane` });
      for (const q of place.floors[0].pieces.filter(q => q.bld == null && !/torch/.test(q.id ?? "") && overlapArea(q, L) > E)) lane.push({ value: 0, said: `${q.id} stands in the free keep's ${n}-square lane` }); } }
  /* (castles part 4, slice E: a hall-side castle, one flank bare curtain with open ground before it, may leave up to three quarters open) */
  const P = place.castle.family === "hallside" ? { ...P0, max: Math.max(P0.max, 3 / 4) } : P0;
  /* (castles part 4, slice G: a great castle's inner ward a court as above; its outer ward at least `P.outer` open, the muster ground) */
  const W = place.castle.wards, I = W?.inner ?? place.castle.inner, all = I.w * I.h, built = place.buildings.reduce((s, b) => s + overlapArea(b.box, I), 0), f = (all - built) / all;
  if (W) { const O = W.outer, fo = (O.w * O.h - place.buildings.reduce((s, b) => s + overlapArea(b.box, O), 0)) / (O.w * O.h);
    if (fo < (P.outer ?? 0.5) - 1e-9) lane.push({ value: +fo.toFixed(3), said: `the outer ward's open ground is ${(fo * 100).toFixed(0)}% of it (at least ${((P.outer ?? 0.5) * 100).toFixed(0)}%)` });
    /* (castles part 4, slice J, ledger L39-1: the drill yard's ground, its butts and the archers' stand, a square or more clear of the inner
       gate tower, or at humble of the inner gate's reserved approach) */
    const X = place.castle.cross, D = place.castle.drill?.ground, N = X?.tower ?? (X && { x: X.gate - 1, y: X.y - 3, w: 4, h: X.h + 6 });
    if (D && N && D.x < N.x + N.w + 1 && N.x - 1 < D.x + D.w && D.y < N.y + N.h + 1 && N.y - 1 < D.y + D.h) lane.push({ value: 0, said: `the drill yard's ground (x ${D.x} to ${D.x + D.w}) comes within a square of the inner gate${X.tower ? " tower" : "'s approach"} (x ${N.x} to ${N.x + N.w})` }); }
  return [...lane, ...(f < P.min - 1e-9 || f > P.max + 1e-9 ? [{ value: +f.toFixed(3), said: `the open court is ${(f * 100).toFixed(0)}% of the ground inside the curtain (${(P.min * 100).toFixed(0)}% to ${(P.max * 100).toFixed(0)}%)` }] : [])];
}

/** C39, R-inner-gate-tower (castles part 4, slice H, ledger L37-1: a gate through a defended wall has a tower over it): at a great castle
    of two wards of comfortable or grand means, every square of the inner gate's passage through the cross wall lies inside one building
    that has a room on the first storey over it. */
export function innerGateTower(place, P = { means: ["comfortable", "grand"] }) {
  const X = place.castle?.cross; if (!X || !place.castle.wards || !(P.means ?? ["comfortable", "grand"]).includes(place.brief?.means)) return [];
  const up = place.floors.find(f => f.id === "upper"), out = [];
  for (let y = X.y; y < X.y + X.h; y++) for (let x = X.gate; x < X.gate + 2; x++) { const c = [x + 0.5, y + 0.5];
    const b = place.buildings.find(b => inRect(c, b.box) && b.floors?.includes("upper"));
    if (!b) { out.push({ value: 0, said: `the inner gate's passage at ${x},${y} is under no building with a storey above it` }); continue; }
    if (!(up?.rooms ?? []).some(r => r.bld === b.id && !r.solid && inRect(c, r))) out.push({ value: 0, said: `the inner gate's passage at ${x},${y} has no room of the ${b.id} over it` }); }
  return out.length ? [{ value: 0, said: out[0].said + (out.length > 1 ? ` (and ${out.length - 1} more squares)` : "") }] : [];
}
