# eval6 scorer: Clothsy try-ons against the Smithsonian's own colour words (protocol eval6/PROTOCOL.md).
# python3 eval6/score.py -> eval6/score.json
import json, math, os, random, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from common import cases, iscc_fam, first_fams, any_fams
L = json.load(open('eval6/labels.json'))['labels']; MEAS = json.load(open('eval6/measured.json'))['rows']; M5 = json.load(open('eval4/measured5.json'))['rows']
RD = json.load(open('public/catalogue/readings.json')); AI = json.load(open('eval6/ai.json'))
def wilson(k, n, z=1.96):
    if n == 0: return [None, None]
    p = k / n; d = 1 + z * z / n; c = (p + z * z / (2 * n)) / d; h = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d
    return [round(100 * (c - h), 1), round(100 * (c + h), 1)]
def boot(rows, f, n=10000, seed=1):
    """paired bootstrap resampling garments; f(row) -> (a, b); returns 95% CI of 100*(sum a - sum b)/rows"""
    by = {}
    for r in rows: by.setdefault(r['garment'], []).append(r)
    gs = sorted(by); rnd = random.Random(seed); v = []
    for _ in range(n):
        smp = [r for g in (rnd.choice(gs) for _ in gs) for r in by[g]]
        v.append(100 * sum(f(r)[0] - f(r)[1] for r in smp) / len(smp))
    v.sort(); return [round(v[int(0.025 * n)], 1), round(v[int(0.975 * n)], 1)]
def share(rows, key):
    k = sum(r[key] for r in rows); return {'k': k, 'n': len(rows), 'pct': round(100 * k / len(rows), 1), 'wilson95': wilson(k, len(rows))}
allc = cases(); rows = []; left = []
for c in allc:
    lab = L[c['edan']]
    if not lab['use']: left.append({'n': c['n'], 'garment': c['garment'], 'why': lab['check'] + ': ' + lab['why']}); continue
    fam = set(lab['families']); m = MEAS[c['sha256']]
    assert {k: m[k] for k in ('tryon', 'shop', 'verdict')} == {k: M5[c['sha256']][k] for k in ('tryon', 'shop', 'verdict')}, 'measurement does not reproduce eval4'
    tn = m['tryon'].get('name'); sn = m['shop'].get('name')
    a = AI[c['sha256']]; fj = (a['app_fresh'] or {}).get('json') or {}
    fresh_say = fj.get('say') or fj.get('colour') or ''
    saved = RD.get(c['catalogue_id']) if c['catalogue_id'] else None
    served = (saved.get('say') or saved.get('colour')) if saved else fresh_say
    plain = a['plain']['raw'] or ''
    r = {'n': c['n'], 'set': c['set'], 'garment': c['garment'], 'edan': c['edan'], 'museum_words': lab['words'], 'museum_families': sorted(fam), 'tryon': c['tryon'],
         'measured_tryon': tn or ('refused: ' + m['tryon'].get('refused', '')), 'measured_shop': sn or ('refused: ' + m['shop'].get('refused', '')),
         'tryon_match': bool(tn) and bool(iscc_fam(tn) & fam), 'shop_match': bool(sn) and bool(iscc_fam(sn) & fam),
         'tryon_match_lenient': bool(tn) and bool((iscc_fam(tn) | any_fams(tn)) & fam), 'shop_match_lenient': bool(sn) and bool((iscc_fam(sn) | any_fams(sn)) & fam),
         'tryon_refused': not tn, 'shop_refused': not sn,
         'app_served_source': 'saved (readings.json, ' + c['catalogue_id'] + ')' if saved else 'fresh (colour_prompt.json now)', 'app_served': served, 'app_fresh': fresh_say, 'plain': plain}
    for arm in ('app_served', 'app_fresh', 'plain'):
        f, w = first_fams(r[arm]); r[arm + '_first_word'] = w; r[arm + '_match'] = bool(f & fam); r[arm + '_match_lenient'] = bool(any_fams(r[arm]) & fam); r[arm + '_no_colour'] = w is None
    rows.append(r)
first = [r for r in rows if r['n'] == min(x['n'] for x in rows if x['garment'] == r['garment'])]
measured_both = [r for r in rows if not r['tryon_refused']]
S = {'what': 'eval6: real Clothsy try-ons scored against the Smithsonian NMAAHC catalogue Description colour words (eval6/PROTOCOL.md)', 'made_by': 'eval6/score.py',
     'n_tryons': len(rows), 'n_garments': len({r['garment'] for r in rows}), 'left_out': left, 'label_counts': json.load(open('eval6/labels.json'))['counts'],
     'a_measured': {
        'tryon': share(rows, 'tryon_match'), 'shop': share(rows, 'shop_match'),
        'tryon_refused': sum(r['tryon_refused'] for r in rows), 'shop_refused': sum(r['shop_refused'] for r in rows),
        'tryon_among_measured': share(measured_both, 'tryon_match') if measured_both else None,
        'tryon_first_per_garment': share(first, 'tryon_match'), 'shop_first_per_garment': share(first, 'shop_match'),
        'diff_tryon_minus_shop_pp': round(100 * (sum(r['tryon_match'] for r in rows) - sum(r['shop_match'] for r in rows)) / len(rows), 1),
        'ci95_diff_pp': boot(rows, lambda r: (r['tryon_match'], r['shop_match'])),
        'both_match': sum(r['tryon_match'] and r['shop_match'] for r in rows), 'tryon_only': sum(r['tryon_match'] and not r['shop_match'] for r in rows),
        'shop_only': sum(r['shop_match'] and not r['tryon_match'] for r in rows), 'neither': sum(not r['tryon_match'] and not r['shop_match'] for r in rows),
        'lenient': {'tryon': share(rows, 'tryon_match_lenient'), 'shop': share(rows, 'shop_match_lenient')},
        # descriptive, not pre-registered: the pairs where both sides gave a colour
        'both_measured': {'n': sum(not r['tryon_refused'] and not r['shop_refused'] for r in rows), 'tryon': sum(r['tryon_match'] for r in rows if not r['tryon_refused'] and not r['shop_refused']), 'shop': sum(r['shop_match'] for r in rows if not r['tryon_refused'] and not r['shop_refused'])}},
     'b_heard': {}}
for arm in ('app_served', 'app_fresh'):
    S['b_heard'][arm + '_vs_plain'] = {'app': share(rows, arm + '_match'), 'plain': share(rows, 'plain_match'),
        'diff_pp': round(100 * (sum(r[arm + '_match'] for r in rows) - sum(r['plain_match'] for r in rows)) / len(rows), 1),
        'ci95_diff_pp': boot(rows, lambda r: (r[arm + '_match'], r['plain_match'])),
        'app_only': sum(r[arm + '_match'] and not r['plain_match'] for r in rows), 'plain_only': sum(r['plain_match'] and not r[arm + '_match'] for r in rows),
        'lenient': {'app': share(rows, arm + '_match_lenient'), 'plain': share(rows, 'plain_match_lenient'), 'ci95_diff_pp': boot(rows, lambda r: (r[arm + '_match_lenient'], r['plain_match_lenient']))},
        'no_colour_word': {'app': sum(r[arm + '_no_colour'] for r in rows), 'plain': sum(r['plain_no_colour'] for r in rows)}}
S['b_heard']['primary'] = 'app_served_vs_plain'
S['b_heard']['app_served_saved'] = sum(r['app_served_source'].startswith('saved') for r in rows)
S['rows'] = rows
json.dump(S, open('eval6/score.json', 'w'), indent=1)
print(json.dumps({k: v for k, v in S.items() if k != 'rows'}, indent=1))
