# Rebuild public/catalogue/checks.json (the home-screen example) and tryons/index.json from the saved try-ons.
# usage: uv run -q --with playwright python3 eval/build_checks.py <example_id> <ledger.jsonl>
import json, os, sys, subprocess, glob
ex_id, ledger = sys.argv[1], sys.argv[2]
G = {g['id']: g for g in json.load(open('public/catalogue/garments.json'))}
ids = sorted(os.path.basename(f)[:-4] for f in glob.glob('public/catalogue/tryons/p*_g*.jpg'))
json.dump(ids, open('public/catalogue/tryons/index.json', 'w'))
lat = {}
for l in open(ledger):
    r = json.loads(l)
    if r.get('status') == 'success' and r['person'].startswith('p') and r['garment'].startswith('g'):
        lat[r['person'][:-4] + '_' + r['garment'][:-4]] = r['latency_s']
cases = [{'id': i, 'person': '/public/catalogue/people/%s.jpg' % i.split('_')[0], 'garment': '/public/catalogue/garments/%s.jpg' % i.split('_')[1], 'tryon': '/public/catalogue/tryons/%s.jpg' % i, 'meta': G[i.split('_')[1]]} for i in [ex_id]]
json.dump(cases, open('eval/checks_cases.json', 'w'))
subprocess.run([sys.executable, 'eval/run_harness.py', '/eval/checks_cases.json', '/tmp/checks_out'], check=True)
res = {r['id']: r for r in json.load(open('/tmp/checks_out/results.json'))}
r = res[ex_id]; x = r['result']
ex = {'person': ex_id.split('_')[0], 'garment': ex_id.split('_')[1], 'w': x['w'], 'h': x['h'], 'colour': x['colour'], 'fit': x['fit'], 'ms': x['ms'], 'text': r['text'] + ' This is a saved try-on.', 'latency': lat.get(ex_id, 0)}
json.dump({'example': ex}, open('public/catalogue/checks.json', 'w'), indent=1)
subprocess.run(['convert', 'public/catalogue/tryons/%s.jpg' % ex_id, '-resize', '640x', '-strip', '-quality', '80', 'public/catalogue/home.jpg'], check=True)
print('example', ex_id, r['text'])
