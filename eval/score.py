# Score measured read-out vs the LLM baseline against blind labels; paired bootstrap 95% CI.
# usage: python3 eval/score.py <harness results.json> <llm.json> <labels_a.json> <labels_b.json> [labels_c.json] > eval/score.json
import json, sys, random
HEM = ['above your waist (cropped)','at your hips','at the top of your thighs','at mid-thigh','just above your knee','at your knee','just below your knee','at mid-calf','at your lower calf','at your ankle','to the floor']
SLV = ['sleeveless','short sleeves','short sleeves that end just above your elbow','sleeves that end at your elbow','three-quarter sleeves that end on your forearm','long sleeves that reach your wrist','long sleeves that run over your hands']
H = {t: i for i, t in enumerate(HEM)}; S = {t: i for i, t in enumerate(SLV)}
res = {r['id']: r for r in json.load(open(sys.argv[1]))}; llm = json.load(open(sys.argv[2]))
labs = [json.load(open(p)) for p in sys.argv[3:]]
def truth(cid, key):
    M = H if key == 'hem' else S
    v = [M.get(l.get(cid, {}).get(key)) for l in labs]; v = [x for x in v if x is not None]
    if len(v) >= 2 and v[0] == v[1]: return v[0]
    if len(v) >= 3:
        for x in set(v):
            if v.count(x) >= 2: return x
    return None
rows = []
for cid, r in res.items():
    f = r['result']['fit']; hem = f.get('hem') if f.get('ok') else None; sl = f.get('sleeve') if f.get('ok') else None
    m_hem = hem['bin'] if hem and hem.get('sure') else None
    m_sl = sl['bin'] if sl and sl.get('sure') else None
    if m_sl == 6: m_sl = 5   # merge "over the hands" into "to the wrist" (labels do the same)
    l = llm.get(cid, {}); l_hem = H.get(l.get('hem')); l_sl = S.get(l.get('sleeve'))
    if l_sl == 6: l_sl = 5
    t_hem = truth(cid, 'hem'); t_sl = truth(cid, 'sleeve')
    if t_sl == 6: t_sl = 5
    rows.append(dict(id=cid, t_hem=t_hem, m_hem=m_hem, l_hem=l_hem, t_sl=t_sl, m_sl=m_sl, l_sl=l_sl))
def acc(key_t, key_p, within=0):
    R = [r for r in rows if r[key_t] is not None]
    ok = [1 if (r[key_p] is not None and abs(r[key_p] - r[key_t]) <= within) else 0 for r in R]
    return R, ok
def boot(a, b, n=10000, seed=7):
    rnd = random.Random(seed); d = [x - y for x, y in zip(a, b)]; N = len(d); bs = []
    for _ in range(n): bs.append(sum(d[rnd.randrange(N)] for _ in range(N)) / N)
    bs.sort(); return sum(d) / N, bs[int(0.025 * n)], bs[int(0.975 * n) - 1]
out = {'n_cases': len(rows)}
for name, kt, km, kl, w in [('hem_exact', 't_hem', 'm_hem', 'l_hem', 0), ('hem_within1', 't_hem', 'm_hem', 'l_hem', 1), ('sleeve_exact', 't_sl', 'm_sl', 'l_sl', 0)]:
    R, m = acc(kt, km, w); _, l = acc(kt, kl, w)
    diff, lo, hi = boot(m, l)
    out[name] = dict(n=len(R), measured=sum(m), llm=sum(l), measured_pct=round(100 * sum(m) / len(R), 1), llm_pct=round(100 * sum(l) / len(R), 1), diff_pp=round(100 * diff, 1), ci95_pp=[round(100 * lo, 1), round(100 * hi, 1)], ci_excludes_zero=lo > 0 or hi < 0,
                     measured_abstained=sum(1 for r in R if r[km] is None))
out['labels_dropped'] = {'hem': sum(1 for r in rows if r['t_hem'] is None), 'sleeve': sum(1 for r in rows if r['t_sl'] is None)}
out['rows'] = rows
print(json.dumps(out, indent=1))
