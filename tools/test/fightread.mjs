/* Tests of the fight read (0.17.0, scripts/fightread.mjs): every kind's two facts, a small place made by hand with each thing the read tells, and every
   kind of place's read held to its model: node tools/test/fightread.mjs    No packages. ONLY='<regex>' runs the tests whose names match. */
import assert from "node:assert/strict";
import { placeFromBrief, BUILDINGS } from "../../scripts/brief.mjs";
import { KINDS, burns, opensDown } from "../../scripts/catalog.mjs";
import { levelOf } from "../../scripts/fightgrid.mjs";
import { fightSummary } from "../../scripts/fight.mjs";
import { fightRead, fightWords, fightLine, BASIS, SIZES } from "../../scripts/fightread.mjs";

const ONLY = process.env.ONLY ? new RegExp(process.env.ONLY) : null, t0 = Date.now(); let n = 0; const fails = [];
const t = (name, f) => { if (ONLY && !ONLY.test(name)) return; try { f(); n++; } catch (e) { fails.push(name); console.log(`FAIL ${name}\n  ${String(e.message).split("\n").slice(0, 12).join("\n  ")}`); } };
/* every kind at a size and means of its own, kept and fallen: enough to meet every sort of room, and quick */
const PLACES = Object.keys(BUILDINGS).flatMap((kind, i) => [["medium", "comfortable", "kept"], [["small", "large"][i % 2], ["humble", "grand"][i % 2], "abandoned"], ["large", "grand", i % 2 ? "crumbling" : "fallen"]].map(([size, means, condition]) => placeFromBrief({ kind, size, means, seed: 1 + (i % 3), upper: 1, cellar: true, condition: kind === "crypt" ? { kept: "tended", abandoned: "abandoned", crumbling: "defiled", fallen: "defiled" }[condition] : condition })));
const room = (id, x, y, w, h, more = {}) => ({ id, purpose: "store", zone: "private", label: `the ${id}`, x, y, w, h, floor: "boards", cover: "roofed", span: 1, ...more });
const box = r => [[[r.x, r.y], [r.x + r.w, r.y]], [[r.x + r.w, r.y], [r.x + r.w, r.y + r.h]], [[r.x, r.y + r.h], [r.x + r.w, r.y + r.h]], [[r.x, r.y], [r.x, r.y + r.h]]].map(([a, b]) => ({ a, b }));
const door = (a, b, more = {}) => ({ kind: "door", a, b, ...more });
/* two rooms side by side, a hall 6 by 6 and a cell 3 by 6, a yard round them */
const made = (over = {}, floor = {}) => { const rooms = [room("hall", 2, 2, 6, 6), room("cell", 8, 2, 3, 6)]; return { cols: 14, rows: 12, floors: [{ id: "ground", name: "Ground floor", elev: 0, height: 10, outside: "yard", rooms, walls: rooms.flatMap(box), openings: [], pieces: [], lights: [], ...floor }], ...over }; };
const read = (floor, over) => { const p = made(over, floor), r = fightRead(p); return { ...r.ground, of: id => r.ground.rooms.find(x => x.id === id), all: r, words: fightWords(p, r), line: fightLine(r) }; };

