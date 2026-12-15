/* The framed painting (0.7.1). A building that stands in a big stretch of open ground (a chapel or tomb house over a crypt that runs on
   under its yard) came back from Google about twice its size: the image model fills the picture with its subject, so the painted walls
   missed the walls in play (Rhea, 2026-12-14, 10:42 PM, on the 0.7.0 chapel). So such a floor is painted in two asks:
   - the ground round it (the surround): the whole floor photographed with no building on it, painted as open ground;
   - the building in its frame: the building and YARD squares of its yard round it, cut out as a place of its own and painted as any
     building is (the size every other building is painted at, which holds its walls), then checked as any building is;
   and the frame's painting is laid on the surround's at its exact squares, its outer edge blended over the yard.
   Below ground (a crypt's level) the same: the rooms and ROCK_MARGIN squares of rock in the frame, and plain rock round it.
   Pure: the unit tests run it. */
import { YARD } from "./brief.mjs";
import { kindOf } from "./catalog.mjs";
import { SEASON_WORDS } from "./yard.mjs";

/** The share of the map a building's frame may cover and still be painted whole in one ask. */
export const FRAME_SHARE = 0.6;
/** How far in from the frame's edge (squares) its painting is blended into the surround's. */
export const BLEND = 0.8;

/** Squares of rock kept round an underground floor's rooms in its frame (0.7.1 live: given a crypt in a wide field of plain rock, Google
    painted a long stair passage, then a whole room, out in the rock; two squares hold the painted cut edge and leave it no room). */
export const ROCK_MARGIN = 2;

/** The frame round a floor's building (squares, whole): its rooms and YARD squares round them, inside the map; or null when the floor
    needs no frame (not a ground floor in its yard, or the frame would cover most of the map anyway). */
export function frameOf(place, floor) {
  const out = floor.outside ?? "yard", under = out === "rock" || out === "earth";
  if (!(under || (out === "yard" && (floor.elev ?? 0) === 0)) || !floor.rooms?.length) return null;
  const m = under ? ROCK_MARGIN : YARD;
  const x0 = Math.max(0, Math.min(...floor.rooms.map(r => r.x)) - m), y0 = Math.max(0, Math.min(...floor.rooms.map(r => r.y)) - m);
  const x1 = Math.min(place.cols, Math.max(...floor.rooms.map(r => r.x + r.w)) + m), y1 = Math.min(place.rows, Math.max(...floor.rooms.map(r => r.y + r.h)) + m);
  const R = { x: Math.floor(x0), y: Math.floor(y0), w: Math.ceil(x1) - Math.floor(x0), h: Math.ceil(y1) - Math.floor(y0), m };
  /* below ground the frame is always used when it leaves any rock out (the rock round it is plain, so nothing is lost) */
  return R.w * R.h <= (under ? 0.98 : FRAME_SHARE) * place.cols * place.rows ? R : null;
}

const inside = (R, x, y) => x >= R.x && x <= R.x + R.w && y >= R.y && y <= R.y + R.h;
const pt = (R, [x, y]) => [x - R.x, y - R.y];
/** A path or other rectangle clipped to the frame and moved into its squares, or null when none of it is inside. */
function clip(R, r) {
  const x0 = Math.max(r.x, R.x), y0 = Math.max(r.y, R.y), x1 = Math.min(r.x + r.w, R.x + R.w), y1 = Math.min(r.y + r.h, R.y + R.h);
  return x1 > x0 && y1 > y0 ? { ...r, x: x0 - R.x, y: y0 - R.y, w: x1 - x0, h: y1 - y0 } : null;
}

/** The place and floor seen through the frame `R`: a place of its own, `R.w` by `R.h` squares, with only this floor, everything moved by
    (-R.x, -R.y), and only the pieces and lights whose middle is inside. Every check, prompt and photograph works on it unchanged. */
export function framed(place, floor, R) {
  const f = JSON.parse(JSON.stringify(floor));
  for (const r of f.rooms) { r.x -= R.x; r.y -= R.y; }
  for (const w of f.walls ?? []) { w.a = pt(R, w.a); w.b = pt(R, w.b); }
  for (const o of f.openings ?? []) { o.a = pt(R, o.a); o.b = pt(R, o.b); }
  f.pieces = f.pieces.filter(p => inside(R, p.x + p.w / 2, p.y + p.h / 2)).map(p => ({ ...p, x: p.x - R.x, y: p.y - R.y }));
  f.lights = (f.lights ?? []).filter(l => inside(R, l.x, l.y)).map(l => ({ ...l, x: l.x - R.x, y: l.y - R.y }));
  if (f.roofs) f.roofs = f.roofs.map(r => clip(R, r)).filter(Boolean);
  const yard = place.yard ? { ...place.yard, paths: (place.yard.paths ?? []).map(p => clip(R, p)).filter(Boolean) } : place.yard;
  const stairs = (place.stairs ?? []).map(s => ({ ...s, x: s.x - R.x, y: s.y - R.y }));
  return { place: { ...JSON.parse(JSON.stringify({ ...place, floors: [] })), cols: R.w, rows: R.h, floors: [f], yard, stairs }, floor: f };
}

