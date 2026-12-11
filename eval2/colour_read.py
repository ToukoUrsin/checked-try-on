import json, sys, base64, os, requests, time
CP=json.load(open(sys.argv[1])); TOK=os.environ['HK_RELAY_TOKEN_DEVPOST_HACKTHEFASHION_GLOBAL_26']
out={}
for p in sys.argv[3:]:
    b=base64.b64encode(open(p,'rb').read()).decode()
    body={'model':CP['model'],'messages':[{'role':'user','content':[{'type':'text','text':CP['prompt']},{'type':'image_url','image_url':{'url':'data:image/jpeg;base64,'+b}}]}],'max_tokens':CP['max_tokens'],'response_format':{'type':'json_object'}}
    for k in range(4):
        r=requests.post('https://hk-llm-relay.fly.dev/v1/chat/completions',headers={'Authorization':'Bearer '+TOK},json=body,timeout=120)
        if r.ok: break
        time.sleep(3*(k+1))
    try: out[os.path.basename(p)[:-4]]=json.loads(r.json()['choices'][0]['message']['content'])
    except Exception as e: out[os.path.basename(p)[:-4]]={'error':str(e)}
json.dump(out,open(sys.argv[2],'w'),indent=1); print(json.dumps(out))
