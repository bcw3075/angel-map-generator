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
import { SITE_MARGIN } from "./site.mjs";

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

/** 0.8.2 (Rhea, 2026-12-17, card "Keep the ground floor's yard on a lone building's upper floors?": "Yes, same yard on every floor"): a lone
    building's upper floor is painted as a site's is, in a frame round the whole building (its ground floor's footprint, so a roof below
    an upper floor is in it too) and SITE_MARGIN squares round, laid on the ground floor's own finished painting; `up` marks it, `box` is the
    footprint the join keeps from the frame's painting (half a square round it). Null for any other floor. */
export function upperFrameOf(place, floor) {
  const g = place.floors[0];
  if ((floor.outside ?? "yard") !== "below" || !floor.rooms?.length || !g?.rooms?.length) return null;
  const m = SITE_MARGIN, bx0 = Math.min(...g.rooms.map(r => r.x)), by0 = Math.min(...g.rooms.map(r => r.y)), bx1 = Math.max(...g.rooms.map(r => r.x + r.w)), by1 = Math.max(...g.rooms.map(r => r.y + r.h));
  const x0 = Math.floor(Math.max(0, bx0 - m)), y0 = Math.floor(Math.max(0, by0 - m)), x1 = Math.ceil(Math.min(place.cols, bx1 + m)), y1 = Math.ceil(Math.min(place.rows, by1 + m));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, m, up: true, box: { x: bx0, y: by0, w: bx1 - bx0, h: by1 - by0 } };
}

/** 0.8.0: the frames of a floor, one a building: on a site (site.mjs) every building with rooms on the floor, its rooms and SITE_MARGIN
    squares round them (half the gap between buildings, so two frames never overlap), each carrying `bld`; on a lone building the one frame
    `frameOf` gives, or none. Painted in this order, each laid on the last. */
