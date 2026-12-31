/* Tests for what happens after Build is pressed with painting on (paint.mjs, store.mjs, stairs.mjs, writer.mjs): node tools/test/paintflow.mjs
   Whole builds are walked in Node with the real code, a stand-in Foundry and a stand-in painter: a page that closes after any write, a world
   started again, a refusal for the hour, an answer that fails or comes late, an upload that doesn't go through, the same GM on two pages, a
   copied scene. Every one must still reach the build's end (or say truly why not) and never pay for a picture twice.
   Each "page" is its own copy of the module's code, as in a browser. ONLY='<regex>' runs the tests whose names match; SCRIPTS=<folder>
   walks another copy of scripts/ (to see a test fail on an older release). */
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { AsyncLocalStorage } from "node:async_hooks";
import path from "node:path";
import { pathToFileURL } from "node:url";

const DIR = process.env.SCRIPTS ? pathToFileURL(path.resolve(process.env.SCRIPTS) + "/").href : new URL("../../scripts/", import.meta.url).href;
/* a page's own copy: the files that keep something of a page (`?g=<n>`), handed on to what they import */
const OWN = /\/(paint|store|writer|stairs|mask|doors|progress|bench)\.mjs$/;
registerHooks({ resolve(spec, ctx, next) { const r = next(spec, ctx), g = ctx.parentURL?.match(/\?g=\d+$/)?.[0]; return g && OWN.test(r.url) ? { ...r, url: r.url + g } : r; } });
const mod = (f, g) => import(`${DIR}${f}${g == null ? "" : `?g=${g}`}`);
const { placeFromBrief } = await mod("brief.mjs"), { floorsUp } = await mod("floors.mjs"), { padTo, forPainter, foundryWalls } = await mod("place.mjs");
const { framesOf, framed, yardOnly, sheetRoofs, paintCount } = await mod("frame.mjs"), { sheetOfPlace } = await mod("roofsheet.mjs");

const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null, log = console.log;
let n = 0; const fails = [];
const t = async (name, f) => { if (ONLY && !ONLY.test(name)) return; try { await f(); n++; } catch (e) { fails.push(name); log(`FAIL ${name}\n  ${String(e.stack ?? e).split("\n").slice(0, 8).join("\n  ")}`); } };

const ID = "angel-map-generator", K = `flags.${ID}.`, W = `worlds/w/${ID}`, sleep = ms => new Promise(r => setTimeout(r, ms));
const HOUSE = { kind: "house", size: "small", means: "humble", condition: "kept", seed: 1, upper: 1 }, TALL = { ...HOUSE, size: "medium", upper: 2 };
const FARM = { kind: "farm", size: "small", means: "humble", condition: "kept", seed: 1 }, FORT = { kind: "castle", size: "small", means: "humble", condition: "kept", seed: 1 };
const SHOP = { kind: "shop", size: "large", means: "comfortable", condition: "kept", seed: 1, upper: 1 };   /* its photographs are padded */
const ok = () => ({ path: true, model: "g", cost: 0.034, seconds: 1, look: null }), no = reason => ({ failed: reason });

/* ---------- the stand-in Foundry ---------- */
class Del {} class Rep { constructor(v) { this.v = v; } }
const obj = v => v && typeof v === "object" && !Array.isArray(v), cp = v => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
const merge = (a, b) => { for (const [k, v] of Object.entries(b)) if (obj(v) && obj(a[k])) merge(a[k], v); else a[k] = cp(v); };
const setPath = (o, at, v) => { const ks = at.split("."); let c = o; for (const k of ks.slice(0, -1)) c = obj(c[k]) ? c[k] : (c[k] = {}); const l = ks.at(-1);
  if (v instanceof Del) delete c[l]; else if (v instanceof Rep) c[l] = cp(v.v); else if (obj(v) && obj(c[l])) merge(c[l], v); else c[l] = cp(v); };
