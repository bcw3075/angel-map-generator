/* The photographer: builds a floor of the place model in 3D with three.js and photographs it from straight above
   (an orthographic camera, so walls fall exactly on the grid). Plain shapes, plain colours and true shadows: the painter
   turns this into the finished look. Runs in any browser with WebGL; no Foundry globals, so the render test runs it as is. */
import * as T from "./vendor/three.mjs";
import { segments, SQ_FT } from "./place.mjs";

const WALL_H = { outer: 9, inner: 8 }, WALL_T = { outer: 1.4, inner: 0.9 };   /* feet */
const COLORS = { grass: "#7f9d55", path: "#9b8462", earth: "#8a7558", planks: "#9a6b3f", stone: "#8c8a85",
  wallTop: "#b4ada2", wall: "#9e968a", door: "#6b4423", sill: "#a8a197", glass: "#9fc3d6" };

/* a small seeded random, so the same model always makes the same picture */
function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }

/* simple painted-looking floor textures drawn in a 2D canvas: they tell the painter what each floor is */
function floorTexture(kind, seed, doc) {
  const c = doc.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d"), r = rng(seed);
  g.fillStyle = COLORS[kind] ?? COLORS.earth; g.fillRect(0, 0, 256, 256);
  if (kind === "planks") {
    for (let y = 0; y < 256; y += 32) { g.fillStyle = `rgba(0,0,0,${0.08 + r() * 0.1})`; g.fillRect(0, y, 256, 32);
      g.fillStyle = "rgba(40,20,5,.55)"; g.fillRect(0, y, 256, 2); const cut = r() * 256; g.fillRect(cut, y, 2, 32); }
  } else if (kind === "stone") {
    for (let y = 0; y < 256; y += 64) for (let x = 0; x < 256; x += 64) { g.fillStyle = `rgba(${r() > .5 ? 255 : 0},${r() > .5 ? 255 : 0},${r() > .5 ? 255 : 0},.06)`; g.fillRect(x + 2, y + 2, 60, 60); }
    g.strokeStyle = "rgba(30,30,30,.45)"; g.lineWidth = 3; for (let k = 0; k <= 256; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 256); g.moveTo(0, k); g.lineTo(256, k); g.stroke(); }
  } else {
    for (let k = 0; k < 900; k++) { const v = r(); g.fillStyle = `rgba(${v > .5 ? 255 : 0},${v > .5 ? 240 : 0},${v > .5 ? 200 : 0},${0.04 + r() * 0.06})`; g.fillRect(r() * 256, r() * 256, 2 + r() * 6, 2 + r() * 6); }
  }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; return t;
}

const mat = (color, extra = {}) => new T.MeshStandardMaterial({ color: new T.Color(color), roughness: 0.9, metalness: 0, ...extra });
function box(w, h, d, m, x, y, z, { cast = true, receive = true } = {}) {
  const mesh = new T.Mesh(new T.BoxGeometry(w, h, d), m); mesh.position.set(x, y, z); mesh.castShadow = cast; mesh.receiveShadow = receive; return mesh;
}

