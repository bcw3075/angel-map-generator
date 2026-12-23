/* Castle roofs from one painted sheet (castles part 3, run 2; the design's "Fewer paintings", item 2). Before, every building's roof in a
   castle was its own painting (one ask each, shown on every higher level from the store). Now one plain gable roof is painted once ever for
   each roofing material and condition look (the "roof sheet"), from a fixed photograph of a standard swatch that holds nothing of any castle
   (not its seed, layout, size or land), so the store answers every later castle free; the module lays each roof of the model from the
   sheet's own parts by nine-slice at a constant scale (never stretched): the slopes' fields tiled, the ridge strip along the ridge, the
   eave edges along the eaves, the gable edges at the gable ends, the corners from the corners. A roof's ridge runs along its longer side
   (a square roof: along x) by rule, in the model (castle.mjs) and here, so the ridge's direction is never the painter's choice.
   Where the sheet's parts are is known from the swatch's own geometry (we rendered it), never found by image analysis; a small inset keeps
   a painter's slightly wandering edge from putting grass on a roof.
   Pure but `layRoofs`, which draws on a 2D canvas it is handed (no Foundry globals): the unit tests run the geometry and the laying in Node. */

/** The swatch (squares): a roof 12 along its ridge by 10 deep, its ridge along x through the middle, with two squares of plain ground round
    it: the planner's numbers. Photographed at the scale frames are (64 pixels a square). */
export const SWATCH = { roof: { x: 2, y: 2, w: 12, h: 10 }, margin: 2, cols: 16, rows: 14 };
/** Where the sheet's parts are taken from (squares): `IN` the inset from the swatch roof's own edge (a painter's edge may wander), `E` the
    eave band's depth, `G` the gable band's, `R` the ridge strip's half width. The slope fields lie between the bands (so a little inside the
    roof), the edges come from the edge bands. */
export const BANDS = { IN: 0.15, E: 0.75, G: 0.75, R: 0.5 };

/** What a roof is covered with: its own `cover` (0.14.0, surroundings.mjs), else read from its label (a keep says it: "of stone slabs", "of slate",
    "of thatch"); wooden shingles where it says nothing, as every roof before 0.14.0 was. */
export const coveringOf = r => { if (r.cover && COVERING[r.cover]) return r.cover; const L = String(r.label ?? ""); return /thatch/.test(L) ? "thatch" : /slate/.test(L) ? "slate" : /stone slab/.test(L) ? "slabs" : "shingles"; };
/** The coverings in the painter's words: what it is of, and what its slopes are made of. */
export const COVERING = {
  shingles: ["old wooden shingles seen from above, in courses", "shingles"],
  slabs: ["thick grey stone slabs seen from above, laid in overlapping courses, the biggest along the eaves and smaller toward the ridge, mossy at the edges", "stone slabs"],
  slate: ["blue-grey slates seen from above, in small even courses", "slates"],
  thatch: ["thick straw thatch seen from above, combed down the slope from the ridge, with a stitched ridge", "thatch"],
  tile: ["small red-brown clay tiles seen from above, in even courses, each tile a little lighter or darker than the next, with a paler line of ridge tiles", "clay tiles"],
  board: ["wide weathered grey-brown boards seen from above, laid side by side and running down the slope from the ridge to the eaves, of uneven widths", "boards"],
  sod: ["old turf laid as a roof, seen from above: short tufted grass and moss, green going to dry yellow, held along its eaves by a kerb of flat stones", "turf inside its stone kerb"],
  reed: ["thick grey-brown reed thatch seen from above, smooth and close, combed down the slope, cut straight along its eaves, with a darker ridge cap", "reed thatch"],
  earth: ["pale packed earth, smoothed level by hand, inside a low raised rim of darker mud brick, the round ends of its roof beams showing in a row along its long sides and a wooden rain spout or two past them: the top of a building, not a yard or a room", "packed earth"]
};
/** The same in a few words, for a roof named among others. */
export const COVER_SHORT = { shingles: "roofed with split wooden shingles, weathered grey-brown", slabs: "roofed with grey stone slabs", slate: "roofed with blue-grey slates", thatch: "thatched with straw", tile: "roofed with small red-brown clay tiles",
  board: "roofed with weathered boards running down the slope", sod: "roofed with old tufted, yellowing turf inside a stone kerb (a roof, not a lawn)", reed: "thatched with grey-brown reed", earth: "of smooth pale packed earth, the ends of its roof beams showing in a row along its long sides and a wooden rain spout or two past them (the top of a building, not a yard)" };