export function framesOf(place, floor) {
  if (!place.site) { const R = frameOf(place, floor) ?? upperFrameOf(place, floor); return R ? [R] : []; }
  const out = floor.outside ?? "yard", m = out === "rock" || out === "earth" ? ROCK_MARGIN : SITE_MARGIN;
  /* 0.9.0 (Rhea, 2026-12-17, 11:46 AM, "Woun't the castle be done by floor?"): a castle's ground floor is one picture unless the brief asks
     for building by building (`frames`, for the comparison on the sample fort); its upper levels are framed on it, as a site's */
  if (place.castle && (floor.elev ?? 0) === 0 && !place.brief?.frames) return [];
  /* (the curtain wall's rooms belong to no building: painted with the ground, never framed) */
  const Rs = [...new Set(floor.rooms.map(r => r.bld))].filter(b => b != null).map(b => {
    const rs = floor.rooms.filter(r => r.bld === b);
    const x0 = Math.max(0, Math.min(...rs.map(r => r.x)) - m), y0 = Math.max(0, Math.min(...rs.map(r => r.y)) - m);
    const x1 = Math.min(place.cols, Math.max(...rs.map(r => r.x + r.w)) + m), y1 = Math.min(place.rows, Math.max(...rs.map(r => r.y + r.h)) + m);
    return { x: Math.floor(x0), y: Math.floor(y0), w: Math.ceil(x1) - Math.floor(x0), h: Math.ceil(y1) - Math.floor(y0), m, bld: b };
  });
  /* 0.8.0 (Rhea, 2026-12-15, 4:06 PM, on the sample farm: "the ground is completely different between the two"): an upper floor keeps the
     ground floor's own painted yard, so a building with no floor this high gets a frame of its own in which only its roof is painted */
  if (out === "below") for (const r of (floor.roofs ?? []).filter(r => r.bld != null && !Rs.some(R => R.bld === r.bld))) {
    const x0 = Math.max(0, r.x - m), y0 = Math.max(0, r.y - m), x1 = Math.min(place.cols, r.x + r.w + m), y1 = Math.min(place.rows, r.y + r.h + m);
    Rs.push({ x: Math.floor(x0), y: Math.floor(y0), w: Math.ceil(x1) - Math.floor(x0), h: Math.ceil(y1) - Math.floor(y0), m, bld: r.bld, roof: true, ...(r.flat ? { flat: true, box: { x: r.x, y: r.y, w: r.w, h: r.h } } : {}) });
  }
  /* review 0.8.0 R-4: a yard piece reaching over a frame's edge would be cut there by the join, so the frame it reaches into grows to hold
     it whole (with half a square to spare), as long as it stays on the map and clear of the other frames; a few passes, as growing can
     reach the next piece */
  const hits = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  /* (a watermill's race runs the map's height like a path: ground, painted across every frame, never grown round) */
  /* (castles part 2, slice D: a roof's frame is the roof alone, never grown: its ask must be the same on every level it shows on) */
  for (let pass = 0; pass < 3; pass++) for (const p of floor.pieces.filter(q => isYard(floor, q) && q.kind !== "race")) {
    const i = Rs.findIndex(R => insideH(R, p.x + p.w / 2, p.y + p.h / 2)), j = i >= 0 ? i : Rs.findIndex(R => hits(R, p)), R = Rs[j];
    if (!R || (R.roof && !R.flat) || (p.x >= R.x && p.y >= R.y && p.x + p.w <= R.x + R.w && p.y + p.h <= R.y + R.h)) continue;
    const x0 = Math.max(0, Math.min(R.x, Math.floor(p.x - 0.5))), y0 = Math.max(0, Math.min(R.y, Math.floor(p.y - 0.5)));
    const x1 = Math.min(place.cols, Math.max(R.x + R.w, Math.ceil(p.x + p.w + 0.5))), y1 = Math.min(place.rows, Math.max(R.y + R.h, Math.ceil(p.y + p.h + 0.5)));
    const G = { ...R, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    if (!Rs.some((Q, k) => k !== j && hits(G, Q))) Rs[j] = G;
  }
  /* castles part 2 (slice C): a wall tower or the gatehouse stands in the curtain, so its frame holds the wall round it (the curtain's
     stone, its walk with the braziers by the tower's doors, its parapet), its painting laid over the whole frame (`wall`; `box` the frame) */
  if (place.castle) for (const R of Rs) { const t = place.buildings?.find(b => b.id === R.bld)?.type; if (!R.roof && (t === "walltower" || t === "gatehouse")) { R.wall = true; R.box = { x: R.x, y: R.y, w: R.w, h: R.h }; } }
  return Rs;
}

/** 0.8.0: a piece of the yard (anything outside every room: an outside kind, or the trough or bench a yard puts down), painted by the frame
    its middle is in or else by the ground (review 0.8.0 R-3) */
export const isYard = (floor, p) => kindOf(p).outside || !floor.rooms.some(r => p.x < r.x + r.w && r.x < p.x + p.w && p.y < r.y + r.h && r.y < p.y + p.h);
/* half-open, so a middle on the line two site frames share is in one of them only (review 0.8.0 R-6) */
const insideH = (R, x, y) => x >= R.x && x < R.x + R.w && y >= R.y && y < R.y + R.h;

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
  /* castles part 2, slice D (a roof painted once): a roof's frame is seen from the lowest level its roof shows on, whichever level asks, so
     its photograph and its words are the same on every level and the store answers the second and third free (`roofHome`) */
  const home = roofHome(place, floor, R); if (home) floor = home.floor;
  const f = JSON.parse(JSON.stringify(floor));
  f.at = [(floor.at?.[0] ?? 0) + R.x, (floor.at?.[1] ?? 0) + R.y];   /* where its squares sit on the map (place.mjs `wallHeight`) */
  /* 0.8.0: a site's frame holds its own building only (the others are painted in theirs): its rooms, walls, openings, pieces, lights and
     stairs, and the yard's pieces whose middle is in the frame; the painter's words are that building's (a farmhouse, a barn) */
  const B = R.bld != null ? place.buildings?.find(b => b.id === R.bld) : null;
  if (R.bld != null) {
    /* 0.9.0 (Fable review 20, C1-1): a castle's walk over the gate is a flat stone top framed on its own; its frame keeps the wall's own
       rooms and walls round it, so the photograph shows the wall top there and not open ground */
    const own = x => x.bld === R.bld, wallToo = x => own(x) || (R.flat && (x.zone === "wall" || (x.bld == null && x.kind && x.a))) || (R.wall && x.bld == null && (x.zone === "wall" || (x.kind && x.a)));
    f.rooms = f.rooms.filter(wallToo); f.walls = f.walls.filter(wallToo); f.openings = f.openings.filter(own); f.lights = (f.lights ?? []).filter(own);
    /* a yard piece goes with the frame its middle is in, whoever's it is (frames never overlap, so it is painted once) */
    f.pieces = f.pieces.filter(p => isYard(floor, p) || ((R.flat || R.wall) && p.bld == null) ? !home && insideH(R, p.x + p.w / 2, p.y + p.h / 2) : own(p));   /* (a roof's frame: the roof alone) */
    if (f.roofs) f.roofs = f.roofs.filter(own);
    /* 0.8.2 (0.8.0 live: the miller's house's chimney didn't show on its roof from the mill's upper floor): a roof's frame keeps the stacks
       of its building, rising through the roof as they do on the ground floor */
    if (R.roof) f.pieces.push(...(place.floors[0]?.pieces ?? []).filter(p => p.kind === "chimney" && own(p)).map(p => ({ ...JSON.parse(JSON.stringify(p)), id: `${f.id}-${p.id}`, roofStack: true })));
  }
  for (const r of f.rooms) { r.x -= R.x; r.y -= R.y; }
  for (const w of f.walls ?? []) { w.a = pt(R, w.a); w.b = pt(R, w.b); }
  for (const o of f.openings ?? []) { o.a = pt(R, o.a); o.b = pt(R, o.b); }
  f.pieces = f.pieces.filter(p => inside(R, p.x + p.w / 2, p.y + p.h / 2)).map(p => ({ ...p, x: p.x - R.x, y: p.y - R.y }));
  f.lights = (f.lights ?? []).filter(l => inside(R, l.x, l.y)).map(l => ({ ...l, x: l.x - R.x, y: l.y - R.y }));
  /* 0.8.2: a flight's place kept bare for its close-up (place.mjs `forPainter`), in the frame's own squares, only the frame's own flights */
  if (f.later) f.later = home ? [] : f.later.filter(b => inside(R, b.x + b.w / 2, b.y + b.h / 2)).map(b => ({ ...b, x: b.x - R.x, y: b.y - R.y }));
  if (f.roofs) f.roofs = f.roofs.map(r => clip(R, r)).filter(Boolean);
  const yard = place.yard ? { ...place.yard, paths: (place.yard.paths ?? []).map(p => clip(R, p)).filter(Boolean) } : place.yard;
  const stairs = (place.stairs ?? []).filter(s => R.bld == null || s.bld === R.bld).map(s => ({ ...s, x: s.x - R.x, y: s.y - R.y }));
  const words = B ? { kind: B.kind, site: null, buildings: [B] } : {};
  return { place: { ...JSON.parse(JSON.stringify({ ...place, floors: [] })), cols: R.w, rows: R.h, floors: [f], yard, stairs, ...words }, floor: f };
}

