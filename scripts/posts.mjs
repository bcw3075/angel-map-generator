/* Posts and pillars (0.15.0; the owner's answer of 2026-12-22, asked whether a wide room should get a row of posts or pillars: "Sure"): a room
   wider than one roof can span is parted into a middle and two aisles by a row of pillars down each side. The pass runs on a floor's shell,
   before its furnishing, so every piece placed later stands clear of them. Used for a temple's nave here; the rooms whose layouts are still to
   be drawn again (the inn's common room, a manor's hall, barns and stables) get theirs with those. Pure logic, no Foundry globals. */

/** The lengths a room with pillars may have: its pillars a square each, three clear squares apart, the end bays two or three, the same at both ends. */
export const BAYED = [13, 15, 17];
/** The length of `BAYED` nearest `want`, at least `least`. */
export const bayLength = (want, least = 0) => { const c = BAYED.filter(n => n >= least); return (c.length ? c : BAYED.slice(-1)).reduce((a, b) => (Math.abs(b - want) < Math.abs(a - want) ? b : a)); };
/** Where a row's pillars stand along a room `long` squares long (its squares, counted from one end): every fourth square, as many as leave an end
    bay of two or three squares; where the length doesn't divide evenly the far end's bay is the longer. */
export function pillarSquares(long) {
  const n = Math.max(1, Math.floor((long - 1) / 4)), lead = Math.floor((long - (4 * n - 3)) / 2);
  return Array.from({ length: n }, (_, i) => lead + 4 * i);
}
/** The widest a stone vault spans with nothing under it (0.22.0: a vault wider than this has two rows of piers; the study's church crypts all do). */
export const VAULT_SPAN = 8;
/** Where a vault's piers stand along a hall `long` squares long whose way in is the middle two: one by each end, one either side of the way in, and as
    many between as keep them no more than three clear squares apart; the same at both ends, `long` even. */
export function pierSquares(long) {
  const mid = Math.floor(long / 2) - 2, half = [1]; while (mid - half.at(-1) > 4) half.push(half.at(-1) + 3); if (mid > half.at(-1)) half.push(mid);
  return [...half, ...half.map(n => long - 1 - n).reverse()];
}
/** Stands a vaulted room's two rows of piers where it is wider than VAULT_SPAN. In place; returns them. */
export function addPiers(floor, r, { label = "a thick stone pier holding up the vault", color = "#7d786f" } = {}) {
  const tall = r.h >= r.w, wide = tall ? r.w : r.h; if (wide <= VAULT_SPAN) return [];
  const out = pierSquares(tall ? r.h : r.w).flatMap(at => [2, wide - 3].map(side => ({ at, side })))
    .map(({ at, side }, i) => ({ id: `${r.id}-pier-${i + 1}`, kind: "pillar", bears: true, label, x: r.x + (tall ? side : at), y: r.y + (tall ? at : side), w: 1, h: 1, z: 10, color, keep: true }));
  floor.pieces.push(...out); return out;
}
/** Stands two rows of pillars in every room of the floor that asks (`posts`: { aisle, label }; the rows run along its longer side), each a
    square, `aisle` squares in from the long walls. The pieces are the shell's own (`keep`) and carry the roof (`bears`). Returns them. */
export function addPosts(floor) {
  const out = [];
  for (const r of floor.rooms.filter(r => r.posts)) {
    const { aisle = 2, label = "a stone pillar holding up the roof", color = "#8b857a" } = r.posts, tall = r.h >= r.w, wide = tall ? r.w : r.h; delete r.posts;
    for (const at of pillarSquares(tall ? r.h : r.w)) for (const side of [aisle, wide - aisle - 1])
      out.push({ id: `${r.id}-pillar-${out.length + 1}`, kind: "pillar", bears: true, label, x: r.x + (tall ? side : at), y: r.y + (tall ? at : side), w: 1, h: 1, z: 10, color, keep: true });
  }
  floor.pieces.push(...out);
  return out;
}
