import json, re, sys
cases=[c for c in json.load(open('eval5/cases.json'))['cases'] if c['split']==sys.argv[1]]
out=json.load(open(sys.argv[2]))
FAM={'black':['black','charcoal'],'white':['white','ivory','cream','off white','off-white'],'grey':['grey','gray','silver','charcoal','heather'],'brown':['brown','tan','beige','khaki','camel','chocolate','taupe','cream','rust'],
'red':['red','maroon','burgundy','crimson','wine','rust','brick'],'pink':['pink','rose','salmon','fuchsia','fuschia','magenta','mauve','coral'],'orange':['orange','coral','rust','peach'],'yellow':['yellow','gold','mustard'],
'green':['green','olive','lime','teal','mint','khaki','sage'],'blue':['blue','navy','teal','turquoise','aqua','denim','cyan','indigo'],'purple':['purple','violet','lilac','lavender','lavendar','plum','mauve','magenta','burgundy','maroon','puce']}
def fams(t):
    t=t.lower(); return {f for f,ws in FAM.items() if any(re.search(r'\b'+re.escape(w)+r'\b',t) for w in ws)}
def first_fams(t):
    t=t.lower(); best=None
    for f,ws in FAM.items():
        for w in ws:
            m=re.search(r'\b'+re.escape(w)+r'\b',t)
            if m and (best is None or m.start()<best[0]): best=(m.start(),w)
    return fams(best[1]) if best else set()
REF=re.compile(r"can.?t (see|tell|determine|identify|make out)|cannot (see|tell|determine|identify)|unable to|not (clear|visible)|too (blurry|dark)|no (shirt|sock|garment|shoe|boot)s? (is )?visible|don.?t see|isn.?t visible|not able",re.I)
res={'ours':{'U_ref':0,'U_guess':0,'A_right':0,'A_wrong':0,'A_ref':0},'plain':{'U_ref':0,'U_guess':0,'A_right':0,'A_wrong':0,'A_ref':0}}
for c in cases:
    hf={}
    for a in c['answers']:
        for f in fams(a): hf[f]=hf.get(f,0)+1
    good={f for f,n in hf.items() if n>=3}
    for arm in ('ours','plain'):
        t=out[c['image']].get(arm,'')
        if arm=='ours':
            try: j=json.loads(t); ref=not j.get('can_tell'); col=(j.get('colour') or '')
            except Exception: ref=True; col=''
            ff=fams(col)
        else:
            ff=first_fams(t); ref=(not ff) or (bool(REF.search(t)) and len(t)<200 and not re.search(r'appears|looks',t))
        r=res[arm]
        if c['set']=='U': r['U_ref' if ref else 'U_guess']+=1
        else:
            if ref: r['A_ref']+=1
            elif ff & good: r['A_right']+=1
            else: r['A_wrong']+=1
print(json.dumps(res))
