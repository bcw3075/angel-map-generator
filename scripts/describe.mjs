/* "Describe it" (0.3.0, Rhea's choice 2026-12-08): the GM writes the building in plain words, Claude reads them into the build dialog's
   choices through the bridge's API worker (bridge 0.9.0), and the GM checks the filled-in form before pressing Build.
   The ask is one world setting (`describeAsk`) that a GM's page writes; the bridge's own page reads it (`pending`) and writes the answer
   (`answer`), whose change reaches the asking page through the setting's onChange. Nothing is built from an answer: it only fills the form,
   and only with values the form has (`readAnswer`). */
import { ID } from "./ids.mjs";
import { BUILDINGS, SIZES, MEANS, CONDITIONS, ROOMS, HOMES, SERVES } from "./brief.mjs";
import { BESIDES, pickForm } from "./faiths.mjs";
import { ENTRANCES } from "./crypt.mjs";
import { OPEN, CAMPS, SHELTERS, FIRES, BACKS, WATCHES, STATES } from "./camp.mjs";
import { POSTS } from "./roadpost.mjs";
import { COUNTRIES, SETTLEMENTS, HOUSEHOLDS, GROWS } from "./surroundings.mjs";

export const SETTING = "describeAsk";
export const WAIT_MS = 120000;         /* the dialog gives up after this; the bridge gives a reading three tries of 30 s and two pauses, about 105 s */
const STALE_MS = WAIT_MS;              /* an ask older than this is never read: the dialog that made it has given up (review 4) */
const now = () => game.time?.serverTime ?? Date.now();   /* the server's clock on every page, so the asking GM's and the bridge's clocks can't disagree (review 6) */
export const TEXT_MAX = 1500;
/** A castle's gate (0.11.1: here, so the dialog and the reading offer the same three; brief.mjs `normalBrief` knows them by these keys). */
export const GATES = { shut: "Shut (portcullis up)", open: "Open (leaves open, portcullis up)", barred: "Barred (leaves and portcullis shut and locked)" };

const roomName = r => (typeof r === "string" ? ROOMS[r].label : r.label ?? ROOMS[r.purpose].label).replace(/ \(.*\)$/, "").replace(/^the /, "");
const roomsOf = s => [...s.front, ...s.back.flat()].map(roomName).join(", ") + (s.hall ? ", and a hallway" : "");

