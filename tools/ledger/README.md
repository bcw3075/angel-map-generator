# The learning ledger and the critic

Every review finding is kept, sorted by the kind of mistake it was, and turned into a rule; the rules that can be checked by a script are checked on every build, so a mistake a review taught can't come back. The owner asked for this on 2026-12-16 ("a learning model so that you keep improving every time"): a trained model was ruled out (too few findings, and every fix must be an exact rule), this was built instead.

| File | What it is |
|---|---|
| `findings.jsonl` | One line per finding, added at the end only, never rewritten: `id`, `round`, `date`, `source` (fable, owner, critic, live, review: an independent reviewer of one run's diff), `severity`, `kind` (K1 to K12), `said`, `verdict`, `status` (fixed, deferred, declined, accepted, not-a-fault), `build`, and where known `rule`, `reopens`, `fix`, `reason`. A correction is a new line that `reopens` the old one. |
| `rules.json` | The kinds of mistake (K1 to K12, each a one-line principle for planning a new kind of building) and one entry per rule: what it says, what guards it (`check.by`: `critic` with its check id, `unit` with a test id in `tools/test/unit.mjs`, or `eye`), `level` (fail or warn), `stage` (seen-once, automated, retired), `params` (every threshold and word list), `taught` (the findings behind it). |
| `exceptions.json` | Accepted cases: rule, place key (`kind/size/means/condition/seed`), the measured value accepted, the finding that accepted it, the reason. |
| `baseline.json` | The warn count per rule on the gate's sweep; the critic fails when one rises. |
| `fight-baseline.json` | The fight guard's numbers per kind and size (`../critic/fight-guard.mjs`, docs/features/surroundings.md); one that worsens needs a `- fight-guard: <which number, why>` line in the change record. |
| `LEDGER.md` | Written by `ledger.py md` for people to read; never edited by hand. |
| `painter.jsonl` | The painter benchmark: one line per case per benchmark run, added at the end only (below). |
| `ledger.py` | `check` (the gate runs it: every field, kind, rule, check id, test id and exception link is real, and every painter.jsonl field of its type and case), `brief OUT DUMP` (writes the next review brief), `md`, `add '<json>'`, `add-bench '<json>'`. |
| `../critic/critic.mjs` | The critic. The gate's sweep is every kind, size and means at seeds 1 and 2, plus each worn-down condition at one size (249 places with the crypts, about a minute). `--full` for the wider sweep before a review round, `--baseline` to accept the current warn counts, `--json FILE` for every hit. |

**A rule that waits (0.12.0).** A rule at level fail may carry `waits: { <class>: "RP-n" }` and `facts: "RP-n"`: until that release is out (`releases` in rules.json: its title, and its version once known) the class's hits, and the places that lack the fact, are warnings counted as `<rule>/<class>` and `<rule>/<class> (no fact)`; after it they fail. When a release ships, take its waits off; test sr-9 fails until they are. `applies.crypts` runs a rule on crypts too.

The gate's tests command runs `ledger.py check`, then the critic, then the unit suite.

## The workflow

**After each review round** (the thread that fixes it):
1. Check each finding against the dump or the code, then add it with `ledger.py add` whatever the verdict, its kind set by hand.
2. Point it at the rule it broke (`rule`), or add a new rule at stage `seen-once` with `check.by: "eye"`. A fix that didn't hold gets a new line with `reopens`.
3. If it broke a rule the critic guards, fix the check first so it catches the case, then the generator.
4. A finding left on purpose gets `status` deferred or declined with a `reason`, and an exception when a critic rule would flag it.
5. Fix, run the critic (`--full`) and the suite.

**Promotion from seen-once to a critic check**, when any one holds: findings in two rounds point at the rule, or one reopens it; it was high; the owner said it (at once); or it is exact and cheap (a number or a word on the place). A new check starts at `warn` for one build (its count goes in the baseline), then `fail` once its threshold has proved right.

**Before each review round:** `python3 tools/ledger/ledger.py brief <out> <dump>` writes the brief: the job, the nine kinds, the rules still checked by eye, the guarded rules (report only if plainly broken), everything known and left on purpose (report only if worse), and the last round's fixes to confirm. The reviewer's reply comes one line a finding, ready for `ledger.py add`.

**Planning a new kind of building:** read the nine kinds in `rules.json` (or `LEDGER.md`) and plan against each before the first layout.

## The painter benchmark

The checks above judge the layouts; the painter benchmark judges the painter's words (docs/features/bench.md). Google's image model is random, so a prompt change is measured on nine fixed cases (`tools/bench/cases.json`), each painted several times; every sample is kept in the painting store, so it is paid once ever.

**When to run it:** after any change to a case's words (the painter's prompt or the look's), before the build ships. The unit test `pb-gate` fails until the changed case has a new line, or `tools/bench/waivers.json` holds the new words' hash with a reason (`{ case, prompt, reason, date }`).

**How a line is added:** on a GM's page, `api.bench.setup()`, then `api.bench.run({ cases: ["<case>"], n: 5, batch: true })` (it returns at once; `api.bench.status()` follows it). Judge the pictures by eye from `api.bench.sheet("<case>")` and write the labels (`{ "<case>/<sample>": { bad, added, doubled, moved, missing, swapped, spill, note } }`); `api.bench.lines({ labels, note })` gives one line a case, and `python3 tools/ledger/ledger.py add-bench '<line>'` checks and appends each. `ledger.py md` shows each case's latest line and the one before it in LEDGER.md.

**Fix lines (0.9.0, slice C):** `api.bench.fixes({ from: "<run>" })` asks the round-2 fix of every sample of that run the build would repaint, once a way (plain, contain, mask; docs/features/mask.md); its `lines()` give one line a case a way, each with the optional set `way`, `majorBefore`, `lost`, `keptSecond` (all four or none). `pb-gate` holds only the lines without a way: a fix line measures fix words, not the case's.