/** What years with nobody there do to each covering, after its words. */
export const COVER_OLD = { shingles: "mossy, some slipped or gone", slabs: "mossy, a few slipped", slate: "mossy, a few slipped or gone", thatch: "grey and sagging, moss on it, worn thin in patches", tile: "mossy, a few slipped or gone", board: "grey, mossy, a few warped or gone",
  sod: "grown rank and sagging", reed: "grey and sagging, moss on it, worn thin in patches", earth: "cracked, weeds along its rim" };

/** The roofing material by the castle's means: wooden shingles at every means, today's words (no other material has been asked for). */
export const MATERIAL = { humble: "shingles", comfortable: "shingles", grand: "shingles" };
/** The condition look of a sheet (the castle's condition): one line of the sheet's words each. */
export const LOOKS = {
  kept: "The shingles are old and weathered, a soft grey-brown, but whole and sound, in even courses.",
  worn: "The shingles are old and weathered, a soft grey-brown, with a few patches of moss and lichen and some newer, paler shingles patched in, still whole.",
  abandoned: "The roof has long been left untended: dark, weathered shingles thick with moss and lichen, some cracked or slipped out of their courses, but no holes through it and nothing growing tall on it."
};
/** The sheet a castle's roofs are laid from: its material by the means and its look by the condition (a ruin's is abandoned). Pure. */
export function sheetFor(means, condition) {
  const material = MATERIAL[means] ?? "shingles", look = LOOKS[condition] ? condition : condition === "crumbling" || condition === "fallen" ? "abandoned" : "kept";
  return { id: `${material}-${look}`, material, look };
}
/** The sheet of a castle place (its brief's means and condition), or null for a place whose roofs aren't laid from a sheet. Pure. */
export const sheetOfPlace = place => (place?.roofs === "sheet" ? sheetFor(place.brief?.means, place.brief?.condition) : null);

/** The ridge of a roof rectangle: along its longer side, along x when it is square. Pure. */
export const ridgeOf = r => (r.w >= r.h ? "x" : "y");

/** 0.9.2: a roof as it is modelled, the one reading of it for the photograph (render.mjs `pitchedRoof`) and the painter's words: `form`
    (gable, hip, leanto or flat; a lean-to with nothing to lean on is a gable), `high` a lean-to's high side ("n", "s", "w", "e": where the
    floor's rooms stand against it, the taller wall), `along` whether the ridge runs left to right (the builder's `ridge`, else the longer side;
    a lean-to's along its high edge). Pure. */
/* (a keep's lean-to names its own high side, `r.high`: the yard wall it leans on has no room on this floor) */
export function roofShape(r, floor) {
  if (r.flat || r.form === "flat") return { form: "flat", high: null, along: r.w >= r.h };
  const on = (x, y) => (floor?.rooms ?? []).some(q => x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h);
  const high = r.form === "leanto" ? r.high ?? ["n", "s", "w", "e"].find(sd => [0.3, 0.7].some(f => { const [x, y] = { n: [r.x + r.w * f, r.y - 0.5], s: [r.x + r.w * f, r.y + r.h + 0.5], w: [r.x - 0.5, r.y + r.h * f], e: [r.x + r.w + 0.5, r.y + r.h * f] }[sd]; return on(x, y); })) ?? null : null;
  return { form: r.form === "leanto" && !high ? "gable" : r.form ?? "gable", high, along: high ? high === "n" || high === "s" : r.ridge && r.form !== "hip" ? r.ridge !== "y" : r.w >= r.h };   /* (a hip's ridge always lies along its longer side) */
}
/** The chimney stacks that stand on the lower roofs a floor looks down on (0.15.0, surroundings.mjs `stampRoofs` writes them on each roof), as the
    pieces the photograph draws, the words count and the checks know; none on a place from before. Pure. */