/** The system prompt: the form's choices, each with what it makes, and the answer's shape. Built from the module's own tables. */
export function describeSystem() {
  /* 0.7.0: a crypt says its rooms in words (it has no strips); 0.8.0: a site its buildings */
  const kinds = Object.entries(BUILDINGS).map(([k, b]) => `- "${k}": ${b.label}${b.crypt ? " (underground; a family tomb when humble, a burial vault when comfortable, a noble family's crypt when grand)" : ""}${b.site ? " (several buildings on one map, each one the party can walk into; upper floors and a cellar are the main house's)" : ""}. ${b.site ? "Buildings" : "Rooms"} by size: ${b.rooms ? Object.entries(b.rooms).map(([s, v]) => `${s}: ${v}`).join("; ") : Object.entries(b.sizes).map(([s, v]) => `${s}: ${roomsOf(v)}`).join("; ")}.`).join("\n");
  const camp = `- "camp": ${OPEN.camp.label}, no building at all: shelters round a fire on trodden ground. Sleeps by size: ${Object.entries(CAMPS).map(([k, v]) => `${k}: ${v.words}`).join("; ")}.`;
  const post = `- "roadpost": ${POSTS.roadpost.label}, one fixed plan: ${POSTS.roadpost.words}.`;
  return `You fill in a form that builds one building, or one camp in the open, for a fantasy tabletop game map. A game master describes it in plain words (speech to text, so words may be misheard). Pick the form's values that best match. You cannot add rooms or anything the form has no choice for.

The form's choices:
kind (what building, or a camp):
${kinds}
${camp}
${post}
size: ${Object.keys(SIZES).map(k => `"${k}"`).join(", ")} (the room lists above).
means (the owner's wealth, which sets room sizes, windows and the painting's look): ${Object.entries(MEANS).map(([k, v]) => `"${k}"`).join(", ")}.
condition: for a building ${Object.entries(CONDITIONS).filter(([, v]) => v.for !== "crypt").map(([k, v]) => `"${k}" (${v.words})`).join(", ")}; for a crypt ${Object.entries(CONDITIONS).filter(([, v]) => v.for !== "building").map(([k, v]) => `"${k}" (${k === "abandoned" ? "abandoned for years, dark and dusty" : v.words})`).join(", ")}; for a burial ground "tended" (cared for), "abandoned" (overgrown and forgotten) or "defiled" (disturbed, its graves broken open).
entrance (a crypt only): ${Object.entries(ENTRANCES).map(([k, v]) => `"${k}" (${v})`).join(", ")}.
upper: 0, 1 or 2 (upper floors above the ground floor, with bedrooms and storerooms off a landing), or "household" (a house, a farm, a smithy, a shop or a tavern only: the floors such a family would build, a sleeping loft for a small one in the country, an upper floor for a large one or in a town).
household (a house, a farm, a smithy, a shop or a tavern only, who lives there): ${Object.entries(HOUSEHOLDS).map(([k, v]) => `"${k}" (${v})`).join(", ")}.
grows (a farm only, what it grows or keeps, which sets its barns and beast houses): ${Object.entries(GROWS).map(([k, v]) => `"${k}" (${v})`).join(", ")}.
cellar: true or false (a cellar under part of the building, reached by stone steps).
beside (a shrine only, what it stands by): ${BESIDES.map(k => `"${k}"`).join(", ")}.
serves (a chapel only): ${Object.entries(SERVES).map(([k, v]) => `"${k}" (${v})`).join(", ")}.
beneath (a large temple only): "crypt" (a crypt under it, two stairs down) or "". cryptState (only with that crypt): "tended", "abandoned" or "defiled".
faith (a temple, chapel, shrine, burial ground or castle): the god or faith the words name, as they name it, or "".
gate (a castle only): ${Object.entries(GATES).map(([k, v]) => `"${k}" (${v})`).join(", ")}.
power (a mill only): "water" (a water wheel), "wind" (sails).
fire (a camp only): ${Object.entries(FIRES).map(([k, v]) => `"${k}" (${v})`).join(", ")}.
back (a camp only, what is behind it): ${Object.entries(BACKS).map(([k, v]) => `"${k}" (${v})`).join(", ")}.
watch (a camp only): ${Object.entries(WATCHES).map(([k, v]) => `"${k}" (${v})`).join(", ")}.
woods (a camp only): true (in a wood) or false (on open ground).
settlement (what it stands in): ${Object.entries(SETTLEMENTS).map(([k, v]) => `"${k}" (${v})`).join(", ")}, or "" (wherever such a building is usual).
road: true or false (it stands on a busy through road).
country (the land round it, which sets what its walls and roof are made of): ${Object.entries(COUNTRIES).map(([k, v]) => `"${k}" (${v})`).join(", ")}, or "" (nothing said).

Rules:
- Pick the kind whose purpose fits best (a forge or blacksmith is "smithy"; a store, trader or general goods is "shop"; a home, cottage or a farmhouse on its own is "house"; a farm, farmstead, homestead or a farmhouse with its barn is "farm"; a tavern, alehouse, taproom or pub with no beds to let is "tavern"; an inn, hostel, coaching inn or roadhouse, or a tavern with guest rooms or stables, is "inn"; a manor, manor house, hall, mansion or a lord's country house is "manor"; a temple, minster, cathedral or priory is "temple"; a chapel, small church, village church or parish church is "chapel"; a shrine, holy well or sacred spring is "shrine"; a graveyard, cemetery, churchyard, boneyard or burial ground is "burial"; a guard tower, watchtower, lookout tower or keep's tower is "tower"; a mill, watermill, windmill or grist mill is "mill"; a castle, fort, fortress, stronghold or citadel is "castle"; a keep, tower house, peel tower, donjon or great tower standing without a castle round it is "keep").
- A road post, way-station, post house, toll post or old garrison post beside a road, with a walled yard and several buildings, is "roadpost". Its condition is "kept", "abandoned", "crumbling" or "fallen"; with no hint "crumbling". It has its own rooms, floors and cellars: upper 0, cellar false, and no note about them.
- A camp, encampment, campsite, bivouac, hideout, outpost or lair in the open is "camp". Its means are its shelters: ${Object.entries(SHELTERS).map(([k, v]) => `"${k}" ${v.toLowerCase()}`).join(", ")}; goblins, bandits on the run and anyone rough or hurried is "humble". Its condition is only ${Object.entries(STATES).map(([k, v]) => `"${k}" (${v.toLowerCase()})`).join(" or ")}. Its fire: with no hint "lit"; out, cold or hidden is "cold". Its back: a slope, bank, bluff or cutting behind it is "bank"; with no hint "none". Its watch: sentries, lookouts, guards or traps is "watched"; with no hint "none". Woods: with no hint true. Leave fire, back, watch and woods out for any other kind.
- A castle's size: a fort or small castle is "small", a castle "medium", a great or royal castle "large". A keep's: a tower house is "small", a great tower or donjon "medium"; never "large", which is built as "small" for now.
- A castle's gate: open, raised or welcoming is "open"; barred, locked, sealed or under siege is "barred"; with no hint, "shut". Leave gate out for any other kind.
- A mill's power: a watermill, a water wheel, a mill by a river or stream is "water"; a windmill or sails is "wind"; with no hint, "water". Leave power out for any other kind.
- Settlement: only from the words: a hamlet or village is "village"; a market town or just "town" is "smalltown"; a big or walled town is "largetown"; a city or capital is "city"; lonely, remote, in the woods or miles from anyone is "alone"; with no hint, "". Road: a highway, trade road, crossroads, coaching stop or roadside place is true; with no hint, false.
- Country: only from the words: fields, meadows or farms round it is "farmland"; in or by a wood or forest is "forest"; hills, moor, mountains or a rocky coast is "stony"; a marsh, fen, swamp, river bank or lake shore is "wet"; desert or dry plains is "dry"; what it is built of can tell too (a log cabin "forest", a sod-roofed hut "stony", a mud-brick house "dry"); with no hint, "".
- Kinds with their own floors: an inn and a manor have 1 or 2 upper floors (with no hint 1); a mill 1 or 2 (with no hint 1); a guard tower always 2 (its top is an open roof); a temple 0; a temple, a tower and a mill have no cellar. A castle and a keep have all their floors, vaults and cells of their own: upper 0 and cellar false, whatever the words ask, and no note about it, but for a castle's prison: it has a row of cells only in a large town or a city, and anywhere else a strong room by the guard (a large castle a pit under it too). If the words ask for cells, a dungeon or a prison in a castle and name no large town or city, keep the settlement as the words have it and say in "notes" that picking a large town or a city gives it cells. A chapel, a shrine and a burial ground have upper 0 and cellar false.
- Pick the size from how big it sounds or how many rooms are asked for; with no hint, "medium". Means: with no hint, "humble". Condition: with no hint, "kept"; deserted or empty is "abandoned"; shabby, old or run-down but lived in is "worn"; a ruin, ruined, roofless or tumbledown building is "crumbling", and one mostly fallen down to low walls or foundations is "fallen".
- A crypt, tomb, catacomb, mausoleum, burial vault or barrow is "crypt". Its condition: with no hint "abandoned"; cared for, visited or candle-lit is "tended"; cultists, necromancers, undead, desecrated or haunted is "defiled". Its entrance: under a chapel, a mausoleum or a tomb house, or with no hint, "house"; just the crypt, a hidden way in or steps from the surface is "none". A crypt has no upper floors and no cellar.
- A shrine's beside: a wayside or roadside shrine is "path" (and road true); a holy well is "well"; a sacred spring is "spring"; a shrine at a gate is "gate"; a grave shrine or one among graves is "graves"; with no hint, "none". Leave beside out for any other kind.
- A chapel serves: a garrison, barracks or fort chapel is "garrison"; an estate, manor or family chapel is "estate"; a cemetery or graveyard chapel is "burial"; with no hint, "households". Leave serves out for any other kind.
- A burial ground's condition: with no hint "tended"; overgrown, forgotten or lost is "abandoned"; dug up, desecrated, robbed or where the dead have risen is "defiled".
- A temple with a crypt, vault or undercroft under it is kind "temple", size "large", beneath "crypt"; if the words asked for a smaller temple, say in "notes" that a crypt needs the large one. Its cryptState goes by a crypt's words, and with no hint leave it out.
- A ruin's upper floors fell in, so a ruin has upper 0.
- What a farm grows or keeps: corn, wheat, ploughland or a threshing barn is "grain"; cattle, cows, sheep, a dairy or a ranch is "stock"; hay or meadows is "hay"; with no hint, "mixed".
- Upper floors: "two-storey", "with an upstairs" or "a loft" is 1; "three-storey" or "tall" is 2; with no hint, 0. But a house, a farm, a smithy, a shop or a tavern is "household" with no hint or with "a loft", and 0 only when the words say one floor or no upstairs. Household: grandparents, several generations, many children or a big family is "large"; with no hint, "small". Leave household out for any other kind. Cellar: a cellar, basement, undercroft or wine cellar is true; with no hint, false.
- In "notes", say in one or two short plain sentences what in the words the form can't do (for example more than two upper floors, a kind of building it doesn't have, a room the size doesn't give), or "" when everything fits.
- If the words describe no building and no camp at all, answer {"none": "why, in one sentence"}.

Answer with one JSON object and nothing else:
{"kind": "...", "size": "...", "means": "...", "condition": "...", "entrance": "house", "household": "small", "grows": "mixed", "upper": 0, "cellar": false, "power": "water", "gate": "shut", "beside": "none", "serves": "households", "beneath": "", "faith": "", "settlement": "", "road": false, "country": "", "fire": "lit", "back": "none", "watch": "none", "woods": true, "notes": "..."}`;
}

