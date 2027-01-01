/* The painting progress panel (0.2.1, Rhea 2026-12-08: "There needs to be a progress bar or something displayed saying that it's working on
   the painting. There was a bar at the top but it disappeared before I even finished reading it"). Foundry's notices fade after a few seconds,
   so each GM page keeps a small panel at the top of the screen for every map being built, painted, checked or repainted, with a bar and the
   time so far, until the work is done (kept up a little while) or has failed (kept up until closed).
   The panel is read from the scene's paint flag (paint.mjs), so every GM page shows the same thing; `stageOf` is pure (no Foundry globals). */
import { ID } from "./ids.mjs";
import { stale } from "./paint.mjs";
import { draftSeenNow } from "./store.mjs";
import { voteWords } from "./vote.mjs";

/* rough seconds each step takes (0.2.0's live runs: a painting with its look about 30 to 45 s, the check a few seconds) */
export const EXPECT = { build: 10, paint: 45, check: 15, repaint: 45, wait: 300 };
const CHECK_WINDOW = 10 * 60e3;   /* a painting back but unchecked for longer than this is no longer shown as being checked */
const DONE_SHOWN = 20e3;          /* how long a finished map stays on the panel */
const FAILED_SHOWN = 30 * 60e3;   /* a failure stays until closed, or this long */

/** What the paint flag `p` says is happening: `{ kind: "active", step, text, since, clock, expect }`, `{ kind: "done" | "failed", text }`, or null.
    `now`: `{ server, local }` (the server's clock for an ask's `at` and a painting's `doneAt`; this page's for `done` on paintings from before 0.2.1).
    `old`: whether a waiting ask is past answering (paint.mjs `stale`; expireAsks turns it failed within a minute).
    `seen`: the PC painter's state last seen (store.mjs `draftSeenNow`), for a waiting draft; left out, a draft is said to be painting. */