/** Builds the 3D scene of one floor. Units are feet: x to the right, z downwards on the map, y up. */
export function buildScene(place, floor, doc = globalThis.document) {
  const scene = new T.Scene(), F = SQ_FT, W = place.cols * F, H = place.rows * F;
  scene.background = new T.Color("#000000");
  /* the ground and the yard */
  const ground = new T.Mesh(new T.PlaneGeometry(W, H), mat("#ffffff", { map: floorTexture("grass", 7, doc) }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(W / 2, 0, H / 2); ground.receiveShadow = true; scene.add(ground);
  ground.material.map.repeat.set(place.cols / 3, place.rows / 3);
  for (const p of place.yard?.paths ?? []) {
    const m = new T.Mesh(new T.PlaneGeometry(p.w * F, p.h * F), mat(COLORS.path)); m.rotation.x = -Math.PI / 2;
    m.position.set((p.x + p.w / 2) * F, 0.02, (p.y + p.h / 2) * F); m.receiveShadow = true; scene.add(m);
  }
  /* floors of the rooms */
  floor.rooms.forEach((r, i) => {
    const tex = floorTexture(r.floor, 11 + i, doc); tex.repeat.set(r.w / 2, r.h / 2);
    const m = new T.Mesh(new T.PlaneGeometry(r.w * F, r.h * F), mat("#ffffff", { map: tex })); m.rotation.x = -Math.PI / 2;
    m.position.set((r.x + r.w / 2) * F, 0.05, (r.y + r.h / 2) * F); m.receiveShadow = true; scene.add(m);
  });
  /* walls, doors and windows from the cut segments */
  const wallM = mat(COLORS.wall), topM = mat(COLORS.wallTop), doorM = mat(COLORS.door), sillM = mat(COLORS.sill), glassM = mat(COLORS.glass, { roughness: 0.2 });
  for (const s of segments(floor)) {
    const ax = s.a[0] * F, az = s.a[1] * F, bx = s.b[0] * F, bz = s.b[1] * F, len = Math.hypot(bx - ax, bz - az), horiz = Math.abs(bz - az) < 1e-6;
    const t = WALL_T[s.kind] ?? 1, h = WALL_H[s.kind] ?? 8, cx = (ax + bx) / 2, cz = (az + bz) / 2;
    /* solid walls run a half thickness past their ends so corners close */
    const L = s.type === "wall" ? len + t : len, w = horiz ? L : t, d = horiz ? t : L;
    if (s.type === "wall") { scene.add(box(w, h, d, wallM, cx, h / 2, cz)); scene.add(box(w, 0.2, d, topM, cx, h + 0.1, cz, { cast: false })); }
    else if (s.type === "door") {
      /* a shut door: a wooden leaf a little thinner than the wall, with a stone lintel above it */
      scene.add(box(horiz ? L : t * 0.5, 7, horiz ? t * 0.5 : L, doorM, cx, 3.5, cz));
    } else {
      /* a window: a low wall under a glass pane, the wall's top line kept */
      scene.add(box(w, 3, d, wallM, cx, 1.5, cz)); scene.add(box(w, 0.2, d, sillM, cx, 3.1, cz, { cast: false }));
      scene.add(box(horiz ? L : t * 0.3, 0.1, horiz ? t * 0.3 : L, glassM, cx, 3.3, cz, { cast: false }));
    }
  }
  /* furniture as plain shapes */
  for (const p of floor.pieces) {
    const m = mat(p.color, p.glow ? { emissive: new T.Color(p.glow), emissiveIntensity: 0.25 } : p.water ? { roughness: 0.3 } : {});
    const w = p.w * F, d = p.h * F, x = (p.x + p.w / 2) * F, z = (p.y + p.h / 2) * F;
    if (p.round) { const c = new T.Mesh(new T.CylinderGeometry(w / 2, w / 2, p.z, 24), m); c.position.set(x, p.z / 2, z); c.castShadow = c.receiveShadow = true; scene.add(c); }
    else scene.add(box(w, p.z, d, m, x, p.z / 2, z, { cast: p.z > 0.2 }));
    if (p.water) scene.add(box(w * 0.8, 0.1, d * 0.85, mat("#3d6f86", { roughness: 0.15 }), x, p.z - 0.2, z, { cast: false }));
    if (p.glow) scene.add(box(w * 0.6, 0.15, d * 0.5, new T.MeshBasicMaterial({ color: new T.Color(p.glow) }), x, p.z + 0.05, z, { cast: false }));
  }
  /* light: soft daylight from high in the south-east with soft shadows, sky fill, and the fires as warm points */
  scene.add(new T.HemisphereLight(0xdfe8ff, 0x5a4a30, 1.1));
  const sun = new T.DirectionalLight(0xfff2dd, 2.0); sun.position.set(W / 2 + 30, 90, H / 2 + 45); sun.target.position.set(W / 2, 0, H / 2);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.radius = 4; sun.shadow.bias = -0.0005;
  Object.assign(sun.shadow.camera, { left: -W, right: W, top: H, bottom: -H, near: 1, far: 300 }); scene.add(sun); scene.add(sun.target);
  for (const l of floor.lights) if (l.kind === "forge" || l.kind === "hearth") {
    const p = new T.PointLight(new T.Color(l.color), 120, l.dim, 1.6); p.position.set(l.x * F, 3, l.y * F); scene.add(p);
  }
  return { scene, W, H };
}

/** Photographs one floor; resolves to a JPEG Blob of cols x rows squares at `ppsq` pixels a square. */
export async function photograph(place, floor, { ppsq = 64, quality = 0.92, doc = globalThis.document } = {}) {
  const { scene, W, H } = buildScene(place, floor, doc);
  const width = place.cols * ppsq, height = place.rows * ppsq, canvas = doc.createElement("canvas");
  canvas.width = width; canvas.height = height;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  try {
    renderer.setPixelRatio(1); renderer.setSize(width, height, false);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputColorSpace = T.SRGBColorSpace; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
    /* straight down: looking along -y with -z up on screen, so the map's x runs right and its y runs down */
    const cam = new T.OrthographicCamera(0, W, 0, -H, 1, 200);
    cam.up.set(0, 0, -1); cam.position.set(0, 100, 0); cam.lookAt(0, 0, 0);
    cam.left = 0; cam.right = W; cam.top = 0; cam.bottom = -H; cam.updateProjectionMatrix();
    renderer.render(scene, cam);
    return await new Promise((ok, no) => canvas.toBlob(b => b ? ok(b) : no(new Error("The browser couldn't make the picture.")), "image/jpeg", quality));
  } finally {
    renderer.dispose(); renderer.forceContextLoss?.();
    scene.traverse(o => { o.geometry?.dispose?.(); const m = o.material; if (m) { m.map?.dispose?.(); m.dispose?.(); } });
  }
}
