/* The render test: photographs the test building in headless Chromium (Playwright over a tiny local web server)
   and saves tools/test/out/<id>-<floor>.jpg to look at. Run from the repo's root: node tools/test/render.mjs */
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const root = path.resolve("."), out = path.join(root, "tools/test/out");
fs.mkdirSync(out, { recursive: true });
const types = { ".mjs": "text/javascript", ".js": "text/javascript", ".html": "text/html" };
const server = http.createServer((q, r) => {
  const p = path.join(root, decodeURIComponent(new URL(q.url, "http://x").pathname));
  if (q.url === "/" ) { r.writeHead(200, { "content-type": "text/html" }); return r.end("<!doctype html><title>render</title>"); }
  if (!p.startsWith(root) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": types[path.extname(p)] ?? "application/octet-stream" }); fs.createReadStream(p).pipe(r);
}).listen(0);
const port = server.address().port;
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
try {
  const page = await browser.newPage();
  const errors = []; page.on("pageerror", e => errors.push(e.message)); page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
  await page.goto(`http://127.0.0.1:${port}/`);
  /* the 0.1.1 test smithy and the three furnished buildings (0.2.0) */
  const all = await page.evaluate(async () => {
    const { testSmithy } = await import("/scripts/place.mjs"), B = await import("/scripts/brief.mjs"), { photograph } = await import("/scripts/render.mjs"), F = await import("/scripts/furnish.mjs");
    const places = [testSmithy(), F.furnish(F.smithyShell(testSmithy())), F.furnish(F.houseShell()), F.furnish(F.shopShell()), B.placeFromBrief({ kind: "smithy", size: "small", means: "humble", seed: 1 }), B.placeFromBrief({ kind: "house", size: "medium", means: "humble", seed: 1 }),
      /* 0.4.0: every floor of a house with a cellar and two upper floors, and of a smithy with an upper floor over its house end */
      B.placeFromBrief({ kind: "house", size: "medium", means: "comfortable", seed: 2, cellar: true, upper: 2 }), B.placeFromBrief({ kind: "smithy", size: "medium", means: "humble", seed: 1, cellar: true, upper: 1 }),
      /* 0.7.0: a crumbling and a fallen ruin (the house with its cellar), a crypt under a chapel, and a large defiled crypt alone */
      B.placeFromBrief({ kind: "smithy", size: "medium", means: "humble", condition: "crumbling", seed: 1 }), B.placeFromBrief({ kind: "house", size: "medium", means: "humble", condition: "fallen", seed: 2, cellar: true }),
      B.placeFromBrief({ kind: "crypt", size: "medium", means: "grand", condition: "tended", entrance: "house", seed: 1 }), B.placeFromBrief({ kind: "crypt", size: "small", means: "grand", condition: "defiled", entrance: "house", seed: 1 }), B.placeFromBrief({ kind: "crypt", size: "medium", means: "humble", condition: "tended", entrance: "house", seed: 1 }), B.placeFromBrief({ kind: "crypt", size: "large", means: "comfortable", condition: "defiled", entrance: "none", seed: 1 })], got = [];
    for (const place of places) for (const floor of place.floors.length > 1 ? place.floors : [place.floors[0]]) {
      const t0 = performance.now(), { blob, map, pad } = await photograph(place, floor, { ppsq: 64 });
      const buf = new Uint8Array(await blob.arrayBuffer()); let s = ""; for (let i = 0; i < buf.length; i += 32768) s += String.fromCharCode(...buf.subarray(i, i + 32768));
      /* 0.4.2 (MG-1): the level's picture is the map alone, the painter's is padded */
      const dims = async b => { const bm = await createImageBitmap(b); return [bm.width, bm.height]; }, [pw, ph] = await dims(blob), [mw, mh] = await dims(map);
      got.push({ id: place.id, floor: floor.id, ms: Math.round(performance.now() - t0), b64: btoa(s), size: buf.length, padded: [pw, ph], map: [mw, mh], want: [Math.round(place.cols * 64), Math.round(place.rows * 64)], padWant: [Math.round(pad.cols * 64), Math.round(pad.rows * 64)] });
    }
    return got;
  });
  /* 0.5.2: buildings on spots, from reads of the land Survey Sheet made from its test data (tools/test/data/lands.json, git-ignored: the
     data names campaign places; made by readLand from the Survey Sheet repo's test data). Skipped when the file isn't there. */
  const landsFile = path.join(root, "tools/test/data/lands.json");
  if (fs.existsSync(landsFile)) {
    const lands = JSON.parse(fs.readFileSync(landsFile, "utf8"));
    const more = await page.evaluate(async lands => {
      const B = await import("/scripts/brief.mjs"), { photograph } = await import("/scripts/render.mjs"), got = [];
      for (const [k, land] of Object.entries(lands)) {
        const [kind, where, yf] = k.split("|"), place = B.placeFromBrief({ kind, size: "medium", means: "comfortable", seed: 3 }, { land });
        const { map } = await photograph(place, place.floors[0], { ppsq: 48 });
        const buf = new Uint8Array(await map.arrayBuffer()); let s = ""; for (let i = 0; i < buf.length; i += 32768) s += String.fromCharCode(...buf.subarray(i, i + 32768));
        got.push({ id: `spot-${kind}-${where.replace(/ /g, "-")}-${yf}`, floor: "ground", ms: 0, b64: btoa(s), size: buf.length, padded: [0, 0], map: [0, 0], want: [0, 0], padWant: [0, 0] });
      }
      return got;
    }, lands);
    all.push(...more);
  }
  for (const res of all) {
    const file = path.join(out, `${res.id}-${res.floor}.jpg`);
    fs.writeFileSync(file, Buffer.from(res.b64, "base64"));
    console.log(`render: ${file} (${res.size} bytes, ${res.ms} ms; padded ${res.padded.join("x")}, map ${res.map.join("x")})`);
    if (res.map.join() !== res.want.join() || res.padded.join() !== res.padWant.join()) { errors.push(`${res.id} ${res.floor}: map ${res.map} for ${res.want}, padded ${res.padded} for ${res.padWant}`); }
  }
  if (errors.length) { console.log("errors: " + errors.join("\n")); process.exitCode = 1; }
} finally { await browser.close(); server.close(); }
