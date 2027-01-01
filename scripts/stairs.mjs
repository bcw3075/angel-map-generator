/* Painted stairs that line up and match (0.4.1).
   Google painted a flight two rows deep and a stairwell half a square off its squares, and a flight below looked nothing like its stairwell
   above (Rhea, 2026-12-10, 10:33 PM: "They need to line up exactly, and they should look like they match on the floors"). Stairs drawn by
   code looked flat (11:42 PM: "very flat, don't have any direction on them and just poorly drawn"). So, once every floor is painted and
   checked, each flight gets a close-up pass (Rhea, 2026-12-11, 12:08 AM, on the sample: "It's better"):
   - a sheet of two close-ups is cut from the two paintings, the floor below on top and the floor above under it, each five squares by
     three round the flight, turned so the flight runs left to right with its foot at the left; the flight's own squares are covered by a
     plain drawing of its steps, light where they are high (a placeholder, never the finished stairs);
   - the bridge's painter repaints the sheet (one ask on the scene's paint flag, `stairs` naming the flight), told the direction: rising to
     the right below, falling into shadow to the left above, the railing round three sides and the head open;
   - the two painted close-ups go back on exactly the squares they came from, with soft edges, and each level shows the new picture.
   The geometry here is pure (unit-tested); the canvas work runs on the asking GM's page. */
import { ID, FLAG } from "./ids.mjs";
import { upload, levelOf, levelGone } from "./writer.mjs";
import { SQ_FT, WALL_T, hasCloseUp } from "./place.mjs";
import { stairSetting } from "./lived.mjs";
import { sendAsk, modeOf, mayAsk, mine, still as stillOurs, freshAnswer } from "./store.mjs";
import { rectsOfSheet, SHEET_FEATHER } from "./mask.mjs";

/** The sheet sent to the painter, in pixels: two panels of 5 by 3 squares, PANEL px a square, a gap between; 900 by 1125 is 4:5. */
export const SHEET = { sq: 180, w: 900, panelH: 540, gap: 45, h: 1125, aspect: "4:5", wide: 1 };
/** 0.7.1: a flight two squares wide (a grand crypt's stair): panels of 5 by 4 squares, 160 px a square; 800 by 1422 is 9:16. */
export const SHEET2 = { sq: 160, w: 800, panelH: 640, gap: 142, h: 1422, aspect: "9:16", wide: 2 };
/** The sheet a flight's close-ups go on, by its width. */
export const sheetOf = flight => (Math.min(flight.w, flight.h) >= 2 ? SHEET2 : SHEET);
/** How soft the edge of a close-up put back is, in squares. */
export const FEATHER = 0.14;
/** How far past the flight's own squares the painted close-up is laid on (squares): room for its railings and side boards, and no more.
    Test build 2: with the whole close-up laid on, Google's stairwell on the upper floor ran 0.7 of a square past its squares (Rhea: the
    stairs must line up exactly), so what lies past this margin stays the floor's own painting, which is painted without its stairs. */
export const MARGIN = 0.35;
/** 0.4.2: the margin at the flight's two ends (foot and head), in squares. The railings run along the sides; past the ends there is only
    floor, and on the 0.4.1 house the hall flight's foot ran about a third of a square past its squares inside the old margin. */
export const END = 0.2;
/** The part of the picture (squares) that a flight's painted close-up is laid on: MARGIN along its sides, END at its ends. */
export const pasteBox = flight => { const horiz = flight.w >= flight.h, mx = horiz ? END : MARGIN, my = horiz ? MARGIN : END;
  return { x: flight.x - mx, y: flight.y - my, w: flight.w + 2 * mx, h: flight.h + 2 * my }; };
/** 0.4.2 (Rhea, 2026-12-11, 11:06 AM, on the 0.4.1 stairs: "just make sure they don't cover the walls"): the part laid on never covers a
    wall. `floor` is the model's floor the close-up goes on; walls run on grid lines, as thick as render.mjs builds them (WALL_T). Each side
    of the paste box stops at the near face of a wall parallel to it inside the margin (so nothing past a wall is laid on either), and
    every wall's band that still crosses the box is cut out (`cuts`, rectangles in squares, each its wall's band and half a thickness past
    its ends, as the render closes corners). Pure. */
