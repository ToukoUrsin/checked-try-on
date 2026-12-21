# Builds eval5/cases.json from the VizWiz VQA annotations (CC BY 4.0, https://vizwiz.org).
# Every case is a real photo a blind person took with a real spoken question about the colour of clothing,
# answered by 10 sighted helpers. Run: python3 eval5/build_sets.py /path/to/Annotations (train.json, val.json)
import json, re, random, sys
src = sys.argv[1] if len(sys.argv) > 1 else '/tmp/vz'
CLOTH = re.compile(r"\b(shirts?|t-shirts?|tshirts?|tee|blouses?|dress(es)?|skirts?|pants|trousers|jeans|sweaters?|jumpers?|jackets?|coats?|tops?|shorts|socks?|ties?|scarf|scarves|hoodies?|sweatshirts?|outfits?|clothes|clothing|cardigans?|vests?|bras?|leggings|shoes?|boots?|hats?|garments?|polo|suits?|blazers?|pajamas?|pyjamas?|sneakers|sandals|gloves|belt|purse|handbag|underwear|swimsuit|bathing suit|uniform|robe|gown|sleeves?|collar)\b")
COLQ = re.compile(r"colou?rs?\b")
UNANS = ('unanswerable', 'unsuitable', 'unsuitable image')
allq = []
for split in ('train', 'val'):
    for x in json.load(open(f'{src}/{split}.json')):
        allq.append({'image': x['image'], 'q': x['question'], 'answers': [a['answer'] for a in x['answers']],
                     'answerable': x['answerable'], 'answer_type': x['answer_type']})
cloth = [x for x in allq if CLOTH.search(x['q'].lower())]
col = [x for x in cloth if COLQ.search(x['q'].lower())]
nun = lambda x: sum(1 for a in x['answers'] if a.strip().lower() in UNANS)
U = [x for x in col if nun(x) >= 5]                                  # most helpers could not tell
A = [x for x in col if nun(x) <= 2 and x['answer_type'] != 'yes/no'] # helpers could tell
rnd = random.Random(20261221)
rnd.shuffle(U); rnd.shuffle(A)
for x in U: x['set'] = 'U'
for x in A: x['set'] = 'A'
dev = U[:10] + A[:30]
test = U[10:] + A[30:280]
for x in dev: x['split'] = 'dev'
for x in test: x['split'] = 'test'
out = {'source': 'VizWiz VQA train+val annotations (Gurari et al., CVPR 2018), CC BY 4.0',
       'counts': {'all_questions': len(allq), 'clothing': len(cloth), 'clothing_colour': len(col), 'U': len(U), 'A': len(A)},
       'seed': 20261221, 'cases': dev + test}
for x in out['cases']: x['url'] = 'https://vizwiz.cs.colorado.edu/VizWiz_visualization_img/' + x['image']
json.dump(out, open('eval5/cases.json', 'w'), indent=0)
print(json.dumps(out['counts']), 'dev', len(dev), 'test', len(test))
