/* Contained fixes (0.9.0, cheaper painting, slice C). A repaint edits the whole first painting, and Google often changes pieces it was not
   asked to touch (0.2.0 live: four listed pieces wiped by one repaint); a flight's sheet is painted up to three times because paint spills
   outside its placeholders. Two ways to hold a fix to the area it was asked for, measured on the painter benchmark before either replaces
   today's (`paintFix`: "plain" | "contain" | "mask"):
   - contain (free, any model, Batch allowed): the ask goes as today; when it comes back, only the allowed rectangles of the answer (with a
     feathered edge inside them) are laid over the very picture that was sent, so nothing outside them can change, by construction;
   - mask (bridge 0.15.0): the same, and the ask also carries a black-and-white mask (white = may change) and the model that reads it; the
     bridge sends picture, mask and prompt and never batches it. The answer is still contained (Google only "strongly preserves" the rest).
   The rectangles come from the model alone (the check's spots, a flight's placeholders), never from the painting: the same step every time.
   The geometry and the pixel maths are pure (unit-tested in plain Node); the canvas and upload parts run on the asking GM's page. */
import { mine } from "./store.mjs";
import { ID } from "./ids.mjs";
import { standing } from "./place.mjs";
import { placeholder } from "./stairs.mjs";

/** The ways a fix may be held to its area; "plain" is today's (no rectangles, no mask). */
export const WAYS = ["plain", "contain", "mask"];
/** The model a masked ask is painted with (bridge 0.15.0 sends picture, mask and prompt to it). */
export const MASK_MODEL = "gemini-nano-banana-3";
/** A way named by a caller, checked (review C11: buildPlace, the API's `fix.set` and the benchmark's `fixes` share it). */
export function checkWay(w) { if (!WAYS.includes(w)) throw new Error(`A fix is held one of these ways: ${WAYS.join(", ")}.`); return w; }
/** The world's way (`paintFix`), read at a chain's start; anything else stored there reads as "plain". */
export const worldWay = () => { const w = game.settings.get(ID, "paintFix"); return WAYS.includes(w) ? w : "contain"; };
/** How far round a spot or a piece's place the fix may change, in squares; the feather of a floor's fix, in squares. */
export const GROW = 0.5, FLOOR_FEATHER = 0.25;
/** A sheet's placeholders grown by this share of the placeholder's short side (room for the railings standing just inside it); a sheet's
    feather in pixels. */
export const SHEET_MARGIN = 0.03, SHEET_FEATHER = 4;

/** Rectangles (pixels, integers, clamped to `w` by `h`; any left empty dropped), each kept as it is: overlapping ones are NOT merged into
    their bounding box (review C12: that opened squares nobody asked to change); their union is the area, and `maskWeights` takes the larger
    weight where they overlap, so no seam of two feathers runs through it. Pure. */
export function clampRects(rects, w = Infinity, h = Infinity) {
  return rects.map(r => {
    const x0 = Math.max(0, Math.floor(r.x)), y0 = Math.max(0, Math.floor(r.y)), x1 = Math.min(w, Math.ceil(r.x + r.w)), y1 = Math.min(h, Math.ceil(r.y + r.h));
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }).filter(r => r.w > 0 && r.h > 0).sort((a, b) => a.y - b.y || a.x - b.x);
}

/** The pixel rectangles of the sent picture (`w` by `h`, the photograph's pad `pad` as `padTo` gives it) that a round-2 fix may change:
    each flagged spot and look spot (its box in the map's squares), each listed piece the fix asks to move back or paint again (a moved
    piece's and a missing piece's own place, and the pieces a spot names as belonging beside it, which the edit may move back), each grown
    by GROW squares, clamped to the picture and merged where they meet. A missing piece the model no longer has is its centre's square.
    `fix` = { spots, missing } as `fixOf` (paint.mjs) makes them. Pure. */
export function rectsOfSpots(place, floor, fix, pad, w, h) {
  const sx = w / pad.cols, sy = h / pad.rows, byId = new Map(standing(floor).map(p => [p.id ?? p.label, p]));
  const sq = [];   /* in the map's squares */
  for (const s of fix?.spots ?? []) {
    if (s.box) sq.push(s.box);
    for (const id of [...(s.moved && s.piece ? [s.piece] : []), ...(s.near ?? [])]) { const p = byId.get(id); if (p) sq.push(p); }
  }
  for (const m of fix?.missing ?? []) {
    const p = m.piece != null ? byId.get(m.piece) : null;
    if (p) sq.push(p);
    else if (m.pct) sq.push({ x: m.pct.x / 100 * pad.cols - pad.ox - 0.5, y: m.pct.y / 100 * pad.rows - pad.oy - 0.5, w: 1, h: 1 });
  }
  return clampRects(sq.filter(b => [b.x, b.y, b.w, b.h].every(Number.isFinite)).map(b => ({ x: (pad.ox + b.x - GROW) * sx, y: (pad.oy + b.y - GROW) * sy, w: (b.w + 2 * GROW) * sx, h: (b.h + 2 * GROW) * sy })), w, h);
}

