/* The photographer: builds a floor of the place model in 3D with three.js and photographs it from straight above
   (an orthographic camera, so walls fall exactly on the grid). The painter turns this into the finished look.
   0.1.1, the honest photograph (design doc, "The photograph"): the painter read every dark block of 0.1.0's photograph as furniture, so
   light now comes from almost straight above with short soft shadows; doors are empty one-square doorways with a threshold (Foundry draws the leaf); windows have a frame,
   a pane and a patch of daylight; each piece is shaped and drawn so it reads as what it is; every light has its fixture; and the picture is
   padded to the image model's ratio. Runs in any browser with WebGL; no Foundry globals, so the render test runs it as is. */
import * as T from "./vendor/three.mjs";
import { segments, SQ_FT, WALL_T, WALL_H, wallHeight, roomAt, padTo, same } from "./place.mjs";
import { kindOf } from "./catalog.mjs";

const COLORS = { grass: "#7f9d55", path: "#9b8462", cobble: "#8b857b", earth: "#8a7558", deepEarth: "#4a3c2e", roof: "#6d5a4a", planks: "#9a6b3f", stone: "#8c8a85",
  wallTop: "#c9c1b4", walltop: "#a8a39a",   /* 0.9.0: a curtain wall's top seen from above (castle.mjs) */
  /* 0.5.2: the yard's ground by the land (yard.mjs GROUND) */
  rough: "#8a9157", litter: "#7a6a46", wet: "#5f7d4c", stony: "#8f9670", rock: "#8e897c", bedrock: "#3d3a36", wall: "#9e968a", threshold: "#57524b", frame: "#7a5a3a", glass: "#6fb0d4", daylight: "#fff4c8" };

/* a small seeded random, so the same model always makes the same picture */
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const hashOf = str => [...String(str)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);

/* simple painted-looking floor textures drawn in a 2D canvas: they tell the painter what each floor is */
function floorTexture(kind, seed, doc) {
  const c = doc.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"), r = rng(seed);
  g.fillStyle = COLORS[kind] ?? COLORS.earth; g.fillRect(0, 0, 256, 256);   /* deepEarth: a cellar's surround (0.4.0); bedrock: a crypt's (0.7.0) */
  if (kind === "planks") {
    for (let y = 0; y < 256; y += 32) { g.fillStyle = `rgba(0,0,0,${0.04 + r() * 0.06})`; g.fillRect(0, y, 256, 32);
      g.fillStyle = "rgba(40,20,5,.4)"; g.fillRect(0, y, 256, 2); const cut = r() * 256; g.fillRect(cut, y, 2, 32); }
  } else if (kind === "stone" || kind === "walltop") {
    /* 0.8.2 (0.8.0 live: a chapel's painted floor kept the photograph's pink, green and blue flags): each flag a little lighter or darker,
       grey only, so the painter reads one stone */
    for (let y = 0; y < 256; y += 64) for (let x = 0; x < 256; x += 64) { const v = r() > .5 ? 255 : 0; r(); r(); g.fillStyle = `rgba(${v},${v},${v},.06)`; g.fillRect(x + 2, y + 2, 60, 60); }
    g.strokeStyle = "rgba(30,30,30,.35)"; g.lineWidth = 3; for (let k = 0; k <= 256; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 256); g.moveTo(0, k); g.lineTo(256, k); g.stroke(); }
  } else {
    /* earth and grass: fine, light speckle only, so nothing on it reads as an object */
    for (let k = 0; k < 900; k++) { const v = r(); g.fillStyle = `rgba(${v > .5 ? 255 : 0},${v > .5 ? 240 : 0},${v > .5 ? 200 : 0},${0.03 + r() * 0.04})`; g.fillRect(r() * 256, r() * 256, 1 + r() * 4, 1 + r() * 4); }
  }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; return t;
}