export const roofStacks = floor => (floor?.roofs ?? []).flatMap(r => (r.stacks ?? []).map(s => ({ ...s, kind: "chimney", roofStack: true, over: r.label })));
/** A pitched roof's form in the picture's own terms, "" for a flat one. Pure. */
export function roofWords(r, floor) {
  const { form, high, along } = roofShape(r, floor), way = along ? "left to right" : "top to bottom";
  if (form === "flat") return r.flat ? "" : "a flat roof with a low rim of mud brick round it";
  if (form === "leanto") return `${/^the lean-to roof/.test(r.label ?? "") ? "" : "a lean-to roof, "}high against the wall along its ${{ n: "top", s: "bottom", w: "left", e: "right" }[high]} edge${/sloping down/.test(r.label ?? "") ? "" : " and sloping down away from it"}`;
  if (form === "hip") return (along ? r.w - r.h : r.h - r.w) < 0.5 ? "a hipped roof, its four slopes meeting at a point" : `a hipped roof, its short ridge running ${way}`;
  return `a gabled roof, its ridge running ${way}`;
}

/** The swatch as a place of its own, one upper floor with the one roof a storey down on plain grass: nothing of any castle in it, so its
    photograph and words are the same for every castle of the same sheet. Pure. */
export function swatchPlace(sheet) {
  const R = SWATCH.roof;
  const floor = { id: "upper", name: "Upper floor", elev: 10, height: 10, outside: "below", rooms: [], walls: [], openings: [], pieces: [], lights: [],
    roofs: [{ ...R, label: "the roof", below: 1, bld: "sheet", ridge: "x" }] };
  return { schema: 2, id: `roofsheet-${sheet.id}`, name: "roof sheet", kind: "roof sheet", condition: sheet.look, cols: SWATCH.cols, rows: SWATCH.rows,
    buildings: [], stairs: [], yard: { ground: "grass", paths: [] }, floors: [floor] };
}

/** The painter's words for a sheet: today's words for a roof's frame (frame.mjs `surroundPrompt`) said for one plain rectangular roof, its
    ridge left to right along the middle, nothing on it; and the sheet's look. Pure. */
export function sheetPrompt(sheet) {
  return [
    "Repaint this top-down render as a finished, realistic painted fantasy battle map, seen straight from above with no perspective and no tilt.",
    "It is one plain rectangular roof, seen from straight above a storey down, standing on open grass that fills the rest of the picture, a little darker and softer than ground close by.",
    "The roof is a pitched gable roof of old wooden shingles seen from above, with one straight ridge running left to right exactly along its middle where the render shows it, and courses of shingles running parallel to the ridge. It fills exactly the rectangle the render shows, edge to edge: both slopes, the sunlit one and the shaded, darker one, are shingles from the ridge to the eaves, and it is never grass, ground, a garden or a floor, and no bigger or smaller than the render shows.",
    LOOKS[sheet.look] ?? LOOKS.kept,
    "The roof is plain all over, the same from one gable end to the other: no chimney, no dormer, no skylight, hatch, vent or ladder, nothing standing or lying on it, no ridge tiles of another colour and no change of pattern along it; its straight eaves and gable ends are clean edges against the grass.",
    "There is NO other building anywhere in this picture: no walls, no floor, no rooms, no furniture and no paths. Paint nothing else where the render shows plain grass.",
    "Light: soft, even daylight from straight above.",
    "Style: rich painted textures; edges are made by colour and shadow, as in a gouache or oil painting, with no drawn lines and no black ink outlines. No grid lines, no text, no labels, no border, no frame."
  ].join("\n");
}

/* a small stable hash, for each roof's own tiling offset */
const hashOf = str => [...String(str)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);

/** The sheet's parts, in the swatch's squares (the whole picture, margin included): `u` along the ridge, `v` across it. Each band is
    [from, to]: the gable ends, the slope field along the ridge, the eaves, the two slopes and the ridge strip across it. Pure. */
