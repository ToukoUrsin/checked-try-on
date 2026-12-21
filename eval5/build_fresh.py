# Fresh held-out set for prompt v4: 250 answerable cases never used before (A pool after the first 280, same shuffle and seed).
import json, re, random
src='/tmp/vz'
exec(open('eval5/build_sets.py').read().split("rnd = random.Random")[0].replace("src = sys.argv[1] if len(sys.argv) > 1 else '/tmp/vz'", "src='/tmp/vz'"))
rnd = random.Random(20261221); rnd.shuffle(U); rnd.shuffle(A)
fresh = A[280:530]
for x in fresh: x['set']='A'; x['split']='fresh'; x['url']='https://vizwiz.cs.colorado.edu/VizWiz_visualization_img/'+x['image']
d=json.load(open('eval5/cases.json')); used={c['image'] for c in d['cases']}
assert not (used & {x['image'] for x in fresh})
d['cases'] += fresh; json.dump(d, open('eval5/cases.json','w'), indent=0); print('fresh', len(fresh))
