/* The unit tests lay out the same few thousand places again and again, and that was nearly all of the suite's time (0.13.0: 0.93 of it). A place is
   a pure function of its brief and of the code in scripts/, so each is laid out once and read back: a fresh copy every time, so no test sees
   what another did to it. Kept in the system's temporary folder under the hash of every script (and of Node's version): a change to any script
   starts afresh, a run with none (the gate's second, after the live checks) reads them all. A place asked for twice in one test is laid out
   afresh the second time, so "the same brief gives the same place" is still proved on the real code. NOCACHE=1 turns it off. No packages. */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, renameSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { deserialize, serialize } from "node:v8";
import { placeFromBrief as lay } from "../../scripts/brief.mjs";

const PRE = "amg-places-", dir = new URL("../../scripts/", import.meta.url), h = createHash("sha256").update(process.version);
for (const f of readdirSync(dir).filter(f => f.endsWith(".mjs")).sort()) h.update(f).update(readFileSync(new URL(f, dir)));
const mine = PRE + h.digest("hex").slice(0, 24), home = join(tmpdir(), mine), OFF = !!process.env.NOCACHE;
if (!OFF) { mkdirSync(home, { recursive: true }); for (const d of readdirSync(tmpdir())) if (d.startsWith(PRE) && d !== mine) { try { rmSync(join(tmpdir(), d), { recursive: true, force: true }); } catch { /* another run still writes there: the next one clears it */ } } }

let asked = new Set();
/** Called as each test starts. */
export const newTest = () => { asked = new Set(); };
export function placeFromBrief(brief, opts) {
  const plain = brief && typeof brief === "object" && Object.values(brief).every(v => v == null || ["string", "number", "boolean"].includes(typeof v));
  if (OFF || opts !== undefined || !plain) return lay(brief, opts);
  const key = createHash("sha256").update(serialize(Object.entries(brief))).digest("hex"), file = join(home, key);
  if (asked.has(key)) return lay(brief);
  asked.add(key);
  try { return deserialize(readFileSync(file)); } catch { /* not laid out yet */ }
  const place = lay(brief), tmp = `${file}.${process.pid}`;
  try { writeFileSync(tmp, serialize(place)); renameSync(tmp, file); } catch { /* no room: laid out again next time */ }
  return place;
}
