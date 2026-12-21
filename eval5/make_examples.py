# Builds public/vizwiz/: the real VizWiz examples the app shows (#/ and #/ask), with every answer copied verbatim from eval5.
#   a: most helpers could not tell; our answer said it can't tell, with a retake tip; the plain answer named a colour
#   b: a clear garment both answers got right
#   c: the plain answer named a wrong colour; ours was right
# Outcomes are eval5/score.py's, from coder 1's codes (both coders agreed on all 664). Each photo was looked at by hand before it was
# kept: no face, name, address, screen or anything private.
# Usage: python3 eval5/make_examples.py <VizWiz Annotations dir> <dir with the original photos>
#   photos: https://vizwiz.cs.colorado.edu/VizWiz_visualization_img/<id>
import json, os, re, sys
from PIL import Image, ImageOps
ann, photos = sys.argv[1], sys.argv[2]
PICK = {'a': 'VizWiz_train_00016166.jpg', 'b': 'VizWiz_train_00003415.jpg', 'c': 'VizWiz_train_00013756.jpg'}
HOME = 'VizWiz_train_00000015.jpg'   # train set, not in eval5's test set: the home page's skirt
OUT = 'public/vizwiz'
URL = 'https://vizwiz.cs.colorado.edu/VizWiz_visualization_img/'
CREDIT = 'VizWiz, CC BY 4.0'
cases = {c['image']: c for c in json.load(open('eval5/cases.json'))['cases']}
out_test = json.load(open('eval5/out_test_v6.json'))   # the shipped prompt (v6); the first run (v3) is eval5/out_test.json
key = [k for k in json.load(open('eval5/coder_key_v6.json')) if k['split'] == 'test']; c1 = json.load(open('eval5/coder_v6_c1.json'))
src = open('eval5/score.py').read(); exec(src[src.index('FAM = '):src.index('def table')])   # fams, good_fams, outcome: the scorer's own code
code = {(k['img'], k['arm']): outcome(cases[k['img']], c1[k['id']]) for k in key}
def said(j):   # the server builds a refusal's spoken text from its parts (server.mjs askClean); do the same here
    if j.get('can_tell'): return j
    dot = lambda t: re.sub(r'[.!\s]+    dot = lambda t: re.sub(r'[.!\s]+
def shrink(img):
    im = ImageOps.exif_transpose(Image.open(os.path.join(photos, img))).convert('RGB'); im.thumbnail((900, 900), Image.LANCZOS)
    im.save(os.path.join(OUT, img), 'JPEG', quality=82, optimize=True); return im.size
def entry(img, q, answers):
    w, h = shrink(img)
    return {'id': img, 'file': '/vizwiz/' + img, 'w': w, 'h': h, 'question': q, 'helpers': answers, 'source_url': URL + img, 'credit': CREDIT}
ex = []
for kind, img in PICK.items():
    c = cases[img]; assert c['split'] == 'test', img
    e = entry(img, c['q'], c['answers'])
    e.update({'kind': kind, 'set': c['set'], 'ours': out_test[img]['ours'], 'ours_json': said(json.loads(out_test[img]['ours'])), 'plain': out_test[img]['plain'],
              'scored': {'ours': code[(img, 'ours')], 'plain': code[(img, 'plain')]}})
    ex.append(e)
home = None
for split in ('train', 'val'):
    for x in json.load(open(os.path.join(ann, split + '.json'))):
        if x['image'] == HOME: home = entry(HOME, x['question'], [a['answer'] for a in x['answers']])
assert home
json.dump({'source': 'VizWiz VQA (Gurari et al., CVPR 2018), https://vizwiz.org', 'license': 'CC BY 4.0', 'credit': CREDIT,
           'about': 'Photos blind people took on their phones, each with the spoken question they asked, answered by 10 sighted helpers. "ours" is ask_prompt.json (the app\'s /api/ask), "plain" is the same model asked the person\'s own question; both verbatim from eval5/out_test.json, scored by eval5/score.py.',
           'home': home, 'examples': ex}, open(os.path.join(OUT, 'examples.json'), 'w'), indent=1, ensure_ascii=False)
print(json.dumps({'home': home['id'], 'examples': [(e['kind'], e['id'], e['scored']) for e in ex]}))
, '', t); w, r = j.get('why_not'), j.get('retake')
    j['say'] = "I can't tell the colour" + (': ' + dot(w) if w else ' from this photo') + '.' + (' ' + dot(r)[:1].upper() + dot(r)[1:] + '.' if r else ''); return j
os.makedirs(OUT, exist_ok=True)
def shrink(img):
    im = ImageOps.exif_transpose(Image.open(os.path.join(photos, img))).convert('RGB'); im.thumbnail((900, 900), Image.LANCZOS)
    im.save(os.path.join(OUT, img), 'JPEG', quality=82, optimize=True); return im.size
def entry(img, q, answers):
    w, h = shrink(img)
    return {'id': img, 'file': '/vizwiz/' + img, 'w': w, 'h': h, 'question': q, 'helpers': answers, 'source_url': URL + img, 'credit': CREDIT}
ex = []
for kind, img in PICK.items():
    c = cases[img]; assert c['split'] == 'test', img
    e = entry(img, c['q'], c['answers'])
    e.update({'kind': kind, 'set': c['set'], 'ours': out_test[img]['ours'], 'ours_json': said(json.loads(out_test[img]['ours'])), 'plain': out_test[img]['plain'],
              'scored': {'ours': code[(img, 'ours')], 'plain': code[(img, 'plain')]}})
    ex.append(e)
home = None
for split in ('train', 'val'):
    for x in json.load(open(os.path.join(ann, split + '.json'))):
        if x['image'] == HOME: home = entry(HOME, x['question'], [a['answer'] for a in x['answers']])
