# eval6 (b): the AI arms on every eval6 try-on, through the app's relay, at most one call every 2 s.
#  app_fresh: colour_prompt.json as now (same body as server.mjs colourOut: temperature 0, json_object)
#  plain:     "What colour is this garment?" and the try-on, temperature 0, max_tokens 300
# app_saved (public/catalogue/readings.json) is read in score.py, not here. Resumable: eval6/ai.json.
import json, os, sys, time, base64, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from common import cases
TOK = os.environ.get('OPENAI_API_KEY') or os.environ['HK_RELAY_TOKEN_DEVPOST_HACKTHEFASHION_GLOBAL_26']
URL = 'https://hk-llm-relay.fly.dev/v1/chat/completions'; CP = json.load(open('colour_prompt.json')); OUT = 'eval6/ai.json'
out = json.load(open(OUT)) if os.path.exists(OUT) else {}
last = [0.0]
def call(body):
    for k in range(4):
        w = last[0] + 2.0 - time.time()
        if w > 0: time.sleep(w)
        last[0] = time.time()
        req = urllib.request.Request(URL, data=json.dumps(body).encode(), headers={'Authorization': 'Bearer ' + TOK, 'Content-Type': 'application/json'})
        try:
            with urllib.request.urlopen(req, timeout=180) as r: j = json.load(r)
            return j['choices'][0]['message']['content'], j.get('model')
        except Exception as e:
            err = str(e); time.sleep(3 * (k + 1))
    return None, 'error: ' + err
for c in cases():
    b64 = base64.b64encode(open(c['tryon'], 'rb').read()).decode(); img = {'type': 'image_url', 'image_url': {'url': 'data:image/jpeg;base64,' + b64}}
    row = out.setdefault(c['sha256'], {'n': c['n'], 'tryon': c['tryon']})
    if 'app_fresh' not in row:
        txt, model = call({'model': CP['model'], 'messages': [{'role': 'user', 'content': [{'type': 'text', 'text': CP['prompt']}, img]}], 'max_tokens': CP['max_tokens'], 'temperature': 0, 'response_format': {'type': 'json_object'}})
        try: parsed = json.loads(txt)
        except Exception: parsed = None
        row['app_fresh'] = {'raw': txt, 'json': parsed, 'model': model, 'at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}
    if 'plain' not in row:
        txt, model = call({'model': CP['model'], 'messages': [{'role': 'user', 'content': [{'type': 'text', 'text': 'What colour is this garment?'}, img]}], 'max_tokens': 300, 'temperature': 0})
        row['plain'] = {'raw': txt, 'model': model, 'at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}
    json.dump(out, open(OUT, 'w'), indent=1); print(c['n'], flush=True)
print('done', len(out))
