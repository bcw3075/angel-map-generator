/* Tests of what the module writes and says in Foundry, on a stand-in (tools/test/standin.mjs): node tools/test/foundry.mjs
   From the bug check of 2026-12-22 (0.11.1): a build refused at any step leaves no scene; a page gone halfway is asked about; a light the GM
   changed stays; one clock sync at a time; PF2e's own hour; dark cellars; the dialog's words; "Describe it" across a restart; every region
   read once a page. ONLY='<regex>' runs the tests whose names match. */
import assert from "node:assert/strict";
import { boot, fresh, log, notes, fail, slow, dialogs, answers, wait } from "./standin.mjs";
boot();
await import("../../scripts/main.mjs");
const W = await import("../../scripts/writer.mjs"), L = await import("../../scripts/lighting.mjs"), D = await import("../../scripts/describe.mjs"), B = await import("../../scripts/brief.mjs");
const { lightNow } = await import("../../scripts/clock.mjs");
Hooks.call("init"); Hooks.call("setup");
const ID = "angel-map-generator", real = console.warn; console.warn = () => {};   /* the module's own console lines are not the tests' */

const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null;
let n = 0; const fails = [];
const t = async (name, f) => { if (ONLY && !ONLY.test(name)) return; fresh(); try { await f(); n++; } catch (e) { fails.push(name); console.log(`FAIL ${name}\n  ${String(e.message).split("\n").slice(0, 6).join("\n  ")}`); } };