export function sheetParts() {
  const R = SWATCH.roof, { IN, E, G, R: r } = BANDS, mid = R.y + R.h / 2;
  return { u: { gableA: [R.x + IN, R.x + IN + G], field: [R.x + IN + G, R.x + R.w - IN - G], gableB: [R.x + R.w - IN - G, R.x + R.w - IN] },
    v: { eaveA: [R.y + IN, R.y + IN + E], slopeA: [R.y + IN + E, mid - r], ridge: [mid - r, mid + r], slopeB: [mid + r, R.y + R.h - IN - E], eaveB: [R.y + R.h - IN - E, R.y + R.h - IN] } };
}

/** One axis of the nine-slice: the target run of `L` squares laid in pixels (`kl` the level's pixels a square, `ks` the sheet's) from the
    sheet's bands along it: the two end bands (`a`, `b`: gables or eaves) at their own size, the middle tiled from `field` (wrapping, starting
    `off` squares into it), or, across a ridge, two tiled fields either side of the ridge strip. A run too short for its end bands takes a
    share of each, cut, never squeezed. Returns segments { d0, d1 (target pixels, whole), s0 (sheet pixels), band }; each segment's sheet
    width is (d1 - d0) * ks / kl: one scale everywhere. Pure. */
export function axisSegs(L, kl, ks, ends, fields, offs) {
  const out = [], D = Math.round(L * kl), px = sq => Math.round(sq * kl), len = b => b[1] - b[0];
  /* the end bands and a fixed middle strip (the ridge) at their own depth, each cut by the same share when the run is too short; the tiled
     fields share what is left */
  const fixed = fields.filter(f => f.fixed).reduce((m, f) => m + len(f.band), 0), ends0 = len(ends[0].band) + len(ends[1].band);
  const k = Math.min(1, L / (ends0 + fixed)), free = Math.max(0, L - k * (ends0 + fixed)), tiled = fields.filter(f => !f.fixed);
  const pieces = [{ ...ends[0], len: k * len(ends[0].band), at: "start" },
    ...fields.map(f => (f.fixed ? { ...f, len: k * len(f.band), at: "middle" } : { ...f, len: free / tiled.length, tile: true, off: offs[tiled.indexOf(f)] ?? 0 })),
    { ...ends[1], len: k * len(ends[1].band), at: "end" }];
  let at = 0;
  for (const p of pieces) {
    const d0 = px(at), d1 = Math.min(D, px(at + p.len)); at += p.len;
    if (d1 <= d0) continue;
    const span = (d1 - d0) * ks / kl;
    if (!p.tile) {
      /* a band laid from its outer edge (cut, it keeps that edge: the first band its start, the last its end); a middle strip from its middle */
      const s0 = p.at === "end" ? p.band[1] * ks - span : p.at === "middle" ? ((p.band[0] + p.band[1]) / 2) * ks - span / 2 : p.band[0] * ks;
      out.push({ d0, d1, s0, band: p.name });
      continue;
    }
    /* a field tiled by wrapping (never mirrored), from its own offset */
    const F0 = p.band[0] * ks, F1 = p.band[1] * ks, F = F1 - F0;
    let s = F0 + ((((p.off * ks) % F) + F) % F), d = d0;
    while (d < d1) {
      let room = (F1 - s) * kl / ks;
      if (room < 1 - 1e-9) { s = F0; room = F * kl / ks; }
      const e = Math.min(d1, d + Math.floor(room + 1e-9));
      out.push({ d0: d, d1: e, s0: s, band: p.name, tile: true });
      s += (e - d) * ks / kl; d = e;
    }
  }
  return out;
}

/** The nine-slice of one roof: draw operations from the sheet (cropped to the swatch's map, `ks` pixels a square) onto a canvas of the
    roof turned so its ridge runs along u (`W` squares along the ridge, `D` across, at `kl` pixels a square). `seed` (from the roof's box)
    picks each roof's own tiling offsets, so neighbours don't show the same patch side by side. Returns { w, h (pixels), ops: [{ sx, sy, sw,
    sh, dx, dy, dw, dh, u, v }] }: every op's sw / dw and sh / dh is ks / kl. Pure. */
