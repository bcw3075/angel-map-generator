/* The place model: one built place as plain data, in grid squares (5 ft each), with the map's top-left corner at (0, 0).
   Pure logic, no Foundry globals: the unit tests run it in plain Node. Everything Foundry gets (walls, doors, windows,
   lights) and everything the picture shows comes from this model; the painting is never read back. */

export const SCHEMA = 1;
export const SQ_FT = 5;

const r2 = v => Math.round(v * 1000) / 1000;
const key = (x, y) => `${r2(x)},${r2(y)}`;

/* ---------- the fixed test building (release 0.1.0): a village smithy with the smith's home beside it ----------
   20 x 16 squares in all (5:4, an aspect the image model can paint), the building 16 x 12 squares with a two-square yard round it. */
export function testSmithy() {
  const X0 = 2, Y0 = 2, X1 = 18, Y1 = 14, MID = 11, SPLIT = 8;
  const rooms = [
    { id: "smithy", purpose: "smithy", label: "the smithy (workshop)", x: X0, y: Y0, w: MID - X0, h: Y1 - Y0, floor: "earth" },
    { id: "living", purpose: "living", label: "the living room and kitchen", x: MID, y: Y0, w: X1 - MID, h: SPLIT - Y0, floor: "planks" },
    { id: "bedroom", purpose: "bedroom", label: "the bedroom", x: MID, y: SPLIT, w: X1 - MID, h: Y1 - SPLIT, floor: "planks" }
  ];
  /* wall runs on grid lines; openings are cut from them below */
  const walls = [
    { a: [X0, Y0], b: [X1, Y0], kind: "outer" }, { a: [X1, Y0], b: [X1, Y1], kind: "outer" },
    { a: [X1, Y1], b: [X0, Y1], kind: "outer" }, { a: [X0, Y1], b: [X0, Y0], kind: "outer" },
    { a: [MID, Y0], b: [MID, Y1], kind: "inner" }, { a: [MID, SPLIT], b: [X1, SPLIT], kind: "inner" }
  ];
  const openings = [
    { kind: "door", a: [5, Y1], b: [7, Y1], front: true, label: "the smithy's wide double front door" },
    { kind: "door", a: [14, Y0], b: [15, Y0], front: true, label: "the home's front door" },
    { kind: "door", a: [MID, 5], b: [MID, 6], label: "the door from the smithy to the living room" },
    { kind: "door", a: [14, SPLIT], b: [15, SPLIT], label: "the bedroom door" },
    /* windows: one square each, outside walls only, mirrored where the room allows */
    { kind: "window", a: [4, Y0], b: [5, Y0] }, { kind: "window", a: [8, Y0], b: [9, Y0] },
    { kind: "window", a: [3, Y1], b: [4, Y1] }, { kind: "window", a: [8, Y1], b: [9, Y1] },
    { kind: "window", a: [X0, 3], b: [X0, 4] }, { kind: "window", a: [X0, 11], b: [X0, 12] },
    { kind: "window", a: [12, Y0], b: [13, Y0] }, { kind: "window", a: [16, Y0], b: [17, Y0] },
    { kind: "window", a: [X1, 10], b: [X1, 11] },
    { kind: "window", a: [12, Y1], b: [13, Y1] }, { kind: "window", a: [16, Y1], b: [17, Y1] }
  ];
  /* pieces: x, y, w, h in squares (top-left corner), z = height in feet. `keep` pieces are named in the paint prompt. */
  const pieces = [
    { kind: "forge", label: "a brick forge with glowing coals", x: 2.15, y: 6, w: 1.7, h: 3, z: 3.5, color: "#7a3b2a", keep: true, glow: "#ff5a10" },
    { kind: "chimney", label: "the forge chimney (outside)", x: 1.2, y: 6.6, w: 0.95, h: 1.8, z: 16, color: "#6b5a50" },
    { kind: "stump", label: "a tree stump", x: 4.65, y: 7.15, w: 0.9, h: 0.9, z: 2, color: "#6a4a2c", round: true },
    { kind: "anvil", label: "an iron anvil on the stump", x: 4.8, y: 7.35, w: 0.65, h: 0.4, z: 2.9, color: "#2e3033", keep: true },
    { kind: "trough", label: "a quench trough of water", x: 2.3, y: 10, w: 0.8, h: 1.8, z: 2.5, color: "#4a3a28", keep: true, water: true },
    { kind: "coal", label: "a bin of coal", x: 2.25, y: 3.9, w: 1.1, h: 1.1, z: 2, color: "#1c1c1c", keep: true },
    { kind: "bench", label: "a long workbench with tools", x: 6, y: 2.2, w: 3.6, h: 0.9, z: 3, color: "#7b5634", keep: true },
    { kind: "rack", label: "a tall rack of tongs and hammers", x: 10.45, y: 8.6, w: 0.4, h: 3.2, z: 6.5, color: "#5b4129" },
    { kind: "barrel", label: "a barrel", x: 9.7, y: 12.6, w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", round: true },
    { kind: "barrel", label: "a barrel", x: 9.7, y: 11.7, w: 0.8, h: 0.8, z: 3, color: "#6b4a2b", round: true },
    { kind: "hearth", label: "a stone fireplace with a fire", x: 17.2, y: 4, w: 0.75, h: 2, z: 4, color: "#7d776e", keep: true, glow: "#ff8a20" },
    { kind: "chimney", label: "the house chimney (outside)", x: 18.05, y: 4.3, w: 0.9, h: 1.4, z: 18, color: "#6b5a50" },
    { kind: "rug", label: "a rug before the fire", x: 15.3, y: 3.8, w: 1.7, h: 2.4, z: 0.05, color: "#8a3b30" },
    { kind: "table", label: "a wooden table", x: 12.8, y: 4.3, w: 1.9, h: 1.3, z: 2.5, color: "#8a5e38", keep: true },
    { kind: "chair", label: "a chair", x: 13.0, y: 3.65, w: 0.55, h: 0.55, z: 3, color: "#6e4a2c" },
    { kind: "chair", label: "a chair", x: 14.0, y: 3.65, w: 0.55, h: 0.55, z: 3, color: "#6e4a2c" },
    { kind: "chair", label: "a chair", x: 13.0, y: 5.7, w: 0.55, h: 0.55, z: 3, color: "#6e4a2c" },
    { kind: "chair", label: "a chair", x: 14.0, y: 5.7, w: 0.55, h: 0.55, z: 3, color: "#6e4a2c" },
    { kind: "shelves", label: "kitchen shelves with pots", x: 11.15, y: 2.3, w: 0.5, h: 2.2, z: 6, color: "#6a4a2e" },
    { kind: "bed", label: "a bed", x: 15.9, y: 11.6, w: 2, h: 1.3, z: 2, color: "#c9b892", keep: true },
    { kind: "chest", label: "a wooden chest", x: 11.2, y: 9.7, w: 1, h: 0.65, z: 2, color: "#5e3e22" },
    { kind: "wardrobe", label: "a wardrobe", x: 11.15, y: 12.2, w: 0.6, h: 1.5, z: 6.5, color: "#5a3c22" },
    { kind: "woodpile", label: "a stack of firewood (outside)", x: 18.3, y: 8.6, w: 1.0, h: 2.6, z: 3, color: "#7a5a3a" }
  ];
  /* lights: hearth and forge are bigger and redder; lamps about a third of a square off the wall, in mirrored pairs */
  const lights = [
    { kind: "forge", x: 3.3, y: 7.5, bright: 10, dim: 25, color: "#ff6a10" },
    { kind: "hearth", x: 16.9, y: 5, bright: 10, dim: 25, color: "#ff9a20" },
    { kind: "lamp", x: 6.5, y: 2.35, bright: 10, dim: 20, color: "#ffad40" },
    { kind: "lamp", x: 6.5, y: 13.65, bright: 10, dim: 20, color: "#ffad40" },
    { kind: "lamp", x: 10.65, y: 4.5, bright: 10, dim: 20, color: "#ffad40" },
    { kind: "lamp", x: 2.35, y: 13, bright: 10, dim: 20, color: "#ffad40" },
    { kind: "candle", x: 11.7, y: 10, bright: 5, dim: 10, color: "#ffb95d" }
  ];
  const yard = { ground: "grass", paths: [{ x: 5, y: Y1, w: 2, h: 16 - Y1 }, { x: 14, y: 0, w: 1, h: Y0 }] };
  return { schema: SCHEMA, id: "test-smithy", name: "Smithy and home (test building)", kind: "village smithy with the smith's home",
    cols: 20, rows: 16, yard, floors: [{ id: "ground", name: "Ground floor", elev: 0, height: 10, rooms, walls, openings, pieces, lights }] };
}

/* ---------- derived geometry ---------- */
const onSeg = (p, a, b) => {
  const cross = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  if (Math.abs(cross) > 1e-6) return false;
  const t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2);
  return t > -1e-6 && t < 1 + 1e-6;
};
const tOf = (p, a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return Math.hypot(p[0] - a[0], p[1] - a[1]) / L; };

