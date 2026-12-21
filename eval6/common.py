# eval6 shared: cases, lexicon (eval5/score.py FAM, copied unchanged) and colour-word rules.
import json, re, os
FAM = {'black': ['black', 'charcoal', 'ebony', 'jet'], 'white': ['white', 'ivory', 'cream', 'off white', 'off-white', 'eggshell'], 'grey': ['grey', 'gray', 'silver', 'charcoal', 'heather', 'slate', 'ash'],
 'brown': ['brown', 'tan', 'beige', 'khaki', 'camel', 'chocolate', 'taupe', 'cream', 'rust', 'mocha', 'coffee', 'sand', 'nude', 'bronze', 'copper', 'brownish'],
 'red': ['red', 'maroon', 'burgundy', 'crimson', 'wine', 'rust', 'brick', 'scarlet', 'cherry', 'oxblood', 'reddish'], 'pink': ['pink', 'rose', 'salmon', 'fuchsia', 'fuschia', 'magenta', 'mauve', 'coral', 'blush', 'pinkish', 'hot pink'],
 'orange': ['orange', 'coral', 'rust', 'peach', 'apricot', 'tangerine', 'orangish'], 'yellow': ['yellow', 'gold', 'golden', 'mustard', 'lemon', 'yellowish'],
 'green': ['green', 'olive', 'lime', 'teal', 'mint', 'khaki', 'sage', 'emerald', 'forest', 'greenish', 'army'],
 'blue': ['blue', 'navy', 'teal', 'turquoise', 'aqua', 'denim', 'cyan', 'indigo', 'cobalt', 'royal', 'sky', 'bluish', 'periwinkle'],
 'purple': ['purple', 'violet', 'lilac', 'lavender', 'lavendar', 'plum', 'mauve', 'magenta', 'burgundy', 'maroon', 'puce', 'purplish', 'periwinkle']}
WORDS = sorted({w for ws in FAM.values() for w in ws}, key=len, reverse=True)
def fam_of(word): return {f for f, ws in FAM.items() if word.lower() in ws}
def colour_words(t):
    """every lexicon word in t, in order of position; a longer phrase wins at the same position"""
    t = (t or '').lower(); hits = []
    for w in WORDS:
        for m in re.finditer(r'\b' + re.escape(w) + r'\b', t): hits.append((m.start(), -len(w), w))
    hits.sort(); out, end = [], -1
    for s, nl, w in hits:
        if s >= end: out.append((s, w)); end = s - nl
    return out
def first_fams(t):
    cw = colour_words(t); return (fam_of(cw[0][1]), cw[0][1]) if cw else (set(), None)
def any_fams(t):
    s = set()
    for _, w in colour_words(t): s |= fam_of(w)
    return s
def iscc_fam(name):
    """family of an ISCC-NBS name's last word (the hue noun)"""
    return fam_of(name.split()[-1]) if name else set()
GARMENTS = ['dress', 'skirt', 'jacket', 'blouse', 'coat', 'tunic', 'suit', 'qipao', 'cheongsam', 'top', 'shirt', 'vest', 'gown', 'ensemble', 'jumpsuit', 'sweater', 'cardigan', 'cape', 'caftan', 'robe', 'pants', 'trousers', 'belt']
CUTS = [' with ', ' trimmed', ' lined', ' printed', ' embroidered', ' decorated', ' featuring']
def museum_rule(desc):
    s1 = (desc or '').split('. ')[0]
    m = re.search(r'\b(' + '|'.join(GARMENTS) + r')s?\b', s1, re.I)
    r1 = colour_words(s1[:m.start()]) if m else []
    if r1: return {'rule': 'R1', 'words': [w for _, w in r1], 'sentence1': s1}
    cut = min([i for i in (s1.lower().find(c) for c in CUTS) if i >= 0] or [len(s1)])
    r2 = colour_words(s1[:cut])
    if r2: return {'rule': 'R2', 'words': [w for _, w in r2], 'sentence1': s1}
    return {'rule': None, 'words': [], 'sentence1': s1}
def cases(repo='.'):
    inv = json.load(open(os.path.join(repo, 'eval4/inventory.json')))['items']
    G = {g['id']: g for g in json.load(open(os.path.join(repo, 'public/catalogue/garments.json')))}
    out = []
    for it in inv:
        m = re.search(r'listing/(g\d+)/|garments/(g\d+)\.jpg|_(g\d+)_alt', it['shop'])
        g = m and next(x for x in m.groups() if x)
        if not g or 'nmaahc_' not in G[g]['source_url']: continue
        cat = [a for a in [it['tryon']] + it.get('also', []) if a.startswith('public/catalogue/tryons/')]
        out.append({'n': it['n'], 'sha256': it['sha256'], 'set': it['set'], 'garment': g, 'edan': G[g]['source_url'].rsplit('/', 1)[1],
                    'tryon': it['tryon'], 'person': it['person'], 'shop': it['shop'], 'catalogue_id': cat[0].rsplit('/', 1)[1][:-4] if cat else None})
    return out
