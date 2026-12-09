"""Score the try-on vs shop-photo check (compare_prompt.json) on 20 real Clothsy try-ons.
Truth: a detail counts as changed when both independent labellers (two Claude agents, each alone, never shown the check's output)
marked it changed, and as unchanged when both marked it unchanged. Details they disagree on are left out.
passes.json: 4 independent passes of the vision call over all 20 pairs (pass -> pair -> raw JSON answer).
The app takes two looks per pair and reports a detail as changed if either look says so (server.mjs, compareOut),
so passes 0+1 and 2+3 are scored as two runs of the app. passes_temp0.json is the same at temperature 0 (worse, not used)."""
import json, os, sys
D = os.path.dirname(os.path.abspath(__file__))
A = json.load(open(os.path.join(D, 'labels_a.json'))); B = json.load(open(os.path.join(D, 'labels_b.json')))
P = json.load(open(os.path.join(D, sys.argv[1] if len(sys.argv) > 1 else 'passes.json')))
F = json.load(open(os.path.join(D, '..', '..', 'compare_prompt.json')))['fields']
def flags(o, fields):
    return {f for f in fields if o and isinstance(o.get(f), dict) and o[f].get('same') is False and o[f].get('shop') and 'not visible' not in str(o[f]['shop']).lower()}
def score(get):
    c = m = ff = un = 0
    for k in A:
        fl = get(k)
        for f in F:
            if A[k][f] and B[k][f]: c += f in fl; m += f not in fl
            elif not A[k][f] and not B[k][f]: un += 1; ff += f in fl
    return {'caught': c, 'missed': m, 'false_flags': ff, 'unchanged_details': un}
def add(rs): return {k: sum(r[k] for r in rs) for k in rs[0]}
app_runs = [score(lambda k, a=a, b=b: flags(P[a][k], F) | flags(P[b][k], F)) for a, b in (('0', '1'), ('2', '3'))]
single = [score(lambda k, p=p: flags(P[p][k], F)) for p in sorted(P)]
# length: asked in the prompt, not reported by the app
lf = [(p, k) for p in P for k in A if 'length' in flags(P[p][k], ['length'])]
out = {'n_pairs': len(A), 'fields': F, 'agreed_changes_per_run': sum(1 for k in A for f in F if A[k][f] and B[k][f]),
       'app_two_runs': add(app_runs), 'app_runs': app_runs, 'single_look_four_passes': add(single),
       'length_flags_four_passes': len(lf), 'length_flags_labellers_both_unchanged': sum(1 for p, k in lf if not A[k]['length'] and not B[k]['length']),
       'labeller_detail_agreement': sum(A[k][f] == B[k][f] for k in A for f in F), 'labeller_details_total': len(A) * len(F)}
json.dump(out, open(os.path.join(D, 'score.json'), 'w'), indent=1); print(json.dumps(out))