/** The floor with no building: only the yard's own pieces outside the frame (each painted once by the surround; inside the frame the
    building's painting covers them). Its walls, rooms, doors, lights and everything inside the frame are gone. */
export function yardOnly(floor, R) {
  return { ...floor, rooms: [], walls: [], openings: [], lights: [], roofs: [],
    pieces: floor.pieces.filter(p => kindOf(p).outside && !inside(R, p.x + p.w / 2, p.y + p.h / 2)) };
}

/** The painter's words for the surround: open ground only, in the same look and season as the building's painting. */
export function surroundPrompt(place, floor) {
  if (floor.outside === "rock" || floor.outside === "earth") return [
    `Repaint this top-down render of solid underground ${floor.outside === "rock" ? "rock" : "packed earth"} as a finished, realistic painted fantasy battle map texture, seen straight from above with no perspective and no tilt.`,
    `It is only ${floor.outside === "rock" ? "dark, solid rock: rough natural stone with cracks and a few seams of earth" : "dark, solid packed earth with a few stones"}, the same all over, as the ground deep below a building.`,
    "There is NOTHING built anywhere in this picture: no walls, no floor, no room, no passage, no tunnel, no steps or stairs, no door, no pillar, no bones, no light and no glow. Paint only the plain rock, even and dark.",
    "Light: dim and even, as deep underground.",
    "Style: rich painted textures; edges are made by colour and shadow, as in a gouache or oil painting, with no drawn lines and no black ink outlines. No grid lines, no text, no labels, no border, no frame."
  ].join("\n");
  const counts = new Map(); for (const p of floor.pieces.filter(q => kindOf(q).outside)) counts.set(p.label, (counts.get(p.label) ?? 0) + 1);
  const outside = [...counts].map(([label, n]) => (n > 1 ? `${label} (${n} of them)` : label));
  const sw = place.yard?.season ? (place.yard.groundWords && place.yard.ground !== "grass" ? SEASON_WORDS[place.yard.season].replace(/\bgrass\b/g, "growth") : SEASON_WORDS[place.yard.season]) : null;
  const season = sw ? ` The season is ${sw}.` : "";
  return [
    "Repaint this top-down render of open ground as a finished, realistic painted fantasy battle map, seen straight from above with no perspective and no tilt.",
    `It is only the ground: ${place.yard?.groundWords ?? "grass"}, with the dirt paths exactly where the render shows them${outside.length ? `, and ${outside.join(", ")}, each once where the render shows it` : ""}.${season}`,
    "There is NO building anywhere in this picture: no walls, no floor, no roof, no ruins, no foundations, no fence and no stones in a line. Where the render shows plain grass, paint plain grass, with only small natural changes: a few wildflowers, a worn patch, a stone or two.",
    "Light: soft, even daylight from straight above.",
    "Style: rich painted textures; edges are made by colour and shadow, as in a gouache or oil painting, with no drawn lines and no black ink outlines. No grid lines, no text, no labels, no border, no frame."
  ].join("\n");
}

/** 0.7.1 live: Google darkens the edges of a frame's painting (a vignette), so the joined yard showed a darker band round the building.
    The frame's colour along its blended sides is matched to the ground's there: a gain per channel from the means of a ring 0.6 squares
    deep, none within `m` pixels of the building's side of the frame and rising smoothly to the full gain at its edge. F and G are the frame's
    and the ground's RGBA pixels over the frame (W by H); F is changed in place. `edge` names the sides on the map's own edge (not blended). */
export function matchTone(F, G, W, H, m, s, edge) {
  const sides = ["l", "t", "r", "btm"].filter(k => !edge[k]); if (!sides.length) return null;
  const ring = Math.max(2, 0.6 * s), side = (x, y) => Math.min(...sides.map(k => k === "l" ? x : k === "t" ? y : k === "r" ? W - 1 - x : H - 1 - y));
  const sf = [0, 0, 0], sg = [0, 0, 0]; let n = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (side(x, y) >= ring) continue; const i = (y * W + x) * 4; for (let c = 0; c < 3; c++) { sf[c] += F[i + c]; sg[c] += G[i + c]; } n++; }
  if (!n) return null;
  const gain = sf.map((v, c) => Math.min(1.6, Math.max(0.6, (sg[c] + n) / (v + n))));
  const ix0 = edge.l ? -1e9 : m, iy0 = edge.t ? -1e9 : m, ix1 = edge.r ? 1e9 : W - m, iy1 = edge.btm ? 1e9 : H - m, span = Math.max(1, m - ring / 2);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.max(ix0 - x, x - ix1, iy0 - y, y - iy1, 0); if (!d) continue;
    const t0 = Math.min(1, d / span), t = t0 * t0 * (3 - 2 * t0), i = (y * W + x) * 4;
    for (let c = 0; c < 3; c++) F[i + c] = Math.min(255, F[i + c] * (1 + (gain[c] - 1) * t));
  }
  return gain;
}
