# eval4 step 1: inventory of every Clothsy try-on we hold whose inputs are known for certain.
# python3 -I eval4/inventory.py REPO EVENT_DIR OUT_DIR
#   REPO: the entry repo; EVENT_DIR: the working folder that holds cache/ (tryon_cached.py's cache and ledger.jsonl) and the spike inputs.
# A ledger entry is identified when sha256(person bytes | shop photo bytes | title [| salt])[:20] equals its key (tryon_cached.py's cache key).
# Inputs that are not in the repo are copied to OUT_DIR/img/ so the measurement can be re-run from the repo alone.
# Writes OUT_DIR/inventory.json and OUT_DIR/ledger_subset.json.
import sys, os, json, hashlib, shutil, glob
REPO, EVENT, OUT = [os.path.abspath(a) for a in sys.argv[1:4]]
os.makedirs(os.path.join(OUT, 'img'), exist_ok=True)
sha = lambda f: hashlib.sha256(open(f, 'rb').read()).hexdigest()
ledger = [json.loads(l) for l in open(os.path.join(EVENT, 'cache', 'ledger.jsonl'))]
def key(person, shop, title, salt=''):
    return hashlib.sha256(open(person, 'rb').read() + b'|' + open(shop, 'rb').read() + b'|' + title.encode() + ((b'|' + salt.encode()) if salt else b'')).hexdigest()[:20]
rp = lambda *a: os.path.join(REPO, *a)
G = {g['id']: g for g in json.load(open(rp('public/catalogue/garments.json')))}
items = {}   # by tryon sha256
def add(tryon, person, shop, sset, src, how, title=None, salt='', ledger_key=None):
    h = sha(tryon)
    if h in items:
        items[h]['also'].append(src); return
    items[h] = {'sha256': h, 'set': sset, 'source': src, 'also': [], 'tryon': tryon, 'person': person, 'shop': shop, 'how_identified': how, 'title': title, 'salt': salt, 'ledger_key': ledger_key}
def find_ledger(person, shop, title, salt=''):
    k = key(person, shop, title, salt)
    return next((x for x in ledger if x['key'] == k), None)
# eval2: every arm used shop photo 1 (eval2/results.json: B photo 1, repair photo 1); title from the ledger entry whose key matches
res = json.load(open(rp('eval2/results.json'))); cases = {c['id']: c for c in json.load(open(rp('eval2/cases.json')))}
def eval2_title(cid, arm):
    if arm == 'B2': return res[cid]['B']['repair']['title'], ''
    return cases[cid]['title'], ('reroll' if arm == 'C' else '')
for arm in ('A', 'B2', 'C'):
    for f in sorted(glob.glob(rp('eval2/out', '*_' + arm + '.jpg'))):
        cid = os.path.basename(f)[:-len('_' + arm + '.jpg')]; p, g = cid.split('_')
        person, shop = rp('public/catalogue/people', p + '.jpg'), rp('eval2/listing', g, '1.jpg')
        title, salt = eval2_title(cid, arm); x = find_ledger(person, shop, title, salt)
        assert x, ('no ledger match', f)
        add(f, person, shop, 'eval2_A' if arm == 'A' else 'eval2_B2C', 'eval2/out/' + os.path.basename(f), 'ledger key match', title, salt, x['key'])
# saved catalogue try-ons
for f in sorted(glob.glob(rp('public/catalogue/tryons', '*.jpg'))):
    cid = os.path.basename(f)[:-4]; p, g = cid.split('_'); person = rp('public/catalogue/people', p + '.jpg')
    shop = rp('public/catalogue', 'garments', g + '.jpg')   # the server sent catalogue/<g.file>; g.file was garments/<g>.jpg when these were saved (garments.json at commit 78f490e)
    x = find_ledger(person, shop, G[g]['title']) or next((find_ledger(person, shop, G[g]['title'], s) for s in ('reroll1',) if find_ledger(person, shop, G[g]['title'], s)), None)
    how = 'ledger key match' if x else 'server code at the saving commit (78f490e): catalogue/<g.file>, g.file = garments/' + g + '.jpg'
    add(f, person, shop, 'catalogue', 'public/catalogue/tryons/' + os.path.basename(f), how, G[g]['title'], x.get('salt', '') if x else '', x['key'] if x else None)
