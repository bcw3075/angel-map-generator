/* PT-1 (the AI painters study, proposed test 5): the pieces of the nine benchmark photographs that are smaller than a painter can be trusted to
   recognise, at the size each painter works at.
     node tools/review/small.mjs [--least=64]
   A piece's size is the shorter side of its drawing, in the painting's pixels: the photograph's squares fill the picture the painter makes, so a
   square is the picture's long side over the photograph's. The sizes: Google at 1K and 2K (the makers' table for each ratio, read off our stored
   paintings) and the Draft painter at about one megapixel (its own work size, draft.md). A flight's sheet is left out: it is a close-up. */
import { CASES, benchPlace, resolveCase } from "../../scripts/bench.mjs";
import { framesOf, framed, yardOnly } from "../../scripts/frame.mjs";
import { forPainter, padTo } from "../../scripts/place.mjs";

const least = Number((process.argv.find(a => a.startsWith("--least=")) ?? "").split("=")[1]) || 64;
/** Pixels a square in a picture of `mp` megapixels (1024 by 1024 is one), its shape the padded photograph's. */
const scale = (pad, mp) => Math.sqrt((mp * 1024 * 1024) / (pad.cols * pad.rows));
const PAINTERS = [["Google 1K", 1], ["Google 2K", 4], ["Draft", 1]];
for (const c of CASES) {
  const place = benchPlace(c.brief), r = resolveCase(place, c);
  if (r.flight) continue;
  const f = place.floors.find(x => x.id === r.floor), Rs = framesOf(place, f);
  const v = r.only === "surround" ? { place, floor: yardOnly(f, place.site ? Rs : Rs[0]) } : r.fi != null ? framed(place, forPainter(f), Rs[r.fi]) : { place, floor: forPainter(f) };
  const pad = padTo(v.place), pieces = v.floor.pieces.filter(p => !p.on);
  console.log(`\n${c.id}: ${pad.cols} by ${pad.rows} squares, ${pieces.length} pieces standing or hung`);
  for (const [name, mp] of PAINTERS) {
    const px = scale(pad, mp), small = pieces.map(p => [Math.round(Math.min(p.w, p.h) * px), Math.round(Math.max(p.w, p.h) * px), p.kind]).filter(([a]) => a < least).sort((a, b) => a[0] - b[0]);
    const by = {}; for (const [a, b, k] of small) (by[k] ??= []).push(`${a}x${b}`);
    console.log(`  ${name} (${Math.round(px)} pixels a square): ${small.length} under ${least}${small.length ? ": " + Object.entries(by).map(([k, s]) => `${k} ${[...new Set(s)].join(", ")}`).join("; ") : ""}`);
  }
}
