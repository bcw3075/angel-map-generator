#!/usr/bin/env python3
"""The learning ledger's tools (no packages; Python 3).

  python3 tools/ledger/ledger.py check          validate findings, rules and exceptions (the gate runs this)
  python3 tools/ledger/ledger.py brief OUT DUMP write the next review brief for a reviewer reading DUMP
  python3 tools/ledger/ledger.py md             rewrite tools/ledger/LEDGER.md (for people; never edit it by hand)
  python3 tools/ledger/ledger.py add '<json>'   add one finding line (checked first)
  python3 tools/ledger/ledger.py add-bench '<json>'   add one painter benchmark line to painter.jsonl (checked first)

See tools/ledger/README.md for the workflow."""
import json, os, re, sys
from collections import Counter, defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
FIELDS = {'id', 'round', 'date', 'source', 'severity', 'kind', 'said', 'verdict', 'status', 'build'}
SEV = {'high', 'medium', 'low'}; VERDICT = {'true', 'part', 'not-a-fault', 'to-check'}
STATUS = {'fixed', 'deferred', 'declined', 'accepted', 'not-a-fault'}; SOURCE = {'fable', 'owner', 'critic', 'live', 'review'}

def load():
    with open(os.path.join(HERE, 'rules.json')) as f: R = json.load(f)
    with open(os.path.join(HERE, 'exceptions.json')) as f: X = json.load(f)
    F = []
    with open(os.path.join(HERE, 'findings.jsonl')) as f:
        for n, line in enumerate(f, 1):
            if line.strip(): F.append((n, json.loads(line)))
    return R, X, F

# 0.9.0 (cheaper painting): the painter benchmark's lines (painter.jsonl), one per case per run, added at the end only
CM = ('tp', 'fp', 'tn', 'fn'); TRUTH = ('bad', 'added', 'doubled', 'moved', 'missing', 'swapped', 'spill')
def _num(v): return isinstance(v, (int, float)) and not isinstance(v, bool)
def _int(v): return isinstance(v, int) and not isinstance(v, bool) and v >= 0
def _str(v): return isinstance(v, str)
def _opt(f): return lambda v: v is None or f(v)
def _cm(v): return isinstance(v, dict) and set(v) == set(CM) and all(_int(v[k]) for k in CM)
def _truth(v): return isinstance(v, dict) and set(v) == set(TRUTH) and all(_num(v[k]) and v[k] >= 0 for k in TRUTH)
BENCH = {'date': lambda v: _str(v) and re.fullmatch(r'\d{4}-\d{2}-\d{2}', v), 'build': _str, 'run': lambda v: _str(v) and v != '', 'case': _str,
         'prompt': lambda v: _str(v) and re.fullmatch(r'[0-9a-f]{16}', v), 'model': _str, 'thinking': _opt(_str), 'batch': lambda v: isinstance(v, bool),
         'n': lambda v: _int(v) and v > 0, 'failed': _int, 'repaint': _opt(_int), 'runsMean': _opt(_num), 'majorMean': _opt(_num),
         'added': _opt(_int), 'doubled': _opt(_int), 'moved': _opt(_int), 'missing': _opt(_int), 'spillOver': _opt(_int), 'dollars': lambda v: _num(v) and v >= 0,
         'labelled': _int, 'truth': _opt(_truth), 'pixel': _opt(_cm), 'look': _opt(_cm), 'note': _str}
# 0.9.0 (cheaper painting, slice C): a fix run's line (one a case a way) also carries its way and the fix's own numbers; a plain line has none
WAYS = ('plain', 'contain', 'mask')
BENCH_FIX = {'way': lambda v: v in WAYS, 'majorBefore': _opt(_num), 'lost': _opt(_num), 'keptSecond': _opt(lambda v: _num(v) and 0 <= v <= 1)}
# castles part 3, run 2: a run painted on a model chosen for it (not the bridge's own) names it; a line without it is the bridge's own model's
# 0.9.1 (independent review, L5): a draft run's samples the PC's painter didn't paint (the photograph stood in), left out of every number
BENCH_OPT = {'asked': lambda v: _str(v) and v != '', 'standIns': lambda v: _int(v) and v > 0}