/* ---------- the pieces' tops: each drawn so it reads as what it is from straight above ---------- */
const shade = (hex, f) => { const c = new T.Color(hex); c.multiplyScalar(f); return `#${c.getHexString()}`; };
/** Draws a piece's top in a 2D canvas (canvas x = map x, canvas y = map y), `n` pixels a square. Exported for the render test. */
export function drawTop(p, g, W, H, n, extra = {}) {
  const k = kindOf(p), col = p.color ?? "#777", dark = shade(col, 0.6), light = shade(col, 1.25), r = rng(hashOf(p.id ?? p.kind));
  const rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const line = (x0, y0, x1, y1, c, wd = 2) => { g.strokeStyle = c; g.lineWidth = wd; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  const disc = (x, y, rad, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill(); };
  const grain = (along) => { for (let i = 0; i < (along ? H : W) / (n * 0.18); i++) { const o = (i + 0.5) * n * 0.18; along ? line(0, o, W, o, dark, 1) : line(o, 0, o, H, dark, 1); } };
  const border = (c = dark, wd = Math.max(2, n * 0.05)) => { g.strokeStyle = c; g.lineWidth = wd; g.strokeRect(wd / 2, wd / 2, W - wd, H - wd); };
  const long = W >= H;
  rect(0, 0, W, H, col);
  switch (k.shape) {
    case "bed": {
      const head = p.head ?? (long ? "w" : "n"), fw = n * 0.08;
      rect(0, 0, W, H, shade("#6b4a2c", 1)); rect(fw, fw, W - 2 * fw, H - 2 * fw, "#e8dfc8");
      /* the pillow at the head, the blanket over the other two thirds, folded back */
      const pil = n * 0.45, blanket = "#5d6f8a";
      if (head === "e" || head === "w") { const px = head === "e" ? W - fw - pil : fw; rect(px + n * 0.05, fw + n * 0.1, pil - n * 0.1, H - 2 * fw - n * 0.2, "#fbf8ef");
        const bx = head === "e" ? fw : fw + (W - 2 * fw) * 0.38; rect(bx, fw, (W - 2 * fw) * 0.62, H - 2 * fw, blanket); line(head === "e" ? bx + (W - 2 * fw) * 0.62 : bx, fw, head === "e" ? bx + (W - 2 * fw) * 0.62 : bx, H - fw, "#c9d2df", n * 0.08); }
      else { const py = head === "s" ? H - fw - pil : fw; rect(fw + n * 0.1, py + n * 0.05, W - 2 * fw - n * 0.2, pil - n * 0.1, "#fbf8ef");
        const by = head === "s" ? fw : fw + (H - 2 * fw) * 0.38; rect(fw, by, W - 2 * fw, (H - 2 * fw) * 0.62, blanket); }
      break; }
    case "table": case "nightstand": case "sideboard": case "bench": case "washstand": case "counter": {
      grain(long); border();
      if (k.shape === "sideboard") line(0, p.face === "n" ? n * 0.08 : H - n * 0.08, W, p.face === "n" ? n * 0.08 : H - n * 0.08, "#3b2a1a", n * 0.06);
      if (k.shape === "bench") { /* a vise at one end */ rect(W - n * 0.35, H * 0.15, n * 0.25, H * 0.35, "#3a3b3e"); }
      if (k.shape === "counter") { /* a thick front board on the customers' side */ const b = n * 0.1; p.face === "n" ? rect(0, 0, W, b, shade(col, 0.7)) : p.face === "s" ? rect(0, H - b, W, b, shade(col, 0.7)) : p.face === "w" ? rect(0, 0, b, H, shade(col, 0.7)) : rect(W - b, 0, b, H, shade(col, 0.7)); }
      if (k.shape === "washstand") { disc(W / 2, H / 2, Math.min(W, H) * 0.3, shade(col, 0.75)); }
      break; }
    case "chair": {
      rect(0, 0, W, H, col); border(dark, n * 0.06);
      const t = extra.awayFrom; if (t) { const cx = p.x + p.w / 2, cy = p.y + p.h / 2, dx = cx - t[0], dy = cy - t[1], b = n * 0.12;
        if (Math.abs(dx) > Math.abs(dy)) rect(dx > 0 ? W - b : 0, 0, b, H, dark); else rect(0, dy > 0 ? H - b : 0, W, b, dark); }
      break; }
    case "shelves": case "rack": {
      /* uprights dividing the length, things on each shelf */
      rect(0, 0, W, H, dark); const segs = Math.max(2, Math.round((long ? W : H) / (n * 0.7)));
      for (let i = 0; i < segs; i++) { const a = (i / segs) * (long ? W : H), b = ((i + 1) / segs) * (long ? W : H);
        if (long) { rect(a + 3, 3, b - a - 6, H - 6, col); } else { rect(3, a + 3, W - 6, b - a - 6, col); }
        if (k.shape === "shelves") for (let j = 0; j < 2; j++) { const m = a + (b - a) * (0.3 + j * 0.4); disc(long ? m : W / 2, long ? H / 2 : m, Math.min(W, H) * 0.22, j ? "#b5764a" : "#d3cbb8"); }
        else { /* tongs and hammers hanging: long grey handles */ const m = (a + b) / 2; long ? line(m, H * 0.2, m, H * 0.8, "#2c2d30", n * 0.05) : line(W * 0.2, m, W * 0.8, m, "#2c2d30", n * 0.05); } }
      break; }
    case "wardrobe": {
      grain(!long); border(dark, n * 0.07);
      long ? line(W / 2, 0, W / 2, H, "#2e1f12", n * 0.04) : line(0, H / 2, W, H / 2, "#2e1f12", n * 0.04);
      break; }
    case "chest": {
      grain(long); border(dark, n * 0.06);
      for (const f of [0.25, 0.75]) long ? rect(W * f - n * 0.03, 0, n * 0.06, H, "#3a3633") : rect(0, H * f - n * 0.03, W, n * 0.06, "#3a3633");
      break; }
    case "crate": {
      border(dark, n * 0.08); line(0, 0, W, H, dark, n * 0.07); line(W, 0, 0, H, dark, n * 0.07); break; }
    case "barrel": case "stump": case "bucket": case "stool": {
      g.clearRect(0, 0, W, H); disc(W / 2, H / 2, W / 2, dark); disc(W / 2, H / 2, W / 2 - n * 0.06, col);
      if (k.shape === "barrel") { g.strokeStyle = "#2d2a26"; g.lineWidth = n * 0.035; g.beginPath(); g.arc(W / 2, H / 2, W / 2 - n * 0.1, 0, Math.PI * 2); g.stroke(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; line(W / 2, H / 2, W / 2 + Math.cos(a) * W * 0.4, H / 2 + Math.sin(a) * W * 0.4, dark, 1); } }
      if (k.shape === "stump") for (let i = 1; i < 4; i++) { g.strokeStyle = dark; g.lineWidth = 1.5; g.beginPath(); g.arc(W / 2, H / 2, (W / 2) * i / 4, 0, Math.PI * 2); g.stroke(); }
      if (k.shape === "bucket") { disc(W / 2, H / 2, W / 2 - n * 0.1, "#4f6f80"); line(W * 0.1, H * 0.9, W * 0.95, -H * 0.2, "#c9a86a", n * 0.06); }
      break; }
    case "sack": { g.clearRect(0, 0, W, H); const m = Math.max(1, Math.round((long ? W : H) / (n * 0.55)));
      for (let i = 0; i < m; i++) { const cx = long ? W * (i + 0.5) / m : W / 2, cy = long ? H / 2 : H * (i + 0.5) / m, rx = (long ? W / m : W) * 0.46, ry = (long ? H : H / m) * 0.46;
        g.fillStyle = dark; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = col; g.beginPath(); g.ellipse(cx, cy, rx - n * 0.04, ry - n * 0.04, 0, 0, Math.PI * 2); g.fill(); disc(cx, cy - ry * 0.55, n * 0.05, dark); }
      break; }
    case "trough": { border(dark, n * 0.12); rect(n * 0.12, n * 0.12, W - n * 0.24, H - n * 0.24, "#3d6f86"); break; }
    case "coal": { border(dark, n * 0.1); for (let i = 0; i < 40; i++) disc(n * 0.15 + r() * (W - n * 0.3), n * 0.15 + r() * (H - n * 0.3), n * (0.04 + r() * 0.05), r() > .5 ? "#2b2b2b" : "#0d0d0d"); break; }
    case "forge": case "hearth": {
      /* brick or stone, with the fire pit in the middle */
      const brick = k.shape === "forge"; for (let y = 0; y < H; y += n * 0.18) for (let x = ((y / (n * 0.18)) % 2) * n * 0.15; x < W; x += n * 0.3) { g.strokeStyle = shade(col, 0.7); g.lineWidth = 1; g.strokeRect(x, y, n * (brick ? 0.3 : 0.3), n * 0.18); }
      const pw = W * (brick ? 0.55 : 0.6), ph = H * (brick ? 0.5 : 0.55); rect((W - pw) / 2, (H - ph) / 2, pw, ph, "#1a1410");
      /* 0.4.2: a fire with no glow (an abandoned place's, brief.mjs) is cold grey ash, not embers (seen live on test build 1's abandoned shop) */
      for (let i = 0; i < 25; i++) disc((W - pw) / 2 + r() * pw, (H - ph) / 2 + r() * ph, n * (0.03 + r() * 0.05), p.glow ? (r() > .4 ? "#ff6a10" : "#ffc040") : (r() > .4 ? "#5a5550" : "#8a857e"));
      break; }
    case "chimney": { for (let y = 0; y < H; y += n * 0.2) line(0, y, W, y, shade(col, 0.75), 1); border(shade(col, 0.7)); rect(W * 0.25, H * 0.3, W * 0.5, H * 0.4, "#2a2420"); break; }
    case "anvil": { rect(0, 0, W, H, col); break; }
    case "bellows": { g.fillStyle = shade("#6b4a2c", 0.9); g.fillRect(0, 0, W, H); g.fillStyle = "#4a2e1a"; g.beginPath(); g.ellipse(W * 0.42, H / 2, W * 0.38, H * 0.42, 0, 0, Math.PI * 2); g.fill(); rect(W * 0.78, H * 0.42, W * 0.22, H * 0.16, "#2e2e2e"); break; }
    case "grindstone": { grain(long); border(); g.fillStyle = "#9c968c"; g.beginPath(); g.ellipse(W / 2, H / 2, W * 0.18, H * 0.42, 0, 0, Math.PI * 2); g.fill(); break; }
    case "barstock": { rect(0, 0, W, H, shade("#6b4a2c", 0.9)); for (let i = 1; i < 7; i++) line(n * 0.08, (H * i) / 7, W - n * 0.08, (H * i) / 7, "#5d6064", n * 0.05); break; }
    case "woodbox": case "woodpile": { border(dark); for (let i = 0; i < 14; i++) { g.fillStyle = r() > .5 ? "#8a6a44" : "#6e5034"; g.beginPath(); g.ellipse(n * 0.15 + r() * (W - n * 0.3), n * 0.15 + r() * (H - n * 0.3), n * 0.12, n * 0.09, r() * 3, 0, Math.PI * 2); g.fill(); } break; }
    /* 0.5.1, the yard */
    case "seat": { grain(long); border(); break; }
    case "lanternpost": { g.clearRect(0, 0, W, H); disc(W / 2, H / 2, W / 2, "#2e2e30"); disc(W / 2, H / 2, W * 0.28, p.lit ? "#d8b46a" : "#4a4844"); break; }
    case "garden": { rect(0, 0, W, H, "#5e4630"); const rowsN = Math.max(2, Math.round((long ? H : W) / (n * 0.45)));
      for (let i = 0; i < rowsN; i++) { const o = (i + 0.5) * (long ? H : W) / rowsN; for (let j = 0; j < (long ? W : H) / (n * 0.22); j++) { const t = (j + 0.5) * n * 0.22; disc(long ? t : o, long ? o : t, n * 0.08, r() > .3 ? "#5f8a3a" : "#7aa04a"); } }
      border("#4a3826"); break; }
    case "flowers": { rect(0, 0, W, H, "#5e4630"); for (let i = 0; i < 30; i++) disc(n * 0.08 + r() * (W - n * 0.16), n * 0.08 + r() * (H - n * 0.16), n * 0.07, ["#5f8a3a", "#d8c040", "#c04a5a", "#e8e0d0", "#8a5ab0"][Math.floor(r() * 5)]); break; }
    case "shrub": { g.clearRect(0, 0, W, H); disc(W / 2, H / 2, W / 2, shade(col, 0.8)); for (let i = 0; i < 12; i++) disc(W / 2 + (r() - .5) * W * 0.6, H / 2 + (r() - .5) * H * 0.6, W * (0.12 + r() * 0.1), r() > .5 ? col : shade(col, 1.25)); break; }
    case "tree": {
      /* seen from above: a crown of leafy clumps (a conifer's a star of needled boughs), or bare branches in winter, round a trunk */
      g.clearRect(0, 0, W, H); const cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2;
      if (p.evergreen && !p.dead) { disc(cx, cy, R * 0.92, shade(col, 0.75)); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + r() * 0.2; g.strokeStyle = i % 2 ? col : shade(col, 1.2); g.lineWidth = R * 0.16; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * R * 0.95, cy + Math.sin(a) * R * 0.95); g.stroke(); } disc(cx, cy, R * 0.12, shade(col, 0.6)); break; }
      if (p.bare) { for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + r() * 0.4, L = R * (0.7 + r() * 0.25); line(cx, cy, cx + Math.cos(a) * L, cy + Math.sin(a) * L, p.dead ? "#8a8278" : "#5a4632", Math.max(2, R * 0.07)); } disc(cx, cy, R * 0.14, p.dead ? "#9a9286" : "#5a4632"); break; }
      disc(cx, cy, R * 0.9, shade(col, 0.75)); for (let i = 0; i < 22; i++) { const a = r() * Math.PI * 2, d = r() * R * 0.6; disc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, R * (0.22 + r() * 0.14), r() > .5 ? col : shade(col, 1.25)); }
      break; }
    /* Fable review 3: a windmill's sails edge-on, a lattice of stock and frames */
    case "sails": { g.clearRect(0, 0, W, H);
      if (W >= H) { rect(0, H * 0.4, W, H * 0.2, shade(col, 0.6)); for (let x = 0; x < W; x += n * 0.35) rect(x, 0, n * 0.06, H, shade(col, 0.8)); rect(0, 0, W, H * 0.12, col); rect(0, H * 0.88, W, H * 0.12, col); }
      else { rect(W * 0.4, 0, W * 0.2, H, shade(col, 0.6)); for (let y = 0; y < H; y += n * 0.35) rect(0, y, W, n * 0.06, shade(col, 0.8)); rect(0, 0, W * 0.12, H, col); rect(W * 0.88, 0, W * 0.12, H, col); }   /* Fable review 4: on a side face */
      break; }
    /* Fable review 2: a pigsty, trodden mud inside a low rail fence */
    case "pen": { rect(0, 0, W, H, "#6a5440"); const t = n * 0.12, c2 = shade(col, 1.1); rect(0, 0, W, t, c2); rect(0, H - t, W, t, c2); rect(0, 0, t, H, c2); rect(W - t, 0, t, H, c2); break; }
    case "fence": { rect(0, 0, W, H, shade(col, 0.8)); for (let x = 0; x < W; x += n * 0.25) rect(x, 0, n * 0.1, H, shade(col, 1.15)); break; }
    case "rug": { rect(0, 0, W, H, col); const b = n * 0.15; g.strokeStyle = "#d9b26a"; g.lineWidth = n * 0.05; g.strokeRect(b, b, W - 2 * b, H - 2 * b); g.strokeRect(b * 2, b * 2, W - 4 * b, H - 4 * b); break; }
    case "dais": { rect(0, 0, W, H, shade(col, 1.08)); const e = n * 0.12; rect(0, H - e, W, e, shade(col, 0.75)); rect(W - e, 0, e, H, shade(col, 0.75)); break; }   /* castles part 2 (slice B): a stone step up, its edge shadowed */
    case "pegs": { rect(0, 0, W, H, "#5e4128"); for (let i = 0; i < 3; i++) disc(W / 2, H * (i + 0.5) / 3, n * 0.16, ["#4f5a3a", "#6a3a32", "#3d4a5a"][i]); break; }
    case "candle": { g.clearRect(0, 0, W, H); disc(W / 2, H / 2, W / 2, "#efe6cf"); disc(W / 2, H / 2, W * 0.18, "#ffcf60"); break; }
    case "stairs": {
      /* treads across the flight, lighter as they rise away from the foot (p.face: the side the foot is on), a nosing line on each */
      const steps = 6, alongX = W >= H, fromFoot = { w: 1, e: -1, n: 1, s: -1 }[p.face ?? "w"], len = alongX ? W : H;
      for (let i = 0; i < steps; i++) {
        const k0 = fromFoot > 0 ? (i * len) / steps : len - ((i + 1) * len) / steps, c = shade(col, 0.8 + (0.45 * i) / steps);
        alongX ? rect(k0, 0, len / steps, H, c) : rect(0, k0, W, len / steps, c);
        const edge = fromFoot > 0 ? k0 : k0 + len / steps; alongX ? line(edge, 0, edge, H, shade(col, 0.5), n * 0.04) : line(0, edge, W, edge, shade(col, 0.5), n * 0.04);
      }
      border(shade(col, 0.55), n * 0.05); break; }
    case "stairwell": {
      /* an open hole: the steps going down from the head (p.face: the side you step off on), a tread every ten inches or so, the head's own
         square (a flight three squares long) the landing; the first three treads plain lit wood, each after darker than the last, a dark
         nosing line under each, the far end near black (builder detail, slice 1) */
      const alongX = W >= H, fromHead = { w: 1, e: -1, n: 1, s: -1 }[p.face ?? "w"], len = alongX ? W : H, land = len > 2.5 * n ? len - 2 * n : 0, steps = Math.max(4, Math.round(((len - land) / n) * 6));
      const band = (k0, k1, c) => { const a = fromHead > 0 ? k0 : len - k1; alongX ? rect(a, 0, k1 - k0, H, c) : rect(0, a, W, k1 - k0, c); };
      band(0, len, "#0c0a08"); if (land) band(0, land, shade(col, 3));   /* (shade works in linear light: 3 is about 1.65 times as bright to the eye) */
      for (let i = 0; i < steps; i++) { const k0 = land + (i * (len - land)) / steps, k1 = k0 + (len - land) / steps;
        band(k0, k1, shade(col, i < 3 ? 2.7 - 0.45 * i : Math.max(0.03, 1.3 * Math.pow(0.6, i - 3)))); band(k1 - n * 0.06, k1, shade(col, i < 3 ? 0.4 : 0.12)); }
      band(len - n * 0.25, len, "#050403");
      g.fillStyle = "rgba(0,0,0,.35)"; alongX ? (g.fillRect(0, 0, W, n * 0.06), g.fillRect(0, H - n * 0.06, W, n * 0.06)) : (g.fillRect(0, 0, n * 0.06, H), g.fillRect(W - n * 0.06, 0, n * 0.06, H));
      break; }
    case "casks": {
      /* casks lying on their sides in a timber cradle: each a rounded body with two iron hoops, ends towards the wall and the room */
      rect(0, 0, W, H, shade("#4a3220", 1)); const m = Math.max(1, Math.round((long ? W : H) / (n * 0.95))), cs = (long ? W : H) / m;
      for (let i = 0; i < m; i++) {
        const x = long ? i * cs : 0, y = long ? 0 : i * cs, cw = long ? cs : W, ch = long ? H : cs, inset = n * 0.06;
        g.fillStyle = shade(col, 1.1); g.beginPath(); g.roundRect?.(x + inset, y + inset, cw - 2 * inset, ch - 2 * inset, n * 0.2) ?? g.rect(x + inset, y + inset, cw - 2 * inset, ch - 2 * inset); g.fill();
        for (const f of [0.28, 0.72]) long ? line(x + inset, y + ch * f, x + cw - inset, y + ch * f, "#3a3a3a", n * 0.05) : line(x + cw * f, y + inset, x + cw * f, y + ch - inset, "#3a3a3a", n * 0.05);
      }
      break; }
    case "roof": {
      /* rows of shingles across the roof, so it never reads as a floor */
      for (let y = 0; y < H; y += n * 0.3) { line(0, y, W, y, shade(col, 0.6), n * 0.04); const o = (Math.round(y / (n * 0.3)) % 2) * n * 0.25; for (let x = o; x < W; x += n * 0.5) line(x, y, x, y + n * 0.3, shade(col, 0.7), n * 0.02); }
      border(shade(col, 0.5), n * 0.08); break; }
    /* 0.7.0: ruins and crypts */
    case "rubble": { g.clearRect(0, 0, W, H); for (let i = 0; i < 26; i++) { const rx = W * (0.1 + r() * 0.8), ry = H * (0.1 + r() * 0.8), rr = n * (0.06 + r() * 0.12); g.fillStyle = ["#8a8378", "#6f695f", "#9c958a", "#5e4a36"][Math.floor(r() * 4)]; g.beginPath(); g.ellipse(rx, ry, rr * 1.3, rr, r() * 3, 0, Math.PI * 2); g.fill(); } break; }
    case "sarcophagus": { border(shade(col, 0.6), n * 0.08); const b = n * 0.14; rect(b, b, W - 2 * b, H - 2 * b, shade(col, 1.1)); g.strokeStyle = shade(col, 0.7); g.lineWidth = n * 0.03; g.strokeRect(b * 1.6, b * 1.6, W - 3.2 * b, H - 3.2 * b); break; }
    case "niches": { rect(0, 0, W, H, "#4a4640"); const m = Math.max(1, Math.round((long ? W : H) / (n * 0.7))); for (let i = 0; i < m; i++) { const a = (i + 0.15) * (long ? W : H) / m, L = 0.7 * (long ? W : H) / m; long ? rect(a, H * 0.15, L, H * 0.7, "#24221f") : rect(W * 0.15, a, W * 0.7, L, "#24221f"); } break; }
    case "altar": { border(shade(col, 0.6), n * 0.08); rect(n * 0.12, n * 0.12, W - n * 0.24, n * 0.1, shade(col, 1.2)); break; }
    case "statue": { g.clearRect(0, 0, W, H); rect(0, 0, W, H, shade(col, 0.8)); disc(W / 2, H / 2, Math.min(W, H) * 0.32, shade(col, 1.15)); disc(W / 2, H * 0.4, Math.min(W, H) * 0.14, shade(col, 1.3)); break; }
    case "pillar": { g.clearRect(0, 0, W, H); disc(W / 2, H / 2, W / 2, shade(col, 0.85)); disc(W / 2, H / 2, W * 0.4, shade(col, 1.1)); break; }
    case "urn": { g.clearRect(0, 0, W, H); disc(W / 2, H / 2, W / 2, shade(col, 0.9)); disc(W / 2, H / 2, W * 0.25, "#2a2622"); break; }
    case "bones": { g.clearRect(0, 0, W, H); for (let i = 0; i < 9; i++) { const x0 = W * r(), y0 = H * r(), a = r() * Math.PI; line(x0, y0, x0 + Math.cos(a) * n * 0.35, y0 + Math.sin(a) * n * 0.35, "#e2dac4", n * 0.06); } disc(W * 0.7, H * 0.4, n * 0.13, "#e8e0cc"); break; }
    /* castles part 2 (slice C): a murder hole's iron grate (a dark hole under a lattice of bars), the portcullis winch (a drum on its frame
       with capstan bars) and the cauldron over its brazier */
    case "grate": { rect(0, 0, W, H, "#141414"); const m = Math.max(2, Math.round(W / (n * 0.2))), k = Math.max(2, Math.round(H / (n * 0.2)));
      for (let i = 0; i <= m; i++) line((W * i) / m, 0, (W * i) / m, H, "#5d6064", n * 0.05); for (let i = 0; i <= k; i++) line(0, (H * i) / k, W, (H * i) / k, "#5d6064", n * 0.05); border("#3a3a3c", n * 0.06); break; }
    case "winch": { const alongX = W >= H; rect(0, 0, W, H, shade(col, 0.7)); alongX ? rect(W * 0.1, H * 0.2, W * 0.8, H * 0.6, shade(col, 1.15)) : rect(W * 0.2, H * 0.1, W * 0.6, H * 0.8, shade(col, 1.15));
      for (let i = 1; i < 8; i++) alongX ? line(W * (0.1 + 0.1 * i), H * 0.2, W * (0.1 + 0.1 * i), H * 0.8, shade(col, 0.8), n * 0.03) : line(W * 0.2, H * (0.1 + 0.1 * i), W * 0.8, H * (0.1 + 0.1 * i), shade(col, 0.8), n * 0.03);
      alongX ? line(W * 0.05, H / 2, W * 0.95, H / 2, "#3a3a3c", n * 0.08) : line(W / 2, H * 0.05, W / 2, H * 0.95, "#3a3a3c", n * 0.08); break; }
    /* castles part 2 (Fable review 26, C1-3: no fire pit on an upper floor): the cauldron on an iron trivet over a brazier, its coals showing
       round the pot's rim (cold ash when not lit) */
    case "cauldron": { g.clearRect(0, 0, W, H); disc(W / 2, H / 2, W / 2, "#2e3033"); disc(W / 2, H / 2, W * 0.45, p.lit === false ? "#3a3632" : "#c8743a");
      for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 3; line(W / 2, H / 2, W / 2 + Math.cos(a) * W * 0.47, H / 2 + Math.sin(a) * H * 0.47, "#3a3a3c", n * 0.05); }
      disc(W / 2, H / 2, W * 0.35, "#1e1f21"); disc(W / 2, H / 2, W * 0.26, p.lit === false ? "#2a2826" : "#3a3020"); break; }
    case "brazier": { g.clearRect(0, 0, W, H); disc(W / 2, H / 2, W / 2, "#2e3033"); disc(W / 2, H / 2, W * 0.34, p.lit === false ? "#3a3632" : "#c8743a"); break; }
    case "pew": { grain(long); border(); line(0, long ? H * 0.2 : 0, long ? W : W * 0.2, long ? H * 0.2 : H, shade(col, 0.55), n * 0.08); break; }
    case "ossuary": { rect(0, 0, W, H, "#5b4129"); for (let i = 0; i < 12; i++) disc(W * (0.08 + r() * 0.84), H * (0.2 + r() * 0.6), Math.min(W, H) * 0.25, r() > .7 ? "#e8e0cc" : "#d6ccb2"); break; }
    case "circle": { g.clearRect(0, 0, W, H); g.strokeStyle = col; g.lineWidth = n * 0.06; g.beginPath(); g.arc(W / 2, H / 2, Math.min(W, H) * 0.45, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(W / 2, H / 2, Math.min(W, H) * 0.36, 0, Math.PI * 2); g.stroke();
      g.beginPath(); for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i * 4 * Math.PI / 5, R = Math.min(W, H) * 0.36; i ? g.lineTo(W / 2 + Math.cos(a) * R, H / 2 + Math.sin(a) * R) : g.moveTo(W / 2 + Math.cos(a) * R, H / 2 + Math.sin(a) * R); } g.stroke(); break; }
    /* 0.8.0: a farm (site.mjs) */
    case "stall": {
      /* straw on the floor only: the plank sides, posts, manger and bucket are modelled (buildScene, builder detail slice 1) */
      rect(0, 0, W, H, "#c9ad6a"); for (let i = 0; i < 90; i++) { const x0 = r() * W, y0 = r() * H, a = r() * Math.PI; line(x0, y0, x0 + Math.cos(a) * n * 0.3, y0 + Math.sin(a) * n * 0.3, r() > .5 ? "#dcc27c" : "#a8894a", n * 0.025); }
      break; }
    case "hay": case "bales": {
      /* bales in rows (straw-gold blocks with dark twine), or loose hay heaped */
      rect(0, 0, W, H, shade(col, 0.85)); const bw = n * 0.7, bh = n * 0.4;
      for (let y = 0; y < H; y += bh) for (let x = ((y / bh) % 2) * bw / 2 - bw / 2; x < W; x += bw) { rect(x + 1, y + 1, bw - 2, bh - 2, r() > .5 ? col : shade(col, 1.12)); line(x + bw * 0.33, y, x + bw * 0.33, y + bh, "#6a5a30", n * 0.015); line(x + bw * 0.66, y, x + bw * 0.66, y + bh, "#6a5a30", n * 0.015); }
      break; }
    case "haystack": { g.clearRect(0, 0, W, H); disc(W / 2, H / 2, W / 2, shade(col, 0.8)); for (let i = 0; i < 60; i++) { const a = r() * Math.PI * 2, d = r() * W * 0.45; line(W / 2 + Math.cos(a) * d, H / 2 + Math.sin(a) * d, W / 2 + Math.cos(a) * (d + n * 0.2), H / 2 + Math.sin(a) * (d + n * 0.2), r() > .5 ? col : shade(col, 1.15), n * 0.03); } disc(W / 2, H / 2, W * 0.12, shade(col, 0.7)); break; }
    case "well": { g.clearRect(0, 0, W, H); disc(W / 2, H / 2, W / 2, shade(col, 0.9)); disc(W / 2, H / 2, W * 0.34, "#1d2a30"); line(W * 0.08, H / 2, W * 0.92, H / 2, "#6a4a2c", n * 0.1); rect(W * 0.44, H * 0.4, W * 0.12, H * 0.2, "#7a5a3a"); break; }
    case "cart": {
      /* a cart's bed of planks, two wheels at its sides, its shafts reaching out at one end */
      const alongX = W >= H, bed = alongX ? [W * 0.08, H * 0.18, W * 0.6, H * 0.64] : [W * 0.18, H * 0.08, W * 0.64, H * 0.6];
      rect(...bed, col); for (let i = 1; i < 5; i++) alongX ? line(bed[0] + bed[2] * i / 5, bed[1], bed[0] + bed[2] * i / 5, bed[1] + bed[3], shade(col, 0.7), n * 0.03) : line(bed[0], bed[1] + bed[3] * i / 5, bed[0] + bed[2], bed[1] + bed[3] * i / 5, shade(col, 0.7), n * 0.03);
      if (alongX) { rect(W * 0.3, 0, W * 0.16, H * 0.16, "#3a2a1a"); rect(W * 0.3, H * 0.84, W * 0.16, H * 0.16, "#3a2a1a"); line(W * 0.68, H * 0.3, W, H * 0.35, "#6a4a2c", n * 0.06); line(W * 0.68, H * 0.7, W, H * 0.65, "#6a4a2c", n * 0.06); }
      else { rect(0, H * 0.3, W * 0.16, H * 0.16, "#3a2a1a"); rect(W * 0.84, H * 0.3, W * 0.16, H * 0.16, "#3a2a1a"); line(W * 0.3, H * 0.68, W * 0.35, H, "#6a4a2c", n * 0.06); line(W * 0.7, H * 0.68, W * 0.65, H, "#6a4a2c", n * 0.06); }
      g.clearRect(...(alongX ? [W * 0.68, 0, W * 0.32, H * 0.25] : [0, H * 0.68, W * 0.25, H * 0.32])); break; }
    case "muck": { g.clearRect(0, 0, W, H); g.fillStyle = shade(col, 0.9); g.beginPath(); g.ellipse(W / 2, H / 2, W * 0.48, H * 0.46, 0, 0, Math.PI * 2); g.fill(); for (let i = 0; i < 30; i++) disc(W * (0.15 + r() * 0.7), H * (0.15 + r() * 0.7), n * 0.06, r() > .6 ? "#c9ad6a" : shade(col, 0.7)); break; }
    case "plough": { g.clearRect(0, 0, W, H); const alongX = W >= H; alongX ? (line(0, H / 2, W * 0.8, H / 2, col, n * 0.12), rect(W * 0.75, H * 0.25, W * 0.2, H * 0.5, "#4b4038"), line(0, H * 0.2, W * 0.3, H / 2, col, n * 0.08), line(0, H * 0.8, W * 0.3, H / 2, col, n * 0.08))
      : (line(W / 2, 0, W / 2, H * 0.8, col, n * 0.12), rect(W * 0.25, H * 0.75, W * 0.5, H * 0.2, "#4b4038"), line(W * 0.2, 0, W / 2, H * 0.3, col, n * 0.08), line(W * 0.8, 0, W / 2, H * 0.3, col, n * 0.08)); break; }
    case "barrow": { g.clearRect(0, 0, W, H); const alongX = W >= H; rect(alongX ? W * 0.15 : W * 0.1, alongX ? H * 0.1 : H * 0.15, alongX ? W * 0.55 : W * 0.8, alongX ? H * 0.8 : H * 0.55, col); disc(alongX ? W * 0.85 : W / 2, alongX ? H / 2 : H * 0.85, Math.min(W, H) * 0.18, "#3a2a1a"); break; }
    case "bin": { border(shade(col, 0.6), n * 0.08); rect(n * 0.1, n * 0.1, W - n * 0.2, H - n * 0.2, "#c8a85a"); for (let i = 0; i < 40; i++) disc(n * 0.12 + r() * (W - n * 0.24), n * 0.12 + r() * (H - n * 0.24), n * 0.025, "#a8883a"); for (let i = 1; i < 3; i++) line(W * i / 3, 0, W * i / 3, H, shade(col, 0.6), n * 0.05); break; }
    /* castles part 2 (slice A): a spiral stair from above, wedge steps round a newel post rising clockwise (darker as they go down), its
       open side (p.face) the way on; a straw pallet; an iron ring in a cell's wall */
    case "spiral": {
      /* builder detail, slice 1: wedge treads rising clockwise round the newel from the open side (p.face), each a little lighter than the
         last, the highest the lightest; where the stair passes over its own foot a dark gap, so the turn reads */
      g.clearRect(0, 0, W, H); rect(0, 0, W, H, shade(col, 0.6)); const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.48, steps = 12, gap = 0.22;
      const start = { e: 0, s: Math.PI / 2, w: Math.PI, n: -Math.PI / 2 }[p.face ?? "s"] + gap, sweep = (2 * Math.PI - gap) / steps;
      g.fillStyle = "#0b0a09"; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, start - gap - 0.02, start + 0.02); g.closePath(); g.fill();
      for (let i = 0; i < steps; i++) { const a0 = start + i * sweep, a1 = a0 + sweep;
        g.fillStyle = shade(col, 0.16 + (1.6 * i) / (steps - 1)); g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, a0, a1); g.closePath(); g.fill();
        line(cx, cy, cx + Math.cos(a0) * R, cy + Math.sin(a0) * R, shade(col, 0.12), n * 0.06); }   /* the nosing's shadow on the step below */
      g.strokeStyle = shade(col, 0.45); g.lineWidth = n * 0.08; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.stroke(); disc(cx, cy, R * 0.16, shade(col, 0.5)); disc(cx, cy, R * 0.1, shade(col, 0.8)); break; }
    case "straw": { rect(0, 0, W, H, "#c8a85a"); for (let i = 0; i < 70; i++) { const x0 = r() * W, y0 = r() * H, a = r() * Math.PI; line(x0, y0, x0 + Math.cos(a) * n * 0.25, y0 + Math.sin(a) * n * 0.25, r() > .5 ? "#a8883a" : "#e0c47a", n * 0.025); } break; }
    case "lantern": { rect(0, 0, W, H * 0.3, "#2e2e30"); if (p.lit !== false) { disc(W / 2, H * 0.62, Math.min(W, H) * 0.42, "#2e2e30"); disc(W / 2, H * 0.62, Math.min(W, H) * 0.26, "#ffcf70"); } break; }   /* Fable review 24 (A1-5) */
    case "ring": { rect(0, 0, W, H, "#4a4a4e"); g.strokeStyle = "#2a2a2e"; g.lineWidth = n * 0.05; g.beginPath(); g.arc(W / 2, H / 2, Math.min(W, H) * 0.35, 0, Math.PI * 2); g.stroke(); break; }
    default: border();
  }
}