export function pasteArea(flight, floor) {
  const box = pasteBox(flight), cuts = [];
  let x0 = box.x, y0 = box.y, x1 = box.x + box.w, y1 = box.y + box.h;
  const fx0 = flight.x, fy0 = flight.y, fx1 = flight.x + flight.w, fy1 = flight.y + flight.h;
  for (const w of floor?.walls ?? []) {
    const t = (WALL_T[w.kind] ?? WALL_T.inner) / SQ_FT, h = t / 2;
    const ax = Math.min(w.a[0], w.b[0]), bx = Math.max(w.a[0], w.b[0]), ay = Math.min(w.a[1], w.b[1]), by = Math.max(w.a[1], w.b[1]);
    /* a wall parallel to a side, on the flight's edge or out in the margin, moves that side in to its near face; one standing inside the
       flight's span (a wall ending at its side) is left to the cuts */
    /* only a wall alongside the flight itself moves a side; one that merely reaches the margin past an end is cut out instead (review) */
    if (ay === by) {
      if (bx <= fx0 + 1e-6 || ax >= fx1 - 1e-6) continue;
      if (ay <= fy0 + 1e-6 && ay > y0 - h) y0 = Math.max(y0, ay + h);
      else if (ay >= fy1 - 1e-6 && ay < y1 + h) y1 = Math.min(y1, ay - h);
    } else if (ax === bx) {
      if (by <= fy0 + 1e-6 || ay >= fy1 - 1e-6) continue;
      if (ax <= fx0 + 1e-6 && ax > x0 - h) x0 = Math.max(x0, ax + h);
      else if (ax >= fx1 - 1e-6 && ax < x1 + h) x1 = Math.min(x1, ax - h);
    }
  }
  for (const w of floor?.walls ?? []) {
    const t = (WALL_T[w.kind] ?? WALL_T.inner) / SQ_FT, h = t / 2;
    const r = { x: Math.min(w.a[0], w.b[0]) - h, y: Math.min(w.a[1], w.b[1]) - h, w: Math.abs(w.b[0] - w.a[0]) + t, h: Math.abs(w.b[1] - w.a[1]) + t };
    if (r.x < x1 && r.x + r.w > x0 && r.y < y1 && r.y + r.h > y0) cuts.push(r);
  }
  return { box: { x: x0, y: y0, w: Math.max(0, x1 - x0), h: Math.max(0, y1 - y0) }, cuts };
}
/** The check on a painted sheet (test build 4): on test build 3's house Google painted one stairwell a third of a square wider than its
    placeholder, so the part laid on ended in a soft edge across the steps. Everything outside the placeholders was to stay as it was, so
    the bands just outside each placeholder (`from` to `to` squares out, one a side) are compared with the sheet as sent, on a sheet shrunk
    `k` times. Measured on that house: 2.6 to 9.7 for the eleven good sides, 15 for a pale strip that showed, 47 for the wide stairwell.
    A sheet over `limit` is asked again, `TRIES` times at most; the best one is laid on. */
export const SPILL = { from: 0.25, to: 0.6, limit: 12, k: 5 };
export const TRIES = 3;
/** How far a painted sheet strays outside its two placeholders: the mean difference (0 to 255) from the sheet as sent in the band on each
    side of each placeholder, and the worst of them. `sent` and `painted` are the two sheets' RGBA pixels, both shrunk to `w` by `h`
    (the sheet's size over `SPILL.k`). Pure. */
export function spillOf(sent, painted, w = SHEET.w / SPILL.k, h = SHEET.h / SPILL.k, sh = SHEET) {
  const k = w / sh.w, a = SPILL.from * sh.sq * k, b = SPILL.to * sh.sq * k;
  const band = (x0, y0, x1, y1) => {
    let sum = 0, n = 0;
    for (let y = Math.max(0, Math.round(y0)); y < Math.min(h, Math.round(y1)); y++) for (let x = Math.max(0, Math.round(x0)); x < Math.min(w, Math.round(x1)); x++) {
      const i = (y * w + x) * 4; sum += Math.abs(sent[i] - painted[i]) + Math.abs(sent[i + 1] - painted[i + 1]) + Math.abs(sent[i + 2] - painted[i + 2]); n += 3;
    }
    return n ? Math.round((sum / n) * 10) / 10 : 0;
  };
  const panels = [0, 1].map(i => { const r = placeholder(i, sh), x = r.x * k, y = r.y * k, rw = r.w * k, rh = r.h * k;
    return { top: band(x, y - b, x + rw, y - a), bottom: band(x, y + rh + a, x + rw, y + rh + b), left: band(x - b, y, x - a, y + rh), right: band(x + rw + a, y, x + rw + b, y + rh) }; });
  return { worst: Math.max(...panels.flatMap(o => Object.values(o))), panels };
}