/** The wall an opening sits on, or -1. */
export function wallOf(floor, o) { return floor.walls.findIndex(w => onSeg(o.a, w.a, w.b) && onSeg(o.b, w.a, w.b)); }

/** Every wall run cut into pieces: { a, b, type: "wall" | "door" | "window", kind, wall (its run's index), opening? }, in squares. */
export function segments(floor) {
  const out = [];
  floor.walls.forEach((w, wi) => {
    const cuts = floor.openings.filter(o => wallOf(floor, o) === wi)
      .map(o => { const ta = tOf(o.a, w.a, w.b), tb = tOf(o.b, w.a, w.b); return { t0: Math.min(ta, tb), t1: Math.max(ta, tb), o }; })
      .sort((p, q) => p.t0 - q.t0);
    const at = t => [r2(w.a[0] + (w.b[0] - w.a[0]) * t), r2(w.a[1] + (w.b[1] - w.a[1]) * t)];
    let t = 0;
    for (const c of cuts) {
      if (c.t0 > t + 1e-6) out.push({ a: at(t), b: at(c.t0), type: "wall", kind: w.kind, wall: wi });
      out.push({ a: at(c.t0), b: at(c.t1), type: c.o.kind, kind: w.kind, wall: wi, opening: c.o });
      t = c.t1;
    }
    if (t < 1 - 1e-6) out.push({ a: at(t), b: at(1), type: "wall", kind: w.kind, wall: wi });
  });
  return out;
}

