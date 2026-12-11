// Test (a) of PROTOCOL4.md: shop photo vs try-on main colour on the 51 labelled eval2 try-ons, plus the synthetic hue-rotation check.
// node eval3/run_agreement.mjs [eval2 dir, default: the repo's eval2] [out json, default: eval3/agreement_rows.json; the first run's rows are eval3/agreement_rows_run1.json]
// The 51 Clothsy outputs (eval2/out) and the shop photos (eval2/listing/<g>/1.jpg) are in the repo, byte for byte as used.
import fs from 'node:fs'; import path from 'node:path';
import { M, NAMES, load, REPO } from './lib.mjs';
const EV2 = process.argv[2] || path.join(REPO, 'eval2'), OUT = process.argv[3] || path.join(REPO, 'eval3/agreement_rows.json');
const mp = JSON.parse(fs.readFileSync(path.join(EV2, 'pack_map.json'), 'utf8'));
const L = { L1: {}, L2: {} };
for (const f of fs.readdirSync(path.join(EV2, 'labels'))) Object.assign(L[f.slice(0, 2)], JSON.parse(fs.readFileSync(path.join(EV2, 'labels', f), 'utf8')));
const THRESHOLDS = [5, 8, 10, 12], ANGLES = [20, 40, 60];
const slim = m => ({ ok: m.ok, code: m.code || null, reason: m.reason || null, main: m.main ? { name: m.main.name, lab: m.main.lab, share: m.main.share } : null, colours: (m.colours || []).map(c => ({ name: c.name, lab: c.lab, share: c.share })), maskShare: m.maskShare ?? m.shopShare ?? null, outsideMedian: m.outsideMedian ?? null, skinDropped: m.skinDropped ?? null, skinKept: m.skinKept ?? null, borderFit: m.borderFit ?? null });
function rotate(tryon, mask, deg) {
  const d = new Uint8ClampedArray(tryon.data), c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
  for (let i = 0; i < mask.length; i++) if (mask[i]) { const [Lv, a, b] = M.srgbToLab(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]); const rgb = M.labToSrgb(Lv, a * c - b * s, a * s + b * c); d[i * 4] = rgb[0]; d[i * 4 + 1] = rgb[1]; d[i * 4 + 2] = rgb[2]; }
  return { width: tryon.width, height: tryon.height, data: d };
}
const shopCache = {}, rows = [];
for (const it of mp) {
  const [p, g] = it.case.split('_'); const a = L.L1[it.id], b = L.L2[it.id];
  const person = load(path.join(REPO, 'public/catalogue/people', p + '.jpg')), tryon = load(path.join(EV2, 'out', it.case + '_' + it.arm + '.jpg'));
  const shopM = shopCache[g] ||= M.measureShop(load(path.join(EV2, 'listing', g, '1.jpg')), NAMES);
  const t0 = Date.now(); const tr = M.measureTryon(person, tryon, NAMES); const ms = Date.now() - t0;
  const cmp = M.compareMain(shopM, tr);
  const row = { case: it.case, arm: it.arm, garment: g, label_colour: [a.colour, b.colour], shop: slim(shopM), tryon: slim(tr), tryon_ms: ms, dE: cmp.ok ? cmp.dE : null, refused: !cmp.ok, refusal: cmp.ok ? null : cmp.code };
  if (cmp.ok) {
    const mask = M.tryonMask(person, tryon).mask; row.rotated = {};
    for (const deg of ANGLES) { const tr2 = M.measureTryon(person, rotate(tryon, mask, deg), NAMES); const c2 = M.compareMain(shopM, tr2); row.rotated[deg] = { dE: c2.ok ? c2.dE : null, refusal: c2.ok ? null : c2.code, name: tr2.ok ? tr2.main.name : null }; }
  }
  rows.push(row); console.error(it.case, it.arm, row.dE ?? row.refusal, shopM.ok ? shopM.main.name : shopM.code, tr.ok ? tr.main.name : tr.code);
}
fs.writeFileSync(OUT, JSON.stringify({ thresholds: THRESHOLDS, angles: ANGLES, measure_params: M.PARAMS, rows }, null, 1));