export function stageOf(p, now, { old = false, seen = undefined } = {}) {
  if (!p?.state) return null;
  if (p.state === "waiting") {
    if (old) return null;
    /* 0.9.1 (the draft painter): a draft is painted on the owner's PC, not by Google, and never repainted */
    /* independent review (L1): held back while no bridge that paints drafts has spoken (paint.mjs `pending`), and waiting, not painting,
       while the PC's painter is busy, paused or away */
    if (p.draftMode && !p.practice) { const what = p.part === "roofsheet" ? "the roof sheet" : p.stairs ? "the stairs close up" : "the map", st = seen?.state;
      return { kind: "active", step: "paint", since: p.at, clock: "server", expect: EXPECT.paint,
        text: seen !== undefined && !["ready", "busy", "paused", "away"].includes(st) ? `A draft of ${what} waits for a bridge that paints drafts (0.16.0 or later) to say the PC's painter is there; nothing is paid`
          : seen !== undefined && st !== "ready" ? `A draft of ${what} waits for the PC's painter (${st}; free, a draft; if it doesn't come, the photograph stands in)`
          : `The PC's draft painter is painting ${what} (free, a draft${p.draftVote ? "; three paintings, then a vote on the empty floor" : ""}; it waits for the PC, then the photograph stands in)` }; }
    /* 0.4.1: a flight's close-ups (stairs.mjs) */
    /* castles part 3, run 2: the roof sheet every roof of a castle is laid from */
    if (p.part === "roofsheet") return { kind: "active", step: "paint", since: p.at, clock: "server", expect: EXPECT.paint, text: "Google is painting the roof sheet: one plain shingled roof, from which every roof of the castle is laid at no cost" };
    if (p.stairs) return { kind: "active", step: "paint", since: p.at, clock: "server", expect: EXPECT.paint, text: (p.attempt ?? 1) > 1 ? `Google is painting the stairs once more: it went outside their squares (try ${p.attempt})` : "Google is painting the stairs close up, so they line up on both floors" };
    const again = (p.round ?? 1) >= 2;
    return { kind: "active", step: again ? "repaint" : "paint", since: p.at, clock: "server", expect: again ? EXPECT.repaint : EXPECT.paint,
      text: again ? "Google is repainting the spots the check found (step 3: the one repaint)" : p.sharp ? "Google is painting the map (one painting, no check after it)" : "Google is painting the map (step 1; the check comes next)" };
  }
  /* 0.11.1 (bug check 1): a refusal for the hourly limit is a wait, not a failure: asked again every few minutes by its GM's page (paint.mjs
     `offerMore`); past two such waits that page is away, and goes on when it loads. And a repaint that failed left the first painting kept */
  if (p.state === "failed" && p.limit === "hour" && !p.stopped) return now.server - p.at < CHECK_WINDOW && now.server >= p.at
    ? { kind: "active", step: "wait", since: p.at, clock: "server", expect: EXPECT.wait, text: "Waiting for the bridge's hourly painting limit; the same painting is asked again every 5 minutes, and the build goes on by itself" }
    : { kind: "done", text: "Waiting for the bridge's hourly painting limit; the build goes on when the page of the GM who asked is open." };
  if (p.state === "failed" && p.check) return { kind: "done", text: doneWords(p.check) };
  if (p.state === "failed") return { kind: "failed", text: `The painting failed. ${p.reason ?? ""}`.trim() };
  if (p.state !== "done") return null;
  /* 0.9.0 (cheaper painting): a painter benchmark's sample is judged, never laid or checked as a build's (bench.mjs) */
  if (p.bench) return { kind: "done", text: p.check ? "A painter benchmark sample, judged." : "A painter benchmark sample came back." };
  if (p.part === "roofsheet" && p.draftMode && !p.practice) return { kind: "done", text: `The roof sheet is ${p.standIn ? "its unpainted photograph (the PC's draft painter didn't paint it)" : p.draftPaid ? `painted by the paid painter on a draft ask (${p.model || "image model"}, about $${(+p.cost || 0).toFixed(3)}; check the bridge)` : p.reused ? "a stored draft" : "a draft"}; the castle's roofs are laid from it at no cost.` };   /* 0.9.1 */
  if (p.part === "roofsheet") return { kind: "done", text: p.reused ? "The roof sheet came from the store; the castle's roofs are laid from it at no cost." : "The roof sheet is painted; the castle's roofs are laid from it at no cost." };
  /* asks from before 0.1.1 carry no round and are never checked */
  if (p.stairs) {
    if (p.layFailed) return { kind: "failed", text: `The stairs couldn't be painted on the floors (${p.layFailed}).` };   /* 0.11.1 */
    if (p.placed && p.photo) return { kind: "done", text: "The stairs couldn't be painted; the plain picture's stairs mark their squares." };
    if (p.placed) return { kind: "done", text: "The stairs are painted on both floors." };
    /* laid by the asking GM's page; past the window it isn't happening (that page is away, or the laying failed: review 4) */
    const since = p.doneAt ?? p.at;
    if (!(now.server - since < CHECK_WINDOW)) return { kind: "done", text: "The stairs came back painted but weren't laid on the floors (the asking GM's page was away)." };
    return { kind: "active", step: "check", since, clock: "server", expect: EXPECT.check, text: "Laying the painted stairs on both floors" };
  }
  if (p.round == null) return { kind: "done", text: "Painted." };
  if (!p.check) {
    /* `doneAt` (0.2.1) is on the server's clock; `done` is the answering page's own clock, which may be another computer's */
    const server = p.doneAt != null, since = server ? p.doneAt : p.done ?? 0;
    if (!((server ? now.server : now.local) - since < CHECK_WINDOW)) return { kind: "done", text: "Painted; the check hasn't run (the asking GM's page was away)." };
    const again = (p.round ?? 1) >= 2;
    return { kind: "active", step: "check", since, clock: server ? "server" : "local", expect: EXPECT.check,
      text: again ? "Checking the repaint against the model (step 4, the last)" : p.sharp ? "Putting the painting on the map" : "Checking the painting against the model (step 2; a repaint follows only if something is wrong)" };
  }
  return { kind: "done", text: doneWords(p.check) };
}

