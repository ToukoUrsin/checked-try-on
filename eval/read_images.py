# Run the shipped read-out (read_prompt.json, relay, gpt-6-luna) on image files; writes {name: reading}.
# usage: OPENAI_API_KEY=<relay token> python3 eval/read_images.py <out.json> <image> [<image> ...]
import os, sys, json, base64, time, requests
R = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'read_prompt.json')))
out = sys.argv[1]; res = json.load(open(out)) if os.path.exists(out) else {}
for p in sys.argv[2:]:
    k = os.path.splitext(os.path.basename(p))[0]
    if k in res: continue
    body = {'model': R['model'], 'messages': [{'role': 'user', 'content': [{'type': 'text', 'text': R['prompt']}, {'type': 'image_url', 'image_url': {'url': 'data:image/jpeg;base64,' + base64.b64encode(open(p, 'rb').read()).decode()}}]}], 'max_tokens': R['max_tokens'], 'response_format': {'type': 'json_object'}}
    for t in range(4):
        r = requests.post('https://hk-llm-relay.fly.dev/v1/chat/completions', headers={'Authorization': 'Bearer ' + os.environ['OPENAI_API_KEY']}, json=body, timeout=120)
        if r.status_code == 200: break
        time.sleep(5 * (t + 1))
    r.raise_for_status(); j = json.loads(r.json()['choices'][0]['message']['content'])
    res[k] = {'garment': j.get('garment'), 'colour': j.get('colour'), 'hem': j.get('hem') if j.get('hem') in R['hem'] else None, 'sleeve': j.get('sleeve') if j.get('sleeve') in R['sleeve'] else None}
    json.dump(res, open(out, 'w'), indent=1); print(k, res[k]); time.sleep(1)
