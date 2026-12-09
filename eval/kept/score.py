"""Score the try-on vs shop-photo check (compare_prompt.json) on 20 real Clothsy try-ons.
Truth: a field counts as changed when both blind labellers (two Claude agents, each alone, never shown the check's output)
marked it changed, and as unchanged when both marked it unchanged. Fields they disagree on are left out.
check.json is one run of the app's /api/compare on each pair (the same code path a visitor uses)."""
import json, os
D = os.path.dirname(os.path.abspath(__file__))
A = json.load(open(os.path.join(D, 'labels_a.json'))); B = json.load(open(os.path.join(D, 'labels_b.json'))); C = json.load(open(os.path.join(D, 'check.json')))
F = json.load(open(os.path.join(D, '..', '..', 'compare_prompt.json')))['fields']
caught = missed = false_flag = clean_ok = 0; pairs_changed = pairs_caught = pairs_clean = pairs_clean_quiet = 0; length_flags = length_wrong = 0; rows = []
for k in sorted(C):
    flagged = {x['field'] for x in C[k]['changed']}
    agreed = {f for f in F if A[k][f] and B[k][f]}; agreed_same = {f for f in F if not A[k][f] and not B[k][f]}
    caught += len(agreed & flagged); missed += len(agreed - flagged); false_flag += len(agreed_same & flagged); clean_ok += len(agreed_same - flagged)
    if agreed: pairs_changed += 1; pairs_caught += bool(agreed & flagged)
    if len(agreed_same) == len(F): pairs_clean += 1; pairs_clean_quiet += not (flagged & set(F))
    rows.append({'pair': k, 'labellers_agree_changed': sorted(agreed), 'check_flagged': sorted(flagged & set(F))})
# length (asked in the prompt, not reported by the app): how its flags compared with the labellers
lf = [k for k in C if any(x['field'] == 'length' for x in C[k]['changed'])]
out = {'length_flags': len(lf), 'length_flags_both_labellers_said_unchanged': sum(not A[k]['length'] and not B[k]['length'] for k in lf),'n_pairs': len(C), 'fields': F, 'agreed_changes': caught + missed, 'caught': caught, 'missed': missed,
       'false_flags_on_agreed_unchanged': false_flag, 'agreed_unchanged_fields': false_flag + clean_ok,
       'pairs_with_agreed_change': pairs_changed, 'pairs_caught': pairs_caught, 'pairs_all_unchanged': pairs_clean, 'pairs_all_unchanged_no_flag': pairs_clean_quiet,
       'labeller_field_agreement': sum(A[k][f] == B[k][f] for k in C for f in F), 'labeller_fields_total': len(C) * len(F), 'rows': rows}
json.dump(out, open(os.path.join(D, 'score.json'), 'w'), indent=1)
print({k: v for k, v in out.items() if k != 'rows'})