/** Which close-up strayed most in a `spillOf` answer: 0 the floor below (the stairs), 1 the floor above (the stairwell). */
export const worstSide = sp => { const m = sp.panels.map(o => Math.max(...Object.values(o))); return m[1] > m[0] ? 1 : 0; };
/** 0.8.2 (u-22): the GM's words for a flight still outside its squares after every try: which floor, by how much, which try is kept. */
export function spillWords(spill, lowerName, upperName) {
  const where = spill.side === 1 ? `on ${upperName}` : spill.side === 0 ? `on ${lowerName}` : "";
  return `still ${where ? `run outside their squares ${where}` : "run outside their squares"} after ${spill.tries} tries (${spill.worst} against a limit of ${spill.limit}); try ${spill.kept}, the closest, is kept. Look at the walls round them; only a build with "Paint fresh" ticked paints them anew (a plain one takes these from the store).`;
}

/** Steps a flight is painted with (a 10 ft rise over 15 ft). */
export const STEPS = 12;

/** The close-up round a flight `{ x, y, w, h, footFace }` (squares): the box it is cut from (one square all round) and the affine map from
    the box's own squares (u, v) to the panel's (P, Q), as canvas `setTransform` takes it: P = a u + c v + e, Q = b u + d v + f.
    The panel always shows the flight running left to right, its foot at the left: a vertical flight is turned, a flight with its foot to
    the east is mirrored. */
export function closeUp(flight) {
  /* 0.7.1: across the run the box is the flight's width and a square each side (three for one square wide, four for two) */
  const horiz = flight.w >= flight.h, across = Math.min(flight.w, flight.h) + 2;
  const box = horiz ? { x: flight.x - 1, y: flight.y - 1, w: 5, h: across } : { x: flight.x - 1, y: flight.y - 1, w: across, h: 5 };
  const foot = flight.footFace ?? (horiz ? "w" : "n");
  const m = { w: [1, 0, 0, 1, 0, 0], e: [-1, 0, 0, 1, 5, 0], n: [0, -1, 1, 0, 0, across], s: [0, 1, -1, 0, 5, 0] }[foot];
  if (!m || (horiz ? !"we".includes(foot) : !"ns".includes(foot))) throw new Error(`A ${horiz ? "level" : "upright"} flight can't have its foot to the ${foot}.`);
  return { box, m, foot };
}
/** P, Q of a point (u, v) under an affine map [a, b, c, d, e, f]. */
export const apply = ([a, b, c, d, e, f], u, v) => [a * u + c * v + e, b * u + d * v + f];
/** The inverse of an affine map. */
export function invert([a, b, c, d, e, f]) {
  const det = a * d - b * c; if (!det) throw new Error("That map can't be turned back.");
  return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det];
}
/** Two affine maps one after the other: first `m1`, then `m2`. */
export function compose(m1, m2) {
  const [a, b, c, d, e, f] = m1, [A, B, C, D, E, F] = m2;
  return [A * a + C * b, B * a + D * b, A * c + C * d, B * c + D * d, A * e + C * f + E, B * e + D * f + F];
}
/** The map from a floor picture's pixels (`s` px a square) to the sheet's pixels for panel `i` (0 top, 1 bottom). */
export function toSheet(cu, s, i, sh = SHEET) {
  const fromPx = [1 / s, 0, 0, 1 / s, -cu.box.x, -cu.box.y];             /* picture px -> the box's squares */
  const toPx = [sh.sq, 0, 0, sh.sq, 0, i * (sh.panelH + sh.gap)];   /* panel squares -> sheet px */
  return compose(compose(fromPx, cu.m), toPx);
}
/** The flight's rectangle on the sheet for panel `i`: always one square in from the panel's left and top, three by one. */
export const placeholder = (i, sh = SHEET) => ({ x: sh.sq, y: i * (sh.panelH + sh.gap) + sh.sq, w: 3 * sh.sq, h: sh.wide * sh.sq });

/** 0.10.0 (Fable on the nine 0.9.2 drafts: both flights came back as a row of loose planks, no way up): the placeholder shows the way itself,
    because a painter that keeps to the picture can only paint what is there. `i` 0: seen from the floor below, each tread lighter than
    the last from the foot (left) to the top (right); 1: down the open stairwell, dark at the foot and lit at the top step. How light each
    of the STEPS treads is, foot first, as a share of the material's own colour. Pure. */
