# Scores eval5 from the two blind coders' codes (coder_c1.json, coder_c2.json) and the VizWiz helpers' answers.
import json, re, random, sys
# usage: python3 eval5/score.py [KEY C1 C2 SPLIT OUT]  (defaults: the first, pre-registered v3 run)
A = sys.argv[1:] + [None] * 5
KEYF, C1F, C2F, SPLIT, OUTF = A[0] or 'eval5/coder_key.json', A[1] or 'eval5/coder_c1.json', A[2] or 'eval5/coder_c2.json', A[3] or 'test', A[4] or 'eval5/score.json'
cases = {c['image']: c for c in json.load(open('eval5/cases.json'))['cases'] if c['split'] in SPLIT.split(',')}
key = [k for k in json.load(open(KEYF)) if k.get('split', 'test') in SPLIT.split(',')]
FAM = {'black': ['black', 'charcoal', 'ebony', 'jet'], 'white': ['white', 'ivory', 'cream', 'off white', 'off-white', 'eggshell'], 'grey': ['grey', 'gray', 'silver', 'charcoal', 'heather', 'slate', 'ash'],
 'brown': ['brown', 'tan', 'beige', 'khaki', 'camel', 'chocolate', 'taupe', 'cream', 'rust', 'mocha', 'coffee', 'sand', 'nude', 'bronze', 'copper', 'brownish'],
 'red': ['red', 'maroon', 'burgundy', 'crimson', 'wine', 'rust', 'brick', 'scarlet', 'cherry', 'oxblood', 'reddish'], 'pink': ['pink', 'rose', 'salmon', 'fuchsia', 'fuschia', 'magenta', 'mauve', 'coral', 'blush', 'pinkish', 'hot pink'],
 'orange': ['orange', 'coral', 'rust', 'peach', 'apricot', 'tangerine', 'orangish'], 'yellow': ['yellow', 'gold', 'golden', 'mustard', 'lemon', 'yellowish'],
 'green': ['green', 'olive', 'lime', 'teal', 'mint', 'khaki', 'sage', 'emerald', 'forest', 'greenish', 'army'],
 'blue': ['blue', 'navy', 'teal', 'turquoise', 'aqua', 'denim', 'cyan', 'indigo', 'cobalt', 'royal', 'sky', 'bluish', 'periwinkle'],
 'purple': ['purple', 'violet', 'lilac', 'lavender', 'lavendar', 'plum', 'mauve', 'magenta', 'burgundy', 'maroon', 'puce', 'purplish', 'periwinkle']}
def fams(t):
    t = (t or '').lower(); return {f for f, ws in FAM.items() if any(re.search(r'\b' + re.escape(w) + r'\b', t) for w in ws)}
def good_fams(c):
    n = {}
    for a in c['answers']:
        for f in fams(a): n[f] = n.get(f, 0) + 1
    return {f for f, k in n.items() if k >= 3}
def outcome(c, code):
    if code['refused']: return 'refused'
    if c['set'] == 'U': return 'stated'          # most helpers could not tell: any colour stated is unsupported
    return 'right' if fams(code['colour']) & good_fams(c) else 'wrong'
def table(codes):
    res = {}
    for k in key:
        c = cases[k['img']]; res.setdefault(k['img'], {})[k['arm']] = outcome(c, codes[k['id']])
    return res
def summary(res):
    s = {}
    for arm in ('ours', 'plain'):
        U = [res[i][arm] for i in res if cases[i]['set'] == 'U']; A = [res[i][arm] for i in res if cases[i]['set'] == 'A']
        s[arm] = {'U_n': len(U), 'U_stated': U.count('stated'), 'U_refused': U.count('refused'), 'A_n': len(A), 'A_right': A.count('right'), 'A_wrong': A.count('wrong'), 'A_refused': A.count('refused')}
        s[arm]['wrong_total'] = s[arm]['U_stated'] + s[arm]['A_wrong']
    return s
def boot(res, f, n=10000, seed=1):
    ids = list(res); rnd = random.Random(seed); vals = []
    for _ in range(n):
        smp = [rnd.choice(ids) for _ in ids]; vals.append(sum(f(res[i]) for i in smp))
    vals.sort(); return [vals[int(0.025 * n)], vals[int(0.975 * n)]]
c1 = json.load(open(C1F)); c2 = json.load(open(C2F))
out = {}
for name, codes in (('c1', c1), ('c2', c2)):
    res = table(codes); s = summary(res)
    wrong = lambda r: (r['ours'] in ('stated', 'wrong')) - (r['plain'] in ('stated', 'wrong'))
    Aids = {i: r for i, r in res.items() if cases[i]['set'] == 'A'}
    right = lambda r: (r['ours'] == 'right') - (r['plain'] == 'right')
    lo, hi = boot(Aids, right)
    s['diff_wrong'] = s['ours']['wrong_total'] - s['plain']['wrong_total']; s['ci95_diff_wrong'] = boot(res, wrong)
    s['diff_right_A_pp'] = round(100 * (s['ours']['A_right'] - s['plain']['A_right']) / len(Aids), 1); s['ci95_diff_right_A_pp'] = [round(100 * lo / len(Aids), 1), round(100 * hi / len(Aids), 1)]
    out[name] = s
agree = sum(1 for k in key if c1[k['id']]['refused'] == c2[k['id']]['refused'] and (c1[k['id']]['refused'] or fams(c1[k['id']]['colour']) == fams(c2[k['id']]['colour'])))
out['coder_agreement'] = {'same_code': agree, 'n': len(key)}
# headline: c1 and c2 must agree in sign and CI; report both
out['n_test'] = len(cases); out['n_U'] = sum(1 for c in cases.values() if c['set'] == 'U'); out['n_A'] = len(cases) - out['n_U']
json.dump(out, open(OUTF, 'w'), indent=1); print(json.dumps(out, indent=1))