assert home
json.dump({'source': 'VizWiz VQA (Gurari et al., CVPR 2018), https://vizwiz.org', 'license': 'CC BY 4.0', 'credit': CREDIT,
           'about': 'Photos blind people took on their phones, each with the spoken question they asked, answered by 10 sighted helpers. "ours" is ask_prompt.json (the app\'s /api/ask), "plain" is the same model asked the person\'s own question; both verbatim from eval5/out_test.json, scored by eval5/score.py.',
           'home': home, 'examples': ex}, open(os.path.join(OUT, 'examples.json'), 'w'), indent=1, ensure_ascii=False)
print(json.dumps({'home': home['id'], 'examples': [(e['kind'], e['id'], e['scored']) for e in ex]}))
, '', t); up = lambda t: t[:1].upper() + t[1:]
    w = re.sub(r"\s+to (identify|tell|see|name)( the)?( garment)?('s)? colou?r$", '', dot(j['why_not']), flags=re.I) if j.get('why_not') else None
    r = j.get('retake')
    j['say'] = (up(w) + '.' if w and re.match(r'no\b', w, re.I) else "I can't tell the colour" + (': ' + w if w else ' from this photo') + '.') + (' ' + up(dot(r)) + '.' if r else ''); return j
    dot = lambda t: re.sub(r'[.!\s]+
def shrink(img):
    im = ImageOps.exif_transpose(Image.open(os.path.join(photos, img))).convert('RGB'); im.thumbnail((900, 900), Image.LANCZOS)
    im.save(os.path.join(OUT, img), 'JPEG', quality=82, optimize=True); return im.size
def entry(img, q, answers):
    w, h = shrink(img)
    return {'id': img, 'file': '/vizwiz/' + img, 'w': w, 'h': h, 'question': q, 'helpers': answers, 'source_url': URL + img, 'credit': CREDIT}
ex = []
for kind, img in PICK.items():
    c = cases[img]; assert c['split'] == 'test', img
    e = entry(img, c['q'], c['answers'])
    e.update({'kind': kind, 'set': c['set'], 'ours': out_test[img]['ours'], 'ours_json': said(json.loads(out_test[img]['ours'])), 'plain': out_test[img]['plain'],
              'scored': {'ours': code[(img, 'ours')], 'plain': code[(img, 'plain')]}})
    ex.append(e)
home = None
for split in ('train', 'val'):
    for x in json.load(open(os.path.join(ann, split + '.json'))):
        if x['image'] == HOME: home = entry(HOME, x['question'], [a['answer'] for a in x['answers']])
assert home
json.dump({'source': 'VizWiz VQA (Gurari et al., CVPR 2018), https://vizwiz.org', 'license': 'CC BY 4.0', 'credit': CREDIT,
           'about': 'Photos blind people took on their phones, each with the spoken question they asked, answered by 10 sighted helpers. "ours" is ask_prompt.json (the app\'s /api/ask), "plain" is the same model asked the person\'s own question; both verbatim from eval5/out_test.json, scored by eval5/score.py.',
           'home': home, 'examples': ex}, open(os.path.join(OUT, 'examples.json'), 'w'), indent=1, ensure_ascii=False)
print(json.dumps({'home': home['id'], 'examples': [(e['kind'], e['id'], e['scored']) for e in ex]}))
, '', t); w, r = j.get('why_not'), j.get('retake')
    j['say'] = "I can't tell the colour" + (': ' + dot(w) if w else ' from this photo') + '.' + (' ' + dot(r)[:1].upper() + dot(r)[1:] + '.' if r else ''); return j
os.makedirs(OUT, exist_ok=True)
def shrink(img):
    im = ImageOps.exif_transpose(Image.open(os.path.join(photos, img))).convert('RGB'); im.thumbnail((900, 900), Image.LANCZOS)
    im.save(os.path.join(OUT, img), 'JPEG', quality=82, optimize=True); return im.size
def entry(img, q, answers):
    w, h = shrink(img)
    return {'id': img, 'file': '/vizwiz/' + img, 'w': w, 'h': h, 'question': q, 'helpers': answers, 'source_url': URL + img, 'credit': CREDIT}
ex = []
for kind, img in PICK.items():
    c = cases[img]; assert c['split'] == 'test', img
    e = entry(img, c['q'], c['answers'])
    e.update({'kind': kind, 'set': c['set'], 'ours': out_test[img]['ours'], 'ours_json': said(json.loads(out_test[img]['ours'])), 'plain': out_test[img]['plain'],
              'scored': {'ours': code[(img, 'ours')], 'plain': code[(img, 'plain')]}})
    ex.append(e)
home = None
for split in ('train', 'val'):
    for x in json.load(open(os.path.join(ann, split + '.json'))):
        if x['image'] == HOME: home = entry(HOME, x['question'], [a['answer'] for a in x['answers']])
assert home
json.dump({'source': 'VizWiz VQA (Gurari et al., CVPR 2018), https://vizwiz.org', 'license': 'CC BY 4.0', 'credit': CREDIT,
           'about': 'Photos blind people took on their phones, each with the spoken question they asked, answered by 10 sighted helpers. "ours" is ask_prompt.json (the app\'s /api/ask), "plain" is the same model asked the person\'s own question; both verbatim from eval5/out_test.json, scored by eval5/score.py.',
           'home': home, 'examples': ex}, open(os.path.join(OUT, 'examples.json'), 'w'), indent=1, ensure_ascii=False)
print(json.dumps({'home': home['id'], 'examples': [(e['kind'], e['id'], e['scored']) for e in ex]}))
