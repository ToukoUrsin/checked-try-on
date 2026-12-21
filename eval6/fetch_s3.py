# Fallback when the Open Access API's DEMO_KEY is used up for the day (HTTP 429, retry-after ~16 h):
# the same Smithsonian Open Access records from the Smithsonian's public bulk copy on AWS Open Data
# (s3://smithsonian-open-access/metadata/edan/nmaahc/00.txt .. ff.txt, one JSON record per line; no sign-up).
# Writes eval6/si/<id>.json as {"response": record, "_fetched_from": ...} for every id not yet cached,
# and eval6/si_bulk_check.json comparing the bulk Description with the API's for ids fetched from the API.
import json, os, sys, time, urllib.request
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); from common import cases
B = 'https://smithsonian-open-access.s3-us-west-2.amazonaws.com/metadata/edan/nmaahc/'
ids = sorted({c['edan'] for c in cases()}); want = set(ids); found = {}
for i in range(256):
    h = '%02x' % i
    with urllib.request.urlopen(B + h + '.txt', timeout=120) as r: data = r.read().decode('utf8')
    for line in data.splitlines():
        if not line.strip(): continue
        rid = '"record_ID":"'
        if not any(('"' + x + '"') in line for x in want): continue
        rec = json.loads(line); x = rec.get('content', {}).get('descriptiveNonRepeating', {}).get('record_ID')
        if x in want: found[x] = (h, rec)
    print(h, len(found), flush=True)
    if len(found) == len(want): break
check = {}
for x in ids:
    if x not in found: print('not in bulk:', x); continue
    h, rec = found[x]; f = f'eval6/si/{x}.json'
    desc = lambda r: ' '.join(n['content'] for n in r['content']['freetext'].get('notes', []) if n['label'] == 'Description')
    if os.path.exists(f):
        api = json.load(open(f))['response']; check[x] = desc(api) == desc(rec)
    else:
        json.dump({'response': rec, '_fetched_from': B + h + '.txt', '_fetched_at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime())}, open(f, 'w'), indent=1)
json.dump({'api_vs_bulk_description_identical': check}, open('eval6/si_bulk_check.json', 'w'), indent=1)
print('found', len(found), 'of', len(ids), 'api==bulk', check)