/** Plain words for a finished check (`paint.check`). */
export function doneWords(c) {
  /* 0.9.1 (the draft painter): a draft's check says it is a draft (or its stand-in), never repainted */
  if (c.draft && !c.error) return `${c.standIn ? `A stand-in: the PC's draft painter was ${c.standIn.state ?? "away"}, so the unpainted photograph shows` : c.draftPaid ? `Painted by the paid painter on a draft ask (${c.model || "image model"}, about $${(+c.cost || 0).toFixed(3)}; check the bridge)` : `A draft painting (free${c.draft.round != null && typeof c.draft.round !== "object" ? `, round ${c.draft.round}` : ""}${voteWords(c.draft)})`}; ${c.open ? "nothing counts open ground, so give it a look yourself." : `never repainted (${c.runs ?? 0} doubtful square(s)).`}${c.copies ? ` Laid on ${c.copies} matching tower${c.copies > 1 ? "s" : ""} too, at no cost.` : ""}${c.sheetRoofs ? ` ${c.sheetRoofs} roof${c.sheetRoofs > 1 ? "s" : ""} laid from the roof sheet at no cost.` : ""}`;
  /* castles part 3: a tower set's painting is laid on its other towers too, at no cost; they never wait for a painting of their own */
  if (c.copies) return `${doneWords({ ...c, copies: 0 })} Laid on ${c.copies} matching tower${c.copies > 1 ? "s" : ""} too, at no cost.`;
  /* castles part 3, run 2: the level's roofs, laid from the roof sheet */
  if (c.sheetRoofs) return `${doneWords({ ...c, sheetRoofs: 0 })} ${c.sheetRoofs} roof${c.sheetRoofs > 1 ? "s" : ""} laid from the roof sheet at no cost.`;
  if (c.error && c.shown === false) return `Painted, but it couldn't be put on the map (${c.error}); the map shows what was there before. ${c.stored === false ? "It couldn't be saved in the store either, so building it again pays for it again." : "The painting is in the store: building it again doesn't pay for it."}`;   /* 0.11.1 (bug check 4) */
  if (c.error) return `Painted, but the check failed (${c.error}); the painting is kept.`;
  const major = c.look?.major ?? 0;
  if (c.repaintFailed) return `Done, with a warning: the check wanted a repaint but none came (${c.repaintFailed}); the first painting is kept.`;
  if (c.round >= 2) return c.kept === "first" ? `Done after one repaint: the repaint wasn't better, so the first painting is kept.`
    : `Done after one repaint: the repaint is kept (${c.runs} doubtful square(s), ${major} piece(s) added, moved or missing).`;
  if (c.runs > (c.allowed ?? Infinity) || major) return `Done: kept without a repaint (it came back too long ago to repaint).`;
  if (c.open) return `Done. Nothing counts the leaves of open ground, so give it a look yourself.`;   /* 0.21.1 */
  return `Done: the painting matches the model.`;
}

/* ---------- the panel on a GM's page ---------- */
const items = new Map();   /* key -> { name, stage, at (when it finished, this page's clock), sceneId } */
let timer = null;

const nowClocks = () => ({ server: game.time.serverTime, local: Date.now() });
const stageAt = scene => { const p = scene?.getFlag(ID, "paint"); return stageOf(p, nowClocks(), { old: p?.state === "waiting" && stale(p), ...(p?.draftMode && !p.practice && p.state === "waiting" ? { seen: draftSeenNow() } : {}) }); };

/** Reads a scene's paint flag into the panel. `seen`: the flag changed just now on this page, so a finished state is shown; on load
    only work still running is shown. */