const mat = (color, extra = {}) => new T.MeshStandardMaterial({ color: new T.Color(color), roughness: 0.9, metalness: 0, ...extra });
function box(w, h, d, m, x, y, z, { cast = true, receive = true } = {}) {
  const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), m); mesh.position.set(x, y, z); mesh.castShadow = cast; mesh.receiveShadow = receive; return mesh;
}
function topMaterial(p, doc, extra) {
  const n = 128, W = Math.max(8, Math.round(p.w * n)), H = Math.max(8, Math.round(p.h * n)), c = doc.createElement("canvas"); c.width = W; c.height = H;
  drawTop(p, c.getContext("2d"), W, H, n, extra);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  return mat("#ffffff", { map: t, transparent: kindOf(p).round || kindOf(p).shape === "candle", alphaTest: 0.5, ...(p.glow ? { emissive: new T.Color(p.glow), emissiveIntensity: 0.12, emissiveMap: t } : {}) });
}

/* ---------- builder detail, slice 1: roofs modelled by their form ---------- */
/** A flat face through 3 or 4 points (feet, [x, y, z], in order round it) with a texture corner `uv` each: the bundle has no BufferGeometry
    of its own, so a 1-by-1 PlaneGeometry's corners are moved there, wound to face up (the camera's side). */
