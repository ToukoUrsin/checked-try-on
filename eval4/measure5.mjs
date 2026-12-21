// eval4 step 3: the frozen measured colour check (public/js/measure.js, PARAMS.sameDE 10) on every pair in eval4/inventory.json,
// exactly as eval3 runs it: images decoded with Pillow (eval3/decode.py via eval3/lib.mjs), measureShop(shop photo), measureTryon(person photo, try-on), compareMain.
// node eval4/measure5.mjs [out json, default eval4/measured5.json]
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { M, NAMES, load, REPO } from '../eval3/lib.mjs';
const OUT = process.argv[2] || path.join(REPO, 'eval4/measured5.json');
const inv = JSON.parse(fs.readFileSync(path.join(REPO, 'eval4/inventory.json'), 'utf8')).items;
const CP = JSON.parse(fs.readFileSync(path.join(REPO, 'public/catalogue/compares.json'), 'utf8'));
const sha = f => crypto.createHash('sha256').update(fs.readFileSync(path.join(REPO, f))).digest('hex');
const r1 = v => Math.round(v * 10) / 10;
const side = m => m.ok ? { name: m.main.name, lab: m.main.lab.map(r1), share: m.main.share, rgb: M.labToSrgb(...m.main.lab) } : { refused: m.code, reason: m.reason };
const run = (shopF, personF, tryonF) => {
  const shop = M.measureShop(load(path.join(REPO, shopF)), NAMES), tr = M.measureTryon(load(path.join(REPO, personF)), load(path.join(REPO, tryonF)), NAMES), c = M.compareMain(shop, tr);
  return { verdict: c.ok ? (c.same ? 'same' : 'differs') : 'refused', dE: c.ok ? c.dE : null, threshold: c.ok ? c.threshold : M.PARAMS.sameDE, code: c.ok ? null : c.code, reason: c.ok ? null : c.reason, shop: side(shop), tryon: side(tr) };
};
const rows = {};
for (const it of inv) {
  for (const k of ['tryon', 'person', 'shop']) if (sha(it[k]) !== it[k + '_sha256']) throw new Error('input changed: ' + it[k]);
  const row = { n: it.n, set: it.set, source: it.source, ...run(it.shop, it.person, it.tryon) };
  if (it.set === 'catalogue') { const id = path.basename(it.tryon, '.jpg'), ph = CP[id] && CP[id].photo; if (ph) row.app_photo = { photo: 'public/catalogue/' + ph, ...run('public/catalogue/' + ph, it.person, it.tryon) }; }
  rows[it.sha256] = row; console.error(it.n, it.source, row.verdict, row.dE ?? row.code);
}
const files = ['public/js/measure.js', 'public/js/iscc-nbs.json', 'eval3/lib.mjs', 'eval3/decode.py'];
fs.writeFileSync(OUT, JSON.stringify({ what: 'measured colour check on every eval4 pair', made_by: 'eval4/measure5.mjs', sameDE: M.PARAMS.sameDE, code_sha256: Object.fromEntries(files.map(f => [f, sha(f)])), rows }, null, 1));