export const treadTones = i => Array.from({ length: STEPS }, (_, k) => { const t = k / (STEPS - 1); return i ? 0.16 + 0.84 * t * t : 0.55 + 0.7 * t; });
const TREAD = { wood: [138, 100, 64], stone: [138, 134, 126] };
const toned = (material, k) => `rgb(${TREAD[material].map(c => Math.min(255, Math.round(c * k))).join(",")})`;
/** Draws panel `i`'s placeholder in `r`: the treads, each with its lit nosing and the shadow it throws on the tread below, then the two side
    stringers, or the railing round the stairwell's three closed sides (the top end stays open). All of it inside `r`. */
export function drawPlaceholder(g, r, i, material = "wood") {
  const w = r.w / STEPS, edge = r.h * 0.06, fill = (c, x, y, W, H) => { g.fillStyle = c; g.fillRect(x, y, W, H); };
  treadTones(i).forEach((k, n) => { const x = r.x + n * w;
    fill(toned(material, k), x, r.y, w, r.h);
    if (n) fill(toned(material, k * 0.35), x - w * 0.16, r.y, w * 0.16, r.h);   /* the shadow on the tread below */
    fill(toned(material, k * 1.25), x, r.y, w * 0.12, r.h); });   /* the worn nosing: each tread's front edge faces the foot */
  const side = i ? toned(material, 0.8) : toned(material, 0.42);
  fill(side, r.x, r.y, r.w, edge); fill(side, r.x, r.y + r.h - edge, r.w, edge);
  if (i) fill(side, r.x, r.y, edge, r.h);
}

/** What the flight is made of, from its stairs piece's words: "stone" or "wood". */
export const materialOf = piece => /stone/i.test(piece?.label ?? "") ? "stone" : "wood";

/** The painter's prompt for one flight's sheet. */
export function stairsPrompt({ material = "wood", lowerName = "the floor below", upperName = "the floor above", attempt = 1, hatch = false, setting = "" } = {}) {
  const st = material === "stone" ? "stone" : "wooden", rail = material === "stone" ? "an iron railing with plain bars and a wooden handrail" : "a wooden railing with turned balusters and a handrail";
  return [
    "This picture is a sheet of two close-ups, one above the other, cut from one painted top-down fantasy battle map of a building (soft painted light, no ink outlines). The white strip between them stays plain white.",
    `In each close-up the plain flight of ${STEPS} steps drawn without any texture is only a placeholder for a ${st} staircase: it shows which way the steps rise and how light each one is. Repaint each placeholder as a properly painted ${st} staircase in exactly the same painted style, colours and light as the floor around it. The staircase fills exactly the placeholder's rectangle: its edges run straight and parallel to the rectangle's, no bigger and no smaller. Everything outside the two rectangles stays as it is, every plank, stone, wall and piece, except that any other steps, stair rail or hole outside the rectangles is a mistake and becomes plain floor matching the floor beside it.`,
    `Top close-up, ${lowerName}: the staircase seen from straight above, standing on this floor. It rises from left to right: the left end is its foot, the lowest step, at floor level; the right end is its top step, the highest, nearest the viewer. Exactly ${STEPS} steps of equal size, each a flat tread seen from above (never upright planks, a bench or a ladder), each step's front edge a clear dark shadow line with a lighter worn nosing, the steps getting lighter toward the right as they rise toward the light. Straight side stringers along the top and bottom edges. A soft shadow on the floor along the bottom side.`,
    `Bottom close-up, ${upperName}: the very same staircase seen from the floor above, looking down into its open stairwell. The right end is the top, where you step off onto this floor: it stays open, with no railing. From there the same ${STEPS} steps go down to the left into deepening shadow, darker toward the left. ${rail[0].toUpperCase() + rail.slice(1)} runs along the top edge, the bottom edge and the left end of the opening, standing just inside the rectangle. Same ${material} and same steps as the top close-up, so the two clearly read as one staircase.${hatch ? " This opening is a hatch in a flat stone roof: its heavy wooden trapdoor stands thrown open, lying flat on the flags just beyond the opening's bottom edge, iron-banded, so the way down reads at a glance." : ""}`,
    /* 0.8.2 (u-22): a sheet asked again after a try strayed says the walls' line more firmly (0.8.1 live: the tower's outer stone painted a
       square thick, and a made-up stair outside the wall) */
    ...(attempt > 1 ? ["This is a second try: the last one changed the floor outside the rectangles. Every wall keeps exactly the thickness, line and colour it has in the picture: no wall grows thicker, no stone is added outside it, and no new steps, stair or ladder appear anywhere outside the two rectangles, inside or outside the building."] : []),
    ...(setting ? [setting] : []),   /* 0.9.2: the place's setting script (lived.mjs `stairSetting`) */
    "No text, no labels, no grid, no frame."
  ].join("\n\n");
}