function face(pts, uv, m) {
  const g = new T.PlaneGeometry(1, 1, 1, 1), o = pts.length === 3 ? [0, 1, 2, 2] : [0, 1, 3, 2], pos = g.attributes.position, tex = g.attributes.uv;
  o.forEach((j, i) => { pos.setXYZ(i, ...pts[j]); tex.setXY(i, ...uv[j]); });
  const [a, b, c] = [0, 2, 1].map(i => [pos.getX(i), pos.getY(i), pos.getZ(i)]);
  if ((c[0] - a[0]) * (b[2] - a[2]) - (c[2] - a[2]) * (b[0] - a[0]) < 0) g.index.array.set([0, 1, 2, 2, 1, 3]);
  g.computeVertexNormals(); const mesh = new T.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true; return mesh;
}
/** One slope's texture, `L` feet along its eave by `D` up to the ridge: shingle courses parallel to the eave (and so to the ridge), the
    joints staggered, darkening down the fall to a dark drip band at the eave, and the slope's other edges (`poly`, [s, t] feet, its first edge the eave) stroked dark:
    the hips and verges. `tone` the slope's own: the sunny side lighter, the far side clearly darker (from straight overhead the light alone
    hardly tells them apart). */
function slopeTex(L, D, tone, poly, doc) {
  const k = Math.min(12, 2048 / Math.max(L, D)), W = Math.max(8, Math.ceil(L * k)), H = Math.max(8, Math.ceil(D * k)), c = doc.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d"), col = shade(COLORS.roof, tone), Y = t => H - t * k, r = rng(hashOf(`${L}|${D}|${tone}`));
  g.fillStyle = col; g.fillRect(0, 0, W, H);
  for (let t = 0.6, i = 0; t < D; t += 1.1, i++) { g.fillStyle = shade(col, 0.68); g.fillRect(0, Y(t) - k * 0.07, W, k * 0.14);
    for (let s = (i % 2) * 0.8; s < L; s += 1.6) { g.fillStyle = shade(col, 0.76 + r() * 0.12); g.fillRect(s * k, Y(t + 1.1), k * 0.08, k * 1.1); } }
  const fall = g.createLinearGradient(0, 0, 0, H); fall.addColorStop(0, "rgba(255,240,220,.1)"); fall.addColorStop(1, "rgba(0,0,0,.28)"); g.fillStyle = fall; g.fillRect(0, 0, W, H);   /* darker down the fall */
  g.fillStyle = shade(col, 0.5); g.fillRect(0, Y(0.6), W, k * 0.6);
  g.strokeStyle = shade(col, 0.42); g.lineWidth = k * 0.4; g.beginPath(); poly.slice(1).forEach(([s, t], i) => i ? g.lineTo(s * k, Y(t)) : g.moveTo(s * k, Y(t))); g.lineTo(poly[0][0] * k, Y(poly[0][1])); g.stroke();
  const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; return mat("#ffffff", { map: tx });
}
/** A pitched roof (`r.form`: gable, hip or leanto) as real faces in the roof's own rectangle, its ridge just under the old slab's top (a
    storey down, `below`): a gable two slopes meeting at a ridge cap with its gable ends, a hip four faces, a lean-to one slope from its high
    edge (where this floor's rooms stand against it: the taller wall) with the flashing along it. The ridge runs along `r.ridge` where the
    builder set it (a castle's), else along the longer side. */