# every other ledger entry: find its inputs among the spike folders and the repo by key
cand_dirs = [os.path.join(EVENT, 'spike0'), os.path.join(EVENT, 'spikes'), os.path.join(EVENT, 'data'), rp('public/catalogue'), rp('eval/prov/img')]
files = {}
for d in cand_dirs:
    for f in glob.glob(os.path.join(d, '**', '*.jpg'), recursive=True): files.setdefault(os.path.basename(f), []).append(f)
by_sha_repo = {}
for f in glob.glob(rp('eval/prov/img', '*.jpg')) + glob.glob(rp('public/catalogue/people', '*.jpg')) + glob.glob(rp('public/catalogue/garments', '*.jpg')):
    by_sha_repo.setdefault(sha(f), f)
def repo_or_copy(f, name):
    h = sha(f)
    if h in by_sha_repo: return by_sha_repo[h]
    dst = os.path.join(OUT, 'img', name)
    if not os.path.exists(dst): shutil.copyfile(f, dst)
    assert sha(dst) == h; return dst
for x in ledger:
    if x['tag'] == 'eval2': continue
    ti = os.path.join(EVENT, 'cache', 'tryons', x['key'] + '.jpg')
    if sha(ti) in items:
        items[sha(ti)]['also'].append('cache ' + x['tag'] + ' ' + x['key']); items[sha(ti)]['ledger_key'] = items[sha(ti)]['ledger_key'] or x['key']; continue
    hit = None
    for p in files.get(x['person'], []):
        for g in files.get(x['garment'], []):
            if key(p, g, x['title'], x.get('salt', '')) == x['key']: hit = (p, g); break
        if hit: break
    assert hit, ('unidentified', x['key'])
    tag = x['tag']; base = x['garment'][:-4]
    sub = '-prep' if '/prep/' in hit[1] else '-in' if '/job/in/' in hit[1] else ''
    tname = 'tryon_' + tag + '_' + base + sub + ('_' + x['salt'] if x.get('salt') else '') + '.jpg'
    tryon = next((f for f in glob.glob(rp('eval/prov/img', 'tryon_*.jpg')) if sha(f) == sha(ti)), None) or repo_or_copy(ti, tname)
    person = repo_or_copy(hit[0], 'person_' + tag + '_' + x['person']); shop = repo_or_copy(hit[1], 'shop_' + tag + '_' + base + sub + '.jpg')
    add(tryon, person, shop, 'other', 'cache ' + tag + ' ' + x['key'], 'ledger key match', x['title'], x.get('salt', ''), x['key'])
# a Clothsy output in the repo with no ledger entry and unknown inputs is left out and listed
known = set(items)
left_out = [os.path.relpath(f, REPO) for f in sorted(glob.glob(rp('eval/prov/img', 'tryon_*.jpg'))) if sha(f) not in known]
rel = lambda f: os.path.relpath(f, REPO) if f.startswith(REPO + os.sep) else 'eval4/img/' + os.path.basename(f)
out = []
for it in items.values():
    for k in ('tryon', 'person', 'shop'): it[k + '_sha256'] = sha(it[k]); it[k] = rel(it[k])
    out.append(it)
order = {'eval2_A': 0, 'eval2_B2C': 1, 'catalogue': 2, 'other': 3}
out.sort(key=lambda i: (order[i['set']], i['source']))
for i, it in enumerate(out): it['n'] = i + 1
json.dump({'what': 'every Clothsy try-on we hold whose inputs are known (deduplicated by sha256 of the try-on image)', 'made_by': 'eval4/inventory.py',
           'n': len(out), 'by_set': {s: sum(1 for i in out if i['set'] == s) for s in order}, 'left_out': left_out, 'items': out}, open(os.path.join(OUT, 'inventory.json'), 'w'), indent=1)
json.dump([{k: x.get(k) for k in ('key', 'tag', 'person', 'garment', 'title', 'salt', 'at')} for x in ledger], open(os.path.join(OUT, 'ledger_subset.json'), 'w'), indent=1)
print(json.dumps({'n': len(out), 'by_set': {s: sum(1 for i in out if i['set'] == s) for s in order}, 'left_out': left_out}))
