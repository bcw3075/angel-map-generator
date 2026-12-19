/* Pictures for a reviewer (castles part 2, slice A): every level of one place from a brief, as the unpainted photograph with the model's
   walls and openings drawn over it, each room's label and each piece's kind written on it, and a text dump of the level beside it.
     NODE_PATH=$(npm root -g) node tools/review/shots.mjs '<brief JSON>' <out folder> [--laid]
   e.g. '{"kind":"castle","size":"small","means":"comfortable","condition":"kept","seed":1}'. Writes <out>/<floor>.png (about 1600 px on
   the long side) and <out>/<floor>.txt (rooms with x, y, w, h and purpose; pieces with kind, label, x, y, w, h; openings; stairs; roofs).
   Drawn over the photograph: walls dark red (a curtain wall's faces thick), parapets purple, open edges orange, doors green (locked: a
   cross; barred: dashed; open: a hollow ring at the middle), windows and slits blue, archways and gaps yellow, a portcullis steel grey with its
   bars ticked across it and labelled "portcullis up" or "portcullis down" (castles part 2, slice C), a murder hole's grate hatched and
   labelled "murder hole"; stairs magenta with their id; rooms by label in white on
   black; pieces outlined in cyan with their kind. Playwright from the global packages, as tools/test/render.mjs.
   Castles part 3: `--laid` also writes <out>/laid/<floor>.png, each level as the module lays it with shared towers (each tower set's master
   photographed alone, tinted, laid on its laid squares and through each copy's transform on theirs, the laid squares outlined dashed:
   orange the corner set, blue the mid-wall set), and <out>/laid/close-<floor>-<set>.png, each tower of a set 600 px beside its master. */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { placeFromBrief } from "../../scripts/brief.mjs";
import { segments } from "../../scripts/place.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const [briefArg, outArg, ...opts] = process.argv.slice(2), laid = opts.includes("--laid");
if (!briefArg || !outArg) { console.log("usage: node tools/review/shots.mjs '<brief JSON>' <out folder>"); process.exit(2); }
const brief = JSON.parse(briefArg), out = path.resolve(outArg), root = path.resolve(new URL("../..", import.meta.url).pathname);
fs.mkdirSync(out, { recursive: true });