t("fi-8 every catalogue kind says its hazard and what it is handy for, and what each leans on is held once", () => {
  for (const [k, e] of Object.entries(KINDS)) { assert.ok(["none", "fire", "fall", "current"].includes(e.hazard), `${k} has no hazard fact`); assert.ok(e.handy === "none" || /^to [a-z]/.test(e.handy), `${k} has no handy fact`); }
  const of = h => Object.keys(KINDS).filter(k => KINDS[k].hazard === h).sort();
  assert.deepEqual([of("fire"), of("fall"), of("current")], [["brazier", "campfire", "cauldron", "forge", "hearth", "oven"], ["cavein", "digpit", "trapdoor", "well", "wellhead"], ["race", "spillway"]]);
  assert.ok(Object.values(KINDS).filter(e => e.handy !== "none").length <= 8, "the handy things are kept few");
  for (const [k, b] of Object.entries(BASIS)) { assert.ok(["rule", "ruling"].includes(b.basis) && b.said, k); if (b.basis === "rule") assert.match(b.page, /^Rules \d+/, k); }
  for (const h of ["fire", "fall", "current", "handy", "size"]) assert.ok(BASIS[h], h);
});
t("fi-9 each way in: what it is, its width, who fits, and whether it can be used; a pair of leaves is one way, and a room tells the way both ends tell", () => {
  const w = (openings, id = "hall") => read({ openings }).of(id).ways;
  assert.deepEqual(w([door([4, 8], [5, 8])]).map(x => [x.to, x.what, x.wide, x.takes, x.open]), [["outside", "door", 1, "Medium", undefined]]);
  assert.deepEqual(w([door([4, 8], [5, 8], { pair: "p" }), door([5, 8], [6, 8], { pair: "p" })]).map(x => [x.what, x.wide, x.takes]), [["double door", 2, "Large"]]);
  const arch = [{ kind: "gap", a: [8, 3], b: [8, 6], arch: true }]; assert.deepEqual(w(arch).map(x => [x.to, x.what, x.takes, x.open]), [["cell", "archway", "Huge", true]]); assert.deepEqual(w(arch, "cell").map(x => x.to), ["hall"]);
  assert.deepEqual(w([door([8, 3], [8, 4], { locked: true, bars: true })]).map(x => [x.what, x.locked, x.bars]), [["barred door", true, true]]);
  assert.deepEqual(w([{ kind: "portcullis", a: [4, 8], b: [6, 8] }]).map(x => [x.what, x.down, x.wide]), [["portcullis", true, 2]]); assert.equal(w([{ kind: "portcullis", a: [4, 8], b: [6, 8], open: true }])[0].down, undefined);
  assert.deepEqual(w([{ kind: "window", a: [4, 8], b: [5, 8] }]), [], "a window is no way in");
  assert.equal(read({ openings: [door([4, 8], [5, 8])] }).of("hall").secondWay, false); assert.equal(read({ openings: [door([4, 8], [5, 8]), door([4, 2], [5, 2])] }).of("hall").secondWay, true);
  assert.equal(read({ openings: [door([4, 8], [5, 8]), door([4, 2], [5, 2], { locked: true })] }).of("hall").secondWay, false, "a locked door is no second way");
});
t("fi-10 who gets in and has room: the narrowest way from outside decides, then the clear squares; a passage in the wall's thickness is walked through", () => {
  const wide = [door([4, 8], [5, 8], { pair: "p" }), door([5, 8], [6, 8], { pair: "p" })], big = read({ openings: [...wide, { kind: "gap", a: [8, 3], b: [8, 6] }] });
  assert.deepEqual([big.of("hall").holds, big.of("hall").comesIn, big.of("cell").holds, big.of("cell").comesIn], ["Gargantuan", "Large", "Huge", "Large"], "three squares between the rooms, two at the door");
  assert.equal(read({ openings: [door([8, 3], [8, 4])] }).of("hall").comesIn, "Medium", "no way in from outside: by its widest way"); assert.equal(read({ openings: [...wide, door([8, 3], [8, 4], { locked: true })] }).of("cell").comesIn, "none");
  const full = read({ openings: wide, pieces: [{ id: "t", kind: "table", label: "a long table", x: 2, y: 3, w: 6, h: 1 }, { id: "u", kind: "table", label: "a long table", x: 2, y: 5, w: 6, h: 2 }] }); assert.deepEqual([full.of("hall").clear, full.of("hall").holds, full.of("hall").comesIn], [18, "Medium", "Medium"]);
  const rooms = [room("hall", 2, 2, 6, 6), room("pass", 4, 8, 1, 2, { purpose: "wallpass", inWall: true, ring: true, label: "the passage" }), room("nook", 2, 8, 1, 1, { purpose: "embrasure", inWall: true })], thick = read({ rooms, walls: rooms.flatMap(box), openings: [door([4, 10], [5, 10]), { kind: "gap", a: [4, 8], b: [5, 8] }, { kind: "gap", a: [2, 8], b: [3, 8] }] });
  assert.deepEqual(thick.rooms.map(r => r.id), ["hall"]); assert.deepEqual(thick.of("hall").ways.map(w => [w.to, w.what, w.via]), [["outside", "door", "the passage"]]); assert.equal(thick.of("hall").recesses, 1);
});
t("fi-11 what hurts goes by the piece's state: a lit fire, an open hole and running water count, a cold hearth, a candle, a shut hatch, a hand pump and a silted race don't", () => {
  const hurts = (piece, over, more = {}) => read({ pieces: [{ id: "p", x: 3, y: 3, w: 1, h: 1, ...piece }], ...more }, over).of("hall").hazards.map(h => [h.kind, h.basis]);
  assert.deepEqual(hurts({ kind: "hearth", label: "a stone fireplace with a cooking fire" }), [["fire", "ruling"]]); assert.deepEqual(hurts({ kind: "hearth", label: "a stone fireplace, cold" }), []); assert.deepEqual(hurts({ kind: "hearth", label: "a stone fireplace" }, { lived: false }), []);
  assert.deepEqual(hurts({ kind: "brazier", label: "a standing brazier", lit: false }), []); assert.deepEqual(hurts({ kind: "brazier", label: "a tall iron candlestick" }), []); assert.deepEqual(hurts({ kind: "brazier", label: "a stand" }, {}, { lights: [{ kind: "candle", fixture: "p", x: 3.5, y: 3.5, bright: 5, dim: 10 }] }), []);
  assert.deepEqual(hurts({ kind: "well", label: "a stone well with a bucket" }), [["fall", "rule"]]); assert.deepEqual(hurts({ kind: "well", label: "a hand pump on a small stone well-head" }), []); assert.deepEqual(hurts({ kind: "trapdoor", label: "an iron-bound hatch" }), []);
  assert.deepEqual(hurts({ kind: "race", label: "a millrace" }), [["current", "rule"]]); assert.deepEqual(hurts({ kind: "race", label: "a silted race" }, { lived: false }), []);
  const p = made(); p.floors.push({ ...p.floors[0], id: "loft", name: "Loft", elev: 10, outside: "below", pieces: [{ id: "h", kind: "trapdoor", label: "the sack trap: two flaps, open", x: 3, y: 3, w: 1, h: 1 }] }); const h = fightRead(p).loft.rooms[0].hazards[0]; assert.deepEqual([h.kind, h.feet], ["fall", 10]);
});
t("fi-12 what is handy goes by the piece: a table and a barrel but not a slab or a mash tun, a cauldron only where it burns beside a murder hole, a raised portcullis to drop", () => {
  const handy = (pieces, openings = [], over) => read({ pieces: pieces.map((p, i) => ({ id: `p${i}`, x: 3 + i, y: 3, w: 0.8, h: 0.8, ...p })), openings }, over).of("hall").handy.map(h => [h.kind, h.count]);
  assert.deepEqual(handy([{ kind: "table", label: "a table" }, { kind: "table", label: "a long table" }, { kind: "table", label: "a stone slab" }, { kind: "barrel", label: "a cask of ale" }, { kind: "barrel", label: "a wide mash tun" }]), [["table", 2], ["barrel", 1]]);
  const pot = { kind: "cauldron", label: "an iron cauldron", lit: true }, hole = { kind: "grate", label: "a murder hole" }; assert.deepEqual(handy([pot]), []); assert.deepEqual(handy([pot, hole]), [["cauldron", 1]]); assert.deepEqual(handy([{ ...pot, lit: false }, hole]), []);
  assert.deepEqual(handy([], [{ kind: "portcullis", a: [4, 8], b: [6, 8], open: true }]), [["portcullis", 1]]); assert.deepEqual(handy([], [{ kind: "portcullis", a: [4, 8], b: [6, 8] }]), []);
  const bell = read({ pieces: [{ id: "b", kind: "bellpost", label: "a bronze bell", x: 12, y: 3, w: 0.8, h: 0.8 }] }).outside; assert.deepEqual([bell.handy[0].do, bell.hold[0].what], ["to ring for an alarm", "the bell"]);
});
t("fi-13 the light: full day but underground, and by night the lamps' own reach, stopped by walls and shut doors, let through by an open way", () => {
  const lights = [{ kind: "candle", fixture: "c", x: 7.5, y: 5, bright: 10, dim: 20 }], pieces = [{ id: "c", kind: "candle", label: "a candle", x: 7.4, y: 4.9, w: 0.2, h: 0.2 }], at = (openings, more) => read({ lights, pieces, openings, ...more });
  const shut = at([door([8, 4], [8, 5])]), open = at([{ kind: "gap", a: [8, 4], b: [8, 6] }]); assert.equal(shut.of("hall").light.day.word, "bright"); assert.equal(shut.of("cell").light.evening.word, "dark"); assert.ok(open.of("cell").light.evening.bright > 0);
  const e = shut.of("hall").light.evening; assert.equal(e.bright + e.dim + e.dark, 36); assert.ok(e.bright > 0 && e.dim > 0); assert.equal(shut.of("hall").light.night.word, "dark", "abed, the candle is out");
  assert.equal(at([], { outside: "rock", lights: [] }).of("hall").light.day.word, "dark"); assert.equal(read({ lights: [{ ...lights[0], always: true }], pieces, outside: "rock" }).of("hall").light.night.word, read({ lights: [{ ...lights[0], always: true }], pieces, outside: "rock" }).of("hall").light.day.word);
});
t("fi-14 the rooms a fight spreads through: over an open way or a barred one, not over a shut door", () => {
  const joins = o => read({ openings: [o] }).joins.map(j => [j.rooms, j.clear]); assert.deepEqual(joins({ kind: "gap", a: [8, 3], b: [8, 4] }), [[["hall", "cell"], 54]]); assert.deepEqual(joins(door([8, 3], [8, 4], { bars: true, locked: true })), [[["hall", "cell"], 54]]); assert.deepEqual(joins(door([8, 3], [8, 4])), []);
});
t("fi-15 every kind of place: the old counts are kept, the rooms' clear squares are the guard's, a way is told from both its ends, every stair on both its floors, every fire once", () => {
  for (const p of PLACES) { const r = fightRead(p), id = `${p.id} ${p.condition}`, lived = p.lived !== false;
    for (const f of p.floors) { const l = r[f.id], g = levelOf(p, f), old = fightSummary(f, { cols: p.cols, rows: p.rows }); for (const k of Object.keys(old)) assert.deepEqual(l[k], old[k], `${id} ${f.id} ${k}`);
      const inWall = g.spaces.filter(s => s.room?.inWall || (s.cells.length <= 9 && f.pieces.some(q => q.kind === "spiral" && s.cells.includes(Math.floor(q.y + q.h / 2) * p.cols + Math.floor(q.x + q.w / 2))))), sum = a => a.reduce((m, s) => m + (s.clear.length ?? s.clear), 0), told = l.rooms.reduce((m, x) => m + x.clear, 0);
      assert.ok(told >= sum(g.spaces) - sum(inWall) - f.pieces.filter(q => /^(stairs|stairwell|spiral|trapdoor)$/.test(q.kind)).reduce((m, q) => m + Math.ceil(q.w) * Math.ceil(q.h), 0) && told <= sum(g.spaces), `${id} ${f.id}: ${told} clear squares told of ${sum(g.spaces)}`);
      for (const x of l.rooms) { assert.ok(x.ways.length, `${id} ${f.id}: no way into ${x.name}`); assert.ok(SIZES.includes(x.holds) && SIZES.includes(x.comesIn) && SIZES.indexOf(x.comesIn) <= SIZES.indexOf(x.holds), id); assert.equal(x.light.night.bright + x.light.night.dim + x.light.night.dark, x.squares);
        for (const w of x.ways) if (w.floor) assert.ok([...r[w.to].rooms, ...(r[w.to].outside ? [r[w.to].outside] : [])].some(q => q.ways.some(v => v.stair === w.stair)), `${id} ${f.id}: ${x.name}'s ${w.what} is not told on ${w.to}`); else assert.ok((w.to === "outside" ? l.outside : l.rooms.find(q => q.id === w.to)).ways.some(v => v.to === x.id), `${id} ${f.id}: ${x.name} to ${w.toName} is told from one end`);
        if (x.comesIn === "none" && x.holds !== "none") assert.ok(/strong|pit|cell/.test(x.name) || x.ways.every(w => w.locked || w.down) || (f.elev ?? 0) < 0, `${id} ${f.id}: nothing gets into ${x.name}`); }
      const fires = [...l.rooms, ...(l.outside ? [l.outside] : [])].flatMap(x => x.hazards).filter(h => h.kind === "fire").map(h => h.id).sort(), burning = f.pieces.filter(q => ["forge", "hearth", "oven", "brazier", "cauldron"].includes(q.kind) && burns(q, !lived) && !/candle/.test(q.label) && f.lights.find(k => k.fixture === q.id)?.kind !== "candle").map(q => q.id).sort(); assert.deepEqual(fires, burning, `${id} ${f.id}`);
      if (!lived) assert.deepEqual(fires, [], id); for (const q of f.pieces.filter(q => q.kind === "trapdoor" && opensDown(q))) assert.ok(l.rooms.some(x => x.hazards.some(h => h.id === q.id)), `${id}: ${q.label}`); }
    for (const st of p.stairs ?? []) for (const id2 of [st.lower, st.upper]) assert.ok([...r[id2].rooms, ...(r[id2].outside ? [r[id2].outside] : [])].some(x => x.ways.some(w => w.stair === st.id)), `${id}: ${st.id} is not told on ${id2}`); }
});
t("fi-18 what a room gives beside its ways: cover tall and low, one spot that sees it all, a fire banked or out by night, its height and its side of the map", () => {
  const pieces = [{ id: "t", kind: "table", label: "a table", x: 3, y: 3, w: 2, h: 1 }, { id: "w", kind: "wardrobe", label: "a wardrobe", x: 6, y: 5, w: 1, h: 1.6 }, { id: "h", kind: "hearth", label: "a small fireplace in the wall", x: 2, y: 4, w: 0.6, h: 1.2 }], bare = read({ rooms: [room("hall", 2, 2, 6, 6)], walls: box({ x: 2, y: 2, w: 6, h: 6 }) }), full = read({ pieces });
  assert.deepEqual([full.of("hall").cover.tall.map(x => x.kind), full.of("hall").cover.low], [["wardrobe"], 1]); assert.equal(bare.of("hall").oneSpot, true); assert.equal(full.of("hall").oneSpot, undefined, "a wardrobe in it"); assert.equal(bare.height, 10);
  const fire = l => read({ pieces: [pieces[2]], lights: [{ fixture: "h", x: 2.3, y: 4.6, ...l }] }).of("hall").hazards[0].later; assert.equal(fire({ kind: "hearth", bright: 20, dim: 40 }), "banked"); assert.equal(fire({ kind: "hearth", bright: 20, dim: 40, always: true }), undefined);
  const two = [room("a", 2, 1, 6, 4, { label: "the store" }), room("b", 2, 6, 6, 4, { label: "the store" })], r = read({ rooms: two, walls: two.flatMap(box) }); assert.deepEqual(r.rooms.map(x => x.name), ["the store (north)", "the store (south)"]);
  const p = made({ lived: false }); p.floors[0].pieces = [{ id: "b", kind: "barrel", label: "a barrel", x: 3, y: 3, w: 0.8, h: 0.8 }]; assert.deepEqual(fightRead(p).ground.rooms[0].handy, [], "an empty place's barrels are rotten");
  const up = made(); up.floors.push({ ...up.floors[0], id: "loft", name: "Loft", elev: 10, outside: "below", pieces: [{ id: "h", kind: "trapdoor", label: "a trapdoor, open", x: 3, y: 3, w: 1, h: 1 }] }); up.floors[0].pieces = [{ id: "l", kind: "ladder", label: "a ladder", x: 3, y: 3, w: 1, h: 1 }];
  const open = l => fightRead(l).loft.rooms[0].ways.find(w => w.floor).open; assert.equal(open(up), true); up.floors[1].pieces[0].label = "an iron-bound hatch"; assert.equal(open(up), undefined);
  const one = [room("a", 2, 2, 6, 6, { label: "the hall" }), room("b", 8, 2, 4, 6, { label: "the hall" })], both = read({ rooms: one, walls: one.flatMap(box), openings: [{ kind: "gap", a: [8, 2], b: [8, 8] }] }); assert.deepEqual([both.rooms.length, both.rooms[0].oneSpot, both.rooms[0].ids], [1, true, ["a", "b"]], "one hall drawn as two rooms");
  const shut = read({ openings: [door([4, 8], [5, 8], { locked: true }), door([8, 3], [8, 4])] }); assert.deepEqual(shut.rooms.map(x => x.comesIn), ["none", "none"], "its only way in is locked");
});
t("fi-20 it changes nothing in the place, and an older or stranger place is read, never refused", () => {
  const freeze = x => { if (x && typeof x === "object" && !Object.isFrozen(x)) { Object.freeze(x); Object.values(x).forEach(freeze); } return x; };
  for (const p of PLACES.filter((_, i) => i % 3 === 0)) { const c = freeze(structuredClone(p)); assert.ok(fightWords(c, fightRead(c)).length, p.id); }
  const drop = new Set(["slit", "bars", "height", "lived", "stairs", "lights", "inWall", "ring", "outside", "below", "zone", "face", "stair", "serves", "elev"]), p = JSON.parse(JSON.stringify(PLACES[0], (k, v) => (drop.has(k) ? undefined : v))); p.floors.forEach(f => f.pieces.forEach((q, i) => { if (i % 2) q.kind = "contraption"; }));
  const w = fightWords(p, fightRead(p)); assert.ok(w.length && !/undefined|NaN/.test(JSON.stringify(w))); assert.ok(fightRead({})); assert.equal(typeof fightLine(fightRead({ cols: 5, rows: 5, floors: [] })), "string");
});
t("fi-23 a ruin: no ceiling said where the roof is gone, its breaches, low walls and empty windows told, its pieces named whole", () => {
  for (const [kind, condition] of [["house", "crumbling"], ["house", "fallen"], ["keep", "crumbling"], ["tower", "crumbling"], ["temple", "fallen"]]) { const p = placeFromBrief({ kind, size: "medium", means: "comfortable", seed: 1, condition }), r = fightRead(p), g = r[p.floors.find(f => f.elev === 0).id], w = fightWords(p, r)[0].lines.join("\n");
    assert.match(w, /The roof is gone/, `${kind} ${condition}`); assert.equal(/ceiling/.test(w), g.rooms.some(x => !x.open)); assert.ok(g.roofless); assert.match(w, /breach|low broken wall/); assert.doesNotMatch(w, /the collapsed[ .,(]*\(|rotted \(|breachs/); assert.ok(g.rooms.flatMap(x => x.hazards).every(h => h.kind !== "fire")); assert.ok(g.joins.some(j => j.outside), "nothing shuts it from the ground outside"); }
  const k = fightRead(placeFromBrief({ kind: "keep", size: "medium", means: "comfortable", seed: 1, condition: "crumbling" })).ground.rooms.find(x => x.name === "the south vault"), b = k.ways.filter(w => w.what === "breach"); assert.deepEqual(b.map(w => [w.wide, w.takes]), [[3, "Huge"]], "one breach three squares wide"); assert.notEqual(k.comesIn, "Medium");
  const three = [0, 1, 2].map(i => ({ kind: "gap", a: [3 + i, 8], b: [4 + i, 8], label: "a breach in the wall" })); assert.deepEqual(read({ openings: [three[1], three[2], three[0], { ...three[0], a: [7, 8], b: [8, 8] }] }).of("hall").ways.map(w => [w.wide, w.at]), [[3, [4.5, 8]], [1, [7.5, 8]]]);
});
t("fi-24 a room with no window is named, a silted race is slow ground, a cold flame is no fire in the notice", () => {
  const win = [{ kind: "window", a: [2, 4], b: [2, 5] }], r = read({ openings: win }); assert.deepEqual([r.of("hall").windowless, r.of("cell").windowless], [undefined, true]); assert.match(r.words[0].lines.join(" "), /No window, though the map lights it by day: the cell\./); assert.equal(read({ openings: win, outside: "rock" }).of("cell").windowless, undefined, "underground is told as dark");
  const race = { id: "r", kind: "race", label: "a silted, weedy millrace", x: 12, y: 2, w: 1, h: 6 }; assert.equal(read({ pieces: [race] }, { lived: false }).outside.silted, true); assert.equal(read({ pieces: [race] }).outside.silted, undefined);
  const cold = read({ pieces: [{ id: "b", kind: "brazier", label: "an iron brazier burning with a cold green-blue flame", x: 3, y: 3, w: 0.8, h: 0.8 }] }); assert.equal(cold.of("hall").hazards[0].cold, true); assert.doesNotMatch(cold.line, /fire/);
});
t("fi-25 found on places already built: two rooms of one id are both told whole, a pit's hatch with a rope is a way both up and down", () => {
  const two = [room("store", 2, 2, 6, 6, { label: "the pantry" }), room("store", 8, 2, 3, 6, { label: "the buttery" })], r = read({ rooms: two, walls: two.flatMap(box), openings: [door([4, 8], [5, 8]), door([8, 3], [8, 4])] });
  assert.deepEqual(r.rooms.map(x => [x.id, x.comesIn]), [["store", "Medium"], ["store-2", "Medium"]]); assert.deepEqual(r.rooms.map(x => x.ways.map(w => w.to).sort()), [["outside", "store-2"], ["store"]]);
  const p = made(); p.floors[0].pieces = [{ id: "h", kind: "trapdoor", label: "the hatch high overhead in the pit's vault, a knotted rope hanging from it", x: 3, y: 3, w: 0.9, h: 0.9, entry: true }]; p.floors.push({ ...p.floors[0], id: "upper", name: "Upper", elev: 10, outside: "below", pieces: [{ id: "t", kind: "trapdoor", label: "the trapdoor over the pit, an iron-bound hatch", x: 3, y: 3, w: 0.9, h: 0.9 }] });
  const f = fightRead(p), up = f.ground.rooms[0].ways.find(w => w.floor), down = f.upper.rooms[0].ways.find(w => w.floor); assert.deepEqual([up.what, up.up, down.what, down.up, up.stair === down.stair], ["rope and trapdoor", true, "trapdoor and rope", false, true]);
});
t("fi-17 the strong places (reviews 78 and 79): every slit in a room, a shut door told behind an open grille, the falls and parapets of a walk, a well in its niche, murder holes from below, a stair's squares not clear, a stair behind its door", () => {
  const of = (kind, more = {}) => { const p = placeFromBrief({ kind, size: "medium", means: "comfortable", seed: 1, condition: "kept", ...more }), r = fightRead(p); return { p, r, rooms: Object.values(r).flatMap(l => l.rooms), text: fightWords(p, r).flatMap(w => w.lines).join("\n") }; };
  const tower = of("tower"), castle = of("castle"), keep = of("keep"), old = of("keep", { size: "small", condition: "abandoned" });
  for (const { p, r } of [tower, castle, keep, old]) for (const f of p.floors) { const n = f.openings.filter(o => o.slit && !o.inner).length; assert.equal(r[f.id].slits?.length ?? 0, n); assert.equal(r[f.id].rooms.reduce((m, x) => m + (x.slits ?? 0), 0), n, `${p.id} ${f.id}: slits told in rooms`); }
  const oak = keep.rooms.flatMap(x => x.ways).filter(w => w.also); assert.ok(oak.length >= 2 && oak.every(w => w.what === "door" && /open iron grille/.test(w.also) && !w.open)); assert.match(keep.text, /door and open iron grille/);
  const walks = castle.r.top.rooms.filter(x => /^the wall walk/.test(x.name)); assert.ok(walks.length >= 4 && walks.every(x => x.hazards.some(h => h.kind === "fall" && h.feet === 20))); assert.ok(walks.filter(x => x.parapet).length >= 4); assert.ok(castle.r.fourth.rooms.every(x => x.parapet && !x.hazards.some(h => h.kind === "fall")));
  assert.equal(keep.rooms.flatMap(x => x.hazards).filter(h => h.piece === "wellhead").length, keep.p.floors.flatMap(f => f.pieces).filter(q => q.kind === "wellhead").length, "every well of the tower's");
  assert.equal(castle.r.ground.rooms.find(x => /gate passage/.test(x.name)).overhead, 2); assert.ok(old.r.ground.rooms.some(x => x.ways.some(w => w.hole))); assert.ok(old.r.upper.rooms.some(x => x.grates === 1));
  assert.equal(old.r.ground.rooms.find(x => x.name === "the yard").comesIn, "Large"); assert.equal(old.r.ground.rooms.find(x => /arched passage/.test(x.name)).through, "Large", "a gate's arch a square deep lets a Large one by");
  for (const k of [keep, old]) assert.ok(k.rooms.filter(x => !/leads|walk/.test(x.name)).flatMap(x => x.ways).filter(w => w.what === "spiral stair").every(w => !w.open)); assert.match(castle.text, /shut gate to the outside/); assert.doesNotMatch(castle.text, /to shut and bar/);
  const flight = keep.r.ground.rooms.find(x => /^the stair inside/.test(x.name)); assert.equal(flight.clear, 0, "a flight's squares are nobody's to stand on");
});
t("fi-16 the words and the notice's line: whole sentences with nothing missing, for every kind of place and for a floor with almost nothing on it", () => {
  for (const p of PLACES) { const w = fightWords(p); assert.deepEqual(w.map(x => x.id).sort(), p.floors.map(f => f.id).sort()); for (const { id, lines } of w) for (const s of lines) { assert.doesNotMatch(s, /undefined|null|NaN|\[object|  |\(\)|: \./, `${p.id} ${id}: ${s}`); assert.match(s, /\.$/); } assert.match(fightLine(fightRead(p)), p.floors[0].rooms.length ? /^In a fight: most room in .+ clear squares?\)/ : /^In a fight: open ground, \d+ clear squares of \d+, no walls to hold\.$/); }
  assert.deepEqual(fightRead({ cols: 5, rows: 5, floors: [{ id: "ground" }] }).ground.rooms, []); assert.equal(fightLine(fightRead({ cols: 5, rows: 5, floors: [{ id: "ground" }] })), ""); assert.deepEqual(fightRead({}), {});
});
console.log(`fight read tests: ${n} passed, ${fails.length} failed in ${Math.round((Date.now() - t0) / 1000)} s`); if (fails.length) { console.log(fails.join("\n")); process.exitCode = 1; }
