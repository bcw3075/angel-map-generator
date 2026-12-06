/* The painter's door for the bridge. A GM asks for a painting (writer.mjs `requestPaint` puts the ask on the scene's flag);
   the bridge's worker, on its own page, reads `pending()`, sends the floor's photograph and the prompt to the image model
   with Rhea's key (the key never reaches a browser), writes the picture into the world's folder on the server's disk, and
   hands its path to `answer()`. The painting becomes the floor's background; walls and lights stay as the model made them. */
import { ID, FLAG } from "./ids.mjs";

const STALE_MS = 15 * 60 * 1000;   /* an ask nobody answered in 15 minutes is left alone */

/** Whether an ask is past answering: older than STALE_MS on the server's clock, or from an earlier launch of the world
    (the server's clock restarts with each launch). */
export function stale(p) {
  return (p.launch ?? null) !== (game.world.lastPlayed ?? null) || game.time.serverTime - p.at > STALE_MS || p.at > game.time.serverTime + 60000;
}

/** The oldest waiting ask the bridge hasn't taken yet (`skip`: "sceneId|seq" keys it has), or null. Read by the bridge on its own page; writes nothing. */
export function pending(skip = []) {
  const skipped = new Set(skip);
  const asks = game.scenes.contents.map(s => ({ s, p: s.getFlag(ID, "paint") }))
    .filter(({ s, p }) => p?.state === "waiting" && !stale(p) && !skipped.has(`${s.id}|${p.seq}`)).sort((a, b) => a.p.at - b.p.at);
  const first = asks[0]; if (!first) return null;
  const { s, p } = first;
  return { kind: "paint", sceneId: s.id, seq: p.seq, floor: p.floor, src: p.src, prompt: p.prompt, aspect: p.aspect, size: p.size, world: game.world.id, dir: `worlds/${game.world.id}/${ID}` };
}

/** The bridge's answer: `{ path, model, cost, seconds }` when painted, `{ failed: "<words>" }` when not. */
export async function answer(sceneId, seq, result = {}) {
  if (!game.user.isGM) throw new Error("Only a GM page can take a painting.");
  const scene = game.scenes.get(sceneId), p = scene?.getFlag(ID, "paint");
  if (!p || p.seq !== seq) return { state: "ignored", why: "no such ask" };
  if (p.state !== "waiting") return { state: "ignored", why: `the ask is ${p.state}` };
  const meta = { model: String(result.model ?? ""), cost: +result.cost || 0, seconds: +result.seconds || 0 };
  if (result.failed || !result.path) {
    await scene.update({ [`flags.${ID}.paint`]: { ...p, state: "failed", reason: String(result.failed ?? "no picture came back").slice(0, 300), ...meta, done: Date.now() } });
    return { state: "failed" };
  }
  const path = String(result.path);
  if (!path.startsWith(`worlds/${game.world.id}/${ID}/`) || path.includes("..")) throw new Error("A painting must be in the module's world folder.");
  /* the picture first (it makes every client redraw): if that fails, the ask still waits and the bridge can answer again */
  const level = scene.levels.contents[0];
  await level.update({ background: { ...level.toObject().background, src: `${path}?v=${p.seq}` } });
  await scene.update({ [`flags.${ID}.paint`]: { ...p, state: "done", path, ...meta, done: Date.now() }, [`flags.${ID}.${FLAG}.floors.${p.floor}.painted`]: path });
  return { state: "painted" };
}

/** Asks nobody answered in time become failed, with words, so the GM learns it. Run by the active GM's page. */
export async function expireAsks() {
  if (!game.users.activeGM?.isSelf) return 0;
  let n = 0;
  for (const s of game.scenes.contents) {
    const p = s.getFlag(ID, "paint"); if (p?.state !== "waiting" || !stale(p)) continue;
    await s.update({ [`flags.${ID}.paint`]: { ...p, state: "failed", reason: "No painter answered in 15 minutes. Is the Foundry bridge running, with the painter's key on the server?", done: Date.now() } }); n++;
  }
  return n;
}

/** Shows the GM how a painting went, once, on each GM page. Hooked on updateScene. */
export function noticePaint(scene, changed) {
  const p = changed?.flags?.[ID]?.paint; if (!p || !game.user.isGM) return;
  const now = scene.getFlag(ID, "paint"); if (!now) return;
  if (now.state === "done") ui.notifications.info(`${scene.name}: painted (${now.model || "image model"}, about $${(now.cost || 0).toFixed(3)}, ${Math.round(now.seconds || 0)} s).`);
  else if (now.state === "failed") ui.notifications.warn(`${scene.name}: the painting failed. ${now.reason}`);
}

/** Puts the plain photograph back as the floor's picture (the painting stays stored). */
export async function showPhoto(scene) {
  const st = scene?.getFlag(ID, FLAG), p = scene?.getFlag(ID, "paint"), floor = p?.floor ?? Object.keys(st?.floors ?? {})[0];
  const photo = st?.floors?.[floor]?.photo; if (!photo) throw new Error("That scene has no photograph.");
  const level = scene.levels.contents[0];
  await level.update({ background: { ...level.toObject().background, src: photo } });
}
