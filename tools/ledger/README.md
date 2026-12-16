# The learning ledger and the critic

Every review finding is kept, sorted by the kind of mistake it was, and turned into a rule; the rules that can be checked by a script are checked on every build, so a mistake a review taught can't come back. The owner asked for this on 2026-12-16 ("a learning model so that you keep improving every time"): a trained model was ruled out (too few findings, and every fix must be an exact rule), this was built instead.

| File | What it is |
|---|---|
| `findings.jsonl` | One line per finding, added at the end only, never rewritten: `id`, `round`, `date`, `source` (fable, owner, critic, live), `severity`, `kind` (K1 to K9), `said`, `verdict`, `status` (fixed, deferred, declined, accepted, not-a-fault), `build`, and where known `rule`, `reopens`, `fix`, `reason`. A correction is a new line that `reopens` the old one. |
| `rules.json` | The kinds of mistake (K1 to K9, each a one-line principle for planning a new kind of building) and one entry per rule: what it says, what guards it (`check.by`: `critic` with its check id, `unit` with a test id in `tools/test/unit.mjs`, or `eye`), `level` (fail or warn), `stage` (seen-once, automated, retired), `params` (every threshold and word list), `taught` (the findings behind it). |
| `exceptions.json` | Accepted cases: rule, place key (`kind/size/means/condition/seed`), the measured value accepted, the finding that accepted it, the reason. |
| `baseline.json` | The warn count per rule on the gate's sweep; the critic fails when one rises. |
| `LEDGER.md` | Written by `ledger.py md` for people to read; never edited by hand. |
| `ledger.py` | `check` (the gate runs it: every field, kind, rule, check id, test id and exception link is real), `brief OUT DUMP` (writes the next review brief), `md`, `add '<json>'`. |
| `../critic/critic.mjs` | The critic. The gate's sweep is every kind, size and means at seeds 1 and 2, plus each worn-down condition at one size (189 places, about 30 s). `--full` for the wider sweep before a review round, `--baseline` to accept the current warn counts, `--json FILE` for every hit. |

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