const any = new Proxy(function () {}, { get: () => any, apply: () => any });
/* the pages of one browser hear each other; a closed one hears nothing */
const lines = new Set(); globalThis.BroadcastChannel = class { constructor(n) { this.n = n; this.page = here.getStore(); lines.add(this); } postMessage(data) { for (const l of lines) if (l !== this && l.n === this.n && !l.page?.closed) setTimeout(() => here.run(l.page, () => l.onmessage?.({ data })), 0); } };
const here = new AsyncLocalStorage();   /* which page the running code belongs to; a closed page's next write never lands */
let G = 0;
async function world(brief, { dirty = false, policy = ok, uploadFails = () => false, files = new Map(), dt = 0 } = {}) {
  const w = { files, asks: [], notes: [], handed: [], answers: [], pages: [], confirm: false, uploads: [], last: Date.now(), scenes: [], n: 0, writes: 0, skew: 0 };
  const canvas = () => { const c = { width: 1, height: 1, toBlob: cb => cb(new Blob([new Uint8Array(8)], { type: "image/jpeg" })) };
    const g = new Proxy({}, { get: (o, k) => k === "getImageData" ? (x, y, a, b) => { const ww = Math.max(1, Math.round(a)), hh = Math.max(1, Math.round(b)), d = new Uint8ClampedArray(ww * hh * 4).fill(200);
      if (dirty) for (let j = 0; j < hh * 0.7; j++) for (let i = 0; i < ww * 0.7; i++) { const q = (j * ww + i) * 4; d[q] = d[q + 1] = d[q + 2] = 20; } return { width: ww, height: hh, data: d }; } : k in o ? o[k] : any, set: (o, k, v) => { o[k] = v; return true; } });
    c.getContext = () => g; return c; };
  globalThis.document = { createElement: canvas, getElementById: () => null };
  globalThis.Image = class { constructor() { this.width = this.naturalWidth = 320; this.height = this.naturalHeight = 256; } set src(v) { this._s = v; if (/-sheet-/.test(v)) { this.width = this.naturalWidth = 900; this.height = this.naturalHeight = 1125; } setTimeout(() => this.onload?.(), 0); } get src() { return this._s; } decode() { return Promise.resolve(); } };
  globalThis.fetch = async u => { const b = files.get(String(u).split("?")[0]); return b ? { ok: true, status: 200, arrayBuffer: async () => b.slice().buffer, json: async () => JSON.parse(new TextDecoder().decode(b)) } : { ok: false, status: 404 }; };
  const upload = async (s, d, f) => { if (here.getStore()?.closed) await new Promise(() => {}); w.uploads.push(f.name); w.last = Date.now(); if (uploadFails(f.name, w)) throw new Error("upload failed (stand-in)"); const p = `${d}/${f.name}`; files.set(p, new Uint8Array(await f.arrayBuffer())); return { path: p }; };
  globalThis.foundry = { data: { operators: { ForcedReplacement: { create: v => new Rep(v) }, ForcedDeletion: { create: () => new Del() } } }, utils: { escapeHTML: x => x },
    applications: { api: { DialogV2: { confirm: async o => { w.notes.push("DIALOG hourly limit"); w.question = o; return w.confirm; } } }, apps: { FilePicker: { implementation: { createDirectory: async () => {}, upload } } } } };
  const settings = w.settings = { paintMode: "paid", paintFix: "contain", draftSeen: {}, draftWaitS: 0, paintGrant: {}, paintModel: "", paintSize: "1K", paintStats: null };
  globalThis.game = w.game = { user: { id: "gm", isGM: true }, users: { activeGM: { isSelf: true } }, world: { id: "w", lastPlayed: "L" }, time: { get serverTime() { return Date.now() + w.skew; } },
    scenes: { get: id => w.scenes.find(s => s.id === id), has: id => w.scenes.some(s => s.id === id), get contents() { return w.scenes; }, find: f => w.scenes.find(f) }, settings: { get: (m, k) => settings[k] ?? null, set: async (m, k, v) => { settings[k] = v; } } };
  const note = p => m => w.notes.push(p + m); globalThis.ui = { notifications: { info: note(""), warn: note("WARN "), error: note("ERROR ") } };
  console.warn = console.info = () => {}; console.error = (...a) => w.notes.push("CONSOLE " + a.map(String).join(" "));
  const p = w.place = placeFromBrief(brief), up = w.up = floorsUp(p), rev = Date.now().toString(36);
  const put = w.put = (at, d) => { files.set(at, new TextEncoder().encode(typeof d === "string" ? d : JSON.stringify(d))); return at; };
  const floors = {};
  for (const f of up) { floors[f.id] = { photo: put(`${W}/S-${f.id}-model.jpg`, { f: f.id, place: p.name }), mapPhoto: `${W}/S-${f.id}-map.jpg`, painted: null, pad: padTo(p), level: `L-${f.id}` };
    if (forPainter(f) !== f) floors[f.id].paintPhoto = put(`${W}/S-${f.id}-nostairs.jpg`, { f: f.id, bare: 1 });
    const Rs = framesOf(p, f); if (!Rs.length) continue; const list = Rs.map((R, i) => { const v = framed(p, forPainter(f), R); return { R, photo: put(`${W}/S-${f.id}-frame-${i}.jpg`, v), pad: padTo(v.place) }; });
    floors[f.id].frame = { ...list[0], list, around: put(`${W}/S-${f.id}-around.jpg`, yardOnly(f, Rs)), aroundPad: padTo(p) }; }
  w.mk = (id, flags) => { const levels = new Map(up.map(f => [`L-${f.id}`, { id: `L-${f.id}`, background: { src: `${W}/S-${f.id}-map.jpg` }, toObject() { return { background: { ...this.background } }; }, async update(u) { if (here.getStore()?.closed) await new Promise(() => {}); Object.assign(this.background, u.background ?? {}); } }]));
    const s = { id, name: id === "S" ? "the place" : `copy ${id}`, flags: { [ID]: flags }, walls: [], dimensions: { sceneWidth: p.cols * 100, sceneHeight: p.rows * 100, sceneX: 0, sceneY: 0, size: 100 }, L: levels, levels: { get: i => levels.get(i), contents: [...levels.values()] },
      async updateEmbeddedDocuments(kind, us) { if (here.getStore()?.closed) await new Promise(() => {}); if (kind === "Level") for (const u of us) await levels.get(u._id)?.update(u); return us; }, getFlag(m, k) { return cp(this.flags[m]?.[k]); },   /* a copy: nothing may lean on a flag read before a write changing under it */
     
      updateSource(u) { for (const [k, v] of Object.entries(u)) setPath(this, k, v); },
      async update(u) { const page = here.getStore(); if (page?.closed) await new Promise(() => {}); const ch = {}; w.last = Date.now(); for (const [k, v] of Object.entries(u)) { setPath(this, k, v); setPath(ch, k, v instanceof Rep ? v.v : v instanceof Del ? null : v); }
        const a = u[`${K}paint`]; if (a instanceof Rep) w.asks.push({ scene: id, ...cp(a.v) }); if (page) { w.writes++; w.onWrite?.(w.writes, u, page); }
        setTimeout(() => { for (const pg of w.pages) if (!pg.closed) here.run(pg, () => pg.paint.noticePaint(this, ch)); if (a instanceof Rep) here.exit(w.bridge); }, 0); return this; } };
    w.scenes.push(s); return s; };
  /* the bridge: its own page, which only hands asks out and answers them */
  const own = await mod("paint.mjs", ++G); w.answer = (...a) => here.exit(() => own.answer(...a)); w.expire = () => here.exit(() => own.expireAsks());
  w.bridge = () => { const q = own.pending(w.handed.map(h => `${h.sceneId}|${h.seq}`), { kinds: ["paint", "look"] }); if (!q) return; w.handed.push(q); const r = policy(q, w.n++, w); if (!r) return;
    const res = r.path === true ? { ...r, path: put(`${W}/${q.sceneId}-painted-${q.seq}-${w.n}.jpg`, { p: w.n }) } : r; w.last = Date.now();
    setTimeout(() => { w.last = Date.now(); w.answer(q.sceneId, q.seq, res).then(x => w.answers.push(x), e => w.notes.push("CONSOLE answer " + e.message)); }, dt); };
  /* a page of the GM's opens: its own copy of the code, then what main.mjs does at ready */
  w.open = async () => { const g = ++G, pg = { closed: false, paint: await mod("paint.mjs", g), writer: await mod("writer.mjs", g), store: await mod("store.mjs", g), stairs: await mod("stairs.mjs", g), run(f) { return here.run(pg, f); } }; w.pages.push(pg); await pg.run(() => pg.paint.checkLeftovers()); return pg; };
  w.reload = async () => { for (const pg of w.pages) pg.closed = true; const pg = await w.open(); await w.idle(); return pg; };
  const sh = p.floors.some(f => sheetRoofs(p, f).length) ? sheetOfPlace(p) : null;
  w.scene = w.mk("S", { place: { schema: p.schema, model: p, rev, floors, ...(sh ? { sheets: { [sh.id]: { photo: put(`${W}/S-sheet.jpg`, "s"), pad: padTo({ cols: 16, rows: 14 }), sheet: sh } } } : {}) } });
  w.F = k => w.scene.getFlag(ID, k); w.st = () => w.F("place"); w.bg = f => w.scene.L.get(`L-${f}`).background.src.split("?")[0];
  w.page = await w.open();
  /* as writer.mjs `buildPlace` starts the painting */
  w.start = (o = {}) => w.page.run(async () => { const order = ["ground", ...up.map(f => f.id).filter(i => i !== "ground")], m = { practice: false, way: "contain", ...o };
    if (order.length > 1) await w.scene.update({ [`${K}queue`]: { floors: order.slice(1), stairs: (p.stairs ?? []).filter(s => !s.spiral && !s.fallen).map(s => s.id), size: "1K", by: "gm", rev, ...w.page.store.modeFields(m) } });
    await w.page.writer.requestPaint(w.scene, "ground", { size: "1K", queue: order.length > 1 ? rev : null, ...m }); });
  /* until nothing has moved for a while (longer than the pause before a second try) */
  w.idle = async (ms = 170, max = 60e3) => { const t0 = Date.now(); w.last = Date.now(); while (Date.now() - w.last < ms && Date.now() - t0 < max) await sleep(20); };
  w.settled = () => w.idle(1900);
  w.build = async (o = {}, slow = false) => { await w.start(o); await (slow ? w.settled() : w.idle()); return w; };
  w.words = () => w.asks.map(a => `${a.scene !== "S" ? a.scene + ":" : ""}${a.floor}${a.part ? "/" + a.part + (a.fi ?? "") : ""}${a.stairs ? "/" + a.stairs : ""}${a.round > 1 ? "/r" + a.round : ""}${a.attempt > 1 ? "/t" + a.attempt : ""}${a.from ? "(store)" : ""}`).join(" ");
  w.said = re => w.notes.filter(x => re.test(x));
  return w;
}
/** The build came to its end: nothing waiting, no queue, every floor painted, shown and checked, every flight laid. */
function whole(w, tag = "") {
  const p = w.F("paint"), st = w.st(), what = `${tag}: ${JSON.stringify({ state: p?.state, floor: p?.floor, part: p?.part, fi: p?.fi, round: p?.round, stairs: p?.stairs, queue: w.F("queue") })}; ${w.words()}; ${w.said(/WARN|ERROR|CONSOLE/).slice(-3).join(" / ")}`;
  assert.notEqual(p?.state, "waiting", what); assert.equal(w.F("queue"), undefined, what);
  for (const f of w.up) { const e = st.floors[f.id]; assert.ok(e.painted && e.check, `${f.id} painted and checked; ${what}`); assert.notEqual(w.bg(f.id), e.mapPhoto, `${f.id} shows its painting; ${what}`);
    const N = framesOf(w.place, f).length; if (N) assert.equal(new Set(w.asks.filter(a => a.floor === f.id && a.part === "frame").map(a => a.fi)).size, N, `${f.id}: every building; ${what}`); }
  for (const s of (w.place.stairs ?? []).filter(q => !q.spiral && !q.fallen)) assert.ok(w.asks.some(a => a.stairs === s.id), `${s.id} asked; ${what}`);
  if ((w.place.stairs ?? []).some(q => !q.spiral && !q.fallen)) assert.ok(p.placed?.length, `the last flight laid; ${what}`);
}
const paidTwice = w => w.handed.map(h => h.src + "|" + h.prompt.length).filter((x, i, a) => a.indexOf(x) !== i);
const walls = p => { const S = { EDGE_SENSE_TYPES: { NONE: 0, NORMAL: 20, LIMITED: 10 }, WALL_MOVEMENT_TYPES: { NONE: 0, NORMAL: 20 }, WALL_DOOR_TYPES: { DOOR: 1 }, WALL_DOOR_STATES: { CLOSED: 0, OPEN: 1, LOCKED: 2 } };
  return f => foundryWalls(f, { px: 100, ox: 0, oy: 0, S, scope: ID, gen: f.id }).map((x, i) => ({ id: `W${i}`, ...x })); };

