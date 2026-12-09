# Builds public/numbers.json: every number the app, README, film and submission show comes from here.
import json
s = json.load(open('eval/fp/score.json'))
ex = json.load(open('public/catalogue/checks.json'))['example']
b, h, sl = s['both_facts'], s['hem'], s['sleeve']
gh_missing = s['n_cases'] - s['G_stated']['hem']
n = {
 'test': {'n': s['n_cases'], 'source': 'Fashionpedia val2020 (human attribute labels, CC BY 4.0 annotations)', 'model': 'gpt-6-luna',
          'ours_pct': b['S_pct'], 'generic_pct': b['G_pct'], 'diff_pp': b['diff_pp'], 'ci95_pp': b['ci95_pp'],
          'hem_ours_pct': h['S_pct'], 'hem_generic_pct': h['G_pct'], 'sleeve_ours_pct': sl['S_pct'], 'sleeve_generic_pct': sl['G_pct'],
          'generic_no_hem': gh_missing, 'generic_no_sleeve': s['n_cases'] - s['G_stated']['sleeve'],
          'ours_hem_right': s['S_right_when_stated']['hem'], 'generic_hem_right_when_stated': s['G_right_when_stated']['hem']},
 'example': {'latency_s': ex['latency']},
}
t = n['test']
n['clothsy_tryons'] = json.load(open('eval/prov_check.json'))
k = json.load(open('eval/kept/score.json')); k.pop('rows', None)
n['kept'] = k
n['home_kept'] = (f"Checked on {k['n_pairs']} real Clothsy try-ons: it caught {k['caught']} of the {k['agreed_changes']} changes that two blind AI labellers both saw, "
                  f"and flagged nothing on the {k['pairs_all_unchanged']} try-ons they both called unchanged.")
n['home'] = (f"Tested on {t['n']} fashion photos labelled by people: this read-out got {round(t['ours_pct'])}% of lengths and sleeves right. "
             f"A general AI photo description got {round(t['generic_pct'])}%; in {t['generic_no_hem']} of the {t['n']} photos it never said where the garment ends.")
json.dump(n, open('public/numbers.json', 'w'), indent=1); print(json.dumps(n, indent=1))
