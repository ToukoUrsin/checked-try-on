import json, random, statistics as st, os, glob
D='work/eval2'
res=json.load(open(D+'/results.json')); mp=json.load(open(D+'/pack_map.json'))
F=['colour','pattern','collar','sleeves','type']
L={}
for lab in ('L1','L2'):
    L[lab]={}
    for f in glob.glob(D+'/labels/'+lab+'_*.json'): L[lab].update(json.load(open(f)))
by={}
for it in mp: by[(it['case'],it['arm'])]=it['id']
def agreed(case,arm):
    i=by[(case,arm)]; a=L['L1'][i]; b=L['L2'][i]
    return [f for f in F if a[f]=='changed' and b[f]=='changed']
def either(case,arm):
    i=by[(case,arm)]; a=L['L1'][i]; b=L['L2'][i]
    return [f for f in F if a[f]=='changed' or b[f]=='changed']
def one(lab,case,arm):
    return [f for f in F if L[lab][by[(case,arm)]][f]=='changed']
cases=sorted(res)
def shipped_arm(k):
    fin=os.path.basename(res[k]['B']['final']); return fin.split('_')[-1][:-4]
rows=[]
for k in cases:
    sa=shipped_arm(k)
    rows.append({'case':k,'A':agreed(k,'A'),'ship_arm':sa,'ship':agreed(k,sa),'A_either':either(k,'A'),'ship_either':either(k,sa),
      'A_L1':one('L1',k,'A'),'A_L2':one('L2',k,'A'),'ship_L1':one('L1',k,sa),'ship_L2':one('L2',k,sa),
      'checker_A':[c['field'] for c in res[k]['A']['check']['changed']],
      'B2':agreed(k,'B2') if (k,'B2') in by else None,'C':agreed(k,'C') if (k,'C') in by else None})
n=len(rows)
a=[1 if r['A'] else 0 for r in rows]; s=[1 if r['ship'] else 0 for r in rows]
rng=random.Random(1); diffs=[]
for _ in range(10000):
    idx=[rng.randrange(n) for _ in range(n)]
    diffs.append((sum(a[i] for i in idx)-sum(s[i] for i in idx))/n)
diffs.sort()
def share(key): return sum(1 for r in rows if r[key])/n
out={'n_cases':n,'A_changed':sum(a),'pipeline_changed':sum(s),'A_share':sum(a)/n,'pipeline_share':sum(s)/n,
 'diff':(sum(a)-sum(s))/n,'diff_ci95':[diffs[249],diffs[9749]],
 'either_labeller':{'A':share('A_either'),'pipeline':share('ship_either')},
 'per_labeller':{'L1':{'A':share('A_L1'),'pipeline':share('ship_L1')},'L2':{'A':share('A_L2'),'pipeline':share('ship_L2')}}}
fl=[r for r in rows if r['checker_A']]
out['checker_on_A']={'flagged':len(fl),'flagged_and_agreed':sum(1 for r in fl if r['A']),'agreed_total':sum(a),
 'precision':(sum(1 for r in fl if r['A'])/len(fl)) if fl else None,'recall':(sum(1 for r in rows if r['A'] and r['checker_A'])/sum(a)) if sum(a) else None}
both=[r for r in rows if r['B2'] is not None and r['C'] is not None and r['A']]
out['repair_vs_reroll']={'cases_A_agreed_changed_with_both':len(both),'repair_fixed':sum(1 for r in both if not r['B2']),'reroll_fixed':sum(1 for r in both if not r['C']),
 'all_flagged_with_both':sum(1 for r in rows if r['B2'] is not None and r['C'] is not None),
 'repair_clean_all':sum(1 for r in rows if r['B2'] is not None and r['C'] is not None and not r['B2']),
 'reroll_clean_all':sum(1 for r in rows if r['B2'] is not None and r['C'] is not None and not r['C'])}
lat=[]
for k in cases:
    for arm in ('A','C'):
        t=res[k].get(arm,{}).get('tryon')
        if t and t.get('status')=='success': lat.append(t['latency_s'])
    b=res[k]['B']
    for x in (b.get('first',{}).get('tryon'), b.get('repair',{}).get('tryon')):
        if x and x.get('status')=='success': lat.append(x['latency_s'])
def q(v,p): v=sorted(v); return v[min(len(v)-1,int(round(p*(len(v)-1))))]
pipe=[res[k]['B']['clothsy_s']+res[k]['B']['check_ms']/1000 for k in cases]
out['latency']={'clothsy_calls':len(lat),'clothsy_median_s':st.median(lat),'clothsy_p90_s':q(lat,0.9),'pipeline_case_median_s':st.median(pipe),'pipeline_case_p90_s':q(pipe,0.9)}
extra=sum((1 if 'tryon' in res[k]['B'].get('first',{}) else 0)+(1 if 'repair' in res[k]['B'] else 0) for k in cases)
out['extra_credits_per_case']=extra/n; out['retries']=sum(1 for k in cases if 'repair' in res[k]['B'])
lab_agree=sum(1 for it in mp for f in F if L['L1'][it['id']][f]==L['L2'][it['id']][f])/(len(mp)*len(F))
out['labeller_field_agreement']=lab_agree
out['rows']=rows
json.dump(out,open(D+'/scores.json','w'),indent=1)
print(json.dumps({k:v for k,v in out.items() if k!='rows'},indent=1))