export function track(scene, { seen = false } = {}) {
  if (!game.user.isGM || !scene) return;
  const st = stageAt(scene), had = items.get(scene.id);
  if (st?.kind === "active") items.set(scene.id, { name: scene.name, stage: st, sceneId: scene.id });
  else if (st && (seen || had) && !(had && had.stage.kind !== "active" && had.stage.text === st.text)) items.set(scene.id, { name: scene.name, stage: st, at: Date.now(), sceneId: scene.id });
  else if (!st) items.delete(scene.id);
  draw();
}

/** A step of this page's own (the build before the painting): shown until `end` is called. Returns `end(error?)`. */
export function local(name, text, expect = EXPECT.build) {
  if (!game.user?.isGM) return () => {};
  const key = `local-${Date.now()}-${Math.random()}`;
  items.set(key, { name, stage: { kind: "active", step: "build", text, since: Date.now(), clock: "local", expect } });
  draw();
  return (err = null) => {
    if (err) items.set(key, { name, stage: { kind: "failed", text: String(err.message ?? err) }, at: Date.now() });
    else items.delete(key);
    draw();
  };
}

/** 0.14.0 (MG-8): a step of a build that this page's panel already shows isn't said again by a notice (they stacked five deep over the card);
    with no card up for the scene it is said as before. Warnings and results always are. */
export function stepNote(scene, words) { if (items.has(scene?.id)) console.info(`${ID} | ${words}`); else ui.notifications.info(words); }

/** Something this page waits for the GM to do on the map (a click on a spot): a card that stays until `end()` is called. */
export function waitFor(name, text) {
  const key = `ask-${Date.now()}-${Math.random()}`;
  items.set(key, { name, stage: { kind: "ask", text } }); draw();
  return () => { items.delete(key); draw(); };
}

/** The asking GM's page settles a check that ended without writing one (it wasn't this page's to do, or it threw). */
export function settle(scene, err = null) {
  const it = items.get(scene?.id); if (!it || it.stage.step !== "check") return;
  const p = scene.getFlag(ID, "paint");
  if (p?.state === "done" && !p.check) items.set(scene.id, { name: scene.name, sceneId: scene.id, at: Date.now(),
    stage: err ? { kind: "failed", text: `Painted, but the check failed (${err.message ?? err}).` } : { kind: "done", text: "Painted." } });
  draw();
}

/** Drops a deleted scene's line. */
export function forget(id) { if (items.delete(id)) draw(); }

/** On load: every scene with work still running. */
export function trackAll() { if (game.user.isGM) for (const s of game.scenes.contents) track(s); }