/** 0.9.0 (cheaper painting, the painter benchmark): the painter's words for a flight's sheet, from the place model alone, so the benchmark
    (bench.mjs `caseAsk`) composes exactly what `requestStairs` sends. Pure. */
export function stairsWords(place, flight, attempt = 1) {
  const lower = place.floors.find(f => f.id === flight.lower), upper = place.floors.find(f => f.id === flight.upper);
  if (!lower || !upper) throw new Error(`The ${flight.id} stairs join a floor this scene doesn't have.`);
  const piece = lower?.pieces.find(p => p.stair === flight.id && p.kind === "stairs");
  return stairsPrompt({ material: materialOf(piece), hatch: /\bhatch\b/.test(upper?.pieces.find(p => p.stair === flight.id && p.kind === "stairwell")?.label ?? ""), lowerName: (lower.name ?? "the floor below").toLowerCase(), upperName: (upper.name ?? "the floor above").toLowerCase(), attempt, setting: stairSetting(place) });
}

/* ---------- on the asking GM's page ---------- */
const load = src => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => no(new Error(`The picture ${src} couldn't be loaded.`)); i.src = src; });
const blobOf = (c, type = "image/jpeg", q = 0.92) => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error("The browser couldn't make the picture.")), type, q));
const plain = src => String(src ?? "").split("?")[0];
/** The picture a floor's level shows now. */
const shown = (scene, floorId) => plain(levelOf(scene, floorId)?.background?.src);

/** A sheet's pixels shrunk `SPILL.k` times, for `spillOf`. */
async function shrunk(img, sh = SHEET) {
  const w = sh.w / SPILL.k, h = sh.h / SPILL.k, c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, w, h);
  return g.getImageData(0, 0, w, h).data;
}

/** Cuts the flight's sheet from its two floors' pictures, uploads it and asks the bridge to paint it. Returns the ask's seq. */
export async function requestStairs(scene, flightId, { size = "1K", queue = null, attempt = 1, best = null, fresh = false, sample = 1, practice = null, draft = null, batch = false, bench = null, way = "plain", model = null, link = null } = {}) {
  const st = scene.getFlag(ID, FLAG), place = st?.model, flight = place?.stairs?.find(f => f.id === flightId);
  if (!flight) throw new Error(`That scene has no flight of stairs "${flightId}".`);
  /* castles part 2 (slice A): a spiral stair is painted in its floor's own picture, as a named piece: it has no close-up sheet */
  if (flight.spiral) throw new Error(`The stairs "${flightId}" are a spiral stair, painted in its floor's own picture: they have no close-up.`);
  if (!hasCloseUp(flight)) throw new Error(`The way down "${flightId}" is a fall of rubble, painted in its floors' own pictures: it has no close-up.`);
  /* one ask at a time on a scene: a hand-made ask must not replace a floor or flight still being painted (review) */
  /* 0.11.1 (MG-9): the one test every kind of ask passes (store.mjs `mayAsk`), here before the sheet is cut and again before it is sent */
  mayAsk(scene, link, flightId);
  const lower = place.floors.find(f => f.id === flight.lower), upper = place.floors.find(f => f.id === flight.upper);
  if (!lower || !upper || [lower, upper].some(f => levelGone(scene, f.id))) throw new Error(`The ${flightId} stairs join a floor this scene doesn't have.`);
  const cu = closeUp(flight), sh = sheetOf(flight), c = document.createElement("canvas"); c.width = sh.w; c.height = sh.h;
  const g = c.getContext("2d"); g.fillStyle = "#ffffff"; g.fillRect(0, 0, sh.w, sh.h); g.imageSmoothingQuality = "high";
  const pics = [], piece = lower.pieces.find(p => p.stair === flight.id && p.kind === "stairs");
  for (const [i, fl] of [[0, lower], [1, upper]]) {
    /* 0.9.0 (cheaper painting): a benchmark's sheet is cut from the floors' paintings as they were before any stairs were laid on them,
       as the build's own sheet was, so its first sample is the build's stored one */
    const src = (bench && plain(st.floors?.[fl.id]?.painted)) || shown(scene, fl.id), img = await load(src), s = img.width / place.cols; pics.push({ floor: fl.id, src, s });
    g.save(); g.beginPath(); g.rect(0, i * (sh.panelH + sh.gap), sh.w, sh.panelH); g.clip();
    g.setTransform(...toSheet(cu, s, i, sh)); g.drawImage(img, 0, 0); g.restore();
    drawPlaceholder(g, placeholder(i, sh), i, materialOf(piece));
  }
  const sheet = await upload(await blobOf(c), `${scene.id}-${flight.id}-sheet-${Date.now()}.jpg`);
  const seq = Date.now();
  /* review C3: no rectangles, no containing: the sheet goes plain (never happens with two placeholders; the same rule as a floor's fix) */
  const rects = way && way !== "plain" ? rectsOfSheet(flight, sh) : [];
  if (way && way !== "plain" && !rects.length) console.info(`${ID} | the ${flight.id} stairs' sheet has no rectangles to hold it to; asked plain`);
  const ask = { floor: flight.lower, stairs: flight.id, seq, state: "waiting", src: sheet, prompt: stairsWords(place, flight, attempt),
    aspect: sh.aspect, size, at: game.time.serverTime, launch: game.world.lastPlayed ?? null, by: game.user.id, pics, ...(queue ? { queue } : {}),
    ...(attempt > 1 ? { attempt, ...(best ? { best } : {}) } : {}),   /* test build 4: a sheet asked again after the painter strayed outside the placeholders */
    /* 0.9.0 (cheaper painting, slice C): contained or masked, the sheet's answer is held to its two placeholders and a railing's margin
       (mask.mjs `rectsOfSheet`); the spill check still runs on it, and should read next to nothing */
    /* (`w`, `h`: the sheet's canvas is made at exactly sh.w by sh.h above and uploaded as it is, review C8) */
    ...(rects.length ? { contain: { rects, feather: SHEET_FEATHER, w: sh.w, h: sh.h } } : {}) };
  /* 0.9.0 (cheaper painting): the floors' asks' own way (store.mjs `sendAsk`): from the store, in practice, or by the bridge */
  return sendAsk(scene, ask, { fresh, sample, practice, draft, batch, bench, way, model, link });   /* (castles part 3, run 2: the chain's chosen painter model; 0.9.1: and the draft painter) */
}