/** Problems with a floor, in plain words (empty when it is sound). Checked before anything is written. */
export function problems(place, floor = place.floors[0]) {
  const bad = [];
  for (const o of floor.openings) if (wallOf(floor, o) < 0) bad.push(`An opening at ${o.a}-${o.b} isn't on any wall.`);
  for (const o of floor.openings) if (o.kind === "window" && floor.walls[wallOf(floor, o)]?.kind !== "outer") bad.push(`A window at ${o.a}-${o.b} is on an inside wall.`);
  /* every room reachable from a front door: walk the squares, crossing only doors */
  const blocked = new Set();   /* edges between squares that a wall or window closes */
  for (const s of segments(floor)) {
    if (s.type === "door") continue;
    const [x0, y0] = s.a, [x1, y1] = s.b;
    if (y0 === y1) for (let x = Math.min(x0, x1); x < Math.max(x0, x1) - 1e-6; x++) blocked.add(`h${Math.floor(x)},${y0}`);
    else for (let y = Math.min(y0, y1); y < Math.max(y0, y1) - 1e-6; y++) blocked.add(`v${x0},${Math.floor(y)}`);
  }
  const fronts = floor.openings.filter(o => o.kind === "door" && o.front);
  if (!fronts.length) bad.push("The floor has no front door.");
  const roomAt = (x, y) => floor.rooms.find(r => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h);
  const seen = new Set(), queue = [];
  /* start outside: every square of the map not in a room is outside, and outside is one open space */
  for (let x = 0; x < place.cols; x++) for (let y = 0; y < place.rows; y++) if (!roomAt(x, y)) { seen.add(key(x, y)); queue.push([x, y]); }
  while (queue.length) {
    const [x, y] = queue.pop();
    for (const [dx, dy, edge] of [[1, 0, `v${x + 1},${y}`], [-1, 0, `v${x},${y}`], [0, 1, `h${x},${y + 1}`], [0, -1, `h${x},${y}`]]) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= place.cols || ny >= place.rows) continue;
      if (blocked.has(edge) || seen.has(key(nx, ny))) continue;
      seen.add(key(nx, ny)); queue.push([nx, ny]);
    }
  }
  for (const r of floor.rooms) if (!seen.has(key(r.x, r.y))) bad.push(`${r.label} can't be reached from outside.`);
  return bad;
}

