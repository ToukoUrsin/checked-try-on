# Secondary check (not the gate): the shipped read-out on the 17 Clothsy try-ons we hold, against two AI labellers (Claude agents, each working alone).
# Most of these use Clothsy's own sample person, so the images are not in the repo; numbers only.
import json
HC = {'above your waist (cropped)':'waist or hips','at your hips':'waist or hips','at the top of your thighs':'thigh','at mid-thigh':'thigh','just above your knee':'knee','at your knee':'knee','just below your knee':'knee','at mid-calf':'calf','at your lower calf':'calf','at your ankle':'ankle or floor','to the floor':'ankle or floor'}
SC = {'sleeveless':'sleeveless','short sleeves':'short','short sleeves that end just above your elbow':'short','sleeves that end at your elbow':'elbow','three-quarter sleeves that end on your forearm':'three-quarter','long sleeves that reach your wrist':'long','long sleeves that run over your hands':'long'}
lm = json.load(open('eval/prov/labmap.json')); inv = {v: k for k, v in lm.items()}
la, lb = json.load(open('eval/prov/labels_a.json')), json.load(open('eval/prov/labels_b.json'))
rd = json.load(open('eval/prov/read_s.json'))
def lab(L, cid, k): v = L.get(cid, {}).get(k) or L.get(inv.get(cid, ''), {}).get(k); return v
out = {'hem': [0, 0], 'sleeve': [0, 0]}
for name, r in rd.items():
    cid = name.replace('tryon_', '')
    for k, M in (('hem', HC), ('sleeve', SC)):
        a, b = lab(la, cid, k), lab(lb, cid, k)
        if a is None or b is None or M.get(a) != M.get(b): continue
        out[k][1] += 1; out[k][0] += int(M.get(r.get(k)) == M.get(a))
print(json.dumps({'n': len(rd), 'hem_right': out['hem'][0], 'hem_n': out['hem'][1], 'sleeve_right': out['sleeve'][0], 'sleeve_n': out['sleeve'][1]}))
