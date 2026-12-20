/* Castles part 3, run 4 (review R4-5): what each frame would ask the painter, as a short hash a frame, so two commits can be diffed to see
   which stored paintings a change throws away. Usage:

     node tools/review/keydiff.mjs '<brief JSON>' [repo root]

   e.g. node tools/review/keydiff.mjs '{"kind":"castle","size":"medium","means":"comfortable","condition":"kept","seed":1}'

   Prints one line a level and a frame (and the ground's surround): `<level> <frame> <hash>`. The store's key (scripts/store.mjs `keyOf`)
   is made from the photograph's bytes, the prompt, the look, the aspect, the size, the attempt, the sample, paid or practice and the
   painter's model. This hashes the same inputs, except that the photograph's bytes are stood in for by what is photographed (the place
   seen through the frame, as `framed` gives it and `forPainter` shows it: the photograph is drawn from it alone) and the size, attempt,
   sample, mode and model are left out (the same on both commits). `repo root` (default this repo) lets an older checkout's own code
   answer, e.g. a git worktree of a test build. */
import { createHash } from "node:crypto";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [briefArg, rootArg] = process.argv.slice(2);
if (!briefArg) { console.log("usage: node tools/review/keydiff.mjs '<brief JSON>' [repo root]"); process.exit(2); }
const root = resolve(rootArg ?? new URL("../..", import.meta.url).pathname), at = f => import(pathToFileURL(`${root}/scripts/${f}`).href);
const [{ placeFromBrief }, { framesOf, framed, yardOnly }, { askWords }, { forPainter, aspectOf }] = await Promise.all([at("brief.mjs"), at("frame.mjs"), at("writer.mjs"), at("place.mjs")]);
const h = v => createHash("sha256").update(JSON.stringify(v)).digest("hex").slice(0, 10);
const nameOf = R => `${R.bld ?? "frame"}${R.roof ? " roof" : ""}${R.set ? ` (set ${R.set})` : ""}`;
const place = placeFromBrief(JSON.parse(briefArg));
for (const f of place.floors) {
  const Rs = framesOf(place, f); if (!Rs.length) continue;
  const g = yardOnly(f, place.site ? Rs : Rs[0]), gw = askWords(place, f.id, { R: Rs[0], Rs, part: "surround" });
  console.log(`${f.id} ground ${h([g, gw.prompt, gw.look ?? ""])}`);
  for (const R of Rs) {
    const v = framed(place, f, R), w = askWords(place, f.id, { R, Rs });
    console.log(`${f.id} ${nameOf(R)} ${h([v.place.cols, v.place.rows, forPainter(v.floor), w.prompt, w.look ?? "", aspectOf ? aspectOf(v.place) : ""])}`);
  }
}