/* ---------- what Foundry gets ---------- */
/** Foundry wall data for a floor, in scene pixels. `px` = pixels per square, (ox, oy) = the scene's top-left inside its padding.
    `S` = Foundry's constants (CONST), passed in so this stays pure; `scope` = the module's id (the flags' scope), `gen` = the floor's id. */
export function foundryWalls(floor, { px, ox, oy, S, scope, gen }) {
  const P = p => [Math.round(ox + p[0] * px), Math.round(oy + p[1] * px)];
  const E = S.EDGE_SENSE_TYPES, M = S.WALL_MOVEMENT_TYPES, D = S.WALL_DOOR_TYPES, DS = S.WALL_DOOR_STATES;
  return segments(floor).map(s => {
    const c = [...P(s.a), ...P(s.b)], f = { flags: { [scope]: { gen, part: s.type } } };
    if (s.type === "door") return { c, move: M.NORMAL, sight: E.NORMAL, light: E.NORMAL, sound: E.NORMAL, door: D.DOOR, ds: DS.CLOSED, ...f };
    /* a window blocks movement and sound but not sight or light */
    if (s.type === "window") return { c, move: M.NORMAL, sight: E.NONE, light: E.NONE, sound: E.LIMITED, ...f };
    return { c, move: M.NORMAL, sight: E.NORMAL, light: E.NORMAL, sound: E.NORMAL, ...f };
  });
}

/** Foundry light data for a floor (lit: the place is lived in). */
export function foundryLights(floor, { px, ox, oy, scope, gen }) {
  const anim = { forge: { type: "torch", speed: 3, intensity: 4 }, hearth: { type: "torch", speed: 2, intensity: 3 }, candle: { type: "torch", speed: 2, intensity: 2 } };
  return floor.lights.map(l => ({ x: Math.round(ox + l.x * px), y: Math.round(oy + l.y * px),
    config: { bright: l.bright, dim: l.dim, color: l.color, alpha: l.kind === "lamp" ? 0.3 : 0.45, ...(anim[l.kind] ? { animation: anim[l.kind] } : {}) },
    flags: { [scope]: { gen, part: l.kind } } }));
}

/* ---------- the paint prompt ---------- */
const FLOOR_WORDS = { earth: "packed earth", planks: "worn wooden planks", stone: "flagstones" };
/** The words sent with a floor's photograph to the image model. The must-keep pieces are named, so they stay put. */
export function paintPrompt(place, floor = place.floors[0]) {
  const keep = floor.pieces.filter(p => p.keep).map(p => p.label);
  const rooms = floor.rooms.map(r => `${r.label} (floor of ${FLOOR_WORDS[r.floor] ?? r.floor})`);
  return [
    `Repaint this top-down render of a ${place.kind} as a finished, realistic painted fantasy battle map, seen straight from above with no perspective and no tilt.`,
    "Keep the exact layout: every wall, door, window and piece of furniture stays exactly where it is, at the same size. Straight things stay straight. Stone stays stone and wood stays wood. Do not add or remove rooms, walls, doors, windows or large furniture.",
    `The rooms: ${rooms.join("; ")}. Walls are thick fieldstone with timber; doors are wooden; windows have glass panes.`,
    `What the shapes are: ${keep.join("; ")}. Outside: grass, a dirt path to each door, ${floor.pieces.filter(p => /outside/.test(p.label)).map(p => p.label.replace(/ \(outside\)/, "")).join(" and ") || "nothing else"}.`,
    "Style: rich painted textures, soft daylight, warm glow from fires, gentle soft shadows. No black ink outlines, no grid lines, no text, no labels, no border, no frame."
  ].join("\n");
}

/** The aspect the image model is asked for: the map's own when it is one Gemini offers, else the nearest (a map of another shape
    would come back stretched: later kinds of place pad the photograph instead; open item in the place feature doc). */
export function aspectOf(place) {
  const ratios = ["1:1", "5:4", "4:5", "4:3", "3:4", "3:2", "2:3", "16:9", "9:16", "21:9"];
  const want = place.cols / place.rows;
  return ratios.reduce((best, r) => { const [a, b] = r.split(":").map(Number); return Math.abs(Math.log(a / b / want)) < Math.abs(Math.log(best.v / want)) ? { r, v: a / b } : best; }, { r: "1:1", v: 1 }).r;
}
