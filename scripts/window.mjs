/* The build window (0.12.1, MG-1 to MG-7 of the private build specs; Rhea, 2026-12-22: "Make all changes"): what it asks for each kind of
   building, how it says it, and where it opens. The first half is pure (no Foundry globals), so the unit tests read what the window shows. */
import { ID } from "./ids.mjs";
import { BUILDINGS, SIZES, MEANS, CONDITIONS, HOMES, normalBrief, placeFromBrief } from "./brief.mjs";
import { ENTRANCES } from "./crypt.mjs";
import { STANDS } from "./stand.mjs";
import { COUNTRIES, SETTLEMENTS, HOUSEHOLDS, GROWS, fitsOf, householdOf, noticesOf, prisonOf } from "./surroundings.mjs";
import { floorsWords, unusualFloors } from "./ranges.mjs";
import { farmParts } from "./farm.mjs";
import { GATES, TEXT_MAX, describe } from "./describe.mjs";
import { paintCount } from "./frame.mjs";
import { faithFields, BESIDES } from "./faiths.mjs";
import { shrineForm } from "./holy.mjs";
import { estimate, draftWords, draftSeenNow } from "./store.mjs";
import { OPEN, CAMPS, SHELTERS, FIRES, BACKS, WATCHES, STATES } from "./camp.mjs";
import { POSTS, POST_STATES } from "./roadpost.mjs";

/* every kind the window offers: the buildings, and the places with none (0.21.1) */
const KINDS = { ...BUILDINGS, ...OPEN, ...POSTS };

/* ---------- what the window asks (pure) ---------- */
const isFixed = kind => String(kind).startsWith("fixed:");
/** A label without its bracketed aside. */
const short = label => String(label).replace(/ \(.*\)$/, "");
/** A condition as its own kind's list says it (the brief's label names the crypt, for a list of both). */
const condWords = c => (c ? c.label.replace("(a crypt: ", "(") : "");
const POWERS = { water: "A water wheel in a millrace", wind: "Wind (sails above the roof)" };
const UPPERS = ["No upper floors", "One upper floor", "Two upper floors"];

/** What a plain shrine, of no faith or of one that says nothing of its shrines, stands beside. */
const BY = { none: "Nothing in particular", path: "A path", well: "A well", spring: "A spring", gate: "A gate", graves: "A few graves" };
const FOR = { households: "The households nearby", garrison: "A garrison", estate: "An estate", burial: "A burial ground" };
const UNDER = { "": "Nothing", crypt: "A crypt (two stairs down from the aisles)" };
const DEAD = { tended: "Tended", abandoned: "Abandoned (overgrown)", defiled: "Disturbed (graves broken open)" };
const CARE = { kept: "Cared for", worn: "Worn, still visited", abandoned: "Abandoned (overgrown)", crumbling: "Crumbling", fallen: "Fallen" };
/** The states of a kind of open ground in its own words, best first; null for a building or a crypt. */
const statesOf = kind => ({ shrine: CARE, burial: DEAD }[kind] ?? null);
const holy = kind => ["temple", "chapel", "shrine"].includes(kind);
/** What the window holds as a brief: the faith picked copied in whole, a shrine's form by its id. */
export function briefOf(v, faiths = []) {
  const f = faiths.find(q => q.id === v.faith), { form, beside, ...rest } = v, formed = v.kind === "shrine" && f?.shrines.length;
  return { ...rest, faith: "", ...(v.kind === "shrine" && !formed ? { beside } : {}), ...faithFields(f, v.kind, { form }) };
}

/** Which questions fit which choices (MG-2): the one table. `w` is what the window holds, `K` the kind's row in brief.mjs (null for a fixed
    test building, which only the layout number changes, and the hand-placed one nothing). */
export const ASKS = {
  size: (w, K) => !!K && !K.post, means: (w, K) => !!K && !K.post, condition: (w, K) => !!K, household: (w, K) => !!K && HOMES.has(w.kind), grows: w => w.kind === "farm", floors: (w, K) => !!K && !K.field, settlement: (w, K) => !!K && !K.field && !K.post, country: (w, K) => !!K && !K.field && !K.post && !K.castle && !K.keep && !(K.crypt && w.entrance === "none"), road: (w, K) => !!K && !K.field && !K.post, stand: (w, K) => !!K,
  entrance: (w, K) => !!K?.crypt, power: (w, K) => !!K?.power, faith: (w, K) => !!K?.faith, serves: (w, K) => !!K?.serves, beneath: (w, K) => !!K?.beneath, cryptState: (w, K) => !!K?.beneath?.includes(w.size) && w.beneath === "crypt",
  form: (w, K, f) => !!K?.form && !!f?.shrines.length, beside: (w, K, f) => !!K?.form && !f?.shrines.length, gate: (w, K) => !!K?.castle,
  /* 0.21.1: a camp in the open; an empty one has no fire and nobody on watch */
  fire: (w, K) => !!K?.field && w.condition !== "abandoned", watch: (w, K) => !!K?.field && w.condition !== "abandoned", back: (w, K) => !!K?.field, woods: (w, K) => !!K?.field,
  seed: w => w.kind !== "fixed:hand",
  onepicture: (w, K) => !!K?.castle && w.size === "small" && w.painter !== "none",
  /* a practice run never looks in the store for a paid painting, and nothing is painted without a painter */
  fresh: w => w.painter === "paid" || w.painter === "draft"
};

/** The floors a kind can have as picked (MG-3): { upper: the choices [n, label, why not], cellar: can it have one, plain: words instead of the
    choice, hint }. It says beforehand what `normalBrief` would change afterwards. */
