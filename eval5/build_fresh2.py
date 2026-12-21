# Second fresh held-out set (for prompt v5): the next 250 answerable cases of the same shuffled A pool, never used before.
import json, re, random
exec(open('eval5/build_sets.py').read().split("rnd = random.Random")[0].replace("src = sys.argv[1] if len(sys.argv) > 1 else '/tmp/vz'", "src='/tmp/vz'"))
rnd = random.Random(20261221); rnd.shuffle(U); rnd.shuffle(A)
fresh = A[530:780]
for x in fresh: x['set']='A'; x['split']='fresh2'; x['url']='https://vizwiz.cs.colorado.edu/VizWiz_visualization_img/'+x['image']
d=json.load(open('eval5/cases.json')); used={c['image'] for c in d['cases']}
assert not (used & {x['image'] for x in fresh})
d['cases'] += fresh; json.dump(d, open('eval5/cases.json','w'), indent=0); print('fresh2', len(fresh))