def bench_cases():
    with open(os.path.join(ROOT, 'tools/bench/cases.json')) as f: return json.load(f)['cases']

def load_bench():
    B = []
    with open(os.path.join(HERE, 'painter.jsonl')) as f:
        for n, line in enumerate(f, 1):
            if line.strip(): B.append((n, json.loads(line)))
    return B

def bench_problems(B):
    out, cases = [], set(bench_cases())
    for n, o in B:
        if not isinstance(o, dict): out.append(f'painter.jsonl line {n}: not an object'); continue
        fix = set(BENCH_FIX) & set(o)
        miss, extra = set(BENCH) - set(o), set(o) - set(BENCH) - set(BENCH_FIX) - set(BENCH_OPT)
        if fix and fix != set(BENCH_FIX): miss |= set(BENCH_FIX) - fix
        if miss: out.append(f'painter.jsonl line {n}: missing {sorted(miss)}')
        if extra: out.append(f'painter.jsonl line {n}: unknown fields {sorted(extra)}')
        for k, ok in {**BENCH, **BENCH_FIX, **BENCH_OPT}.items():
            if k in o and not ok(o[k]): out.append(f'painter.jsonl line {n}: {k} {json.dumps(o[k])[:60]} is not of its type')
        if o.get('case') not in cases: out.append(f'painter.jsonl line {n}: case "{o.get("case")}" is not one of tools/bench/cases.json')
        if _int(o.get('failed')) and _int(o.get('n')) and o['failed'] > o['n']: out.append(f'painter.jsonl line {n}: more failed than painted')
        if _int(o.get('labelled')) and o['labelled'] > 0 and o.get('truth') is None: out.append(f'painter.jsonl line {n}: labelled but no truth')
    return out

def problems(R, X, F):
    out, ids = [], set()
    kinds = set(R['kinds']); rule_ids = {r['id'] for r in R['rules']}
    critic = open(os.path.join(ROOT, 'tools/critic/critic.mjs')).read()
    units = ''.join(open(os.path.join(ROOT, 'tools/test', f)).read() for f in ('unit.mjs', 'keep.mjs'))
    for n, o in F:
        miss = FIELDS - set(o)
        if miss: out.append(f'findings.jsonl line {n}: missing {sorted(miss)}')
        if o.get('id') in ids: out.append(f'findings.jsonl line {n}: {o.get("id")} twice')
        ids.add(o.get('id'))
        for k, allowed in (('severity', SEV), ('verdict', VERDICT), ('status', STATUS), ('source', SOURCE)):
            if o.get(k) not in allowed: out.append(f'findings.jsonl line {n}: {k} "{o.get(k)}" not one of {sorted(allowed)}')
        if o.get('kind') not in kinds: out.append(f'findings.jsonl line {n}: kind "{o.get("kind")}" unknown')
        if o.get('rule') and o['rule'] not in rule_ids: out.append(f'findings.jsonl line {n}: rule "{o["rule"]}" unknown')
        if o.get('reopens') and o['reopens'] not in ids: out.append(f'findings.jsonl line {n}: reopens "{o["reopens"]}", not an earlier finding')
    seen = set()
    for r in R['rules']:
        if r['id'] in seen: out.append(f'rules.json: {r["id"]} twice')
        seen.add(r['id'])
        if r.get('kind') not in kinds: out.append(f'rules.json {r["id"]}: kind unknown')
        c = r.get('check', {})
        if c.get('by') == 'critic' and not re.search(r'\b' + re.escape(c.get('id', '?')) + r':', critic): out.append(f'rules.json {r["id"]}: critic check {c.get("id")} not in critic.mjs')
        if c.get('by') == 'unit' and f't("{c.get("id")} ' not in units: out.append(f'rules.json {r["id"]}: unit test {c.get("id")} not in unit.mjs or keep.mjs')
        if c.get('by') not in ('critic', 'unit', 'eye'): out.append(f'rules.json {r["id"]}: check.by must be critic, unit or eye')
        for w in [*r.get('waits', {}).values(), *([r['facts']] if r.get('facts') else [])]:
            if w not in R.get('releases', {}): out.append(f'rules.json {r["id"]}: waits for "{w}", not one of its releases')
        for t in r.get('taught', []):
            if t not in ids and not re.fullmatch(r'F\d+', t): out.append(f'rules.json {r["id"]}: taught by "{t}", not a finding')
    for x in X['exceptions']:
        if x.get('rule') not in rule_ids: out.append(f'exceptions.json: rule "{x.get("rule")}" unknown')
        if x.get('finding') not in ids: out.append(f'exceptions.json: finding "{x.get("finding")}" unknown (every exception names the finding that accepted it)')
        if not x.get('reason'): out.append(f'exceptions.json {x.get("rule")} {x.get("place")}: no reason')
    return out

