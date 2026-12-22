/* The doors Foundry draws, in the painting's own colours (0.3.1).
   Google painted doors outside the wall or as gaps whatever the photograph and prompt said, so the painting shows only an empty doorway
   and each door wall carries a swing door picture that Foundry draws on the wall line and swings open in play (Rhea's card, 2026-12-08,
   "Foundry draws the doors"). Foundry's own door pictures looked added in ("the color doesn't match the rest of the drawing", 9:36 PM),
   so once a painting is kept, the door picture is drawn here from that painting's own wood colours, near its doors, and uploaded beside it.
   Until then (or when nothing is painted) the walls carry Foundry's core picture, `DOOR_TEXTURE`. */
import { ID } from "./ids.mjs";
import { upload } from "./writer.mjs";

/** The picture's size (square, as Foundry's 1x1 door pictures) and the leaf's band across its middle, in its pixels. Foundry stretches the
    picture along the wall and scales it across by grid size / CONFIG.Wall.textureGridSize (200), so at 100 px a square the 40 px band is a
    fifth of a square, about a wall's thickness. */
export const DOOR_PX = 200, LEAF = { y: 80, h: 40 };
/** The wood colour when the painting gives too few brown pixels near the doors (a mid oak). */
export const DOOR_FALLBACK = [110, 74, 44];

/** The door's wood colour from a painting's pixels (RGBA, row by row, `w` wide) near its doors: the median of the brownish pixels within
    `reach` pixels of each door's line (`doors`: [[x0, y0, x1, y1], ...] in those pixels), a little darker so the leaf stands apart from
    the planks and timber around it. Plank floors, timbers and wooden pieces are what a village door is made of. */
export function doorColour(px, w, h, doors, reach) {
  const picks = [[], [], []];
  for (const [x0, y0, x1, y1] of doors) {
    for (let y = Math.max(0, Math.floor(Math.min(y0, y1) - reach)); y < Math.min(h, Math.ceil(Math.max(y0, y1) + reach)); y++)
      for (let x = Math.max(0, Math.floor(Math.min(x0, x1) - reach)); x < Math.min(w, Math.ceil(Math.max(x0, x1) + reach)); x++) {
        const i = (y * w + x) * 4, r = px[i], g = px[i + 1], b = px[i + 2];
        if (r > g + 8 && g > b + 6 && r > 60 && r < 200) { picks[0].push(r); picks[1].push(g); picks[2].push(b); }
      }
  }
  if (picks[0].length < 50) return [...DOOR_FALLBACK];
  return picks.map(a => { a.sort((p, q) => p - q); return Math.round(a[a.length >> 1] * 0.78); });
}

/** Draws the door picture on a 2D canvas context of DOOR_PX square: a plank leaf in `rgb`, shaded across like the painting's pieces (no
    ink outline), two dark iron straps (the first near the hinge, which is the wall's first point) and a ring pull near the latch end.
    `seed` keeps the grain the same each time. */
export function drawDoor(g, rgb, seed = 7) {
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const col = (k, a = 1) => `rgba(${rgb.map(v => Math.max(0, Math.min(255, Math.round(v * k)))).join(",")},${a})`;
  const { y: y0, h: H } = LEAF;
  g.clearRect(0, 0, DOOR_PX, DOOR_PX);
  const gr = g.createLinearGradient(0, y0, 0, y0 + H); gr.addColorStop(0, col(0.6)); gr.addColorStop(0.45, col(0.95)); gr.addColorStop(1, col(0.5));
  g.fillStyle = gr; g.fillRect(3, y0, DOOR_PX - 6, H);
  for (const f of [0.34, 0.67]) { g.fillStyle = col(0.45, 0.7); g.fillRect(5, y0 + H * f - 1, DOOR_PX - 10, 2); }
  for (let i = 0; i < 300; i++) { const x = 5 + rnd() * (DOOR_PX - 12), y = y0 + 2 + rnd() * (H - 4), w = 6 + rnd() * 24; g.fillStyle = col(rnd() < 0.5 ? 0.75 : 1.18, 0.22); g.fillRect(x, y, w, 1); }
  for (const x of [30, 150]) {
    g.fillStyle = "rgba(42,38,34,0.92)"; g.fillRect(x - 6, y0 + 1, 12, H - 2); g.fillStyle = "rgba(130,122,110,0.45)"; g.fillRect(x - 6, y0 + 1, 2, H - 2);
    g.fillStyle = "rgba(150,140,125,0.7)"; for (const yy of [y0 + 7, y0 + H - 9]) { g.beginPath(); g.arc(x, yy, 1.8, 0, 7); g.fill(); }
  }
  g.strokeStyle = "rgba(40,36,32,0.9)"; g.lineWidth = 2.5; g.beginPath(); g.arc(DOOR_PX - 22, y0 + H / 2, 5, 0, 7); g.stroke();
  const e = g.createLinearGradient(0, 0, DOOR_PX, 0); e.addColorStop(0, "rgba(0,0,0,0.35)"); e.addColorStop(0.05, "rgba(0,0,0,0)"); e.addColorStop(0.95, "rgba(0,0,0,0)"); e.addColorStop(1, "rgba(0,0,0,0.35)");
  g.fillStyle = e; g.fillRect(3, y0, DOOR_PX - 6, H);
}

/** On the GM page that kept a painting (`afterPaint`): draws the door picture from that painting's colours, uploads it, and sets it on
    every door leaf of the floor (never on a portcullis or a yett). `canvas` is the kept painting cropped to the map (check.mjs `loadCropped`). Returns the picture's path
    and the colour, or null when the floor has no doors. A failure is the caller's to report: the doors keep the picture they had. */
export async function paintedDoors(scene, floorId, canvas, seq) {
  /* 0.11.1 (bug check 3): the leaves only. A portcullis or a yett is a door wall Foundry draws no leaf for (place.mjs), and was given a
     wooden one; a scene painted before loses it when its floor is painted again */
  const ours = scene.walls.filter(w => w.door && w.flags?.[ID]?.gen === floorId), leaf = w => (w.flags[ID].part ?? "door") === "door", walls = ours.filter(leaf);
  const bare = ours.filter(w => !leaf(w) && w.animation?.texture).map(w => ({ _id: w.id, animation: null }));
  if (bare.length) await scene.updateEmbeddedDocuments("Wall", bare);
  if (!walls.length) return null;
  const d = scene.dimensions, fx = canvas.width / d.sceneWidth, fy = canvas.height / d.sceneHeight;
  const px = canvas.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, canvas.width, canvas.height).data;
  const lines = walls.map(w => [(w.c[0] - d.sceneX) * fx, (w.c[1] - d.sceneY) * fy, (w.c[2] - d.sceneX) * fx, (w.c[3] - d.sceneY) * fy]);
  const rgb = doorColour(px, canvas.width, canvas.height, lines, d.size * fx);
  const c = document.createElement("canvas"); c.width = DOOR_PX; c.height = DOOR_PX; drawDoor(c.getContext("2d"), rgb);
  const blob = await new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(new Error("The browser couldn't draw the door picture.")), "image/png"));
  const path = await upload(blob, `${scene.id}-${floorId}-door-${seq}.png`);
  await scene.updateEmbeddedDocuments("Wall", walls.map(w => ({ _id: w.id, "animation.texture": path })));
  return { path, rgb };
}
