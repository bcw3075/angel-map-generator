/* Pictures for a reviewer (castles part 3, run 2: castle roofs from one painted sheet), free: nothing is painted.
     NODE_PATH=$(npm root -g) node tools/review/sheetshots.mjs <out folder> [means] [condition]
   Writes, in headless Chromium by the module's own render and laying code (roofsheet.mjs):
   - swatch-sent.jpg: the roof sheet's swatch photograph exactly as the build sends it (padded to the painter's shape), swatch-map.png the
     map part, and swatch-words.txt the painter's words;
   - standin.png: the synthetic stand-in sheet (the swatch photograph tinted, each square of its roof numbered "column,row", the bands the
     laying takes outlined: gables and eaves orange, the ridge strip red, the slope fields green);
   - <size>-<floor>.png: the medium and the great castle's "First storey" (upper) and "Wall walk" (top) levels, their photograph with every
     roof laid from the stand-in as the module lays it (nine-slice, constant scale, darkened a storey further down), each roof outlined and
     its ridge drawn;
   - <size>-close.png: three roofs of different shapes close up (the longest hall, the smallest roof, a roof whose ridge runs along y), the
     model's photograph beside the laid roof. */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const [outArg, means = "comfortable", condition = "kept"] = process.argv.slice(2);
if (!outArg) { console.log("usage: node tools/review/sheetshots.mjs <out folder> [means] [condition]"); process.exit(2); }
const out = path.resolve(outArg), root = path.resolve(new URL("../..", import.meta.url).pathname);
fs.mkdirSync(out, { recursive: true });
const types = { ".mjs": "text/javascript", ".js": "text/javascript", ".html": "text/html" };
const server = http.createServer((q, r) => {
  const p = path.join(root, decodeURIComponent(new URL(q.url, "http://x").pathname));
  if (q.url === "/") { r.writeHead(200, { "content-type": "text/html" }); return r.end("<!doctype html><title>sheet</title>"); }
  if (!p.startsWith(root) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": types[path.extname(p)] ?? "application/octet-stream" }); fs.createReadStream(p).pipe(r);
}).listen(0);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  const page = await browser.newPage(), errors = [];
  page.on("pageerror", e => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  const shots = await page.evaluate(async ({ means, condition }) => {
    const B = await import("/scripts/brief.mjs"), { photograph } = await import("/scripts/render.mjs"), RS = await import("/scripts/roofsheet.mjs"), F = await import("/scripts/frame.mjs");
    const got = [], b64 = async (cv, type = "image/png") => { const blob = cv instanceof Blob ? cv : await new Promise(res => cv.toBlob(res, type, 0.92)), buf = new Uint8Array(await blob.arrayBuffer());
      let t = ""; for (let i = 0; i < buf.length; i += 32768) t += String.fromCharCode(...buf.subarray(i, i + 32768)); return btoa(t); };
    const mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
    const text = (g, t, x, y, px, fg = "#fff", bg = "rgba(0,0,0,0.75)") => { g.font = `${px}px sans-serif`; const w = g.measureText(t).width; g.fillStyle = bg; g.fillRect(x - 2, y - px * 0.85, w + 4, px * 1.1); g.fillStyle = fg; g.fillText(t, x, y); };
    /* the swatch as sent */
    const sheet = RS.sheetFor(means, condition), sw = RS.swatchPlace(sheet), shot = await photograph(sw, sw.floors[0], { ppsq: 64 });
    got.push({ id: "swatch-sent.jpg", b64: await b64(shot.blob) }, { id: "swatch-map.png", b64: await b64(await createImageBitmap(shot.map).then(bm => { const c = mk(bm.width, bm.height); c.getContext("2d").drawImage(bm, 0, 0); return c; })) });
    got.push({ id: "swatch-words.txt", text: `${RS.sheetPrompt(sheet)}\n\n(sheet ${sheet.id}; photograph ${shot.pad.aspect}, padded ${JSON.stringify(shot.pad)})\n` });
    /* the stand-in: the map tinted, the roof's squares numbered, the bands outlined */
    const mb = await createImageBitmap(shot.map), st = mk(mb.width, mb.height), sg = st.getContext("2d"), ks = mb.width / RS.SWATCH.cols;
    sg.drawImage(mb, 0, 0); sg.globalCompositeOperation = "multiply"; sg.fillStyle = "rgb(255,190,120)"; sg.fillRect(0, 0, st.width, st.height); sg.globalCompositeOperation = "source-over";
    const R = RS.SWATCH.roof;
    for (let j = 0; j < R.h; j++) for (let i = 0; i < R.w; i++) { sg.fillStyle = (i + j) % 2 ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.10)"; sg.fillRect((R.x + i) * ks, (R.y + j) * ks, ks, ks); text(sg, `${i},${j}`, (R.x + i) * ks + 4, (R.y + j) * ks + 16, 13, "#000", "rgba(255,255,255,0.65)"); }
    const P = RS.sheetParts(), band = (u, v, col) => { sg.strokeStyle = col; sg.lineWidth = 2; sg.setLineDash([5, 3]); sg.strokeRect(u[0] * ks, v[0] * ks, (u[1] - u[0]) * ks, (v[1] - v[0]) * ks); sg.setLineDash([]); };
    const all = [P.u.gableA[0], P.u.gableB[1]];
    band(all, P.v.eaveA, "#ff8c00"); band(all, P.v.eaveB, "#ff8c00"); band(P.u.gableA, [P.v.eaveA[0], P.v.eaveB[1]], "#ff8c00"); band(P.u.gableB, [P.v.eaveA[0], P.v.eaveB[1]], "#ff8c00");
    band(all, P.v.ridge, "#ff2020"); band(P.u.field, P.v.slopeA, "#20d040"); band(P.u.field, P.v.slopeB, "#20d040");
    got.push({ id: "standin.png", b64: await b64(st) });
    /* the castles' levels with their roofs laid from the stand-in */
    for (const size of ["medium", "large"]) {
      const place = B.placeFromBrief({ kind: "castle", size, means, condition, seed: 1 }), S = 40, closes = [];
      for (const fid of ["upper", "top"]) {
        const f = place.floors.find(x => x.id === fid), list = F.sheetRoofs(place, f), pic = await photograph(place, f, { ppsq: S }), bm = await createImageBitmap(pic.map);
        const c = mk(bm.width, bm.height), g = c.getContext("2d"), s = bm.width / place.cols; g.drawImage(bm, 0, 0);
        const model = mk(bm.width, bm.height); model.getContext("2d").drawImage(bm, 0, 0);
        RS.layRoofs(g, s, st, list, mk);
        for (const r of list) { g.strokeStyle = "#00e5ff"; g.lineWidth = 2; g.setLineDash([6, 4]); g.strokeRect(r.x * s, r.y * s, r.w * s, r.h * s); g.setLineDash([]);
          g.strokeStyle = "rgba(255,40,40,0.9)"; g.lineWidth = 2; g.beginPath(); if (r.ridge === "x") { g.moveTo(r.x * s, (r.y + r.h / 2) * s); g.lineTo((r.x + r.w) * s, (r.y + r.h / 2) * s); } else { g.moveTo((r.x + r.w / 2) * s, r.y * s); g.lineTo((r.x + r.w / 2) * s, (r.y + r.h) * s); } g.stroke();
          text(g, `${r.bld} ${r.w}x${r.h} ridge ${r.ridge}${r.dim < 1 ? ` x${r.dim}` : ""}`, r.x * s + 3, r.y * s + 15, 12); }
        text(g, `${place.name}: ${f.name} (${f.id}): ${list.length} roofs laid from the stand-in sheet (cyan the roof, red its ridge)`, 6, 22, 18);
        got.push({ id: `${size}-${fid}.png`, b64: await b64(c) });
        if (fid === "upper") {
          const long = [...list].filter(r => r.ridge === "x").sort((a, b) => b.w - a.w)[0], small = [...list].sort((a, b) => a.w * a.h - b.w * b.h)[0], turned = list.find(r => r.ridge === "y" && r !== small) ?? list.find(r => r.ridge === "y");
          for (const [r, what] of [[long, "the longest hall"], [small, "the smallest roof"], [turned, "a ridge along y"]]) if (r) closes.push({ r, what, c, model, s });
        }
      }
      const Z = 380, cv = mk(closes.length * (2 * Z + 30), Z + 40), cg = cv.getContext("2d"); cg.fillStyle = "#222"; cg.fillRect(0, 0, cv.width, cv.height);
      closes.forEach(({ r, what, c, model, s }, i) => { const m = 1, x = (r.x - m) * s, y = (r.y - m) * s, w = (r.w + 2 * m) * s, h = (r.h + 2 * m) * s, k = Math.min(Z / w, Z / h), X = i * (2 * Z + 30);
        cg.drawImage(model, x, y, w, h, X, 36, w * k, h * k); cg.drawImage(c, x, y, w, h, X + Z + 10, 36, w * k, h * k);
        text(cg, `${what}: ${r.bld} ${r.w}x${r.h}, ridge ${r.ridge} (model | laid)`, X + 4, 22, 15); });
      got.push({ id: `${size}-close.png`, b64: await b64(cv) });
    }
    return got;
  }, { means, condition });
  for (const s of shots) { const file = path.join(out, s.id); fs.writeFileSync(file, s.text ?? Buffer.from(s.b64, "base64")); console.log(`sheetshots: ${file}`); }
  if (errors.length) { console.log(`page errors: ${errors.join("\n")}`); process.exitCode = 1; }
} finally { await browser.close(); server.close(); }