export function sliceOps(W, D, kl, ks, seed = 0) {
  const P = sheetParts(), h = hashOf(seed), F = P.u.field[1] - P.u.field[0], FA = P.v.slopeA[1] - P.v.slopeA[0], FB = P.v.slopeB[1] - P.v.slopeB[0];
  const offs = [((h % 997) / 997) * F, (((h >>> 10) % 991) / 991) * FA, (((h >>> 20) % 983) / 983) * FB];
  const us = axisSegs(W, kl, ks, [{ band: P.u.gableA, name: "gableA" }, { band: P.u.gableB, name: "gableB" }], [{ band: P.u.field, name: "field" }], [offs[0]]);
  const vs = axisSegs(D, kl, ks, [{ band: P.v.eaveA, name: "eaveA" }, { band: P.v.eaveB, name: "eaveB" }], [{ band: P.v.slopeA, name: "slopeA" }, { band: P.v.ridge, name: "ridge", fixed: true }, { band: P.v.slopeB, name: "slopeB" }], [offs[1], offs[2]]);
  const ops = [];
  for (const a of us) for (const b of vs) ops.push({ sx: a.s0, sy: b.s0, sw: (a.d1 - a.d0) * ks / kl, sh: (b.d1 - b.d0) * ks / kl, dx: a.d0, dy: b.d0, dw: a.d1 - a.d0, dh: b.d1 - b.d0, u: a.band, v: b.band });
  return { w: Math.round(W * kl), h: Math.round(D * kl), ops };
}

/** A roof laid in the level's pixels: its box (squares), whether it is turned (ridge along y: the sheet turned a quarter), and the canvas
    transform that puts the sliced roof (u along the ridge, v across) on it. `light`: the side the scene is lit from (its flag; a scene built
    before 0.13.0 has none and was lit from the south-east), so a level joined again matches the levels beside it. Pure. */
export function roofPlacement(roof, s, light = "nw") {
  const turned = (roof.ridge ?? ridgeOf(roof)) === "y", x0 = Math.round(roof.x * s), y0 = Math.round(roof.y * s), x1 = Math.round((roof.x + roof.w) * s), y1 = Math.round((roof.y + roof.h) * s);
  /* the sliced canvas is exactly the box's pixels: along x it is the box; turned, a quarter counter-clockwise: u runs up, v runs left to right, so the sheet's
     lit slope (its north one) lies to the west, the light's side (render.mjs `SUN`); in a scene lit from the east a quarter clockwise, to the east */
  return { W: turned ? roof.h : roof.w, D: turned ? roof.w : roof.h, px: { x0, y0, w: x1 - x0, h: y1 - y0 }, turned,
    transform: !turned ? [1, 0, 0, 1, x0, y0] : light.includes("w") ? [0, -1, 1, 0, x0, y1] : [0, 1, -1, 0, x1, y0] };
}

/** Lays roofs on a level's picture `g` (a 2D context, `s` pixels a square) from a sheet (`sheet`, the painted swatch cropped to its map,
    any drawable with `width`), each roof { x, y, w, h, ridge, dim }: sliced at the level's scale, turned when its ridge runs along y, then
    darkened by `dim` (frame.mjs `ROOF_DIM` a storey below the swatch's one), the eaves its sharp edge. `mk(w, h)` makes a scratch canvas;
    `light` as roofPlacement's. Returns how many were laid. */
export function layRoofs(g, s, sheet, roofs, mk, light = "nw") {
  const ks = sheet.width / SWATCH.cols; let n = 0;
  for (const r of roofs) {
    const P = roofPlacement(r, s, light), cut = sliceOps(P.W, P.D, s, ks, `${r.x},${r.y},${r.w},${r.h}`);
    const c = mk(cut.w, cut.h), cg = c.getContext("2d"); cg.imageSmoothingQuality = "high";
    for (const o of cut.ops) cg.drawImage(sheet, o.sx, o.sy, o.sw, o.sh, o.dx, o.dy, o.dw, o.dh);
    g.save(); g.beginPath(); g.rect(P.px.x0, P.px.y0, P.px.w, P.px.h); g.clip();
    g.setTransform(...P.transform); g.drawImage(c, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0);
    if (r.dim < 1) { const v = Math.round(255 * r.dim); g.globalCompositeOperation = "multiply"; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(P.px.x0, P.px.y0, P.px.w, P.px.h); }
    g.restore(); n++;
  }
  return n;
}
