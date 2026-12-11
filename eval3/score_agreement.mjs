// Scores test (a) from run_agreement.mjs output, following PROTOCOL4.md. node eval3/score_agreement.mjs <rows json> <out json>
import fs from 'node:fs';
const [IN, OUT] = process.argv.slice(2); const R = JSON.parse(fs.readFileSync(IN, 'utf8')); const rows = R.rows;
const DEV = new Set(['p01_g01_A', 'p02_g04_A', 'p05_g22_A', 'p07_g32_A']);
export function wilson(k, n, z = 1.959964) { if (!n) return [null, null]; const p = k / n, d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d; return [+(Math.max(0, c - h)).toFixed(4), +(Math.min(1, c + h)).toFixed(4)]; }
const r4 = x => +x.toFixed(4);
function block(rs) {
  const measured = rs.filter(r => !r.refused), out = { n: rs.length, measured: measured.length, refused: rs.length - measured.length, refusal_share: r4((rs.length - measured.length) / rs.length), refusal_ci95: wilson(rs.length - measured.length, rs.length), refusal_codes: {} , by_T: {} };
  for (const r of rs) if (r.refused) out.refusal_codes[r.refusal] = (out.refusal_codes[r.refusal] || 0) + 1;
  for (const T of R.thresholds) { const k = measured.filter(r => r.dE >= T).length; out.by_T[T] = { false_alarms: k, of_measured: measured.length ? r4(k / measured.length) : null, ci95_measured: wilson(k, measured.length), of_all: r4(k / rs.length), ci95_all: wilson(k, rs.length) }; }
  const d = measured.map(r => r.dE).sort((a, b) => a - b); out.dE_median = d.length ? d[d.length >> 1] : null; out.dE_max = d.length ? d[d.length - 1] : null;
  return out;
}
const A = rows.filter(r => r.arm === 'A'), H = rows.filter(r => r.arm !== 'A');
const res = { A: block(A), heldout_B2_C: block(H), all: block(rows), A_without_dev: block(A.filter(r => !DEV.has(r.case + '_' + r.arm))), all_without_dev: block(rows.filter(r => !DEV.has(r.case + '_' + r.arm))) };
let chosen = null; for (const T of R.thresholds) { const b = res.A.by_T[T]; if (b.of_measured != null && b.of_measured <= 0.10) { chosen = T; break; } }
res.rule_met = chosen != null; res.chosen_T = chosen ?? 12;
res.chosen = { A: res.A.by_T[res.chosen_T], heldout_B2_C: res.heldout_B2_C.by_T[res.chosen_T], all: res.all.by_T[res.chosen_T] };
const one = rows.find(r => r.case === 'p07_g24' && r.arm === 'A'); res.p07_g24_A = one ? { dE: one.dE, refusal: one.refusal, labels: one.label_colour, flagged_at_T: one.dE != null && one.dE >= res.chosen_T } : null;
// synthetic hue rotation at the chosen T
const both = rows.filter(r => !r.refused), chrom = both.filter(r => Math.hypot(r.shop.main.lab[1], r.shop.main.lab[2]) >= 15);
res.synthetic = { note: 'SYNTHETIC: try-on garment pixels hue-rotated in CIELAB; not real try-ons', T: res.chosen_T, n: both.length, n_chromatic: chrom.length, by_angle: {} };
for (const deg of R.angles) { const c = rs => rs.filter(r => r.rotated[deg].dE != null && r.rotated[deg].dE >= res.chosen_T).length; const ref = rs => rs.filter(r => r.rotated[deg].dE == null).length;
  res.synthetic.by_angle[deg] = { caught: c(both), of: both.length, share: r4(c(both) / both.length), ci95: wilson(c(both), both.length), refused: ref(both), chromatic_caught: c(chrom), chromatic_of: chrom.length, chromatic_share: chrom.length ? r4(c(chrom) / chrom.length) : null, chromatic_ci95: wilson(c(chrom), chrom.length), chromatic_refused: ref(chrom) }; }
res.tryon_ms_median = rows.map(r => r.tryon_ms).sort((a, b) => a - b)[rows.length >> 1];
res.rows = rows.map(r => ({ id: r.case + '_' + r.arm, dE: r.dE, refusal: r.refusal, shop: r.shop.ok ? r.shop.main.name : r.shop.code, tryon: r.tryon.ok ? r.tryon.main.name : r.tryon.code, shop_lab: r.shop.main && r.shop.main.lab.map(v => Math.round(v)), tryon_lab: r.tryon.main && r.tryon.main.lab.map(v => Math.round(v)), mask: r.tryon.maskShare, outside: r.tryon.outsideMedian, skin_dropped: r.tryon.skinDropped, rot: r.rotated ? Object.fromEntries(Object.entries(r.rotated).map(([k, v]) => [k, v.dE ?? v.refusal])) : null }));
fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
const { rows: _, ...head } = res; console.log(JSON.stringify(head, null, 1));
