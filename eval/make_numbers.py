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
a = k['app_two_runs']; r = k['app_runs']
k['caught_pct'] = round(100 * a['caught'] / (a['caught'] + a['missed']))
n['kept'] = k
n['home_kept'] = (f"On {k['n_pairs']} real Clothsy try-ons, two AI labellers (Claude agents, each working alone) both marked {k['agreed_changes_per_run']} changes. In two separate runs the check caught "
                  f"{r[0]['caught']} and {r[1]['caught']} of them ({k['caught_pct']}%), with {r[0]['false_flags']} false alarm in {r[0]['unchanged_details']} unchanged details each run.")
n['home'] = (f"Tested on {t['n']} fashion photos labelled by people: this read-out got {round(t['ours_pct'])}% of lengths and sleeves right. "
             f"A general AI photo description got {round(t['generic_pct'])}%; in {t['generic_no_hem']} of the {t['n']} photos it never said where the garment ends.")
v0 = json.load(open('eval5/score.json')); v = json.load(open('eval5/score_v6_test.json')); vf = json.load(open('eval5/score_v6_fresh2_fresh3.json')); vc = json.load(open('eval5/cases.json'))['counts']; vs = v['c1']
n['vizwiz'] = {'source': 'VizWiz VQA (Gurari et al., CVPR 2018), CC BY 4.0', 'questions_all': vc['all_questions'], 'clothing': vc['clothing'], 'clothing_colour': vc['clothing_colour'],
  'colour_share_pct': round(100 * vc['clothing_colour'] / vc['clothing']),
  'test_n': v['n_test'], 'test_U': v['n_U'], 'test_A': v['n_A'], 'model': 'gpt-6-luna',
  'ours': vs['ours'], 'plain': vs['plain'], 'diff_wrong': vs['diff_wrong'], 'ci95_diff_wrong': vs['ci95_diff_wrong'],
  'diff_right_A_pp': vs['diff_right_A_pp'], 'ci95_diff_right_A_pp': vs['ci95_diff_right_A_pp'], 'coders_agree': v['coder_agreement'], 'prompt': 'ask_prompt.json v6',
  'first_run': {'prompt': 'v3 (pre-registered, eval5/ask_prompt_v3.json)', 'ours': v0['c1']['ours'], 'plain': v0['c1']['plain'], 'ci95_diff_wrong': v0['c1']['ci95_diff_wrong'], 'diff_right_A_pp': v0['c1']['diff_right_A_pp'], 'ci95_diff_right_A_pp': v0['c1']['ci95_diff_right_A_pp']},
  'fresh': {'n': vf['n_test'], 'ours': vf['c1']['ours'], 'plain': vf['c1']['plain'], 'diff_wrong': vf['c1']['diff_wrong'], 'ci95_diff_wrong': vf['c1']['ci95_diff_wrong'], 'diff_right_A_pp': vf['c1']['diff_right_A_pp'], 'ci95_diff_right_A_pp': vf['c1']['ci95_diff_right_A_pp']}}
z = n['vizwiz']
n['home_vizwiz'] = (f"{z['clothing']:,} of the questions blind people sent to sighted helpers with a photo were about clothes; {z['clothing_colour']:,} asked the colour (VizWiz). "
  f"On {z['fresh']['n']} of those real questions, not the 332 its prompt was revised against, this named a wrong colour {z['fresh']['ours']['wrong_total']} times; the same AI asked plainly, {z['fresh']['plain']['wrong_total']}.")
e6 = json.load(open('eval6/score.json')); a6 = e6['a_measured']; b6 = e6['b_heard']
n['eval6'] = {'source': 'Smithsonian NMAAHC catalogue Descriptions (Open Access, CC0)', 'n_tryons': e6['n_tryons'], 'n_garments': e6['n_garments'], 'left_out': len(e6['left_out']), 'model': 'gpt-6-luna',
  'measured_tryon': a6['tryon'], 'measured_shop': a6['shop'], 'shop_refused': a6['shop_refused'], 'tryon_refused': a6['tryon_refused'],
  'diff_tryon_minus_shop_pp': a6['diff_tryon_minus_shop_pp'], 'ci95_diff_pp': a6['ci95_diff_pp'], 'shop_in_tryon_out': a6['shop_only'], 'both_measured': a6['both_measured'],
  'app': b6['app_served_vs_plain']['app'], 'plain': b6['app_served_vs_plain']['plain'], 'diff_app_minus_plain_pp': b6['app_served_vs_plain']['diff_pp'], 'ci95_app_minus_plain_pp': b6['app_served_vs_plain']['ci95_diff_pp'],
  'app_fresh': b6['app_fresh_vs_plain']['app'], 'ci95_app_fresh_minus_plain_pp': b6['app_fresh_vs_plain']['ci95_diff_pp']}
json.dump(n, open('public/numbers.json', 'w'), indent=1); print(json.dumps(n, indent=1))