export function floorsFor({ kind, size, means, condition, entrance = "house", settlement = "", body = "" }) {
  const K = KINDS[kind], ruin = !!CONDITIONS[condition]?.ruin;
  if (K.field) return { upper: [0], cellar: false, plain: "None: it lies in the open", hint: "" };
  if (K.post) return { upper: [0], cellar: false, plain: "Its own: the ground floor and the cellars below it", hint: "" };
  if (K.crypt) return { upper: [0], cellar: false, plain: entrance === "house" ? `The crypt, under its ${means === "grand" ? "chapel" : "tomb house"}` : "The crypt, with steps down to it", hint: "" };
  if (K.ground) return { upper: [0], cellar: false, plain: body === "room" ? "One small room" : body === "shelter" ? "A roof on posts, no walls" : "Open ground, no building", hint: "" };
  if (K.castle) return { upper: [0], cellar: false, plain: `Its own: ${{ cells: "cells, ", "strong room and pit": "a pit prison, " }[prisonOf({ size, settlement })] ?? ""}two storeys, wall walk, tower tops`, hint: "" };
  const cellar = K.cellar !== false;
  if (ruin) return { upper: [0], cellar, plain: K.keep ? "The vaults only" : cellar ? "No upper floors" : "No upper floors or cellar", hint: "A ruin's upper floors fell in." };
  if (K.keep) return { upper: [0], cellar: false, plain: "Its own: vaults, hall, chambers, wall walk", hint: "" };
  const [lo, hi] = K.upper ?? [0, 2];
  if (lo === hi) return { upper: [lo], cellar, plain: `${["No upper floors", "One upper floor", "Two upper floors"][lo]}${cellar ? "" : lo ? ", no cellar" : " or cellar"}`, hint: kind === "tower" ? "A guard tower is always this high. Its top is an open roof." : "" };
  return { upper: UPPERS.map((_, n) => n).filter(n => n >= lo && n <= hi), cellar, plain: null,
    hint: lo ? `${/^[aeiou]/i.test(K.label) ? "An" : "A"} ${short(K.label).toLowerCase()} has at least one upper floor${cellar ? "" : " and never a cellar"}.` : "" };
}

/** What the settlement's notice offers in place of an unusual kind (0.19.0): { kind, words }, or null where the usual one isn't built yet
    (a shrine) or wouldn't be usual there either (a tavern off the road in the wilds). It changes the form; only Build builds. */
export function insteadOf(b) {
  const kind = fitsOf(b).instead;
  return kind && KINDS[kind] && fitsOf({ ...b, kind }).usual ? { kind, words: `Make it a ${short(KINDS[kind].label).toLowerCase()} instead` } : null;
}

/** What the picked faith says of the picked kind: { words, offer }, or null when it says nothing of it. */
export function faithSays(f, kind) {
  if (!f || !holy(kind)) return null;
  const note = f.notes[kind], hall = `Built as a ${kind === "temple" ? "worship hall" : `plain ${kind}`} dressed for it.`;
  if (f.keeps[kind]) return note ? { words: kind === "temple" ? `${note} ${hall}` : note, offer: null } : null;
  return { words: `This faith keeps no ${kind}s.${note ? ` ${note}` : ""} ${hall}`, offer: kind !== "shrine" && f.keeps.shrine ? { kind: "shrine", words: "Make it a shrine instead" } : null };
}

/** Everything the window shows for what it holds: which rows (`show`), each list's choices (`options`: [value, label, greyed]), the values as
    they will be built (`values`), and the words (`hints`, `plain`, `labels`). `w` keeps the last pick of a hidden or changed question. */
