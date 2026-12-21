# Fetches each eval6 garment's Smithsonian Open Access record once (DEMO_KEY, public) into eval6/si/<id>.json.
import json, os, sys, time, urllib.request, urllib.parse
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from common import cases
os.makedirs('eval6/si', exist_ok=True)
ids = sorted({c['edan'] for c in cases()})
def get(u):
    with urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'eval-script'}), timeout=60) as r: return json.load(r)
for i in ids:
    f = f'eval6/si/{i}.json'
    if os.path.exists(f): continue
    try: d = get(f'https://api.si.edu/openaccess/api/v1.0/content/edanmdm:{i}?api_key=DEMO_KEY'); d['_fetched_from'] = 'content'
    except Exception as e:
        print(i, 'content refused:', e); time.sleep(4)
        d = get(f'https://api.si.edu/openaccess/api/v1.0/search?q={urllib.parse.quote(i)}&api_key=DEMO_KEY'); d['_fetched_from'] = 'search'
    d['_fetched_at'] = time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()); json.dump(d, open(f, 'w'), indent=1); print(i, 'ok'); time.sleep(4)
print(len(ids), 'records')
