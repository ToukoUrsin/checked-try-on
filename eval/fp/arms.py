# Two read-outs of the same photo by the same model (relay, gpt-6-luna):
#  S = Checked Try-On's structured fit read-out (fixed vocabulary: hem + sleeve)
#  G = the cheapest alternative a blind shopper has today: a generic AI photo description ("describe this for me")
# usage: OPENAI_API_KEY=<relay token> python3 eval/fp/arms.py <cases.json> <img dir> <out.json>
import os, sys, json, base64, time, requests
cases = json.load(open(sys.argv[1])); IMG = sys.argv[2]; out = sys.argv[3]
HEM = ['above your waist (cropped)','at your hips','at the top of your thighs','at mid-thigh','just above your knee','at your knee','just below your knee','at mid-calf','at your lower calf','at your ankle','to the floor']
SLV = ['sleeveless','short sleeves','short sleeves that end just above your elbow','sleeves that end at your elbow','three-quarter sleeves that end on your forearm','long sleeves that reach your wrist','long sleeves that run over your hands']
# the same prompt file the live server uses (read_prompt.json), so the tested read-out is the shipped one
S_PROMPT = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'read_prompt.json')))['prompt']
G_PROMPT = 'I am blind and shopping for clothes. Describe the outfit the main person in this photo is wearing, so I can decide whether to buy it. Keep it to three sentences.'
def b64(p): return 'data:image/jpeg;base64,' + base64.b64encode(open(p,'rb').read()).decode()
def call(prompt, img, js):
    body = {'model':'gpt-6-luna','messages':[{'role':'user','content':[{'type':'text','text':prompt},{'type':'image_url','image_url':{'url':b64(img)}}]}],'max_tokens':300}
    if js: body['response_format'] = {'type':'json_object'}
    for k in range(4):
        r = requests.post('https://hk-llm-relay.fly.dev/v1/chat/completions', headers={'Authorization':'Bearer '+os.environ['OPENAI_API_KEY']}, json=body, timeout=120)
        if r.status_code == 200: return r.json()['choices'][0]['message']['content']
        time.sleep(5 * (k + 1))
    r.raise_for_status()
res = json.load(open(out)) if os.path.exists(out) else {}
for c in cases:
    cid = c['file'][:-4] if 'file' in c else c['id']; img = os.path.join(IMG, c['file'] if 'file' in c else c['img'])
    if cid in res: continue
    s = call(S_PROMPT, img, True)
    try: s = json.loads(s)
    except Exception: s = {'raw': s}
    g = call(G_PROMPT, img, False)
    res[cid] = {'S': s, 'G': g}; json.dump(res, open(out,'w'), indent=1); print(cid, json.dumps(s)[:160], '|', g[:120].replace('\n',' ')); time.sleep(1.5)