export function formFor(w, { size: paint = "1K", price = 0, draft = {}, sheet = true, onSheet = true, party = true, faiths = [] } = {}) {
  const fixed = isFixed(w.kind), K = fixed ? null : KINDS[w.kind] ?? KINDS.house, kind = fixed ? w.kind : KINDS[w.kind] ? w.kind : "house", values = { ...w, kind }, locked = {}, hints = {}, offers = {}, options = {}, plain = {}, blocks = {}, labels = { means: K?.crypt ? "Family's means" : K?.ground ? "Community's means" : "Owner's means", faith: K?.castle ? "Chapel's faith" : kind === "burial" ? "Whose rites" : "Faith", condition: kind === "burial" ? "State" : "Condition" };
  const faith = faiths.find(f => f.id === w.faith), asBrief = () => normalBrief(briefOf(values, faiths));
  if (K?.field) labels.means = "Shelters";
  const row = (table, off = {}) => Object.entries(table).map(([k, v]) => [k, `${v.label ?? v}${off[k] ? ` (${off[k]})` : ""}`, !!off[k]]);
  if (K) {
    /* no large keep yet: the brief builds the small one, so the window offers the bigger of the two there are */
    options.size = row(SIZES, K.keep ? { large: "not built yet" } : {});
    if (K.keep && w.size === "large") values.size = "medium";
    options.means = row(K.field ? SHELTERS : MEANS);
    const fits = statesOf(kind) ?? Object.fromEntries(Object.entries(CONDITIONS).filter(([, c]) => c.for === "both" || c.for === (K.crypt ? "crypt" : "building")).map(([k, c]) => [k, condWords(c)]));
    if (K.field) for (const k of Object.keys(fits)) { if (STATES[k]) fits[k] = STATES[k]; else delete fits[k]; }
    if (K.post) for (const k of Object.keys(fits)) { if (POST_STATES[k]) fits[k] = POST_STATES[k]; else delete fits[k]; }
    options.condition = row(fits, K.castle ? Object.fromEntries(Object.keys(fits).filter(k => CONDITIONS[k].ruin).map(k => [k, "not for a castle yet"])) : {}).map(([k, l, off]) => [k, off ? `${short(fits[k])} (not for a castle yet)` : l, off]);
    hints.faith = "";
    if (kind === "shrine") {
      values.form = faith?.shrines.find(s => s.id === w.form)?.id ?? faith?.shrines[0]?.id ?? ""; values.beside = Object.hasOwn(BY, w.beside) ? w.beside : "none";
      options.form = (faith?.shrines ?? []).map(s => [s.id, s.label, false]); options.beside = BESIDES.map(k => [k, BY[k], false]); plain.form = options.form.length === 1 ? options.form[0][1] : null; }
    values.condition = asBrief().condition;
    if (K.serves) { values.serves = Object.hasOwn(FOR, w.serves) ? w.serves : "households"; options.serves = row(FOR); }
    if (K.beneath) { const fit = K.beneath.includes(values.size), lived = !!CONDITIONS[values.condition].lived; values.beneath = fit && w.beneath === "crypt" ? "crypt" : "";
      options.beneath = Object.entries(UNDER).map(([k, l]) => [k, k && !fit ? `${short(l)} (a large temple's)` : l, !!k && !fit]);
      options.cryptState = [["tended", lived ? "Tended (candles lit)" : "Tended (nobody left to tend it)", !lived], ["abandoned", "Abandoned", false], ["defiled", "Defiled (cultists or the risen dead)", false]];
      values.cryptState = options.cryptState.some(([k, , off]) => k === w.cryptState && !off) ? w.cryptState : lived ? "tended" : "abandoned"; }
    const F = floorsFor({ ...values, ...(kind === "shrine" ? { body: shrineForm(asBrief()).body } : {}) }), up = Math.max(0, Math.min(2, Math.round(Number(w.upper) || 0)));
    /* 0.18.0: a home's floors go by its household unless a number is picked; "" is that choice */
    const home = HOMES.has(kind) && !F.plain, byHouse = home && !["0", "1", "2"].includes(String(w.upper ?? ""));
    values.household = Object.hasOwn(HOUSEHOLDS, w.household) ? w.household : "small";
    /* 0.21.0: what a farm grows or keeps sets its buildings, and the line under it says which */
    values.grows = Object.hasOwn(GROWS, w.grows) ? w.grows : "mixed";
    if (kind === "farm") hints.grows = farmWords(farmParts(values).filter(p => p.out));
    options.upper = UPPERS.map((l, n) => [String(n), l, false]).filter(([n]) => F.upper.includes(+n));
    if (home) options.upper.unshift(["", `By the household (${floorsWords(normalBrief({ ...values, upper: "" }))})`, false]);
    values.upper = byHouse ? "" : F.upper.includes(up) ? up : up > F.upper.at(-1) ? F.upper.at(-1) : F.upper[0];
    if (K.castle || K.keep) values.upper = 0;
    values.cellar = F.cellar && !!w.cellar;
    plain.upper = F.plain; plain.cellar = F.cellar || F.plain ? null : "No cellar"; plain.canCellar = F.cellar;
    hints.kind = ""; hints.size = K.field ? `${CAMPS[values.size]?.words.replace(/^a/, "A") ?? "Some"} sleep there.` : K.castle ? "Small is a fort, medium a castle, large a great castle." : K.keep ? "Small is a tower house, medium a great tower." : ""; hints.floors = home ? unusualFloors(normalBrief({ ...values })) : F.hint;
    if (HOMES.has(kind) && CONDITIONS[values.condition]?.ruin) hints.household = "Who lived here once: it sets the plan.";
    if (home) { const h = householdOf(normalBrief({ ...values })), more = [h.servants ? `${h.servants === 1 ? "a servant" : `${h.servants} servants`}` : "", h.hands ? `${h.hands} farm hands` : ""].filter(Boolean).join(" and "); const n = `${h.family[0]} to ${h.family[1]}`;
      /* one floor and no loft, a GM's own pick, seldom sleeps them all (324 homes counted, live test 0.18.0): the line doesn't promise it */
      hints.household = values.upper === 0 ? `${n} people${more ? `, and ${more}` : ""}. With no upper floor there may not be a bed for everyone.` : `Beds for ${n}${more ? `, and for ${more}` : ""}.`; }
    if (K.field) { const b = normalBrief({ ...values }); for (const k of ["fire", "back", "watch", "woods"]) values[k] = b[k]; values.fire = Object.hasOwn(FIRES, w.fire) ? w.fire : "lit"; values.watch = Object.hasOwn(WATCHES, w.watch) ? w.watch : "none"; hints.watch = values.watch === "watched" ? "The traps are marked on the map for you alone, and the painter never hears of them." : ""; }
    hints.settlement = K.field || K.post ? "" : w.settlement || K.castle ? noticesOf(asBrief()).join(" ") : "";   /* only of a settlement that was picked (review 2); a castle's always, as it says how to get cells (0.16.0) */
    offers.instead = w.settlement && !K.field && !K.post ? insteadOf(asBrief()) : null;
    const says = faithSays(faith, kind); if (says) { hints.faith = says.words; offers.faith = offers.instead ? null : says.offer; }
    hints.entrance = K.crypt ? "For the crypt under a temple, pick Temple, large, and a crypt beneath it." : "";
    hints.stand = !w.stand || w.stand === "none" ? "Or on a spot of your overland map, with its ground, trees and season." : w.stand === "party" ? (party ? "The yard takes its ground, trees and season from the land there." : "The party isn't on an overland sheet or the World Map: put its token on one first.")
      : onSheet ? "Press Build, then click the spot on this sheet; a right click cancels. The yard takes its ground, trees and season from the land there." : "Open an overland sheet or the World Map first: press Build there, then click the spot.";
    if (w.stand === "party" && !party) blocks.stand = "The party isn't on an overland sheet"; else if (w.stand === "click" && !onSheet) blocks.stand = "No overland sheet is open";
  } else hints.kind = w.kind === "fixed:hand" ? "A fixed test building: nothing here changes it." : "A fixed test building: only the layout number changes it.";
  hints.seed = K?.post ? "Even numbers turn the plan round left to right; every number has its own wood and growth." : "Change the number for a different layout.";
  const cents = Math.max(0.5, Math.round(price * 200) / 2);
  options.painter = [["none", "Don't paint"], ["practice", "Practice (no cost)"], ["draft", "Draft (free, PC painter)"], ["paid", `Paid (about ${cents} cent${cents > 1 ? "s" : ""} a picture)`]];
  if (!options.painter.some(([k]) => k === w.painter)) values.painter = "paid";
  const ready = draft?.state === "ready";
  hints.painter = { none: "The map shows its plain 3D photograph.", practice: "Runs every painting step with the plain photograph standing in.",
    draft: `For test runs, never a final.${ready ? "" : ` The build still starts; each picture waits for the PC's painter${draft?.state === "away" || !draft?.state ? ", and shows its plain photograph if it doesn't come" : ""}.`}`,
    paid: `At ${paint}, ${K?.field ? "painted whole, once" : "checked, and painted once more if wrong"}. Stored paintings are reused free.` }[values.painter];
  const show = Object.fromEntries(Object.entries(ASKS).map(([k, f]) => [k, !!f(values, K, faith)]));
  show.stand &&= sheet;
  if (!show.stand) { values.stand = "none"; delete blocks.stand; }
  /* 0.14.0: standing on a spot, the country is the land's own (main.mjs reads it before the build), so the question is greyed and says so */
  const spot = values.stand && values.stand !== "none"; locked.country = !!spot;
  hints.country = spot ? "Read from the spot when you press Build." : "What walls and roofs are made of there.";
  values.onepicture = show.onepicture && !!w.onepicture; values.fresh = show.fresh && !!w.fresh;
  return { show, locked, options, values, hints, offers, plain, labels, blocks, dot: values.painter === "draft" ? { ready, words: `PC painter ${draftWords(draft).replace(/ \(.*\)$/, "")}` } : null, bright: values.painter === "paid" };
}

