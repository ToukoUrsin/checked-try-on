import os, json, time, base64, requests, concurrent.futures as cf
REPO=os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))  # paths in items.json are relative to the repo
D=REPO+'/eval2/checker2'
CMP=json.load(open(REPO+'/compare_prompt.json'))
TOK=os.environ['RELAY_TOKEN']; URL=os.environ['RELAY_URL']  # an OpenAI-compatible chat completions endpoint
items=json.load(open(D+'/items.json'))
out_p=D+'/looks.json'
out=json.load(open(out_p)) if os.path.exists(out_p) else {}
def img(p): return {'type':'image_url','image_url':{'url':'data:image/jpeg;base64,'+base64.b64encode(open(os.path.join(REPO,p),'rb').read()).decode()}}
def look(body, t0):
    att=[]
    for a in range(4):
        tries=0
        while True:
            ts=time.time()
            try: r=requests.post(URL,headers={'Authorization':'Bearer '+TOK,'Content-Type':'application/json'},data=body,timeout=180); st=r.status_code
            except Exception as e: r=None; st=-1
            att.append({'status':st,'s':round(time.time()-ts,2)})
            if (r is not None and r.ok) or tries>=3 or (st>0 and st<500 and st!=429): break
            tries+=1; time.sleep((8 if st==429 else 2)*tries)
        if r is not None and r.ok:
            try:
                raw=r.json()['choices'][0]['message']['content']; j=json.loads(raw)
                return {'ok':True,'raw':raw,'json':j,'wall_s':round(time.time()-t0,2),'attempts':att}
            except Exception as e: att.append({'parse_error':str(e)[:100]})
    return {'ok':False,'raw':None,'json':None,'wall_s':round(time.time()-t0,2),'attempts':att}
for it in items:
    k=it['case']+'_'+it['arm']
    if k in out and all(l['ok'] for l in out[k]['looks']): continue
    body=json.dumps({'model':CMP['model'],'messages':[{'role':'user','content':[{'type':'text','text':CMP['prompt']},img(it['shop']),img(it['tryon'])]}],'max_tokens':CMP['max_tokens'],'response_format':{'type':'json_object'}})
    t0=time.time()
    with cf.ThreadPoolExecutor(5) as ex: looks=[f.result() for f in [ex.submit(look,body,t0) for _ in range(5)]]
    out[k]={**it,'looks':looks,'batch_wall_s':round(time.time()-t0,2),'at':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime())}
    json.dump(out,open(out_p,'w'),indent=1)
    print(k, [l['ok'] for l in looks], out[k]['batch_wall_s'], flush=True)
print('done', len(out))
