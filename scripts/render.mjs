/* The photographer: builds a floor of the place model in 3D with three.js and photographs it from straight above
   (an orthographic camera, so walls fall exactly on the grid). The painter turns this into the finished look.
   0.1.1, the honest photograph (design doc, "The photograph"): the painter read every dark block of 0.1.0's photograph as furniture, so
   light now comes from almost straight above with short soft shadows; doors are empty one-square doorways with a threshold (Foundry draws the leaf); windows have a frame,
   a pane; each piece is shaped and drawn so it reads as what it is; every light has its fixture; and the picture is
   padded to the image model's ratio. Runs in any browser with WebGL; no Foundry globals, so the render test runs it as is. */
import * as T from "./vendor/three.mjs";
import { campDrawn, drawCampThing, drawGround } from "./campdraw.mjs";
import { chairFace, thingOf, thingBox, drawThing } from "./things.mjs";
import { holyDrawn, drawHoly, drawFlags, drawWet } from "./holydraw.mjs";
import { agedRoofs, segments, SQ_FT, WALL_T, WALL_H, wallHeight, roomAt, padTo, same } from "./place.mjs";
import { kindOf, burns } from "./catalog.mjs";
export { burns };
import { namedPiece, drawNamed, COOP_ROOF, SHELTER_ROOF, seatsOf } from "./named.mjs";
import { roofShape, coveringOf, roofStacks } from "./roofsheet.mjs";

const COLORS = { grass: "#7f9d55", path: "#9b8462", cobble: "#8b857b", earth: "#8a7558", deepEarth: "#4a3c2e", roof: "#6d5a4a", planks: "#9a6b3f", stone: "#898782",
  wallTop: "#c9c1b4", walltop: "#a8a39a", lead: "#7d8895",   /* 0.9.0: a curtain wall's top seen from above (castle.mjs) */
  /* 0.5.2: the yard's ground by the land (yard.mjs GROUND) */
  rough: "#8a9157", litter: "#7a6a46", wet: "#5f7d4c", stony: "#8f9670", rock: "#8e897c", bedrock: "#3d3a36", wall: "#9e968a", frame: "#7a5a3a", glass: "#6fa6c0", dry: "#b59f74" };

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
  } else if (kind === "lead") {   /* a great tower's gutter: long sheets with a raised roll at each seam */
    for (let x = 0; x < 256; x += 64) { g.fillStyle = `rgba(255,255,255,${0.02 + r() * 0.06})`; g.fillRect(x, 0, 64, 256); g.fillStyle = "rgba(20,26,34,.45)"; g.fillRect(x + 5, 0, 3, 256); g.fillStyle = "rgba(230,238,248,.4)"; g.fillRect(x, 0, 5, 256); }
  } else if (kind === "stone" || kind === "walltop") {
    /* 0.8.2 (0.8.0 live: a chapel's painted floor kept the photograph's pink, green and blue flags): each flag a little lighter or darker,
       grey only, so the painter reads one stone */
    for (let y = 0; y < 256; y += 64) for (let x = 0; x < 256; x += 64) { const v = r() > .5 ? 255 : 0; r(); r(); g.fillStyle = `rgba(${v},${v},${v},.06)`; g.fillRect(x + 2, y + 2, 60, 60); }
    g.strokeStyle = "rgba(30,30,30,.35)"; g.lineWidth = 3; for (let k = 0; k <= 256; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 256); g.moveTo(0, k); g.lineTo(256, k); g.stroke(); }
  } else {
    /* earth and grass: fine, light speckle only, so nothing on it reads as an object */
    for (let k = 0; k < 900; k++) { const v = r(); g.fillStyle = `rgba(${v > .5 ? 255 : 0},${v > .5 ? 240 : 0},${v > .5 ? 200 : 0},${0.03 + r() * 0.04})`; g.fillRect(r() * 256, r() * 256, 1 + r() * 4, 1 + r() * 4); }
  }
  if (kind === "dry") for (let i = 0; i < 5; i++) { const x = 20 + r() * 216, y = 20 + r() * 216; for (let j = 0; j < 9; j++) { const a = r() * 7; g.strokeStyle = r() < 0.5 ? "rgba(214,190,110,.75)" : "rgba(128,112,58,.6)"; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 7, y + Math.sin(a) * 7); g.stroke(); } }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; return t;
}

/** The room whose floor runs through a doorway's stretch `s` (0.20.1): the one inside of an outer wall; between two rooms boards before stone or earth
    (a flagged floor running out sideways was still walled up about half the time), else the larger room. Null where neither side is a room. */
export function throughFloor(floor, s) {
  const hz = Math.abs(s.a[1] - s.b[1]) < 1e-6, x = (s.a[0] + s.b[0]) / 2, y = (s.a[1] + s.b[1]) / 2;
  const at = d => floor.rooms.find(r => { const u = x + (hz ? 0 : d), v = y + (hz ? d : 0); return !r.solid && u > r.x && u < r.x + r.w && v > r.y && v < r.y + r.h; });
  const [a, b] = [at(-0.3), at(0.3)]; if (!a || !b) return a ?? b ?? null;
  const wood = r => r.floor === "planks"; return wood(a) !== wood(b) ? (wood(a) ? a : b) : a.w * a.h >= b.w * b.h ? a : b;
}

/* ---------- the pieces' tops: each drawn so it reads as what it is from straight above ---------- */
const shade = (hex, f) => { const c = new T.Color(hex); c.multiplyScalar(f); return `#${c.getHexString()}`; };

/* ---------- builder detail, slice 2: a piece shows what its label says ---------- */
/* The furnishing writes what a piece holds into its label ("a rack of spears and halberds"); the painter follows the photograph, so these
   words pick what is drawn on it: [the kinds a word is drawn on, the words, the goods]. */
const GOODS = [["rack", /halberd/, "halberd"], ["rack", /spear|pike/, "spear"], ["rack", /crossbow/, "crossbow"], ["rack", /sword/, "sword"], ["rack pegs", /shield/, "shield"],
  ["rack", /saddle/, "saddle"], ["rack pegs", /bridle|harness|halter|tack|leash|collar|strap/, "strap"], ["rack", /tongs|hammer/, "smith"],
  ["rack", /broom|rake|spade|hoe|scythe|fork|\baxe|\bsaw\b|\bbills?\b|pick|peel|cog/, "tool"], ["rack", /wine|bottle/, "bottle"], ["rack pegs", /herb|hops|onion/, "herbs"],
  ["rack", /scale|chain/, "scale"], ["rack woodbox", /bedstead|timber|plank|ladder/, "planks"], ["woodbox", /shaft/, "shafts"],
  ["shelves table desk", /book|scroll|ledger|\blog\b|tally|\bmaps?\b|paper/, "book"], ["shelves", /cheese/, "cheese"], ["shelves", /bread|loaves/, "loaf"],
  ["shelves pegs", /meat|\bhams?\b/, "meat"], ["shelves", /apple|pear/, "apple"], ["shelves", /crock|jar|preserve|kitchen/, "jar"],
  ["shelves", /pewter|plate|china|jug|cup|flagon|dresser|cabinet/, "plate"], ["shelves", /sheet|blanket|linen/, "linen"], ["shelves pegs", /candle|incense|sconce|votive|\blamps?\b/, "candle"],
  ["shelves", /goods|storeroom/, "box"], ["pegs", /cloak|coat|dress|apron|smock|\bcaps?\b|belt/, "cloak"], ["pegs", /mail/, "mail"], ["pegs", /\bkeys?\b/, "key"],
  ["pegs", /lantern/, "lantern"], ["pegs", /tapestry|hanging|banner|painting/, "hanging"], ["pegs", /\bhorn\b/, "horn"], ["statue", /stand|armour|mail|helm/, "armour"]];
/** What piece `p` holds by its label: `what` its goods in the label's order, `state` full, old (spoiled, rusted, dusty), empty or wreck, and
    `left` how many an empty one still holds ("one rotted cloak still hanging"). The texture and the meshes both read it. */
export function goodsOf(p) {
  const L = String(p.label ?? "").toLowerCase(), found = GOODS.filter(([k, re]) => k.split(" ").includes(p.kind) && re.test(L));
  const state = /wreck|broken/.test(L) ? "wreck" : /\bempty\b|once held|\bbare\b|long gone|nothing left/.test(L) ? "empty" : /spoil|rott|mould|soured|rust|stagnant|cobweb|dust/.test(L) ? "old" : "full";
  return { what: found.sort((a, b) => L.search(a[1]) - L.search(b[1])).map(x => x[2]), state, L,
    left: state !== "empty" ? 99 : /\b(one|few)\b.*\b(left|still)|rag\b/.test(L) ? (/few/.test(L) ? 2 : 1) : 0 };
}
/** Turns 2D context `g` so u runs along a piece's back and v out from the back to its face (p.face, the side it is used from); returns
    [L, A], its length and depth in pixels. The meshes' `partOf` uses the same frame. */
function orient(p, g, W, H) {
  const f = p.face ?? (W >= H ? "s" : "e");
  g.setTransform(...{ s: [1, 0, 0, 1, 0, 0], n: [1, 0, 0, -1, 0, H], e: [0, 1, 1, 0, 0, 0], w: [0, 1, -1, 0, W, 0] }[f]);
  return f === "s" || f === "n" ? [W, H] : [H, W];
}
const PAINT = ["#8a2a24", "#2a4a7a", "#b8902a", "#3a5a2a", "#6a3a6a"], CLOTH = ["#4f5a3a", "#5a3a2a", "#3d4a5a", "#6a3a32", "#5e5446"];
/** What lies flat instead of standing: a wrecked crate, bin or barrel (its broken boards, over what spilled out), wrecked, empty or split
    sacks (slack cloth, folded in a pile where they are kept so) and a heap of loose straw; null for any piece that still stands. */
export function flatHeap(p) {
  const shape = kindOf(p).shape, { state, L } = goodsOf(p);
  if (["crate", "bin", "barrel"].includes(shape) && state === "wreck") return "boards";
  if (shape !== "sack") return null;
  return /loose straw/.test(L) ? "straw" : state === "empty" ? "folded" : state === "wreck" || /\bsplit\b/.test(L) ? "slack" : null;
}
/** Draws that heap on a clear canvas, `n` pixels a square. */
export function drawHeap(p, how, g, W, H, n) {
  const r = rng(hashOf(p.id ?? p.kind)), ft = n / SQ_FT, col = p.color ?? "#9a7b4f", pick = a => a[Math.floor(r() * a.length)]; g.clearRect(0, 0, W, H);
  const blob = (x, y, rx, ry, a, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, Math.PI * 2); g.fill(); }, bar = (x, y, l, a, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); };
  const S = Math.min(W, H), cells = Math.max(1, Math.round((W * H) / (S * S))), at = (i, m) => { const c = i % cells, u = (c + 0.5) / cells, j = () => (r() - 0.5) * S * m; return W >= H ? [W * u + j(), H / 2 + j()] : [W / 2 + j(), H * u + j()]; };
  if (how === "boards") {
    for (let i = 0; i < cells; i++) { const [x, y] = at(i, 0.1); blob(x, y, S * 0.36, S * 0.3, r() * 3, "#33281c"); }
    for (let i = 0; i < 11 * cells; i++) { const [x, y] = at(i, 0.45), a = r() * Math.PI, l = S * (0.16 + 0.12 * r()); bar(x, y, l, a, "#1c140c", ft * 0.62); bar(x, y, l * 0.97, a, shade(col, pick([0.7, 0.9, 1.1])), ft * 0.44); }
  } else if (how === "straw") {
    for (let i = 0; i < cells; i++) { const [x, y] = at(i, 0); blob(x, y, S * 0.44, S * 0.38, 0, "#a08438"); }
    for (let i = 0; i < 90 * cells; i++) { const [x, y] = at(i, 0.75); bar(x, y, ft * 0.5, r() * Math.PI, pick(["#d8bc66", "#c4a24a", "#8a6e2c", "#e4cc80"]), ft * 0.12); }
  } else if (how === "folded") {
    for (let i = 0; i < 4 * cells; i++) { const c = i % cells, k = Math.floor(i / cells), o = k * ft * 0.16, [x, y] = W >= H ? [W * (c + 0.5) / cells, H / 2] : [W / 2, H * (c + 0.5) / cells], w = S * 0.66, h = S * 0.5;
      g.fillStyle = shade(col, 0.5); g.fillRect(x - w / 2 + o, y - h / 2 + o, w, h); g.fillStyle = shade(col, 0.85 + 0.08 * k); g.fillRect(x - w / 2 + o, y - h / 2 + o, w - ft * 0.15, h - ft * 0.15); bar(x + o, y + o, h * 0.36, Math.PI / 2, shade(col, 0.6), ft * 0.12); }
  } else for (let i = 0; i < 4 * cells; i++) { const [x, y] = at(i, 0.4), a = r() * Math.PI, rx = S * (0.22 + 0.08 * r()), ry = rx * 0.6, c = shade(col, pick([0.65, 0.8, 0.95]));
    blob(x, y, rx, ry, a, shade(c, 0.5)); blob(x, y, rx * 0.93, ry * 0.88, a, c); bar(x, y, rx * 0.6, a + 0.3, shade(c, 0.6), ft * 0.12); }
}
/** The goods' drawing of a piece (builder detail, slice 2), few bold shapes in its own colours; false where nothing in its label is drawn,
    so drawTop's own drawing stands. */
function drawGoods(p, g, W, H, n, r, { dark: unlit = false } = {}) {
  const k = kindOf(p).shape, { what, state, L: lab, left } = goodsOf(p), col = p.color ?? "#777", ft = n / SQ_FT, pick = a => a[Math.floor(r() * a.length)];
  const rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); }, line = (x0, y0, x1, y1, c, wd) => { g.strokeStyle = c; g.lineWidth = wd; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  const ell = (x, y, rx, ry, c, a = 0) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), a, 0, Math.PI * 2); g.fill(); }, disc = (x, y, rr, c) => ell(x, y, rr, rr, c);
  const ring = (x, y, rr, c, wd) => { g.strokeStyle = c; g.lineWidth = wd; g.beginPath(); g.arc(x, y, Math.max(0.5, rr), 0, Math.PI * 2); g.stroke(); };
  const edge = (c = "#26282c", wd = 2.5) => { g.strokeStyle = c; g.lineWidth = wd; g.stroke(); };   /* outlines the last shape: steel on grey stone */
  const poly = (c, ...pts) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
  const stick = (x0, y0, x1, y1, c, wd) => { line(x0, y0, x1, y1, "#2a1a0e", wd * 1.7); line(x0, y0, x1, y1, c, wd); };   /* a dark edge so thin things read on any floor */
  const shield = (x, y, R) => { disc(x, y, R, "#2a1e14"); const c = pick(PAINT); disc(x, y, R * 0.86, c); r() > .5 ? (rect(x - R * 0.86, y - R * 0.16, R * 1.72, R * 0.32, "#e8dcc0"), rect(x - R * 0.16, y - R * 0.86, R * 0.32, R * 1.72, "#e8dcc0")) : ring(x, y, R * 0.6, "#e8dcc0", R * 0.16); disc(x, y, R * 0.24, "#9a9ca0"); };
  const herbs = (x, y, s) => { for (let i = 0; i < 6; i++) disc(x + (r() - .5) * s, y + r() * s * 0.9, s * 0.3, /onion/.test(lab) && i % 2 ? (/rott/.test(lab) ? "#5e5236" : "#b88a3a") : pick(/rott/.test(lab) ? ["#5a5640", "#6a6448", "#4e4a38"] : ["#5a7a3a", "#7a8a4a", "#8a9a5a"])); disc(x, y, s * 0.12, "#3a2a1a"); };
  const strap = (x, y, s) => { g.strokeStyle = "#4a2e16"; g.lineWidth = ft * 0.2; g.beginPath(); g.ellipse(x, y, s * 0.28, s * 0.5, 0, 0, Math.PI * 2); g.stroke(); ring(x, y + s * 0.5, s * 0.1, "#9a9ca0", ft * 0.1); };
  const old = () => { if (/spoil|rott|mould|soured|rust|stagnant|dust/.test(lab)) for (let i = 0; i < 14; i++) disc(r() * W * 2, r() * H * 2, n * 0.08, "rgba(70,78,52,.35)"); };   /* spoiled, rotted or dusty by its label: greyed blotches */
  const end = v => (g.setTransform(1, 0, 0, 1, 0, 0), v);
  /* goods cycling along a run: each kind of good its share of the length, drawn by `one(good, u0, u1)` */
  const share = (L, list, one) => list.forEach((w, i) => one(w, (L * i) / list.length, (L * (i + 1)) / list.length));
  if (k === "rack" && (what.length || state === "empty" || state === "wreck")) {
    /* the frame is modelled (buildScene); here the goods on a clear sheet: long things lying along the rack, heads all one way, the rest hung across it */
    g.clearRect(0, 0, W, H); const [L, A] = orient(p, g, W, H);
    if (state === "wreck") { for (let i = 0; i < 4; i++) stick(L * (0.1 + r() * 0.6), A * r(), L * (0.3 + r() * 0.6), A * r(), shade(col, 1.2), ft * 0.25); return end(true); }
    const list = state === "empty" ? what.slice(0, left ? 1 : 0) : what;
    if (/cobweb/.test(lab)) for (const u of [ft * 0.4, L - ft * 0.4]) for (let i = 0; i < 4; i++) line(u, 0, u + (u < L / 2 ? 1 : -1) * ft * (0.4 + i * 0.25), A * (0.3 + i * 0.2), "rgba(235,235,230,.7)", 1.5);
    /* the long things share rows along the whole rack (a spear, a halberd, a spear...); each other good its own stretch */
    const LONG = ["spear", "halberd", "tool", "planks", "sword"], groups = [list.filter(w => LONG.includes(w)), ...list.filter(w => !LONG.includes(w)).map(w => [w])].filter(x => x.length);
    share(L, groups, (grp, u0, u1) => { const s = u1 - u0, lim = left < 99 ? left : 99, w = grp[0];
      if (LONG.includes(w)) {
        const tools = lab.match(/broom|rake|fork|spade|hoe|scythe|axe|saw|bill|pick|peel|cog/g) ?? ["x"], rows = grp.every(x => x === "tool") && tools.length < 3 ? [0.3, 0.74] : [0.24, 0.54, 0.84];
        rows.slice(0, lim).forEach((f, j) => { const v = A * f, a = u0 + ft * 0.4, b = u1 - ft * 0.3, w = grp[j % grp.length];
          if (w === "sword") { for (let c = a; c + ft * 3 <= b + 1; c += ft * 3.4) { rect(c, v - ft * 0.12, ft * 2.2, ft * 0.24, "#d0d3d8"); line(c, v, c + ft * 2.1, v, "#6a6e74", 1.5); rect(c + ft * 2.2, v - ft * 0.4, ft * 0.16, ft * 0.8, "#4a4030"); rect(c + ft * 2.36, v - ft * 0.1, ft * 0.6, ft * 0.2, "#5a3a22"); disc(c + ft * 3, v, ft * 0.14, "#8a7a4a"); } return; }
          if (w === "planks") { rect(a, v - ft * 0.3, b - a - j * ft * 0.8, ft * 0.6, shade("#9a7a52", 0.9 + 0.15 * j)); line(a, v - ft * 0.3, b - j * ft * 0.8, v - ft * 0.3, "#4a3420", 1.5); return; }
          stick(a, v, b - ft * 0.8, v, "#a87a4a", ft * 0.3);
          if (w === "tool") { const t = tools[j % tools.length], h = b - ft * 0.8;
            if (/broom/.test(t)) poly("#c8a85a", [h, v - ft * 0.15], [b, v - ft * 0.45], [b, v + ft * 0.45], [h, v + ft * 0.15]);
            else if (/rake|fork|cog/.test(t)) { rect(h, v - ft * 0.4, ft * 0.15, ft * 0.8, "#6a5a48"); for (let q = -2; q <= 2; q++) line(h, v + q * ft * 0.18, b, v + q * ft * 0.18, "#5d6064", 2); }
            else if (/scythe/.test(t)) { g.beginPath(); g.arc(h + ft * 0.6, v + ft * 1.5, ft * 1.5, -Math.PI / 2 - 0.9, -Math.PI / 2); edge("#26282c", ft * 0.4); edge("#c4c8ce", ft * 0.26); }
            else if (/spade|hoe|peel/.test(t)) { g.beginPath(); g.rect(h - ft * 0.1, v - ft * 0.42, ft * 1.1, ft * 0.84); g.fillStyle = /peel/.test(t) ? "#c8a070" : "#9a9ea4"; g.fill(); edge(); }
            else poly("#8a8e94", [h, v - ft * 0.5], [h + ft * 0.3, v - ft * 0.5], [h + ft * 0.25, v + ft * 0.15], [h + ft * 0.05, v + ft * 0.15]); return; }
          poly("#d4d7dc", [b - ft * 1.1, v - ft * 0.3], [b, v], [b - ft * 1.1, v + ft * 0.3]); edge(); line(b - ft * 0.85, v, b - ft * 0.1, v, "#5a5e64", 1.5);   /* the steel head */
          if (w === "halberd") { poly("#c4c8ce", [b - ft * 1.8, v], [b - ft * 1.1, v], [b - ft * 1, v - ft * 0.8], [b - ft * 1.9, v - ft * 0.7]); edge(); } });
        return; }
      /* hung across the rack in slots */
      const slot = { crossbow: ft * 2.2, shield: Math.min(A * 0.95, ft * 2.4), saddle: ft * 3, strap: ft * 1.4, smith: ft * 1.3, bottle: ft * 0.7, herbs: ft * 1.1, scale: s }[w] ?? ft * 1.5, m = Math.min(lim, Math.max(1, Math.floor(s / slot)));
      if (w === "herbs") stick(u0, A * 0.35, u1, A * 0.35, "#8a6a44", ft * 0.15);
      for (let i = 0; i < m; i++) { const c = u0 + (s * (i + 0.5)) / m;
        if (w === "crossbow") { stick(c, A * 0.1, c, A * 0.95, "#7a5434", ft * 0.3); g.strokeStyle = "#3e4146"; g.lineWidth = ft * 0.2; g.beginPath(); g.moveTo(c - ft * 0.95, A * 0.6); g.quadraticCurveTo(c, A * 0.95, c + ft * 0.95, A * 0.6); g.stroke(); line(c - ft * 0.95, A * 0.6, c, A * 0.45, "#e0d8c0", 1.5); line(c + ft * 0.95, A * 0.6, c, A * 0.45, "#e0d8c0", 1.5); }
        else if (w === "shield") shield(c, A * 0.52, slot * 0.46);
        else if (w === "saddle") { ell(c, A * 0.5, ft * 1.1, A * 0.46, "#5a3218"); ell(c, A * 0.5, ft * 0.75, A * 0.34, "#8a5a30"); ell(c, A * 0.2, ft * 0.5, A * 0.1, "#3a2210"); for (const d of [-1, 1]) { line(c + d * ft * 1.15, A * 0.4, c + d * ft * 1.15, A * 0.85, "#3a2210", ft * 0.15); rect(c + d * ft * 1.15 - ft * 0.2, A * 0.82, ft * 0.4, ft * 0.2, "#9a9ca0"); } }
        else if (w === "strap") strap(c, A * 0.45, Math.min(A * 0.8, ft * 1.6));
        else if (w === "smith") { i % 2 ? (stick(c, A * 0.1, c, A * 0.85, "#8a6a44", ft * 0.15), rect(c - ft * 0.4, A * 0.78, ft * 0.8, ft * 0.35, "#2c2d30")) : (line(c - ft * 0.15, A * 0.1, c + ft * 0.1, A * 0.95, "#2c2d30", ft * 0.15), line(c + ft * 0.15, A * 0.1, c - ft * 0.1, A * 0.95, "#2c2d30", ft * 0.15), disc(c, A * 0.6, ft * 0.13, "#55585e")); }
        else if (w === "bottle") { rect(c - ft * 0.06, A * 0.08, ft * 0.12, A * 0.3, "#1e3020"); ell(c, A * 0.62, ft * 0.26, A * 0.32, "#2f4a32"); line(c - ft * 0.08, A * 0.4, c - ft * 0.08, A * 0.85, "#6a8a6a", 1.5); }
        else if (w === "herbs") herbs(c, A * 0.4, Math.min(A * 0.5, ft * 0.8));
        else if (w === "scale") { stick(u0 + ft * 0.6, A * 0.45, u1 - ft * 0.6, A * 0.45, "#3a3a3c", ft * 0.15); for (const e of [u0 + ft * 0.9, u1 - ft * 0.9]) { disc(e, A * 0.5, Math.min(A * 0.4, ft * 0.8), "#8a6a2a"); disc(e, A * 0.5, Math.min(A * 0.3, ft * 0.6), "#b08a3a"); }
          for (let q = 0; q < 3; q++) disc(c - ft * 0.5 + q * ft * 0.5, A * 0.75, ft * (0.12 + q * 0.05), "#2c2d30"); if (/chain/.test(lab)) for (let q = u0 + ft; q < u1 - ft; q += ft * 0.35) ring(q, A * 0.2, ft * 0.13, "#4a4a4e", 2); } } });
    return end(true);
  }
  if (k === "shelves" && (what.length || state === "wreck" || /^a bare, dusty shelf/.test(lab))) {
    /* boards seen from above: a dark carcase, the top board in bays between uprights, the goods on it, a glazed front where the label says */
    const [L, A] = orient(p, g, W, H), bays = Math.max(1, Math.round(L / (n * 0.7))), list = what.length ? what : ["box"], wreck = state === "wreck";
    rect(0, 0, L, A, shade(col, 0.55)); rect(0, 0, L, A * 0.1, shade(col, 0.4));
    for (let i = 0; i < bays; i++) { const a = (i * L) / bays, b = ((i + 1) * L) / bays, s = b - a, c = (a + b) / 2, v = A * 0.55, d = A * 0.36;
      rect(a + ft * 0.15, A * 0.1, s - ft * 0.3, A * 0.86, shade(col, 1.15)); line(a + ft * 0.15, A * 0.96, b - ft * 0.15, A * 0.96, shade(col, 0.5), ft * 0.12);
      if (wreck) { if (i % 2) line(a, A * 0.2, b, A * 0.9, shade(col, 0.4), ft * 0.25); if (i % 3) continue; }
      if (!what.length && state === "empty") continue;   /* (Fable review 130: jars on a shelf its words call bare) */
      const w = list[i % list.length], bad = state === "old" || wreck || /spoil|rott|mould/.test(lab), food = (fresh, gone) => (bad ? gone : fresh);   /* (0.11.1, review 9: food left for years was drawn as fresh as on baking day) */
      if (w === "book") { for (let u = a + ft * 0.25; u < b - ft * 0.4; u += ft * (0.3 + r() * 0.2)) rect(u, v - d * (0.7 + r() * 0.3), ft * 0.24, d * (1.4 + r() * 0.3), pick(["#7a2e2a", "#2f4a6a", "#4a5a2e", "#6a4a2a", "#8a6a3a", "#3a3030"])); }
      else if (w === "cheese") { disc(c - s * 0.2, v, d * 0.95, food("#b8923a", "#5a5a44")); disc(c - s * 0.2, v, d * 0.8, food("#e6c866", "#7c7e68")); disc(c + s * 0.25, v, d * 0.75, food("#b8923a", "#5a5a44")); disc(c + s * 0.25, v, d * 0.6, food("#e6c866", "#7c7e68")); poly(food("#c8a050", "#4a4a38"), [c + s * 0.25, v], [c + s * 0.25 + d * 0.6, v - d * 0.3], [c + s * 0.25 + d * 0.6, v + d * 0.3]); }
      else if (w === "loaf") for (const f of [-0.28, 0.02, 0.3]) { ell(c + s * f, v, s * 0.13, d * 0.85, food("#8a5224", "#4c4a3a")); ell(c + s * f, v, s * 0.1, d * 0.7, food("#c08048", "#6e7058")); line(c + s * f - s * 0.06, v, c + s * f + s * 0.06, v, food("#7a4a20", "#3c3a2c"), 2); }
      else if (w === "meat") for (const f of [-0.22, 0.22]) { ell(c + s * f, v + d * 0.2, s * 0.16, d * 0.8, food("#7a2e24", "#3e342c")); ell(c + s * f, v - d * 0.25, s * 0.1, d * 0.3, food("#e8d8c0", "#77705e")); line(c + s * f, A * 0.1, c + s * f, v - d * 0.5, "#3a2a1a", 2); }
      else if (w === "apple") { for (let u = a + ft * 0.3; u < b - ft * 0.2; u += ft * 0.32) for (let q = A * 0.22; q < A * 0.92; q += ft * 0.32) disc(u, q, ft * 0.15, pick(bad ? ["#4a3a2a", "#3e3426", "#5a5a3e"] : ["#a8302a", "#8a3a24", "#a8a03a", "#c04a2a"])); }
      else if (w === "plate") { for (const f of [-0.25, 0.22]) { disc(c + s * f, v, d * 0.9, "#7e8286"); disc(c + s * f, v, d * 0.6, "#b4b8bc"); } disc(c, v - d * 0.6, d * 0.32, "#5e6266"); disc(c, v - d * 0.6, d * 0.18, "#2a2a2c"); }
      else if (w === "linen") for (const f of [-0.24, 0.22]) { rect(c + s * f - s * 0.2, v - d, s * 0.4, d * 2, pick(["#e8e2d2", "#d8d0bc", "#c8d0d8"])); line(c + s * f - s * 0.2, v, c + s * f + s * 0.2, v, "#a8a090", 2); line(c + s * f - s * 0.2, v - d * 0.5, c + s * f + s * 0.2, v - d * 0.5, "#b8b0a0", 1.5); }
      else if (w === "candle") for (let u = a + ft * 0.4; u < b - ft * 0.3; u += ft * 0.45) { disc(u, v, ft * 0.17, "#efe6cf"); disc(u, v, ft * 0.05, "#3a2a1a"); }
      else for (const f of [-0.23, 0.23]) { const kind2 = w === "jar" ? (/kitchen/.test(lab) && r() > .5 ? "pot" : "jar") : pick(["box", "bundle", "jar"]), x0 = c + s * f, rr = Math.min(s * 0.19, d * 0.95);
        if (kind2 === "jar") { disc(x0, v, rr, pick(["#8a5a32", "#a87a3a", "#6a5a4a"])); ring(x0, v, rr * 0.62, "#3a2a1a", 2); disc(x0, v, rr * 0.25, "#d8c8a0"); }
        else if (kind2 === "pot") { disc(x0, v, rr, "#2e2e30"); disc(x0, v, rr * 0.7, "#48484c"); line(x0 + rr, v, x0 + rr * 1.6, v, "#2e2e30", ft * 0.12); }
        else if (kind2 === "box") { rect(x0 - rr, v - rr, rr * 2, rr * 2, "#8a6a44"); line(x0 - rr, v, x0 + rr, v, "#4a3420", 2); }
        else { ell(x0, v, rr, rr * 0.85, "#b8a888"); line(x0 - rr, v, x0 + rr, v, "#6a5a3a", 2); line(x0, v - rr * 0.85, x0, v + rr * 0.85, "#6a5a3a", 2); } }
    }
    if (/glass/.test(lab)) rect(0, A * 0.9, L, A * 0.06, "rgba(200,225,240,.85)");
    old(); return end(true);
  }
  if (k === "pegs" && (what.length || state === "empty")) {
    /* a dark rail on the wall with pegs, and what hangs off it drawn out from the wall */
    const [L, A] = orient(p, g, W, H), list = state === "empty" ? (left ? [what[0] ?? "rag"] : []) : what, s = Math.min(A, ft * 1.6);
    if (what[0] === "hanging") { rect(0, 0, L, A, "#3a2a1a"); const c = /banner|arms/.test(lab) ? pick(["#7a2224", "#24406a"]) : /painting/.test(lab) ? "#c8a040" : pick(["#6a4a3a", "#4a5a4a", "#5a3a4a"]);
      rect(L * 0.03, A * 0.15, L * 0.94, A * 0.75, c); rect(L * 0.09, A * 0.3, L * 0.82, A * 0.45, /painting/.test(lab) ? "#4a3a2a" : shade(c, 1.6)); if (/banner|arms|symbol/.test(lab)) poly(shade(c, 0.5), [L * 0.5, A * 0.3], [L * 0.56, A * 0.52], [L * 0.5, A * 0.75], [L * 0.44, A * 0.52]); return end(true); }
    if (what[0] === "lantern" || what[0] === "candle") { g.clearRect(0, 0, W, H); line(L / 2, 0, L / 2, A * 0.6, "#2e2e30", ft * 0.25);
      for (const c of what[0] === "lantern" ? [L / 2] : /pair/.test(lab) ? [L * 0.25, L * 0.75] : /row/.test(lab) ? [L * 0.2, L * 0.5, L * 0.8] : [L / 2]) { if (state === "empty") continue;
        disc(c, A * 0.6, Math.min(L * 0.3, A * 0.4), "#2e2e30"); disc(c, A * 0.6, Math.min(L * 0.18, A * 0.25), p.lit === false || unlit ? "#5a5650" : "#ffcf70"); }
      return end(true); }
    rect(0, 0, L, A * 0.35, "#3e2a18"); for (let u = ft * 0.6; u < L; u += ft * 1.4) disc(u, A * 0.18, ft * 0.12, "#a8845a");
    const lim = left < 99 ? left : 99; let i = 0;
    share(L, list, (w, u0, u1) => { const slot = w === "shield" ? s * 1.05 : w === "key" ? ft * 1.4 : ft * 1.6, m = Math.max(1, Math.floor((u1 - u0) / slot));
      for (let j = 0; j < m && i < lim; j++, i++) { const c = u0 + ((u1 - u0) * (j + 0.5)) / m;
        if (w === "shield") shield(c, A * 0.5, s * 0.48);
        else if (w === "cloak" || w === "mail" || w === "rag") { const cc = w === "mail" ? "#7e8288" : w === "rag" ? "#6a6250" : pick(CLOTH); ell(c, A * 0.55, slot * (w === "rag" ? 0.2 : 0.42), A * 0.45, cc); ell(c, A * 0.25, slot * 0.18, A * 0.16, shade(cc, 0.6));
          if (w === "mail") for (let q = 0; q < 10; q++) disc(c + (r() - .5) * slot * 0.6, A * (0.3 + r() * 0.5), ft * 0.06, "#4a4e54"); else line(c, A * 0.35, c - slot * 0.12, A * 0.95, shade(cc, 0.6), ft * 0.08); }
        else if (w === "key") { ring(c, A * 0.45, Math.min(A * 0.3, ft * 0.4), "#3a3a3e", ft * 0.12); for (const d of [-1, 0, 1]) stick(c + d * ft * 0.25, A * 0.55, c + d * ft * 0.35, A * 0.98, "#6a6a70", ft * 0.1); }
        else if (w === "herbs") herbs(c, A * 0.4, s * 0.5);
        else if (w === "meat") { ell(c, A * 0.6, slot * 0.3, A * 0.38, state !== "full" ? "#3e342c" : "#7a2e24"); ell(c, A * 0.35, slot * 0.18, A * 0.12, state !== "full" ? "#77705e" : "#e8d8c0"); }
        else if (w === "strap") strap(c, A * 0.5, s);
        else if (w === "horn") { g.strokeStyle = "#e0d0a8"; g.lineWidth = ft * 0.25; g.beginPath(); g.arc(c, A * 0.2, Math.min(A * 0.6, ft), 0.3, Math.PI - 0.3); g.stroke(); } } });
    return end(true);
  }
  if (k === "chest") {
    const [L, A] = orient(p, g, W, H), iron = /iron|strong|alms|footlocker/.test(lab);
    if (/luggage/.test(lab)) { g.clearRect(0, 0, W, H); for (let u = 0; u < L; u += ft * 0.5) rect(u, 0, ft * 0.3, A, "#7a5a3a"); ell(L * 0.45, A * 0.5, L * 0.32, A * 0.4, "#6a5236"); ell(L * 0.45, A * 0.32, L * 0.25, A * 0.14, "#4e3a24"); for (const f of [0.32, 0.58]) line(L * f, A * 0.15, L * f, A * 0.88, "#3a2a18", ft * 0.15); rect(L * 0.8, A * 0.15, L * 0.14, A * 0.7, "#5a6a7a"); return end(true); }
    rect(0, 0, L, A, shade(col, 0.6));
    if (/open|forced|nothing inside/.test(lab) || state === "wreck") { rect(ft * 0.25, ft * 0.25, L - ft * 0.5, A - ft * 0.5, "#24180e"); rect(0, 0, L, A * 0.18, shade(col, 1.2)); if (!/nothing|empty/.test(lab) && /linen/.test(lab)) rect(ft * 0.5, A * 0.35, L - ft, A * 0.45, "#c8c0a8"); return end(true); }
    /* (0.10.0: boards read as a crate, a domed lid as a cask on its side. A flat lid in a raised rim, one board line, hinge straps in from the back) */
    rect(ft * 0.14, ft * 0.14, L - ft * 0.28, A - ft * 0.28, shade(col, 1.12)); line(ft * 0.14, A * 0.52, L - ft * 0.14, A * 0.52, shade(col, 0.72), ft * 0.05);
    for (const f of [0.24, 0.76]) { rect(L * f - ft * 0.13, 0, ft * 0.26, A * 0.55, "#33302d"); disc(L * f, A * 0.45, ft * 0.06, "#8a8a8e"); }
    for (const [x0, y0] of [[0, 0], [L - ft * 0.32, 0], [0, A - ft * 0.32], [L - ft * 0.32, A - ft * 0.32]]) rect(x0, y0, ft * 0.32, ft * 0.32, "#33302d");
    if (iron) for (const [x0, y0] of [[0, 0], [L - ft * 0.5, 0], [0, A - ft * 0.5], [L - ft * 0.5, A - ft * 0.5]]) rect(x0, y0, ft * 0.5, ft * 0.5, "#33302d");
    rect(L / 2 - ft * 0.35, A - ft * 0.65, ft * 0.7, ft * 0.6, "#9a9a9e"); rect(L / 2 - ft * 0.06, A - ft * 0.5, ft * 0.12, ft * 0.3, "#1a1a1a"); return end(true);
  }
  if (k === "crate") {
    /* a plank lid with battens round it and an X brace; open, what is in it; a stack, two or three crates */
    const long = W >= H, m = /stack/.test(lab) ? Math.max(1, Math.round((long ? W : H) / (n * 0.8))) : 1, inside = /apple|onion|turnip|bottle|nail|horseshoe/.test(lab), open = /open/.test(lab) || inside || state === "empty", cracked = /split/.test(lab);
    if (!/crate|box/.test(lab) && lab) return false;   /* (a cradle, a sack barrow: no crate) */
    for (let i = 0; i < m; i++) { const x0 = long ? (W * i) / m : 0, y0 = long ? 0 : (H * i) / m, w = long ? W / m : W, h = long ? H : H / m, b = ft * 0.35;
      rect(x0, y0, w, h, shade(col, 0.55)); rect(x0 + 2, y0 + 2, w - 4, h - 4, col);
      if (open) { rect(x0 + b, y0 + b, w - 2 * b, h - 2 * b, /bottle/.test(lab) ? "#c8a85a" : /apple/.test(lab) ? "#cdb57a" : /onion|turnip/.test(lab) ? "#7a5630" : "#2e2216");   /* (pale onions on a dark bed read as coal) */
        if (state !== "empty" || /bottle/.test(lab)) for (let q = 0; q < (/apple/.test(lab) ? 16 : 26); q++) { const x = x0 + b * 1.4 + r() * (w - b * 2.8), y = y0 + b * 1.4 + r() * (h - b * 2.8);
          /bottle/.test(lab) ? (disc(x, y, ft * 0.2, "#2f4a32"), disc(x, y, ft * 0.07, "#c8b088")) : /nail|horseshoe/.test(lab) ? (g.strokeStyle = "#8a8e94", g.lineWidth = ft * 0.1, g.beginPath(), g.arc(x, y, ft * 0.22, 0, Math.PI * 1.3), g.stroke()) : /onion|turnip/.test(lab) ? q < 11 && (line(x, y, x + ft * 0.5 * Math.cos(q), y + ft * 0.5 * Math.sin(q), "#5f7a3a", ft * 0.14), disc(x, y, ft * 0.3, "#5a4030"), disc(x, y, ft * 0.26, pick(["#c79a5a", "#b88746", "#cdb2bd"])))   /* (0.20.0, the free paintings: small pink and yellow lumps came out as embers: big ones with their green tops) */
            : disc(x, y, ft * (/apple/.test(lab) ? 0.33 : 0.22), /apple/.test(lab) ? pick(["#a63c34", "#8fa648", "#b9b356"])   /* (0.20.0: small red dots on a dark bed read as glowing coals: big apples, more green than red, on straw) */
               : pick(inside ? ["#d09a48", "#e2c48a", "#a85f86"] : ["#5a4a36", "#6e5c44", "#44382a"])); }
        old(); continue; }
      for (let q = 1; q < 4; q++) long ? line(x0, y0 + (h * q) / 4, x0 + w, y0 + (h * q) / 4, shade(col, 0.6), 2) : line(x0 + (w * q) / 4, y0, x0 + (w * q) / 4, y0 + h, shade(col, 0.6), 2);
      g.strokeStyle = shade(col, 0.45); g.lineWidth = b * 0.6; g.strokeRect(x0 + b * 0.3, y0 + b * 0.3, w - b * 0.6, h - b * 0.6);
      line(x0 + b, y0 + b, x0 + w - b, y0 + h - b, shade(col, 0.45), b * 0.5); line(x0 + w - b, y0 + b, x0 + b, y0 + h - b, shade(col, 0.45), b * 0.5);
      for (const [cx, cy] of [[x0, y0], [x0 + w - b, y0], [x0, y0 + h - b], [x0 + w - b, y0 + h - b]]) rect(cx, cy, b, b, shade(col, 0.35));
      if (cracked) { line(x0 + w * 0.12, y0 + h * 0.3, x0 + w * 0.5, y0 + h * 0.42, "#140d06", ft * 0.22); line(x0 + w * 0.5, y0 + h * 0.42, x0 + w * 0.9, y0 + h * 0.36, "#140d06", ft * 0.16); } }
    return end(true);
  }
  if (k === "barrel") {
    /* closed: the head's boards, the chime hoop and a bung; open (water, bolts, brooms, scrap...): what is in it */
    const cx = W / 2, cy = H / 2, R = W / 2 - n * 0.06, dry = state !== "full" && !/scrap/.test(lab);
    if (/empty|dried|broken|wreck/.test(lab)) { disc(cx, cy, R, "#2a1e14"); disc(cx - R * 0.2, cy - R * 0.2, R * 0.5, "#3a2a1c"); return true; }
    if (/\bgrain\b|\bmalt\b|\bmash\b/.test(lab)) { disc(cx, cy, R, shade(col, 0.5)); disc(cx, cy, R * 0.85, state === "old" ? "#8a8a5a" : "#cdb57a"); for (let i = 0; i < 60; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * R * 0.8; disc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, n * 0.02, state === "old" ? pick(["#5a6a3a", "#6e6a4a"]) : "#a8904a"); } return true; }
    if (/water|\brain\b|\btub\b|\bbutt\b/.test(lab)) { disc(cx, cy, R, shade(col, 0.5)); disc(cx, cy, R * 0.85, dry ? "#4a5a3a" : "#34505c"); g.strokeStyle = "rgba(220,235,240,.5)"; g.lineWidth = n * 0.03; g.beginPath(); g.arc(cx, cy, R * 0.6, 3.6, 4.6); g.stroke(); return true; }
    if (/bolt|arrow|broom|stick|scrap|apple/.test(lab)) { disc(cx, cy, R, shade(col, 0.5)); disc(cx, cy, R * 0.85, "#1e1610");
      for (let i = 0; i < 40; i++) { const a = r() * Math.PI * 2, d = Math.sqrt(r()) * R * 0.75, x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
        /bolt|arrow/.test(lab) ? (line(x - n * 0.04, y - n * 0.04, x + n * 0.04, y + n * 0.04, i % 3 ? "#e8e0d0" : "#a83a2a", n * 0.03), line(x + n * 0.04, y - n * 0.04, x - n * 0.04, y + n * 0.04, "#d8d0c0", n * 0.03))
          : /broom/.test(lab) ? disc(x, y, n * 0.07, i % 4 ? "#c8a85a" : "#8a6a44") : /apple/.test(lab) ? disc(x, y, n * 0.08, pick(["#a8302a", "#8a3a24", "#a8a03a"])) : rect(x, y, n * 0.12, n * 0.05, pick(["#5d6064", "#3a3a3c", "#7a5a3a"])); }
      return true; }
    disc(cx, cy, R, shade(col, 1.05)); for (let i = -2; i <= 2; i++) { const y = cy + i * R * 0.38, hw = Math.sqrt(Math.max(0, R * R - (i * R * 0.38) ** 2)); line(cx - hw, y, cx + hw, y, shade(col, 0.55), n * 0.025); }
    ring(cx, cy, R * 0.95, "#2d2a26", n * 0.06); disc(cx + R * 0.45, cy + R * 0.2, n * 0.06, "#2a1e14"); return true;
  }
  if (k === "bin") {
    const long = W >= H, b = n * 0.1;
    if (/cistern/.test(lab)) { rect(0, 0, W, H, "#8a847a"); g.strokeStyle = "#5e5a52"; g.lineWidth = 2; g.strokeRect(b / 2, b / 2, W - b, H - b); rect(b * 1.5, b * 1.5, W - 3 * b, H - 3 * b, state === "full" ? "#2f4f5c" : "#4a5a2a");
      const lw = long ? W * 0.5 : W, lh = long ? H : H * 0.5; rect(0, 0, lw, lh, "#6a4a2c"); for (let i = 1; i < 4; i++) long ? line((lw * i) / 4, 0, (lw * i) / 4, lh, "#3a2a18", 2) : line(0, (lh * i) / 4, lw, (lh * i) / 4, "#3a2a18", 2);
      if (state === "full") { disc(lw / 2, lh / 2, Math.min(lw, lh) * 0.3, "#5a3a20"); disc(lw / 2, lh / 2, Math.min(lw, lh) * 0.22, "#34505c"); line(lw / 2 - Math.min(lw, lh) * 0.3, lh / 2, lw / 2 + Math.min(lw, lh) * 0.3, lh / 2, "#2a2a2a", 3); }
      else for (let i = 0; i < 5; i++) line(lw * r(), lh * r(), lw * r(), lh * r(), "#4a3420", n * 0.04);
      return true; }
    rect(0, 0, W, H, shade(col, 0.6));
    if (/lid split/.test(lab)) { /* (Fable review 113: a crack across a whole lid read as a hatch in the floor): open and dark inside, one broken half of the lid still on it, the other slid off */
      rect(b, b, W - 2 * b, H - 2 * b, "#1e150c"); for (let i = 0; i < 10; i++) disc(b + r() * (W - 2 * b), b + r() * (H - 2 * b), n * 0.018, "#6a5a40"); g.fillStyle = col; g.beginPath(); (long ? [[0, 0], [W * 0.4, 0], [W * 0.33, H * 0.3], [W * 0.44, H * 0.55], [W * 0.36, H], [0, H]] : [[0, 0], [0, H * 0.4], [W * 0.3, H * 0.33], [W * 0.55, H * 0.44], [W, H * 0.36], [W, 0]]).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); g.strokeStyle = "#0e0a06"; g.lineWidth = n * 0.03; g.stroke();
      long ? line(W * 0.62, H * 0.12, W * 0.9, H * 0.78, shade(col, 0.85), n * 0.16) : line(W * 0.12, H * 0.62, W * 0.78, H * 0.9, shade(col, 0.85), n * 0.16); return true; }
    if (/lidded/.test(lab)) { rect(b * 0.5, b * 0.5, W - b, H - b, col); for (let i = 1; i < 4; i++) long ? line(0, (H * i) / 4, W, (H * i) / 4, shade(col, 0.6), 2) : line((W * i) / 4, 0, (W * i) / 4, H, shade(col, 0.6), 2);
      rect(W / 2 - n * 0.12, H / 2 - n * 0.04, n * 0.24, n * 0.08, "#3a2a18"); return true; }
    if (/empty/.test(lab)) { rect(b, b, W - 2 * b, H - 2 * b, "#2e2216"); for (let i = 0; i < 12; i++) disc(b + r() * (W - 2 * b), b + r() * (H - 2 * b), n * 0.015, "#0e0a06"); return true; }
    const grain = /mould/.test(lab) ? ["#625b42", "#878c68"] : /charcoal/.test(lab) ? ["#1e1e1e", "#3a3a3a"] : /meal|flour/.test(lab) ? ["#e6dcc4", "#cfc2a4"] : /wheat|barley/.test(lab) ? ["#d8b85a", "#b8983a"] : ["#cdb57a", "#a8904a"];
    rect(b, b, W - 2 * b, H - 2 * b, grain[0]); for (let i = 0; i < 60; i++) disc(b + r() * (W - 2 * b), b + r() * (H - 2 * b), n * (/charcoal/.test(lab) ? 0.06 : 0.02), grain[1]);
    disc(W * 0.7, H * 0.45, n * 0.1, "#8a6a44"); line(W * 0.7, H * 0.45, W * 0.7 + n * 0.25, H * 0.45 + n * 0.12, "#8a6a44", n * 0.05);   /* the scoop */
    old(); return true;
  }
  if (k === "woodbox") {
    /* split logs end on in neat rows (old: grey); timber: planks and a ladder; spear shafts: tied bundles */
    if (what.includes("planks") || what.includes("shafts")) { g.clearRect(0, 0, W, H); const [L, A] = orient(p, g, W, H);
      if (what.includes("shafts")) { for (let v = A * 0.15; v < A * 0.9; v += ft * 0.3) stick(ft * 0.2, v, L - ft * 0.2, v, "#a8804a", ft * 0.12); for (const f of [0.25, 0.75]) rect(L * f, A * 0.05, ft * 0.25, A * 0.9, "#3a2a18"); return end(true); }
      for (let j = 0; j < 3; j++) rect(ft * 0.2 * j, A * (0.08 + j * 0.16), L - ft * 0.5 * j, A * 0.14, shade("#9a7a52", 0.85 + 0.12 * j));
      if (/ladder/.test(lab)) { stick(0, A * 0.62, L, A * 0.62, "#8a6a44", ft * 0.2); stick(0, A * 0.92, L, A * 0.92, "#8a6a44", ft * 0.2); for (let u = ft * 0.5; u < L; u += ft) line(u, A * 0.62, u, A * 0.92, "#8a6a44", ft * 0.15); }
      return end(true); }
    if (/box/.test(lab)) rect(0, 0, W, H, shade(col, 0.5)); else g.clearRect(0, 0, W, H);
    const c = ft * 0.95, grey = state !== "full", bx = /box/.test(lab) ? ft * 0.2 : 0;
    for (let y = bx + c / 2; y < H - bx - c * 0.3; y += c * 0.9) for (let x = bx + c / 2 + ((Math.round(y / c) % 2) * c) / 2; x < W - bx - c * 0.3; x += c) {
      const R = c * (0.42 + r() * 0.08), a = r() * Math.PI * 2; disc(x, y, R, grey ? "#6a665e" : "#5a3e24"); disc(x, y, R * 0.8, grey ? "#9a948a" : "#c8a070");
      ring(x, y, R * 0.4, grey ? "#8a847a" : "#a8804a", 1.5); if (r() > .45) line(x - Math.cos(a) * R, y - Math.sin(a) * R, x + Math.cos(a) * R, y + Math.sin(a) * R, grey ? "#5a564e" : "#6a4a2a", ft * 0.12); }   /* a split */
    return true;
  }
  if (k === "bed") {
    /* the frame's edge, a headboard and footboard, the pillow at the head, the sheet turned back over the blanket in a fold; a canopy's
       posts and curtains; mouldered bedding grey-green */
    const head = p.head ?? (W >= H ? "w" : "n"), along = head === "w" || head === "e", Lb = along ? W : H, A = along ? H : W, mould = /moulder|wreck/.test(lab);
    g.setTransform(...{ w: [1, 0, 0, 1, 0, 0], e: [-1, 0, 0, 1, W, 0], n: [0, 1, 1, 0, 0, 0], s: [0, -1, 1, 0, 0, H] }[head]);
    const fw = ft * 0.35, sheet = mould ? "#9a9478" : "#d8ceb4", blanket = mould ? "#5e6250" : /horse/.test(lab) ? "#3d4f66" : /quilt/.test(lab) ? "#7a3a4a" : pick(["#5d6f8a", "#6a3a32", "#4f5a3a", "#5e5446", "#3d4a5a"]);
    rect(0, 0, Lb, A, "#4e3420"); rect(0, 0, ft * 0.5, A, "#3a2614"); rect(Lb - ft * 0.35, 0, ft * 0.35, A, "#3a2614"); rect(ft * 0.5, fw, Lb - ft * 0.85, A - 2 * fw, sheet);
    rect(ft * 0.75, fw + ft * 0.3, ft * 1.6, A - 2 * fw - ft * 0.6, mould ? "#a8a288" : "#fdfcf8"); g.strokeStyle = mould ? "#6a6650" : "#9a9284"; g.lineWidth = ft * 0.1; g.strokeRect(ft * 0.75, fw + ft * 0.3, ft * 1.6, A - 2 * fw - ft * 0.6); line(ft * 1.55, fw + ft * 0.45, ft * 1.55, A - fw - ft * 0.45, mould ? "#8a866e" : "#d8d2c0", ft * 0.1);
    const b0 = ft * 2.9; rect(b0, fw, Lb - ft * 0.35 - b0, A - 2 * fw, blanket); rect(b0, fw, ft * 0.8, A - 2 * fw, mould ? "#8a8a72" : "#efe6d0"); line(b0 + ft * 0.8, fw, b0 + ft * 0.8, A - fw, shade(blanket, 0.45), ft * 0.2);   /* the turned-back fold */
    /* (0.21.0: no stripes on a blanket or a quilt. With them the free painter made a crate with a pillow of the groom's cot, 0 of 12 a bed; plain dark blue, 11 of 12) */
    if (mould) for (let i = 0; i < 10; i++) disc(b0 + r() * (Lb - b0 - ft), fw + r() * (A - 2 * fw), ft * 0.3, "rgba(50,60,40,.35)");
    if (/wreck/.test(lab)) line(0, 0, Lb, A, "#2a1a0e", ft * 0.4);
    if (/canop|curtain/.test(lab)) { for (const v of [0, A - fw]) rect(ft * 0.5, v, Lb - ft * 0.85, fw, "#6a2a2a"); for (const [u, v] of [[0, 0], [Lb - ft * 0.6, 0], [0, A - ft * 0.6], [Lb - ft * 0.6, A - ft * 0.6]]) rect(u, v, ft * 0.6, ft * 0.6, "#2a1a0e"); }
    if (p.kind === "bunk") rect(ft * 0.5, A - fw, Lb - ft * 0.85, fw, "#3a2614");   /* the upper bunk's guard rail */
    return end(true);
  }
  if (k === "straw") {
    /* a straw-filled tick on the floor, straw poking out round it, a rough blanket folded at its foot */
    const long = W >= H, Lb = long ? W : H, A = long ? H : W; if (!long) g.setTransform(0, 1, 1, 0, 0, 0);
    rect(0, 0, Lb, A, "#c8a85a"); for (let i = 0; i < 50; i++) { const x0 = r() * Lb, y0 = r() < .5 ? r() * ft * 0.5 : A - r() * ft * 0.5, a = r() * Math.PI; line(x0, y0, x0 + Math.cos(a) * ft, y0 + Math.sin(a) * ft, r() > .5 ? "#a8883a" : "#e0c47a", 2); }
    rect(ft * 0.3, ft * 0.35, Lb - ft * 0.6, A - ft * 0.7, "#d6c496"); for (let u = ft * 1.2; u < Lb - ft * 0.5; u += ft * 1.2) line(u, ft * 0.35, u, A - ft * 0.35, "#b8a474", 2);
    rect(Lb * 0.7, ft * 0.35, Lb * 0.3 - ft * 0.3, A - ft * 0.7, "#6a5440"); line(Lb * 0.7 + ft * 0.4, ft * 0.35, Lb * 0.7 + ft * 0.4, A - ft * 0.35, "#4a3a2a", ft * 0.12);
    return end(true);
  }
  if (k === "table") {
    if (p.kind === "desk" && state !== "wreck" && /spinet|writing (table|desk)|dressing table|small table|steward's desk/.test(lab) && !/rotted|wreck/.test(lab)) { deskTop(p, rect, W, H, n, lab, col); old(); return true; }
    /* boards along the top with dark joints, a cleat across each end; a desk's ledger, papers or map where its label names them (the painter lays any smaller things) */
    const long = W >= H, Lb = long ? W : H, A = long ? H : W; if (!long) g.setTransform(0, 1, 1, 0, 0, 0);
    const boards = Math.max(2, Math.round(A / (ft * 1.1))); for (let i = 0; i < boards; i++) rect(0, (A * i) / boards, Lb, A / boards, shade(col, 0.92 + 0.16 * r()));
    for (let i = 1; i < boards; i++) line(0, (A * i) / boards, Lb, (A * i) / boards, shade(col, 0.45), ft * 0.08);
    for (const u of [0, Lb - ft * 0.4]) rect(u, 0, ft * 0.4, A, shade(col, 0.7)); g.strokeStyle = shade(col, 0.5); g.lineWidth = ft * 0.15; g.strokeRect(ft * 0.07, ft * 0.07, Lb - ft * 0.15, A - ft * 0.15);
    if (state === "wreck") line(0, A * 0.2, Lb, A * 0.85, "#2a1a0e", ft * 0.3);
    else if (what.includes("book")) { const c = Lb / 2, v = A / 2;
      if (/map/.test(lab)) { rect(c - ft * 2.2, v - ft * 1.3, ft * 2.4, ft * 1.9, "#d8c89a"); for (let i = 0; i < 4; i++) line(c - ft * 2 + r() * ft, v - ft + r() * ft, c - ft * 0.2, v - ft + r() * ft * 1.5, "#8a6a3a", 2); }
      if (/tally/.test(lab)) for (let i = 0; i < 4; i++) line(c - ft + i * ft * 0.4, v - ft * 0.6, c - ft * 0.8 + i * ft * 0.4, v + ft * 0.7, "#d8c08a", ft * 0.15);
      else { rect(c - ft * 0.2, v - ft * 0.7, ft * 1.1, ft * 1.4, "#eee4c8"); rect(c + ft * 0.9, v - ft * 0.7, ft * 1.1, ft * 1.4, "#e6dcc0"); line(c + ft * 0.9, v - ft * 0.7, c + ft * 0.9, v + ft * 0.7, "#6a4a2a", ft * 0.12);
        for (let i = 0; i < 4; i++) line(c, v - ft * 0.4 + i * ft * 0.3, c + ft * 0.7, v - ft * 0.4 + i * ft * 0.3, "#8a8070", 1.5); disc(c + ft * 2.4, v - ft * 0.3, ft * 0.18, "#141414"); line(c + ft * 2.4, v - ft * 0.3, c + ft * 2.9, v + ft * 0.5, "#f0ece0", 2); } }
    old(); return end(true);
  }
  return false;
}
/** A coach or a wagon long wrecked (0.20.0, Fable's second look: a boarded oblong read as a table): it lies askew, off its wheels. A coach keeps its round-cornered body, the
    lacquer dulled and the roof stove in; a wagon its rails, half its boards and one wheel fallen flat beside it. */
function drawWreck(g, lab, X, L, A, n, r, col) {
  const T0 = g.getTransform(), put = (c, path) => { g.fillStyle = c; g.beginPath(); path(); g.fill(); }, rr = (u, v, l, a, q, c) => put(c, () => g.roundRect(u, v, l, a, q)), bar = (u, v, l, a, c) => { g.fillStyle = c; g.fillRect(u, v, l, a); };
  if (!X) g.transform(0, 1, 1, 0, 0, 0);
  const wheel = (u, v, R) => { for (const [q, w, c] of [[R, 0.1, "#2a2622"], [R * 0.97, 0.05, "#8a6a44"]]) { g.strokeStyle = c; g.lineWidth = n * w; g.beginPath(); g.arc(u, v, q, 0.5, 5.9); g.stroke(); } for (let i = 0; i < 8; i++) if (i !== 3) { g.strokeStyle = "#7a5c3a"; g.lineWidth = n * 0.045; g.beginPath(); g.moveTo(u, v); g.lineTo(u + Math.cos(i * 0.785) * R * 0.93, v + Math.sin(i * 0.785) * R * 0.93); g.stroke(); } put("#3a2a1c", () => g.arc(u, v, n * 0.09, 0, 7)); };
  const end = L * 0.74, body = () => { g.translate(end / 2, A / 2); g.rotate(0.1); g.translate(-end / 2, -A / 2); };
  g.save(); body();
  /* the pole snapped short, the bare axles standing out past the body */
  bar(end * 0.94, A * 0.47, L * 0.14, n * 0.08, "#5a4530"); if (/coach/.test(lab)) for (const u of [0.2, 0.78]) { bar(end * u, A * 0.04, n * 0.09, A * 0.92, "#3a2a1c"); for (const v of [0.03, 0.9]) bar(end * u - n * 0.02, A * v, n * 0.13, A * 0.07, "#2a2622"); }
  if (/coach/.test(lab)) { const u0 = end * 0.04, ul = end * 0.8, av = A * 0.15, ah = A * 0.7; rr(u0, av, ul, ah, n * 0.26, "#12170f"); rr(u0 + n * 0.05, av + n * 0.05, ul - n * 0.1, ah - n * 0.1, n * 0.22, "#8a7a4e"); rr(u0 + n * 0.09, av + n * 0.09, ul - n * 0.18, ah - n * 0.18, n * 0.2, "#4a5a48");
    for (let i = 0; i < 22; i++) put(i % 3 ? "rgba(118,112,84,.55)" : "rgba(36,40,28,.5)", () => g.ellipse(u0 + n * 0.2 + r() * (ul - n * 0.4), av + n * 0.2 + r() * (ah - n * 0.4), n * (0.04 + 0.08 * r()), n * (0.03 + 0.05 * r()), r() * 3, 0, 7));
    /* the hole: two seats and the floor seen through it, a rib across */
    put("#0f0b08", () => { [[0.3, 0.3], [0.44, 0.24], [0.6, 0.33], [0.74, 0.28], [0.7, 0.5], [0.76, 0.68], [0.56, 0.74], [0.45, 0.66], [0.31, 0.72], [0.35, 0.5]].forEach(([u, v], i) => g[i ? "lineTo" : "moveTo"](u0 + ul * u, av + ah * v)); g.closePath(); }); bar(u0 + ul * 0.38, av + ah * 0.36, n * 0.17, ah * 0.28, "#5a2a26"); bar(u0 + ul * 0.62, av + ah * 0.36, n * 0.15, ah * 0.28, "#4a2420"); bar(u0 + ul * 0.52, av + ah * 0.24, n * 0.05, ah * 0.52, "#6a5a40");
    rr(end * 0.87, A * 0.26, n * 0.3, A * 0.48, n * 0.08, "#2a1c16"); rr(end * 0.87 + n * 0.05, A * 0.3, n * 0.2, A * 0.4, n * 0.06, "#4e2f2a"); }
  else { const u0 = end * 0.03, ul = end * 0.93, av = A * 0.2, ah = A * 0.6; for (const u of [0.18, 0.8]) bar(end * u, A * 0.08, n * 0.09, A * 0.84, "#3a2a1c"); for (const [u, v] of [[0.18, 0.05], [0.18, 0.86], [0.8, 0.05]]) bar(end * u - n * 0.4, A * v, n * 0.88, A * 0.09, "#2a2622");
    bar(u0, av, ul, ah, "#1e1610"); const m = 6; for (let i = 0; i < m; i++) { if (i === 2) continue; const cut = i === 4 ? 0.45 : i === 3 ? 0.7 : 1; bar(u0, av + ah * i / m + n * 0.015, ul * cut, ah / m - n * 0.03, shade(i % 2 ? "#8a8272" : "#777060", 0.9 + 0.2 * r())); }
    for (const v of [av - n * 0.04, av + ah - n * 0.05]) bar(u0, v, ul, n * 0.09, "#5a4a38"); for (let i = 0; i < 4; i++) bar(u0 + ul * (0.05 + i * 0.29), av - n * 0.07, n * 0.07, n * 0.15, "#3a2e22"); }
  g.restore(); if (!/coach/.test(lab)) wheel(L - n * 0.42, A * 0.72, Math.min(n * 0.4, A * 0.26));
  g.setTransform(T0);
}
/** A desk whose top says what it is (0.20.0, ninth review: a rich parlour's spinet read as a plank, a writing table as a hatch in the floorboards; Fable, second look:
    this drawing sat where no table ever came): a spinet's keys, a dressing table's mirror, a writing desk's letter, ledger and ink. u along it, v from its back to the sitter. */
function deskTop(p, rect, W, H, n, lab, col) {
  const f = p.face, X = f !== "e" && f !== "w", L = X ? W : H, A = X ? H : W, at = (u, v, l, a, c) => { const q = f === "n" || f === "w" ? A - v - a : v; X ? rect(u, q, l, a, c) : rect(q, u, a, l, c); };
  if (/spinet/.test(lab)) { at(0, 0, L, A, shade(col, 0.6)); at(n * 0.05, n * 0.05, L - n * 0.1, A * 0.5, shade(col, 1.25)); at(n * 0.05, A * 0.28, L - n * 0.1, n * 0.03, shade(col, 0.7)); at(L * 0.36, A * 0.1, L * 0.28, A * 0.34, "#ece2c8"); at(L * 0.5 - n * 0.01, A * 0.1, n * 0.02, A * 0.34, "#8a7a5e");
    at(L * 0.08, A * 0.6, L * 0.84, A * 0.36, "#1a120c"); at(L * 0.1, A * 0.63, L * 0.8, A * 0.31, "#f4eddb");
    for (let i = 1; i < 18; i++) { at(L * 0.1 + L * 0.8 * i / 18, A * 0.63, Math.max(1, n * 0.012), A * 0.31, "#7a6a4e"); if (i % 7 % 4) at(L * 0.1 + L * 0.8 * i / 18 - n * 0.016, A * 0.63, n * 0.032, A * 0.18, "#17110d"); }
    return; }
  at(0, 0, L, A, shade(col, 0.45)); at(n * 0.04, n * 0.04, L - n * 0.08, A - n * 0.08, shade(col, 1.3));
  if (/dressing/.test(lab)) { at(L * 0.1, A * 0.44, L * 0.8, A * 0.44, "#e9e1d0"); at(L * 0.3, A * 0.06, L * 0.4, A * 0.3, "#c9a24a"); at(L * 0.33, A * 0.11, L * 0.34, A * 0.2, "#bcd0da"); at(L * 0.36, A * 0.13, L * 0.12, A * 0.07, "#eef5f8");
    at(L * 0.18, A * 0.58, n * 0.18, n * 0.07, "#a8864a"); at(L * 0.68, A * 0.52, n * 0.09, n * 0.09, "#6a3f5a"); at(L * 0.78, A * 0.58, n * 0.08, n * 0.08, "#3f6a62"); return; }
  /* a green leather top, a letter begun on it, an open ledger, the ink and its quill */
  at(L * 0.08, A * 0.16, L * 0.84, A * 0.7, "#35503c"); at(L * 0.12, A * 0.34, L * 0.2, A * 0.46, "#f1e8d0"); for (let i = 0; i < 4; i++) at(L * 0.145, A * (0.42 + i * 0.08), L * (i === 3 ? 0.08 : 0.15), Math.max(1, n * 0.015), "#6a6050");
  at(L * 0.38, A * 0.24, L * 0.34, A * 0.54, "#5a3420"); at(L * 0.395, A * 0.28, L * 0.15, A * 0.46, "#f1e8d0"); at(L * 0.555, A * 0.28, L * 0.15, A * 0.46, "#e6dcc0"); for (let i = 0; i < 5; i++) for (const u of [0.41, 0.57]) at(L * u, A * (0.34 + i * 0.075), L * 0.12, Math.max(1, n * 0.012), "#8a8070");
  at(L * 0.79, A * 0.26, n * 0.11, n * 0.11, "#14141c"); at(L * 0.79 + n * 0.04, A * 0.26 + n * 0.1, n * 0.03, A * 0.36, "#f6f2e6");
}
/** What of a keep's lies flat, long broken (reached only when the place is a keep): the cart with a wheel gone, a leaf of the gate, a stall
    fallen to its posts, slack rotted sacks, and any other timber wreck as its boards; null for what still stands. */
function keepHeap(p) {
  const L = String(p.label ?? ""), sh = kindOf(p).shape, gone = /rotted, broken wreck of|collapsed, rotted remains/.test(L);
  if (p.kind === "gateleaf") return "leaf";
  if (p.kind === "cart") return gone || /wheel gone/.test(L) ? "cart" : null;
  if (sh === "sack") return /rotted|gnawed/.test(L) ? "slack" : null;
  return !gone ? null : sh === "stall" ? "stall" : "boards";
}
/** Draws that wreck on a clear canvas, `n` pixels a square: the ground shows between its boards. */
function drawKeepHeap(p, how, g, W0, H0, n) {
  const r = rng(hashOf(p.id ?? p.kind)), col = p.color ?? "#7a5a3a", L = String(p.label ?? ""), turn = H0 > W0, W = turn ? H0 : W0, H = turn ? W0 : H0, far = /remains|wreck of/.test(L), pick = a => a[Math.floor(r() * a.length)];
  g.clearRect(0, 0, W0, H0); if (turn) g.setTransform(0, 1, 1, 0, 0, 0);   /* (u along its long side) */
  const wood = f => { const c = new T.Color(col).lerp(new T.Color("#6e675c"), 0.45); c.multiplyScalar(f); return `#${c.getHexString()}`; };
  const poly = (c, pts) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill(); };
  /* a board from its middle, `l` long, `w` wide, at angle `a`, its ends snapped unevenly, a dark edge under it and a split along it */
  const board = (x, y, l, w, a, c) => { const X = Math.cos(a), Y = Math.sin(a), at = (u, v) => [x + X * u - Y * v, y + Y * u + X * v], e = () => l / 2 - r() * Math.min(l * 0.25, n * 0.16);
    const e1 = e(), e2 = e(), e3 = e(), b1 = e(), b2 = e(), b3 = e(), pts = m => [[-b1 - m, -w / 2 - m], [e1 + m, -w / 2 - m], [e2 + m, 0], [e3 + m, w / 2 + m], [-b2 - m, w / 2 + m], [-b3 - m, 0]].map(q => at(...q));
    poly("#1c150e", pts(n * 0.022)); poly(c, pts(0)); g.strokeStyle = "rgba(30,22,14,.55)"; g.lineWidth = n * 0.014; g.beginPath(); g.moveTo(...at(-l * 0.4, w * 0.12)); g.lineTo(...at(l * (0.1 + r() * 0.25), w * 0.05)); g.stroke(); };
  const tuft = (x, y) => { for (let i = 0; i < 7; i++) { const a = r() * Math.PI * 2, l = n * (0.06 + r() * 0.1); g.strokeStyle = pick(["#5f7038", "#74834a", "#4c5a2e"]); g.lineWidth = n * 0.025; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } };
  const stain = (x, y, rx, ry, c) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i <= 28; i++) { const a = (i / 28) * Math.PI * 2, k = 0.88 + 0.06 * Math.sin(a * 3 + rx) + 0.05 * Math.sin(a * 5 + ry); g.lineTo(x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k); } g.fill(); };
  if (how === "stall" && r() < 0.5) g.transform(1, 0, 0, -1, 0, H);   /* (no two fallen the same way) */
  if (how === "leaf") {
    /* four long boards side by side, one split away short at its foot, across them three iron straps, rusted, one hanging past the edge */
    const m = 4, bw = (H - n * 0.06) / m;
    for (let i = 0; i < m; i++) { const cut = i === 2 ? W * 0.24 : r() * n * 0.09, x0 = n * 0.02 + (i === 1 ? n * 0.08 : 0); poly("#17120c", [[x0, i * bw + n * 0.01], [W - cut, i * bw + n * 0.01], [W - cut - n * 0.09 * (i % 2), (i + 1) * bw + n * 0.02], [x0, (i + 1) * bw + n * 0.02]]); poly(wood([1.15, 0.95, 1.25, 1.05][i]), [[x0 + 2, i * bw + n * 0.025], [W - cut - 2, i * bw + n * 0.025], [W - cut - n * 0.09 * (i % 2) - 2, (i + 1) * bw - n * 0.005], [x0 + 2, (i + 1) * bw - n * 0.005]]);
      for (let k = 0; k < 3; k++) { g.strokeStyle = "rgba(35,26,16,.4)"; g.lineWidth = 1.5; const y = (i + 0.25 + 0.25 * k) * bw, a = W * r() * 0.5; g.beginPath(); g.moveTo(a, y); g.lineTo(a + W * 0.35, y + n * 0.01); g.stroke(); } }
    for (const u of [0.13, 0.5, 0.84]) { const e = u > 0.8 ? H * 0.52 : H * 0.97; g.fillStyle = "#241c16"; g.fillRect(W * u - n * 0.055, H * 0.02, n * 0.11, e); g.fillStyle = "#6b4030"; g.fillRect(W * u - n * 0.035, H * 0.03, n * 0.07, e - n * 0.02); for (let i = 0; i < m; i++) if ((i + 0.5) * bw < e) { g.fillStyle = "#2a211b"; g.beginPath(); g.arc(W * u, (i + 0.5) * bw, n * 0.02, 0, 7); g.fill(); } }
  } else if (how === "cart") {
    stain(W * 0.42, H * 0.5, W * 0.36, H * 0.4, "rgba(98,82,54,.85)");
    /* the bed down on its bare axle end, half its boards gone; one wheel still on, the other fallen flat beside, spokes broken; a shaft snapped */
    board(W * 0.36, H * 0.52, H * 0.95, n * 0.1, Math.PI / 2 + 0.1, wood(0.6));
    for (let i = 0; i < 6; i++) if (r() > (far ? 0.4 : 0.15) || i === 2) board(W * 0.36 + r() * n * 0.08, H * (0.24 + i * 0.105), W * (0.5 - (far ? r() * 0.2 : r() * 0.08)), H * 0.085, 0.09 + (r() - 0.5) * (far ? 0.4 : 0.05), wood(0.85 + 0.4 * r()));
    for (const v of [0.18, 0.82]) if (!far || v < 0.5) board(W * 0.36, H * v, W * 0.52, n * 0.09, 0.09, wood(0.7));
    board(W * 0.77, H * 0.36, W * 0.34, n * 0.08, 0.05, wood(1)); board(W * 0.72, H * 0.72, W * 0.2, n * 0.08, 0.5, wood(0.9));
    if (!far) { g.fillStyle = "#20170f"; g.fillRect(W * 0.27, H * 0.02, W * 0.2, n * 0.13); }
    const cx = W * 0.62, cy = H * 0.7, R = H * 0.27; for (const [w, c] of [[0.11, "#1c150e"], [0.065, wood(0.95)]]) { g.strokeStyle = c; g.lineWidth = n * w; g.beginPath(); g.arc(cx, cy, R, far ? 0.8 : 0.35, far ? 5.4 : 6.1); g.stroke(); for (let i = 0; i < 8; i++) if (i % (far ? 2 : 4) !== 1) { g.lineWidth = n * w * 0.7; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(i * Math.PI / 4) * R, cy + Math.sin(i * Math.PI / 4) * R); g.stroke(); } }
    g.fillStyle = "#3a2c1c"; g.beginPath(); g.arc(cx, cy, n * 0.08, 0, 7); g.fill(); for (let i = 0; i < 4; i++) tuft(W * (0.1 + r() * 0.8), H * (0.15 + r() * 0.7));
  } else if (how === "stall") {
    for (let i = 0; i < 26; i++) { const x = W * (0.1 + r() * 0.8), y = H * (0.1 + r() * 0.8), a = r() * 3; g.strokeStyle = pick(["#4a3c26", "#6b5a38", "#3a2e1c"]); g.lineWidth = n * 0.022; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * n * 0.16, y + Math.sin(a) * n * 0.16); g.stroke(); }
    /* the posts' stumps, a partition fallen in and broken, a rail across it */
    for (let i = 0; i < 3; i++) board(W * (0.34 + r() * 0.08), H * (0.22 + 0.2 * i), W * (0.45 + r() * 0.2), H * 0.13, 0.2 + (r() - 0.5) * 0.35, wood(0.8 + r() * 0.35)); board(W * 0.7, H * 0.58, H * 0.75, n * 0.09, 1.2, wood(0.65)); board(W * 0.5, H * 0.9, W * 0.5, n * 0.09, -0.06, wood(0.75));
    for (const [u, v] of [[0.06, 0.09], [0.94, 0.09], [0.06, 0.91], [0.94, 0.91]]) { const q = n * 0.06 + r() * n * 0.02; poly("#17110b", [[W * u - q * 1.3, H * v - q * 1.3], [W * u + q * 1.3, H * v - q * 1.2], [W * u + q * 1.2, H * v + q * 1.3], [W * u - q * 1.2, H * v + q * 1.2]]); poly(wood(0.6), [[W * u - q, H * v - q], [W * u + q, H * v - q * 0.8], [W * u + q * 0.8, H * v + q], [W * u - q, H * v + q * 0.9]]); }
  } else if (how === "slack") {
    const m = Math.max(2, Math.round(W / (n * 0.5))); stain(W / 2, H * 0.55, W * 0.45, H * 0.42, "rgba(110,98,66,.6)");
    for (let i = 0; i < m; i++) { const x = W * (i + 0.5) / m, y = H * (0.42 + 0.16 * r()), rx = Math.min(W / m, H) * 0.46, c = shade("#8d8368", 0.7 + r() * 0.35); stain(x, y, rx * 1.08, rx * 0.86, "#2e281c"); stain(x, y, rx, rx * 0.78, c); g.strokeStyle = shade(c, 0.55); g.lineWidth = n * 0.02; for (let k = 0; k < 3; k++) { const a = r() * 3; g.beginPath(); g.moveTo(x - Math.cos(a) * rx * 0.6, y - Math.sin(a) * rx * 0.4); g.quadraticCurveTo(x + n * 0.04, y, x + Math.cos(a) * rx * 0.6, y + Math.sin(a) * rx * 0.45); g.stroke(); } }
    for (let i = 0; i < 40; i++) { g.fillStyle = pick(["#8a7c50", "#6a5f40", "#4f4a34"]); g.beginPath(); g.arc(W * (0.12 + r() * 0.76), H * (0.5 + r() * 0.42), n * 0.014, 0, 7); g.fill(); }
  } else {
    stain(W / 2, H / 2, W * 0.42, H * 0.38, "rgba(44,36,24,.6)"); const S = Math.max(4, Math.min(11, Math.round((W * H) / (n * n) * 7)));
    if (/cask|tub|tun|barrel/.test(L)) for (let i = 0; i < 3; i++) { const a = r() * 6; g.strokeStyle = "#5a3a2a"; g.lineWidth = n * 0.035; g.beginPath(); g.ellipse(W * (0.25 + 0.25 * i), H * (0.4 + 0.2 * r()), H * 0.3, H * 0.24, a, 0, 4.4); g.stroke(); }
    for (let i = 0; i < S; i++) board(W * (0.26 + 0.48 * r()), H * (0.25 + 0.5 * r()), Math.min(W * 0.5, n * (0.35 + 0.5 * r())), n * (0.07 + 0.06 * r()), r() < 0.7 ? (r() - 0.5) * 0.9 : 1.2 + (r() - 0.5), wood(0.65 + 0.6 * r()));
    for (let i = 0; i < 3; i++) tuft(W * (0.12 + 0.76 * r()), H * (0.12 + 0.76 * r()));
  }
  g.setTransform(1, 0, 0, 1, 0, 0);
}
/** What a keep's hall board and cupboard are laid with, drawn on them: pewter (or silver) dishes and cups by the places, a loaf on the board
    (0.10.0, second drafts: bare, they were painted as plain boxes). */
function laidPewter(p, g, W, H, n, r) {
  if (!/^hall-(board|cupboard)$/.test(p.id ?? "") || !/pewter|silver/.test(p.surface ?? "") || p.toppled) return;
  const long = W >= H, L = long ? W : H, A = long ? H : W, metal = /silver/.test(p.surface) ? "#d2d4d6" : "#a9acae";
  const disc = (x, y, rad, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill(); };
  const dish = (u, v, rad) => { const [x, y] = long ? [u, v] : [v, u]; disc(x + n * 0.015, y + n * 0.02, rad, "rgba(20,14,8,.5)"); disc(x, y, rad, metal); disc(x, y, rad * 0.68, shade(metal, 0.82)); };
  if (p.id === "hall-cupboard") { for (const [u, rad] of [[0.18, 0.07], [0.34, 0.05], [0.47, 0.05], [0.66, 0.1], [0.84, 0.06]]) dish(L * u, A * 0.5, n * rad); return; }
  for (let u = n * 0.35; u < L - n * 0.2; u += n * 0.62) for (const v of [0.2, 0.8]) { if (r() < 0.2) continue; dish(u + n * 0.04 * r(), A * v, n * 0.085); dish(u + n * 0.16, A * (v < 0.5 ? v + 0.12 : v - 0.12), n * 0.036); }
  const [x, y] = long ? [L / 2, A / 2] : [A / 2, L / 2]; g.fillStyle = "#b9824a"; g.beginPath(); g.ellipse(x, y, n * 0.13, n * 0.08, 0.3, 0, Math.PI * 2); g.fill();
}
/** What a keep's pieces show that no other place's do (keep.mjs; reached only when the place is a keep, `extra.keep`): rushes strewn loose, a
    dry trough, a kale yard gone to weeds, a stall long empty, a plank hatch, a fire with its crane and pot, a pallet, weeds, a fallen gate
    leaf, a chair on its side. Draws the whole top and says true, or draws nothing and says false. */
/* 0.11.1 (bug check, 5): a dry trough and a dead stall are drawn dry and dead in every kind of place, not in keeps alone */
const DRY = /\bdry\b|\bdried\b/, DEAD_STRAW = /\bempty\b|rotted|long gone/;
function gone(p, dark = false) { const sh = kindOf(p).shape, L = p.label ?? ""; return sh === "trough" ? dark || DRY.test(L) : sh === "stall" ? DEAD_STRAW.test(L) : false; }
function drawKeepTop(p, g, W, H, n, r, extra) {
  const L = String(p.label ?? ""), sh = kindOf(p).shape, long = W >= H, col = p.color ?? "#777";
  const rect = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const line = (x0, y0, x1, y1, c, wd = 2) => { g.strokeStyle = c; g.lineWidth = wd; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  const disc = (x, y, rad, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, rad, 0, Math.PI * 2); g.fill(); };
  /* tufts: short blades fanned out from a root */
  const tuft = (x, y, k, cols) => { for (let i = 0; i < 9; i++) { const a = r() * Math.PI * 2, l = n * k * (0.5 + r() * 0.6); line(x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, cols[Math.floor(r() * cols.length)], n * 0.035); } };
  if (p.id === "hall-rushes" && /rushes/.test(L)) { g.clearRect(0, 0, W, H);
    /* (strewn loose over the whole floor, thinner toward the edges: no border) */
    const old = extra.dark, cols = old ? ["#6a6040", "#5a5238", "#746a48"] : ["#8f8450", "#a3975c", "#7a7244", "#6f7a48"], m = Math.min(W, H) * 0.28;
    for (let i = 0; i < W * H / (n * n) * 34; i++) { const x = W * (0.03 + r() * 0.94), y = H * (0.03 + r() * 0.94), e = Math.min(x, y, W - x, H - y) / m, b = r() * Math.PI, l = n * (0.08 + r() * 0.12); if (r() > 0.12 + e) continue;
      line(x - Math.cos(b) * l, y - Math.sin(b) * l, x + Math.cos(b) * l, y + Math.sin(b) * l, cols[Math.floor(r() * cols.length)], n * 0.02); }
    return true; }
  if (sh === "bench") { /* (a plain bench or settle, a cushion on a window's: never the workbench's vise) */
    rect(0, 0, W, H, col); for (let i = 1; i < 3; i++) long ? line(0, (H * i) / 3, W, (H * i) / 3, shade(col, 0.6), 1.5) : line((W * i) / 3, 0, (W * i) / 3, H, shade(col, 0.6), 1.5);
    g.strokeStyle = shade(col, 0.5); g.lineWidth = n * 0.04; g.strokeRect(n * 0.02, n * 0.02, W - n * 0.04, H - n * 0.04);
    if (/cushion/.test(L)) { const c = /settle/.test(L) ? "#7a3b30" : "#6d5a78", b = n * 0.05; rect(b, b, W - 2 * b, H - 2 * b, c); g.strokeStyle = shade(c, 0.6); g.lineWidth = n * 0.02; g.strokeRect(b * 1.6, b * 1.6, W - 3.2 * b, H - 3.2 * b); }
    if (/settle/.test(L)) { const q = p.face ?? "s", b = n * 0.14; q === "s" ? rect(0, 0, W, b, shade(col, 0.45)) : q === "n" ? rect(0, H - b, W, b, shade(col, 0.45)) : q === "e" ? rect(0, 0, b, H, shade(col, 0.45)) : rect(W - b, 0, b, H, shade(col, 0.45)); for (const e of [0, 1]) long ? rect(e ? W - n * 0.08 : 0, 0, n * 0.08, H, shade(col, 0.55)) : rect(0, e ? H - n * 0.08 : 0, W, n * 0.08, shade(col, 0.55)); }
    return true; }
  if (p.kind === "garderobe") { rect(0, 0, W, H, shade(col, 0.8)); rect(W * 0.08, H * 0.08, W * 0.84, H * 0.84, "#80603e"); for (const t of [0.36, 0.64]) long ? line(W * 0.08, H * t, W * 0.92, H * t, "#4a3520", 2) : line(W * t, H * 0.08, W * t, H * 0.92, "#4a3520", 2);
    disc(W / 2, H / 2, Math.min(W, H) * 0.2, "#4a3520"); disc(W / 2, H / 2, Math.min(W, H) * 0.17, "#0c0a08"); return true; }
  if (sh === "trough" && /salting|wort/.test(L) && !/\bdry\b/.test(L)) { rect(0, 0, W, H, shade(col, 0.6)); const b = n * 0.08; rect(b, b, W - 2 * b, H - 2 * b, /wort/.test(L) ? "#5c3410" : "#a58e84"); if (/wort/.test(L)) { g.strokeStyle = shade(col, 1.5); g.lineWidth = b * 0.55; g.strokeRect(b * 0.4, b * 0.4, W - b * 0.8, H - b * 0.8);
      const sh2 = g.createLinearGradient(0, 0, W, H); for (const [at, c] of [[0, "rgba(255,214,150,0)"], [0.3, "rgba(255,214,150,.1)"], [0.42, "rgba(255,226,176,.6)"], [0.5, "rgba(255,214,150,.12)"], [0.62, "rgba(255,220,160,.35)"], [0.7, "rgba(255,214,150,0)"]]) sh2.addColorStop(at, c); g.fillStyle = sh2; g.fillRect(b, b, W - 2 * b, H - 2 * b);   /* (dark amber with the light across it: still liquid) */
      for (let i = 0; i < 26; i++) { const q = r() * r(); disc(b * 1.5 + q * n * 0.4, H - b * 1.5 - r() * r() * n * 0.25, n * (0.012 + 0.018 * r()), "#e2cfa4"); } } if (/salting/.test(L)) for (let i = 0; i < 7; i++) { g.fillStyle = r() > 0.5 ? "#8a4038" : "#a0564a"; g.beginPath(); g.ellipse(b * 2 + r() * (W - 4 * b), b * 2 + r() * (H - 4 * b), n * 0.13, n * 0.08, r() * 3, 0, Math.PI * 2); g.fill(); } return true; }
  if (p.kind === "coop") { /* a little boarded house: its ridge, its boards, a pop hole and hens before it */
    const m = 7, broken = /hanging|rotted|remains/.test(L); for (let i = 0; i < m; i++) long ? rect((W * i) / m, 0, W / m - 2, H, shade(col, 0.75 + 0.15 * (i % 3))) : rect(0, (H * i) / m, W, H / m - 2, shade(col, 0.75 + 0.15 * (i % 3)));
    long ? rect(0, H * 0.44, W, H * 0.12, shade(col, 0.4)) : rect(W * 0.44, 0, W * 0.12, H, shade(col, 0.4)); if (broken) disc(W * 0.7, H * 0.25, n * 0.13, "#1c140c"); else for (const [u, v] of [[0.25, 0.22], [0.7, 0.78]]) { disc(W * u, H * v, n * 0.09, "#e8dcc4"); disc(W * u + n * 0.08, H * v - n * 0.03, n * 0.045, "#b04a30"); }
    return true; }
  if (p.kind === "trapdoor" && (p.entry || p.fallen)) { /* the hatch far up in the vault: its square of light on the floor (the ladder stands in it) */
    rect(0, 0, W, H, "#8a7a5c"); rect(W * 0.12, H * 0.12, W * 0.76, H * 0.76, "#b8a67e"); return true; }
  if (sh === "trough" && p.kind !== "race" && gone(p, extra.dark)) { rect(0, 0, W, H, shade(col, 0.7)); rect(n * 0.12, n * 0.12, W - n * 0.24, H - n * 0.24, "#4e4a43"); line(W * 0.4, 0, W * 0.47, H * 0.55, "#2a2826", n * 0.03); line(W * 0.47, H * 0.55, W * 0.42, H, "#2a2826", n * 0.03);
    for (let i = 0; i < 14; i++) disc(n * 0.2 + r() * (W - n * 0.4), n * 0.2 + r() * (H - n * 0.4), n * 0.05, r() > 0.5 ? "#7a5a2e" : "#5e4a28"); return true; }
  if (sh === "garden" && /kale/.test(L) && !/weed|overgrown/.test(L)) { /* three dug beds with trodden earth between them: big ruffled kale, rows of leeks, onions */
    g.clearRect(0, 0, W, H); const U = long ? W : H, V = long ? H : W, xy = (a, b) => (long ? [a, b] : [b, a]);
    for (let i = 0; i < W * H / (n * n) * 60; i++) disc(r() * W, r() * H, n * (0.04 + 0.07 * r()), shade("#7a6244", 0.85 + 0.3 * r()));
    for (let k = 0; k < 3; k++) { const v0 = V * (k / 3 + 0.03), v1 = V * ((k + 1) / 3 - 0.05), m = (v0 + v1) / 2; for (let i = 0; i < 220; i++) disc(...xy(n * 0.1 + r() * (U - n * 0.2), v0 + r() * (v1 - v0)), n * (0.03 + 0.05 * r()), shade("#4a3522", 0.75 + 0.6 * r()));
      if (k === 0) for (let a = n * 0.28; a < U - n * 0.15; a += n * 0.4) { const [x, y] = xy(a, m); for (const [q, c, e] of [[0.19, "#35552a", 9], [0.14, "#517a3a", 8], [0.08, "#7fa355", 6]]) for (let i = 0; i < e; i++) { const t = (i / e) * 6.28 + q * 20; g.fillStyle = shade(c, 0.9 + 0.2 * r()); g.beginPath(); g.ellipse(x + Math.cos(t) * n * q * 0.65, y + Math.sin(t) * n * q * 0.65, n * q * 0.6, n * q * 0.34, t, 0, 7); g.fill(); } }
      else for (const o of [-0.25, 0.25]) for (let a = n * 0.2; a < U - n * 0.1; a += n * (k === 1 ? 0.17 : 0.2)) { const [x, y] = xy(a, m + o * (v1 - v0)); for (let i = 0; i < 5; i++) { const t = (i / 5) * 6.28 + r(); line(x, y, x + Math.cos(t) * n * 0.1, y + Math.sin(t) * n * 0.1, k === 1 ? "#5f8a5a" : "#7d9a4a", n * 0.025); } disc(x, y, n * 0.025, k === 1 ? "#d9e0c0" : "#b98a4a"); } }
    return true; }
  if (sh === "seat" && /stone bench/.test(L)) { /* one long dressed slab, worn pale along the middle, its two blocks showing at the ends */
    rect(0, 0, W, H, shade(col, 0.5)); const b = n * 0.05; rect(b, b, W - 2 * b, H - 2 * b, shade(col, 1.12)); for (let i = 0; i < 60; i++) disc(b + r() * (W - 2 * b), b + r() * (H - 2 * b), n * 0.012, shade(col, 0.75 + r() * 0.6)); g.globalAlpha = 0.4; long ? rect(W * 0.12, H * 0.3, W * 0.76, H * 0.4, shade(col, 1.5)) : rect(W * 0.3, H * 0.12, W * 0.4, H * 0.76, shade(col, 1.5)); g.globalAlpha = 1; long ? line(W * 0.52, b, W * 0.51, H - b, shade(col, 0.5), n * 0.025) : line(b, H * 0.52, W - b, H * 0.51, shade(col, 0.5), n * 0.025); return true; }
  if (sh === "garden" && /weed|overgrown/.test(L)) { rect(0, 0, W, H, "#5c5236"); const rows = Math.max(2, Math.round((long ? H : W) / (n * 0.6)));
    for (let i = 1; i < rows; i++) { const o = i * (long ? H : W) / rows; long ? line(0, o, W, o, "#4a4029", n * 0.08) : line(o, 0, o, H, "#4a4029", n * 0.08); }
    for (let i = 0; i < W * H / (n * n) * 7; i++) tuft(r() * W, r() * H, 0.24, ["#5f7038", "#74834a", "#8a8a50", "#4c5a2e"]); return true; }
  if (sh === "stall" && gone(p)) { rect(0, 0, W, H, "#6a5a42"); for (let i = 0; i < 40; i++) { const x = r() * W, y = r() * H, a = r() * Math.PI; line(x, y, x + Math.cos(a) * n * 0.22, y + Math.sin(a) * n * 0.22, r() > 0.5 ? "#3a2e1c" : "#7d6a40", n * 0.025); } return true; }
  if (p.kind === "trapdoor" && !p.entry && !p.fallen) { rect(0, 0, W, H, "#5a3c22"); for (let i = 0; i <= 4; i++) line((W * i) / 4, 0, (W * i) / 4, H, "#2e1d0f", n * 0.03); for (const y of [0.22, 0.78]) rect(0, H * y - n * 0.05, W, n * 0.1, "#2c2c2e");
    g.strokeStyle = "#8a8a8e"; g.lineWidth = n * 0.045; g.beginPath(); g.arc(W / 2, H / 2, n * 0.1, 0, Math.PI * 2); g.stroke(); return true; }
  if (sh === "straw" && p.kind === "pallet") { const old = /rotted/.test(L), hd = long ? "w" : "n"; void hd;
    rect(0, 0, W, H, old ? "#6e6242" : "#c4ab68"); for (let i = 0; i < 90; i++) { const x = r() * W, y = r() * H, a = r() * Math.PI; line(x, y, x + Math.cos(a) * n * 0.2, y + Math.sin(a) * n * 0.2, old ? (r() > 0.5 ? "#4a4028" : "#857648") : (r() > 0.5 ? "#a58a48" : "#dcc887"), n * 0.02); }
    if (old) { for (let i = 0; i < 5; i++) disc(r() * W, r() * H, n * (0.06 + r() * 0.1), "#4c4a34"); return true; }
    /* (0.10.0: a flat brown block for a blanket came back as a pit. A sacking tick stuffed with straw, a pillow, a light grey wool blanket pulled
       up crooked over the rest, its folds and its turned-back edge) */
    const u = long ? W : H, v = long ? H : W, xy = (a, b) => (long ? [a, b] : [b, a]), shape = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach((q, i) => (i ? g.lineTo(...xy(...q)) : g.moveTo(...xy(...q)))); g.closePath(); g.fill(); };
    shape([[n * 0.07, v * 0.08], [u - n * 0.06, v * 0.05], [u - n * 0.05, v * 0.95], [n * 0.06, v * 0.93]], "#cdbb8e"); shape([[n * 0.1, v * 0.13], [u - n * 0.1, v * 0.1], [u - n * 0.1, v * 0.88], [n * 0.1, v * 0.87]], "#d9caa2");
    shape([[n * 0.13, v * 0.17], [n * 0.42, v * 0.15], [n * 0.44, v * 0.83], [n * 0.12, v * 0.84]], "#a89c80"); shape([[n * 0.15, v * 0.2], [n * 0.4, v * 0.18], [n * 0.41, v * 0.79], [n * 0.15, v * 0.8]], "#efe7d2");
    const curve = (a, b, c, e, m, cl, wd) => { g.strokeStyle = cl; g.lineWidth = wd; g.lineCap = "round"; g.beginPath(); g.moveTo(...xy(u * a, v * b)); g.quadraticCurveTo(...xy(u * (a + c) / 2 + n * m, v * (b + e) / 2), ...xy(u * c, v * e)); g.stroke(); };
    /* (Fable, second look: grey with straight ridges read as a cracked slate. Undyed russet wool, its edge sagging, soft bent folds, a corner turned back) */
    const wool = (o, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(...xy(u * 0.36, v * 0.04 + o)); g.quadraticCurveTo(...xy(u * 0.68, v * 0.13 + o), ...xy(u * 0.955, v * 0.07 + o)); g.quadraticCurveTo(...xy(u * 0.985, v * 0.5 + o), ...xy(u * 0.94, v * 0.94 + o * 0.5)); g.quadraticCurveTo(...xy(u * 0.66, v * 0.85 + o), ...xy(u * 0.42, v * 0.92 + o * 0.5)); g.quadraticCurveTo(...xy(u * 0.44, v * 0.45), ...xy(u * 0.36, v * 0.04 + o)); g.fill(); };
    wool(n * 0.03, "#5c3a2c"); wool(0, "#a9735a");
    for (const [a, b, c, e, m] of [[0.52, 0.14, 0.6, 0.8, 0.12], [0.7, 0.16, 0.64, 0.62, -0.1], [0.82, 0.3, 0.86, 0.84, 0.11]]) { curve(a, b, c, e, m, "rgba(92,54,40,.16)", n * 0.16); curve(a, b, c, e, m, "rgba(92,54,40,.2)", n * 0.08); curve(a + 0.05, b, c + 0.05, e, m, "rgba(222,176,150,.2)", n * 0.09); }
    shape([[u * 0.36, v * 0.04], [u * 0.52, v * 0.09], [u * 0.41, v * 0.42]], "#cfa588"); curve(0.52, 0.09, 0.41, 0.42, 0.02, "rgba(70,40,30,.5)", n * 0.03);
    return true; }
  if (sh === "spiral" && p.fallen) { /* the stump of a fallen stair: its lowest treads, the rest a heap of broken wedges */
    rect(0, 0, W, H, shade(col, 0.42)); const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.48, a0 = { e: 0, s: Math.PI / 2, w: Math.PI, n: -Math.PI / 2 }[p.face ?? "s"] + 0.2;
    for (let i = 0; i < 4; i++) { const a = a0 + i * 0.5; g.fillStyle = shade(col, 0.55 + i * 0.12); g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R, a, a + 0.5); g.closePath(); g.fill(); line(cx, cy, cx + Math.cos(a) * R, cy + Math.sin(a) * R, shade(col, 0.15), n * 0.04); }
    for (let i = 0; i < 26; i++) { const a = a0 + 2.2 + r() * 3.7, q = R * (0.2 + r() * 0.8), x = cx + Math.cos(a) * q, y = cy + Math.sin(a) * q, l = n * (0.1 + r() * 0.16), b = r() * 6; g.fillStyle = shade(col, 0.55 + r() * 0.6); g.beginPath(); g.moveTo(x + Math.cos(b) * l, y + Math.sin(b) * l); g.lineTo(x + Math.cos(b + 1.9) * l, y + Math.sin(b + 1.9) * l); g.lineTo(x + Math.cos(b + 3) * l * 0.8, y + Math.sin(b + 3) * l * 0.8); g.lineTo(x + Math.cos(b + 4.6) * l, y + Math.sin(b + 4.6) * l); g.closePath(); g.fill(); }
    disc(cx, cy, R * 0.15, shade(col, 0.8)); return true; }
  if (sh === "weeds") { g.clearRect(0, 0, W, H); for (let i = 0; i < W * H / (n * n) * 9; i++) { const a = r() * Math.PI * 2, q = Math.sqrt(r()) * 0.4; tuft(W / 2 + Math.cos(a) * q * W, H / 2 + Math.sin(a) * q * H, 0.2, ["#56692f", "#6b7d3e", "#48582a", "#82884a"]); } return true; }
  /* 0.20.0 (Rhea, 2026-12-24): hay spilling from a stall: a ragged fan, thick at the stall's edge, single stalks at its far one, over a soft shadow of trodden bits */
  if (sh === "spill") { g.clearRect(0, 0, W, H); const F = p.face ?? "s", at = (u, v) => ({ s: [u * W, v * H], n: [u * W, (1 - v) * H], e: [v * W, u * H], w: [(1 - v) * W, u * H] })[F], a0 = (W * H) / (n * n), lean = (r() - 0.5) * 0.5, reach = Array.from({ length: 7 }, () => 0.45 + 0.55 * r());
    const edge = u => { const q = Math.max(0, Math.min(5.999, u * 6)), i = Math.floor(q), t = q - i; return (reach[i] * (1 - t) + reach[i + 1] * t) * Math.min(1, 0.35 + 3.2 * Math.min(u, 1 - u)); };
    for (let i = 0; i < 500 * a0 + 60; i++) { const u = Math.min(0.97, Math.max(0.03, 0.5 + (r() - 0.5) * 0.98)), v = (/stall/.test(L) ? 0 : 0.1) + (/stall/.test(L) ? 1 : 0.9) * Math.pow(r(), 1.5) * edge(u), wide = /stall/.test(L) ? 1 : Math.min(1, 1.9 * v) /* from a round stack: no straight edge where it begins */, [x, y] = at(Math.min(0.98, Math.max(0.02, 0.5 + (u - 0.5) * wide + lean * v * 0.4)), v), t = r() * Math.PI * 2, l = n * (0.05 + 0.09 * r()), c = shade(i % 9 === 0 ? "#8c9a4e" : col, 0.62 + 0.66 * r());
      line(x - Math.cos(t) * l, y - Math.sin(t) * l, x + Math.cos(t) * l, y + Math.sin(t) * l, c, n * (0.022 + 0.02 * r())); }
    return true; }
  /* and what was dropped or leant along the wall: each on its own clear ground */
  if (sh === "clutter") { g.clearRect(0, 0, W, H); const U = long ? W : H, V = long ? H : W, xy = (a, b) => (long ? [a, b] : [b, a]), ln = (a, b, c, d, C, w) => line(...xy(a, b), ...xy(c, d), C, w), m = Math.min(W, H);
    if (/fork|broom/.test(L)) { const h = V / 2; ln(n * 0.06, h + n * 0.04, U - n * 0.4, h + n * 0.04, "#2a1c10", n * 0.07); ln(n * 0.06, h, U - n * 0.4, h, "#a07c4c", n * 0.06);
      if (/fork/.test(L)) { ln(U - n * 0.4, h - n * 0.1, U - n * 0.4, h + n * 0.1, "#5a5d62", n * 0.05); for (const q of [-0.1, 0, 0.1]) ln(U - n * 0.4, h + q * n, U - n * 0.05, h + q * n * 0.9, "#8b8f95", n * 0.035); }
      else for (let i = 0; i < 26; i++) { const q = (i / 25 - 0.5) * 0.26 * n; ln(U - n * 0.42, h + q * 0.35, U - n * 0.05 - r() * n * 0.05, h + q, i % 2 ? "#b8944e" : "#8d6c36", n * 0.024); } }
    else if (/rope/.test(L)) { /* (36 free drafts, 2026-12-24: neat rings came back as a clay pot in 9 of 12: loose loops thrown one over the other, the floor seen through them, an end trailing off) */
      const loop = (x, y, a, b, t) => { for (const [c, w] of [["rgba(20,12,6,.45)", 0.1], ["#7d6238", 0.07], ["#c9ab72", 0.032]]) { g.strokeStyle = c; g.lineWidth = n * w; g.beginPath(); g.ellipse(x, y, a, b, t, 0, 7); g.stroke(); } };
      const q = 0.6 + r() * 0.8, [cx, cy] = [W * 0.44, H * 0.45]; for (const [dx, dy, a, b, t] of [[-0.05, -0.03, 0.36, 0.25, q], [0.07, 0.05, 0.35, 0.22, q + 0.9], [0.02, -0.04, 0.33, 0.27, q + 2]]) loop(cx + dx * m, cy + dy * m, a * m, b * m, t);
      for (const [c, w] of [["#7d6238", 0.07], ["#c9ab72", 0.032]]) { g.strokeStyle = c; g.lineWidth = n * w; g.lineCap = "round"; g.beginPath(); g.moveTo(cx + m * 0.2, cy + m * 0.22); g.quadraticCurveTo(W * 0.62, H * 0.98, W * 0.8, H * 0.82); g.quadraticCurveTo(W * 0.93, H * 0.7, W * 0.96, H * 0.92); g.stroke(); } }
    else if (/bucket/.test(L)) { g.fillStyle = "#7a5632"; g.beginPath(); g.moveTo(...xy(U * 0.12, V * 0.24)); g.lineTo(...xy(U * 0.72, V * 0.1)); g.lineTo(...xy(U * 0.72, V * 0.9)); g.lineTo(...xy(U * 0.12, V * 0.76)); g.closePath(); g.fill(); for (const q of [0.24, 0.56]) ln(U * q, V * 0.18, U * q, V * 0.82, "#3f3f42", n * 0.035);
      g.fillStyle = "#2c1e12"; g.beginPath(); g.ellipse(...xy(U * 0.72, V * 0.5), long ? U * 0.12 : V * 0.4, long ? V * 0.4 : U * 0.12, 0, 0, 7); g.fill(); g.strokeStyle = "#a27a4a"; g.lineWidth = n * 0.03; g.stroke(); }
    else if (/spade/.test(L)) { const h = V / 2; ln(n * 0.06, h + n * 0.04, U - n * 0.3, h + n * 0.04, "#2a1c10", n * 0.07); ln(n * 0.06, h, U - n * 0.3, h, "#a07c4c", n * 0.06); ln(U - n * 0.32, h, U - n * 0.05, h, "#7f8389", n * 0.2); ln(U - n * 0.3, h, U - n * 0.12, h, "#5a5d62", n * 0.03); }
    else if (/boots|slipper/.test(L)) for (const [u, v, t] of [[0.32, 0.45, -0.15], [0.68, 0.55, 0.3 + 0.5 * r()]]) { const [x, y] = xy(U * u, V * v); g.save(); g.translate(x, y); g.rotate(t); for (const [k, c] of [[1.18, "#1d130b"], [1, /slipper/.test(L) ? "#8a4f4a" : "#5b3d24"]]) { g.fillStyle = c; g.beginPath(); g.ellipse(0, n * 0.06, n * 0.1 * k, n * 0.17 * k, 0, 0, 7); g.ellipse(0, -n * 0.11, n * 0.085 * k, n * 0.1 * k, 0, 0, 7); g.fill(); } g.fillStyle = "#22160d"; g.beginPath(); g.ellipse(0, -n * 0.11, n * 0.05, n * 0.062, 0, 0, 7); g.fill(); g.restore(); }
    else if (/kindling|logs|arrows|tongs/.test(L)) { const many = /tongs/.test(L) ? 2 : /arrows/.test(L) ? 5 : 8; for (let i = 0; i < many; i++) { const t = /tongs/.test(L) ? (i ? 0.1 : -0.1) : (r() - 0.5) * 1.1, u = U * (/tongs/.test(L) ? 0.5 : 0.35 + 0.3 * r()), v = V * (/tongs/.test(L) ? 0.5 : 0.25 + 0.5 * r()), l = Math.min(U * 0.32, n * 0.3), c = /tongs/.test(L) ? "#5a5d62" : /arrows/.test(L) ? "#b99a63" : shade("#a27a4a", 0.8 + 0.5 * r()), wd = n * (/kindling/.test(L) ? 0.055 : /logs/.test(L) ? 0.11 : 0.03), a = [u - Math.cos(t) * l, v - Math.sin(t) * l * 0.6], b = [u + Math.cos(t) * l, v + Math.sin(t) * l * 0.6];
      ln(a[0], a[1] + n * 0.025, b[0], b[1] + n * 0.025, "#23170d", wd * 1.3); ln(...a, ...b, c, wd); if (/arrows/.test(L)) { ln(...a, a[0] + n * 0.08, a[1] + (b[1] - a[1]) * n * 0.08 / Math.max(1, b[0] - a[0]), "#e8e2d0", n * 0.07); ln(b[0] - n * 0.04, b[1], ...b, "#777b80", n * 0.055); } } }
    else if (/papers|open book/.test(L)) { const list = /book/.test(L) ? [[0.5, 0.5, 0.2]] : [[0.3, 0.4, -0.3], [0.55, 0.6, 0.35], [0.74, 0.36, 0.9]]; for (const [u, v, t] of list) { const [x, y] = xy(U * u, V * v), w = n * (/book/.test(L) ? 0.34 : 0.2), h = n * 0.25; g.save(); g.translate(x, y); g.rotate(t); g.fillStyle = "#3b2a1a"; g.fillRect(-w / 2 - 2, -h / 2 - 2, w + 5, h + 5); g.fillStyle = "#e9dfc4"; g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = "#8b7d62"; for (let i = 1; i < 6; i++) g.fillRect(-w * 0.4, -h / 2 + (h * i) / 6, w * 0.8, Math.max(1, n * 0.012)); if (/book/.test(L)) { g.fillStyle = "#6b4a2b"; g.fillRect(-n * 0.012, -h / 2, n * 0.024, h); } g.restore(); } }
    else if (/dead leaves|cinders|coal|flour|meal|grain|straw|hay strewn|shavings|snips|scraps of iron|horseshoes|onions|bones|petals|flowers|wax|straps|wool|twine|basket/.test(L)) {
      /* what is strewn: thick in the middle, thin at its edge, each bit in its own shape */
      const T = [[/dead leaves/, ["#5e4326", "#7a5328", "#4a3520", "#5a5630"], 0.12, "leaf", 60], [/cinders|coal/, ["#17161a", "#2a272b", "#3f3a3c"], 0.05, "dot", 150], [/flour|\bmeal\b/, ["#efe8d8", "#e2d8c2", "#d6c9ae"], 0.05, "dot", 220], [/grain/, ["#c9a55a", "#dcbf78", "#a5813f"], 0.03, "dot", 260], [/straw|hay/, ["#d3b566", "#b99a50", "#e0c988"], 0.13, "stalk", 90],
        [/shavings/, ["#d9b27a", "#c2955a", "#e8cb99"], 0.06, "curl", 60], [/snips/, ["#8c3b3b", "#3f5a7c", "#c9b27a", "#5b7a4a"], 0.07, "patch", 26], [/scraps of iron/, ["#54575c", "#7b7f86", "#6a4632"], 0.09, "stalk", 22], [/horseshoes/, ["#4a4d52", "#6b6f75"], 0.09, "shoe", 7],
        [/onions/, ["#b98644", "#7d9a4e", "#94b064"], 0.09, "ball", 9], [/bones/, ["#e6dcc3", "#cfc3a4"], 0.13, "stalk", 6], [/petals|flowers/, ["#b0667a", "#d6a0a8", "#7a8a4e"], 0.045, "dot", 34], [/wax/, ["#e9dfc0", "#d9cba2"], 0.05, "dot", 20], [/straps/, ["#5b3d24", "#7a5636"], 0.14, "stalk", 6], [/wool|twine|basket/, ["#a24d43", "#5b6f94", "#d2bd8c"], 0.1, "ball", 4]].find(q => q[0].test(L));
      if (/wool|basket/.test(L)) { const [x, y] = xy(U * 0.32, V * 0.5); for (const [k, c] of [[0.23, "#3a2614"], [0.2, "#9a7443"], [0.13, "#4a321c"]]) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, n * k, n * k * 0.85, 0.4, 0, 7); g.fill(); } }
      /* (a spill of dust or meal is a smear with grains round it, not confetti) */
      if (/cinders|coal|flour|\bmeal\b/.test(L)) for (const [k, a] of [[0.4, 0.16], [0.28, 0.3], [0.16, 0.4]]) { g.globalAlpha = a; g.fillStyle = T[1][0]; g.beginPath(); for (let i = 0; i <= 14; i++) { const b = (i / 14) * 6.283, d = k * (0.85 + 0.25 * r()); g[i ? "lineTo" : "moveTo"](W * (0.5 + Math.cos(b) * d), H * (0.5 + Math.sin(b) * d)); } g.closePath(); g.fill(); g.globalAlpha = 1; }
      const count = Math.round(T[4] * Math.max(0.35, (W * H) / (n * n)));
      for (let i = 0; i < count; i++) { const b = r() * 6.283, d = Math.pow(r(), T[4] > 40 ? 0.75 : 0.55) * 0.43, x = W * (/wool|basket/.test(L) && long ? 0.68 + Math.cos(b) * d * 0.45 : 0.5 + Math.cos(b) * d), y = H * (0.5 + Math.sin(b) * d), c = T[1][i % T[1].length], s = n * T[2] * (0.6 + 0.6 * r()), t = r() * 6.283;
        if (T[3] === "leaf") { g.save(); g.translate(x, y); g.rotate(t); g.fillStyle = "rgba(24,16,8,.45)"; g.beginPath(); g.ellipse(n * 0.012, n * 0.016, s * 0.62, s * 0.36, 0, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.ellipse(0, 0, s * 0.6, s * 0.33, 0, 0, 7); g.fill(); g.fillStyle = shade(c, 1.4); g.fillRect(-s * 0.5, -n * 0.005, s, n * 0.01); g.restore(); } else if (T[3] === "dot") { g.fillStyle = c; g.beginPath(); g.arc(x, y, s * 0.5, 0, 7); g.fill(); } else if (T[3] === "stalk") { line(x - Math.cos(t) * s, y - Math.sin(t) * s, x + Math.cos(t) * s, y + Math.sin(t) * s, shade(c, 0.5), n * 0.05); line(x - Math.cos(t) * s, y - Math.sin(t) * s, x + Math.cos(t) * s, y + Math.sin(t) * s, c, n * (T[4] > 60 ? 0.022 : 0.036)); }
        else if (T[3] === "curl" || T[3] === "shoe") { g.strokeStyle = c; g.lineWidth = n * (T[3] === "shoe" ? 0.045 : 0.022); g.beginPath(); g.arc(x, y, s * 0.8, t, t + 4.3); g.stroke(); } else if (T[3] === "patch") { g.save(); g.translate(x, y); g.rotate(t); g.fillStyle = c; g.fillRect(-s / 2, -s / 3, s, s * 0.66); g.restore(); }
        else { g.fillStyle = shade(c, 0.45); g.beginPath(); g.arc(x + n * 0.015, y + n * 0.02, s, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, s, 0, 7); g.fill(); g.fillStyle = shade(c, 1.35); g.beginPath(); g.arc(x - s * 0.3, y - s * 0.3, s * 0.35, 0, 7); g.fill(); } } }
    else if (/pack\b/.test(L)) { const [x, y] = xy(U * 0.45, V * 0.5), q = m * 0.36; for (const [k, c] of [[1.12, "#24180d"], [1, "#7c5a36"], [0.62, "#8f6b43"]]) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, q * k * 1.1, q * k * 0.9, 0.3, 0, 7); g.fill(); } line(x - q * 0.7, y - q * 0.5, x + q * 0.7, y + q * 0.5, "#3f2a16", n * 0.04); line(x - q * 0.7, y + q * 0.4, x + q * 0.6, y - q * 0.6, "#3f2a16", n * 0.04); }
    else if (/blanket/.test(L)) { /* 0.21.0 (Fable review 113, eight places: a flat red box with cream stripes read as a crate): a heap of thrown-down wool, its edge waved, its folds dark and light, one corner turned over; the dog's with a bone on it */
      const c = /dog/.test(L) ? "#8a7a60" : /horse/.test(L) ? "#7d5a44" : "#6f7466", cx = U * 0.5, cy = V * 0.52, a0 = U * 0.46, b0 = V * 0.44, ph = r() * 6, rim = k => { g.beginPath(); for (let i = 0; i <= 36; i++) { const t = i / 36 * 6.283, d = k * (0.86 + 0.09 * Math.sin(t * 3 + ph) + 0.05 * Math.sin(t * 7 + ph * 2)), s = Math.pow(Math.abs(Math.cos(t)), 0.7) * Math.sign(Math.cos(t)), q = Math.pow(Math.abs(Math.sin(t)), 0.7) * Math.sign(Math.sin(t)); g[i ? "lineTo" : "moveTo"](...xy(cx + s * a0 * d, cy + q * b0 * d)); } g.closePath(); };
      rim(1); g.fillStyle = shade(c, 0.45); g.fill(); rim(0.94); g.fillStyle = c; g.fill(); g.save(); g.clip();
      for (const [u, v, u1, v1, bow] of [[0.1, 0.3, 0.75, 0.2, 0.18], [0.15, 0.62, 0.9, 0.5, -0.16], [0.35, 0.95, 0.6, 0.35, 0.12], [0.55, 0.85, 0.95, 0.7, -0.1]]) for (const [o, col2, w] of [[0.035, shade(c, 0.55), 0.06], [0, shade(c, 1.35), 0.035]]) { g.strokeStyle = col2; g.lineWidth = n * w; g.lineCap = "round"; g.beginPath(); g.moveTo(...xy(U * u, V * v + n * o)); g.quadraticCurveTo(...xy(U * (u + u1) / 2, V * ((v + v1) / 2 + bow) + n * o), ...xy(U * u1, V * v1 + n * o)); g.stroke(); }
      g.restore(); g.fillStyle = shade(c, 1.28); g.strokeStyle = shade(c, 0.5); g.lineWidth = n * 0.02; g.beginPath(); g.moveTo(...xy(U * 0.72, V * 0.16)); g.quadraticCurveTo(...xy(U * 0.84, V * 0.3), ...xy(U * 0.9, V * 0.4)); g.quadraticCurveTo(...xy(U * 0.72, V * 0.42), ...xy(U * 0.62, V * 0.26)); g.closePath(); g.fill(); g.stroke();
      if (/bone/.test(L)) { const h = V * 0.58, q = n * 0.13; ln(U * 0.42 - q, h + n * 0.02, U * 0.42 + q, h - n * 0.03, "#2a2016", n * 0.1); ln(U * 0.42 - q, h, U * 0.42 + q, h - n * 0.05, "#efe7d2", n * 0.055); for (const [s, v] of [[-1, 0], [1, -n * 0.05]]) for (const e of [-1, 1]) { g.fillStyle = "#efe7d2"; g.beginPath(); g.arc(...xy(U * 0.42 + s * q, h + v + e * n * 0.035), n * 0.045, 0, 7); g.fill(); } } }
    else if (/chair lying/.test(L)) { /* on its side: the seat's edge, its back flat on the floor, two legs in the air, one snapped */
      ln(U * 0.2, V * 0.3, U * 0.2, V * 0.86, "#1f150c", n * 0.13); ln(U * 0.2, V * 0.3, U * 0.2, V * 0.86, "#7a5a3a", n * 0.09); for (const v of [0.3, 0.86]) { ln(U * 0.2, V * v, U * 0.9, V * v, "#1f150c", n * 0.1); ln(U * 0.2, V * v, U * (v > 0.5 ? 0.62 : 0.9), V * v, "#8a6844", n * 0.065); } for (const u of [0.36, 0.52]) ln(U * u, V * 0.3, U * u, V * 0.86, "#6b4c2e", n * 0.045); ln(U * 0.2, V * 0.36, U * 0.05, V * 0.14, "#6b4c2e", n * 0.06); ln(U * 0.72, V * 0.7, U * 0.9, V * 0.58, "#8a6844", n * 0.06); }
    else if (/plaster|crock|boards fallen/.test(L)) { /* what fell and nobody swept: pale lumps with split laths, shards of a pot, splintered boards */
      const pot = /crock/.test(L), wood = /boards/.test(L); if (!pot && !wood) for (let i = 0; i < 70; i++) { const t = r() * 6.283, d = Math.sqrt(r()) * 0.46; disc(...xy(U * (0.5 + Math.cos(t) * d), V * (0.5 + Math.sin(t) * d)), n * 0.02, "rgba(214,206,188,.7)"); }
      for (let i = 0; i < (pot ? 11 : wood ? 5 : 15); i++) { const t = r() * 6.283, d = Math.sqrt(r()) * (wood ? 0.18 : 0.36), x = U * (0.5 + Math.cos(t) * d), y = V * (0.5 + Math.sin(t) * d), a = r() * 6.283, [px, py] = xy(x, y);
        if (wood || (!pot && i > 11)) { const l = wood ? Math.min(U, V * 1.6) * (0.25 + 0.14 * r()) : n * 0.14, s = wood ? 0.7 * (r() - 0.5) : a; for (const [w, k] of [[wood ? 0.13 : 0.05, "#1f170f"], [wood ? 0.095 : 0.03, wood ? "#85796a" : "#8d7a5a"]]) ln(x - Math.cos(s) * l, y - Math.sin(s) * l, x + Math.cos(s) * l, y + Math.sin(s) * l, k, n * w); continue; }
        const q = n * (pot ? 0.055 + 0.06 * r() : 0.05 + 0.09 * r() * r()); g.save(); g.translate(px, py); g.rotate(a); for (const [k, f] of [[1.25, "rgba(30,24,16,.75)"], [1, pot ? ["#a8623c", "#8d4e2e", "#c07a50"][i % 3] : ["#d9d2c0", "#c6bda8", "#e6e0d0"][i % 3]]]) { g.fillStyle = f; g.beginPath(); g.moveTo(-q * k, -q * 0.5 * k); g.lineTo(q * 0.4 * k, -q * 0.8 * k); g.lineTo(q * k, q * 0.3 * k); g.lineTo(-q * 0.2 * k, q * 0.8 * k); g.closePath(); g.fill(); } g.restore(); } }
    else { const soft = !/sacks?\b/.test(L) && ({ shirt: "#cfc5ae", cloak: "#4d5a45", shawl: "#7d4a55", stocking: "#8a8f9a", mending: "#8d8a78", rag: "#6d6455", cloth: "#b7ab90" }[/shirt|cloak|shawl|stocking|mending|rag|cloth/.exec(L)?.[0]] ?? "#a3977c"); for (const [a, b, w, h, c] of soft ? [[0.1, 0.16, 0.6, 0.66, soft], [0.4, 0.3, 0.5, 0.5, shade(soft, 1.12)]] : [[0.05, 0.2, 0.55, 0.7, "#9c8458"], [0.38, 0.06, 0.55, 0.62, "#b39a68"], [0.3, 0.42, 0.5, 0.5, "#a68d5e"]]) { g.fillStyle = c; g.beginPath(); const X = a * U, Y = b * V, A = w * U, B = h * V, k = () => (r() - 0.5) * n * 0.12;
        g.moveTo(...xy(X + k(), Y + k())); g.quadraticCurveTo(...xy(X + A / 2, Y + k()), ...xy(X + A + k(), Y + k())); g.quadraticCurveTo(...xy(X + A + k(), Y + B / 2), ...xy(X + A + k(), Y + B + k())); g.quadraticCurveTo(...xy(X + A / 2, Y + B + k()), ...xy(X + k(), Y + B + k())); g.closePath(); g.fill(); g.strokeStyle = shade(c, 0.6); g.lineWidth = n * 0.02; g.stroke();
        ln(X + A * 0.2, Y + B * 0.3, X + A * 0.7, Y + B * 0.6, shade(c, 0.75), n * 0.025); } }
    return true; }
  if (sh === "rubble") { g.clearRect(0, 0, W, H);
    /* broken stones of every size, a few big ones and many small; a spread by a fallen wall thick and big at its foot (away from p.face), thin and
       small at its far edge; a heap thickest in its middle, with beams across it where its words have them */
    const spread = p.kind === "scree" && p.face, area = (W * H) / (n * n), m = Math.round(Math.max(1, area) * (spread ? 13 : 24)), list = [];
    for (let i = 0; i < m; i++) { const q = r(), k = spread ? 0.045 + 0.17 * Math.pow(r(), 3) * (1.15 - q) + 0.03 * r() : 0.05 + 0.17 * Math.pow(r(), 2.4), a = n * k; let x, y;
      if (spread) { const v = Math.pow(q, 1.6), u = 0.5 + (r() - 0.5) * (1 - 0.45 * v * r()); [x, y] = { n: [u, 1 - v], s: [u, v], e: [v, u], w: [1 - v, u] }[p.face]; } else { const b = r() * Math.PI * 2, d = Math.sqrt(r()) * 0.5; x = 0.5 + Math.cos(b) * d; y = 0.5 + Math.sin(b) * d; }
      list.push([Math.max(a * 1.3, Math.min(W - a * 1.3, x * W)), Math.max(a * 1.3, Math.min(H - a * 1.3, y * H)), a]); }
    if (!spread) { g.fillStyle = "rgba(70,62,50,.55)"; g.beginPath(); g.ellipse(W / 2, H / 2, W * 0.42, H * 0.4, 0, 0, 7); g.fill(); }
    if (/beams/.test(L)) for (let i = 0; i < 2; i++) { const a = (long ? 0 : Math.PI / 2) + (r() - 0.5) * 0.9, l = Math.max(W, H) * 0.36, x = W * (0.42 + 0.16 * r()), y = H * (0.42 + 0.16 * r()); line(x - Math.cos(a) * l, y - Math.sin(a) * l * 0.8, x + Math.cos(a) * l, y + Math.sin(a) * l * 0.8, "#1f1710", n * 0.17); line(x - Math.cos(a) * l, y - Math.sin(a) * l * 0.8, x + Math.cos(a) * l, y + Math.sin(a) * l * 0.8, "#62503a", n * 0.12); }
    list.sort((a, b) => a[2] - b[2]);
    for (const [x, y, a] of list) { const s = 5 + Math.floor(r() * 3), t = r() * 7, pts = Array.from({ length: s }, (_, i) => { const b = t + ((i + 0.6 * r()) / s) * Math.PI * 2, d = a * (0.75 + 0.45 * r()); return [Math.cos(b) * d * 1.12, Math.sin(b) * d * 0.88]; }), c = shade(col, 0.72 + r() * 0.62);
      for (const [o, f] of [[a * 0.16 + 1.5, "#35302a"], [0, c]]) { g.fillStyle = f; g.beginPath(); pts.forEach(([u, v], i) => i ? g.lineTo(x + u + o, y + v + o) : g.moveTo(x + u + o, y + v + o)); g.closePath(); g.fill(); }
      if (a > n * 0.11) { g.fillStyle = shade(c, 1.22); g.beginPath(); pts.forEach(([u, v], i) => i ? g.lineTo(x + u * 0.6 - a * 0.1, y + v * 0.6 - a * 0.12) : g.moveTo(x + u * 0.6 - a * 0.1, y + v * 0.6 - a * 0.12)); g.closePath(); g.fill(); } }
    /* a ruin's fallen floors: two great timbers lying over the heap, their ends broken */
    if (/great broken beams/.test(L)) for (const [u, v, t] of [[0.42, 0.4, 0.22], [0.6, 0.62, -0.38]]) { const a = (long ? 0 : Math.PI / 2) + t + (r() - 0.5) * 0.2, l = Math.max(W, H) * 0.33, x = W * u, y = H * v, dx = Math.cos(a) * l, dy = Math.sin(a) * l * (long ? 0.8 : 1); line(x - dx + n * 0.03, y - dy + n * 0.04, x + dx + n * 0.03, y + dy + n * 0.04, "#1a130c", n * 0.24); line(x - dx, y - dy, x + dx, y + dy, "#6b5036", n * 0.18); line(x - dx, y - dy, x + dx * 0.9, y + dy * 0.9, "#4c3724", n * 0.03); }
    return true; }
  if (p.kind === "cart") { /* a farm cart from above: its boarded bed between raves, a wheel standing at each side, two shafts out before it */
    g.save(); if (!long) g.transform(0, 1, 1, 0, 0, 0); const U = long ? W : H, V = long ? H : W; g.clearRect(0, 0, U, V);
    rect(U * 0.27, V * 0.06, n * 0.07, V * 0.88, "#2e2115");
    for (const v of [0.02, 0.98 - (n * 0.11) / V]) { rect(U * 0.27 - n * 0.36, V * v, n * 0.79, n * 0.11, "#241a11"); rect(U * 0.27 - n * 0.33, V * v + n * 0.025, n * 0.73, n * 0.06, "#6d5138"); rect(U * 0.27 - n * 0.01, V * v - n * 0.01, n * 0.09, n * 0.13, "#17110b"); }
    for (const v of [0.31, 0.69]) { line(U * 0.5, V * v, U * 0.985, V * (v < 0.5 ? v + 0.05 : v - 0.05), "#2e2013", n * 0.12); line(U * 0.5, V * v, U * 0.98, V * (v < 0.5 ? v + 0.05 : v - 0.05), "#94704a", n * 0.075); }
    rect(U * 0.02, V * 0.17, U * 0.58, V * 0.66, "#2e2013"); const m = 6; for (let i = 0; i < m; i++) rect(U * 0.02 + n * 0.05, V * 0.17 + n * 0.05 + (V * 0.66 - n * 0.1) * i / m, U * 0.58 - n * 0.1, (V * 0.66 - n * 0.1) / m - n * 0.018, shade(col, [1, 1.18, 0.9, 1.1, 0.95, 1.15][i]));
    for (const v of [0.17, 0.83 - (n * 0.08) / V]) rect(U * 0.02, V * v, U * 0.58, n * 0.08, "#4d3521"); for (const u of [0.02, 0.6 - (n * 0.08) / U]) rect(U * u, V * 0.17, n * 0.08, V * 0.66, "#4d3521");
    g.restore(); return true; }
  if (sh === "woodpile") { /* split logs laid across the stack, end to end; an old heap has slumped, its logs every way and mossed */
    const old = /rotted/.test(L), w = n * 0.13, U = long ? W : H, V = long ? H : W; if (old) g.clearRect(0, 0, W, H); else rect(0, 0, W, H, "#2c1f14"); g.save(); if (!long) g.transform(0, 1, 1, 0, 0, 0);
    if (old) { g.fillStyle = "#33291b"; g.beginPath(); g.ellipse(U / 2, V / 2, U * 0.44, V * 0.4, 0, 0, 7); g.fill();
      for (let i = 0; i < U * V / (n * n) * 26; i++) { const b = r() * 7, d = Math.sqrt(r()) * 0.4, l = n * (0.26 + 0.14 * r()), t = w * (0.8 + 0.3 * r()), c = ["#5c4a36", "#4e4232", "#6d5b44", "#55603a", "#7a6850"][Math.floor(r() * 5)];
        g.save(); g.translate(U / 2 + Math.cos(b) * d * U, V / 2 + Math.sin(b) * d * V * 0.85); g.rotate((r() - 0.5) * 1.7); rect(-t * 0.6, -l / 2, t * 1.2, l, "#1f1810"); rect(-t * 0.45, -l / 2 + 2, t * 0.9, l - 4, c); g.restore(); }
      g.restore(); return true; }
    const rows = Math.max(1, Math.round(V / (n * 0.45)));
    for (let j = 0; j < rows; j++) for (let u = 0; u < U - w * 0.6; u += w) { const l = (V / rows) * (0.9 + 0.08 * r()), a = (r() - 0.5) * 0.06, c = ["#a07a4e", "#8a6540", "#b58d5c", "#7a5838"][Math.floor(r() * 4)];
        g.save(); g.translate(Math.min(U - w * 0.55, u + w * 0.5), (V * (j + 0.5)) / rows); g.rotate(a); rect(-w * 0.5, -l / 2, w, l, "#231810"); rect(-w * 0.4, -l / 2 + 1, w * 0.8, l - 2, c); line(w * 0.05, -l / 2 + 3, w * 0.12, l / 2 - 4, shade(c, 0.6), 1.5); g.restore(); }
    /* (0.21.0: all lengths, it was painted as a pile of planks): the stack's front leans into view, its round sawn ends in rows */
    const q = Math.min(n * 0.13, V * 0.17), top = V * 0.36; rect(0, top, U, V - top, "#1f150c");
    for (let y = V - q, j = 0; y > top + q * 0.4; y -= q * 1.75, j++) for (let u = q + (j % 2) * q; u < U - q * 0.6; u += q * 2.02) { const a = q * (0.88 + 0.12 * r()), t = r() * 6.283; disc(u, y, a, "#5a3e24"); disc(u, y, a * 0.82, ["#d9b27c", "#cda26a", "#e2c08e"][Math.floor(r() * 3)]); g.strokeStyle = "#a87c4a"; g.lineWidth = n * 0.012; g.beginPath(); g.arc(u, y, a * 0.5, 0, 7); g.stroke(); disc(u, y, a * 0.14, "#8a6238"); line(u, y, u + Math.cos(t) * a * 0.75, y + Math.sin(t) * a * 0.75, "#8a6238", n * 0.014); }
    g.restore(); return true; }
  if (sh === "well" && /rotted away|half choked/.test(L)) { g.clearRect(0, 0, W, H); const R0 = Math.min(W, H) / 2, dry = /choked/.test(L); disc(W / 2, H / 2, R0 * 0.98, shade(col, 0.5));
    for (let i = 0; i < 13; i++) { if (i === 4 || i === 9) continue; const a0 = (i / 13) * Math.PI * 2 + 0.03, a1 = ((i + 1) / 13) * Math.PI * 2 - 0.05, o = R0 * (0.9 + 0.07 * r()); g.fillStyle = shade(col, 0.78 + 0.4 * r()); g.beginPath(); g.arc(W / 2, H / 2, o, a0, a1); g.arc(W / 2, H / 2, R0 * 0.66, a1, a0, true); g.closePath(); g.fill(); }
    disc(W / 2, H / 2, R0 * 0.63, dry ? "#2b2620" : "#141c20"); for (let i = 0; i < (dry ? 22 : 5); i++) { const a = r() * 7, d = Math.sqrt(r()) * R0 * 0.52; disc(W / 2 + Math.cos(a) * d, H / 2 + Math.sin(a) * d, R0 * (dry ? 0.07 + 0.1 * r() : 0.04), dry ? shade(col, 0.45 + 0.4 * r()) : "#5f7038"); }
    return true; }
  if (sh === "table" && /kneading/.test(L) && !/bare|dust/.test(L)) { /* its boards white with flour, a lump of dough, round loaves in a row */
    rect(0, 0, W, H, col); for (let i = 1; i < 4; i++) long ? line(0, (H * i) / 4, W, (H * i) / 4, shade(col, 0.65), 1.5) : line((W * i) / 4, 0, (W * i) / 4, H, shade(col, 0.65), 1.5); g.strokeStyle = shade(col, 0.5); g.lineWidth = n * 0.05; g.strokeRect(n * 0.025, n * 0.025, W - n * 0.05, H - n * 0.05);
    const U = long ? W : H, V = long ? H : W, at = (u, v) => (long ? [U * u, V * v] : [V * v, U * u]); for (let i = 0; i < 260; i++) { const a = r() * 7, d = r() * r(), [x, y] = at(0.34 + Math.cos(a) * d * 0.3, 0.5 + Math.sin(a) * d * 0.44); disc(x, y, n * (0.01 + 0.03 * r()), "rgba(240,234,218,.5)"); }
    { const [x, y] = at(0.3, 0.52); disc(x, y, n * 0.17, "#a8946c"); disc(x, y, n * 0.15, "#e6d9b6"); disc(x - n * 0.03, y - n * 0.03, n * 0.08, "#f2e8cc"); }
    for (let i = 0; i < 6; i++) { const [x, y] = at(0.62 + 0.14 * (i % 3), i < 3 ? 0.3 : 0.7); disc(x, y, n * 0.1, "#7a5a30"); disc(x, y, n * 0.085, "#dcc690"); line(x - n * 0.04, y, x + n * 0.04, y, "#b89a5c", n * 0.015); }
    return true; }
  if (p.kind === "oven" && /fallen in/.test(L)) { /* the ring of its walls, the dome's bricks and stones in the hollow and over the edge */
    g.clearRect(0, 0, W, H); const cx = W / 2, cy = H / 2, B = ["#7a4a3c", "#6d4a3e", "#86776a", "#8f8375", "#5f3d32"], brick = (x, y, a, f) => { g.save(); g.translate(x, y); g.rotate(a); rect(-n * 0.09, -n * 0.055, n * 0.18, n * 0.11, "#2a201b"); rect(-n * 0.08, -n * 0.047, n * 0.16, n * 0.094, shade(B[Math.floor(r() * B.length)], f)); g.restore(); };
    g.fillStyle = "#2b241f"; g.beginPath(); g.ellipse(cx, cy, W * 0.4, H * 0.4, 0, 0, 7); g.fill();
    for (let i = 0; i < 46; i++) { const a = r() * 7, d = Math.sqrt(r()) * 0.33; brick(cx + Math.cos(a) * d * W, cy + Math.sin(a) * d * H, r() * 3, 0.6 + 0.4 * r()); }
    for (const k of [0.43, 0.36]) for (let a = 0; a < 6.28; a += n * 0.19 / (Math.min(W, H) * k)) if (r() > 0.16) brick(cx + Math.cos(a) * W * k, cy + Math.sin(a) * H * k, Math.atan2(Math.cos(a) * H, -Math.sin(a) * W) + (r() - 0.5) * 0.3, 0.9 + 0.35 * r());
    return true; }
  if (sh === "bin" && /flour/.test(L)) { /* open, white flour heaped in it, a wooden scoop; its boards alone once empty */
    const b = n * 0.09, full = !/empty/.test(L); rect(0, 0, W, H, shade(col, 0.5)); g.strokeStyle = shade(col, 1.15); g.lineWidth = b * 0.7; g.strokeRect(b * 0.5, b * 0.5, W - b, H - b); rect(b, b, W - 2 * b, H - 2 * b, full ? "#d9d0bb" : "#2a2016");
    if (!full) { line(W * 0.3, b, W * 0.42, H - b, shade(col, 0.6), n * 0.05); return true; }
    for (const [k, c] of [[0.42, "#e6dfcd"], [0.3, "#f0ebdd"], [0.15, "#f9f6ee"]]) { g.fillStyle = c; g.beginPath(); g.ellipse(W * 0.46, H * 0.5, (W - 2 * b) * k, (H - 2 * b) * k, 0.2, 0, 7); g.fill(); }
    line(W * 0.62, H * 0.5, W * 0.86, H * 0.28, "#5a3c22", n * 0.05); g.fillStyle = "#7a5636"; g.beginPath(); g.ellipse(W * 0.6, H * 0.53, n * 0.1, n * 0.07, -0.6, 0, 7); g.fill(); return true; }
  if (sh === "stall" && /cow stall/.test(L) && !/\bempty\b/.test(L)) { /* litter trodden and dunged, darker than a horse's clean straw */
    rect(0, 0, W, H, "#a08a56"); for (let i = 0; i < 16; i++) disc(W * r(), H * r(), n * (0.02 + 0.035 * r()), "rgba(74,58,34,.45)"); for (let i = 0; i < 70; i++) { const x = r() * W, y = r() * H, a = r() * Math.PI; line(x, y, x + Math.cos(a) * n * 0.24, y + Math.sin(a) * n * 0.24, r() > 0.5 ? "#c2a866" : "#7a6438", n * 0.022); } return true; }
  if (sh === "gateleaf") { const m = 5; for (let i = 0; i < m; i++) rect((W * i) / m, i === 3 ? H * 0.18 : 0, W / m - n * 0.025, i === 3 ? H * 0.82 : H, shade(col, 0.8 + 0.12 * (i % 3))); for (const y of [0.2, 0.75]) rect(0, H * y, W, n * 0.09, "#5a3a2c"); return true; }
  if (p.toppled && p.kind === "tablebench") { /* a bench on its side: the seat's edge along one side, the two board legs out from it */
    g.clearRect(0, 0, W, H); const long = W >= H, L0 = long ? W : H, D = long ? H : W, bar = (u, v, l, d, c) => (long ? rect(u, v, l, d, c) : rect(v, u, d, l, c));
    bar(0, D * 0.06, L0, D * 0.2, shade(col, 0.95)); for (const u of [0.12, 0.8]) bar(L0 * u, D * 0.26, L0 * 0.08, D * 0.68, shade(col, 0.6)); bar(L0 * 0.16, D * 0.5, L0 * 0.68, D * 0.1, shade(col, 0.5)); return true; }
  if (p.toppled && (sh === "chair" || sh === "stool")) { g.clearRect(0, 0, W, H);
    /* on its side: the seat's edge, two legs out, the back flat on the floor */
    rect(W * 0.38, H * 0.12, W * 0.2, H * 0.76, col); rect(W * 0.58, H * 0.14, W * 0.4, H * 0.1, shade(col, 0.6)); rect(W * 0.58, H * 0.74, W * 0.4, H * 0.1, shade(col, 0.6)); if (sh === "chair") { rect(0, H * 0.12, W * 0.38, H * 0.13, shade(col, 0.75)); rect(0, H * 0.72, W * 0.38, H * 0.13, shade(col, 0.75)); rect(0, H * 0.12, W * 0.1, H * 0.73, shade(col, 0.9)); }
    return true; }
  return false;
}
/** The iron crane and its pot over a keep's fire (drawn last on the hearth's top): the arm from one jamb, the pot hanging before the coals. */
function drawCrane(p, g, W, H, n) {
  const ns = W >= H, c = [W * 0.62, H * 0.62]; g.strokeStyle = "#17171a"; g.lineWidth = n * 0.06; g.beginPath(); ns ? (g.moveTo(W * 0.2, H * 0.3), g.lineTo(...c)) : (g.moveTo(W * 0.3, H * 0.2), g.lineTo(...c)); g.stroke();
  for (const [rad, q] of [[0.21, "#101012"], [0.17, "#3a3a3e"], [0.13, "#7a5a34"]]) { g.fillStyle = q; g.beginPath(); g.arc(...c, n * rad, 0, Math.PI * 2); g.fill(); }
}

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
  if (!gone(p, extra.dark) && drawNamed(p, g, W, H, n, r, extra.dark)) return;   /* 0.21.0: a thing with a drawing of its own */
  if ((extra.keep || p.mess || p.kind === "woodpile" || (p.kind === "well" && /rotted away/.test(p.label ?? "")) || gone(p, extra.dark)) && drawKeepTop(p, g, W, H, n, r, extra)) return;
  if (drawGoods(p, g, W, H, n, r, extra)) { laidPewter(p, g, W, H, n, r); return; }
  switch (p.kind === "race" && /silted/.test(p.label ?? "") ? "channel" : k.shape) {   /* (0.15.0: a silted race is the same mud and weeds as its side channel) */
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
      if (k.shape === "bench" && /vise|workbench/.test(p.label ?? "")) { /* a vise at one end (0.20.0: a workbench's, not a dining bench's) */ rect(W - n * 0.35, H * 0.15, n * 0.25, H * 0.35, "#3a3b3e"); }
      if (k.shape === "counter") { /* a thick front board on the customers' side */ const b = n * 0.1; p.face === "n" ? rect(0, 0, W, b, shade(col, 0.7)) : p.face === "s" ? rect(0, H - b, W, b, shade(col, 0.7)) : p.face === "w" ? rect(0, 0, b, H, shade(col, 0.7)) : rect(W - b, 0, b, H, shade(col, 0.7)); }
      if (k.shape === "washstand") { disc(W / 2, H / 2, Math.min(W, H) * 0.3, shade(col, 0.75)); }
      laidPewter(p, g, W, H, n, r);
      break; }
    case "chair": {
      if (/armchair|reading chair|high-backed|cushioned chair/.test(p.label ?? "")) { /* (0.20.0, third review: a red square read as a box): a back and two arms round a cushion, the back to its wall or away from its table */
        const t = extra.awayFrom, cx = p.x + p.w / 2, cy = p.y + p.h / 2, e = n * 0.2, dk = shade(col, 0.62);
        const side = t ? (Math.abs(cx - t[0]) > Math.abs(cy - t[1]) ? (cx > t[0] ? "e" : "w") : cy > t[1] ? "s" : "n") : { n: "s", s: "n", e: "w", w: "e" }[p.face] ?? "n";
        g.clearRect(0, 0, W, H); rect(0, 0, W, H, dk); const o = n * 0.13, x0 = side === "w" ? e : side === "e" ? 0 : o, x1 = side === "e" ? W - e : side === "w" ? W : W - o, y0 = side === "n" ? e : side === "s" ? 0 : o, y1 = side === "s" ? H - e : side === "n" ? H : H - o;
        rect(x0, y0, x1 - x0, y1 - y0, shade(col, 1.25)); rect(x0 + n * 0.05, y0 + n * 0.05, x1 - x0 - n * 0.1, y1 - y0 - n * 0.1, shade(col, 1.45)); break; }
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
      /* (0.10.0: a planked lid read as a slatted crate, a domed one as a cask on its side. A flat boarded lid with a raised rim, iron at its four
         corners, two hinge straps in from the back and a hasp at the front) */
      const f = p.face ?? (long ? "s" : "e"), hz = f === "n" || f === "s", front = f === "s" || f === "e", iron = "#33302e", at = (u, v, l, d, c) => { const V = front ? v : 1 - v - d; hz ? rect(u * W, V * H, l * W, d * H, c) : rect(V * W, u * H, d * W, l * H, c); }, b = n * 0.07 / (hz ? W : H), e = n * 0.07 / (hz ? H : W);
      rect(0, 0, W, H, shade(col, 0.55)); at(b, e, 1 - 2 * b, 1 - 2 * e, shade(col, 1.12)); at(b, 0.5, 1 - 2 * b, 0.025, shade(col, 0.72));
      for (const u of [0, 1 - 2.2 * b]) for (const v of [0, 1 - 2.2 * e]) at(u, v, 2.2 * b, 2.2 * e, iron);
      for (const u of [0.24, 0.7]) at(u, 0, 0.06, 0.55, iron); at(0.44, 0.74, 0.12, 0.26, iron); at(0.47, 0.84, 0.06, 0.1, "#b9b2a2");
      break; }
    case "crate": {
      border(dark, n * 0.08); line(0, 0, W, H, dark, n * 0.07); line(W, 0, 0, H, dark, n * 0.07); break; }
    case "barrel": case "stump": case "bucket": case "stool": {
      g.clearRect(0, 0, W, H); disc(W / 2, H / 2, W / 2, dark); disc(W / 2, H / 2, W / 2 - n * 0.06, col);
      if (k.shape === "barrel") { g.strokeStyle = "#2d2a26"; g.lineWidth = n * 0.035; g.beginPath(); g.arc(W / 2, H / 2, W / 2 - n * 0.1, 0, Math.PI * 2); g.stroke(); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; line(W / 2, H / 2, W / 2 + Math.cos(a) * W * 0.4, H / 2 + Math.sin(a) * W * 0.4, dark, 1); } }
      if (p.kind === "stump") { /* (an even ringed disc was painted as a churn or a barrel's lid; a pale face with cracks to its edge as a rock: thick dark bark, a warm sawn face, many clear rings, no cracks, and the axe its words name) */
        g.clearRect(0, 0, W, H); const R = W / 2, ph = r() * 6, at = (t, q) => q * R * (0.94 + 0.04 * Math.sin(t * 3 + ph) + 0.02 * Math.sin(t * 8 + ph * 2)), blob = (q, c, ox = 0, oy = 0) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i <= 60; i++) { const t = i / 60 * 6.283; g.lineTo(R + ox + Math.cos(t) * at(t, q), R + oy + Math.sin(t) * at(t, q)); } g.fill(); };
        blob(1, "#33241a"); for (let i = 0; i < 60; i++) { const t = i / 60 * 6.283, a = at(t, 1), b = at(t, 0.8); line(R + Math.cos(t) * b, R + Math.sin(t) * b, R + Math.cos(t) * a, R + Math.sin(t) * a, i % 2 ? "#6b4c30" : "#22170f", n * 0.03); }
        blob(0.8, "#7a4d24"); const ox = W * 0.03, oy = -W * 0.02; for (let q = 0.76, i = 0; q > 0.05; q -= 0.062, i++) blob(q, i % 2 ? "#9c682f" : "#dcae6c", ox * (1 - q), oy * (1 - q));
        if (/\baxe\b/.test(p.label ?? "")) { line(W * 0.36, H * 0.4, W * 0.98, H * 0.86, "#2a1a0e", n * 0.085); line(W * 0.36, H * 0.4, W * 0.98, H * 0.86, "#a3713c", n * 0.05); g.fillStyle = "#3a3f45"; g.beginPath(); g.moveTo(W * 0.4, H * 0.3); g.lineTo(W * 0.5, H * 0.44); g.lineTo(W * 0.3, H * 0.62); g.lineTo(W * 0.14, H * 0.38); g.closePath(); g.fill(); line(W * 0.3, H * 0.62, W * 0.14, H * 0.38, "#c9d0d6", n * 0.035); } break; }
      if (k.shape === "stump") for (let i = 1; i < 4; i++) { g.strokeStyle = dark; g.lineWidth = 1.5; g.beginPath(); g.arc(W / 2, H / 2, (W / 2) * i / 4, 0, Math.PI * 2); g.stroke(); }
      if (k.shape === "bucket" && /basket/.test(p.label ?? "")) { /* (0.20.0: a basket was drawn as a pail of blue water; the named ones are in named.mjs) */
        const R = Math.min(W, H) / 2;
        for (let i = 0; i < 20; i++) { const t = i / 20 * 6.283; line(W / 2 + Math.cos(t) * R * 0.78, H / 2 + Math.sin(t) * R * 0.78, W / 2 + Math.cos(t + 0.2) * R * 0.98, H / 2 + Math.sin(t + 0.2) * R * 0.98, i % 2 ? "#c2a068" : "#7a5c34", n * 0.04); }
        disc(W / 2, H / 2, R * 0.76, "#4a3622"); const goods = extra.dark ? ["#4a4032", "#5a4e3c"] : /apple/.test(p.label) ? ["#a63c34", "#8fa648", "#b9b356"] : ["#cfc4ac", "#8d9aa6", "#a88a70", "#b9ad92"];
        for (let i = 0; i < 9; i++) { const t = i * 2.4, q = R * 0.17 * Math.sqrt(i); disc(W / 2 + Math.cos(t) * q, H / 2 + Math.sin(t) * q, R * 0.24, goods[i % goods.length]); } break; }
      if (k.shape === "bucket") { disc(W / 2, H / 2, W / 2 - n * 0.1, extra.dark ? "#2e2318" : "#4f6f80"); line(W * 0.1, H * 0.9, W * 0.95, -H * 0.2, "#c9a86a", n * 0.06); }
      break; }
    case "sack": { g.clearRect(0, 0, W, H); const m = Math.max(1, Math.round((long ? W : H) / (n * 0.55)));
      for (let i = 0; i < m; i++) { const cx = long ? W * (i + 0.5) / m : W / 2, cy = long ? H / 2 : H * (i + 0.5) / m, rx = (long ? W / m : W) * 0.46, ry = (long ? H : H / m) * 0.46;
        g.fillStyle = dark; g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = col; g.beginPath(); g.ellipse(cx, cy, rx - n * 0.04, ry - n * 0.04, 0, 0, Math.PI * 2); g.fill(); disc(cx, cy - ry * 0.55, n * 0.05, dark); }
      break; }
    case "channel": { /* 0.15.0: stone along its sides, open at the ends it runs on from (`open`: "n", "s", "w", "e") */
      const mud = /silted/.test(p.label ?? ""), e = n * 0.12, on = s => ((p.open ?? (p.kind === "race" ? "ns" : "")).includes(s) ? 0 : e); rect(0, 0, W, H, mud ? "#5b554c" : dark); const x0 = on("w"), y0 = on("n"), w0 = W - x0 - on("e"), h0 = H - y0 - on("s"); rect(x0, y0, w0, h0, mud ? "#4a4237" : "#3d6f86");
      if (mud) for (let i = 0, m = Math.round(w0 * h0 / (n * n) * 5); i < m; i++) { const X = x0 + n * 0.12 + r() * (w0 - n * 0.24), Y = y0 + n * 0.12 + r() * (h0 - n * 0.24); disc(X, Y, n * (0.05 + r() * 0.09), i % 3 ? "#5d6b3c" : "#40565c"); }   /* weeds and standing water, as its words say */
      break; }
    case "trough": if (/kneading/.test(p.label ?? "")) { /* (a baker's trough held water: floured boards, lumps of dough) */
        const b = n * 0.1; rect(0, 0, W, H, shade(col, 0.6)); rect(b, b, W - 2 * b, H - 2 * b, "#d9ccb0"); for (let i = 0; i < 3; i++) { const u = (0.25 + i * 0.25) * (long ? W : H), v = (long ? H : W) * 0.5, R = Math.min(W, H) * 0.2; disc(long ? u : v, long ? v : u, R * 1.12, "#a8946c"); disc(long ? u : v, long ? v : u, R, "#eadcb8"); } break; }
      if (p.kind === "trough") { /* (a blue bar in a thin frame was painted as a cart, a bed or a glazed box: a thick pale rim, dark water low inside it, a few ripples) */
        const b = n * 0.13; rect(0, 0, W, H, shade(col, 0.75)); rect(b * 0.2, b * 0.2, W - b * 0.4, H - b * 0.4, shade(col, 1.45)); rect(b, b, W - 2 * b, H - 2 * b, "#1f3338"); rect(b * 1.5, b * 1.5, W - 2.5 * b, H - 2.5 * b, "#35606b");
        for (let i = 0; i < 3; i++) { const u = (0.25 + i * 0.25) * (long ? W : H), v = (long ? H : W) * (0.42 + (i % 2) * 0.16), l = n * 0.13; g.strokeStyle = "rgba(205,225,228,.75)"; g.lineWidth = n * 0.02; g.beginPath(); long ? (g.moveTo(u - l, v), g.quadraticCurveTo(u, v - n * 0.05, u + l, v)) : (g.moveTo(v, u - l), g.quadraticCurveTo(v - n * 0.05, u, v, u + l)); g.stroke(); } break; }
      { border(dark, n * 0.12); rect(n * 0.12, n * 0.12, W - n * 0.24, H - n * 0.24, "#3d6f86"); break; }
    case "coal": {
      /* (0.10.0: flat black came back as a grey cloth. Black lumps heaped in the bin, each with a glint) */
      border(dark, n * 0.1); rect(n * 0.1, n * 0.1, W - n * 0.2, H - n * 0.2, "#0c0c0d");
      for (let i = 0; i < 46; i++) { const R = n * (0.045 + r() * 0.05), X = n * 0.17 + r() * (W - n * 0.34), Y = n * 0.17 + r() * (H - n * 0.34); disc(X, Y, R, "#050505"); disc(X - R * 0.12, Y - R * 0.12, R * 0.8, r() > .5 ? "#2c2d31" : "#1b1c1f"); disc(X - R * 0.35, Y - R * 0.35, R * 0.24, "#8d929c"); }
      break; }
    case "forge": case "hearth": {
      /* brick or stone, with the fire pit in the middle */
      const brick = k.shape === "forge"; for (let y = 0; y < H; y += n * 0.18) for (let x = ((y / (n * 0.18)) % 2) * n * 0.15; x < W; x += n * 0.3) { g.strokeStyle = shade(col, 0.7); g.lineWidth = 1; g.strokeRect(x, y, n * 0.3, n * 0.18); }
      const pw = W * (brick ? 0.55 : 0.6), ph = H * (brick ? 0.5 : 0.55); rect((W - pw) / 2, (H - ph) / 2, pw, ph, "#1a1410");
      /* 0.4.2: a fire with no glow (an abandoned place's, brief.mjs) is cold grey ash, not embers (seen live on test build 1's abandoned shop) */
      for (let i = 0; i < 25; i++) disc((W - pw) / 2 + r() * pw, (H - ph) / 2 + r() * ph, n * (0.03 + r() * 0.05), p.glow ? (r() > .4 ? "#ff6a10" : "#ffc040") : (r() > .4 ? "#5a5550" : "#8a857e"));
      if (extra.keep && /\bpot\b/.test(p.label ?? "")) drawCrane(p, g, W, H, n);
      break; }
    case "chimney": { /* (a brown box with ruled lines was painted as a wooden one, 11 of 24: grey cut stones in pale lime, larger at the rim, a sooty flue in a dressed stone edge) */
      const G = "#97948b", c = Math.max(2, Math.round(W / (n * 0.3))), d = Math.max(2, Math.round(H / (n * 0.24))), m = Math.max(1.5, n * 0.025); rect(0, 0, W, H, "#cfc9bb");
      for (let j = 0; j < d; j++) for (let i = -1; i < c; i++) { const x = (i + (j % 2) * 0.5) * W / c + m, y = j * H / d + m; rect(Math.max(m, x), y, Math.min(W - m, x + W / c - 2 * m) - Math.max(m, x), H / d - 2 * m, shade(G, 0.78 + r() * 0.4)); }
      if (!p.solid) { const q = n * 0.09, x = W * 0.28, y = H * 0.3, w = W * 0.44, h = H * 0.4; rect(x - q, y - q, w + 2 * q, h + 2 * q, shade(G, 0.55)); rect(x - q * 0.75, y - q * 0.75, w + q * 1.5, h + q * 1.5, shade(G, 1.25)); rect(x, y, w, h, "#15110e"); }
      border(shade(G, 0.5), Math.max(1.5, n * 0.03)); break; }   /* (solid: the stack's foot below its first fire) */
    case "anvil": { rect(0, 0, W, H, col); break; }
    case "bellows": { g.fillStyle = shade("#6b4a2c", 0.9); g.fillRect(0, 0, W, H); g.fillStyle = "#4a2e1a"; g.beginPath(); g.ellipse(W * 0.42, H / 2, W * 0.38, H * 0.42, 0, 0, Math.PI * 2); g.fill(); rect(W * 0.78, H * 0.42, W * 0.22, H * 0.16, "#2e2e2e"); break; }
    case "grindstone": { if (p.kind === "grindstone") { /* (a pale oval on a grey board was painted as a stone ball on a plinth: two beams, the wheel standing between them seen on its edge, its iron crank) */
        g.clearRect(0, 0, W, H); const U = long ? W : H, V = long ? H : W, b = (u, v, w, h, c) => (long ? rect(u, v, w, h, c) : rect(v, u, h, w, c)); for (const v of [0.1, 0.72]) { b(U * 0.02, V * v, U * 0.96, V * 0.18, "#2e1f12"); b(U * 0.035, V * (v + 0.03), U * 0.93, V * 0.12, "#8a6236"); } for (const u of [0.04, 0.88]) { b(U * u, V * 0.1, U * 0.08, V * 0.8, "#2e1f12"); b(U * (u + 0.012), V * 0.12, U * 0.056, V * 0.76, "#75502b"); }
        b(U * 0.47, V * 0.02, U * 0.06, V * 0.96, "#33373c"); b(U * 0.17, V * 0.36, U * 0.66, V * 0.28, "#33322f"); b(U * 0.18, V * 0.38, U * 0.64, V * 0.24, "#6f6d66"); b(U * 0.18, V * 0.44, U * 0.64, V * 0.08, "#8b8980"); b(U * 0.47, V * 0.9, U * 0.26, V * 0.08, "#33373c"); break; }
      if (p.kind === "millstones" && Math.min(W, H) <= n) { /* (the spare one leaning on the wall was painted as a cloth with a bowl on it: the wheel tipped up, thin, its edge and its eye) */
        g.clearRect(0, 0, W, H); const E = (dx, dy, k0, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(W / 2 + (long ? 0 : dx), H / 2 + (long ? dy : 0), W * 0.5 * k0 * (long ? 0.98 : 0.8), H * 0.5 * k0 * (long ? 0.8 : 0.98), 0, 0, 7); g.fill(); }, t = n * 0.05; E(t, t, 1, "#55544f"); E(-t, -t, 0.97, "#a3a29b"); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; line(W / 2 + Math.cos(a) * W * 0.16, H / 2 + Math.sin(a) * H * 0.16, W / 2 + Math.cos(a) * W * 0.36, H / 2 + Math.sin(a) * H * 0.32, "#6b6a64", n * 0.025); } E(-t, -t, 0.2, "#1a1612"); break; }
      if (p.kind === "millstones" && Math.min(W, H) > n) { /* (a pale oval on grey boards was painted as a dome or a white bundle: the round stone itself, its furrows and its eye, in a timber frame) */
        const R = Math.min(W, H) * 0.44, cx = W / 2, cy = H / 2, b = n * 0.16; rect(0, 0, W, H, "#4a3220"); for (const [x, y, w, h] of [[0, 0, W, b], [0, H - b, W, b], [0, b, b, H - 2 * b], [W - b, b, b, H - 2 * b]]) { rect(x, y, w, h, "#2e1f12"); rect(x + 2, y + 2, w - 4, h - 4, "#80592f"); }
        disc(cx + n * 0.04, cy + n * 0.04, R, "#1e1812"); disc(cx, cy, R, "#6f6e69"); disc(cx, cy, R * 0.94, "#a9a8a1"); for (let i = 0; i < 260; i++) { const t = r() * 7, q = Math.sqrt(r()) * R * 0.92; disc(cx + Math.cos(t) * q, cy + Math.sin(t) * q, n * (0.008 + 0.014 * r()), r() > 0.5 ? "#8d8c86" : "#bfbeb6"); }
        for (let i = 0; i < 8; i++) { const t = i / 8 * 6.283, c = Math.cos(t), s = Math.sin(t), e = Math.cos(t + 0.785), f = Math.sin(t + 0.785); for (const q of [0.24, 0.45, 0.66]) { const u = R * q, w = R * 0.9; line(cx + c * u, cy + s * u, cx + c * u + (e * w - c * u) * (0.97 - q * 0.25), cy + s * u + (f * w - s * u) * (0.97 - q * 0.25), "#5d5c57", n * 0.028); } }
        disc(cx, cy, R * 0.17, "#15110d"); rect(cx - R * 0.17, cy - n * 0.03, R * 0.34, n * 0.06, "#4b4f55"); break; } grain(long); border(); g.fillStyle = "#9c968c"; g.beginPath(); g.ellipse(W / 2, H / 2, W * 0.18, H * 0.42, 0, 0, Math.PI * 2); g.fill(); break; }
    case "barstock": if (p.kind === "axle") { /* (drawn as a bundle of iron bars it was painted as a run of water: one great round timber, light along its back, iron hoops round it) */
        for (let i = 0; i < 12; i++) { const f = 0.62 + 0.75 * Math.sin((i + 0.5) / 12 * Math.PI), c = shade("#8a5f38", f); long ? rect(0, H * i / 12, W, H / 12 + 1, c) : rect(W * i / 12, 0, W / 12 + 1, H, c); }
        for (let i = 0; i < 5; i++) { const t = 0.15 + r() * 0.7, u = r() * 0.5; long ? line(W * u, H * t, W * (u + 0.45), H * t, "#5a3b21", n * 0.015) : line(W * t, H * u, W * t, H * (u + 0.45), "#5a3b21", n * 0.015); }
        const m = Math.max(2, Math.round((long ? W : H) / (n * 1.1))); for (let i = 0; i <= m; i++) { const u = n * 0.05 + i / m * ((long ? W : H) - n * 0.2); long ? rect(u, 0, n * 0.1, H, "#2f2d2c") : rect(0, u, W, n * 0.1, "#2f2d2c"); } break; }
      { rect(0, 0, W, H, shade("#6b4a2c", 0.9)); for (let i = 1; i < 7; i++) line(n * 0.08, (H * i) / 7, W - n * 0.08, (H * i) / 7, "#5d6064", n * 0.05); break; }
    case "woodbox": case "woodpile": { border(dark); for (let i = 0; i < 14; i++) { g.fillStyle = r() > .5 ? "#8a6a44" : "#6e5034"; g.beginPath(); g.ellipse(n * 0.15 + r() * (W - n * 0.3), n * 0.15 + r() * (H - n * 0.3), n * 0.12, n * 0.09, r() * 3, 0, Math.PI * 2); g.fill(); } break; }
    /* 0.5.1, the yard */
    case "seat": { grain(long); border(); break; }
    case "lanternpost": { g.clearRect(0, 0, W, H); disc(W / 2, H / 2, W / 2, "#2e2e30"); disc(W / 2, H / 2, W * 0.28, p.lit ? "#d8b46a" : "#4a4844"); break; }
    case "garden": case "flowers": { /* (dots on a framed brown oblong were painted as a stone box, a fire pit, a heap of coloured stones: dug earth with a crumbled edge and no frame, leaves first, the flowers small on them) */
      g.clearRect(0, 0, W, H); const U = long ? W : H, V = long ? H : W, xy = (a, b) => (long ? [a, b] : [b, a]), m = n * 0.13;
      for (let i = 0; i < W * H / (n * n) * 90; i++) { const a = n * (0.05 + 0.07 * r()); disc(m + r() * (W - 2 * m), m + r() * (H - 2 * m), a, shade("#5b432c", 0.8 + 0.4 * r())); }
      if (/weed|overgrown/.test(p.label ?? "")) { /* (a bed gone to weeds was drawn in neat rows and in bloom, but for a keep's) */
        for (let i = 0; i < W * H / (n * n) * 34; i++) { const x = m + r() * (W - 2 * m), y = m + r() * (H - 2 * m), c = ["#5f7038", "#74834a", "#8a8a50", "#4c5a2e"][i % 4]; for (let j = 0; j < 8; j++) { const t = r() * 6.283, l = n * (0.08 + 0.12 * r()); line(x, y, x + Math.cos(t) * l, y + Math.sin(t) * l, shade(c, 0.85 + 0.35 * r()), n * 0.028); } } break; }
      const plant = (x, y, R, cs) => { for (const [q, e, c] of [[1, 7, cs[0]], [0.7, 6, cs[1]], [0.38, 4, cs[2]]]) for (let i = 0; i < e; i++) { const t = (i / e) * 6.283 + r(); g.fillStyle = shade(c, 0.88 + 0.24 * r()); g.beginPath(); g.ellipse(x + Math.cos(t) * R * q * 0.6, y + Math.sin(t) * R * q * 0.6, R * q * 0.55, R * q * 0.26, t, 0, 7); g.fill(); } };
      const green = [["#2f5a26", "#4a8036", "#7bab55"], ["#3d6a2c", "#5f9440", "#93ba60"], ["#35603a", "#54865a", "#86ad80"]];
      if (/edged with box/.test(p.label ?? "")) { /* (0.20.0: a rich house's flower bed was drawn as a cabbage patch): a clipped green edge all round and across the middle, flowers in the two halves */
        const t = n * 0.2, box = (x, y, w, h) => { rect(x, y, w, h, "#33502a"); for (let i = 0; i < w * h / (n * n) * 90; i++) disc(x + r() * w, y + r() * h, n * 0.045, r() < 0.5 ? "#4c7038" : "#5f8646"); };
        const beds = long ? [[t, t, (W - 3 * t) / 2, H - 2 * t], [(W + t) / 2, t, (W - 3 * t) / 2, H - 2 * t]] : [[t, t, W - 2 * t, (H - 3 * t) / 2], [t, (H + t) / 2, W - 2 * t, (H - 3 * t) / 2]], hues = [["#c8485c", "#efe9dc"], ["#9a68c0", "#e6d04a"]];
        for (const [b, [x0, y0, w, h]] of beds.entries()) { for (let i = 0; i < w * h / (n * n) * 16; i++) plant(x0 + r() * w, y0 + r() * h, n * 0.13, green[i % 3]); for (let i = 0; i < w * h / (n * n) * 22; i++) { const x = x0 + n * 0.08 + r() * (w - n * 0.16), y = y0 + n * 0.08 + r() * (h - n * 0.16), c = hues[b][i % 2]; for (let q = 0; q < 5; q++) disc(x + Math.cos(q * 1.257) * n * 0.035, y + Math.sin(q * 1.257) * n * 0.035, n * 0.028, c); disc(x, y, n * 0.018, "#6a4a1c"); } }
        box(0, 0, W, t); box(0, H - t, W, t); box(0, 0, t, H); box(W - t, 0, t, H); long ? box(W / 2 - t / 2, 0, t, H) : box(0, H / 2 - t / 2, W, t); break; }
      if (k.shape === "garden" && !/herbs and a few flowers/.test(p.label ?? "")) { const rows = Math.max(2, Math.round(V / (n * 0.55))); for (let j = 0; j < rows; j++) { const v = m + (j + 0.5) * (V - 2 * m) / rows, big = j % 2 === 0, s0 = n * (big ? 0.36 : 0.22); for (let a = m + s0 * 0.5; a < U - m; a += s0) plant(...xy(a, v + (r() - 0.5) * n * 0.04), n * (big ? 0.23 : 0.15) * (0.88 + 0.24 * r()), green[j % 3]); } break; }
      for (let i = 0; i < W * H / (n * n) * 26; i++) plant(m + r() * (W - 2 * m), m + r() * (H - 2 * m), n * (0.12 + 0.06 * r()), green[i % 3]);
      for (let i = 0, e = Math.round(U / (n * 0.3)); i < e; i++) { const c = ["#e6d04a", "#c8485c", "#efe9dc", "#9a68c0"][i % 4], u = m + (i + 0.5) * (U - 2 * m) / e; for (let j = 0; j < 5; j++) { const [x, y] = xy(u + (r() - 0.5) * n * 0.26, m + r() * (V - 2 * m)); for (let t = 0; t < 5; t++) disc(x + Math.cos(t * 1.257) * n * 0.026, y + Math.sin(t * 1.257) * n * 0.026, n * 0.02, c); disc(x, y, n * 0.014, "#6a4a1c"); } }
      break; }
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
    /* 0.21.0: a garden wall seen from straight above: its coping stones end to end, a dark joint between, one side in the light; a gatepost's square cap */
    case "yardwall": case "fence": if (k.shape === "yardwall" || /stone wall/.test(p.label ?? "")) {
      const U = long ? W : H, V = long ? H : W, bar = (u, v, l, d, c) => (long ? rect(u, v, l, d, c) : rect(v, u, d, l, c)); rect(0, 0, W, H, shade(col, 0.45));
      if (p.kind === "gatepost") { rect(W * 0.08, H * 0.08, W * 0.84, H * 0.84, shade(col, 0.9)); rect(W * 0.24, H * 0.24, W * 0.52, H * 0.52, shade(col, 1.15)); break; }
      for (let u = 0; u < U;) { const L = n * (0.36 + 0.24 * r()); bar(u + 1, V * 0.08, L - 2, V * 0.84, shade(col, 0.85 + 0.25 * r())); bar(u + 1, V * 0.08, L - 2, V * 0.2, shade(col, 1.2)); u += L; } break; }
      { if (p.kind === "sluice") { /* 0.15.0 (Fable picture review 1: read as one more plank bridge): a thin gate on edge between two stout posts */
        const s = Math.min(W, H), L = Math.max(W, H), bar = (u, v, l, a, c) => (long ? rect(u, v, l, a, c) : rect(v, u, a, l, c)); g.clearRect(0, 0, W, H); bar(0, s * 0.34, L, s * 0.32, shade(col, 0.5)); bar(0, s * 0.42, L, s * 0.1, shade(col, 1.2));
        for (const u of [0, L - s * 0.8]) { bar(u, s * 0.1, s * 0.8, s * 0.8, shade(col, 0.6)); bar(u + s * 0.12, s * 0.22, s * 0.56, s * 0.56, shade(col, 1.25)); } break; }
      if (/broken|leaning/.test(p.label ?? "") && !/one rail/.test(p.label)) { /* (Fable review 113: a broken fence ran as straight and whole as a new one): grey pales, gaps, some fallen flat beside the line */
        const U = long ? W : H, V = long ? H : W, bar = (u, v, l, d, c) => (long ? rect(u, v, l, d, c) : rect(v, u, d, l, c)); g.clearRect(0, 0, W, H);
        for (let u = 0; u < U;) { const l = n * (0.8 + 1.5 * r()), end = Math.min(U, u + l); if (r() < 0.62) { bar(u, V * 0.3, end - u, V * 0.4, "#6d6250"); for (let x = u; x < end - n * 0.08; x += n * 0.25) if (r() < 0.8) bar(x, V * 0.12 * r(), n * 0.1, V * (0.7 + 0.25 * r()), "#948872"); } else for (let i = 0; i < 2; i++) { const x = u + r() * l * 0.6; bar(x, V * (0.1 + 0.6 * r()), Math.min(n * 0.4, Math.max(0, U - x)), V * 0.24, "#81765f"); } u = end; }
        break; }
      rect(0, 0, W, H, shade(col, 0.8)); for (let x = 0; x < W; x += n * 0.25) rect(x, 0, n * 0.1, H, shade(col, 1.15)); break; }
    case "bridge": { /* 0.15.0: boards laid across the way over, a beam along each side (until then it was drawn as a rug) */
      const across = W >= H, L = across ? W : H, A = across ? H : W, bar = (u, v, l, a, c) => (across ? rect(u, v, l, a, c) : rect(v, u, a, l, c)), m = Math.max(3, Math.round(L / (n * 0.28)));
      rect(0, 0, W, H, shade(col, 0.45)); for (let i = 0; i < m; i++) bar((i + 0.08) * L / m, n * 0.03, L / m * 0.84, A - n * 0.06, shade(col, 0.92 + r() * 0.3)); for (const v of [0, A - n * 0.1]) bar(0, v, L, n * 0.1, shade(col, 0.65)); break; }
    case "rug": {
      if (/faded grey/.test(p.label ?? "")) { /* a left house's rug (Fable review 113: as bright as new): no colour to speak of, its edge ragged, holes through to the floor */
        g.clearRect(0, 0, W, H); const e = n * 0.09, pt = []; for (let i = 0; i < 44; i++) { const t = i / 44, q = t * 4, s = q % 1, d = e * r() * 1.4, [x, y] = q < 1 ? [s * W, d] : q < 2 ? [W - d, s * H] : q < 3 ? [(1 - s) * W, H - d] : [d, (1 - s) * H]; pt.push([x, y]); }
        g.fillStyle = "#77695a"; g.beginPath(); pt.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); g.strokeStyle = "#8d7f69"; g.lineWidth = n * 0.04; g.strokeRect(e * 2.6, e * 2.6, W - e * 5.2, H - e * 5.2);
        g.globalCompositeOperation = "destination-out"; for (let i = 0; i < 5; i++) { g.beginPath(); g.ellipse(W * (0.12 + 0.76 * r()), H * (0.12 + 0.76 * r()), n * (0.06 + 0.13 * r()), n * (0.05 + 0.09 * r()), r() * 3, 0, 7); g.fill(); } g.globalCompositeOperation = "source-over";
        for (let i = 0; i < 40; i++) disc(r() * W, r() * H, n * 0.012, "rgba(50,42,30,.5)"); break; }
      /* 0.20.0 (the free paintings: a pale framed rag rug came out as a pool of water): stripes the short way in the colours of old clothes, and a fringe at both ends */
      if (/\b(rag|wool) rug by|\brag rug\b/.test(p.label ?? "")) { const L = long ? W : H, A = long ? H : W, e = n * 0.07, m = Math.max(5, Math.round(L / (n * 0.17))), bar = (a, l, b0, bl, c) => (long ? rect(a, b0, l, bl, c) : rect(b0, a, bl, l, c));
        g.clearRect(0, 0, W, H); for (let i = 0; i < m; i++) bar(e + (i * (L - 2 * e)) / m, (L - 2 * e) / m + 0.5, 0, A, ["#7d3f38", col, "#4a5670", "#a58a55", "#5d6a48"][i % 5]);
        for (let a = n * 0.03; a < A; a += n * 0.09) { bar(0, e, a, n * 0.035, "#cdbd98"); bar(L - e, e, a, n * 0.035, "#cdbd98"); } break; }
      rect(0, 0, W, H, col); const b = n * 0.15; g.strokeStyle = "#d9b26a"; g.lineWidth = n * 0.05; g.strokeRect(b, b, W - 2 * b, H - 2 * b); g.strokeRect(b * 2, b * 2, W - 4 * b, H - 4 * b); break; }
    /* 0.21.0: a barn's threshing floor: broad worn boards laid across the way through, pale down the middle, chaff in the joints; a cow house's drain: a shallow run of set stones, wet along its middle */
    case "boards": { rect(0, 0, W, H, shade(col, 0.7)); const m = Math.max(2, Math.round((long ? W : H) / (n * 0.42))), L = (long ? W : H) / m;
      for (let i = 0; i < m; i++) { const c = shade(col, 0.88 + 0.22 * r()); long ? rect(i * L + 1, 0, L - 2, H, c) : rect(0, i * L + 1, W, L - 2, c); }
      for (let i = 0; i < 260 * W * H / (n * n * 16); i++) { const x = W * (0.5 + (r() - 0.5) * 0.96), y = H * (0.5 + (r() - 0.5) * 0.96), a = r() * 3.14; line(x, y, x + Math.cos(a) * n * 0.07, y + Math.sin(a) * n * 0.07, r() > 0.5 ? "#d9c07c" : "#c4a55e", n * 0.018); } break; }
    case "drain": { rect(0, 0, W, H, "#4c4a44"); const U = long ? W : H, V = long ? H : W, bar = (u, v, l, d, c) => (long ? rect(u, v, l, d, c) : rect(v, u, d, l, c));
      for (let u = 0; u < U; u += n * 0.32) for (const v of [0, V * 0.72]) bar(u + 1, v, n * 0.32 - 2, V * 0.28, shade(col, 0.95 + 0.3 * r())); bar(0, V * 0.36, U, V * 0.28, "#2f2e28"); break; }
    case "dais": { rect(0, 0, W, H, shade(col, 1.08)); const e = n * 0.12; rect(0, H - e, W, e, shade(col, 0.75)); rect(W - e, 0, e, H, shade(col, 0.75)); break; }   /* castles part 2 (slice B): a stone step up, its edge shadowed */
    case "pegs": { rect(0, 0, W, H, "#5e4128"); for (let i = 0; i < 3; i++) disc(W / 2, H * (i + 0.5) / 3, n * 0.16, ["#4f5a3a", "#6a3a32", "#3d4a5a"][i]); break; }
    case "candle": { g.clearRect(0, 0, W, H); const hot = burns(p, extra.dark); disc(W / 2, H / 2, W / 2, /black/.test(p.label ?? "") ? "#26232a" : "#efe6cf"); disc(W / 2, H / 2, W * 0.18, hot ? p.flame ?? "#ffcf60" : "#2a2622"); break; }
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
      const alongX = W >= H, fromHead = { w: 1, e: -1, n: 1, s: -1 }[p.face ?? "w"], len = alongX ? W : H, land = p.landing ? p.landing * n : len > 2.5 * n ? len - 2 * n : 0, steps = Math.max(4, Math.round(((len - land) / n) * 6));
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
        g.fillStyle = shade(col, 1.1); g.beginPath(); const box = [x + inset, y + inset, cw - 2 * inset, ch - 2 * inset]; g.roundRect ? g.roundRect(...box, n * 0.2) : g.rect(...box); g.fill();
        for (const f of [0.28, 0.72]) long ? line(x + inset, y + ch * f, x + cw - inset, y + ch * f, "#3a3a3a", n * 0.05) : line(x + cw * f, y + inset, x + cw * f, y + ch - inset, "#3a3a3a", n * 0.05);
      }
      break; }
    case "roof": {
      /* rows of shingles across the roof, so it never reads as a floor */
      for (let y = 0; y < H; y += n * 0.3) { line(0, y, W, y, shade(col, 0.6), n * 0.04); const o = (Math.round(y / (n * 0.3)) % 2) * n * 0.25; for (let x = o; x < W; x += n * 0.5) line(x, y, x, y + n * 0.3, shade(col, 0.7), n * 0.02); }
      border(shade(col, 0.5), n * 0.08); break; }
    /* 0.7.0: ruins and crypts */
    case "rubble": { g.clearRect(0, 0, W, H); /* (round blobs, some of them brown, were painted as cattle and sacks: broken stones, angular, all grey, each with its lit face, big ones over small) */
      const list = Array.from({ length: Math.max(16, Math.round(W * H / (n * n) * 22)) }, () => { const a = n * (0.05 + 0.15 * Math.pow(r(), 1.8)), b = r() * 7, d = Math.sqrt(r()) * 0.5; return [Math.max(a * 1.3, Math.min(W - a * 1.3, W * (0.5 + Math.cos(b) * d))), Math.max(a * 1.3, Math.min(H - a * 1.3, H * (0.5 + Math.sin(b) * d))), a]; }).sort((p1, p2) => p1[2] - p2[2]);
      for (const [x, y, a] of list) { const m = 5 + Math.floor(r() * 2), t = r() * 7, c = shade("#8f897c", 0.75 + r() * 0.5), pts = Array.from({ length: m }, (_, i) => { const q = t + (i + 0.5 * r()) / m * Math.PI * 2; return [Math.cos(q) * a * 1.15, Math.sin(q) * a * 0.9]; });
        for (const [o, k0, f] of [[a * 0.16 + 1, 1, "#36322c"], [0, 1, c], [-a * 0.1, 0.55, shade(c, 1.25)]]) { g.fillStyle = f; g.beginPath(); for (const [u, v] of pts) g.lineTo(x + u * k0 + o, y + v * k0 + o); g.closePath(); g.fill(); } } break; }
    case "sarcophagus": { /* (a brown-grey board in two thin frames was painted as a wooden box; a pale lid in a dark groove, its ridge white, as a glass case: one mass of the altars' stone, a stepped edge, the lid's four slopes only a little apart, no groove, no bright line) */
      const S = "#a5a6a2", o = n * 0.1, a = n * 0.17, U = long ? W : H, V = long ? H : W, Q = (pts, c) => { g.fillStyle = c; g.beginPath(); for (const [u, v] of pts) long ? g.lineTo(u, v) : g.lineTo(v, u); g.closePath(); g.fill(); };
      if (/lid shoved aside/.test(p.label ?? "")) { /* (Fable review 116: its words said open and it was drawn shut) the stone chest, dark and empty inside, its lid slid off askew over one end */
        rect(0, 0, W, H, "#5a5b59"); rect(n * 0.02, n * 0.02, W - n * 0.04, H - n * 0.04, shade(S, 0.86)); rect(o * 1.3, o * 1.3, W - o * 2.6, H - o * 2.6, shade(S, 0.5)); rect(o * 1.7, o * 1.7, W - o * 3.4, H - o * 3.4, "#14110e");
        const cu = U * 0.7, cv = V * 0.5, t = 0.3, lu = U * 0.25, lv = V * 0.4, c = Math.cos(t), d = Math.sin(t), P = (a, b) => [cu + a * c - b * d, cv + a * d + b * c];
        Q([P(-lu - o * 0.4, -lv - o * 0.4), P(lu + o * 0.4, -lv - o * 0.4), P(lu + o * 0.4, lv + o * 0.4), P(-lu - o * 0.4, lv + o * 0.4)], "#2c2a27"); Q([P(-lu, -lv), P(lu, -lv), P(lu, 0), P(-lu, 0)], shade(S, 1.14)); Q([P(-lu, 0), P(lu, 0), P(lu, lv), P(-lu, lv)], shade(S, 0.84)); break; }
      rect(0, 0, W, H, "#5a5b59"); rect(n * 0.02, n * 0.02, W - n * 0.04, H - n * 0.04, shade(S, 0.78)); rect(o, o, W - 2 * o, H - 2 * o, shade(S, 0.62));
      const e = V * 0.5, x1 = U - a, y1 = V - a, h0 = a + e * 0.7, h1 = U - h0; Q([[a, a], [x1, a], [h1, e], [h0, e]], shade(S, 1.12)); Q([[a, y1], [x1, y1], [h1, e], [h0, e]], shade(S, 0.8)); Q([[a, a], [h0, e], [a, y1]], shade(S, 0.98)); Q([[x1, a], [h1, e], [x1, y1]], shade(S, 0.88));
      for (let i = 0; i < W * H / (n * n) * 90; i++) disc(o + r() * (W - 2 * o), o + r() * (H - 2 * o), n * (0.006 + 0.012 * r()), shade(S, r() > 0.45 ? 0.82 : 1.1)); break; }
    case "niches": { rect(0, 0, W, H, "#4a4640"); const m = Math.max(1, Math.round((long ? W : H) / (n * 0.7))); for (let i = 0; i < m; i++) { const a = (i + 0.15) * (long ? W : H) / m, L = 0.7 * (long ? W : H) / m; const [x, y, w, h] = long ? [a, H * 0.15, L, H * 0.7] : [W * 0.15, a, W * 0.7, L];
        /* (0.10.0: black strips came back as wooden rails. Each niche edged in pale stone, a shrouded body lying in it) */
        rect(x - n * 0.03, y - n * 0.03, w + n * 0.06, h + n * 0.06, "#a8a294"); rect(x, y, w, h, "#191714");
        if (/torn open/.test(p.label ?? "") && i % 3 !== 1) { for (let j = 0; j < 7; j++) disc(x + w * r(), y + h * (0.55 + 0.45 * r()), n * (0.03 + 0.04 * r()), j % 3 ? "#8b8579" : "#d8cfb8"); continue; }   /* (its slab broken away, nobody in it) */
        g.fillStyle = "#b9b09a"; g.beginPath(); g.ellipse(x + w / 2, y + h / 2, w * (long ? 0.38 : 0.26), h * (long ? 0.26 : 0.38), 0, 0, Math.PI * 2); g.fill(); } break; }
    case "altar": { /* (a brown-grey board was painted as a table with a cloth: a thick pale stone table top, its moulded edge, two blocks meeting) */
      const S = "#a9aaa6", o = n * 0.09; rect(0, 0, W, H, "#5a5b5a"); rect(n * 0.02, n * 0.02, W - n * 0.04, H - n * 0.04, shade(S, 0.8)); rect(o, o, W - 2 * o, H - 2 * o, shade(S, 1.22)); for (let i = 0; i < W * H / (n * n) * 60; i++) disc(o + r() * (W - 2 * o), o + r() * (H - 2 * o), n * (0.008 + 0.014 * r()), shade(S, r() > 0.5 ? 0.9 : 1.38)); long ? line(W * 0.36, 0, W * 0.36, H, shade(S, 0.55), n * 0.025) : line(0, H * 0.36, W, H * 0.36, shade(S, 0.55), n * 0.025); break; }
    case "statue": { g.clearRect(0, 0, W, H); rect(0, 0, W, H, shade(col, 0.8)); disc(W / 2, H / 2, Math.min(W, H) * 0.32, shade(col, 1.15)); disc(W / 2, H * 0.4, Math.min(W, H) * 0.14, shade(col, 1.3)); break; }
    case "pillar": { g.clearRect(0, 0, W, H);
      if (p.post) { /* 0.16.0 (Fable review 71: read as one more stool): a square post's end grain, dark, its rings and a check across it */
        rect(0, 0, W, H, shade(col, 0.42)); rect(W * 0.1, H * 0.1, W * 0.8, H * 0.8, shade(col, 0.62)); g.strokeStyle = shade(col, 0.4); g.lineWidth = Math.max(1, W * 0.05); for (const q of [0.14, 0.28]) { g.beginPath(); g.arc(W / 2, H / 2, W * q, 0, Math.PI * 2); g.stroke(); } line(W * 0.5, H * 0.5, W * 0.86, H * 0.3, shade(col, 0.3), W * 0.05); break; }
      disc(W / 2, H / 2, W / 2, shade(col, 0.85)); disc(W / 2, H / 2, W * 0.4, shade(col, 1.1));
      if (/broken-off/.test(p.label ?? "")) { /* 0.15.0: its top gone: a ragged dark core, cracks out to the rim and chips fallen on it */
        g.fillStyle = shade(col, 0.55); g.beginPath(); for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2, R = W * (0.2 + r() * 0.17); g.lineTo(W / 2 + Math.cos(a) * R, H / 2 + Math.sin(a) * R); } g.closePath(); g.fill();
        for (let i = 0; i < 4; i++) { const a = r() * 7; line(W / 2 + Math.cos(a) * W * 0.2, H / 2 + Math.sin(a) * W * 0.2, W / 2 + Math.cos(a + 0.2) * W * 0.47, H / 2 + Math.sin(a + 0.2) * W * 0.47, shade(col, 0.4), n * 0.04); }
        for (let i = 0; i < 6; i++) disc(W * (0.25 + r() * 0.5), H * (0.25 + r() * 0.5), W * (0.03 + r() * 0.05), shade(col, 0.9 + r() * 0.45)); }
      break; }
    case "urn": { g.clearRect(0, 0, W, H); disc(W / 2, H / 2, W / 2, shade(col, 0.7)); disc(W / 2, H / 2, W * 0.42, shade(col, 1.05)); disc(W / 2, H / 2, W * 0.3, shade(col, 1.4)); disc(W / 2, H / 2, W * 0.2, "#1c1916"); break; }   /* (0.10.0: shoulder, pale rim, dark mouth) */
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
    case "cauldron": { g.clearRect(0, 0, W, H); disc(W / 2, H / 2, W / 2, "#2e3033"); const hot = burns(p, extra.dark); disc(W / 2, H / 2, W * 0.45, hot ? "#c8743a" : "#3a3632");
      for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2 * Math.PI / 3; line(W / 2, H / 2, W / 2 + Math.cos(a) * W * 0.47, H / 2 + Math.sin(a) * H * 0.47, "#3a3a3c", n * 0.05); }
      disc(W / 2, H / 2, W * 0.35, "#1e1f21"); disc(W / 2, H / 2, W * 0.26, hot ? "#3a3020" : "#2a2826"); break; }
    /* 0.11.1 (bug check, 3; MG-25): burning only where it burns (`burns`), in its own flame's colour (a defiled crypt's, `flame`); cold, a crust
       of grey ash; laid ready, crossed logs; and a candle stand is a stand of candles, not a bowl of coals */
    case "brazier": { g.clearRect(0, 0, W, H); const cx = W / 2, cy = H / 2, hot = burns(p, extra.dark), L = p.label ?? "";
      if (/toppled iron candlestick/.test(L)) { const a = [W * 0.14, H * 0.84], b = [W * 0.76, H * 0.24];   /* 0.22.0: lying where it fell, its round foot at one end, its three cups at the other, no candle left */
        disc(...a, W * 0.15, "#2a1d16"); disc(...a, W * 0.115, "#6d4630"); disc(...a, W * 0.04, "#2a1d16");
        line(...a, ...b, "#2a1d16", n * 0.075); line(...a, ...b, "#7a4a2c", n * 0.04); const u = [W * 0.17, H * 0.175]; line(b[0] - u[0], b[1] - u[1], b[0] + u[0], b[1] + u[1], "#2a1d16", n * 0.06); for (const q of [-1, 0, 1]) { disc(b[0] + q * u[0], b[1] + q * u[1], W * 0.085, "#2a1d16"); disc(b[0] + q * u[0], b[1] + q * u[1], W * 0.055, "#8a5a3c"); } break; }   /* (a fan of feet read as a pick) */
      if (/candle/.test(L)) { const one = /candlestick/.test(L), m = one ? 3 : /votive/.test(L) ? 8 : 5, R = W * (one ? 0.28 : 0.36), wreck = /wreck|broken|toppled/.test(L);
        for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5; line(cx, cy, cx + Math.cos(a) * W * 0.48, cy + Math.sin(a) * W * 0.48, "#2a2b2e", n * 0.045); }   /* its three feet */
        disc(cx, cy, W * (one ? 0.36 : 0.45), "#26272a"); disc(cx, cy, W * (one ? 0.31 : 0.4), "#4a4c51"); disc(cx, cy, W * 0.13, "#2c2d30");
        for (let i = 0; i < m; i++) { const a = (i / m) * 6.283 + 0.3, x = cx + Math.cos(a) * R * 0.82, y = cy + Math.sin(a) * R * 0.82, q = W * (one ? 0.1 : 0.085); if (wreck && i % 2) continue; disc(x, y, q * 1.25, "#1f2023"); disc(x, y, q, hot ? "#f1e7cc" : "#b9b09a"); disc(x, y, q * 0.45, hot ? p.flame ?? "#ffb52e" : "#2a2622"); }
        break; }
      disc(cx, cy, W / 2, "#2e3033");
      if (hot) { disc(cx, cy, W * 0.34, p.flame ?? "#c8743a"); if (p.flame) disc(cx, cy, W * 0.18, shade(p.flame, 1.9)); break; }
      disc(cx, cy, W * 0.4, "#1d1c1b");
      if (/stacked with wood/.test(L)) { for (const [a0, m] of [[0.2, 3], [1.75, 3]]) for (let i = 0; i < m; i++) { const o = (i - 1) * W * 0.17, c = Math.cos(a0), s = Math.sin(a0), l = W * (i === 1 ? 0.36 : 0.3); for (const [k, wd] of [["#3b2716", 0.15], [r() > 0.5 ? "#8a6540" : "#77532f", 0.11]]) line(cx - s * o - c * l, cy + c * o - s * l, cx - s * o + c * l, cy + c * o + s * l, k, W * wd); } break; }
      for (let i = 0; i < 26; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * W * 0.32; disc(cx + Math.cos(a) * q, cy + Math.sin(a) * q, W * (0.03 + 0.05 * r()), ["#4b4844", "#625e58", "#35322f", "#77726a"][Math.floor(r() * 4)]); } break; }
    /* 0.11.1 (bug check, 4): rows of benches, one about each square back from the face, each its seat and its back board away from the face, and
       the floor between them (one crooked line across a plank floor read as a timber platform) */
    case "pew": { g.clearRect(0, 0, W, H); const [L, A] = orient(p, g, W, H), rows = pewRows(A / n), d = A / rows, split = /split/.test(p.label ?? ""), own = /cushions/.test(p.label ?? "");
      for (let i = 0; i < rows; i++) { const y = i * d; if (split && i % 2 === hashOf(p.id) % 2) { g.save(); g.translate(L * 0.3, y + d * 0.4); g.rotate(0.22); rect(-L * 0.28, -d * 0.2, L * 0.56, d * 0.36, shade(col, 0.8)); g.restore(); continue; } rect(0, y + d * 0.14, L, d * 0.48, shade(col, 1.1)); rect(0, y, L, d * 0.16, shade(col, 0.5)); for (const x of [0, L - n * 0.09]) rect(x, y, n * 0.09, d * 0.64, shade(col, 0.6)); if (own && i === rows - 1) for (let u = n * 0.14; u + n * 0.4 < L; u += n * 0.5) rect(u, y + d * 0.2, n * 0.4, d * 0.34, "#9c3230"); }
      g.setTransform(1, 0, 0, 1, 0, 0); break; }
    /* 0.11.1 (bug check, 4): an upright water wheel from above: its two rims, the paddles between them closer together toward its ends, its axle */
    case "waterwheel": { g.clearRect(0, 0, W, H); const L = long ? W : H, A = long ? H : W, at = (u, v, l, a, c) => (long ? rect(u, v, l, a, c) : rect(v, u, a, l, c));
      for (let i = 0; i < 9; i++) { const u = L / 2 - Math.cos((Math.PI * (i + 0.5)) / 9) * L * 0.48; at(u - n * 0.06, A * 0.1, n * 0.12, A * 0.8, shade(col, 0.75 + 0.5 * Math.sin((Math.PI * (i + 0.5)) / 9))); }
      for (const v of [0.04, 0.86]) at(0, A * v, L, A * 0.1, shade(col, 0.6)); at(L / 2 - n * 0.12, 0, n * 0.24, A, "#3a3a3c"); break; }
    /* 0.11.1 (bug check, 14): a round wicker basket, its rim and its weave, black coal heaped in it */
    case "basket": { g.clearRect(0, 0, W, H); const cx = W / 2, cy = H / 2, R = W / 2; disc(cx, cy, R, shade(col, 0.6)); for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283; line(cx + Math.cos(a) * R * 0.78, cy + Math.sin(a) * R * 0.78, cx + Math.cos(a + 0.12) * R * 0.98, cy + Math.sin(a + 0.12) * R * 0.98, i % 2 ? shade(col, 1.3) : shade(col, 0.95), W * 0.07); }
      disc(cx, cy, R * 0.76, "#0c0c0d"); if (/coal/.test(p.label ?? "")) for (let i = 0; i < 30; i++) { const a = r() * 6.283, q = Math.sqrt(r()) * R * 0.66, s = W * (0.05 + r() * 0.05), x = cx + Math.cos(a) * q, y = cy + Math.sin(a) * q; disc(x, y, s, "#050505"); disc(x - s * 0.12, y - s * 0.12, s * 0.8, r() > 0.5 ? "#2c2d31" : "#1b1c1f"); disc(x - s * 0.35, y - s * 0.35, s * 0.24, "#8d929c"); } break; }
    case "ossuary": { rect(0, 0, W, H, "#5b4129"); for (let i = 0; i < 12; i++) disc(W * (0.08 + r() * 0.84), H * (0.2 + r() * 0.6), Math.min(W, H) * 0.25, r() > .7 ? "#e8e0cc" : "#d6ccb2"); break; }
    case "circle": { g.clearRect(0, 0, W, H); g.strokeStyle = col; g.lineWidth = n * 0.06; g.beginPath(); g.arc(W / 2, H / 2, Math.min(W, H) * 0.45, 0, Math.PI * 2); g.stroke(); g.beginPath(); g.arc(W / 2, H / 2, Math.min(W, H) * 0.36, 0, Math.PI * 2); g.stroke();
      /* (0.22.0: a five-pointed star is a sign of our own world: three hooked arms turning about an open eye, and strokes between the rings) */
      const R = Math.min(W, H), at = (a, q) => [W / 2 + Math.cos(a) * R * q, H / 2 + Math.sin(a) * R * q];
      for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * 2.0944; g.beginPath(); g.moveTo(...at(a, 0.1)); g.quadraticCurveTo(...at(a + 0.1, 0.3), ...at(a + 0.95, 0.31)); g.lineTo(...at(a + 0.8, 0.2)); g.stroke(); }
      g.beginPath(); g.ellipse(W / 2, H / 2, R * 0.1, R * 0.06, 0, 0, Math.PI * 2); g.stroke();
      for (let i = 0; i < 13; i++) { const a = i * 0.4833 + 0.1; g.beginPath(); g.moveTo(...at(a, 0.38)); g.lineTo(...at(a + (i % 3) * 0.05, 0.43)); g.stroke(); } break; }
    /* 0.8.0: a farm (site.mjs) */
    case "stall": {
      /* straw on the floor only: the plank sides, posts, manger and bucket are modelled (buildScene, builder detail slice 1) */
      rect(0, 0, W, H, "#c9ad6a"); for (let i = 0; i < 90; i++) { const x0 = r() * W, y0 = r() * H, a = r() * Math.PI; line(x0, y0, x0 + Math.cos(a) * n * 0.3, y0 + Math.sin(a) * n * 0.3, r() > .5 ? "#dcc27c" : "#a8894a", n * 0.025); }
      break; }
    case "grave": { /* (a plain grey slab was painted as a plank, a bedroll and a fire pit: a long low mound of bare dark earth, its headstone standing at the head. 0.20.1: its lighter brown and green blades were painted as straw, six of six; dark soil alone as a grave, six of six) */
      g.clearRect(0, 0, W, H); const L = Math.max(W, H), B = Math.min(W, H), old = /sunken|tilted/.test(p.label ?? ""), xy = (a, b) => (W > H ? [b, a] : [a, b]);
      g.fillStyle = "#4b3a29"; g.beginPath(); g.ellipse(...xy(B * 0.5, L * 0.58), ...xy(B * 0.39, L * 0.36), 0, 0, 7); g.fill();
      for (let i = 0; i < 420; i++) { const t = r() * 6.283, q = Math.sqrt(1 - i / 420), a = B * (0.5 + Math.cos(t) * q * 0.4), b = L * (0.58 + Math.sin(t) * q * 0.37), lit = 0.72 + 0.4 * (1 - q) + 0.16 * r(); disc(...xy(a, b), n * (0.035 + 0.03 * r()), shade(old ? "#5c4a35" : "#5c4732", lit)); }
      const tilt = old ? (r() - 0.5) * 0.4 : 0, c = Math.cos(tilt), d = Math.sin(tilt), box = (a, b, w, h, C) => { g.fillStyle = C; g.beginPath(); [[-w, -h], [w, -h], [w, h], [-w, h]].forEach(([x, y], i) => { const q = xy(B / 2 + a + x * c - y * d, L * 0.12 + b + x * d + y * c); i ? g.lineTo(...q) : g.moveTo(...q); }); g.closePath(); g.fill(); };
      box(0, n * 0.05, B * 0.36, L * 0.075, "#3c3a34"); box(0, 0, B * 0.36, L * 0.06, "#a5a29a"); box(0, -L * 0.03, B * 0.34, L * 0.014, "#c6c3ba"); if (old) for (let i = 0; i < 7; i++) disc(...xy(B * (0.22 + 0.56 * r()), L * (0.09 + 0.06 * r())), n * 0.03, "#7f8a52");
      break; }
    case "hay": case "bales": {
      /* bales in rows (straw-gold blocks with dark twine), or loose hay heaped */
      if (k.shape === "bales" || /bale|sheaves/.test(p.label ?? "")) { /* (oblong blocks were painted as crates and a bed, a neat row of hourglasses as patterned cloth: tied sheaves thrown down on loose straw, each at its own slant, every other one the other way round, their ears spread wide and ragged) */
        g.clearRect(0, 0, W, H); const col = /rotted|old/.test(p.label ?? "") ? "#777059" : p.color ?? "#c8a85a", U = long ? W : H, V = long ? H : W, m = Math.max(2, Math.round(U / (n * 0.36))), rows = Math.max(1, Math.round(V / (n * 0.95))), LL = V / rows, xy = (a, b) => (long ? [a, b] : [b, a]), stalk = (a, b, c, d, C, w) => line(...xy(a, b), ...xy(c, d), C, w);
        for (let i = 0; i < 260 * U * V / (n * n); i++) { const u = U * (0.04 + 0.92 * r()), v = V * (0.06 + 0.88 * r()), t = r() * 6.283, L = n * 0.09; stalk(u - Math.cos(t) * L, v - Math.sin(t) * L, u + Math.cos(t) * L, v + Math.sin(t) * L, shade(col, 0.42 + 0.3 * r()), n * 0.025); }
        for (let j = 0; j < rows; j++) for (const i of [...Array(m).keys()].sort((x, y) => (x * 7) % m - (y * 7) % m)) {
          const cu = (i + 0.5) * U / m, cv = (j + 0.5) * LL, t = (r() - 0.5) * 0.55, up = (i + j) % 2 ? 1 : -1, half = LL * (0.4 + 0.06 * r()), wide = n * 0.25;
          const at = (a, b) => { const q = b * up; return [Math.max(1, Math.min(U - 1, cu + a * Math.cos(t) - q * Math.sin(t))), Math.max(1, Math.min(V - 1, cv + a * Math.sin(t) + q * Math.cos(t)))]; };
          for (let s = 0; s < 110; s++) { const a = (r() - 0.5) * 2, e = 1 - 0.45 * Math.abs(a), c = shade(col, (0.6 + 0.7 * r()) * e), butt = at(a * wide * 0.5, -half * (0.85 + 0.15 * r())), tie = at(a * wide * 0.36, -half * 0.25), ear = at(a * wide * (0.8 + 0.3 * r()), half * (0.72 + 0.33 * r()));
            stalk(...butt, ...tie, c, n * 0.024); stalk(...tie, ...ear, c, n * 0.024); if (s % 3 === 0) stalk(...ear, ...at(a * wide * 1.02, half * 0.7), shade(col, 0.72), n * 0.045); }
          stalk(...at(-wide * 0.4, -half * 0.25), ...at(wide * 0.4, -half * 0.25), "#5a3f1c", n * 0.05); }
        break; }
      rect(0, 0, W, H, shade(col, 0.5)); const bw = n * 0.7, bh = n * 0.4;   /* (0.10.0: smooth yellow blocks came back as planks: straw ends all over each bale, dark gaps between, stalks loose on top) */
      const stalk = (x0, y0, a, L, c) => line(x0, y0, x0 + Math.cos(a) * L, y0 + Math.sin(a) * L, c, n * 0.014);
      for (let y = 0; y < H; y += bh) for (let x = ((y / bh) % 2) * bw / 2 - bw / 2; x < W; x += bw) { rect(x + n * 0.025, y + n * 0.025, bw - n * 0.05, bh - n * 0.05, r() > .5 ? col : shade(col, 1.12));
        for (let i = 0; i < 26; i++) stalk(x + n * 0.05 + r() * (bw - n * 0.18), y + n * 0.05 + r() * (bh - n * 0.1), (r() - 0.5) * 1.1, n * 0.09, r() > .5 ? shade(col, 1.3) : shade(col, 0.66));
        for (const f of [0.33, 0.66]) line(x + bw * f, y + n * 0.02, x + bw * f, y + bh - n * 0.02, "#5a4722", n * 0.025); }
      for (let i = 0; i < 18; i++) stalk(r() * W, r() * H, r() * Math.PI, n * 0.2, shade(col, 1.35));
      break; }
    case "haystack": { /* (a disc with a dark middle was painted as a wheel or a lid: a round rick, straw combed down all round from its peak, lit on one side, its edge ragged) */
      g.clearRect(0, 0, W, H); const R = W / 2, cs = [col, shade(col, 1.2), shade(col, 0.8), shade(col, 1.05)]; disc(R, R, R * 0.86, shade(col, 0.5));
      for (let i = 0; i < 1500; i++) { const f = 1 - i / 1500, t = r() * 6.283, q = f * R * 0.86, L = R * (0.12 + 0.12 * r()), b = t + (r() - 0.5) * 0.7, lit = 1 - 0.28 * Math.sin(t + 0.8) - 0.12 * f; line(R + Math.cos(t) * q, R + Math.sin(t) * q, R + Math.cos(t) * q + Math.cos(b) * L, R + Math.sin(t) * q + Math.sin(b) * L, shade(cs[i % 4], lit), n * 0.022); }
      for (let i = 0; i < 40; i++) { const t = r() * 6.283; line(R, R, R + Math.cos(t) * R * 0.16 * r(), R + Math.sin(t) * R * 0.16 * r(), shade(col, 1.35), n * 0.022); } break; }
    case "well": { g.clearRect(0, 0, W, H);
      if (/hand pump/.test(p.label ?? "")) { /* (0.20.0: a pump by a trough was drawn as a second, smaller well): a square stone slab, the iron barrel on it, its spout and its long handle */
        rect(W * 0.06, H * 0.06, W * 0.88, H * 0.88, "#4e4a44"); rect(W * 0.1, H * 0.1, W * 0.8, H * 0.8, "#8f897e"); line(W * 0.5, H * 0.1, W * 0.5, H * 0.9, "#6f6a60", n * 0.02); line(W * 0.1, H * 0.5, W * 0.9, H * 0.5, "#6f6a60", n * 0.02);
        const iron = /rust/.test(p.label) ? "#6e4a34" : "#3c4146"; line(W * 0.5, H * 0.5, W * 0.12, H * 0.5, iron, n * 0.1); line(W * 0.5, H * 0.5, W * 0.9, H * 0.22, iron, n * 0.055); disc(W / 2, H / 2, W * 0.17, "#24282c"); disc(W / 2, H / 2, W * 0.12, iron); break; } disc(W / 2, H / 2, W / 2, shade(col, 0.9)); disc(W / 2, H / 2, W * 0.34, "#1d2a30"); line(W * 0.08, H / 2, W * 0.92, H / 2, "#6a4a2c", n * 0.1); rect(W * 0.44, H * 0.4, W * 0.12, H * 0.2, "#7a5a3a"); break; }
    case "cart": {
      /* a cart from above (0.20.0, third review: it read as a flat board with notches): the bed of planks inside its rails, the wheels standing out edge-on at its sides on their
         axle, two thin shafts reaching out at one end; a wagon has two axles, a coach a closed roof and a driver's seat */
      g.clearRect(0, 0, W, H); const lab = p.label ?? "", X = W >= H, L = X ? W : H, A = X ? H : W, wood = shade(col, 1.15), iron = "#2a2622";
      if (p.face === "n") g.transform(1, 0, 0, -1, 0, H); else if (p.face === "w") g.transform(-1, 0, 0, 1, W, 0);   /* (its pole or shafts lie toward its face; toward the south or the east when it has none) */
      const bar = (u, v, l, a, c) => (X ? rect(u, v, l, a, c) : rect(v, u, a, l, c));
      const four = /wagon|coach/.test(lab), broke = /wreck|broken/.test(lab), end = L * 0.7, v0 = A * 0.17, va = A * 0.66;
      if (broke && four) { drawWreck(g, lab, X, L, A, n, r, col); break; }
      for (const u of four ? [end * 0.2, end * 0.8] : [end * 0.5]) { bar(u - n * 0.05, A * 0.04, n * 0.1, A * 0.92, "#4a3420"); for (const v of broke ? [0] : [0, A * 0.89]) { const wl = Math.min(end * (four ? 0.3 : 0.5), n * 0.95); bar(u - wl / 2, v, wl, A * 0.11, iron); bar(u - wl / 2 + n * 0.05, v + A * 0.03, wl - n * 0.1, A * 0.05, "#7a5a3a"); bar(u - n * 0.07, v - A * 0.005, n * 0.14, A * 0.12, "#5a4a3a"); } }
      /* (0.20.0, ninth review: a coach is drawn by a pair or more): one pole and its crossbar; a cart keeps its two shafts */
      if (four) { bar(end * 0.94, A * 0.5 - n * 0.045, L - end * 0.94, Math.max(3, n * 0.09), "#6a4a2c"); bar(end + (L - end) * 0.35, A * 0.12, n * 0.09, A * 0.76, "#6a4a2c"); }
      else { for (const v of [A * 0.3, A * 0.66]) bar(end * 0.94, v, L - end * 0.94, Math.max(2, n * 0.07), "#6a4a2c"); bar(L - n * 0.22, A * 0.27, n * 0.08, A * 0.46, "#6a4a2c"); }
      bar(end * 0.02, v0, end * 0.96, va, shade(col, 0.55)); bar(end * 0.02 + n * 0.07, v0 + n * 0.07, end * 0.96 - n * 0.14, va - n * 0.14, wood);
      const m = Math.max(3, Math.round((va - n * 0.14) / (n * 0.2))); for (let i = 1; i < m; i++) bar(end * 0.02 + n * 0.07, v0 + n * 0.07 + (va - n * 0.14) * i / m, end * 0.96 - n * 0.14, Math.max(1, n * 0.025), shade(col, 0.72));
      if (/covered cart/.test(lab) && !broke) { const aged = /peeling|cracked/.test(lab), c = aged ? "#7d7862" : "#b9ae93", u0 = end * 0.03, ul = end * 0.76; bar(u0, v0 - A * 0.02, ul, va + A * 0.04, shade(c, 0.6)); bar(u0 + n * 0.06, v0 + n * 0.04, ul - n * 0.12, va - n * 0.08, c); bar(u0 + n * 0.12, v0 + va * 0.4, ul - n * 0.24, va * 0.2, shade(c, 1.3)); bar(end * 0.83, v0 + va * 0.12, n * 0.3, va * 0.76, "#3a2a1e");
        if (aged) { for (let i = 0; i < 16; i++) disc(...(X ? [u0 + ul * r(), v0 + va * r()] : [v0 + va * r(), u0 + ul * r()]), n * (0.05 + 0.08 * r()), i % 2 ? "rgba(60,66,42,.4)" : "rgba(40,34,26,.35)"); /* (mould, and a rent with a hoop showing) */ bar(u0 + ul * 0.5, v0 + va * 0.1, ul * 0.26, va * 0.36, "#241a12"); bar(u0 + ul * 0.62, v0 + va * 0.1, n * 0.05, va * 0.36, "#8a7a62"); } }
      else if (/coach/.test(lab) && !broke) { /* a closed body from above (36 free drafts, 2026-12-24: a red-brown roof came back as a cart of planks in 12 of 12): no board shows; a round-cornered roof of dark green
          lacquer, domed (lighter to its middle), a gilt line round it, two trunks strapped on behind, the coachman's padded seat and two lamps before it */
        const u0 = end * 0.02, ul = end * 0.8, av = v0 - A * 0.05, ah = va + A * 0.1, box = (u, v, l, a, q, c) => { g.fillStyle = c; g.beginPath(); X ? g.roundRect(u, v, l, a, q) : g.roundRect(v, u, a, l, q); g.fill(); };
        box(u0, av, ul, ah, n * 0.26, "#0f1c15"); box(u0 + n * 0.04, av + n * 0.04, ul - n * 0.08, ah - n * 0.08, n * 0.23, "#b08d3e"); box(u0 + n * 0.075, av + n * 0.075, ul - n * 0.15, ah - n * 0.15, n * 0.2, "#1f3a2b");
        for (let i = 1; i < 8; i++) box(u0 + n * (0.075 + 0.045 * i), av + n * (0.075 + 0.045 * i), ul - n * (0.15 + 0.09 * i), ah - n * (0.15 + 0.09 * i), n * 0.18, `rgba(150,190,160,${0.05})`);
        for (const [q, c] of [[0.16, "#6b4326"], [0.54, "#7c5230"]]) { box(u0 + n * 0.16, av + ah * q, n * 0.42, ah * 0.3, n * 0.04, c); bar(u0 + n * 0.32, av + ah * q, n * 0.06, ah * 0.3, "#2c1c10"); }
        box(end * 0.85, v0 + va * 0.08, n * 0.34, va * 0.84, n * 0.1, "#1a120d"); box(end * 0.85 + n * 0.05, v0 + va * 0.14, n * 0.24, va * 0.72, n * 0.08, "#5e2323"); for (const v of [av - A * 0.01, av + ah - n * 0.09]) box(u0 + ul - n * 0.04, v, n * 0.1, n * 0.1, n * 0.05, "#d8b45a"); }
      if (/canvas cover/.test(lab)) { /* a carrier's wagon: pale canvas over its hoops, its open end toward the shafts */
        const cl = end * 0.72, c = "#cfc6ae"; bar(end * 0.01, v0 - A * 0.04, cl, va + A * 0.08, shade(c, 0.72)); bar(end * 0.01 + n * 0.04, v0 - A * 0.01, cl - n * 0.08, va + A * 0.02, c); bar(end * 0.01 + n * 0.04, v0 + va * 0.36, cl - n * 0.08, va * 0.28, "#e6dec8"); for (let i = 1; i < 5; i++) bar(end * 0.01 + cl * i / 5, v0 - A * 0.03, n * 0.05, va + A * 0.06, "#a89e84"); }
      break; }
    case "muck": if (/\bold\b/.test(p.label ?? "")) { /* years on: a low green mound of nettles, dark earth showing at its edge */
      g.clearRect(0, 0, W, H); g.fillStyle = "#4a4630"; g.beginPath(); g.ellipse(W / 2, H / 2, W * 0.47, H * 0.44, 0, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < 90; i++) { const a = r() * Math.PI * 2, q = Math.sqrt(r()) * 0.42, x = W * (0.5 + Math.cos(a) * q), y = H * (0.5 + Math.sin(a) * q), t = r() * Math.PI * 2; for (const k of [0, 2.1, 4.2]) line(x, y, x + Math.cos(t + k) * n * 0.1, y + Math.sin(t + k) * n * 0.1, r() > 0.5 ? "#5f7a36" : "#47602a", n * 0.035); } break; }
      { g.clearRect(0, 0, W, H); g.fillStyle = shade(col, 0.9); g.beginPath(); g.ellipse(W / 2, H / 2, W * 0.48, H * 0.46, 0, 0, Math.PI * 2); g.fill(); /* (0.10.0: pale dots came back as fruit. Forkfuls of dark dung with short straws in it, lighter toward its top) */
        for (let i = 0; i < 70; i++) { const a = r() * 7, q = Math.sqrt(1 - i / 70) * 0.4; g.fillStyle = shade(col, 0.6 + 0.6 * (i / 70) + 0.25 * r()); g.beginPath(); g.ellipse(W * (0.5 + Math.cos(a) * q), H * (0.5 + Math.sin(a) * q), n * (0.1 + 0.08 * r()), n * 0.07, r() * 3, 0, 7); g.fill(); }
        for (let i = 0; i < 80; i++) { const a = r() * 7, q = Math.sqrt(r()) * 0.42, x = W * (0.5 + Math.cos(a) * q), y = H * (0.5 + Math.sin(a) * q), t = r() * 3; line(x, y, x + Math.cos(t) * n * 0.13, y + Math.sin(t) * n * 0.13, r() > 0.5 ? "#a58d55" : "#7d6838", n * 0.018); } break; }
    case "plough": { /* 0.21.0 (the owner took the old one for something else, and the painter made it a two-ended fork): a swing plough from above. From the back: two long handles curving
         together to the beam, the pale mouldboard twisting off to one side with its pointed iron share, the beam running on, a small wheel and the draught hook at its nose */
      const broke = /split|rusted through/.test(p.label ?? "");
      g.clearRect(0, 0, W, H); const alongX = W >= H, L = alongX ? W : H, A = alongX ? H : W, P = (u, v) => (alongX ? [u * L, v * A] : [v * A, u * L]);
      const path = (pts, c, w, o = 0) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = "round"; g.beginPath(); pts.forEach((q, i) => { const [x, y] = P(q[0], q[1]); if (!i) g.moveTo(x + o, y + o); else if (q.length > 2) { const [cx, cy] = P(q[2], q[3]); g.quadraticCurveTo(cx + o, cy + o, x + o, y + o); } else g.lineTo(x + o, y + o); }); g.stroke(); };
      const face = (pts, c, edge) => { g.beginPath(); pts.forEach((q, i) => { const [x, y] = P(q[0], q[1]); if (!i) g.moveTo(x, y); else if (q.length > 2) g.quadraticCurveTo(...P(q[2], q[3]), x, y); else g.lineTo(x, y); }); g.closePath(); g.fillStyle = c; g.fill(); g.strokeStyle = edge; g.lineWidth = n * 0.025; g.stroke(); };
      const arms = [[[0.02, 0.1], [0.42, 0.44, 0.2, 0.12]], [[0.02, 0.86], [0.42, 0.52, 0.2, 0.82]]], beam = broke ? [[0.36, 0.48], [0.62, 0.42]] : [[0.36, 0.48], [0.95, 0.4, 0.7, 0.5]]; if (broke) arms.pop();   /* (a left farm's: one handle gone, the beam snapped and its end lying askew) */
      for (const q of [...arms, beam]) path(q, "rgba(20,12,6,.45)", n * 0.13, n * 0.05);
      face([[0.36, 0.5], [0.66, 0.52], [0.5, 0.97, 0.6, 0.72], [0.36, 0.78, 0.38, 0.92]], "#a88a5e", "#4a331d");
      face([[0.54, 0.5], [0.8, 0.56], [0.56, 0.8]], broke ? "#7a4a2c" : "#9aa0a8", broke ? "#3a2114" : "#33363b"); if (!broke) path([[0.57, 0.56], [0.76, 0.57]], "#d3d8de", n * 0.03);
      for (const q of arms) { path(q, shade(col, 0.6), n * 0.12); path(q, shade(col, 1.15), n * 0.075); } path([[0.17, 0.2], [0.17, 0.76]], shade(col, 0.9), n * 0.05);
      path(beam, shade(col, 0.55), n * 0.17); path(beam, shade(col, 1.2), n * 0.11);
      path([[0.62, 0.28], [0.68, 0.52]], "#5a5f66", n * 0.05); path([[0.86, 0.22], [0.86, 0.64]], "#2c1c10", n * 0.12); path([[0.86, 0.24], [0.86, 0.62]], "#8a6239", n * 0.06); path([[0.95, 0.4], [0.985, 0.4]], "#5a5f66", n * 0.07); g.lineCap = "butt"; break; }
    case "barrow": { /* (0.20.0, fifth review: a box and a dot): a tray narrowing to its wheel, two handles behind */
      g.clearRect(0, 0, W, H); const alongX = W >= H, L = alongX ? W : H, A = alongX ? H : W, P = (u, v) => (alongX ? [u, v] : [v, u]), poly = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([u, v], i) => g[i ? "lineTo" : "moveTo"](...P(u, v))); g.closePath(); g.fill(); };
      for (const v of [0.14, 0.86]) poly([[0, A * v - n * 0.035], [L * 0.8, A * (v < 0.5 ? 0.4 : 0.6) - n * 0.035], [L * 0.8, A * (v < 0.5 ? 0.4 : 0.6) + n * 0.035], [0, A * v + n * 0.035]], shade(col, 1.25));
      poly([[L * 0.26, A * 0.04], [L * 0.74, A * 0.24], [L * 0.74, A * 0.76], [L * 0.26, A * 0.96]], shade(col, 1.35)); poly([[L * 0.32, A * 0.15], [L * 0.69, A * 0.31], [L * 0.69, A * 0.69], [L * 0.32, A * 0.85]], shade(col, 0.55));
      poly([[L * 0.78, A * 0.42], [L, A * 0.42], [L, A * 0.58], [L * 0.78, A * 0.58]], "#2a1e14"); break; }
    case "bin": { border(shade(col, 0.6), n * 0.08); rect(n * 0.1, n * 0.1, W - n * 0.2, H - n * 0.2, "#c8a85a"); for (let i = 0; i < 40; i++) disc(n * 0.12 + r() * (W - n * 0.24), n * 0.12 + r() * (H - n * 0.24), n * 0.025, "#a8883a"); for (let i = 1; i < 3; i++) line(W * i / 3, 0, W * i / 3, H, shade(col, 0.6), n * 0.05); break; }
    /* castles part 2 (slice A): a spiral stair from above, wedge steps round a newel post rising clockwise (darker as they go down), its
       open side (p.face) the way on; a straw pallet; an iron ring in a cell's wall */
    case "spiral": {
      /* builder detail, slice 1: wedge treads rising clockwise round the newel from the open side (p.face), each a little lighter than the
         last, the highest the lightest; where the stair passes over its own foot a dark gap, so the turn reads */
      g.clearRect(0, 0, W, H); rect(0, 0, W, H, shade(col, 0.6)); const cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.48, far = W + H, land = 0.8, steps = 10, gap = 0.45;   /* (0.10.0: 0.22 was so thin the draft painter closed it twice out of twice) */
      const start = { e: 0, s: Math.PI / 2, w: Math.PI, n: -Math.PI / 2 }[p.face ?? "s"] + land / 2 + gap, sweep = (2 * Math.PI - gap - land) / steps;
      g.fillStyle = "#0b0a09"; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, far, start - gap - 0.02, start + 0.02); g.closePath(); g.fill();
      /* (0.10.0, a tower's drafts: thin black joints on an even disc came back as a cart wheel. Each wedge its own stone, a worn pale nosing at
         its edge and its shadow falling soft on the step below; a thick newel of one round stone. At the lowest floor (`foot`) there is nothing
         under the way in: its first step, not a hole) */
      const foot = /foot/.test(String(p.label ?? "")); if (foot) { g.fillStyle = shade(col, 0.2); g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, far, start - gap - 0.02, start + 0.02); g.closePath(); g.fill(); }
      for (let i = 0; i < steps; i++) { const a0 = start + i * sweep, a1 = a0 + sweep, tone = Math.pow(0.42 + (0.62 * i) / (steps - 1), 2.2) * (0.92 + 0.16 * r()), wedge = (b0, b1, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, far, b0, b1); g.closePath(); g.fill(); };
        wedge(a0, a1, shade(col, tone)); wedge(a0, a0 + 0.07, shade(col, tone * 1.35)); wedge(a1 - 0.13, a1, shade(col, tone * 0.62)); wedge(a1 - 0.05, a1, shade(col, tone * 0.36));
        for (let j = 0; j < 7; j++) { const a = a0 + 0.1 + r() * (sweep - 0.25), q = R * (0.35 + 0.6 * r()); disc(cx + Math.cos(a) * q, cy + Math.sin(a) * q, n * 0.014, shade(col, tone * (0.7 + 0.7 * r()))); } }
      /* (second drafts: a disc of spokes still read as a wheel. The treads run out to the turret's own square walls, and the stair comes up to
         a flat landing at the doorway, two or three flags of the floor) */
      { const a0 = start - gap - land, a1 = start - gap; g.fillStyle = shade(col, 1.12); g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, far, a0, a1); g.closePath(); g.fill(); g.strokeStyle = shade(col, 0.6); g.lineWidth = n * 0.035; for (const q of [0.62, 0.98]) { g.beginPath(); g.moveTo(cx + Math.cos(a0) * R * q / Math.cos(land / 2), cy + Math.sin(a0) * R * q / Math.cos(land / 2)); g.lineTo(cx + Math.cos(a1) * R * q / Math.cos(land / 2), cy + Math.sin(a1) * R * q / Math.cos(land / 2)); g.stroke(); } }
      g.strokeStyle = shade(col, 0.3); g.lineWidth = n * 0.05; g.strokeRect(0, 0, W, H); disc(cx + n * 0.02, cy + n * 0.03, R * 0.24, shade(col, 0.22)); disc(cx, cy, R * 0.21, shade(col, 0.85)); disc(cx - n * 0.02, cy - n * 0.02, R * 0.14, shade(col, 1.15)); break; }
    case "straw": { rect(0, 0, W, H, "#c8a85a"); for (let i = 0; i < 70; i++) { const x0 = r() * W, y0 = r() * H, a = r() * Math.PI; line(x0, y0, x0 + Math.cos(a) * n * 0.25, y0 + Math.sin(a) * n * 0.25, r() > .5 ? "#a8883a" : "#e0c47a", n * 0.025); } break; }
    case "lantern": { rect(0, 0, W, H * 0.3, "#2e2e30"); if (p.lit !== false) { disc(W / 2, H * 0.62, Math.min(W, H) * 0.42, "#2e2e30"); disc(W / 2, H * 0.62, Math.min(W, H) * 0.26, "#ffcf70"); } break; }   /* Fable review 24 (A1-5) */
    case "ring": { rect(0, 0, W, H, "#4a4a4e"); g.strokeStyle = "#2a2a2e"; g.lineWidth = n * 0.05; g.beginPath(); g.arc(W / 2, H / 2, Math.min(W, H) * 0.35, 0, Math.PI * 2); g.stroke(); break; }
    case "privy": {
      /* 0.20.0 (the free paintings: a plain brown square came out a stone block or a box of sand): a little shed is seen by its roof, two boarded slopes, one
         in the light, a ridge board between them and the eaves' dark edge; a castle's garderobe is a seat indoors, as it was */
      if (p.kind === "garderobe") { border(); break; }
      const L = long ? W : H, A = long ? H : W, at = (u, v, a, b, c) => (long ? rect(u, v, a, b, c) : rect(v, u, b, a, c)), m = Math.max(4, Math.round(L / (n * 0.24)));
      for (let i = 0; i < m; i++) for (const e of [0, 1]) at((i * L) / m, e ? A / 2 : 0, L / m + 1, A / 2 + 1, shade(col, (e ? 0.72 : 1.45) * (i % 2 ? 0.93 : 1.05)));
      for (let i = 1; i < m; i++) at((i * L) / m - n * 0.012, 0, n * 0.024, A, shade(col, 0.42));
      at(0, A / 2 - n * 0.055, L, n * 0.11, shade(col, 1.9)); at(0, A / 2 + n * 0.055, L, n * 0.03, shade(col, 0.3)); border(shade(col, 0.4), n * 0.05); break; }
    default: border();
  }
}

const mat = (color, extra = {}) => new T.MeshStandardMaterial({ color: new T.Color(color), roughness: 0.9, metalness: 0, ...extra });
function box(w, h, d, m, x, y, z, { cast = true, receive = true } = {}) {
  const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), m); mesh.position.set(x, y, z); mesh.castShadow = cast; mesh.receiveShadow = receive; return mesh;
}
/** Builder detail, slice 2: piece `p`'s own frame in feet, as `orient` draws it: L along its back, A out to its face; `part` adds a box u0..u1
    along, v0..v1 out, y0..y1 high (always inside the piece); `at` the world x, z of a point; `ns` whether v runs along the map's y. */
/** How many rows of pews a block `deep` squares deep holds: a seat, its back and room for knees take about a square. */
export const pewRows = deep => Math.max(1, Math.round(deep));
function partOf(p, scene) {
  const F = SQ_FT, f = p.face ?? (p.w >= p.h ? "s" : "e"), ns = f === "s" || f === "n", x0 = p.x * F, z0 = p.y * F, w = p.w * F, d = p.h * F;
  const at = (u, v) => ns ? [x0 + u, f === "s" ? z0 + v : z0 + d - v] : [f === "e" ? x0 + v : x0 + w - v, z0 + u];
  const part = (u0, u1, v0, v1, y0, y1, m, o) => { const [X, Z] = at((u0 + u1) / 2, (v0 + v1) / 2); scene.add(box(ns ? u1 - u0 : v1 - v0, y1 - y0, ns ? v1 - v0 : u1 - u0, m, X, (y0 + y1) / 2, Z, o)); };
  return { L: ns ? w : d, A: ns ? d : w, part, at, ns };
}
/** A small canvas texture drawn by `draw(g, size)`, for the modelled goods' surfaces (hay, staves, mail) */
function canvasMat(doc, draw, extra = {}) {
  const c = doc.createElement("canvas"); c.width = c.height = 128; draw(c.getContext("2d"), 128, rng(5));
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return mat("#ffffff", { map: t, ...extra });
}
/** 0.20.1: a piece drawn by things.mjs: its drawing laid flat at its height on a clear sheet, over a plain body where it has one. */
function layThing(p, it, scene, doc, floor, place, base, hgt, table = null) {
  const n = 128, F = SQ_FT, ns0 = p.face ? p.face === "n" || p.face === "s" : p.w >= p.h;
  /* half the thickness of the wall it hangs on: a solid ring's face is the room's own edge */
  const e = ns0 ? (p.face === "n" ? p.y + p.h : p.y) : p.face === "w" ? p.x + p.w : p.x, mid = ns0 ? p.x + p.w / 2 : p.y + p.h / 2;
  const on = it.hung ? segments(floor).find(q => q.type !== "door" && (ns0 ? Math.abs(q.a[1] - q.b[1]) < 1e-6 && Math.abs(q.a[1] - e) < 0.12 && mid >= Math.min(q.a[0], q.b[0]) - 0.01 && mid <= Math.max(q.a[0], q.b[0]) + 0.01 : Math.abs(q.a[0] - q.b[0]) < 1e-6 && Math.abs(q.a[0] - e) < 0.12 && mid >= Math.min(q.a[1], q.b[1]) - 0.01 && mid <= Math.max(q.a[1], q.b[1]) + 0.01)) : null;
  const b = thingBox(p, it, on ? (WALL_T[on.kind] ?? WALL_T.outer) / 2 / F : 0), dx = table ? table[0] - p.x - p.w / 2 : 0, dy = table ? table[1] - p.y - p.h / 2 : 0; if (it.key === "chair") b.face = chairFace(p, floor.pieces); else if (table) b.face = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "e" : "w") : dy > 0 ? "s" : "n"; else if (!b.face) b.face = b.w >= b.h ? "s" : "e";   /* (a seat faces its table) */
  const seated = it.hung && floor.pieces.some(q => q !== p && ["chair", "stool", "bench", "settle"].includes(q.kind) && q.x < b.x + b.w && q.x + q.w > b.x && q.y < b.y + b.h && q.y + q.h > b.y);   /* (a banner behind the high table's chairs lay over them) */
  const cv = doc.createElement("canvas"); cv.width = Math.max(8, Math.round(b.w * n)); cv.height = Math.max(8, Math.round(b.h * n)); const g = cv.getContext("2d"), [L, A] = orient(b, g, cv.width, cv.height);
  drawThing(b, it, g, L, A, n, rng(hashOf(p.id ?? p.label)), place.lived === false);
  const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; const m = new T.Mesh(new T.PlaneGeometry(b.w * F, b.h * F), mat("#ffffff", { map: tx, transparent: true, alphaTest: 0.35 }));
  m.rotation.x = -Math.PI / 2; m.position.set((b.x + b.w / 2) * F, it.hung ? (seated ? 1.3 : Math.max(base + hgt * it.lift, 8.6)) : base + Math.max(0.15, hgt * it.lift) + 0.03, (b.y + b.h / 2) * F); m.castShadow = !it.hung; m.receiveShadow = !it.hung;   /* (hung: over the shelf or the hearth below it, which hid it) */ scene.add(m);
  if (["washstand", "dressing", "spinet", "fourposter", "twotier", "linen", "butt"].includes(it.key)) { const c = mat(shade(p.color ?? "#6b4a2c", 0.6)); scene.add(box(p.w * F - 0.1, hgt * it.lift, p.h * F - 0.1, c, (p.x + p.w / 2) * F, base + hgt * it.lift / 2, (p.y + p.h / 2) * F)); }
}
/** 0.22.0: a piece of holy ground (holydraw.mjs): its drawing on a clear sheet at its height, over a plain body where it stands up. */
function layHoly(p, it, scene, doc, base, hgt) {
  const n = 128, F = SQ_FT, tx = clearSheet(p.w, p.h, n, doc, (g, W, H) => drawHoly(p, g, W, H, n, rng(hashOf(p.id ?? p.label)))), m = new T.Mesh(new T.PlaneGeometry(p.w * F, p.h * F), mat("#ffffff", { map: tx, transparent: true, alphaTest: 0.35 }));
  m.rotation.x = -Math.PI / 2; m.position.set((p.x + p.w / 2) * F, base + Math.max(0.09, hgt * it.lift) + 0.03, (p.y + p.h / 2) * F); m.castShadow = it.lift > 0; m.receiveShadow = true; scene.add(m);
  if (it.body) scene.add(box(p.w * F * 0.7, hgt, p.h * F * 0.7, mat(shade(p.color ?? "#8f897c", 0.6)), (p.x + p.w / 2) * F, base + hgt / 2, (p.y + p.h / 2) * F));
}
/** A clear texture of `w` by `h` squares drawn by `draw(g, W, H)`. */
function clearSheet(w, h, n, doc, draw) {
  const c = doc.createElement("canvas"); c.width = Math.max(8, Math.round(w * n)); c.height = Math.max(8, Math.round(h * n)); draw(c.getContext("2d"), c.width, c.height);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
/** 0.21.1: a camp's whole ground as one sheet, past the map's edges as far as the picture's padding. Its colours are laid as they are, with no light of
    ours on them: they carry their own. */
function layCampGround(place, pad, scene, doc) {
  const F = SQ_FT, more = { x: Math.ceil((pad.cols - place.cols) / 2 + 0.5), y: Math.ceil((pad.rows - place.rows) / 2 + 0.5) }, cols = place.cols + 2 * more.x, rows = place.rows + 2 * more.y, n = 64, cv = doc.createElement("canvas"); cv.width = cols * n; cv.height = rows * n; drawGround(cv, place, more, n);
  const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4; const m = new T.Mesh(new T.PlaneGeometry(cols * F, rows * F), new T.MeshBasicMaterial({ map: tx, toneMapped: false })); m.rotation.x = -Math.PI / 2; m.position.set((place.cols / 2) * F, 0, (place.rows / 2) * F); scene.add(m);
}
/** One of a camp's things: its drawing on a clear sheet at its height, its own soft shadow drawn with it. */
function layCampThing(p, D, scene, doc, base, hgt) {
  const F = SQ_FT, cv = doc.createElement("canvas"), { w, h } = drawCampThing(cv, p, 96), tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4;
  const m = new T.Mesh(new T.PlaneGeometry(w * F, h * F), new T.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false, toneMapped: false })); m.rotation.x = -Math.PI / 2;
  const y = base + (D.lift ?? hgt); m.position.set((p.x + p.w / 2) * F, y + 0.05 + (p.x + p.w / 2 + p.y) * 0.0004, (p.y + p.h / 2) * F); m.renderOrder = 10 + y + (p.y + p.h) * 0.001; scene.add(m);
}
function topMaterial(p, doc, extra) {
  const n = 128, W = Math.max(8, Math.round(p.w * n)), H = Math.max(8, Math.round(p.h * n)), c = doc.createElement("canvas"); c.width = W; c.height = H;
  drawTop(p, c.getContext("2d"), W, H, n, extra);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
  return mat("#ffffff", { map: t, transparent: kindOf(p).round || kindOf(p).shape === "candle", alphaTest: 0.5, ...(p.glow ? { emissive: new T.Color(p.glow), emissiveIntensity: 0.12, emissiveMap: t } : {}) });
}

/* ---------- keeps (keep.mjs): a tower house's thick walls and its yard wall ---------- */
/** One stone's colours by means: the tower's and, rougher, the yard wall's (a grand one's paler than the ground, as its words say). 0.13.0: a
    tower's top lies clearly lighter than its flags and the grass; the means are told by hue and by the stones' size (`STONES`), not by darkness. */
const KEEP_STONE = { humble: ["#c5b89c", "#7d7566"], comfortable: ["#bcbcb8", "#77746c"], grand: ["#dcd2bd", "#cfc6b4"] };
/** A tower's stones by means, in pixels of the texture: [least height, more, least width, more]; "rough" the yard wall's. */
const STONES = { humble: [12, 14, 13, 26], comfortable: [18, 22, 20, 44], grand: [24, 24, 34, 58], rough: [14, 16, 14, 24] };
/** Squares to a side of the masonry's texture: wider on a stained wall, so its stains don't come round again every few squares. */
const masonrySpan = old => (old ? 17 : 3);
/** The top of a solid wall cut across: stones of every size laid in rough lime, never a grid of flags. */
function masonryCanvas(col, size, old, doc) {
  const rough = size === "rough", [h0, h1, w0, w1] = STONES[size] ?? STONES.comfortable, S = 128 * masonrySpan(old), c = doc.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d"), r = rng(hashOf(col + rough));   /* (`old`: a place left for years, its lime washed out, lichen and damp on the stones) */
  g.fillStyle = shade(col, old ? 0.36 : 0.5); g.fillRect(0, 0, S, S);
  for (let y = 0; y < S;) { const hh = Math.min(S - y, h0 + r() * h1); for (let x = -r() * 20; x < S;) { const w = w0 + r() * w1, j = () => (r() - 0.5) * (rough ? 7 : 5);
      g.fillStyle = shade(col, (old ? 0.68 : 0.72) + r() * (old ? 0.42 : 0.5)); g.beginPath(); g.moveTo(x + 2 + j(), y + 2 + j() / 2); g.lineTo(x + w - 2 + j(), y + 2 + j() / 2); g.lineTo(x + w - 2 + j(), y + hh - 2 + j() / 2); g.lineTo(x + 2 + j(), y + hh - 2 + j() / 2); g.closePath(); g.fill(); x += w; } y += hh; }
  if (old) for (let i = 0; i < 440; i++) { const x = r() * S, y = r() * S, q = 8 + r() * r() * 58, f = ["74,96,40", "72,64,50", "88,104,52"][i % 3], n = 7 + Math.floor(r() * 8);
    for (let k = 0; k < n; k++) { const px = x + (r() - 0.5) * q * 1.7, py = y + (r() - 0.5) * q * 1.7, pr = q * (0.2 + r() * 0.35); for (const dx of px < pr ? [0, S] : px > S - pr ? [0, -S] : [0]) for (const dy of py < pr ? [0, S] : py > S - pr ? [0, -S] : [0]) { const s = g.createRadialGradient(px + dx, py + dy, pr * 0.3, px + dx, py + dy, pr); s.addColorStop(0, `rgba(${f},.27)`); s.addColorStop(1, `rgba(${f},0)`); g.fillStyle = s; g.beginPath(); g.arc(px + dx, py + dy, pr, 0, 7); g.fill(); } } }
  return c;
}
/** A keep's trodden paths, all of them on one clear sheet over the map (`paths` in squares, whole squares side by side): one worn track with a
    ragged soft edge, its corners rounded, never slabs laid square by square. */
function pathSheet(place, paths, tone, doc, past = false) {
  const n = 32, c = doc.createElement("canvas"); c.width = place.cols * n; c.height = place.rows * n; const g = c.getContext("2d"), r = rng(hashOf(`paths|${paths.length}|${place.cols}`)), col = shade(COLORS.path, tone);
  const on = (x, y) => (past && (x < 0 || y < 0 || x > place.cols || y > place.rows)) || paths.some(p => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h), spots = [];
  for (const p of paths) for (let x = p.x + 0.125; x < p.x + p.w; x += 0.25) for (let y = p.y + 0.125; y < p.y + p.h; y += 0.25) if ([[-0.3, 0], [0.3, 0], [0, -0.3], [0, 0.3]].every(([a, b]) => on(x + a, y + b))) spots.push([x, y]);
  const disc = (x, y, q, a, f) => { g.globalAlpha = a; g.fillStyle = f; g.beginPath(); g.arc(x * n, y * n, q * n, 0, 7); g.fill(); };
  for (const [q, a] of [[0.42, 0.22], [0.36, 0.45], [0.29, 1]]) for (const [x, y] of spots) disc(x + (r() - 0.5) * 0.1, y + (r() - 0.5) * 0.1, q * (0.88 + 0.24 * r()), a, col);
  for (const [x, y] of spots) for (let i = 0; i < 5; i++) disc(x + (r() - 0.5) * 0.6, y + (r() - 0.5) * 0.6, 0.015 + 0.035 * r(), 0.6, shade(col, 0.72 + 0.5 * r()));
  /* (0.21.0: nobody has crossed a left farm's yard for years: grass and weeds come up through it in patches, thinnest where the ways ran) */
  if (place.lived === false) { const q = spots.filter(() => r() < 0.09), hue = ["#6f8a44", "#7f9a50", "#5e7a3a", "#8d9a58"];
    for (const [x, y] of q) { const k = 0.3 + 0.7 * r(); for (let i = 0; i < 14; i++) { const a = r() * 6.283, d = k * Math.sqrt(r()); disc(x + Math.cos(a) * d, y + Math.sin(a) * d, 0.06 + 0.13 * r(), 0.35, hue[Math.floor(r() * 4)]); } g.globalAlpha = 0.85; g.lineWidth = n * 0.03; for (let i = 0; i < 9; i++) { const a = r() * 6.283, d = k * Math.sqrt(r()), X = x + Math.cos(a) * d, Y = y + Math.sin(a) * d; g.strokeStyle = hue[Math.floor(r() * 4)]; for (let j = 0; j < 4; j++) { const b = r() * 6.283; g.beginPath(); g.moveTo(X * n, Y * n); g.lineTo((X + Math.cos(b) * 0.14) * n, (Y + Math.sin(b) * 0.14) * n); g.stroke(); } } } }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return mat("#ffffff", { map: t, transparent: true });
}
/** Draws a keep's stone: `block` a box of solid masonry (squares), its top the cut stone laid true to the map so neighbours join. */
function keepStone(place, scene, doc, [atX, atY] = [0, 0]) {
  const F = SQ_FT, [tower, yard] = KEEP_STONE[place.brief?.means] ?? KEEP_STONE.comfortable, cv = {}, old = place.lived === false, span = masonrySpan(old), side = { t: mat(shade(tower, 0.75)), y: mat(shade(yard, 0.75)) };
  const flags = (r, map, y) => { const m = new T.Mesh(new T.PlaneGeometry(r.w * F, r.h * F), mat("#ffffff", { map })); m.rotation.x = -Math.PI / 2; m.position.set((r.x + r.w / 2) * F, y + 0.03, (r.y + r.h / 2) * F); m.receiveShadow = true; scene.add(m); };
  const block = (x, y, w, h, y0, y1, kind = "t", tone = 1) => {
    const base = (cv[kind] ??= Object.assign(new T.CanvasTexture(masonryCanvas(kind === "t" ? tower : yard, kind === "t" ? place.brief?.means : "rough", old, doc)), { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, colorSpace: T.SRGBColorSpace })), t = base.clone();   /* (a clone shares the picture: sent to the graphics card once, not once a block) */
     t.repeat.set(w / span, h / span); t.offset.set(((x + atX) / span) % 1, (-(y + atY + h) / span) % 1);
    const v = Math.max(0, Math.min(255, Math.round(255 * tone))).toString(16).padStart(2, "0"), m = new T.Mesh(new T.BoxGeometry(w * F, y1 - y0, h * F), [side[kind], side[kind], mat(`#${v}${v}${v}`, { map: t }), side[kind], side[kind], side[kind]]);
    m.position.set((x + w / 2) * F, (y0 + y1) / 2, (y + h / 2) * F); m.castShadow = m.receiveShadow = true; scene.add(m); return m; };
  block.flags = flags; block.scene = scene; block.doc = doc; return block;
}
/** 0.16.0 (Fable review 71): a castle's curtain is one stone with its towers, so its wall top leans to their colour. */
/** Lichen and damp over a stretch of wall top left for years, `w` by `h` squares, as on the rings' masonry; clear between. */
function mossOver(w, h, seed, doc) {
  const k = 32, c = doc.createElement("canvas"); c.width = w * k; c.height = h * k; const g = c.getContext("2d"), r = rng(hashOf(`moss|${seed}`));
  for (let i = 0; i < w * h * 1.4; i++) { const x = r() * c.width, y = r() * c.height, q = (0.08 + r() * r() * 0.5) * k, f = ["74,96,40", "72,64,50", "88,104,52"][i % 3];
    for (let j = 0, n = 6 + Math.floor(r() * 7); j < n; j++) { const px = x + (r() - 0.5) * q * 1.7, py = y + (r() - 0.5) * q * 1.7, pr = q * (0.25 + r() * 0.4), s = g.createRadialGradient(px, py, pr * 0.3, px, py, pr); s.addColorStop(0, `rgba(${f},.27)`); s.addColorStop(1, `rgba(${f},0)`); g.fillStyle = s; g.fillRect(px - pr, py - pr, 2 * pr, 2 * pr); } }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
function stoneTint(place) { const c = new T.Color((KEEP_STONE[place.brief?.means] ?? KEEP_STONE.comfortable)[0]), b = new T.Color(COLORS.walltop); return c.setRGB(Math.min(1.7, c.r / b.r), Math.min(1.7, c.g / b.g), Math.min(1.7, c.b / b.b)); }
/** A keep's solid room (a run of the tower's wall, the yard wall under its walk, a gate tower's flank): a block of masonry as high as the
    walls, a slot through it at a slit or small window, its top broken off at every height in a ruin. */
function solidRun(r, floor, block, yard = null) {
  const kind = r.ring || r.bld === "tower" ? "t" : "y", H0 = floor.below ? 9.4 : WALL_H.outer, along = r.w >= r.h, n = along ? r.w : r.h, rs = rng(hashOf(r.id));
  const at = i => (along ? [r.x + i, r.y, 1, 1] : [r.x, r.y + i, 1, 1]);
  const win = i => { const [x, y] = at(i); return floor.openings.find(o => o.kind === "window" && o.inner && (o.a[1] === o.b[1] ? Math.min(o.a[0], o.b[0]) === x && (o.a[1] === y || o.a[1] === y + 1) : Math.min(o.a[1], o.b[1]) === y && (o.a[0] === x || o.a[0] === x + 1))); };
  if (floor.ruin) { const share = floor.ruin === "fallen" ? 0.35 : 0.55;
    for (let i = 0; i < n; i++) { const [x, y] = at(i), w = win(i);
      /* (0.16.0, Fable review 75: a slit in a tower's broken ring is still a dark cut between its cheeks) */
      if (w && r.ring) { const h = w.a[1] === w.b[1], g = w.slit ? 0.3 : 0.6, e = (1 - g) / 2; for (const u of [0, 1 - e]) { const q = share + rs() * 0.42; h ? block(x + u, y, e, 1, 0, H0 * q, kind, 0.64 + q * 0.5) : block(x, y + u, 1, e, 0, H0 * q, kind, 0.64 + q * 0.5); }
        h ? block(x + e, y, g, 1, 0, 3, kind, 0.5) : block(x, y + e, 1, g, 0, 3, kind, 0.5); continue; }
      for (const [dx, dy] of [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5]]) { const q = w ? 0.3 : share + rs() * 0.42; block(x + dx, y + dy, 0.5, 0.5, 0, H0 * q, kind, 0.64 + q * 0.5); } }
    return; }
  let from = 0; const lay = (a, b) => { if (b > a) { const [x, y] = at(a); along ? block(x, y, b - a, 1, 0, H0, kind) : block(x, y, 1, b - a, 0, H0, kind); } };
  for (let i = 0; i < n; i++) { const o = win(i); if (!o) continue; lay(from, i); from = i + 1; const [x, y] = at(i), h = o.a[1] === o.b[1], g = o.slit ? 0.3 : 0.6, e = (1 - g) / 2;
    /* the slot runs through the wall, from face to face: its cheeks full height, its sill three feet up, a dark (a slit) or glazed line across it */
    for (const u of [0, 1 - e]) h ? block(x + u, y, e, 1, 0, H0, kind) : block(x, y + u, 1, e, 0, H0, kind);
    h ? block(x + e, y, g, 1, 0, 3, kind, 0.62) : block(x, y + e, 1, g, 0, 3, kind, 0.62);
    /* 0.10.0: a small window (no slit) shows its wooden frame and pale pane at the wall's outer face, as a window seat's does */
    if (!o.slit) { const in0 = h ? o.a[1] === y : o.a[0] === x, v = (h ? y : x) + (in0 ? 0.76 : 0.24), u = (h ? x : y) + 0.5, F = SQ_FT; for (const [l, t, y1, c] of [[g, 0.3, 3.4, COLORS.frame], [g - 0.14, 0.13, 3.55, o.glazing === "shutters" ? "#3a2c1e" : COLORS.glass], ...(o.glazing === "small" ? [[g - 0.14, 0.02, 3.65, "#33373b"]] : [])]) block.scene.add(box((h ? l : t) * F, 0.3, (h ? t : l) * F, mat(c), (h ? u : v) * F, y1, (h ? v : u) * F, { cast: false }));
      if (o.glazing === "small") for (let i = 1; i < 4; i++) { const w = u - (g - 0.14) / 2 + (i * (g - 0.14)) / 4; block.scene.add(box((h ? 0.02 : 0.13) * F, 0.3, (h ? 0.13 : 0.02) * F, mat("#33373b"), (h ? w : v) * F, 3.65, (h ? v : w) * F, { cast: false })); } } }
  lay(from, n);
  /* seen from above the yard wall's walk keeps its flags, and its battlements on the outer side (0.10.0, second drafts: in the yard's own
     photograph the walk its words tell of was a bare rubble wall, and was painted as one) */
  const Y = floor.below ?? yard; if (Y && (r.id.startsWith("yardwall") || (r.purpose === "gate" && !r.bld)) && n > 1) { const out = along ? (r.y + 0.5 < Y.y || r.y > Y.y + Y.h - 1 ? (r.y > Y.y ? 1 : -1) : 0) : r.x > Y.x ? 1 : -1, o = out > 0 ? 0.78 : 0;
    const tex = floorTexture("stone", 5, block.doc); tex.repeat.set(r.w / 2, r.h / 2); block.flags(r, tex, H0);
    const top = (u, v, y, tone) => (along ? block(r.x + u, r.y + o, v - u, 0.22, H0, y, kind, tone) : block(r.x + o, r.y + u, 0.22, v - u, H0, y, kind, tone));
    top(0, n, H0 + 0.7, 0.66); for (let i = 0; i < n; i++) top(i + 0.2, i + 0.8, H0 + 1.4, 1.2); }
}
/** The yard under a keep's upper levels, seen from above: the yard wall's top and its walk, the gate, and everything that stands in the yard,
    at its own depth and dimmed as the ground there is. */
function yardBelow(place, floor, scene, doc) {
  const g = place.keepGround ?? place.floors[0], drop = -(floor.elev ?? 10), at = floor.at ?? [0, 0], inR = p => g.rooms.some(r => p.x + p.w / 2 > r.x && p.x + p.w / 2 < r.x + r.w && p.y + p.h / 2 > r.y && p.y + p.h / 2 < r.y + r.h);
  const sub = { ...g, below: place.keep.yard, doc, elev: 0, outside: "yard", roofs: [], lights: [], walls: g.walls.filter(w => w.kind === "barmkin"), openings: g.openings.filter(o => o.pair === "yard-gate" || o.broken),
    rooms: g.rooms.filter(r => r.bld !== "tower" && (r.solid || (r.purpose === "gate" && !r.bld))).map(r => ({ ...r, solid: true })), pieces: g.pieces.filter(p => !inR(p) && p.kind !== "chimney") };
  const S = buildScene({ ...place, frames: undefined, yard: {} }, sub, doc).scene, G = new T.Group(), dim = new Set();
  for (const c of [...S.children]) G.add(c);
  G.traverse(o => { for (const m of [o.material].flat()) if (m?.color && !dim.has(m)) { dim.add(m); m.color.multiplyScalar(0.55); } });
  G.position.set(-at[0] * SQ_FT, drop, -at[1] * SQ_FT); scene.add(G);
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
function slopeTex(L, D, tone, poly, doc, cover = "shingles", lean = false, old = false) {
  if (cover !== "shingles") return coverTex(L, D, tone, poly, doc, cover, lean, old);
  const k = Math.min(12, 2048 / Math.max(L, D)), W = Math.max(8, Math.ceil(L * k)), H = Math.max(8, Math.ceil(D * k)), c = doc.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d"), col = shade(COLORS.roof, tone), Y = t => H - t * k, r = rng(hashOf(`${L}|${D}|${tone}`));
  g.fillStyle = col; g.fillRect(0, 0, W, H);
  /* (0.10.0, the 0.9.2 drafts: joints as dark as the courses read as paving or a deck. 0.14.0, Fable: joints too faint read as plain planks or iron
     sheet. So each shingle is a split board of its own width and tone, its butt a little above or below its neighbours', the joint a fine line
     lighter than the course's shadow) */
  for (let t = 0, i = 0; t < D; t += 1.15, i++) for (let s = -r() * 0.8; s < L;) { const w = 0.5 + r() * 0.6, q = 0.84 + r() * 0.34, y = t + (r() - 0.5) * 0.2;
    g.fillStyle = shade(col, q); g.fillRect(s * k, Y(t + 1.3), w * k, 1.3 * k + (t - y) * k); g.fillStyle = shade(col, q * 1.22); g.fillRect(s * k, Y(y) - k * 0.3, w * k, k * 0.16);
    g.fillStyle = shade(col, 0.42); g.fillRect(s * k, Y(y) - k * 0.12, w * k, k * 0.24); g.fillStyle = shade(col, 0.6); g.fillRect((s + w) * k - k * 0.05, Y(t + 1.15), k * 0.1, 1.05 * k); s += w; }
  const fall = g.createLinearGradient(0, 0, 0, H); fall.addColorStop(0, "rgba(255,240,220,.1)"); fall.addColorStop(1, "rgba(0,0,0,.28)"); if (old) oldRoof(g, W, H, k, cover, r); g.fillStyle = fall; g.fillRect(0, 0, W, H);   /* darker down the fall */
  g.fillStyle = shade(col, 0.5); g.fillRect(0, Y(0.6), W, k * 0.6);
  g.strokeStyle = shade(col, 0.42); g.lineWidth = k * 0.4; g.beginPath(); poly.slice(1).forEach(([s, t], i) => i ? g.lineTo(s * k, Y(t)) : g.moveTo(s * k, Y(t))); g.lineTo(poly[0][0] * k, Y(poly[0][1])); g.stroke();
  const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; return mat("#ffffff", { map: tx });
}
/** The same slope in a keep's own covering: stone slabs (thick, of every width, the courses deep at the eave and shallower up to the ridge),
    slates (small and even) or thatch (straw combed down the fall). Each slope one even tone (`tone`), its eave in shade. */
/* 0.14.0 (what 30 roofs by map makers and in photographs show, docs/features/render.md): clay tiles in small courses, each its own tone; boards
   side by side down the fall in two tiers, dark gaps between; reed greyer and closer than straw, its eave cut straight; turf in tufts inside a
   kerb of stones; packed earth, pale and flat (`flatRoof`). */
const COVER_COL = { slabs: "#7d7a72", slate: "#5f6a74", thatch: "#a88e54", tile: "#96543d", board: "#8b7c69", reed: "#8f8264", sod: "#8a8244", earth: "#a8967a" };
/* a slope's own pattern: `s` along the eave, `t` up to the ridge, both in feet */
const COVER_DRAW = {
  tile(g, L, D, k, Y, col, r) { for (let t = 0, i = 0; t < D; t += 1.05, i++) { for (let s = (i % 2) * -0.4; s < L; s += 0.8) { g.fillStyle = shade(col, 0.8 + r() * 0.42); g.fillRect(s * k, Y(t + 1.05), 0.8 * k, 1.05 * k); g.fillStyle = shade(col, 0.5); g.fillRect((s + 0.8) * k - k * 0.05, Y(t + 1.05), k * 0.09, 1.05 * k); }
      g.fillStyle = shade(col, 1.3); g.fillRect(0, Y(t) - k * 0.24, L * k, k * 0.13); g.fillStyle = shade(col, 0.42); g.fillRect(0, Y(t) - k * 0.09, L * k, k * 0.2); } },
  board(g, L, D, k, Y, col, r) { const mid = D * 0.5; for (const [lo, hi] of D > 5 ? [[0, mid], [mid, D]] : [[0, D]]) for (let s = 0; s < L;) { const w = Math.min(L - s, 0.85 + r() * 0.75), foot = lo ? lo - r() * 0.7 : 0, q = 0.82 + r() * 0.36;
      g.fillStyle = shade(col, q); g.fillRect(s * k, Y(hi), w * k, (hi - foot) * k);
      for (let i = 0; i < 3; i++) { g.fillStyle = shade(col, q * (0.86 + r() * 0.2)); g.fillRect((s + 0.12 + r() * Math.max(0.1, w - 0.3)) * k, Y(hi), k * 0.07, (hi - foot) * k); }
      g.fillStyle = shade(col, 0.3); g.fillRect((s + w) * k - k * 0.09, Y(hi), k * 0.17, (hi - foot) * k); if (lo) { g.fillStyle = shade(col, 0.34); g.fillRect(s * k, Y(foot) - k * 0.02, w * k, k * 0.24); } s += w; } },
  reed(g, L, D, k, Y, col, r) { for (let s = 0; s < L; s += 0.9 + r() * 0.8) { g.fillStyle = shade(col, 0.72 + r() * 0.12); g.fillRect(s * k, 0, k * (0.12 + r() * 0.16), g.canvas.height); }
    for (let i = 0; i < L * D * 7; i++) { const s = r() * L, t = r() * D, l = 1 + r() * 1.6; g.strokeStyle = shade(col, 0.78 + r() * 0.42); g.lineWidth = k * 0.06; g.beginPath(); g.moveTo(s * k, Y(t)); g.lineTo((s + (r() - 0.5) * 0.1) * k, Y(t - l)); g.stroke(); } },
  sod(g, L, D, k, Y, col, r) { for (let i = 0; i < L * D * 0.08; i++) { /* patches: dry, mossy and fresh, each a cloud of small clumps with no edge of its own */
      const s0 = r() * L, t0 = r() * D, R = 1 + r() * 2.2, c = ["rgba(184,164,94,.2)", "rgba(46,60,26,.2)", "rgba(148,158,84,.18)"][Math.floor(r() * 3)]; for (let j = 0; j < R * R * 9; j++) { const a = r() * 7, d = R * Math.sqrt(r()) * (0.6 + r() * 0.6); g.fillStyle = c; g.beginPath(); g.ellipse((s0 + Math.cos(a) * d) * k, Y(t0 + Math.sin(a) * d), (0.15 + r() * 0.3) * k, (0.1 + r() * 0.2) * k, r() * 3, 0, 7); g.fill(); } }
    for (let i = 0; i < L * D * 9; i++) { const s = r() * L, t = r() * D, a = (r() - 0.5) * 1.6; g.strokeStyle = r() < 0.25 ? shade("#b8a45e", 0.7 + r() * 0.5) : shade(col, 0.6 + r() * 0.8); g.lineWidth = k * 0.07; g.beginPath(); g.moveTo(s * k, Y(t)); g.lineTo((s + a * 0.35) * k, Y(t - 0.35 - r() * 0.4)); g.stroke(); } }
};
/** Years with nobody there, over a slope already drawn: greyed all over, moss in soft clumps, and dark patches where it has worn thin or slipped. */
function oldRoof(g, W, H, k, cover, r) {
  g.fillStyle = "rgba(98,99,90,.52)"; g.fillRect(0, 0, W, H);
  for (let i = 0; i < (W * H) / (k * k * 26); i++) { const x = r() * W, y = r() * H, R = (0.7 + r() * 1.7) * k, moss = r() < 0.6; for (let j = 0; j < 26; j++) { const a = r() * 7, d = R * Math.sqrt(r()); g.fillStyle = moss ? "rgba(78,92,44,.3)" : "rgba(34,28,20,.3)"; g.beginPath(); g.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, (0.15 + r() * 0.35) * k, (0.12 + r() * 0.25) * k, r() * 3, 0, 7); g.fill(); } }
}
function coverTex(L, D, tone, poly, doc, cover, lean = false, old = false) {
  const k = Math.min(14, 2048 / Math.max(L, D)), W = Math.max(8, Math.ceil(L * k)), H = Math.max(8, Math.ceil(D * k)), c = doc.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d"), col = shade(COVER_COL[cover], tone * 1.15), Y = t => H - t * k, r = rng(hashOf(`${cover}|${L}|${D}|${tone}`));
  g.fillStyle = col; g.fillRect(0, 0, W, H);
  if (COVER_DRAW[cover]) COVER_DRAW[cover](g, L, D, k, Y, col, r);
  else if (cover === "thatch") for (let i = 0; i < L * D * 5; i++) { const s = r() * L, t = r() * D, l = 0.8 + r() * 1.4; g.strokeStyle = shade(col, 0.6 + r() * 0.75); g.lineWidth = k * 0.09; g.beginPath(); g.moveTo(s * k, Y(t)); g.lineTo((s + (r() - 0.5) * 0.25) * k, Y(t - l)); g.stroke(); }
  else for (let t = 0; t < D;) { const d = cover === "slate" ? 0.8 : lean ? 2.4 - 1.5 * (t / D) : 1.9 - 0.95 * (t / D);
      for (let s = -r(); s < L;) { const w = cover === "slate" ? 0.8 : d * (0.8 + r() * 0.8), q = 0.84 + r() * 0.34;
        g.fillStyle = shade(col, q); g.fillRect(s * k, Y(t + d), w * k, d * k); g.fillStyle = shade(col, q * 1.3); g.fillRect(s * k, Y(t) - k * 0.26, w * k, k * 0.14); g.fillStyle = shade(col, 0.34); g.fillRect((s + w) * k - k * 0.07, Y(t + d), k * 0.14, d * k); s += w; }
      g.fillStyle = shade(col, 0.3); g.fillRect(0, Y(t) - k * 0.1, W, k * 0.22); t += d; }
  if (old) oldRoof(g, W, H, k, cover, r);
  const fall = g.createLinearGradient(0, 0, 0, H); for (const [at, q] of lean ? [[0, "rgba(255,250,236,.14)"], [0.35, "rgba(255,250,236,.04)"], [0.6, "rgba(0,0,0,.05)"], [1, "rgba(0,0,0,.3)"]] : [[0, "rgba(0,0,0,0)"], [0.8, "rgba(0,0,0,.04)"], [1, "rgba(0,0,0,.3)"]]) fall.addColorStop(at, q);   /* (a lean-to's one slope has no other side to tell it from a floor: a little paler at the wall, a little darker at the eaves; 0.13.0: no steeper than that, or the ramp itself reads as light from the wall's side) */   /* (Fable, second look: a ramp to a pale ridge on both sides read as a barrel; a slope is a plane, one even tone, its eave alone in shade) */ g.fillStyle = fall; g.fillRect(0, 0, W, H);
  /* the eave: a turf roof's kerb of flat stones; a reed roof's cut edge, one dark straight band; straw's ragged fringe is its strokes */
  if (cover === "sod") for (let s = 0; s < L;) { const w = Math.min(L - s, 0.9 + r() * 1.1), q = 0.85 + r() * 0.4; g.fillStyle = shade("#5d574c", tone); g.fillRect(s * k, Y(0.95), w * k, 0.95 * k); g.fillStyle = shade("#97907f", tone * q); g.fillRect((s + 0.05) * k, Y(0.88), (w - 0.12) * k, 0.72 * k); s += w; }
  if (cover === "reed") { g.fillStyle = shade(col, 0.42); g.fillRect(0, Y(0.5), W, k * 0.5); }
  g.strokeStyle = shade(col, 0.3); g.lineWidth = k * 0.4; g.beginPath(); poly.slice(1).forEach(([s, t], i) => i ? g.lineTo(s * k, Y(t)) : g.moveTo(s * k, Y(t))); g.lineTo(poly[0][0] * k, Y(poly[0][1])); g.stroke();
  const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; return mat("#ffffff", { map: tx });
}
/** How far one slope runs from its eave, in feet, on a roof `La` along its ridge by `Lb` across: a gable's always to the middle, also when its
    ridge is set across the longer side (0.13.0: it stopped short there and left a gap at the ridge). */
export const slopeDepth = (form, La, Lb) => (form === "leanto" ? Lb : (form === "hip" ? Math.min(Lb, La) : Lb) / 2);

/** A pitched roof (`r.form`: gable, hip or leanto) as real faces in the roof's own rectangle, its ridge just under the old slab's top (a
    storey down, `below`): a gable two slopes meeting at a ridge cap with its gable ends, a hip four faces, a lean-to one slope from its high
    edge (where this floor's rooms stand against it: the taller wall) with the flashing along it. The ridge runs along `r.ridge` where the
    builder set it (a castle's), else along the longer side. */
function pitchedRoof(r, floor, scene, doc, old = false) {
  const F = SQ_FT, x0 = r.x * F, z0 = r.y * F, top = -1.35 - 10 * ((r.below ?? 1) - 1), { form, high, along } = roofShape(r, floor), cover = coveringOf(r), base = COVER_COL[cover] ?? COLORS.roof;   /* (0.9.2: the words read the same shape) */
  /* the roof's own frame: a along the ridge, b across it; P to the world (x, y, z) */
  const La = (along ? r.w : r.h) * F, Lb = (along ? r.h : r.w) * F, P = (a, b, y) => (along ? [x0 + a, y, z0 + b] : [x0 + b, y, z0 + a]);
  const D0 = slopeDepth(form, La, Lb), rise = Math.min(4, D0 * (form === "leanto" ? 0.35 : 0.6)), eave = top - rise;
  /* one slope: its eave from O along sd, rising along td for D feet to the ridge; its tone by whether it faces the sun (`SUN`) */
  const slope = (O, sd, td, L, D, poly) => {
    const w = along ? [td[0], td[1]] : [td[1], td[0]], tone = 0.85 - 0.3 * Math.sign(w[0] * SUN.x + w[1] * SUN.z);   /* (slice 2, B1-2: whichever way it faces, the shaded slope about two thirds as bright to the eye, not a pit) */
    const at = ([s, t]) => P(O[0] + s * sd[0] + t * td[0], O[1] + s * sd[1] + t * td[1], eave + (rise * t) / D);
    scene.add(face(poly.map(at), poly.map(([s, t]) => [s / L, t / D]), slopeTex(L, D, tone, poly, doc, cover, form === "leanto", old)));
  };
  const cap = (a0, a1, b) => { const [cx, , cz] = P((a0 + a1) / 2, b, 0), L = Math.max(0.6, a1 - a0);
    scene.add(box(along ? L : 1.2, 0.3, along ? 1.2 : L, mat(old ? "#5d5a4c" : cover === "shingles" ? shade(COLORS.roof, 0.3) : shade(base, { tile: 1.22, reed: 0.5, board: 1.12, sod: 1.12 }[cover] ?? 0.95)), cx, top + 0.1, cz, { receive: false }));
    if (cover === "slabs" || cover === "slate" || cover === "tile" || cover === "sod") for (let a = a0 + 1.8; a < a1 - 0.4; a += 1.8) { const [jx, , jz] = P(a, b, 0); scene.add(box(along ? 0.12 : 1.2, 0.02, along ? 1.2 : 0.12, mat(shade(base, 0.4)), jx, top + 0.27, jz, { cast: false })); } };
  if (form === "leanto") {
    const hiB = high === "n" || high === "w" ? 0 : Lb;
    hiB ? slope([0, 0], [1, 0], [0, 1], La, Lb, [[0, 0], [La, 0], [La, Lb], [0, Lb]]) : slope([La, Lb], [-1, 0], [0, -1], La, Lb, [[0, 0], [La, 0], [La, Lb], [0, Lb]]);
    cap(0, La, hiB ? Lb - 0.45 : 0.45); return;
  }
  const h = D0, end = form === "hip" ? h : 0;
  slope([0, 0], [1, 0], [0, 1], La, h, [[0, 0], [La, 0], [La - end, h], [end, h]]);
  slope([La, Lb], [-1, 0], [0, -1], La, h, [[0, 0], [La, 0], [La - end, h], [end, h]]);
  if (form === "hip") { slope([0, Lb], [0, -1], [1, 0], Lb, h, [[0, 0], [Lb, 0], [Lb / 2, h]]); slope([La, 0], [0, 1], [-1, 0], Lb, h, [[0, 0], [Lb, 0], [Lb / 2, h]]); }
  else for (const a of [0, La]) scene.add(face([P(a, 0, eave), P(a, Lb, eave), P(a, Lb / 2, top)], [[0, 0], [1, 0], [0.5, 1]], mat(shade(base, 0.55))));   /* the gable ends */
  if (La - 2 * end > 0.01) cap(end, La - end, Lb / 2);
}

/** 0.14.0: an earth roof: flat, pale and smooth, a low rim of darker mud brick round it that throws its own shade. The ends of its beams stand out
    through the wall in a row along the long sides, and a wooden spout or two past them: what tells a roof from a walled yard or a room (Fable). */
function flatRoof(r, floor, scene, doc) {
  const F = SQ_FT, W = r.w * F, D = r.h * F, x = (r.x + r.w / 2) * F, z = (r.y + r.h / 2) * F, top = -1.9 - 10 * ((r.below ?? 1) - 1), col = COVER_COL.earth, k = Math.min(12, 2048 / Math.max(W, D)), q = rng(hashOf(`earth|${W}|${D}`));
  const c = doc.createElement("canvas"); c.width = Math.ceil(W * k); c.height = Math.ceil(D * k); const g = c.getContext("2d"); g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
  for (let i = 0; i < W * D * 0.06; i++) { const R = (2 + q() * 4) * k, x0 = q() * c.width, y0 = q() * c.height, gr = g.createRadialGradient(x0, y0, 0, x0, y0, R), pale = q() < 0.5; gr.addColorStop(0, pale ? "rgba(255,240,205,.12)" : "rgba(80,58,30,.09)"); gr.addColorStop(1, pale ? "rgba(255,240,205,0)" : "rgba(80,58,30,0)"); g.fillStyle = gr; g.fillRect(x0 - R, y0 - R, 2 * R, 2 * R); }
  for (let i = 0; i < W * D * 3; i++) { g.fillStyle = q() < 0.5 ? "rgba(255,244,215,.16)" : "rgba(70,50,28,.14)"; g.fillRect(q() * c.width, q() * c.height, k * 0.14, k * 0.1); }
  /* the beams under it show as faint even ridges, which no trodden yard has */
  const long = W >= D; for (let u = 1.5; u < (long ? W : D); u += 3) { g.fillStyle = "rgba(255,250,236,.09)"; long ? g.fillRect((u - 0.5) * k, 0, 0.9 * k, c.height) : g.fillRect(0, (u - 0.5) * k, c.width, 0.9 * k); g.fillStyle = "rgba(50,40,28,.12)"; long ? g.fillRect((u + 0.4) * k, 0, 0.5 * k, c.height) : g.fillRect(0, (u + 0.4) * k, c.width, 0.5 * k); }
  const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; const side = mat(shade(col, 0.6)), m = new T.Mesh(new T.BoxGeometry(W, 1, D), [side, side, mat("#ffffff", { map: tx }), side, side, side]);
  m.position.set(x, top - 0.5, z); m.castShadow = m.receiveShadow = true; scene.add(m);
  const rim = mat("#8c6a48"), t = 0.9; for (const [w, d, cx, cz] of [[W, t, x, z - D / 2 + t / 2], [W, t, x, z + D / 2 - t / 2], [t, D, x - W / 2 + t / 2, z], [t, D, x + W / 2 - t / 2, z]]) scene.add(box(w, 1, d, rim, cx, top + 0.5, cz));
  /* the beams run across the short way, so their ends show on the long sides; none where a wall or room of this floor stands */
  const wide = W >= D, n = Math.max(2, Math.round((wide ? W : D) / 3)), beam = mat("#4a321e"), spout = mat("#7d6242");
  for (const e of [-1, 1]) for (let i = 0; i < n; i++) { const u = -0.5 + (i + 0.5) / n, drain = (i === 1 || i === n - 2) && n > 4, out = drain ? 2.6 : 1.7, bx = wide ? x + u * W : x + e * (W / 2 + out / 2), bz = wide ? z + e * (D / 2 + out / 2) : z + u * D;
    if (roomAt(floor, bx / F, bz / F)) continue; scene.add(box(wide ? 0.75 : out, 0.6, wide ? out : 0.75, drain ? spout : beam, bx, top - 0.5, bz)); if (drain) scene.add(box(wide ? 0.22 : out, 0.04, wide ? out : 0.22, mat("#33261a"), bx, top - 0.18, bz, { cast: false })); }
  /* the rim's own shade on the roof, on the light's side (from nearly overhead the sun alone hardly draws it) */
  const sh = new T.MeshBasicMaterial({ color: new T.Color("#3a2a16"), transparent: true, opacity: 0.2, depthWrite: false }), e = 0.35;
  for (const [w, d, cx, cz] of [[W - 2 * t, e, x, SUN.z < 0 ? z - D / 2 + t + e / 2 : z + D / 2 - t - e / 2], [e, D - 2 * t, SUN.x < 0 ? x - W / 2 + t + e / 2 : x + W / 2 - t - e / 2, z]]) { const p = new T.Mesh(new T.PlaneGeometry(w, d), sh); p.rotation.x = -Math.PI / 2; p.position.set(cx, top + 0.04, cz); scene.add(p); }
}

/** Castles part 3, run 2: the top of a gable roof seen from above (`r.ridge` "x" or "y": the ridge along the middle that way): two slopes of
    shingle courses parallel to the ridge, the slope away from the sun (`SUN`) a little darker, a ridge strip between them and a darker band at the eaves. */
function ridgeTop(r, doc) {
  const n = 64, W = Math.max(8, Math.round(r.w * n)), H = Math.max(8, Math.round(r.h * n)), c = doc.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d"), along = r.ridge !== "y", L = along ? W : H, A = along ? H : W, col = COLORS.roof;
  /* drawn with the ridge along x, its lit slope to the north, on a context turned a quarter back when the ridge runs along y, the lit slope to the west */
  if (!along) { g.translate(0, H); g.rotate(-Math.PI / 2); }
  const rect = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); }, line = (x0, y0, x1, y1, f, wd) => { g.strokeStyle = f; g.lineWidth = wd; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  const mid = A / 2, course = n * 0.3;
  rect(0, 0, L, mid, shade(col, 1.08)); rect(0, mid, L, A - mid, shade(col, 0.86));
  for (const [y0, y1, f] of [[0, mid, 1.08], [mid, A, 0.86]]) for (let y = y0, i = 0; y < y1; y += course, i++) {
    line(0, y, L, y, shade(col, 0.6 * f), n * 0.04); const o = (i % 2) * n * 0.25; for (let x = o; x < L; x += n * 0.5) line(x, y, x, Math.min(y1, y + course), shade(col, 0.7 * f), n * 0.02); }
  rect(0, mid - n * 0.12, L, n * 0.24, shade(col, 0.62)); line(0, mid, L, mid, shade(col, 0.45), n * 0.05);
  g.strokeStyle = shade(col, 0.5); g.lineWidth = n * 0.08; g.strokeRect(n * 0.04, n * 0.04, L - n * 0.08, A - n * 0.08);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return mat("#ffffff", { map: t });
}

/** Where the sun stands, in feet from the middle of the map: a little north-west of straight overhead, so the north and west slopes are lit and
    every shadow falls right and down. The one home of the light's side (docs/features/render.md): the sun, the roofs' slopes and `lightSide`
    read it; `ridgeTop` and roofsheet.mjs `roofPlacement` draw their lit slope to match; shadows drawn on a piece's own top fall the same way. */
export const SUN = { x: -3, y: 120, z: -5 };
/** The side the light comes from, as a compass word ("nw"): written on each scene as it is built, so a later check can tell which light it has. */
export const lightSide = ({ x, z } = SUN) => `${z < 0 ? "n" : z > 0 ? "s" : ""}${x < 0 ? "w" : x > 0 ? "e" : ""}`;

/** 0.11.1: a wheel standing on edge in its race: two rims of short boards, a paddle across them every bit of the turn, spokes and an iron axle; what
    lies under the water is left out. `y0`: the water's level (0.14.0: far below, from the mill's upper floors). */
function waterWheel(scene, p, w, d, x, z, y0 = 0) {
  const al = p.h >= p.w, D = (al ? d : w) / 2, B = al ? w : d, cy = Math.max(1, p.z - D), c = p.color ?? "#5f4630", rim = mat(shade(c, 0.6)), pad = mat(shade(c, 1.15)), wet = mat(shade(c, 0.8)), m = 18;
  const put = (a, rad, l, thick, v, b, m0) => { const u = Math.cos(a) * rad, y = cy + Math.sin(a) * rad; if (y < 0.1) return; const q = al ? box(b, thick, l, m0, x + v, y0 + y, z + u) : box(l, thick, b, m0, x + u, y0 + y, z + v); al ? (q.rotation.x = -a) : (q.rotation.z = a); scene.add(q); };
  for (let i = 0; i < m; i++) { const a = (i / m) * Math.PI * 2; put(a, D - 0.8, 1.5, 0.18, 0, B * 0.7, i % 2 ? pad : wet); for (const v of [-B * 0.33, B * 0.33]) put(a, D * 0.45, D * 0.8, 0.25, v, 0.25, rim);
    for (const v of [-B * 0.36, B * 0.36]) put(a + Math.PI / m, D - 0.9, 0.7, (Math.PI * 2 * D) / m, v, 0.35, rim); }
  scene.add(al ? box(w, 0.7, 0.7, mat("#3a3a3c"), x, y0 + cy, z) : box(0.7, 0.7, d, mat("#3a3a3c"), x, y0 + cy, z));
}

const SHUTTER = "#a27c50";   /* 0.14.0: plain weathered boards, lighter than the frame so they show on the ground outside */
/** Builds the 3D scene of one floor. Units are feet: x to the right, z downwards on the map, y up. */
/** A piece with a drawing of its own (named.mjs), in the scene: the drawing lies at its height with its own outline and shadow; a pen gets its
    posts and rails, a coop and a shelter their roof over the back part, a privy its walls cut across as every building's are. */
function namedBody(p, own, top, scene, doc, base, hgt) {
  const { L, A, part, ns } = partOf(p, scene), F = SQ_FT, col = p.color ?? "#7a5a3a", old = /fallen|broken|empty/.test(p.label ?? "");
  const m = new T.Mesh(new T.PlaneGeometry(p.w * F, p.h * F), mat("#ffffff", { map: top.map, transparent: true, alphaTest: 0.35 })); m.rotation.x = -Math.PI / 2;
  m.position.set((p.x + p.w / 2) * F, base + (own.lift ? Math.max(0.12, hgt * own.lift) : 0.08), (p.y + p.h / 2) * F); m.castShadow = own.lift > 0; m.receiveShadow = true; scene.add(m);
  if (["sink", "milkpans", "wort", "seat"].includes(own.key)) { part(0, L, 0, A, base, base + hgt * 0.96, mat(shade(col, 0.6))); return; }
  /* a roof of boards or thatch along the piece's back, one slope light and one in shade, its boards showing */
  const roof = ([a, b, c, d], y, tint, slopes) => { const U0 = L * a, U1 = L * b, V0 = A * c, V1 = A * d, k = Math.max(4, Math.round((U1 - U0) / 0.9)), step = (V1 - V0) / slopes;
    part(U0, U1, V0, V1, base, base + y - 0.25, mat(shade(tint, 0.4)));
    for (let s = 0; s < slopes; s++) for (let i = 0; i < k; i++) part(U0 + (U1 - U0) * i / k + 0.03, U0 + (U1 - U0) * (i + 1) / k - 0.03, V0 + step * s, V0 + step * (s + 1), base + y - 0.25, base + y, mat(shade(tint, (s ? 0.75 : 1.35) * (i % 2 ? 0.92 : 1.06))), { cast: false });
    if (slopes > 1) part(U0, U1, V0 + step - 0.14, V0 + step + 0.14, base + y, base + y + 0.12, mat(shade(tint, 1.9))); };
  if (["kennel", "sty", "hensrun", "fold"].includes(own.key)) { const wood = mat(shade(own.key === "kennel" ? "#8a6238" : "#a07a4c", 1.05)), dim = mat("#4a3119"), t = 0.22, y = base + Math.min(3, p.z);
    const run = (u0, u1, v0, v1) => { const along = u1 - u0 > v1 - v0, len = along ? u1 - u0 : v1 - v0, k = Math.max(1, Math.round(len / 2.6)); for (let i = 0; i <= k; i++) { const q = (len * i) / k, u = along ? Math.min(u1 - 0.4, u0 + q) : u0, v = along ? v0 : Math.min(v1 - 0.4, v0 + q); part(u, u + 0.42, v, v + 0.42, base, y + 0.25, dim); }
      if (!old || along) part(along ? u0 : u0 + 0.1, along ? u1 : u0 + 0.1 + t, along ? v0 + 0.1 : v0, along ? v0 + 0.1 + t : v1, y - 0.3, y, wood); };
    run(0, L, 0, 0.42); run(0, L, A - 0.42, A); run(0, 0.42, 0, A); run(L - 0.42, L, 0, A);
    return; }
  if (own.key === "coop") { roof(COOP_ROOF, Math.min(3.5, p.z), col, 2); return; }
  if (own.key === "shelter") { for (const u of [0, 0.5, 1]) part(Math.min(L - 0.45, L * u), Math.min(L - 0.45, L * u) + 0.45, A - 0.6, A - 0.15, base, base + 4, mat("#5a3d22")); if (!old) roof(SHELTER_ROOF, Math.min(6, p.z), col, 1); return; }
  if (own.key === "privy") { const w = 0.38, y = base + 6, wall = mat(shade(col, 1.25)), lid = Math.min(1.5, p.z), n = seatsOf(p), gap = Math.min(2.2, L * 0.5), at = n > 2 ? [L * 0.25, L * 0.75] : [L / 2];
    part(0, L, 0, w, base, y, wall); part(0, w, 0, A, base, y, wall); part(L - w, L, 0, A, base, y, wall); let u = 0; for (const c of at) { part(u, c - gap / 2, A - w, A, base, y, wall); u = c + gap / 2; } part(u, L, A - w, A, base, y, wall); return; }
}
export function buildScene(place, floor, doc = globalThis.document) {
  const scene = new T.Scene(), F = SQ_FT, W = place.cols * F, H = place.rows * F, pad = padTo(place);
  scene.background = new T.Color("#000000");
  /* what lies outside the walls (0.4.0, floor.outside): the yard at the floor's own level (the ground floor); the yard far below with the
     lower roofs just under the floor (an upper floor, "below": its outside is open air, so the painter shows the ground a storey or two
     down); or solid dark earth with no paths (a cellar, "earth") */
  const GW = (pad.cols + 4) * F, GH = (pad.rows + 4) * F, out = floor.outside ?? "yard", drop = out === "below" ? -Math.max(10, floor.elev ?? 10) : 0;
  /* the yard far below is shaded a little darker, and the rooms' floors cast the building's shadow on it, so it reads as further away */
  const keep = place.keep || place.post ? { block: keepStone(place, scene, doc, floor.at), solid: (x, y) => floor.rooms.some(r => r.solid && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) } : null;   /* (keeps alone: solid masonry, the thin yard wall, the yard seen from above) */
  /* 0.16.0: a strong part's solid ring (strong.mjs) is laid in the same masonry, whatever place it stands in */
  const mas = keep ?? (floor.rooms.some(r => r.ring && r.solid) ? { block: keepStone(place, scene, doc, floor.at), solid: (x, y) => floor.rooms.some(r => r.ring && r.solid && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) } : null);
  const ground = new T.Mesh(new T.PlaneGeometry(GW, GH), mat(drop < 0 ? (place.kind === "roof sheet" ? "#b8b8b8" : "#a0a0a0") : "#ffffff", { map: floorTexture(out === "earth" ? "deepEarth" : out === "rock" ? "bedrock" : COLORS[place.yard?.ground] ? place.yard.ground : "grass", 7, doc) }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(W / 2, drop, H / 2); ground.receiveShadow = true; if (!floor.below && !place.camp) scene.add(ground);
  if (place.camp) layCampGround(place, pad, scene, doc);
  ground.material.map.repeat.set(GW / F / 3, GH / F / 3);
  /* castles part 4, slice C: a court castle's ground inside the curtain (beaten earth, cobbles before the doors), under the paths */
  if (out !== "earth" && out !== "rock") for (const p of (place.yard?.patches ?? []).filter(p => !p.worn && p.tex !== "flags" && p.tex !== "wet")) {
    const m = new T.Mesh(new T.PlaneGeometry(p.w * F, p.h * F), mat(shade(COLORS[p.tex] ?? COLORS.earth, drop < 0 ? 0.62 : 1))); m.rotation.x = -Math.PI / 2;
    m.position.set((p.x + p.w / 2) * F, drop + (p.tex === "earth" ? 0.01 : p.tex === "grass" ? 0.0125 : 0.015), (p.y + p.h / 2) * F); m.receiveShadow = true; scene.add(m);
  }
  /* 0.22.0: a shrine's flagstones, laid under no worn edge, and the wet ground about a spring */
  const paved = out === "yard" ? [...(place.yard?.patches ?? []), ...(place.yard?.paths ?? [])].filter(p => p.tex === "flags" || p.tex === "wet") : [];
  for (const [i, p] of paved.entries()) { const tx = clearSheet(p.w, p.h, 64, doc, g => (p.tex === "wet" ? drawWet : drawFlags)(g, p.w, p.h, 64, rng(hashOf(`laid|${i}|${p.w}|${p.h}`)))), m = new T.Mesh(new T.PlaneGeometry(p.w * F, p.h * F), mat("#ffffff", { map: tx, transparent: true }));
    m.rotation.x = -Math.PI / 2; m.position.set((p.x + p.w / 2) * F, drop + (p.tex === "wet" ? 0.012 : 0.03), (p.y + p.h / 2) * F); m.receiveShadow = true; scene.add(m); }
  /* (0.21.0: a farm's trodden yard and its ways are one worn ground, its edges ragged) */
  const worn = (place.yard?.patches ?? []).filter(p => p.worn && !(paved.length && paved.some(q => q.tex === "flags" && q.x === p.x && q.y === p.y && q.w === p.w)));
  if (((keep || (!place.castle && place.lived === false && out !== "earth" && out !== "rock")) && place.yard?.paths?.length) || (worn.length && out !== "earth" && out !== "rock")) { const m = new T.Mesh(new T.PlaneGeometry(W, H), pathSheet(place, [...worn, ...(place.yard.paths ?? [])].filter(p => p.tex !== "flags" && (keep || !(drop < 0 && p.spur))), drop < 0 ? 0.55 : 1, doc, worn.length > 0)); m.rotation.x = -Math.PI / 2; m.position.set(W / 2, drop + 0.02, H / 2); m.receiveShadow = true; if (!floor.below) scene.add(m); }
  else if (out !== "earth" && out !== "rock") for (const p of (place.yard?.paths ?? []).filter(p => p.tex !== "flags" && !p.court && !(drop < 0 && p.spur))) {   /* (0.15.0: no way worn to a well or a privy that a picture from above doesn't show) */
    const m = new T.Mesh(new T.PlaneGeometry(p.w * F, p.h * F), mat(drop < 0 ? shade(COLORS.path, 0.62) : COLORS.path)); m.rotation.x = -Math.PI / 2;
    m.position.set((p.x + p.w / 2) * F, drop + 0.02, (p.y + p.h / 2) * F); m.receiveShadow = true; scene.add(m);
  }
  /* 0.14.0: a watermill's race, seen from its upper floors: the water between its stone edges */
  if (out === "below" && place.race) { const R = place.race; for (const [x, w, c, y] of [[R.x, R.w, "#8d8a80", 0.03], [R.x + 0.16, R.w - 0.32, place.lived === false ? "#4c5a44" : "#3d6f86", 0.05]]) { const m = new T.Mesh(new T.PlaneGeometry(w * F, R.h * F), mat(shade(c, 0.55))); m.rotation.x = -Math.PI / 2; m.position.set((x + w / 2) * F, drop + y, (R.y + R.h / 2) * F); m.receiveShadow = true; scene.add(m); }
    /* 0.15.0: and its spillway, the stone first and then the water, so the channel runs on through its corners */
    if (R.spill) { const flat = (q, c, y) => { const m = new T.Mesh(new T.PlaneGeometry(q.w * F, q.h * F), mat(shade(c, 0.55))); m.rotation.x = -Math.PI / 2; m.position.set((q.x + q.w / 2) * F, drop + y, (q.y + q.h / 2) * F); m.receiveShadow = true; scene.add(m); }, wet = place.lived === false ? "#4c5a44" : "#3d6f86", { runs, legs } = R.spill;
      for (const q of [...runs, ...legs]) flat(q, "#8d8a80", 0.032);
      const x0 = Math.min(...runs.map(q => q.x)), y0 = Math.min(...runs.map(q => q.y)), y1 = Math.max(...runs.map(q => q.y + q.h)); if (runs.length) { flat({ x: x0, y: y0, w: 1, h: y1 - y0 }, "#8d8a80", 0.031); flat({ x: x0 + 0.12, y: y0 + 0.12, w: 0.76, h: y1 - y0 - 0.24 }, wet, 0.052); }
      for (const q of legs) flat({ x: q.x - 0.2, y: q.y + 0.12, w: q.w + 0.4, h: q.h - 0.24 }, wet, 0.052); }
    if (R.wheel) waterWheel(scene, { ...R.wheel, color: "#5a3b24" }, R.wheel.w * F, R.wheel.h * F, (R.wheel.x + R.wheel.w / 2) * F, (R.wheel.y + R.wheel.h / 2) * F, drop);
    if (place.lived !== false) { const q = rng(hashOf("race")); for (let i = 0; i < R.h * 3; i++) scene.add(box(0.16, 0.02, 1.2 + q() * 2.4, mat("#5c8494"), (R.x + 0.35 + q() * (R.w - 0.7)) * F, drop + 0.08, (R.y + q() * R.h) * F, { cast: false })); } }
  if (keep && out === "below" && (place.keepGround || place.floors.some(f => (f.elev ?? 0) === 0))) yardBelow(place, floor, scene, doc);
  /* the roof of the rooms below that no upper floor covers (a smithy's workshop), a building with no floor this high: just under this floor's
     level. Builder detail, slice 1: modelled by its form (pitchedRoof); a flat one (a castle's walk over its gate: C1-1) or a stone slab is
     the plain slab it was. The roof sheet's swatch (roofsheet.mjs, `bld` "sheet") keeps its drawn gable exactly: the painted sheet is cut
     by the swatch's own geometry, so its photograph must not move, nor the tint of the grass round it (the sheet's key is the photograph's own bytes) */
  for (const r of floor.roofs ?? []) {
    /* the eaves' shade on the ground (0.14.0: under every building's roof, not a keep's alone; a turret's roof on a tower stands on no ground, and
       the roof sheet's photograph is its key in the store) */
    if (drop < 0 && r.bld !== "sheet" && !r.flat && r.form !== "slab" && (keep ? r.form === "leanto" || r.form === "hip" : (r.below ?? 1) >= 1)) { const sh = r.form === "leanto" ? roofShape(r, floor).high : null;
      for (const [o, q] of keep ? [[1.6, 0.16], [1, 0.2], [0.5, 0.25]] : [[2, 0.07], [1.7, 0.08], [1.4, 0.09], [1.1, 0.1], [0.8, 0.11], [0.5, 0.12]]) { const away = { n: SUN.z > 0, s: SUN.z < 0, e: SUN.x < 0, w: SUN.x > 0 }, k = {}; for (const sd of "nsew") k[sd] = sd === sh ? 0 : away[sd] ? o : -o;   /* (the eaves shade the ground on the sides away from the light, never where the wall stands) */
        const m = new T.Mesh(new T.PlaneGeometry(r.w * F + k.w + k.e, r.h * F + k.n + k.s), new T.MeshBasicMaterial({ color: new T.Color("#10160a"), transparent: true, opacity: q, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set((r.x + r.w / 2) * F + (k.e - k.w) / 2, drop + 0.04, (r.y + r.h / 2) * F + (k.s - k.n) / 2); scene.add(m); } }
    if (r.bld !== "sheet" && !r.flat && r.form !== "slab") { r.form === "flat" ? flatRoof(r, floor, scene, doc) : pitchedRoof(r, floor, scene, doc, agedRoofs(place)); continue; }
    const side = mat(shade(COLORS.roof, 0.7)), m = new T.Mesh(new T.BoxGeometry(r.w * F, 1, r.h * F), r.flat ? mat(COLORS.walltop) : r.form === "slab" ? mat(COLORS.stone) : [side, side, ridgeTop(r, doc), side, side, side]);
    m.position.set((r.x + r.w / 2) * F, -1.5 - 10 * ((r.below ?? 1) - 1), (r.y + r.h / 2) * F); m.receiveShadow = true; scene.add(m);   /* `below`: storeys down (review 6) */
  }
  /* floors of the rooms */
  const laid = new Map();   /* each room's floor as laid, for the doorways it runs out through */
  floor.rooms.forEach((r, i) => {
    if (r.ring && r.solid) return solidRun(r, floor, mas.block);
    if (keep && r.solid) return solidRun(r, floor, keep.block, { ...place.keep.yard, x: place.keep.yard.x - (floor.at?.[0] ?? 0), y: place.keep.yard.y - (floor.at?.[1] ?? 0) });
    if (mas && r.purpose === "pit" && !floor.ruin) { /* a pit prison lies deeper than the rooms beside it: dark, darkest under its walls */
      const cv = doc.createElement("canvas"); cv.width = r.w * 64; cv.height = r.h * 64; const g = cv.getContext("2d"); g.fillStyle = "rgba(22,16,10,.38)"; g.fillRect(0, 0, cv.width, cv.height);
      for (let i = 0; i < 20; i++) { g.strokeStyle = "rgba(14,10,6,.055)"; g.lineWidth = 1.8 * (20 - i); g.strokeRect(0, 0, cv.width, cv.height); }
      const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; const m = new T.Mesh(new T.PlaneGeometry(r.w * F, r.h * F), mat("#ffffff", { map: tx, transparent: true })); m.rotation.x = -Math.PI / 2; m.position.set((r.x + r.w / 2) * F, 0.07, (r.y + r.h / 2) * F); scene.add(m); }
    if (keep && r.id === "yardwalk-stairhead") return;   /* (the steps themselves show there: yardBelow) */
    const tex = floorTexture(r.floor, 11 + i, doc), wayThrough = mas && r.purpose === "wallpass" && !floor.ruin; tex.repeat.set(r.w / 2, r.h / 2);
    const m = new T.Mesh(new T.PlaneGeometry(r.w * F, r.h * F), mat(wayThrough ? "#c9c2b8" : r.floor === "walltop" && mas && !keep ? stoneTint(place) : "#ffffff", { map: tex }));   /* (a way through the wall: its floor the room's own running on, a little darker) */ m.rotation.x = -Math.PI / 2;
    m.position.set((r.x + r.w / 2) * F, 0.05, (r.y + r.h / 2) * F); m.receiveShadow = true; m.castShadow = drop < 0; scene.add(m); laid.set(r, m.material);
    /* (0.16.0, Fable review 74: a curtain left for years is as mossed as its towers) */
    if (place.ground && floor.ruin || (r.floor === "walltop" || ["walk", "gateplatform"].includes(r.purpose)) && mas && !keep && place.lived === false) { const o = new T.Mesh(new T.PlaneGeometry(r.w * F, r.h * F), mat("#ffffff", { map: mossOver(r.w, r.h, `${place.id}|${r.id}`, doc), transparent: true })); o.rotation.x = -Math.PI / 2; o.position.set((r.x + r.w / 2) * F, 0.08, (r.y + r.h / 2) * F); scene.add(o); }
  });
  /* (a keep's spiral stands in its own turret, outside every room where a floor has partitions: flags under it, not the ground far below) */
  if (keep) for (const p of floor.pieces.filter(p => p.spiral)) { const m = new T.Mesh(new T.PlaneGeometry((p.w + 0.08) * F, (p.h + 0.08) * F), mat(shade(p.color ?? "#8a847a", 0.6))); m.rotation.x = -Math.PI / 2; m.position.set((p.x + p.w / 2) * F, 0.04, (p.y + p.h / 2) * F); m.receiveShadow = true; scene.add(m); }
  /* walls, doors and windows from the cut segments */
  const wallM = mat(COLORS.wall), topM = mat(COLORS.wallTop), frameM = mat(COLORS.frame), glassM = mat(COLORS.glass), edgeM = mat("#46331f"), leadM = mat("#33373b"), sillM = mat("#3a2c1e");
  /* the ends of every doorway: a wall stops there flush, so the gap in the photograph is the door's full square (0.3.1) */
  /* only a doorway in the same wall run counts: a door starting at a corner leaves the wall across it running on to close the corner */
  const doorEnds = segments(floor).filter(x => x.type === "door" || x.type === "gap" || x.type === "stub").flatMap(x => [[x.a, x.wall], [x.b, x.wall]]);
  const atDoor = (q, wi) => doorEnds.some(([d, w]) => w === wi && same(d, q));
  /* (a keep's wall is drawn only where no solid masonry stands on either side of it: the masonry is the wall) */
  /* 0.20.1: no sill in any doorway, the floor inside runs out through it to the wall's outer face. A dark slab there was painted as a shut door or a beam in
     every one of 156 doorways, open floor left 320 of 338 open. Drawn with the room's own material, its boards and flags running on in line */
  const runThrough = (s, t) => {
    const r = throughFloor(floor, s), m = r && laid.get(r); if (!m) return;
    const hz = Math.abs(s.a[1] - s.b[1]) < 1e-6, e = t / 2 / F, c = hz ? s.a[1] : s.a[0], lo = Math.min(s.a[hz ? 0 : 1], s.b[hz ? 0 : 1]), hi = Math.max(s.a[hz ? 0 : 1], s.b[hz ? 0 : 1]);
    const q = hz ? { x: lo, y: c - e, w: hi - lo, h: 2 * e } : { x: c - e, y: lo, w: 2 * e, h: hi - lo }, g = new T.PlaneGeometry(q.w * F, q.h * F), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (q.x + uv.getX(i) * q.w - r.x) / r.w, 1 - (q.y + (1 - uv.getY(i)) * q.h - r.y) / r.h);
    const f = new T.Mesh(g, m); f.rotation.x = -Math.PI / 2; f.position.set((q.x + q.w / 2) * F, 0.065, (q.y + q.h / 2) * F); f.receiveShadow = true; scene.add(f);
  };
  const fell = keep && floor.ruin ? segments(floor).filter(x => x.type === "stub" || (x.type === "gap" && x.opening?.broken)) : [], fellAt = (e, wi) => fell.some(x => x.wall === wi && (same(x.a, e) || same(x.b, e)));
  /* a ruined keep's wall from u0 to u1, `c` its middle line, `th` thick (squares): laid in rough lengths two or three stones across, so a broken
     end steps down and runs out ragged, no two courses alike; `low` a stretch fallen to knee or waist height, darker, stones missing from it;
     `wood` a boarded wall: its posts, and what boards are left */
  const ruinLay = (hz, u0, u1, c, th, H1, kind, { b0 = false, b1 = false, low = false, wood = null } = {}) => { const q = rng(hashOf(`${hz}|${u0}|${c}|${low}`)), put = (u, v, l, w, hh, tone) => (hz ? keep.block(u, v, l, w, 0, hh, kind, tone) : keep.block(v, u, w, l, 0, hh, kind, tone));
    if (wood) { for (let u = u0; u < u1 - 0.05;) { const l = Math.min(u1 - u, 0.17 + q() * 0.13), d = Math.min(b0 ? u - u0 : 9, b1 ? u1 - u : 9), post = Math.abs(u - Math.round(u)) < 0.12, lost = low ? q() < (post ? 0.45 : 0.78) : q() < (d < 0.7 ? 0.45 : 0.07), hh = low ? 0.8 + q() * 2 : H1 * (0.55 + 0.45 * q()) * Math.min(1, 0.45 + d);
        if (!lost) { const w = post ? th : th * 0.62, m = wood[Math.floor(q() * wood.length)], v = c + (q() - 0.5) * (low ? 0.3 : 0.05); scene.add(box((hz ? l - 0.025 : w) * F, hh, (hz ? w : l - 0.025) * F, m, (hz ? u + l / 2 : v) * F, hh / 2, (hz ? v : u + l / 2) * F)); } u += l; } return; }
    const m = th > 0.6 ? 4 : th > 0.25 ? 3 : 2, w = th / m;
    for (let j = 0; j < m; j++) { const a = u0 + (b0 ? q() * 0.75 - 0.42 : 0), z = u1 + (b1 ? 0.42 - q() * 0.75 : 0);
      for (let u = a; u < z - 0.03;) { const l = Math.min(z - u, 0.2 + q() * 0.34), d = Math.min(b0 ? u - u0 + 0.35 : 9, b1 ? u1 + 0.35 - u - l : 9), f = Math.max(0.16, Math.min(1, 0.22 + d * 0.62)), hh = low ? 0.7 + q() * 2.3 : H1 * f * (0.82 + q() * 0.26), o = low ? 0.06 : 0.025;
        if (!(low && q() < 0.27)) put(u, c - th / 2 + j * w + (q() - 0.5) * o, l - (low ? 0.05 : 0.012), w * (low ? 0.78 + q() * 0.3 : 0.97), hh, low ? 0.5 + hh * 0.11 + q() * 0.14 : (0.45 + 0.52 * f) * (0.86 + q() * 0.22)); u += l; } } };
  /* a wall fallen to its footing: a few of its stones left lying about the line, more of them toward the ends that stand */
  const footing = (hz, u0, u1, c, th, kind) => { const q = rng(hashOf(`foot|${hz}|${u0}|${c}`)); for (let i = 0; i < (u1 - u0) * 9; i++) { const s = 0.07 + 0.2 * q() * q(), e = q(), u = u0 + (u1 - u0) * (q() < 0.55 ? (e < 0.5 ? e * e * 2 : 1 - (1 - e) * (1 - e) * 2) : e), v = c + (q() - 0.5) * th * 1.5, l = s * (1 + q() * 0.7);
      const m = hz ? keep.block(u - l / 2, v - s / 2, l, s, 0, 0.25 + s * 1.6, kind, 0.5 + 0.35 * q()) : keep.block(v - s / 2, u - l / 2, s, l, 0, 0.25 + s * 1.6, kind, 0.5 + 0.35 * q()); m.rotation.y = q() * 3; } };
  const cut = !mas ? segments(floor) : segments(floor).flatMap(s => { const h = s.a[1] === s.b[1], i = h ? 0 : 1, lo = Math.min(s.a[i], s.b[i]), hi = Math.max(s.a[i], s.b[i]), c = h ? s.a[1] : s.a[0], open = k => !(h ? mas.solid(k, c - 1) || mas.solid(k, c) : mas.solid(c - 1, k) || mas.solid(c, k));
    if (s.type === "window") return open(lo) ? [s] : []; if (s.type !== "wall") return [s];
    const runs = []; for (let k = lo; k < hi; k++) if (open(k)) { const last = runs.at(-1); last && last[1] === k ? (last[1] = k + 1) : runs.push([k, k + 1]); }
    return runs.map(([a, b]) => ({ ...s, a: h ? [a, c] : [c, a], b: h ? [b, c] : [c, b] })); });
  for (const s of cut) {
    if (keep && floor.ruin && (s.kind === "barmkin" ? s.type !== "door" : ["stub", "window"].includes(s.type) || s.opening?.broken) && (s.type !== "gap" || s.opening?.broken)) {
      const hz = s.a[1] === s.b[1], i = hz ? 0 : 1, [e0, e1] = s.a[i] <= s.b[i] ? [s.a, s.b] : [s.b, s.a], c = hz ? s.a[1] : s.a[0], bar = s.kind === "barmkin", bld = floor.walls[s.wall]?.bld, kind = bld === "tower" ? "t" : "y", th = bar ? 0.38 : (WALL_T[s.kind] ?? 1) / SQ_FT;
      const wood = !bar && kind === "y" && place.brief?.means === "humble" ? (keep.oldTimber ??= ["#5c5040", "#776a58", "#66563f"].map(c => mat(c))) : null;
      if (s.type === "gap") { if (!s.opening.keepBreach) footing(hz, e0[i], e1[i], c, th, kind); }
      else if (s.type === "wall") { const x = e => (doorEnds.some(([d, w]) => w === s.wall && same(d, e)) ? 0 : 0.18); ruinLay(hz, e0[i] - x(e0), e1[i] + x(e1), c, th, wallHeight(floor, s), kind, { b0: fellAt(e0, s.wall), b1: fellAt(e1, s.wall) }); }
      else ruinLay(hz, e0[i], e1[i], c, th, 3, kind, { low: true, wood });
      continue;
    }
    if (keep && s.type === "wall" && s.kind !== "barmkin") {
      /* the tower's thin walls (a garderobe's outside, a partition, the parapet) in its own stone, an outside one drawn in from the wall's face
         so none stands proud of it; a lean-to's in the yard wall's stone, or boarded timber when humble */
      const hz = s.a[1] === s.b[1], i = hz ? 0 : 1, lo = Math.min(s.a[i], s.b[i]), hi = Math.max(s.a[i], s.b[i]), c = hz ? s.a[1] : s.a[0], bld = floor.walls[s.wall]?.bld, own = bld === "tower" ? "t" : "y", in0 = roomAt(floor, hz ? lo + 0.5 : c - 0.5, hz ? c - 0.5 : lo + 0.5), in1 = roomAt(floor, hz ? lo + 0.5 : c + 0.5, hz ? c + 0.5 : lo + 0.5);
      const th = (WALL_T[s.kind] ?? 1) / SQ_FT, cap = [in0, in1].findIndex(r => r?.purpose === "caphouse"), c0 = cap >= 0 ? c - (cap ? 0 : th) : !in0 && own === "t" ? c : !in1 && own === "t" ? c - th : c - th / 2, hh = wallHeight(floor, s), jn = e => (doorEnds.some(([d, w]) => w === s.wall && same(d, e)) || keep.solid(...(hz ? [e[0] === lo ? lo - 1 : hi, c - 1] : [c - 1, e[1] === lo ? lo - 1 : hi])) ? 0 : th / 2);
      /* (one drawn in from the face ends flush at an outward corner, and runs its own thickness on at an inward one; the caphouse's four stand inside its own squares) */
      const inset = own === "t" && (!in0 || !in1), cIn = !in0 ? c : c - 1, on = k => (roomAt(floor, hz ? k + 0.5 : cIn + 0.5, hz ? cIn + 0.5 : k + 0.5) ? th : 0);
      const e0 = s.a[i] === lo ? s.a : s.b, e1 = s.a[i] === lo ? s.b : s.a, u0 = lo - (cap >= 0 ? 0 : inset ? Math.min(jn(e0) * 2, on(lo - 1)) : jn(e0)), u1 = hi + (cap >= 0 ? 0 : inset ? Math.min(jn(e1) * 2, on(hi)) : jn(e1));
      if (floor.ruin) { ruinLay(hz, u0, u1, c0 + th / 2, th, hh, own, { b0: fellAt(e0, s.wall), b1: fellAt(e1, s.wall), wood: own === "y" && place.brief?.means === "humble" ? (keep.oldTimber ??= ["#5c5040", "#776a58", "#66563f"].map(c => mat(c))) : null }); continue; }
      if (own === "y" && place.brief?.means === "humble") { const tm = (keep.timber ??= [mat("#6a4c30"), mat("#8a6842")]); for (let u = u0; u < u1 - 0.01;) { const L = Math.min(u1 - u, 1), m = tm[Math.round(u) % 2 ? 1 : 0]; scene.add(box((hz ? L : th * 0.8) * F, hh, (hz ? th * 0.8 : L) * F, m, (hz ? u + L / 2 : c) * F, hh / 2, (hz ? c : u + L / 2) * F)); u += L; } }
      else { const lay = (a, b, y, tone) => (hz ? keep.block(a, c0, b - a, th, 0, y, own, tone) : keep.block(c0, a, th, b - a, 0, y, own, tone));
        /* 0.10.0 (the tower's drafts: a plain kerb): battlements, merlons a little over half a square long standing pale over the low sill between */
        if (s.kind === "parapet") { lay(u0, u1, hh * 0.55, 0.66); const m = Math.max(1, Math.round(u1 - u0)), q = (u1 - u0) / m; for (let j = 0; j < m; j++) { const a = u0 + (j + 0.2) * q, b = u0 + (j + 0.8) * q; lay(a, b, hh, 1.2); for (const e of [a - 0.05, b]) lay(e, e + 0.05, hh * 0.56, 0.3); } }   /* (the sill between them the same stone, a line of shade at each merlon's foot) */
        else lay(u0, u1, hh, 1); }
      continue;
    }
    const wm = keep && s.kind === "barmkin" ? (keep.bar ??= mat(shade((KEEP_STONE[place.brief?.means] ?? KEEP_STONE.comfortable)[1], 0.85))) : wallM;
    if (wm !== wallM && s.type === "wall") {
      /* the yard wall: thin, rough and uneven, laid in short lengths, a row of coping stones along its top */
      const hz = s.a[1] === s.b[1], lo = Math.min(s.a[hz ? 0 : 1], s.b[hz ? 0 : 1]), hi = Math.max(s.a[hz ? 0 : 1], s.b[hz ? 0 : 1]), c = hz ? s.a[1] : s.a[0], q = rng(hashOf(`${s.a}|${s.b}`)), H1 = wallHeight(floor, s);
      const ends = [s.a, s.b].map(e => (doorEnds.some(([d, w]) => w === s.wall && same(d, e)) ? 0 : 0.18)), a0 = lo - (s.a[hz ? 0 : 1] === lo ? ends[0] : ends[1]), a1 = hi + (s.a[hz ? 0 : 1] === lo ? ends[1] : ends[0]);
      for (let u = a0; u < a1 - 0.02;) { const L = Math.min(a1 - u, 0.3 + q() * 0.35), t0 = 0.17 + q() * 0.05, t1 = 0.17 + q() * 0.05, hh = H1 * (floor.ruin ? 0.75 + q() * 0.4 : 0.96 + q() * 0.06), tone = 0.8 + q() * 0.25;
        hz ? keep.block(u, c - t0, L, t0 + t1, 0, hh, "y", tone) : keep.block(c - t0, u, t0 + t1, L, 0, hh, "y", tone);
        if (!floor.ruin) hz ? keep.block(u + 0.02, c - 0.1, L - 0.04, 0.2, hh, hh + 0.5, "y", tone * 1.25) : keep.block(c - 0.1, u + 0.02, 0.2, L - 0.04, hh, hh + 0.5, "y", tone * 1.25);
        u += L; }
      continue;
    }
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
      /* an empty doorway, the floor running through it (0.20.1; a stone threshold before). 0.3.1 (Rhea, 2026-12-08, card "Foundry draws the doors"): Google
         painted doors outside the wall or as gaps whatever the photograph showed, so the painting shows only the doorway and Foundry draws the
         leaf on the wall line (place.mjs foundryWalls). A leaf here would only invite Google to paint one. */
      runThrough(s, t);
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
      /* 0.7.0: an empty doorway (a ruin's, a crypt's archway): the floor runs through; a breach in a ruin: the wall's broken footing, a little stone
         left along the line. A crypt's archway has stone jambs (no timber) so the painter sees where it stops */
      const o = s.opening;
      if (o?.broken && !o.keepBreach) along(len, t, 0.3, 0.6, wm, { cast: false });   /* (a breach through solid stone has no sill of its own: its scree is the footing) */
      /* 0.8.3 (Fable review 15, R83-15-4, and live R83-16-3): an archway has no threshold: from above, a grey stone strip the length of the gap
         was painted as a low wall across the landing's arch, even when the words said it was open. Its jambs show where it stops */
      else if (o?.way || o?.splay) { /* the inner end of a way or a recess through solid stone: the floor runs on */ }
      else runThrough(s, t);
      if (o?.arch) { const jx = horiz ? len / 2 - 0.2 : 0, jz = horiz ? 0 : len / 2 - 0.2, mates = o.pair ? floor.openings.filter(d => d !== o && d.pair === o.pair) : [];   /* (0.15.0: every other square of it: an arch four wide or more had jambs standing in the middle of it) */
        for (const sgn of [-1, 1]) { const end = (horiz ? s.a[0] < s.b[0] : s.a[1] < s.b[1]) === (sgn < 0) ? s.a : s.b; if (mates.some(m => same(m.a, end) || same(m.b, end))) continue;
          scene.add(box(horiz ? 0.4 : t + 0.3, WALL_H.inner, horiz ? t + 0.3 : 0.4, wallM, cx + sgn * jx, WALL_H.inner / 2, cz + sgn * jz)); } }
    } else if (s.type === "stub") {
      /* 0.7.0: a wall fallen to a low stub, knee to waist high, its top ragged: short blocks of different heights along it */
      if (place.ground) { /* 0.22.0 (Fable review 116: a little shrine's fallen walls read as standing): loose stones of the last two courses, gaps between them */
        const m = Math.max(2, Math.round(len / 0.9)); for (let i = 0; i < m; i++) for (const e of [-0.27, 0.27]) { if (rs() < 0.24) continue; const hh = 0.5 + rs() * 1.5, L = (len / m) * (0.6 + 0.35 * rs()), D = t * (0.36 + 0.16 * rs()), c = -len / 2 + (len / m) * (i + 0.5) + (rs() - 0.5) * 0.3, q = e * t * (1 + 0.7 * rs());
          const b = box(horiz ? L : D, hh, horiz ? D : L, mat(shade("#8f897c", 0.62 + 0.5 * rs())), cx + (horiz ? c : q), hh / 2, cz + (horiz ? q : c)); b.rotation.y = (rs() - 0.5) * 0.5; scene.add(b); }
        continue; }
      const m = Math.max(1, Math.round(len / 1.6));
      for (let i = 0; i < m; i++) { const hh = 1.2 + rs() * 2.2, L = len / m, c = -len / 2 + L * (i + 0.5);
        scene.add(box(horiz ? L : t, hh, horiz ? t : L, wm, cx + (horiz ? c : 0), hh / 2, cz + (horiz ? 0 : c))); }
    } else if (s.type === "portcullis") {
      /* castles part 2 (slice C): a portcullis across a gate passage: down, a grille of bars the passage's height on the line; raised, only
         its iron-shod slot, a dark strip across the floor, and the grooves' jambs in the side walls */
      const o = s.opening, ux = horiz ? 1 : 0, uz = horiz ? 0 : 1;
      along(len, 0.35, 0.05, 0.06, mat("#1c1a18"), { cast: false });   /* (0.10.0: it lay under the floors on both sides of it, unseen) */
      for (const sgn of [-1, 1]) scene.add(box(horiz ? 0.3 : 0.8, h, horiz ? 0.8 : 0.3, wallM, cx + sgn * ux * (len / 2 - 0.15), h / 2, cz + sgn * uz * (len / 2 - 0.15)));
      if (!o?.open) { const bars = Math.max(4, Math.round(len / 0.9)); for (let i = 1; i < bars; i++) { const c = -len / 2 + (len * i) / bars; scene.add(box(horiz ? 0.22 : 0.3, 7, horiz ? 0.3 : 0.22, mat(o?.stats?.material === "iron" ? "#3a3c40" : "#5a3f28"), cx + ux * c, 3.5, cz + uz * c)); }
        along(len, 0.32, 3.5, 0.3, mat("#3a3c40"), { cast: false }); }
    } else if (s.opening?.slit) {
      /* 0.8.0 (Fable review 1): an arrow slit: the wall stands to its full height but for a narrow dark slot in the middle */
      const side = (len - 0.6) / 2, ux = horiz ? 1 : 0, uz = horiz ? 0 : 1;
      for (const sgn of [-1, 1]) scene.add(box(horiz ? side : t, h, horiz ? t : side, wallM, cx + sgn * ux * (0.3 + side / 2), h / 2, cz + sgn * uz * (0.3 + side / 2)));
      along(0.6, t, 1.5, 3, wallM); along(0.6, t * 0.4, 3.5, 0.1, mat("#1c1a18"), { cast: false });
    } else {
      /* a window: low wall, a light frame across the wall's whole thickness, and a wide pane (0.20.0: no pale patch of daylight
         on the floor inside: the free painter made slabs, smoke or pots of it under 34 of 40 windows, and of 1 in 40 without it) */
      along(len, t, 1.5, 3, wallM);
      if (!floor.ruin) along(len, t, 3.15, 0.3, frameM, { cast: false });   /* a ruin's window hole has no frame left either (review 0.7.0) */
      const kind = floor.ruin ? "hole" : s.opening?.glazing ?? "glass";   /* (0.14.0: a model from before says nothing: glass, as it was) */
      if (kind === "glass" || kind === "small") { along(len - 0.8, t * 0.5, 3.35, 0.1, glassM, { cast: false });
        for (const e of [-1, 1]) scene.add(box(horiz ? len - 0.5 : 0.16, 0.06, horiz ? 0.16 : len - 0.5, edgeM, cx + (horiz ? 0 : e * t * 0.3), 3.42, cz + (horiz ? e * t * 0.3 : 0), { cast: false })); }   /* 0.7.0: a ruin's window hole has no glass */
      /* small panes: the lead between them, across the pane and along its middle */
      if (kind === "small") { const n = 5, step = (len - 0.8) / n, at = (u, L, a, m) => scene.add(box(horiz ? L : a, 0.08, horiz ? a : L, m, cx + (horiz ? u : 0), 3.46, cz + (horiz ? 0 : u), { cast: false })); for (let i = 1; i < n; i++) at(-(len - 0.8) / 2 + i * step, 0.12, t * 0.5, leadM); at(0, len - 0.8, 0.1, leadM); }
      /* plain board shutters and no glass: the sill bare, a post up the middle, and a leaf on each side folded back flat against the outside of the
         wall (Fable: swung out they read as an open double door). Where the wall turns a corner the leaf stands out square. Years with nobody there: some hang
         crooked, some are gone */
      if (kind === "shutters") { along(len - 0.7, t * 0.5, 3.33, 0.06, sillM, { cast: false }); scene.add(box(horiz ? 0.4 : t, 0.3, horiz ? t : 0.4, frameM, cx, 3.5, cz, { cast: false }));
        const mx = (s.a[0] + s.b[0]) / 2, my = (s.a[1] + s.b[1]) / 2, out = horiz ? (roomAt(floor, mx, my - 0.5) && !roomAt(floor, mx, my + 0.5) ? 1 : -1) : roomAt(floor, mx - 0.5, my) && !roomAt(floor, mx + 0.5, my) ? 1 : -1, old = agedRoofs(place) ? rng(hashOf(`${mx}|${my}`)) : null;
        const shut = /shutters closed/.test(s.opening?.label ?? "");   /* (a mill's, over its wheel) */
        if (shut) for (const e of [-1, 1]) scene.add(box(horiz ? len / 2 - 0.25 : t * 0.5, 0.3, horiz ? t * 0.5 : len / 2 - 0.25, mat(SHUTTER), cx + (horiz ? (e * len) / 4 : 0), 3.7, cz + (horiz ? 0 : (e * len) / 4), { cast: false }));
        else for (const e of [-1, 1]) { const luck = old ? old() : 1; if (luck < 0.12) continue;
          const leaf = new T.Group(), Ls = 2.3; for (const [i, m] of [[0, 1.08], [1, 0.94], [2, 1.02]]) leaf.add(box(Ls / 3 - 0.05, 2.6, 0.62, mat(shade(old ? "#857a68" : SHUTTER, m)), (i + 0.5) * Ls / 3, 0, 0)); for (const u of [0.35, Ls - 0.35]) leaf.add(box(0.14, 0.1, 0.62, mat(shade(SHUTTER, 0.4)), u, 1.32, 0, { cast: false }));
          const ix = mx + (horiz ? e : -out * 0.5), iy = my + (horiz ? -out * 0.5 : e), ox = ix + (horiz ? 0 : out), oy = iy + (horiz ? out : 0), flat = roomAt(floor, ix, iy) && !roomAt(floor, ox, oy) && !floor.pieces.some(p => p.kind === "chimney" && ox > p.x - 0.3 && ox < p.x + p.w + 0.3 && oy > p.y - 0.3 && oy < p.y + p.h + 0.3);
          const a = !flat ? 1.45 : luck < 0.42 ? 0.45 : 0.06, dir = horiz ? Math.atan2(-out * Math.sin(a), e * Math.cos(a)) : Math.atan2(-e * Math.cos(a), out * Math.sin(a)); leaf.rotation.y = dir;
          leaf.position.set(cx + (horiz ? e * (len / 2 - 0.1) : out * (t / 2 + 0.34)), 4.3, cz + (horiz ? out * (t / 2 + 0.34) : e * (len / 2 - 0.1))); scene.add(leaf); } }
    }
  }
  /* a keep's breach: the tower's five feet of wall torn off at both ends, stepping down into the gap, no course as long as the next */
  if (keep && floor.ruin) for (const r of floor.rooms.filter(r => r.id === "tower-breach")) { const hz = r.w > r.h, u0 = hz ? r.x : r.y, u1 = u0 + (hz ? r.w : r.h), c = (hz ? r.y : r.x) + 0.5, q = rng(hashOf(`${place.id}|breach`));
    for (let j = 0; j < 6; j++) for (const e of [0, 1]) { let l = 0.12 + q() * 0.55, at = 0; while (l > 0.04) { const k = Math.min(l, 0.16 + q() * 0.16), hh = Math.max(0.5, 4.2 * (1 - at / 0.75) * (0.7 + 0.5 * q())), u = e ? u1 - at - k : u0 + at, v = c - 0.5 + j / 6; hz ? keep.block(u, v, k, 1 / 6, 0, hh, "t", 0.45 + hh * 0.08) : keep.block(v, u, 1 / 6, k, 0, hh, "t", 0.45 + hh * 0.08); at += k; l -= k; } }
    footing(hz, u0 + 0.3, u1 - 0.3, c, 0.6, "t"); }
  /* the pieces, shaped and drawn */
  const byId = new Map(floor.pieces.filter(p => p.id).map(p => [p.id, p])), drawn = [...floor.pieces, ...roofStacks(floor)];   /* (0.15.0: with the stacks of the roofs below) */
  const hayDraw = (g, S, r) => { g.fillStyle = "#c8a85a"; g.fillRect(0, 0, S, S); for (let i = 0; i < 45; i++) { const x0 = r() * S, y0 = r() * S, a = r() * Math.PI; g.strokeStyle = r() > .5 ? "#8a6a2a" : "#ecd48a"; g.lineWidth = 3; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(a) * 40, y0 + Math.sin(a) * 40); g.stroke(); } };
  let hay, mailM;   /* (slice 2: shared textures, made when first needed) */
  for (const p of drawn) {
    const k = kindOf(p), host = p.on ? byId.get(p.on) : null, base = host ? host.z : 0;
    const extra = p.part && byId.get(p.part) ? { awayFrom: [byId.get(p.part).x + byId.get(p.part).w / 2, byId.get(p.part).y + byId.get(p.part).h / 2] } : {}; if (place.lived === false) extra.dark = true; if (keep) extra.keep = true;   /* (nothing burns in a place left empty) */
    const top = topMaterial(p, doc, extra), side = mat(shade(p.color ?? "#777", 0.7), p.glow ? { emissive: new T.Color(p.glow), emissiveIntensity: 0.15 } : {});
    const w = p.w * F, d = p.h * F, x = (p.x + p.w / 2) * F, z = (p.y + p.h / 2) * F, hgt = Math.max(0.05, p.z - base);
    if (keep && k.shape === "stairwell" && !p.spiral && /outside|yard/.test(p.label ?? "")) continue;   /* (a keep's outside steps are seen themselves, from above) */
    /* 0.16.0: a flue in the thickness of a wall cut across: a dark shaft in the stone, no stack (that stands on the wall's top, on the open roof) */
    if (p.kind === "chimney" && p.inWall && floor.rooms.some(r => r.ring && r.solid && p.x + p.w / 2 > r.x && p.x + p.w / 2 < r.x + r.w && p.y + p.h / 2 > r.y && p.y + p.h / 2 < r.y + r.h)) {
      for (const [q, y, c] of [[0.62, 0.05, shade(p.color ?? "#6b5a50", 0.8)], [0.42, 0.09, "#171210"]]) scene.add(box(w * q, 0.05, d * q, mat(c), x, (floor.below ? 9.4 : WALL_H.outer) + y, z, { cast: false })); continue; }
    const fallen = keep ? keepHeap(p) : null;
    if (fallen) { const cv = doc.createElement("canvas"); cv.width = Math.round(p.w * 128); cv.height = Math.round(p.h * 128); drawKeepHeap(p, fallen, cv.getContext("2d"), cv.width, cv.height, 128);
      const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; const m = new T.Mesh(new T.PlaneGeometry(w, d), mat("#ffffff", { map: tx, transparent: true, alphaTest: 0.35 })); m.rotation.x = -Math.PI / 2;
      if (fallen === "leaf" || fallen === "cart") m.rotation.z = (rng(hashOf(p.id ?? p.label))() - 0.5) * (fallen === "leaf" ? 0.12 : 0.08);
      m.position.set(x, base + 0.3, z); m.castShadow = m.receiveShadow = true; scene.add(m); continue; }
    const holy = holyDrawn(p);
    if (holy) { layHoly(p, holy, scene, doc, base, hgt); continue; }
    const campy = campDrawn(p);
    if (campy) { layCampThing(p, campy, scene, doc, base, hgt); continue; }
    const mine = gone(p, extra.dark) ? null : namedPiece(p);
    if (mine) { namedBody(p, mine, top, scene, doc, base, hgt); continue; }
    /* 0.20.1: a thing two strangers could not name from above has a drawing of its own (things.mjs) */
    const own = gone(p, place.lived === false) ? null : thingOf(p);
    if (own) { layThing(p, own, scene, doc, floor, place, base, hgt, extra.awayFrom); continue; }
    if (k.shape === "ladder") { /* two rails and their rungs as real timbers, rising from the foot: the gaps show the floor and its shadow */
      const alongX = p.w >= p.h, L = alongX ? w : d, A = alongX ? d : w, wood = mat(p.color ?? "#a9783f"), pale = mat(shade(p.color ?? "#a9783f", 1.25)), G = new T.Group(), tilt = Math.atan2(p.z, L), len = Math.hypot(L, p.z), n = Math.max(4, Math.round(L / 0.95));
      for (const s of [-1, 1]) G.add(box(len, 0.35, 0.38, wood, 0, 0, s * (A / 2 - 0.25)));
      for (let i = 0; i < n; i++) G.add(box(0.32, 0.3, A - 0.3, pale, -len / 2 + (len * (i + 0.5)) / n, 0.08, 0));
      G.rotation.z = tilt; const H = new T.Group(); H.add(G); H.rotation.y = { w: 0, e: Math.PI, s: Math.PI / 2, n: -Math.PI / 2 }[p.face] ?? (alongX ? 0 : Math.PI / 2);   /* (its head away from its face: the foot) */ H.position.set(x, base + p.z / 2 + 0.2, z); scene.add(H); continue;
    }
    if (k.shape === "stairs") {
      /* builder detail, slice 1: a tread every ten inches or so of run rising away from the foot (p.face), each top a little lighter than the
         one below with a dark nosing shadow at its riser, closed stringers both sides, the head's square (a flight three squares long, or `p.landing` squares of a longer one) a plain
         landing; a handrail with a newel post at the foot on each long side no wall stands against (none where the words say no rail). Only
         the first 9 ft show, the walls' height */
      const alongX = p.w >= p.h, sgn = { w: 1, e: -1, n: 1, s: -1 }[p.face ?? "w"], L = alongX ? w : d, A = alongX ? d : w, top = Math.min(9, p.z);
      const land = p.landing ? p.landing * F : L > 2.5 * F ? L - 2 * F : 0, run = L - land, steps = Math.max(4, Math.round(run / (10 / 12))), rise = top / (steps + (land ? 1 : 0)), sw = 0.35, col = p.color ?? "#7b5634";
      /* a box from u0 to u1 along the flight (feet from the foot), v0 to v1 across it (from its middle), y0 to y1 high */
      const part = (u0, u1, v0, v1, y0, y1, m, o) => scene.add(box(alongX ? u1 - u0 : v1 - v0, y1 - y0, alongX ? v1 - v0 : u1 - u0, m, x + (alongX ? sgn * ((u0 + u1) / 2 - L / 2) : (v0 + v1) / 2), (y0 + y1) / 2, z + (alongX ? (v0 + v1) / 2 : sgn * ((u0 + u1) / 2 - L / 2)), o));
      /* slice 2 (round 1, B1-1: dark gaps as wide as the treads read as a ladder or a grate): the treads touch, a nosing shadow a tenth of a
         tread between them, not black; the treads brighten evenly from the foot (still plainly wood or stone) to the head, a little lighter
         than the floor it arrives at (to the eye 0.7 to 1.14: shade works in linear light) */
      const worn = mat(shade(col, 2.1)), nose = mat(shade(col, 0.28)), strM = mat(shade(col, 0.42)), tone = i => Math.pow(0.56 + (0.6 * i) / Math.max(1, steps - 1), 2.2);   /* (0.20.0, the free paintings: a tavern's flight, too even, came out as flat boards) */
      for (let i = 0; i < steps; i++) { const u0 = (i * run) / steps, u1 = ((i + 1) * run) / steps, hh = rise * (i + 1);
        part(u0, u1, -A / 2 + sw, A / 2 - sw, 0, hh, mat(shade(col, tone(i))));
        part(Math.max(0, u0 - 0.06), u0, -A / 2 + sw, A / 2 - sw, 0, hh - rise + 0.03, nose, { cast: false });   /* under the nosing, on the tread below */
        part(u0, u0 + 0.13, -A / 2 + sw, A / 2 - sw, hh, hh + 0.02, worn, { cast: false });   /* and its worn front edge, pale all the way up */
        for (const v of [-A / 2, A / 2 - sw]) part(u0, u1, v, v + sw, 0, hh + 0.3, strM); }
      /* 0.20.0 (the free paintings of 0.19.0: on boards of its own brown a flight melted into the floor and came out a cot or a box, on flagstones it held): the head's
         landing is scrubbed paler than any floor, boarded across the flight with a dark edge round it, and a soft shadow lies on the floor along the flight's open sides */
      const under = new T.MeshBasicMaterial({ color: 0x120a04, transparent: true, opacity: 0.2, depthWrite: false }); for (const g of [0.3, 0.6, 0.9]) part(-g * 0.6, L + g * 0.6, -A / 2 - g, A / 2 + g, 0.05, 0.07 + g * 0.01, under, { cast: false, receive: false });
      if (land) { const pale = shade(col, 1.75), n = Math.max(2, Math.round(land / 0.95)); part(run, L, -A / 2, A / 2, 0, top, mat(shade(col, 0.42)));
        for (let i = 0; i < n; i++) part(run + 0.1 + (i * (land - 0.3)) / n, run + 0.02 + ((i + 1) * (land - 0.3)) / n, -A / 2 + sw, A / 2 - sw, top, top + 0.03, mat(i % 2 ? pale : shade(col, 1.6)), { cast: false }); part(run - 0.06, run, -A / 2 + sw, A / 2 - sw, 0, top - rise + 0.03, nose, { cast: false }); }
      /* a long side is walled where a wall runs along it for most of the flight */
      const walls = segments(floor).filter(q => q.type === "wall"), along0 = alongX ? p.x : p.y, along1 = along0 + (alongX ? p.w : p.h);
      const walled = e => walls.some(q => { const hz = Math.abs(q.a[1] - q.b[1]) < 1e-6; if (hz !== alongX || Math.abs((hz ? q.a[1] : q.a[0]) - e) > 0.3) return false;
        const [c0, c1] = hz ? [Math.min(q.a[0], q.b[0]), Math.max(q.a[0], q.b[0])] : [Math.min(q.a[1], q.b[1]), Math.max(q.a[1], q.b[1])]; return Math.min(c1, along1) - Math.max(c0, along0) > (along1 - along0) / 2; });
      const railM = mat("#a8784a"), ang = Math.atan2(top - rise, run), slopeLen = Math.hypot(run, top - rise);
      if (!/without a rail|no rail/.test(p.label ?? "")) for (const [v, e] of [[-A / 2 + sw / 2, alongX ? p.y : p.x], [A / 2 - sw / 2, alongX ? p.y + p.h : p.x + p.w]]) {
        if (walled(e)) continue;
        const rail = box(alongX ? slopeLen : 0.3, 0.22, alongX ? 0.3 : slopeLen, railM, x + (alongX ? sgn * (run / 2 - L / 2) : v), rise + (top - rise) / 2 + 3, z + (alongX ? v : sgn * (run / 2 - L / 2)));
        alongX ? (rail.rotation.z = sgn * ang) : (rail.rotation.x = -sgn * ang); scene.add(rail);
        const nv = v < 0 ? -A / 2 + 0.35 : A / 2 - 0.35; part(0, 0.7, nv - 0.35, nv + 0.35, 0, rise + 3.4, mat(shade(col, 0.16)));   /* the newel post at the foot, a dark square inside the flight's edge */
        if (land) part(run, L, v - 0.15, v + 0.15, top + 3, top + 3.22, railM);
      }
      continue;
    }
    if (k.shape === "stepstump" && keep) {
      /* a flight of steps broken off part way: the lower treads still up against the wall, then stones of all sizes where the rest came down */
      const q = rng(hashOf(p.id)), v = p.face === "n" || p.face === "s", up = p.face === "n" || p.face === "w", L0 = v ? p.h : p.w, D = v ? p.w : p.h, n = Math.round(L0 / 0.36);
      const at = (a, b, l, d, hh, tone) => { const u = up ? a : L0 - a - l; return v ? keep.block(p.x + b, p.y + u, d, l, 0, hh, "y", tone) : keep.block(p.x + u, p.y + b, l, d, 0, hh, "y", tone); };
      for (let i = 0; i < n; i++) if (i < n * 0.45) at((i * L0) / n, 0, L0 / n - 0.03, i > n * 0.35 ? D * (0.55 + q() * 0.3) : D, 0.7 * (i + 1), 0.8 + 0.08 * i);
        else for (let j = 0; j < 3; j++) { const s = 0.12 + q() * 0.26; at((i * L0) / n + q() * 0.1, q() * (D - s), s, s * (0.7 + q() * 0.5), 0.4 + s * 4 * q(), 0.55 + q() * 0.4).rotation.y = q() * 3; }
      continue;
    }
    if (k.shape === "stall") {
      /* builder detail, slice 1: an open-fronted pen: straw on the floor (its drawing laid flat), low plank partitions 4 ft high on the three
         sides but its face, posts at the corners, a short half-rail and a gate post each side of the opening, a manger of hay along the back
         and a water bucket in the other back corner */
      const straw = new T.Mesh(new T.PlaneGeometry(w, d), top); straw.rotation.x = -Math.PI / 2; straw.position.set(x, 0.07, z); straw.receiveShadow = true; scene.add(straw);
      /* (slice 2, B1-4: partitions thicker and darker than the straw, so the pen's outline reads; the manger a trough with a rim all round and hay in it) */
      const f = p.face ?? "s", back = { n: "s", s: "n", e: "w", w: "e" }[f], col = p.color ?? "#7a5636", wood = mat(shade(col, 0.5)), dark = mat(shade(col, 0.3)), pt = 0.6, post = 0.7;
      /* a box on side `sd`: u0 to u1 along it (from its west or north end), v0 to v1 in from it, y0 to y1 high */
      const on = (sd, u0, u1, v0, v1, y0, y1, m) => { const hz = sd === "n" || sd === "s", into = sd === "n" || sd === "w" ? 1 : -1, ex = sd === "e" ? x + w / 2 : sd === "w" ? x - w / 2 : null, ez = sd === "s" ? z + d / 2 : sd === "n" ? z - d / 2 : null;
        const a = (u0 + u1) / 2, b = into * (v0 + v1) / 2; scene.add(box(hz ? u1 - u0 : v1 - v0, y1 - y0, hz ? v1 - v0 : u1 - u0, m, hz ? x - w / 2 + a : ex + b, (y0 + y1) / 2, hz ? ez + b : z - d / 2 + a)); };
      const len = sd => (sd === "n" || sd === "s" ? w : d);
      if (keep && /cow stall/.test(p.label ?? "")) {
        /* cows stand tied by the neck, no box round each: a slatted hay rack the whole width of the back wall, a rail before it on posts with a
           tether's ring, a short low board between one beast and the next, a dung channel behind them */
        const Lk = len(back), bare = /\bempty\b|rotted/.test(p.label), pole = mat("#a07c50"), slat = mat("#4a3018");
        on(back, 0, Lk, 0, 1.5, 0, 2.6, mat("#3a2614")); if (!bare) { hay ??= canvasMat(doc, hayDraw); on(back, 0.15, Lk - 0.15, 0.15, 1.35, 2.6, 3.4, hay); }
        for (let u = 0.35; u < Lk; u += 0.85) on(back, u, u + 0.16, 0, 1.5, 2.6, 3.6, slat); on(back, 0, Lk, 1.4, 1.62, 2.6, 3.7, slat);
        on(back, 0, Lk, 2.55, 2.85, 2.7, 3, pole); for (const u of [0, Lk - 0.4]) on(back, u, u + 0.4, 2.5, 2.9, 0, 3.4, dark);
        if (!bare) { on(back, Lk / 2 - 0.22, Lk / 2 + 0.22, 2.45, 2.95, 3, 3.15, mat("#26262a")); for (let j = 0; j < 9; j++) { const u = Lk / 2 + Math.sin(j * 0.75) * 0.32; on(back, u - 0.07, u + 0.07, 2.9 + j * 0.2, 3.14 + j * 0.2, 0.1, 0.22, mat("#7d6a42")); }   /* (a slack rope lying in the straw, not a white stick) */ }
        for (const sd of back === "n" || back === "s" ? ["w", "e"] : ["n", "s"]) { const D = len(sd), lead = back === "n" || back === "w"; on(sd, lead ? 2.9 : D - 5.2, lead ? 5.2 : D - 2.9, 0, 0.25, 0, 2.6, wood); }
        on(f, 0, len(f), 0, 0.55, 0, 0.12, mat("#4e4232")); continue; }
      for (const sd of ["n", "s", "e", "w"]) if (sd !== f) on(sd, 0, len(sd), 0, pt, 0, 4, wood);
      for (const u of [0, len(f) - post]) { on(f, u, u + post, 0, post, 0, 4.6, dark); on(back, u, u + post, 0, post, 0, 4.6, dark); }
      for (const [u0, u1] of [[post, post + 1.3], [len(f) - post - 1.3, len(f) - post]]) on(f, u0, u1, 0, pt, 0, 3.4, wood);
      for (const u of [post + 1.3, len(f) - post - 1.8]) on(f, u, u + 0.5, 0, 0.5, 0, 4.6, dark);
      const Lb = len(back), m1 = pt + Lb * 0.55, md = pt + 1.8, rim = 0.25;
      const rimM = mat("#5a3a1e"); on(back, pt, m1, pt, md, 0, 1.6, dark); for (const [u0, u1, v0, v1] of [[pt, m1, md - rim, md], [pt, m1, pt, pt + rim], [pt, pt + rim, pt, md], [m1 - rim, m1, pt, md]]) on(back, u0, u1, v0, v1, 1.6, 3, rimM);
      hay ??= canvasMat(doc, hayDraw);
      if (!gone(p)) { on(back, pt + rim, m1 - rim, pt + rim, md - rim, 1.6, 2.7, hay);   /* the hay in it */
        /* (0.10.0: level with the rim it came back as bare boards every time: tufts heaped over it, hanging over the front) */
        const q = rng(hashOf(p.id ?? p.label)), m = Math.max(3, Math.round((m1 - pt) / 0.55)); for (let i = 0; i < m; i++) { const u = pt + 0.35 + ((m1 - pt - 0.7) * (i + 0.5)) / m, v = pt + 0.75 + q() * 0.5, at = back === "n" ? [x - w / 2 + u, z - d / 2 + v] : back === "s" ? [x - w / 2 + u, z + d / 2 - v] : back === "w" ? [x - w / 2 + v, z - d / 2 + u] : [x + w / 2 - v, z - d / 2 + u];
          const b = new T.Mesh(new T.SphereGeometry(0.5, 14, 10), hay); b.scale.set(1 + q() * 0.3, 0.9, 1 + q() * 0.3); b.rotation.y = q() * 6; b.position.set(at[0], 2.9, at[1]); b.castShadow = b.receiveShadow = true; scene.add(b); } }
      if (gone(p)) continue;
      const [bx, bz] = (() => { const u = Lb - pt - 0.8, v = pt + 0.8; return back === "n" ? [x - w / 2 + u, z - d / 2 + v] : back === "s" ? [x - w / 2 + u, z + d / 2 - v] : back === "w" ? [x - w / 2 + v, z - d / 2 + u] : [x + w / 2 - v, z - d / 2 + u]; })();
      for (const [rad, hh, c] of [[0.6, 1.5, "#6a4a2c"], [0.47, 1.52, "#2c4a56"]]) { const b = new T.Mesh(new T.CylinderGeometry(rad, rad * 0.85, hh, 20), mat(c)); b.position.set(bx, hh / 2, bz); b.castShadow = b.receiveShadow = true; scene.add(b); }
      continue;
    }
    if (k.shape === "pew") {
      /* 0.11.1: each row a seat at sitting height, its back board behind it and an end board at each end; the floor shows between the rows */
      const { L, A, part } = partOf(p, scene), rows = pewRows(A / F), dp = A / rows, c = p.color ?? "#7b5634", seat = mat(shade(c, 1.1)), dk = mat(shade(c, 0.55)), end = mat(shade(c, 0.75));
      const split = /split/.test(p.label ?? ""), own = /cushions/.test(p.label ?? "");
      for (let i = 0; i < rows; i++) { const v = i * dp, deep = Math.min(2.2, dp * 0.6);
        if (split && i % 2 === hashOf(p.id) % 2) { part(0.2, L * 0.55, v + 0.8, v + 0.8 + deep * 0.7, 0, 0.4, dk); part(L * 0.62, L * 0.86, v + 0.3, v + 0.75, 0, 0.3, end); continue; }   /* (one row down and broken) */
        if (own && i === rows - 1) for (let u = 0.6; u + 2 < L; u += 2.5) part(u, u + 2, v + 0.65, v + deep - 0.1, 1.55, 1.75, mat("#9c3230"));
        part(0.2, L - 0.2, v + 0.35, v + deep, 1.3, 1.55, seat); part(0.2, L - 0.2, v + 0.95, v + 1.02, 1.55, 1.57, dk, { cast: false }); part(0, L, v + 0.1, v + 0.4, 0, p.z, dk);
        for (const u of [0, L - 0.35]) part(u, u + 0.35, v + 0.1, v + deep, 0, 2.1, end); }
      continue;
    }
    if (k.shape === "waterwheel") {
      waterWheel(scene, p, w, d, x, z); continue;
    }
    if (k.shape === "stairwell") {
      /* the hole: its drawing laid flat, and a timber railing round its three sides that are not the head (where you step off) */
      const hole = new T.Mesh(new T.PlaneGeometry(w, d), top); hole.rotation.x = -Math.PI / 2; hole.position.set(x, 0.07, z); scene.add(hole);
      if (/no rail left/.test(p.label ?? "")) continue;   /* 0.21.2: a ruin's, its timber rotted away */
      const railM = mat("#5a3a20"), rh = 3, rt = 0.45;   /* (builder detail, slice 1: darker than the floor's planks, so it reads) */
      for (const side of ["n", "s", "e", "w"]) if (side !== p.face) {
        const hor = side === "n" || side === "s", len2 = hor ? w : d, rx = side === "e" ? x + w / 2 : side === "w" ? x - w / 2 : x, rz = side === "s" ? z + d / 2 : side === "n" ? z - d / 2 : z;
        scene.add(box(hor ? len2 : rt, 0.25, hor ? rt : len2, railM, rx, rh, rz));
        for (const f of [-0.5, 0, 0.5]) scene.add(box(rt, rh, rt, railM, rx + (hor ? f * (len2 - rt) : 0), rh / 2, rz + (hor ? 0 : f * (len2 - rt))));
      }
      continue;
    }
    /* ---- builder detail, slice 2: pieces modelled so their goods have a silhouette, all inside the piece's own box ---- */
    const gd = goodsOf(p);
    if (k.shape === "rack" && (gd.what.length || gd.state === "empty" || gd.state === "wreck")) {
      /* an open timber frame (an end board at each end, a rail along the back at the top and one low down, a middle upright on a long rack)
         and its goods drawn on a clear sheet two thirds up it, so the floor shows between them (a wreck: one end fallen, no rails) */
      const { L, A, part } = partOf(p, scene), fm = mat(shade(p.color ?? "#5b4129", 0.75)), et = 0.3, wreck = gd.state === "wreck";
      part(0, et, 0, A, base, base + hgt * (wreck ? 0.35 : 1), fm); part(L - et, L, 0, A, base, base + hgt, fm);
      if (!wreck) { part(et, L - et, 0, 0.3, base + hgt - 0.3, base + hgt, fm); part(et, L - et, 0, 0.3, base + hgt * 0.3, base + hgt * 0.3 + 0.25, fm); if (L > 7) part(L / 2 - 0.15, L / 2 + 0.15, 0, 0.3, base, base + hgt, fm); }
      const sheet = new T.Mesh(new T.PlaneGeometry(w, d), top); sheet.rotation.x = -Math.PI / 2; sheet.position.set(x, base + hgt * (wreck ? 0.05 : 0.6), z); sheet.receiveShadow = true; scene.add(sheet);
      continue;
    }
    if (k.shape === "statue" && gd.what.includes("armour")) {
      /* an armour stand: crossed feet, a post and a shoulder bar in dark wood; dressed, a mail shirt's shoulders over the bar and a steel helm
         with a ridge on top (empty: the bare stand; a wreck: its post broken off) */
      const { L, A, part, at, ns } = partOf(p, scene), wood = mat("#4a3020"), u = L / 2, v = A / 2, Y = base + hgt, dressed = gd.state === "full" || gd.state === "old";
      /* (0.20.0, fourth review: from above its crossed feet read as a valve wheel): a square plinth */
      part(u - L * 0.46, u + L * 0.46, v - A * 0.46, v + A * 0.46, base, base + 0.35, mat("#6b4a30"));
      part(u - 0.2, u + 0.2, v - 0.2, v + 0.2, base, gd.state === "wreck" ? base + 2 : Y - 0.9, wood); if (gd.state !== "wreck") part(u - L * 0.42, u + L * 0.42, v - 0.18, v + 0.18, Y - 1.75, Y - 1.45, wood);
      if (dressed) { const [X, Z] = at(u, v);
        mailM ??= canvasMat(doc, (g, S) => { g.fillStyle = "#a4a8ae"; g.fillRect(0, 0, S, S); g.strokeStyle = "#5a5e64"; g.lineWidth = 2; for (let y = 4; y < S; y += 8) for (let x = (y % 16) / 2; x < S; x += 8) { g.beginPath(); g.arc(x, y, 3, 0, Math.PI * 2); g.stroke(); } }, { metalness: 0.3, roughness: 0.55 });
        const shirt = new T.Mesh(new T.SphereGeometry(0.5, 20, 12), mailM); shirt.scale.set(ns ? L * 0.62 : A * 0.5, 2.6, ns ? A * 0.5 : L * 0.62); shirt.position.set(X, Y - 2.4, Z); shirt.castShadow = shirt.receiveShadow = true; scene.add(shirt);
        const helm = new T.Mesh(new T.SphereGeometry(0.5, 20, 12), mat("#c2c6cc", { metalness: 0.25, roughness: 0.35 })); helm.position.set(X, Y - 0.55, Z); helm.castShadow = true; scene.add(helm);
        part(u - 0.07, u + 0.07, v - 0.45, v + 0.45, Y - 0.2, Y - 0.02, mat("#5d6064"));
        for (const e of [-1, 1]) { const [PX, PZ] = at(u + e * L * 0.3, v), plate = new T.Mesh(new T.SphereGeometry(0.5, 16, 10), mat("#aeb3ba", { metalness: 0.25, roughness: 0.4 })); plate.scale.set(ns ? 1.1 : 1.5, 0.7, ns ? 1.5 : 1.1); plate.position.set(PX, Y - 1.4, PZ); plate.castShadow = true; scene.add(plate); } }
      continue;
    }
    if (k.shape === "casks") {
      /* casks lying on their sides on a stillage (two rails along it), their heads toward the face, staves and iron hoops round them; a tap
         in the middle cask's head (in every one behind a bar); a wreck has lost every other cask */
      const { L, A, part, at, ns } = partOf(p, scene), m = Math.max(1, Math.round(L / (0.95 * F))), cs = L / m, R = Math.min(cs * 0.46, (hgt - 0.35) / 2), len = A - 0.45, cy = base + 0.35 + R;
      const rail = mat("#4a3220"); for (const v of [A * 0.25, A * 0.75]) part(0.1, L - 0.1, v - 0.2, v + 0.2, base, base + 0.45, rail);
      const staves = canvasMat(doc, (g, S) => { g.fillStyle = shade(p.color ?? "#6b4a2b", 1.15); g.fillRect(0, 0, S, S); for (let x = 0; x < S; x += 11) { g.fillStyle = "#3a2614"; g.fillRect(x, 0, 2, S); } for (const y of [0.1, 0.28, 0.72, 0.9]) { g.fillStyle = gd.state === "full" ? "#2e2e30" : "#5a3a22"; g.fillRect(0, y * S - 4, S, 8); } });
      const head = mat(shade(p.color ?? "#6b4a2b", 0.9));
      for (let i = 0; i < m; i++) { if (gd.state === "wreck" && i % 2) continue; const u = cs * (i + 0.5), [X, Z] = at(u, 0.1 + len / 2), c = new T.Mesh(new T.CylinderGeometry(R, R, len, 24), [staves, head, head]);
        ns ? (c.rotation.x = Math.PI / 2) : (c.rotation.z = Math.PI / 2); c.position.set(X, cy, Z); c.castShadow = c.receiveShadow = true; scene.add(c);
        if (i === Math.floor(m / 2) || /bar/.test(gd.L)) part(u - 0.12, u + 0.12, 0.1 + len, A - 0.02, cy - R * 0.55, cy - R * 0.35, mat("#8a6a2a")); }
      continue;
    }
    if (k.shape === "barrel" && gd.state !== "wreck" && /barrels\b/.test(gd.L) && p.w >= 1 && p.h >= 1) {
      /* barrels (plural) on a big square: four barrels, each with its own head, not one barrel six feet across */
      for (let i = 0; i < 4; i++) { const q = { ...p, id: `${p.id}-${i}`, w: p.w / 2, h: p.h / 2 }, c = new T.Mesh(new T.CylinderGeometry(w / 4 - 0.1, w / 4 - 0.1, hgt, 24), [side, topMaterial(q, doc, {}), side]);
        c.position.set(x + ((i % 2) - 0.5) * w / 2, base + hgt / 2, z + (Math.floor(i / 2) - 0.5) * d / 2); c.castShadow = c.receiveShadow = true; scene.add(c); }
      continue;
    }
    if (p.kind === "oven" && !/fallen in/.test(gd.L)) {
      /* 0.10.0 (a tower's drafts: a red square with a fire in it came back as an open hearth in a crate): a bread oven is a closed dome of
         brick or stone on a square masonry base, a dark arched mouth low in its front with the fire just showing in it, and a hearthstone before it */
      const { L, A, at } = partOf(p, scene), stone = /stone/.test(gd.L), c = stone ? "#a8937c" : p.color ?? "#7a3b2a", n = 96, cv = doc.createElement("canvas"); cv.width = Math.round((w / F) * n); cv.height = Math.round((d / F) * n);
      const g = cv.getContext("2d"), q = rng(hashOf(p.id ?? p.kind)), ft = n / F; orient(p, g, cv.width, cv.height); const LL = L * ft, AA = A * ft, r0 = (x0, y0, ww, hh, f) => { g.fillStyle = f; g.fillRect(x0, y0, ww, hh); };
      r0(0, 0, LL, AA, shade(c, 0.26)); for (let y = 0, i = 0; y < AA; y += ft * 0.75, i++) for (let u = -(i % 2) * ft * 0.6; u < LL; u += ft * 1.2) r0(u + ft * 0.05, y + ft * 0.05, ft * 1.1, ft * 0.65, shade(c, 0.42 + 0.16 * q()));
      const mw = Math.min(2.4, L * 0.32) * ft, slab = Math.min(1.7, A * 0.24) * ft; r0(LL / 2 - mw * 0.95, AA - slab, mw * 1.9, slab, "#4d4a45"); r0(LL / 2 - mw * 0.9, AA - slab + ft * 0.05, mw * 1.8, slab - ft * 0.1, "#b3ada2");
      g.setTransform(1, 0, 0, 1, 0, 0); const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; const sd = mat(shade(c, 0.5)), baseM = new T.Mesh(new T.BoxGeometry(w, 2.6, d), [sd, sd, mat("#ffffff", { map: tx }), sd, sd, sd]); baseM.position.set(x, 1.3, z); baseM.castShadow = baseM.receiveShadow = true; scene.add(baseM);
      /* the dome: courses round it to its crown (its texture's rows), behind the mouth */
      const dm = canvasMat(doc, (g2, S, r2) => { g2.fillStyle = shade(c, 0.45); g2.fillRect(0, 0, S, S); const m = 9; for (let i = 0; i < m; i++) { const y = (S * i) / (2 * m), k = Math.max(5, Math.round(26 * Math.sin((Math.PI * (i + 0.5)) / (2 * m)))); for (let j = 0; j < k; j++) { g2.fillStyle = shade(c, 0.55 + 0.2 * r2() + 0.75 * (1 - i / m)); g2.fillRect((S * j) / k + 0.6, y + 0.8, S / k - 1.2, S / (2 * m) - 1.4); } } });
      const D = A - slab / ft - 0.3, dome = new T.Mesh(new T.SphereGeometry(0.5, 32, 20), dm), [X, Z] = at(L / 2, D / 2 + 0.1), rx = Math.min(L - 0.5, D * 1.35), ns = partOf(p, scene).ns; dome.scale.set(ns ? rx : D, Math.max(3, (p.z - 2.6) * 2), ns ? D : rx); dome.position.set(X, 2.6, Z); dome.castShadow = dome.receiveShadow = true; scene.add(dome);
      const pt2 = partOf(p, scene).part, hm = mw / ft / 2, v1 = A - slab / ft; pt2(L / 2 - hm - 0.35, L / 2 + hm + 0.35, v1 - 1, v1, 2.6, 4.6, mat(shade(c, 0.8))); pt2(L / 2 - hm, L / 2 + hm, v1 - 0.75, v1 + 0.12, 4.6, 4.66, mat("#14100d"), { cast: false });
      if (p.glow && p.lit !== false && place.lived !== false) pt2(L / 2 - hm * 0.7, L / 2 + hm * 0.7, v1 - 0.4, v1 + 0.05, 4.67, 4.7, new T.MeshBasicMaterial({ color: new T.Color("#ff8a2a") }), { cast: false });
      continue;
    }
    if ((k.shape === "cauldron" || (p.kind === "hearth" && /brewing/.test(gd.L))) && /copper/.test(gd.L)) {   /* (0.20.0, fifth review: an inn's was drawn as an open fire) */
      /* 0.10.0 (an orange ring round a black disc came back as a well): a brewing copper is a wide copper pan set in a square block of brick, its
         bright rolled rim standing over it, full of brown wort with foam at its edge, a stoke hole with the fire in it low in the block's front */
      const { L, A, part } = partOf(p, scene), old = /split|verdigris/.test(gd.L), b = "#8a4f3a", brick = canvasMat(doc, (g, S, r) => { g.fillStyle = "#5d5046"; g.fillRect(0, 0, S, S); for (let y = 0, i = 0; y < S; y += 14, i++) for (let u = -(i % 2) * 14; u < S; u += 28) { g.fillStyle = shade(b, 0.8 + 0.45 * r()); g.fillRect(u + 1.5, y + 1.5, 25, 11); } }), R = Math.min(w, d) * 0.4;
      const block = new T.Mesh(new T.BoxGeometry(w, 2.8, d), brick); block.position.set(x, 1.4, z); block.castShadow = block.receiveShadow = true; scene.add(block);
      const cu = mat(old ? "#6f9a83" : "#d08048", { roughness: 0.4, metalness: 0.15 }), ale = canvasMat(doc, (g, S, r) => { g.fillStyle = old ? "#2f2a24" : "#5a3312"; g.fillRect(0, 0, S, S); if (!old) { const l = g.createLinearGradient(0, 0, S, S); for (const [at, c] of [[0.2, "rgba(255,214,150,0)"], [0.4, "rgba(255,226,176,.5)"], [0.52, "rgba(255,214,150,.08)"], [0.64, "rgba(255,220,160,.28)"], [0.75, "rgba(255,214,150,0)"]]) l.addColorStop(at, c); g.fillStyle = l; g.fillRect(0, 0, S, S);
          for (let i = 0; i < 90; i++) { const a = r() * 6.3, q = S * (0.5 - 0.09 * r() * r()); g.fillStyle = r() > 0.4 ? "#e6d6b0" : "#cdb98c"; g.beginPath(); g.arc(S / 2 + Math.cos(a) * q, S / 2 + Math.sin(a) * q, S * (0.012 + 0.022 * r()), 0, 7); g.fill(); } } });   /* (dark wort, the light on it, foam at the rim; wisps of steam were painted as an octopus) */
      for (const [rad, y1, m] of [[R, 3.5, cu], [R * 0.86, 3.52, mat(old ? "#40594d" : "#7d4524")], [R * 0.82, 3.54, ale]]) { const c = new T.Mesh(new T.CylinderGeometry(rad, rad, y1, 36), m); c.position.set(x, y1 / 2, z); c.castShadow = rad === R; c.receiveShadow = true; scene.add(c); }
      part(L / 2 - 0.75, L / 2 + 0.75, A - 0.55, A, 2.8, 2.84, mat("#14100d"), { cast: false }); if (!old && p.lit !== false && place.lived !== false) part(L / 2 - 0.5, L / 2 + 0.5, A - 0.32, A, 2.85, 2.87, new T.MeshBasicMaterial({ color: new T.Color("#ff8a2a") }), { cast: false });
      continue;
    }
    if (/mash tun/.test(gd.L) && gd.state !== "wreck") {
      /* 0.20.0 (fifth review: it read as a straw bale): a wide tub of staves, its rim standing over the wet mash, an oar across it */
      const R = Math.min(w, d) * 0.47, old = place.lived === false, wood = mat("#6b4a2b"), { part, L, A } = partOf(p, scene);
      for (const [rad, y1, m] of [[R, 3.5, wood], [R * 0.86, 3.52, mat("#3f2a18")], [R * 0.82, 3.54, mat(old ? "#3a3026" : "#b08d55")]]) { const c = new T.Mesh(new T.CylinderGeometry(rad, rad, y1, 32), m); c.position.set(x, y1 / 2, z); c.castShadow = rad === R; c.receiveShadow = true; scene.add(c); }
      part(L / 2 - 0.14, L / 2 + 0.14, A * 0.1, A * 0.95, 3.6, 3.75, mat("#c39a62")); part(L / 2 - 0.42, L / 2 + 0.42, A * 0.1, A * 0.36, 3.6, 3.78, mat("#c39a62"));
      continue;
    }
    if (k.shape === "hay" && !/bale|sheaves/.test(gd.L)) {
      /* 0.10.0: "a heap" or "a stack of hay" is loose hay, not the bales drawn before: a mound of tufts, the highest in its middle, wisps fallen round its foot */
      const old = /rotted|black/.test(gd.L), q = rng(hashOf(p.id ?? p.label)),  N = 128, cv = doc.createElement("canvas"); cv.width = Math.round(p.w * N); cv.height = Math.round(p.h * N);
      const g = cv.getContext("2d"), cs = old ? ["#5a5038", "#746848", "#403826", "#66593c"] : ["#bfa552", "#cfb865", "#8f8a42", "#c4ab58", "#a39a4c", "#d8c47a"]   /* (Fable's second look: pale cream read as fleece: gold with green in it, as hay is) */   /* (orange golds, curling over a brown mound, were painted as flames: dull dry straw, nearly straight, the mound under it straw too) */, CW = cv.width, CH = cv.height;
      /* (Fable, second look: strands fanned out from one middle in yellow-green read as a bush. Straw gold, lumps side by side, the strands lying every way) */
      const lumps = [[0.5, 0.5, 0.3, 1], ...Array.from({ length: 6 }, (_, i) => { const a = i * 1.05 + q() * 0.6, e = 0.17 + 0.1 * q(); return [0.5 + Math.cos(a) * e * 1.15, 0.5 + Math.sin(a) * e, 0.15 + 0.06 * q(), 0.78 + 0.3 * q()]; })];
      const strand = (x0, y0, l, c) => { const t = q() * 3.1416, bend = (q() - 0.5) * l * 0.25; g.strokeStyle = c; g.lineWidth = N * (0.012 + 0.012 * q()); g.beginPath(); g.moveTo(x0 - Math.cos(t) * l, y0 - Math.sin(t) * l); g.quadraticCurveTo(x0 - Math.sin(t) * bend, y0 + Math.cos(t) * bend, x0 + Math.cos(t) * l, y0 + Math.sin(t) * l); g.stroke(); };
      for (let i = 0; i < 45; i++) { const a = q() * 6.283, e = 0.38 + 0.08 * q(); strand(CW * (0.5 + Math.cos(a) * e), CH * (0.5 + Math.sin(a) * e), N * (0.04 + 0.04 * q()), shade(cs[i % cs.length], 0.75)); }
      for (const [u, v, rad, lit] of [...lumps.slice(1), lumps[0]]) for (let i = 0; i < 420 * rad / 0.2; i++) { const f = i / (420 * rad / 0.2), a = q() * 6.283, e = Math.sqrt(q()) * rad * (1.05 - 0.55 * f), side = 1 + 0.25 * (Math.sin(a) < 0 ? 1 : -1) * e / rad; strand(CW * (u + Math.cos(a) * e), CH * (v + Math.sin(a) * e), N * (0.035 + 0.05 * q()), shade(cs[Math.floor(q() * cs.length)], lit * side * (0.55 + 0.6 * f))); }
      const under = new T.Mesh(new T.SphereGeometry(0.5, 20, 12), mat(shade(cs[2], 0.9))); under.scale.set(w * 0.62, hgt, d * 0.58); under.position.set(x, 0, z); under.castShadow = true; scene.add(under);
      const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; const top2 = new T.Mesh(new T.PlaneGeometry(w, d), mat("#ffffff", { map: tx, transparent: true, alphaTest: 0.3 })); top2.rotation.x = -Math.PI / 2; top2.position.set(x, hgt * 0.6, z); top2.receiveShadow = true; scene.add(top2);
      continue;
    }
    const heap = flatHeap(p);
    if (heap) {
      const cv = doc.createElement("canvas"); cv.width = Math.round(p.w * 128); cv.height = Math.round(p.h * 128); drawHeap(p, heap, cv.getContext("2d"), cv.width, cv.height, 128);
      const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace;
      const m = new T.Mesh(new T.PlaneGeometry(w, d), mat("#ffffff", { map: tx, transparent: true, alphaTest: 0.4 })); m.rotation.x = -Math.PI / 2; m.position.set(x, base + 0.3, z); m.castShadow = m.receiveShadow = true; scene.add(m);
    } else if (p.kind === "pillar" && !p.post && /stone pillar/.test(p.label ?? "")) {
      if (!/broken-off/.test(p.label)) { /* (round, it was painted as a tub, a barrel's lid, a stone ball: the walls' own pale stone, cut the way piers are) */ const st = mat(COLORS.wallTop); const c = new T.Mesh(new T.CylinderGeometry(w * 0.52, w * 0.52, hgt, 8), st); c.rotation.y = Math.PI / 8; c.position.set(x, base + hgt / 2, z); c.castShadow = c.receiveShadow = true; scene.add(c); }
      else { const N = 128, q = rng(hashOf(p.id ?? p.label)), cv = doc.createElement("canvas"); cv.width = cv.height = Math.round(w / F * N * 1.5); const g = cv.getContext("2d"), C = cv.width / 2, R = cv.width / 3;
        const stone = (X, Y, a, c) => { const m = 5 + Math.floor(q() * 2), t = q() * 7, pts = Array.from({ length: m }, (_, i) => { const e = t + (i + 0.4 * q()) / m * 6.283; return [Math.cos(e) * a * 1.1, Math.sin(e) * a * 0.95]; }); for (const [o, k0, f] of [[a * 0.14, 1.04, "#3b3833"], [0, 1, c], [-a * 0.08, 0.6, shade(c, 1.2)]]) { g.fillStyle = f; g.beginPath(); for (const [u, v] of pts) g.lineTo(X + u * k0 + o, Y + v * k0 + o); g.closePath(); g.fill(); } };
        for (let i = 0; i < 9; i++) { const t = i / 9 * 6.283 + q() * 0.3; stone(C + Math.cos(t) * R * 0.72, C + Math.sin(t) * R * 0.72, R * (0.3 + 0.07 * q()), shade("#b9b3a7", 0.82 + 0.35 * q())); } for (let i = 0; i < 5; i++) { const t = i * 1.257 + q(); stone(C + Math.cos(t) * R * 0.28, C + Math.sin(t) * R * 0.28, R * (0.24 + 0.08 * q()), shade("#a8a297", 0.7 + 0.4 * q())); }
        const under = new T.Mesh(new T.CylinderGeometry(w * 0.4, w * 0.44, 2, 9), mat("#6f6a60")); under.position.set(x, base + 1, z); under.castShadow = true; scene.add(under);
        const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; const lay = new T.Mesh(new T.PlaneGeometry(w * 1.5, d * 1.5), mat("#ffffff", { map: tx, transparent: true, alphaTest: 0.4 })); lay.rotation.x = -Math.PI / 2; lay.position.set(x, base + 2.05, z); lay.receiveShadow = true; scene.add(lay); }
    } else if (p.post) {   /* 0.16.0: a square post turned a little proud of its pale stone pad, so it is no stool */
      scene.add(box(w * 1.7, 0.35, d * 1.7, mat("#c3bcae"), x, base + 0.17, z), box(w * 0.95, hgt - 0.35, d * 0.95, [side, side, top, side, side, side], x, base + 0.35 + (hgt - 0.35) / 2, z));
    } else if (p.kind === "dovecote") {   /* 0.16.0 (Fable review 72: from above it was a flat grey disc): a slated cone in courses on the round wall, the doves' louvre at its point */
      const body = new T.Mesh(new T.CylinderGeometry(w * 0.46, w * 0.46, hgt * 0.6, 28), side); body.position.set(x, base + hgt * 0.3, z); body.castShadow = body.receiveShadow = true; scene.add(body);
      const n = 6, at = i => ({ r: w * 0.5 * (1 - i / (n + 1)), y: base + hgt * 0.6 + hgt * 0.5 * (i / n) });
      for (let i = 0; i < n; i++) { const a = at(i), c = new T.Mesh(new T.CylinderGeometry(a.r * 0.84, a.r, hgt * 0.5 / n, 20, 1), mat(i % 2 ? "#6c6f78" : "#5c5f69", { flatShading: true })); c.position.set(x, a.y + hgt * 0.25 / n, z); c.castShadow = c.receiveShadow = true; scene.add(c); }
      const tip = new T.Mesh(new T.CylinderGeometry(w * 0.02, w * 0.1, hgt * 0.12, 12), mat("#c9c1ae")); tip.position.set(x, base + hgt * 1.12, z); tip.castShadow = true; scene.add(tip);
    } else if (k.round || k.shape === "candle") {
      const c = new T.Mesh(new T.CylinderGeometry(w / 2, w / 2, hgt, 28), [side, top, side]); c.position.set(x, base + hgt / 2, z); c.castShadow = c.receiveShadow = !k.flat; scene.add(c);
    } else if (k.shape === "sack" && !/\bopen\b|basket/.test(gd.L)) {
      /* (a ball with a ringed neck on top was painted as a pot, a shield, a coil of rope: full sacks lying down, side by side, the cloth creased to a tied mouth at one end) */
      const N = 128, q = rng(hashOf(p.id ?? p.label)), long = p.w >= p.h, m = Math.max(1, Math.round((long ? p.w : p.h) / 0.55)), cv = doc.createElement("canvas"); cv.width = Math.round(p.w * N); cv.height = Math.round(p.h * N); const g = cv.getContext("2d"), c0 = shade(p.color ?? "#b49a6a", 1.12);
      const U = (long ? cv.width : cv.height) / m, V = long ? cv.height : cv.width;
      for (let i = 0; i < m; i++) { g.save(); if (long) g.translate(U * (i + 0.5), V / 2); else { g.translate(V / 2, U * (i + 0.5)); g.rotate(-Math.PI / 2); } if (i % 2) g.rotate(Math.PI); g.rotate((q() - 0.5) * 0.16);
        const a = U * 0.47, b = V * 0.47, yk = -b * 0.6, body = () => { g.beginPath(); g.moveTo(-a * 0.2, yk); g.bezierCurveTo(-a * 1.02, yk + b * 0.12, -a * 1.05, b * 0.2, -a * 0.94, b * 0.93); g.quadraticCurveTo(-a * 0.6, b * 0.84, 0, b * 0.92); g.quadraticCurveTo(a * 0.6, b * 0.84, a * 0.94, b * 0.93); g.bezierCurveTo(a * 1.05, b * 0.2, a * 1.02, yk + b * 0.12, a * 0.2, yk); g.closePath(); };
        g.fillStyle = shade(c0, 0.62); g.beginPath(); g.moveTo(-a * 0.16, yk); for (let j = 0; j <= 8; j++) g.lineTo(a * (-0.5 + j / 8), -b * (0.9 + (j % 2) * 0.09)); g.lineTo(a * 0.16, yk); g.closePath(); g.fill(); g.strokeStyle = shade(c0, 1.1); g.lineWidth = N * 0.015; for (let j = -2; j <= 2; j++) { g.beginPath(); g.moveTo(j * a * 0.06, yk); g.lineTo(j * a * 0.2, -b * 0.92); g.stroke(); }
        g.strokeStyle = "rgba(38,24,10,.85)"; g.lineWidth = N * 0.055; body(); g.stroke(); body(); const G = g.createRadialGradient(-a * 0.1, b * 0.1, a * 0.1, 0, b * 0.15, b * 1.05); G.addColorStop(0, shade(c0, 1.22)); G.addColorStop(0.5, shade(c0, 1)); G.addColorStop(1, shade(c0, 0.6)); g.fillStyle = G; g.fill(); g.save(); g.clip();
        g.globalAlpha = 0.16; g.lineWidth = 1.5; g.strokeStyle = "#3a2a14"; for (let u = -a; u < a; u += N * 0.035) { g.beginPath(); g.moveTo(u, -b); g.lineTo(u, b); g.stroke(); } for (let v = -b; v < b; v += N * 0.035) { g.beginPath(); g.moveTo(-a, v); g.lineTo(a, v); g.stroke(); }
        g.globalAlpha = 0.6; g.lineWidth = N * 0.018; for (const u of [-0.75, -0.4, -0.1, 0.25, 0.6]) { g.strokeStyle = shade(c0, 0.55); g.beginPath(); g.moveTo(u * a * 0.2, yk); g.quadraticCurveTo(u * a * 0.8, yk + b * 0.2, u * a, yk + b * (0.45 + 0.3 * q())); g.stroke(); } g.restore();
        g.strokeStyle = "#4a3316"; g.lineWidth = N * 0.05; g.beginPath(); g.moveTo(-a * 0.24, yk); g.lineTo(a * 0.24, yk); g.stroke(); g.restore();
        const b3 = new T.Mesh(new T.SphereGeometry(0.5, 18, 12), mat(shade(c0, 0.6))), bw = long ? w / m : w, bd = long ? d : d / m; b3.scale.set(bw * 0.8, hgt * 0.6, bd * 0.7); b3.position.set(x - w / 2 + (long ? bw * (i + 0.5) : w / 2), base + hgt * 0.3, z - d / 2 + (long ? d / 2 : bd * (i + 0.5))); b3.castShadow = true; scene.add(b3); }
      const tx = new T.CanvasTexture(cv); tx.colorSpace = T.SRGBColorSpace; const lay = new T.Mesh(new T.PlaneGeometry(w, d), mat("#ffffff", { map: tx, transparent: true, alphaTest: 0.3 })); lay.rotation.x = -Math.PI / 2; lay.position.set(x, base + hgt * 0.62, z); lay.receiveShadow = true; scene.add(lay);
    } else if (k.shape === "sack") {
      /* one squashed ball per bag, along the piece's long side */
      const long = p.w >= p.h, m = Math.max(1, Math.round((long ? p.w : p.h) / 0.55)), cloth = mat(p.color ?? "#b49a6a", { roughness: 0.95 });
      /* slice 2: each with its neck tied off on top (an open sack: its grain showing instead) */
      const open = /\bopen\b/.test(gd.L), neck = mat(shade(p.color ?? "#b49a6a", 0.6)), tie = mat("#3a2a18");
      for (let i = 0; i < m; i++) { const b = new T.Mesh(new T.SphereGeometry(0.5, 18, 12), cloth), bw = long ? w / m : w, bd = long ? d : d / m, bx = x - w / 2 + (long ? bw * (i + 0.5) : w / 2), bz = z - d / 2 + (long ? d / 2 : bd * (i + 0.5));
        b.scale.set(bw * 0.95, hgt * 0.84, bd * 0.95); b.position.set(bx, base + hgt * 0.42, bz); b.castShadow = b.receiveShadow = true; scene.add(b);
        const r0 = Math.min(bw, bd) * (open ? 0.3 : 0.17), nk = new T.Mesh(new T.CylinderGeometry(r0 * (open ? 1 : 0.7), r0, open ? 0.05 : hgt * 0.2, 14), open ? mat("#c8a850") : neck);
        nk.position.set(bx, base + (open ? hgt * 0.84 : hgt * 0.9), bz); nk.castShadow = true; scene.add(nk);
        if (!open) { const t = new T.Mesh(new T.CylinderGeometry(r0 * 0.85, r0 * 0.85, 0.12, 14), tie); t.position.set(bx, base + hgt * 0.86, bz); scene.add(t); } }
    } else if (k.shape === "anvil") {
      /* a body and a horn, dark iron */
      const iron = mat("#2e3033", { roughness: 0.5, metalness: 0.3 }), long = p.w >= p.h;
      scene.add(box(long ? w * 0.62 : w, hgt, long ? d : d * 0.62, iron, x - (long ? w * 0.19 : 0), base + hgt / 2, z - (long ? 0 : d * 0.19)));
      const horn = new T.Mesh(new T.CylinderGeometry(0, Math.min(w, d) * 0.3, long ? w * 0.4 : d * 0.4, 16)   /* a cone */, iron); horn.rotation.z = long ? -Math.PI / 2 : 0; if (!long) horn.rotation.x = Math.PI / 2;
      horn.position.set(x + (long ? w * 0.3 : 0), base + hgt * 0.75, z + (long ? 0 : d * 0.3)); horn.castShadow = true; scene.add(horn);
      /* (0.10.0: all dark, it came back as a tub: the worn face on top is bright steel) */
      scene.add(box(long ? w * 0.54 : w * 0.7, 0.06, long ? d * 0.7 : d * 0.54, mat("#62676e", { roughness: 0.6 }), x - (long ? w * 0.19 : 0), base + hgt + 0.03, z - (long ? 0 : d * 0.19), { cast: false }));
    } else {
      if (keep && p.toppled) { const L0 = w * 0.92, q = rng(hashOf(p.id ?? p.label)), m = new T.Mesh(new T.PlaneGeometry(k.shape === "chair" || k.shape === "stool" ? w : L0, d), top); m.rotation.x = -Math.PI / 2; m.rotation.z = (k.shape === "chair" || k.shape === "stool" ? 1.2 : 0.12) * (q() - 0.5); m.position.set(x, base + 0.9, z); m.castShadow = m.receiveShadow = true; scene.add(m); continue; }
      const m = new T.Mesh(new T.BoxGeometry(w, hgt, d), [side, side, top, side, side, side]); m.position.set(x, base + hgt / 2, z);
      m.castShadow = !k.flat; m.receiveShadow = true; scene.add(m);
    }
    if (k.shape === "candle" && burns(p, place.lived === false)) { const fl = new T.Mesh(new T.CylinderGeometry(w * 0.2, w * 0.2, 0.3, 10), new T.MeshBasicMaterial({ color: new T.Color(p.flame ?? "#ffd27a") })); fl.position.set(x, p.z + 0.15, z); scene.add(fl); }
  }
  if (floor.below) return { scene, W, H, pad };   /* (a keep's yard, to be set under an upper level: lit there) */
  /* light from almost straight above (about 87 degrees high) with short soft shadows, a strong sky fill, and the fires' own small glow */
  scene.add(new T.HemisphereLight(0xeef2ff, 0x6a5a40, 1.7));
  const sun = new T.DirectionalLight(0xfff4e2, 1.6); sun.position.set(W / 2 + SUN.x, SUN.y, H / 2 + SUN.z); sun.target.position.set(W / 2, 0, H / 2);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 6; sun.shadow.bias = -0.0005;
  Object.assign(sun.shadow.camera, { left: -W, right: W, top: H, bottom: -H, near: 1, far: 300 }); scene.add(sun); scene.add(sun.target);
  /* (0.20.0: a third as strong as it was: the pool on the floor or the rug before a hearth came out as flames in the free paintings) */
  for (const l of floor.lights ?? []) if (l.kind === "forge" || l.kind === "hearth" || l.kind === "brazier") {
    const p = new T.PointLight(new T.Color(l.color), 13, 7, 2); p.position.set(l.x * F, 3.5, l.y * F); scene.add(p);
  }
  return { scene, W, H, pad };
}

/** Photographs one floor, padded to the image model's ratio; resolves to `{ blob, pad }`: a JPEG of pad.cols x pad.rows squares at `ppsq`
    pixels a square, and where the map sits inside it (`padTo`). */
/** `soft` (0.21.1): also the padded picture out of focus by that share of a square, for a painter that would only copy a picture as finished as a
    camp's drawings (camp.md). */
export async function photograph(place, floor, { ppsq = 64, quality = 0.92, soft = 0, doc = globalThis.document } = {}) {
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
    if (!soft) return { blob, pad, map };
    const s = doc.createElement("canvas"), g = s.getContext("2d"), px = soft * ppsq; s.width = width; s.height = height;
    g.drawImage(canvas, 0, 0); g.filter = `blur(${px}px)`; g.drawImage(canvas, 0, 0);   /* the sharp one under it, or its edges fade to nothing */
    return { blob, pad, map, soft: await toBlob(s) };
  } finally {
    renderer.dispose(); renderer.forceContextLoss?.();
    scene.traverse(o => { o.geometry?.dispose?.(); for (const m of [o.material].flat()) if (m) { m.map?.dispose?.(); m.dispose?.(); } });
  }
}
