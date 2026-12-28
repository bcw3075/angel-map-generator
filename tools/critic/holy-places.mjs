/* The critic's checks of holy places and the dead (0.22.0, C55 to C58): graves in order, the dead fenced, the right holy place, a shrine with its focus.
   Each gives hits as real-places.mjs does: { value, keys, said }. */

const E = 0.05, boxGap = (a, b) => Math.hypot(Math.max(0, a.x - b.x - b.w, b.x - a.x - a.w), Math.max(0, a.y - b.y - b.h, b.y - a.y - a.h)), GRAVES = ["grave", "oldgrave", "opengrave"], FLAT = new Set(["thrown", "oldgrave", "offerings", "rill", "gateleaf"]);
const over = (a, b) => a.x < b.x + b.w - E && b.x < a.x + a.w - E && a.y < b.y + b.h - E && b.y < a.y + a.h - E;
const hit = (value, said) => ({ value, keys: ["holy"], said }), gravesOf = f => f.pieces.filter(q => GRAVES.includes(q.kind));

/** C55: graves in order: all one way round, each with a clear square along one long side; none on a path, at a tree's trunk or before a gap. */
export function gravesInOrder(place, P = { before: 1.5 }) {
  const out = [];
  for (const f of place.floors) { const gs = gravesOf(f); if (!gs.length) continue;
    const ways = new Set(gs.map(q => `${q.h > q.w ? "long" : "wide"}/${q.face ?? "s"}`)); if (ways.size > 1) out.push(hit(ways.size, `graves lie ${ways.size} ways round`));
    const stand = f.pieces.filter(q => !FLAT.has(q.kind) && !q.on);
    for (const q of gs) { const lane = dx => ({ x: q.x + dx, y: q.y, w: 0.9, h: q.h });
      if ([-0.95, q.w + 0.05].every(dx => stand.some(s => s !== q && !(s.kind === "tree") && over(s, lane(dx))))) out.push(hit(0, `${q.id} has no clear square along it`));
      for (const w of place.yard?.paths ?? []) if (over(q, w)) out.push(hit(0, `${q.id} lies on a path`));
      for (const s of f.pieces.filter(s => s.kind === "tree")) { const t = s.trunk ?? 1; if (over(q, { x: s.x + s.w / 2 - t / 4, y: s.y + s.h / 2 - t / 4, w: t / 2, h: t / 2 })) out.push(hit(0, `${q.id} lies at a tree's trunk`)); }
      for (const g of place.gaps ?? []) if (!g.fallen && over(q, g.stile ? { ...g, x: g.x - P.before, w: g.w + 2 * P.before } : { ...g, y: g.y - P.before, h: g.h + 2 * P.before })) out.push(hit(0, `${q.id} lies within ${P.before} before a gap in the bound`)); } }
  return out;
}

/** C56: a burial ground's bound closes round its dead but for a gate, a stile and what has fallen, a path through each made gap. */
export function deadFenced(place, P = { from: 6, gaps: 4 }) {
  if (!place.ground) return []; const f = place.floors[0], gs = gravesOf(f), gaps = place.gaps ?? [], out = []; if (gs.length < P.from) return [];
  const bound = f.pieces.filter(q => ["hedge", "lowwall", "yardwall", "fence", "gatepost"].includes(q.kind)), shut = new Set(), key = (x, y) => `${x},${y}`;
  for (let x = 0; x < place.cols; x++) for (let y = 0; y < place.rows; y++) if (bound.some(b => over(b, { x: x + 0.3, y: y + 0.3, w: 0.4, h: 0.4 })) || gaps.some(g => over(g, { x, y, w: 1, h: 1 }))) shut.add(key(x, y));
  const seen = new Set(["0,0"]), todo = [[0, 0]]; while (todo.length) { const [x, y] = todo.pop(); for (const [a, b] of [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]) if (a >= 0 && b >= 0 && a < place.cols && b < place.rows && !seen.has(key(a, b)) && !shut.has(key(a, b))) { seen.add(key(a, b)); todo.push([a, b]); } }
  const loose = gs.filter(q => seen.has(key(Math.floor(q.x + q.w / 2), Math.floor(q.y + q.h / 2)))); if (loose.length) out.push(hit(loose.length, `${loose.length} graves lie outside the bound, or it doesn't close`));
  if (gaps.length < 1 || gaps.length > P.gaps) out.push(hit(gaps.length, `the bound has ${gaps.length} gaps (1 to ${P.gaps})`));
  for (const g of gaps) if (!g.fallen && !(place.yard?.paths ?? []).some(w => over(w, g))) out.push(hit(0, `no path runs through the gap at ${g.x},${g.y}`));
  return out;
}

/** C57: the right holy place: where nobody sleeps, no hearth, well or privy of its own; where the one keeper or priest does, all three. */
export function rightHolyPlace(place) {
  if (!["shrine", "chapel", "burial"].includes(place.brief?.kind) || !place.lived) return [];
  const all = place.floors.flatMap(f => f.pieces), beds = all.filter(q => /\bbed\b|\bcot\b/.test(`${q.kind} ${q.label ?? ""}`) && !/bedside|foot of/.test(q.label ?? "")).length, has = { hearth: all.some(q => ["hearth", "stove"].includes(q.kind)), well: all.some(q => q.kind === "well"), privy: all.some(q => q.kind === "privy") };
  const out = []; if (beds > 1) out.push(hit(beds, `${beds} beds in a ${place.brief.kind}`));
  for (const [k, v] of Object.entries(has)) if (v !== beds > 0 && !(k === "well" && place.form?.beside === "well")) out.push(hit(beds, beds ? `a keeper sleeps here with no ${k}` : `nobody sleeps here, yet there is a ${k}`));
  return out;
}

/** C58: a shrine has one holy thing with one token on it, a path that arrives at the clear trodden ground before it, and what it stands beside. */
export function shrineFocus(place, P = { near: 3 }) {
  if (place.brief?.kind !== "shrine" || place.ruin) return []; const f = place.floors[0], out = [], focus = f.pieces.filter(q => q.focus), tokens = f.pieces.filter(q => q.kind === "token"), a = place.apron, paths = place.yard?.paths ?? [];
  if (focus.length !== 1) return [hit(focus.length, `${focus.length} holy things (one)`)];
  if (tokens.length !== 1 || boxGap(tokens[0], focus[0]) > 0.6) out.push(hit(tokens.length, tokens.length === 1 ? "its token stands away from the holy thing" : `${tokens.length} tokens (one)`));
  if (!a || !paths.some(w => boxGap(w, a) < E)) out.push(hit(0, "no path comes to the ground before it"));
  if (a) for (const q of f.pieces.filter(q => !FLAT.has(q.kind) && !q.on && !q.walk && over(q, a))) out.push(hit(0, `${q.id} stands on the ground before it`));
  const by = place.form?.beside ?? "none", beside = { path: paths.filter(w => w.w >= place.cols), gate: place.gaps ?? [], well: f.pieces.filter(q => q.kind === "well"), spring: f.pieces.filter(q => q.kind === "spring"), graves: f.pieces.filter(q => q.kind === "grave") }[by];
  if (beside && !(beside.length && Math.min(...beside.flatMap(q => [focus[0], ...(a ? [a] : [])].map(z => boxGap(q, z)))) <= P.near)) out.push(hit(0, `nothing of the ${by} it stands beside is near it`));
  return out;
}