/** The buildings a farm gets (farm.mjs `farmParts`, the house left out) in words, under the choice of what it grows: "With a threshing barn and a cow house." */
export function farmWords(row) {
  const names = [...new Set((row ?? []).map(b => b.is))].map(is => { const n = row.filter(b => b.is === is).length; return n > 1 ? `two ${is}s` : `a ${is}${row.find(b => b.is === is).leanTo ? `, a lean-to for the ${row.find(b => b.is === is).leanTo === "ox house" ? "plough oxen" : "beasts"} on its end` : ""}`; });
  return names.length ? `With ${names.length > 1 ? `${names.slice(0, -1).join(", ")} and ${names.at(-1)}` : names[0]}.` : "";
}

/** Money as said on the bar: cents under a dollar, dollars above. */
const money = d => (d < 0.995 ? `${Math.max(1, Math.round(d * 100))} cent${Math.round(d * 100) > 1 ? "s" : ""}` : `$${d.toFixed(2)}`);
/** The Build bar's cost in words (MG-6), from store.mjs `estimate`. */
export const costWords = e => `about ${money(e.dollars)}${e.mostDollars > e.dollars ? `, at most ${money(e.mostDollars)}` : ""}`;
/** What a place's paintings depend on: everything of its brief but the layout number (seen the same on every layout tried, 0.12.1), a castle's settlement by the prison it
    gives (cells are a level more to paint, 0.16.0). A home's, a trade's and a tavern's turn on their layout too. */
export const costKey = v => (OPEN[v.kind] ? JSON.stringify([v.kind, v.size, v.condition]) : isFixed(v.kind) ? `${v.kind} ${v.seed}` : JSON.stringify([v.kind, v.size, v.means, v.condition, v.upper, ...(HOMES.has(v.kind) ? [v.household, v.settlement, v.seed] : []), ...(v.kind === "farm" ? [v.grows] : []), ...(KINDS[v.kind]?.cls === "holy" ? [v.faith, v.form, v.beside, v.serves, v.beneath, v.cryptState] : []), v.cellar, v.entrance, v.power, v.onepicture, ...(v.kind === "castle" ? [prisonOf(v)] : [])]));

/* ---------- where it opens (pure) ---------- */
/** A place on the screen no open window's corner already takes: from `spot`, one title bar down and right at a time. */
export function freeSpot(spot, taken, { size, view, step = 36 }) {
  const maxL = Math.max(0, view.width - size.width), maxT = Math.max(0, view.height - size.height), inside = p => ({ left: Math.min(Math.max(0, p.left), maxL), top: Math.min(Math.max(0, p.top), maxT) });
  let at = inside(spot);
  for (let i = 0; i < 40 && taken.some(t => Math.abs(t.left - at.left) < 12 && Math.abs(t.top - at.top) < 12); i++) at = inside({ left: at.left + step > maxL ? 0 : at.left + step, top: at.top + step > maxT ? 0 : at.top + step });
  return at;
}

/* ---------- the window itself ---------- */
/* Foundry's own look: its variables, sizes and classes only. A <style> of ours on the page, since browsers keep a module's stylesheet across
   releases. An empty tick box is nearly invisible in the dark theme, and a "bright" button isn't bright in the light one (foundry-traps). */
