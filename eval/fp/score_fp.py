# Score S (Checked Try-On read-out) vs G (generic AI description) against Fashionpedia's human attribute labels.
# Pre-registered: hem coarse class + sleeve class; a fact counts only if the text states it and it matches; per-case score = mean of the two facts;
# paired bootstrap 95% CI of S - G. Texts were coded blind (arm hidden, shuffled) by two coders; disagreements count as "not stated".
import json, random, sys
D = sys.argv[1] if len(sys.argv) > 1 else 'eval/fp'
cases = json.load(open(D + '/cases.json')); key = json.load(open(D + '/ext_key.json'))
c1 = json.load(open(D + '/coder1.json')); c2 = json.load(open(D + '/coder2.json'))
HEM = {'above-the-hip (length)': {'waist or hips'}, 'hip (length)': {'waist or hips'}, 'micro (length)': {'thigh'}, 'mini (length)': {'thigh'},
       'above-the-knee (length)': {'knee'}, 'knee (length)': {'knee'}, 'below the knee (length)': {'knee', 'calf'}, 'maxi (length)': {'ankle or floor'}, 'floor (length)': {'ankle or floor'}}
SLV = {'short (length)': 'short', 'elbow-length': 'elbow', 'three quarter (length)': 'three-quarter', 'wrist-length': 'long'}
truth = {}
for c in cases:
    hl = [x for x in c['garm_len'] if x in HEM]
    sl = 'sleeveless' if not c['sleeve_len'] else SLV.get(c['sleeve_len'][0])
    truth[c['file'][:-4]] = (HEM[hl[0]] if hl else None, sl)
coded = {}
agree = {'hem': 0, 'sleeve': 0}
for t, k in key.items():
    v = {}
    for f in ('hem', 'sleeve'):
        a, b = c1[t][f], c2[t][f]; agree[f] += a == b; v[f] = a if a == b else 'not stated'
    coded[(k['cid'], k['arm'])] = v
rows = []
for cid, (th, ts) in truth.items():
    r = {'id': cid}
    for arm in ('S', 'G'):
        v = coded[(cid, arm)]
        r[arm + '_hem'] = int(th is not None and v['hem'] in th); r[arm + '_slv'] = int(ts is not None and v['sleeve'] == ts)
        r[arm + '_hem_stated'] = int(v['hem'] != 'not stated'); r[arm + '_slv_stated'] = int(v['sleeve'] != 'not stated')
        r[arm] = (r[arm + '_hem'] + r[arm + '_slv']) / 2
    rows.append(r)
def boot(d, n=10000, seed=7):
    rnd = random.Random(seed); N = len(d); bs = sorted(sum(d[rnd.randrange(N)] for _ in range(N)) / N for _ in range(n))
    return sum(d) / N, bs[int(0.025 * n)], bs[int(0.975 * n) - 1]
out = {'n_cases': len(rows), 'coder_agreement': {f: round(agree[f] / len(key), 3) for f in agree}}
for name, ks, kg in [('both_facts', 'S', 'G'), ('hem', 'S_hem', 'G_hem'), ('sleeve', 'S_slv', 'G_slv')]:
    m, lo, hi = boot([r[ks] - r[kg] for r in rows])
    out[name] = {'S_pct': round(100 * sum(r[ks] for r in rows) / len(rows), 1), 'G_pct': round(100 * sum(r[kg] for r in rows) / len(rows), 1),
                 'diff_pp': round(100 * m, 1), 'ci95_pp': [round(100 * lo, 1), round(100 * hi, 1)], 'ci_excludes_zero': lo > 0 or hi < 0}
for arm in ('S', 'G'):
    out[arm + '_stated'] = {'hem': sum(r[arm + '_hem_stated'] for r in rows), 'sleeve': sum(r[arm + '_slv_stated'] for r in rows)}
    out[arm + '_right_when_stated'] = {'hem': f"{sum(r[arm + '_hem'] for r in rows)}/{sum(r[arm + '_hem_stated'] for r in rows)}", 'sleeve': f"{sum(r[arm + '_slv'] for r in rows)}/{sum(r[arm + '_slv_stated'] for r in rows)}"}
out['rows'] = rows
print(json.dumps(out, indent=1))
