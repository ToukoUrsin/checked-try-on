import json, os, random, shutil, glob
from PIL import Image
D='work/eval2'
res=json.load(open(D+'/results.json')); cases={c['id']:c for c in json.load(open(D+'/cases.json'))}
items=[]
for k,r in res.items():
    c=cases[k]
    for arm in ('A','B1','B2','C'):
        p=D+'/out/'+k+'_'+arm+'.jpg'
        if os.path.exists(p): items.append({'case':k,'arm':arm,'garment':c['garment'],'n_photos':c['n_photos'],'img':p})
rng=random.Random(424242); rng.shuffle(items)
ids=set()
for it in items:
    while True:
        x='i'+''.join(rng.choice('abcdefghjkmnpqrstuvwxyz23456789') for _ in range(5))
        if x not in ids: ids.add(x); it['id']=x; break
half=(len(items)+1)//2
def small(src,dst,m=768):
    im=Image.open(src).convert('RGB'); im.thumbnail((m,m)); im.save(dst,quality=85)
for h,sub in (('h1',items[:half]),('h2',items[half:])):
    base=D+'/pack/'+h; shutil.rmtree(base,ignore_errors=True)
    for it in sub:
        d=base+'/'+it['id']; os.makedirs(d)
        for n in range(1,it['n_photos']+1): small(D+'/listing/'+it['garment']+'/'+str(n)+'.jpg',d+'/listing_'+str(n)+'.jpg')
        small(it['img'],d+'/tryon.jpg'); it['half']=h
json.dump(items,open(D+'/pack_map.json','w'),indent=1)
print(len(items),'items', half)
