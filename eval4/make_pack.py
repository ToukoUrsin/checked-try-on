# eval4: the blind labelling pack. One picture per pair: shop photo (left) | try-on (right), no masks or numbers.
# Neutral random ids; a separate seeded shuffled order per labeller.  python3 -I eval4/make_pack.py REPO INVENTORY_JSON PACK_DIR KEY_JSON
import sys, os, json, random
from PIL import Image, ImageDraw
REPO, INV, PACK, KEY = sys.argv[1:5]
inv = json.load(open(INV))['items']; os.makedirs(PACK, exist_ok=True)
rng = random.Random(5)
ids = set()
def nid():
    while True:
        s = 'c' + ''.join(rng.choice('abcdefghjkmnpqrstuvwxyz23456789') for _ in range(5))
        if s not in ids: ids.add(s); return s
H = 720
key = {}
def fit(f):
    im = Image.open(os.path.join(REPO, f)).convert('RGB'); w = round(im.width * H / im.height); return im.resize((w, H), Image.LANCZOS)
for it in inv:
    i = nid(); key[i] = it['sha256']
    a, b = fit(it['shop']), fit(it['tryon']); gap = 24; top = 34
    c = Image.new('RGB', (a.width + gap + b.width, H + top), 'white'); c.paste(a, (0, top)); c.paste(b, (a.width + gap, top))
    d = ImageDraw.Draw(c); d.text((8, 10), 'SHOP PHOTO', fill='black'); d.text((a.width + gap + 8, 10), 'TRY-ON', fill='black')
    c.save(os.path.join(PACK, i + '.jpg'), quality=90)
order = sorted(key)
o1 = order[:]; random.Random(51).shuffle(o1); o2 = order[:]; random.Random(52).shuffle(o2)
open(os.path.join(PACK, 'order_L1.txt'), 'w').write('\n'.join(o1) + '\n'); open(os.path.join(PACK, 'order_L2.txt'), 'w').write('\n'.join(o2) + '\n')
json.dump(key, open(KEY, 'w'), indent=1)
print(len(key))