/* ---------- finding 2, 1, 6: a page that closes ---------- */
for (const [tag, brief, every] of [["a house", HOUSE, 1], ["a house of three floors", TALL, 6], ["a farm", FARM, 1], ["a small fort", FORT, 13]])
  await t(`pf-1 the page closes after any one write of ${tag}'s build: the next page takes it up to the end, and no picture is paid for twice`, async () => {
    const c = await (await world(brief)).build(); whole(c, "nothing closed"); const N = c.writes, paid = c.handed.length; assert.ok(N > 5);
    for (let i = 1; i <= N; i += every) {
      const w = await world(brief); w.onWrite = (k, u, pg) => { if (k === i) pg.closed = true; };
      w.start().catch(() => {}); await w.idle(); await w.reload();
      if (!w.asks.length) continue;   /* closed before the first ask: nothing was asked */
      whole(w, `closed after write ${i} of ${N}`); assert.deepEqual(paidTwice(w), [], `write ${i}: paid twice; ${w.words()}`); assert.equal(w.handed.length, paid, `write ${i}: ${w.words()}`);
    }
  });
await t("pf-2 a build waiting out the hourly limit goes on after the page is loaded again; the panel and the notices call it waiting, not failed", async () => {
  const w = await world(HOUSE, { policy: (q, i) => (i === 1 ? { failed: "limit", limit: "hour" } : ok()) }); await w.build();
  assert.equal(w.F("paint").limit, "hour"); assert.deepEqual(w.said(/painting failed/), []);
  const { stageOf } = await mod("progress.mjs", 1), now = { server: w.game.time.serverTime, local: Date.now() }; assert.equal(stageOf(w.F("paint"), now).kind, "active"); assert.match(stageOf(w.F("paint"), now).text, /[Ww]aiting for the bridge's hourly/);
  w.confirm = true; await w.reload(); whole(w, "after the limit"); assert.equal(w.asks.length, 4, w.words());
});
await t("pf-2b (MG-8) Enter on the hourly question waits: the button that allows more spending is never the default, and an answer of Wait, or none, allows nothing", async () => {
  for (const answer of [false, null]) {
    const w = await world(HOUSE, { policy: (q, i) => (i === 1 ? { failed: "limit", limit: "hour" } : ok()) }); w.confirm = answer; await w.build();
    assert.equal(w.question.no.default, true); assert.equal(w.question.yes.default, false); assert.match(w.question.no.label, /^Wait$/); assert.match(w.question.window.title, /^Map Generator: /);
    assert.deepEqual(w.settings.paintGrant, {}); assert.equal(w.asks.length, 2, w.words());
  }
});
await t("pf-3 a limit that never lifts: after the last try the wait ends truly, nothing more is asked, and a reload doesn't start it again", async () => {
  const w = await world(HOUSE, { policy: (q, i) => (i >= 1 ? { failed: "limit", limit: "hour" } : ok()) }), real = globalThis.setTimeout;
  globalThis.setTimeout = (f, ms, ...a) => real(f, ms >= 60e3 ? 5 : ms, ...a);   /* the five minutes pass at once */
  try { await w.build(); } finally { globalThis.setTimeout = real; }
  assert.equal(w.F("paint").stopped, true); assert.equal(w.said(/stopped waiting/).length, 1); assert.deepEqual(w.said(/allow more paintings this hour/), []); const n0 = w.asks.length, m = w.notes.length;
  await w.reload(); assert.equal(w.asks.length, n0); assert.deepEqual(w.notes.slice(m), []);
});
await t("pf-4 the world is started again while a picture is painted: it is asked again, once, and the build goes on; a second time it is said, truly", async () => {
  const w = await world(HOUSE, { policy: (q, i) => (i === 0 ? null : ok()) }); await w.build(); for (const p of w.pages) p.closed = true;
  w.game.world.lastPlayed = "L2"; w.skew = -9e9; await w.expire(); assert.equal(w.F("paint").state, "waiting", "not failed by the page that is there first");
  await w.reload(); whole(w, "relaunched"); assert.equal(w.asks.length, 4, w.words()); assert.deepEqual(w.said(/15 minutes/), []);
  const v = await world(HOUSE, { policy: () => null }); await v.build(); v.game.world.lastPlayed = "L2"; await v.reload(); v.game.world.lastPlayed = "L3"; await v.reload(); assert.equal(v.asks.length, 2, v.words());
  assert.equal(v.said(/started again while this painting waited/).length, 1, v.notes.join(" / ")); v.game.world.lastPlayed = "L4"; await v.reload(); assert.equal(v.asks.length, 2); assert.equal(v.said(/started again while this painting waited/).length, 1);
});
await t("pf-5 a failure while the page was away is said once on its return, and a roof sheet's lets its castle go on", async () => {
  let w = await world(HOUSE, { policy: () => null }); await w.build(); for (const p of w.pages) p.closed = true; await w.answer("S", w.asks[0].seq, no("Google was busy.")); await w.idle();
  await w.reload(); assert.equal(w.said(/the painting failed\. Google was busy\./).length, 1); assert.equal(w.F("queue"), undefined); const m = w.notes.length; await w.reload(); assert.deepEqual(w.notes.slice(m), []); assert.equal(w.asks.length, 1);
  w = await world(FORT, { policy: (q, i, x) => (x.F("paint").part === "roofsheet" ? null : ok()) }); await w.build(); assert.equal(w.F("paint").part, "roofsheet"); for (const p of w.pages) p.closed = true;
  await w.answer("S", w.F("paint").seq, no("busy")); await w.idle(); await w.reload(); whole(w, "the sheet failed"); assert.equal(w.asks.filter(a => a.part === "roofsheet").length, 1);
});
await t("pf-6 a build left for more than a day asks for nothing by itself: said once", async () => {
  const w = await world(HOUSE); w.onWrite = (k, u, pg) => { if (Object.keys(u).some(x => /paint\.check$/.test(x))) pg.closed = true; }; w.start(); await w.idle(); w.onWrite = null;
  w.scene.flags[ID].paint.seq -= 25 * 3600e3; await w.reload(); await w.reload(); assert.equal(w.asks.length, 1, w.words()); assert.equal(w.said(/more than a day ago/).length, 1);
});

/* ---------- finding 4, 5: a step that fails ---------- */
await t("pf-7 each upload of a build fails once: the build reaches its end, everything shown, nothing paid twice", async () => {
  for (const [brief, step] of [[HOUSE, 1], [SHOP, 1], [FARM, 1], [FORT, 9]]) {
    const c = await (await world(brief)).build(), N = c.uploads.length;
    for (let i = 0; i < N; i += step) { if (/^store-/.test(c.uploads[i])) continue; let k = 0; const w = await world(brief, { uploadFails: () => k++ === i }); await w.build({}, true); whole(w, `${brief.kind}, upload ${i} (${c.uploads[i]})`); assert.equal(w.handed.length, c.handed.length, w.words()); }
  }
});
await t("pf-8 an upload that never goes through: the later buildings and floors are still asked, and the words say what the map shows", async () => {
  let w = await world(FARM, { uploadFails: (f, x) => /-framed-/.test(f) && x.asks.at(-1).fi === 0 }); await w.build({}, true);
  assert.equal(w.words(), "ground/surround ground/frame0 ground/frame1 upper/frame0 upper/frame1 ground/house-stair-upper"); assert.equal(w.said(/building 1 of 2 couldn't be laid on the map .*the map shows what was there before/).length, 2, w.notes.join(" / ")); assert.deepEqual(w.said(/painting is kept/), []);
  assert.match(w.st().floors.ground.painted, /framed/, "the second building is laid"); assert.match(w.bg("ground"), /stairs/, "and the stairs over it");
  w = await world(SHOP, { uploadFails: f => /S-ground-paint-.*-map/.test(f) }); await w.build({}, true); assert.equal(w.F("queue"), undefined); assert.ok(w.asks.some(a => a.floor === "upper") && w.asks.some(a => a.stairs), w.words());
  assert.equal(w.bg("ground").includes("paint"), false); assert.equal(w.said(/ground floor came back painted but couldn't be put on the map/).length, 1, w.notes.join(" / ")); assert.equal(w.asks.filter(a => a.part === "surround").length, 0, "no ground asked in its place");
});
await t("pf-9 (MG-2) each repaint fails: the first painting is kept with its check, the rest of the build goes on, and no more is asked than planned", async () => {
  for (const brief of [HOUSE, FARM, SHOP]) {
    const w = await world(brief, { dirty: true, policy: (q, i, x) => (x.F("paint").round === 2 ? no("The model gave no picture.") : ok()) }); await w.build(); whole(w, brief.kind);
    const c = paintCount(w.place); assert.ok(w.asks.length <= c.most, `${w.asks.length} of at most ${c.most}`); assert.equal(new Set(w.asks.map(a => [a.floor, a.part, a.fi, a.stairs, a.round, a.attempt].join())).size, w.asks.length, w.words());
    for (const f of w.up) { const k = w.st().floors[f.id].check; assert.equal(k.kept, "first"); assert.match(k.repaintFailed, /no picture/); }
    assert.ok(w.said(/the repaint failed .*the first painting is kept/).length); assert.deepEqual(w.said(/: the painting failed/), []);
  }
});
await t("pf-10 a first painting that fails stops the asks as before; the buildings not painted show their photographs, the stairs are marked, and it says so", async () => {
  const w = await world(FARM, { policy: (q, i) => (i === 2 ? no("busy") : ok()) }); await w.build(); assert.equal(w.asks.length, 3); assert.equal(w.said(/1 building\(s\) on the ground floor show their plain photograph/).length, 1, w.notes.join(" / ")); assert.ok(w.uploads.some(f => /-plain-1-/.test(f)));
  const h = await world(HOUSE, { policy: (q, i) => (i === 1 ? no("busy") : ok()) }); await h.build(); assert.equal(h.asks.length, 2); assert.ok(h.st().floors.ground.stairs, "the flight marked"); assert.equal(h.F("queue"), undefined);
});
await t("pf-11 (MG-15 d) a stairs sheet that can't be laid is said and marked once, never tried again at a load", async () => {
  const w = await world(HOUSE, { uploadFails: f => /-stairs-/.test(f) }); await w.build({}, true); assert.equal(w.said(/couldn't be laid on the floors/).length, 1); assert.ok(Array.isArray(w.F("paint").placed)); const m = w.notes.length, u = w.uploads.length;
  await w.reload(); assert.deepEqual(w.notes.slice(m), []); assert.equal(w.uploads.length, u);
});

/* ---------- finding 7: a late answer ---------- */
await t("pf-12 a painting that comes after its wait is laid, stored and counted, and its build goes on; one replaced meanwhile is stored", async () => {
  const w = await world(HOUSE, { policy: (q, i) => (i === 0 ? null : ok()) }); await w.build(); w.skew = 16 * 60e3; await w.expire(); await w.idle(); assert.equal(w.F("paint").state, "failed");
  await w.answer("S", w.asks[0].seq, { ...ok(), path: w.put(`${W}/late.jpg`, "x") }); await w.idle(); whole(w, "late"); assert.equal(w.st().tally.paid, 3); assert.equal(w.asks.length, 3, w.words());
  const v = await world(HOUSE, { policy: () => null }); await v.build(); v.skew = 16 * 60e3; await v.expire(); await v.idle(); await v.page.run(() => v.page.writer.requestPaint(v.scene, "upper", { practice: false })).catch(() => v.page.run(() => v.page.writer.requestPaint(v.scene, "ground", { practice: false, size: "2K" })));
  await v.answer("S", v.asks[0].seq, { ...ok(), path: v.put(`${W}/late2.jpg`, "x") }); await v.idle(); const kept = [...v.files].filter(([k]) => /store-/.test(k)).map(([, b]) => new TextDecoder().decode(b)); assert.ok(kept.some(x => /late2/.test(x)), "stored"); assert.equal(v.st().tally.paid, 1); assert.equal(v.F("paint").state, "waiting", "the new ask untouched");
});
await t("pf-13 a painting that came back while the page was away is stored and counted, once", async () => {
  const w = await world(FARM, { policy: () => null }); await w.build(); for (const p of w.pages) p.closed = true; await w.answer("S", w.asks[0].seq, { ...ok(), path: w.put(`${W}/away.jpg`, "x") }); await w.idle(); await w.reload();
  assert.equal(w.st().tally.paid, 1); assert.ok([...w.files.keys()].some(k => /store-/.test(k))); await w.reload(); assert.equal(w.st().tally.paid, 1);
});

/* ---------- finding 8, 9, 10: who may ask ---------- */
await t("pf-14 (MG-9) asking by hand during a build is refused in words, whatever the build is doing, and the build ends whole", async () => {
  let tried = 0; const w = await world(TALL, { dt: 15 }); w.onWrite = () => { setTimeout(() => { if (w.F("paint") && !w.F("paint").placed && (w.F("paint").state === "waiting" || !w.F("paint").check)) w.page.run(() => w.page.writer.requestPaint(w.scene, "ground", { practice: false, size: "2K" })).then(() => { tried = -1e9; }, e => { if (/still being painted/.test(e.message)) tried++; }); }, 4); };
  await w.build(); assert.ok(tried > 3, `${tried} refused`); whole(w, "asked by hand");
  await w.page.run(() => w.page.writer.requestPaint(w.scene, "ground", { practice: false, size: "2K" })); assert.equal(w.F("paint").size, "2K", "afterwards it may");
  await assert.rejects(w.page.run(() => w.page.stairs.requestStairs(w.scene, w.place.stairs[0].id)), /still being painted/);
});
await t("pf-15 the same GM on two pages: one repaint asked, one check, one store entry, and a page that loads takes it over whole", async () => {
  const w = await world(HOUSE, { dirty: true }); await w.open(); await w.build(); whole(w, "two pages"); const one = await (await world(HOUSE, { dirty: true })).build(); assert.equal(w.asks.length, one.asks.length, w.words()); assert.equal(w.st().tally.paid, one.st().tally.paid);
  const v = await world(HOUSE, { dirty: true, dt: 40 }); v.start(); await sleep(60); await v.open(); await v.idle(); whole(v, "a second page opened meanwhile"); assert.equal(v.asks.length, one.asks.length, v.words());
});
await t("pf-16 a copied scene keeps its finished paintings and drops the running painting; a finished one keeps its paint flag", async () => {
  const w = await world(HOUSE, { policy: (q, i) => (i === 1 ? null : ok()) }); await w.build(); const c = w.mk("C", cp(w.scene.flags[ID])); w.page.paint.dropRunning(c);
  assert.equal(c.getFlag(ID, "paint"), undefined); assert.equal(c.getFlag(ID, "queue"), undefined); assert.ok(c.getFlag(ID, "place").floors.ground.painted && c.getFlag(ID, "place").floors.ground.check); w.bridge(); await w.idle(); assert.ok(w.handed.every(h => h.sceneId === "S"));
  const v = await (await world(HOUSE)).build(), d = v.mk("D", cp(v.scene.flags[ID])); v.page.paint.dropRunning(d); assert.ok(d.getFlag(ID, "paint").placed);
});

/* ---------- finding 3, 12, 13, MG-12 ---------- */
await t("pf-17 only door leaves get the painted door picture: never a portcullis or a yett, over every kind; one given before loses it", async () => {
  const w = await world(HOUSE), { paintedDoors } = await mod("doors.mjs", G); let bars = 0, leaves = 0;
  for (const kind of ["house", "smithy", "castle", "keep", "church", "crypt"]) for (const means of ["humble", "grand"]) { let p; try { p = placeFromBrief({ kind, size: "medium", means, condition: "kept", seed: 1 }); } catch { continue; } const of = walls(p);
    for (const f of p.floors) { const ws = of(f), ups = []; for (const x of ws) if (x.flags[ID].part === "portcullis") x.animation = { type: "swing", texture: "old.png" };
      await paintedDoors({ id: "S", walls: ws, dimensions: { sceneX: 0, sceneY: 0, sceneWidth: p.cols * 100, sceneHeight: p.rows * 100, size: 100 }, updateEmbeddedDocuments: async (k, u) => { ups.push(...u); } }, f.id, Object.assign(document.createElement("canvas"), { width: 60, height: 60 }), 1);
      for (const x of ws) { const u = ups.find(q => q._id === x.id); if (x.flags[ID].part === "portcullis") { bars++; assert.deepEqual(u, { _id: x.id, animation: null }, `${kind} ${f.id}`); } else if (x.door) { leaves++; assert.ok(u["animation.texture"], `${kind} ${f.id}`); } else assert.equal(u, undefined); } } }
  assert.ok(bars >= 2 && leaves > 40, `${bars} ${leaves}`); assert.ok(w);
});
await t("pf-18 (MG-13) a look asked by hand judges the painting the floor kept beside the map's own photograph; showPhoto takes a floor", async () => {
  const w = await (await world(SHOP)).build(), P = w.page; await P.run(() => P.paint.requestLook(w.scene, "ground")); const l = w.F("look"), e = w.st().floors.ground;
  assert.equal(l.painted, e.painted); assert.equal(l.src, e.mapPhoto); assert.deepEqual([l.pad.ox, l.pad.oy, l.pad.cols], [0, 0, w.place.cols]); await assert.rejects(P.run(() => P.paint.requestLook(w.scene, "upper")), /still being answered/);
  await P.run(() => P.paint.showPhoto(w.scene, "upper")); assert.equal(w.bg("upper"), w.st().floors.upper.mapPhoto); assert.notEqual(w.bg("ground"), e.mapPhoto);
});
await t("pf-19 a floor whose level was deleted is passed over with words: no other floor's picture is touched and the rest is painted", async () => {
  const w = await world(TALL), gone = w.up.at(-2).id; assert.notEqual(gone, "ground"); w.scene.L.delete(`L-${gone}`); await w.build({}, true); assert.equal(w.F("queue"), undefined); assert.equal(w.asks.filter(a => a.floor === gone && !a.stairs).length, 0, w.words());
  assert.ok(w.said(/level was deleted/).length); for (const f of w.up.filter(q => q.id !== gone)) assert.ok(w.st().floors[f.id].check, f.id);
});
await t("pf-20 (MG-12) a repaint is asked by the server's clock: a bridge two hours behind stops none, and one from an earlier launch asks for none", async () => {
  const w = await world(HOUSE), S = w.page.store, now = w.game.time.serverTime;
  assert.ok(S.freshAnswer({ launch: "L", done: Date.now() - 2 * 3600e3, doneAt: now - 5000 })); assert.ok(!S.freshAnswer({ launch: "L", done: Date.now(), doneAt: now - 2 * 3600e3 })); assert.ok(!S.freshAnswer({ launch: "K", done: Date.now(), doneAt: now })); assert.ok(!S.freshAnswer({ launch: "L", done: Date.now() }));
});
await t("pf-21 the money: with every painting repainted and every flight tried to the last, a build asks no more than the dialog's most", async () => {
  for (const brief of [HOUSE, FARM, SHOP, FORT]) { const w = await (await world(brief, { dirty: true })).build(), c = paintCount(w.place); assert.ok(w.handed.length <= c.most, `${brief.kind}: ${w.handed.length} of ${c.most}`); }
});
await t("pf-22 the stairs' notice names the way that really paints them anew", async () => {
  const { spillWords } = await mod("stairs.mjs", 1), s = spillWords({ worst: 20, limit: 12, tries: 3, kept: 1, side: 0 }, "the ground floor", "the upper floor"); assert.match(s, /"Paint fresh"/); assert.doesNotMatch(s, /rebuilding the floor/);
});

/* ---------- 0.11.1, the reviews of its fixes ---------- */
const minutes = async f => { const real = globalThis.setTimeout; globalThis.setTimeout = (g, ms, ...a) => real(g, ms >= 60e3 ? 60 : ms, ...a); try { return await f(); } finally { globalThis.setTimeout = real; } };
await t("pf-23 while what is painted can't be saved, nothing more is paid for and nothing is said to be in the store; one that fails once is saved after all", async () => {
  for (const brief of [HOUSE, SHOP, FARM, FORT]) { const w = await world(brief, { uploadFails: () => true }); await w.build({}, true); assert.equal(w.handed.length, 1, `${brief.kind}: ${w.words()}`); assert.equal(w.F("queue"), undefined, brief.kind);
    assert.ok(w.said(/no more are paid for|not every painting could be saved/).length, w.notes.join(" / ")); assert.deepEqual(w.said(/is in the store/), []); assert.notEqual(w.F("paint").state, "waiting"); const n0 = w.asks.length; await w.reload(); assert.equal(w.asks.length, n0, "a reload doesn't start it again"); }
  let k = 0; const v = await world(FARM, { uploadFails: f => /^store-/.test(f) && k++ === 0 }); await v.build({}, true); whole(v, "one missed"); assert.equal([...v.files.keys()].filter(x => /store-/.test(x)).length, v.handed.length); assert.deepEqual(v.said(/no more are paid for|not every painting/), []);
});
await t("pf-24 a repaint that waits out the hour for good on a farm's building keeps the first painting: only the buildings not painted show photographs", async () => {
  const w = await world(FARM, { dirty: true, policy: (q, i, x) => (x.F("paint").round === 2 ? { failed: "limit", limit: "hour" } : ok()) }); await minutes(() => w.build());
  assert.equal(w.F("paint").stopped, true); assert.ok(w.st().floors.ground.frame.painted ?? w.st().floors.ground.frame.list); assert.deepEqual(w.uploads.filter(f => /-plain-0-/.test(f)), [], w.uploads.join(" ")); assert.ok(w.uploads.some(f => /-plain-1-/.test(f)));
});
await t("pf-25 a scene painted before 0.11.1 is counted and warned about no second time, and asks for nothing it had given up on", async () => {
  const old = w => { delete w.scene.flags[ID].paint.page; delete w.scene.flags[ID].paint.counted; };
  let w = await world(HOUSE); w.onWrite = (k, u, pg) => { if (Object.keys(u).some(x => /paint\.check$/.test(x))) pg.closed = true; }; w.start(); await w.idle(); w.onWrite = null; old(w); const paid = w.st().tally.paid;
  await w.reload(); whole(w, "an older build taken up"); assert.equal(w.st().tally.paid, w.handed.length, `${paid} before`);
  w = await world(HOUSE); w.onWrite = (k, u, pg) => { if (Object.keys(u).some(x => /paint\.check$/.test(x))) pg.closed = true; }; w.start(); await w.idle(); w.onWrite = null; old(w); w.scene.flags[ID].paint.seq -= 25 * 3600e3; const m = w.notes.length, t0 = w.st().tally.paid;
  await w.reload(); await w.reload(); assert.equal(w.asks.length, 1); assert.deepEqual(w.notes.slice(m), []); assert.equal(w.st().tally.paid, t0);
  w = await world(HOUSE, { policy: (q, i) => (i === 1 ? { failed: "limit", limit: "hour" } : ok()) }); await w.build(); for (const p of w.pages) p.closed = true; old(w); w.confirm = true; const n0 = w.asks.length;
  await w.reload(); await w.reload(); assert.equal(w.asks.length, n0, w.words()); assert.equal(w.said(/before this version/).length, 1);
});
await t("pf-26 a second page of the same GM opened and closed again: the first page takes its build back; while it is open, it doesn't", async () => {
  const w = await world(HOUSE, { policy: (q, i) => (i === 0 ? null : ok()) });
  await minutes(async () => { await w.build(); const b = await w.open(); assert.notEqual(w.F("paint").page, w.page.store.PAGE); await sleep(400); assert.equal(w.F("paint").page, b.store.PAGE, "still the second page's"); b.closed = true;
    await w.answer("S", w.asks[0].seq, { ...ok(), path: w.put(`${W}/second.jpg`, "x") }); await sleep(3500); await w.idle(); });
  whole(w, "taken back"); assert.deepEqual(paidTwice(w), []); assert.equal(w.st().tally.paid, 3);
});
await t("pf-27 a roof sheet asked for by hand may be asked for again at once; a copied scene drops a waiting benchmark's ask", async () => {
  const S = (await world(HOUSE)).page.store, at = Date.now(), p = { state: "done", part: "roofsheet", sheet: "x", path: "new.jpg", launch: "L", at, doneAt: at };
  assert.equal(S.busyWith({ ...p, alone: true }, { sheets: { x: {} } }), null); assert.match(S.busyWith(p, { sheets: { x: {} } }), /still being painted/);
  const w = await world(HOUSE), c = w.mk("C", { place: cp(w.st()), paint: { state: "waiting", bench: { case: "a", run: "r" }, seq: 5, by: "gm" } }); w.page.paint.dropRunning(c); assert.equal(c.getFlag(ID, "paint"), undefined);
});

await t("pf-28 a practice build's words are true: no \"the the\", no price for a repaint, and no old bridge blamed for a look nobody asked for", async () => {
  const w = await world({ kind: "keep", size: "small", means: "prosperous", condition: "kept", seed: 1 }); assert.ok(w.place.floors.some(f => /^The /.test(f.name)), w.place.floors.map(f => f.name).join()); await w.build({ practice: true });
  assert.deepEqual(w.said(/the the/i), []); assert.ok(w.said(/now painting the roof/).length, w.notes.join(" / ")); assert.deepEqual(w.said(/bridge before/), []); assert.ok(w.said(/no look \(a practice painting is never looked at\)/).length);
  const d = await world(HOUSE, { dirty: true }); await d.build({ practice: true }); assert.ok(d.said(/fix those spots \(practice, no cost\)/).length, d.notes.join(" / ")); assert.deepEqual(d.said(/fix those spots \(about/), []);
});

await t("pf-90 a camp's painter is sent the picture out of focus, the map and a free practice show the sharp one, and its end claims no count", async () => {
  const { doneWords } = await mod("progress.mjs", 1), CAMP = { kind: "camp", size: "small", means: "humble", condition: "kept", fire: "cold", back: "bank", watch: "watched", woods: true, seed: 1 };
  for (const practice of [false, true]) {
    const w = await world(CAMP), soft = w.put(`${W}/S-ground-model-soft.jpg`, "soft"), sharp = w.st().floors.ground.photo; await w.scene.update({ [`${K}place.floors.ground.paintPhoto`]: soft });
    await w.build({ practice }); assert.equal(w.asks.length, 1, w.words()); assert.equal(w.asks[0].src.split("?")[0], soft); assert.equal(w.asks[0].sharp, sharp);
    const p = w.F("paint"); assert.equal(p.state, "done"); assert.equal(p.check?.open, true, JSON.stringify(p.check)); assert.match(doneWords({ ...p.check, practice: undefined }), practice ? /./ : /give it a look yourself/); assert.ok(!/matches the model/.test(doneWords(p.check))); assert.match(doneWords({ ...p.check, draft: { round: 3 } }), /give it a look yourself/); assert.ok(!/doubtful/.test(doneWords({ ...p.check, draft: { round: 3 } })));
    assert.equal(w.handed.length, practice ? 0 : 1); if (practice) assert.equal(p.path.split("?")[0], sharp, "practice lays the sharp picture");
  }
  const h = await (await world(HOUSE)).build(); assert.ok(h.asks.every(a => a.sharp === undefined));
});

log(fails.length ? `paint flow tests: ${n} passed, ${fails.length} failed` : `paint flow tests: all ${n} passed`);
process.exit(fails.length ? 1 : 0);
