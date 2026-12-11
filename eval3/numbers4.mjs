// Writes the eval3 numbers and the AI comparison's colour-field false alarms into public/numbers.json, from the scored files:
// eval3/agreement_scores.json, eval3/colourtest3_scores.json, eval3/results4.json, eval2/checker2/results3.json.
// node eval3/numbers4.mjs   (prints what changed)
import fs from 'node:fs'; import path from 'node:path';
import { REPO } from './lib.mjs';
const rd = f => JSON.parse(fs.readFileSync(path.join(REPO, f), 'utf8'));
const NF = path.join(REPO, 'public/numbers.json'), N = rd('public/numbers.json'), before = JSON.stringify(N);
const ag = rd('eval3/agreement_scores.json'), ct = rd('eval3/colourtest3_scores.json'), r4 = rd('eval3/results4.json'), r3 = rd('eval2/checker2/results3.json');
const pct = x => x == null ? null : Math.round(x * 1000) / 10, ci = c => c.map(pct);
const block = b => ({ n: b.n, measured: b.measured, refused: b.refused, refused_pct: pct(b.refusal_share), refused_ci95_pct: ci(b.refusal_ci95), refusal_codes: b.refusal_codes,
  false_alarms_by_threshold: Object.fromEntries(Object.entries(b.by_T).map(([T, x]) => [T, { false_alarms: x.false_alarms, of_measured: b.measured, pct_of_measured: pct(x.of_measured), ci95_pct: ci(x.ci95_measured) }])), dE_median: b.dE_median, dE_max: b.dE_max });
const e = N.eval3;
for (const k of ['A', 'heldout_B2_C', 'all', 'A_without_dev', 'all_without_dev']) e[k] = block(ag[k === 'heldout_B2_C' ? 'heldout_B2_C' : k]);
e.chosen_threshold = ag.chosen_T; e.rule_met = ag.rule_met;
e.single_labeller_colour_change = { id: 'p07_g24_A', result: ag.p07_g24_A.dE != null ? 'dE ' + ag.p07_g24_A.dE : 'refused' };
const s = ag.synthetic; e.synthetic_hue_turn = { ...e.synthetic_hue_turn, threshold: s.T, pairs: s.n, colourful_pairs: s.n_chromatic,
  by_degrees: Object.fromEntries(Object.entries(s.by_angle).map(([d, b]) => [d, { caught: b.caught, of: b.of, pct: pct(b.share), ci95_pct: ci(b.ci95), refused: b.refused, colourful_caught: b.chromatic_caught, colourful_of: b.chromatic_of, colourful_pct: pct(b.chromatic_share), colourful_ci95_pct: ci(b.chromatic_ci95) }])) };
e.ms_per_tryon_median = ag.tryon_ms_median;
const rb = m => ct.all[m].right_by_both, pl = m => [ct.all[m].L1.right, ct.all[m].L2.right];
e.naming = { ...e.naming, n: ct.n, right_by_both: { old_ai: rb('old'), ai_colour_read: rb('new'), measured_iscc_nbs: rb('measured') }, per_labeller_right: { old_ai: pl('old'), ai_colour_read: pl('new'), measured_iscc_nbs: pl('measured') },
  n_without_dev: ct.n_without_dev, right_by_both_without_dev: { old_ai: ct.without_dev.old.right_by_both, ai_colour_read: ct.without_dev.new.right_by_both, measured_iscc_nbs: ct.without_dev.measured.right_by_both },
  decision: 'the AI colour words are the one spoken colour name; the measured ISCC-NBS name and CIELAB numbers are only under "How it was measured"' };
if (r4.rerun) e.rerun = { date: r4.rerun.date, why: 'after wording and determinism fixes (PROTOCOL4.md addendum)', measure_js_sha256: r4.hashes['public/js/measure.js'], rows_equal_to_first_run_except_time: r4.rerun.rows_equal_to_first_run_except_time, colourtest_descriptions_identical: r4.rerun.colourtest_descriptions_and_key_identical, first_run_ms_median: r4.rerun.first_run_ms_median, inputs: 'eval2/out (51 Clothsy outputs) and eval2/listing/<g>/1.jpg, in the repo byte for byte' };
// the AI comparison's colour field, as the app reads it (same:false with a visible shop value), under the app's rule (either of 2 looks)
const rule = 'R1', unchanged = r3.rows.filter(x => !x.truth.length), fa = unchanged.filter(x => x.flags[rule].includes('colour'));
N.checker2.colour_field = { what: 'the AI comparison says the colour differs (either of 2 looks, as in the app) on try-ons where both labellers marked nothing changed', rule, false_alarms: fa.length, unchanged: unchanged.length, ids: fa.map(x => x.key), real_colour_changes: r3.rows.filter(x => x.truth.includes('colour')).length };
fs.writeFileSync(NF, JSON.stringify(N, null, 1));
const flat = (o, p = '') => Object.entries(o).flatMap(([k, v]) => v && typeof v === 'object' && !Array.isArray(v) ? flat(v, p + k + '.') : [[p + k, JSON.stringify(v)]]);
const A = Object.fromEntries(flat(JSON.parse(before))), B = Object.fromEntries(flat(N));
for (const k of new Set([...Object.keys(A), ...Object.keys(B)])) if (A[k] !== B[k]) console.log(k + ': ' + (A[k] ?? '(none)') + ' -> ' + (B[k] ?? '(none)'));