/** How far a painted sheet (`p.path`, or the picture `painted` already loaded) strays outside its placeholders against the sheet as sent
    (`p.src`): `spillOf`'s answer. Shared by `afterStairs` and the painter benchmark (bench.mjs `afterBench`). */
export async function sheetSpill(p, flight, painted = null) {
  const sh = sheetOf(flight);
  return spillOf(await shrunk(await load(p.src), sh), await shrunk(painted ?? await load(p.path), sh), sh.w / SPILL.k, sh.h / SPILL.k, sh);
}

/** On the asking GM's page, when a flight's sheet came back painted: each close-up goes back on its floor's picture, exactly where it was
    cut, with soft edges; the new pictures are uploaded and shown on their levels. Returns what it did, or null when it isn't this page's. */
const placing = new Set();
export async function afterStairs(scene) {
  const p = scene.getFlag(ID, "paint"), k = `${scene.id}|${p?.seq}`;
  if (p?.state !== "done" || !p.stairs || p.placed || p.bench || !mine(p) || placing.has(k)) return null;   /* a benchmark's sheet is never laid (bench.mjs) */
  /* 0.9.0 (slice C, review C1): a contained sheet's raw answer is never measured or laid: noticePaint's run again on the contained one does it */
  if (p.contain && !p.contained) return null;
  placing.add(k);
  try {
    const st = scene.getFlag(ID, FLAG), place = st?.model, flight = place?.stairs?.find(f => f.id === p.stairs);
    if (!flight) return null;
    /* the same GM on a second page may have gone on meanwhile: only the page whose ask is still the scene's ask acts (review, test build 4) */
    const still = () => stillOurs(scene, p);
    let painted = await load(p.path), kept = p.path, spill = null;
    /* test build 4: did the painter stay inside the placeholders? A sheet that strayed is asked again; the best of the tries is laid on.
       A measure that fails never holds the stairs up. */
    let now = null;
    try { now = await sheetSpill(p, flight, painted); } catch (e) { console.warn(`${ID} | the stairs' check`, e); }
    const attempt = p.attempt ?? 1;
    /* a try that can't be measured counts as worse than an earlier one that was */
    const best = p.best && (!now || p.best.worst <= now.worst) ? p.best : now ? { path: p.path, worst: now.worst, attempt, side: worstSide(now) } : null;
    if (best) {
      /* a sheet found long after (a page away) isn't paid for again (0.11.1: store.mjs `freshAnswer`, the floors' test too) */
      const fresh = freshAnswer(p);
      /* 0.9.1 (the draft painter): a draft's sheet is never asked again: the best (only) try is laid */
      if (best.worst > SPILL.limit && attempt < TRIES && fresh && !p.draftMode) {
        if (!still()) return null;
        /* an ask that can't be sent doesn't lose the flight: the best sheet so far is laid on */
        try { await requestStairs(scene, flight.id, { size: p.size, queue: p.queue ?? null, attempt: attempt + 1, best, ...modeOf(p), link: { from: p.seq } }); return { again: true, attempt: attempt + 1, worst: best.worst }; }
        catch (e) { if (!still()) return null; console.warn(`${ID} | the stairs asked again`, e); }
      }
      if (best.path !== p.path) { painted = await load(best.path); kept = best.path; }
      spill = { worst: best.worst, limit: SPILL.limit, tries: attempt, kept: best.attempt ?? attempt, ...(best.side != null ? { side: best.side } : {}), ...(now ? { this: now.worst } : {}) };
    }
    if (!still()) return null;
    return await lay(scene, p, flight, painted, kept, spill);
  } finally { placing.delete(k); }
}

