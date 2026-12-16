#!/usr/bin/env python3
"""The learning ledger's tools (no packages; Python 3).

  python3 tools/ledger/ledger.py check          validate findings, rules and exceptions (the gate runs this)
  python3 tools/ledger/ledger.py brief OUT DUMP write the next review brief for a reviewer reading DUMP
  python3 tools/ledger/ledger.py md             rewrite tools/ledger/LEDGER.md (for people; never edit it by hand)
  python3 tools/ledger/ledger.py add '<json>'   add one finding line (checked first)

See tools/ledger/README.md for the workflow."""
import json, os, re, sys
from collections import Counter, defaultdict

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
FIELDS = {'id', 'round', 'date', 'source', 'severity', 'kind', 'said', 'verdict', 'status', 'build'}
SEV = {'high', 'medium', 'low'}; VERDICT = {'true', 'part', 'not-a-fault', 'to-check'}
STATUS = {'fixed', 'deferred', 'declined', 'accepted', 'not-a-fault'}; SOURCE = {'fable', 'owner', 'critic', 'live'}

def load():
    with open(os.path.join(HERE, 'rules.json')) as f: R = json.load(f)
    with open(os.path.join(HERE, 'exceptions.json')) as f: X = json.load(f)
    F = []
    with open(os.path.join(HERE, 'findings.jsonl')) as f:
        for n, line in enumerate(f, 1):
            if line.strip(): F.append((n, json.loads(line)))
    return R, X, F

def problems(R, X, F):
    out, ids = [], set()
    kinds = set(R['kinds']); rule_ids = {r['id'] for r in R['rules']}
    critic = open(os.path.join(ROOT, 'tools/critic/critic.mjs')).read()
    units = open(os.path.join(ROOT, 'tools/test/unit.mjs')).read()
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
        if c.get('by') == 'unit' and f't("{c.get("id")} ' not in units: out.append(f'rules.json {r["id"]}: unit test {c.get("id")} not in unit.mjs')
        if c.get('by') not in ('critic', 'unit', 'eye'): out.append(f'rules.json {r["id"]}: check.by must be critic, unit or eye')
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
    L.append('One line a finding: `severity | kind (K1 to K9) | place | what is wrong, with the pieces and positions | new, or breaks R-..., or reopens F-...`. Then a short list of what you looked at and found right. Under 900 words.')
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
    L += ['', '## Findings not fixed', '']
    for o in Fd:
        if o['status'] != 'fixed': L.append(f'- {o["id"]} ({o["kind"]}, {o["status"]}): {o["said"][:240]}')
    with open(os.path.join(HERE, 'LEDGER.md'), 'w') as f: f.write('\n'.join(L) + '\n')
    print('LEDGER.md written')

if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'check'
    R, X, F = load()
    if cmd == 'check':
        p = problems(R, X, F)
        for x in p: print(x)
        print(f'ledger: {len(F)} findings, {len(R["rules"])} rules, {len(X["exceptions"])} exceptions, {len(p)} problems')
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
    else: print(__doc__); sys.exit(2)
