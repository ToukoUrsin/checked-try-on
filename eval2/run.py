import os, sys, json, time, random, subprocess, base64, requests, glob
# eval2: held-out test of check-and-repair. Arms: A = store default (listing photo 1 + title); B = picker photo, check, one repair retry; C = re-roll of A (control, flagged A only, max 8).
E='.'; W='work'; D=W+'/eval2'
sys.path.insert(0, W+'/tools'); from compare import compare
PK=json.load(open(E+'/picker_prompt.json')); TOK=os.environ['HK_RELAY_TOKEN_DEVPOST_HACKTHEFASHION_GLOBAL_26']
def tryon(person, garment, title, out, salt=''):
    if os.path.exists(out) and os.path.exists(out+'.json'): return json.load(open(out+'.json'))
    cmd=['python3',W+'/tools/tryon_cached.py',person,garment,title,out,'--tag','eval2']+(['--salt',salt] if salt else [])
    r=subprocess.run(cmd,capture_output=True,text=True); j=json.loads(r.stdout.strip().splitlines()[-1]); json.dump(j,open(out+'.json','w')); return j
def picker(photos):
    t=time.time(); c=[{'type':'text','text':PK['prompt']}]+[{'type':'image_url','image_url':{'url':'data:image/jpeg;base64,'+base64.b64encode(open(p,'rb').read()).decode()}} for p in photos]
    for k in range(4):
        r=requests.post('https://hk-llm-relay.fly.dev/v1/chat/completions',headers={'Authorization':'Bearer '+TOK},json={'model':PK['model'],'messages':[{'role':'user','content':c}],'max_tokens':PK['max_tokens'],'response_format':{'type':'json_object'}},timeout=120)
        if r.ok: break
        time.sleep(3*(k+1))
    ph=json.loads(r.json()['choices'][0]['message']['content'])['photos']
    def score(p): return (p.get('view')=='front')*4 + bool(p.get('whole'))*2 + (not p.get('on_person'))*1
    order=sorted(range(len(ph)),key=lambda i:(-score(ph[i]),i))
    return {'photos':ph,'order':[ph[i]['n'] for i in order],'ms':int((time.time()-t)*1000)}
def repaired_title(title, changed):
    extra=', '.join(c['shop'] for c in changed if c.get('shop'))
    t=(title+', '+extra) if extra else title
    return t[:120]
cases=json.load(open(D+'/cases.json')); res={}
if os.path.exists(D+'/results.json'): res=json.load(open(D+'/results.json'))
nC=sum(1 for v in res.values() if v.get('C'))
for c in cases:
    k=c['id']
    if k in res and res[k].get('done'): continue
    r=res.get(k,{}); P=E+'/public/catalogue/people/'+c['person']+'.jpg'; L=[D+'/listing/'+c['garment']+'/'+str(i)+'.jpg' for i in range(1,c['n_photos']+1)]
    os.makedirs(D+'/out',exist_ok=True)
    if 'A' not in r:
        a=tryon(P,L[0],c['title'],D+'/out/'+k+'_A.jpg'); r['A']={'tryon':a,'photo':1}
        if a.get('status')=='success': r['A']['check']=compare(L[0],D+'/out/'+k+'_A.jpg')
        res[k]=r; json.dump(res,open(D+'/results.json','w'),indent=1)
    if 'B' not in r and r['A']['tryon'].get('status')=='success':
        pk=picker(L); best=pk['order'][0]; b={'picker':pk,'photo':best,'steps':[]}
        if best==1: b['first']={'same_as':'A'}; first=D+'/out/'+k+'_A.jpg'; chk=r['A']['check']; lat=r['A']['tryon']['latency_s']
        else:
            t=tryon(P,L[best-1],c['title'],D+'/out/'+k+'_B1.jpg'); b['first']={'tryon':t}; first=D+'/out/'+k+'_B1.jpg'; lat=t.get('latency_s',0)
            chk=compare(L[best-1],first) if t.get('status')=='success' else {'changed':[{'field':'failed'}]}
        b['first']['check']=chk; b['final']=first; b['clothsy_s']=lat; b['check_ms']=chk.get('ms',0)+pk['ms']
        if chk['changed']:
            nxt=[n for n in pk['order'] if n!=best]; ph=nxt[0] if nxt and pk['photos'][nxt[0]-1].get('view') in ('front','other') else best
            ti=repaired_title(c['title'],chk['changed'])
            t2=tryon(P,L[ph-1],ti,D+'/out/'+k+'_B2.jpg'); b['repair']={'photo':ph,'title':ti,'tryon':t2}
            if t2.get('status')=='success':
                c2=compare(L[ph-1],D+'/out/'+k+'_B2.jpg'); b['repair']['check']=c2; b['clothsy_s']+=t2.get('latency_s',0); b['check_ms']+=c2.get('ms',0)
                if len(c2['changed'])<=len(chk['changed']): b['final']=D+'/out/'+k+'_B2.jpg'
        r['B']=b; res[k]=r; json.dump(res,open(D+'/results.json','w'),indent=1)
    if r['A'].get('check',{}).get('changed') and 'C' not in r and nC<8:
        t=tryon(P,L[0],c['title'],D+'/out/'+k+'_C.jpg',salt='reroll'); r['C']={'tryon':t}; nC+=1
        if t.get('status')=='success': r['C']['check']=compare(L[0],D+'/out/'+k+'_C.jpg')
    r['done']=True; res[k]=r; json.dump(res,open(D+'/results.json','w'),indent=1)
    print(k, 'A', [x['field'] for x in r['A'].get('check',{}).get('changed',[])], 'B', r.get('B',{}).get('photo'), 'final', os.path.basename(r.get('B',{}).get('final','')), flush=True)
