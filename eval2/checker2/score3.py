import os, json, glob, math, statistics as st, re
REPO=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))  # paths in items.json are relative to the repo
E=REPO+'/eval2'; D=E+'/checker2'
looks=json.load(open(D+'/looks.json')); mp=json.load(open(E+'/pack_map.json'))
F=['colour','pattern','collar','sleeves','type']
L={}
for lab in ('L1','L2'):
    L[lab]={}
    for f in glob.glob(E+'/labels/'+lab+'_*.json'): L[lab].update(json.load(open(f)))
by={(it['case'],it['arm']):it['id'] for it in mp}
def agreed(case,arm):
    i=by[(case,arm)]; a=L['L1'][i]; b=L['L2'][i]
    return [f for f in F if a[f]=='changed' and b[f]=='changed']
def clean(v): return re.sub(r'[<>]','',str(v or '')).strip()[:60]
def vote(j,f):
    if not j: return False
    x=j.get(f)
    return isinstance(x,dict) and x.get('same') is False and bool(clean(x.get('shop'))) and not re.search('not visible',str(x.get('shop')),re.I)
RULES={'R1':(2,1),'R2':(2,2),'R3':(3,2),'R4':(5,3),'R5':(5,4)}
def wilson(k,n,z=1.96):
    if n==0: return None
    p=k/n; d=1+z*z/n; c=p+z*z/(2*n); h=z*math.sqrt(p*(1-p)/n+z*z/(4*n*n)); return [round((c-h)/d,3),round((c+h)/d,3)]
rows=[]
for key,v in looks.items():
    js=[l['json'] if l['ok'] else None for l in v['looks']]
    votes={f:[vote(j,f) for j in js] for f in F}
    fl={r:[f for f in F if sum(votes[f][:n])>=m] for r,(n,m) in RULES.items()}
    walls=[l['wall_s'] for l in v['looks']]
    rows.append({'key':key,'case':v['case'],'arm':v['arm'],'truth':agreed(v['case'],v['arm']),'votes':{f:[int(x) for x in votes[f]] for f in F},'flags':fl,
      'wall':{k:max(walls[:k]) for k in (2,3,5)},'batch_wall_s':v['batch_wall_s'],'failed_looks':sum(1 for l in v['looks'] if not l['ok'])})
def stats(rs,r):
    ch=[x for x in rs if x['truth']]; un=[x for x in rs if not x['truth']]
    fl=[x for x in rs if x['flags'][r]]; c=sum(1 for x in ch if x['flags'][r]); fa=sum(1 for x in un if x['flags'][r])
    return {'n':len(rs),'flagged':len(fl),'caught':c,'changed':len(ch),'false_alarms':fa,'unchanged':len(un),
      'fa_share':round(fa/len(un),3) if un else None,'fa_ci95':wilson(fa,len(un)),'catch_share':round(c/len(ch),3) if ch else None,'catch_ci95':wilson(c,len(ch)),
      'precision':round(c/len(fl),3) if fl else None,'missed':[x['key'] for x in ch if not x['flags'][r]],'false_alarm_images':[x['key'] for x in un if x['flags'][r]]}
A=[x for x in rows if x['arm']=='A']; BC=[x for x in rows if x['arm']!='A']
per={r:{'A':stats(A,r),'B2C':stats(BC,r),'all':stats(rows,r)} for r in RULES}
nl={r:RULES[r][0] for r in RULES}
ok=[r for r in RULES if per[r]['A']['fa_share']<=0.10]
if ok: chosen=sorted(ok,key=lambda r:(-per[r]['A']['caught'],nl[r],per[r]['A']['fa_share'],r))[0]; why='most caught among rules with A false-alarm share <= 10%: '+','.join(ok)
else: chosen=sorted(RULES,key=lambda r:(per[r]['A']['fa_share'],nl[r],r))[0]; why='no rule <= 10%; lowest A false-alarm share'
k=nl[chosen]
def q(v,p): v=sorted(v); return v[min(len(v)-1,int(round(p*(len(v)-1))))]
extra=[x['wall'][k]-x['wall'][2] for x in rows]
fa_fields={}
for x in rows:
    if not x['truth'] and x['flags'][chosen]:
        for f in x['flags'][chosen]: fa_fields.setdefault(f,{'A':0,'B2C':0}); fa_fields[f]['A' if x['arm']=='A' else 'B2C']+=1
fa_detail=[{'key':x['key'],'fields':x['flags'][chosen],'shop_tryon':{f:[(l['json'] or {}).get(f) for l in looks[x['key']]['looks']] for f in x['flags'][chosen]}} for x in rows if not x['truth'] and x['flags'][chosen]]
res={'date':'2026-12-11','protocol':'PROTOCOL3.md','model':json.load(open(REPO+'/compare_prompt.json'))['model'],'n_images':len(rows),'failed_looks':sum(x['failed_looks'] for x in rows),
 'rules':{r:{'looks':RULES[r][0],'min_votes':RULES[r][1]} for r in RULES},'per_rule':per,'chosen':chosen,'chosen_why':why,
 'chosen_fa_fields':fa_fields,'chosen_fa_detail':fa_detail,
 'time':{'wall_2_median_s':st.median(x['wall'][2] for x in rows),'wall_2_p90_s':q([x['wall'][2] for x in rows],0.9),
   'wall_k_median_s':st.median(x['wall'][k] for x in rows),'wall_k_p90_s':q([x['wall'][k] for x in rows],0.9),
   'extra_s_median':round(st.median(extra),2),'extra_s_p90':round(q(extra,0.9),2),'batch5_median_s':st.median(x['batch_wall_s'] for x in rows),'k':k},
 'rows':rows}
json.dump(res,open(D+'/results3.json','w'),indent=1)
print(json.dumps({k:v for k,v in res.items() if k not in('rows','chosen_fa_detail')},indent=1))
