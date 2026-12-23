/* A rule that waits (0.12.0): a check is written before the releases that will satisfy it. Its rule says `fail`, with `waits: { <class>: "RP-n" }`:
   until RP-n is out, that class's hits are counted warnings under a baseline of their own (`<rule>/<class>`); after it they fail. `releases` in
   rules.json holds each RP-n's title and, once known, its version. A unit test (sr-9) fails when a wait outlives its release. */
import { readFileSync, readdirSync } from "node:fs";

const ROOT = new URL("../../", import.meta.url).pathname;
const parts = v => String(v).split(".").map(Number);
const atLeast = (a, b) => { const [x, y] = [parts(a), parts(b)]; for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0); return true; };

/** Which releases are out (or being built): one whose version the module has reached, or whose title a change record carries. */
export function released(releases, version, titles) {
  return new Set(Object.entries(releases).filter(([, r]) => (r.version && atLeast(version, r.version)) || titles.some(t => t.toLowerCase().includes(r.title.toLowerCase()))).map(([k]) => k));
}
/** The same, read from this repo. */
export function releasedHere(releases) {
  const version = JSON.parse(readFileSync(ROOT + "module.json", "utf8")).version;
  const titles = readdirSync(ROOT + "docs/changes").filter(f => f.endsWith(".md")).map(f => readFileSync(ROOT + "docs/changes/" + f, "utf8").match(/^# (.*)$/m)?.[1] ?? "");
  return released(releases, version, titles);
}
/** Which of a rule's waits a hit falls under, by the keys the hit offers (most particular first), or null where nothing waits for it. */
export const waitOf = (rule, keys) => { const k = keys.find(k => k && rule.waits?.[k]); return k ? { key: k, for: rule.waits[k] } : null; };
/** Every wait whose release is out: [{ rule, key, for }]. */
export const outlived = (rules, out) => rules.flatMap(r => Object.entries(r.waits ?? {}).filter(([, rp]) => out.has(rp)).map(([key, rp]) => ({ rule: r.id, key, for: rp })));