/** The text dump of one level. */
function dump(place, f) {
  const n = v => Math.round(v * 100) / 100, L = [`${place.name}`, `level ${f.id} "${f.name}" at ${f.elev ?? 0} ft, outside ${f.outside}${f.on ? `, laid on the ${f.on} level's finished painting` : ""}; map ${place.cols} by ${place.rows} squares`, "", "ROOMS"];
  for (const r of f.rooms) L.push(`  ${r.id} [${r.purpose}${r.kit ? `/${r.kit}` : ""}${r.solid ? ", solid" : ""}] ${r.x},${r.y} ${r.w}x${r.h}${r.bld ? ` bld ${r.bld}` : ""}: ${r.label}`);
  L.push("", "PIECES");
  for (const p of f.pieces) L.push(`  ${p.kind} ${p.id ?? ""} ${n(p.x)},${n(p.y)} ${n(p.w)}x${n(p.h)}${p.face ? ` face ${p.face}` : ""}${p.stair ? ` stair ${p.stair}` : ""}${p.serves ? ` serves ${p.serves.join("+")}` : ""}: ${p.label}`);
  L.push("", "OPENINGS");
  for (const o of f.openings) L.push(`  ${o.kind}${o.locked ? " locked" : ""}${o.open ? " open" : ""}${o.bars ? " barred" : ""}${o.slit ? " slit" : ""}${o.walk ? " (onto the walk)" : ""} ${o.a}-${o.b}${o.bld ? ` bld ${o.bld}` : ""}: ${o.label ?? ""}`);
  L.push("", "STAIRS (entries touching this level)");
  for (const s of place.stairs ?? []) if (s.lower === f.id || s.upper === f.id) L.push(`  ${s.id} ${s.lower}->${s.upper} ${s.x},${s.y} ${s.w}x${s.h} foot ${s.footFace} head ${s.headFace}${s.spiral ? " SPIRAL" : ""}`);
  L.push("", "ROOFS AND WALL TOPS SEEN BELOW");
  for (const r of f.roofs ?? []) L.push(`  ${r.x},${r.y} ${r.w}x${r.h} below ${r.below}${r.flat ? " flat" : ""}${r.bld ? ` bld ${r.bld}` : ""}: ${r.label}`);
  L.push("", `LIGHTS: ${(f.lights ?? []).map(l => `${l.kind} at ${n(l.x)},${n(l.y)} (${l.fixture})`).join("; ") || "none"}`);
  return L.join("\n") + "\n";
}

const place = placeFromBrief(brief), ppsq = Math.max(16, Math.floor(1600 / Math.max(place.cols, place.rows)));
const overlays = place.floors.map(f => ({ id: f.id,
  segs: segments(f).map(s => ({ a: s.a, b: s.b, type: s.type, kind: s.kind, locked: !!s.opening?.locked, bars: !!s.opening?.bars, open: !!s.opening?.open })),
  rooms: f.rooms.map(r => ({ x: r.x, y: r.y, w: r.w, h: r.h, label: r.label, solid: !!r.solid })),
  pieces: f.pieces.map(p => ({ x: p.x, y: p.y, w: p.w, h: p.h, kind: p.kind, hung: false, stair: !!p.stair })),
  stairs: (place.stairs ?? []).filter(s => s.lower === f.id || s.upper === f.id).map(s => ({ x: s.x, y: s.y, w: s.w, h: s.h, id: s.id })) }));
for (const f of place.floors) fs.writeFileSync(path.join(out, `${f.id}.txt`), dump(place, f));

const types = { ".mjs": "text/javascript", ".js": "text/javascript", ".html": "text/html" };
const server = http.createServer((q, r) => {
  const p = path.join(root, decodeURIComponent(new URL(q.url, "http://x").pathname));
  if (q.url === "/") { r.writeHead(200, { "content-type": "text/html" }); return r.end("<!doctype html><title>shots</title>"); }
  if (!p.startsWith(root) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": types[path.extname(p)] ?? "application/octet-stream" }); fs.createReadStream(p).pipe(r);
}).listen(0);
const browser = await chromium.launch();
try {
  const page = await browser.newPage(), errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const shots = await page.evaluate(async ({ brief, ppsq, overlays, laid }) => {
    const B = await import("/scripts/brief.mjs"), { photograph } = await import("/scripts/render.mjs");
    const place = B.placeFromBrief(brief), got = [];
    const bms = {};
    /* the model drawn over a picture (walls, openings, pieces, stairs, rooms' and pieces' words, the level's title) */
    const over = (g, S, f, o, note) => {
        const P = ([x, y]) => [x * S, y * S];
        const seg = (s, col, wd, dash = []) => { g.strokeStyle = col; g.lineWidth = wd; g.setLineDash(dash); g.beginPath(); g.moveTo(...P(s.a)); g.lineTo(...P(s.b)); g.stroke(); g.setLineDash([]); };
        for (const s of o.segs) {
          if (s.type === "door") { seg(s, "#18c030", 5, s.bars ? [4, 3] : []); if (s.locked) { const [x0, y0] = P(s.a), [x1, y1] = P(s.b), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, r = S * 0.22; g.strokeStyle = "#18c030"; g.lineWidth = 2; g.beginPath(); g.moveTo(mx - r, my - r); g.lineTo(mx + r, my + r); g.moveTo(mx + r, my - r); g.lineTo(mx - r, my + r); g.stroke(); } }
          else if (s.type === "window") seg(s, "#2a7fff", 5);
          else if (s.type === "portcullis") { seg(s, "#8a96a8", 7); const [x0, y0] = P(s.a), [x1, y1] = P(s.b), L = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / L, uy = (y1 - y0) / L, k = Math.round(L / (S * 0.25));
            g.strokeStyle = s.open ? "#c8d0dc" : "#20242a"; g.lineWidth = 2; for (let i = 1; i < k; i++) { const px = x0 + ux * L * i / k, py = y0 + uy * L * i / k; g.beginPath(); g.moveTo(px - uy * S * 0.25, py + ux * S * 0.25); g.lineTo(px + uy * S * 0.25, py - ux * S * 0.25); g.stroke(); } }
          else if (s.type === "gap" || s.type === "stub") seg(s, "#f0d020", 4, [6, 4]);
          else if (s.kind === "parapet") seg(s, "#a040e0", 3);
          else if (s.kind === "edge") seg(s, "#ff8a20", 3, [5, 3]);
          else seg(s, "#b01818", s.kind === "curtain" ? 4 : 2.5);
        }
        for (const p of o.pieces) { g.strokeStyle = p.stair ? "#ff30ff" : "#20e0f0"; g.lineWidth = 1.2; g.strokeRect(p.x * S, p.y * S, p.w * S, p.h * S);
          if (p.kind === "grate") { g.save(); g.beginPath(); g.rect(p.x * S, p.y * S, p.w * S, p.h * S); g.clip(); g.strokeStyle = "#ffe060"; g.lineWidth = 1.5;
            for (let d = -p.h * S; d < p.w * S; d += S * 0.18) { g.beginPath(); g.moveTo(p.x * S + d, p.y * S); g.lineTo(p.x * S + d + p.h * S, p.y * S + p.h * S); g.stroke(); } g.restore(); } }
        for (const st of o.stairs) { g.strokeStyle = "#ff30ff"; g.lineWidth = 3; g.strokeRect(st.x * S + 2, st.y * S + 2, st.w * S - 4, st.h * S - 4); }
        const text = (t, x, y, px, fg, bg) => { g.font = `${px}px sans-serif`; const w = g.measureText(t).width; g.fillStyle = bg; g.fillRect(x - w / 2 - 2, y - px * 0.8, w + 4, px * 1.05); g.fillStyle = fg; g.fillText(t, x - w / 2, y); };
        for (const s of o.segs.filter(q => q.type === "portcullis")) text(`portcullis ${s.open ? "up" : "down"}`, (s.a[0] + s.b[0]) / 2 * S, (s.a[1] + s.b[1]) / 2 * S - S * 0.35, Math.max(10, Math.round(S * 0.32)), "#fff", "rgba(40,50,70,0.9)");
        for (const p of o.pieces) text(p.kind === "grate" ? "murder hole" : p.kind, (p.x + p.w / 2) * S, (p.y + p.h / 2) * S + 4, Math.max(9, Math.round(S * 0.3)), "#000", "rgba(200,255,255,0.8)");
        for (const r of o.rooms) if (!r.solid) text(r.label.length > 48 ? `${r.label.slice(0, 46)}…` : r.label, (r.x + r.w / 2) * S, (r.y + 0.9) * S, Math.max(10, Math.round(S * 0.36)), "#fff", "rgba(0,0,0,0.72)");
        for (const st of o.stairs) text(st.id, (st.x + st.w / 2) * S, (st.y + st.h) * S - 4, Math.max(9, Math.round(S * 0.28)), "#fff", "rgba(150,0,150,0.85)");
        text(`${f.name} (${f.id}, ${f.elev ?? 0} ft): ${place.name}${note}`, g.canvas.width / 2, Math.max(14, S * 0.5) + 2, Math.max(13, Math.round(S * 0.45)), "#fff", "rgba(0,0,0,0.8)");
    };
    const b64 = async cv => { const blob = await new Promise(res => cv.toBlob(res, "image/png")), buf = new Uint8Array(await blob.arrayBuffer());
      let t = ""; for (let i = 0; i < buf.length; i += 32768) t += String.fromCharCode(...buf.subarray(i, i + 32768)); return btoa(t); };
    const F = laid ? await import("/scripts/frame.mjs") : null, PL = laid ? await import("/scripts/place.mjs") : null, laidPics = {};
    for (const f of place.floors) {
      const { map } = await photograph(place, f, { ppsq }), bm = bms[f.id] = await createImageBitmap(map), o = overlays.find(x => x.id === f.id);
      const c = document.createElement("canvas"); c.width = bm.width; c.height = bm.height; const g = c.getContext("2d"), S = bm.width / place.cols;
      /* castles part 2 (Fable review 24, A1-1): a level laid on another's finished painting (`on`) is shown as the module lays it: that
         level's picture, dimmed here so the reviewer tells them apart, with only this level's own buildings (a box round each one's rooms) on it */
      if (f.on && bms[f.on]) {
        g.drawImage(bms[f.on], 0, 0); g.fillStyle = "rgba(0,0,0,0.45)"; g.fillRect(0, 0, c.width, c.height);
        for (const b of [...new Set(f.rooms.map(r => r.bld))]) { const rs = f.rooms.filter(r => r.bld === b), x0 = Math.min(...rs.map(r => r.x)), y0 = Math.min(...rs.map(r => r.y)), x1 = Math.max(...rs.map(r => r.x + r.w)), y1 = Math.max(...rs.map(r => r.y + r.h));
          const m = 0.5; g.drawImage(bm, (x0 - m) * S, (y0 - m) * S, (x1 - x0 + 2 * m) * S, (y1 - y0 + 2 * m) * S, (x0 - m) * S, (y0 - m) * S, (x1 - x0 + 2 * m) * S, (y1 - y0 + 2 * m) * S); }
      } else g.drawImage(bm, 0, 0);
      over(g, S, f, o, "");
      const blob = await new Promise(res => c.toBlob(res, "image/png")), buf = new Uint8Array(await blob.arrayBuffer());
      let s = ""; for (let i = 0; i < buf.length; i += 32768) s += String.fromCharCode(...buf.subarray(i, i + 32768));
      got.push({ id: f.id, b64: btoa(s), w: c.width, h: c.height });
      /* castles part 3 (--laid): the level as the module lays it with shared towers: the level's own photograph standing in for every
         other painting (a level laid `on` another, that level's laid picture with this level's buildings on it), each tower set's master
         photographed alone (frame.mjs `framed`) and laid, tinted, on its own laid squares and through each copy's transform (copyTransform)
         on the copy's; the laid squares outlined. Then close-ups of each tower beside its master. */
      if (!laid) continue;
      const Lc = document.createElement("canvas"); Lc.width = bm.width; Lc.height = bm.height; const lg = Lc.getContext("2d");
      if (f.on && laidPics[f.on]) { lg.drawImage(laidPics[f.on], 0, 0);
        for (const b of [...new Set(f.rooms.map(r => r.bld))].filter(b => !place.castle?.towers?.some(t => t.id === b))) { const rs = f.rooms.filter(r => r.bld === b), x0 = Math.min(...rs.map(r => r.x)) - 0.5, y0 = Math.min(...rs.map(r => r.y)) - 0.5, x1 = Math.max(...rs.map(r => r.x + r.w)) + 0.5, y1 = Math.max(...rs.map(r => r.y + r.h)) + 0.5;
          lg.drawImage(bm, x0 * S, y0 * S, (x1 - x0) * S, (y1 - y0) * S, x0 * S, y0 * S, (x1 - x0) * S, (y1 - y0) * S); } }
      else lg.drawImage(bm, 0, 0);
      const sets = F.framesOf(place, f).filter(R => R.set), tint = { corner: "rgba(255,140,0,0.16)", mid: "rgba(0,160,255,0.16)" }, edge = { corner: "#ff8c00", mid: "#00a0ff" };
      const tiles = [];
      for (const R of sets) {
        const v = F.framed(place, PL.forPainter(f), R), ph = await photograph(v.place, v.floor, { ppsq: Math.round(S) }), tb = await createImageBitmap(ph.map);
        const lay = (Q, m, rects) => { lg.save(); lg.beginPath(); for (const r of rects) lg.rect(r.x * S, r.y * S, r.w * S, r.h * S); lg.clip();
          lg.setTransform(...F.copyTransform(R, Q, m, S)); lg.drawImage(tb, R.x * S, R.y * S, R.w * S, R.h * S); lg.setTransform(1, 0, 0, 1, 0, 0);
          lg.fillStyle = tint[R.set]; lg.fillRect(Q.x * S, Q.y * S, Q.w * S, Q.h * S); lg.restore();
          lg.strokeStyle = edge[R.set]; lg.lineWidth = 2; lg.setLineDash([6, 4]); for (const r of rects) lg.strokeRect(r.x * S, r.y * S, r.w * S, r.h * S); lg.setLineDash([]); };
        lay(R, [1, 0, 0, 1], R.laid); for (const cp of R.copies) lay(cp.R, cp.m, cp.laid);
        tiles.push({ set: R.set, list: [{ bld: R.bld, R, m: "master" }, ...R.copies.map(cp => ({ bld: cp.bld, R: cp.R, m: `[${cp.m}]` }))] });
      }
      over(lg, S, f, o, ` (towers laid from their set's master: ${sets.map(R => `${R.set} ${R.bld} to ${R.copies.map(c => c.bld).join(", ")}`).join("; ") || "none on this level"})`);
      laidPics[f.id] = await createImageBitmap(Lc);
      got.push({ id: `laid/${f.id}`, b64: await b64(Lc), w: Lc.width, h: Lc.height });
      for (const T of tiles) {
        const Z = 600, cv = document.createElement("canvas"); cv.width = Z * T.list.length + 10 * (T.list.length - 1); cv.height = Z + 34; const cg = cv.getContext("2d"); cg.fillStyle = "#222"; cg.fillRect(0, 0, cv.width, cv.height);
        T.list.forEach((x, i) => { cg.drawImage(Lc, x.R.x * S, x.R.y * S, x.R.w * S, x.R.h * S, i * (Z + 10), 34, Z, Z); cg.fillStyle = "#fff"; cg.font = "18px sans-serif"; cg.fillText(`${x.bld} (${x.m})`, i * (Z + 10) + 8, 24); });
        got.push({ id: `laid/close-${f.id}-${T.set}`, b64: await b64(cv), w: cv.width, h: cv.height });
      }
    }
    return got;
  }, { brief, ppsq, overlays, laid });
  if (laid) fs.mkdirSync(path.join(out, "laid"), { recursive: true });
  for (const s of shots) { const file = path.join(out, `${s.id}.png`); fs.writeFileSync(file, Buffer.from(s.b64, "base64")); console.log(`shots: ${file} (${s.w}x${s.h})${s.id.startsWith("laid/") ? "" : ` and ${s.id}.txt`}`); }
  if (errors.length) { console.log(`page errors: ${errors.join("\n")}`); process.exitCode = 1; }
} finally { await browser.close(); server.close(); }