const H = h => h * 3600, place = b => B.placeFromBrief(B.normalBrief({ size: "small", means: "humble", condition: "kept", seed: 1, ...b }));
const built = async (b, opts = {}) => game.scenes.get((await W.buildPlace(place(b), opts)).scene);
const flag = (d, k) => d.getFlag(ID, k), part = (s, p) => s.regions.filter(r => flag(r, "part") === p);
const lit = l => (l.hidden ? "off" : `${l.config.bright}/${l.config.dim}`), at = async h => { game.time.worldTime = H(h); return L.syncAll(); };
const FORM = { kind: "house", size: "small", means: "humble", condition: "kept", entrance: "house", seed: 1, upper: "0", cellar: false, onepicture: false, words: "", power: "water", faith: "", gate: "shut", painter: "none", fresh: false };
/** Presses the button with the form filled so; back when the build has said how it ended. */
async function press(form, [refuse = null, nth = 0] = []) {
  const controls = { notes: { order: 5 } }; Hooks.call("getSceneControlButtons", controls);
  answers.input = { ...FORM, ...form }; notes.length = log.length = 0; Object.assign(fail, { at: refuse, n: nth, count: {} }); const before = game.scenes.size;
  controls.angelMapGenerator.tools.mapgenBuild.onChange();
  for (let i = 0; i < 1500 && !notes.some(x => /^ERROR|: Built "/.test(x)); i++) await wait(10);
  fail.at = null; return { made: game.scenes.size - before, said: notes.join("\n"), scene: game.scenes.contents.at(-1) };
}

await t("wr-4 a build refused at any step says so and leaves no scene; a refused view leaves the whole scene; a finished scene carries no mark of being built", async () => {
  for (const step of [["Folder.create"], ["Scene.create"], ["upload"], ["upload", 2], ["Wall.create", 1], ["AmbientLight.create"], ["Region.create"], ["Level.update", 1], ["Scene.update"]]) {
    if (step[0] === "Folder.create") game.folders.clear();
    const r = await press({ upper: "1", cellar: true }, step); assert.equal(r.made, 0, `${step}: a scene is left`); assert.match(r.said, /ERROR: stub refused/, `${step}`);
  }
  const v = await press({}, ["Scene.view"]); assert.equal(v.made, 1); assert.match(v.said, /Built "/);
  assert.equal(flag(v.scene, "building"), undefined); assert.ok(v.scene.levels.contents.every(l => l.background.src));
});

await t("cp-13 a camp built from the window's own button: its scene, its slope, its traps for the GM's pages alone, no walls but round trunks and low cover, and honest words when it is painted", async () => {
  const r = await press({ kind: "camp", size: "medium", means: "humble", fire: "cold", back: "bank", watch: "watched", woods: true, stand: "none", seed: 2 }); assert.equal(r.made, 1, r.said); assert.match(r.said, /Built "Rough brush camp 2"/); assert.match(r.said, /In a fight: \d+ clear squares in the middle of the camp, open on every side, \d+ traps marked for you alone/); assert.ok(!/ERROR|undefined|NaN/.test(r.said), r.said);
  const m = r.scene.getFlag(ID, "model")?.model ?? r.scene.getFlag(ID, "build")?.model, traps = part(r.scene, "trap"), steep = part(r.scene, "steep"), slow = part(r.scene, "furniture"); assert.ok(traps.length >= 6); assert.ok(traps.every(x => x.visibility === 1 && x.behaviors.length === 0 && /^Trap: /.test(x.name))); assert.equal(steep.length, 1); assert.equal(slow.length, 1);
  const cells = rs => rs.flatMap(x => x.shapes.flatMap(q => Array.from({ length: q.width / 100 * (q.height / 100) }, (_, i) => `${q.x / 100 + i % (q.width / 100)},${q.y / 100 + Math.floor(i / (q.width / 100))}`))), S = new Set(cells(steep)); assert.ok(!cells(slow).some(k => S.has(k)), "no square costs twice");
  assert.ok(r.scene.walls.size > 20 && r.scene.lights.size === 0, "cold: nothing lit"); assert.equal(r.scene.navigation, false); assert.ok(!m || m.open === "camp");
  const e = Object.values(flag(r.scene, "place").floors)[0]; assert.match(e.paintPhoto, /model-soft/); assert.notEqual(e.paintPhoto, e.photo); const house = await press({}); assert.ok(Object.values(flag(house.scene, "place").floors).every(q => !/soft/.test(q.paintPhoto ?? "")), "a building's picture stays sharp");
  const lit = await press({ kind: "camp", size: "small", means: "comfortable", fire: "lit", back: "none", watch: "none", woods: false, stand: "none", seed: 1 }); assert.equal(lit.scene.lights.size, 1); assert.equal(part(lit.scene, "trap").length, 0); assert.ok(!/ERROR/.test(lit.said), lit.said);
});

await t("rp-13 an old road post built from the window's own button: two levels, both ways down, its notes a journal no player can open, no notes for any other place and none left when the build fails", async () => {
  const POST = { kind: "roadpost", condition: "crumbling", stand: "none", seed: 1 }, r = await press(POST), s = r.scene; assert.equal(r.made, 1, r.said); assert.match(r.said, /Built "Crumbling old road post/); assert.ok(!/ERROR|undefined|NaN/.test(r.said), r.said);
  assert.equal(s.levels.size, 2); assert.equal(s.lights.size, 0, "nobody keeps a fire in it"); assert.ok(s.walls.size > 100); assert.equal(s.navigation, false); assert.ok(s.regions.contents.filter(x => x.behaviors?.some(b => b.type === "changeLevel")).length >= 2);
  const j = game.journal.get(s.journal); assert.ok(j, "linked as the scene's notes"); assert.deepEqual(j.ownership, { default: 0 }); assert.ok(j.pages.length >= 3); assert.equal(j.pages[0].name, "What happened here"); assert.ok(j.pages.every(p => p.text.content.length > 40 && !/undefined|NaN/.test(p.text.content)));
  const n = game.journal.size; await press({}); assert.equal(game.journal.size, n, "a house has no notes");
  /* the scene's updates: the flags and pictures, then its notes, then the mark taken off: whichever is refused, no scene and no notes are left */
  for (const nth of [0, 1, 2]) { const bad = await press(POST, ["Scene.update", nth]); assert.equal(bad.made, 0, `refused at update ${nth}`); assert.equal(game.journal.size, n, `notes left at ${nth}`); }
  const mute = await press(POST, ["JournalEntry.create"]); assert.equal(mute.made, 1, "notes that can't be made don't cost the scene"); assert.equal(mute.scene.journal ?? null, null); assert.match(mute.said, /GM notes couldn't be written/); assert.ok(!/notes couldn't/.test(r.said));
  const kept = await press({ ...POST, condition: "kept" }); assert.ok(kept.scene.lights.size >= 4); assert.equal(game.journal.get(kept.scene.journal).pages[0].name, "The place");
});

await t("wr-5 a floor under earth or rock is dark at any hour (a cellar, a castle's cells, a crypt), a vault above ground is not; its lights burn by day while people are up", async () => {
  for (const [b, want] of [[{ kind: "house", size: "medium", cellar: true, upper: 1 }, ["Cellar"]], [{ kind: "castle", settlement: "city" }, ["Cells"]], [{ kind: "castle" }, []], [{ kind: "crypt", condition: "tended" }, ["Crypt"]], [{ kind: "keep" }, []], [{ kind: "house" }, []]]) {
    const s = await built(b), dark = part(s, "underground");
    assert.deepEqual(dark.map(r => r.name), want.map(w => `Underground: ${w}`), b.kind);
    for (const r of dark) { const lv = s.levels.get(r.levels[0]); assert.equal(r.levels.length, 1); assert.deepEqual([r.elevation.bottom, r.elevation.top], [lv.elevation.bottom, lv.elevation.top]); assert.equal(r.behaviors[0].type, "adjustDarknessLevel"); assert.equal(r.behaviors[0].system.modifier, 1); }
  }
  const s = await built({ kind: "castle", settlement: "city" }), lamps = s.lights.filter(l => flag(l, "gen") === "cellar"); assert.ok(lamps.length, "the cells' lantern");
  await at(12); assert.ok(lamps.every(l => !l.hidden), "lit at noon");
});

await t("wr-6 a page gone halfway through a build: its GM is told at the next load and asked; deleted only on the yes, kept on the no, asked again when closed", async () => {
  const FP = foundry.applications.apps.FilePicker.implementation, up = FP.upload;
  const half = async () => { let k = 0; FP.upload = (...a) => (++k > 1 ? new Promise(() => {}) : up(...a)); W.buildPlace(place({ kind: "house", upper: 1 })); await wait(150); FP.upload = up; dialogs.length = 0; return game.scenes.contents.at(-1); };
  const whole = await built({ kind: "house" }), load = async a => { answers.confirm = () => a; dialogs.length = 0; Hooks.call("ready"); await wait(30); return dialogs.length; };
  const a = await half(); assert.ok(a.walls.size && !a.levels.contents[0].background.src, "half made");
  assert.equal(await load(null), 1); assert.ok(dialogs[0].content.includes(a.name)); assert.ok(game.scenes.has(a.id), "closed: kept");
  assert.equal(await load(false), 1, "asked again"); assert.ok(game.scenes.has(a.id)); assert.equal(await load(true), 0, "kept: not asked again");
  const b = await half(); assert.equal(await load(true), 1); assert.ok(!game.scenes.has(b.id)); assert.ok(game.scenes.has(a.id) && game.scenes.has(whole.id), "only the half-made one");
  /* another GM isn't asked about it; one finished while the question stood isn't deleted */
  const c = await half(); game.user.id = "gm2"; try { assert.equal(await load(true), 0); } finally { game.user.id = "gm1"; }
  answers.confirm = async () => { delete c.flags[ID].building; return true; }; Hooks.call("ready"); await wait(30); assert.ok(game.scenes.has(c.id));
});

await t("wr-7 a painting that can't be asked: the scene stands, is shown and named, and the GM is told why", async () => {
  /* the updates of a one-floor build: the pictures' paths, the mark taken off, then the ask */
  let r; for (let k = 1; k < 9; k++) { r = await press({ painter: "practice" }, ["Scene.update", k]); if (r.made) break; }
  assert.equal(r.made, 1); assert.match(r.said, /warn: ".+" is built, but its painting couldn't be asked: stub refused Scene\.update/); assert.match(r.said, /info: Built "/);
  assert.doesNotMatch(r.said, /ERROR|on its way/); assert.ok(log.includes("Scene.view"), "shown"); assert.equal(flag(r.scene, "queue"), undefined);
});

await t("cl-8 a light the GM put out, dimmed or resized stays so whatever the clock does, and is the clock's again once it stands as the clock left it; the rest follow", async () => {
  game.time.worldTime = H(20.5); const s = await built({ kind: "house", size: "medium", means: "comfortable", upper: 1 });
  const [c, d] = s.lights.filter(l => !l.hidden && flag(l, "part") !== "hearth"), h = s.lights.find(l => flag(l, "part") === "hearth" && !l.hidden), was = { c: lit(c), d: lit(d), h: lit(h) };
  await c.update({ hidden: true }); await h.update({ config: { bright: 0, dim: 15 } });
  game.time.worldTime += 6; Hooks.call("updateWorldTime"); await wait(600);
  assert.deepEqual([lit(c), lit(h), lit(d)], ["off", "0/15", was.d]);
  /* the scene's darkness still follows the clock; the dimmed fire stays through the night and the next day */
  await s.update({ environment: { darknessLevel: 0.3 } }); await at(21); assert.ok(s.environment.darknessLevel > 0.9);
  await at(23); assert.deepEqual([lit(h), lit(d)], ["0/15", "off"]); await at(31); assert.equal(lit(h), "0/15");
  /* put back as the clock left it, it is the clock's */
  const [b, m] = was.h.split("/").map(Number); await h.update({ config: { bright: b, dim: m } }); await at(26); assert.equal(lit(h), "0/5", "banked");
  /* the candle: the clock wanted it out at 23:00 too, so it was the clock's again, and is lit the next evening */
  await at(44.5); assert.equal(lit(c), was.c);
  /* one lit by hand at noon stays lit; one made bigger while out isn't made small at dusk */
  await at(60); assert.equal(lit(d), "off"); await c.update({ hidden: false }); await d.update({ config: { dim: 33 } }); await at(62); assert.equal(lit(c), was.c); await at(68.5); assert.equal(d.config.dim, 33); assert.ok(!d.hidden, "and is lit at dusk all the same"); await at(84); assert.ok(d.hidden, "and out by day"); await at(92.5); assert.ok(!d.hidden && d.config.dim === 33);
  /* nothing to change, nothing written */
  log.length = 0; await L.syncAll(); assert.ok(!log.includes("AmbientLight.update"));
});

await t("cl-9 time put forward and back while a sync is still writing ends at the hour the clock says", async () => {
  const s = await built({ kind: "house" }); await L.syncAll(); assert.equal(s.environment.darknessLevel, 0);
  slow.lag = 400; game.time.worldTime = H(23); const a = L.syncAll(); await wait(100); game.time.worldTime = H(12); slow.lag = 0; const b = L.syncAll(); await Promise.all([a, b]);
  assert.equal(s.environment.darknessLevel, 0);
});

await t("cl-10 without Simple Calendar the hour and the day are PF2e's World Clock's (the world's making plus its time); with it, its own reading, unchanged", async () => {
  game.time.worldTime = H(2); assert.equal(L.calendarNow().hour, 2, "a world with no such date");
  game.pf2e.settings.worldClock.worldCreatedOn = "2026-07-22T14:30:00.000Z"; const w = L.calendarNow(); assert.deepEqual([w.hour, w.label, w.source], [16.5, "2026-07-22", "world clock"]); assert.ok(w.yearFrac > 0.45 && w.yearFrac < 0.55, "midsummer");
  game.time.worldTime = H(12); assert.equal(L.calendarNow().hour, 2.5);
  const pf2e = game.pf2e; game.pf2e = undefined; try { assert.equal(L.calendarNow().hour, 12, "no PF2e"); } finally { game.pf2e = pf2e; }
  globalThis.SimpleCalendar = { api: { timestampToDate: () => ({ month: 1, day: 0, hour: 9, minute: 15, display: { date: "a day" } }), getAllMonths: () => Array.from({ length: 12 }, () => ({ numberOfDays: 30 })), getAllSeasons: () => [{ name: "Winter", startingMonth: 11, startingDay: 0 }, { name: "Spring", startingMonth: 2, startingDay: 0 }] } };
  const sc = L.calendarNow(); assert.deepEqual([sc.hour, sc.label, sc.source], [9.25, "a day", "Simple Calendar"]); assert.ok(Math.abs(sc.yearFrac - (30 + 9.25 / 24 - 15) / 360) < 1e-9);
  game.pf2e.settings.worldClock.worldCreatedOn = null; assert.deepEqual(L.calendarNow(), sc);
});

await t("cl-12 when the time moves, the scenes someone is looking at are lit first, then the active one, then the rest", async () => {
  const s = []; for (let i = 0; i < 4; i++) s.push(await built({ kind: "house", seed: i + 1 }));
  canvas.scene = s[3]; game.users.push({ active: true, viewedScene: s[2].id }, { active: false, viewedScene: s[0].id }); s[1].active = true;
  try { game.time.worldTime = H(23); const order = (await L.syncAll()).map(r => r.scene ?? r.id ?? r);
    const dark = []; game.time.worldTime = H(12); for (const x of s) { const up = x.update.bind(x); x.update = async (...a) => { if (!dark.includes(x.id)) dark.push(x.id); return up(...a); }; } await L.syncAll();
    assert.equal(order.length, 4); assert.deepEqual(new Set(dark.slice(0, 2)), new Set([s[2].id, s[3].id])); assert.equal(dark[2], s[1].id); assert.equal(dark[3], s[0].id);
  } finally { game.users.length = 0; }
});

await t("cl-13 when the time moves again while an update is still going round, the scenes someone is looking at get the new hour at once, and every scene ends on it", async () => {
  const s = []; for (let i = 0; i < 4; i++) s.push(await built({ kind: "house", seed: i + 1 })); game.users.push({ active: true, viewedScene: s[3].id }); await at(12);
  const done = []; for (const x of s) { const up = x.update.bind(x); x.update = async (d, ...a) => { if ("environment.darknessLevel" in d) { done.push([x.id, d["environment.darknessLevel"] > 0.5]); if (done.length === 2) game.time.worldTime = H(12); } return up(d, ...a); }; }
  try { await at(23); assert.deepEqual(done.slice(0, 3).map(d => d[0]), [s[3].id, s[0].id, s[3].id]); assert.deepEqual(done.map(d => d[1]).slice(0, 3), [true, true, false]); await L.syncAll(); assert.ok(s.every(x => x.environment.darknessLevel === 0)); }
  finally { game.users.length = 0; }
});

await t("md-9 the button opens the build window, one at a time, and what is picked is kept for the next: a hidden question's pick, and the painter apart from \"Don't paint\"", async () => {
  const c = { notes: { order: 5 }, lythara: { tools: {} } }; Hooks.call("getSceneControlButtons", c); const b = c.lythara.tools.mapgenBuild; assert.deepEqual([b.title, b.order, c.angelMapGenerator], ["Build a place", 7, undefined]);
  answers.input = null; dialogs.length = 0; b.onChange(); b.onChange(); await wait(20); assert.equal(dialogs.length, 1, "one window"); assert.deepEqual(dialogs[0].classes, ["amg-build"]); assert.match(dialogs[0].window.title, /new place/);
  await game.settings.set(ID, "paintMode", "draft"); await press({ painter: "none", kind: "shop" }); assert.equal(game.settings.get(ID, "paintMode"), "draft", "no painting leaves the world's painter"); 
  await press({ painter: "practice", kind: "shop", seed: 3 }); assert.equal(game.settings.get(ID, "paintMode"), "practice");
  await press({}); assert.match(dialogs.at(-1).content, /<option value="shop" selected>/); assert.match(dialogs.at(-1).content, /name="seed"[^>]*value="3"/);
});

await t("md-5 the dialog says what is true of the floors: a keep's and a castle's are their own, a large keep is the tower house for now, a small smithy has room for two since 0.19.0", async () => {
  for (const [form, yes, no] of [[{ kind: "keep", upper: "2" }, /A keep has its own floors/, /is built with|no large keep/], [{ kind: "castle", cellar: true }, /A castle has its own floors/, /is built with/], [{ kind: "castle" }, /Built "/, /own floors|is built with/],
    [{ kind: "keep", size: "large" }, /no large keep yet: it is built as the small tower house/, /own floors/], [{ kind: "tower", cellar: true }, /A guard tower is built with two upper floors and no cellar/, /own floors/],
    [{ kind: "keep", condition: "crumbling", upper: "1" }, /A ruin's upper floors fell in/, /own floors/]]) {
    const r = await press(form); assert.equal(r.made, 1, JSON.stringify(form)); assert.match(r.said, yes); assert.doesNotMatch(r.said, no);
  }
  const s = await press({ kind: "smithy", upper: "2" }); assert.equal(s.made, 1); assert.doesNotMatch(s.said, /ERROR/);
});

await t("md-6 every user's page reads each region of a built scene once when it is drawn, a broken one stopping none; other scenes are left alone", async () => {
  const s = await built({ kind: "keep" }), rs = s.regions.contents; assert.ok(rs.length > 3); rs[0].broken = true; canvas.scene = s;
  game.user.isGM = false; try { Hooks.call("canvasReady"); } finally { game.user.isGM = true; } assert.ok(rs.every(r => r.reads === 1), "each once");
  const other = await Scene.create({ name: "not ours" }); await other.createEmbeddedDocuments("Region", [{}]); canvas.scene = other; Hooks.call("canvasReady"); canvas.scene = null; Hooks.call("canvasReady"); assert.equal(other.regions.contents[0].reads, 0);
});

await t("md-7 every choice of the dialog changes the place of each kind it is for", async () => {
  const base = { size: "medium", means: "comfortable", condition: "kept", seed: 1 }, J = b => JSON.stringify(place({ ...base, ...b }));
  for (const [k, v, kinds] of [["means", "grand", ["house", "castle", "keep"]], ["size", "small", ["shop", "farm", "keep"]], ["upper", 1, ["house", "farm"]], ["cellar", true, ["house", "farm"]], ["power", "wind", ["mill"]], ["entrance", "none", ["crypt"]], ["gate", "barred", ["castle"]], ["gate", "open", ["castle"]], ["condition", "abandoned", ["house", "keep"]]])
    for (const kind of kinds) assert.notEqual(J({ kind, [k]: v }), J({ kind }), `${kind}: ${k} ${v}`);
});

await t("dc-4 describe-it knows a castle's gate, a castle and a keep and their own floors, and the dialog's gates are the brief's", async () => {
  const sys = D.describeSystem(); for (const g of Object.keys(D.GATES)) { assert.ok(sys.includes(`"${g}" (`), g); assert.equal(B.normalBrief({ kind: "castle", size: "medium", gate: g }).gate, g); }
  assert.match(sys, /is "castle"; a keep/); assert.match(sys, /A castle and a keep have all their floors/); assert.match(sys, /"gate": "shut"/);
  const ask = { kind: "castle", size: "small", means: "humble", condition: "kept", upper: 0, cellar: false };
  assert.equal(D.readAnswer({ ...ask, gate: "Barred" }).values.gate, "barred"); assert.ok(D.readAnswer({ ...ask, gate: "ajar" }).unread.includes("gate"));
  const h = D.readAnswer({ ...ask, kind: "house", gate: "barred" }); assert.equal(h.values.gate, undefined); assert.ok(!h.unread.includes("gate"));
});

await t("dc-5 an ask left waiting when the world restarts is never read, and its words leave the setting at the next load; a young one of this launch is left", async () => {
  D.describe("a small forge"); await wait(5); const a = D.pending([]); assert.equal(a?.text, "a small forge");
  Hooks.call("ready"); await wait(20); assert.equal(D.pending([])?.seq, a.seq, "still young: left");
  game.world.lastPlayed = "launch 2"; game.time.serverTime = 5e6 + 1000; assert.equal(D.pending([]), null, "another launch");
  game.user.id = "gm2"; try { Hooks.call("ready"); await wait(20); } finally { game.user.id = "gm1"; } assert.equal(game.settings.get(ID, "describeAsk").state, "waiting", "the active GM's page only");
  Hooks.call("ready"); await wait(20); const v = game.settings.get(ID, "describeAsk"); assert.deepEqual([v.state, v.text, v.system], ["expired", null, null]);
});

console.warn = real;
await t("sr-21 the dialog offers the settlement and the road; what is picked goes on the scene's brief, nothing picked is where the kind is usual, and an unusual pick is built as asked", async () => {
  const brief = async f => { const r = await press(f); assert.equal(r.made, 1, r.said); return flag(r.scene, "place").model.brief; };
  const a = await brief({ kind: "shop", settlement: "alone", road: true }); assert.deepEqual([a.kind, a.settlement, a.road], ["shop", "alone", true]);
  const b = await brief({ kind: "shop", settlement: "", road: false }); assert.deepEqual([b.settlement, b.road, b.country, b.household], ["village", false, "farmland", "small"]);
  const html = dialogs.map(d => d.content ?? "").find(c => /name="settlement"/.test(c)); if (html) { for (const w of ["Wherever such a building is usual", "Alone in the wilds", "On a busy through road", "data-amg-hint=\"settlement\""]) assert.ok(html.includes(w), w); }
  else assert.fail("the build dialog wasn't seen");
});

console.log(fails.length ? `foundry tests: ${n} passed, ${fails.length} failed` : `foundry tests: all ${n} passed`);
process.exit(fails.length ? 1 : 0);