/** On the asking GM's page, when a flight asked again failed at the painter (or was never answered): the best sheet of the earlier tries,
    already painted and paid for, is laid on. Returns what it did, or null when there is nothing of this page's to lay. */
export async function layBest(scene) {
  const p = scene.getFlag(ID, "paint"), k = `${scene.id}|${p?.seq}`;
  if (p?.state !== "failed" || !p.stairs || !p.best?.path || p.placed || !mine(p) || placing.has(k)) return null;
  placing.add(k);
  try {
    const flight = scene.getFlag(ID, FLAG)?.model?.stairs?.find(f => f.id === p.stairs);
    if (!flight) return null;
    const painted = await load(p.best.path);
    if (!stillOurs(scene, p)) return null;
    return await lay(scene, p, flight, painted, p.best.path, { worst: p.best.worst, limit: SPILL.limit, tries: p.attempt ?? 1, kept: p.best.attempt ?? 1, ...(p.best.side != null ? { side: p.best.side } : {}) });
  } finally { placing.delete(k); }
}

/** Lays a painted sheet's two close-ups on their floors' pictures, uploads them and shows them on their levels. */
async function lay(scene, p, flight, painted, kept, spill) {
  const cu = closeUp(flight), sh = sheetOf(flight);
  /* the close-up, turned back: Google stretches the sheet a little out of 4:5 (review 2) */
  const out = await layOn(scene, flight, (p.pics ?? []).map((pic, i) => ({ floor: pic.floor, draw: (l, s) => {
    l.setTransform(...compose([sh.w / painted.width, 0, 0, sh.h / painted.height, 0, 0], invert(toSheet(cu, s, i, sh)))); l.drawImage(painted, 0, 0); } })), p.seq);
  /* 0.11.1: the marks only while it is still this sheet's ask (the pictures are laid either way) */
  const ours = stillOurs(scene, p);
  await scene.update({ ...(ours ? { [`flags.${ID}.paint.placed`]: out } : {}), ...(spill && ours ? { [`flags.${ID}.paint.spill`]: spill } : {}), ...Object.fromEntries(out.map(o => [`flags.${ID}.${FLAG}.floors.${o.floor}.stairs`, o.path])) });
  return { placed: out, spill, kept };
}

/** 0.4.2 (code review MG-3): the floors are painted without their stairs, so a flight that never got a painted sheet (it couldn't be asked,
    or every try failed) would leave plain floor over a working Change Level region. Its squares get the plain photograph's own stairs
    instead (each floor's `photo`, padded to the painter's ratio: `pad` says where the map sits in it), so the place is always marked. When
    the scene's paint flag is still this flight's ask (failed, or done with a sheet that couldn't be laid), it is marked placed, so a page that
    loads later doesn't ask again. Returns what it did, or null when there is nothing to lay. */
