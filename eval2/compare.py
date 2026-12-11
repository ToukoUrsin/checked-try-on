import os, sys, json, base64, time, requests, concurrent.futures as cf
# usage: compare.py SHOP.jpg TRYON.jpg  -> JSON {changed:[...], kept:[...], looks, ms}; same logic as server.mjs compareOut (2 looks, changed if either look is sure)
CMP=json.load(open(os.environ.get('CMP_PROMPT','./compare_prompt.json')))
TOK=os.environ['HK_RELAY_TOKEN_DEVPOST_HACKTHEFASHION_GLOBAL_26']; URL='https://hk-llm-relay.fly.dev/v1/chat/completions'
def img(p): return {'type':'image_url','image_url':{'url':'data:image/jpeg;base64,'+base64.b64encode(open(p,'rb').read()).decode()}}
def once(a,b):
    body={'model':CMP['model'],'messages':[{'role':'user','content':[{'type':'text','text':CMP['prompt']},img(a),img(b)]}],'max_tokens':CMP['max_tokens'],'response_format':{'type':'json_object'}}
    for t in range(4):
        r=requests.post(URL,headers={'Authorization':'Bearer '+TOK},json=body,timeout=120)
        if r.ok: break
        time.sleep(3*(t+1))
    r.raise_for_status(); return json.loads(r.json()['choices'][0]['message']['content'])
def compare(a,b):
    t=time.time()
    with cf.ThreadPoolExecutor(2) as ex: looks=[f.result() for f in [ex.submit(once,a,b),ex.submit(once,a,b)]]
    ch=[]; kept=[]
    for f in CMP['fields']:
        vs=[l.get(f) or {} for l in looks]
        bad=[v for v in vs if v.get('same') is False]
        (ch.append({'field':f,'shop':bad[0].get('shop'),'tryon':bad[0].get('tryon')}) if bad else kept.append(f))
    return {'changed':ch,'kept':kept,'looks':looks,'ms':int((time.time()-t)*1000)}
if __name__=='__main__': print(json.dumps(compare(sys.argv[1],sys.argv[2])))
