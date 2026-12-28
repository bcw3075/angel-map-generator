/* The build window in a real page (Playwright, by hand, not in the gate): NODE_PATH=$(npm root -g) node tools/test/windowpage.mjs [out folder]
   A small stand-in for Foundry's DialogV2 (its markup, submit, render call and setPosition), so it proves the page's own working: what shows,
   what the picks do, that Enter builds nothing, that Build is in reach. FOUNDRY_CSS=<file>, Foundry's own stylesheet, never kept in this repo,
   makes the pictures look like Foundry, and ICONS=<folder of the npm package @fortawesome/fontawesome-free> gives it icons and ticks; without them only the working is tested. Not Foundry itself: that is a live check. */
import { createServer } from "node:http";
import { readFileSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { extname, join } from "node:path";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)("playwright");
const OUT = process.argv[2] ?? null, CSS = process.env.FOUNDRY_CSS ? readFileSync(process.env.FOUNDRY_CSS, "utf8") : "", ROOT = new URL("../..", import.meta.url).pathname; if (OUT) mkdirSync(OUT, { recursive: true });

const ICONS = process.env.ICONS ?? null, ICON_CSS = ICONS ? `<link rel="stylesheet" href="/icons/css/all.min.css"><style>:root, body, .themed { --font-awesome: "Font Awesome 6 Free" !important; }</style>` : "";
/* Foundry draws a light window on a parchment picture, which isn't here: a plain colour near it */
const PAGE = `<!DOCTYPE html><html><head><style>${CSS}</style>${ICON_CSS}<style>body{background:#3a4a3a} .theme-light .window-content{background:#d8d3c4 !important}</style></head><body><script type="module">
const val = { paintSize: "1K", paintStats: {}, draftSeen: { state: "ready", round: 7 }, windowPlace: {} };
window.asked = []; window.val = val;
globalThis.game = { user: { isGM: true, id: "gm" }, world: {}, time: { serverTime: 1 }, modules: new Map(), settings: { register() {}, get: (m, k) => structuredClone(val[k]), set: async (m, k, v) => { val[k] = v; if (k === "describeAsk") window.asked.push(v.text); } } };
const hooks = {}; globalThis.Hooks = { on: (k, f) => { (hooks[k] ??= new Map()).set(f, f); return f; }, off: (k, f) => hooks[k].delete(f), call: (k, ...a) => { for (const f of hooks[k]?.values() ?? []) f(...a); }, left: () => Object.values(hooks).reduce((n, m) => n + m.size, 0) };
globalThis.canvas = { scene: { id: "s" } }; globalThis.ui = { windows: {}, notifications: { info() {}, warn() {}, error() {} } };
const instances = new Map();
class DialogV2 {
  position = { left: null, top: null, width: 520 }; rendered = false;
  setPosition(p = {}) { Object.assign(this.position, p); const e = this.element; e.style.width = this.position.width + "px"; e.style.height = "auto"; const h = Math.min(e.offsetHeight, innerHeight);
    this.position.left ??= Math.max(0, (innerWidth - e.offsetWidth) / 2); this.position.top ??= Math.max(0, (innerHeight - h) / 2);
    this.position.left = Math.max(0, Math.min(this.position.left, innerWidth - e.offsetWidth)); this.position.top = Math.max(0, Math.min(this.position.top, innerHeight - h)); this.position.height = h;
    e.style.left = this.position.left + "px"; e.style.top = this.position.top + "px"; }
  bringToFront() { window.front = (window.front ?? 0) + 1; }
  static input(o) { return new Promise(done => {
    const a = new DialogV2(), e = document.createElement("dialog"); a.element = e; Object.assign(a.position, o.position); e.className = ["application", "dialog", ...(o.classes ?? [])].join(" "); e.open = true; e.style.position = "absolute"; e.style.margin = 0;
    e.innerHTML = '<header class="window-header"><i class="window-icon ' + o.window.icon + '"></i><h1 class="window-title">' + o.window.title + '</h1><button type="button" class="header-control icon" data-action="close">x</button></header><div class="window-content standard-form"><form class="dialog-form standard-form" autocomplete="off"><div class="dialog-content standard-form"></div><footer class="form-footer"><button type="submit" data-action="ok" autofocus><i class="' + o.ok.icon + '"></i><span>' + o.ok.label + '</span></button></footer></form></div>';
    e.querySelector(".dialog-content").innerHTML = o.content; for (const x of e.querySelectorAll("textarea")) { x.removeAttribute("placeholder"); x.removeAttribute("maxlength"); }
    a.close = () => end(null); const end = v => { a.rendered = false; instances.delete(a); e.remove(); done(v); };
    e.querySelector("form").addEventListener("submit", ev => { ev.preventDefault(); const v = {}; for (const f of ev.target.elements) if (f.name) v[f.name] = f.type === "checkbox" ? f.checked : f.value; window.result = v; end(v); });
    e.querySelector("[data-action=close]").onclick = () => end(null);
    document.body.append(e); a.rendered = true; instances.set(a, a); o.render({}, a); o.render({}, a); e.querySelector("[autofocus]")?.focus(); }); }   /* Foundry's own order: the focus after the render hooks */
}
globalThis.foundry = { utils: { escapeHTML: s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;") }, applications: { instances, api: { DialogV2 } } };
const { askBuild } = await import("/scripts/window.mjs"), { testSmithy } = await import("/scripts/place.mjs");
const sheet = { worldPoint: () => ({}), partyPoint: () => window.party ?? null };
window.openWindow = (last = {}, more = {}) => { window.done = askBuild({ kind: "house", size: "medium", means: "humble", condition: "kept", entrance: "house", seed: 1, upper: 0, cellar: false, stand: "none", power: "water", faith: "", settlement: "", road: false, gate: "shut", painter: "paid", words: "", ...last },
  { fixed: { smithy: { label: "Smithy with the smith's home (furnished)", make: testSmithy }, hand: { label: "Smithy, hand-placed", make: testSmithy } }, faiths: [{ id: "f1", name: "A faith" }], sheet, ...more }).then(r => { window.answer = r; return r; }); };
window.ready = true;
</script></body></html>`;
const TYPES = { ".mjs": "text/javascript", ".js": "text/javascript", ".json": "application/json", ".css": "text/css", ".woff2": "font/woff2" };
const server = createServer((q, r) => { if (q.url === "/") { r.setHeader("content-type", "text/html"); return r.end(PAGE); } try { const b = q.url.startsWith("/icons/") && ICONS ? readFileSync(join(ICONS, q.url.slice(7))) : readFileSync(join(ROOT, q.url.split("?")[0])); r.setHeader("content-type", TYPES[extname(q.url)] ?? "application/octet-stream"); r.end(b); } catch { r.statusCode = 404; r.end(); } });
await new Promise(ok => server.listen(0, "127.0.0.1", ok));
const url = `http://127.0.0.1:${server.address().port}/`, browser = await chromium.launch(), errors = [];
let n = 0; const fails = [];
/** One page at a size and theme with the window open on `last`. */
async function open(last = {}, { w = 1600, h = 1000, theme = "dark", more = {} } = {}) {
  const page = await browser.newPage({ viewport: { width: w, height: h } }); page.on("pageerror", e => errors.push(String(e))); page.setDefaultTimeout(5000);
  await page.goto(url); await page.waitForFunction(() => window.ready); await page.evaluate(t => { document.body.className = `game theme-${t} system-pf2e`; }, theme); await page.evaluate(([l, m]) => { openWindow(l, m); }, [last, more]); await page.waitForSelector(".amg-build"); return page;
}
const rows = p => p.$$eval("[data-amg-row]", r => r.filter(x => x.offsetParent).map(x => x.dataset.amgRow)), text = (p, s) => p.$eval(s, x => x.textContent), cost = p => text(p, ".amg-bar b"), costDone = p => p.waitForFunction(() => /^About|known|^No cost/.test(document.querySelector(".amg-bar b").textContent), null, { timeout: 20000 });
const label = p => text(p, ".form-footer button span");
const t = async (name, f) => { try { await f(); n++; } catch (e) { fails.push(name); console.log(`FAIL ${name}\n  ${String(e.message).split("\n").slice(0, 8).join("\n  ")}`); } };
const TESTS = [
  ["picks show and hide their questions, the price follows, and the button says what it does", async () => {
    const p = await open(); assert.ok(await p.evaluate(() => document.activeElement.classList.contains("dialog-content"))); assert.equal(await label(p), "Build and paint"); await costDone(p); assert.match(await cost(p), /^About /);
    await p.selectOption("[name=kind]", "crypt"); assert.ok((await rows(p)).includes("entrance")); assert.ok(!(await rows(p)).includes("power"));
    await p.selectOption("[name=kind]", "castle"); await p.selectOption("[name=size]", "small"); assert.ok((await rows(p)).includes("onepicture"));
    await p.selectOption("[name=painter]", "none"); assert.ok(!(await rows(p)).includes("onepicture")); assert.equal(await cost(p), "No cost"); assert.equal(await label(p), "Build"); await p.close(); }],
  ["Build gives back the form's own values and every held pick; a pick hidden by another kind comes back", async () => {
    const p = await open({ painter: "practice" }); await p.selectOption("[name=upper]", "2"); await p.check("[name=cellar]"); await p.selectOption("[name=kind]", "crypt"); await p.selectOption("[name=kind]", "house"); assert.equal(await p.inputValue("[name=upper]"), "2"); assert.ok(await p.isChecked("[name=cellar]"));
    await p.selectOption("[name=kind]", "tower"); await p.fill("[name=seed]", "0"); await p.click(".form-footer button"); const r = await p.evaluate(() => done); assert.deepEqual([r.kind, r.upper, r.cellar, r.painter, r.kept.upper, r.kept.cellar, r.kept.seed], ["tower", "2", false, "practice", 2, true, 1]); await p.close(); }],
  ["Enter in a field builds nothing; Enter on the button does; a second press opens no second window; closing gives nothing", async () => {
    const p = await open(); await costDone(p); await p.keyboard.press("Enter"); assert.equal(await p.locator(".amg-build").count(), 1, "Enter as it opens"); await p.focus("[name=seed]"); await p.keyboard.press("Enter"); await p.focus("[name=kind]"); await p.keyboard.press("Enter"); await p.focus("[name=road]"); await p.keyboard.press("Enter"); assert.equal(await p.locator(".amg-build").count(), 1); assert.equal(await p.evaluate(() => window.result), undefined);
    await p.evaluate(() => { const d = done; openWindow(); window.done = d; }); assert.equal(await p.locator(".amg-build").count(), 1); assert.equal(await p.evaluate(() => window.front), 1);
    await p.click("[data-action=close]"); assert.equal(await p.evaluate(() => done), null); await p.evaluate(() => openWindow()); await costDone(p); await p.focus(".form-footer button"); await p.keyboard.press("Enter"); assert.equal((await p.evaluate(() => done)).kind, "house"); await p.close(); }],
  ["the words: the button waits for some, one press asks once, and a failed reading is said and can be tried again", async () => {
    const p = await open(); assert.ok(await p.isDisabled("[data-amg-describe]")); assert.match(await p.getAttribute("[name=words]", "placeholder"), /^For example/); assert.equal(await p.getAttribute("[name=words]", "maxlength"), "1500"); await p.type("[name=words]", "a mill"); assert.ok(await p.isEnabled("[data-amg-describe]"));
    await p.evaluate(() => { const s = game.settings.set; game.settings.set = async (m, k, v) => { if (k === "describeAsk") { asked.push(v.text); throw new Error("refused"); } return s(m, k, v); }; }); await p.click("[data-amg-describe]"); await p.waitForFunction(() => /couldn't be saved/.test(document.querySelector("[data-amg-said]").textContent));
    assert.deepEqual(await p.evaluate(() => asked), ["a mill"]); assert.ok(await p.isEnabled("[data-amg-describe]")); assert.equal(await text(p, "[data-amg-describe] span"), "Fill the form from my words"); await p.close(); }],
  ["the PC painter's words and the hint under Place follow while the window stands open, and nothing listens on after it closes; a drag is remembered", async () => {
    const p = await open({ painter: "draft", stand: "click" }), hint = () => text(p, '[data-amg-hint="stand"]'); assert.match(await text(p, "[data-amg-dot]"), /ready/); assert.match(await hint(), /^Press Build/);
    await p.evaluate(() => { val.draftSeen = { state: "busy" }; Hooks.call("updateSetting", { key: "angel-map-generator.draftSeen" }); canvas.scene = null; Hooks.call("canvasReady"); }); assert.match(await text(p, "[data-amg-dot]"), /busy/); assert.match(await hint(), /^Open an overland sheet/); assert.ok(await p.isDisabled(".form-footer button")); await p.selectOption("[name=stand]", "party"); assert.ok(await p.isDisabled(".form-footer button")); await p.evaluate(() => { window.party = {}; Hooks.call("createToken"); }); assert.ok(await p.isEnabled(".form-footer button"));
    await p.evaluate(() => { const [a] = foundry.applications.instances.values(), h = a.element.querySelector(".window-header"); h.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); a.setPosition({ left: 77, top: 33 }); document.dispatchEvent(new PointerEvent("pointerup")); }); await p.waitForFunction(() => val.windowPlace.left === 77);
    await p.click("[data-action=close]"); assert.equal(await p.evaluate(() => Hooks.left()), 0); await p.evaluate(() => openWindow()); assert.equal(await p.evaluate(() => foundry.applications.instances.values().next().value.position.left), 77); await p.close(); }],
  ["a paid Build waits for its price; a small smithy with two upper floors, refused until 0.19.0, has its price too; a window that can't be drawn closes and says so", async () => {
    const p = await open({ kind: "castle", size: "small" }); await costDone(p); assert.deepEqual(await p.evaluate(() => { const m = document.querySelector("[name=means]"); m.value = "grand"; m.dispatchEvent(new Event("change", { bubbles: true })); return [document.querySelector(".amg-bar b").textContent, document.querySelector(".form-footer button").disabled]; }), ["Working out the cost...", true]); await costDone(p); assert.ok(await p.isEnabled(".form-footer button"));
    await p.click("[data-action=close]"); await p.evaluate(() => openWindow({ kind: "smithy", size: "small", means: "grand", upper: 2 })); await costDone(p); assert.match(await cost(p), /^About /); assert.ok(await p.isEnabled(".form-footer button"));
    await p.click("[data-action=close]"); await p.evaluate(() => { ui.notifications.error = m => { window.said = m; }; delete val.paintStats; const g = game.settings.get; game.settings.get = (m, k) => { if (k === "paintStats") throw new Error("gone"); return g(m, k); }; openWindow(); }); assert.equal(await p.evaluate(() => done), null); assert.match(await p.evaluate(() => said), /couldn't be drawn: gone/); await p.close(); }],
  ["an inn in a village off the road is offered as a tavern: the button changes the form, builds nothing, and is reached by the keyboard", async () => {
    const p = await open({ kind: "inn", size: "small", settlement: "village", road: false, painter: "none" }), b = p.getByRole("button", { name: "Make it a tavern instead" }); await b.waitFor(); await b.focus(); await p.keyboard.press("Enter");
    assert.equal(await p.$eval("[name=kind]", x => x.value), "tavern"); assert.ok(await p.$(".amg-build")); assert.equal(await p.evaluate(() => window.answer), undefined); assert.equal(await b.isVisible(), false); assert.ok((await rows(p)).includes("household")); await costDone(p);
    await p.selectOption("[name=settlement]", "city"); await p.selectOption("[name=kind]", "inn"); assert.equal(await b.isVisible(), false); await p.close(); }],
  ["a holy place's own questions: a faith's forms, whom a chapel serves, the crypt under a large temple, and a faith's offer of what it does keep", async () => {
    const { faithsOf } = await import("../../scripts/faiths.mjs"), faiths = faithsOf([{ id: "a", name: "Faith A", keeps: { temple: false }, shrines: [{ id: "w", label: "A well stone", body: "marker" }, { id: "r", label: "A lamp room", body: "room" }] }, { id: "b", name: "Faith B", shrines: [{ id: "n", label: "A niche", body: "recess" }] }]);
    const p = await open({ kind: "temple", size: "medium", painter: "none" }, { more: { faiths } }), on = async (...r) => { const at = await rows(p); for (const k of r) assert.ok(at.includes(k), `${k} in ${at}`); }, off = async (...r) => { const at = await rows(p); for (const k of r) assert.ok(!at.includes(k), `${k} in ${at}`); };
    await on("faith", "beneath"); await off("cryptState", "form", "beside", "serves"); assert.ok(await p.$eval("[name=beneath] option[value=crypt]", x => x.disabled));
    await p.selectOption("[name=size]", "large"); await p.selectOption("[name=beneath]", "crypt"); await on("cryptState"); assert.equal(await p.$eval("[name=cryptState]", x => x.value), "tended");
    await p.selectOption("[name=faith]", "a"); const b = p.locator("[data-amg-faithful]"); assert.equal(await b.textContent(), "Make it a shrine instead"); await b.click(); assert.equal(await p.$eval("[name=kind]", x => x.value), "shrine"); assert.equal(await b.isVisible(), false);
    await on("form"); await off("beneath", "cryptState", "beside"); await p.selectOption("[name=form]", "r"); assert.equal(await text(p, "[data-amg-plain=upper]"), "One small room");
    await p.selectOption("[name=faith]", "b"); assert.equal(await p.locator("[name=form]").isVisible(), false); assert.equal(await text(p, "[data-amg-plain=form]"), "A niche"); await p.selectOption("[name=faith]", ""); await on("beside"); await off("form");
    await p.selectOption("[name=kind]", "chapel"); await on("serves"); if (OUT) await p.screenshot({ path: join(OUT, "chapel.png") }); await p.selectOption("[name=kind]", "burial"); assert.equal(await text(p, '[data-amg-row="faith"] > label'), "Whose rites"); await costDone(p); await p.close(); }],
  ["Build is on the screen and the form scrolls at every size, for the longest form there is", async () => {
    if (!CSS) return void console.log("  not measured: the sizes need FOUNDRY_CSS");
    for (const [w, h] of [[1000, 760], [1366, 650], [1600, 1000]]) for (const last of [{ kind: "castle", size: "small", stand: "click", settlement: "alone", painter: "draft" }, { kind: "smithy", size: "small", upper: 2, settlement: "city", stand: "party" }]) {
      const p = await open(last, { w, h }), b = await p.locator(".form-footer button").boundingBox(), win = await p.locator(".amg-build").boundingBox(); assert.ok(b.y >= 0 && b.y + b.height <= h, `${w}x${h}: ${JSON.stringify(b)}`); assert.ok(win.y >= 0 && win.y + win.height <= h + 1, `${w}x${h} window ${JSON.stringify(win)}`);
      const s = await p.$eval(".dialog-content", x => [x.scrollWidth - x.clientWidth, x.clientHeight]); assert.ok(s[0] <= 0, `${w}x${h}: scrolls sideways by ${s[0]}`); assert.ok(s[1] > 300); await p.close(); } }]
];
await Promise.all(TESTS.map(([name, f]) => t(name, f)));
if (OUT) {
  const SHOTS = { house: {}, castle: { kind: "castle", size: "small" }, mill: { kind: "mill", painter: "draft", stand: "click" }, crypt: { kind: "crypt", painter: "practice" }, ruin: { condition: "crumbling", painter: "none", settlement: "city", stand: "party" }, smithy: { kind: "smithy", size: "small" }, keep: { kind: "keep", painter: "draft" }, great: { kind: "castle", size: "medium" }, fixed: { kind: "fixed:smithy", painter: "none" }, inn: { kind: "inn", size: "small", settlement: "village", painter: "none" }, tavern: { kind: "tavern", settlement: "village", painter: "none" } };
  const shot = async (name, last, o) => { const p = await open(last, o); await costDone(p); await p.locator(".amg-build").screenshot({ path: join(OUT, `${name}-${o.theme}${o.h < 1000 ? "-small" : ""}.png`) }); await p.close(); };
  for (const theme of ["dark", "light"]) await Promise.all(Object.entries(SHOTS).map(([k, l]) => shot(k, l, { theme })));
  await shot("castle", SHOTS.castle, { theme: "dark", w: 1000, h: 760 });
}
if (errors.length) { fails.push("page errors"); console.log(errors.slice(0, 5).join("\n")); }
await browser.close(); server.close();
console.log(fails.length ? `window page: ${n} passed, ${fails.length} failed` : `window page: all ${n} passed`); process.exit(fails.length ? 1 : 0);