/** Castles part 2, slice D (design doc "Painting changes that belong to this part": a roof painted once): how much darker a roof is laid for
    each storey further down it lies than on the level it was painted for (the darkening the painter was told in words before, "two storeys
    down", now laid by the module: paint.mjs `joinFrame`). */
export const ROOF_DIM = 0.88;
/** The roof a roof frame `R` (`roof`, not a flat wall top) paints on `floor`, and the level it is painted from: the lowest level the same
    roof (same building, same box) shows on. { roof, here, floor, storeys, dim } (`here` the roof on `floor`): `storeys` how many storeys further down it lies on `floor`
    than on that level, `dim` the factor its painting is laid at there. Null for any other frame. Pure. */
export function roofHome(place, floor, R) {
  if (!R?.roof || R.flat) return null;
  const same = (a, b) => a.bld === b.bld && !a.flat && a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
  const here = (floor.roofs ?? []).find(r => r.bld === R.bld && !r.flat); if (!here) return null;
  const up = [...place.floors].filter(f => (f.elev ?? 0) > 0).sort((a, b) => (a.elev ?? 0) - (b.elev ?? 0));
  const L = up.find(f => (f.roofs ?? []).some(r => same(r, here))) ?? floor, roof = (L.roofs ?? []).find(r => same(r, here)) ?? here;
  const storeys = Math.max(0, (here.below ?? 1) - (roof.below ?? 1));
  return { roof, here, floor: place.floors.find(f => f.id === L.id) ?? L, storeys, dim: Math.pow(ROOF_DIM, storeys) };
}
/** Which ask a frame is, for counting: a roof's frame is one ask whatever level shows it (`roofHome`); every other frame its own. Pure. */
export const askOf = (place, floor, R) => { const h = roofHome(place, floor, R); return h ? `roof|${R.bld}|${h.floor.id}|${h.roof.x},${h.roof.y},${h.roof.w},${h.roof.h}` : null; };