const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function draw() {
  const now = Date.now(), clocks = nowClocks();
  for (const [k, it] of items) {
    if (it.stage.kind === "done" && now - it.at > DONE_SHOWN) items.delete(k);
    else if (it.stage.kind === "failed" && now - it.at > FAILED_SHOWN) items.delete(k);
    /* a waiting ask that went stale is turned failed by expireAsks; one whose check never wrote anything drops out here */
    else if (it.stage.kind === "active" && it.sceneId) { const st = stageAt(game.scenes.get(it.sceneId)); if (!st) items.delete(k); else if (st.kind === "active") it.stage = st; else items.set(k, { ...it, stage: st, at: now }); }
  }
  let el = document.getElementById(`${ID}-progress`);
  if (!items.size) { el?.remove(); if (timer) { clearInterval(timer); timer = null; } return; }
  if (!el) {
    el = document.createElement("section"); el.id = `${ID}-progress`; el.setAttribute("role", "status"); el.setAttribute("aria-live", "polite");
    el.style.cssText = "position:fixed;top:8px;left:50%;transform:translateX(-50%);z-index:1000;width:min(460px,60vw);display:flex;flex-direction:column;gap:6px;pointer-events:none;font-size:var(--font-size-13,13px)";
    el.addEventListener("click", ev => { const k = ev.target.closest("[data-close]")?.dataset.close; if (k) { items.delete(k); draw(); } });
    document.body.append(el);
    if (!document.getElementById(`${ID}-progress-style`)) {
      const css = document.createElement("style"); css.id = `${ID}-progress-style`;
      css.textContent = `@keyframes ${ID}-slide{from{background-position:0 0}to{background-position:40px 0}}
#${ID}-progress .amg-card{pointer-events:auto;background:rgba(20,18,16,.92);color:#eee;border:1px solid #7a6a4f;border-radius:6px;padding:8px 10px;box-shadow:0 2px 8px rgba(0,0,0,.5)}
#${ID}-progress .amg-head{display:flex;gap:8px;align-items:baseline}#${ID}-progress .amg-head b{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#${ID}-progress .amg-close{cursor:pointer;background:none;border:none;color:#ccc;width:auto;line-height:1;padding:0 2px;font-size:16px}
#${ID}-progress .amg-bar{height:8px;border-radius:4px;background:#3a342c;overflow:hidden;margin-top:6px}
#${ID}-progress .amg-fill{height:100%;background:#c9a227;transition:width .9s linear}
#${ID}-progress .amg-slow .amg-fill{background:repeating-linear-gradient(45deg,#c9a227 0 10px,#e0c35a 10px 20px);animation:${ID}-slide 1s linear infinite}
#${ID}-progress .amg-ask{border-color:#c9a227;font-size:var(--font-size-14,14px)}
#${ID}-progress .amg-done{border-color:#4f7a4f}#${ID}-progress .amg-failed{border-color:#a04040}`;
      document.head.append(css);
    }
  }
  /* the cards are rebuilt only when what they say changes; each second only the time and the bar's width move (so a press on × lands
     and the bar's width eases) */
  const esc = foundry.utils.escapeHTML, rows = [...items].map(([k, it]) => {
    const s = it.stage, secs = s.kind === "active" ? Math.max(0, ((s.clock === "server" ? clocks.server : now) - (s.since ?? now)) / 1000) : 0;
    return { k, it, s, secs, slow: s.kind === "active" && secs > s.expect };
  });
  const sig = JSON.stringify(rows.map(r => [r.k, r.it.name, r.s.kind, r.s.text, r.slow]));
  if (el.dataset.sig !== sig) {
    el.dataset.sig = sig;
    el.innerHTML = rows.map(({ k, it, s, slow }) => s.kind === "ask" ? `<div class="amg-card amg-ask"><div class="amg-head"><b>${esc(it.name)}</b></div><div>${esc(s.text)}</div></div>` : s.kind !== "active"
      ? `<div class="amg-card amg-${s.kind}"><div class="amg-head"><b>${esc(it.name)}</b><button type="button" class="amg-close" data-close="${esc(k)}" aria-label="Close" data-tooltip="Close">×</button></div><div>${esc(s.text)}</div></div>`
      : `<div class="amg-card${slow ? " amg-slow" : ""}" data-key="${esc(k)}"><div class="amg-head"><b>${esc(it.name)}</b><span class="amg-time"></span></div><div>${esc(s.text)}${slow ? " <i>(taking longer than usual; still working)</i>" : "..."}</div><div class="amg-bar"><div class="amg-fill" style="width:0%"></div></div></div>`).join("");
  }
  for (const { k, s, secs, slow } of rows) {
    if (s.kind !== "active") continue;
    const card = [...el.querySelectorAll("[data-key]")].find(c => c.dataset.key === k); if (!card) continue;
    card.querySelector(".amg-time").textContent = fmt(secs);
    card.querySelector(".amg-fill").style.width = `${(slow ? 100 : Math.min(95, 100 * secs / s.expect)).toFixed(1)}%`;
  }
  if (!timer) timer = setInterval(draw, 1000);
}