export const CSS = `
.amg-build { --amg-line: color-mix(in srgb, var(--color-text-primary) 25%, transparent); }
.amg-build .dialog-form { min-height: 0; gap: 0; }
.amg-build .window-content { padding: 0; }
.amg-build .dialog-content { flex: 1 1 auto; min-height: 0; max-height: calc(100vh - 130px); overflow-y: auto; gap: var(--spacer-8); padding: var(--spacer-16); }
.amg-build [hidden], .amg-build .hint:empty { display: none !important; }
.amg-build .amg-sec { margin: var(--spacer-8) 0 0; padding: 0 0 var(--spacer-4); border: 0; border-bottom: 1px solid var(--amg-line); font-family: var(--font-sans); font-size: var(--font-size-16); font-weight: bold; color: var(--color-text-emphatic); }
.amg-build .standard-form .form-group { display: grid; grid-template-columns: 8.5rem minmax(0, 1fr); gap: 2px var(--spacer-8); align-items: center; }
.amg-build .hint { text-align: left; }
.amg-build .form-group > .hint, .amg-build .form-group > .form-fields { grid-column: 2; }
.amg-build .form-group.amg-wide { grid-template-columns: minmax(0, 1fr); }
.amg-build .form-group.amg-wide > * { grid-column: 1; }
.amg-build .form-fields { display: flex; flex-wrap: nowrap; justify-content: flex-start; align-items: center; gap: var(--spacer-8); min-height: var(--input-height); }
.amg-build .form-fields select { flex: 1 1 auto; width: auto; min-width: 0; }
.amg-build .form-fields input[type="number"] { flex: 0 0 6rem; text-align: right; }
.amg-build [data-amg-instead], .amg-build [data-amg-faithful] { grid-column: 2; justify-self: start; width: auto; }
.amg-build [data-amg-row="road"] .form-fields { min-height: 0; }
.amg-build .form-fields button { flex: 0 0 auto; width: auto; }
.amg-build .form-fields label { flex: 0 0 auto; display: flex; align-items: center; gap: var(--spacer-4); cursor: var(--cursor-pointer); }
.amg-build .form-fields > span:not(.hint) { flex: 0 0 auto; }
.amg-build .dialog-content:focus { outline: none; box-shadow: none; }
.amg-build textarea::placeholder { color: var(--color-form-hint); opacity: 0.75; }
.amg-build textarea { width: 100%; min-height: 3.5rem; resize: vertical; font-family: inherit; }
.amg-build input[type="checkbox"]:not(:checked) { --checkbox-background-color: var(--color-text-subtle); --checkbox-font-weight: unset; }
.amg-build .amg-dot { display: inline-block; width: .6rem; height: .6rem; margin-right: .35rem; border-radius: 50%; background: var(--color-level-warning); }
.amg-build .amg-dot.amg-ready { background: var(--color-level-success); }
.amg-build .hint.amg-bad { color: color-mix(in srgb, var(--color-level-error) 55%, var(--color-text-emphatic)); }
.amg-build .form-footer { flex: 0 0 auto; flex-wrap: nowrap; gap: var(--spacer-16); padding: var(--spacer-8) var(--spacer-16); border-top: 1px solid var(--amg-line); }
.amg-build .form-footer .amg-bar { flex: 1 1 0; min-width: 0; text-wrap: balance; }
.amg-build .form-footer .amg-bar b { display: block; }
.amg-build .form-footer > button { flex: 0 0 11.5rem; font-weight: bold; }
.amg-build .form-footer > button:not(:disabled) { --button-background-color: var(--color-warm-1); --button-border-color: var(--color-cool-5); --button-text-color: var(--color-cool-5); --button-hover-background-color: var(--color-warm-2); --button-hover-border-color: var(--color-warm-3); --button-hover-text-color: var(--color-light-1); }
`;
function addStyle() { if (document.getElementById(`${ID}-window-style`)) return; const s = document.createElement("style"); s.id = `${ID}-window-style`; s.textContent = CSS; document.head.append(s); }

