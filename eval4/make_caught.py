# eval4: one small picture per pair both labellers called "different": shop photo | try-on | the measured main colours with dE.
# python3 -I eval4/make_caught.py REPO OUT_DIR   (reads eval4/results5.json and eval4/measured5.json)
import sys, os, json
from PIL import Image, ImageDraw
REPO, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True)
res = json.load(open(os.path.join(REPO, 'eval4/results5.json'))); ms = json.load(open(os.path.join(REPO, 'eval4/measured5.json')))['rows']
inv = {i['n']: i for i in json.load(open(os.path.join(REPO, 'eval4/inventory.json')))['items']}
H = 420; made = []
def fit(f):
    im = Image.open(os.path.join(REPO, f)).convert('RGB'); return im.resize((round(im.width * H / im.height), H), Image.LANCZOS)
for r in res['rows']:
    if not r['changed_both']: continue
    it = inv[r['n']]; m = ms[it['sha256']]
    a, b = fit(r['shop']), fit(r['tryon']); W = 230; gap = 12; top = 26
    c = Image.new('RGB', (a.width + b.width + W + 2 * gap, H + top), 'white'); c.paste(a, (0, top)); c.paste(b, (a.width + gap, top))
    d = ImageDraw.Draw(c); x0 = a.width + b.width + 2 * gap
    d.text((6, 7), 'SHOP PHOTO', fill='black'); d.text((a.width + gap + 6, 7), 'TRY-ON', fill='black'); d.text((x0, 7), 'MEASURED MAIN COLOUR', fill='black')
    y = top + 10
    for lab, s in (('shop photo', m['shop']), ('try-on', m['tryon'])):
        d.text((x0, y), lab, fill='black'); y += 16
        if s.get('rgb'):
            d.rectangle([x0, y, x0 + 110, y + 90], fill=tuple(int(v) for v in s['rgb']), outline='black'); d.text((x0, y + 96), s['name'], fill='black')
        else:
            d.text((x0, y + 30), 'refused: ' + str(s.get('refused')), fill='black')
        y += 130
    verdict = ('dE %.2f -> %s (threshold %d)' % (m['dE'], m['verdict'], ms_th)) if (ms_th := m['threshold']) and m['dE'] is not None else 'refused: ' + str(m['code'])
    d.text((x0, y), verdict, fill='black'); y += 18
    d.text((x0, y), 'labellers: both "different"', fill='black')
    name = '%02d_%s.jpg' % (r['n'], os.path.splitext(os.path.basename(r['tryon']))[0])
    c.save(os.path.join(OUT, name), quality=82); made.append(name)
print(json.dumps(made))
