/* Runs one exported function of a module over a list of briefs on every core (the sweeps build a thousand places and more, about a sixth of
   a second each). `pooled(url, name, list)` gives the answers in the list's order. The function gets one item and returns plain data. */
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";
import { availableParallelism } from "node:os";

export async function pooled(url, name, list, threads = Math.max(1, Math.min(8, availableParallelism()))) {
  const out = new Array(list.length); let next = 0;
  await Promise.all(Array.from({ length: Math.min(threads, list.length) }, () => new Promise((done, fail) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { url: String(url), name } });
    const send = () => { if (next < list.length) { const i = next++; w.postMessage({ i, item: list[i] }); } else { w.terminate(); done(); } };
    w.on("message", m => { if (m.i !== undefined) { if (m.error) { w.terminate(); return fail(new Error(m.error)); } out[m.i] = m.value; } send(); });
    w.on("error", fail);
  })));
  return out;
}

/* (no await at the top: the module it loads may itself import this one) */
if (!isMainThread && workerData?.url) import(workerData.url).then(m => { const fn = m[workerData.name];
  parentPort.on("message", async ({ i, item }) => { try { parentPort.postMessage({ i, value: await fn(item) }); } catch (e) { parentPort.postMessage({ i, error: `${JSON.stringify(item)}: ${e.stack}` }); } });
  parentPort.postMessage({ ready: true });
}, e => { parentPort.postMessage({ i: 0, error: e.stack }); });