const esc = s => foundry.utils.escapeHTML(String(s ?? ""));
const EXAMPLE = "For example: a run-down little watermill with a room out back";
const rowOf = (name, label, fields) => `<div class="form-group" data-amg-row="${name}"><label for="amg-${name}">${label}</label><div class="form-fields">${fields}</div><p class="hint" data-amg-hint="${name}"></p></div>`;
const list = name => `<select name="${name}" id="amg-${name}"></select>`, tick = (name, words) => `<label><input type="checkbox" name="${name}"> ${words}</label>`;
const tickRow = (name, words, hint = "") => `<div class="form-group" data-amg-row="${name}"><div class="form-fields">${tick(name, words)}</div><p class="hint">${hint}</p></div>`;
/** The window's markup: every question once; `refresh` fills the lists and shows the ones that fit. */
function markup(w, fixed, faiths) {
  const options = (rows, at) => rows.map(([k, l]) => `<option value="${esc(k)}"${k === at ? " selected" : ""}>${esc(l)}</option>`).join("");
  const fill = (name, table, at) => list(name).replace("></select>", () => `>${options(Object.entries(table), at)}</select>`);
  return `<div class="form-group amg-wide"><label for="amg-words">Describe it in your own words (optional)</label><textarea name="words" id="amg-words" rows="2">${esc(w.words)}</textarea>
      <div class="form-fields"><button type="button" data-amg-describe><i class="fa-solid fa-wand-magic-sparkles"></i> <span>Fill the form from my words</span></button></div><p class="hint" data-amg-ask></p><p class="hint" data-amg-said role="status"></p></div>
    <h3 class="amg-sec">The place</h3>
    ${rowOf("kind", "Kind", `<select name="kind" id="amg-kind">${options(Object.entries(BUILDINGS).map(([k, b]) => [k, short(b.label)]), w.kind)}${options(Object.entries(POSTS).map(([k, b]) => [k, short(b.label)]), w.kind)}<optgroup label="In the open">${options(Object.entries(OPEN).map(([k, b]) => [k, short(b.label)]), w.kind)}</optgroup><optgroup label="Fixed test buildings">${options(Object.entries(fixed).map(([k, b]) => [`fixed:${k}`, `${short(b.label)}${k === "hand" ? "" : ", fixed"}`]), w.kind)}</optgroup></select>`)}
    ${rowOf("size", "Size", list("size"))}
    ${rowOf("means", "Owner's means", list("means"))}
    ${rowOf("condition", "Condition", list("condition"))}
    ${rowOf("entrance", "Way in", fill("entrance", ENTRANCES, w.entrance ?? "house"))}
    ${rowOf("power", "Power", fill("power", POWERS, w.power ?? "water"))}
    ${rowOf("faith", "Faith", fill("faith", { "": faiths.length ? "None named" : "None named (no faiths loaded yet)", ...Object.fromEntries(faiths.map(f => [f.id, f.name])) }, w.faith ?? "")).replace(/<\/div>$/, `<button type="button" data-amg-faithful hidden></button></div>`)}
    ${rowOf("form", "Its form", `${list("form")}<span data-amg-plain="form"></span>`)}
    ${rowOf("beside", "It stands by", list("beside"))}
    ${rowOf("serves", "It serves", list("serves"))}
    ${rowOf("beneath", "Beneath it", list("beneath"))}
    ${rowOf("cryptState", "The crypt's state", list("cryptState"))}
    ${rowOf("gate", "Gate", fill("gate", GATES, w.gate ?? "shut"))}
    ${rowOf("fire", "Fire", fill("fire", FIRES, w.fire ?? "lit"))}
    ${rowOf("back", "At its back", fill("back", BACKS, w.back ?? "none"))}
    ${rowOf("watch", "Watch", fill("watch", WATCHES, w.watch ?? "none"))}
    ${tickRow("woods", "In a wood")}
    ${rowOf("household", "Household", fill("household", HOUSEHOLDS, w.household ?? "small"))}
    ${rowOf("grows", "What it grows or keeps", fill("grows", GROWS, w.grows ?? "mixed"))}
    ${rowOf("floors", "Floors", `<select name="upper" id="amg-floors"></select><span data-amg-plain="upper"></span>${tick("cellar", "A cellar").replace("<label>", `<label data-amg-cellar>`)}<span data-amg-plain="cellar"></span>`)}
    <h3 class="amg-sec" data-amg-where>Where it stands</h3>
    ${rowOf("settlement", "Settlement", fill("settlement", { "": "Wherever such a building is usual", ...SETTLEMENTS }, w.settlement ?? "")).replace(/<\/div>$/, `<button type="button" data-amg-instead hidden></button></div>`)}
    ${tickRow("road", "On a busy through road")}
    ${rowOf("country", "The country round it", fill("country", COUNTRIES, w.country ?? "farmland"))}
    ${rowOf("stand", "Place", fill("stand", STANDS, w.stand ?? "none"))}
    ${rowOf("seed", "Layout number", `<input type="number" name="seed" id="amg-seed" value="${esc(w.seed)}" min="1" step="1">`)}
    <h3 class="amg-sec">Painting</h3>
    ${rowOf("painter", "Painter", `${list("painter")}<span data-amg-dot></span>`)}
    ${tickRow("onepicture", "Paint each floor as one picture", "Keeps the yard and its buildings in one style. Unticked paints building by building.")}
    ${tickRow("fresh", "Paint fresh, don't reuse stored paintings")}`;
}

/** What the person last left the window at (this browser), kept only from their own drags. */
export function windowSettings() { game.settings.register(ID, "windowPlace", { scope: "client", config: false, type: Object, default: {} }); }
function settle(app) {
  app.setPosition();   /* on its first drawing it has neither its width nor a place yet; and its own size, not its rectangle, which is still growing */
  const kept = game.settings.get(ID, "windowPlace"), page = document.documentElement, others = [...foundry.applications.instances.values(), ...Object.values(ui.windows ?? {})].filter(a => a !== app && a.rendered && Number.isFinite(a.position?.left) && Number.isFinite(a.position?.top)).map(a => a.position);
  app.setPosition(freeSpot(Number.isFinite(kept?.left) && Number.isFinite(kept?.top) ? kept : app.position, others, { size: { width: app.element.offsetWidth, height: app.element.offsetHeight }, view: { width: page.clientWidth, height: page.clientHeight } }));
  app.element.querySelector(".window-header")?.addEventListener("pointerdown", () => { const was = { ...app.position };
    document.addEventListener("pointerup", () => setTimeout(() => { const { left, top } = app.position; if (app.rendered && (left !== was.left || top !== was.top)) game.settings.set(ID, "windowPlace", { left, top }).catch(e => console.warn(`${ID} | the window's place`, e)); }), { once: true, capture: true }); });
}

let opening = false, shown = null, unhook = null;
/** Opens the build window on `last` (what it held the last time) and waits for Build: what the form holds, with `kept`, every pick made in it
    (a hidden question's too), or null when it was closed or is open already (it comes to the front). `fixed` the fixed test buildings,
    `faiths` the world's, `sheet` Survey Sheet's API or null. */
export async function askBuild(last, { fixed = {}, faiths = [], sheet = null } = {}) {
  if (opening) { shown?.bringToFront?.(); return null; }
  opening = true;
  const w = { ...last, fresh: false, faith: faiths.some(f => f.id === last.faith) ? last.faith : "" }; let wired = false;
  try {
    addStyle();
    const data = await foundry.applications.api.DialogV2.input({ window: { title: "Map Generator: new place", icon: "fa-solid fa-house-chimney" }, classes: ["amg-build"], position: { width: 520 }, content: markup(w, fixed, faiths),
      ok: { label: "Build", icon: "fa-solid fa-check" }, rejectClose: false,
      render: (event, app) => { if (wired) return; wired = true; shown = app;
        /* half drawn, it would build something other than it shows: closed, and said (review 1) */
        try { wire(app, w, { fixed, sheet, faiths }); } catch (e) { console.error(e); ui.notifications.error(`The build window couldn't be drawn: ${e.message}`); return void app.close(); }
        try { settle(app); } catch (e) { console.warn(`${ID} | the window's place`, e); } } });
    return data ? { ...data, kept: wired ? w : null } : null;
  } finally { unhook?.(); opening = false; shown = unhook = null; }
}