/** The floor with no building: only the yard's own pieces outside the frame (each painted once by the surround; inside the frame the
    building's painting covers them). Its walls, rooms, doors, lights and everything inside the frame are gone. */
export function yardOnly(floor, R) {
  /* 0.8.0: `R` may be a list of frames (a site): the ground keeps what lies outside every one of them, and on an upper floor the roofs of
     the buildings with no floor at that height (none of them is in a frame) */
  const Rs = Array.isArray(R) ? R : [R], out = (x, y) => !Rs.some(q => (Array.isArray(R) ? insideH : inside)(q, x, y));
  /* 0.9.0 live (the fort painted building by building): a castle's curtain, gate passage and stair base belong to no building, so the
     ground's own painting keeps them (they were left out, and the ward painted with no wall round it) */
  const wall = floor.rooms.some(r => r.zone === "wall" && !r.bld);
  return { ...floor, rooms: wall ? floor.rooms.filter(r => !r.bld) : [], walls: wall ? floor.walls.filter(w => !w.bld) : [], openings: wall ? floor.openings.filter(o => !o.bld) : [], lights: [], roofs: (floor.roofs ?? []).filter(r => Array.isArray(R) && out(r.x + r.w / 2, r.y + r.h / 2)),
    pieces: floor.pieces.filter(p => isYard(floor, p) && out(p.x + p.w / 2, p.y + p.h / 2)) };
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
  /* 0.8.0: an upper floor of a site: the farmyard seen from a storey up, with the roofs of the buildings that have no floor this high */
  if (floor.outside === "below") {
    /* 0.9.0 (C1-1): a castle's walk over its gate, painted as the wall's top, not as a roof */
    const flat = (floor.roofs ?? []).filter(r => r.flat);
    if (flat.length && flat.length === (floor.roofs ?? []).length) return [
      "Repaint this top-down render as a finished, realistic painted fantasy battle map, seen straight from above with no perspective and no tilt.",
      `It is the top of a stone curtain wall, seen from straight above: ${flat.map(r => r.label).join("; ")}. The wall top runs on unbroken from edge to edge of the render where it shows the wall's grey stone: level flagstones, the crenellated parapet along its outer edge exactly where the render shows it, and no steps, gap, hole, opening or passage anywhere on it.`,
      `Beside the wall, far below and a little darker, the ground: ${place.yard?.groundWords ?? "grass"} and dirt paths exactly where the render shows them.`,
      ...(() => { const on = floor.pieces.filter(p => !p.stair && p.kind !== "stairwell"); return on.length ? [`On the wall top, each once and exactly where the render shows it: ${on.map(p => p.label).join("; ")}.`] : []; })(),
      /* 0.9.0 (Fable review 22, C3-5: the top over the gate came out a dark patch of cobbles and moss, its merlons smaller than the walk's) */
      "The wall top over the gate is the very same walk as on either side of it: the same pale grey flagstones, the same size, colour and light, and the same merlons, with no cobbles, moss, darker patch or seam where it meets them.",
      "There is NO other building, roof, furniture or door anywhere in this picture.",
      "Light: soft, even daylight from straight above.",
      "Style: rich painted textures; edges are made by colour and shadow, as in a gouache or oil painting, with no drawn lines and no black ink outlines. No grid lines, no text, no labels, no border, no frame."
    ].join("\n");
    const roofs = (floor.roofs ?? []).map(r => `${r.label} exactly where the render shows it${(r.below ?? 1) > 1 ? ` (${r.below} storeys down)` : ""}`);
    const stacks = floor.pieces.filter(p => p.kind === "chimney" && p.roofStack);
    return [
      "Repaint this top-down render as a finished, realistic painted fantasy battle map, seen straight from above with no perspective and no tilt.",
      `It is the open air outside an upper floor, looking straight down a storey or two onto the yard: ${place.yard?.groundWords ?? "grass"} and dirt paths exactly where the render shows them, a little darker and softer than ground close by${roofs.length ? `, and ${roofs.join("; ")}` : ""}.`,
      /* 0.8.0 live: the inn's stable roof and the miller's house roof came out as lawn: the roof is named as the main thing, filling its outline */
      /* 0.8.2: a roof's chimney, counted, where the render shows its stack */
      ...(stacks.length ? [`Chimneys: exactly ${["one", "two", "three", "four"][stacks.length - 1] ?? stacks.length}: ${stacks.map(p => `${p.label.replace(/^the /, "the top of the ")}, rising through the roof exactly where the render shows a stone stack, with its capped top and a little soot`).join("; ")}. No other chimney or stack anywhere.`] : []),
      /* 0.9.0 (Fable review 22, C3-1: the stable's shaded slope came out as turf): both slopes said as shingles */
      ...(roofs.length ? [`${roofs.length > 1 ? "Each roof" : "The roof"} is a pitched roof of old wooden shingles seen from above, with its ridge and courses of shingles, and fills exactly the shape the render shows, edge to edge: both slopes, the sunlit one and the shaded, darker one, are shingles from the ridge to the eaves, and it is never grass, ground, a garden or a floor, and no bigger or smaller than the render shows.`] : []),
      `There is NO other building anywhere in this picture: no walls, no floor, no rooms and no furniture${stacks.length ? "" : " and no chimney"}. Paint nothing${roofs.length ? " else" : ""} where the render shows plain ground.`,
      "Light: soft, even daylight from straight above.",
      "Style: rich painted textures; edges are made by colour and shadow, as in a gouache or oil painting, with no drawn lines and no black ink outlines. No grid lines, no text, no labels, no border, no frame."
    ].join("\n");
  }
  const counts = new Map(); for (const p of floor.pieces.filter(q => kindOf(q).outside)) counts.set(p.label, (counts.get(p.label) ?? 0) + 1);
  const outside = [...counts].map(([label, n]) => (n > 1 ? `${label} (${n} of them)` : label));
  const sw = place.yard?.season ? (place.yard.groundWords && place.yard.ground !== "grass" ? SEASON_WORDS[place.yard.season].replace(/\bgrass\b/g, "growth") : SEASON_WORDS[place.yard.season]) : null;
  const season = sw ? ` The season is ${sw}.` : "";
  return [
    `Repaint this top-down render of open ground${place.castle ? " round a walled fort" : ""} as a finished, realistic painted fantasy battle map, seen straight from above with no perspective and no tilt.`,
    `It is only the ground: ${place.yard?.groundWords ?? "grass"}, with the dirt paths exactly where the render shows them${outside.length ? `, and ${outside.join(", ")}, each once where the render shows it${place.castle ? " and exactly the size it shows" : ""}` : ""}.${season}`,
    ...(place.castle && floor.rooms.some(r => r.zone === "wall") ? [
      `And the fort's curtain wall round the ward, ${place.castle.stone}, seen from straight above as its top: level flagstones with a crenellated parapet along its outer edge, filling exactly the grey band the render shows, never wider or narrower, with no steps on it; the gate passage through it where the render shows the gap, its floor worn flagstones (the game draws the gate's leaves: paint no gate or door); and the flight of stone steps against the wall's inner face, on its solid stone base, exactly where the render shows them.`,
      `Inside the wall the ward is ${place.lived === false ? "rank grass and weeds over old trodden earth" : "trampled bare earth and worn, patchy grass"}, with no shrubs, bushes or trees. There is NO other building in this picture: where the render shows plain ground, inside or outside the wall, paint plain ground: no other walls, no roof, no floor, no shed, no fence and no foundations.`] : [
    "There is NO building anywhere in this picture: no walls, no floor, no roof, no ruins, no foundations, no fence and no stones in a line. Where the render shows plain grass, paint plain grass, with only small natural changes: a few wildflowers, a worn patch, a stone or two."]),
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

/** 0.8.0: frame `fi` of a floor's paint record (`floors.<id>` of the place flag), ready to paint and join: its own R, photo and pad over
    the floor's shared ground; `surround` is the picture it is laid on (the painted ground for the first frame, the last join for the next),
    `last` whether it is the floor's last. A 0.7.1 scene's one frame (no `list`) is frame 0. Null when there is no such frame. */
export function frameAt(fl, fi = 0) {
  const f = fl?.frame; if (!f) return null;
  const L = Array.isArray(f.list) && f.list.length ? f.list : [{ R: f.R, photo: f.photo, pad: f.pad }], e = L[fi];
  if (!e) return null;
  return { ...f, ...e, fi, count: L.length, last: fi === L.length - 1, surround: fi === 0 ? f.surround : f.base };
}

/** 0.9.0 (the castles design: "the Build dialog says before it starts how many paintings the place needs"): the paintings a build asks
    for, { least, most }: each floor's one picture, or its ground (on a framed ground floor) and one a frame; each flight's close-ups; at
    most one repaint of each floor or frame and three tries of a flight. */
export function paintCount(place) {
  /* 0.9.0 (cheaper painting): split as the estimate needs it (store.mjs `estimate`): `checked` the asks that carry the look and may be
     repainted, `plain` the ground round the frames and a roof's frame (no look), `flights` the stairs; `least` and `most` as before */
  let least = 0, most = 0, checked = 0, plain = 0;
  /* castles part 2, slice D: a roof shown on several levels is one ask, answered from the store after its first (`askOf`) */
  const once = new Set();
  for (const f of place.floors) {
    const all = framesOf(place, f), Rs = all.filter(R => { const k = askOf(place, f, R); if (!k) return true; if (once.has(k)) return false; once.add(k); return true; });
    const ground = all.length && (f.outside ?? "yard") !== "below" ? 1 : 0;
    const n = Rs.length || (all.length ? 0 : 1), roofs = Rs.filter(R => R.roof).length; least += n + ground; most += 2 * n + ground;
    checked += n - roofs; plain += roofs + ground;
  }
  const st = (place.stairs ?? []).filter(s => !s.spiral).length; least += st; most += 3 * st;   /* (castles part 2: a spiral stair is painted in its floor, no sheet) */
  return { checked, plain, flights: st, least, most };
}