/** The faith of the world's list that a name means: the same name, else the one whose name holds it, or is held by it, as whole words; null when none or
    more than one does. */
export function faithNamed(name, faiths) {
  const plain = s => ` ${String(s ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\b(?:the|a|an|of|god|goddess|faith|church) /g, "").trim()} `, want = plain(name); if (!want.trim()) return null;
  const same = faiths.filter(f => plain(f.name) === want), near = same.length ? same : faiths.filter(f => plain(f.name).trim() && (plain(f.name).includes(want) || want.includes(plain(f.name))));
  return near.length === 1 ? near[0] : null;
}
/** An answer, checked against the form: `{ values: { kind, size, means, condition, upper, household?, grows?, cellar, settlement, road, country? }, notes, unread: [fields] }` or `{ error }`.
    A field with a value the form doesn't have is left out (the form keeps what it had) and named in `unread`. */
export function readAnswer(a, faiths = []) {
  if (!a || typeof a !== "object" || Array.isArray(a)) return { error: "Claude's answer wasn't a reading of the form." };
  if (typeof a.none === "string") return { error: `Claude couldn't read a building in that: ${a.none.slice(0, 300)}` };
  const tables = { kind: { ...BUILDINGS, ...OPEN, ...POSTS }, size: SIZES, means: MEANS, condition: CONDITIONS }, values = {}, unread = [];
  for (const [f, table] of Object.entries(tables)) { const v = String(a[f] ?? "").trim().toLowerCase(); if (Object.hasOwn(table, v)) values[f] = v; else unread.push(f); }
  /* 0.4.0: the floors, only as the form has them (0 to 2 upper floors, a cellar or none) */
  const up = typeof a.upper === "number" || /^\s*\d\s*$/.test(String(a.upper ?? "")) ? Number(a.upper) : NaN;   /* null, "" or false is no reading (review 7) */
  /* 0.18.0: a home's floors by its household ("" in the form), and who lives there (only read for a home: a house, a farm, a trade or a tavern) */
  const home = HOMES.has(values.kind);
  if (home && String(a.upper ?? "").trim().toLowerCase() === "household") values.upper = ""; else if (Number.isInteger(up) && up >= 0 && up <= 2) values.upper = up; else unread.push("upper");
  if (home && CONDITIONS[values.condition]?.ruin && values.upper === 0) values.upper = "";   /* (a ruin has none either way, and the choice waits for a change of condition) */
  if (home) { const h = String(a.household ?? "").trim().toLowerCase(); if (Object.hasOwn(HOUSEHOLDS, h)) values.household = h; else unread.push("household"); }
  /* 0.21.0: what a farm grows or keeps (only read for a farm; nothing said is a bit of everything) */
  if (values.kind === "farm") { const g = String(a.grows ?? "").trim().toLowerCase(); if (Object.hasOwn(GROWS, g)) values.grows = g; else if (g) unread.push("grows"); }
  if (typeof a.cellar === "boolean") values.cellar = a.cellar; else unread.push("cellar");
  if (!values.kind) return { error: "Claude's answer named no building the form has." };
  /* 0.21.1: a camp has a few questions of its own, and none of a building's */
  if (OPEN[values.kind]) { const v = { kind: values.kind, size: values.size, means: values.means, condition: ["abandoned", "crumbling", "fallen", "defiled"].includes(values.condition) ? "abandoned" : "kept" }, un = unread.filter(f => f === "size" || f === "means"); for (const k of un) delete v[k];
    for (const [f, table] of [["fire", FIRES], ["back", BACKS], ["watch", WATCHES]]) { const x = String(a[f] ?? "").trim().toLowerCase(); if (Object.hasOwn(table, x)) v[f] = x; else un.push(f); } if (typeof a.woods === "boolean") v.woods = a.woods; else un.push("woods");
    return { values: v, notes: typeof a.notes === "string" ? a.notes.trim().slice(0, 500) : "", unread: un }; }
  /* 0.21.2: an old road post is one plan: only its condition is read */
  if (POSTS[values.kind]) return { values: { kind: values.kind, ...(values.condition ? { condition: { worn: "kept", tended: "kept", defiled: "abandoned" }[values.condition] ?? values.condition } : {}) }, notes: typeof a.notes === "string" ? a.notes.trim().slice(0, 500) : "", unread: unread.filter(f => f === "condition") };
  /* 0.7.0: a crypt's way in (only read for a crypt; a building's answer may leave it out) */
  if (BUILDINGS[values.kind].crypt) { const e = String(a.entrance ?? "").trim().toLowerCase(); if (Object.hasOwn(ENTRANCES, e)) values.entrance = e; else unread.push("entrance"); }
  /* 0.8.0: a mill's power (only read for a mill) */
  if (BUILDINGS[values.kind].power) { const w = String(a.power ?? "").trim().toLowerCase(); if (w === "water" || w === "wind") values.power = w; else unread.push("power"); }
  /* 0.11.1 (bug check 11): a castle's gate (only read for a castle) */
  if (BUILDINGS[values.kind].castle) { const g = String(a.gate ?? "").trim().toLowerCase(); if (Object.hasOwn(GATES, g)) values.gate = g; else unread.push("gate"); }
  /* 0.22.0: what a holy place is asked, each read only for its own kind */
  const K = BUILDINGS[values.kind], said = k => String(a[k] ?? "").trim().toLowerCase(), extra = [];
  if (K.form) { const v = said("beside"); if (BESIDES.includes(v)) values.beside = v; else if (v) unread.push("beside"); else values.beside = "none"; }
  if (K.serves) { const v = said("serves"); if (Object.hasOwn(SERVES, v)) values.serves = v; else if (v) unread.push("serves"); else values.serves = "households"; }
  if (K.beneath) { const v = said("beneath"), s = said("cryptState"); if (v === "crypt" || v === "") values.beneath = v; else unread.push("beneath");
    if (values.beneath) { if (["tended", "abandoned", "defiled"].includes(s)) values.cryptState = s; else { values.cryptState = ""; if (s) unread.push("cryptState"); } } }
  /* the world's own faiths never go into the ask: a name the words gave is looked for in its list here, on the GM's page */
  if (K.faith) { const f = faithNamed(a.faith, faiths), name = String(a.faith ?? "").trim().slice(0, 60); values.faith = f?.id ?? "";
    if (name && !f) extra.push(`No faith called "${name}" is in this world's list.`);
    if (K.form && f) values.form = pickForm(f, "", values.beside)?.id ?? ""; }
  /* 0.12.0: what it stands in ("" is no hint: wherever such a building is usual), and whether on a busy road */
  const s = String(a.settlement ?? "").trim().toLowerCase(); if (s === "" || Object.hasOwn(SETTLEMENTS, s)) values.settlement = s; else unread.push("settlement");
  if (typeof a.road === "boolean") values.road = a.road; else if (a.road == null) values.road = false; else unread.push("road");
  /* 0.14.0: the country round it (nothing said leaves the form as it was) */
  const c = String(a.country ?? "").trim().toLowerCase(); if (Object.hasOwn(COUNTRIES, c)) values.country = c; else if (c) unread.push("country");
  return { values, notes: [typeof a.notes === "string" ? a.notes.trim().slice(0, 500) : "", ...extra].filter(Boolean).join(" "), unread };
}