const tip = (el, text) => { if (text) el.dataset.tooltip = text; else delete el.dataset.tooltip; };
const FIELDS = { beside: "what the shrine stands by", serves: "whom the chapel serves", beneath: "what lies beneath it", cryptState: "the crypt's state", means: "the owner's means", upper: "upper floors", household: "the household", grows: "what the farm grows or keeps", entrance: "the way in", gate: "the gate", settlement: "the settlement", country: "the country round it", road: "the road", cellar: "the cellar", fire: "the fire", back: "what is at its back", watch: "the watch", woods: "whether it is in a wood" };
const seedOf = text => Math.max(1, Math.round(Number(text) || 1));
const costs = new Map();   /* costKey -> paintCount: a castle takes about a second to lay out */
function wire(app, w, { fixed, sheet, faiths }) {
  const el = app.element, q = s => el.querySelector(s), get = n => q(`[name="${n}"]`), ask = q("[data-amg-ask]");
  const words = get("words"), fill = q("[data-amg-describe]"), said = q("[data-amg-said]"), ok = q('.form-footer [data-action="ok"]'), bar = document.createElement("div");
  words.placeholder = EXAMPLE; words.maxLength = TEXT_MAX;   /* DialogV2 takes both off */
  bar.className = "amg-bar"; bar.setAttribute("role", "status"); const goes = document.createElement("span"); goes.textContent = "New scene in Angel's Map Generator"; goes.dataset.tooltip = "In the Scenes sidebar's folder of that name"; bar.append(goes); const cost = document.createElement("b"); bar.append(cost); q(".form-footer").prepend(bar);
  let reading = false, timer = null, F, size, stats;
  const context = () => { size = game.settings.get(ID, "paintSize"); stats = game.settings.get(ID, "paintStats"); const here = canvas?.scene; let onSheet = false, party = false;
    if (sheet) { try { onSheet = !!(here && sheet.worldPoint(here, { x: 0, y: 0 })); } catch { /* not one */ } try { party = !!sheet.partyPoint(); } catch { /* nowhere */ } }
    return { size, price: estimate({ checked: 0, plain: 0, flights: 0, most: 0 }, stats, size).price, draft: draftSeenNow(), sheet: !!sheet, onSheet, party, faiths }; };
  /* Build is greyed, with why, while it couldn't work, or would spend money not yet named */
  const lock = why => { ok.disabled = !!why; tip(ok, why); };
  const sayCost = v => {
    const why = Object.values(F.blocks)[0] ?? ""; lock(why);
    clearTimeout(timer);
    const paid = v.painter === "paid"; if (!paid) { cost.textContent = "No cost"; return; }
    const key = costKey(v), tell = () => { const c = costs.get(key); cost.textContent = !c ? `This layout doesn't work${F.show.seed ? ": change the number" : ""}` : costWords(estimate(c, stats, size)).replace(/^a/, "A"); lock(why || (c ? "" : "This layout doesn't work")); };
    if (costs.has(key)) return tell();
    cost.textContent = "Working out the cost..."; lock(why || cost.textContent);
    timer = setTimeout(() => { try { costs.set(key, paintCount(isFixed(v.kind) ? fixed[v.kind.slice(6)].make(v.seed) : placeFromBrief({ ...briefOf(v, faiths), frames: !v.onepicture }))); } catch (e) { costs.set(key, null); console.warn(`${ID} | the cost of`, v, e); } if (app.rendered) tell(); }, 250);
  };
  const canAsk = () => { const none = !words.value.trim(); fill.disabled = reading || none; ask.textContent = none ? "Type a description first. Costs about a cent." : "Costs about a cent. Check the form afterwards."; };
  const refresh = () => {
    F = formFor(w, context());
    for (const [name, rows] of Object.entries(F.options)) { const s = get(name), sig = JSON.stringify(rows); if (s.dataset.sig !== sig) { s.dataset.sig = sig; s.replaceChildren(...rows.map(([v, l, off]) => Object.assign(document.createElement("option"), { value: v, textContent: l, disabled: off }))); } }
    for (const [name, v] of Object.entries(F.values)) { const c = get(name); if (!c || name === "words" || name === "seed") continue; if (c.type === "checkbox") c.checked = !!v; else c.value = String(v); }
    for (const [name, on] of Object.entries(F.show)) q(`[data-amg-row="${name}"]`).hidden = !on;
    for (const [name, off] of Object.entries(F.locked)) get(name).disabled = off;
    for (const [name, text] of Object.entries(F.hints)) q(`[data-amg-hint="${name}"]`).textContent = text;
    for (const [name, words] of Object.entries(F.labels)) q(`[data-amg-row="${name}"] > label`).textContent = words;
    for (const [k, at] of [["instead", "[data-amg-instead]"], ["faith", "[data-amg-faithful]"]]) { const other = q(at); other.hidden = !F.offers[k]; other.textContent = F.offers[k]?.words ?? ""; }
    q('[data-amg-hint="stand"]').classList.toggle("amg-bad", !!F.blocks.stand); q("[data-amg-where]").hidden = !F.show.settlement && !F.show.stand;
    get("upper").hidden = F.plain.upper != null; get("form").hidden = F.plain.form != null; q("[data-amg-cellar]").hidden = !F.plain.canCellar;
    for (const k of ["upper", "cellar", "form"]) { const s = q(`[data-amg-plain="${k}"]`); s.textContent = F.plain[k] ?? ""; s.hidden = !F.plain[k]; }
    const dot = q("[data-amg-dot]"); dot.hidden = !F.dot; dot.replaceChildren(); if (F.dot) { const i = document.createElement("i"); i.className = `amg-dot${F.dot.ready ? " amg-ready" : ""}`; dot.append(i, F.dot.words); }
    ok.querySelector("span").textContent = F.bright ? "Build and paint" : "Build";
    canAsk();
    sayCost(F.values);
    app.setPosition();   /* its height follows its questions: kept on the screen */
  };
  el.addEventListener("change", ev => { const c = ev.target, n = c.name; if (!n || n === "words") return; w[n] = c.type === "checkbox" ? c.checked : n === "seed" ? seedOf(c.value) : n === "upper" ? (c.value === "" ? "" : Number(c.value)) : c.value; if (n === "seed") c.value = w.seed; if (!reading) said.textContent = ""; refresh(); });
  /* the usual kind in place of an unusual one: the form changes as if it was picked, and the eye is taken to what changed */
  for (const [k, at] of [["instead", "[data-amg-instead]"], ["faith", "[data-amg-faithful]"]]) q(at).addEventListener("click", () => { const to = F.offers[k]; if (!to) return; w.kind = to.kind; said.textContent = ""; refresh(); get("kind").focus(); });
  /* a number counts as it is typed, or a refused layout would stay refused until the field is left */
  get("seed").addEventListener("input", ev => { w.seed = seedOf(ev.target.value); refresh(); });
  words.addEventListener("input", () => { w.words = words.value; canAsk(); });
  /* Enter in a field would press Build, which may spend money: only the button builds */
  el.addEventListener("keydown", ev => { if (ev.key === "Enter" && ev.target.matches("input, select")) ev.preventDefault(); });
  fill.addEventListener("click", async () => {
    if (reading) return;
    const label = fill.querySelector("span"), was = label.textContent, say = (text, bad = false) => { said.textContent = text; said.classList.toggle("amg-bad", bad); if (app.rendered) app.setPosition(); };
    reading = true; fill.disabled = true; label.textContent = "Reading..."; say("");
    try {
      const r = await describe(words.value, faiths);
      if (!app.rendered) return;
      if (r.error) return say(r.error, true);
      Object.assign(w, r.values); refresh(); say(filledWords(r, F.values, faiths));
    } catch (e) { say(`The reading failed: ${e.message}`, true); }
    finally { reading = false; label.textContent = was; if (app.rendered) refresh(); }
  });
  /* what the window says of the PC's painter and of the open scene follows them while it stands open */
  const again = () => { if (app.rendered) refresh(); }, setting = s => { if (["draftSeen", "paintSize", "paintStats"].some(k => s.key === `${ID}.${k}`)) again(); }, token = () => { if (w.stand === "party" && context().party === !!F?.blocks.stand) again(); };   /* only when it changes what is said: tokens move all the time */
  const on = Object.entries({ updateSetting: setting, createSetting: setting, canvasReady: again, createToken: token, updateToken: token, deleteToken: token }).map(([k, f]) => [k, Hooks.on(k, f)]);
  unhook = () => { clearTimeout(timer); for (const [k, id] of on) Hooks.off(k, id); };
  refresh();
  /* the form's body holds the keyboard at first (arrows scroll it), not the button, which would answer the next Enter: Foundry focuses the
     first `autofocus` of a window after its render hooks, and DialogV2 puts it on the button (seen live, 0.12.1) */
  const body = q(".dialog-content"); ok.removeAttribute("autofocus"); body.tabIndex = -1; body.setAttribute("autofocus", ""); body.focus();
}