export async function layPhoto(scene, flightId) {
  const st = scene.getFlag(ID, FLAG), flight = st?.model?.stairs?.find(f => f.id === flightId);
  if (!flight) return null;
  const floors = [flight.lower, flight.upper].map(id => ({ id, photo: st.floors?.[id]?.photo, pad: st.floors?.[id]?.pad }));
  if (floors.some(f => !f.photo || !f.pad)) return null;
  const imgs = await Promise.all(floors.map(f => load(f.photo))), seq = Date.now();
  const out = await layOn(scene, flight, floors.map((f, i) => ({ floor: f.id, draw: (l, s) => {
    const k = s / (imgs[i].width / f.pad.cols); l.setTransform(k, 0, 0, k, -f.pad.ox * s, -f.pad.oy * s); l.drawImage(imgs[i], 0, 0); } })), seq);
  const p = scene.getFlag(ID, "paint"), mine = p?.stairs === flightId && (p.state === "failed" || p.state === "done") && !p.placed;
  await scene.update({ ...(mine ? { [`flags.${ID}.paint.placed`]: out, [`flags.${ID}.paint.photo`]: true } : {}), ...Object.fromEntries(out.map(o => [`flags.${ID}.${FLAG}.floors.${o.floor}.stairs`, o.path])) });
  return { placed: out, photo: true };
}

/** Lays a picture on each named floor's current picture, inside the flight's paste area (pasteArea: never over a wall), with soft edges;
    uploads all of them, then changes the levels in one update. `parts` = [{ floor, draw(layerContext, pixelsPerSquare) }]. */
async function layOn(scene, flight, parts, seq) {
  const place = scene.getFlag(ID, FLAG)?.model, out = [];
  /* castles part 2 (Fable review 24, A1-1): a level laid on another's finished painting (`on`: a castle's tower tops on the wall walk's
     level) shows that level's stairs too, so a close-up laid on it is laid on the level above it as well, cut by the same walls */
  const on = part => (place?.floors ?? []).filter(fl => fl.on === part.floor).map(fl => ({ ...part, floor: fl.id, walls: part.walls ?? part.floor }));
  for (let i = 0; i < parts.length; i++) parts.push(...on(parts[i]).filter(q => !parts.some(p => p.floor === q.floor)));
  for (const part of parts.filter(q => !levelGone(scene, q.floor))) {   /* 0.11.1: a level the GM deleted is passed over */
    /* the floor's picture now (another flight may have changed it since the sheet was cut) */
    const src = shown(scene, part.floor), img = await load(src), s = img.width / place.cols;
    const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const g = c.getContext("2d"); g.drawImage(img, 0, 0);
    const layer = document.createElement("canvas"); layer.width = img.width; layer.height = img.height; const l = layer.getContext("2d");
    l.imageSmoothingQuality = "high"; part.draw(l, s); l.setTransform(1, 0, 0, 1, 0, 0);
    /* 0.4.2: the mask is the paste box with every wall's band cut out (pasteArea), drawn sharp a feather inside its edges and then
       blurred, so the soft edge lies on this side of each wall and never over it. Blurred on a scratch canvas the box's size (a blur over
       the whole picture costs a whole pass). */
    const area = pasteArea(flight, place.floors?.find(fl => fl.id === (part.walls ?? part.floor))), f = FEATHER * s, pad = Math.ceil(2 * f);
    const bx = Math.floor(area.box.x * s) - pad, by = Math.floor(area.box.y * s) - pad, bw = Math.ceil(area.box.w * s) + 2 * pad, bh = Math.ceil(area.box.h * s) + 2 * pad;
    const sharp = document.createElement("canvas"); sharp.width = Math.max(1, bw); sharp.height = Math.max(1, bh); const sh = sharp.getContext("2d");
    sh.fillStyle = "#000"; sh.fillRect(area.box.x * s - bx + f, area.box.y * s - by + f, Math.max(0, area.box.w * s - 2 * f), Math.max(0, area.box.h * s - 2 * f));
    sh.globalCompositeOperation = "destination-out";
    for (const r of area.cuts) sh.fillRect(r.x * s - bx - f, r.y * s - by - f, r.w * s + 2 * f, r.h * s + 2 * f);
    const mask = document.createElement("canvas"); mask.width = img.width; mask.height = img.height; const m = mask.getContext("2d");
    m.filter = `blur(${Math.max(1, f / 2)}px)`; m.drawImage(sharp, bx, by);
    l.globalCompositeOperation = "destination-in"; l.drawImage(mask, 0, 0);
    g.drawImage(layer, 0, 0);
    out.push({ floor: part.floor, path: await upload(await blobOf(c), `${scene.id}-${part.floor}-stairs-${seq}.jpg`) });
  }
  /* both floors' pictures are made and uploaded before either level changes, so the two floors never disagree (review) */
  const ups = out.map(o => { const level = levelOf(scene, o.floor); return { _id: level.id, background: { ...level.toObject().background, src: `${o.path}?v=${seq}` } }; });
  await scene.updateEmbeddedDocuments("Level", ups);
  return out;
}