/* ---------- in Foundry ---------- */
export function registerDescribe() {
  game.settings.register(ID, SETTING, { scope: "world", config: false, type: Object, default: {}, onChange: v => { const w = waiting.get(v?.seq); if (w && v?.state !== "waiting") { waiting.delete(v.seq); w(v); } } });
}
const waiting = new Map();

/** On a GM's page: asks for a reading of `text`. Resolves to readAnswer's shape plus `cost`, or `{ error }`; never throws. */
export async function describe(text, faiths = []) {
  const words = String(text ?? "").trim().slice(0, TEXT_MAX);
  if (!words) return { error: "Write what you'd like first." };
  if (!game.user.isGM) return { error: "Only a GM can ask." };
  const seq = Date.now();
  const done = new Promise(res => { waiting.set(seq, res); setTimeout(() => { if (waiting.delete(seq)) res(null); }, WAIT_MS); });
  try { await game.settings.set(ID, SETTING, { seq, state: "waiting", text: words, system: describeSystem(), model: "sonnet", user: game.user.id, at: now(), launch: launch() }); }
  catch (e) { waiting.delete(seq); return { error: `The ask couldn't be saved: ${e.message}` }; }
  const v = await done;
  if (!v) {
    /* given up: the ask is closed, so a bridge that comes back late doesn't pay for a reading nobody hears (review 4) */
    const a = game.settings.get(ID, SETTING); if (a?.seq === seq && a.state === "waiting") await game.settings.set(ID, SETTING, { ...a, text: null, system: null, state: "expired" }).catch(() => {});
    return { error: "No answer from the bridge in two minutes. Is the Foundry bridge running (0.9.0 or later, with its Claude API key)? A newer reading from another GM also replaces this one." };
  }
  if (v.meta?.failed) return { error: `The bridge couldn't read it: ${String(v.meta.failed).slice(0, 300)}` };
  return { ...readAnswer(v.answer, faiths), cost: v.meta?.cost ?? null };
}