/** The pixel rectangles of a flight's sheet (`sh`, stairs.mjs `sheetOf`) the painter may change: its two placeholders, each grown by
    SHEET_MARGIN of its short side. Pure. */
export function rectsOfSheet(flight, sh) {
  return clampRects([0, 1].map(i => { const r = placeholder(i, sh), m = SHEET_MARGIN * Math.min(r.w, r.h); return { x: r.x - m, y: r.y - m, w: r.w + 2 * m, h: r.h + 2 * m }; }), sh.w, sh.h);
}

/** How much of the answer shows at each pixel (0 to 1, `w` by `h`): 1 well inside a rectangle, rising from 0 at its border over `feather`
    pixels inside it, 0 outside every rectangle (where rectangles meet, the larger). A side lying on the picture's own border is not
    feathered (review C13: there is nothing of the sent picture beyond it to blend toward). Pure. */
export function maskWeights(w, h, rects, feather = 0) {
  const a = new Float32Array(w * h), f = Math.max(0, +feather || 0);
  for (const r of rects) {
    const x0 = Math.max(0, Math.floor(r.x)), y0 = Math.max(0, Math.floor(r.y)), x1 = Math.min(w, Math.ceil(r.x + r.w)), y1 = Math.min(h, Math.ceil(r.y + r.h));
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const cx = x + 0.5, cy = y + 0.5; if (cx < r.x || cx > r.x + r.w || cy < r.y || cy > r.y + r.h) continue;
      const d = Math.min(r.x <= 0 ? Infinity : cx - r.x, r.x + r.w >= w ? Infinity : r.x + r.w - cx, r.y <= 0 ? Infinity : cy - r.y, r.y + r.h >= h ? Infinity : r.y + r.h - cy);
      const v = f > 0 ? Math.min(1, d / f) : 1, i = y * w + x;
      if (v > a[i]) a[i] = v;
    }
  }
  return a;
}

/** The contained picture's pixels: the sent picture's RGBA `sent`, with the answer's RGBA `answer` (already the same `w` by `h`) shown only
    inside `rects`, feathered inside their borders. Outside every rectangle each pixel is the sent picture's own, exactly. Pure. */
export function containPixels(sent, answer, w, h, rects, feather = 0) {
  const out = new Uint8ClampedArray(sent.length), a = maskWeights(w, h, rects, feather);
  out.set(sent);
  for (let i = 0; i < a.length; i++) {
    const v = a[i]; if (!v) continue;
    const k = i * 4;
    for (let c = 0; c < 3; c++) out[k + c] = v >= 1 ? answer[k + c] : Math.round(sent[k + c] * (1 - v) + answer[k + c] * v);
    out[k + 3] = sent[k + 3];
  }
  return out;
}

/** Review C2: the look that comes back with a contained answer was made by the bridge on the RAW answer, but outside the rectangles the
    contained picture IS the sent one (the first painting). So the contained picture's look is this answer's findings whose place lies
    inside the rectangles plus the first painting's findings (`first`: its look's `{ added, missing }`, or null when it had none) whose
    place lies outside them; `major` is counted again as `judgeLook` counts it. A finding's place is its `pct` (the centre, in percent of
    the sent picture `w` by `h`); a finding with no usable place is counted from either side (conservative: it may stand anywhere).
    `held` says how many came from where. Pure. */
export function heldLook(now, first, rects, w, h) {
  const at = x => (x?.pct && Number.isFinite(+x.pct.x) && Number.isFinite(+x.pct.y) ? { x: +x.pct.x / 100 * w, y: +x.pct.y / 100 * h } : null);
  const inside = q => rects.some(r => q.x >= r.x && q.x <= r.x + r.w && q.y >= r.y && q.y <= r.y + r.h);
  const n = { inside: 0, outside: 0, unplaced: 0 };
  const take = (list, keepInside) => (list ?? []).filter(x => { const q = at(x); if (!q) { n.unplaced++; return true; } const ok = inside(q) === keepInside; if (ok) n[keepInside ? "inside" : "outside"]++; return ok; });
  const added = [...take(now?.added, true), ...take(first?.added, false)], missing = [...take(now?.missing, true), ...take(first?.missing, false)];
  return { ...now, added, missing, major: added.filter(x => x.major).length + missing.filter(x => x.major && !x.moved).length, held: { ...n, first: !!first } };
}
/** The look a contained answer is judged by (`heldLook`), from its paint flag `p` (`contain`, `contained`, and round 1's look in
    `first.check.look`) and the look `lk` read on the raw answer; any other answer's look as it is. Shared by paint.mjs `afterPaint` and
    bench.mjs `afterBench`. Pure. */