function pitchedRoof(r, floor, scene, doc) {
  const F = SQ_FT, x0 = r.x * F, z0 = r.y * F, top = -1.35 - 10 * ((r.below ?? 1) - 1), on = (x, y) => floor.rooms.some(q => x > q.x && x < q.x + q.w && y > q.y && y < q.y + q.h);
  const high = r.form === "leanto" ? ["n", "s", "w", "e"].find(sd => [0.3, 0.7].some(f => { const [x, y] = { n: [r.x + r.w * f, r.y - 0.5], s: [r.x + r.w * f, r.y + r.h + 0.5], w: [r.x - 0.5, r.y + r.h * f], e: [r.x + r.w + 0.5, r.y + r.h * f] }[sd]; return on(x, y); })) : null;
  const form = r.form === "leanto" && !high ? "gable" : r.form ?? "gable", along = high ? high === "n" || high === "s" : r.ridge ? r.ridge !== "y" : r.w >= r.h;
  /* the roof's own frame: a along the ridge, b across it; P to the world (x, y, z) */
  const La = (along ? r.w : r.h) * F, Lb = (along ? r.h : r.w) * F, P = (a, b, y) => (along ? [x0 + a, y, z0 + b] : [x0 + b, y, z0 + a]);
  const D0 = form === "leanto" ? Lb : Math.min(Lb, La) / 2, rise = Math.min(4, D0 * (form === "leanto" ? 0.35 : 0.6)), eave = top - rise;
  /* one slope: its eave from O along sd, rising along td for D feet to the ridge; its tone by how far it faces the sun (render's sun: east
     and a little more south of overhead) */
  const slope = (O, sd, td, L, D, poly) => {
    const w = along ? [td[0], td[1]] : [td[1], td[0]], tone = 0.8 - 0.45 * (w[0] * 0.51 + w[1] * 0.86);
    const at = ([s, t]) => P(O[0] + s * sd[0] + t * td[0], O[1] + s * sd[1] + t * td[1], eave + (rise * t) / D);
    scene.add(face(poly.map(at), poly.map(([s, t]) => [s / L, t / D]), slopeTex(L, D, tone, poly, doc)));
  };
  const cap = (a0, a1, b) => { const [cx, , cz] = P((a0 + a1) / 2, b, 0), L = Math.max(0.6, a1 - a0);
    scene.add(box(along ? L : 1.2, 0.3, along ? 1.2 : L, mat(shade(COLORS.roof, 0.3)), cx, top + 0.1, cz, { receive: false })); };
  if (form === "leanto") {
    const hiB = high === "n" || high === "w" ? 0 : Lb;
    hiB ? slope([0, 0], [1, 0], [0, 1], La, Lb, [[0, 0], [La, 0], [La, Lb], [0, Lb]]) : slope([La, Lb], [-1, 0], [0, -1], La, Lb, [[0, 0], [La, 0], [La, Lb], [0, Lb]]);
    cap(0, La, hiB ? Lb - 0.45 : 0.45); return;
  }
  const h = D0, end = form === "hip" ? h : 0;
  slope([0, 0], [1, 0], [0, 1], La, h, [[0, 0], [La, 0], [La - end, h], [end, h]]);
  slope([La, Lb], [-1, 0], [0, -1], La, h, [[0, 0], [La, 0], [La - end, h], [end, h]]);
  if (form === "hip") { slope([0, Lb], [0, -1], [1, 0], Lb, h, [[0, 0], [Lb, 0], [Lb / 2, h]]); slope([La, 0], [0, 1], [-1, 0], Lb, h, [[0, 0], [Lb, 0], [Lb / 2, h]]); }
  else for (const a of [0, La]) scene.add(face([P(a, 0, eave), P(a, Lb, eave), P(a, Lb / 2, top)], [[0, 0], [1, 0], [0.5, 1]], mat(shade(COLORS.roof, 0.55))));   /* the gable ends */
  if (La - 2 * end > 0.01) cap(end, La - end, Lb / 2);
}

/** Castles part 3, run 2: the top of a gable roof seen from above (`r.ridge` "x" or "y": the ridge along the middle that way): two slopes of
    shingle courses parallel to the ridge, the second slope a little darker, a ridge strip between them and a darker band at the eaves. */
function ridgeTop(r, doc) {
  const n = 64, W = Math.max(8, Math.round(r.w * n)), H = Math.max(8, Math.round(r.h * n)), c = doc.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d"), along = r.ridge !== "y", L = along ? W : H, A = along ? H : W, col = COLORS.roof;
  /* drawn with the ridge along x on a turned context when it runs along y */
  if (!along) { g.translate(W, 0); g.rotate(Math.PI / 2); }
  const rect = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); }, line = (x0, y0, x1, y1, f, wd) => { g.strokeStyle = f; g.lineWidth = wd; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  const mid = A / 2, course = n * 0.3;
  rect(0, 0, L, mid, shade(col, 1.08)); rect(0, mid, L, A - mid, shade(col, 0.86));
  for (const [y0, y1, f] of [[0, mid, 1.08], [mid, A, 0.86]]) for (let y = y0, i = 0; y < y1; y += course, i++) {
    line(0, y, L, y, shade(col, 0.6 * f), n * 0.04); const o = (i % 2) * n * 0.25; for (let x = o; x < L; x += n * 0.5) line(x, y, x, Math.min(y1, y + course), shade(col, 0.7 * f), n * 0.02); }
  rect(0, mid - n * 0.12, L, n * 0.24, shade(col, 0.62)); line(0, mid, L, mid, shade(col, 0.45), n * 0.05);
  g.strokeStyle = shade(col, 0.5); g.lineWidth = n * 0.08; g.strokeRect(n * 0.04, n * 0.04, L - n * 0.08, A - n * 0.08);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return mat("#ffffff", { map: t });
}

