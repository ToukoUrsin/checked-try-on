# Runs both arms on eval5/cases.json through an OpenAI-compatible endpoint (the app's relay: model gpt-6-luna).
#   ours:  ask_prompt.json (the app's /api/ask), temperature 0
#   plain: the person's own question and the photo, nothing else (what a general AI assistant is asked today), temperature 0
# Usage: OPENAI_API_KEY=... python3 eval5/run.py [dev|test] ; outputs cached in eval5/out_<split>.json
import json, os, sys, time, urllib.request, concurrent.futures as cf
BASE = os.environ.get('OPENAI_BASE_URL', 'https://hk-llm-relay.fly.dev/v1') + '/chat/completions'
KEY = os.environ['OPENAI_API_KEY']
split = sys.argv[1]
ASK = json.load(open('ask_prompt.json'))
cases = [c for c in json.load(open('eval5/cases.json'))['cases'] if c['split'] == split]
outp = os.environ.get('OUT') or f'eval5/out_{split}.json'
out = json.load(open(outp)) if os.path.exists(outp) else {}
def call(body):
    for t in range(5):
        try:
            req = urllib.request.Request(BASE, data=json.dumps(body).encode(), headers={'Authorization': 'Bearer ' + KEY, 'Content-Type': 'application/json', 'User-Agent': 'checked-try-on-eval'})
            j = json.loads(urllib.request.urlopen(req, timeout=120).read())
            return j['choices'][0]['message']['content']
        except Exception as e:
            err = str(e); time.sleep(4 * (t + 1))
    return 'ERROR ' + err
def ours(c):
    return call({'model': ASK['model'], 'temperature': 0, 'max_tokens': ASK['max_tokens'], 'response_format': {'type': 'json_object'},
                 'messages': [{'role': 'user', 'content': [{'type': 'text', 'text': ASK['prompt'].replace('{question}', c['q'])}, {'type': 'image_url', 'image_url': {'url': c['url'], 'detail': 'high'}}]}]})
def plain(c):
    return call({'model': ASK['model'], 'temperature': 0, 'max_tokens': 300,
                 'messages': [{'role': 'user', 'content': [{'type': 'text', 'text': c['q']}, {'type': 'image_url', 'image_url': {'url': c['url'], 'detail': 'high'}}]}]})
jobs = [(c, arm) for c in cases for arm in ('ours', 'plain') if not (out.get(c['image'], {}).get(arm) or '').strip() or out[c['image']][arm].startswith('ERROR')]
def do(job):
    c, arm = job; time.sleep(0.5)
    return c['image'], arm, (ours if arm == 'ours' else plain)(c)
with cf.ThreadPoolExecutor(3) as ex:
    for i, (img, arm, txt) in enumerate(ex.map(do, jobs)):
        out.setdefault(img, {})[arm] = txt
        if i % 20 == 0: json.dump(out, open(outp, 'w'), indent=0); print(i, len(jobs), flush=True)
json.dump(out, open(outp, 'w'), indent=0)
print('done', len(out), 'errors', sum(1 for v in out.values() for t in v.values() if t.startswith('ERROR')))
