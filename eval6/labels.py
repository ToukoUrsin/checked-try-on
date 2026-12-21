# Applies the eval6 museum-label rule (PROTOCOL.md) to each cached record -> eval6/labels_rule.json.
# The hand check is added separately in eval6/labels.json ("check": ok|ambiguous, "why").
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from common import cases, museum_rule, fam_of
def desc(d):
    r = d['response']
    if 'rows' in r: r = next(x for x in r['rows'] if x['url'].endswith(':' + ID))
    notes = r['content']['freetext'].get('notes', [])
    return ' '.join(n['content'] for n in notes if n['label'] == 'Description'), r['title']
out = {}
for ID in sorted({c['edan'] for c in cases()}):
    D, title = desc(json.load(open(f'eval6/si/{ID}.json')))
    r = museum_rule(D); fams = sorted(set().union(*[fam_of(w) for w in r['words']])) if r['words'] else []
    out[ID] = {'garment': next(c['garment'] for c in cases() if c['edan'] == ID), 'museum_title': title, **r, 'families': fams, 'description': D}
json.dump(out, open('eval6/labels_rule.json', 'w'), indent=1)
for k, v in out.items(): print(v['garment'], k, v['rule'], v['words'], v['families'], '|', v['sentence1'][:150])