def brief(R, X, F, out_path, dump):
    rules = R['rules']; Fd = [o for _, o in F]
    eye = [r for r in rules if r['check']['by'] == 'eye']
    guarded = [r for r in rules if r['check']['by'] != 'eye']
    known = [o for o in Fd if o['status'] in ('deferred', 'declined', 'accepted', 'not-a-fault')]
    last = max(o['round'] for o in Fd) if Fd else 0
    lastfix = [o for o in Fd if o['round'] == last and o['status'] == 'fixed']
    L = []
    L.append('# Review: does each place make sense as the building it claims to be?\n')
    L.append(f'Read only {dump} (the model dump: each place, its rooms with their pieces, openings, yard pieces with positions; squares of 5 ft, y grows south) and this brief.\n')
    L.append('Judge each place as the building it claims to be, for its size, means and condition. Hunt for NEW problems first: what would make a player or GM see it as wrong? Report a finding only if you can point at the place and the pieces in the dump.\n')
    L.append('## The kinds of mistake (what earlier reviews taught)\n')
    for k, v in R['kinds'].items(): L.append(f'- **{k}** {v}')
    L.append('\n## Rules to check by eye (no script guards these yet)\n')
    for r in eye: L.append(f'- {r["id"]} ({r["kind"]}): {r["says"]}')
    L.append(f'\n## Rules a script already guards ({len(guarded)})\n')
    L.append('Report one only if a place plainly breaks it (the script is then wrong): ' + '; '.join(f'{r["id"]}: {r["says"]}' for r in guarded) + '\n')
    L.append('## Known, do not report again\n')
    L.append('These were judged before and left on purpose. Report one only if it is now worse than stated, or for a reason not given, citing its id.\n')
    by = defaultdict(list)
    for o in known: by[o['kind']].append(o)
    for k in sorted(by):
        for o in by[k]: L.append(f'- {o["id"]} ({o["status"]}): {o["said"][:300]}')
    if lastfix:
        L.append(f'\n## Round {last}\'s fixes: confirm they held\n')
        for o in lastfix: L.append(f'- {o["id"]}: {o["said"][:300]}')
    L.append('\n## Reply\n')
    L.append('One line a finding: `severity | kind (K1 to K12) | place | what is wrong, with the pieces and positions | new, or breaks R-..., or reopens F-...`. Then a short list of what you looked at and found right. Under 900 words.')
    with open(out_path, 'w') as f: f.write('\n'.join(L) + '\n')
    print(f'brief written: {out_path} ({len(eye)} rules by eye, {len(guarded)} guarded, {len(known)} known)')

