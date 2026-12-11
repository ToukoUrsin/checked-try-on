// The measured colour check on every saved catalogue try-on (public/catalogue/tryons), as the app runs it:
// public/js/measure.js on the person photo, the try-on and the shop photo the try-on page measures (compares.json "photo").
// Writes public/catalogue/measured.json (one row per try-on) and numbers.json "shops_colour" (the counts the For shops page shows).
// node eval3/catalogue_colour.mjs   (prints what changed)
import fs from 'node:fs'; import path from 'node:path';
import { REPO, M, NAMES, load } from './lib.mjs';
const LS = await import(path.join(REPO, 'public/js/listing.js'));
const rd = f => JSON.parse(fs.readFileSync(path.join(REPO, f), 'utf8'));
const cat = f => path.join(REPO, 'public/catalogue', f);
const ids = rd('public/catalogue/tryons/index.json'), CP = rd('public/catalogue/compares.json'), PEOPLE = rd('public/catalogue/people.json'), G = rd('public/catalogue/garments.json');
const P = Object.fromEntries(PEOPLE.map(p => [p.id, p])), GG = Object.fromEntries(G.map(g => [g.id, g]));
const r1 = v => Math.round(v * 10) / 10, lab1 = l => l.map(r1), chroma = l => r1(Math.hypot(l[1], l[2]));
const rows = {};
for (const id of ids) {
  const [pid, gid] = id.split('_'), p = P[pid], g = GG[gid], c = CP[id] || {};
  const shopFile = c.photo ? cat(c.photo) : g.pick && g.pick.length ? cat('listing/' + gid + '/' + g.pick[0] + '.jpg') : cat(g.file || 'garments/' + gid + '.jpg');
  const shop = M.measureShop(load(shopFile), NAMES), tryon = M.measureTryon(load(cat(p.file || 'people/' + pid + '.jpg')), load(cat('tryons/' + id + '.jpg')), NAMES), cmp = M.compareMain(shop, tryon);
  rows[id] = { verdict: cmp.ok ? (cmp.same ? 'same' : 'differs') : 'refused', ...(cmp.ok ? { dE: cmp.dE, threshold: cmp.threshold } : { code: cmp.code, reason: cmp.reason }),
    shop: shop.ok ? { name: shop.main.name, lab: lab1(shop.main.lab), chroma: chroma(shop.main.lab) } : null, tryon: tryon.ok ? { name: tryon.main.name, lab: lab1(tryon.main.lab), chroma: chroma(tryon.main.lab) } : null,
    shop_photo: path.relative(cat(''), shopFile) };
}
const out = { what: 'public/js/measure.js on each saved catalogue try-on: person photo + try-on vs the shop photo the try-on page measures; JPEGs decoded with Pillow (eval3/decode.py)', made_by: 'eval3/catalogue_colour.mjs', rows };
fs.writeFileSync(cat('measured.json'), JSON.stringify(out, null, 1));
const V = Object.values(rows), count = v => V.filter(x => x.verdict === v).length, codes = {};
for (const x of V) if (x.verdict === 'refused') codes[x.code] = (codes[x.code] || 0) + 1;
const NF = path.join(REPO, 'public/numbers.json'), N = rd('public/numbers.json'), before = JSON.stringify(N.shops_colour || null);
N.shops_colour = { what: 'the measured colour check on the saved catalogue try-ons (For shops page)', source: 'public/catalogue/measured.json (eval3/catalogue_colour.mjs)', n: V.length, same: count('same'), differs: count('differs'), refused: count('refused'), refusal_codes: codes, threshold: (V.find(x => x.threshold) || {}).threshold,
  differs_ids: Object.keys(rows).filter(k => rows[k].verdict === 'differs'), note: 'a "differs" is not known to be a catch: see the labels in compares.json (two AI labellers; some try-ons have none)', labelled: V.length - Object.keys(rows).filter(k => !(CP[k] || {}).labels).length,
  labelled_colour_change_both: ids.filter(id => CP[id] && CP[id].labels && CP[id].labels.agreed.includes('colour')).length, labelled_colour_change_either: ids.filter(id => CP[id] && CP[id].labels && CP[id].labels.either.includes('colour')).length,
  // the AI's shape notes the page shows collapsed (sleeves and collar dropped for skirts, as in the app)
  shape_notes: { described: ids.filter(id => CP[id] && LS.shapeChanges(CP[id], LS.isBottom(GG[id.split('_')[1]])).length).length, of: ids.filter(id => CP[id]).length } };
fs.writeFileSync(NF, JSON.stringify(N, null, 1));
console.log('shops_colour:', before, '->', JSON.stringify(N.shops_colour));
for (const [k, x] of Object.entries(rows)) console.log(k, x.verdict, x.dE ?? x.code, x.tryon && x.tryon.name, x.tryon && x.tryon.lab.join(' '), '|', x.shop && x.shop.name, x.shop && x.shop.lab.join(' '));
