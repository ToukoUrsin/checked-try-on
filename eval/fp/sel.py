# Picks the 60 test photos from Fashionpedia val2020 (annotations CC BY 4.0) and writes cases.json.
# Rule (fixed before scoring): one main garment covering >= 15% of the photo, exactly one garment-length attribute, and one
# sleeve-length attribute on its sleeves (or no sleeves + "sleeveless"); then a seeded shuffle (float LCG, same as the JS used), first 60.
import json, random, zipfile, os, urllib.request, io
os.makedirs('out', exist_ok=True)
A = 'https://s3.amazonaws.com/ifashionist-dataset/annotations/instances_attributes_val2020.json'
d = json.load(urllib.request.urlopen(A))
cats = {c['id']: c['name'] for c in d['categories']}; atts = {a['id']: a['name'] for a in d['attributes']}
json.dump({'cats': cats, 'atts': atts}, open('out/vocab.json','w'), indent=0)
imgs = {i['id']: i for i in d['images']}
by = {}
for a in d['annotations']: by.setdefault(a['image_id'], []).append(a)
LEN = [n for n in atts.values() if '(length)' in n or 'length' in n.lower()]
print('length-ish attrs:', LEN)
print('cats:', list(cats.values()))
cands = []
for iid, anns in by.items():
    im = imgs[iid]; W, H = im['width'], im['height']
    main = [a for a in anns if cats[a['category_id']] in ('dress', 'top, t-shirt, sweatshirt', 'shirt, blouse', 'coat', 'jacket', 'jumpsuit', 'skirt')]
    if len(main) != 1: continue
    m = main[0]; x, y, w, h = m['bbox']
    if w * h < 0.15 * W * H: continue
    garmL = [atts[i] for i in m['attribute_ids'] if 'length' in atts[i].lower()]
    sleeves = [a for a in anns if cats[a['category_id']] == 'sleeve']
    sleL = sorted({atts[i] for s in sleeves for i in s['attribute_ids'] if 'length' in atts[i].lower()})
    sleeveless = any(atts[i] == 'sleeveless' for i in m['attribute_ids']) if 'sleeveless' in atts.values() else False
    cands.append(dict(image_id=iid, file=im['file_name'], W=W, H=H, cat=cats[m['category_id']], garm_len=garmL, sleeve_len=sleL, sleeveless=sleeveless, n_sleeves=len(sleeves), all_attrs=[atts[i] for i in m['attribute_ids']]))
print('cands', len(cands))
SL = {'short (length)', 'elbow-length', 'three quarter (length)', 'wrist-length'}
good = [c for c in cands if len([x for x in c['garm_len'] if x not in SL]) == 1 and (len(c['sleeve_len']) == 1 or (c['n_sleeves'] == 0 and any('sleeveless' in a for a in c['all_attrs'])))]
sd = 2026.0
def rnd():
    global sd; sd = (sd * 1103515245.0 + 12345.0) % 2147483648.0; return sd / 2147483648.0
keyed = [(rnd(), i, c) for i, c in enumerate(good)]; keyed.sort(key=lambda x: (x[0], x[1]))
json.dump([c for _, _, c in keyed[:60]], open('cases.json', 'w')); print('good', len(good), '-> cases.json 60')
