/* The gate's whole check, its parts side by side: the ledger, the critic, the keep's own tests, the tests over every kind of place and the unit tests in shards, so it takes a third of the time.
   Every test runs in exactly one shard: the counts are added up and must be the suite's own. Any failure fails it. No packages. */
import { spawn } from "node:child_process";
import os from "node:os";
const K = Math.max(2, Math.min(4, os.cpus().length)), t0 = Date.now();
const run = (name, cmd, args, env = {}) => new Promise(done => { let out = ""; const c = spawn(cmd, args, { env: { ...process.env, ...env } }); c.stdout.on("data", d => (out += d)); c.stderr.on("data", d => (out += d));
  c.on("close", code => { const tail = out.trim().split("\n").slice(code ? -40 : -2).join("\n"); console.log(`== ${name}: ${code ? `FAILED (${code})` : "ok"}, ${Math.round((Date.now() - t0) / 1000)} s\n${tail}`); done({ code, out }); }); });
const ledger = await run("ledger", "python3", ["tools/ledger/ledger.py", "check"]), critic = run("critic", process.execPath, ["tools/critic/critic.mjs"]), keep = run("keep tests", process.execPath, ["tools/test/keep.mjs"], { ONLY: "" }), places = run("places tests", process.execPath, ["tools/test/places.mjs"], { ONLY: "" });
const shards = await Promise.all(Array.from({ length: K }, (_, i) => run(`unit ${i + 1} of ${K}`, process.execPath, ["tools/test/unit.mjs"], { SHARD: `${i}/${K}`, ONLY: "" }))), c = await critic, k = await keep, pl = await places;
const counts = shards.map(s => s.out.match(/unit: (\d+) passed of (\d+)/)).map(m => (m ? [+m[1], +m[2]] : null)), all = counts[0]?.[1], sum = counts.reduce((a, x) => a + (x?.[0] ?? 0), 0);
const good = ledger.code === 0 && c.code === 0 && k.code === 0 && pl.code === 0 && shards.every(s => s.code === 0) && counts.every(x => x && x[1] === all) && sum === all;
console.log(`all: ${good ? "passed" : "FAILED"}, ${sum} of ${all ?? "?"} unit tests in ${Math.round((Date.now() - t0) / 1000)} s`); process.exitCode = good ? 0 : 1;
