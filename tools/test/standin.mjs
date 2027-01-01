/* A small stand-in Foundry for tools/test/foundry.mjs: enough documents, hooks, settings and dialogs to run main.mjs, writer.mjs, lighting.mjs
   and describe.mjs in plain Node. The photograph alone is replaced (no WebGL here). It proves what the module writes and says, never what
   Foundry does with it: that is a live check. Not a test itself. */
import { register } from "node:module";
/* render.mjs as writer.mjs imports it is a stub; everything else is the real file */
const STUB = `export const lightSide = () => "nw"; export async function photograph(place, f, o = {}) { const blob = new Blob(["x"], { type: "image/jpeg" }); return { blob, map: blob, ...(o.soft ? { soft: blob } : {}), pad: { cols: place.cols, rows: place.rows, dx: 0, dy: 0, aspect: "1:1" } }; }`;
const js = s => `data:text/javascript,${encodeURIComponent(s)}`;
register(js(`export async function resolve(s, c, n) { return /\\/render\\.mjs$/.test(s) && /writer\\.mjs/.test(c.parentURL ?? "") ? { url: ${JSON.stringify(js(STUB))}, shortCircuit: true } : n(s, c); }`));

/** What the module did (`log`, one word a call), what it told the user (`notes`); `fail.at` refuses the `fail.n`-th call of that name; `lag` ms a write. */
export const log = [], notes = [], fail = { at: null, n: 0, count: {} }, slow = { lag: 0 }, dialogs = [], answers = { input: null, confirm: () => null };
const step = k => { fail.count[k] = (fail.count[k] ?? 0) + 1; log.push(k); if (fail.at === k && fail.count[k] === fail.n + 1) throw new Error(`stub refused ${k}`); };
export const wait = ms => new Promise(r => setTimeout(r, ms));
const clone = o => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));
const merge = (a, b) => { for (const [k, v] of Object.entries(b)) setPath(a, k, v); };
function setPath(o, p, v) {
  const ks = p.split("."), l = ks.pop(); let t = o; for (const k of ks) t = t[k] ??= {};
  if (v?.__del) delete t[l]; else if (v?.__rep) t[l] = clone(v.__rep);
  else if (v && typeof v === "object" && !Array.isArray(v) && t[l] && typeof t[l] === "object") merge(t[l], v); else t[l] = clone(v);
}
let ids = 0; const rid = () => `id${++ids}`.padEnd(16, "0");
class Coll extends Map { get contents() { return [...this.values()]; } filter(f) { return this.contents.filter(f); } find(f) { return this.contents.find(f); } map(f) { return this.contents.map(f); } }
class Doc {
  constructor(d) { Object.assign(this, clone(d)); this._id ??= rid(); this.id = this._id; this.flags ??= {}; }
  getFlag(s, k) { return k.split(".").reduce((o, x) => o?.[x], this.flags?.[s]); }
  toObject() { const { id, walls, lights, regions, levels, ...r } = this; return clone(r); }
  async update(c) { step(`${this.constructor.name}.update`); await wait(slow.lag); merge(this, c); Hooks.call(`update${this.constructor.name}`, this, c); return this; }
}
class Level extends Doc {} class Wall extends Doc {}
class AmbientLight extends Doc { constructor(d) { super(d); this.hidden ??= false; this.config ??= {}; } }
class Region extends Doc { reads = 0; get polygonTree() { this.reads++; if (this.broken) throw new Error("no shapes"); return {}; } }
const KEPT = { Wall: [Wall, "walls"], AmbientLight: [AmbientLight, "lights"], Region: [Region, "regions"] };
class Scene extends Doc {
  constructor(d) {
    super(d); const all = (C, a) => new Coll((a ?? []).map(x => { const y = new C(x); return [y.id, y]; }));
    this.levels = all(Level, (d.levels ?? [{ name: "Level", elevation: {} }]).map(l => ({ background: {}, ...l }))); this.walls = all(Wall); this.lights = all(AmbientLight); this.regions = all(Region);
    this.dimensions = { sceneX: 100, sceneY: 100 }; this.environment ??= {}; this.environment.darknessLevel ??= 0;
  }
  static async create(d) { step("Scene.create"); const s = new Scene(d); game.scenes.set(s.id, s); return s; }
  async createEmbeddedDocuments(t, a) { step(`${t}.create`); const [C, k] = KEPT[t], o = a.map(x => new C(x)); for (const x of o) this[k].set(x.id, x); return o; }
  async updateEmbeddedDocuments(t, a) { step(`${t}.update`); await wait(slow.lag); for (const { _id, ...c } of a) merge(this[KEPT[t][1]].get(_id), c); return a; }
  async delete() { step("Scene.delete"); game.scenes.delete(this.id); }
  async view() { step("Scene.view"); }
}

