# Baseline: one vision-LLM call per try-on (product photo + try-on image), same vocabulary as the measured read-out.
# Uses the OpenAI-compatible relay (model forced to gpt-6-luna). Env: OPENAI_API_KEY (relay token).
import os, sys, json, base64, time, requests
cases = json.load(open(sys.argv[1])); out = sys.argv[2]
HEM = ['above your waist (cropped)','at your hips','at the top of your thighs','at mid-thigh','just above your knee','at your knee','just below your knee','at mid-calf','at your lower calf','at your ankle','to the floor']
SLV = ['sleeveless','short sleeves','short sleeves that end just above your elbow','sleeves that end at your elbow','three-quarter sleeves that end on your forearm','long sleeves that reach your wrist','long sleeves that run over your hands']
def b64(p): return 'data:image/jpeg;base64,' + base64.b64encode(open(p.lstrip('/'),'rb').read()).decode()
res = json.load(open(out)) if os.path.exists(out) else {}
for c in cases:
    if c['id'] in res: continue
    prompt = ('Image 1 is a product photo of a garment. Image 2 is a virtual try-on of that garment on a person. '
              'You are describing the try-on for a blind shopper. Answer in strict JSON with keys: '
              '"colour" (a plain colour name for the TRUE garment colour), '
              '"hem" (where the garment hem ends on this person, exactly one of: ' + json.dumps(HEM) + '), '
              '"sleeve" (exactly one of: ' + json.dumps(SLV) + ').')
    body = {'model':'gpt-6-luna','messages':[{'role':'user','content':[{'type':'text','text':prompt},{'type':'image_url','image_url':{'url':b64(c['garment'])}},{'type':'image_url','image_url':{'url':b64(c['tryon'])}}]}],'response_format':{'type':'json_object'},'max_tokens':300}
    for k in range(3):
        r = requests.post('https://hk-llm-relay.fly.dev/v1/chat/completions', headers={'Authorization':'Bearer '+os.environ['OPENAI_API_KEY']}, json=body, timeout=120)
        if r.status_code == 200: break
        time.sleep(5)
    r.raise_for_status(); txt = r.json()['choices'][0]['message']['content']
    try: res[c['id']] = json.loads(txt)
    except Exception: res[c['id']] = {'raw': txt}
    json.dump(res, open(out,'w'), indent=1); print(c['id'], res[c['id']]); time.sleep(2.2)