/** Builds the 3D scene of one floor. Units are feet: x to the right, z downwards on the map, y up. */
export function buildScene(place, floor, doc = globalThis.document) {
  const scene = new T.Scene(), F = SQ_FT, W = place.cols * F, H = place.rows * F, pad = padTo(place);
  scene.background = new T.Color("#000000");
  /* what lies outside the walls (0.4.0, floor.outside): the yard at the floor's own level (the ground floor); the yard far below with the
     lower roofs just under the floor (an upper floor, "below": its outside is open air, so the painter shows the ground a storey or two
     down); or solid dark earth with no paths (a cellar, "earth") */
  const GW = (pad.cols + 4) * F, GH = (pad.rows + 4) * F, out = floor.outside ?? "yard", drop = out === "below" ? -Math.max(10, floor.elev ?? 10) : 0;
  /* the yard far below is shaded a little darker, and the rooms' floors cast the building's shadow on it, so it reads as further away */
  const ground = new T.Mesh(new T.PlaneGeometry(GW, GH), mat(drop < 0 ? "#b8b8b8" : "#ffffff", { map: floorTexture(out === "earth" ? "deepEarth" : out === "rock" ? "bedrock" : COLORS[place.yard?.ground] ? place.yard.ground : "grass", 7, doc) }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(W / 2, drop, H / 2); ground.receiveShadow = true; scene.add(ground);
  ground.material.map.repeat.set(GW / F / 3, GH / F / 3);
  /* castles part 4, slice C: a court castle's ground inside the curtain (beaten earth, cobbles before the doors), under the paths */
  if (out !== "earth" && out !== "rock") for (const p of place.yard?.patches ?? []) {
    const m = new T.Mesh(new T.PlaneGeometry(p.w * F, p.h * F), mat(COLORS[p.tex] ?? COLORS.earth)); m.rotation.x = -Math.PI / 2;
    m.position.set((p.x + p.w / 2) * F, drop + (p.tex === "earth" ? 0.01 : p.tex === "grass" ? 0.0125 : 0.015), (p.y + p.h / 2) * F); m.receiveShadow = true; scene.add(m);
  }
  if (out !== "earth" && out !== "rock") for (const p of (place.yard?.paths ?? []).filter(p => !p.court)) {
    const m = new T.Mesh(new T.PlaneGeometry(p.w * F, p.h * F), mat(COLORS.path)); m.rotation.x = -Math.PI / 2;
    m.position.set((p.x + p.w / 2) * F, drop + 0.02, (p.y + p.h / 2) * F); m.receiveShadow = true; scene.add(m);
  }
  /* the roof of the rooms below that no upper floor covers (a smithy's workshop), a building with no floor this high: just under this floor's
     level. Builder detail, slice 1: modelled by its form (pitchedRoof); a flat one (a castle's walk over its gate: C1-1) or a stone slab is
     the plain slab it was. The roof sheet's swatch (roofsheet.mjs, `bld` "sheet") keeps its drawn gable exactly: the painted sheet is cut
     by the swatch's own geometry, so its photograph must not move */
  for (const r of floor.roofs ?? []) {
    if (r.bld !== "sheet" && !r.flat && r.form !== "slab") { pitchedRoof(r, floor, scene, doc); continue; }
    const side = mat(shade(COLORS.roof, 0.7)), m = new T.Mesh(new T.BoxGeometry(r.w * F, 1, r.h * F), r.flat ? mat(COLORS.walltop) : r.form === "slab" ? mat(COLORS.stone) : [side, side, ridgeTop(r, doc), side, side, side]);
    m.position.set((r.x + r.w / 2) * F, -1.5 - 10 * ((r.below ?? 1) - 1), (r.y + r.h / 2) * F); m.receiveShadow = true; scene.add(m);   /* `below`: storeys down (review 6) */
  }
  /* floors of the rooms */
  floor.rooms.forEach((r, i) => {
    const tex = floorTexture(r.floor, 11 + i, doc); tex.repeat.set(r.w / 2, r.h / 2);
    const m = new T.Mesh(new T.PlaneGeometry(r.w * F, r.h * F), mat("#ffffff", { map: tex })); m.rotation.x = -Math.PI / 2;
    m.position.set((r.x + r.w / 2) * F, 0.05, (r.y + r.h / 2) * F); m.receiveShadow = true; m.castShadow = drop < 0; scene.add(m);
  });
  /* walls, doors and windows from the cut segments */
  const wallM = mat(COLORS.wall), topM = mat(COLORS.wallTop), thM = mat(COLORS.threshold), frameM = mat(COLORS.frame), glassM = mat(COLORS.glass, { roughness: 0.15 });
  /* the daylight patch fades out from the window, so it reads as light and never as a mat or a box */
  const dayC = doc.createElement("canvas"); dayC.width = 64; dayC.height = 64; { const g = dayC.getContext("2d"), gr = g.createLinearGradient(0, 0, 0, 64);
    gr.addColorStop(0, "rgba(255,244,200,0.55)"); gr.addColorStop(1, "rgba(255,244,200,0)"); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); }
  const dayTex = new T.CanvasTexture(dayC);
  const dayM = new T.MeshBasicMaterial({ map: dayTex, transparent: true, depthWrite: false });
  /* the ends of every doorway: a wall stops there flush, so the gap in the photograph is the door's full square (0.3.1) */
  /* only a doorway in the same wall run counts: a door starting at a corner leaves the wall across it running on to close the corner */
  const doorEnds = segments(floor).filter(x => x.type === "door" || x.type === "gap" || x.type === "stub").flatMap(x => [[x.a, x.wall], [x.b, x.wall]]);
  const atDoor = (q, wi) => doorEnds.some(([d, w]) => w === wi && same(d, q));
  for (const s of segments(floor)) {
    const ax = s.a[0] * F, az = s.a[1] * F, bx = s.b[0] * F, bz = s.b[1] * F, len = Math.hypot(bx - ax, bz - az), horiz = Math.abs(bz - az) < 1e-6;
    const t = WALL_T[s.kind] ?? 1, cx = (ax + bx) / 2, cz = (az + bz) / 2, rs = rng(hashOf(`${s.a}|${s.b}`));
    /* 0.7.0: a ruin's standing walls are broken off at the top, each stretch at its own height */
    /* 0.8.0 (MG-24): the height is place.mjs `wallHeight`, the same number the writer reads; the stream's first number is that height's */
    const h = wallHeight(floor, s); if (floor.ruin) rs();
    const along = (L, across, y, hh, m, opts) => scene.add(box(horiz ? L : across, hh, horiz ? across : L, m, cx, y, cz, opts));
    if (s.type === "wall") {
      /* solid walls run a half thickness past their ends so corners close, except at a doorway: 0.3.1 (Rhea, 2026-12-08, 9:58 PM, "make sure
         the door fits the width, there is a big gap here"): running into the doorway the walls left a gap 3.6 ft wide for a 5 ft door, and
         Google painted the opening its own width, once half again too wide. Now the gap is exactly the door's square. */
      const ea = atDoor(s.a, s.wall) ? 0 : t / 2, eb = atDoor(s.b, s.wall) ? 0 : t / 2, L = len + ea + eb, sh = (eb - ea) / 2;
      const ux = (bx - ax) / (len || 1), uz = (bz - az) / (len || 1);
      for (const [y, hh, m, o] of [[h / 2, h, wallM, {}], [h + 0.1, 0.2, topM, { cast: false }]])
        scene.add(box(horiz ? L : t, hh, horiz ? t : L, m, cx + ux * sh, y, cz + uz * sh, o));
    } else if (s.type === "door") {
      /* an empty doorway with a stone threshold across the wall's thickness. 0.3.1 (Rhea, 2026-12-08, card "Foundry draws the doors"): Google
         painted doors outside the wall or as gaps whatever the photograph showed, so the painting shows only the doorway and Foundry draws the
         leaf on the wall line (place.mjs foundryWalls). A leaf here would only invite Google to paint one. */
      along(len, t, 0.15, 0.3, thM, { cast: false });
      /* timber jambs at both ends mark the opening's edges (0.3.1: in the frame's dark wood, so the painter sees where the doorway stops); a pair's two halves are one open doorway, so no post where they meet */
      const jx = horiz ? len / 2 - 0.125 : 0, jz = horiz ? 0 : len / 2 - 0.125, o = s.opening;
      const mate = o?.pair ? floor.openings.find(d => d !== o && d.kind === "door" && d.pair === o.pair) : null;
      const shared = q => mate && [mate.a, mate.b].some(m => same(m, q));
      for (const sgn of [-1, 1]) {
        /* sgn -1 is the end nearer the smaller coordinate */
        const end = (horiz ? s.a[0] < s.b[0] : s.a[1] < s.b[1]) === (sgn < 0) ? s.a : s.b;
        if (!shared(end)) scene.add(box(horiz ? 0.25 : t, h, horiz ? t : 0.25, frameM, cx + sgn * jx, h / 2, cz + sgn * jz));
      }
    } else if (s.type === "gap") {
      /* 0.7.0: an empty doorway (a ruin's, a crypt's archway): a stone threshold; a breach in a ruin: the wall's broken footing, a little stone
         left along the line. A crypt's archway has stone jambs (no timber) so the painter sees where it stops */
      const o = s.opening;
      if (o?.broken) along(len, t, 0.3, 0.6, wallM, { cast: false });
      /* 0.8.3 (Fable review 15, R83-15-4, and live R83-16-3): an archway has no threshold: from above, a grey stone strip the length of the gap
         was painted as a low wall across the landing's arch, even when the words said it was open. Its jambs show where it stops */
      else if (!o?.arch) along(len, t, 0.15, 0.3, thM, { cast: false });
      if (o?.arch) { const jx = horiz ? len / 2 - 0.2 : 0, jz = horiz ? 0 : len / 2 - 0.2, mate = o.pair ? floor.openings.find(d => d !== o && d.pair === o.pair) : null;
        for (const sgn of [-1, 1]) { const end = (horiz ? s.a[0] < s.b[0] : s.a[1] < s.b[1]) === (sgn < 0) ? s.a : s.b; if (mate && [mate.a, mate.b].some(m => same(m, end))) continue;
          scene.add(box(horiz ? 0.4 : t + 0.3, WALL_H.inner, horiz ? t + 0.3 : 0.4, wallM, cx + sgn * jx, WALL_H.inner / 2, cz + sgn * jz)); } }
    } else if (s.type === "stub") {
      /* 0.7.0: a wall fallen to a low stub, knee to waist high, its top ragged: short blocks of different heights along it */
      const m = Math.max(1, Math.round(len / 1.6));
      for (let i = 0; i < m; i++) { const hh = 1.2 + rs() * 2.2, L = len / m, c = -len / 2 + L * (i + 0.5);
        scene.add(box(horiz ? L : t, hh, horiz ? t : L, wallM, cx + (horiz ? c : 0), hh / 2, cz + (horiz ? 0 : c))); }
    } else if (s.type === "portcullis") {
      /* castles part 2 (slice C): a portcullis across a gate passage: down, a grille of bars the passage's height on the line; raised, only
         its iron-shod slot, a dark strip across the floor, and the grooves' jambs in the side walls */
      const o = s.opening, ux = horiz ? 1 : 0, uz = horiz ? 0 : 1;
      along(len, 0.35, 0.02, 0.04, mat("#1c1a18"), { cast: false });
      for (const sgn of [-1, 1]) scene.add(box(horiz ? 0.3 : 0.8, h, horiz ? 0.8 : 0.3, wallM, cx + sgn * ux * (len / 2 - 0.15), h / 2, cz + sgn * uz * (len / 2 - 0.15)));
      if (!o?.open) { const bars = Math.max(4, Math.round(len / 0.9)); for (let i = 1; i < bars; i++) { const c = -len / 2 + (len * i) / bars; scene.add(box(horiz ? 0.22 : 0.3, 7, horiz ? 0.3 : 0.22, mat(o?.stats?.material === "iron" ? "#3a3c40" : "#5a3f28"), cx + ux * c, 3.5, cz + uz * c)); }
        along(len, 0.32, 3.5, 0.3, mat("#3a3c40"), { cast: false }); }
    } else if (s.opening?.slit) {
      /* 0.8.0 (Fable review 1): an arrow slit: the wall stands to its full height but for a narrow dark slot in the middle */
      const side = (len - 0.6) / 2, ux = horiz ? 1 : 0, uz = horiz ? 0 : 1;
      for (const sgn of [-1, 1]) scene.add(box(horiz ? side : t, h, horiz ? t : side, wallM, cx + sgn * ux * (0.3 + side / 2), h / 2, cz + sgn * uz * (0.3 + side / 2)));
      along(0.6, t, 1.5, 3, wallM); along(0.6, t * 0.4, 3.5, 0.1, mat("#1c1a18"), { cast: false });
    } else {
      /* a window: low wall, a light frame across the wall's whole thickness, a wide pane, and daylight on the floor inside */
      along(len, t, 1.5, 3, wallM);
      if (!floor.ruin) along(len, t, 3.15, 0.3, frameM, { cast: false });   /* a ruin's window hole has no frame left either (review 0.7.0) */
      if (!floor.ruin) along(len - 0.8, t * 0.45, 3.35, 0.1, glassM, { cast: false });   /* 0.7.0: a ruin's window hole has no glass */
      const mid = [(s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2], off = horiz ? [[0, -0.5], [0, 0.5]] : [[-0.5, 0], [0.5, 0]];
      for (const [dx, dy] of off) if (roomAt(floor, mid[0] + dx, mid[1] + dy)) {
        /* a plane 3.5 ft deep into the room, its texture's top (the bright edge) at the window */
        const patch = new T.Mesh(new T.PlaneGeometry(len * 0.9, 3.5), dayM); patch.rotation.x = -Math.PI / 2;
        patch.rotation.z = dy < 0 ? Math.PI : dy > 0 ? 0 : dx < 0 ? -Math.PI / 2 : Math.PI / 2;
        patch.position.set((mid[0] + dx * 0.7) * F, 0.08, (mid[1] + dy * 0.7) * F); scene.add(patch);
      }
    }
  }
  /* the pieces, shaped and drawn */
  const byId = new Map(floor.pieces.filter(p => p.id).map(p => [p.id, p]));
  for (const p of floor.pieces) {
    const k = kindOf(p), host = p.on ? byId.get(p.on) : null, base = host ? host.z : 0;
    const extra = p.part && byId.get(p.part) ? { awayFrom: [byId.get(p.part).x + byId.get(p.part).w / 2, byId.get(p.part).y + byId.get(p.part).h / 2] } : {};
    const top = topMaterial(p, doc, extra), side = mat(shade(p.color ?? "#777", 0.7), p.glow ? { emissive: new T.Color(p.glow), emissiveIntensity: 0.15 } : {});
    const w = p.w * F, d = p.h * F, x = (p.x + p.w / 2) * F, z = (p.y + p.h / 2) * F, hgt = Math.max(0.05, p.z - base);
    if (k.shape === "stairs") {
      /* builder detail, slice 1: a tread every ten inches or so of run rising away from the foot (p.face), each top a little lighter than the
         one below with a dark nosing shadow at its riser, closed stringers both sides, the head's square (a flight three squares long) a plain
         landing; a handrail with a newel post at the foot on each long side no wall stands against (none where the words say no rail). Only
         the first 9 ft show, the walls' height */
      const alongX = p.w >= p.h, sgn = { w: 1, e: -1, n: 1, s: -1 }[p.face ?? "w"], L = alongX ? w : d, A = alongX ? d : w, top = Math.min(9, p.z);
      const land = L > 2.5 * F ? L - 2 * F : 0, run = L - land, steps = Math.max(4, Math.round(run / (10 / 12))), rise = top / (steps + (land ? 1 : 0)), sw = 0.35, col = p.color ?? "#7b5634";
      /* a box from u0 to u1 along the flight (feet from the foot), v0 to v1 across it (from its middle), y0 to y1 high */
      const part = (u0, u1, v0, v1, y0, y1, m, o) => scene.add(box(alongX ? u1 - u0 : v1 - v0, y1 - y0, alongX ? v1 - v0 : u1 - u0, m, x + (alongX ? sgn * ((u0 + u1) / 2 - L / 2) : (v0 + v1) / 2), (y0 + y1) / 2, z + (alongX ? (v0 + v1) / 2 : sgn * ((u0 + u1) / 2 - L / 2)), o));
      const nose = mat("#140d07"), strM = mat(shade(col, 0.42));
      for (let i = 0; i < steps; i++) { const u0 = (i * run) / steps, u1 = ((i + 1) * run) / steps, hh = rise * (i + 1);
        part(u0, u1, -A / 2 + sw, A / 2 - sw, 0, hh, mat(shade(col, 0.45 + (1.05 * i) / steps)));   /* (linear light: about 0.7 to 1.2 to the eye) */
        part(Math.max(0, u0 - 0.2), u0, -A / 2 + sw, A / 2 - sw, 0, hh - rise + 0.03, nose, { cast: false });   /* under the nosing, on the tread below */
        for (const v of [-A / 2, A / 2 - sw]) part(u0, u1, v, v + sw, 0, hh + 0.3, strM); }
      if (land) { part(run, L, -A / 2, A / 2, 0, top, mat(shade(col, 1.18))); part(run - 0.2, run, -A / 2 + sw, A / 2 - sw, 0, top - rise + 0.03, nose, { cast: false }); }
      /* a long side is walled where a wall runs along it for most of the flight */
      const walls = segments(floor).filter(q => q.type === "wall"), along0 = alongX ? p.x : p.y, along1 = along0 + (alongX ? p.w : p.h);
      const walled = e => walls.some(q => { const hz = Math.abs(q.a[1] - q.b[1]) < 1e-6; if (hz !== alongX || Math.abs((hz ? q.a[1] : q.a[0]) - e) > 0.3) return false;
        const [c0, c1] = hz ? [Math.min(q.a[0], q.b[0]), Math.max(q.a[0], q.b[0])] : [Math.min(q.a[1], q.b[1]), Math.max(q.a[1], q.b[1])]; return Math.min(c1, along1) - Math.max(c0, along0) > (along1 - along0) / 2; });
      const railM = mat("#a8784a"), ang = Math.atan2(top - rise, run), slopeLen = Math.hypot(run, top - rise);
      if (!/without a rail|no rail/.test(p.label ?? "")) for (const [v, e] of [[-A / 2 + sw / 2, alongX ? p.y : p.x], [A / 2 - sw / 2, alongX ? p.y + p.h : p.x + p.w]]) {
        if (walled(e)) continue;
        const rail = box(alongX ? slopeLen : 0.3, 0.22, alongX ? 0.3 : slopeLen, railM, x + (alongX ? sgn * (run / 2 - L / 2) : v), rise + (top - rise) / 2 + 3, z + (alongX ? v : sgn * (run / 2 - L / 2)));
        alongX ? (rail.rotation.z = sgn * ang) : (rail.rotation.x = -sgn * ang); scene.add(rail);
        part(0, 0.55, v - 0.28, v + 0.28, 0, rise + 3.4, mat(shade(col, 0.45)));   /* the newel post at the foot */
        if (land) part(run, L, v - 0.15, v + 0.15, top + 3, top + 3.22, railM);
      }
      continue;
    }
    if (k.shape === "stall") {
      /* builder detail, slice 1: an open-fronted pen: straw on the floor (its drawing laid flat), low plank partitions 4 ft high on the three
         sides but its face, posts at the corners, a short half-rail and a gate post each side of the opening, a manger of hay along the back
         and a water bucket in the other back corner */
      const straw = new T.Mesh(new T.PlaneGeometry(w, d), top); straw.rotation.x = -Math.PI / 2; straw.position.set(x, 0.07, z); straw.receiveShadow = true; scene.add(straw);
      const f = p.face ?? "s", back = { n: "s", s: "n", e: "w", w: "e" }[f], col = p.color ?? "#7a5636", wood = mat(shade(col, 0.9)), dark = mat(shade(col, 0.55)), pt = 0.4, post = 0.6;
      /* a box on side `sd`: u0 to u1 along it (from its west or north end), v0 to v1 in from it, y0 to y1 high */
      const on = (sd, u0, u1, v0, v1, y0, y1, m) => { const hz = sd === "n" || sd === "s", into = sd === "n" || sd === "w" ? 1 : -1, ex = sd === "e" ? x + w / 2 : sd === "w" ? x - w / 2 : null, ez = sd === "s" ? z + d / 2 : sd === "n" ? z - d / 2 : null;
        const a = (u0 + u1) / 2, b = into * (v0 + v1) / 2; scene.add(box(hz ? u1 - u0 : v1 - v0, y1 - y0, hz ? v1 - v0 : u1 - u0, m, hz ? x - w / 2 + a : ex + b, (y0 + y1) / 2, hz ? ez + b : z - d / 2 + a)); };
      const len = sd => (sd === "n" || sd === "s" ? w : d);
      for (const sd of ["n", "s", "e", "w"]) if (sd !== f) on(sd, 0, len(sd), 0, pt, 0, 4, wood);
      for (const u of [0, len(f) - post]) { on(f, u, u + post, 0, post, 0, 4.6, dark); on(back, u, u + post, 0, post, 0, 4.6, dark); }
      for (const [u0, u1] of [[post, post + 1.3], [len(f) - post - 1.3, len(f) - post]]) on(f, u0, u1, 0, pt, 0, 3.4, wood);
      for (const u of [post + 1.3, len(f) - post - 1.8]) on(f, u, u + 0.5, 0, 0.5, 0, 4.6, dark);
      const Lb = len(back), m1 = pt + Lb * 0.55, md = pt + 1.8, rim = 0.25;
      on(back, pt, m1, pt, md, 0, 1.6, dark); on(back, pt, m1, md - rim, md, 1.6, 3, wood); on(back, pt, pt + rim, pt, md, 1.6, 3, wood); on(back, m1 - rim, m1, pt, md, 1.6, 3, wood);
      on(back, pt + rim, m1 - rim, pt, md - rim, 1.6, 2.7, mat("#b8a24e"));   /* the hay in it, below the rim */
      const [bx, bz] = (() => { const u = Lb - pt - 0.8, v = pt + 0.8; return back === "n" ? [x - w / 2 + u, z - d / 2 + v] : back === "s" ? [x - w / 2 + u, z + d / 2 - v] : back === "w" ? [x - w / 2 + v, z - d / 2 + u] : [x + w / 2 - v, z - d / 2 + u]; })();
      for (const [rad, hh, c] of [[0.6, 1.5, "#6a4a2c"], [0.47, 1.52, "#2c4a56"]]) { const b = new T.Mesh(new T.CylinderGeometry(rad, rad * 0.85, hh, 20), mat(c)); b.position.set(bx, hh / 2, bz); b.castShadow = b.receiveShadow = true; scene.add(b); }
      continue;
    }
    if (k.shape === "stairwell") {
      /* the hole: its drawing laid flat, and a timber railing round its three sides that are not the head (where you step off) */
      const hole = new T.Mesh(new T.PlaneGeometry(w, d), top); hole.rotation.x = -Math.PI / 2; hole.position.set(x, 0.07, z); scene.add(hole);
      const railM = mat("#5a3a20"), rh = 3, rt = 0.45;   /* (builder detail, slice 1: darker than the floor's planks, so it reads) */
      for (const side of ["n", "s", "e", "w"]) if (side !== p.face) {
        const hor = side === "n" || side === "s", len2 = hor ? w : d, rx = side === "e" ? x + w / 2 : side === "w" ? x - w / 2 : x, rz = side === "s" ? z + d / 2 : side === "n" ? z - d / 2 : z;
        scene.add(box(hor ? len2 : rt, 0.25, hor ? rt : len2, railM, rx, rh, rz));
        for (const f of [-0.5, 0, 0.5]) scene.add(box(rt, rh, rt, railM, rx + (hor ? f * (len2 - rt) : 0), rh / 2, rz + (hor ? 0 : f * (len2 - rt))));
      }
      continue;
    }
    if (k.round || k.shape === "candle") {
      const c = new T.Mesh(new T.CylinderGeometry(w / 2, w / 2, hgt, 28), [side, top, side]); c.position.set(x, base + hgt / 2, z); c.castShadow = c.receiveShadow = !k.flat; scene.add(c);
    } else if (k.shape === "sack") {
      /* one squashed ball per bag, along the piece's long side */
      const long = p.w >= p.h, m = Math.max(1, Math.round((long ? p.w : p.h) / 0.55)), cloth = mat(p.color ?? "#b49a6a", { roughness: 0.95 });
      for (let i = 0; i < m; i++) { const b = new T.Mesh(new T.SphereGeometry(0.5, 18, 12), cloth), bw = long ? w / m : w, bd = long ? d : d / m;
        b.scale.set(bw * 0.95, hgt, bd * 0.95); b.position.set(x - w / 2 + (long ? bw * (i + 0.5) : w / 2), base + hgt / 2, z - d / 2 + (long ? d / 2 : bd * (i + 0.5))); b.castShadow = b.receiveShadow = true; scene.add(b); }
    } else if (k.shape === "anvil") {
      /* a body and a horn, dark iron */
      const iron = mat("#2e3033", { roughness: 0.5, metalness: 0.3 }), long = p.w >= p.h;
      scene.add(box(long ? w * 0.62 : w, hgt, long ? d : d * 0.62, iron, x - (long ? w * 0.19 : 0), base + hgt / 2, z - (long ? 0 : d * 0.19)));
      const horn = new T.Mesh(new T.CylinderGeometry(0, Math.min(w, d) * 0.3, long ? w * 0.4 : d * 0.4, 16)   /* a cone */, iron); horn.rotation.z = long ? -Math.PI / 2 : 0; if (!long) horn.rotation.x = Math.PI / 2;
      horn.position.set(x + (long ? w * 0.3 : 0), base + hgt * 0.75, z + (long ? 0 : d * 0.3)); horn.castShadow = true; scene.add(horn);
    } else {
      const m = new T.Mesh(new T.BoxGeometry(w, hgt, d), [side, side, top, side, side, side]); m.position.set(x, base + hgt / 2, z);
      m.castShadow = !k.flat; m.receiveShadow = true; scene.add(m);
    }
    if (k.shape === "candle") { const fl = new T.Mesh(new T.CylinderGeometry(w * 0.2, w * 0.2, 0.3, 10), new T.MeshBasicMaterial({ color: new T.Color("#ffd27a") })); fl.position.set(x, p.z + 0.15, z); scene.add(fl); }
  }
  /* light from almost straight above (about 87 degrees high) with short soft shadows, a strong sky fill, and the fires' own small glow */
  scene.add(new T.HemisphereLight(0xeef2ff, 0x6a5a40, 1.7));
  const sun = new T.DirectionalLight(0xfff4e2, 1.6); sun.position.set(W / 2 + 3, 120, H / 2 + 5); sun.target.position.set(W / 2, 0, H / 2);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 6; sun.shadow.bias = -0.0005;
  Object.assign(sun.shadow.camera, { left: -W, right: W, top: H, bottom: -H, near: 1, far: 300 }); scene.add(sun); scene.add(sun.target);
  for (const l of floor.lights) if (l.kind === "forge" || l.kind === "hearth" || l.kind === "brazier") {
    const p = new T.PointLight(new T.Color(l.color), 40, 9, 2); p.position.set(l.x * F, 3.5, l.y * F); scene.add(p);
  }
  return { scene, W, H, pad };
}

/** Photographs one floor, padded to the image model's ratio; resolves to `{ blob, pad }`: a JPEG of pad.cols x pad.rows squares at `ppsq`
    pixels a square, and where the map sits inside it (`padTo`). */
export async function photograph(place, floor, { ppsq = 64, quality = 0.92, doc = globalThis.document } = {}) {
  const { scene, pad } = buildScene(place, floor, doc), F = SQ_FT;
  const width = Math.round(pad.cols * ppsq), height = Math.round(pad.rows * ppsq), canvas = doc.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  try {
    renderer.setPixelRatio(1); renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
    /* straight down: looking along -y with -z up on screen, so the map's x runs right and its y runs down */
    const cam = new T.OrthographicCamera(0, 1, 0, -1, 1, 200);
    cam.up.set(0, 0, -1); cam.position.set(0, 100, 0); cam.lookAt(0, 0, 0);
    cam.left = -pad.ox * F; cam.right = (pad.cols - pad.ox) * F; cam.top = pad.oy * F; cam.bottom = -(pad.rows - pad.oy) * F; cam.updateProjectionMatrix();
    renderer.render(scene, cam);
    const toBlob = c => new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error("The browser couldn't make the picture.")), "image/jpeg", quality));
    const blob = await toBlob(canvas);
    /* 0.4.2 (code review MG-1): the padded picture is the painter's; the level shows the map alone, or Foundry stretches the padding over the
       scene and the pictured walls miss the real ones (up to a square on a large shop) */
    let map = blob;
    if (pad.ox || pad.oy) {
      const mw = Math.round(place.cols * ppsq), mh = Math.round(place.rows * ppsq), crop = doc.createElement("canvas"); crop.width = mw; crop.height = mh;
      crop.getContext("2d").drawImage(canvas, Math.round(pad.ox * ppsq), Math.round(pad.oy * ppsq), mw, mh, 0, 0, mw, mh);
      map = await toBlob(crop);
    }
    return { blob, pad, map };
  } finally {
    renderer.dispose(); renderer.forceContextLoss?.();
    scene.traverse(o => { o.geometry?.dispose?.(); for (const m of [o.material].flat()) if (m) { m.map?.dispose?.(); m.dispose?.(); } });
  }
}