export function lookOfHeld(p, lk, looked) {
  if (!looked || !lk || !p?.contain || !p.contained || p.contained.error || !p.raw) return lk;
  const f = p.first?.check?.look;
  return heldLook(lk, f && !f.none ? f : null, p.contain.rects ?? [], p.contain.w, p.contain.h);
}

/* ---------- on the asking GM's page ---------- */
const load = src => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.onload = () => ok(i); i.onerror = () => no(new Error(`The picture ${src} couldn't be loaded.`)); i.src = src; });
const plain = src => String(src ?? "").split("?")[0];

/** A picture's own size in pixels, `{ w, h }`: what a fix's rectangles and its mask are measured in. */
export async function imageSize(src) { const i = await load(plain(src)); return { w: i.naturalWidth, h: i.naturalHeight }; }

/** The mask the bridge sends with a masked ask: black (keep) with each rectangle white (may change), `w` by `h`. */
export function maskCanvas(w, h, rects) {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, w, h); g.fillStyle = "#fff";
  for (const r of rects) g.fillRect(r.x, r.y, r.w, r.h);
  return c;
}
/** Uploads a mask as a PNG into the module's world folder (writer.mjs `upload`); returns its path. */
export async function uploadMask(scene, name, canvas) {
  const blob = await new Promise((ok, no) => canvas.toBlob(b => (b ? ok(b) : no(new Error("The browser couldn't make the mask."))), "image/png"));
  return (await import("./writer.mjs")).upload(blob, String(name).endsWith(".png") ? name : `${name}.png`);
}

/** The answer laid over the sent picture inside `rects` only (`containPixels`), as a canvas of the sent picture's exact size; the answer
    is scaled to that size first (Google paints a little off the asked shape). `sentImg` and `answerImg` are loaded pictures. */
export function contain(sentImg, answerImg, rects, { feather = SHEET_FEATHER } = {}) {
  const w = sentImg.naturalWidth || sentImg.width, h = sentImg.naturalHeight || sentImg.height;
  const draw = img => { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d", { willReadFrequently: true }); g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, w, h); return { c, g, d: g.getImageData(0, 0, w, h) }; };
  const s = draw(sentImg), a = draw(answerImg);
  s.d.data.set(containPixels(s.d.data, a.d.data, w, h, rects, feather)); s.g.putImageData(s.d, 0, 0);
  return s.c;
}

/** On the asking GM's page, when a contained ask (`contain` on the paint flag) came back: before any judging or laying, the answer is laid
    over the sent picture inside its rectangles (`contain`), uploaded as `<scene>-<floor>-contained-<seq>.jpg`, and becomes the flag's
    `path`; the raw answer's path stays in `raw` (the store keeps the raw one). Once only: `contained` marks it, so a reload never contains
    twice. A failure is said and marked, and the raw answer goes on as today's would. Returns true when it wrote, false when there was
    nothing of this page's to do. */
const containing = new Set();
export async function containAnswer(scene) {
  const p = scene.getFlag(ID, "paint"), k = `${scene.id}|${p?.seq}`;
  if (p?.state !== "done" || !p.contain || p.contained || !mine(p) || containing.has(k)) return false;
  containing.add(k);
  try {
    let up;
    try {
      const [sent, got] = await Promise.all([load(plain(p.src)), load(plain(p.path))]);
      const sw = sent.naturalWidth, sh = sent.naturalHeight;
      if (p.contain.w && p.contain.h && (sw !== p.contain.w || sh !== p.contain.h)) throw new Error(`the sent picture is ${sw} by ${sh}, its rectangles were measured on ${p.contain.w} by ${p.contain.h}`);
      const c = contain(sent, got, p.contain.rects ?? [], { feather: p.contain.feather ?? SHEET_FEATHER });
      const blob = await new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error("The browser couldn't make the picture."))), "image/jpeg", 0.95));
      up = { path: await (await import("./writer.mjs")).upload(blob, `${scene.id}-${p.floor}-contained-${p.seq}.jpg`) };
    } catch (e) { up = { error: String(e.message).slice(0, 200) }; console.warn(`${ID} | containing the painting`, e); ui.notifications.warn(`${scene.name}: the painting couldn't be held to its asked area (${up.error}); it is used as it came back.`); }
    const now = scene.getFlag(ID, "paint"); if (now?.seq !== p.seq || now.contained) return false;   /* another ask took the scene meanwhile */
    await scene.update(up.path ? { [`flags.${ID}.paint.path`]: up.path, [`flags.${ID}.paint.raw`]: p.path, [`flags.${ID}.paint.contained`]: { at: Date.now(), way: p.way ?? "contain" } }
      : { [`flags.${ID}.paint.contained`]: { at: Date.now(), error: up.error } });
    return true;
  } finally { containing.delete(k); }
}
