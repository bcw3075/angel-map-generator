/* 0.9.3 (voting in the draft painter, draft.md): what the PC's draft painter needs to vote between three paintings of one building floor.
   The free painter fills empty floor with made-up things, other ones each time; so its helper paints a floor three times and takes what
   stands on the empty floor of one painting out by the other two. It must know which pixels are empty floor and which are pieces, and only
   the place model knows: this file says it, as boxes in the photograph's own pixels. Numbers only: the bridge passes nothing else on.
   Pure: the unit tests run it. */
import { padTo, forPainter, SQ_FT, WALL_T } from "./place.mjs";
import { framed, OPEN_TOPS } from "./frame.mjs";

/** The vote's rules, part of a voted draft's store key: raise it when what is voted on, or how, changes the picture. */
export const VOTE_REV = 1;
/** How many paintings a vote is between. */
export const VOTE_OF = 3;
/** Pixels a square of every photograph the module sends (writer.mjs, `photograph`): the voting script's distances are for this scale. */
export const VOTE_PPSQ = 64;
/** The least empty floor (share of the rooms' area, and squares) worth three paintings: below it a crowded room leaves nothing to vote on. */
export const VOTE_FREE = 0.15, VOTE_FREE_SQ = 4;
/** The most the bridge passes on; a floor with more is painted once. */
export const VOTE_MOST = { side: 8192, pixels: 8e6, rooms: 80, pieces: 600, keep: 200, lights: 80, kinds: 10 };

/** The boxes for a vote on one picture, or null when it isn't voted on: `facts` what the painter is told (frame.mjs `draftFacts`), `frame`
    the frame's R (null for a floor painted whole), `pad` the photograph's padding (`padTo` when none). Only an indoor picture that is no
    stairs sheet; never a ruin's (its floor is broken and overgrown on purpose, and a vote there was never tried). Answers
    `{ v, w, h, s, rooms: [[x0, y0, x1, y1, k]], pieces: [[x0, y0, x1, y1]], keep: [[x0, y0, x1, y1]], lights: [[x, y]] }` in whole
    photograph pixels: rooms inside their walls' faces, `k` numbering the floor's material (each has its own usual colour); every piece the
    photograph shows, rugs and hung things too; `keep` the walls standing inside a room; the fires and lamps, whose glow is no stray. */
export function voteFacts(place, floor, { facts = null, frame = null, pad = null } = {}) {
  const whole = typeof floor === "string" ? place?.floors?.find(f => f.id === floor) : floor;
  if (!whole || facts?.setting !== "indoor" || facts.stairs || whole.ruin) return null;
  const shown = forPainter(whole), view = frame ? framed(place, shown, frame) : { place, floor: shown }, f = view.floor, P = pad ?? padTo(view.place), s = VOTE_PPSQ;
  const w = Math.round(P.cols * s), h = Math.round(P.rows * s), M = VOTE_MOST;
  if (!(w > 0 && h > 0) || w > M.side || h > M.side || w * h > M.pixels) return null;
  const X = x => (x + P.ox) * s, Y = y => (y + P.oy) * s, clampTo = ([a, b, c, d]) => [Math.max(0, a), Math.max(0, b), Math.min(w, c), Math.min(h, d)], real = b => b[2] > b[0] && b[3] > b[1];
  /* a room's floor starts at its walls' faces: rounded inward; a piece's box outward */
  const half = WALL_T.outer / SQ_FT / 2, kinds = [];
  const mine = f.rooms.filter(r => !r.solid && !OPEN_TOPS.has(r.purpose) && (frame?.bld != null ? r.bld === frame.bld : r.zone !== "wall"));
  const rooms = mine.map(r => { let k = kinds.indexOf(r.floor); if (k < 0) k = kinds.push(r.floor) - 1;
    const b = clampTo([Math.ceil(X(r.x + half)), Math.ceil(Y(r.y + half)), Math.floor(X(r.x + r.w - half)), Math.floor(Y(r.y + r.h - half))]); return real(b) ? [...b, k] : null; }).filter(Boolean);
  const out = (x0, y0, x1, y1) => clampTo([Math.floor(X(x0)), Math.floor(Y(y0)), Math.ceil(X(x1)), Math.ceil(Y(y1))]);
  const pieces = f.pieces.map(p => out(p.x, p.y, p.x + p.w, p.y + p.h)).filter(real);
  /* a wall that crosses a room's own floor (most walls run between rooms and are outside every room's box already) */
  const keep = (f.walls ?? []).map(q => out(Math.min(q.a[0], q.b[0]) - half, Math.min(q.a[1], q.b[1]) - half, Math.max(q.a[0], q.b[0]) + half, Math.max(q.a[1], q.b[1]) + half))
    .filter(b => real(b) && rooms.some(r => Math.min(b[2], r[2]) - Math.max(b[0], r[0]) > 2 && Math.min(b[3], r[3]) - Math.max(b[1], r[1]) > 2));
  const lights = (f.lights ?? []).map(l => [Math.round(X(l.x)), Math.round(Y(l.y))]).filter(([x, y]) => x >= 0 && y >= 0 && x <= w && y <= h);
  if (!rooms.length || kinds.length > M.kinds || rooms.length > M.rooms || pieces.length > M.pieces || keep.length > M.keep || lights.length > M.lights) return null;
  const free = freeFloor(rooms, [...pieces, ...keep], s);
  return free.squares >= VOTE_FREE_SQ && free.share >= VOTE_FREE ? { v: VOTE_REV, w, h, s, rooms, pieces, keep, lights } : null;
}
/** The empty floor of some room boxes, clear of the other boxes by a quarter square: `{ squares, share }`, counted at quarter-square points. Pure. */
export function freeFloor(rooms, taken, s = VOTE_PPSQ) {
  const step = s / 4; let all = 0, free = 0;
  for (const [x0, y0, x1, y1] of rooms) for (let y = y0 + step / 2; y < y1; y += step) for (let x = x0 + step / 2; x < x1; x += step) {
    all++; if (!taken.some(b => x > b[0] - step && x < b[2] + step && y > b[1] - step && y < b[3] + step)) free++;
  }
  return { squares: free / 16, share: all ? free / all : 0 };
}
/** Why an ask that wanted a vote came back as one painting: the bridge's fixed words (its /draft/answer/<job>/<how>) and ours for them. */
export const UNVOTED = { failed: "the vote failed", slow: "the vote took too long", busy: "the PC's card was needed", nofloor: "no empty floor to vote on" };
/** How a draft that asked for a vote (`asked`) was made, from the bridge's answer (`draft.votes`, `draft.unvoted`), as it is kept:
    `{ votes }`, or `{ unvoted }` with the fixed word; `{}` when no vote was asked, or the picture was only handed in again (nothing says how it was made). Pure. */
export function voteOf(d, asked = false) {
  if (!asked || d?.round?.again) return {};
  return +d?.votes === VOTE_OF ? { votes: VOTE_OF } : { unvoted: Object.hasOwn(UNVOTED, d?.unvoted) ? d.unvoted : "failed" };
}
/** The words for a draft's vote in a notice: ", voted, 3 paintings", or why it is one painting; nothing when no vote was asked. Pure. */
export const voteWords = d => (d?.votes ? `, voted, ${d.votes} paintings` : d?.unvoted ? `, one painting, not voted: ${UNVOTED[d.unvoted] ?? UNVOTED.failed}` : "");