/* 0.11.1 (bug check 10): the server's clock starts again with each launch of the world, so an ask left waiting looked young and was read, and
   paid for, with nobody listening: the launch is kept beside the time, as the paint ask does (paint.mjs `stale`) */
const launch = () => game.world?.lastPlayed ?? null;
const stale = a => (a.launch ?? null) !== launch() || now() - (a.at ?? 0) > STALE_MS || (a.at ?? 0) > now() + 60000;

/** On the active GM's page, as it loads: an ask nobody will hear is closed, and the GM's words leave the setting every page receives (0.11.1).
    One still young may have its dialog open on another page: looked at again once its time is up. */
export async function clearStaleAsk() {
  if (game.users.activeGM?.id !== game.user.id) return;
  const a = game.settings.get(ID, SETTING); if (a?.state !== "waiting") return;
  if (!stale(a)) { setTimeout(() => { clearStaleAsk().catch(e => console.warn(`${ID} | an old describe ask`, e)); }, STALE_MS + 5000); return; }
  await game.settings.set(ID, SETTING, { ...a, text: null, system: null, state: "expired" });
}

/** On the bridge's page: the waiting ask, if there is one it hasn't taken (`skip`: seqs as strings). */
export function pending(skip = []) {
  const a = game.settings.get(ID, SETTING);
  if (a?.state !== "waiting" || !Number.isFinite(a.seq) || skip.includes(String(a.seq)) || stale(a)) return null;
  return { seq: a.seq, model: a.model, system: a.system, text: a.text };
}

/** On the bridge's page: the answer, written back to the setting for the asking page. Only the ask now waiting is answered. */
export async function answer(seq, result, meta = {}) {
  const a = game.settings.get(ID, SETTING);
  if (a?.seq !== seq || a.state !== "waiting") return { state: "gone" };
  const m = { by: meta.by ?? null, model: meta.model ?? null, cost: Number.isFinite(meta.cost) ? meta.cost : null, seconds: meta.seconds ?? null, ...(meta.failed ? { failed: String(meta.failed).slice(0, 500) } : {}) };
  /* the words and prompt are dropped once read: world settings reach every page, players' too (review 7) */
  await game.settings.set(ID, SETTING, { ...a, text: null, system: null, state: meta.failed ? "failed" : "answered", answer: meta.failed ? null : result, meta: m, done: now() });
  return { state: meta.failed ? "failed" : "answered" };
}
