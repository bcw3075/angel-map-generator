/* The world's Faith list (0.8.0; 0.22.0: its shrines, its graves and what its people don't build). The list lives in a world setting (main.mjs) and
   never in this repo, so everything read from it is cut and checked here, once: `faithOf` turns one raw entry into a whole one, and an entry of the
   first shape, { id, name, look }, still works. What a GM picks is copied onto the brief (`faithFields`), so a stored place is built the same way
   again whatever becomes of the list. Pure, no Foundry globals.
   One entry: { id, name, look, chapelLook, keeps: { shrine, chapel, temple }, notes: { shrine, chapel, temple }, shrines: [form], burial }.
   A form: { id, label, body, beside, token, offerings, look, light, extras }. `burial`: { marker, look, light, extras }.
   A light: false (never a flame), or { color, bright, dim, always, words } in feet. An extra: { kind, label, w, h, at }. */
import { KINDS } from "./catalog.mjs";

/** What a shrine's holy thing is: a standing stone or post, a niche in a length of wall, a roof on posts, a small room. */
export const BODIES = ["marker", "recess", "shelter", "room"];
/** What it stands beside. */
export const BESIDES = ["none", "path", "well", "spring", "gate", "graves"];
export const HOLY_KINDS = ["shrine", "chapel", "temple"];
const AT = ["front", "side", "back"], MOST_FORMS = 4, MOST_EXTRAS = 3;

/** What a faith may leave at a shrine or among its graves: things that stand on open ground by themselves. */
export const EXTRA_KINDS = ["altar", "barrel", "basket", "bench", "bier", "boulder", "brazier", "bucket", "chest", "crate", "flowers", "font", "lectern", "log", "marker", "pillar", "plinth", "sack", "seat", "statue", "stepstump", "stool", "tablebench", "urn", "woodpile"].filter(k => [undefined, "front"].includes(KINDS[k]?.use));

const text = (v, most) => (typeof v === "string" || typeof v === "number" ? String(v).trim().slice(0, most) : "");
const between = (v, lo, hi, dflt) => (["string", "number"].includes(typeof v) && v !== "" && Number.isFinite(Number(v)) ? Math.min(hi, Math.max(lo, Number(v))) : dflt);
const isObject = v => !!v && typeof v === "object" && !Array.isArray(v);

/** A form's own light: false for never any flame, null for the plain one. */
export function lightOf(raw) {
  if (raw === false) return false; if (!isObject(raw)) return null;
  const bright = between(raw.bright, 0, 10, 0);
  return { color: typeof raw.color === "string" && /^#[0-9a-f]{6}$/i.test(raw.color) ? raw.color : "#ffcf8f", bright, dim: Math.max(bright, between(raw.dim, 5, 20, 10)), always: raw.always === true, words: text(raw.words, 80) };
}
const extrasOf = (raw, light) => (Array.isArray(raw) ? raw : []).filter(e => isObject(e) && EXTRA_KINDS.includes(e.kind) && !(light === false && e.kind === "brazier") /* never a flame */ && text(e.label, 80))
  .slice(0, MOST_EXTRAS).map(e => ({ kind: e.kind, label: text(e.label, 80), w: between(e.w, 0.4, 2, 0.8), h: between(e.h, 0.4, 2, 0.8), at: AT.includes(e.at) ? e.at : "side" }));

/** One form of shrine, cut to its limits; null when it isn't one. A body or a neighbour this version doesn't know is left to the size and the plain one. */
export function formOf(raw, i = 0) {
  if (!isObject(raw)) return null;
  return { id: text(raw.id, 24) || String(i + 1), label: text(raw.label, 60) || "A plain shrine", ...(BODIES.includes(raw.body) ? { body: raw.body } : {}), beside: BESIDES.includes(raw.beside) ? raw.beside : "none",
    token: text(raw.token, 80), offerings: text(raw.offerings, 160), look: text(raw.look, 300), light: lightOf(raw.light), extras: extrasOf(raw.extras, raw.light) };
}
/** How a faith marks its graves; null when it says nothing. */
export function burialOf(raw) {
  if (!isObject(raw)) return null;
  return { marker: text(raw.marker, 100), look: text(raw.look, 300), light: lightOf(raw.light), extras: extrasOf(raw.extras, raw.light) };
}
/** One entry of the list, whole and cut; null without an id (letters, figures and hyphens) and a name. */
export function faithOf(raw) {
  if (!isObject(raw)) return null;
  const id = text(raw.id, 40), name = text(raw.name, 80); if (!/^[a-z0-9-]+$/i.test(id) || !name) return null;
  const look = text(raw.look, 600), each = f => Object.fromEntries(HOLY_KINDS.map(k => [k, f(k)]));
  const forms = (Array.isArray(raw.shrines) ? raw.shrines : []).map(formOf).filter(Boolean).slice(0, MOST_FORMS);
  return { id, name, look, chapelLook: text(raw.chapelLook, 400) || look, keeps: each(k => raw.keeps?.[k] !== false), notes: each(k => text(raw.notes?.[k], 200)), shrines: forms, burial: burialOf(raw.burial) };
}
/** The whole list, bad entries dropped, the first of two with one id kept. */
export const faithsOf = list => { const seen = new Set(); return (Array.isArray(list) ? list : []).map(faithOf).filter(f => f && !seen.has(f.id) && seen.add(f.id)); };

/** The form a brief asks for: by its id, else the one that stands beside what was asked, else the faith's first, else null (the plain shrine). */
export const pickForm = (faith, id, beside) => faith?.shrines.find(s => s.id === id) ?? (BESIDES.includes(beside) && beside !== "none" ? faith?.shrines.find(s => s.beside === beside) : null) ?? faith?.shrines[0] ?? null;
/** What of a faith goes on a brief for this kind of place. */
export function faithFields(faith, kind, { form, beside } = {}) {
  if (!faith) return {};
  const out = { faith: faith.id, faithName: faith.name, faithLook: kind === "chapel" ? faith.chapelLook : faith.look };
  if (kind === "shrine") { const f = pickForm(faith, form, beside); out.shrine = f; out.faithLook = f?.look ?? ""; }
  if (kind === "burial") { out.faithBurial = faith.burial; out.faithLook = faith.burial?.look ?? ""; }
  return out;
}
