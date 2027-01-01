/* The gate's whole check, its parts side by side: the ledger, the critic, the suites of their own and the unit tests in shards, so it takes a third of the time.
   Every test runs in exactly one shard: the counts are added up and must be the suite's own. Any failure fails it. No packages. */
import { spawn } from "node:child_process";
import os from "node:os";
const K = Math.max(2, Math.min(4, os.cpus().length)), t0 = Date.now();
const run = (name, cmd, args, env = {}) => new Promise(done => { let out = ""; const c = spawn(cmd, args, { env: { ...process.env, ...env } }); c.stdout.on("data", d => (out += d)); c.stderr.on("data", d => (out += d));
  c.on("close", code => { const tail = out.trim().split("\n").slice(code ? -40 : -2).join("\n"); console.log(`== ${name}: ${code ? `FAILED (${code})` : "ok"}, ${Math.round((Date.now() - t0) / 1000)} s\n${tail}`); done({ code, out }); }); });
const SUITES = [["critic", "tools/critic/critic.mjs"], ["camp tests", "tools/test/camp.mjs"], ["road post tests", "tools/test/roadpost.mjs"], ["keep tests", "tools/test/keep.mjs"], ["places tests", "tools/test/places.mjs"], ["paint flow tests", "tools/test/paintflow.mjs"], ["Foundry side tests", "tools/test/foundry.mjs"], ["window tests", "tools/test/window.mjs"], ["surroundings tests", "tools/test/surroundings.mjs"], ["holy places tests", "tools/test/holy.mjs"], ["fight read tests", "tools/test/fightread.mjs"], ["fight guard", "tools/critic/fight-guard.mjs"]];
const ledger = await run("ledger", "python3", ["tools/ledger/ledger.py", "check"]), one = ([name, file]) => run(name, process.execPath, [file], { ONLY: "", SCRIPTS: "" });
/* the paint flow tests wait on real clocks and fail now and then on a crowded machine (0.19.0, 0.20.0; alone they pass): they go first, by themselves */
const first = await one(SUITES.find(([name]) => name === "paint flow tests")), suites = SUITES.map(x => (x[0] === "paint flow tests" ? first : one(x)));
const shards = await Promise.all(Array.from({ length: K }, (_, i) => run(`unit ${i + 1} of ${K}`, process.execPath, ["tools/test/unit.mjs"], { SHARD: `${i}/${K}`, ONLY: "" }))), side = await Promise.all(suites);
const counts = shards.map(s => s.out.match(/unit: (\d+) passed of (\d+)/)).map(m => (m ? [+m[1], +m[2]] : null)), all = counts[0]?.[1], sum = counts.reduce((a, x) => a + (x?.[0] ?? 0), 0);
const bad = [["ledger", ledger], ...SUITES.map(([name], i) => [name, side[i]]), ...shards.map((s, i) => [`unit ${i + 1}`, s])].filter(([, s]) => s.code !== 0).map(([name]) => name);   /* named last: the gate prints only the end */
const good = ledger.code === 0 && side.every(s => s.code === 0) && shards.every(s => s.code === 0) && counts.every(x => x && x[1] === all) && sum === all;
console.log(`all: ${good ? "passed" : `FAILED (${bad.join(", ") || "the count"})`}, ${sum} of ${all ?? "?"} unit tests in ${Math.round((Date.now() - t0) / 1000)} s`); process.exitCode = good ? 0 : 1;