def md(R, X, F):
    Fd = [o for _, o in F]; c = Counter(o['kind'] for o in Fd)
    L = ['# The learning ledger', '', 'Written by `python3 tools/ledger/ledger.py md`; never edit by hand. The workflow is in README.md.', '',
         f'{len(Fd)} findings, {len(R["rules"])} rules ({sum(1 for r in R["rules"] if r["check"]["by"] == "critic")} checked by the critic, {sum(1 for r in R["rules"] if r["check"]["by"] == "unit")} by a unit test, {sum(1 for r in R["rules"] if r["check"]["by"] == "eye")} by eye), {len(X["exceptions"])} exceptions.', '',
         '## Kinds of mistake', '', '| Kind | Findings | Principle |', '|---|---|---|']
    for k, v in R['kinds'].items(): L.append(f'| {k} | {c.get(k, 0)} | {v} |')
    L += ['', '## Rules', '', '| Rule | Kind | Guard | Level | Says |', '|---|---|---|---|---|']
    for r in R['rules']: L.append(f'| {r["id"]} | {r["kind"]} | {r["check"]["by"]} {r["check"].get("id", "")} | {r["level"]} | {r["says"]} |')
    L += ['', '## The painter benchmark', '', 'Per case its latest line and the one before it, so a change shows (tools/ledger/painter.jsonl; README.md says how a line is added).', '']
    B = [o for _, o in load_bench()]
    if not B: L.append('No benchmark lines yet.')
    else:
        L += ['| Case | Date | Run | Prompt | Batch | n | Failed | Repaint | Runs | Major | Added | Doubled | Moved | Missing | Spill over | $ | Labelled | Pixel tp/fp/tn/fn | Look tp/fp/tn/fn |', '|' + '---|' * 19]
        cm = lambda v: '/'.join(str(v[k]) for k in CM) if v else ''
        dash = lambda v: '' if v is None else v
        for c in bench_cases():
            for o in [o for o in B if o['case'] == c][-2:][::-1]:
                L.append(f'| {c}{" (" + o["way"] + ")" if o.get("way") else ""}{" [" + o["asked"] + "]" if o.get("asked") else ""} | {o["date"]} | {o["run"]} | {o["prompt"]} | {"yes" if o["batch"] else ""} | {o["n"]} | {o["failed"]} | {dash(o["repaint"])} | {dash(o["runsMean"])} | {dash(o["majorMean"])} | {dash(o["added"])} | {dash(o["doubled"])} | {dash(o["moved"])} | {dash(o["missing"])} | {dash(o["spillOver"])} | {o["dollars"]} | {o["labelled"]} | {cm(o["pixel"])} | {cm(o["look"])} |')
    L += ['', '## Findings not fixed', '']
    for o in Fd:
        if o['status'] != 'fixed': L.append(f'- {o["id"]} ({o["kind"]}, {o["status"]}): {o["said"][:240]}')
    with open(os.path.join(HERE, 'LEDGER.md'), 'w') as f: f.write('\n'.join(L) + '\n')
    print('LEDGER.md written')

if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'check'
    R, X, F = load()
    if cmd == 'check':
        B = load_bench(); p = problems(R, X, F) + bench_problems(B)
        for x in p: print(x)
        print(f'ledger: {len(F)} findings, {len(R["rules"])} rules, {len(X["exceptions"])} exceptions, {len(B)} benchmark lines, {len(p)} problems')
        sys.exit(1 if p else 0)
    elif cmd == 'brief': brief(R, X, F, sys.argv[2], sys.argv[3])
    elif cmd == 'md': md(R, X, F)
    elif cmd == 'add':
        o = json.loads(sys.argv[2])
        with open(os.path.join(HERE, 'findings.jsonl'), 'a') as f: f.write(json.dumps(o, ensure_ascii=False) + '\n')
        R, X, F = load(); p = problems(R, X, F)
        if p:
            lines = open(os.path.join(HERE, 'findings.jsonl')).read().splitlines()[:-1]
            open(os.path.join(HERE, 'findings.jsonl'), 'w').write('\n'.join(lines) + '\n')
            print('\n'.join(p)); print('not added'); sys.exit(1)
        print('added', o.get('id'))
    elif cmd == 'add-bench':
        o = json.loads(sys.argv[2]); p = bench_problems([(len(load_bench()) + 1, o)])
        if p: print('\n'.join(p)); print('not added'); sys.exit(1)
        with open(os.path.join(HERE, 'painter.jsonl'), 'a') as f: f.write(json.dumps(o, ensure_ascii=False) + '\n')
        print('added', o['case'], o['run'])
    else: print(__doc__); sys.exit(2)
