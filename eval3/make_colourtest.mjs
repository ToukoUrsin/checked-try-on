// Test (b) of PROTOCOL4.md: measured colour description for each colourtest item, then a blind folder with
// three descriptions per item (old, new, measured) in a seeded random order under new ids.
// node eval3/make_colourtest.mjs [eval2 dir, default: the repo's eval2] [out dir, default: /tmp/colourtest3/colourtest3]
// The item images for the blind folder are copied only when the downscaled set (eval2/colourtest/items) is there; it is not in the repo.
import fs from 'node:fs'; import path from 'node:path';
import { M, NAMES, load, REPO } from './lib.mjs';
const EV2 = process.argv[2] || path.join(REPO, 'eval2'), OUT = process.argv[3] || '/tmp/colourtest3/colourtest3';
const map = JSON.parse(fs.readFileSync(path.join(EV2, 'colourtest_map.json'), 'utf8'));
const dp = [path.join(EV2, 'colourtest/descriptions.json'), path.join(EV2, 'colourtest_descriptions.json')].find(f => fs.existsSync(f));
const desc = JSON.parse(fs.readFileSync(dp, 'utf8'));
const readings = JSON.parse(fs.readFileSync(path.join(REPO, 'public/catalogue/readings.json'), 'utf8'));
let seed = 4; const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const key = {}, out = {}, measured = {};
fs.mkdirSync(path.join(OUT, 'items'), { recursive: true });
for (const it of map) {
  const [p] = it.id.split('_');
  const m = M.measureTryon(load(path.join(REPO, 'public/catalogue/people', p + '.jpg')), load(path.join(REPO, 'public/catalogue/tryons', it.id + '.jpg')), NAMES);
  const gw = cap(readings[it.id].garment);
  const text = gw + ': ' + (m.ok ? M.colourWords(m) : 'colour not measured (' + m.reason.replace(/\.$/, '').toLowerCase() + ')') + '.';
  measured[it.id] = { text, ok: m.ok, code: m.code || null, colours: (m.colours || []).map(c => [c.name, c.share]) };
  const methods = { old: desc[it.iid][Object.keys(it).find(k => it[k] === 'old')], new: desc[it.iid][Object.keys(it).find(k => it[k] === 'new')], measured: text };
  const order = Object.keys(methods); for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const nid = 'm' + Math.floor(rnd() * 36 ** 5).toString(36).padStart(5, '0');
  out[nid] = Object.fromEntries(order.map((k, i) => ['ABC'[i], methods[k]]));
  key[nid] = { id: it.id, ...Object.fromEntries(order.map((k, i) => ['ABC'[i], k])) };
  fs.mkdirSync(path.join(OUT, 'items', nid), { recursive: true });
  const src = path.join(EV2, 'colourtest/items', it.iid, 'tryon.jpg'); if (fs.existsSync(src)) fs.copyFileSync(src, path.join(OUT, 'items', nid, 'tryon.jpg'));
}
const sorted = o => Object.fromEntries(Object.keys(o).sort().map(k => [k, o[k]]));
fs.writeFileSync(path.join(OUT, 'descriptions.json'), JSON.stringify(sorted(out), null, 1));
fs.writeFileSync(path.join(OUT, '..', 'colourtest3_key.json'), JSON.stringify(sorted(key), null, 1));
fs.writeFileSync(path.join(OUT, '..', 'colourtest3_measured.json'), JSON.stringify(measured, null, 1));
console.log(Object.values(measured).map(x => x.text).join('\n'));