/** Sets the globals once, before the module's files are imported. */
export function boot() {
  const hooks = {}, reg = {}, val = {}, on = (k, f) => { (hooks[k] ??= []).push(f); };
  globalThis.Hooks = { on, once: on, call: (k, ...a) => { for (const f of hooks[k] ?? []) f(...a); } };
  globalThis.CONST = { GRID_TYPES: { SQUARE: 1 }, EDGE_SENSE_TYPES: { NONE: 0, LIMITED: 10, NORMAL: 20 }, WALL_MOVEMENT_TYPES: { NONE: 0, NORMAL: 20 }, WALL_DOOR_TYPES: { NONE: 0, DOOR: 1, SECRET: 2 }, WALL_DOOR_STATES: { CLOSED: 0, OPEN: 1, LOCKED: 2 } };
  globalThis.Scene = Scene;
  globalThis.Folder = { create: async d => { step("Folder.create"); const f = new Doc(d); game.folders.set(f.id, f); return f; } };
  globalThis.JournalEntry = { create: async d => { step("JournalEntry.create"); const j = new Doc(d); j.delete = async () => { game.journal.delete(j.id); }; game.journal.set(j.id, j); return j; } };
  globalThis.game = { journal: new Coll(), user: { id: "gm1", isGM: true }, users: Object.assign([], { activeGM: { id: "gm1" } }), world: { id: "w", lastPlayed: "launch 1" }, time: { worldTime: 0, serverTime: 5e6 }, scenes: new Coll(), folders: new Coll(),
    modules: new Map([["angel-map-generator", { version: "test" }]]), pf2e: { settings: { worldClock: { worldCreatedOn: null } } },
    settings: { register: (m, k, o) => { reg[k] = o; }, get: (m, k) => { if (!reg[k]) throw new Error(`"${k}" is not a registered game setting`); return clone(val[k] ?? reg[k].default); },
      set: async (m, k, v) => { step(`setting.${k}`); val[k] = clone(v); reg[k].onChange?.(clone(v)); return v; } } };
  const say = t => m => { notes.push(`${t}: ${m}`); };
  globalThis.ui = { notifications: { info: say("info"), warn: say("warn"), error: say("ERROR") } };
  globalThis.canvas = { scene: null };
  globalThis.foundry = { utils: { randomID: rid, escapeHTML: s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;") },
    data: { operators: { ForcedReplacement: { create: v => ({ __rep: v }) }, ForcedDeletion: { create: () => ({ __del: true }) } } },
    applications: { api: { DialogV2: { input: async o => { dialogs.push(o); return answers.input; }, confirm: async o => { dialogs.push(o); return answers.confirm(o); } } },
      apps: { FilePicker: { implementation: { createDirectory: async () => {}, upload: async (a, d, f) => { step("upload"); return { path: `${d}/${f.name}` }; } } } } } };
  /* the progress panel draws on an element that swallows everything */
  const el = () => new Proxy({}, { get: (t, k) => (k in t ? t[k] : k === "style" || k === "dataset" ? (t[k] = {}) : k === "children" ? [] : k === "then" || typeof k === "symbol" ? undefined : k === "querySelectorAll" ? () => [] : k === "classList" ? { add() {}, remove() {}, toggle() {} } : () => el()), set: (t, k, v) => { t[k] = v; return true; } });
  globalThis.document = { createElement: el, createTextNode: el, body: el(), head: el(), getElementById: () => null, querySelector: () => null };
  /* the page's own once-a-minute rounds are not wanted here */
  globalThis.setInterval = () => 0;
}
/** A clean world between tests: no scenes, noon on the first day, nothing refused, nothing slow. */
export function fresh() {
  game.scenes.clear(); log.length = notes.length = dialogs.length = 0; Object.assign(fail, { at: null, n: 0, count: {} }); slow.lag = 0; answers.input = null; answers.confirm = () => null;
  Object.assign(game.time, { worldTime: 12 * 3600, serverTime: 5e6 }); game.world.lastPlayed = "launch 1"; game.pf2e.settings.worldClock.worldCreatedOn = null; delete globalThis.SimpleCalendar; canvas.scene = null;
}