/** What a reading filled in, as the form now shows it, with what it couldn't read and what the words asked that the form can't do. */
export function filledWords(r, v, faiths = []) {
  const R = r.values, K = KINDS[v.kind], own = K?.castle || K?.keep || K?.field || K?.post, parts = [short(K?.label ?? ""), K?.post ? "" : SIZES[v.size], K?.post ? "" : K?.field ? SHELTERS[v.means].toLowerCase() : MEANS[v.means]?.label, K?.post ? POST_STATES[v.condition].toLowerCase() : K?.field ? STATES[v.condition].toLowerCase() : statesOf(v.kind)?.[v.condition] ?? condWords(CONDITIONS[v.condition]), R.fire ? `the fire: ${FIRES[R.fire].toLowerCase()}` : "", R.back ? BACKS[R.back].toLowerCase() : "", R.watch ? WATCHES[R.watch].toLowerCase() : "", K?.field ? (v.woods ? "in a wood" : "on open ground") : "", R.entrance ? ENTRANCES[R.entrance] : "", R.faith ? `faith: ${faiths.find(f => f.id === R.faith)?.name ?? ""}` : "", v.kind === "shrine" ? faiths.find(f => f.id === v.faith)?.shrines.find(s => s.id === v.form)?.label ?? (R.beside && R.beside !== "none" ? `stands by ${BY[R.beside].toLowerCase()}` : "") : "", R.serves ? `serves ${FOR[R.serves].toLowerCase()}` : "", v.beneath ? `a crypt beneath it, ${v.cryptState}` : "", R.power ? `${R.power} power` : "", R.gate ? `the gate: ${GATES[R.gate].toLowerCase()}` : "",
    R.settlement ? SETTLEMENTS[R.settlement].toLowerCase() : "", R.road ? "on a busy through road" : "", R.country && !own && !(K?.crypt && v.entrance === "none") && v.stand === "none" ? COUNTRIES[R.country].replace(/ \(.*\)$/, "").toLowerCase() : "", R.household && HOMES.has(v.kind) ? HOUSEHOLDS[R.household].toLowerCase() : "", R.grows ? `grows or keeps: ${GROWS[R.grows].toLowerCase()}` : "", K?.field ? "" : own ? "its own floors" : K?.ground ? "" : v.upper === "" ? "floors by the household" : ["no upper floor", "one upper floor", "two upper floors"][v.upper], own || K?.ground ? "" : v.cellar ? "a cellar" : "no cellar"].filter(Boolean);
  return [`Filled in: ${parts.join(", ")}.`, r.unread.length ? `Not read, so left as it was: ${r.unread.map(f => FIELDS[f] ?? `the ${f}`).join(", ")}.` : "", r.notes ?? ""].filter(Boolean).join(" ");
}
